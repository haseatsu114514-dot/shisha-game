// 実際のマップの行き先と、背景→会話/メニューの引き継ぎを通常速度で確認する。
import assert from "node:assert/strict";
import { sourceStageSuite } from "./browser/support.mjs";

const desktop = { width: 1280, height: 720 }, mobile = { width: 844, height: 390 };

async function prepare(page) {
  await page.evaluate(async () => {
    const core = await import("./js/core/state.js"); core.newGame(); core.state.day = 4;
    // 晴れの日に固定する。雨の日は家で休む場面が雨の回になり（SPV03）、背景もくもり・雨の絵に替わるため
    const weather = await import("./js/daily/weather.js");
    for (let seed = 0; seed < 200 && weather.weatherOf() !== "sun"; seed++) core.state.weatherSeed = seed;
    const ui = await import("./js/core/ui.js");
    const data = await import("./js/core/data.js");
    const map = await import("./js/daily/map.js");
    const spots = await import("./js/daily/spots.js");
    const engine = await import("./js/vn/engine.js");
    const transitions = await import("./js/core/transitions.js");
    window.T = { core, ui, data, map, spots, engine, transitions };
    ui.clearScreen();
    await ui.setBg(data.bgUrl("bg_tonari_inside", "day"), { instant: true });
    await Promise.all(["bg_home", "bg_shop", "bg_osu_map_day"].map((id) => ui.imageReady(data.bgUrl(id), 15000)));
  });
}

async function arm(page, selector) {
  await page.evaluate((selector) => {
    window.audit = { types: [], overlap: [], frames: 0, started: null, ended: null, stop: false, purple: false, zoomed: false, card: false };
    const sample = () => {
      if (audit.stop) return;
      const curtain = document.querySelector(".scene-curtain");
      if (curtain) {
        audit.started ??= performance.now();
        audit.frames++;
        if (!audit.types.includes(curtain.dataset.transition)) audit.types.push(curtain.dataset.transition);
        // 地図へ寄る移動（TMG46）: 紫の図形を描かず、地図の絵そのものを寄せる。店ロゴは白い札に載せない
        if (curtain.querySelector(".tr-svg")) audit.purple = true;
        if ([...document.querySelectorAll("#bg .bg-img")].some((b) => getComputedStyle(b).transform.startsWith("matrix(2"))) audit.zoomed = true;
        const card = document.querySelector(".store-arrival-card");
        if (card && getComputedStyle(card).backgroundColor === "rgb(255, 253, 247)") audit.card = true;
        if (document.querySelector(selector)) audit.overlap.push(performance.now() - audit.started);
      } else if (audit.started !== null) audit.ended ??= performance.now();
      requestAnimationFrame(sample);
    };
    requestAnimationFrame(sample);
  }, selector);
}

async function verify(page, selector, expected = null) {
  await page.locator(selector).first().waitFor();
  await page.waitForFunction(() => !document.querySelector(".scene-curtain") && audit.ended !== null);
  const audit = await page.evaluate(() => { audit.stop = true; return window.audit; });
  assert.ok(audit.frames > 0, "The real transition was not observed");
  assert.deepEqual(audit.overlap, [], "New dialogue/choices appeared before the curtain finished");
  if (expected) assert.deepEqual(audit.types, [expected]);
  assert.equal(await page.locator("#screen > .map").count(), 0, "The old map remained behind the new scene");
  console.log(`  ${audit.types.join(", ")}: ${Math.round(audit.ended - audit.started)} ms; new UI waited for the ending`);
  return audit;
}

await sourceStageSuite("navigation-transitions", async (check) => {
  for (const mode of ["normal", "reduced", "cancel-flip"]) {
    await check(`dawn-numbers-${mode}`, async (page) => {
      const result = await page.evaluate(async mode => {
        const transitions = await import("./js/core/transitions.js");
        const samples = [];
        let frame, purple = false;
        const sample = () => {
          // 夜明け（TMG47）は紫の夜の面・ラベンダーの地平線を描かない
          if (document.querySelector(".tr-dawn .tr-svg, .tr-dawn-veil, .tr-dawn-horizon")) purple = true;
          const card = document.querySelector('[data-test="dawn-card"]');
          if (card && Number(getComputedStyle(card).opacity) > .1) {
            samples.push([...card.querySelectorAll(".tr-flip")].map(span => {
              const bounds = span.getBoundingClientRect();
              return [...span.children].filter(node => {
                const rect = node.getBoundingClientRect();
                return Number(getComputedStyle(node).opacity) > .1 && rect.bottom > bounds.top + 1 && rect.top < bounds.bottom - 1;
              }).map(node => node.textContent);
            }));
          }
          frame = requestAnimationFrame(sample);
        };
        const animate = Element.prototype.animate;
        if (mode === "cancel-flip") Element.prototype.animate = function (...args) {
          const animation = animate.apply(this, args);
          if (this.matches(".tr-flip > i")) queueMicrotask(() => animation.cancel());
          return animation;
        };
        sample();
        try {
          await transitions.nightToMorning(document.getElementById("fx"), async () =>
            ({ fromDay: 1, day: 2, fromLeft: 13, left: 12 }));
        } finally {
          cancelAnimationFrame(frame);
          Element.prototype.animate = animate;
        }
        return { samples, purple, covering: transitions.isCovering(), leftovers: document.querySelectorAll(".tr-dawn").length };
      }, mode);
      assert(result.samples.length > 0, "朝のカードが一度も表示されなかった");
      assert(result.samples.some(([day, left]) => day.includes("2") && left.includes("12")));
      if (mode === "normal") {
        assert(result.samples.some(([day, left]) => day.includes("1") && left.includes("13")), "前日のDAY1／あと13日が表示されなかった");
      } else if (mode === "reduced") {
        assert(result.samples.every(([day, left]) => day.every(value => value === "2") && left.every(value => value === "12")));
      }
      assert.equal(result.purple, false, "the dawn drew the purple night or the lavender horizon");
      assert.equal(result.covering, false); assert.equal(result.leftovers, 0);
    }, { reducedMotion: mode === "reduced" ? "reduce" : "no-preference" });
  }

  for (const [label, spot, viewport] of [
    ["home-pc", "rest", desktop], ["home-mobile", "rest", mobile],
    ["tonari-pc", "tonari", desktop], ["shop-mobile", "shop", mobile],
  ]) {
    await check(label, async (page) => {
      await prepare(page);
      await page.evaluate(() => {
        window.visit = T.map.chooseSpot().then(async (id) => {
          if (id === "rest") return T.spots.restAtHome(T.spots.spotById(id));
          if (id === "tonari") return (await import("./js/daily/tonari.js")).tonariMenu();
          if (id === "shop") return (await import("./js/daily/shop.js")).openShop();
          throw new Error(`Unexpected map choice: ${id}`);
        });
      });
      await page.locator(`[data-test="pin-${spot}"]`).click();
      await page.waitForFunction(() => !document.querySelector(".scene-curtain"));
      // 店（Dr.fookah）は 2026-11-12（a389db22f）から、入口の前に店頭の応対（daily/shop-greeting.js）を読む。
      // 地図からの移動の幕が明けて最初に出るのは応対の台詞で、入口（shop-enter）と売り場はその後に出る。
      const selector = spot === "tonari" ? '[data-test="tonari-customer"]' : "#vn.active .vn-text";
      await arm(page, selector);
      await page.locator('[data-test="map-go"]').click();
      await page.locator(".scene-curtain").waitFor();
      await page.keyboard.press("Enter");
      if (spot === "rest") assert.equal(await page.locator(".vn-text").textContent(), "");
      const audit = await verify(page, selector, spot === "rest" ? "move-lights" : "move-zoom");
      assert.equal(audit.purple, false, "The move drew purple shapes");
      assert.equal(audit.zoomed, true, "The map itself did not zoom toward the pin");
      assert.equal(audit.card, false, "The store logo was shown on the white card");
      if (spot === "rest") {
        assert.ok(audit.ended - audit.started < 1800, "The warmed-up home transition still feels too long");
        await page.waitForFunction(() => document.querySelector(".vn-text").textContent.includes("今日は早めに家へ帰った"));
      }
      if (spot === "shop") {
        // 応対を読み終えると入口が出て、入ると売り場が開く（買い物そのものは変わらない）。
        // この組は応対の自動送り（support.mjs）を切ってあり、幕の後に台詞が出たのを確かめてから送る
        await page.evaluate(() => { T.engine.vnTest.turbo = true; });
        await page.locator('[data-test="shop-enter"]').click();
        await page.locator(".shop-tabs").waitFor();
      }
    }, { viewport });
  }

  await check("slow-scene-image-immediate-choice", async (page) => {
    await prepare(page);
    // 画像が幕を閉じる時間より遅い場合。待機中も、新しい選択肢を先に出さない。
    await page.route("**/*?slow-transition-test", async (route) => {
      await new Promise((resolve) => setTimeout(resolve, 1100));
      await route.continue();
    });
    await arm(page, ".vn-choice");
    await page.evaluate(() => {
      const url = T.data.bgUrl("bg_home");
      T.transitions.cueTransition("place", { spotId: "rest" });
      window.backgroundDone = false;
      window.background = T.ui.setBg(url, { ready: [url + "?slow-transition-test"] }).then(() => { backgroundDone = true; });
      // 同じ背景を要求する会話も、進行中の背景タスクの「開き終わり」を待つ。
      window.dialogue = T.engine.play({ dialogue_id: "navigation_test", metadata: { bg: "bg_home" }, lines: [
        { type: "choice", choices: [{ text: "休む" }, { text: "窓を開ける" }] },
      ] });
    });
    await page.locator('.scene-curtain[data-transition="move-lights"]').waitFor();
    await page.waitForTimeout(750);
    assert.equal(await page.evaluate(() => backgroundDone), false, "Background resolved before the slow image/reveal");
    assert.equal(await page.locator(".vn-choice").count(), 0);
    await verify(page, ".vn-choice", "move-lights");
    await page.evaluate(() => window.background);
    await page.locator('[data-test="choice-0"]').click();
    await page.evaluate(() => window.dialogue);
  });

  await check("superseded-menu", async (page) => {
    await prepare(page);
    await arm(page, '[data-test="new-menu"]');
    await page.evaluate(() => {
      T.transitions.cueTransition("place", { spotId: "rest" });
      window.background = T.ui.setBg(T.data.bgUrl("bg_home"));
      const old = document.createElement("button"); old.dataset.test = "old-menu";
      const next = document.createElement("button"); next.dataset.test = "new-menu"; next.textContent = "休む";
      T.ui.showScreen("old-menu", old);
      T.ui.showScreen("new-menu", next);
    });
    await verify(page, '[data-test="new-menu"]', "move-lights");
    assert.equal(await page.locator('[data-test="old-menu"]').count(), 0);
    assert.equal(await page.evaluate(() => document.body.dataset.screen), "new-menu");
  });

  await check("reduced-home", async (page) => {
    await prepare(page);
    await arm(page, "#vn.active .vn-text");
    await page.evaluate(() => {
      T.transitions.cueTransition("place", { spotId: "rest" });
      window.visit = T.spots.restAtHome(T.spots.spotById("rest"));
    });
    const audit = await verify(page, "#vn.active .vn-text");
    assert.deepEqual(audit.types, ["fade"], "Reduced motion played the full move instead of a fade");
  }, { reducedMotion: "reduce" });
// 店の応対（daily/shop-greeting.js）は shop-mobile の中で自分で送る。自動送りを入れると、幕の後に出る台詞を
// 確かめる前に読み進めてしまい、入口のボタンの操作ともぶつかる
}, { readShopGreeting: false });
