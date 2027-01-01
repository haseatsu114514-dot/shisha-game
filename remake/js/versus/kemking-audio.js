// 筐体ごとに出力を分け、予約済みの音もスキップ・終了時に切る。
export function cabinetAudio() {
  let ctx, bus, noise;
  function stop() {
    bus?.disconnect();
    bus = null;
  }
  function play(cue) {
    try {
      ctx ??= new AudioContext();
      if (ctx.state === "suspended") ctx.resume().catch(() => {});
      if (!bus) {
        bus = ctx.createGain();
        bus.connect(ctx.destination);
      }
      const now = ctx.currentTime;
      function note(hz, end, duration, volume, delay = 0, type = "sine") {
        const t = now + delay;
        const gain = ctx.createGain();
        gain.connect(bus);
        gain.gain.setValueAtTime(0, t);
        gain.gain.linearRampToValueAtTime(volume, t + .005);
        gain.gain.exponentialRampToValueAtTime(.0001, t + duration);
        const osc = ctx.createOscillator();
        osc.type = type;
        osc.frequency.setValueAtTime(hz, t);
        osc.frequency.exponentialRampToValueAtTime(end, t + duration * .55);
        osc.connect(gain);
        osc.start(t);
        osc.stop(t + duration);
      }
      function hiss(hz, duration, volume, delay = 0) {
        if (!noise) {
          noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
          const samples = noise.getChannelData(0);
          for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
        }
        const src = ctx.createBufferSource(), filter = ctx.createBiquadFilter(), gain = ctx.createGain();
        src.buffer = noise;
        filter.type = "bandpass";
        filter.frequency.value = hz;
        const t = now + delay;
        gain.gain.setValueAtTime(0, t);
        gain.gain.linearRampToValueAtTime(volume, t + duration * .16);
        gain.gain.exponentialRampToValueAtTime(.0001, t + duration);
        src.connect(filter).connect(gain).connect(bus);
        src.start(t, 0, duration);
      }
      switch (cue) {
        case "click":
          hiss(3600, .048, .48);
          note(920, 270, .075, .22);
          break;
        case "coin":
          note(1530, 1530, .24, .12, .055);
          note(2350, 2350, .36, .09, .127);
          note(3210, 3210, .19, .05, .127);
          break;
        case "free":
          note(392, 784, .24, .14, .05, "triangle");
          break;
        case "call": // 採用音声が届いたらこの呼出音を差し替える。
          [659, 880, 1175, 1047].forEach((f, i) =>
            note(f * .95, f, i === 3 ? .42 : .19, .16, i * .118, "triangle"));
          break;
        case "drive":
          note(235, 82, .22, .36);
          hiss(1300, .12, .52);
          note(530, 165, .14, .21, .057, "triangle");
          break;
        case "bubble":
          note(410, 1080, .16, .25);
          note(550, 1560, .14, .18, .065);
          break;
        case "puff":
          hiss(1460, .35, .68);
          note(820, 370, .21, .2);
          break;
        case "roller":
          for (let i = 0; i < 8; i++)
            note(260 + i * 35, 530, .106, .07, i * .045, "triangle");
          break;
        case "paper":
          hiss(3900, .28, .36);
          hiss(2200, .19, .24, .095);
          break;
        case "stop":
          note(385, 110, .15, .28);
          hiss(1800, .07, .38);
          break;
        case "common":
          hiss(2100, .09, .35);
          note(440, 140, .11, .2);
          note(784, 784, .36, .12, .044);
          note(1175, 1175, .55, .1, .145);
          break;
        case "rare":
          note(290, 68, .35, .45);
          hiss(1800, .19, .48);
          note(2093, 2093, 1.08, .13);
          note(3136, 3136, .66, .055);
          [784, 1047, 1319].forEach((f, i) =>
            note(f, f, .72, .18, .074 + i * .124, "triangle"));
          break;
      }
    } catch { /* 音声非対応でも演出を続ける。 */ }
  }
  return { play, stop, destroy() { stop(); ctx?.close().catch(() => {}); } };
}
