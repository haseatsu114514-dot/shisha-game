// 日常・スポットで通常発見のレシピを知る会話（RCE01・daily/recipe-encounters.js）を、縦画面の本編で確かめる。
// 1) 地図から EDEN に通う → いつもの小会話の後に「何が入ってるんですか」と訊く → レシピ帳に載る。代金・好感度は来店のぶんだけ。
//    その後の休みの日は、間が空くまで出ない。
// 2) 37本すべてが本物の会話の画面で読め、レシピ帳の頁に「どこで知ったか」が残る。資源は増えない。
// 3) 会話の途中でLOADしたら、何も残さない。長い話の後・味の不調の間は出ない。
// 4) 寝る前の家シーシャの途中で、今夜とは別の一台が浮かぶ（RCE06）。画面を通した一晩は home_shisha.mjs。
// 店を訪ねるほかの検査では support.mjs が居合わせる人と一緒に止めているので、この検査だけ "suien_recipe_encounters" を "on" にする。
import assert from "node:assert/strict";
import { suite, baseURL } from "./support.mjs";

const t = name => `[data-test="${name}"]`;
const PHONE = { pageEntry: `${baseURL}${baseURL.includes("?") ? "&" : "?"}look=vertical`,
  viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true };

/** 第1章6日目の昼の地図。EDEN は通い慣れていて、次の段階会話にはまだ好感度が足りない（いつもの小会話の来店）。 */
async function seedDaily(page) {
  await page.evaluate(async () => {
    const core = await import("./js/core/state.js");
    const s = core.newGame();
    Object.assign(s, { phase: "daily", chapter: 1, day: 6, slot: 0, money: 42000, stamina: 100, weatherSeed: 1234 });
    Object.assign(s.flags, { _morning_6: true, _errand_scout_done: true, _delivery_adam_done: true, _delivery_minto_done: true,
      _lime_tut: 1, _lime_opened: true, _vertical_map_tutorial_done: true, _award_tutorial: 4, _spot_guide_adam: true,
      _battle_promises: { adam: true } }); // 勝負の約束がある来店では出ないので、先に済ませておく
    for (const id of ["naru", "adam"]) s.met[id] = true;
    Object.assign(s.story, { adam: 4 });
    Object.assign(s.visits, { adam: 4 });
    Object.assign(s.affinity, { adam: 40 });
    s.visitedDay = { adam: 3 };
    s.recipes = {};
    Object.assign(core.config, { textSpeed: 4, bgmVolume: 0, seVolume: 0, voiceBlip: false });
    core.saveConfig();
    core.save(); core.load();
    (await import("./js/chapters/ch1.js")).setupHooks();
    (await import("./js/core/ui.js")).clearScreen();
    window.dailyRun = (await import("./js/daily/calendar.js")).runDaily({ untilDay: 14, nightEvents: {} })
      .catch(error => { window.dailyError = String(error.stack || error); });
  });
}
async function arm(page) {
  await page.evaluate(async () => {
    const vn = await import("./js/vn/engine.js");
    vn.vnTest.turbo = true; vn.vnTest.choose = () => 0;
    window.trace = [];
    vn.hooks.onLine = scene => {
      if (window.trace.at(-1)?.scene === scene) return;
      const s = window.__remake.state;
      window.trace.push({ scene, money: s.money, adam: s.affinity.adam, stamina: s.stamina });
    };
  });
}
const onMap = (page, { day, slot }) => page.waitForFunction(([day, slot]) => {
  const s = window.__remake?.state;
  return s?.day === day && s.slot === slot && window.__verticalLook?.scene?.() === "map" && !!document.querySelector('.vt-pin[data-spot="rest"]');
}, [day, slot], { timeout: 60000 });
async function go(page, id) {
  const pin = page.locator(`.vt-pin[data-spot="${id}"]`);
  if (await pin.getAttribute("aria-current") !== "true") await pin.locator(".vt-pin-hit").evaluate(node => node.click());
  await page.locator(`.vt-pin[data-spot="${id}"][aria-current="true"]`).waitFor({ state: "attached" });
  await page.locator(t("vt-a")).tap();
}

async function prepareDirect(page) {
  await page.evaluate(async () => {
    const [core, encounters, model, engine, data] = await Promise.all(["core/state", "daily/recipe-encounters", "daily/recipe-encounters-model", "vn/engine", "core/data"]
      .map(name => import(`./js/${name}.js`)));
    window.R = { core, encounters, model, engine, data, trace: [] };
    engine.vnTest.turbo = true;
    engine.hooks.onLine = (scene, line) => R.trace.push({ scene, text: line.text });
    R.fresh = (chapter, day, extra = {}) => {
      const s = core.newGame();
      Object.assign(s, { chapter, day, slot: 0, phase: "daily", money: 20000, stamina: 80, ...extra });
      for (const recipe of data.DB.recipes) if (recipe.meet?.person) s.met[recipe.meet.person] = true;
      return s;
    };
    R.now = (extra = {}) => ({ lines: engine.readLineCount(), visited: true, recipes: Object.keys(core.state.recipes || {}).length, ...extra });
  });
}

await suite("recipe-encounters", async check => {
  await check("ask-at-eden-from-the-map-then-a-gap", async page => {
    await arm(page);
    await seedDaily(page);
    await onMap(page, { day: 6, slot: 0 });
    await go(page, "adam");
    await onMap(page, { day: 6, slot: 1 });
    const { trace, state, saved } = await page.evaluate(() => ({ trace: window.trace, state: structuredClone(window.__remake.state),
      saved: JSON.parse(localStorage.getItem("suien_remake_save")) }));
    const at = trace.findIndex(row => row.scene === "recipe_meet_mix_001");
    assert.ok(at > 0 && trace.slice(0, at).some(row => row.scene.startsWith("remake_repeat_adam")), `after the usual small talk: ${JSON.stringify(trace)}`);
    assert.deepEqual(state.recipes.mix_001, { day: 6, social: true });
    assert.equal(state.flags._recipe_meet_day, 6);
    assert.deepEqual([state.money, state.affinity.adam, state.stamina], [trace[at].money, trace[at].adam, trace[at].stamina], "the talk itself changes no resource");
    assert.equal(state.money, 42000 - 3000, "only the visit fee");
    assert.deepEqual(saved.recipes.mix_001, { day: 6, social: true }, "saved together with the visit");

    // 同じ日の夜に家で休んでも、すぐには続けて思いつかない。3日空けば思いつく
    await go(page, "rest");
    await page.waitForFunction(() => window.trace.some(row => row.scene.startsWith("remake_rest")), null, { timeout: 60000 });
    await page.waitForFunction(() => window.__remake.state.day === 7 || window.__remake.state.slot === 2, null, { timeout: 60000 });
    assert.equal(await page.evaluate(() => window.trace.filter(row => row.scene.startsWith("recipe_meet_")).length), 1, "no second recipe on the same day");
  }, PHONE);

  await check("every-scene-reads-and-stays-in-the-recipe-book", async page => {
    await prepareDirect(page);
    const rows = await page.evaluate(async () => {
      const { core, encounters, model, engine, data } = R;
      const { recipeDetails } = await import("./js/daily/status.js");
      const { isRainy } = await import("./js/daily/weather.js");
      const rows = [];
      for (const recipe of model.meetRecipes(data.DB.recipes)) for (const pick of recipe.id === "mix_050" ? [0, 1] : [0]) {
        const { meet } = recipe;
        const s = R.fresh(meet.chapters[0], 30, { slot: meet.slot || 0 });
        // 雨の日の会話は雨の日に、ほかは晴れた日に読む
        while (isRainy() !== !!meet.rain) s.weatherSeed = (s.weatherSeed || 0) + 1;
        for (const other of model.meetRecipes(data.DB.recipes)) if (other !== recipe) s.recipes[other.id] = { day: 1, home: true };
        engine.vnTest.choose = () => pick;
        const resources = () => JSON.stringify([s.money, s.stamina, s.slot, s.stats, s.affinity, s.growth?.xp]);
        const before = resources();
        R.trace = [];
        const read = await encounters.recipeEncounterAfter(meet.at[0], R.now(), { bg: "res://assets/backgrounds/bg_home.png" });
        const again = await encounters.recipeEncounterAfter(meet.at[0], R.now());
        core.save();
        rows.push({ id: recipe.id, kind: meet.kind, origin: meet.origin, read, again, unchanged: before === resources(), lines: R.trace.length,
          entry: core.load().recipes[recipe.id], detail: recipeDetails(recipe).textContent, ratio: recipe.flavors.map(id => recipe.ratio[id]) });
      }
      return rows;
    });
    assert.equal(rows.length, 38);
    for (const row of rows) {
      assert.equal(row.read, true, row.id);
      assert.equal(row.again, false, `${row.id}: only once`);
      assert.ok(row.unchanged && row.lines >= 4, row.id);
      assert.deepEqual(row.entry, { day: 30, [row.kind === "idea" ? "memory" : "social"]: true }, row.id);
      assert.ok(row.detail.includes(row.origin) && row.detail.includes("DAY 30"), `${row.id}: ${row.detail}`);
      for (const n of row.ratio) assert.ok(row.detail.includes(` ${n}`), row.id);
    }
  }, PHONE);

  await check("a-different-bowl-comes-to-mind-during-the-home-shisha", async page => {
    // すべての台本: 今夜の葉の名前が入り、別の一台として記帳される
    await prepareDirect(page);
    const rows = await page.evaluate(async () => {
      const { core, encounters, model, engine, data } = R;
      const rows = [];
      const night = async (chapter, recipe, mix, random) => {
        const s = R.fresh(chapter, 30);
        for (const other of data.DB.recipes) if (other.meet && other !== recipe) s.recipes[other.id] = { day: 1, home: true };
        const idea = await encounters.homeRecipeIdea(mix, { random });
        if (idea) await engine.play({ dialogue_id: "home_shisha_night", metadata: {}, lines: idea.lines });
        if (idea) encounters.learnHomeIdea(s, idea)();
        rows.push({ id: recipe.id, found: idea?.recipe.id, text: idea?.lines.map(line => line.text || "").join("／"), entry: s.recipes[recipe.id],
          day: s.flags._recipe_home_day, again: await encounters.homeRecipeIdea(mix) });
      };
      for (const recipe of model.homeIdeaRecipes(data.DB.recipes)) await night(recipe.meet.chapters.at(-1), recipe, { [recipe.flavors[0]]: 12 }, () => 0);
      const missed = data.DB.recipes.find(recipe => recipe.id === "mix_237");
      for (const at of [0, .4, .9]) await night(5, missed, { hazelnut: 8, mint: 4 }, () => at);
      return rows;
    });
    assert.equal(rows.length, 15);
    for (const row of rows) {
      assert.equal(row.found, row.id);
      assert.doesNotMatch(row.text, /[{}]|undefined/, row.text);
      assert.deepEqual([row.entry, row.day, row.again], [{ day: 30, memory: true }, 30, null], row.id);
    }
    assert.ok(rows.at(-1).text.includes("ヘーゼルナッツ") && rows.at(-1).text.includes("三時のかくれんぼ"), rows.at(-1).text);
  }, PHONE);

  await check("nothing-is-left-after-a-load-and-heavy-visits-stay-quiet", async page => {
    await prepareDirect(page);
    const result = await page.evaluate(async () => {
      const { core, encounters, engine } = R;
      const meet = (place, before = R.now()) => encounters.recipeEncounterAfter(place, before);
      R.fresh(1, 8);
      core.save();
      const long = await meet("adam", R.now({ lines: engine.readLineCount() - 40 }));
      const first = await meet("adam", R.now({ visited: false }));
      const second = await meet("adam", R.now({ recipes: 5 }));
      const numbState = R.fresh(2, 24);
      numbState.flags._ch2_taste_distant = true;
      const numb = [await meet("naru"), await meet("ch2_ageha")];
      // 途中でLOAD
      R.fresh(1, 8);
      core.save();
      R.trace = [];
      engine.vnTest.turbo = false;
      const pending = meet("adam");
      while (!R.trace.length) await new Promise(resolve => setTimeout(resolve, 20));
      core.load();
      (await import("./js/core/bus.js")).emit("hud");
      const cut = await pending;
      engine.vnTest.turbo = true;
      return { long, first, second, numb, cut, playing: engine.isPlaying(), recipes: structuredClone(core.state.recipes), day: core.state.flags._recipe_meet_day,
        note: core.state.flags._note_recipe_meet_mix_001, retry: await meet("adam") };
    });
    assert.deepEqual([result.long, result.first, result.second], [false, false, false]);
    assert.deepEqual(result.numb, [false, true], "while the taste is distant, only the scenes that do not describe it");
    assert.equal(result.cut, false);
    assert.deepEqual([result.playing, result.recipes, result.day, result.note], [false, {}, undefined, undefined]);
    assert.equal(result.retry, true, "the scene is still there next time");
  }, PHONE);

  // 初めての買い物で一度だけ出る、サンプルレシピへの案内（#5265。ほかの検査では support.mjs が止めている）
  await check("sample-guide-once-at-the-first-own-shopping", async page => {
    await arm(page);
    await seedDaily(page);
    await onMap(page, { day: 6, slot: 0 });
    const guide = page.locator(t("recipe-sample-guide-view"));
    await go(page, "shop");
    await guide.waitFor({ state: "attached", timeout: 30000 });
    assert.match(await page.locator("#modal.show").textContent(), /サンプルレシピ[\s\S]*評価には関係ない[\s\S]*オリジナルレシピ/);
    await guide.evaluate(node => node.click());
    await page.locator(t("recipe-sample-guide-go")).waitFor({ state: "attached" });
    const list = await page.locator(".shop-sample-guide").last().textContent();
    for (const name of ["ベリーミルク", "夕立ちスイカ", "夏の赤い糸"]) assert.ok(list.includes(name), list);
    assert.match(list, /スイカ 3：ミント 1/, "銘柄ではなく、葉の名前で書く");
    await page.locator(t("recipe-sample-guide-go")).evaluate(node => node.click());
    await page.locator(t("recipe-sample-guide-go")).waitFor({ state: "detached" });
    assert.equal(await page.evaluate(() => window.__remake.state.flags._recipe_sample_guide), true);
  }, PHONE);
}, { recipeGuide: true, initScript: () => { try { localStorage.setItem("suien_recipe_encounters", "on"); } catch {} } });
