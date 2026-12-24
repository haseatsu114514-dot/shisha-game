// 炭の上面の傾きに合わせて左手前と右奥を挟む。奥の腕は奥行きの分だけ短く見える。
import { state } from "../../../core/state.js";
import { equippedSkin } from "../../../core/tool-skins.js";
import { imgFileUrl } from "../../../core/img-file.js";
import { tongArt } from "../tong-preview.js";
export { tongPreview } from "../tong-preview.js";

// 先読みと立ち絵で、装備中の一本だけを下地・指と一緒に使う。
export function coalHeroArt(skin = equippedSkin(state, "tongs")) {
  const id = skin?.portrait ?? skin?.id ?? "silver";
  return {
    base: imgFileUrl("ui/vertical-craft/craft-coal-hajime-base.webp"),
    tongs: imgFileUrl(`ui/vertical-craft/craft-coal-tongs-${id}.webp`),
    fingers: imgFileUrl("ui/vertical-craft/craft-coal-hajime-fingers.webp"),
  };
}

export function grabCoal(button) {
  const skin = equippedSkin(state, "tongs");
  const tool = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  tool.classList.add("vtc-coal-tong");
  tool.setAttribute("aria-hidden", "true");
  tool.setAttribute("viewBox", "0 0 100 80.5");
  if (skin) tool.dataset.skin = skin.id;
  // 各画像の上面に合わせる。フラットの歯先は (34, 46) と (66, 4.75)、キューブは13上。
  tool.innerHTML = tongArt(skin, button.dataset.shape === "cube" ? -132 : -119);
  button.append(tool);
  // ほぼ閉じて降ろす → 前後の縁を歯先で挟む → 20ms 静止して親の炭と一緒に上がる。
  tool.animate([
    { transform: "translateY(-158%)", opacity: 0 },
    { opacity: 1, offset: .24 },
    { transform: "translateY(0)", opacity: 1 },
  ], { duration: 120, easing: "cubic-bezier(.28,.05,.32,1)" });
  for (const jaw of tool.querySelectorAll(".vtc-tong-jaw")) {
    // 開くと手前は少し下、奥は少し上に投影される。閉じる間も丸穴の位置は固定する。
    const reach = jaw.dataset.side === "near" ? 1.02 : .975;
    jaw.animate([
      { transform: `scaleY(${reach}) rotate(-1deg)` },
      { transform: "scaleY(1) rotate(0deg)" },
    ], { delay: 114, duration: 86, easing: "ease-in-out", fill: "backwards" });
  }
}
