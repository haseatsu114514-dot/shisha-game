// ライバルとの1対1のバトルの、地図の入口の試作（Issue #5161・daily/battle-trial.js）を、ブラウザ無しで確かめる。
// ?battle=1 の時だけ出ること・解禁の条件（店での約束と、DAY7のなるとの勝負の講評）・押せない日の理由・NEW の印。
// 実際の札のボタンは縦画面の地図（looks/vertical/map.js）。
// node remake/test/battle_trial.mjs
import assert from "node:assert/strict";

globalThis.document ||= { addEventListener() {}, querySelector() { return null; } };
globalThis.window ||= {};
const memory = () => {
  const store = new Map();
  return { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k) };
};
globalThis.localStorage ||= memory();

const M = await import("../js/daily/battle-trial.js");

// 入り切り（本体入りで通常は出す。URL で切って、この端末に覚える）
{
  assert.equal(M.battleTrialOn("?battle=0", null), false, "保存を使えなくても URL で切れる");
  const storage = memory();
  assert.equal(M.battleTrialOn("", storage), true, "何もしなければ出る");
  assert.equal(M.battleTrialOn("?battle=0", storage), false);
  assert.equal(M.battleTrialOn("?look=vertical", storage), false, "切ったら覚えている");
  assert.equal(M.battleTrialOn("?look=vertical&battle=1", storage), true);
  assert.equal(M.battleTrialOn("", storage), true, "入れ直したら覚えている");
}

const core = await import("../js/core/state.js");
const { chapterThreeScenes } = await import("../js/chapters/ch3-scenes.js");
const introduced = { _ch1_mid: { naruMatch: true, feedbackRead: true } };
const save = ({ chapter = 1, day = 8, flags = introduced, promised = ["naru"] } = {}) => ({
  chapter, day, flags: { ...flags, _battle_promises: Object.fromEntries(promised.map(id => [id, true])) },
});
const pin = (id, extra = {}) => ({ id, people: [{ name: { naru: "なる", adam: "アダム", minto: "みんと", ch2_ageha: "あげは" }[id] || "？？？", role: "owner" }], ...extra });
const entry = (s, p, storage = memory()) => M.battleEntry(s, p, { on: true, storage });

// 入口を切っていれば、どの店にも出ない
assert.equal(M.battleEntry(save(), pin("naru"), { on: false, storage: memory() }), null);

// 約束と講評はどちらが先でもよい。中間準備を延期した場合は日付だけでは開かない。
for (const day of [6, 7, 8, 12]) {
  assert.equal(entry(save({ day, flags: {} }), pin("naru")), null);
  assert.equal(entry(save({ day, flags: { _ch1_mid: { naruMatch: true, practiceDone: true } } }), pin("naru")), null);
  assert.equal(entry(save({ day, flags: {}, promised: ["adam"] }), pin("adam")), null);
}
assert(entry(save({ day: 7 }), pin("naru")).enabled);
assert(entry(save({ flags: { _ev_midcheck: true } }), pin("naru")).enabled, "旧版の中間準備を完了");
const noPromises = { ...save({ promised: [] }), visits: { naru: 8, adam: 1 }, affinity: { naru: 66, adam: 20 } };
assert.equal(entry(noPromises, pin("naru")), null, "本編の対戦だけでは店の約束にならない");
assert.equal(entry(noPromises, pin("adam")), null, "訪問数・♥だけでは解放しない");
assert.equal(entry(save({ chapter: 2, promised: ["ageha"] }), pin("ch2_rei")), null);
for (const id of ["ayatori", "steve", "volk", "sheikh", "master_hookah", "dr_charcoal"]) {
  const rival = pin("encounter", { people: [{ role: "guest", id, name: id }] });
  const s = save({ chapter: 5 });
  assert.equal(entry(s, rival), null);
  s.met = { [id]: true };
  assert.equal(entry(s, rival).charId, id);
  assert.equal(entry(s, rival).enabled, true);
  assert.equal(entry(s, { ...rival, people: [] }), null);
}
// 太陽は FESTA・中庭とも話し相手。過去に対戦した保存でも VS を出さない。
for (const [chapter, spot] of [[4, "ch4_dubai_festa"], [5, "ch5_dubai_taiyo"]]) {
  const s = save({ chapter, promised: ["da_silva"] });
  const taiyo = { role: "guest", id: "da_silva", name: "太陽" };
  s.met = { da_silva: true, sheikh: true };
  s.flags._battle_chapter_wins = { da_silva: 4 };
  assert.equal(entry(s, pin(spot, { people: [taiyo] })), null);
  assert.equal(M.battleUnlocked(s, "da_silva"), false);
  assert.equal(M.battleBeatenThisCycle(s, "da_silva"), false);
  assert.equal(entry(s, pin(spot, { people: [taiyo, { id: "sheikh" }] })).charId, "sheikh");
}
const adam = entry(save({ promised: ["adam"] }), pin("adam"));
assert.deepEqual({ charId: adam.charId, name: adam.name, enabled: adam.enabled, fresh: adam.fresh }, { charId: "adam", name: "アダム", enabled: true, fresh: true });
assert.equal(entry(save({ chapter: 2, day: 16, flags: {}, promised: ["ageha"] }), pin("ch2_ageha"))?.charId, "ageha");

// 延期の無かった古い進行だけ、DAY8以降を救済。中間準備や約束の既読は作らない。
for (const schema of [11, 12, core.SCHEMA]) {
  const old = { ...core.newState(), schema, day: 8, chapter: 1, flags: {} };
  localStorage.setItem(core.SAVE_KEY, JSON.stringify(old));
  const loaded = core.load();
  assert.equal(M.battleIntroduced(loaded), schema === 11);
  assert.equal(loaded.flags._ev_midcheck, undefined);
  assert.equal(entry(loaded, pin("naru")), null);
  core.save();
  assert.equal(M.battleIntroduced(core.load()), schema === 11);
}

// DAY7（#5938）: スミさんに背中を押されたら、約束が無くてもKEMURIYAだけに出る。講評の後は、負けていればそのまま挑み直せる。
{
  const duel = (mid, flags = {}) => save({ day: 7, promised: [], flags: { _ch1_mid: { naruMatch: true, duel: true, ...mid }, ...flags } });
  assert.equal(entry(duel({}), pin("naru")), null, "背中を押される前");
  const open = duel({ sendoffRead: true });
  assert.equal(entry(open, pin("naru")).enabled, true);
  assert.equal(entry(open, pin("naru")).charId, "naru");
  assert.doesNotMatch(entry(open, pin("naru")).invitation, /ノート/);
  open.flags._battle_promises.adam = true;
  assert.equal(entry(open, pin("adam")), null, "ほかの店は、最初の勝負の後");
  assert.equal(entry(duel({ sendoffRead: true, practiceDone: true }), pin("naru")), null, "講評の前に二戦目を始めない");
  const lost = duel({ sendoffRead: true, practiceDone: true, feedbackRead: true });
  assert.equal(entry(lost, pin("naru")).enabled, true, "負けた後は約束を待たない");
  lost.flags._battle_promises.adam = true;
  assert.equal(entry(lost, pin("adam")).enabled, true);
  const won = duel({ sendoffRead: true, practiceDone: true, feedbackRead: true }, { _battle_wins: { naru: true } });
  assert.equal(entry(won, pin("naru")).reason, "勝利済み");
  // 料金は要らない。所持金だけが足りない日は挑め、休みや訪問済みの日は挑めない。
  assert.equal(entry(open, pin("naru", { off: true, duelOff: false, status: "お金が足りない" })).enabled, true);
  assert.equal(entry(open, pin("naru", { off: true, duelOff: true, status: "今日はもう行った" })).enabled, false);
}
// 旧版のDAY7で勝っていた保存は、読み込んだ時に1対1の勝利として残る。経験値は足さない。
for (const [result, chapter] of [["win", 1], ["win", 5], ["lose", 1], ["draw", 1]]) {
  const old = core.newState();
  Object.assign(old, { chapter, day: 8, flags: { _ev_midcheck: true,
    _ch1_mid: { naruMatch: true, inviteRead: true, practiceDone: true, feedbackRead: true, match: { result } } } });
  const exp = JSON.stringify(old.growth);
  localStorage.setItem(core.SAVE_KEY, JSON.stringify(old));
  const loaded = core.load();
  assert.equal(M.battleBeatenThisCycle(loaded, "naru"), result === "win");
  assert.deepEqual(loaded.flags._battle_chapter_wins, result === "win" ? { naru: 1 } : undefined);
  assert.equal(JSON.stringify(loaded.growth), exp);
}

assert.equal(entry(save(), pin("naru", { people: [{ role: "guest", name: "みんと" }] })).name, "", "居合わせた人を対戦相手として表示しない");
assert.equal(M.BATTLE_SHOPS.ch2_rei, "kuraudo", "クラウドの店のピンは ch2_rei");

// ライバルの店でなければ出ない・まだ地図で開いていない店にも出ない
assert.equal(entry(save(), { id: "tonari", people: [] }), null);
assert.equal(entry(save(), pin("naru", { locked: true })), null);

// 押せない日は、理由を一言
const closed = entry(save({ day: 10 }), pin("naru", { closed: true, status: "本日定休日", people: [] }));
assert.deepEqual({ enabled: closed.enabled, reason: closed.reason, name: closed.name }, { enabled: false, reason: "本日定休日", name: "" });
const distant = entry(save({ chapter: 2, day: 20, flags: { _ch2_taste_distant: true } }), pin("naru"));
assert.deepEqual({ enabled: distant.enabled, reason: distant.reason }, { enabled: false, reason: "今の舌じゃ 勝負にならない" }, "味覚不調の間は挑めない");

for (const routeVersion of [1, 3]) {
  const s = save({ chapter: 3, flags: { _ch2_taste_distant: true, _ch3_intro: { routeVersion } } });
  s.flags._ch3_intro.stage = chapterThreeScenes(s).findIndex(scene => scene.id === "ch3_taste_return");
  assert.equal(entry(s, pin("naru")).enabled, false);
  s.flags._ch3_intro.stage++;
  assert.equal(entry(s, pin("naru")).enabled, true);
  s.chapter = 4;
  const shut = entry(s, pin("naru", { off: true, status: "本日臨時休業" }));
  assert.equal(shut.enabled, false);
  assert.equal(shut.reason, "本日臨時休業");
}

// 勝利の印と勝った章のどちらだけが残っていても、同じ周回では再戦できない。
{
  const { battleWon } = await import("../js/core/growth-board.js");
  for (const wins of [{ _battle_chapter_wins: { naru: 1 } }, { _battle_wins: { naru: true } }]) {
    for (const chapter of [1, 2, 3, 4, 5]) {
      const beaten = save({ chapter, flags: { ...introduced, ...wins } });
      const locked = entry(beaten, pin("naru"));
      assert.deepEqual({ enabled: locked.enabled, reason: locked.reason }, { enabled: false, reason: "勝利済み" });
      assert.equal(M.battleBeatenThisCycle(beaten, "naru"), true);
      assert.equal(battleWon("naru", beaten), true, "再戦できない相手の盤の錠も開いている");
    }
  }
  for (const bad of [false, true, 0, -1, 2.5, 6, "1"]) {
    assert.equal(M.battleBeatenThisCycle(save({ flags: { _battle_chapter_wins: { naru: bad } } }), "naru"), false);
  }
  const ch5 = save({ chapter: 5, flags: { ...introduced, _battle_chapter_wins: { naru: 5 } } });
  assert.equal(M.battleBeatenThisCycle(ch5, "naru"), true, "第5章で初めて勝った相手も同じ");
  assert.equal(entry(ch5, pin("naru")).enabled, false);
  assert.equal(entry(save({ flags: { ...introduced, _battle_chapter_wins: { adam: 1 } }, promised: ["naru", "adam"] }), pin("naru")).enabled, true, "ほかの相手の勝利は響かない");
}

// 居合わせた人に勝っていても、同じ場所の別の相手には申し込める。
{
  const s = save({ chapter: 5, flags: { _battle_wins: { steve: true } } });
  s.met = { steve: true, volk: true };
  const steve = { role: "guest", id: "steve" }, volk = { role: "guest", id: "volk" };
  assert.equal(entry(s, pin("encounter", { people: [steve] })).enabled, false);
  assert.equal(entry(s, pin("encounter", { people: [steve, volk] })).charId, "volk");
  assert.equal(entry(s, pin("naru", { people: [steve, ...pin("naru").people] })).charId, "naru");
}

// 保存・再開でも勝利は残り、面識や約束を結び直す次の周回でのみリセット。
{
  const { buildCarryPackage } = await import("../js/core/carry.js");
  const { startNextCycle } = await import("../js/core/cycle-start.js");
  const previous = core.newGame();
  previous.chapter = 5;
  Object.assign(previous.flags, { _battle_wins: { naru: true }, _battle_chapter_wins: { naru: 1 }, _battle_promises: { naru: true } });
  core.save();
  const loaded = core.load();
  assert.equal(entry(loaded, pin("naru")).enabled, false);
  const next = startNextCycle(buildCarryPackage(loaded));
  assert.equal(next.flags._battle_wins, undefined);
  assert.equal(next.flags._battle_chapter_wins, undefined);
  assert.equal(entry(next, pin("naru")), null);
  Object.assign(next.flags, introduced, { _battle_promises: { naru: true } });
  assert.equal(entry(next, pin("naru")).enabled, true);
}

// NEW の印は、一度押したら消える（保存は変えない）
{
  const storage = memory();
  const s = save();
  const before = JSON.stringify(s);
  assert.equal(entry(s, pin("naru"), storage).fresh, true);
  M.markBattleSeen("naru", storage);
  M.markBattleSeen("naru", storage);
  assert.equal(entry(s, pin("naru"), storage).fresh, false);
  assert.equal(entry(save({ promised: ["minto"] }), pin("minto"), storage).fresh, true, "ほかの店の NEW は残る");
  assert.equal(JSON.stringify(s), before, "保存は読むだけ");
}

// 水煙VSの一台勝負は本編の保存と独立。敗戦、再開、全順路、博士戦と周回の境目を通す。
{
  const { FLAVORS, LEAF_TASTES, RIVALS, FINAL, TRUE_FINAL, PROGRESS_KEY, freshProgress, nextRound, loadProgress, saveProgress, completeMatch,
    isFirstMatch, STORY_STATS, DUEL_STATS, nextOpponent, canSelectFighter, judge, lossCount, steamStage, shortFlavor, favoriteTaste } = await import("../js/versus/rules.js");
  const { GENRES } = await import("../js/core/flavor-genres.js");
  const { scenes, coach } = await import("../js/versus/script.js");
  const hints = { naru: "緑の葉っぱ", ageha: "白いやつ", adam: "南の島", minto: "赤いのを 二つ", dr_charcoal: "四人", dark_mecha: "花ト果実" };
  for (const { id } of [...RIVALS, FINAL, TRUE_FINAL]) {
    const { brief, intro, win } = scenes[id];
    const lines = brief.map(index => intro[index]);
    assert.equal(brief[0], 0, "登場時に用意した立ち絵で始める");
    assert(brief.length <= 8 && brief.every((n, i) => !i || n > brief[i - 1]));
    assert(lines.every(line => line?.[1]), "ゲスト差し込み前の台本から抜き出す");
    assert.equal(win[0][0], id, "勝利の一枚にはその店主の台詞を重ねる");
    if (id === FINAL.id) {
      for (const rival of RIVALS) assert(lines.some(([speaker]) => speaker === rival.id));
    } else assert(lines.some(([, line]) => line.includes(hints[id])), "常連のヒントを残す");
  }
  assert(scenes.dark_mecha.brief.some(i => scenes.dark_mecha.intro[i][1].includes("角つけた")));
  assert.match(coach.hello[coach.brief.at(-1)][1], /水入れ/);
  const before = localStorage.getItem(core.SAVE_KEY);
  const cup = (score, mix, feel = "普通") => ({ score, mix, feel });
  const winners = votes => votes.ballots.map(b => b.winner);
  const plain = { lemon: 12 };
  const all = { vanilla: 3, mint: 3, white_gummy_bear: 3, double_apple: 3 };
  const empty = freshProgress();
  assert.deepEqual(loadProgress(), empty);
  assert(isFirstMatch(empty));
  assert(!("xp" in empty));
  // 「普通」で全24順路と再戦を検証し、難易度ごとの得票境界も確かめる。
  const start = { ...empty, difficulty: "normal" };
  assert.deepEqual(completeMatch(start, FINAL, true, all), start);
  const lost = completeMatch(start, RIVALS[0], false, plain);
  assert.equal(lost.coins, 0);
  assert.equal(lost.losses, 1);
  assert(!isFirstMatch(lost));
  assert.deepEqual(lost.flavors, start.flavors);
  // ONE PANは初勝利から。追加前のセーブでも撃破順から補い、その後の配合と累計も復元する。
  const opMix = { midsummer: 6, blue_guava: 4, final_free: 2 };
  const oneWin = completeMatch(lost, RIVALS[0], true, plain);
  for (const id of Object.keys(opMix)) {
    assert(!lost.flavors.includes(id));
    assert(oneWin.flavors.includes(id));
  }
  saveProgress({ ...oneWin, flavors: [...start.flavors, RIVALS[0].reward] });
  assert.deepEqual(loadProgress(), oneWin);
  const secondWin = completeMatch(loadProgress(), RIVALS[1], true, opMix);
  saveProgress(secondWin);
  assert.deepEqual(loadProgress(), secondWin);
  assert.deepEqual(secondWin.gramsUsed, { lemon: 24, ...opMix });
  assert.equal(new Set(secondWin.flavors).size, secondWin.flavors.length);
  assert.deepEqual(STORY_STATS, { sense: 30, guts: 40, technique: 30, insight: 30 });
  assert.deepEqual(DUEL_STATS, { sense: 60, guts: 60, technique: 60, insight: 60 });
  assert.equal(oneWin.coins, 1);
  assert.equal(secondWin.coins, 2);
  assert.equal(completeMatch(secondWin, RIVALS[1], true, opMix), secondWin);
  assert(!("xp" in secondWin));

  // 旧セーブから敗戦だけを復元。読み込みで書き換えず、次の保存で新形式に移す。
  for (const [defeated, xp, losses] of [[[], 60, 1], [["naru"], 220, 2], [["naru"], 0, 0]]) {
    const old = { defeated, xp, coins: 17, unlocks: ["sumi"], rosterV: 2 };
    saveProgress(old);
    const loaded = loadProgress();
    assert.equal(localStorage.getItem(PROGRESS_KEY), JSON.stringify(old));
    assert.equal(loaded.losses, losses);
    assert(!isFirstMatch(loaded));
    assert.equal(loaded.elapsedMs, null);
    assert.equal(loaded.coins, 17);
    assert.deepEqual(loaded.unlocks, ["sumi"]);
    saveProgress(loaded);
    assert(!("xp" in JSON.parse(localStorage.getItem(PROGRESS_KEY))));
    assert.deepEqual(loadProgress(), loaded);
  }
  const { retryTip } = await import("../js/versus/craft.js");
  assert.match(retryTip({ holes: { score: 55 }, pull: { score: 0 } }), /提供/);
  assert.match(retryTip({ holes: { score: 0, skipped: true }, heat: { score: 55 } }), /炭/);
  assert.equal(retryTip({ steam: { score: 65 }, pull: { score: 90 } }), undefined);
  // 予想どおりなら取れた吸い感の点を落としたときだけ、穴数ではなく押し加減を案内する。
  const { storyHint } = await import("../js/versus/feedback.js");
  function drawHint(shop, score, mix, feel, resistance, forecast) {
    const craft = { ...cup(score, mix, feel), resistance, forecast };
    const votes = judge(shop, start, craft);
    assert(votes.playerVotes < votes.rivalVotes);
    return storyHint(votes, craft, shop, start);
  }
  const wide = drawHint(RIVALS[0], 71, { chocolate: 12 }, "軽い", -1, 1);
  assert.match(wide.cause, /予想重い→軽い/);
  assert.match(wide.action, /すぐ離そう/);
  const shallow = drawHint(RIVALS[3], 71, { lemon: 12 }, "重い", 1, -1);
  assert.match(shallow.cause, /予想軽い→重い/);
  assert.match(shallow.action, /「今離す」まで押そう/);
  for (const forecast of [-1.25, -1, undefined]) {
    const hint = drawHint(RIVALS[0], 71, { chocolate: 12 }, "軽い", -1, forecast);
    assert.match(hint.action, /穴を減らして重く/);
    assert.doesNotMatch(hint.cause, /予想/);
  }
  const { rivalCraftScore } = await import("../js/craft/score.js");
  const served = { holes: { score: 70 }, heat: { score: 50 }, careHistory: [] };
  assert.equal(rivalCraftScore(served, { craftQuality: 90 }), 70);
  // 調整のない決勝でも、ぬるいままの提供と適温での提供で票が分かれる。出来がよくても、好みを見ずには勝てない。
  const end = { holes: { score: 90 }, heat: { score: 100 }, steam: { score: 100 } };
  const finish = pull => rivalCraftScore(end, { craftQuality: 80 }, [end.steam, { score: pull }]);
  const finals = { difficulty: "normal", defeated: RIVALS.map(r => r.id) };
  assert.equal(judge(FINAL, finals, cup(finish(0), plain)).rivalVotes, 5);
  // レモンだけで94点なら刺激派の二人に届くが、勝利には足りない。
  assert.deepEqual(winners(judge(FINAL, finals, cup(finish(100), plain))), [FINAL.id, null, "hajime", "hajime", FINAL.id]);

  // 完成品質は平均だけに含む。吸い出しでSSSを狙えても四工程に90未満があるとSS止まり。
  function ranked(pull, mix, steam = 100) {
    const steps = { holes: 100, heat: 100, steam, pull, quality: 80 };
    const raw = rivalCraftScore({ holes: { score: 100 }, heat: { score: 100 } }, { craftQuality: 80 },
      [{ score: steam }, { score: pull }]);
    return judge(FINAL, finals, { ...cup(raw, mix), steps });
  }
  assert.equal(ranked(95, all).grade, "SS");
  assert.equal(ranked(96, plain).grade, "SSS");
  assert.equal(ranked(96, all).grade, "SSS");
  assert.equal(ranked(100, plain, 86).score, 92.84);
  for (const key of ["holes", "heat", "steam", "pull"]) {
    const steps = { holes: 100, heat: 100, steam: 100, pull: 100, [key]: 89 };
    const blocked = judge(FINAL, finals, { ...cup(97.8, all), steps });
    assert.equal(blocked.grade, "SS");
    assert.match(blocked.sssHint, /90点/);
    steps[key] = 90;
    assert.equal(judge(FINAL, finals, { ...cup(98, plain), steps }).grade, "SSS");
  }
  assert.equal(judge(FINAL, finals, cup(100, all)).grade, "SS");

  // 再戦でも三票の境界と全票の境界は動かない。
  const undefeated = RIVALS.reduce((p, rival) => completeMatch(p, rival, true, plain), start);
  let finalRun = undefeated;
  for (let losses = 0; losses <= 6; losses++) {
    if (losses) finalRun = completeMatch(finalRun, FINAL, false, all);
    saveProgress(finalRun);
    const resumed = loadProgress();
    assert.equal(lossCount(resumed), losses);
    assert.equal(judge(FINAL, resumed, cup(83, all)).rivalVotes, 5);
    assert.deepEqual(winners(judge(FINAL, resumed, cup(84, all))), [null, null, null, FINAL.id, FINAL.id]);
    assert.deepEqual(winners(judge(FINAL, resumed, cup(84.5, all))), ["hajime", "hajime", "hajime", FINAL.id, FINAL.id]);
    assert.deepEqual(winners(judge(FINAL, resumed, { ...cup(84.5, all), resistance: 0 })), [null, null, null, FINAL.id, FINAL.id]);
    assert.equal(judge(FINAL, resumed, { ...cup(85, all), resistance: 0 }).playerVotes, 3);
    assert.equal(judge(FINAL, resumed, { ...cup(93.5, all), resistance: 0 }).playerVotes, 5);
  }
  assert.equal(judge(FINAL, finalRun, cup(80, plain)).rivalVotes, 5);
  assert.equal(judge(FINAL, finalRun, cup(80, all, "重い")).rivalVotes, 5);
  assert.equal(judge(FINAL, finalRun, { ...cup(100, all), failed: "cold" }).rivalVotes, 5);

  // 通常の店でも、敗戦数は引き継ぐが同じ一台への評価は変わらない。
  const firstWin = completeMatch(start, RIVALS[0], true, plain);
  let retried = oneWin;
  for (let losses = 1; losses <= 6; losses++) {
    if (losses > 1) retried = completeMatch(retried, RIVALS[1], false, plain);
    saveProgress(retried);
    const resumed = loadProgress();
    assert.equal(lossCount(resumed), losses);
    assert.deepEqual(judge(RIVALS[1], resumed, cup(65, plain)), judge(RIVALS[1], firstWin, cup(65, plain)));
  }
  assert.equal(lossCount(freshProgress(1)), 0);

  // 初戦の途中で閉じたら挑戦先を選び直せる。勝敗・報酬・使用量にはまだ算入しない。
  const interrupted = { ...start, challenger: "minto", elapsedMs: 12345 };
  saveProgress(interrupted);
  const resumedFirst = loadProgress();
  assert.deepEqual(resumedFirst, interrupted);
  const minto = RIVALS.find(r => r.id === "minto");
  assert.equal(nextOpponent(resumedFirst), minto);
  for (const won of [true, false]) {
    const done = completeMatch(resumedFirst, minto, won, plain);
    assert(!("challenger" in done));
    saveProgress(done);
    assert.deepEqual(loadProgress(), done);
  }
  assert(!("challenger" in freshProgress(1)));
  for (const challenger of [RIVALS[0].id, FINAL.id, "unknown", ["minto"]]) {
    const invalid = { ...firstWin, challenger };
    saveProgress(invalid);
    assert.deepEqual(loadProgress(), firstWin, "撃破済み・未解放・不正な挑戦先を捨てる");
    assert.equal(nextOpponent(invalid), RIVALS[1]);
  }
  const finalAttempt = { ...undefeated, challenger: FINAL.id };
  saveProgress(finalAttempt);
  assert.deepEqual(loadProgress(), finalAttempt);
  assert.equal(nextOpponent(loadProgress()), FINAL);
  const allDone = completeMatch(finalAttempt, FINAL, true, all);
  saveProgress({ ...allDone, challenger: FINAL.id });
  assert.deepEqual(loadProgress(), allDone);
  assert.equal(nextOpponent(loadProgress()), TRUE_FINAL);
  const storyClear = completeMatch(allDone, TRUE_FINAL, true, all);
  assert.deepEqual([undefeated.coins, allDone.coins, storyClear.coins], [4, 5, 7]);
  assert.equal(completeMatch(storyClear, TRUE_FINAL, true, all), storyClear);
  assert.equal(completeMatch(undefeated, TRUE_FINAL, true, all), undefeated);
  const newRound = nextRound(storyClear);
  assert(isFirstMatch(newRound));
  assert.equal(newRound.coins, 7);
  assert.equal(completeMatch(newRound, RIVALS[0], true, plain).coins, 8);
  saveProgress(storyClear);
  assert.equal(nextOpponent(loadProgress()), null);

  // 博士はストーリークリア後にくじへ入る。初期選手ははじめと四店の店主で、クラウドもくじ解放。
  const { playableProfile } = await import("../js/versus/duel-menu.js");
  const doctor = { name: "テスト", character: FINAL.id };
  for (const p of [start, finalAttempt, allDone, storyClear, loadProgress(), freshProgress(storyClear.clears)]) {
    const canSelect = id => canSelectFighter(p, id);
    assert.equal(canSelect(FINAL.id), Boolean(p.unlocks?.includes(FINAL.id)));
    assert.equal(canSelect("kuraudo"), Boolean(p.unlocks?.includes("kuraudo")));
    if (!p.unlocks?.includes(FINAL.id)) assert.deepEqual(playableProfile(canSelect, doctor), { ...doctor, character: "hajime" });
    for (const id of ["hajime", ...RIVALS.map(r => r.id)]) assert(canSelect(id));
  }
  assert.equal(canSelectFighter({ ...storyClear, unlocks: [FINAL.id] }, FINAL.id), true);
  // クラウドが初期選手だった旧セーブ（rosterVなし）は解放済みとして引き継ぎ、新規セーブでは開かない。
  // 選手と一緒に店も開いていた頃のセーブ（stagesなし）は、使えていた店だけを持ったまま引き継ぐ。
  const { rosterV, stages, ...legacySave } = start;
  saveProgress({ ...legacySave, unlocks: ["sumi", "samechan"] });
  assert.equal(canSelectFighter(loadProgress(), "kuraudo"), true);
  assert.deepEqual(loadProgress().stages, ["samechan", "kuraudo"]);
  saveProgress({ ...start, unlocks: ["samechan"], stages: ["rio", "rio", "sumi", "naru"] });
  assert.deepEqual(loadProgress().stages, ["rio"]);
  saveProgress(start);
  assert.equal(canSelectFighter(loadProgress(), "kuraudo"), false);
  saveProgress({ ...start, defeated: [FINAL.id], clears: "1" });
  assert.equal(canSelectFighter(loadProgress(), FINAL.id), false);
  saveProgress({ ...allDone, clears: undefined });
  assert.deepEqual(loadProgress(), allDone);
  // ダークメカ登場前の記念カードは維持し、今の2周目では博士戦後の再読込で最終戦に戻れる。
  saveProgress({ xp: 620, defeated: allDone.defeated, clears: 1, coins: 14 });
  assert.equal(loadProgress().losses, 2, "補ったダークメカを旧記録の勝数に含めない");
  assert.equal(loadProgress().coins, 14, "旧クリアに報酬を二重加算しない");
  assert.equal(nextOpponent(loadProgress()), null);
  const beforeMecha = { ...allDone, clears: 1, difficulty: "hard", challenger: TRUE_FINAL.id };
  saveProgress(beforeMecha);
  assert.deepEqual(loadProgress(), beforeMecha);
  assert.equal(nextOpponent(loadProgress()), TRUE_FINAL);

  // 博士に全員が票を入れる最低点の一台を試作一号（ダークメカ）にも出すと負ける。花と果実の初期の葉で攻略可能。
  const floral = { rose: 3, lavender: 3, peach: 3, blueberry: 3 };
  const finishedCup = { ...cup(92.4, all), resistance: 0 };
  const floralCup = { ...cup(92.4, floral, "重い"), resistance: 1 };
  // 同じ出来と配合でも、訪問先ごとに難易度が票に反映される。
  const courses = ["easy", "normal", "hard"];
  const votesByCourse = (rival, progress, craft) => courses.map(difficulty => {
    const { playerVotes, rivalVotes } = judge(rival, { ...progress, difficulty }, craft);
    return [playerVotes, rivalVotes];
  });
  const sweetCup = score => ({ ...cup(score, { chocolate: 6, cola: 6 }, "重い"), resistance: 1 });
  assert.deepEqual(votesByCourse(RIVALS[0], empty, sweetCup(65)), [[2, 1], [0, 3], [0, 1]]);
  assert.deepEqual(votesByCourse(RIVALS[0], empty, sweetCup(84)), [[3, 0], [2, 1], [2, 1]]);
  assert.deepEqual(votesByCourse(FINAL, undefeated, { ...finishedCup, score: 89 }), [[5, 0], [3, 2], [0, 2]]);
  assert.deepEqual(votesByCourse(TRUE_FINAL, allDone, { ...floralCup, score: 89 }), [[5, 0], [3, 2], [0, 3]]);
  assert.deepEqual(votesByCourse(FINAL, undefeated, finishedCup), [[5, 0], [4, 0], [4, 1]]);
  assert.deepEqual(votesByCourse(TRUE_FINAL, allDone, finishedCup), [[5, 0], [1, 4], [0, 5]]);
  assert.deepEqual(votesByCourse(TRUE_FINAL, allDone, floralCup), [[5, 0], [3, 1], [3, 1]]);
  const bossLines = [["easy", 80.5, 80], ["normal", 93.5, 94], ["hard", 94.5, 95]];
  for (const [difficulty, score] of bossLines) {
    const doctor = { ...undefeated, difficulty };
    const mecha = completeMatch(doctor, FINAL, true, all);
    const doctorCup = { ...finishedCup, score };
    assert.equal(judge(FINAL, doctor, { ...doctorCup, score: score - .01 }).playerVotes, 4);
    assert.equal(judge(FINAL, doctor, doctorCup).playerVotes, 5);
    const repeated = judge(TRUE_FINAL, mecha, doctorCup);
    assert(repeated.playerVotes < repeated.rivalVotes);
    assert.equal(judge(TRUE_FINAL, mecha, { ...floralCup, score: 95 }).playerVotes, 5);
    const retry = completeMatch(mecha, TRUE_FINAL, false, all);
    assert.equal(retry.coins, 5);
    assert.deepEqual(judge(TRUE_FINAL, retry, floralCup), judge(TRUE_FINAL, mecha, floralCup));
    const clearAfterLoss = completeMatch(retry, TRUE_FINAL, true, floral);
    assert.equal(clearAfterLoss.coins, 7);
    assert.equal(clearAfterLoss.losses, 1);
    assert.equal(nextRound(clearAfterLoss).losses, 0);
  }
  // 旧仕様の審査補正が渡されても、出来・ランク・票のすべてを変えない。
  const close = judge(FINAL, finalRun, cup(85, plain));
  assert.deepEqual([close.score, close.grade, winners(close)[2]], [85, "A", null]);
  assert.deepEqual(judge(FINAL, finalRun, { ...cup(85, plain), relief: 4 }), close);
  // 蒸らしの雑念は、撃破した人数で一段ずつ激しくなる。
  assert.deepEqual([0, 1, 2, 3, 4].map(n => steamStage({ defeated: finals.defeated.slice(0, n) })),
    ["practice", "local", "prefectural", "national", "world"]);

  // 票に使う葉の味は、配合の棚に出る印（looks/vertical/craft/mix.js）と同じ。
  const { FLAVORS: SHELF } = await import("../js/daily/tonari-floor-data.js");
  assert.deepEqual(Object.keys(LEAF_TASTES), Object.keys(FLAVORS));
  for (const id in LEAF_TASTES) {
    const { family, also } = SHELF[id];
    assert.deepEqual(LEAF_TASTES[id], [...new Set([family, ...also])], id);
  }
  assert.deepEqual(LEAF_TASTES.double_apple, ["fresh", "fruit"]);
  assert.deepEqual(LEAF_TASTES.cola, ["sweet", "fresh"]);
  assert.deepEqual(LEAF_TASTES.midsummer, ["fresh", "sweet"]);

  // 店ごとに、二人（A・C）は同じ味が好きで、一人（B）は別の味を待つ。勝てる味は四店で全部違う。
  assert.equal(new Set(RIVALS.map(rival => favoriteTaste(rival.judges[0]))).size, RIVALS.length);
  // 左上から順に回ると、もらった味が次の店の B の好物に当たる。
  assert.deepEqual(RIVALS.map(rival => rival.judges[1].flavor), RIVALS.map((_, i) => RIVALS.at(i - 1).reward));
  // その配合と吸い感で、三人それぞれの票が何点から入るか。
  const needs = (rival, progress, mix, feel) => rival.judges.map((_, i) => {
    for (let score = 0; score <= 150; score += .5) {
      if (winners(judge(rival, progress, cup(score, mix, feel)))[i] === "hajime") return score;
    }
  });
  const pure = { fruit: "peach", sweet: "chocolate", fresh: "mint", deep: "rose" };
  const names = [...Object.keys(FLAVORS).flatMap(id => [FLAVORS[id], shortFlavor(id)]), "パイナップル", "アップル",
    ...Object.values(GENRES).map(genre => genre.label)];

  // 普通の常連A・Cの基準点。各店を初戦から四戦目に訪れる順。
  const normalLines = {
    naru: [76, 80, 83.5, 80.5], ageha: [78.5, 83.5, 85.5, 88.5],
    adam: [78.5, 81, 85.5, 82], minto: [76, 81.75, 87, 87.5],
  };
  for (const rival of RIVALS) {
    const firstLine = normalLines[rival.id][0];
    const [a, b, c] = rival.judges, comments = rival.judges.map(guest => guest.comment);
    // 各難易度の初戦。好物加点を除いて味と吸い感をそろえるとBだけ違う境界になる。
    assert.deepEqual(rival.judges.map(guest => guest.code), ["常連A", "常連B", "常連C"]);
    const plainly = { ...rival, judges: rival.judges.map(guest => ({ ...guest, flavor: null })) };
    for (const [difficulty, ac, middle] of [["easy", 58, 78], ["normal", firstLine - 4, 82], ["hard", 67, 83]]) {
      const progress = { ...start, difficulty };
      assert.deepEqual(rival.judges.map((guest, i) =>
        needs(plainly, progress, { [pure[favoriteTaste(guest)]]: 12 }, guest.feel)[i]), [ac, middle, ac]);
    }
    assert.equal(favoriteTaste(c), favoriteTaste(a));
    assert.notEqual(favoriteTaste(b), favoriteTaste(a));
    // ひとことは匂わせるだけで、葉の名前も四つの味の呼び名も言わない。好物が苦手な味にあたる人はいない。
    assert.equal(new Set(comments).size, rival.judges.length);
    assert(comments.every(line => line && names.every(name => !line.includes(name))));
    assert(rival.judges.every(guest => LEAF_TASTES[guest.flavor].every(taste => guest.taste[taste] !== "苦手")));
    assert([a, c].every(guest => start.flavors.includes(guest.flavor)));
    const won = completeMatch(lost, rival, true, plain);
    assert.deepEqual([won.losses, won.coins], [1, 1]);
    assert.equal(nextOpponent(won), RIVALS.find(r => r !== rival));
    // 初期8種の単品を、普通の初戦で2段階の出来に分ける。
    assert.equal(judge(rival, start, cup(55, plain)).playerVotes, 0);
    const winning = {
      naru: [[], ["cola", "chocolate"]],
      ageha: [[], ["peach", "blueberry"]],
      adam: [["rose"], ["rose", "lavender"]],
      minto: [["lemon"], ["lemon", "mountain_mist"]],
    };
    for (const id of start.flavors) {
      for (const [i, score] of [firstLine - 2, firstLine - 1].entries()) {
        const { playerVotes, rivalVotes } = judge(rival, start, cup(score, { [id]: 12 }));
        assert.equal(playerVotes > rivalVotes, winning[rival.id][i].includes(id), `${rival.id} ${id} ${score}`);
      }
    }
    // 二戦目は、前の店の好物のままでは次の店に勝てない。
    for (const next of RIVALS.filter(r => r !== rival)) {
      const { playerVotes, rivalVotes } = judge(next, won, cup(81, { [a.flavor]: 12 }));
      assert(playerVotes < rivalVotes, `${rival.id} → ${next.id}`);
    }
    // 撃破でもらった味が好物の常連は、2g以上で好物のおまけが付く。1gでは好物のおまけが付かない。
    const target = RIVALS.find(r => r.judges[1].flavor === rival.reward);
    const base = target.judges[0].flavor;
    const one = { [base]: 11, [rival.reward]: 1 }, two = { [base]: 10, [rival.reward]: 2 };
    const wished = (score, mix) => winners(judge(target, won, cup(score, mix)))[1];
    assert.deepEqual([84.5, 84.51, 85.99, 86].map(score => wished(score, two)), [target.id, null, null, "hajime"]);
    assert.deepEqual([84.5, 85, 86].map(score => wished(score, one)), [target.id, target.id, target.id]);
    // 1gのときも、対戦相手票・見送り・自分票を順に通る。どの店のBも、2gの好物があるときより9点以上高い出来が要る。
    const boundary = { adam: 95 + 11 / 24, naru: 95 + 1 / 9, ageha: 95 + 1 / 9, minto: 96.5 }[target.id];
    assert.deepEqual([boundary - 1.51, boundary - 1, boundary + .01].map(score => wished(score, one)),
      [target.id, null, "hajime"]);
    const partial = judge(target, won, cup(85, two));
    assert.deepEqual(winners(partial), ["hajime", null, "hajime"]);
    assert.equal(partial.perfect, false);
    // 好物で隣の二人の境界が0.5点下がる。
    const calm = { ...target, judges: target.judges.map((guest, i) => i === 1 ? { ...guest, flavor: null } : guest) };
    const swayed = needs(target, won, two, "普通"), usual = needs(calm, won, two, "普通");
    assert.deepEqual([usual[0] - swayed[0], usual[2] - swayed[2]], [.5, .5]);
    assert.deepEqual(winners(judge(target, won, cup(87.5, { [base]: 12 }))), ["hajime", target.id, "hajime"]);
    assert.deepEqual([{ [base]: 12 }, two].map(mix => judge(target, won, cup(88, mix))).map(r => [r.playerVotes, r.rivalVotes, r.perfect]),
      [[2, 1, false], [3, 0, true]]);
    // 吸い感による必要点の変化を0.5点刻みで調べる。
    const liked = target.judges[0].feel, reverse = liked === "軽い" ? "重い" : "軽い";
    const felt = i => [liked, "普通", reverse].map(feel => needs(target, won, two, feel)[i] - swayed[i]);
    const shifts = {
      naru: [[-2.5, 0, 2], [-2.5, 0, 2]],
      ageha: [[-3, 0, 2.5], [-2, 0, 2.5]],
      adam: [[-2.5, 0, 2], [-2, 0, 2]],
      minto: [[-2.5, 0, 3], [-2.5, 0, 3]],
    };
    assert.deepEqual([felt(0), felt(2)], shifts[target.id]);
    assert.deepEqual(felt(1), [2, 0, 2]);
    // Aに吸い感を合わせると、出来65点ではBの好物を入れてもBの票は取れない。
    const split = judge(target, won, cup(65, two, liked));
    assert.deepEqual([winners(split)[1], split.perfect], [target.id, false]);
    for (const failed of ["burnt", "cold", "leaf"]) {
      const spilled = judge(target, won, { ...cup(100, two), failed });
      assert.deepEqual([spilled.rivalVotes, spilled.perfect], [target.judges.length, false]);
    }
  }

  // 普通の四店だけ、常連A・Cは補正後の出来45%・蒸らし55%で見る。上下15点で打ち止め。
  // 五項目の実点から算出し、同じ出来で工程を渡さない台との差を席別に確認する。
  for (const [other, steam, quality, score, focus, winningShops] of [
    [60, 100, 60, 67.6, 15, RIVALS],
    [75, 68, 82, 74.65, -3.6575, []],
    [75, 69, 81, 74.7, -3.135, [RIVALS[0], RIVALS[3]]],
    [75, 73, 77, 74.9, -1.045, RIVALS],
    [100, 20, 80, 77, -15, []],
  ]) {
    const steps = { holes: other, heat: other, steam, pull: other, quality };
    const raw = rivalCraftScore({ holes: { score: other }, heat: { score: other } }, { craftQuality: quality },
      [{ score: steam }, { score: other }]);
    for (const rival of [...RIVALS, FINAL, TRUE_FINAL]) {
      const [a, , c] = rival.judges;
      const mix = a.flavor === c.flavor ? { [a.flavor]: 12 } : { [a.flavor]: 6, [c.flavor]: 6 };
      for (const difficulty of ["easy", "normal", "hard"]) {
        const progress = { ...(rival === FINAL ? undefeated : rival === TRUE_FINAL ? allDone : start), difficulty };
        const craft = { ...cup(raw, mix, a.feel), steps };
        const scored = judge(rival, progress, craft);
        const baseline = judge(rival, progress, cup(score, mix, a.feel));
        const active = difficulty === "normal" && RIVALS.includes(rival);
        assert.equal(scored.score, score);
        if (active) {
          assert.equal(scored.playerVotes, winningShops.includes(rival) ? 2 : 0);
          if (!scored.playerVotes) assert.match(storyHint(scored, craft, rival, progress).cause, /雑念回避/);
        } else assert.deepEqual(winners(scored), winners(baseline));
        scored.ballots.forEach(({ loss }, i) => {
          const delta = active && i !== 1 ? focus : 0;
          assert(Math.abs(baseline.ballots[i].loss.work - loss.work - delta) < 1e-9);
          assert(Math.abs(loss.steamLoss - Math.max(0, -delta)) < 1e-9);
        });
      }
    }
  }
  // あげはの店を二戦目に選び、軽めのバニラ単品で三人とも見送る。
  const zero = judge(RIVALS[1], firstWin, cup(87, { vanilla: 12 }, "軽い"));
  assert.deepEqual(winners(zero), [null, null, null]);
  assert.deepEqual([zero.playerVotes, zero.rivalVotes, zero.perfect], [0, 0, false]);

  let completedRoutes = 0;
  function play(progress, remaining) {
    assert.equal(saveProgress(progress), true);
    const resumed = loadProgress();
    assert.deepEqual(resumed, progress);
    assert.equal(lossCount(resumed), 1);
    if (remaining.length) {
      assert(remaining.includes(nextOpponent(resumed)));
      for (const rival of remaining) {
        // A・Cの好物と吸い感をそろえた一台が、全順路で訪問順と相手に応じた境界から過半数を取れる。
        const [a, , c] = rival.judges;
        const mix = a.flavor === c.flavor ? { [a.flavor]: 12 } : { [a.flavor]: 6, [c.flavor]: 6 };
        const threshold = normalLines[rival.id][resumed.defeated.length] - 5;
        const votesAt = score => winners(judge(rival, resumed, cup(score, mix, a.feel)));
        assert.deepEqual(votesAt(threshold - 1.5), [rival.id, rival.id, rival.id]);
        assert.deepEqual(votesAt(threshold - 1), [null, rival.id, null]);
        assert.deepEqual(votesAt(threshold - .01), [null, rival.id, null]);
        // A・Cが票を入れる境界でもBは店主へ入れる。
        assert.deepEqual(votesAt(threshold), ["hajime", rival.id, "hajime"]);
        // 実際の水位を記録した台でも、区間中央ならAとCの好みの間を取って過半数が狙える。
        const middle = { ...cup(threshold + .5, mix, a.feel), resistance: a.feel === "軽い" ? -1 : 1 };
        assert.deepEqual(winners(judge(rival, resumed, middle)), ["hajime", rival.id, "hajime"]);
        const won = completeMatch(resumed, rival, true, plain);
        assert(won.flavors.includes(rival.reward));
        play(won, remaining.filter(r => r !== rival));
      }
      return;
    }
    assert.equal(nextOpponent(resumed), FINAL);
    // 博士戦。四人の好物で全票、片方だけでは過半数に届かない。ミント側はアダムが見送る。
    const banquet = judge(FINAL, resumed, { ...cup(93.5, all), resistance: 0 });
    assert.deepEqual([banquet.playerVotes, banquet.perfect], [5, true]);
    assert.deepEqual(winners(judge(FINAL, resumed, cup(90, { vanilla: 6, white_gummy_bear: 6 }))), ["hajime", "hajime", FINAL.id, FINAL.id, FINAL.id]);
    assert.deepEqual(winners(judge(FINAL, resumed, cup(90, { mint: 6, double_apple: 6 }))), [FINAL.id, FINAL.id, "hajime", null, FINAL.id]);
    const runoff = judge(FINAL, resumed, cup(97, { vanilla: 6, white_gummy_bear: 6 }));
    assert.deepEqual(winners(runoff), ["hajime", "hajime", FINAL.id, FINAL.id, null]);
    assert.deepEqual([runoff.playerVotes, runoff.rivalVotes, runoff.perfect], [2, 2, false]);
    for (const feel of ["軽い", "重い"]) {
      assert.equal(judge(FINAL, resumed, cup(84.8, all, feel)).rivalVotes, 5);
      assert.deepEqual(winners(judge(FINAL, resumed, cup(86, all, feel))), [null, null, null, FINAL.id, FINAL.id]);
      assert.deepEqual(winners(judge(FINAL, resumed, cup(86.5, all, feel))), ["hajime", null, null, FINAL.id, FINAL.id]);
      assert.equal(judge(FINAL, resumed, cup(95.7, all, feel)).playerVotes, 5);
    }
    assert.deepEqual([83, 84, 84.5].map(score => winners(judge(FINAL, resumed, cup(score, all)))[0]), [FINAL.id, null, "hajime"]);
    assert.equal(judge(FINAL, resumed, cup(80, plain)).rivalVotes, 5);
    assert.equal(judge(FINAL, resumed, cup(97, all, "重い")).playerVotes, 5);
    assert.equal(judge(FINAL, resumed, cup(92.6, all)).grade, "SS");
    const doctorWin = completeMatch(resumed, FINAL, true, all);
    for (const failed of ["cold", "burnt", "leaf"]) {
      const result = judge(TRUE_FINAL, doctorWin, { ...cup(100, all), failed });
      assert.deepEqual([result.score, result.grade, result.playerVotes, result.rivalVotes, result.perfect], [0, "D", 0, 5, false]);
    }
    assert.equal(judge(TRUE_FINAL, doctorWin, cup(94, all)).playerVotes, 1);
    assert.equal(judge(TRUE_FINAL, doctorWin, cup(94, floral, "重い")).perfect, true);
    assert.equal(judge(TRUE_FINAL, doctorWin, cup(94, floral)).perfect, false);
    for (const [difficulty, doctor, mecha] of bossLines) {
      for (const [boss, progress, threshold, mix, feel] of [
        [FINAL, resumed, doctor, all, "普通"], [TRUE_FINAL, doctorWin, mecha, floral, "重い"],
      ]) {
        const ballot = score => judge(boss, { ...progress, difficulty }, cup(score, mix, feel));
        assert.equal(ballot(threshold - .01).perfect, false);
        assert.equal(ballot(threshold).perfect, true);
      }
    }
    completedRoutes++;
    const cleared = completeMatch(doctorWin, TRUE_FINAL, true, all);
    saveProgress(cleared);
    assert.deepEqual(loadProgress(), cleared);
    assert.equal(nextOpponent(cleared), null);
    assert.deepEqual(freshProgress(cleared.clears), { ...empty, clears: 1 });
  }
  play(lost, RIVALS);
  assert.equal(completedRoutes, 24);

  // 旧報酬が配合されたクリア記録でも、カードと全員撃破の進行を失わない。
  const cleared = loadProgress();
  assert.deepEqual(cleared.mix, all);
  saveProgress({
    ...cleared,
    flavors: cleared.flavors.map(id => id === "white_gummy_bear" ? "mango" : id),
    mix: { vanilla: 3, mint: 3, mango: 3, double_apple: 3 },
  });
  assert.deepEqual(loadProgress(), cleared);

  // タイトル、非表示の区間、クリア後を除外。再読込では未確定の配合を捨て、計測を引き継ぐ。
  const { createPlayTimer, formatPlayTime } = await import("../js/versus/timer.js");
  // 周回中の難易度は一台単位の情報ではない。未勝利で離脱しても、再戦・別タブからでも保つ。
  {
    const { needsDifficulty, storyDifficulty } = await import("../js/versus/story-difficulty.js");
    assert(needsDifficulty(freshProgress()));
    assert(needsDifficulty(freshProgress(1)));
    for (const difficulty of ["easy", "normal", "hard"]) {
      const chosen = { ...freshProgress(), difficulty };
      assert(!needsDifficulty(chosen));
      saveProgress(chosen);
      assert.deepEqual(loadProgress(), chosen);
      const loss = completeMatch(loadProgress(), RIVALS[0], false, plain);
      saveProgress(loss);
      assert.equal(loadProgress().difficulty, difficulty);
      const win = completeMatch(loadProgress(), RIVALS[0], true, plain);
      saveProgress(win);
      assert.deepEqual(loadProgress(), { ...win, difficulty });
    }
    for (const invalid of [undefined, null, "__proto__", "constructor", ["hard"], 1]) {
      const old = { ...lost, difficulty: invalid };
      saveProgress(old);
      const original = localStorage.getItem(PROGRESS_KEY);
      const loaded = loadProgress();
      assert(!needsDifficulty(loaded));
      assert.equal(loaded.difficulty, undefined);
      assert.equal(storyDifficulty(loaded.difficulty).label, "普通");
      assert.equal(completeMatch(loaded, RIVALS[0], true, plain).difficulty, "normal");
      assert.equal(localStorage.getItem(PROGRESS_KEY), original);
    }
    let chosen = freshProgress();
    const other = { ...chosen, difficulty: "hard" };
    const another = createPlayTimer(() => chosen, Object.assign(new EventTarget(), {
      document: new EventTarget(), performance: { now: () => 0 },
    }));
    saveProgress(other);
    assert.equal(await another.save({ ...chosen, difficulty: "easy" }), null);
    chosen = another.atTitle();
    assert.deepEqual(chosen, other);
    assert.deepEqual(loadProgress(), other);
  }
  let clock = 10000, run = freshProgress();
  const page = Object.assign(new EventTarget(), {
    document: new EventTarget(), performance: { now: () => clock },
  });
  const visible = shown => {
    page.document.hidden = !shown;
    page.document.dispatchEvent(new Event("visibilitychange"));
  };
  const timer = createPlayTimer(() => run, page);
  // 初回・10連・端数分とも、当選した札と消費を同じセーブに残す。別タブ・再読込で二重に引かない。
  {
    const { gachaAvailability, pullGacha } = await import("../js/versus/gacha-draw.js");
    const { FIGHTER_NAMES, stagesFor } = await import("../js/versus/rules.js");
    const { GACHA_CAST, STAGE_CAST } = await import("../js/versus/roster.js");
    assert.equal(Object.keys(FIGHTER_NAMES).length, 14);
    assert.deepEqual(Object.keys(FIGHTER_NAMES).filter(id => canSelectFighter(start, id)),
      ["hajime", ...RIVALS.map(r => r.id)]);
    const random = () => .99;
    run = { ...start, coins: 21 };
    saveProgress(run);
    const startOfDraw = run;
    const stale = createPlayTimer(() => startOfDraw, page);
    const first = pullGacha(run, { count: 10, random });
    assert.equal(first.prizes.length, 1);
    assert.equal(first.prize.id, "sumi");
    assert.equal(first.progress.coins, 21);
    assert.equal(await timer.save(first.progress), true);
    run = loadProgress();
    assert.deepEqual(run, first.progress);
    assert.equal(canSelectFighter(run, "sumi"), true);
    assert.equal(stagesFor(run).length, RIVALS.length);
    assert.equal(pullGacha(run).reason, "pending");
    assert.equal(await stale.save(pullGacha(startOfDraw, { random: () => 0 }).progress), null);
    assert.deepEqual(loadProgress(), run);
    const acknowledge = async () => {
      const { pendingGacha, ...confirmed } = run;
      assert.equal(await timer.save(confirmed), true);
      run = loadProgress();
      assert.deepEqual(run, confirmed);
    };
    await acknowledge();
    assert.equal(pullGacha(run, { tutorial: true }).reason, "tutorial");
    assert.equal(pullGacha({ ...run, coins: 9 }, { count: 10 }).reason, "coins");
    for (const left of [11, 1]) {
      const batch = pullGacha(run, { count: 10, random });
      assert.equal(new Set(batch.prizes.map(row => row.kind + row.id)).size, 10);
      assert.equal(await timer.save(batch.progress), true);
      run = loadProgress();
      assert.deepEqual(run, batch.progress);
      assert.equal(run.coins, left);
      assert.deepEqual(nextRound(run).pendingGacha, run.pendingGacha);
      await acknowledge();
    }
    assert.equal(gachaAvailability(run, { count: 10 }).cost, 1);
    const rest = pullGacha(run, { count: 10, random });
    assert.equal(rest.prizes.length, 1);
    assert.equal(await timer.save(rest.progress), true);
    run = loadProgress();
    assert.equal(run.coins, 0);
    assert.equal(run.unlocks.length, 8);
    assert.equal(run.stages.length, 7);
    assert.equal(stagesFor(run).length, RIVALS.length + 7);
    assert(!run.unlocks.includes(FINAL.id) && !run.stages.includes(FINAL.id));
    await acknowledge();
    assert.equal(pullGacha(run).reason, "empty");
    const boss = pullGacha({ ...run, coins: 2, clears: 1 }, { count: 10 });
    assert.deepEqual(boss.prizes.map(row => row.kind + ":" + row.id).sort(), ["character:" + FINAL.id, "stage:" + FINAL.id]);
    assert.deepEqual([...boss.progress.unlocks].sort(), GACHA_CAST.map(row => row.id).sort());
    assert.deepEqual([...boss.progress.stages].sort(), STAGE_CAST.map(row => row.id).sort());
    // 未確認結果の破損から解放権を作らず、他の獲得物も消さない。
    for (const kind of ["character", "stage"]) {
      saveProgress({ ...run, pendingGacha: [{ kind, id: FINAL.id }] });
      assert.deepEqual(loadProgress(), run);
    }
    saveProgress({ ...run, coins: 11 });
    const paid = await timer.rewardDuel({ side: 0, entries: [{ score: 80 }], result: { winner: 0 } });
    assert.equal(paid.earned, 2);
    assert.equal(paid.progress.coins, 13);
    assert.equal(await timer.save(run), null);
    assert.equal(timer.atTitle().coins, 13);
    run = freshProgress();
  }
  saveProgress(run);
  visible(false);
  visible(true);
  clock += 5000;
  timer.start();
  clock += 2200;
  assert.equal(timer.challenge("ageha"), true);
  assert.equal(loadProgress().challenger, "ageha", "離脱通知が来なくても挑戦先は残る");
  saveProgress({ ...run, challenger: "minto" });
  visible(false);
  assert.equal(loadProgress().challenger, "minto", "古いタブを閉じても新しいタブの挑戦先を保つ");
  assert.equal(timer.atTitle().challenger, "minto");
  clock += 30000;
  page.dispatchEvent(new Event("pagehide"));
  run = loadProgress();
  assert.equal(run.elapsedMs, 2200);
  page.dispatchEvent(new Event("pageshow"));
  clock += 30000;
  visible(true);
  clock += 800;
  timer.start();
  clock += 5000;
  const afterLoss = completeMatch(run, RIVALS[0], false, plain);
  assert.equal(await timer.save(afterLoss), true);
  run = afterLoss;
  clock += 1250;
  page.dispatchEvent(new Event("pagehide"));
  run = loadProgress();
  assert.equal(run.elapsedMs, 9250);
  page.dispatchEvent(new Event("pageshow"));
  for (const rival of [...RIVALS, FINAL, TRUE_FINAL]) {
    clock += 12000;
    const next = completeMatch(run, rival, true, plain);
    assert.equal(await timer.save(next), true);
    run = next;
  }
  clock += 15000;
  visible(false);
  visible(true);
  clock += 3000;
  timer.checkpoint();
  assert.equal(run.elapsedMs, 81250);
  assert.equal(formatPlayTime(loadProgress().elapsedMs), "01:21");
  assert.equal(formatPlayTime(3600000), "1:00:00");
  saveProgress({ ...run, elapsedMs: undefined });
  run = loadProgress();
  assert.equal(formatPlayTime(run.elapsedMs), "記録なし");
  saveProgress({ ...lost, elapsedMs: undefined });
  run = loadProgress();
  timer.start();
  clock += 10000;
  const legacyWin = completeMatch(run, RIVALS[0], true, plain);
  assert.equal(await timer.save(legacyWin), true);
  run = loadProgress();
  assert.equal(run.elapsedMs, null);
  saveProgress(cleared);
  run = loadProgress();
  const restart = freshProgress(cleared.clears);
  assert.equal(await timer.save(restart), true);
  run = restart;
  timer.start();
  clock += 1567;
  timer.checkpoint();
  assert.equal(run.elapsedMs, 1567);
  const otherTab = completeMatch(run, RIVALS[1], true, plain);
  saveProgress(otherTab);
  visible(false);
  assert.deepEqual(loadProgress(), otherTab);
  visible(true);
  assert.equal(timer.sync(), false);
  assert.equal(timer.challenge("naru"), null);
  assert.equal(await timer.save(completeMatch(run, RIVALS[0], false, plain)), null);
  assert.deepEqual(loadProgress(), otherTab, "古いタブの敗戦で別のタブの勝利を消さない");

  // 同じ進行なら長い方の時間を引き継ぐ。復帰時に別のタブで見た時間を二重に足さない。
  run = loadProgress();
  timer.start();
  clock += 2000;
  saveProgress({ ...run, elapsedMs: 5000 });
  assert(timer.sync());
  assert.equal(run.elapsedMs, 5000);
  clock += 1000;
  visible(false);
  assert.equal(loadProgress().elapsedMs, 6000);
  saveProgress({ ...run, elapsedMs: 8000 });
  clock += 8000;
  visible(true);
  clock += 500;
  const next = completeMatch(run, RIVALS[0], true, plain);
  assert.equal(await timer.save(next), true);
  run = next;
  assert.equal(loadProgress().elapsedMs, 8500);

  // 6戦目の記念カードから次周へ。くじの獲得分とコインを保ち、古いカードで別タブの報酬を消さない。
  const inventory = { coins: 37, unlocks: ["samechan", "kumicho", FINAL.id], stages: ["rio", "samechan"], extraFlavors: ["vanilla"], gachaTutorial: true };
  saveProgress({ ...cleared, ...inventory });
  run = loadProgress();
  const nextRoundStart = nextRound(run);
  assert.deepEqual(nextRoundStart, { ...empty, ...inventory, clears: 1, flavors: [...start.flavors, "vanilla"] });
  saveProgress({ ...run, coins: 38 });
  assert.equal(await timer.save(nextRoundStart), null);
  assert.equal(loadProgress().coins, 38);
  run = loadProgress();
  assert.equal(await timer.save(nextRound(run)), true);
  assert.deepEqual(loadProgress(), { ...nextRoundStart, coins: 38 });

  // 別のタブですでに次の周回に入ったら、古いカードの「最初から」でも戻さない。
  saveProgress(cleared);
  run = loadProgress();
  const newCycle = completeMatch(freshProgress(cleared.clears), RIVALS[2], true, plain);
  saveProgress(newCycle);
  assert.equal(await timer.save(freshProgress(run.clears)), null);
  assert.deepEqual(loadProgress(), newCycle);

  // 保存拒否中の敗戦も手元では有効。読み書きが戻ったら、同じ周回なら保存を再開する。
  run = loadProgress();
  timer.start();
  const storage = globalThis.localStorage;
  const denied = () => { throw new Error("Storage disabled"); };
  try {
    globalThis.localStorage = { getItem: storage.getItem, setItem: denied };
    const retry = completeMatch(run, RIVALS[0], false, plain);
    assert.equal(await timer.save(retry), false);
    run = retry;
    assert(timer.sync());
    globalThis.localStorage = { getItem: denied, setItem: denied };
    assert.deepEqual(loadProgress(), freshProgress());
    assert(timer.sync());
    const victory = completeMatch(run, RIVALS[0], true, plain);
    assert.equal(await timer.save(victory), false);
    run = victory;
  } finally { globalThis.localStorage = storage; }
  visible(false);
  assert.deepEqual(loadProgress(), run);

  // 時間だけが保存できなかった時も、同じ勝敗なら別タブの長い記録を巻き戻さない。
  visible(true);
  clock += 100;
  try {
    globalThis.localStorage = { getItem: storage.getItem, setItem: denied };
    visible(false);
  } finally { globalThis.localStorage = storage; }
  const available = nextOpponent(run);
  const longer = { ...run, elapsedMs: run.elapsedMs + 9000, challenger: available.id };
  saveProgress(longer);
  visible(true);
  clock += 500;
  visible(false);
  assert.equal(loadProgress().elapsedMs, longer.elapsedMs + 500);
  assert.equal(loadProgress().challenger, available.id, "離脱時の保存に失敗した古いタブが新しい挑戦先を消さない");

  // 手元だけで一戦進めた後、別タブが勝った。タイトルで新しい記録に切り替えた後の勝敗は保存できる。
  const lastSaved = loadProgress();
  visible(true);
  try {
    globalThis.localStorage = { getItem: denied, setItem: denied };
    const localLoss = completeMatch(run, RIVALS[1], false, plain);
    assert.equal(await timer.save(localLoss), false);
    run = localLoss;
    assert.equal(timer.atTitle(), localLoss, "読めなければ手元の記録を保つ");
  } finally { globalThis.localStorage = storage; }
  assert.equal(timer.atTitle(), run, "端末に古い記録しかなければ手元の記録を保つ");
  const elsewhere = completeMatch(lastSaved, RIVALS[1], true, plain);
  saveProgress(elsewhere);
  assert.equal(timer.sync(), false);
  assert.equal(await timer.save(run), null, "競合中は古い記録を書き込まない");
  run = timer.atTitle();
  assert.deepEqual(run, elsewhere);
  assert.equal(timer.atTitle(), run, "同じ記録なら印刷済みのカードを再利用できる");
  timer.start();
  clock += 200;
  const resumed = completeMatch(run, RIVALS[3], false, plain);
  assert.equal(await timer.save(resumed), true);
  assert.equal(loadProgress().elapsedMs, elsewhere.elapsedMs + 200);
  assert.deepEqual(loadProgress(), resumed);

  // 保存を断って遊んだ次周回が、復旧後の自動保存で元のカードを消さない。
  run = cleared;
  saveProgress(run);
  const temporary = freshProgress(run.clears);
  try {
    globalThis.localStorage = { getItem: storage.getItem, setItem: denied };
    assert.equal(await timer.save(temporary), false);
  } finally { globalThis.localStorage = storage; }
  timer.playWithoutSaving();
  run = temporary;
  timer.start();
  clock += 1700;
  assert.equal(timer.challenge(RIVALS[0].id), false);
  const ephemeral = completeMatch(run, RIVALS[0], true, plain);
  assert.equal(await timer.save(ephemeral), false);
  run = ephemeral;
  visible(false);
  assert.equal(timer.atTitle(), run);
  assert.equal(run.elapsedMs, 1700);
  assert.deepEqual(loadProgress(), cleared);
  assert.equal(localStorage.getItem(core.SAVE_KEY), before);

  // 審査員データ（通常4店・周回・博士戦）と、チラ見中の一時停止（プレイ時間・作業台時計）。
  const { judgeEntries } = await import("../js/versus/judges.js");
  const { rivalsForRound } = await import("../js/versus/rules.js");
  for (const clears of [0, 1, 2, 3]) {
    for (const [i, rival] of rivalsForRound(clears).entries()) {
      const entries = judgeEntries(rival);
      assert.deepEqual(entries.map(e => e.role), rival.judges.map(guest => guest.alias));
      assert(entries.every(e => e.portrait.endsWith(`/shadow/${e.id}.webp`)));
      // 札の好みは投票に使う好みと同じ。隠しステータスの好物は、どこにも出さない。
      for (const [j, { preference }] of entries.entries()) {
        const [, label, liking] = preference.match(/^(フルーティ|スイート|刺激|リラックス)(大好き|好き)$/);
        const taste = Object.keys(GENRES).find(id => GENRES[id].label === label);
        assert.equal(rival.judges[j].taste[taste], liking);
      }
      assert(entries.every(e => !("flavor" in e)));
      assert(Object.keys(FLAVORS).every(id => !JSON.stringify(entries).includes(shortFlavor(id))));
      // 本編の人物は会話に出るだけ。審査員は周回しても同じ常連のまま。
      assert.deepEqual(rival.judges.map(g => g.id), RIVALS[i].judges.map(g => g.id));
      assert.equal(rival.visitors.length, rival.id === "minto" ? 2 : 3);
      assert(rival.visitors.every(guest => guest.who && guest.talk.length));
      assert(rival.visitors.every(guest => rival.judges.every(g => g.id !== guest.id)));
    }
  }
  // 会話のゲストは一本の通しで固定。周回では入れ替わらない。審査もしない。
  const visitors = i => [0, 1, 2, 3].map(clears => rivalsForRound(clears)[i].visitors.map(guest => guest.id));
  assert.deepEqual(visitors(0), Array(4).fill(["hiyori", "mashiro", "adam"]));
  assert.deepEqual(visitors(1), Array(4).fill(["samechan", "ayatori", "kumicho"]));
  assert.deepEqual(visitors(2), Array(4).fill(["kumicho", "tsumugi", "naru"]));
  assert.deepEqual(visitors(3), Array(4).fill(["rio", "kuraudo"]));
  const finalEntries = judgeEntries(FINAL);
  assert.deepEqual(finalEntries.map(e => [e.id, e.preference]), [["naru", "甘い派"], ["ageha", "甘い派"], ["minto", "刺激派"], ["adam", "刺激派"], ["sumi", "師匠"]]);
  assert(finalEntries.every(e => !e.role && !("flavor" in e) && e.portrait.endsWith(`/face_icons/new/face_${e.id}.webp`)));
  // 博士戦の好物は、その店主がはじめに渡した味。スミさんはミント。
  assert.deepEqual(FINAL.judges.slice(0, 4).map(g => g.flavor), FINAL.judges.slice(0, 4).map(g => RIVALS.find(r => r.id === g.id).reward));
  assert.equal(FINAL.judges.length, 5);

  // プレイ時間のタイマーはチラ見中（setPaused(true)）の経過を足さず、非表示復帰でも再開しない。
  let peekClock = 1000, peekRun = freshProgress();
  saveProgress(peekRun);
  const peekPage = Object.assign(new EventTarget(), {
    document: new EventTarget(), performance: { now: () => peekClock },
  });
  const peekTimer = createPlayTimer(() => peekRun, peekPage);
  peekTimer.start();
  peekClock += 3000;
  peekTimer.setPaused(true);
  assert.equal(peekRun.elapsedMs, 3000);
  peekClock += 9000;
  peekPage.document.hidden = true;
  peekPage.document.dispatchEvent(new Event("visibilitychange"));
  assert.equal(loadProgress().elapsedMs, 3000, "審査員の札を開いたまま閉じても直前までの時間を残す");
  peekPage.dispatchEvent(new Event("pagehide"));
  assert.equal(loadProgress().elapsedMs, 3000);
  peekPage.document.hidden = false;
  peekPage.document.dispatchEvent(new Event("visibilitychange"));
  peekClock += 4000;
  peekTimer.checkpoint();
  assert.equal(peekRun.elapsedMs, 3000, "チラ見中・タブ復帰中も時間は進まない");
  peekTimer.setPaused(false);
  peekClock += 2500;
  peekTimer.checkpoint();
  assert.equal(peekRun.elapsedMs, 5500, "閉じた後から計測を再開する");

  // 勝負前に引き返す。相手と経過時間を残し、タイトルでタブを切り替えても計測しない。
  peekTimer.challenge("ageha");
  peekClock += 500;
  peekTimer.stop();
  assert.equal(loadProgress().elapsedMs, 6000);
  peekClock += 3000;
  peekPage.dispatchEvent(new Event("pageshow"));
  peekClock += 1000;
  peekRun = peekTimer.atTitle();
  assert.equal(peekRun.elapsedMs, 6000);
  assert.equal(peekRun.challenger, "ageha");
  peekTimer.start();
  peekClock += 1200;
  peekTimer.stop();
  assert.equal(loadProgress().elapsedMs, 7200, "再開後の時間だけを足す");

  // 作業台の時計も data-versus-paused / versuspausechange で即座に一時停止・再開する。
  const { createCraftClock } = await import("../js/craft/clock.js");
  const fakeBench = Object.assign(new EventTarget(), { dataset: {}, querySelector: () => null });
  const fakePanel = { closest: () => fakeBench };
  const fakeDoc = Object.assign(new EventTarget(), { hidden: false, documentElement: { dataset: {} } });
  const craftClock = createCraftClock(fakePanel, fakeDoc);
  const pauses = [];
  craftClock.onPauseChange(paused => pauses.push(paused));
  assert.equal(craftClock.paused, false);
  const tBefore = craftClock.now();
  fakeBench.dataset.versusPaused = "true";
  fakeBench.dispatchEvent(new Event("versuspausechange"));
  assert.equal(craftClock.paused, true);
  assert.deepEqual(pauses, [true]);
  const tPaused = craftClock.now();
  assert(tPaused >= tBefore);
  delete fakeBench.dataset.versusPaused;
  fakeBench.dispatchEvent(new Event("versuspausechange"));
  assert.equal(craftClock.paused, false);
  assert.deepEqual(pauses, [true, false]);
  craftClock.dispose();
}

console.log("battle_trial: ok");
