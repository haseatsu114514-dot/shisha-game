// #4884: 縦画面の実ボタンで、炭交換→0口で戻す／針で吸う、保存再開、全章の大会を確認。
import { savePortrait } from "./portrait.mjs";
import assert from "node:assert/strict";
import { suite, baseURL } from "./support.mjs";
const t = id => `[data-test="${id}"]`;
const portrait = { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true };

async function init(page) {
  await page.evaluate(async () => {
    localStorage.removeItem("suien_step_intro");
    const core = await import("./js/core/state.js"); core.newGame();
    (await import("./js/core/ui.js")).clearScreen();
    core.config.bgmVolume = core.config.seVolume = 0;
    const session = await import("./js/craft/session.js"), vn = await import("./js/vn/engine.js");
    const first = await import("./js/chapters/first-brew.js"), pull = await import("./js/craft/pull.js");
    (await import("./js/chapters/ch1.js")).setupHooks();
    vn.vnTest.turbo = true;
    session.craftTest.auto = null;
    window.T = { core, session, vn, first, pull };
    // 一言の行（顔・名前・言葉）が替わるたびに残す。声がけは数秒で問いに替わるので、後から順番を確かめる
    window.said = [];
    new MutationObserver(records => records.forEach(({ target }) => {
      if (target.matches(".vtc-coach")) said.push([target.getAttribute("aria-label"), target.querySelector("img").src]);
    })).observe(document.documentElement, { subtree: true, attributes: true, attributeFilter: ["aria-label"] });
    window.make = mode => {
      const cs = session.newSession(mode);
      Object.assign(cs, { mix: { lemon: 9, mint: 3 }, pack: "normal", water: .5,
        holes: { total: 24, minimumComplete: true }, heat: { picks: ["just", "just", "just"] },
        pull: { temp: .58, inZone: true, score: 90 }, pullDone: true });
      return cs;
    };
  });
}
async function closeLesson(page) {
  // 最初の提供場面（CG・感想・接客選択）と調整の導入会話を読み終えてから、説明が開く。
  await page.locator(t("vt-craft-tut")).waitFor({ timeout: 45000 });
  const [now, count] = await page.evaluate(() => ["index", "count"].map(key => Number(document.querySelector('[data-test="vt-craft-tut"]').dataset[key])));
  const said = [await page.locator(t("vt-craft-tut-say")).innerText()];
  for (let i = now; i < count; i++) {
    await page.locator(t("vt-craft-tut")).tap({ position: { x: 24, y: 24 } });
    await page.waitForFunction(n => document.querySelector('[data-test="vt-craft-tut"]').dataset.index === String(n), i + 1);
    said.push(await page.locator(t("vt-craft-tut-say")).innerText());
  }
  await page.locator(t("vt-craft-tut-go")).tap();
  return said.join("\n");
}
async function exchange(page, count) {
  const gauge = page.locator(t("vt-craft-thermo"));
  const source = page.locator("#stage .care-coals, #stage .pull-play, #stage .pull-care");
  assert.equal(await source.count(), 0);
  const current = await gauge.getAttribute("data-temp");
  const places = () => page.locator(".vtc-care-life, .vtc-coach, .vtc-care-rig, .vtc-care-carrier, .vtc-care-ok:visible").evaluateAll(nodes => nodes.map(node => Math.round(node.getBoundingClientRect().top)));
  const before = await places();
  assert.ok(Number(current) > 0, "縦の温度計は現在の温度を示す");
  // 交換する前から、1〜4個それぞれの行き先が温度計の横に見える。
  const marks = await page.locator(".vtc-th-marks i:visible").evaluateAll(nodes => nodes.map(node => [node.textContent, parseFloat(node.style.bottom)]));
  assert.deepEqual(marks.map(([text]) => text), ["1", "2", "3", "4"]);
  assert(marks.every(([, height], i) => !i || height > marks[i - 1][1]), JSON.stringify(marks));
  // 炭入れの炭を押すと1個ずつ台へ運ばれ、台の炭を押すと炭入れへ戻る。決めるまで温度は変わらない。
  const placed = page.locator('.vtc-care-slot[data-state="fresh"]:not([data-moving])');
  for (let i = 0; i < 4; i++) await page.locator(t(`vt-care-fresh-${i}`)).tap();
  await page.waitForFunction(() => document.querySelectorAll('.vtc-care-slot[data-state="fresh"]:not([data-moving])').length === 4);
  assert.equal(await page.locator('[data-test^="vt-care-fresh-"]:enabled').count(), 0);
  for (let i = 3; i >= count; i--) await page.locator(t(`vt-care-slot-${i}`)).tap();
  await page.waitForFunction(n => !document.querySelector(".vtc-care-flying") && document.querySelectorAll('.vtc-care-slot[data-state="fresh"]').length === n, count);
  assert.equal(await placed.count(), count);
  assert.equal(await page.locator('[data-test^="vt-care-fresh-"]:enabled').count(), 4 - count);
  assert.equal(await gauge.getAttribute("data-temp"), current);
  assert.deepEqual(await places(), before, "炭を行き来させても、台・炭入れ・文字は動かない");
  // 行き先（金の針・矢印・「替えたらここ」・VCA11）は替える時だけ。0個（今のまま）は出さず、温度は今のまま
  const projected = count ? await page.locator(".vtc-th-projected:visible").evaluate(n => parseFloat(n.style.bottom) / 100) : Number(current);
  if (count) assert.match(await page.locator(".vtc-th-projected:visible").innerText(), /替えたらここ\s*\S+/);
  else assert.equal(await page.locator(".vtc-th-projected:visible, .vtc-th-ghost:visible").count(), 0, "0個では行き先を出さない");
  const plan = count ? `${count}個替えて温める` : "交換せずに進む";
  assert.equal((await page.locator(".vtc-care-info b").innerText()).trim(), plan);
  assert.equal(await page.locator(t("vt-care-confirm")).getAttribute("aria-label"), plan);
  await page.locator(t("vt-care-confirm")).tap();
  await page.locator(t("vt-care-return")).waitFor();
  assert.equal(await source.count(), 0);
  // 縦の外枠は本編の #stage の外にある。実際の画面内で文字・ボタンの収まりと到達性を測る。
  const boxes = await page.locator(`${t("vt-care-return")}, ${t("vt-care-pull")}, .vtc-say, .vtc-care-life`).evaluateAll(nodes => nodes.map(node => {
    const b = node.getBoundingClientRect(), hit = document.elementFromPoint((b.left + b.right) / 2, (b.top + b.bottom) / 2);
    return { fits: b.width > 0 && b.height > 0 && b.left >= 0 && b.top >= 0 && b.right <= innerWidth + 1 && b.bottom <= innerHeight + 1
      && node.scrollWidth <= node.clientWidth + 1 && node.scrollHeight <= node.clientHeight + 1,
      reachable: !node.matches("button") || node === hit || node.contains(hit) };
  }));
  assert.equal(boxes.length, 4);
  assert(boxes.every(box => box.fits && box.reachable), JSON.stringify(boxes));
  const temp = await gauge.getAttribute("data-temp");
  assert(Math.abs(Number(temp) - projected) <= .0026, "交換後の温度は温度計の予想線（0.5%刻み）に一致する");
  await page.waitForTimeout(800);
  assert.equal(await gauge.getAttribute("data-temp"), temp);
}
/** 結果を出しても道具が見え、結果の文字と「次へ」が道具に掛からず、台詞が混ざらない。 */
async function resultKeepsTools(page, tools) {
  await page.waitForTimeout(350);
  const seen = await page.evaluate(selector => {
    // 調整の台の枠は皿の余白まで含む。ハガルとHMDが写る範囲（枠の横31〜69%・縦23〜78%）で測る
    const box = node => { const b = node.getBoundingClientRect(); return !node.matches(".vtc-care-rig") ? b
      : new DOMRect(b.left + b.width * .31, b.top + b.height * .23, b.width * .38, b.height * .55); };
    const parts = [...document.querySelectorAll(".vtc-result-title, .vtc-result-lines p, .vtc-result-next")].map(node => ({ text: node.textContent, ...box(node).toJSON() }));
    const kept = [...document.querySelectorAll(selector)].filter(node => node.checkVisibility({ visibilityProperty: true, opacityProperty: true }));
    return { kept: kept.length, parts,
      covered: kept.flatMap(node => parts.filter(part => { const b = box(node); return part.top < b.bottom - 8 && part.bottom > b.top && part.left < b.right && part.right > b.left; }).map(part => part.text)),
      outside: parts.filter(part => part.left < 0 || part.right > innerWidth + 1 || part.bottom > innerHeight + 1).map(part => part.text) };
  }, tools);
  assert.equal(seen.kept, tools.split(",").length, "the tools stay on screen with the result");
  assert.deepEqual(seen.covered, []);
  assert.deepEqual(seen.outside, []);
  assert.doesNotMatch(seen.parts.map(part => part.text).join(""), /「/);
}
await suite("first-brew-care", async check => {
  for (const draw of [false, true]) await check(draw ? "first-customer-draw" : "first-customer-no-draw", async page => {
    await init(page);
    await page.evaluate(() => {
      const cs = make("tutorial"); cs.onboarding = true;
      const progress = T.core.state.flags._ch1_opening = {};
      T.first.rememberFirstBrew(progress, cs);
      T.core.save(); T.core.load(); // 完成した一台から再開しても調整に入れる。
      window.progress = T.core.state.flags._ch1_opening;
      window.trace = []; T.vn.hooks.onLine = (id, line) => trace.push({ id, text: line.text });
      window.serving = T.first.serveFirstBrew(window.progress);
    });
    // スミさんの説明は、吸いは任意だと伝える（既定の「最低1回吸って」を出さない）。
    const lesson = await closeLesson(page);
    assert.match(lesson, /替えたら戻していい/); assert.doesNotMatch(lesson, /最低1回/);
    // スミさんの指南（#4884）が先に出て、同じ行が問いに替わる。問いは1回だけ。
    await page.waitForFunction(() => said.some(([label]) => label.includes("　")));
    const [say, face] = await page.evaluate(() => said.find(([label]) => label.includes("　")));
    assert.equal(say, "スミさんの一言　温度を見て、炭を足せ。");
    assert.match(face, /face_sumi/);
    await page.waitForFunction(() => document.querySelector(".vtc-say").textContent.trim() === "炭を何個替える？");
    if (process.env.ARTIFACT_DIR) await savePortrait(page, { path: `${process.env.ARTIFACT_DIR}/first-care-coals-${draw}.png` });
    await exchange(page, 1);
    if (process.env.ARTIFACT_DIR) await savePortrait(page, { path: `${process.env.ARTIFACT_DIR}/first-care-choice-${draw}.png` });
    if (draw) {
      await page.locator(t("vt-care-pull")).tap();
      await page.locator(`${t("vt-pull-stop")}:not([disabled])`).tap();
      await page.locator(`${t("vt-pull-serve")}:not([disabled])`).tap();
    } else await page.locator(t("vt-care-return")).tap();
    await page.locator(t("vt-craft-result-next")).waitFor();
    if (draw) await resultKeepsTools(page, ".vtc-pull-dial, .vtc-thermo");
    if (process.env.ARTIFACT_DIR) await savePortrait(page, { path: `${process.env.ARTIFACT_DIR}/first-care-result-${draw}.png` });
    await page.locator(t("vt-craft-result-next")).tap();
    assert.equal(await page.evaluate(() => serving), true);
    const result = await page.evaluate(async () => {
      const before = JSON.stringify(progress.firstBrew.adjustment), count = trace.length;
      T.core.load(); window.progress = T.core.state.flags._ch1_opening;
      const ok = await T.first.serveFirstBrew(progress);
      return { ok, before, after: JSON.stringify(progress.firstBrew.adjustment), count, next: trace.length,
        brew: progress.firstBrew, trace };
    });
    assert(result.ok); assert.equal(result.before, result.after); assert.equal(result.count, result.next);
    assert.equal(result.brew.adjustment.pulls, draw ? 1 : 0);
    assert.equal(result.brew.adjustment.coalsDetail.count, 1);
    assert.equal(result.brew.careSession, undefined);
    assert(result.trace.some(l => l.id === "remake_first_brew_care_intro"));
    assert(result.trace.some(l => l.id === "remake_first_brew_care_result"));
    assert.doesNotMatch(result.trace.map(l => l.text).join("\n"), /みんと|栞/);
  }, portrait);

  // キーボードだけで続けて運び、台の炭から戻せる。動きを減らす設定では飛ぶ絵を出さず、その場で替わる。
  await check("care-swap-by-keyboard", async page => {
    await init(page);
    await page.evaluate(async () => {
      window.cs = make("rehearsal");
      cs.steam = { temp: .54, score: 100 };
      await T.session.openBench(cs, {}).ready;
      window.running = T.pull.runCare(cs, { round: 1 });
    });
    const state = () => page.evaluate(() => ({ flying: document.querySelectorAll(".vtc-care-flying").length,
      slots: [...document.querySelectorAll(".vtc-care-slot:not([hidden])")].map(node => node.dataset.state),
      left: [...document.querySelectorAll('[data-test^="vt-care-fresh-"]')].filter(node => !node.disabled).length,
      focus: document.activeElement?.dataset.test || "" }));
    await page.locator(t("vt-care-fresh-0")).focus();
    await page.keyboard.press("Enter");
    assert.deepEqual(await state(), { flying: 0, slots: ["fresh", "old", "old"], left: 3, focus: "vt-care-fresh-1" });
    await page.keyboard.press("Space");
    assert.deepEqual(await state(), { flying: 0, slots: ["fresh", "fresh", "old"], left: 2, focus: "vt-care-fresh-2" });
    // 台のまだ替えていない炭を選んでも替わり、替えた炭は戻せる。
    await page.locator(t("vt-care-slot-2")).focus();
    await page.keyboard.press("Enter");
    assert.deepEqual((await state()).slots, ["fresh", "fresh", "fresh"]);
    await page.keyboard.press("Enter");
    assert.deepEqual((await state()).slots, ["fresh", "fresh", "old"]);
    assert.equal(await page.evaluate(() => cs.careCoalsUsed || 0), 0, "決めるまで炭は減らない");
    await page.locator(t("vt-care-confirm")).focus();
    await page.keyboard.press("Enter");
    await page.locator(t("vt-care-return")).waitFor();
    await page.locator(t("vt-care-return")).tap();
    await page.locator(t("vt-craft-result-next")).tap();
    assert.deepEqual(await page.evaluate(async () => { await running; return cs.careHistory.map(care => care.coalsDetail.count); }), [2]);
  }, { ...portrait, viewport: { width: 320, height: 568 }, reducedMotion: "reduce" });

  // 吸い出しは4口目から葉の印が付く。調整は一口目から付き、3口目からは倍の印（−2）になる。
  for (const care of [false, true]) await check(care ? "care-leaf-risk" : "pull-leaf-risk", async page => {
    await init(page);
    await page.evaluate(async care => {
      const cs = make("rehearsal");
      cs.steam = { temp: .54, score: 100 };
      cs.pullDone = care;
      await T.session.openBench(cs, {}).ready;
      window.running = care ? T.pull.runCare(cs, { round: 1 }) : T.pull.runPull(cs);
    }, care);
    if (care) {
      await page.locator(t("vt-care-fresh-0")).waitFor();
      await exchange(page, 1);
      await page.locator(t("vt-care-pull")).tap();
    }
    const stop = page.locator(t("vt-pull-stop") + ":enabled");
    const serve = page.locator(t("vt-pull-serve"));
    const safe = care ? 2 : 3;
    for (let i = 0; i < safe; i++) {
      await stop.waitFor();
      assert.equal(await page.locator(".vtc-pull-actions .leaf-risk").count(), care ? 1 : 0);
      assert.equal(await page.locator(".vtc-pull-actions .double").count(), 0);
      if (care) assert.match(await stop.getAttribute("aria-label"), /次の一口で葉が減ります/);
      await page.waitForFunction(() => {
        const pos = Number(document.querySelector(".vtc-pull-pointer").dataset.pos);
        if (!(pos >= 45 && pos <= 55)) return false;
        document.querySelector('[data-test="vt-pull-stop"]').click();
        return true;
      });
      await page.locator(t("vt-pull-stop") + ":disabled").waitFor();
    }
    await stop.waitFor();
    assert.match(await stop.getAttribute("aria-label"), /次の一口で葉が傷みます/);
    assert(await stop.evaluate(node => node.classList.contains("leaf-risk")));
    assert.equal(await stop.evaluate(node => node.classList.contains("double")), care);
    assert(!await serve.evaluate(node => node.classList.contains("leaf-risk")));
    if (process.env.ARTIFACT_DIR) await savePortrait(page, { path: `${process.env.ARTIFACT_DIR}/${care ? "care" : "pull"}-leaf-risk.png` });
    await serve.tap();
    await page.locator(t("vt-craft-result-next")).tap();
  }, portrait);

  // 第5章だけ従来の12g・調整2回で、経過分の記録はない。
  const tournaments = [
    [1, 10, [15]], [2, 15, [15, 30]], [3, 20, [15, 30, 45]], [4, 20, [20, 40, 60]],
    [5, 12, [undefined, undefined]],
  ];
  for (const [chapter, grams, minutes] of tournaments) await check(`chapter-${chapter}-care`, async page => {
    await init(page);
    const rounds = await page.evaluate(async ({ chapter, grams }) => {
      const { careRounds } = await import("./js/craft/tournament-format.js");
      T.core.state.chapter = chapter;
      if (chapter === 1) {
        const { claimSkin, equipSkin } = await import("./js/core/tool-skins.js");
        claimSkin(T.core.state, "lilac");
        claimSkin(T.core.state, "peach");
        equipSkin(T.core.state, "hose", "lilac");
        equipSkin(T.core.state, "tongs", "peach");
      }
      window.cs = make("tournament");
      cs.mix = { lemon: grams - 3, mint: 3 };
      T.session.openBench(cs, { steps: [["care1", "調整 1回目"], ["care2", "調整 2回目"]] });
      const rounds = careRounds(cs);
      window.running = (async () => { for (let round = 1; round <= rounds; round++) await T.pull.runCare(cs, { round }); })();
      return rounds;
    }, { chapter, grams });
    assert.equal(rounds, minutes.length);
    for (let round = 1; round <= rounds; round++) {
      const count = round === 1 ? 1 : 0;
      // 交換の前に、審査員（第5章はお客さん）から声がかかる。炭入れは前の回の結果にも残るので、決定ボタンで待つ。
      await page.locator(t("vt-care-confirm")).waitFor();
      await page.waitForFunction(n => said.filter(([label]) => label.includes("　")).length === n, round);
      const [say, face] = await page.evaluate(() => said.findLast(([label]) => label.includes("　")));
      assert.equal(say, (chapter === 5 ? "お客さん" : "審査員") + "の一言　" + (chapter !== 5 && round === rounds ? "まだ香りが残っています。"
        : round === 1 ? "少し煙が軽くなりました。" : "また煙が軽くなりました。"));
      assert.match(face, chapter === 5 ? /^data:image\/svg/ : /face_(?!sumi)/);
      if (process.env.ARTIFACT_DIR && chapter === 1) await savePortrait(page, { path: `${process.env.ARTIFACT_DIR}/tournament-care${round}-coals.png` });
      await exchange(page, count);
      if (process.env.ARTIFACT_DIR && chapter === 1) await savePortrait(page, { path: `${process.env.ARTIFACT_DIR}/tournament-care${round}-choice.png` });
      await page.locator(t("vt-care-return")).tap();
      await page.locator(t("vt-craft-result-next")).waitFor();
      // 吸わずに戻した結果は、炭を替えた台を見せたまま出す。吸い出しの盤へ差し替えず、台詞も入れない。
      assert.equal(await page.locator(".vtc-care-rig:visible, .vtc-care-carrier:visible").count(), 2);
      assert.equal(await page.locator(".vtc-pull-art").count(), 0);
      await resultKeepsTools(page, ".vtc-care-rig, .vtc-care-carrier, .vtc-thermo");
      if (process.env.ARTIFACT_DIR && chapter === 1) await savePortrait(page, { path: `${process.env.ARTIFACT_DIR}/tournament-care${round}-result.png` });
      await page.locator(t("vt-craft-result-next")).tap();
    }
    const result = await page.evaluate(async () => { await running; return { history: cs.careHistory, used: cs.careCoalsUsed }; });
    assert.deepEqual(result.history.map(c => c.elapsedMinutes), minutes);
    assert.deepEqual(result.history.map(c => c.pulls), minutes.map(() => 0));
    assert.deepEqual(result.history.map(c => c.coalsDetail.count), minutes.map((_, i) => i === 0 ? 1 : 0));
    assert.equal(result.used, 1);
    assert(result.history.every(c => Number.isFinite(c.score) && !c.failed));
  }, portrait);
}, { entry: `${baseURL}${baseURL.includes("?") ? "&" : "?"}look=vertical&verticalOnly=1`, readySelector: t("vt-title-new") });
