import assert from "node:assert/strict";
import { baseURL, pickMapPin, suite } from "./support.mjs";

const dt = id => `[data-test="${id}"]`;
const phone = { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true };
const shortPhone = { ...phone, viewport: { width: 320, height: 568 } };
const workshop = "ch3_tokyo_kumogama";
const stateOf = page => page.evaluate(() => structuredClone(window.__remake.state));
const turbo = page => page.evaluate(async () => {
  const { vnTest } = await import("./js/vn/engine.js");
  vnTest.turbo = true;
  vnTest.choose = () => 0;
});

async function loadSlot(page) {
  await page.reload();
  await page.locator("#boot").waitFor({ state: "detached" });
  await page.locator('.vt-tt-ready [data-test="vt-title-continue"]').tap();
  await turbo(page);
}
async function visit(page, id = workshop) {
  await pickMapPin(page, id);
  await page.locator(dt("vt-a")).tap();
}
// 工房の iframe は、ガイドの準備が済むまで inert（押しても届かない）。遅い端末では、
// 先に押すと「←」や「これにする」が捨てられるので、受け付けるようになってから操作する。
async function playRokuro(page) {
  await page.locator(dt("vt-rokuro-play")).tap();
  const frame = page.locator(`body > ${dt("rokuro-frame")}:not([inert])`);
  await frame.waitFor({ timeout: 60000 });
  const { width, height } = page.viewportSize();
  assert.deepEqual(await frame.boundingBox(), { x: 0, y: 0, width, height }, "画面全体を使う");
  assert.deepEqual(await frame.evaluate(node => {
    const stage = document.getElementById("stage");
    return [node.contentWindow.innerWidth, node.contentWindow.innerHeight, stage.getClientRects().length, stage.dataset.portraitScene || ""];
  }), [width, height, 0, ""], "ろくろは端末の縦寸法で開き、背後の舞台を起こさない");
}
const mapAt = (page, day, slot) => page.waitForFunction(([day, slot]) => window.__remake?.state?.day === day
  && window.__remake.state.slot === slot && document.querySelector('.vt-shell[data-scene="map"] [data-test="vt-pin-ch3_tokyo_park"]')
  && !document.querySelector("#modal.show"), [day, slot], { timeout: 30000 });

async function enterWorkshop(page) {
  await page.evaluate(async () => {
    const core = await import("./js/core/state.js"), progress = await import("./js/chapters/ch3-progress.js");
    const s = core.newGame();
    Object.assign(s, { chapter: 3, phase: "daily", day: 34, slot: 0, money: 15000 });
    Object.assign(s.flags, { _elapsed_calendar: true, _vertical_map_tutorial_done: true, _award_tutorial: 4, _ch1_cleared: true, _ch2_cleared: true, _lime_tut: 1,
      _ch3_opening_read: true, _ch3_rules_read: true, _ch3_registration_read: true, _ch2_region: "tokyo",
      _ch3_intro: { routeVersion: 3, startDay: 29, titleSeen: true, prologueStep: 4,
        stage: progress.chapterThreeScenes(s).findIndex(scene => scene.id === "ch3_naru_contact_before_tournament") } });
    Object.assign(core.config, { mute: true, textSpeed: 4 });
    core.saveConfig(); core.save();
  });
  await loadSlot(page);
  await mapAt(page, 34, 0);
  await visit(page);
  await page.locator('.vt-cv[data-char="meguru"]').waitFor();
}

// 同じ端末で工房を開き直す。初級の案内を見たかどうかは実際の操作で残し、段の解放だけを渡す。
async function openWheel(page, tier, cleared) {
  await page.evaluate(async ({ tier, cleared }) => {
    const { runRokuro } = await import("./js/minigames/rokuro.js");
    void runRokuro({ host: document.body, muted: true, tier, cleared });
  }, { tier, cleared });
  await page.locator(`${dt("rokuro-frame")}:not([inert])`).waitFor();
  const frame = page.frameLocator(dt("rokuro-frame"));
  assert.equal(await frame.locator("#board").getAttribute("data-tier"), tier);
  return frame;
}

async function leaveWheel(page) {
  await page.frameLocator(dt("rokuro-frame")).locator("#exit").tap();
  await page.locator(dt("rokuro-frame")).waitFor({ state: "detached" });
}

async function checkFirstPedal(page, dismiss) {
  const frame = await openWheel(page, "easy", ["easy"]);
  const guide = frame.locator(dt("activity-tutorial"));
  const snap = () => frame.locator("#board").evaluate(async () => (await import("./app.mjs")).snapshot());
  await frame.locator("#tier-select").tap();
  await frame.locator(dt("rokuro-tier-normal")).tap();
  await frame.locator("#start").tap();
  await guide.waitFor();
  assert.equal(await guide.getAttribute("data-target"), ".pedal-track");
  assert.equal(await guide.locator(dt("activity-tutorial-hole")).getAttribute("data-empty"), "false");
  assert(await guide.locator(dt("activity-tutorial-go")).isVisible(), "初級の後はペダル1枚だけ");
  assert.equal((await snap()).time, 0);
  await guide.locator(dt(`activity-tutorial-${dismiss}`)).tap();
  assert.equal((await snap()).phase, "play");
  await leaveWheel(page);

  const hard = await openWheel(page, "hard", ["easy", "normal"]);
  await hard.locator("#start").tap();
  const replay = hard.locator(dt("activity-tutorial"));
  assert.equal(await replay.count(), 0, "手動の案内は上級で繰り返さない");
  assert(await hard.locator("#pedal").isVisible());
  const hasCurtain = () => hard.locator("#board").evaluate(board => getComputedStyle(board, "::after").content !== "none");
  await hard.locator("#help").tap();
  assert(await hasCurtain(), "手びきの背景を暗くする");
  await hard.locator(dt("rokuro-tutorial-replay")).tap();
  await replay.waitFor();
  assert.equal(await replay.getAttribute("data-target"), "#lamps", "手びきからは全工程を最初から読める");
  await replay.locator(dt("activity-tutorial-next")).tap();
  assert.equal(await replay.getAttribute("data-target"), ".pedal-track");
  assert(!await hasCurtain(), "再読中は手びきの幕でペダルの金の帯を暗くしない");
  await replay.locator(dt("activity-tutorial-skip")).tap();
  assert(await hasCurtain(), "手びきに戻ったら背景の幕も戻す");
  await hard.locator("#howto-close").tap();
  assert(!await hasCurtain(), "手びきを閉じれば幕も消える");
  await leaveWheel(page);
}

await suite("rokuro-workshop", async check => {
  await check("縦持ちでメグルの案内が終わってからろくろを始める", async page => {
    const device = await page.context().newCDPSession(page);
    const insets = { top: 47, bottom: 34 };
    await device.send("Emulation.setSafeAreaInsetsOverride", { insets });
    await page.evaluate(async () => {
      const { runRokuro } = await import("./js/minigames/rokuro.js");
      void runRokuro({ host: document.body, muted: true });
    });
    const frame = page.frameLocator(dt("rokuro-frame"));
    const guide = frame.locator(dt("activity-tutorial"));
    const snap = () => frame.locator("#board").evaluate(async () => (await import("./app.mjs")).snapshot());
    await frame.locator(dt("rokuro-tutorial-replay")).waitFor({ state: "attached" });
    const { y, height } = await frame.locator("#board").boundingBox();
    assert.equal(y, insets.top, "ノッチの余白は親と子で二重に取らない");
    assert.equal(y + height, phone.viewport.height - insets.bottom, "ホームバーの直前まで使う");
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
    await checkFirstPedal(page, "go");
  }, phone);

  await check("初級をスキップしても中級の手動ペダルを一度だけ案内する", async page => {
    const frame = await openWheel(page, "easy", []);
    await frame.locator("#start").tap();
    await frame.locator(dt("activity-tutorial-skip")).tap();
    await leaveWheel(page);
    await checkFirstPedal(page, "skip");
  }, shortPhone);

  await check("旧版の既読があれば初級は繰り返さずペダルだけを案内する", async page => {
    await page.evaluate(() => localStorage.setItem("suien_activity_tutorial_rokuro", "1"));
    const frame = await openWheel(page, "easy", []);
    await frame.locator("#start").tap();
    assert.equal(await frame.locator(dt("activity-tutorial")).count(), 0);
    await leaveWheel(page);
    await checkFirstPedal(page, "go");
  }, shortPhone);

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
    assert.equal(await page.evaluate(() => localStorage.getItem("suien_activity_tutorial_rokuro_pedal")), "1");
  }, phone);

  await check("cold-rokuro-module-retry", async page => {
    await page.addInitScript(() => Object.defineProperty(navigator.connection, "saveData", { value: true }));
    await enterWorkshop(page);
    await page.route("**/previews/rokuro/app.mjs", route => route.fulfill({ status: 503 }), { times: 1 });
    await page.locator(dt("vt-rokuro-play")).tap();
    await page.locator(".vt-notice", { hasText: "ろくろを読み込めませんでした" }).waitFor();
    await mapAt(page, 34, 0);
    assert.equal(await page.locator(dt("rokuro-frame")).count(), 0);
    const after = await stateOf(page);
    assert.equal(after.money, 15000);
    assert.equal(after.flags._rokuro_pending, undefined);
    await visit(page);
    await playRokuro(page);
    await page.frameLocator(dt("rokuro-frame")).locator("#exit").tap();
    await mapAt(page, 34, 0);
  }, { ...shortPhone, ignoreFailedResource: failure => /^503 .*\/previews\/rokuro\/app\.mjs$/.test(failure) });

  await check("東京の地図から窯入れ、翌日の受け取りと装備", async page => {
    await enterWorkshop(page);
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
    await page.locator(dt("vt-rokuro-equip")).tap();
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
      const { mixBowlPreview, packingBowlPreview } = await import("./js/craft/art.js");
      const { makingArtUrl } = await import("./js/core/making-art.js");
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
      const glazeImages = [...glaze.querySelectorAll("img")];
      const vessels = [mixBowlPreview(cs, 0), mixBowlPreview(cs, 12), packingBowlPreview(cs, "firm")].map(view => {
        const bowl = view.querySelector(".art");
        return { src: bowl.style.backgroundImage, leaves: bowl.firstElementChild?.style.backgroundImage || "" };
      });
      await Promise.all([artImage, ...glazeImages].map(image => image.decode()));
      return { capacity: spec.capacity, width: spec.widthFactor, expected: expected.widthFactor,
        relative: temperatureBands(cs).equipWidth / temperatureBands(standard).equipWidth,
        forecast: steam(cs), standard: steam(standard), insight: steam(insight), cold, hot: glaze.style.getPropertyValue("--glaze-heat"),
        art: { id: art?.dataset.productArt, src: artImage?.src, width: artImage?.naturalWidth, height: artImage?.naturalHeight, finish: art?.style.filter },
        glaze: glazeImages.map(image => image.src), offsets: glazeImages.map(image => [image.style.left, image.style.top]), vessels,
        expectedArt: [expected.art.cool, expected.art.hot].map(makingArtUrl) };
    });
    assert.equal(gear.capacity, 13);
    assert.equal(gear.width, gear.expected);
    assert(Math.abs(gear.relative - gear.expected) < 1e-9);
    assert(gear.forecast < gear.standard && Math.abs(gear.forecast - gear.insight) < 1e-9);
    assert.equal(Number(gear.cold), 0); assert.equal(Number(gear.hot), 1);
    assert.equal(gear.art.id, "rokuro_hira");
    assert.equal(gear.art.src, gear.expectedArt[0], "装備した器と焼き上がり見本の形・釉薬が一致する");
    assert.deepEqual(gear.glaze, gear.expectedArt, "温度計にもその器の藍と朱を重ねる");
    assert.deepEqual(gear.offsets, [["0%", "0%"], ["0%", "-100%"]], "示温釉は同じ向きの2コマを重ねる");
    assert.deepEqual([gear.art.width, gear.art.height], [320, 640], "静止表示は同じ解像度の藍・朱2コマだけ");
    assert.match(gear.art.src, /\/rokuro\/still\/blender-hagal-hira\.webp$/);
    assert.equal(gear.art.finish, "", "焼き上がりの色はフィルターで変えない");
    assert(gear.vessels.every(({ src }) => src.includes("blender-hagal-hira.webp")), "配合・詰め方でも同じ平ハガル");
    assert.equal(gear.vessels[0].leaves, "");
    assert.match(gear.vessels[1].leaves, /bowl_packed_clay_normal/);
    assert.match(gear.vessels[2].leaves, /bowl_packed_clay_firm/);
    assert(gear.art.width > 0 && gear.art.height > 0, "The workshop bowl image decodes successfully");
  }, phone);

  await check("上級を初めてクリアして窯に入れると120 EXP", async page => {
    await turbo(page);
    await page.route("**/previews/rokuro/index.html?*", route => {
      const url = new URL(route.request().url());
      url.searchParams.set("pilot", "auto"); url.searchParams.set("shape", "wan"); url.searchParams.set("family", "phunnel"); url.searchParams.set("rate", "4");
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
    assert.equal(s.flags._rokuro_pending.family, "phunnel");
    const inspected = await page.evaluate(async () => {
      const { collectRokuro } = await import("./js/core/rokuro.js");
      const { buildThermometer } = await import("./js/craft/thermometer.js");
      const { packingBowlPreview } = await import("./js/craft/art.js");
      const copy = structuredClone(window.__remake.state);
      copy.day++;
      if (!collectRokuro(copy, true)) return null;
      const cs = { equip: copy.equip, mixInfo: { total: 15 }, steamSeconds: 360 };
      const glaze = buildThermometer({ cs }).root.querySelector(".rokuro-glaze");
      const bowl = packingBowlPreview(cs, "normal").querySelector(".art");
      return { id: cs.equip.bowl, family: glaze.dataset.family, src: bowl.style.backgroundImage,
        mask: bowl.querySelector("i").style.maskImage, kept: copy.flags._rokuro_pieces.wan_phunnel.tier };
    });
    assert.equal(inspected.id, "rokuro_wan_phunnel");
    assert.equal(inspected.family, "phunnel");
    assert.equal(inspected.kept, "hard");
    assert.match(inspected.src, /blender-hagal-wan_phunnel\.webp/);
    assert(inspected.mask && inspected.mask !== "none", "葉面から中央の突起を除く");
    assert.deepEqual(s.growth.playTiers.rokuro, { cleared: ["easy", "normal", "hard"], last: "hard" });
    assert.equal(s.growth.rewards["rokuro-hard"], true, "上級クリアの記録");
    assert.equal(s.growth.today.learned.minigame, 120);
    assert.equal(s.money, 0);
  }, phone);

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
    await page.locator(dt("vt-rokuro-play")).waitFor();
    assert(await page.locator(dt("vt-rokuro-play")).isDisabled());
    await page.locator(dt("vt-rokuro-back")).tap();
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
    await page.locator(dt("vt-rokuro-store")).tap();
    const action = await page.evaluate(() => window.kilnVisit);
    assert.equal(action.used, false);
    const received = await stateOf(page);
    assert.deepEqual([received.day, received.slot, received.money], [80, 1, 1000]);
    assert(received.owned.includes("rokuro_tsutsu"));
    assert.deepEqual(received.flags._rokuro_pieces.tsutsu, { grade: "A", tier: "normal", warped: true }, "段のない古い窯の器は中級として残す");
    assert.equal(await page.evaluate(async () => (await import("./js/chapters/ch5-tokyo.js"))
      .tokyoSpotsNow().some(item => item.id === "ch5_tokyo_kumogama")), false);
  }, shortPhone);
}, { isMobile: false, hasTouch: false, entry: new URL("?look=vertical&verticalOnly=1", baseURL).href, readySelector: dt("vt-title-new") });
