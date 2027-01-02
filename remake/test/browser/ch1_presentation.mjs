import { savePortrait } from "./portrait.mjs";
import assert from "node:assert/strict";
import fs from "node:fs";
import { sourceStageSuite, assertFits } from "./support.mjs";
import { assertParkedThermometer } from "./craft_temperature_assertions.mjs";
const shots = process.env.SHOTS || ".codex/artifacts/remake-browser/presentation";
fs.mkdirSync(shots, { recursive: true });
const select = (page, selector, touch) => touch ? page.locator(selector).tap() : page.locator(selector).click();

async function setup(page) {
  await page.evaluate(async () => {
    window.V = { core: await import("./js/core/state.js"), data: await import("./js/core/data.js"),
      cold: await import("./js/scenes/coldopen.js"), vn: await import("./js/vn/engine.js"),
      craft: await import("./js/craft/session.js"), steps: await import("./js/craft/steps.js"),
      result: await import("./js/craft/result.js"), recognition: await import("./js/craft/recognition.js"),
      ui: await import("./js/core/ui.js") };
    V.core.newGame(); V.ui.clearScreen();
  });
}
await sourceStageSuite("ch1-presentation", async check => {
  for (const [device, touch, options] of [["pc", false, { reducedMotion: "reduce" }],
    ["touch", true, { viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true, reducedMotion: "reduce" }]]) {
    await check(`${device}-cold-open`, async page => {
      await setup(page);
      await page.evaluate(async () => { V.before = JSON.stringify(V.core.state); V.previous = V.vn.hooks.onLine; V.scene = V.cold.mountColdOpen(); await V.scene.ready; });
      // 会場の全景（客席・照明・舞台）は描かない。映すのは部屋のモニターに流す録画の手・口元・後ろ姿と煙だけ（COP01〜COP06）
      assert.equal(await page.locator(".co-crowd, .co-beams, .co-stage").count(), 0);
      const scene = page.locator('[data-test="cold-open"]');
      assert.equal(await scene.getAttribute("data-shot"), "room");
      const lines = await page.evaluate(() => V.data.DB.dialogues.ch1_cold_open.lines.map(l => ({ shot: l.shot, text: l.text })));
      // 台本のどの行にも場面の指定があり、台本の並びで再生・停止・巻き戻し・沈黙・消灯をたどる
      const known = await page.evaluate(() => [...V.cold.COLD_OPEN_SHOTS]);
      assert(lines.every(l => l.shot === "out" || known.includes(l.shot)), "every cold-open line names a known shot");
      const order = [...new Set(lines.map(l => l.shot))];
      assert.deepEqual(order, ["room", "play", "hand", "learn", "cheer", "reach", "pause", "rewind", "replay", "loud", "face", "plume", "silent", "off", "out"]);
      // どの大会かは言わない（第4章のネタバレになる）。試合の種類（決勝・四人対戦）も実況しない（#5005）
      assert(!lines.some(l => /世界大会|決勝|四人対戦|4人対戦/.test(l.text)), "the cold open does not name the world final or a four-player match");
      assert(lines.some(l => /リードしている一人に スポットが当たっている/.test(l.text)), "the recording is one person in the lead, under a spotlight");
      assert(lines.some(l => /調整する手元を拾う/.test(l.text)), "the camera picks up the hands adjusting");
      assert(!lines.some(l => /はじめ/.test(l.text)), "the cold open does not name Hajime");
      assert.deepEqual(lines.filter(l => /優勝/.test(l.text)).map(l => l.text), ["……なんで これで優勝したんだ"], "only the doctor's slip may say he won");
      assert(lines.some(l => l.text.startsWith("……失礼")), "the doctor corrects himself");
      assert(!lines.some(l => /なんだよ この煙|誰の前にでも/.test(l.text)), "the old smoke slip and the later catchphrase stay out");
      assert(lines.some(l => l.text === "それでも 覚えさせます この一台を"), "the closing line stays fixed");
      // 引きのスチル（「録画だ」の行まで）→ 録画のカット（トングは手が動く所だけ → 横顔 → 後ろ姿）。どの絵が出るかは shot で決まる（COP06）
      const art = (await scene.getAttribute("data-art")).split(" ").filter(Boolean);
      assert.deepEqual(art.sort(), Object.keys(await page.evaluate(() => V.cold.COLD_OPEN_ART)).sort(), "all cold-open art is in the manifest");
      const cutFor = { room: "still", hand: "tongs", reach: "tongs", replay: "tongs", face: "face", plume: "back", silent: "back" };
      assert(!lines.some(l => /もう一口/.test(l.text)), "the customer's line stays out of the record (paid off in ch4_final)");
      for (const shot of order.filter(s => s !== "out")) {
        await page.evaluate(shot => V.vn.hooks.onLine("ch1_cold_open", V.data.DB.dialogues.ch1_cold_open.lines.find(l => l.shot === shot)), shot);
        assert.equal(await scene.getAttribute("data-shot"), shot);
        const shown = await page.evaluate(() => ({
          feed: +getComputedStyle(document.querySelector(".co-feed")).opacity,
          hand: +getComputedStyle(document.querySelector(".co-hand-close")).opacity,
          state: getComputedStyle(document.querySelector(".co-state"), "::before").content,
          still: +getComputedStyle(document.querySelector(".co-still")).opacity,
          cuts: Object.fromEntries(["tongs", "face", "back"].map(k => [k, +getComputedStyle(document.querySelector(`.co-cut-${k}`)).opacity])),
        }));
        if (cutFor[shot] === "still") assert.equal(shown.still, 1, `${shot}: the wide still is shown`);
        else if (cutFor[shot]) {
          assert.equal(shown.still, 0, `${shot}: the still is gone`);
          for (const [k, v] of Object.entries(shown.cuts)) assert.equal(v, k === cutFor[shot] ? 1 : 0, `${shot}: cut ${k}`);
        } else {
          assert.equal(shown.still, 0, `${shot}: the still is gone`);
          for (const [k, v] of Object.entries(shown.cuts)) assert.equal(v, 0, `${shot}: cut ${k} stays hidden`);
        }
        if (["room", "off"].includes(shot)) assert.equal(shown.feed, 0, `${shot}: the monitor is dark`);
        if (["pause", "rewind"].includes(shot)) assert.equal(shown.state, shot === "pause" ? '"❚❚"' : '"◀◀ REW"');
        if (["room", "hand", "face", "silent"].includes(shot)) await savePortrait(page, { path: `${shots}/${device}-cold-${shot}.png` });
      }
      await page.evaluate(() => V.vn.hooks.onLine("other-scene", { text: "1年前", shot: "out" }));
      assert.equal(await page.locator(".cold-open.out").count(), 0);
      await page.evaluate(() => {
        const line = V.data.DB.dialogues.ch1_cold_open.lines.find(l => l.text?.includes("あの頃 tonariで"));
        if (!line) throw new Error("Missing flashback cue");
        V.vn.hooks.onLine("ch1_cold_open", line);
      });
      assert.equal(await page.locator(".cold-open.out").count(), 1);
      const after = await page.evaluate(() => { V.scene.stop(); return { restored: V.vn.hooks.onLine === V.previous, state: JSON.stringify(V.core.state) === V.before }; });
      assert(after.restored && after.state); await page.waitForTimeout(1000);
      assert.equal(await page.locator(".cold-open").count(), 0);
    }, options);
    await check(`${device}-mix-and-basic-taste`, async page => {
      await setup(page);
      await page.evaluate(async () => {
        V.cs = V.craft.newSession("tutorial"); await V.craft.openBench(V.cs).ready;
        V.running = V.steps.stepMix(V.cs);
      });
      await page.locator('[data-test="mix-plus-double_apple"]').waitFor();
      assert.equal(await page.locator(".bowl-layers").count(), 0);
      assert(await page.locator('[data-test="mix-temperature-preview"]').isVisible());
      await assertParkedThermometer(page, { selected: false });
      assert.match(await page.locator('.mix-temperature-legend').textContent(), /未選択/);
      assert.match(await page.locator('[data-test="mix-taste"]').textContent(), /どんな一服/);
      for (const [id, times] of [["double_apple", 10], ["mint", 2]]) for (let i = 0; i < times; i++) await select(page, `[data-test="mix-plus-${id}"]`, touch);
      await assertFits(page, ".mix-vessel, .mix-footer, .fr-btn");
      if (touch) {
        // スマホの予想札は見出しと3本の棒を出し、下の熟練は札の中を送って読む。
        const taste = page.locator('[data-test="mix-taste"]');
        const viewport = await taste.evaluate(pane => {
          const box = pane.getBoundingClientRect();
          const stage = pane.closest("#stage").getBoundingClientRect();
          const visible = node => {
            const area = node.getBoundingClientRect();
            return area.height > 0 && area.width > 0
              && area.top >= box.top - 1 && area.bottom <= box.bottom + 1
              && area.left >= box.left - 1 && area.right <= box.right + 1;
          };
          const axes = [...pane.querySelectorAll(".flavor-axis")];
          return {
            contained: box.left >= stage.left - 1 && box.right <= stage.right + 1
              && box.top >= stage.top - 1 && box.bottom <= stage.bottom + 1,
            horizontalFit: pane.scrollWidth <= pane.clientWidth + 1,
            scrollable: getComputedStyle(pane).overflowY === "auto" && pane.scrollHeight > pane.clientHeight + 1,
            readable: visible(pane.querySelector(".forecast-caption-title")) && axes.length === 3 && axes.every(visible),
          };
        });
        assert.deepEqual(viewport, { contained: true, horizontalFit: true, scrollable: true, readable: true });
        const summary = taste.locator('[data-test="mix-mastery-summary"]');
        const box = await taste.boundingBox();
        const input = await page.context().newCDPSession(page);
        try {
          const x = box.x + box.width / 2;
          const move = (type, y) => input.send("Input.dispatchTouchEvent", {
            type, touchPoints: y === undefined ? [] : [{ x, y }],
          });
          for (let swipe = 0; swipe < 3; swipe++) {
            const bottom = box.y + box.height - 10;
            await move("touchStart", bottom);
            for (let step = 1; step <= 4; step++) {
              await move("touchMove", bottom - (box.height - 20) * step / 4);
            }
            await move("touchEnd");
          }
        } finally {
          await input.detach();
        }
        await page.waitForFunction(() => {
          const node = document.querySelector('[data-test="mix-mastery-summary"]');
          const pane = node.closest(".mix-taste");
          const box = pane.getBoundingClientRect(), item = node.getBoundingClientRect();
          return pane.scrollTop > 0 && item.top >= box.top - 1 && item.bottom <= box.bottom + 1;
        });
        const mastery = summary.locator("..");
        await summary.tap();
        assert.equal(await mastery.getAttribute("open"), "");
        await summary.tap();
        assert.equal(await mastery.getAttribute("open"), null);
      } else {
        await assertFits(page, ".mix-taste");
      }
      assert.match(await page.locator('[data-test="mix-taste"]').textContent(), /アニス.*ミント/);
      await savePortrait(page, { path: `${shots}/${device}-mix-basic.png` });
      await assertParkedThermometer(page, { selected: true });
      await select(page, '[data-test="mix-ok"]', touch); await page.evaluate(() => V.running);
      await page.evaluate(() => { V.running = V.steps.stepPack(V.cs); });
      await page.locator('[data-test="opt-normal"]').waitFor();
      // #5274 からは配合時に仕上がりを断定しない。詰める場面にも同じ香りの予想を引き継ぐ。
      assert.equal(await page.locator('[data-test="mix-confirmed-taste"]').textContent(), "アニスの香りに ミントがどう重なるかな");
      await select(page, '[data-test="opt-normal"]', touch);
      await select(page, '[data-test="pack-confirm"]', touch); await page.evaluate(() => V.running);
      assert.deepEqual(await page.evaluate(() => V.cs.mix), { double_apple: 10, mint: 2 });
      assert.equal(await page.evaluate(() => V.core.state.flavorStock.double_apple ?? 0), 0);
    }, options);
    await check(`${device}-many-flavors-and-regulation`, async page => {
      await setup(page);
      await page.evaluate(async () => {
        for (const id of ["blueberry", "lemon", "vanilla", "coconut", "mango", "grape"]) { V.core.state.flavors.push(id); V.core.state.flavorStock[id] = 30; }
        V.cs = V.craft.newSession("tournament"); await V.craft.openBench(V.cs).ready; V.running = V.steps.stepMix(V.cs);
      });
      await page.locator('[data-test="mix-plus-lemon"]').waitFor();
      assert(await page.locator('[data-test="mix-temperature-preview"]').isVisible());
      await assertParkedThermometer(page, { selected: false });
      assert.match(await page.locator('.mix-temperature-legend').textContent(), /未選択/);
      await assertFits(page, ".mix-temperature-preview, .mix-temperature, .mix-temperature-legend");
      await assertFits(page, ".mix-vessel, .mix-taste, .mix-footer");
      const list = await page.locator(".mix-list").evaluate(n => ({ scroll: n.scrollHeight > n.clientHeight,
        horizontalFits: n.scrollWidth <= n.clientWidth + 1, overflow: getComputedStyle(n).overflowY }));
      assert(list.scroll && list.horizontalFits && list.overflow === "auto");
      await select(page, '[data-test="mix-plus-grape"]', touch);
      assert.match(await page.locator('[data-test="mix-taste"]').textContent(), /グレープ/);
      for (let i = 0; i < 7; i++) await select(page, '[data-test="mix-plus-grape"]', touch);
      assert(await page.locator('[data-test="mix-ok"]').isDisabled());
      for (let i = 0; i < 2; i++) await select(page, '[data-test="mix-plus-lemon"]', touch);
      assert(!await page.locator('[data-test="mix-ok"]').isDisabled());
      await assertParkedThermometer(page, { selected: true });
      await assertFits(page, ".mix-temperature-preview, .mix-temperature, .mix-temperature-legend");
      await select(page, '[data-test="mix-ok"]', touch); await page.evaluate(() => V.running);
      assert.equal(await page.evaluate(() => V.core.state.flavorStock.grape), 22);
      assert.equal(await page.evaluate(() => V.core.state.flavorStock.lemon), 30); // 課題のレモンは大会支給（オーナー決定 2026-10-28）で私物在庫は減らない。
    }, options);
    await check(`${device}-gift-bowl-leaf-plane`, async page => {
      await setup(page);
      await page.evaluate(async () => {
        V.cs = V.craft.newSession("tutorial"); V.cs.equip.bowl = "suyaki_tsumugi";
        await V.craft.openBench(V.cs).ready; V.running = V.steps.stepMix(V.cs);
      });
      await page.locator('[data-test="mix-plus-double_apple"]').waitFor();
      const bowlImage = () => page.locator(".mix-vessel-art").evaluate(async n => {
        const art = n.querySelector(":scope > .art");
        const source = art.style.backgroundImage.match(/^url\("([^"]+)"\)$/)?.[1];
        if (!source) throw new Error("Gift bowl has no image");
        const image = new Image(); image.src = new URL(source, document.baseURI).href;
        await image.decode();
        const r = art.getBoundingClientRect(), gear = V.data.DB.equipById[V.cs.equip.bowl];
        const leaf = n.querySelector(":scope > .bowl-leaves");
        let overlay = null;
        if (leaf) {
          const leafSource = leaf.style.backgroundImage.match(/^url\("([^"]+)"\)$/)?.[1];
          if (!leafSource) throw new Error("Gift bowl leaves have no image");
          const mask = new Image();
          mask.src = new URL(leafSource, document.baseURI).href;
          await mask.decode();
          const rect = leaf.getBoundingClientRect();
          overlay = { source: mask.src, filter: getComputedStyle(leaf).filter,
            decoded: mask.naturalWidth > 0 && mask.naturalHeight > 0,
            offset: [rect.left - r.left, rect.top - r.top],
            geometry: { width: rect.width, height: rect.height, size: leaf.style.backgroundSize, position: leaf.style.backgroundPosition } };
        }
        const expected = document.createElement("div");
        expected.style.filter = "grayscale(1) sepia(1) saturate(3) hue-rotate(-55deg) brightness(.7) contrast(1.05)"; // つむぎの器はワインレッド（TSG41）
        return { layers: [...n.children].map(child => child.className), overlay, base: document.baseURI, source: image.src,
          decoded: image.naturalWidth > 0 && image.naturalHeight > 0,
          gear: { id: gear.id, family: gear.family, finish: gear.finish },
          filter: art.style.filter, expectedFilter: expected.style.filter,
          geometry: { width: r.width, height: r.height, size: art.style.backgroundSize, position: art.style.backgroundPosition } };
      });
      const empty = await bowlImage();
      await select(page, '[data-test="mix-plus-double_apple"]', touch);
      const packed = await bowlImage();
      // ワインレッドの仕上げは器だけ。蜜の色を保つ葉の面は、詰めた器と切り抜き・位置が一致する。
      assert.deepEqual(empty.layers, ["art"]);
      assert.deepEqual(packed.layers, ["art", "bowl-leaves"]);
      assert.equal(packed.overlay.source, new URL("img/ui/making/bowl_packed_clay_normal_leaves.webp", packed.base).href);
      assert(packed.overlay.decoded);
      assert.equal(packed.overlay.filter, "none");
      const leaf = packed.overlay.geometry;
      assert.equal(leaf.position, packed.geometry.position);
      assert.equal(leaf.size, packed.geometry.size);
      // 中央揃えの端数だけ許容し、器と葉の四辺のズレを画面上で検出する。
      const [dx, dy] = packed.overlay.offset;
      assert([dx, dy, dx + leaf.width - packed.geometry.width, dy + leaf.height - packed.geometry.height]
        .every(delta => Math.abs(delta) < .5), "Gift bowl leaves must stay on the bowl");
      for (const [shown, file] of [[empty, "bowl_empty_clay.webp"], [packed, "bowl_packed_clay_normal.webp"]]) {
        assert.equal(shown.source, new URL(`img/ui/making/${file}`, shown.base).href);
        assert(shown.decoded && shown.geometry.width > 0 && shown.geometry.height > 0);
        assert.deepEqual(shown.gear, { id: "suyaki_tsumugi", family: "straight", finish: "wine" });
        assert.equal(shown.filter, shown.expectedFilter);
      }
      assert.deepEqual(packed.geometry, empty.geometry, "Packed leaves must keep the bowl's crop and dimensions");
      await assertFits(page, ".mix-vessel-art > .art");
      await savePortrait(page, { path: `${shots}/${device}-mix-gift-bowl.png` });
    }, options);
    await check(`${device}-recognition-keeps-votes`, async page => {
      await setup(page);
      await page.evaluate(() => {
        V.cs = { heat: { score: 100 }, holes: { score: 20 }, mix: { double_apple: 10, mint: 2 } };
        V.table = JSON.stringify(V.result.pointTable(1));
        V.running = V.result.showStandings(1, 60, V.cs);
      });
      await page.locator('[data-test="standings-recognition"]').waitFor();
      await assertFits(page, ".sd-recognition");
      assert.match(await page.locator('[data-test="standings-recognition"]').textContent(), /コンロの上で 炭は角まで赤く焼けていた/);
      assert.equal(await page.locator('.sd-row[data-id="hajime"] .sd-points').textContent(), "1pt");
      await page.waitForTimeout(100); await savePortrait(page, { path: `${shots}/${device}-recognition.png` });
      await select(page, '[data-test="standings-next"]', touch);
      await page.evaluate(() => V.running);
      assert(await page.evaluate(() => V.table === JSON.stringify(V.result.pointTable(1))));
    }, options);
  }
});
