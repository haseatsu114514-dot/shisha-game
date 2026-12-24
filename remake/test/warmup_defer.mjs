// タイトルの先読み、地図の店ロゴと共通 UI 素材の読み込みを検証する。
// node --experimental-vm-modules remake/test/warmup_defer.mjs
// 既定の warmUiArt() は従来どおり店ロゴまで即時に読み、deferStores のときだけ
// アイドルコールバックまで店ロゴを始めない。途中で通常呼び出しが来たら即時に切り替わる。
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import vm from "node:vm";
import { inlineText } from "../js/core/util.js";

const STORE_URLS = ["assets/ui/store_logos/tonari.png", "assets/ui/store_logos/kemurikusa.png"];
const FACE_URLS = ["img/faces/face_sumi.webp", "img/faces/face_naru.webp"];

// 会話用フォントは起動時の preload から外し、同時呼び出しと失敗後の再試行を検証する。
{
  const html = await fs.readFile(new URL("../index.html", import.meta.url), "utf8");
  assert.doesNotMatch(html, /<link[^>]+rel="preload"[^>]+ZenOldMincho-Name-Bold\.woff2/);
  const source = await fs.readFile(new URL("../js/core/vn-fonts.js", import.meta.url), "utf8");
  const calls = [];
  let fail = false;
  const context = vm.createContext({ setTimeout, clearTimeout, document: { fonts: { load: (font, sample) => {
    calls.push([font, sample]);
    return fail ? Promise.reject(new Error("font unavailable")) : Promise.resolve([]);
  } } } });
  const module = new vm.SourceTextModule(source, { context });
  await module.link(() => { throw new Error("unexpected font loader import"); });
  await module.evaluate();
  const { loadVnFonts } = module.namespace;
  const first = loadVnFonts();
  assert.equal(loadVnFonts(), first, "concurrent calls share one Promise");
  await first;
  assert.equal(loadVnFonts(), first, "completed load stays cached");
  assert.deepEqual(calls.map(([font]) => font), ['700 20px "Suien Name"', '700 20px "Suien Gothic"']);
  assert(calls.every(([, sample]) => /[一-龯ぁ-ん]/.test(sample)));

  const retryContext = vm.createContext({ setTimeout, clearTimeout, document: { fonts: { load: (font) => {
    calls.push([font]);
    return fail ? Promise.reject(new Error("font unavailable")) : Promise.resolve([]);
  } } } });
  const retryModule = new vm.SourceTextModule(source, { context: retryContext });
  await retryModule.link(() => { throw new Error("unexpected font loader import"); });
  await retryModule.evaluate();
  fail = true;
  await assert.rejects(retryModule.namespace.loadVnFonts(), /font unavailable/);
  fail = false;
  await retryModule.namespace.loadVnFonts();
  assert.equal(calls.length, 6, "both faces retry after a failed attempt");

  const stalled = new vm.SourceTextModule(source, { context: vm.createContext({
    setTimeout: (fn) => setTimeout(fn, 10), clearTimeout,
    document: { fonts: { load: () => new Promise(() => {}) } },
  }) });
  await stalled.link(() => { throw new Error("unexpected font loader import"); });
  await stalled.evaluate();
  assert.deepEqual(Array.from(await stalled.namespace.loadVnFonts()), [], "stalled fonts fall back instead of holding the first scene");

  const noFonts = new vm.SourceTextModule(source, { context: vm.createContext({}) });
  await noFonts.link(() => { throw new Error("unexpected font loader import"); });
  await noFonts.evaluate();
  await noFonts.namespace.loadVnFonts();
}

async function loadUi({ loadImage = image => image.onload?.(), imageSize = 0, now = () => Date.now() } = {}) {
  const requested = [], idle = [];
  class Image {
    constructor() { this.naturalWidth = this.naturalHeight = imageSize; }
    set src(url) { requested.push(url); queueMicrotask(() => loadImage(this, url)); }
    decode() { return Promise.resolve(); }
  }
  const context = vm.createContext({
    Image, console, setTimeout, clearTimeout, queueMicrotask, Date: { now },
    document: { hidden: false, documentElement: { dataset: {} }, addEventListener() {} },
    window: { addEventListener() {} },
    requestIdleCallback: (fn) => { idle.push(fn); return idle.length; },
  });
  const module = new vm.SourceTextModule(
    await fs.readFile(new URL("../js/core/ui.js", import.meta.url), "utf8"), { context });
  const stubs = {
    "portrait-cover.js": { openPortraitCover: () => {} },
    "portrait-mode.js": { portraitOnly: () => false, RICH_DIALOG_BODY: "", syncMeasurePark: () => {} },
    "util.js": { $: () => null, el: () => ({}), inlineText, sleep: (ms) => new Promise((r) => setTimeout(r, ms)), nextFrame: () => Promise.resolve() },
    "bus.js": { on: () => {}, emit: () => {} },
    "audio.js": { SE: {}, setRainAmbience: () => {}, stopBgm: () => {} },
    "state.js": { state: {}, STAT_KEYS: [], config: {} },
    "backup-status.js": await import("../js/core/backup-status.js"),
    "transition-kit.js": { reducedMotion: () => false },
    "data.js": { DB: {}, displayName: () => "", faceIconUrl: () => "", allFaceIconUrls: () => FACE_URLS, assetUrl: (u) => u },
    "stats.js": { AFFINITY_RANK_PTS: [], step: () => 1 },
    "gain-notice.js": { gainSeenKey: () => null, bannerHold: () => 2200 },
    "stat-progress.js": { nextStepProgress: () => ({}), stepOfValue: () => 1 },
    "scene-art.js": { renderSceneArt: () => {}, sceneArtUrls: () => [] },
    "weather.js": { rainScene: () => {}, weatherOf: () => null, weatherSkyTone: () => "", rainProfile: () => ({ view: "none", place: "none" }), renderWeatherLayer: () => {} },
    "shop-haze.js": { syncShopHaze: () => {} },
    "transitions.js": { createSceneCurtain: () => {}, nightToMorning: () => {}, isCovering: () => false, takeSceneArrival: () => null, takeParkedCover: () => null, smokeArt: () => ({}), smokeIn: async () => {}, smokeOut: async () => {}, dateTypeReady: async () => true, plainDateType: () => {} },
    // 演出の置き先（VPO02・VPO18）。この検査は横の本編なので #fx に置くだけ
    "motion-frame.js": { mountMotion: (node, { host } = {}) => { host?.append?.(node); return { frame: { W: 1280, H: 720, portrait: false }, remove: () => node.remove?.() }; } },
    "store-logos.js": { allStoreLogoUrls: () => STORE_URLS },
    "chapter-title-art.js": { chapterTitleArt: () => "img/ui/chapter_title_ch1.webp", CHAPTER_TITLE_ART: [] },
    "ui-theme.js": { uiThemeFrame: () => "img/ui/frame.webp" },
    "module-loading.js": { withLoadingNotice: (p) => p, LOADING_NOTICE_DELAY_MS: 500 },
    "loading.js": { withLoading: (prepare) => Promise.resolve().then(() => prepare({})), comicLoadingRequired: () => false, loadingContinues: () => false, useSceneLoadingComics: () => false },
    "loading-flavors.js": await import("../js/core/loading-flavors.js"),
    "stage-fit.js": { syncBackdrop: () => {} },
    "dom-write.js": await import("../js/core/dom-write.js"), // 変化時だけ書く部品は、本物をそのまま使う（#3500）
    "loading-prefetch.js": {
      prepareImage: (url) => new Promise((resolve) => {
        const image = new Image();
        image.onload = () => resolve(true);
        image.onerror = () => resolve(false);
        image.src = url;
      }),
      loadingPrefetch: { warm: (_key, prepare) => Promise.resolve().then(prepare).then(Boolean, () => false) },
      lineFree: () => null, needNow: (load) => load,
    },
  };
  await module.link((specifier) => {
    const name = specifier.split("/").at(-1);
    const exports = stubs[name];
    assert(exports, `unstubbed import: ${specifier}`);
    return new vm.SyntheticModule(Object.keys(exports), function () {
      for (const [k, v] of Object.entries(exports)) this.setExport(k, v);
    }, { context });
  });
  await module.evaluate();
  return { ui: module.namespace, requested, idle };
}
const storeRequests = (requested) => requested.filter((u) => STORE_URLS.includes(u));

// 場面で一度読んだ画像も、後から固定UI用に keep へ昇格できる。
{
  const { ui, requested } = await loadUi();
  assert.equal(ui.imageReady.isReady('bench.webp'), false);
  assert.equal(await ui.imageReady('bench.webp'), true);
  assert.equal(ui.imageReady.isReady('bench.webp'), true);
  assert.equal(await ui.imageReady('bench.webp', 1500, { keep: true }), true);
  assert.equal(ui.imageReady.isReady('bench.webp'), true);
  assert.equal(requested.length, 2, 'released image is prepared again before keep resolves');
  await ui.imageReady('bench.webp', 1500, { keep: true });
  await ui.imageReady('bench.webp');
  assert.equal(requested.length, 2, 'kept image remains reusable');
}

// 読み込み中の昇格は通信を増やさず、時間切れ後も元の通信を受け取る。
{
  const pending = [];
  const { ui, requested } = await loadUi({ loadImage: image => pending.push(image) });
  const first = ui.imageReady('slow.webp', 5);
  const kept = ui.imageReady('slow.webp', 5, { keep: true });
  assert.equal(ui.imageReady.isReady('slow.webp'), false, 'in-flight image is not ready');
  assert.deepEqual(await Promise.all([first, kept]), [false, false]);
  assert.equal(await ui.imageReady('slow.webp', 5, { keep: true }), false);
  assert.equal(requested.length, 1, 'pending upgrade and expired wait share one request');
  const longer = ui.imageReady('slow.webp', 1500, { keep: true });
  pending.shift().onload();
  assert.equal(await longer, true);
  assert.equal(ui.imageReady.isReady('slow.webp'), true);
  assert.equal(await ui.imageReady('slow.webp', 5, { keep: true }), true);
  assert.equal(requested.length, 1, 'late completion clears the expired wait');
}

// 保持するつもりの画像も、取得に失敗したらキャッシュから除いて再試行する。
{
  let calls = 0;
  const { ui } = await loadUi({ loadImage: image => ++calls === 1 ? image.onerror() : image.onload() });
  assert.equal(await ui.imageReady('retry.webp', 1500, { keep: true }), false);
  assert.equal(ui.imageReady.isReady('retry.webp'), false, 'failed image is not marked ready');
  assert.equal(await ui.imageReady('retry.webp', 1500, { keep: true }), true);
  assert.equal(ui.imageReady.isReady('retry.webp'), true);
  assert.equal(await ui.imageReady('retry.webp', 1500, { keep: true }), true);
  assert.equal(calls, 2);
}

// 既定: 店ロゴも含めて即時に読む（従来どおり）。2回呼んでも二重に読まない。
{
  const { ui, requested } = await loadUi();
  await ui.warmUiArt();
  assert(FACE_URLS.every((u) => requested.includes(u)), "face icons are warmed");
  assert.deepEqual(storeRequests(requested).sort(), [...STORE_URLS].sort(), "store logos are warmed by default");
  const count = requested.length;
  await ui.warmUiArt();
  assert.equal(requested.length, count, "second call requests nothing new");
}

// deferStores: アイドルまでは店ロゴを始めず、本体の絵は先に読み終える。
{
  const { ui, requested, idle } = await loadUi();
  await ui.warmUiArt({ deferStores: true });
  assert(FACE_URLS.every((u) => requested.includes(u)), "core art is warmed first");
  assert.deepEqual(storeRequests(requested), [], "store logos wait for idle");
  assert.equal(idle.length, 1, "one idle callback is scheduled");
  idle[0]();
  await ui.warmStoreLogos();
  assert.deepEqual(storeRequests(requested).sort(), [...STORE_URLS].sort(), "idle starts the store logos");
}

// 遅延の予約後に通常呼び出しが来たら、その場で店ロゴを始める。
{
  const { ui, requested, idle } = await loadUi();
  const deferred = ui.warmUiArt({ deferStores: true });
  await ui.warmUiArt();
  assert.deepEqual(storeRequests(requested).sort(), [...STORE_URLS].sort(), "plain call starts logos immediately");
  idle.forEach((fn) => fn());
  await deferred;
  assert.equal(storeRequests(requested).length, STORE_URLS.length, "idle callback does not double-load");
}

// 待機の分離: uiArtReady はコアだけを待ち、店ロゴの待機は storeLogosReady の役目（マップが両方呼ぶ）。
{
  const { ui, requested } = await loadUi();
  await ui.warmUiArt({ deferStores: true });
  await ui.uiArtReady();
  assert.deepEqual(storeRequests(requested), [], "uiArtReady does not start store logos");
  await ui.storeLogosReady();
  assert.deepEqual(storeRequests(requested).sort(), [...STORE_URLS].sort(), "storeLogosReady starts and waits for logos");
  assert.equal(ui.storeLogosReady(), null, "once loaded, storeLogosReady does not wait");
}

// main.js: speculative jobs stop when START/LOAD changes the state owner.
{
  const main = await fs.readFile(new URL("../js/main.js", import.meta.url), "utf8");
  const { warmInBackground } = await import('../js/core/loading-prefetch.js');
  const warmUpSource = main.slice(main.indexOf("async function warmUp()"), main.indexOf("// テスト・デバッグ用フック"));
  for (const chapter of [1, 4]) {
    const calls = [];
    const frame = 'img/ui/vn-faithful/smoke-purple.webp';
    const ctx = {
      state: { chapter },
      document: { documentElement: { dataset: { uiTheme: 'smoke-purple' } } },
      uiThemeFrame: theme => theme === 'smoke-purple' ? frame : 'wrong-frame',
      savedGameJobs: () => assert.fail('a running game does not prepare another resume'),
      loadVnFonts: async () => calls.push('fonts'), lineQuiet: async () => {},
      loadRestOfVnFonts: async () => calls.push('rest of fonts'),
      loadDeferredDialogues: async () => calls.push('dialogue'),
      warmUiArt: async () => calls.push('ui'),
      imageReady: async u => calls.push(u), bgUrl: u => u,
      warmInBackground: (jobs, options) => warmInBackground(jobs, { ...options, yieldTask: async () => {} }),
    };
    await vm.runInNewContext(`${warmUpSource}\nwarmUp()`, ctx);
    assert(calls.includes(frame), 'title prepares the selected dialogue frame');
    assert.deepEqual(calls.slice(0, 2), ['fonts', 'dialogue'], 'the first conversation comes before art for later scenes');
    assert(!calls.includes('ui'), 'map art and store logos wait for the map');
    assert.equal(calls.at(-1), 'rest of fonts', 'the full font files come after everything else');
    assert.equal(calls.filter(u => u.startsWith('bg_')).length, chapter === 1 ? 2 : 0);
    calls.length = 0;
    ctx.warmInBackground = (jobs, options) => warmInBackground(jobs, {
      ...options, yieldTask: async () => { ctx.state = { chapter: 5 }; },
    });
    await vm.runInNewContext(`${warmUpSource}\nwarmUp()`, ctx);
    assert.deepEqual(calls, ['rest of fonts'], 'START/LOAD drops obsolete preparation before any I/O; every scene uses the full fonts');
  }

  const engine = await fs.readFile(new URL("../js/vn/engine.js", import.meta.url), "utf8");
  const entry = engine.slice(engine.indexOf("export function play("), engine.indexOf("function sceneBgm("));
  assert.match(entry, /const fontsReady = loadVnFonts\(\)\.catch\(\(\) => \[\]\)/);
  assert.match(entry, /const assetsReady = Promise\.all\(\[settingsReady, fontsReady, bgReady/);
  assert(entry.indexOf("const assetsReady") < entry.indexOf("next();"), "first line starts after the font gate");
}

console.log("[warmup defer] PASS: title prepares the dialogue frame, map entrances prepare logos, and obsolete warm-up is dropped");


// UI speculation has two in-flight images; a foreground scene can load immediately.
{
  const pending = [];
  const { ui, requested } = await loadUi({ loadImage: (image, url) => pending.push({ image, url }) });
  const warm = ui.warmUiArt({ deferStores: true });
  await new Promise(r => setImmediate(r));
  // Two workers plus the selected frame, which is immediately necessary.
  assert.equal(requested.length, 3);
  const urgent = ui.imageReady('next-scene.webp');
  await new Promise(r => setImmediate(r));
  assert.equal(requested.at(-1), 'next-scene.webp', 'foreground bypasses speculative backlog');
  pending.find(x => x.url === 'next-scene.webp').image.onload();
  assert.equal(await urgent, true);
  let finished = false;
  warm.then(() => { finished = true; });
  while (!finished) {
    const batch = pending.splice(0);
    for (const { image, url } of batch) if (url !== 'next-scene.webp') image.onload();
    await new Promise(r => setImmediate(r));
  }
}
// Four 16MiB images exceed the 48MiB decoded budget: only the oldest is released.
{
  const { ui, requested } = await loadUi({ imageSize: 2048 });
  for (const u of ['a', 'b', 'c', 'd']) await ui.imageReady(u, 100, { keep: true });
  await ui.imageReady('d', 100, { keep: true });
  assert.equal(requested.length, 4, 'recent kept art is still reused');
  assert.equal(ui.imageReady.isReady('a'), false, 'evicted kept art is no longer marked ready');
  await ui.imageReady('a', 100, { keep: true });
  assert.equal(requested.length, 5, 'oldest decoded reference was released');
}
// 通常の画像と作業台では別々の上限を使い、最近使った工程は再表示に残す。
{
  const { ui, requested } = await loadUi({ imageSize: 2048 });
  await ui.imageReady('bench', 100, { keep: true, pin: true });
  for (const u of ['a', 'b', 'c', 'd']) await ui.imageReady(u, 100, { keep: true });
  await ui.imageReady('bench', 100, { keep: true, pin: true });
  assert.equal(requested.length, 5, 'pinned bench art survives the decoded budget');
  await ui.imageReady('a', 100, { keep: true });
  assert.equal(requested.length, 6, 'other kept art stays bounded and does not count the pinned bench');
  // 作業台の上限は 160MiB（大会の作業台が約136MBのため）。16MiB の絵を11枚（176MiB）読むと最も古い1枚を手放す
  for (let i = 1; i <= 10; i++) await ui.imageReady(`bench-${i}`, 100, { keep: true, pin: true });
  assert.equal(ui.imageReady.isReady('bench'), false, 'oldest craft art is released beyond 160 MiB');
  assert.equal(ui.imageReady.isReady('bench-1'), true, 'craft art within 160 MiB stays ready');
  assert.equal(ui.imageReady.isReady('bench-10'), true, 'current craft art stays ready');
  assert.equal(ui.imageReady.isReady('a'), true, 'craft art does not displace other cached art');
}
{
  const { ui, requested } = await loadUi();
  for (let i = 0; i < 150; i++) await ui.imageReady(`scene-${i}`, 100);
  assert.equal(ui.imageReady.isReady('scene-149'), true);
  assert.equal(ui.imageReady.isReady('scene-0'), false);
  await ui.imageReady('scene-149', 100);
  assert.equal(requested.length, 150);
  await ui.imageReady('scene-0', 100);
  assert.equal(requested.length, 151, 'completed URL metadata is bounded too');
}
console.log('image working set: PASS (two workers, foreground bypass, decoded and URL bounds)');

// Bounded concurrency must not turn one 15s batch into N successive 15s waits.
{
  let clock = 0, slow = true;
  const { ui, requested } = await loadUi({ now: () => clock, loadImage: image => {
    if (slow) clock = 15001;
    image.onload();
  } });
  await ui.warmUiArt({ deferStores: true });
  assert.equal(requested.length, 3, 'deadline drops unstarted work after two workers + frame');
  slow = false;
  await ui.warmUiArt({ deferStores: true });
  assert(requested.length > 3, 'unfinished batch retries at the next entrance');
}
console.log('warm-up deadline: PASS (batch budget preserved, next entrance retries)');
