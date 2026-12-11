// 実画面で、連続回復/消耗/容量変更/ロード、通知経由LIME、実バイトのSKIP、登場時BGMと腹話術を確認。
import assert from "node:assert/strict";
import fs from "node:fs";
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)("playwright");
const browser = await chromium.launch({ headless: true, args: ["--autoplay-policy=no-user-gesture-required"],
  executablePath: process.env.CHROME_EXECUTABLE_PATH || "/usr/bin/chromium" });
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(process.env.BASE_URL || "http://127.0.0.1:8123/remake/");
  await page.waitForSelector('[data-test="title-new"]');
  await page.evaluate(async () => {
    const core = await import("./js/core/state.js"), stats = await import("./js/core/stats.js");
    const ui = await import("./js/core/ui.js"), hud = await import("./js/daily/hud.js"), map = await import("./js/daily/map.js");
    const phone = await import("./js/daily/phone.js"), vn = await import("./js/vn/engine.js");
    const audio = await import("./js/core/audio.js"), tonari = await import("./js/daily/tonari.js"), { DB } = await import("./js/core/data.js");
    window.T = { core, stats, ui, hud, map, phone, vn, audio, tonari, DB };
    core.newGame(); core.state.phase = "daily"; hud.initHud({}); hud.showHud();
    audio.unlockAudio(); await ui.warmUiArt();
  });
  const levels = () => page.evaluate(() => ({
    hud: document.querySelector(".hud-bar b").style.width,
    hudHealth: document.querySelector(".hud-stamina").dataset.health,
    cards: document.querySelectorAll(".gain-card.stamina").length,
  }));
  await page.evaluate(() => { T.core.state.stamina = 30; T.stats.addStamina(40); });
  await page.waitForTimeout(350);
  let value = await levels(); assert.equal(value.hud, "70%"); assert.equal(value.cards, 0);
  await page.evaluate(() => { T.stats.addStamina(-60); T.stats.addStamina(20); });
  value = await levels(); assert.equal(value.hud, "30%"); assert.equal(value.cards, 0);
  assert.equal(value.cards, 0); assert.equal(value.hudHealth, "yellow");
  // 最大体力が伸びるとゲージの割合が下がる。旧しくみ（?growth=0）は根性の段、心得の盤（通常プレイの既定・SBD97）は体力のマス
  const board = await page.evaluate(async () => (await import("./js/core/growth-mode.js")).growthEnabled());
  await page.evaluate(async (board) => {
    if (!board) { T.core.state.stats.guts = 20; T.stats.gainStat("guts", 1); return; }
    const g = (await import("./js/core/growth.js")).ensureGrowth(); g.nodes.push("B1"); // 最大体力 ＋10（100→110。近くの帯×2・SBD111。基準は SBD160 で4→5）
    (await import("./js/core/bus.js")).emit("hud");
  }, board);
  const grownHud = "27%"; // 盤（30/110。SBD160 で体力のマスが＋10）も旧しくみも27%
  value = await levels(); assert.equal(value.hud, grownHud); assert.equal(value.cards, 0);
  await page.evaluate(() => { T.core.save(); T.core.newGame(); });
  assert.equal((await levels()).cards, 0, "New game kept the old recovery notice");
  await page.evaluate(() => T.core.load());
  assert.equal((await levels()).hud, grownHud, "Loaded HUD did not match the loaded state");
  await page.evaluate(() => T.ui.bannersIdle());
  await page.evaluate(() => {
    T.core.state.stats.guts = 10; T.core.state.stamina = 10;
    if (T.core.state.growth) T.core.state.growth.nodes = []; // 盤の体力のマスも外して最大体力100に戻す
    for (let i = 0; i < 3; i++) T.ui.banner(`通知 ${i}`);
    T.stats.addStamina(50); T.stats.addStamina(-40);
  });
  await page.waitForTimeout(350);
  value = await levels(); assert.equal(value.hud, "20%"); assert.equal(value.cards, 0);
  assert.equal(value.hudHealth, "red", "HUD used an old condition after queued notices");
  await page.evaluate(() => T.ui.bannersIdle());
  console.log("[playtest UI] PASS: HUD stays aligned without recovery notices through drain, capacity change, queue and save reload");

  await page.evaluate(() => {
    T.core.state.day = 2; T.core.state.slot = 0;
    T.core.state.contacts = ["tsumugi"]; T.core.state.met.tsumugi = true;
    T.core.state.inbox = [{ id: "probe", day: 2, read: false, done: false, log: [],
      msg: { id: "probe", sender: "tsumugi", type: "chat", messages: ["おはよう"] } }];
    delete T.core.state.flags._lime_tut;
    T.map.chooseSpot(); T.phone.limeCoach(() => {});
    T.phone.pushNotice(1, { onOpen: (sender) => { T.lime = T.phone.openLime({ sender }); } });
  });
  assert.equal(await page.locator(".lime-coach").count(), 1);
  await page.locator('[data-test="lime-notice"]').click();
  assert.equal(await page.locator(".lime-coach").count(), 0, "Notification opening kept the tutorial overlay");
  await page.locator('[data-test="phone-next"]').click(); await page.locator('[data-test="phone-close"]').click();
  await page.evaluate(() => T.lime);
  assert.equal(await page.locator(".lime-coach, .lime-tip").count(), 0);
  console.log("[playtest UI] PASS: top notification opens LIME and removes the guide before and after closing");

  // #2447: production reward cards and the first-LIME coach at desktop / touch widths.
  for (const touch of [false, true]) {
    const context = await browser.newContext({ viewport: touch ? { width: 844, height: 390 } : { width: 1280, height: 720 },
      hasTouch: touch, isMobile: touch });
    const probe = await context.newPage();
    try {
      await probe.goto(process.env.BASE_URL || "http://127.0.0.1:8123/remake/");
      await probe.locator('[data-test="title-new"]').waitFor();
      await probe.locator("#boot").waitFor({ state: "detached" });
      await probe.evaluate(async () => {
        const core = await import("./js/core/state.js"), ui = await import("./js/core/ui.js"), phone = await import("./js/daily/phone.js");
        const hud = await import("./js/daily/hud.js");
        (await import("./js/core/ui-theme.js")).applyUiTheme("paper");
        core.newGame(); Object.assign(core.state, { phase: "daily", day: 5, slot: 0 });
        core.state.met.tsumugi = true; core.state.contacts = ["tsumugi"];
        core.state.inbox = [{ id: "ui2447", day: 5, read: false, done: false, log: [],
          msg: { id: "ui2447", sender: "tsumugi", type: "chat", messages: ["おはよう"] } }];
        ui.showScreen("map", document.createElement("div"));
        hud.initHud({}); hud.showHud();
        window.P = { core, ui, phone, opens: 0, resources: JSON.stringify([core.state.day, core.state.slot, core.state.money, core.state.stamina]) };
        phone.limeCoach(() => { P.opens++; P.closed = phone.openLime(); });
        for (const bond of [false, true]) ui.gainCard({ kind: "affinity", bond, badge: "つ", top: bond ? "BOND" : "AFFINITY",
          main: "つむぎ", sub: "心の距離が少し近づいた" });
      });
      await probe.locator(".gain-card.affinity").first().waitFor();
      await probe.waitForTimeout(500); // production entrance animation
      const readContrasts = () => probe.locator(".gain-card.affinity").evaluateAll(nodes => {
        const rgba = css => {
          const values = css.match(/[\d.]+/g).map(Number);
          return [...values.slice(0, 3), values[3] ?? 1];
        };
        const over = (front, back) => {
          const alpha = front[3] + back[3] * (1 - front[3]);
          return [...front.slice(0, 3).map((v, i) => alpha ?
            (v * front[3] + back[i] * back[3] * (1 - front[3])) / alpha : 0), alpha];
        };
        const luminance = rgba => {
          const rgb = rgba.slice(0, 3).map(n => { const s = n / 255; return s <= .04045 ? s / 12.92 : ((s + .055) / 1.055) ** 2.4; });
          return rgb[0] * .2126 + rgb[1] * .7152 + rgb[2] * .0722;
        };
        return nodes.flatMap(node => [...node.querySelectorAll(".gc-main, .gc-top, .gc-sub")].map(text => {
          // Include the name's own translucent plaque, not just the whole card.
          // Fail explicitly if a future image/opacity layer makes color-only measurement insufficient.
          let background = [0, 0, 0, 0];
          for (let layer = text; layer && background[3] < 1; layer = layer.parentElement) {
            const style = getComputedStyle(layer);
            if (style.backgroundImage !== "none" || style.borderImageSource !== "none" || +style.opacity !== 1)
              throw new Error(`Unmeasured affinity background layer: ${layer.className}`);
            background = over(background, rgba(style.backgroundColor));
          }
          if (background[3] !== 1) throw new Error("No opaque affinity background found");
          const foreground = over(rgba(getComputedStyle(text).color), background);
          const fg = luminance(foreground), bg = luminance(background);
          return { bond: node.classList.contains("bond"), selector: text.className, text: text.textContent,
            color: getComputedStyle(text).color, ownBackground: getComputedStyle(text).backgroundColor,
            background, contrast: (Math.max(fg, bg) + .05) / (Math.min(fg, bg) + .05) };
        }));
      });
      const cards = await readContrasts();
      assert.equal(cards.length, 6, "Name, heading and supplement for ordinary affinity and bond");
      assert.deepEqual([...new Set(cards.map(row => row.bond))], [false, true]);
      for (const row of cards) {
        assert(row.contrast >= 4.5, `paper affinity effective contrast: ${JSON.stringify(row)}`);
        if (row.selector === "gc-main") {
          assert.equal(row.color, "rgb(255, 255, 255)", "Keep main's white name label");
          assert.equal(row.ownBackground, "rgba(26, 14, 30, 0.9)", "Keep main's translucent dark plaque");
        }
      }
      // Negative control: the old high-specificity paper-ink override must fail on the dark plaque.
      await probe.locator(".gain-card.affinity .gc-main").evaluateAll(ns => ns.forEach(n => n.style.color = "var(--paper-ink)"));
      const broken = (await readContrasts()).filter(row => row.selector === "gc-main");
      assert.equal(broken.length, 2);
      assert(broken.every(row => row.contrast < 4.5), "Detector missed the old dark-on-dark regression");
      await probe.locator(".gain-card.affinity .gc-main").evaluateAll(ns => ns.forEach(n => n.style.removeProperty("color")));
      assert((await readContrasts()).every(row => row.contrast >= 4.5), "Restored production styles must pass");
      console.log(`[playtest UI] #2447 effective contrast (${touch ? "touch" : "desktop"}): ${JSON.stringify(cards)}`);
      const shots = process.env.ARTIFACT_DIR || ".codex/artifacts/remake-browser";
      fs.mkdirSync(shots, { recursive: true });
      await probe.screenshot({ path: `${shots}/2447-affinity-${touch ? "touch" : "desktop"}.png` });
      await probe.evaluate(() => P.ui.bannersIdle());
      await probe.screenshot({ path: `${shots}/2447-lime-coach-${touch ? "touch" : "desktop"}.png` });
      const geometry = await probe.evaluate(() => {
        const bubble = document.querySelector(".lc-bubble").getBoundingClientRect(), icon = document.querySelector(".hud-lime").getBoundingClientRect();
        return { clear: bubble.top >= icon.bottom + 1, fits: bubble.left >= 0 && bubble.right <= innerWidth && bubble.bottom <= innerHeight };
      });
      assert(geometry.clear && geometry.fits, `coach covers icon or viewport: ${JSON.stringify(geometry)}`);
      const bubble = probe.getByRole("button", { name: "案内からLIMEを開く" });
      await bubble.evaluate(n => { window.retainedCoach = n; });
      if (touch) await bubble.tap(); else { await bubble.focus(); await probe.keyboard.press("Enter"); }
      await probe.locator('[data-test="phone-close"]').waitFor();
      assert.equal(await probe.locator(".lime-coach").count(), 0);
      await probe.evaluate(() => { retainedCoach.click(); retainedCoach.click(); });
      assert.equal(await probe.evaluate(() => P.opens), 1, "Repeated input must not reopen the active phone");
      await probe.locator('[data-test="phone-close"]').click();
      await probe.evaluate(() => P.closed);
      assert.equal(await probe.evaluate(() => P.opens), 1);
      assert.equal(await probe.evaluate(() => JSON.stringify([P.core.state.day, P.core.state.slot, P.core.state.money, P.core.state.stamina]) === P.resources), true);
      // Existing highlighted-icon route still opens; a retained old-owner handler cannot open another save.
      await probe.evaluate(() => { delete P.core.state.flags._lime_tut; P.phone.limeCoach(() => P.opens++); });
      await probe.getByRole("button", { name: "LIMEを開く", exact: true }).click();
      assert.equal(await probe.evaluate(() => P.opens), 2);
      assert.equal(await probe.locator(".lime-coach").count(), 0);
      await probe.evaluate(() => {
        delete P.core.state.flags._lime_tut; P.phone.limeCoach(() => P.opens++);
        const old = document.querySelector(".lc-bubble"); P.core.newGame(); old.click(); old.click();
      });
      assert.equal(await probe.evaluate(() => P.opens), 2, "old owner's coach reopened LIME");
      console.log(`[playtest UI] PASS: #2447 affinity contrast and coach keyboard/tap/close/reopen/owner (${touch ? "touch" : "desktop"})`);
    } finally { await context.close(); }
  }

  await page.evaluate(() => {
    // このプローブは未読の場面を SKIP で進める前提。U-08 で既定が「既読のみ」になったため、ここだけ従来の前提に戻す（#4214）。
    T.core.config.skipSeenOnly = false;
    T.core.newGame(); Object.assign(T.core.state, { phase: "daily", day: 4, stamina: 70 });
    // DAY4 のシフト後のお使い（あげはの初登場・tonari.js afterShiftErrand）も、カメオと同じく済ませておく。
    // 初登場のカットインは SKIP を止める仕様（#4875）なので、残すとここで SKIP が切れて上がりの画面まで進まない。
    Object.assign(T.core.state.flags, { _intro_sumi: true, _intro_customer: true, _ev_kuraudo_cameo: true, _ev_reviewer_cameo: true, _ev_uezono_cameo: true, _ev_ageha_cameo: true });
    // バイトは店番（TFL62）になり、旧シフトの抽選の接客（DB.baito）と今日の注文（shift-order-*）は廃止された（TFL63）。
    // 店番の画面はこの検査の対象外なので、ブラウザ検査の既定（support.mjs）と同じくすぐ早じまいにする。
    localStorage.setItem("suien_floor", "instant");
    // 選択肢のある場面は、本編と同じく開店前に読む常連さんの話（doBaito の story・calendar.js の carriedShiftStory）として差し込む
    const story = async () => {
      await T.vn.play({ dialogue_id: "skip_probe", lines: [
        { speaker: "", text: "注文が入った" },
        { type: "choice", id: "skip_probe_choice", choices: [{ text: "好みを聞く" }, { text: "お任せで作る" }] },
        { speaker: "", text: "一台を仕上げた" },
      ] });
      return "skip_probe";
    };
    T.shiftDone = false; T.shift = T.tonari.doBaito({ story }).then(() => { T.shiftDone = true; });
  });
  await page.waitForSelector("#vn.active .vn-text");
  await page.locator('[data-test="vn-skip"]').click();
  await page.waitForSelector(".vn-choices.show .vn-choice", { timeout: 5000 });
  await page.waitForTimeout(300);
  assert.equal(await page.locator(".vn-choices.show .vn-choice").count(), 2, "SKIP chose a response without the player");
  await page.locator(".vn-choice").first().click();
  await page.locator('[data-test="after-none"]').click({ timeout: 30000 });
  await page.waitForFunction(() => T.shiftDone, { timeout: 5000 });
  // SKIPは場面をまたいで保持する（#3558 項目7・オーナー決定 2026-11-25）。シフト終了でも解除されない。
  assert.equal(await page.locator('[data-test="vn-skip"].on').count(), 1, "SKIP was cleared at shift end");
  console.log("[playtest UI] PASS: actual baito carries SKIP through its scenes, pauses for choices and keeps SKIP after the shift");

  await page.evaluate(() => {
    T.core.newGame(); T.core.state.phase = "daily";
    T.core.state.met.sumi = true;
    T.introDone = false;
    // SKIPは場面をまたいで保持される（#3558 項目7・2026-11-25）ため、前のバイトのSKIPが残っていたら開始前に明示的に止める（この後のクリックで確定的にONにする）。
    const skipBtn = document.querySelector('[data-test="vn-skip"]');
    if (skipBtn?.getAttribute("aria-pressed") === "true") skipBtn.click();
    T.intro = T.vn.play({ dialogue_id: "skip_intro_probe", lines: [
      { speaker: "", text: "紹介を待つ" }, { speaker: "sumi", text: "ようこそ" },
    ] }).then(() => { T.introDone = true; });
  });
  await page.waitForSelector("#vn.active .vn-text");
  // U-04 で「SKIP 中の初登場カットイン」は短縮＋入力透過が仕様になった。短縮されない保証が残るのは通常再生（#4214）。
  // 通常再生では1行目で止まるので、ページ内から台詞欄へ pointerup を送って送る（エンジンは host の pointerup で受ける。
  // 実クリックは .vn-cg 層に遮られるため、この場面送りに限ってページ内発火を使う）。
  for (let i = 0; i < 10 && !await page.locator('.cutin[data-char="sumi"]').isVisible().catch(() => false); i++) {
    await page.evaluate(() => document.querySelector(".vn-box")?.dispatchEvent(new PointerEvent("pointerup", { bubbles: true })));
    await page.waitForTimeout(400);
  }
  await page.waitForSelector('.cutin[data-char="sumi"]');
  await page.locator(".cutin").click(); await page.keyboard.press("Enter");
  await page.waitForTimeout(1000);
  assert.equal(await page.locator('.cutin[data-char="sumi"]:not(.out)').count(), 1, "Click or Enter shortened the introduction");
  assert.equal(await page.evaluate(() => T.introDone), false);
  await page.waitForFunction(() => T.introDone, { timeout: 5000 });
  console.log("[playtest UI] PASS: in normal play, click and Enter cannot shorten the introduction");

  const shark = await page.evaluate(async () => {
    T.core.newGame(); T.core.state.phase = "daily";
    const history = []; T.audio.playBgm("tonari"); T.vn.vnTest.turbo = true;
    T.vn.hooks.onLine = (_, line) => queueMicrotask(() => history.push({ speaker: line.speaker || "", text: line.text,
      voice: line.voice || "", bgm: T.audio.currentBgm(), name: document.querySelector(".vn-name").textContent }));
    await T.vn.play("samechan_first_encounter");
    T.vn.hooks.onLine = null; T.vn.vnTest.turbo = false;
    return { history, after: T.audio.currentBgm(), contact: T.core.state.flags._lime_contact_samechan };
  });
  const appearance = shark.history.findIndex((l) => l.speaker === "samechan");
  assert(shark.history.slice(0, appearance).every((l) => l.bgm === "tonari"), `Theme before arrival: ${JSON.stringify(shark.history.slice(0, appearance))}`);
  assert.equal(shark.history[appearance].bgm, "sweets_or_sweets");
  assert(shark.history.filter((l) => l.voice === "korochan").every((l) => l.name === "コロちゃん"));
  assert(shark.history.some((l) => l.speaker === "samechan" && l.name === "サメちゃん"));
  assert.equal(shark.after, "tonari"); assert(shark.contact);
  assert.deepEqual(errors, []);
  console.log("[playtest UI] PASS: theme starts on visible arrival and restores, puppet and girl have distinct names, exchanged nickname appears");
} finally { await browser.close(); }
