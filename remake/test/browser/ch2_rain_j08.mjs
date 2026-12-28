// #1081 J08: 第2章の雨演出ブラウザ確認（駅前・柚ヶ谷マップ・窓あり室内・窓なし室内・晴れ・reduced-motion）
// /home/box/repos/logs/browser-sem.sh env BASE_URL=http://127.0.0.1:8243/remake/ CHROME_EXECUTABLE_PATH=/usr/bin/google-chrome node remake/test/browser/ch2_rain_j08.mjs
import { savePortrait } from "./portrait.mjs";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { baseURL, suite } from "./support.mjs";

const shotsDir = process.env.SHOTS_DIR || "/tmp/ch2-rain-j08";
fs.mkdirSync(shotsDir, { recursive: true });

await suite("ch2-rain-j08", async (check) => {
  await check("ch2-rain-outdoor-indoor-and-sunny", async (page) => {
    // 1. 第2章・雨の日（weatherSeed=4, day=16）の柚ヶ谷マップ
    await page.evaluate(async () => {
      const core = await import("./js/core/state.js");
      const s = core.newGame();
      Object.assign(s, {
        chapter: 2,
        phase: "daily",
        day: 16,
        slot: 0,
        money: 32000,
        stamina: 100,
        weatherSeed: 4, // day=16 で isRainy(16) === true
      });
      s.flags = {
        _vertical_map_tutorial_done: true,
        _ch1_cleared: true,
        _ch2_day1: { startDay: 15, stage: "complete", titleSeen: true },
        _ch2_preparation_started: true,
        _ch2_region: "widehanga",
        _morning_16: true,
        _ch2_morning_departed: 16,
        _ch2_commute_v1: true,
        _ch2_city_visit_c_station: true,
        _ageha_aquarium_introduced: true,
        _kumicho_sento_introduced: true,
        _kuraudo_trpg_introduced: true,
        _lime_tut: 1,
        _lime_opened: true,
        _hiyori_meeting_done: true,
        _hiyori_message_delivered: true,
      };
      s.met = { hajime: true, sumi: true, naru: true, adam: true, minto: true, tsumugi: true, ageha: true, kumicho: true, kuraudo: true };
      localStorage.setItem("suien_backup_guide", "1");
      window.__remake.vnTest.turbo = true;
      (await import("./js/chapters/ch1.js")).setupHooks();
      void (await import("./js/chapters/ch2.js")).resumeChapterTwo();
    });

    // #5566: 横版の非表示 #weather だけを検査すると、縦画面で全く降っていなくても通ってしまう。
    const mapLayer = '.vt-shell[data-scene="map"] .vt-map.rain[data-region="widehanga"] .vt-weather';
    const vnLayer = '.vt-shell[data-scene="vn"] .vt-bg > .vt-weather';
    const stationLayer = `${vnLayer}[data-view="station"]`;
    const mapRain = page.locator(mapLayer);
    const vnRain = page.locator(vnLayer);
    async function assertVisibleRain(selector, count) {
      const host = page.locator(selector);
      await host.waitFor({ state: "visible" });
      assert.equal(await host.locator(".weather-drop").count(), count);
      // 地図から会話に移る間も、画面を覆う仮の背景に雨を描く。外れた仮レイヤーではなく、
      // 現在のシーンの現役レイヤーをフレームごとに見て、実際に画面に降っている雨だけを数える。
      await page.waitForFunction(({ selector, count }) => {
        const node = document.querySelector(selector);
        if (!node) return false;
        const style = getComputedStyle(node);
        if (style.visibility !== "visible" || style.pointerEvents !== "none") return false;
        const drops = [...node.querySelectorAll(".weather-drop")];
        if (drops.length !== count) return false;
        const area = node.closest(".vt-pic").getBoundingClientRect();
        return drops.some(drop => {
          const r = drop.getBoundingClientRect();
          return r.width > 0 && r.height > 0
            && r.right > Math.max(0, area.left) && r.left < Math.min(innerWidth, area.right)
            && r.bottom > Math.max(0, area.top) && r.top < Math.min(innerHeight, area.bottom)
            && drop.getAnimations().some(a => a.playState === "running");
        });
      }, { selector, count }, { timeout: 2000 })
        .catch(error => { throw new Error("縦画面内で動く雨粒があり、入力を奪わない: " + selector, { cause: error }); });
    }
    await assertVisibleRain(mapLayer, 78);
    assert.equal(await mapRain.locator(".weather-ripple").count(), 0);
    const day2MapRain = await page.evaluate(() => ({
      weather: document.body.dataset.weather,
      sky: document.body.dataset.weatherSky,
      mode: document.querySelector("#weather")?.dataset.mode,
      view: document.querySelector("#weather")?.dataset.view,
      drops: document.querySelectorAll("#weather .weather-drop").length,
      depths: [...new Set([...document.querySelectorAll("#weather .weather-drop")].map((d) => d.dataset.depth))].sort(),
      ripples: document.querySelectorAll("#weather .weather-ripple").length,
      mist: document.querySelectorAll("#weather .weather-mist").length,
      weatherZ: Number(getComputedStyle(document.querySelector("#weather")).zIndex),
      screenZ: Number(getComputedStyle(document.querySelector("#screen")).zIndex),
    }));
    assert.equal(day2MapRain.weather, "outdoor");
    assert.equal(day2MapRain.sky, "day");
    assert.equal(day2MapRain.mode, "outdoor");
    assert.equal(day2MapRain.view, "map");
    assert.equal(day2MapRain.drops, 78);
    assert.deepEqual(day2MapRain.depths, ["far", "mid", "near"]);
    assert.equal(day2MapRain.ripples, 0);
    assert.equal(day2MapRain.mist, 1);
    assert(day2MapRain.weatherZ < day2MapRain.screenZ, "雨レイヤーは常にUI(#screen)の背面にある");
    await savePortrait(page, { path: path.join(shotsDir, "01-ch2-rain-map-day.png") });

    // 小画面の地図で全体 → 寄る。表示切替は雨の作り直しや入力遮断を起こさない。
    const firstDrop = await mapRain.locator(".weather-drop").first().elementHandle();
    await page.setViewportSize({ width: 320, height: 568 });
    const zoom = page.locator('[data-test="vt-chip-wide"]');
    await zoom.tap();
    await page.locator(".vt-map.overview").waitFor();
    await zoom.tap();
    await page.locator(".vt-map:not(.overview)").waitFor();
    assert(await firstDrop.evaluate(n => n.isConnected));
    await page.setViewportSize({ width: 390, height: 844 });

    // 2. 柚ヶ谷駅前広場（屋外・昼の雨）と C.STATION 柚ヶ谷店（窓あり室内・5窓×5粒=25粒）と MELTY PUFF（窓なし室内・0粒）
    const sceneChecks = await page.evaluate(async () => {
      const ui = await import("./js/core/ui.js");
      const { STATION } = await import("./js/chapters/ch2-city-data.js");
      const out = {};
      window.__remake.vnTest.turbo = false;
      ui.showScreen("none", null);
      await ui.setBg(STATION, { instant: true });
      void (await import("./js/vn/engine.js")).play({
        dialogue_id: "rain-view", lines: [{ speaker: "hajime", text: "（次に柚ヶ谷へ行く前に、ここの時計とスマホを見比べよう）" }],
      });
      out.station = {
        mode: document.querySelector("#weather")?.dataset.mode,
        view: document.querySelector("#weather")?.dataset.view,
        sky: document.querySelector("#weather")?.dataset.sky,
        drops: document.querySelectorAll("#weather .weather-drop").length,
      };
      return out;
    });
    assert.deepEqual(sceneChecks.station, { mode: "outdoor", view: "station", sky: "day", drops: 54 });
    await assertVisibleRain(stationLayer, 54);
    assert.equal(await vnRain.locator(".weather-ripple").count(), 9);
    await savePortrait(page, { path: path.join(shotsDir, "02-ch2-rain-station-day.png") });

    const cStationRain = await page.evaluate(async () => {
      const ui = await import("./js/core/ui.js");
      const { CITY_BACKGROUNDS } = await import("./js/core/city-locations.js");
      await ui.setBg(CITY_BACKGROUNDS.c_station, { instant: true });
      return {
        mode: document.querySelector("#weather")?.dataset.mode,
        windows: document.querySelectorAll("#weather .weather-sheet.window").length,
        drops: document.querySelectorAll("#weather .weather-drop").length,
      };
    });
    assert.deepEqual(cStationRain, { mode: "indoor", windows: 5, drops: 25 });
    // 雨の柚ヶ谷店は、窓と背景を一緒に右へ寄せて縦の画面内に収める。
    const panes = vnRain.locator(".weather-sheet.window");
    await panes.first().waitFor({ state: "attached" });
    assert.equal(await panes.count(), 5);
    assert.equal(await panes.locator(".weather-drop").count(), 25);
    assert(await panes.evaluateAll(nodes => nodes.every(n => getComputedStyle(n).overflow === "hidden")));
    await assertVisibleRain(`${vnLayer}[data-mode="indoor"]`, 25);
    assert(await panes.evaluateAll(nodes => nodes.some(n => {
      const r = n.getBoundingClientRect();
      return Math.min(innerWidth, r.right) - Math.max(0, r.left) > 10;
    })));
    await savePortrait(page, { path: path.join(shotsDir, "03-ch2-rain-indoor-c-station.png") });

    // 喫茶こはくは縦の中央にも窓が映る。原画と同じ比率で切り抜き、動く水滴が見える。
    await page.evaluate(async () => {
      const ui = await import("./js/core/ui.js");
      await ui.setBg("img/backgrounds/bg_cafe_overcast_day.webp", { instant: true });
    });
    await page.waitForFunction(() => document.querySelectorAll(".vt-bg .weather-sheet.window").length === 6);
    await assertVisibleRain(`${vnLayer}[data-mode="indoor"]`, 30);
    assert(await vnRain.evaluate(n => Math.abs(n.clientWidth / n.clientHeight - 16 / 9) < .01));
    await savePortrait(page, { path: path.join(shotsDir, "03b-rain-cafe-window.png") });

    // 雨の日の東京。公園では地面の反射、乗車後は斜めの車窓の中だけに雨粒を残す。
    await page.evaluate(async () => {
      const ui = await import("./js/core/ui.js");
      await ui.setBg("img/backgrounds/bg_tokyo_park_day.webp", { instant: true });
    });
    await assertVisibleRain(`${vnLayer}[data-place="park"]`, 54);
    const pathRain = vnRain.locator('.weather-ground[data-surface="tokyo_park"]');
    assert.equal(await pathRain.locator(".weather-ripple").count(), 9);
    assert.match(await pathRain.evaluate(n => getComputedStyle(n, "::before").backgroundImage), /radial-gradient/);
    await page.evaluate(async () => {
      const ui = await import("./js/core/ui.js");
      await ui.setBg("img/backgrounds/bg_ch3_train_arrival.webp", { instant: true });
    });
    await assertVisibleRain(`${vnLayer}[data-place="train"]`, 24);
    assert.equal(await vnRain.locator(".weather-ground,.outdoor").count(), 0);
    assert.match(await panes.evaluate(n => getComputedStyle(n).clipPath), /^polygon/);
    assert.equal(await panes.locator(".weather-drop").first().evaluate(n => getComputedStyle(n).animationName), "train-window-bead");

    const agehaIndoor = await page.evaluate(async () => {
      const ui = await import("./js/core/ui.js");
      const { ROOMS } = await import("./js/chapters/ch2-city-data.js");
      await ui.setBg(ROOMS.ageha, { instant: true });
      return {
        mode: document.querySelector("#weather")?.dataset.mode,
        windows: document.querySelectorAll("#weather .weather-sheet.window").length,
        drops: document.querySelectorAll("#weather .weather-drop").length,
      };
    });
    assert.deepEqual(agehaIndoor, { mode: "indoor", windows: 0, drops: 0 });
    await vnRain.waitFor({ state: "detached" });
    await savePortrait(page, { path: path.join(shotsDir, "04-ch2-rain-indoor-windowless-ageha.png") });

    // 3. 晴れの日（weatherSeed=0, day=16）は雨が一切出ない
    const sunnyCheck = await page.evaluate(async () => {
      const { state } = await import("./js/core/state.js");
      const ui = await import("./js/core/ui.js");
      const { MAP } = await import("./js/chapters/ch2-city-data.js");
      state.weatherSeed = 0;
      await ui.setBg(MAP.day, { instant: true });
      ui.refreshWeather();
      return {
        weather: document.body.dataset.weather,
        hidden: document.querySelector("#weather")?.hidden,
        drops: document.querySelectorAll("#weather .weather-drop").length,
      };
    });
    assert.deepEqual(sunnyCheck, { weather: "none", hidden: true, drops: 0 });
    await vnRain.waitFor({ state: "detached" });
    await savePortrait(page, { path: path.join(shotsDir, "05-ch2-sunny-map-day.png") });

    // 4. prefers-reduced-motion: reduce では雨粒・水紋アニメが非表示になり、静かな雨天空気層だけが残る
    await page.emulateMedia({ reducedMotion: "reduce" });
    const reducedCheck = await page.evaluate(async () => {
      const { state } = await import("./js/core/state.js");
      const ui = await import("./js/core/ui.js");
      state.weatherSeed = 4;
      const { STATION } = await import("./js/chapters/ch2-city-data.js");
      await ui.setBg(STATION, { instant: true });
      const drop = document.querySelector("#weather .weather-drop");
      const ripple = document.querySelector("#weather .weather-ripple");
      return {
        weather: document.body.dataset.weather,
        dropDisplay: drop ? getComputedStyle(drop).display : null,
        rippleDisplay: ripple ? getComputedStyle(ripple).display : null,
      };
    });
    assert.deepEqual(reducedCheck, { weather: "outdoor", dropDisplay: "none", rippleDisplay: "none" });
    await vnRain.waitFor({ state: "visible" });
    assert.equal(await vnRain.evaluate(n => n.getAnimations({ subtree: true }).length), 0);
    await savePortrait(page, { path: path.join(shotsDir, "06-ch2-rain-reduced-motion.png") });
  }, {
    viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true,
    pageEntry: new URL("?look=vertical", baseURL).href, pageReadySelector: '[data-test="vt-title-new"]',
  });
});
