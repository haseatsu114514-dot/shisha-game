import assert from 'node:assert/strict';
import { isDynamicImportFailure, createStaleModuleRecovery, installStaleModuleRecovery } from '../js/core/stale-module-recovery.js';

// 判定: 動的 import の取得失敗だけを拾い、通常の例外や通信エラー一般は拾わない。
{
  assert.equal(isDynamicImportFailure(new TypeError('Failed to fetch dynamically imported module: https://example.invalid/js-abc/chunk-4HHM5XH7.js')), true);
  assert.equal(isDynamicImportFailure(new Error('error loading dynamically imported module')), true);
  assert.equal(isDynamicImportFailure('Importing a module script failed.'), true);
  assert.equal(isDynamicImportFailure({ name: 'ChunkLoadError', message: 'Loading chunk 12 failed' }), true);
  assert.equal(isDynamicImportFailure(new TypeError('Failed to fetch')), false, '通常の fetch 失敗は対象外');
  assert.equal(isDynamicImportFailure(new Error('Cannot read properties of undefined')), false);
  assert.equal(isDynamicImportFailure(null), false);
  assert.equal(isDynamicImportFailure(undefined), false);
}

// 案内: 対象の失敗で一度だけ notify し、無関係な失敗では出さない。
{
  const notes = [];
  const recovery = createStaleModuleRecovery({
    canResume: () => true,
    requestResume: () => { throw new Error('notify の段階では再開要求しない'); },
    reload: () => { throw new Error('notify の段階では再読み込みしない'); },
    notify: (note) => notes.push(note),
  });
  assert.equal(recovery.handleRejection({ reason: new Error('通常の失敗') }), false);
  assert.equal(notes.length, 0);
  assert.equal(recovery.handleRejection({ reason: new TypeError('Failed to fetch dynamically imported module: chunk.js') }), true);
  assert.equal(notes.length, 1);
  assert.equal(notes[0].canResume, true);
  // 二度目の失敗では案内を重ねない（帯は1枚だけ）。
  assert.equal(recovery.handleError({ error: new TypeError('Failed to fetch dynamically imported module: other.js') }), false);
  assert.equal(notes.length, 1);
  assert.equal(recovery.shown, true);
}

// 先に登録された復帰画面が同じイベントを処理したら、帯を重ねず次の未処理イベントは拾える。
{
  const notes = [];
  const recovery = createStaleModuleRecovery({
    canResume: () => true,
    requestResume: () => {},
    reload: () => {},
    notify: note => notes.push(note),
  });
  const failure = new TypeError('Failed to fetch dynamically imported module: chunk.js');
  assert.equal(recovery.handleRejection({ reason: failure, defaultPrevented: true }), false);
  assert.equal(recovery.handleError({ error: failure, defaultPrevented: true }), false);
  assert.equal(recovery.shown, false);
  assert.equal(notes.length, 0);
  assert.equal(recovery.handleRejection({ reason: failure, defaultPrevented: false }), true);
  assert.equal(notes.length, 1);
}

// 再読み込みの手順: 再開できる時は「再開要求→再読み込み」の順で、保存は行わない。
{
  const order = [];
  let note;
  const recovery = createStaleModuleRecovery({
    canResume: () => true,
    requestResume: () => order.push('resume'),
    reload: () => order.push('reload'),
    notify: (n) => { note = n; },
  });
  recovery.handleError(new TypeError('Failed to fetch dynamically imported module: chunk.js'));
  note.onReload();
  assert.deepEqual(order, ['resume', 'reload']);
}

// 再開できない場面（タイトル等）では再開要求をせず、再読み込みだけを行う。
{
  const order = [];
  let note;
  const recovery = createStaleModuleRecovery({
    canResume: () => false,
    requestResume: () => order.push('resume'),
    reload: () => order.push('reload'),
    notify: (n) => { note = n; },
  });
  recovery.handleRejection({ reason: new TypeError('Failed to fetch dynamically imported module: chunk.js') });
  assert.equal(note.canResume, false);
  note.onReload();
  assert.deepEqual(order, ['reload']);
}

// install: error / unhandledrejection の両方へ接続し、切り離しで両方外れる。
{
  const listeners = new Map();
  const target = {
    addEventListener: (type, fn) => listeners.set(type, fn),
    removeEventListener: (type, fn) => { if (listeners.get(type) === fn) listeners.delete(type); },
  };
  const notes = [];
  const uninstall = installStaleModuleRecovery({
    target,
    canResume: () => false,
    requestResume: () => {},
    reload: () => {},
    notify: (n) => notes.push(n),
  });
  assert.equal(typeof listeners.get('error'), 'function');
  assert.equal(typeof listeners.get('unhandledrejection'), 'function');
  listeners.get('unhandledrejection')({ reason: new TypeError('Failed to fetch dynamically imported module: chunk.js') });
  assert.equal(notes.length, 1);
  uninstall();
  assert.equal(listeners.size, 0);
}

console.log('stale_module_recovery: ok');
