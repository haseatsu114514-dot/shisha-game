// 通常の入口では、自動ブラウザでも旧設定を縦版へ移す。
import assert from "node:assert/strict";
import { suite } from "./support.mjs";

const PORTRAIT = { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true };
const CONFIG_KEY = "suien_remake_config";
const t = (id) => `[data-test="${id}"]`;
const look = (page) => page.evaluate(() => ({
  look: document.documentElement.dataset.look, choice: document.documentElement.dataset.lookChoice,
  saved: JSON.parse(localStorage.getItem("suien_remake_config") || "null"),
}));
async function titleReady(page) {
  await page.locator(t("vt-title-new")).waitFor({ timeout: 40000 });
  // 通常の入口は URL にオプションを付けずに縦だけで動く。旧設定からの移行も同様。
  assert.equal(await page.locator(t("title-new")).count(), 0, "横タイトルを生成しない");
  const stage = await page.locator("#stage").evaluate(node =>
    [node.getClientRects().length, node.getAnimations({ subtree: true }).length]);
  assert.deepEqual(stage, [0, 0], "タイトルの背後で共通舞台を描画しない");
}
/** CI のテスト用サーバーから通常配信と同じ HTML を受け取る。 */
async function asPlayer(page, saved) {
  const { origin, pathname } = new URL(page.url());
  await page.route(url => url.origin === origin && url.pathname === pathname, async route => {
    const response = await route.fetch();
    const body = (await response.text()).replace(" data-source-stage-fixture", "");
    await route.fulfill({ response, body });
  });
  await reopenWith(page, saved);
}
async function reopenWith(page, saved) {
  await page.evaluate(([key, value]) => {
    if (value === undefined) localStorage.removeItem(key); else localStorage.setItem(key, JSON.stringify(value));
  }, [CONFIG_KEY, saved]);
  await page.reload();
  await titleReady(page);
}

await suite("look-default", async (check) => {
  await check("source-stage-is-available-for-regression-tests", async (page) => {
    assert.equal(await page.evaluate(() => navigator.webdriver), true, "この検査は自動操作のブラウザで動く");
    const state = await look(page);
    assert.deepEqual([state.look, state.choice], ["classic", "classic"], "テスト用サーバーでは共通の舞台を検査できる");
    await page.locator(t("title-config")).click();
    assert.equal(await page.locator(t("cfg-look")).count(), 0);
  });

  await check("automation-uses-portrait-even-with-legacy-urls", async (page) => {
    await asPlayer(page, { look: "classic", lookVersion: 3, bgmVolume: 0.2 });
    assert.equal(await page.evaluate(() => navigator.webdriver), true);
    for (const query of ["?look=classic", "?look=neo", "?verticalOnly=0", "?look=neo&verticalOnly=false"]) {
      await page.goto(new URL(query, page.url()).href);
      await titleReady(page);
      const state = await look(page);
      assert.deepEqual([state.look, state.choice, state.saved.look, state.saved.lookVersion, state.saved.bgmVolume],
        ["vertical", "vertical", "vertical", 4, 0.2]);
    }
    const shell = page.locator('.vt-shell[data-scene="title"]');
    await shell.waitFor();
    const box = await shell.boundingBox();
    assert(box.height > box.width);
    assert.equal(await page.locator("#rotate-hint").isVisible(), false);
    const viewport = await page.locator("body").boundingBox();
    assert(Math.abs(viewport.width - box.width) <= 1, "PCの本編も縦の外枠と同じ幅に収まる");
    await page.locator(t("vt-title-config")).click();
    await page.locator('.vt-shell[data-scene="sheet"]').waitFor();
    assert.equal(await page.locator(t("cfg-look")).count(), 0);
    assert.equal(await page.locator(t("sheet-cfg-look")).count(), 0);
  });

  // URL に様式を指定せず、保存された設定だけで移行を確認する。
  await check("saved-look-migrates-once", async (page) => {
    await asPlayer(page, { look: "classic" });
    assert.equal((await look(page)).choice, "vertical", "既定のまま旧版だった端末は一度だけ縦画面へ（LK24）");
    await reopenWith(page, { look: "classic", lookVersion: 2 });
    assert.equal((await look(page)).choice, "vertical", "LK23 の既定だった旧版も一度だけ縦画面へ（LK24）");
    await reopenWith(page, { look: "classic", lookVersion: 3 });
    assert.equal((await look(page)).look, "vertical", "以前に旧版を選んだ端末も縦に移る");
    await reopenWith(page, { look: "retro" });
    assert.equal((await look(page)).choice, "vertical", "廃止した DS風のセーブは既定へ戻す");
    await reopenWith(page, { look: "neo", bgmVolume: 0.2 });
    const state = await look(page);
    assert.equal(state.choice, "vertical", "新版を選んでいた端末は既定（縦画面）へ移す（LK24）");
    // ほかの設定は移行で変えない
    assert.equal(await page.evaluate(async () => (await import("./js/core/state.js")).config.bgmVolume), 0.2);
  }, PORTRAIT);

  await check("player-default-vertical-applies-to-every-chapter", async (page) => {
    await asPlayer(page, undefined);
    // 既定の縦画面は、どの章でも縦画面で表示する（VPN17。第1章から作り、第2章以降の日常パートへ広げた）。
    for (const chapter of [2, 3, 4, 5, 1]) {
      await page.evaluate(async (chapter) => {
        const core = await import("./js/core/state.js");
        if (!core.state) core.newGame();
        core.state.chapter = chapter; document.body.dataset.screen = "daily";
      }, chapter);
      await page.waitForTimeout(650);
      const state = await look(page);
      assert.deepEqual([state.look, state.choice], ["vertical", "vertical"], `第${chapter}章も縦画面`);
    }
  }, PORTRAIT);
});
