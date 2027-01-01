// 試遊ページの起動（js/page-boot.js）。2026-11-11 オーナー「試遊リンクだと過去の仕様になってしまうので、最新版を本編同様遊べるようにして欲しい」。
// 公開版で古い版の HTML がキャッシュから出ても、build.json で最新を確かめて版付きの URL で開き直し、ページの本体は
// js-<版>/ から読む（古いモジュールが混ざらない）。遊んでいる途中に新しい版が出たら、勝手に読み直さずタブへ戻った時に知らせる。
// 公開版のふりは、HTML の版の meta を書き換え、js-<版>/ を js/ から配り、build.json に最新の版を返して作る。
import assert from "node:assert/strict";
import { sourceStageSuite, baseURL } from "./support.mjs";

const PAGES = [
  { file: "desert-ride.html", module: "desert-ride-page.js", ready: '[data-test="desert-page-start"]' },
  { file: "camel-race.html", module: "camel-race-page.js", ready: '[data-test="camel-menu-quick"]' },
  { file: "axe-throw.html", module: "axe-throw-page.js", ready: ".axe-menu" },
  { file: "ichidai.html", module: "ichidai-page.js", ready: '[data-test="ichi-menu-quick"]' },
  { file: "trpg-preview.html", module: "trpg/preview.js", ready: "#trpg-app [data-test]" },
  { file: "trpg-campaign-preview.html", module: "trpg/campaign-preview.js", ready: "#trpg-app [data-test]" },
];

/** 公開版のふり。served は版の付いていない URL で出す HTML の版（キャッシュに残った古い版）、latest.build は build.json の版。
 *  latest.delay（ミリ秒）があれば、build.json の最初の1回だけ返事を遅らせる（電波が弱い時）。built は公開日時。 */
async function publish(page, { served, latest, built = "" }) {
  const requests = [];
  page.on("request", request => requests.push(request.url()));
  let slow = latest.delay || 0;
  await page.route(/\/remake\/build\.json(\?.*)?$/, async route => {
    if (slow) { const wait = slow; slow = 0; await new Promise(resolve => setTimeout(resolve, wait)); }
    await route.fulfill({ json: { build: latest.build, builtAt: "2026-11-11 21:00" } }).catch(() => {}); // 遅らせた分は、ページ側が待ちきれず切っている
  });
  await page.route(/\/remake\/[\w-]+\.html(\?.*)?$/, async route => {
    const response = await route.fetch();
    const build = new URL(route.request().url()).searchParams.get("v") || served;
    const body = (await response.text()).replace('<meta name="suien-build" content="dev" data-built=""', `<meta name="suien-build" content="${build}" data-built="${built}"`);
    await route.fulfill({ response, body });
  });
  await page.route(/\/remake\/js-\w+\//, async route => {
    const response = await route.fetch({ url: route.request().url().replace(/\/remake\/js-\w+\//, "/remake/js/") });
    await route.fulfill({ response });
  });
  return requests;
}

// 本編と同じ Service Worker は公開版で登録するが、検査では通信の差し替えを素通りさせないよう止める
const noServiceWorker = { serviceWorkers: "block" };

await sourceStageSuite("page-boot", async check => {
  await check("versus-can-retry-a-missing-boot-script-without-losing-the-invite", async page => {
    const requests = await publish(page, { served: "abc1234", latest: { build: "abc1234" } });
    const entry = new URL("js-abc1234/versus/entry.js", baseURL).href;
    const boot = new URL("js/page-boot.js", baseURL).href;
    let missing;
    await page.route(boot, route => missing === boot ? route.fulfill({ status: 503 }) : route.continue());
    // ここでは入口までを検査。挑戦状の内容を解釈する前に URL を確かめる。
    await page.route(entry, route => missing === entry ? route.fulfill({ status: 503 }) :
      route.fulfill({ contentType: "text/javascript", body: "document.body.dataset.recovered = 'yes';" }));
    for (const [name, script, hash] of [
      ["boot", boot, "#ghost=1.test"],
      ["entry", entry, "#ghost=2.test"],
      ["room", entry, "#room=ABCD23"],
    ]) {
      missing = script;
      // ハッシュだけを替えると同じページ内の移動になり、起動をやり直さない。
      const url = new URL(`versus.html?look=vertical&test=${name}${hash}`, baseURL).href;
      await page.goto(url);
      await page.locator("#versus .sv-error").waitFor();
      const retry = page.getByRole("button", { name: "読み直す" });
      assert(await retry.evaluate(button => button === document.activeElement));
      missing = null;
      await retry.click();
      await page.locator('body[data-recovered="yes"]').waitFor({ state: "attached" });
      assert.equal(page.url(), url);
    }
    assert(!requests.some(url => url.endsWith("/js/versus/entry.js")), "混在を避けるため版なしの入口を読まない");
  }, {
    ...noServiceWorker, viewport: { width: 390, height: 844 },
    ignoreFailedResource: failure => /^503 .*\/remake\/(js\/page-boot|js-abc1234\/versus\/entry)\.js$/.test(failure),
  });

  await check("a-stale-trial-page-reopens-at-the-latest-build-and-reads-its-modules-from-that-build", async page => {
    const requests = await publish(page, { served: "old1111", latest: { build: "new2222" } });
    for (const spec of PAGES) {
      requests.length = 0;
      await page.goto(new URL(spec.file, baseURL).href);
      await page.waitForURL(url => url.searchParams.get("v") === "new2222");
      await page.locator(spec.ready).first().waitFor({ timeout: 30000 });
      assert.equal(await page.evaluate(() => window.SUIEN_BUILD), "new2222", `${spec.file}: the reopened page is the latest build`);
      assert(requests.some(url => url.endsWith(`/remake/js-new2222/${spec.module}`)), `${spec.file}: the page module comes from the build folder`);
      assert(!requests.some(url => url.includes(`/remake/js/${spec.module}`)), `${spec.file}: never the unversioned module, which a browser may hold from an older build`);
      assert(!requests.some(url => url.includes("/remake/js-old1111/")), `${spec.file}: nothing from the stale build`);
    }
  }, noServiceWorker);

  await check("an-up-to-date-page-plays-without-reloading-and-a-later-build-shows-an-update-note", async page => {
    const latest = { build: "new2222" };
    await page.clock.install();
    await publish(page, { served: "new2222", latest });
    await page.goto(new URL("desert-ride.html?course=ridge", baseURL).href);
    await page.locator('[data-test="desert-page-start"]').waitFor({ timeout: 30000 });
    assert.equal(new URL(page.url()).searchParams.get("v"), null, "an up-to-date page is not reopened");
    // 遊んでいる途中に新しい版が出ても、勝手に読み直さない。タブへ戻った時（1分以上たってから）に上で知らせる
    latest.build = "new3333";
    await page.clock.fastForward(61000);
    await page.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
    const note = page.locator('[data-test="update-go"]');
    await note.waitFor();
    assert.match(await note.innerText(), /新しい版が出ています/);
    assert.equal(new URL(page.url()).searchParams.get("v"), null, "the page is not reloaded on its own");
    await note.click();
    await page.waitForURL(url => url.searchParams.get("v") === "new3333" && url.searchParams.get("course") === "ridge");
    await page.locator('[data-test="desert-page-start"]').waitFor({ timeout: 30000 });
    assert.equal(await page.evaluate(() => window.SUIEN_BUILD), "new3333");
  }, noServiceWorker);

  // 2026-11-13 オーナー「単体のリンクをもらうと古いバージョンでゲーム版と違う時がある」（PV12・PV13）
  await check("a-published-trial-page-shows-its-build-like-the-title", async page => {
    await publish(page, { served: "new2222", latest: { build: "new2222" }, built: "2026-11-13 14:05" });
    for (const spec of PAGES) {
      await page.goto(new URL(spec.file, baseURL).href);
      await page.locator(spec.ready).first().waitFor({ timeout: 30000 });
      const tag = page.locator('[data-test="build-tag"]');
      await tag.waitFor({ state: "attached" });
      // 本編のタイトル右下と同じ書式。押せない（遊ぶ操作を邪魔しない）、画面の右下の隅
      assert.equal(await tag.innerText(), "ver. 2026-11-13 14:05 (new2222)", spec.file);
      const style = await tag.evaluate(node => { const r = node.getBoundingClientRect(); return { pointer: getComputedStyle(node).pointerEvents, right: innerWidth - r.right, bottom: innerHeight - r.bottom }; });
      assert.equal(style.pointer, "none", spec.file);
      assert(style.right >= 0 && style.right < 40 && style.bottom >= 0 && style.bottom < 40, `${spec.file}: ${JSON.stringify(style)}`);
    }
  }, noServiceWorker);

  await check("a-slow-version-check-plays-at-once-and-tells-of-a-newer-build-found-later", async page => {
    // 最初の確かめが3秒で返らない（電波が弱い）: 待たせずに今の版で遊ばせ、裏で確かめ直して新しい版を知らせる
    await publish(page, { served: "old1111", latest: { build: "new2222", delay: 4000 } });
    await page.goto(new URL("camel-race.html", baseURL).href);
    await page.locator('[data-test="camel-menu-quick"]').waitFor({ timeout: 30000 });
    assert.equal(await page.evaluate(() => window.SUIEN_BUILD), "old1111", "the page is not held back by the slow check");
    assert.equal(new URL(page.url()).searchParams.get("v"), null, "the page is not reopened on its own");
    const note = page.locator('[data-test="update-go"]');
    await note.waitFor({ timeout: 15000 });
    assert.match(await note.innerText(), /新しい版が出ています/);
    await note.click();
    await page.waitForURL(url => url.searchParams.get("v") === "new2222");
    await page.locator('[data-test="camel-menu-quick"]').waitFor({ timeout: 30000 });
    assert.equal(await page.evaluate(() => window.SUIEN_BUILD), "new2222");
  }, noServiceWorker);

  await check("the-local-dev-page-shows-no-build", async page => {
    // 手元（dev）は版を出さない（既存の検査・見本の画面を変えない）
    await page.locator('[data-test="desert-page-start"]').waitFor({ timeout: 30000 });
    assert.equal(await page.locator('[data-test="build-tag"]').count(), 0);
  }, noServiceWorker);

  await check("standalone-games-honor-the-saved-shake-and-flash-setting", async page => {
    const games = [
      { file: "desert-ride.html", start: "desert-page-start", root: "desert-ride" },
      { file: "camel-race.html", start: "camel-menu-quick", root: "camel-game" },
      { file: "axe-throw.html", start: "axe-start", root: "axe-game" },
      { file: "ichidai.html?kit=a&seed=801", start: "ichi-menu-quick", root: "ichi-vs" },
    ];
    for (const reduceShake of [true, false]) {
      await page.evaluate(value => {
        localStorage.setItem("suien_remake_config", JSON.stringify({ reduceShake: value, mute: true }));
      }, reduceShake);
      for (const { file, start, root } of games) {
        await page.goto(new URL(file, baseURL).href);
        if (root === "desert-ride") {
          assert.equal(await page.locator('[data-test="desert-page-reduce"]').isChecked(), reduceShake, file);
        }
        await page.locator(`[data-test="${start}"]`).click();
        const game = page.locator(`[data-test="${root}"]`);
        await game.waitFor({ state: "attached" });
        const reduced = root === "ichi-vs"
          ? await game.evaluate(node => node.classList.contains("is-still"))
          : await game.getAttribute("data-reduced-motion") === "true";
        assert.equal(reduced, reduceShake, file);
      }
    }
  }, { ...noServiceWorker, reducedMotion: "no-preference" });
}, { entry: new URL("desert-ride.html", baseURL).href, readySelector: '[data-test="desert-page-start"]' });
