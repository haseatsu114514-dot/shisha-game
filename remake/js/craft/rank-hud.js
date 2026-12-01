// 表示だけを扱う部品。採点・閾値・勝敗・保存には接続しない。
// 本編への自動取付けはしない。接続時は mountCraftRank(top, snapshot) を呼び、
// snapshot.grade に計算側で確定した D/C/B/A/S/SS/SSS を渡す。
// 画像は採用済みの透過素材だけを渡す（wide=全文、compact=ランクの文字だけ）。
import { el } from "../core/util.js";

export const CRAFT_GRADES = Object.freeze(["D", "C", "B", "A", "S", "SS", "SSS"]);

/** Seven strictly increasing grade floors, in CRAFT_GRADES order; no gameplay defaults. */
export function craftRankProgress(score, thresholds) {
  if (!Number.isFinite(score)) throw new TypeError("Craft rank score must be finite");
  if (!Array.isArray(thresholds) || thresholds.length !== CRAFT_GRADES.length
    || Array.from(thresholds).some((floor, index) => !Number.isFinite(floor)
      || (index > 0 && floor <= thresholds[index - 1]))) {
    throw new TypeError("Craft rank thresholds must be seven finite increasing floors");
  }
  let index = 0;
  while (index < thresholds.length - 1 && score >= thresholds[index + 1]) index++;
  if (index === thresholds.length - 1) return { grade: CRAFT_GRADES[index], progress: 1 };
  const span = thresholds[index + 1] - thresholds[index];
  const fraction = Number.isFinite(span)
    ? (score - thresholds[index]) / span
    : (score / 2 - thresholds[index] / 2) / (thresholds[index + 1] / 2 - thresholds[index] / 2);
  const progress = Math.max(0, Math.min(1, fraction));
  return { grade: CRAFT_GRADES[index], progress };
}

function readSnapshot(input) {
  const value = input ?? {};
  const grade = value.grade ?? null;
  if (grade !== null && !CRAFT_GRADES.includes(grade)) throw new TypeError("Unknown craft rank");
  const progress = value.progress ?? null;
  if (progress !== null && (!Number.isFinite(progress) || progress < 0 || progress > 1)) {
    throw new RangeError("Craft rank progress must be between 0 and 1");
  }
  const label = grade !== null && typeof value.label === "string" ? value.label.trim() : "";
  const artwork = value.artwork ?? {};
  // 相対URLか同じ配信元だけ。表示部品から外部へ通信しない。
  const url = key => {
    if (!artwork[key]) return "";
    const resolved = new URL(artwork[key], document.baseURI);
    if (resolved.origin !== new URL(document.baseURI).origin || !["http:", "https:"].includes(resolved.protocol)) {
      throw new TypeError("Craft rank artwork must use the same origin");
    }
    return resolved.href;
  };
  // 工程中のゲージ（#4567）: その工程の帯の中の位置と、帯の中にあるランクの境目（next=次のランク、floor=今のランクの下限）。
  const unit = (key, source) => {
    const at = source?.[key] ?? null;
    if (at !== null && (!Number.isFinite(at) || at < 0 || at > 1)) throw new RangeError(`Craft rank ${key} must be between 0 and 1`);
    return at;
  };
  const stepFill = grade === null ? null : unit("stepFill", value);
  const marks = stepFill === null ? { next: null, floor: null } : { next: unit("next", value.marks), floor: unit("floor", value.marks) };
  const debt = stepFill === null ? 0 : unit("debt", value) ?? 0;
  return { grade, progress: grade === null ? null : grade === "SSS" ? 1 : progress, trackAcrossGrades: value.trackAcrossGrades === true,
    stepFill, debt, marks, reset: value.reset === true, label, wide: url("wide"), compact: url("compact") };
}

function pulseRankMeter(meter, kind = "gain") {
  if (document.hidden || document.body.classList.contains("reduce-shake")
    || globalThis.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
  // 伸びた時は金に光り、ミスで減った時は赤く光って小さく揺れる（#4567）。
  if (kind === "loss") {
    meter.animate?.([
      { filter: "brightness(1.4) drop-shadow(0 0 5px #ff5a4ddd)", transform: "translateX(-2px)" },
      { transform: "translateX(2px)", offset: .3 },
      { filter: "none", transform: "none" },
    ], { duration: 340, easing: "ease-out" });
    return;
  }
  meter.animate?.([{ filter: "brightness(1.65) drop-shadow(0 0 4px #ffd184bb)" }, { filter: "none" }],
    { duration: 290, easing: "ease-out" });
}

const MARKS = ["next", "floor"];
/** 帯の中のランクの境目の印。位置は --rank-next / --rank-floor、出すものは data-marks。debt は左端を割った分（--rank-debt）。 */
function drawRankMarks(meter, marks = {}, debt = 0) {
  const owed = debt > 0 ? `${Math.round(debt * 1000) / 10}%` : "";
  if (meter.style.getPropertyValue("--rank-debt") !== owed) {
    if (owed) meter.style.setProperty("--rank-debt", owed);
    else meter.style.removeProperty("--rank-debt");
  }
  const shown = MARKS.filter(kind => Number.isFinite(marks[kind]));
  for (const kind of MARKS) {
    const at = shown.includes(kind) ? `${Math.round(marks[kind] * 1000) / 10}%` : "";
    if (meter.style.getPropertyValue(`--rank-${kind}`) !== at) {
      if (at) meter.style.setProperty(`--rank-${kind}`, at);
      else meter.style.removeProperty(`--rank-${kind}`);
    }
  }
  const tokens = shown.join(" ");
  if ((meter.dataset.marks ?? "") !== tokens) {
    if (tokens) meter.dataset.marks = tokens;
    else delete meter.dataset.marks;
  }
}

const mirroredMeters = new WeakMap();
/** 縦画面と余白のランクへ、幅・境目の印と一回分の光を写す。 */
export function mirrorCraftRankMeter(meter, source) {
  const width = source && !source.hidden ? source.firstElementChild.style.width : "";
  if (meter.hidden !== !width) meter.hidden = !width;
  const duration = source?.style.getPropertyValue("--rank-move-time") || "";
  if (meter.style.getPropertyValue("--rank-move-time") !== duration) meter.style.setProperty("--rank-move-time", duration);
  if (meter.firstElementChild.style.width !== width) meter.firstElementChild.style.width = width;
  const at = kind => source?.dataset.marks?.split(" ").includes(kind) ? parseFloat(source.style.getPropertyValue(`--rank-${kind}`)) / 100 : null;
  const debt = width ? parseFloat(source.style.getPropertyValue("--rank-debt")) / 100 || 0 : 0;
  drawRankMarks(meter, width ? { next: at("next"), floor: at("floor") } : {}, debt);
  const gain = source?.dataset.gain, loss = source?.dataset.loss;
  const previous = mirroredMeters.get(meter);
  if (previous && previous.source === source && previous.gain === gain && previous.loss === loss) return;
  mirroredMeters.set(meter, { source, gain, loss });
  if (!width || previous?.source !== source) return;
  if (gain !== previous.gain) pulseRankMeter(meter);
  if (loss !== previous.loss) pulseRankMeter(meter, "loss");
}

/**
 * 未計測は「—」。存在しないランクや進捗を作らない。
 * label は任意の補助名で、正式な英語名が決まるまでは省略できる。
 * 呼出し側は工程の切替えではなく、一台の終わりに dispose() する。
 */
export function buildCraftRank(initial = null) {
  const full = el("span.craft-rank-wide", { "aria-hidden": "true" });
  const compact = el("span.craft-rank-compact", { "aria-hidden": "true" });
  const meter = el("span.craft-rank-meter", { hidden: true, role: "meter", "aria-label": "ランク進捗", "aria-valuemin": "0", "aria-valuemax": "100" }, [el("i")]);
  const status = el("span.craft-rank-status", { role: "status", "aria-live": "polite", "aria-atomic": "true", dataset: { test: "craft-rank-status" } });
  const root = el("div.craft-rank", { role: "group", "aria-label": "制作ランク", dataset: { test: "craft-rank" } }, [
    el("span.craft-rank-caption", { text: "RANK", "aria-hidden": "true" }), full, compact, meter, status,
  ]);
  let current = null, displayedWidth = 0, disposed = false, timer = null, generation = 0, gains = 0, losses = 0;
  const stopMotion = () => { clearTimeout(timer); timer = null; delete root.dataset.change; };
  const motion = typeof matchMedia === "function" ? matchMedia("(prefers-reduced-motion: reduce)") : null;
  const reduced = () => motion?.matches ?? false;
  const motionChanged = () => { if (reduced()) stopMotion(); };
  motion?.addEventListener?.("change", motionChanged);
  const draw = (host, value, art, token, isCompact) => {
    const mark = el("b.craft-rank-grade", { text: value.grade ?? "—" });
    const fallback = el("span.craft-rank-fallback", [mark]);
    const continuation = value.grade && value.label.startsWith(value.grade) ? value.label.slice(value.grade.length) : value.label;
    if (!isCompact && continuation) fallback.append(el("small", { text: continuation }));
    host.replaceChildren(fallback);
    if (!art || !value.grade) return;
    const picture = el("img", { alt: "", draggable: false, decoding: "async" });
    const valid = () => !disposed && token === generation && picture.parentNode === host;
    picture.addEventListener("load", () => { if (valid() && picture.naturalWidth > 0) host.dataset.artReady = "true"; });
    picture.addEventListener("error", () => { if (valid()) delete host.dataset.artReady; });
    host.append(picture);
    picture.src = art;
  };
  // miss は、その更新がミス（浅い穴・被弾・余分な吸いなど）による時。減った分を赤い光で見せる（#4567）。
  const update = (input, { animate = true, announce = true, pulse = false, miss = false } = {}) => {
    if (disposed) return false;
    const next = readSnapshot(input); // 検証を終えてからDOMを変更する。
    const before = current;
    const rankChanged = before?.grade !== next.grade;
    const pictureChanged = !before || ["grade", "label", "wide", "compact"].some(key => before[key] !== next[key]);
    current = next;
    root.dataset.grade = next.grade ?? "unavailable";
    root.dataset.emphasis = next.grade?.startsWith("S") ? next.grade.toLowerCase() : "base";
    root.dataset.maxed = String(next.grade === "SSS");
    root.title = next.grade ? `制作ランク ${next.grade}${next.label ? `：${next.label}` : ""}` : "制作ランクは未計測";
    if (root.getAttribute("aria-label") !== root.title) root.setAttribute("aria-label", root.title);
    if (pictureChanged) {
      const token = ++generation;
      delete full.dataset.artReady; delete compact.dataset.artReady;
      draw(full, next, next.wide, token, false);
      draw(compact, next, next.compact, token, true);
    }
    meter.hidden = next.progress === null;
    if (next.progress === null) {
      meter.removeAttribute("aria-valuenow");
      meter.removeAttribute("aria-valuetext");
      meter.firstElementChild.style.width = "0%";
      drawRankMarks(meter);
      displayedWidth = 0;
    } else {
      const index = CRAFT_GRADES.indexOf(next.grade);
      const stepped = next.stepFill !== null;
      // 工程中はその工程の帯を満たす（#4567）。帯の無い表示では、ランクをまたいでも帯が同じ方向へ動くようにする。
      const fraction = stepped ? next.stepFill
        : next.trackAcrossGrades ? Math.min(1, (index + next.progress) / (CRAFT_GRADES.length - 1)) : next.progress;
      const value = Math.round((fraction - next.debt) * 100);
      meter.setAttribute("aria-valuenow", String(value));
      const nextGrade = CRAFT_GRADES[index + 1];
      const position = stepped ? `この工程 ${value < 0 ? `マイナス${-value}` : value}%、ランク ${next.grade}` : next.trackAcrossGrades ? `ランク ${next.grade}` : `ランク内 ${value}%`;
      meter.setAttribute("aria-valuetext", nextGrade ? `${position}、次は${nextGrade}` : stepped ? `${position}、最高ランク` : "最高ランク");
      drawRankMarks(meter, next.marks, next.debt);
      const fill = meter.firstElementChild;
      const width = fraction * 100;
      // 増減は「借り」も含めた位置で見る（左端を割った後のミスも減りとして光らせる）。
      const signed = width - next.debt * 100;
      const delta = signed - displayedWidth;
      if (delta) {
        // 小さな加点は刻み、炭一個ぶんなどの大きな加点は勢いを付けて伸びる。次の工程へ移った時は縮む動きを見せずに戻す。
        const duration = delta > 0 ? Math.min(680, 130 + 58 * delta) : next.reset ? 0 : 190;
        meter.style.setProperty("--rank-move-time", `${Math.round(duration)}ms`);
        fill.style.width = `${width}%`;
        displayedWidth = signed;
        if (pulse && delta > 0) {
          meter.dataset.gain = String(++gains);
          pulseRankMeter(meter);
        }
        // ミスで減った時と、帯の5%以上まとめて減った時は赤く光らせる。手際の秒のような小さな減りは光らせない。
        if (stepped && !next.reset && (miss ? delta < 0 : delta <= -5)) {
          meter.dataset.loss = String(++losses);
          pulseRankMeter(meter, "loss");
        }
      }
    }
    if (rankChanged || !before || before.label !== next.label) {
      // 進捗の毎フレーム更新は読み上げない。
      status.textContent = announce ? root.title : "";
    }
    if (rankChanged) {
      stopMotion();
      if (animate && before && next.grade && root.isConnected && !document.hidden && !reduced()) {
        const change = !before.grade ? "enter" : CRAFT_GRADES.indexOf(next.grade) > CRAFT_GRADES.indexOf(before.grade) ? "up" : "down";
        // 最初にランクを出す時は、まだ再始動するアニメーションがない。
        if (before.grade) void root.offsetWidth;
        root.dataset.change = change;
        timer = setTimeout(() => { timer = null; delete root.dataset.change; }, change === "down" ? 150 : change === "enter" ? 240 : 360);
      }
    }
    return true;
  };
  update(initial, { animate: false });
  return { root, update, dispose() {
    if (disposed) return;
    disposed = true; generation++; stopMotion(); motion?.removeEventListener?.("change", motionChanged); root.remove();
  } };
}

/** モード名の位置へ取付け。preserveMode は案内を残す本編用の併設。 */
export function mountCraftRank(top, initial = null, { preserveMode = false } = {}) {
  if (!top?.classList?.contains("bench-top")) throw new TypeError("A bench-top element is required");
  if (top.querySelector(".craft-rank")) throw new Error("Craft rank is already mounted");
  const rank = buildCraftRank(initial);
  const mode = top.querySelector(".bench-mode");
  const next = mode?.nextSibling ?? top.firstChild;
  if (mode && preserveMode) top.insertBefore(rank.root, next);
  else if (mode) mode.replaceWith(rank.root);
  else top.prepend(rank.root);
  let disposed = false;
  return { root: rank.root, update: rank.update, dispose() {
    if (disposed) return;
    disposed = true;
    if (!preserveMode && mode && rank.root.parentNode === top) rank.root.replaceWith(mode);
    else if (!preserveMode && mode && top.isConnected && !top.querySelector(".bench-mode")) top.insertBefore(mode, next?.parentNode === top ? next : top.firstChild);
    rank.dispose();
  } };
}
