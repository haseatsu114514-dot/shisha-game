// Production logo/DOM helpers with native error events; layout is checked in store_logo_layout.mjs.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

class Element {
  constructor(tag) {
    this.tagName = tag.toUpperCase(); this.children = []; this.dataset = {}; this.attrs = {}; this.handlers = {};
    const classes = new Set();
    this.classList = { add: name => classes.add(name), contains: name => classes.has(name) };
    this.style = { setProperty(key, value) { this[key] = value; } };
  }
  append(...nodes) { this.children.push(...nodes); }
  replaceChildren(...nodes) { this.children = nodes; }
  setAttribute(key, value) { this.attrs[key] = value; }
  addEventListener(type, handler) { this.handlers[type] = handler; }
  dispatchEvent(event) { this.handlers[event.type]?.(event); }
  set textContent(value) { this.text = value; this.children = []; }
  get textContent() { return (this.text || '') + this.children.map(node => node.textContent).join(''); }
}
const context = vm.createContext({ Node: Element, URL, Event,
  document: { createElement: tag => new Element(tag), createTextNode: text => Object.assign(new Element('#text'), { textContent: text }) },
});
const moduleFor = path => new vm.SourceTextModule(fs.readFileSync(new URL(path, import.meta.url), 'utf8'), {
  context, initializeImportMeta(meta) { meta.url = new URL(path, import.meta.url).href; },
});
const util = moduleFor('../js/core/util.js');
await util.link(() => { throw new Error('Unexpected util dependency'); });
await util.evaluate();
const travel = moduleFor('../js/core/travel-budget.js');
await travel.link(() => { throw new Error('Unexpected travel-budget dependency'); });
const city = moduleFor('../js/core/city-locations.js');
await city.link(specifier => { assert.equal(specifier, './travel-budget.js'); return travel; });
const logos = moduleFor('../js/core/store-logos.js');
await logos.link(specifier => {
  if (specifier === './city-locations.js') return city;
  assert.equal(specifier, './util.js');
  return util;
});
await logos.evaluate();
const { storeLogo, STORE_LOGOS } = logos.namespace;

assert.equal(STORE_LOGOS.ch2_sento.name, city.namespace.CH2_SENTO_NAME);
for (const [id, width, height] of [['c_station', 82, 46], ['ch2_c_station', 68, 42], ['ch2_sento', 68, 42], ['ch3_volk', 82, 46]]) {
  const node = storeLogo(id, { width, height }), image = node.children[0], logo = STORE_LOGOS[id];
  const scale = Math.min(width / logo.frame[2], height / logo.frame[3]);
  assert.equal(node.style.width, `${logo.frame[2] * scale}px`, `${id}: normal image keeps its aspect ratio`);
  assert.equal(node.style.height, `${logo.frame[3] * scale}px`);
  assert.equal(image.tagName, 'IMG');
  assert.equal(image.attrs.src, logos.namespace.storeLogoUrl(id));
  assert.equal(image.attrs.alt, '');
  assert.equal(node.textContent, '', 'Pending/loaded logos do not render a duplicate name');
  assert.equal(node.classList.contains('missing'), false);
  const accessibleName = node.attrs['aria-label'];
  image.dispatchEvent(new Event('error'));
  assert.equal(node.classList.contains('missing'), true);
  assert.equal(node.children.length, 1);
  assert.equal(node.children[0].tagName, 'SPAN');
  assert.equal(node.textContent, logo.name, `${id}: the full adopted name survives image failure`);
  assert.equal(node.attrs['aria-label'], accessibleName, 'Fallback preserves the accessible name');
  assert.equal(node.style.width, `${width}px`, `${id}: text uses the available frame, not the narrow image crop`);
  assert.equal(node.style.height, `${height}px`);
  console.log(`PASS store-logo fallback: ${id}, full text in ${width}x${height} frame`);
}
assert.equal(storeLogo('unknown'), null);
// 章ごとに id を分けた地図の行き先（東京・ドバイ）は、元の店の採用ロゴをそのまま使う（2026-11-02 MAP02）。
const { hasStoreLogo, storeLogoUrl, storeLogoPinUrl } = logos.namespace;
for (const [id, file] of [['naru', 'kemuriya'], ['choizap', 'sakutto-gym']]) {
  const url = new URL(storeLogoUrl(id));
  assert(url.pathname.endsWith(`/assets/ui/store_logos/${file}.webp`), `${id}: display uses the single approved logo`);
  assert.deepEqual([...STORE_LOGOS[id].frame], [0, 0, ...STORE_LOGOS[id].sheet], `${id}: the full asset is one logo`);
}
assert(logos.namespace.allStoreLogoUrls().every(url => !/\/(?:kemurikusa|choizap)\.webp$/.test(url)), 'Preload excludes the former names’ candidate sheets');
for (const [spot, store] of [['ch3_tokyo_mukai', 'ch3_mukai'], ['ch3_tokyo_enmaku', 'ch3_enmaku'], ['ch3_tokyo_steve', 'ch3_steve'],
  ['ch3_tokyo_volk', 'ch3_volk'], ['ch3_tokyo_club', 'ch3_club'], ['ch3_tokyo_shop', 'shop'], ['ch5_tokyo_mukai', 'ch3_mukai'],
  ['ch5_tokyo_steve', 'ch3_steve'], ['ch5_tokyo_volk', 'ch3_volk'], ['ch5_tokyo_shop', 'shop'], ['ch5_tokyo_club', 'ch3_club'], ['ch4_dubai_festa', 'ch4_festa'],
  ['ch4_dubai_shop', 'shop'], ['ch5_dubai_shop', 'shop'],
  ['ch4_center_cafe', 'ch4_dubai_cafe'], ['ch4_alley_cafe', 'ch4_dubai_alley'], ['ch5_dubai_alley', 'ch4_dubai_alley'],
  ['ch4_dubai_tour_desk', 'ch4_dubai_oasis'], ['ch5_dubai_noor_desk', 'ch4_dubai_oasis'],
  ['ch3_tokyo_gym', 'choizap'], ['ch5_tokyo_gym', 'choizap'],
  ['ch3_tokyo_kumogama', 'kumogama'], ['ch5_tokyo_kumogama', 'kumogama']]) {
  assert.ok(hasStoreLogo(spot), spot);
  assert.equal(Object.hasOwn(STORE_LOGOS, spot), false, `${spot}: an alias, not a second logo entry`);
  assert.equal(storeLogoUrl(spot), storeLogoUrl(store));
  const node = storeLogo(spot, { width: 82, height: 46 });
  assert.equal(node.attrs['aria-label'], `${STORE_LOGOS[store].name}のロゴ`);
  assert.equal(node.dataset.storeLogo, spot);
}
// 盾のままだった3店のロゴ（2026-11-07 採用。SLG01〜SLG03）: SHISHARK・ドバイのカフェ・ランタン・路地裏のカフェ。
for (const [id, file] of [['shishark', 'shishark'], ['ch4_dubai_cafe', 'ch4-dubai-center-cafe'], ['ch4_dubai_alley', 'ch4-dubai-alley-cafe']]) {
  assert.ok(hasStoreLogo(id), id);
  assert.match(storeLogoUrl(id), new RegExp(`${file}\\.webp`), `${id} は ${file}.webp`);
  assert.equal(storeLogo(id).classList.contains('on-dark'), false, `${id} は明るい札のまま`);
}
// 配送便の行き来（FIN13）は Dr.fookah の店と見分けるため、店のロゴを付けない。
for (const id of ['ch3_tokyo_park', 'ch3_tokyo_room', 'ch4_dubai_souq', 'ch5_tokyo_attic', 'ch5_call', 'ch5_to_tokyo', 'ch5_tokyo_home']) assert.equal(hasStoreLogo(id), false, id);
// 白い文字のSEAMだけ暗い札に載せる。
assert.ok(storeLogo('ch3_tokyo_club').classList.contains('on-dark'));
assert.equal(storeLogo('ch3_mukai').classList.contains('on-dark'), false);
// 鉄の煙は第3・5章の地図と入店で読みやすい共通の絵を使う。
for (const id of ['ch3_tokyo_volk', 'ch5_tokyo_volk']) {
  const mapArt = storeLogo(id, { width: 74, height: 46, mapPin: true });
  assert.match(mapArt.children[0].attrs.src, /ch3-iron-smoke\.webp$/);
  assert.equal(mapArt.children[0].attrs.src, storeLogoPinUrl(id), '地図が開く前に読む絵と、看板に出る絵は同じ');
  assert.equal(mapArt.children[0].style.width, '100%');
  const image = mapArt.children[0];
  mapArt.fitMapLogo(62, 36);
  assert.equal(mapArt.children[0], image, '地図の拡縮で画像を作り直さない');
  const resized = storeLogo(id, { width: 62, height: 36, mapPin: true });
  assert.deepEqual([mapArt.style.width, mapArt.style.height], [resized.style.width, resized.style.height]);
  image.dispatchEvent(new Event('error'));
  assert.equal(mapArt.textContent, '鉄の煙');
  assert.deepEqual([mapArt.style.width, mapArt.style.height], ['62px', '36px']);
  mapArt.fitMapLogo(74, 46);
  assert.deepEqual([mapArt.style.width, mapArt.style.height], ['74px', '46px']);
  assert.equal(storeLogo(id).children[0].attrs.src, storeLogoUrl(id));
  assert.match(storeLogoUrl(id), /ch3-iron-smoke\.webp$/);
  assert.ok(storeLogo(id).classList.contains('on-light'), id);
}
console.log('PASS store-logo aliases: Tokyo and Dubai destinations reuse the adopted logos');

for (const [id, file] of [
  ['axe_bar', 'axe-bar-map-enamel.webp'],
  ['ch4_dubai_longlong', 'ch4-longlong.webp'],
]) {
  const arrival = storeLogo(id, { width: 360, height: 208 });
  const pin = storeLogo(id, { width: 82, height: 46, mapPin: true });
  assert.ok(storeLogoUrl(id).endsWith('/' + file), id);
  assert.equal(arrival.children[0].attrs.src, storeLogoUrl(id), id);
  assert.equal(pin.children[0].attrs.src, storeLogoPinUrl(id), id);
  assert.ok(storeLogoPinUrl(id).endsWith('/map/' + file), `${id}: 看板は同じ絵を小さくした物`);
}
// 看板の小さい絵（remake/tools/build_map_signs.py）も、元の絵の切り出し範囲と同じ寸法で置く。絵そのものは facility_icons.mjs で元絵と比べる。
for (const [id, logo] of Object.entries(STORE_LOGOS)) {
  const pin = storeLogo(id, { width: 108, height: 68, mapPin: true });
  assert.equal(pin.children[0].attrs.src, storeLogoPinUrl(id), id);
  if (logo.pinArt) continue;
  const [, , w, h] = logo.pinFrame || logo.frame, scale = Math.min(108 / w, 68 / h);
  assert.deepEqual([pin.style.width, pin.style.height], [`${w * scale}px`, `${h * scale}px`], id);
  assert.deepEqual([pin.children[0].style.width, pin.children[0].style.height], ['100%', '100%'], id);
}
assert.equal(storeLogo('ch4_dubai_longlong').attrs['aria-label'], '龍々水煙館のロゴ');
assert.equal(storeLogo('ch4_center_cafe').attrs['aria-label'], 'カフェ・ランタンのロゴ');

for (const [id, file] of [
  ['ch3_tokyo_mukai', 'mukai-sister-map.webp'],
  ['ch5_tokyo_mukai', 'mukai-sister-map.webp'],
  ['ch4_dubai_cafe', 'ch4-dubai-center-cafe-map.webp'],
]) {
  const pin = storeLogo(id, { mapPin: true });
  const url = pin.children[0].attrs.src;
  assert.ok(url.endsWith('/' + file), id);
  assert.ok(logos.namespace.allStoreLogoUrls().includes(url), id);
  assert.equal(storeLogo(id).children[0].attrs.src, storeLogoUrl(id), id);
  // pinArt はシート全体が表示対象で、読み込み失敗時は pinArt 側の店名へ落ちる。
  assert.equal(pin.children[0].style.width, '100%', id);
  assert.equal(pin.children[0].style.height, '100%', id);
  const pinName = pin.attrs['aria-label'].replace(/のロゴ$/, '');
  pin.children[0].dispatchEvent(new Event('error'));
  assert.equal(pin.classList.contains('missing'), true, id);
  assert.equal(pin.textContent, pinName, id);
}
