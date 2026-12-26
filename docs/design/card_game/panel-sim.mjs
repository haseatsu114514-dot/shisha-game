// node docs/design/card_game/panel-sim.mjs [試合数] [seed] [--compare-echo] [--same-best] [--standard]
// 率はすべて百分率。席は実勝率、リーダー・対面・専属・甘味の技・配合×専属は引分を半勝で集計する。
import { SWEET_TRICKS } from "../../../remake/js/minigames/ichidai-cards.js";
import {
  act, adjustLimit, CARDS, choose, createMatch, echoTarget, LEADERS, moves, nextRound, preview, ROUND_LIMIT,
} from "../../../remake/js/minigames/ichidai-blend.js";
import {
  expectedTaste, mixes, panelFor, recommend, recommendSupport, stockFor, supports,
} from "../../../remake/js/minigames/ichidai-panel.js";

const args = process.argv.slice(2);
const compareEcho = args.includes("--compare-echo");
const sameBest = args.includes("--same-best");
const level = args.includes("--standard") ? 1 : 2;
const flags = ["--compare-echo", "--same-best", "--standard"];
const [n = 36000, seed = 123456789, ...extra] = args.filter(arg => !flags.includes(arg)).map(Number);
if (!Number.isSafeInteger(n) || n <= 0 || seed !== (seed >>> 0) || extra.length) {
  throw new Error("試合数は正の整数、seed は 0〜4294967295。オプションは " + flags.join("、"));
}
let state = seed;
const random = () => (state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 2**32;
const pick = list => list[Math.floor(random() * list.length)];
const percent = (value, total) => total ? 100 * value / total : null;
const counts = keys => Object.fromEntries(keys.map(k => [k, 0]));
const row = () => ({ seats: 0, wins: 0, draws: 0 });
function record(stats, result, side) {
  stats.seats++;
  stats.draws += Number(result === 2);
  stats.wins += result === 2 ? 0.5 : Number(result === side);
}

// 同じ客・配札で、推薦による配合のばらつきを除いても熱で味点差がつくか。
function prepare(panel, hero, foe) {
  const stock = stockFor(random);
  if (!sameBest) return [hero,foe].map(id => recommend(panel,random,stock,id));
  const options = mixes.filter(m => m.every(k => stock.includes(k)));
  const values = options.map(m => expectedTaste(panel,m));
  const mix = pick(options.filter((_,i) => values[i] === Math.max(...values)));
  const own = recommendSupport(mix,hero,random);
  random(); // 通常なら相手の配合抽選で使う乱数。以降の乱数列を揃える。
  return [{ stock, mix, support: own }, { stock, mix, support: recommendSupport(mix,foe,random) }];
}

const ids = Object.keys(LEADERS);
const leaders = {}, matchups = {}, supportStats = {}, combos = {};
for (const id of ids) {
  leaders[id] = row();
  for (const opponent of ids) if (id !== opponent) matchups[id + "/" + opponent] = row();
}
for (const id of Object.keys(supports)) supportStats[id] = { ...row(), activations: 0 };
// 既存の抽選列を変えずに、自分と相手の甘味の技を全組み合わせで均等に回す。
const loadouts = SWEET_TRICKS.flatMap(a => SWEET_TRICKS.map(b => [a,b]));
const trickStats = Object.fromEntries(SWEET_TRICKS.map(id => [id, row()]));
const leaves = counts([...new Set(mixes.flat())]), staff = counts(Object.keys(supports));
const pairs = counts(mixes), wins = [0, 0, 0], plays = counts(Object.keys(CARDS));
const tasteGap = { tied: 0, higherWins: 0, absTotal: 0, sameMixDifferent: 0 };
let sameMix = 0, turns = 0, stuck = 0, flips = 0, rescues = 0;
let openings = 0, echo = 0, skills = 0, taste = 0, draw = 0;
let secondPlays = 0, possible = 0, hits = 0, changed = 0;
let sealed = 0, bypassAttempts = 0, bypassHits = 0;
let markerChecks = 0, markerErrors = 0;

for (let i = 0; i < n; i++) {
  const panel = panelFor(random), hero = pick(ids), foe = pick(ids.filter(k => k !== hero));
  const recipes = prepare(panel,hero,foe);
  const tricks = loadouts[i % loadouts.length];
  const g = createMatch({ hero, foe, recipes, panel, tricks, seed: random() * 2**32, level });
  const flavor = [0, 0], activated = [0, 0];
  const lead = () => g.players[0].total - g.players[1].total;
  let mid;
  while (g.winner === null) {
    if (g.review) {
      if (g.round === 2) mid = lead();
      nextRound(g);
    }
    const actions = moves(g);
    if (!actions.length) { stuck++; break; }
    const actor = g.players[g.turn];
    const limit = adjustLimit(g);
    if (actions.every(m => Math.abs(m.heat - actor.heat) > limit)) rescues++;
    const move = choose(g);
    let bypass = false;
    if (actor.plays.length === 1) {
      secondPlays++;
      // 相手の初手が技である組を、封じ成立とサメちゃんの突破機会に分ける。
      const rival = g.players[1 - g.turn];
      if (CARDS[rival.plays[0].id].kind === "trick") {
        bypass = actor.recipe.support === "samechan";
        if (bypass) bypassAttempts++;
        else sealed++;
      }
      const target = echoTarget(g);
      if (compareEcho) {
        // 未選択時と各札の選択時の印を、全合法手の実際の得点予告と照合する。
        const scoring = actions.filter(m => preview(g,m).echo > 0);
        const heat = rival.plays[0].after;
        markerChecks += 1 + actor.hand.length;
        markerErrors += Number(target !== (scoring.length ? heat : null));
        actor.hand.forEach((_,i) => {
          const expected = scoring.some(m => m.index === i) ? heat : null;
          markerErrors += Number(echoTarget(g,i) !== expected);
        });
      }
      if (target !== null) {
        possible++;
        // 乱数や局面を進めず、同じ手札で追熱点だけを評価から外した場合と比較する。
        if (compareEcho) {
          const other = choose(g, { ignoreEcho: true });
          if (other.index !== move.index || other.heat !== move.heat) changed++;
        }
      }
    }
    const r = act(g, move);
    plays[r.id]++;
    flavor[r.side] += r.taste;
    activated[r.side] += Number(r.support > 0);
    hits += Number(r.echo > 0);
    if (bypass && r.echo > 0) bypassHits++;
    openings += r.opening;
    echo += r.echo;
    skills += r.support;
    taste += r.taste;
    draw += r.draw;
    turns++;
  }
  if (g.winner === null) continue;
  wins[g.winner]++;
  if (mid * lead() < 0) flips++;
  const gap = flavor[0] - flavor[1];
  tasteGap.absTotal += Math.abs(gap);
  if (gap === 0) tasteGap.tied++;
  if (gap * lead() > 0) tasteGap.higherWins++;
  const keys = recipes.map(({ mix }) => Object.hasOwn(pairs, mix) ? mix.join() : [...mix].reverse().join());
  if (keys[0] === keys[1]) {
    sameMix++;
    tasteGap.sameMixDifferent += Number(gap !== 0);
  }
  recipes.forEach(({ mix, support }, side) => {
    const id = g.players[side].id, opponent = g.players[1 - side].id;
    mix.forEach(k => leaves[k]++);
    staff[support]++;
    pairs[keys[side]]++;
    // 同じ技どうしは必ず半勝ずつになる。異なる技の直接対決だけで比較する。
    if (tricks[0] !== tricks[1]) record(trickStats[tricks[side]], g.winner, side);
    record(leaders[id], g.winner, side);
    record(matchups[id + "/" + opponent], g.winner, side);
    record(supportStats[support], g.winner, side);
    supportStats[support].activations += activated[side];
    record(combos[keys[side] + "," + support] ??= row(), g.winner, side);
  });
}

const completed = wins[0] + wins[1] + wins[2];
for (const table of [leaders, matchups, supportStats, trickStats, combos]) {
  for (const stats of Object.values(table)) {
    stats.rate = percent(stats.wins, stats.seats);
    if (table !== matchups && table !== trickStats) stats.adoption = percent(stats.seats, completed * 2);
  }
}
for (const stats of Object.values(supportStats)) {
  stats.activationRate = percent(stats.activations, stats.seats * ROUND_LIMIT);
}
const ranked = Object.entries(combos).filter(([, r]) => r.seats >= 500).sort((a, b) => b[1].rate - a[1].rate);
// 仕込める配合×専属の全候補を分母にし、一度も抽選されなかった組も数える。
const eligible = mixes.reduce((n,mix) => n + Object.values(supports).filter(s => mix.includes(s.leaf)).length, 0);
const coverage = { eligible, sampled: Object.keys(combos).length, atLeast500: ranked.length };
const seatRates = wins.slice(0, 2).map(w => percent(w, completed));
const balanced = rate => rate >= 45 && rate <= 55;
const spread = data => {
  const values = Object.values(data);
  return Math.min(...values) > 0 && Math.max(...values) <= 2 * values.reduce((a, b) => a + b, 0) / values.length;
};
const checks = {
  seats: seatRates.every(balanced),
  leaders: Object.values(leaders).every(r => balanced(r.rate)),
  matchups: Object.values(matchups).every(r => balanced(r.rate)),
  tricks: Object.values(trickStats).every(r => balanced(r.rate)),
  supports: Object.values(supportStats).every(r => balanced(r.rate)),
  // 通常の推薦で味点差が出た割合の目安。同配合固定では熱の効果だけを観測する。
  ...(!sameBest && { taste: completed > 0 && tasteGap.tied <= completed / 2 }),
  combos: ranked.length ? ranked[0][1].rate <= 60 && ranked.at(-1)[1].rate >= 40 : null,
  turns: turns === n * 20, stuck: stuck === 0, flips: flips >= n * 0.1,
  leaves: spread(leaves), staff: spread(staff), pairs: spread(pairs),
  allPlayed: Object.values(plays).every(count => count > 0),
  ...(compareEcho && { markers: markerChecks === n * 50 && markerErrors === 0 }),
};
tasteGap.different = completed - tasteGap.tied;
tasteGap.meanAbsolute = completed ? tasteGap.absTotal / completed : null;
tasteGap.sameMixDifferentRate = percent(tasteGap.sameMixDifferent, sameMix);
const echoStats = {
  secondPlays, possible, hits, sealed, bypassAttempts, bypassHits,
  possibleRate: percent(possible, secondPlays), hitRate: percent(hits, possible),
  ...(compareEcho && { changed, changeRate: percent(changed, possible), markerChecks, markerErrors }),
};
console.log(JSON.stringify({
  n, seed, level, sameBest, completed, wins, seatRates, turns: turns/n, stuck, stuckRate: percent(stuck, turns + stuck),
  rescues, flips, flipRate: percent(flips, completed), openings, echo, skills, taste, draw,
  sameMix, sameMixRate: percent(sameMix, completed), tasteGap, echoStats, checks,
  leaves, staff, pairs, plays, leaders, matchups, supportStats,
  trickStats, coverage, top: ranked[0], bottom: ranked.at(-1), combos,
}));
