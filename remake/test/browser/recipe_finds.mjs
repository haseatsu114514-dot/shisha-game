// 第3章以降の「新しい一台を発見する」連鎖（#2020 G・daily/recipe-finds.js）。
// 1) 第3章の東京の日常ループで、実際の地図から Smoke & Glory に通う → 一服の後にスティーブがヒントを教える（メモ）
//    → 聞いた配合を試した後の来店で、名前を付けた一台を返す。代金・体力・好感度は来店のぶんだけ。
// 2) 6件すべての台本が本物の会話の画面で読め、ヒント→返すが一度ずつ。資源は増えない。
// 3) 会話の途中でLOADしたら、何も残さない。
// 店を訪ねるほかの検査では support.mjs が居合わせる人と一緒に止めているので、この検査だけ "suien_recipe_finds" を "on" にする。
import assert from "node:assert/strict";
import { suite, baseURL } from "./support.mjs";

const dt = name => `[data-test="${name}"]`;
const get = page => page.evaluate(() => structuredClone(window.__remake.state));
const arm = page => page.evaluate(async () => {
  const vn = await import("./js/vn/engine.js");
  vn.vnTest.turbo = true; vn.vnTest.choose = () => 0;
});
const tokyoMap = (page, { day, slot } = {}) => page.waitForFunction(([day, slot]) => {
  const s = window.__remake?.state;
  return s && (day === undefined || s.day === day) && (slot === undefined || s.slot === slot)
    && document.querySelector('.map:not(.done) [data-test="pin-ch3_tokyo_mukai"]') && !document.querySelector("#modal.show");
}, [day, slot], { timeout: 60000 });
async function go(page, pin) {
  await page.locator(dt(`pin-${pin}`)).click();
  await page.locator(dt("map-go")).click();
}
async function loadSlot(page) {
  await page.reload();
  await page.locator(dt("title-continue")).click();
  await arm(page);
}
const backlog = page => page.evaluate(async () => (await import("./js/vn/engine.js")).backlog().map(row => row.text).join("\n"));

/** 第3章の東京DAY13の朝（作戦の場面の前）。スティーブの店の寄り道は読み終え、通いの一服だけが残る。♥2。 */
async function seedTokyo(page) {
  page.setDefaultTimeout(30000);
  await page.evaluate(async () => {
    const core = await import("./js/core/state.js");
    const progress = await import("./js/chapters/ch3-progress.js");
    const value = core.newGame();
    Object.assign(value, { chapter: 2, day: 28, slot: 0, phase: "cleared", money: 30000, stamina: 100, weatherSeed: 5, contacts: ["sumi"] });
    value.flags = { _elapsed_calendar: true, _ch1_cleared: true, _ch2_cleared: true, _ch2_read_ch2_tournament_ageha_heart: true,
      _ch2_preparation_started: true, _lime_opened: true, _lime_tut: 1,
      _ch2_tournament: { stage: "complete", attempts: 1, history: [{ rank: 1, total: 88 }] } };
    for (const who of ["hajime", "sumi", "pakki", "uezono", "dr_charcoal", "sensu"]) value.flags[`_intro_${who}`] = true;
    if (!progress.advanceToChapterThree(value)) throw new Error("Chapter boundary failed");
    value.day += 3;
    if (!progress.departChapterThree(value)) throw new Error("Departure failed");
    value.flags._ch3_intro.titleSeen = true;
    const intro = value.flags._ch3_intro;
    intro.stage = progress.CH3_INTRO_SCENES.findIndex(scene => scene.id === "ch3_strategy");
    value.day = intro.startDay + 12; value.slot = 0; value.phase = "daily";
    Object.assign(value.met, { ayatori: true, steve: true, volk: true, mashiro: true, mukai_master: true });
    value.flags._ch3_opening_read = value.flags._ch3_registration_read = value.flags._ch3_rules_read = true;
    Object.assign(value.flags, { _lime_contact_steve: true, _ch3_read_ch3_steve_lime: true,
      _ch3_read_ch3_steve_two_timers: true, _ch3_read_ch3_steve_empty_seat: true, _ch3_read_ch3_steve_tongs: true, _ch3_read_ch3_steve_watch: true,
      _ch3_outings: { mukai_steve: 2, steve_timer: 1, steve_visit: 2 } });
    value.affinity.steve = 24; value.money = 10000;
    Object.assign(core.config, { textSpeed: 4, bgmVolume: 0, seVolume: 0, voiceBlip: false });
    core.saveConfig();
    Object.assign(core.state, value);
    core.save();
  });
}

/** 店で一服を終えた後の呼び出しを、地図を通さずに確かめる下ごしらえ。 */
async function prepareDirect(page) {
  await page.evaluate(async () => {
    const core = await import("./js/core/state.js"), finds = await import("./js/daily/recipe-finds.js");
    const engine = await import("./js/vn/engine.js"), data = await import("./js/core/data.js");
    const stats = await import("./js/core/stats.js");
    window.R = { core, finds, engine, data, stats, trace: [] };
    engine.vnTest.turbo = true;
    engine.hooks.onLine = (scene, line) => R.trace.push({ scene, speaker: line.speaker, text: line.text });
  });
}

await suite("recipe-finds", async check => {
  await check("steve-hint-then-return-on-the-tokyo-daily-loop", async page => {
    await seedTokyo(page);
    await loadSlot(page);
    await tokyoMap(page, { day: 44, slot: 1 });
    const before = await get(page);
    // ヒントの会話の最初の行で、来店の精算（代金・好感度）が済んでいることと、その値を記録する
    await page.evaluate(async () => {
      const vn = await import("./js/vn/engine.js");
      window.__findStart = null;
      vn.hooks.onLine = scene => {
        if (scene === "recipe_find_lime_second_puff_hint" && !window.__findStart) {
          const s = window.__remake.state;
          window.__findStart = { money: s.money, steve: s.affinity.steve, stamina: s.stamina };
        }
      };
    });
    await go(page, "ch3_tokyo_steve");
    // メモは一服（代金・好感度の精算）の後に読む会話の中で付く
    await page.waitForFunction(() => window.__remake?.state?.flags?._note_recipe_hint_lime_second_puff === true, null, { timeout: 60000 });
    const after = await get(page);
    const start = await page.evaluate(() => window.__findStart);
    const log = await backlog(page);
    assert.match(log, /マウンテンミストが切れた日の、俺の逃げ道だ/, "Steve tells the mix after the visit");
    assert.equal(start.money, before.money - 3500, "the shop fee is settled before the talk");
    assert.ok(start.steve > before.affinity.steve, "the visit's affinity is settled before the talk");
    assert.deepEqual([after.money, after.affinity.steve, after.stamina], [start.money, start.steve, start.stamina],
      "the talk itself adds no money, affinity or stamina");
    assert.ok(!after.flags._recipe_return_lime_second_puff, "nothing to return yet");
    const saved = await page.evaluate(() => JSON.parse(localStorage.getItem("suien_remake_save")));
    assert.equal(saved.flags._note_recipe_hint_lime_second_puff, true, "the note is saved");

    // 配合を確定した時と同じ処理を通し、同じ時間帯からもう一度通う
    await page.evaluate(async before => {
      const core = await import("./js/core/state.js");
      Object.assign(core.state, { day: before.day, slot: 0, visitedDay: before.visitedDay });
      const { DB } = await import("./js/core/data.js");
      (await import("./js/daily/cafe-ideas.js")).markNotedMixTried(core.state, DB.recipes.find(r => r.id === "lime_second_puff"));
      core.state.flags._ch3_intro.stage = before.flags._ch3_intro.stage;
      core.save();
    }, before);
    await loadSlot(page);
    await tokyoMap(page, { day: 44, slot: 0 }); // 作戦の場面は読み終えているので、昼の地図から
    await go(page, "ch3_tokyo_steve");
    await page.waitForFunction(() => window.__remake?.state?.flags?._recipe_return_lime_second_puff === true, null, { timeout: 60000 });
    assert.match(await backlog(page), /名前も付けました。「二口目のライム」です/, "the named recipe goes back to Steve");
  });

  const portrait = { pageEntry: `${baseURL}${baseURL.includes("?") ? "&" : "?"}look=vertical`, viewport: { width: 390, height: 844 } };
  await check("social-recipes-after-reading-the-note", async page => {
    await prepareDirect(page);
    await page.evaluate(async () => {
      const s = R.core.newGame();
      Object.assign(s, { day: 8, phase: "daily" });
      const gifts = [
        ["ch1_adam", "recipe_hint_apple_pie"], ["ch1_minto", "recipe_hint_peach_sorbet"],
        ["ch1_rio", "recipe_hint_perfume"], ["ch2_ageha_story", "idea_melty_summer"],
      ];
      R.scenes = await Promise.all(gifts.map(async ([file, note]) => {
        const { dialogues } = await (await fetch(`../data/dialogue/${file}.json`)).json();
        const dialogue = dialogues.find(d => d.lines.some(l => l.note_id === note));
        return { dialogue, fromLine: dialogue.lines.findIndex(l => l.note_id === note) };
      }));
      R.playFromNote = ({ dialogue, fromLine }, signal) => R.engine.play(dialogue, { fromLine, signal });
      // アダムのメモの直後、次の行が出てから中断する。読了前には記録しない。
      R.controller = new AbortController();
      R.engine.vnTest.turbo = false;
      R.pending = R.playFromNote(R.scenes[0], R.controller.signal);
    });
    await page.waitForFunction(() => R.trace.length > 0);
    const result = await page.evaluate(async () => {
      const s = R.core.state;
      R.controller.abort();
      await R.pending;
      const interrupted = !!s.flags._note_recipe_hint_apple_pie || !!s.recipes.apple_pie;
      R.engine.vnTest.turbo = true;
      s.flags._home_research = { apple_pie: { level: "near" } };
      for (const scene of R.scenes.slice(0, 3)) await R.playFromNote(scene);
      s.day++;
      await R.playFromNote(R.scenes[0]); // 再読しても最初の日付を保つ
      Object.assign(s, { day: 23, chapter: 2 });
      await R.playFromNote(R.scenes[3]);
      R.core.save();
      return { interrupted, recipes: R.core.load().recipes, noted: s.flags._note_recipe_hint_apple_pie,
        research: s.flags._home_research };
    });
    assert.equal(result.interrupted, false);
    assert.equal(result.research, undefined);
    assert.equal(result.noted, true);
    const gift = { day: 8, social: true };
    assert.deepEqual(result.recipes, { apple_pie: gift, peach_sorbet: gift, perfume: gift, melty_summer: { day: 23, social: true } });
  }, portrait);

  await check("find-before-or-after-a-memory", async page => {
    await prepareDirect(page);
    const rows = await page.evaluate(async () => {
      const { core, engine, data } = R;
      const { settleResearch, recipeMemoKnown } = await import("./js/daily/home-research.js");
      const { recipeDetails } = await import("./js/daily/status.js");
      const rows = [];
      for (const [file, scene, id, chapter] of [
        ["ch1_events", "ch1_kuraudo_cameo", "moonlit_duet", 1],
        ["ch1_spots", "ch1_cafe_visit", "mix_102", 1],
        ["ch1_spots", "kannon_cat", "mix_049", 1],
        ["ch1_events", "outing_adam_1", "mix_046", 1],
        ["ch2_deliveries", "remake_ch2_aquarium_visit", "mix_010", 2],
        ["ch3_tokyo_daily", "ch3_tokyo_room_rest_b", "mix_057", 3],
        ["ch4_dubai_daily", "ch4_cafe_culture_coffee", "mix_284", 4],
        ["hiyori", "hiyori_tonari_afterwork", "peach_afternoon", 2],
        ["ch5_catering", "ch5_catering_beach_house_closing_best", "south_breeze", 5],
      ]) {
        const { dialogues } = await (await fetch(`../data/dialogue/${file}.json`)).json();
        const dialogue = dialogues.find(d => d.dialogue_id === scene);
        const recipe = data.DB.recipes.find(r => r.id === id);
        const s = core.newGame();
        Object.assign(s, { day: 7, chapter, phase: "daily" });
        const found = settleResearch(s, recipe.ratio)?.recipe.id;
        const hidden = !recipeMemoKnown(s, recipe);
        if (recipe.inspiration && recipeDetails(recipe).textContent.includes(recipe.inspiration)) throw Error(id);
        s.day++;
        await engine.play(dialogue);
        core.save();
        const saved = core.load();
        const first = saved.recipes[id], known = recipeMemoKnown(saved, recipe);
        const detail = recipeDetails(recipe).textContent;
        const other = core.newGame();
        Object.assign(other, { day: 8, chapter, phase: "daily" });
        await engine.play(dialogue);
        rows.push({ id, found, hidden, first, known, second: other.recipes[id], detail,
          origin: recipe.inspiration || recipe.occasion });
      }
      return rows;
    });
    for (const { id, found, hidden, first, known, second, detail, origin } of rows) {
      if (origin) {
        assert(detail.includes("家シーシャで発見"), id);
        assert(detail.includes(`${origin}の思い出`), id);
      }
      assert.equal(found, id);
      assert(hidden && known, id);
      assert.deepEqual(first, { day: 7, home: true });
      assert.deepEqual(second, { day: 8, memory: true });
    }
  }, portrait);

  await check("scene-recipes-follow-the-read-branches", async page => {
    await prepareDirect(page);
    const result = await page.evaluate(async () => {
      const { core, engine } = R;
      const s = core.newGame();
      const { discoverRecipe, settleResearch } = await import("./js/daily/home-research.js");
      const { recipeMemoAfter } = await import("./js/core/recipe-book.js");
      const dialogue = async (file, id) => {
        const { dialogues } = await (await fetch(`../data/dialogue/${file}.json`)).json();
        return dialogues.find(d => d.dialogue_id === id);
      };
      const rio = await dialogue("lover_events", "lover_rio_lv5_b");
      const recovery = await dialogue("ch3_main", "ch3_abyss_recovery");
      const water = await dialogue("ch2_isolation", "ch2_tsumugi_color");
      const interview = await dialogue("ch5_main", "ch5_tsumugi_interview");
      const mix = { cardamom: 1, dragonfruit: 4, vanilla: 5, black_tea: 2 };
      const before = discoverRecipe(s, { blueberry: 10, cardamom: 2 }, { via: "tournament" });
      Object.assign(s, { day: 12, phase: "daily" });
      await engine.play(rio);
      const rioEntry = s.recipes.before_the_gate;
      Object.assign(s, { chapter: 2, day: 27 });
      await engine.play(water);
      const waterEntry = s.recipes.a_glass_of_water;
      Object.assign(s, { chapter: 3, day: 39 });
      await engine.play(recovery);
      const wrongBranch = settleResearch(s, mix);
      s.flags._stk_ch3_names_blacked = true;
      await engine.play(recovery);
      const automatic = !!s.recipes.my_own_bowl;
      const found = settleResearch(s, mix)?.recipe.id;
      Object.assign(s, { chapter: 5, day: 63 });
      await engine.play(interview);
      core.save();
      const restored = core.load();
      const memo = recipeMemoAfter(restored, R.data.DB.recipes.find(r => r.id === "a_glass_of_water"));
      return { before, rioEntry, waterEntry, wrongBranch, automatic, found, memo, hiddenEntry: restored.recipes.my_own_bowl };
    });
    assert.deepEqual(result, {
      before: null, rioEntry: { day: 12, social: true }, waterEntry: { day: 27, memory: true },
      wrongBranch: null, automatic: false, found: "my_own_bowl", memo: "今日は、俺のほうから。",
      hiddenEntry: { day: 39, home: true },
    });
  }, portrait);

  await check("every-chain-reads-hint-then-return-once-without-resources", async page => {
    await prepareDirect(page);
    const result = await page.evaluate(async () => {
      const chains = R.data.DB.recipes.filter(recipe => recipe.find);
      const rows = [];
      for (const recipe of chains) {
        const value = R.core.newGame();
        const chapter = recipe.find.chapters[0];
        Object.assign(value, { chapter, phase: "daily", day: 40, slot: 0, money: 5000, stamina: 80 });
        value.met[recipe.find.person] = true;
        value.affinity[recipe.find.person] = 24;
        R.core.setState(value);
        const resources = () => JSON.stringify([R.core.state.money, R.core.state.stamina, R.core.state.slot, R.core.state.stats, R.core.state.affinity]);
        const start = resources();
        const hintAt = (recipe.find.hint_at || recipe.find.at)[0];
        R.trace = [];
        const hint = await R.finds.recipeFindAfterVisit({ id: hintAt });
        const hintScenes = [...new Set(R.trace.map(x => x.scene))];
        const noted = R.core.state.flags[`_note_${recipe.hint_note}`] === true;
        const early = await R.finds.recipeFindAfterVisit({ id: hintAt }); // 作る前にもう一度来ても何も無い
        (await import("./js/daily/cafe-ideas.js")).markNotedMixTried(R.core.state, recipe);
        const backAt = recipe.find.at[recipe.find.at.length - 1];
        R.core.state.chapter = recipe.find.chapters[recipe.find.chapters.length - 1];
        R.trace = [];
        const back = await R.finds.recipeFindAfterVisit({ id: backAt });
        const backScenes = [...new Set(R.trace.map(x => x.scene))];
        const again = await R.finds.recipeFindAfterVisit({ id: backAt });
        const saved = R.core.peekSave();
        rows.push({ id: recipe.id, hint, hintScenes, noted, early, back, backScenes, again,
          recorded: saved.recipes[recipe.id], returned: saved.flags[`_recipe_return_${recipe.id}`] === true, unchanged: start === resources(),
          named: R.trace.some(x => x.speaker === "hajime" && x.text?.includes(`「${recipe.name}」`)) });
      }
      return rows;
    });
    assert.equal(result.length, 6);
    for (const row of result) {
      assert.equal(row.hint, true, `${row.id}: hint`);
      assert.deepEqual(row.hintScenes, [`recipe_find_${row.id}_hint`], row.id);
      assert.equal(row.noted, true, `${row.id}: noted`);
      assert.equal(row.early, false, `${row.id}: nothing before the recipe is made`);
      assert.equal(row.back, true, `${row.id}: return`);
      assert.deepEqual(row.backScenes, [`recipe_find_${row.id}_return`], row.id);
      assert.equal(row.named, true, `${row.id}: the name is said`);
      assert.equal(row.again, false, `${row.id}: once`);
      assert.deepEqual(row.recorded, { day: 40, social: true }, row.id);
      assert.equal(row.returned, true, `${row.id}: saved`);
      assert.equal(row.unchanged, true, `${row.id}: no money, stamina, slot, stats or affinity`);
    }
  }, portrait);

  await check("load-during-the-talk-leaves-no-record", async page => {
    await prepareDirect(page);
    await page.evaluate(() => {
      const value = R.core.newGame();
      Object.assign(value, { chapter: 4, phase: "daily", day: 40, slot: 0 });
      value.met.master_hookah = true; value.affinity.master_hookah = 24;
      R.core.setState(value);
      R.engine.vnTest.turbo = false; R.result = null; R.owner = R.core.state;
      R.pending = R.finds.recipeFindAfterVisit({ id: "ch4_dubai_longlong" }).then(result => { R.result = result; });
    });
    await page.waitForFunction(() => R.engine.isPlaying());
    await page.evaluate(() => R.core.setState(R.core.newState()));
    await page.waitForFunction(() => R.result === false);
    assert.deepEqual(await page.evaluate(() => ({ now: R.core.state.flags._note_recipe_hint_lychee_jasmine_tea,
      returned: R.core.state.flags._recipe_return_lychee_jasmine_tea, playing: R.engine.isPlaying() })),
      { now: undefined, returned: undefined, playing: false });
  });
}, { initScript: () => { try { localStorage.setItem("suien_recipe_finds", "on"); } catch {} } });
