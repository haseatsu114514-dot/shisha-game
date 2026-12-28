// 第2章初日の縦地図で、紹介前後の看板・再開・画像が届かないときの店名を確かめる。
import assert from "node:assert/strict";
import { suite } from "./support.mjs";

const city = '.vt-map[data-region="widehanga"]';
const pin = id => `${city} .vt-pin[data-spot="${id}"]`;
const stores = {
  ch2_ageha: "MELTY PUFF", ch2_kumicho: "侠煙堂", ch2_rei: "貴方ノ為ノ此ノ煙。",
  ch2_shop: "Dr.fookah 柚ヶ谷店", ch2_c_station: "C.STATION 柚ヶ谷店",
};
const outings = { ch2_aquarium: "都市型水族館", ch2_sento: "湯処 柚の庭", trpg_bar: "ボドゲカフェ" };

async function onDayOne(page) {
  await page.evaluate(async () => {
    const core = await import("./js/core/state.js");
    const value = core.newGame();
    Object.assign(value, { chapter: 1, phase: "cleared", day: 14, slot: 2, money: 30000, stamina: 80 });
    value.owned.push("home_rig_set");
    Object.assign(value.flags, { _ev_midcheck: true, _ch1_preview_seen: true, _minto_name_known: true,
      _minto_identity_known: true, _vertical_map_tutorial_done: true, _award_tutorial: 4 });
    value.met = { hajime: true, sumi: true, minto: true };
    core.save();
    __remake.vnTest.turbo = true;
    const ch1 = await import("./js/chapters/ch1.js");
    ch1.setupHooks();
    await ch1.showClear();
  });
  await page.locator('[data-test="end-chapter2"]').tap();
  await page.locator(city).waitFor({ timeout: 30000 });
  for (const id of Object.keys(outings)) assert.equal(await page.locator(pin(id)).count(), 0, id);
  const hall = page.locator(pin("ch2_tournament_hall"));
  assert.equal(await hall.locator(".store-logo").count(), 0);
  await hall.locator('[data-facility="tournament_hall"] img').evaluate(img => img.decode());

  // 初めから選ばれている配達先も、全体表示からなら入店せず看板を選べる。
  await page.locator('[data-test="vt-chip-wide"]').tap();
  await page.locator(`${city}.overview`).waitFor();
  await page.locator('[data-test="vt-pin-ch2_ageha"]').tap();
  await page.locator(`${city}.overview`).waitFor({ state: "hidden" });
  await page.locator(`${pin("ch2_ageha")}[aria-current="true"] .vt-pin-hit`).waitFor();
  await page.locator('[data-test="vt-a"]:enabled').waitFor();
}

async function unlockOutings(page) {
  await page.evaluate(async () => {
    Object.assign(__remake.state.flags, {
      _ageha_aquarium_introduced: true, _kumicho_sento_introduced: true, _kuraudo_trpg_introduced: true,
    });
    await (await import("./js/chapters/ch2.js")).resumeChapterTwo();
  });
}

// 地図の看板は小さい専用画像。入店用の元絵も同じ店のものを読み込めることを確認する。
async function checkSign(page, id, originalSize) {
  const logo = page.locator(`${pin(id)} .vt-pin-sign.logo .store-logo[data-store-logo="${id}"]`);
  const loaded = await logo.locator("img").evaluate(async img => {
    await img.decode();
    return { path: new URL(img.currentSrc).pathname, width: img.naturalWidth,
      background: getComputedStyle(img.closest(".vt-pin-sign")).backgroundImage };
  });
  assert.match(loaded.path, /\/store_logos\/map\//);
  assert(loaded.width > 0, id);
  assert.equal(loaded.background, "none", id);
  if (originalSize) {
    const size = await page.evaluate(async id => {
      const { storeLogo } = await import("./js/core/store-logos.js");
      const image = storeLogo(id).querySelector("img");
      await image.decode();
      return [image.naturalWidth, image.naturalHeight];
    }, id);
    assert.deepEqual(size, originalSize, id);
  }
}

async function checkFallback(page, names) {
  for (const [id, name] of Object.entries(names)) {
    const missing = page.locator(`${pin(id)} .store-logo.missing`);
    await missing.waitFor();
    assert.equal(await missing.innerText(), name);
  }
}

await suite("logo-j06", async check => {
  await check("day-one-restore-and-unlock", async page => {
    await onDayOne(page);
    for (const id of Object.keys(stores)) await checkSign(page, id);
    await page.reload();
    await page.locator('.vt-tt-ready [data-test="vt-title-continue"]:enabled').tap({ timeout: 30000 });
    await page.locator(city).waitFor({ timeout: 30000 });
    await checkSign(page, "ch2_ageha", [640, 427]);
    await unlockOutings(page);
    await checkSign(page, "ch2_aquarium", [640, 316]);
    await checkSign(page, "ch2_sento", [512, 376]);
    await checkSign(page, "trpg_bar", [555, 432]);
  });

  await check("day-one-missing-signs", async page => {
    await page.route("**/assets/ui/store_logos/map/*", route => route.fulfill({ status: 503 }));
    await onDayOne(page);
    await checkFallback(page, stores);
    await unlockOutings(page);
    await checkFallback(page, outings);
  }, {
    viewport: { width: 320, height: 568 },
    ignoreFailedResource: failure => /^503 .*\/assets\/ui\/store_logos\/map\/[^/]+\.webp$/.test(failure),
  });
});
