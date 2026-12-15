// 札は右上に固定。工程の絵・判定・操作領域は動かさない。
import { el } from "../../../core/util.js";

const cracks = [
  "0 0,46% 0,39% 42%,52% 48%,0 63%",
  "46% 0,100% 0,100% 32%,52% 48%,39% 42%",
  "0 63%,52% 48%,44% 66%,61% 100%,0 100%",
  "52% 48%,100% 32%,100% 100%,61% 100%,44% 66%",
];
const slash = end => "polygon(-30% 0," + (end + 25) + "% 0," + end + "% 100%,-30% 100%)";
const snap = "cubic-bezier(.12,.74,.18,1)";

function entrance(grade, peak) {
  const scale = "scale(" + peak + ")";
  const land = { transform: scale, filter: "brightness(1.48)", opacity: 1, offset: .24 };
  const settle = { transform: "none", opacity: 1 };
  switch (grade) {
    case "D": return [{ transform: "translateY(21%)", opacity: 0, easing: snap }, settle];
    case "C": return [
      { clipPath: "inset(94% 0 0)", transform: "translateY(14%) rotate(-14deg)", easing: snap },
      { clipPath: "inset(0%)", transform: "rotate(3deg) scale(1.14)", offset: .52 }, settle,
    ];
    case "B": return [
      { clipPath: slash(-25), transform: "translate(-32%,17%) skewX(-18deg)", easing: snap },
      { ...land, clipPath: slash(100) }, { ...settle, clipPath: slash(100) },
    ];
    case "A": return [
      { clipPath: "circle(0% at 50% 50%)", transform: "scale(.76)", easing: snap },
      { ...land, clipPath: "circle(75% at 50% 50%)", offset: .4 }, settle,
    ];
    case "S": return [
      { transform: "scale(" + (peak + .22) + ")", opacity: 0, filter: "brightness(2.4)" },
      { ...land, transform: "scale(.94)", offset: .17, easing: snap },
      { transform: scale, offset: .36 }, settle,
    ];
    default: {
      // SS / SSS は同じ一枚絵を一文字ずつ開く。斜めの切れ目を文字の傾きに合わせる。
      const mask = end => ({
        maskImage: "linear-gradient(107deg, black 45%, transparent 55%)",
        maskSize: "240% 100%", maskPosition: (96 - end * .92) + "% 0",
      });
      const frames = [{ ...mask(0), transform: scale }];
      for (let i = 1; i <= grade.length; i++) {
        const offset = (i - .5) * .68 / grade.length;
        const reveal = mask(i * 100 / grade.length);
        frames.push({ ...land, ...reveal, offset },
          { ...reveal, transform: "scale(" + (peak - .1) + ")", filter: "brightness(1)", offset: offset + .1 });
      }
      return [...frames, { ...settle, ...mask(100) }];
    }
  }
}

export function createRankMotion(box, picture, base, wet, boundary, wall) {
  const active = new Map();
  const flare = wall.querySelector(".vtc-rank-flare");
  function run(node, frames, options, remove = false) {
    const animation = node.animate(frames, options);
    active.set(animation, remove ? node : null);
    animation.onfinish = animation.oncancel = () => {
      active.get(animation)?.remove();
      active.delete(animation);
    };
    return animation;
  }
  function stop() {
    for (const [animation, temporary] of active) {
      animation.cancel();
      temporary?.remove();
    }
    active.clear();
  }

  // 絵だけを複写し、画像の読込待ちや連続昇降でも現在の判定は即座に更新する。
  function leave(falling) {
    if (picture.hidden || !box.parentElement) return false;
    const copy = el("span.vtc-rank-previous", { "aria-hidden": "true" });
    for (const layer of [base, wet]) {
      const part = layer.cloneNode();
      part.removeAttribute("class");
      part.style.clipPath = getComputedStyle(layer).clipPath;
      copy.append(part);
    }
    if (falling) {
      // 赤熱した切れ目から四片が離れ、速度を増しながら沈む。
      cracks.forEach((polygon, i) => {
        const piece = copy.cloneNode(true);
        piece.style.clipPath = "polygon(" + polygon + ")";
        box.after(piece);
        const x = i % 2 ? 1 : -1;
        run(piece, [
          { transform: "none", filter: "brightness(1.8) drop-shadow(0 0 3px #ff6751)" },
          { transform: "translate(" + (x * 5) + "%," + (i < 2 ? -3 : 8) + "%)", offset: .22,
            filter: "sepia(.9) saturate(5) hue-rotate(-40deg)", opacity: 1, easing: "ease-in" },
          { transform: "translate(" + (x * 24) + "%,68%) rotate(" + (x * 38) + "deg)", opacity: 0, filter: "sepia(1) saturate(4) hue-rotate(-40deg)" },
        ], { duration: 455 - i * 32 }, true);
      });
    } else {
      box.after(copy);
      for (const part of copy.children) {
        run(part, [{ clipPath: part.style.clipPath },
          { clipPath: part === copy.lastChild ? "inset(0%)" : "inset(0 0 100%)" }],
        { duration: 160, easing: "ease-out", fill: "forwards" });
      }
      run(copy, [{ transform: "none" },
        { opacity: 1, transform: "scale(1.06)", filter: "brightness(1.65)", offset: .63 },
        { opacity: 0, transform: "scale(.72)" }], { duration: 245, easing: "ease-in" }, true);
    }
    return true;
  }

  function light(falling, burst, delay) {
    flare.classList.toggle("fall", falling);
    run(flare, [
      { opacity: 0, transform: "translateY(" + (falling ? "-28%" : "36%") + ")" },
      { opacity: falling || burst ? 1 : .43, offset: .24 },
      { opacity: 0, transform: "translateY(" + (falling ? "36%" : "-28%") + ")" },
    ], { delay, duration: falling ? 570 : burst ? 930 : 670 });
    run(wall, [
      { opacity: .36, transform: "scale(1.08)" },
      { opacity: 1, transform: "scale(1)", offset: .28, filter: "brightness(" + (burst ? 1.5 : 1.18) + ")" },
      { filter: "brightness(1)" },
    ], { delay, duration: 840, fill: "backwards" });
  }

  function enter(grade, change, hadArt, leap) {
    const falling = change < 0;
    const delay = !hadArt ? 0 : falling ? 138 : 180;
    const tight = box.closest(".vtc[data-step=dodge], .vtc:has(.vtc-holes-ctrl[data-phase=punch])");
    const peak = tight ? 1.13 : leap ? 1.56 : grade.startsWith("S") ? 1.42 : 1.29;
    const frames = falling ? [
      { opacity: 0, transform: "translateY(-13%) scale(.7)" },
      { opacity: 1, transform: "translateY(9%) scale(.9)", offset: .36, easing: snap },
      { transform: "none" },
    ] : entrance(grade, peak);
    const duration = falling ? 470 : grade.startsWith("S") ? 650 + 142 * grade.length : grade === "D" ? 380 : 610;
    run(box, frames, { delay, duration, fill: "backwards" });
    if (!falling && grade !== "SSS" && globalThis.CSS?.registerProperty) {
      run(picture, [{ "--vtc-level": "0" }, {}], { delay, duration: 370, easing: "ease-out", fill: "backwards" });
    }
    light(falling, leap || grade.startsWith("S"), delay);
    if (leap) glint(delay + 110);
  }

  function glint(delay) {
    const ray = el("i.vtc-rank-ray");
    box.append(ray);
    run(ray, [
      { opacity: 0, transform: "rotate(-17deg) scaleX(.05)" },
      { opacity: 1, offset: .21 }, { opacity: 0, transform: "rotate(-17deg) scaleX(1.12)" },
    ], { delay, duration: 470, easing: "ease-out", fill: "backwards" }, true);
  }

  let trail, pulse;
  function flow(from, to, burst) {
    if (to < from) {
      // 残像の上端は直前の液面、下端は新しい液面。赤は文字の内側だけに残る。
      trail?.cancel();
      const lost = boundary.cloneNode();
      lost.className = "vtc-rank-lost";
      picture.append(lost);
      const cut = level => "calc(var(--letter-bottom) - var(--letter-span) * " + Math.max(0, level) + ")";
      const clip = level => "inset(" + cut(level) + " 0 calc(100% - " + cut(to) + "))";
      trail = run(lost, [{ clipPath: clip(from), opacity: .9 }, { clipPath: clip(from), opacity: .8, offset: .4 },
        { clipPath: clip(to), opacity: 0 }], { duration: 445, fill: "backwards" }, true);
    } else {
      pulse?.cancel();
      pulse = run(boundary, [{ filter: "brightness(1.65) drop-shadow(0 0 3px var(--ink))" },
        { filter: "none" }], { duration: 170 });
      if (burst) {
        glint(45);
        light(false, true, 0);
        run(picture, [{ transform: "scale(.92)" }, { transform: "scale(1.12)", offset: .34 }, { transform: "none" }], 370);
      }
    }
  }

  return { enter, leave, flow, stop };
}
