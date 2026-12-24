// BlenderのHoseだけを同じ正射影で描いた陰影。金具・ハンドルやガラスの奥は元の絵を保つ。
import { rigProjection, servedArt } from "../../../craft/served-art.js";
import { fourShopInlay, surfaceColors } from "../hose-preview.js";
import { rigFinish } from "../rig-preview.js";

let nextId = 0;
function rigLayer(body, width) {
  const layer = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  layer.setAttribute("aria-hidden", "true");
  layer.setAttribute("viewBox", `0 0 ${width} 1000`);
  if (body.ownerSVGElement) {
    // 自宅はSVG内の座標。viewBoxが台の上下の余白を切り取る前の原寸で重ねる。
    layer.setAttribute("width", width);
    layer.setAttribute("height", 1000);
  } else {
    layer.style.cssText = "position:absolute;inset:0;width:100%;height:100%;pointer-events:none";
  }
  return layer;
}

export function finishRig(body, model, skin) {
  if (!skin || !body) return;
  const { width } = rigProjection(model);
  const layer = rigLayer(body, width);
  layer.dataset.rigSkin = skin.id;
  layer.innerHTML = rigFinish(model, body.src || body.getAttribute("href"), skin);
  body.after(layer);
}

// 吸い口の付け根では他のハンドルスキンと重なるため、右側のホースの曲がりに沿わせる。
const band = {
  pro: "translate(560 639) scale(1.46) rotate(91)",
  tabletop: "translate(785 645) scale(2.1) rotate(91)",
  stand_custom: "translate(565 647) scale(1.5) rotate(90)",
  stand_stainless: "translate(550 647) scale(1.42) rotate(90)",
  stand_walnut: "translate(560 647) scale(1.48) rotate(90)",
};

export function colorHose(body, model, skin, held = false) {
  if (!skin || !body) return;
  // 特注台は限定色もポート・ガラス・ホースが同形。卓上と手持ちで手前の曲がり方だけが異なる。
  const shape = model.startsWith("stand_custom_") ? "stand_custom" : model;
  const url = servedArt(`hose_${held ? "held" : "served"}_${shape}`);
  const { width } = rigProjection(shape);
  const id = `hose-color-${++nextId}`;
  const layer = rigLayer(body, width);
  layer.dataset.hoseSkin = skin.id;
  layer.innerHTML = `
    <defs><filter id="${id}" color-interpolation-filters="sRGB">
      ${surfaceColors(skin)}
    </filter></defs>
    <image width="${width}" height="1000" filter="url(#${id})" href="${url}"/>
    ${fourShopInlay(skin, band[shape])}`;
  body.after(layer);
}

// 卓上は全台とも hose.py の同じハンドル。10°俯瞰の正射影で、銀軸にかぶせるゴム下端を基点にする。
export function mountDeskMouthpiece(body, model, skin, handleSkin = null) {
  if ((!skin && !handleSkin?.desk) || !body) return;
  const { width, tray, px } = rigProjection(model);
  const tilt = Math.PI / 18;
  const along = (14.1 - .18) / Math.hypot(1, .19);
  const x = width / 2 + (along - 9) * px;
  const y = 500 + ((tray / 2 + 3.8) * Math.cos(tilt) + (16.3 + .19 * along) * Math.sin(tilt)) * px;
  const layer = rigLayer(body, width);
  const place = href => {
    // rest は原寸100px/cmで手前に傾けた絵。端点は render-preview.json の connection。
    const img = document.createElementNS(layer.namespaceURI, "image");
    img.setAttribute("width", "288");
    img.setAttribute("height", "760");
    img.setAttribute("transform", `translate(${x} ${y}) rotate(91.89) scale(${px / 100}) translate(-144 -707.83)`);
    img.setAttribute("href", href);
    return img;
  };
  if (skin) {
    layer.dataset.mouthpieceSkin = skin.id;
    const tip = place(skin.rest);
    tip.addEventListener("load", () => {
      // 細い意匠の隙間から旧い吸い口がのぞかないよう、読み込めた時だけ元絵の右下を隠す。
      if (!layer.parentNode) return;
      const left = (x + 1.5 * px) / width * 100;
      const top = (y - .8 * px) / 10;
      body.style.clipPath = `polygon(0 0,100% 0,100% ${top}%,${left}% ${top}%,${left}% 100%,0 100%) fill-box`;
    }, { once: true });
    layer.append(tip);
  }
  // ハンドルスキンはグリップ帯だけのレイヤーを同じ変形で重ねる（マウスピース未装着でも出す）。
  if (handleSkin?.desk) layer.append(place(handleSkin.desk));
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
    <image width="798" height="1200" clip-path="url(#${id}-clip)" filter="url(#${id})"/>
    ${fourShopInlay(skin, pose === "hold" ? "translate(640 731) rotate(74) scale(1.65)" : "translate(716 761) rotate(75) scale(1.65)")}`;
  layer.querySelector("image").setAttribute("href", image.src);
  return layer;
}
