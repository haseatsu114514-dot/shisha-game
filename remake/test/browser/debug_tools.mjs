// デバッグ用の道具（remake/js/dev/）: ?debug=1 で出る・?debug=0 で消える・タイトルの版の表示を5回押して出し入れ・何倍速・シーシャ作りの自動・便利ボタン。
import assert from "node:assert/strict";
import { sourceStageSuite, baseURL } from "./support.mjs";
import { turnToTrpgBook } from "./trpg_start.mjs";

const t = id => `[data-test="${id}"]`;
const portraitDebug = {
  pageEntry: `${baseURL}${baseURL.includes("?") ? "&" : "?"}debug=1&look=vertical&verticalOnly=1`,
  pageReadySelector: t("vt-title-new"),
  viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true,
};
const openPanel = async page => {
  await page.locator(t("debug-toggle")).click();
  await page.locator(t("debug-panel")).waitFor();
};

await sourceStageSuite("debug-tools", async check => {
  await check("minigames-start-directly-without-writing-normal-save", async page => {
    const games = [
      ["axe", "axe-game"], ["camel", "camel-game"], ["desert", "sandboard-frame"],
      ["dj-1", "dj-frame"], ["dj-2", "dj-frame"], ["dj-3", "dj-frame"], ["rokuro", "rokuro-frame"],
      ["tetsuko", "tetsuko-start"], ["trpg", "trpg-campaign-close"],
      ["floor-vertical", "vt-floor"], ["floor-vertical-mukai", "vt-floor"], ["floor-vertical-dubai", "vt-floor"],
      ["slot", "reel-lamp"], ["kuji", "kuji-row-g1000"],
    ];
    await page.evaluate(() => localStorage.setItem("suien_remake_save", '{"debugSentinel":true}'));
    for (const [id, screen] of games) {
      // 鉄子の終了時はタイトルを開き直す。登場演出がEnterを受ける間は、次のゲームを開かない。
      await page.locator("#screen > .title.enter:not(.is-ready)").waitFor({ state: "hidden" });
      await openPanel(page);
      await page.locator(t(`debug-minigame-${id}`)).click();
      await page.locator(t(screen)).waitFor({ timeout: 30000 });
      // DJ・ろくろは読み込みが済むと自分の iframe へフォーカスを移す（dj.js・rokuro.js）。後から移ると、下の Enter が iframe に届いて閉じられないので、移り終わってから操作する
      if (screen.endsWith("-frame")) await page.waitForFunction(test => document.activeElement?.dataset.test === test, screen, { timeout: 30000 });
      const close = page.locator(t("debug-minigame-close"));
      assert.equal(await close.isVisible(), false, `${id}: no return button is overlaid on the game`);
      assert.equal(await close.evaluate(node => node.parentElement.dataset.test), "debug-panel");
      assert.match(await page.locator(t("debug-toggle")).innerText(), /終了/, "the visible toggle tells how to exit");
      // サンドボード: 新アプリのメニューで、なるの札（EX）が最初から押せる（デバッグでは全段解放＋なると直接対戦できる）
      if (id === "desert") {
        const frame = page.frameLocator(t("sandboard-frame"));
        await frame.locator('[data-do="naru"]').waitFor({ timeout: 30000 });
      }
      assert.equal(await page.evaluate(() => localStorage.getItem("suien_remake_save")), '{"debugSentinel":true}', id);
      await page.locator(t("debug-toggle")).focus();
      await page.keyboard.press("Enter");
      await page.locator(t("debug-panel")).waitFor();
      await close.focus();
      await page.keyboard.press("Enter");
      await page.locator(t("title-new")).waitFor({ timeout: 30000 });
      assert.equal(await page.evaluate(() => localStorage.getItem("suien_remake_save")), '{"debugSentinel":true}', `${id} close`);
      assert.equal(await page.locator(t("debug-toggle")).innerText(), "DBG");
      assert.equal(await page.locator(t("debug-panel")).isVisible(), false);
    }
  });

  await check("portrait-debug-shop-walk", async page => {
    const sentinel = '{"debugSentinel":true}';
    await page.evaluate(value => localStorage.setItem("suien_remake_save", value), sentinel);
    await openPanel(page);
    await page.locator(t("debug-minigame-shop-walk")).tap();
    const frame = page.frameLocator(t("shop-walk-frame"));
    await frame.locator("#place").tap({ timeout: 30000 });
    await frame.getByRole("button", { name: /PEPPERMINT/ }).tap();
    await frame.getByRole("button", { name: "みんとと話す" }).tap();
    await frame.locator("#conversation").waitFor();
    await openPanel(page);
    await page.locator(t("debug-minigame-close")).tap();
    await page.locator(t("shop-walk-frame")).waitFor({ state: "detached" });
    await page.locator(t("vt-title-new")).waitFor();
    assert.equal(await page.evaluate(() => localStorage.getItem("suien_remake_save")), sentinel);
  }, portraitDebug);

  await check("portrait-debug-fast-forward-keeps-sandboard-load-deadline", async page => {
    // 本物の iframe の通信だけを3秒遅らせる。ゲーム側の20秒が ×8 で実時間2.5秒に縮むと、
    // ready が届く前にタイトルへ戻ってしまう。等速→終了→倍速で同じ項目をもう一度開く。
    const sentinel = '{"debugSentinel":true}';
    await page.evaluate(value => localStorage.setItem("suien_remake_save", value), sentinel);
    const held = [];
    await page.route("**/previews/sandboard-astra/index.html*", async route => {
      const start = performance.now();
      await new Promise(resolve => setTimeout(resolve, 3100));
      held.push(performance.now() - start);
      await route.continue();
    });
    const frame = page.frameLocator(t("sandboard-frame"));
    const pending = page.locator(t("debug-minigame-host")).getByRole("status");
    for (const speed of [1, 8]) {
      await openPanel(page);
      await page.locator(t(`debug-speed-${speed}`)).tap();
      assert.equal(await page.locator(t("debug-toggle")).getAttribute("data-speed"), String(speed));
      await page.locator(t("debug-minigame-desert")).tap();
      await pending.waitFor();
      await frame.locator('[data-do="naru"]').tap({ timeout: 15000 });
      assert(held.shift() >= 3000, "the actual document request was delayed in real time");
      assert.equal(await pending.count(), 0);
      await frame.locator('[data-do="race"]').tap();
      await frame.locator("#play:not([hidden])").waitFor({ timeout: 15000 });
      await openPanel(page);
      await page.locator(t("debug-minigame-close")).tap();
      await page.locator(t("sandboard-frame")).waitFor({ state: "detached" });
      await page.locator(t("vt-title-new")).waitFor();
      assert.equal(await page.evaluate(() => localStorage.getItem("suien_remake_save")), sentinel);
    }
  }, { ...portraitDebug, serviceWorkers: "block", storageState: {
    cookies: [], origins: [{ origin: new URL(baseURL).origin, localStorage: [
      { name: "suien_remake_config", value: JSON.stringify({ mute: true, bgmVolume: 0, seVolume: 0 }) },
    ] }],
  } });

  await check("debug-trpg-plays-a-book-in-shipped-portrait", async page => {
    // The legacy source-stage fixture above still exercises open/close and save isolation.
    // Play the redesigned book shelf using the shipped portrait renderer.
    const sentinel = '{"debugSentinel":true}';
    await page.evaluate(sentinel => localStorage.setItem("suien_remake_save", sentinel), sentinel);
    await openPanel(page);
    await page.locator(t("debug-minigame-trpg")).click();
    const shelf = page.locator(t("trpg-book-spread"));
    await shelf.waitFor({ timeout: 30000 });
    const geometry = await shelf.boundingBox();
    assert(geometry.width > 0 && geometry.height > 0, "the actual shelf has a drawable page");
    await turnToTrpgBook(page, "trpg-play-ordinary-cup");
    const play = page.locator(t("trpg-play-ordinary-cup"));
    assert(await play.isVisible() && await play.isEnabled(), "night debug has an actual playable story");
    await play.tap();
    const guide = page.locator(t("activity-tutorial"));
    const vnSkip = page.locator(t("trpg-skip"));
    await guide.or(vnSkip).filter({ visible: true }).first().waitFor({ timeout: 30000 });
    if (await guide.isVisible()) await page.locator(t("activity-tutorial-skip")).tap();
    else await vnSkip.tap();
    await page.locator(t("trpg-start")).waitFor({ timeout: 30000 });
    assert.equal(await page.evaluate(() => localStorage.getItem("suien_remake_save")), sentinel, "play does not write the normal save");
    await openPanel(page);
    await page.locator(t("debug-minigame-close")).tap();
    await page.locator(t("vt-title-new")).waitFor({ timeout: 30000 });
    assert.equal(await page.locator(t("debug-toggle")).innerText(), "DBG");
    assert.equal(await page.evaluate(() => localStorage.getItem("suien_remake_save")), sentinel, "closing does not write the normal save");
  }, portraitDebug);

  await check("minigame-return-panel-on-touch", async page => {
    await openPanel(page);
    await page.locator(t("debug-minigame-camel")).tap();
    await page.locator(t("camel-game")).waitFor();
    assert.equal(await page.locator(t("debug-minigame-close")).isVisible(), false);
    await page.locator(t("debug-toggle")).tap();
    await page.locator(t("debug-minigame-close")).tap();
    await page.locator(t("title-new")).waitFor({ timeout: 30000 });
    assert.equal(await page.locator(t("debug-toggle")).innerText(), "DBG");
  }, { viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true });

  // 縦専用の実機経路（verticalOnly=1）でも、デバッグのシーシャくじが画面に出て実際に引ける（#5371）。
  // 検証用サーバーの旧舞台では舞台が止まらないため、このケースだけ縦の入口から入り直す。
  await check("debug-kuji-plays-in-portrait-renderer", async page => {
    await openPanel(page);
    await page.locator(t("debug-minigame-kuji")).click();
    // 試遊でも横の店を作らず、くじの札を縦のシートに直接載せる。
    const row = page.locator('[data-test="sheet-kuji-row-g1000"]');
    await row.waitFor({ timeout: 30000 });
    assert.equal(await page.locator(t("debug-kuji-screen")).evaluate(node => node.childElementCount), 0);
    const ballsLeft = async () => {
      const text = await row.innerText();
      const m = text.match(/玉の残り\s*(\d+)\s*\/\s*(\d+)/);
      assert.ok(m, "portrait debug kuji row shows the remaining balls");
      return Number(m[1]);
    };
    const before = await ballsLeft();
    const draw = page.locator('button[data-test="sheet-kuji-g1000"]');
    assert.equal(await draw.isEnabled(), true, "portrait debug kuji draw button is enabled");
    await draw.click();
    await page.locator(".kuji-overlay").first().waitFor({ timeout: 30000 });
    await page.locator(".kuji-overlay .kj-done").first().waitFor({ timeout: 60000 });
    await page.locator(".kuji-overlay .kj-done").first().click();
    await page.locator(".kuji-overlay").waitFor({ state: "detached", timeout: 30000 });
    // 演出後に新しい札へ切り替わるのを待つ。
    await page.waitForFunction(([testId, was]) => {
      const el = document.querySelector(`[data-test="${testId}"]`);
      const m = el?.innerText.match(/玉の残り\s*(\d+)\s*\//);
      return m && Number(m[1]) < was;
    }, ["sheet-kuji-row-g1000", before], { timeout: 15000 });
    assert.ok(await ballsLeft() < before, "portrait debug kuji actually draws");
    await page.locator(t("sheet-debug-kuji-tab-home-ch5")).click();
    await page.locator(t("sheet-kuji-row-g20000")).waitFor();
    await page.locator(t("sheet-kuji-help")).click();
    await page.locator(t("sheet-kuji-help-close")).waitFor();
    // 案内を開いたまま試遊を中断しても小窓が残らない。
    await openPanel(page);
    await page.locator(t("debug-minigame-close")).click();
    await page.locator(t("vt-title-new")).waitFor();
    assert.equal(await page.locator("#modal.show, .modal-box.shop-dialog").count(), 0);
  }, {
    pageEntry: `${baseURL}${baseURL.includes("?") ? "&" : "?"}debug=1&look=vertical&verticalOnly=1`,
    pageReadySelector: t("vt-title-new"),
    viewport: { width: 720, height: 1280 },
  });

  // 縦画面（2026-12-19 オーナー）: 速さはパネルを下へ送っても上に残って押せる。
  // パッキースロットの試遊は本編の夜のスロットと同じ縦の舞台に載り、筐体も本編と同じ拡大で見える。閉じると舞台は元へ戻る。
  await check("portrait-debug-speed-stays-reachable-and-slot-matches-game-scale", async page => {
    await openPanel(page);
    await page.locator(t("debug-panel")).evaluate(node => { node.scrollTop = node.scrollHeight; });
    const fast = page.locator(t("debug-speed-8"));
    assert.equal(await fast.evaluate(node => {
      const r = node.getBoundingClientRect();
      return document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2) === node;
    }), true, "the speed buttons stay on top after scrolling the panel down");
    await fast.tap();
    assert.equal(await page.locator(t("debug-toggle")).getAttribute("data-speed"), "8");
    await page.locator(t("debug-speed-1")).tap();
    assert.equal(await page.locator(t("debug-toggle")).getAttribute("data-speed"), "1");
    await page.locator(t("debug-minigame-slot")).tap();
    await page.locator(t("reel-lamp")).waitFor({ timeout: 30000 });
    await page.waitForFunction(() => document.getElementById("stage")?.dataset.portraitScene === "reel");
    const size = await page.evaluate(() => {
      const stage = document.getElementById("stage");
      const widget = document.querySelector('[data-test="debug-reel-cabinet"] .reel-widget');
      // 本編の夜のスロットの拡大（look-vertical-live.css の #stage[data-portrait-scene="reel"] .reel-night .reel-widget）
      const game = [...document.styleSheets].flatMap(sheet => { try { return [...sheet.cssRules]; } catch { return []; } })
        .find(rule => rule.selectorText?.includes('[data-portrait-scene="reel"] .reel-night .reel-widget') && rule.style?.scale);
      return { k: Number(stage.style.getPropertyValue("--k")), shown: widget.getBoundingClientRect().width, layout: widget.offsetWidth, game: Number(game?.style.scale) };
    });
    assert.ok(size.game > 1, `the game's portrait slot scale is found: ${JSON.stringify(size)}`);
    assert.ok(Math.abs(size.shown - size.layout * size.game * size.k) < 1, `debug slot is shown at the game's scale: ${JSON.stringify(size)}`);
    await page.locator(t("debug-toggle")).tap();
    await page.locator(t("debug-minigame-close")).tap();
    await page.locator(t("vt-title-new")).waitFor({ timeout: 30000 });
    assert.equal(await page.evaluate(() => document.getElementById("stage").dataset.portraitScene || ""), "", "closing returns the stage");
  }, portraitDebug);

  // tonari フロア営業: デバッグに出るのは縦画面の店番だけ（旧・横画面は出さない。#5373）。
  // 試遊は本編の状態に触れず、最後まで回すと元の画面へ戻る。休止の窓に本編メニューは出さない。
  await check("floor-minigame-plays-through-without-save", async page => {
    await page.evaluate(() => localStorage.setItem("suien_remake_save", '{"debugSentinel":true}'));
    await openPanel(page);
    assert.deepEqual(await page.locator('[data-test^="debug-minigame-floor"]').allInnerTexts(),
      ["フロア営業（縦画面）", "フロア営業（縦画面・ムカイ）", "フロア営業（縦画面・ドバイ）"]);
    await page.locator(t("debug-minigame-floor-vertical")).click();
    await page.locator(t("vt-floor")).waitFor({ timeout: 30000 });
    await page.locator('[data-test="vt-floor"] [data-act="fl-start"]').click();
    // 実時間では進めず、検査の側から刻みを送ってボットに最後まで回させる
    const result = await page.evaluate(async () => {
      const [bot, floor] = await Promise.all([import("./test/tonari_floor_bot.mjs"), import("./js/looks/vertical/floor.js")]);
      const scene = floor.verticalFloorTest.scene;
      scene.speed = 0;
      for (let i = 0; i < 9000 && !scene.s.done; i++) {
        if (scene.mode === "live") { const action = bot.floorBotAction(scene.s, {}); if (action) scene.perform(action); }
        scene.advance(2);
        if (i % 50 === 0) await new Promise(r => setTimeout(r, 0));
      }
      const c = scene.s.counts;
      return { done: scene.s.done, venue: scene.s.venue, served: c.best + c.good + c.fair + c.off };
    });
    assert.equal(result.done, true, "営業が最後まで回る");
    assert.equal(result.venue, "tonari");
    assert.ok(result.served >= 3, `ボットで回しきれる: ${result.served}`);
    await page.locator('[data-test="vt-floor"] [data-act="fl-result-next"]').waitFor({ timeout: 30000 });
    for (let i = 0; i < 3 && await page.locator('[data-test="vt-floor"]').count(); i++)
      await page.locator('[data-test="vt-floor"] [data-act="fl-result-next"]').click();
    // 終えると、試遊は自分で閉じて元の画面（タイトル）へ戻る
    await page.locator(t("title-new")).waitFor({ timeout: 30000 });
    assert.equal(await page.locator('[data-test="vt-floor"]').count(), 0);
    assert.equal(await page.locator(t("debug-toggle")).innerText(), "DBG");
    assert.equal(await page.evaluate(() => localStorage.getItem("suien_remake_save")), '{"debugSentinel":true}', "本編のセーブに触れない");
  });

  await check("normal-minigame-gates-remain-active", async page => {
    await page.goto(`${baseURL}?debug=0`, { waitUntil: "load" });
    await page.locator(t("title-new")).waitFor({ timeout: 30000 });
    assert.equal(await page.locator(t("debug-toggle")).count(), 0);
    const gates = await page.evaluate(async () => {
      const [{ newState }, { djSetOpen }, { camelRaceDestination }, { desertOutingStatus }, { knowsTrpgBar }] = await Promise.all([
        import("./js/core/state.js"), import("./js/minigames/dj.js"), import("./js/chapters/ch4-camel-progress.js"),
        import("./js/chapters/ch4-desert-progress.js"), import("./js/core/trpg-discovery.js"),
      ]);
      const fresh = newState();
      return [djSetOpen(fresh, 2), camelRaceDestination(fresh), desertOutingStatus(fresh, fresh.day).ok, knowsTrpgBar(fresh)];
    });
    assert.deepEqual(gates, [false, null, false, false]);
  });

  await check("background-preview-switches-variants-without-saving", async page => {
    await page.locator(t("title-new")).waitFor();
    const before = await page.evaluate(async () => {
      const { state } = await import("./js/core/state.js");
      return { state: JSON.stringify(state), storage: JSON.stringify(localStorage) };
    });
    await openPanel(page);
    const select = page.locator(t("debug-background-select"));
    const options = await select.locator("option").evaluateAll(nodes => nodes.map(node => node.value));
    const manifest = await page.evaluate(async () => (await import("./js/core/data.js")).DB.manifest.backgrounds);
    assert.deepEqual(options, manifest);
    for (const name of ["bg_tonari_inside_day.png", "bg_tonari_inside_night.png", "bg_tonari_inside_overcast_day.png"]) {
      await select.selectOption(name);
      await page.locator(t("debug-background-show")).click();
      const image = page.locator(t("debug-background-image"));
      await image.waitFor({ state: "visible" });
      await page.waitForFunction(() => document.querySelector('[data-test="debug-background-image"]')?.naturalWidth > 0);
      const expected = await page.evaluate(async selected => (await import("./js/core/data.js")).img(`backgrounds/${selected}`), name);
      assert.equal(await image.getAttribute("src"), expected);
      assert.equal(await image.evaluate(node => node.parentElement.id), "stage");
    }
    await page.locator(t("debug-background-close")).click();
    assert.equal(await page.locator(t("debug-background-image")).isVisible(), false);
    const after = await page.evaluate(async () => {
      const { state } = await import("./js/core/state.js");
      return { state: JSON.stringify(state), storage: JSON.stringify(localStorage) };
    });
    assert.deepEqual(after, before);
  });

  for (const touch of [false, true]) {
    await check(`portrait-style-shares-config-without-changing-progress-${touch ? "touch" : "desktop"}`, async page => {
      await page.evaluate(async () => {
        const core = await import("./js/core/state.js");
        const { play, clearLog } = await import("./js/vn/engine.js");
        const { markIntroSeen } = await import("./js/vn/intro.js");
        core.newGame(); core.save(); core.saveToSlot(core.SAVE_SLOTS[1].key);
        core.config.textSpeed = 4;
        for (const id of ["minto", "rio"]) markIntroSeen(id);
        // 新版が未登録の人物は旧版のまま、を確かめる。凛想は #2714 で新版がそろったので、
        // このページの中だけ新版の登録を外して「未登録」の人物として使う（本物の素材や保存には触れない）。
        const { DB } = await import("./js/core/data.js");
        delete DB.manifest.portraitVariants?.new?.rio;
        clearLog();
        void play({ dialogue_id: "debug-portrait-style-fixture", lines: [
          { speaker: "minto", face: "normal", text: "画風を比べます" },
          { speaker: "rio", face: "normal", text: "進行は変えません" },
        ] });
      });
      await page.locator(".vn-next.show").waitFor();
      const snapshot = () => page.evaluate(async () => {
        const { state } = await import("./js/core/state.js");
        const { backlog } = await import("./js/vn/engine.js");
        const storage = Object.fromEntries(Object.entries(localStorage).filter(([key]) => key !== "suien_remake_config"));
        return { state: JSON.stringify(state), storage, log: JSON.stringify(backlog()),
          text: document.querySelector(".vn-text").innerHTML,
          people: [...document.querySelectorAll(".vn-portraits img")].map(i => [i.dataset.speaker, i.dataset.face, i.dataset.pos, i.classList.contains("active")]) };
      });
      const before = await snapshot();
      await openPanel(page);
      const select = page.locator(t("debug-portrait-style"));
      assert.deepEqual(await select.locator("option").evaluateAll(options => options.map(option => option.value)), ["new", "previous", "classic"]);
      for (const style of ["classic", "new", "previous", "classic", "new"]) {
        await select.selectOption(style);
        await page.waitForFunction(() => [...document.querySelectorAll(".vn-portraits img")].every(i => i.complete && i.naturalWidth > 0));
        const actual = await page.locator('.vn-portraits img[data-speaker="minto"]').getAttribute("src");
        if (style === "classic") assert.match(actual, /sprites\/characters\/minto\//);
        else if (style === "previous") assert.match(actual, /character_variants\/new\/minto\//);
        else assert.match(actual, /character_variants\/new\/handdrawn\/minto\//);
        assert.deepEqual(await snapshot(), before, "DBG changes only the shared device setting");
        assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem("suien_remake_config")).portraitStyle), style);
      }
      await page.locator(t("debug-toggle")).click();
      // #4696: 通常の設定画面からは外した。端末の設定がほかの所（会話プレビューなど）で変わっても、開き直した DBG は追随する
      await page.locator(t("vn-config")).click();
      assert.equal(await page.locator(t("cfg-portrait-style")).count(), 0, "normal CONFIG no longer shows the portrait style");
      await page.locator(t("cfg-close")).click();
      await page.evaluate(async () => { (await import("./js/core/state.js")).config.portraitStyle = "classic"; });
      await openPanel(page);
      assert.equal(await select.inputValue(), "classic", "DBG syncs the shared device setting when reopened");
      await select.selectOption("classic");
      await page.locator(t("debug-toggle")).click();
      await page.waitForTimeout(350);
      await page.locator(".vn-text").click();
      await page.waitForFunction(() => document.querySelector(".vn-text").textContent === "進行は変えません");
      await page.waitForFunction(() => [...document.querySelectorAll(".vn-portraits img")].every(i => i.complete && i.naturalWidth > 0));
      const fallbackBefore = await snapshot();
      const oldSrc = await page.locator('.vn-portraits img[data-speaker="rio"]').getAttribute("src");
      await openPanel(page);
      await select.selectOption("new");
      assert.equal(await page.locator('.vn-portraits img[data-speaker="rio"]').getAttribute("src"), oldSrc, "Unregistered art keeps the classic portrait");
      assert.deepEqual(await snapshot(), fallbackBefore);
      const bounds = await select.boundingBox();
      const panel = await page.locator(t("debug-panel")).boundingBox();
      assert(bounds && panel && bounds.x >= panel.x && bounds.x + bounds.width <= panel.x + panel.width);
      const storageBeforeReload = (await snapshot()).storage;
      await page.reload({ waitUntil: "load" });
      await page.locator(t("title-new")).waitFor();
      await openPanel(page);
      assert.equal(await select.inputValue(), "new", "Selection survives reload");
      assert.deepEqual(await page.evaluate(() => Object.fromEntries(Object.entries(localStorage).filter(([key]) => key !== "suien_remake_config"))), storageBeforeReload);
    }, { viewport: touch ? { width: 844, height: 390 } : { width: 1280, height: 720 }, hasTouch: touch });
  }

  await check("shown-with-debug-1-and-gone-with-debug-0", async page => {
    await page.locator(t("debug-toggle")).waitFor();
    await openPanel(page);
    for (const id of ["debug-speed-1", "debug-speed-8", "debug-craft-manual", "debug-craft-good", "debug-craft-bad", "debug-stamina", "debug-money"]) {
      assert.equal(await page.locator(t(id)).count(), 1, id);
    }
    // 端末に覚える（?debug を付けずに開き直しても出る）
    await page.goto(baseURL, { waitUntil: "load" });
    await page.locator(t("title-new")).waitFor({ timeout: 30000 });
    await page.locator(t("debug-toggle")).waitFor();
    // ?debug=0 で消える（以後、付けなくても出ない）
    await page.goto(`${baseURL}?debug=0`, { waitUntil: "load" });
    await page.locator(t("title-new")).waitFor({ timeout: 30000 });
    await page.goto(baseURL, { waitUntil: "load" });
    await page.locator(t("title-new")).waitFor({ timeout: 30000 });
    await page.waitForTimeout(800);
    assert.equal(await page.locator(t("debug-toggle")).count(), 0);
  });

  // ホーム画面に追加したiPhoneなど URL を変えられない時（DBG01）: タイトルの版の表示を5回続けて押すと出し入れできる
  await check("version-label-five-taps-toggle-debug-without-url", async page => {
    await page.goto(`${baseURL}?look=vertical&debug=0`, { waitUntil: "load" });
    await page.locator(t("title-new")).waitFor({ timeout: 30000 });
    await page.goto(`${baseURL}?look=vertical`, { waitUntil: "load" });
    await page.locator(t("title-new")).waitFor({ timeout: 30000 });
    assert.equal(await page.evaluate(() => document.documentElement.dataset.look), "vertical");
    await page.locator(".vt-tt-ready").waitFor();
    assert.equal(await page.locator(t("debug-toggle")).count(), 0);
    const ver = page.locator(".vt-tt-ver");
    // 4回では出ない・間が空くと数え直す
    for (let i = 0; i < 4; i++) await ver.click();
    await page.waitForTimeout(1700);
    await ver.click();
    await page.waitForTimeout(300);
    assert.equal(await page.locator(t("debug-toggle")).count(), 0);
    for (let i = 0; i < 5; i++) await ver.click();
    await page.locator(t("debug-toggle")).waitFor();
    assert.equal(await page.evaluate(() => localStorage.getItem("suien_debug")), "1");
    // 開き直しても出る（端末に覚える）
    await page.goto(`${baseURL}?look=vertical`, { waitUntil: "load" });
    await page.locator(t("title-new")).waitFor({ timeout: 30000 });
    await page.locator(".vt-tt-ready").waitFor();
    await page.locator(t("debug-toggle")).waitFor();
    // もう一度5回で消える（読み直す）
    await Promise.all([page.waitForNavigation(), (async () => { for (let i = 0; i < 5; i++) await page.locator(".vt-tt-ver").click(); })()]);
    await page.locator(t("title-new")).waitFor({ timeout: 30000 });
    await page.waitForTimeout(800);
    assert.equal(await page.locator(t("debug-toggle")).count(), 0);
    assert.equal(await page.evaluate(() => localStorage.getItem("suien_debug")), "0");
  }, { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  await check("speed-runs-timers-and-animations-faster-and-is-remembered", async page => {
    await openPanel(page);
    await page.locator(t("debug-speed-4")).click();
    const started = Date.now();
    await page.evaluate(() => new Promise(resolve => setTimeout(resolve, 2000)));
    const elapsed = Date.now() - started;
    assert(elapsed < 1100, `×4 なら 2000ms の待ちは 500ms ほど（実際 ${elapsed}ms）`);
    const animation = await page.evaluate(async () => {
      const box = document.createElement("div");
      box.style.cssText = "position:fixed;left:0;top:0;width:10px;height:10px";
      document.body.append(box);
      box.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 1000 });
      await new Promise(resolve => setTimeout(resolve, 400)); // 本物で 100ms
      return box.getAnimations()[0]?.playbackRate;
    });
    assert.equal(animation, 4);
    await page.reload({ waitUntil: "load" });
    await page.locator(t("title-new")).waitFor({ timeout: 30000 });
    assert.equal(await page.locator(t("debug-toggle")).getAttribute("data-speed"), "4");
    await openPanel(page);
    await page.locator(t("debug-speed-1")).click();
    const normal = Date.now();
    await page.evaluate(() => new Promise(resolve => setTimeout(resolve, 600)));
    assert(Date.now() - normal >= 550, "×1 に戻すと元の速さ");
  });

  await check("shisha-making-runs-by-itself-and-shortcuts-work", async page => {
    await openPanel(page);
    await page.locator(t("debug-craft-good")).click();
    assert.equal(await page.evaluate(() => window.__remake.craftTest.auto), "good");
    await page.reload({ waitUntil: "load" });
    await page.locator(t("title-new")).waitFor({ timeout: 30000 });
    // 設定を復元するデバッグパネルはタイトルとは別に動的に読み込む。
    await page.locator(t("debug-toggle")).waitFor();
    assert.equal(await page.evaluate(() => window.__remake.craftTest.auto), "good", "設定を覚える");
    await openPanel(page);
    await page.locator(t("debug-speed-8")).click();
    // 練習のドリルが、操作なしで最後まで進む
    const done = await page.evaluate(async () => {
      await Promise.race([window.__remake.dev.drill("heat"), new Promise((_, reject) => setTimeout(() => reject(new Error("drill timeout")), 240000))]);
      return true;
    });
    assert.equal(done, true);
    // 便利ボタン
    const before = await page.evaluate(async () => {
      const core = await import("./js/core/state.js");
      const s = core.newGame(); Object.assign(s, { phase: "daily", day: 3, slot: 0, stamina: 5, money: 1000 });
      return { stamina: s.stamina, money: s.money };
    });
    await page.locator(t("debug-stamina")).click();
    await page.locator(t("debug-money")).click();
    const after = await page.evaluate(async () => {
      const stats = await import("./js/core/stats.js"), core = await import("./js/core/state.js");
      return { stamina: core.state.stamina, max: stats.maxStamina(), money: core.state.money };
    });
    assert.equal(before.stamina, 5);
    assert.equal(after.stamina, after.max);
    assert.equal(after.money, before.money + 100000);
    await page.locator(t("debug-craft-manual")).click();
    assert.equal(await page.evaluate(() => window.__remake.craftTest.auto), null);
    await page.locator(t("debug-speed-1")).click();
  });

  await check("date-and-chapter-jumps-save-resumable-state", async page => {
    await page.evaluate(async () => {
      const core = await import("./js/core/state.js");
      const s = core.newGame();
      s.phase = "daily"; s.day = 3; s.slot = 0;
      core.save();
    });
    await openPanel(page);
    await Promise.all([page.waitForNavigation(), page.locator(t("debug-night")).click()]);
    await page.locator("#boot").waitFor({ state: "detached" });
    await page.waitForFunction(() => JSON.parse(localStorage.getItem("suien_remake_save") || "null")?.slot === 1);
    assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem("suien_remake_save")).day), 3);
    await page.locator(t("debug-toggle")).click();
    await Promise.all([page.waitForNavigation(), page.locator(t("debug-next-day")).click()]);
    await page.locator("#boot").waitFor({ state: "detached" });
    await page.waitForFunction(() => JSON.parse(localStorage.getItem("suien_remake_save") || "null")?.day === 4);
    assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem("suien_remake_save")).slot), 0);
    await page.locator(t("debug-toggle")).click();
    await page.locator(t("debug-chapter-select")).selectOption("3");
    await Promise.all([page.waitForNavigation(), page.locator(t("debug-chapter-go")).click()]);
    await page.locator("#boot").waitFor({ state: "detached" });
    await page.waitForFunction(() => JSON.parse(localStorage.getItem("suien_remake_save") || "null")?.chapter === 3);
    const checkpoint = await page.evaluate(() => {
      const s = JSON.parse(localStorage.getItem("suien_remake_save"));
      return { phase: s.phase, prep: s.flags._ch3_prep, intro: s.flags._ch3_intro };
    });
    assert.equal(checkpoint.phase, "opening");
    assert.equal(checkpoint.prep.step, 0);
    assert.equal(checkpoint.intro.stage, 0);
  });

  await check("every-chapter-head-has-a-save-checkpoint", async page => {
    for (const chapter of [1, 2, 4, 5]) {
      await openPanel(page);
      await page.locator(t("debug-chapter-select")).selectOption(String(chapter));
      await Promise.all([page.waitForNavigation(), page.locator(t("debug-chapter-go")).click()]);
      await page.locator("#boot").waitFor({ state: "detached" });
      const saved = await page.evaluate(() => JSON.parse(localStorage.getItem("suien_remake_save")));
      assert.equal(saved.chapter, chapter);
      assert.equal(saved.phase, "opening");
      if (chapter === 1) assert.equal(saved.flags._ch1_opening.introDone, false);
      if (chapter === 2) assert.equal(saved.flags._ch2_day1.stage, "departure");
      if (chapter === 4) assert.equal(saved.flags._ch4.part, "prologue");
      if (chapter === 5) assert.equal(saved.flags._ch5.part, "prologue");
    }
  });

  await check("relationship-and-save-json-import", async page => {
    await page.evaluate(async () => { const core = await import("./js/core/state.js"); core.newGame(); core.save(); });
    await openPanel(page);
    await page.locator(t("debug-character")).selectOption("minto");
    await page.locator(t("debug-hearts")).selectOption("3");
    await page.locator(t("debug-lover")).check();
    await page.locator(t("debug-love-points")).fill("40");
    await page.locator(t("debug-relationship-set")).click();
    const current = await page.evaluate(() => JSON.parse(localStorage.getItem("suien_remake_save")));
    assert(current.lovers.includes("minto"));
    assert.equal(current.loveLevel.minto, 3);
    assert.equal(current.lovePts.minto, 40);
    assert.equal(current.loverSince.minto, current.day);
    const downloadPromise = page.waitForEvent("download");
    await page.locator(t("debug-save-export")).click();
    const download = await downloadPromise;
    assert.match(download.suggestedFilename(), /suien-save-ch1-day1\.json/);
    await page.locator(t("debug-save-file")).setInputFiles({ name: "bad.json", mimeType: "application/json", buffer: Buffer.from('{"schema":999}') });
    await page.locator(t("debug-save-import")).click();
    await page.locator(t("debug-message")).filter({ hasText: "形式が正しくありません" }).waitFor();
    assert.equal(await page.evaluate(() => localStorage.getItem("suien_remake_save")), JSON.stringify(current));
    current.money = 12345;
    await page.locator(t("debug-save-file")).setInputFiles({ name: "good.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(current)) });
    await Promise.all([page.waitForNavigation(), page.locator(t("debug-save-import")).click()]);
    await page.waitForFunction(() => JSON.parse(localStorage.getItem("suien_remake_save") || "null")?.money === 12345);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.locator(t("debug-toggle")).click();
    const bounds = await page.locator(t("debug-panel")).boundingBox();
    assert(bounds && bounds.x >= 0 && bounds.x + bounds.width <= 390);
  });

  await check("import-validates-migrated-chapter-before-replacing-save", async page => {
    await page.evaluate(async () => {
      const core = await import("./js/core/state.js");
      core.newGame(); core.state.money = 54321; core.save();
      window.__debugImportOriginal = core.state;
    });
    await openPanel(page);
    const before = await page.evaluate(() => localStorage.getItem("suien_remake_save"));
    for (const schema of [25, 26]) for (const chapter of [4, 5]) {
      const bad = { schema, chapter, day: 50, slot: 0, phase: "daily", flags: {} };
      await page.locator(t("debug-save-file")).setInputFiles({ name: "bad-progress.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(bad)) });
      await page.locator(t("debug-save-import")).click();
      await page.locator(t("debug-message")).filter({ hasText: "セーブの検証または保存に失敗しました" }).waitFor();
      assert.equal(await page.evaluate(() => localStorage.getItem("suien_remake_save")), before);
      assert(await page.evaluate(async () => (await import("./js/core/state.js")).state === window.__debugImportOriginal), "invalid import keeps live state identity");
      assert.equal(await page.evaluate(() => localStorage.getItem("suien_debug_import_candidate")), null);
      assert.equal(await page.evaluate(() => sessionStorage.getItem("suien_remake_boot_load")), null);
    }
    // Genuine old saves pass through migration and the same chapter progress validators.
    for (const chapter of [4, 5]) {
      await page.locator(t("debug-chapter-select")).selectOption(String(chapter));
      await Promise.all([page.waitForNavigation(), page.locator(t("debug-chapter-go")).click()]);
      await page.locator("#boot").waitFor({ state: "detached" });
      const old = await page.evaluate(() => JSON.parse(localStorage.getItem("suien_remake_save")));
      old.schema = 25; old.money = 12000 + chapter;
      await openPanel(page);
      await page.locator(t("debug-save-file")).setInputFiles({ name: "old-valid.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(old)) });
      await Promise.all([page.waitForNavigation(), page.locator(t("debug-save-import")).click()]);
      await page.locator("#boot").waitFor({ state: "detached" });
      await page.waitForFunction(amount => JSON.parse(localStorage.getItem("suien_remake_save") || "null")?.money === amount, 12000 + chapter);
      const migrated = await page.evaluate(async chapter => {
        const core = await import("./js/core/state.js");
        const saved = JSON.parse(localStorage.getItem("suien_remake_save"));
        const progress = chapter === 4 ? (await import("./js/chapters/ch4-progress.js")).chapterFourProgress(saved) : (await import("./js/chapters/ch5-progress.js")).chapterFiveProgress(saved);
        return { schema: saved.schema, currentSchema: core.SCHEMA, part: progress.part };
      }, chapter);
      assert.equal(migrated.schema, migrated.currentSchema);
      assert.equal(migrated.part, "prologue");
      if (chapter === 4) await openPanel(page);
    }
  });

  await check("old-chapter-two-without-day-one-checkpoint-keeps-compatibility", async page => {
    const old = await page.evaluate(async () => {
      const core = await import("./js/core/state.js");
      const data = core.newState();
      Object.assign(data, { schema: 25, chapter: 2, day: 15, phase: "opening", slot: 0, money: 16666 });
      data.flags = {};
      return data;
    });
    await openPanel(page);
    await page.locator(t("debug-save-file")).setInputFiles({ name: "old-ch2.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(old)) });
    await Promise.all([page.waitForNavigation(), page.locator(t("debug-save-import")).click()]);
    await page.locator("#boot").waitFor({ state: "detached" });
    const saved = await page.evaluate(() => JSON.parse(localStorage.getItem("suien_remake_save")));
    assert.equal(saved.chapter, 2);
    assert.equal(saved.schema, await page.evaluate(async () => (await import("./js/core/state.js")).SCHEMA)); // 現在の版へ移行される
    assert.equal(saved.money, 16666);
    assert.equal(saved.flags._ch2_day1.startDay, 15);
    assert.equal(saved.flags._ch2_day1.stage, "departure");
  });

  const attachBgmAudio = page => page.evaluate(async () => {
    window.__bgmAudio = await import("./js/core/audio.js");
  });

  const verifyTitleBgmLifecycle = async (page, games, titleReady = t("title-new")) => {
    await attachBgmAudio(page);
    await openPanel(page);
    await page.waitForFunction(() => window.__bgmAudio.currentBgm() === "title"
      && window.__bgmElements.some(a => a.src.endsWith("/title.mp3") && !a.paused && a.volume > 0));

    for (const [id, screen, expectedBgm] of games) {
      if (await page.locator(t("debug-panel")).isVisible() === false) await openPanel(page);
      await page.locator(t(`debug-minigame-${id}`)).click();
      await page.locator(t(screen)).waitFor({ timeout: 30000 });
      if (screen === "dj-frame") {
        await page.waitForFunction(() => {
          const frame = document.querySelector('[data-test="dj-frame"]');
          return frame?.contentDocument?.readyState === "complete";
        });
      }
      await page.waitForFunction(() => window.__bgmElements
        .filter(a => a.src.endsWith("/title.mp3"))
        .every(a => a.paused && a.volume === 0));
      if (expectedBgm) {
        await page.waitForFunction(k => window.__bgmAudio.currentBgm() === k
          && window.__bgmElements.some(a => !a.paused && a.volume > 0
            && (a.src.startsWith("blob:") || a.src.endsWith(`/${k}.mp3`))), expectedBgm);
      } else {
        assert.equal(await page.evaluate(() => window.__bgmAudio.currentBgm()), null, `${id} starts without title BGM`);
        await page.waitForFunction(() => window.__bgmElements
          .every(a => a.paused && (!window.__bgmPlayed.has(a) || a.volume === 0)));
      }
      await page.locator(t("debug-toggle")).click();
      await page.locator(t("debug-minigame-close")).click();
      await page.locator(titleReady).waitFor({ timeout: 30000 });
      await page.waitForFunction(() => window.__bgmAudio.currentBgm() === "title"
        && window.__bgmElements.some(a => a.src.endsWith("/title.mp3") && !a.paused && a.volume > 0));
      await page.waitForFunction(() => window.__bgmElements
        .filter(a => !a.src.endsWith("/title.mp3"))
        .every(a => a.paused && (!window.__bgmPlayed.has(a) || a.volume === 0)));
    }
  };

  await check("minigames-stop-title-bgm-and-restore-on-close", page => verifyTitleBgmLifecycle(page, [
    ["axe", "axe-game", "bgm_axe"],
    ["camel", "camel-game", "bgm_camel_title"],
    ["desert", "sandboard-frame", null],
    ["dj-1", "dj-frame", null],
  ]));

  // TRPGの本棚は旧stageの試験用レイアウトでは不可視になることがある。
  // 見える本棚を待つ検査も、実際のゲームと同じ縦画面で通す。
  await check("minigames-stop-title-bgm-and-restore-on-close-part2", page => verifyTitleBgmLifecycle(page, [
    ["trpg", "trpg-book-spread", "bgm_trpg"],
  ], portraitDebug.pageReadySelector), portraitDebug);

  await check("tetsuko-stops-title-bgm-and-restores-on-close", page => verifyTitleBgmLifecycle(page, [
    ["tetsuko", "tetsuko-start", "bgm_tetsuko_time"],
  ]));

  await check("debug-minigame-switch-and-ingame-bgm-restore", async page => {
    await attachBgmAudio(page);
    await openPanel(page);
    await page.waitForFunction(() => window.__bgmAudio.currentBgm() === "title"
      && window.__bgmElements.some(a => a.src.endsWith("/title.mp3") && !a.paused && a.volume > 0));

    // Switching directly between minigames stops the first minigame BGM and still restores title BGM on close.
    await page.locator(t("debug-minigame-axe")).click();
    await page.locator(t("axe-game")).waitFor({ timeout: 30000 });
    await page.waitForFunction(() => window.__bgmAudio.currentBgm() === "bgm_axe"
      && window.__bgmElements.some(a => a.src.startsWith("blob:") && !a.paused && a.volume > 0));
    await openPanel(page);
    await page.locator(t("debug-minigame-camel")).click();
    await page.locator(t("camel-game")).waitFor({ timeout: 30000 });
    // ラクダのタイトル画面では専用タイトル曲が鳴る（レース中は本体のシンセ音楽）。
    await page.waitForFunction(() => window.__bgmAudio.currentBgm() === "bgm_camel_title"
      && window.__bgmElements.some(a => a.src.endsWith("/bgm_camel_title.mp3") && !a.paused && a.volume > 0));
    await page.waitForFunction(() => window.__bgmElements
      .filter(a => !a.src.endsWith("/bgm_camel_title.mp3"))
      .every(a => a.paused && (!window.__bgmPlayed.has(a) || a.volume === 0)));
    await openPanel(page);
    await page.locator(t("debug-minigame-close")).click();
    await page.locator(t("title-new")).waitFor({ timeout: 30000 });
    await page.waitForFunction(() => window.__bgmAudio.currentBgm() === "title"
      && window.__bgmElements.some(a => a.src.endsWith("/title.mp3") && !a.paused && a.volume > 0));

    // Opening from an in-game screen returns to that screen and restores its BGM and duck level.
    await page.evaluate(() => {
      document.body.dataset.screen = "map";
      window.__bgmAudio.playBgm("tonari");
      window.__bgmAudio.duckBgm(0.5, 0);
    });
    await page.waitForFunction(() => window.__bgmAudio.currentBgm() === "tonari"
      && window.__bgmElements.some(a => a.src.endsWith("/tonari.mp3") && !a.paused && a.volume > 0));
    await openPanel(page);
    await page.locator(t("debug-minigame-camel")).click();
    await page.locator(t("camel-game")).waitFor({ timeout: 30000 });
    await page.waitForFunction(() => window.__bgmAudio.currentBgm() === "bgm_camel_title"
      && window.__bgmElements.some(a => a.src.endsWith("/bgm_camel_title.mp3") && !a.paused && a.volume > 0));
    await page.waitForFunction(() => window.__bgmElements
      .filter(a => !a.src.endsWith("/bgm_camel_title.mp3"))
      .every(a => a.paused && (!window.__bgmPlayed.has(a) || a.volume === 0)));
    await openPanel(page);
    await page.locator(t("debug-minigame-close")).click();
    await page.waitForFunction(() => window.__bgmAudio.currentBgm() === "tonari"
      && window.__bgmElements.some(a => a.src.endsWith("/tonari.mp3") && !a.paused && a.volume > 0));
    assert.equal(await page.evaluate(() => document.body.dataset.screen), "map");
    assert.equal(await page.evaluate(() => window.__bgmAudio.bgmDuckLevel()), 0.5);
  });

  await check("minigames-own-bgm-and-exit-restore-title", async page => {
    await attachBgmAudio(page);
    const waitTitleRestored = async () => {
      await page.locator(t("title-new")).waitFor({ timeout: 30000 });
      await page.waitForFunction(() => window.__bgmAudio.currentBgm() === "title"
        && window.__bgmElements.some(a => a.src.endsWith("/title.mp3") && !a.paused && a.volume > 0));
      await page.waitForFunction(() => window.__bgmElements
        .filter(a => !a.src.endsWith("/title.mp3"))
        .every(a => a.paused && (!window.__bgmPlayed.has(a) || a.volume === 0)));
      assert.equal(await page.locator(t("debug-toggle")).innerText(), "DBG");
    };
    const waitTitleStopped = () => page.waitForFunction(() => window.__bgmElements
      .filter(a => a.src.endsWith("/title.mp3"))
      .every(a => a.paused && a.volume === 0));

    await openPanel(page);
    await page.waitForFunction(() => window.__bgmAudio.currentBgm() === "title"
      && window.__bgmElements.some(a => a.src.endsWith("/title.mp3") && !a.paused && a.volume > 0));

    // ラクダはWeb Audioで演奏する。効果音を切り、足音や発走音だけでは成功しないようにする。
    const camelMusic = await page.evaluateHandle(async () => {
      const { config } = await import("./js/core/state.js");
      const volume = config.seVolume;
      config.seVolume = 0;
      const connect = AudioNode.prototype.connect;
      const music = {
        notes: new Set(),
        restore() {
          AudioNode.prototype.connect = connect;
          config.seVolume = volume;
        },
      };
      AudioNode.prototype.connect = function (...args) {
        const result = connect.apply(this, args);
        if (args[0] === this.context.destination && document.querySelector('[data-test="camel-game"]')) {
          music.meter = this.context.createAnalyser();
          connect.call(this, music.meter);
        }
        if (this instanceof AudioBufferSourceNode && this.context === music.meter?.context
          && document.querySelector('[data-test="camel-game"]')?.dataset.phase === "race") {
          this.addEventListener("ended", () => music.notes.add(this.buffer), { once: true });
        }
        return result;
      };
      return music;
    });
    await page.locator(t("debug-minigame-camel")).click();
    await page.locator(t("camel-title")).waitFor({ timeout: 30000 });
    await waitTitleStopped();
    await page.locator(t("camel-start")).click();
    await page.locator(`${t("camel-cup")}[data-cup="practice"]`).click();
    await page.locator(`${t("camel-game")}[data-phase="race"]`).waitFor();
    // 異なる2音以上を鳴らし終え、出力にも実際に波形が出ている。
    await page.waitForFunction(({ notes, meter }) => {
      if (notes.size < 2 || meter.context.state !== "running") return false;
      const samples = new Float32Array(meter.fftSize);
      meter.getFloatTimeDomainData(samples);
      return samples.some(sample => Math.abs(sample) > 0.001);
    }, camelMusic);
    await camelMusic.evaluate(music => music.restore());
    assert.equal(await page.evaluate(() => window.__bgmAudio.currentBgm()), null, "the race uses its own Web Audio music");
    await waitTitleStopped();
    await page.locator(t("camel-close")).click();
    await page.locator(t("camel-pause-quit")).click();
    await page.waitForFunction(music => music.meter.context.state === "closed", camelMusic);
    await camelMusic.dispose();
    await waitTitleRestored();

    // サンドボード: 新アプリ（iframe）ではタイトルBGMが止まり、「砂丘を下りる」で戻るとタイトルBGMが復帰する。
    await openPanel(page);
    await page.locator(t("debug-minigame-desert")).click();
    const sandFrame = page.frameLocator(t("sandboard-frame"));
    await sandFrame.locator('[data-do="practice"]').waitFor({ timeout: 30000 });
    await waitTitleStopped();
    await sandFrame.locator('[data-do="exit"]').click();
    await page.locator(t("sandboard-frame")).waitFor({ state: "detached" });
    await waitTitleRestored();

    // DJ: starts its own WebAudio deck inside the iframe without title BGM and restores title on #exit.
    await openPanel(page);
    await page.locator(t("debug-minigame-dj-1")).click();
    await page.locator(t("dj-frame")).waitFor({ timeout: 30000 });
    let djFrame = null;
    for (let i = 0; i < 100; i++) {
      djFrame = page.frames().find(f => /previews\/dj\/index\.html/.test(f.url()));
      if (djFrame && await djFrame.locator("#title-start").isVisible().catch(() => false)) break;
      await page.waitForTimeout(50);
    }
    assert.ok(djFrame, "DJ iframe loaded");
    await djFrame.locator("#title-start").click();
    await djFrame.locator("#play-a").click();
    await page.waitForFunction(() => {
      const f = [...document.querySelectorAll("iframe")].find(n => n.dataset.test === "dj-frame");
      return f?.contentWindow;
    });
    for (let i = 0; i < 100; i++) {
      const snap = await djFrame.evaluate(async () => (await import("./app.mjs")).snapshot());
      if (snap.running) break;
      await page.waitForTimeout(50);
    }
    assert.equal((await djFrame.evaluate(async () => (await import("./app.mjs")).snapshot())).running, true);
    await waitTitleStopped();
    await djFrame.locator("#exit").click();
    await djFrame.locator("#confirm-stop").click();
    await page.locator(t("dj-frame")).waitFor({ state: "detached" });
    await waitTitleRestored();

    // Axe, TRPG, and Tetsuko own exit buttons also restore title BGM and DBG toggle state.
    await openPanel(page);
    await page.locator(t("debug-minigame-axe")).click();
    await page.locator(t("axe-cancel")).click();
    await waitTitleRestored();

    await openPanel(page);
    await page.locator(t("debug-minigame-trpg")).click();
    await page.locator(t("trpg-campaign-close")).click();
    await page.locator(t("trpg-tryout-exit")).click();
    await waitTitleRestored();

    await openPanel(page);
    await page.locator(t("debug-minigame-tetsuko")).click();
    await page.locator(t("tetsuko-start")).click({ timeout: 30000 });
    await page.locator(t("tetsuko-cat")).waitFor({ timeout: 30000 });
    await page.waitForFunction(() => window.__bgmAudio.currentBgm() === "bgm_tetsuko_time");
    await page.locator(t("tetsuko-time-back")).click();
    await page.locator(t("tetsuko-quit-confirm")).click();
    await waitTitleRestored();

    // Switching directly from tetsuko (which replaced #screen) to camel stops bgm_tetsuko_time and restores title on exit.
    await openPanel(page);
    await page.locator(t("debug-minigame-tetsuko")).click();
    await page.locator(t("tetsuko-start")).waitFor({ timeout: 30000 });
    await page.waitForFunction(() => window.__bgmAudio.currentBgm() === "bgm_tetsuko_time");
    await openPanel(page);
    await page.locator(t("debug-minigame-camel")).click();
    await page.locator(t("camel-game")).waitFor({ timeout: 30000 });
    // ラクダのタイトル画面では専用タイトル曲が鳴り、前のゲームの曲は止まる。
    await page.waitForFunction(() => window.__bgmAudio.currentBgm() === "bgm_camel_title"
      && window.__bgmElements.some(a => a.src.endsWith("/bgm_camel_title.mp3") && !a.paused && a.volume > 0));
    await page.waitForFunction(() => window.__bgmElements
      .filter(a => !a.src.endsWith("/bgm_camel_title.mp3"))
      .every(a => a.paused && (!window.__bgmPlayed.has(a) || a.volume === 0)));
    await page.locator(t("camel-close")).click();
    await waitTitleRestored();
  });
}, {
  entry: `${baseURL}?debug=1`,
  initScript: () => {
    window.__bgmElements = [];
    window.__bgmPlayed = new WeakSet();
    const NativeAudio = window.Audio;
    window.Audio = function (...args) {
      const a = new NativeAudio(...args);
      window.__bgmElements.push(a);
      return a;
    };
    window.Audio.prototype = NativeAudio.prototype;
    const nativePlay = HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play = function (...args) {
      if (!window.__bgmElements.includes(this)) window.__bgmElements.push(this);
      window.__bgmPlayed.add(this);
      return nativePlay.apply(this, args);
    };
  },
});

