// Linux / Playwright。リポジトリ直下で node experiments/map-ch3-5/ch45/tiles/load.cjs > load.json
const { chromium } = require('playwright');
const { readFileSync } = require('node:fs');
const { execFileSync } = require('node:child_process');
const { createServer } = require('node:http');
const assert = require('node:assert/strict');
const wait = ms => new Promise(ok => setTimeout(ok, ms));

const dir = 'experiments/map-ch3-5/ch45';
const flat = readFileSync(dir + '/bake/flatten.js', 'utf8');
const patches = readFileSync(dir + '/tiles/patches.js','utf8');
const maps = ['tokyo_day','tokyo_night','dubai_day','dubai_dusk'];
const files = new Map(maps.map(key => {
  const name = 'bg_' + key.replace('_', '_map_tall_') + '.webp';
  return [name, readFileSync('remake/img/backgrounds/' + name)];
}));
const html = `<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1">
<style>
  body{margin:0}
  .vt-map{position:absolute;inset:0;overflow:hidden}
  .vt-map-pan{position:absolute;left:0;top:0;will-change:transform;transform-origin:0 0}
  .vt-map-img{display:block;width:100%;height:100%}
</style>
<div class="vt-map overview"></div>`;
const server = createServer((req,res) => {
  const data = files.get(req.url.slice(1));
  if (data) return res.writeHead(200,{'Content-Type':'image/webp','Cache-Control':'max-age=3600'}).end(data);
  if (req.url === '/') return res.writeHead(200,{'Content-Type':'text/html'}).end(html);
  res.writeHead(404).end();
});

// Chromium のプロセスグループ全体。別のブラウザや計測用 Node は含めない。
function pss(pid) {
  const ids = execFileSync('ps', ['-o','pid=', '-g',String(pid)], {encoding:'utf8'}).trim().split(/\s+/);
  const kib = ids.reduce((sum,id) => {
    let stats;
    try { stats = readFileSync('/proc/' + id + '/smaps_rollup','utf8'); }
    catch (error) {
      if (error.code === 'ENOENT' || error.code === 'ESRCH') return sum; // 読み出し直前に終了
      throw error;
    }
    return sum + Number(stats.match(/^Pss:\s+(\d+)/m)[1]);
  },0);
  return Math.round(kib/1024*100)/100;
}

async function measure(name,mode) {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM || '/usr/bin/chromium' });
  try {
    const session = await browser.newBrowserCDPSession();
    const {processInfo} = await session.send('SystemInfo.getProcessInfo');
    const {id} = processInfo.find(p => p.type === 'browser');
    const page = await browser.newPage({viewport:{width:390,height:844}, deviceScaleFactor:1, hasTouch:true, isMobile:true});
    const cdp = await page.context().newCDPSession(page);
    const images = [];
    page.on('request', r => { if (r.resourceType() === 'image') images.push(r.url().split('/').pop()); });
    await page.goto('http://127.0.0.1:' + server.address().port + '/');
    // B は C と同じ初期化とスタイルで、補修の描画だけ省く。
    const source = mode === 'B' ? flat.replace(/let g;[\s\S]*?root\.append\(sheet\);/,'root.append(sheet);') : flat;
    if (mode === 'B') assert.notEqual(source,flat);
    if (mode === 'D') {
      await page.evaluate(async js => {
        const {mountPatches} = await import('data:text/javascript;charset=utf-8,'+encodeURIComponent(js));
        window.mount = mountPatches;
      },patches);
    } else {
      await page.evaluate(js => { window.mount = new Function(js); }, mode === 'A' ? '' : source);
    }
    const open = () => page.evaluate(async name => {
      const pan = document.createElement('div');
      pan.className = 'vt-map-pan';
      const side = innerHeight * .68 * 16/9;
      pan.style.width = pan.style.height = side + 'px';
      pan.style.transform = 'translateY(136px) scale(' + innerWidth / side + ')';
      const pin = document.createElement('div');
      pin.className = 'vt-pin';
      pin.dataset.spot = name.includes('tokyo') ? 'ch5_tokyo_park' : 'ch5_dubai_creek';
      const img = new Image();
      img.className = 'vt-map-img';
      pan.append(img,pin);
      const start = performance.now();
      img.src = name;
      await img.decode();
      const decoded = performance.now();
      document.querySelector('.vt-map').append(pan);
      window.cleanup = window.mount(img);
      const ready = performance.now();
      await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
      const now = performance.now();
      const canvases = [...pan.querySelectorAll('canvas')].map(c => [c.width,c.height]);
      const ms = t => Math.round(t*10)/10;
      return {srcToDecode:ms(decoded-start), setup:ms(ready-decoded), twoRAF:ms(now-decoded), canvases};
    }, name);
    const remove = () => page.evaluate(() => {
      window.cleanup?.();
      delete window.cleanup;
      document.querySelector('.vt-map').replaceChildren();
    });
    const memory = async () => {await wait(150); return pss(id);};
    const baseline = await memory();
    const first = await open();
    const shown = await memory();
    await remove();
    const left = await memory();
    const again = await open();
    const reshown = await memory();
    await remove();
    const final = await memory();
    await cdp.send('HeapProfiler.collectGarbage');
    const afterGC = await memory();
    assert.deepEqual(first.canvases,again.canvases);
    assert.equal(first.canvases.length, mode === 'A' ? 0 : mode === 'D' ? 2 : 1);
    assert.deepEqual(images,[name]);
    return {first,again,images,pssMiB:{baseline,shown,left,reshown,final,afterGC}};
  } finally { await browser.close(); }
}

// 条件ごとにブラウザを3回起動して中央値を出す。PSS の差は同じブラウザで空画面から増えた分。
function report({chromium, playwright, runs}) {
  const medians = [];
  for (const name of files.keys()) {
    for (const mode of 'ABCD') {
      const rows = runs.filter(r => r.name === name && r.mode === mode);
      assert.equal(rows.length,3);
      const median = f => rows.map(f).sort((a,b) => a-b)[1];
      medians.push({name, mode,
        firstMs:median(r => r.first.twoRAF), againMs:median(r => r.again.twoRAF),
        firstSetupMs:median(r => r.first.setup), againSetupMs:median(r => r.again.setup),
        pssDeltaMiB:Object.fromEntries(['shown','left','reshown','final','afterGC'].map(k =>
          [k,Number(median(r => r.pssMiB[k]-r.pssMiB.baseline).toFixed(2))])),
      });
    }
  }
  const lines = rows => rows.map(row => JSON.stringify(row)).join(',\n');
  return `{
"chromium": ${JSON.stringify(chromium)},
"playwright": ${JSON.stringify(playwright)},
"medians": [
${lines(medians)}
],
"runs": [
${lines(runs)}
]
}`;
}

async function run() {
  await new Promise(ok => server.listen(0,'127.0.0.1',ok));
  const result = {chromium:execFileSync(process.env.CHROMIUM||'/usr/bin/chromium',['--version'],{encoding:'utf8'}).trim(),
    playwright:require('playwright/package.json').version, runs:[]};
  for (let i=0; i<3; i++) {
    for (const name of files.keys()) {
      for (const mode of ['ABCD','DCBA','BDAC'][i]) {
        const data = await measure(name,mode);
        result.runs.push({trial:i+1,name,mode,...data});
        console.error(result.runs.length,name,mode,JSON.stringify(data));
      }
    }
  }
  console.log(report(result));
}
run().finally(() => server.close());
