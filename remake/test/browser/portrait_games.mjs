// 縦画面の試作: ミニゲームの縦用ページ（remake/previews/portrait-stage/frame/）。
// 本編のゲームを layout: "portrait" で動かした時に、絵・HUD・押す所が縦の画面に収まり、タッチで動くこと。既定（横）には印が付かないこと。
// DJ は本体のページ（remake/previews/dj/）で両方の皿と横フェーダーを一度に操作できること。
import assert from "node:assert/strict";
import { baseURL, sourceStageSuite } from "./support.mjs";
import { assertTrpgRerolls, startTrpgStory, turnToTrpgBook } from "./trpg_start.mjs";

const PHONE = { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true };
const SHORT = { viewport: { width: 360, height: 640 }, hasTouch: true, isMobile: true };
const frame = name => `${baseURL}previews/portrait-stage/frame/${name}`;
/** 見えていて、画面の内側にあり、押す所は実寸 44px 以上。 */
async function boxesInside(page, selectors, { tap = 0 } = {}) {
  const view = page.viewportSize();
  for (const selector of selectors) {
    const box = await page.locator(selector).first().boundingBox();
    assert(box, `${selector} is laid out`);
    assert(box.x >= -1 && box.y >= -1 && box.x + box.width <= view.width + 1 && box.y + box.height <= view.height + 1, `${selector} stays inside the portrait screen: ${JSON.stringify(box)}`);
    if (tap) assert(box.width >= tap && box.height >= tap, `${selector} is at least ${tap}px: ${JSON.stringify(box)}`);
  }
}
/** 指で押し続ける（本物のタッチ。離すまでの間に probe を読む）。 */
async function hold(page, selector, ms, probe) {
  const box = await page.locator(selector).boundingBox();
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: box.x + box.width / 2, y: box.y + box.height / 2, id: 1 }] });
  await page.waitForTimeout(ms);
  const value = await page.evaluate(probe);
  await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  return value;
}

await sourceStageSuite("portrait-games", async check => {
  for (const [suffix, options] of [["phone", PHONE], ["short", SHORT]]) {
    await check(`desert-ride-portrait-layout-${suffix}`, async page => {
      const root = page.locator('[data-test="desert-ride"]');
      assert.equal(await root.getAttribute("data-layout"), "portrait");
      assert.equal(await page.evaluate(() => document.documentElement.dataset.rotateGuard ?? null), null, "no rotate guard in the portrait frame");
      await boxesInside(page, ['[data-test="desert-start"]', '[data-test="desert-practice"]', '[data-test="desert-leave"]', '[data-test="desert-help"]', '[data-test="desert-tier"]', '[data-test="desert-tier-naru"]'], { tap: 44 });
      // 段は本編と同じ解放（DSR107）: 最初は初級だけ。なるは4枚目の札で、開くまでは「？？？」
      assert.deepEqual(await page.evaluate(() => window.__desertRide.tiers), ["easy"]);
      assert.equal(await page.locator('[data-test="desert-tier-naru"]').isDisabled(), true);
      assert.equal((await page.locator('[data-test="desert-tier-naru"]').innerText()).trim(), "？？？");
      await page.evaluate(() => window.__desertRide.start("run", "noor"));
      await page.waitForFunction(() => window.__desertRide.mode === "run" && window.__desertRide.game, null, { timeout: 30000 });
      await page.evaluate(() => window.__desertRide.skipCountdown());
      // 引きのカメラでも板は画面の下寄り（約594px）に置き、操作部との間を空ける。
      const stance = await page.evaluate(() => { const r = window.__desertRide; r.redraw(); return r.fx; });
      assert(stance.downhill && Math.abs(stance.riderGround - 594) < 0.5, `portrait leaves space between the rider and controls (${stance.riderGround})`);
      // 絵は横長のまま、左右を切って置く（画面より広い）。押す所は絵の下の板に並ぶ
      const view = page.viewportSize(), canvas = await page.locator(".dr-canvas").boundingBox();
      assert(canvas.width > view.width * 1.5 && canvas.x < 0, `the 16:9 picture is cropped at both sides: ${JSON.stringify(canvas)}`);
      assert(Math.abs(canvas.x + canvas.width / 2 - view.width / 2) < 2, "the picture is centered");
      await boxesInside(page, ['[data-test="desert-left"]', '[data-test="desert-right"]', '[data-test="desert-jump"]', '[data-test="desert-boost"]', '[data-test="desert-quit"]'], { tap: 44 });
      await boxesInside(page, [".dr-progress", ".dr-clock", ".dr-score", '[data-test="desert-speedo"]', '[data-test="desert-gauge"]']);
      const left = await page.locator('[data-test="desert-left"]').boundingBox(), jump = await page.locator('[data-test="desert-jump"]').boundingBox();
      assert(left.y + left.height / 2 > canvas.y + canvas.height - 1, "steer buttons sit on the deck below the picture");
      assert(left.x + left.width <= jump.x, "steer on the left thumb, jump on the right thumb");
      for (const hidden of [".dr-hud-left > small", ".dr-clock > small", ".dr-speedo-read > small", '[data-test="desert-course"]']) {
        assert.equal(await page.locator(hidden).first().isVisible(), false, `${hidden} is not shown in portrait`);
      }
      const dial = await page.locator(".dr-speedo-dial").boundingBox(), ring = await page.locator(".dr-gauge").boundingBox();
      assert(ring.x > view.width / 2 && ring.y < view.height / 4 && ring.width > dial.width, "boost surrounds the upper-right dial");
      for (const axis of ["x", "y"]) {
        const size = axis === "x" ? "width" : "height";
        assert(Math.abs(ring[axis] + ring[size] / 2 - dial[axis] - dial[size] / 2) < 1, "boost and speed share a center");
      }
      assert(view.height - jump.y - jump.height >= 18, "leave thumb room below the controls");
      // 効果音の準備後に走行が始まってから入力する。
      await page.waitForFunction(() => window.__desertRide.game.z > 0);
      // 指で左を押し続けると左へ、ジャンプで宙へ
      const x0 = await page.evaluate(() => window.__desertRide.game.x);
      const x1 = await hold(page, '[data-test="desert-left"]', 500, () => window.__desertRide.game.x);
      assert(x1 < x0 - 0.05, `holding left steers left: ${x0} -> ${x1}`);
      const air = await hold(page, '[data-test="desert-jump"]', 150, () => window.__desertRide.game.air);
      assert(air > 0, "tapping jump lifts off");
      // 結果: 6つの記録だけ出し、ボタンが画面に収まる
      await page.evaluate(() => { const r = window.__desertRide; r.autoplay("expert"); r.setSpeedUp(16); });
      await page.locator('[data-test="desert-result"]').waitFor({ timeout: 60000 });
      await page.evaluate(() => window.__desertRide?.setSpeedUp(1));
      await boxesInside(page, ['[data-test="desert-retry"]', '[data-test="desert-choose-tier"]', '[data-test="desert-result"] [data-test="desert-leave"]'], { tap: 44 });
      await boxesInside(page, ['[data-test="desert-rank"]', '[data-test="desert-total"]', '[data-test="desert-time"]', '[data-test="desert-tricks"]', '[data-test="desert-boosts"]']);
      assert.equal(await page.locator('[data-test="desert-result"] .dr-row:visible').count(), 6, "six stat cells in portrait");
    }, { ...options, pageEntry: frame("desert.html?course=ridge"), pageReadySelector: '[data-test="desert-start"]' });

    await check(`camel-race-portrait-layout-${suffix}`, async page => {
      assert.equal(await page.locator('[data-test="camel-game"]').getAttribute("data-layout"), "portrait");
      await boxesInside(page, ['[data-test="camel-cup"][data-cup="practice"]', '[data-test="camel-cup"][data-cup="rookie"]', '[data-test="camel-cup"][data-cup="standard"]', '[data-test="camel-cup"][data-cup="expert"]'], { tap: 44 });
      await page.locator('[data-test="camel-cup"][data-cup="practice"]').tap();
      await page.waitForFunction(() => window.__camelRace?.fx.phase === "race", null, { timeout: 30000 });
      await boxesInside(page, ['[data-test="camel-voice"]', '[data-test="camel-signal"]', '[data-test="camel-pause"]', '[data-test="camel-close"]'], { tap: 44 });
      await boxesInside(page, [".camel-progress", ".camel-clock", ".camel-standings li[data-pos='1']", ".camel-standings li[data-pos='2']", ".camel-standings li[data-pos='3']", ".camel-standings li[data-pos='4']"]);
      // コースは左右を切って置く。順位は2列×2段、声は左・ムチは右で、どちらもコースの下
      const view = page.viewportSize(), canvas = await page.locator(".camel-canvas").boundingBox();
      assert(canvas.width > view.width * 1.3 && canvas.x < 0 && canvas.x + canvas.width > view.width, `the course is cropped at both sides: ${JSON.stringify(canvas)}`);
      // 順位の札は入れ替わる時にます目の間を滑るので、落ち着いた所で 2列×2段 になっていることを見る
      await page.waitForFunction(() => {
        const box = pos => document.querySelector(`.camel-standings li[data-pos='${pos}']`)?.getBoundingClientRect();
        const [first, second, third, fourth] = [1, 2, 3, 4].map(box);
        return first && second && third && fourth && Math.abs(first.top - second.top) < 2 && second.left > first.right - 2
          && third.top > first.bottom - 2 && Math.abs(third.top - fourth.top) < 2 && Math.abs(third.left - first.left) < 2;
      }, null, { timeout: 8000 });
      const voice = await page.locator('[data-test="camel-voice"]').boundingBox(), whip = await page.locator('[data-test="camel-signal"]').boundingBox();
      assert(voice.x + voice.width <= whip.x && voice.y >= canvas.y + canvas.height - 1 && whip.y >= canvas.y + canvas.height - 1, "voice (left) and whip (right) sit below the course");
      for (const hidden of [".camel-title", ".camel-clock-sub", ".camel-speed-read small", ".camel-signal-note", ".camel-rhythm small"]) {
        assert.equal(await page.locator(hidden).first().isVisible(), false, `${hidden} is not shown in portrait`);
      }
      // ムチは押している間だけ。一時停止の札はボタンが収まる
      assert.equal(await hold(page, '[data-test="camel-signal"]', 400, () => window.__camelRace.fx.whipHeld), true, "holding the whip button whips");
      assert.equal(await page.evaluate(() => window.__camelRace.fx.whipHeld), false, "releasing stops the whip");
      await page.locator('[data-test="camel-pause"]').tap();
      await page.locator('[data-test="camel-paused"]').waitFor();
      await boxesInside(page, ['[data-test="camel-resume"]', '[data-test="camel-restart"]', '[data-test="camel-pause-quit"]'], { tap: 44 });
    }, { ...options, pageEntry: frame("camel.html?skip=1"), pageReadySelector: '[data-test="camel-cups"]' });

    // ボドゲカフェ（TRPG）: 本をめくって物語を選ぶ（TRP11・縦は横開きの本の右の頁1枚）→ 表紙 → 卓の会話まで、押す所が縦の画面に収まる（VPG17）
    await check(`trpg-portrait-layout-${suffix}`, async page => {
      const t = name => `[data-test="trpg-${name}"]`;
      assert.equal(await page.evaluate(() => document.documentElement.dataset.layout), "portrait");
      await page.waitForTimeout(1600); // 本棚の幕が上がる
      await boxesInside(page, [t("page-next"), t("campaign-help"), t("bookshelf-open"), t("campaign-close"), t("play-regular-harbor")], { tap: 44 });
      const book = await page.locator(t("book-spread")).boundingBox(), arrow = await page.locator(t("page-next")).boundingBox();
      assert(book.height > book.width * 1.15, `one tall page of a book that opens sideways: ${JSON.stringify(book)}`);
      assert(arrow.y >= book.y + book.height - 1, "the page arrows sit in one row below the book");
      assert.equal(await page.locator(".trpg-book-tab:visible").count(), 0, "the vertical shelf shows no bookmark tabs");
      await turnToTrpgBook(page, "trpg-play-ordinary-cup");
      await page.locator(t("play-ordinary-cup")).tap();
      // 初めての卓では、六角サイが表紙の操作を指しながら説明する。
      const guide = page.locator('[data-test="activity-tutorial"]');
      await guide.waitFor();
      assert.match(await guide.getAttribute("aria-label"), /六角サイ/);
      const spot = guide.locator('[data-test="activity-tutorial-hole"]');
      const gm = page.locator('.trpg-cover-person:has([data-part="gm"])');
      const [holeBox, gmBox] = await Promise.all([spot.boundingBox(), gm.boundingBox()]);
      assert(holeBox && gmBox && holeBox.x <= gmBox.x && holeBox.x + holeBox.width >= gmBox.x + gmBox.width,
        "the opening spotlight frames the game master");
      const nextStep = guide.locator('[data-test="activity-tutorial-next"]');
      while (await nextStep.isVisible()) await nextStep.tap();
      await guide.locator('[data-test="activity-tutorial-go"]').tap();
      await guide.waitFor({ state: "hidden" });
      await page.locator(t("practice-exit")).tap();
      await page.locator(t("practice")).waitFor({ state: "detached" });
      await boxesInside(page, [t("start"), t("exit")], { tap: 44 });
      await startTrpgStory(page);
      await page.locator(`${t("next")}:visible`).waitFor({ timeout: 30000 });
      await boxesInside(page, [`${t("next")}:visible`, t("log"), t("sheets"), t("help"), t("exit")], { tap: 44 });
      await boxesInside(page, [t("seat-gm"), t("heading-step")]);
      const next = await page.locator(`${t("next")}:visible`).boundingBox(), seat = await page.locator(t("seat-gm")).boundingBox();
      assert(next.y > seat.y, "the next button sits below the seats, at the bottom of the screen");
    }, { ...options, pageEntry: frame("trpg.html"), pageReadySelector: '[data-test="trpg-book-spread"]' });

    // てつこといっしょ: 上にてつこ、下に道具。なでると反応が返る
    await check(`tetsuko-time-portrait-layout-${suffix}`, async page => {
      const t = name => `[data-test="tetsuko-${name}"]`;
      await page.locator(t("start")).tap();
      // 初回は ましろ の説明が先に出る。読み飛ばしてから操作する（説明の既読はゲームの保存とは別）。
      const guide = page.locator('[data-test="activity-tutorial"][data-activity="tetsuko_time_portrait"]');
      await guide.waitFor();
      assert.equal(await page.locator(t("intro")).count(), 0, "the opening animation finishes before the cat is highlighted");
      const [hole, highlightedCat] = await Promise.all([guide.locator('[data-test="activity-tutorial-hole"]').boundingBox(), page.locator(t("cat")).boundingBox()]);
      assert(hole && highlightedCat && hole.x <= highlightedCat.x + 1 && hole.y <= highlightedCat.y + 1 &&
        hole.x + hole.width >= highlightedCat.x + highlightedCat.width - 1 && hole.y + hole.height >= highlightedCat.y + highlightedCat.height - 1,
      "the first step lights up the cat on the bench or floor");
      await guide.locator('[data-test="activity-tutorial-skip"]').tap();
      await guide.waitFor({ state: "hidden" });
      await page.locator(t("more")).tap();
      await boxesInside(page, [t("cat")]);
      await boxesInside(page, [t("pet"), t("play"), t("brush"), t("treat"), t("help"), t("photo"), t("decor"), t("book"), t("pantry-open"), t("time-back")], { tap: 44 });
      const yard = await page.locator(".tt-yard").boundingBox();
      for (const selector of [t("time-screen"), ".tt-yard", ".tt-cam-play", ".tt-cam-set"]) {
        const size = await page.locator(selector).evaluate(node => {
          const box = node.getBoundingClientRect();
          return { width: box.width, x: box.left, logical: node.offsetWidth, transform: getComputedStyle(node).transform };
        });
        assert.equal(size.logical, 640, selector + " は縦の舞台の幅で計算する");
        assert(Math.abs(size.width - page.viewportSize().width) <= 1 && Math.abs(size.x) <= 1, selector + " は左右を切らない");
        assert.equal(size.transform, "none", selector + " は拡大や追従をしない");
      }
      assert(yard.height >= page.viewportSize().height * .75, "裏口の絵が縦画面の4分の3を占める");
      for (const button of await page.locator(".tt-dock .tt-act").all()) {
        const rect = await button.boundingBox(), label = await button.locator(".tt-act-label").boundingBox(), icon = await button.locator(".tt-act-token").boundingBox();
        assert(label.y >= icon.y + icon.height + 1.5, "文字と道具の絵の間に余白がある");
        assert(label.x >= rect.x + 2 && label.x + label.width <= rect.x + rect.width - 2 && label.y + label.height <= rect.y + rect.height - 2, "文字はボタンのふちにかからない");
      }
      const cat = await page.locator(t("cat")).boundingBox(), pet = await page.locator(t("pet")).boundingBox();
      assert(cat.width < page.viewportSize().width * .56, "鉄虎の両脇に来客や路地が見える余白を残す");
      assert(pet.y > cat.y + cat.height / 2, "the hand tools sit below the cat");
      const before = await page.locator(t("caption")).innerText();
      await page.locator(t("pet")).tap();
      await page.locator(t("cat")).tap();
      await page.waitForFunction(text => document.querySelector('[data-test="tetsuko-caption"]')?.innerText !== text, before, { timeout: 15000 });
      assert.equal(await page.evaluate(() => Object.keys(localStorage).filter(key => /^suien/.test(key) && !/board_tutorial|roamers|recipe_guide|floor|step_intro|activity_tutorial/.test(key)).length), 0, "the portrait frame writes no game save");
    }, { ...options, pageEntry: frame("tetsuko.html"), pageReadySelector: '[data-test="tetsuko-time-screen"]' });
  }

  // 短い縦画面では本に収まっていても、舞台の縮小で押す所が44pxを割りやすい。
  await check("trpg-portrait-short-bookshelf-actions", async page => {
    const actions = ["trpg-play-regular-harbor", "trpg-picturebook-regular-harbor"].map(id => `[data-test="${id}"]`);
    await page.evaluate(async () => { await document.fonts.ready; });
    await boxesInside(page, actions, { tap: 44 });
    const measurements = await page.locator(actions.join(",")).evaluateAll(buttons => buttons.map(button => {
      const box = button.getBoundingClientRect();
      // 縦は横開きの本の右の頁1枚（.trpg-campaign-book が紙面に重なる）
      const paper = button.closest(".trpg-campaign-book").getBoundingClientRect();
      const cast = button.closest(".trpg-campaign-book").querySelector(".trpg-campaign-book-cast").getBoundingClientRect();
      return {
        withinPaper: box.top >= paper.top && box.bottom <= paper.bottom && box.left >= paper.left && box.right <= paper.right,
        belowCast: box.top >= cast.bottom,
        receivesInput: button.contains(document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2)),
      };
    }));
    assert.deepEqual(measurements, [
      { withinPaper: true, belowCast: true, receivesInput: true },
      { withinPaper: true, belowCast: true, receivesInput: true },
    ], "both controls fit on the page without covering the cast");
    await page.locator(actions[1]).tap();
    await page.locator('[data-test="trpg-picturebook"]').waitFor();
  }, { ...PHONE, viewport: { width: 320, height: 568 }, pageEntry: frame("trpg.html"), pageReadySelector: '[data-test="trpg-book-spread"]' });

  // DJ は起動時から縦専用。カウント中、つなぎ中、ズレ直し中も同じ位置で両方の皿を操作できる。
  const djViews = [
    ["phone", PHONE], ["short", SHORT], ["small", { ...PHONE, viewport: { width: 320, height: 568 } }],
    ["pc", { viewport: PHONE.viewport }],
  ];
  for (const [suffix, options] of djViews) {
    await check(`dj-portrait-dual-deck-${suffix}`, async page => {
      const touch = !!options.hasTouch, press = selector => touch ? page.locator(selector).tap() : page.locator(selector).click();
      const guide = page.locator('[data-test="activity-tutorial"][data-activity="dj"]');
      await boxesInside(page, ["#dj-title", "#title-set", "#title-label"]);
      await boxesInside(page, ["#title-start", "#title-tutorial", "#title-library"], { tap: 44 });
      assert(await guide.isHidden());
      await press("#title-tutorial");
      await guide.waitFor();
      assert.equal(await guide.getAttribute("data-speaker"), "yoru");
      const targets = ["#dj-rhythm", "#play-a", "#play-b", ".xtrack", ".channels", ".pads", "#platter-a", ".heat"];
      assert.equal(await guide.getAttribute("data-count"), String(targets.length));
      for (const target of targets) {
        await page.waitForFunction(selector => {
          const spot = document.querySelector('[data-test="activity-tutorial-hole"]').getBoundingClientRect();
          const control = document.querySelector(selector).getBoundingClientRect();
          return spot.left <= control.left + 1 && spot.right >= control.right - 1 && spot.top <= control.top + 1 && spot.bottom >= control.bottom - 1;
        }, target);
        await boxesInside(page, ["[data-test='activity-tutorial-hole']", ".vtc-tut-coach"]);
        const coach = await guide.locator(".vtc-tut-coach").boundingBox(), control = await page.locator(target).boundingBox();
        assert(coach.y + coach.height <= control.y || control.y + control.height <= coach.y, `ヨルの説明が ${target} を隠さない`);
        if (target === "#dj-rhythm") {
          const rhythm = guide.locator("#dj-rhythm");
          assert.deepEqual(await rhythm.locator(".rhythm-bar b:visible").allTextContents(), ["1", "2", "3", "4", "1", "2", "3", "4"]);
          assert.match(await guide.innerText(), /４拍で１小節/);
          assert.notEqual(await rhythm.getAttribute("data-mode"), "sound", "音の見本は自動再生しない");
          await boxesInside(page, ["#rhythm-listen"], { tap: 44 });
          await press("#rhythm-listen");
          await guide.locator(touch ? '#dj-rhythm[data-mode="silent"]' : '#dj-rhythm[data-mode="sound"]').waitFor();
          await rhythm.locator('.rhythm-bar b[aria-current="step"]').waitFor();
          if (!touch) {
            await rhythm.locator(".rhythm-bar").last().locator('b[aria-current="step"]').waitFor();
            await guide.locator('#dj-rhythm[data-mode="idle"]').waitFor();
            assert.equal(await rhythm.locator("b.played").count(), 8);
          }
        } else {
          assert.equal(await guide.locator("#dj-rhythm").count(), 0);
          if (target === ".channels") {
            assert.match(await guide.innerText(), /「戻す」か「進める」を長押し/);
            assert.deepEqual(await page.locator(".nudge:visible").allTextContents(), ["戻す", "進める"]);
          } else if (target === ".pads") {
            assert.match(await guide.innerText(), /タップでON、もう一度でOFF.*１拍目.*かけっぱなし/);
          } else if (target === ".heat") {
            assert.match(await guide.innerText(), /聴き比べ[\s\S]*リクエスト[\s\S]*チャレンジ/);
          } else if (target === "#platter-a") {
            assert.match(await guide.innerText(), /前後にこす[\s\S]*３点/);
            assert(await page.locator("#platter-a.scratch-example").isVisible());
          }
        }
        await press(target === ".heat" ? '[data-test="activity-tutorial-go"]' : '[data-test="activity-tutorial-next"]');
      }
      await guide.waitFor({ state: "hidden" });
      assert(await page.locator("#dj-title").isHidden());
      assert.equal(await page.locator(".scratch-example, #dj-rhythm").count(), 0);
      assert(await page.locator("#play-a").evaluate(el => !el.closest("[inert]")));
      assert.equal(await page.evaluate(async () => (await import("./app.mjs")).snapshot().state), "not-started");
      await page.evaluate(() => document.fonts.ready);
      await boxesInside(page, ["#help", "#restart"], { tap: 44 });
      assert.equal(await page.locator("html").getAttribute("data-layout"), "portrait");
      const controls = ["platter-a", "platter-b", "play-a", "play-b", "nudge-back", "nudge-fwd", "crossfader"];
      const displays = ["dj-stage", "coaching", "wave-a", "wave-b", "beat"];
      // カウント中でも1フレームで全部の位置を読む。押した時の縁の動きは許し、中心と操作範囲を見る。
      const layout = async initial => {
        const rects = await page.evaluate(ids => Object.fromEntries(ids.map(id => {
          const el = document.getElementById(id);
          return [id, el.getBoundingClientRect().toJSON()];
        })), [...controls, ...displays]);
        const view = page.viewportSize();
        for (const [id, r] of Object.entries(rects)) {
          const min = controls.includes(id) ? 44 : 1;
          assert(r.width >= min && r.height >= min && r.left >= -1 && r.top >= -1 &&
            r.right <= view.width + 1 && r.bottom <= view.height + 1, `${id} fits with at least ${min}px: ${JSON.stringify(r)}`);
          if (initial && controls.includes(id)) {
            const prev = initial[id];
            assert(Math.abs(r.left + r.right - prev.left - prev.right) <= 2 &&
              Math.abs(r.top + r.bottom - prev.top - prev.bottom) <= 2, `${id} keeps its center throughout the mix`);
          }
        }
        return rects;
      };
      const initial = await layout();
      const { "dj-stage": stage, "platter-a": a, "platter-b": b, "nudge-back": back, "nudge-fwd": fwd, beat, crossfader: fader } = initial;
      assert(stage.height > stage.width, "the DJ stage is portrait without a layout parameter");
      assert(a.right <= b.left && Math.abs(a.top - b.top) <= 1, "the two platters sit side by side");
      assert(initial["play-a"].width >= stage.width * .18 && initial["play-b"].width >= stage.width * .18, "both play buttons are large");
      assert.equal(await page.locator(".point.play:visible").getAttribute("id"), "point-play-a");
      assert(a.bottom <= fader.top && b.bottom <= fader.top && fader.width > fader.height, "one horizontal crossfader below both platters");
      assert(back.right <= beat.left + 1 && fwd.left >= beat.right - 1, "the nudge buttons flank the beat meter");
      assert(back.bottom <= fader.top && fwd.bottom <= fader.top, "both nudge buttons sit above the crossfader");
      assert.equal(await page.locator("#led-quantize, #led-autoeq").count(), 0);
      assert.deepEqual(await page.locator("#pulse i:visible").allTextContents(), ["1", "2", "3", "4"]);
      assert(await page.locator("#beat").evaluate(el => el.scrollHeight <= el.clientHeight + 1 && el.scrollWidth <= el.clientWidth + 1));
      assert(await page.locator("#nudge-back").isDisabled() && await page.locator("#nudge-fwd").isDisabled(), "nothing to fix before the mix");
      assert.equal(await page.locator(".nudge:visible").count(), 0);

      await press("#play-a");
      await page.waitForFunction(() => document.getElementById("deck-a").dataset.playing === "true", null, { timeout: 30000 });
      await page.waitForFunction(() => !document.getElementById("point-play-b").hidden, null, { timeout: 60000 });
      assert.equal(await page.locator(".point.play:visible").getAttribute("id"), "point-play-b");
      assert.match(await page.locator("#coaching").innerText(), /右の ▶/);
      await layout(initial);
      // 入りで早押し・遅押しを作る。操作後に人工的に曲をずらさず、
      // 実際の音声クロックに合わせてボタンを押す。
      const ahead = suffix !== "short";
      await page.evaluate(async () => { window.__djSnapshot = (await import("./app.mjs")).snapshot; });
      await page.waitForFunction(offset => {
        const s = window.__djSnapshot();
        if (s.phase !== "cue" || s.beats[0] < s.cue.start + offset) return false;
        document.getElementById("play-b").click();
        return true;
      }, ahead ? -.32 : .22, { polling: 8, timeout: 6000 });
      await page.waitForFunction(() => !document.getElementById("guide").hidden && !document.getElementById("nudge-back").disabled, null, { timeout: 30000 });
      assert(await page.locator("#nudge-fwd").isEnabled());

      // 早い曲は「戻す」、遅い曲は「進める」。光る側を長押しすると、入れた皿がその向きに回る。
      const button = ahead ? "#nudge-back" : "#nudge-fwd", label = ahead ? "戻す" : "進める";
      assert.equal(await page.locator("#beat").getAttribute("data-state"), "off");
      assert.match(await page.locator("#coaching").innerText(), /直せ！/);
      await layout(initial);
      assert.deepEqual(await page.locator(".nudge:visible").allTextContents(), ["戻す", "進める"]);
      assert.equal(await page.locator(".nudge.go").textContent(), label, "only the button that fixes it glows");
      assert((await page.locator("#coaching").innerText()).includes("「" + label + "」"));
      assert.equal(await page.locator("#action-text").innerText(), "「" + label + "」を長押し！");
      const spin = () => page.evaluate(() => Number.parseFloat(document.getElementById("platter-b").style.getPropertyValue("--spin")) || 0);
      const before = await spin();
      let fixed;
      if (touch) fixed = await hold(page, button, 2500, () => window.__dj.fx.fixes);
      else {
        const target = ahead ? back : fwd;
        await page.mouse.move(target.x + target.width / 2, target.y + target.height / 2);
        await page.mouse.down();
        await page.waitForTimeout(2500);
        fixed = await page.evaluate(() => window.__dj.fx.fixes);
        await page.mouse.up();
      }
      assert(fixed > 0, "holding the button brings the track back in time");
      const after = await spin();
      assert((ahead ? before - after : after - before) > 30, "the incoming platter turned in the correction direction");
      assert.equal(await page.locator(".nudge:visible").count(), 0, "the correction controls disappear when the tracks match");
      const corrected = await page.evaluate(async () => (await import("./app.mjs")).snapshot());
      assert(Math.abs(corrected.sync.error) < 1e-6, "the hold put both decks on the same beat");
      assert.notEqual(await page.locator("#beat").getAttribute("data-state"), "off", "the beat meter is out of the slip");
      await layout(initial);
    }, { ...options, pageEntry: `${baseURL}previews/dj/index.html?set=1&mute=${options.hasTouch ? 1 : 0}`, pageReadySelector: "#title-start" });
  }

  // ボドゲカフェの調べる場面（VPG23→VPG27）: 部屋の絵を、画面の上から下の段の上まで縦いっぱいに見せ（上下に空きを残さない）、
  // 左・中・右の3つの範囲を「◀ ▶」・範囲の札・横に払うので切り替える。今の範囲に無い印は隠れ、そこでしか見えない数が範囲の札に出る。
  // 隠れていた印は、その範囲へ移ると画面の中に出て、押すと手がかりが増える
  await check("trpg-portrait-explore-pans-three-panes", async page => {
    await page.waitForFunction(() => document.getElementById("stage")?.dataset.exploring === "true", null, { timeout: 180000 });
    await page.waitForTimeout(600);
    const view = page.viewportSize();
    const stagePan = () => page.evaluate(() => document.getElementById("stage").dataset.pan);
    assert.equal(await stagePan(), "center", "the room opens on the middle pane");
    const pic = await page.locator(".trpg-room > img").boundingBox();
    const steps = await page.locator('[data-test="trpg-pan-next"]').boundingBox();
    assert(pic.y <= 1 && pic.width > view.width * 2.2, `the picture starts at the top of the screen and spans about three screens: ${JSON.stringify(pic)}`);
    assert(Math.abs(pic.y + pic.height - (steps.y - 7)) < 12, `the picture reaches down to the pane switch (no empty band): ${JSON.stringify({ pic, steps })}`);
    await boxesInside(page, ['[data-test="trpg-pan-prev"]', '[data-test="trpg-pan-next"]', '[data-test="trpg-pan-left"]', '[data-test="trpg-pan-center"]', '[data-test="trpg-pan-right"]'], { tap: 44 });
    const spots = () => page.evaluate(() => [...document.querySelectorAll(".trpg-room.interactive .trpg-spot")].map(n => ({ id: n.dataset.test, off: n.dataset.off === "true", checked: n.classList.contains("checked") })));
    let now = await spots();
    const shown = now.filter(n => !n.off), hidden = now.filter(n => n.off);
    assert(shown.length && hidden.length, `the middle pane shows some spots and hides the rest: ${JSON.stringify(now)}`);
    await boxesInside(page, shown.map(n => `[data-test="${n.id}"] > i`), { tap: 44 });
    // 範囲の札の数は、そこでしか見えない、まだ調べていない印の数
    const counts = await page.evaluate(() => ["left", "right"].map(p => Number(document.querySelector(`[data-test="trpg-pan-${p}"] em`).textContent || 0)));
    assert.equal(counts[0] + counts[1], hidden.filter(n => !n.checked).length, `the left and right tabs count the spots waiting there: ${counts}`);
    await page.locator('[data-test="trpg-pan-next"]').tap();
    await page.waitForFunction(() => document.getElementById("stage").dataset.pan === "right");
    await page.waitForTimeout(500);
    assert(await page.locator('[data-test="trpg-pan-next"]').isDisabled(), "there is nothing beyond the right pane");
    now = await spots();
    const target = now.find(n => !n.off && hidden.some(h => h.id === n.id));
    assert(target, `a spot hidden in the middle shows on the right: ${JSON.stringify(now)}`);
    await boxesInside(page, [`[data-test="${target.id}"] > i`], { tap: 44 });
    const notes = page.locator('[data-test="trpg-compare-notes"]');
    const before = await notes.innerText();
    await page.locator(`[data-test="${target.id}"] > i`).tap();
    await page.waitForFunction(() => document.getElementById("stage").dataset.exploring === "false");
    for (let i = 0; i < 80; i++) {
      if (await page.evaluate(() => document.getElementById("stage").dataset.exploring === "true")) break;
      await page.evaluate(() => [...document.querySelectorAll('[data-test="trpg-next"]')].find(n => n.offsetParent && !n.disabled)?.click());
      await page.waitForTimeout(250);
    }
    assert(await page.locator(`[data-test="${target.id}"]`).evaluate(n => n.classList.contains("checked")), "the spot is now investigated");
    assert.notEqual(await notes.innerText(), before, "the memo counts the new clue");
    // 絵を右へ払うと、ひとつ左の範囲（中）へ戻る。範囲の札の「左」で左端へ
    assert.equal(await stagePan(), "right", "investigating keeps the pane");
    const y = pic.y + pic.height * .5;
    await page.mouse.move(view.width * .2, y); await page.mouse.down(); await page.mouse.move(view.width * .5, y, { steps: 6 }); await page.mouse.move(view.width * .8, y, { steps: 6 }); await page.mouse.up();
    await page.waitForFunction(() => document.getElementById("stage").dataset.pan === "center");
    await page.locator('[data-test="trpg-pan-left"]').tap();
    await page.waitForFunction(() => document.getElementById("stage").dataset.pan === "left");
    assert(await page.locator('[data-test="trpg-pan-prev"]').isDisabled(), "there is nothing beyond the left pane");
  }, { ...PHONE, pageEntry: frame("trpg.html?jump=explore"), pageReadySelector: '[data-test="trpg-book-spread"]' });

  // ボドゲカフェのスキルは、ダイス劇場の中で選ぶ（VPG29）: 振る前の窓に助力の札は無く、振ると劇場の幕の上で「スキルを使う？」。
  // 使うと助力のスキルのカットインから投げ込まれ、振り直せる出目なら劇場の中で「振り直す？」（小さい目）が出る。
  // 「振り直す？」には、合計が出目と補正の足し算だと分かる式（VPG30）。題は窓の縁に掛からない（VPG32）。画面の字は「切り札」でなく「スキル」（VPG31）
  // 振り直すと、その1個だけを劇場で投げ直し、後の窓は評価の一言・合計・続けるだけ（VPG28）
  await check("trpg-portrait-skills-are-chosen-in-the-dice-show", async page => {
    const vis = selector => page.locator(selector).filter({ visible: true }).first();
    await vis('[data-test="trpg-choice-aid"]').waitFor({ timeout: 180000 });
    await page.evaluate(() => [...document.querySelectorAll('[data-test="trpg-choice-aid"]')].find(n => n.offsetParent).closest(".trpg-approach").click());
    for (let i = 0; i < 200; i++) {
      const ready = await page.evaluate(() => {
        const v = sel => [...document.querySelectorAll(sel)].find(n => n.offsetParent && !n.disabled);
        if (v('[data-test="trpg-roll"]')) return true;
        (v('[data-test="trpg-incarnate-skip"]') || v('[data-test="trpg-next"]'))?.click();
        return false;
      });
      if (ready) break;
      await page.waitForTimeout(250);
    }
    // 振る前の窓: 見込みは大きく1つ。助力の札・サイコロの絵は窓に出さない
    assert.equal(await page.locator(".trpg-roll-stage .trpg-aid").count(), 0, "the aid card is not in the window");
    assert.equal(await page.locator(".trpg-roll-stage .trpg-roll-scene").isVisible(), false, "the dice picture waits for the show");
    await boxesInside(page, ['[data-test="trpg-roll-chance"] > strong', '[data-test="trpg-roll"]']);
    const titleInside = () => page.evaluate(() => {
      const box = document.querySelector(".trpg-roll-stage").getBoundingClientRect(), title = document.querySelector(".trpg-roll-stage > h2").getBoundingClientRect();
      return title.left >= box.left + 8 && title.right <= box.right - 8 && title.top >= box.top + 8;
    });
    assert(await titleInside(), "the check's title sits inside the window, clear of the frame");
    await vis('[data-test="trpg-roll"]').tap();
    const support = vis('[data-test="trpg-show-support"]');
    await support.waitFor({ timeout: 10000 });
    assert.match(await support.innerText(), /成功＋ひと手間 約\d+%.*→.*\d+%/s, "the card shows the odds without and with the aid");
    assert.equal((await page.locator(".trpg-rs-choose-prompt").innerText()).trim(), "スキルを使う？");
    assert.doesNotMatch(await page.locator(".trpg-roll-show").innerText(), /切り札/, "the show says スキル, not 切り札");
    await boxesInside(page, ['[data-test="trpg-show-support"]', '[data-test="trpg-show-nosupport"]'], { tap: 44 });
    await support.tap();
    // 劇場（助力のカットイン → 投げ込み）。振り直せる出目なら、劇場の中で選ぶ札が出る
    const reached = await Promise.race([
      vis('[data-test^="trpg-show-reroll-"]').waitFor({ timeout: 20000 }).then(() => "reroll"),
      vis('[data-test="trpg-settle"]').waitFor({ timeout: 20000 }).then(() => "settle"),
    ]);
    assert.equal(reached, "reroll", "the seeded throw misses, so the reroll is offered in the show");
    assert.equal(await page.evaluate(() => window.__trpg.state && document.querySelectorAll(".trpg-rerolls").length), 0, "the window does not offer the reroll");
    const rerolls = await assertTrpgRerolls(page);
    await boxesInside(page, [...rerolls, "trpg-show-keep"].map(id => `[data-test="${id}"]`), { tap: 44 });
    // 合計は「出目＋出目＋補正」。補正の札に、何が足されたか（能力・助力）と数が出る
    const eq = await page.evaluate(() => {
      const node = document.querySelector('[data-test="trpg-show-equation"]');
      return { dice: [...node.querySelectorAll(".trpg-rs-eq-num")].map(n => Number(n.textContent)), bonus: Number(node.querySelector(".trpg-rs-eq-chip > b")?.textContent),
        parts: node.querySelector(".trpg-rs-eq-chip > small")?.textContent || "", total: Number(node.querySelector("strong").textContent) };
    });
    assert(eq.bonus > 0, `the bonus is part of the equation: ${JSON.stringify(eq)}`);
    assert.equal(eq.dice[0] + eq.dice[1] + eq.bonus, eq.total, "dice + bonus = total");
    assert.match(eq.parts, /助力＋7/, "the bonus says what was added");
    await boxesInside(page, ['[data-test="trpg-show-equation"]']);
    const lower = eq.dice.indexOf(Math.min(...eq.dice));
    await vis(`[data-test="trpg-show-reroll-${lower}"]`).tap();
    await page.locator(`.trpg-roll-show[data-thrown="${lower}"]`).waitFor({ timeout: 5000 });
    await vis('[data-test="trpg-settle"]').waitFor({ timeout: 20000 });
    // 後の窓: 出目・式・ゲージ・内訳は繰り返さない
    for (const hidden of [".trpg-roll-stage .trpg-roll-scene", ".trpg-roll-stage .trpg-roll-gauge", ".trpg-roll-stage .trpg-roll-receipts"]) {
      assert.equal(await page.locator(hidden).first().isVisible(), false, `${hidden} is not repeated after the show`);
    }
    await boxesInside(page, ['[data-test="trpg-roll-total"]', '[data-test="trpg-settle"]']);
    assert.equal(await page.locator(".trpg-rerolls").count(), 0, "no reroll is left in the window");
    assert(await titleInside(), "the title sits inside the window after the show too");
    assert.match(await page.locator(".trpg-roll-stage .trpg-roll-equation").innerText(), /＋ 補正\d+ ＝/, "the total after the show says it adds the bonus");
  }, { ...PHONE, pageEntry: frame("trpg.html?jump=aid"), pageReadySelector: '[data-test="trpg-book-spread"]' });

  // てつこといっしょ: 付き合ってくれる回数を使い切ると、帰りの札（ハート → なかよし）が縦の画面に収まって出る。
  // なかよし 58 から帰ると、肉球3つの節目（60）を越えて経験値のしるしが並ぶ（TKT35・TKT39）。ご機嫌ななめの日でも一日は終わる（TKT36）
  await check("tetsuko-portrait-day-ends-on-the-result-card", async page => {
    const t = name => `[data-test="tetsuko-${name}"]`;
    // 説明が出ている間は一日の進行が止まるため、先に読み飛ばす。
    // 終わりの場面ではスポットライトが動き続けてボタンが安定せず、上に被さる要素もあるため、直接クリックを送る。
    const guide = page.locator('[data-test="activity-tutorial"][data-activity="tetsuko_time_portrait"]');
    await guide.waitFor();
    await guide.locator('[data-test="activity-tutorial-skip"]').evaluate(button => button.click());
    await guide.waitFor({ state: "hidden" });
    await page.locator(`${t("result")}[data-filled="1"]`).waitFor({ timeout: 120000 });
    await boxesInside(page, [t("result"), t("result-paws"), t("result-ember-60")]);
    assert.equal(await page.locator(t("result-ember-60")).innerText(), "経験値");
    const card = await page.locator(t("result")).boundingBox(), shutter = await page.locator(t("photo")).boundingBox();
    assert(shutter.y + shutter.height <= card.y + 1, "the gift card leaves the farewell photo button clear");
    assert(await page.locator(t("pantry-open")).isEnabled(), "food can still be left after the last turn");
    assert(Number(await page.locator(t("result")).getAttribute("data-gain")) >= 2, "going home always adds to the bond");
  }, { ...PHONE, pageEntry: frame("tetsuko.html?shot=end&bond=58&mood=grumpy"), pageReadySelector: '[data-test="tetsuko-time-screen"]' });

  await check("prototype-hosts-the-game-frames", async page => {
    for (const [scene, ready] of [["desert", '[data-test="desert-start"]'], ["camel", '[data-test="activity-tutorial"][data-activity="camel"]'], ["dj", "#title-start"], ["tetsuko", '[data-test="tetsuko-time-screen"]'], ["trpg", '[data-test="trpg-book-spread"]']]) {
      await page.goto(`${baseURL}previews/portrait-stage/index.html?view=play&scene=${scene}&bare`, { waitUntil: "load" });
      const host = page.locator(".phone .gm-frame");
      await host.waitFor();
      await page.frameLocator(".phone .gm-frame").locator(ready).waitFor({ timeout: 30000 });
      const phone = await page.locator(".phone").boundingBox(), box = await host.boundingBox();
      assert(Math.abs(box.width - phone.width) < 2 && Math.abs(box.height - phone.height) < 2, `${scene} fills the phone`);
    }
  }, { ...PHONE, pageEntry: `${baseURL}previews/portrait-stage/index.html?view=play&scene=desert&bare`, pageReadySelector: ".phone .gm-frame" });

  await check("landscape-default-has-no-portrait-mark", async page => {
    await page.locator('[data-test="desert-page-start"]').click();
    assert.equal(await page.locator('[data-test="desert-ride"]').getAttribute("data-layout"), null);
  }, { pageEntry: `${baseURL}desert-ride.html`, pageReadySelector: '[data-test="desert-page-start"]' });
}, { readShopGreeting: false }); // 店の挨拶を読む部品は本編のページ用（縦試作の枠のページには本編の会話が無い）
