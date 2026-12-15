// 写真風に切り替えていた全21場面。旧設定が残る端末でも、通常の背景とその天気差分を使う。
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { sceneBg, setBackgroundWeatherSource, setDotArtSource, useManifest } from '../js/core/data.js';
import { CONFIG_KEY, loadConfig } from '../js/core/state.js';

useManifest(JSON.parse(readFileSync(new URL('../data/manifest.json', import.meta.url), 'utf8')));

// 晴・曇・雨の順。専用の絵がないときは左の絵を使う。
const scenes = [
  ['bg_axe_lounge_night'],
  ['bg_c_station_day', 'bg_c_station_overcast_day'],
  ['bg_c_station_night', 'bg_c_station_overcast_night'],
  ['bg_cafe_day', 'bg_cafe_overcast_day'],
  ['bg_cafe_night'],
  ['bg_choizap_day'], ['bg_choizap_night'],
  ['bg_eden_shop'], ['bg_fookah_showroom'],
  ['bg_home_day', 'bg_home_overcast_day'],
  ['bg_home_night', 'bg_home_overcast_night'],
  ['bg_kannon_day', 'bg_kannon_overcast_day', 'bg_kannon_rain_day'],
  ['bg_shishark'], ['bg_shop'],
  ['bg_street_day', 'bg_street_overcast_day'],
  ['bg_street_night', 'bg_street_overcast_night'],
  ['bg_tonari_customer_hands'],
  ['bg_tonari_inside_day', 'bg_tonari_inside_overcast_day'],
  ['bg_tonari_inside_night', 'bg_tonari_inside_overcast_night'],
  ['bg_tonari_opening_coal'], ['peppermint'],
];

let saved;
Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: {
  getItem: key => key === CONFIG_KEY ? saved : null,
} });

for (const mode of [undefined, 'off', 'photo', 'blur', 'anime', 'unknown']) {
  saved = mode === undefined ? null : JSON.stringify({ photoBackgrounds: mode });
  const config = loadConfig();
  assert.equal('photoBackgrounds' in config, false);
  setDotArtSource(() => ({ backgrounds: config.dotBackgrounds }));
  for (const [stem, cloudy = stem, rainy = cloudy] of scenes) {
    const time = stem.endsWith('_night') ? 'night' : 'day';
    for (const [weather, expected] of [['sun', stem], ['cloud', cloudy], ['rain', rainy]]) {
      setBackgroundWeatherSource(() => weather);
      assert.equal(sceneBg(`${stem}.png`, time).url, `img/backgrounds/${expected}.webp`, `${mode} / ${stem} / ${weather}`);
    }
  }
}
for (const ref of ['bg_unknown.png', null, '']) assert.equal(sceneBg(ref).url, null);
console.log(`PASS original backgrounds: ${scenes.length} scenes, 3 weather conditions, fresh and legacy settings`);
