// キッチンタイマーの秒数が正本。旧工程・テストの steamMin（分）も読めるようにする。
import { clamp } from "../core/util.js";

const PRESET_MINUTES = Object.freeze([3, 5, 8]);
export const steamPresets = cs => cs?.practiceKind === "versus" ? PRESET_MINUTES : cs?.steamPresets ?? PRESET_MINUTES;
export const STEAM_MINUTE_STEP = 60;
export const STEAM_SECOND_STEP = 10;
export const MAX_STEAM_SECONDS = 10 * 60;
export const normalizeSteamSeconds = (seconds) => clamp(Math.round((Number.isFinite(seconds) ? seconds : 300) / STEAM_SECOND_STEP) * STEAM_SECOND_STEP, 0, MAX_STEAM_SECONDS);

export function steamSecondsOf(cs) {
  const seconds = cs?.steamSeconds ?? cs?.steam?.seconds ?? (cs?.steamMin != null ? cs.steamMin * 60 : (cs?.steam?.min ?? 5) * 60);
  // 水煙VSは旧設定を読み込んでも、予測・回避・採点を同じ3択にそろえる。
  if (cs?.practiceKind === "versus") return (PRESET_MINUTES.findLast(m => m * 60 <= seconds) ?? PRESET_MINUTES[0]) * 60;
  return Math.max(cs?.zeroSteam === true && cs?.mode !== "tutorial" ? 0 : 10, normalizeSteamSeconds(seconds));
}

export const clockTime = (seconds) => `${String(Math.floor(seconds / 60)).padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")}`;
export const steamTimeLabel = (seconds) => `${Math.floor(seconds / 60) ? `${Math.floor(seconds / 60)}分` : ""}${seconds % 60 ? `${seconds % 60}秒` : ""}` || "0秒";

function interpolate(seconds, points) {
  if (seconds <= points[0][0]) return points[0][1];
  for (let i = 1; i < points.length; i++) {
    const [end, value] = points[i], [start, before] = points[i - 1];
    if (seconds <= end) return before + (value - before) * (seconds - start) / (end - start);
  }
  return points.at(-1)[1];
}

const HEAT_POINTS = [[0, -0.14], [180, -0.06], [300, 0], [480, 0.12], [600, 0.18]];
const PLAY_POINTS = [[10, 4], [180, 9], [300, 12], [480, 16], [600, 20]];
const BURN_POINTS = [[0, 0], [480, 0], [540, 1.5], [600, 9]];
// 3/5/8/10分の従来の温まり方と弾幕の長さを保ち、その間を連続的につなぐ。
export const steamHeatFor = (seconds) => interpolate(seconds, HEAT_POINTS);
export const steamPlaySeconds = (seconds) => interpolate(seconds, PLAY_POINTS);
// B08: 短縮は遊ぶ尺だけに効く。大会では長い蒸らしの雑念回避を少し長く残す。
export function steamDodgeSeconds(cs, seconds, steveTimer = false) {
  if (seconds === 0) return 0;
  const normal = cs.dodgeDuration?.(seconds) ?? steamPlaySeconds(seconds);
  if (cs.mode === "tutorial") return normal * .7;
  const duration = cs.steamShorten ? Math.min(normal, cs.mode === "tournament" ? 10 : 8) : normal;
  // スティーブのタイマーは任意の短縮後に適用。蒸らしの設定や弾の速さは変えない。
  return steveTimer ? duration * .9 : duration;
}
export const steamOpening = (seconds) => clamp((seconds - 300) / 240, 0, 1);
export const steamBurnRisk = (seconds) => interpolate(seconds, BURN_POINTS);
