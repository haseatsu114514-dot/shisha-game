// 音。BGM は実ファイル（assets/audio/bgm）を優先し、まだ無い曲（大会など）は
// WebAudio で代用する。手元・UIのSEは録音を優先し、未読込・取得失敗時は合成で補う。
import { config } from "./state.js";
import { bgmUrl } from "./data.js";

let ctx = null;
let master = null;
let seBus = null;
let bgmBus = null;
let audioUnlocked = false;
let lastPhoneReceiveAt = -Infinity;
let lastCoalEmberAt = -Infinity;
let rainPlace = null;
let rainLoop = null;
let rainDuck = false;
let noiseBuffer = null;
let bgmDuck = 1;
let bgmPaused = false;
let bgmSilences = 0;
let uiSilences = 0;
const seBuffers = new Map();
const seLoads = new Map();
const seRetryAt = new Map();
const seVoices = new Set();
const activePulls = new Set();
const lastVariant = new Map();
const SE_ROOT = "../assets/audio/se/";
const isUiSe = (file) => file.startsWith("ui_");
// 実際の再生ゲインを含む波形を、既定SE音量で測って求めた補正倍率。
// K特性付き50msの音量とピークで調整し、静かな背景音や連打する操作音は控えめにする。
const RECORDED_SE_GAIN = Object.freeze({
  "axe_throw/bounce.wav": 0.91,
  "axe_throw/call.wav": 0.9,
  "axe_throw/cue_clear.wav": 0.56,
  "axe_throw/cue_drum.wav": 0.83,
  "axe_throw/drop.wav": 0.78,
  "axe_throw/hit_1.wav": 0.66,
  "axe_throw/hit_2.wav": 0.62,
  "axe_throw/hit_3.wav": 0.85,
  "axe_throw/killshot.wav": 0.52,
  "axe_throw/stop.wav": 1.25,
  "axe_throw/throw.wav": 0.54,
  "camel_race/count_bleep.bgm": 0.78,
  "camel_race/crowd_applause.wav": 1.67,
  "camel_race/fanfare_trumpet.bgm": 2.51,
  "camel_race/good_confirm.wav": 1.44,
  "camel_race/grunt_camel.wav": 1.69,
  "camel_race/hoof_gallop.wav": 1.83,
  "camel_race/miss_error.wav": 3.23,
  "camel_race/overtake_whoosh.wav": 1.93,
  "camel_race/perfect_confirm.wav": 1.52,
  "camel_race/place_jingle.wav": 2.79,
  "camel_race/spurt_horn.wav": 1.62,
  "camel_race/stamp_drop.wav": 1.72,
  "camel_race/start_cracker.wav": 2.39,
  "camel_race/whip_complete.wav": 2.61,
  "camera_shutter.wav": 1.83,
  "cat_mew_01.wav": 0.78,
  "cat_mew_02.wav": 1.12,
  "coal_grab_01.wav": 8.34,
  "coal_grab_02.wav": 9.45,
  "coin_01.wav": 0.83,
  "coin_02.wav": 1.2,
  "crowd_applause_02.mp3": 1.16,
  "desert_ride/boost_loop.wav": 1.35,
  "desert_ride/boost_rush.wav": 1.23,
  "desert_ride/carve_sand.bgm": 1.99,
  "desert_ride/countdown_bleeps.bgm": 0.49,
  "desert_ride/drop_soft.bgm": 1.77,
  "desert_ride/goal_fanfare.bgm": 1.97,
  "desert_ride/jump_videogame.bgm": 2.23,
  "desert_ride/slide_sand.bgm": 3.05,
  "desert_ride/smash_pot.bgm": 1.48,
  "desert_ride/thunder_full.wav": 3.04,
  "desert_ride/ui_confirm.bgm": 1.38,
  "desert_ride/ui_pluck.bgm": 3.59,
  "desert_ride/wind_ambience.bgm": 2.83,
  "desert_ride/zap_1.wav": 2.39,
  "desert_ride/zap_2.wav": 2.11,
  "desert_ride/zap_3.wav": 1.75,
  "door_open.wav": 1.19,
  "fire_crackle_02.wav": 1.62,
  "fire_crackle_03.wav": 1.29,
  "foil_puncture.wav": 12.14,
  "glass_break.wav": 0.89,
  "hms_knock_01.wav": 4.32,
  "hms_knock_02.wav": 4.83,
  "item_get.wav": 0.68,
  "lime_glass.wav": 1.19,
  "minigame/axe_cheer.wav": 0.77,
  "minigame/axe_lose.wav": 0.56,
  "minigame/axe_win.wav": 0.8,
  "morning_birds.mp3": 0.68,
  "pakki_bonus_reg.mp3": 1.31,
  "shop_bell.wav": 1.75,
  "trpg/die_throw_01.wav": 2.09,
  "trpg/die_throw_02.wav": 2.81,
  "trpg/jingle_success.wav": 1.76,
  "trpg/page_flip_01.wav": 3.93,
  "trpg/page_flip_02.wav": 3.87,
  "ui_back.wav": 1.53,
  "ui_card.wav": 0.7,
  "ui_click.wav": 1.49,
  "ui_cursor.wav": 3.75,
  "ui_decide.wav": 1.45,
  "ui_jingle.wav": 1.36,
  "ui_save.wav": 0.76,
  "ui_select.wav": 1.97,
  "ui_whoosh.wav": 0.36,
  "water_draw.wav": 3,
  "water_end.wav": 4.54,
  "water_loop.wav": 1.63,
});

const RECORDED_SE = {
  click: { files: ["ui_click.wav"], gain: .3 },
  textAdvance: { files: ["text_advance.wav"], gain: .09, minGap: .11 },
  select: { files: ["ui_select.wav"], gain: .3 },
  uiCursor: { files: ["ui_cursor.wav"], gain: .22 },
  uiDecide: { files: ["ui_decide.wav"], gain: .3 },
  cancel: { files: ["ui_back.wav"], gain: .3 },
  whoosh: { files: ["ui_whoosh.wav"], gain: .35 },
  jingle: { files: ["ui_jingle.wav"], gain: .4 },
  reelBigBonus: { files: ["pakki_bonus_big.mp3"], gain: 1 },
  reelRegBonus: { files: ["pakki_bonus_reg.mp3"], gain: 1 },
  // 章タイトルコール（2026-12-01 オーナー「章のタイトルコールだけど効果音とか出現の仕方とかなんかしょぼい」）。
  // 光の線が走る風→0.5秒で絵が開く「ドン」→1.05秒から章の名前の鈴。縦画面の演出（css/look-vertical.css の .vt-ct）と同じ時刻で組んだ自作の合成音。
  // 第1章（ch1Title）もほかの章（chapterCall）も同じ音。作り方は asset_sources/music/chapter-call-sfx/。
  ch1Title: { files: ["cue/chapter_call.wav"], gain: .42 },
  chapterCall: { files: ["cue/chapter_call.wav"], gain: .42 },
  // ロード画面の準備完了（同日「ロード完了したらちょっとした効果音流したい」）。何度も聞く所なので小さく短い「シャラン」。
  loadingReady: { files: ["cue/loading_ready.wav"], gain: .25 },
  card: { files: ["ui_card.wav"], gain: .35 },
  phone: { files: ["lime_glass.wav"], gain: .4 },
  doorbell: { files: ["shop_bell.wav"], gain: 1 },
  coalSnip: { files: ["coal_grab_01.wav", "coal_grab_02.wav"], gain: 1 },
  coalPlace: { files: ["hms_knock_01.wav", "hms_knock_02.wav"], gain: 1 },
  foilPunch: { files: ["foil_puncture.wav"], gain: 1 },
  bubbling: { files: ["water_draw.wav"], gain: 1 },
  // 2026-11-11 本編の効果音 第1弾（CC0・OpenGameArt）。出典・切り出し・再生成は asset_sources/music/main-se-20261111/。
  // 耳での確認はオーナーの試聴待ち（remake/audio-preview.html で前の合成音と聴き比べられる）。合わない音はこの行を消せば合成音へ戻る。
  // fit: 呼び出しの秒数（SE.crowd(1.6) など）に合わせ、その後 fit 秒で消す。
  // minGap: この秒数のうちに続けて呼ばれた分は鳴らさない（所持金の増減と店の売り買いが同時にコインを呼んでも1回）。
  crowd: { files: ["crowd_applause_01.mp3", "crowd_applause_02.mp3"], gain: 1, fit: .7 },
  money: { files: ["coin_01.wav", "coin_02.wav"], gain: 1, minGap: .25 },
  parin: { files: ["glass_break.wav"], gain: 1 },
  shutter: { files: ["camera_shutter.wav"], gain: 1 },
  mew: { files: ["cat_mew_01.wav", "cat_mew_02.wav"], gain: 1 },
  crackle: { files: ["fire_crackle_01.wav", "fire_crackle_02.wav", "fire_crackle_03.wav"], gain: 1 },
  affinity: { files: ["heart_bell.wav"], gain: 1 },
  save: { files: ["ui_save.wav"], gain: 1 },
  // 2026-11-13 第2弾（同じ台帳）。扉＝地図から店へ入る時、get＝手に入れた通知、birds＝晴れた朝、page＝レシピ帳・メモ（TRPGのページめくりと同じ録音）。
  door: { files: ["door_open.wav"], gain: 1 },
  get: { files: ["item_get.wav"], gain: 1, minGap: .25 },
  birds: { files: ["morning_birds.mp3"], gain: 1 },
  page: { files: ["trpg/page_flip_01.wav", "trpg/page_flip_02.wav"], gain: 1, minGap: .25 },
  outdoorBirds: { files: ["morning_birds.mp3"], gain: .32 },
  desertWind: { files: ["desert_ride/wind_ambience.bgm"], gain: .27, fit: .5, seconds: 2.5 },
  diceRoll: { files: ["trpg/die_throw_01.wav", "trpg/die_throw_02.wav"], gain: .9 },
  axeImpact: { files: ["axe_throw/hit_1.wav", "axe_throw/hit_2.wav", "axe_throw/hit_3.wav"], gain: .28 },
};
const WATER_LOOP = "water_loop.wav", WATER_END = "water_end.wav";
const INTRO_DRUM = "axe_throw/cue_drum.wav", INTRO_AIR = "ui_whoosh.wav";

const seAllowed = () => audioUnlocked && !!ctx && !document.hidden
  && !config.mute && !config.muted && Number(config.seVolume) > 0;
const seEnabled = () => seAllowed() && ctx.state === "running";

export function loadSeBuffer(file) {
  if (seBuffers.has(file)) return Promise.resolve(seBuffers.get(file));
  if (!ctx?.decodeAudioData || typeof fetch !== "function" || Date.now() < (seRetryAt.get(file) || 0)) return Promise.resolve(null);
  if (!seLoads.has(file)) {
    const load = (async () => {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 5000);
      try {
        const url = SE_ROOT + file;
        const response = await fetch(url, { signal: controller.signal });
        if (!response.ok) throw new Error(`SE HTTP ${response.status}`);
        const raw = await response.arrayBuffer();
        const audio = file.endsWith(".bgm") ? await decryptPackedAudio(raw) : raw;
        const buffer = await ctx.decodeAudioData(audio);
        seBuffers.set(file, buffer);
        return buffer;
      } catch {
        seRetryAt.set(file, Date.now() + 30000);
        return null;
      } finally {
        clearTimeout(timer);
        seLoads.delete(file);
      }
    })();
    seLoads.set(file, load);
  }
  return seLoads.get(file);
}

const allSeFiles = () => [...new Set([...Object.values(RECORDED_SE).flatMap(s => s.files), INTRO_DRUM, WATER_LOOP, WATER_END, "faucet_flow.wav"])];
// タイトル・メニュー・保存の音を先に読む（#3500 D-1）。
const FIRST_SE = ["uiCursor", "uiDecide", "click", "textAdvance", "select", "cancel", "whoosh", "jingle", "ch1Title", "chapterCall", "loadingReady",
  "card", "save"];
let seWarm = null;
const sceneSe = new Set();
let warmAllSe = false;
const seKey = id => String(id || "").replace(/_([a-z])/g, (_, c) => c.toUpperCase());

// 解禁前に場面が決まった時は、初回の操作で読む。解禁後は録音をすぐ用意し、再生時刻は変えない。
function prepareSe(...ids) {
  if (!line) return;
  for (const id of ids) {
    for (const file of RECORDED_SE[seKey(id)]?.files || []) {
      if (seBuffers.has(file)) continue;
      sceneSe.add(file);
      if (seAllowed()) void loadSeBuffer(file);
    }
  }
}

// 回線の順番（core/loading-prefetch.js の lineFree・needNow）。main.js が渡す。
// 録音SEの先読みは、いま要る読み込みが無くなってから1本ずつ。曲は絵の後に取り、録音SEより先に読む（#6012）。
let line = null;
export function shareLine(order) { line = order; }

/** 録音SEを全部、今すぐ読む（音の確認ページ・検査用）。全部読めたら true。 */
export function preloadSe() {
  if (!audioUnlocked) return Promise.resolve(false);
  return Promise.all(allSeFiles().map(loadSeBuffer)).then(buffers => buffers.every(Boolean));
}

/**
 * 最初の操作で先読み。ゲーム進行は待たせず、代用音のあるSEは未読込時に合成で補う。
 * 一度に取りに行くと、同じ時に始まる BGM・場面の素材と回線とデコードを取り合う（遅い回線では5秒の打ち切りで半分ほどが落ちていた）。
 * 画面操作の数本を先に読み、残りは手の空いた時に1本ずつ読む。読み終わる前に鳴らした音は、今までどおりその場で読みに行く。
 */
function warmSe() {
  if (!seAllowed() || seWarm) return;
  const first = [...FIRST_SE.flatMap(id => RECORDED_SE[id].files), INTRO_DRUM, ...sceneSe];
  const idle = () => typeof requestIdleCallback === "function" ? new Promise(resolve => requestIdleCallback(resolve, { timeout: 1000 })) : null;
  seWarm = Promise.all(first.map(loadSeBuffer)).then(async () => {
    // 制作を開くまでは関係ない音を読まない。
    if (line && !warmAllSe) return;
    for (const file of allSeFiles()) {
      if (seBuffers.has(file) || first.includes(file)) continue;
      await idle();
      await line?.lineFree();
      if (!seAllowed()) return;
      await loadSeBuffer(file);
    }
  }).finally(() => { seWarm = null; });
}

export function recordedVoice(file, { gain = 1, rate = 1, loop = false, delay = 0, at, destination = seBus } = {}) {
  if (!seEnabled() || (uiSilences && isUiSe(file)) || !seBuffers.has(file)) return null;
  const source = ctx.createBufferSource(), output = ctx.createGain();
  const level = RECORDED_SE_GAIN[file] ?? 1;
  source.buffer = seBuffers.get(file);
  source.loop = loop;
  source.playbackRate.value = rate;
  output.gain.setValueAtTime(loop ? 0 : gain * level, ctx.currentTime);
  if (loop) output.gain.linearRampToValueAtTime(gain * level, ctx.currentTime + .04);
  source.connect(output).connect(destination);
  const voice = { file, source, output, level, stop(fade = 0) {
    if (!seVoices.has(voice)) return;
    output.gain.cancelScheduledValues(ctx.currentTime);
    output.gain.setValueAtTime(fade ? output.gain.value : 0, ctx.currentTime);
    if (fade) output.gain.linearRampToValueAtTime(0, ctx.currentTime + fade);
    try { source.stop(ctx.currentTime + fade); } catch { /* 終了済み */ }
  } };
  seVoices.add(voice);
  source.onended = () => { seVoices.delete(voice); source.disconnect(); output.disconnect(); };
  source.start(at ?? (delay > 0 ? ctx.currentTime + delay : 0));
  return voice;
}

// 福引専用の配布音源。くじタブで先読みし、共通のSE音量・ミュートに乗せる。
const KUJI_GAIN = Object.freeze({ build: 0.68, rise: 0.60, prism: 0.76, lock: 0.81, rattle: 0.88,
  bell: 0.65, crash: 0.90, fanfare: 0.82, finale: 1 });
const kujiFile = cue => `kuji/${cue}.mp3`;

export function warmKujiAudio() {
  if (!audioUnlocked || config.mute || config.muted || !config.seVolume) return;
  return Promise.all(Object.keys(KUJI_GAIN).map(cue => loadSeBuffer(kujiFile(cue))));
}

export function createKujiAudio() {
  const voices = new Map(), requests = new Map();
  let closed = false;
  return {
    play(cue, rate = 1, gain = 1) {
      if (closed || !seEnabled() || rotateHeld) return;
      const file = kujiFile(cue);
      const start = () => {
        voices.get(cue)?.stop(0.035);
        const voice = recordedVoice(file, { rate, gain: gain * KUJI_GAIN[cue] });
        if (voice) voices.set(cue, voice);
      };
      if (seBuffers.has(file)) { start(); return; }
      // タブを経由しない初回でも間に合った音だけを鳴らす。前の場面の音を遅れて出さない。
      const request = Symbol(), at = performance.now();
      requests.set(cue, request);
      loadSeBuffer(file).then(buffer => {
        if (buffer && !closed && !rotateHeld && requests.get(cue) === request && performance.now() - at < 280) start();
      });
    },
    stop() {
      closed = true;
      for (const voice of voices.values()) voice.stop(0.055);
      voices.clear(); requests.clear();
    },
  };
}

// 裏口の声。録音2種と短い呼び声・トリル・喉鳴りを、その猫の音域で鳴らす。
export function createTetsukoVoices() {
  const files = ["cat_mew_01.wav", "cat_mew_02.wav", "tetsuko/chirrup.wav", "tetsuko/trill.wav", "tetsuko/rumble.wav"];
  const previous = new Map();
  let current = null, request = 0;
  const stop = () => { request++; current?.stop(.06); current = null; };
  return { stop, async play(id, calls, pitch) {
    if (!seEnabled()) return;
    const last = previous.get(id);
    const choices = calls.filter(index => index !== last);
    const index = choices[Math.floor(Math.random() * choices.length)] ?? calls[0];
    const file = files[index];
    const ticket = ++request;
    if (!await loadSeBuffer(file) || ticket !== request || !seEnabled()) return;
    previous.set(id, index); current?.stop(.06);
    current = recordedVoice(file, { gain: .75, rate: pitch * (.96 + Math.random() * .08) });
  } };
}

const rankImpacts = {
  surge: "craft_rank/surge.mp3", leap: "craft_rank/leap.mp3", fall: "craft_rank/fall.mp3",
};

// 次の昇格や作業台の終了時に、直前のコールと読み込み待ちを打ち切る。
export function createCraftRankCue(take) {
  // 通常は昇格時にAliceとEmmaの中間の声、開始時のDに従来のICEを使う。
  const voiceId = take || "blend";
  const rankCallFile = grade => {
    if (!["D", "C", "B", "A", "S", "SS", "SSS"].includes(grade)) return null;
    if (voiceId === "blend") return `craft_rank/${grade === "D" ? "ice" : "ice-blend"}/${grade}.mp3`;
    // original（旧コール）や候補外は直下の録音を使う。
    const folder = ["ice", "edge", "growl"].includes(voiceId) ? voiceId + "/" : "";
    return `craft_rank/${folder}${grade}.mp3`;
  };
  let request = 0, voice = null;
  const stop = () => {
    request++;
    voice?.stop(.04);
    voice = null;
  };
  return {
    stop,
    warm(grade) {
      const file = rankCallFile(grade);
      if (file && seAllowed() && !rotateHeld) return loadSeBuffer(file);
    },
    async play(grade) {
      const file = rankCallFile(grade);
      if (!file) return;
      stop();
      // 初回タップで AudioContext が復帰中でも、デコードを始めておく。
      if (!seAllowed() || rotateHeld) return;
      const token = request, start = performance.now();
      const buffer = await loadSeBuffer(file);
      // 飛び級などで先読みが間に合わなければ、次の操作に遅れて声が重なるのを防ぐ。
      if (!buffer || token !== request || rotateHeld || performance.now() - start > 450) return;
      voice = recordedVoice(file, { gain: .9 });
    },
  };
}

function fadeRecordedVoice(voice, gain, seconds, fade) {
  const end = ctx.currentTime + seconds;
  voice.output.gain.setValueAtTime(gain * voice.level, end);
  voice.output.gain.linearRampToValueAtTime(0, end + fade);
  voice.source.stop(end + fade + .02);
}

function recordedSe(id, sec) {
  if (!seEnabled()) return true; // ミュートや非表示中に代用音へ回さない。
  const { files, gain, fit, seconds } = RECORDED_SE[id];
  if (uiSilences && isUiSe(files[0])) return true;
  const ready = files.filter(file => seBuffers.has(file));
  if (!ready.length) { files.forEach(loadSeBuffer); return false; }
  const choices = ready.filter(file => file !== lastVariant.get(id));
  const file = (choices.length ? choices : ready)[Math.floor(Math.random() * (choices.length || ready.length))];
  lastVariant.set(id, file);
  const voice = recordedVoice(file, { gain });
  // 長さの指定がある呼び出し（歓声など）は、その秒数まで鳴らしてから fit 秒で消す。録音より長い指定は録音の終わりまで。
  const hold = sec > 0 ? sec : seconds;
  if (voice && fit && hold > 0 && hold + fit < voice.source.buffer.duration) fadeRecordedVoice(voice, gain, hold, fit);
  return true;
}

// 砂漠ライド専用の採用音。共通の SE 音量・ミュート・表示状態を使い、画面を閉じたらループを止める。
// 拡張子の無い名前は .bgm（梱包した音）、.wav は自作の合成音をそのまま読む。
// 2026-11-11 オーナー「ビリビリなる効果音とか欲しい、ブースト溜まると」「ブースト時も効果音欲しい、早そうな」:
// ブーストの発進を boost_whoosh（短いシュッ）から boost_rush（ドンッ＋キュイーン＋シュゴーッ）へ替え、ブースト中の風切り boost_loop と、
// 溜まるほど間隔が詰まる放電の「ビリッ」zap_1〜3、満タンの雷 thunder_full を足した（asset_sources/music/desert-ride-boost-sfx/）。
// 同日「ビリビリはなんかバグみたいに聞こえる。わかりやすい雷みたいなビリビリがいい」で、不規則に点滅させたループをやめ、1発ずつの音にした。
const DESERT_SE = Object.freeze({
  slide: "slide_sand", wind: "wind_ambience", jump: "jump_videogame",
  land: "drop_soft", boost: "boost_rush.wav", carve: "carve_sand",
  countdown: "countdown_bleeps", goal: "goal_fanfare", fall: "drop_soft",
  decide: "ui_confirm", cursor: "ui_pluck",
  smash: "smash_pot", near: "ui_pluck", gaugeFull: "gauge_powerup",
  boostLoop: "boost_loop.wav", thunder: "thunder_full.wav",
  zap1: "zap_1.wav", zap2: "zap_2.wav", zap3: "zap_3.wav",
});
const DESERT_SYNTH_GAIN = Object.freeze({
  boostShort: 2.37,
  carve: 1.56,
  overtake: 0.8,
  overtaken: 0.66,
  spin: 1.71,
});

const DESERT_ZAPS = Object.freeze(["zap1", "zap2", "zap3"]);
const DESERT_CUES = Object.freeze(["spin", "overtake", "overtaken", "boostShort", "carve"]);
/**
 * 放電の「ビリッ」の次までの秒数。ゲージが1割を超えると鳴り始め、溜まるほど間隔が詰まる（1割で約1.6秒、満タンで約0.35秒）。
 * 毎回少しずらす（rand は 0〜1）。1割に満たない間は鳴らさない（Infinity）。
 */
export function desertZapGap(charge, rand = Math.random()) {
  if (!(charge >= 0.1)) return Infinity;
  return (1.7 - 1.35 * Math.min(1, charge)) * (0.75 + 0.5 * rand);
}
/** ループの音量（0〜1 の入力から）。boost（ブースト中 1、終わり際に 0 へ）はブースト中の風切り。 */
export function desertLoopLevels({ speed = 0, carve = 0, grounded = false, boost = 0 } = {}) {
  const moving = grounded && speed > 0.1;
  const b = Math.max(0, Math.min(1, boost));
  return {
    slide: { gain: moving ? 0.34 * speed : 0, rate: 0.82 + 0.25 * speed },
    wind: { gain: speed > 0.1 ? 0.14 * Math.max(0, (speed - 0.35) / 0.65) : 0, rate: 0.9 + 0.2 * speed },
    carve: { gain: moving ? 0.18 * Math.min(1, carve) : 0, rate: 1 },
    boostLoop: { gain: 0.2 * b, rate: 1 + 0.08 * b },
  };
}
export function createDesertRideSe() {
  let alive = true;
  const loops = new Map();
  const file = id => `desert_ride/${DESERT_SE[id]}${DESERT_SE[id].includes(".") ? "" : ".bgm"}`;
  const ready = () => Promise.all(Object.keys(DESERT_SE).map(id => loadSeBuffer(file(id))));
  /** 効果音を全部読み終えているか（音を出せない間は読みに行かないので、待つ必要もない）。 */
  const isReady = () => !ctx || Object.keys(DESERT_SE).every(id => seBuffers.has(file(id)));
  let levels = desertLoopLevels();
  let zaps = 0, lastZap = "";
  const cues = [];
  /** rate: 再生の速さ（高さも変わる）。再挑戦の短い合図、かすめの近さ（近いほど高い）に使う。 */
  function play(id, gain = 0.65, rate = 1) {
    if (!alive || !DESERT_SE[id]) return;
    const name = file(id);
    if (seBuffers.has(name)) recordedVoice(name, { gain, rate });
  }
  /**
   * 録音の無い短い合図（合成）。ほかの出来事と同じ音を使い回さない（2026-11-13。それまで、かすめ・半回転・抜いた が同じ音だった）。
   * spin: 空中の半回転の区切り（n 回目ほど高い＝180・360・540 を耳で数えられる）／overtake: 相手を抜いた（上がる2音）／overtaken: 抜かれた（下がる2音）。
   */
  function cue(kind, { n = 1, gain = 0.3 } = {}) {
    if (!alive || !DESERT_CUES.includes(kind)) return;
    cues.push(kind); if (cues.length > 32) cues.shift();
    if (!seEnabled()) return;
    const vol = Math.max(0, Math.min(1, gain)) * 0.5 * (DESERT_SYNTH_GAIN[kind] ?? 1);
    if (kind === "spin") {
      const freq = 640 * (1 + 0.12 * Math.max(1, n));
      tone({ freq, to: freq * 1.3, type: "triangle", dur: 0.07, vol });
    } else if (kind === "overtake") {
      tone({ freq: 660, type: "triangle", dur: 0.09, vol }); tone({ freq: 990, type: "triangle", dur: 0.16, vol: vol * 0.9, delay: 0.08 });
    } else if (kind === "overtaken") {
      tone({ freq: 520, type: "sine", dur: 0.11, vol }); tone({ freq: 390, type: "sine", dur: 0.2, vol: vol * 0.9, delay: 0.1 });
    } else if (kind === "boostShort") {
      tone({ freq: 300, type: "triangle", dur: 0.055, vol });
      tone({ freq: 220, type: "triangle", dur: 0.075, vol: vol * 0.8, delay: 0.055 });
    } else if (kind === "carve") {
      // カービングの刻み（2026-11-25）: 続けて切り込むほど高い、短い上がりの2音（ゲージへ光の粒が飛ぶ「貯まった」の音）。6回目で頭打ち
      const freq = 560 * (1 + 0.08 * (Math.min(6, Math.max(1, n)) - 1));
      tone({ freq, to: freq * 1.18, type: "sine", dur: 0.07, vol });
      tone({ freq: freq * 1.5, type: "triangle", dur: 0.11, vol: vol * 0.7, delay: 0.05 });
    }
  }
  function loop(id, gain, rate = 1) {
    const voice = loops.get(id);
    if (!alive || !seEnabled() || gain <= 0.005) {
      voice?.stop(0.12);
      loops.delete(id);
      return;
    }
    if (!voice || !seVoices.has(voice)) {
      if (!seBuffers.has(file(id))) return;
      loops.set(id, recordedVoice(file(id), { loop: true, gain, rate }));
    } else {
      voice.source.playbackRate.setTargetAtTime(rate, ctx.currentTime, 0.12);
      voice.output.gain.setTargetAtTime(gain * voice.level, ctx.currentTime, 0.12);
    }
  }
  function motion(state = {}) {
    levels = desertLoopLevels(state);
    for (const [id, { gain, rate }] of Object.entries(levels)) loop(id, gain, rate);
  }
  function stop() { for (const voice of loops.values()) voice?.stop(0.12); loops.clear(); levels = desertLoopLevels(); }
  function dispose() { alive = false; stop(); }
  /** 放電の「ビリッ」を1発（3つから前と違うものを選び、高さを少し揺らす）。溜まっているほど大きい。 */
  function zap(charge) {
    if (!alive) return;
    const choices = DESERT_ZAPS.filter(id => id !== lastZap);
    const id = choices[Math.floor(Math.random() * choices.length)];
    lastZap = id; zaps += 1;
    if (seBuffers.has(file(id))) recordedVoice(file(id), { gain: 0.22 + 0.33 * Math.max(0, Math.min(1, charge)), rate: 0.94 + 0.12 * Math.random() });
  }
  /** 今のループの音量と、鳴らした「ビリッ」の数（検査用。音が出せない環境でも、鳴らすつもりの音が分かる）。 */
  const loopLevels = () => ({ ...Object.fromEntries(Object.entries(levels).map(([id, { gain }]) => [id, gain])), zaps, cues: [...cues] });
  return { ready, isReady, play, cue, motion, zap, stop, dispose, loopLevels };
}

// ---------------------------------------------------------------- ミニゲームの仮SE
// 2026-11-10 オーナー依頼「ミニゲーム全般に合う効果音を探して一旦入れて」の仮置き（grok/minigame-audio）。
// 出典・ライセンス（すべてCC0）・加工は asset_sources/music/minigame-se/。差し替えはこの表のファイル名だけ変える。
// 共通のSE音量・ミュート・非表示停止（recordedVoice）に乗せ、未読込・取得失敗の間は既存の合成SE（fallback）で鳴らす。
// 斧投げの実プレイは playAxeSe（AXE_SE・2026-11-11 作り直し）を使い、ここの歓声・勝ち負けの録音と刺さる音の芯（axe_thunk）もそこで使う。以下の録音キューは出典台帳付きの既存素材として保持する。
// TRPGの音（grok/trpg-audio）とは別の表にしてある。
export const MINIGAME_SE = Object.freeze({
  axeThrow: { files: ["minigame/axe_throw.wav"], gain: .7, fallback: "whoosh" },
  axeThunk: { files: ["minigame/axe_thunk_01.wav", "minigame/axe_thunk_02.wav", "minigame/axe_thunk_03.wav"], gain: .85, fallback: "hit" },
  axeDrop: { files: ["minigame/axe_drop.wav"], gain: .75, fallback: null }, // 失敗音は呼び出し側が別に鳴らす
  axeCheer: { files: ["minigame/axe_cheer.wav"], gain: .8, fallback: "perfect" },
  axeWin: { files: ["minigame/axe_win.wav"], gain: .7, fallback: "fanfare" },
  axeLose: { files: ["minigame/axe_lose.wav"], gain: .7, fallback: "miss" },
});
/** あるミニゲームの仮SEを先に読み込む（prefix は "axe" など）。初回操作の後に呼ぶ。 */
export function preloadMinigameSe(prefix = "") {
  if (!audioUnlocked) return Promise.resolve(false);
  const files = Object.entries(MINIGAME_SE).filter(([id]) => id.startsWith(prefix)).flatMap(([, cue]) => cue.files);
  return Promise.all(files.map(loadSeBuffer)).then(buffers => buffers.every(Boolean));
}
/** ミニゲームの仮SEを1回鳴らす。録音が未読込なら読み込みを始め、今回は合成の代用音を鳴らす。 */
export function playMinigameSe(id) {
  const cue = MINIGAME_SE[id];
  if (!cue || !seEnabled()) return;
  const ready = cue.files.filter(file => seBuffers.has(file));
  if (!ready.length) { cue.files.forEach(loadSeBuffer); if (cue.fallback) SE[cue.fallback]?.(); return; }
  const choices = ready.filter(file => file !== lastVariant.get(id));
  const file = (choices.length ? choices : ready)[Math.floor(Math.random() * (choices.length || ready.length))];
  lastVariant.set(id, file);
  recordedVoice(file, { gain: cue.gain });
}

// ラクダレースの採用SE（grok/minigame-sfx-swap）。既存の sfx("hoof") 等の ID は維持し、スロットなど他場面の合成SEは変えない。
// 出典は asset_sources/music/minigame-sfx-swap/。未読込・取得失敗時は従来の合成へ戻す。斧投げの MINIGAME_SE とは別表。
export const CAMEL_RACE_SE = Object.freeze({
  count: { files: ["camel_race/count_bleep.bgm"], gain: .5, fallback: "count" },
  reelLever: { files: ["camel_race/start_cracker.wav"], gain: .7, fallback: "reelLever" },
  hoof: { files: ["camel_race/hoof_gallop.wav"], gain: .5, fallback: "hoof" },
  whoosh: { files: ["camel_race/whip_complete.wav"], gain: .62, fallback: "whoosh" },
  perfect: { files: ["camel_race/perfect_confirm.wav"], gain: .5, fallback: "perfect" },
  good: { files: ["camel_race/good_confirm.wav"], gain: .42, fallback: "good" },
  miss: { files: ["camel_race/miss_error.wav"], gain: .5, fallback: "miss" },
  slotBonus: { files: ["camel_race/spurt_horn.wav"], gain: .55, fallback: "slotBonus" },
  reelWin: { files: ["camel_race/overtake_whoosh.wav"], gain: .55, fallback: "reelWin" },
  fanfare: { files: ["camel_race/fanfare_trumpet.bgm"], gain: .55, fallback: "fanfare" },
  jingle: { files: ["camel_race/place_jingle.wav"], gain: .5, fallback: "jingle" },
  crowd: { files: ["camel_race/crowd_applause.wav"], gain: .5, fallback: "crowd" },
  stamp: { files: ["camel_race/stamp_drop.wav"], gain: .6, fallback: "stamp" },
  grunt: { files: ["camel_race/grunt_camel.wav"], gain: .45, fallback: null },
});
export function preloadCamelRaceSe() {
  if (!audioUnlocked) return Promise.resolve(false);
  const files = Object.values(CAMEL_RACE_SE).flatMap(cue => cue.files);
  return Promise.all(files.map(loadSeBuffer)).then(buffers => buffers.every(Boolean));
}
// gain・rate: 同じ録音を出来事ごとに鳴らし分ける倍率（音量と再生の速さ。2026-11-13 ラクダレース手応え CRF07）。合成の代用音では使わない。
// cut: 鳴らし始めてからこの秒数で音を切る（長い録音の頭だけを使う。0 は切らない。2026-11-13 CRF24）。
export function playCamelRaceSe(id, { gain = 1, rate = 1, cut = 0 } = {}) {
  const cue = CAMEL_RACE_SE[id];
  if (!cue || !seEnabled()) return;
  const ready = cue.files.filter(file => seBuffers.has(file));
  if (!ready.length) { cue.files.forEach(loadSeBuffer); if (cue.fallback) SE[cue.fallback]?.(); return; }
  const choices = ready.filter(file => file !== lastVariant.get("camel:" + id));
  const file = (choices.length ? choices : ready)[Math.floor(Math.random() * (choices.length || ready.length))];
  lastVariant.set("camel:" + id, file);
  const voice = recordedVoice(file, { gain: cue.gain * (Number.isFinite(gain) && gain >= 0 ? gain : 1), rate: Number.isFinite(rate) && rate > 0 ? rate : 1 });
  if (voice && Number.isFinite(cut) && cut > 0) setTimeout(() => voice.stop(0.12), cut * 1000);
}

function syncPulls() { activePulls.forEach(pull => pull.sync()); }
function stopActiveSe() {
  seVoices.forEach(voice => voice.stop());
  stopSlotMusic();
}
document.addEventListener?.("visibilitychange", () => {
  syncPulls();
  if (document.hidden) { stopActiveSe(); versusScore?.stop(); }
  syncRain();
});
// 横持ちの回転ガード中（#2941・core/rotate-guard.js が <html data-rotate-guard> と "rotateguardchange" で知らせる）は、
// 制作の時計と同じく音も止める。効果音・合成BGM・雨は大元の音量を0に、曲のファイルは一時停止し、縦に戻すと同じ所から続ける。
let rotateHeld = document.documentElement?.dataset?.rotateGuard === "true";
document.addEventListener?.("rotateguardchange", () => {
  rotateHeld = document.documentElement?.dataset?.rotateGuard === "true";
  if (master) master.gain.value = rotateHeld ? 0 : 1;
  syncRain();
  if (rotateHeld) {
    stopActiveSe();
    if (currentEl && (currentEl !== reusableBgmEl || reusableTrackActive)) currentEl.pause();
    resetBgmTempo();
  } else if (currentEl && (currentEl !== reusableBgmEl || reusableTrackActive) && !bgmPaused) {
    currentEl.play().catch(() => {});
  }
});

function attachCtx(audioCtx) {
  if (ctx || !audioCtx) return ctx;
  ctx = audioCtx;
  ctx.addEventListener?.("statechange", syncPulls);
  ctx.addEventListener?.("statechange", syncRain);
  master = ctx.createGain();
  master.gain.value = rotateHeld ? 0 : 1;
  master.connect(ctx.destination);
  seBus = ctx.createGain();
  seBus.gain.value = config.mute || config.muted ? 0 : config.seVolume;
  seBus.connect(master);
  bgmBus = ctx.createGain();
  bgmBus.gain.value = config.mute || config.muted || bgmPaused || bgmSilences ? 0 : config.bgmVolume * bgmDuck;
  bgmBus.connect(master);
  return ctx;
}

function ensureCtx() {
  if (ctx) return ctx;
  const AC = window.AudioContext || window.webkitAudioContext;
  return AC ? attachCtx(new AC()) : null;
}

/** 事前解禁済みの AudioContext・再利用する Audio 要素を引き継ぐ（水煙VSの iOS Safari 対策。本編は未使用）。 */
export function adoptBgmPlayer({ context = null, element = null, unlocked = false } = {}) {
  if (context && !ctx) attachCtx(context);
  if (element && !reusableBgmEl) reusableBgmEl = element;
  if (unlocked || ctx?.state === "running") audioUnlocked = true;
}

/**
 * ユーザージェスチャ内で同期的に AudioContext と BGM 要素を解禁・再試行する（水煙VS用・本編は未使用）。
 * resume() の Promise 完了を待たず、ジェスチャの呼び出しスタック内で play() / priming を実行する。
 */
export function syncUnlockBgm({ media = true, prime = null } = {}) {
  audioUnlocked = true;
  const c = ensureCtx();
  if (c && (c.state === "suspended" || c.state === "interrupted")) {
    try {
      if (typeof c.createBuffer === "function" && typeof c.createBufferSource === "function") {
        const source = c.createBufferSource();
        source.buffer = c.createBuffer(1, 1, c.sampleRate || 44100);
        source.connect(c.destination);
        source.start(0);
      }
    } catch { /* 制限環境では resume のみに任せる */ }
  }
  if (media && reusableBgmEl) {
    if (currentEl === reusableBgmEl && reusableTrackActive) {
      const k = currentKey;
      const a = currentEl;
      const seq = bgmPlaySeq;
      const needsPlay = (pendingBgm === k || a.paused) && !a.ended && !!a.src;
      if (needsPlay && bgmEnabled() && !bgmPaused && !rotateHeld && !document.hidden) {
        if (pendingBgm === k) pendingBgm = null;
        if (a.volume === 0 && !elFades.has(a)) a.volume = bgmLevel(k);
        const p = a.play();
        if (p && typeof p.catch === "function") {
          p.catch(() => {
            if (currentEl === a && currentKey === k && bgmPlaySeq === seq) pendingBgm = k;
          });
        }
      }
    } else if (!currentEl && pendingBgm && bgmEnabled()) {
      playBgm(pendingBgm);
      if (!reusableTrackActive) prime?.(reusableBgmEl);
    } else {
      prime?.(reusableBgmEl);
    }
  }
  unlockAudio({ warm: false });
}

/** ユーザー操作で音を解禁し、OSによる中断から同じ曲・位置へ復帰する。warm: false で本編SEの先読みを省く。 */
export function unlockAudio(options) {
  audioUnlocked = true;
  const c = ensureCtx();
  const ready = () => {
    if (c?.state !== "running") return;
    syncRain(); syncPulls();
    // resume() is asynchronous. Read the latest request only after it succeeds;
    // stop/scene changes during unlock must not revive an old title request.
    if (pendingBgm && bgmEnabled()) {
      const k = pendingBgm;
      if (k === currentKey && currentEl && (currentEl !== reusableBgmEl || reusableTrackActive)) {
        pendingBgm = null;
        // play() の拒否は読み込み失敗ではない。次の操作でも同じ曲・位置を使う。
        const a = currentEl;
        const seq = bgmPlaySeq;
        if (!bgmPaused && !rotateHeld && !document.hidden) a.play().catch(() => {
          if (currentEl === a && currentKey === k && bgmPlaySeq === seq) pendingBgm = k;
        });
      } else playBgm(k);
    }
    else if (currentEl?.paused && (currentEl !== reusableBgmEl || reusableTrackActive)
      && currentEl.src && currentEl.readyState >= 2
      && !bgmPaused && !rotateHeld && !document.hidden) {
      // iOSの割込などで要素だけ止まることがある。同じキーのplayBgmは重複を
      // 防ぐため再生し直さないので、次の操作でこの要素をその位置から再開する。
      currentEl.play().catch(() => {});
    }
  };
  if (c && (c.state === "suspended" || c.state === "interrupted")) c.resume().then(ready, () => {});
  else ready();
  if (options?.warm !== false) warmSe();
}

export function applyVolumes({ overrideBgmFade = false } = {}) {
  const muted = config.mute || config.muted;
  if (bgmEnabled() && pendingBgm && !currentEl) playBgm(pendingBgm);
  if (seBus) seBus.gain.value = muted ? 0 : config.seVolume;
  if (versusScore) versusScore.output.gain.value = muted ? 0 : config.bgmVolume * versusHeadroom();
  bgmBus?.gain.cancelScheduledValues?.(ctx.currentTime);
  if (bgmBus) bgmBus.gain.value = muted || bgmPaused || bgmSilences ? 0 : config.bgmVolume * bgmDuck;
  // 本編の設定でBGM音量を確定した後に、会話前の音量から補間するフレームを残さない。
  if (overrideBgmFade && currentEl) elFades.get(currentEl)?.(false);
  if (currentEl && (currentEl !== reusableBgmEl || reusableTrackActive)) currentEl.volume = bgmLevel(currentKey);
  // 曲の切替後もフェード中の旧曲は鳴っている。無音設定を即座に反映し、
  // 予約済みのフレームが音量を戻さないようフェードごと終了する。
  if (muted || !(Number(config.bgmVolume) > 0)) {
    for (const a of retiringBgm.keys()) {
      elFades.get(a)?.(false);
      a.volume = 0;
      a.pause();
      releasePacked(a.src);
      if (a === reusableBgmEl) reusableTrackActive = false;
      retiringBgm.delete(a);
    }
  }
  syncPulls();
  if (muted || !(Number(config.seVolume) > 0)) stopActiveSe();
  syncRain();
}

// 雨はユーザー操作で解放された既存の AudioContext / 効果音バスだけを使う。
export function setRainAmbience(mode = null, place = null, duck = false) {
  const fallback = mode === "outdoor" ? "street" : mode === "indoor" ? "indoor" : null;
  rainPlace = fallback && (Object.hasOwn(RAIN_PLACES, place) ? place : fallback);
  rainDuck = duck;
  syncRain();
}

function rainEnabled() {
  return rainPlace && audioUnlocked && ctx?.state === "running" && Number(config.seVolume) > 0
    && !config.mute && !config.muted && !document.hidden && !rotateHeld;
}

// 観音堂で数える一滴だけは、画面の波紋と同じ合図で鳴らす。
export function playRainDrip() {
  if (rainEnabled()) rainLoop?.drip();
}

function syncRain() {
  if (!rainEnabled()) {
    rainLoop?.stop();
    rainLoop = null;
    return;
  }
  rainLoop ??= createRainLoop();
  rainLoop.update(rainPlace, rainDuck);
}

// 遠雨・路面・手前の一粒。音源は雨の日に初めて合成し、場面を移るたびに作り直さない。
// ゲーム側の抽選に触れない音専用の系列。左右は低いざわめきだけ少し混ぜる。
const RAIN_RATE = 16000;
let rainSeed = 314159;
function rainRandom() {
  rainSeed ^= rainSeed << 13;
  rainSeed ^= rainSeed >>> 17;
  rainSeed ^= rainSeed << 5;
  return (rainSeed >>> 0) / 4294967296;
}

const RAIN_PLACES = {
  street: { far: .28, road: .26, cutoff: 5400, detail: .52, material: "stone", gap: .09 },
  station: { far: .32, road: .21, cutoff: 4750, detail: .38, material: "stone", gap: .14 },
  park:   { far: .31, road: .08, cutoff: 3850, detail: .46, material: "leaf", gap: .12 },
  map:    { far: .23, road: .15, cutoff: 3700, detail: .26, material: "stone", gap: .20 },
  temple: { far: .24, road: .16, cutoff: 4100, detail: .46, material: "stone", gap: .16 },
  cafe:   { far: .16, road: .07, cutoff: 1520, detail: .35, material: "glass", gap: .18 },
  window: { far: .14, road: .05, cutoff: 1310, detail: .27, material: "glass", gap: .27 },
  train:  { far: .19, road: .02, cutoff: 1100, detail: .22, material: "glass", gap: .11 },
  home:   { far: .13, road: .03, cutoff: 1050, detail: .25, material: "sill", gap: .36 },
  indoor: { far: .12, road: .02, cutoff:  870, detail: .12, material: "sill", gap: .55 },
};

function rainBed(ctx, size, pavement) {
  const buffer = ctx.createBuffer(2, size, RAIN_RATE);
  for (let side = 0; side < 2; side++) {
    const data = buffer.getChannelData(side);
    let high = 0, mid = 0, low = 0, bass = 0, splash = 0;
    for (let i = 0; i < size; i++) {
      const w = rainRandom() * 2 - 1;
      high += .64 * (w - high);
      mid += .21 * (w - mid);
      if (pavement) {
        // 粒の密度にむらをつけ、細かい水跳ねだけを残す。
        const hit = rainRandom();
        splash = hit < .052 ? .52 - hit * 8 : splash * .957;
        data[i] = (high - mid) * splash;
      } else {
        low += .061 * (w - low);
        bass += .022 * (w - bass);
        data[i] = .06*w + .13*high + .28*mid + .50*low - .97*bass;
      }
    }
    for (let i = 0; i < 48; i++) {
      data[i] *= i / 48;
      data[size - 1 - i] *= i / 48;
    }
  }
  if (!pavement) {
    const left = buffer.getChannelData(0), right = buffer.getChannelData(1);
    for (let i = 0; i < size; i++) {
      const a = left[i], b = right[i];
      left[i] = .975*a + .22*b;
      right[i] = .975*b + .22*a;
    }
  }
  return buffer;
}

// 石畳、木の葉、ガラス、庇の短い打音。観音堂の軒滴だけは着水後に音程が少し上がる。
function rainImpact(ctx, material) {
  const water = material === "water";
  const noise = material === "leaf" ? .43 : .70;
  const tone = { stone: .05, leaf: .09, glass: .20, sill: .24, water: .50 }[material];
  const pitch = { stone: 2250, leaf: 760, glass: 1170, sill: 530, water: 850 }[material];
  const frequency = pitch * (water ? 1 : .78 + rainRandom() * .44);
  const length = water ? .018 : (material === "leaf" ? .009 : .005) + rainRandom() * .005;
  const decay = Math.exp(-1 / (RAIN_RATE * length));
  const size = Math.round(RAIN_RATE * length * 7);
  const buffer = ctx.createBuffer(2, size, RAIN_RATE);
  const left = buffer.getChannelData(0), right = buffer.getChannelData(1);
  const pan = water ? .37 : .08 + .84 * rainRandom();
  const level = water ? .68 : .12 + .28 * rainRandom() ** 2;
  let ring = 1, phase = 0, last = 0, low = 0;
  for (let i = 0; i < size; i++) {
    phase += 2 * Math.PI * frequency / RAIN_RATE * (water ? 1 + .19 * (1 - ring) : 1);
    last += noise * (rainRandom() * 2 - 1 - last);
    low += .25 * (last - low);
    const v = level * Math.min(i / 4, 1) * ring * ((last - low) * ring + tone * Math.sin(phase));
    left[i] = v * Math.sqrt(1 - pan);
    right[i] = v * Math.sqrt(pan);
    ring *= decay;
  }
  return buffer;
}

let rainBeds;
function createRainLoop() {
  // 長さの異なる二つのループ（合計約1.1MB）。気配は空間移動中も途切れさせない。
  rainBeds ??= [rainBed(ctx, 91367, false), rainBed(ctx, 57853, true)];
  const output = ctx.createGain(), air = ctx.createBiquadFilter();
  output.gain.value = 0;
  output.connect(seBus);
  air.type = "lowpass";
  air.Q.value = -2;
  air.connect(output);
  function layer(destination) {
    const node = ctx.createGain();
    node.gain.value = 0;
    node.connect(destination);
    return node;
  }
  const far = layer(air), road = layer(air), detail = layer(output);
  const active = new Set();
  let scene, quiet, stopped = false;

  function play(buffer, to, delay = 0, loop = false, done) {
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.loop = loop;
    source.connect(to);
    active.add(source);
    source.onended = () => {
      active.delete(source);
      source.disconnect();
      if (!stopped) done?.();
      else if (!active.size) output.disconnect();
    };
    source.start(ctx.currentTime + delay, loop ? rainRandom() * buffer.duration : 0);
  }

  // 近景の音はひとつずつ不規則に。早送りでも次の一粒しか予約しない。
  function scatter() {
    play(rainImpact(ctx, scene.material), detail, scene.gap * rainRandom(), false, scatter);
  }
  play(rainBeds[0], far, 0, true);
  play(rainBeds[1], road, 0, true);

  return {
    update(place, duck) {
      const next = RAIN_PLACES[place] || RAIN_PLACES.indoor;
      if (next === scene && duck === quiet) return;
      const start = !scene;
      scene = next;
      quiet = duck;
      const now = ctx.currentTime;
      far.gain.setTargetAtTime(scene.far, now, .21);
      road.gain.setTargetAtTime(scene.road, now, .16);
      air.frequency.setTargetAtTime(scene.cutoff, now, .15);
      detail.gain.setTargetAtTime(scene.detail, now, .13);
      output.gain.setTargetAtTime(duck ? .12 : .24, now, duck ? .064 : .17);
      if (start) scatter();
    },
    drip() {
      if (scene === RAIN_PLACES.temple) play(rainImpact(ctx, "water"), detail);
    },
    stop() {
      stopped = true;
      const now = ctx.currentTime;
      output.gain.setTargetAtTime(0, now, .02);
      for (const source of active) source.stop(now + .14);
    },
  };
}

// ---------------------------------------------------------------- SE（録音未読込時・演出用の合成）

const SYNTH_SE_GAIN = Object.freeze({
  affinity: 1.11,
  affinityUp: 0.84,
  birds: 1.39,
  boardCommit: 1.44,
  boardLight: 1.12,
  boardSpark: 2.05,
  boing: 1.29,
  burst: 0.51,
  cancel: 1.35,
  card: 2.21,
  ch1Title: 1,
  chapterCall: 1,
  click: 1.92,
  coalJust: 0.71,
  coalPlace: 6.39,
  coalSnip: 8.67,
  crack: 0.81,
  crackle: 3.09,
  crowd: 1.36,
  door: 2.02,
  doorbell: 0.82,
  drumroll: 2.28,
  error: 1.48,
  fanfare: 1.85,
  foilPunch: 6.51,
  freezeBoom: 0.85,
  get: 1.35,
  glitch: 3,
  good: 1.58,
  heartbeat: 1.12,
  hit: 0.94,
  hoof: 2.75,
  introImpact: 1.14,
  jingle: 1.52,
  just: 0.71,
  kujiCharge: 1.25,
  kujiFlip: 2.57,
  kujiImpact: 0.68,
  kujiNote: 1.5,
  kujiRare: 0.92,
  loadingReady: 1.2,
  mew: 1.9,
  miss: 3,
  money: 1.39,
  page: 2.49,
  parin: 0.46,
  perfect: 1.24,
  phone: 0.87,
  phoneReceive: 1.63,
  phoneSend: 1.67,
  pon: 2.38,
  pour: 1.06,
  puchun: 0.45,
  pugo: 0.65,
  puka: 0.74,
  purr: 5.9,
  reelBigBonus: 1.96,
  reelLever: 1.82,
  reelRegBonus: 1.81,
  reelStop: 1.69,
  reelWin: 1.53,
  save: 1.45,
  select: 1.24,
  shinkansen: 1.93,
  shutter: 2.8,
  slotBonus: 1.68,
  stamp: 0.91,
  swish: 3.11,
  tick: 1.57,
  train: 1.36,
  twinkle: 0.83,
  uiCursor: 1.92,
  uiDecide: 1.24,
  whoosh: 2.7,
});

const AXE_SYNTH_GAIN = Object.freeze({
  bounce: 2.82,
  call: 1.77,
  cheer: 1.44,
  cueClear: 1.77,
  cueDrum: 1.77,
  goalFanfare: 1.22,
  killshot: 0.83,
  lose: 2.68,
  stick: 0.81,
  stop: 1.56,
  throw: 1.78,
  win: 1.38,
});

// 合成音の和音や重ね音は、一つのキューとして同じ倍率で補正する。
let synthGain = 1;
function playSynthWithGain(level, play, ...args) {
  if (synthGain !== 1 || level === undefined) return play(...args);
  synthGain = level;
  try {
    return play(...args);
  } finally {
    synthGain = 1;
  }
}

function tone({ freq = 440, to = null, type = "sine", dur = 0.12, vol = 0.25, delay = 0, attack = 0.005, destination = null }) {
  const c = ensureCtx();
  if (!c) return;
  const t = c.currentTime + delay;
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (to) o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + dur);
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(vol * synthGain, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001 * synthGain, t + dur);
  o.connect(g).connect(destination ?? seBus);
  o.start(t);
  o.stop(t + dur + 0.02);
}

// 短い組み音をまとめて消音する。連打で次の音に移るときも波形を急に切らない。
export function playSePhrase(notes) {
  if (!seEnabled() || rotateHeld) return;
  const output = ctx.createGain();
  output.connect(seBus);
  for (const note of notes) tone({ ...note, destination: output });
  return () => output.gain.setTargetAtTime(0, ctx.currentTime, .003);
}

function noise({ dur = 0.3, vol = 0.2, delay = 0, filter = 1200, q = 0.8, type = "bandpass", sweepTo = null, destination = null }) {
  const c = ensureCtx();
  if (!c) return;
  const t = c.currentTime + delay;
  const len = Math.max(1, Math.floor(c.sampleRate * dur));
  let buf, offset = 0;
  if (dur <= 3) {
    if (!noiseBuffer) {
      noiseBuffer = c.createBuffer(1, Math.floor(c.sampleRate * 3), c.sampleRate);
      const d = noiseBuffer.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    buf = noiseBuffer;
    offset = Math.random() * Math.max(0, buf.duration - dur);
  } else {
    buf = c.createBuffer(1, len, c.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  }
  const src = c.createBufferSource();
  src.buffer = buf;
  const f = c.createBiquadFilter();
  f.type = type;
  f.frequency.setValueAtTime(filter, t);
  if (sweepTo) f.frequency.exponentialRampToValueAtTime(sweepTo, t + dur);
  f.Q.value = q;
  const g = c.createGain();
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(vol * synthGain, t + Math.min(0.04, dur / 3));
  g.gain.exponentialRampToValueAtTime(0.0001 * synthGain, t + dur);
  src.connect(f).connect(g).connect(destination || seBus);
  src.start(t, offset, dur);
  return src;
}

/** 長押しした間だけ注水音を流す。読み込み中に離した場合も後から鳴らさない。 */
export function startFaucet() {
  let closed = false, voice = null;
  const turn = opening => {
    if (!seEnabled()) return;
    noise({ dur: .11, filter: opening ? 1050 : 1650, sweepTo: opening ? 1800 : 820, q: 3, vol: .08 });
    tone({ freq: 420, to: 180, type: "triangle", dur: .032, vol: .05, delay: opening ? 0 : .07 });
  };
  turn(true);
  loadSeBuffer("faucet_flow.wav").then(buffer => {
    if (buffer && !closed) voice = recordedVoice("faucet_flow.wav", { loop: true, gain: .85 });
  });
  return () => {
    if (closed) return;
    closed = true;
    voice?.stop(.06);
    turn(false);
  };
}

/** 全効果音の先読みがまだでも、吸い口を運ぶ間に水音を用意する。 */
export function preloadBubbling() {
  if (!seAllowed()) return;
  void loadSeBuffer(WATER_LOOP);
  void loadSeBuffer(WATER_END);
}

/** 一口の間だけ録音ループ。止め際は最後の一泡（中断時は tail: false）。非表示/消音中は止め、同じ一口だけ再開。 */
export function startBubbling({ strength = 1, gain = 1, duck = 1 } = {}) {
  let stopped = false, voice = null, timer = null, musicBefore = null;
  const force = Math.max(.3, Math.min(1, Number(strength) || 1));
  const level = force * gain;
  const restoreMusic = () => {
    if (musicBefore != null && bgmDuck === musicBefore * duck) duckBgm(musicBefore, 900);
    musicBefore = null;
  };
  const bubble = () => {
    if (stopped || !seEnabled()) return;
    const freq = 95 + Math.random() * 95;
    tone({ freq, to: Math.max(35, freq * .42), dur: .075 + Math.random() * .045, vol: .09 * level });
    noise({ dur: .055, filter: 350 + Math.random() * 300, q: 1.4, vol: .025 * level });
  };
  const silenceFallback = () => { if (timer !== null) clearInterval(timer); timer = null; };
  const pull = { sync() {
    if (stopped) return;
    if (!seEnabled()) { voice?.stop(); voice = null; silenceFallback(); restoreMusic(); return; }
    if (voice || timer !== null) return;
    if (duck < 1 && musicBefore == null) {
      musicBefore = bgmDuck;
      duckBgm(musicBefore * duck, 450);
    }
    if (seBuffers.has(WATER_LOOP)) {
      voice = recordedVoice(WATER_LOOP, { loop: true, gain: level, rate: .88 + .12 * force });
    } else {
      bubble(); timer = setInterval(bubble, 85);
      loadSeBuffer(WATER_LOOP).then(buffer => {
        if (!buffer || stopped) return;
        silenceFallback(); pull.sync();
      });
    }
  } };
  activePulls.add(pull);
  pull.sync();
  return ({ tail = true } = {}) => {
    if (stopped) return;
    stopped = true; activePulls.delete(pull); silenceFallback();
    restoreMusic();
    if (voice) {
      voice.stop(seEnabled() ? .06 : 0);
      if (tail && seEnabled()) recordedVoice(WATER_END, { gain: level * .65 });
      voice = null;
    }
  };
}

// キャラ別の文字送りボイス（低い=スミさん、高い=みんと 等）
const BLIP = {
  hajime: 440, sumi: 300, naru: 420, adam: 330, minto: 1350, oneesan: 980, tsumugi: 1100, rio: 760,
  pakki: 900, sensu: 280, uezono: 380, dr_charcoal: 520, salaryman: 360, ageha: 1200,
  mashiro: 880, samechan: 1250,
};

/** 心得の盤で続けて灯す時の音の階段（半音の数。五音音階で2オクターブ） */
const BOARD_SCALE = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24];
/**
 * 心得の盤の火の音（SBD138①）: 録音の焚き火のはぜる音（RECORDED_SE.crackle と同じ CC0 の録音）を、合成の音階に重ねる。
 * 音階（続けて灯すほど上がる）は合成のまま残し、録音で火の手触りを足す。録音がまだ読めていなければ読み込みだけ始め、合成だけ鳴らす
 */
function boardCrackle({ gain = .45, rate = 1, delay = 0 } = {}) {
  const files = RECORDED_SE.crackle.files, ready = files.filter((file) => seBuffers.has(file));
  if (!ready.length) { files.forEach(loadSeBuffer); return; }
  const choices = ready.filter((file) => file !== lastVariant.get("board-crackle"));
  const file = (choices.length ? choices : ready)[Math.floor(Math.random() * (choices.length || ready.length))];
  lastVariant.set("board-crackle", file);
  recordedVoice(file, { gain, rate, delay });
}
// 蒸らしの効果音。発音の芯・倍音の変化・短いノイズを重ね、1キューを1個のPCMに焼く。
// voices: 遅れ、長さ、開始Hz、終了Hz、相対音量、倍音比、変調の深さ、立ち上がり秒。
const STEAM_CUES = {
  shot: {
    peak: .28, air: [.026, .08, 3500, 950],
    voices: [[0, .069, 780, 460, 1, 2, 1.9], [.006, .039, 1640, 1130, .24, 1.5, .8]],
  },
  volley: {
    peak: .40, air: [.043, .21, 5100, 1800], echo: [.060, .17],
    voices: [[0, .102, 540, 262, 1, 2, 3.1], [0, .127, 704, 487, .43, 1.5, 1.4],
      [.019, .121, 1038, 841, .38, 2, 1.0]],
  },
  "light-bar": {
    peak: .39, air: [.087, .38, 3000, 840], echo: [.081, .14],
    voices: [[0, .143, 225, 165, 1, 1, .9], [.007, .17, 418, 690, .58, 2, 2.4],
      [.033, .119, 1080, 880, .27, 1.5, .7]],
  },
  charge: {
    peak: .23, air: [.26, .14, 3300, 1900],
    voices: [[0, .29, 210, 730, .88, 1.5, 2.5, .084], [.051, .29, 415, 1460, .30, 2, 2, .12],
      [.138, .175, 740, 1730, .29, 2, 1.1, .045]],
  },
  laser: {
    peak: .55, air: [.168, .53, 5100, 1000], echo: [.087, .18],
    voices: [[0, .238, 458, 188, 1, 1, 4.4], [0, .167, 1310, 430, .56, 2.05, 2.7],
      [.014, .276, 320, 191, .55, 1.5, 1.8, .015], [.073, .146, 742, 385, .25, 1, 2.6]],
  },
  steamHit: {
    peak: .64, air: [.144, .61, 2740, 580], echo: [.049, .16],
    voices: [[0, .198, 340, 112, 1, 1, 3.5], [.007, .216, 547, 250, .62, 1.42, 2.3],
      [.031, .146, 283, 170, .45, 1.01, .9]],
  },
  steamGraze: {
    peak: .27, air: [.021, .08, 6700, 3000], echo: [.051, .13],
    voices: [[0, .089, 1335, 1720, .80, 2, 1.3], [.018, .115, 1950, 2580, .51, 2.17, 1.15]],
  },
};
const STEAM_SAMPLE_RATE = 24000;
const steamBuffers = new Map();

function steamCueBuffer(kind) {
  if (steamBuffers.has(kind)) return steamBuffers.get(kind);
  const { voices, air, echo, peak } = STEAM_CUES[kind];
  const rate = STEAM_SAMPLE_RATE;
  const length = Math.ceil((Math.max(air[0], ...voices.map(([delay, dur]) => delay + dur)) + (echo?.[0] ?? 0)) * rate);
  const buffer = ctx.createBuffer(1, length, rate);
  const data = buffer.getChannelData(0);
  // 発音ごとの周波数スイープと、立ち上がりで明るく減衰時に丸くなるFMの倍音。
  for (const [delay, dur, from, to, gain, ratio, index, attack = .004] of voices) {
    const first = Math.round(delay * rate), samples = Math.floor(dur * rate);
    const glide = (to / from) ** (1 / samples);
    let phase = 0, freq = from;
    for (let i = 0; i < samples && first + i < length; i++) {
      const progress = i / samples, tail = 1 - progress;
      const env = Math.min(1, i / (attack * rate)) * tail ** 2;
      phase += 2 * Math.PI * freq / rate;
      freq *= glide;
      data[first + i] += gain * env * Math.sin(phase + index * tail ** 2 * Math.sin(phase * ratio));
    }
  }
  // 固定シードの帯域ノイズ。発音の質感を作り、弾幕の抽選には影響させない。
  const [dur, gain, high, low] = air, samples = Math.floor(dur * rate);
  const upper = 1 - Math.exp(-2 * Math.PI * high / rate), lower = 1 - Math.exp(-2 * Math.PI * low / rate);
  let seed = 4977, wide = 0, narrow = 0;
  for (let i = 0; i < samples; i++) {
    seed = Math.imul(seed, 1664525) + 1013904223 >>> 0;
    const sample = seed / 2147483648 - 1;
    wide += (sample - wide) * upper;
    narrow += (sample - narrow) * lower;
    data[i] += (wide - narrow) * gain * Math.min(1, i / 36) * (1 - i / samples) ** 3;
  }
  if (echo) {
    const [seconds, gain] = echo, offset = Math.floor(seconds * rate);
    for (let i = length - 1; i >= offset; i--) data[i] += data[i - offset] * gain;
  }
  let measured = 0;
  for (const sample of data) measured = Math.max(measured, Math.abs(sample));
  const scale = peak / Math.max(.001, measured);
  for (let i = 0; i < length; i++) data[i] *= scale;
  steamBuffers.set(kind, buffer);
  return buffer;
}

function playSteamCue(kind, rate = 1) {
  if (!seEnabled() || rotateHeld) return;
  const voice = ctx.createBufferSource();
  voice.buffer = steamCueBuffer(kind);
  voice.playbackRate.value = rate;
  voice.connect(seBus);
  voice.onended = () => voice.disconnect();
  voice.start();
}

// パッキー専用の短い曲。飛翔の最後のAからフリーズ冒頭のDへ解決する。
// 曲の切替やスキップ時は、予約した音もまとめて消す。通常の停止音や他のSEには触れない。
let slotMusic = null;
function stopSlotMusic() {
  if (!slotMusic) return;
  const { bus, voices, start } = slotMusic, now = ctx.currentTime;
  slotMusic = null;
  const end = now <= start ? now : now + .025;
  if (bus.gain.cancelAndHoldAtTime) bus.gain.cancelAndHoldAtTime(now);
  else bus.gain.cancelScheduledValues(now);
  bus.gain.linearRampToValueAtTime(0, end);
  for (const voice of voices) voice.stop(end);
}

function playSlotMusic(kind) {
  stopSlotMusic();
  if (!seEnabled() || rotateHeld) return;
  const duration = { boot: 1.5, flight: 3.2, freeze: 3, big: 2.35, reg: 2.1 }[kind];
  if (!duration) return;
  const start = ctx.currentTime + .008, bus = ctx.createGain(), voices = new Set();
  slotMusic = { bus, voices, start };
  const track = (voice) => {
    voices.add(voice);
    voice.onended = () => {
      voices.delete(voice);
      if (voices.size) return;
      bus.disconnect();
      if (slotMusic?.bus === bus) slotMusic = null;
    };
  };
  bus.connect(seBus);
  bus.gain.setValueAtTime(1, start + duration - .14);
  bus.gain.linearRampToValueAtTime(0, start + duration);
  // 音高は中央のレからの半音差、時刻・長さは16分音符単位。
  const tick = { boot: .09, flight: .125, freeze: .13, big: .12, reg: .105 }[kind];
  const note = (at, key, len, type, vol, hold = 0, bend = 1) => {
    const t = start + at * tick, d = len * tick, f = 293.665 * 2 ** (key / 12);
    const osc = ctx.createOscillator(), g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(f * bend, t);
    if (bend !== 1) osc.frequency.exponentialRampToValueAtTime(f, t + Math.min(.045, d * .65));
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vol, t + (hold ? .012 : .003));
    if (hold) g.gain.linearRampToValueAtTime(vol * .72, t + hold * d);
    g.gain.exponentialRampToValueAtTime(.0001, t + d);
    osc.connect(g).connect(bus);
    osc.start(t);
    osc.stop(t + d);
    track(osc);
  };
  const air = (at, dur, vol, filter, sweepTo) =>
    track(noise({ delay: start - ctx.currentTime + at * tick, dur, vol, filter, sweepTo, destination: bus }));
  const chime = (at, key, vol = .077) => {
    note(at, key, 3.6, "sine", vol);
    note(at, key + 12.2, 1.4, "sine", vol * .27);
  };
  if (kind === "boot") {
    // 電源スイッチ、二段の矩形波、起動完了のチャイム。
    air(0, .05, .19, 2600, 900);
    note(0, -17, 2, "sine", .15, 0, 3);
    [12, 19].forEach((key, i) => note(1 + i, key, .86, "square", .048, .58));
    [0, 7, 12, 16, 19, 26].forEach((key, i) => chime(4 + i, key, .115));
    [7, 16, 24].forEach(key => note(10, key, 6.6, "triangle", .06, .22));
    return;
  }
  const flight = kind === "flight", freeze = kind === "freeze", reg = kind === "reg";
  // 1拍ごとの和音。飛翔は低音の刻みから、BIGとフリーズはブラスのアクセントから入る。
  const D = [0, 4, 7], G = [-7, -3, 0], A = [-5, -1, 2], Bm = [-3, 0, 4];
  const chords = flight ? [Bm, G, D, G, A, A] : freeze ? [D, Bm, G, A, D] : reg ? [G, A, Bm, D] : [D, G, A, D];
  const last = (chords.length - 1) * 4;
  for (const [i, chord] of chords.entries()) {
    const at = i * 4, end = at === last;
    const len = end ? duration / tick - last : 3.8;
    note(at, chord[0] - 12, len, "triangle", .099, .67);
    for (const key of chord) note(at, key, len, reg ? "sine" : "sawtooth", reg ? .033 : .026, .74);
    note(at, -26, 1.85, "sine", .14, 0, 3.6);
    if (!end) air(at + 2, .1, .125, 1800, 5700);
    if (!flight && (i === 0 || end)) air(at, .58, .11, 7400, 2800);
    if (reg || flight) {
      const keys = reg ? [31, 24, 19, 12] : [0, 7, 12, 7];
      keys.forEach((key, j) => chime(at + j, chord[0] + key, reg ? .072 : .035 + .006 * i));
    }
  }
  // 主旋律 [開始位置、音高、音の長さ]。ブラスは少し低い所から吹き上げ、微妙にずらした二声を重ねる。
  const lead = flight ? [[0, 4, 3], [3, 7, 1], [4, 9, 3], [7, 12, 1], [8, 16, 4], [12, 12, 2], [14, 16, 2], [16, 19, 3], [19, 21, 1], [20, 23, 5]]
    : freeze ? [[0, 12, 3], [3, 7, 1], [4, 16, 3], [7, 14, 1], [8, 12, 2], [10, 16, 2], [12, 19, 3], [15, 23, 1], [16, 24, 7]]
    : reg ? [[0, 9, 2], [2, 12, 2], [4, 11, 2], [6, 14, 2], [8, 16, 2], [10, 19, 2], [12, 24, 7]]
    : [[0, 7, 1.7], [2, 7, .8], [3, 9, 1], [4, 12, 2.7], [7, 9, 1], [8, 11, 1.7], [10, 14, 1.7], [12, 12, 7.5]];
  for (const [at, key, len] of lead) {
    note(at, key, len, "triangle", .085, .74, reg ? 1 : .96);
    note(at, key + .065, len, reg ? "sine" : "sawtooth", reg ? .032 : .048, .68, reg ? 1 : .98);
    if (freeze) note(at, key - 12.05, len, "sawtooth", .044, .81, .93);
  }
  if (flight) {
    air(15, 1.32, .11, 380, 5500);
    for (let j = 0; j < 6; j++) air(22 + j * .5, .07, .07 + .015 * j, 1900, 4700);
  } else if (!reg) {
    note(last, 4, 6, "triangle", .065, .8, .96);
    note(last, -24, 6, "sine", .082, .54);
    [12, 16, 19, 24, 28, 31, 36].forEach((key, i) => chime(last + i * .57, key));
    for (const at of [last - 2, last - 1, last - .5]) air(at, .08, .15, 2800, 5200);
  }
}

function justChime(rate = 1) {
  tone({ freq: 1568 * rate, dur: .3, vol: .2 });
  tone({ freq: 2093 * rate, dur: .4, vol: .14, delay: .04 });
  noise({ dur: .25, vol: .08, filter: 8000, type: "highpass" });
}

let lastRankImpact = -Infinity;
export const SE = {
  prepareSe,
  prepareScreen(name) {
    if (!line) return;
    if (name === "title") prepareSe("get", "crowd", "birds"); // ギャラリー・冒頭の歓声・朝の外出
    if (name === "shop" || name === "shop-entry") prepareSe("money", "get");
    if (name === "bench") {
      prepareSe("coalSnip", "bubbling", "foilPunch");
      warmAllSe = true;
      warmSe();
    }
  },
  prepareRankImpacts() {
    if (seAllowed() && !rotateHeld) return Promise.all(Object.values(rankImpacts).map(loadSeBuffer));
  },
  // 連打はひとまとまりにする。降格・飛び級は直前の加点音で消さない。
  rankImpact(kind) {
    if (!seEnabled() || rotateHeld) return;
    if (kind === "surge" && ctx.currentTime - lastRankImpact < .48) return;
    lastRankImpact = ctx.currentTime;
    recordedVoice(rankImpacts[kind], { gain: kind === "surge" ? .7 : .92 });
  },
  click: () => tone({ freq: 1200, to: 900, type: "triangle", dur: 0.05, vol: 0.12 }),
  textAdvance: () => tone({ freq: 950, to: 650, type: "triangle", dur: 0.04, vol: 0.06 }),
  select: () => { tone({ freq: 660, type: "triangle", dur: 0.08, vol: 0.18 }); tone({ freq: 990, type: "triangle", dur: 0.1, vol: 0.14, delay: 0.05 }); },
  cancel: () => tone({ freq: 500, to: 300, type: "triangle", dur: 0.12, vol: 0.15 }),
  error: () => { tone({ freq: 180, type: "square", dur: 0.12, vol: 0.1 }); tone({ freq: 150, type: "square", dur: 0.14, vol: 0.1, delay: 0.1 }); },
  // 配合で葉を1g足した時の控えめな「ポッ」（#4841）。fill＝ボウルの埋まり具合（0〜1）で、満ちるほど1オクターブまで高くなる。
  // 長押しの連続（120ms おき）でも重ならない短さ。録音は足さず合成だけ。
  mixGram: (fill = 0) => {
    const f = 620 * 2 ** Math.max(0, Math.min(1, Number(fill) || 0));
    tone({ freq: f, to: f * 1.12, type: "sine", dur: 0.07, vol: 0.1, attack: 0.003 });
    tone({ freq: f * 2, type: "triangle", dur: 0.035, vol: 0.025, attack: 0.002 });
  },
  blip: (speaker) => {
    if (!config.voiceBlip || !speaker) return tone({ freq: 1800, type: "sine", dur: 0.02, vol: 0.03 });
    const f = BLIP[speaker] || 600;
    tone({ freq: f * (0.95 + Math.random() * 0.1), type: speaker === "pakki" ? "square" : "triangle", dur: 0.045, vol: speaker === "sumi" ? 0.09 : 0.06 });
  },
  pour: () => noise({ dur: 0.18, vol: 0.12, filter: 3000, q: 0.5, sweepTo: 1200 }),
  punch: () => { tone({ freq: 2400, to: 1400, type: "square", dur: 0.03, vol: 0.08 }); noise({ dur: 0.05, vol: 0.12, filter: 5000, type: "highpass" }); },
  perfect: () => { tone({ freq: 1320, type: "triangle", dur: 0.09, vol: 0.18 }); tone({ freq: 1760, type: "triangle", dur: 0.14, vol: 0.16, delay: 0.06 }); },
  good: () => tone({ freq: 990, type: "triangle", dur: 0.1, vol: 0.14 }),
  // 続けて決めた時の音（n＝何連続め）。続くほど、音階を一つずつ上がる（8つめで頭打ち）
  chain: (n = 1) => {
    const f = 1047 * 2 ** ([0, 2, 4, 5, 7, 9, 11, 12][Math.min(8, Math.max(1, Math.round(n))) - 1] / 12);
    tone({ freq: f, type: "triangle", dur: 0.09, vol: 0.18 });
    tone({ freq: f * 1.5, type: "triangle", dur: 0.14, vol: 0.16, delay: 0.06 });
  },
  miss: () => tone({ freq: 220, to: 160, type: "sawtooth", dur: 0.16, vol: 0.08 }),
  just: () => justChime(),
  // 取り頃を続けて取ると、いつもの2音が一段ずつ上がる。全成功の最後だけ低い和音を添える。
  coalJust: (streak = 1, allJust = false) => {
    if (!seEnabled() || rotateHeld) return;
    const step = Math.min(4, Math.max(1, Math.round(streak) || 1)) - 1;
    const rate = 2 ** ([0, 2, 4, 7][step] / 12);
    justChime(rate);
    if (!allJust) return;
    const root = 2093 * rate / 8;
    tone({ freq: root, type: "triangle", dur: .5, vol: .14, delay: .04 });
    tone({ freq: root * 1.5, dur: .44, vol: .12, delay: .08 });
    tone({ freq: root * 2.5, dur: .45, vol: .1, delay: .12 });
  },
  // 着火時の録音より小さな単発のはぜ音。複数の炭が同時にはぜても重ねない。
  coalEmber: (strength = 0) => {
    if (!seEnabled() || rotateHeld || ctx.currentTime - lastCoalEmberAt < .12) return;
    lastCoalEmberAt = ctx.currentTime;
    const heat = Math.min(1, Math.max(0, Number(strength) || 0));
    const filter = 1700 + 2400 * heat + Math.random() * 700;
    noise({ dur: .026, vol: .06 + .1 * heat, filter, sweepTo: filter * .55, q: 1.5 });
    if (heat > .65) noise({ dur: .016, vol: .075, filter: filter * 1.2, delay: .035 + Math.random() * .03 });
  },
  crackle: () => { for (let i = 0; i < 4; i++) noise({ dur: 0.03, vol: 0.1, filter: 2500 + Math.random() * 3000, delay: Math.random() * 0.25, q: 2 }); },
  bubbling: () => { for (let i = 0; i < 6; i++) tone({ freq: 180 + Math.random() * 120, to: 90, type: "sine", dur: 0.09, vol: 0.12, delay: i * 0.09 + Math.random() * 0.04 }); },
  whoosh: () => noise({ dur: 0.7, vol: 0.14, filter: 400, q: 0.6, sweepTo: 2600 }),
  // ラクダレース: 自分のラクダの一完歩ごとの蹄（低く短く。速く走るほど詰まって聞こえる）。
  hoof: () => { tone({ freq: 96, to: 52, type: "sine", dur: 0.08, vol: 0.11 }); noise({ dur: 0.04, vol: 0.04, filter: 600 }); },
  hit: () => { tone({ freq: 140, to: 60, type: "sine", dur: 0.2, vol: 0.3 }); noise({ dur: 0.12, vol: 0.12, filter: 900 }); },
  // 暴走マスで止まった時（#4993）。音程がバラバラに跳ねてから落ちる「やっちゃった」音。
  runaway: () => {
    [880, 340, 1240, 260, 720, 180].forEach((freq, i) =>
      tone({ freq, type: "square", dur: 0.07, vol: 0.09, delay: i * 0.07 }));
    tone({ freq: 160, to: 48, type: "sawtooth", dur: 0.34, vol: 0.16, delay: 0.42 });
    noise({ dur: 0.18, vol: 0.1, filter: 700, delay: 0.42 });
  },
  // 開始のカウントダウン中に作り、プレイ中は短いサンプルを鳴らすだけ。
  prepareSteam: () => {
    if (seEnabled() && !rotateHeld) Object.keys(STEAM_CUES).forEach(steamCueBuffer);
  },
  steamFire: (kind, accent = true) => {
    if (!Object.hasOwn(STEAM_CUES, kind)) return;
    playSteamCue(kind, accent ? 1 : .93);
  },
  steamSlash: (hit, tier = 0) => {
    if (!seEnabled() || rotateHeld) return;
    noise({ dur: .10, vol: hit ? .21 : .11, filter: 1300, sweepTo: 5200, q: .72 });
    if (!hit) return;
    const pitch = 1720 * (1 + tier * .19);
    tone({ freq: pitch, to: pitch * .52, type: "triangle", dur: .092, vol: .2, attack: .002 });
    tone({ freq: pitch * 1.64, to: pitch * 1.26, dur: .13, vol: .064, delay: .012 });
  },
  steamHit: () => playSteamCue("steamHit"),
  steamGraze: () => playSteamCue("steamGraze"),
  heartbeat: () => { tone({ freq: 70, to: 45, type: "sine", dur: 0.14, vol: 0.4 }); tone({ freq: 70, to: 45, type: "sine", dur: 0.12, vol: 0.3, delay: 0.2 }); },
  tick: () => tone({ freq: 2000, type: "square", dur: 0.02, vol: 0.05 }),
  count: () => { tone({ freq: 880, type: "square", dur: 0.08, vol: 0.12 }); tone({ freq: 440, type: "sine", dur: 0.25, vol: 0.12 }); },
  stamp: () => { tone({ freq: 90, to: 50, type: "sine", dur: 0.18, vol: 0.35 }); noise({ dur: 0.08, vol: 0.18, filter: 1200 }); },
  crowd: (sec = 2.2) => { noise({ dur: sec, vol: 0.16, filter: 700, q: 0.4 }); noise({ dur: sec * 0.8, vol: 0.08, filter: 1800, q: 0.6, delay: 0.2 }); },
  drumroll: (sec = 2) => {
    const n = Math.floor(sec * 22);
    const beats = Array.from({ length: n }, (_, i) => noise({ dur: 0.05, vol: 0.05 + (i / n) * 0.12, filter: 900, delay: i / 22 }));
    return () => beats.forEach(beat => beat?.stop());
  },
  // 1位確定の「プチュン」（ブラウン管が落ちる音）
  puchun: () => { tone({ freq: 4200, to: 60, type: "sine", dur: 0.35, vol: 0.28 }); noise({ dur: 0.1, vol: 0.2, filter: 6000, type: "highpass" }); },
  // 敗北の「パリン」
  parin: () => {
    for (let i = 0; i < 9; i++) tone({ freq: 2500 + Math.random() * 3500, type: "triangle", dur: 0.12 + Math.random() * 0.2, vol: 0.08, delay: Math.random() * 0.12 });
    noise({ dur: 0.35, vol: 0.2, filter: 6000, type: "highpass" });
  },
  crack: () => { noise({ dur: 0.08, vol: 0.25, filter: 3000 }); tone({ freq: 300, to: 80, type: "square", dur: 0.12, vol: 0.12 }); },
  jingle: () => [523, 659, 784, 1047].forEach((f, i) => tone({ freq: f, type: "triangle", dur: 0.22, vol: 0.14, delay: i * 0.09 })),
  levelUp: (milestone = false) => {
    [587, 740, 880, 1175].forEach((freq, i) => {
      tone({ freq, type: "triangle", dur: i === 3 ? .42 : .15, vol: .16, delay: i * .085 });
    });
    tone({ freq: 1480, dur: .35, vol: .07, delay: .27 });
    if (milestone) tone({ freq: 1760, dur: .55, vol: .1, delay: .43 });
  },
  // 章タイトルコールの録音（cue/chapter_call.wav）が読めない時の代わり。同じ時刻で、上がる風→低い「ドン」と金属の鳴り→鈴の4音
  chapterCall: () => {
    noise({ dur: 0.5, vol: 0.12, filter: 300, q: 0.7, sweepTo: 5000 });
    tone({ freq: 98, to: 147, type: "triangle", dur: 0.48, vol: 0.06, attack: 0.4 });
    tone({ freq: 165, to: 48, type: "sine", dur: 0.9, vol: 0.34, delay: 0.5, attack: 0.002 });
    noise({ dur: 0.16, vol: 0.18, filter: 800, q: 0.5, type: "lowpass", delay: 0.5 });
    [147, 220, 294, 441, 659].forEach((freq, i) => tone({ freq, type: "triangle", dur: 1.4 - i * 0.15, vol: 0.05, delay: 0.5, attack: 0.002 }));
    [880, 1175, 1319, 1760].forEach((freq, i) => tone({ freq, type: "sine", dur: 0.9, vol: 0.09, delay: 1.05 + i * 0.085 }));
  },
  // ロード完了の録音（cue/loading_ready.wav）が読めない時の代わり。上がる粒のあと、柔らかい2音
  loadingReady: () => {
    [1319, 1480, 1661, 1976, 2217].forEach((freq, i) => tone({ freq, type: "sine", dur: 0.12, vol: 0.03, delay: i * 0.032 }));
    tone({ freq: 784, type: "sine", dur: 0.7, vol: 0.08, delay: 0.17 });
    tone({ freq: 1175, type: "sine", dur: 0.6, vol: 0.06, delay: 0.2 });
  },
  fanfare: () => {
    [[523, 0], [659, 0.12], [784, 0.24], [1047, 0.36], [784, 0.56], [1047, 0.68]].forEach(([f, d]) => tone({ freq: f, type: "square", dur: 0.2, vol: 0.09, delay: d }));
    tone({ freq: 1047, type: "triangle", dur: 1.2, vol: 0.12, delay: 0.8 });
  },
  money: () => { tone({ freq: 1500, type: "triangle", dur: 0.06, vol: 0.1 }); tone({ freq: 2000, type: "triangle", dur: 0.12, vol: 0.1, delay: 0.06 }); },
  phone: () => { tone({ freq: 1320, type: "sine", dur: 0.08, vol: 0.14 }); tone({ freq: 1760, type: "sine", dur: 0.12, vol: 0.14, delay: 0.1 }); },
  // LIME専用の短いオリジナル合成音。録音phone互換IDはそのまま残す。
  phoneReceive: () => {
    if (!seEnabled() || ctx.currentTime - lastPhoneReceiveAt < .2) return;
    lastPhoneReceiveAt = ctx.currentTime; // 同時の通知・初回案内で受信音を重ねない。
    tone({ freq: 880, dur: .07, vol: .1 });
    tone({ freq: 1320, dur: .1, vol: .1, delay: .08 });
  },
  phoneSend: () => {
    if (!seEnabled()) return;
    tone({ freq: 660, to: 990, type: "triangle", dur: .09, vol: .09 });
  },
  doorbell: () => { tone({ freq: 1568, type: "sine", dur: 0.6, vol: 0.12 }); tone({ freq: 1245, type: "sine", dur: 0.8, vol: 0.1, delay: 0.25 }); },
  coalSnip: () => { noise({ dur: 0.04, vol: 0.02, filter: 4000 }); tone({ freq: 700, to: 200, type: "triangle", dur: 0.05, vol: 0.005 }); },
  coalPlace: () => tone({ freq: 280, to: 160, type: "triangle", dur: .08, vol: .025 }),
  foilPunch: () => noise({ dur: .06, vol: .02, filter: 4200, q: .6 }),
  // ポワッとココタン専用。レバーの二段の爪音から、停止ごとに高くなる打音へ。
  slotPowerLoss: () => {
    if (!seEnabled() || rotateHeld) return;
    noise({ filter: 2600, sweepTo: 430, dur: .075, vol: .3 });
    tone({ freq: 185, to: 46, type: "triangle", dur: .36, vol: .29, attack: .002 });
    tone({ freq: 1480, to: 120, type: "sine", dur: .21, vol: .1, delay: .03 });
  },
  slotFinale: (bonus) => playSlotMusic(bonus),
  slotBoot: () => playSlotMusic("boot"),
  slotFlight: () => playSlotMusic("flight"),
  stopSlotMusic,
  slotLever: () => {
    if (!seEnabled() || rotateHeld) return;
    noise({ filter: 3100, sweepTo: 1200, dur: .04, vol: .27 });
    tone({ freq: 310, to: 105, type: "triangle", dur: .09, vol: .19, attack: .002 });
    tone({ freq: 176, to: 78, type: "square", dur: .065, vol: .086, delay: .043 });
    noise({ filter: 820, sweepTo: 3900, dur: .2, vol: .14, delay: .045 });
  },
  slotStop: (i = 0) => {
    if (!seEnabled() || rotateHeld) return;
    const freq = [523, 622, 740][i];
    noise({ filter: 2450 + i * 180, dur: .021, vol: .17 });
    tone({ freq: 265, to: 96, type: "triangle", dur: .065, vol: .17, attack: .001 });
    tone({ freq, type: "triangle", dur: .085, vol: .105, delay: .008, attack: .002 });
    tone({ freq: freq * 2, dur: i === 2 ? .072 : .1, vol: .055, delay: .012 });
  },
  // 点灯の一撃に続く「ぷぷぷっ」。プレミアだけ高音のきらめきが追いかける。
  slotPeka: (premium = false) => {
    if (!seEnabled() || rotateHeld) return;
    tone({ freq: 172, to: 54, dur: .24, vol: .29, attack: .002 });
    tone({ freq: 465, to: 140, type: "square", dur: .063, vol: .077, attack: .001 });
    noise({ filter: 3800, sweepTo: 500, dur: .085, vol: .23 });
    [659, 880, 1319].forEach((freq, i) => {
      const delay = .063 + i * .082;
      tone({ freq: freq * .65, to: freq, dur: .06, vol: .13, delay });
      tone({ freq, type: "triangle", dur: i === 2 ? .4 : .14, vol: .16, delay: delay + .024 });
      tone({ freq: freq * 1.5, dur: .25, vol: .068, delay: delay + .03 });
    });
    if (premium) [1760, 2217, 2637, 3520].forEach((freq, i) =>
      tone({ freq, dur: .27, vol: .085, delay: .31 + i * .045 }));
  },
  // テンパイの鼓動の上を駆け上がり、次の鼓動の前で切る。
  slotReach: () => {
    if (!seEnabled() || rotateHeld) return;
    [784, 988, 880, 1109, 988, 1245, 1109, 1397].forEach((freq, i) =>
      tone({ freq, type: "triangle", dur: .12, vol: .055 + i * .008, delay: .053 + i * .055 }));
    noise({ filter: 670, sweepTo: 4200, dur: .44, vol: .085, delay: .07 });
  },
  slotPrize: (role) => {
    if (!seEnabled() || rotateHeld) return;
    if (role === "replay") {
      [1175, 784, 1175].forEach((freq, i) =>
        tone({ freq, to: freq * 1.4, dur: .15, vol: .14, delay: i * .09 }));
    } else if (role === "cherry") {
      [1047, 1568].forEach((freq, i) =>
        tone({ freq, type: "triangle", dur: .21, vol: .17, delay: i * .085 }));
    } else if (role === "bell") {
      [1175, 1568, 2349].forEach((freq, i) => {
        tone({ freq, dur: .42, vol: .12, delay: i * .092 });
        tone({ freq: freq * 2.02, dur: .18, vol: .04, delay: i * .092 });
      });
    }
  },
  // 設定変更やラクダレースの代用音は従来どおり。
  reelLever: () => { noise({ dur: 0.05, vol: 0.18, filter: 1800 }); tone({ freq: 220, to: 120, type: "square", dur: 0.06, vol: 0.06 }); },
  reelStop: () => { tone({ freq: 520, to: 300, type: "square", dur: 0.04, vol: 0.07 }); noise({ dur: 0.03, vol: 0.1, filter: 2600 }); },
  reelWin: () => { tone({ freq: 1175, type: "triangle", dur: 0.08, vol: 0.12 }); tone({ freq: 1568, type: "triangle", dur: 0.12, vol: 0.1, delay: 0.07 }); },
  reelBigBonus: () => SE.fanfare(),
  reelRegBonus: () => SE.jingle(),
  // 能力ボーナスの通知に合わせた短い上昇音。通常の通知音より控えめにする。
  slotBonus: () => [784, 1175, 1568].forEach((freq, i) => tone({ freq, type: "triangle", dur: i === 2 ? 0.18 : 0.1, vol: 0.08, delay: i * 0.07 })),
  // 心得の盤: 仮置きは短い火の音、確定は柔らかい和音。いずれもオリジナル合成音。
  // 続けて灯すほど音が一段ずつ上がる（step＝この決定までに仮置きした数−1。五音の階段で、2オクターブ上で止まる。SBD132）。
  boardLight: (step = 0) => {
    if (!seEnabled()) return;
    const at = Math.max(0, Math.min(BOARD_SCALE.length - 1, Math.floor(step) || 0)), base = 659 * 2 ** (BOARD_SCALE[at] / 12);
    [base, base * 1.5].forEach((freq, i) => tone({ freq, type: "sine", dur: .2, vol: i ? .08 : .11, delay: i * .045, attack: .003 }));
    // 火が付く手触り: はぜる音を、段が上がるほど少し高く（速く）
    boardCrackle({ gain: .42, rate: 1 + at * .04 });
  },
  // 決定で火が走る時の、マス一つぶんの短い音（同じ階段を上る）
  boardSpark: (step = 0) => {
    if (!seEnabled()) return;
    const at = Math.max(0, Math.min(BOARD_SCALE.length - 1, Math.floor(step) || 0)), freq = 523 * 2 ** (BOARD_SCALE[at] / 12);
    tone({ freq, type: "triangle", dur: .12, vol: .06, attack: .002 });
    if (at % 2 === 0) boardCrackle({ gain: .28, rate: 1.15 + at * .03 }); // 一マスおきに小さくはぜる（重ねすぎない）
  },
  boardCommit: () => {
    if (!seEnabled()) return;
    [523, 659, 784, 1047].forEach((freq, i) => tone({ freq, type: "sine", dur: .32, vol: .07, delay: i * .065 }));
    // 締め: 低く遅いはぜる音（火が一度に燃え上がる）を和音の頭に重ねる
    boardCrackle({ gain: .7, rate: .8 });
    boardCrackle({ gain: .4, rate: 1.1, delay: .12 });
  },
  puka: () => { tone({ freq: 880, to: 1760, type: "sine", dur: 0.16, vol: 0.2 }); tone({ freq: 1760, type: "sine", dur: 0.28, vol: 0.12, delay: 0.14 }); },
  pugo: () => { tone({ freq: 140, to: 70, type: "sine", dur: 0.22, vol: 0.3 }); noise({ dur: 0.08, vol: 0.12, filter: 500 }); },
  glitch: () => { for (let i = 0; i < 8; i++) tone({ freq: 200 + Math.random() * 2400, type: "square", dur: 0.03, vol: 0.05, delay: i * 0.05 }); },
  // 温度計の一番上で一台が爆発して焦げる（TH06）。低い破裂と崩れる火の粉。
  burst: () => { tone({ freq: 90, to: 26, type: "sine", dur: 1.1, vol: 0.45 }); noise({ dur: 1, vol: 0.3, filter: 1800, sweepTo: 220 }); noise({ dur: 0.22, vol: 0.2, filter: 6000, type: "highpass" }); for (let i = 0; i < 6; i++) noise({ dur: 0.04, vol: 0.12, filter: 2000 + Math.random() * 3000, delay: 0.25 + Math.random() * 0.6, q: 2 }); },
  // 電車（motions/train.js）: 低いうなりの上に「ガタン・ゴトン」と継ぎ目の音が2回
  train: (sec = 2.6) => {
    noise({ dur: sec, vol: 0.1, filter: 220, q: 0.7 });
    [0.15, 0.27, 1.05, 1.17].forEach((t, i) => { tone({ freq: i % 2 ? 72 : 96, to: 48, type: "sine", dur: 0.12, vol: 0.22, delay: t }); noise({ dur: 0.05, vol: 0.08, filter: 1400, delay: t }); });
  },
  // 新幹線（motions/shinkansen.js, Issue #1059）: 継ぎ目のない高速走行の連続音。在来線の「ガタン・ゴトン」は鳴らさない。
  shinkansen: (sec = 1.7) => {
    noise({ dur: sec, vol: 0.09, filter: 900, q: 0.5, sweepTo: 1500 });
    tone({ freq: 150, to: 105, type: "sine", dur: sec, vol: 0.07 });
  },
  freezeBoom: () => { tone({ freq: 60, to: 30, type: "sine", dur: 0.6, vol: 0.4 }); noise({ dur: 0.5, vol: 0.2, filter: 700, sweepTo: 3000 }); },
  // てつこといっしょ（#2454）: 喉を鳴らす低いゴロゴロ（約1.2秒。録音なし・合成）と、写真のシャッター。
  purr: () => { for (let i = 0; i < 26; i++) noise({ dur: 0.04, vol: 0.05 * Math.min(1, (i + 1) / 4, (26 - i) / 4), filter: 160 + Math.random() * 50, q: 1.1, type: "lowpass", delay: i * 0.046 }); },
  shutter: () => { noise({ dur: 0.04, vol: 0.12, filter: 3200 }); tone({ freq: 1800, to: 900, type: "square", dur: 0.03, vol: 0.03, delay: 0.01 }); noise({ dur: 0.05, vol: 0.09, filter: 2200, delay: 0.09 }); },
  // てつこといっしょ（§10・手応えの改善）: 短い鳴き声／飛びつく風切り／空振り／ぽん（ハートが増える）／とっておきのきらきら。どれも合成。
  mew: () => { tone({ freq: 640, to: 1010, type: "triangle", dur: 0.09, vol: 0.1 }); tone({ freq: 1010, to: 720, type: "triangle", dur: 0.17, vol: 0.085, delay: 0.085 }); },
  swish: () => noise({ dur: 0.16, vol: 0.1, filter: 900, sweepTo: 3600, q: 0.7 }),
  boing: () => { tone({ freq: 430, to: 170, type: "sine", dur: 0.24, vol: 0.12 }); tone({ freq: 215, to: 120, type: "triangle", dur: 0.18, vol: 0.05, delay: 0.05 }); },
  pon: () => tone({ freq: 880, to: 1320, type: "sine", dur: 0.07, vol: 0.085 }),
  twinkle: () => { [1047, 1319, 1568, 2093].forEach((freq, i) => tone({ freq, type: "sine", dur: 0.22, vol: 0.11, delay: i * 0.07 })); noise({ dur: 0.3, vol: 0.04, filter: 7000, type: "highpass", delay: 0.1 }); },
  // 日付カードなど短いUI音（録音が無ければ短いクリック）。
  card: () => tone({ freq: 880, to: 660, type: "triangle", dur: 0.08, vol: 0.1 }),
  // 好感度が上がった時のベル（録音が無ければ短い一音）と、セーブ完了（同じく短い二音）。
  affinity: () => tone({ freq: 1319, type: "sine", dur: 0.3, vol: 0.1 }),
  save: () => { tone({ freq: 784, type: "triangle", dur: 0.08, vol: 0.1 }); tone({ freq: 1175, type: "triangle", dur: 0.14, vol: 0.1, delay: 0.07 }); },
  // 第2弾の音の、録音が読めない時の代わり（扉の低い一打・入手の二音・小鳥の短い三声・紙のこすれ）。
  door: () => { tone({ freq: 180, to: 90, type: "triangle", dur: 0.16, vol: 0.12 }); noise({ dur: 0.1, vol: 0.06, filter: 900 }); },
  get: () => { tone({ freq: 1568, type: "sine", dur: 0.12, vol: 0.1 }); tone({ freq: 2093, type: "sine", dur: 0.3, vol: 0.09, delay: 0.09 }); },
  birds: () => [0, .28, .5].forEach((delay, i) => tone({ freq: 2600 + i * 300, to: 3400 + i * 200, type: "sine", dur: 0.09, vol: 0.04, delay })),
  page: () => noise({ dur: 0.16, vol: 0.07, filter: 2400, sweepTo: 5200, q: 0.7 }),
  // シーシャくじのガラガラ（motions/garagara.js）と賞の札（daily/kuji-reveal.js）
  kujiCharge: (sec = 1.4) => { tone({ freq: 196, to: 740, type: "triangle", dur: sec, vol: 0.05, attack: sec * 0.5 }); noise({ dur: sec, vol: 0.05, filter: 500, q: 0.7, sweepTo: 4200 }); },
  kujiShimmer: (n = 8) => { for (let i = 0; i < n; i++) tone({ freq: 2100 + Math.random() * 2600, type: "sine", dur: 0.2, vol: 0.045, delay: i * 0.05 + Math.random() * 0.03 }); },
  kujiImpact: () => { tone({ freq: 130, to: 42, type: "sine", dur: 0.5, vol: 0.4 }); noise({ dur: 0.32, vol: 0.18, filter: 1500, sweepTo: 220 }); },
  kujiRare: () => [784, 988, 1175, 1568, 1976].forEach((freq, i) => tone({ freq, type: "triangle", dur: 0.32, vol: 0.11, delay: i * 0.06 })),
  kujiNote: (i = 0) => { const scale = [523, 587, 659, 784, 880, 1047, 1175, 1319, 1568, 1760, 2093]; tone({ freq: scale[Math.min(i, scale.length - 1)], type: "triangle", dur: 0.14, vol: 0.13 }); },
  kujiFlip: () => { noise({ dur: 0.07, vol: 0.09, filter: 2600, q: 0.9 }); tone({ freq: 700, to: 1100, type: "triangle", dur: 0.07, vol: 0.07 }); },
};

// 斧投げの効果音（2026-11-11 作り直し。オーナー「斧投げ……なんか効果音しょぼかったり」）。
// assets/audio/se/axe_throw/ の .wav（作り方: asset_sources/music/axe-throw-sfx/build.py。刺さる音の芯は録音 axe_thunk_01〜03・CC0）と、
// 歓声・勝ち負けの録音（下の MINIGAME_SE と同じ CC0 のファイル）。斧投げを始める時に preloadAxeSe で先に読み、
// 読み込み前・取得失敗の間は、その場で作る合成音（axeSynth）で鳴らす。音量は、一番大きい0.15秒の大きさを測ってそろえた
// （刺さる音 約-16dB・投げる音 約-21dB・ゲージを止める音 約-30dB。歓声とファンファーレは元の録音が小さいので 1 より上げる）。
export const AXE_SE = Object.freeze({
  throw: { files: ["axe_throw/throw.wav"], gain: .9 },
  stick: { files: ["axe_throw/hit_1.wav", "axe_throw/hit_2.wav", "axe_throw/hit_3.wav"], gain: .8 },
  killshot: { files: ["axe_throw/killshot.wav"], gain: .85 },
  bounce: { files: ["axe_throw/bounce.wav"], gain: .9 },
  drop: { files: ["axe_throw/drop.wav"], gain: .9 },
  stop: { files: ["axe_throw/stop.wav"], gain: .7 },
  call: { files: ["axe_throw/call.wav"], gain: .75 },
  cueDrum: { files: ["axe_throw/cue_drum.wav"], gain: .55 },
  cueClear: { files: ["axe_throw/cue_clear.wav"], gain: .65 },
  cheer: { files: ["minigame/axe_cheer.wav"], gain: 1.8 },
  win: { files: ["minigame/axe_win.wav", "minigame/axe_cheer.wav"], gain: 1.6, together: true },
  lose: { files: ["minigame/axe_lose.wav"], gain: .7 },
});
const axePlayed = {};
/** 斧投げの音を先に読む（最初の操作の後に呼ぶ）。全部読めたら true。 */
export function preloadAxeSe() {
  if (!audioUnlocked) return Promise.resolve(false);
  const files = [...new Set(Object.values(AXE_SE).flatMap(cue => cue.files))];
  return Promise.all(files.map(loadSeBuffer)).then(buffers => buffers.every(Boolean));
}
/** 検査用: 鳴らした音の数（id → { recorded, synth }）。音が出せない環境でも、鳴らすつもりの音が分かる。 */
export const axeSePlayed = () => JSON.parse(JSON.stringify(axePlayed));
// rate: 録音の再生の速さ（斧ごとの刺さり音の高さ。2026-11-13 斧投げ手応えレビュー指摘11）。合成音では使わない。
export function playAxeSe(id, { scored = true, rate = 1 } = {}) {
  if (!seEnabled()) return;
  const cue = AXE_SE[id], weight = id === "stick" && !scored ? .75 : 1;
  const ready = cue?.files.filter(file => seBuffers.has(file)) || [];
  const count = axePlayed[id] ||= { recorded: 0, synth: 0 };
  if (cue && ready.length === (cue.together ? cue.files.length : ready.length) && ready.length) {
    if (cue.together) ready.forEach(file => recordedVoice(file, { gain: cue.gain * (file.endsWith("axe_cheer.wav") ? .7 : 1) }));
    else {
      const choices = ready.filter(file => file !== lastVariant.get("axe:" + id));
      const file = (choices.length ? choices : ready)[Math.floor(Math.random() * (choices.length || ready.length))];
      lastVariant.set("axe:" + id, file);
      recordedVoice(file, { gain: cue.gain * weight, rate: Number.isFinite(rate) && rate > 0 ? rate : 1 });
    }
    count.recorded++;
    return;
  }
  cue?.files.forEach(loadSeBuffer);
  count.synth++;
  playSynthWithGain(AXE_SYNTH_GAIN[id], axeSynth, id, { scored });
}

// 斧投げの合成音（録音が読めるまでの代わり）。共通の音量・ミュート・非表示停止を通す。
// 風切り→木への衝突→割れ・軋みを別の帯域にする。
function axeSynth(id, { scored = true } = {}) {
  if (id === "goalFanfare") {
    // A single ascending phrase through the existing SE bus, in place of the result cheer.
    for (const [freq, delay, dur] of [[587, 0, .09], [740, .09, .09], [880, .18, .12], [1175, .30, .26]]) {
      tone({ freq, delay, dur, type: "triangle", vol: .19, attack: .008 });
    }
    return;
  }
  if (id === "killshot") { axeSynth("stick"); SE.perfect(); return; }
  if (id === "bounce") { tone({ freq: 240, to: 150, type: "triangle", dur: .08, vol: .12 }); noise({ dur: .03, vol: .08, filter: 2600 }); return; }
  if (id === "stop") { SE.select(); return; }
  if (id === "call" || id === "cueDrum" || id === "cueClear") { SE.good(); return; }
  if (id === "throw") {
    noise({ dur: .43, vol: .19, filter: 380, sweepTo: 3100, q: .55 });
    noise({ dur: .19, vol: .07, delay: .13, filter: 4200, sweepTo: 1800, q: .6 });
    tone({ freq: 155, to: 82, type: "triangle", dur: .27, vol: .12 });
  } else if (id === "stick") {
    const weight = scored ? 1 : .72;
    tone({ freq: 118, to: 44, dur: .32, vol: .36 * weight });
    noise({ dur: .18, vol: .21 * weight, filter: 620, q: .5, type: "lowpass" });
    noise({ dur: .09, vol: .14 * weight, filter: 2900, q: 1.2, delay: .014 });
    // A few separated splinters and a falling wooden creak follow the initial hit.
    [0.07, 0.12, 0.19].forEach((delay, i) => noise({ dur: .035 + i * .012, vol: .065 * weight,
      filter: 3400 - i * 650, q: 1.5, delay }));
    tone({ freq: 360, to: 125, type: "sawtooth", dur: .31, vol: .035 * weight, delay: .08 });
  } else if (id === "drop") {
    tone({ freq: 102, to: 47, dur: .18, vol: .22, delay: .035 });
    noise({ dur: .13, vol: .13, filter: 950, type: "lowpass", delay: .035 });
    noise({ dur: .1, vol: .11, filter: 3700, delay: .1 });
    tone({ freq: 430, to: 180, type: "triangle", dur: .13, vol: .06, delay: .13 });
  } else if (id === "miss") {
    tone({ freq: 205, to: 105, type: "triangle", dur: .25, vol: .11, delay: .12 });
  } else if (id === "cheer") {
    noise({ dur: .7, vol: .11, filter: 850, q: .45 });
    noise({ dur: .54, vol: .065, filter: 1900, q: .6, delay: .1 });
    [523, 659, 784].forEach((freq, i) => tone({ freq, type: "triangle", dur: .2, vol: .065, delay: i * .075 }));
  } else if (id === "win") {
    SE.fanfare(); SE.crowd(1.2);
  } else if (id === "lose") {
    noise({ dur: .4, vol: .075, filter: 560, q: .5 });
    [260, 205, 155].forEach((freq, i) => tone({ freq, to: freq * .7, type: "triangle", dur: .22, vol: .08, delay: i * .13 }));
  }
}

/** 録音に差し替える前の合成音（試聴ページの聴き比べ用。ゲーム本編は SE を使う）。 */
export const SYNTH_SE = {};
/** 録音のある効果音のIDと、そのファイル（試聴ページ用）。 */
export const recordedSeFiles = () => Object.fromEntries(Object.entries(RECORDED_SE).map(([id, cue]) => [id, [...cue.files]]));
const lastPlayedAt = new Map();
SE.ch1Title = SE.chapterCall; // 章題の録音が未読込なら、ほかの章と同じ合成音で補う。
SE.uiCursor = SE.click;
SE.uiDecide = SE.select;
for (const id of Object.keys(RECORDED_SE)) {
  const fallback = SE[id];
  if (fallback) SYNTH_SE[id] = fallback;
  const { minGap } = RECORDED_SE[id];
  SE[id] = (...args) => {
    if (minGap) {
      const now = Date.now();
      if (now - (lastPlayedAt.get(id) ?? -Infinity) < minGap * 1000) return;
      lastPlayedAt.set(id, now);
    }
    if (!recordedSe(id, Number(args[0]))) fallback?.(...args);
  };
}
// 登場の瞬間の低い太鼓に、少し遅れて短い風切りを重ねる。短縮版は読み送りに尾を持ち越さない。
SE.introImpact = ({ brief = false } = {}) => {
  if (!seEnabled() || rotateHeld) return;
  const gain = brief ? .53 : .8;
  const drum = recordedVoice(INTRO_DRUM, { gain, rate: .9 });
  if (!drum) {
    loadSeBuffer(INTRO_DRUM);
    SE.stamp();
  } else {
    fadeRecordedVoice(drum, gain, brief ? .29 : .51, brief ? .14 : .24);
  }
  if (!recordedVoice(INTRO_AIR, { gain: brief ? .10 : .16, rate: .85, delay: .025 })) loadSeBuffer(INTRO_AIR);
};
// 好感度の段階が上がった時・恋人になった時: 同じベルを高さを変えて2回（1回目→完全5度上）。
SE.affinityUp = () => {
  if (!seEnabled()) return;
  const [file] = RECORDED_SE.affinity.files, { gain } = RECORDED_SE.affinity;
  if (!seBuffers.has(file)) {
    loadSeBuffer(file);
    tone({ freq: 1319, type: "sine", dur: 0.22, vol: 0.1 }); tone({ freq: 1976, type: "sine", dur: 0.36, vol: 0.1, delay: 0.13 });
    return;
  }
  recordedVoice(file, { gain });
  recordedVoice(file, { gain, rate: 1.5, delay: .13 });
};

for (const [id, level] of Object.entries(SYNTH_SE_GAIN)) {
  const play = SE[id];
  SE[id] = (...args) => playSynthWithGain(level, play, ...args);
}

// 穴あけの「刺す」音（#4874）。オーナー所見「音がリアルだけど『パチッ』という感じで気持ちよさが足りない」。
// 新しい音は作らず、リポジトリにある既存の録音だけで組む: 刺す録音（foil_puncture）を押し込みの深さで高さ・強さを変え、
// 押し込みが深いほど低い「コッ」（hms_knock）の芯を下に重ね、EXCELLENT／GOOD の時だけ少し遅れて確認音（ラクダレースの perfect_confirm／
// good_confirm）を足す。引数なしの SE.foilPunch() は従来どおり刺す録音1つだけ（ほかの呼び出しと検査を変えない）。
const FOIL_FILE = "foil_puncture.wav", FOIL_BODY = ["hms_knock_01.wav", "hms_knock_02.wav"];
const FOIL_CONFIRM = { perfect: { file: "camel_race/perfect_confirm.wav", gain: .28, rate: 1 }, good: { file: "camel_race/good_confirm.wav", gain: .13, rate: 1.1 } };
const FOIL_VOICING = Object.freeze({
  shallow: { rate: 1.25, gain: .55, body: 0, bodyRate: 1 },
  small: { rate: 1, gain: 1, body: .3, bodyRate: 1.15 },
  wide: { rate: .88, gain: 1.05, body: .55, bodyRate: 1 },
  large: { rate: .78, gain: 1.1, body: .85, bodyRate: .88 },
});
const foilLayerFiles = () => [...FOIL_BODY, ...Object.values(FOIL_CONFIRM).map(({ file }) => file)];
// VSは刺す音＋結果音を1回。位置がEXCELLENTでも、押す長さを外したら成功音は重ねない。
// 録音がまだ無い時だけ同じ方向の短い合成音で知らせる。読み込み後の追い鳴らしはしない。
const VS_FOIL_RESPONSE = {
  perfect: { file: FOIL_CONFIRM.perfect.file, rate: 1.2, gain: .30, freq: 940, to: 1510 },
  good:    { file: FOIL_CONFIRM.good.file, rate: 1.16, gain: .20, freq: 590, to: 820 },
  rough:   { file: FOIL_BODY[1], rate: 1.55, gain: .68, freq: 410, to: 380 },
  wide:    { file: FOIL_BODY[1], rate: .96, gain: .88, freq: 290, to: 190 },
  shallow: { file: CAMEL_RACE_SE.miss.files[0], rate: 1.42, gain: .23, freq: 1040, to: 450 },
  large:   { file: CAMEL_RACE_SE.miss.files[0], rate: .68, gain: .32, freq: 340, to: 110 },
};
let lastFoilResponse;
function versusFoilPunch({ depth, kind }, voicing) {
  if (rotateHeld) return;
  const cue = VS_FOIL_RESPONSE[depth === "small" ? kind : depth] ?? VS_FOIL_RESPONSE.rough;
  if (!recordedVoice(FOIL_FILE, { gain: voicing.gain, rate: voicing.rate })) loadSeBuffer(FOIL_FILE);
  lastFoilResponse?.stop(.008);
  lastFoilResponse = recordedVoice(cue.file, { gain: cue.gain, rate: cue.rate, delay: .02 });
  if (!lastFoilResponse) {
    loadSeBuffer(cue.file);
    tone({ freq: cue.freq, to: cue.to, type: "triangle", vol: .12, dur: .1 });
  }
}
const plainFoilPunch = SE.foilPunch;
SE.foilPunchWarm = (versus = false) => {
  if (!seEnabled()) return;
  if (versus) new Set([FOIL_FILE, ...Object.values(VS_FOIL_RESPONSE).map(cue => cue.file)]).forEach(loadSeBuffer);
  else foilLayerFiles().forEach(loadSeBuffer);
};
SE.foilPunch = (info, versus = false) => {
  const voicing = info && FOIL_VOICING[info.depth];
  if (!voicing) return plainFoilPunch();
  if (!seEnabled()) return;
  if (versus) return versusFoilPunch(info, voicing);
  if (!seBuffers.has(FOIL_FILE)) { foilLayerFiles().forEach(loadSeBuffer); return plainFoilPunch(); }
  const jitter = () => 1 + (Math.random() - .5) * .06; // 連打しても同じ音の繰り返しに聞こえないよう、高さを少しだけ揺らす
  recordedVoice(FOIL_FILE, { gain: voicing.gain, rate: voicing.rate * jitter() });
  const layer = (file, options) => { if (!recordedVoice(file, options)) loadSeBuffer(file); };
  if (voicing.body) {
    const ready = FOIL_BODY.filter((file) => seBuffers.has(file));
    if (ready.length) layer(ready[Math.floor(Math.random() * ready.length)], { gain: voicing.body, rate: voicing.bodyRate * jitter(), delay: .008 });
    else FOIL_BODY.forEach(loadSeBuffer);
  }
  const confirm = info.depth !== "shallow" && FOIL_CONFIRM[info.kind];
  if (confirm) layer(confirm.file, { gain: confirm.gain, rate: confirm.rate, delay: .03 });
};

export function playSe(id, ...args) {
  const key = seKey(id);
  (SE[key] || SE[id] || (() => {}))(...args);
}

// 大会名とVSは一続きの短い曲。元の会場曲は再生位置を保って絞り、VSの曲だけをBGM音量で鳴らす。
// 途中で次の曲に切り替わったときも、古い画面から遅れて元の曲を戻さない。
let versusScore = null;
// 音量を両方上げた場合だけ、曲と衝突音の同時ピーク（実測 .80 と .65）に合わせて比率を保ったまま絞る。
const versusHeadroom = () => 1 / Math.max(1, .80 * config.bgmVolume + .65 * config.seVolume);
const canScore = () => !versusScore && audioUnlocked && ctx?.state === "running" && !document.hidden && !rotateHeld
  && bgmEnabled() && !bgmPaused && !bgmSilences;

function playVersusScore(file) {
  if (!canScore() || !seBuffers.has(file)) return;
  const previousDuck = bgmDuck;
  const source = ctx.createBufferSource(), music = ctx.createGain(), output = ctx.createGain();
  source.buffer = seBuffers.get(file);
  output.gain.value = config.bgmVolume * versusHeadroom();
  source.connect(output).connect(music).connect(master);
  source.onended = () => { source.disconnect(); music.disconnect(); output.disconnect(); };
  duckBgm(0, 80);
  // メディア要素の volume を変えられない端末でも元の曲を重ねない。
  let release;
  const timer = setTimeout(() => { release = silenceBgm(); }, 85);
  const startedAt = ctx.currentTime;
  source.start(startedAt);
  const score = {
    output, startedAt,
    // コール中だけ専用曲を絞る。設定音量やスキップのフェードとは別に扱う。
    duck(at, seconds, level) {
      music.gain.setTargetAtTime(level, at, .025);
      music.gain.setTargetAtTime(1, at + seconds, .09);
    },
    stop() {
      if (versusScore !== score) return;
      versusScore = null;
      clearTimeout(timer);
      release?.();
      if (bgmDuck === 0) duckBgm(previousDuck, 180);
      output.gain.setValueAtTime(output.gain.value, ctx.currentTime);
      output.gain.linearRampToValueAtTime(0, ctx.currentTime + .025);
      source.stop(ctx.currentTime + .025);
    },
  };
  versusScore = score;
  return score;
}

const versusFile = id => `versus/${id}.mp3`;
const versusMusic = chapter => versusFile(`score-${chapter || "duel"}`);
const callFile = id => versusFile(`calls/${id}`);

function versusReady(load, ms) {
  let timeout;
  return Promise.race([
    load,
    new Promise(resolve => { timeout = setTimeout(resolve, ms); }),
  ]).finally(() => clearTimeout(timeout));
}

// 2.8秒の名乗りで英語の数字（One〜Four）に続けて名前を呼ぶ。読込待ちでカードを止めず、
// 間に合わなかった音は後追いしない。早送りでは予約と再生中の声を両方止める。
export function createEntryCalls(ids) {
  if (!seEnabled() || rotateHeld) return null;
  const entries = ids.map((id, i) => [callFile(`entry-${i + 1}`), callFile(id)]);
  const [first] = entries.flat().map(loadSeBuffer);
  const timers = [], voices = [];
  function stop() {
    for (const timer of timers) clearTimeout(timer);
    for (const voice of voices) voice.stop(.015);
    timers.length = voices.length = 0;
  }
  return {
    // 先頭の番号だけ、最初の立ち絵の準備と並行して短く待つ。
    ready: versusReady(first, 350),
    play(index, card) {
      const [number, name] = entries[index];
      function cue(file, ms, gain) {
        timers.push(setTimeout(() => {
          if (!card.isConnected || rotateHeld) return;
          const voice = recordedVoice(file, { gain });
          if (voice) voices.push(voice);
        }, ms));
      }
      cue(number, 150, .78);
      cue(name, 1440, 1);
    },
    stop,
  };
}

const BATTLE_START = ["battle", "start"].map(callFile);

// 四人の名前は個別入場で呼び終えているので、冒頭では大会名を読む。
function versusIntro(chapter, { duel, rushOnly, skipNames }) {
  // 専用の名乗りがない対戦は「Battle Start」だけを予約する。
  if (duel && skipNames) return [];
  if (duel) return [duel[0], "versus", duel[1]].map(callFile);
  return rushOnly && chapter ? [callFile(`cup-${chapter}`)] : [];
}

// 選手の名乗りの間に、その試合で使う一曲と効果音・コールだけを先読み。
export function preloadVersusAudio(chapter, options = {}) {
  const cues = options.rushOnly ? ["rush"] : ["rush", "impact", "arc", ...(chapter ? ["charge", "crest"] : [])];
  const files = [];
  // 水煙VSは操作直後の AudioContext 復帰中でもコールの読み込みを始める。
  if ((options.clearCalls ? seAllowed() : seEnabled()) && !rotateHeld) {
    const intro = versusIntro(chapter, options);
    files.push(...cues.map(versusFile));
    if (intro.length || options.duel) files.push(...intro, ...BATTLE_START);
  }
  if (canScore()) files.unshift(versusMusic(chapter));
  return Promise.all(files.map(loadSeBuffer));
}

// 遅い回線では会場曲を続け、効果音はその場で合成する。
export function createVersusAudio(chapter, options = {}) {
  const voices = [], winds = [];
  let closed = false, announced = false, arcIndex = 0, score, startedAt;
  const active = () => !closed && seEnabled() && !rotateHeld;
  const intro = versusIntro(chapter, options);
  const ready = versusReady(preloadVersusAudio(chapter, options), 600);

  function pan(from, to, seconds, at = ctx.currentTime) {
    const panner = ctx.createStereoPanner?.();
    if (!panner) return seBus;
    panner.pan.setValueAtTime(from, at);
    panner.pan.linearRampToValueAtTime(to, at + seconds);
    panner.connect(seBus);
    return panner;
  }
  function play(path, gain, rate = 1, destination = seBus, at) {
    if (score && score === versusScore) gain *= versusHeadroom();
    const voice = recordedVoice(path, { gain, rate, destination, at });
    if (voice) voices.push(voice);
    return voice;
  }
  function call(file, gain, at, next) {
    const voice = play(file, gain, 1, seBus, at);
    if (!voice || !options.clearCalls) return;
    // 声の速さは変えず、次の言葉に重なる残響を短くする。
    const tail = Math.min(voice.source.buffer.duration - .42, next - at - .12);
    voice.output.gain.setTargetAtTime(0, at + Math.max(0, tail), .055);
  }
  return {
    ready,
    start() {
      if (closed || startedAt != null) return;
      score = playVersusScore(versusMusic(chapter));
      startedAt = score?.startedAt ?? ctx?.currentTime ?? 0;
      if (!options.rushOnly && chapter && active() && !play(versusFile("charge"), .48)) {
        winds.push(noise({ filter: 300, sweepTo: 4600, dur: .4, vol: .38 }));
      }
    },
    announce(impact = 5.8, { requireAll = false } = {}) {
      if (announced || startedAt == null || !active() || (!intro.length && !options.duel)) return false;
      const namesReady = intro.every(file => seBuffers.has(file));
      const startReady = BATTLE_START.every(file => seBuffers.has(file));
      if (requireAll && (!namesReady || !startReady)) return false;
      if (!namesReady && !options.clearCalls) return false;
      // 1Pが博士の時だけ最初の呼びかけを1秒取り、語尾と「Versus」を重ねない。
      const first = Math.max(ctx.currentTime, startedAt + 1);
      const extra = options.clearCalls && options.duel?.[0] === "dr_charcoal" ? .2 : 0;
      const cueAt = i => first + .8 * i + (i ? extra : 0);
      const tail = options.duel ? .2 : .42;
      const seconds = namesReady && intro.length ? cueAt(intro.length - 1) - first + seBuffers.get(intro.at(-1)).duration - tail : 0;
      const battle = startedAt + impact - 1.36;
      // 幕が大幅に遅れて両方が入らない場合、一対一は開始の合図、大会は大会名を優先する。
      const fits = first + seconds <= battle;
      if (intro.length && namesReady && (fits || !options.duel)) {
        score?.duck(first, seconds, options.clearCalls ? .52 : options.duel ? .68 : .6);
        intro.forEach((file, i) => call(file, i === 1 ? .84 : 1, cueAt(i), i + 1 < intro.length ? cueAt(i + 1) : battle));
        announced = true;
      }

      // Battle の強勢を4.6秒、Start の母音を立ち絵が現れる最後の一打に合わせる。
      if ((fits || options.duel) && startReady && (!options.clearCalls || battle >= ctx.currentTime)) {
        const times = [battle, startedAt + impact - .2];
        BATTLE_START.forEach((file, i) => {
          score?.duck(times[i], seBuffers.get(file).duration - .42, options.clearCalls ? .46 : .6);
          call(file, options.clearCalls && i === 1 ? 1.08 : 1, times[i], times[i + 1] ?? Infinity);
        });
        announced = true;
      }
      return announced;
    },
    crest() {
      if (!active() || !chapter) return;
      if (!play(versusFile("crest"), .56)) play(INTRO_DRUM, .68, 1.1);
    },
    entrance(index, offset = 0) {
      if (!active()) return;
      const side = index % 2 ? 1 : -1, rate = .95 + index * .09;
      const at = Math.max(ctx.currentTime, (startedAt ?? 0) + offset);
      const destination = pan(side * .78, 0, .2 / rate, at);
      if (play(versusFile("rush"), .32, rate, destination, at)) return;
      play(INTRO_AIR, .37, rate, destination, at);
      winds.push(noise({ filter: 950 * rate, sweepTo: 240, dur: .26 / rate, vol: .30, destination, delay: at - ctx.currentTime }));
    },
    clash() {
      if (!active() || play(versusFile("impact"), .72)) return;
      play(INTRO_DRUM, .65, .89);
      winds.push(noise({ filter: 440, sweepTo: 56, type: "lowpass", dur: .44, vol: .82 }));
      for (const delay of [0, .043, .115]) winds.push(noise({ filter: 4500, sweepTo: 650, dur: .13, vol: .33, delay }));
    },
    arc() {
      if (!active()) return;
      const i = arcIndex++, destination = pan(0, i % 2 ? -.68 : .68, .11);
      if (!play(versusFile("arc"), .28, .9 + Math.random() * .22, destination)) {
        winds.push(noise({ filter: 5900, sweepTo: 1350, dur: .085, vol: .21, destination }));
      }
    },
    exit() {
      if (!active()) return;
      for (const side of [-1, 1]) {
        winds.push(noise({ filter: 1700 + side * 500, sweepTo: 6100, dur: .22, vol: .24, destination: pan(0, side, .13) }));
      }
    },
    stop() {
      closed = true;
      score?.stop();
      for (const voice of voices) voice.stop(.012);
      for (const source of winds) source.stop();
      voices.length = winds.length = 0;
    },
  };
}

/** CONTINUE専用SE。既存AudioContext/設定を共有し、離脱時は予約済みの音も止める。 */
export function createContinueAudio({ enabled = true } = {}) {
  let alive = true, paused = false, output = null, restore = 0, holdMix = 1, startedMusic = false;
  const voices = new Set();
  // 自分が開始した曲だけを所有する。enabled=false（VSで結果曲を流したまま選ぶ場合）は
  // 開始も停止もduckもせず、結果曲へ一切触れない。
  const ownsMusic = () => startedMusic
    && (currentKey === "bgm_continue_urgent" || pendingBgm === "bgm_continue_urgent");
  function instrument() {
    const c = ensureCtx();
    if (!alive || paused || !enabled || !c || c.state !== "running" || document.hidden
      || config.mute || config.muted || !(config.seVolume > 0)) return null;
    if (!output) { output = c.createGain(); output.connect(seBus); }
    return c;
  }
  function track(source, gain, filter = null) {
    voices.add(source);
    source.onended = () => { voices.delete(source); source.disconnect(); gain.disconnect(); filter?.disconnect(); };
  }
  function note(freq, { to = freq, dur = .09, vol = .15, delay = 0, type = "sine" } = {}) {
    const c = instrument();
    if (!c) return;
    const t = c.currentTime + delay, source = c.createOscillator(), gain = c.createGain();
    source.type = type;
    source.frequency.setValueAtTime(freq, t);
    source.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + dur);
    gain.gain.setValueAtTime(0, t);
    gain.gain.linearRampToValueAtTime(vol, t + .006);
    gain.gain.exponentialRampToValueAtTime(.0001, t + dur);
    source.connect(gain).connect(output); track(source, gain);
    source.start(t); source.stop(t + dur + .015);
  }
  function air(dur = .2, vol = .05, frequency = 800) {
    const c = instrument();
    if (!c) return;
    const source = c.createBufferSource(), gain = c.createGain(), filter = c.createBiquadFilter();
    const buffer = c.createBuffer(1, Math.floor(c.sampleRate * dur), c.sampleRate);
    const samples = buffer.getChannelData(0);
    for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
    source.buffer = buffer; filter.type = "bandpass"; filter.frequency.value = frequency;
    gain.gain.setValueAtTime(vol, c.currentTime);
    gain.gain.exponentialRampToValueAtTime(.0001, c.currentTime + dur);
    source.connect(filter).connect(gain).connect(output); track(source, gain, filter);
    source.start(); source.stop(c.currentTime + dur);
  }
  function mix(level, ms = 80) {
    if (!alive || !ownsMusic()) return;
    bgmDuck = level;
    if (currentEl) fadeEl(currentEl, () => bgmLevel("bgm_continue_urgent"), ms);
    if (bgmBus) {
      bgmBus.gain.cancelScheduledValues?.(ctx.currentTime);
      const target = config.mute || config.muted || bgmPaused || bgmSilences ? 0 : config.bgmVolume * level;
      if (bgmBus.gain.setTargetAtTime) bgmBus.gain.setTargetAtTime(target, ctx.currentTime, Math.max(.01, ms / 3000));
      else bgmBus.gain.value = target;
    }
  }
  function pulse(fn) {
    if (!alive || paused || !enabled || document.hidden || config.mute || config.muted || !(config.seVolume > 0)) return;
    if (!instrument()) return;
    fn(); mix(.8);
    clearTimeout(restore);
    restore = window.setTimeout(() => mix(holdMix, 140), 210);
  }
  function silence() {
    for (const source of voices) { try { source.stop(); } catch { /* 終了済み */ } }
    voices.clear();
  }
  return {
    start() { if (!alive) return; if (enabled) { startedMusic = true; playBgm("bgm_continue_urgent"); } pulse(() => { note(85, { to: 32, dur: .28, vol: .32 }); air(.26, .06, 650); }); },
    title() { pulse(() => { note(830, { to: 380, dur: .12, type: "triangle", vol: .16 }); note(1220, { dur: .07, vol: .062 }); }); },
    beat() { pulse(() => note(105, { to: 65, dur: .08, vol: .19 })); },
    // 日常の会話と同じ文字送りの声。BGMは下げず、離脱時は他のSEと一緒に止める。
    voice(speaker) {
      if (!instrument()) return;
      if (!config.voiceBlip) return note(1800, { dur: .02, vol: .03 });
      const f = (BLIP[speaker] || 600) * (.95 + Math.random() * .1);
      note(f, { dur: .045, vol: speaker === "sumi" ? .09 : .06, type: "triangle" });
    },
    // 通常の刻みは毎秒BGMをduckせず、他の予約SEと同じvoicesで停止する。
    tick() { note(1000, { dur: .04, vol: .09, type: "triangle" }); },
    count(remaining) {
      pulse(() => remaining === 0 ? note(70, { to: 45, dur: .2, vol: .22 })
        : note([990, 870, 780, 700, 620][remaining - 1], { dur: .07, vol: .20, type: "triangle" }));
    },
    quiet() { holdMix = Math.SQRT1_2; clearTimeout(restore); mix(holdMix, 160); },
    choose(choice, effect) {
      holdMix = .5;
      clearTimeout(restore); silence(); mix(holdMix, 120);
      if (choice === "retry") [523, 659, 784, 1047].forEach((f, i) => note(f, { dur: .15, delay: i * .075, type: "triangle", vol: .15 }));
      else { note(440, { dur: .15, vol: .08, type: "triangle" }); note(330, { dur: .2, delay: .13, vol: .07, type: "triangle" }); }
      if (effect === "pencil" || effect === "canvas") air(.18, .025, 2600);
      if (effect === "scan") note(choice === "retry" ? 600 : 800, { to: choice === "retry" ? 1500 : 250, dur: .3, vol: .025 });
      if (effect === "shark") note(220, { to: 440, dur: .12, vol: .045, delay: .2 });
    },
    expire() { holdMix = .1; clearTimeout(restore); mix(holdMix, 350); },
    setEnabled(value) { enabled = !!value; if (!enabled) { silence(); clearTimeout(restore); mix(holdMix); } },
    pause() {
      if (!alive) return;
      paused = true;
      silence(); clearTimeout(restore);
      if (!ownsMusic()) return;
      bgmPaused = true; currentEl?.pause(); resetBgmTempo(); mix(holdMix);
    },
    resume() {
      if (!alive) return;
      paused = false;
      if (!ownsMusic()) return;
      bgmPaused = false;
      if (currentEl && !rotateHeld) currentEl.play().catch(() => {});
      mix(holdMix);
    },
    cleanup() {
      if (!alive) return;
      clearTimeout(restore); silence(); output?.disconnect();
      if (ownsMusic()) stopBgm(.2);
      alive = false;
    },
  };
}

// ---------------------------------------------------------------- BGM

let currentKey = null;
let currentEl = null;
let reusableBgmEl = null;
let reusableTrackActive = false;
let reusableCleanup = null;
let bgmPlaySeq = 0;
const retiringBgm = new Map(); // 再生要素 → 曲のキー
let synthStop = null;
let pendingBgm = null;

function fadingBgm(key) {
  let previous = null;
  for (const [audio, fadingKey] of retiringBgm) {
    if (fadingKey === key && !audio.paused && audio.volume > 0 && audio.readyState >= 3) previous = audio;
  }
  return previous;
}

// 実ファイルが無い曲の代用: key → 合成パターン
const SYNTH_FALLBACK = {
  bgm_growth_board: "board", // 静かな内省用。新しい音源の取得なしで鳴る専用ループ。
  bgm_tournament_edm: "battle",
  bgm_tournament_craft: "battle",
  bgm_tournament_wait: "tension",
  bgm_continue_urgent: "panic", // スミさんのコンティニュー: 原曲差替えまでは専用緊迫ループ
  bgm_result_emotional: "calm",
  bgm_map: "calm",
  bgm_rival_shop: "calm",
};

/** 今鳴っている曲のキー（自動再生待ちの間は null） */
export const currentBgm = () => currentKey;
/** 再生中または自動再生待ちで予約されている曲のキー */
export const requestedBgm = () => currentKey || pendingBgm;

/** 盤の間だけ曲を借りる。LOADや別場面の新しい曲を、閉じる処理で上書きしない。 */
export function createGrowthBoardAudio() {
  const previous = currentKey || pendingBgm;
  const previousDuck = bgmDuck;
  let alive = true;
  playBgm("bgm_growth_board");
  return (restore = true) => {
    if (!alive) return;
    alive = false;
    if ((currentKey || pendingBgm) !== "bgm_growth_board") return;
    if (restore && previous) {
      playBgm(previous);
      duckBgm(previousDuck, 0);
    } else stopBgm(.25);
  };
}
/** 今のBGMの寄せ（1＝そのまま。会話の duck 中は0.5）。テスト・診断用 */
export const bgmDuckLevel = () => bgmDuck;

// 新規大会曲は約 -14 LUFS にそろえる。設定変更・フェード中も曲ごとの倍率を保つ。
const BGM_GAIN = { sweets_or_sweets: 0.55, bgm_tournament_edm: 0.51, bgm_tournament_craft: 0.67, bgm_continue_urgent: 0.68, bgm_axe: 0.79 };
// 曲頭の無音は初回だけ残す。実測の立ち上がり（約570ms / 530ms）の少し前から繰り返す。
const LOOP_IN = { kansetsu_shomei_to_black_coffee: .55, bgm_tetsuko_time: .51 };
const bgmEnabled = () => !config.mute && !config.muted && Number(config.bgmVolume) > 0;
const bgmLevel = (key) => config.mute || config.muted || bgmPaused ? 0
  : config.bgmVolume * (BGM_GAIN[key] ?? 1) * bgmDuck;

// ラクダレース中はプレイヤー速度に、サンドボード中はブーストに合わせて、再生速度を緩やかに変える。
// PCでは音程を保ち、タッチ端末では音程補正の負荷を避ける。
let bgmTempo = 1, bgmTempoTarget = 1;
const TEMPO_EASE = 0.22;
const TEMPO_BGM = new Set(["bgm_camel_race", "bgm_ethnic05", "bgm_ethnic08", "bgm_ethnic12", "bgm_sand_naru", "bgm_sand_noor"]);

// 再生中の要素・src・currentTime は変えず、倍率だけ0.01刻みで反映する。
// タッチ端末は重い音程補正を使わず、音程も上がる再生で加速する。
const touchAudio = () => typeof matchMedia === "function" && matchMedia("(pointer: coarse)").matches;
const keepBgmPitch = key => !TEMPO_BGM.has(key) || !touchAudio();
function applyBgmPlaybackRate() {
  if (!currentEl || currentKey === "bgm_continue_urgent") return;
  const el = currentEl;
  const rate = TEMPO_BGM.has(currentKey) ? Math.round(bgmTempo * 100) / 100 : 1;
  const pitch = keepBgmPitch(currentKey);
  if (el.preservesPitch !== pitch) el.preservesPitch = pitch;
  if (Math.abs(el.playbackRate - rate) < 0.001) return;
  const wasPlaying = !el.paused;
  el.playbackRate = rate;
  if (wasPlaying) setTimeout(() => { if (currentEl === el && el.paused && !bgmPaused && !rotateHeld && !document.hidden) el.play().catch(() => {}); }, 150);
}

/** 今の曲の目標再生倍率。1.00〜1.25。immediate ならその場で反映。 */
export function setBgmPlaybackRate(rate, { immediate = false } = {}) {
  const next = Math.max(1, Math.min(1.25, Number(rate) || 1));
  bgmTempoTarget = next;
  if (immediate) {
    bgmTempo = next;
    applyBgmPlaybackRate();
  }
}

/** 再生倍率を 1.0 に戻す（レース終了・中断・退出、曲の切替）。 */
export function resetBgmTempo() {
  bgmTempo = 1;
  bgmTempoTarget = 1;
  applyBgmPlaybackRate();
}

/** 目標倍率へ時定数約0.22秒で寄せる。1フレームごとに dt（秒）を渡す。 */
export function tickBgmPlaybackRate(dt) {
  const t = Math.max(0, Number(dt) || 0);
  if (t > 0) {
    const k = 1 - Math.exp(-t / TEMPO_EASE);
    bgmTempo += (bgmTempoTarget - bgmTempo) * k;
    if (Math.abs(bgmTempo - bgmTempoTarget) < 0.001) bgmTempo = bgmTempoTarget;
  }
  applyBgmPlaybackRate();
  return bgmTempo;
}

export const bgmPlaybackRate = () => bgmTempo;

// 単体MP3の再配布を避けるゲーム専用形式（pack_bgm.py と対応）。HTTPS/localhostで復元する。
const PACKED_MAGIC = "SUIENBGM1";
const PACKED_KEY = "ac0152dff6217d519198cfba347e25d5dc5d853aaee8252f72da0bbdc626b8f2";
const packedSources = new Map();
// 復元済み Blob の保持は直近分だけに絞る（1曲2〜4.6MB、全10曲で約31MBが
// セッション中ずっと残り続けるのを防ぐ）。再生中・フェード中・復元したばかりの曲は破棄しない。
const PACKED_CACHE_MAX = 5;
const packedBlobs = new Map(); // url -> blobUrl（解決済みのみ。挿入順＝古い順）
const packedInUse = new Set(); // 要素へ割り当て済みの blobUrl（止まるまで解放しない）
let packedCryptoKey = null;

function evictPacked(keepUrl = null) {
  while (packedBlobs.size > PACKED_CACHE_MAX) {
    const victim = [...packedBlobs.keys()].find((u) => u !== keepUrl
      && !packedInUse.has(packedBlobs.get(u)) && packedBlobs.get(u) !== currentEl?.src);
    if (!victim) return; // 全候補が使用中なら一時的に上限を超えてよい
    const evicted = packedBlobs.get(victim);
    packedBlobs.delete(victim);
    packedSources.delete(victim); // 次に必要になったら取得・復元し直す
    if (typeof URL.revokeObjectURL === "function") URL.revokeObjectURL(evicted);
  }
}

function retainPacked(url, blobUrl) {
  packedBlobs.delete(url);
  packedBlobs.set(url, blobUrl);
  evictPacked(url);
}

// 要素が止まったら使用中を外し、たまっていた破棄を進める。
function releasePacked(blobUrl) {
  mp3Streams.get(blobUrl)?.();
  if (blobUrl && packedInUse.delete(blobUrl)) evictPacked();
}

async function decryptPackedAudio(raw) {
  const bytes = new Uint8Array(raw);
  const header = bytes.subarray(0, PACKED_MAGIC.length);
  if (bytes.length < PACKED_MAGIC.length + 12 + 16 || new TextDecoder().decode(header) !== PACKED_MAGIC) {
    throw new Error("Invalid game BGM format");
  }
  packedCryptoKey ??= crypto.subtle.importKey("raw",
    Uint8Array.from(PACKED_KEY.match(/../g), (hex) => parseInt(hex, 16)), "AES-GCM", false, ["decrypt"]);
  return crypto.subtle.decrypt({ name: "AES-GCM",
    iv: bytes.subarray(PACKED_MAGIC.length, PACKED_MAGIC.length + 12), additionalData: header },
  await packedCryptoKey, bytes.subarray(PACKED_MAGIC.length + 12));
}

const BGM_LINE_WAIT_MS = 8000; // 曲が絵を待つ上限。絵が遅い回線でも、無音のままにはしない
const BGM_STALL_MS = 8000;

// 打ち切るのは、データが届かなくなった通信だけ。全体で8秒と決めると、2〜3MBの曲が届ききらない回線では
// 操作のたびに最初から取り直し、曲は鳴らないまま、絵や台本の回線をふさぎ続けていた（#6012）。
async function fetchPacked(url) {
  const controller = typeof AbortController === "function" ? new AbortController() : null;
  let timer;
  const arm = () => {
    globalThis.clearTimeout?.(timer);
    timer = globalThis.setTimeout?.(() => controller?.abort(), BGM_STALL_MS);
  };
  try {
    arm();
    const response = await fetch(url, { signal: controller?.signal, priority: "low" });
    if (!response.ok) throw new Error(`BGM HTTP ${response.status}`);
    const reader = response.body?.getReader?.();
    if (!reader) return await response.arrayBuffer();
    const parts = [];
    for (;;) {
      arm();
      const { done, value } = await reader.read();
      if (done) return await new Blob(parts).arrayBuffer();
      parts.push(value);
    }
  } finally { globalThis.clearTimeout?.(timer); }
}

async function afterSceneArt(ms) {
  if (!line) return;
  await new Promise(resolve => setTimeout(resolve, 100)); // 場面は曲を頼んだ直後に絵を頼む。順番はその後に見る
  await line.lineFree(ms, { music: true });
}

function bgmSource(url) {
  if (!url.endsWith(".bgm")) return Promise.resolve(url);
  if (!packedSources.has(url)) {
    const source = (async () => {
      await afterSceneArt(BGM_LINE_WAIT_MS);
      const received = fetchPacked(url);
      line?.needNow(received, { music: true });
      const audio = await decryptPackedAudio(await received);
      return URL.createObjectURL(new Blob([audio], { type: "audio/mpeg" }));
    })();
    packedSources.set(url, source);
    source.then((blobUrl) => {
      try { retainPacked(url, blobUrl); } catch { /* 保持管理の失敗で再生を止めない */ }
    }, () => { packedSources.delete(url); }); // 一時的な取得失敗は次回に再試行できる。
  } else if (packedBlobs.has(url)) {
    const blobUrl = packedBlobs.get(url); // 使った曲は新しい側へ寄せ、破棄順を後ろにする
    packedBlobs.delete(url);
    packedBlobs.set(url, blobUrl);
  }
  return packedSources.get(url);
}

// 外部MP3のCONTINUE曲も、URLの解決だけでなく再生可能なところまで準備する。
// 演出開始時はこの要素を受け取り、遅い回線では専用の合成曲へ切り替える。
let preparedContinue = null;
function prepareContinueBgm(url) {
  if (preparedContinue?.url === url) return preparedContinue.ready;
  const audio = new Audio(url);
  audio.preload = "auto";
  const prepared = { url, audio, ready: null };
  prepared.ready = new Promise(resolve => {
    let timer;
    const finish = loaded => {
      clearTimeout(timer);
      audio.removeEventListener("canplay", loadedTrack);
      audio.removeEventListener("error", failedTrack);
      resolve(loaded);
    };
    const loadedTrack = () => finish(true), failedTrack = () => finish(false);
    audio.addEventListener("canplay", loadedTrack, { once: true });
    audio.addEventListener("error", failedTrack, { once: true });
    timer = setTimeout(failedTrack, 2000);
    audio.load();
    if (audio.readyState >= 3) loadedTrack();
  });
  preparedContinue = prepared;
  return prepared.ready;
}

// 非表示中に通常URLへ切り替えると load() で曲が止まる。復帰時には同じ再生要求だけを続ける。
// 待つ間に曲を替えても古い要素や MediaSource を保持しないよう、再生番号と曲名だけを渡す。
function resumeStreamFallback(seq, key) {
  if (seq !== bgmPlaySeq || currentKey !== key || !currentEl || !audioUnlocked || bgmPaused || rotateHeld) return;
  if (document.hidden) {
    document.addEventListener("visibilitychange", resumeStreamFallback.bind(null, seq, key), { once: true });
    return;
  }
  const audio = currentEl;
  audio.play().catch(() => {
    if (seq === bgmPlaySeq && currentEl === audio) pendingBgm = key;
  });
}

// 本編タイトルとVSの選択曲では、次の場面に移った後の分まで取らない。
// 元のMP3の連続した区間をそのまま渡す。タイトルの先頭192KiBには約95KiBのジャケットも含む。
// iOS・非対応環境、Rangeを返さないサーバーでは従来のURLを同じ要素で再生する。
const mp3Streams = new Map();
function streamMp3(audio, url, key) {
  const nav = globalThis.navigator;
  if (!globalThis.MediaSource?.isTypeSupported?.("audio/mpeg") || !globalThis.URL?.createObjectURL
      || /iPhone|iPad|iPod/.test(nav?.userAgent) || (nav?.platform === "MacIntel" && nav.maxTouchPoints > 1)) return url;
  let media, src;
  try {
    media = new MediaSource();
    src = URL.createObjectURL(media);
  } catch { return url; }
  const controller = new AbortController();
  let buffer, offset = 0, size, loading = false;
  const close = () => {
    if (!mp3Streams.delete(src)) return;
    clearTimeout(timer);
    controller.abort();
    audio.removeEventListener("timeupdate", fill);
    audio.removeEventListener("waiting", fill);
    audio.removeEventListener("error", fallback, true);
    media.removeEventListener("sourceopen", open);
    media.removeEventListener("sourceclose", close);
    buffer?.removeEventListener("updateend", appended);
    buffer?.removeEventListener("error", fallback);
    URL.revokeObjectURL(src);
  };
  function fallback(event) {
    if (controller.signal.aborted) return;
    // この要素を使い続ける間だけ、MSEの失敗を通常URLでの再試行に置き換える。
    if (event?.target === audio) event.stopImmediatePropagation();
    releasePacked(src);
    if (audio.src !== src || (audio !== currentEl && preparedBgm.get(url)?.audio !== audio)) return;
    const time = audio.currentTime;
    audio.src = url;
    audio.load();
    if (time > 0) audio.currentTime = time;
    if (audio === currentEl && currentKey === key) resumeStreamFallback(bgmPlaySeq, key);
  }
  // sourceopen・取得・追加のいずれかが止まっても先読み全体の期限（8秒）より前に戻す。
  let timer = setTimeout(fallback, 5000);
  function open() {
    try {
      buffer = media.addSourceBuffer("audio/mpeg");
      buffer.addEventListener("error", fallback);
      buffer.addEventListener("updateend", appended);
      fill();
    } catch { fallback(); }
  }
  async function fill() {
    if (!buffer || loading || controller.signal.aborted || offset === size) return;
    try {
      const ranges = audio.buffered;
      if (ranges.length && ranges.end(ranges.length - 1) - audio.currentTime > 15) return;
      loading = true;
      if (offset) timer = setTimeout(fallback, 5000);
      const last = offset + (offset ? 512 : 192) * 1024 - 1;
      const response = await fetch(url, { headers: { Range: "bytes=" + offset + "-" + last }, signal: controller.signal });
      const range = /^bytes (\d+)-(\d+)\/(\d+)$/i.exec(response.headers.get("Content-Range"));
      if (response.status !== 206 || !range || +range[1] !== offset || (size && size !== +range[3])) return fallback();
      size = +range[3];
      const bytes = await response.arrayBuffer();
      if (controller.signal.aborted) return;
      if (!bytes.byteLength || offset + bytes.byteLength !== +range[2] + 1 || +range[2] !== Math.min(last, size - 1)) return fallback();
      offset += bytes.byteLength;
      buffer.appendBuffer(bytes);
    } catch { fallback(); }
  }
  function appended() {
    clearTimeout(timer);
    loading = false;
    if (offset < size) return fill();
    try { media.endOfStream(); } catch { fallback(); }
  }
  mp3Streams.set(src, close);
  media.addEventListener("sourceopen", open, { once: true });
  media.addEventListener("sourceclose", close);
  audio.addEventListener("timeupdate", fill);
  audio.addEventListener("waiting", fill);
  audio.addEventListener("error", fallback, true);
  return src;
}

// 圧縮音源のまま最大3曲を保持する。全曲のPCMデコードや一括取得はしない。
// canplay は再生開始可能の目安。iOSの自動再生許可を得たことにはしない。
const preparedBgm = new Map();
const BGM_PREPARE_MAX = 3;
function discardPrepared(entry) {
  entry.cancel?.();
  entry.audio.pause();
  releasePacked(entry.audio.src);
  entry.audio.removeAttribute("src");
  entry.audio.load();
}

/** 必要になった1曲だけ、取得・復号とAudio要素の再生準備まで待つ。失敗は次回再試行。 */
export function preloadBgm(key, { stream = false } = {}) {
  if (!bgmEnabled()) return Promise.resolve(false);
  const url = bgmUrl(key);
  if (!url) return Promise.resolve(false);
  // HTMLMediaElementを持たない環境ではURLの復元まで。
  if (typeof Audio.prototype.load !== "function") return bgmSource(url).then(() => true, () => false);
  if (key === currentKey && currentEl) {
    const audio = currentEl;
    if (audio.readyState >= 3) return Promise.resolve(true);
    if (audio.error) return Promise.resolve(false);
    // 直前の呼び出しが既に再生要求した曲は、別のAudio要素を作らず同じ読込を待つ。
    if (typeof audio.removeEventListener !== "function") return Promise.resolve(false);
    return new Promise(resolve => {
      const finish = loaded => {
        clearTimeout(timer);
        audio.removeEventListener("canplay", loadedTrack);
        audio.removeEventListener("error", failedTrack);
        resolve(loaded);
      };
      const loadedTrack = () => finish(true), failedTrack = () => finish(false);
      audio.addEventListener("canplay", loadedTrack, { once: true });
      audio.addEventListener("error", failedTrack, { once: true });
      const timer = setTimeout(failedTrack, 8000);
    });
  }
  if (key === "bgm_continue_urgent" && !url.endsWith(".bgm")) return prepareContinueBgm(url);
  if (preparedBgm.has(url)) return preparedBgm.get(url).ready;
  while (preparedBgm.size >= BGM_PREPARE_MAX) {
    const [oldUrl, old] = preparedBgm.entries().next().value;
    preparedBgm.delete(oldUrl); discardPrepared(old);
  }
  const entry = { audio: new Audio(), loaded: false, ready: null };
  entry.audio.preload = "auto";
  entry.ready = new Promise(resolve => {
    let settled = false;
    const finish = loaded => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      entry.audio.removeEventListener("canplay", loadedTrack);
      entry.audio.removeEventListener("error", failedTrack);
      entry.cancel = null;
      entry.loaded = loaded;
      if (!loaded) {
        if (preparedBgm.get(url) === entry) preparedBgm.delete(url);
        // タップ後はタイトルのプレイヤーが取得を引き継いでいる。先読みの時間切れで止めない。
        if (!entry.startStreaming || currentEl !== entry.audio) discardPrepared(entry);
      }
      resolve(loaded);
    };
    const loadedTrack = () => finish(true), failedTrack = () => finish(false);
    entry.cancel = failedTrack;
    entry.audio.addEventListener("canplay", loadedTrack);
    entry.audio.addEventListener("error", failedTrack);
    const timer = setTimeout(failedTrack, 8000); // 通信・復号・メディア準備の合計上限
    // MP3も場面の絵と書体の後に取り始める（1曲1〜4MBを、ブラウザが先の方まで一度に読むため。#6012）。待つのは上の8秒に収まる間だけ。
    const turn = key === "title" || !line || url.endsWith(".bgm") ? null : afterSceneArt(5000);
    (turn ? turn.then(() => bgmSource(url)) : bgmSource(url)).then(source => {
      if (settled) return; // タイムアウト/破棄後の遅い完了を再生へ持ち越さない。
      if (stream && key === "title" && /\.mp3$/i.test(source)) source = streamMp3(entry.audio, source, key);
      packedInUse.add(source);
      entry.audio.src = source;
      entry.audio.load();
      if (entry.audio.readyState >= 3) loadedTrack();
      entry.startStreaming?.();
    }, failedTrack);
  });
  preparedBgm.set(url, entry);
  return entry.ready;
}

// 作業台の間だけ、通常の曲と同じミュート・音量・会話からの復帰を使う。
const CRAFT_MIX = "craft_seam";
let craftScore = null;
export function craftMusicActive(score = craftScore) {
  return !!score && score === craftScore && requestedBgm() === CRAFT_MIX;
}
export function mountCraftMusic(score) {
  const previous = requestedBgm();
  craftScore = score;
  playBgm(CRAFT_MIX);
  return () => {
    if (craftScore !== score) return;
    craftScore = null;
    if (requestedBgm() === CRAFT_MIX) playBgm(previous);
  };
}

export function playBgm(key, { resumeFading = false, continueCraft = false } = {}) {
  if (continueCraft && key === "bgm_tournament_craft" && craftMusicActive()) return;
  if (key === CRAFT_MIX && (!craftScore || currentKey === key)) return;
  // 取得・復号の失敗で要素を手放した曲は、同じキーでも次の要求で再試行する。
  if (key === currentKey && currentEl && !preparedBgm.has(bgmUrl(key))) return;
  // ミュート解除・音声解禁で同じ予約を再開する場合、待機中の演出音量を保つ。
  const pendingDuck = key && key === pendingBgm ? bgmDuck : 1;
  stopBgm(0.6);
  if (pendingDuck !== 1) duckBgm(pendingDuck, 0);
  currentKey = key;
  if (!key) return;
  // 無音の新しい曲は、設定を戻したときにだけ取りに行く。すでに鳴った曲は applyVolumes が位置を保つ。
  if (!bgmEnabled()) { pendingBgm = key; currentKey = null; return; }
  const c = ensureCtx();
  const url = key === CRAFT_MIX ? null : bgmUrl(key);
  const allowReuseBeforeCtx = !!(reusableBgmEl && audioUnlocked && url);
  // タイトル曲は起動中に先読みしても、最初の操作までは再生しない。
  if ((key === "title" && !audioUnlocked) || (!allowReuseBeforeCtx && (!c || c.state === "suspended" || c.state === "interrupted"))) { pendingBgm = key; currentKey = null; return; }
  if (key === CRAFT_MIX) {
    const stop = craftScore.start(c, bgmBus, BGM_GAIN.bgm_tournament_craft, () => {
      if (synthStop === stop) playBgm("bgm_tournament_craft");
    });
    synthStop = stop;
    return;
  }
  // 短い会話を SKIP して元の曲に戻るときは、消えかけの曲を同じ位置と音量から戻す。
  const previous = resumeFading && fadingBgm(key);
  if (previous) {
    retiringBgm.delete(previous);
    currentEl = previous;
    resetBgmTempo();
    fadeEl(previous, () => bgmLevel(key), 600);
    return;
  }
  if (url) {
    const packed = url.endsWith(".bgm");
    const reuse = !!reusableBgmEl && key !== "bgm_continue_urgent";
    const cached = reuse ? null : preparedBgm.get(url);
    const prepared = reuse ? null
      : key === "bgm_continue_urgent" && preparedContinue?.url === url ? preparedContinue
      : cached || null;
    if (cached) preparedBgm.delete(url);
    if (prepared && prepared === preparedContinue) preparedContinue = null;
    if (key === "bgm_continue_urgent" && prepared && prepared.audio.readyState < 3) {
      releasePacked(prepared.audio.src);
      prepared.audio.removeAttribute("src"); prepared.audio.load();
      synthStop = startSynth(SYNTH_FALLBACK[key]);
      return; // 音源を待っている間に、20秒のカウントだけ進ませない。
    }
    // MP3も、いま要る絵が届いてから取り始める。取り始めると、ブラウザが先の方まで一度に読み、絵と回線を分け合う（#6012）。
    const turn = !prepared && !packed && line && !["title", "bgm_continue_urgent"].includes(key) ? afterSceneArt(BGM_LINE_WAIT_MS) : null;
    const seq = ++bgmPlaySeq;
    const a = reuse ? reusableBgmEl : (prepared?.audio || (packed || turn ? new Audio() : new Audio(url)));
    if (reuse) {
      reusableCleanup?.();
      reusableCleanup = null;
      if (reusableTrackActive) {
        elFades.get(a)?.(false);
        retiringBgm.delete(a);
        const prevSrc = a.src;
        a.pause();
        reusableTrackActive = false;
        releasePacked(prevSrc);
      }
    } else {
      a.preload = "auto";
      a.muted = bgmSilences > 0;
      a.loop = key !== "bgm_staff_roll";
      // スタッフロールの曲は一度だけ。自然終了後のタップや画面回転で先頭から再開しない。
      if (!a.loop) a.addEventListener("ended", () => {
        if (currentEl === a && bgmPlaySeq === seq) stopBgm(0);
      }, { once: true });
      a.volume = 0;
      resetBgmTempo();
      a.playbackRate = key === "bgm_continue_urgent" && !packed ? 1.08 : 1; // EMGコールの速度補正
      a.preservesPitch = keepBgmPitch(key);
    }
    currentEl = a;
    const isCurrent = () => currentEl === a && bgmPlaySeq === seq;
    const fallBackContinue = () => {
      if (!isCurrent() || key !== "bgm_continue_urgent") return false;
      currentEl = null;
      a.pause();
      releasePacked(a.src);
      if (SYNTH_FALLBACK[key]) synthStop = startSynth(SYNTH_FALLBACK[key]);
      return true;
    };
    const retryOnGesture = () => {
      if (!isCurrent()) return;
      currentEl = null;
      if (reuse) {
        reusableCleanup?.();
        reusableCleanup = null;
        if (reusableTrackActive) {
          const prevSrc = a.src;
          a.pause();
          reusableTrackActive = false;
          releasePacked(prevSrc);
        }
      } else {
        a.pause();
        releasePacked(a.src);
      }
      pendingBgm = key;
    };
    const onError = () => { if (isCurrent() && !fallBackContinue()) retryOnGesture(); };
    const onEnded = () => { if (isCurrent()) stopBgm(0); };
    const loopIn = LOOP_IN[key];
    const onLoop = () => {
      if (currentEl === a && currentKey === key && a.loop && a.currentTime < .05 && a.duration > loopIn) a.currentTime = loopIn;
    };
    if (loopIn) a.addEventListener("seeked", onLoop);
    a.addEventListener("error", onError, { once: true });
    if (reuse) {
      if (key === "bgm_staff_roll") a.addEventListener("ended", onEnded, { once: true });
      reusableCleanup = () => {
        a.removeEventListener?.("error", onError);
        if (loopIn) a.removeEventListener?.("seeked", onLoop);
        if (key === "bgm_staff_roll") a.removeEventListener?.("ended", onEnded);
      };
    }
    const start = () => {
      if (!isCurrent()) return; // 読み込み中に別曲へ移った場合、古い曲を鳴らさない。
      if (rotateHeld) { a.volume = bgmLevel(key); return; } // 回転ガード中に替わった曲は、縦に戻した時に鳴らし始める
      a.play().catch(() => {
        if (!fallBackContinue() && isCurrent()) {
          pendingBgm = key;
        }
      });
      fadeEl(a, () => bgmLevel(key), key === "bgm_continue_urgent" ? 160 : 1200);
    };
    const assignReuse = (sourceUrl) => {
      if (!isCurrent()) return;
      elFades.get(a)?.(false);
      retiringBgm.delete(a);
      const prevSrc = a.src || "";
      // タイトル曲は entry.js が開いた瞬間から同じ要素で鳴らしている場合がある。
      // そのまま引き継ぎ、src の差し替えで頭に戻したり音量を落としたりしない。
      const sameTitle = key === "bgm_vs_title"
        && prevSrc.split(/[?#]/)[0].endsWith("/bgm_vs_title.mp3");
      a.preload = "auto";
      a.muted = bgmSilences > 0;
      a.loop = key !== "bgm_staff_roll";
      if (!sameTitle) a.volume = 0;
      resetBgmTempo();
      a.playbackRate = key === "bgm_continue_urgent" && !packed ? 1.08 : 1;
      a.preservesPitch = keepBgmPitch(key);
      // VS選択曲は初回タップで解禁した同じ要素に渡す。次の店へ進めば残りの取得も止める。
      if (!sameTitle) {
        a.src = (key === "bgm_vs_title" || key === "bgm_vs_select" || key === "bgm_vs_duel") && /\.mp3$/i.test(sourceUrl) ? streamMp3(a, sourceUrl, key) : sourceUrl;
      }
      reusableTrackActive = true;
      if (prevSrc && prevSrc !== sourceUrl && !sameTitle) releasePacked(prevSrc);
      start();
    };
    if (cached && !cached.loaded && key === "title" && !packed) {
      // MP3は取得の途中でも同じ要素で再生を予約できる。canplay が操作を待つ端末にも対応する。
      cached.startStreaming = start;
      if (a.src) start();
    } else if (cached && !cached.loaded) {
      // 先読み中に再生要求が追いついても同じ要素を引き継ぐ。完了前に曲を替えたら破棄。
      cached.ready.then(ready => {
        if (!isCurrent()) { discardPrepared(cached); return; }
        if (ready) start();
        else {
          retryOnGesture();
          if (SYNTH_FALLBACK[key]) synthStop = startSynth(SYNTH_FALLBACK[key]);
        }
      });
    } else if (prepared) start();
    else if (packed) {
      bgmSource(url).then((source) => {
        if (!isCurrent()) return;
        packedInUse.add(source); // 止まるまで Blob を解放しない
        if (reuse) assignReuse(source);
        else { a.src = source; start(); }
      }, (error) => {
        if (!isCurrent()) return;
        retryOnGesture();
        if (SYNTH_FALLBACK[key]) synthStop = startSynth(SYNTH_FALLBACK[key]);
        console.warn("[BGM] Could not load game audio", key, error);
      });
    } else if (turn) {
      turn.then(() => {
        if (!isCurrent()) return;
        if (reuse) assignReuse(url);
        else { a.src = url; start(); }
      });
    } else if (reuse) assignReuse(url);
    else start();
  } else if (SYNTH_FALLBACK[key]) {
    synthStop = startSynth(SYNTH_FALLBACK[key]);
  }
}

/** 一時的に BGM を無音にする。ui を指定すると、同じ範囲の UI 効果音も止める。 */
export function silenceBgm({ ui = false } = {}) {
  bgmSilences++;
  if (ui && ++uiSilences === 1) {
    for (const voice of seVoices) if (isUiSe(voice.file)) voice.stop();
  }
  if (currentEl && (currentEl !== reusableBgmEl || reusableTrackActive)) currentEl.muted = true;
  for (const a of retiringBgm.keys()) a.muted = true;
  bgmBus?.gain.cancelScheduledValues?.(ctx.currentTime);
  if (bgmBus) bgmBus.gain.value = 0;
  let released = false;
  return () => {
    if (released) return;
    released = true;
    if (ui) uiSilences--;
    if (--bgmSilences) return;
    if (currentEl && (currentEl !== reusableBgmEl || reusableTrackActive)) currentEl.muted = false;
    for (const a of retiringBgm.keys()) a.muted = false;
    bgmBus?.gain.cancelScheduledValues?.(ctx.currentTime);
    if (bgmBus) bgmBus.gain.value = config.mute || config.muted || bgmPaused ? 0 : config.bgmVolume * bgmDuck;
  };
}

/**
 * 会話の「BGMの息継ぎ」（#2828）: 今の曲だけを level 倍へ ms かけて寄せる（0.5 ≒ −6dB、1 で戻す）。
 * 音量設定・曲ごとの補正は保ち、曲を替えると stopBgm が元の音量へ戻す。
 */
export function duckBgm(level = 1, ms = 150) {
  if (bgmDuck === level) return;
  bgmDuck = level;
  if (currentEl && (currentEl !== reusableBgmEl || reusableTrackActive)) fadeEl(currentEl, () => bgmLevel(currentKey), ms);
  if (bgmBus) {
    const target = config.mute || config.muted || bgmPaused || bgmSilences ? 0 : config.bgmVolume * level;
    bgmBus.gain.cancelScheduledValues?.(ctx.currentTime);
    if (bgmBus.gain.setTargetAtTime) bgmBus.gain.setTargetAtTime(target, ctx.currentTime, Math.max(.01, ms / 3000));
    else bgmBus.gain.value = target;
  }
}

export function stopBgm(fadeSec = 0.8, { cancelDownload = false } = {}) {
  versusScore?.stop();
  const stopSeq = ++bgmPlaySeq;
  const key = currentKey;
  currentKey = null;
  pendingBgm = null;
  if (currentEl) {
    const a = currentEl;
    currentEl = null;
    if (a === reusableBgmEl) {
      reusableCleanup?.();
      reusableCleanup = null;
      if (reusableTrackActive) {
        retiringBgm.set(a, key);
        fadeEl(a, 0, fadeSec * 1000).then((finished) => {
          if (!finished || bgmPlaySeq !== stopSeq) return;
          const prevSrc = a.src;
          a.pause();
          reusableTrackActive = false;
          releasePacked(prevSrc);
          retiringBgm.delete(a);
        });
      }
    } else {
      retiringBgm.set(a, key);
      fadeEl(a, 0, fadeSec * 1000).then((finished) => {
        if (!finished) return;
        a.pause();
        releasePacked(a.src);
        // pause() alone can keep downloading a multi-MB track during the next scene.
        // The title track (4.5MB) is never needed by the scene that follows it.
        if ((cancelDownload || key === "title") && a.networkState === 2 /* NETWORK_LOADING */ && a.src && !a.src.startsWith("blob:")) {
          a.removeAttribute("src");
          a.load();
        }
        retiringBgm.delete(a);
      });
    }
  }
  if (synthStop) { synthStop(fadeSec); synthStop = null; }
  bgmDuck = 1;
  bgmPaused = false;
  resetBgmTempo();
  bgmBus?.gain.cancelScheduledValues?.(ctx.currentTime);
  if (bgmBus) bgmBus.gain.value = config.mute || config.muted || bgmSilences ? 0 : config.bgmVolume;
}

const elFades = new WeakMap();
function fadeEl(a, to, ms) {
  return new Promise((res) => {
    elFades.get(a)?.(false); // 前のフェードを止め、切替途中の音量の再上昇を防ぐ。
    const finish = (completed) => {
      if (elFades.get(a) === finish) elFades.delete(a);
      res(completed);
    };
    elFades.set(a, finish);
    const from = a.volume;
    const t0 = performance.now();
    const step = () => {
      if (elFades.get(a) !== finish) return;
      const k = ms <= 0 ? 1 : Math.min(1, (performance.now() - t0) / ms);
      const target = typeof to === "function" ? to() : to;
      a.volume = Math.max(0, Math.min(1, from + (target - from) * k));
      if (k < 1) requestAnimationFrame(step); else finish(true);
    };
    step();
  });
}

// 合成BGM: 小さなステップシーケンサ。battle=四つ打ち＋ベースのアルペジオ（大会の熱）、
// tension=心音のようなキックとパッド（控室）、calm=柔らかいパッド
function startSynth(kind) {
  const c = ensureCtx();
  const out = c.createGain();
  out.gain.value = 0;
  out.gain.linearRampToValueAtTime(1, c.currentTime + 1.2);
  out.connect(bgmBus);
  const bpm = kind === "panic" ? 168 : kind === "battle" ? 124 : kind === "tension" ? 80 : 68;
  const stepDur = 60 / bpm / 4;
  const bass = kind === "battle" ? [45, 45, 57, 45, 48, 48, 60, 48, 43, 43, 55, 43, 41, 41, 53, 52] : [45, 0, 0, 0, 43, 0, 0, 0, 41, 0, 0, 0, 40, 0, 0, 0];
  const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);
  let step = 0;
  let next = c.currentTime + 0.05;
  const startAt = next;
  let alive = true;

  const voice = (freq, t, dur, type, vol) => {
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = type;
    o.frequency.value = freq;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(out);
    o.start(t);
    o.stop(t + dur + 0.05);
  };
  const kick = (t, vol) => {
    const o = c.createOscillator();
    const g = c.createGain();
    o.frequency.setValueAtTime(140, t);
    o.frequency.exponentialRampToValueAtTime(45, t + 0.18);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.25);
    o.connect(g).connect(out);
    o.start(t);
    o.stop(t + 0.3);
  };
  const hat = (t, vol) => {
    const len = Math.floor(c.sampleRate * 0.04);
    const buf = c.createBuffer(1, len, c.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const s = c.createBufferSource();
    s.buffer = buf;
    const f = c.createBiquadFilter();
    f.type = "highpass";
    f.frequency.value = 7000;
    const g = c.createGain();
    g.gain.value = vol;
    s.connect(f).connect(g).connect(out);
    s.start(t);
  };

  const schedule = () => {
    if (!alive) return;
    if (bgmPaused) { next = c.currentTime + .05; setTimeout(schedule, 60); return; }
    while (next < c.currentTime + 0.25) {
      const s = step % 16;
      if (kind === "battle") {
        if (s % 4 === 0) kick(next, 0.5);
        if (s % 4 === 2) hat(next, 0.12);
        if (s % 2 === 1) hat(next, 0.05);
        const n = bass[s];
        if (n) voice(mtof(n), next, stepDur * 0.9, "sawtooth", 0.07);
        if (s === 0 && step % 64 === 0) [69, 72, 76].forEach((m) => voice(mtof(m), next, stepDur * 14, "triangle", 0.03));
      } else if (kind === "panic") {
        // 同期的な鼓動と追い立てる低音。短い台詞の可聴域を空けた軽い合成ループ。
        if (s === 0 || s === 7 || s === 10) kick(next, s === 0 ? 0.44 : 0.24);
        if (s % 2 === 1) hat(next, 0.035);
        if (s === 3 || s === 11) hat(next, 0.08);
        const n = [40,0,40,0,43,0,40,0,38,0,38,0,35,0,38,0][s];
        if (n) voice(mtof(n), next, stepDur * 1.6, "triangle", 0.042);
        if (s === 0 && step % 32 === 0) voice(mtof(52), next, stepDur * 26, "sine", 0.023);
      } else if (kind === "board") {
        // 4小節で戻る暖かなパッドと、火種を思わせる疎らな高音。打楽器は置かない。
        const chords = [[48, 55, 62, 64], [45, 52, 59, 60], [41, 48, 55, 57], [43, 50, 57, 59]];
        const chord = chords[Math.floor(step / 16) % chords.length];
        if (s === 0) chord.forEach(m => voice(mtof(m), next, stepDur * 18, "sine", .018));
        if (s === 4 || s === 12) voice(mtof(chord[s === 4 ? 2 : 3] + 12), next, stepDur * 5, "sine", .022);
      } else if (kind === "tension") {
        if (s === 0 || s === 3) kick(next, s === 0 ? 0.35 : 0.22);
        if (s === 0 && step % 32 === 0) [57, 60, 64].forEach((m) => voice(mtof(m), next, stepDur * 30, "sine", 0.025));
        if (s % 4 === 2) hat(next, 0.03);
      } else {
        if (s === 0 && step % 32 === 0) [bass[(step / 16) % 16] || 45, 57, 64, 67].forEach((m) => voice(mtof(m + 12), next, stepDur * 30, "sine", 0.02));
      }
      // コンティニュー専用: 前半168 BPM → 20秒後196 BPM。諦めさせない圧迫感。
      const panicBpm = 168 + Math.min(28, Math.max(0, next - startAt) * 1.4);
      next += kind === "panic" ? 60 / panicBpm / 4 : stepDur;
      step++;
    }
    setTimeout(schedule, 60);
  };
  schedule();
  return (fadeSec = 0.8) => {
    alive = false;
    out.gain.cancelScheduledValues(c.currentTime);
    out.gain.setValueAtTime(out.gain.value, c.currentTime);
    out.gain.linearRampToValueAtTime(0, c.currentTime + fadeSec);
    setTimeout(() => out.disconnect(), fadeSec * 1000 + 200);
  };
}




