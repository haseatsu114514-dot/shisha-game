import assert from 'node:assert/strict';
import { openVerticalMapList } from './support.mjs';
import { STATION_FARE } from '../../js/daily/station-travel.js';

const fares = new WeakMap();
export const stationFares = page => fares.get(page) || 0;

// Use the actual station UI; keep the fare separate from each venue's own cost.
export async function travelToCity(page, destination, { touch, portraitLabel } = {}) {
  await page.waitForFunction(() => !document.querySelector('.map[data-revealing="true"]'));
  const snapshot = () => page.evaluate(async () => structuredClone((await import('./js/core/state.js')).state));
  const before = await snapshot(), from = before.flags._ch2_region;
  const fare = from === destination ? 0 : STATION_FARE;
  const hit = async id => {
    const button = typeof id === 'string' ? page.locator(`[data-test="${id}"]`) : id;
    if (touch ?? await page.evaluate(() => matchMedia('(pointer:coarse)').matches)) await button.tap();
    else await button.click();
  };
  if (fare) {
    const choices = page.locator('.vt-map-actions:not([hidden]) .vt-choice');
    if (portraitLabel) {
      await openVerticalMapList(page);
      await hit('vt-row-station');
      await hit(choices.filter({ hasText: portraitLabel }));
    } else {
      await hit('station-open');
      await hit('station-destination-' + destination);
    }
    assert.deepEqual(await snapshot(), before, 'Selecting a city does not charge before confirmation');
    await hit(portraitLabel ? choices.filter({ hasText: '移動する' }) : 'station-confirm');
    // The region flag commits before the arrival transition; wait for the new map to be rendered too.
    const arrival = page.locator(`.map:not(.done)[data-region="${destination}"][data-station-arrived="${destination}"]`);
    if (portraitLabel) {
      await arrival.waitFor({ state: 'attached' });
      await page.locator(`.vt-map[data-region="${destination}"] [data-test="vt-pin-station"]`).waitFor();
    } else await arrival.locator('[data-test="station-open"]').waitFor();
  }
  await page.locator(`${portraitLabel ? '.vt-map' : '.map:not(.done)'}[data-region="${destination}"]`).waitFor();
  await page.waitForFunction(() => !document.querySelector('.map[data-revealing="true"]'));
  const after = await snapshot();
  assert(Number.isFinite(after.playMs) && after.playMs >= before.playMs,
    'Travel keeps the elapsed play time moving forward');
  if (fare) {
    assert(Number.isFinite(after.savedAt) && after.savedAt >= before.savedAt, 'A confirmed trip records its autosave');
    assert.deepEqual(await page.evaluate(async () => {
      const { SAVE_KEY } = await import('./js/core/state.js');
      return JSON.parse(localStorage.getItem(SAVE_KEY));
    }), after, 'The autosave contains the paid fare and destination together');
  }
  const flags = { ...before.flags, _ch2_region: destination };
  if (before.chapter === 2 && fare && destination === 'widehanga') flags._ch2_last_yuzugaya_day = before.day;
  if (before.chapter === 2 && before.slot === 0 && fare && destination === 'widehanga'
    && before.flags._ch2_stay_local_since < before.day && before.flags._ch2_commute_day !== before.day
    && after.flags._ch2_commute_day === before.day) {
    const sceneFlag = before.flags._ch2_commute_tonari ? '_ch2_commute_doze' : '_ch2_commute_regulars';
    Object.assign(flags, { _ch2_commute_day: before.day, [sceneFlag]: true });
  }
  assert.deepEqual(after, { ...before, money: before.money - fare,
    playMs: after.playMs,
    savedAt: fare ? after.savedAt : before.savedAt,
    flags },
  'A confirmed trip records its fare, destination and travel history while preserving actions and story progress');
  fares.set(page, stationFares(page) + fare);
}

// 夜を柚ヶ谷で終えた時の、実際の帰宅切符も費用集計へ含める。
export function recordReturnFare(page, before, after) {
  if (before.flags._ch2_region === 'widehanga' && after.day > before.day) {
    assert.equal(after.flags._ch2_region, 'home', 'Every morning starts at home');
    fares.set(page, stationFares(page) + STATION_FARE);
  }
}
