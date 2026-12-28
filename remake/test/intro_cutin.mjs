// 初登場カットイン（vn/intro.js）: 全キャラの見た目が画面に収まるか、名乗った直後に一度だけ出るかを確かめる。
// サーバーを8123で起動後: node remake/test/intro_cutin.mjs   （SHOTS=<フォルダ> で各キャラの画像を保存）
import { savePortrait } from "./browser/portrait.mjs";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)("playwright");
const browser = await chromium.launch({ headless: true,
  ...(process.env.CHROME_EXECUTABLE_PATH ? { executablePath: process.env.CHROME_EXECUTABLE_PATH } : {}),
});
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  await page.clock.install();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(process.env.BASE_URL || "http://127.0.0.1:8123/remake/");
  await page.waitForSelector('[data-test="title-new"]');
  const ids = await page.evaluate(async () => {
    const core = await import("./js/core/state.js"), { DB } = await import("./js/core/data.js");
    const intro = await import("./js/vn/intro.js"), vn = await import("./js/vn/engine.js");
    core.newGame();
    const { introFlavor } = await import("./js/vn/intro-flavors.js");
    window.T = { core, DB, intro, introFlavor, vn };
    return Object.keys(DB.characters).filter((id) => DB.characters[id].intro_cutin);
  });
  assert(ids.length >= 20, `カットインのデータが少ない（${ids.length}人）`);
  const flavorCases = await page.evaluate(() => Object.fromEntries(
    ["hiyori", "samechan", "ayatori", "steve", "master_hookah", "sheikh", "uezono", "oneesan", "ageha", "unknown"].map((id) => [id, T.introFlavor(id)]),
  ));
  assert.deepEqual(flavorCases.hiyori, { main: "ピーチ" });
  for (const id of ["oneesan", "unknown"]) {
    assert.equal(flavorCases[id], null, `${id}: 未確定・正体を伏せる好みを表示しない`);
  }
  assert.deepEqual([flavorCases.ayatori, flavorCases.steve, flavorCases.master_hookah, flavorCases.sheikh, flavorCases.uezono],
    [{ main: "アールグレイ" }, { main: "マウンテンミスト" }, { main: "ライチ" }, { main: "グレープ" }, { main: "レモン" }],
    "正本で決まっている好みを表示する");
  assert.deepEqual(flavorCases.samechan, { main: "スプリングウォーター" });
  const brandNames = await page.evaluate((ids) => ids.flatMap((id) => {
    const f = T.introFlavor(id);
    const text = f ? `${f.main}${f.small || ""}` : "";
    return /アフサール|ドバジ|ナイトサイド|\bA[HF]\b|\bNS\b/.test(text) ? [`${id}: ${text}`] : [];
  }), ids);
  assert.deepEqual(brandNames, [], "カットインの好きなフレーバーにメーカー名を付けない");
  assert.equal(await page.evaluate(() => T.introFlavor("__proto__")), null, "未登録の特殊IDを表示しない");
  // 2026-11-02 オーナー指定: 人物絵の寄り・引きの違いを配置で吸収し、全員ほぼ同じ頭の大きさで出す（ココタンは全身）
  const unscaled = await page.evaluate(async (ids) => {
    const g = await import("./js/vn/intro-graphic.js");
    return ids.filter((id) => id !== "pakki" && g.graphicIntro(id, "graphic") && !g.hasScaledFrame(id));
  }, ids);
  assert.deepEqual(unscaled, [], "頭の大きさをそろえる配置が無い（heads.json を測って tools/intro_graphic_frames.py を実行）");
  assert.deepEqual(flavorCases.ageha, { main: "しろくまグミ／あかくまグミ" });
  assert.equal(await page.evaluate(() => T.introFlavor("ageha", "unknown")), null, "正体不明版で好みを表示しない");

  // 1) 全員: 二つ名・名前・一言が画面（1280×720）の中に収まり、文字が空でない
  for (const id of ids) {
    await page.evaluate((id) => { T.core.state.met[id] = true; T.done = T.intro.playIntro(id); }, id);
    await page.waitForSelector(`.cutin.in[data-char="${id}"]`);
    // 保持タイマーを止めたまま登場アニメーションの着地点と手動入力を確認する。
    await page.clock.pauseAt(new Date(await page.evaluate(() => Date.now()) + 150));
    await page.locator(".cutin").evaluate(host => {
      for (const animation of host.getAnimations({ subtree: true })) {
        if (Number.isFinite(animation.effect.getComputedTiming().endTime)) animation.finish();
      }
    }); // 一言とフレーバーが出そろうまで（静の型が最も遅い）
    const box = await page.evaluate(() => {
      const stage = document.querySelector("#stage").getBoundingClientRect();
      const k = stage.width / 1280;
      const r = (sel) => {
        const n = document.querySelector(`.cutin ${sel}`);
        if (!n) return null;
        const b = n.getBoundingClientRect();
        return { text: n.textContent, left: (b.left - stage.left) / k, right: (b.right - stage.left) / k, top: (b.top - stage.top) / k, bottom: (b.bottom - stage.top) / k };
      };
      return { title: r(".ci-title"), name: r(".ci-name"), line: r(".ci-line"), flavor: r(".ci-flavor"), portrait: !!document.querySelector(".cutin img.ci-portrait") };
    });
    for (const key of ["title", "name", "line"]) {
      const b = box[key];
      assert(b && b.text.trim(), `${id}: ${key} が空`);
      assert(b.left >= 0 && b.right <= 1280 && b.top >= 0 && b.bottom <= 720, `${id}: ${key}「${b.text}」が画面からはみ出す ${JSON.stringify(b)}`);
    }
    const expectedFlavor = await page.evaluate((id) => T.introFlavor(id), id);
    assert.equal(!!box.flavor, !!expectedFlavor, `${id}: フレーバー札の有無`);
    if (box.flavor) {
      assert.equal(box.flavor.text, `好きなフレーバー${expectedFlavor.main}${expectedFlavor.small || ""}`);
      assert(box.flavor.left >= 0 && box.flavor.right <= 1280 && box.flavor.top >= 0 && box.flavor.bottom <= 720,
        `${id}: フレーバー札が画面からはみ出す ${JSON.stringify(box.flavor)}`);
      assert(box.line.bottom < box.flavor.top, `${id}: フレーバーは一言の下に重ならず置く`);
    }
    assert(box.name.right <= 1280 - 40, `${id}: 名前「${box.name.text}」が右端に詰まりすぎ`);
    assert.equal(await page.locator('.cutin .ci-full').count(), 0, `${id}: 括弧付きの本名が表示されている`);
    if (process.env.SHOTS) await savePortrait(page, { path: `${process.env.SHOTS}/cutin_${id}.png` });
    await page.locator(".cutin").click({ force: true });
    await page.keyboard.press("Enter");
    assert.equal(await page.locator(".cutin:not(.out)").count(), 1, `${id}: クリック/Enterで演出を飛ばせてしまう`);
    // 表示と入力を確認した後は、保持時間の残りをテスト時計で進めて自動終了を待つ。
    await page.clock.fastForward(4000);
    await page.clock.resume();
    await page.evaluate(() => T.done);
    assert.equal(await page.locator(".cutin").count(), 0, `${id}: 自動で閉じない`);
  }

  // 1a) 名前の書き方: 「漢字《よみ》」でふりがな、「｜」で範囲を明示、半角空白は苗字と名前のあいだの小さな空き
  const split = await page.evaluate(async () => {
    const { nameParts, plainName } = await import("./js/vn/intro-art.js");
    const cases = [T.intro.introName("hajime").source, T.DB.characters.ayatori.intro_cutin.display_name, "神崎《かんざき》 竜二《りゅうじ》（組長《くみちょう》）", "｜†黒羅雨℃†《くらうど》", "茶《ちゃ》の店", "あげは"];
    return cases.map((text) => ({ parts: nameParts(text), plain: plainName(text) }));
  });
  assert.equal(await page.evaluate(() => T.DB.characters.hajime.name), "はじめ / 逢縁 はじめ（あぶち はじめ）");
  assert.deepEqual(split, [
    { parts: [{ text: "逢縁", ruby: "あぶち" }, { gap: true }, { text: "はじめ" }], plain: "逢縁はじめ" },
    { parts: [{ text: "洞吹", ruby: "ほらぶき" }, { gap: true }, { text: "陣", ruby: "じん" }], plain: "洞吹陣" },
    { parts: [{ text: "神崎", ruby: "かんざき" }, { gap: true }, { text: "竜二", ruby: "りゅうじ" }, { text: "（" }, { text: "組長", ruby: "くみちょう" }, { text: "）" }], plain: "神崎竜二（組長）" },
    { parts: [{ text: "†黒羅雨℃†", ruby: "くらうど" }], plain: "†黒羅雨℃†" },
    // ふりがなの無い漢字（店）は、かなと分けた別の部分になる（全ての漢字にふりがなが付いているかの確認に使う）
    { parts: [{ text: "茶", ruby: "ちゃ" }, { text: "の" }, { text: "店" }], plain: "茶の店" },
    { parts: [{ text: "あげは" }], plain: "あげは" },
  ], "名前の書き方の読み取り");
  // ふりがなは全員共通（2026-11-06）: 名前に漢字がある人は、全ての漢字にふりがなを付ける
  const unruby = await page.evaluate(async (ids) => {
    const { nameParts } = await import("./js/vn/intro-art.js");
    return ids.flatMap((id) => nameParts(T.intro.introName(id).source).filter((part) => !part.ruby && /\p{Script=Han}/u.test(part.text || "")).map((part) => `${id}: ${part.text}`));
  }, ids);
  assert.deepEqual(unruby, [], "ふりがなの無い漢字がある");

  // 1b) 絵柄の切り替え: 既定は新しいグラフィック絵柄、設定 classic で旧の立ち絵へ戻る（2026-10-31）
  const artFor = async (id, style) => {
    const src = await page.evaluate(([id, style]) => {
      T.core.config.introArtStyle = style;
      T.core.newGame().met[id] = true;
      T.done = T.intro.playIntro(id);
    }, [id, style]).then(() => page.waitForSelector(`.cutin.in[data-char="${id}"] img.ci-portrait`))
      .then(() => page.evaluate(() => ({ portrait: document.querySelector(".cutin img.ci-portrait").getAttribute("src"),
        background: document.querySelector(".cutin img.ci-art-background").getAttribute("src") })));
    await page.waitForTimeout(400);
    await page.evaluate(() => T.done);
    return src;
  };
  const graphicSalaryman = await artFor("salaryman", "graphic");
  assert.match(graphicSalaryman.portrait, /character_intros\/graphic\/salaryman\.webp$/);
  assert.match(graphicSalaryman.background, /graphic\/bg_salaryman\.webp$/);
  const graphicMaki = await artFor("maki", "graphic");
  assert.match(graphicMaki.portrait, /character_intros\/graphic\/maki\.webp$/, "既定は新しい絵柄の人物");
  assert.match(graphicMaki.background, /character_intros\/graphic\/bg_maki\.webp$/, "描き直した背景を使う");
  const graphicRio = await artFor("rio", "graphic");
  assert.match(graphicRio.portrait, /graphic\/rio\.webp$/);
  assert.match(graphicRio.background, /graphic\/bg_rio\.webp$/, "全員の背景を新しい絵柄に描き直した（2026-10-31）");
  const classicMaki = await artFor("maki", "classic");
  assert.match(classicMaki.portrait, /sprites\/characters\/maki\//, "classic で旧の立ち絵に戻る");
  assert.doesNotMatch(classicMaki.background, /graphic\//, "classic で旧の背景に戻る");
  const robotGraphic = await artFor("shisha_9000", "graphic");
  assert.match(robotGraphic.portrait, /graphic\/shisha_9000\.webp$/);
  assert.match(robotGraphic.background, /graphic\/bg_shisha_9000\.webp$/);
  const robotClassic = await artFor("shisha_9000", "classic");
  assert.match(robotClassic.portrait, /sprites\/characters\/shisha_9000\/chr_shisha_9000_normal\.webp(?:\?.*)?$/);
  await page.evaluate(() => { T.core.config.introArtStyle = "graphic"; });

  // 2) 名前の出し方（NAMES-1106「カットインの名前表示ルール」2026-11-06）
  //    本名タイプはフルネーム（あだ名がある人は「本名（あだ名）」）、通り名タイプは通り名。外国人は本名タイプで短縮あり
  //    例外（2026-11-15 オーナー決定）: †黒羅雨℃†は芸名を大きく出し、本名は sub_name で2行目に小さく添える（本名にふりがなは付けない）
  const rule = await page.evaluate(() => Object.fromEntries(Object.keys(T.DB.characters).filter((id) => T.DB.characters[id].intro_cutin)
    .map((id) => [id, T.intro.introName(id).main])));
  assert.deepEqual(rule, {
    hajime: "逢縁はじめ", sumi: "炭吉丈一郎", naru: "鳴切亮太（なる）", adam: "アダム", minto: "みんと", shisha_9000: "SHISHA-9000",
    ayatori: "洞吹陣", steve: "スティーブ・A・アッシュ", volk: "ヴォルク・イヴァノフ", kuraudo: "†黒羅雨℃†", master_hookah: "王煙楼",
    tsumugi: "棘つむぎ", rio: "円頓寺凛想", ageha: "あげは", kumicho: "神崎竜二", dr_charcoal: "チャコール博士", pakki: "ココタン",
    sensu: "千翠豪", emil: "エミル・ユルマズ", sheikh: "シェイク・ナジュム", da_silva: "ダ・シルヴァ・太陽", mashiro: "黒葉ましろ",
    mukai_master: "向井然", uezono: "上園文太郎", oneesan: "お姉さん", hiyori: "泡沫ひより",
    maki: "斧崎マキ", sai: "六角サイ", salaryman: "鉄仮面さん", yoru: "針間ヨル", meguru: "瀬戸メグル", noor: "ヌール・ザイン・ムハンマド", samechan: "サメちゃん",
  });
  // 2行目の小さい名前（sub_name）: 今のところ†黒羅雨℃†の本名だけ。芸名の落差を見せるための例外（2026-11-15 オーナー決定）
  const subs = await page.evaluate(() => Object.fromEntries(Object.keys(T.DB.characters).filter((id) => T.DB.characters[id].intro_cutin)
    .map((id) => [id, T.intro.introName(id).subMain])));
  assert.equal(subs.kuraudo, "（田中健太）", "†黒羅雨℃†の本名は2行目の小さい名前で出す");
  assert(Object.entries(subs).every(([id, sub]) => id === "kuraudo" || !sub), "sub_name を持つのは今のところ†黒羅雨℃†だけ");
  // 画面でも: 本名は芸名より小さく、その2行目に出て、ふりがなは付かない
  const reiLayout = await page.evaluate(async () => {
    T.core.newGame().met.kuraudo = true;
    const p = T.intro.playIntro("kuraudo");
    await new Promise((r) => setTimeout(r, 900));
    const name = document.querySelector('.cutin[data-char="kuraudo"] .ci-name');
    const sub = document.querySelector('.cutin[data-char="kuraudo"] .ci-name-sub');
    const out = {
      nameText: name?.textContent, subText: sub?.textContent,
      nameSize: name ? parseFloat(getComputedStyle(name).fontSize) : 0,
      subSize: sub ? parseFloat(getComputedStyle(sub).fontSize) : 0,
      nameBottom: name ? name.offsetTop + name.offsetHeight : 0, subTop: sub?.offsetTop,
      nameCx: name ? name.getBoundingClientRect().x + name.getBoundingClientRect().width / 2 : 0,
      subCx: sub ? sub.getBoundingClientRect().x + sub.getBoundingClientRect().width / 2 : 0,
      subRuby: sub ? sub.querySelectorAll(".ci-ruby").length : -1,
    };
    await p;
    return out;
  });
  assert.equal(reiLayout.nameText, "†黒羅雨℃†");
  assert.equal(reiLayout.subText, "（田中健太）");
  assert(reiLayout.subSize < reiLayout.nameSize * 0.5, `本名が大きすぎる: 本名 ${reiLayout.subSize}px / 芸名 ${reiLayout.nameSize}px`);
  assert(reiLayout.subTop >= reiLayout.nameBottom - 4, "本名が芸名の2行目に出ていない");
  assert(Math.abs(reiLayout.subCx - reiLayout.nameCx) < 40, `本名が芸名の中央に無い: 芸名の中心 ${reiLayout.nameCx} / 本名の中心 ${reiLayout.subCx}`);
  assert.equal(reiLayout.subRuby, 0, "本名にふりがなを付けない");
  // 肩書きは別欄: スミは「はじめの師匠」、王煙楼は「マスターフーカー」。名前にはふりがなだけを付ける
  const titled = await page.evaluate(() => ["sumi", "master_hookah"].map((id) => [T.DB.characters[id].intro_cutin.title, T.intro.introName(id).source]));
  assert.deepEqual(titled, [["はじめの師匠", "炭吉《すみよし》 丈一郎《じょういちろう》"], ["マスターフーカー", "王煙楼《ワン・イェンロウ》"]]);
  // みんとは段階型: 本名を本人から聞いた後（_minto_name_known）は木成頼栞
  const staged = await page.evaluate(() => {
    const before = [T.intro.introName("minto").main, T.intro.introName("oneesan").main];
    T.core.state.flags._minto_name_known = true;
    const after = [T.intro.introName("minto").main, T.intro.introName("oneesan").main];
    delete T.core.state.flags._minto_name_known;
    return { before, after };
  });
  assert.deepEqual(staged, { before: ["みんと", "お姉さん"], after: ["木成頼栞", "木成頼栞"] });
  // 画面では漢字の上に小さいふりがな（本文は名前だけ・読みは data-ruby）
  const ruby = await page.evaluate(async () => {
    T.core.newGame().met.kumicho = true;
    const p = T.intro.playIntro("kumicho");
    await new Promise((r) => setTimeout(r, 900));
    const name = document.querySelector(".cutin .ci-name"), ribbon = document.querySelector(".cutin .ci-ribbon")?.getBoundingClientRect();
    const out = {
      text: name.textContent, label: name.getAttribute("aria-label"),
      ruby: [...name.querySelectorAll(".ci-ruby")].map((n) => [n.textContent, n.dataset.ruby, getComputedStyle(n, "::before").content]),
      small: [...name.querySelectorAll(".ci-ruby")].every((n) => parseFloat(getComputedStyle(n, "::before").fontSize) < parseFloat(getComputedStyle(n).fontSize) / 3),
    };
    await p;
    return out;
  });
  assert.deepEqual(ruby, { text: "神崎竜二", label: "神崎竜二", small: true,
    ruby: [["神崎", "かんざき", '"かんざき"'], ["竜二", "りゅうじ", '"りゅうじ"']] });
  const hidden = await page.evaluate(async () => {
    const out = {};
    for (const id of ["minto", "kuraudo"]) {
      T.core.newGame().met[id] = true;
      const p = T.intro.playIntro(id);
      await new Promise((r) => setTimeout(r, 400));
      out[id] = document.querySelector(".cutin").textContent;
      document.querySelector(".cutin").dispatchEvent(new PointerEvent("pointerup", { bubbles: true }));
      await new Promise((r) => setTimeout(r, 200));
      document.querySelector(".cutin")?.dispatchEvent(new PointerEvent("pointerup", { bubbles: true }));
      await p;
    }
    return out;
  });
  assert(!/栞|木成頼/.test(hidden.minto), `みんとのカットインに本名が出ている: ${hidden.minto}`);
  assert(hidden.kuraudo.includes("†黒羅雨℃†"), "活動名を紹介に出す");
  // †黒羅雨℃†は例外として本名を2行目の小さい名前で添える（2026-11-15 オーナー決定）
  assert(hidden.kuraudo.includes("田中健太"), `†黒羅雨℃†のカットインに本名の添え書きが無い: ${hidden.kuraudo}`);

  // 3) 会話の中: 「？？？」の間は出ず、名乗り（_met_）の直後の台詞の前に一度だけ出る
  await page.evaluate(() => {
    T.core.newGame();
    T.seen = [];
    new MutationObserver((rs) => rs.forEach((r) => r.addedNodes.forEach((n) => n.classList?.contains("cutin") && T.seen.push(n.dataset.char))))
      .observe(document.querySelector("#fx"), { childList: true });
    T.talk = T.vn.play({ dialogue_id: "__intro_test", lines: [
      { speaker: "naru", face: "normal", text: "お、あんたが4人目？ 俺はなる" },
      { type: "set_flag", flag: "_met_naru" },
      { speaker: "hajime", face: "normal", text: "よろしくお願いします" },
      { speaker: "naru", face: "smile", text: "おう" },
    ] });
  });
  const advance = async () => { await page.waitForTimeout(450); await page.mouse.click(640, 600); };
  await page.waitForFunction(() => document.querySelector(".vn-text")?.textContent.includes("俺はなる"));
  assert.deepEqual(await page.evaluate(() => T.seen), [], "名乗る前にカットインが出た");
  await advance(); await advance();
  await page.waitForSelector('.cutin[data-char="naru"]');
  assert.equal(await page.evaluate(() => T.core.state.flags._intro_naru), true);
  await page.waitForTimeout(600);
  await page.locator(".cutin").click();
  await page.keyboard.press("Enter");
  await page.keyboard.press("Control");
  assert.equal(await page.locator('.cutin[data-char="naru"]:not(.out)').count(), 1, "登場中の操作で閉じた");
  await page.waitForFunction(() => document.querySelector(".vn-text")?.textContent.includes("よろしく"));
  await advance(); await advance();
  await page.waitForFunction(() => document.querySelector(".vn-text")?.textContent.includes("おう"));
  await advance(); await advance();
  await page.evaluate(() => T.talk);
  assert.deepEqual(await page.evaluate(() => T.seen), ["naru"], "カットインが一度だけになっていない");

  assert.deepEqual(errors, []);
  console.log(`OK intro_cutin: ${ids.length}人のカットインが画面内に収まり、名乗った直後に一度だけ出る`);
} finally {
  await browser.close();
}
