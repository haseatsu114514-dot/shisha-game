import assert from "node:assert/strict";
import { sourceStageSuite } from "./support.mjs";

await sourceStageSuite("tournament-rules", async check => {
  await check("rules-follow-current-and-legacy-challenges", async page => {
    const rules = await page.evaluate(async () => {
      const core = await import('./js/core/state.js');
      const { ruleSheetPanel } = await import('./js/scenes/rule-sheet.js');
      const s = core.newGame();
      const first = ruleSheetPanel(1).textContent;
      s.flags._legacy_mint_tournament = true;
      const legacy = ruleSheetPanel(1).textContent;
      delete s.flags._legacy_mint_tournament;
      s.phase = 'tournament';
      s.tournament.rulesVersion = 1;
      const legacyJudging = ruleSheetPanel(1).textContent;
      s.phase = 'daily';
      s.chapter = 2;
      const secondBefore = ruleSheetPanel(2).textContent;
      s.phase = 'tournament';
      const second = ruleSheetPanel(2).textContent;
      s.phase = 'daily';
      // 上園の票が残る旧セーブだけ、第2章の審査席は上園のまま（#4753）
      const ch2 = s.flags._ch2_tournament;
      s.flags._ch2_tournament = { votes: { uezono: [] } };
      const legacySecond = ruleSheetPanel(2).textContent;
      s.flags._ch2_tournament = ch2;
      s.chapter = 3;
      const third = ruleSheetPanel(3).textContent;
      s.flags._ch3_tournament = { craft: {}, rulesVersion: 3, personalBallots: true };
      const legacyThird = ruleSheetPanel(3).textContent;
      s.chapter = 4;
      const fourth = ruleSheetPanel(4).textContent;
      // 途中の票を入れる規則で始めた試合（FVO03より前の保存）。
      s.flags._ch4 = { match: { craft: {}, rulesVersion: 5, personalBallots: true, comparisonBallot: true, rivalForm: {} } };
      const midFourth = ruleSheetPanel(4).textContent;
      s.flags._ch4 = { match: { craft: {}, rulesVersion: 2 } };
      const legacyFourth = ruleSheetPanel(4).textContent;
      return { first, legacy, legacyJudging, secondBefore, second, legacySecond, third, legacyThird, fourth, midFourth, legacyFourth };
    });
    for (const rulesText of [rules.first, rules.second, rules.third, rules.fourth]) assert.match(rulesText, /ライバルの調子/);
    for (const rulesText of [rules.legacyJudging, rules.legacyFourth]) assert.doesNotMatch(rulesText, /ライバルの調子/);
    assert.match(rules.first, /全員10g 1g単位.*第三条　調整（ゲーム内時間）提供から15分後に1回/);
    assert.match(rules.second, /全員15g 1g単位.*第三条　調整（ゲーム内時間）提供から15分・30分後の2回/);
    assert.match(rules.third, /全員20g 1g単位.*第三条　調整（ゲーム内時間）提供から15分・30分・45分後の3回/);
    assert.match(rules.fourth, /全員20g 1g単位.*第三条　調整（ゲーム内時間）提供から20分・40分・60分後の3回/);
    assert.doesNotMatch(rules.legacyThird, /調整3回|45分後の3回/);
    assert.match(rules.first, /レモン.*2g以上.*大会支給/);
    // 課題フレーバーは全章で大会が支給（無制限）。事前の練習が有利なことも短く伝える。
    assert.match(rules.first, /課題の葉は大会が用意.*好きなだけ使える/);
    assert.match(rules.first, /練習した葉ほど/);
    assert.match(rules.legacy, /ミント2g以上/);
    assert.match(rules.legacyJudging, /一台の総合点で順位を決める/);
    assert.doesNotMatch(rules.legacyJudging, /2・3・2・3点/);
    assert.match(rules.second, /ストロベリー.*4g以上/s);
    assert.match(rules.second, /課題の葉は大会が用意/);
    assert.match(rules.third, /AH チョコレート.*4g以上.*大会支給/s);
    assert(!/私物持ち込み/.test(rules.third), "No brought-in wording once the challenge leaf is supplied");
    assert.match(rules.first, /審査員3人が各10点.*どこで何点入れるかは審査員次第.*比較票.*その回までに仕上げた工程/);
    for (const sheet of [rules.midFourth]) {
      assert.match(sheet, /第四条　審査.*各10点.*どこで何点入れるかは審査員次第.*比較票.*基礎票1点/);
      assert.match(sheet, /評価が同じなら.*最終順位は総得票で決め 同点なら.*最終回の出来栄え/);
    }
    // 第2〜4章の新しい試合は最終評価だけで決める（FVO01〜FVO03）。試合中の旧セーブは開始時の方式のまま。
    for (const sheet of [rules.second, rules.third, rules.fourth]) {
      assert.match(sheet, /最後の調整後に一度だけ投票し 総得票で順位を決める/);
      assert.match(sheet, /第四条　審査.*各10点.*途中の回には入れず.*4・3・2・1点.*基礎票1点/);
      assert.match(sheet, /評価が同じなら.*最終順位は総得票で決め 同点なら.*最後の出来栄え/);
      assert.doesNotMatch(sheet, /比較票|どこで何点入れるか/);
    }
    assert.match(rules.legacyThird, /準備・提供・二度の調整で投票.*どこで何点入れるかは審査員次第/);
    // #4753 で第2章の審査席はサメちゃん・チャコール博士・千翠。上園は旧セーブの試合だけ
    assert.match(rules.secondBefore, /ゲスト審査員は大会当日発表/);
    assert.doesNotMatch(rules.secondBefore, /サメちゃん/);
    for (const sheet of [rules.second, rules.legacySecond]) assert.doesNotMatch(sheet, /ゲスト審査員は大会当日発表/);
    // 技術・吸い感・味の比重は審査員ごとに違い、吸い感は同じ区間でも目印に近いほど高い（#6292）。名指しの加点は書かない。
    for (const [name, sheet] of Object.entries(rules)) {
      if (["legacyJudging", "legacyFourth"].includes(name)) { assert.doesNotMatch(sheet, /比重は審査員ごとに違う|目印に近いほど/, name); continue; }
      assert.match(sheet, /技術・吸い感・味の比重は審査員ごとに違う\s*吸い感は同じ「軽い」でも目印に近いほど高評価.*味は好きな葉の割合が多いほど上がり 苦手な味で下がる/, name);
      assert.doesNotMatch(sheet, /出来の見方は全員同じ|重み|香りも見る|(?:あげは|神崎竜二|クラウド)に\d点/, name);
    }
    assert.match(rules.third, /試喫順.*水を挟まず洞吹の直後.*エミルなら2点 上園なら1点下がり 博士なら2点上がる.*千翠は毎回飲む.*審査員4人が各10点/);
    assert.match(rules.legacyThird, /エミルなら2点下がり 博士なら2点上がる.*審査員3人が各10点/);
    assert.doesNotMatch(rules.legacyThird, /上園/);
    assert.match(rules.fourth, /はじめの台は.*調整2・3回目の平均.*穴あけを省いた台は その項目を外す.*審査員4人が各10点/);
    assert.match(rules.fourth, /三度目の調整のあとに全項目で一度だけ評価する.*相手の台には 最後の出来栄え.*はじめ・なる・シェイク・王 煙楼の順/);
    assert.match(rules.midFourth, /その回までに確定した項目.*相手の台には 各回ごとの出来栄え.*はじめ・なる・シェイク・王 煙楼の順/);
    assert.match(rules.legacyFourth, /その回までに仕上げた工程の平均.*最後の回は一台の総合点/);
    assert.match(rules.legacyFourth, /2位に1点/);
    assert.doesNotMatch(rules.legacyFourth, /比較票/);
    const open = (chapter = 1) => page.evaluate(async chapter => {
      const { state } = await import('./js/core/state.js');
      state.chapter = chapter;
      delete state.flags._ch4;
      void (await import('./js/scenes/rule-sheet.js')).openRuleSheet();
    }, chapter);
    await open();
    await page.locator('[data-test="rule-sheet"]').waitFor();
    assert.match(await page.locator('[data-test="rule-sheet"]').innerText(), /レモン.*2g以上/);
    assert.equal(await page.locator('[data-test="rule-sheet"]').evaluate(n => n.getBoundingClientRect().bottom <= n.closest('.modal-body').getBoundingClientRect().bottom + 1), true);
    await page.locator('[data-test="rule-sheet-close"]').click();

    await page.setViewportSize({ width: 844, height: 390 });
    await page.locator('html[data-density="phone"]').waitFor();
    for (const chapter of [1, 4]) {
      await open(chapter);
      await page.waitForFunction(() => !document.querySelector('.rule-sheet-modal')?.getAnimations().some(animation => animation.playState === 'running'));
      const judging = page.locator('[data-test="rule-sheet"] .rule-article p').last();
      const fontPx = await judging.evaluate(p => parseFloat(getComputedStyle(p).fontSize) * p.getBoundingClientRect().width / p.offsetWidth);
      assert(fontPx >= 13.9, `Scoring details should be readable in landscape: ${fontPx}px`);
      await judging.scrollIntoViewIfNeeded();
      await page.locator('[data-test="rule-sheet-close"]').click();
    }
  });
});
