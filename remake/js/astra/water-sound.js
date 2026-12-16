// 本編の蛇口の録音と開閉音に、水位に応じた瓶の共鳴・傾けた水・止めた後の滴を重ねる。
import { loadSeBuffer, recordedVoice } from "../core/audio.js";

const POUR = "astra_water/fill.wav", DRAIN = "astra_water/spill.wav", DROP = "astra_water/drops.wav";

export function createWaterSound() {
  let current = "", voice, tail, serial = 0, level = 0, tilt = 0, full = false;
  const warm = () => {
    for (const file of ["faucet_flow.wav", POUR, DROP, DRAIN]) void loadSeBuffer(file);
  };
  // 空気の層が短くなるほど瓶の響きが高くなる。勢いと水面の高さの変化を滑らかにつなぐ。
  const rate = () => current === "pour" ? .81 + level * .32 + level ** 3 * .24 : .94 + tilt * .13;
  const gain = () => current === "pour" ? (full ? .7 : .91 - .19 * level) : .42 + .54 * tilt;
  function stop() {
    serial++;
    voice?.stop(.058);
    voice = null;
    tail?.stop(.035);
    tail = null;
    current = "";
  }
  function sync(water) {
    if (!water || document.hidden || document.documentElement.dataset.rotateGuard === "true") {
      stop();
      return;
    }
    ({ level, tilt, overflow: full } = water);
    const next = water.flow === "drain" && level > 0 ? "drain" : water.flow === "pour" ? "pour" : "";
    if (next === current) {
      if (voice) {
        const t = voice.source.context.currentTime;
        voice.source.playbackRate.setTargetAtTime(rate(), t, .052);
        voice.output.gain.setTargetAtTime(gain(), t, .062);
      }
      return;
    }
    const previous = current;
    const hadFlow = !!voice;
    stop();
    if (!next) {
      if (hadFlow) tail = recordedVoice(DROP, { gain: previous === "pour" ? .79 : .48, rate: .93 + .28 * level });
      return;
    }
    current = next;
    const file = current === "pour" ? POUR : DRAIN;
    const id = serial;
    loadSeBuffer(file).then(buffer => {
      if (!buffer || id !== serial || document.documentElement.dataset.rotateGuard === "true") return;
      voice = recordedVoice(file, { loop: true, gain: gain(), rate: rate() });
    });
  }
  return { warm, sync, stop };
}
