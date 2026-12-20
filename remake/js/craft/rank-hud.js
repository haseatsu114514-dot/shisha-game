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
    step: stepFill === null ? "" : value.step ?? "", stepFill, debt, marks, reset: value.reset === true, label, wide: url("wide"), compact: url("compact") };
}

// 縦の札と横の帯で同じ増減を使う。描画の間に複数回加点しても演出の回数を失わない。
function rankState() {
  let displayed = 0, drawStart = null;
  const state = { grade: null, title: "", hidden: false, gain: 0, loss: 0, hit: 0, fill: null };
  const update = (next, { drawing = false, pulse = false, miss = false } = {}) => {
    state.grade = next.grade;
    state.title = next.grade ? `制作ランク ${next.grade}${next.label ? `：${next.label}` : ""}` : "制作ランクは未計測";
    state.step = next.step;
    state.drawing = drawing;
    state.drawDelta = undefined;
    state.debt = next.debt;
    if (next.reset || next.progress === null) drawStart = null;
    if (next.progress === null) {
      state.fill = null;
      displayed = 0;
      return;
    }
    const index = CRAFT_GRADES.indexOf(next.grade);
    const stepped = next.stepFill !== null;
    // 工程中はその工程の帯を満たす。帯の無い表示では、ランクをまたいでも同じ方向へ動く。
    state.fill = stepped ? next.stepFill
      : next.trackAcrossGrades ? Math.min(1, (index + next.progress) / (CRAFT_GRADES.length - 1)) : next.progress;
    // 幅の変化は「借り」も含める。吸っている間は幅だけ追従し、吸い終わりに一口分を反映する。
    const width = state.fill * 100, signed = width - next.debt * 100;
    const delta = signed - displayed;
    if (drawing) drawStart ??= displayed;
    const change = drawing ? 0 : signed - (drawStart ?? displayed);
    if (!drawing && drawStart !== null) {
      state.drawDelta = Math.round(change * 100) / 100;
      drawStart = null;
    }
    displayed = signed;
    const gain = pulse && change > 0;
    const loss = stepped && !next.reset && (miss ? change < 0 : change <= -5);
    const hit = stepped && !next.reset && (miss || loss);
    if (gain) state.gain++;
    if (loss) state.loss++;
    if (hit) state.hit++;
    return { index, stepped, width, signed, delta, change, gain, loss, hit };
  };
  return { state, update };
}

const motionAllowed = () => !document.hidden && !document.body.classList.contains("reduce-shake")
  && !globalThis.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

// ゲージの動き（CRN23）。大きく伸びる時は少し行き過ぎて戻り、減る時は一気に落ちる。小さな動きは今までどおり滑らかに。
const SPRING_EASE = "cubic-bezier(.3, 1.55, .55, 1)";
const DROP_EASE = "cubic-bezier(.6, 0, .4, 1)";

function pulseRankMeter(meter, kind = "gain") {
  if (!motionAllowed()) return;
  // 伸びた時は金に光って帯が一瞬ふくらみ、先端が白く光る。
  // ミスで減った時は一瞬白く止まり（ヒットストップ）、赤く光って揺れる（#4567・CRN23）。
  if (kind === "loss") {
    meter.animate?.([
      { filter: "brightness(2.4) drop-shadow(0 0 0 #ff5a4d00)", translate: "-3px 0", easing: "steps(1, end)" },
      { filter: "brightness(1.5) drop-shadow(0 0 6px #ff5a4ddd)", translate: "3px 0", offset: .16 },
      { translate: "-2px 0", offset: .4 },
      { translate: "1px 0", offset: .65 },
      { filter: "brightness(1) drop-shadow(0 0 0 #ff5a4d00)", translate: "0 0" },
    ], { duration: 440, easing: "ease-out" });
    return;
  }
  // ふくらみは下端を軸に上へ（作業台の帯は css で transform-origin: left bottom）。
  meter.animate?.([
    { filter: "brightness(1.8) drop-shadow(0 0 5px #ffd184cc)", scale: "1 1.9" },
    { scale: "1 .85", offset: .42 },
    { filter: "brightness(1) drop-shadow(0 0 0 #ffd18400)", scale: "1 1" },
  ], { duration: 380, easing: "ease-out" });
  meter.firstElementChild?.animate?.([
    { boxShadow: "3px 0 6px 2px #fffbe8" }, { boxShadow: "0 0 0 0 #fffbe800" },
  ], { duration: 520, easing: "ease-out", composite: "add" });
}

const trails = new WeakMap();
/**
 * 減った分の残像（CRN23）。ゲージが落ちた後も、減った分が白から赤に変わりながら少し残り、遅れて追いかけて縮む。
 * from / to は帯に対する%。残像はゲージの後ろ（境目の印より下）に描く。
 */
function trailRankMeter(meter, from, to) {
  if (!(from > to + .5) || typeof meter.animate !== "function" || !motionAllowed()) return;
  const previous = trails.get(meter);
  let trail = previous?.node;
  if (trail?.parentNode !== meter) {
    trail = document.createElement("b");
    trail.className = "rank-trail";
    trail.setAttribute("aria-hidden", "true");
    Object.assign(trail.style, { position: "absolute", left: "0", top: "0", bottom: "0", width: "0", zIndex: "-1", pointerEvents: "none" });
    meter.style.isolation = "isolate"; // 残像を帯の地より上、ゲージと境目の印より下へ
    meter.append(trail);
  }
  // 前の残像がまだ縮みきっていなければ、今見えている長さから続ける。
  let showing = 0;
  if (previous?.node === trail && previous.animation?.playState === "running") {
    const span = meter.getBoundingClientRect().width;
    if (span) showing = 100 * trail.getBoundingClientRect().width / span;
    previous.animation.cancel();
  }
  const start = `${Math.min(100, Math.max(from, showing))}%`, end = `${Math.max(0, to)}%`;
  const animation = trail.animate([
    { width: start, background: "#fff6e0", easing: "linear" },
    { width: start, background: "#ff6a55", offset: .34, easing: "cubic-bezier(.5, 0, .3, 1)" },
    { width: end, background: "#ff4a3d" },
  ], { duration: 700 });
  trails.set(meter, { node: trail, animation });
}

const SHARDS = [[-1, -.7, -320], [.9, -.8, 280], [-.75, .6, 420], [1, .55, -380]];
/**
 * ランクの札がダメージを受けた動き（CRN24）。一瞬白く止まり（ヒットストップ）、赤く染まって揺れ、小さな破片が散る。
 * target は札とゲージを含む入れ物（揺れと色）、art はランクの絵（ひるんで傾く。ゲージまで傾けない）。
 * 絵は縮めながら傾け、破片も入れ物の中だけを飛ばす（作業台の上の帯の並びを押し広げない）。
 * 作業台のランクと、縦画面・余白へ写したランクで共有する。揺れを減らす設定・動きを減らす設定では出さない。
 */
export function hitCraftRank(target, art = []) {
  if (typeof target?.animate !== "function" || !motionAllowed()) return;
  const origin = globalThis.getComputedStyle?.(target).getPropertyValue("--rank-flare-x").trim() || "50%";
  const width = target.clientWidth || 120, height = target.clientHeight || 56;
  // 色の関数の並びをそろえて、途中の色も滑らかにつなぐ。
  const tint = (light, sepia, saturate, hue, glow) => `brightness(${light}) sepia(${sepia}) saturate(${saturate}) hue-rotate(${hue}deg) drop-shadow(0 0 ${glow})`;
  const timing = { duration: 540, easing: "linear" };
  target.animate([
    { translate: "5px 0", filter: tint(2.6, 0, .3, 0, "0 #ff3b3000") },
    { translate: "5px 0", filter: tint(2.6, 0, .3, 0, "0 #ff3b3000"), offset: .1 },
    { translate: "-5px 2px", filter: tint(1.15, 1, 5, -45, "7px #ff3b30"), offset: .24 },
    { translate: "3px 0", offset: .42 },
    { translate: "-2px 0", offset: .6 },
    { translate: "1px 0", filter: tint(1, .35, 1.8, -20, "3px #ff3b3088"), offset: .8 },
    { translate: "0 0", filter: tint(1, 0, 1, 0, "0 #ff3b3000") },
  ], timing);
  for (const picture of Array.from(art)) {
    picture.animate?.([
      { rotate: "-3deg", scale: ".9" },
      { rotate: "-3deg", scale: ".9", offset: .1 },
      { rotate: "3deg", scale: ".92", offset: .24 },
      { rotate: "-1.5deg", scale: ".97", offset: .45 },
      { rotate: ".5deg", scale: "1", offset: .65 },
      { rotate: "0deg", scale: "1" },
    ], timing);
  }
  for (const old of Array.from(target.querySelectorAll?.(":scope > .rank-shard") ?? [])) old.remove();
  const size = Math.max(5, Math.min(14, height * .12));
  const reach = Math.max(14, Math.min(40, height * .45));
  // 破片の出どころ（入れ物の左上から）と、右・下へ飛べる残り（回った時の張り出しも見込む）。
  const fromX = width * (parseFloat(origin) / 100 || .5), fromY = height * .45, edge = size * 1.2;
  const fly = (value, room) => value > 0 ? Math.max(0, Math.min(value, room - edge)) : value;
  for (const [x, y, spin] of SHARDS) {
    const shard = document.createElement("i");
    shard.className = "rank-shard";
    shard.setAttribute("aria-hidden", "true");
    Object.assign(shard.style, { position: "absolute", left: origin, top: "45%", width: `${size}px`, height: `${size}px`, margin: `${-size / 2}px`,
      background: "linear-gradient(135deg, #fff2e6, #ff5a4d 60%)", clipPath: "polygon(50% 0, 100% 85%, 0 100%)", opacity: "0", pointerEvents: "none", zIndex: "3" });
    target.append(shard);
    const flight = shard.animate([
      { translate: "0 0", rotate: "0deg", opacity: 1 },
      { translate: `${fly(x * reach, width - fromX)}px ${fly(y * reach, height - fromY)}px`, rotate: `${spin}deg`, opacity: 0 },
    ], { duration: 460, delay: 50, easing: "cubic-bezier(.2, .7, .3, 1)", fill: "backwards" });
    flight.onfinish = flight.oncancel = () => shard.remove();
  }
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
/** 縦画面と余白のランクへ、幅・境目の印と一回分の光・残像・札の被ダメージを写す。 */
export function mirrorCraftRankMeter(meter, source) {
  const width = source && !source.hidden ? source.firstElementChild.style.width : "";
  const shown = meter.firstElementChild.style.width;
  if (meter.hidden !== !width) meter.hidden = !width;
  const step = source?.dataset.step ?? "";
  if (meter.dataset.step !== step) meter.dataset.step = step;
  for (const key of ["--rank-move-time", "--rank-move-ease"]) {
    const value = source?.style.getPropertyValue(key) || "";
    if (meter.style.getPropertyValue(key) === value) continue;
    if (value) meter.style.setProperty(key, value);
    else meter.style.removeProperty(key);
  }
  if (shown !== width) meter.firstElementChild.style.width = width;
  const at = kind => source?.dataset.marks?.split(" ").includes(kind) ? parseFloat(source.style.getPropertyValue(`--rank-${kind}`)) / 100 : null;
  const debt = width ? parseFloat(source.style.getPropertyValue("--rank-debt")) / 100 || 0 : 0;
  drawRankMarks(meter, width ? { next: at("next"), floor: at("floor") } : {}, debt);
  const gain = source?.dataset.gain, loss = source?.dataset.loss, hit = source?.dataset.hit;
  const previous = mirroredMeters.get(meter);
  if (previous && previous.source === source && previous.gain === gain && previous.loss === loss && previous.hit === hit) return;
  mirroredMeters.set(meter, { source, gain, loss, hit });
  if (!width || previous?.source !== source) return;
  if (gain !== previous.gain) pulseRankMeter(meter);
  if (loss !== previous.loss) {
    pulseRankMeter(meter, "loss");
    trailRankMeter(meter, parseFloat(shown) || 0, parseFloat(width) || 0);
  }
  // 余白は絵（img）、縦画面は絵の箱（.vtc-rank-box）を傾ける。
  if (hit !== previous.hit) hitCraftRank(meter.parentElement, meter.parentElement?.querySelectorAll(":scope > img, :scope > .vtc-rank-box") ?? []);
}

// 札の動きの長さ（css/craft-rank.css の craft-rank-enter / up / down と合わせる）。
const CHANGE_TIME = { enter: 560, up: 520, down: 480 };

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
  const rank = rankState();
  let current = null, disposed = false, timer = null, generation = 0;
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
    // 正式な絵が読み終わるまで簡易表示（文字）は出さない。先に文字が出て後から絵に
    // 差し替わる二段表示をなくすためで、文字に戻るのは読み込みに失敗した時だけ。
    fallback.style.visibility = "hidden";
    const picture = el("img", { alt: "", draggable: false, decoding: "async" });
    const valid = () => !disposed && token === generation && picture.parentNode === host;
    picture.addEventListener("load", () => {
      if (!valid()) return;
      if (picture.naturalWidth > 0) host.dataset.artReady = "true";
      else fallback.style.visibility = ""; // 絵として読めなかったら文字に戻す
    });
    picture.addEventListener("error", () => { if (valid()) { delete host.dataset.artReady; fallback.style.visibility = ""; } });
    host.append(picture);
    picture.src = art;
  };
  // miss は、その更新がミス（浅い穴・被弾・余分な吸いなど）による時。減った分を赤い光で見せる（#4567）。
  const update = (input, { animate = true, announce = true, pulse = false, miss = false, drawing = false } = {}) => {
    if (disposed) return false;
    const next = readSnapshot(input); // 検証を終えてからDOMを変更する。
    const before = current;
    // 蒸らしの弾幕を縦の画面で動かしている場合、別の札が演出を担当する。
    const bench = root.closest?.(".bench")?.dataset;
    const mirrored = bench?.portraitDodge !== undefined;
    const rankChanged = before?.grade !== next.grade;
    const pictureChanged = !before || ["grade", "label", "wide", "compact"].some(key => before[key] !== next[key]);
    current = next;
    root.dataset.grade = next.grade ?? "unavailable";
    root.dataset.emphasis = next.grade?.startsWith("S") ? next.grade.toLowerCase() : "base";
    root.dataset.maxed = String(next.grade === "SSS");
    const changeInfo = rank.update(next, { drawing, pulse, miss });
    root.title = rank.state.title;
    if (root.getAttribute("aria-label") !== root.title) root.setAttribute("aria-label", root.title);
    if (pictureChanged) {
      const token = ++generation;
      delete full.dataset.artReady; delete compact.dataset.artReady;
      draw(full, next, next.wide, token, false);
      draw(compact, next, next.compact, token, true);
    }
    meter.hidden = next.progress === null;
    if (next.step !== before?.step) meter.dataset.step = next.step;
    if (drawing) meter.dataset.drawing = "1";
    else if (meter.dataset.drawing) delete meter.dataset.drawing;
    if (meter.dataset.drawDelta !== undefined) delete meter.dataset.drawDelta;
    if (rank.state.drawDelta !== undefined) meter.dataset.drawDelta = String(rank.state.drawDelta);
    if (!changeInfo) {
      meter.removeAttribute("aria-valuenow");
      meter.removeAttribute("aria-valuetext");
      meter.firstElementChild.style.width = "0%";
      drawRankMarks(meter);
    } else {
      const { index, stepped, width, signed, delta, change, gain, loss, hit } = changeInfo;
      const fraction = rank.state.fill;
      const value = Math.round((fraction - next.debt) * 100);
      meter.setAttribute("aria-valuenow", String(value));
      const nextGrade = CRAFT_GRADES[index + 1];
      const position = stepped ? `この工程 ${value < 0 ? `マイナス${-value}` : value}%、ランク ${next.grade}` : next.trackAcrossGrades ? `ランク ${next.grade}` : `ランク内 ${value}%`;
      meter.setAttribute("aria-valuetext", nextGrade ? `${position}、次は${nextGrade}` : stepped ? `${position}、最高ランク` : "最高ランク");
      drawRankMarks(meter, next.marks, next.debt);
      const fill = meter.firstElementChild;
      if (delta || change) {
        // 小さな加点は刻み、炭一個ぶんなどの大きな加点は勢いを付けて弾むように伸びる。減る時は一気に落ちる。
        // 次の工程へ移った時は縮む動きを見せずに戻す。
        const duration = drawing ? 110 : delta > 0 ? Math.min(680, 130 + 58 * delta) : next.reset ? 0 : 120;
        meter.style.setProperty("--rank-move-time", `${Math.round(duration)}ms`);
        const ease = next.reset || drawing ? "" : delta >= 3 ? SPRING_EASE : delta < 0 ? DROP_EASE : "";
        if (ease) meter.style.setProperty("--rank-move-ease", ease);
        else meter.style.removeProperty("--rank-move-ease");
        const shownFill = Math.max(0, signed - change);
        fill.style.width = `${width}%`;
        if (gain) {
          meter.dataset.gain = String(rank.state.gain);
          if (!mirrored) pulseRankMeter(meter);
        }
        // ミスで減った時と、帯の5%以上まとめて減った時は赤く光らせ、減った分を残像で見せる。手際の秒のような小さな減りは光らせない。
        if (loss) {
          meter.dataset.loss = String(rank.state.loss);
          if (!mirrored) {
            pulseRankMeter(meter, "loss");
            trailRankMeter(meter, shownFill, width);
          }
        }
      }
      // ミス（差し引きでゲージが伸びた時も）と大きな減りでは、ランクの札がダメージを受ける（CRN24）。
      if (hit) {
        meter.dataset.hit = String(rank.state.hit);
        if (!mirrored) hitCraftRank(root, [full, compact]);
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
        if (before.grade && !mirrored) void root.offsetWidth;
        root.dataset.change = change;
        timer = setTimeout(() => { timer = null; delete root.dataset.change; }, CHANGE_TIME[change]);
      }
    }
    return true;
  };
  update(initial, { animate: false });
  return { root, state: rank.state, update, dispose() {
    if (disposed) return;
    disposed = true; generation++; stopMotion(); motion?.removeEventListener?.("change", motionChanged); root.remove();
  } };
}

/** モード名の位置へ取付け。preserveMode は案内を残す本編用の併設。 */
export function mountCraftRank(top, initial = null, { preserveMode = false, direct = false } = {}) {
  if (direct) {
    const rank = rankState();
    let disposed = false;
    const update = (input, options) => {
      if (disposed) return false;
      rank.update(readSnapshot(input), options);
      return true;
    };
    update(initial);
    return { state: rank.state, update, dispose() { disposed = true; } };
  }
  if (!top?.classList?.contains("bench-top")) throw new TypeError("A bench-top element is required");
  if (top.querySelector(".craft-rank")) throw new Error("Craft rank is already mounted");
  const rank = buildCraftRank(initial);
  const mode = top.querySelector(".bench-mode");
  const next = mode?.nextSibling ?? top.firstChild;
  if (mode && preserveMode) top.insertBefore(rank.root, next);
  else if (mode) mode.replaceWith(rank.root);
  else top.prepend(rank.root);
  let disposed = false;
  return { root: rank.root, state: rank.state, update: rank.update, dispose() {
    if (disposed) return;
    disposed = true;
    if (!preserveMode && mode && rank.root.parentNode === top) rank.root.replaceWith(mode);
    else if (!preserveMode && mode && top.isConnected && !top.querySelector(".bench-mode")) top.insertBefore(mode, next?.parentNode === top ? next : top.firstChild);
    rank.dispose();
  } };
}
