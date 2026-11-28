// #4447 ドット絵の試作（デバッグの切替）: 既定は現行、無い絵は現行のまま、配置は新版の数値を使う
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import * as dot from '../js/core/dot-art.js';
import * as data from '../js/core/data.js';

const root = new URL('../', import.meta.url);
let passed = 0;
function test(name, fn) { fn(); passed++; console.log(`PASS ${name}`); }
const manifest = { portraitVariants: { new: {
  tsumugi: { faces: ['normal', 'smile'], h: .72, b: .02, ax: .49, aspect: .75, topOverhang: .003 },
  hajime: { faces: ['normal'], h: .9, b: .05, ax: .5, aspect: .75 },
  dr_charcoal: { faces: ['normal'], h: .9, b: .05, ax: .5, aspect: .75 },
} } };
const resolved = (folder, face, extra = {}) => ({ folder, face, style: 'new', rel: `sprites/x/${folder}_${face}.png`, h: .5, b: 0, ax: .5, aspect: .7, topOverhang: 0, ...extra });

data.DB.manifest = { backgrounds: ['bg_street_day.png', 'bg_street_night.png', 'bg_title.png'], webp: [],
  portraits: { tsumugi: { faces: ['normal', 'smile'], h: .8, b: 0, ax: .5, aspect: .75 } },
  portraitVariants: { new: { tsumugi: manifest.portraitVariants.new.tsumugi } } };
data.DB.characters = { tsumugi: { spriteScale: .88, spriteScaleVariants: { new: .9 } } };

test('switches are off by default (current art)', () => {
  const state = readFileSync(new URL('js/core/state.js', root), 'utf8');
  assert.match(state, /dotPortraits: false,/);
  assert.match(state, /dotBackgrounds: false,/);
  assert.doesNotMatch(data.portraitInfo('tsumugi', 'normal', 'new').src, /\/dot\//);
  assert.doesNotMatch(data.sceneBg('bg_street_day.png', 'day').url, /\/dot\//);
});

test('portrait and background switches work independently through data.js', () => {
  data.setDotArtSource(() => ({ portraits: true, backgrounds: false }));
  const p = data.portraitInfo('tsumugi', 'smile', 'new');
  assert.equal(p.src, 'img/sprites/character_variants/dot/tsumugi/chr_tsumugi_normal.webp');
  assert.equal(p.scale, .9, 'dot uses the new-variant scale');
  assert.doesNotMatch(data.sceneBg('bg_street_day.png', 'day').url, /\/dot\//);
  data.setDotArtSource(() => ({ portraits: false, backgrounds: true }));
  assert.doesNotMatch(data.portraitInfo('tsumugi', 'smile', 'new').src, /\/dot\//);
  assert.equal(data.sceneBg('bg_street_day.png', 'day').url, 'img/backgrounds/dot/bg_street_day.webp');
  assert.equal(data.sceneBg('bg_street_day.png', 'night').url, 'img/backgrounds/dot/bg_street_night.webp');
  assert.doesNotMatch(data.sceneBg('bg_title.png', 'day').url, /\/dot\//, 'places without dot art keep current art');
  data.setDotArtSource(null);
  assert.doesNotMatch(data.sceneBg('bg_street_day.png', 'day').url, /\/dot\//);
});

test('dot portrait reuses new-variant placement and folds expressions into normal', () => {
  const p = dot.applyDotPortrait(manifest, resolved('tsumugi', 'smile'));
  assert.equal(p.dot, true);
  assert.equal(p.style, 'new');
  assert.equal(p.face, 'normal');
  assert.equal(p.rel, 'sprites/character_variants/dot/tsumugi/chr_tsumugi_normal.webp');
  for (const k of ['h', 'b', 'ax', 'aspect', 'topOverhang']) assert.equal(p[k], manifest.portraitVariants.new.tsumugi[k]);
});

test('classic-only placement (hajime) and art stems still resolve to the dot file', () => {
  const h = dot.applyDotPortrait(manifest, resolved('hajime', 'normal', { style: 'classic' }));
  assert.equal(h.style, 'new');
  assert.equal(h.h, .9);
  const d = dot.applyDotPortrait(manifest, resolved('dr_charcoal', 'normal'));
  assert.equal(d.rel, 'sprites/character_variants/dot/dr_kemuri/chr_dr_kemuri_normal.webp');
});

test('characters, costumes and missing metrics without dot art fall back to current art', () => {
  for (const r of [resolved('steve', 'normal'), resolved('tsumugi', 'swim_normal'), resolved('minto', 'ura_normal'), resolved('rio', 'normal')]) {
    assert.equal(dot.applyDotPortrait(manifest, r), r);
  }
  assert.equal(dot.applyDotPortrait(manifest, null), null);
});

test('dot backgrounds cover listed places only, overcast uses the clear dot art', () => {
  assert.equal(dot.dotBackgroundRel('bg_street_night.png'), 'backgrounds/dot/bg_street_night.webp');
  assert.equal(dot.dotBackgroundRel('bg_street_overcast_day.png'), 'backgrounds/dot/bg_street_day.webp');
  assert.equal(dot.dotBackgroundRel('bg_ramen_counter_night.png'), 'backgrounds/dot/bg_ramen_counter_night.webp');
  assert.equal(dot.dotBackgroundRel('bg_steve_shop.png'), 'backgrounds/dot/bg_steve_shop.webp');
  assert.equal(dot.dotBackgroundRel('bg_axe_lane.png'), null); // ミニゲームの当たり位置が絵に紐づく間は現行のまま
  assert.equal(dot.dotBackgroundRel('bg_dubai_street_night.png'), 'backgrounds/dot/bg_dubai_street_night.webp');
  assert.equal(dot.dotBackgroundRel('bg_shishark.png'), 'backgrounds/dot/bg_shishark.webp');
  assert.equal(dot.dotBackgroundRel('bg_title.png'), null);
  assert.equal(dot.dotBackgroundRel(null), null);
});

test('every listed dot asset exists', () => {
  for (const name of dot.DOT_BACKGROUNDS) {
    assert.ok(existsSync(new URL(`img/backgrounds/dot/${name.replace(/\.png$/, '.webp')}`, root)), name);
  }
  const all = { portraitVariants: { new: Object.fromEntries(Object.keys(dot.DOT_PORTRAITS).map(id => [id, { faces: ['normal'], h: 1 }])) } };
  for (const [id, faces] of Object.entries(dot.DOT_PORTRAITS)) for (const face of faces) {
    const p = dot.applyDotPortrait(all, resolved(id, face));
    assert.ok(existsSync(new URL(`img/${p.rel}`, root)), p.rel);
  }
});

console.log(`${passed} dot-art tests passed`);
