// 縦の対戦画面。章の入口から呼び、演出のあいだは制作・一台目の読了が進まないことも確かめる。
import assert from "node:assert/strict";
import { assertFits, baseURL, suite } from "./support.mjs";
import { seedChapterFive } from "./look_chapter_seeds.mjs";
import { TOURNAMENT_PANELS } from "../../js/core/judge-preferences.js";
import { TOURNAMENT_VENUE_BG } from "../../js/core/tournament-venues.js";
import { BATTLE_SHOPS } from "../../js/daily/battle-trial.js";

const tall = { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true };
const short = { ...tall, viewport: { width: 320, height: 568 } };
const vs = ".battle-vs";

// start() を呼ぶ時点の画面と、音声時計に予約した再生時刻を区別する。
async function trackCalls(page) {
  await page.evaluate(async () => {
    const audio = await import("./js/core/audio.js");
    audio.unlockAudio({ warm: false });
    window.calls = [];
    window.callTimes = [];
    let scoreStart;
    const names = new WeakMap();
    const read = Response.prototype.arrayBuffer;
    Response.prototype.arrayBuffer = async function () {
      const bytes = await read.call(this);
      const match = this.url.match(/\/versus\/(?:calls\/([^/]+)|(score-[^/]+))\.mp3$/);
      if (match) names.set(bytes, match[1] || match[2]);
      return bytes;
    };
    const decode = AudioContext.prototype.decodeAudioData;
    AudioContext.prototype.decodeAudioData = async function (bytes, ...args) {
      const buffer = await decode.call(this, bytes, ...args);
      if (names.has(bytes)) names.set(buffer, names.get(bytes));
      return buffer;
    };
    const start = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function (...args) {
      start.apply(this, args);
      if (!names.has(this.buffer)) return;
      const call = names.get(this.buffer);
      if (call.startsWith("score-")) {
        scoreStart = args[0];
        return;
      }
      if (scoreStart != null) window.callTimes.push(Math.round((args[0] - scoreStart) * 1000));
      const duel = document.querySelector('.battle-vs[data-count="2"] .vs-overture');
      if (duel && Number(getComputedStyle(duel.querySelector(".vs-shutter")).opacity) === 0) {
        window.duelAtCall = [...duel.querySelectorAll(".vs-strip .vs-id b")].map(b => b.textContent);
        window.duelQueued = (window.duelQueued || 0) + 1;
      }
      if (call.startsWith("cup-")) {
        const shutter = document.querySelector(".battle-vs .vs-shutter");
        if (shutter && Number(getComputedStyle(shutter).opacity) === 0) {
          window.titleAtCall = document.querySelector(".vs-event .vs-lettering")?.getAttribute("aria-label");
        }
      }
      window.calls.push(call);
    };
  });
}

async function eventTitle(page, chapter) {
  const event = page.locator(".battle-vs .vs-event");
  await event.waitFor({ timeout: 10000 });
  const name = TOURNAMENT_PANELS[chapter].event;
  assert.equal(await event.locator(".vs-lettering").getAttribute("aria-label"), name);
  assert.equal(await event.locator(".vs-letter path[d]").count(), name.replaceAll(" ", "").length);
  assert(await event.locator(".vs-arena").evaluate((n, id) => n.style.backgroundImage.includes(id), TOURNAMENT_VENUE_BG[chapter]));
  assert(await event.locator(".vs-crest").evaluate(async img => { await img.decode(); return img.naturalWidth > 0; }));
}

// 二枚目と同じ顔、名前、所属を、先に全員分の帯へ出す。
async function closeups(page, count) {
  const intro = page.locator(".vs-overture");
  await intro.waitFor({ timeout: 20000 });
  assert.equal(await intro.locator(".vs-shutter").evaluate(n => getComputedStyle(n).backgroundColor), "rgb(255, 255, 255)");
  assert.equal(await intro.locator(".vs-dial").count(), 1);
  const clock = intro.locator(".vs-shutter .vs-clock");
  assert.deepEqual(await clock.locator("img").evaluateAll(images => images.map(img =>
    new URL(img.src).pathname.split("/").pop())), ["vs-scale.svg", "vs-needle.svg", "vs-medallion.svg"]);
  assert(await clock.evaluate(n => n.offsetWidth > n.parentElement.offsetWidth),
    "白い盤の外周が画面の幅を越える");
  assert.equal(await intro.locator(".vs-sigil").getAttribute("src"), await page.locator(".vs-medallion").getAttribute("src"));
  assert.equal(await page.locator(".vs-call").textContent(), "対戦開始");
  // 終了した動きも検査できるように、再生中の一覧ではなく適用されたCSSから時間を読む。
  assert(await intro.locator(".vs-zoom").evaluateAll(nodes => nodes.length && nodes.every(n => {
    const css = getComputedStyle(n);
    return css.animationName === "vs-push" && parseFloat(css.animationDuration) >= 3;
  })), "顔の寄りが3秒以上続く");
  assert.equal(await intro.locator(".vs-word").count(), 1);
  assert.equal(await intro.locator(".vs-strip").count(), count);
  // 白地の共通紋から選手の帯へ移り、各人の紋を見せてから立ち絵を合わせる。
  assert.equal(await page.locator(vs).getAttribute("data-emblems"), "players");
  const marks = await page.locator(".vs-fighter").evaluateAll(players => players.map(p => {
    const crest = p.querySelector(".vs-personal");
    const stamp = getComputedStyle(crest), face = getComputedStyle(p.querySelector(".vs-head"));
    const solo = parseFloat(face.animationDelay) - parseFloat(stamp.animationDelay);
    return { src: crest.src, id: p.dataset.id, solo, stamp: stamp.animationName, face: face.animationName };
  }));
  assert.equal(new Set(marks.map(m => m.src)).size, count);
  assert(marks.every(m => m.src.endsWith(`/crests/${m.id}.svg`) &&
    m.stamp.startsWith("vs-insignia") && m.face === "vs-resolve" && m.solo > 1), "顔が出る前に個人紋を1秒以上見せる");
  assert.deepEqual(await intro.locator(".vs-print").evaluateAll(imgs => imgs.map(img => img.src)), marks.map(m => m.src));
  if (count === 4) {
    // 先頭の帯は検査時に入場を終えていることもある。開始回数は別途イベントで確かめる。
    const bands = await intro.locator(".vs-strip").evaluateAll(nodes => nodes.map(n => {
      const css = getComputedStyle(n);
      return { name: css.animationName, delay: parseFloat(css.animationDelay), clip: css.clipPath };
    }));
    assert(bands.every((b, i) => b.name === "vs-arrive" && b.clip.startsWith("polygon(") && (!i || b.delay > bands[i - 1].delay)),
      "四人の寄りは斜めの区画に時間差で入る");
    assert.equal(new Set(bands.map(b => b.clip)).size, 4);
  }
  const details = await intro.locator(".vs-strip").evaluateAll(nodes => nodes.map(n => [
    n.querySelector(".vs-detail").src, n.querySelector(".vs-id b").textContent, n.querySelector(".vs-id span").textContent,
    n.style.getPropertyValue("--tint"),
  ]));
  assert.deepEqual(details, await page.locator(".vs-fighter").evaluateAll(nodes => nodes.map(n => [
    n.querySelector(".vs-art").src, n.querySelector(".vs-name").textContent, n.querySelector(".vs-shop").textContent,
    n.style.getPropertyValue("--tint"),
  ])));
  assert(await intro.locator("img").evaluateAll(async imgs => {
    await Promise.all(imgs.map(img => img.decode()));
    return imgs.every(img => img.naturalWidth > 0);
  }));
}

async function lineup(page, ids) {
  await page.locator(`html[data-vt-interlude] ${vs}`).waitFor({ timeout: 20000 });
  assert.equal(await page.locator(".vs-event, .vs-overture").count(), 0);
  const players = page.locator(`${vs} .vs-fighter`);
  assert.deepEqual(await players.evaluateAll(nodes => nodes.map(n => n.dataset.id)), ids);
  await page.waitForFunction(() => [...document.querySelectorAll(".battle-vs img")].every(img => img.naturalWidth > 0));
  assert.equal(await players.locator(".vs-art").count(), ids.length);
  assert.equal(await players.locator(".vs-shop").count(), ids.length);
  assert.doesNotMatch((await page.locator('.vs-fighter:not([data-id="sheikh"])').allTextContents()).join(""), /所属/);
  if (ids.includes("sheikh")) {
    const tag = page.locator('.vs-fighter[data-id="sheikh"] .vs-affiliation');
    assert.equal(await tag.innerText(), "無所属");
    assert.equal(await tag.locator(".vs-shield").count(), 0);
  }
  const panels = await players.evaluateAll(nodes => nodes.map(n => ({
    name: n.querySelector(".vs-name").textContent.trim(),
    shop: n.querySelector(".vs-shop").textContent.trim(),
    head: n.querySelector(".vs-head").offsetWidth,
    color: getComputedStyle(n).getPropertyValue("--tint"),
  })));
  assert(panels.every(p => p.name && p.shop), "全員の名前と所属を表示");
  assert(panels.every(p => p.head > 0 && p.color));
  const zooms = new Set(panels.map(p => p.head));
  assert(ids.length === 2 ? zooms.size === 1 : zooms.size > 1, "一対一は同じ寄り、四人は遠近をつける");
  assert.deepEqual(await players.locator(".vs-personal").evaluateAll(nodes => nodes.map(n =>
    new URL(n.src).pathname.split("/").pop())), ids.map(id => `${id}.svg`));
  assert.equal(new Set(panels.map(p => p.color)).size, ids.length);
  assert.deepEqual(panels.slice(0, 2).map(p => p.color.trim()), ids.length === 2
    ? ["#3150a2", "#b51c37"] : ["#b51c37", "#3150a2"], "一対一は上のはじめが青、四人戦は従来の入場色");
  assert.equal(await players.locator(".store-logo:not(.missing)").count(), ids.filter(id => !["sheikh", "shisha_9000"].includes(id)).length);
  assert(await page.locator(".vs-volts").isVisible());
  assert(await page.locator(".vs-mark").isVisible());
  assert.equal(await page.locator(".vs-mark img[alt='VS']").count(), 1);
  assert.equal(await page.locator(".battle-vs img[src*='served/']").count(), 0);
  const emblem = page.locator(".vs-mark > .vs-emblem");
  assert(await emblem.isVisible());
  const layers = await emblem.locator("img").evaluateAll(imgs => imgs.map(img => ({
    file: new URL(img.src).pathname.split("/").pop(), alt: img.getAttribute("alt"),
    loaded: img.complete && img.naturalWidth > 0 && img.naturalHeight > 0,
  })));
  assert.deepEqual(layers.map(layer => layer.file).sort(), ["vs-medallion.svg", "vs-scrolls.svg"]);
  assert(layers.every(layer => layer.loaded && layer.alt === ""), "紋章と装飾を読み込み、読み上げを重複させない");
}

// 静止表示で中央の紋章、各選手の店名・店章の並び、名札に重なる範囲のキャンバスを調べる。
async function checkCaptions(page) {
  const centered = await page.locator(".vs-mark").evaluate(mark => {
    const band = mark.getBoundingClientRect();
    return [".vs-emblem", ".vs-type img[alt='VS']"].every(selector => {
      const r = mark.querySelector(selector).getBoundingClientRect();
      return r.width > 0 && r.height > 0
        && r.left >= band.left && r.right <= band.right && r.top >= band.top && r.bottom <= band.bottom
        && Math.abs((r.left + r.right - band.left - band.right) / 2) < 1
        && Math.abs((r.top + r.bottom - band.top - band.bottom) / 2) < 1;
    });
  });
  assert(centered, "紋章と対戦ロゴを帯の内側に収め、上下左右の中心を揃える");
  await assertFits(page, ".battle-vs :is(.vs-shop, .vs-shield)");
  const tags = await page.locator(".vs-caption").evaluateAll(nodes => nodes.map(node => {
    const name = node.querySelector(".vs-name").getBoundingClientRect();
    const shop = node.querySelector(".vs-shop").getBoundingClientRect();
    const logo = node.querySelector(".vs-shield")?.getBoundingClientRect();
    return {
      id: node.parentElement.dataset.id,
      below: shop.top > name.top && shop.bottom > name.bottom,
      logoBelowLeft: logo && logo.top > name.top && logo.bottom > name.bottom && logo.left < shop.left,
    };
  }));
  for (const tag of tags) {
    assert(tag.below, tag.id);
    if (tag.id !== "sheikh") assert(tag.logoBelowLeft, tag.id);
  }
  if (tags.length === 4) {
    const cells = await page.locator(".vs-fighter").evaluateAll(nodes => nodes.map(n => {
      const box = selector => n.querySelector(selector).getBoundingClientRect();
      const head = box(".vs-head"), caption = box(".vs-caption");
      const vs = n.parentElement.querySelector(".vs-type img").getBoundingClientRect();
      return {
        x: head.left, y: head.top, nameY: box(".vs-name").top, shopY: box(".vs-shop").top,
        below: head.top < caption.top && head.left > caption.left && head.left < caption.right,
        clear: caption.bottom <= vs.top || head.top - head.width / 2 >= vs.bottom,
      };
    }));
    for (const [i, cell] of cells.entries()) {
      const peer = cells[i ^ 1];
      assert(cell.clear && cell.below, tags[i].id);
      assert(Math.abs(cell.x - cells[i ^ 2].x) > 1, "上下の顔の中心をずらす");
      assert(["y", "nameY", "shopY"].every(key => Math.abs(cell[key] - peer[key]) > 1),
        "斜めの境界に沿って左右の顔・名前・所属の高さをずらす");
    }
  }
  const result = await page.locator(".vs-volts").evaluate(canvas => {
    const ctx = canvas.getContext("2d");
    const stage = canvas.getBoundingClientRect();
    const sx = canvas.width / stage.width, sy = canvas.height / stage.height;
    const painted = (x, y, w, h) => ctx.getImageData(x, y, w, h).data.some((v, i) => i % 4 === 3 && v);
    const overlaps = [], clipped = [];
    for (const label of canvas.parentElement.querySelectorAll(".vs-name, .vs-affiliation")) {
      const r = label.getBoundingClientRect();
      if (r.left < stage.left - 1 || r.right > stage.right + 1 || r.top < stage.top - 1 || r.bottom > stage.bottom + 1) {
        clipped.push(label.textContent);
      }
      const x = Math.ceil((r.left - stage.left) * sx), y = Math.ceil((r.top - stage.top) * sy);
      if (painted(x, y, Math.floor(r.width * sx) - 1, Math.floor(r.height * sy) - 1)) overlaps.push(label.textContent);
    }
    const { width, height } = canvas;
    const horizontal = painted(0, 0, 4, height) && painted(width - 4, 0, 4, height);
    const vertical = painted(0, 0, width, 4) && painted(0, height - 4, width, 4);
    return { overlaps, clipped, horizontal, vertical };
  });
  assert.deepEqual(result, { overlaps: [], clipped: [], horizontal: true, vertical: tags.length === 4 });
}

await suite("battle-versus", async check => {
  await check("naru-before-bench", async page => {
    await trackCalls(page);
    await page.evaluate(async () => {
      const s = (await import("./js/core/state.js")).newGame();
      Object.assign(s, { day: 7, phase: "daily", slot: 2 });
      s.flags._ch1_mid = { naruMatch: true, inviteRead: true, stockDone: true };
      void (await import("./js/chapters/ch1.js")).NIGHT_EVENTS[7].run();
    });
    await closeups(page, 2);
    assert.equal(await page.locator(".bench").count(), 0);
    await page.locator(".vs-overture").waitFor({ state: "detached" });
    assert.deepEqual(await page.evaluate(() => window.duelAtCall), ["はじめ", "なる"], "白い幕が開いた冒頭の帯で二人を呼ぶ");
    assert.equal(await page.evaluate(() => window.duelQueued), 5, "冒頭で名前から Battle、Start まで予約する");
    const times = await page.evaluate(() => window.callTimes);
    assert(times[0] >= 1000 && times[0] + 1600 < 3900, "曲の1秒以降、冒頭の寄りの間に二人を呼ぶ");
    assert.deepEqual(times, [times[0], times[0] + 800, times[0] + 1600, 4440, 5600], "終盤の二声は大会と同じ拍に合わせる");
    await lineup(page, ["hajime", "naru"]);
    assert.equal(await page.locator(".bench").count(), 0);
    await page.touchscreen.tap(100, 250);
    await page.locator(".bench").waitFor({ state: "attached" });
    assert.equal(await page.locator(vs).count(), 0);
    assert.deepEqual(await page.evaluate(() => window.calls), ["hajime", "versus", "naru", "battle", "start"]);
  }, short);

  await check("four-after-entrance", async page => {
    await trackCalls(page);
    await page.evaluate(async () => {
      (await import("./js/core/state.js")).newGame();
      window.arrivals = [];
      document.addEventListener("animationstart", e => {
        if (e.animationName === "vs-arrive" && e.target.matches(".battle-vs .vs-strip")) {
          window.arrivals.push([...e.target.parentElement.children].indexOf(e.target));
        }
      });
      window.entranceDone = (await import("./js/chapters/tournament-entrance.js")).playEntrance(1);
    });
    await page.locator(".ent-card.me.in").waitFor({ timeout: 20000 });
    await eventTitle(page, 1);
    await closeups(page, 4);
    await page.locator(".vs-event").waitFor({ state: "detached" });
    await lineup(page, ["hajime", "naru", "adam", "minto"]);
    assert.equal(await page.locator(".ent-card").count(), 0);
    await page.evaluate(() => window.entranceDone);
    assert.equal(await page.locator(".entrance").count(), 0);
    assert.deepEqual(await page.evaluate(() => window.arrivals), [0, 1, 2, 3], "四人の帯が順に一度ずつ登場する");
    assert.deepEqual(await page.evaluate(() => window.calls), [
      "entry-1", "naru", "entry-2", "adam", "entry-3", "minto", "entry-4", "hajime", "cup-1", "battle", "start",
    ], "入場で番号と選手名を順に読み、直後の四人VSでは大会名から Battle、Start につなぐ");
    assert.equal(await page.evaluate(() => window.titleAtCall), TOURNAMENT_PANELS[1].event, "白い幕が開いてから大会名を予約する");
    const times = await page.evaluate(() => window.callTimes);
    assert(times[0] >= 1000 && times[0] < 3900, "大会名は曲の1秒以降、タイトルが見える間に再生する");
    assert.deepEqual(times.slice(1), [4440, 5600], "後の二声を専用曲の打音に合わせる");
  }, tall);

  await check("skip-title-before-lineup", async page => {
    // 一人の紋が読めないときも、共通紋に戻してスキップできる。
    await page.route("**/crests/sheikh.svg", route => route.abort("aborted"));
    await page.evaluate(async () => {
      (await import("./js/core/state.js")).newGame();
      const { playBattleVersus } = await import("./js/chapters/battle-versus.js");
      window.versusDone = playBattleVersus(["hajime", "naru", "master_hookah", "sheikh"], null, 4);
    });
    await eventTitle(page, 4);
    await page.locator('.battle-vs[data-emblems="common"]').waitFor();
    await page.touchscreen.tap(140, 300);
    await page.evaluate(() => window.versusDone);
    assert.equal(await page.locator(".entrance").count(), 0);
  }, short);

  // スタンプが出るのは水煙VSのページだけ。本編のページでは、背面のタイトル画面がEnterを先に受け取る。
  await check("duel-external-stamp-keyboard", async page => {
    await page.locator(".sv-free").tap();
    await page.locator(".vd-menu").waitFor({ timeout: 30000 });
    // 選手選択は舞台の準備を待たず表示される。演出を直接呼ぶ前に舞台の初期化を待つ。
    await page.locator("#vt-motion").waitFor({ state: "attached" });
    await page.evaluate(async () => {
      document.getElementById("versus").hidden = true; // 選択画面を片付けて舞台を出す
      const { createStamps } = await import("./js/versus/duel-stamps.js");
      const { playBattleVersus } = await import("./js/chapters/battle-versus.js");
      window.stampTest = createStamps([{ character: "hajime" }, { character: "naru" }], 0);
      window.versusDone = playBattleVersus(["hajime", "naru"]);
    });
    try {
      await page.locator(vs).waitFor({ timeout: 20000 });
      const opened = Date.now();
      const trigger = page.locator(".vd-stamp-open");
      const picker = page.locator(".vd-stamp-sheet");
      const mute = picker.locator("button[aria-pressed]");
      await page.keyboard.press("Tab");
      assert(await trigger.evaluate(el => el === document.activeElement));
      await page.keyboard.down("Enter");
      try {
        await picker.waitFor();
        assert(await mute.evaluate(el => el === document.activeElement));
        const before = await mute.getAttribute("aria-pressed");
        await page.keyboard.down("Enter"); // キーを離す前の2回目はrepeat
        assert.equal(await mute.getAttribute("aria-pressed"), before, "長押しで受信設定を変えない");
      } finally {
        await page.keyboard.up("Enter");
      }
      assert.equal(await page.locator(vs).count(), 1, "スタンプのキーで対戦開始を飛ばさない");
      await page.keyboard.press("Tab"); // 閉じる
      await page.keyboard.press("Tab"); // 先頭のスタンプ
      assert(await picker.locator(".vd-stamp-grid button").first().evaluate(el => el === document.activeElement));
      await page.keyboard.press("Enter");
      await picker.waitFor({ state: "hidden" });
      assert.equal(await page.locator(".vd-bubble [data-stamp]").count(), 1);
      assert.equal(await page.locator(vs).count(), 1);

      assert(await trigger.evaluate(el => el === document.activeElement));
      await page.keyboard.press("Space");
      await picker.waitFor();
      await page.keyboard.down("Escape");
      try {
        await picker.waitFor({ state: "hidden" });
        assert(await trigger.evaluate(el => el === document.activeElement));
        await page.keyboard.down("Escape"); // 閉じた直後も長押し中
      } finally {
        await page.keyboard.up("Escape");
      }
      assert.equal(await page.locator(vs).count(), 1, "Escapeは開いたスタンプだけを閉じる");

      // 自動終了を待つだけではスキップの回帰を見逃すので、直後に舞台の撤去を確認。
      assert(Date.now() - opened < 6000, "自動終了より十分前にスキップを試す");
      // ボタンへ戻ったフォーカスのまま、改めて押したEscapeは演出に渡る。
      await page.keyboard.press("Escape");
      await page.locator(vs).waitFor({ state: "detached", timeout: 1000 });
      await page.evaluate(() => window.versusDone);

      // 本編の背面にある普通のボタンにフォーカスが移っても、Enterは従来の演出スキップ。
      await page.evaluate(async () => {
        const button = document.createElement("button");
        button.id = "background-test-button";
        button.textContent = "背面";
        button.onclick = () => { window.backgroundClicks++; };
        document.body.append(button);
        window.backgroundClicks = 0;
        const { playBattleVersus } = await import("./js/chapters/battle-versus.js");
        window.versusDone = playBattleVersus(["hajime", "naru"]);
      });
      await page.locator(vs).waitFor({ timeout: 20000 });
      await page.locator("#background-test-button").focus();
      await page.keyboard.press("Enter");
      await page.locator(vs).waitFor({ state: "detached", timeout: 1000 });
      await page.evaluate(() => window.versusDone);
      assert.equal(await page.evaluate(() => window.backgroundClicks), 0);
      await page.locator("#background-test-button").evaluate(button => button.remove());
    } finally {
      await page.evaluate(() => window.stampTest.dispose());
    }
  }, { ...tall, pageEntry: new URL("versus.html", baseURL).href, pageReadySelector: ".sv-free" });

  await check("four-store-labels-on-small-screen", async page => {
    await page.evaluate(async () => { (await import("./js/core/state.js")).newGame(); });
    for (const chapter of [1, 2, 3, 4]) {
      const ids = await page.evaluate(async chapter => {
        const { ENTRANCE_CARDS } = await import("./js/chapters/tournament-entrance.js");
        const { playBattleVersus } = await import("./js/chapters/battle-versus.js");
        const ids = ["hajime", ...ENTRANCE_CARDS[chapter].filter(c => c.id !== "hajime").map(c => c.id)];
        window.versusDone = playBattleVersus(ids, null, chapter);
        return ids;
      }, chapter);
      await eventTitle(page, chapter);
      assert.equal(await page.locator(".vs-overture, .vs-call").count(), 0);
      assert.equal(await page.locator(vs).evaluate(n => n.getAnimations({ subtree: true }).length), 0);
      await assertFits(page, ".vs-crest, .vs-venue");
      await page.locator(".vs-event").waitFor({ state: "detached" });
      await lineup(page, ids);
      await checkCaptions(page);
      await page.keyboard.press("Escape");
      await page.evaluate(() => window.versusDone);
      assert.equal(await page.locator(vs).count(), 0);
    }
  }, { ...short, reducedMotion: "reduce" });

  // 最も長い店名と店章のない名札を並べた状態でも、中央の紋章と左右の列が独立する。
  await check("four-balanced-around-shisha", async page => {
    const ids = ["hajime", "minto", "sheikh", "kuraudo"];
    await page.evaluate(async ids => {
      (await import("./js/core/state.js")).newGame();
      void (await import("./js/chapters/battle-versus.js")).playBattleVersus(ids, null);
    }, ids);
    await lineup(page, ids);
    await checkCaptions(page);
  }, { ...tall, reducedMotion: "reduce" });

  await check("rival-duels-on-small-screen", async page => {
    await page.evaluate(async () => { (await import("./js/core/state.js")).newGame(); });
    for (const rival of Object.values(BATTLE_SHOPS)) {
      await page.evaluate(async rival => {
        const { playDuel } = await import("./js/chapters/battle-versus.js");
        window.versusDone = playDuel(rival);
      }, rival);
      await lineup(page, ["hajime", rival]);
      await checkCaptions(page);
      await page.keyboard.press("Escape");
      await page.evaluate(() => window.versusDone);
      assert.equal(await page.locator(vs).count(), 0);
    }
  }, { ...short, reducedMotion: "reduce" });

  await check("machine-before-first-cup", async page => {
    await seedChapterFive(page);
    await page.evaluate(async () => {
      const { state } = await import("./js/core/state.js");
      Object.assign(state, { phase: "tournament", day: 52 });
      Object.assign(state.flags, { _ch5_match_started: true, _ch5_match_scheduled: true });
      Object.assign(state.flags._ch5, { part: "match", scheduleDecision: "decide" });
      Object.assign(state.flags._ch5.read, { ch5_schedule_contact: true, ch5_match_day_arrival: true });
      await (await import("./js/chapters/ch5.js")).resumeChapterFive();
    });
    await page.locator(".vt-shell").getByText("続きを読む", { exact: true }).tap();
    await lineup(page, ["hajime", "shisha_9000"]);
    assert.equal(await page.locator(vs).getAttribute("data-mode"), "still");
    assert.equal(await page.locator(vs).evaluate(n => n.getAnimations({ subtree: true }).length), 0);
    assert(!await page.evaluate(() => window.__remake.state.flags._ch5.read.ch5_copy_first_cup));
    await page.keyboard.press("Enter");
    await page.locator("#vn.active").waitFor({ state: "attached" });
    assert.equal(await page.locator(vs).count(), 0);
  }, { ...short, reducedMotion: "reduce" });
}, { isMobile: false, hasTouch: false, entry: baseURL + "?look=vertical", readySelector: '[data-test="vt-title-new"]' });
