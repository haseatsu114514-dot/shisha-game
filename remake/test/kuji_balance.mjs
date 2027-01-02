// Retail-equivalent expectation uses actual granted grams, not decorative/no-op prizes.
// 店で売る機材は店頭価格、非売品は景品の中古評価（sell）で数える。
// 釣り合いの決まり（KJ18・2026-11-11）: (1) お金は増えない（買い切って全部売っても箱の総額の8割まで）
// (2) C賞の葉・小分けの炭・スキン重複時の炭は1回の値段の7割以下 (3) 定価換算は箱の総額以上（重複なしの換算）。
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { rotateB, isTip, fillTips } from '../js/daily/kuji-luck.js';
import { COAL_BOX_PIECES, KUJI_TICKET_YEN } from '../js/core/rules.js';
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
// A賞の炭は箱の数（boxes）、C賞とスキンの重複補償は個数で店頭価格に換算する。
const isCoal = id => equipment[id]?.type === 'charcoal';
const coalValue = (id, pieces) => equipment[id].buy_price * pieces / COAL_BOX_PIECES[id];
// 店の棚（daily/shop.js の SHOP_FLAVORS・daily/shop-catalogs.js の各店の葉）。ドバイ店は現地の葉と、日本の各店の葉を全部。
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
SHELVES.dubai = [...new Set([...listOf('../js/daily/shop-catalogs.js', 'DUBAI_LOCAL_FLAVORS'), ...SHELVES.home, ...SHELVES.widehanga, ...listOf('../js/daily/shop-catalogs.js', 'TOKYO_FLAVORS')])];
const shelfOf = (shop, chapter) => new Set((SHELVES[shop] || []).filter(id => (flavors[id]?.chapter_min || 1) <= chapter));
const leafGrams = p => p.flavorId ? (p.grams ?? 50) : p.flavors ? p.flavors.reduce((n, leaf) => n + leaf.grams, 0) : 0;
const itemValue = p => p.type === 'skin' ? 0
  : p.type === 'coal' ? coalValue(p.coalId, p.pieces)
  : p.flavorId ? leafValue(p.flavorId, p.grams ?? 50)
  : p.flavors ? p.flavors.reduce((n, leaf) => n + leafValue(leaf.id, leaf.grams), 0)
  : p.equipId ? gearValue(p) * (isCoal(p.equipId) ? p.boxes ?? 1 : 1) : p.sell;
const valueOf = p => itemValue(p) + (p.bonusTickets ?? 0) * KUJI_TICKET_YEN;
// 売って作れるお金: 小物の売値と、売れる機材の中古買い取り額。
const resaleOf = p => p.type === 'goods' ? p.sell
  : p.equipId && !equipment[p.equipId].unsellable ? equipment[p.equipId].sell_price : 0;
// 戻るお金の多い方: 売る、または持っている物が当たったときの補償（売れない台は景品評価の半額。くじ限定の台はくじ券でお金は0）。
// kuji.js の grant() と同じ数え方。
const cashBackOf = p => {
  // ラストワンのスキンは、取得済みなら代替金（sell と同額）が戻る（kuji.js の grantLastOne と同じ数え方）。
  if (p.type === 'skin') return p.sell || 0;
  if (!p.equipId) return resaleOf(p);
  const e = equipment[p.equipId];
  // 炭は何度当たっても箱が在庫に加わり、お金にはならない（売れない）
  if (e.kuji_only || isCoal(p.equipId)) return 0;
  return !e.unsellable && e.sell_price > 0 ? e.sell_price : Math.round((p.sell || 0) * 0.5);
};
// v8で葉を減らし、v9は第5章限定台の価格と券、v10は単品の葉の種類と配分を調整。比較元のv7もLASTを含めない。
// v13でC賞の葉をスキンに交換。v14でセットだけをA賞に移し、元のA賞機材はそのまま。
// v15で重なる単品の玉のうち各店2玉を小分けの炭に変更（限定台を除く）。
// v16で各店のA賞セットを4組にそろえ、本店・東京で機材を1玉追加。ドバイは紅炎から氷晶へ。
// v18でC賞の葉を各店4玉（限定台は3玉）減らし、B賞にキャラのマウスピースを入れた（tips。b はB賞の葉の口数）。
// v12の総額から交換した分の葉（50gで1,700円）を引き、炭と機材の差額を足す。スキン・セットの換算額は0円。
// B賞の一巡まで各箱とも同額。外観・ラムネ・育成特典は定価に含めず、重複時の炭は別に検査する。
const SETS = 4;
const SETS_WITH_TIP = { g1000: 2, g3000: 2, g5000: 2, g10000: 3, g20000: 4 };
const EXPECTED = {
  g1000: { cKinds: 12, box: 40, a: 6, b: 5, tips: 4, v7: 31190, oldGrams: 490, v12Grams: 245, bundle: 0, addedGear: 1, gearDelta: 1000,
    cGrams: 5, singles: 4, coal: { flat_charcoal: 3, cube_charcoal: 2 }, dupeCoal: 3, rotations: 8, v12: 24830, cash: 9750, price: 500, was: 1000 },
  // g3000 は紅炎アマバーストと入れ替えでプレミアハガル（旧ラストワン）がA賞へ降格。換金上限は不変。
  g3000: { cKinds: 9, box: 40, a: 7, b: 3, tips: 4, v7: 111600, oldGrams: 880, v12Grams: 425, bundle: 135,
    cGrams: 10, singles: 4, coal: { flat_charcoal: 6, cube_charcoal: 4 }, dupeCoal: 6, rotations: 5, v12: 81250, cash: 31800, price: 1000, was: 3000 },
  g5000: { cKinds: 12, box: 40, a: 9, b: 3, tips: 4, v7: 279650, oldGrams: 1950, v12Grams: 920, bundle: 360, addedGear: 1, gearDelta: 4000,
    cGrams: 20, singles: 4, coal: { flat_charcoal: 12, cube_charcoal: 8 }, dupeCoal: 12, rotations: 5, v12: 259280, cash: 95200, price: 3000, was: 5000 },
  // g10000 は黒曜ストレートと入れ替えで砂金ファンネル（旧ラストワン）がA賞へ降格。
  g10000: { cKinds: 12, box: 45, a: 6, b: 6, tips: 4, v7: 568800, oldGrams: 4020, v12Grams: 1920, bundle: 960, gearDelta: -3000,
    cGrams: 30, singles: 5, coal: { flat_charcoal: 18, cube_charcoal: 12 }, dupeCoal: 18, rotations: 3, v12: 461280, cash: 178800, price: 5000, was: 10000 },
  // 限定台は非売品なので、元の特注台の中古評価150,000円で数える。
  g20000: { cKinds: 7, spareKinds: 3, box: 30, s: 3, a: 10, b: 3, tips: 3, v7: 896000, oldGrams: 3200, v12Grams: 1600, bundle: 900,
    cGrams: 50, singles: 0, coal: {}, dupeCoal: 36, rotations: 5, v12: 882400, cash: 106400, price: 20000, was: 20000 },
};
for (const id of ['flat_charcoal', 'cube_charcoal']) assert(equipment[id].unsellable && equipment[id].buy_price > 0);
assert.deepEqual(Object.keys(data.grades), Object.keys(EXPECTED), '本店の箱から、新しい街ほど上位のくじを値段の順に並べる（旧500円の箱は廃止・KJ11）');
for (const [id, grade] of Object.entries(data.grades)) {
  const want = EXPECTED[id];
  const groups = new Set();
  for (let rotation = 0; rotation < want.rotations; rotation++) {
    const box = rotateB(grade, rotation);
    assert.deepEqual(box.aSkins, grade.aSkins, `${id}: 補充で旧箱の限定色と順番は変わらない`);
    assert.deepEqual(box.prizes.filter(p => p.type === 'skin'), grade.prizes.filter(p => p.type === 'skin'), `${id}: B賞の葉の補充でスキンの景品は動かない`);
    groups.add(box.prizes.filter(p => p.rank === 'B').map(p => p.name).sort().join('/'));
    checkBox(id, box, want, rotation);
    // マウスピースを全部持っている人の箱。減らした葉がC賞に戻り、同じ釣り合いの決まりに収まる。
    checkBox(id, fillTips(box, []), { ...want, tips: 0, cKinds: want.cKinds + (want.spareKinds ?? 0) }, rotation);
  }
  assert.equal(groups.size, want.rotations, `${id}: B賞の顔ぶれは一巡するまで毎回違う`);
  assert.deepEqual(rotateB(grade, groups.size).prizes, grade.prizes, `${id}: 一巡後の景品`);
}

function checkBox(id, g, want, rotation) {
  assert.equal(g.boxSize, want.box, `${id}: 箱の枚数`);
  assert.equal(g.prizes.reduce((n, p) => n + p.count, 0), g.boxSize);
  for (const [rank, count] of Object.entries({ S: want.s ?? 1, A: want.a + SETS, B: want.b + want.tips })) {
    assert.equal(g.prizes.filter(p => p.rank === rank).reduce((n, p) => n + p.count, 0), count, `${id}: ${rank}賞の口数`);
  }
  assert.equal(g.lastOne.secret, true);
  assert.equal(g.price, want.price, `${id}: 1回の値段`);
  assert.equal(g.priceWas, want.was, `${id}: 値下げ前の1回の値段（引き途中の旧箱に使う）`);
  const cost = g.price * g.boxSize;
  const coal = g.prizes.filter(p => p.type === 'coal');
  assert.equal(coal.length, Object.keys(want.coal).length, `${id}: 小分けの炭は各1口`);
  assert.deepEqual(Object.fromEntries(coal.map(p => [p.coalId, p.pieces])), want.coal, `${id}: C賞の炭の個数`);
  const displaced = want.cGrams * (SETS + want.singles + want.tips + Object.keys(want.coal).length + (want.addedGear ?? 0));
  const base = want.v12 - displaced * 34 + (want.gearDelta ?? 0);
  const expectedTotal = Object.entries(want.coal).reduce((n, [key, pieces]) => n + coalValue(key, pieces), base);
  const total = g.prizes.reduce((n, p) => n + valueOf(p) * p.count, 0);
  assert.equal(total, expectedTotal, `${id}: 定価換算`);
  // ラストワン賞を除いた箱の平均。額面と、重複・売却で戻る現金は分けて検査する。
  assert(total < want.v7, `${id}: 1回あたりの定価換算がv7より下がる`);
  const bonus = g.prizes.reduce((n, p) => n + (p.bonusTickets ?? 0) * p.count, 0);
  assert.equal(bonus, g.limited ? 160 : 0, `${id}: 付属する券の合計`);
  for (const p of g.prizes) {
    const eligible = g.limited && p.type !== 'skin' && ['A','B'].includes(p.rank) && itemValue(p) < g.price;
    assert.equal(p.bonusTickets ?? 0, eligible ? (isCoal(p.equipId) ? 30 : 20) : 0, `${id}: ${p.name}の付属券`);
  }
  if (g.limited) {
    assert.equal(total - bonus * KUJI_TICKET_YEN, expectedTotal - 80000, '限定の券160枚を除いた現物の価値');
    assert.equal(cost, 600000, '第4章の賞金だけで箱の半分を引ける');
    assert(total / cost < 1.5, '限定台の券込み定価換算は箱の価格の150%未満');
  }
  const grams = g.prizes.reduce((n, p) => n + leafGrams(p) * p.count, 0);
  assert.equal(grams, want.v12Grams - displaced, `${id}: 箱全体の葉の量`);
  assert(grams <= want.oldGrams / 2, `${id}: 葉はv7の半分以下`);
  const singles = g.prizes.filter(p => p.flavorId);
  for (const [rank, kinds] of Object.entries({ B: id === 'g1000' ? 5 : 0, C: want.cKinds })) {
    const leaves = singles.filter(p => p.rank === rank);
    assert.equal(leaves.length, kinds, `${id}: ${rank}賞の単品の種類数`);
    assert.equal(new Set(leaves.map(p => p.flavorId)).size, kinds, `${id}: ${rank}賞の同じ味は1枠にまとめる`);
    const counts = leaves.map(p => p.count);
    assert(counts.every(n => Number.isInteger(n) && n > 0));
    if (kinds) assert(Math.max(...counts) - Math.min(...counts) <= 1, `${id}: ${rank}賞の味ごとの玉数の差は1玉以内`);
  }
  const byFlavor = new Map();
  for (const p of singles) {
    byFlavor.set(p.flavorId, (byFlavor.get(p.flavorId) || 0) + p.count);
    assert(p.name.startsWith(flavors[p.flavorId].short_name + '（'), p.name);
    assert(p.name.includes(`${p.grams}g`) && p.desc.includes(`${p.grams}g`), p.name);
  }
  if (id === 'g1000') {
    if (rotation === 0) assert.equal(byFlavor.get('mint'), 3);
    assert(Math.max(...byFlavor.values()) <= 3, '本店はBとCを合わせても1種類につき3玉まで');
  }
  const bundles = g.prizes.filter(p => p.flavors);
  assert.equal(bundles.reduce((n, p) => n + p.count, 0), want.bundle ? want.b : 0, `${id}: 詰め合わせの口数`);
  assert.equal(bundles.reduce((n, p) => n + leafGrams(p) * p.count, 0), want.bundle, `${id}: 詰め合わせの総量`);
  for (const p of bundles) {
    const amount = p.flavors[0].grams;
    assert(p.flavors.every(f => f.grams === amount) && p.name.includes(`各${amount}g`) && p.desc.includes(`各${amount}g`), p.name);
  }
  // (3) 機材を持っていないときの定価換算は箱の総額以上。
  assert(total >= cost, `${id}: 定価換算 ${total} < 箱の総額 ${cost}`);
  assert(g.prizes.every(p => p.type !== 'consumable' && (p.type !== 'flavor' || p.flavorId || p.flavors)), 'No no-op filler awards');
  // (1) お金は増えない: 箱を買い切って、売れる物を全部売り、持っている物が当たったときのお金も受け取っても、箱の総額の8割まで。
  const cash = [...g.prizes, g.lastOne].reduce((n, p) => n + cashBackOf(p) * p.count, 0);
  // 現金補償と付属券に加え、限定台の重複券まで全て使っても換金だけでは引き続けられない。
  const duplicateTicketsValue = g.limited ? want.s * g.price : 0;
  assert(cash + bonus * KUJI_TICKET_YEN + duplicateTicketsValue <= cost * 0.8, `${id}: 券の額面を加えても8割以下`);
  assert.equal(cash, want.cash, `${id}: 重複時の補償とラストワン賞も含めた換金上限`);
  assert(cash <= cost * 0.8, `${id}: 戻るお金 ${cash} / 箱の総額 ${cost}`);
  assert(g.prizes.reduce((n, p) => n + resaleOf(p) * p.count, 0) < cost, 'Reselling does not create a profitable draw loop');
  // 1枚ずつ見ても、S賞以外で払った値段より高く売れる景品が箱の1割を超えない（ハズレを引き続けてお金が増えない）。
  const overpaid = g.prizes.filter(p => p.rank !== 'S' && cashBackOf(p) > g.price).reduce((n, p) => n + p.count, 0);
  assert(overpaid <= g.boxSize * 0.1, `${id}: 1回の値段より高く売れる景品は ${overpaid} / ${g.boxSize} 枚`);
  // (2) KJC02。定価のある上位賞は1回分を超える。スキンは金額と分け、A賞のセット・B賞のキャラのマウスピース・C賞の単品を検査する。
  const skins = g.prizes.filter(p => p.type === 'skin');
  const balls = list => list.reduce((n, p) => n + p.count, 0);
  assert.equal(balls(g.prizes.filter(p => p.rank === 'A' && p.equipId)), want.a, `${id}: A賞の機材の口数`);
  assert.equal(balls(skins.filter(p => p.rank === 'A')), SETS, `${id}: A賞のセットの口数`);
  assert.equal(balls(skins.filter(p => p.rank === 'A' && p.mouthpieceId)), SETS_WITH_TIP[id], `${id}: マウスピース付きの3点セットの口数`);
  assert.equal(balls(skins.filter(p => p.rank === 'B')), want.tips, `${id}: B賞のキャラのマウスピースの口数`);
  assert.equal(balls(skins.filter(p => p.rank === 'C')), want.singles, `${id}: C賞の単品の口数`);
  for (const p of g.prizes) {
    if (p.type === 'skin') {
      assert(p.skinId && (p.rank === 'A' || (['B', 'C'].includes(p.rank) && p.mouthpieceId === undefined)), p.name);
      assert.equal(valueOf(p), 0, p.name);
      assert.equal(p.bonusTickets, undefined, `${id}: スキンには追加券を付けない`);
      assert.equal(p.dupeCoal, want.dupeCoal * (p.rank === 'A' ? 2 : 1), `${id}: 重複時のフラット炭の個数`);
      assert(coalValue('flat_charcoal', p.dupeCoal) <= g.price * 0.7, `${id}: 代替の炭は1回の値段の7割以下`);
    } else if (p.type === 'coal') {
      assert.deepEqual([p.rank, p.count, p.sell], ['C', 1, 0], p.name);
      assert(valueOf(p) > 0 && valueOf(p) <= g.price * 0.7, `${id}: C賞の炭は1回の値段の7割以下`);
    } else if (p.rank === 'C') {
      assert(p.type === 'flavor' && p.flavorId && p.grams === want.cGrams, p.name);
      assert(valueOf(p) <= g.price * 0.7, `${id}: C賞の葉は1回の値段の7割以下`);
    } else {
      assert(valueOf(p) > g.price, `${id}: ${p.rank}賞「${p.name}」（${valueOf(p)}円）は1回の値段 ${g.price}円より上`);
    }
  }
  const maxCoal = skins.reduce((sum, p) => sum + p.dupeCoal * p.count, 0);
  assert.equal(maxCoal, want.dupeCoal * (want.singles + want.tips + SETS * 2), `${id}: 全スキン重複時の炭の個数`);
  assert(total + coalValue('flat_charcoal', maxCoal) <= want.v12, `${id}: 代替の炭を含む上限`);
  // KJC01: 葉は、そのくじを置く店の棚にある葉だけ（くじが出る最初の章から並んでいる葉）。店に無い葉がくじで手に入ると、店で買わなくてよくなる
  const shelf = shelfOf(g.shop, g.chapterMin ?? 1);
  for (const leaf of g.prizes.flatMap(p => p.flavorId ? [p.flavorId] : (p.flavors || []).map(f => f.id))) {
    assert(shelf.has(leaf), `${id}: ${leaf} は ${g.shop} の店の棚に無い（第${g.chapterMin ?? 1}章）`);
  }
  // 箱の大きさ: S賞が出るまでの枚数をそろえる（30〜45枚。値下げ前に枚数を増やした 60・55・70枚の箱はやめた）。
  assert(g.boxSize >= 30 && g.boxSize <= 45, `${id}: 箱は30〜45枚（${g.boxSize}）`);
  if (!rotation) console.log(`[kuji balance] ${id}${want.tips ? '' : '（柄を全部所持）'}: ¥${g.price} x ${g.boxSize}, S=${want.s ?? 1}/${g.boxSize}, leaves=${grams}g, skins=${balls(skins)}, max dupe coal=${maxCoal}, average=¥${(total / g.boxSize).toFixed(2)}, value=${total.toFixed(2)} (${(total / cost * 100).toFixed(2)}%), cash back=${cash} (${(cash / cost * 100).toFixed(1)}%)`);
}
// GCH28: B賞・C賞で葉が当たるときは、高いくじほど1玉の量が増える。
const byPrice = Object.values(data.grades).sort((a, b) => a.price - b.price);
for (const rank of ['B', 'C']) {
  const grams = byPrice.map(g => Math.min(...g.prizes.filter(p => p.rank === rank && p.type === 'flavor').map(leafGrams)));
  assert(grams.every(n => Number.isFinite(n) && n > 0), `${rank}賞に葉がある`);
  assert(grams.every((n, i) => i === 0 || n > grams[i - 1]), `${rank}賞の葉は高いくじほど多い: ${grams.join(' < ')}`);
  console.log(`[kuji balance] GCH28 ${rank}賞の葉（g）: ${grams.join(' < ')}`);
}
// v18（MPC03）: キャラのマウスピース19柄は、セットの付属ではなく、B賞の単独の景品。1柄5,000円相当は箱の釣り合いの目安で、
// 売れず、定価換算は0円のまま。口数の分だけC賞の葉を減らしてあり、持っている柄の分はその葉（spareLeaves）に戻る。専用ハガルは入れない。
{
  const { items, referenceValue } = data.characterMouthpieces;
  assert.equal(data.meta.version, 18);
  assert.equal(referenceValue, 5000, 'キャラ柄は1柄5,000円相当で数える');
  assert(!JSON.stringify(data.grades).includes('characterMouthpieceBonus'), 'A賞のセットには付けない');
  const placed = [], added = [];
  for (const [id, g] of Object.entries(data.grades)) {
    const tips = g.prizes.filter(isTip), spare = g.spareLeaves;
    placed.push(...tips.map(p => p.skinId));
    for (const p of tips) assert(items[p.skinId].debutChapter <= g.chapterMin, `${id}: ${p.name} は、くじが並ぶ章までに登場した人の柄`);
    assert.equal(spare.length, tips.length, `${id}: マウスピースの口数だけ葉を減らす`);
    assert(spare.every(p => p.rank === 'C' && p.flavorId && p.count === 1 && itemValue(p) < referenceValue), `${id}: 替わる葉は5,000円相当より安い`);
    for (let n = 0; n <= tips.length; n++) {
      const box = fillTips(g, tips.slice(0, n).map(({ skinId, name }) => ({ skinId, name })));
      const balls = list => list.reduce((sum, p) => sum + p.count, 0), leaf = p => p.rank === 'C' && p.flavorId;
      assert.equal(balls(box.prizes), g.boxSize, `${id}: 柄が${n}種でも箱の枚数は同じ`);
      assert.equal(balls(box.prizes.filter(leaf)), balls(g.prizes.filter(leaf)) + tips.length - n, `${id}: 入れる柄が足りない玉はC賞の葉`);
      assert.deepEqual(box.prizes.filter(isTip), tips.slice(0, n));
    }
    added.push(`${id} +¥${referenceValue * tips.length - spare.reduce((sum, p) => sum + itemValue(p), 0)}`);
    assert(!g.prizes.some(p => p.equipId?.startsWith('suyaki_') && p.equipId !== 'suyaki_hagal'),
      `${id}: 専用ハガルは景品に入れない（汎用ストレートハガルは既存景品）`);
  }
  assert.deepEqual(placed.sort(), Object.keys(items).sort(), '19柄がどこかの店のB賞に1口ずつ入る');
  assert.equal(placed.length, 19);
  for (const [skinId, item] of Object.entries(items)) {
    assert(skinId.startsWith('bond_') && item.characterId && item.debutChapter >= 1 && item.debutChapter <= 5, `${skinId}: マスター定義`);
  }
  console.log(`[kuji balance] character mouthpieces: 19 in B, box value at ¥${referenceValue} each: ${added.join(', ')}`);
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
assert(data.grades.g1000.prizes.filter(p => p.rank === 'A' && p.type !== 'skin').every(p => p.type === 'equip'));
