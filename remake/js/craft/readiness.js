// 操作に必要な現在の素材を待つ。別工程・全員の全表情は開始条件にしない。
import { makingUrl, portraitInfo, bgUrl, faceIconUrl } from "../core/data.js";
import { timeOfDay } from "../core/state.js";
import { imageReady } from "../core/ui.js";
import { coalCount, coalTypes } from "./coals.js";
import { coalSpriteFiles } from "./heat_view.js";
import { bowlArtFiles } from "./art.js";
import { WORKER_SCENES, workerSceneKey } from "./worker-scenes.js";
import { benchBgRef } from "./worker.js";
import { audienceAssetUrls } from "./audience.js";
import { craftStepSkinUrls } from "./skin.js";

const BASE = ["ui_temperature_frame.png", "bench_base.png", "ui_craft_panel.png", "ui_craft_button.png",
  "hookah_base.png", "hookah_stem.png", "hookah_tray.png", "bowl_empty_silicone.png"];
const STEPS = {
  setup: ["bowl_empty_phunnel.png", "bowl_empty_clay.png"],
  mix: [], pack: [],
  holes: ["foil_interactive_top.png", "hajime_craft_holes_hover.png", "hajime_craft_holes_contact.png", "hajime_craft_holes_release.png"],
  heat: ["heat_stove.png", "heat_carrier.png"],
  place: ["coal_just.png", "coal_flat_just.png"],
  timer: ["kitchen_timer.png", "hajime_steam_wait.png"],
  steam: ["hajime_steam_wait.png", "ui_refresh_button.png", "ui_temperature_frame.png"],
  pull: ["ui_mockup_inhale_button.png", "ui_mockup_flavor_leaf.png", "ui_temperature_frame.png", "hajime_craft_pull.png"],
};
export function craftAssetUrls(mode = "tournament", { step = "setup", cs = null, count = null } = {}) {
  const care = ["care", "care1", "care2"].includes(step);
  const kind = care ? "pull" : step;
  const files = [...BASE, ...(STEPS[kind] || [])];
  const scene = WORKER_SCENES[workerSceneKey(kind, null, mode)];
  if (scene) files.push(scene.file);
  if (["mix", "pack"].includes(kind)) files.push(...bowlArtFiles(cs));
  if (kind === "heat") {
    const n = count ?? (cs ? coalCount(cs) : 3);
    const types = cs ? coalTypes(cs, n) : ["flat_charcoal", "cube_charcoal"];
    types.forEach(type => files.push(...Object.values(coalSpriteFiles(type))));
  }
  const people = cs?.audienceIds || (mode === "tournament" ? ["pakki", "sensu", "uezono", "dr_charcoal"] : ["hajime", "sumi"]);
  return [...new Set([
    ...files.map(makingUrl),
    ...craftStepSkinUrls(care ? "care" : step),
    bgUrl(cs ? benchBgRef(cs) : mode === "tournament" ? "bg_tournament_stage" : "bg_tonari_inside", cs ? timeOfDay() : undefined),
    portraitInfo("hajime", mode === "tutorial" && ["setup", "mix"].includes(kind) ? "normal" : "serious", "classic")?.src, // 作業窓の固定配置と同じ版
    ...people.map(faceIconUrl),
    ...audienceAssetUrls(cs || { mode, audienceIds: people }),
  ].filter(Boolean))];
}
export function warmCraftAssets(mode, { timeout = 15000, ...options } = {}) {
  // 開き直す工程の素材を、作業台専用の容量上限内で再利用する。
  return Promise.all(craftAssetUrls(mode, options).map(url => imageReady(url, timeout, { keep: true, pin: true })));
}
