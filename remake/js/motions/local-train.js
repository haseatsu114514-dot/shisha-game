// 在来線の縦窓。景色は乗車時に一度だけ描き、合成層の移動だけで走らせる。
// 車内は固定、遠くの空・対岸の街・鉄橋の順に速い。到着待ちでも同じ速さでつながる。
import { el, seeded } from "../core/util.js";
import { calmFlash } from "../core/transition-kit.js";
import { CH2_CITY_NAME, CH2_CITY_EN, HOME_CITY_NAME, HOME_CITY_EN } from "../core/city-locations.js";

const W = 720, H = 960;
const beige = "#fff4dc";
const panel = (name, style, children) => el(`div.local-train-${name}`, { style: { position: "absolute", ...style } }, children);

function paint(width, draw) {
  const canvas = el("canvas", { width, height: H, style: { display: "block", height: "100%", width: `${width}px` } });
  const ctx = canvas.getContext("2d");
  draw(ctx);
  return canvas;
}

function gradient(ctx, y, bottom, colors) {
  const g = ctx.createLinearGradient(0, y, 0, bottom);
  colors.forEach((color, i) => g.addColorStop(i / (colors.length - 1), color));
  return g;
}

function line(ctx, color, width, ...coords) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.beginPath();
  for (let i = 0; i < coords.length; i += 2) ctx.lineTo(coords[i], coords[i + 1]);
  ctx.stroke();
}

function sky(ctx, night, scaleY) {
  let i = 0;
  const random = () => seeded(772, ++i);
  ctx.fillStyle = gradient(ctx, 0, 650, night
    ? ["#10132e", "#273269", "#735895", "#e59187"]
    : ["#236097", "#5bafcf", "#ffdeb5", "#ffaf81"]);
  ctx.fillRect(0, 0, W, H);
  const x = night ? 235 : 495, y = night ? 244 : 338;
  const glow = ctx.createRadialGradient(x, y, 12, x, y, night ? 160 : 305);
  glow.addColorStop(0, night ? "#ffe2f380" : "#ffda87cc");
  glow.addColorStop(1, "#ffdeac00");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, 660);
  ctx.fillStyle = "#fff8d8";
  const radius = night ? 39 : 60;
  ctx.beginPath(); ctx.ellipse(x, y, radius, radius / scaleY, 0, 0, 2 * Math.PI); ctx.fill();
  if (night) {
    for (let j = 0; j < 130; j++) {
      ctx.fillStyle = j % 5 ? "#fff7dd88" : "#fffce2";
      ctx.fillRect(random() * W, random() * 340, 1 + j % 3, 2);
    }
  }
  // 斜めに伸びる雲と、山の稜線
  for (let j = 0; j < 12; j++) {
    const cx = random() * 880 - 120, cy = random() * 375 + 100;
    ctx.fillStyle = night ? "#fbafc326" : "#fff5de8c";
    ctx.beginPath();
    for (let k = 0; k < 14; k++) {
      const dx = random() * 222, dy = random() * 22;
      const rx = 10 + random() * 97, ry = 2 + random() * 12, h = cy + dy - dx * .11;
      ctx.moveTo(cx + dx + rx, h);
      ctx.ellipse(cx + dx, h, rx, ry, -.11, 0, Math.PI * 2);
    }
    ctx.fill();
  }
  for (let row = 0; row < 3; row++) {
    ctx.fillStyle = (night ? ["#795785", "#594774", "#38365e"] : ["#c99799", "#a48394", "#676f8c"])[row];
    ctx.beginPath(); ctx.moveTo(0, 702);
    for (let j = 0; j <= W; j += 6) {
      ctx.lineTo(j, 458 + row * 61 + 48 * Math.sin(j / 108 - row * 2) + 11 * Math.cos(j / 31) + 7 * random());
    }
    ctx.lineTo(W, 702); ctx.fill();
  }
  if (!night) {
    for (const [a, b, size] of [[230, 246, 12], [274, 276, 16], [323, 249, 9], [187, 236, 6]]) {
      line(ctx, "#34334a", 2, a - size, b - 5, a, b, a + size, b - 9);
    }
  }
  // 河面。日の映り込みは遠景と一緒に残す。
  ctx.fillStyle = gradient(ctx, 644, H, night ? ["#8b5f88", "#3e416e", "#202847"] : ["#f7bc99", "#6398ac", "#315178"]);
  ctx.fillRect(0, 644, W, H - 644);
  for (let j = 0; j < 490; j++) {
    const rx = j % 3 ? random() * W : x - 14 + (random() - .5) * 112;
    ctx.fillStyle = Math.abs(rx - x) < 65 ? "#ffecb690" : "#e1e1ff2b";
    ctx.fillRect(rx, 655 + random() * 280, 4 + random() * 52, 1 + j % 3);
  }
}

function city(ctx, night, width) {
  let i = 0;
  const random = () => seeded(56, ++i);
  const ink = night ? "#171c38" : "#353952";
  // 給水塔、室外機、ベランダのある対岸の街
  for (let row = 0; row < 2; row++) {
    for (let x = 0; x < width;) {
      const w = 25 + Math.floor(random() * 61), h = 47 + Math.floor(random() * (row ? 100 : 190));
      const bottom = row ? 665 : 629, top = bottom - h;
      ctx.fillStyle = row ? ink : night ? "#34305a" : "#686782";
      ctx.fillRect(x, top, w, h);
      ctx.fillRect(x + w / 3, top - 12, w / 2, 13);
      if (random() > .5) ctx.fillRect(x + 10, top - 36, 2, 38);
      ctx.fillStyle = night ? "#68486877" : "#ffb68386";
      ctx.fillRect(x + w * .76, top, w * .24, h);
      for (let y = top + 10; y < bottom - 6; y += 15) {
        for (let col = x + 6; col < x + w * .75 - 5; col += 12) {
          ctx.fillStyle = random() > (night ? .58 : .91) ? "#ffdc9b" : night ? "#777ea060" : "#c8cfe576";
          ctx.fillRect(col, y, 7, 6);
        }
      }
      if (night && row) {
        ctx.fillStyle = random() > .5 ? "#ffae727f" : "#a9c9e267";
        for (let j = 0; j < 16; j++) ctx.fillRect(x + random() * 26, 665 + random() * 114, 4 + random() * 26, 3);
      }
      x += w + 4;
    }
  }
  // 放送塔の鉄骨
  const x = night ? 490 : 299;
  line(ctx, ink, 5, x - 65, 630, x - 11, 429, x, 291, x + 11, 429, x + 65, 630);
  for (let j = 0; j < 7; j++) {
    const y = 392 + j * 26, half = 7 + 5 * j;
    line(ctx, ink, 3, x - half, y, x + half, y, x - half - 5, y + 26);
    line(ctx, ink, 2, x - half, y, x + half + 5, y + 26);
  }
  ctx.fillStyle = ink;
  ctx.fillRect(x - 22, 405, 44, 17); ctx.fillRect(x - 12, 355, 24, 9);
  ctx.fillRect(0, 654, width, 14);
  ctx.fillStyle = night ? "#ff9377" : "#ffe1a8";
  ctx.fillRect(x - 21, 408, 42, 4); ctx.fillRect(x - 3, 288, 6, 7);
}

function bridge(ctx, night, width) {
  const dark = night ? "#131527" : "#23263a";
  ctx.fillStyle = dark;
  ctx.fillRect(0, 840, width, 120);
  ctx.fillRect(0, 767, width, 13);
  ctx.fillRect(0, 811, width, 5);
  ctx.fillStyle = night ? "#886987" : "#e6ac83";
  ctx.fillRect(0, 765, width, 3);
  for (let x = 0; x < width; x += 180) line(ctx, dark, 11, x, 777, x, 840, x + 176, 777);
  // 電柱の横棒と架線。タイル両端でたるみをつなぐ。
  for (let x = 0; x < width; x += W) {
    const p = x + 105;
    for (const y of [144, 173, 214]) {
      ctx.beginPath(); ctx.moveTo(x, y);
      ctx.bezierCurveTo(x + 90, y - 6, p - 25, y - 21, p, y - 27);
      ctx.quadraticCurveTo(x + 400, y + 49, x + 720, y);
      ctx.strokeStyle = dark; ctx.lineWidth = 3; ctx.stroke();
    }
    line(ctx, dark + "40", 43, p, 92, p, 863);
    line(ctx, dark + "85", 35, p, 92, p, 863);
    line(ctx, dark, 27, p, 92, p, 863);
    line(ctx, dark, 13, p - 74, 184, p + 70, 184);
    line(ctx, dark, 7, p - 62, 182, p, 248, p + 61, 185);
    line(ctx, dark, 9, p - 45, 136, p + 40, 136);
    line(ctx, night ? "#5e5374" : "#eaaa80", 4, p + 13, 98, p + 13, 826);
  }
}

// 1枚分進んだら同じ場所へ。2枚を並べて隙間をなくす。
function scenery(name, width, duration, home, draw) {
  const tile = paint(width, ctx => draw(ctx, width));
  const copy = tile.cloneNode();
  copy.getContext("2d").drawImage(tile, 0, 0);
  const layer = panel(name, { inset: "0 auto 0 0", display: "flex", width: `${width * 2}px` }, [tile, copy]);
  layer.animate([{ transform: "translateX(0)" }, { transform: "translateX(-50%)" }],
    { duration, iterations: Infinity, direction: home ? "reverse" : "normal" });
  return layer;
}

function strap(left, calm) {
  const handle = panel("strap", { left, top: "-1%", width: "90px", height: "23%", transformOrigin: "50% 0" }, [
    panel("belt", { inset: "0 33px 70px", background: "linear-gradient(90deg,#383347,#a3a0a1 35%,#747687 70%,#27283c)", boxShadow: "0 0 0 4px #141628" }),
    panel("ring", { inset: "auto 0 0", height: "90px", borderRadius: "50%", border: "15px solid #48465a", boxShadow: "inset 0 4px 0 #edd0ab, 0 6px 4px #08091aaa, 0 -3px #a49893" }),
  ]);
  if (!calm) handle.animate([{ transform: "rotate(-4deg)" }, { transform: "rotate(4deg)" }],
    { duration: 710, iterations: Infinity, direction: "alternate", easing: "ease-in-out" });
  return handle;
}

export function localTrain({ tone, to, height }) {
  const night = tone === "night", home = to === "home", calm = calmFlash();
  const glassHeight = (height + 10) * .68 - 24;
  const view = panel("window", {
    inset: "18% 24px 14%", overflow: "hidden", borderRadius: "74px",
    background: "#26213a", border: "12px solid #0c0e1b",
    boxShadow: "0 0 0 5px #514d5f, 0 0 0 12px #191927, 0 -14px 0 #aaa3a6, 0 14px 0 #8a8696",
  }, [
    paint(W, c => sky(c, night, glassHeight / H)),
    scenery("skyline", 1080, 7600, home, (c, width) => city(c, night, width)),
    scenery("near", 720, 960, home, (c, width) => bridge(c, night, width)),
    panel("glass", { inset: 0, boxShadow: "inset 0 32px 65px #0a0b298c, inset 0 -75px 90px #100d22a8",
      background: "linear-gradient(112deg,transparent 19%, #fffbef20 19% 22%,transparent 22% 23%,#fff8e51c 23% 34%, transparent 34% 78%, #fffbef12 78% 91%, transparent 91%)" }),
  ]);
  const accent = night ? "#ffc58b" : "#84e6df";
  const arrows = [0, 1, 2].map(i => {
    const arrow = panel("arrow", { [home ? "left" : "right"]: `${65 - 16 * i}px`, top: "calc(50% - 10px)",
      width: "18px", height: "18px", borderTop: `5px solid ${accent}`, borderRight: `5px solid ${accent}`,
      transform: `rotate(${home ? -135 : 45}deg)` });
    if (!calm) arrow.animate([{ opacity: .24 }, { opacity: 1 }, { opacity: .24 }],
      { delay: i * 130, duration: 970, iterations: Infinity, fill: "both", easing: "ease-in-out" });
    return arrow;
  });
  const board = panel("sign", { top: "3.5%", left: "16%", right: "16%", height: "11%", borderRadius: "14px",
    background: "linear-gradient(#090e1a,#151528)", boxShadow: "0 3px 0 #9894a2,0 -4px 0 #161424,inset 0 0 0 7px #11101d",
    color: beige, textAlign: "center", display: "flex", alignItems: "center", justifyContent: "center", flexDirection: "column",
  }, [
    ...arrows,
    el("b", { text: home ? HOME_CITY_NAME : CH2_CITY_NAME, style: { fontSize: "53px", letterSpacing: ".1em", lineHeight: 1.25 } }),
    el("b", { text: home ? HOME_CITY_EN : CH2_CITY_EN, style: { color: accent, fontSize: "27px", letterSpacing: ".14em", lineHeight: 1.3 } }),
  ]);
  const cabin = panel("cabin", { inset: "-5px -2px", background: "linear-gradient(105deg,#161524 0%,#424054 19%,#615b68 41%,#353546 71%,#242637 89%,#131527)" },
    [view, board, strap("2%", calm), strap("85%", calm),
      panel("trim", { inset: "89% 0 auto", height: "1.1%", background: accent, boxShadow: "0 8px 0 #1b1a2b,0 12px 0 #b39a8a" }),
      panel("sill", { inset: "93% 0 0", background: "linear-gradient(#18192e, #282a3d 9%, #0b0c19 95%)" }),
    ]);
  if (!calm) {
    // SE.train の継ぎ目（0.15秒・0.27秒、0.9秒周期）に小さく沈み、ばねが戻る。
    const joints = [[0, 0], [150, 0], [190, 2], [256, -1], [270, 0], [310, 2.5], [400, -1], [566, 0], [900, 0]];
    cabin.animate(joints.map(([t, y]) => ({
      offset: t / 900, transform: `translateY(${y}px)`, easing: "ease-in-out",
    })), { delay: 180, duration: 900, iterations: Infinity, fill: "both" });
  }
  return el("div.local-train", { dataset: { tone, to }, style: { position: "absolute", inset: 0, overflow: "hidden" } }, [cabin]);
}
