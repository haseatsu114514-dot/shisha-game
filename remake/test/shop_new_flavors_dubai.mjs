// 新フレーバー7種の発売章・各店の品揃えと、第4章 Dr.fookah ドバイ店の行き先（NF01〜NF03）。
// node --experimental-vm-modules remake/test/shop_new_flavors_dubai.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
globalThis.document = { addEventListener() {}, querySelector() { return null; } };
globalThis.window = {};
const storage = new Map();
globalThis.localStorage = { getItem: k => storage.get(k) ?? null, setItem: (k, v) => storage.set(k, v), removeItem: k => storage.delete(k) };
const core = await import('../js/core/state.js');
const { DB } = await import('../js/core/data.js');
const flavors = JSON.parse(fs.readFileSync(new URL('../../data/flavors.json', import.meta.url))).flavors;
DB.flavorById = Object.fromEntries(flavors.map(f => [f.id, f]));
DB.recipes = [];
const { SHOP_FLAVORS, DUBAI_FLAVORS, releasedFlavor, homeShopFlavors } = await import('../js/daily/shop.js');
const { WIDEHANGA_FLAVORS, TOKYO_FLAVORS, DUBAI_LOCAL_FLAVORS, DUBAI_SHOP_NAME } = await import('../js/daily/shop-catalogs.js');
const { isTournamentFlavorLegal } = await import('../js/craft/steps.js');

// 初回の買い出しが遅れても初日の棚。通常の棚には7日目からONE PANが1種だけ並ぶ。
const local = day => homeShopFlavors({ chapter: 1, day });
assert.deepEqual(homeShopFlavors({ chapter: 1, day: 7 }, true), local(1));
assert.equal(local(1).length, 25);
assert.deepEqual(local(2), [...local(1), 'oolong', 'yogurt']);
assert.deepEqual(local(3), local(2));
assert.deepEqual(local(4), [...local(3), 'yuzu', 'butter']);
assert.deepEqual(local(6), local(4));
assert.deepEqual(local(7), [...local(6), 'midsummer']);
assert.deepEqual(local(7).filter(id => DB.flavorById[id].maker === 'onepan'), ['midsummer']);
assert.deepEqual(homeShopFlavors({ chapter: 2, day: 1 }), local(7));
const finalHome = homeShopFlavors({ chapter: 5, day: 1 });
assert.deepEqual(finalHome, [...local(7), 'pineapple', 'raspberry', 'melon', 'watermelon',
  'kiwi', 'blue_haven', 'dulce', 'pancake', 'lemon_cake', 'tiramisu',
  'popcorn', 'basil', 'chili_sauce', 'matcha', 'cucumber', 'cactus']);
assert.deepEqual(homeShopFlavors({ chapter: 4, day: 1 }), local(7));
for (const id of finalHome.filter(id => DB.flavorById[id].chapter_min === 5)) {
  assert(!DUBAI_FLAVORS.includes(id) && !isTournamentFlavorLegal(id, 4), id);
}
const { flavorAttribute } = await import('../js/daily/shop-display.js');
const bought = new Set();
const totals = [[11, 6, 7, 6], [17, 12, 12, 12], [21, 16, 16, 17], [24, 21, 19, 20], [26, 25, 22, 23]];
for (const [i, shelf] of [local(7), WIDEHANGA_FLAVORS, TOKYO_FLAVORS, DUBAI_FLAVORS, finalHome].entries()) {
  const fresh = shelf.filter(id => !bought.has(id) && releasedFlavor(id, i + 1));
  assert.equal(fresh.length, [30, 23, 17, 14, 12][i]);
  assert.equal(new Set(fresh.map(id => flavorAttribute(DB.flavorById[id]))).size, 4);
  for (const id of fresh) bought.add(id);
  const attributes = [...bought].map(id => flavorAttribute(DB.flavorById[id]));
  assert.deepEqual(['fruit', 'sweet', 'fresh', 'deep'].map(key => attributes.filter(a => a === key).length), totals[i]);
}
assert.equal(bought.size, 96);
assert(!bought.has('hazelnut'));

// 発売章: みんとの新作の材料は第1章、柚ヶ谷の新入荷は第2章、東京の新入荷は第3章。
const RELEASE = { grapefruit: 1, honey: 1, milk: 2, cherry: 2, passion_fruit: 2, lime: 3, biscuit: 3 };
for (const [id, chapter] of Object.entries(RELEASE)) {
  const f = DB.flavorById[id];
  assert(f, `${id} がデータにある`);
  assert.equal(f.chapter_min, chapter, `${id} の発売章`);
  assert.equal(f.leaf, 'blond', `${id} はブロンドリーフ`);
  assert(!f.sample && !f.not_for_sale && f.competition_legal !== false, `${id} は通常の商品`);
  if (chapter > 1) assert.equal(releasedFlavor(id, chapter - 1), false, `${id} は発売前の章では並ばない`);
  assert.equal(releasedFlavor(id, chapter), true, `${id} は発売章から並ぶ`);
  assert.equal(isTournamentFlavorLegal(id, chapter), true, `${id} は発売章の大会で使える`);
}
assert(SHOP_FLAVORS.includes('grapefruit') && SHOP_FLAVORS.includes('honey'), '地元店にグレープフルーツとハニー');
for (const id of ['milk', 'cherry', 'passion_fruit']) assert(WIDEHANGA_FLAVORS.includes(id), `柚ヶ谷店に ${id}`);
for (const id of ['lime', 'biscuit']) assert(TOKYO_FLAVORS.includes(id) && WIDEHANGA_FLAVORS.includes(id), `東京店と第5章の柚ヶ谷店に ${id}`);
// 既存の店頭品はどれも、その店を開く章で発売済み（絞り込みで今の品揃えが消えない）。
for (const [list, chapter] of [[SHOP_FLAVORS.filter(id => !(id in RELEASE)), 1], [WIDEHANGA_FLAVORS.filter(id => !(id in RELEASE)), 2], [TOKYO_FLAVORS.filter(id => !(id in RELEASE)), 3]]) {
  for (const id of list) assert(releasedFlavor(id, chapter), `${id} は第${chapter}章の店頭に残る`);
}

// ドバイ店: 現地で初めて買える葉と、日本の各店で扱ってきた葉を全部、重複なしで。第4章では全品が発売済み。
assert.equal(DUBAI_SHOP_NAME, 'Dr.fookah ドバイ店');
const japanShops = new Set([...SHOP_FLAVORS, ...WIDEHANGA_FLAVORS, ...TOKYO_FLAVORS]);
for (const id of DUBAI_LOCAL_FLAVORS) {
  assert(!japanShops.has(id), `${id} はドバイ到着前の国内店に並ばない`);
  assert.equal(releasedFlavor(id, 3), false, `${id} は第3章まで買えない`);
}
const everyShop = new Set([...DUBAI_LOCAL_FLAVORS, ...japanShops]);
assert(SHOP_FLAVORS.includes('strawberry') && WIDEHANGA_FLAVORS.includes('strawberry'), '市販のAH苺は地元と柚ヶ谷で買える');
for (const id of ['afsahr_strawberry', 'dobaj_double_apple', 'absal_double_apple', 'dobaj_mint', 'absal_mint']) {
  assert(!everyShop.has(id) && !DUBAI_FLAVORS.includes(id), `${id} はどの店にも並ばない`);
  assert.equal(releasedFlavor(id, 5), false, `${id} は終盤も店頭に出せない`);
}
const { generatedFlavorArt } = await import('../js/daily/shop-product-art.js');
assert(generatedFlavorArt('strawberry').url.endsWith('/strawberry.webp'), '市販のAH苺の箱は残す');
assert(generatedFlavorArt('afsahr_strawberry').url.endsWith('/afsahr_strawberry.webp'), '大会支給の苺の箱は残す');
assert.equal(DB.flavorById.afsahr_strawberry.not_for_sale, true);
assert.equal(isTournamentFlavorLegal('afsahr_strawberry', 2), true, '県大会では支給された苺を使える');
assert.equal(DUBAI_FLAVORS.length, everyShop.size, 'ドバイ店は重複なし');
for (const id of everyShop) assert(DUBAI_FLAVORS.includes(id), `ドバイ店に ${id}`);
for (const id of Object.keys(RELEASE)) assert(DUBAI_FLAVORS.includes(id), `ドバイ店に新フレーバー ${id}`);
for (const id of DUBAI_FLAVORS) assert(releasedFlavor(id, 4), `${id} は第4章で並ぶ`);
assert(!DUBAI_FLAVORS.some(id => DB.flavorById[id].leaf !== 'blond'), 'はじめはブロンドリーフのみ');

// NF04: 7種の箱絵は各メーカーの箱に合わせた512角WebP。文字の箱へ落ちない。
const { NEW_FLAVOR_ART } = await import('../js/daily/shop-art-new-flavors.js');
assert.deepEqual(Object.keys(NEW_FLAVOR_ART).sort(), Object.keys(RELEASE).sort(), 'NF04 箱絵は新7種ちょうど');
for (const [id, art] of Object.entries(NEW_FLAVOR_ART)) {
  assert.deepEqual(art.size, [512, 512], `${id} は512角`);
  assert(art.url.endsWith(`/img/shop/new-flavors/${id}.webp`), `${id} の配信先`);
  const file = new URL(`../img/shop/new-flavors/${id}.webp`, import.meta.url);
  assert(fs.existsSync(file), `${id}.webp がある`);
  const [x, y, w, h] = art.box;
  assert(x > 0 && y > 0 && x + w < 512 && y + h < 512 && w > 150 && h > 300, `${id} の表示範囲が箱を囲む`);
}

// シーシャくじは Dr.fookah の各店（地元・柚ヶ谷・東京・ドバイ）で引ける（2026-11-02 オーナー「ドクターフーカーくじを各地で」）。
const shopSource = fs.readFileSync(new URL('../js/daily/shop.js', import.meta.url), 'utf8');
assert.doesNotMatch(shopSource, /kuji:\s*false/, 'どの店でもくじのタブを消さない');
assert.match(shopSource, /kuji = true/, 'くじのタブは既定で出る');

console.log('PASS new flavors release chapters, shop catalogs and Dubai shop catalog and NF04 cartons, and the lottery at every Dr.fookah (map destination: ch4_progress.mjs)');
