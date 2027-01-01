// 水煙VSガチャ（くじ）。抽選は pullGacha の純関数、画面・演出は openGacha の状態機械。
// ケムキングとカードの絵は #6479（Blender）完成後に GACHA_ART へパスを入れて差し替える。
// それまではプレースホルダ表示で、抽選・解放・保存・挨拶の口は完成形として動く。
import { el } from "../core/util.js";
import { FLAVORS, shortFlavor, saveProgress } from "./rules.js";
import { GACHA_CAST, gachaPool } from "./roster.js";
import { greetingText } from "./gacha-greetings.js";

// #6479 納品物の差し替え口。ファイル配置後に各パスを有効化するだけでよい。
// 想定配置: remake/img/ui/versus/gacha/kemking/{idle,drawing,result,greeting}.webp
//           remake/img/ui/versus/gacha/card/{back,fighter,flavor}.webp
// ケムキングは透過・表示枠1:1、カードは透過・表示枠2:3。名前は画像に焼かずDOMで出す。
export const GACHA_ART = Object.freeze({
  kemking: { idle: null, drawing: null, result: null, greeting: null },
  card: { back: null, fighter: null, flavor: null },
});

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
    ? prize.name + "が使えるようになったッ！ " + prize.shop + "でも対戦できるよ"
    : prize.name + "が棚に並んだッ！ 何度でも使えるよ";
}

const DRAW_MS = 1200;
const GUARD_MS = 200;

export function openGacha({ progress, save, sound, tutorial = false }) {
  return new Promise(resolve => {
    let current = progress;
    let state = "idle"; // idle | drawing | result | greeting
    let pending = null; // 確定済みの抽選結果 { prize }
    let timer = null;
    let guardUntil = 0;
    let closed = false;
    const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

    const coins = el("b", String(current.coins ?? 0));
    const kingImg = el("img", { alt: "", hidden: true });
    const kingLabel = el("span.sv-gacha-art-label", "ケムキング（仮）");
    const king = el("div.sv-gacha-king", { dataset: { art: "placeholder" } }, [kingImg, kingLabel]);
    const cardImg = el("img", { alt: "", hidden: true });
    const cardLabel = el("span.sv-gacha-art-label", "カード（仮）");
    const card = el("div.sv-gacha-card", { dataset: { art: "placeholder", face: "back" }, hidden: true }, [cardImg, cardLabel]);
    const message = el("p.sv-gacha-result", { role: "status", "aria-live": "polite" });
    const greeting = el("div.sv-gacha-greeting", { hidden: true }, [
      el("b.sv-gacha-greeting-name"),
      el("p.sv-gacha-greeting-text"),
    ]);
    const collection = el("div.sv-gacha-collection");
    const pull = el("button.sv-go", { type: "button" });
    const skip = el("button.sv-back", { type: "button", text: "スキップ", hidden: true });
    const next = el("button.sv-go", { type: "button", text: "次へ", hidden: true });
    const back = el("button.sv-back", { type: "button", text: "戻る", hidden: true });
    const close = el("button.sv-judges-close", { type: "button", text: "閉じる" });
    const dialog = el("dialog.sv-gacha", {
      "aria-label": "くじ",
      dataset: { state: "idle", mode: tutorial ? "tutorial" : "normal", kind: "none" },
    }, [
      el("header", [el("h2", "くじ"), el("span", ["コイン ", coins])]),
      tutorial && el("div.sv-gacha-coach", [
        el("img", { src: "img/ui/face_icons/new/face_pakki.webp", alt: "" }),
        el("div", [
          el("p", "ココナッツ炭の妖精 ココタンですッ！"),
          el("p", "コインで くじが引けるッ！ キャラか フレーバーが出るよ"),
          el("p", "最初の一回はタダで かくしキャラが必ず当たるッ！"),
        ]),
      ]),
      el("div.sv-gacha-stage", [king, card]),
      message,
      greeting,
      collection,
      el("footer", [pull, skip, next, back, close]),
    ]);

    // 絵の差し替え口。パス未設定・読み込み失敗のあいだはプレースホルダのまま。
    const showArt = (box, img, label, src, fallbackText) => {
      label.textContent = fallbackText;
      if (!src) { img.hidden = true; label.hidden = false; box.dataset.art = "placeholder"; return; }
      img.onload = () => { img.hidden = false; label.hidden = true; box.dataset.art = "ready"; };
      img.onerror = () => { img.hidden = true; label.hidden = false; box.dataset.art = "placeholder"; };
      if (img.getAttribute("src") !== src) img.src = src;
      else if (img.complete && img.naturalWidth) img.onload();
    };

    const renderCollection = () => {
      const unlocked = GACHA_CAST.filter(row => current.unlocks.includes(row.id)).length;
      const flavorTotal = Object.keys(FLAVORS).length;
      const flavorOwned = Object.keys(FLAVORS).filter(id => current.flavors.includes(id)).length;
      collection.replaceChildren(
        el("p.sv-gacha-collection-head", `隠しキャラ ${unlocked} / ${GACHA_CAST.length}　フレーバー ${flavorOwned} / ${flavorTotal}`),
        el("ul.sv-gacha-collection-list", GACHA_CAST.map(row => {
          const open = current.unlocks.includes(row.id);
          // 未解放は名前・肩書きを出さない（博士もクリア前後を問わず「？」）。
          return el("li", { dataset: { open: open ? "1" : "0" } }, open ? row.name : "？");
        })),
      );
    };

    const render = () => {
      dialog.dataset.state = state;
      dialog.dataset.kind = state === "result" || state === "greeting"
        ? (pending?.prize?.kind === "character" ? "fighter" : "flavor") : "none";
      coins.textContent = String(current.coins ?? 0);
      const avail = gachaAvailability(current, { tutorial: tutorial && !current.gachaTutorial });
      pull.hidden = !(state === "idle" || state === "result" || state === "greeting") || (tutorial && state !== "idle");
      pull.textContent = tutorial && state === "idle" ? "タダで1回引く" : "もう1回引く（1コイン）";
      if (state === "idle" && !tutorial) pull.textContent = "1コインで引く";
      pull.disabled = !avail.canPull;
      skip.hidden = state !== "drawing";
      next.hidden = !(state === "result" && pending?.prize?.kind === "character");
      back.hidden = !(state === "result" || state === "greeting") || (state === "result" && pending?.prize?.kind === "character");
      back.textContent = tutorial ? "完了" : "戻る";
      close.hidden = state === "drawing";
      greeting.hidden = state !== "greeting";
      card.hidden = state === "idle" || state === "greeting";
      card.dataset.face = state === "result" ? "front" : "back";
      const kingState = state === "drawing" ? "drawing" : state === "greeting" ? "greeting" : state === "result" ? "result" : "idle";
      showArt(king, kingImg, kingLabel, GACHA_ART.kemking[kingState],
        { idle: "ケムキング（仮）", drawing: "ケムキング抽選中（仮）", result: "ケムキング（仮）", greeting: "ケムキング（仮）" }[kingState]);
      if (!card.hidden) {
        const face = card.dataset.face;
        showArt(card, cardImg, cardLabel,
          face === "back" ? GACHA_ART.card.back : GACHA_ART.card[dialog.dataset.kind],
          face === "back" ? "カード裏面（仮）" : (pending?.prize?.name ?? "カード（仮）"));
      }
      if (state === "idle" && !message.textContent) {
        message.textContent = avail.reason === "empty" ? "現在引ける景品はすべて獲得しました"
          : avail.reason === "coins" ? "コインが足りないよ" : "";
      }
      renderCollection();
    };

    const setState = nextState => {
      state = nextState;
      guardUntil = Date.now() + GUARD_MS;
      render();
    };

    const reveal = () => {
      if (state !== "drawing" || closed) return;
      clearTimeout(timer); timer = null;
      message.textContent = prizeText(pending?.prize);
      sound?.("confirm");
      setState("result");
    };

    const startDraw = () => {
      if (closed || state === "drawing" || Date.now() < guardUntil && state !== "idle") return;
      const isTutorial = tutorial && !current.gachaTutorial;
      const drawn = pullGacha(current, { tutorial: isTutorial });
      if (!drawn.prize) {
        message.textContent = drawn.reason === "coins" ? "コインが足りないよ" : "現在引ける景品はすべて獲得しました";
        render();
        return;
      }
      // 報酬確定と保存は演出開始時に済ませる。演出中に閉じても失われない。
      current = drawn.progress;
      pending = { prize: drawn.prize };
      save?.(current);
      saveProgress(current);
      message.textContent = "";
      sound?.("confirm");
      setState("drawing");
      if (reduced) reveal();
      else timer = setTimeout(reveal, DRAW_MS);
    };

    pull.onclick = startDraw;
    skip.onclick = () => { if (Date.now() >= guardUntil) reveal(); };
    next.onclick = () => {
      if (Date.now() < guardUntil) return;
      greeting.querySelector(".sv-gacha-greeting-name").textContent = pending.prize.name;
      greeting.querySelector(".sv-gacha-greeting-text").textContent = greetingText(pending.prize.id);
      message.textContent = "";
      setState("greeting");
    };
    back.onclick = () => {
      if (Date.now() < guardUntil) return;
      if (tutorial) { finish(); return; }
      pending = null;
      message.textContent = "";
      setState("idle");
    };
    const finish = () => {
      if (closed) return;
      closed = true;
      clearTimeout(timer); timer = null;
      if (dialog.open) dialog.close();
      dialog.remove();
      resolve(current);
    };
    close.onclick = finish;
    dialog.addEventListener("close", finish, { once: true });
    document.body.append(dialog);
    render();
    dialog.showModal();
    pull.focus({ preventScroll: true });
  });
}

export function maybeTutorial(progress) {
  return !progress.gachaTutorial && (progress.coins ?? 0) > 0;
}
