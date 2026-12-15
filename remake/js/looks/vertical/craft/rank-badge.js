// 第13案（#5399）の制作ランク。割合は字の上端〜下端の高さに対して取り、煙と英字は染め分けない。
import { el } from "../../../core/util.js";
import { imgFileUrl } from "../../../core/img-file.js";
import { drawRankPlumes } from "./rank-plumes.js";

// 元絵はいずれも幅512。値は上から順に、絵の高さ・大文字の上端・下端（元絵のpx）。
const letterBounds = {
  D: [535, 128, 456], C: [628, 120, 456], B: [494, 112, 437],
  A: [484, 98, 417], S: [505, 109, 444], SS: [480, 128, 416], SSS: [411, 112, 345],
};
const artDir = imgFileUrl("ui/craft-rank/dye/");
export const rankMotionAllowed = () => !document.hidden && !document.body.classList.contains("reduce-shake")
  && !matchMedia("(prefers-reduced-motion: reduce)").matches;

export function createRankBadge() {
  const image = name => el("img." + name, { alt: "", draggable: "false" });
  const base = image("vtc-rank-art"), wet = image("vtc-rank-fill-art"), entry = image("vtc-rank-entry");
  const boundary = el("span.vtc-rank-boundary");
  const picture = el("span.vtc-rank-picture", { hidden: true }, [base, wet, boundary, entry]);
  const mark = el("b.vtc-rank-mark");
  const fillMark = el("b.vtc-rank-mark.vtc-rank-fill-mark");
  const plumes = el("canvas.vtc-rank-plumes", { hidden: true, width: 336, height: 251 });
  const box = el("span.vtc-rank-box", { "aria-hidden": "true" }, [plumes, picture, mark, fillMark]);
  let grade = "", animationFrame = 0, promotion = false;
  let previous, impact, wash, charge;

  // 採点・読み上げはそのまま更新し、直前の絵だけを残して染め切る。
  // 連続昇格でも再生待ちを積まない。画像が届いていない場合は文字のまま次へ進む。
  function finishLetter() {
    if (picture.hidden || !grade || !box.parentElement) return;
    const copy = el("span.vtc-rank-previous", { "aria-hidden": "true" });
    const parts = [];
    for (const layer of [base, wet]) {
      const part = layer.cloneNode();
      part.removeAttribute("class");
      copy.append(part);
      parts.push([part, getComputedStyle(layer).clipPath]);
    }
    previous = copy;
    box.after(copy);
    for (const [part, clipPath] of parts) {
      part.animate([{ clipPath },
        { clipPath: part === copy.lastChild ? "inset(0%)" : "inset(0 0 100%)" }],
        { duration: 160, easing: "ease-out", fill: "forwards" });
    }
    const finish = copy.animate([
      { opacity: 1, transform: "none" },
      { opacity: 1, transform: "scale(1.06)", filter: "brightness(1.65)", offset: .63 },
      { opacity: 0, transform: "scale(.72)" },
    ], { duration: 245, easing: "ease-in" });
    finish.onfinish = () => copy.remove();
  }

  function promote(wall, first) {
    const delay = first ? 0 : 190;
    const big = grade.startsWith("S");
    const peak = box.closest(".vtc[data-step=dodge], .vtc:has(.vtc-holes-ctrl[data-phase=punch])") ? 1.24 : big ? 1.5 : 1.33;
    // 一度に入った加点も、文字が下から染まる途中を見せる。終点はその時点の実値を使う。
    if (grade !== "SSS" && globalThis.CSS?.registerProperty) {
      charge = picture.animate([{ "--vtc-level": "0" }, {}],
        { delay, duration: 520, easing: "cubic-bezier(.25,.45,.25,1)", fill: "backwards" });
    }
    impact = box.animate([
      { opacity: 0, transform: "translateY(9%) scale(.68)", easing: "cubic-bezier(.08,.74,.25,1)" },
      { opacity: 1, transform: "scale(" + peak + ")", filter: "brightness(1.38)", offset: .18 },
      { opacity: 1, transform: "scale(" + (peak - .13) + ")", filter: "brightness(1)", offset: .36 },
      { transform: "scale(" + (peak - .16) + ")", offset: .6, easing: "ease-in-out" },
      { opacity: 1, transform: "none" },
    ], { delay, duration: big ? 880 : 670, fill: "backwards" });
    wash = wall.animate([
      { opacity: .15, transform: "translateY(5%) scale(.97)" },
      { opacity: 1, transform: "translateY(-1%) scale(1.06)", offset: .33 },
      { opacity: 1, transform: "none" },
    ], { delay, duration: big ? 1050 : 730, easing: "ease-out", fill: "backwards" });
  }

  function paintPlumes(elapsed) {
    const ctx = plumes.getContext("2d");
    if (!ctx) return;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, plumes.width, plumes.height);
    ctx.scale(plumes.width / 112, plumes.height / 83.5);
    drawRankPlumes(ctx, grade, elapsed);
  }
  function startPlumes(animate) {
    if (!animate) { paintPlumes(1000); return; }
    const started = performance.now();
    const length = grade === "B" ? 680 : 920;
    const tick = now => {
      const elapsed = rankMotionAllowed() ? now - started : length;
      paintPlumes(elapsed);
      if (elapsed < length) animationFrame = requestAnimationFrame(tick);
    };
    tick(started);
  }
  function stop() {
    cancelAnimationFrame(animationFrame);
    // 段が替わった後に直前の連打や被弾の光が残らないようにする。
    for (const layer of [wet, fillMark]) {
      for (const pulse of layer.getAnimations()) pulse.cancel();
    }
    promotion = false;
    previous?.remove();
    previous = null;
    impact?.cancel();
    wash?.cancel();
    charge?.cancel();
    entry.classList.remove("sweeping");
  }
  function showReady() {
    const loaded = img => img.complete && img.naturalWidth > 0 && img.currentSrc === img.src;
    const available = !!grade && loaded(base) && loaded(wet);
    const wasHidden = picture.hidden;
    picture.hidden = !available;
    mark.hidden = fillMark.hidden = available;
    const plumeGrade = grade === "B" || grade === "A";
    plumes.hidden = !available || !plumeGrade;
    if (!available) return;
    if (plumeGrade && wasHidden) startPlumes(promotion && rankMotionAllowed());
    if (grade === "SSS" && promotion && loaded(entry)) {
      entry.classList.toggle("sweeping", rankMotionAllowed());
      promotion = false;
    }
  }
  for (const event of ["animationend", "animationcancel"]) {
    entry.addEventListener(event, () => entry.classList.remove("sweeping"));
  }
  for (const img of [base, wet, entry]) {
    img.addEventListener("load", showReady);
    img.addEventListener("error", showReady);
  }
  function setGrade(next, rise, wall) {
    stop();
    if (rise) finishLetter();
    grade = next;
    promotion = rise;
    picture.hidden = plumes.hidden = true;
    mark.hidden = fillMark.hidden = false;
    mark.textContent = fillMark.textContent = grade;
    box.dataset.grade = grade;
    entry.removeAttribute("src");
    if (!grade) {
      base.removeAttribute("src");
      wet.removeAttribute("src");
      return;
    }
    const [height, top, bottom] = letterBounds[grade];
    const prefix = artDir + "rank-" + grade;
    picture.style.setProperty("--art-ratio", String(512 / height));
    picture.style.setProperty("--letter-bottom", (100 * bottom / height) + "%");
    picture.style.setProperty("--letter-span", (100 * (bottom - top) / height) + "%");
    boundary.hidden = grade === "SSS";
    if (!boundary.hidden) boundary.style.maskImage = 'url("' + prefix + '-face.svg")';
    base.src = prefix + (grade === "SSS" ? "-wet.webp" : "-dry.webp");
    wet.src = prefix + "-wet.webp";
    // 既にSSSで入った時は完成した虹色だけ。昇格時のみ金から虹色へ一度移る。
    if (grade === "SSS" && rise) entry.src = prefix + "-entry.webp";
    showReady();
    if (rise) promote(wall, !previous?.isConnected);
  }
  return { box, wet, fillMark, setGrade, stop };
}
