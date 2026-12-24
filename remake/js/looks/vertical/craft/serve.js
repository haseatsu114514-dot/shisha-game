// 吸い出しに入ったところで、この一台に必要な絵だけ先に読み込む。
import { el } from "../../../core/util.js";
import { imgFileUrl } from "../../../core/img-file.js";
import { state } from "../../../core/state.js";
import { equippedSkin, equippedHandleSkin } from "../../../core/tool-skins.js";
import { servingGear, ZOOM_LENS } from "./serve-gear.js";
import { servedArt, rigProjection } from "../../../craft/served-art.js";
import { soulBonus } from "../../../core/recipe-book.js";
import { SKILL_TUNING } from "../../../core/growth-effects.js";
import { servedMixWords } from "../../../craft/served-eval.js";
import { servingFlavors } from "./serve-flavors.js";
import { rigModelName } from "./rig-model.js";
import { colorHose, mountDeskMouthpiece } from "./hose.js";

export function prepareServing(cs) {
  if (!cs || cs.mode === "drill") return null;
  const name = rigModelName(cs) || "c_station";
  const equipment = servingGear(name, cs);
  const bowl = equipment.bowl.front(), hms = equipment.hms.front();
  const body = el("img.vtc-serve-body", {
    src: servedArt("served_" + name), alt: "完成したシーシャ台", draggable: "false",
  });
  const { height, width, center, size } = rigProjection(name);
  const model = el("span.vtc-serve-model", { style: {
    "--aspect": width / 1000, "--head-center": center / 10 + "%", "--head-size": size / 10 + "%",
    "--zoom": height / 23,
  } }, [body, bowl, hms]);
  if (name !== "c_station") colorHose(body, name, equippedSkin(state, "hose"));
  mountDeskMouthpiece(body, name, equippedSkin(state, "mouthpiece"), equippedHandleSkin(state));
  const photo = el("span.vtc-serve-photo", [model]);
  const gear = equipment.label;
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

  // 通信エラー時に部品が浮かないよう完成済みの代替絵を一枚だけ使う。
  const fallback = () => {
    body.style.clipPath = "";
    body.src = imgFileUrl("ui/scene_props/shisha_c_station.webp");
    model.replaceChildren(body);
    inspect.disabled = true;
    inspect.removeAttribute("aria-pressed");
    inspect.setAttribute("aria-label", gear);
    lens.remove();
  };
  for (const image of [body, bowl, hms]) image.addEventListener("error", fallback, { once: true });
  return inspect;
}

export function servingScene(cs, image, serving) {
  const blend = servedMixWords(cs);
  const soul = cs.mixInfo?.soulName;
  const points = cs.mode !== "home" && soulBonus(cs);
  const ring = cs.mode === "tournament" && cs.pull?.smokeRings
    ? cs.pull.doubleRing ? `双煙リング ＋${SKILL_TUNING.doubleRing}点` : `煙の輪 ＋${SKILL_TUNING.smokeRing}点`
    : "";
  return el("section.vtc-serve", { dataset: { test: "vt-craft-serve" } }, [
    el("div.vtc-serve-title", [
      el("strong", soul ? "魂の一台" : serving ? "シーシャ提供" : "シーシャ完成"),
      soul ? el("b.vtc-serve-soul", { text: `「${soul}」` }) : null,
      points || ring ? el("small.vtc-serve-skill", { text: [points && `総合 ＋${points}点`, ring].filter(Boolean).join("　") }) : null,
    ]),
    el("div.vtc-serve-stage", [
      el("i.vtc-serve-plinth"),
      image,
    ]),
    (serving && servingFlavors(cs)) || (blend && el("b.vtc-serve-blend", blend)),
  ]);
}
