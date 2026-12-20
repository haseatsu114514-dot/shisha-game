// #509: 実際の施設訪問・会話・セーブ・マップ操作で、開示順と報酬の境界を検証。
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { suite, assertFits } from "./support.mjs";

const touch = { viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true };
const shots = path.resolve(process.env.ARTIFACT_DIR || ".codex/artifacts/remake-browser/spot-encounters");
fs.mkdirSync(shots, { recursive: true });

async function setup(page, { load = false } = {}) {
  await page.evaluate(async load => {
    window.E = {
      core: await import("./js/core/state.js"), data: await import("./js/core/data.js"),
      stats: await import("./js/core/stats.js"), vn: await import("./js/vn/engine.js"),
      spots: await import("./js/daily/spots.js"), weather: await import("./js/daily/weather.js"),
      chapter: await import("./js/chapters/ch1.js"), intro: await import("./js/vn/intro.js"),
      encounters: await import("./js/daily/spot-encounters.js"), calendar: await import("./js/daily/calendar.js"),
    };
    E.chapter.setupHooks(); E.vn.vnTest.turbo = true; E.core.config.textSpeed = 4;
    E.fresh = (over = {}) => {
      const s = E.core.newGame();
      Object.assign(s, { phase: "daily", day: 8, slot: 0, stamina: 70,
        affinity: { naru: 20, adam: 20, minto: 30 }, romance: { minto: 1 },
        story: { naru: 6, adam: 6, minto: 6 }, contacts: [], ...over });
      for (const id of ["naru", "adam", "minto", "sumi"]) {
        E.core.markMet(id, { known: true }); E.intro.markIntroSeen(id);
      }
      Object.assign(s.flags, { _gym_member: true, _morning_8: true, _lime_tut: true,
        _errand_scout_done: true, _delivery_adam_done: true, _delivery_minto_done: true,
        _hiyori_meeting_done: true, _hiyori_message_delivered: true });
      E.sunny(); E.clear(); E.vn.vnTest.choose = null;
      return s;
    };
    E.sunny = () => { for (let seed = 0; seed < 100; seed++) {
      E.core.state.weatherSeed = seed; if (!E.weather.isRainy()) break;
    } };
    E.rain = () => { for (let seed = 0; seed < 100; seed++) {
      E.core.state.weatherSeed = seed; if (E.weather.isRainy()) break;
    } };
    E.relationship = () => {
      const s = E.core.state;
      return JSON.stringify([s.affinity, s.affinityCarry, s.romance, s.romanceChoices,
        s.lovers, s.loveLevel, s.lovePts, s.loveCarry, s.finales, s.relationshipMemories, s.story, s.visits, s.contacts,
        Object.fromEntries(Object.entries(s.flags).filter(([key]) => /_affinity_|_friend_|_romance_|_confession_/.test(key)))]);
    };
    E.clear = () => { E.vn.backlog().length = 0; E.trace = []; };
    E.lines = () => E.vn.backlog().map(line => line.text);
    const previous = E.vn.hooks.onLine;
    E.vn.hooks.onLine = (id, line) => {
      previous?.(id, line); if (E.trace.at(-1) !== id) E.trace.push(id);
    };
    E.facility = id => {
      const spot = E.spots.spotById(id);
      if (spot.boardOnly) return E.spots.visitSpot(spot);
      // 地図の行き先（daily/calendar.js）と同じく、施設の経験値の鍵も渡す
      return E.stats.paidAction(() => E.spots.visitSpot(spot), {
        ...E.spots.facilityGrowth(spot),
        consumed: result => result !== false,
        exp: { key: spot.id, place: spot.id },
      });
    };
    if (load) { E.core.load(); E.clear(); } else E.fresh();
  }, load);
}

await suite("spot-encounters", async check => {
  const selected = process.env.TEST_CASES?.split(",");
  const run = (label, body, options = {}) => !selected || selected.includes(label)
    ? check(label, body, { reducedMotion: "reduce", ...options }) : Promise.resolve();

  await run("cafe-cadence-and-new-person-introduction", async page => {
    await setup(page);
    const r = await page.evaluate(async () => {
      const before = E.relationship(), rows = [];
      E.core.state.flags._cafe_idea_wait = 2; // 旧版なら次の静かな回で配合を思いつく保存
      for (let n = 1; n <= 8; n++) {
        E.clear(); const money = E.core.state.money, stats = { ...E.core.state.stats }, xp = E.core.state.growth?.xp || 0; await E.facility("cafe");
        const grown = Object.entries(E.core.state.stats).filter(([key, value]) => value > stats[key])
          .map(([key, value]) => [key, value - stats[key]]);
        rows.push({ trace: E.trace, lines: E.lines(), cost: money - E.core.state.money, grown, xp: (E.core.state.growth?.xp || 0) - xp,
          memories: Object.keys(E.core.state.recipes).filter(id => E.core.state.recipes[id].memory),
          firstAffinity: E.core.state.affinity.uezono || 0 });
      }
      return { rows, notes: Object.keys(E.core.state.flags).filter(key => /^_(note_idea|cafe_recall)_/.test(key)), board: (await import("./js/core/growth-mode.js")).growthEnabled(), unchanged: before === E.relationship(), met: E.core.state.met.uezono,
        seen: E.core.state.flags._spot_seen_cafe_uezono_break };
    });
    assert(r.unchanged && r.met && r.seen);
    assert.deepEqual(r.notes, []);
    assert(r.rows.every(row => !row.trace.some(id => id.startsWith("cafe_idea_"))));
    assert.deepEqual(r.rows.map(row => row.firstAffinity), [0, 0, 0, 0, 0, 0, 0, 0], '会長と同じく、上園との施設遭遇では好感度を付けない');
    assert.equal(r.rows[0].trace[0], "ch1_cafe_visit");
    assert.equal(r.rows[1].trace[0], "cafe_naru_break");
    assert.equal(r.rows[3].trace[0], "cafe_uezono_break");
    assert.equal(r.rows[5].trace[0], "cafe_master_quiz");
    for (const [visit, id] of [[1, "mix_102"], [2, "mix_056"], [6, "mix_118"]]) {
      assert.equal(r.rows.findIndex(row => row.memories.includes(id)) + 1, visit, id);
    }
    assert(r.rows[3].lines.some(t => t.includes("シーシャ情報サイト『HOOKAH PRESS』の編集長")));
    for (const n of [2, 4, 6, 7]) assert(!/naru|uezono|master/.test(r.rows[n].trace[0]));
    assert(r.rows.every(row => row.cost === 800));
    // #784: 好感度の上がらない施設は、旧しくみ（?growth=0）では主な能力（喫茶はセンス）1つに2P。
    // 心得の盤（通常プレイの既定・SBD97）では経験値になり、能力は書き換えない
    if (r.board) for (const row of r.rows) { assert.deepEqual(row.grown, [], JSON.stringify(row)); assert(row.xp > 0, JSON.stringify(row)); }
    else for (const row of r.rows) assert.deepEqual(row.grown, [["sense", 2]], JSON.stringify(row));
  });

  await run("axe-bar-facility-growth-is-one-ability-two-points", async page => {
    await setup(page);
    const r = await page.evaluate(async () => {
      const spot = E.spots.spotById("axe_bar"), before = { ...E.core.state.stats };
      // 斧投げBarは完走時に根性の候補を1つ置く（axe-bar.js）。同じ施設設定で2Pになる。
      await E.stats.paidAction(async () => { E.stats.earnStat("guts", 1); E.stats.addStamina(-10); }, E.spots.facilityGrowth(spot));
      return { growth: E.spots.facilityGrowth(spot), cafe: E.spots.facilityGrowth(E.spots.spotById("cafe")),
        tonari: E.spots.facilityGrowth(E.spots.spotById("tonari")),
        grown: Object.entries(E.core.state.stats).filter(([key, value]) => value > before[key]).map(([key, value]) => [key, value - before[key]]),
        board: (await import("./js/core/growth-mode.js")).growthEnabled() };
    });
    assert.deepEqual(r.growth, { budget: 1, points: 2, primary: null });
    assert.deepEqual(r.cafe, { budget: 1, points: 2, primary: "sense" });
    assert.deepEqual(r.tonari, {});
    assert.deepEqual(r.grown, r.board ? [] : [["guts", 2]], "旧しくみは根性に2P、心得の盤は能力を書き換えない");
  });

  await run("kannon-rain-defers-and-legacy-visits-do-not-fake-seen", async page => {
    await setup(page);
    const r = await page.evaluate(async () => {
      const s = E.core.state; s.spotVisits = { kannon: 20 };
      const before = E.relationship(); E.rain(); await E.facility("kannon");
      const rain = { trace: E.trace, seen: !!s.flags._spot_seen_kannon_adam, last: s.flags._spot_last_kannon };
      E.sunny(); E.clear(); await E.facility("kannon"); const adam = E.trace;
      E.clear(); await E.facility("kannon"); const quiet = E.trace;
      E.clear(); await E.facility("kannon"); const resident = E.trace;
      E.clear(); await E.facility("kannon"); const after = E.trace;
      return { rain, adam, quiet, resident, after, unchanged: before === E.relationship(),
        money: s.money, visits: s.spotVisits.kannon };
    });
    assert.deepEqual(r.rain, { trace: ["kannon_rain"], seen: false, last: undefined });
    assert.deepEqual(r.adam, ["kannon_adam"]); assert.deepEqual(r.resident, ["kannon_oldman"]);
    assert(!/adam|oldman/.test(r.quiet[0]) && !/adam|oldman/.test(r.after[0]));
    assert(r.unchanged); assert.equal(r.money, 30000); assert.equal(r.visits, 25);
  });

  await run("gym-waits-for-actual-identity-and-preserves-private-name", async page => {
    await setup(page);
    const r = await page.evaluate(async () => {
      const s = E.core.state, before = E.relationship(), rows = [];
      for (let n = 1; n <= 5; n++) {
        E.clear(); await E.facility("choizap"); rows.push(E.trace);
      }
      const unrevealed = !E.lines().some(t => /栞|みんと|お姉さん/.test(t)) && !s.flags._spot_seen_choizap_minto;
      s.flags._minto_identity_revealed = true;
      E.clear(); await E.facility("choizap");
      const revealed = { trace: E.trace, names: E.vn.backlog().filter(l => l.name === "みんと" || l.name === "栞").map(l => l.name), lines: E.lines() };
      E.clear(); await E.facility("choizap");
      return { rows, unrevealed, revealed, after: E.trace, unchanged: before === E.relationship() };
    });
    assert.equal(r.rows[1][0], "choizap_naru"); assert.equal(r.rows[3][0], "choizap_oldman");
    assert(r.rows.every(row => !row.includes("choizap_minto"))); assert(r.unrevealed && r.unchanged);
    assert.deepEqual(r.revealed.trace, ["choizap_minto"]);
    assert(r.revealed.names.length && r.revealed.names.every(name => name === "みんと"));
    assert(!r.revealed.lines.some(t => t.includes("栞"))); assert(!r.after.includes("choizap_minto"));
  });

  await run("direct-gym-dialogue-cannot-reveal-from-name-or-affinity", async page => {
    await setup(page);
    const r = await page.evaluate(async () => {
      E.core.state.flags._minto_name_known = true; E.core.state.affinity.minto = 66;
      const before = E.relationship(); await E.vn.play("choizap_minto");
      return { lines: E.lines(), names: E.vn.backlog().map(l => l.name),
        seen: !!E.core.state.flags._spot_seen_choizap_minto, unchanged: before === E.relationship(),
        followup: E.encounters.spotFollowupDue("minto", E.core.state, E.data.DB.dialogues) };
    });
    assert(r.unchanged && !r.seen); assert.equal(r.followup, null);
    assert(!r.lines.some(t => /栞|みんと|お姉さん/.test(t)));
    assert(!r.names.some(t => /栞|みんと|お姉さん/.test(t || "")));
  });

  await run("gym-entry-still-requires-membership", async page => {
    await setup(page);
    const r = await page.evaluate(async () => {
      const s = E.core.state; s.flags._gym_member = false; s.flags._minto_identity_revealed = true;
      // 旧セーブに入会を断った回数が残っていても、次の入会確認は本当の運動として数えない。
      s.spotVisits = { choizap: 4 }; E.vn.vnTest.choose = () => 1;
      const before = E.relationship(), readVisit = () => ({
        money: s.money, member: s.flags._gym_member, seen: !!s.flags._spot_seen_choizap_minto,
        stamina: s.stamina, visits: s.spotVisits.choizap, growth: structuredClone(s.growth),
        stats: { ...s.stats },
      });
      const initial = readVisit();
      const declined = await E.facility("choizap");
      const declinedTrace = E.trace, afterDecline = readVisit();
      E.clear(); E.vn.vnTest.choose = () => 0;
      const registered = await E.facility("choizap");
      const afterRegister = readVisit(), registeredTrace = E.trace;
      E.clear(); await E.facility("choizap");
      return { initial, declined, declinedTrace, afterDecline, registered, registeredTrace, afterRegister,
        next: E.trace, nextVisit: readVisit(), unchanged: before === E.relationship() };
    });
    assert.deepEqual(r.declinedTrace, ["ch1_choizap_first"]);
    assert.deepEqual(r.declined, { value: false, spent: 0, xp: 0 });
    assert.deepEqual(r.afterDecline, r.initial);
    assert.deepEqual(r.registeredTrace, ["ch1_choizap_first"]);
    assert.equal(r.afterRegister.member, true);
    assert.equal(r.afterRegister.money, r.initial.money, "入会は半年無料で、お金は引き落とさない（#5577）");
    assert.equal(r.afterRegister.stamina, r.initial.stamina - 8);
    assert.equal(r.afterRegister.visits, r.initial.visits + 1);
    assert.equal(r.afterRegister.seen, false);
    assert(r.registered.xp > 0);
    assert.deepEqual(r.next, ["choizap_minto"]); assert(r.unchanged);
    assert.equal(r.nextVisit.stamina, r.afterRegister.stamina - 8);
    assert.equal(r.nextVisit.visits, r.afterRegister.visits + 1);
    assert.equal(r.nextVisit.money, r.afterRegister.money);
  });

  // SPV02: 静かな回は、束（昼・夜・雨）ごとに一本ずつ順番に読む。昼・夜・雨を混ぜて通っても、一巡するまで同じ文に戻らない。
  await run("quiet-visits-read-every-piece-before-repeating", async page => {
    await setup(page);
    const r = await page.evaluate(async () => {
      const s = E.core.state, out = {};
      // 寄り道会話は読み終えた後にして、静かな回だけを見る
      for (const id of ["cafe_naru_break", "cafe_uezono_break", "cafe_master_quiz", "kannon_adam", "kannon_oldman",
        "kannon_adam_pakki", "choizap_naru", "choizap_oldman", "choizap_minto"]) s.flags[`_spot_seen_${id}`] = true;
      s.spotVisits = { cafe: 1, kannon: 1, choizap: 1 };
      const visit = async (id, { night = false, rain = false } = {}) => {
        Object.assign(s, { slot: night ? 1 : 0, stamina: 70, money: 30000 });
        if (rain) E.rain(); else E.sunny();
        E.clear(); await E.facility(id); return E.trace[0];
      };
      for (const id of ["cafe", "kannon", "choizap"]) {
        const spot = E.spots.spotById(id);
        const pools = { day: E.encounters.quietSpotPool(spot, 0), night: spot.nightPool ? E.encounters.quietSpotPool(spot, 1) : [],
          rain: E.weather.RAIN_SPOT_TEXTS[id] || [] };
        const seen = { day: [], night: [], rain: [] };
        for (let i = 0; i <= pools.day.length; i++) {
          seen.day.push(await visit(id));
          if (pools.night.length && i <= pools.night.length) seen.night.push(await visit(id, { night: true }));
          if (pools.rain.length && i <= pools.rain.length) seen.rain.push(await visit(id, { rain: true }));
        }
        out[id] = { pools, seen };
      }
      E.core.saveToSlot("suien_remake_slot1"); E.core.newGame(); E.core.loadFromSlot("suien_remake_slot1");
      const kannon = E.spots.spotById("kannon");
      E.sunny(); E.core.state.slot = 0; E.clear(); await E.facility("kannon");
      return { out, afterLoad: E.trace[0], second: E.encounters.quietSpotPool(kannon, 0)[1] };
    });
    for (const [id, { pools, seen }] of Object.entries(r.out)) for (const kind of ["day", "night", "rain"]) {
      if (!pools[kind].length) continue;
      assert.equal(new Set(pools[kind]).size, pools[kind].length, `${id} ${kind}`);
      assert.deepEqual(seen[kind].slice(0, pools[kind].length), pools[kind], `${id} ${kind}: 束の順に一本ずつ読む`);
      assert.equal(seen[kind].at(-1), pools[kind][0], `${id} ${kind}: 一巡してから先頭へ戻る`);
    }
    const count = (id, kind) => r.out[id].pools[kind].length;
    assert(count("cafe", "day") >= 7 && count("kannon", "day") >= 6 && count("choizap", "day") >= 6, "昼の静かな回は6本以上");
    assert(count("kannon", "night") >= 4 && count("choizap", "night") >= 4, "夜の静かな回は4本以上");
    assert(count("cafe", "rain") >= 2 && count("kannon", "rain") >= 2, "雨の回は2本以上");
    assert.equal(r.afterLoad, r.second, "読んだ本数は保存され、LOAD後は続きから読む");
  });

  // SPV03: 家で休む小品も順番に読む。雨の日は雨の回、体調を崩した日の「残りを全部休む」は今までの一本。
  await run("home-rest-reads-each-piece-in-turn", async page => {
    await setup(page);
    const r = await page.evaluate(async () => {
      const rest = async (options) => { E.clear(); await E.spots.restAtHome({ stamina: 10 }, options); return E.trace[0]; };
      const seen = [];
      for (let i = 0; i <= E.spots.REST_SCENES.length; i++) { E.sunny(); seen.push(await rest()); }
      E.rain(); const rain = await rest();
      E.sunny(); const next = await rest(), full = await rest({ fullDay: true }), afterFull = await rest();
      return { seen, rain, next, full, afterFull, pool: [...E.spots.REST_SCENES], rainPool: [...E.spots.REST_RAIN_SCENES] };
    });
    assert(r.pool.length >= 5 && new Set(r.pool).size === r.pool.length);
    assert.deepEqual(r.seen.slice(0, r.pool.length), r.pool, "休む小品を順に一本ずつ読む");
    assert.equal(r.seen.at(-1), r.pool[0], "一巡してから先頭へ戻る");
    assert.equal(r.rain, r.rainPool[0]); assert.equal(r.next, r.pool[1], "雨の回は晴れの日の順番を進めない");
    assert.equal(r.full, "remake_rest_day"); assert.equal(r.afterFull, r.pool[2], "全部休む日は順番を進めない");
  });

  const examples = [
    { spot: "cafe", char: "naru", source: "cafe_naru_break", follow: "cafe_naru_followup", positive: "_spot_choice_naru_cafe_share", reply: ["結局俺の方", "まだ食べてない"] },
    { spot: "kannon", char: "adam", source: "kannon_adam", follow: "kannon_adam_followup", positive: "_spot_choice_adam_pray", reply: ["お願いした甲斐", "代わりがきかない"] },
    { spot: "choizap", char: "minto", source: "choizap_minto", follow: "choizap_minto_followup", positive: "_spot_choice_minto_extra_minute", reply: ["今日は一回", "一緒に休んで"] },
  ];
  for (const ex of examples) for (const answer of [0, 1]) {
    await run(`${ex.spot}-answer-${answer}-saved-and-one-store-followup`, async page => {
      await setup(page);
      const r = await page.evaluate(async ({ ex, answer }) => {
        const s = E.core.state; s.spotVisits = { [ex.spot]: 1 };
        s.flags._minto_identity_revealed = s.flags._minto_name_known = true;
        // みんとのチェキ（PFC14〜17）は集め終えた状態にする。頼むとたまに無料の私服の一枚が出るため、
        // 二回の来店で代金が食い違わないよう、この検査の外の話（チェキの申し出）を出さない
        if (ex.char === "minto") {
          const { ALL_MINTO_CHEKIS } = await import("./js/core/minto-cheki-data.js");
          s.keepsakes = [...new Set([...(s.keepsakes || []), ...ALL_MINTO_CHEKIS.map(cheki => cheki.id)])];
        }
        E.vn.vnTest.choose = () => answer;
        const before = E.relationship(); await E.facility(ex.spot);
        const facilityUnchanged = before === E.relationship();
        E.core.saveToSlot("suien_remake_slot1"); E.core.newGame(); E.core.loadFromSlot("suien_remake_slot1");
        const source = JSON.stringify(E.core.state), chosen = !!E.core.state.flags[ex.positive];
        E.clear(); await E.stats.paidAction(() => E.spots.visitRival(E.spots.spotById(ex.char)));
        const withFollow = { trace: E.trace, lines: E.lines(), relationship: E.relationship(),
          money: E.core.state.money, stamina: E.core.state.stamina, stats: { ...E.core.state.stats },
          names: E.vn.backlog().filter(l => l.name === "みんと" || l.name === "栞").map(l => l.name) };
        E.core.save(); E.core.newGame(); E.core.load(); E.clear();
        await E.spots.visitChar(ex.char); const replayed = E.trace.includes(ex.follow);
        E.core.newGame(); Object.assign(E.core.state, JSON.parse(source));
        delete E.core.state.flags[`_spot_seen_${ex.source}`];
        E.clear(); await E.stats.paidAction(() => E.spots.visitRival(E.spots.spotById(ex.char)));
        const withoutFollow = { relationship: E.relationship(), money: E.core.state.money,
          stamina: E.core.state.stamina, stats: E.core.state.stats, trace: E.trace };
        return { facilityUnchanged, chosen, withFollow, withoutFollow, replayed };
      }, { ex, answer });
      assert(r.facilityUnchanged); assert.equal(r.chosen, answer === 0);
      assert.equal(r.withFollow.trace[0], ex.follow); assert(!r.withoutFollow.trace.includes(ex.follow));
      assert(r.withFollow.lines.some(t => t.includes(ex.reply[answer]))); assert(!r.replayed);
      for (const key of ["relationship", "money", "stamina", "stats"]) assert.deepEqual(r.withFollow[key], r.withoutFollow[key], key);
      if (ex.char === "minto") assert(r.withFollow.names.length && r.withFollow.names.every(name => name === "みんと"));
    });
  }

  for (const point of ["before-choice", "after-choice"]) {
    await run(`interrupted-${point}-keeps-only-real-progress`, async page => {
      await setup(page);
      await page.evaluate(() => {
        E.core.state.spotVisits = { cafe: 1 }; E.vn.vnTest.turbo = false;
        // U-08で既読のみSKIPが既定になり未読の場面では選択肢まで進まないため、
        // SKIPで選択肢まで送るこの検証では全行SKIPへ明示的に切り替える。
        E.core.config.skipSeenOnly = false;
        E.pending = E.facility("cafe");
      });
      await page.locator("#vn.active").waitFor();
      await page.locator('[data-test="vn-skip"]').click();
      await page.locator(".vn-choices.show").waitFor();
      await page.locator('[data-test="vn-skip"]').click();
      if (point === "after-choice") await page.locator('[data-test="choice-1"]').click();
      const interrupted = await page.evaluate(() => {
        E.core.save(); return { done: !!E.core.state.flags.spot_cafe_naru_done,
          seen: !!E.core.state.flags._spot_seen_cafe_naru_break,
          callback: E.encounters.spotFollowupDue("naru", E.core.state, E.data.DB.dialogues) };
      });
      assert.equal(interrupted.done, point === "after-choice");
      assert(!interrupted.seen); assert.equal(interrupted.callback, null);
      await page.reload({ waitUntil: "load" }); await page.locator("#boot").waitFor({ state: "detached" });
      await setup(page, { load: true });
      const resumed = await page.evaluate(async () => {
        E.vn.vnTest.choose = () => 0; const before = E.relationship(); await E.facility("cafe");
        return { unchanged: before === E.relationship(), lines: E.lines(),
          chosen: !!E.core.state.flags._spot_choice_naru_cafe_share,
          seen: !!E.core.state.flags._spot_seen_cafe_naru_break,
          choices: E.vn.backlog().filter(l => l.name === "▶").length };
      });
      assert(resumed.unchanged && resumed.seen);
      assert.equal(resumed.chosen, point === "before-choice");
      assert.equal(resumed.choices, point === "before-choice" ? 1 : 0);
      assert(resumed.lines.some(t => t.includes(point === "before-choice" ? "一口分は俺に" : "ケーキ頼んで感想")));
    });
  }

  await run("eden-delivery-menu-regulars-and-recipe-memory", async page => {
    await setup(page);
    const r = await page.evaluate(async () => {
      E.core.state.flags._delivery_adam = true; await E.vn.play("ch1_adam_first"); const first = E.lines();
      E.clear(); await E.vn.play("ch1_adam_second"); const second = E.lines();
      E.clear(); await E.vn.play("ch1_adam_group_soutoku");
      return { first, second, regulars: E.lines(), memories: E.core.state.relationshipMemories,
        recipe: E.core.state.flags._note_recipe_hint_apple_pie };
    });
    assert(r.first.some(t => t.includes("この袋、どこで")));
    assert(r.first.some(t => t.includes("在庫は、ダブルアップル")), "Adam tells the visitor which flavor is in stock");
    assert(r.first.some(t => t.includes("さっぱりしたい")));
    assert(r.first.some(t => t.includes("メニューを見ず")));
    assert(r.second.some(t => t.includes("今は十種類")) && r.second.some(t => t.includes("熱の入り方")));
    assert(r.second.some(t => t.includes("ミントなど、数種類")));
    assert(r.regulars.some(t => t.includes("変わり種")) && r.regulars.some(t => t.includes("そこは変わらない")));
    assert(r.recipe && r.memories.includes("adam_origin") && r.memories.includes("adam_blend"));
  });

  for (const [platform, options] of [["pc", {}], ["touch", touch]]) {
    await run(`${platform}-kannon-map-opens-only-the-board-without-rewards`, async page => {
      await setup(page);
      await page.evaluate(async () => {
        const s = E.core.state;
        (await import("./js/core/growth.js")).setGrowthPreview(true);
        s.spotVisits = { kannon: 1 }; // 旧版で通常訪問を終えた保存でも盤へは入れる
        s.visitedDay.kannon = s.day;
        s.flags._kannon_growth_intro_done = true;
        E.kannonState = () => {
          const g = s.growth;
          return { day: s.day, slot: s.slot, money: s.money, stamina: s.stamina, stats: { ...s.stats },
            xp: g?.xp || 0, earned: g?.earned || 0, fire: g?.hidane?.any || 0,
            relation: E.relationship(), reel: JSON.stringify(s.reel),
            visits: s.spotVisits.kannon, lastVisit: s.visitedDay.kannon,
            seen: !!s.flags._spot_seen_kannon_adam, picked: !!s.flags._spot_choice_adam_pray };
        };
        E.before = E.kannonState();
        E.calendar.runDaily({ nightEvents: {}, onQuit: () => {} }).catch(error => { E.error = error.stack; });
      });
      const press = selector => options.hasTouch ? page.locator(selector).tap() : page.locator(selector).click();
      const map = ".map:not(.done)";
      await press(`${map} [data-spot="kannon"]`);
      await press('[data-test="map-go"]');
      await page.locator('[data-test="kannon-reflect"]').waitFor();
      assert.deepEqual(await page.locator("#modal.show .modal-actions button").allTextContents(), ["盤を開く", "戻る"]);
      await assertFits(page, "#modal.show .modal-actions button");
      await press('[data-test="kannon-reflect"]');
      await page.locator('[data-test="growth-board"][data-mode="light"]').waitFor();
      await press('[data-test="board-close"]');
      await page.locator(map).waitFor();
      const result = await page.evaluate(() => ({ before: E.before, after: E.kannonState(), trace: E.trace, error: E.error }));
      assert.equal(result.error, undefined);
      assert.deepEqual(result.trace, [], "盤専用の入口から、以前の施設会話には入らない");
      assert.deepEqual(result.after, result.before);
      // 境内の小話もコマ・報酬なし。既存の会話と訪問記録は保つ。
      await page.evaluate(() => {
        delete E.core.state.visitedDay.kannon;
        E.vn.vnTest.choose = () => 0;
      });
      await press(`${map} [data-spot="kannon"]`);
      await press('[data-test="map-go"]');
      await press('[data-test="kannon-visit"]');
      await page.waitForFunction(() => E.core.state.spotVisits.kannon === 2 && document.querySelector(".map:not(.done)"));
      const courtyard = await page.evaluate(() => ({ ...E.kannonState(), trace: E.trace }));
      assert(courtyard.trace.includes("kannon_adam"));
      assert.deepEqual(courtyard, { ...result.before, visits: 2, seen: true, picked: true, trace: courtyard.trace });
      await press(`${map} [data-spot="kannon"]`);
      await press('[data-test="map-go"]');
      await page.locator('[data-test="kannon-reflect"]').waitFor();
      assert.equal(await page.locator('[data-test="kannon-visit"]').count(), 0, "小話は1日1回");
      await press('[data-test="kannon-back"]');
      await page.locator(map).waitFor();

    }, options);
  }

  // こはく・ジムの通常自由行動は引き続き、SKIPが選択で止まり、実際に選んだ返事と報酬を保存する。
  for (const [platform, options] of [["pc", {}], ["touch", touch]]) for (const ex of examples.filter(ex => ex.spot !== "kannon")) {
    await run(`${platform}-${ex.spot}-map-choice-and-normal-reward`, async page => {
      await setup(page);
      await page.evaluate(spot => {
        E.core.state.spotVisits = { [spot]: 1 };
        E.core.state.flags._minto_identity_revealed = E.core.state.flags._minto_name_known = true;
        E.before = { relationship: E.relationship(), money: E.core.state.money, stamina: E.core.state.stamina,
          stats: { ...E.core.state.stats }, xp: E.core.state.growth?.xp || 0 };
        E.vn.vnTest.turbo = false;
        E.core.config.skipSeenOnly = false; // 未読の台詞も SKIP で選択肢まで送る（既定は既読のみ・#4194）
        E.calendar.runDaily({ nightEvents: {}, onQuit: () => {} }).catch(error => { E.error = error.stack; });
      }, ex.spot);
      await page.locator(`.map:not(.done) [data-spot="${ex.spot}"]`).click();
      await page.locator('[data-test="map-go"]').click();
      await page.locator("#vn.active").waitFor();
      await page.locator('[data-test="vn-skip"]').click();
      await page.locator(".vn-choices.show").waitFor();
      await page.locator(".vn-choice").evaluateAll(async buttons => {
        await Promise.all(buttons.flatMap(button => button.getAnimations().map(animation => animation.finished.catch(() => {}))));
      });
      await assertFits(page, ".vn-choice");
      const selected = await page.evaluate(() => ({ trace: E.trace, text: E.lines(),
        name: document.querySelector(".vn-name").textContent }));
      assert.equal(selected.trace[0], ex.source);
      if (ex.char === "minto") { assert.equal(selected.name, "栞"); assert(selected.text.some(t => t.includes("栞さんだ"))); }
      await page.screenshot({ path: path.join(shots, `spot-${platform}-${ex.spot}-choices.png`) });
      // 実際のSKIPでは、選択肢を自動選択しない。
      assert.equal(await page.locator(".vn-choice").count(), 2);
      await page.locator(`[data-test="choice-${platform === "pc" ? 0 : 1}"]`).click();
      await page.waitForFunction(() => E.core.state.slot === 1 && document.querySelector(".map:not(.done)"));
      const r = await page.evaluate(({ ex }) => ({ error: E.error, unchanged: E.before.relationship === E.relationship(),
        cost: E.before.money - E.core.state.money, stamina: E.core.state.stamina - E.before.stamina,
        gain: E.core.state.stats[E.spots.spotById(ex.spot).stat] - E.before.stats[E.spots.spotById(ex.spot).stat],
        xp: (E.core.state.growth?.xp || 0) - E.before.xp,
        chosen: !!E.core.state.flags[ex.positive], seen: !!E.core.state.flags[`_spot_seen_${ex.source}`],
        visits: E.core.state.spotVisits[ex.spot], visitedToday: E.core.state.visitedDay[ex.spot] }), { ex });
      assert.equal(r.error, undefined); assert(r.unchanged && r.seen);
      assert.equal(r.cost, ex.spot === "cafe" ? 800 : 0);
      assert.equal(r.stamina, ex.spot === "choizap" ? -8 : 30);
      // #784: 旧しくみ（?growth=0）は喫茶こはく・ジムの主な能力に2P。心得の盤（通常プレイの既定・SBD97）は経験値
      if (await page.evaluate(async () => (await import("./js/core/growth-mode.js")).growthEnabled())) {
        assert.equal(r.gain, 0); assert(r.xp > 0, JSON.stringify(r));
      } else assert.equal(r.gain, 2);
      assert.equal(r.chosen, platform === "pc"); assert.equal(r.visits, 2); assert.equal(r.visitedToday, 8);
    }, options);
  }
}, { acknowledgeGrowth: false });
