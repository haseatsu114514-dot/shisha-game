// 炭焼き・吸い出し・吐煙の順で正方形3コマ。口元は吐煙1コマの原寸、目は蒸らし絵の百分率。
import { el } from "../core/util.js";
import { imgFileUrl } from "../core/img-file.js";

const poses = {
  naru:        { mouth: [354, 216], eyes: [48, 24] },
  ageha:       { mouth: [366, 249], eyes: [49, 31] },
  adam:        { mouth: [349, 232], eyes: [50, 26] },
  minto:       { mouth: [367, 269], eyes: [50, 31] },
  dr_charcoal: { mouth: [358, 199], eyes: [48, 27] },
};

export function makerPoses({ id, intro }) {
  if (!Object.hasOwn(poses, id)) return null;
  const { mouth, eyes } = poses[id];
  const portrait = imgFileUrl(`ui/versus/poses/${id}-steam.webp`);
  const atlas = imgFileUrl(`ui/versus/poses/${id}.webp`);
  function frame(action, style) {
    const img = el("img", { src: atlas, alt: "", draggable: "false" });
    const sheet = el("span.vd-pose.vd-pose-" + action, { dataset: { character: id }, style }, [img]);
    img.addEventListener("error", () => sheet.replaceWith(intro.cloneNode(false)), { once: true });
    return sheet;
  }
  // 縦画面の吸い出し枠は798×1200。正方形の絵に合わせて煙の起点を移動。
  const x = 53, y = 3.5, width = 95;
  return {
    urls: { heat: [atlas], pull: [atlas], steam: [portrait] },
    heat: () => frame("heat"),
    pull: () => el("div.vd-pull-player.vd-breath", { dataset: { character: id } }, [
      frame("pull", { left: `${x}%`, top: `${y}%`, width: `${width}%` }),
    ]),
    mouth: {
      left: `${x + (mouth[0] / 724 - .5) * width}%`,
      top: `${y + mouth[1] / 724 * width * 798 / 1200}%`,
    },
    steam(closeup = false) {
      const img = el(closeup ? "img.vd-calm.vd-mood" : "img.vd-calm", {
        src: portrait, alt: "", draggable: "false", dataset: { character: id },
        style: { "--eye-x": `${eyes[0]}%`, "--eye-y": `${eyes[1]}%` },
      });
      // 心境欄は読込に成功してから通常の顔と切り替える。
      if (!closeup) img.addEventListener("error", () => img.replaceWith(intro.cloneNode(false)), { once: true });
      return img;
    },
  };
}
