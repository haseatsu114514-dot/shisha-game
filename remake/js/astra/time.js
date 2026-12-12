// 試遊の作業台のみ、葉量に合わせた蒸らしの目安と弾幕の実時間を並べる。
import { el } from "../core/util.js";
import { steamDodgeSeconds, steamPresets, steamTimeLabel } from "../craft/steam-time.js";
import { timerView } from "../looks/vertical/craft/timer.js";
import { leafSteamTarget } from "./leaf-heat.js";

const PRESET_MINUTES = Object.freeze([3, 5, 8, 10]);
const createTimer = timerView.create;

export function installTime(cs) {
  // 弾速と出現間隔はそのまま。蒸らし1分につき3秒、短い設定では最初の波を見られる長さを確保。
  cs.dodgeDuration = seconds => Math.max(4, seconds / 20);
  cs.steamPresets = PRESET_MINUTES;
  timerView.create = kit => {
    const presetMinutes = steamPresets(cs);
    const view = createTimer({ ...kit, presetMinutes });
    const grams = cs.mixInfo.total;
    const guide = `${grams}gの目安は${steamTimeLabel(leafSteamTarget(grams))}`;
    const duration = seconds => `弾幕${steamDodgeSeconds(cs, seconds)}秒`;

    for (const minutes of presetMinutes) {
      const button = view.spots.presets.querySelector(`[data-key="p${minutes}"]`);
      button.append(el("small", { text: duration(minutes * 60) }));
    }
    view.coach = () => view.seconds ? `${guide}　${duration(view.seconds)}` : guide;
    return view;
  };
}
