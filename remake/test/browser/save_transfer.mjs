// セーブの書き出し／読み込み・全画面の案内（#2856）。保存形式は変えず、今の保存内容を包んで往復できること。
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { baseURL, suite } from "./support.mjs";

const SAVED = { day: 9, money: 31415, phase: "daily", slot: 1 };
const KEYS = ["suien_remake_save", "suien_remake_slot1", "suien_remake_gallery", "suien_remake_gallery_progress", "suien_remake_cycle"];

async function seed(page, save = SAVED) {
  await page.evaluate(async (v) => {
    const core = await import("./js/core/state.js");
    const s = core.newGame();
    Object.assign(s, { phase: v.phase, day: v.day, slot: v.slot, money: v.money, seed: 77 });
    core.save();
    localStorage.setItem("suien_remake_gallery", JSON.stringify(["cg_previous_cycle"]));
    localStorage.setItem("suien_remake_gallery_progress", JSON.stringify({ completeAnnounced: false, clearedChapters: [1, 5],
      keepsakes: ["minto_first_cheki"], purikura: [], routeRecords: {
        tsumugi: { becameLover: true, eventsSeen: [1, "2b"], trueEndAsLover: true } }, floorGuests: {} }));
    localStorage.setItem("suien_remake_cycle", JSON.stringify({ version: 1, unlocked: true,
      trueEnds: [{ cycleId: "previous", cycle: 1, at: "2026-11-10", loversAtEnd: ["tsumugi"] }],
      highestCycleStarted: 2, carryPackage: { fromCycleId: "previous", fromCycle: 1, at: "2026-11-10", data: { money: 50000 } },
      lifetime: { tournamentWins: 1, tournamentAttempts: 3 } }));
  }, save);
}
// 書き出し／読み込み・引き継ぎコードはタイトルの DATA「引き継ぎ&バックアップ」だけ（#4871 オーナー決定 2026-12-06。設定からは撤去）
const openTransfer = async (page) => {
  await page.evaluate(async () => { (await import("./js/scenes/save-transfer.js")).openSaveTransfer(); });
  await page.locator('[data-test="sheet-save-export"]').waitFor();
};
// 全画面の案内は設定の「画面」に残る
const openConfig = async (page) => {
  await page.evaluate(async () => { (await import("./js/scenes/title.js")).openConfig(); });
  await page.locator('[data-test="sheet-cfg-close"]').waitFor();
};
// 引き継ぎ&バックアップの小窓の上に重ねて開いた小窓（書き出し・読み込み・説明）
const TOP = ".vt-sheet-pane:not(:has(.s-xfer-hub))";
const rawOf = (page) => page.evaluate((keys) => Object.fromEntries(keys.map(k => [k, localStorage.getItem(k)])), KEYS);
// 実寸（画面に出た大きさ）が基準を満たすか。ゲーム全体が縮小表示されるので getBoundingClientRect で測る
const assertSizes = async (page, selector) => {
  await page.locator(selector).first().waitFor();
  const sizes = await page.locator(selector).evaluateAll(nodes => nodes.map(n => {
    const r = n.getBoundingClientRect(), k = n.offsetHeight ? r.height / n.offsetHeight : 1;
    return { text: n.textContent.trim(), h: r.height, w: r.width, font: parseFloat(getComputedStyle(n).fontSize) * k };
  }));
  assert(sizes.length > 0, `no target ${selector}`);
  for (const s of sizes) assert(s.h >= 38 && s.w >= 38 && s.font >= 11, `too small: ${JSON.stringify(s)}`);
};
const assertReadableDialog = async page => {
  const layout = await page.locator(TOP).evaluate(async box => {
    await Promise.all(box.getAnimations().map(a => a.finished.catch(() => {})));
    const r = box.getBoundingClientRect(), body = box.querySelector(".rs-body");
    const fits = r.left >= 0 && r.top >= 0 && r.right <= innerWidth && r.bottom <= innerHeight
      && Math.abs(r.left + r.width / 2 - innerWidth / 2) <= 2
      && body.scrollHeight <= body.clientHeight + 1;
    return { fits, rect: r.toJSON(), viewport: [innerWidth, innerHeight], bodyHeight: body.clientHeight, contentHeight: body.scrollHeight };
  });
  assert(layout.fits, `dialog must be centered without clipped text: ${JSON.stringify(layout)}`);
};
const portraitEntry = new URL(baseURL);
portraitEntry.searchParams.set("look", "vertical");
portraitEntry.searchParams.set("verticalOnly", "1");
const tall = { width: 390, height: 844 };
const short = { width: 320, height: 568 };
const iphone = "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1";

await suite("save-transfer", async run => {
  const check = (name, body, options) => run(name, body, { viewport: tall, ...options });
  await check("shared-link-keeps-saves-separate-and-file-can-move-between-profiles", async page => {
    // 同じ配布URLを開くが、Cookie・localStorage を共有しない二人のブラウザ。
    const url = page.url();
    await seed(page);
    const originBefore = await rawOf(page);
    const other = await page.context().browser().newContext({ viewport: tall });
    try {
      await other.route("**/cloud-save-config.json", route => route.fulfill({ json: {} }));
      const recipient = await other.newPage();
      const boot = async p => { await p.locator('[data-test="vt-title-new"]').waitFor({ timeout: 30000 }); };
      await recipient.goto(url);
      await boot(recipient);
      assert.equal((await rawOf(recipient)).suien_remake_save, null);
      const recipientSave = { ...SAVED, day: 4, money: 9876 };
      await seed(recipient, recipientSave);
      const recipientBefore = await rawOf(recipient);
      await page.reload();
      await recipient.reload();
      await boot(page); await boot(recipient);
      assert.deepEqual(await rawOf(page), originBefore);
      assert.deepEqual(await rawOf(recipient), recipientBefore);
      assert.equal(JSON.parse(recipientBefore.suien_remake_save).money, recipientSave.money);

      await openTransfer(page);
      await page.locator('[data-test="sheet-save-export"]').click();
      const downloadEvent = page.waitForEvent("download");
      await page.locator('[data-test="sheet-export-file"]').click();
      const download = await downloadEvent;
      assert.match(download.suggestedFilename(), /^suien-save-\d{8}-\d{6}Z\.txt$/);
      const bytes = await readFile(await download.path());
      assert.match(bytes.toString("utf8"), /^SUIEN-SAVE2:/);

      await openTransfer(recipient);
      const pick = async () => {
        await recipient.locator('[data-test="sheet-save-import"]').click();
        const chooser = recipient.waitForEvent("filechooser");
        await recipient.locator('[data-test="sheet-import-pick"]').click();
        await (await chooser).setFiles({ name: download.suggestedFilename(), mimeType: "text/plain", buffer: bytes });
        await recipient.locator('[data-test="sheet-import-go"]').click(); // ファイルを読めるまで非活性
        await recipient.locator('[data-test="sheet-import-confirm"]').waitFor();
      };
      await pick();
      assert.match(await recipient.locator(".s-xfer-slots").textContent(), /4日目 → 9日目/);
      assert.equal(await recipient.evaluate(() => document.activeElement.dataset.test), "sheet-import-abort");
      assert.deepEqual(await rawOf(recipient), recipientBefore, "preview must not write to storage");
      await recipient.keyboard.press("Escape");
      assert.deepEqual(await rawOf(recipient), recipientBefore, "Escape must leave the existing save untouched");
      await pick();
      await recipient.evaluate(() => { window.__beforeReload = true; });
      await recipient.locator('[data-test="sheet-import-confirm"]').click();
      await recipient.waitForFunction(() => !window.__beforeReload);
      await boot(recipient);
      assert.deepEqual(await rawOf(recipient), originBefore);
      assert.deepEqual(await rawOf(page), originBefore, "the sender's profile must not change");
    } finally {
      await other.close();
    }
  });

  // 縦だけの時（本番の起動）は、引き継ぎの小窓を横の部品で作らず、中身から縦のシートに描く（#5702）。
  // 見えないファイルの入力欄だけが箱に残り、コード・ファイルの往復は今までどおり動くこと
  await check("portrait-only-transfer-sheets-without-hidden-forms", async page => {
    const s = (id) => page.locator(`[data-test="${id}"]`);
    const hidden = () => page.locator("#modal .xfer-box *").evaluateAll(nodes => nodes.map(node => node.localName + (node.type ? `:${node.type}` : "")));
    await seed(page);
    await s("vt-title-save-transfer").tap();
    await s("sheet-save-transfer-summary").waitFor();
    assert.match(await s("sheet-save-transfer-summary").textContent(), /第1章・9日目/);
    assert.deepEqual(await hidden(), [], "no hidden landscape hub");
    assert.equal(await page.locator("#modal .xfer-box.xfer-handoff-menu").count(), 1, "the hub box keeps its class for the transfer colors");

    await s("sheet-transfer-code-issue").tap();
    const code = await s("sheet-export-text").inputValue();
    assert.match(code, /^SUIEN-SAVE2:/);
    assert.deepEqual(await hidden(), [], "no hidden landscape export form");
    await s("sheet-export-copy").tap();
    await page.waitForFunction(() => /コピー/.test(document.querySelector('[data-test="sheet-export-status"]')?.textContent || ""));
    await s("sheet-export-close").tap();

    await s("sheet-transfer-code-import").tap();
    assert.equal(await s("sheet-import-go").isDisabled(), true, "nothing pasted yet");
    await s("sheet-import-text").fill(code);
    assert.equal(await s("sheet-import-go").isDisabled(), false);
    await s("sheet-import-go").tap();
    await s("sheet-import-confirm").waitFor();
    assert.equal(await s("sheet-import-confirm").textContent(), "上書きして読み込む");
    const before = await rawOf(page);
    await page.keyboard.press("Escape");
    await s("sheet-save-transfer-summary").waitFor();
    assert.deepEqual(await rawOf(page), before, "Escape must leave the save untouched");

    // ファイルから: 9日目のコードを、4日目にしたセーブへ読み込む
    await page.evaluate(() => { const save = JSON.parse(localStorage.getItem("suien_remake_save")); save.day = 4; localStorage.setItem("suien_remake_save", JSON.stringify(save)); });
    await s("sheet-save-import").tap();
    await s("sheet-import-pick").waitFor();
    assert.deepEqual(await hidden(), ["input:file"], "only the invisible file input stays in the box");
    const chooser = page.waitForEvent("filechooser");
    await s("sheet-import-pick").tap();
    await (await chooser).setFiles({ name: "suien-save.txt", mimeType: "text/plain", buffer: Buffer.from(code) });
    await page.waitForFunction(() => /開きました/.test(document.querySelector('[data-test="sheet-import-file-status"]')?.textContent || ""));
    assert.equal(await s("sheet-import-text").inputValue(), code);
    await s("sheet-import-go").tap();
    await s("sheet-import-confirm").waitFor();
    assert.match(await page.locator('[data-test="vt-sheet-pane"] .s-xfer-slots').textContent(), /4日目 → 9日目/);
    await page.evaluate(() => { window.__beforeReload = true; });
    await s("sheet-import-confirm").tap();
    await page.waitForFunction(() => !window.__beforeReload, null, { timeout: 15000 });
    await s("vt-title-new").waitFor({ timeout: 30000 });
    assert.equal((await page.evaluate(() => JSON.parse(localStorage.getItem("suien_remake_save")))).day, 9);
  }, { hasTouch: true, isMobile: true });

  await check("online-backup-opens-from-data-instead-of-a-title-row", async page => {
    // Firebase には接続せず、DATA からログインの選択肢まで進めることを確認する。
    await page.route("**/js/core/cloud-save-firebase.js", route => route.fulfill({
      contentType: "text/javascript",
      body: "export const connectCloudSave = async () => ({ currentUser: () => null, onUser() {} });",
    }));
    await page.route("**/cloud-save-config.json", route => route.fulfill({
      json: { apiKey: "test", authDomain: "example.invalid", projectId: "test", appId: "test" },
    }));
    await page.reload();
    await page.locator("#boot").waitFor({ state: "detached" });
    const titleMenu = page.locator('[data-test="vt-title-menu"]');
    await titleMenu.waitFor();
    assert.equal(await titleMenu.getByText("クラウド保存", { exact: true }).count(), 0);
    await titleMenu.locator('[data-test="vt-title-save-transfer"]').click();
    const dialog = page.getByRole("dialog", { name: "引き継ぎ&バックアップ", exact: true });
    await dialog.waitFor();
    const backup = page.locator('[data-test="vt-sheet-pane"]');
    await backup.locator('[data-test="vt-sheet-pane-head"]').getByText("引き継ぎ&バックアップ", { exact: true }).waitFor();
    await backup.getByRole("button", { name: "オンラインのセーブを確認" }).waitFor();
    assert.equal(await backup.getByRole("button", { name: "今のセーブをコピー" }).count(), 1);
    assert.equal(await backup.getByRole("button", { name: "コピーしたセーブを読み込む" }).count(), 1);
    assert.match(await backup.locator('[data-test="sheet-save-transfer-summary"]').textContent(), /セーブはありません/);
    for (const action of ["transfer-code-issue", "save-export"]) assert(await backup.locator(`[data-test="sheet-${action}"]`).isDisabled());
    for (const action of ["transfer-code-import", "save-import"]) assert(await backup.locator(`[data-test="sheet-${action}"]`).isEnabled());
    await page.keyboard.press("Escape");
    await dialog.waitFor({ state: "hidden" });
    assert.equal(await page.locator("#modal.show").count(), 0, "Escape must close DATA without opening online backup");
    await titleMenu.locator('[data-test="vt-title-save-transfer"]').click();
    await backup.getByRole("button", { name: "オンラインのセーブを確認" }).click();
    // DATA のシートを閉じた後、ログインは通常の選択肢として表示される。
    await page.locator('[data-test="vt-menu-choices"] [data-test="vt-cloud-save-login"]').waitFor();
  }, { isMobile: true, hasTouch: true });

  await check("transfer-code-restores-current-save-and-settings-in-empty-profile", async page => {
    const useLocalSaveOnly = context => context.route("**/cloud-save-config.json", route => route.fulfill({ json: {} }));
    await useLocalSaveOnly(page.context());
    await page.reload();
    await page.locator("#boot").waitFor({ state: "detached" });
    await seed(page);
    await page.evaluate(async () => {
      const { config, saveConfig } = await import("./js/core/state.js");
      Object.assign(config, { bgmVolume: 0.25, seVolume: 0.4, textSpeed: 3 });
      saveConfig();
    });
    const senderSave = await rawOf(page);
    await page.locator('[data-test="vt-title-save-transfer"]').click();
    await page.locator('[data-test="sheet-transfer-code-issue"]').waitFor();
    assert.equal(await page.locator('[data-test="sheet-cloud-save"]').count(), 0);
    assert.match(await page.locator('[data-test="sheet-save-transfer-summary"]').textContent(), /第1章・9日目/);
    await page.locator('[data-test="sheet-transfer-code-issue"]').click();
    await page.locator('[data-test="sheet-export-copy"]').waitFor({ state: "visible" });
    assert.equal(await page.locator('[data-test="sheet-export-file"]').count(), 0);
    assert.equal(await page.locator('[data-test="sheet-export-copy"]').count(), 1);
    const code = await page.locator('[data-test="sheet-export-text"]').inputValue();
    assert.match(code, /^SUIEN-SAVE2:/);
    await page.evaluate(() => {
      Object.defineProperty(navigator, "clipboard", { value: { writeText: async value => { window.copiedCode = value; } } });
    });
    await page.locator('[data-test="sheet-export-copy"]').click();
    await page.locator('[data-test="sheet-export-status"][role="status"]').filter({ hasText: "コピーしました" }).waitFor();
    assert(await page.evaluate(() => window.copiedCode === document.querySelector('[data-test="sheet-export-text"]').value));
    await page.locator('[data-test="sheet-export-close"]').click();
    await page.locator('[data-test="sheet-transfer-code-close"]').click();

    const other = await page.context().browser().newContext({ viewport: tall, reducedMotion: "reduce" });
    try {
      await useLocalSaveOnly(other);
      const recipient = await other.newPage();
      const boot = async () => {
        await recipient.locator('[data-test="vt-title-new"]').waitFor({ timeout: 30000 });
        await recipient.locator("#boot").waitFor({ state: "detached" });
      };
      const configRaw = () => recipient.evaluate(() => localStorage.getItem("suien_remake_config"));
      const preview = async () => {
        await recipient.locator('[data-test="vt-title-save-transfer"]').click();
        await recipient.locator('[data-test="sheet-transfer-code-import"]').click();
        assert.equal(await recipient.locator('[data-test="sheet-import-pick"]').count(), 0);
        assert.equal(await recipient.locator('[data-test="sheet-import-file"]').count(), 0);
        assert(await recipient.locator('[data-test="sheet-import-go"]').isDisabled());
        await recipient.locator('[data-test="sheet-import-text"]').fill(code);
        await recipient.locator('[data-test="sheet-import-go"]').click();
        await recipient.locator('[data-test="sheet-import-confirm"]').waitFor();
        assert.equal(await recipient.locator('[data-test="sheet-import-confirm"]').textContent(), "読み込んで保存");
        assert.equal(await recipient.evaluate(() => document.activeElement?.dataset.test), "sheet-import-abort");
      };
      await recipient.goto(page.url());
      await boot();
      await recipient.evaluate(async () => {
        const { config, saveConfig } = await import("./js/core/state.js");
        config.textSpeed = 1;
        saveConfig();
      });
      const before = await rawOf(recipient);
      const settingsBefore = await configRaw();
      assert.equal(before.suien_remake_save, null);
      await preview();
      assert.deepEqual(await rawOf(recipient), before);
      assert.equal(await configRaw(), settingsBefore);
      await recipient.locator('[data-test="sheet-import-abort"]').click();
      assert.deepEqual(await rawOf(recipient), before);
      assert.equal(await configRaw(), settingsBefore);

      await recipient.reload();
      await boot();
      await preview();
      const reloaded = recipient.waitForNavigation({ waitUntil: "load" });
      await recipient.locator('[data-test="sheet-import-confirm"]').click();
      await reloaded;
      await boot();
      assert(await recipient.locator('[data-test="vt-title-continue"]').isEnabled());
      const restored = await rawOf(recipient);
      assert.equal(restored.suien_remake_save, senderSave.suien_remake_save);
      assert.deepEqual(JSON.parse(restored.suien_remake_gallery), ["cg_previous_cycle"]);
      assert.deepEqual(JSON.parse(restored.suien_remake_gallery_progress).clearedChapters, [1, 5]);
      const { bgmVolume, seVolume, textSpeed } = JSON.parse(await configRaw());
      assert.deepEqual({ bgmVolume, seVolume, textSpeed }, { bgmVolume: 0.25, seVolume: 0.4, textSpeed: 3 });
      assert.deepEqual(await rawOf(page), senderSave);
    } finally {
      await other.close();
    }
  }, { reducedMotion: "reduce" });

  await check("export-escape-closes-only-export", async page => {
    await seed(page);
    await openTransfer(page);
    const exportButton = page.locator('[data-test="sheet-save-export"]');
    await exportButton.click();
    const dialog = page.getByRole("dialog", { name: "セーブの書き出し", exact: true });
    await dialog.waitFor({ state: "visible" });
    await page.locator('[data-test="sheet-export-close"]').focus();
    await page.keyboard.press("Tab");
    assert(await dialog.evaluate(node => node.contains(document.activeElement)));
    await page.keyboard.press("Shift+Tab");
    assert(await page.locator('[data-test="sheet-export-close"]').evaluate(node => node === document.activeElement));
    await page.evaluate(() => {
      window.exportEffects = { downloads: 0, copies: 0 };
      const click = HTMLAnchorElement.prototype.click;
      HTMLAnchorElement.prototype.click = function () {
        if (this.hasAttribute("download")) window.exportEffects.downloads++;
        return click.call(this);
      };
      Object.defineProperty(navigator.clipboard, "writeText", {
        value: async () => { window.exportEffects.copies++; },
      });
      const execCommand = document.execCommand.bind(document);
      document.execCommand = (command, ...args) => {
        if (command === "copy") window.exportEffects.copies++;
        return execCommand(command, ...args);
      };
    });
    await page.locator('[data-test="sheet-export-file"]').focus();
    await page.keyboard.press("Escape");
    assert.deepEqual(await page.evaluate(() => window.exportEffects), { downloads: 0, copies: 0 });
    await dialog.waitFor({ state: "detached" });
    assert(await page.locator('[data-test="sheet-save-transfer"]').isVisible());
    assert(await exportButton.evaluate(button => document.activeElement === button));
    await page.locator('[data-test="sheet-transfer-code-close"]').focus();
    await page.keyboard.press("Tab");
    assert(await page.getByRole("dialog", { name: "引き継ぎ&バックアップ", exact: true }).evaluate(node => node.contains(document.activeElement)));
    await page.keyboard.press("Shift+Tab");
    assert(await page.locator('[data-test="sheet-transfer-code-close"]').evaluate(node => node === document.activeElement));
  });

  await check("retired-slots-are-ignored-on-transfer", async page => {
    await seed(page);
    const result = await page.evaluate(async () => {
      const xfer = await import("./js/scenes/save-transfer.js");
      const keys = ["suien_remake_slot2", "suien_remake_slot3"];
      const old = keys.map((key, i) => JSON.stringify({ day: 2 + i, money: 100 + i }));
      keys.forEach((key, i) => localStorage.setItem(key, old[i]));
      const exported = xfer.exportSaveText();
      const decode = text => JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(text.slice("SUIEN-SAVE2:".length)), c => c.charCodeAt(0))));
      const packet = decode(exported);
      packet.slots[keys[0]] = old[0]; packet.slots[keys[1]] = old[1];
      const bytes = new TextEncoder().encode(JSON.stringify(packet));
      const legacy = "SUIEN-SAVE2:" + btoa(String.fromCharCode(...bytes));
      const parsed = xfer.parseSaveText(legacy);
      if (!parsed || parsed.length !== 1 || !xfer.applySlots(parsed)) return null;
      return { included: Object.keys(decode(exported).slots),
        retired: keys.map(key => localStorage.getItem(key)), old };
    });
    assert(result);
    assert.deepEqual(result.included.sort(), ["suien_remake_save"]);
    assert.deepEqual(result.retired, result.old);
  });

  for (const [label, viewport] of [["390x844", tall], ["320x568", short]]) {
    await check(`roundtrip-and-sizes-${label}`, async page => {
      await seed(page);
      const before = await rawOf(page);
      await openTransfer(page);
      await assertSizes(page, '[data-test="sheet-save-transfer"] button');
      await page.locator('[data-test="sheet-save-export"]').click();
      await assertSizes(page, `${TOP} .rs-foot button`);
      await assertReadableDialog(page);
      const text = await page.locator('[data-test="sheet-export-text"]').inputValue();
      assert.match(text, /^SUIEN-SAVE2:/);
      // 往復: 保存を空にしたプロファイルへ読み込むと、同じ内容で再開できる
      await page.locator('[data-test="sheet-export-close"]').click();
      await page.evaluate((keys) => keys.forEach(k => localStorage.removeItem(k)), KEYS);
      await page.locator('[data-test="sheet-save-import"]').click();
      await page.locator('[data-test="sheet-import-text"]').fill(text);
      await page.locator('[data-test="sheet-import-go"]').click();
      await page.evaluate(() => { window.__beforeReload = true; });
      await page.locator('[data-test="sheet-import-confirm"]').click();
      await page.waitForFunction(() => !window.__beforeReload, null, { timeout: 15000 });
      await page.locator('[data-test="vt-title-new"]').waitFor({ timeout: 30000 });
      assert.deepEqual(await rawOf(page), before);
      const s = await page.evaluate(() => JSON.parse(localStorage.getItem("suien_remake_save")));
      assert.equal(s.day, SAVED.day); assert.equal(s.money, SAVED.money);
    }, { viewport, hasTouch: true, isMobile: true });

    await check(`save-guide-is-discoverable-${label}`, async page => {
      // 設定には出さず（#4871）、タイトルの DATA に目的別（引き継ぎコード／ファイル）にまとめる
      await page.locator('[data-test="vt-title-config"]').click();
      await page.locator('[data-test="sheet-cfg-close"]').waitFor();
      assert.equal(await page.locator('[data-test="sheet-save-export"], [data-test="sheet-save-transfer"]').count(), 0);
      await page.locator('[data-test="sheet-cfg-close"]').click();
      await page.locator('[data-test="vt-title-save-transfer"]').click();
      const hub = page.locator("[data-test=sheet-save-transfer]");
      await hub.waitFor();
      assert.deepEqual(await hub.locator(".s-xfer-section .rs-h4").allTextContents(), ["引き継ぎコード機種変更・データ削除に", "ファイルでバックアップ"]);
      for (const id of ["transfer-code-issue", "transfer-code-import", "save-export", "save-import", "save-transfer-help"]) assert.equal(await hub.locator(`[data-test="sheet-${id}"]`).count(), 1, id);
      await assertSizes(page, '[data-test="sheet-save-transfer"] button');
      await page.locator('[data-test="sheet-save-transfer-help"]').click();
      const guide = await page.locator('[data-test="sheet-save-storage-guide"]').textContent();
      for (const phrase of ["同じ配布リンク", "アカウントは不要", "Xアプリの中", "SafariやChrome", "前のセーブが表示されないことがあります", "今のセーブをコピー", "コピーしたセーブを読み込む", "貼り付け", "別の「書き出し」と「読み込み」", "シークレットモード"]) {
        assert(guide.includes(phrase), phrase);
      }
      await assertSizes(page, `${TOP} .rs-foot button`);
      await assertReadableDialog(page);
    }, { userAgent: iphone, viewport, hasTouch: true, isMobile: true });
  }

  await check("broken-text-is-rejected-and-save-kept", async page => {
    await seed(page);
    const before = await rawOf(page);
    await openTransfer(page);
    const b64 = (o) => "SUIEN-SAVE1:" + Buffer.from(JSON.stringify(o)).toString("base64");
    const bads = ["こわれた文字列", "SUIEN-SAVE1:@@@", "SUIEN-SAVE3:eyJ9",
      b64({ format: "suien-save", version: 1, slots: { suien_remake_slot1: "[1]" } }),
      b64({ format: "suien-save", version: 1, slots: { suien_remake_slot1: JSON.stringify({ day: "三日目" }) } }),
      b64({ format: "suien-save", version: 1, slots: { suien_remake_slot1: JSON.stringify({ day: 3, schema: 99999 }) } })];
    for (const bad of bads) {
      await page.locator('[data-test="sheet-save-import"]').click();
      await page.locator('[data-test="sheet-import-text"]').fill(bad);
      await page.locator('[data-test="sheet-import-go"]').click();
      await page.locator('[data-test="sheet-import-error-ok"]').click();
    }
    assert.deepEqual(await rawOf(page), before);
  });

  await check("unreadable-legacy-slot-does-not-block-autosave-export", async page => {
    await seed(page);
    const autoKey = "suien_remake_save", manualKey = "suien_remake_slot1";
    await page.evaluate(key => { localStorage.setItem(key, '{"day":12,"schema":99999}'); }, manualKey);
    const before = await rawOf(page);
    await openTransfer(page);
    await page.locator('[data-test="sheet-save-export"]').click();
    assert.doesNotMatch(await page.locator(`${TOP} .s-modal-body`).textContent(), /スロット 1/);
    const text = await page.locator('[data-test="sheet-export-text"]').inputValue();
    const slots = await page.evaluate(async value => (await import("./js/scenes/save-transfer.js")).parseSaveText(value), text);
    assert.deepEqual(slots.map(s => s.key), [autoKey]);
    assert.deepEqual(await rawOf(page), before);
  });

  await check("failed-file-read-cannot-import-an-earlier-paste", async page => {
    await seed(page);
    const before = await rawOf(page);
    const text = await page.evaluate(async () => (await import("./js/scenes/save-transfer.js")).exportSaveText());
    await page.evaluate(() => {
      File.prototype.text = () => new Promise((_, reject) => { window.rejectFileRead = reject; });
    });
    await openTransfer(page);
    await page.locator('[data-test="sheet-save-import"]').click();
    const input = page.locator('[data-test="sheet-import-text"]'), go = page.locator('[data-test="sheet-import-go"]');
    await input.fill(text);
    assert(await go.isEnabled());
    const chooser = page.waitForEvent("filechooser");
    await page.locator('[data-test="sheet-import-pick"]').click();
    await (await chooser).setFiles({
      name: "unreadable.txt", mimeType: "text/plain", buffer: Buffer.from("example"),
    });
    await page.locator('[data-test="sheet-import-go"]:disabled').waitFor();
    assert(await go.isDisabled());
    assert.equal(await input.inputValue(), "");
    await page.evaluate(() => { window.rejectFileRead(new Error("file unavailable")); });
    await page.getByText("ファイルを読めません。もう一度選んでください。").waitFor();
    assert(await go.isDisabled());
    assert.deepEqual(await rawOf(page), before);
  });

  await check("confirm-cancel-keeps-save", async page => {
    await seed(page);
    await openTransfer(page);
    await page.locator('[data-test="sheet-save-export"]').click();
    const text = await page.locator('[data-test="sheet-export-text"]').inputValue();
    await page.locator('[data-test="sheet-export-close"]').click();
    await page.evaluate(() => { const s = JSON.parse(localStorage.getItem("suien_remake_save")); s.money = 1; localStorage.setItem("suien_remake_slot1", JSON.stringify(s)); });
    const before = await rawOf(page);
    await page.locator('[data-test="sheet-save-import"]').click();
    await page.locator('[data-test="sheet-import-text"]').fill(text);
    await page.locator('[data-test="sheet-import-go"]').click();
    await page.locator('[data-test="sheet-import-abort"]').click();
    assert.deepEqual(await rawOf(page), before);

    // 確認中に別タブのセーブが進んだら、上書きせず理由を表示する。
    await page.locator('[data-test="sheet-save-import"]').click();
    await page.locator('[data-test="sheet-import-text"]').fill(text);
    await page.locator('[data-test="sheet-import-go"]').click();
    await page.locator('[data-test="sheet-import-confirm"]').waitFor();
    await seed(page, { ...SAVED, day: 10 });
    const updated = await rawOf(page);
    assert.notEqual(updated.suien_remake_save, before.suien_remake_save);
    await page.locator('[data-test="sheet-import-confirm"]').click();
    await page.locator('[data-test="sheet-import-error-ok"]').waitFor();
    assert.match(await page.locator(`${TOP} .s-modal-body`).textContent(), /上書きしませんでした/);
    assert.deepEqual(await rawOf(page), updated);
  });

  // #4776: AUTO と旧手動枠が両方読める時は、書き出しで旧手動枠を独立に選べる
  await check("export-can-choose-legacy-slot-alongside-auto", async page => {
    await seed(page);
    await page.evaluate(() => { const s = JSON.parse(localStorage.getItem("suien_remake_save")); s.chapter = 2; s.day = 18; s.money = 777; localStorage.setItem("suien_remake_slot1", JSON.stringify(s)); });
    const before = await rawOf(page);
    await openTransfer(page);
    await page.locator('[data-test="sheet-save-export"]').click();
    await page.locator('[data-test="sheet-export-pick-legacy-suien_remake_slot1"]').click();
    const text = await page.locator('[data-test="sheet-export-text"]').inputValue();
    assert.match(await page.locator(`${TOP} .s-modal-body`).textContent(), /書き出す枠：スロット 1（18日目）/);
    const parsed = await page.evaluate(async v => (await import("./js/scenes/save-transfer.js")).parseSaveText(v), text);
    assert.equal(parsed[0].s.day, 18); assert.equal(parsed[0].s.money, 777);
    assert.deepEqual(await rawOf(page), before, "export must not write to storage");
  }, { viewport: tall, hasTouch: true, isMobile: true });

  // #4776: AUTO が読めない時は、正常な旧手動枠だけでも書き出せる
  await check("export-falls-back-to-legacy-when-auto-unreadable", async page => {
    await seed(page);
    await page.evaluate(() => {
      const s = JSON.parse(localStorage.getItem("suien_remake_save")); s.chapter = 2; s.day = 18; s.money = 777;
      localStorage.setItem("suien_remake_slot1", JSON.stringify(s));
      localStorage.setItem("suien_remake_save", '{"day":5,"schema":99999}');
    });
    await openTransfer(page);
    await page.locator('[data-test="sheet-save-export"]').click();
    // 読める枠が旧手動だけなので、選択を挟まず書き出し画面が開く
    const text = await page.locator('[data-test="sheet-export-text"]').inputValue();
    assert.match(await page.locator(`${TOP} .s-modal-body`).textContent(), /読み取れなかった枠は含みません：オートセーブ/);
    const parsed = await page.evaluate(async v => (await import("./js/scenes/save-transfer.js")).parseSaveText(v), text);
    assert.equal(parsed[0].s.day, 18);
  }, { viewport: tall, hasTouch: true, isMobile: true });

  // #4776: 旧引っ越しファイルに両枠が入っている時は、読み込む枠を選べる
  await check("import-lets-player-choose-between-dual-slot-pack", async page => {
    await seed(page);
    const packText = await page.evaluate(() => {
      const auto = JSON.parse(localStorage.getItem("suien_remake_save"));
      const legacy = { ...auto, chapter: 2, day: 18, money: 777 };
      const pack = { format: "suien-save", version: 2, exportedAt: Date.now(), progress: {},
        slots: { suien_remake_save: JSON.stringify(auto), suien_remake_slot1: JSON.stringify(legacy) } };
      const bytes = new TextEncoder().encode(JSON.stringify(pack));
      let bin = ""; bytes.forEach(b => { bin += String.fromCharCode(b); });
      return "SUIEN-SAVE2:" + btoa(bin);
    });
    await openTransfer(page);
    const importPack = async (pickTest) => {
      await page.locator('[data-test="sheet-save-import"]').click();
      await page.locator('[data-test="sheet-import-text"]').fill(packText);
      await page.locator('[data-test="sheet-import-go"]').click();
      await page.locator(`[data-test="sheet-${pickTest}"]`).click();
      await page.locator('[data-test="sheet-import-confirm"]').waitFor();
    };
    await importPack("import-pick-legacy-suien_remake_slot1");
    assert.match(await page.locator(".s-xfer-slots").textContent(), /スロット 1：18日目/);
    await page.evaluate(() => { window.__beforeReload = true; });
    await page.locator('[data-test="sheet-import-confirm"]').click();
    await page.waitForFunction(() => !window.__beforeReload, null, { timeout: 15000 });
    await page.locator('[data-test="vt-title-new"]').waitFor({ timeout: 30000 });
    let s = await page.evaluate(() => JSON.parse(localStorage.getItem("suien_remake_save")));
    assert.equal(s.day, 18); assert.equal(s.money, 777);
    // 同じファイルから今度は AUTO 側を選ぶと、そちらが読み込まれる
    await openTransfer(page);
    await importPack("import-pick-auto");
    assert.match(await page.locator(".s-xfer-slots").textContent(), /オートセーブ：18日目 → 9日目/);
    await page.evaluate(() => { window.__beforeReload = true; });
    await page.locator('[data-test="sheet-import-confirm"]').click();
    await page.waitForFunction(() => !window.__beforeReload, null, { timeout: 15000 });
    await page.locator('[data-test="vt-title-new"]').waitFor({ timeout: 30000 });
    s = await page.evaluate(() => JSON.parse(localStorage.getItem("suien_remake_save")));
    assert.equal(s.day, 9); assert.equal(s.money, SAVED.money);
  }, { viewport: tall, hasTouch: true, isMobile: true });

  await check("iphone-shows-home-screen-notice", async page => {
    await openConfig(page);
    assert.equal(await page.locator('[data-test="sheet-fullscreen"]').count(), 0);
    await assertSizes(page, '[data-test="sheet-a2hs-help"]');
    await page.locator('[data-test="sheet-a2hs-help"]').click();
    const t = await page.locator('[data-test="sheet-a2hs-notice"]').textContent();
    for (const w of ["ホーム画面に追加", "ツールバーを非表示", "端末を縦向きに", "先にタイトルの「DATA」で「書き出し」", "ホーム画面版の「DATA」で「読み込み」"]) assert(t.includes(w), w);
  }, { userAgent: iphone, viewport: tall, hasTouch: true, isMobile: true });

  await check("standalone-hides-notice", async page => {
    await page.evaluate(() => Object.defineProperty(navigator, "standalone", { value: true, configurable: true }));
    await openConfig(page);
    assert.equal(await page.locator('[data-test="sheet-a2hs-help"]').count(), 0);
    assert.equal(await page.locator('[data-test="sheet-fullscreen"]').count(), 0);
  }, { userAgent: iphone, viewport: tall, hasTouch: true, isMobile: true });

  await check("desktop-shows-fullscreen-button", async page => {
    await openConfig(page);
    assert.equal(await page.locator('[data-test="sheet-fullscreen"]').count(), 1);
    assert.equal(await page.locator('[data-test="sheet-a2hs-help"]').count(), 0);
  });

  // #3013: 同じボタンで全画面化／解除の両方ができ、表示名が実状態へ追随すること（Fullscreen API はスタブで切り替える）
  await check("fullscreen-button-toggles", async page => {
    await page.evaluate(() => {
      let fs = null;
      Object.defineProperty(document, "fullscreenElement", { get: () => fs, configurable: true });
      document.documentElement.requestFullscreen = async () => { fs = document.documentElement; document.dispatchEvent(new Event("fullscreenchange")); };
      document.exitFullscreen = async () => { fs = null; document.dispatchEvent(new Event("fullscreenchange")); };
    });
    await openConfig(page);
    const btn = page.locator('[data-test="sheet-fullscreen"]');
    assert.equal(await btn.textContent(), "全画面");
    await btn.click();
    await page.waitForFunction(() => document.querySelector('[data-test="sheet-fullscreen"]')?.textContent === "全画面を解除");
    assert.equal(await page.evaluate(() => !!document.fullscreenElement), true);
    await btn.click();
    await page.waitForFunction(() => document.querySelector('[data-test="sheet-fullscreen"]')?.textContent === "全画面");
    assert.equal(await page.evaluate(() => !!document.fullscreenElement), false);
  });

  await check("manifest-is-linked-and-any-orientation", async page => {
    const href = await page.locator('link[rel="manifest"]').getAttribute("href");
    const m = await page.evaluate(async (h) => (await fetch(h)).json(), href);
    // 縦持ちが基本（VPO01・2026-11-28 オーナー「基本は縦画面で遊ぶ仕様にしていって」）。ホーム画面版も向きを横に固定しない
    assert.equal(m.display, "fullscreen"); assert.equal(m.orientation, "portrait");
    assert(m.icons.length >= 2);
    assert.equal(await page.locator('meta[name="apple-mobile-web-app-capable"]').getAttribute("content"), "yes");
    assert.equal(await page.locator('meta[name="apple-mobile-web-app-status-bar-style"]').getAttribute("content"), "black-translucent");
    assert.equal(await page.locator('link[rel="apple-touch-icon"]').count(), 1);
  });
}, { isMobile: false, hasTouch: false, entry: portraitEntry.href, readySelector: '[data-test="vt-title-new"]' });
