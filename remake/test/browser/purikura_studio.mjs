// 2回目からのプリクラを、実際の縦専用画面でスタートから受け取りまで操作する。
// おまかせ・描き直し・ギャラリーを含め、料金と写真の記録は最後の受け取りで一度だけ確定する。
import assert from "node:assert/strict";
import { suite, baseURL } from "./support.mjs";

const t = (id) => `[data-test="${id}"]`;
const TALL = {
  pageEntry: `${baseURL}${baseURL.includes("?") ? "&" : "?"}look=vertical&verticalOnly=1`, pageReadySelector: t("vt-title-new"),
  viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true,
};
const SHORT = { ...TALL, viewport: { width: 320, height: 568 } };
const CG = "cg_purikura_ageha_gyarupi";

const openStudio = (page, opts = {}) => page.evaluate(async ({ cg, opts }) => {
  const { purikuraKey } = await import("./js/core/purikura-data.js");
  window.__booth = new AbortController();
  window.__pks = import("./js/daily/purikura-studio.js").then((m) => m.openPurikuraStudio({
    photo: purikuraKey(cg), title: "今日のプリクラ", signal: window.__booth.signal, ...opts,
  }));
}, { cg: CG, opts });
const inside = (box, area, slack = 1) => box && box.x >= area.x - slack && box.y >= area.y - slack
  && box.x + box.width <= area.x + area.width + slack && box.y + box.height <= area.y + area.height + slack;

async function assertPortrait(page, ...ids) {
  const root = page.locator(`#vt-motion > ${t("pks")}`);
  await root.waitFor();
  assert.match(await root.getAttribute("class"), /\btall\b/);
  assert.equal(await page.locator(t("pks")).count(), 1);
  assert.equal(await page.locator("#stage .pks, #stage .purikura-photo").count(), 0, "横の舞台にプリクラを作らない");
  assert.deepEqual(await page.locator("#stage").evaluate(node => [node.getClientRects().length, node.getAnimations({ subtree: true }).length]), [0, 0], "背後の舞台は停止したまま");
  const screen = { x: 0, y: 0, ...page.viewportSize() };
  for (const id of ids) {
    assert(inside(await page.locator(t(id)).boundingBox(), screen), `${id} が画面に収まる`);
  }
  assert(await root.evaluate(n => n.scrollWidth <= n.clientWidth + 1), "横にはみ出さない");
}

async function shoot(page) {
  await page.locator(t("pks-shoot")).tap();
  await page.locator(t("pks-countdown")).waitFor();
  assert.equal(await page.locator(t("pks-timer")).isVisible(), false, "撮影中は落書きの時間を使わない");
  await page.locator(t("pks-timer")).waitFor();
  assert.equal(await page.locator(t("pks-title")).textContent(), "らくがきタイム♪");
  assert.equal(await page.locator(t("pks-view-top")).getAttribute("aria-checked"), "true", "撮影後は1コマ目が開く");
  assert.equal(await page.locator(t("pks-tab-pen")).getAttribute("aria-selected"), "true");
  assert.equal(await page.locator(t("pks")).getAttribute("data-shelf"), "closed");
  const box = await page.locator(t("pks-photo")).boundingBox();
  assert(box.width >= page.viewportSize().width * 0.85, `最初から1コマを画面幅いっぱいに表示 ${JSON.stringify(box)}`);
  assert.match(await page.locator(t("pks-timer")).textContent(), /のこり(120|119)秒/, "らくがきタイムの残り時間");
}

// pointer イベントを直接生成せず、ブラウザの指の移動とスクロールの判定を通す。
async function gesture(page, move) {
  const cdp = await page.context().newCDPSession(page);
  const send = (type, ...touchPoints) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints });
  try {
    await move(send);
    // 線の終端で指を止めてから離す。高速移動のまま離すと Chromium がフリックとみなし、次のタップの click を送らない。
    await page.waitForTimeout(150);
    await send("touchEnd");
  } finally { await cdp.detach(); }
}
async function drag(page, points) {
  await gesture(page, async send => {
    await send("touchStart", points[0]);
    for (const point of points.slice(1)) await send("touchMove", point);
  });
}
async function dragItem(page, index, dx, dy) {
  const box = await page.locator(`${t("pks-layer")} .pkd-item[data-index="${index}"]`).boundingBox();
  const x = box.x + box.width / 2, y = box.y + box.height / 2;
  await drag(page, Array.from({ length: 7 }, (_, i) => ({ x: x + dx * i / 6, y: y + dy * i / 6 })));
}
async function drawLine(page) {
  const box = await page.locator(t("pks-photo")).boundingBox();
  await drag(page, Array.from({ length: 13 }, (_, i) => ({
    x: box.x + box.width * (0.2 + i * 0.05), y: box.y + box.height * (0.7 + (i % 2) * 0.03),
  })));
}

// 2本の指で広げてから同じ向きに動かし、離した後は指1本で描く。
async function pinchAndDraw(page) {
  const photo = page.locator(t("pks-photo"));
  const zoom = async () => Number(await photo.getAttribute("data-zoom"));
  const strokes = page.locator(`${t("pks-layer")} .pkd-stroke`);
  await page.locator(t("pks-expand")).tap();
  await assertPortrait(page, "pks-eraser", "pks-zoom-in", "pks-zoom-out", "pks-expand");
  await page.locator(t("pks-zoom-in")).tap();
  assert(await zoom() > 1);
  await page.locator(t("pks-zoom-out")).tap();
  assert.equal(await zoom(), 1);
  await page.locator(t("pks-expand")).tap();
  assert.equal(await page.locator(t("pks-expand")).getAttribute("aria-pressed"), "false");
  const box = await photo.boundingBox();
  const cx = box.x + box.width / 2, cy = box.y + box.height / 2;
  const fingers = (scale, dx = 0) => [-1, 1].map((sign, id) => ({
    x: cx + dx + sign * scale * box.width * 0.12, y: cy, id: id + 1,
  }));
  await gesture(page, async send => {
    await send("touchStart", fingers(1)[0]);
    // 先に置いた指が少し動いてペンが入力をつかんだ後でも、拡大に切り替わる。
    await send("touchMove", fingers(1, 2)[0]);
    await send("touchStart", ...fingers(1));
    for (let i = 1; i <= 6; i++) await send("touchMove", ...fingers(1 + i / 6));
    const enlarged = await photo.boundingBox();
    assert(enlarged.width > box.width * 1.5 && await zoom() > 1.5, "2本指で写真だけを拡大できる");
    for (let i = 1; i <= 5; i++) await send("touchMove", ...fingers(2, i * 6));
  });
  const moved = await photo.boundingBox();
  assert(moved.x + moved.width / 2 > cx + 15, "2本指で拡大中の写真を動かせる");
  assert.equal(await strokes.count(), 0, "拡大・移動では点も線も残らない");
  await drag(page, Array.from({ length: 9 }, (_, i) => ({ x: cx - 40 + 10 * i, y: cy + 25 })));
  assert.equal(await strokes.count(), 1, "指を離した後は1本指で描ける");
  const line = await strokes.locator("path").first().evaluate(path => {
    const rect = path.getBoundingClientRect();
    return [rect.left, rect.right, rect.top];
  });
  assert(line.every((v, i) => Math.abs(v - [cx - 40, cx + 40, cy + 25][i]) < 5), "拡大・移動後も指先に線が出る");
  await page.locator(t("pks-view-bottom")).tap();
  assert.equal(await zoom(), 1, "コマを切り替えると拡大率が戻る");
  await page.locator(t("pks-view-whole")).tap();
}

await suite("purikura-studio", async (check) => {
  await check("portrait-studio-text-stamp-pen", async (page) => {
    await page.waitForFunction(() => window.__verticalLook?.scene?.() === "title", null, { timeout: 20000 });
    await openStudio(page, { owned: ["home_rig_pro"] });
    await assertPortrait(page, "pks-start", "pks-auto");
    await page.locator(t("pks-start")).tap();
    await assertPortrait(page, "pks-photo", "pks-bg-pink", "pks-bg-neon", "pks-shoot");
    assert.equal(await page.locator(t("pks-tab-pen")).isVisible(), false, "撮影より先にペンを出さない");

    // 背景: 「背景をえらんでね♪」から。2コマともヒョウ柄 → 下のコマだけキラキラ。抜いた写真の後ろに、コマごとの柄が敷かれる
    assert.equal(await page.locator(t("pks-title")).textContent(), "背景をえらんでね♪");
    assert.equal(await page.locator(t("pks-timer")).isVisible(), false, "背景を選んでいる間は時間を数えない");
    assert.match(await page.locator(`${t("pks-photo")} img.pks-shot`).getAttribute("src"), /purikura-key\/cg_purikura_ageha_gyarupi\.webp$/);
    for (const id of ["pks-bg-target-top", "pks-bg-leopard"]) {
      const box = await page.locator(t(id)).boundingBox();
      assert(box.height >= 32 && box.width >= 32, `${id} は指で押せる大きさ ${JSON.stringify(box)}`);
    }
    await page.locator(t("pks-bg-leopard")).click();
    await page.locator(t("pks-bg-target-bottom")).click();
    await page.locator(t("pks-bg-sparkle")).click();
    assert.equal(await page.locator(`${t("pks-bg-sparkle")}[aria-checked="true"]`).count(), 1, "選んだ柄に印");
    assert.equal(await page.locator(`${t("pks-photo")} .pkd-backdrop > rect`).count() >= 2, true, "コマの背景が敷かれる");
    const order = await page.locator(t("pks-photo")).evaluate((n) => [...n.children].map((c) => c.getAttribute("class")));
    assert.deepEqual(order, ["pkd-backdrop", "pks-shot", "pks-layer"], "下から 背景 → 抜いた写真 → 落書き");

    assert.equal(await page.locator(t("pks-bg-flavor-double-apple")).count(), 1, "既存のフレーバー背景を選べる");
    await shoot(page);
    await assertPortrait(page, "pks-photo", "pks-tab-text", "pks-done", "pks-auto", "pks-undo", "pks-redo");
    const screen = { x: 0, y: 0, ...page.viewportSize() };

    await page.locator(t("pks-tab-rig")).tap();
    await page.locator(t("pks-rig")).selectOption("home_rig_pro");
    assert.match(await page.locator(`${t("pks-layer")} .pkd-rig`).getAttribute("href"), /shisha_home_pro/);

    // もじ: キーボードで入れて Enter で置く。書体・色・ふちは、置いた文字にもそのまま効く
    await page.locator(t("pks-tab-text")).click();
    await assertPortrait(page, "pks-input", "pks-place-text", "pks-timer");
    for (const id of ["pks-tab-stamp", "pks-place-text", "pks-done", "pks-font-mincho", "pks-text-color-blue"]) {
      const box = await page.locator(t(id)).boundingBox();
      assert(box.height >= 32 && box.width >= 32, `${id} は指で押せる大きさ ${JSON.stringify(box)}`);
    }
    await page.locator(t("pks-input")).fill("うちら最高");
    await page.locator(t("pks-input")).press("Enter");
    await page.locator(`${t("pks-layer")} .pkd-text`).waitFor();
    await page.locator(t("pks-edit-text")).tap();
    assert.equal(await page.locator(t("pks-input")).inputValue(), "うちら最高");
    await page.locator(t("pks-input")).fill("うちら最強");
    await page.locator(t("pks-place-text")).tap();
    assert.equal(await page.locator(`${t("pks-layer")} .pkd-text`).count(), 1, "文字を増やさず書き直せる");
    assert.equal(await page.locator(`${t("pks-layer")} .pkd-text text`).last().textContent(), "うちら最強");
    assert.equal(await page.locator(t("pks-selbar")).isVisible(), true, "置いた文字を選んで、大きさ・傾き・消すが出る");
    await page.locator(t("pks-tab-text")).tap();
    await page.locator(t("pks-font-mincho")).click();
    await page.locator(t("pks-text-color-blue")).click();
    await page.locator(t("pks-edge-black")).click();
    await page.locator(t("pks-size")).fill("1.6");

    // スタンプ: 置いて、指でずらす。もう1つ置いて消す
    await page.locator(t("pks-tab-stamp")).click();
    await page.locator(t("pks-stamp-heart")).click();
    assert.equal(await page.locator(t("pks")).getAttribute("data-shelf"), "closed");
    await page.locator(t("pks-tab-stamp")).tap();
    await page.locator(t("pks-stamp-color-purple")).tap();
    await page.locator(t("pks-tab-stamp")).tap();
    const heartItem = page.locator(`${t("pks-layer")} .pkd-item[data-index="1"]`);
    const before = await heartItem.boundingBox();
    await dragItem(page, 1, 40, -30);
    const after = await heartItem.boundingBox();
    assert(after.x > before.x + 25 && after.y < before.y - 15, "指に合わせてスタンプが動く");
    await page.locator(t("pks-tab-stamp")).tap();
    await page.locator(t("pks-stamp-bowl")).click();
    assert.match(await page.locator(`${t("pks-layer")} .pkd-item[data-index="2"] image`).getAttribute("href"), /lotos_hagal/);
    assert.equal(await page.locator(`${t("pks-layer")} .pkd-item`).count(), 3);
    await page.locator(t("pks-remove")).click();
    assert.equal(await page.locator(`${t("pks-layer")} .pkd-item`).count(), 2, "選んだスタンプを消せる");

    // 道具棚を開いた状態でコマを切り替え、追加したスタンプは表示中のコマに置く。
    await page.locator(t("pks-tab-stamp")).tap();
    await page.locator(t("pks-view-whole")).click();
    const whole = await page.locator(t("pks-photo")).boundingBox();
    await page.locator(t("pks-view-top")).click();
    const enlarged = await page.locator(t("pks-photo")).boundingBox();
    assert(enlarged.width > whole.width * 1.2 && inside(enlarged, screen), "上を拡大すると写真が広くなる");
    assert.equal(await page.locator(t("pks-stamp-cat-character")).textContent(), "スペシャル");
    await page.locator(t("pks-stamp-cat-cute")).click();
    await page.locator(t("pks-stamp-hiyori-parasol")).click();
    const added = await page.locator(`${t("pks-layer")} .pkd-item[data-index="2"]`).boundingBox();
    assert(inside(added, await page.locator(t("pks-photo")).boundingBox()), "拡大中のコマにパラソルを置ける");
    await page.locator(t("pks-size")).fill("4");
    assert.match(await page.locator(t("pks-selbar")).textContent(), /400%/);
    await page.locator(t("pks-remove")).click();
    await page.locator(t("pks-view-whole")).click();

    // ペン: なぞって描く。1つ戻すと消え、もう一度描ける
    await page.locator(t("pks-tab-pen")).click();
    await page.locator(t("pks-tab-pen")).click();
    await drawLine(page);
    assert.equal(await page.locator(`${t("pks-layer")} .pkd-stroke`).count(), 1);
    await page.locator(t("pks-undo")).tap();
    assert.equal(await page.locator(`${t("pks-layer")} .pkd-stroke`).count(), 0, "1つ戻すと線が消える");
    await page.locator(t("pks-redo")).tap();
    assert.equal(await page.locator(`${t("pks-layer")} .pkd-stroke`).count(), 1, "戻した線をやり直せる");
    await page.locator(t("pks-tab-pen")).tap();
    await page.locator(t("pks-eraser")).tap();
    await drawLine(page);
    assert.equal(await page.locator(`${t("pks-layer")} .pkd-stroke`).count(), 0, "消しゴムで線を消せる");
    assert.equal(await page.locator(`${t("pks-layer")} .pkd-item`).count(), 2, "文字とスタンプは残る");
    await page.locator(t("pks-tab-pen")).tap();
    await page.locator(t("pks-eraser")).tap();
    await page.locator(t("pks-tab-pen")).tap();
    await page.locator(t("pks-pen-color-yellow")).click();
    assert.equal(await page.locator(t("pks")).getAttribute("data-shelf"), "closed");
    await page.locator(t("pks-tab-pen")).tap();
    await page.locator(t("pks-pen-xl")).click();
    await page.locator(t("pks-view-bottom")).click();
    await drawLine(page);

    await page.locator(t("pks-done")).click();
    await assertPortrait(page, "purikura-photo", "purikura-receive", "purikura-doodle-self");
    assert.equal(await page.locator(t("pks-photo")).getAttribute("data-view"), "whole", "印刷時は2コマ全体に戻る");
    await page.locator(t("purikura-receive")).tap();
    await page.locator(t("pks-print")).waitFor();
    const copies = page.locator(".pks-print .pks-strip");
    assert.equal(await copies.count(), 2, "半分こする左右にそれぞれのシール");
    for (const copy of await copies.all()) {
      assert.equal(await copy.locator(".pkd-stroke").count(), 1);
      assert.equal(await copy.locator(".pkd-text text").last().textContent(), "うちら最強");
      assert.equal(await copy.locator(".pkd-stamp").count(), 1);
    }
    const ids = await copies.locator("[id]").evaluateAll(nodes => nodes.map(n => n.id));
    assert.equal(new Set(ids).size, ids.length, "左右で背景のSVG参照を共有しない");
    const doodle = await page.evaluate(() => window.__pks);
    assert.equal(doodle.v, 1);
    assert.equal(doodle.rig, "home_rig_pro", "持ち込んだ台が印刷した写真に残る");
    assert.deepEqual(doodle.bg, ["leopard", "sparkle"], "コマごとの背景が残る");
    const [text, heart] = doodle.items;
    assert.deepEqual([text.t, text.text, text.f, text.c, text.e, text.s], ["text", "うちら最強", "mincho", "blue", "black", 1.6], "文字の書体・色・ふち・大きさ");
    assert.equal(heart.id, "heart");
    assert.equal(heart.c, "purple", "選んだハートの色が残る");
    assert(heart.x !== 320 || heart.y !== 960, `ずらしたスタンプの位置が変わる ${JSON.stringify(heart)}`);
    assert.equal(doodle.strokes.length, 1);
    assert.deepEqual([doodle.strokes[0].c, doodle.strokes[0].w], ["yellow", "xl"]);
    assert(doodle.strokes[0].p.length >= 8, "線は点の並びで残る");
    assert(doodle.strokes[0].p.every((n, index) => index % 2 === 0 || (n >= 540 && n <= 1080)), "下を拡大して描いた線は下半分の座標に保存される");
    const normalized = await page.evaluate(async (d) => (await import("./js/core/purikura-doodle.js")).normalizeDoodle(d), doodle);
    assert.deepEqual(normalized, doodle, "返る落書きは保存の形のまま");
    assert.equal(await page.locator("#vt-motion > *").count(), 0, "閉じたら縦の舞台は空");
  }, TALL);

  await check("short-portrait-studio-and-auto", async (page) => {
    await openStudio(page);
    await assertPortrait(page, "pks-start", "pks-auto");
    await page.locator(t("pks-start")).tap();
    await assertPortrait(page, "pks-photo", "pks-bg-pink", "pks-bg-neon", "pks-shoot");
    await page.locator(t("pks-bg-night")).tap();
    await shoot(page);
    await assertPortrait(page, "pks-photo", "pks-done", "pks-auto", "pks-clear", "pks-expand");
    await pinchAndDraw(page);
    assert.equal(await page.locator(`${t("pks-layer")} .pkd-stroke`).count(), 1);
    await page.locator(t("pks-tab-stamp")).tap();
    await page.locator(t("pks-stamp-crown")).tap();
    await page.locator(t("pks-auto")).tap();
    await page.locator(t("pks-auto-confirm")).tap();
    await assertPortrait(page, "purikura-receive", "purikura-doodle-self");
    await page.locator(t("purikura-receive")).tap();
    assert.equal(await page.evaluate(() => window.__pks), null, "おまかせは null（今の写真のまま）");
    assert.equal(await page.locator(t("pks")).count(), 0);
  }, SHORT);

  await check("interrupt-countdown-and-print", async (page) => {
    const inert = () => page.locator("#stage, .vt-shell").evaluateAll(nodes => nodes.map(node => node.inert));
    const before = await inert();
    await openStudio(page);
    await page.locator(t("pks-start")).tap();
    await page.locator(t("pks-shoot")).tap();
    await page.locator(t("pks-countdown")).waitFor();
    await page.evaluate(() => window.__booth.abort());
    assert.equal(await page.evaluate(() => window.__pks), false);
    assert.deepEqual(await inert(), before, "カウントダウン中の中断で元の画面に戻る");
    await openStudio(page);
    await page.locator(t("pks-auto")).tap();
    await page.locator(t("purikura-receive")).tap();
    await page.locator(t("pks-print")).waitFor();
    await page.evaluate(async () => { (await import("./js/core/state.js")).newGame(); });
    assert.equal(await page.evaluate(() => window.__pks), false, "印刷中にセーブが入れ替わったら受け取らない");
    assert.deepEqual(await inert(), before);
    assert.equal(await page.locator("#vt-motion > *").count(), 0);
  }, TALL);

  await check("revisit-photo-self-doodle-to-gallery", async (page) => {
    await page.evaluate(async () => {
      const core = await import("./js/core/state.js"); const v = core.newGame();
      Object.assign(v, { chapter: 2, phase: "daily", day: 16, slot: 0, money: 12345, stamina: 80 });
      v.met = { hajime: true, ageha: true };
      Object.assign(v.flags, { _ch2_day1: { startDay: 15 }, _ageha_first_purikura: true });
      __remake.vnTest.turbo = true;
      await (await import("./js/chapters/ch2-city-data.js")).loadChapterTwoDialogues();
      const { offerAgehaPurikura } = await import("./js/chapters/ch2-purikura.js");
      const { ROOMS } = await import("./js/chapters/ch2-city-data.js");
      window.__photoDone = false;
      void offerAgehaPurikura(ROOMS.ageha).then(() => { window.__photoDone = true; });
    });
    // 一人で初めて撮る回（solo_first・落書き無しの写真がある）
    await page.locator(t("vt-purikura-shoot")).tap();
    await page.locator(t("vt-purikura-solo")).tap();
    await assertPortrait(page, "pks-start");
    await page.locator(t("pks-start")).tap();
    await page.locator(t("pks-bg-sky")).tap();
    await shoot(page);
    await page.locator(t("pks-tab-text")).click();
    await page.locator(t("pks-input")).fill("ソロぷり");
    await page.locator(t("pks-place-text")).click();
    await page.locator(t("pks-done")).click();
    // 受け取りの写真は、落書き無しの写真＋自分の落書き
    const own = page.locator(`${t("purikura-photo")}[data-doodle="own"]`);
    await own.waitFor();
    await assertPortrait(page, "purikura-photo", "purikura-receive", "purikura-doodle-self");
    assert.equal(await own.locator("img").getAttribute("src"), "img/cgs/purikura-key/cg_purikura_solo_first.webp");
    assert.equal(await own.locator(".pkd-backdrop > rect").count() >= 2, true, "受け取りの写真にも選んだ背景");
    assert.equal(await own.locator(".pkd-text text").last().textContent(), "ソロぷり");
    // らくがきし直すと前の落書きから。おまかせに戻すと今の写真
    await page.locator(t("purikura-doodle-self")).click();
    await page.locator(t("pks")).waitFor();
    assert.equal(await page.locator(`${t("pks-layer")} .pkd-text`).count(), 1, "描き直しは前の落書きから");
    assert.equal(await page.locator(t("pks-auto")).textContent(), "おまかせに戻す");
    await page.locator(t("pks-auto")).tap();
    await page.locator(t("pks-auto-confirm")).tap();
    await page.locator(`${t("purikura-photo")}[data-cg="cg_purikura_solo_first"]:not([data-doodle])`).waitFor();
    // もう一度描いて受け取る
    await page.locator(t("purikura-doodle-self")).click();
    await shoot(page);
    await page.locator(t("pks-tab-stamp")).click();
    await page.locator(t("pks-stamp-crown")).click();
    await page.locator(t("pks-tab-text")).tap();
    await page.locator(t("pks-handwrite")).tap();
    const pad = await page.locator(t("pks-hand-area")).boundingBox();
    assert(pad.width >= page.viewportSize().width * 0.8, "名前を大きく手書きできる");
    const name = [[0.15, 0.8], [0.32, 0.2], [0.49, 0.8], [0.65, 0.2], [0.82, 0.8]].map(([x, y]) => ({
      x: pad.x + pad.width * x, y: pad.y + pad.height * y,
    }));
    await drag(page, name);
    await page.locator(t("pks-hand-undo")).tap();
    assert(await page.locator(t("pks-hand-place")).isDisabled(), "最後の線を戻すと貼れない");
    await drag(page, name);
    await page.locator(t("pks-hand-place")).tap();
    assert.equal(await page.locator(t("pks")).getAttribute("data-shelf"), "closed");
    const handwriting = page.locator(`${t("pks-layer")} .pkd-hand`);
    await handwriting.waitFor();
    const initialX = (await handwriting.boundingBox()).x;
    await dragItem(page, 1, 35, 15);
    assert((await handwriting.boundingBox()).x > initialX + 20, "手書きシールを指で動かせる");
    await page.locator(t("pks-done")).click();
    await own.waitFor();
    assert.deepEqual(await page.evaluate(() => [__remake.state.money, __remake.state.flags._ageha_purikura_history?.length || 0]),
      [12345, 0], "受け取るまでお金も撮影の記録も動かない");
    await page.locator(t("purikura-receive")).tap();
    await page.locator(t("pks-print")).waitFor();
    assert.equal(await page.locator(".pks-print .pks-strip").count(), 1, "ソロでは1枚を印刷する");
    await page.waitForFunction(() => window.__photoDone);
    const v = await page.evaluate(() => structuredClone(__remake.state));
    assert.equal(v.money, 12345 - 400, "自分でらくがきしても料金は1回400円");
    const row = v.flags._ageha_purikura_history.at(-1);
    assert.deepEqual([row.mode, row.cg], ["solo", "cg_purikura_solo_first"]);
    assert.deepEqual(row.doodle.items.map((it) => it.id || it.t), ["crown", "hand"], "撮影の記録に受け取った時の落書きが残る");
    assert.deepEqual(row.doodle.bg, ["pink", "pink"], "おまかせに戻してから描き直した時の背景（初めの柄）");

    // ギャラリー: 一覧の小さな絵と拡大表示が自分の落書き。おまかせの絵にも切り替えられる
    await page.evaluate(async () => {
      (await import("./js/core/gallery-progress.js")).recordGalleryProgress(__remake.state);
      window.__gallery = (await import("./js/scenes/gallery.js")).openGallery();
    });
    const cell = page.locator(t("gal-cg_purikura_solo_first"));
    await cell.waitFor();
    assert.equal(await cell.locator(".gal-doodle-thumb .pkd-stamp").count(), 1, "一覧の小さな絵は自分の落書き");
    assert.equal(await cell.locator(".gal-doodle-thumb .pkd-hand").count(), 1, "手書きシールがギャラリーにも残る");
    await cell.click();
    await page.locator(`.gal-viewer ${t("purikura-photo")}[data-doodle="own"] .pkd-stamp`).waitFor();
    await page.locator(t("gallery-doodle-auto")).click();
    assert.equal(await page.locator(".gal-viewer img.gal-media-image").getAttribute("src"), "img/cgs/cg_purikura_solo_first.webp", "おまかせの絵に切り替わる");
    await page.locator(t("gallery-doodle-own")).click();
    await page.locator(`.gal-viewer ${t("purikura-photo")}[data-doodle="own"]`).waitFor();
  }, TALL);
});
