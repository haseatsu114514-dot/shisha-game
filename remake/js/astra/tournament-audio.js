// 大会試遊の音。再生と先読みは本編と同じ AudioContext・音量設定・録音キャッシュを使う。
import {
  SE, loadSeBuffer, recordedVoice, preloadBgm, playBgm, requestedBgm, stopBgm, bgmDuckLevel, duckBgm,
} from "../core/audio.js";
import { config } from "../core/state.js";

const WAIT = "bgm_tournament_wait", FINAL = "bgm_result_emotional";
const RUSH = "versus/rush.mp3", LAMP = "versus/arc.mp3", CREST = "versus/crest.mp3";
const PAPER = "ui_card.wav", PLUCK = "ui_cursor.wav", CHORD = "ui_decide.wav";
const DRUM = "axe_throw/cue_drum.wav", CROWD = "crowd_applause_01.mp3";
const BRASS = "kuji/finale.mp3", GLASS = "kuji/prism.mp3";
const FILES = [RUSH, LAMP, CREST, PAPER, PLUCK, CHORD, DRUM, CROWD, BRASS, GLASS];

// 会場曲のソ・レを軸に、開票が進むほど弦の高さを上げる。カーソル音の原音はミ。
const NOTES = [392, 440, 523, 587, 784, 880, 1047, 1175];
const step = (index, max) => Math.max(0, Math.min(max, Math.floor(index) || 0));
const audible = () => !document.hidden && document.documentElement.dataset.rotateGuard !== "true"
  && !config.mute && !config.muted && config.seVolume > 0;

export function createTournamentAudio() {
  const voices = new Set();
  let started = false, ended = false, closed = false;
  let previous, previousLevel, lastVote, lastScore, lastSpot, lastJudge;
  let voteVoice, stopRoll, release;
  const playing = () => started && !closed && !ended && audible();

  // 遅れて届いた録音を別の判定にかぶせない。未読込の合図だけ本編の合成音で補う。
  function play(file, gain, rate = 1, delay = 0) {
    const voice = recordedVoice(file, { gain, rate, delay });
    if (voice) {
      voices.add(voice);
      voice.source.addEventListener("ended", () => voices.delete(voice), { once: true });
    }
    return voice;
  }
  function stopDrum() {
    stopRoll?.();
    stopRoll = null;
  }
  function quiet() {
    stopDrum();
    for (const voice of voices) voice.stop(.025);
    voices.clear();
    voteVoice = null;
  }
  function interruption() {
    if (document.hidden || document.documentElement.dataset.rotateGuard === "true") quiet();
  }
  function warm() {
    if (closed || ended) return;
    if (!started) void preloadBgm(WAIT);
    if (audible()) return Promise.all(FILES.map(loadSeBuffer));
  }

  return {
    warm,
    start() {
      if (closed || (started && !ended)) return;
      // 「再生」で同じ発表をやり直すとき、表彰曲のフェードと拍手を次の周に残さない。
      if (ended) {
        clearTimeout(release);
        quiet();
        ended = false;
      } else {
        previous = requestedBgm();
        previousLevel = bgmDuckLevel();
      }
      started = true;
      lastVote = lastScore = lastSpot = lastJudge = -Infinity;
      document.addEventListener("visibilitychange", interruption);
      document.addEventListener("rotateguardchange", interruption);
      playBgm(WAIT);
      duckBgm(.74, 420);
      void warm();
      void preloadBgm(FINAL);
      if (audible() && !play(DRUM, .64, .94)) SE.stamp();
    },
    judge(index = 0) {
      const now = performance.now();
      if (!playing() || now - lastJudge < 75) return;
      stopDrum();
      lastJudge = now;
      if (!play(RUSH, .19, .91 + step(index, 2) * .11)) SE.swish();
      play(PAPER, .6, 1.14, .075);
    },
    spotlight(index = 0) {
      const now = performance.now();
      if (!playing() || now - lastSpot < 105) return;
      lastSpot = now;
      if (!play(LAMP, .19, .94 + step(index, 3) * .09)) SE.tick();
    },
    roll(seconds = .8) {
      if (!playing() || !(seconds > 0)) return;
      stopDrum();
      // 長押しや早送りでも予約は一組まで。次の開票・確定が来た瞬間に止める。
      stopRoll = SE.drumroll(Math.min(2, seconds));
    },
    vote(count = 1, mine = false) {
      const now = performance.now();
      if (!playing() || now - lastVote < 90) return;
      stopDrum();
      lastVote = now;
      const i = step(count - 1, NOTES.length - 1);
      voteVoice?.stop(.012);
      voteVoice = play(PLUCK, mine ? .37 : .235, NOTES[i] * (mine ? 1.5 : 1) / 1318);
      if (!voteVoice) SE.kujiNote(mine ? i + 2 : i);
    },
    score(index = 0) {
      const now = performance.now();
      if (!playing() || now - lastScore < 155) return;
      stopDrum();
      lastScore = now;
      voteVoice?.stop(.018);
      if (!play(CHORD, .55, [587, 784, 1047, 1175][step(index, 3)] / 1109)) SE.good();
    },
    // 中間発表の後は調整へ。別の画面が既に曲を替えていたら、その曲を優先する。
    leave() {
      if (!started || closed || ended) return;
      started = false;
      quiet();
      if (requestedBgm() !== WAIT) return;
      if (!previous) return stopBgm(.25);
      playBgm(previous, { resumeFading: true });
      duckBgm(previousLevel, 140);
    },
    result(place) {
      if (closed || ended) return;
      ended = true;
      quiet();
      const champion = place === 1, podium = champion || place === 2 || place === 3;
      playBgm(FINAL);
      if (!audible()) return;
      // 表彰曲の冒頭はニ長調。金管はヘから短三度下、グラスはハから全音上へ移調。
      duckBgm(.32, 180);
      release = setTimeout(() => {
        if (!closed && requestedBgm() === FINAL) duckBgm(1, 600);
      }, champion ? 2670 : podium ? 1050 : 620);
      if (champion) {
        play(CREST, .32);
        if (!play(BRASS, .83, 2 ** (-3 / 12))) SE.levelUp(true);
      } else if (podium) {
        play(DRUM, .45, 1.06);
        if (!play(GLASS, .67, 2 ** (2 / 12))) SE.levelUp();
      } else {
        if (!play(PLUCK, .29, 440 / 1318)) SE.good();
        play(PLUCK, .22, 294 / 1318, .19);
      }
      if (podium) play(CROWD, champion ? .93 : .61, 1, .12);
    },
    stop() {
      if (closed) return;
      closed = true;
      document.removeEventListener("visibilitychange", interruption);
      document.removeEventListener("rotateguardchange", interruption);
      clearTimeout(release);
      quiet();
      if ((ended || started) && requestedBgm() === (ended ? FINAL : WAIT)) stopBgm(.25);
    },
  };
}
