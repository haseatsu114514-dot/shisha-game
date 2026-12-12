// 吸い出しの結果が出るまで、組み上げた一台の絵だけを先に読んでおく。
import { el } from "../../../core/util.js";
import { state } from "../../../core/state.js";
import { imgFileUrl } from "../../../core/img-file.js";
import { pickHomeRigId, PRO_RIG, SUMI_RIG } from "../../../core/home-rig-pick.js";
import { servedMixWords } from "../../../craft/served-eval.js";

export function prepareServing(cs) {
  if (!cs || cs.mode === "drill") return null;
  const home = cs.mode === "home" && pickHomeRigId(state?.owned);
  const official = cs.mode === "tournament" || cs.previewCup || (cs.mode === "rehearsal" && !cs.practiceKind);
  const rig = home || (official ? PRO_RIG : null);
  const name = rig === PRO_RIG ? "pro" : rig === SUMI_RIG ? "tabletop" : rig;
  const practice = imgFileUrl("ui/scene_props/shisha_c_station.webp");
  const image = el("img", { alt: "ホースとハガルを取り付けた完成品", draggable: "false" });
  if (name) image.addEventListener("error", () => { image.src = practice; }, { once: true });
  image.src = name ? imgFileUrl(`ui/served/served_${name}.webp`) : practice;
  return image;
}

// 金の縁取りと光は画面側で動かす。台の上から煙を出さない。
const arch = `<svg viewBox="0 0 300 450" fill="none" stroke="currentColor" aria-hidden="true">
  <path d="M8 450V154a142 142 0 0 1 284 0v296M15 450V154a135 135 0 0 1 270 0v296" stroke-width=".9"/>
  <path d="M23 450V154a127 127 0 0 1 254 0v296" stroke-dasharray="1 6" stroke-width="2.8"/>
  <path d="M8 139l6 15-6 15-6-15zM292 139l6 15-6 15-6-15z" fill="currentColor"/>
</svg>`;

export function servingScene(cs, image, serving) {
  const blend = cs.blindService ? "" : servedMixWords(cs);
  const glints = [[18, 25], [79, 17], [25, 65], [68, 44], [87, 75], [34, 8], [12, 50], [73, 86]];
  return el("section.vtc-serve", { dataset: { test: "vt-craft-serve" } }, [
    el("div.vtc-serve-title", [
      el("small", { text: serving ? "SHISHA SERVED" : "SHISHA COMPLETE", "aria-hidden": "true" }),
      el("strong", serving ? "シーシャ提供" : "シーシャ完成"),
    ]),
    el("div.vtc-serve-stage", [
      el("div.vtc-serve-arch", { html: arch }),
      el("i.vtc-serve-plinth"),
      image,
      ...glints.map(([x, y], i) => el("i.vtc-serve-star", {
        style: { left: x + "%", top: y + "%", "--lag": (i * 137) + "ms", "--size": (i % 3 + 1) },
      })),
    ]),
    blend && el("b.vtc-serve-blend", blend),
  ]);
}
