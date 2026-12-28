/* Run with node lab.cjs http://127.0.0.1:8320 out-dir (Linux, Playwright, Chromium).
 * Serve the repository root using remake/tools/serve_preview.py. No game saves are used. */
const fs = require('node:fs');
const path = require('node:path');
const { createHash } = require('node:crypto');
const { gzipSync } = require('node:zlib');
const { setTimeout: sleep } = require('node:timers/promises');
const { chromium } = require('playwright');
const origin = process.argv[2] || 'http://127.0.0.1:8320';
const out = process.argv[3] || __dirname;
fs.mkdirSync(out, { recursive: true });
const modulePath = '/experiments/map-regions-6320/regions.js';
const launch = { headless: true, executablePath: process.env.CHROMIUM || '/usr/bin/chromium' };
const device = { viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true };
const maps = ['tokyo_day','tokyo_night','dubai_day','dubai_dusk'];
const orders = ['ABCD','BCDA','CDAB','DABC'];
const save = (name, object) => fs.writeFileSync(path.join(out, name + '.json'), JSON.stringify(object, null, 2) + '\n');
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
async function metadata() {
  const response = await fetch(origin + modulePath);
  if (!response.ok) throw Error('Module unavailable ' + response.status);
  const code = Buffer.from(await response.arrayBuffer());
  return { path: modulePath, sha256: hash(code), bytes: code.length, gzipBytes: gzipSync(code, { level: 9 }).length };
}
async function fixture(browser, map) {
  const page = await browser.newPage(device);
  const [city, time] = map.split('_');
  const src = '/remake/img/backgrounds/bg_' + city + '_map_tall_' + time + '.webp';
  const spot = city === 'tokyo' ? 'ch5_tokyo_park' : 'ch5_dubai_creek';
  const requests = [], errors = [];
  page.on('pageerror', err => errors.push(err.message));
  page.on('request', req => {
    if (req.resourceType() === 'image') requests.push(new URL(req.url()).pathname);
  });
  // Use a static same-origin text resource as a blank page. Leave HTTP caching enabled.
  await page.goto(origin + '/remake/js/looks/vertical/map.js');
  await page.setContent(`<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1">
    <style>body{margin:0;background:#19121e}.vt-map{position:relative;width:100vw;height:100vh;overflow:hidden}
    .vt-map-pan{position:absolute;top:160px;width:390px;height:390px;will-change:transform;transform-origin:0 0}
    .vt-map-img{display:block;width:100%;height:100%}</style><div class="vt-map overview"></div>`);
  await page.evaluate(async ({src,spot,modulePath}) => {
    const { mountRegions } = await import(modulePath);
    if (innerWidth !== 390 || innerHeight !== 844 || devicePixelRatio !== 1 || !navigator.maxTouchPoints) throw Error('Device mismatch');
    const view = document.querySelector('.vt-map');
    const raf = () => new Promise(resolve => requestAnimationFrame(() => resolve(performance.now())));
    const settle = async () => [await raf(), await raf()];
    let pan, img, stop;
    const weak = [];
    const canvases = () => [...document.querySelectorAll('canvas')];
    const sizes = list => list.map(c => [c.width,c.height]);
    function mount(mode) {
      if (stop || canvases().length) throw Error('A previous layer is active');
      if (mode !== 'A') {
        stop = mountRegions(img, mode === 'C');
        if (typeof stop !== 'function') throw Error('No cleanup callback');
        // Additional control D only: copy the underlying WebP regions into B's empty tiles.
        if (mode === 'D') for (const c of canvases()) {
          const g = c.getContext('2d'), x = Number(c.dataset.x), y = Number(c.dataset.y);
          const w = c.width, h = c.height;
          g.save();
          g.globalCompositeOperation = 'destination-over';
          g.drawImage(img,x,y,w,h,x,y,w,h);
          g.restore();
        }
      }
    }
    function verify(mode) {
      const list = canvases();
      if (list.length !== (mode === 'A' ? 0 : 2) || list.some(c => !c.width || !c.height)) throw Error(mode + ' incorrect canvases ' + JSON.stringify(sizes(list)));
      return sizes(list);
    }
    async function unmount(leave) {
      const old = canvases();
      for (const c of old) weak.push(new WeakRef(c));
      stop?.(); stop = null;
      if (canvases().length) throw Error('Canvas left in DOM');
      if (leave) {
        pan.remove();
        pan = img = null;
      }
      await settle();
      return { remaining: canvases().length, oldSizes: sizes(old) };
    }
    async function enter(mode) {
      const start = performance.now();
      pan = document.createElement('div'); pan.className = 'vt-map-pan';
      const pin = document.createElement('div'); pin.className = 'vt-pin'; pin.dataset.spot = spot;
      img = new Image(); img.className = 'vt-map-img'; img.src = src;
      pan.append(img,pin);
      await img.decode();
      if (img.naturalWidth !== 2048 || img.naturalHeight !== 2048) throw Error('WebP not available');
      const decoded = performance.now();
      view.append(pan);
      mount(mode);
      const ready = performance.now();
      const [first,second] = await settle();
      return { src, loadAndDecodeMs: decoded - start, attachMs: ready - decoded,
        oneRafMs: first - decoded, twoRafMs: second - decoded, endToEndMs: second - start,
        canvas: verify(mode), images: document.images.length };
    }
    window.lab = {
      enter, unmount,
      async add(mode) { mount(mode); await settle(); return verify(mode); },
      info() { return {
        canvas: sizes(canvases()), weakTotal: weak.length, weakAlive: weak.filter(x => x.deref()).length,
        images: [...document.images].map(x => x.getAttribute('src')),
        resources: performance.getEntriesByType('resource').filter(e => e.initiatorType === 'img' || /\.(webp|jpg|png|gif|svg)/i.test(e.name))
          .map(e => ({ path: new URL(e.name).pathname, duration: e.duration, transferSize: e.transferSize, body: e.encodedBodySize }))
      }; }
    };
    performance.clearResourceTimings();
  }, {src, spot, modulePath});
  return {page, requests, errors, src};
}
async function timeTrial(browser, map, mode, round) {
  const { page, requests, errors, src } = await fixture(browser, map);
  const trial = { map,mode,round,requests,errors };
  try {
    trial.first = await page.evaluate(mode => lab.enter(mode),mode);
    trial.firstStop = await page.evaluate(() => lab.unmount(true));
    trial.repeat = await page.evaluate(mode => lab.enter(mode),mode);
    trial.repeatStop = await page.evaluate(() => lab.unmount(true));
    trial.info = await page.evaluate(() => lab.info());
    trial.extraUrls = requests.filter(x => x !== src);
    return trial;
  } finally { await page.close(); }
}
// Use the browser PID reported by CDP. Include its zygote and other descendants.
// Ignore processes from unrelated Chromium instances on the same machine.
function readGroup(browserPid) {
  const children = new Map();
  for (const dir of fs.readdirSync('/proc')) {
    if (!/^\d+$/.test(dir)) continue;
    try {
      const stat = fs.readFileSync('/proc/'+dir+'/stat','utf8');
      const parent = Number(stat.slice(stat.lastIndexOf(')')+2).split(' ')[1]);
      if (!children.has(parent)) children.set(parent, []);
      children.get(parent).push(+dir);
    } catch(e) { if (e.code !== 'ENOENT' && e.code !== 'ESRCH') throw e; }
  }
  const pssKiB = {}, queue = [browserPid];
  for (const pid of queue) {
    queue.push(...(children.get(pid) || []));
    try {
      const text = fs.readFileSync('/proc/'+pid+'/smaps_rollup','utf8');
      pssKiB[pid] = Number(text.match(/^Pss:\s+(\d+)/m)[1]);
    } catch(e) { if (e.code !== 'ENOENT' && e.code !== 'ESRCH') throw e; }
  }
  if (!pssKiB[browserPid] || Object.keys(pssKiB).length < 4) throw Error('Missing Chromium PSS');
  return { pssKiB, totalKiB: Object.values(pssKiB).reduce((a,b)=>a+b,0) };
}
async function samples(pid) {
  await sleep(160);
  const result = [];
  for (let i=0;i<3;i++) { if (i) await sleep(40); result.push(readGroup(pid)); }
  return result;
}
async function memory(map, order) {
  const browser = await chromium.launch(launch);
  try {
    const {page,requests,errors,src} = await fixture(browser,map);
    const session = await browser.newBrowserCDPSession();
    const pid = (await session.send('SystemInfo.getProcessInfo')).processInfo.find(x=>x.type==='browser').id;
    const renderer = await page.context().newCDPSession(page);
    const record = { map, order, requests, errors, stages: [] };
    await page.evaluate(() => lab.enter('A'));
    await sleep(260);
    async function observe(mode) {
      const stage = { mode };
      stage.base = await samples(pid);
      stage.canvas = await page.evaluate(mode => lab.add(mode),mode);
      stage.active = await samples(pid);
      stage.stop = await page.evaluate(() => lab.unmount(false));
      stage.released = await samples(pid);
      record.stages.push(stage);
    }
    for (const mode of order.slice(0,3)) await observe(mode);
    // Stress cleanup separately from the normal, unforced PSS measurements.
    record.loops = await page.evaluate(async () => {
      const result = [];
      for(let i=0;i<10;i++) { await lab.add('C'); result.push(await lab.unmount(false)); }
      return result;
    });
    record.afterLoops = await samples(pid);
    await renderer.send('HeapProfiler.collectGarbage');
    record.postGC = await samples(pid);
    record.reclaimed = await page.evaluate(() => lab.info());
    await observe('D'); // Do not attribute retained WebP copies to repeated C.
    record.info = await page.evaluate(() => lab.info());
    record.extraUrls = requests.filter(x=>x!==src);
    return record;
  } finally { await browser.close(); }
}
async function main() {
  const data = { started: new Date().toISOString(), device, module: await metadata(), orders, timings:[], memory:[] };
  const smoke = !!process.env.SMOKE;
  if (process.env.RESUME_MEMORY) {
    const prev = JSON.parse(fs.readFileSync(path.join(out,'raw.json')));
    if (prev.module.sha256 !== data.module.sha256 || prev.timings.length !== 64) throw Error('Inconsistent data');
    Object.assign(data,prev);
  } else {
    const browser = await chromium.launch(launch);
    data.chromium = browser.version();
    try {
      for(let i=0;i<(smoke?1:orders.length);i++) {
        for(const map of (smoke?maps.slice(0,1):maps)) for (const mode of orders[i]) {
          const trial = await timeTrial(browser,map,mode,i+1);
          data.timings.push(trial);
          console.log(map,mode,i+1,trial.first.twoRafMs.toFixed(1),trial.repeat.twoRafMs.toFixed(1),trial.requests.length);
          save('raw',data);
        }
      }
    } finally { await browser.close(); }
  }
  for(const map of (smoke?maps.slice(0,1):maps)) {
    if (data.memory.some(m=>m.map===map)) continue;
    const result = await memory(map,map.startsWith('tokyo')?'ABCD':'ACBD');
    data.memory.push(result);
    save('raw',data);
    console.log(map,'memory',result.reclaimed.weakAlive,result.requests.length);
  }
  if (data.module.sha256 !== (await metadata()).sha256) throw Error('Module changed, rerun');
  data.finished = new Date().toISOString();
  save('raw',data);
}
main().catch(err => {console.error(err); process.exitCode = 1;});
