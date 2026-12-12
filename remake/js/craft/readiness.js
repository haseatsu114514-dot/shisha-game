// 操作に必要な現在の素材を待つ。別工程・全員の全表情は開始条件にしない。
import { makingUrl, portraitInfo, bgUrl, faceIconUrl } from "../core/data.js";
import { timeOfDay } from "../core/state.js";
import { imageReady } from "../core/ui.js";
import { imgFileUrl } from "../core/img-file.js";
import { coalCount, coalTypes } from "./coals.js";
import { coalSpriteFiles } from "./heat_view.js";
import { bowlArtFiles } from "./art.js";
import { equipmentImages } from "./equipment-figure.js";
import { WORKER_SCENES, workerSceneKey, workerSceneUrl } from "./worker-scenes.js";
import { benchBgRef } from "./worker.js";
import { audienceAssetUrls } from "./audience.js";
import { craftStepSkinUrls } from "./skin.js";

const BASE = ["ui_temperature_frame.png", "bench_base.png", "ui_craft_panel.png", "ui_craft_button.png",
  "tournament_stand.png", "bowl_empty_silicone.png"];
const STEPS = {
  setup: ["bowl_empty_phunnel.png", "bowl_empty_clay.png"],
  mix: [], pack: [],
  holes: ["foil_interactive_top.png", "hajime_craft_holes_hover.png", "hajime_craft_holes_contact.png", "hajime_craft_holes_release.png"],
  heat: ["heat_stove.png", "heat_carrier.png"],
  place: ["coal_just.png", "coal_flat_just.png"],
  timer: ["kitchen_timer.png", "hajime_steam_wait.png"],
  steam: ["hajime_steam_wait.png", "ui_refresh_button.png", "steam_mind_world.png",
    "steam_stick_simple_base.png", "steam_refresh_simple.png", "steam_precision_simple.png"],
  pull: ["ui_mockup_inhale_button.png", "ui_mockup_flavor_leaf.png", "ui_temperature_frame.png", "hajime_craft_pull.png"],
};

// 縦画面は本編の操作を写すが、小道具は縦専用の絵に差し替える。
const VERTICAL_STEPS = new Set(["water", "mix", "pack", "holes", "heat", "timer", "steam", "pull", "care", "care1", "care2"]);
const VERTICAL_SHARED_FILES = {
  holes: ["foil_interactive_top.png"],
  heat: ["heat_carrier.png"],
  steam: ["steam_mind_world.png"],
  pull: ["ui_mockup_flavor_leaf.png"],
};
const VERTICAL_PROPS = {
  water: ["ui-sink-faucet", "ui-bottle-open"],
  pack: ["ui-bowl-airy", "ui-bowl-normal", "ui-bowl-firm"],
  heat: ["ui-stove-zoom"],
  timer: ["ui-ktimer-tall"],
};
const VERTICAL_PREVIEW_ART = {
  mix: ["ui-scale", "ui-bowl-empty", "ui-bowl-partial-brown", "ui-bowl-partial", "ui-bowl-normal-brown", "ui-bowl-normal"],
  heat: ["craft-coal-hajime"],
  pull: ["craft-pull-hajime", "craft-pull-hajime-exhale", "craft-coal-hajime"], // 調整を吸わずに戻した結果は炭焼きの立ち姿
};
function verticalCraftAssetUrls(step) {
  const doc = globalThis.document;
  if (doc?.documentElement?.dataset?.vt !== "on") return [];
  const artStep = ["care", "care1", "care2"].includes(step) ? "pull" : step;
  return [
    ...(VERTICAL_PROPS[artStep] || []).map(file => imgFileUrl(`ui/vertical-craft/${file}.webp`)),
    ...(VERTICAL_PREVIEW_ART[artStep] || []).map(file => new URL(`previews/portrait-stage/img/${file}.webp`, doc.baseURI).href),
  ];
}

export function craftAssetUrls(mode = "tournament", { step = "setup", cs = null, count = null } = {}) {
  const care = ["care", "care1", "care2"].includes(step);
  const kind = care ? "pull" : step;
  const backdrop = bgUrl(cs ? benchBgRef(cs) : mode === "tournament" ? "bg_tournament_stage" : "bg_tonari_inside", cs ? timeOfDay() : undefined);
  // 縦画面の作り工程では、隠れている横作業台・手元・観客立ち絵の大量読み込みを待たず、実際に描く素材だけ読む。
  if (globalThis.document?.documentElement?.dataset?.vt === "on" && VERTICAL_STEPS.has(step)) {
    const files = [...(VERTICAL_SHARED_FILES[kind] || [])];
    if (care) {
      const tool = cs?.carePreviewLook || "stove";
      files.push(coalSpriteFiles(cs?.equip?.charcoal).ash);
      if (tool !== "stove") files.push(tool === "basket" ? "heat_carrier.png" : "heat_stove.png");
    }
    if (kind === "heat") {
      const n = count ?? (cs ? coalCount(cs) : 3);
      const types = cs ? coalTypes(cs, n) : ["flat_charcoal", "cube_charcoal"];
      types.forEach(type => files.push(...Object.values(coalSpriteFiles(type))));
    }
    return [...new Set([
      ...files.map(makingUrl),
      ...verticalCraftAssetUrls(step),
      care && cs?.carePreviewLook !== "basket" && imgFileUrl(cs?.carePreviewLook === "counter"
        ? "ui/vertical-craft/craft-coal-hajime.webp" : "ui/vertical-craft/ui-stove-zoom.webp"),
      backdrop,
      imgFileUrl("ui/face_icons/new/face_sumi.webp"),
    ].filter(Boolean))];
  }
  const files = [...BASE, ...(STEPS[kind] || [])];
  const assembly = ["setup", "heat", "place", "timer", "steam", "pull", "serve"].includes(kind)
    ? equipmentImages(cs?.equip, cs?.equipmentSkins) : [];
  const scene = WORKER_SCENES[workerSceneKey(kind, null, mode)];
  if (["mix", "pack"].includes(kind)) files.push(...bowlArtFiles(cs));
  if (kind === "heat") {
    const n = count ?? (cs ? coalCount(cs) : 3);
    const types = cs ? coalTypes(cs, n) : ["flat_charcoal", "cube_charcoal"];
    types.forEach(type => files.push(...Object.values(coalSpriteFiles(type))));
  }
  const people = cs?.audienceIds || (mode === "tournament" ? ["pakki", "sensu", "uezono", "dr_charcoal"] : ["hajime", "sumi"]);
  return [...new Set([
    ...files.map(makingUrl),
    ...assembly,
    scene && workerSceneUrl(scene),
    ...craftStepSkinUrls(care ? "care" : step),
    ...verticalCraftAssetUrls(step),
    backdrop,
    portraitInfo("hajime", mode === "tutorial" && ["setup", "mix"].includes(kind) ? "normal" : "serious", "classic")?.src, // 作業窓の固定配置と同じ版
    ...people.map(faceIconUrl),
    ...audienceAssetUrls(cs || { mode, audienceIds: people }),
  ].filter(Boolean))];
}
export function warmCraftAssets(mode, { timeout = 15000, ...options } = {}) {
  // 開き直す工程の素材を、作業台専用の容量上限内で再利用する。
  return Promise.all(craftAssetUrls(mode, options).map(url => imageReady(url, timeout, { keep: true, pin: true })));
}
