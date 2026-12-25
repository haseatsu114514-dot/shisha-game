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
assert.deepEqual({ enabled: distant.enabled, reason: distant.reason }, { enabled: false, reason: "今の舌じゃ、勝負にならない" }, "味覚不調の間は挑めない");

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
  const { FLAVORS, FAMILY, RIVALS, FINAL, freshProgress, loadProgress, saveProgress, completeMatch,
    level, stats, nextOpponent, judge, assistLevel, steamStage } = await import("../js/versus/rules.js");
  const before = localStorage.getItem(core.SAVE_KEY);
  const cup = (score, mix, feel = "普通") => ({ score, mix, feel });
  const winners = votes => votes.ballots.map(b => b.winner);
  const plain = { lemon: 12 };
  const all = { vanilla: 3, mint: 3, white_gummy_bear: 3, double_apple: 3 };
  const start = freshProgress();
  assert.deepEqual(loadProgress(), start);
  assert.deepEqual(completeMatch(start, FINAL, true, all), start);
  const lost = completeMatch(start, RIVALS[0], false, plain);
  assert.equal(lost.xp, 60);
  assert.deepEqual(lost.flavors, start.flavors);
  assert.equal(level(lost.xp), 1);
  assert.deepEqual(stats(120), { sense: 60, guts: 20, technique: 20, insight: 20 });
  assert.equal(level(960), 9);
  assert.deepEqual(stats(960), { sense: 100, guts: 100, technique: 100, insight: 100 });
  const { retryTip } = await import("../js/versus/craft.js");
  assert.match(retryTip({ holes: { score: 55 }, pull: { score: 0 } }), /提供/);
  assert.match(retryTip({ holes: { score: 0, skipped: true }, heat: { score: 55 } }), /炭/);
  assert.equal(retryTip({ steam: { score: 65 }, pull: { score: 90 } }), undefined);
  const { rivalCraftScore } = await import("../js/craft/score.js");
  const served = { holes: { score: 70 }, heat: { score: 50 }, careHistory: [] };
  assert.equal(rivalCraftScore(served, { craftQuality: 90 }), 70);
  // 調整のない決勝でも、ぬるいままの提供と適温での提供で票が分かれる。出来がよくても、好みを見ずには勝てない。
  const end = { holes: { score: 90 }, heat: { score: 100 }, steam: { score: 100 } };
  const finish = pull => rivalCraftScore(end, { craftQuality: 80 }, [end.steam, { score: pull }]);
  const finals = { defeated: RIVALS.map(r => r.id) };
  assert.equal(judge(FINAL, finals, cup(finish(0), plain)).rivalVotes, 4);
  // レモンだけの一台は、フルーティも好きなあげはを迷わせるところまで。
  const unread = judge(FINAL, finals, cup(finish(100), plain));
  assert.deepEqual(winners(unread), ["hajime", null, FINAL.id, FINAL.id]);
  assert(unread.rivalVotes > unread.playerVotes);

  // 蒸らし1被弾を吸い出しで挽回。店主の好みは結果ランクに加点しない。
  const perfect = { holes: { score: 100 }, heat: { score: 100 } };
  const grade = (pull, mix) => judge(FINAL, finals, cup(rivalCraftScore(perfect, { craftQuality: 80 },
    [{ score: 86 }, { score: pull }]), mix)).grade;
  assert.equal(grade(98, all), "SS");
  assert.equal(grade(99, plain), "SSS");

  // 補助はこの周の累計1敗・4敗で強くなる。店を替えても続き、勝利の経験値は数えない。
  const undefeated = RIVALS.reduce((p, rival) => completeMatch(p, rival, true, plain), start);
  assert.equal(assistLevel(undefeated), 0);
  assert.equal(assistLevel(lost), 1);
  let assisted = completeMatch(lost, RIVALS[0], true, plain);
  for (let losses = 2; losses <= 6; losses++) {
    assisted = completeMatch(assisted, RIVALS[1], false, plain);
    assert.equal(assistLevel(assisted), losses < 4 ? 1 : 2);
  }
  saveProgress(assisted);
  assert.equal(assistLevel(loadProgress()), 2);
  assert.equal(assistLevel(freshProgress(1)), 0);
  const unassisted = completeMatch(start, RIVALS[0], true, plain);
  assert.deepEqual(judge(RIVALS[1], assisted, cup(65, plain)), judge(RIVALS[1], unassisted, cup(65, plain)));
  // 補助で大目に見る分は票にだけ効き、一台の出来とランクは変えない。
  const close = judge(FINAL, finals, cup(88, plain)), eased = judge(FINAL, finals, { ...cup(88, plain), relief: 4 });
  assert.deepEqual([close.score, close.grade, winners(close)[0]], [88, "S", FINAL.id]);
  assert.deepEqual([eased.score, eased.grade, winners(eased)[0]], [88, "S", "hajime"]);
  // 蒸らしの雑念は、撃破した人数で一段ずつ激しくなる。
  assert.deepEqual([0, 1, 2, 3, 4].map(n => steamStage({ defeated: finals.defeated.slice(0, n) })),
    ["practice", "local", "prefectural", "national", "world"]);

  for (const rival of RIVALS) {
    const comments = rival.judges.map(guest => guest.comment);
    // 審査員は全店3人（店主＋ゲスト＋常連）。サメちゃん・ひよりは本編登場キャラのためゲスト席へ移行済み。
    assert.equal(rival.judges.length, 3);
    assert.equal(new Set(comments).size, rival.judges.length);
    assert(comments.every(line => line && !line.includes(FLAVORS[rival.weakness])));
    assert.equal(comments.filter(line => line === rival.hint).length, 1);
    const won = completeMatch(lost, rival, true, plain);
    assert.equal(won.xp, 160);
    assert.equal(nextOpponent(won), RIVALS.find(r => r !== rival));
    // 初戦: 雑な一台では負け、そこそこなら店主びいきの常連のほかが入れる。
    assert.equal(judge(rival, start, cup(55, plain)).playerVotes, 0);
    assert.deepEqual(winners(judge(rival, start, cup(82, plain))), [rival.id, ...Array(rival.judges.length - 1).fill("hajime")]);
    // 二戦目: 別の味を待つ常連は、撃破でもらった味を2g以上入れると入れてくれる。
    const target = RIVALS.find(r => r.weakness === rival.reward);
    const wish = target.judges.findIndex(guest => guest.flavor === rival.reward);
    const neutral = target.judges[wish].feel === "普通" ? "重い" : "普通";
    // 残りは、その人の好き・苦手に関わらない葉で埋める。
    const other = guest => start.flavors.find(id => !guest.taste[FAMILY[id]]);
    const base = other(target.judges[wish]);
    const one = { [base]: 11, [rival.reward]: 1 }, two = { [base]: 10, [rival.reward]: 2 };
    const wished = (score, mix) => winners(judge(target, won, cup(score, mix, neutral)))[wish];
    // 三人の店は、常連を除く二票がどちらも要る分だけ基準が低い。
    const need = target.judges.length === 3 ? 88 : 91;
    assert.deepEqual([need - 3, need - 2, need].map(score => wished(score, one)), [target.id, null, "hajime"]);
    assert.deepEqual([need - 17, need - 16, need - 14].map(score => wished(score, two)), [target.id, null, "hajime"]);
    // 審査員データに出る「大好き」の属性でも、4gで同じだけ届く。
    const loved = Object.keys(FLAVORS).find(id => id !== rival.reward && target.judges[wish].taste[FAMILY[id]] === "大好き");
    assert.deepEqual([3, 4].map(g => wished(need - 14, { [base]: 12 - g, [loved]: g })), [target.id, "hajime"]);
    // 吸い感の好みに合えば4点、正反対なら4点引く。
    const liked = target.judges[0].feel, reverse = liked === "軽い" ? "重い" : "軽い";
    const loyal = (score, feel) => winners(judge(target, won, cup(score, { [other(target.judges[0])]: 12 }, feel)))[0];
    assert.deepEqual([loyal(95, liked), loyal(94.9, liked), loyal(99, reverse)], ["hajime", null, target.id]);
    for (const failed of ["burnt", "cold", "leaf"]) {
      assert.equal(judge(target, won, { ...cup(100, two), failed }).rivalVotes, target.judges.length);
    }
  }

  function play(progress, remaining) {
    assert.equal(saveProgress(progress), true);
    const resumed = loadProgress();
    assert.deepEqual(resumed, progress);
    assert.equal(assistLevel(resumed), 1);
    if (remaining.length) {
      assert(remaining.includes(nextOpponent(resumed)));
      for (const rival of remaining) {
        const won = completeMatch(resumed, rival, true, plain);
        assert(won.flavors.includes(rival.reward));
        play(won, remaining.filter(r => r !== rival));
      }
      return;
    }
    assert.equal(nextOpponent(resumed), FINAL);
    // 博士戦: 店主ごとに基準が違い、持ち込んだ味と吸い感の好みで一票ずつ動く。
    assert.deepEqual(winners(judge(FINAL, resumed, cup(90, all))), ["hajime", FINAL.id, FINAL.id, FINAL.id]);
    assert.deepEqual(winners(judge(FINAL, resumed, cup(90, all, "軽い"))), [null, "hajime", "hajime", FINAL.id]);
    assert.deepEqual(winners(judge(FINAL, resumed, cup(90, all, "重い"))), [null, FINAL.id, FINAL.id, "hajime"]);
    assert.equal(judge(FINAL, resumed, cup(80, plain)).rivalVotes, 4);
    assert.equal(judge(FINAL, resumed, cup(97, all)).playerVotes, 4);
    assert.equal(judge(FINAL, resumed, cup(92.6, all)).grade, "SS");
    const cleared = completeMatch(resumed, FINAL, true, all);
    saveProgress(cleared);
    assert.deepEqual(loadProgress(), cleared);
    assert.equal(nextOpponent(cleared), null);
    assert.deepEqual(freshProgress(cleared.clears), { ...start, clears: 1 });
  }
  play(lost, RIVALS);

  // 旧報酬が配合されたクリア記録でも、カードと全員撃破の進行を失わない。
  const cleared = loadProgress();
  assert.deepEqual(cleared.mix, all);
  saveProgress({
    ...cleared,
    flavors: cleared.flavors.map(id => id === "white_gummy_bear" ? "mango" : id),
    mix: { vanilla: 3, mint: 3, mango: 3, double_apple: 3 },
  });
  assert.deepEqual(loadProgress(), cleared);

  // タイトル、非表示の区間、クリア後を除外。再読込は途中の試合を捨て、計測だけ引き継ぐ。
  const { createPlayTimer, formatPlayTime } = await import("../js/versus/timer.js");
  let clock = 10000, run = freshProgress();
  const page = Object.assign(new EventTarget(), {
    document: new EventTarget(), performance: { now: () => clock },
  });
  const visible = shown => {
    page.document.hidden = !shown;
    page.document.dispatchEvent(new Event("visibilitychange"));
  };
  const timer = createPlayTimer(() => run, page);
  saveProgress(run);
  visible(false);
  visible(true);
  clock += 5000;
  timer.start();
  clock += 2200;
  visible(false);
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
  for (const rival of [...RIVALS, FINAL]) {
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
  assert.equal(run.elapsedMs, 69250);
  assert.equal(formatPlayTime(loadProgress().elapsedMs), "01:09");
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
  assert.equal(localStorage.getItem(core.SAVE_KEY), before);

  // 審査員の好み表示データ（通常4店・周回ゲスト・博士戦）と、チラ見中の一時停止（プレイ時間・作業台時計）。
  const { judgeEntries, defaultJudgeSeat } = await import("../js/versus/judges.js");
  const { rivalsForRound } = await import("../js/versus/rules.js");
  for (const clears of [0, 1, 2, 3]) {
    for (const rival of rivalsForRound(clears)) {
      const entries = judgeEntries(rival);
      assert.equal(entries.length, rival.judges.length);
      assert.deepEqual(entries.map(e => e.role), rival.judges.map(g => g.seat === "resident" ? "店の客" : g.visitor ? "ゲスト" : "常連"));
      assert.deepEqual(entries.map(e => e.silhouette), rival.judges.map(g => !g.visitor));
      assert(entries.every(e => e.preference && e.comment && e.portrait));
      assert(entries.every(e => !e.preference.includes(FLAVORS[rival.weakness]) && !e.comment.includes(FLAVORS[rival.weakness])));
      // 札の好みは投票に使う好みと同じ。会話のヒントや見る工程は出さない。
      assert(entries.every((e, i) => /^(フルーティ|スイート|刺激系|リラックス)(大好き|好き)$/.test(e.preference)
        && e.preference.endsWith(Object.values(rival.judges[i].taste)[0])));
      assert.equal(entries[1].role, "ゲスト");
      assert(rival.judges[1].intro, `${rival.id} round ${clears} guest has intro`);
      const seat = defaultJudgeSeat(rival);
      assert.equal(seat, 2);
      assert.equal(entries[seat].comment, rival.hint);
    }
  }
  // なるの二番席ゲストはスミさん→斧崎マキ→サメちゃんの順で周回交代し、一周中は固定。
  assert.deepEqual([0, 1, 2, 3].map(c => rivalsForRound(c)[0].judges[1].id), ["sumi", "maki", "samechan", "sumi"]);
  assert.deepEqual([0, 1, 2, 3].map(c => judgeEntries(rivalsForRound(c)[0])[1].role), ["ゲスト", "ゲスト", "ゲスト", "ゲスト"]);
  // みんとの二番席ゲストは凛想→スティーブ→ひよりの順で周回交代する（ひよりも本編登場キャラのためゲスト席）。
  assert.deepEqual([0, 1, 2, 3].map(c => rivalsForRound(c)[3].judges[1].id), ["rio", "steve", "hiyori", "rio"]);
  assert.deepEqual([0, 1, 2, 3].map(c => judgeEntries(rivalsForRound(c)[3])[1].role), ["ゲスト", "ゲスト", "ゲスト", "ゲスト"]);
  const finalEntries = judgeEntries(FINAL);
  assert.equal(finalEntries.length, 4);
  assert(finalEntries.every(e => e.role === "店主" && !e.silhouette && e.preference && e.portrait.includes(`face_${e.id}.webp`)));
  assert.equal(defaultJudgeSeat(FINAL), 0);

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
  peekPage.document.hidden = false;
  peekPage.document.dispatchEvent(new Event("visibilitychange"));
  peekClock += 4000;
  peekTimer.checkpoint();
  assert.equal(peekRun.elapsedMs, 3000, "チラ見中・タブ復帰中も時間は進まない");
  peekTimer.setPaused(false);
  peekClock += 2500;
  peekTimer.checkpoint();
  assert.equal(peekRun.elapsedMs, 5500, "閉じた後から計測を再開する");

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
