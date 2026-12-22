// 場面ごとの一度きりのモーショングラフィックス（CI107〜CI109）。中身は remake/js/motions/ の場面ごとのファイル。
// チェキ（PEPPERMINT）／締めくくりの贈り物／バイトの終わり／サメちゃんとの出会い／つむぎのスケッチ。
// 各場面に a／b の2パターン（作り直した場面は c も）があり、本編は場面ごとの採用（mg-kit.js の ADOPTED_VARIANT）。比べるときは ?movar=b か __remake.dev.motionVariant("b")、配色は紫1色／場面ごとの色（?mopal=free）。
// 動きを減らす設定では省く（背景を替える mid() だけは呼ぶ）。SKIP中は省かず最後まで見せる（#1081 H05・一度きりの演出を飛ばして見逃さない）。
import { state, config } from "./state.js";
import { DB } from "./data.js";
import { move, reducedMotion } from "./transition-kit.js";
import { holdCover } from "./transitions.js";
import { mountMotion } from "./motion-frame.js";
import { el, sleep } from "./util.js";
import { SE } from "./audio.js";
import { motionVariant } from "./mg-kit.js";
import { withSceneLoading } from "./ui.js";

// A10後半: 「見た演出を短く」設定（config.shortSeen、既定オフ）。初回は必ずフルで見せ、見た記録を
// state.flags._motion_seen_<key> に付ける。2回目以降は設定がオンのときだけ短縮する。記録は設定と
// 独立に付く（後で設定をオンにしても過去に見た演出は短くなる）。くじ・チェキ・MG(#1081 H05)は対象外。
// 記録は演出を見せ終えてから付ける（途中でLOADされた演出はセーブを書き換えない）。
const seenFlag = (key) => `_motion_seen_${key}`;
const shortenSeen = (key) => !!(state && state.flags[seenFlag(key)]) && !!config.shortSeen;
const markSeen = (key) => { if (state) state.flags[seenFlag(key)] = true; };

// 場面のファイルは使うときに読む（一つの場面の不具合がほかの場面やゲームの起動を止めないように）
const cheki = () => import("../motions/cheki.js");
const gift = () => import("../motions/gift.js");
const shift = () => import("../motions/shift.js");
const shark = () => import("../motions/shark.js");
const sketch = () => import("../motions/sketch.js");
const lime = () => import("../motions/lime.js");
const shinkansen = () => import("../motions/shinkansen.js");
const purikura = () => import("../motions/purikura.js");
const plane = () => import("../motions/plane.js");
const moments = () => import("../motions/moments.js");
const gaze = () => import("../motions/gaze.js");

// 連絡先の交換は一度きり（交換済みの記録が先に付く）。SKIP中でも見せ、動きを減らす設定では
// 動かないカードで見せる。省くと二度と見られない（#833）。
export async function limeExchange(charId, context = null) {
  const owner = state;
  const mod = await withSceneLoading(lime(), "LIME演出を準備しています…")
    .catch((e) => { console.error(e); return null; });
  if (state !== owner) return; // 読み込み中のLOADから、前のセーブの交換を始めない。
  const reduce = reducedMotion();
  // 2回目以降の連絡先交換は、設定がオンなら「追加し終えた画面だけ」の短い表示にする（still と同じ）。
  const short = !reduce && shortenSeen("lime");
  await mod?.exchange(charId, context, { still: reduce || short });
  if (!reduce && state === owner) markSeen("lime"); // 見せ終えてから記録（LOADで中断したら残さない）
}

// 演出を省くのは動きを減らす設定のときだけ。SKIP中は一度きりの演出を飛ばさず最後まで再生する（#1081 H05）。
const omitMotion = () => reducedMotion();
/** 今のパターンの関数。読めなかったときは null（演出を省いて先へ進む） */
const variant = async (scene, load) => {
  const mod = await withSceneLoading(load(), "演出を準備しています…")
    .catch((e) => { console.error(e); return null; });
  return mod && (mod[motionVariant(scene)] || mod.a);
};

/** placeCg(): 写真が仕上がった瞬間に会話のCGを同じ位置へ置く（省いたときは会話側がふつうに置く） */
export async function chekiShot(url, placeCg = null) {
  const owner = state;
  const run = omitMotion() || !url ? null : await variant("cheki", cheki);
  if (state !== owner) return; // 読み込み中のLOADから、前のセーブのチェキを始めない。
  if (run) await run(url, placeCg);
}

/** あげはの店のプリクラ（#939）。会話の {"type": "motion", "id": "purikura"} から呼ぶ */
export async function purikuraShot() {
  if (omitMotion()) return;
  const owner = state;
  const run = await variant("purikura", purikura);
  if (state !== owner) return; // 読み込み中のLOADから、前のセーブのプリクラを始めない。
  if (run) await run();
}

export async function giftOpen(giftId) {
  const gear = DB.equipById?.[giftId];
  const run = omitMotion() || !gear?.gift?.from ? null : await variant("gift", gift);
  if (run) await run(gear);
}

export async function shiftClose() {
  if (omitMotion()) return;
  const owner = state;
  // 2回目以降のシフト終了は、設定がオンなら CLOSED の札だけを短く見せる（brief）。
  const short = shortenSeen("shift");
  const mod = await shift().catch((e) => { console.error(e); return null; });
  if (!mod || state !== owner) return;
  const v = motionVariant("shift");
  const run = short ? (v === "c" ? () => mod.c({ brief: true }) : mod.brief) : (mod[v] || mod.a);
  if (run) await run();
  if (state === owner) markSeen("shift"); // 見せ終えてから記録
}

/** mid(): 覆っている間に次の背景へ替える */
export async function sharkSwim(mid) {
  const run = omitMotion() ? null : await variant("shark", shark);
  if (run) await run(mid);
  else await mid?.();
}

/** 乗り物の演出の共通の入口。テストの高速送り・動きを減らす設定では省いて mid() だけ（engine の vnTest は window.__remake 経由で見る。循環 import を避ける） */
async function ride(load, mid, opts, scene = null) {
  if (omitMotion() || window.__remake?.vnTest?.turbo) { await mid?.(); return; }
  const mod = await load().catch((e) => { console.error(e); return null; });
  const run = mod && ((scene && mod[motionVariant(scene)]) || mod.a);
  if (run) await run(mid, opts);
  else await mid?.();
}

/** 在来線。縦の車窓で覆っている間に背景を交換する。絵を用意できない場合も、暗転と走行音で続行。 */
export async function trainRide(mid, opts = {}) {
  if (omitMotion() || window.__remake?.vnTest?.turbo) { await mid?.(); return; }
  const owner = state;
  const node = el("div.scene-curtain", {
    "aria-hidden": "true", dataset: { transition: "train-fade" },
    style: { background: "#000", opacity: 0 },
  });
  const mounted = mountMotion(node, { portrait: true });
  const release = holdCover();
  try {
    if (mounted.frame.portrait) {
      const tone = opts.tone ?? (owner?.slot ? "night" : "day");
      const to = opts.to ?? (opts.from === "widehanga" ? "home" : "widehanga");
      try {
        const mod = await Promise.race([import("../motions/local-train.js"), sleep(400)]);
        if (state !== owner) return;
        if (mod) node.append(mod.localTrain({ tone, to, height: mounted.frame.H }));
      } catch (e) { console.warn("車窓を省略します", e); }
    }
    await move(node, [{ opacity: 0 }, { opacity: 1 }], 180, { easing: "ease" });
    // タイマーが描画より先に終わっても、背景を替える前に黒で覆う。
    node.style.opacity = "1";
    for (const animation of node.getAnimations()) animation.cancel();
    if (state !== owner) return;
    const rideMs = 1340;
    SE.train(rideMs / 1000);
    await Promise.all([mid?.(), sleep(rideMs)]);
    await move(node, [{ opacity: 1 }, { opacity: 0 }], 220, { easing: "ease" });
  } finally {
    node.getAnimations({ subtree: true }).forEach(a => a.cancel());
    mounted.remove();
    release();
  }
}

/** 新幹線に乗る（Issue #1059）。mid(): 車窓が覆っている間に次の背景へ替える。
 * opts.from/to: "home"|"tokyo"。第2章の隣町行き電車(#891 trainRide)とは別の演出。 */
export async function shinkansenRide(mid, opts = {}) {
  await ride(shinkansen, mid, opts, "shinkansen");
}

/** 飛行機に乗る（#2688 A4・作り直し TMG57）。機内の窓の外の雲海が時差の色へ移り、行き先の題字のあと窓へ寄って次の場面になる。opts.to: "dubai" | "home" | "tokyo" */
export async function planeRide(mid, opts = {}) {
  await ride(plane, mid, { ...opts, kind: "plane" }, "plane");
}

/** 配送便（車）に乗る（#2688 A4・TMG57）。ふつうの切り替えと行き先の題字だけ（車窓の演出はやめた）。opts.to: "tokyo" | "town" */
export async function vanRide(mid, opts = {}) {
  await ride(plane, mid, { ...opts, kind: "van" }, "plane");
}

/** mid(): 覆っている間に背景を替える。bgUrl はその背景の絵（線画の元） */
export async function sketchIn(mid, bgUrl) {
  const run = omitMotion() || !bgUrl ? null : await variant("sketch", sketch);
  if (run) await run(mid, bgUrl);
  else await mid?.();
}

/**
 * 章の要所の一度きりの演出（motions/moments.js・#2688 A3・A5・A6・A8）。name は moments.js の関数名、args はその引数。
 * 動きを減らす設定・高速送りの判断は moments.js 側。読み込めなかったときは、引数の関数（覆っている間の mid）だけ行う。
 */
export async function sceneMoment(name, ...args) {
  const owner = state;
  const mod = await withSceneLoading(moments(), "演出を準備しています…")
    .catch((e) => { console.error(e); return null; });
  if (state !== owner) return null; // 読み込み中のLOADから、前のセーブの演出を始めない
  const run = mod?.[name];
  if (run) return run(...args);
  const mid = args.find((arg) => typeof arg === "function");
  if (mid) await mid();
  return null;
}

/**
 * 修羅場の「視線」（motions/gaze.js）。その場にいる恋人たちの目元の帯が左右から差し込まれる。
 * 会話の {"type": "motion", "id": "gaze"} から呼ぶ（"brief": true でプチ修羅場の短い版）。cast はその場にいる恋人（ID か { id, remote }）。
 * 動きを減らす設定・高速送りの判断は gaze.js 側。読み込めなかったときは何もせず先へ進む。
 */
export async function gazeCutin(cast = [], options = {}) {
  const owner = state;
  const mod = await withSceneLoading(gaze(), "演出を準備しています…")
    .catch((e) => { console.error(e); return null; });
  if (state !== owner) return; // 読み込み中のLOADから、前のセーブの演出を始めない
  await mod?.gaze(cast, options);
}
