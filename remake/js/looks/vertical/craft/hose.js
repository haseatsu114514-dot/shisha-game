// BlenderのHoseだけを同じ正射影で描いた陰影。金具・ハンドルやガラスの奥は元の絵を保つ。
import { rigProjection, servedArt } from "../../../craft/served-art.js";

let nextId = 0;
// 卓上の陰影と吸い出しの立ち絵で、同じ色の暗部・中間色・ハイライトを使う。
function surfaceColors(skin) {
  const channels = ["R", "G", "B"].map((channel, i) => {
    const values = [skin.dark, skin.base, skin.light].map(hex => parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16) / 255);
    return `<feFunc${channel} type="table" tableValues="${values.join(" ")}"/>`;
  });
  return `<feComponentTransfer>${channels.join("")}</feComponentTransfer>`;
}

export function colorHose(body, model, skin, held = false) {
  if (!skin || !body) return;
  // 特注台は限定色もポート・ガラス・ホースが同形。卓上と手持ちで手前の曲がり方だけが異なる。
  const shape = model.startsWith("stand_custom_") ? "stand_custom" : model;
  const url = servedArt(`hose_${held ? "held" : "served"}_${shape}`);
  const { width } = rigProjection(shape);
  const id = `hose-color-${++nextId}`;
  const layer = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  layer.setAttribute("aria-hidden", "true");
  layer.dataset.hoseSkin = skin.id;
  layer.setAttribute("viewBox", `0 0 ${width} 1000`);
  if (body.ownerSVGElement) {
    // 自宅はSVG内の座標。viewBoxが台の上下の余白を切り取る前の原寸で重ねる。
    layer.setAttribute("width", width);
    layer.setAttribute("height", 1000);
  } else {
    layer.style.cssText = "position:absolute;inset:0;width:100%;height:100%;pointer-events:none";
  }
  layer.innerHTML = `
    <defs><filter id="${id}" color-interpolation-filters="sRGB">
      ${surfaceColors(skin)}
    </filter></defs>
    <image width="${width}" height="1000" filter="url(#${id})" href="${url}"/>`;
  body.after(layer);
}

// craft-pull-hajime と -exhale の原寸座標。銀の継ぎ手の下から黒い輪郭の内側を通す。
const PORTRAIT_TUBE = {
  hold: "M599 647 Q602 637 614 638 L618 646 C642 699 657 752 668 805 C682 870 690 935 702 1000 C713 1067 728 1133 734 1200 H714 C707 1133 693 1067 682 1000 C671 935 662 870 648 805 C637 752 623 699 599 647Z",
  rest: "M674 675 Q677 666 690 666 L694 674 C719 733 734 791 744 850 C755 913 760 977 762 1040 C763 1093 761 1147 761 1200 H741 C742 1147 743 1093 742 1040 C740 977 735 913 724 850 C713 791 699 733 674 675Z",
};

export function portraitHose(image, pose, skin) {
  if (!skin) return null;
  const id = `hose-color-${++nextId}`;
  const layer = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  layer.setAttribute("viewBox", "0 0 798 1200");
  layer.setAttribute("aria-hidden", "true");
  layer.dataset.hoseSkin = skin.id;
  // 黒いゴムの明暗を広げてから色を付ける。フィルタをホース周辺に限り、原画の照りを残す。
  layer.innerHTML = `
    <defs>
      <clipPath id="${id}-clip"><path d="${PORTRAIT_TUBE[pose]}"/></clipPath>
      <filter id="${id}" filterUnits="userSpaceOnUse" x="590" y="630" width="180" height="570" color-interpolation-filters="sRGB">
        <feColorMatrix values="3.4 0 0 0 -.36  3.4 0 0 0 -.36  3.4 0 0 0 -.36  0 0 0 1 0"/>
        ${surfaceColors(skin)}
      </filter>
    </defs>
    <image width="798" height="1200" clip-path="url(#${id}-clip)" filter="url(#${id})"/>`;
  layer.querySelector("image").setAttribute("href", image.src);
  return layer;
}
