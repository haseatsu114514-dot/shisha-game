// 炭焼き・吸い出し・吐煙の順で正方形3コマ。口元は原画の座標、目は蒸らし絵の百分率。
import { el } from "../core/util.js";
import { imgFileUrl } from "../core/img-file.js";
import { coalHeroArt } from "../looks/vertical/craft/heat-tongs.js";

// 顔と髪飾りが左上の口数表示に隠れないよう、吸い出し枠内の中心と幅を百分率で指定。
const poses = {
  hajime:      { eyes: [50, 28] },
  naru:        { mouth: [355, 219], eyes: [48, 24], pullX: 56 },
  ageha:       { mouth: [355, 280], eyes: [49, 31], pullX: 57, pullWidth: 90 },
  adam:        { mouth: [372, 246], eyes: [50, 26], pullX: 53 },
  minto:       { mouth: [340, 280], eyes: [50, 31], pullX: 56.5 },
  dr_charcoal: { mouth: [357, 241], eyes: [48, 27], pullX: 56.5, pullY: 3.8, pullWidth: 98, tilt: 5.5 },
};

export function makerPoses({ id, intro }) {
  if (!Object.hasOwn(poses, id)) return null;
  const { mouth, eyes, pullX, pullY = 3.5, pullWidth = 95, tilt = 0 } = poses[id];
  const art = (suffix = "") => imgFileUrl(`ui/versus/dot/poses/${id}${suffix}.webp`);
  const portrait = art("-steam");
  // はじめの指はトングの手前に重ね、吸い口・ホースは各ポーズの上から着せ替える。
  if (id === "hajime") {
    const coal = { ...coalHeroArt(), base: art("-heat"), fingers: art("-fingers") };
    // 吸い口の着せ替えは原寸で合成するため、この2枚は798×1200で書き出す。
    const hose = { hold: art("-pull"), rest: art("-exhale") };
    return { coal, hose, steam, urls: { heat: Object.values(coal), pull: Object.values(hose), steam: [portrait] } };
  }
  const atlas = art();
  function frame(action, style) {
    const img = el("img", { src: atlas, alt: "", draggable: "false" });
    const sheet = el("span.vd-pose.vd-pose-" + action, { dataset: { character: id }, style }, [img]);
    img.addEventListener("error", () => sheet.replaceWith(intro.cloneNode(false)), { once: true });
    return sheet;
  }
  // 元のゲーム用画像（1コマ724角）と同じ構図。口元を比率に直し、ドット絵でも回転の中心と煙の起点をそろえる。
  const mouthX = mouth[0] / 724, mouthY = mouth[1] / 724;
  return {
    urls: { heat: [atlas], pull: [atlas], steam: [portrait] },
    heat: () => frame("heat"),
    pull: () => el("div.vd-pull-player.vd-breath", { dataset: { character: id } }, [
      frame("pull", {
        left: `${pullX}%`, top: `${pullY}%`, width: `${pullWidth}%`,
        transformOrigin: `${mouthX * 100}% ${mouthY * 100}%`, rotate: `${tilt}deg`,
      }),
    ]),
    // 正方形の絵から縦画面の吸い出し枠（798×1200）へ換算。
    mouth: {
      left: `${pullX + (mouthX - .5) * pullWidth}%`,
      top: `${pullY + mouthY * pullWidth * 798 / 1200}%`,
    },
    steam,
  };

  function steam(closeup = false) {
    const img = el(closeup ? "img.vd-calm.vd-mood" : "img.vd-calm", {
      src: portrait, alt: "", draggable: "false", dataset: { character: id },
      style: { "--eye-x": `${eyes[0]}%`, "--eye-y": `${eyes[1]}%`, "--calm-tilt": `${tilt}deg` },
    });
    // 心境欄は読込に成功してから通常の顔と切り替える。
    if (!closeup) img.addEventListener("error", () => img.replaceWith(intro.cloneNode(false)), { once: true });
    return img;
  }
}
