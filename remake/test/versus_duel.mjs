// #6148　席順と一台だけで再現できること。攻略の進行や端末に依存しない。
import assert from "node:assert/strict";
import { img, useManifest } from "../js/core/data.js";
import { imagePath, imgFileUrl } from "../js/core/img-file.js";
import { TOOL_SKINS } from "../js/core/tool-skins.js";
import { useVersusGear } from "../js/versus/gear-art.js";
import { rivalTools } from "../js/versus/duel-tools.js";
import { waterResistance } from "../js/craft/water.js";
import { LEAF_TASTES, RIVALS, awardCoins, favoriteTaste, freshProgress, judge, loadProgress, nextRound, saveProgress } from "../js/versus/rules.js";
import { createPlayTimer } from "../js/versus/timer.js";
import { pullGacha, reserveDraw } from "../js/versus/gacha-draw.js";
import { duelVenue, validBench, withSeat } from "../js/versus/duel-panel.js";
import { compareEntries, compareGhost, flavorEdge, ghostBoost, ghostVenue, isDuelEntry, makeCpuEntry } from "../js/versus/duel-rules.js";
import { SPECIALTIES, STAGE_CAST } from "../js/versus/roster.js";
import { ghostUrl, readGhost } from "../js/versus/ghost-link.js";
import { nextGhostSeries, nextSeries, scoreSeries, seriesWinner, startingSeries } from "../js/versus/duel-series.js";

const [naru, , adam] = RIVALS;
const entry = (score, mix = { chocolate: 12 }, feel = "重い") => ({
  mix, feel, score, failed: false, equipment: { bowl: "hagal_80beat", hms: "tanukish_lid" },
  steps: { water: 100, pack: null, holes: score, heat: score, steam: score, pull: score },
});
const sweet = entry(74), floral = entry(81, { rose: 12 });
const arcade = freshProgress();
const before = judge(naru, arcade, sweet);

// 同キャラでも配合で逆転でき、同じ二台のまま店を変えると過半数も変わる。
const match = compareEntries(naru, sweet, floral);
assert.equal(match.winner, 0);
assert.deepEqual(match.votes.map(v => v.side), [0, 1, 0]);
assert.match(match.votes[0].reason, /味/);
assert.equal(compareEntries(adam, sweet, floral).winner, 1);
assert.equal(compareEntries(naru, sweet, entry(74, sweet.mix, "軽い")).winner, 0);

// 部屋で渡すのは席の番号だけ。どの店のどの番号でも、主流の二人と別の味の一人が重ならずに座り、票を入れられる。
const benches = Array.from({ length: 1000 }, (_, i) => String(i).padStart(3, "0")).filter(validBench);
assert.equal(benches.length, 120);
for (const { id: shop } of [...RIVALS, ...STAGE_CAST]) {
  const met = new Set();
  for (const bench of benches) {
    const venue = duelVenue({ shop, bench }), [a, b, c] = venue.judges;
    assert.equal(new Set(venue.judges.map(g => g.name)).size, 3);
    assert.deepEqual([favoriteTaste(c), c.feel], [favoriteTaste(a), a.feel]);
    assert.notEqual(favoriteTaste(b), favoriteTaste(a));
    assert(venue.judges.every(g => g.comment && LEAF_TASTES[g.flavor]));
    assert(compareEntries(venue, sweet, floral).votes.every(v => v.side !== undefined));
    for (const guest of venue.judges) met.add(guest.name);
  }
  assert.equal(met.size, 10);
}

// チョコ対ローズの味・好物の差はAが12.8点、Cが7.2点。10点差で逆転、14点差なら全票。
assert.deepEqual(compareEntries(naru, sweet, entry(84, floral.mix)).votes.map(v => v.side), [0, 1, 1]);
assert.deepEqual(compareEntries(naru, sweet, entry(88, floral.mix)).votes.map(v => v.side), [1, 1, 1]);

// 技術点・配合・吸い感が同じなら、どの工程で稼いでも全店で同票。
for (const rival of RIVALS) {
  const plain = entry(80);
  const draw = compareEntries(rival, plain, plain);
  assert.equal(draw.winner, null);
  assert.deepEqual(draw.votes, rival.judges.map(() => ({ side: null, reason: "甲乙つけがたい" })));
  for (const step of ["holes", "heat", "steam", "pull"]) {
    const cup = entry(80);
    cup.steps[step] = 100;
    assert.deepEqual(compareEntries(rival, cup, plain), draw);
    assert.deepEqual(compareEntries(rival, plain, cup), draw);
    const higher = entry(81);
    const votes = compareEntries(rival, cup, higher).votes;
    assert.deepEqual(votes, rival.judges.map(() => ({ side: 1, reason: "技術点が上" })));
  }
}
const failed = { ...entry(0), failed: true, feel: null };
assert.equal(compareEntries(naru, failed, sweet).winner, 1);
assert.equal(compareEntries(naru, sweet, failed).winner, 0);
assert.equal(compareEntries(naru, failed, failed).winner, null);

// 特別Bの点数は常に1P、2Pの順。見送りは両方を表示し、未提供の場合は採点しない。
const guestVote = (a, b) => compareEntries(withSeat(naru, "balance"), a, b).votes[1];
const half = entry(100, { peach: 6, blueberry: 6 }, "普通");
// チョコ12g・重いは技術7.4点から72%引き、さらに半減した1.036点を最後に丸める。
assert.deepEqual(guestVote(half, sweet).marks, [100, 1]);
assert.equal(guestVote(half, sweet).side, 0);
assert.deepEqual(guestVote(sweet, half).marks, [1, 100]);
assert.equal(guestVote(sweet, half).side, 1);
assert.deepEqual(guestVote(half, half).marks, [100, 100]);
assert.equal(guestVote(half, half).side, null);
assert.equal(guestVote(half, failed).marks, undefined);
assert.equal(compareEntries(naru, half, sweet).votes[1].marks, undefined);

// 挑戦用URLには発行者の一台だけを残す。元の部屋を引き継がず、不完全なリンクでは開戦しない。
{
  const data = { name: "はせあつ👻", icon: "adam", character: "naru", line: 4, reveal: false,
    shop: naru.id, entry: { ...sweet, resistance: waterResistance(.53) } };
  const base = "https://user:pass@example.org/game/versus.html?friends=1#room=ABCD23";
  const url = new URL(ghostUrl({ ...data, opponent: "相手", room: "ABCD23" }, base));
  assert.equal(url.href, "https://example.org/game/versus.html" + url.hash);
  assert.deepEqual(readGhost(url.hash), data);
  const reveal = { ...data, reveal: true, entry: sweet };
  assert.deepEqual(readGhost(new URL(ghostUrl(reveal)).hash), reveal);
  for (const invalid of [{ name: "a\nb" }, { icon: "unknown" }, { line: 5 }, { entry: failed }]) {
    assert.throws(() => ghostUrl({ ...data, ...invalid }), TypeError);
  }
  const fields = JSON.parse(Buffer.from(url.hash.split(".")[1], "base64url").toString());
  fields[6] = { chocolate: 13 };
  const badMix = "#ghost=1." + Buffer.from(JSON.stringify(fields)).toString("base64url");
  for (const bad of ["#room=ABCD23", "#ghost=2.abc", url.hash.slice(0, -1), url.hash + "=", badMix]) {
    assert.equal(readGhost(bad), null);
  }
}

// #6325　ゴーストの1敗だけで本気に切り替える。同じ投稿を何度対戦に使っても補正は積み重ならない。
{
  const ghost = { ...entry(80), resistance: waterResistance(.53) };
  const original = structuredClone(ghost);
  const close = { ...entry(80.3), resistance: ghost.resistance };
  const start = startingSeries(adam.id);
  const first = compareGhost(ghostVenue(adam), close, ghost, [], start);
  assert.equal(ghostBoost(start), .2);
  assert.deepEqual(first.votes.map(v => v.side), [0, 1, 0]);
  assert.match(first.votes[1].reason, /推し/);
  const even = { ...entry(81.2), resistance: ghost.resistance };
  assert.equal(compareGhost(ghostVenue(adam), even, ghost, [], start).votes[1].side, null);
  assert.deepEqual(compareEntries(adam, close, ghost).votes.map(v => v.side), [0, 0, 0]);
  assert.equal(ghostBoost(scoreSeries(start, compareGhost(ghostVenue(adam), failed, ghost, [], start))), .2);
  const serious = nextSeries(scoreSeries(start, first), () => 0);
  assert.equal(ghostBoost(serious), .5);
  const venue = ghostVenue(withSeat(naru, "balance"));
  assert.equal(venue.judges[1].id, naru.judges[1].id);
  const play = cup => compareGhost(venue, cup, ghost, [], serious);
  assert.equal(play(close).winner, 1);
  // 2gでCの好物に届くが、本気の加点と吸い感の差も効く。技術点を0.1ずつ上げて逆転する。
  const cola = (score, grams) => play({ ...entry(score, { chocolate: 12 - grams, cola: grams }), resistance: waterResistance(.54) });
  assert.deepEqual(cola(80, 2).votes.map(v => v.side), [null, 1, 1]);
  const draw = cola(80.1, 2);
  assert.equal(draw.winner, null);
  assert.deepEqual(draw.votes.map(v => v.side), [0, 1, null]);
  assert.equal(cola(80.2, 2).winner, 0);
  // コーラを6gに増やすとBの応援を覆し、同じ80点で敗北から引き分けに変わる。
  assert.deepEqual(cola(80, 6).votes.map(v => v.side), [null, 0, 1]);
  assert.equal(cola(80.1, 6).winner, 0);
  assert.deepEqual(nextSeries(scoreSeries(serious, draw), () => 0), serious);

  // なるの店ではBの応援を味で覆し、同じ「重い」でも水量を1%動かしてAの票を取れる。
  const cup = entry(79.8, { chocolate: 6, cola: 4, mint: 2 });
  assert.deepEqual(play({ ...cup, resistance: waterResistance(.54) }).votes.map(v => v.side), [1, 0, 1]);
  const win = play({ ...cup, resistance: waterResistance(.55) });
  assert.deepEqual(win.votes.map(v => v.side), [0, 0, 1]);
  assert.match(win.votes[0].reason, /吸い感/);
  const decided = scoreSeries(serious, win);
  assert.equal(seriesWinner(decided), 0);
  assert.deepEqual(nextGhostSeries(decided), start);
  assert.equal(ghostBoost(nextGhostSeries(decided)), .2);
  for (const [i, shop] of RIVALS.entries()) {
    const round2 = nextGhostSeries(scoreSeries(startingSeries(shop.id), first));
    const round3 = nextGhostSeries(scoreSeries(round2, play(close)));
    assert.deepEqual(round3.shops, [0, 1, 2].map(n => RIVALS[(i + n) % RIVALS.length].id));
    assert.deepEqual(nextGhostSeries(scoreSeries(round3, draw)), round3);
  }
  assert.deepEqual(ghost, original);
  assert.equal(compareGhost(venue, half, half, [], serious).winner, 1);
  assert.throws(() => compareGhost(venue, close, failed, [], start), TypeError);
  assert.throws(() => compareGhost(venue, close, { ...ghost, score: 101 }, [], start), TypeError);
}

// 得意・苦手は味の判定だけを動かす。得意と苦手の差が半分を超えた分だけ、正負対称。
for (const [id, good, weak] of [
  ["naru", "chocolate", "rose"], ["ageha", "peach", "mint"],
  ["adam", "mint", "chocolate"], ["minto", "mint", "rose"],
  ["dr_charcoal", "chocolate", "peach"], ["mashiro", "rose", "chocolate"],
  ["kumicho", "chocolate", "mint"], ["rio", "rose", "mint"],
  ["ayatori", "rose", "peach"], ["hiyori", "peach", "chocolate"],
  ["kuraudo", "peach", "rose"], ["samechan", "mint", "peach"],
]) {
  assert.equal(flavorEdge(id, { [good]: 12 }), .6);
  assert.equal(flavorEdge(id, { [weak]: 12 }), -.6);
  assert.equal(flavorEdge(id, { [good]: 9, [weak]: 3 }), 0);
  assert.equal(flavorEdge(id, { [good]: 10, [weak]: 2 }), .2);
  assert.equal(flavorEdge(id, { [weak]: 10, [good]: 2 }), -.2);
  assert.equal(flavorEdge(id, {}), 0);
}
assert.equal(flavorEdge("naru", { chocolate: 7, mint: 5 }), .1);
assert.equal(flavorEdge("adam", { chocolate: 7, mint: 5 }), 0);
assert.equal(flavorEdge("adam", { mint: 12 }), .6);
for (const id of ["cola", "midsummer"]) {
  assert.equal(flavorEdge("naru", { [id]: 12 }), 0);
  assert.equal(flavorEdge("adam", { [id]: 12 }), 0);
}
assert.equal(flavorEdge("ageha", { white_gummy_bear: 12 }), 0);
assert.equal(flavorEdge("ageha", { double_apple: 12 }), 0);
// 定番の葉にも箱の印の通りの補正。同じ系統のレモンと差をつけない。
assert.equal(flavorEdge("adam", { double_apple: 10, chocolate: 2 }), 0);
assert.deepEqual(SPECIALTIES.hiyori, ["fruit", "sweet"]);
assert.deepEqual(SPECIALTIES.rio, ["deep", "fresh"]);
assert.deepEqual(SPECIALTIES.mashiro, ["deep", "sweet"]);
assert.deepEqual(SPECIALTIES.ayatori, ["deep", "fruit"]);
assert.deepEqual(SPECIALTIES.kumicho, ["sweet", "fresh"]);
assert.deepEqual(SPECIALTIES.adam, ["fresh", "sweet"]);
assert.deepEqual(SPECIALTIES.dr_charcoal, ["sweet", "fruit"]);
assert.deepEqual(SPECIALTIES.kuraudo, ["fruit", "deep"]);
assert.deepEqual(SPECIALTIES.samechan, ["fresh", "fruit"]);
assert.deepEqual(SPECIALTIES.minto, ["fresh", "deep"]);
assert.equal(flavorEdge("minto", { peach: 12 }), 0);
assert.equal(flavorEdge("minto", { rose: 12 }), -.6);
assert.equal(flavorEdge("hajime", { peach: 12 }), 0);
assert.equal(flavorEdge("hajime", { rose: 12 }), 0);
assert.equal(flavorEdge("samechan", { mint: 12 }), .6);
assert.equal(flavorEdge("dr_charcoal", { chocolate: 12 }), .6);
assert.equal(flavorEdge("dr_charcoal", { peach: 12 }), -.6);
assert.equal(new Set(Object.values(SPECIALTIES).map(pair => pair.join("/"))).size, 12);
for (const character of ["hajime", "dr_charcoal", "naru", "ageha", "adam", "minto", "kuraudo"]) {
  for (let g = 1; g <= 12; g++) {
    const withLeaf = id => flavorEdge(character, { [id]: g, rose: 12 - g });
    assert.equal(withLeaf("double_apple"), withLeaf("lemon"));
  }
}
// 同じ技術点でアダムが他店の専門家にまで勝ち切れた配合。席順によらずみんとが2票を取る。
const pair = [{ character: "adam" }, { character: "minto" }];
const apple = entry(80, { lemon: 2, double_apple: 10 }, "軽い");
const fresh = entry(80, { lemon: 2, mint: 10 }, "軽い");
assert.equal(compareEntries(RIVALS[3], apple, fresh, pair).winner, 1);
assert.equal(compareEntries(RIVALS[3], fresh, apple, [...pair].reverse()).winner, 0);
// 票が動く境目（差0.05点）は切り上げる。席を入れ替えても同じ人に同じ票が入る。
for (const [score, winner] of [[80.72, 0], [80.725, 0], [80.73, null]]) {
  const chars = [{ character: "minto" }, { character: "hajime" }];
  const a = entry(80, { peach: 12 }), b = entry(score, { blueberry: 3, mint: 9 }, "軽い");
  const forward = compareEntries(RIVALS[1], a, b, chars);
  const reverse = compareEntries(RIVALS[1], b, a, [...chars].reverse());
  assert.equal(forward.winner, winner);
  assert.equal(reverse.winner, winner == null ? null : 1 - winner);
  assert.deepEqual(reverse.votes, forward.votes.map(({ side, reason }) => ({ side: side == null ? null : 1 - side, reason })));
}
const seats = [{ character: "naru" }, { character: "adam" }];
assert.deepEqual(compareEntries(naru, sweet, floral, [{ character: "hajime" }, { character: "dr_charcoal" }]), match);
assert.equal(compareEntries(naru, sweet, sweet, seats).winner, 0);
assert.equal(compareEntries(naru, sweet, sweet, [...seats].reverse()).winner, 1);
assert.equal(compareEntries(naru, sweet, entry(75.2), seats).winner, null);
assert.equal(compareEntries(naru, sweet, entry(75.3), seats).winner, 1);
assert.equal(compareEntries(naru, failed, sweet, seats).winner, 1);
assert.equal(sweet.score, 74);

// サーバーで受け取った一台に、補正・例外の配合・存在しない機材を混ぜさせない。
const six = { lemon: 2, rose: 2, vanilla: 2, white_gummy_bear: 2, double_apple: 2, mint: 2 };
assert.ok(isDuelEntry(entry(74, six)));
// 重い中でも、同じ台の吸い感を変えるとAとCの票が分かれる。旧版の提出は区間の中央。
const heavier = { ...sweet, resistance: 1.25 };
assert.deepEqual(compareEntries(naru, heavier, sweet).votes.map(v => v.side), [0, null, 1]);
assert.deepEqual(compareEntries(naru, heavier, { ...sweet, resistance: 1 }).votes, compareEntries(naru, heavier, sweet).votes);
const bad = [
  { relief: 90 }, { score: 100 }, { score: -1 }, { score: NaN }, { failed: 0 }, { failed: true },
  { resistance: 0 }, { resistance: 1.51 }, { resistance: null }, { resistance: NaN },
  { feel: null }, { feel: "重め" }, { mix: null }, { mix: [] }, { mix: { cola: 11 } }, { mix: { cola: 13 } },
  { mix: { mint: 6.5, cola: 5.5 } }, { mix: { cola: 12, rose: 0 } }, { mix: { rose: "12" } },
  { mix: { ...six, lemon: 1, cola: 1 } },
  { mix: { ["__proto__"]: 12 } }, { mix: { constructor: 12 } }, { mix: Object.create({ cola: 12 }) },
  { equipment: { ...sweet.equipment, hms: "lotos_hagal" } }, { equipment: { ...sweet.equipment, extra: 1 } },
  { steps: { ...sweet.steps, heat: Infinity } }, { steps: { ...sweet.steps, pull: null } },
  { steps: { ...sweet.steps, steam: -1 } }, { steps: { ...sweet.steps, adjust: 100 } },
];
for (const patch of bad) assert.equal(isDuelEntry({ ...sweet, ...patch }), false, JSON.stringify(patch));
for (const v of [null, [], undefined, {}, { ...failed, score: 50 }]) assert.equal(isDuelEntry(v), false);
assert.throws(() => compareEntries(naru, { ...sweet, relief: 1 }, floral), TypeError);

// キャラの特徴と難易度。全店舗で同じ一台の鏡合わせ・左右交換・送受信が同じ判定になる。
assert.ok(makeCpuEntry("ageha", "easy", naru, () => 0).failed);
assert.equal(makeCpuEntry("dr_charcoal", "normal", naru, () => .5).steps.heat, 82);
for (const rival of RIVALS) {
  for (const id of ["naru", "ageha", "adam", "minto", "kuraudo", "dr_charcoal", "hajime", "rio", "samechan", "hiyori", "mashiro", "kumicho", "ayatori"]) {
    const scores = ["easy", "normal", "hard"].map(level => {
      const cup = makeCpuEntry(id, level, rival, () => .5);
      assert.ok(isDuelEntry(cup));
      if (id === "adam") assert.ok(cup.mix.double_apple >= 1);
      const copy = JSON.parse(JSON.stringify(cup));
      assert.equal(compareEntries(rival, cup, copy).winner, null);
      const a = compareEntries(rival, cup, sweet), b = compareEntries(rival, sweet, copy);
      const swap = side => side === null ? null : 1 - side;
      assert.equal(a.winner, swap(b.winner));
      assert.deepEqual(a.votes, b.votes.map(v => ({ ...v, side: swap(v.side) })));
      return cup.score;
    });
    assert.ok(scores[0] < scores[1] && scores[1] < scores[2]);
  }
}
assert.deepEqual(arcade, freshProgress());
assert.deepEqual(judge(naru, arcade, sweet), before);

// 勝利と90点以上が重なっても合計2枚。敗北・引き分けでも1枚は持ち帰る。
{
  assert.equal(awardCoins(arcade, { won: false, score: 89.9 }).earned, 1);
  assert.equal(awardCoins(arcade, { won: false, score: 90 }).earned, 2);
  assert.equal(awardCoins(arcade, { won: true, score: 99 }).earned, 2);
  const memory = new Map();
  const previous = globalThis.localStorage;
  globalThis.localStorage = { getItem: k => memory.get(k), setItem: (k, v) => memory.set(k, v) };
  try {
    const page = { document: { addEventListener() {} }, addEventListener() {} };
    let run = { ...freshProgress(), challenger: "naru", losses: 1, elapsedMs: 2300 };
    saveProgress(run);
    const old = run;
    const timer = createPlayTimer(() => run, page);
    const cpu = { side: 0, entries: [entry(70), entry(95)], result: { winner: 1 } };
    run = (await timer.rewardDuel(cpu)).progress;
    assert.deepEqual(loadProgress(), { ...old, coins: 1 });
    const room = { ...cpu, friend: true, code: "ABCD23", side: 1, round: 1 };
    run = (await timer.rewardDuel(room)).progress;
    assert.equal(run.coins, 3);
    const stale = createPlayTimer(() => old, page);
    assert.equal(await stale.save(old), null, "古いタブから残高を巻き戻せない");
    assert.deepEqual(stale.atTitle(), run);
    assert.equal((await stale.rewardDuel(room)).earned, 0, "開票済みの部屋に戻っても二重取りできない");
    const next = { ...room, round: 2, entries: [entry(72), entry(72)], result: { winner: null } };
    run = (await timer.rewardDuel(next)).progress;
    assert.equal(run.coins, 4);
    assert.equal(loadProgress().coins, 4);
    run = nextRound(run);
    saveProgress(run);
    assert.equal((await timer.rewardDuel(next)).earned, 0, "周回をまたいで受取済み");
    assert.equal((await timer.rewardDuel(cpu)).progress.coins, 5, "同じ相手とのCPU再戦も対象");
    const reopened = { ...room, receipt: "a".repeat(32) };
    run = (await timer.rewardDuel(reopened)).progress;
    assert.equal(run.coins, 7, "合言葉・席・ラウンドが同じ新しい部屋にも付与");
    assert.equal((await timer.rewardDuel(reopened)).earned, 0);
    assert.equal((await timer.rewardDuel({ ...reopened, receipt: "b".repeat(32) })).earned, 2);

    // 対戦報酬で同じくじを同時に引く。保存結果の通知がまだ届かないタブからは引けない。
    const held = new Set();
    const locks = { async request(name, options, fn) {
      assert.equal(options.ifAvailable, true);
      if (held.has(name)) return fn(null);
      held.add(name);
      try { return await fn({ name }); } finally { held.delete(name); }
    } };
    run = { ...loadProgress(), gachaTutorial: true };
    saveProgress(run);
    const release = await reserveDraw(run, locks);
    const draw = pullGacha(run, { random: () => 0 });
    assert.equal(await timer.save(draw.progress), true);
    assert.equal(await reserveDraw({ ...run }, locks), null);
    assert.equal(loadProgress().coins, run.coins - 1);
    // 反映済みのタブで次の一枚を引く権利は、前のカードを表示中でも確保できる。
    const nextRelease = await reserveDraw(loadProgress(), locks);
    nextRelease();
    release();
    await Promise.resolve();
    assert.equal(held.size, 0);
  } finally {
    if (previous === undefined) delete globalThis.localStorage;
    else globalThis.localStorage = previous;
  }
}

// モジュールを読むだけでは本編・タイトルの画像を変えない。試合中も対象外の絵はそのまま。
const model = "ui/served/served_stand_custom_ruby.webp";
const original = "img/" + model;
const dots = "img/ui/versus/dot/equipment/";
assert.equal(imagePath(original), original);
assert.ok(imgFileUrl(model).endsWith("/" + original));
const red = TOOL_SKINS.ruby.base;
const png = model.replace(/\.webp$/, ".png");
const manifest = { webp: [png] };
useManifest(manifest);
assert.equal(img(png), original);
useManifest(manifest, useVersusGear());
assert.equal(img(png), dots + model);
useManifest(manifest);
assert.equal(img(png), original);
assert.equal(imagePath(original), dots + model);
assert.ok(imgFileUrl(model).endsWith("/" + dots + model));
assert.equal(imagePath("img/ui/versus/logo.svg"), "img/ui/versus/logo.svg");
const tools = rivalTools("adam");
assert.equal(tools.rig.model, "stand_custom_ruby");
assert.equal(tools.hose.base, "#63b339");
assert.equal(tools.tongs.base, red);
assert.equal(TOOL_SKINS.ruby.base, red);
assert.equal(tools.mouthpiece.rest, dots + "mouthpieces/rest/bond_adam_a.webp");
console.log("水煙VS 対戦モードの比較審査・引き分け・提出記録・攻略の分離 OK");
