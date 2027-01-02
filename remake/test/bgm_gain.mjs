// 実audioモジュールのフェード/設定変更でも、サメちゃんの曲の音量補正が戻らない。
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import vm from "node:vm";
const config = { bgmVolume: .6, seVolume: .5 }, elements = [], frames = [];
let now = 0;
class Audio {
  constructor(url) { this.src = url; this.volume = 0; this.paused = true; this.readyState = 4; elements.push(this); }
  play() { this.paused = false; return Promise.resolve(); } pause() { this.paused = true; }
  addEventListener() {}
}
class AudioContext {
  state = "running"; destination = {};
  createGain() { return { gain: { value: 0 }, connect() {} }; }
}
const context = vm.createContext({ Audio, window: { AudioContext }, document: { hidden: false }, Math, Promise,
  performance: { now: () => now }, requestAnimationFrame: (fn) => frames.push(fn) });
const module = new vm.SourceTextModule(await fs.readFile(new URL("../js/core/audio.js", import.meta.url), "utf8"), { context });
await module.link((s) => {
  const exports = s.endsWith("state.js") ? { config } : { bgmUrl: (key) => `/${key}.mp3` };
  return new vm.SyntheticModule(Object.keys(exports), function () { for (const [key, value] of Object.entries(exports)) this.setExport(key, value); }, { context });
});
await module.evaluate(); const audio = module.namespace;
const step = (ms) => { now += ms; const pending = frames.splice(0); pending.forEach((fn) => fn()); };
audio.playBgm("sweets_or_sweets"); step(1500);
assert.equal(elements[0].volume, .33);
config.bgmVolume = .2; audio.applyVolumes(); assert(Math.abs(elements[0].volume - .11) < 1e-9);
audio.playBgm("tonari"); step(1500); assert.equal(elements[1].volume, .2); assert.equal(elements[0].volume, 0);
audio.playBgm("sweets_or_sweets"); config.bgmVolume = .4; audio.applyVolumes(); step(1500);
assert(Math.abs(elements[2].volume - .22) < 1e-9, "Fade overwrote the new setting or track gain");
// 会話の「BGMの息継ぎ」（#2828）: 曲の補正と音量設定を保ったまま約 −6dB へ寄せ、戻す。曲を替えると寄せは外れる
audio.duckBgm(.5, 150); step(200);
assert(Math.abs(elements[2].volume - .11) < 1e-9, "duck keeps the track gain and volume setting");
assert.equal(audio.bgmDuckLevel(), .5);
config.bgmVolume = .2; audio.applyVolumes(); assert(Math.abs(elements[2].volume - .055) < 1e-9, "settings change while ducked");
config.bgmVolume = .4; audio.applyVolumes();
audio.duckBgm(1, 400); step(450); assert(Math.abs(elements[2].volume - .22) < 1e-9, "duck released");
audio.duckBgm(.5); audio.playBgm("tonari"); step(1500);
assert.equal(audio.bgmDuckLevel(), 1); assert.equal(elements[3].volume, .4, "a new track starts unducked");
// 詩の無音は切替中の旧曲・新曲、音量変更、重複した区間をまたぐ。
const release = audio.silenceBgm();
assert.equal(elements[3].muted, true);
audio.playBgm("another");
assert.equal(elements[3].muted, true);
assert.equal(elements[4].muted, true);
config.bgmVolume = .3; audio.applyVolumes(); step(1500);
assert.equal(elements[4].muted, true);
const releaseNested = audio.silenceBgm();
release(); release();
assert.equal(elements[4].muted, true);
releaseNested();
assert.equal(elements[4].muted, false);
assert.equal(elements[4].volume, .3);
// 詩の無音テストは音量設定を .3 にする。以降の盤BGM復元検査は、直前までの .4 を前提にしている。
config.bgmVolume = .4;
audio.applyVolumes();
console.log("[BGM gain] PASS: shark track lowered, settings/fades retain gain, other tracks retain their setting, dialogue duck keeps both");

// The board borrows a real media-backed track without losing its gain/duck or reviving retiring media.
audio.playBgm("sweets_or_sweets"); step(1500); audio.duckBgm(.5, 0);
const releaseBoard = audio.createGrowthBoardAudio(); step(1500);
assert.equal(audio.currentBgm(), "bgm_growth_board");
releaseBoard(); step(1500);
assert.equal(audio.currentBgm(), "sweets_or_sweets");
assert.equal(audio.bgmDuckLevel(), .5);
assert(Math.abs(elements.at(-1).volume - .11) < 1e-9, "media restore retains track gain, current setting and prior duck");
assert(elements.slice(0, -1).every(a => a.volume === 0), "retiring board/previous media stay silent");
console.log("[BGM gain] PASS: media-backed board music restoration and retiring media");

// 本編の仮BGMは BGM_GAIN 未登録（倍率 1）。設定変更後も既定倍率が保たれること。
audio.duckBgm(1, 0);
config.bgmVolume = .4;
audio.applyVolumes();
for (const key of [
  "bgm_map", "bgm_tournament_wait", "bgm_result_emotional", "bgm_ending",
  "bgm_rival_shop", "bgm_dubai", "bgm_world_stage", "bgm_smoke_lab", "bgm_ch5_duel", "bgm_yuzugaya",
]) {
  audio.playBgm(key); step(1500);
  assert.equal(audio.currentBgm(), key, key);
  assert(Math.abs(elements.at(-1).volume - .4) < 1e-9, `${key} keeps default gain and volume setting`);
}
console.log("[BGM gain] PASS: story placeholder tracks use default gain");


// 音量ゼロで曲を切り替えても取得せず、設定を戻すと最後に要求された曲だけ始まる。
audio.stopBgm(0);
config.bgmVolume = 0;
audio.applyVolumes();
const beforeSilentTracks = elements.length;
assert.equal(await audio.preloadBgm("tonari"), false);
audio.playBgm("tonari");
audio.playBgm("bgm_dubai");
audio.unlockAudio({ warm: false });
assert.equal(audio.requestedBgm(), "bgm_dubai");
assert.equal(elements.length, beforeSilentTracks);
config.bgmVolume = .4;
audio.applyVolumes();
step(1500);
assert.equal(elements.length, beforeSilentTracks + 1);
assert.equal(elements.at(-1).src, "/bgm_dubai.mp3");
assert.equal(elements.at(-1).volume, .4);

// SKIP can finish a scene with temporary music while the previous track is still fading.
const city = elements.at(-1);
city.currentTime = 42;
audio.playBgm("sweets_or_sweets"); step(96);
const theme = elements.at(-1);
const cityVolume = city.volume;
const beforeRestore = elements.length;
audio.playBgm("bgm_dubai", { resumeFading: true });
assert.equal(elements.length, beforeRestore, "restore the fading track without starting a second copy");
assert.equal(city.currentTime, 42);
assert.equal(city.volume, cityVolume, "resume the fade from the current volume");
step(1500);
await Promise.resolve();
assert.equal(city.paused, false, "the interrupted fade does not pause the restored track");
assert.equal(city.volume, .4);
assert.equal(theme.paused, true);

// 休業日の店でミュートを解除しても、研究所に着くまでは店内の音量を保つ。
for (const resume of [audio.applyVolumes, () => audio.unlockAudio({ warm: false })]) {
  config.mute = true;
  audio.playBgm("tonari");
  audio.duckBgm(.355);
  config.mute = false;
  resume();
  step(1500);
  assert.equal(audio.currentBgm(), "tonari");
  assert.equal(elements.at(-1).volume, config.bgmVolume * .355);
  audio.playBgm("bgm_smoke_lab");
  step(1500);
  assert.equal(elements.at(-1).volume, config.bgmVolume);
}

// 水煙VSの音楽設定（なし／小さめ／ふつう）は本編の設定と同じ保存先へ残る（#6429）。
// 保存しないとリロードで既定の 0.5 に戻っていた。
{
  const vsConfig = { bgmVolume: .35 };
  const saved = [];
  const CONFIG_KEY = "suien_remake_config";
  let raw = JSON.stringify({ bgmVolume: .35, textSpeed: 3, seVolume: .13 });
  let full = false;
  let applied = 0;
  const vsContext = vm.createContext({
    document: { hidden: false, addEventListener() {} },
    addEventListener() {},
    history: { state: null, replaceState(value) { this.state = value; } },
    localStorage: {
      getItem(key) { assert.equal(key, CONFIG_KEY); return raw; },
      setItem(key, value) {
        assert.equal(key, CONFIG_KEY);
        if (full) throw new Error("storage full");
        raw = value;
        saved.push(JSON.parse(value).bgmVolume);
      },
    },
    console,
  });
  const vsModule = new vm.SourceTextModule(
    await fs.readFile(new URL("../js/versus/bgm.js", import.meta.url), "utf8"), { context: vsContext });
  await vsModule.link((specifier) => {
    const exports = specifier.endsWith("core/state.js")
      ? { config: vsConfig, CONFIG_KEY }
      : specifier.endsWith("core/audio.js")
        ? { adoptBgmPlayer() {}, applyVolumes: () => { applied += 1; }, playBgm() {}, silenceBgm: () => () => {}, syncUnlockBgm() {} }
        : specifier.endsWith("core/story-audio.js")
          ? { storyBgm: (scene) => scene }
          : { createElementPrimer: () => null };
    return new vm.SyntheticModule(Object.keys(exports), function () {
      for (const [key, value] of Object.entries(exports)) this.setExport(key, value);
    }, { context: vsContext });
  });
  await vsModule.evaluate();
  const vsBgm = vsModule.namespace;
  vsConfig.bgmVolume = .5;
  vsBgm.initVersusBgm();
  assert.equal(vsConfig.bgmVolume, .35, "本編の中間音量を丸めずに復元する");
  assert.equal(vsBgm.bgmLevel(), 1, "中間の音量は近い段（小さめ）として表示する");
  raw = JSON.stringify({ bgmVolume: .05 });
  vsBgm.initVersusBgm();
  assert.equal(vsBgm.bgmLevel(), 1, "小さく鳴っているときに「なし」と表示しない");
  raw = JSON.stringify({ bgmVolume: .35, textSpeed: 1, seVolume: .13, unknown: true });
  vsBgm.setBgmLevel(0);
  assert.equal(vsConfig.bgmVolume, 0);
  assert.deepEqual(saved, [0], "「なし」が保存される");
  assert.deepEqual(JSON.parse(raw), { bgmVolume: 0, textSpeed: 1, seVolume: .13, unknown: true }, "他タブでの変更も残す");
  vsConfig.bgmVolume = .5;
  vsBgm.initVersusBgm();
  assert.equal(vsConfig.bgmVolume, 0, "再初期化しても消音を維持");
  vsBgm.setBgmLevel(2);
  assert.equal(vsConfig.bgmVolume, .5);
  assert.deepEqual(saved, [0, .5], "「ふつう」が保存される");
  assert.equal(vsBgm.bgmLevel(), 2);
  assert.equal(applied, 2, "変更のたびに音量へ反映する");
  vsBgm.setBgmLevel(9);
  assert.equal(vsConfig.bgmVolume, .5, "範囲外の段では変えない");
  assert.deepEqual(saved, [0, .5], "範囲外の段では保存しない");
  full = true;
  vsBgm.setBgmLevel(0);
  vsConfig.bgmVolume = .5;
  vsBgm.initVersusBgm();
  assert.equal(vsConfig.bgmVolume, 0, "書込失敗時は同一履歴で消音を保持");
  full = false;
  vsBgm.setBgmLevel(1);
  vsBgm.initVersusBgm();
  assert.equal(vsConfig.bgmVolume, .22, "保存復旧後に消音を解除できる");
  raw = "{";
  vsBgm.initVersusBgm();
  assert.equal(vsConfig.bgmVolume, 0);
  vsBgm.setBgmLevel(2);
  assert.equal(raw, "{", "読めない本編設定を上書きしない");
  console.log("[VS BGM level] PASS: 音楽設定が保存され、中間の値は近い段で表示される");
}

// タイトル曲は対戦側の読込前に開いた瞬間の再生を試み、ブロックされたら最初の操作で鳴り始める。
// 準備完了後は同じ要素・同じ位置のまま引き継ぎ、頭に戻らない。
{
  const handlers = new Map();
  const media = [];
  let blocked = true;
  class TitleAudio {
    constructor() { this.src = ""; this.volume = 0; this.paused = true; this.currentTime = 0; media.push(this); }
    setAttribute(name, value) { if (name === "src") this.src = value; }
    getAttribute(name) { return name === "src" ? this.src : null; }
    play() {
      if (blocked) return Promise.reject(new Error("autoplay blocked"));
      this.paused = false;
      return Promise.resolve();
    }
    pause() { this.paused = true; }
    addEventListener() {}
    removeEventListener() {}
  }
  const titleContext = vm.createContext({
    Audio: TitleAudio,
    window: {},
    navigator: { connection: {} },
    document: { hidden: false, documentElement: { dataset: {} }, addEventListener() {}, removeEventListener() {} },
    addEventListener(type, fn) { handlers.set(type, fn); },
    removeEventListener(type) { handlers.delete(type); },
    performance: { now: () => now },
    requestAnimationFrame: (fn) => frames.push(fn),
    btoa: (s) => Buffer.from(s, "binary").toString("base64"),
    console,
  });
  const primeModule = new vm.SourceTextModule(
    await fs.readFile(new URL("../js/versus/audio-prime.js", import.meta.url), "utf8"), { context: titleContext });
  await primeModule.link(() => { throw new Error("audio-prime must stay dependency-free"); });
  await primeModule.evaluate();
  const early = primeModule.namespace.createEarlyAudioUnlock();
  early.playTitle("../assets/audio/bgm/bgm_vs_title.mp3", .5);
  assert.equal(media.length, 1, "開いた時点でタイトル曲の要素を用意する");
  assert(media[0].src.endsWith("/bgm_vs_title.mp3"), "開いた時点でタイトル曲を読み始める");
  assert.equal(media[0].paused, true, "自動再生がブロックされる環境では無音のまま待つ");
  await Promise.resolve();
  blocked = false;
  handlers.get("wheel")();
  await Promise.resolve();
  assert.equal(media[0].paused, false, "最初の操作（ホイール等）で鳴り始める");
  step(1500);
  assert.equal(media[0].volume, .5, "音楽設定の音量までフェードインする");
  media[0].currentTime = 12;
  const handed = early.handoff();
  assert.equal(handed.element, media[0], "同じ要素を引き渡す");
  assert.equal(handed.unlocked, true);
  // 対戦側（core/audio.js）が同じ要素でタイトル曲を引き継ぐ。src・位置・音量を保つ。
  config.bgmVolume = .5;
  context.setTimeout = setTimeout;
  audio.adoptBgmPlayer({ element: handed.element, unlocked: handed.unlocked });
  const srcBefore = media[0].src;
  audio.playBgm("bgm_vs_title");
  step(1500);
  assert.equal(media[0].src, srcBefore, "引き継ぎで src を差し替えない");
  assert.equal(media[0].currentTime, 12, "引き継ぎで曲が頭に戻らない");
  assert.equal(media[0].paused, false, "引き継ぎ後も鳴り続ける");
  assert.equal(media[0].volume, .5, "引き継ぎで音量が落ちない");
  console.log("[VS title BGM] PASS: 開いた瞬間に再生を試み、最初の操作で鳴り、準備完了後も頭に戻らない");
}
