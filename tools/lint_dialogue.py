#!/usr/bin/env python3
"""台詞JSONの構造リンタ（矛盾・改行崩れの再発防止）。

CLAUDE.md「矛盾・改行崩れの再発防止ルール」§4 の手作業チェックを自動化する。
data/dialogue/*.json を走査し、以下を検査:

  ERROR（exit 1）:
    - JSON が壊れている
    - speaker が data/characters.json の id にもモブ話者ホワイトリストにも無い
    - サメちゃんの腹話術でコロちゃんの名札指定が抜けている
    - 旧名・旧設定・旧タイトルの混入（にしお / ましろさん / シーシャ・ステーション /
      地方予選 / ドクター・ケムリ / 煙の向こう側 / 技術力 / 洞察力 など）
    - 略記「DA」（ダブルアップルは略さない）
    - 選択肢が全角26字を超える（選択肢は1行・GUI22。恋人の会話 remake/data/lover.json の
      選択肢も同じ枠に出るので一緒に見る）
    - 2択以上の選択ブロックに見出し行 prompt が無い・「〇〇について聞かれている」の形でない・全角20字を超える（#4562 / #4589。
      何に対しての選択かを短い1行「大会出場について聞かれている」で選択肢の上に出す。問いかけや直前台詞の引用は付けない。
      恋人のデート remake/data/lover.json は choicePrompt）

  WARN（exit は 0 のまま。気付きのため列挙）:
    - 手動改行 \\n（改行はコード側 autoWrap に一本化したい）
    - 1台詞の中で「」『』（）が閉じていない＝一文が吹き出しをまたいでいる
    - 1台詞が全角48文字（24×2行）を超過＝自動改ページで途中で割れやすい
    - 報酬キュー（「上がった」＋ステ名）の検出。誤発火・規定フレーズ外を発見しやすく

使い方:
    python3 tools/lint_dialogue.py            # data/dialogue/ 全部
    python3 tools/lint_dialogue.py ch1_main   # 部分一致でファイル指定
"""

import json
import re
import sys
from pathlib import Path

if __package__:
    from .tidy_dialogue_text import normalize_punctuation
else:
    from tidy_dialogue_text import normalize_punctuation

REPO = Path(__file__).resolve().parent.parent
DLG_DIR = REPO / "data" / "dialogue"
CHARS = REPO / "data" / "characters.json"

# モブ・ナレーション等、characters.json に載せない正当な話者
MOB_SPEAKERS = {"", "???", "customer", "everyone", "old_man", "shop_clerk",
                "staff_choizap", "oneesan", "tumugi", "hazime"}

# 混入してはいけない旧名・旧設定・旧タイトル（明確に誤りのものだけ ERROR にする。
# 「度胸」「味覚」「集中力」「メンタル」は普通の日本語でもあるので WARN 扱い）
BANNED_ERROR = ["にしお", "ましろさん", "シーシャ・ステーション", "シーシャステーション",
                "地方予選", "第12回", "ドクター・ケムリ", "煙の向こう側",
                "技術力", "洞察力", "チュートリアル",
                "SHOWTIME",  # 第4章の見せ方はダ・シルヴァ太陽の FESTA に一本化（2026-07-18）
                "ヤニネコ", "ヤニ猫", "テツコ"]  # mukaiの看板猫は「てつこ」（2026-10-31 #1993）
BANNED_WARN = ["メンタル", "集中力"]  # 文脈次第。ステ名として使っていないか目視

STAT_WORDS = ["技術", "センス", "根性", "魅力", "洞察"]
CUE_RE = re.compile(r"(技術|センス|根性|魅力|洞察|好感度)")
TAG_RE = re.compile(r"\[/?[a-z]+\]")

WRAP_LIMIT = 24          # engine.js と一致（全角換算）
MAX_PAGE_FULLWIDTH = 48  # 24×2行。これを超えると改ページで割れやすい
# リメイク版の選択肢の枠（.vn-choice: 幅720px・内幅658px・24px・字間0.04em）に1行で入る字数。
# 1字24.96px なので26字（649px）まで。CSS を変えたら remake/test/choice_oneline.mjs で測り直す
CHOICE_LIMIT = 26
# 選択肢の見出し行（#4562 / #4589）。形は「〇〇について聞かれている」の1行（engine.js の setChoicePrompt。折らない）。
# 縦画面のテロップ幅（css/look-vertical.css の .vt-prompt）で1行に入る字数（実測21字。1字の余裕を残す）
PROMPT_LINE_LIMIT = 20
PROMPT_FORM = "について聞かれている"
EXTRA_CHOICE_FILES = [REPO / "remake" / "data" / "lover.json"]


DA_RE = re.compile(r"(?<![A-Za-z])DA(?![A-Za-z])")
BRACKETS = {"「": "」", "『": "』", "（": "）"}


def bracket_problem(text: str) -> str:
    """1台詞の中で「」『』（）が閉じていなければ理由を返す。心の声の色は「（」で始まる行だけに付く。"""
    stack = []
    for ch in text:
        if ch in BRACKETS:
            stack.append(ch)
        elif ch in BRACKETS.values():
            if not stack or BRACKETS[stack[-1]] != ch:
                return f"閉じ括弧「{ch}」に対応する開き括弧がない"
            stack.pop()
    return f"「{''.join(stack)}」が閉じていない" if stack else ""


def fullwidth_len(s: str) -> float:
    """engine.js autoWrap と同じ数え方: 半角=0.5 / 全角=1。装飾タグは0。"""
    s = TAG_RE.sub("", s)
    return sum(0.5 if ord(ch) <= 0xff else 1 for ch in s)


def load_speaker_whitelist() -> set:
    data = json.loads(CHARS.read_text(encoding="utf-8"))
    chars = data if isinstance(data, list) else data.get("characters", [])
    ids = {c["id"] for c in chars if isinstance(c, dict) and "id" in c}
    return ids | MOB_SPEAKERS


def iter_lines(dialogue):
    """lines と branches 配下の全行を (場所ラベル, line) で返す。"""
    for ln in dialogue.get("lines", []) or []:
        yield "lines", ln
    for key, arr in (dialogue.get("branches") or {}).items():
        for ln in arr or []:
            yield f"branches.{key}", ln


def choice_texts(o):
    """選択肢の文言を全部返す（type:"choice" の choices／バイトの choices／恋人の会話の optA・optB）。"""
    if isinstance(o, dict):
        if isinstance(o.get("choices"), list):
            for c in o["choices"]:
                if isinstance(c, dict) and isinstance(c.get("text"), str):
                    yield c["text"]
        for k in ("optA", "optB"):
            if isinstance(o.get(k), dict) and isinstance(o[k].get("text"), str):
                yield o[k]["text"]
        for v in o.values():
            yield from choice_texts(v)
    elif isinstance(o, list):
        for v in o:
            yield from choice_texts(v)


def date_choice_scenes(data, rel):
    """恋人のデート（lover.json の dates と、その topics）で2択を出す台本。見出しは choicePrompt。"""
    for cid, base in ((data.get("dates") or {}) if isinstance(data, dict) else {}).items():
        if isinstance(base, dict) and "optA" in base:
            yield f"{rel} [dates.{cid}]", base
        for i, topic in enumerate(base.get("topics") or [] if isinstance(base, dict) else []):
            if isinstance(topic, dict) and "optA" in topic:
                yield f"{rel} [dates.{cid}.topics[{i}]]", topic


def check_choice(where: str, text: str, errors: list) -> None:
    flen = fullwidth_len(re.sub(r"<[^>]+>", "", text))
    if flen > CHOICE_LIMIT:
        errors.append(f"{where}: 選択肢が全角{flen:g}字（>{CHOICE_LIMIT}）。1行に収まらない → 文言を短く「{text}」")


def check_prompt(where: str, value, errors: list) -> None:
    """選択肢の見出し行（#4562 / #4589）。「〇〇について聞かれている」の短い1行。"""
    if not isinstance(value, str) or not value.strip():
        errors.append(f"{where}: 2択には見出し行 prompt（何に対しての選択か）を付ける（例「大会出場について聞かれている」）")
        return
    for bad in BANNED_ERROR:
        if bad in value:
            errors.append(f"{where}: 見出し行に旧名/旧設定 '{bad}' が混入")
    if DA_RE.search(value):
        errors.append(f"{where}: 見出し行でも略記「DA」は禁止")
    if "\\n" in value or "\n" in value:
        errors.append(f"{where}: 見出し行に手動改行を入れない")
    if (b := bracket_problem(value)):
        errors.append(f"{where}: 見出し行の括弧: {b}")
    if "。" in value:
        errors.append(f"{where}: 見出し行に「。」を入れない（1行の「〇〇について聞かれている」にする）「{value}」")
    if "？" in value or "?" in value:
        errors.append(f"{where}: 見出し行に「どう答える？」などの問いかけを付けない「{value}」")
    if not value.endswith(PROMPT_FORM):
        errors.append(f"{where}: 見出し行は「〇〇について聞かれている」の形にする（例「大会出場について聞かれている」）「{value}」")
    if (flen := fullwidth_len(value)) > PROMPT_LINE_LIMIT:
        errors.append(f"{where}: 見出し行が全角{flen:g}字（>{PROMPT_LINE_LIMIT}）→ 短く「{value}」")


def check_punctuation(where: str, text: str, warns: list) -> None:
    if text != normalize_punctuation(text):
        warns.append(f"{where}: 文末の句読点は削り、文中の区切りは半角スペースに（#6371）")


def check_inner(where: str, value, errors: list, warns: list) -> None:
    """本心も台詞と同じ正史・字数・改行規範で検査する。報酬としては使わない。"""
    if not isinstance(value, str) or not value.strip():
        errors.append(f"{where}: inner は空でない文字列にする")
        return
    text = value.strip()
    wrapped = text if text.startswith("（") and text.endswith("）") else f"（{text}）"
    for bad in BANNED_ERROR:
        if bad in text:
            errors.append(f"{where}: 本心に旧名/旧設定 '{bad}' が混入")
    if DA_RE.search(text):
        errors.append(f"{where}: 本心でも略記「DA」は禁止")
    if problem := bracket_problem(wrapped):
        errors.append(f"{where}: 本心の括弧が壊れている: {problem}")
    if "\\n" in text or "\n" in text:
        warns.append(f"{where}: 本心の手動改行はautoWrapに任せる")
    if fullwidth_len(wrapped) > MAX_PAGE_FULLWIDTH:
        warns.append(f"{where}: 本心が括弧込みで48字を超える。短くするか改ページを確認")
    check_punctuation(where, text, warns)


def extra_inner_fields(o, where, errors, warns):
    """動的デート・友人会話でも、ひよりの欄にだけ本心を置く。"""
    if isinstance(o, dict):
        for key, value in o.items():
            location = f"{where}.{key}"
            if key == "inner":
                if ".hiyori." not in location:
                    errors.append(f"{location}: inner はひより固有の演出")
                check_inner(location, value, errors, warns)
            else:
                extra_inner_fields(value, location, errors, warns)
    elif isinstance(o, list):
        for i, value in enumerate(o):
            extra_inner_fields(value, f"{where}[{i}]", errors, warns)


def main() -> int:
    filt = sys.argv[1] if len(sys.argv) > 1 else None
    files = sorted(p for p in DLG_DIR.glob("*.json") if not filt or filt in p.name)
    if not files:
        print(f"対象ファイルなし（filter={filt!r}）")
        return 1

    whitelist = load_speaker_whitelist()
    errors, warns = [], []

    for path in files:
        rel = path.relative_to(REPO)
        try:
            data = json.loads(path.read_text(encoding="utf-8"))
        except json.JSONDecodeError as e:
            errors.append(f"{rel}: JSON parse error: {e}")
            continue

        file_whitelist = whitelist

        for dlg in data.get("dialogues", []) or []:
            did = dlg.get("dialogue_id", "?")
            greeting = None
            if path.name == "ch3_double_apple.json" and did == "ch3_mukai_arrival":
                lines = dlg.get("lines") or []
                greeting = next((line for prev, line in zip(lines, lines[1:])
                                 if isinstance(prev, dict) and prev.get("flag") == "_met_mashiro"), None)
            for loc, ln in iter_lines(dlg):
                if not isinstance(ln, dict):
                    continue
                where = f"{rel} [{did} / {loc}]"

                if ln.get("type") == "choice":
                    for t in choice_texts({"choices": ln.get("choices")}):
                        check_choice(where, t, errors)
                        check_punctuation(where, t, warns)
                    if len(ln.get("choices") or []) >= 2 or "prompt" in ln:
                        check_prompt(where, ln.get("prompt"), errors)
                    if "text" in ln:
                        errors.append(f"{where}: 選択ブロックの text は画面に出ない。何に対しての選択かは prompt に書く")

                sp = ln.get("speaker")
                if sp is not None and sp not in file_whitelist:
                    errors.append(f"{where}: 未登録の speaker '{sp}'（characters.json に無い）")
                if sp == "samechan" and ln.get("face") == "ventriloquism" and ln.get("voice") != "korochan":
                    errors.append(f'{where}: 腹話術の名札には "voice": "korochan" が必要（{ln.get("text", "")}）')

                if "inner" in ln:
                    if sp != "hiyori" or ln.get("type"):
                        errors.append(f"{where}: inner はひよりの通常台詞行だけに付ける")
                    if not isinstance(ln.get("text"), str) or not ln["text"].strip():
                        errors.append(f"{where}: inner だけの行にはせず、表の台詞を置く")
                    check_inner(f"{where} / inner", ln["inner"], errors, warns)

                text = ln.get("text")
                if not isinstance(text, str):
                    continue

                # 初対面で呼び方を教わるまでの挨拶だけは「さん」付け。
                first_greeting = (ln is greeting and sp == "hajime"
                                  and text == "よろしくお願いします ましろさん")
                for bad in BANNED_ERROR:
                    if bad in text and not (bad == "ましろさん" and first_greeting):
                        errors.append(f"{where}: 旧名/旧設定 '{bad}' が混入")
                if DA_RE.search(text):
                    errors.append(f"{where}: 略記「DA」は禁止（必ず「ダブルアップル」と書く）")
                if (b := bracket_problem(text)):
                    warns.append(f"{where}: {b}。一文が吹き出しをまたいでいる（心の声は各行を（）で閉じる）")
                for bad in BANNED_WARN:
                    if bad in text:
                        warns.append(f"{where}: 要確認語 '{bad}'（ステ名として使っていないか）")

                if "\\n" in text or "\n" in text:
                    warns.append(f"{where}: 手動改行を含む（画面合わせには使わず、演出意図と語中分割を確認）")

                check_punctuation(where, text, warns)
                flen = fullwidth_len(text)
                if flen > MAX_PAGE_FULLWIDTH:
                    warns.append(f"{where}: 1台詞が全角{flen:.0f}字（>48）。改ページで割れやすい → 台詞を分ける")

                if "上がった" in text and CUE_RE.search(text):
                    phrase = "大きく上がった" if "大きく上がった" in text else \
                             "かなり上がった" if "かなり上がった" in text else \
                             "少し上がった" if "少し上がった" in text else "上がった"
                    stats = "/".join(s for s in (STAT_WORDS + ["好感度"]) if s in text)
                    warns.append(f"{where}: 報酬キュー検出（{stats}・{phrase}）→ 意図通りか確認")

    for path in EXTRA_CHOICE_FILES:
        if filt and filt not in path.name:
            continue
        rel = path.relative_to(REPO)
        try:
            data = json.loads(path.read_text(encoding="utf-8"))
        except (OSError, json.JSONDecodeError) as e:
            errors.append(f"{rel}: 読めない: {e}")
            continue
        for t in choice_texts(data):
            check_choice(str(rel), t, errors)
        extra_inner_fields(data, str(rel), errors, warns)
        for where, sc in date_choice_scenes(data, str(rel)):
            check_prompt(where, sc.get("choicePrompt"), errors)

    friend_path = REPO / "remake" / "data" / "friends.json"
    if not filt or filt in friend_path.name:
        extra_inner_fields(json.loads(friend_path.read_text(encoding="utf-8")), str(friend_path.relative_to(REPO)), errors, warns)

    if warns:
        print(f"⚠️  WARN ({len(warns)})")
        for w in warns:
            print("   " + w)
        print()
    if errors:
        print(f"❌ ERROR ({len(errors)})")
        for e in errors:
            print("   " + e)
        print(f"\n{len(files)} ファイル走査。ERROR {len(errors)} / WARN {len(warns)}")
        return 1

    print(f"✅ OK — {len(files)} ファイル走査。ERROR 0 / WARN {len(warns)}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
