import { state, config, save } from "../core/state.js";
import { on } from "../core/bus.js";
import { addMoney } from "../core/stats.js";
import { spendableMoney } from "../core/travel-budget.js";
import { bgUrl } from "../core/data.js";
import { layers, modal, setBg, showScreen, toast } from "../core/ui.js";
import { readDialogues } from "../core/chapter-data.js";
import { currentBgm, playBgm, stopBgm } from "../core/audio.js";
import { ROKURO_FEE, ROKURO_PLACE, collectRokuro, fireRokuro, kilnPiece, workshopOpen } from "../core/rokuro.js";
import { hagalSpec, GRADES } from "../../previews/rokuro/model.mjs";
import { play } from "../vn/engine.js";
import { playIntro } from "../vn/intro.js";
import { runRokuro } from "../minigames/rokuro.js";

const ids = ["first", "guide", "return", "firing", "drying", "pickup"].map(name => "ch3_kumogama_" + name);
let active = false;

export async function visitWorkshop({ signal, isCurrent = () => true, holdSaveUntilActionEnds } = {}) {
  const owner = state;
  if (active || signal?.aborted || !isCurrent() || !workshopOpen(owner)) return false;
  active = true;
  const { day, slot, chapter } = owner;
  const controller = new AbortController();
  const current = () => state === owner && owner.day === day && owner.slot === slot && owner.chapter === chapter && isCurrent() && !controller.signal.aborted;
  const cancel = () => controller.abort();
  const stopWatching = on("state-replaced", () => { if (state !== owner) cancel(); });
  signal?.addEventListener("abort", cancel, { once: true });
  window.addEventListener("pagehide", cancel, { once: true });
  const time = slot === 0 ? "day" : "night";
  try {
    const dialogues = await readDialogues("ch3_kumogama", ids);
    if (!current()) return false;
    showScreen("none", null);
    layers.hud.classList.remove("show");
    await setBg(bgUrl("bg_kumogama_studio_" + time), { fast: true });
    const read = async name => {
      if (!current()) return false;
      const result = await play(dialogues["ch3_kumogama_" + name], { signal: controller.signal });
      return current() && !!result && !result.cancelled;
    };
    if (!current()) return false;
    if (!owner.flags._intro_meguru) {
      if (!await read("first")) return false;
      await playIntro("meguru");
      if (!current()) return false;
    }
    const pending = kilnPiece(owner);
    if (!owner.flags._rokuro_guided) {
      if (!await read("guide")) return false;
      owner.flags._rokuro_guided = true;
      save();
    } else if (!pending && !await read("return")) return false;

    if (pending) {
      if (day < pending.readyDay) { await read("drying"); return false; }
      if (!await read("pickup")) return false;
      const spec = hagalSpec(pending);
      const best = owner.flags._rokuro_pieces?.[pending.shape]?.grade;
      const keepBest = GRADES.indexOf(best) >= GRADES.indexOf(pending.grade);
      const pick = await modal({ title: spec.name, signal: controller.signal,
        body: `焼き上がりは評価${pending.grade}。${pending.warped ? "口縁に少し歪みがある。" : ""}${keepBest ? "手元の同じ形の器（評価" + best + "）を残す。" : "今日からシーシャ作りに使える。"}`,
        options: [{ label: "受け取って装備", value: "equip", test: "rokuro-equip", primary: true },
          { label: "受け取ってしまう", value: "store", test: "rokuro-store" },
          { label: "あとで受け取る", value: null, test: "rokuro-back" }] });
      if (pick && current() && kilnPiece(owner) === pending && collectRokuro(owner, pick === "equip")) save();
      return false;
    }

    const affordable = () => spendableMoney(owner) >= ROKURO_FEE;
    const playNow = await modal({ title: ROKURO_PLACE.label, signal: controller.signal,
      body: "昼の行動を1回使ってハガルを挽く。焼き上がりは翌日。" + (affordable() ? "" : " 体験料が足りない。"),
      options: [{ label: "ろくろ体験　3,000円", value: true, disabled: !affordable(), primary: true, test: "rokuro-play" },
        { label: "地図に戻る", value: false, test: "rokuro-back" }] });
    if (!playNow || !current() || !affordable()) return false;
    const before = currentBgm();
    stopBgm(0.3);
    let result;
    try {
      result = await runRokuro({ host: document.getElementById("stage"), signal: controller.signal, muted: !!config.mute, volume: config.seVolume, time });
    } finally {
      if (before && current()) playBgm(before);
    }
    if (!result || !current() || !await read("firing") || !affordable() || kilnPiece(owner)) return false;
    // 窯入れ・支払いと、呼び出し側の昼→夜を同じ保存に収める。
    holdSaveUntilActionEnds?.();
    if (!fireRokuro(owner, result)) return false;
    addMoney(-ROKURO_FEE);
    return true;
  } catch (error) {
    if (current()) { console.error(error); toast("工房を開けませんでした。地図からもう一度入れます"); }
    return false;
  } finally {
    active = false;
    stopWatching();
    signal?.removeEventListener("abort", cancel);
    window.removeEventListener("pagehide", cancel);
    controller.abort();
  }
}
