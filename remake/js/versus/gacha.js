// 仮のくじ。本実装までのあいだ、コイン1枚でフレーバーか隠しキャラを出す。
import { el } from "../core/util.js";
import { FLAVORS, shortFlavor, saveProgress } from "./rules.js";
import { gachaPool } from "./roster.js";

const pick = (list, random) => list[Math.floor(random() * list.length)];

export function pullGacha(progress, { tutorial = false, random = Math.random } = {}) {
  const characters = gachaPool(progress);
  if (tutorial) {
    if (!characters.length) return { progress, prize: null };
    const who = pick(characters, random);
    return {
      prize: { kind: "character", id: who.id, name: who.name, shop: who.shop },
      progress: { ...progress, unlocks: [...progress.unlocks, who.id], gachaTutorial: true },
    };
  }
  if ((progress.coins ?? 0) < 1) return { progress, prize: null, reason: "coins" };
  const flavors = Object.keys(FLAVORS).filter(id => !progress.flavors.includes(id));
  const wantCharacter = characters.length && (!flavors.length || random() < 0.45);
  const paid = { ...progress, coins: progress.coins - 1 };
  if (wantCharacter) {
    const who = pick(characters, random);
    return {
      prize: { kind: "character", id: who.id, name: who.name, shop: who.shop },
      progress: { ...paid, unlocks: [...paid.unlocks, who.id] },
    };
  }
  if (!flavors.length) return { progress, prize: null, reason: "empty" };
  const id = pick(flavors, random);
  return {
    prize: { kind: "flavor", id, name: shortFlavor(id) },
    progress: { ...paid, extraFlavors: [...(paid.extraFlavors ?? []), id], flavors: [...paid.flavors, id] },
  };
}

function prizeText(prize) {
  if (!prize) return "これ以上は出ないよ";
  return prize.kind === "character"
    ? prize.name + "が使えるようになったッ！ " + prize.shop + "でも対戦できるよ"
    : prize.name + "が棚に並んだッ！ 何度でも使えるよ";
}

export function openGacha({ progress, save, sound, tutorial = false }) {
  return new Promise(resolve => {
    let current = progress;
    const coins = el("b", String(current.coins ?? 0));
    const result = el("p.sv-gacha-result", { role: "status" });
    const pull = el("button.sv-go", { type: "button", text: tutorial ? "タダで1回引く" : "1コインで引く" });
    const skip = tutorial && el("button.sv-back", { type: "button", text: "とばす" });
    const close = el("button.sv-judges-close", { type: "button", text: "閉じる" });
    const dialog = el("dialog.sv-gacha", { "aria-label": "くじ" }, [
      el("header", [el("h2", "くじ"), el("span", ["コイン ", coins])]),
      tutorial && el("div.sv-gacha-coach", [
        el("img", { src: "img/ui/face_icons/new/face_pakki.webp", alt: "" }),
        el("div", [
          el("p", "ココナッツ炭の妖精 ココタンですッ！"),
          el("p", "コインで くじが引けるッ！ キャラか フレーバーが出るよ"),
          el("p", "最初の一回はタダで かくしキャラが必ず当たるッ！"),
        ]),
      ]),
      result,
      el("footer", [pull, skip, !tutorial && close].filter(Boolean)),
    ]);
    const finish = next => {
      dialog.close();
      dialog.remove();
      resolve(next);
    };
    const apply = next => {
      current = next.progress;
      coins.textContent = String(current.coins ?? 0);
      result.textContent = prizeText(next.prize);
      save?.(current);
      saveProgress(current);
    };
    pull.onclick = () => {
      sound?.("confirm");
      const next = pullGacha(current, { tutorial });
      if (next.reason === "coins") { result.textContent = "コインが足りないよ"; return; }
      apply(next);
      pull.disabled = true;
      if (tutorial) finish(current);
    };
    if (skip) skip.onclick = () => {
      sound?.("cursor");
      apply(pullGacha(current, { tutorial: true }));
      finish(current);
    };
    close.onclick = () => finish(current);
    dialog.addEventListener("close", () => resolve(current), { once: true });
    document.body.append(dialog);
    dialog.showModal();
    pull.focus({ preventScroll: true });
  });
}

export function maybeTutorial(progress) {
  return !progress.gachaTutorial && (progress.coins ?? 0) > 0;
}
