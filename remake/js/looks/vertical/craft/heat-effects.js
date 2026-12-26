// 炭焼きの縦画面専用。判定時刻や入力を止めず、確定した結果だけを演出する。
import { el } from "../../../core/util.js";
import { state } from "../../../core/state.js";
import { equippedSkin } from "../../../core/tool-skins.js";
import { surfaceColors, toolTint } from "../tool-art.js";
import { fourShopInlay } from "../hose-preview.js";
import { coalHeroArt, grabCoal } from "./heat-tongs.js";
import { lightLayer, coalLight } from "./hit-lights.js";

const still = () => document.body.classList.contains("reduce-shake") || matchMedia("(prefers-reduced-motion: reduce)").matches;

// 立ち絵と同じ 800×1200 座標。指と照り返しの下に白・黒の柄と4本の刻みを重ねる。
function tongInlay(skin) {
  const black = skin.finish === "黒";
  const grip = black ? skin.dark : skin.light;
  const rim = black ? "#e5bd7e" : "#785734";
  return el("i.vtc-coal-inlay", { "aria-hidden": "true", html: `<svg viewBox="0 0 800 1200">
    <g transform="translate(270 939) rotate(-19)">
      <path d="M-76-5H56L61 0 56 5H-76Z" fill="${grip}" stroke="${rim}" stroke-width="1.4"/>
      ${fourShopInlay(skin, "scale(1.74 .85)")}
    </g>
    <g transform="translate(201 982) rotate(-6)">
      <path d="M0-5H118L123 0 118 5H0Z" fill="${grip}" stroke="${rim}" stroke-width="1.4"/>
      <path d="M0 1H107" fill="none" stroke="${rim}" stroke-width="1.5"/>
    </g>
  </svg>` });
}

export function coalHero() {
  const skin = equippedSkin(state, "tongs");
  const art = coalHeroArt(skin);
  const tint = toolTint(skin);
  // 切り抜きの薄い霞を落として毛先のアンチエイリアスは残す。原画・他の工程には触れない。
  const defs = el("span", { "aria-hidden": "true", html: `<svg width="0" height="0" style="position:absolute">
    <defs><filter id="vtc-coal-edge"><feComponentTransfer>
      <feFuncA type="linear" slope="1.24" intercept="-.24"/>
    </feComponentTransfer></filter>
    ${tint ? `<filter id="vtc-coal-paint" color-interpolation-filters="sRGB">${surfaceColors(tint)}</filter>` : ""}
    </defs></svg>` });
  // 体だけは、左袖の外の線まで入る横長の絵（848×1200。左の48pxが描き足した余白）。
  const wide = src => src === art.base ? ".wide" : "";
  const layer = name => el(`img.vtc-coal-${name}${wide(art[name])}`, { src: art[name], alt: "", draggable: "false" });
  const tongs = layer("tongs");
  if (skin?.finish === "白") tongs.style.filter = `${tint ? "url(#vtc-coal-paint) " : ""}brightness(var(--coal-brightness, .86)) saturate(.54) brightness(1.12)`;
  const light = (effect, src) => el(`i.vtc-coal-${effect}${wide(src)}`, { style: { "--mask": `url("${src}")` } });
  // 手首から指先まで同じ火の照り返しを入れ、指の下の金属だけを光らせる。
  return el("div.vtc-coal-hero", { style: tint ? { "--tong-tint": "url(#vtc-coal-paint)" } : {} }, [
    defs,
    layer("base"), light("light", art.base),
    tongs, skin?.moonlight && tongInlay(skin), light("glint", art.tongs), light("shade", art.tongs),
    layer("fingers"), light("light", art.fingers),
  ]);
}

// コンロから手元へ昇る小さな火の粉。ゲームの乱数は使わず、粒ごとに風向きと周期をずらす。
export function risingSparks() {
  return el("div.vtc-rising-sparks", { "aria-hidden": "true" }, Array.from({ length: 12 }, (_, i) =>
    el("i", { style: {
      left: 10 + i * 37 % 81 + "%",
      "--wind": String(i * 7 % 13 - 6),
      "--rise": String(17 + i * 5 % 12),
      animationDuration: (2.1 + i * 13 % 17 / 10) + "s",
      animationDelay: (-i * .59) + "s",
    } })
  ));
}

// 取り頃の間だけ炭の周りに光をにじませる。
export function fireLayers(i) {
  return el("span.vtc-fire", { "aria-hidden": "true", style: { "--offset": -i * .37 + "s" } }, [
    el("i.vtc-fire-glow"), el("i.vtc-shimmer"), el("i.vtc-cue"),
    ...[0, 1, 2, 3].map(n => el("i.vtc-ember", { style: { "--n": n } })),
  ]);
}

function burst(root, n, ash) {
  // 取り上げた跡を起点に飛ばす。次の炭へのタップを遮らない。
  for (let i = 0; i < n; i++) {
    const angle = i * 2.4;
    const dx = Math.cos(angle) * (32 + i % 5 * 13);
    const dy = ash ? 35 + i * 5 : Math.sin(angle) * 50 - 52;
    const bit = el("i");
    root.append(bit);
    bit.animate([
      { opacity: 0, transform: "scale(.5)" },
      { opacity: 1, transform: `translate(${dx * .55}%, ${dy * .66}%) rotate(${angle}rad)`, offset: .34 },
      { opacity: 0, transform: `translate(${dx}%, ${dy + 32}%) rotate(${angle + 1}rad) scale(.4)` },
    ], { duration: 310 + i % 6 * 48, delay: 60 + i % 4 * 12, fill: "both" });
  }
}

// 判定は通常の文字で残し、最新の EXCELLENT だけに箔押しの飾り文字を重ねる。
let markId = 0;
function excellentMark() {
  const id = `vtc-coal-gold-${++markId}`;
  const e = "M0 0h14v5H5v4h8v4H5v4h9v5H0Z";
  const l = "M0 0H5V17H14V22H0Z";
  const letters = [
    [0, e], [16, "M0 0h6l2.5 6L11 0h6l-5.6 11L17 22h-6l-2.5-6.5L6 22H0l5.6-11Z"],
    [35, "M4 0H15V6H10V5H5V17H10V15H15V19L12 22H0V4Z"],
    [52, e], [68, l], [84, l], [100, e],
    [116, "M0 0H5L11 11V0H16V22H11L5 11V22H0Z"], [134, "M0 0H16V5H11V22H5V5H0Z"],
  ];
  return el("span.vtc-coal-gold", { "aria-hidden": "true", html: `<svg viewBox="0 0 160 27">
    <defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1">
      <stop stop-color="#fff5af"/><stop offset=".4" stop-color="#fffef3"/>
      <stop offset=".53" stop-color="#ffe695"/><stop offset=".55" stop-color="#ffb134"/>
      <stop offset=".92" stop-color="#ffda69"/><stop offset="1" stop-color="#fff4ca"/>
    </linearGradient></defs>
    <path fill="url(#${id})" d="M-8 24L1 19L-6 27Z M-8 28L4 29L-8 31Z M164-6L176-11L169-5Z M170 0L178-1L169 3Z"/>
    <g transform="translate(7 2) skewX(-13)" fill="url(#${id})" stroke="#ffecad" stroke-width=".55">
      ${letters.map(([x, d]) => `<path transform="translate(${x})" d="${d}"/>`).join("")}
    </g></svg>`.replace(/>\s+</g, "><") });
}

function coalTag(kind, stamp, combo, flashText) {
  const title = el("span.vtc-coal-grade", { text: stamp });
  if (stamp === "EXCELLENT") title.append(excellentMark());
  const tag = el(`b.vtc-jtag.${kind}`, [title]);
  if (combo > 1) tag.append(el("small", { text: ` ×${combo}` }));
  const offset = el("span.vtc-coal-offset");
  const time = flashText.match(/^([\d.]+)(秒.*)$/);
  if (time) offset.append(time[1], el("span", { text: time[2] }));
  else offset.textContent = flashText;
  tag.append(" ", offset);
  return tag;
}

export function heatEffects({ up, hero, stove, judges, tongs }) {
  const reflection = el("i.vtc-heat-reflection", { "aria-hidden": "true" });
  up.append(reflection);
  let previous, lights;
  function flash(button) {
    if (still()) return;
    // 光った炭の方向に合わせ、服と手元への照り返しを一度だけ強くする。
    reflection.style.setProperty("--source", button.style.left);
    reflection.animate([{ opacity: 1 }, { opacity: .55, offset: .35 }, { opacity: 0 }],
      { duration: 310, easing: "ease-out" });
    hero.querySelector(".vtc-coal-glint")?.animate([
      { opacity: 0, backgroundPosition: "100% 0" }, { opacity: .95, offset: .36 },
      { opacity: 0, backgroundPosition: "0% 0" },
    ], { duration: 310 });
  }

  function take({ live, button }, panel) {
    const { phase, stamp, flashText, streak, automatic } = live.result;
    const just = phase === "just";
    const dropped = automatic === "true", combo = Number(streak);
    const kind = just ? "excellent" : phase === "pre" || phase === "hot" ? "good" : "miss";
    judges.append(coalTag(kind, stamp, combo, flashText));

    button.classList.add(dropped ? "dropped" : "taken");
    button.disabled = true;
    if (still()) {
      button.hidden = true;
      return;
    }

    if (!dropped) {
      // 連打してもトングは一本。次の入力を待たせず、前の持ち上げだけ終える。
      if (previous) previous.hidden = true;
      previous = button;
      grabCoal(button, tongs);
    }
    const sparks = el(`span.vtc-coal-burst.${kind}`, { "aria-hidden": "true",
      style: { left: button.style.left, top: button.style.top } });
    stove.append(sparks);
    if (!dropped) {
      // 持ち上げた炭から離れた灰は、トングと逆向きにコンロへ落ちる。
      for (let i = 0; i < 8; i++) {
        const ash = el("span", { style: {
          position: "absolute", left: 30 + i * 17 % 39 + "%", top: "34%",
          background: i % 2 ? "#ddd4cb" : "#a19895", width: 1.8 + i % 3 + "%", height: "2.5%",
        } });
        sparks.append(ash);
        ash.animate([
          { transform: "translateY(-200%)", opacity: 0 },
          { transform: "translateY(-200%)", opacity: .9, offset: .01 },
          { transform: "translate(" + (i % 2 ? -1 : 1) * (80 + i * 48) + "%, 1900%) rotate(240deg)", opacity: 0 },
        ], { duration: 330 + i * 25, delay: 190 + i * 8, easing: "ease-in", fill: "both" });
      }
    }
    // 取り頃のフラッシュとは別に、自分で取ったジャストだけを祝う。
    if (just && !dropped) {
      lights ??= lightLayer(stove, panel);
      if (!lights.show(sparks, 94, 690, coalLight(combo))) burst(sparks, 9 + combo * 4, false);
    } else burst(sparks, 6, kind === "miss");
    if (!dropped) sparks.append(el("b", { text: flashText }));
    setTimeout(() => sparks.remove(), 750);
  }
  return { flash, take, dispose: () => lights?.dispose() };
}
