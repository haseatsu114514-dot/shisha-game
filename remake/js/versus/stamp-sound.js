import { playSePhrase } from "../core/audio.js";

// 同じ気持ちでも、キャラごとに基音と倍音の響きを変える。
const VOICES = {
  hajime:      { hz: 392, type: "sine",     partial: 2,    mix: .22 },
  naru:        { hz: 330, type: "triangle", partial: 2,    mix: .32 },
  ageha:       { hz: 494, type: "sine",     partial: 3,    mix: .20 },
  adam:        { hz: 220, type: "triangle", partial: 1.5,  mix: .32 },
  minto:       { hz: 523, type: "sine",     partial: 2.02, mix: .28 },
  kuraudo:     { hz: 247, type: "triangle", partial: 3,    mix: .22 },
  dr_charcoal: { hz: 294, type: "sine",     partial: 2.76, mix: .38 },
};

// [開始秒, 基音からの半音数, 長さ（秒）, 滑らせる半音数]。最長でも0.3秒。
const PHRASES = {
  hello: [[0, 0, .10, 3], [.07, 7, .15, 1]],
  wow:   [[0, 4, .12], [.046, 7, .13], [.092, 12, .19]],
  gg:    [[0, 7, .15], [.073, 4, .15], [.14, 0, .16]],
  ready: [[0, -5, .08, -7], [.055, 0, .11], [.10, 12, .13]],
  oops:  [[0, 3, .12, -4], [.095, -2, .19, -10]],
  come:  [[0, 7, .08], [.055, 0, .08], [.12, 7, .14, -2]],
};

export function playStampSound(character, id, repeat = 0) {
  const { hz, type, partial, mix } = VOICES[character] ?? VOICES.hajime;
  const pitch = key => hz * 2 ** (key / 12);
  const phrase = PHRASES[id];
  // 連打は最後の一音だけ短く返し、少しずつ音を上げる。
  const notes = repeat ? [phrase.at(-1)] : phrase;
  return playSePhrase(notes.flatMap(([delay, key, dur, slide = 0]) => {
    const freq = pitch(key + Math.min(repeat, 5));
    const to = freq * 2 ** (slide / 12);
    const vol = (repeat ? .09 : .16) / (1 + mix);
    const start = repeat ? 0 : delay;
    const length = repeat ? .075 : dur;
    return [
      { freq, to, type, delay: start, dur: length, vol },
      { freq: freq * partial, to: to * partial, delay: start, dur: length * .6, vol: vol * mix },
    ];
  }));
}
