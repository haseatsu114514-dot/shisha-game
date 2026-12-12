// 第一章の自宅・となり・商店街: 天候別の昼夜、屋内外の雨、FHDデコードとセーブ不変。
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { suite, storageSnapshot, assertFits } from "./browser/support.mjs";

// 背景の寸法は台帳（data/background_catalog.json）が正本。規格は 1920x1080 で、
// 規格外は台帳の accepted に理由がある絵だけ認める（#3810 の tonari は生成原寸 1672x940）。
const BG_CATALOG = JSON.parse(readFileSync(new URL("../../data/background_catalog.json", import.meta.url), "utf8")).backgrounds;
// 縦背景の対象限定例外（2026-12-13 オーナー承認済み r5 店内イラスト）。
// 承認済み構図の切り出し・引き伸ばしを避けるため、この2枚だけ 756x1344（9:16）を厳密な寸法として認める。
// それ以外の背景は従来どおり 16:9 のみ（accepted があっても縦・別寸法は通さない）。
const PORTRAIT_BACKGROUNDS = {
  "bg_tonari_inside_day.png": [756, 1344],
  "bg_tonari_inside_night.png": [756, 1344],
};
function expectedSize(name) {
  const entry = BG_CATALOG[name];
  assert.ok(entry, `${name} is missing from data/background_catalog.json`);
  if (Object.hasOwn(PORTRAIT_BACKGROUNDS, name)) {
    assert.ok(entry.accepted, `${name} is a portrait exception without an accepted reason`);
    assert.deepEqual(entry.size, PORTRAIT_BACKGROUNDS[name], `${name} is not the approved portrait size`);
    return entry.size;
  }
  if (!entry.accepted) assert.deepEqual(entry.size, [1920, 1080], `${name} is off-standard without an accepted reason`);
  assert.ok(Math.abs(entry.size[0] / entry.size[1] - 16 / 9) < 0.01, `${name} is not 16:9`);
  return entry.size;
}

await suite("ch1-visual-quality", async check => {
  for (const place of ["home", "tonari_inside", "street"]) {
  for (const [device, viewport] of [["desktop", { width: 1920, height: 1080 }], ["mobile", { width: 844, height: 390 }]]) {
    for (const [weather, seed] of [["sun", 2], ["cloud", 10], ["rain", 1]]) {
      for (const time of ["day", "night"]) {
        await check(`${place === "home" ? "" : place === "street" ? "street-" : "tonari-"}${device}-${weather}-${time}`, async page => {
          const saved = await storageSnapshot(page);
          const result = await page.evaluate(async ({ place, seed, time }) => {
            const core = await import("./js/core/state.js");
            const ui = await import("./js/core/ui.js");
            const data = await import("./js/core/data.js");
            const engine = await import("./js/vn/engine.js");
            const wx = await import("./js/daily/weather.js");
            core.newGame();
            // These cases assert the original weather variants and window masks.
            core.config.dotBackgrounds = false;
            core.config.photoBackgrounds = "off";
            Object.assign(core.state, { phase: "daily", day: 4, slot: time === "day" ? 0 : 1, weatherSeed: seed });
            if (place === "street") core.state.flags._intro_adam = true;
            core.config.textSpeed = 4;
            ui.clearScreen();
            const art = data.sceneBg(`bg_${place}`, time);
            await ui.setBg(art.url, { instant: true, tint: art.tint });
            const image = new Image(); image.src = art.url; await image.decode();
            const dialogue = place === "home"
              ? (time === "day" ? "remake_sick_half" : "remake_homecoming_0")
              : place === "street"
                ? "ch1_adam_outing_dagurikura"
                : (time === "day" ? "remake_tutorial_offer" : "remake_midcheck");
            void engine.play(dialogue);
            return { weather: wx.weatherOf(), url: art.url, tint: art.tint, dimensions: [image.naturalWidth, image.naturalHeight], rain: wx.rainScene(art.url, "vn"), windows: wx.rainScene(`img/backgrounds/bg_${place}_${time}.webp`, "vn")?.windows };
          }, { place, seed, time });
          const overcast = weather === "sun" ? "" : "overcast_";
          assert.equal(result.weather, weather);
          assert.equal(result.url, `img/backgrounds/bg_${place}_${overcast}${time}.webp`);
          assert.equal(result.tint, null);
          assert.deepEqual(result.dimensions, expectedSize(`bg_${place}_${overcast}${time}.png`));
          const text = place === "home"
            ? (time === "day" ? "朝。喉の奥が痛い。" : "店明かりの落ちた商店街")
            : place === "street"
              ? "今夜、俺と共に"
              : (time === "day" ? "はじめ、あのお姉さんの注文で" : "大会まであと");
          await page.locator(".vn-text").filter({ hasText: text }).waitFor();
          await page.waitForFunction(() => Number(getComputedStyle(document.getElementById("vn")).opacity) >= .99);
          assert.equal(await page.locator("#weather .weather-drop").count(), weather === "rain" ? (place === "street" ? 54 : result.windows.length * 5) : 0);
          if (weather === "rain") {
            assert.equal(result.rain.mode, place === "street" ? "outdoor" : "indoor");
            assert.deepEqual(result.rain.windows, result.windows, "Overcast variant lost the established window mask");
            const windows = await page.locator("#weather .window").evaluateAll(nodes => nodes.map(n => [parseFloat(n.style.left), parseFloat(n.style.top), parseFloat(n.style.width), parseFloat(n.style.height)]));
            assert.deepEqual(windows, result.windows);
          }
          await assertFits(page, ".vn-text");
          assert.deepEqual(await storageSnapshot(page), saved, "Displaying weather art changed persisted save data");
        }, { viewport, ...(device === "mobile" ? { isMobile: true, hasTouch: true } : {}) });
      }
    }
  }
  }
  await check("unprepared-background-fallbacks", async page => {
    const result = await page.evaluate(async () => {
      const core = await import("./js/core/state.js"), data = await import("./js/core/data.js");
      core.newGame();
      core.config.dotBackgrounds = false;
      core.config.photoBackgrounds = "off";
      Object.assign(core.state, { phase: "daily", day: 4, weatherSeed: 1 });
      const cafe = data.sceneBg("bg_cafe", "night"), missing = data.sceneBg("unknown_art", "day");
      core.state.phase = "tournament";
      return { cafe, missing, tournament: data.sceneBg("bg_home", "day") };
    });
    assert.equal(result.cafe.url, "img/backgrounds/bg_cafe_night.webp");
    assert.equal(result.missing.url, null);
    assert.equal(result.tournament.url, "img/backgrounds/bg_home_day.webp");
  });
  await check("portrait-rotation-guide", async page => {
    assert.match(await page.locator("#rotate-hint").textContent(), /横/);
    assert.equal(await page.locator("#rotate-hint").isVisible(), true);
  }, { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
});
