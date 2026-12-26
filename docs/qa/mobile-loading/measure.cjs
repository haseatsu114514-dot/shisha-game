'use strict';

// リポジトリのルートから手動で実行する。配信モデルの準備と集計範囲は README.md を参照。
const fs = require('node:fs');
const path = require('node:path');
const { setTimeout: sleep } = require('node:timers/promises');
const { createRequire } = require('node:module');
const scenes = require('./scenes.cjs');

const browserModules = createRequire(path.resolve('remake/test/browser/package.json'));
const { chromium } = browserModules('playwright');
const executablePath = process.env.CHROME_EXECUTABLE_PATH ||
  (fs.existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : chromium.executablePath());
const output = path.resolve(process.env.OUTPUT || '../mobile-loading-results');
const published = process.env.PUBLISHED_URL || 'http://127.0.0.1:8560/remake/';
const source = process.env.SOURCE_URL || 'http://127.0.0.1:8561/remake/';
const limits = {
  offline: false, latency: 70, connectionType: 'cellular4g',
  downloadThroughput: 1_250_000, uploadThroughput: 375_000, // B/s
};

const titleButton = '[data-test="vt-title-new"]';
const direct = {
  title: ['', titleButton],
  vs: ['versus.html', '.sv-title.sv-gallery-ready'],
  select: ['versus.html', '.sv-rival[aria-pressed=true]'],
  camel: ['camel-astra/index.html', 'button:enabled'],
  sand: ['previews/sandboard-astra/index.html', 'button:enabled'],
  ichidai: ['ichidai.html', '[data-test=ichi-menu-quick]'],
  astra: ['astra.html', 'button:enabled'],
  mix: ['mix-quiz.html', '.scene-choice'],
  quiz: ['flavor-quiz.html', '#start:enabled'],
};

// 1行につき Chromium を新しく起動。文字列ごとにキャッシュを分け、カンマの中だけ同じページを使う。
const batches = [
  ['title'],
  ['astra'],
  ['vs', 'select'],
  ['map', 'shop,shopGear'],
  ['ch4', 'ch5'],
  ['config,gallery,menu,people,items,status,lime,equipment', 'practice', 'tonari,shopGreeting'],
  ['ch1', 'ch2', 'ch3'],
  ['duel,tournament', 'axe', 'camel', 'ichidai'],
  ['sand', 'mix', 'quiz'],
];
// 個別計測の入口だけ撮影前にループ演出の位相を揃えた。時間・通信量の確定後に行う。
const standalone = new Set(['vs', 'select', 'ch1', 'ch2', 'ch3', 'ch4', 'ch5', 'sand', 'mix', 'quiz']);

async function seed(context, first) {
  const { LOADING_FLAVORS } = await import(path.resolve('remake/js/core/loading-flavors.js'));
  await context.addInitScript(({ isTitle, flavors }) => {
    let seed = 12345;
    Math.random = () => ((seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296);
    // 試遊の出題とタイトルの解説を毎回同じにする。試遊のページ内だけで有効。
    if (location.pathname.endsWith('/astra.html')) crypto.getRandomValues = values => values.fill(0);
    if (isTitle) {
      localStorage.suien_remake_loading_flavors_shown = JSON.stringify(flavors.filter(id => id !== 'lemon'));
      localStorage.suien_boot = 'title';
      localStorage.suien_loading_comics = 'always';
    }
  }, { isTitle: first === 'title', flavors: LOADING_FLAVORS.map(f => f.id) });
}

// ソース版の起動は計測外。章は各ページで networkidle 後にフォントを待つ。
async function prepareSource(page, first) {
  await page.goto(new URL('?look=vertical', source).href, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(sel => document.querySelector(sel) && !document.querySelector('#boot'), titleButton);
  const chapter = /^ch[1-5]$/.test(first);
  if (chapter) await page.waitForLoadState('networkidle');
  await page.evaluate(async () => { await document.fonts.ready; });
  await page.waitForTimeout(chapter ? 2200 : 3500);
}

function observe(cdp, errors) {
  const records = new Map();
  const pointers = new Set();
  let last = performance.now();
  const handlers = {
    requestWillBeSent({ requestId, request }) {
      if (!request.url.startsWith('http')) return;
      const name = decodeURIComponent(new URL(request.url).pathname.slice(1));
      if (name && !name.includes('..') && !path.isAbsolute(name) && fs.existsSync(name) &&
          fs.statSync(name).size < 150 && fs.statSync(name).isFile() &&
          fs.readFileSync(name, 'utf8').startsWith('version https://git-lfs')) pointers.add(name);
      records.set(requestId, { name, bytes: 0 });
      last = performance.now();
    },
    responseReceived({ requestId, response, type }) {
      const item = records.get(requestId);
      if (!item) return;
      item.media = type === 'Media';
      item.hit = response.fromDiskCache || response.fromServiceWorker;
      item.bytes = item.hit ? 0 : response.encodedDataLength;
    },
    // 再生中や中断時は受信済みの分を加算し、完了時は CDP の確定値で置き換える。
    dataReceived({ requestId, encodedDataLength }) {
      const item = records.get(requestId);
      if (item && !item.hit) item.bytes += encodedDataLength;
    },
    loadingFinished({ requestId, encodedDataLength }) {
      const item = records.get(requestId);
      if (!item) return;
      item.bytes = item.hit ? 0 : encodedDataLength;
      item.done = true;
      last = performance.now();
    },
    loadingFailed({ requestId, canceled, errorText }) {
      const item = records.get(requestId);
      if (!item) return;
      item.done = true;
      item.cancel = canceled;
      if (!canceled) errors.push(errorText + ' ' + item.name);
      last = performance.now();
    },
  };
  for (const [event, handler] of Object.entries(handlers)) cdp.on('Network.' + event, handler);
  const pending = () => [...records.values()].some(item => !item.done && !item.media);
  return {
    bytes: () => [...records.values()].reduce((sum, item) => sum + item.bytes, 0),
    async settle(key, start, ms) {
      const quiet = direct[key] ? 1500 : 750;
      const deadline = performance.now() + 45_000;
      // タイトルは起動後に始まる先読みを含める。再生中の音声の終端までは待たない。
      while (performance.now() < deadline &&
             ((key === 'title' && performance.now() - start - ms < 12_000) ||
              performance.now() - last < quiet || pending())) await sleep(80);
      if (pending()) errors.push('network timeout');
      errors.push(...pointers);
      return [...records.values()].sort((a, b) => b.bytes - a.bytes);
    },
    stop() {
      for (const [event, handler] of Object.entries(handlers)) cdp.off('Network.' + event, handler);
    },
  };
}

// VS選択の対照測定。操作ドライバー側の再試行や、画面が出た後の応答待ちを表示時間に含めない。
// 動かすのは実際のタッチ入力。画像デコード、書体、最後の2フレームは通常の計測と同じ。
const observeSelection = process.env.VS_CLOCK === 'browser';
function installSelectionObserver() {
  window.selectionFrame = new Promise((resolve, reject) => {
    let titleMs = 0, touchMs = 0, clickMs = 0;
    const capture = { capture: true, once: true, passive: true };
    addEventListener('touchstart', e => { if (e.isTrusted) touchMs = performance.now(); }, capture);
    addEventListener('click', e => { if (e.isTrusted) clickMs = performance.now(); }, capture);
    const observer = new MutationObserver(() => {
      if (!titleMs) {
        const title = document.querySelector('.sv-title.sv-gallery-ready');
        if (!title) return;
        const rect = title.getBoundingClientRect();
        if (!rect.width || !rect.height) return;
        titleMs = performance.now();
        window.tapPoster(rect.x + rect.width / 2, rect.y + rect.height / 2).catch(reject);
        return;
      }
      const rival = document.querySelector('.sv-rival[aria-pressed=true]');
      if (!rival || !rival.offsetHeight || !rival.offsetWidth) return;
      const domMs = performance.now();
      observer.disconnect();
      requestAnimationFrame(async () => {
        const visible = img => img.getClientRects().length && img.getBoundingClientRect().top < innerHeight &&
          img.getBoundingClientRect().bottom > 0;
        const images = [...document.images].filter(visible);
        const checks = await Promise.allSettled([...images.map(img => img.decode()), document.fonts.ready]);
        const decodeMs = performance.now();
        requestAnimationFrame(() => requestAnimationFrame(() => resolve({
          titleMs, touchMs, clickMs, domMs, decodeMs, ms: performance.now(),
          failed: checks.filter(q => q.status === 'rejected').length,
        })));
      });
    });
    observer.observe(document, {
      subtree: true, childList: true, attributes: true, attributeFilter: ['class', 'aria-pressed'],
    });
  });
}

async function enter(page, key, group) {
  if (direct[key]) {
    const url = new URL(direct[key][0] + '?look=vertical', published);
    await page.goto(url.href, { waitUntil: 'commit' });
    if (key === 'title') {
      await page.waitForFunction(() => document.querySelector('.is-ready .loading-proceed'));
      const box = await page.locator('.is-ready .loading-proceed').boundingBox({ timeout: 3000 });
      if (!box) throw Error('Missing start prompt');
      await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
    }
    if (key === 'select' && observeSelection) {
      return page.evaluate(() => Promise.race([
        window.selectionFrame,
        new Promise((_, reject) => setTimeout(() => reject(Error('VS timeout')), 30000)),
      ]));
    }
    if (key === 'select') await page.locator('.sv-title.sv-gallery-ready').tap();
  } else if (key === 'shopGear' && group.includes('shop')) {
    await page.locator('[data-test=sheet-shop-tab-equip]').click();
  } else {
    await scenes[key].enter(page);
  }
  if (key === 'camel') {
    await page.locator('button:visible').first().waitFor();
    return;
  }
  const selector = direct[key]?.[1] || scenes[key].selector;
  await page.waitForFunction(sel =>
    [...document.querySelectorAll(sel)].some(el => el.offsetWidth && el.offsetHeight) &&
    !document.querySelector('#boot'), selector);
}

// VS タイトルは筐体とロゴに限定。ほかは画面の縦範囲にある画像とフォントを待ち、さらに2フレーム進める。
async function waitForPaint(key) {
  const frame = () => new Promise(resolve => requestAnimationFrame(resolve));
  await frame();
  const visible = img => img.getClientRects().length && img.getBoundingClientRect().top < innerHeight &&
    img.getBoundingClientRect().bottom > 0;
  const images = key === 'vs' ? [...document.querySelectorAll('.sv-rig img,.sv-title-mark img')] :
    [...document.images].filter(visible);
  await Promise.allSettled([...images.map(img => img.decode()), document.fonts.ready]);
  await frame();
  await frame();
}

function brokenImages() {
  return [...document.images].filter(img => {
    if (!img.getClientRects().length || !img.src || img.naturalWidth) return false;
    if (img.loading !== 'lazy' || img.complete) return true;
    // 商品棚の画面外にあり、まだブラウザーが取得していない画像は失敗に数えない。
    const r = img.getBoundingClientRect();
    return r.top < innerHeight && r.bottom > 0 && r.left < innerWidth && r.right > 0;
  }).map(img => img.src);
}

async function measure(page, cdp, key, group, cache, errors) {
  const network = observe(cdp, errors);
  try {
    await cdp.send('Network.emulateNetworkConditions', limits);
    const start = performance.now();
    const info = await enter(page, key, group);
    const domMs = Math.round(info?.domMs ?? (performance.now() - start));
    if (info) {
      if (!info.touchMs || !info.clickMs || info.failed) errors.push('VS event/decode error');
    } else {
      await page.evaluate(waitForPaint, key);
    }
    const ms = Math.round(info?.ms ?? (performance.now() - start));
    const readyBytes = network.bytes();
    const files = await network.settle(key, start, ms);
    errors.push(...await page.evaluate(brokenImages));
    return { key, cache, ms, domMs, info, readyBytes, bytes: network.bytes(), count: files.length, errors: [...errors], files };
  } finally {
    network.stop();
  }
}

async function leave(page, key) {
  // shop → shopGear は同じ商品棚のタブを切り替えるので閉じない。
  if (key === 'gallery') await page.locator('[data-test=gallery-close]').click();
  else if (key === 'config') await page.locator('[data-test=sheet-cfg-close]').click();
  else if (key === 'lime') await page.locator('.vt-sheet-host .s-lime-reply.s-ghost').click();
  else if (key === 'tonari') await page.evaluate(() => document.querySelector('[data-test=vt-tonari-back]')?.click());
  else if (key !== 'shop') await page.keyboard.press('Escape');
  await page.waitForTimeout(500);
}

async function saveResult(page, version, group, rows, row) {
  const { key, cache, ms, bytes, errors, files } = row;
  (rows[key] ??= []).push(row);
  const report = { browser: version, limits, group, rows: rows[key] };
  fs.writeFileSync(path.join(output, key + '.json'), JSON.stringify(report, null, 2) + '\n');
  const label = '[' + key + ' / ' + cache + ']';
  const top = files.slice(0, 4).map(file => path.basename(file.name) + '=' + file.bytes + 'B');
  console.log(label, ms + 'ms', bytes + 'B', top.join(' '), 'errors=' + errors.length);
  if (errors.length) {
    fs.appendFileSync(path.join(output, 'issues.txt'), errors.map(e => label + ' ' + e + '\n').join(''));
  }
  if (cache !== 'cold') return;
  if (standalone.has(key)) {
    await page.evaluate(() => {
      for (const animation of document.getAnimations()) {
        if (animation.effect.getTiming().iterations === Infinity) {
          animation.pause();
          animation.currentTime = 500;
        }
      }
    });
  }
  await page.screenshot({ path: path.join(output, key + '.png'), timeout: 12_000 });
}

async function trial(browser, group) {
  const first = group[0];
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, serviceWorkers: 'block',
  });
  try {
    await seed(context, first);
    const rows = {};
    for (const cache of ['cold', 'warm']) {
      // ページは作り直し、同じコンテキストに残ったブラウザーキャッシュを引き継ぐ。
      const page = await context.newPage();
      const errors = [];
      page.setDefaultTimeout(60_000);
      page.on('pageerror', e => errors.push(String(e).slice(0, 200)));
      page.on('response', response => {
        if (response.status() >= 400) errors.push(response.status() + ' ' + response.url());
      });
      const cdp = await context.newCDPSession(page);
      if (first === 'select' && observeSelection) {
        await page.exposeBinding('tapPoster', (_, x, y) => page.touchscreen.tap(x, y));
        await page.addInitScript(installSelectionObserver);
      }
      await cdp.send('Network.enable');
      if (!direct[first]) await prepareSource(page, first);
      if (!standalone.has(first)) await cdp.send('Network.emulateNetworkConditions', limits);
      for (const key of group) {
        if (!standalone.has(first)) errors.length = 0;
        const row = await measure(page, cdp, key, group, cache, errors);
        await saveResult(page, browser.version(), group, rows, row);
        if (key !== group.at(-1)) await leave(page, key);
      }
      await page.close();
    }
  } finally {
    await context.close();
  }
}

async function main(args) {
  const runs = args.length ? [args] : batches;
  for (const spec of runs.flat()) {
    for (const key of spec.split(',')) {
      if (!Object.hasOwn(scenes, key) && !Object.hasOwn(direct, key)) throw Error('Unknown screen ' + key);
    }
  }
  fs.mkdirSync(output, { recursive: true });
  console.log('Output', output, 'Chromium', executablePath, 'Playwright', browserModules.resolve('playwright'));
  console.log('Published', published, 'Source', source);
  for (const batch of runs) {
    const browser = await chromium.launch({
      executablePath, headless: true, args: ['--disable-gpu', '--disable-background-timer-throttling'],
    });
    try {
      for (const spec of batch) {
        try {
          await trial(browser, spec.split(','));
        } catch (error) {
          console.error('FAIL', spec, error.stack);
          process.exitCode = 1;
        }
      }
    } finally {
      await browser.close();
    }
  }
}

main(process.argv.slice(2)).catch(error => {
  console.error(error);
  process.exitCode = 1;
});
