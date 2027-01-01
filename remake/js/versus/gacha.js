import { cabinetAudio } from "./kemking-audio.js";
// 水煙VS。抽選は pullGacha、保存と画面遷移は openGacha、筐体は kemking.js。
import { el } from "../core/util.js";
import { FLAVORS, ONE_PAN, freshProgress } from "./rules.js";
import { GACHA_CAST, STAGE_CAST } from "./roster.js";
import { greetingText } from "./gacha-greetings.js";
import { cabinet, awardCard } from "./kemking.js";
import { canSaveHere, directLink } from "./save-guide.js";
import { gachaAvailability, prizeInfo, pullGacha, reserveDraw } from "./gacha-draw.js";

export { gachaAvailability, pullGacha };

const CALLS = { character: "参戦ッ！", stage: "開店ッ！", flavor: "入荷ッ！" };
const TEXTS = {
  character: ({ name }) => name + "が対戦で使えるようになったッ！",
  stage: ({ name }) => name + "が開いたッ！ 好きな選手で対戦しよう。設定の「12店の味めぐり」へ",
  flavor: ({ name }) => name + "を入荷！ ストーリーで次の周回も使えるよ",
};
// キャラとステージはレア。排出口から煙が出て、札が光る。
const isRare = prize => prize.kind !== "flavor";

const GUARD_MS = 200;

// 店の報酬はカードで先に仕入れた葉と重なることがある。
export function shopReward(progress, rival) {
  const owned = progress.extraFlavors.includes(rival.reward);
  const newPan = progress.defeated.length === 1 ? ONE_PAN.filter(id => !progress.extraFlavors.includes(id)).length : 0;
  return {
    owned,
    caption: owned ? "入荷済み・次の周回も使える" : rival.name + "の得意な味（今回のみ）",
    bonus: newPan ? "ONE PANの" + newPan + "種も今回のみ解禁！" : "",
  };
}

// 周回で減らないカードと、今周だけ使える店の報酬を分ける。
function completion(progress) {
  const initial = freshProgress().flavors;
  const total = GACHA_CAST.length + STAGE_CAST.length + Object.keys(FLAVORS).length - initial.length;
  const got = progress.unlocks.length + progress.stages.length + progress.extraFlavors.filter(id => !initial.includes(id)).length;
  const temporary = progress.flavors.filter(id => !initial.includes(id) && !progress.extraFlavors.includes(id));
  return { percent: Math.floor(100 * got / total), temporary: temporary.length };
}

export function openGacha({ progress, save, tutorial = false }) {
  return new Promise(resolve => {
    let current = progress;
    let releaseDraw;
    let state = "idle";
    let prizes = current.pendingGacha?.map(prizeInfo) ?? [];
    let index = 0, writing = false;
    const prize = () => prizes[index];
    let guardUntil = 0;
    let closed = false;
    const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    const audio = cabinetAudio();
    const king = cabinet({ setState, onResult: reveal, play: audio.play, reduced });
    let reviewing = !!prizes.length;
    const { card, prepare } = awardCard();
    const call = el("h2.kk-call");
    const tier = el("span.kk-tier");
    const message = el("p.sv-gacha-result", { role: "status" });
    const greeting = el("div.sv-gacha-greeting", { hidden: true });
    const award = el("div.kk-award", { hidden: true }, [
      el("div.kk-banner", [tier, call]), card, message, greeting,
    ]);
    king.view.append(award);
    const hint = el("p.kk-hint", { role: "status" });
    const blockedSave = !canSaveHere();
    const saveHelp = () => hint.replaceChildren(...(window.top !== window
      ? [directLink("保存できません　別タブで開く")]
      : ["保存を許可してから開き直してください"]));
    const coach = el("div.sv-gacha-coach", [
      el("img", { src: "img/ui/face_icons/new/face_pakki.webp", alt: "ココタン" }),
      el("div", ["最初の1回はキャラが当たるッ！", el("br"), "次からは1コインで引けるよ"]),
    ]);
    const button = (name, text) => el("button.sv-gacha-" + name, { type: "button", text });
    const again = button("again", "もう1回（1コイン）");
    const batch = button("batch", "");
    const skip = button("skip", "スキップ");
    const next = button("next", "次へ");
    const back = button("back", "完了");
    const close = button("close", "閉じる");
    const dialog = el("dialog.sv-gacha", {
      "aria-label": "爆煙王者ケムキング カードガチャ",
      dataset: { mode: tutorial ? "tutorial" : "normal" },
    }, [
      el("header", [close, skip]), king.view,
      el("footer", [hint, coach, batch, back, next, again]), el("div.kk-street"),
    ]);

    function setState(value) {
      state = value;
      if (["guide", "result", "greeting", "summary"].includes(state)) guardUntil = Date.now() + GUARD_MS;
      const idle = state === "idle", summary = state === "summary", failed = state === "error";
      const result = state === "result" || state === "greeting";
      const multiple = prizes.length > 1;
      const speak = state === "result" && prize().kind === "character" && greetingText(prize().id);
      dialog.dataset.state = state;
      dialog.dataset.kind = result ? prize().kind : "none";
      // 表示中の獲得分は確定済み。「もう1回」は結果の確認と次の購入を一度に保存する。
      const confirmed = { ...current, pendingGacha: undefined };
      const avail = gachaAvailability(confirmed);
      const ten = gachaAvailability(confirmed, { count: 10 });
      const reason = avail.reason === "empty" ? "今引ける景品はすべて獲得しました"
        : avail.reason === "coins" ? "コインが足りないよ" : "";
      if (idle || failed) king.idle(current, avail.free, completion(current), idle && avail.canPull && !blockedSave);
      else king.start.hidden = true;
      award.hidden = !(result || summary);
      card.hidden = summary;
      skip.hidden = idle || summary || failed || (result && !multiple);
      skip.textContent = result ? "まとめて見る" : "スキップ";
      close.hidden = !(idle || summary || result || failed);
      coach.hidden = !(idle && avail.free && avail.canPull && !blockedSave);
      batch.hidden = !idle || ten.count < 2 || blockedSave;
      batch.disabled = !ten.canPull;
      batch.textContent = ten.count + "連（" + ten.cost + "コイン）";
      hint.hidden = !coach.hidden || !(idle || failed || state === "guide");
      hint.textContent = idle ? reason || "「はじめる」を押してね" : "カードが でてくるよ！";
      if (idle && blockedSave) saveHelp();
      greeting.hidden = state !== "greeting";
      message.hidden = !greeting.hidden;
      next.hidden = !summary && !(result && (speak || multiple));
      next.textContent = summary ? "1枚ずつ見る" : speak ? "次へ"
        : index + 1 < prizes.length ? "次のカード" : "結果一覧";
      back.hidden = !summary && (!result || !next.hidden);
      again.hidden = !result || tutorial || !next.hidden || blockedSave;
      again.disabled = !avail.canPull;
      again.textContent = avail.canPull ? "もう1回（1コイン）" : avail.reason === "coins" ? "コイン不足" : "獲得済み";
    }

    function reveal() {
      if (!prize() || closed || writing) return;
      king.stop();
      const { kind } = prize(), rare = isRare(prize());
      call.textContent = CALLS[kind];
      tier.textContent = (rare ? "レア" : "コモン") + (prizes.length > 1 ? " " + (index + 1) + "/" + prizes.length : "");
      message.textContent = TEXTS[kind](prize());
      audio.stop();
      audio.play(rare ? "rare" : "common");
      setState("result");
      (next.hidden ? back : next).focus({ preventScroll: true });
    }

    // まとめて開いても全ての札を見直せる。中断時は次回の入場で先頭から再表示する。
    function summary() {
      reviewing = true;
      audio.stop();
      call.textContent = "今回のカード";
      tier.textContent = prizes.length + "枚";
      message.replaceChildren(...prizes.map(row => el("span", [row.name, el("br")])));
      setState("summary");
      back.focus({ preventScroll: true });
    }

    async function write(value) {
      writing = dialog.inert = true;
      let result, release;
      try {
        if (value.pendingGacha) release = await reserveDraw(current);
        result = release === null ? null : await save(value);
      }
      catch { result = false; }
      finally { writing = dialog.inert = false; }
      if (result === true) {
        releaseDraw?.();
        releaseDraw = release;
        current = value;
        return true;
      }
      release?.();
      setState("error");
      hint.textContent = result === null ? "記録が変わりました 開き直してください" : "保存できませんでした コインはそのままです";
      if (result === false && window.top !== window) saveHelp();
      close.focus({ preventScroll: true });
      return false;
    }

    const blocked = () => closed || writing || Date.now() < guardUntil;
    async function startDraw(count) {
      if (blockedSave || blocked() || (state !== "idle" && (tutorial || again.hidden))) return;
      const free = gachaAvailability(current).free;
      const drawn = pullGacha({ ...current, pendingGacha: undefined }, { count });
      if (!drawn.prize) return;
      audio.stop();
      audio.play("click");
      if (!await write(drawn.progress)) return;
      reviewing = false;
      prizes = drawn.prizes;
      index = 0;

      prepare(prize());
      king.dispense({ rare: isRare(prize()), free });
      skip.focus({ preventScroll: true });
    }

    king.start.onclick = again.onclick = () => startDraw(1);
    batch.onclick = () => startDraw(10);
    skip.onclick = () => {
      if (blocked() || skip.hidden) return;
      if (state === "result" || state === "greeting") summary();
      else reveal();
    };
    next.onclick = () => {
      if (blocked() || next.hidden) return;
      if (state === "result" && prize().kind === "character" && greetingText(prize().id)) {
        greeting.replaceChildren(el("b", prize().name), el("p", greetingText(prize().id)));
        setState("greeting");
        (next.hidden ? back : next).focus({ preventScroll: true });
        return;
      }
      if (state === "summary") index = 0;
      else if (index + 1 < prizes.length) index++;
      else return summary();
      prepare(prize());
      if (reviewing) return reveal();
      guardUntil = Date.now() + GUARD_MS;
      audio.stop();
      king.dispense({ rare: isRare(prize()), quick: true });
      skip.focus({ preventScroll: true });
    };
    back.onclick = async () => {
      if (blocked() || back.hidden) return;
      const { pendingGacha, ...confirmed } = current;
      if (!await write(confirmed)) return;
      if (tutorial) return finish();
      prizes = [];
      index = 0;
      guardUntil = Date.now() + GUARD_MS;
      audio.stop();
      setState("idle");
      focusStart();
    };
    function focusStart() {
      (king.start.disabled ? close : king.start).focus({ preventScroll: true });
    }
    function finish() {
      if (closed || writing) return;
      closed = true;
      releaseDraw?.();
      audio.destroy();
      king.destroy();
      if (dialog.open) dialog.close();
      dialog.remove();
      resolve(current);
    }
    close.onclick = finish;
    dialog.addEventListener("cancel", event => { if (writing) event.preventDefault(); });
    dialog.addEventListener("close", finish, { once: true });
    dialog.addEventListener("keydown", e => {
      if (e.repeat && (e.key === "Enter" || e.key === " ")) e.preventDefault();
    });
    document.body.append(dialog);
    setState("idle");
    dialog.showModal();
    if (prizes.length) {
      prepare(prize());
      reveal();
    } else focusStart();
  });
}

export function maybeTutorial(progress) {
  return !progress.gachaTutorial && (progress.coins ?? 0) > 0 && gachaAvailability(progress).free;
}
