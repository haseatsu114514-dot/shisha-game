// 店内背景は写真風（実写／実写アニメ色調）に差し替えず、常に通常の絵を使う（オーナー決定 2026-12-13）。
// 店内以外は従来どおり、モードに応じて photo/・photo2/ へ切り替わることもあわせて検証する。
import assert from 'node:assert/strict';
import { photoBackgroundRel } from '../js/core/photo-art.js';

let passed = 0;
function test(name, fn) { fn(); passed++; console.log(`PASS ${name}`); }

const MODES = ['off', 'photo', 'blur', 'anime'];

// 店内12件はテスト側にも明示する（実装側の一覧から誤って消えたら検知できるように）。
// カフェ・観音堂は 2026-12-13 の r5 採用に合わせて店内扱いへ移した。
const SHOP_FILES = [
  'bg_shop', 'bg_tonari_inside_day', 'bg_tonari_inside_night', 'bg_eden_shop', 'peppermint',
  'bg_shishark', 'bg_fookah_showroom', 'bg_tonari_customer_hands', 'bg_tonari_opening_coal',
  'bg_cafe_day', 'bg_cafe_night', 'bg_kannon_day',
];
// 店内以外の写真素材9件。
const PHOTO_FILES = [
  'bg_axe_lounge_night', 'bg_c_station_day', 'bg_c_station_night',
  'bg_choizap_day', 'bg_choizap_night', 'bg_home_day', 'bg_home_night',
  'bg_street_day', 'bg_street_night',
];

test('shop backgrounds are never swapped in any mode', () => {
  for (const stem of SHOP_FILES) {
    for (const mode of MODES) {
      assert.equal(photoBackgroundRel(`${stem}.png`, mode), null, `${stem} (${mode})`);
    }
  }
});

test('shop overcast variants are never swapped', () => {
  for (const time of ['day', 'night']) {
    for (const mode of MODES) {
      assert.equal(photoBackgroundRel(`bg_tonari_inside_overcast_${time}.png`, mode), null, `overcast ${time} (${mode})`);
    }
  }
});

test('non-shop backgrounds keep the photo-style switching', () => {
  for (const stem of PHOTO_FILES) {
    assert.equal(photoBackgroundRel(`${stem}.png`, 'off'), null, `${stem} (off)`);
    assert.equal(photoBackgroundRel(`${stem}.png`, 'photo'), `backgrounds/photo/${stem}.webp`, `${stem} (photo)`);
    assert.equal(photoBackgroundRel(`${stem}.png`, 'blur'), `backgrounds/photo/${stem}.webp`, `${stem} (blur)`);
    assert.equal(photoBackgroundRel(`${stem}.png`, 'anime'), `backgrounds/photo2/${stem}.webp`, `${stem} (anime)`);
  }
});

test('non-shop overcast variants resolve to the plain photo', () => {
  assert.equal(photoBackgroundRel('bg_street_overcast_day.png', 'photo'), 'backgrounds/photo/bg_street_day.webp');
  assert.equal(photoBackgroundRel('bg_street_overcast_night.png', 'anime'), 'backgrounds/photo2/bg_street_night.webp');
});

test('unknown backgrounds and bad inputs stay on the normal art', () => {
  for (const mode of MODES) assert.equal(photoBackgroundRel('bg_unknown.png', mode), null);
  assert.equal(photoBackgroundRel(null, 'photo'), null);
  assert.equal(photoBackgroundRel('', 'photo'), null);
  assert.equal(photoBackgroundRel('bg_street_day.png', undefined), null);
  assert.equal(photoBackgroundRel('bg_street_day.png', 'unknown'), null);
});

console.log(`photo_art: ${passed} tests passed`);
