// 冒頭の実台本・通常送り・中断・SKIP・画像欠落とプレビューの保存非干渉。
import { savePortrait } from "./portrait.mjs";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { sourceStageSuite, baseURL, assertFits, storageSnapshot as rawStorageSnapshot } from "./support.mjs";
// #1950: 既読SKIP用の既読記録は端末設定として意図して保存される。セーブ・スロット・セッションの不変だけを確かめる。
const SEEN_LINES_KEY = "suien_remake_seen_dialogue_lines";
async function storageSnapshot(page) { const snap = await rawStorageSnapshot(page); delete snap.local[SEEN_LINES_KEY]; return snap; }

const captures = path.resolve(process.env.ARTIFACT_DIR || ".codex/artifacts/remake-browser");
fs.mkdirSync(captures, { recursive: true });

async function setup(page) {
  await page.evaluate(async () => {
    const core = await import("./js/core/state.js");
    const vn = await import("./js/vn/engine.js");
    const ui = await import("./js/core/ui.js");
    const data = await import("./js/core/data.js");
    const opening = await import("./js/scenes/tonari-opening.js");
    core.newGame();
    core.config.textSpeed = 4;
    // 冒頭の立ち絵と背景を現行（非ドット）アートで検証する。ドット差し替えは dot_art.mjs が担当。
    core.config.dotBackgrounds = false;
    core.config.photoBackgrounds = "off";
    // このスイートは未読の場面もSKIPで進める前提。SKIP既定が既読のみ（#4214 U-08）になったため、検査では「全部」に設定する。
    core.config.skipSeenOnly = false;
    core.state.flags._intro_hajime = core.state.flags._intro_sumi = true;
    ui.clearScreen();
    window.O531 = { core, vn, data, opening, cues: [], lines: [], done: false };
    O531.previous = (id, line) => {
      O531.lines.push({ id, text: line.text });
      if (line.shot) O531.cues.push(line.shot);
    };
    vn.hooks.onLine = O531.previous;
    O531.launch = options => {
      O531.controller = new AbortController();
      O531.promise = opening.playTonariOpening({ signal: O531.controller.signal, ...options })
        .then(result => { O531.result = result; O531.done = true; });
    };
  });
}

async function assertClean(page) {
  assert.equal(await page.locator(".tonari-opening").count(), 0);
  assert(await page.evaluate(() => O531.vn.hooks.onLine === O531.previous), "Previous line hook was not restored");
}

await sourceStageSuite("tonari-opening", async check => {

  const portraitEntry = new URL(baseURL);
  portraitEntry.searchParams.set("look", "vertical");
  for (const dotBackgrounds of [true, false]) {
    await check(`portrait-room-framing-${dotBackgrounds ? "dot" : "original"}`, async page => {
      await setup(page);
      await page.evaluate(dot => {
        O531.core.config.dotBackgrounds = dot;
        O531.launch();
      }, dotBackgrounds);
      const opening = page.locator(".vt-opening.tonari-opening");
      const waitLine = text => page.waitForFunction(text =>
        document.querySelector('[data-test="vt-text"]')?.textContent.includes(text), text);
      await waitLine("夕方のtonari。");
      assert.equal(await opening.getAttribute("data-shot"), "room");
      const room = await opening.boundingBox();
      assert.ok(room?.width > 0 && room.height > 0);
      await page.locator("#vn .vn-next.show").waitFor({ state: "attached" });
      // 会話を開く操作がそのまま台詞送りにならないよう、冒頭は320msだけ入力を保護する。
      await page.waitForTimeout(350);
      await page.locator('[data-test="vt-a"]').tap();
      await waitLine("窓から差す光が");
      assert.equal(await opening.getAttribute("data-shot"), "room");
      assert.deepEqual(await opening.boundingBox(), room, "The next line stays on the same room framing");

      await page.evaluate(() => O531.controller.abort());
      await page.waitForFunction(() => O531.done);
      await opening.waitFor({ state: "detached" });
      await assertClean(page);
    }, { pageEntry: portraitEntry.href, viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  }

  for (const [label, options] of [["desktop", {}], ["touch", { viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true }]]) {
    await check(`${label}-hajime-standing-before-intro-only`, async page => {
      await setup(page);
      await page.evaluate(() => {
        O531.core.state.flags._intro_hajime = false;
        const source = O531.data.DB.dialogues.ch1_opening;
        const start = source.lines.findIndex(line => line.shot === "empty");
        const intro = source.lines.findIndex(line => line.type === "intro" && line.char_id === "hajime");
        O531.excerpt = { ...source, lines: source.lines.slice(start, intro + 3), branches: {} };
        O531.launch({ dialogue: O531.excerpt });
      });
      const standing = page.locator('.vn-portraits img[data-speaker="hajime"]');
      await page.waitForFunction(() => document.querySelector(".vn-text")?.textContent.includes("ドアが閉まる"));
      assert.equal(await standing.count(), 0, "The earlier first-person scene stays portrait-free");
      await page.waitForTimeout(350);
      await page.locator(".vn-text").click();
      await page.waitForFunction(() => document.querySelector(".vn-text")?.textContent.includes("また来てくれるといいな"));
      await page.locator(".vn-next.show").waitFor();
      assert.equal(await standing.getAttribute("data-face"), "smile");
      assert(await standing.evaluate(image => image.complete && image.naturalWidth > 0));
      await assertFits(page, ".vn-box, .vn-controls");
      const text = await page.locator(".vn-text").textContent();
      // #4696: 会話の立ち絵の切替は設定画面から外した（DBG に残る）。保存キーを替え、設定で選んだ時と同じ当て直しを呼ぶ
      for (const style of ["new", "classic"]) {
        await page.evaluate(async style => {
          (await import("./js/core/state.js")).config.portraitStyle = style;
          (await import("./js/vn/engine.js")).refreshPortraits();
        }, style);
        await page.waitForFunction(() => {
          const image = document.querySelector('.vn-portraits img[data-speaker="hajime"]');
          return image.complete && image.naturalWidth > 0;
        });
        assert.equal(await standing.getAttribute("src"),
          await page.evaluate(() => O531.data.portraitInfo("hajime", "smile").src));
        assert.equal(await page.locator(".vn-text").textContent(), text, "Art switching does not advance the scene");
      }
      await savePortrait(page, { path: path.join(captures, `${label}-hajime-before-intro.png`) });
      // The long thought has two pages on some layouts. Advance only until the actual cut-in begins.
      for (let n = 0; n < 5 && !await page.locator('.cutin[data-char="hajime"]').count(); n++) {
        const previousText = await page.locator(".vn-text").textContent();
        await page.locator(".vn-text").click();
        await page.waitForFunction(previous => document.querySelector('.cutin[data-char="hajime"]')
          || document.querySelector(".vn-text")?.textContent !== previous, previousText);
        if (await standing.count() && !await page.locator('.cutin[data-char="hajime"]').count()) {
          assert.equal(await standing.getAttribute("data-face"), "normal");
        }
      }
      await page.locator('.cutin[data-char="hajime"]').waitFor();
      assert.equal(await standing.count(), 1, "The standing portrait supplies the cut-in transition");
      await page.waitForFunction(() => !document.querySelector('.cutin[data-char="hajime"]')
        && document.querySelector(".vn-text")?.textContent.includes("カウンターの高さ"));
      assert.equal(await standing.count(), 0, "After the cut-in, return immediately to first-person view");
      // Replaying a saved/seen introduction must still clear the portrait when the intro is skipped.
      await page.evaluate(() => { O531.controller.abort(); });
      await page.waitForFunction(() => O531.done);
      await page.evaluate(() => { O531.done = false; O531.launch({ dialogue: O531.excerpt }); });
      await page.waitForFunction(() => document.querySelector(".vn-text")?.textContent.includes("ドアが閉まる"));
      await page.locator('[data-test="vn-skip"]').click();
      await page.waitForFunction(() => O531.done);
      assert.equal(await standing.count(), 0);
      assert.equal(await page.locator('.cutin[data-char="hajime"]').count(), 0);
      await assertClean(page);
      // Ordinary lines in another scene must not inherit the one-off exception.
      await page.evaluate(() => {
        // SKIPは場面をまたいで保持される（#3558 項目7・2026-11-25）ため、手動で送る場面は開始前に明示的に止める。
        const skipBtn = document.querySelector('[data-test="vn-skip"]');
        if (skipBtn?.getAttribute("aria-pressed") === "true") skipBtn.click();
        O531.follow = O531.vn.play({ dialogue_id: "__after_hajime_intro", lines: [
          { speaker: "hajime", face: "normal", text: "いつもの一人称視点。" },
        ] });
      });
      await page.waitForFunction(() => document.querySelector(".vn-text")?.textContent === "いつもの一人称視点。");
      assert.equal(await standing.count(), 0);
      await page.waitForTimeout(350);
      await page.locator(".vn-text").click();
      await page.evaluate(() => O531.follow);
    }, options);
  }


  for (const [label, options] of [["desktop", {}], ["touch", { viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true }]]) {
    await check(`${label}-normal-cuts`, async page => {
      await setup(page);
      await page.evaluate(() => O531.launch());
      await page.locator('.tonari-opening[data-shot="room"]').waitFor();
      const saved = new Set();
      for (let n = 0; n < 45; n++) {
        const cue = await page.locator(".tonari-opening").getAttribute("data-shot");
        const before = await page.evaluate(() => ({ count: O531.lines.length, text: document.querySelector(".vn-text").textContent }));
        if (!saved.has(cue)) {
          await page.waitForTimeout(720);
          await assertFits(page, ".vn-box, .vn-controls");
          assert.equal(await page.locator(".tonari-opening").evaluate(node => node.parentElement.id), "bg");
          // #3812: 店内の絵は寄ったり引き戻したりしない（退店後の席 empty も店内の引きのまま）。
          assert.equal(await page.locator(".tonari-opening .to-room").evaluate(node => getComputedStyle(node).transform), "none",
            `The room must not zoom on the ${cue} cut`);
          if (["bowl", "hose", "empty", "lamps"].includes(cue)) {
            await savePortrait(page, { path: path.join(captures, `${label}-${cue}.png`) });
          }
          if (cue === "bowl") {
            // LOGは冒頭のカットや本文を進めず、閉じた後に同じ場面へ戻る。
            await page.locator('[data-test="vn-log"]').click();
            await page.locator(".vn-log.show").waitFor();
            assert.ok((await page.locator(".vn-log .log-row").count()) > 0);
            await assertFits(page, ".log-head button");
            // LOGを開くと「閉じる」にフォーカスが移るので、Enterはそのボタンを押してLOGを閉じる（本文は進めない）。
            assert.equal(await page.evaluate(() => document.activeElement?.textContent), "閉じる");
            await page.keyboard.press("Enter");
            await page.locator(".vn-log.show").waitFor({ state: "hidden" });
            assert.equal(await page.locator(".tonari-opening").getAttribute("data-shot"), cue);
            assert.equal(await page.evaluate(() => O531.lines.length), before.count);
            // 閉じた後はフォーカスがLOGボタンへ戻る。次のEnterで再びLOGを開かないよう外す。
            assert.equal(await page.evaluate(() => document.activeElement?.dataset?.test), "vn-log");
            await page.evaluate(() => document.activeElement?.blur());
          }
          saved.add(cue);
        }
        if (await page.evaluate(() => O531.cues.length === 10)) break; // スミさんで店内の引きへ戻る
        await page.waitForTimeout(65);
        if (label === "touch") await page.locator(".vn-box").tap();
        else await page.keyboard.press("Enter");
        // 長い既存の内心は同じ台詞の2ページ目に進む。onLineはページ送りでは再発火しない。
        await page.waitForFunction(before => O531.lines.length > before.count || document.querySelector(".vn-text").textContent !== before.text, before);
      }
      assert.deepEqual(await page.evaluate(() => O531.cues), ["room", "lamps", "room", "room", "bowl", "customer", "hose", "depart", "empty", "room"]);
      await page.waitForFunction(() => document.querySelector(".vn-next.show") && document.querySelector(".vn-text")?.textContent.includes("おう、はじめ"));
      await page.evaluate(() => { O531.vn.vnTest.turbo = true; });
      await page.keyboard.press("Enter");
      await page.waitForFunction(() => O531.done, null, { timeout: 55000 });
      await assertClean(page);
      // 次の会話にも前のフックが届く。手元の絵は出ない。
      await page.evaluate(() => O531.vn.play({ dialogue_id: "__after_opening", lines: [{ speaker: "", text: "次の場面。" }] }));
      assert(await page.evaluate(() => O531.lines.at(-1).id === "__after_opening"));
      await assertClean(page);
    }, options);
  }

  await check("skip-reduced-motion-and-abort", async page => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await setup(page);
    await page.evaluate(() => O531.launch());
    await page.locator('.tonari-opening[data-shot="room"]').waitFor();
    assert(await page.locator(".tonari-opening *").evaluateAll(nodes => nodes.every(node => {
      const style = getComputedStyle(node);
      return style.animationName === "none" && style.transitionDuration === "0s";
    })));
    await page.locator('[data-test="vn-skip"]').click();
    await page.locator(".vn-choices.show").waitFor({ timeout: 55000 });
    assert(await page.evaluate(() => ["bowl", "hose", "empty"].every(cue => O531.cues.includes(cue))));
    await page.evaluate(() => O531.controller.abort());
    await page.waitForFunction(() => O531.done);
    assert(await page.evaluate(() => O531.result.cancelled));
    await assertClean(page);
  });

  await check("missing-insert-keeps-dialogue-playable", async page => {
    await setup(page);
    await page.route("**/bg_tonari_customer_hands.webp", route => route.fulfill({ status: 200, contentType: "image/png", body: "invalid image" }));
    await page.evaluate(() => {
      const source = O531.data.DB.dialogues.ch1_opening;
      O531.launch({ dialogue: { ...source, lines: source.lines.filter(line => line.shot === "hose"), branches: {} } });
    });
    await page.locator("#vn.active").waitFor();
    assert.equal(await page.locator(".tonari-opening").getAttribute("data-shot"), "room");
    assert.equal(await page.locator(".to-customer").count(), 0);
    await page.waitForTimeout(350);
    await page.keyboard.press("Enter");
    await page.waitForFunction(() => O531.done);
    await assertClean(page);
  });

  await check("portrait-hajime-self-introduction-and-room", async page => {
    await setup(page);
    const coalRequests = [];
    page.on("request", request => {
      if (request.url().includes("bg_tonari_opening_coal.")) coalRequests.push(request.url());
    });
    await page.evaluate(() => {
      const source = O531.data.DB.dialogues.ch1_opening;
      const start = source.lines.findIndex(line => line.text?.includes("バイト歴3ヶ月"));
      const end = source.lines.findIndex(line => line.shot === "bowl");
      O531.launch({ dialogue: { ...source, lines: source.lines.slice(start, end + 1), branches: {} } });
    });
    const opening = page.locator(".vt-opening.tonari-opening");
    const text = page.locator('[data-test="vt-text"]');
    const next = page.locator("#vn .vn-next.show");
    const advance = async () => {
      await next.waitFor({ state: "attached" });
      const before = await text.textContent();
      await page.locator('[data-test="vt-a"]').tap();
      await page.waitForFunction(previous => document.querySelector('[data-test="vt-text"]')?.textContent !== previous, before);
    };
    const assertFace = async face => {
      const actor = page.locator(`.vt-actor[data-id="hajime"][data-face="${face}"]:not(.leave)`);
      await actor.waitFor();
      assert(await actor.evaluate(async img => { await img.decode(); return img.naturalWidth > 0; }));
    };

    await next.waitFor({ state: "attached" });
    assert.match(await text.textContent(), /バイト歴3ヶ月/);
    await assertFace("normal");
    // 入力を開いた時の保護時間を過ぎてから、自己紹介の2行を読む。
    await page.waitForTimeout(350);
    while (!(await text.textContent()).includes("悪くないんじゃないかな")) await advance();
    await assertFace("smile");
    while (!(await text.textContent()).includes("トングで炭をつかむ")) await advance();
    await page.locator('.vt-actor[data-id="hajime"]').waitFor({ state: "detached" });
    assert.equal(await opening.getAttribute("data-shot"), "room");
    assert.equal(await page.locator(".to-coal").count(), 0);
    assert.deepEqual(coalRequests, []);

    await page.evaluate(() => O531.controller.abort());
    await page.waitForFunction(() => O531.done);
    await opening.waitFor({ state: "detached" });
    await assertClean(page);
  }, { pageEntry: portraitEntry.href, viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });

  await check("preview-start-stop-replay-preserves-storage", async page => {
    await page.evaluate(() => {
      localStorage.setItem("suien_remake_save", JSON.stringify({ sentinel: "keep existing game" }));
      localStorage.setItem("suien_remake_slot1", JSON.stringify({ sentinel: "keep manual save" }));
      sessionStorage.setItem("opening-preview-sentinel", "keep");
    });
    const before = await storageSnapshot(page);
    await page.goto(new URL("opening-preview.html", page.url()).href);
    await page.waitForFunction(() => !document.getElementById("opening-play").disabled);
    assert.equal(await page.locator('#opening-from option[value="coal"]').count(), 0);
    for (const shot of ["hose", "bowl"]) {
      await page.selectOption("#opening-from", shot);
      await page.click("#opening-play");
      await page.locator(`.tonari-opening[data-shot="${shot}"]`).waitFor();
      if (shot === "bowl") {
        await page.locator('[data-test="vn-auto"]').click();
        await page.locator('.tonari-opening[data-shot="customer"]').waitFor({ timeout: 15000 });
      }
      await page.click("#opening-stop");
      await page.waitForFunction(() => !document.getElementById("opening-play").disabled);
      assert.equal(await page.locator(".tonari-opening").count(), 0);
    }
    assert.deepEqual(await storageSnapshot(page), before);
  });
});
