// 「あそびば」廃止後のタイトル。旧版の端末記録や本編のセーブがあっても復活せず、記録はそのまま残す。
import assert from "node:assert/strict";
import { suite, baseURL, storageSnapshot } from "./support.mjs";

const t = (id) => `[data-test="${id}"]`;
const KEY = "suien_remake_extra_played";
const portrait = { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true };
const ready = ".vt-tt.vt-tt-ready";

async function checkMenu(page, hasSave) {
  await page.locator(ready).waitFor({ timeout: 30000 });
  await page.locator("#boot").waitFor({ state: "detached" });
  const menu = page.locator(t("vt-title-menu"));
  assert.deepEqual(await menu.locator("button").evaluateAll(nodes => nodes.map(n => n.dataset.test)),
    ["vt-title-new", "vt-title-continue", "vt-title-gallery", "vt-title-save-transfer", "vt-title-config"]);
  assert.doesNotMatch(await menu.textContent(), /遊び場|あそびば|EXTRA/);
  assert.equal(await page.locator([t("title-extra"), t("title-load"), t("extra-screen")].join(", ")).count(), 0);
  assert.equal(await menu.locator(t("vt-title-continue")).isEnabled(), hasSave);
  assert.equal(await menu.locator('[aria-current="true"]').getAttribute("data-test"), hasSave ? "vt-title-continue" : "vt-title-new");
}

await suite("title_extra", async (check) => {
  await check("portrait-vertical-look", async (page) => {
    await checkMenu(page, false);
    const subtitles = async (id) => page.locator(`${t(id)} .vt-tt-ja`).evaluate(n => {
      const { fontSize, fontWeight } = getComputedStyle(n);
      return { text: n.textContent, fontSize, fontWeight };
    });
    const backup = await subtitles("vt-title-save-transfer");
    assert.equal(await page.locator(`${t("vt-title-save-transfer")} .vt-tt-en`).textContent(), "DATA");
    assert.deepEqual(backup, { ...await subtitles("vt-title-config"), text: "引き継ぎ&バックアップ" });

    // ↑↓は押せない「つづきから」を飛ばす。
    await page.keyboard.press("ArrowDown");
    await page.locator(`${t("vt-title-gallery")}[aria-current="true"]`).waitFor();
    await page.keyboard.press("ArrowUp");
    await page.locator(`${t("vt-title-new")}[aria-current="true"]`).waitFor();
    assert.equal(await page.evaluate(key => localStorage.getItem(key), KEY), null);
  }, portrait);

  await check("legacy-device-record-stays-hidden", async (page) => {
    await page.evaluate(key => localStorage.setItem(key, JSON.stringify(["axe", "trpg", "dj", "camel", "desert"])), KEY);
    const before = await storageSnapshot(page);
    await page.reload();
    await checkMenu(page, false);
    // 小さな画面でも、ギャラリーと設定の間の行は DATA だけ。
    await page.locator(t("vt-title-config")).tap();
    await page.locator(".vt-tt").waitFor({ state: "hidden" });
    await page.keyboard.press("Escape");
    await page.locator(ready).waitFor();
    assert.equal(await page.locator(t("vt-title-extra")).count(), 0);
    assert.deepEqual(await storageSnapshot(page), before);
  }, { ...portrait, viewport: { width: 320, height: 568 } });

  await check("older-save-does-not-create-device-record", async (page) => {
    await page.evaluate(async () => {
      const core = await import("./js/core/state.js");
      const value = core.newState();
      Object.assign(value, { chapter: 1, phase: "daily", day: 6, slot: 1 });
      value.flags._axe_lesson_done = true;
      localStorage.setItem(core.SAVE_KEY, JSON.stringify(value));
    });
    await page.reload();
    await checkMenu(page, true);
    assert.equal(await page.evaluate(key => localStorage.getItem(key), KEY), null);
    assert(await page.evaluate(async () => {
      const core = await import("./js/core/state.js");
      return core.readSlotMigrated(core.SAVE_KEY).flags._axe_lesson_done;
    }));
  }, portrait);

  await check("minigame-progress-stays-in-each-save", async (page) => {
    const owned = await page.evaluate(async (key) => {
      const core = await import("./js/core/state.js");
      const { loadTrpgClubResources } = await import("./js/trpg/index.js");
      const { trpgTrialState } = await import("./js/trpg/trial-state.js");
      const { catalog } = await loadTrpgClubResources();
      const value = trpgTrialState(core.newState(), catalog, "ready");
      value.trpg.owned = value.trpg.owned.slice(0, 2);
      value.flags._axe_lesson_done = true;
      value.growth ||= {};
      value.growth.playTiers = { axe: { cleared: ["easy"] }, dj: { cleared: ["easy"] } };
      localStorage.setItem(core.SAVE_KEY, JSON.stringify(value));
      value.growth.playTiers.axe.cleared.push("normal");
      localStorage.setItem("suien_remake_slot1", JSON.stringify(value));
      localStorage.setItem(key, JSON.stringify(["axe", "dj"]));
      return value.trpg.owned;
    }, KEY);
    const before = await storageSnapshot(page);
    await page.reload();
    await checkMenu(page, true);
    assert.equal(owned.length, 2);
    assert.deepEqual(await page.evaluate(async () => {
      const core = await import("./js/core/state.js");
      const { openTiers, tierRecord } = await import("./js/core/play-tiers.js");
      const auto = core.readSlotMigrated(core.SAVE_KEY);
      const manual = core.readSlotMigrated("suien_remake_slot1");
      return {
        autoAxe: openTiers(auto, "axe"), manualAxe: openTiers(manual, "axe"),
        cleared: tierRecord(manual, "axe").cleared, dj: openTiers(auto, "dj"),
        owned: auto.trpg.owned, stories: Object.keys(auto.trpg.cleared),
      };
    }), {
      autoAxe: ["easy", "normal"], manualAxe: ["easy", "normal", "hard"],
      cleared: ["easy", "normal"], dj: ["easy", "normal"], owned, stories: [],
    });
    assert.deepEqual(await storageSnapshot(page), before);
  }, portrait);
}, { entry: `${baseURL}?look=vertical&verticalOnly=1`, readySelector: ready });
