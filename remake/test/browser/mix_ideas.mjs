// 配合の話（ひらめき・人づて・他の店で訊く・好きな一台の話。RCE01・daily/mix-ideas.js）を、縦画面の本編で確かめる。
// 1) 地図から EDEN に通う → いつもの小会話の後に「何が入ってるんですか」と訊く。レシピは渡されず、代金・好感度は来店のぶんだけ。
//    その後の休みの日は、間が空くまで出ない。
// 2) 43本すべてが本物の会話の画面で読め、一度だけ。資源も、レシピ帳の中身も変わらない。
// 3) 会話の途中でLOADしたら、何も残さない。長い話の後・味の不調の間は出ない。
// 4) 寝る前の家シーシャの途中の思いつき（RCE06）。画面を通した一晩は home_shisha.mjs。
// 5) 初めての買い物の案内（RCE08）と、葉を手に入れた後のレシピ帳。
// 店を訪ねるほかの検査では support.mjs が居合わせる人と一緒に止めているので、この検査だけ "suien_mix_ideas" を "on" にする。
import assert from "node:assert/strict";
import { sourceStageSuite, baseURL } from "./support.mjs";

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
    const [core, ideas, model, engine, data, book] = await Promise.all(["core/state", "daily/mix-ideas", "daily/mix-ideas-model", "vn/engine", "core/data", "core/recipe-book"]
      .map(name => import(`./js/${name}.js`)));
    window.R = { core, ideas, model, engine, data, trace: [] };
    engine.vnTest.turbo = true;
    engine.hooks.onLine = (scene, line) => R.trace.push({ scene, text: line.text });
    R.fresh = (chapter, day, extra = {}) => {
      const s = core.newGame();
      Object.assign(s, { chapter, day, slot: 0, phase: "daily", money: 20000, stamina: 80, ...extra });
      for (const idea of model.MIX_IDEAS) if (idea.person) { s.met[idea.person] = true; s.affinity[idea.person] = 60; }
      return s;
    };
    R.now = (extra = {}) => ({ lines: engine.readLineCount(), visited: true, ...extra });
    // 話を読んでも変わらないはずのもの（お金・体力・能力・好感度・経験値・レシピ帳に載るもの）
    R.resources = s => JSON.stringify([s.money, s.stamina, s.slot, s.stats, s.affinity, s.growth?.xp, s.ownRecipes, s.flavorStock,
      book.knownSamples(s, data.DB.recipes, data.DB.flavorById).map(recipe => recipe.id)]);
  });
}

await sourceStageSuite("mix-ideas", async check => {
  await check("ask-at-eden-from-the-map-then-a-gap", async page => {
    await arm(page);
    await seedDaily(page);
    await onMap(page, { day: 6, slot: 0 });
    await go(page, "adam");
    await onMap(page, { day: 6, slot: 1 });
    const { trace, state, saved } = await page.evaluate(() => ({ trace: window.trace, state: structuredClone(window.__remake.state),
      saved: JSON.parse(localStorage.getItem("suien_remake_save")) }));
    const at = trace.findIndex(row => row.scene === "mix_idea_adam_lychee");
    assert.ok(at > 0 && trace.slice(0, at).some(row => row.scene.startsWith("remake_repeat_adam")), `after the usual small talk: ${JSON.stringify(trace)}`);
    assert.deepEqual([state.flags._mix_idea_read_adam_lychee, state.flags._mix_idea_day], [true, 6]);
    assert.deepEqual([state.money, state.affinity.adam, state.stamina], [trace[at].money, trace[at].adam, trace[at].stamina], "the talk itself changes no resource");
    assert.equal(state.money, 42000 - 3000, "only the visit fee");
    assert.equal(saved.flags._mix_idea_read_adam_lychee, true, "saved together with the visit");
    assert.ok(!("recipes" in saved) && !saved.ownRecipes.length, "no recipe is handed over");

    // 同じ日の夜に家で休んでも、すぐには続けて思いつかない。3日空けば思いつく
    await go(page, "rest");
    await page.waitForFunction(() => window.trace.some(row => row.scene.startsWith("remake_rest")), null, { timeout: 60000 });
    await page.waitForFunction(() => window.__remake.state.day === 7 || window.__remake.state.slot === 2, null, { timeout: 60000 });
    assert.equal(await page.evaluate(() => window.trace.filter(row => row.scene.startsWith("mix_idea_")).length), 1, "no second talk on the same day");
  }, PHONE);

  await check("every-scene-reads-once-and-hands-over-nothing", async page => {
    await prepareDirect(page);
    const rows = await page.evaluate(async () => {
      const { core, ideas, model, engine } = R;
      const { isRainy } = await import("./js/daily/weather.js");
      const rows = [];
      for (const idea of model.MIX_IDEAS) for (const pick of idea.id === "naru_guess" ? [0, 1] : [0]) {
        const s = R.fresh(idea.chapters[0], 30, { slot: idea.slot || 0 });
        // 雨の日の話は雨の日に、ほかは晴れた日に読む
        while (isRainy() !== !!idea.rain) s.weatherSeed = (s.weatherSeed || 0) + 1;
        for (const other of model.MIX_IDEAS) if (other !== idea) s.flags[model.ideaReadFlag(other.id)] = true;
        engine.vnTest.choose = () => pick;
        const before = R.resources(s);
        R.trace = [];
        const read = await ideas.mixIdeaAfter(idea.at[0], R.now(), { bg: "res://assets/backgrounds/bg_home.png" });
        const toasts = [...document.querySelectorAll(".toast")].map(node => node.textContent).filter(text => /レシピ|配合/.test(text)).length;
        s.day += 9;
        const again = await ideas.mixIdeaAfter(idea.at[0], R.now());
        core.save();
        rows.push({ id: idea.id, read, again, toasts, unchanged: before === R.resources(s), lines: R.trace.length, flag: core.load().flags[model.ideaReadFlag(idea.id)] });
      }
      return rows;
    });
    assert.equal(rows.length, 44);
    for (const row of rows) assert.deepEqual({ ...row, lines: row.lines >= 4 }, { id: row.id, read: true, again: false, toasts: 0, unchanged: true, lines: true, flag: true }, row.id);
  }, PHONE);

  await check("something-comes-to-mind-during-the-home-shisha", async page => {
    // すべての台本: 今夜いちばん多く入れた葉の名前が入る。読み終えると印と日だけが残り、4日あく
    await prepareDirect(page);
    const rows = await page.evaluate(async () => {
      const { ideas, model, engine } = R;
      const rows = [];
      for (const [i, idea] of model.HOME_IDEAS.entries()) {
        const s = R.fresh(1 + i % 5, 30);
        for (const other of model.HOME_IDEAS) if (other !== idea) s.flags[model.ideaReadFlag(other.id)] = true;
        const mix = { mint: 4, hazelnut: 8 }, before = R.resources(s);
        const found = await ideas.homeMixIdea(mix);
        await engine.play({ dialogue_id: "home_shisha_night", metadata: {}, lines: found.lines });
        ideas.settleHomeMixIdea(s, found);
        s.flags = Object.fromEntries(Object.entries(s.flags).filter(([key]) => !key.startsWith("_mix_idea_read_")));
        rows.push({ id: idea.id, found: found.idea.id, text: found.lines.map(line => line.text).join("／"), day: s.flags._mix_idea_home_day,
          soon: await ideas.homeMixIdea(mix), later: !!(s.day += 4, await ideas.homeMixIdea(mix)), unchanged: before === R.resources(s) });
      }
      return rows;
    });
    assert.equal(rows.length, 12);
    for (const row of rows) {
      assert.deepEqual([row.found, row.day, row.soon, row.later, row.unchanged], [row.id, 30, null, true, true], row.id);
      assert.ok(row.text.includes("ヘーゼルナッツ") && !/[{}]|undefined/.test(row.text), row.text);
    }
  }, PHONE);

  await check("nothing-is-left-after-a-load-and-heavy-visits-stay-quiet", async page => {
    await prepareDirect(page);
    const result = await page.evaluate(async () => {
      const { core, ideas, engine } = R;
      const meet = (place, before = R.now()) => ideas.mixIdeaAfter(place, before);
      R.fresh(1, 8);
      core.save();
      const long = await meet("adam", R.now({ lines: engine.readLineCount() - 40 }));
      const first = await meet("adam", R.now({ visited: false }));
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
      return { long, first, numb, cut, playing: engine.isPlaying(), left: Object.keys(core.state.flags).filter(key => key.startsWith("_mix_idea")), retry: await meet("adam") };
    });
    assert.deepEqual([result.long, result.first], [false, false]);
    assert.deepEqual(result.numb, [false, true], "while the taste is distant, only the scenes that do not describe it");
    assert.deepEqual([result.cut, result.playing, result.left], [false, false, []]);
    assert.equal(result.retry, true, "the scene is still there next time");
  }, PHONE);

  // 初めての買い物で一度だけ出る、葉とレシピ帳の案内（#5265・RCE08。ほかの検査では support.mjs が止めている）
  await check("recipe-book-guide-once-at-the-first-own-shopping", async page => {
    await arm(page);
    await seedDaily(page);
    await onMap(page, { day: 6, slot: 0 });
    const go_ = page.locator(t("recipe-sample-guide-go"));
    await go(page, "shop");
    await go_.waitFor({ state: "attached", timeout: 30000 });
    assert.match(await page.locator("#modal.show").textContent(), /サンプルレシピが5つ[\s\S]*評価には関係ない[\s\S]*オリジナルレシピ/);
    await go_.evaluate(node => node.click());
    await go_.waitFor({ state: "detached" });
    assert.equal(await page.evaluate(() => window.__remake.state.flags._recipe_sample_guide), true);
  }, PHONE);
}, { recipeGuide: true, initScript: () => { try { localStorage.setItem("suien_mix_ideas", "on"); } catch {} } });
