// 第13案（#5399）の制作ランク。割合は字の上端〜下端の高さに対して取り、煙と英字は染め分けない。
import { el } from "../../../core/util.js";
import { imgFileUrl } from "../../../core/img-file.js";
import { createRankMotion } from "./rank-motion.js";
import { drawRankPlumes } from "./rank-plumes.js";

// 元絵はいずれも幅512。値は上から順に、絵の高さ・大文字の上端・下端（元絵のpx）。
const letterBounds = {
  D: [535, 128, 456], C: [628, 120, 456], B: [494, 112, 437],
  A: [484, 98, 417], S: [505, 109, 444], SS: [480, 128, 416], SSS: [411, 112, 345],
};
const artDir = imgFileUrl("ui/craft-rank/dye/");
export const rankMotionAllowed = () => !document.hidden && !document.body.classList.contains("reduce-shake")
  && !matchMedia("(prefers-reduced-motion: reduce)").matches;

export function createRankBadge(wall) {
  const image = name => el("img." + name, { alt: "", draggable: "false" });
  const base = image("vtc-rank-art"), wet = image("vtc-rank-fill-art"), entry = image("vtc-rank-entry");
  const boundary = el("span.vtc-rank-boundary");
  const picture = el("span.vtc-rank-picture", { hidden: true }, [base, wet, boundary, entry]);
  const mark = el("b.vtc-rank-mark");
  const fillMark = el("b.vtc-rank-mark.vtc-rank-fill-mark");
  const plumes = el("canvas.vtc-rank-plumes", { hidden: true, width: 336, height: 251 });
  const box = el("span.vtc-rank-box", { "aria-hidden": "true" }, [plumes, picture, mark, fillMark]);
  let grade = "", animationFrame = 0, promotion = false;
  const motion = createRankMotion(box, picture, base, wet, boundary, wall);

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
    motion.stop();
    promotion = false;
    entry.classList.remove("sweeping");
  }
  function showReady() {
    const loaded = img => img.complete && img.naturalWidth > 0 && img.currentSrc === img.src;
    const available = !!grade && loaded(base) && loaded(wet);
    const wasHidden = picture.hidden;
    picture.hidden = !available;
    // 読込中はまだ簡易表示を出さない。必須画像が壊れた場合だけ文字へ戻す。
    const failed = img => img.hasAttribute("src") && img.complete && !img.naturalWidth;
    const fallback = !!grade && !available && (failed(base) || failed(wet));
    mark.hidden = fillMark.hidden = !fallback;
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
  function setGrade(next, change, leap) {
    stop();
    const hadArt = change && motion.leave(change < 0);
    const rise = change > 0;
    grade = next;
    promotion = rise;
    picture.hidden = plumes.hidden = true;
    // 正式な絵が読み終わるまでは簡易の文字も出さない（先に文字が出て後から絵に
    // 差し替わる二段表示をなくす）。文字に戻るのは読み込み失敗の時だけ（showReady）。
    mark.hidden = fillMark.hidden = !!grade;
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
    picture.dataset.grade = grade;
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
    if (change) motion.enter(grade, change, hadArt, leap);
  }
  return { box, flow: motion.flow, setGrade, stop };
}
