// 本編と同じ梱包音源・復号キャッシュ・音量補正を使う。曲の速さは変えない。
import {
  SE, createDesertRideSe, desertZapGap, playBgm, requestedBgm,
  silenceBgm, stopBgm, unlockAudio,
} from "../../js/core/audio.js";
import { BOOST, JUMP, SPEED, rivalAt } from "./race.js";

const titleTrack = "bgm_sand_title";
const tracks = { practice: "bgm_ethnic12", noor: "bgm_sand_noor", naru: "bgm_sand_naru" };
const landingGain = { perfect: .49, good: .4, hop: .24, bounce: .2 };

export function createSound() {
  const se = createDesertRideSe();
  let muted = false, paused = false, track = null, release = null;
  let nextMotion, zapAt, half, carving, diving, fullSpeed, lead, passAt, lastBrace;
  let lastBolt, streak;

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
    if (track) {
      unlock();
      playBgm(track);
      if (track !== titleTrack && !se.isReady()) void se.ready();
    }
  }

  function stop() {
    se.stop();
    if (track && requestedBgm() === track) stopBgm(0, { cancelDownload: true });
    release?.();
    release = track = null;
    paused = false;
  }

  // タイトル（メニュー）では専用のタイトル曲（Suno生成・オーナー採用）を流す。
  // レース中の相手別BGM（tracks）はオーナー指定で現行のまま。レースが始まると start() が切り替える。
  function menu() {
    stop();
    track = titleTrack;
    sync();
  }

  function start(who) {
    stop();
    track = tracks[who];
    half = carving = nextMotion = lead = 0;
    diving = fullSpeed = false;
    lastBrace = -1;
    lastBolt = -2;
    streak = 0;
    passAt = 3;
    zapAt = .4;
    sync();
  }

  function cue(name, count = 3) {
    if (name === "photo" || name === "finish" || name === "win" || name === "lose") se.stop();
    if (muted || paused) return;
    switch (name) {
      case "select": SE.select(); break;
      case "back": SE.cancel(); break;
      case "count":
        SE.tick();
        SE.kujiNote((3 - count) * 2);
        break;
      case "go": SE.hit(); SE.perfect(); SE.swish(); break;
      case "finish": SE.reelWin(); break;
      case "photo": SE.swish(); break;
      case "pulse": SE.stamp(); break;
      case "shutter": SE.shutter(); break;
      case "win": se.play("goal", .7); break;
      case "lose": se.cue("overtaken", { gain: .5 }); break;
    }
  }

  // 回転と着地は同時に得点する。低い接地音に重ねる成功音は一つに絞る。
  function land({ grade, combo, trick: spin }) {
    const trick = spin?.half ?? 0;
    const big = grade === "perfect" && trick >= 2;
    se.play("land", big ? .62 : landingGain[grade] ?? .35, big ? .84 : grade === "hop" ? 1.18 : 1);
    if (grade === "perfect" || trick >= 2) SE.hit();
    if ((big && trick >= 4) || (combo && combo % 10 === 0)) SE.kujiRare();
    else if (big || trick >= 4) SE.twinkle();
    else if (trick >= 2 || (combo && combo % 5 === 0)) SE.slotBonus();
    else if (grade === "perfect") SE.just();
    else if (trick || grade === "good") SE.chain(combo || trick);
  }

  function event(e) {
    if (muted || paused) return;
    switch (e.kind) {
      case "jump": se.play("jump", .42); SE.swish(); break;
      case "hop": se.play("jump", .24, 1.2); break;
      case "brace":
        if (e.t - lastBrace > .18) SE.tick();
        lastBrace = e.t;
        break;
      case "land": land(e); break;
      case "fall":
        se.play("fall", .62, .76);
        if (e.reason === "rock") SE.crack();
        else SE.stamp();
        break;
      case "near":
        if (e.closeness > .75) SE.swish();
        if (e.combo && e.combo % 5 === 0) SE.chain(e.combo);
        else se.play("near", .34, 1 + .32 * (e.closeness ?? .5));
        break;
      case "smash":
        se.play("smash", .55, e.size === "small" ? 1.16 : .89);
        if (e.combo && e.combo % 5 === 0) SE.chain(e.combo);
        break;
      case "carve": se.cue("carve", { n: ++carving, gain: .24 }); break;
      case "bolt":
        // 一列の稲妻を続けて取るたびに、一音ずつ高く。加速延長の時だけ放電音を重ねる。
        streak = e.t - lastBolt < 1.2 ? Math.min(streak + 1, 3) : 0;
        lastBolt = e.t;
        zapAt = e.t + .85;
        SE.mixGram(.2 + .22 * streak);
        if (e.extended > 0) se.play("zap1", .18, 1 + .14 * streak);
        break;
      case "flow":
        se.play("carve", .26, 1.28);
        SE.pugo();
        SE.swish();
        break;
      case "gaugeFull": se.play("thunder", .43); zapAt = e.t + .75; break;
      case "boost":
        se.play("boost", .48);
        SE.kujiCharge(.42);
        break;
      case "recover":
        se.play("boost", .5, 1.16);
        se.cue("overtake", { gain: .37 });
        break;
      case "boostEnd":
        if (e.reason === "edge") se.cue("boostShort");
        else SE.steamSlash(false);
        break;
    }
  }

  function update(g) {
    if (muted || paused || !track || g.finished || !g.t) return;
    if (!g.carving) carving = 0;
    const turns = Math.floor(Math.abs(g.rot) * 2);
    if (turns > half) {
      // 半回転ずつ音階を上がり、一周したところで風が抜ける。
      SE.kujiNote(Math.min(10, turns * 2 - 1));
      if (turns % 2 === 0) SE.swish();
    }
    half = turns;
    const dive = g.airKind === "big" && g.air <= JUMP.landingWindow;
    if (dive && !diving) SE.steamSlash(false);
    diving = dive;
    const top = g.boostT > 0 && g.speed >= SPEED.boost - 1;
    if (top && !fullSpeed) SE.swish();
    fullSpeed = top;

    // 音量変化は共通のループ側で補間。毎フレームの予約を避ける。
    if (g.t < nextMotion) return;
    nextMotion = g.t + .05;
    if (g.rival && g.rivalFinishT === null) {
      const gap = g.z - rivalAt(g.rival, g.rivalClock).z;
      // 並走中のごく短い順位変化では鳴らさない。
      if (Math.abs(gap) > 1.6) {
        if (lead && lead !== Math.sign(gap) && g.t >= passAt) {
          se.cue(gap > 0 ? "overtake" : "overtaken", { gain: .38 });
          passAt = g.t + 1.4;
        }
        lead = Math.sign(gap);
      }
    }
    if (g.boostT || g.air || g.fallT || g.gauge < BOOST.minGauge) zapAt = g.t + .5;
    else if (g.t >= zapAt) {
      se.zap(g.gauge * .7);
      zapAt = g.t + Math.max(.85, desertZapGap(g.gauge));
    }
    // 斜面ではスピードに合わせて板と風の音程も上げる。頂点で風を絞り、着地前に戻す。
    const speed = g.speed / SPEED.max;
    const airborne = g.airKind === "big";
    const descent = airborne ? Math.max(0, 1 - 2 * g.air / g.airTotal) : 0;
    const rush = airborne ? .65 + .9 * descent : 1;
    se.motion({
      speed: speed * rush,
      grounded: g.air <= 0 && g.fallT <= 0,
      carve: g.inFlow || g.carving ? 1 : Math.abs(g.vx),
      boost: Math.max(g.inFlow ? .32 : 0, Math.min(1, g.boostT * 2.5)) * Math.min(1, speed, rush),
    });
  }

  return {
    unlock, start, stop, menu, cue, event, update,
    pause() { paused = true; sync(); },
    resume() { paused = false; sync(); },
    mute(value) { muted = value; sync(); },
    destroy() { stop(); se.dispose(); },
  };
}
