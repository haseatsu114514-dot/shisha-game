/** SPEC 8.2: offline Chapter 1 tournament sampler. Run with `node remake/tools/balance/measure.mjs --board --n 200 --seed 1`.
 * `--levels 1,9,20` runs the live automatic builds with the same loadout, mastery and seeds.
 * `--votes sakurai` scores the same plays with the trial Sakurai-style votes (SKR04); `--aim attack` makes the player aim
 * the serve and each adjustment at the attack band (same input error), so overshooting costs points as in the game.
 * `--chapter 2` plays the same operation model in the Chapter 2 prefectural final (supplied strawberry and mint)
 * and casts the real Chapter 2 votes after the same steps as ch2-tournament.js (VOTE_BOUNDARIES / partialQuality).
 * `--chapter 3` does the same for the national final (supplied chocolate and mint, ch3-tournament.js: seeded
 * tasting order, first cycle so the NG+ lift is 0).
 * `--chapter 4` plays the world final with a plan leaf (peach and mint) through the real ch4-tournament-state.js
 * step functions (start → begin/finish for every step), so judge weights, the rival curve and the result are the game's own.
 * `--chapter 5` makes the exhibition's second cup with the supplied double apple 12g (leaf mastery Lv.2, neutral water,
 * the same foil-free rig) and scores the match using the production first- and second-cup votes.
 * `--assist 1|2` plays every run with that retry-assist level (WIN13: 1 = イージー after the first loss, 2 = ベリーイージー after six), through the
 * same skill.cappedSlow / skill.window the bench uses; the steam dodge easing is not modelled (hits use the same input).
 * Chapters 1–4 use their regulation weight and tasting time, water level and draw preference. `--craft-ranks` also models post-hit recovery and extra draws.
 * `--board --specialists` adds three legal 14 white + 2 colored builds focused on stage, heat or gauge.
 * It also brackets K21 with an identical mixed build, never triggering it (ringOff) or always triggering it (ringOn).
 * `--preparation good|great|review` sets the recorded rehearsal or eve choice for chapters 1–4.
 * `--profile C2` selects a single development profile for repeated comparisons.
 * Chapters 2–4 play the current final-only votes (FVO: every judge ranks the four cups once at the end);
 * `--mid-votes` replays the older per-round votes that saves started before 2026-12-12 keep.
 * Uses the game's mix, heat, steam, temperature and final scoring. The Gaussian input
 * model is an explicit approximation of human operation, not a frame simulation.
 */
import fs from 'node:fs';
import crypto from 'node:crypto';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';

const mode = process.argv.includes('--star') ? 'star' : 'step';
const boardMode = process.argv.includes('--board');
const option = (name, fallback) => {
  const index = process.argv.indexOf(name);
  return index < 0 ? fallback : Number(process.argv[index + 1]);
};
const samples = option('--n', 1000);
const textOption = (name, fallback) => { const index = process.argv.indexOf(name); return index < 0 ? fallback : process.argv[index + 1]; };
const levels = textOption('--levels', '').split(',').filter(Boolean).map(Number);
assert(levels.every(n => Number.isInteger(n) && n >= 1 && n <= 99) && !(levels.length && boardMode));
const voteStyle = textOption('--votes', 'classic');
const aim = textOption('--aim', 'center');
assert(['classic', 'sakurai'].includes(voteStyle), '--votes must be classic or sakurai');
assert(['center', 'attack'].includes(aim), '--aim must be center or attack');
assert(!(aim === 'attack' && voteStyle !== 'sakurai'), '--aim attack needs --votes sakurai');
const seedStart = option('--seed', 1);
const chapter = option('--chapter', 1);
assert([1, 2, 3, 4, 5].includes(chapter), '--chapter must be 1 through 5');
assert(!(chapter !== 1 && voteStyle !== 'classic'), '--votes sakurai is Chapter 1 only');
// 2026-12-12 FVO: new matches decide every vote at the final evaluation. `--mid-votes` replays the older per-round votes.
const finalOnly = !process.argv.includes('--mid-votes');
const preparation = textOption('--preparation', 'none');
assert(['none','good','great','review'].includes(preparation) && (chapter < 5 || preparation === 'none'));
const assistLevel = option('--assist', 0);
assert(Number.isInteger(assistLevel) && assistLevel >= 0 && assistLevel <= 2, '--assist must be 0, 1 or 2');
assert(Number.isSafeInteger(samples) && samples > 0, '--n must be a positive integer');
assert(Number.isSafeInteger(seedStart) && seedStart > 0, '--seed must be a positive integer');
assert(!(boardMode && mode === 'star'), '--board uses production ten-step rules');
// Default uses the production ten-step calculation unchanged. --star is only a legacy
// comparison of tier01; the loader changes that export in memory, never the game files.
if (mode === 'star') registerHooks({ load(url, context, nextLoad) {
  const loaded = nextLoad(url, context);
  if (!url.endsWith('/core/stats.js')) return loaded;
  const source = String(loaded.source);
  const current = 'return (step(key, matchStats) - 1) / 9;';
  assert.equal(source.split(current).length, 2, 'tier01 source changed: update the legacy comparison');
  return { ...loaded, source: source.replace(current, 'return (star(key) - 1) / 4;') };
}});

globalThis.document = { addEventListener() {} };
globalThis.window = {};
const storage = new Map();
globalThis.localStorage = {getItem:key=>storage.get(key)??null,setItem:(key,value)=>storage.set(key,String(value)),removeItem:key=>storage.delete(key)};
Math.random = () => { throw Error('unseeded random draw'); };
const root = new URL('.', import.meta.url);
const dataRoot = new URL('../../../data/', import.meta.url);
const plan = JSON.parse(fs.readFileSync(new URL('plan.json', root)));
const [{DB}, stateModule, score, steps, thermal, conditions, heat, common, statsModule, holes, heart, condition, mastery, leaf] = await Promise.all([
  '../../js/core/data.js','../../js/core/state.js','../../js/craft/score.js','../../js/craft/steps.js',
  '../../js/craft/temperature-model.js','../../js/craft/conditions.js','../../js/craft/heat_logic.js',
  '../../js/craft/common.js','../../js/core/stats.js','../../js/craft/holes_logic.js',
  '../../js/craft/steam-heart.js','../../js/core/condition.js','../../js/core/flavor-mastery.js',
  '../../js/craft/flavor-life.js',
].map(p => import(p)));
for (const name of ['flavors','equipment','recipes']) {
  const data = JSON.parse(fs.readFileSync(new URL(`${name}.json`, dataRoot)));
  DB[name] = data[name];
}
DB.flavorById = Object.fromEntries(DB.flavors.map(x => [x.id,x]));
DB.equipById = Object.fromEntries(DB.equipment.map(x => [x.id,x]));
const keys = ['technique','sense','guts','charm','insight'];
const profiles = { C1:[1,1,1,1,1], C2:[3,3,2,2,3], C3:[5,5,1,1,4], C4:[5,5,2,1,5], C3cap4:[4,4,1,1,4] };
const growth = await import('../../js/core/growth.js');
const board = await import('../../js/core/growth-board.js');
const { growthRules } = await import('../../js/core/growth-mode.js');
const { growthCritical, SKILL_TUNING, settleGrowthPhase } = await import('../../js/core/growth-effects.js');
if (boardMode) growthRules.mode = 'board';
const steam = await import('../../js/craft/steam.js');
const { steamDodgeSeconds } = await import('../../js/craft/steam-time.js');
const { drawRivalForm } = await import('../../js/chapters/tournament-ballot.js');
const ch1Votes = await import('../../js/craft/ch1-votes.js');
const attackBand = await import('../../js/craft/attack-band.js');
const mixImpression = await import('../../js/craft/mix-impression.js');
const ch2Votes = await import('../../js/chapters/ch2-tournament-state.js');
const ch3Votes = await import('../../js/chapters/ch3-tournament-state.js');
const ch4State = await import('../../js/chapters/ch4-tournament-state.js');
const { naruTastingCategory } = await import('../../js/craft/naru-tasting.js');
const ch5Votes = chapter===5 ? await import('../../js/chapters/ch5-progress.js') : null;
const { formatForChapter, careRounds, bowlCapacity, lastBallot } = await import('../../js/craft/tournament-format.js');
// 途中投票を使う旧保存は従来の12g・調整2回。第5章の単体12gは独自の規定。
const format = finalOnly || chapter === 1 ? formatForChapter(chapter) : null;
const rankBalance = process.argv.includes("--craft-ranks");
const { WATER, evaluateWater } = await import('../../js/craft/water.js');
// Central Chapter 1 model before tournament/clear/breadth rewards: about Lv.9, 16 fire.
// These are deterministic examples of legal allocations, not an optimized build search.
const boardBuilds = {};
for (const level of levels) {
  const s = stateModule.setState({ cycle: 1, chapter, flags: {}, affinity: {}, owned: [] });
  const g = growth.ensureGrowth(s);
  g.level = level;
  g.xp = g.settledXp = growth.totalExpFor(level);
  boardBuilds['Lv'+level] = structuredClone(growth.ensureGrowth(s));
  profiles['Lv'+level] = profiles.C1;
}
if (boardMode) {
  growth.setGrowthPreview(true);
  for (const [id, focus, targets] of [['D0',null,[]],['DB','body',['K03']],['DS','sense',['K06']],['DW','wisdom',['K01']],['DM',null,['K06','K01']]]) {
    const s=stateModule.setState({cycle:1,chapter:1,day:14,slot:0,phase:'daily',stats:Object.fromEntries(keys.map(key=>[key,10])),
      flags:{},affinity:{},story:{},met:{},stamina:100}),g=growth.ensureGrowth();
    g.level=9;g.xp=g.settledXp=growth.totalExpFor(9);g.earned=16;g.hidane.any=16;
    for (const target of targets) {
      const path=board.pathTo(target,new Set(g.nodes)).path;
      assert(path.every(nodeId=>board.NODE_BY_ID[nodeId].ring<=1));
      assert.equal(board.commitPending(path).length,path.length,`legal target path ${id}/${target}`);
    }
    if(id!=='D0') for(let guard=0;guard<16;guard++) {
      const view=board.replay(g,[],s);
      // 盤は章で閉じない（SBD159）。比べられるよう、今までどおり第1章向けの近くの帯（ring 1）だけで組む
      const choices=board.NODES.filter(n=>n.kind==='stat'&&!n.peak&&n.ring<=1&&board.nodeStatus(n,g,view,s)==='available');
      choices.sort((a,b)=> {
        if(focus) return Number(b.board===focus)-Number(a.board===focus)||a.id.localeCompare(b.id);
        const count=key=>g.nodes.filter(nodeId=>board.NODE_BY_ID[nodeId]?.board===key).length;
        return count(a.board)-count(b.board)||a.id.localeCompare(b.id);
      });
      if(!choices.length) break;
      assert.equal(board.commitPending([choices[0].id]).length,1);
    }
    const spent=Object.values(g.paid).flatMap(pay=>Object.values(pay)).reduce((a,b)=>a+b,0);
    assert.equal(spent+growth.hidaneTotal(g),16);assert(spent<=16);
    assert.equal(new Set(g.nodes).size,g.nodes.length);assert(g.nodes.every(nodeId=>board.NODE_BY_ID[nodeId].ring<=1));
    assert.deepEqual(s.stats,Object.fromEntries(keys.map(key=>[key,10])));
    assert.equal(s.stamina,100);assert.equal(s.day,14);assert.equal(s.slot,0);
    boardBuilds[id]=structuredClone(g);profiles[id]=[1,1,1,1,1];
  }
}
// 章による制限のない現行の盤で、同額を一つの盤に寄せたときも検査する。
// 3盤の比較は能力と色のマスだけ。別に華とK21を重ねる例を置き、発動の有無を同じ配分で比べる。
if (boardMode && process.argv.includes('--specialists')) {
  const ring = "B1 B4 B7 B18 B19 BG4 S1 S4 S7 K21 S11 S2 S5 S8 SG2";
  const routes = {
    ringOff: ring, ringOn: ring,
    stage: "B1 B4 B7 B11 B14 B12 B15 B18 B19 BG4 B3 B6 B9 BG1 B16 B17",
    heat: "S1 S4 S7 S11 S13 S15 S20 SG3 S22 S23 S2 S5 S8 SG2 S14 S3",
    gauge: "W1 W4 W2 W5 W8 WG1 W12 W15 W3 W6 WG2 W13 W16 W7 W11 W14",
  };
  for (const [id, route] of Object.entries(routes)) {
    const ids = route.split(" ");
    const g = structuredClone(boardBuilds.D0);
    g.hidane.any = 14;
    const gates = ids.map(key => board.NODE_BY_ID[key]).filter(node => node.kind === "gate");
    assert.equal(gates.length, 2);
    for (const {board: color} of gates) {
      g.hidane[color]++;
      g.colorIssued[color]++;
    }
    assert(ids.every(key => key === "K21" || ["stat","gate"].includes(board.NODE_BY_ID[key].kind)));
    assert.equal(board.lightNodes(ids, {chapter:1, growth:g, flags:{}}).length, ids.length);
    assert.equal(growth.hidaneTotal(g), 0);
    boardBuilds[id] = g;
    profiles[id] = profiles.D0;
  }
}
const sha = x => crypto.createHash('sha256').update(typeof x === 'string' ? x : JSON.stringify(x)).digest('hex');
function fnv(s) { let h=2166136261; for(const c of s) h=Math.imul(h^c.charCodeAt(0),16777619); return h>>>0; }
function mulberry32(a) { return () => { let t=a+=0x6D2B79F5; t=Math.imul(t^t>>>15,t|1); t^=t+Math.imul(t^t>>>7,t|61); return ((t^t>>>14)>>>0)/4294967296; }; }
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const normal=rng=>Math.sqrt(-2*Math.log(Math.max(rng(),Number.MIN_VALUE)))*Math.cos(2*Math.PI*rng());
export const hasSkill = (scenario, id) => scenario.skills?.includes(id) === true; // future skill injection seam
function setup(profile, build = null) {
  const playStats=Object.fromEntries(keys.map((k,i)=>[k,profile[i]*10]));
  const state=stateModule.setState({cycle:1,chapter,day:14,stats:{...playStats},flags:{_last_night:'sleep_early'},owned:['silicone_bowl','lotos_hagal','flat_charcoal'],goods:[],stamina:100,flavorMastery:{},rehearsal:null});
  // Set only production records, never inject points into the ballot or score.
  if (preparation !== 'none') {
    if (chapter === 1) {
      if (preparation !== 'review') state.rehearsal = preparation;
      if (preparation !== 'good') state.flags._last_night = 'practice';
    } else if (preparation === 'review') state.flags._tournament_eve = {chapter, choice:'review'};
    else if (chapter === 2) state.flags._ch2_prep_rehearsal_result = preparation;
    else if (chapter === 3) {
      state.flags._ch3_trial_ayatori = {result:'good'};
      if (preparation === 'great') state.flags._ch3_trial_steve = {result:'good'};
    } else state.flags._ch4_rehearsal = {result:preparation};
  }
  if(build && !levels.length) state.growth=structuredClone(build);
  // 第2章も第1章と同じ練習量（課題の葉 Lv.2・ミント Lv.1）とし、章の差は相手と課題の葉だけにする。
  const task={ 1:'lemon', 2:'afsahr_strawberry', 3:'chocolate', 4:'peach', 5:'double_apple' }[chapter];
  if (chapter===4) state.flags._ch4_strategy='peach';
  // ミントの割合を従来の配合（1章は1/6、2〜4章は1/3）に最も近い整数gにする。
  const grams=format?.grams ?? 12;
  const mint=Math.round(grams/(chapter===1?6:3));
  const mix=chapter===5?{double_apple:12}:{ [task]:grams-mint, mint };
  mastery.gainFlavorExperience(state,{[task]:1},12,DB.flavorById);
  mastery.gainFlavorExperience(state,mix,2,DB.flavorById);
  assert.equal(mastery.masteryLevel(state,task,DB.flavorById),2);
  if(chapter!==5) assert.equal(mastery.masteryLevel(state,'mint',DB.flavorById),1);
  if (levels.length) state.growth = structuredClone(build); // 固定の熟練度で、試合中の差だけを比べる
  return {mode:'tournament',chapter,condition:condition.STAMINA_CONDITIONS.green,
    ...(chapter<=4?{tastingVersion:1}:{}),
    levelFinal: levels.length > 0 && chapter >= 4,
    ...(format?{tournamentFormat:{...format}}:{}),
    ...(chapter===5?{craftVersion:'sakurai',orderFlavorIds:['double_apple'],water:WATER.neutral}:{}),
    equip:{bowl:'silicone_bowl',hms:'lotos_hagal',charcoal:'flat_charcoal'},
    mix:{...mix},pack:'normal',place:'triangle',foilOptIn:false,
    steamSeconds:360,environment:{rainy:false,ambientC:23,humidityPercent:50},
    steamVariation:{offset:0,transfer:1},masteryAtStart:{...state.flavorMastery},
    careHistory:[],strain:0,retryAssist:assistLevel>0,retryAssistLevel:assistLevel};
}
function heatResult(timings) {
  const picks=timings.map(t=>t.phase);
  const avg=k=>picks.reduce((sum,p)=>sum+heat.HEAT_GRADES[p][k],0)/picks.length;
  const accuracy=heat.summarizeCoalTimings(timings).accuracy;
  return {score:accuracy,picks,just:picks.filter(p=>p==='just').length,
    heatPower:clamp(50+avg('hp'),0,100),heatStability:clamp(50+avg('hs'),0,100),
    burnRisk:clamp(30+avg('br'),0,100),aromaRetention:clamp(55+avg('ar'),0,100)};
}
export function runOne(id, operation, seed, config = plan, skillLookup = hasSkill) {
  const cs=setup(profiles[id],boardBuilds[id]);
  const rounds=careRounds(cs);
  if (rankBalance) {
    cs.rankSteps = ['setup','mix','holes','heat','steam','pull',...Array.from({length:rounds},(_,i)=>'care'+(i+1))];
    if (levels.length) cs.rankLevel = boardBuilds[id].level;
    else cs.rankBoardNodes = boardBuilds[id]?.nodes.length || 0;
  }
  // 本編で水入れがある第1〜4章は、通常の勝率計測でも水位と吸い心地を採点する。
  // 水位の誤差は別の乱数列にして、他の操作の誤差を変えない。
  if (chapter <= 4 || rankBalance) {
    const waterRng = mulberry32((fnv("rank-water") ^ seed) >>> 0);
    const scatter = { poor: .095, mid: .035, perfect: .004 }[operation];
    cs.water = clamp(WATER.neutral + scatter * normal(waterRng), 0, 1);
    cs.waterResult = evaluateWater(cs.water, 0);
  }
  const scenario={id, operation, playStats:{...stateModule.state.stats}, skills:config.skills ?? []};
  const cfg=config.operations[operation];
  const rng=mulberry32((fnv('u5-process-v1')^seed)>>>0);
  const window=common.skill.window(cs);
  cs.mixInfo=steps.evaluateMix(cs);
  assert(cs.mixInfo.regOk && cs.mixInfo.total===bowlCapacity(cs,12) && !holes.usesFoil(cs));
  leaf.ensureFlavorLife(cs);
  cs.holes=holes.skippedFoilResult();
  const justSeconds=heat.coalJustSeconds(window,false,[]);
  const timings=Array.from({length:3},()=>{
    const tj=4.2+3.2*rng();
    const error=cfg.coalBias+cfg.coalSigma*normal(rng);
    return heat.evaluateCoalTiming(tj+justSeconds/2+error,tj,justSeconds);
  });
  cs.heat=heatResult(timings);
  if (levels.length) {
    const criticals = timings.filter(t => growthCritical(stateModule.state, t.errorSeconds, justSeconds)).length;
    cs.heat.score = Math.min(100, cs.heat.score + Math.min(criticals * SKILL_TUNING.critical, SKILL_TUNING.criticalCap));
    settleGrowthPhase(stateModule.state, cs, "heat", cs.heat, cs.heat.just > 0);
  }
  if (rankBalance) cs.heat.timings = timings;
  const radius=steam.steamHeartRadius(cs.condition.focus);
  const spawn=0.46*(1+0.25*statsModule.tier01('insight'))*cs.condition.focus;
  let hits=0;
  for(let i=0;i<6;i++) {
    const present=rng()<.46/spawn;
    const distance=clamp(cfg.nearMissMean+cfg.nearMissSigma*normal(rng),0,12);
    if(present && heart.heartTouchesBullet({x:distance,y:-1,w:1,h:2},0,0,radius)) hits++;
  }
  cs.steam={seconds:360,min:6,hits,score:steam.steamScoreFor(cs,hits),temp:conditions.temperatureAfterSteam(cs,360,cs.steamVariation)};
  if (levels.length) settleGrowthPhase(stateModule.state, cs, "steam", cs.steam, hits === 0);
  if (rankBalance) cs.steam.unhitFraction = clamp(1 - hits * steam.STEAM_TUNING.invulnerable / steamDodgeSeconds(cs, 360), 0, 1);
  const finishThermal=round=>{
    const residual=cfg.temperatureSigma*normal(rng);
    const focus=round===0?conditions.pullFocusFromSteam(cs).slow:1;
    const extraTry = rankBalance && Math.abs(residual) > .105 ? 1 : 0;
    const pulls = (round === 0 ? 3 : 1) + extraTry;
    const safe=(round===0?3:2)+thermal.makerMixProfile(cs).safePullsBonus;
    // 客席の経過分・調整の一口・安全回数を超えた吸い出しで減った葉を、そのまま次の調整にも使う。
    if(format) for(let i=1;i<=pulls;i++) leaf.applyLeafDamage(cs.leaf,leaf.leafDamageForPull(cs,{care:round>0,over:i>safe}));
    const bands=thermal.temperatureBands(cs);
    const range=voteStyle==='sakurai'?attackBand.attackRange(bands):null;
    const target=aim==='attack'?(range.low+range.high)/2:bands.center;
    // pull.js と同じ: 成長で遅くなる分は PULL_MAX_SLOW 倍まで（この計測の台は標準なので台の分は無い）。
    const temp=target+residual/common.skill.cappedSlow(cs,common.PULL_MAX_SLOW,focus);
    const result={round,temp,pulls,over:temp>bands.ideal[1],under:temp<bands.ideal[0],
      ...(rankBalance ? {extraPulls:Math.max(0,pulls-safe)} : {}),...conditions.pullResult(temp,pulls,0,bands,safe)};
    // pull.js と同じ: 桜井式の大会では、攻めの帯の中で終えた一口は温度を満点として扱い、審査に上積みする。
    if(range){result.attack=attackBand.inAttackRange(temp,range);if(result.attack)result.score=Math.max(result.score,attackBand.attackScore(pulls,safe));}
    // ジャストの頻度はこのモデルでは推定しない。ringOn の提供時だけ煙の輪を1回記録する。
    if (id === "ringOn" && round === 0) result.smokeRings = 1;
    // 終点温度のモデルには個々の吸い出し時刻がない。吸い出し後の会心や煙の輪は加算しない。
    if (levels.length) settleGrowthPhase(stateModule.state, cs, round ? "care"+round : "pull", result);
    const impression=mixImpression.captureImpression(cs,result);
    if(impression) result.impression=impression;
    return result;
  };
  const attempt={};
  // 提供時の一口は、後の調整で変化する完成品とは別に記録する。
  const serve=()=>{
    cs.pull=finishThermal(0);cs.pullDone=true;
    cs.pull.tasting=score.computeShisha(cs);
    cs.tournamentStory={seen:[],servedAroma:cs.pull.tasting.aroma};
  };
  const adjust=round=>{
    cs.careRound=round;
    leaf.advanceTastingTime(cs,round);
    cs.care=finishThermal(round);
    if(format) cs.care.elapsedMinutes=cs.tastedMinutes;
    cs.careHistory.push(cs.care);
  };
  let tied=false;
  if(chapter===5) {
    cs.pull=finishThermal(0);
    cs.pullDone=true;
    cs.careHistory=[finishThermal(1),finishThermal(2)];
    score.finalize(cs);
    const { CH5_AUDIENCE, CH5_FIRST_CUP_VOTES, chapterFiveSecondCupVotes }=ch5Votes;
    const second=chapterFiveSecondCupVotes(cs.total, cs.failed, true, levels.length ? ch5Votes.CH5_LEVEL_VOTE_VERSION : false, naruTastingCategory(cs));
    const hajime={id:'hajime',points:CH5_FIRST_CUP_VOTES.hajime+second};
    const machine={id:'machine',points:CH5_FIRST_CUP_VOTES.machine+CH5_AUDIENCE-second};
    const won=hajime.points>machine.points;
    tied=hajime.points===machine.points;
    attempt.voteAttempt={result:{rank:won?1:2,rows:won?[hajime,machine]:[machine,hajime]}};
  } else if(chapter===4) {
    // 本編と同じ工程を通し、投票の時点は試合の方式に従う。
    const value={chapter:4,cycle:1,weatherSeed:seed,flags:{_ch4:{part:'tournament',read:{ch4_tournament_start:true}}}};
    assert(ch4State.startChapterFourCraft(value,cs));
    if(!finalOnly){const m=value.flags._ch4.match;delete m.finalOnly;m.comparisonBallot=true;}
    const finish=()=>{ch4State.beginChapterFourStep(value);ch4State.finishChapterFourStep(value,cs);};
    for(let step=0;step<8;step++) finish();
    serve();cs.servedQuality=cs.pull.tasting.craftQuality;finish();
    for(let round=1;round<=rounds;round++) {
      adjust(round);
      if(round===rounds) score.finalize(cs);
      finish();
    }
    const result=value.flags._ch4.match.result;
    assert.equal(value.flags._ch4.match.voted,4);
    attempt.voteAttempt={result:{rank:result.rank,rows:result.rows}};
  } else if(chapter===2||chapter===3) {
    // 試喫順・ライバルの調子は本編と同じ初戦の値を使い、操作の乱数列とは分ける。
    const tv=chapter===2?ch2Votes:ch3Votes;
    const value={chapter,day:stateModule.state.day,weatherSeed:seed,flags:{}};
    const p=tv.startAttempt(value,cs);
    if(!finalOnly){delete p.finalOnly;p.comparisonBallot=true;}
    p.craft=cs;
    const cast=(round,quality)=>tv.castVotes(p,round,quality);
    const partial=round=>{
      if(round===3) return score.finalize(cs).total;
      const parts=[cs.holes?.score,cs.heat?.score].filter(Number.isFinite);
      if(round>=1) parts.push(score.computeShisha(cs).craftQuality);
      if(round>=2) parts.push(cs.careHistory[0].score);
      return parts.reduce((sum,value)=>sum+value,0)/(parts.length||1);
    };
    p.step=8;
    assert.equal(cast(0,partial(0)),true);
    serve();p.step++;
    assert.equal(cast(1,partial(1)),true);
    for(let round=1;round<=rounds;round++) {
      adjust(round);p.step++;
      if(round===1) assert.equal(cast(2,partial(2)),true);
    }
    assert.equal(cast(3,partial(3)),true);
    attempt.voteAttempt={result:tv.recordResult(value,cs.total)};
  } else {
    // ch1.js と同じく、品質はその回までの調整だけで計算する。
    ch1Votes.beginCh1Votes(attempt,{format,style:voteStyle,rivalForm:drawRivalForm(Object.keys(ch1Votes.CH1_RIVALS),seed,1,1)});
    serve();
    assert.equal(ch1Votes.castCh1Votes(attempt,0,cs),true);
    cs.stats=cs.pull.tasting;
    assert.equal(ch1Votes.castCh1Votes(attempt,1,cs),true);
    adjust(1);
    cs.stats=null;
    score.finalize(cs);
    assert.equal(ch1Votes.castCh1Votes(attempt,lastBallot(cs)-1,cs),true);
  }
  if(format) {
    assert.equal(cs.careHistory.length,format.rounds);
    assert.equal(cs.tastedMinutes,format.minutes);
  }
  const outcome=attempt.voteAttempt.result;
  assert.equal(cs.foilSkipped,true);
  assert.equal(typeof skillLookup(scenario,'K11'),'boolean');
  return {id,operation,seed,total:cs.total,rank:outcome.rank,
    ...(rankBalance ? { craftGrade: cs.rank } : {}),
    points:outcome.rows.find(row=>row.id==='hajime').points,
    leaderPoints:outcome.rows[0].points, lastPoints:outcome.rows.at(-1).points, runnerUpPoints:outcome.rows[1].points,
    ...(chapter===1?{mintoPoints:outcome.rows.find(row=>row.id==='minto').points}:{}),
    parts:cs.parts,heatPhases:timings.map(t=>t.phase),steamHits:hits,
    ...(chapter===5?{tied}:{}),
    ...(voteStyle==='sakurai'?{attacks:attempt.voteAttempt.attacks,lastPoint:attempt.voteAttempt.lastPoint}:{}),
    playStats:scenario.playStats,tierMode:mode};
}
function rowsFor(id,operation,config=plan) { return Array.from({length:samples},(_,i)=>runOne(id,operation,seedStart+i,config)); }
if (process.argv.includes('--calibrate-poor')) {
  for(let scale=1;scale<=4.01;scale+=.1) {
    const config=structuredClone(plan);
    config.operations.poor.coalSigma=Number((plan.operations.poor.coalSigma*scale).toFixed(5));
    config.operations.poor.temperatureSigma=Number((plan.operations.poor.temperatureSigma*scale).toFixed(5));
    const wins=rowsFor('C1','poor',config).filter(x=>x.rank===1).length;
    console.log(JSON.stringify({scale:Number(scale.toFixed(2)),wins}));
  }
} else if (process.argv.includes('--calibrate')) {
  for(let scale=.5;scale<=2.001;scale+=.025) {
    const config=structuredClone(plan);
    config.operations.mid.coalSigma=Number((plan.operations.mid.coalSigma*scale).toFixed(5));
    config.operations.mid.temperatureSigma=Number((plan.operations.mid.temperatureSigma*scale).toFixed(5));
    const wins=rowsFor('C1','mid',config).filter(x=>x.rank===1).length;
    if(wins>=730&&wins<=755) console.log(JSON.stringify({scale:Number(scale.toFixed(3)),wins,coalSigma:config.operations.mid.coalSigma,temperatureSigma:config.operations.mid.temperatureSigma}));
  }
} else {
  const profile=textOption('--profile', '');
  const available=(levels.length || boardMode)?Object.keys(boardBuilds):process.argv.includes('--star')?['C2','C3']:['C1','C2','C3','C4','C3cap4'];
  assert(!profile || available.includes(profile), 'unknown profile: '+profile);
  const selected=profile?[profile]:available;
  const all=[];
  for(const id of selected) for(const operation of ['poor','mid','perfect']) {
    const rows=rowsFor(id,operation), again=rowsFor(id,operation);
    assert.deepEqual(again,rows,`repeat ${id}/${operation}`);
    const winners=rows.filter(x=>x.rank===1), losers=rows.filter(x=>x.rank!==1);
    all.push({id,operation,n:rows.length,wins:winners.length,
      ranks:Object.fromEntries([1,2,3,4].map(rank=>[rank,rows.filter(x=>x.rank===rank).length])),
      ...(rankBalance ? { atOrBelowA: rows.filter(row => ['D','C','B','A'].includes(row.craftGrade)).length,
        craftGrades: Object.fromEntries(['D','C','B','A','S','SS','SSS'].map(grade => {
        const cups = rows.filter(row => row.craftGrade === grade);
        return [grade, { cups: cups.length, wins: cups.filter(row => row.rank === 1).length }];
      })) } : {}),
      meanTotal:rows.reduce((sum,row)=>sum+row.total,0)/rows.length,
      meanPoints:rows.reduce((sum,row)=>sum+row.points,0)/rows.length,
      meanLeaderPoints:rows.reduce((sum,row)=>sum+row.leaderPoints,0)/rows.length,
      meanLastPoints:rows.reduce((sum,row)=>sum+row.lastPoints,0)/rows.length,
      lastAtOne:rows.filter(row=>row.lastPoints===1).length,
      winMargins:(()=>{const m=winners.map(x=>x.points-x.runnerUpPoints).sort((a,b)=>a-b);return m.length?{mean:+(m.reduce((a,b)=>a+b,0)/m.length).toFixed(2),median:m[m.length>>1],p90:m[Math.floor(m.length*.9)],max:m.at(-1),within3:m.filter(v=>v<=3).length}:null;})(),
      lossMargins:(()=>{const m=losers.map(x=>x.leaderPoints-x.points).sort((a,b)=>a-b);return m.length?{mean:+(m.reduce((a,b)=>a+b,0)/m.length).toFixed(2),median:m[m.length>>1]}:null;})(),
      ...(chapter===1?{meanMintoPoints:rows.reduce((sum,row)=>sum+row.mintoPoints,0)/rows.length}:{}),
      winnerTotalMin:winners.length?Math.min(...winners.map(x=>x.total)):null,
      loserTotalMax:losers.length?Math.max(...losers.map(x=>x.total)):null,
      ...(chapter===5?{ties:rows.filter(row=>row.tied).length,scoreSha256:sha(rows.map(row=>row.total))}:{}),
      sha256:sha(rows),repeatSha256:sha(again)});
  }
  console.log(JSON.stringify({tierMode:mode,seedStart,samples,chapter,...(preparation === 'none'?{}:{preparation}),...(assistLevel?{assistLevel}:{}),ranking:chapter>1?`ch${chapter}-votes`:voteStyle==='sakurai'?`ch1-votes-sakurai-v3/aim-${aim}`:'ch1-votes-v2',model:levels.length ? "automatic level skills, fixed mastery, simulated inputs, no manual refresh or pull timing bonus" : boardMode
    ? 'gaussian-input-approximation; legal Lv9/16-fire examples; excludes manual refresh, replacement coal, fatigue and skill input decisions; not integrated acceptance'
    : 'gaussian-input-approximation; legacy-stats-only; no growth-board acceptance',
    ...(boardMode?{builds:Object.fromEntries(Object.entries(boardBuilds).map(([id,g])=>[id,{nodes:g.nodes,remaining:growth.hidaneTotal(g)}]))}:{}),
    planSha256:sha(fs.readFileSync(new URL('plan.json',root))),rows:all}));
}
