// 場面の切り替えの型。標準の切り替え＝煙のにじみ（TMG45。前の背景を覆わず煙の形でほどく）／就寝から翌朝＝夜明け（TMG47。部屋の絵が窓から明ける）／
// マップから場所への移動（transition-moves.js・TMG46）／敗北と再挑戦（#2688 A19）。
// 2026-11-11 からの作り直しの方針（ゲームの絵で作る・紫の面で覆わない）は remake/previews/motion-direction/ と台帳 TMG35〜。
// 紫の図形の型（一筆・波）は、作り直しが済むまでの旧型。旧型の一覧は asset_sources/transitions/scene-plan-20261009/README.md。
import { el, sleep, nextFrame } from "./util.js";
import { SE } from "./audio.js";
import { W, H, COLOR, EASE, reducedMotion, calmFlash, svg, stageSvg, move, holdKeys } from "./transition-kit.js";
import { moveCurtain, moveStyle } from "./transition-moves.js";
import { state } from "./state.js";
import { createEntrySound } from "./entry-sound.js";
import { withStoreArrival } from "./store-arrival.js";
import { mountMotion } from "./motion-frame.js";

// 全面を覆う型の数。覆っている間の背景切り替えは、別の幕を出さずに差し替える（ui.setBg）
let covering = 0;
export const isCovering = () => covering > 0;
export function holdCover() {
  covering++;
  const release = holdKeys();
  let done = false;
  return () => { if (done) return; done = true; covering--; release(); };
}

// 次の背景切り替えで使う型の予約。マップで押したピンの位置や行き先の名前を渡す。古い予約は使わない
let cue = null;
export function cueTransition(kind, opts = {}) {
  cue = { kind, opts, at: performance.now() };
}
/** 入店前の体力確認などで待った場合も、同じ行き先の予約を実際の入店に使う。 */
export function refreshPlaceCue(spotId) {
  if (cue?.kind === "place" && cue.opts.spotId === spotId) cue.at = performance.now();
}
/** 入店前に街へ戻った場合は、その店の入店演出を次の移動へ持ち越さない。 */
export function cancelPlaceCue(spotId) {
  if (cue?.kind === "place" && cue.opts.spotId === spotId) cue = null;
}
function takeCue() {
  const c = cue;
  cue = null;
  return c && performance.now() - c.at < 8000 ? c : null;
}

export function takeSceneArrival() {
  const cued = takeCue();
  return { cued, commitArrival: createEntrySound(cued?.kind === "place" ? cued.opts : null, state?.chapter, () => SE.doorbell()) };
}

// ---------------------------------------------------------------- 一筆: 指定のない背景の切り替え（標準の幕）

// S字の縁を持つ帯（ローカル座標: x方向に波打ち、y方向に進む）。scene-plan-20261009 の一筆を1280×720へ縮めた形
function sBand(y0, y1, amp = 136, w = 1240) {
  return `M ${-w} ${y0} C ${-w / 2} ${y0 - amp}, ${-w / 5} ${y0 - amp}, 0 ${y0} S ${w / 2} ${y0 + amp}, ${w} ${y0} ` +
    `L ${w} ${y1} C ${w / 2} ${y1 + amp}, ${w / 5} ${y1 + amp}, 0 ${y1} S ${-w / 2} ${y1 - amp}, ${-w} ${y1} Z`;
}
// 帯の進み: 画面の外（右下）→ 画面を覆う → 画面の外（左上）。帯の長さ2000、画面の対角の半分は約734
export const STROKE = { from: 900, cover: -900, to: -3000, angle: -32 };

/** 紫の一筆の帯。先頭と後尾にラベンダーの縁、中ほどに細い筋が一本 */
export function strokeBand({ angle = STROKE.angle, fill = COLOR.purple, edge = COLOR.lav } = {}) {
  const mov = svg("g", {}, [
    svg("path", { d: sBand(0, 56), fill: edge }),
    svg("path", { d: sBand(56, 1944), fill }),
    svg("path", { d: sBand(884, 916), fill: edge, "fill-opacity": ".55" }),
    svg("path", { d: sBand(1944, 2000), fill: edge }),
  ]);
  mov.style.transform = `translateY(${STROKE.from}px)`;
  const art = svg("svg", { viewBox: `0 0 ${W} ${H}`, class: "tr-svg", preserveAspectRatio: "xMidYMid slice" }, [
    svg("g", { transform: `translate(${W / 2} ${H / 2}) rotate(${angle})` }, [mov]),
  ]);
  return { art, mov };
}

// ---------------------------------------------------------------- 煙のにじみ: 標準の場面の切り替え（TMG44・A）

// 前の背景を幕で覆わず、煙の形の境目で下から上へほどいて、下に置いた次の背景を見せる。境目と一緒に薄い煙が昇る。
// マスクと煙は計算で作った小さな画像（asset_sources/transitions/smoke-dissolve-20261111/make_masks.py）。
// 紫の一筆（下の strokeBand）は、再挑戦（retryStroke）だけに残る。
let smokeUrls = null;
/** マスク2枚と煙の絵の URL（js-<版>/ へ写しても同じ深さなので、このファイルからの相対で引く） */
export function smokeArt() {
  if (!smokeUrls) {
    const dir = new URL("../../img/ui/transitions/smoke/", import.meta.url).href;
    smokeUrls = { a: `${dir}wipe-a.webp`, b: `${dir}wipe-b.webp`, haze: `${dir}haze.webp` };
  }
  return smokeUrls;
}
let smokeReady = null; // null＝まだ読んでいない、Promise＝読み込み中、true／false＝結果
const smokeImages = []; // デコード済みの3枚をページの寿命まで保持する
const canMask = () => typeof CSS !== "undefined" && !!CSS.supports
  && (CSS.supports("mask-image", 'url("x.png")') || CSS.supports("-webkit-mask-image", 'url("x.png")'));
/** マスクと煙の絵を先に読む（このファイルを読み込んだ時に一度）。読めるまでの切り替えは、前の背景を薄くするだけ */
export function warmSmoke() {
  if (smokeReady !== null) return smokeReady;
  if (typeof Image !== "function" || !canMask()) { smokeReady = false; return false; }
  // 初回起動で先読みの後に Service Worker がページを制御すると、Image を保持しても
  // CSS の初回使用時に再取得される。小さな3枚だけ同じ Blob URL でデコードと描画を行う。
  smokeReady = Promise.all(Object.entries(smokeArt()).map(async ([key, src]) => {
    const response = await fetch(src);
    if (!response.ok) throw new Error(`Smoke image: ${response.status}`);
    return [key, await response.blob()];
  })).then(async entries => {
    const urls = {};
    await Promise.all(entries.map(async ([key, blob]) => {
      const img = new Image();
      smokeImages.push(img);
      urls[key] = URL.createObjectURL(blob);
      img.src = urls[key];
      await img.decode();
    }));
    smokeUrls = urls;
    return (smokeReady = true);
  }).catch(() => {
    for (const img of smokeImages) URL.revokeObjectURL(img.src);
    smokeImages.length = 0;
    return (smokeReady = false);
  });
  return smokeReady;
}
// 起動の早い段階（ui.js がこのファイルを読む時）に読み始める。ブラウザでないテストの環境では何もしない。
if (typeof window !== "undefined" && typeof document !== "undefined") warmSmoke();

const MASK = (pos) => ({ maskPosition: pos, webkitMaskPosition: pos });

/**
 * 場面の切り替え（smokeCurtain）と同じ煙のにじみで、node を下から上へほどいて消す（TMG58〜）。
 * reverse: 逆向きに送って、消えている node を煙の形で現す（上から下りてくる。下から昇らせたい時は node を上下反転して使う）。
 * 煙の絵がまだ読めない・使えない環境と、動きを減らす設定では薄くするだけ。終えても node は残す（片付けは呼び出し側）。
 */
export async function smokeOut(node, ms = 780, { reverse = false } = {}) {
  const ready = reducedMotion() ? false : await Promise.race([Promise.resolve(warmSmoke()), sleep(300).then(() => false)]);
  const fade = reverse ? [{ opacity: 0 }, { opacity: 1 }] : [{ opacity: 1 }, { opacity: 0 }];
  if (ready !== true) return move(node, fade, Math.round(ms * 0.6), { easing: "ease" });
  const art = smokeArt();
  const mask = `url("${art.a}"), url("${art.b}")`;
  Object.assign(node.style, {
    maskImage: mask, webkitMaskImage: mask, maskSize: "100% 300%", webkitMaskSize: "100% 300%",
    maskRepeat: "no-repeat", webkitMaskRepeat: "no-repeat", maskComposite: "intersect", webkitMaskComposite: "source-in",
  });
  const frames = [MASK("50% 0%, 50% 0%"), { ...MASK("50% 46%, 50% 56%"), offset: 0.5 }, MASK("50% 100%, 50% 100%")];
  return move(node, reverse ? frames.reverse() : frames, ms, { easing: "cubic-bezier(.45,0,.55,1)", fill: "forwards" });
}
/** smokeOut の逆。消えている node を煙の形で現す */
export const smokeIn = (node, ms = 780) => smokeOut(node, ms, { reverse: true });

/**
 * 煙のにじみの幕。覆わないので covered はすぐ解決し、ui.setBg が次の背景を前の背景の下に置いて dissolve() で前の背景を渡す。
 * release() で前の背景を煙の形にほどいて消す。通常 約0.8秒、SKIP中・短い幕（brief）は 約0.42秒、
 * 動きを減らす設定やマスクが使えない時は、前の背景を薄くするだけ（約0.22秒）。ほどけている間は Enter・Space を受け付けない。
 */
function smokeCurtain(host, { fast = false, reduced = false } = {}) {
  const masked = !reduced && smokeReady === true;
  const ms = !masked ? (reduced ? 220 : 320) : fast ? 420 : 780;
  const node = el("div.scene-curtain.smoke", { "aria-hidden": "true", dataset: { transition: masked ? "smoke" : "fade" } });
  const art = masked ? smokeArt() : null;
  const haze = masked ? el("i.smoke-haze", { style: { backgroundImage: `url("${art.haze}")` } }) : null;
  if (haze) node.append(haze);
  const unhold = holdKeys();
  host.append(node);
  const covered = nextFrame();
  let olds = [];
  let released = false;
  return {
    covered,
    /** ui.setBg から: 次の背景の上に残した前の背景（いちばん上だけをほどき、下に隠れている分はすぐ片付ける） */
    dissolve(nodes) { olds = nodes; },
    async release() {
      if (released) return;
      released = true;
      try {
        await covered;
        // 次の背景・画面・台詞を描いてから、前の背景をほどき始める。
        await nextFrame(); await nextFrame();
        const old = olds.at(-1);
        olds.slice(0, -1).forEach((o) => o.remove());
        if (!old) return;
        old.dataset.dissolving = "1";
        if (!masked) {
          await move(old, [{ opacity: 1 }, { opacity: 0 }], ms, { easing: "ease" });
        } else {
          const mask = `url("${art.a}"), url("${art.b}")`;
          Object.assign(old.style, {
            maskImage: mask, webkitMaskImage: mask,
            maskSize: "100% 300%", webkitMaskSize: "100% 300%",
            maskRepeat: "no-repeat", webkitMaskRepeat: "no-repeat",
            maskComposite: "intersect", webkitMaskComposite: "source-in",
          });
          const easing = "cubic-bezier(.45,0,.55,1)";
          // 2枚のマスクを少しずらして送り、境目の形を変えながら昇らせる。煙は境目の高さについていく。
          const wipe = move(old, [MASK("50% 0%, 50% 0%"), { ...MASK("50% 46%, 50% 56%"), offset: 0.5 }, MASK("50% 100%, 50% 100%")], ms, { easing, fill: "forwards" });
          // 煙の高さは親の50%。top:125% は固定し、同じ高さ（125→23→−75%）を transform で通る。
          move(haze, [
            { transform: "translateY(0%)", opacity: 0 },
            { transform: "translateY(-204%)", opacity: 0.55, offset: 0.5 },
            { transform: "translateY(-400%)", opacity: 0 },
          ], ms, { easing, fill: "forwards" });
          await wipe;
        }
        old.remove();
      } finally {
        olds.forEach((o) => o.isConnected && o.remove());
        node.remove();
        unhold();
      }
    },
  };
}

/**
 * 背景を替えるときの標準の切り替え。煙のにじみ（smokeCurtain・TMG44）。
 * マップ→場所は移動の型（transition-moves.js）。
 * 素材の読み込みを待つ間は、前の背景のまま待つ（ui.setBg）。
 */
export function createSceneCurtain(host, { fast = false, sceneArrival = takeSceneArrival() } = {}) {
  const reduced = reducedMotion();
  const { cued, commitArrival: entry } = sceneArrival;
  const arrival = (curtain) => Object.assign(curtain, { commitArrival: entry });
  if (cued?.kind === "place" && !fast && !reduced) return arrival(withStoreArrival(host, moveCurtain(host, moveStyle(cued.opts), cued.opts), cued.opts, { fast, reduced }));
  warmSmoke();
  const smoke = smokeCurtain(host, { fast, reduced });
  return arrival(cued?.kind === "place" ? withStoreArrival(host, smoke, cued.opts, { fast, reduced }) : smoke);
}

// ---------------------------------------------------------------- 覆ったまま次の場面へ渡す

// 時間が過ぎる波などが画面を覆ったまま、次の背景が出るまで待つ（#2688 F3 の時間経過の型）。次の ui.setBg がこの幕を受け取り、
// 新しい背景を描いてから開く。次の背景が来なければ、受け取り待ちの上限で自分から開く。
let parked = null;
export function parkCover(release, { maxMs = 1500 } = {}) {
  takeParkedCover()?.();
  let done = false;
  const once = async () => { if (done) return; done = true; clearTimeout(timer); if (parked === once) parked = null; await release(); };
  const timer = setTimeout(once, maxMs);
  parked = once;
}
/** 受け取る側（ui.setBg）。預かっている幕があれば、その開く関数を返して預かりを空にする。 */
export function takeParkedCover() {
  const release = parked;
  parked = null;
  return release;
}

// ---------------------------------------------------------------- 波: 時間が過ぎる（つなぎの一行・CI101）

// 右の縁が3つの丸いこぶで膨らむ帯。左へ幅 w だけ伸びる（1280×720 の座標）
function bumpBand(w = 2100, bulge = 190) {
  const n = 3, step = 800 / n;
  let d = `M ${-w} -40 L 0 -40 `;
  for (let i = 0; i < n; i++) {
    const y = -40 + i * step;
    d += `C ${bulge} ${y}, ${bulge} ${y + step}, 0 ${y + step} `;
  }
  d += `L ${-w} 760 `;
  for (let i = n - 1; i >= 0; i--) {
    const y = -40 + i * step;
    d += `C ${-w + bulge} ${y + step}, ${-w + bulge} ${y}, ${-w} ${y} `;
  }
  return d + "Z";
}
const WAVE = { from: -300, cover: 1320, to: 3480 };

/**
 * つなぎの一行（「夜、tonariに顔を出す──」など）を、丸い波に乗せて見せる（#2688 F3 の時間経過の型）。
 * 選別（#2809）で A9 のつなぎの一行への適用は外したので、今は呼び出し元がない（calendar.js の beat は暗転＋文字）。
 * 夕方のピンクを先頭にした波が左から流れて画面を覆い、一行が波の上を滑ってくる。読み終えたら波は覆ったまま
 * 次の場面へ預ける（parkCover）。dusk: false で夜の帰り道の色（ピンクなし・ゆっくり）。
 * 戻り値は覆っている間に呼ぶ mid() の結果。動きを減らす設定では、紫の面と一行のフェード。
 */
export async function waveBeat(host, text, mid = null, { dusk = true } = {}) {
  const reduced = reducedMotion();
  const unhold = holdCover();
  const node = el("div.tr-wave", { "aria-hidden": "true", dataset: { transition: "wave" } });
  const line = el("div.tr-wave-line", { text, dataset: { test: "beat-line" } });
  host.append(node);
  let release = null;
  try {
    let mov = null;
    if (reduced) {
      node.classList.add("veil");
      await move(node, [{ opacity: 0 }, { opacity: 1 }], 200, { easing: "ease" });
    } else {
      mov = svg("g", {}, [
        svg("g", { transform: "translate(90 0)" }, [svg("path", { d: bumpBand(), fill: dusk ? COLOR.dusk : COLOR.lav })]),
        svg("path", { d: bumpBand(), fill: dusk ? COLOR.purple : COLOR.deep }),
      ]);
      mov.style.transform = `translateX(${WAVE.from}px)`;
      node.append(svg("svg", { viewBox: `0 0 ${W} ${H}`, class: "tr-svg", preserveAspectRatio: "xMidYMid slice" }, [mov]));
      await nextFrame();
      await move(mov, [{ transform: `translateX(${WAVE.from}px)` }, { transform: `translateX(${WAVE.cover}px)` }], dusk ? 480 : 620, { easing: EASE.in });
    }
    const result = mid ? await mid() : undefined;
    node.append(line);
    await move(line, [{ opacity: 0, transform: "translateX(-24px)" }, { opacity: 1, transform: "none" }], reduced ? 200 : 380, { easing: EASE.out });
    await sleep(reduced ? 1100 : 950);
    await move(line, [{ opacity: 1, transform: "none" }, { opacity: 0, transform: reduced ? "none" : "translateX(40px)" }], 260, { easing: EASE.in });
    line.remove();
    release = async () => {
      try {
        await nextFrame(); await nextFrame();
        if (mov) await move(mov, [{ transform: `translateX(${WAVE.cover}px)` }, { transform: `translateX(${WAVE.to}px)` }], dusk ? 560 : 700, { easing: EASE.out });
        else await move(node, [{ opacity: 1 }, { opacity: 0 }], 200, { easing: "ease" });
      } finally { node.remove(); unhold(); }
    };
    parkCover(release);
    return result;
  } finally {
    // 途中で例外が出た場合だけ、ここで片付ける（通常は預けた幕が開くときに片付く）
    if (!release) { node.remove(); unhold(); }
  }
}

// ---------------------------------------------------------------- 敗北と再挑戦（#2688 A19・作り直し TMG59）

/**
 * 大会の敗北から GAME OVER へ入る手前。画面の中心から色が抜けて灰色になり、会場の照明が外側から段々に落ちる（約1.9秒）。
 * 白い線の煙はやめた（TMG59）。覆ったまま返すので、後ろに GAME OVER の画面を出してから、戻り値の関数で灰色を薄れさせる。
 * 動きを減らす設定では何もしない。
 */
export async function defeatFade(host = document.getElementById("fx")) {
  if (!host || reducedMotion()) return async () => {};
  const unhold = holdCover();
  const node = el("div.tr-defeat", { "aria-hidden": "true", dataset: { transition: "defeat" } });
  const gray = el("div.tr-defeat-gray");
  const dim = el("div.tr-defeat-dim");
  node.append(gray, dim);
  host.append(node);
  try {
    move(gray, [{ clipPath: "circle(0% at 50% 55%)" }, { clipPath: "circle(80% at 50% 55%)" }], 1000, { easing: EASE.snap });
    await sleep(320);
    // 照明が3段で落ちる（落ちるたびに少し揺り戻す）
    await move(dim, [
      { opacity: 0 }, { opacity: 0.42, offset: 0.12 }, { opacity: 0.36, offset: 0.26 },
      { opacity: 0.68, offset: 0.42 }, { opacity: 0.62, offset: 0.58 }, { opacity: 0.88, offset: 0.76 }, { opacity: 0.86 },
    ], 1500, { easing: "linear" });
  } catch (error) { node.remove(); unhold(); throw error; }
  return async () => {
    try { await move(node, [{ opacity: 1 }, { opacity: 0 }], 420, { easing: "ease" }); }
    finally { node.remove(); unhold(); }
  };
}

/**
 * 再挑戦: 暗転して、覆っている間に mid() で大会の頭へ戻す。戻った場面は色の抜けた灰色で現れ、
 * 煙のにじみで色が戻る（TMG59・見本1の仕組み。紫の一筆はやめた）。
 */
export async function retryStroke(mid, host = document.getElementById("fx")) {
  if (!host || reducedMotion()) { await mid?.(); return; }
  const unhold = holdCover();
  const node = el("div.tr-retry", { "aria-hidden": "true", dataset: { transition: "retry" } });
  const veil = el("div.tr-retry-veil");
  node.append(veil);
  host.append(node);
  try {
    await move(veil, [{ opacity: 0 }, { opacity: 1 }], 340, { easing: "ease" });
    await mid?.();
    await nextFrame(); await nextFrame();
    const pic = bgSnapshot();
    if (pic) {
      pic.classList.add("tr-retry-gray");
      pic.style.filter = `${pic.style.filter || ""} grayscale(1) brightness(.72)`.trim();
      node.append(pic);
      await nextFrame();
      veil.remove();
      await sleep(260);
      await smokeOut(pic, 1000);
    } else {
      await move(veil, [{ opacity: 1 }, { opacity: 0 }], 420, { easing: "ease" });
    }
  } finally { node.remove(); unhold(); }
}

// ---------------------------------------------------------------- 夜明け: 就寝 → 翌朝（TMG47・見本 remake/previews/motion-direction/ の3）

// 部屋が暗くなると前日の題字が浮かぶ。窓が明けるのに合わせて数字を送り、朝の天気を添える（#5270）。

/**
 * 日付の題字（夜明けの幕・朝のDAYカード）の明朝（Suien Name・font-display: swap）を待つ。
 * 届く前に描くと数字が代わりのゴシックで出て、届いた途端に明朝へ差し替わる。同じ「4」でも形と太さが変わり、
 * 「DAY４からDAY4になった」と見えていた（#3813 項目5。文字はどちらも半角）。上限 ms までに届かなければ false。
 */
export function dateTypeReady(ms = 1500) {
  const fonts = globalThis.document?.fonts;
  if (!fonts?.load) return Promise.resolve(true);
  // 書体の宣言が無い・読めない時（[] や失敗）は false。題字は本文の書体で描く
  const loaded = Promise.resolve().then(() => fonts.load('700 180px "Suien Name"', "DAY0123456789"))
    .then((faces) => (faces?.length ?? 0) > 0).catch(() => false);
  const timer = globalThis.setTimeout;
  if (typeof timer !== "function") return loaded;
  let id;
  return Promise.race([loaded, new Promise((resolve) => { id = timer(() => resolve(false), ms); })])
    .finally(() => globalThis.clearTimeout?.(id));
}
/** 明朝が間に合わなかった題字は、初めから本文の書体（ゴシック）で描く。見ている間に明朝へ差し替わらない */
export function plainDateType(card, nodes) {
  card.dataset.type = "plain";
  for (const node of nodes) if (node) node.style.fontFamily = "var(--font)";
}

function flipNumber(from, value, headline = false) {
  // 旧セーブ等から文字列の全角数字が渡っても、朝の日付は DAY1 と同じ半角で描く。
  const asciiDigits = (number) => String(number).replace(/[０-９]/g, digit => String(digit.charCodeAt(0) - 0xff10));
  const front = asciiDigits(from ?? value), back = asciiDigits(value);
  const span = el("span.tr-flip", [el("i", { text: front }), el("i", { text: back })]);
  // 10→9 のように前面を外して桁が減っても、中央揃えの題字と「あと」「日」を動かさない。
  span.style.minWidth = `${Math.max(front.length, back.length)}ch`;
  // 縦の題字は枠から飛び出すので、夜の間は翌日の数字を隠しておく。
  if (headline) {
    span.dataset.digits = String(Math.max(front.length, back.length));
    span.lastChild.style.opacity = "0";
  } else span.lastChild.style.transform = "translateY(100%)";
  return span;
}
/** めくりの中断・動き軽減でも、最後に当日の面だけを残す。 */
function finishFlip(span) {
  span.firstChild.remove();
  span.firstChild.style.transform = "none";
  span.firstChild.style.opacity = "1";
}

/** 縦の大きな日付は斜めに交代。残り日数と横画面の日付は従来どおり下から送る。 */
async function flip(span, headline = false) {
  const [before, after] = span.children;
  if (headline) {
    await Promise.all([
      move(before, [
        { transform: "none", opacity: 1 },
        { transform: "translate(6%, 4%) rotate(3deg)", offset: .35 },
        { transform: "translate(-62%, -74%) rotate(-13deg)", opacity: 0 },
      ], 310, { easing: "ease-in" }),
      move(after, [
        { transform: "translate(65%, 48%) rotate(12deg)", opacity: 0 },
        { transform: "translate(-4%, -3%) rotate(-2deg)", opacity: 1, offset: .68 },
        { transform: "none", opacity: 1 },
      ], 480, { delay: 170, easing: "cubic-bezier(.22,.66,.32,1)" }),
    ]);
  } else {
    await Promise.all([
      move(before, [{ transform: "none" }, { transform: "translateY(-100%)" }], 460, { easing: EASE.inOut }),
      move(after, [{ transform: "translateY(100%)" }, { transform: "none" }], 460, { easing: EASE.inOut }),
    ]);
  }
  finishFlip(span);
}

// 街の上で月が沈み、空と日付が同時に切り替わる。窓の明暗や朝の天気は本編に合わせる。
function cityAtDawn(card, weather, reduced, hold) {
  const morning = el("i.tr-morning");
  const moon = el("i.tr-moon");
  const sun = el("i.tr-sunrise");
  const city = el("div.tr-city", { dataset: { sky: weather || "" } }, [morning, moon, sun]);
  card.prepend(city);
  if (reduced) {
    moon.hidden = true;
    return;
  }
  // 朝の色と光は数字が動き始めるまで出さない。中断時には朝の絵が残る。
  move(morning, [{ opacity: 0 }, { opacity: 1 }], 740, { delay: hold, easing: "ease-in-out" });
  move(moon, [{ transform: "none" }, { transform: "translate(-76px, 220px)" }], 510, { delay: hold, easing: "ease-in" });
  move(sun, [{ transform: "translate(60px, 260px)" }, { transform: "none" }], 850, { delay: hold + 40, easing: "cubic-bezier(.22,.55,.23,1)" });
}

/** いま見えている背景（#bg のいちばん上の絵）の写し。夜明けの幕の中で、眠る前と朝の場面として使う。
 *  背景が無い時は null（暗い面だけで明ける） */
export function bgSnapshot() {
  const host = typeof document !== "undefined" ? document.getElementById?.("bg") : null;
  const top = host ? [...host.children].filter((n) => n.classList?.contains("bg-img")).at(-1) : null;
  if (!top?.cloneNode) return null;
  const copy = top.cloneNode(true);
  copy.classList.add("tr-dawn-pic");
  copy.style.transition = "none";
  copy.style.opacity = "1";
  const style = typeof getComputedStyle === "function" ? getComputedStyle(top) : null;
  if (style) copy.style.backgroundPosition = style.backgroundPosition;
  const filter = style?.filter;
  if (filter && filter !== "none") copy.style.filter = filter; // 天気・夜の色づけ（#bg の下でだけ効く指定）を写す
  return copy;
}
/** 自室の絵なら窓の位置（光の出どころ）。ほかの絵は上の真ん中から明ける */
const isHome = (pic) => /bg_home/.test(`${pic?.style?.backgroundImage || ""} ${pic?.dataset?.sceneBg || ""} ${pic?.dataset?.homeScene || ""}`);

/**
 * 灯りを落とし、日付（DAYと残り日数）が切り替わる一拍で朝の部屋へ。
 * mid() は暗く沈んだ間に日付を進めて朝の背景にし、{ day, left, weather, sick, forecast, … } を返す。
 */
export async function nightToMorning(host, mid) {
  const reduced = calmFlash();
  const typeReady = dateTypeReady(); // 灯りが落ちる間に、日付の題字の明朝を読む
  const unhold = holdCover();
  const node = el("div.tr-dawn", { "aria-hidden": "true", dataset: { transition: "dawn" } });
  // 縦画面を縦持ちで使っている間は、縦の舞台（core/motion-frame.js・VPO18）で画面いっぱいに見せる。
  // 背景の絵は縦画面の上窓に合わせ、日付の題字は画面の下の方に大きく出す（css/base.css の .mo-portrait.tr-dawn）
  const mounted = mountMotion(node, { portrait: true, host });
  try {
    if (mounted.frame.portrait) {
      // 縦の外枠が隠れていても CSS で上窓の寸法を確保している。夜と朝の写しに同じ寸法を使う。
      const room = document.querySelector(".vt-shell .vt-pic")?.getBoundingClientRect();
      const stageBox = node.getBoundingClientRect();
      const scale = stageBox.width / mounted.frame.W;
      if (room?.width && room.height && scale > 0) {
        node.style.setProperty("--dawn-pic-left", `${(room.left - stageBox.left) / scale}px`);
        node.style.setProperty("--dawn-pic-top", `${(room.top - stageBox.top) / scale}px`);
        node.style.setProperty("--dawn-pic-width", `${room.width / scale}px`);
        node.style.setProperty("--dawn-pic-height", `${room.height / scale}px`);
      }
    }
    // 1. 眠る前の絵（写し）の上で灯りが落ちる。写しは元の絵と同じなので、上に出ていた画面だけが消えていく
    const night = bgSnapshot() || el("div.tr-dawn-pic.blank");
    const grade = el("div.tr-dawn-grade");
    node.append(night, grade);
    await nextFrame();
    // 縦の舞台は地が不透明。写しを一度透明にすると部屋が一瞬消えてから灯りが戻ってしまう。
    if (!mounted.frame.portrait) move(night, [{ opacity: 0 }, { opacity: 1 }], reduced ? 200 : 320, { easing: "ease" });
    await move(grade, [{ opacity: 0 }, { opacity: 0.9 }], reduced ? 260 : 460, { easing: "ease" });
    const info = await mid();
    if (!info) return;
    // 2. 朝の絵（mid() が #bg に置いた背景の写し）は題字の準備中・動き軽減時にも先に見せない。
    const day = bgSnapshot();
    const home = isHome(day);
    const weather = info.sick ? null : info.weather ?? (info.rain ? "rain" : null);
    if (info.sick) node.classList.add("sick");
    if (day) {
      day.classList.add("day");
      day.style.opacity = "0";
      if (home) day.classList.add("home");
      node.insertBefore?.(day, grade);
    }
    if (info.eve) {
      // 大会・勝負の前夜の当日版（#2688 F3 の時間経過の型）: 日付は出さず、長い夜のあとゆっくり明ける。DAYは当日の場面が出す。
      // 選別（#2809）で A10 の大会前夜への適用は外したので、今は info.eve を渡す呼び出し元がない（前夜は暗転のまま）。
      await sleep(reduced ? 700 : 900);
      await dawnReveal(day, grade, { reduced, slow: 1.5 });
      await move(node, [{ opacity: 1 }, { opacity: 0 }], 400, { easing: "ease" });
      return;
    }
    // 3. 最終日が決まっていない章は章の一言だけ。天気と予報は数字が落ち着いてから同じ行に出す。
    const dayFlip = flipNumber(reduced ? info.day : info.fromDay, info.day, mounted.frame.portrait);
    const leftFlip = info.sick || info.left == null ? null : flipNumber(reduced ? info.left : info.fromLeft, info.left);
    const sub = leftFlip
      ? el("div.tr-dawn-sub", [el("span", { text: `${info.tournamentName || "SMOKE CROWN CUP"} まで あと` }), leftFlip, el("span", { text: "日" })])
      : el("div.tr-dawn-sub", { text: info.sick ? "……熱っぽい" : info.undatedNote || "" });
    const rule = el("i.tr-dawn-rule");
    const dayHead = el("div.tr-dawn-day", [el("small", { text: info.dayLabel || "DAY" }), dayFlip]);
    const card = el("div.tr-dawn-card", { dataset: { test: "dawn-card" } }, [dayHead, rule, sub]);
    const wx = weather ? (await import("../motions/dawn-weather.js").catch(() => null))?.weatherBadge(weather, "tr-dawn-wx", "currentColor") : null;
    const sky = wx || info.forecast ? el("div.date-sky") : null;
    if (wx) sky.append(wx.badge);
    if (info.forecast) sky.append(el("small.tr-dawn-forecast", { text: `明日は${info.forecast}`, dataset: { test: "dawn-forecast" } }));
    if (sky) {
      if (!reduced) sky.style.opacity = "0";
      card.append(sky);
    }
    if (!(await typeReady)) plainDateType(card, [dayHead, leftFlip]);
    const portrait = mounted.frame.portrait;
    const hold = portrait ? 600 : 460;
    node.append(card);
    if (portrait) {
      if (info.dayLabel) dayHead.classList.add("chapter-label");
      cityAtDawn(card, weather, reduced, hold);
    }
    if (reduced) {
      finishFlip(dayFlip);
      if (leftFlip) finishFlip(leftFlip);
      await move(card, [{ opacity: 0 }, { opacity: 1 }], 200, { easing: "ease" });
      if (weather === "sun") SE.birds?.();
      await dawnReveal(day, grade, { reduced });
      await sleep(1100);
      await move(node, [{ opacity: 1 }, { opacity: 0 }], 300, { easing: "ease" });
      return;
    }
    if (portrait) {
      move(dayHead, [
        { transform: "translate(-65%, 18%)", opacity: 0 },
        { transform: "translate(3%, -1%)", opacity: 1, offset: .72 },
        { transform: "none" },
      ], 450, { easing: "cubic-bezier(.24,.65,.32,1)" });
      move(sub, [{ opacity: 0, transform: "translateX(26%)" }, { opacity: 1, transform: "none" }], 390, { delay: 180, easing: EASE.out });
    }
    move(card, [{ opacity: 0, transform: portrait ? "translateY(140px)" : "translateY(20px)" }, { opacity: 1, transform: "none" }], 400, { easing: EASE.out });
    move(rule, [{ transform: "scaleX(0)" }, { transform: "scaleX(1)" }], 680, { delay: 140, easing: EASE.out });
    await sleep(hold);
    // 4. 日付の交代と同時に朝が差す。寝込んだ日はゆっくり明け、晴れの小鳥も鳴らさない。
    SE.tick();
    const slow = info.sick ? 1.45 : weather && weather !== "sun" ? 1.2 : 1;
    // 雨粒の範囲は横の自室の絵に合わせてある。縦では曇天の絵と青み、傘の札を使う。
    const rainPane = weather === "rain" && home && !mounted.frame.portrait;
    const light = dawnReveal(day, grade, { weather, rainPane, slow });
    await Promise.all([flip(dayFlip, mounted.frame.portrait), leftFlip && sleep(70).then(() => flip(leftFlip))]);
    if (weather === "sun") SE.birds?.();
    if (sky) {
      sky.style.opacity = "";
      move(sky, [{ opacity: 0, transform: "translateY(12px)" }, { opacity: 1, transform: "none" }], 360, { easing: EASE.out });
    }
    await light;
    await sleep(portrait ? 480 : 620);
    // 5. 日付が抜けて朝の場面へ（写しは #bg と同じ絵なので、上の画面だけが戻ってくる）
    move(card, [{ opacity: 1, transform: "none" }, { opacity: 0, transform: portrait ? "translateY(160px)" : "translateY(-12px)" }], 340, { easing: EASE.in });
    await move(node, [{ opacity: 1 }, { opacity: 0 }], 380, { delay: 120, easing: "ease" });
  } finally {
    mounted.remove();
    unhold();
  }
}

/** 朝の絵の中に光を置き、縦の上窓と同じ範囲で明ける。大きなマスクを毎フレーム描き直さず、絵は透明度だけで替える。 */
async function dawnReveal(day, grade, { reduced = false, weather = null, rainPane = false, slow = 1 } = {}) {
  const ms = reduced ? 260 : 1000 * slow;
  if (day && weather && !reduced) {
    const light = el(weather === "sun" ? "i.tr-dawn-sun" : "i.tr-dawn-cool");
    day.append(light);
    move(light, [
      { opacity: 0, transform: "scale(1)" },
      { opacity: 1, offset: .48 },
      { opacity: 0, transform: "scale(1.25)" },
    ], ms + 560, { easing: "ease-in-out" });
    if (rainPane) {
      const rain = el("i.tr-dawn-rainpane");
      day.append(rain);
      move(rain, [{ opacity: 0, backgroundPosition: "0 0" }, { opacity: .7, offset: .5 },
        { opacity: 0, backgroundPosition: "-80px 340px" }], ms + 560, { easing: "linear" });
    }
  }
  if (day) day.style.opacity = "1"; // フェードが中断されても夜に戻さない
  await Promise.all([
    move(grade, [{ opacity: .9 }, { opacity: 0 }], ms, { easing: "ease-in-out" }),
    day && move(day, [{ opacity: 0 }, { opacity: 1 }], ms, { easing: "ease-out" }),
  ]);
}
