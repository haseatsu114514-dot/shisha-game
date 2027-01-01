// 水煙VSの専用曲。四店の会話・研究所・制作・敗北・スタッフロールは本編の曲を使う。
// 対戦開始の8秒は「火花」、作業台は本編の制作曲が、それぞれこの曲を下げて鳴る。
import { config, saveConfig } from "../core/state.js";
import { adoptBgmPlayer, applyVolumes, playBgm, silenceBgm, syncUnlockBgm } from "../core/audio.js";
import { storyBgm } from "../core/story-audio.js";
import { createElementPrimer } from "./audio-prime.js";

const VS_TRACKS = {
  select: "bgm_vs_select",
  duel: "bgm_vs_duel",
  gear: "bgm_vs_plan",
  vote: "bgm_vs_vote",
  afterglow: "bgm_vs_afterglow",
  win: "bgm_vs_win",
};
const SCENES = {
  shop: "dailyCity",
  lab: "smokeLab",
  craft: "tournamentCraft",
  result: "aftermath",
  clear: "ending",
};

let primeElement = createElementPrimer();
let bgmElement = null;
let listenersInstalled = false;

function ensureBgmElement() {
  if (!bgmElement && typeof Audio === "function") {
    bgmElement = new Audio();
    bgmElement.playsInline = true;
    bgmElement.setAttribute?.("playsinline", "");
    bgmElement.preload = "auto";
  }
  return bgmElement;
}

// 端末は操作の中でしか音を始められない。割り込みで止まった後や復号後に保留された曲も、
// 次の操作ハンドラ内で同期的に解禁・再試行する（iOS Safari の自動再生制限対策）。
export function unlockVersusAudio({ media = true } = {}) {
  adoptBgmPlayer({ element: ensureBgmElement() });
  syncUnlockBgm({ media, prime: media ? primeElement : null });
}

const unlockContextOnly = () => unlockVersusAudio({ media: false });
const unlockWithMedia = () => unlockVersusAudio({ media: true });

/** entry.js が初回操作で事前解禁した AudioContext・Audio 要素を引き継ぎ、継続リスナを登録する。 */
export function initVersusBgm(early = null) {
  if (early?.primeElement) primeElement = early.primeElement;
  if (early?.element) bgmElement = early.element;
  adoptBgmPlayer({
    context: early?.context ?? null,
    element: ensureBgmElement(),
    unlocked: !!early?.unlocked,
  });
  if (!listenersInstalled) {
    listenersInstalled = true;
    for (const type of ["touchstart", "pointerdown"]) {
      addEventListener(type, unlockContextOnly, { capture: true, passive: true });
    }
    for (const type of ["touchend", "click", "keydown"]) {
      addEventListener(type, unlockWithMedia, { capture: true, passive: true });
    }
  }
}

export const bgm = scene => playBgm(VS_TRACKS[scene] ?? storyBgm(SCENES[scene]));

// 別のアプリやタブへ移ったら曲を黙らせる。
let release;
document.addEventListener("visibilitychange", () => {
  if (document.hidden) release ??= silenceBgm();
  else { release?.(); release = null; }
});

const LEVELS = [0, .22, .5];
// 本編の設定スライダーで中間の値になっている時は、いちばん近い段を選んだことにする。
export const bgmLevel = () => LEVELS.reduce((best, value, index) =>
  Math.abs(value - config.bgmVolume) < Math.abs(LEVELS[best] - config.bgmVolume) ? index : best, 0);
/** 0 なし・1 小さめ・2 ふつう。本編の設定と同じ保存先へ残す（#6429）。 */
export function setBgmLevel(level) {
  if (LEVELS[level] == null) return;
  config.bgmVolume = LEVELS[level];
  applyVolumes();
  saveConfig();
}
