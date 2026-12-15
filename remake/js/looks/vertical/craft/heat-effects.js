// 炭焼きの縦画面専用。判定時刻や入力を止めず、確定した結果だけを演出する。
import { el } from "../../../core/util.js";
import { imgFileUrl } from "../../../core/img-file.js";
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
    defs, image, el("i.vtc-coal-light"), el("i.vtc-coal-arm"), el("i.vtc-coal-glint"),
  ]);
}

// 炭の周囲。白金色の輪は判定の間だけ表示する。焼け色と別に形だけでも読めるようにする。
export function fireLayers(i) {
  return el("span.vtc-fire", { "aria-hidden": "true", style: { "--offset": -i * .37 + "s" } }, [
    el("i.vtc-shimmer"), el("i.vtc-fissures"), el("i.vtc-cue"),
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
  const smile = el("img", { src: imgFileUrl("sprites/character_variants/new/hajime/chr_hajime_smile.webp"), alt: "" });
  const finish = el("div.vtc-full-burn", { role: "status", hidden: true }, [
    smile, el("strong", { text: "完全燃焼" }),
  ]);
  smile.addEventListener("error", () => { smile.hidden = true; });
  up.append(finish);
  function take({ live, button }, count) {
    const { phase, stamp, pickOrder, streak, automatic } = live.dataset;
    const just = phase === "just", final = Number(pickOrder) === count;
    const dropped = automatic === "true", combo = Number(streak);
    const kind = just ? "excellent" : phase === "pre" || phase === "hot" ? "good" : "miss";
    const tag = el(`b.vtc-jtag.${kind}`, { text: stamp });
    if (combo > 1) tag.append(el("small", { text: ` ×${combo}` }));
    judges.append(tag);
    setTimeout(() => tag.classList.add("out"), 1200);

    button.classList.add(dropped ? "dropped" : "taken");
    button.classList.toggle("last", final);
    button.disabled = true;
    if (combo === count) {
      finish.hidden = false;
      up.classList.add("complete");
    }
    if (still()) {
      button.hidden = true;
      return;
    }

    if (!dropped) {
      grabCoal(button, { just, final });
      hero.querySelector(".vtc-coal-arm").animate([
        { rotate: "0deg" }, { rotate: "2deg", offset: .2 },
        { rotate: "-5deg", offset: .56 }, { rotate: "0deg" },
      ], { duration: 430, easing: "ease-out" });
      hero.querySelector(".vtc-coal-glint").animate([
        { opacity: 0, backgroundPosition: "100% 0" }, { opacity: 1, offset: .4 },
        { opacity: 0, backgroundPosition: "0% 0" },
      ], { duration: 370 });
    }
    const sparks = el(`span.vtc-coal-burst.${kind}`, { "aria-hidden": "true",
      style: { left: button.style.left, top: button.style.top } });
    stove.append(sparks);
    burst(sparks, just ? 9 + combo * 4 : 6, kind === "miss");
    if (just) sparks.append(el("b", { text: stamp }));
    setTimeout(() => sparks.remove(), 750);
  }
  return { take };
}
