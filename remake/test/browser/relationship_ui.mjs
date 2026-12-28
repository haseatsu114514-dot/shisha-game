// 関係の選択を実際に押し、回答・次の導線・保存データの不変性をPC／タッチで確かめる。
import assert from "node:assert/strict";
import { sourceStageSuite, assertFits } from "./support.mjs";

async function setup(page) {
  await page.evaluate(async () => {
    window.R = {
      core: await import("./js/core/state.js"), stats: await import("./js/core/stats.js"),
      bonds: await import("./js/daily/bonds.js"), status: await import("./js/daily/status.js"),
      view: await import("./js/daily/relationship-status.js"), vn: await import("./js/vn/engine.js"),
      ch1: await import("./js/chapters/ch1.js"), data: await import("./js/core/data.js"),
    };
    await R.data.loadDeferredDialogues();
    R.ch1.setupHooks();
    R.core.config.skipSeenOnly = false; // 未読の台詞も SKIP で送る（既定は既読のみ・#4194）
    R.fresh = () => {
      const s = R.core.newGame();
      Object.assign(s, { phase: "daily", day: 12, slot: 1 });
      s.flags._tsumugi_contest_submitted = true;
      return s;
    };
  });
}

async function status(page) {
  await page.evaluate(() => {
    R.beforeState = JSON.stringify(R.core.state);
    R.beforeSave = localStorage.getItem(R.core.SAVE_KEY);
    R.status.openStatus();
  });
  await page.locator('[data-tab="people"]').click();
}

async function closeStatus(page) {
  await page.locator('[data-test="status-close"]').click();
  const preserved = await page.evaluate(() => ({
    state: JSON.stringify(R.core.state) === R.beforeState,
    save: localStorage.getItem(R.core.SAVE_KEY) === R.beforeSave,
  }));
  assert(preserved.state && preserved.save, "Reading relationship guidance changed the save");
}

async function choicesFit(page, expected) {
  await page.mouse.move(0, 0);
  await page.evaluate(() => Promise.all([...document.querySelectorAll(".vn-choice")]
    .flatMap(n => n.getAnimations().map(a => a.finished.catch(() => {})))));
  await assertFits(page, ".vn-choices, .vn-choice");
  assert.deepEqual(await page.locator(".vn-choice").allTextContents(), expected, "Only the actual replies should be shown");
  // 表示時に1つ目へキーボードフォーカスが付く（#1908）。フォーカス強調はルート情報ではないので外してから比べる
  assert.equal(await page.evaluate(() => document.activeElement?.classList.contains("vn-choice")), true, "The first reply should take keyboard focus");
  await page.evaluate(() => document.activeElement?.blur());
  // blur 後に紙テーマの focus 背景が戻る遷移を待ってから、ルート間の色を比較する。
  await page.evaluate(() => Promise.all([...document.querySelectorAll(".vn-choice")]
    .flatMap(n => n.getAnimations().map(a => a.finished.catch(() => {})))));
  const rows = await page.locator(".vn-choice").evaluateAll(buttons => buttons.map(b => ({
    label: b.getAttribute("aria-label"), route: b.dataset.route ?? null,
    className: b.className, color: getComputedStyle(b).color,
    background: getComputedStyle(b).backgroundColor,
  })));
  assert.equal(rows.length, 2);
  assert(rows.every(r => r.label === null && r.route === null && r.className === "vn-choice"), JSON.stringify(rows));
  assert.equal(rows[0].color, rows[1].color, "Choice color revealed the route");
  assert.equal(rows[0].background, rows[1].background, "Choice background revealed the route");
  assert.equal(await page.locator(".vn-choice-route").count(), 0);
}

const questions = {
  tsumugi: ["絵の話がなくても つむぎちゃんに会いたいよ", "友達なんだから ここでゆっくりしていって"], // #2221 の添削に合わせる
  rio: ["用事がなくても 凛想さんに会いに来ます", "次の試香も 俺に手伝わせてください"],
  minto: ["栞さんと二人だと ちょっと緊張する", "また話そう 愚痴でも聞くよ"], // #1730 で栞へはタメ口に統一
};
const reactions = {
  tsumugi: [/絵じゃなくて 私を ですか/, /この席は 描かなくても/],
  rio: [/今日は 何を話してもレポートにはしない/, /向こうの机まで届かない感想/],
  minto: [/私も お店の外だと ちょっと緊張しちゃう/, /お店の話を 気楽にできる人/],
};

await sourceStageSuite("relationship-ui", async check => {
  for (const [device, options] of [["pc", {}], ["touch", { viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true }]]) {
    const press = async (page, selector) => device === "touch" ? page.locator(selector).tap() : page.locator(selector).click();
    // SKIP は場面をまたいで入ったまま（#3558 項目7・#4228）。入っていない時だけ押して入れる（押すと切れるので）。
    const skipOn = async page => { if (!await page.locator('[data-test="vn-skip"]').evaluate(node => node.classList.contains("on"))) await press(page, '[data-test="vn-skip"]'); };

    await check(`${device}-later-people-visibility`, async page => {
      await setup(page);
      await page.evaluate(async () => {
        const city = await import("./js/chapters/ch2-city-data.js");
        const { readDialogues } = await import("./js/core/chapter-data.js");
        await city.loadCityDialogues();
        await city.loadPreparationDialogues();
        Object.assign(R.data.DB.dialogues, await readDialogues("ch3_double_apple", ["ch3_mukai_arrival"]));
      });
      // 好感度・連絡先・思い出だけでは、未対面の人物を明かさない。
      // 開始時から知っているスミさん・つむぎ（#2750）は、新しいゲームの最初から♥1で並ぶ。
      await page.evaluate(() => {
        const s = R.fresh(); s.chapter = 5;
        for (const id of ["kumicho", "kuraudo", "mashiro"]) {
          s.affinity[id] = 66; s.contacts.push(id);
        }
        s.relationshipMemories = ["kumicho_hands", "kuraudo_listen", "mashiro_pace"];
      });
      await status(page);
      assert.deepEqual(await page.locator(".pp-row").evaluateAll(rows => rows.map(r => r.dataset.person)), ["sumi", "tsumugi"]);
      for (const id of ["sumi", "tsumugi"]) {
        assert.deepEqual(await page.locator(`[data-person="${id}"] .ui-heart`).evaluateAll(hearts => hearts.map(h => h.style.getPropertyValue("--fill"))),
          ["100%", "0%", "0%", "0%", "0%"], `${id}: starts at ♥1`);
      }
      await closeStatus(page);

      // 本編の名乗り・記憶記録を通す。ましろは好感度0でも面識と記憶を表示する。
      for (const [id, chapter, introduction, memoryScene, memoryId] of [
        ["kumicho", 2, "ch2_city_kumicho", "ch2_kumicho_first", "kumicho_hands"],
        ["kuraudo", 2, "ch2_city_kuraudo", "ch2_kuraudo_first", "kuraudo_listen"],
        ["mashiro", 3, "ch3_mukai_arrival", null, "mashiro_pace"],
      ]) {
        const introduced = await page.evaluate(async ({ id, chapter, introduction, memoryScene, memoryId }) => {
          const s = R.fresh(); s.chapter = chapter;
          R.vn.vnTest.turbo = true;
          await R.vn.play(introduction);
          if (memoryScene) await R.vn.play(memoryScene);
          R.core.save(); R.core.load();
          return { met: R.core.state.met[id], remembered: R.core.state.relationshipMemories.includes(memoryId) };
        }, { id, chapter, introduction, memoryScene, memoryId });
        assert(introduced.met && introduced.remembered, `${id}: actual introduction and memory must survive reload`);
        // 大会前後・後続章でも表示から既読や関係を作らず、保存済みの親しさをそのまま読む。
        for (const [points, phase, laterChapter] of [[0, "daily", chapter], [20, "daily", chapter], [33, "aftermath", chapter], [66, "daily", 5]]) {
          await page.evaluate(({ id, points, phase, laterChapter }) => {
            Object.assign(R.core.state, { chapter: laterChapter, phase });
            R.core.state.affinity[id] = points;
            R.core.save(); R.core.load();
          }, { id, points, phase, laterChapter });
          await status(page);
          assert.deepEqual(await page.locator(".pp-row").evaluateAll(rows => rows.map(r => r.dataset.person)), ["sumi", "tsumugi", id]);
          const row = page.locator(`[data-person="${id}"]`);
          assert.equal(await row.locator(".pp-name").textContent(), await page.evaluate(id => R.data.displayName(id, R.core.state), id));
          assert.equal(await row.locator(".pp-memory").textContent(), await page.evaluate(memoryId => R.data.DB.relationshipMemories[memoryId].echo, memoryId));
          assert.equal(await row.locator(".pp-relation").textContent(), "交流中");
          assert(!/恋愛|告白|贈り物/.test(await row.textContent()), `${id}: do not advertise an unconnected route`);
          const expectedHearts = await page.evaluate(id => R.stats.affinityLevel(id), id);
          assert.deepEqual(await row.locator(".ui-heart").evaluateAll(hearts => hearts.map(h => h.style.getPropertyValue("--fill"))),
            Array.from({ length: 5 }, (_, i) => i < expectedHearts ? "100%" : "0%"));
          assert.match(await page.locator(".pp-guide").textContent(), /交流の進み方は相手によって異なる/);
          await row.scrollIntoViewIfNeeded();
          await assertFits(page, `[data-person="${id}"], [data-person="${id}"] .pp-memory`);
          await closeStatus(page);
        }
      }
    }, { ...options, reducedMotion: "reduce" });

    await check(`${device}-actual-questions-and-status`, async page => {
      await setup(page);
      for (const id of ["tsumugi", "minto", "rio"]) for (const route of ["romance", "friend"]) {
        await page.evaluate(id => {
          const s = R.fresh(); s.met[id] = true; s.flags[`_intro_${id}`] = true;
          s.affinity[id] = 33; s.story[id] = id === "tsumugi" ? 4 : id === "rio" ? 3 : 6;
          if (id === "minto") Object.assign(s.flags, { _minto_identity_revealed: true, _minto_name_known: true, _minto_private_done: true });
          R.vn.vnTest.turbo = false;
          R.logStart = R.vn.backlog().length;
          R.pending = R.bonds.playQuestionVisit(id);
        }, id);
        await page.locator("#vn.active").waitFor();
        await skipOn(page);
        await page.locator(".vn-choice").first().waitFor();
        await choicesFit(page, questions[id].map(text => `「${text}」`));
        await press(page, `[data-test="choice-${route === "romance" ? 0 : 1}"]`);
        await page.evaluate(() => R.pending);
        const answer = await page.evaluate(id => ({
          saved: R.core.state.romanceChoices[R.stats.AFFINITY_GATE_CHOICES[id]],
          locked: R.stats.affinityGateWaiting(id), lover: R.core.state.lovers.includes(id),
          due: R.core.state.flags._confession_due ?? null,
          reaction: R.vn.backlog().slice(R.logStart).map(l => l.text).join("\n"),
        }), id);
        assert.equal(answer.saved.char, id); assert.equal(answer.saved.value, route === "romance" ? 1 : 0);
        assert(!answer.locked && !answer.lover); assert.equal(answer.due, null);
        assert.match(answer.reaction, reactions[id][route === "romance" ? 0 : 1], "The selected reply did not lead to its reaction");
        await status(page);
        const row = page.locator(`[data-person="${id}"]`);
        assert.equal(await row.locator(".pp-relation").textContent(), route === "romance" ? "恋愛ルート" : "友人ルート");
        // ♥5までの反復説明は各人の行から外し、全体ガイドに一度だけまとめる（#1044 A09）
        assert.equal(await row.locator(".pp-next").count(), 0, "mid-tier row should not repeat the ♥ explanation");
        const guide = await page.locator(".pp-guide").textContent();
        assert(guide.includes("♥3") && guide.includes("♥5"), "the ♥3/♥5 stage explanation belongs in the shared guide");
        await assertFits(page, ".pp-guide, .pp-row, .pp-heading, .pp-next, .pp-memory");
        await closeStatus(page);
      }
      // 最終画像は、数値を満たしただけでは告白にならない♥3の待機導線。
      await page.evaluate(() => {
        const s = R.fresh(); s.met.rio = true; s.affinity.rio = 33; s.story.rio = 3; R.core.save();
      });
      await status(page);
      assert.match(await page.locator('[data-person="rio"] .pp-next').textContent(), /Dr\.fookahの2階/);
    }, { ...options, reducedMotion: "reduce" });

    await check(`${device}-hiyori-and-samechan-questions`, async page => {
      await setup(page);
      for (const [id, scene, replies, romanceIndex, responses] of [
        ["hiyori", "hiyori_bond_question", ["また斧投げしましょう 次は負けませんよ", "ひよりさんに会えるなら 二人でどこでも"], 1,
          [/斧投げのあと お腹すくから/, /二人で…… そっか/]],
        ["samechan", "samechan_shop_bond_question", ["サメちゃんに会いたいから 来ます", "またサメ映画の話 聞かせてください"], 0,
          [/とっておきの一本/, /…わしにか？/]], // 言いよどみは「…」に統一（36629a95）
      ]) for (const value of [0, 1]) {
        await page.evaluate(({ id, scene }) => {
          const s = R.fresh(); s.met[id] = true; s.affinity[id] = 33;
          // 面識ありの相手なので登場カットインも済ませておく（カットインは SKIP を止める・#4875）。
          s.flags[`_intro_${id}`] = true;
          if (id === "samechan") { s.chapter = 2; s.flags._samechan_nickname_known = true; }
          R.vn.vnTest.turbo = false; R.logStart = R.vn.backlog().length;
          R.pending = R.vn.play(scene);
        }, { id, scene });
        await page.locator("#vn.active").waitFor();
        await skipOn(page);
        await page.locator(".vn-choice").first().waitFor();
        await choicesFit(page, replies);
        await press(page, `[data-test="choice-${value ? romanceIndex : 1 - romanceIndex}"]`);
        await page.evaluate(() => R.pending);
        const result = await page.evaluate(id => ({
          answer: R.core.state.romanceChoices[`bond_q1_${id}`],
          lover: R.core.state.lovers.includes(id), due: R.core.state.flags._confession_due ?? null,
          reaction: R.vn.backlog().slice(R.logStart).map(l => l.text).join("\n"),
        }), id);
        assert.equal(result.answer.char, id); assert.equal(result.answer.value, value);
        assert(!result.lover); assert.equal(result.due, null);
        assert.match(result.reaction, responses[value]);
      }
    }, { ...options, reducedMotion: "reduce" });

    await check(`${device}-legacy-and-progress-guidance`, async page => {
      await setup(page);
      // hint が null のものは、反復する♥説明を全体ガイドへ集約したため各人の行に導線文を出さない（#1044 A09）
      for (const [name, fixture, label, hint] of [
        ["low-heart", { points: 20 }, "交流中", null],
        ["unanswered-old-heart5", { points: 66, hiddenRomance: 9 }, "関係を考える会話待ち", /恋愛・友情/],
        ["real-romance", { points: 33, answer: 1 }, "恋愛ルート", null],
        ["real-friend", { points: 33, answer: 0 }, "友人ルート", null],
        ["ready-finale", { points: 66, answer: 1 }, "恋愛ルート", /Dr\.fookahの2階/],
        ["old-friend-flag", { points: 66, friendFlag: true }, "友人ルート", /特別なイベント/],
        ["unanswered-old-finale", { points: 66, finale: "romance" }, "交流の節目", /見届けた/],
        ["legacy-final-answer", { points: 66, finalAnswer: 1, finale: "romance" }, "告白を選べる", /帰り道/],
        ["held-confession", { points: 66, answer: 1, finalAnswer: 1, finale: "romance", wait: true }, "告白を選べる", /後日の夜/],
        // 東京・ドバイにいる間は帰り道の告白を始めない（IR33）。帰ってからだと案内する
        ["away-confession", { points: 66, answer: 1, finalAnswer: 1, finale: "romance", region: "tokyo" }, "告白を選べる", /帰ってから、夜の帰り道/],
      ]) {
        await page.evaluate(f => {
          const s = R.fresh(); s.met.rio = true; s.affinity.rio = f.points; s.story.rio = 6; // 固有会話6本を読了（#1696で4本目、#2025で♥4・♥5の5・6本目を追加）
          if (f.points === 66 && f.answer !== undefined && f.finalAnswer === undefined && !f.finale) s.flags._rio_affinity_question_done = true;
          if (f.answer !== undefined) s.romanceChoices.bond_q1_rio = { char: "rio", value: f.answer, day: 7 };
          if (f.finalAnswer !== undefined) s.romanceChoices.bond_q2_rio = { char: "rio", value: f.finalAnswer, day: 8 };
          if (f.finale) s.finales.rio = { route: f.finale, chapter: 1, day: 8 };
          if (f.friendFlag) s.flags._friend_rio = true;
          if (f.wait) s.flags._confession_wait = 14;
          if (f.region) s.flags._ch2_region = f.region;
          if (f.hiddenRomance) s.romance.rio = f.hiddenRomance;
          R.core.save(); R.core.load();
        }, fixture);
        await status(page);
        const row = page.locator('[data-person="rio"]');
        assert.equal(await row.locator(".pp-relation").textContent(), label, name);
        if (hint) assert.match(await row.locator(".pp-next").textContent(), hint, name);
        else assert.equal(await row.locator(".pp-next").count(), 0, name);
        assert(!await row.evaluate(n => n.classList.contains("lover")), name);
        await assertFits(page, ".pp-row, .pp-heading, .pp-next, .pp-memory");
        await closeStatus(page);
      }
      const summaries = await page.evaluate(() => {
        let s = R.fresh(); s.affinity.tsumugi = 66; s.day = 8; delete s.flags._tsumugi_contest_submitted;
        s.romanceChoices.bond_q1_tsumugi = { char: "tsumugi", value: 1, day: 7 };
        const tsumugi = R.view.relationshipStatus("tsumugi");
        s = R.fresh(); s.affinity.minto = 66; s.romanceChoices.bond_q1_minto = { char: "minto", value: 1, day: 7 };
        const minto = R.view.relationshipStatus("minto");
        s = R.fresh(); s.affinity.hiyori = 33;
        const hiyori = R.view.relationshipStatus("hiyori");
        s.flags._hiyori_tonari_return_done = true;
        s.romanceChoices.bond_q1_hiyori = { char: "hiyori", value: 1, day: 7 };
        const unfinished = R.view.relationshipStatus("hiyori");
        s.affinity.hiyori = 66; s.met.hiyori = true;
        for (const id of R.data.DB.hiyori.route.storyEvents) {
          s.flags[R.data.DB.hiyori.route.events.find(e => e.id === id).flag] = true;
        }
        s.flags._hiyori_bond_question_done = true;
        const ready = R.view.relationshipStatus("hiyori");
        return { tsumugi, minto, hiyori, unfinished, ready };
      });
      assert.match(summaries.tsumugi.hint, /課題の提出/);
      assert.match(summaries.minto.hint, /LIMEの私的な約束/);
      assert.equal(summaries.hiyori.label, "スミさんとの再会待ち");
      assert(!summaries.unfinished.hint.includes("告白"), "Unfinished hiyori finale was advertised");
      assert.match(summaries.unfinished.hint, /斧投げや仕事/);
      assert.match(summaries.ready.hint, /tonari.*特別なイベント/, "The registered gift must have reachable guidance");

      await page.evaluate(() => {
        const s = R.fresh();
        for (const id of ["sumi", "tsumugi", "naru", "adam", "minto", "rio", "hiyori", "samechan", "ageha"]) {
          s.met[id] = true; s.affinity[id] = 66;
        }
        s.flags._samechan_nickname_known = true;
        s.flags._hiyori_tonari_return_done = true;
        s.finales.sumi = { route: "friend", day: 7, chapter: 1 };
        s.lovers = ["tsumugi", "rio"];
        s.finales.rio = { route: "friend", day: 7, chapter: 1 }; s.flags._friend_rio = true;
        s.loveLevel = { tsumugi: 2, rio: 4 }; s.lovePts = { tsumugi: 20, rio: 48 }; R.core.save();
      });
      await status(page);
      assert.equal(await page.locator(".pp-row.lover").count(), 2);
      assert.deepEqual(await page.locator(".pp-row.lover .pp-relation").allTextContents(), ["恋人", "恋人"]);
      assert.equal(await page.locator('[data-person="sumi"] .pp-relation').textContent(), "友達");
      assert.equal(await page.locator('[data-person="samechan"]').count(), 1);
      assert.match(await page.locator('[data-person="samechan"] .pp-next').textContent(), /第2章/);
      assert.equal(await page.locator('.pp-row.lover [aria-label="恋人（♥5）"]').count(), 2);
      assert(!/Lv[.0-9]|lovePts|BOND/.test(await page.locator(".st-people").textContent()));
      await closeStatus(page);
      await page.evaluate(() => { R.fresh(); });
      await status(page);
      assert.equal(await page.locator('[data-person="samechan"]').count(), 0);
      assert.equal(await page.locator('[data-person="ageha"]').count(), 0);
      await closeStatus(page);
      await page.evaluate(() => {
        const s = R.fresh(); s.met.rio = true; s.affinity.rio = 66; s.story.rio = 3;
        s.romanceChoices.bond_q1_rio = { char: "rio", value: 1, day: 7 };
        s.romanceChoices.bond_q2_rio = { char: "rio", value: 1, day: 8 };
        s.finales.rio = { route: "romance", chapter: 1, day: 8 }; R.core.save();
      });
      await status(page);
    }, { ...options, reducedMotion: "reduce" });

    // #1044 A09: 反復する♥3/♥5説明は全体ガイドに集約し、各人の行は直近の思い出を前面に出す
    await check(`${device}-recent-memories-foregrounded`, async page => {
      await setup(page);
      await page.evaluate(() => {
        const s = R.fresh();
        s.met.naru = true; s.met.hiyori = true;
        s.affinity.naru = 20; s.affinity.hiyori = 20;
        s.relationshipMemories = ["naru_hands", "naru_inherit"]; // 直近に積んだ naru_inherit を出す
        R.core.save();
      });
      await status(page);
      const naru = page.locator('[data-person="naru"]');
      assert.equal(await naru.locator(".pp-memory").count(), 1, "直近の思い出を前面に出す");
      const echo = await page.evaluate(() => R.data.DB.relationshipMemories.naru_inherit.echo);
      assert.equal(await naru.locator(".pp-memory").textContent(), echo, "最新の思い出を表示する");
      assert.equal(await naru.locator(".pp-next").count(), 0, "♥の反復説明は行から外す");
      // 思い出のない人は中立の短い表示（思い出の行は出さない）
      assert.equal(await page.locator('[data-person="hiyori"] .pp-memory').count(), 0);
      await assertFits(page, ".pp-guide, .pp-row, .pp-heading, .pp-memory, .pp-next");
      await closeStatus(page);
    }, { ...options, reducedMotion: "reduce" });

    // #2028: スティーブは♥5の締めくくりがあるので、会った後は人間関係に出る（STATUS_PEOPLE）。
    // 「次にSmoke & Gloryで会うと」は第3章の東京で会える間だけ。東京を離れた後・第5章では約束しない。
    if (device === "pc") await check("pc-steve-row-promises-only-while-he-can-be-met", async page => {
      await setup(page);
      await page.evaluate(async () => {
        const { readDialogues } = await import("./js/core/chapter-data.js");
        Object.assign(R.data.DB.dialogues, await readDialogues("ch3_rivals", ["ch3_steve_bond_finale"]));
        const s = R.fresh(); s.chapter = 3;
        s.met.steve = true; s.affinity.steve = 66; s.contacts.push("steve");
        Object.assign(s.flags, { _lime_contact_steve: true, _ch3_read_ch3_steve_lime: true, _ch3_read_ch3_steve_two_timers: true, _ch3_read_ch3_steve_empty_seat: true, _ch3_read_ch3_steve_tongs: true, _ch3_read_ch3_steve_watch: true, _ch3_outings: { steve_timer: 1 } });
        R.core.save();
      });
      await status(page);
      const row = page.locator('[data-person="steve"]');
      assert.equal(await row.count(), 1, "Steve is listed once met");
      assert.equal(await row.locator(".pp-relation").textContent(), "交流中");
      assert.equal(await row.locator(".pp-next").textContent(), "次にSmoke & Gloryで会うと、特別なイベントへ。");
      assert.equal(await row.locator(".ui-heart").evaluateAll(hearts => hearts.filter(h => h.style.getPropertyValue("--fill") === "100%").length), 5);
      await row.scrollIntoViewIfNeeded();
      await assertFits(page, '[data-person="steve"], [data-person="steve"] .pp-next');
      await closeStatus(page);
      for (const later of [
        s => { s.flags._ch3_aftermath = { version: 3, winDay: 40, stage: R.bonds.STEVE_LAST_AFTERMATH_STAGE + 1 }; },
        s => { s.chapter = 5; delete s.flags._ch3_aftermath; },
      ]) {
        await page.evaluate(src => { (0, eval)(src)(R.core.state); R.core.save(); }, later.toString());
        await status(page);
        assert.equal(await row.count(), 1, "still listed after Tokyo");
        assert.equal(await row.locator(".pp-next").count(), 0, "no promise once he cannot be met");
        await closeStatus(page);
      }
      await page.evaluate(() => {
        const s = R.core.state; s.chapter = 3;
        s.finales.steve = { route: "friend", day: 40, chapter: 3 }; s.owned.push("suyaki_steve"); R.core.save();
      });
      await status(page);
      assert.equal(await row.locator(".pp-relation").textContent(), "友達", "after the finale he is a settled friend");
      await closeStatus(page);
    }, { ...options, reducedMotion: "reduce" });

    // #2028: 洞吹・ヴォルクも♥5の締めくくりがあるので人間関係に出る。「次に〜で会うと」は東京の店に会える間だけ。
    // 洞吹は大会後の煙幕の片づけの朝から（店を畳む）、ヴォルクは帰郷の夜から（鉄の煙の寄り道と同じ）約束しない。
    // 第3章の後に♥5へ届いた時も、もう会えない店の「話を進めると、特別なイベントへ」は出さない。
    if (device === "pc") await check("pc-ayatori-and-volk-rows-promise-only-while-they-can-be-met", async page => {
      await setup(page);
      await page.evaluate(async () => {
        const { readDialogues } = await import("./js/core/chapter-data.js");
        Object.assign(R.data.DB.dialogues, await readDialogues("ch3_rivals", ["ch3_ayatori_bond_finale"]),
          await readDialogues("ch3_volk", ["ch3_volk_bond_finale"]));
        const s = R.fresh(); s.chapter = 3;
        for (const id of ["ayatori", "volk"]) { s.met[id] = true; s.affinity[id] = 66; s.contacts.push(id); }
        Object.assign(s.flags, { _lime_contact_ayatori: true, _ch3_read_ch3_ayatori_lime: true, _ch3_read_ch3_ayatori_missed: true, _ch3_read_ch3_ayatori_cleanup: true, _ch3_read_ch3_ayatori_liar: true, _ch3_read_ch3_ayatori_first_reply: true, _ch3_outings: { enmaku_answer: 1 },
          _lime_contact_volk: true, _ch3_read_ch3_volk_lime: true, _ch3_read_ch3_volk_second: true,
          _ch3_read_ch3_volk_third: true, _ch3_read_ch3_volk_fourth: true, _ch3_read_ch3_volk_fifth: true, _ch3_read_ch3_volk_revisit: true });
        R.core.save();
      });
      const next = async id => {
        const row = page.locator(`[data-person="${id}"]`);
        assert.equal(await row.count(), 1, `${id} is listed once met`);
        return await row.locator(".pp-next").count() ? await row.locator(".pp-next").textContent() : null;
      };
      await status(page);
      assert.equal(await next("ayatori"), "次に煙幕で会うと、特別なイベントへ。");
      assert.equal(await next("volk"), "次に鉄の煙で会うと、特別なイベントへ。");
      await page.locator('[data-person="volk"]').scrollIntoViewIfNeeded();
      await assertFits(page, '[data-person="ayatori"] .pp-next, [data-person="volk"] .pp-next');
      await closeStatus(page);
      for (const [later, ayatori, volk] of [
        [s => { s.flags._ch3_aftermath = { version: 3, winDay: 40, stage: R.bonds.VOLK_LAST_AFTERMATH_STAGE }; }, null, "次に鉄の煙で会うと、特別なイベントへ。"],
        [s => { s.flags._ch3_aftermath.stage += 1; }, null, null],
        [s => { s.chapter = 5; delete s.flags._ch3_aftermath; delete s.flags._lime_contact_volk; }, null, null],
      ]) {
        await page.evaluate(src => { (0, eval)(src)(R.core.state); R.core.save(); }, later.toString());
        await status(page);
        assert.equal(await next("ayatori"), ayatori, later.toString());
        assert.equal(await next("volk"), volk, later.toString());
        await closeStatus(page);
      }
    }, { ...options, reducedMotion: "reduce" });

    await check(`${device}-final-choices-and-ordinary-dialogue`, async page => {
      await setup(page);
      for (const id of ["tsumugi", "minto", "rio", "samechan", "hiyori"]) {
        const replies = await page.evaluate(id => {
          R.fresh(); R.vn.vnTest.turbo = false;
          const scene = R.data.DB.dialogues[R.bonds.BOND_FINALES[id].dialogue];
          const rows = [...scene.lines, ...Object.values(scene.branches || {}).flat()];
          const line = rows.find(l => l.id === R.bonds.BOND_FINALES[id].question);
          R.pending = R.vn.play({ dialogue_id: "relationship_ui_final_question", lines: [line] });
          return line.choices.map(c => c.text);
        }, id);
        await page.locator(".vn-choice").first().waitFor();
        await choicesFit(page, replies);
        const friendIndex = await page.evaluate(id => {
          const scene = R.data.DB.dialogues[R.bonds.BOND_FINALES[id].dialogue];
          return [...scene.lines, ...Object.values(scene.branches || {}).flat()]
            .find(l => l.id === R.bonds.BOND_FINALES[id].question).choices.findIndex(c => c.romance === 0);
        }, id);
        await press(page, `[data-test="choice-${friendIndex}"]`);
        await page.evaluate(() => R.pending);
      }
      await page.evaluate(() => {
        R.pending = R.vn.play({ dialogue_id: "relationship_ui_ordinary_choice", lines: [
          { type: "choice", choices: [{ text: "もう少し話す", romance: 1 }, { text: "また今度", romance: 0 }] },
        ] });
      });
      await page.locator(".vn-choice").first().waitFor();
      assert.equal(await page.locator(".vn-choice-route").count(), 0, "Ordinary dialogue got a relationship label");
      await assertFits(page, ".vn-choices, .vn-choice");
      await press(page, '[data-test="choice-0"]');
      await page.evaluate(() => R.pending);
      // 正式な♥3会話の導入・立ち絵を経て、最後のスクリーンショットを残す。
      await page.evaluate(() => { R.fresh(); R.pending = R.vn.play("ch1_minto_bond_question"); });
      await page.locator("#vn.active").waitFor();
      await skipOn(page);
      await page.locator(".vn-choice").first().waitFor();
      // 新規セーブではまだ栞の名前を知らないため、ask_unknown の返答を期待する。
      await choicesFit(page, ["「二人だと ちょっと緊張する」", "「また話そう 愚痴でも聞くよ」"]);
      await page.evaluate(() => Promise.all([...document.querySelectorAll(".vn-choice")]
        .flatMap(n => n.getAnimations().map(a => a.finished.catch(() => {})))));
    }, { ...options, reducedMotion: "reduce" });
  }
});
