// Run serve_preview.py --port 8123 --test-no-cloud-save first. Local, isolated pages only.
const { chromium } = require("playwright");
const fs = require("node:fs");
const path = require("node:path");
const { execFileSync } = require("node:child_process");
const entry = "http://127.0.0.1:8123/remake/?look=vertical";
const study = "/asset_sources/backgrounds/tonari-blender/lighting/room.js";
const out = path.resolve(process.argv[2] || path.join(__dirname, "evidence"));
const modes = ["original", "candidate", "lit"];
const next = '.vt-shell[data-scene="vn"] .vt-next:not([hidden])';
fs.mkdirSync(out, { recursive: true });

async function install(page) {
  // Substitute just the vertical room and the four related shots in this browser.
  await page.route(/\/looks\/vertical\/(frame|object-cuts)\.js(\?.*)?$/, async route => {
    const response = await route.fetch();
    let source = await response.text();
    function change(from, to) {
      if (!source.includes(from)) throw Error("撮影用の差し込み箇所が変更されています " + from);
      source = source.replace(from, to);
    }
    if (response.url().includes("/frame.js")) {
      change('host.append(tonariRoom("tonari-dusk"))', 'study.opening(host)');
      change('layer.append(tonariRoom(interior))', 'study.placeRoom(layer, node.dataset.sceneBg, time)');
      const rain = source.match(/if \(interior && weather.dataset.mode === "indoor"\) \{[\s\S]*?\n    \}/)?.[0];
      if (!rain) throw Error("tonari の雨の処理が変わっています");
      change(rain, 'if (interior && weather.dataset.mode === "indoor") { study.rainOnGlass(layer, rain); return url; }');
    } else {
      // 背景を出してから VN に移るまでの間も、先頭カットと同じ明るさで待つ。
      source += '\nexport function prepareRoom(id) { study.prepare(shots[id]); }';
      change('if (previous?.dataset.object === key) return;',
        'if (study.focusLamp(actors, key)) { previous?.remove(); return; }\n  if (previous?.dataset.object === key) return;');
    }
    await route.fulfill({ response, body: 'import * as study from "' + study + '";\n' + source });
  });
}

async function start(page, id, chapter, script, night = false, reduced = false) {
  await page.goto(entry);
  await page.waitForFunction(() => window.__verticalLook?.scene?.() === "title");
  await page.locator("#boot").waitFor({ state: "detached" });
  await page.waitForFunction(() => !!window.__remake?.DB.dialogues?.tonari_floor_first);
  await page.evaluate(async ({ id, chapter, script, night, reduced }) => {
    const core = await import("./js/core/state.js");
    const s = core.newGame();
    Object.assign(s, { phase: "daily", chapter, day: 5, slot: night ? 1 : 0, weatherSeed: 3 });
    s.met.sumi = s.flags._intro_sumi = true;
    Object.assign(core.config, { textSpeed: 4, bgmVolume: 0, seVolume: 0, voiceBlip: false, reduceShake: reduced });
    document.body.classList.toggle("reduce-shake", reduced);
    document.documentElement.dataset.study = "lit";
    (await import("./js/chapters/ch1.js")).setupHooks();
    const ui = await import("./js/core/ui.js");
    ui.clearScreen();
    const { play } = await import("./js/vn/engine.js");
    if (id === "ch1_opening") {
      void (await import("./js/scenes/tonari-opening.js")).playTonariOpening();
    } else if (script) {
      const data = await (await fetch("../data/dialogue/" + script + ".json")).json();
      const { bgUrl } = await import("./js/core/data.js");
      (await import("./js/looks/vertical/object-cuts.js")).prepareRoom(id);
      await ui.setBg(bgUrl("bg_tonari_inside", night ? "night" : "day"), { instant: true });
      void play(data.dialogues.find(d => d.dialogue_id === id));
    } else void play(id);
  }, { id, chapter, script, night, reduced });
  await page.locator(next).waitFor();
  await page.evaluate(() => document.fonts.ready);
}

async function advance(page, line) {
  const active = () => page.evaluate(async i => (await import("./js/vn/engine.js")).isActiveDialogueLine(i), line);
  for (let i = 0; i < 5 && !await active(); i++) {
    await page.locator(next).waitFor();
    await page.locator('[data-test="vt-a"]').tap();
    await page.waitForTimeout(120);
  }
  await page.locator(next).waitFor();
  if (!await active()) throw Error("会話行を確認できません " + line);
}

async function settle(page, cut = "") {
  await page.waitForFunction(cut => {
    const room = document.querySelector(".vt-bg [data-tonari]");
    const lit = document.documentElement.dataset.study === "lit";
    return room && (room.dataset.cut || "") === cut &&
      (!lit || room.querySelectorAll(".lamp[data-loaded]").length === 7) &&
      (document.documentElement.dataset.study === "original" || room.dataset.ready === "yes");
  }, cut);
  await page.evaluate(async () => {
    const shell = document.querySelector(".vt-shell");
    const layer = shell.querySelector("[data-tonari]");
    const mode = document.documentElement.dataset.study;
    const images = layer.querySelectorAll("img");
    if (layer.classList.contains("vt-bgimg")) {
      const src = layer.querySelector(".study-backdrop").style.backgroundImage;
      const view = layer.dataset.tonari;
      const expected = mode === "original" ? "bg_tonari_inside_" + view + ".webp" :
        view === "day" ? "/render/tonari-day.webp" : "/shops/tonari_inside_" + view + "/portrait.webp";
      if (!src.includes(expected)) throw Error("店内画が一致しません " + src);
    }
    await Promise.all([...images].map(img => img.decode()));
    if (shell.querySelectorAll(".study-plane").length !== 1 || shell.querySelector(".atelier-image, .atelier-step"))
      throw Error("以前の店内画が重なっています");
    if (layer.querySelectorAll(".lamp[data-loaded]").length !== (mode === "lit" ? 7 : 0))
      throw Error("照明が不足または重複しています");
    if (mode === "lit" && layer.dataset.cut !== "tonari-closed" &&
        getComputedStyle(layer.querySelector(".lamp")).visibility !== "visible") throw Error("発光が非表示です");
    for (const a of shell.getAnimations({ subtree: true })) {
      if (document.body.classList.contains("reduce-shake") && a.animationName === "lamp-glow")
        throw Error("揺れ軽減中に明滅しています");
      if (a.effect.getTiming().iterations !== Infinity) continue;
      a.pause();
      // 3 枚の間で呼吸・送り記号・雨・灯りの位相を揃える。
      a.currentTime = 800 + (a.animationName === "lamp-glow" ? a.effect.getTiming().delay : 0);
    }
    await new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done)));
  });
}
const snap = (page, clip) => page.screenshot({ scale: "css", clip });
function save(page, name, panels) {
  const file = name + "-" + page.viewportSize().width + ".webp";
  const tmp = fs.mkdtempSync(path.join(out, ".panels-"));
  try {
    const inputs = panels.map((bytes, i) => {
      const input = path.join(tmp, i + ".png");
      fs.writeFileSync(input, bytes);
      return input;
    });
    const dest = path.join(out, file);
    execFileSync("magick", [...inputs, "+append", "-define", "webp:lossless=true", dest]);
    const width = execFileSync("magick", ["identify", "-format", "%w", dest]);
    if (Number(width) !== page.viewportSize().width * inputs.length) throw Error(file);
  } finally { fs.rmSync(tmp, { recursive: true }); }
  console.log(file);
}

async function rooms(page, reduced = false) {
  await start(page, "tonari_floor_first", 1, null, false, reduced);
  await advance(page, 1);
  await page.locator('.vt-actor.active[data-id="sumi"]:not(.enter)').waitFor();
  await page.waitForTimeout(650);
  await page.addStyleTag({ content: `
    .vt-shell[data-room-only] :is(.vt-actors,.vt-body,.vt-hud) { visibility:hidden!important }
  ` });
  for (const weather of reduced ? ["rain_night"] : ["day", "night", "overcast_day", "overcast_night", "rain_day", "rain_night"]) {
    const talks = [], rooms = [];
    for (const mode of reduced ? ["lit"] : modes) {
      await page.evaluate(async ({ weather, mode, reduced }) => {
        document.querySelector(".vt-shell").toggleAttribute("data-room-only", !reduced);
        const { state } = await import("./js/core/state.js");
        const { setBg } = await import("./js/core/ui.js");
        const { bgUrl } = await import("./js/core/data.js");
        const rain = weather.startsWith("rain");
        state.weatherSeed = rain ? 2 : weather.startsWith("overcast") ? 1 : 3;
        const time = weather.endsWith("night") ? "night" : "day";
        state.slot = time === "night" ? 1 : 0;
        const view = weather.replace("rain", "overcast");
        const url = bgUrl("bg_tonari_inside", time) + "?study=" + mode + "-" + weather;
        if (!url.includes("inside_" + view + ".webp")) throw Error("天気と背景が一致しません " + url);
        document.documentElement.dataset.study = mode;
        const bg = setBg(url, { instant: true });
        await bg;
        if (!bg.isShown() || !(await bg.assetsReady).every(Boolean)) throw Error(url);
      }, { mode, weather, reduced });
      await page.waitForFunction(({ weather, mode }) => {
        const layer = document.querySelector(".vt-bgimg[data-tonari]");
        const amb = document.querySelector(".vt-amb");
        return layer?.dataset.tonari === weather.replace("rain", "overcast") &&
          amb.src.endsWith("?study=" + mode + "-" + weather) &&
          !!layer.querySelector(".vt-weather") === weather.startsWith("rain");
      }, { weather, mode });
      await settle(page);
      await page.evaluate(async () => {
        const amb = document.querySelector(".vt-amb");
        await amb.decode();
        if (amb.naturalWidth !== 1672) throw Error("下部のぼかしが原画と異なります");
        await document.querySelector(".vt-actor.active").decode();
      });
      if (reduced) return snap(page);
      const clip = await page.locator(".vt-pic").boundingBox();
      rooms.push(await snap(page, clip));
      await page.evaluate(() => document.querySelector(".vt-shell").removeAttribute("data-room-only"));
      talks.push(await snap(page));
    }
    save(page, weather + "-room", rooms);
    save(page, weather + "-talk", talks);
  }
}

async function closeUp(page, reduced) {
  await start(page, "ch1_opening", 1, null, false, reduced);
  await settle(page);
  const room = await snap(page);
  await advance(page, 2);
  await settle(page, "light");
  if (await page.locator(".study-opening .atelier-haze").count() !== Number(!reduced)) throw Error("煙");
  await page.waitForTimeout(480);
  const close = await snap(page);
  await advance(page, 4);
  await settle(page);
  if (await page.locator(".atelier-haze").count()) throw Error("煙が残っています");
  if (!reduced) save(page, "ch1", [room, close, await snap(page)]);
  return close;
}

async function opening(page, reduced) {
  await start(page, "ch3_prep_opening", 3, "ch3_departure", false, reduced);
  await settle(page, "lights");
  const stages = [];
  for (const ms of reduced ? [0] : [0, 760, 1230, 1740]) {
    await page.evaluate(({ ms, reduced }) => {
      const layer = document.querySelector('[data-cut="lights"]');
      if (layer.dataset.tonari !== "day") throw Error("朝の店内ではありません");
      const fades = layer.getAnimations({ subtree: true }).filter(a => a.animationName === "tonari-reveal");
      if (fades.length !== (reduced ? 0 : 7)) throw Error("点灯段階 " + fades.length);
      for (const a of fades) { a.pause(); a.currentTime = ms; }
    }, { ms, reduced });
    stages.push(await snap(page));
  }
  if (!reduced) save(page, "ch3", stages);
  await advance(page, 1);
  await settle(page);
  await advance(page, 2);
  await page.locator(".vt-actor.active[data-id=sumi]").waitFor();
  await settle(page);
  return stages.at(-1);
}

async function special(page, id, chapter, script, night) {
  await start(page, id, chapter, script, night);
  await settle(page, night ? "tonari-closed" : "tonari-dusk");
  if (night && await page.locator(".lit:visible").count()) throw Error("消灯中に光が残っています");
  const before = await snap(page);
  await advance(page, 1);
  await settle(page);
  return [before, await snap(page)];
}

async function cuts(page) {
  await closeUp(page, false);
  await opening(page, false);
  save(page, "cuts", [
    ...await special(page, "ch2_shift_talk_one_hose", 2, "ch2_tonari_talks", false),
    ...await special(page, "ch3_prep_farewell", 3, "ch3_departure", true),
  ]);
  save(page, "reduced", [await closeUp(page, true), await opening(page, true), await rooms(page, true)]);
}

async function main() {
  const browser = await chromium.launch({ executablePath: process.env.CHROME_EXECUTABLE_PATH || "/usr/bin/chromium" });
  try {
    console.log(browser.version());
    for (const [width, height] of [[390, 844], [320, 568]]) {
      const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 2,
        isMobile: true, hasTouch: true, serviceWorkers: "block" });
      const errors = [];
      page.on("pageerror", e => errors.push(e.message));
      await install(page);
      await rooms(page);
      await cuts(page);
      if (errors.length) throw Error(errors.join("\n"));
      await page.close();
    }
  } finally { await browser.close(); }
}
main().catch(e => { console.error(e); process.exitCode = 1; });
