import assert from "node:assert/strict";
import { suite } from "./support.mjs";

const dt = id => `[data-test="${id}"]`;
const workshop = "ch3_tokyo_kumogama";
const stateOf = page => page.evaluate(() => structuredClone(window.__remake.state));
const turbo = page => page.evaluate(async () => {
  const { vnTest } = await import("./js/vn/engine.js");
  vnTest.turbo = true;
  vnTest.choose = () => 0;
});

async function loadSlot(page) {
  await page.reload();
  await page.locator(dt("title-continue")).click();
  await turbo(page);

}
async function visit(page, id = workshop) {
  await page.locator(dt("pin-" + id)).click();
  await page.locator(dt("map-go")).click();
}
// 工房の iframe は、ガイドの準備が済むまで inert（押しても届かない）。遅い端末では、
// 先に押すと「←」や「これにする」が捨てられるので、受け付けるようになってから操作する。
async function playRokuro(page) {
  await page.locator(dt("rokuro-play")).click();
  await page.locator(`${dt("rokuro-frame")}:not([inert])`).waitFor({ timeout: 60000 });
}
const mapAt = (page, day, slot) => page.waitForFunction(([day, slot]) => window.__remake?.state?.day === day
  && window.__remake.state.slot === slot && document.querySelector('.map:not(.done) [data-test="pin-ch3_tokyo_park"]')
  && !document.querySelector("#modal.show"), [day, slot], { timeout: 30000 });

await suite("rokuro-workshop", async check => {
  await check("縦持ちでメグルの案内が終わってからろくろを始める", async page => {
    await page.evaluate(async () => {
      const { runRokuro } = await import("./js/minigames/rokuro.js");
      const host = document.createElement("div");
      host.style.cssText = "position:fixed;inset:0;z-index:2147482000";
      document.body.append(host);
      void runRokuro({ host, muted: true });
    });
    const frame = page.frameLocator(dt("rokuro-frame"));
    const guide = frame.locator(dt("activity-tutorial"));
    const snap = () => frame.locator("#board").evaluate(async () => (await import("./app.mjs")).snapshot());
    await frame.locator(dt("rokuro-tutorial-replay")).waitFor({ state: "attached" });
    await frame.locator("#start").tap();
    await guide.waitFor();
    assert.match(await guide.getAttribute("aria-label"), /瀬戸メグル/);
    const hole = guide.locator(dt("activity-tutorial-hole"));
    for (let step = 0; step < 8; step++) {
      // 初級はペダルを出さない。どの段も、見えている操作を照らす（動きの途中の幅で通らないよう、置いた結果を見る）
      assert.equal(await hole.getAttribute("data-empty"), "false", `${step + 1}段目の照らす所が画面に無い`);
      assert.doesNotMatch(await guide.getAttribute("data-target") ?? "", /pedal/, "初級ではペダルを照らさない");
      if (step < 7) await guide.locator(dt("activity-tutorial-next")).tap();
    }
    assert((await hole.boundingBox())?.width > 10);
    assert.equal((await snap()).time, 0, "メグルの説明中はろくろの持ち時間を使わない");
    await guide.locator(dt("activity-tutorial-go")).tap();
    assert.equal((await snap()).phase, "play");
    await frame.locator("#help").tap();
    await frame.locator(dt("rokuro-tutorial-replay")).tap();
    await guide.waitFor();
    const before = (await snap()).time;
    await guide.locator(dt("activity-tutorial-next")).tap();
    assert.equal((await snap()).time, before, "遊び方から聞き直しても時計は一時停止のまま");
    await guide.locator(dt("activity-tutorial-skip")).tap();
    assert(await frame.locator("#howto").isVisible());
    await frame.locator("#howto-close").tap();
    await frame.locator("#exit").tap();
    await page.locator(dt("rokuro-frame")).waitFor({ state: "detached" });
  }, { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  await check("縦持ちの中級ではメグルがペダルを照らす", async page => {
    await page.evaluate(async () => {
      const { runRokuro } = await import("./js/minigames/rokuro.js");
      const host = document.createElement("div");
      host.style.cssText = "position:fixed;inset:0;z-index:2147482000";
      document.body.append(host);
      void runRokuro({ host, muted: true, tiers: ["easy", "normal"], tier: "normal", cleared: ["easy"] });
    });
    const frame = page.frameLocator(dt("rokuro-frame"));
    const guide = frame.locator(dt("activity-tutorial"));
    await frame.locator(dt("rokuro-tutorial-replay")).waitFor({ state: "attached" });
    await frame.locator("#start").tap();
    await guide.waitFor();
    await guide.locator(dt("activity-tutorial-next")).tap();
    assert.equal(await guide.getAttribute("data-target"), ".pedal-track");
    assert.equal(await guide.locator(dt("activity-tutorial-hole")).getAttribute("data-empty"), "false", "中級のペダルが照らされていない");
    await guide.locator(dt("activity-tutorial-skip")).tap();
    await guide.waitFor({ state: "detached" });
  }, { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  await check("東京の地図から窯入れ、翌日の受け取りと装備", async page => {
    await page.evaluate(async () => {
      const core = await import("./js/core/state.js"), progress = await import("./js/chapters/ch3-progress.js");
      const s = core.newGame();
      Object.assign(s, { chapter: 3, phase: "daily", day: 34, slot: 0, money: 15000 });
      Object.assign(s.flags, { _elapsed_calendar: true, _ch1_cleared: true, _ch2_cleared: true, _lime_tut: 1,
        _ch3_opening_read: true, _ch3_rules_read: true, _ch3_registration_read: true, _ch2_region: "tokyo",
        _ch3_intro: { routeVersion: 3, startDay: 29, titleSeen: true, prologueStep: 4,
          stage: progress.chapterThreeScenes(s).findIndex(scene => scene.id === "ch3_naru_contact_before_tournament") } });
      Object.assign(core.config, { mute: true, textSpeed: 4 });
      core.saveConfig(); core.save();
    });
    await loadSlot(page);
    await mapAt(page, 34, 0);
    await visit(page);
    await page.locator('.cutin[data-char="meguru"]').waitFor();
    await playRokuro(page);
    const frame = page.frameLocator(dt("rokuro-frame"));
    await frame.locator("#exit").click();
    await mapAt(page, 34, 0);
    const first = await stateOf(page);
    assert(first.flags._intro_meguru && first.met.meguru);
    assert.equal(first.money, 15000);
    assert.equal(first.flags._rokuro_pending, undefined);

    // 操作だけを自動操縦に切り替え、本編と同じ iframe から「これにする」を送る。
    await page.route("**/previews/rokuro/index.html?*", route => {
      const url = new URL(route.request().url());
      url.searchParams.set("pilot", "auto"); url.searchParams.set("shape", "hira"); url.searchParams.set("rate", "4");
      return route.fulfill({ status: 302, headers: { location: url.href } });
    }, { times: 1 });
    await visit(page);
    await playRokuro(page);
    // 自動操縦（pilot=auto・rate=4）の所要時間は端末の描画速度で大きく変わる（1コマの進み幅に上限があり、
    // 低速な端末では実時間比で遅れる）。30秒では CI の低速ランナーで結果に届かないことがある（#4752 の切り分け）。
    await frame.locator("#keep").click({ timeout: 90000 });
    await mapAt(page, 34, 1);
    const fired = await stateOf(page);
    assert.equal(fired.money, 12000);
    assert.equal(fired.flags._rokuro_plays, 1);
    assert.equal(fired.flags._rokuro_pending.shape, "hira");
    assert.equal(fired.flags._rokuro_pending.readyDay, 35);
    // はじめは初級だけが選べる。自動操縦の器は評価B以上なので、初級のクリアを窯入れと一緒に記録する（火種は上級だけ）
    assert.equal(fired.flags._rokuro_pending.tier, "easy");
    assert.deepEqual(fired.growth.playTiers.rokuro, { cleared: ["easy"], last: "easy" });
    assert.notEqual(fired.growth.rewards?.["rokuro-hard"], true);
    assert(!fired.owned.includes("rokuro_hira"));
    await visit(page);
    await mapAt(page, 34, 1);
    await loadSlot(page);
    await mapAt(page, 34, 1);
    assert.deepEqual((await stateOf(page)).flags._rokuro_pending, fired.flags._rokuro_pending);

    await visit(page, "ch3_tokyo_room");
    await mapAt(page, 35, 0);
    await visit(page);
    await page.locator(dt("rokuro-equip")).click();
    await mapAt(page, 35, 0);
    await loadSlot(page);
    await mapAt(page, 35, 0);
    const kept = await stateOf(page);
    assert.equal(kept.money, 12000);
    assert.equal(kept.flags._rokuro_pending, undefined);
    assert.equal(kept.flags._rokuro_pieces.hira.grade, fired.flags._rokuro_pending.grade);
    assert.deepEqual(kept.owned.filter(id => id === "rokuro_hira"), ["rokuro_hira"]);
    assert.equal(kept.equip.bowl, "rokuro_hira");

    const gear = await page.evaluate(async () => {
      const { newSession } = await import("./js/craft/session.js");
      const { temperatureBands, equipSpecOf } = await import("./js/craft/temperature-model.js");
      const { buildThermometer } = await import("./js/craft/thermometer.js");
      const { steamTemperatureRange } = await import("./js/craft/conditions.js");
      const { equipmentProductArt } = await import("./js/daily/shop.js");
      const { makingUrl } = await import("./js/core/data.js");
      const { hagalSpec } = await import("./previews/rokuro/model.mjs");
      const cs = newSession("rehearsal");
      const spec = equipSpecOf(cs.equip.bowl, cs.rokuroPieces), expected = hagalSpec({ shape: "hira", ...cs.rokuroPieces.hira });
      const steam = session => { const r = steamTemperatureRange(session, 180); return r.high - r.low; };
      const standard = { ...cs, equip: { ...cs.equip, bowl: "silicone_bowl" } };
      const insight = { ...standard, steamPrediction: { ...standard.steamPrediction, precision: standard.steamPrediction.precision + 1/9 } };
      const thermo = buildThermometer({ cs }), glaze = thermo.root.querySelector(".rokuro-glaze");
      thermo.update(.2); const cold = glaze.style.getPropertyValue("--glaze-heat");
      thermo.update(.85);
      const art = equipmentProductArt(cs.equip.bowl), artImage = art?.querySelector("img");
      if (artImage) await artImage.decode();
      return { capacity: spec.capacity, width: spec.widthFactor, expected: expected.widthFactor,
        relative: temperatureBands(cs).equipWidth / temperatureBands(standard).equipWidth,
        forecast: steam(cs), standard: steam(standard), insight: steam(insight), cold, hot: glaze.style.getPropertyValue("--glaze-heat"),
        art: { id: art?.dataset.productArt, src: artImage?.src, width: artImage?.naturalWidth, height: artImage?.naturalHeight, finish: art?.style.filter },
        expectedArt: new URL(makingUrl("bowl_empty_clay.png"), document.baseURI).href };
    });
    assert.equal(gear.capacity, 13);
    assert.equal(gear.width, gear.expected);
    assert(Math.abs(gear.relative - gear.expected) < 1e-9);
    assert(gear.forecast < gear.standard && Math.abs(gear.forecast - gear.insight) < 1e-9);
    assert.equal(Number(gear.cold), 0); assert.equal(Number(gear.hot), 1);
    assert.equal(gear.art.id, "rokuro_hira");
    assert.equal(gear.art.src, gear.expectedArt, "The workshop bowl uses the straight-family base image");
    assert.equal(gear.art.finish, "saturate(1.2) brightness(1.2)");
    assert(gear.art.width > 0 && gear.art.height > 0, "The workshop bowl image decodes successfully");
  });

  await check("上級を初めてクリアして窯に入れると火種1つ", async page => {
    await turbo(page);
    await page.route("**/previews/rokuro/index.html?*", route => {
      const url = new URL(route.request().url());
      url.searchParams.set("pilot", "auto"); url.searchParams.set("shape", "wan"); url.searchParams.set("rate", "4");
      return route.fulfill({ status: 302, headers: { location: url.href } });
    }, { times: 1 });
    await page.evaluate(async () => {
      const core = await import("./js/core/state.js");
      const { visitWorkshop } = await import("./js/daily/rokuro-workshop.js");
      const s = core.newGame();
      Object.assign(s, { chapter: 3, day: 34, slot: 0, money: 3000 });
      Object.assign(s.flags, { _ch2_region: "tokyo", _intro_meguru: true, _rokuro_guided: true });
      s.met.meguru = true;
      s.growth = { ...s.growth, playTiers: { rokuro: { cleared: ["easy", "normal"] } } };
      window.kilnVisit = visitWorkshop();
    });
    await playRokuro(page);
    const src = await page.locator(dt("rokuro-frame")).getAttribute("src");
    const query = new URL(src, "http://x").searchParams;
    assert.equal(query.get("tiers"), "easy,normal,hard", "中級までクリア済みなら上級まで選べる");
    assert.equal(query.get("tier"), "hard", "開いている中でいちばん上の段から");
    assert.equal(query.get("cleared"), "easy,normal");
    await page.frameLocator(dt("rokuro-frame")).locator("#keep").click({ timeout: 90000 });
    assert.equal(await page.evaluate(() => window.kilnVisit), true);
    const s = await stateOf(page);
    assert.equal(s.flags._rokuro_pending.tier, "hard");
    assert.deepEqual(s.growth.playTiers.rokuro, { cleared: ["easy", "normal", "hard"], last: "hard" });
    assert.equal(s.growth.rewards["rokuro-hard"], true, "上級クリアの火種");
    assert.equal(s.money, 0);
  });

  await check("体験料と中断、第5章での受け取り", async page => {
    await turbo(page);
    await page.evaluate(async () => {
      const core = await import("./js/core/state.js");
      const { visitWorkshop } = await import("./js/daily/rokuro-workshop.js");
      const s = core.newGame();
      Object.assign(s, { chapter: 3, day: 34, slot: 0, money: 2999 });
      Object.assign(s.flags, { _ch2_region: "tokyo", _intro_meguru: true, _rokuro_guided: true });
      s.met.meguru = true;
      window.visitKiln = visitWorkshop;
      window.kilnVisit = visitWorkshop();
    });
    assert(await page.locator(dt("rokuro-play")).isDisabled());
    await page.locator(dt("rokuro-back")).click();
    assert.equal(await page.evaluate(() => window.kilnVisit), false);
    const poor = await stateOf(page);
    assert.equal(poor.money, 2999);
    assert.equal(poor.flags._rokuro_plays, undefined);

    await page.evaluate(() => { window.__remake.state.money = 3000; window.kilnVisit = window.visitKiln(); });
    await playRokuro(page);
    const frame = page.frameLocator(dt("rokuro-frame"));
    await frame.locator("#start").waitFor();
    const result = { type: "rokuro-result", version: 2, shape: "tsutsu", grade: "S", score: 98, evenness: .9, tier: "hard", clears: ["hard"] };
    await page.evaluate(data => window.postMessage(data, location.origin), result);
    await frame.locator("#exit").click();
    assert.equal(await page.evaluate(() => window.kilnVisit), false, "結果は工房のフレームからだけ受け取る");
    await page.evaluate(() => { window.kilnVisit = window.visitKiln(); });
    await playRokuro(page);
    await frame.locator("#start").waitFor();
    await page.evaluate(async () => { (await import("./js/core/state.js")).newGame(); });
    assert.equal(await page.evaluate(() => window.kilnVisit), false);
    assert.equal(await page.locator(dt("rokuro-frame")).count(), 0);

    await page.evaluate(async () => {
      const core = await import("./js/core/state.js"), tokyo = await import("./js/chapters/ch5-tokyo.js");
      const s = core.state;
      Object.assign(s, { chapter: 5, day: 80, slot: 1, money: 1000 });
      Object.assign(s.flags, { _ch2_region: "tokyo", _intro_meguru: true, _rokuro_guided: true,
        _rokuro_pending: { shape: "tsutsu", grade: "A", warped: true, readyDay: 40 } });
      const spot = tokyo.tokyoSpotsNow(s).find(item => item.id === "ch5_tokyo_kumogama");
      window.kilnVisit = tokyo.performTokyoSpot(spot);
    });
    await page.locator(dt("rokuro-store")).click();
    const action = await page.evaluate(() => window.kilnVisit);
    assert.equal(action.used, false);
    const received = await stateOf(page);
    assert.deepEqual([received.day, received.slot, received.money], [80, 1, 1000]);
    assert(received.owned.includes("rokuro_tsutsu"));
    assert.deepEqual(received.flags._rokuro_pieces.tsutsu, { grade: "A", tier: "normal", warped: true }, "段のない古い窯の器は中級として残す");
    assert.equal(await page.evaluate(async () => (await import("./js/chapters/ch5-tokyo.js"))
      .tokyoSpotsNow().some(item => item.id === "ch5_tokyo_kumogama")), false);
  });
});
