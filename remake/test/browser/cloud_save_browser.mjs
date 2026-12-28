// クラウド保存は「使う人だけ・セーブしたときだけ送る」（2026-12-12 オーナー指示・CLS01〜03）。
// Firebase の SDK はテスト用の小さな偽物に差し替え、どの時点で読み込み、いつ送るかだけを確かめる（本物の通信はしない）。
import assert from "node:assert/strict";
import { baseURL, sourceStageSuite } from "./support.mjs";

const SESSION_KEY = "suien_cloud_save_enabled";
const CONFIG = { apiKey: "test", authDomain: "example.invalid", projectId: "test", appId: "test", guestBackup: true };
const portraitEntry = new URL(baseURL);
portraitEntry.searchParams.set("look", "vertical");
const portrait = { pageEntry: portraitEntry.href, viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true };

// 偽の SDK。ログイン中の人・クラウドの中身・呼ばれた操作は localStorage に置き、再読み込みをまたいで確かめる。
const FAKE_SDK = {
  app: `export const initializeApp = (config, name) => ({ config, name });`,
  auth: `
    const read = () => JSON.parse(localStorage.getItem("fake_fb_user") || "null");
    const log = what => localStorage.setItem("fake_fb_calls", JSON.stringify([...JSON.parse(localStorage.getItem("fake_fb_calls") || "[]"), what]));
    const listeners = new Set();
    const auth = { get currentUser() { return read(); }, authStateReady: async () => {} };
    const set = user => {
      if (user) localStorage.setItem("fake_fb_user", JSON.stringify(user)); else localStorage.removeItem("fake_fb_user");
      listeners.forEach(listener => listener(user));
    };
    export const getAuth = () => auth;
    export class GoogleAuthProvider { setCustomParameters() {} static credentialFromError() { return null; } }
    export async function signInWithPopup() { log("google"); set({ uid: "google-player", isAnonymous: false, email: "player@example.invalid" }); }
    // 本物と同じく、ゲストを Google に連携しても onAuthStateChanged は呼ばれない
    export async function linkWithPopup(user) { log("link"); localStorage.setItem("fake_fb_user", JSON.stringify({ ...user, isAnonymous: false, email: "player@example.invalid" })); }
    export async function signInWithCredential() { log("credential"); }
    export async function signInAnonymously() { log("anonymous"); set({ uid: "new-guest", isAnonymous: true }); }
    export async function signOut() { log("signout"); set(null); }
    export function onAuthStateChanged(_auth, listener) {
      listeners.add(listener);
      queueMicrotask(() => listener(read()));
      return () => listeners.delete(listener);
    }`,
  firestore: `
    const load = () => JSON.parse(localStorage.getItem("fake_fb_store") || "{}");
    const snapshot = data => ({ exists: () => !!data, data: () => data });
    export const getFirestore = () => ({});
    export const doc = (_db, _collection, uid) => ({ uid });
    export const serverTimestamp = () => "server-time";
    export async function getDocFromServer(ref) { return snapshot(load()[ref.uid]); }
    export async function runTransaction(_db, body) {
      const store = load();
      const result = await body({ get: async ref => snapshot(store[ref.uid]), set: (ref, value) => { store[ref.uid] = value; } });
      localStorage.setItem("fake_fb_store", JSON.stringify(store));
      return result;
    }`,
};

/** 本番と同じ形の設定（以前のゲスト自動バックアップの印つき）と偽の SDK を出し、SDK を取りに行った回数を数える。 */
async function useFakeCloud(page) {
  const sdk = [];
  await page.route(/\/cloud-save-config\.json(?:\?.*)?$/, route => route.fulfill({ json: CONFIG }));
  await page.route(/^https:\/\/www\.gstatic\.com\/firebasejs\//, route => {
    const name = route.request().url().match(/firebase-(app|auth|firestore)\.js$/)?.[1];
    sdk.push(name);
    return route.fulfill({ status: 200, contentType: "text/javascript", headers: { "Access-Control-Allow-Origin": "*" }, body: FAKE_SDK[name] });
  });
  return sdk;
}

async function reload(page) {
  await page.reload();
  await page.locator('[data-test="title-new"]').waitFor({ timeout: 30000 });
  await page.locator("#boot").waitFor({ state: "detached" });
}

/** ゲームでセーブする（オートセーブの区切りと、地図のセーブを続けて）。 */
const saveTwice = page => page.evaluate(async () => {
  const core = await import("./js/core/state.js");
  const s = core.newGame();
  Object.assign(s, { phase: "daily", day: 3, slot: 1, money: 4321, seed: 5 });
  core.save({ force: true });
  core.saveNow();
});

const cloud = page => page.evaluate(() => ({
  store: JSON.parse(localStorage.getItem("fake_fb_store") || "{}"),
  calls: JSON.parse(localStorage.getItem("fake_fb_calls") || "[]"),
  session: localStorage.getItem("suien_cloud_save_enabled"),
}));

/** タイトルの「引き継ぎ＆バックアップ」→「オンラインのセーブを確認」を縦画面で押す。 */
async function openCloudFromTitle(page) {
  await page.locator('[data-test="vt-title-menu"] [data-test="vt-title-save-transfer"]').click();
  await page.locator('[data-test="vt-sheet-pane"]').getByRole("button", { name: "オンラインのセーブを確認" }).click();
}

// 送るのを待つ間（セーブから3秒後に1回）より長く待ってから、何も起きていないことを確かめる
const settle = page => page.waitForTimeout(4500);

await sourceStageSuite("cloud-save-browser", async check => {
  await check("stalled-configuration-allows-local-actions-and-a-fresh-retry", async page => {
    const sdk = await useFakeCloud(page);
    let calls = 0;
    await page.route("**/cloud-save-config.json", route => {
      if (++calls === 1) return; // 応答もエラーも来ない
      return route.fulfill({ json: CONFIG });
    });
    await page.addInitScript(() => Object.defineProperty(navigator.connection, "saveData", { value: true }));
    await page.clock.install();
    await page.reload();
    await page.locator("#boot").waitFor({ state: "detached" });
    await page.locator('[data-test="vt-title-save-transfer"]').tap();
    const pane = page.locator('[data-test="vt-sheet-pane"]');
    const retry = pane.getByRole("button", { name: "オンライン接続を再確認" });
    await retry.waitFor();
    assert(await pane.getByRole("button", { name: "コピーしたセーブを読み込む" }).isEnabled());
    assert.equal(calls, 1);
    await page.clock.fastForward(16000);
    await retry.tap();
    await pane.getByRole("button", { name: "オンラインのセーブを確認" }).waitFor();
    assert.equal(calls, 2);
    assert.deepEqual(sdk, []);
    assert.equal(await page.evaluate(() => localStorage.getItem("suien_remake_save")), null);
  }, { ...portrait, pageEntry: new URL("?look=vertical&verticalOnly=1", baseURL).href,
    pageReadySelector: '[data-test="vt-title-new"]' });

  await check("players-without-google-never-load-firebase", async page => {
    const sdk = await useFakeCloud(page);
    await reload(page);
    await saveTwice(page);
    await settle(page);
    assert.deepEqual(sdk, [], "saving without a Google login must not load the Firebase SDK");
    assert.deepEqual(await cloud(page), { store: {}, calls: [], session: null }, "no guest account and no upload");
  }, portrait);

  await check("google-player-sends-once-after-saving-not-at-boot-or-focus", async page => {
    const sdk = await useFakeCloud(page);
    await page.evaluate(key => {
      localStorage.setItem(key, "1");
      localStorage.setItem("fake_fb_user", JSON.stringify({ uid: "google-player", isAnonymous: false, email: "player@example.invalid" }));
      localStorage.setItem("fake_fb_store", JSON.stringify({ "google-player": { payload: "old", digest: "0".repeat(64), revision: 1 } }));
      localStorage.setItem("suien_cloud_save:test:google-player", JSON.stringify({ revision: 1, localDigest: "0".repeat(64) }));
    }, SESSION_KEY);
    await reload(page);
    await page.waitForTimeout(1500);
    assert.deepEqual(sdk, [], "opening the game must not load the Firebase SDK");

    await saveTwice(page);
    await page.waitForFunction(() => JSON.parse(localStorage.getItem("fake_fb_store"))["google-player"].revision === 2);
    await settle(page);
    const sent = (await cloud(page)).store["google-player"];
    assert.equal(sent.revision, 2, "two saves in a row are sent once");
    assert.match(sent.payload, /^SUIEN-SAVE/);
    assert.equal(sdk.length, 3);

    // 1分ごと・画面に戻るたびには送らない。セーブしていない変化はクラウドへ出さない。
    await page.evaluate(() => {
      const raw = JSON.parse(localStorage.getItem("suien_remake_save"));
      localStorage.setItem("suien_remake_save", JSON.stringify({ ...raw, money: 1 }));
      window.dispatchEvent(new Event("focus"));
      window.dispatchEvent(new Event("online"));
    });
    await settle(page);
    assert.equal((await cloud(page)).store["google-player"].revision, 2, "focus and online alone must not upload");
    assert.equal((await cloud(page)).session, "1");
  }, portrait);

  await check("old-guest-session-is-not-uploaded-and-stops-loading-firebase", async page => {
    const sdk = await useFakeCloud(page);
    await page.evaluate(key => {
      localStorage.setItem(key, "1");
      localStorage.setItem("fake_fb_user", JSON.stringify({ uid: "old-guest", isAnonymous: true }));
      localStorage.setItem("fake_fb_store", JSON.stringify({ "old-guest": { payload: "guest", digest: "1".repeat(64), revision: 1 } }));
      localStorage.setItem("suien_cloud_save:test:old-guest", JSON.stringify({ revision: 1, localDigest: "1".repeat(64) }));
    }, SESSION_KEY);
    await reload(page);
    await saveTwice(page);
    await page.waitForFunction(key => localStorage.getItem(key) === null, SESSION_KEY);
    await settle(page);
    const after = await cloud(page);
    assert.equal(after.store["old-guest"].revision, 1, "an anonymous guest is no longer backed up");
    assert.deepEqual(after.calls, []);

    sdk.length = 0;
    await reload(page);
    await saveTwice(page);
    await settle(page);
    assert.deepEqual(sdk, [], "after the guest mark is cleared, saving no longer loads Firebase");
  }, portrait);

  await check("old-guest-links-google-keeps-its-account-and-then-sends-on-save", async page => {
    const sdk = await useFakeCloud(page);
    await page.evaluate(key => {
      localStorage.setItem(key, "1");
      localStorage.setItem("fake_fb_user", JSON.stringify({ uid: "old-guest", isAnonymous: true }));
    }, SESSION_KEY);
    await reload(page);
    await saveTwice(page);
    await page.waitForFunction(key => localStorage.getItem(key) === null, SESSION_KEY);
    await openCloudFromTitle(page);
    await page.locator('[data-test="vt-cloud-save-backup"]').filter({ hasText: "Googleアカウントを連携" }).click();
    await page.locator('[data-test="vt-telop"]').getByText("クラウドに保存しました。").waitFor();
    let after = await cloud(page);
    assert.deepEqual(after.calls, ["link"], "the old guest is linked, not replaced by a new account");
    assert.equal(after.store["old-guest"].revision, 1);
    assert.equal(after.session, "1", "linking Google marks this device as signed in");

    await page.keyboard.press("Escape");
    await saveTwice(page);
    await page.waitForFunction(() => JSON.parse(localStorage.getItem("fake_fb_store"))["old-guest"].revision === 2);
    after = await cloud(page);
    assert.deepEqual(after.calls, ["link"]);
    assert.equal(sdk.length, 3);
  }, portrait);

  await check("title-cloud-dialog-loads-firebase-and-backs-up-with-google", async page => {
    const sdk = await useFakeCloud(page);
    await reload(page);
    await saveTwice(page);
    await settle(page);
    assert.deepEqual(sdk, []);
    await openCloudFromTitle(page);
    // 縦画面のシートに写ったボタンを押す（本編の小窓はその裏で動く）
    await page.locator('[data-test="vt-cloud-save-backup"]').click();
    await page.locator('[data-test="vt-telop"]').getByText("クラウドに保存しました。").waitFor();
    const after = await cloud(page);
    assert.deepEqual(after.calls, ["google"]);
    assert.equal(after.store["google-player"].revision, 1);
    assert.equal(after.session, "1");
    assert.equal(sdk.length, 3);
  }, portrait);

  // 縦だけの時、ログイン中のクラウド保存の小窓は横の部品を作らず、文と選択肢を縦の選択肢の画面へ直接渡す（#5702）
  await check("portrait-only-cloud-status-goes-straight-to-choices", async page => {
    await useFakeCloud(page);
    await page.evaluate(key => {
      localStorage.setItem(key, "1");
      localStorage.setItem("fake_fb_user", JSON.stringify({ uid: "google-player", isAnonymous: false, email: "player@example.invalid" }));
      localStorage.setItem("fake_fb_store", JSON.stringify({ "google-player": { payload: "old", digest: "0".repeat(64), revision: 1 } }));
      localStorage.setItem("suien_cloud_save:test:google-player", JSON.stringify({ revision: 1, localDigest: "0".repeat(64) }));
    }, SESSION_KEY);
    await page.reload();
    await page.locator('[data-test="vt-title-new"]').waitFor({ timeout: 30000 });
    await page.locator("#boot").waitFor({ state: "detached" });
    await saveTwice(page);
    await page.waitForFunction(() => JSON.parse(localStorage.getItem("fake_fb_store"))["google-player"].revision === 2);
    await settle(page);
    // 送った後に端末のセーブだけが変わった状態（送る・読み込むの両方を選べる）
    await page.evaluate(() => {
      const raw = JSON.parse(localStorage.getItem("suien_remake_save"));
      localStorage.setItem("suien_remake_save", JSON.stringify({ ...raw, money: 1 }));
    });
    await page.locator('[data-test="vt-title-save-transfer"]').first().click();
    await page.locator('[data-test="vt-sheet-pane"]').getByRole("button", { name: "オンラインのセーブを確認" }).click();
    const logout = page.locator('[data-test="vt-cloud-save-logout"]');
    await logout.waitFor();
    assert.equal(await page.locator("#modal .modal-box *").count(), 0, "no hidden landscape cloud dialog");
    const lead = await page.locator(".vt-glass .vt-text").textContent();
    for (const part of ["player@example.invalid", "この端末 第1章 DAY 3", "クラウド 第1章 DAY 3", "読み込むときは、クラウド側の進行を確認してください。"]) {
      assert(lead.includes(part), `the status text shows ${part}`);
    }
    for (const test of ["cloud-save-upload", "cloud-save-restore", "cloud-save-logout"]) {
      assert.equal(await page.locator(`[data-test="vt-${test}"]`).count(), 1, `${test} is offered`);
    }
    await logout.click();
    await page.waitForFunction(() => localStorage.getItem("fake_fb_user") === null);
    assert(JSON.parse(await page.evaluate(() => localStorage.getItem("fake_fb_calls"))).includes("signout"));
    await page.waitForFunction(() => !document.querySelector("#modal .modal-box"));
  }, { ...portrait, pageEntry: new URL("?look=vertical&verticalOnly=1", baseURL).href,
    pageReadySelector: '[data-test="vt-title-new"]' });
});
