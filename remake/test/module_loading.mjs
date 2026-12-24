import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { openPortraitCover, portraitCover } from "../js/core/portrait-cover.js";
import { withMinigameStyles } from '../js/minigames/minigame-styles.js';
import { withLoadingNotice, singleFlight } from '../js/core/module-loading.js';

const defer = () => { let resolve, reject; const promise = new Promise((res, rej) => { resolve = res; reject = rej; }); return { promise, resolve, reject }; };

// 分かれた作業台の各 stylesheet は元の template の位置で並行に読む。
{
  const templates = new Map(), links = [];
  for (const name of ['craft', 'craft-stage']) {
    templates.set('styles-' + name, {
      content: { cloneNode: () => {
        const link = { href: name, remove() { this.removed = true; } };
        return { querySelectorAll: () => [link] };
      } },
      before(fragment) { links.push(...fragment.querySelectorAll('link')); },
      remove() { templates.delete('styles-' + name); },
    });
  }
  globalThis.document = { getElementById: id => templates.get(id) };
  try {
    let shown = 0;
    const enter = () => withMinigameStyles(['craft', 'craft-stage'], null, () => ++shown);
    const first = enter(), shared = enter();
    assert.deepEqual(links.map(link => link.href), ['craft', 'craft-stage']);
    links[0].onload();
    assert.equal(shown, 0);
    links[1].onerror();
    await Promise.all([assert.rejects(first, /craft-stage/), assert.rejects(shared, /craft-stage/)]);
    assert.equal(shown, 0, 'a partially styled bench must stay off screen');
    assert(links[1].removed);
    // 失敗通知すら来なかった場合も、失敗した一枚だけを元の位置で読み直せる。
    const stalled = withMinigameStyles(['craft', 'craft-stage'], null, () => ++shown, 5);
    await assert.rejects(stalled, /craft-stage/);
    assert(links[2].removed);
    assert.equal(shown, 0);
    const retry = enter();
    assert.deepEqual(links.map(link => link.href), ['craft', 'craft-stage', 'craft-stage', 'craft-stage']);
    links[2].onload(); // 遅れて応答しても再試行分とは別
    assert.equal(shown, 0);
    links[3].onload();
    await retry;
    assert.equal(shown, 1);
    assert.equal(enter(), 2, 'a warm or standalone entry remains synchronous');
  } finally { delete globalThis.document; }
}

// 遅延: delayMs 以内に終われば通知を一切出さない（速い読み込みでスピナーを点滅させない）。
{
  let shown = 0, hidden = 0;
  const value = await withLoadingNotice(Promise.resolve('fast'), { delayMs: 1000, onShow: () => shown++, onHide: () => hidden++ });
  assert.equal(value, 'fast');
  assert.equal(shown, 0, 'No notice for a quick load');
  assert.equal(hidden, 0);
}

// 遅延: delayMs を超えたら通知を一度出し、完了で必ず消す。
{
  let shown = 0, hidden = 0;
  const gate = defer();
  const task = withLoadingNotice(gate.promise, { delayMs: 10, onShow: () => shown++, onHide: () => hidden++ });
  await new Promise(r => setTimeout(r, 30));
  assert.equal(shown, 1, 'Notice shown after the delay');
  assert.equal(hidden, 0, 'Still waiting');
  gate.resolve('late');
  assert.equal(await task, 'late');
  assert.equal(hidden, 1, 'Notice removed on completion');
}

// 失敗: 通信断を模した reject でも通知を片付け、例外はそのまま投げ直す。
{
  let shown = 0, hidden = 0;
  const gate = defer();
  const task = withLoadingNotice(gate.promise, { delayMs: 10, onShow: () => shown++, onHide: () => hidden++ });
  await new Promise(r => setTimeout(r, 30));
  gate.reject(new Error('offline'));
  await assert.rejects(task, /offline/);
  assert.equal(shown, 1);
  assert.equal(hidden, 1, 'Notice removed even on failure');
}

// 再試行: 一度失敗しても同じ呼び出し口でそのまま読み込み直せる。
{
  let attempts = 0;
  const load = () => withLoadingNotice(
    attempts++ === 0 ? Promise.reject(new Error('offline')) : Promise.resolve('ch2'),
    { delayMs: 1000 },
  );
  await assert.rejects(load(), /offline/);
  assert.equal(await load(), 'ch2');
  assert.equal(attempts, 2);
}

// 二重読込の防止: 実行中の再呼び出しは loader を走らせず undefined を返す。
{
  let runs = 0;
  const gate = defer();
  const run = singleFlight(() => { runs++; return gate.promise; });
  const first = run();
  assert.equal(await run(), undefined, 'Concurrent call is ignored');
  assert.equal(runs, 1, 'Loader not run twice');
  gate.resolve('done');
  assert.equal(await first, 'done');
  // 終わったら同じ関数で再試行できる。
  assert.equal(await run(), 'done');
  assert.equal(runs, 2);
}

// 二重読込の防止: 失敗後も running を戻すので再試行できる。
{
  let runs = 0;
  const run = singleFlight(() => { runs++; return runs === 1 ? Promise.reject(new Error('offline')) : Promise.resolve('ok'); });
  await assert.rejects(run(), /offline/);
  assert.equal(await run(), 'ok');
  assert.equal(runs, 2);
}

// 実際の章再開・復帰画面の関数を、DOMとナビゲーションだけ差し替えて検証する。
// ブラウザ内での失敗キャッシュ自体と、再読込後の起動はbrowserテストが担当する。
const ch1Source = readFileSync(new URL('../js/chapters/ch1.js', import.meta.url), 'utf8');
const recoveryStart = ch1Source.indexOf('async function resumeChapterModule(');
const recoveryEnd = ch1Source.indexOf('\nasync function dailyPart()', recoveryStart);
assert(recoveryStart >= 0 && recoveryEnd > recoveryStart);
const recoverySource = ch1Source.slice(recoveryStart, recoveryEnd);
function recoveryHarness() {
  const buttons = new Map(), events = [];
  const context = vm.createContext({
    withLoadingNotice, singleFlight, loadingNotice: () => ({}), portraitOnly: () => false,
    // Automated default of core/ui.js withChapterLoading: the module import with the small notice.
    withChapterLoading: (load, label) => withLoadingNotice(load(), {}),
    requestResumeOnBoot: () => events.push('resume-on-boot'),
    location: { reload: () => events.push('reload') },
    el: (spec, attrs) => {
      const node = { ...attrs, disabled: false, focus: () => events.push(attrs.dataset.test) };
      if (attrs.dataset?.test) buttons.set(attrs.dataset.test, node);
      return node;
    },
    showScreen: name => events.push(name),
  });
  vm.runInContext(recoverySource, context);
  return { resume: context.resumeChapterModule, buttons, events };
}
{
  const h = recoveryHarness();
  let loads = 0, runs = 0, settled = false;
  // 同じ文書での再importが必ず失敗する環境でも、再読込の導線が機能する。
  const failed = Promise.reject(new Error('cached module fetch failure'));
  h.resume(() => { loads++; return failed; }, () => runs++, 'chapter')
    .then(() => { settled = true; }, () => { assert.fail('Resume must show recovery instead of rejecting'); });
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(settled, false, 'Resume remains pending until navigation');
  assert.deepEqual(h.events, ['end', 'resume-retry']);
  const retry = h.buttons.get('resume-retry'), home = h.buttons.get('resume-title');
  await retry.onclick();
  assert.deepEqual(h.events, ['end', 'resume-retry', 'resume-on-boot', 'reload']);
  assert.equal(retry.disabled, true);
  assert.equal(home.disabled, true);
  await retry.onclick();
  await home.onclick();
  assert.equal(h.events.filter(event => event === 'reload').length, 1, 'Double navigation is blocked');
  assert.equal(loads, 1, 'Do not retry the cached import in the same document');
  assert.equal(runs, 0, 'Do not start a chapter after import failure');
}
{
  const h = recoveryHarness();
  h.resume(() => Promise.reject(new Error('offline')), () => assert.fail('No module'), 'chapter');
  await new Promise(resolve => setImmediate(resolve));
  await h.buttons.get('resume-title').onclick();
  assert.deepEqual(h.events, ['end', 'resume-retry', 'reload'], 'Title navigation must not request resume');
}
{
  const h = recoveryHarness();
  assert.equal(await h.resume(() => Promise.resolve({ chapter: 2 }), module => module.chapter, 'chapter'), 2);
  assert.deepEqual(h.events, [], 'Successful resume needs no recovery screen or reload');
}

// R07: 実際のUIヘルパーとVN通知を、小さなDOMポートで接続して検証する。
{
  const uiSource = readFileSync(new URL('../js/core/ui.js', import.meta.url), 'utf8');
  const engineSource = readFileSync(new URL('../js/vn/engine.js', import.meta.url), 'utf8');
  const uiStart = uiSource.indexOf('export function loadingNotice(');
  const uiEnd = uiSource.indexOf('\n// ステ上昇などのバナー', uiStart);
  const vnStart = engineSource.indexOf('function waitSceneAssets(');
  const vnEnd = engineSource.indexOf('\n/**', vnStart);
  assert(uiStart >= 0 && uiEnd > uiStart && vnStart >= 0 && vnEnd > vnStart);
  const nodes = new Set(), added = [];
  const fx = { append(node) { nodes.add(node); added.push(node); } };
  const el = (spec, attrs) => ({ spec, ...attrs, remove() { nodes.delete(this); } });
  // The automated default keeps the small notices.
  const context = vm.createContext({ withLoadingNotice, needNow: load => load, layers: { fx }, el, useSceneLoadingComics: () => false,
    portraitOnly: () => false, openPortraitCover,
    running: { assetWait: new AbortController() }, setTimeout, clearTimeout });
  vm.runInContext(uiSource.slice(uiStart, uiEnd).replaceAll('export ', '')
    + '\n' + engineSource.slice(vnStart, vnEnd), context);
  const wait = context.withScenePreparation;
  const pause = () => new Promise(resolve => setTimeout(resolve, 550));

  assert.equal(await wait(Promise.resolve('fast')), 'fast');
  await pause();
  assert.equal(added.length, 0, 'Fast preparation must never append a notice');

  const pending = defer();
  const slow = wait(pending.promise);
  await pause();
  assert.equal(nodes.size, 1);
  assert.equal([...nodes][0].dataset.test, 'module-loading');
  pending.resolve('prepared');
  assert.equal(await slow, 'prepared');
  assert.equal(nodes.size, 0, 'Remove before the caller can start VN');

  // 同じcallerが次にVNの素材を待っても、前段通知が重ならない。
  // VN側の通知は1秒を超えた時だけ出す（2026-12-07: 開始直後の一瞬表示を無くすため）。
  const vnPending = defer();
  const vnWait = context.waitSceneAssets(vnPending.promise);
  await pause();
  assert.equal(nodes.size, 0, 'VN preparation notice stays hidden under one second');
  await new Promise(resolve => setTimeout(resolve, 600));
  assert.equal(nodes.size, 1);
  assert.equal([...nodes][0].dataset.test, 'vn-loading');
  vnPending.resolve();
  await vnWait;
  assert.equal(nodes.size, 0);

  const failed = defer();
  const failure = wait(failed.promise);
  const failureCheck = assert.rejects(failure, /image failure/);
  await pause();
  assert.equal(nodes.size, 1);
  failed.reject(new Error('image failure'));
  await failureCheck;
  assert.equal(nodes.size, 0, 'Reject must remove the notice');

  // imageReadyの時間切れはrejectではなくfalse。値と分岐を維持する。
  const timed = defer();
  const timeout = wait(timed.promise);
  await pause();
  assert.equal(nodes.size, 1);
  timed.resolve(false);
  assert.equal(await timeout, false);
  assert.equal(nodes.size, 0, 'False timeout result must remove the notice');

  // 地図の準備が終わる直前に次の演出が始まっても、新しい表示を消さない。
  context.portraitOnly = () => true;
  const before = added.length;
  const notice = context.loadingNotice("マップを準備しています…", { test: "map-loading" });
  notice.onShow();
  assert.deepEqual({ ...portraitCover() }, { kind: "loading", label: "マップを準備しています…", map: true });
  assert.equal(added.length, before, '縦画面で #fx に待ち表示を作らない');
  const title = openPortraitCover({ kind: "title" });
  notice.onHide();
  notice.onHide();
  assert.equal(portraitCover().kind, "title");
  title.close();
  assert.equal(portraitCover(), undefined);
}



// 第3章後日談のimport失敗は、同じ文書で再試行せず保存済みcheckpointから復帰する。
{
  const source = readFileSync(new URL('../js/chapters/ch3-aftermath.js', import.meta.url), 'utf8');
  const events = [], actions = [];
  const owner = { active: true, state: {}, controller: { abort: () => events.push('abort') } };
  const context = vm.createContext({
    requestResumeOnBoot: () => events.push('resume-on-boot'),
    // 寝る時のオートセーブ（#4716 OPF01）で書かずにおいた、最後に save() した時点だけを書く（途中の state は書かない）
    flushPendingSave: () => events.push('flush-last-save-point'),
    location: { reload: () => events.push('reload') },
    save: () => assert.fail('Do not save partially completed state'),
    runChapterThreeAftermath: () => assert.fail('Do not retry a failed import in the same document'),
    card: (_owner, _name, _title, _description, buttons) => actions.push(...buttons),
    button: (o, _label, _name, action) => () => { if (o.active) return action(); },
  });
  vm.runInContext(source.slice(source.indexOf('function renderError(owner)')), context);
  context.renderError(owner);
  assert.equal(actions.length, 1);
  await actions[0]();
  assert.deepEqual(events, ['abort', 'flush-last-save-point', 'resume-on-boot', 'reload']);
  assert.equal(owner.active, false);
  await actions[0]();
  assert.equal(events.filter(e => e === 'reload').length, 1);
}

console.log('module loading: PASS (delay suppress/show/hide, failure cleanup, retry, single-flight, resume recovery navigation)');
