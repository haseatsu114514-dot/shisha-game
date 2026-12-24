# ココタン（トングうさぎ・現行版）

2026-12-24 オーナー採用。候補からの経緯は [cocotan-usagi-20261223](../cocotan-usagi-20261223/README.md)、前の版は [cocotan-tsuppari](../cocotan-tsuppari/README.md)。

角炭の体に、1本のトングが耳として付いたうさぎ。片耳は立ち、片耳はたれる。耳は銀色と灰色の溝だけで**ピンクは使わない**（オーナー指定）。丸く大きな目、薄いピンクの頬、赤い蝶タイ、白い手袋と靴、短い金マイク。性格・内部ID（`pakki`、一台勝負のカードは `packy`）は変えていない。

## 表情

| ファイル | 意味 |
|---|---|
| `normal` | 普段。採用されたB2の絵そのもの |
| `smile` | 目を閉じた笑い、高く手を振る |
| `excited` | 熱の入った実況。拳を上げ、体が下から赤く熱を持つ |
| `surprise` | 驚き。たれた耳も立つのはこの表情だけ |
| `evil` | 煽り。半目で口元に手 |
| `angry` | 真剣・怒り。白い眉と拳、体に熱 |
| `smoke` | 「し〜っ」。目を閉じ、指を口に当てる |
| `blaze` | 開幕コール。全身が赤熱し、背後に炎 |
| `rainbow` | 第4章の結果だけ。マイクを下ろし、涙目で虹色の煙 |

ほかに `intro`（登場カットイン）、`dot`（ドット絵モード）、`symbol`（スロットの図柄・スロノート・リーチ）、`icon`（顔アイコン・LIME・ランプ）。`symbol` と `icon` は、小さくても顔が読めるよう耳を短く描いた頭だけの絵。スロットの当たりで光るオレンジの顔（`remake/img/ui/pakki-slot/lamp-cocotan-lit.webp`）は、`icon` の黒い炭の面だけを `assemble.py` の `lit()` で塗り替えて作る。

## 作り方

1. `generate.py <名前>` … `normal.png` を参照に、`prompts.json` の指示で画像APIから1024角の透過PNGを描く（鍵は環境変数 `OPENAI_API_KEY`）。
2. `comics.py` … ロード漫画3話6コマ。`comics/first/` は描き直す前の2コマ。
3. `assemble.py` … ゲームの場所へ書き出す。立ち絵9表情は全部同じ量だけ動かして896×1200に置くので、表情を替えても体の位置がずれない。漫画は元のコマ（git の履歴）を残し、ココタンの周りだけを新しい絵に替える。
4. `python3 remake/tools/build_manifest.py --portraits-only pakki`、`--portrait-variants-only pakki`、`--intros-only pakki` で目録と WebP。
5. `python3 tools/make_face_icons.py pakki` で顔アイコン（元は `assets/ui/lime/pakki-a.png`）。全員分の画像の実体（Git LFS）が要る。

耳が長く、手の動きで測った中心がぶれるので、会話では全表情共通の中心を使う（`data/characters.json` の `spriteAnchor: "body"`、`remake/js/looks/vertical/talk.js`）。
