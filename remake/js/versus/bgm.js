// 水煙VSの仮BGM（#6113）。本編で同じ役割の曲を借りる。差し替えるときは SCENES だけを変える。
// 対戦開始の8秒は「火花」、作業台は本編の制作曲が、それぞれこの曲を下げて鳴る。
import { config } from "../core/state.js";
import { applyVolumes, playBgm, silenceBgm, unlockAudio } from "../core/audio.js";
import { storyBgm } from "../core/story-audio.js";

const SCENES = {
  select: "tournamentOpen",
  shop: "rivalShop",
  lab: "smokeLab",
  craft: "tournamentCraft",
  vote: "judging",
  result: "aftermath",
  clear: "ending",
};

export const bgm = scene => playBgm(storyBgm(SCENES[scene]));

// 端末は操作の中でしか音を始められない。割り込みで止まった後も、次のタップで同じ曲へ戻す。
const unlock = () => unlockAudio({ warm: false });
for (const type of ["click", "keydown"]) addEventListener(type, unlock, { capture: true, passive: true });

// 別のアプリやタブへ移ったら曲を黙らせる。
let release;
document.addEventListener("visibilitychange", () => {
  if (document.hidden) release ??= silenceBgm();
  else { release?.(); release = null; }
});

const LEVELS = [0, .22, .5];
export const bgmLevel = () => LEVELS.indexOf(config.bgmVolume);
/** 0 なし・1 小さめ・2 ふつう。ページを閉じるまで保つ。 */
export function setBgmLevel(level) {
  config.bgmVolume = LEVELS[level];
  applyVolumes();
}
