// 採用した演出を通常速度で再生。終端の光の打ち切り、チェキの着地/CG受け渡し、入力と幕の後片付けを確認。
// CHROME_EXECUTABLE_PATH=... SHOTS=/tmp/motion-review node remake/test/motion_endings.mjs
import assert from "node:assert/strict";
import fs from "node:fs";
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)("playwright");
const base = process.env.BASE_URL || "http://127.0.0.1:8123/remake/";
const shots = process.env.SHOTS;
if (shots) fs.mkdirSync(shots, { recursive: true });
const browser = await chromium.launch({ headless: true,
  ...(process.env.CHROME_EXECUTABLE_PATH ? { executablePath: process.env.CHROME_EXECUTABLE_PATH } : {}),
});
const errors = [];

async function open(viewport, name, reducedMotion = "no-preference", variant = null) {
  const portrait = viewport.height > viewport.width, trainCase = name.startsWith("train-");
  const context = await browser.newContext({ viewport, reducedMotion,
    ...(shots && (portrait || !trainCase) ? { recordVideo: { dir: shots, size: viewport } } : {}),
  });
  const page = await context.newPage();
  page.on("pageerror", (e) => errors.push(`${name}: ${e.message}`));
  const oldRequests = [];
  if (trainCase) page.on("request", request => {
    if (/\/motions\/train\.js|\/ui\/transitions\/train\//.test(request.url())) oldRequests.push(request.url());
  });
  const url = new URL(base);
  if (variant) url.searchParams.set("movar", variant);
  if (portrait) url.searchParams.set("look", "vertical");
  await page.goto(url.href);
  if (portrait) await page.waitForFunction(() => window.__verticalLook?.scene() === "title");
  else await page.waitForSelector('[data-test="title-new"]');
  await page.evaluate(async () => {
    const core = await import("./js/core/state.js"); core.newGame();
    const ui = await import("./js/core/ui.js");
    const data = await import("./js/core/data.js");
    const motions = await import("./js/core/scene-motions.js");
    const transitions = await import("./js/core/transitions.js");
    window.T = { core, ui, data, motions, transitions };
    document.getElementById("screen").replaceChildren();
    await ui.setBg(data.bgUrl("bg_tonari_inside", "night"), { instant: true });

    // Animationを早送りしない。実際に幕を外す瞬間の、まだ見える光を記録する。
    window.audit = { cutLights: [], penJumps: [], dotLoops: [], mid: [], keys: 0, handoff: null, stalls: 0, penFrameGap: 0 };
    const originalAnimate = Element.prototype.animate;
    Element.prototype.animate = function (...args) {
      const a = originalAnimate.apply(this, args);
      if (this.matches(".mo-ck-dots")) audit.dotLoops.push(a);
      return a;
    };
    const cancel = Animation.prototype.cancel;
    Animation.prototype.cancel = function () {
      const target = this.effect?.target;
      const frames = this.effect?.getKeyframes() || [];
      const timing = this.effect?.getComputedTiming();
      if (target?.closest(".mo") && this.playState === "running" && Number.isFinite(timing?.endTime)
          && frames[0]?.transform?.includes("scale(0)") && frames.at(-1)?.transform?.includes("scale(0)")) {
        const style = getComputedStyle(target);
        const matrix = new DOMMatrix(style.transform);
        if (Math.hypot(matrix.a, matrix.b) > .03 && Number(style.opacity) > .02) {
          audit.cutLights.push({ remaining: timing.endTime - this.currentTime, scale: Math.hypot(matrix.a, matrix.b) });
        }
      }
      return cancel.call(this);
    };
    // コールバックの実行間隔は描画フレームの間隔ではない。重いフレームの後には
    // 別フレームの更新が3ms未満で届くため、rAFのtimestampで同一フレームを判定する。
    let frame = null, penUpdated = false;
    const raf = window.requestAnimationFrame;
    const frameCallback = callback => timestamp => {
      frame = timestamp; penUpdated = false;
      callback(timestamp);
      if (audit.stallPenFrames && penUpdated && audit.stalls < 4) {
        audit.stalls++;
        const until = performance.now() + 80;
        while (performance.now() < until) {} // 実際に描画を落とす。演出の時計は早送りしない。
      }
    };
    window.requestAnimationFrame = callback => raf.call(window, frameCallback(callback));
    // ペンの移動終了と書き出しが同じフレームで高さを変えていないか。
    const previous = new WeakMap();
    const setAttribute = Element.prototype.setAttribute;
    Element.prototype.setAttribute = function (name, value) {
      if (name === "transform" && this.firstElementChild?.getAttribute("d") === "M -8 -48 L -4 -7 Q 0 0 4 -7 L 8 -48 Z") {
        const match = String(value).match(/^translate\([^ ]+ ([^)]+)\)/);
        if (match) {
          const y = Number(match[1]), prev = previous.get(this);
          if (prev && frame !== null && frame === prev.frame && Math.abs(y - prev.y) > 8 && getComputedStyle(this.parentElement).opacity !== "0") {
            audit.penJumps.push(Math.abs(y - prev.y));
          }
          if (prev && frame !== null && prev.frame !== null) audit.penFrameGap = Math.max(audit.penFrameGap, frame - prev.frame);
          previous.set(this, { y, frame }); penUpdated = true;
        }
      }
      return setAttribute.call(this, name, value);
    };
    // 同じ監視を合成フレームでも検査。壁時計を固定し、旧3ms判定の誤検出を再現する。
    window.checkPenAudit = () => {
      const ns = "http://www.w3.org/2000/svg", root = document.createElementNS(ns, "svg");
      const pen = document.createElementNS(ns, "g"), tip = document.createElementNS(ns, "path");
      tip.setAttribute("d", "M -8 -48 L -4 -7 Q 0 0 4 -7 L 8 -48 Z");
      pen.append(tip); root.append(pen); document.body.append(root);
      const now = Object.getOwnPropertyDescriptor(performance, "now");
      Object.defineProperty(performance, "now", { configurable: true, value: () => 1000 });
      const place = (timestamp, y) => frameCallback(() => pen.setAttribute("transform", `translate(0 ${y})`))(timestamp);
      try {
        place(100, -30); place(116.667, -18.182);
        const separateFrames = audit.penJumps.splice(0);
        place(133.333, -30); audit.penJumps.length = 0;
        place(133.333, 0);
        const sameFrame = audit.penJumps.splice(0);
        root.style.opacity = "0"; place(133.333, -30);
        return { separateFrames, sameFrame, hidden: audit.penJumps.splice(0) };
      } finally {
        if (now) Object.defineProperty(performance, "now", now); else delete performance.now;
        root.remove(); frame = null; audit.penFrameGap = 0;
      }
    };
    document.addEventListener("keydown", (e) => { if (e.key === "Enter") audit.keys++; });
  });
  return { context, page, oldRequests };
}

async function checkScene(name, viewport, label, variant = null, stallPenFrames = false) {
  const { context, page } = await open(viewport, `${label}-${name}`, "no-preference", variant);
  try {
    await page.evaluate(stall => { audit.stallPenFrames = stall; }, stallPenFrames);
    await page.evaluate((name) => {
      window.motionDone = false;
      window.motionRun = (async () => {
        const { ui, data, motions, transitions } = T;
        const mid = async () => {
          audit.mid.push(transitions.isCovering());
          // 背景のロードが遅くても幕を先に外さない。
          await new Promise((r) => setTimeout(r, 120));
          await ui.setBg(data.bgUrl("bg_home", "day"));
        };
        if (name === "door") {
          const door = (await import("./js/motions/door.js")).a(document.getElementById("fx"), { x: 1030, y: 410 });
          await door.covered;
          await ui.setBg(data.bgUrl("bg_home", "day"), { instant: true });
          await door.release(); await door.release(); // 二重解放も安全
        } else if (name === "cheki") {
          // 本編と同じshow_cgを使い、モーションの直後にCGが同じ位置へ置かれることを確認。
          const engine = await import("./js/vn/engine.js");
          const previous = engine.hooks.onCg;
          const shown = new Promise((resolve) => {
            engine.hooks.onCg = (id) => { previous?.(id); resolve(); };
          });
          const remove = Element.prototype.remove;
          Element.prototype.remove = function () {
            if (this.matches(".mo-cheki")) {
              const fly = this.querySelector(".mo-ck-fly, .mo-ck-cam > .mo-ck-film");
              const cg = document.querySelector('.vn-cg[data-cg="cg_minto_first_cheki"]');
              const a = fly.getBoundingClientRect(), b = cg.getBoundingClientRect();
              const scale = document.getElementById("stage").getBoundingClientRect().height / 720;
              audit.handoff = { visible: getComputedStyle(cg).opacity, showing: cg.classList.contains("show"),
                left: a.left - (b.left + (1280 - 490 * 993 / 1584) * scale / 2),
                top: a.top - (b.top + 18 * scale), width: a.width - 490 * 993 / 1584 * scale,
                height: a.height - 490 * scale };
            }
            return remove.call(this);
          };
          engine.play({ dialogue_id: "motion_cheki_test", metadata: {}, lines: [
            { type: "show_cg", cg_id: "cg_minto_first_cheki", effect: "cheki" },
            { speaker: "minto", text: "チェキ、できたよ。" },
          ] });
          await shown; engine.hooks.onCg = previous;
        } else if (name === "gift") await motions.giftOpen("suyaki_tsumugi");
        else if (name === "shift") await motions.shiftClose();
        else if (name === "shark") await motions.sharkSwim(mid);
        else if (name === "sketch") await motions.sketchIn(mid, data.bgUrl("bg_home", "day"));
        else if (name.startsWith("dawn-")) await transitions.nightToMorning(document.getElementById("fx"), async () => {
          await mid(); return { fromDay: 3, day: 4, fromLeft: 12, left: 11,
            weather: name.slice(5), sick: name === "dawn-sick" };
        });
        window.motionDone = true;
      })();
    }, name);
    await page.waitForSelector(".mo, .scene-curtain, .tr-dawn");
    await page.keyboard.press("Enter");
    assert.equal(await page.evaluate(() => audit.keys), 0, `${name}: Enter leaked through the motion`);
    await page.waitForFunction(() => window.motionDone, null, { timeout: 45000 });
    await page.evaluate(() => window.motionRun);
    const result = await page.evaluate(() => ({
      ...audit, dotLoops: audit.dotLoops.map((a) => ({ state: a.playState, iterations: a.effect.getTiming().iterations === Infinity })),
      leftovers: document.querySelectorAll(".mo, .scene-curtain, .tr-dawn").length, covering: T.transitions.isCovering(),
    }));
    assert.deepEqual(result.cutLights, [], `${name}: visible twinkles were cut off`);
    assert.deepEqual(result.penJumps, [], `${name}: marker snapped to the paper`);
    if (stallPenFrames) {
      assert.equal(result.stalls, 4, "exercise marker updates with dropped frames");
      assert.ok(result.penFrameGap >= 64, `no dropped marker frame: ${result.penFrameGap}ms`);
    }
    assert.equal(result.leftovers, 0); assert.equal(result.covering, false);
    if (["shark", "sketch"].includes(name) || name.startsWith("dawn-")) assert.deepEqual(result.mid, [true]);
    if (name === "cheki") {
      // 点の模様が流れ続けるのは b だけ（既定の c はみんとの絵柄、a は点なし）
      assert.deepEqual(result.dotLoops, variant === "b" ? [{ state: "idle", iterations: true }] : [], "dots must loop and be canceled at cleanup");
      assert.equal(result.handoff.showing, true); assert.equal(Number(result.handoff.visible), 1);
      for (const k of ["left", "top", "width", "height"]) assert.ok(Math.abs(result.handoff[k]) < 1, `CG jumped at handoff: ${k}`);
    }
    await page.keyboard.press("Enter");
    assert.equal(await page.evaluate(() => audit.keys), 1, `${name}: input stayed blocked after cleanup`);
    if (shots) { await page.waitForTimeout(300); await page.screenshot({ path: `${shots}/${label}-${name}-after.png` }); }
    console.log(`PASS ${label} ${name}`);
  } finally {
    const video = page.video(); await context.close();
    if (shots) await video.saveAs(`${shots}/${label}-${name}.webm`);
  }
}

// 在来線は走行音の間に到着先へ替える。縦の舞台では黒い幕の上に車窓を出し、往復で流れる向きを変える。
async function checkTrains() {
  const tall = { width: 390, height: 844 }, small = { width: 320, height: 568 }, wide = { width: 1280, height: 720 };
  const cases = [
    ["portrait", tall, 0, { from: "home", to: "widehanga" }],
    ["portrait-night", small, 1600, { from: "widehanga", to: "home", tone: "night" }],
    ["portrait-calm", small, 0, { from: "home", to: "widehanga" }, true],
    ["normal", wide, 0],
    ["slow-arrival", wide, 1600],
  ];
  const selectedCases = cases.filter(c => !process.env.TRAIN_CASE_FILTER || c[0] === process.env.TRAIN_CASE_FILTER);
  assert(selectedCases.length, "TRAIN_CASE_FILTER matched no case");
  for (const [name, viewport, delay, route, calm = false] of selectedCases) {
    const { page, context, oldRequests } = await open(viewport, `train-${name}`);
    try {
      await page.evaluate(async ({ delay, route, calm }) => {
        const { SE } = await import("./js/core/audio.js");
        const train = SE.train;
        T.core.state.chapter = 2;
        if (calm) document.body.classList.add("reduce-shake");
        const before = JSON.stringify(T.core.state), start = performance.now();
        const selector = '[data-transition="train-fade"]';
        window.trainAudit = { mid: 0, sound: [], opacity: null, done: false };
        SE.train = seconds => { trainAudit.sound.push(seconds); train(seconds); };
        window.trainRun = T.motions.trainRide(async () => {
          const node = document.querySelector(selector);
          const style = getComputedStyle(node), rect = node.getBoundingClientRect();
          const stage = node.parentElement.getBoundingClientRect();
          Object.assign(trainAudit, {
            mid: trainAudit.mid + 1, opacity: Number(style.opacity), color: style.backgroundColor,
            covering: T.transitions.isCovering(), children: node.childElementCount,
            coversStage: rect.width === stage.width && rect.height === stage.height,
          });
          const arrival = delay && new Promise(resolve => setTimeout(resolve, delay));
          if (route) {
            const car = document.querySelector(`#vt-motion > ${selector} > .local-train`);
            const transform = layer => getComputedStyle(car.querySelector(`.local-train-${layer}`)).transform;
            const x = layer => new DOMMatrixReadOnly(transform(layer)).m41;
            const far = x("skyline"), near = x("near"), cabin = transform("cabin");
            // 通常速度のまま、同じ時間で進んだ実際の距離を比べる。
            await new Promise(resolve => setTimeout(resolve, 240));
            trainAudit.window = {
              tone: car.dataset.tone, to: car.dataset.to,
              far: x("skyline") - far, near: x("near") - near, still: cabin === transform("cabin"),
              visible: getComputedStyle(car).visibility === "visible" && Number(getComputedStyle(car).opacity) > 0,
              full: Math.abs(rect.width - innerWidth) <= 1 && Math.abs(rect.height - innerHeight) <= 1,
            };
          }
          if (arrival) await arrival;
          trainAudit.coveredAtArrival = node.isConnected && Number(getComputedStyle(node).opacity) === 1 && T.transitions.isCovering();
        }, route).then(() => {
          Object.assign(trainAudit, { elapsed: performance.now() - start, done: true,
            unchanged: before === JSON.stringify(T.core.state), overlays: document.querySelectorAll(selector).length,
            coveringAfter: T.transitions.isCovering(),
          });
        }).catch(error => { trainAudit.error = error.message; }).finally(() => { SE.train = train; });
      }, { delay, route, calm });
      await page.waitForFunction(() => window.trainAudit.mid || window.trainAudit.error);
      assert.equal(await page.evaluate(() => trainAudit.error), undefined);
      await page.keyboard.press("Enter");
      assert.equal(await page.evaluate(() => audit.keys), 0);
      if (shots && route) {
        await page.waitForFunction(() => trainAudit.window || trainAudit.error);
        await page.screenshot({ path: `${shots}/train-${name}-covered.png` });
      }
      await page.waitForFunction(() => trainAudit.done || trainAudit.error);
      const { elapsed, window: view, ...result } = await page.evaluate(() => trainAudit);
      assert.deepEqual(result, { mid: 1, sound: [1.34], opacity: 1, color: "rgb(0, 0, 0)", done: true,
        covering: true, children: route ? 1 : 0, coversStage: true, coveredAtArrival: true, unchanged: true, overlays: 0, coveringAfter: false });
      if (route) {
        const { far, near, ...car } = view;
        const direction = route.to === "home" ? 1 : -1;
        assert.deepEqual(car, { tone: route.tone ?? "day", to: route.to, still: calm, visible: true, full: true });
        assert(far * direction > 0 && near * direction > far * direction, `${name}: 遠景 ${far}px、手前 ${near}px`);
        assert.equal(await page.locator("#vt-motion > *").count(), 0);
      }
      assert.deepEqual(oldRequests, []);
      assert(elapsed < 2400 + delay, `${name}: ${elapsed}ms`);
      await page.keyboard.press("Enter");
      assert.equal(await page.evaluate(() => audit.keys), 1);
      if (name === "normal") {
        const policy = await page.evaluate(async () => {
          const { trainPassengers } = await import("./js/motions/train-passengers.js");
          const value = { chapter: 2, day: 17, slot: 0, weatherSeed: 1, flags: {}, met: Object.fromEntries(["samechan", "hiyori", "minto", "adam", "tsumugi", "ageha", "kumicho", "kuraudo", "naru"].map(id => [id, true])) };
          const before = JSON.stringify(value), seen = new Set(), inbound = new Set();
          for (let weatherSeed = 0; weatherSeed < 500; weatherSeed++) {
            seen.add(trainPassengers({ ...value, weatherSeed }, { from: "home", to: "widehanga" }).cameo);
            inbound.add(trainPassengers({ ...value, weatherSeed }, { from: "widehanga", to: "home" }).cameo);
          }
          const selected = trainPassengers(value);
          return { seen: [...seen].filter(Boolean).sort(), inbound: [...inbound].filter(Boolean).sort(),
            invalidRoute: trainPassengers(value, { from: "home", to: "home" }).cameo,
            invalidCity: trainPassengers(value, { from: "other", to: "home" }).cameo,
            unknownInbound: trainPassengers({ ...value, met: {} }, { from: "widehanga", to: "home" }).cameo,
            occasional: seen.has(null), stable: JSON.stringify(selected) === JSON.stringify(trainPassengers(value)),
            chapter1: trainPassengers({ ...value, chapter: 1 }).cameo, unknown: trainPassengers({ ...value, met: {} }).cameo,
            seasonal: trainPassengers({ ...value, flags: { _ch2_halloween_active: true } }).halloween,
            ordinary: selected.halloween, chapter3: trainPassengers({ ...value, chapter: 3, flags: { _ch2_halloween_active: true } }).halloween,
            unchanged: before === JSON.stringify(value) };
        });
        assert.deepEqual(policy, { seen: ["adam", "hiyori", "minto", "samechan", "tsumugi"], inbound: ["ageha", "kumicho", "kuraudo"], invalidRoute: null, invalidCity: null, unknownInbound: null, occasional: true, stable: true,
          chapter1: null, unknown: null, seasonal: true, ordinary: false, chapter3: false, unchanged: true });
      }
      console.log(`PASS train ${name}: ${Math.round(elapsed)}ms, fade/sound/cleanup/save`);
    } finally { await context.close(); }
  }
  if (process.env.TRAIN_CASE_FILTER) return;
  for (const viewport of [tall, wide]) for (const mode of ["skip", "reduced", "turbo", "exception"]) {
    const { page, context, oldRequests } = await open(viewport, `train-${mode}`, mode === "reduced" ? "reduce" : "no-preference");
    try {
      const result = await page.evaluate(async mode => {
        if (mode === "skip") document.body.classList.add("vn-skip");
        if (mode === "turbo") window.__remake.vnTest.turbo = true;
        const { SE } = await import("./js/core/audio.js");
        const sound = [];
        SE.train = seconds => sound.push(seconds);
        let mid = 0, rejected = false, covered, car;
        try { await T.motions.trainRide(() => {
          mid++;
          covered = T.transitions.isCovering();
          car = !!document.querySelector("#vt-motion .local-train");
          if (mode === "exception") throw Error("expected train failure");
        }); }
        catch (e) { if (e.message !== "expected train failure") throw e; rejected = true; }
        return { mid, rejected, covered, car, sound, overlays: document.querySelectorAll('[data-transition="train-fade"], .local-train').length, covering: T.transitions.isCovering() };
      }, mode);
      const played = mode === "skip" || mode === "exception";
      assert.deepEqual(result, { mid: 1, rejected: mode === "exception", covered: played, car: played && viewport === tall,
        sound: played ? [1.34] : [], overlays: 0, covering: false });
      assert.deepEqual(oldRequests, []);
      await page.keyboard.press("Enter");
      assert.equal(await page.evaluate(() => audit.keys), 1);
      console.log(`PASS train ${mode} ${viewport.width}×${viewport.height}`);
    } finally { await context.close(); }
  }
}

// 新幹線(#1059・作り直しの c は TMG58)は電車(#891)と別クラス・別SEの一度きりの演出。往路/復路の行き先の題字・本物の車内の絵・遮蔽・保存不変を確認。
async function checkShinkansen() {
  const cases = [
    ["outbound", { from: "home", to: "tokyo" }, "東京へ"],
    ["inbound", { from: "tokyo", to: "home" }, "地元へ"],
  ];
  for (const [name, options, label] of cases) {
    const { page, context } = await open({ width: 1280, height: 720 }, `shinkansen-${name}`);
    try {
      await page.evaluate(options => {
        window.shnAudit = { mid: 0, opacity: null, done: false, before: JSON.stringify(T.core.state), start: performance.now() };
        window.shnRun = T.motions.shinkansenRide(async () => {
          shnAudit.mid++;
          const node = document.querySelector(".mo-shinkansen");
          shnAudit.opacity = Number(getComputedStyle(node).opacity);
          shnAudit.covering = T.transitions.isCovering();
          document.getElementById("bg").style.backgroundColor = "rgb(9, 7, 19)";
        }, options).then(() => {
          shnAudit.elapsed = performance.now() - shnAudit.start;
          shnAudit.unchanged = shnAudit.before === JSON.stringify(T.core.state);
          shnAudit.done = true;
        });
      }, options);
      await page.waitForFunction(() => window.shnAudit.opacity === 1);
      await page.keyboard.press("Enter");
      const visible = await page.evaluate(() => ({
        title: document.querySelector('.mo-shinkansen [data-test="ride-title"] b')?.textContent,
        car: !!document.querySelector(".mo-shinkansen .mo-shn-car"),
        ride: document.querySelector(".mo-shinkansen").dataset.ride,
        keys: audit.keys,
      }));
      assert.deepEqual(visible, { title: label, car: true, ride: name, keys: 0 });
      if (shots) await page.screenshot({ path: `${shots}/shinkansen-${name}-covered.png` });
      await page.waitForFunction(() => shnAudit.done);
      const result = await page.evaluate(() => ({ ...shnAudit,
        overlays: document.querySelectorAll(".mo-shinkansen").length, coveringAfter: T.transitions.isCovering() }));
      assert.equal(result.mid, 1); assert.equal(result.opacity, 1); assert.equal(result.covering, true);
      assert.equal(result.unchanged, true); assert.equal(result.overlays, 0); assert.equal(result.coveringAfter, false);
      assert(result.elapsed < 4600, `${name}: ${result.elapsed}ms took too long`);
      await page.keyboard.press("Enter"); assert.equal(await page.evaluate(() => audit.keys), 1);
      console.log(`PASS shinkansen ${name}: ${Math.round(result.elapsed)}ms, title/car/cover/cleanup/save`);
    } finally { await context.close(); }
  }
  for (const mode of ["skip", "reduced", "turbo", "exception"]) {
    const { page, context } = await open({ width: 1280, height: 720 }, `shinkansen-${mode}`, mode === "reduced" ? "reduce" : "no-preference");
    try {
      const result = await page.evaluate(async mode => {
        if (mode === "skip") document.body.classList.add("vn-skip");
        if (mode === "turbo") window.__remake.vnTest.turbo = true;
        let mid = 0, rejected = false;
        try { await T.motions.shinkansenRide(() => { mid++; if (mode === "exception") throw Error("expected shinkansen failure"); }); }
        catch (e) { if (e.message !== "expected shinkansen failure") throw e; rejected = true; }
        return { mid, rejected, overlays: document.querySelectorAll(".mo-shinkansen").length, covering: T.transitions.isCovering() };
      }, mode);
      assert.deepEqual(result, { mid: 1, rejected: mode === "exception", overlays: 0, covering: false });
      console.log(`PASS shinkansen ${mode}`);
    } finally { await context.close(); }
  }
}

// 飛行機（作り直しの c・TMG57）: 機内の絵が覆ってから場面を替え、行き先の題字のあと窓へ寄って片付く。
// 配送便は覆わずにふつうの切り替えで替え、題字だけを見せる（見せている間は先へ進ませない）。
async function checkFlights() {
  const cases = [["plane-dubai", "plane", "dubai", "ドバイへ"], ["plane-home", "plane", "home", "日本へ"], ["van-tokyo", "van", "tokyo", "東京へ"], ["van-town", "van", "town", "地元へ"]];
  for (const [name, kind, to, label] of cases) {
    const { page, context } = await open({ width: 1280, height: 720 }, name);
    try {
      await page.evaluate(({ kind, to }) => {
        window.flyAudit = { mid: 0, done: false, title: null, start: performance.now() };
        const ride = kind === "van" ? T.motions.vanRide : T.motions.planeRide;
        window.flyRun = ride(async () => {
          flyAudit.mid++;
          flyAudit.covering = T.transitions.isCovering();
          const node = document.querySelector(".mo-fly");
          flyAudit.opacity = node ? Number(getComputedStyle(node).opacity) : null;
        }, { to }).then(() => {
          flyAudit.elapsed = performance.now() - flyAudit.start;
          flyAudit.done = true;
        });
      }, { kind, to });
      await page.waitForFunction(() => document.querySelector('[data-test="ride-title"]') && Number(getComputedStyle(document.querySelector('[data-test="ride-title"]')).opacity) > 0.9);
      const shown = await page.evaluate(() => document.querySelector('[data-test="ride-title"] b').textContent);
      await page.keyboard.press("Enter");
      await page.waitForFunction(() => flyAudit.done, null, { timeout: 8000 });
      const result = await page.evaluate(() => ({ ...flyAudit, keys: audit.keys, overlays: document.getElementById("fx").children.length, coveringAfter: T.transitions.isCovering() }));
      assert.equal(shown, label);
      assert.equal(result.mid, 1);
      if (kind === "plane") { assert.equal(result.covering, true, `${name}: covered while the scene changes`); assert.equal(result.opacity, 1); }
      else { assert.equal(result.covering, false, `${name}: the van uses the normal scene change`); assert.equal(result.opacity, null); }
      assert.equal(result.keys, 0, `${name}: input waits for the title`);
      assert.equal(result.overlays, 0); assert.equal(result.coveringAfter, false);
      assert(result.elapsed < 5000, `${name}: ${result.elapsed}ms took too long`);
      await page.keyboard.press("Enter"); assert.equal(await page.evaluate(() => audit.keys), 1);
      console.log(`PASS ${name}: ${Math.round(result.elapsed)}ms, title/cover/cleanup`);
    } finally { await context.close(); }
  }
}

// #3813 項目5: 朝のDAYカードの題字（明朝・Suien Name）は、書体が届いてから描く。届く前に描くと数字が代わりのゴシックで出て、
// 届いた途端に明朝へ差し替わり「DAY４からDAY4になった」と見えた。上限までに届かなければ初めからゴシックで描き、後から差し替えない。
// （夜明けの幕の同じ待ちは dawn_numbers.mjs が見る）
async function checkDateType() {
  for (const late of [true, false]) {
    const context = await browser.newContext({ viewport: { width: 1280, height: 720 } });
    const page = await context.newPage();
    page.on("pageerror", (e) => errors.push(`date-type: ${e.message}`));
    let release = () => {};
    if (late) {
      const gate = new Promise((resolve) => { release = resolve; });
      await page.route("**/ZenOldMincho-Name-Bold.woff2*", async (route) => { await gate; await route.continue().catch(() => {}); });
    }
    try {
      await page.goto(base); await page.waitForSelector('[data-test="title-new"]');
      const read = () => page.evaluate(() => {
        const title = document.querySelector(".day-card .dc-title");
        return title && { type: title.closest(".day-card").dataset.type || "", font: getComputedStyle(title).fontFamily,
          mincho: document.fonts.check('700 160px "Suien Name"', "DAY5") };
      });
      await page.evaluate(async () => {
        const ui = await import("./js/core/ui.js");
        window.dayCardDone = false;
        ui.dayCard("DAY 5", "SMOKE CROWN CUP まで あと 9日", { ms: 4000 }).then(() => { window.dayCardDone = true; });
      });
      await page.waitForSelector(".day-card");
      const shown = await read();
      if (late) {
        assert.equal(shown.type, "plain", "明朝が間に合わない題字は本文の書体で描く");
        assert.match(shown.font, /^"Suien Gothic"/);
        release();
        await page.waitForFunction(() => [...document.fonts].some((f) => f.family.includes("Suien Name") && f.status === "loaded"), null, { timeout: 15000 });
        const after = await read();
        assert(after, "題字がまだ出ている間に確かめる");
        assert.deepEqual({ type: after.type, font: after.font }, { type: shown.type, font: shown.font }, "明朝が後から届いても、出ている題字は差し替えない");
      } else {
        assert.equal(shown.type, "", "明朝が届いた題字はそのまま明朝");
        assert.match(shown.font, /^"Suien Name"/);
        assert.equal(shown.mincho, true, "明朝を読んでから描く");
      }
      await page.waitForFunction(() => window.dayCardDone, null, { timeout: 15000 });
      console.log(`PASS day card type: ${late ? "late font is drawn plain from the start and not swapped" : "drawn in the loaded mincho"}`);
    } finally { release(); await context.close(); }
  }
}

// #3813 項目4: バイトの終わりの吊り札（採用の c）は画面の真ん中に出す（オーナー「もっと下げて真ん中に出したい」）。
// 板（絵 1536×1024 の y419〜994）の中心が舞台の高さの真ん中（720 の 360px）に止まり、下りてくる前は絵の下端（y996）まで画面の上に隠れている。
async function checkShiftSign() {
  for (const [label, viewport, brief] of [["desktop", { width: 1280, height: 720 }, false], ["desktop-brief", { width: 1280, height: 720 }, true], ["mobile", { width: 844, height: 390 }, false]]) {
    const { page, context } = await open(viewport, `shift-sign-${label}`);
    try {
      const sign = await page.evaluate(async (brief) => {
        const marks = [];
        const stageBox = (node) => {
          const stage = document.getElementById("stage").getBoundingClientRect(), k = stage.height / 720, r = node.getBoundingClientRect();
          return { top: (r.top - stage.top) / k, height: r.height / k };
        };
        const animate = Element.prototype.animate;
        Element.prototype.animate = function (...args) {
          const a = animate.apply(this, args);
          // 1つ目＝下りてくる動きの始まり、2つ目＝戻る動きの始まり（止まっていた位置）。どちらも最初のコマで測る
          if (this.classList?.contains("mo-shop-sign")) { a.currentTime = 0; marks.push(stageBox(this)); }
          return a;
        };
        try { await (await import("./js/motions/shift.js")).c({ brief }); } finally { Element.prototype.animate = animate; }
        return marks;
      }, brief);
      assert.equal(sign.length, 2, `${label}: 札は1回下りて1回戻る`);
      const [start, settled] = sign;
      const boardCenter = settled.top + settled.height * (419 + 994) / 2048;
      assert(Math.abs(boardCenter - 360) <= 4, `${label}: 札の板は画面の高さの真ん中 ${JSON.stringify(sign)}`);
      assert(start.top + start.height * 996 / 1024 <= 0, `${label}: 下りてくる前の札は画面の外 ${JSON.stringify(sign)}`);
      console.log(`PASS shift sign ${label}: board centre ${boardCenter.toFixed(1)}px, starts off-screen`);
    } finally { await context.close(); }
  }
}

try {
  await checkTrains();
  if (!process.argv.includes("--train-only")) {
  await checkShinkansen();
  await checkFlights();
  const desktop = { width: 1280, height: 720 }, mobile = { width: 844, height: 390 };
  const { page: auditPage, context: auditContext } = await open(desktop, "pen-audit");
  try {
    assert.deepEqual(await auditPage.evaluate(() => checkPenAudit()), { separateFrames: [], sameFrame: [30], hidden: [] });
    console.log("PASS marker audit: separate frames, same-frame snap, hidden pen");
  } finally { await auditContext.close(); }
  const alternatesOnly = process.argv.includes("--alternates-only");
  if (!alternatesOnly) { await checkDateType(); await checkShiftSign(); }
  if (!alternatesOnly) {
    for (const name of ["door", "cheki", "gift", "shift", "shark", "sketch", "dawn-sun", "dawn-cloud", "dawn-rain", "dawn-sick"]) await checkScene(name, desktop, "desktop");
    for (const name of ["door", "cheki", "gift", "shift", "shark", "sketch", "dawn-rain"]) await checkScene(name, mobile, "mobile");
  }
  // 共通のペン・finish()を使う別案も確認（採用の変更はしない）。
  await checkScene("cheki", desktop, "alternate-a", "a");
  await checkScene("cheki", desktop, "alternate-b", "b");
  await checkScene("gift", desktop, "alternate-b", "b");
  await checkScene("cheki", desktop, "dropped-frames", null, true);
  // 動きを減らす設定だけ演出を省く。SKIP中は一度きりの演出を最後まで再生し（#1081 H05）、チェキは会話のCGを受け渡す。
  for (const reduced of [false, true]) {
    const { page, context } = await open(desktop, reduced ? "reduced" : "skip", reduced ? "reduce" : "no-preference");
    try {
      const result = await page.evaluate(async (reduced) => {
        if (!reduced) document.body.classList.add("vn-skip");
        let mid = 0, placed = 0, played = 0;
        const watch = () => { played = Math.max(played, document.querySelectorAll("#fx .mo").length); };
        const timer = setInterval(watch, 16); // 演出中に実際の層が出たか（省略なら一度も出ない）
        await T.motions.chekiShot(T.data.cgUrl("cg_minto_first_cheki"), () => placed++);
        await T.motions.giftOpen("suyaki_tsumugi"); await T.motions.shiftClose();
        await T.motions.sharkSwim(() => mid++);
        await T.motions.sketchIn(() => mid++, T.data.bgUrl("bg_home", "day"));
        clearInterval(timer);
        return { mid, placed, played, overlays: document.getElementById("fx").children.length, covering: T.transitions.isCovering() };
      }, reduced);
      // reduced: 全演出を省き mid だけ呼ぶ（placed 0・層は出ない）。skip: 全演出を再生しチェキのCGも置く（placed 1・層が出る）。
      assert.deepEqual({ mid: result.mid, placed: result.placed, overlays: result.overlays, covering: result.covering },
        { mid: 2, placed: reduced ? 0 : 1, overlays: 0, covering: false });
      assert.equal(result.played >= 1, !reduced, `${reduced ? "reduced" : "skip"}: 演出の層の有無が想定と違う`);
      console.log(`PASS ${reduced ? "reduced motion" : "skip"}`);
    } finally { await context.close(); }
  }
  // 途中で例外が出た場合もループと入力抑止を残さない。
  const { page, context } = await open(desktop, "exception");
  try {
    const result = await page.evaluate(async () => {
      const { stagePlay } = await import("./js/motions/stage.js"); let animation;
      try { await stagePlay("test", async (node) => {
        animation = node.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 1000, iterations: Infinity });
        throw new Error("expected test failure");
      }, { cover: true }); } catch (e) { if (e.message !== "expected test failure") throw e; }
      return { state: animation.playState, covering: T.transitions.isCovering(), overlays: document.getElementById("fx").children.length };
    });
    assert.deepEqual(result, { state: "idle", covering: false, overlays: 0 });
    await page.keyboard.press("Enter"); assert.equal(await page.evaluate(() => audit.keys), 1);
    console.log("PASS exception cleanup");
  } finally { await context.close(); }
  assert.deepEqual(errors, []);
  console.log(`PASS motion endings: ${alternatesOnly ? 4 : 23} normal-speed scenes (including dropped frames), marker audit, skip/reduced motion, CG handoff and exception cleanup; browser errors 0`);
  }
  assert.deepEqual(errors, []);
} finally { await browser.close(); }
