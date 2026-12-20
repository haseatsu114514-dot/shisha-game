// BlenderのHoseだけを同じ正射影で描いた陰影。金具・ハンドルやガラスの奥は元の絵を保つ。
import { rigProjection, servedArt } from "../../../craft/served-art.js";

let nextId = 0;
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
  const channels = ["R", "G", "B"].map((channel, i) => {
    const values = [skin.dark, skin.base, skin.light].map(hex => parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16) / 255);
    return `<feFunc${channel} type="table" tableValues="${values.join(" ")}"/>`;
  });
  layer.innerHTML = `
    <defs><filter id="${id}" color-interpolation-filters="sRGB">
      <feComponentTransfer>${channels.join("")}</feComponentTransfer>
    </filter></defs>
    <image width="${width}" height="1000" filter="url(#${id})" href="${url}"/>`;
  body.after(layer);
}
