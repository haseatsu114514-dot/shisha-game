// 本編と同じ梱包音源・復号キャッシュ・音量補正を使う。曲の速さは変えない。
import {
  SE, createDesertRideSe, desertZapGap, playBgm, requestedBgm,
  silenceBgm, stopBgm, unlockAudio,
} from "../../js/core/audio.js";
import { SPEED } from "../../js/minigames/desert-ride-model.js";

const tracks = { practice: "bgm_ethnic12", noor: "bgm_ethnic08", naru: "bgm_ethnic05" };
const landingGain = { perfect: .6, good: .45, hop: .28, bounce: .22 };

export function createSound() {
  const se = createDesertRideSe();
  let muted = false, paused = false, track = null, release = null;
  let nextMotion = 0, zapAt = 0, half = 0, carving = 0, hopping = false;

  // タッチ操作からも呼ぶ。iOSの再生待ちや音声割り込みからの復帰は共通処理に任せる。
  function unlock() {
    if (!muted && !paused) unlockAudio({ warm: false });
  }

  function sync() {
    if (muted || paused) {
      se.stop();
      if (track && requestedBgm() === track) release ??= silenceBgm();
      return;
    }
    release?.();
    release = null;
    unlock();
    if (track) {
      playBgm(track);
      if (!se.isReady()) void se.ready();
    }
  }

  function stop() {
    se.stop();
    if (track && requestedBgm() === track) stopBgm(0);
    release?.();
    release = track = null;
    paused = false;
  }

  function start(who) {
    stop();
    track = tracks[who];
    half = carving = nextMotion = 0;
    hopping = false;
    zapAt = .4;
    sync();
  }

  function cue(name) {
    if (muted || paused) return;
    switch (name) {
      case "select": SE.select(); break;
      case "back": SE.cancel(); break;
      case "count": SE.count(); break;
      case "go": SE.perfect(); break;
      case "finish": SE.reelWin(); break;
      case "win": se.play("goal", .7); break;
      case "lose": se.cue("overtaken", { gain: .5 }); break;
    }
  }

  function event(e) {
    if (e.kind === "finish") se.stop();
    if (muted || paused) return;
    switch (e.kind) {
      case "jump": se.play("jump", .45); break;
      case "land":
        se.play("land", landingGain[e.grade] ?? .36);
        if (e.grade === "perfect") SE.just();
        else if (e.grade === "good") SE.good();
        break;
      case "trick": SE.chain(e.half); break;
      case "fall": se.play("fall", .7, .76); break;
      case "near": se.play("near", .4, 1 + .3 * (e.closeness ?? .5)); break;
      case "smash": se.play("smash", .55); break;
      case "carve": se.cue("carve", { n: ++carving }); break;
      case "flow": se.play("carve", .38, 1.2); break;
      case "gaugeFull": se.play("thunder", .5); zapAt = e.t + .6; break;
      case "boost": se.play("boost", .5); break;
      case "recover": se.play("boost", .55, 1.16); break;
    }
  }

  function update(g) {
    if (muted || paused || !track || g.finished || !g.t) return;
    if (!g.carving) carving = 0;
    if (!hopping && g.airKind === "hop") se.play("jump", .28, 1.18);
    hopping = g.airKind === "hop";
    const turns = Math.floor(Math.abs(g.rot) * 2);
    if (turns > half) se.cue("spin", { n: turns });
    half = turns;
    // 音量変化は共通のループ側で補間。毎フレームの予約を避ける。
    if (g.t < nextMotion) return;
    nextMotion = g.t + .05;
    if (g.boostT > 0 || g.gauge < .1) zapAt = g.t + .35;
    else if (g.t >= zapAt) {
      se.zap(g.gauge);
      zapAt = g.t + desertZapGap(g.gauge);
    }
    se.motion({
      speed: g.speed / SPEED.max,
      grounded: g.air <= 0 && g.fallT <= 0,
      carve: g.inFlow || g.carving ? 1 : Math.abs(g.vx),
      boost: Math.min(1, g.boostT * 2),
    });
  }

  return {
    unlock, start, stop, cue, event, update,
    pause() { paused = true; sync(); },
    resume() { paused = false; sync(); },
    mute(value) { muted = value; sync(); },
    destroy() { stop(); se.dispose(); },
  };
}
