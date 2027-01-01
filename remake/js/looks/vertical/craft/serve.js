import { motionOK } from "../../../core/atelier.js";
// 吸い出しに入ったところで、この一台に必要な絵だけ先に読み込む。
import { el } from "../../../core/util.js";
import { imgFileUrl } from "../../../core/img-file.js";
import { state } from "../../../core/state.js";
import { equippedSkin, equippedHandleSkin } from "../../../core/tool-skins.js";
import { servingGear, servingModel, ZOOM_LENS } from "./serve-gear.js";
import { soulBonus } from "../../../core/recipe-book.js";
import { servedMixWords } from "../../../craft/served-eval.js";
import { servingFlavors } from "./serve-flavors.js";
import { rigFinishSkin, rigModelName } from "./rig-model.js";
import { colorHose, finishRig, mountDeskMouthpiece } from "./hose.js";

export function prepareServing(cs) {
  if (!cs || cs.mode === "drill") return null;
  const name = rigModelName(cs) || "c_station";
  const equipment = servingGear(name, cs);
  const { model, body, bowl, hms } = servingModel(name, equipment);
  finishRig(body, name, rigFinishSkin(cs));
  if (name !== "c_station") colorHose(body, name, cs.duelTools?.hose ?? equippedSkin(state, "hose"));
  mountDeskMouthpiece(body, name, cs.duelTools?.mouthpiece ?? equippedSkin(state, "mouthpiece"),
    cs.duelTools ? null : equippedHandleSkin(state));
  // 台を置いた瞬間の水面。ガラスの内側だけに、減衰する反射の輪を重ねる。
  if (motionOK()) {
    const surface = el("i.vtc-serve-water", { "aria-hidden": "true", style: {
      top: name === "tabletop" ? "81%" : name === "c_station" ? "85%" : "82%",
    } });
    model.append(surface);
  }
  const photo = el("span.vtc-serve-photo", [model]);
  const gear = cs.onboarding ? equipment.label.replace("HMD", "HMD（熱管理器）") : equipment.label;
  // 水煙VSでは完成した台だけを全体表示にする。拡大用のボタンや俯瞰絵は作らない。
  const versus = cs.practiceKind === "versus";
  const display = versus ? el("div.vs-serve-full", {
    role: "img", "aria-label": `完成したシーシャ　${gear}`,
    dataset: { test: "vs-serve-full", rig: name, hms: equipment.hms.shape },
  }, [photo]) : inspectGear(name, equipment, gear, photo);

  // 通信エラー時に部品が浮かないよう完成済みの代替絵を一枚だけ使う。
  const fallback = () => {
    body.style.clipPath = "";
    body.src = imgFileUrl("ui/scene_props/shisha_c_station.webp");
    model.replaceChildren(body);
    if (versus) return;
    display.disabled = true;
    display.removeAttribute("aria-pressed");
    display.setAttribute("aria-label", gear);
    display.querySelector(".vtc-serve-lens")?.remove();
  };
  for (const image of [body, bowl, hms]) image.addEventListener("error", fallback, { once: true });
  return display;
}

function inspectGear(name, equipment, gear, photo) {
  const details = el("span.vtc-serve-equipment", gear);
  const lens = el("span.vtc-serve-lens", { html: ZOOM_LENS });
  const inspect = el("button.vtc-serve-inspect", {
    type: "button", "aria-label": `機材を拡大　${gear}`, "aria-pressed": "false",
    dataset: { test: "vt-serve-gear", rig: name, hms: equipment.hms.shape },
    onclick() {
      const on = inspect.getAttribute("aria-pressed") === "true";
      if (!on) equipment.inspect(photo);
      inspect.setAttribute("aria-pressed", String(!on));
      inspect.setAttribute("aria-label", on ? `機材を拡大　${gear}` : "台の全体を見る");
    },
  }, [photo, details, lens]);
  return inspect;
}

// 金の縁取りと光は画面側で動かす。台の上から煙を出さない。
const arch = `<svg viewBox="0 0 300 450" fill="none" stroke="currentColor" aria-hidden="true">
  <path d="M8 450V154a142 142 0 0 1 284 0v296M15 450V154a135 135 0 0 1 270 0v296" stroke-width=".9"/>
  <path d="M23 450V154a127 127 0 0 1 254 0v296" stroke-dasharray="1 6" stroke-width="2.8"/>
  <path d="M8 139l6 15-6 15-6-15zM292 139l6 15-6 15-6-15z" fill="currentColor"/>
</svg>`;

export function servingScene(cs, image, isService) {
  // 水煙VSも「提供」で進むが、審査前は完成した一台を見せる。
  const versus = cs.practiceKind === "versus";
  const serving = isService && !versus;
  const blend = versus ? "" : servedMixWords(cs);
  const soul = cs.mixInfo?.soulName;
  const signature = cs.mode !== "home" && soulBonus(cs) > 0;
  const ring = cs.mode === "tournament" && cs.pull?.smokeRings
    ? cs.pull.doubleRing ? "双煙リング" : "煙の輪"
    : "";
  const effect = ring
    ? `${ring}${signature ? "も決まり " : "で"}総合評価が${signature || cs.pull.doubleRing ? "さらに" : "少し"}上昇`
    : signature ? "総合評価が少し上昇" : "";
  const glints = [[18, 25], [79, 17], [25, 65], [68, 44], [87, 75], [34, 8], [12, 50], [73, 86]];
  return el("section.vtc-serve", { dataset: { test: "vt-craft-serve" } }, [
    el("div.vtc-serve-title", [
      el("small", { text: serving ? "SHISHA SERVED" : "SHISHA COMPLETE", "aria-hidden": "true" }),
      el("strong", soul ? "魂の一台" : serving ? "シーシャ提供" : "シーシャ完成"),
      soul ? el("b.vtc-serve-soul", { text: `「${soul}」` }) : null,
      effect ? el("span.vtc-serve-skill", { text: effect }) : null,
    ]),
    el("div.vtc-serve-stage", [
      el("div.vtc-serve-arch", { html: arch }),
      el("i.vtc-serve-plinth"),
      image,
      ...glints.map(([x, y], i) => el("i.vtc-serve-star", {
        style: { left: x + "%", top: y + "%", "--lag": (i * 137) + "ms", "--size": (i % 3 + 1) },
      })),
    ]),
    (serving && servingFlavors(cs)) || (blend && el("b.vtc-serve-blend", blend)),
  ]);
}
