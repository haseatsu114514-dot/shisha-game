// てつこといっしょの手応え（docs/spec/tetsuko_time.md §10・2026-11-11）。実UIで次を確かめる:
// - 触らなくても、数秒で頭の上におねだりの吹き出しが出て、応えられる道具が知らされる
// - なでる場所で反応が変わる。しっぽは触らせてくれない（1回目は知らせるだけ。続けると、ハートが少し下がる）。擬音が猫のそばに出る
// - じゃらしは 3 回で前足、次のひと振りで飛びつき、先がそこにあれば抱えこむ
// - ごきげんとなかよし（§12・2026-11-27）: 画面のハートは、その日のごきげん（来るたびに始めから。上がり下がりする。枠は、なかよしの段で3〜5つ）。
//   枠がいっぱいになると「とっておき」（切り上げにはしない）。付き合ってくれる回数（丸）を使い切ると「今日はこれぐらいにしておこう。」と切り上げ、
//   帰りの札（今日のハート → なかよしの肉球）が出る。節目なら、おみやげ。なかよし（肉球5つ）は来訪をまたいで溜まり、
//   経験値の節目（肉球3つ・5つ）に届いた確定で "tetsuko-hearts" を知らせる。
// - 今日の気分は、入口の姿で分かる。ハートが3つあると撮らせてくれる。気を許した段階でハートが4つあると、膝に乗ってくる（膝ごと描いた一枚絵）。
// - 触らずに眺めているだけでも、隣で見守ったことになる（「そっと見守る」「止める」のボタンは無い）
// 本編の入口・確定（回復12・来訪1回）は ch3_tokyo_daily.mjs、専用テーマと基本画面の文字は tetsuko_theme.mjs が見る。
// ここは画面を直接開く（本編の道のりを通らない短い検査）。確定は、同じ確定点 settleTetsukoTime をページの中で呼んで確かめる。
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import { baseURL, sourceStageSuite } from "./support.mjs";
import { onlyPart } from "./part.mjs";

const dt = name => `[data-test="${name}"]`;
// 心の声は肉球3つから、その日と回数で一つ選ぶ（tetsuko-voice.js）。文末に。は付かない。
const TREAT_THOUGHT = ["この匂い。待ってた", "遅い。でも、合格だ", "一口でいい。……嘘。全部", "この匂いなら、文句はない", "味見は済んだ。おかわりはなし", "俺の分を、先に出せ", "うまくて、ちょっと怒れない", "うまい。……礼は、喉で鳴らす"];
const LEAVE_THOUGHT = ["そこまで送る。その先は、自分で帰れ", "送るのは、ここまでだ", "明日も顔を見せろ", "戸の前までが、俺の縄張り", "振り返るな。照れる", "戸の前までが、俺の仕事だ", "……また来い。待ってる、かも", "行ってこい。席は、あけとく"];
const LAP_THOUGHT = ["あったかい。きみ、しばらく動くな", "降りない。この膝は、俺の", "動くな。今、いいところだ", "重いのは、俺だ。我慢しろ", "この席、気に入った", "この膝、貸切だ", "きみの膝が、いちばんいい", "……このまま、夕方まで"];
const voiced = (lead, thoughts) => `${lead}.*（(?:${thoughts.join("|")})）`;
const TREAT_CAPTION = voiced("顔を洗い", TREAT_THOUGHT);
const LEAVE_CAPTION = voiced("戸の前までついてきた", LEAVE_THOUGHT);
const LAP_CAPTION = voiced("低く喉を鳴らしている", LAP_THOUGHT);
const waitCaption = (page, pattern, timeout = 15000) => page.waitForFunction(
  source => new RegExp(source).test(document.querySelector('[data-test="tetsuko-caption"]')?.textContent), pattern, { timeout });
// 開いた直後の自律行動（おねだり・見つけたしぐさ）が落ち着くのを少し待つ（ごきげんの数え方は変えない）。
const settle = page => page.waitForTimeout(300);

// 懐いた後（来訪5回＝気を許す段階）のセーブで、ふれあいの画面を直接開く。結果は window.__tetsukoResult に入る。
// again は前の回のセーブのまま、次の日にもう一度開く（確定した記録・溜まったハートを持ち越す）。
async function open(page, { visits = 5, record = { sessions: 3, peaks: 3 }, again = false, day = 36, met = {}, money = 5000, guide = false } = {}) {
  page.setDefaultTimeout(30000);
  await page.evaluate(async ({ visits, record, again, day, met, money }) => {
    const core = await import("./js/core/state.js");
    const data = await import("./js/core/data.js");
    const time = await import("./js/minigames/tetsuko-time.js");
    const value = again ? window.__tetsukoValue : core.newState();
    if (again) value.day += 1;
    else {
      Object.assign(value, { chapter: 3, phase: "daily", day, slot: 1, money });
      value.met = { ...(value.met || {}), ...met, mashiro: true, mukai_master: true };
      value.flags = { ...(value.flags || {}), _ch3_outings: { tetsuko: visits }, _tetsuko_time: record };
    }
    Object.assign(core.config, { bgmVolume: 0, seVolume: 0 });
    window.__tetsukoValue = value;
    window.__tetsukoResult = null;
    time.openTetsukoTime({ value, visitKey: time.tetsukoVisitKey(value), bg: data.sceneBg?.("bg_street", "night")?.url || null })
      .then(result => { window.__tetsukoResult = result; });
  }, { visits, record, again, day, met, money });
  const screen = page.locator(dt("tetsuko-time-screen"));
  await screen.waitFor();
  assert.equal(await screen.getAttribute("data-title"), "1", "タイトルではまだ遊びを開始しない");
  assert.equal(await page.locator(dt("activity-tutorial")).count(), 0);
  await page.locator(dt(guide === "title" ? "tetsuko-title-guide" : "tetsuko-start")).click();
  await screen.locator(".tt-yard:not([data-opening])").waitFor();
  if (!guide && !await page.evaluate(() => localStorage.getItem("suien_activity_tutorial_tetsuko_time_portrait") === "1")) {
    await page.locator(dt("activity-tutorial-skip")).click();
  }
  await page.evaluate(() => {
    window.__visitNotices = [];
    const notice = document.querySelector('[data-test="tetsuko-visit-notice"]');
    new MutationObserver(() => {
      if (!notice.hidden) window.__visitNotices.push(notice.textContent);
    }).observe(notice, { attributes: true, childList: true, subtree: true, characterData: true });
  });
  return screen;
}
async function showTools(page) {
  const photo = page.locator(dt("tetsuko-photo"));
  if (!await photo.isVisible()) await page.locator(dt("tetsuko-more")).click();
  await photo.waitFor();
}
// 手帳の記録だけでなく、実際の写真が表示されてから「完了」で庭に戻る。
async function takePicture(page, { keyboard = false, touch = false } = {}) {
  const camera = page.locator(dt("tetsuko-camera"));
  const shutter = page.locator(dt("tetsuko-shutter"));
  await camera.waitFor();
  await shutter.waitFor();
  if (keyboard) await page.keyboard.press("p");
  else if (touch) await shutter.tap();
  else await shutter.click();
  const preview = camera.locator("img" + dt("tetsuko-camera-preview"));
  await preview.waitFor();
  assert.deepEqual(await preview.evaluate(async img => {
    await img.decode();
    return [img.naturalWidth, img.naturalHeight];
  }), [1080, 1440]);
  return preview;
}
async function finishPicture(page) {
  await page.locator(dt("tetsuko-camera-done")).click();
  await page.locator(dt("tetsuko-camera")).waitFor({ state: "hidden" });
}

// 画面サイズに依存せず、表示された絵を小さく読んで構図の変化を比較する。
function pictureSample(source) {
  const sample = document.createElement("canvas");
  sample.width = 18;
  sample.height = 24;
  const ctx = sample.getContext("2d");
  ctx.drawImage(source, 0, 0, sample.width, sample.height);
  return sample.toDataURL();
}

async function checkCamera(page, phone) {
  const get = id => page.locator(dt("tetsuko-" + id));
  const press = button => phone ? button.tap() : button.click();
  const camera = get("camera");
  const start = await hud(page);
  await press(get("photo"));
  await camera.waitFor();
  if (phone) await get("camera-close").tap();
  else await page.keyboard.press("Escape");
  await camera.waitFor({ state: "hidden" });
  assert(await get("photo").isEnabled(), "開いて閉じただけのしぐさはまだ撮れる");
  assert.equal(await page.locator('.tt-toast[data-kind="photo"]').count(), 0);
  assert.deepEqual(await hud(page), start);

  if (phone) await get("photo").tap();
  else await page.keyboard.press("p");
  await camera.waitFor();
  const finder = camera.locator("canvas" + dt("tetsuko-viewfinder"));
  await finder.waitFor();
  const grid = get("camera-grid");
  const wasOn = await grid.getAttribute("aria-pressed");
  await press(grid);
  assert.equal(await grid.getAttribute("aria-pressed"), String(wasOn !== "true"));
  await press(grid);
  assert.equal(await grid.getAttribute("aria-pressed"), wasOn);
  for (const zoom of ["1", "1.5", "2"]) {
    const button = get("zoom-" + zoom);
    await press(button);
    assert.equal(await button.getAttribute("aria-pressed"), "true");
  }
  const beforeDrag = await finder.evaluate(pictureSample);
  const box = await finder.boundingBox();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * .68, box.y + box.height * .62, { steps: 6 });
  await page.mouse.up();
  assert.notEqual(await finder.evaluate(pictureSample), beforeDrag, "ドラッグで構図が変わる");

  const preview = await takePicture(page, { keyboard: !phone, touch: phone });
  const first = await preview.evaluate(pictureSample);
  assert(!await get("shutter").isVisible(), "プレビュー中は二重に撮影できない");
  for (const kind of ["pet", "time-back", "book", "pantry-open", "cat"]) {
    assert(await get(kind).evaluate(node => !!node.closest("[inert]")), "プレビュー中は操作できない: " + kind);
  }
  await press(get("camera-retake"));
  await finder.waitFor();
  await press(get("zoom-1"));
  const next = await takePicture(page, { touch: phone });
  assert.notEqual(await next.evaluate(pictureSample), first, "撮り直しに新しい構図が反映される");
  const [download] = await Promise.all([page.waitForEvent("download"), press(get("camera-save"))]);
  assert.equal(await download.failure(), null);
  assert.match(download.suggestedFilename(), /\.png$/i);
  const png = await readFile(await download.path());
  assert.deepEqual([...png.subarray(0, 8)], [137, 80, 78, 71, 13, 10, 26, 10]);
  assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [1080, 1440]);
  assert.equal(png.subarray(-8, -4).toString("ascii"), "IEND");
  const digest = await next.evaluate(async img => {
    const data = await (await fetch(img.currentSrc)).arrayBuffer();
    return [...new Uint8Array(await crypto.subtle.digest("SHA-256", data))];
  });
  assert.deepEqual([...createHash("sha256").update(png).digest()], digest, "保存されたPNGは撮り直したプレビューと同一");
  assert.deepEqual(await hud(page), start, "構図を変えて保存してもハートと残り回数は変わらない");
  await finishPicture(page);
}

// 上の札の数字: ごきげん（0〜100）・ハートの数・ハートの枠・付き合ってくれる残りの回数。
const hud = page => page.evaluate(() => {
  const joy = document.querySelector('[data-test="tetsuko-joy"]').dataset, turns = document.querySelector('[data-test="tetsuko-turns"]').dataset;
  return { joy: Number(joy.value), hearts: Number(joy.hearts), cap: Number(joy.cap), left: Number(turns.left) };
});
// 帰って、結果を同じ確定点で確定する（本編の呼び出し側と同じ順）。
async function leaveAndSettle(page) {
  await page.locator(dt("tetsuko-time-back")).click();
  const confirm = page.locator(dt("tetsuko-quit-confirm"));
  if (await confirm.isVisible()) await confirm.click();
  await page.waitForFunction(() => window.__tetsukoResult, null, { timeout: 30000 });
  return await page.evaluate(async () => {
    const time = await import("./js/minigames/tetsuko-time.js");
    const settled = time.settleTetsukoTime(window.__tetsukoValue, window.__tetsukoResult);
    return { result: window.__tetsukoResult, settled, flags: window.__tetsukoValue.flags };
  });
}

const standard = { width: 390, height: 844 };
const small = { width: 320, height: 568 };
await sourceStageSuite("tetsuko-feel", async run => {
  run = onlyPart(run);
  const check = (label, body, options = {}) => run(label, body, {
    pageEntry: baseURL + "?look=vertical", pageReadySelector: '[data-test="vt-title-menu"]',
    viewport: standard, hasTouch: true, isMobile: true, ...options,
  });
  await check("tetsuko-portrait-guide-shows-once-and-replays-from-help", async page => {
    // 横画面での既読だけが残っている端末でも、縦画面の案内を一度受けられる。
    await page.evaluate(() => localStorage.setItem("suien_activity_tutorial_tetsuko_time", "1"));
    const get = id => page.locator(dt("tetsuko-" + id));
    const screen = await open(page, { guide: true, visits: 0, day: 33 });
    const guide = page.locator(dt("activity-tutorial"));
    await guide.waitFor();
    assert.equal(await guide.getAttribute("data-activity"), "tetsuko_time_portrait");
    assert.equal(await guide.getAttribute("data-speaker"), "mashiro");
    const initial = await hud(page);
    await guide.locator(dt("activity-tutorial-skip")).tap();
    await guide.waitFor({ state: "detached" });
    assert.equal(await page.evaluate(() => localStorage.getItem("suien_activity_tutorial_tetsuko_time_portrait")), "1");
    await get("help").tap();
    await get("help-replay").tap();
    await guide.waitFor();
    const steps = [
      ["cat", /頭やあご/], ["play", /じゃらし/], ["joy", /今日のごきげん/], ["turns", /残りの回数/],
      ["photo", /「ほか」.*ハートが3つ.*撮影/], ["book", /てつこ手帳/], ["joy", /帰る時のハート.*仲良く/],
      ["pantry-open", /ごはん.*似た子/], ["cat", /ボスの器/],
    ];
    assert.equal(Number(await guide.getAttribute("data-count")), steps.length);
    for (const [index, [id, text]] of steps.entries()) {
      if (index) await guide.locator(dt("activity-tutorial-next")).tap();
      assert.match(await guide.locator(".vtc-tut-text").textContent(), text);
      const target = await get(id).boundingBox();
      const hole = await guide.locator(dt("activity-tutorial-hole")).boundingBox();
      const coach = await guide.locator(".vtc-tut-coach").boundingBox();
      assert(target && await get(id).isVisible() && hole && hole.x <= target.x + 1 && hole.y <= target.y + 1 &&
        hole.x + hole.width >= target.x + target.width - 1 && hole.y + hole.height >= target.y + target.height - 1,
      `${id} がスポットライトに収まる`);
      assert(coach && coach.y >= 0 && coach.y + coach.height <= small.height + 1 &&
        (coach.y + coach.height <= hole.y || coach.y >= hole.y + hole.height), `${id} にましろの案内が重ならない`);
    }
    await guide.locator(dt("activity-tutorial-go")).tap();
    await guide.waitFor({ state: "detached" });
    assert.deepEqual(await hud(page), initial, "案内を何度読んでも遊べる回数は変わらない");
    assert.match(await screen.locator(".tt-line").innerText(), /頭をそっとなでて/);
    await leaveAndSettle(page);
    await open(page, { again: true, guide: true });
    await page.locator(".tt-yard:not([data-opening])").waitFor();
    assert.equal(await guide.count(), 0, "次の日はすぐにてつこと遊べる");
    await get("pet").tap();
    await leaveAndSettle(page);
    await open(page, { again: true, guide: "title" });
    await guide.waitFor();
    assert.equal(await guide.getAttribute("data-index"), "1", "既読でもタイトルから最初の説明を聞ける");
    await guide.locator(dt("activity-tutorial-skip")).tap();
    await guide.waitFor({ state: "detached" });
  }, { viewport: small, reducedMotion: "reduce" });

  await check("tetsuko-mashiro-visitors-and-tomorrows-food", async page => {
    const get = id => page.locator(dt("tetsuko-" + id));
    await open(page, { guide: true, day: 184, met: { adam: true }, record: { props: { floor: "ball", bench: "cushion" },
      visitors: { visits: { calico: 2, tuxedo: 2 }, foodDay: 184 } } });
    const guide = page.locator(dt("activity-tutorial"));
    await guide.waitFor();
    assert.equal(await guide.getAttribute("data-speaker"), "mashiro");
    const next = guide.locator(dt("activity-tutorial-next"));
    await next.waitFor();
    for (let i = 1; i < 9; i++) await next.tap();
    assert.match(await guide.textContent(), /ボスの器/);
    await guide.locator(dt("activity-tutorial-go")).tap();
    assert.equal(await page.locator("#stage").evaluate(stage => stage.scrollLeft), 0, "説明を閉じても縦画面の操作板は中央にある");
    assert.match(await get("caption").textContent(), /ましろ「ダブアポ、/);
    assert.match(await page.locator(".tt-line").innerText(), /変わった猫が来てもおかしくないさ/);
    await page.getByRole("button", { name: "ダブアポにりんごをひとかけあげる" }).tap();
    assert.match(await get("caption").textContent(), /目を細めて、しゃくっとかじった/);
    assert.match(await page.locator(".tt-line").innerText(), /はじめ[\s\S]*なんか、アダムさんみたいだな/);
    await get("guest-double_apple").tap();
    assert.match(await get("caption").textContent(), /てつこに真ん中を空け/);
    await showTools(page);
    await get("book").tap();
    await get("book-switch").tap();
    await get("visitor-page").tap();
    await get("card-double_apple").tap();
    assert.match(await get("book-panel").innerText(), /好物はりんご。座布団を右、左とふみふみ/);
    await get("panel-close").tap();
    await get("pantry-open").tap();
    await get("leave-food").check();
    await get("pantry-confirm").tap();
    await get("time-back").tap();
    await get("quit-confirm").tap();
    await page.waitForFunction(() => window.__tetsukoResult);
    const foodDay = await page.evaluate(async () => {
      const time = await import("./js/minigames/tetsuko-time.js");
      time.settleTetsukoTime(window.__tetsukoValue, window.__tetsukoResult);
      return window.__tetsukoValue.flags._tetsuko_time.visitors.foodDay;
    });
    assert.equal(foodDay, 185);
    await open(page, { again: true });
    await get("visitors").locator("button").first().waitFor();
    assert.equal(await guide.count(), 0, "ましろの案内は初回だけ");
    for (const action of ["pet", "treat", "brush", "play", "play", "play", "play", "brush", "pet"]) {
      if (await get("time-screen").getAttribute("data-gathering") === "true") break;
      if (await get(action).isEnabled()) {
        await get(action).tap();
        if (action === "treat") await get("treat-kibble").tap();
      }
      await page.waitForTimeout(350);
    }
    await page.locator('[data-test="tetsuko-time-screen"][data-gathering="true"]').waitFor();
    await showTools(page);
    await get("photo").tap();
    await takePicture(page, { touch: true });
    await finishPicture(page);
    assert.match(await get("caption").textContent(), /てつこを囲む猫たちを、手帳の一枚に残した/);
    await get("book").tap();
    await get("book-switch").tap();
    await get("card-gathering").tap();
    assert.match(await get("book-panel").innerText(), /裏口の猫集会/);
    assert(await page.locator(".tt-group-photo img").count() >= 2, "集合写真に常連たちが写る");
  }, { reducedMotion: "reduce" });

  await check("tetsuko-kitten-on-the-bench", async page => {
    const get = id => page.locator(dt("tetsuko-" + id));
    // 常連のこまねが先に来ている日。てつこが呼ぶと三匹目としてベンチに移る。
    await open(page, { day: 117, record: { sessions: 4, props: { bench: "cushion" }, visitors: { visits: { calico: 2, tuxedo: 2, kitten: 2 } } } });
    const kitten = get("guest-kitten");
    assert.equal(await kitten.getAttribute("data-seat"), "0");
    const front = await kitten.locator("img").boundingBox();
    const cat = await get("cat").boundingBox();
    assert(front.height > cat.height * .3 && front.height < cat.height * .45, "手前では座ったてつこの背丈の4割ほど");
    await get("pet").tap();
    await get("treat").tap();
    await get("treat-kibble").tap();
    await get("brush").tap();
    await page.locator('.tt-visitor[data-guest="kitten"][data-seat="2"]:not([data-trick])').waitFor();
    assert.equal(await kitten.count(), 1);
    const back = await kitten.locator("img").boundingBox();
    assert(back.height > front.height * .8 && back.height < front.height * .9, "奥のベンチではほかの来客と同じ割合で小さくなる");
    const padArt = page.locator('.tt-slot[data-slot="bench"] .tt-prop-back');
    const padBox = await padArt.boundingBox();
    assert(Math.abs(padBox.height / padBox.width - 162 / 500) < .02, "ベンチは低い視点で描いた座布団");
    const seat = padBox.y + padBox.height * 84 / 162;
    assert(Math.abs(back.y + back.height - seat) < 5, "子猫の足が座布団の上に着く");
    const hit = await kitten.boundingBox();
    assert(hit.width >= 44 && hit.height >= 44, "絵が小さくてもタップできる広さを保つ");
    await kitten.tap();
    await kitten.locator('img[src*="guest_kitten_act.webp"]').waitFor();
    const action = await kitten.locator("img").boundingBox();
    assert(action.width < front.height && action.height <= back.height + 1, "前足を伸ばす間も奥の縮尺を保つ");
    const bench = get("slot-bench");
    const pad = await bench.boundingBox();
    await bench.tap({ position: { x: pad.width * .8, y: pad.height / 2 } });
    assert.equal(await get("cat").getAttribute("data-at"), "slot-bench", "座布団の空いた側でてつこを誘える");
    const seated = await get("cat").boundingBox();
    assert(Math.abs(seated.y + seated.height - seat) < 2, "てつこも同じ座面に乗る");
    const returned = await kitten.locator("img").boundingBox();
    assert(Math.abs(returned.height - front.height) < 1, "てつこにベンチを譲ったら手前の背丈に戻る");
  }, { viewport: small, reducedMotion: "reduce" });

  await check("tetsuko-open-cage-at-the-bed", async page => {
    const get = id => page.locator(dt("tetsuko-" + id));
    await open(page, { day: 36, record: { sessions: 4 } });
    await showTools(page);
    await get("decor").tap();
    await get("item-cage").tap();
    const bed = get("slot-bed");
    assert.equal(await bed.getAttribute("data-allowed"), "true");
    await bed.tap();
    await get("panel-close").tap();
    const cat = get("cat");
    for (const pose of ["sit", "cage-press", "curl"]) {
      await bed.tap();
      assert.equal(await cat.getAttribute("data-inside"), "cage");
      assert.equal(await cat.getAttribute("data-pose"), pose);
      const front = page.locator('.tt-slot.holding .tt-prop[data-prop="cage"] .tt-prop-front');
      const frame = await front.boundingBox(), body = await cat.boundingBox();
      assert(frame.x >= 0 && frame.x + frame.width <= small.width);
      assert(body.y > frame.y && body.y + body.height < frame.y + frame.height, "耳と足がケージの中に収まる");
    }
    await cat.tap();
    assert.equal(await cat.getAttribute("data-inside"), "", "中にいるてつこに触れると自由に出られる");
    const { flags } = await leaveAndSettle(page);
    assert.equal(flags._tetsuko_time.props.bed, "cage");
  }, { viewport: small, reducedMotion: "reduce" });

  await check("tetsuko-treat-and-visitor-food-stay-separate", async page => {
    const get = id => page.locator(dt("tetsuko-" + id));
    await open(page, { day: 36, record: { props: { bench: "cushion", bed: "bed" } } });
    const dish = get("visitor-food");
    assert(!await dish.isVisible());
    await get("slot-bench").tap();
    await get("pantry-open").tap();
    const image = node => node.evaluate(el => getComputedStyle(el).backgroundImage);
    const preview = page.locator(".tt-pantry-head");
    for (const food of ["fish", "tuna", "bonito"]) {
      await get("food-" + food).check();
      assert((await image(preview)).includes("meal_" + food + ".webp"));
    }
    const chosen = await image(preview);
    await get("pantry-confirm").tap();
    assert.equal(await dish.getAttribute("data-meal"), "bonito");
    assert.equal(await image(dish), chosen);
    const right = await dish.boundingBox(), bench = await get("cat").boundingBox();
    assert(right.x > bench.x + bench.width, "ベンチのてつこから離れた右側に置く");
    await get("slot-bed").tap();
    const left = await dish.boundingBox(), bed = await get("cat").boundingBox();
    assert(left.x + left.width < bed.x, "寝床へ移ったら左側を使う");
    const before = await hud(page);
    await get("treat").tap();
    const plates = await page.locator(".tt-treat-picture").evaluateAll(nodes =>
      nodes.map(node => getComputedStyle(node).backgroundImage));
    assert.match(plates[0], /meal_kibble\.webp/);
    assert.match(plates[1], /prop_plate_full\.webp/);
    await get("treat-close").tap();
    assert.deepEqual(await hud(page), before, "おやつを選ばず戻っても回数はそのまま");
    await get("treat").tap();
    await get("treat-sasami").tap();
    assert.equal(await page.locator(".tt-plate").getAttribute("data-treat"), "sasami");
    assert(await get("treat").isDisabled());
    await waitCaption(page, "顔を洗い");
    assert.equal((await hud(page)).left, before.left - 1);
    assert.equal(await get("pantry-open").innerText(), "あと4食");
    const { flags } = await leaveAndSettle(page);
    assert.equal(flags._tetsuko_time.treatDay, 36);
    assert.equal(flags._tetsuko_time.visitors.meal, "bonito");
  }, { viewport: small, reducedMotion: "reduce" });

  await check("tetsuko-cat-who-looks-like-hajime", async page => {
    await open(page, { day: 290, record: { visitors: { visits: { calico: 1 }, foodDay: 290, gathered: true } } });
    const cat = page.getByRole("button", { name: "俺にそっくりな猫の様子を見る" });
    assert(await cat.locator("img").first().evaluate(async img => { await img.decode(); return img.naturalWidth > 0; }));
    assert.match(await page.locator(".tt-line").innerText(), /はじめくんにそっくり/);
    await cat.tap();
    assert.match(await page.locator(dt("tetsuko-caption")).innerText(), /同じ方へ/);
  }, { reducedMotion: "reduce" });

  await check("tetsuko-shop-rare-cat-and-souvenir", async page => {
    const get = id => page.locator(dt("tetsuko-" + id));
    await open(page, { day: 103, money: 900, met: { minto: true }, record: { props: { floor: "ball" },
      visitors: { visits: { calico: 1, tuxedo: 1, black: 1, kitten: 1, white: 1, mackerel: 1, lavender: 1 }, foodDay: 103 } } });
    // 実際にタップした猫の声だけを記録し、同じ声の連打・動きと無関係な再生を検出する。
    await page.evaluate(async () => {
      const { config } = await import("./js/core/state.js");
      const audio = await import("./js/core/audio.js");
      Object.assign(config, { mute: false, muted: false, seVolume: .65 });
      audio.unlockAudio({ warm: false }); audio.applyVolumes();
      window.__guestCalls = [];
      const start = AudioBufferSourceNode.prototype.start;
      AudioBufferSourceNode.prototype.start = function (...args) {
        if (this.buffer && this.playbackRate.value > 1.14 && this.playbackRate.value < 1.26)
          window.__guestCalls.push(this.buffer);
        return start.apply(this, args);
      };
    });
    const guest = get("guest-mint");
    await guest.tap();
    await page.waitForFunction(() => window.__guestCalls.length === 1);
    assert.match(await get("caption").innerText(), /緑のしっぽ/);
    assert(await guest.locator("img").evaluate(async img => {
      await img.decode();
      return img.naturalWidth > 0 && img.currentSrc.includes("guest_mint_act.webp");
    }));
    await guest.tap();
    await page.waitForFunction(() => window.__guestCalls.length === 2);
    assert(await page.evaluate(() => window.__guestCalls[0] !== window.__guestCalls[1]), "二度続けて呼ぶと、別の素材が同じ猫の音域で鳴る");
    await page.locator('[data-guest="mint"] img[src*="guest_mint.webp"]').waitFor();
    await showTools(page);
    await get("book").tap(); await get("book-switch").tap();
    await get("visitor-page").tap(); await get("card-lavender").tap();
    assert.match(await get("book-panel").innerText(), /紫と白の毛並み/);
    assert.equal(await get("card-double_apple").count(), 0);
    await get("panel-close").tap();
    await showTools(page);
    await get("decor").tap(); await get("shop").tap();
    assert.match(await get("decor-panel").innerText(), /所持金 900円/);
    assert(await get("buy-sashiko").isDisabled());
    await get("buy-temari").tap();
    await get("slot-floor").tap(); await get("panel-close").tap();
    assert(await page.locator('.tt-slot[data-slot="floor"] .tt-prop[data-skin="temari"]').count());
    const temari = page.locator('.tt-slot[data-slot="floor"] .tt-prop[data-skin="temari"] .tt-prop-front');
    assert(await temari.evaluate(node => node.offsetWidth > 0 && getComputedStyle(node).backgroundImage.includes("prop_temari.webp")),
      "買った手まりの絵が実際に床に出ている");
    // もようがえを閉じた次のコマで部屋の表示位置が戻る。別々に測ると、その前後をまたいで手まりと影がずれて見える。
    const [ballBox, shadow] = await temari.evaluate(node =>
      [node, node.parentElement.querySelector(".tt-prop-shadow")].map(n => n.getBoundingClientRect().toJSON()));
    assert(Math.abs(shadow.x + shadow.width / 2 - ballBox.x - ballBox.width / 2) < 2 &&
      shadow.y < ballBox.y + ballBox.height && shadow.y + shadow.height > ballBox.y + ballBox.height, "手まりの下端に影が接する");
    await get("pantry-open").tap(); await get("food-fish").check();
    assert.match(await get("pantry").innerText(), /所持金 300円/);
    await get("pantry-confirm").tap();
    await get("time-back").tap();
    await get("quit-confirm").tap();
    await page.waitForFunction(() => window.__tetsukoResult);
    const settled = await page.evaluate(async () => {
      const core = await import("./js/core/state.js"), time = await import("./js/minigames/tetsuko-time.js");
      const value = window.__tetsukoValue;
      time.settleTetsukoTime(value, window.__tetsukoResult);
      time.settleTetsukoTime(value, window.__tetsukoResult);
      core.setState(value);
      const { vnTest } = await import("./js/vn/engine.js"); vnTest.turbo = true;
      const { consultLessons } = await import("./js/core/growth.js");
      const { pendingCatSouvenir } = await import("./js/daily/tetsuko-souvenirs.js");
      await consultLessons("naru");
      const before = !!pendingCatSouvenir(value, "minto");
      await consultLessons("minto"); await consultLessons("minto");
      return { money: value.money, shop: value.flags._tetsuko_time.shop, visitors: value.flags._tetsuko_time.visitors, before };
    });
    assert.equal(settled.money, 60); assert.deepEqual(settled.shop, { owned: ["temari"], equipped: ["temari"] });
    assert(settled.before && settled.visitors.meal === "fish"); assert.equal(settled.visitors.foodDay, 104);
    assert.deepEqual(settled.visitors.told, ["mint"]);
  }, { viewport: small, reducedMotion: "reduce" });

  await check("tetsuko-belly-rests-across-bed", async page => {
    // この日と家具の組み合わせでは、最初の自律行動が「変な寝相」になる。
    await open(page, { day: 34, record: { sessions: 3, peaks: 3, props: { bench: "cushion", floor: "scratcher", bed: "bed" } } });
    const pose = page.locator('.tt-cat[data-art="belly"][data-inside="bed"] .tt-cat-pose');
    await pose.waitFor({ timeout: 15000 });
    const box = await pose.boundingBox();
    assert(box.height > box.width, "横長の透明な原画を90度回し、しっぽだけで支えずに寝かせる");
    const bed = await page.locator('.tt-slot[data-prop="bed"] .tt-prop-back').boundingBox();
    const shadow = await page.locator(".tt-cat-shadow").boundingBox();
    assert(shadow && shadow.y > bed.y && shadow.y + shadow.height < bed.y + bed.height, "仰向けの背中の影はベッドの内側");
    const black = await page.locator(dt("tetsuko-photo-black-cat")).boundingBox();
    assert(black.y + black.height - black.width * .12 > bed.y + bed.height, "黒猫の足元は寝床の手前の路地");
    await page.locator(dt("tetsuko-photo-black-cat")).tap();
    await page.locator(dt("tetsuko-zoom-1")).tap();
    await takePicture(page, { touch: true });
  }, { reducedMotion: "reduce" });

  await check("tetsuko-camera-black-cat", async page => {
    await open(page, { day: 35 });
    const target = page.locator(dt("tetsuko-photo-black-cat"));
    await target.tap();
    await page.keyboard.press("Escape");
    assert(await target.isVisible(), "シャッターを切る前なら黒猫はまだ戸口にいる");
    await target.tap();
    assert.equal(await page.locator(dt("tetsuko-zoom-2")).getAttribute("aria-pressed"), "true");
    await takePicture(page, { touch: true });
    await finishPicture(page);
    assert(await target.isHidden(), "撮った黒猫は立ち去る");
    const { result } = await leaveAndSettle(page);
    assert.deepEqual(result.album.map(photo => photo.moment), ["black_cat"]);
  }, { viewport: small, isMobile: true, hasTouch: true, reducedMotion: "reduce" });

  await check("tetsuko-walks-to-ball-and-settles", async page => {
    await open(page, { day: 33, record: { sessions: 3, peaks: 3, props: { floor: "ball" } } });
    await page.locator(dt("tetsuko-slot-floor")).tap();
    await page.waitForFunction(() => {
      const walk = document.querySelector(".tt-cat[data-walk] .tt-walk:not([hidden])");
      return walk && walk.getContext("2d").getImageData(240, 185, 1, 1).data[3] > 0;
    }, null, { timeout: 3000 });
    await page.locator(".tt-cat:not([data-walk])").waitFor({ timeout: 4000 });
    assert(await page.locator(".tt-cat .tt-walk").isHidden(), "手まりに着いたら歩く姿は残らない");
    await leaveAndSettle(page);
  });

  await check("tetsuko-box-keeps-tail-behind-front", async page => {
    for (const slot of ["floor", "bed"]) {
      await open(page, { day: 33, record: { sessions: 3, props: { [slot]: "box", bench: "cushion" } } });
      const invite = target => page.locator(dt("tetsuko-slot-" + target)).tap({ timeout: 4000 });
      for (const pose of ["peek", "box"]) {
        await invite(slot);
        const cat = page.locator(`.tt-cat[data-pose="${pose}"]:not([data-walk])`);
        await cat.waitFor({ timeout: 5000 });
        const front = await page.locator('.tt-slot.holding[data-prop="box"] .tt-prop-front').boundingBox();
        const mask = cat.locator(".tt-cat-window");
        const area = await mask.boundingBox();
        assert.equal(await mask.evaluate(node => getComputedStyle(node).overflow), "hidden");
        // 原画 660×406 の前板は y=210 から。切り口は縁に少し重ね、その左右にはみ出さない。
        const bottom = (area.y + area.height - front.y) / front.height;
        assert(bottom > 210 / 406 && bottom < .60, "しっぽを前板の上端で隠し、胸元は切らない");
        assert(area.x >= front.x + .18 * front.width && area.x + area.width <= front.x + .82 * front.width,
          "前板の両端からしっぽが出ない");
      }
      await invite("bench");
      await page.locator('.tt-cat[data-inside="cushion"]:not([data-walk])').waitFor({ timeout: 5000 });
      assert.equal(await page.locator(".tt-cat-window").evaluate(node => getComputedStyle(node).overflow), "visible");
      await leaveAndSettle(page);
    }
  });

  for (const phone of [false, true]) await check(`tetsuko-shutter-and-captions-${phone ? "phone" : "desktop"}`, async page => {
    const shot = page.locator(dt("tetsuko-photo"));
    const note = page.locator(".tt-toast");
    const caption = page.locator(dt("tetsuko-caption"));
    const press = locator => (phone ? locator.tap() : locator.click());
    await open(page, { visits: 0 });
    await showTools(page);
    assert(await shot.isVisible() && await shot.isDisabled(), "The shutter is visible even before there is a moment");
    await page.keyboard.press("p");
    assert.equal(await note.count(), 0, "No photo without a moment");
    assert(!await page.locator(dt("tetsuko-camera")).isVisible());
    const empty = await leaveAndSettle(page);
    assert.equal(empty.result.meaningful, false);
    assert.equal(empty.settled.committed, false, "Leaving immediately earns no visit reward");
    assert.equal(empty.flags._tetsuko_time.playedDay, 36, "Opening the game still uses today's play");
    await shot.waitFor({ state: "detached" });

    // なかよしが肉球5つ（ハートの枠5つ）・甘えたい日: 来た時のハートは2つ。
    await open(page, { record: { sessions: 3, affection: 100, found: ["waiting"], props: { floor: "box", bed: "bed" } } });
    const bed = page.locator(dt("tetsuko-slot-bed"));
    await bed.waitFor({ state: "visible" });
    // ベッドに注目させると、箱のしぐさ・反応・ムカイさんのセリフが同時に出る。
    await bed.dispatchEvent("click");
    const line = page.locator(".tt-line");
    await line.waitFor({ state: "visible" });
    assert.match(await line.textContent(), /そっちか/);
    await note.waitFor({ state: "visible" });
    const bounds = await page.locator(".tt-caption .tt-chips, .tt-caption .tt-caption-paper").evaluateAll(nodes =>
      nodes.map(node => { const { top, bottom } = node.getBoundingClientRect(); return { top, bottom }; }));
    assert(bounds[0].bottom < bounds[1].top && bounds[1].bottom < bounds[2].top, "The notice, reaction, and dialogue have separate rows");
    assert.match(await caption.textContent(), /箱/);

    await page.locator(dt("tetsuko-help")).click();
    assert(await shot.isDisabled(), "The shutter is disabled while help is open");
    await page.keyboard.press("p");
    assert.equal(await note.getAttribute("data-kind"), "found", "The shortcut does not shoot through an open panel");
    await page.keyboard.press("Escape");
    // ごきげんが足りない（ハート3つ未満）: しぐさは見えているが、撮らせてくれない。札に要るハートの数が出て、押すと顔をそむける。
    await showTools(page);
    assert.equal(await shot.getAttribute("data-shy"), "true", "She is camera-shy until she has three hearts");
    assert.equal((await shot.locator(".tt-shot-need").innerText()).trim(), "3", "The shutter shows how many hearts she needs");
    assert(await shot.locator(".tt-shot-need").isVisible());
    const before = await hud(page);
    await press(shot);
    await page.waitForFunction(() => /カメラを向けると/.test(document.querySelector('[data-test="tetsuko-caption"]')?.textContent));
    assert.equal(await page.locator('.tt-toast[data-kind="photo"]').count(), 0, "No photo while she is shy");
    assert(!await page.locator(dt("tetsuko-camera")).isVisible());
    assert.deepEqual(await hud(page), before, "Being shy costs no hearts and no turns");
    assert(await shot.isDisabled(), "The moment is gone after she turns away");
    // おやつでハートが3つになる。もう一度しぐさを見せてもらうと、撮れる。
    await press(page.locator(dt("tetsuko-treat")));
    await press(page.locator(dt("tetsuko-treat-kibble")));
    await page.waitForFunction(() => Number(document.querySelector('[data-test="tetsuko-joy"]')?.dataset.hearts) >= 3, null, { timeout: 15000 });
    await waitCaption(page, TREAT_CAPTION);
    for (let i = 0; i < 3 && (await shot.isDisabled() || await shot.getAttribute("data-shy") === "true"); i += 1) {
      await bed.dispatchEvent("click");
      await page.waitForTimeout(700);
    }
    assert.equal(await shot.getAttribute("data-shy"), "false", "With three hearts she lets you shoot");
    assert(!(await shot.locator(".tt-shot-need").isVisible()));
    await checkCamera(page, phone);
    await page.locator('.tt-toast[data-kind="photo"]').waitFor();
    const { result } = await leaveAndSettle(page);
    assert(result.album.length === 1 && ["box_over_bed", "box_peek", "odd_sleep"].includes(result.album[0].moment), "The photo is kept");
  }, { viewport: phone ? small : standard, isMobile: phone, hasTouch: phone, reducedMotion: "reduce" });

  // 入口の姿で、今日の気分が分かる（文で説明しない）。気分のしるしは読み上げ用で、画面には出さない。
  await check("tetsuko-mood-shows-at-the-entrance", async page => {
    const looks = {};
    // 36日目からの気分（通算日で決まる）: 33 のんびり・46 眠い・40 遊びたい・36 甘えたい・32 ご機嫌ななめ
    for (const [mood, day, text] of [["calm", 33, /見上げている/], ["sleepy", 46, /片目だけ開けた/], ["playful", 40, /狙っている/], ["clingy", 36, /足もとまで来て/], ["grumpy", 32, /そっぽを向いて/]]) {
      const screen = await open(page, { day, record: { sessions: 3, affection: 45, found: ["waiting"] } });
      assert.equal(await screen.getAttribute("data-mood"), mood, `day ${day} is a ${mood} day`);
      const cat = page.locator(dt("tetsuko-cat"));
      assert.match(await page.locator(dt("tetsuko-caption")).textContent(), text);
      looks[mood] = [await cat.getAttribute("data-spot"), await cat.getAttribute("data-pose"), await cat.getAttribute("data-face"), await cat.getAttribute("data-flip")].join("/");
      const sign = page.locator(dt("tetsuko-mood"));
      assert((await sign.boundingBox()).width <= 2, "The mood is not written on the screen");
      assert.match(await sign.getAttribute("aria-label"), /今日は/);
      if (mood === "grumpy") {
        // ご機嫌ななめ: なでようとすると、1回目は知らせるだけ（怒りのしるし）。もう一度で、ハートが少し下がる。
        const before = await hud(page);
        await page.locator(dt("tetsuko-pet")).click();
        await page.locator(".tt-anger").waitFor();
        assert.deepEqual(await hud(page), before, "The first touch on a grumpy day is only a warning");
        await page.locator(dt("tetsuko-pet")).click();
        await page.waitForFunction(value => Number(document.querySelector('[data-test="tetsuko-joy"]').dataset.value) < value, before.joy);
        const after = await hud(page);
        assert.equal(after.joy, 0, "She had less than the drop, so the hearts are empty (never below)");
        assert.equal(after.left, before.left - 1, "A drop uses one of her turns");
      }
      await leaveAndSettle(page);
      await screen.waitFor({ state: "detached" });
    }
    assert.equal(new Set(Object.values(looks)).size, 5, `Each mood looks different at the entrance: ${JSON.stringify(looks)}`);
  }, { reducedMotion: "reduce" });

  await check("tetsuko-feel-wish-zones-pounce-and-joy-peak", async page => {
    const screen = await open(page);
    const get = id => page.locator(dt(`tetsuko-${id}`));
    const caption = () => get("caption").textContent();
    assert.equal(await screen.getAttribute("data-stage"), "3");
    assert.equal(await page.locator(".tt-status .tt-heart").count(), 5, "Five hearts show how happy she is");
    // なかよしが0段の時、ハートの枠は3つ（残りの2つは、まだ開いていない）。肉球のしるしは 0。
    assert.deepEqual(await page.evaluate(() => [...document.querySelectorAll(".tt-status .tt-heart")].map(node => node.dataset.locked)), ["false", "false", "false", "true", "true"]);
    assert.equal(await get("bond").getAttribute("data-level"), "0");
    assert.equal(await get("joy").getAttribute("aria-label"), "ごきげん 1 / 3");
    const turns = (await hud(page)).left;
    assert.equal(await page.locator(`${dt("tetsuko-turns")} i`).count(), turns, "One dot for each turn she will stay");
    // 触らなくても、数秒で頭の上に吹き出しが出て、応えられる道具が知らされる。
    await page.waitForFunction(() => document.querySelector('[data-test="tetsuko-time-screen"]')?.dataset.wish, null, { timeout: 15000 });
    const wish = await screen.getAttribute("data-wish");
    assert(["pet", "play", "brush", "treat", "watch", "decor"].includes(wish), `She shows what she wants (${wish})`);
    assert.equal(await get("wish").isVisible(), true);
    const hint = get("care-hint");
    assert(await hint.isVisible(), "おねだりの字幕に操作を添える");
    assert.match(await hint.innerText(), { pet: /なで/, play: /じゃらし/, brush: /ブラシ/, treat: /おやつ/,
      watch: /待って/, decor: /ほか.*もようがえ/ }[wish]);
    assert.equal(await page.evaluate(() => document.querySelectorAll(".tt-act.asked, .tt-tool.asked").length), wish === "watch" ? 0 : 1, "Exactly the tool that answers is marked");
    // 擬音・反応の一行・怒りのしるし・こぼれるハート・とっておきを記録する。
    await screen.evaluate(node => {
      const feedback = window.__tetsukoFeedback = { pops: [], texts: [], caught: false, held: false, anger: 0, fallen: 0, peak: false };
      new MutationObserver(records => {
        for (const record of records) {
          if (record.attributeName === "data-toy" && (record.oldValue === "held" || node.dataset.toy === "held")) feedback.held = true;
          if (record.attributeName === "data-peak" && node.dataset.peak === "1") feedback.peak = true;
          for (const child of record.addedNodes) {
            if (child.matches?.(".tt-pop")) feedback.pops.push(child.textContent);
            if (child.matches?.(".tt-anger")) feedback.anger += 1;
            if (child.matches?.(".tt-fall-heart")) feedback.fallen += 1;
            if (record.target.matches?.(".tt-text")) feedback.texts.push(child.textContent);
            if (record.target.matches?.(".tt-text") && /抱えこんで/.test(child.textContent)) feedback.caught = true;
          }
        }
      }).observe(node, { childList: true, subtree: true, attributes: true, attributeFilter: ["data-toy", "data-peak"], attributeOldValue: true });
    });
    const petAt = async (rx, ry) => {
      const box = await get("cat").boundingBox();
      await page.mouse.click(box.x + box.width * rx, box.y + box.height * ry);
    };
    // なでる: 触った場所で反応が変わり、ハートが増える。
    const start = await hud(page);
    await petAt(.5, .25);
    await page.waitForFunction(() => /頭を寄せて|お気に入り|目を細めた/.test(document.querySelector('[data-test="tetsuko-caption"]')?.textContent));
    await page.waitForFunction(value => Number(document.querySelector('[data-test="tetsuko-joy"]').dataset.value) > value, start.joy);
    const petted = await hud(page);
    assert.equal(petted.left, start.left - 1, "Petting uses one turn");
    assert.equal(await get("turns").locator("b").innerText(), `あと${petted.left}回`);
    // しっぽ: 1回目は、じろりと見て知らせるだけ（ハートも回数も減らない）。もう一度触ると、ハートが少し下がる。
    await petAt(.14, .86);
    await page.waitForFunction(() => /じろりと見られた/.test(document.querySelector('[data-test="tetsuko-caption"]')?.textContent));
    assert.deepEqual(await hud(page), petted, "The first touch on her tail is only a warning");
    assert(await page.evaluate(() => window.__tetsukoFeedback.anger >= 1 && window.__tetsukoFeedback.pops.includes("じろっ")), "She shows she is annoyed");
    await petAt(.14, .86);
    await page.waitForFunction(() => /ぷいと横を向いた/.test(document.querySelector('[data-test="tetsuko-caption"]')?.textContent));
    const dropped = await hud(page);
    assert.equal(dropped.joy, petted.joy - 8, "Touching it again costs a little");
    assert.equal(dropped.left, petted.left - 1);
    assert(await page.evaluate(() => window.__tetsukoFeedback.fallen >= 1), "A heart falls from the row");
    // じゃらし: 持ち替えると少し引いた画になる。3回で前足、次のひと振りで飛びつき、先がそこにあれば抱えこむ。
    await get("play").click();
    assert.equal(await screen.getAttribute("data-tool"), "toy");
    await get("play").click();
    await get("play").click();
    await get("note").filter({ hasText: "はじめて前足が出た" }).waitFor();
    await get("play").click();
    await page.waitForFunction(() => document.querySelector('[data-test="tetsuko-cat"]')?.dataset.at === "free", null, { timeout: 5000 });
    await page.waitForFunction(() => window.__tetsukoFeedback.caught, null, { timeout: 5000 });
    assert(await page.evaluate(() => window.__tetsukoFeedback.held), "The toy stays in her arms for a moment");
    // おやつ・ブラシも合わせて、ハートの枠（3つ）がいっぱいになると「とっておき」。切り上げにはならず、回数が残っていれば続けられる。
    await settle(page);
    const care = ["treat", "brush"];
    for (let i = 0; i < 6 && !(await page.evaluate(() => window.__tetsukoFeedback.peak)); i += 1) {
      const id = care[i % care.length];
      if ((await hud(page)).hearts < 3 && await get(id).isEnabled()) {
        await get(id).click();
        if (id === "treat") await get("treat-kibble").click();
      }
      await page.waitForTimeout(900);
    }
    await page.waitForFunction(() => window.__tetsukoFeedback.peak, null, { timeout: 15000 });
    await page.waitForFunction(() => /頭をこすりつけて/.test(document.querySelector('[data-test="tetsuko-caption"]')?.textContent), null, { timeout: 5000 });
    const full = await hud(page);
    assert.deepEqual([full.joy, full.hearts], [60, 3], "The hearts fill up to today's limit");
    assert.equal(await screen.getAttribute("data-ended"), null, "A full row is not the end of the visit");
    assert(full.left > 0 && await get("pet").isEnabled(), "She still has turns left");
    // ごきげんが良い間は、とっておきのしぐさを撮らせてくれる。
    await showTools(page);
    await page.waitForFunction(() => document.querySelector('[data-test="tetsuko-photo"]')?.matches(':enabled[data-shy="false"]'));
    await get("photo").click();
    await takePicture(page);
    await finishPicture(page);
    await page.locator('.tt-toast[data-kind="photo"]').waitFor();
    // 手帳に、とっておきを見た通算の回数（前の3回＋今回）と、なかよしの肉球・節目のしるしが出る。
    await get("book").click();
    assert.match(await get("book-joy").textContent(), /4回/);
    assert.equal(await get("book-bond").getAttribute("data-level"), "0");
    assert.equal(await page.locator(`${dt("tetsuko-book-bond")} .tt-paw`).count(), 5);
    assert.deepEqual(await page.evaluate(() => [...document.querySelectorAll('[data-test="tetsuko-book-bond"] .tt-bond-mark')].map(node => `${node.dataset.mark}:${node.dataset.got}`)),
      ["acorn:false", "cap:false", "ember:false", "feather:false", "ember:false"], "The marks under the paws show what each step brings");
    // 肉球の列を押すと、右のページに、おみやげの並び（まだの物は影と「？？？」）が出る。
    await get("book-bond").click();
    assert.deepEqual(await page.evaluate(() => [...document.querySelectorAll('[data-test="tetsuko-book-gift-detail"] li')].map(node => `${node.dataset.gift}:${node.dataset.got}:${node.querySelector("b").textContent}`)),
      ["acorn:false:？？？", "cap:false:？？？", "feather:false:？？？"], "Keepsakes she has not brought yet stay hidden");
    await get("panel-close").click();
    // 付き合ってくれる回数を使い切ると「今日はこれぐらいにしておこう。」と切り上げ、帰りの札が出る（ハート3つ → なかよし +7）。
    for (let i = 0; i < 16 && await screen.getAttribute("data-ended") !== "turns"; i += 1) {
      if (await get("brush").isEnabled()) await get("brush").click();
      await page.waitForTimeout(700);
    }
    await page.waitForFunction(() => document.querySelector('[data-test="tetsuko-time-screen"]')?.dataset.ended === "turns", null, { timeout: 15000 });
    assert.equal((await hud(page)).left, 0);
    assert.equal(await get("turns").getAttribute("aria-label"), "あと 0 回");
    assert.equal(await page.evaluate(() => document.querySelector('[data-test="tetsuko-visit-notice"]').textContent), "今日のふれあいはおしまい");
    assert((await page.evaluate(() => window.__visitNotices)).includes("そろそろおしまい"));
    assert(await page.evaluate(() => window.__tetsukoFeedback.texts.some(text => /今日はこれぐらいにしておこう。$/.test(text))), "She wraps the day up");
    const card = get("result");
    await card.waitFor();
    assert.deepEqual([await card.getAttribute("data-hearts"), await card.getAttribute("data-gain"), await card.getAttribute("data-level"), await card.getAttribute("data-gifts")], ["3", "7", "0", ""]);
    assert.equal(await card.locator(".tt-result-gain").innerText(), "+7");
    assert.equal(await card.locator(".tt-paw").count(), 5);
    assert.equal(await get("pet").isVisible(), false, "The result card takes the place of the tools");
    // 回数を使い切った後は操作ボタンが止まり、だらだら続けられない。
    for (const id of ["pet", "play", "brush", "treat", "decor"]) {
      assert.equal(await get(id).isDisabled(), true, `${id} locks after the wrap-up`);
    }
    const { result, settled, flags } = await leaveAndSettle(page);
    assert.equal(result.meaningful, true);
    assert.equal(result.peaks, 1);
    assert.equal(result.affectionUp, true);
    assert.equal(result.endReason, "turns");
    assert.equal(result.hearts, 3);
    assert(result.found.includes("first_rub") && result.found.includes("hug_toy"));
    assert(result.album.length >= 1);
    assert.deepEqual(settled, { committed: true, stamina: 12 }, "The same settle point as before: one visit, 12 stamina");
    assert.equal(flags._ch3_outings.tetsuko, 6);
    assert.equal(flags._tetsuko_time.peaks, 4, "The lifetime count of happy peaks is kept for the notebook");
    assert.equal(flags._tetsuko_time.affection, 7, "Three hearts at the end grow the bond by 7");
    assert.deepEqual(flags._tetsuko_time.gifts, []);
    assert.equal(flags._tetsuko_time.playedDay, 36, "Today is marked as already played");
    assert.equal(result.care, 7);
    assert.equal(await screen.count(), 0);
  });

  // 嫌がることばかりして終わる日: しっぽを触り続けると、ハートが下がったまま回数を使い切る。なかよしは減らず、少しだけ伸びる。
  // 節目（肉球1つ＝20）をまたぐので、帰りの札に、おみやげ（どんぐり）と、次から増えるハートの枠が出る。
  await check("tetsuko-feel-bad-visit-still-grows-the-bond-a-little", async page => {
    const screen = await open(page, { record: { sessions: 3, peaks: 1, affection: 18, found: ["waiting", "first_rub"] } });
    const get = id => page.locator(dt(`tetsuko-${id}`));
    const box = await get("cat").boundingBox();
    const start = await hud(page);
    assert.deepEqual([start.joy, start.cap], [20, 3], "A clingy day starts a little higher; three heart slots at paw level 0");
    for (let i = 0; i < 14 && await screen.getAttribute("data-ended") !== "turns"; i += 1) {
      // しっぽは体の後ろ側（向きを変えた後は反対側）。
      const flipped = await get("cat").getAttribute("data-flip") === "true";
      if (await get("pet").isEnabled()) await page.mouse.click(box.x + box.width * (flipped ? .86 : .14), box.y + box.height * .86);
      await page.waitForTimeout(300);
    }
    await page.waitForFunction(() => document.querySelector('[data-test="tetsuko-time-screen"]')?.dataset.ended === "turns", null, { timeout: 10000 });
    const end = await hud(page);
    assert.deepEqual([end.joy, end.hearts, end.left], [6, 0, 0], "Her hearts dropped twice (8 and 6) and then she just ignored it");
    assert.match(await get("caption").textContent(), /今日はこれぐらいにしておこう。|どんぐり/);
    const card = get("result");
    await card.waitFor();
    assert.deepEqual([await card.getAttribute("data-hearts"), await card.getAttribute("data-gain"), await card.getAttribute("data-level"), await card.getAttribute("data-up"),
      await card.getAttribute("data-cap-up"), await card.getAttribute("data-gifts")], ["0", "2", "1", "true", "true", "acorn"]);
    assert.equal(await card.getAttribute("data-embers"), "", "No ember at the first paw");
    await get("result-gift-acorn").waitFor({ timeout: 10000 });
    assert.match(await get("result-gift-acorn").innerText(), /どんぐり/);
    assert.deepEqual(await card.evaluate(node => [...node.querySelectorAll(".tt-result-hearts .tt-heart")].map(heart => heart.dataset.locked)),
      ["false", "false", "false", "false", "true"], "The fourth heart slot opens from the next visit");
    for (const id of ["pet", "play", "brush", "treat", "decor"]) {
      assert.equal(await get(id).isDisabled(), true, `${id} locks on the wrap-up`);
    }
    // 帰るを押さなくても切り上げ後に自動で閉じ、その日の来訪が確定できる。
    await page.waitForFunction(() => window.__tetsukoResult, null, { timeout: 15000 });
    const { result, settled, flags } = await page.evaluate(async () => {
      const time = await import("./js/minigames/tetsuko-time.js");
      const settled = time.settleTetsukoTime(window.__tetsukoValue, window.__tetsukoResult);
      return { result: window.__tetsukoResult, settled, flags: window.__tetsukoValue.flags };
    });
    assert.equal(result.meaningful, true);
    assert.equal(result.endReason, "turns");
    assert.deepEqual([result.hearts, result.care, result.newGifts], [0, 2, ["acorn"]]);
    assert.equal(settled.committed, true);
    assert.equal(flags._tetsuko_time.affection, 20, "The bond never goes down; a poor visit still adds a little");
    assert.deepEqual(flags._tetsuko_time.gifts, ["acorn"]);
    assert.equal(flags._tetsuko_time.playedDay, 36);
    assert.equal(await screen.count(), 0);
    // 次の日: ハートの枠が4つに増え、手帳で、おみやげを見られる。
    await open(page, { again: true });
    assert.deepEqual([(await hud(page)).cap, await get("bond").getAttribute("data-level")], [4, "1"]);
    await showTools(page);
    await get("book").click();
    assert.equal(await get("book-bond").getAttribute("data-level"), "1");
    await get("book-bond").click();
    assert.equal(await get("book-bond").getAttribute("aria-pressed"), "true");
    assert.match(await get("book-gift-acorn").innerText(), /どんぐり/);
    assert.equal(await get("book-gift-acorn").getAttribute("data-got"), "true");
    assert((await get("book-gift-acorn").locator("img").getAttribute("src")).includes("gift_acorn.webp"));
    assert.equal(await get("book-gift-cap").getAttribute("data-got"), "false");
    await get("panel-close").click();
    await leaveAndSettle(page);
  }, { reducedMotion: "reduce" });

  // なかよし（肉球）は来訪をまたいで溜まる。ハート（ごきげん）は来るたびに始めから。
  // ハート3つで自分から帰ると、見送ってくれて、帰りの札が出る。肉球が5つになった確定で一度だけ知らせ、同じ日の二度目は確定しない。
  // 5つの後は5つのまま（次の来訪でも、もう一度は知らせない）。
  await check("tetsuko-feel-bond-carries-over-and-fills-to-five", async page => {
    await page.evaluate(async () => {
      const { on } = await import("./js/core/bus.js");
      window.__hearts = [];
      on("tetsuko-hearts", event => window.__hearts.push({ affection: event.affection, full: event.full, same: event.state === window.__tetsukoValue }));
    });
    const screen = await open(page, { record: { sessions: 9, peaks: 9, affection: 93, found: ["waiting"], gifts: ["acorn", "cap", "feather"] } });
    const get = id => page.locator(dt(`tetsuko-${id}`));
    const hearts = async () => [Number(await get("joy").getAttribute("data-value")), await get("joy").getAttribute("aria-label")];
    assert.deepEqual(await hearts(), [36, "ごきげん 1 / 5"], "The hearts start fresh each visit (higher with a closer bond, and on a clingy day)");
    assert.equal(await get("bond").getAttribute("data-level"), "4", "The bond is where the last visits left it");
    assert.equal((await hud(page)).left, 10, "She stays for more turns when the bond is close");
    assert.equal(await get("turns").locator("b").innerText(), "あと10回");
    const status = await page.locator(".tt-status").boundingBox();
    assert(status.x + status.width < (await get("pantry-open").boundingBox()).x, "残り2桁でも置きごはんと重ならない");
    assert.deepEqual(await page.evaluate(() => [...document.querySelectorAll(".tt-status .tt-heart")].map(node => node.dataset.locked)), ["false", "false", "false", "false", "false"]);
    await get("treat").click();
    await get("treat-kibble").click();
    await waitCaption(page, TREAT_CAPTION);
    await get("brush").click();
    await page.waitForFunction(() => Number(document.querySelector('[data-test="tetsuko-joy"]')?.dataset.hearts) >= 3, null, { timeout: 15000 });
    assert.deepEqual(await page.evaluate(() => window.__hearts), [], "Nothing is announced before she goes home");
    // 自分から帰る: 見送ってくれて、帰りの札（ハート3つ → なかよし +7 で肉球5つ）が出てから閉じる。
    await get("time-back").click();
    await page.locator(dt("tetsuko-quit-confirm")).click();
    await waitCaption(page, LEAVE_CAPTION, 30000);
    const card = get("result");
    await card.waitFor();
    assert.equal(await screen.getAttribute("data-ended"), "leave");
    assert.deepEqual([await card.getAttribute("data-hearts"), await card.getAttribute("data-gain"), await card.getAttribute("data-level"), await card.getAttribute("data-full")], ["3", "7", "5", "true"]);
    assert.equal(await card.getAttribute("data-embers"), "100", "Reaching five paws shows the reward on the card");
    await get("result-ember-100").waitFor({ timeout: 10000 });
    assert.equal(await get("result-ember-100").innerText(), "経験値");
    await page.waitForFunction(() => window.__tetsukoResult, null, { timeout: 30000 });
    const first = await page.evaluate(async () => {
      const time = await import("./js/minigames/tetsuko-time.js");
      const settled = time.settleTetsukoTime(window.__tetsukoValue, window.__tetsukoResult);
      return { result: window.__tetsukoResult, settled, flags: window.__tetsukoValue.flags };
    });
    assert.equal(first.result.endReason, null, "She was not out of turns; you chose to leave");
    assert(first.result.found.includes("see_off"), "With three hearts she sees you off");
    assert.equal(first.flags._tetsuko_time.affection, 100);
    assert.equal(first.flags._tetsuko_time.playedDay, 36);
    assert.deepEqual(await page.evaluate(() => window.__hearts), [{ affection: 100, full: true, same: true }], "Five paws are announced once, when settled");
    // 同じ日はもう遊んだ扱いになり、二重確定しない。
    const sameDay = await page.evaluate(async () => {
      const time = await import("./js/minigames/tetsuko-time.js");
      return {
        played: time.tetsukoPlayedToday(window.__tetsukoValue),
        again: time.settleTetsukoTime(window.__tetsukoValue, { ...window.__tetsukoResult, visitKey: "3:36:1:1" }),
      };
    });
    assert.equal(sameDay.played, true);
    assert.deepEqual(sameDay.again, { committed: false });
    // 次の日（のんびりの日）: 肉球は5つのまま。ハートは始めから。もう一度は知らせない。
    await open(page, { again: true });
    assert.equal(await get("bond").getAttribute("data-level"), "5", "Five paws stay five");
    assert.deepEqual(await hearts(), [30, "ごきげん 1 / 5"], "Hearts start over (from one and a half at the closest bond)");
    await get("pet").click();
    const second = await leaveAndSettle(page);
    assert.equal(second.result.care, 0, "Nothing more to add at five paws");
    assert.equal(second.flags._tetsuko_time.affection, 100);
    assert.equal(second.flags._tetsuko_time.playedDay, 37);
    assert.equal(await page.evaluate(() => window.__hearts.length), 1, "Never announced twice");
  }, { reducedMotion: "reduce" });

  // 膝の上は、重ね合わせではなく一枚絵（膝ごと描いた、てつこ）。気を許した段階で、ハートが4つ以上の時に、そばで待つと乗ってくる。
  // 乗ってきた時は起きている絵、そのまま見守ると寝ている絵。その間、猫の立ち絵・しぐさの絵は隠す。
  await check("tetsuko-lap-scene-is-one-picture", async page => {
    const screen = await open(page, { record: { sessions: 9, affection: 100, found: ["waiting", "paws_together"], gifts: ["acorn", "cap", "feather"] } });
    const get = id => page.locator(dt(`tetsuko-${id}`));
    assert.equal(await screen.getAttribute("data-art-scenes"), "lap_nap lap_sit");
    await get("treat").click();
    await get("treat-kibble").click();
    await waitCaption(page, TREAT_CAPTION);
    await get("brush").click();
    await page.waitForTimeout(800);
    await get("brush").click();
    await page.waitForTimeout(800);
    await get("pet").click();
    await page.waitForFunction(() => Number(document.querySelector('[data-test="tetsuko-joy"]')?.dataset.hearts) >= 4, null, { timeout: 15000 });
    assert.equal(await screen.getAttribute("data-lap"), "", "Not on the lap yet");
    // 触らずに待つと、隣で見守ったことになり、膝に乗ってくる。
    await page.waitForFunction(() => document.querySelector('[data-test="tetsuko-time-screen"]')?.dataset.lap === "1", null, { timeout: 45000 });
    const art = page.locator(".tt-lap-art");
    assert.match(await art.getAttribute("src"), /scene_lap_sit\.webp/, "She is awake when she has just climbed on");
    assert.match(await get("caption").textContent(), /膝に乗ってきた/);
    assert.match(await page.locator(".tt-line").textContent(), /起こすなよ/);
    assert.equal(await get("cat").getAttribute("data-scene"), "lap");
    await page.waitForFunction(() => document.querySelector(".tt-lap-art")?.complete);
    // 立ち絵は、ふっと消える（0.3秒）。消えきるのを待ってから確かめる。
    await page.waitForFunction(() => getComputedStyle(document.querySelector('[data-test="tetsuko-cat"] .tt-cat-body')).opacity === "0", null, { timeout: 5000 });
    const look = await page.evaluate(() => {
      const cat = document.querySelector('[data-test="tetsuko-cat"]'), art = document.querySelector(".tt-lap-art");
      // 絵の下端は、縦の操作板のすぐ上にある庭の下端とそろえる。
      const frame = document.querySelector(".tt-yard").getBoundingClientRect(), box = art.getBoundingClientRect(), hit = cat.getBoundingClientRect();
      return { body: getComputedStyle(cat.querySelector(".tt-cat-body")).opacity, shadow: getComputedStyle(cat.querySelector(".tt-cat-shadow")).opacity, shown: art.naturalWidth > 0 || !art.complete,
        ratio: box.width / box.height, bottom: (box.bottom - frame.top) / frame.height, centre: (box.left + box.width / 2 - frame.left) / frame.width,
        overlap: hit.left < box.left + box.width * .6 && hit.right > box.left + box.width * .4 && hit.top < box.top + box.height * .6 && hit.bottom > box.top + box.height * .3 };
    });
    assert.deepEqual([look.body, look.shadow], ["0", "0"], "The separate cat picture is hidden while the one-piece lap picture shows");
    assert(Math.abs(look.ratio - 1400 / 900) < .02, "The picture keeps its shape");
    assert(Math.abs(look.bottom - 1) <= .01, "The lap reaches the bottom of the yard above the controls");
    assert(Math.abs(look.centre - .5) < .02, "She sits in the middle of the screen");
    assert(look.overlap, "Petting still lands on her (the touch area sits on the drawn cat)");
    // そのまま見守ると寝る（寝ている絵に替わる）。膝の上でなでると、起きて喉を鳴らす。
    await page.waitForFunction(() => /scene_lap_nap\.webp/.test(document.querySelector(".tt-lap-art")?.getAttribute("src")), null, { timeout: 30000 });
    assert.equal(await get("cat").getAttribute("data-face"), "sleep");
    await showTools(page);
    await get("photo").click();
    await takePicture(page);
    await finishPicture(page);
    await page.locator('.tt-toast[data-kind="photo"]').waitFor();
    assert.match(await page.locator('.tt-toast[data-kind="photo"] .tt-thumb img').getAttribute("src"), /scene_lap_nap\.webp/, "The photo of the lap nap uses the same picture");
    await get("pet").click();
    await page.waitForFunction(() => /scene_lap_sit\.webp/.test(document.querySelector(".tt-lap-art")?.getAttribute("src")));
    assert.match(await get("caption").textContent(), new RegExp(LAP_CAPTION));
    // ほかの遊びを始めると、膝から降りて、立ち絵に戻る。
    await get("play").click();
    await page.waitForFunction(() => document.querySelector('[data-test="tetsuko-time-screen"]')?.dataset.lap === "");
    assert.equal(await get("cat").getAttribute("data-scene"), "");
    await page.waitForFunction(() => getComputedStyle(document.querySelector('[data-test="tetsuko-cat"] .tt-cat-body')).opacity === "1", null, { timeout: 5000 });
    const { result } = await leaveAndSettle(page);
    assert(result.found.includes("lap_nap"));
    assert(result.album.some(entry => entry.moment === "lap_nap"));
  });

  // 終わりが近づくと、終わる前に予告が出る（読み上げ用の「そろそろおしまい」。画面は、残りの回数の丸が点滅する色に変わる）。
  // 見守りだけだと回数が進まないことがあるため、ここはなでる操作で回数を重ね、予告が「おしまい」より先に記録されることを確かめる。
  await check("tetsuko-ending-notice-before-wrap-up", async page => {
    await open(page, { record: { sessions: 3, affection: 20, found: ["waiting"] } });
    const get = id => page.locator(dt(`tetsuko-${id}`));
    await get("pet").click();
    const petAt = async (rx, ry) => {
      const box = await get("cat").boundingBox();
      await page.mouse.click(box.x + box.width * rx, box.y + box.height * ry);
    };
    let shown = false;
    for (let i = 0; i < 8 && !shown; i += 1) {
      await petAt(.5, .25);
      await page.waitForTimeout(1200);
      shown = await page.evaluate(() => (window.__visitNotices || []).includes("そろそろおしまい"));
    }
    assert(shown, "終了前に「そろそろおしまい」の予告が出る");
    const turns = page.locator(dt("tetsuko-turns"));
    assert(await turns.isVisible(), "残りの回数の丸が見えている");
    assert.equal(await turns.getAttribute("data-low"), "true", "残り2回から、丸の色が変わる");
    assert(Number(await turns.getAttribute("data-left")) <= 2);
    assert.equal(await turns.locator("b").innerText(), `あと${await turns.getAttribute("data-left")}回`);
    const box = await turns.boundingBox();
    assert(box && box.width > 0 && box.x >= 0 && box.x + box.width <= small.width, "縦画面内に丸が収まる");
    const dots = await turns.locator("i").evaluateAll(nodes => nodes.map(node => node.getBoundingClientRect().width));
    assert(dots.every(width => width >= 4), `丸は見える大きさ（実寸 ${Math.min(...dots).toFixed(1)}px）`);
  }, { viewport: small, reducedMotion: "reduce" });

  // 触らずに眺めているだけでも、隣で見守ったことになる（「そっと見守る」のボタンは無い）。てつこは自分で動き、帰ると来訪が数えられる。
  await check("tetsuko-feel-just-watching-counts-as-being-with-her", async page => {
    const screen = await open(page, { record: { sessions: 3, found: ["waiting"] } });
    assert.equal(await page.locator(dt("tetsuko-watch")).count(), 0, "No button for sitting beside her");
    assert.equal(await page.locator(dt("tetsuko-catch")).count(), 0, "No button for stopping the toy");
    assert.deepEqual(await page.evaluate(() => [...document.querySelectorAll(".tt-dock .tt-act-label")].map(node => node.textContent)),
      ["なでる", "じゃらし", "ブラシ", "おやつ", "ほか"], "手元には4つの道具と「ほか」が並ぶ");
    await page.waitForFunction(() => /前足をそろえて|膝に乗ってきた/.test(document.querySelector('[data-test="tetsuko-caption"]')?.textContent), null, { timeout: 40000 });
    // 庭の端へスクロールしようとしても、縦画面の道具や外枠は横にずれない。
    const shifted = await page.evaluate(async () => {
      const host = document.querySelector('[data-test="tetsuko-time-screen"]');
      document.querySelector(".tt-cam-play").scrollIntoView({ block: "end", inline: "end" });
      host.scrollLeft = 400; host.scrollTop = 200;
      await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      return [host.scrollLeft, host.scrollTop];
    });
    assert.deepEqual(shifted, [0, 0], "The screen never scrolls sideways");
    // しぐさの絵はどれも右向きで、向き（data-flip）の時に左右を返す。歩く間は歩く向きが勝つ（歩きの絵が後ろ向きに進まない）。
    const facing = await page.evaluate(() => {
      const cat = document.querySelector('[data-test="tetsuko-cat"]'), pose = cat.querySelector(".tt-cat-pose");
      const keep = { walk: cat.dataset.walk, flip: cat.dataset.flip };
      const read = (walk, flip) => {
        if (walk) cat.dataset.walk = walk; else delete cat.dataset.walk;
        cat.dataset.flip = flip;
        return getComputedStyle(pose).scale;
      };
      const seen = [read("left", "false"), read("left", "true"), read("right", "true"), read("", "true"), read("", "false")];
      if (keep.walk) cat.dataset.walk = keep.walk; else delete cat.dataset.walk;
      cat.dataset.flip = keep.flip;
      return seen;
    });
    assert.deepEqual(facing, ["-1 1", "-1 1", "none", "-1 1", "none"], "Walking faces the way she walks; otherwise the art turns with her");
    const { result, settled, flags } = await leaveAndSettle(page);
    assert.equal(result.meaningful, true, "Just watching her counts");
    assert(result.found.includes("paws_together") || result.found.includes("lap_nap"));
    assert.equal(settled.committed, true);
    assert.equal(flags._ch3_outings.tetsuko, 6);
    assert.equal(flags._tetsuko_time.playedDay, 36);
    assert.equal(await screen.count(), 0);
  });

  // すぐ帰れば、何も確定しない（見守ったことになるのは、数秒そばにいた時だけ）。動きを減らす設定でも遊べる（跳ばずに結果だけ出る）。
  await check("tetsuko-feel-reduced-motion-plays-without-leaps", async page => {
    const screen = await open(page);
    const get = id => page.locator(dt(`tetsuko-${id}`));
    assert.equal(await screen.getAttribute("data-reduced"), "true");
    for (let i = 0; i < 4; i += 1) await get("play").click();
    await page.waitForFunction(() => /抱えこんで/.test(document.querySelector('[data-test="tetsuko-caption"]')?.textContent), null, { timeout: 5000 });
    assert.notEqual(await get("cat").getAttribute("data-at"), "free", "She does not leap when motion is reduced");
    assert.equal(await page.locator(".tt-bit").count(), 0, "No flying bits when motion is reduced");
    const { result } = await leaveAndSettle(page);
    assert.equal(result.meaningful, true);
    assert(result.found.includes("hug_toy"));
  }, { reducedMotion: "reduce" });

  await check("tetsuko-pounce-lands-even-with-help-open", async page => {
    const screen = await open(page);
    const cat = page.locator(dt("tetsuko-cat"));
    const startWidth = (await cat.boundingBox()).width;
    // 飛びつきと「？」を同じフレームで操作し、着地タイマーより先にパネルを開く。
    await screen.evaluate(node => {
      const play = node.querySelector('[data-test="tetsuko-play"]');
      for (let i = 0; i < 4; i += 1) play.click();
      node.querySelector('[data-test="tetsuko-help"]').click();
    });
    assert.equal(await screen.getAttribute("data-panel"), "help");
    await page.waitForFunction(() => {
      const caption = document.querySelector('[data-test="tetsuko-caption"]');
      return /抱えこんで|空振り/.test(caption?.textContent);
    });
    assert.notEqual(await cat.getAttribute("data-art"), "leap", "The jump sprite clears even if the landing art is still loading");
    assert(Math.abs((await cat.boundingBox()).width - startWidth) < 1, "じゃらしに飛びついても同じ床の上で体格を保つ");
    await page.keyboard.press("Escape");
    assert.equal(await screen.getAttribute("data-panel"), "");
    assert.notEqual(await cat.getAttribute("data-art"), "leap");
  });

  await check("tetsuko-decor-rejects-overlap-and-returns-drag", async page => {
    await open(page, { record: { sessions: 3, props: { floor: "tunnel" } } });
    await showTools(page);
    await page.locator(dt("tetsuko-decor")).click();
    const box = page.locator(dt("tetsuko-item-box"));
    await box.click();
    const bed = page.locator(dt("tetsuko-slot-bed"));
    assert.equal(await bed.getAttribute("data-allowed"), "false", "A floor tunnel blocks the bed-side box");
    assert.equal(await bed.evaluate(node => getComputedStyle(node).borderTopColor), "rgb(211, 61, 54)", "Invalid spot is framed red");
    const from = await box.boundingBox(), to = await bed.boundingBox();
    await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
    await page.mouse.down();
    await page.mouse.move(to.x + to.width / 2, to.y + to.height / 2, { steps: 8 });
    await page.mouse.up();
    assert.equal(await page.locator('.tt-slot[data-slot="floor"]').getAttribute("data-prop"), "tunnel", "The original prop stays put");
    assert.equal(await page.locator('.tt-slot[data-slot="bed"]').getAttribute("data-prop"), "", "Invalid drop adds nothing");
    await page.locator(dt("tetsuko-item-cushion")).click();
    await page.locator(dt("tetsuko-slot-bench")).click();
    assert.equal(await page.locator('.tt-slot[data-slot="bench"]').getAttribute("data-prop"), "cushion", "Small props still fit on the bench");
    const floor = page.locator(dt("tetsuko-slot-floor"));
    const floorRect = await floor.boundingBox(), benchRect = await page.locator(dt("tetsuko-slot-bench")).boundingBox();
    await page.mouse.move(floorRect.x + floorRect.width / 2, floorRect.y + floorRect.height / 2);
    await page.mouse.down();
    await page.mouse.move(benchRect.x + benchRect.width / 2, benchRect.y + benchRect.height / 2, { steps: 8 });
    await page.mouse.up();
    assert.equal(await page.locator('.tt-slot[data-slot="floor"]').getAttribute("data-prop"), "tunnel", "Rejected move returns the placed prop to its floor slot");
  }, { reducedMotion: "reduce" });
});
