// 生成素材は静かな枠と質感。文字・回数・温度・針は実際のDOMで動かす。
import { DB, makingUrl } from "../core/data.js";
import { craftStageEnabled } from "./stage-layout.js";

const SKINS = { button: "ui_craft_button.png", refresh: "ui_refresh_button.png", panel: "ui_craft_panel.png", inhale: "ui_mockup_inhale_button.png" };
const skinUrl = file => new URL(`../../img/ui/${file}.webp`, import.meta.url).href;
const SHARED = ["craft-night/backdrop", "craft-night/board", "craft-night/window", "craft-night/frame"];
const STAGE_SHARED = ["craft-glass/panel", "craft-glass/key", "craft-glass/key-amber", "craft-glass/frame", "craft-glass/voice-plate"];
const DIAL = ["craft-glass/dial-bezel", "craft-glass/dial-glass"];

// 本編のバンドルと個別 CSS の試遊で同じ URL を使う。工程固有の装飾は入場では待たない。
const sharedSkinUrls = () => [...SHARED, ...(craftStageEnabled() ? STAGE_SHARED : [])].map(skinUrl);
export const craftSkinUrls = () => [
  ...[SKINS.button, SKINS.panel].map(makingUrl).filter(Boolean),
  ...sharedSkinUrls(),
];
export function craftStepSkinUrls(step) {
  if (step === "water") return [skinUrl("craft-glass/water-gauge-frame")];
  const stage = craftStageEnabled();
  const files = [];
  if (["heat", "care"].includes(step)) files.push(stage ? "craft-stage/counter-stone" : "craft-night/stage-kitchen");
  if (stage && ["mix", "pack", "holes", "timer", "steam"].includes(step)) files.push("craft-stage/counter-mat");
  if (!stage && ["holes", "timer"].includes(step)) files.push("craft-night/stage-workbench");
  if (stage && ["pull", "care"].includes(step)) files.push(...DIAL);
  if (stage && step === "pull") files.push("craft-glass/stage-leather");
  if (step === "care") files.push("making/coal_just", "making/coal_white");
  return files.map(skinUrl);
}

/** 起動後の空き時間に、制作の枠の絵を先に読んでおく（初めての作業台で待たないように）。読み込みの順位は低く */
export function warmCraftStyleImages() {
  return Promise.all(sharedSkinUrls().map(url => new Promise(resolve => {
    const img = new Image();
    img.fetchPriority = "low";
    img.onload = img.onerror = () => resolve();
    img.src = url;
  })));
}

export function applyCraftSkin(root) {
  for (const [id, file] of Object.entries(SKINS)) {
    const url = makingUrl(file), box = DB.manifest.makingBox?.[file];
    if (!url || !box) continue;
    const [l, t, r, b] = box;
    const w = r - l, h = b - t;
    if (w <= 0 || h <= 0) continue;
    // CSS変数の相対URLはCSSファイル基準になる。公開先のサブディレクトリにも対応する。
    root.style.setProperty(`--craft-${id}-art`, `url("${new URL(url, document.baseURI).href}")`);
    // 元PNGの透明な余白だけを表示時に吸収し、絵そのものをボタンに合わせる。
    // 吸うボタンのbboxには外光も含むため、枠本体が操作領域の高さに届くよう少し広げる。
    root.style.setProperty(`--craft-${id}-size`, `${100 / w}% ${(id === "inhale" ? 108 : 100) / h}%`);
    root.style.setProperty(`--craft-${id}-position`, `${w < 1 ? l / (1 - w) * 100 : 50}% ${h < 1 ? t / (1 - h) * 100 : 50}%`);
  }
  root.dataset.artSkin = "true";
}
