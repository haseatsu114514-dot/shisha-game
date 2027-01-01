// #3514: LOAD直後、会話より先にモーダルが出る再開でも、タイトル画面がモーダルの背後に残らない。
import assert from "node:assert/strict";
import { baseURL, sourceStageSuite } from "./support.mjs";

const entry = new URL("?look=vertical&verticalOnly=1", baseURL).href;
const readySelector = '.vt-tt-ready [data-test="vt-title-new"]';
const phone = { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true };

async function resumeDay2(page, { pendingSpin = false } = {}) {
  await page.evaluate(async pendingSpin => {
    const core = await import("./js/core/state.js");
    const state = core.newGame();
    Object.assign(state, { phase: "daily", day: 2, slot: 0 });
    state.flags._ch1_opening = { introDone: true, oneesanDone: true };
    if (pendingSpin) {
      // つむぎの初日の会話を読み終え、パッキーの説明中に中断した保存。地図・会話より先に説明が開く。
      Object.assign(state.flags, {
        _tsumugi_contest_research: true, _c_station_registered: true,
        pakki_app_installed: true, _pakki_first_spin_pending: true,
      });
      state.reel.installed = true;
    }
    core.save();
    // 別タブで保存された時と同じ経路で、表示中のタイトルにセーブを反映する。
    window.dispatchEvent(new StorageEvent("storage", { key: core.SAVE_KEY }));
  }, pendingSpin);
  const resume = page.locator('[data-test="vt-title-continue"]');
  await resume.getByText(/DAY 2/).waitFor();
  assert.equal(await page.locator("#screen .title-menu").count(), 0);
  await resume.tap();
}

async function assertTitleCleared(page) {
  assert.notEqual(await page.locator("body").getAttribute("data-screen"), "title");
  assert.equal(await page.locator('#screen [data-vertical-title], #screen .title, [data-test="vt-title"], [data-test="vt-title-dialog-art"]').count(), 0);
}

await sourceStageSuite("resume-modal-title-cleared", async check => {
  await check("LOAD直後の最初のモーダルの背後にタイトルが無い", async page => {
    await resumeDay2(page, { pendingSpin: true });
    const intro = page.locator('[data-test="reel-intro"]');
    await intro.getByText("01 / 02").waitFor();
    await assertTitleCleared(page);
    await intro.locator('[data-test="reel-intro-next"]').tap();
    await intro.getByText("02 / 02").waitFor();
    await assertTitleCleared(page);
  }, phone);

  await check("初日の会話が未読の旧セーブもタイトルを片付けてから会話に戻る", async page => {
    await resumeDay2(page);
    await page.locator('[data-test="vt-text"]').filter({ hasText: /\S/ }).waitFor();
    await assertTitleCleared(page);
  }, phone);
}, { entry, readySelector });
