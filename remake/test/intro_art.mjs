// 採用した登場イラスト・前夜の未知あげは・新人物PNG・昼夜マップの本編接続。
// 8123でpreviewを起動後: CHROME_EXECUTABLE_PATH=/usr/bin/chromium node remake/test/intro_art.mjs
import { savePortrait } from "./browser/portrait.mjs";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { mkdir, readFile } from "node:fs/promises";
const { chromium } = createRequire(import.meta.url)("playwright");
const shots = process.env.SHOTS;
if (shots) await mkdir(shots, { recursive: true });
const browser = await chromium.launch({ headless: true,
  ...(process.env.CHROME_EXECUTABLE_PATH ? { executablePath: process.env.CHROME_EXECUTABLE_PATH } : {}),
});
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const errors = [];
  const wideMaps = [];
  page.on("request", request => {
    if (/\/bg_osu_map_(day|night)\.(webp|png)$/.test(new URL(request.url()).pathname)) wideMaps.push(request.url());
  });
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(process.env.BASE_URL || "http://127.0.0.1:8123/remake/");
  await page.waitForSelector('[data-test="title-new"]');
  const faces = await page.evaluate(async () => {
    const core = await import("./js/core/state.js"), { DB } = await import("./js/core/data.js");
    const intro = await import("./js/vn/intro.js"), vn = await import("./js/vn/engine.js");
    const map = await import("./js/daily/map.js"), worker = await import("./js/craft/worker.js");
    core.newGame();
    core.config.skipSeenOnly = false;
    // 会話を直接起動する試験なので、背後のタイトルを片付ける。
    // 単独カットインのEnterが「はじめから」を動かすと、表情検査が冒頭会話で上書きされる。
    document.querySelector("#screen").replaceChildren();
    // この試験は旧絵柄（立ち絵）の表情別の配置を見る。新しいグラフィック絵柄は intro_cutin.mjs で検査する
    core.config.introArtStyle = "classic";
    window.T = { core, DB, intro, vn, map, worker, seen: [] };
    new MutationObserver((rs) => rs.forEach((r) => r.addedNodes.forEach((n) => {
      if (n.classList?.contains("cutin")) T.seen.push(`${n.dataset.char}:${n.dataset.variant || ""}`);
    }))).observe(document.querySelector("#fx"), { childList: true });
    assertArt();
    function assertArt() {
      const missing = ["hajime", "sumi", "tsumugi", "oneesan", "naru", "adam", "minto", "rio", "samechan", "sensu", "uezono", "dr_charcoal", "pakki", "ageha", "hiyori", "kumicho", "kuraudo"].filter(id => !DB.manifest.introArt[id]);
      if (missing.length) throw new Error(`採用済みの登場背景がない: ${missing.join(", ")}`);
    }
    return Object.fromEntries(["hajime", "adam", "naru", "dr_charcoal", "samechan"].map((id) => [id, DB.manifest.portraits[id].faces]));
  });

  // 大会前夜の実台本で、SKIP を止めて正体を伏せた初登場を通常どおり見せる。
  await page.evaluate(() => {
    const watch = new MutationObserver(() => {
      const host = document.querySelector('.cutin.in[data-char="ageha"][data-variant="unknown"]');
      if (!host) return;
      watch.disconnect();
      T.unknown = {
        name: host.querySelector(".ci-name").textContent,
        title: host.querySelector(".ci-title").textContent,
        line: host.querySelector(".ci-line").textContent,
        face: host.querySelector(".ci-portrait").src,
        text: host.textContent,
        met: !!T.core.state.met.ageha,
        initialSeen: !!T.core.state.flags._intro_ageha_unknown,
        namedSeen: !!T.core.state.flags._intro_ageha,
        backgroundLoaded: host.querySelector(".ci-art-background").naturalWidth > 0,
        skipping: document.body.classList.contains("vn-skip"),
        pointerEvents: getComputedStyle(host).pointerEvents,
      };
    });
    watch.observe(document.querySelector("#fx"), { childList: true, subtree: true, attributes: true, attributeFilter: ["class"] });
    T.talk = T.vn.play("ch1_ageha_encounter");
  });
  await page.waitForSelector("#vn.active");
  await page.keyboard.down("Control");
  await page.waitForFunction(() => T.unknown);
  const unknown = await page.evaluate(() => T.unknown);
  assert.equal(unknown.name, "？？？");
  assert.equal(unknown.title, "通りすがりのギャル");
  assert.equal(unknown.line.replace(/\s/g, ""), "「大丈夫？ケガしてない？」");
  assert(unknown.face.split("?")[0].endsWith("chr_ageha_smile.webp"));
  assert(!unknown.text.includes("バイブス"));
  assert(!unknown.met && unknown.initialSeen && !unknown.namedSeen && unknown.backgroundLoaded);
  assert.equal(unknown.skipping, false, "未知のあげはの初登場で SKIP が止まる");
  assert.equal(unknown.pointerEvents, "auto", "通常のカットインが背後への入力を遮る");
  if (shots) await savePortrait(page, { path: `${shots}/ageha_unknown_in_story.png` });
  await page.locator('.cutin[data-char="ageha"][data-variant="unknown"]').waitFor({ state: "detached" });
  assert.equal(await page.locator('[data-test="vn-skip"]').getAttribute("aria-pressed"), "false",
    "カットインが自動で閉じた後も、Control を押し直すまで SKIP は再開しない");
  await page.keyboard.up("Control");
  await page.keyboard.down("Control");
  await page.evaluate(() => T.talk);
  await page.keyboard.up("Control");
  assert.deepEqual(await page.evaluate(() => T.seen), ["ageha:unknown"]);

  // セーブ・ロード後にも未知版の既読だけを維持。再生済みの場面で再表示しない。
  await page.evaluate(() => { T.core.save(); T.core.load(); T.seen.length = 0; T.talk = T.vn.play("ch1_ageha_encounter"); });
  await page.waitForSelector("#vn.active");
  await page.keyboard.down("Control");
  await page.evaluate(() => T.talk);
  await page.keyboard.up("Control");
  assert.deepEqual(await page.evaluate(() => T.seen), []);
  assert.equal(await page.evaluate(() => !!T.core.state.flags._intro_ageha), false);

  // 第2章用は同じレンダラーへ接続済み。目を開いたnormalと指定の一言を別既読で出す。
  await page.evaluate(() => {
    T.core.markMet("ageha");
    if (!T.intro.needsIntro("ageha")) throw new Error("未知版の既読で名乗り版まで消えた");
    T.core.newGame().met.ageha = true;
    T.done = T.intro.playIntro("ageha");
  });
  await page.waitForSelector('.cutin.in[data-char="ageha"][data-variant=""]');
  await page.waitForTimeout(1300);
  assert.equal(await page.locator(".cutin .ci-name").textContent(), "あげは");
  assert.equal(await page.locator(".cutin .ci-title").textContent(), "バイブスの天才");
  assert.equal(await page.locator(".cutin .ci-line").textContent(), "「うち超感覚派なんだよね〜」");
  assert((await page.locator(".cutin .ci-portrait").getAttribute("src")).split("?")[0].endsWith("chr_ageha_normal.webp"));
  if (shots) await savePortrait(page, { path: `${shots}/ageha_professional.png` });
  await page.evaluate(() => T.done);
  assert.equal(await page.evaluate(() => T.intro.needsIntro("ageha")), false);

  // 小さな横画面・動きを減らす設定でも、文字は切れず、時間を短縮しない。
  await page.setViewportSize({ width: 844, height: 390 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.evaluate(() => { T.core.newGame(); T.done = T.intro.playIntro("ageha", { variant: "unknown" }); });
  await page.waitForSelector(".cutin.in");
  const boxes = await page.evaluate(() => {
    const stage = document.querySelector("#stage").getBoundingClientRect();
    return [".ci-name", ".ci-title", ".ci-line"].map((sel) => {
      const b = document.querySelector(`.cutin ${sel}`).getBoundingClientRect();
      return { sel, fits: b.left >= stage.left && b.right <= stage.right && b.top >= stage.top && b.bottom <= stage.bottom };
    });
  });
  boxes.forEach(({ sel, fits }) => assert(fits, `${sel}が小さい画面ではみ出す`));
  assert.equal(await page.evaluate(() => document.querySelector(".cutin").getAnimations({ subtree: true }).length), 0);
  await page.keyboard.press("Enter");
  assert.equal(await page.locator(".cutin:not(.out)").count(), 1);
  if (shots) await savePortrait(page, { path: `${shots}/ageha_unknown_mobile.png` });
  await page.evaluate(() => T.done);
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.emulateMedia({ reducedMotion: "no-preference" });

  // 新しい26表情は会話エンジンが実画像を読み、同じ枠で表情を切り替える。
  const artStems = await page.evaluate(async (ids) => {
    const resolver = await import("./js/core/portrait-resolver.js");
    return Object.fromEntries(ids.map((id) => [id, resolver.characterArtStem(id)]));
  }, Object.keys(faces));
  let count = 0;
  for (const [id, variants] of Object.entries(faces)) {
    for (const face of variants) {
      count++;
      await page.evaluate(({ id, face }) => {
        T.core.markMet(id); T.intro.markIntroSeen(id);
        T.talk = T.vn.play({ dialogue_id: "__adopted_portrait", lines: [{ speaker: id, face, text: `${id}:${face}` }] });
      }, { id, face });
      try {
        await page.waitForFunction((text) => document.querySelector(".vn-text")?.textContent.includes(text), `${id}:${face}`);
      } catch (error) {
        const display = await page.evaluate(() => {
          const text = document.querySelector(".vn-text");
          const box = text?.getBoundingClientRect();
          return { text: text?.textContent, name: document.querySelector(".vn-name")?.textContent,
            active: !!document.querySelector("#vn.active"), width: box?.width, height: box?.height,
            viewport: [innerWidth, innerHeight], font: text && getComputedStyle(text).font };
        });
        error.message += `\nportrait ${id}:${face}: ${JSON.stringify({ display, errors })}`;
        throw error;
      }
      if (id === "hajime") {
        assert.equal(await page.locator(".vn-portraits img").count(), 0, "通常会話で主人公の立ち絵が出た");
      } else {
        await page.waitForFunction((suffix) => [...document.querySelectorAll(".vn-portraits img")].some((im) => im.src.endsWith(suffix) && im.complete && im.naturalWidth > 0), `chr_${artStems[id] || id}_${face}.webp`);
      }
      await page.keyboard.press("Enter");
      await page.waitForTimeout(330);
      await page.keyboard.press("Enter");
      await page.evaluate(() => T.talk);
    }
  }
  await page.evaluate(async () => {
    T.scene = T.worker.buildWorkerScene({ mode: "practice" });
    document.querySelector("#screen").replaceChildren(T.scene.root);
    await T.scene.ready;
  });
  for (const [level, face] of [["steady", "serious"], ["unsteady", "sad"], ["shaken", "surprise"]]) {
    await page.evaluate(level => T.scene.setMental(level), level);
    await page.waitForFunction(suffix => {
      const img = T.scene.root.querySelector(".worker-actor");
      return img?.src.endsWith(suffix) && img.complete && img.naturalWidth > 0;
    }, `chr_hajime_${face}.webp`);
  }
  await page.evaluate(() => T.scene.root.remove());

  // 昼夜とも新マップを表示し、既存の全スポットを元の座標に残す。
  const pins = JSON.parse(await readFile(new URL("../../asset_sources/backgrounds/osu-sakae-map-remaster-v1/pin-layout.json", import.meta.url))).spots;
  for (const slot of [0, 1]) {
    const tod = slot ? "night" : "day";
    await page.evaluate(async (slot) => {
      T.core.state.phase = "daily"; T.core.state.day = 13; T.core.state.slot = slot;
      T.core.state.weatherSeed = 0;
      for (const id of ["naru", "adam", "minto"]) T.core.state.flags[`_spot_guide_${id}`] = true;
      T.core.state.flags._cafe_introduced = true; // 座標確認は紹介を読了したマップで行う。
      T.mapTask = T.map.chooseSpot();
    }, slot);
    await page.waitForSelector(`.map[data-night="${!!slot}"]`);
    await page.waitForFunction((tod) => [...document.querySelectorAll("#bg > div")].some((node) => node.style.backgroundImage.includes(`bg_osu_map_tall_${tod}.webp`) && node.classList.contains("show")), tod);
    await page.waitForFunction(() => !document.querySelector(".scene-curtain") && getComputedStyle(document.querySelector("#bg > div:last-child")).opacity === "1");
    assert.deepEqual(wideMaps, [], "先読みや移動中にも橙須の横長地図を要求しない");
    assert.equal(await page.locator('.map [data-spot="kannon"]').count(), 0);
    for (const pin of pins.filter(p => p.id !== "kannon")) {
      const position = await page.locator(`.map [data-spot="${pin.id}"]`).evaluate((node) => ({ x: parseFloat(node.style.left), y: parseFloat(node.style.top) }));
      const moved = { cafe: { x: 72, y: 45 }, choizap: { x: 20, y: 24 }, minto: { x: 32, y: 59 }, rest: { x: 89, y: 44 } }; // minto は MAP04〜07 で観音堂から離した現行座標
      const expected = moved[pin.id] || { x: pin.x_percent, y: pin.y_percent }; // mainでHUDを避けて移動済みの施設を反映。
      assert.deepEqual(position, expected, `${tod}:${pin.id}の座標が変わった`);
    }
    if (shots) await savePortrait(page, { path: `${shots}/map_${tod}.png` });
    await page.evaluate(() => T.map.interruptMap("__test_done"));
    await page.evaluate(() => T.mapTask);
  }
  assert.deepEqual(errors, []);
  console.log(`OK intro_art: 前夜の未知版・別既読/ロード・第2章用normal・小画面/静止・${count}表情・昼夜マップの全ピン`);
} finally { await browser.close(); }
