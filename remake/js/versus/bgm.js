// 水煙VSの専用曲。四店の会話・研究所・制作・敗北・スタッフロールは本編の曲を使う。
// 対戦開始の8秒は「火花」、作業台は本編の制作曲が、それぞれこの曲を下げて鳴る。
import { config, CONFIG_KEY } from "../core/state.js";
import { adoptBgmPlayer, applyVolumes, playBgm, silenceBgm, syncUnlockBgm } from "../core/audio.js";
import { storyBgm } from "../core/story-audio.js";
import { createElementPrimer } from "./audio-prime.js";

const VS_TRACKS = {
  title: "bgm_vs_title", // 「追跡者」BGM:MusMus（スタッフロールに表記）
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
  // 単体版は本編の loadConfig を通らない。最初の選曲・解禁より先に音量を反映する。
  config.bgmVolume = restoredVolume();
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

export const bgm = scene => playBgm(scene === null ? null : VS_TRACKS[scene] ?? storyBgm(SCENES[scene]));

// 別のアプリやタブへ移ったら曲を黙らせる。
let release;
document.addEventListener("visibilitychange", () => {
  if (document.hidden) release ??= silenceBgm();
  else { release?.(); release = null; }
});

const LEVELS = [0, .22, .5];

// 未保存は既定値。読めない設定や壊れた値は消音扱いとし、書き戻さない。
function readSettings() {
  const saved = JSON.parse(localStorage.getItem(CONFIG_KEY) ?? "{}");
  if (!saved || typeof saved !== "object" || Array.isArray(saved)) return null;
  const volume = saved.bgmVolume;
  if (volume !== undefined && !(Number.isFinite(volume) && volume >= 0 && volume <= 1)) return null;
  return saved;
}

function restoredVolume() {
  try {
    const saved = readSettings();
    if (!saved || saved.mute || saved.muted || history.state?.vsBgmSilent) return 0;
    return saved.bgmVolume ?? LEVELS[2];
  } catch { return 0; }
}

// 容量不足などで消音を書けなかった時だけ、同じ履歴の再読込に備える。
function rememberSilence(silent) {
  try {
    const current = history.state;
    if (current !== null && Object.getPrototypeOf(current) !== Object.prototype) return;
    if (silent === (current?.vsBgmSilent === true)) return;
    const next = { ...current };
    if (silent) next.vsBgmSilent = true;
    else delete next.vsBgmSilent;
    history.replaceState(next, "");
  } catch { /* 履歴も使えなければページ内のみ */ }
}

// 「なし」は実際に無音の時だけ。本編の中間音量は音の出る近い段で表示する。
export function bgmLevel() {
  if (config.bgmVolume === 0) return 0;
  return config.bgmVolume <= (LEVELS[1] + LEVELS[2]) / 2 ? 1 : 2;
}
/** 0 なし・1 小さめ・2 ふつう。本編の設定と同じ保存先へ残す（#6429）。 */
export function setBgmLevel(level) {
  if (!Number.isInteger(level) || LEVELS[level] == null) return;
  config.bgmVolume = LEVELS[level];
  applyVolumes();
  // 他タブの変更も含め、本編の設定は音量以外そのまま残す。
  let written = false;
  try {
    const saved = readSettings();
    if (saved) {
      saved.bgmVolume = config.bgmVolume;
      localStorage.setItem(CONFIG_KEY, JSON.stringify(saved));
      written = true;
    }
  } catch { /* 保存できなくても操作中の音量は維持 */ }
  rememberSilence(!written && level === 0);
}
