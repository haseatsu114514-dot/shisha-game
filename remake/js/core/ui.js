// 画面の土台: 背景・画面切替・煙ワイプ・トースト・ステ通知・モーダル・カウントダウン・スタンプ。
import { portraitOnly, RICH_DIALOG_BODY, syncMeasurePark } from "./portrait-mode.js";
import { openPortraitCover } from "./portrait-cover.js";
import { $, el, inlineText, sleep, nextFrame } from "./util.js";
import { setData } from "./dom-write.js";
import { syncBackdrop } from "./stage-fit.js";
import { emit, on } from "./bus.js";
import { SE, setRainAmbience, stopBgm } from "./audio.js";
import { state, STAT_KEYS, config } from "./state.js";
import { reducedMotion } from "./transition-kit.js";
import { DB, displayName, faceIconUrl, allFaceIconUrls, assetUrl } from "./data.js";
import { AFFINITY_RANK_PTS } from "./stats.js";
import { gainSeenKey, bannerHold } from "./gain-notice.js";
import { nextStepProgress } from "./stat-progress.js";
import { renderSceneArt, sceneArtUrls } from "./scene-art.js";
import { rainScene, weatherOf, weatherSkyTone, rainProfile, renderWeatherLayer } from "../daily/weather.js";
import { syncShopHaze } from "./shop-haze.js";
import { createSceneCurtain, nightToMorning, isCovering, takeSceneArrival, smokeArt, smokeIn, smokeOut, dateTypeReady, plainDateType } from "./transitions.js";
import { mountMotion } from "./motion-frame.js";
import { allStoreLogoUrls } from "./store-logos.js";
import { chapterTitleArt, CHAPTER_TITLE_ART } from "./chapter-title-art.js";
import { uiThemeFrame } from "./ui-theme.js";
import { withLoadingNotice } from "./module-loading.js";
import { withLoading, comicLoadingRequired } from "./loading.js";
import { LOADING_FLAVORS } from "./loading-flavors.js";
import { lineFree, loadingPrefetch, needNow, prepareImage } from "./loading-prefetch.js";

import { CLOUD_SAVE_SESSION_KEY, cardSession, pendingBackup, needsGuide, guidePending } from "./backup-status.js";
export { CLOUD_SAVE_SESSION_KEY };
export const layers = {};

// 初回保存の案内はタイトルでだけ出す（#5640）。本編の場面（冒頭スチル等）で保存が
// 走ったら印は付けずに控えておき、タイトルへ戻った時に一度だけ出す。
let backupGuideDeferred = false;
function showBackupGuide() {
  if (!needsGuide()) return;
  if (/Twitter|X for (?:iPhone|Android)/i.test(navigator.userAgent)) {
    import("../scenes/cloud-save.js").then(m => m.offerInAppBackup()).catch(() => {});
  } else toast("このブラウザに保存しました。");
}
function flushBackupGuide() {
  if (!backupGuideDeferred) return;
  backupGuideDeferred = false;
  showBackupGuide();
}

export function initLayers() {
  if (!$("#weather")) $("#stage").insertBefore(el("div#weather", { "aria-hidden": "true" }), $("#screen"));
  layers.weather = $("#weather");
  document.addEventListener("visibilitychange", refreshWeather);
  window.addEventListener("pagehide", () => setRainAmbience(null));
  window.addEventListener("pageshow", refreshWeather);
  for (const id of ["bg", "screen", "vn", "hud", "fx", "toasts", "banners", "wipe", "modal"]) {
    layers[id] = $(`#${id}`);
  }
  // 端末への実書き込み後だけ。未連携の人のためのアカウントは作らない。
  on("save-persisted", ({ immediate, protect } = {}) => {
    try {
      if (!cardSession() && localStorage.getItem(CLOUD_SAVE_SESSION_KEY) !== "1") {
        if (immediate && guidePending()) {
          // タイトル以外では場面に重ねない。タイトルへ戻るまで控える（#5640）。
          if (document.body.dataset.screen === "title") { backupGuideDeferred = false; showBackupGuide(); }
          else backupGuideDeferred = true;
        }
        return;
      }
      const pending = pendingBackup(protect);
      import("../scenes/cloud-save.js").then(m => m.afterLocalSave(pending, immediate)).catch(() => {});
    } catch { /* 端末への保存は完了 */ }
  });
  // 報酬カード（旧版の Persona 風カードを踏襲）。ステはステ色の漢字バッジ、好感度は顔＋ハート
  on("stat-gain", ({ key, total, name, starUp: stepped, star: currentStep }) => {
    const fx = stepped ? DB.statusTexts?.statTierFx?.[key]?.[currentStep - 1] : "";
    const progress = nextStepProgress(key);
    gainCard({ kind: "stat", stat: key, points: stepped ? 0 : total, badge: STAT_BADGE[key], top: stepped ? "STEP UP" : "STATUS UP",
      main: stepped ? `${name} ${currentStep}段に上がった` : name, evolution: stepped, fx, progress });
  });
  on("affinity-gain", (payload, view) => {
    const { id, level, levelUp, prevPts, pts, bond } = payload;
    if (!id || id === "???") return;
    if (document.documentElement.dataset.vt === "on") {
      if (state?.met?.[id] || view?.reply) emit("vertical-affinity", affinityNoticeModel(payload, view));
      return;
    }
    if (!state?.met?.[id]) return;
    gainCard({
      kind: "affinity",
      bond: !!bond,
      face: faceIconUrl(id, state, { context: bond ? "private" : null }),
      badge: [...displayName(id, state, { context: bond ? "private" : null })][0],
      chime: view?.reply ? "silent" : levelUp ? "up" : "",
      top: bond ? (levelUp ? "BOND UP" : "BOND") : levelUp ? "AFFINITY UP" : "AFFINITY",
      main: displayName(id, state, { context: bond ? "private" : null }), // 恋人の絆は私的な場面でだけ深まる
      sub: bond
        ? (levelUp ? "恋人との絆が深まった" : "心の距離が少し近づいた")
        : levelUp ? `仲が深まった（♥${level}）` : "好感度が少し上がった",
      // The private growth remains hidden; lovers' ordinary hearts stay full.
      hearts: bond ? { from: Array(5).fill(100), to: Array(5).fill(100) }
        : { from: heartState(prevPts), to: heartState(pts) },
    });
  });
  on("notice", ({ text }) => toast(text, { ms: 3000 }));
  on("lovers", ({ id }) => {
    if (document.documentElement.dataset.vt === "on") {
      emit("vertical-affinity", affinityNoticeModel({ id, bond: true, levelUp: true, relationship: true }, { bell: true }));
      return;
    }
    gainCard({ kind: "affinity", bond: true, face: faceIconUrl(id, state, { context: "private" }), badge: "♥", top: "NEW RELATIONSHIP", chime: "up", main: displayName(id, state, { context: "private" }), sub: "恋人になった" });
  });
}

// ---------------------------------------------------------------- 背景（クロスフェード）

let bgNow = "";
let bgShown = ""; // 実際に #bg へ出した背景（読めずに見送った指定は含まない）
let bgRevision = 0;
let bgTask = Promise.resolve();
let bgAssetsReady = Promise.resolve();
let activeCurtain = null;
let weatherBg = "";
let weatherTint = "";
let weatherKey = "";
const bgReady = new Map(); // url -> { promise, image, keep }（一度読んだ絵は即座に出す）
// Retain only a bounded decoded working set. CSS/DOM own visible images separately.
const IMAGE_CACHE_ENTRIES = 128, KEPT_IMAGE_BYTES = 48 * 1024 * 1024;
// 作業台の再表示には現在・次の工程を残す。通常の画面を開いても追い出さず、
// 工程や章が増えたときには作業台の中で古い順に解放する。
// 大会の作業台（審査員4人の立ち絵・器3種・炭・会場）だけで、デコード後に約136MB（33枚）になる。
// 128MB では最初に読んだはじめの表情が手放され、開き直すたびに読み直していた（craft_readiness）。余裕を見て 160MB。
const CRAFT_IMAGE_BYTES = 160 * 1024 * 1024;
function trimImages(pin) {
  const budget = pin ? CRAFT_IMAGE_BYTES : KEPT_IMAGE_BYTES;
  let bytes = 0, count = 0;
  for (const entry of bgReady.values()) {
    if (entry.pin !== pin) continue;
    bytes += entry.bytes || 0;
    count++;
  }
  for (const [url, entry] of bgReady) {
    if (bytes <= budget && count <= IMAGE_CACHE_ENTRIES) break;
    if (!entry.done || entry.pin !== pin) continue;
    if (count > IMAGE_CACHE_ENTRIES) {
      bytes -= entry.bytes || 0;
      count--;
      bgReady.delete(url);
    } else if (entry.image && bytes > budget) {
      bytes -= entry.bytes || 0;
      entry.image = null; entry.bytes = 0;
    }
  }
}
const expiredImageWaits = new WeakMap(); // 同じ通信に対し、使い切った待ち時間を繰り返さない
const expiredUnscaledImageWaits = new WeakMap();
const setUnscaledTimeout = globalThis.setTimeout?.bind(globalThis);

/** 画像を読み込み＋デコードし終えるまで待つ（最大 ms）。成功時 true、失敗・時間切れは false。
 *  now: いま出す画面の絵。先読みより先に通し、待つ上限を過ぎても届くまでは次の先読みを始めさせない（#6012）。 */
export function imageReady(url, ms = 1500, { keep = false, pin = false, unscaled = false, now = false } = {}) {
  if (!url) return Promise.resolve(false);
  let entry = bgReady.get(url);
  if (entry) { bgReady.delete(url); bgReady.set(url, entry); }
  // 通常の場面で読んだ後に固定UIの先読みへ昇格する場合も、Image 自体を保持する。
  // すでに手放していたらここで読み直し、制作画面を開く前にデコードまで待つ。
  if (!entry || (keep && !entry.image)) {
    entry = { promise: null, image: new Image(), keep, pin };
    bgReady.set(url, entry);
    entry.promise = new Promise((resolve) => {
      const i = entry.image;
      i.onload = () => (i.decode ? i.decode().catch(() => {}) : Promise.resolve()).then(() => {
        entry.done = true;
        if (!entry.keep) entry.image = null;
        else entry.bytes = (i.naturalWidth || 0) * (i.naturalHeight || 0) * 4;
        trimImages(entry.pin);
        resolve(true);
      });
      i.onerror = () => { bgReady.delete(url); entry.image = null; resolve(false); };
      if (now) i.fetchPriority = "high";
      i.src = url;
    });
  } else {
    if (keep) entry.keep = true;
    if (pin && !entry.pin) {
      entry.pin = true;
      if (entry.done) trimImages(true);
    }
  }
  const p = entry.promise;
  if (now && !entry.done) needNow(p);
  if (ms === null) return p; // explicit retry: observe this transfer until it settles
  // 倍速で先読みの待ち時間を使い切っても、実時間で待つ指定は同じ画像の取得を待てる。
  const expiredWaits = unscaled ? expiredUnscaledImageWaits : expiredImageWaits;
  if (expiredWaits.has(p) && expiredWaits.get(p) >= ms) return Promise.resolve(false);
  const schedule = unscaled ? setUnscaledTimeout : setTimeout;
  return new Promise((resolve) => {
    const timer = schedule(() => {
      expiredWaits.set(p, Math.max(ms, expiredWaits.get(p) || 0));
      resolve(false);
    }, ms);
    // 通信は継続する。遅れて届いた画像は通常のキャッシュへ戻し、通信失敗後の再試行も妨げない。
    p.then((loaded) => { expiredWaits.delete(p); clearTimeout(timer); resolve(loaded); });
  });
}

/** URL がすでに読み込み・デコード済みでキャッシュに残っているかを同期で返す。 */
// Observe the existing transfer after a bounded wait. Do not start a second request or timer.
imageReady.pending = (url) => bgReady.get(url)?.promise || null;

imageReady.isReady = (url) => {
  if (!url) return false;
  const entry = bgReady.get(url);
  return !!entry?.done && (!entry.keep || !!entry.image);
};

// ---------------------------------------------------------------- UIの絵の先読み

// 会話枠・ボタン・看板・ハート・ゲージ・通知の生成画像とスロットの図柄・枠は CSS の背景なので、
// 画面に初めて出た瞬間に読み込みが始まり、枠や図柄が遅れて出ていた。顔アイコン（地図の看板・LIME・
// スロットのランプ・通知）も同じ（GUI20・21）。起動時に並行して読み、手放さずに置いておく。
const LOUNGE_ART = ["panel", "map-pin", "heart", "reward-clean", "gauge-frame", "gauge-fill"].map((n) => `img/ui/lounge/${n}.webp`);
const SLOT_ART = [
  ...["symbols", "symbols-premium", "symbol-cocotan", "bezel"].map((n) => `img/ui/pakki-slot/${n}.webp`),
  "img/sprites/characters/pakki/chr_pakki_excited.webp",
];
// 紙とラベンダー（既定のUI・DUI08）の板と札、全画面MENUの紙（DUI03）。会話枠は uiThemeFrame で別に読む。
const PAPER_ART = ["panel", "lavender", "menu-bg"].map((n) => `img/ui/paper/${n}.webp`);
/** 設定・ギャラリーの窓の枠。タイトルには出ないので、起動では待たずタイトルの後に読む（#6012） */
export const FRAME_ART = LOUNGE_ART.slice(0, 1);
let uiArt = null;
let uiArtDone = false;
let uiStores = null;
let uiStoresDone = false;

/** 店ロゴだけをまとめて読む（一度だけ）。初めて要るのはマップ画面なので本体とは分けてある。 */
export function warmStoreLogos() {
  if (!uiStores) {
    const urls = [...new Set(allStoreLogoUrls())];
    uiStores = Promise.all(urls.map((u) => loadingPrefetch.warm(u, async () => { await lineFree(); return prepareImage(u, { timeoutMs: 15000 }); })))
      .then(() => { uiStoresDone = true; });
  }
  return uiStores;
}

/** 店ロゴが出る画面の前に呼ぶ。読み終わっていれば null（待たない）、まだなら最大 ms 待つ Promise */
export function storeLogosReady(ms = 2000) {
  if (uiStoresDone) return null;
  return Promise.race([warmStoreLogos(), sleep(ms)]);
}

// タイトル直後は帯域を取り合わないよう、店ロゴはアイドル時に回す（遅くとも4秒で必ず始める）。
function deferStoreLogos() {
  if (uiStores) return;
  const start = () => warmStoreLogos();
  if (typeof requestIdleCallback === "function") requestIdleCallback(start, { timeout: 4000 });
  else setTimeout(start, 1500);
}

/** UIの絵・顔アイコンと選択中の会話枠を読む（店ロゴは含まない。一度だけ） */
function warmCoreArt() {
  if (!uiArt) {
    const firstTitle = portraitOnly() && CHAPTER_TITLE_ART.find(entry => entry.chapter === 1)?.square;
    const urls = [...LOUNGE_ART, ...PAPER_ART, ...SLOT_ART, firstTitle || chapterTitleArt("第一章"), ...allFaceIconUrls()];
    // Two workers instead of launching every icon/texture together. Foreground
    // imageReady calls bypass this list and share any request already in flight.
    let index = 0;
    // Preserve the old batch's 15s ceiling: serial timeouts must not multiply it.
    const deadline = Date.now() + 15000;
    const worker = async () => {
      let ok = true;
      while (index < urls.length) {
        await lineFree(deadline - Date.now());
        // 回線待ちの間にもう一方が最後の画像を取ったら、ここで終える。
        if (index >= urls.length) break;
        const remaining = deadline - Date.now();
        if (remaining <= 0) return false;
        const url = urls[index++];
        if (!await imageReady(url, remaining, { keep: true })) ok = false;
      }
      return ok;
    };
    uiArt = Promise.all([worker(), worker()]).then(results => {
      uiArtDone = results.every(Boolean);
      if (!uiArtDone) uiArt = null; // retry failed assets at the next entrance
    });
  }
  // 選ばれた会話枠も先読みする。設定変更後は新しい枠だけを追加で読む。
  return Promise.all([uiArt, imageReady(uiThemeFrame(document.documentElement.dataset.uiTheme), 15000, { keep: true })]);
}

/** UIの絵と顔アイコンをまとめて読む（一度だけ。全部そろうか、遅い回線では15秒で解決）
 *  deferStores: タイトル表示直後の呼び出しだけ true。店ロゴをアイドル時へ遅らせる。 */
export function warmUiArt({ deferStores = false } = {}) {
  const core = warmCoreArt();
  if (deferStores) {
    deferStoreLogos();
    return core;
  }
  // 前段の成否にかかわらず店ロゴを後段で読む。通常呼び出しの完了には店ロゴも含める。
  return core.then(() => warmStoreLogos(), () => warmStoreLogos());
}

/** 顔アイコンやスロットが出る画面の前に呼ぶ。読み終わっていれば null（待たない）、まだなら最大 ms 待つ Promise */
export function uiArtReady(ms = 2000) {
  if (uiArtDone) return null;
  return Promise.race([warmCoreArt(), sleep(ms)]);
}

// 余白のぼかし（#backdrop）の差し替えは共通部品 core/stage-fit.js の syncBackdrop（#3076 で共通化）。

const BIRD_ARRIVALS = {
  kannon: "bg_kannon_day",
  ch3_tokyo_park: "bg_tokyo_park_day",
  ch5_tokyo_park: "bg_tokyo_park_day",
  ch3_tokyo_shrine: "bg_tokyo_benten_day",
  ch5_tokyo_shrine: "bg_tokyo_benten_day",
};

function playOutdoorArrival(cued, url, tint) {
  if (cued?.kind !== "place" || tint === "night") return;
  const expected = BIRD_ARRIVALS[cued.opts.spotId];
  const file = String(url || "").split(/[?#]/)[0].split("/").pop();
  if (expected && (file === `${expected}.png` || file === `${expected}.webp`) && weatherOf() === "sun") SE.outdoorBirds?.();
}

/**
 * 背景を差し替える。新しい絵が読み込めてからクロスフェードする（読み込み中に黒や前の絵のまま
 * 新しい場面が始まって見えるのを防ぐ）。戻り値は画像の用意と幕が開き終わるまで待つ。
 * assetsReady は画像の取得・デコードだけを待つ。読み込み表示と操作解禁の条件を混同しない。
 */
export function setBg(url, {
  instant = false, tint = null, fast = false, brief = false, ready = [], homeRigs = true, mapBackdrop = false, unscaledBgWait = false, common = false,
} = {}) {
  const host = layers.bg;
  const art = { homeRigs };
  const sceneImages = sceneArtUrls(url, art);
  const isShown = () => !!url && bgShown === key;
  const key = `${url}|${tint || ""}|${sceneImages.join("|")}${common ? "|common" : ""}`;
  const sceneArrival = takeSceneArrival(); // consume even on redraw; never carry an entry into a later scene
  if (key === bgNow) {
    refreshWeather();
    const assetsReady = Promise.all([bgAssetsReady, ...ready.map((u) => imageReady(u, 15000))]);
    const same = Promise.all([bgTask, assetsReady]);
    return Object.assign(same, { isShown, assetsReady, covered: activeCurtain?.covered || Promise.resolve() });
  }
  const coveredElsewhere = layers.wipe?.classList.contains("black") || layers.wipe?.classList.contains("cover") || isCovering();
  const curtain = !instant && bgNow && !coveredElsewhere ? createSceneCurtain(layers.fx, { fast: brief || document.body.classList.contains("vn-skip"), sceneArrival }) : null;
  if (curtain) activeCurtain = curtain;
  bgNow = key;
  const revision = ++bgRevision;
  const assetTimeout = mapBackdrop ? 1800 : 15000;
  bgAssetsReady = Promise.all([
    ...sceneImages.map((u) => imageReady(u, assetTimeout, { unscaled: unscaledBgWait, now: true })),
    ...ready.map((u) => imageReady(u, assetTimeout, { now: true })),
  ]);
  bgTask = Promise.all([curtain?.covered, bgAssetsReady]).then(([, loaded]) => {
    if (bgRevision !== revision) return; // 待っている間に別の背景が指定された
    // 背景の絵そのもの（先頭）が読めなかった（通信失敗・時間切れ）ときは、前の背景を残さず共通の暗色に戻す
    // （紫タイル廃止・B案。#3203 の「前の背景を残す」は置き換え）。前の絵を残すと、場面と合わない絵やタイトル専用の
    // 絵が思わぬ所へ写り続ける。同じ背景をもう一度指定したら読み直すよう、記録は空に戻す。
    // Pins must never be drawn over a shop. Give a missing map its own neutral background;
    // the mounted map owns late recovery.
    const missingMap = mapBackdrop && (!url || !loaded[0]);
    const failed = !mapBackdrop && !!url && loaded[0] === false;
    const shownUrl = missingMap || failed ? null : url;
    const next = el("div.bg-img");
    bgShown = missingMap || failed ? "" : key;
    if (missingMap || failed) bgNow = ""; // a later retry must not coalesce with this placeholder
    renderSceneArt(next, shownUrl, art);
    if (missingMap) { next.classList.add("map-fallback"); next.style.removeProperty?.("background-image"); }
    else if (failed || (common && !url)) { next.classList.add("common"); next.style.removeProperty?.("background-image"); }
    else if (!url) next.classList.add("black");
    if (fast) next.classList.add("fast");
    if (tint) next.dataset.tint = tint;
    host.append(next);
    // 時間帯の色（css/look-neo.css の #bg[data-tone] ~ #vn）。いま出した絵の名前と色調から決める
    const tone = sceneTone(next.dataset.sceneBg, tint);
    if (tone) host.dataset.tone = tone; else delete host.dataset.tone;
    syncBackdrop(shownUrl, tint, instant);
    // 場面はここで確定する。絵が読めなかったときも、入店の合図は落とさない（進行は止めない）。
    curtain?.commitArrival?.(url);
    if (!curtain) sceneArrival.commitArrival(url);
    playOutdoorArrival(sceneArrival.cued, shownUrl, tint);
    weatherBg = shownUrl || "";
    weatherTint = tint || "";
    refreshWeather();
    const olds = [...host.children].slice(0, -1);
    if (curtain?.dissolve) {
      // 煙のにじみ（TMG44）: 次の背景を前の背景の下にすぐ置き、前の背景は curtain.release() で煙の形にほどく
      next.style.transition = "none";
      next.classList.add("show");
      host.insertBefore(next, olds[0] || null);
      // 前の切り替えでほどけている途中の絵は、その幕に任せる（その下にある今の背景から次の背景へほどく）
      curtain.dissolve(olds.filter((o) => !o.dataset.dissolving));
      return;
    }
    if (instant || curtain || coveredElsewhere) {
      next.classList.add("show");
      olds.forEach((o) => o.remove());
      return;
    }
    requestAnimationFrame(() => next.classList.add("show"));
    setTimeout(() => olds.forEach((o) => o.remove()), fast ? 260 : 700);
  }).finally(async () => {
    if (curtain) {
      try { await curtain.release(); }
      finally { if (activeCurtain === curtain) activeCurtain = null; }
    }
  });
  return Object.assign(bgTask, { isShown, assetsReady: bgAssetsReady, covered: curtain?.covered || Promise.resolve() });
}

/**
 * 章の場面を替える（#2688 F2）。第1章の会話の背景替えと同じ標準の幕（一筆）で覆い、覆ったところで前の画面を片付けて開く。
 * 地図・メニューへ戻るときは map: true で短い幕。幕の要らない所（同じ部屋の昼夜差分・別の演出が覆っている間）は setBg(..., { instant: true })。
 * 選択肢を選んで会話へ入る所は、覆うまで古いカードを残さない（押せる・同じ画面と誤認される）。先に showScreen("none") してから setBg で替える。
 */
export function enterScene(url, { map = false, clear = true, ...opts } = {}) {
  const task = setBg(url, { brief: map, ...opts });
  if (!clear) return task;
  const transition = task.covered.then(() => {
    showScreen("none", null);
    return task;
  });
  return Object.assign(transition, { assetsReady: task.assetsReady });
}

// 会話の開始・終了では音量だけを切り替える。天気の再判定や描画は不要。
export function syncRainSound() {
  // 家シーシャは夜の行動場所が背景に残ったまま、縦の専用画面で窓辺の部屋を描く。
  if (layers.modal?.lastElementChild?.verticalSheet?.home) {
    const rain = !document.hidden && weatherOf() === "rain";
    setRainAmbience(rain ? "indoor" : null, "home");
    return;
  }
  const weather = layers.weather?.dataset;
  const quiet = document.body.classList.contains("in-vn") || document.body.dataset.screen === "bench";
  setRainAmbience(weather?.mode, weather?.place, quiet);
}

/** 背景だけに雨を重ねる。窓は原画上のガラスに限定する。 */
export function refreshWeather() {
  if (!layers.weather) return;
  // シーシャ屋の店内には、うっすら煙を漂わせる（KMR21）。背景・画面が替わるたびに、雨と同じ所で合わせる
  syncShopHaze(weatherBg, document.body.dataset.screen, weatherTint);
  const scene = document.hidden ? null : rainScene(weatherBg, document.body.dataset.screen);
  const sky = scene ? weatherSkyTone(weatherBg, weatherTint) : "none";
  const profile = rainProfile(weatherBg, scene);
  // 画面を出し入れするたびに呼ばれる。body の属性は、値が変わった時だけ書く（#3500 B-6）。
  setData(document.body, "weather", scene?.mode || "none");
  setData(document.body, "weatherSky", sky);
  const key = scene ? JSON.stringify({ scene, sky, ...profile }) : "";
  if (key !== weatherKey) {
    weatherKey = key;
    renderWeatherLayer(layers.weather, scene, { sky, ...profile, el });
  }
  syncRainSound();
}

// ---------------------------------------------------------------- 画面

/** 画面を差し替える。name は CSS の data-screen（見た目の切替）とテスト用 */
let screenRevision = 0;
export function showScreen(name, node, { ready = null } = {}) {
  const host = layers.screen;
  SE.prepareScreen?.(name);
  const revision = ++screenRevision;
  const commit = () => {
    if (revision !== screenRevision) return;
    host.dataset.screen = name;
    host.replaceChildren(node || el("div"));
    document.body.dataset.screen = name;
    refreshWeather();
    if (name === "title") flushBackupGuide();
  };
  // CSS の失敗は呼び手の準備ゲートが扱う。待ちがある画面だけ、揃ってから差し替える。
  const show = ready ? () => ready.then(commit, () => {}) : commit;
  if (activeCurtain && name !== "none") {
    // 覆ったところで古い地図を片付け、開いている戸口には背景だけを見せる。
    // 後から別の画面が指定されたときは、古い予約で消したり差し替えたりしない。
    activeCurtain.covered.then(() => { if (revision === screenRevision) host.replaceChildren(); });
    bgTask.then(show);
  } else show();
  return node;
}

/** 選択が済んだ画面を操作不能にする（次の画面が出るまでの間に古いボタンを押せないように） */
export function retire(node) {
  node?.classList.add("done");
}

/** 今出ている画面を「済み」にする（次の会話・画面で片付く） */
export function retireScreen() {
  layers.screen.querySelectorAll(":scope > :not(.done)").forEach((n) => n.classList.add("done"));
}

/** 選択が済んだ（retire した）画面を片付ける。会話が始まるときに呼ぶ＝前の画面が会話の後ろに残らない */
export function dropRetired() {
  layers.screen.querySelectorAll(":scope > .done").forEach((n) => n.remove());
}

export function clearScreen() {
  showScreen("none", null);
}

// ---------------------------------------------------------------- 煙ワイプ（遷移の共通部品・master_spec #20）

const TITLE_BGM_FADE_SEC = 0.3;

/** 復帰の再読み込みで音声要素が消える前に、再生中の曲を短くフェードする。 */
export async function fadeRecoveryBgm() {
  stopBgm(0.15);
  // 最後の音量更新にも1フレーム分の余裕を持たせる。
  await sleep(180);
}

/**
 * 画面を煙で覆い、覆った瞬間に mid() を実行してから晴らす（大会の会場入り・タイトルから始める時）。
 * 作り直し（TMG60）: ぼかした丸の重なりをやめ、場面の切り替えと同じ煙のにじみ（smokeCurtain の型）を濃く長くした。
 * 煙が床から昇って画面を覆い（約0.7秒）、覆っている間に mid()、そのあとゆっくり上へほどける（約1.2秒）。
 * 覆っている間は #wipe に cover を付ける（覆いの有無を見る処理のため）。
 */
export async function smokeWipe(mid, { color = "light", titleEntry = false } = {}) {
  const w = layers.wipe;
  w.dataset.color = color;
  w.classList.remove("clear");
  w.classList.add("cover", "smoke");
  if (titleEntry) {
    w.classList.add("resume");
    stopBgm(TITLE_BGM_FADE_SEC);
  }
  const coverMs = titleEntry ? 180 : 700;
  const revealMs = titleEntry ? 300 : 1200;
  const veil = el("div.wipe-smoke");
  const haze = el("div.wipe-haze", { style: { backgroundImage: `url("${smokeArt().haze}")` } });
  w.append(veil, haze);
  // smokeCurtain と同じ軌道。煙の高さは親の半分なので、親の102%の移動は煙自身の204%。
  const rise = (ms) => haze.animate([
    { transform: "translateY(0%)", opacity: 0 },
    { transform: "translateY(-204%)", opacity: 0.6, offset: 0.5 },
    { transform: "translateY(-400%)", opacity: 0 },
  ], { duration: ms, easing: "cubic-bezier(.45,0,.55,1)" });
  SE.whoosh();
  try {
    // 1. 床から煙が昇って覆う（上下を返して、逆向きのにじみを下から上へ）
    veil.style.transform = "scaleY(-1)";
    rise(coverMs);
    await smokeIn(veil, coverMs);
    if (mid) await mid();
    await nextFrame(); await nextFrame();
    // 2. ゆっくり上へほどけて晴れる
    veil.getAnimations().forEach((a) => a.cancel());
    veil.style.transform = "";
    rise(revealMs);
    await smokeOut(veil, revealMs);
  } finally {
    veil.remove();
    haze.remove();
    w.classList.remove("cover", "clear", "smoke", "resume");
  }
}

/** タイトルの NEW GAME 専用。縦画面の表層も覆えるよう body に置き、短く暗転してから開く。 */
export async function titleStartFade(mid) {
  stopBgm(TITLE_BGM_FADE_SEC);
  if (reducedMotion()) { await mid?.(); return; }
  const veil = el("div.title-start-fade", { "aria-hidden": "true" });
  document.body.append(veil);
  try {
    await veil.animate([{ opacity: 0 }, { opacity: 1 }],
      { duration: 200, easing: "cubic-bezier(.55,0,.85,.35)", fill: "forwards" }).finished.catch(() => {});
    await mid?.(); // 暗転の頂点で呼ばれる処理（章の読み込みなど）を待ち、幕が開く前に済ませる。本編の会話完了は待たない（#4804）
    await nextFrame(); await nextFrame();
    await veil.animate([{ opacity: 1 }, { opacity: 0 }],
      { duration: 220, easing: "cubic-bezier(.16,1,.3,1)", fill: "forwards" }).finished.catch(() => {});
  } finally {
    veil.remove();
  }
}

export async function fadeBlack(mid, ms = 500) {
  const w = layers.wipe;
  w.dataset.color = "black";
  w.classList.add("black");
  await sleep(ms);
  if (mid) await mid();
  w.classList.remove("black");
  await sleep(ms);
}

// ---------------------------------------------------------------- トースト／通知

export function toast(text, { ms = 2600, kind = "", se = "", receipt = null, detail = "" } = {}) {
  if (se) SE[se]?.(); // 通知と一緒に鳴らす効果音（「お金が足りない」のブザーなど）
  const effect = { "charm-bonus": ["魅", "魅力"], "insight-hint": ["察", "洞察"] }[kind];
  const t = el(`div.toast${kind ? "." + kind : ""}`);
  if (detail) {
    t.classList.add("toast-summary");
    t.append(el("strong", { text }), el("small", { text: detail }));
  } else if (effect) {
    t.append(el("span.toast-badge", { text: effect[0], "aria-label": `${effect[1]}の効果` }), el("span", { text }));
  } else {
    t.textContent = text;
  }
  // 縦画面の入手札。絵は実際に表示する時にのみ作る。
  if (receipt) t.receipt = receipt;
  layers.toasts.append(t);
  requestAnimationFrame(() => t.classList.add("show"));
  setTimeout(() => { t.classList.remove("show"); setTimeout(() => t.remove(), 400); }, ms);
}

/** ギャラリーの画像取得や自動操作で使う短い通知。 */
export function loadingNotice(label = "読み込んでいます…", { test = "module-loading" } = {}) {
  if (portraitOnly()) {
    let cover;
    return {
      onShow() { cover ??= openPortraitCover({ kind: "loading", label, map: test === "map-loading" }); },
      onHide() { cover?.close(); cover = null; },
    };
  }
  const notice = el("div.vn-loading", { role: "status", "aria-live": "polite", text: label, dataset: { test } });
  return { onShow: () => { layers.fx.append(notice); }, onHide: () => { notice.remove(); } };
}

// 章のコード／CSSが応答せず、失敗通知さえ来ない時の復帰用。遅い回線でも依存ファイルが
// 届いている間は待つ。対象は取得だけ。ロード画面を読む時間や本編の処理は計らない。
async function waitForChapterAssets(task) {
  let timer, observer;
  const stalled = new Promise((_, reject) => {
    const arm = () => {
      clearTimeout(timer);
      timer = setTimeout(() => reject(new Error("章の読み込みが30秒間進みませんでした")), 30000);
    };
    arm();
    try {
      observer = new PerformanceObserver(list => {
        if (list.getEntries().some(entry => /\.(?:js|css)(?:[?#]|$)/.test(entry.name))) arm();
      });
      observer.observe({ type: "resource" });
    } catch { /* リソースの監視が使えない場合もタイマーは残す */ }
  });
  try { return await Promise.race([task, stalled]); }
  finally { observer?.disconnect(); clearTimeout(timer); }
}

// 省データ時は第1章を先読みしない。NEW GAME の暗転や再読込時の起動画面より手前に出す。
export function withFirstChapterLoading(task) {
  const ready = needNow(waitForChapterAssets(task));
  const label = "本編を読み込んでいます…";
  if (!document.querySelector(".title-start-fade, #boot:not(.done)")) return withSceneLoading(ready, label);
  const notice = el("div.vn-loading", { role: "status", text: label, dataset: { test: "chapter-loading" },
    style: { position: "fixed", zIndex: "1001", whiteSpace: "nowrap", fontSize: "16px" } });
  return withLoadingNotice(ready, { onShow: () => document.body.append(notice), onHide: () => notice.remove() });
}

/**
 * 章の始め・セーブからの再開（決まった場面）。プレイヤーの既定では、待ちがなくてもフレーバー解説のロード画面を出す
 * （2026-11-12 オーナー「決まった場面は毎回出す」）。load の結果（章のモジュールなど）を返し、失敗はそのまま投げる。
 * 自動操作のブラウザでは従来どおり、0.5秒を超えたときだけ小さな表示を出す。
 */
export function withChapterLoading(load, label) {
  const prepare = () => needNow(waitForChapterAssets(load()));
  if (!comicLoadingRequired()) return withSceneLoading(prepare(), label);
  return withLoading(prepare, { label, fixed: true, flavors: LOADING_FLAVORS });
}

/**
 * 実際の素材待ち（会話中の場面準備など）に出す小さい通知だけを使う。解説つきのロード画面は
 * ゲーム開始時と決まった場面（起動・章の始め・セーブからの再開）だけに出し、会話中の短い
 * 待ちには入れない（2026-12-05 オーナー仕様訂正、#4821）。読書記録も付けない。
 */
export function withSceneLoading(task, label, { signal, test, notice = true, delayMs } = {}) {
  if (!notice) return task;
  const fallback = loadingNotice(label, { test });
  const hide = () => {
    fallback.onHide();
    signal?.removeEventListener("abort", hide);
  };
  return withLoadingNotice(task, {
    delayMs,
    onShow() {
      if (signal?.aborted) return;
      fallback.onShow();
      signal?.addEventListener("abort", hide, { once: true });
    },
    onHide: hide,
  });
}

/** VN開始前などの画像待ちにだけ添える通知。play()自体は包まない。 */
export function withScenePreparation(task) {
  if (!task.assetsReady) return withSceneLoading(task, "場面を準備しています…");
  const loaded = withSceneLoading(task.assetsReady, "場面を準備しています…");
  return Promise.all([task, loaded]).then(([result]) => result);
}

// ステ上昇などのバナー（右上から順に積む・同時に出すのは数枚まで）
const STAT_BADGE = { technique: "技", sense: "感", guts: "根", charm: "魅", insight: "察" };
const AFF_PTS = AFFINITY_RANK_PTS; // stats.js の AFFINITY_RANK_PTS と同じ段階
/** 好感度ポイント → 5つのハートそれぞれの塗り率（%） */
function heartState(pts = 0, round = true) {
  return AFF_PTS.slice(1).map((end, i) => {
    const start = AFF_PTS[i];
    const fill = Math.max(0, Math.min(100, (pts - start) * 100 / (end - start)));
    return round ? Math.round(fill) : fill;
  });
}

/** 縦画面に渡す表示データ。絆は固定のハートと今回の加算量だけを使う。 */
export function affinityNoticeModel({ id, level, levelUp, prevPts, pts, bond, relationship }, view = {}) {
  const context = bond ? "private" : null;
  const full = Array(5).fill(100);
  const name = displayName(id, state, { context });
  return {
    id, kind: relationship ? "relationship" : bond ? "bond" : "affinity",
    name,
    face: name === "？？？" ? null : faceIconUrl(id, state, { context }),
    level: bond ? 5 : level,
    levelUp, bell: !!view.bell, delta: bond ? view.delta : undefined,
    hearts: bond ? { from: full, to: full }
      : { from: heartState(view.from ?? prevPts, false), to: heartState(view.to ?? pts, false) },
  };
}

const bannerQueue = [];
let bannerBusy = 0;
/** 汎用の短い通知（見出し＋補足） */
export function banner(title, sub = null) {
  gainCard({ kind: "info", badge: "!", top: "NOTICE", main: title, sub });
}
/**
 * 報酬カード。kind: stat | affinity | info
 * @param o.badge 丸バッジの一字 / o.face 顔ドット絵（あればバッジの代わり）/ o.hearts {from:[%×5], to:[%×5]}
 * @param o.mastery 熟練度通知の {level, total, packageArt: () => HTMLElement}
 * @param o.source "slot" の場合だけ当たりの枠の光と専用音。通知位置・報酬の適用は変えない。
 */
export function gainCard(o) {
  const statEvolution = o.kind === "stat" && typeof o.evolution === "string" && o.evolution;
  bannerQueue.push({ ...o,
    ...(statEvolution ? { main: `${o.main} ${statEvolution}`, evolution: true } : {}),
    ...(o.kind === "stat" ? { progress: o.progress || nextStepProgress(o.stat) } : {}),
    owner: state });
  pumpBanners();
}

/** 同じ生成ハートを報酬通知と交友一覧で使う。中身の進み具合だけをDOMで変える。 */
export function heartRow(values, { className = "gc-hearts", label = "好感度", bond = false } = {}) {
  return el(`span.${className}${bond ? ".bond" : ""}`, { role: "img", "aria-label": label },
    values.map((fill) => el("i.ui-heart", { "aria-hidden": "true", style: { "--fill": `${fill}%` } })));
}

/**
 * 絵の印（o.icon。心得の盤のアイコン・火種など。SBD125②）: 顔の印と同じ暗い丸に絵を載せる。
 * 絵が読めるまで・読めない時は、字の印（o.badge）のまま見える。
 */
function artBadge(src, text) {
  const badge = el("div.gc-badge.face.art", [el("span", { text: text || "+" })]);
  const img = el("img", { src, alt: "", draggable: "false" });
  img.addEventListener("load", () => badge.classList.add("has-img"));
  img.addEventListener("error", () => img.remove());
  badge.append(img);
  return badge;
}

export function statBadge(key, className = "gc-badge") {
  return el(`div.${className}`, { text: STAT_BADGE[key], "aria-hidden": "true" });
}

function masterySteps({ level, total }) {
  const capped = level === total;
  return el("span.gc-mastery", { role: "img", "aria-label": `熟練度 ${level} / ${total}${capped ? "（最大）" : ""}` }, [
    el("span.gc-mastery-stars", { "aria-hidden": "true" }, Array.from({ length: total }, (_, i) =>
      el(i < level ? "span.filled" : "span", { text: i < level ? "★" : "☆" }))),
    capped ? el("span.gc-mastery-label", { "aria-hidden": "true", text: "MAX" }) : null,
  ]);
}

let lastAffinityChime = -Infinity;
function pumpBanners() {
  while (bannerBusy < 3 && bannerQueue.length) {
    const o = bannerQueue.shift();
    if (o.owner !== state) continue;
    bannerBusy++;
    const hearts = o.hearts ? heartRow(o.hearts.from, { bond: !!o.bond, label: o.bond ? "恋人（♥5）" : "好感度" }) : null;
    const heading = o.top || (o.kind === "stat" ? "STATUS UP" : "");
    const b = el(`div.gain-card.${o.kind}${o.bond ? ".bond" : ""}${o.stat ? `.st-${o.stat}` : ""}${o.evolution ? ".evolved" : ""}${o.source === "slot" ? ".slot-bonus" : ""}${o.mastery ? ".mastery" : ""}`, [
      o.mastery ? o.mastery.packageArt() : o.face ? el("img.gc-badge.face", { src: o.face, alt: "" }) : o.stat ? statBadge(o.stat) : o.icon ? artBadge(o.icon, o.badge) : el("div.gc-badge", { text: o.badge || "+" }),
      el("div.gc-meta", [
        heading ? el("span.gc-top", { text: heading, "aria-hidden": o.top ? "false" : "true" }) : null,
        el("div.gc-title", [el("span.gc-main", { text: o.main }),
          o.kind === "stat" && o.points > 0 ? el("span.gc-earned", { text: "今回" }) : null,
          o.points > 0 ? el("span.gc-points", { "aria-label": o.kind === "stat" ? `今回の増加 +${o.points}P` : null }, o.kind === "stat" ? [
            el("span.gc-count", { text: `+${o.points}` }), el("small.gc-unit", { text: "P" }),
          ] : [el("span", { text: `+${o.points}P` })]) : null]),
        typeof o.evolution === "string" && o.evolution ? el("strong.gc-evolution", { text: o.evolution }) : null,
        o.kind !== "stat" && o.sub ? el("span.gc-sub", { text: o.sub }) : null,
        o.fx && o.kind !== "stat" ? el("span.gc-fx", { text: o.fx }) : null,
        hearts,
        o.mastery ? masterySteps(o.mastery) : null,
      ]),
      o.kind === "stat" && o.progress ? el(`div.gc-next${o.progress.capped ? ".capped" : ""}`, { title: `${o.progress.label}${o.fx ? `。${o.fx}` : ""}` }, [
        el("span", { text: o.progress.label }), el("i", [el("b", { style: { width: `${o.progress.fill}%` } })]),
      ]) : null,
    ]);
    layers.banners.append(b);
    const owner = state;
    if (o.kind === "stat" && o.points > 0) setTimeout(() => {
      if (b.isConnected && owner === state) flyStatGain(b, o);
    }, 650);
    if (o.kind === "stat") {
      if (o.source === "slot") SE.slotBonus();
      else SE.select();
    }
    // 好感度・恋人の絆: ハートが動くのに合わせてベル。段階が上がった時と恋人になった時は2回（SE.affinityUp）。
    // 何枚か同時に出る時は1回だけ（0.3秒あける）。
    else if (o.kind === "affinity" && o.chime !== "silent" && performance.now() - lastAffinityChime > 300) {
      lastAffinityChime = performance.now();
      (o.chime === "up" ? SE.affinityUp : SE.affinity)();
    }
    requestAnimationFrame(() => {
      b.classList.add("show");
      // 1拍おいてから今の値へ → ハートの中身が「ぐいーん」と伸びる
      if (hearts) setTimeout(() => hearts.querySelectorAll("i").forEach((h, i) => h.style.setProperty("--fill", `${o.hearts.to[i]}%`)), 260);
    });
    const seenKey = gainSeenKey(o);
    const hold = bannerHold(o, !!(seenKey && owner.flags?.[seenKey]) && !!config.shortSeen);
    setTimeout(() => {
      // 見せ終えた通知だけ既読にする。途中のSAVE/LOADや画面除去で未完の通知を短縮しない。
      if (seenKey && owner === state && b.isConnected && owner.flags) owner.flags[seenKey] = true;
      b.classList.remove("show");
      b.classList.add("out");
      setTimeout(() => { b.remove(); bannerBusy--; pumpBanners(); }, 420);
    }, hold);
  }
}

/** 通知の光を、ステータスの入口（HUD の MENU）へ運ぶ。拡縮後もステージ座標で計算する。 */
// 五角形のステータスボタンは廃止し、ステータスは全画面MENUのタブへ移した（DUI05・#2097）。
function flyStatGain(card, { stat, points }) {
  const menu = document.querySelector("#hud .hud-menu");
  const hud = menu?.closest("#hud");
  if (!STAT_KEYS.includes(stat) || !hud || Number(getComputedStyle(hud).opacity) < 0.1) return;
  const stage = document.querySelector("#stage").getBoundingClientRect();
  const target = menu.getBoundingClientRect();
  const source = card.querySelector(".gc-badge").getBoundingClientRect();
  if (!stage.width || !target.width) return;
  const scaleX = stage.width / 1280, scaleY = stage.height / 720;
  const from = [(source.x + source.width / 2 - stage.x) / scaleX, (source.y + source.height / 2 - stage.y) / scaleY];
  const to = [(target.x + target.width / 2 - stage.x) / scaleX, (target.y + target.height / 2 - stage.y) / scaleY];
  const color = getComputedStyle(card).getPropertyValue("--gc").trim();
  const pulse = () => {
    if (!menu.isConnected) return;
    const dot = el("i.hud-gain", { "aria-hidden": "true", style: { "--gain-color": color } });
    menu.append(dot);
    dot.animate([{ opacity: 1, transform: "scale(.6)" }, { opacity: 0, transform: "scale(1.8)" }], { duration: 650 }).finished.finally(() => dot.remove());
    menu.animate([{ filter: "brightness(1)" }, { filter: `brightness(1.25) drop-shadow(0 0 6px ${color})`, offset: 0.3 }, { filter: "brightness(1)" }], { duration: 650 });
  };
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) { pulse(); return; }
  const control = [(from[0] + to[0]) / 2 + 46, Math.max(8, Math.min(from[1], to[1]) - 28)];
  const count = 2 + Math.min(points, 4);
  for (let i = 0; i < count; i++) {
    const spark = el("i.stat-flight", { "aria-hidden": "true", dataset: { stat }, style: { "--gain-color": color } });
    layers.fx.append(spark);
    const frames = Array.from({ length: 9 }, (_, step) => {
      const t = step / 8, u = 1 - t;
      const x = u * u * from[0] + 2 * u * t * control[0] + t * t * to[0];
      const y = u * u * from[1] + 2 * u * t * control[1] + t * t * to[1];
      return { transform: `translate(${x}px, ${y}px) scale(${1 - i * 0.1})`, opacity: step === 0 || step === 8 ? 0 : 1 };
    });
    const animation = spark.animate(frames, { duration: 650, delay: i * 65, easing: "ease-in-out", fill: "both" });
    animation.finished.then(() => { if (i === count - 1) pulse(); }).finally(() => spark.remove());
  }
}
/** バナーが全部はけるまで待つ（暗転の前などに呼ぶ） */
export async function bannersIdle() {
  await sleep(750); // 合算窓（stats の MERGE_MS）ぶんは待つ
  while (bannerBusy || bannerQueue.length) await sleep(120);
}

// ---------------------------------------------------------------- モーダル

/**
 * 閉じた画面の出口（MENU の閉じ・#2688 A13）。閉じる箱と同じ位置・形・紙の色の面だけを短く残して薄れさせる。
 * 文字・ボタン・クラス名は写さないので、次の画面・入力・テストの判定は本物だけを見る。
 * 箱がまだ見えている間（#modal を空にする前）に呼ぶ。面は #modal の一つ下に置き、続けて開いた画面より前へ出ない。
 * origin: 縮む起点（#modal 内の座標）。box: 面にする箱のセレクタ（省略時は一番大きく塗られた箱）。
 * 動きを減らす設定では何も出さずに閉じる。
 */
export function ghostOut(nodes, frames, ms = 180, { origin = null, box: pick = null } = {}) {
  const frame = layers.modal, host = frame?.parentElement;
  if (!host || !frame.offsetWidth || reducedMotion() || !nodes.length) return;
  const f = frame.getBoundingClientRect(), k = f.width / frame.offsetWidth;
  if (!k) return;
  const shapes = [];
  for (const node of nodes) {
    const box = !(node instanceof Element) ? null : pick ? (node.matches(pick) ? node : node.querySelector(pick)) : paintedBox(node);
    const r = box?.getBoundingClientRect();
    if (!r?.width || !r.height) continue;
    const cs = getComputedStyle(box), left = (r.left - f.left) / k, top = (r.top - f.top) / k;
    const shape = el("div.modal-ghost-box");
    Object.assign(shape.style, {
      left: `${left}px`, top: `${top}px`, width: `${r.width / k}px`, height: `${r.height / k}px`,
      backgroundColor: cs.backgroundColor, backgroundImage: cs.backgroundImage, backgroundSize: cs.backgroundSize,
      backgroundPosition: cs.backgroundPosition, backgroundRepeat: cs.backgroundRepeat,
      borderStyle: cs.borderStyle, borderWidth: cs.borderWidth, borderColor: cs.borderColor, borderRadius: cs.borderRadius,
      borderImageSource: cs.borderImageSource, borderImageSlice: cs.borderImageSlice, borderImageWidth: cs.borderImageWidth,
      borderImageOutset: cs.borderImageOutset, borderImageRepeat: cs.borderImageRepeat,
      boxShadow: cs.boxShadow, transformOrigin: origin ? `${origin.x - left}px ${origin.y - top}px` : "50% 50%",
    });
    shapes.push(shape);
  }
  if (!shapes.length) return;
  const ghost = el("div.modal-ghost", { "aria-hidden": "true" }, shapes);
  ghost.inert = true;
  host.append(ghost);
  Promise.all(shapes.map((shape) => shape.animate(frames, { duration: ms, easing: "cubic-bezier(.2,.7,.3,1)", fill: "forwards" }).finished))
    .catch(() => {}).finally(() => ghost.remove());
}

/** 見た目の紙・枠を持つ箱（自分が塗られていなければ、中で一番大きく塗られた箱） */
function paintedBox(node) {
  const painted = (n) => {
    const cs = getComputedStyle(n);
    return cs.backgroundImage !== "none" || cs.borderImageSource !== "none" || !/^(transparent|rgba\(0, 0, 0, 0\))$/.test(cs.backgroundColor);
  };
  if (painted(node)) return node;
  let best = null, area = 0;
  for (const n of [...node.querySelectorAll("*")].slice(0, 60)) {
    const r = n.getBoundingClientRect(), a = r.width * r.height;
    if (a > area && painted(n)) { best = n; area = a; }
  }
  return best;
}

/** 選択肢つきのモーダル。options: [{label, sub?, value, primary, test}] */
// ブラウザの文節の判定が「上｜書き」の間で折ることがある（「このデータで上／書きされます」。TXW07）。
// 確認の文を表示する時だけ、語の中に改行しない印（U+2060）を入れる。渡された文字列そのものは変えない。
const KEEP_WORDS = ["上書き"];
const keepWords = (html) => KEEP_WORDS.reduce((s, word) => s.replaceAll(word, [...word].join("\u2060")), html);

/** 小窓の先頭と末尾で Tab を折り返す。途中の入力欄はブラウザの標準順序で移動する。 */
export function trapModalTab(event, box) {
  const nodes = [...box.querySelectorAll("button, a[href], input, select, textarea, [tabindex], [contenteditable=true]")]
    .filter(node => node.tabIndex >= 0 && !node.matches(":disabled") && !node.closest("[inert]")
      && node.getClientRects().length && getComputedStyle(node).visibility === "visible");
  const first = nodes[0], last = nodes.at(-1);
  const active = document.activeElement;
  if (!nodes.includes(active) || active === (event.shiftKey ? first : last)) {
    event.preventDefault();
    (event.shiftKey ? last : first)?.focus();
  }
}

/** 本文の文字列に、選択肢の画面へ縮めない部品（読み物・入力欄・絵）があるか。絵を読み込まないよう template で調べる。 */
function richBody(html) {
  if (!html.includes("<")) return false;
  const probe = document.createElement("template");
  probe.innerHTML = html;
  return !!probe.content.querySelector(RICH_DIALOG_BODY);
}

/**
 * body: 本文（文字・要素、または要素を作る関数。関数は横の部品を作る時だけ呼ぶ）。
 * verticalSheet: 縦だけの時にシートで出す小窓の中身（設定の行、または規則の紙などの中身の木・core/sheet-tree.js）。
 * 渡すと横の部品（題・本文・ボタン）を作らず、中身と選択肢を箱の verticalSheet に持たせて、
 * 縦のシート（looks/vertical/sheet-mirror.js）が直接描く（#5702）。
 * verticalLead: 縦の選択肢に渡す本文の文字、または強調・改行を含む本文を組む関数。縦だけの間は横の部品を作らない。
 */
export function modal({ title = "", body = "", renderDetails, verticalCard = null, verticalSheet = null, verticalLead = null, options = [{ label: "OK", value: true, primary: true }], className = "", signal, confirmSe = "select" }) {
  if (signal?.aborted) return Promise.resolve(null);
  return new Promise((resolve) => {
    const previousFocus = document.activeElement;
    let settled = false;
    // 縦だけが描く間、文と選択肢だけの小窓（改行・太字の入った文や、名前つきの小窓も）は本編の部品を作らず、
    // 問いと返事の札を縦の選択肢の画面（looks/vertical/menu.js）へ直接渡す。通常は本文の文字だけを写す（#5702）。
    const plain = typeof body === "string" && !richBody(body);
    const renderLead = typeof verticalLead === "function" ? verticalLead : null;
    const direct = portraitOnly() && !verticalSheet && (plain || renderLead || typeof verticalLead === "string")
      && options.length > 0 && options.length <= 6;
    const sheet = portraitOnly() && verticalSheet ? verticalSheet : null;
    const confirm = o => {
      if (o.disabled || settled || signal?.aborted || !box.isConnected) return;
      const cue = o.confirmSe ?? confirmSe;
      if (cue) SE[cue]?.();
      // 再読み込みで決定音が切れる選択肢だけ、鳴り終わるまで二重入力を防いで待つ。
      if (o.confirmSeMs > 0) {
        settled = true;
        setTimeout(() => { if (!signal?.aborted) close(o.value); }, o.confirmSeMs);
      } else close(o.value);
    };
    const backdrop = el("div.modal-backdrop");
    const box = el(`div.modal-box${className ? "." + className : ""}`, {
      role: "dialog", "aria-modal": "true", ...(title ? { "aria-label": title } : {}),
    }, direct || sheet ? [] : [
      title ? el("h3", { text: title }) : null,
      renderDetails?.(),
      typeof body === "string" ? el("div.modal-body", { html: keepWords(body) }) : el("div.modal-body", [typeof body === "function" ? body() : body]),
      el("div.modal-actions", options.map((o) =>
        el(`button.btn${o.primary ? ".primary" : ""}`, {
          text: o.sub ? null : o.badge ? [o.label, o.badge].join("　") : o.label,
          ...(o.disabled ? { disabled: true } : {}),
          dataset: { test: o.test || "", ...(o.verticalIcon ? { verticalIcon: o.verticalIcon } : {}) },
          onclick: () => confirm(o),
        }, o.sub ? [el("b", { text: o.label }), el("small", { text: o.badge ? `${o.badge}　${o.sub}` : o.sub })] : [])
      )),
    ]);
    const close = (value) => {
      settled = true;
      signal?.removeEventListener("abort", abort);
      window.removeEventListener("keydown", onKeyDown);
      if (signal?.aborted) {
        box.remove();
        backdrop.remove();
        if (!layers.modal.firstElementChild) layers.modal.classList.remove("show");
        syncMeasurePark();
      } else if (box.isConnected) {
        layers.modal.classList.remove("show");
        layers.modal.replaceChildren();
        syncMeasurePark();
        if (previousFocus?.isConnected) previousFocus.focus();
      }
      resolve(value);
    };
    const abort = () => close(null);
    box.renderDetails = renderDetails;
    box.renderLead = renderLead;
    if (direct) {
      box.dataset.verticalActions = "dialog";
      box.verticalActions = {
        title, verticalCard,
        lead: plain ? inlineText(el("span", { html: keepWords(body) })) : (renderLead ? "" : verticalLead),
        choices: options.map(o => ({ label: o.label, sub: o.sub, badge: o.badge, test: o.test, verticalIcon: o.verticalIcon, disabled: o.disabled, primary: o.primary, run: () => confirm(o) })),
      };
    }
    // 家シーシャの専用画面は、検査用に本編のボタンを残す時も同じデータで描く。
    if (sheet || verticalSheet?.home) {
      box.dataset.verticalSheet = "modal";
      box.verticalSheet = { ...verticalSheet, title, actions: options.map(o => ({ label: o.label, test: o.test, disabled: o.disabled, primary: o.primary, back: o.back, run: () => confirm(o) })) };
    }
    const buttons = [...box.querySelectorAll(".modal-actions button")];
    const primary = options.find(o => !o.disabled && o.primary) || options.find(o => !o.disabled) || options[0];
    const dismiss = options.slice().reverse().find(o => o.dismiss !== false && !o.disabled && !o.primary) || primary;
    const choose = option => direct || sheet ? confirm(option) : buttons[options.indexOf(option)]?.click();
    const onKeyDown = (e) => {
      if (!box.isConnected || !layers.modal.classList.contains("show")) return;
      // 設定からセーブの引っ越しを開いた場合は、一番上の小窓の中を巡る。
      const top = layers.modal.lastElementChild;
      if (e.key === "Tab") { if (!direct && !sheet) trapModalTab(e, top); return; }
      if (top !== box || e.repeat) return;
      if (e.key === "Escape") { e.preventDefault(); choose(dismiss); }
      // 縦の選択肢は十字キーで移したカーソルを決定する（vertical/keyboard.js）。
      if (!direct && e.key === "Enter" && !e.target?.closest?.("button, a[href], input, select, textarea, [contenteditable]")) {
        e.preventDefault(); choose(primary);
      }
    };
    layers.modal.replaceChildren(backdrop, box);
    layers.modal.classList.add("show");
    syncMeasurePark();
    window.addEventListener("keydown", onKeyDown);
    signal?.addEventListener("abort", abort, { once: true });
    const primaryButton = buttons[options.indexOf(primary)];
    // 計測用の隠し置き場は画面外。フォーカスでそこへスクロールさせない。
    if (primaryButton?.closest("#vt-measure")) primaryButton.focus({ preventScroll: true });
    else primaryButton?.focus();
  });
}

// ---------------------------------------------------------------- 演出パーツ

/** タイミング系ミニゲームの前に必ず挟む 3・2・1（CLAUDE.md の約束） */
/**
 * 3-2-1-GO! のカウントダウン（制作のミニゲーム）。
 * CRN07: 同じ作業台で2回目以降（レッスンを除く）は「GO!」だけにする。short で明示もできる。
 * カウント中のタップ・キーで残りを飛ばして、すぐ GO! へ進める。
 * シーシャ作りの桜井版（作業台の data-craft-version="sakurai"・CRN16）は、リニューアル前のとおり毎回 3・2・1 で飛ばさない。
 */
export async function countdown(host = layers.fx, { short } = {}) {
  const bench = globalThis.document?.querySelector?.(".bench:not(.done)");
  // 水煙VSはパートの見出しを先に見せる（versus/part-call.js）。本編はそのまま数える。
  if (bench?.beforeCraftCount) await bench.beforeCraftCount();
  const seen = Number(bench?.dataset.countdowns || 0);
  if (bench) bench.dataset.countdowns = String(seen + 1);
  const renewal = bench?.dataset.craftVersion !== "sakurai";
  const quick = short ?? (renewal && !!bench && bench.dataset.mode !== "tutorial" && seen > 0);
  const direct = bench?.querySelector?.(".bench-panel")?.directCraft;
  const c = direct ? null : el("div.countdown");
  if (c) host.append(c);
  const showCount = text => {
    if (bench) {
      bench.craftCountdown = text;
      bench.onCraftCount?.();
    }
    if (!c) return;
    c.textContent = text;
    c.classList.remove("pop");
    void c.offsetWidth;
    c.classList.add("pop");
  };
  let skip;
  const skipped = new Promise((resolve) => { skip = resolve; });
  const onSkip = () => skip();
  const opts = { capture: true, once: true };
  if (renewal) {
    globalThis.window?.addEventListener?.("pointerdown", onSkip, opts);
    globalThis.window?.addEventListener?.("keydown", onSkip, opts);
  }
  let cut = false;
  skipped.then(() => { cut = true; });
  try {
    for (const n of quick ? [] : ["3", "2", "1"]) {
      if (cut) break;
      showCount(n);
      SE.tick();
      await Promise.race([sleep(560), skipped]);
    }
  } finally {
    globalThis.window?.removeEventListener?.("pointerdown", onSkip, opts);
    globalThis.window?.removeEventListener?.("keydown", onSkip, opts);
  }
  showCount("GO!");
  c?.classList.add("go");
  SE.select();
  await sleep(quick || cut ? 300 : 380);
  if (bench) {
    bench.craftCountdown = "";
    bench.onCraftCount?.();
  }
  c?.remove();
}

/**
 * 背景の絵の名前（data-scene-bg）と夜の色調から、時間帯の色の種類を決める（css/look-neo.css の #bg[data-tone]）。
 * 判定の順は以前の CSS と同じ（後ろほど優先: 昼 < 曇りの昼 < 夕方 < 夜）。
 */
export function sceneTone(file = "", tint = "") {
  const name = String(file || "");
  if (tint === "night" || /_night\./.test(name)) return "night";
  if (/_(dusk|evening|sunset)\./.test(name)) return "dusk";
  if (/_(?:overcast|rain)_day\./.test(name)) return "overcast";
  if (/_(day|morning)\./.test(name)) return "day";
  return "";
}

/** 判定スタンプ（PERFECT / JUST IGNITION!! など）。host の中央に一瞬出す */
export function stamp(text, { host = layers.fx, kind = "", x = "50%", y = "42%" } = {}) {
  const s = el(`div.stamp${kind ? "." + kind : ""}`, { text, style: { left: x, top: y } });
  host.append(s);
  setTimeout(() => s.remove(), 1100);
}

export function flash(kind = "white", ms = 260) {
  if (reducedMotion() || config.reduceShake) return;
  const f = el(`div.flash.${kind}`);
  layers.fx.append(f);
  setTimeout(() => f.remove(), ms + 60);
}

export function shake(target = document.getElementById("stage"), ms = 380) {
  if (reducedMotion() || config.reduceShake) return;
  target.classList.remove("shake");
  void target.offsetWidth;
  target.classList.add("shake");
  setTimeout(() => target.classList.remove("shake"), ms);
}

/** 章タイトル（採用画像1枚＋共通の出現演出。表示時間・送り入力ガードは維持） */
export async function chapterTitle({ no, name, read, sub }) {
  // 読込中も前場面を見せたまま、クリック・タップ・会話送りキーを吸収する。
  const swallow = event => { event.preventDefault(); event.stopPropagation(); };
  const blockAdvance = event => {
    if (["Enter", " ", "Control"].includes(event.key)) swallow(event);
  };
  const direct = portraitOnly() ? openPortraitCover({ kind: "title" }) : null;
  const shield = direct ? null : el("div.chapter-title-shield", {
    onpointerdown: swallow, onpointerup: swallow, onclick: swallow, dataset: { motion: "chapter" },
  });
  if (shield) layers.fx.append(shield);
  window.addEventListener("keydown", blockAdvance, true);
  // Controlのkeyupは既存SKIP解除へ通す。押しっぱなし状態を次の会話へ残さない。
  const blockRelease = event => { if (event.key !== "Control") blockAdvance(event); };
  window.addEventListener("keyup", blockRelease, true);
  try {
    // 先に読み込むのは表示する絵だけ。失敗時も章名と英題で進める。
    const entry = CHAPTER_TITLE_ART.find(item => item.no === no);
    const square = document.documentElement.dataset.vt === "on" ? entry?.square : null;
    const art = square || chapterTitleArt(no);
    const ready = art && await imageReady(art, 15000);
    const hold = reducedMotion() ? 3200 : !ready ? 3600 : no === "第一章" ? 5800 : 4400;
    if (direct) {
      direct.update({ entry, art: ready ? art : "" });
      SE.chapterCall();
      await nextFrame();
      // 退場は表示時間の最後の700msに収める。
      const leave = reducedMotion() ? 0 : 700;
      await sleep(hold - leave);
      if (leave) {
        direct.update({ out: true });
        await sleep(leave);
      }
      return;
    }
    const copy = el("div.cc-copy", [
      el("div.cc-no", { text: no }),
      el("div.cc-name", { text: name }),
      el("div.cc-read", { text: read }),
      sub ? el("div.cc-sub", { text: sub }) : null,
    ]);
    const card = el("div.chapter-card.static-title", { dataset: { chapter: no, art: "text" } }, [copy]);
    if (ready) {
      copy.hidden = true; // 章名は採用画像に含まれているため重ねて描かない。
      // 出現は共通の .ct-reveal（css/motions/chapter-title.css）。画像は動かさず、もやが晴れて現れる。
      card.classList.add("illustrated", "ct-reveal");
      card.dataset.art = "ready";
      const full = el("img.cc-art", { src: art, alt: [no, name, read, sub].filter(Boolean).join("　") });
      card.append(full);
    }
    shield.append(card);
    // 単一rAFだけでは追加とshowが同じ初回描画にまとまり、画像が突然現れる。
    // 透明な初期スタイルを確定してから既存のopacityトランジションを開始する。
    void card.offsetWidth;
    SE.chapterCall();
    await nextFrame();
    card.classList.add("show");
    await sleep(hold);
    card.classList.add("out");
    // タイマーだけで消すと最後の描画より先にremoveされる。動き軽減や背景タブでも待ち続けない。
    await Promise.race([
      Promise.all(card.getAnimations().map(animation => animation.finished.catch(() => {}))),
      sleep(1100),
    ]);
  } finally {
    direct?.close();
    shield?.remove();
    window.removeEventListener("keydown", blockAdvance, true);
    window.removeEventListener("keyup", blockRelease, true);
  }
}

/** 朝のDAYカード。夜明けの幕と同じ題字と天気の札を、日付をめくらずに見せる。 */
export async function dayCard(title, sub, { ms = 1900, weather = null, forecast = null } = {}) {
  const typeReady = dateTypeReady(); // 題字の明朝を待つ（夜明けの幕と同じ。間に合わなければゴシックのまま描く・#3813）
  const m = /^([A-Z]+)\s+(\d+)$/.exec(title);
  const head = m ? [el("small", { text: m[1] }), el("b", { text: m[2] })] : [el("b.word", { text: title })];
  const titleNode = el("div.dc-title", head);
  const card = el("div.day-card", [titleNode, el("i.dc-rule"), sub ? el("div.dc-sub", { text: sub }) : null]);
  const wx = sub && weather ? (await import("../motions/dawn-weather.js").catch(() => null))?.weatherBadge(weather, "dc-weather", "currentColor") : null;
  if (wx || forecast) {
    const tomorrow = forecast ? el("small", { text: `明日は${forecast}`, dataset: { test: "day-forecast" } }) : null;
    card.append(el("div.date-sky", [wx?.badge, tomorrow]));
  }
  if (!(await typeReady)) plainDateType(card, [titleNode]);
  // 縦画面を縦持ちで使っている間は、縦の舞台（VPO18）で上の絵の下の方に出す（css/base.css の .mo-portrait.day-card）
  const mounted = mountMotion(card, { portrait: true, host: layers.fx });
  // 追加と show が同じ描画にまとまっても、細線と天気の入りを飛ばさない。
  void card.offsetWidth;
  SE.card();
  await nextFrame();
  card.classList.add("show");
  await sleep(ms);
  card.classList.add("out");
  await sleep(500);
  mounted.remove();
}

/** 中央の見出し帯（「ROUND 2」など）。登場カットインと同じ生成りの帯を大きく（TMG59） */
export async function roundCut(text, sub = "") {
  const c = el("div.round-cut", [el("div.round-cut-band", [sub ? el("small", { text: sub }) : null, el("b", { text })])]);
  layers.fx.append(c);
  SE.whoosh();
  await nextFrame();
  c.classList.add("show");
  await sleep(1300);
  c.classList.add("out");
  await sleep(450);
  c.remove();
}

/** 就寝→翌朝。mid() で日付を進め、DAYと残り日数をめくって見せる（transitions.nightToMorning） */
export function dayTurn(mid) {
  return nightToMorning(layers.fx, mid);
}



