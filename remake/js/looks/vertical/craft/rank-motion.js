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

// 昇格しても文字の位置と寸法は変えず、露出する方向と光のタイミングを変える。
function entrance(grade) {
  const flash = { filter: "brightness(1.45)", opacity: 1, offset: .32 };
  const settle = { filter: "brightness(1)", opacity: 1 };
  switch (grade) {
    case "D": return [{ opacity: 0 }, settle];
    case "C": return [
      { clipPath: "inset(100% 0 0)", easing: snap },
      { ...flash, clipPath: "inset(0%)", offset: .6 }, settle,
    ];
    case "B": return [
      { clipPath: slash(-25), easing: snap },
      { ...flash, clipPath: slash(100) }, settle,
    ];
    case "A": return [
      { clipPath: "circle(0% at 50% 50%)", easing: snap },
      { ...flash, clipPath: "circle(75% at 50% 50%)", offset: .48 }, settle,
    ];
    case "S": return [
      { clipPath: "inset(49% 0)", filter: "brightness(2)", easing: snap },
      { ...flash, clipPath: "inset(0%)", offset: .24 }, settle,
    ];
    // SS・SSSは英字まで一度に見せる。片側だけを切り出すと重心が動いて見える。
    default: return [
      { opacity: 0, filter: "brightness(1.4)" },
      { ...flash, offset: .14 }, settle,
    ];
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
    // 元の絵と同じ縦横比・余白で、染め終わる瞬間も液面と文字の位置を保つ。
    const copy = picture.cloneNode();
    copy.className = "vtc-rank-previous";
    copy.setAttribute("aria-hidden", "true");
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
        { duration: 122, easing: "ease-out", fill: "forwards" });
      }
      run(copy, [{ opacity: 1 },
        { opacity: 1, filter: "brightness(1.35)", offset: .62 },
        { opacity: 0 }], { duration: 188 }, true);
    }
    return true;
  }

  function light(falling, burst, delay, accentAt = 0) {
    flare.classList.toggle("fall", falling);
    // 昇格時の反射の頂点を「Smokin'」の打音に合わせる。段内の加点はその場で光らせる。
    const grade = wall.dataset.grade;
    const sweep = falling ? -28 : ({ D: 36, C: 21, B: 39, A: 26, S: 12, SS: 0, SSS: -30 }[grade] ?? 36);
    const duration = falling ? 570 : burst ? 930 : 670;
    const peak = !falling && (grade === "SS" || grade === "SSS") ? .46 : .24;
    run(flare, [
      { opacity: 0, transform: "translateY(" + sweep + "%)" },
      { opacity: falling || burst ? 1 : .43, transform: "none", offset: peak },
      { opacity: 0, transform: "translateY(" + (-sweep) + "%)" },
    ], { delay: accentAt ? accentAt - duration * peak : delay, duration });
    run(wall, [
      { opacity: .44 },
      { opacity: 1, offset: .28, filter: "brightness(" + (burst ? 1.5 : 1.18) + ")" },
      { filter: "brightness(1)" },
    ], { delay, duration: 840, fill: "backwards" });
  }

  function enter(grade, change, hadArt, leap) {
    const falling = change < 0;
    const delay = hadArt ? 133 : 0;
    const frames = falling ? [
      { opacity: 0, transform: "translateY(-9%)" },
      { opacity: 1, transform: "translateY(5%)", offset: .36, easing: snap },
      { transform: "none" },
    ] : entrance(grade);
    const duration = falling ? 430 : { D: 260, C: 390, B: 350, A: 480, S: 430, SS: 330, SSS: 410 }[grade];
    run(box, frames, { delay, duration, fill: "backwards" });
    if (!falling && grade === "SS") {
      // 二つの字の金属面だけに、中央から左右へ反射を一度走らせる。
      const shine = boundary.cloneNode();
      shine.className = "vtc-rank-shine";
      picture.append(shine);
      run(shine, [
        { backgroundPosition: "50% 0, 50% 0", opacity: 0 },
        { opacity: .85, offset: .36 },
        { backgroundPosition: "118% 0, -18% 0", opacity: 0 },
      ], { delay: delay + 130, duration: 405, fill: "backwards" }, true);
    }
    if (!falling && grade !== "SSS" && globalThis.CSS?.registerProperty) {
      run(picture, [{ "--vtc-level": "0" }, {}], { delay, duration: 370, easing: "ease-out", fill: "backwards" });
    }
    const accentAt = falling ? 0 : { SS: 639, SSS: 954 }[grade];
    light(falling, leap || grade.startsWith("S"), delay, accentAt);
    if (leap) glint(delay + 25);
  }

  function glint(delay) {
    const ray = el("i.vtc-rank-ray");
    box.append(ray);
    run(ray, [
      { opacity: 0, clipPath: "inset(0 100% 0 0)" },
      { opacity: 1, clipPath: "inset(0%)", offset: .21 },
      { opacity: 0, clipPath: "inset(0 0 0 100%)" },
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
      }
    }
  }

  return { enter, leave, flow, stop };
}
