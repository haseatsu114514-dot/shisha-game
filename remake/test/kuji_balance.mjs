// Retail-equivalent expectation uses actual granted grams, not decorative/no-op prizes.
// 店で売る機材は店頭価格、非売品は景品の中古評価（sell）で数える。
// 釣り合いの決まり（KJ18・2026-11-11）: (1) お金は増えない（買い切って全部売っても箱の総額の8割まで）
// (2) ハズレは1回の値段より安い葉 (3) 定価換算は箱の総額以上（くじで損はしない）。
import assert from 'node:assert/strict';
import fs from 'node:fs';
const read = file => JSON.parse(fs.readFileSync(new URL(file, import.meta.url), 'utf8'));
const data = read('../../data/kuji.json');
const flavors = Object.fromEntries(read('../../data/flavors.json').flavors.map(f => [f.id, f]));
const equipment = Object.fromEntries(read('../../data/equipment.json').equipment.map(e => [e.id, e]));
const leafValue = (id, grams) => {
  assert(flavors[id]); assert(grams > 0 && Number.isFinite(grams));
  return flavors[id].price * grams / 50;
};
const gearValue = p => {
  const e = equipment[p.equipId];
  assert(e, `${p.equipId} がある`);
  return e.not_for_sale ? p.sell : e.buy_price;
};
// 炭は消耗品（COAL01・COAL06）。景品は箱の数（boxes）だけ店頭価格で数える
const isCoal = id => equipment[id]?.type === 'charcoal';
// 店の棚（daily/shop.js の SHOP_FLAVORS・daily/shop-catalogs.js の各店の葉）。ドバイ店は日本の各店の葉を全部。
// 東京店のナイトサイドは第3章の途中から並ぶので、くじの中身には数えない（#1657）
const listOf = (file, name) => {
  const m = fs.readFileSync(new URL(file, import.meta.url), 'utf8').match(new RegExp(`export const ${name} = (\\[[\\s\\S]*?\\]);`));
  assert(m, `${name} を読む`);
  return JSON.parse(m[1].replace(/\/\/[^\n]*/g, '').replace(/,\s*\]/, ']'));
};
const SHELVES = {
  home: listOf('../js/daily/shop.js', 'SHOP_FLAVORS'),
  widehanga: listOf('../js/daily/shop-catalogs.js', 'WIDEHANGA_FLAVORS'),
  tokyo: listOf('../js/daily/shop-catalogs.js', 'TOKYO_FLAVORS').filter(id => !id.startsWith('nightside_')),
};
SHELVES.dubai = [...new Set([...SHELVES.home, ...SHELVES.widehanga, ...listOf('../js/daily/shop-catalogs.js', 'TOKYO_FLAVORS')])];
const shelfOf = (shop, chapter) => new Set((SHELVES[shop] || []).filter(id => (flavors[id]?.chapter_min || 1) <= chapter));
const leafGrams = p => p.flavorId ? (p.grams ?? 50) : p.flavors ? p.flavors.reduce((n, leaf) => n + leaf.grams, 0) : 0;
const valueOf = p => p.flavorId ? leafValue(p.flavorId, p.grams ?? 50)
  : p.flavors ? p.flavors.reduce((n, leaf) => n + leafValue(leaf.id, leaf.grams), 0)
  : p.equipId ? gearValue(p) * (isCoal(p.equipId) ? p.boxes ?? 1 : 1) : p.sell;
// 売って作れるお金: 小物の売値と、売れる機材の中古買い取り額。
const resaleOf = p => p.type === 'goods' ? p.sell
  : p.equipId && !equipment[p.equipId].unsellable ? equipment[p.equipId].sell_price : 0;
// 戻るお金の多い方: 売る、または持っている物が当たったときの補償（売れない台は景品評価の半額。くじ限定の台はくじ券でお金は0）。
// kuji.js の grant() と同じ数え方。
const cashBackOf = p => {
  if (!p.equipId) return resaleOf(p);
  const e = equipment[p.equipId];
  // 炭は何度当たっても箱が在庫に加わり、お金にはならない（売れない）
  if (e.kuji_only || isCoal(p.equipId)) return 0;
  return !e.unsellable && e.sell_price > 0 ? e.sell_price : Math.round((p.sell || 0) * 0.5);
};
// 2026-11-11 に1回の値段を1ランクずつ下げ（KJ15）、中身も値段に合わせ（KJ17）、箱の枚数を40枚前後にそろえた（KJ18・
// オーナー「くじ自体が多すぎる気がしないでもない」→ 推奨で決定）。v7はv6の定価換算をほぼ保って詰め合わせを機材に振り替える。
// price＝1回の値段、was＝値下げ前（引き途中の旧箱はこの値段のまま）。
// v6 は振り替え前の箱の定価換算。bundle は箱全体に入る詰め合わせの合計g数（単品は除く）。
const EXPECTED = {
  // GCH28（2026-12-04 オーナー「くじが高くなるほどB賞以下も豪華にしたい」）: B賞・C賞の葉を値段に合わせて増やした
  // COAL06（2026-12-04 オーナー「炭とかも当たるようにしていいかも」）: A賞に炭の箱。PRO は第3章の東京店のくじから（第2章の機材くじの高密度フラット炭は外した）
  // KJC01・KJC02（2026-12-04 オーナー「くじのフレーバーはその店で売っている葉だけ」「C賞はマイナスでいいから、その分上位の賞で元が取れるように」）
  g1000: { box: 40, v6: 31040, bundle: 0, total: 31190, cash: 8500, price: 500, was: 1000 },
  g3000: { box: 40, v6: 111850, bundle: 300, total: 111600, cash: 30800, price: 1000, was: 3000 },
  g5000: { box: 40, v6: 279800, bundle: 450, total: 279650, cash: 86100, price: 3000, was: 5000 },
  g10000: { box: 45, v6: 569600, bundle: 520, total: 568800, cash: 179200, price: 5000, was: 10000 },
  // 第5章の限定台くじ（KJ05）: S賞はくじ限定の台3種（非売品なので景品評価＝元の特注台の中古評価150,000円で数える）
  g20000: { box: 30, v6: 895000, bundle: 600, total: 896000, cash: 106400, s: 3, price: 10000, was: 20000 },
};
assert.deepEqual(Object.keys(data.grades), Object.keys(EXPECTED), '本店の箱から、新しい街ほど上位のくじを値段の順に並べる（旧500円の箱は廃止・KJ11）');
for (const [id, g] of Object.entries(data.grades)) {
  const want = EXPECTED[id];
  assert.equal(g.boxSize, want.box, `${id}: 箱の枚数`);
  assert.equal(g.prizes.reduce((n, p) => n + p.count, 0), g.boxSize);
  assert.equal(g.prizes.filter(p => p.rank === 'S').reduce((n, p) => n + p.count, 0), want.s ?? 1);
  assert.equal(g.lastOne.secret, true);
  assert.equal(g.price, want.price, `${id}: 1回の値段（1ランク下げた・KJ15）`);
  assert.equal(g.priceWas, want.was, `${id}: 値下げ前の1回の値段（引き途中の旧箱に使う）`);
  const cost = g.price * g.boxSize;
  const total = g.prizes.reduce((n, p) => n + valueOf(p) * p.count, 0);
  assert.equal(total, want.total, `${id}: 定価換算`);
  // ラストワン賞を除いた箱の平均。額面と、重複・売却で戻る現金は分けて検査する。
  assert(Math.abs(total - want.v6) <= want.v6 * .005, `${id}: 1回あたりの定価換算がv6の±0.5%以内`);
  const bundles = g.prizes.filter(p => p.flavors);
  assert.equal(bundles.reduce((n, p) => n + p.count, 0), want.bundle ? 2 : 0, `${id}: 詰め合わせの口数`);
  assert.equal(bundles.reduce((n, p) => n + leafGrams(p) * p.count, 0), want.bundle, `${id}: 詰め合わせの総量`);
  for (const p of bundles) {
    const amount = p.flavors[0].grams;
    assert(p.flavors.every(f => f.grams === amount) && p.name.includes(`各${amount}g`) && p.desc.includes(`各${amount}g`), p.name);
  }
  // (3) くじで損はしない: 定価換算は箱の総額以上。
  assert(total >= cost, `${id}: 定価換算 ${total} < 箱の総額 ${cost}`);
  assert(g.prizes.every(p => p.type !== 'consumable' && (p.type !== 'flavor' || p.flavorId || p.flavors)), 'No no-op filler awards');
  // (1) お金は増えない: 箱を買い切って、売れる物を全部売り、持っている物が当たったときのお金も受け取っても、箱の総額の8割まで。
  const cash = [...g.prizes, g.lastOne].reduce((n, p) => n + cashBackOf(p) * p.count, 0);
  assert.equal(cash, want.cash, `${id}: 重複時の補償とラストワン賞も含めた換金上限`);
  assert(cash <= cost * 0.8, `${id}: 戻るお金 ${cash} / 箱の総額 ${cost}`);
  assert(g.prizes.reduce((n, p) => n + resaleOf(p) * p.count, 0) < cost, 'Reselling does not create a profitable draw loop');
  // 1枚ずつ見ても、S賞以外で払った値段より高く売れる景品が箱の1割を超えない（ハズレを引き続けてお金が増えない）。
  const overpaid = g.prizes.filter(p => p.rank !== 'S' && cashBackOf(p) > g.price).reduce((n, p) => n + p.count, 0);
  assert(overpaid <= g.boxSize * 0.1, `${id}: 1回の値段より高く売れる景品は ${overpaid} / ${g.boxSize} 枚`);
  // (2) ハズレ（C賞）は1回の値段より安い葉。くじを引くのが、店で葉を買うより安い手段にならない。
  // KJC02: C賞は1回の値段の7割まで（はっきりマイナス）。その分、上位の賞（S・A・B）はどれも1回の値段より価値が高い（元が取れる）
  const hazure = g.prizes.filter(p => p.rank === 'C');
  assert(hazure.length && hazure.every(p => p.type === 'flavor' && valueOf(p) <= g.price * 0.7), `${id}: ハズレは1回の値段の7割以下の葉`);
  for (const p of g.prizes.filter(p => p.rank !== 'C')) assert(valueOf(p) > g.price, `${id}: ${p.rank}賞「${p.name}」（${valueOf(p)}円）は1回の値段 ${g.price}円より上`);
  // KJC01: 葉は、そのくじを置く店の棚にある葉だけ（くじが出る最初の章から並んでいる葉）。店に無い葉がくじで手に入ると、店で買わなくてよくなる
  const shelf = shelfOf(g.shop, g.chapterMin ?? 1);
  for (const leaf of g.prizes.flatMap(p => p.flavorId ? [p.flavorId] : (p.flavors || []).map(f => f.id))) {
    assert(shelf.has(leaf), `${id}: ${leaf} は ${g.shop} の店の棚に無い（第${g.chapterMin ?? 1}章）`);
  }
  // 箱の大きさ: S賞が出るまでの枚数をそろえる（30〜45枚。値下げ前に枚数を増やした 60・55・70枚の箱はやめた）。
  assert(g.boxSize >= 30 && g.boxSize <= 45, `${id}: 箱は30〜45枚（${g.boxSize}）`);
  console.log(`[kuji balance] ${id}: ¥${g.price} x ${g.boxSize}, S=${want.s ?? 1}/${g.boxSize}, average=¥${(total / g.boxSize).toFixed(2)}, value=${total} (${(total / cost * 100).toFixed(2)}%), cash back=${cash} (${(cash / cost * 100).toFixed(1)}%)`);
}
// GCH28: 高いくじほどB賞以下が豪華。B賞1玉の葉の量と、ハズレ（C賞）1玉の葉の量は、値段の順に増える（同じ量では並ばない）。
const byPrice = Object.values(data.grades).sort((a, b) => a.price - b.price);
for (const rank of ['B', 'C']) {
  const grams = byPrice.map(g => Math.min(...g.prizes.filter(p => p.rank === rank).map(leafGrams)));
  assert(grams.every(n => n > 0), `${rank}賞は葉`);
  assert(grams.every((n, i) => i === 0 || n > grams[i - 1]), `${rank}賞の葉は高いくじほど多い: ${grams.join(' < ')}`);
  console.log(`[kuji balance] GCH28 ${rank}賞の葉（g）: ${grams.join(' < ')}`);
}
assert.deepEqual(Object.keys(data.legacyGrades), ['g1000'], '旧箱が残るのは本店の1,000円だけ');
assert.equal(data.legacyGrades.g1000.boxSize, 12);
for (const g of Object.values(data.legacyGrades)) assert.equal(g.prizes.reduce((n,p) => n+p.count, 0), g.boxSize);
// 旧箱の flavor 景品も grant() が実際に付与できる形にする（#2823 C1）。参照を持たない景品は当たっても何も渡らない。
for (const [id, g] of Object.entries(data.legacyGrades)) {
  assert(g.prizes.every(p => p.type !== 'flavor' || p.flavorId || (Array.isArray(p.flavors) && p.flavors.length > 0)), `${id}: 旧箱に付与できない flavor 景品がある`);
}
// C1 の確定内容: 旧箱の詰め合わせはぶどう+ローズ各50gを保つ。v7の本店はA賞を機材に置き換えた。
const legacySet = data.legacyGrades.g1000.prizes.find(p => p.name === '人気フレーバー詰め合わせ');
assert.deepEqual(legacySet.flavors, [{ id: 'grape', grams: 50 }, { id: 'rose', grams: 50 }]);
assert(data.grades.g1000.prizes.filter(p => p.rank === 'A').every(p => p.type === 'equip'));
