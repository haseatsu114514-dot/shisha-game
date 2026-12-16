// 縦の対戦画面。章の入口から呼び、演出のあいだは制作・一台目の読了が進まないことも確かめる。
import assert from "node:assert/strict";
import { assertFits, baseURL, suite } from "./support.mjs";
import { seedChapterFive } from "./look_chapter_seeds.mjs";
import { TOURNAMENT_PANELS } from "../../js/core/judge-preferences.js";
import { TOURNAMENT_VENUE_BG } from "../../js/core/tournament-venues.js";
import { RIVALS } from "../../js/daily/rival-judging.js";

const tall = { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true };
const short = { ...tall, viewport: { width: 320, height: 568 } };
const vs = ".battle-vs";
const mirrored = ["kumicho", "kuraudo", "steve", "volk", "da_silva", "shisha_9000"];

async function checkFacing(portraits, ids) {
  const flips = await portraits.evaluateAll(imgs => imgs.map(img => {
    const transform = getComputedStyle(img).transform;
    return transform !== "none" && new DOMMatrix(transform).a < 0;
  }));
  assert.deepEqual(flips, ids.map(id => ids.length === 2 && mirrored.includes(id)), ids.join(" / "));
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
  assert.equal(await intro.locator(".vs-sigil").getAttribute("src"), await page.locator(".vs-medallion").getAttribute("src"));
  assert.equal(await page.locator(".vs-call").textContent(), "対戦開始");
  assert(await intro.locator(".vs-zoom").evaluateAll(nodes => nodes.every(n =>
    n.getAnimations().some(a => a.effect.getTiming().duration >= 3000))), "顔の寄りが名乗りの間も続く");
  assert.equal(await intro.locator(".vs-word").count(), 1);
  assert.equal(await intro.locator(".vs-strip").count(), count);
  // 白地の共通紋から選手の帯へ移り、各人の紋を見せてから立ち絵を合わせる。
  assert.equal(await page.locator(vs).getAttribute("data-emblems"), "players");
  const marks = await page.locator(".vs-fighter").evaluateAll(players => players.map(p => {
    const crest = p.querySelector(".vs-personal");
    const stamp = crest.getAnimations().find(a => a.animationName === "vs-insignia").effect.getTiming();
    const face = p.querySelector(".vs-head").getAnimations()[0].effect.getTiming();
    return { src: crest.src, id: p.dataset.id, solo: face.delay - stamp.delay };
  }));
  assert.equal(new Set(marks.map(m => m.src)).size, count);
  assert(marks.every(m => m.src.endsWith(`/crests/${m.id}.svg`) && m.solo > 1000), "顔が出る前に個人紋を1秒以上見せる");
  assert.deepEqual(await intro.locator(".vs-print").evaluateAll(imgs => imgs.map(img => img.src)), marks.map(m => m.src));
  await checkFacing(intro.locator(".vs-detail"), marks.map(m => m.id));
  if (count === 4) {
    const bands = await intro.locator(".vs-strip").evaluateAll(nodes => nodes.map(n => {
      const cut = n.getAnimations().find(a => a.animationName === "vs-arrive");
      return { delay: cut.effect.getTiming().delay, clip: getComputedStyle(n).clipPath };
    }));
    assert(bands.every((b, i) => b.clip.startsWith("polygon(") && (!i || b.delay > bands[i - 1].delay)),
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
  await checkFacing(players.locator(".vs-art"), ids);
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
  assert.equal(await players.locator(".store-logo:not(.missing)").count(),
    ids.filter(id => !["sheikh", "shisha_9000", "dr_charcoal"].includes(id)).length);
  if (ids.includes("da_silva")) assert.equal(panels[ids.indexOf("da_silva")].shop, "FESTA");
  if (ids.includes("dr_charcoal")) {
    const doctor = panels[ids.indexOf("dr_charcoal")];
    assert.equal(doctor.name, "チャコール博士の記録");
    assert.equal(doctor.shop, "SMOKE LAB");
    assert.equal(await page.locator('.vs-fighter[data-id="dr_charcoal"] .vs-insignia').textContent(), "SL");
  }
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
    await page.evaluate(async () => {
      const s = (await import("./js/core/state.js")).newGame();
      Object.assign(s, { day: 7, phase: "daily", slot: 2 });
      s.flags._ch1_mid = { naruMatch: true, inviteRead: true, stockDone: true };
      void (await import("./js/chapters/ch1.js")).NIGHT_EVENTS[7].run();
    });
    await closeups(page, 2);
    assert.equal(await page.locator(".bench").count(), 0);
    await page.locator(".vs-overture").waitFor({ state: "detached" });
    await lineup(page, ["hajime", "naru"]);
    assert.equal(await page.locator(".bench").count(), 0);
    await page.touchscreen.tap(100, 250);
    await page.locator(".bench").waitFor({ state: "attached" });
    assert.equal(await page.locator(vs).count(), 0);
  }, short);

  await check("four-after-entrance", async page => {
    await page.evaluate(async () => {
      (await import("./js/core/state.js")).newGame();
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

  await check("rival-invite-portraits", async page => {
    await page.evaluate(async () => { (await import("./js/core/state.js")).newGame().chapter = 5; });
    for (const charId of Object.keys(RIVALS)) {
      await page.evaluate(async charId => {
        const { state } = await import("./js/core/state.js");
        const { chooseRivalBattle } = await import("./js/daily/rival-screen.js");
        window.inviteDone = chooseRivalBattle(state, [{ charId, enabled: true }], () => true, () => {});
      }, charId);
      const ids = ["hajime", charId];
      const portraits = page.locator(".rb-portrait");
      await checkFacing(portraits, ids);
      const centered = await portraits.evaluateAll(async (imgs, ids) => {
        const { HEADS } = await import("./js/chapters/battle-versus.js");
        await Promise.all(imgs.map(img => img.decode()));
        return imgs.every((img, i) => {
          const [x, y] = HEADS[ids[i]];
          const panel = img.closest(".rb-poster").getBoundingClientRect();
          const art = img.getBoundingClientRect();
          const flip = getComputedStyle(img).transform !== "none";
          const cx = (art.left + art.width * (flip ? 100 - x : x) / 100 - panel.left) / panel.width;
          const cy = (art.top + art.width * y / 100 - panel.top) / panel.height;
          return cx > .38 && cx < .62 && cy > .35 && cy < .5;
        });
      }, ids);
      assert(centered, charId + "の申込で両者の顔を各枠の中央に置く");
      await page.keyboard.press("Escape");
      await page.evaluate(() => window.inviteDone);
    }
  }, tall);

  await check("rival-duels-on-small-screen", async page => {
    await page.evaluate(async () => { (await import("./js/core/state.js")).newGame(); });
    for (const rival of Object.keys(RIVALS)) {
      await page.evaluate(async rival => {
        const { playDuel } = await import("./js/chapters/battle-versus.js");
        window.versusDone = playDuel(rival, undefined, { rematch: rival === "dr_charcoal" });
      }, rival);
      await lineup(page, ["hajime", rival]);
      assert.equal(await page.locator(vs).getAttribute("data-mode"), "still");
      assert.equal(await page.locator(vs).evaluate(n => n.getAnimations({ subtree: true }).length), 0);
      await checkCaptions(page);
      await page.keyboard.press("Escape");
      await page.evaluate(() => window.versusDone);
      assert.equal(await page.locator(vs).count(), 0);
    }
  }, { ...short, reducedMotion: "reduce" });

  await check("rival-rematch", async page => {
    await page.evaluate(async () => {
      (await import("./js/core/state.js")).newGame();
      const { playDuel } = await import("./js/chapters/battle-versus.js");
      window.versusDone = playDuel("da_silva", undefined, { rematch: true });
    });
    await lineup(page, ["hajime", "da_silva"]);
    assert.equal(await page.locator(".vs-call").textContent(), "再戦");
    assert.equal(await page.locator(vs).getAttribute("data-emblems"), "players");
    const duration = await page.locator(vs).evaluate(n => parseFloat(n.style.getPropertyValue("--exit")) + 400);
    assert(duration >= 3000 && duration <= 4000, "再戦は個人紋から顔合わせまで3〜4秒");
    await page.touchscreen.tap(140, 300);
    await page.locator(vs).waitFor({ state: "detached", timeout: 1500 });
    await page.evaluate(() => window.versusDone);
  }, tall);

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
}, { entry: baseURL + "?look=vertical", readySelector: '[data-test="vt-title-new"]' });
