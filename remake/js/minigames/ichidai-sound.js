// 一台勝負の卓上音。札を切る音とグラスの倍音を、場面ごとに重ねる。
// BGM の再生・音量・停止は本編側に任せ、ここでは効果音だけを扱う。
export function soundDesk() {
  let ctx, output, bus, paper, muted = false, disposed = false;
  const last = new Map();

  function unlock() {
    if (disposed || muted) return;
    try {
      if (!ctx) {
        const Audio = globalThis.AudioContext || globalThis.webkitAudioContext;
        if (!Audio) return;
        ctx = new Audio({ latencyHint: "interactive" });
        output = ctx.createDynamicsCompressor();
        output.threshold.value = -11;
        output.knee.value = 9;
        output.ratio.value = 7;
        output.attack.value = .002;
        output.release.value = .11;
        output.connect(ctx.destination);
        paper = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
        const wave = paper.getChannelData(0);
        for (let i = 0; i < wave.length; i++) wave[i] = Math.random() * 2 - 1;
      }
      if (!bus) {
        bus = ctx.createGain();
        bus.gain.value = .6;
        bus.connect(output);
      }
      if (ctx.state === "suspended" || ctx.state === "interrupted") ctx.resume().catch(() => {});
    } catch {
      // 音声を使えない端末でも対戦は続ける。
      destroy();
    }
  }

  function mute(on) {
    muted = !!on;
    if (muted && bus) {
      // 解除後も、前の演出で予約した音は無音のまま鳴り終わる。
      bus.gain.setTargetAtTime(0, ctx.currentTime, .003);
      bus = null;
      last.clear();
    }
  }

  function destroy() {
    disposed = true;
    if (ctx && ctx.state !== "closed") ctx.close().catch(() => {});
    ctx = output = bus = paper = null;
    last.clear();
  }

  function play(name) {
    if (muted || disposed || globalThis.document?.hidden) return;
    if (!bus || ctx.state !== "running") unlock();
    if (!bus) return;
    const t = ctx.currentTime + .003;
    if (t - (last.get(name) ?? -1) < .035) return;
    last.set(name, t);

    // すべて同じ時計に乗せ、描画負荷で和音や衝撃がずれないようにする。
    function envelope(start, length, volume, attack) {
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0, start);
      gain.gain.linearRampToValueAtTime(volume, start + attack);
      gain.gain.exponentialRampToValueAtTime(.0001, start + length);
      gain.connect(bus);
      return gain;
    }
    function tone(delay, hz, length, volume, end = hz, type = "sine", attack = .003) {
      const start = t + delay, osc = ctx.createOscillator();
      osc.type = type;
      osc.frequency.setValueAtTime(hz, start);
      if (hz !== end) osc.frequency.exponentialRampToValueAtTime(end, start + length * .57);
      osc.connect(envelope(start, length, volume, attack));
      osc.start(start);
      osc.stop(start + length);
    }
    function air(delay, hz, end, length, volume, attack, q = .8) {
      const start = t + delay, source = ctx.createBufferSource(), filter = ctx.createBiquadFilter();
      source.buffer = paper;
      filter.type = "bandpass";
      filter.Q.value = q;
      filter.frequency.setValueAtTime(hz, start);
      filter.frequency.exponentialRampToValueAtTime(end, start + length * .67);
      source.connect(filter).connect(envelope(start, length, volume, attack));
      source.start(start, Math.random() * (1 - length), length);
    }
    function wood(d, strength, pitch = 1) {
      air(d, 2300, 870, .052, .19 * strength, .001);
      tone(d, 305 * pitch, .09, .2 * strength, 163 * pitch, "triangle", .001);
      tone(d, 716 * pitch, .058, .085 * strength, 623 * pitch, "sine", .001);
    }
    function slide(d, strength) {
      // 紙の縁が擦れ、少し遅れてたわんだ札が戻る。
      const rate = .92 + Math.random() * .16;
      air(d, 1250 * rate, 4750, .148, .23 * strength, .03);
      air(d + .045, 4900, 1360, .108, .19 * strength, .017, 1.3);
      air(d + .085, 2070, 590, .061, .18 * strength, .002);
      tone(d + .083, 530 * rate, .056, .073 * strength, 245, "triangle");
    }
    function glass(d, f, volume, length = .65) {
      tone(d, f, length, volume);
      tone(d, f * 2.71, length * .34, volume * .19);
      tone(d + .032, f * 1.006, length * .68, volume * .27, f, "sine", .018);
    }
    function bubbles(d) {
      [330, 460, 295, 575, 710].forEach((f, i) => {
        const at = d + i * .057 + Math.random() * .016;
        tone(at, f, .09, .11, f * 1.84);
        air(at, 630, 1900, .06, .08, .004);
      });
    }
    function rush(d) {
      air(d, 240, 1710, .37, .43, .135);
      air(d + .09, 1340, 220, .34, .29, .061);
      tone(d, 74, .32, .13, 169, "triangle", .114);
    }
    function impact(d) {
      wood(d, .9, .79);
      tone(d, 192, .34, .31, 51);
      air(d, 1100, 170, .29, .39, .004);
    }

    switch (name) {
      case "tap":
        wood(0, .54, 1.32);
        break;
      case "select":
        slide(0, .62);
        glass(.035, 1046.5, .062, .23);
        break;
      case "error":
        tone(0, 277, .13, .14, 212, "triangle");
        tone(.083, 208, .16, .14, 165, "triangle");
        break;
      case "draw":
        slide(0, 1);
        slide(.063, .68);
        break;
      case "play":
        slide(0, .8);
        wood(.088, 1);
        tone(.086, 161, .25, .22, 82);
        glass(.112, 784, .063, .41);
        break;
      case "mix":
        bubbles(0);
        air(.09, 610, 2900, .46, .16, .18);
        glass(.23, 880, .095);
        glass(.312, 1318.5, .074);
        break;
      case "clash":
        rush(0);
        break;
      case "hit":
        impact(0);
        break;
      case "break":
        air(0, 3200, 370, .38, .32, .007);
        [1568, 1175, 987.8, 659.3, 392].forEach((f, i) => glass(i * .051, f, .068, .37));
        break;
      case "skill":
        bubbles(0);
        rush(.126);
        [392, 587.3, 784, 1175, 1568].forEach((f, i) => glass(.046 + i * .065, f, .086));
        impact(.362);
        [146.8, 220, 293.7, 440].forEach((f, i) => tone(.39 + i * .02, f, 1.08, .1, f, "triangle", .06));
        glass(.485, 880, .12, 1.15);
        break;
      case "turn":
        slide(0, .57);
        glass(.02, 587.3, .086, .34);
        glass(.118, 880, .094, .48);
        break;
      case "start":
        rush(0);
        wood(.17, .81);
        [293.7, 440, 587.3, 880].forEach((f, i) => glass(.17 + i * .06, f, .12, .8));
        break;
      case "win":
        rush(0);
        [392, 493.9, 587.3, 784, 1175].forEach((f, i) => glass(.1 + i * .113, f, .145, .89));
        [196, 293.7, 392, 493.9].forEach(f => tone(.55, f, 1.21, .092, f, "triangle", .026));
        glass(.78, 1568, .062, .91);
        break;
      case "lose":
        air(0, 1340, 230, .69, .19, .064);
        [440, 349.2, 293.7].forEach((f, i) => glass(.044 + i * .21, f, .122, .94));
        tone(.465, 147, 1.12, .14, 146.8, "triangle", .035);
        break;
    }
  }

  return { unlock, play, mute, destroy };
}
