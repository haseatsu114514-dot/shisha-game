const fs = require('node:fs'), path = require('node:path'), assert = require('node:assert/strict');
const dir = process.argv[2] || __dirname;
const data = JSON.parse(fs.readFileSync(path.join(dir, 'raw.json')));
const median = xs => {
  const sorted = [...xs].sort((a,b) => a-b);
  return (sorted[(xs.length-1)>>1] + sorted[xs.length>>1])/2;
};
const pss = readings => median(readings.map(r=>r.totalKiB)) / 1024;
const label = {tokyo_day:'東京昼',tokyo_night:'東京夜',dubai_day:'ドバイ昼',dubai_dusk:'ドバイ夕'};
const result = { module:data.module, chromium:data.chromium, timings: {}, memory: {}, transfers: {}, release: {} };
const round = n=>n.toFixed(1);
const sign = n=>(n>0?'+':'') + n.toFixed(2);
const cityRows = [], memoryRows = [], releaseRows = [];
const cases = [...data.timings, ...data.memory];
result.transfers = {
  cases: cases.length,
  totalRequests: cases.reduce((n,c)=>n+c.requests.length,0),
  extraUrls: cases.flatMap(c=>c.extraUrls),
  moreThanOne: cases.filter(c=>c.requests.length!==1).map(c=>[c.map,c.mode,c.round,c.requests]),
  pageErrors: cases.flatMap(c=>c.errors)
};
const removals = data.timings.flatMap(t=>[t.firstStop,t.repeatStop])
  .concat(data.memory.flatMap(m=>[...m.stages.map(s=>s.stop),...m.loops]));
result.release = {
  stops: removals.length,
  remaining: removals.reduce((n,c)=>n+c.remaining,0),
  oldSurfaces: removals.flatMap(c=>c.oldSizes).length,
  notZero: removals.flatMap(c=>c.oldSizes).filter(([w,h])=>w || h),
  weakTotal: data.memory.reduce((n,m)=>n+m.reclaimed.weakTotal,0),
  weakAlive: data.memory.reduce((n,m)=>n+m.reclaimed.weakAlive,0)
};
for (const [map,name] of Object.entries(label)) {
  result.timings[map] = {};
  for (const mode of 'ABCD') {
    const values = data.timings.filter(t=>t.map===map&&t.mode===mode);
    if (!values.length) continue;
    const t = { n:values.length };
    for (const key of ['first','repeat']) {
      t[key] = {};
      for(const field of ['loadAndDecodeMs','attachMs','twoRafMs','endToEndMs']) {
        const samples = values.map(v => v[key][field]);
        t[key][field] = { median: median(samples), max:Math.max(...samples), min:Math.min(...samples) };
      }
    }
    result.timings[map][mode] = t;
    cityRows.push([name,mode,t.n,...[t.first.loadAndDecodeMs.median,t.first.attachMs.median,
      t.first.twoRafMs.median,t.first.twoRafMs.max,t.repeat.twoRafMs.median,t.repeat.twoRafMs.max].map(round)]);
  }
  const m = data.memory.find(m=>m.map===map);
  if (!m) continue;
  const records = {};
  for(const s of m.stages) {
    const base=pss(s.base), active=pss(s.active), released=pss(s.released);
    records[s.mode] = { base,active,released,delta:active-base,residual:released-base };
  }
  const postGC=pss(m.postGC), afterLoops=pss(m.afterLoops), first=records.A.released;
  result.memory[map] = { records, first,afterLoops,postGC };
  memoryRows.push([name,sign(records.A.delta),sign(records.B.delta),sign(records.C.delta),sign(records.D.delta),
    ...[records.C.base,records.C.active,records.C.released].map(n=>n.toFixed(2))]);
  releaseRows.push([name,...[first,afterLoops,postGC].map(round),sign(postGC-first),m.reclaimed.weakAlive+'/'+m.reclaimed.weakTotal]);
}
fs.writeFileSync(path.join(dir,'summary.json'),JSON.stringify(result,null,2)+'\n');
console.log(JSON.stringify(result.transfers), result.release);
const table = rows => rows.map(row=>'|'+row.join('|')+'|').join('\n');
console.log(table(cityRows), '\n', table(memoryRows), '\n', table(releaseRows));
if (data.finished) {
  assert.equal(data.timings.length,64);
  assert.equal(data.memory.length,4);
  assert.deepEqual(result.transfers.pageErrors,[]);
  assert.equal(result.release.remaining,0);
  assert.deepEqual(result.release.notZero,[]);
  const range = (list,format=round) => format(Math.min(...list))+'〜'+format(Math.max(...list));
  const times = Object.values(result.timings), memory = Object.values(result.memory);
  fs.writeFileSync(path.join(dir,'MEASUREMENTS.md'), `# 地図単体の計測

縦390×844、DPR 1、タッチ有効。Linux のヘッドレス Chromium ${data.chromium} で 2048×2048 の元 WebP を幅390pxに表示した。A は画像だけ、B は透明な原寸 Canvas 2面を追加、C は同じ2面に補修線を描く。D は背景の一部を転写する経路の負荷を見る補足試験で、B の各面へ対応する領域だけを drawImage で原寸転写した。4条件とも地図全体を複製する Canvas は設けない。

C の初回は ${range(times.map(t=>t.C.first.twoRafMs.median))} ms、再入場は ${range(times.map(t=>t.C.repeat.twoRafMs.median))} ms。初回の現行比は ${range(times.map(t=>t.C.first.twoRafMs.median-t.A.first.twoRafMs.median),sign)} ms。D は初回 ${range(times.map(t=>t.D.first.twoRafMs.median))} ms、PSS 増分 ${range(memory.map(m=>m.records.D.delta),sign)} MiB。背景の転写を省いた C の PSS 増分は ${range(memory.map(m=>m.records.C.delta),sign)} MiB で、何もしない A でも ${range(memory.map(m=>m.records.A.delta),sign)} MiB 動く。

## 初回と再入場

毎回新しいブラウザコンテキストで画像を取得した。モジュールを読み込んでから計測を始め、img.decode 完了後に地図を DOM へ追加し、2度目の rAF が呼ばれるまでの実時間を測った。準備は DOM 追加と補修面作成で、その分は初回に含む。取り外しから2フレーム待ち、同じページで新しい img を作って表示したのが再入場。各画像で ABCD、BCDA、CDAB、DABC の4周。単位は ms。試行数と最大値を除き中央値を示す。

|地域|案|試行|取得・展開|準備|初回|初回最大|再入場|再入場最大|
|---|---|---:|---:|---:|---:|---:|---:|---:|
${table(cityRows)}

画面への提示時刻、ゲームの起動時間、実機の測定値は含まない。他の撮影と実画面操作を止めて再測した。共有環境なので初回の取得・展開や長いフレームにはばらつきがある。比較元の [#6304 の記録](https://github.com/haseatsu114514-dot/shisha-game/blob/7e17c1c2342f7bfabdd11cbfee8a815b0a346002/experiments/map-ch3-5/ch45/bake/SCORE.md) では全面合成が134.7〜276.3ms。異なる実行環境間の差は参考値とする。

## PSS と解放

速度の試験と分け、地図1枚ごとに専用の Chromium を起動した。地図画像を残して各条件の装着前、装着中、解除後にブラウザと子孫全プロセスの /proc/.../smaps_rollup から PSS を集計。160ms以上待った後、40ms以上空けて3回読んだ中央値。単位は MiB、増分は装着中から各回の装着前を引いた値。A は何も載せずに同じ時間を置く。東京は ABC、ドバイは ACB の順。D は次の反復確認が終わってから実施した。親 PID から子孫をたどる。先行試験の手順と結果は [並行作業中の測定](../lab/MEASUREMENTS.md) に記載。

|地域|A増分|B増分|C増分|D増分|C装着前|C装着中|C解除後|
|---|---:|---:|---:|---:|---:|---:|---:|
${table(memoryRows)}

C の装着・解除をさらに10回繰り返した。A 解除時の画像単体、反復直後、CDP からガベージコレクションを依頼した後を表示。最終列は B、C、追加10回で外した Canvas のうち回収後も WeakRef から参照できた数。

|地域|A解除時|10回後|GC後|GC後とA解除時の差|参照可能数|
|---|---:|---:|---:|---:|---:|
${table(releaseRows)}

- 時間計測とメモリ計測を合わせて、外した ${result.release.oldSurfaces} 面のうち解除後も幅か高さが残った面は ${result.release.notZero.length}、DOM に残った面は ${result.release.remaining}。PSS はプロセス全体の共有ライブラリ、キャッシュ、描画資源の再利用を含む。解除直後に同量が OS に返る保証はない。
- 画像取得は ${result.transfers.cases} 試行で計 ${result.transfers.totalRequests} 件。元 WebP 以外は ${result.transfers.extraUrls.length} 件。regions.js は ${data.module.bytes} B、gzip レベル9で ${data.module.gzipBytes} B。比較用スクリプトと画像は配信コードに含めない。
- [生データ](raw.json)・[集計](summary.json)・[計測用スクリプト](lab.cjs)・[集計用スクリプト](summarize.cjs)。リポジトリ直下を配信し、Playwright を利用できる Linux で \`node lab.cjs http://127.0.0.1:8320 出力先\`、続けて \`node summarize.cjs 出力先\` を実行する。
`);
}
