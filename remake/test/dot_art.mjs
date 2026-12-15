// 背景・立ち絵とも従来の絵が既定（#4810）。ドット絵への切替、立ち絵の配置と、ドット版が無い素材のフォールバックも検証する。
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import * as dot from '../js/core/dot-art.js';
import * as data from '../js/core/data.js';
import { CONFIG_KEY, loadConfig, saveConfig } from '../js/core/state.js';

const root = new URL('../', import.meta.url);
let passed = 0;
function test(name, fn) { fn(); passed++; console.log(`PASS ${name}`); }
const manifest = { portraitVariants: { new: {
  tsumugi: { faces: ['normal', 'smile'], h: .72, b: .02, ax: .49, aspect: .75, topOverhang: .003 },
  hajime: { faces: ['normal'], h: .9, b: .05, ax: .5, aspect: .75 },
  dr_charcoal: { faces: ['normal'], h: .9, b: .05, ax: .5, aspect: .75 },
} } };
const resolved = (folder, face, extra = {}) => ({ folder, face, style: 'new', rel: `sprites/x/${folder}_${face}.png`, h: .5, b: 0, ax: .5, aspect: .7, topOverhang: 0, ...extra });

const fallbackBackgrounds = ['bg_title.png', 'bg_osu_map_tall_day.png', 'bg_osu_map_tall_night.png',
  'bg_axe_lane.png', 'bg_axe_lane_aim.png', 'bg_axe_lane_aim_ready.png'];
const backgrounds = ['bg_osu_map_day.png', 'bg_osu_map_night.png', 'bg_street_day.png', 'bg_street_night.png', ...fallbackBackgrounds];
data.useManifest({ backgrounds, webp: backgrounds.map(name => `backgrounds/${name}`),
  portraits: { tsumugi: { faces: ['normal', 'smile'], h: .8, b: 0, ax: .5, aspect: .75 } },
  portraitVariants: { new: { tsumugi: manifest.portraitVariants.new.tsumugi } } });
data.DB.characters = { tsumugi: { spriteScale: .88, spriteScaleVariants: { new: .9 } } };

const storage = new Map();
Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: {
  getItem: key => storage.get(key) ?? null,
  setItem: (key, value) => storage.set(key, value),
} });

test('first launch uses current art for backgrounds and portraits', () => {
  const cfg = loadConfig();
  assert.equal(cfg.dotBackgrounds, false);
  assert.equal(cfg.dotPortraits, false);
  data.setDotArtSource(() => ({ portraits: cfg.dotPortraits === true, backgrounds: cfg.dotBackgrounds === true }));
  assert.doesNotMatch(data.portraitInfo('tsumugi', 'normal', 'new').src, /\/dot\//);
  assert.equal(data.sceneBg('bg_street_day.png', 'day').url, 'img/backgrounds/bg_street_day.webp');
});

test('Tosu preload and scene references resolve directly to square art', () => {
  for (const time of ['day', 'night']) {
    const id = 'bg_osu_map_' + time;
    const expected = 'img/backgrounds/bg_osu_map_tall_' + time + '.webp';
    assert.equal(data.bgUrl(id), expected);
    assert.equal(data.sceneBg('res://assets/backgrounds/' + id + '.png', time).url, expected);
  }
});

test('legacy background settings adopt the new default and keep other preferences', () => {
  storage.set(CONFIG_KEY, JSON.stringify({ dotBackgrounds: true, dotPortraits: true,
    portraitStyle: 'classic', portraitStyleVersion: 1, bgmVolume: .2 }));
  const cfg = loadConfig();
  assert.equal(cfg.dotBackgrounds, false);
  assert.equal(cfg.dotPortraits, true);
  assert.equal(cfg.portraitStyle, 'classic');
  assert.equal(cfg.bgmVolume, .2);
});

test('switching backgrounds on keeps dot art after saving and reloading', () => {
  const cfg = loadConfig();
  cfg.dotBackgrounds = true;
  saveConfig();
  cfg.dotBackgrounds = false;
  assert.equal(loadConfig().dotBackgrounds, true);
  assert.equal(data.sceneBg('bg_street_day.png', 'day').url, 'img/backgrounds/dot/bg_street_day.webp');
  storage.delete(CONFIG_KEY);
  assert.equal(loadConfig().dotBackgrounds, false);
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
  for (const name of fallbackBackgrounds) {
    assert.equal(data.sceneBg(name, 'day').url, `img/backgrounds/${name.replace(/\.png$/, '.webp')}`);
  }
  data.setDotArtSource(null);
  assert.doesNotMatch(data.sceneBg('bg_street_day.png', 'day').url, /\/dot\//);
});

test('chapter 1 defaults to photos and reloads explicit photo-style choices', () => {
  const resolveStreet = () => data.sceneBg('bg_street_day.png', 'day').url;
  const cfg = loadConfig();
  data.setPhotoArtSource(() => cfg.photoBackgrounds);
  try {
    assert.equal(cfg.photoBackgrounds, 'photo');
    assert.equal(resolveStreet(), 'img/backgrounds/photo/bg_street_day.webp');
    assert.equal(data.sceneBg('bg_title.png', 'day').url, 'img/backgrounds/bg_title.webp');
    for (const [mode, url] of [
      ['off', 'img/backgrounds/bg_street_day.webp'],
      ['blur', 'img/backgrounds/photo/bg_street_day.webp'],
      ['anime', 'img/backgrounds/photo2/bg_street_day.webp'],
    ]) {
      cfg.photoBackgrounds = mode;
      saveConfig();
      cfg.photoBackgrounds = 'photo';
      assert.equal(loadConfig().photoBackgrounds, mode);
      assert.equal(resolveStreet(), url);
    }
    storage.set(CONFIG_KEY, JSON.stringify({ photoBackgrounds: 'invalid' }));
    assert.equal(loadConfig().photoBackgrounds, 'photo');
  } finally {
    storage.delete(CONFIG_KEY);
    data.setPhotoArtSource(null);
  }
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
  assert.equal(dot.dotBackgroundRel('bg_yuzugaya_trpg.png'), null);
  assert.equal(dot.dotBackgroundRel('bg_yuzugaya_sento.png'), null);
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

// 路地裏シネマ（#4484・BGU11）: ドット絵の客席はスクリーンを切り抜いた絵で、上映中の場面をスクリーンへ重ねて流す
const art = await import('../js/core/scene-art.js');
test('dot cinema shows the film scenes on the cut-out screen', () => {
  assert.equal(art.cinemaFilm('img/backgrounds/dot/bg_rojiura_cinema.webp'), 'shark');
  assert.equal(art.cinemaFilm('img/backgrounds/dot/bg_rojiura_cinema_space.webp'), 'space');
  assert.equal(art.cinemaFilm('img/backgrounds/dot/bg_rojiura_cinema_detective.webp?v=2'), 'detective');
  assert.equal(art.cinemaFilm('img/backgrounds/bg_rojiura_cinema_space.webp'), null, 'the painted art already shows the film');
  assert.equal(art.cinemaFilm('img/backgrounds/dot/bg_rojiura_cinema_unknown.webp'), null);
  assert.equal(art.cinemaFilm('img/backgrounds/dot/bg_tonari_inside_day.webp'), null);
  for (const name of ['bg_rojiura_cinema', 'bg_rojiura_cinema_space', 'bg_rojiura_cinema_monster', 'bg_rojiura_cinema_detective']) {
    assert.ok(dot.DOT_BACKGROUNDS.has(`${name}.png`), name);
  }
  data.useManifest({ backgrounds: [], webp: [], sceneProps: [] });
  const urls = art.sceneArtUrls('img/backgrounds/dot/bg_rojiura_cinema_monster.webp');
  const auto = art.CINEMA_FILMS.monster.slice(0, 3);
  assert.deepEqual(urls.filter(url => /cinema\/screens\//.test(url)).map(url => url.split('/').pop()), auto.map(id => `${id}.webp`),
    'the representative scenes are preloaded with the room');
  for (const id of art.CINEMA_SCENES) assert.ok(existsSync(new URL(`img/cinema/screens/${id}.webp`, root)), id);
  assert.equal(new Set(art.CINEMA_SCENES).size, art.CINEMA_SCENES.length, 'scene ids are unique');
  const { x, y, width, height } = art.CINEMA_SCREEN;
  assert.ok(x >= 0 && y >= 0 && x + width <= 1280 && y + height <= 720, 'the screen sits inside the 1280×720 room');
});

// 縦画面の切り抜き位置（#4484・BGU15）: 決めた絵だけ横位置を返し、ほかは中央（null）
test('vertical crop position is set per redrawn background', () => {
  assert.equal(dot.dotVerticalFocus('img/backgrounds/dot/bg_ageha_shop.webp'), 36);
  assert.equal(dot.dotVerticalFocus('http://x/remake/img/backgrounds/dot/bg_ageha_shop.webp?v=3'), 36);
  assert.equal(dot.dotVerticalFocus('img/backgrounds/bg_ageha_shop.webp'), null, 'the painted art keeps the centre');
  assert.equal(dot.dotVerticalFocus('img/backgrounds/dot/bg_street_day.webp'), null);
  for (const [name, x] of Object.entries(dot.DOT_VERTICAL_FOCUS)) {
    assert.ok(dot.DOT_BACKGROUNDS.has(name), name);
    assert.ok(x >= 0 && x <= 100, `${name}: ${x}`);
  }
});

// 映画館の紙芝居（#4484・BGU18）: 上映の台本は screen 行で、その作品の場面だけを3〜4枚映す
test('each screening is a picture-story of its own film', () => {
  const { dialogues } = JSON.parse(readFileSync(new URL('../data/dialogue/cinema.json', root), 'utf8'));
  const screenings = dialogues.filter(d => d.metadata?.cinema_film);
  assert.equal(screenings.length, 20); // 定番4本の12通り＋章ごとの新作8本（#4595）
  for (const d of screenings) {
    const film = art.CINEMA_FILMS[d.metadata.cinema_film];
    assert.ok(film, d.dialogue_id);
    const shown = d.lines.filter(l => l.type === 'screen');
    assert.equal(d.lines[0].type, 'screen', `${d.dialogue_id}: the screen is set before the first line`);
    for (const l of shown) assert.ok(l.scene === 'off' || film.includes(l.scene), `${d.dialogue_id}: ${l.scene} belongs to ${d.metadata.cinema_film}`);
    const slides = shown.filter(l => l.scene !== 'off').length;
    assert.ok(slides >= 3 && slides <= 4, `${d.dialogue_id}: ${slides} slides`);
  }
});

console.log(`${passed} dot-art tests passed`);
