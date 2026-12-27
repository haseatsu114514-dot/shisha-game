// 縦画面の店番（2026-12-02 オーナー決定・#4639）: 縦画面の試作（remake/previews/portrait-stage/ の店番・要望台帳 VPM）と同じ画面で遊ぶ。
// 画面と遊び方は FloorScene（floor-scene.js）。ここは本編との橋渡しだけ:
//   - 画面全体に重ねる箱を作り、試作の見た目（previews/portrait-stage/style.css・floor.css）を Shadow DOM に読み込む。
//     試作は rem（スマホの幅を 39rem）で組んであるので、読み込む時に rem を「箱の幅 ÷ 39」の単位（--fu）に置き換える。
//     高さで替わる @container の条件（max-height: 80rem など）は、幅 39 に対する縦横比の条件に置き換える。
//   - 本編の入力（店・seed・回数・章・遊びに来る人・習得スキル・昼夜・通し営業・一緒に立つ人・チュートリアル）を渡し、
//     精算は本編と同じ floorResult（売上・ランク・ファン・歩合の上乗せ）で返す。店の評判は、営業を終えた時にセーブ（flags._floor_rep）へ。
//   - 中断（LOAD・タイトルへ戻る）と、横持ちの回転案内の間は止める。
// 横画面の店番（daily/tonari-floor-view.js）は、参照用にそのまま残す（#4626）。
import { FloorFestival } from "./floor-festival.js";
import { ServiceFloorScene } from "./floor-service.js";
import { esc, plain, ICONS, icon } from "./stage-kit.js";
import { paginateForBox } from "../../vn/layout.js";
import { floorResult } from "../../daily/tonari-floor-model.js";
import { floorVenue } from "../../daily/floor-venues.js";
import { config, state } from "../../core/state.js";
import { DB } from "../../core/data.js";
import { hasMetCharacter } from "../../core/title-art-unlock.js";
import { showScreen, clearScreen } from "../../core/ui.js";
import { buildVersioned } from "../../core/asset-version.js";
import { installPhraseWrap } from "../../core/phrase-wrap.js";

import { imgFileUrl } from "../../core/img-file.js";
import { playBgm, playSe, preloadBgm, requestedBgm } from "../../core/audio.js";
import { readGalleryProgress, recordFloorGuest } from "../../core/gallery-progress.js";

const STAGE_DIR = new URL("../previews/portrait-stage/", imgFileUrl(""));
const SHEETS = ["style.css", "floor.css", "floor-service.css"];
let cssText = null; // 置き換え済みの見た目（一度だけ読む）

/** 検査用: いま開いている画面（FloorScene）。scene.s が営業の状態、scene.advance(n) で店の時間を進める */
export const verticalFloorTest = { scene: null };

/** 店の評判（試作の決まり・VPM20/27）。店ごとに、営業をまたいで積み上がる。 */
export const FLOOR_REP_FLAG = "_floor_rep";
export const floorRep = (game, venue) => {
  const n = game?.flags?.[FLOOR_REP_FLAG]?.[venue];
  return Number.isInteger(n) && n > 0 ? n : 0;
};

/** 縦画面の店番を使う時か（縦画面の様式で、デバッグの試遊の箱に載せない時）。 */
export const verticalFloorActive = (mount = null) =>
  !mount && globalThis.document?.documentElement?.dataset.look === "vertical";

/**
 * 試作の CSS を、本編の中で使える形に置き換える（テストからも呼ぶ）。
 * rem → calc(n * var(--fu))・:root → :host・@container の高さ → 縦横比・url() は CSS の場所からの絶対 URL・@font-face は外へ出す。
 */
export function adaptStageCss(text, base) {
  const fonts = [];
  let out = text.replace(/@font-face\s*\{[^}]*\}/g, (rule) => { fonts.push(rule); return ""; });
  out = out.replace(/url\((["']?)(?!data:|https?:|#)([^"')]+)\1\)/g, (_, q, path) => `url("${new URL(path, base).href}")`);
  out = out.replace(/@container\s+([\w-]+)\s*\(\s*(max|min)-height:\s*([\d.]+)rem\s*\)/g,
    (_, name, side, h) => `@container ${name} (${side === "max" ? "min" : "max"}-aspect-ratio: 39 / ${h})`);
  out = out.replace(/(^|[^\w.#-])(-?\d*\.?\d+)rem\b/g, (_, pre, n) => `${pre}calc(${n} * var(--fu))`);
  out = out.replace(/:root\b/g, ":host");
  const fontCss = fonts.join("\n").replace(/url\((["']?)(?!data:|https?:)([^"')]+)\1\)/g, (_, q, path) => `url("${new URL(path, base).href}")`);
  return { css: out, fonts: fontCss };
}

async function loadCss() {
  if (cssText) return cssText;
  const parts = await Promise.all(SHEETS.map(async (name) => {
    const url = new URL(name, STAGE_DIR).href;
    const res = await fetch(buildVersioned(url));
    if (!res.ok) throw new Error(`floor css ${name}: ${res.status}`);
    return adaptStageCss(await res.text(), url);
  }));
  const fonts = parts.map((p) => p.fonts).join("\n");
  if (fonts && !document.getElementById("vt-floor-fonts")) {
    document.head.append(Object.assign(document.createElement("style"), { id: "vt-floor-fonts", textContent: fonts }));
  }
  cssText = `:host { all: initial; position: fixed; inset: 0; z-index: 1500; display: grid; place-items: center; background: #000; }
    .phone { width: calc(39 * var(--fu)); }
    ${parts.map((p) => p.css).join("\n")}`;
  return cssText;
}

/**
 * 縦画面の店番を開く。runTonariFloor（daily/tonari-floor-view.js）が縦画面の時に呼ぶ。引数はそれと同じ。
 * 戻り値: 精算（floorResult ＋ rep・repGain）／{ again: "tutorial" }（開店前の札から遊び方を選んだ）／{ tutorial: true, skipped }／null（中断）。
 */
export async function runVerticalFloor({
  venue = "tonari", seed = 0, level = 0, chapter = 1, visitor = null, visitorName = null, floorPerks = null, rainy = false, climate = null, night = false, dusk = false,
  staff = null, tutorial = false, offerTutorial = false, kind = null, getAllowances = () => 0, isCurrent = () => true, signal = null, discard = false,
} = {}) {
  if (signal?.aborted || !isCurrent()) return null;
  const owner = state;
  let css;
  try { css = await loadCss(); } catch { return null; }
  if (signal?.aborted || !isCurrent()) return null;

  const host = document.createElement("div");
  host.className = "vt-floor-host";
  host.dataset.test = "vt-floor";
  const root = host.attachShadow({ mode: "open" });
  root.append(Object.assign(document.createElement("style"), { textContent: css }));
  const el = document.createElement("article");
  el.className = "phone";
  el.lang = "ja";
  el.dataset.kind = "floor";
  el.dataset.reducedMotion = String(matchMedia("(prefers-reduced-motion: reduce)").matches || config.reduceShake);
  root.append(el);
  installPhraseWrap(root);

  let pendingRep = null;
  let feverBgmKey = null; // フィーバー中はプリクラの曲に替える。替える前の曲を覚えて、終わったら戻す
  const FEVER_BGM = "bgm_purikura";
  return new Promise((resolve) => {
    let done = false, raf = 0, scene = null, festival = null;
    const phone = {
      el, fixed: false, extOpts: {},
      seVolume: () => config.mute || config.muted ? 0 : config.seVolume,
      se: (id) => playSe(id),
      feverBgm: (on) => {
        if (on) {
          if (feverBgmKey) return;
          feverBgmKey = requestedBgm() || floorVenue(venue).bgm;
          playBgm(FEVER_BGM);
        } else if (feverBgmKey) {
          const restore = feverBgmKey;
          feverBgmKey = null;
          if (state === owner && requestedBgm() === FEVER_BGM) playBgm(restore);
        }
      },
      loadRep: (id) => (discard ? 0 : floorRep(owner, id)),
      saveRep: (id, rep) => { if (!discard) pendingRep = { id, rep }; },
      // 精算の表示（営業記録）にも、入金と同じ確定済みの手当を使う（#5647）
      getAllowances,
      seenGuests: discard ? undefined : readGalleryProgress().floorGuests,
      // 登場カットインの名簿は、カットイン本体と同じキャラ定義（data/characters.json）。
      isKnownCutInGuest: (id) => !discard && !!DB.characters[id]?.intro_cutin && hasMetCharacter(owner, id),
      onArrival: ({ id, name }) => { if (!discard && state === owner && isCurrent()) recordFloorGuest(id, name); },
      onExtOption: () => {},
      onHowto: () => finish({ again: "tutorial" }),
      onTutorialDone: ({ skipped }) => finish({ tutorial: true, skipped: !!skipped }),
      setScene: () => {
        // 精算の2枚めの後（試作では地図へ戻る所）: 本編の精算を返す
        const result = floorResult(scene.s, getAllowances());
        if (!discard && pendingRep && owner?.flags) owner.flags[FLOOR_REP_FLAG] = { ...owner.flags[FLOOR_REP_FLAG], [pendingRep.id]: pendingRep.rep };
        finish({ ...result, rep: scene.rep, repGain: scene.repGain });
      },
    };
    const kit = { icon, esc, plain, ICONS, paginateForBox, REMAKE_IMG: imgFileUrl("") };
    const fit = () => {
      const w = innerWidth, h = innerHeight, fu = Math.min(w / 39, h / 66);
      host.style.setProperty("--fu", `${fu}px`);
      el.style.height = `${Math.min(h, fu * 92)}px`;
      scene?.relayout?.();
    };
    // マウスで押した卓や、矢印で移る前のボタンを Enter で再び押さないようにする。
    // Tab で選んだボタンの操作はブラウザに任せる。
    const blurButton = () => {
      if (root.activeElement?.matches("button")) root.activeElement.blur();
    };
    const onClick = (event) => {
      if (event.detail > 0) blurButton();
      scene.onClick(event);
    };
    const onKey = (event) => {
      if (done || !scene) return;
      if (event.target instanceof Element && !host.contains(event.target)
        && event.target.closest('[data-test="debug-toggle"], [data-test="debug-panel"]')) return;
      const dir = { ArrowUp: "up", ArrowDown: "down", ArrowLeft: "left", ArrowRight: "right" }[event.key];
      if (dir) { event.preventDefault(); blurButton(); scene.move(dir); return; }
      if (event.key === "Enter" || event.key === " ") {
        if (root.activeElement?.matches("button:focus-visible")) return;
        event.preventDefault();
        scene.pressA();
        return;
      }
      if (scene.onKey?.(event.key)) event.preventDefault();
    };
    const tick = (now) => {
      if (done) return;
      if (!isCurrent() || signal?.aborted) { finish(null); return; }
      // 横持ちの回転案内の間は、店の時間を止める
      if (document.documentElement.dataset.rotateGuard !== "true") {
        scene.tick(now);
        if (!done) festival.update(now);
      } else scene.lastAt = now;
      raf = requestAnimationFrame(tick);
    };
    function finish(result) {
      if (done) return;
      done = true;
      cancelAnimationFrame(raf);
      festival?.destroy();
      scene?.destroy();
      if (verticalFloorTest.scene === scene) verticalFloorTest.scene = null;
      removeEventListener("resize", fit);
      removeEventListener("keydown", onKey, true);
      signal?.removeEventListener("abort", abort);
      host.remove();
      // フィーバー中の中断でも、LOAD先の曲を上書きせず通常の復帰処理を通す。
      phone.feverBgm(false);
      if (document.body.dataset.screen === "vt-floor") clearScreen();
      resolve(result);
    }
    const abort = () => finish(null);
    signal?.addEventListener("abort", abort, { once: true });

    // 本編の画面は空にしておく（HUD を隠し、縦画面の外枠が古い場面を写さないように）
    showScreen("vt-floor", Object.assign(document.createElement("div"), { className: "vt-floor-slot" }));
    document.body.append(host);
    fit();
    scene = new ServiceFloorScene(phone, kit, {
      main: { venue, seed, level, chapter, getAllowances, visitor, visitorName, floorPerks, rainy, climate, night, dusk, staff, tutorial, offerTutorial, kind,
        boardNodes: discard ? [] : (owner?.growth?.nodes || []) },
    });
    el.innerHTML = scene.html();
    scene.mount();
    festival = new FloorFestival(scene);
    verticalFloorTest.scene = scene;
    void preloadBgm(FEVER_BGM); // フィーバーに入った時に、曲が遅れて鳴らないよう先に読んでおく
    el.addEventListener("click", onClick);
    addEventListener("resize", fit);
    addEventListener("keydown", onKey, true);
    raf = requestAnimationFrame(tick);
  });
}
