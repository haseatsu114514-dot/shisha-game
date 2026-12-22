import assert from "node:assert/strict";
import { suite } from "./support.mjs";

await suite("tournament-rules", async check => {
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
    assert.match(rules.first, /全員10g。1g単位.*審査15分・調整1回/);
    assert.match(rules.second, /全員15g。1g単位.*審査30分・調整2回/);
    assert.match(rules.third, /全員20g。1g単位.*審査45分・調整3回/);
    assert.match(rules.fourth, /全員20g。1g単位.*審査60分・調整3回/);
    assert.doesNotMatch(rules.legacyThird, /調整3回/);
    assert.match(rules.first, /レモン.*2g以上.*大会支給/);
    // 課題フレーバーは全章で大会が支給（無制限）。事前の練習が有利なことも短く伝える。
    assert.match(rules.first, /課題の葉は大会が用意.*好きなだけ使える/);
    assert.match(rules.first, /練習した葉ほど/);
    assert.match(rules.legacy, /ミント2g以上/);
    assert.match(rules.legacyJudging, /一台の総合点で順位を決める/);
    assert.doesNotMatch(rules.legacyJudging, /2・3・2・3点/);
    assert.match(rules.second, /ストロベリー.*4g以上/s);
    assert.match(rules.second, /課題の葉は大会が用意/);
    assert.match(rules.third, /ドバジ チョコレート.*4g以上.*大会支給/s);
    assert(!/私物持ち込み/.test(rules.third), "No brought-in wording once the challenge leaf is supplied");
    assert.match(rules.first, /審査員3人が各10点.*どこで何点入れるかは審査員次第.*比較票.*完了済み工程/);
    for (const sheet of [rules.midFourth]) {
      assert.match(sheet, /第四条　審査.*各10点.*配点は各自自由.*比較票.*基礎票1点/);
      assert.match(sheet, /各回同点時.*最終順位は総得票.*最終回の.*出来栄え/);
    }
    // 第2〜4章の新しい試合は最終評価だけで決める（FVO01〜FVO03）。試合中の旧セーブは開始時の方式のまま。
    for (const [sheet, last] of [[rules.second, "二度目"], [rules.third, "三度目"], [rules.fourth, "三度目"]]) {
      assert.match(sheet, new RegExp(`審査${last}の調整まで吸い、投票はその後一度のみ`));
      assert.match(sheet, /第四条　審査.*各10点.*途中の回には入れず.*4・3・2・1点.*基礎票1点/);
      assert.match(sheet, sheet === rules.fourth ? /審査同点順：.*最終順位：総得票→最後の出来栄え.*→審査同点順/ : /審査同点時.*最終順位は総得票→補正前の最終出来栄え→審査の同点順/);
      assert.doesNotMatch(sheet, /比較票|どこで何点入れるか/);
    }
    assert.match(rules.legacyThird, /準備・提供・二度の調整で投票.*配点は各自自由/);
    // #4753 で第2章の審査席はサメちゃん・チャコール博士・千翠。上園は旧セーブの試合だけ
    assert.match(rules.secondBefore, /ゲスト審査員は大会当日発表.*チャコール博士.*千翠/);
    assert.doesNotMatch(rules.secondBefore, /サメちゃん|あげはに2点/);
    assert.match(rules.second, /サメちゃんはあげはに2点、クラウドに2点.*チャコール博士は神崎竜二に3点.*千翠はクラウドに3点/);
    assert.doesNotMatch(rules.second, /上園/);
    assert.match(rules.legacySecond, /上園はあげはに4点、クラウドに1点.*チャコール博士は神崎竜二に3点.*千翠はクラウドに3点/);
    assert.doesNotMatch(rules.legacySecond, /サメちゃん/);
    assert.match(rules.third, /エミル・チャコール博士・千翠.*試喫順.*水を挟まず洞吹の直後.*千翠は毎回飲む/);
    assert.match(rules.third, /上園は提供時の香りも見る.*審査員4人が各10点/);
    assert.match(rules.legacyThird, /審査員3人各10点.*保留票は次へ繰越。/);
    assert.doesNotMatch(rules.legacyThird, /上園/);
    assert.match(rules.fourth, /はじめの台は.*穴あけを省いた台は、その項目を外す.*千翠が最終総合を25.*ダ・シルヴァが炭の温度を25.*エミルが調整2・3回目の平均を25.*ほかの項目は各15/);
    assert.match(rules.fourth, /博士は炭の温度を25.*審査員4人が各10点/);
    assert.match(rules.fourth, /三度目の調整のあとに全項目で一度だけ評価する.*相手の台には、最後の出来栄え.*はじめ→なる→シェイク→王 煙楼/);
    assert.match(rules.midFourth, /その回までに確定した項目.*相手の台には、各回ごとの出来栄え.*はじめ・なる・シェイク・王 煙楼の順/);
    assert.match(rules.legacyFourth, /その回までに仕上げた工程の平均.*最後の回は一台の総合点/);
    assert.match(rules.legacyFourth, /2位に1点/);
    assert.doesNotMatch(rules.legacyFourth, /項目の重み|比較票/);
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
