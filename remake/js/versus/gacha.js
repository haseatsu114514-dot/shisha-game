// 水煙VS。抽選は pullGacha、保存と画面遷移は openGacha、筐体は kemking.js。
import { el } from "../core/util.js";
import { FLAVORS, freshProgress, shortFlavor, saveProgress } from "./rules.js";
import { GACHA_CAST, gachaPool } from "./roster.js";
import { greetingText } from "./gacha-greetings.js";
import { cabinet, awardCard } from "./kemking.js";

const pick = (list, random) => list[Math.floor(random() * list.length)];

export function pullGacha(progress, { tutorial = false, random = Math.random } = {}) {
  const characters = gachaPool(progress);
  if (tutorial) {
    if (!characters.length) return { progress, prize: null, reason: "empty" };
    const who = pick(characters, random);
    return {
      prize: { kind: "character", id: who.id, name: who.name, shop: who.shop },
      progress: { ...progress, unlocks: [...progress.unlocks, who.id], gachaTutorial: true },
    };
  }
  if ((progress.coins ?? 0) < 1) return { progress, prize: null, reason: "coins" };
  const flavors = Object.keys(FLAVORS).filter(id => !progress.flavors.includes(id));
  if (!characters.length && !flavors.length) return { progress, prize: null, reason: "empty" };
  const wantCharacter = characters.length && (!flavors.length || random() < 0.45);
  const paid = { ...progress, coins: progress.coins - 1 };
  if (wantCharacter) {
    const who = pick(characters, random);
    return {
      prize: { kind: "character", id: who.id, name: who.name, shop: who.shop },
      progress: { ...paid, unlocks: [...paid.unlocks, who.id] },
    };
  }
  const id = pick(flavors, random);
  return {
    prize: { kind: "flavor", id, name: shortFlavor(id) },
    progress: { ...paid, extraFlavors: [...(paid.extraFlavors ?? []), id], flavors: [...paid.flavors, id] },
  };
}

// 引ける景品が残っているか（ボタン状態と案内の判定。抽選自体は pullGacha が正）。
export function gachaAvailability(progress, { tutorial = false } = {}) {
  const characters = gachaPool(progress).length;
  const flavors = Object.keys(FLAVORS).filter(id => !progress.flavors.includes(id)).length;
  if (tutorial) return { canPull: characters > 0, characters, flavors, reason: characters ? null : "empty" };
  if (!characters && !flavors) return { canPull: false, characters, flavors, reason: "empty" };
  if ((progress.coins ?? 0) < 1) return { canPull: false, characters, flavors, reason: "coins" };
  return { canPull: true, characters, flavors, reason: null };
}

function prizeText(prize) {
  if (!prize) return "これ以上は出ないよ";
  return prize.kind === "character"
    ? prize.name + "が対戦で使えるようになったッ！ " + prize.shop + "でも対戦できるよ"
    : prize.name + "が対戦で使えるようになったッ！ 何度でも使えるよ";
}

const GUARD_MS = 200;
const hints = {
  guide: "下を見てね！", pan: "下を見てね！", feed: "カードが出てくるよ！",
  ready: "下に引くか タップ！", pulling: "下に引くか タップ！", release: "どんなカードかな？",
};

// クリア前も博士を分母に含める。最初から持つフレーバーは対象外。
function completion(progress) {
  const initial = freshProgress().flavors;
  const flavors = Object.keys(FLAVORS).filter(id => !initial.includes(id));
  const got = GACHA_CAST.filter(row => progress.unlocks.includes(row.id)).length
    + flavors.filter(id => progress.flavors.includes(id)).length;
  return Math.floor(100 * got / (GACHA_CAST.length + flavors.length));
}

export function openGacha({ progress, save, sound, tutorial = false }) {
  return new Promise(resolve => {
    let current = progress;
    let state = "idle";
    let prize = null;
    let guardUntil = 0;
    let closed = false;
    const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    const king = cabinet({ setState, onTake: reveal, reduced });
    const { card, prepare, flip } = awardCard();
    const call = el("h2.kk-call");
    const tier = el("span.kk-tier");
    const message = el("p.sv-gacha-result", { role: "status" });
    const greeting = el("div.sv-gacha-greeting", { hidden: true });
    const award = el("div.kk-award", { hidden: true }, [
      el("div.kk-banner", [tier, call]), card, message, greeting,
    ]);
    king.view.append(award);
    const hint = el("p.kk-hint", { role: "status" });
    const coach = el("div.sv-gacha-coach", [
      el("img", { src: "img/ui/face_icons/new/face_pakki.webp", alt: "ココタン" }),
      el("div", ["最初の1回はキャラが当たるッ！", el("br"), "次からは1コインで引けるよ"]),
    ]);
    const button = (name, text) => el("button.sv-gacha-" + name, { type: "button", text });
    const again = button("again", "もう1回（1コイン）");
    const skip = button("skip", "スキップ");
    const next = button("next", "次へ");
    const back = button("back", tutorial ? "完了" : "戻る");
    const close = button("close", "閉じる");
    const dialog = el("dialog.sv-gacha", {
      "aria-label": "爆煙王者ケムキング カードガチャ",
      dataset: { mode: tutorial ? "tutorial" : "normal" },
    }, [
      el("header", [close, skip]), king.view,
      el("footer", [hint, coach, back, next, again]), el("div.kk-street"),
    ]);

    function setState(value) {
      state = value;
      if (["guide", "result", "greeting"].includes(state)) guardUntil = Date.now() + GUARD_MS;
      const idle = state === "idle";
      const result = state === "result" || state === "greeting";
      const fighter = prize?.kind === "character";
      dialog.dataset.state = state;
      dialog.dataset.kind = result ? (fighter ? "fighter" : "flavor") : "none";
      const free = tutorial && !current.gachaTutorial;
      const avail = gachaAvailability(current, { tutorial: free });
      const reason = avail.reason === "empty" ? "今引ける景品はすべて獲得しました"
        : avail.reason === "coins" ? "コインが足りないよ" : "";
      if (idle) king.idle(current, free, completion(current), avail.canPull);
      award.hidden = !result;
      skip.hidden = idle || result;
      close.hidden = !skip.hidden;
      coach.hidden = !(idle && free && avail.canPull);
      hint.hidden = result || !coach.hidden;
      hint.textContent = idle ? reason || "「はじめる」を押してね" : hints[state] ?? "";
      greeting.hidden = state !== "greeting";
      message.hidden = !greeting.hidden;
      next.hidden = !(state === "result" && fighter && greetingText(prize.id));
      back.hidden = !result || !next.hidden;
      again.hidden = !result || tutorial || !next.hidden;
      again.disabled = !avail.canPull;
      again.textContent = avail.canPull ? "もう1回（1コイン）" : avail.reason === "coins" ? "コイン不足" : "獲得済み";
    }

    function reveal(from) {
      if (!prize || closed || state === "result" || state === "greeting") return;
      king.stop();
      const fighter = prize.kind === "character";
      call.textContent = fighter ? "参戦ッ！" : "入荷ッ！";
      tier.textContent = fighter ? "レア" : "コモン";
      message.textContent = prizeText(prize);
      sound?.("confirm");
      setState("result");
      if (!reduced) flip(from);
      (next.hidden ? back : next).focus({ preventScroll: true });
    }

    function startDraw() {
      if (closed || (state !== "idle" && (tutorial || !["result", "greeting"].includes(state) || Date.now() < guardUntil))) return;
      const isTutorial = tutorial && !current.gachaTutorial;
      const drawn = pullGacha(current, { tutorial: isTutorial });
      if (!drawn.prize) return;
      // 報酬確定と保存は演出開始時に済ませる。演出中に閉じても失われない。
      current = drawn.progress;
      prize = drawn.prize;
      save?.(current);
      saveProgress(current);
      sound?.("confirm");
      prepare(prize);
      king.dispense();
      skip.focus({ preventScroll: true });
    }

    king.start.onclick = again.onclick = startDraw;
    skip.onclick = () => { if (Date.now() >= guardUntil) reveal(); };
    next.onclick = () => {
      if (Date.now() < guardUntil) return;
      greeting.replaceChildren(el("b", prize.name), el("p", greetingText(prize.id)));
      setState("greeting");
      back.focus({ preventScroll: true });
    };
    back.onclick = () => {
      if (Date.now() < guardUntil) return;
      if (tutorial) { finish(); return; }
      prize = null;
      setState("idle");
      focusStart();
    };
    function focusStart() {
      (king.start.disabled ? close : king.start).focus({ preventScroll: true });
    }
    function finish() {
      if (closed) return;
      closed = true;
      king.destroy();
      if (dialog.open) dialog.close();
      dialog.remove();
      resolve(current);
    }
    close.onclick = finish;
    dialog.addEventListener("close", finish, { once: true });
    dialog.addEventListener("keydown", e => {
      if (e.repeat && (e.key === "Enter" || e.key === " ")) e.preventDefault();
    });
    document.body.append(dialog);
    setState("idle");
    dialog.showModal();
    focusStart();
  });
}

export function maybeTutorial(progress) {
  return !progress.gachaTutorial && (progress.coins ?? 0) > 0;
}
