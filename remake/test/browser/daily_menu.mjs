// 全画面MENU（DUI03・#2097）: 実際の日常ループ（runDaily）の HUD から開く4タブ。
// 読むだけで保存データを変えないこと・キー操作・レシピ／チェキの戻り方・盤への入口・オートセーブ・
// 1280×720／横持ちタッチ（844×390・568×320）で紙が舞台に収まりタブに届くことと、
// スマホの縦持ち（390×844・320×568）は回転ガードが HUD・MENU への入力を止め、横へ戻すと同じ状態から続くこと（#2789）を確かめる。
// 縦専用の起動時は、縦のタブや装備の操作だけで進み、裏に横の紙面や操作を作らない（#5702）。
import { savePortrait } from "./portrait.mjs";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { baseURL, sourceStageSuite } from "./support.mjs";
import { rotateThroughGuard } from "./rotate_guard.mjs";

const out = path.resolve(process.env.ARTIFACT_DIR || ".codex/artifacts/remake-browser");
fs.mkdirSync(out, { recursive: true });
const t = (id) => `[data-test="${id}"]`;
const TABS = ["agenda", "people", "items", "status"];

/** 第1章 DAY5 の昼。持ち物・人間関係・記念品・贈り物が埋まった保存を、本物の runDaily で地図まで出す。 */
async function setup(page, { growth = false } = {}) {
  await page.evaluate(async (growth) => {
    (await import("./js/core/growth.js")).setGrowthPreview(growth);
    const core = await import("./js/core/state.js");
    const s = core.newGame();
    Object.assign(s, { phase: "daily", chapter: 1, day: 5, slot: 0, money: 42000, stamina: 80, weatherSeed: 1234 });
    Object.assign(s.flags, { _morning_5: true, _errand_scout_done: true, _delivery_adam_done: true, _delivery_minto_done: true,
      _lime_tut: 1, _lime_opened: true, _intro_minto: true, known_name_minto: true });
    for (const id of ["minto", "naru", "adam", "tsumugi", "rio"]) s.met[id] = true;
    s.contacts.push("minto", "naru", "tsumugi");
    Object.assign(s.affinity, { minto: 40, sumi: 22, naru: 12, tsumugi: 66 });
    s.lovers = ["tsumugi"];
    s.flavorStock = { mint: 44, lemon: 50, double_apple: 12 };
    s.flavorMastery = { mint: 20, lemon: 7 };
    s.keepsakes = ["minto_first_cheki"];
    s.owned.push("suyaki_minto");
    s.relationshipMemories = ["sumi_heat"];
    if (growth) {
      const { ensureGrowth, totalExpFor } = await import("./js/core/growth.js");
      const g = ensureGrowth(s);
      Object.assign(g, { xp: totalExpFor(3), level: 3, settledXp: totalExpFor(3) });
      s.flags._kannon_growth_intro_done = true;
    }
    core.save(); core.load();
    (await import("./js/chapters/ch1.js")).setupHooks();
    (await import("./js/core/ui.js")).clearScreen();
    window.menuRun = (await import("./js/daily/calendar.js")).runDaily({ untilDay: 14, nightEvents: {} })
      .catch((error) => { window.menuError = String(error.stack || error); });
  }, growth);
  await page.locator("#screen .map:not(.done)").waitFor({ timeout: 20000 });
  await page.waitForFunction(() => !document.querySelector('.map[data-revealing="true"]'));
}

const progress = (page) => page.evaluate(() => {
  const copy = JSON.parse(JSON.stringify(window.__remake.state));
  delete copy.savedAt;
  return JSON.stringify(copy);
});

async function settle(page) {
  await page.locator(".dmenu .dm-sheet").evaluate((node) => Promise.all(node.getAnimations().map((a) => a.finished.catch(() => {}))));
}

/** 紙が舞台に収まり、タブ・閉じるが押せる位置にあり、面が横にはみ出さない */
async function assertLayout(page, label) {
  const geometry = await page.evaluate(() => {
    const rect = (n) => { const r = n.getBoundingClientRect(); return { left: r.left, top: r.top, right: r.right, bottom: r.bottom }; };
    const hit = (n) => { const r = n.getBoundingClientRect(); const top = document.elementFromPoint((r.left + r.right) / 2, (r.top + r.bottom) / 2); return n === top || n.contains(top); };
    const sheet = document.querySelector(".dmenu .dm-sheet"), stage = document.getElementById("stage"), panel = document.querySelector(".dmenu .dm-panel");
    return { sheet: rect(sheet), stage: rect(stage), view: { width: innerWidth, height: innerHeight },
      panel: { width: panel.clientWidth, height: panel.clientHeight, scrollWidth: panel.scrollWidth },
      controls: [...document.querySelectorAll(".dmenu .dm-tab, .dmenu .dm-close")].map((n) => ({ test: n.dataset.test, rect: rect(n), hit: hit(n) })) };
  });
  const inside = (a, b) => a.left >= b.left - 1 && a.top >= b.top - 1 && a.right <= b.right + 1 && a.bottom <= b.bottom + 1;
  assert(inside(geometry.sheet, geometry.stage), `${label}: MENU sheet escapes the stage ${JSON.stringify(geometry)}`);
  assert(geometry.sheet.right <= geometry.view.width + 1 && geometry.sheet.bottom <= geometry.view.height + 1, `${label}: MENU leaves the viewport`);
  assert(geometry.panel.height > 80, `${label}: MENU panel has no room ${JSON.stringify(geometry.panel)}`);
  assert(geometry.panel.scrollWidth <= geometry.panel.width + 1, `${label}: MENU panel scrolls sideways ${JSON.stringify(geometry.panel)}`);
  for (const control of geometry.controls) {
    assert(inside(control.rect, geometry.sheet), `${label}: ${control.test} is outside the sheet`);
    assert(control.hit, `${label}: ${control.test} is covered`);
  }
}

/** 体力の横の「?」（#2859・2026-11-08 オーナー指摘）: 見た目は帯の文字に合う小さな丸で、体力の文字と中心線がそろい、
 *  帯の高さを押し広げない。押せる範囲は透明な余白で実寸 38px 以上。押すと説明が開き、もう一度で閉じる。 */
async function assertConditionHelp(page, label, press) {
  const help = page.locator(t("menu-condition-help"));
  const g = await help.evaluate((node) => {
    const k = parseFloat(getComputedStyle(document.getElementById("stage")).getPropertyValue("--k")) || 1;
    const r = node.getBoundingClientRect(), value = node.parentElement.querySelector(":scope > b").getBoundingClientRect();
    const hit = getComputedStyle(node, "::before"), w = parseFloat(hit.width) * k, h = parseFloat(hit.height) * k;
    const cx = (r.left + r.right) / 2, cy = (r.top + r.bottom) / 2;
    const reach = [[cx - w / 2 + 1, cy], [cx + w / 2 - 1, cy], [cx, cy - h / 2 + 1], [cx, cy + h / 2 - 1]]
      .every(([x, y]) => document.elementFromPoint(x, y) === node);
    return { stage: r.width / k, real: [w, h], dy: Math.abs(cy - (value.top + value.bottom) / 2), tallerThanValue: r.height - value.height, gap: r.left - value.right, reach };
  });
  assert(g.stage >= 24 && g.stage <= 32, `${label}: the ? circle should be a small 26–30px mark on the stage ${JSON.stringify(g)}`);
  assert(g.real.every((v) => v >= 38), `${label}: the ? must stay tappable over 38px real ${JSON.stringify(g)}`);
  assert(g.reach, `${label}: the transparent tap area reaches the button ${JSON.stringify(g)}`);
  assert(g.dy <= 2, `${label}: the ? sits on the same centre line as the condition ${JSON.stringify(g)}`);
  assert(g.tallerThanValue <= 0.5, `${label}: the ? must not make the summary band taller ${JSON.stringify(g)}`);
  assert(g.gap >= 0 && g.gap <= 12, `${label}: the ? sits right after the condition ${JSON.stringify(g)}`);
  const tip = page.locator(t("menu-condition"));
  assert(await tip.isHidden());
  await press(help);
  assert(await tip.isVisible(), `${label}: the ? opens the condition note`);
  assert.equal(await help.getAttribute("aria-expanded"), "true");
  await press(help);
  assert(await tip.isHidden(), `${label}: the ? closes the condition note`);
  assert.equal(await help.getAttribute("aria-expanded"), "false");
}

async function visitTabs(page, label, press) {
  for (const tab of TABS) {
    await press(t(`menu-tab-${tab}`));
    assert.equal(await page.locator(".dmenu").getAttribute("data-tab"), tab);
    assert.equal(await page.locator(t(`menu-tab-${tab}`)).getAttribute("aria-selected"), "true");
    await assertLayout(page, `${label}/${tab}`);
    await savePortrait(page, { path: path.join(out, `daily-menu-${label}-${tab}.png`) });
  }
}

await sourceStageSuite("daily-menu", async (check) => {
  await check("portrait-menu-without-hidden-tabs", async page => {
    await page.evaluate(async () => {
      const s = (await import("./js/core/state.js")).newGame();
      Object.assign(s, { phase: "daily", day: 5 });
      s.owned.push("suyaki_minto");
      document.body.dataset.screen = "daily";
      void (await import("./js/daily/menu.js")).openMenu({ canSave: () => false });
    });
    const menu = id => page.locator(t("sheet-menu-" + id));
    const marker = page.locator("#modal > .dmenu");
    const checkPage = async (tab, id) => {
      await menu(id).waitFor();
      assert.equal(await marker.getAttribute("data-tab"), tab);
      assert.equal(await marker.evaluate(node => node.childElementCount), 0, `${id} の裏に横の紙面を作らない`);
      assert.equal(await page.locator(t("vt-chip-tab-" + tab)).getAttribute("aria-pressed"), "true");
    };
    await checkPage("agenda", "agenda");
    assert.equal(await page.locator("#stage").evaluate(node => node.getClientRects().length), 0);
    await page.locator(t("vt-chip-tab-people")).tap();
    await checkPage("people", "people");
    await menu("person-sumi").tap();
    await menu("person-detail-sumi").waitFor();
    await page.keyboard.press("4");
    await checkPage("status", "level");
    await page.keyboard.press("q");
    // 未発見でも持ち物にレシピ帳の入口があり、用品と並べて最初から見える。
    await checkPage("items", "group-recipes");
    assert.equal((await menu("group-recipes").textContent()).trim(), "レシピ帳");
    assert.equal(await menu("group-shisha").getAttribute("aria-expanded"), "false");
    assert(await menu("group-recipes").evaluate(node => node.getBoundingClientRect().bottom <= node.closest(".rs-body").getBoundingClientRect().bottom));
    await menu("group-shisha").tap();
    await checkPage("items", "slot-bowl");
    await menu("slot-bowl").tap();
    await page.locator(t("sheet-opt-suyaki_minto")).tap();
    await checkPage("items", "gear-back");
    await page.locator(t("sheet-setup-compare")).tap();
    await checkPage("items", "compare-details");
    await page.keyboard.press("Escape");
    await page.locator(t("vt-loadout-ok")).waitFor();
    assert.equal(await page.locator(t("sheet-opt-suyaki_minto")).getAttribute("aria-pressed"), "true");
    await page.keyboard.press("Escape");
    await checkPage("items", "slot-bowl");
    assert.match(await menu("slot-bowl").innerText(), /シリコンボウル/);
    await page.keyboard.press("Escape");
    await marker.waitFor({ state: "detached" });
  }, { viewport: { width: 320, height: 568 }, isMobile: true, hasTouch: true, reducedMotion: "reduce",
    pageEntry: `${baseURL}${baseURL.includes("?") ? "&" : "?"}look=vertical&verticalOnly=1`, pageReadySelector: t("vt-title-new") });

  // 横の舞台は描かない。STATUS の人間関係とレシピ詳細は、本文幅を測れるよう隠し置き場に接続したまま残す。
  await check("portrait-status-text-stays-measurable", async page => {
    await page.evaluate(async () => {
      const core = await import("./js/core/state.js");
      const s = core.newGame();
      Object.assign(s, { phase: "daily", day: 5, slot: 0, flavors: ["double_apple"] });
      s.met.sumi = true;
      core.save(); core.load();
      void (await import("./js/daily/status.js")).openStatus();
    });
    const status = page.locator(".status-modal");
    await status.waitFor({ state: "attached" });
    await page.locator('.status-modal [data-tab="people"]').evaluate(node => node.click());
    const people = await page.evaluate(() => {
      const row = document.querySelector('.status-modal .pp-row[data-person="sumi"]');
      const stage = document.getElementById("stage");
      const hit = document.elementFromPoint(innerWidth / 2, innerHeight / 2);
      return {
        parked: document.getElementById("vt-measure")?.contains(row) === true,
        connected: !!row?.isConnected,
        width: row?.clientWidth || 0,
        text: row?.innerText || "",
        stageRects: stage.getClientRects().length,
        stageAnims: stage.getAnimations({ subtree: true }).length,
        covered: !hit?.closest("#vt-measure"),
      };
    });
    assert.equal(people.parked, true, JSON.stringify(people));
    assert.equal(people.connected, true);
    assert(people.width > 200, `relationship row has no measurable width ${JSON.stringify(people)}`);
    assert.match(people.text, /スミ|好感度|♥/);
    assert.equal(people.stageRects, 0);
    assert.equal(people.stageAnims, 0);
    assert.equal(people.covered, true, "the measure park must not paint over the vertical screen");
    await page.locator('.status-modal [data-tab="items"]').evaluate(node => node.click());
    await page.locator(t("recipe-sumi_basic")).evaluate(node => node.click());
    const recipe = await page.evaluate(() => {
      const text = document.querySelector(".status-modal .recipe-detail-text");
      const sample = text?.querySelector("p");
      return {
        parked: document.getElementById("vt-measure")?.contains(text) === true,
        width: text?.clientWidth || 0,
        height: text?.clientHeight || 0,
        scroll: text?.scrollHeight || 0,
        line: sample?.clientWidth || 0,
        copy: text?.innerText || "",
      };
    });
    assert.equal(recipe.parked, true, JSON.stringify(recipe));
    assert(recipe.width > 200, `recipe detail has no measurable width ${JSON.stringify(recipe)}`);
    assert(recipe.scroll >= recipe.height && recipe.height > 0, JSON.stringify(recipe));
    assert(recipe.line > 40 && recipe.line <= recipe.width, JSON.stringify(recipe));
    assert.match(recipe.copy, /材料/);
    await page.locator('[data-test="status-close"]').evaluate(node => node.click());
    await page.waitForFunction(() => !document.querySelector("#modal.show") && !document.getElementById("vt-measure"));
    assert.equal(await page.locator("#modal").evaluate(node => node.parentElement?.id), "stage");
  }, { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, reducedMotion: "reduce",
    pageEntry: `${baseURL}${baseURL.includes("?") ? "&" : "?"}look=vertical&verticalOnly=1`, pageReadySelector: t("vt-title-new") });

  await check("pc-tabs-keys-readonly", async (page) => {
    await setup(page);
    assert.equal(await page.locator(t("hud-status")).count(), 0, "the pentagon status button is retired (DUI05)");
    const before = await progress(page);
    // 手帳を開くだけで予定が読め、育成は専用タブから開く。
    await page.keyboard.press("m");
    await page.locator(".dmenu").waitFor();
    await settle(page);
    assert.equal(await page.locator(".dmenu").getAttribute("data-tab"), "agenda");
    assert(await page.locator(t("menu-agenda")).isVisible());
    assert.equal(await page.locator(t("menu-level")).count(), 0);
    const summary = await page.locator(t("menu-summary")).innerText();
    assert.match(summary, /DAY\s*5\s*\/14/); assert.match(summary, /あと9日/); assert.match(summary, /42,000円/);
    await assertConditionHelp(page, "pc", (n) => n.click());
    // 盤の公開前は旧5能力の行。三角・五角形のグラフは出さない（DUI03・04）
    await page.locator(t("menu-tab-status")).click();
    assert.equal(await page.locator(".dmenu .dm-stat").count(), 5);
    assert.equal(await page.locator(".dmenu svg, .dmenu .radar").count(), 0);
    await page.locator(t("menu-stat-insight")).click();
    const effect = page.locator('.dm-row[aria-expanded="true"] + .dm-note');
    assert.match(await effect.innerText(), /【洞察】/);
    await page.locator(t("menu-stat-insight")).click();
    assert.equal(await effect.count(), 0);
    // 数字キー・Q/E・矢印でタブを移る
    for (const [key, tab] of [["2", "people"], ["e", "items"], ["e", "status"], ["q", "items"], ["4", "status"], ["e", "agenda"], ["1", "agenda"]]) {
      await page.keyboard.press(key);
      assert.equal(await page.locator(".dmenu").getAttribute("data-tab"), tab, `key ${key}`);
    }
    await page.locator(t("menu-tab-agenda")).focus();
    await page.keyboard.press("ArrowDown");
    assert.equal(await page.locator(".dmenu").getAttribute("data-tab"), "people");
    // 人間関係: 会った人だけ。行を開くと直近の思い出、恋人は札
    assert.equal(await page.locator(".dmenu .dm-person").count(), 6);
    assert.equal(await page.locator(`${t("menu-person-tsumugi")} .rel-lover`).innerText(), "恋人");
    await page.locator(t("menu-person-sumi")).click();
    assert.equal(await page.locator(t("menu-person-sumi")).getAttribute("aria-expanded"), "true");
    assert.match(await page.locator(t("menu-person-detail-sumi")).innerText(), /今の一台を見ろ/);
    await page.locator(t("menu-person-minto")).click();
    assert.equal(await page.locator(t("menu-person-detail-sumi")).isVisible(), false, "one row open at a time");
    assert.doesNotMatch(await page.locator(t("menu-person-detail-minto")).innerText(), /贈り物：/, "贈り物欄は廃止");
    await savePortrait(page, { path: path.join(out, "daily-menu-pc-people-open.png") });
    // 常連図鑑は人間関係タブの中（#4871）。左の帯には出さない
    assert.equal(await page.locator(`.dmenu .dm-panel ${t("menu-floor-guest-book")}`).count(), 1);
    assert.equal(await page.locator(`.dmenu .dm-side ${t("menu-floor-guest-book")}`).count(), 0);
    // 持ち物: 葉の在庫と熟練度、レシピの詳細から戻る。チェキ・プリはギャラリーで見るので持ち物に出さない（#4871）
    await page.keyboard.press("3");
    assert.equal(await page.locator(".dmenu .dm-item-group[open]").count(), 0);
    await page.locator(t("menu-group-shisha")).click();
    assert.equal(await page.locator(".dmenu .dm-flavor").count(), 3);
    assert.match(await page.locator(t("menu-flavor-mint")).innerText(), /44g[\s\S]*Lv\.3/);
    await page.locator(t("menu-group-recipes")).click();
    await page.locator(t("sample-leaf-double_apple")).click();
    await page.locator(t("recipe-sumi_basic")).click();
    await page.locator(t("recipe-detail")).waitFor();
    await page.locator(t("menu-config")).click();
    await page.locator(t("cfg-close")).click();
    assert(await page.locator(t("recipe-detail")).isVisible());
    assert.equal(await page.locator(".dm-recipe > :first-child").getAttribute("data-test"), "recipe-back");
    await savePortrait(page, { path: path.join(out, "daily-menu-pc-recipe.png") });
    await page.keyboard.press("Escape");
    await page.locator(t("recipe-detail")).waitFor({ state: "detached" });
    assert.equal(await page.evaluate(() => document.activeElement?.dataset.test), "recipe-sumi_basic");
    assert.equal(await page.locator(`${t("keepsake-minto_first_cheki")}, ${t("menu-keepsakes")}`).count(), 0);
    assert.match(await page.locator(t("menu-slot-bowl")).innerText(), /ハガル[\s\S]*シリコンボウル/);
    assert.match(await page.locator(t("menu-slot-hms")).innerText(), /ヒーマネ[\s\S]*ロートスHMD/);
    await page.locator(t("menu-equipment-types")).click();
    assert.equal(await page.locator(".dm-equip-catalog").count(), 2);
    for (const catalog of await page.locator(".dm-equip-catalog").all()) {
      assert.equal(await catalog.locator(".dm-equip-type").count(), 3);
    }
    assert(await page.locator(t("menu-equip-suyaki_minto")).isVisible());
    await page.locator(t("menu-equipment-types")).click();
    // 使用中の機材は文字でも分かる
    assert.match(await page.locator(`${t("menu-equipment")} .dm-chip.on`).first().innerText(), /使用中/);
    assert.equal(await page.locator(".dmenu").count(), 1);
    await visitTabs(page, "pc", (sel) => page.locator(sel).click());
    assert.equal(await page.locator('[data-test="menu-save"], [data-test="menu-load"]').count(), 0);
    // 見るだけ: タブを全部見ても保存データは変わらない
    assert.equal(await progress(page), before);
    await page.keyboard.press("M");
    await page.locator(".dmenu").waitFor({ state: "detached" });
    assert.equal(await page.locator("#modal.show").count(), 0);
    assert.equal(await page.evaluate(() => window.menuError || null), null);
  });

  await check("pc-level-growth-entry", async (page) => {
    await setup(page, { growth: true });
    assert.equal(await page.locator(t("hud-hidane")).isVisible(), false);
    assert.doesNotMatch(await page.locator(t("hud-menu")).getAttribute("aria-label"), /火種/);
    await page.locator(t("hud-menu")).click();
    await page.locator(".dmenu").waitFor();
    await settle(page);
    assert.equal(await page.locator(t("menu-board")).count(), 0);
    const before = await progress(page);
    await page.locator(t("menu-tab-status")).click();
    assert.match(await page.locator(t("menu-level")).innerText(), /レベル\s*3[\s\S]*経験値/);
    assert.equal(await page.locator(t("menu-hidane")).count(), 0);
    assert.doesNotMatch(await page.locator(".dmenu").innerText(), /心得の盤|火種|才能|感覚|理論/);
    assert.equal(await page.locator(".dm-forecast").count(), 2);
    assert.equal(await page.locator(".dmenu .radar").count(), 0);
    await assertLayout(page, "pc-growth");
    await savePortrait(page, { path: path.join(out, "daily-menu-pc-growth-status.png") });
    await page.locator(t("menu-known")).click();
    assert.match(await page.locator(".dmenu").innerText(), /Lv\.3/);
    assert.equal(await page.locator(t("growth-board")).count(), 0);
    await page.locator(t("menu-close")).click();
    await page.locator(".dmenu").waitFor({ state: "detached" });
    assert.equal(await progress(page), before, "Checking growth in MENU spends nothing");
  });

  await check("pc-system-save-and-guard", async (page) => {
    await setup(page);
    await page.locator(t("hud-menu")).click();
    // システムタブは撤去（#4871）: 設定とタイトルへ戻るは左の帯に独立。規則・DAY2の案内は出さない
    assert.equal(await page.locator(t("menu-tab-system")).count(), 0);
    assert(await page.locator(`.dmenu .dm-side ${t("menu-config")}`).isVisible());
    assert(await page.locator(`.dmenu .dm-side ${t("menu-title")}`).isVisible());
    assert.equal(await page.locator(`${t("menu-rules")}, ${t("menu-day2-guide")}`).count(), 0);
    // スロットノートは人間関係タブの図鑑の並び（#4871 オーナー指示 2026-12-09）。スロット導入前は出さない
    assert.equal(await page.locator(t("menu-reel")).count(), 0);
    await page.locator(t("menu-close")).click();
    await page.locator(".dmenu").waitFor({ state: "detached" });
    await page.evaluate(async () => { (await import("./js/core/state.js")).state.reel.installed = true; });
    await page.locator(t("hud-menu")).click();
    await page.locator(t("menu-tab-people")).click();
    const slotNote = page.locator(`.dmenu .dm-panel .dm-books ${t("menu-reel")}`);
    assert.equal(await slotNote.count(), 1, "スロットノートは人間関係タブの図鑑の並び");
    await slotNote.click();
    await page.locator(".dmenu").waitFor({ state: "detached" });
    await page.locator(t("reel-note")).waitFor({ timeout: 10000 });
    await page.locator(t("reel-note-close")).click();
    await page.locator(t("reel-note")).waitFor({ state: "detached" });
    await page.locator(".dmenu").waitFor();
    assert.equal(await page.locator(".dmenu").getAttribute("data-tab"), "people", "スロットノートを閉じると人間関係タブへ戻る");
    assert.equal(await page.locator('[data-test="menu-save"], [data-test="menu-load"]').count(), 0);
    // 設定を閉じると MENU の元のタブへ戻る
    await page.locator(t("menu-tab-items")).click();
    await page.locator(t("menu-config")).click();
    await page.locator(t("cfg-close")).click();
    await page.locator(".dmenu").waitFor();
    assert.equal(await page.locator(".dmenu").getAttribute("data-tab"), "items");
    await page.locator(t("menu-close")).click();
    await page.locator(".dmenu").waitFor({ state: "detached" });
    await page.evaluate(async () => {
      // 撤去した system タブを指定されても、手帳で開く（店番などの古い呼び出し）
      window.guarded = (await import("./js/daily/menu.js")).openMenu({ tab: "system", canSave: () => false });
    });
    await page.locator(".dmenu").waitFor();
    assert.equal(await page.locator(".dmenu").getAttribute("data-tab"), "agenda");
    assert.match(await page.locator(t("menu-save-note")).innerText(), /最後のオートセーブから再開/);
    await page.locator(t("menu-close")).click();
    assert.equal(await page.evaluate(() => window.guarded), null);
  });

  await check("touch-landscape", async (page) => {
    await setup(page);
    await page.locator(t("hud-menu")).tap();
    await page.locator(".dmenu").waitFor();
    await settle(page);
    // 固定ステージ（2026-11-09 オーナー決定・#3035）: 844×390 でもステージは 1280×720 の固定構図で、
    // 紙は PC と同じくステージの端から 24px まで広がる。ワイド拡張（#2861）は廃止した。
    const wide = await page.evaluate(() => {
      const stage = document.getElementById("stage"), k = parseFloat(getComputedStyle(stage).getPropertyValue("--k")) || 1;
      const s = document.querySelector(".dmenu .dm-sheet").getBoundingClientRect(), r = stage.getBoundingClientRect();
      return { wide: stage.hasAttribute("data-wide"), left: Math.round((s.left - r.left) / k), right: Math.round((r.right - s.right) / k) };
    });
    assert.deepEqual(wide, { wide: false, left: 24, right: 24 });
    await page.locator(t("menu-tab-status")).tap();
    // タブの説明は常に出さず、見出し横の「?」で開く（2026-11-08 オーナー指示「説明の分量を減らす」）。行の効き目は行を押した時だけ出す
    assert.equal(await page.locator(".dmenu .dm-panel > .dm-note").isVisible(), false);
    assert(await page.locator(t("menu-help-text-status")).isHidden());
    await page.locator(t("menu-help-status")).tap();
    assert.match(await page.locator(t("menu-help-text-status")).innerText(), /この章のはじめから伸びた能力/);
    assert.equal(await page.locator(t("menu-help-status")).getAttribute("aria-expanded"), "true");
    await page.locator(t("menu-help-status")).tap();
    assert(await page.locator(t("menu-help-text-status")).isHidden());
    await assertConditionHelp(page, "landscape", (n) => n.tap());
    await visitTabs(page, "landscape", (sel) => page.locator(sel).tap());
    await page.getByRole("button", { name: "ゲームへ戻る", exact: true }).tap();
    await page.locator(".dmenu").waitFor({ state: "detached" });
  }, { viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true });

  // 縦持ちで始める（#2789・#2794: スマホの縦持ちは回転ガードで止める）。ガード越しの操作が届かないことを見てから、
  // 横持ち（small は 568×320）へ戻して MENU の配置を検査し、開いたまま縦へ回してもう一度止まることを見る。
  for (const [label, portrait, landscape] of [
    ["portrait-rotate", { width: 390, height: 844 }, { width: 844, height: 390 }],
    ["small-rotate", { width: 320, height: 568 }, { width: 568, height: 320 }],
  ]) {
    await check(label, async (page) => {
      await setup(page);
      assert.equal(await page.locator("body.game-ds").count(), 0);
      const state = async () => ({ menu: await page.locator(".dmenu").count(),
        tab: await page.evaluate(() => document.querySelector(".dmenu")?.dataset.tab || null), progress: await progress(page) });
      await rotateThroughGuard(page, { portrait, landscape, targets: [page.locator(t("hud-menu"))], state, label: `${label}/hud` });
      await page.locator(t("hud-menu")).tap();
      await page.locator(".dmenu").waitFor();
      await settle(page);
      await assertLayout(page, `${label}/landscape`);
      await visitTabs(page, label, (sel) => page.locator(sel).tap());
      await rotateThroughGuard(page, { portrait, landscape, state, label: `${label}/menu`,
        targets: [page.locator(t("menu-tab-status")), page.locator(t("menu-tab-items")), page.locator(t("menu-close"))] });
      await assertLayout(page, `${label}/after-rotation`);
      await page.locator(t("menu-close")).tap();
      await page.locator(".dmenu").waitFor({ state: "detached" });
    }, { viewport: portrait, isMobile: true, hasTouch: true, reducedMotion: "reduce" });
  }
// 成長画面の操作はこの検査で行う
}, { acknowledgeGrowth: false });
