// 操作に必要な現在の素材を待つ。別工程・全員の全表情は開始条件にしない。
import { portraitInfo, bgUrl, faceIconUrl } from "../core/data.js";
import { makingArtUrl } from "../core/making-art.js";
import { timeOfDay } from "../core/state.js";
import { imageReady } from "../core/ui.js";
import { imgFileUrl, vsGearPath } from "../core/img-file.js";
import { portraitOnly } from "../core/portrait-mode.js";
import { generatedFlavorArt } from "../daily/shop-product-art.js";
import { coalCount, coalTypes } from "./coals.js";
import { coalSpriteFiles } from "./heat_view.js";
import { bowlArtFiles, mountedBowlArtFile } from "./art.js";
import { WORKER_SCENES, workerSceneKey, workerSceneUrl } from "./worker-scenes.js";
import { benchBgRef } from "./worker.js";
import { audienceAssetUrls } from "./audience.js";
import { craftStepSkinUrls } from "./skin.js";
import { servedArt, swapArt } from "./served-art.js";
import { rigModelName } from "../looks/vertical/craft/rig-model.js";
import { careCoalFiles } from "../looks/vertical/craft/care-coals.js";
import { coalHeroArt } from "../looks/vertical/craft/heat-tongs.js";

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
const VERTICAL_STEPS = new Set(["water", "mix", "pack", "holes", "heat", "timer", "steam", "pull", "care", "care1", "care2", "care3"]);
const VERTICAL_SHARED_FILES = {
  holes: ["foil_interactive_top.png"],
  heat: ["heat_carrier.png"],
  steam: ["steam_mind_world.png"],
  pull: ["ui_mockup_flavor_leaf.png"],
};
const VERTICAL_PROPS = {
  water: ["ui-sink-faucet", "ui-bottle-open"],
  heat: ["ui-stove-zoom"],
  timer: ["ui-ktimer-tall"],
};
const VERTICAL_PREVIEW_ART = {
  mix: ["ui-scale"],
  pull: ["craft-pull-hajime", "craft-pull-hajime-exhale"],
};
function verticalCraftAssetUrls(step, cs) {
  const doc = globalThis.document;
  if (doc?.documentElement?.dataset?.vt !== "on") return [];
  const artStep = ["care", "care1", "care2", "care3"].includes(step) ? "pull" : step;
  const props = (VERTICAL_PROPS[artStep] || []).map(file => imgFileUrl(`ui/vertical-craft/${file}.webp`));
  if (artStep === "water" && (cs?.practiceKind === "versus" || cs?.duelTools?.rig)) props.push(servedArt("water_" + (rigModelName(cs) || "pro")));
  // 炭を取る瞬間のトングも選手の絵と一緒に読み込む。
  if (artStep === "heat" && cs?.duelTools?.tongs) props.push(coalHeroArt(cs.duelTools.tongs).jaw);
  if (cs?.makerPoses?.urls[artStep]) return [...props, ...cs.makerPoses.urls[artStep]];
  if (cs?.craftPortrait && ["heat", "pull"].includes(artStep)) {
    return [...props, cs.craftPortrait.src];
  }
  return [
    ...props,
    ...(artStep === "heat" ? Object.values(coalHeroArt()) : []),
    ...(VERTICAL_PREVIEW_ART[artStep] || []).map(file => new URL(vsGearPath(`previews/portrait-stage/img/${file}.webp`), doc.baseURI).href),
  ];
}

export function craftAssetUrls(mode = "tournament", { step = "setup", cs = null, count = null } = {}) {
  // VSは機材選択済み。縦の最初の画面は水入れなので、裏の機材選択台の絵は待たない。
  if (step === "setup" && cs?.practiceKind === "versus" && portraitOnly()) step = "water";
  const care = ["care", "care1", "care2", "care3"].includes(step);
  const kind = care ? "pull" : step;
  const backdrop = bgUrl(cs ? benchBgRef(cs) : mode === "tournament" ? "bg_tournament_stage" : "bg_tonari_inside", cs ? timeOfDay() : undefined);
  // 縦画面の作り工程では、隠れている横作業台・手元・観客立ち絵の大量読み込みを待たず、実際に描く素材だけ読む。
  if (globalThis.document?.documentElement?.dataset?.vt === "on" && VERTICAL_STEPS.has(step)) {
    const files = [...(VERTICAL_SHARED_FILES[kind] || [])];
    if (kind === "mix" || kind === "pack") files.push(...bowlArtFiles(cs, kind));
    const swap = care ? swapArt(rigModelName(cs) || "c_station", cs) : null;
    if (kind === "heat") {
      const n = count ?? (cs ? coalCount(cs) : 3);
      const types = cs ? coalTypes(cs, n) : ["flat_charcoal", "cube_charcoal"];
      types.forEach(type => files.push(...Object.values(coalSpriteFiles(type))));
    }
    return [...new Set([
      ...files.map(makingArtUrl),
      ...verticalCraftAssetUrls(step, cs),
      ...(swap ? [swap.tray, swap.base, swap.open, swap.closed].map(servedArt) : []),
      ...(care ? [...["care-coal-pot", "care-coal-pot-lit"].map(name => imgFileUrl(`ui/vertical-craft/${name}.webp`)), ...careCoalFiles(cs || {})] : []),
      backdrop,
      imgFileUrl("ui/face_icons/new/face_sumi.webp"),
    ].filter(Boolean))];
  }
  const files = [...BASE, ...(STEPS[kind] || [])];
  if (["setup", "heat", "place", "timer", "steam", "pull"].includes(kind)) {
    const mounted = mountedBowlArtFile(cs);
    if (mounted) files.push(mounted);
  }
  const scene = WORKER_SCENES[workerSceneKey(kind, null, mode)];
  if (["mix", "pack"].includes(kind)) files.push(...bowlArtFiles(cs, kind));
  if (kind === "heat") {
    const n = count ?? (cs ? coalCount(cs) : 3);
    const types = cs ? coalTypes(cs, n) : ["flat_charcoal", "cube_charcoal"];
    types.forEach(type => files.push(...Object.values(coalSpriteFiles(type))));
  }
  const people = cs?.audienceIds || (mode === "tournament" ? ["pakki", "sensu", "uezono", "dr_charcoal"] : ["hajime", "sumi"]);
  return [...new Set([
    ...files.map(makingArtUrl),
    scene && workerSceneUrl(scene),
    ...craftStepSkinUrls(care ? "care" : step),
    ...verticalCraftAssetUrls(step, cs),
    backdrop,
    portraitInfo("hajime", mode === "tutorial" && ["setup", "mix"].includes(kind) ? "normal" : "serious", "classic")?.src, // 作業窓の固定配置と同じ版
    ...people.map(faceIconUrl),
    ...audienceAssetUrls(cs || { mode, audienceIds: people }),
  ].filter(Boolean))];
}
export function warmCraftAssets(mode, { timeout = 15000, ...options } = {}) {
  // 開き直す工程の素材を、作業台専用の容量上限内で再利用する。
  const ready = Promise.all(craftAssetUrls(mode, options).map(url => imageReady(url, timeout, { keep: true, pin: true })));
  // VSは水入れ中に次の棚の箱も読む。箱の通信が遅くても配合の開始を待たせない。
  if (options.step === "mix" && options.cs?.practiceKind === "versus" && portraitOnly()) {
    for (const id of options.cs.orderFlavorIds || []) {
      const url = generatedFlavorArt(id)?.url;
      if (url) void imageReady(url, null, { keep: true });
    }
  }
  return ready;
}
