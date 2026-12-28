// node --experimental-vm-modules remake/test/ngplus_title.mjs
// NG+（Issue #1228 U10）: タイトルの周回開始導線と openNextCycleOptions。
// 実モジュール title.js を vm で読み、import（静的・動的とも）はすべてモックに差し替える。
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import vm from "node:vm";
import * as legacyCastSave from "../js/core/legacy-cast-save.js";
import { VOTE_SETTING_OPTIONS } from "../js/core/vote-style.js";
import * as craftVersion from "../js/core/craft-version.js";

const read = (path) => fs.readFile(new URL(path, import.meta.url), "utf8");
const flush = async () => { for (let i = 0; i < 6; i++) await new Promise((r) => setTimeout(r, 0)); };
const code = await read("../js/scenes/title.js");
// vm 内で作られたオブジェクトは realm が違うため、比較前にこちらの realm へ移す
const plain = (o) => ({ ...o });

// ---------------------------------------------------------------- 軽量 DOM
function makeEl() {
  const create = (spec, props, children) => {
    let p = {}, kids = [];
    if (Array.isArray(props)) kids = props;
    else { p = props ?? {}; kids = children ?? []; }
    const [tag, ...classes] = String(spec).split(".");
    const node = {
      tag, classes, children: [], dataset: { ...(p.dataset ?? {}) }, style: {},
      text: p.text ?? null, hidden: p.hidden === true, complete: false, naturalWidth: 1,
      classList: { add() {}, remove() {}, toggle() {}, contains: (name) => classes.includes(name) },
      append(...nodes) { this.children.push(...nodes.flat(Infinity).filter((n) => n != null && n !== false)); },
      replaceChildren(...nodes) { this.children = nodes.filter((n) => n != null && n !== false); },
      addEventListener() {}, toggleAttribute() {}, setAttribute() {},
      querySelector(sel) { return findFirst(this, sel); },
      querySelectorAll(sel) { const out = []; collectAll(this, sel, out); return out; },
    };
    if (p.onclick) node.onclick = p.onclick;
    if (p.onchange) node.onchange = p.onchange;
    if (p.type) node.type = p.type;
    if (p.disabled != null) node.disabled = p.disabled;
    node.append(...kids);
    return node;
  };
  return create;
}
function matches(node, sel) {
  if (!node || typeof node !== "object") return false;
  if (sel.startsWith(".")) return node.classes?.includes(sel.slice(1));
  return node.tag === sel;
}
function findFirst(node, sel) {
  for (const child of node.children ?? []) {
    if (matches(child, sel)) return child;
    const hit = findFirst(child, sel);
    if (hit) return hit;
  }
  return null;
}
function collectAll(node, sel, out) {
  for (const child of node.children ?? []) {
    if (matches(child, sel)) out.push(child);
    collectAll(child, sel, out);
  }
}
function findByTest(node, test) {
  let hit = null;
  const walk = (n) => {
    for (const c of n.children ?? []) {
      if (c.dataset?.test === test) { hit = c; return; }
      walk(c);
      if (hit) return;
    }
  };
  walk(node);
  return hit;
}
function findByClass(node, cls) {
  let hit = null;
  const walk = (n) => {
    for (const c of n.children ?? []) {
      if (c.classes?.includes(cls)) { hit = c; return; }
      walk(c);
      if (hit) return;
    }
  };
  walk(node);
  return hit;
}

// ---------------------------------------------------------------- モック一式
function makeFixture(opts = {}) {
  const store = new Map();
  const localStorage = {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => store.set(k, String(v)),
    removeItem: (k) => store.delete(k),
    clear: () => store.clear(),
  };
  const document = { body: { dataset: { screen: "" } } };
  const screens = [];
  const modalCalls = [];
  const calls = { resume: [], startNextCycle: [], startNewGame: 0, smokeWipe: 0, titleStartFade: 0, newGame: 0, wipeSave: 0 };
  const el = makeEl();
  const difficultyForRun = function difficultyForRun() { return 0; };
  const modules = {
    "../core/legacy-cast-save.js": legacyCastSave,
    "../core/portrait-mode.js": { portraitOnly: () => false },
    "../core/util.js": { el },
    "../core/img-file.js": { imgFileUrl: (p) => `/img/${p}` },
    "../core/data.js": { DB: { manifest: {} }, bgUrl: (id) => `bg:${id}` },
    "../core/gallery-progress.js": { readGalleryProgress: () => ({ clearedChapters: [] }) },
    "../core/gallery-catalog.js": { galleryEntries: () => [], galleryStats: () => ({ unlocked: 0, rate: 0 }) },
    "../core/ui.js": {
      layers: { hud: el("div"), modal: el("div") },
      showScreen: (name, root) => { screens.push({ name, root }); document.body.dataset.screen = name; },
      setBg() {},
      withFirstChapterLoading: task => task, smokeWipe: (fn) => { calls.smokeWipe++; fn(); }, titleStartFade: fn => { calls.titleStartFade++; fn(); }, toast: () => {},
      modal: (args) => new Promise((resolve) => modalCalls.push({ args, resolve })),
    },
    "../core/state.js": {
      peekPreviousSaveEntry: () => null,
      peekInterruptedSaveEntry: () => null,
      peekResumeSaveEntry: () => {
        const data = opts.save ?? opts.autoSave;
        return data ? { key: "suien_remake_save", raw: JSON.stringify(data), data } : null;
      },
      newGame: () => { calls.newGame++; },
      wipeSave: () => { calls.wipeSave++; },
      config: {}, saveConfig() {},
      loadFromSlot: () => false,
      readSlot: () => opts.autoSave ?? null,
      SAVE_SLOTS: [
        { key: "suien_remake_save", label: "オートセーブ", auto: true },
        { key: "suien_remake_slot1", label: "スロット 1" },
      ],
    },
    "../core/audio.js": { playBgm() {}, stopBgm() {}, SE: { select() {} }, applyVolumes() {} },
    "../core/ngplus-difficulty.js": { difficultyForRun },
    "../core/ui-theme.js": { createUiThemeSelect: () => el("select") },
    "../core/look.js": { LOOKS: [{ id: "classic", label: "現行" }, { id: "neo", label: "新版" }], DISABLED_LOOKS: ["neo"], normalizeLook: (value) => value || "classic", setLook() {} },
    "../core/vote-style.js": { VOTE_SETTING_OPTIONS },
    "../core/craft-version.js": { CRAFT_VERSIONS: craftVersion.CRAFT_VERSIONS, normalizeCraftVersion: craftVersion.normalizeCraftVersion },
    "../core/side-area.js": { refreshSideArea() {} },
    "../core/loading.js": { comicLoadingRequired: () => true, setLoadingComicsMode() {} },
    "./save-transfer.js": { fullscreenAction: () => null, fullscreenButton: () => null, openSaveTransfer: async () => {}, saveTransferRow: () => el("div") },
    "../chapters/ch1.js": { startNewGame: () => { calls.startNewGame++; }, resumeGame() {} },
    "../vn/engine.js": { clearLog() {} },
    "./extra.js": { openExtra: async () => {}, extraPlayedNow: () => new Set() },
    "../core/extra-games.js": { extraUnlocked: () => false },
    "./gallery.js": { openGallery: async () => {} },
    "./saves.js": {
      loadWithRecovery: async ({ initialSlot }) => { calls.resume.push(initialSlot); return false; },
      saveHeadline: (data) => data ? `DAY ${data.day}` : "",
    },
    "./title-bonds.js": { openTitleBonds: async () => {}, titleBondsNote: () => "" },
    "./title-art.js": {
      pickTitleArt: () => ({ character: "sumi", file: "sumi.webp", url: "blob:sumi", ready: true }),
      prepareTitleArt: async (art) => art,
    },
    "../core/cycle-meta.js": {
      CYCLE_META_KEY: "suien_remake_cycle",
      readCycleMeta: () => (typeof opts.meta === "function" ? opts.meta() : opts.meta ?? null),
      recordCycleStarted: () => {},
    },
    "../core/cycle-start.js": {
      startNextCycle: (pkg, options) => { calls.startNextCycle.push({ pkg, options }); return { cycle: pkg.fromCycle + 1 }; },
    },
  };
  return { localStorage, document, screens, modalCalls, calls, modules, difficultyForRun, missing: opts.missing ?? [] };
}

async function loadTitle(fixture) {
  const context = vm.createContext({
    console, structuredClone,
    performance: { now: () => 0 },
    localStorage: fixture.localStorage,
    document: fixture.document,
    window: {},
  });
  const synthetic = (spec) => {
    const exportsObj = fixture.modules[spec];
    if (!exportsObj) throw new Error(`unmocked import: ${spec}`);
    const names = Object.keys(exportsObj);
    return new vm.SyntheticModule(names, function () {
      for (const name of names) this.setExport(name, exportsObj[name]);
    }, { context });
  };
  const mod = new vm.SourceTextModule(code, {
    context,
    importModuleDynamically: async (spec) => {
      if (fixture.missing.includes(spec)) throw new Error(`Cannot find module '${spec}'`);
      const dep = synthetic(spec);
      await dep.link(() => { throw new Error(`unexpected nested import from ${spec}`); });
      await dep.evaluate();
      return dep;
    },
  });
  await mod.link((spec) => synthetic(spec));
  await mod.evaluate();
  return mod.namespace;
}

const META = (over = {}) => ({
  version: 1, unlocked: true, trueEnds: [], highestCycleStarted: 2, lifetime: { tournamentWins: 0, tournamentAttempts: 0 },
  carryPackage: {
    fromCycleId: "cyc-a", fromCycle: 2, at: "2026-10-29T00:00:00.000Z",
    data: { stats: { technique: 55, sense: 10, guts: 10, charm: 10, insight: 10 }, statXp: {}, money: 777, flags: { _kept: true } },
  },
  ...over,
});

// ---------------------------------------------------------------- A. パッケージ展開（純粋関数）
{
  const title = await loadTitle(makeFixture());
  const f = title.startPackageFromMeta;
  assert.equal(f(null), null);
  assert.equal(f({ unlocked: false, carryPackage: META().carryPackage }), null, "未解放は null");
  assert.equal(f({ unlocked: true }), null);
  assert.equal(f({ unlocked: true, carryPackage: null }), null);
  assert.equal(f({ unlocked: true, carryPackage: { fromCycle: 0, data: {} } }), null);
  assert.equal(f({ unlocked: true, carryPackage: { fromCycle: Number.NaN, data: {} } }), null);
  assert.equal(f({ unlocked: true, carryPackage: { fromCycle: 2, data: null } }), null);
  assert.equal(f({ unlocked: true, carryPackage: { fromCycle: 2, data: [] } }), null);

  const meta = META();
  meta.carryPackage.data.fromCycle = 99; // data 側の同名値は採用しない
  const pkg = f(meta);
  assert.equal(pkg.fromCycle, 2, "外装の fromCycle が正本");
  assert.equal(pkg.money, 777);
  assert.deepEqual(pkg.stats, { technique: 55, sense: 10, guts: 10, charm: 10, insight: 10 });
  pkg.stats.technique = 1;
  assert.equal(meta.carryPackage.data.stats.technique, 55, "戻り値は複製で元を汚さない");
}

// ---------------------------------------------------------------- B. 通常の続きとクリア後のデータ
for (const meta of [null, META({ unlocked: false }), META({ carryPackage: null }), META()]) {
  const fx = makeFixture({ meta });
  const title = await loadTitle(fx);
  title.showTitle();
  const menu = findByClass(fx.screens.at(-1).root, "title-menu");
  assert.deepEqual(menu.children.map((b) => b.dataset.test),
    ["title-new", "title-continue", "title-gallery", "title-save-transfer", "title-config"]);
  const btn = findByTest(menu, "title-continue");
  assert.equal(!btn.disabled, !!title.startPackageFromMeta(meta), "セーブがない場合は有効なクリア記録だけで再開できる");
  if (!btn.disabled) {
    assert.match(findByClass(btn, "ti-note").text, /3周目へ/);
    btn.onclick();
    await flush();
    assert.equal(fx.modalCalls.length, 1, "クリア後のデータだけなら引き継ぐ項目を直接選べる");
    const { args, resolve } = fx.modalCalls[0];
    assert.equal(args.title, "3周目をはじめる");
    assert.deepEqual(Array.from(args.options, o => o.test), ["cycle-start", "cycle-cancel"]);
    resolve(args.options[1].value);
    await flush();
    assert.equal(fx.calls.resume.length + fx.calls.startNextCycle.length, 0);
    assert.equal(fx.screens.at(-1).name, "title");
  }
}
for (const meta of [null, META({ carryPackage: null }), META()]) {
  const save = { day: 8, chapter: 1 };
  const fx = makeFixture({ meta, save });
  const title = await loadTitle(fx);
  title.showTitle();
  findByTest(fx.screens.at(-1).root, "title-continue").onclick();
  if (meta?.carryPackage) {
    assert.equal(fx.calls.resume.length, 0, "未選択では読み込まない");
    const { args, resolve } = fx.modalCalls[0];
    assert.deepEqual(Array.from(args.options, o => o.test), ["continue-resume", "continue-cleared", "continue-cancel"]);
    assert.equal(args.options[0].sub, "DAY 8から再開");
    assert.equal(args.options[1].label, "クリア後のデータ");
    assert.match(args.options[1].sub, /2周目.*3周目/);
    resolve(args.options[0].value);
  } else {
    assert.equal(fx.modalCalls.length, 0, "クリア記録がなければすぐに再開");
  }
  await flush();
  assert.equal(fx.calls.resume[0].data, save);
  assert.equal(fx.calls.startNextCycle.length, 0);
}

// ---------------------------------------------------------------- C. openNextCycleOptions の流れ
{
  // 正常系: グループを1つ外し、オートセーブ確認を経て開始する
  const meta = META();
  const fx = makeFixture({ meta, autoSave: { day: 12, cycle: 1, chapter: 3 } });
  const title = await loadTitle(fx);
  const p = title.openNextCycleOptions(meta);
  await flush();
  assert.equal(fx.modalCalls.length, 1);
  assert.equal(fx.modalCalls[0].args.title, "3周目をはじめる");
  // 横の小窓の中身は横で描く時だけ組む（#5702）
  assert.equal(typeof fx.modalCalls[0].args.body, "function");
  const body = fx.modalCalls[0].args.body();
  const itemsInput = findByTest(body, "cycle-group-items");
  assert.ok(itemsInput, "4グループのトグルがある");
  for (const key of ["stats", "money", "knowledge"]) assert.ok(findByTest(body, `cycle-group-${key}`));
  const statsInput = findByTest(body, "cycle-group-stats");
  const statsRow = body.children.find(row => row.children.includes(statsInput));
  const [statsLabel, statsNote] = statsRow.children[0].children;
  assert.equal(statsLabel, "レベル・能力・習得スキル");
  assert.equal(statsNote.children[1], "引き継ぐ強さに応じて、第1〜4章の大会の相手も強くなります。");
  // 縦だけの時の切り替え（中身の木）も4グループで、横のチェックと同じ選択を読み書きする
  const switches = fx.modalCalls[0].args.verticalSheet.tree.children.flatMap(row => row.children || []).filter(item => item?.check).map(item => item.check);
  assert.deepEqual([...switches.map(check => check.test)], ["cycle-group-stats", "cycle-group-money", "cycle-group-items", "cycle-group-knowledge"]);
  assert.ok(switches.every(check => check.checked() === true), "初めはすべて引き継ぐ");
  itemsInput.checked = false;
  itemsInput.onchange({ target: itemsInput });
  assert.equal(switches[2].checked(), false, "横で外した物は縦の切り替えでも外れて見える");
  switches[1].set(false);
  switches[1].set(true);
  fx.modalCalls[0].resolve(true);
  await flush();
  assert.equal(fx.modalCalls.length, 2, "オートセーブ確認が出る");
  assert.ok(String(fx.modalCalls[1].args.body).includes("現在の進行（1周目・第3章）が新しいオートセーブに置き換わります。"));
  fx.modalCalls[1].resolve(true);
  const result = await p;
  assert.deepEqual(plain(result), { started: true });
  assert.equal(fx.calls.startNextCycle.length, 1);
  const { pkg, options } = fx.calls.startNextCycle[0];
  assert.equal(pkg.fromCycle, 2);
  assert.equal(pkg.money, 777);
  assert.deepEqual(plain(options.groups), { stats: true, money: true, items: false, knowledge: true });
  assert.equal(options.onCycleStarted, fx.modules["../core/cycle-meta.js"].recordCycleStarted);
  assert.equal(options.difficultyForRun, fx.difficultyForRun);
}
{
  // オプション画面でやめる: 開始しない
  const meta = META();
  const fx = makeFixture({ meta, autoSave: { day: 12, cycle: 1, chapter: 3 } });
  const title = await loadTitle(fx);
  const p = title.openNextCycleOptions(meta);
  await flush();
  fx.modalCalls[0].resolve(false);
  assert.deepEqual(plain(await p), { started: false, reason: "cancelled" });
  assert.equal(fx.modalCalls.length, 1);
  assert.equal(fx.calls.startNextCycle.length, 0);
}
{
  // 上書き確認でやめる: 開始せず、セーブにも触らない
  const meta = META();
  const fx = makeFixture({ meta, autoSave: { day: 12, cycle: 2, chapter: 5 } });
  const title = await loadTitle(fx);
  const p = title.openNextCycleOptions(meta);
  await flush();
  fx.modalCalls[0].resolve(true);
  await flush();
  assert.ok(String(fx.modalCalls[1].args.body).includes("現在の進行（2周目・第5章）が新しいオートセーブに置き換わります。"));
  fx.modalCalls[1].resolve(false);
  assert.deepEqual(plain(await p), { started: false, reason: "cancelled" });
  assert.equal(fx.calls.startNextCycle.length, 0);
}
{
  // オートセーブが無ければ確認なしで開始する
  const meta = META();
  const fx = makeFixture({ meta, autoSave: null });
  const title = await loadTitle(fx);
  const p = title.openNextCycleOptions(meta);
  await flush();
  fx.modalCalls[0].resolve(true);
  assert.deepEqual(plain(await p), { started: true });
  assert.equal(fx.modalCalls.length, 1);
  assert.equal(fx.calls.startNextCycle.length, 1);
}
{
  // 表示後にパッケージが変わっていたら開始しない
  const meta = META();
  const changed = META();
  changed.carryPackage = { ...changed.carryPackage, fromCycleId: "cyc-b" };
  const fx = makeFixture({ meta: changed, autoSave: null });
  const title = await loadTitle(fx);
  const p = title.openNextCycleOptions(meta);
  await flush();
  fx.modalCalls[0].resolve(true);
  await flush();
  assert.equal(fx.modalCalls.length, 2, "変化の通知が出る");
  assert.ok(String(fx.modalCalls[1].args.body).includes("保存情報が変わったため"));
  fx.modalCalls[1].resolve(true);
  assert.deepEqual(plain(await p), { started: false, reason: "changed" });
  assert.equal(fx.calls.startNextCycle.length, 0);
}
{
  // 開始モジュール未着: 開始できない旨を出して止まる
  const meta = META();
  const fx = makeFixture({ meta, autoSave: null, missing: ["../core/cycle-start.js"] });
  const title = await loadTitle(fx);
  const p = title.openNextCycleOptions(meta);
  await flush();
  fx.modalCalls[0].resolve(true);
  await flush();
  assert.equal(fx.modalCalls.length, 2);
  assert.ok(String(fx.modalCalls[1].args.body).includes("準備ができていないため"));
  fx.modalCalls[1].resolve(true);
  assert.deepEqual(plain(await p), { started: false, reason: "unavailable" });
  assert.equal(fx.calls.startNextCycle.length, 0);
}
{
  // 二重実行の防止: 実行中は2回目を受け付けない
  const meta = META();
  const fx = makeFixture({ meta, autoSave: null });
  const title = await loadTitle(fx);
  const p1 = title.openNextCycleOptions(meta);
  await flush();
  assert.deepEqual(plain(await title.openNextCycleOptions(meta)), { started: false, reason: "busy" });
  fx.modalCalls[0].resolve(false);
  assert.deepEqual(plain(await p1), { started: false, reason: "cancelled" });
}

// ---------------------------------------------------------------- D. タイトルからの通し
{
  const fx = makeFixture({ meta: META(), autoSave: null });
  const title = await loadTitle(fx);
  title.showTitle();
  findByTest(fx.screens.at(-1).root, "title-continue").onclick();
  fx.modules["../core/ui.js"].layers.modal.classes.push("show");
  await flush();
  assert.equal(fx.modalCalls.length, 0, "本編の読み込み中に開いた別の小窓を周回開始で置き換えない");
  assert.equal(fx.calls.startNextCycle.length, 0);
}

{
  // ボタンを押して開始すると、newGame()/wipeSave() を経ずに opening へ進む
  const meta = META();
  const fx = makeFixture({ meta, autoSave: null });
  const title = await loadTitle(fx);
  title.showTitle();
  await flush();
  const btn = findByTest(fx.screens.at(-1).root, "title-continue");
  btn.onclick();
  btn.onclick(); // 本編の読み込み中に連打しても最初の選択画面で開始できる
  await flush();
  assert.equal(fx.modalCalls.length, 1);
  assert.equal(fx.modalCalls[0].args.title, "3周目をはじめる");
  fx.modalCalls[0].resolve(true);
  await flush();
  assert.equal(fx.calls.startNextCycle.length, 1);
  assert.equal(fx.calls.newGame, 0, "周回開始で newGame() を呼ばない");
  assert.equal(fx.calls.wipeSave, 0, "周回開始で wipeSave() を呼ばない");
  assert.equal(fx.calls.startNewGame, 1, "作成済み state のまま opening へ");
}

{
  // 確認中に別タブで同じ周回・同じ時刻のバックアップに入れ替わった場合も開始しない。
  let meta = META();
  const fx = makeFixture({ meta: () => meta, save: { day: 10, chapter: 2 } });
  const title = await loadTitle(fx);
  title.showTitle();
  findByTest(fx.screens.at(-1).root, "title-continue").onclick();
  fx.modalCalls[0].resolve("cleared");
  await flush();
  fx.modalCalls[1].resolve(true);
  await flush();
  meta = META();
  meta.carryPackage.data.money++;
  fx.modalCalls[2].resolve(true);
  await flush();
  assert.equal(fx.modalCalls[3].args.options[0].test, "cycle-changed-close");
  fx.modalCalls[3].resolve(true);
  await flush();
  assert.equal(fx.calls.startNextCycle.length, 0);
}

// ---------------------------------------------------------------- E. NEW GAME の上書き確認は範囲を明示する（#2444 item6）
{
  // セーブありでは、消えるのはオートセーブだけで手動枠は残ると確認文に明示する
  const fx = makeFixture({ save: { day: 5, cycle: 1, chapter: 2 } });
  const title = await loadTitle(fx);
  title.showTitle();
  await flush();
  const btn = findByTest(fx.screens.at(-1).root, "title-new");
  assert.ok(btn, "NEW GAME ボタンがある");
  btn.onclick();
  await flush();
  assert.equal(fx.modalCalls.length, 1, "上書き確認が出る");
  assert.equal(fx.modalCalls[0].args.title, "はじめから");
  assert.ok(String(fx.modalCalls[0].args.body).includes("現在の進行（1周目・第2章）が新しいオートセーブに置き換わります。"),
    "上書き範囲（オートセーブのみ・手動枠は残る）を明示する");
  // やめる: セーブに触れない
  fx.modalCalls[0].resolve(false);
  await flush();
  assert.equal(fx.calls.wipeSave, 0);
  assert.equal(fx.calls.newGame, 0);
  assert.equal(fx.calls.startNewGame, 0);
}
{
  // 周回に応じて周回数・章を出す
  const fx = makeFixture({ save: { day: 30, cycle: 2, chapter: 4 } });
  const title = await loadTitle(fx);
  title.showTitle();
  await flush();
  findByTest(fx.screens.at(-1).root, "title-new").onclick();
  await flush();
  assert.ok(String(fx.modalCalls[0].args.body).includes("現在の進行（2周目・第4章）が新しいオートセーブに置き換わります。"));
}
{
  // セーブ無しでは確認を出さずそのまま開始する（上書きするものが無い）
  const fx = makeFixture({ save: null });
  const title = await loadTitle(fx);
  title.showTitle();
  await flush();
  findByTest(fx.screens.at(-1).root, "title-new").onclick();
  await flush();
  assert.equal(fx.modalCalls.length, 0, "セーブが無ければ確認なし");
  assert.equal(fx.calls.wipeSave, 0);
  assert.equal(fx.calls.newGame, 1);
  assert.equal(fx.calls.startNewGame, 1);
  assert.equal(fx.calls.titleStartFade, 1, "NEW GAME は短いフェードで本編を開く");
  assert.equal(fx.calls.smokeWipe, 0, "NEW GAME では煙の移動演出を使わない");
}

console.log("ngplus_title: all assertions passed");
