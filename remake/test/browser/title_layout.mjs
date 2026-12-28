// 縦タイトルの入力・旧設定の移行・読み込みエラー。各ケース専用のストレージを使う。
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { portraitOptions, savePortrait } from "./portrait.mjs";
const { chromium } = createRequire(import.meta.url)("playwright");
const { entry: base, readySelector, ...phone } = portraitOptions;
const dir = process.env.ARTIFACT_DIR || ".codex/artifacts/title-layout";
fs.mkdirSync(dir, { recursive: true });
const browser = await chromium.launch({ headless: true, ...(process.env.CHROME_EXECUTABLE_PATH ? { executablePath: process.env.CHROME_EXECUTABLE_PATH } : {}) });
const results = [];
const button = (p, id) => p.locator(`[data-test="${id}"]`);
async function ready(p) {
  await p.locator(readySelector).waitFor({ timeout: 35000 });
  await p.locator("#boot").waitFor({ state: "detached" });
  // 最初の入力がメニュー登場のスキップに使われないようにする。
  await p.locator(".vt-tt-ready").waitFor();
  await portraitOnly(p);
}
async function dialogue(p) {
  await button(p, "vt-text").filter({ hasText: /\S/ }).waitFor({ timeout: 35000 });
  await portraitOnly(p);
}
async function config(p, keyboard = false) {
  const open = button(p, "vt-title-config");
  if (keyboard) {
    await open.focus();
    await p.keyboard.press("Enter");
  } else await open.tap();
  const close = button(p, "sheet-cfg-close");
  await close.waitFor();
  await noDisplaySwitch(p);
  if (keyboard) await close.click(); else await close.tap();
  await ready(p);
}
async function snapshot(p) {
  return p.evaluate(() => Object.fromEntries(Object.keys(localStorage).filter(k => k !== "suien_title_layout").sort().map(k => [k, localStorage.getItem(k)])));
}
async function seed(p) {
  await p.evaluate(async () => {
    const core = await import("./js/core/state.js");
    const s = core.newState(); Object.assign(s, { schema: 14, phase: "daily", day: 6, slot: 1, money: 45678, stamina: 73 });
    s.flags._morning_6 = true; s.flags._lime_tut = 1; s.flags._qa_preserved = "keep";
    s.lovers = ["hiyori"]; s.affinity.hiyori = 66; s.relationshipMemories = ["actually-read"];
    delete s.trpg.club;
    localStorage.setItem(core.SAVE_KEY, JSON.stringify(s));
    localStorage.setItem("suien_remake_slot1", JSON.stringify(s));
    localStorage.setItem("qa_unrelated", "keep");
  });
  await p.reload(); await ready(p);
}

const noDisplaySwitch = async p => {
  assert.equal(await p.locator(".title-layout-toolbar, .title-layout-options, .cfg-title-layout, [data-test^='title-layout-'], [data-test^='game-layout-']").count(), 0,
    "display switch (normal/DS) must not exist anymore");
};
async function portraitOnly(p) {
  assert.equal(await p.locator("body.game-ds, .title-ds-panel, .game-ds-panel, .title[data-layout='ds'], #screen .title-menu").count(), 0);
  assert.deepEqual(await p.evaluate(() => {
    const { look, vtOnly, dsLayout } = document.documentElement.dataset;
    return [look, vtOnly, dsLayout ?? null, document.querySelector("#stage").getClientRects().length];
  }), ["vertical", "on", null, 0]);
  assert.equal(await p.locator("#rotate-hint").isVisible(), false);
  await noDisplaySwitch(p);
}

async function check(name, options, run, setup = null) {
  // 重い端末では CASE_FILTER=<名前の一部> で1ケースずつ流せる（CIは全件）。
  if (process.env.CASE_FILTER && !name.includes(process.env.CASE_FILTER)) return;
  const context = await browser.newContext(options); const p = await context.newPage();
  const errors = []; p.on("pageerror", e => errors.push(e.message));
  try {
    await p.route("**/cloud-save-config.json", route => route.fulfill({ json: {} }));
    if (setup) await setup(p);
    await p.goto(base); await ready(p); await run(p);
    assert.deepEqual(errors, [], "Unexpected browser errors");
    await savePortrait(p, { path: path.join(dir, `${name}.png`) });
    results.push({ name, status: "passed" }); console.log(`PASS: ${name}`);
  } catch (e) {
    results.push({ name, status: "failed", error: e.stack }); console.error(`FAIL: ${name}\n${e.stack}`);
    await savePortrait(p, { path: path.join(dir, `${name}-failed.png`) }).catch(() => {});
  } finally { await context.close(); }
}
const shortPhone = { ...phone, viewport: { width: 320, height: 568 } };
const keyboard = { viewport: phone.viewport };
try {
  for (const [file, loader] of [["confession", "loadConfessionDialogue"], ["lover_events", "loadLoverEvents"]]) {
    const deferred = /\/data\/dialogue\/(?:confession|lover_events)\.json(?:\?|$)/;
    const requests = [];
    let unavailable = true;
    await check(`lazy-${file}-503`, keyboard, async p => {
      assert.deepEqual(requests, [], "the title must not request either romance script");
      await button(p, "vt-title-new").click();
      await dialogue(p);
      assert.deepEqual(requests, [], "the first dialogue must not request either romance script");

      const load = () => p.evaluate(async name => {
        const loadDialogue = (await import("./js/core/data.js"))[name];
        const first = loadDialogue();
        const shared = loadDialogue() === first;
        try { await first; return { shared, loaded: true }; }
        catch (error) { return { shared, loaded: false, outage: error.message.includes("HTTP 503") }; }
      }, loader);
      assert.deepEqual(await load(), { shared: true, loaded: false, outage: true });
      unavailable = false;
      assert.deepEqual(await load(), { shared: true, loaded: true });
      assert.deepEqual(await load(), { shared: true, loaded: true });
      assert.deepEqual(requests.map(url => new URL(url).pathname.split("/").pop()), [`${file}.json`, `${file}.json`]);
    }, async p => {
      p.on("request", request => { if (deferred.test(request.url())) requests.push(request.url()); });
      await p.route(`**/data/dialogue/${file}.json`, route =>
        unavailable ? route.fulfill({ status: 503, body: "Unavailable" }) : route.continue());
    });
  }
  for (const [device, options] of [["keyboard", keyboard], ["phone", shortPhone]]) {
    await check(`${device}-menus-and-reload`, options, async p => {
      await seed(p);
      const before = await snapshot(p);
      const art = p.locator(".vt-tt-art");
      await art.evaluate(img => img.decode());
      const artBefore = await art.getAttribute("src");
      await config(p, device === "keyboard");
      assert.equal(await art.getAttribute("src"), artBefore, "CONFIG must keep the approved original art");
      assert.equal(await p.locator(".vt-tt-item").count(), 5);
      assert.equal(await button(p, "vt-title-continue").isEnabled(), true);
      assert.equal(await button(p, "vt-title-load").count(), 0);
      await savePortrait(p, { path: path.join(dir, `${device}-title.png`) });
      await p.reload(); await ready(p);
      assert.deepEqual(await snapshot(p), before, "reload changed game data");
      await button(p, "vt-title-gallery").click();
      await button(p, "gallery-close").waitFor();
      // 旧セーブの実績をギャラリーで取り込む。アワード台帳だけ増え、セーブの元データは変わらない。
      const { awardsKey, ledger } = await p.evaluate(async () => {
        const { AWARDS_KEY } = await import("./js/core/awards.js");
        return { awardsKey: AWARDS_KEY, ledger: localStorage.getItem(AWARDS_KEY) };
      });
      assert.equal(Object.hasOwn(before, awardsKey), false, "legacy fixture has no award ledger");
      assert.deepEqual(JSON.parse(ledger), {
        version: 1, earned: { first_lover: { at: null }, bond_hiyori: { at: null } }, claimed: {},
      });
      if (device === "phone") {
        const reachable = await p.evaluate(() => {
          const hit = node => {
            const r = node.getBoundingClientRect();
            return node.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2));
          };
          return { close: hit(document.querySelector(".gal-close")),
            noTitleSettings: !document.querySelector(".title-layout-toolbar, .title-layout-options") };
        });
        assert.deepEqual(reachable, { close: true, noTitleSettings: true }, "Gallery close must remain reachable without display settings overlapping");
        await savePortrait(p, { path: path.join(dir, "short-gallery-open.png") });
      }
      await button(p, "gallery-close").click(); await ready(p);
      await button(p, "vt-title-new").click(); await button(p, "vt-cancel-new").click();
      await ready(p);
      assert.deepEqual(await snapshot(p), { ...before, [awardsKey]: ledger }, "opening/cancelling menus changed save");
      assert.equal(await button(p, "vt-title-trpg").count(), 0);
    });
    await check(`${device}-legacy-continue`, options, async p => {
      await seed(p);
      const resume = button(p, "vt-title-continue");
      assert.equal(await resume.getAttribute("aria-current"), "true");
      const notes = p.locator(".vt-tt-note:visible");
      assert.equal(await notes.count(), 1);
      assert.equal(await notes.textContent(), "第1章 DAY 6・夜");
      assert(await notes.evaluate(n => {
        const title = n.parentElement.querySelector(".vt-tt-en");
        const label = title.getBoundingClientRect(), note = n.getBoundingClientRect(), row = n.parentElement.getBoundingClientRect();
        const size = parseFloat(getComputedStyle(n).fontSize);
        return size >= 11 && size < parseFloat(getComputedStyle(title).fontSize)
          && note.top >= label.bottom - 1 && Math.abs(label.left - note.left) < 1
          && note.right <= row.right + .5 && note.bottom <= row.bottom + .5
          && note.height < size * 1.6 && n.scrollWidth <= n.clientWidth;
      }), "章と日付は CONTINUE の下の一行に収まる");
      if (device === "keyboard") {
        await p.keyboard.press("ArrowRight");
        assert.equal(await p.locator("#modal.show").count(), 0);
        assert.equal(await resume.getAttribute("aria-current"), "true");
        await p.keyboard.press("Enter");
      } else await resume.tap();
      await dialogue(p);
      const saved = await p.evaluate(async () => {
        const { state } = await import("./js/core/state.js");
        return { money:state.money, lovers:state.lovers, memory:state.relationshipMemories, marker:state.flags._qa_preserved };
      });
      assert.deepEqual(saved, { money:45678, lovers:["hiyori"], memory:["actually-read"], marker:"keep" });
    });
  }
  // 移行: 以前に DS風（や壊れた値）を選んでいた端末でも、縦画面で開き、古い表示設定だけを消す。セーブは触らない。
  for (const [name, value] of [["ds", "ds"], ["normal", "normal"], ["invalid", "broken"]]) {
    await check(`legacy-${name}-preference-migrates`, phone, async p => {
      await seed(p); const before = await snapshot(p);
      await p.evaluate(v => localStorage.setItem("suien_title_layout", v), value);
      await p.reload(); await ready(p);
      assert.equal(await p.evaluate(() => localStorage.getItem("suien_title_layout")), null, "legacy display preference is removed");
      assert.deepEqual(await snapshot(p), before, "migration must not touch saves or other settings");
      await button(p, "vt-title-continue").tap();
      await dialogue(p);
    });
  }
  // 旧「通常版で開き直す」リンク（?titleLayout=normal）や、ロード予約が残っていてもふつうに開く。
  await check("legacy-recovery-url", phone, async p => {
    await seed(p); const before = await snapshot(p);
    await p.evaluate(() => localStorage.setItem("suien_title_layout", "ds"));
    const url = new URL(base);
    url.searchParams.set("titleLayout", "normal");
    await p.goto(url.href); await ready(p);
    assert.equal(await p.evaluate(() => localStorage.getItem("suien_title_layout")), null);
    assert.deepEqual(await snapshot(p), before);
  });
  // 古い設定の削除が失敗する端末（ストレージ禁止など）でも起動して遊べる。
  for (const operation of ["getItem", "setItem", "removeItem"]) {
    await check(`storage-${operation}-failure`, phone, async p => {
      await config(p);
      await button(p, "vt-title-gallery").tap(); await button(p, "gallery-close").tap();
      await ready(p);
      await button(p, "vt-title-new").tap();
      await dialogue(p);
    }, p => p.addInitScript(operation => {
      localStorage.setItem("suien_title_layout", "ds");
      const original = Storage.prototype[operation];
      Storage.prototype[operation] = function(k, ...args) {
        if (k === "suien_title_layout") throw new DOMException("blocked", "SecurityError");
        return original.call(this, k, ...args);
      };
    }, operation));
  }
  await check("image-failure", phone, async p => {
    assert.equal(await p.locator(".vt-tt-item").count(), 5);
    // 縦タイトルは壊れたロゴを隠し、個人絵の代替に共通背景を試す。メニューはそのまま使える。
    await p.locator(".vt-tt-logo[hidden]").waitFor({ state: "attached" });
    await p.locator('.vt-tt-bg[src*="bg_title"]').waitFor({ state: "attached" });
    await config(p);
  }, p => p.route(/(?:title_arts\/|bg_title|ui_title_logo_rich)/, route => route.fulfill({ status: 200, contentType: "image/png", body: "invalid-image" })));

  for (const options of [phone, shortPhone]) await check(`portrait-menu-${options.viewport.width}`, options, async p => {
    await seed(p);
    // 周回はつづきからにまとめ、斧投げの記録があるときだけ EXTRA が増える。
    for (const record of ["none", "cycle", "extra"]) {
      if (record !== "none") {
        await p.evaluate(async (record) => {
          if (record === "cycle") {
            const meta = await import("./js/core/cycle-meta.js");
            meta.saveCycleMeta({ ...meta.emptyCycleMeta(), unlocked: true });
          } else {
            const extra = await import("./js/core/extra-games.js");
            extra.recordExtraPlay("axe");
          }
        }, record);
        await p.reload(); await ready(p);
      }
      assert.equal(await button(p, "vt-title-next-cycle").count(), 0);
      assert.equal(await button(p, "vt-title-extra").count(), record === "extra" ? 1 : 0);
      const rows = await p.locator(".vt-tt-item").evaluateAll(items => items.map(n => {
        const row = n.getBoundingClientRect(), en = n.querySelector(".vt-tt-en"), ja = n.querySelector(".vt-tt-ja");
        const a = en.getBoundingClientRect(), b = ja.getBoundingClientRect();
        const px = parseFloat(getComputedStyle(ja).fontSize);
        return {
          id: n.dataset.test, height: row.height, top: row.top, bottom: row.bottom,
          reachable: !n.disabled && n.contains(document.elementFromPoint(row.left + row.width / 2, row.top + row.height / 2)),
          subtitle: b.width > 0 && px >= 11 && px < parseFloat(getComputedStyle(en).fontSize) && b.left >= a.right - .5
            && b.top < a.bottom && b.bottom > a.top && b.right <= row.right + .5 && b.bottom <= row.bottom + .5,
        };
      }));
      assert.equal(rows.length, record === "extra" ? 6 : 5);
      assert(rows.every((row, i) => row.reachable && row.subtitle && row.height >= 44 - .5 &&
        row.bottom <= options.viewport.height && row.top >= (rows[i-1]?.bottom ?? 0) - .5), JSON.stringify(rows));
      assert.equal(await p.locator(".title-foot").count(), 0);
    }
    await config(p);
    assert.equal(await button(p, "vt-title-config").getAttribute("aria-current"), "true");
  });

  await check("keyboard-cursor", keyboard, async p => {
    const current = async id => {
      await p.locator(`[data-test="vt-title-${id}"][aria-current="true"]`).waitFor();
      assert.equal(await p.locator(".vt-tt-item[aria-current=true]").count(), 1);
    };
    await current("new");
    assert(await button(p, "vt-title-continue").isDisabled());
    assert.equal(await p.locator(".vt-tt-note:visible").count(), 0);
    // フォーカスを合わせたあと、無効な CONTINUE を飛ばして一巡。矢印で選択行とフォーカスが一緒に動く。
    await button(p, "vt-title-new").focus();
    for (const id of ["gallery", "save-transfer", "config", "new"]) {
      await p.keyboard.press("ArrowDown");
      await current(id);
      assert.equal(await p.evaluate(() => document.activeElement.dataset.test), `vt-title-${id}`);
    }
    await p.keyboard.press("ArrowUp"); await current("config");
    await p.evaluate(() => document.activeElement.blur());
    await p.keyboard.press("Enter");
    await button(p, "sheet-cfg-close").waitFor();
    await p.keyboard.press("ArrowUp");
    await button(p, "sheet-cfg-close").click();
    await ready(p); await current("config");
    await button(p, "vt-title-gallery").hover();
    await current("gallery");
    await p.mouse.move(10, 60); await current("gallery");
  });

  // タイトルから地図、タイトルに戻った後の制作でも旧画面は描画されない。
  await check("real-map-and-craft-return", phone, async p => {
    await p.evaluate(async () => {
      const core = await import("./js/core/state.js");
      const s = core.newGame(); Object.assign(s, { phase: "daily", day: 5, slot: 1 });
      s.flags._vertical_map_tutorial_done = true;
      const map = await import("./js/daily/map.js");
      window.titleScopeQA = { map, pending: map.chooseSpot() };
    });
    await p.locator('.vt-shell[data-scene="map"]').waitFor();
    await portraitOnly(p);
    await p.evaluate(async () => {
      titleScopeQA.map.interruptMap(null); await titleScopeQA.pending;
      const { showTitle } = await import("./js/scenes/title.js"); showTitle();
    });
    await ready(p);
    await p.evaluate(async () => {
      const { openBench, newSession } = await import("./js/craft/session.js");
      const { stepPack } = await import("./js/craft/steps.js");
      const cs = newSession("rehearsal");
      openBench(cs);
      void stepPack(cs);
    });
    await p.locator('.vt-shell[data-scene="craft"]').waitFor();
    await portraitOnly(p);
  });
} finally {
  await browser.close();
  fs.writeFileSync(path.join(dir, "results.json"), JSON.stringify({ base, ref:process.env.TEST_REF || null, results }, null, 2) + "\n");
}
assert(results.length > 0); assert.equal(results.filter(r => r.status === "failed").length, 0);
