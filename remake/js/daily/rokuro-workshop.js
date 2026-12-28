import { glazeImage } from "../core/making-art.js";
import { el } from "../core/util.js";
import { participationTicket } from "../core/participation.js";
import { state, config, save } from "../core/state.js";
import { on } from "../core/bus.js";
import { addMoney } from "../core/stats.js";
import { spendableMoney } from "../core/travel-budget.js";
import { bgUrl } from "../core/data.js";
import { layers, modal, setBg, showScreen, toast } from "../core/ui.js";
import { readDialogues } from "../core/chapter-data.js";
import { currentBgm, playBgm, stopBgm } from "../core/audio.js";
import { ROKURO_FEE, ROKURO_PLACE, collectRokuro, fireRokuro, hagalSpec, keepsOlderPiece, kilnPiece, rokuroKey, workshopOpen } from "../core/rokuro.js";
import { TIERS, TIER_LABEL, defaultTier, openTiers, recordTierClear, rememberTier, tierRecord } from "../core/play-tiers.js";
import { play } from "../vn/engine.js";
import { playIntro } from "../vn/intro.js";
import { runRokuro } from "../minigames/rokuro.js";
import { arrivalSeenKey } from "./venue-arrivals.js";

function pickupTicket(spec, status) {
  const photo = el("span.rokuro-photo", [el("img", { ...glazeImage(spec.art.cool), alt: spec.name })]);
  return el("div.participation-ticket.rokuro-pickup", [
    photo,
    el("div", [
      el("div.rokuro-assessment", [
        el("b", { text: `${TIER_LABEL[spec.tier]}　評価${spec.grade}` }),
        el("span", { text: status }),
      ]),
      el("div", { text: `容量 ${spec.capacity}g　適温幅 ×${spec.widthFactor.toFixed(2)}` }),
      el("div", { text: spec.quirk }),
      el("small", { text: "受け取り無料・行動消費なし" }),
    ]),
  ]);
}

const ids = ["first", "guide", "return", "firing", "drying", "pickup", "photo"].map(name => "ch3_kumogama_" + name);
const photoSeen = arrivalSeenKey("ch3_kumogama_photo");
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
    const read = async (name, backgroundProp) => {
      if (!current()) return false;
      const result = await play(dialogues["ch3_kumogama_" + name], { signal: controller.signal, backgroundProp });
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
      const photo = pending.warped === true && !owner.flags[photoSeen];
      if (!await read(photo ? "photo" : "pickup")) return false;
      // 受け取りを後日にしても同じ器を二度撮らない。
      if (photo) { owner.flags[photoSeen] = true; save(); }
      const spec = hagalSpec(pending);
      const held = owner.flags._rokuro_pieces?.[rokuroKey(pending.shape, pending.family)];
      const keepBest = keepsOlderPiece(owner, pending);
      const heldLabel = held ? `${TIER_LABEL[TIERS.includes(held.tier) ? held.tier : "normal"]}${held.grade}` : "";
      const status = keepBest ? "手元優先" : held ? "記録更新" : "初入手";
      const use = keepBest ? `手元の${heldLabel}を残す` : held ? `手元の${heldLabel}と入れ替える` : "";
      const pick = await modal({ title: spec.name, signal: controller.signal,
        renderDetails: () => pickupTicket(spec, status),
        body: [spec.family === "phunnel" ? "保温系と好相性" : "直熱系向き",
          pending.warped && "縁に歪みあり", use].filter(Boolean).join(" "),
        options: [{ label: keepBest ? "手元の器を装備" : "受け取って装備", value: "equip", test: "rokuro-equip", primary: true },
          { label: keepBest ? "装備を変えずに完了" : "受け取って保管", value: "store", test: "rokuro-store" },
          { label: "あとで受け取る", value: null, test: "rokuro-back" }] });
      if (pick && current() && kilnPiece(owner) === pending && collectRokuro(owner, pick === "equip")) save();
      return false;
    }

    const affordable = () => spendableMoney(owner) >= ROKURO_FEE;
    const playNow = await modal({ title: ROKURO_PLACE.label, signal: controller.signal,
      renderDetails: () => participationTicket("kumogama", "ろくろ体験", { fee: ROKURO_FEE, action: "昼1回" }),
      body: affordable() ? "窯入れで精算 中断は消費なし 翌日から無料で受け取れます" : "体験料が足りません",
      options: [{ label: "ハガルを挽く", sub: "ファンネル／ストレート", value: true, disabled: !affordable(), primary: true, test: "rokuro-play" },
        { label: "地図に戻る", value: false, test: "rokuro-back" }] });
    if (!playNow || !current() || !affordable()) return false;
    const before = currentBgm();
    stopBgm(0.3);
    let result;
    try {
      result = await runRokuro({ host: document.body, signal: controller.signal, muted: !!(config.mute || config.muted),
        volume: config.seVolume, musicVolume: config.bgmVolume, time,
        tiers: openTiers(owner, "rokuro"), tier: defaultTier(owner, "rokuro"), cleared: tierRecord(owner, "rokuro").cleared });
    } finally {
      if (before && current()) playBgm(before);
    }
    // 窯入れの一言の間はまだ未精算。挽いた形を会話にだけ渡す。
    if (!result || !current() || !await read("firing", result) || !affordable() || kilnPiece(owner)) return false;
    // 窯入れ・支払い・段のクリアと、呼び出し側の昼→夜を同じ保存に収める。
    holdSaveUntilActionEnds?.();
    if (!fireRokuro(owner, result)) return false;
    addMoney(-ROKURO_FEE);
    rememberTier(owner, "rokuro", result.tier);
    // この回（「もう一度」を含む）にクリアした段のうち、いちばん上を記録する（下の段も一緒に。上級を初めてなら growth.js が火種を精算する）
    const top = [...TIERS].reverse().find(t => result.clears.includes(t));
    if (top) recordTierClear(owner, "rokuro", top);
    return true;
  } catch (error) {
    if (current()) { console.error(error); toast("工房を開けませんでした 地図からもう一度入れます"); }
    return false;
  } finally {
    active = false;
    stopWatching();
    signal?.removeEventListener("abort", cancel);
    window.removeEventListener("pagehide", cancel);
    controller.abort();
  }
}
