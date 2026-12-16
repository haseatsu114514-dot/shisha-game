// 炭焼きの縦画面専用。判定時刻や入力を止めず、確定した結果だけを演出する。
import { el } from "../../../core/util.js";
import { grabCoal } from "./heat-tongs.js";

const still = () => document.body.classList.contains("reduce-shake") || matchMedia("(prefers-reduced-motion: reduce)").matches;

export function coalHero() {
  const portrait = new URL("previews/portrait-stage/img/craft-coal-hajime.webp", document.baseURI).href;
  // 切り抜きの薄い霞を落として毛先のアンチエイリアスは残す。原画・他の工程には触れない。
  const defs = el("span", { "aria-hidden": "true", html: `<svg width="0" height="0" style="position:absolute">
    <defs><filter id="vtc-coal-edge"><feComponentTransfer>
      <feFuncA type="linear" slope="1.24" intercept="-.24"/>
    </feComponentTransfer></filter></defs></svg>` });
  const image = el("img", { src: portrait, alt: "", draggable: "false" });
  return el("div.vtc-coal-hero", { style: { "--portrait": `url("${portrait}")` } }, [
    defs, image, el("i.vtc-coal-light"), el("i.vtc-coal-glint"),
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
    el("i.vtc-shimmer"), el("i.vtc-cue"),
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

export function heatEffects({ up, hero, stove, judges }) {
  const reflection = el("i.vtc-heat-reflection", { "aria-hidden": "true" });
  up.append(reflection);
  let previous;
  function flash(button) {
    if (still()) return;
    // 光った炭の方向に合わせ、服と手元への照り返しを一度だけ強くする。
    reflection.style.setProperty("--source", button.style.left);
    reflection.animate([{ opacity: 1 }, { opacity: .55, offset: .35 }, { opacity: 0 }],
      { duration: 310, easing: "ease-out" });
    hero.querySelector(".vtc-coal-glint").animate([
      { opacity: 0, backgroundPosition: "100% 0" }, { opacity: .95, offset: .36 },
      { opacity: 0, backgroundPosition: "0% 0" },
    ], { duration: 310 });
  }

  function take({ live, button }) {
    const { phase, stamp, flashText, streak, automatic } = live.dataset;
    const just = phase === "just";
    const dropped = automatic === "true", combo = Number(streak);
    const kind = just ? "excellent" : phase === "pre" || phase === "hot" ? "good" : "miss";
    const tag = el(`b.vtc-jtag.${kind}`, { text: stamp });
    if (combo > 1) tag.append(el("small", { text: ` ×${combo}` }));
    tag.append(el("span.vtc-coal-offset", { text: flashText }));
    judges.append(tag);
    setTimeout(() => tag.classList.add("out"), 1200);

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
      grabCoal(button);
    }
    const sparks = el(`span.vtc-coal-burst.${kind}`, { "aria-hidden": "true",
      style: { left: button.style.left, top: button.style.top } });
    stove.append(sparks);
    burst(sparks, just ? 9 + combo * 4 : 6, kind === "miss");
    if (!dropped) sparks.append(el("b", { text: flashText }));
    setTimeout(() => sparks.remove(), 750);
  }
  return { flash, take };
}
