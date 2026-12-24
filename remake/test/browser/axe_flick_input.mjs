// 斧投げの「上へスワイプして離す」操作を、マウス・タッチの入力で再現する。
import assert from "node:assert/strict";
const STEPS = 5, DURATION = 80;

/** (x, y) から上へ動かす。rise は移動距離（px）、lean は上への移動に対する横の割合。
 *  duration は動かす間、hold は動かし終えてから離すまでの時間（ms）。 */
export async function flick(page, { x, y, height, touch = false, lean = 0, rise = Math.max(30, height * .16), duration = DURATION, hold = 0 }) {
  // Playwright の偽の時計（page.clock）が入っている間は、入力の時刻も偽の時計の値になる。その時は1歩ごとに時計を同じだけ進める
  const fakeClock = await page.evaluate(() => !/\[native code\]/.test(String(performance.now)));
  const tick = async () => { if (fakeClock) await page.clock.runFor(duration / STEPS); };
  const cdp = await page.context().newCDPSession(page);
  const t0 = Date.now() / 1000, at = i => t0 + duration / 1000 * i / STEPS;
  const point = i => ({ x: x + rise * lean * i / STEPS, y: y - rise * i / STEPS });
  try {
    if (touch) {
      await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ ...point(0), id: 1 }], timestamp: at(0) });
      for (let i = 1; i <= STEPS; i++) { await tick(); await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ ...point(i), id: 1 }], timestamp: at(i) }); }
      await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [], timestamp: at(STEPS) + hold / 1000 });
    } else {
      await cdp.send("Input.dispatchMouseEvent", { type: "mouseMoved", ...point(0), timestamp: at(0) - .05 });
      await cdp.send("Input.dispatchMouseEvent", { type: "mousePressed", ...point(0), button: "left", buttons: 1, clickCount: 1, timestamp: at(0) });
      for (let i = 1; i <= STEPS; i++) { await tick(); await cdp.send("Input.dispatchMouseEvent", { type: "mouseMoved", ...point(i), button: "left", buttons: 1, timestamp: at(i) }); }
      await cdp.send("Input.dispatchMouseEvent", { type: "mouseReleased", ...point(STEPS), button: "left", buttons: 0, clickCount: 1, timestamp: at(STEPS) + hold / 1000 });
    }
  } finally { await cdp.detach(); }
}

/** 画面下のボタンまたは単体版の取っ手から弾く */
export async function flickFromHandle(page, options = {}) {
  const grip = await page.locator('[data-test="axe-pull-handle"]').boundingBox();
  const stage = await page.locator('[data-test="axe-game"]').boundingBox();
  if (!grip || !stage) throw new Error("the actual flick handle and stage must be visible");
  await flick(page, { x: grip.x + grip.width / 2, y: grip.y + grip.height / 2, height: stage.height, ...options });
}

// 同じ狙いを、本編の Canvas と旧単体版の SVG の画面座標に変換する。
// 単体版の的は中心 (330,245)・半径 164。本編は幅 390 に半径 134。
function boardPoint(page, at) {
  return page.locator(".axe-rush .board, .axe-target").evaluate((node, { x, y }) => {
    if (node instanceof SVGElement) {
      const point = new DOMPoint(x, y).matrixTransform(node.getScreenCTM());
      return { x: point.x, y: point.y };
    }
    const rect = node.getBoundingClientRect();
    const scale = rect.width * 134 / (390 * 164);
    return { x: rect.left + rect.width / 2 + (x - 330) * scale, y: rect.top + rect.height / 2 + (y - 245) * scale };
  }, at);
}

// 刺さった判定に加え、手前の Canvas に照準位置の刃が描かれていることも確認する。
export async function assertAxeStuck(page) {
  const game = page.locator('[data-test="axe-game"]');
  assert.equal(await game.getAttribute("data-stuck"), "true", "a valid upward swipe sticks to the board");
  const drawn = await game.evaluate(node => {
    const { aimX, aimY } = node.dataset;
    const ctx = node.querySelector(".board canvas + canvas").getContext("2d");
    const point = new DOMPoint(134 * Number(aimX), 134 * Number(aimY)).matrixTransform(ctx.getTransform());
    return Number.isFinite(point.x + point.y) && ctx.getImageData(point.x, point.y, 1, 1).data[3] > 0;
  });
  assert(drawn, "the embedded edge is visible at the locked aim");
}

/** 的の上の点（的の絵の座標 330,245 が中心）に触れて、そのまま弾く */
export async function flickFromBoard(page, { at = { x: 330, y: 245 }, ...options } = {}) {
  const p = await boardPoint(page, at);
  const stage = await page.locator('[data-test="axe-game"]').boundingBox();
  await flick(page, { ...p, height: stage.height, ...options });
}

/** 2026-11-13: 弾いて投げる操作も、狙いは横→縦の針を的のタップで止める（投げる時だけ上へ弾く）。
 *  choice（またはもう横の工程）から、針が x・y（ゲージの値 0〜1。0.5 が真ん中）に来た所で的をタップして止め、power まで進める。
 *  Playwright の偽の時計の間は、時計を必要なだけ進めてからタップする（偽の時計では待ち合わせが進まないため）。 */
export async function stanceAt(page, { touch = false, x = .5, y = .5 } = {}) {
  const game = page.locator('[data-test="axe-game"]');
  const phase = () => game.getAttribute("data-phase");
  // マキのレッスンの説明（横・縦の止め方）が開いたら、ここで止めて呼んだ側に読ませる
  const coached = () => page.locator('[data-test="axe-coach"]').count().then(n => n > 0);
  const fakeClock = await page.evaluate(() => !/\[native code\]/.test(String(performance.now)));
  // 青の宣言や取り消しに触れないよう、的の右下を使う。
  const corner = () => boardPoint(page, { x: 480, y: 420 });
  let spot = await corner();
  const tap = async () => { if (touch) await page.touchscreen.tap(spot.x, spot.y); else await page.mouse.click(spot.x, spot.y); };
  const waitPhase = value => page.waitForFunction(value => document.querySelector('[data-test="axe-game"]')?.dataset.phase === value, value, fakeClock ? { polling: 50 } : undefined)
    .catch(async error => { if (fakeClock && await phase() === value) return; throw error; });
  async function settle(value) {
    if (!fakeClock) return waitPhase(value);
    for (let i = 0; i < 40 && await phase() !== value; i++) await page.clock.runFor(50);
  }
  if (await coached()) return;
  if (await phase() === "choice") {
    // 直前の操作（「次の投へ」など）から 250ms の取りこぼし防止を越えてから触れる
    if (fakeClock) await page.clock.runFor(300); else await page.waitForTimeout(300);
    // 本編の的は、前の投の寄りから 0.2 秒かけて戻る。動く前の位置を押すと右下の青に当たり、投げずに宣言してしまう
    await page.locator(".axe-rush .lane, .axe-target").evaluate(node =>
      Promise.allSettled(node.getAnimations().filter(a => a instanceof CSSTransition).map(a => a.finished)));
    spot = await corner();
    await tap(); await settle("horizontal");
  }
  for (const [step, value, next] of [["horizontal", x, "vertical"], ["vertical", y, "power"]]) {
    if (await coached()) return;
    if (await phase() !== step) continue;
    await page.evaluate(() => { delete window.__axeStanceTiming; });
    if (fakeClock) {
      await page.clock.runFor(260);
      const now = Number(await game.getAttribute("data-timing"));
      // 針は 0→1 を 1.8 秒で上がり、1→0 を 1.8 秒で下がる。上がる途中で value に届くまで進める
      const wait = now < value ? (value - now) * 1800 : (now - value) * 1800 + 0;
      await page.clock.runFor(Math.max(0, Math.round(wait)));
    } else {
      await page.waitForFunction(({ value }) => {
        const n = document.querySelector('[data-test="axe-game"]');
        const t = Number(n?.dataset.timing), prev = window.__axeStanceTiming ?? t; window.__axeStanceTiming = t;
        return t >= prev && Math.abs(t - value) < .02;
      }, { value }, { polling: "raf" });
    }
    await tap(); await settle(next);
  }
}
