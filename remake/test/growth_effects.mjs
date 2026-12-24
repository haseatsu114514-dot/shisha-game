import "./legacy-board.mjs";
import assert from "node:assert/strict";
globalThis.document = { addEventListener() {} }; globalThis.window = {};
const stored = new Map();
globalThis.localStorage = { getItem:k=>stored.get(k)??null,setItem:(k,v)=>stored.set(k,String(v)),removeItem:k=>stored.delete(k) };
const core = await import("../js/core/state.js"), growth = await import("../js/core/growth.js");
const board = await import("../js/core/growth-board.js"), stats = await import("../js/core/stats.js");
const effects = await import("../js/core/growth-effects.js");
const { gainFlavorExperience } = await import("../js/core/flavor-mastery.js");
const { leafDamagePerPull } = await import("../js/craft/flavor-life.js");
const { skill, PULL_MAX_SLOW } = await import("../js/craft/common.js");
const {evaluateMix}=await import("../js/craft/steps.js");
const { bonusOf } = await import("../js/craft/score.js");
const { formatForChapter } = await import("../js/craft/tournament-format.js");
const { steamHeartRadius } = await import("../js/craft/steam.js");
core.newGame(); growth.setGrowthPreview(true);
const g = growth.ensureGrowth(); g.hidane.any=3;
const before = { day:core.state.day,slot:core.state.slot,stamina:core.state.stamina,stats:{...core.state.stats} };
assert.equal(stats.maxStamina(),100);
assert.equal(board.commitPending(["B1"]).length,1);
assert.equal(stats.maxStamina(),112,"B1の表示どおり最大体力+12（近くの帯は×2。SBD111。基準は SBD160 で4→5、SBD162 で5→6）");
assert.equal(board.commitPending(["B1"]).length,0);
core.save(); core.load();
assert.equal(stats.maxStamina(),112); assert.equal(core.state.growth.hidane.any,2);
assert.deepEqual({ day:core.state.day,slot:core.state.slot,stamina:core.state.stamina,stats:core.state.stats },before);
growth.setGrowthPreview(false); assert.equal(stats.maxStamina(),100);
growth.setGrowthPreview(true);
for (const raw of [10,21,48,80,100]) {
  for (const key of core.STAT_KEYS) core.state.stats[key]=raw;
  growth.setGrowthPreview(false); const legacy={ maximum:stats.maxStamina(),slow:skill.slow({}),window:skill.window({}) };
  growth.setGrowthPreview(true);
  assert.equal(stats.maxStamina(),legacy.maximum+12,"旧能力が高くてもB1の+12を加算する");
  assert.equal(skill.slow({}),legacy.slow); assert.equal(skill.window({}),legacy.window);
}
const legacyStats = JSON.stringify(core.state.stats);
core.state.stamina=81;
assert.equal(stats.maxStamina(),172);
assert.equal(stats.currentCondition().health,"green","容量を増やしただけで旧体調を悪化させない");
assert.equal(stats.maxStamina({forCondition:true}),160);
for (let i=0;i<3;i++) {
  core.save(); core.load();
  assert.equal(stats.maxStamina(),172,"LOADのたびに効果を積み増さない");
  assert.equal(JSON.stringify(core.state.stats),legacyStats); assert.equal(core.state.stamina,81);
}
core.state.growth.nodes=board.NODES.filter(n=>["stat","gate"].includes(n.kind)).map(n=>n.id);
assert.equal(stats.maxStamina(),256,"旧最大体力160に盤の96を加算できる（SBD162 で極みを無くし、基準6・要×2で96）");
core.state.stamina=256; core.save(); core.load();
assert.equal(core.state.stamina,256); assert.equal(stats.maxStamina(),256);
for (const schema of [8,21,23,core.SCHEMA]) {
  const old=core.newState(); old.schema=schema;
  for (const key of core.STAT_KEYS) old.stats[key]=100;
  old.stamina=81;
  stored.set(core.SAVE_KEY,JSON.stringify(old)); core.load();
  assert.equal(stats.maxStamina(),160); assert.equal(stats.currentCondition().health,"green");
  growth.ensureGrowth().hidane.any=1; board.commitPending(["B1"]);
  for (let i=0;i<2;i++) {
    core.save(); core.load();
    assert.equal(stats.maxStamina(),172); assert.equal(core.state.stamina,81);
    assert.equal(core.state.growth.hidane.any,0);
    assert.equal(core.state.growth.nodes.filter(id=>id==="B1").length,1);
    for (const key of core.STAT_KEYS) assert.equal(core.state.stats[key],100);
  }
}
core.newGame(); growth.ensureGrowth();
// 表示する恩恵と同じ値で、帯・要・色の台座・重複を検査する。
for (const key of board.BOARD_KEYS) {
  const nodes=board.boardNodes(key).filter(n=>["stat","gate"].includes(n.kind));
  const sums=effects.boardPerks(nodes.map(n=>n.id));
  for (const p of board.perkTotals(key,new Set(nodes.map(n=>n.id)))) assert.equal(sums[p.key],p.sum);
}
assert.deepEqual(effects.boardPerks(["B1","B1","unknown"]),effects.boardPerks(["B1"]));
assert.deepEqual(effects.boardPerks({}),effects.boardPerks([]));
assert.deepEqual(effects.boardPerks([{},null,0,["B1"],{toString:"B1"},"__proto__"]),effects.boardPerks([]));
const bodyNodes = board.boardNodes("body").filter(n => n.kind === "stat").map(n => n.id);
core.state.growth.nodes = bodyNodes;
assert.equal(stats.maxStamina({ forCondition: true }), 115);
core.state.stamina = 70;
assert.equal(stats.staminaAfter(-24), 50);
stats.addStamina(-24);
assert.equal(core.state.stamina, 50, "警告と実消費で同じ軽減を使う");
core.save(); core.load();
assert.equal(stats.maxStamina({ forCondition: true }), 115);
assert.equal(stats.staminaAfter(-24), 30);
growth.setGrowthPreview(false);
assert.equal(stats.maxStamina({ forCondition: true }), 100);
assert.equal(stats.staminaAfter(-24), 26);
growth.setGrowthPreview(true);
const nodeFor = perk => board.NODES.find(n=>n.kind==="stat"&&n.perk===perk);
// 旧強化が最大でも、新しいマスの恩恵が止まらない。
Object.assign(core.state.stats,{technique:100,sense:100,guts:100,charm:100});
core.state.growth.nodes=[nodeFor("gauge").id]; assert(skill.slow({})>1.18);
// MGD01: 段取りのマスを全部灯しても、吸い出しの針の遅さは腕前・集中と合わせて PULL_MAX_SLOW 倍まで。疲れと救済は上限の外。
{
  const saved = core.state.growth.nodes;
  core.state.growth.nodes = board.NODES.filter(n => n.kind !== "spot" && n.perk === "gauge").map(n => n.id);
  const focus = 1.1, all = skill.slow({}) * focus;
  assert(all > PULL_MAX_SLOW, `段取りを重ねると上限を越える（${all}）`);
  assert.equal(skill.cappedSlow({}, PULL_MAX_SLOW, focus), PULL_MAX_SLOW);
  assert.equal(skill.cappedSlow({}, PULL_MAX_SLOW / 1.12, focus), PULL_MAX_SLOW / 1.12, "台の分は上限から先に除く");
  assert(Math.abs(skill.cappedSlow({ strain: 1 }, PULL_MAX_SLOW, focus) - PULL_MAX_SLOW * .9) < 1e-12, "疲れは上限の後で掛ける");
  assert(skill.cappedSlow({ retryAssist: true, retryAssistLevel: 2 }, PULL_MAX_SLOW, focus) > PULL_MAX_SLOW * 3, "ベリーイージーの救済は上限の外");
  assert.equal(skill.cappedSlow({}, 9, 1), skill.slow({}), "上限に届かなければ今までと同じ");
  core.state.growth.nodes = saved;
}
core.state.growth.nodes=[nodeFor("heat").id]; assert(skill.window({})>1.45);
core.state.growth.nodes=[nodeFor("dodge").id]; assert(steamHeartRadius()<3.2);
core.state.growth.nodes=["B4"];
const totalAffinity = () => (core.state.affinity.adam||0)+(core.state.affinityCarry.adam||0);
stats.gainAffinity("adam",1,{source:"lime",onGain(){}});
const limeOnly=(1+.04)*.85*.75; // B4（近くの人柄）は＋4%（近くの帯×2。SBD111。基準は SBD160 で1→2）
assert(Math.abs(totalAffinity()-limeOnly)<1e-10,"LIMEと盤の倍率");
stats.gainAffinity("adam",1);
assert(Math.abs(totalAffinity()-limeOnly-(1+.04)*.85)<1e-10,"対面の報酬に盤の端数を加算");
stats.gainAffinity("adam",1);
assert(Math.abs(totalAffinity()-limeOnly-((1+.04)+(1+.04))*.85)<1e-10);
core.newGame(); growth.ensureGrowth();
const cs={ mix:{ lemon:12 },steamSeconds:360 };
const baseDamage=leafDamagePerPull(cs,{ lemon:{mix_life:1} });
core.state.growth.nodes=[nodeFor("leaf").id];
assert(leafDamagePerPull(cs,{ lemon:{mix_life:1} })<baseDamage);
core.state.growth.nodes=[nodeFor("tongue").id];
gainFlavorExperience(core.state,{ lemon:12 },10);
assert(core.state.flavorMastery.lemon>10);
// 旧セーブの不足補完は、今の盤の熟練度倍率で過去の報酬を増やさない。
core.state.schema=23; core.state.story.rio=4;
core.save(); core.load();
assert.equal(core.state.flavorMastery.rose,6); assert.equal(core.state.flavorMastery.lychee,6);
assert.equal(core.state.flavorMastery.blueberry,12);
const migrated=JSON.stringify(core.state.flavorMastery); core.save(); core.load();
assert.equal(JSON.stringify(core.state.flavorMastery),migrated);
core.state.growth.nodes=board.NODES.filter(n=>n.perk==="sleep").map(n=>n.id);
core.state.stamina=20; stats.addStamina(14,{sleep:true});
assert(core.state.stamina>34,"睡眠だけに眠りの回復倍率を適用");
core.state.stamina=20; stats.addStamina(14); assert.equal(core.state.stamina,34);
core.state.growth.nodes=[nodeFor("gauge").id]; assert(skill.slow({})>1);
core.state.growth.nodes=[nodeFor("heat").id]; assert(skill.window({})>1); assert.equal(skill.window({},"pull"),1);
core.state.growth.nodes=[nodeFor("pull").id]; assert(skill.window({},"pull")>1); assert.equal(skill.window({}),1);
core.state.growth.nodes=[nodeFor("stage").id]; assert(bonusOf({mode:"tournament"}).bonus>0);
assert.equal(bonusOf({mode:"practice"}).bonus,0);
growth.setGrowthPreview(false); assert.equal(bonusOf({mode:"tournament"}).bonus,0);
// スキルは確定済みIDから一度だけ作用する。通常マスと重なり、無効時と通常回復には漏れない。
growth.setGrowthPreview(true); core.newGame(); growth.ensureGrowth();
core.state.growth.nodes=["K09","K09"];
gainFlavorExperience(core.state,{lemon:12},10);
assert.equal(core.state.flavorMastery.lemon,12);
core.state.growth.nodes.push(nodeFor("tongue").id);
const priorMastery=core.state.flavorMastery.lemon;
gainFlavorExperience(core.state,{lemon:12},10);
assert(core.state.flavorMastery.lemon-priorMastery>12);
core.state.growth.nodes=["K17","K17"];
assert(Math.abs(leafDamagePerPull(cs,{lemon:{mix_life:1}})-baseDamage*.8)<1e-12);
core.state.growth.nodes=["K03","K03"];
core.state.stamina=0; stats.addStamina(40,{sleep:true}); assert.equal(core.state.stamina,44);
core.state.stamina=0; stats.addStamina(40); assert.equal(core.state.stamina,40);
core.save(); core.load();
core.state.stamina=0; stats.addStamina(40,{sleep:true}); assert.equal(core.state.stamina,44);
growth.setGrowthPreview(false);
core.state.stamina=0; stats.addStamina(40,{sleep:true}); assert.equal(core.state.stamina,40);
assert(!effects.growthSkill(core.state,"K03"));
// 新しいスキルも実際の制作セッションへ反映し、日常の体力・旧能力を変えない。
growth.setGrowthPreview(true);core.newGame();growth.ensureGrowth();
const session=await import("../js/craft/session.js");
const steam=await import("../js/craft/steam.js");
core.state.stamina=20;core.state.growth.nodes=["K12"];
const tournament=session.newSession("tournament");
assert.equal(tournament.condition.health,"yellow");assert.equal(stats.currentCondition().health,"red");
assert.equal(core.state.stamina,20);assert.equal(session.newSession("rehearsal").condition.health,"red");
core.state.stamina=0;session.strainBench(tournament);assert.equal(tournament.condition.health,"yellow");
core.newGame();growth.ensureGrowth().nodes=["K08"];core.state.stamina=100;
const fatigued=session.newSession("rehearsal");
for(const expected of [0,1,2,3]) {session.strainBench(fatigued,4);assert.equal(fatigued.strain,expected);}
assert.equal(core.state.stamina,88);assert.equal(fatigued.strainRemainder,0);
core.state.growth.nodes=["K06"];assert.equal(steam.refreshStock(),2);
core.state.growth.nodes=["K13"];assert(steam.refreshEffect({mode:"tournament"}).mentalRecovery);
assert(!steam.refreshEffect({mode:"rehearsal"}).mentalRecovery);
const mentalNode=board.NODES.find(n=>n.feature==="mental");core.state.growth.nodes=[mentalNode.id];
assert(steam.refreshEffect({mode:"rehearsal"}).mentalRecovery);
for(const feature of ["pairing","golden","mental"]) {
 const n=board.NODES.find(x=>x.feature===feature);core.state.growth.nodes=[n.id,n.id];
 assert(effects.growthFeature(core.state,feature));
}
growth.setGrowthPreview(false);assert.equal(steam.refreshStock(),1);
assert.equal(session.newSession("tournament").condition.health,stats.currentCondition().health);
// 人のマスは灯したその場で効く（SBD163。相談は要らない）。実効値は保存から再構成する。
growth.setGrowthPreview(true);core.newGame();growth.ensureGrowth().nodes=["M-B4"];
core.state.stats.guts=100;core.state.stamina=81;
assert.equal(effects.growthLesson(core.state,"M-B4"),true);assert.equal(stats.maxStamina(),160,"キルショットで最大体力は変わらない");
assert.equal(core.state.stamina,81);assert.equal(stats.currentCondition().health,"green");
core.save();core.load();assert.equal(stats.maxStamina(),160,"キルショットで最大体力は変わらない");growth.ensureGrowth();assert.deepEqual(core.state.growth.learned,["M-B4"]);
growth.setGrowthPreview(false);assert.equal(stats.maxStamina(),160);
growth.setGrowthPreview(true);core.newGame();growth.ensureGrowth();
const {readFileSync}=await import("node:fs"),{DB}=await import("../js/core/data.js");
const fixture=name=>JSON.parse(readFileSync(new URL(`../../data/${name}.json`,import.meta.url),"utf8"));
DB.flavors=fixture("flavors").flavors;DB.flavorById=Object.fromEntries(DB.flavors.map(f=>[f.id,f]));
DB.recipes=fixture("recipes").recipes;
const mixScore=mix=>evaluateMix({mode:"rehearsal",mix,equip:{}});
for(const [id,mix,miss] of [
 ["M-S6",{blueberry:3,lemon:9},{blueberry:1,lemon:11}],
 ["cardamom",{double_apple:5,coconut:5,cardamom:2},{double_apple:4,coconut:4,cardamom:4}],
 ["cardamom",{lemon:8,cardamom:2},{lemon:10}],
]) {
 core.state.growth.nodes=[];core.state.growth.learned=[];
 delete core.state.flags._sumi_cardamom_learned;
 const base=mixScore(mix),wrong=mixScore(miss);
 if(id==="cardamom") core.state.flags._sumi_cardamom_learned=true;
 else core.state.growth.nodes=[id];
 assert.equal(mixScore(mix).score,base.score+effects.LESSON_TUNING.mix,"習得直後から配合に加点");
 assert.equal(mixScore(miss).score,wrong.score,"指定比率から外れた配合に加点しない");
 const once=mixScore(mix);assert.deepEqual(mixScore(mix),once,"再評価で効果を積み増さない");
 core.save();core.load();assert.equal(mixScore(mix).score,once.score);
 growth.setGrowthPreview(false);assert.equal(mixScore(mix).score,id==="cardamom"?once.score:base.score);growth.setGrowthPreview(true);
}
const tea = {black_tea:2,lemon:10}, teaBase=mixScore(tea);
core.state.growth.nodes=["M-B5"];
assert.deepEqual(mixScore(tea),teaBase,"ましろは紅茶の配合点に影響しない");
// 香りの記憶・メモ魔: 実際の配合と完成品スコアを保存し、再計算・LOAD・旧ownerで重ねない。
// 名前をつけた一杯（オリジナルレシピ）と同じ葉の一台は、その一杯のメモに残る（RCE08）。
const memory=await import("../js/core/growth-memory.js"),{finalize}=await import("../js/craft/score.js");
core.newGame();growth.ensureGrowth().nodes=["K02","K24"];
const resources=()=>JSON.stringify({day:core.state.day,slot:core.state.slot,stamina:core.state.stamina,stats:core.state.stats,reel:core.state.reel});
const untouched=resources();
memory.rememberGrowthMix(core.state,{lemon:9,lime:3});
core.state.ownRecipes=[{id:"own_1",name:"二口目",mix:{lemon:9,lime:3},day:1}];
const made=care=>{
 const cs=session.newSession("tournament");Object.assign(cs,{mix:{lemon:8,lime:2},pack:"normal",steamSeconds:360,
  holes:{score:90,total:24,minimumComplete:true,outerEven:1,innerExcess:0},heat:{score:90,heatPower:70,heatStability:90,burnRisk:5,aromaRetention:90},
  steam:{score:90,hits:0,seconds:360,temp:.55},pull:{score:90,temp:.55,pulls:3},pullDone:true,careHistory:[{score:care}]});
 cs.mixInfo=evaluateMix(cs);return cs;
};
const firstCraft=made(80);finalize(firstCraft);
const firstMemo=memory.growthCraftMemo(core.state,"own_1");
assert(firstMemo,JSON.stringify({score:firstCraft.total,recipe:firstCraft.mixInfo.recipe?.id,memory:core.state.growth.memory}));
assert.equal(firstMemo.total,firstCraft.total);assert.equal(firstMemo.previousTotal,null);
finalize(firstCraft);assert.deepEqual(memory.growthCraftMemo(core.state,"own_1"),firstMemo);
core.save();core.load();assert.deepEqual(memory.growthCraftMemo(core.state,"own_1"),firstMemo);
const nextCraft=made(95);finalize(nextCraft);
const nextMemo=memory.growthCraftMemo(core.state,"own_1");
assert(nextMemo.total>firstMemo.total);assert.equal(nextMemo.previousTotal,firstMemo.total);
finalize(firstCraft);assert.deepEqual(memory.growthCraftMemo(core.state,"own_1"),nextMemo,"古いownerの再計算は新しいセーブへ書かない");
assert.equal(resources(),untouched);assert.equal(core.state.growth.xp,0);
let options=memory.growthRecallOptions(core.state,DB.flavorById,["lemon","lime"]);
assert.deepEqual(options.find(x=>x.id==="last").mix,{lemon:9,lime:3});
assert.deepEqual(options.find(x=>x.id==="own_1").mix,{lemon:9,lime:3},"呼び出すのは名前をつけた時の配合");
core.state.flavors.push("lemon","mint");
options=memory.growthRecallOptions(core.state,DB.flavorById,["lemon","mint"]);
assert.deepEqual(options,[],"サンプルレシピは制作の画面へ持ち込まない");
const {buildCarryPackage}=await import("../js/core/carry.js");
assert.deepEqual(buildCarryPackage(core.state).growth.memory,core.state.growth.memory);
growth.setGrowthPreview(false);assert.deepEqual(memory.growthRecallOptions(core.state,DB.flavorById,["lemon","lime"]),[]);
assert.equal(memory.growthCraftMemo(core.state,"own_1"),null);
// 空模様は翌日の同じ抽選結果を読むだけ。取得・表示・無効化で種や日付を動かさない。
const weather=await import("../js/daily/weather.js");growth.setGrowthPreview(true);core.newGame();core.state.phase="daily";
growth.ensureGrowth().nodes=["K05"];
for(const seed of [0,4,100,99999]) for(let day=1;day<14;day++) {
 core.state.weatherSeed=seed;core.state.day=day;const before=JSON.stringify(core.state);
 assert.equal(weather.tomorrowForecast(),weather.WEATHER_LABEL[weather.weatherOf(day+1)]);
 assert.equal(JSON.stringify(core.state),before);
}
delete core.state.weatherSeed;assert.equal(weather.tomorrowForecast(),null);assert.equal(core.state.weatherSeed,undefined);
growth.setGrowthPreview(false);assert.equal(weather.tomorrowForecast(),null);
// K18 の習得と旧形式の互換フラグは、詰め方の選択とは別に記録する。
growth.setGrowthPreview(true);core.newGame();assert(!effects.growthSkill(core.state, "K18"));
growth.ensureGrowth().nodes=["K18"];assert(effects.growthSkill(core.state, "K18"));
core.newGame();const oldDense=core.newState();oldDense.schema=24;
for(const key of core.STAT_KEYS) oldDense.stats[key]=100;
stored.set(core.SAVE_KEY,JSON.stringify(oldDense));core.load();
assert.equal(core.state.schema,core.SCHEMA);assert.equal(core.state.flags._dense_pack_legacy, true);
core.save();core.load();assert.equal(core.state.flags._dense_pack_legacy, true);
for(const key of core.STAT_KEYS) assert.equal(core.state.stats[key],100);
assert.equal(buildCarryPackage(core.state).flags._dense_pack_legacy,true);
// 会話の気配は指定済みの普通の会話だけ。強制場面・恋愛の決断・変更済みの選択は示さない。
core.newGame();growth.ensureGrowth().nodes=["K07"];
const hints=JSON.parse(readFileSync(new URL("../data/choice-hints.json",import.meta.url),"utf8"));
const hint=hints.choices["ch1_naru_first:naru_first_scout"];
const choiceLine={id:"naru_first_scout",choices:hint.options.map(next=>({text:next,next}))};
const choiceBefore=JSON.stringify(core.state);
assert.equal(effects.growthChoiceIndex(core.state,"ch1_naru_first",choiceLine,hints,true),hint.options.indexOf(hint.preferred));
assert.equal(effects.growthChoiceIndex(core.state,"ch1_naru_first",choiceLine,hints,false),-1);
assert.equal(effects.growthChoiceIndex(core.state,"ch1_naru_first",{...choiceLine,choices:[...choiceLine.choices].reverse()},hints,true),-1);
assert.equal(effects.growthChoiceIndex(core.state,"ch1_tsumugi_bond_question",{id:"bond_q1_tsumugi",choices:choiceLine.choices},hints,true),-1);
assert.equal(JSON.stringify(core.state),choiceBefore);
// 顔が広いは既存の未読遭遇の間隔だけを縮め、初回紹介や面識の条件を飛ばさない。
const {spotEncounterDue}=await import("../js/daily/spot-encounters.js");
core.state.met.naru=true;core.state.flags._spot_seen_cafe_naru_break=true;core.state.flags._spot_last_cafe=2;
const encounters={cafe_naru_break:{},cafe_uezono_break:{}};
assert.equal(spotEncounterDue("cafe",3,core.state,encounters),null);
core.state.growth.nodes=["K19"];assert.equal(spotEncounterDue("cafe",3,core.state,encounters,{wide:effects.growthSkill(core.state,"K19")}),"cafe_uezono_break");
assert.equal(spotEncounterDue("cafe",1,core.state,encounters),null);
// 目利きの価格は同日再表示とLOADで同一。表示と会計が同じ関数を使う。
const {shopFlavorPrice,SHOP_FLAVORS}=await import("../js/daily/shop.js");
core.state.growth.nodes=["K23"];const shopBefore=JSON.stringify(core.state);
const prices=()=>SHOP_FLAVORS.map(id=>shopFlavorPrice(DB.flavorById[id],SHOP_FLAVORS));
const firstPrices=prices();assert.equal(firstPrices.filter((price,i)=>price<DB.flavorById[SHOP_FLAVORS[i]].price).length,2);
assert.deepEqual(prices(),firstPrices);assert.equal(JSON.stringify(core.state),shopBefore);
core.save();core.load();assert.deepEqual(prices(),firstPrices);
const {WIDEHANGA_FLAVORS} = await import("../js/daily/shop-catalogs.js");
const day19 = { ...core.state, chapter: 2, day: 19, weatherSeed: 123 };
const availableDeals = WIDEHANGA_FLAVORS.filter(id => shopFlavorPrice(DB.flavorById[id], WIDEHANGA_FLAVORS, day19) < DB.flavorById[id].price);
assert.equal(availableDeals.length, 2);
assert(availableDeals.every(id => (DB.flavorById[id].chapter_min || 1) <= 2), "未発売のライム・ビスケットで柚ヶ谷の特価枠を消費しない");
growth.setGrowthPreview(false);assert.deepEqual(prices(),SHOP_FLAVORS.map(id=>DB.flavorById[id].price));
// 単体の美学は、人のマスを灯し選んだ一種の一台だけ。旧来の単体を弱くしない。
growth.setGrowthPreview(true);core.newGame();growth.ensureGrowth().nodes=["M-S2"];
const singleCs={mode:"rehearsal",chapter:1,mix:{double_apple:12},masteryAtStart:{double_apple:60}};
const singleBase=evaluateMix(singleCs).score;singleCs.singleStyle=true;
assert.equal(evaluateMix(singleCs).score,singleBase+4,"灯したその場で身につく（SBD163）");
assert.equal(evaluateMix({...singleCs,masteryAtStart:{}}).score,singleBase,"熟練度が無ければ加点しない");
assert.equal(evaluateMix({...singleCs,singleStyle:false}).score,singleBase);
const duo={...singleCs,mix:{double_apple:10,mint:2}};assert.equal(evaluateMix(duo).score,evaluateMix({...duo,singleStyle:false}).score);
// 会心の中央・教材・自動落下と、勝負勘の隣接工程・再読込・上限。
growth.setGrowthPreview(true);core.newGame();growth.ensureGrowth().nodes=["K15","K16","K21"];
assert(effects.growthCritical(core.state,.05,.5));assert(!effects.growthCritical(core.state,.051,.5));
assert(!effects.growthCritical(core.state,0,.5,{tutorial:true}));assert(!effects.growthCritical(core.state,0,.5,{automatic:true}));
assert(!effects.growthCritical(core.state,NaN,.5));assert(!effects.growthCritical(core.state,0,0));
let phaseCs={mode:"tournament",holes:{skipped:false}};
assert.equal(effects.settleGrowthPhase(core.state,phaseCs,"mix",{score:80},true),80);
let phaseRes={score:80,grade:"A"};assert.equal(effects.settleGrowthPhase(core.state,phaseCs,"holes",phaseRes,false),82);
assert.equal(effects.settleGrowthPhase(core.state,phaseCs,"holes",phaseRes,false),82,"再採点で積み増さない");
phaseCs=JSON.parse(JSON.stringify(phaseCs));phaseRes=JSON.parse(JSON.stringify(phaseRes));
assert.equal(effects.settleGrowthPhase(core.state,phaseCs,"holes",phaseRes,false),82,"保存された元の点から再評価する");
assert.equal(effects.settleGrowthPhase(core.state,phaseCs,"heat",{score:80},true),80,"二つ前の会心を使い回さない");
assert.equal(effects.settleGrowthPhase(core.state,phaseCs,"steam",{score:99},true),100);
assert.equal(effects.settleGrowthPhase(core.state,phaseCs,"pull",{score:0,failed:true},true),0);
assert.equal(effects.settleGrowthPhase(core.state,phaseCs,"care1",{score:80},false),80,"失敗は次の会心を作らない");
{
  const {growthRules} = await import("../js/core/growth-mode.js");
  const cup = {mode:"tournament",holes:{skipped:true},tournamentFormat:{rounds:2}};
  const settle = (step, result, hit = true) => effects.settleGrowthPhase(core.state,cup,step,result,hit);
  settle("mix",{score:80});
  assert.equal(settle("heat",{score:80}),82,"穴あけを飛ばすと配合の次が炭焼き");
  assert.equal(settle("steam",{score:80}),82,"旧版は連続でも2点");
  growthRules.mode = "level";
  try {
    const steam = {score:80};
    assert.equal(settle("steam",steam),83,"配合と炭焼きの連続成功");
    assert.equal(steam.growthNextBonus,3);
    assert.equal(settle("steam",JSON.parse(JSON.stringify(steam))),83,"継ぎ火を再読込で重ねない");
    const pull = {score:99};
    assert.equal(settle("pull",pull),100);
    assert.equal(pull.growthPhaseBonus,1,"満点までに入った分だけ表示");
    assert.equal(settle("care1",{score:80}),83,"3工程以上の連続成功でも3点");
    const last = {score:80};
    assert.equal(settle("care2",last),83);
    assert.equal(last.growthNextBonus,0,"最終調整の先を予告しない");
    assert.equal(settle("pull",{score:0,failed:true}),0);
    assert.equal(settle("care1",{score:80}),80,"失敗で連続成功は途切れる");
    assert.equal(settle("care2",{score:80}),82,"直前だけ成功なら2点");
  } finally { growthRules.mode = "board"; }
}
const rehearsal={mode:"rehearsal"}, rehearsalRes={score:80};effects.settleGrowthPhase(core.state,rehearsal,"heat",rehearsalRes,true);
assert.deepEqual(rehearsalRes,{score:80});assert.deepEqual(rehearsal,{mode:"rehearsal"});
const ringCs={mode:"tournament",chapter:2,pullDone:true,pull:{smokeRings:3}};
for (const smokeRings of [0,1,3,3]) {
  ringCs.pull.smokeRings=smokeRings;
  assert.equal(bonusOf(ringCs).bonus,smokeRings ? .5 : 0,"煙の輪は成功した一台につき一度だけ加点");
}
ringCs.failed=true;assert.equal(bonusOf(ringCs).bonus,0);
const {steamClimate}=await import("../js/craft/steam-climate.js");
for(const rainy of [false,true])for(const ambientC of [10,19,23,30]){
 const actual=steamClimate({rainy,ambientC}), precise=steamClimate({rainy,ambientC,precision:true});
 assert.equal(precise.offset,actual.offset*.5);assert.equal(precise.transfer,1+(actual.transfer-1)*.5);
 assert.equal(precise.rainy,rainy);assert.equal(precise.ambientC,ambientC);
}
const {steamSecondsOf}=await import("../js/craft/steam-time.js");
assert.equal(steamSecondsOf({mode:"rehearsal",steamSeconds:0}),10);
assert.equal(steamSecondsOf({mode:"rehearsal",steamSeconds:0,zeroSteam:true}),0);
assert.equal(steamSecondsOf({mode:"tutorial",steamSeconds:0,zeroSteam:true}),10);
growth.setGrowthPreview(false);assert(!effects.growthCritical(core.state,0,.5));assert.equal(bonusOf({...ringCs,failed:false}).bonus,0);
growth.setGrowthPreview(true);core.newGame();
const {NODES}=await import("../js/core/growth-board-layout.js");
growth.ensureGrowth().nodes=[NODES.find(n=>n.feature==="insurance").id];
let insured={mode:"tournament"};assert.equal(effects.useGrowthInsurance(core.state,insured,"leaf"),true);
insured=JSON.parse(JSON.stringify(insured));assert.equal(effects.useGrowthInsurance(core.state,insured,"burnt"),false);
assert.equal(insured.growthInsuranceKind,"leaf");assert.equal(effects.useGrowthInsurance(core.state,{mode:"rehearsal"},"leaf"),false);
assert.equal(effects.useGrowthInsurance(core.state,{mode:"tournament"},"invalid"),false);
growth.setGrowthPreview(false);assert.equal(effects.useGrowthInsurance(core.state,{mode:"tournament"},"leaf"),false);
// 廃止した差し入れのK20は同じ開放ID・支払のまま人柄のマスになる。火種2のマスなので恩恵も2マス分の+10%（SBD112。人柄の基準は SBD160 で1→2）。
growth.setGrowthPreview(true);core.newGame();const replacement=growth.ensureGrowth();
Object.assign(replacement,{nodes:["K20"],paid:{K20:{any:1,body:1}},hidane:{any:3,body:4,sense:0,wisdom:0}});
const replacementBefore=JSON.stringify(replacement),rawBefore=JSON.stringify(core.state.stats);
core.save();core.load();assert.equal(JSON.stringify(growth.ensureGrowth()),replacementBefore);
assert.deepEqual(board.NODE_BY_ID.K20.links,["B9"]);assert.equal(effects.boardPerks(["K20","K20"]).charm,10);
assert.equal(effects.growthSkill(core.state,"K20"),false);assert.equal(JSON.stringify(core.state.stats),rawBefore);
core.state.growth.nodes=[];stats.gainAffinity("naru",5,{onGain(){}});
const withoutK20=(core.state.affinity.naru||0)+(core.state.affinityCarry.naru||0);
core.state.affinity.naru=0;core.state.affinityCarry.naru=0;core.state.growth.nodes=["K20"];
stats.gainAffinity("naru",5,{onGain(){}});
const withK20=(core.state.affinity.naru||0)+(core.state.affinityCarry.naru||0);
assert(Math.abs(withK20-withoutK20-.425)<1e-10,"5ポイントの通常交流へ10%を端数込みで加え、既存の0.85ペースを一度掛ける");
// 同じ手動判定で比較。追加点は総合だけに入り、会心・工程の採点や成功幅は据え置き。
growth.setGrowthPreview(true); core.newGame();
{
 const gr = growth.ensureGrowth();
 const widths = () => ["holes","heat","pull"].map(key => skill.window({}, key));
 const plainWidths = widths();
 const craft = {
   mode:"tournament", chapter:2, mix:{rose:6,lavender:6}, stats:{craftQuality:80}, pullDone:true,
   holes:{score:80,manualJusts:24,targets:24},
   heat:{score:80,manualJusts:3,timings:Array(3).fill({phase:"just"})},
   pull:{score:80,manualJusts:2}, careHistory:[{score:30,manualJusts:1},{score:80,manualJusts:1}],
 };
 const base = finalize(structuredClone(craft));
 assert.equal(bonusOf(craft).bonus,0);
 gr.nodes = ["M-B3"];
 assert.equal(finalize(structuredClone(craft)).total,base.total,"洞吹の新しい技で大会の低い工程は補わない");
 gr.nodes = ["M-B2"];
 assert.equal(bonusOf({...craft,heat:null}).bonus,0,"花を重ねて調整しても加点しない");
 for (const count of [1,2,3,4]) {
   const heat = {timings:Array(count).fill({phase:"just"}),manualJusts:count};
   assert.equal(bonusOf({...craft,heat}).bonus,1.2,"炭の個数で満点が変わらない");
 }
 assert.equal(bonusOf({...craft,heat:{...craft.heat,manualJusts:1}}).bonus,.4);
 gr.nodes = ["M-B4"];
 assert.equal(bonusOf(craft).bonus,1.2);
 assert.equal(bonusOf({mode:"rehearsal",holes:{targets:24,manualJusts:1}}).bonus,.1);
 assert.equal(bonusOf({mode:"rehearsal",pull:{manualJusts:5},careHistory:[{manualJusts:4},{manualJusts:4}]}).bonus,.4,"吸い続けても一定以上は増えない");
 gr.nodes = ["M-B4","M-B2"];
 assert.deepEqual(widths(),plainWidths);
 for (const change of [{mode:"tutorial"},{mode:"drill"},{failed:"burnt"}]) assert.equal(bonusOf({...craft,...change}).bonus,0);
 assert.equal(bonusOf({mode:"tournament",heat:{just:3},pull:{justs:2},holes:{judges:{excellent:24}}}).bonus,0,"手動判定のない記録へは遡って足さない");
 const scored = finalize(structuredClone(craft));
 assert.equal(scored.total,base.total+2);
 assert.equal(scored.gradeScore,base.gradeScore);
 assert.deepEqual(scored.parts,base.parts);
 assert.deepEqual(scored.bonusNotes,["キルショット +0.8","紅炎 +1.2"]);
 assert.equal(finalize(JSON.parse(JSON.stringify(scored))).total,scored.total);
 gr.nodes = board.NODES.filter(n => n.board === "body").map(n => n.id);
 assert.equal(bonusOf({mode:"tournament"}).bonus,2.2,"手動成功なしの第一印象は据え置き");
 assert.equal(bonusOf({...craft,mode:"rehearsal"}).bonus,2,"大会以外では手動成功だけ");
 assert.equal(bonusOf(craft).bonus,2.6,"才能盤で第一印象と両方の技を重ねた時の最大加点");
 const totals = [0,1,2,3].map(manualJusts => bonusOf({mode:"tournament",heat:{...craft.heat,manualJusts}}).bonus);
 assert(totals.every((n,i)=>i===0 || n>totals[i-1]),"全取得時でもEXCELLENTを重ねると総合が伸びる");
 growth.setGrowthPreview(false);
 assert.equal(bonusOf(craft).bonus,0);
}
console.log("[growth effects] PASS: additive legacy growth, 160+67=227, no resource use or repeated LOAD gain, condition boundaries, fractional affinity, UI totals, leaf/mastery/gauge/heat/pull/stage and mode off");
// 集団交流は一行動。各人の初回・交流の幅だけを重複なく数える（SPEC X1/X2/X3/X11）。
growth.setGrowthPreview(true);core.newGame();
const group = growth.ensureGrowth();
assert.equal(growth.awardActionExp({key:"group-test",place:"party",people:["ayatori","volk","ayatori"]}),150);
assert.equal(group.fresh.counts["group-test"],1);
assert.deepEqual(group.firsts.people,["ayatori","volk"]);assert.deepEqual(group.chapterLog[1].people,["ayatori","volk"]);
assert.equal(growth.awardActionExp({key:"group-test",place:"party",people:["volk","ayatori"]}),30);
assert.equal(group.fresh.counts["group-test"],2);
assert.deepEqual(group.firsts.places,["party"]);
assert.equal(growth.awardActionExp({key:"group-test",place:"party",people:["volk","ayatori"]}),30);
assert.equal(growth.awardActionExp({key:"group-test",place:"party",people:["volk","ayatori"]}),24);
growth.setGrowthPreview(false);
console.log("[growth effects] PASS: group action XP occurs once; first-person and breadth ledgers count unique real guests");
growth.setGrowthPreview(true);core.newGame();
const calling = growth.ensureGrowth();calling.nodes.push("M-B1");
assert.equal(effects.callingSalesBonus(core.state,{bonusRate:1}),1000,"lit grants sales right away (SBD163)");
const callingBefore=JSON.stringify(core.state);
for(const [rate,pay] of [[1.15,1150],[1,1000],[.5,500]]){
  assert.equal(effects.callingSalesBonus(core.state,{bonusRate:rate}),pay);
  assert.equal(effects.callingSalesBonus(core.state,{bonusRate:rate}),pay);
}
assert.equal(JSON.stringify(core.state),callingBefore,"calculating sales cannot spend or stack a saved reward");
assert.equal(effects.callingSalesBonus(JSON.parse(callingBefore),{bonusRate:1}),1000);
growth.setGrowthPreview(false);assert.equal(effects.callingSalesBonus(core.state,{bonusRate:1.15}),0);
console.log("[growth effects] PASS: learned calling grants 1150/1000/500 at normal condition rates; preview off, unlearned and repeated reads preserve old state");

// M-W5「Точность」は大会の提供・調整の確定した適温だけを数える。
{
  core.newGame(); growth.setGrowthPreview(true);
  const gr = growth.ensureGrowth();
  const ideal = { score: 85, temp: .5, inZone: true };
  const craft = { mode: "tournament", chapter: 4, mix: { grape: 8, mint: 4 }, equip: {},
    stats: { craftQuality: 85 }, holes: { score: 85 }, heat: { score: 85 },
    pullDone: true, pull: ideal, careHistory: [ideal, ideal] };
  const base = finalize(structuredClone(craft));
  assert.equal(bonusOf(craft).bonus, 0);
  gr.nodes = ["M-W5"];
  const scored = finalize(structuredClone(craft));
  assert.equal(scored.total, base.total + 1.2);
  assert.deepEqual(scored.bonusNotes, ["Точность +1.2"]);
  assert.equal(scored.gradeScore, base.gradeScore);
  assert.deepEqual(scored.parts, base.parts);
  for (const chapter of [1, 2, 3, 4]) {
    const tournamentFormat = formatForChapter(chapter);
    const cup = { ...craft, chapter, tournamentFormat, careHistory: Array(tournamentFormat.rounds).fill(ideal) };
    assert.equal(bonusOf(cup).bonus, 1.2, "調整の回数が増えても全適温の点は同じ");
    cup.careHistory.pop();
    assert.equal(bonusOf(cup).bonus, [0, .6, .8, .9, .9][chapter], "最後の調整を数える");
  }
  assert.equal(bonusOf({ ...craft, careHistory: [], care: ideal }).bonus, .4, "調整中の仮の温度は数えない");
  assert.equal(bonusOf({ ...craft, careHistory: [ideal, { ...ideal, inZone: false }, ideal] }).bonus, .8, "終了時の判定を使用し、3回目は数えない");
  for (const record of [{ ...ideal, skipped: true }, { ...ideal, failed: "cold" }, { score: 85, temp: .5 }, { inZone: true }]) {
    assert.equal(bonusOf({ ...craft, careHistory: [record] }).bonus, .4);
  }
  for (const change of [{ mode: "tutorial" }, { mode: "rehearsal" }, { mode: "home" }, { failed: "burnt" }, { pullDone: false }]) {
    assert.equal(bonusOf({ ...craft, ...change }).bonus, 0);
  }
  gr.nodes.push("M-W8");
  assert.equal(bonusOf({ ...craft, mix: { grape: 6, mint: 6 } }).bonus, 1.2, "グレープが同率なら通常加点");
  assert.equal(bonusOf(craft).bonus, 2.6, "グレープの王道の発動時は1回0.2点");
  core.state.tournament.craft = finalize(structuredClone(craft));
  core.save(); core.load();
  const loaded = finalize(core.state.tournament.craft);
  assert.equal(loaded.total, base.total + 2.6);
  assert.deepEqual(loaded.bonusNotes, ["グレープの王道・受け止め +2.0", "Точность +0.6"]);
  growth.setGrowthPreview(false);
  assert.equal(bonusOf(craft).bonus, 0);
}

// M-W8: 「一段」の初期補正は総合+2。キルショットと紅炎の併用上限、前夜調整と同じ。
const {createCh3TournamentEvaluate}=await import("../js/core/ngplus-measurement.js");
core.newGame();growth.setGrowthPreview(true);
const grapeGrowth=growth.ensureGrowth();grapeGrowth.nodes=["M-W8"];grapeGrowth.learned=["M-W8"];
const grapeCup=(score=85,mix={grape:5,lemon:4,mint:3})=>({mode:"tournament",chapter:3,mix,pullDone:true,
 stats:{craftQuality:score},holes:{score},heat:{score},careHistory:[{score},{score}],equip:{}});
assert.equal(effects.grapeReceptionBonus(core.state,grapeCup(),DB.flavorById),2,"過半数でなくても単独最多なら主役");
for(const mix of [{grape:6,lemon:6},{grape:3,lemon:9},{ice_grape:12},{grape:1,unknown_grape:11},{grape:12,lemon:-1},{grape:12,lemon:NaN}]) {
 assert.equal(effects.grapeReceptionBonus(core.state,grapeCup(85,mix),DB.flavorById),0);
}
const grouped={...DB.flavorById,other_grape:{family:"grape"}};
assert.equal(effects.grapeReceptionBonus(core.state,grapeCup(85,{grape:3,other_grape:3,lemon:5}),grouped),2);
assert.equal(effects.grapeReceptionBonus(core.state,grapeCup(85,{grape:3,other_grape:3,lemon:6}),grouped),0);
for(const change of [{mode:"tutorial"},{mode:"rehearsal"},{failed:"burnt"},{pullDone:false}]){
 assert.equal(effects.grapeReceptionBonus(core.state,{...grapeCup(),...change},DB.flavorById),0);
}
grapeGrowth.nodes=[];assert.equal(finalize(grapeCup()).total,85,"灯していなければ効かない");
grapeGrowth.nodes=["M-W8"];
grapeGrowth.learned=["M-W8"];
const cup=finalize(grapeCup());assert.equal(cup.total,87);assert.deepEqual(cup.bonusNotes,["グレープの王道・受け止め +2.0"]);
for(let i=0;i<3;i++){finalize(cup);assert.equal(cup.total,87);assert.equal(cup.bonusNotes.length,1);}
core.state.tournament.craft=cup;core.save();core.load();
assert.equal(finalize(core.state.tournament.craft).total,87,"JSON SAVE/LOAD後も加点は一度分");
assert.equal(finalize(grapeCup(99.5)).total,100,"上限は100のまま");
const stacked=growth.ensureGrowth();stacked.nodes=["M-W8","M-B2"];stacked.learned=["M-W8","M-B2"];
const grapeHeat = grapeCup(85,{grape:6,rose:4,jasmine:2});
assert.equal(finalize(grapeHeat).total,87,"花2種では紅炎が出ない");
Object.assign(grapeHeat.heat,{manualJusts:3,timings:Array(3).fill({phase:"just"})});
assert.equal(finalize(grapeHeat).total,88.2,"紅炎とグレープの王道は一度ずつ重なる");
stacked.nodes=["M-W8"];stacked.learned=["M-W8"];
growth.setGrowthPreview(false);assert.equal(finalize(grapeCup()).total,85);growth.setGrowthPreview(true);
assert.equal(effects.LESSON_TUNING.grapeReception,2);assert.equal(effects.LESSON_TUNING.grapeReception,effects.LESSON_TUNING.precisionCap);
const voteImpact=[];
for(const base of [50,80,82,83,84,85,86,87,88,90,98]){
 const evaluate=createCh3TournamentEvaluate({performanceOf:(scenario)=>({rounds:[base,base,base,scenario.final],processScores:[]})});
 const tally={base,boosted:base+2,seeds:200,baselineWins:0,boostedWins:0,rankChanged:0,votesChanged:0};
 for(let seed=1;seed<=200;seed++){
  const old=evaluate({id:"baseline",final:base},seed,{p:0});const next=evaluate({id:"grape",final:Math.min(100,base+2)},seed,{p:0});
  assert(next.rank<=old.rank,"同じルール・同じseedで小さな補正が順位を悪化させない");
  tally.baselineWins+=Number(old.rank===1);tally.boostedWins+=Number(next.rank===1);tally.rankChanged+=Number(old.rank!==next.rank);
  tally.votesChanged+=Number(JSON.stringify(old.votes)!==JSON.stringify(next.votes));
 }
 voteImpact.push(tally);
}
assert.equal(voteImpact[0].boostedWins,0,"人のマスを灯しても低い制作点は勝利にならない");
// 比較票を導入する前の保存は、途中からも開始時の方式で投票する。
const legacyTournament = await import("../js/chapters/ch3-tournament-state.js");
function savedBoundaryVote(rounds, version) {
  const value = { chapter: 3, day: 42, weatherSeed: 1, flags: {} };
  const progress = legacyTournament.startAttempt(value, { careHistory: [] });
  delete progress.comparisonBallot;
  delete progress.personalBallots;
  delete progress.rivalForm;
  // 接戦の配り方（VBD04）より前の保存。
  delete progress.closeRace;
  delete progress.judged;
  // 最終評価だけで決める試合（FVO02）より前の保存。
  delete progress.finalOnly;
  progress.rulesVersion = version;
  if (version === 1) {
    delete progress.rulesVersion;
    delete progress.baseVotes;
  }
  const saved = JSON.parse(JSON.stringify(progress));
  for (const [round, performance] of rounds.entries()) {
    assert(legacyTournament.castVotes(saved, round, performance, null, 0));
  }
  const player = legacyTournament.standings(saved).find(row => row.id === "hajime");
  return { rank: player.rank, points: player.points };
}
assert.deepEqual(savedBoundaryVote([80, 84, 80, 82], 1), { rank: 2, points: 9 });
assert.deepEqual(savedBoundaryVote([80, 84, 80, 84], 1), { rank: 1, points: 11 });
assert.deepEqual(savedBoundaryVote([83, 88, 83, 85], 3), { rank: 2, points: 10 });
assert.deepEqual(savedBoundaryVote([83, 88, 83, 87], 3), { rank: 1, points: 12 });

// seed 6 の新規挑戦は最終評価だけで決める（FVO02）。最後の出来が89から91へ2上がると、審査の票が14から17に増え、逆転する。
const currentBoundary = createCh3TournamentEvaluate({ performanceOf: scenario => ({ rounds: [83, 88, 83, scenario.final] }) });
const currentWithout = currentBoundary({ id: "without", final: 89 }, 6, { p: 0 });
const currentWith = currentBoundary({ id: "with", final: 91 }, 6, { p: 0 });
assert.equal(currentWithout.rank, 2);
assert.equal(currentWith.rank, 1);
// 画面の票は接戦に詰めて配る（VBD04）。審査の票（4・3・2・1点と基礎票）は14票と17票。
function judgedHajime(final) {
  const value = { chapter: 3, day: 42, weatherSeed: 6, flags: {} };
  const progress = legacyTournament.startAttempt(value, { careHistory: [] });
  for (const [round, performance] of [83, 88, 83, final].entries()) assert(legacyTournament.castVotes(progress, round, performance, null, 0));
  assert(progress.closeRace);
  return progress.baseVotes.hajime + Object.values(progress.judged).reduce((sum, row) => sum + row.hajime, 0);
}
assert.equal(judgedHajime(89), 14);
assert.equal(judgedHajime(91), 17);
assert(currentWith.votes.hajime > currentWithout.votes.hajime);
console.log("[grape lesson] PASS: family/unique-most, learned/off/failure, +2 once/cap/SAVE/LOAD, legacy/current C3 vote totals and rank boundaries",JSON.stringify(voteImpact));
{
 // #2213・オーナー判断 2026-11-04 案1: K11「火の番」は、熱管理の交換でトングで持ってくる焼き炭の焼け具合を1段よくする。
 const { replacementCoals, FIRE_KEEPER_STEP, HEAT_GRADES } = await import("../js/craft/heat_logic.js");
 assert.deepEqual(Object.keys(FIRE_KEEPER_STEP).sort(), Object.keys(HEAT_GRADES).sort(), "全ての焼け具合に1段上が決まっている");
 assert.deepEqual(FIRE_KEEPER_STEP, { raw:"early", early:"pre", pre:"just", just:"just", hot:"just", over:"hot" });
 const rank = g => HEAT_GRADES[g].hp + HEAT_GRADES[g].hs;
 for (const [from, to] of Object.entries(FIRE_KEEPER_STEP)) assert(rank(to) >= rank(from), `${from}→${to}: 熱の戻り・持ちが悪くならない`);
 assert.deepEqual(replacementCoals(["pre","over","just"], 4), { batch:["pre","over","just"], picks:["pre","over","just","pre"] }, "K11なしは最初の炭焼きそのまま");
 assert.deepEqual(replacementCoals(["pre","over","just"], 2, { fireKeeper:true }), { batch:["just","hot","just"], picks:["just","hot"] }, "K11ありは1段だけ上がる（二重に上がらない）");
 assert.deepEqual(replacementCoals(undefined, 2, { fireKeeper:true }), { batch:null, picks:[] }, "焼いた記録が無い台は標準の焼き炭のまま");
 assert.equal(effects.SKILL_TUNING.coalReplacement, undefined, "旧効果（交換の炭焼きのジャスト幅×1.2）は残さない");
 console.log("[K11 fire keeper] PASS: tong-fetched coals step one grade toward just, no double step, standard coals without a record");
}
growth.setGrowthPreview(false);


// #3116: named squares describe their real perk; stage feature adds its own score.
{
 growth.setGrowthPreview(true); core.newGame(); growth.ensureGrowth();
 const { FEATURES, NOTABLES } = await import("../js/core/growth-board-data.js");
 // 近くの帯の金のマス（B3・S5・W9）は 単位×2×2（近くの帯は×2。SBD111。金のマスは SBD162 で×1.5→×2）
 const expected = { B3:{charm:8}, B19:{charm:10,stage:.3}, B21:{sleep:18},
  S5:{dodge:8}, S21:{breath:40}, S25:{breath:48}, W9:{leaf:8}, W14:{tongue:10}, W24:{coal:12} };
 assert.equal(board.NODES.filter(n=>n.notable).length,9);
 for(const [id, perks] of Object.entries(expected)) {
  assert.deepEqual(Object.fromEntries(Object.entries(effects.boardPerks([id])).filter(([,v])=>v!==0)),perks,id);
  assert.deepEqual(effects.boardPerks([id,id]),effects.boardPerks([id]),`${id}: duplicate IDs do not stack`);
 }
 for(const feature of Object.keys(FEATURES)) {
  const nodes=board.NODES.filter(n=>n.feature===feature); assert.equal(nodes.length,1,feature);
  core.state.growth.nodes=[nodes[0].id]; assert(effects.growthFeature(core.state,feature),feature);
  core.state.growth.nodes=[]; assert(!effects.growthFeature(core.state,feature),feature);
 }
 const savedSense = {growth:{nodes:["S7"]}};
 assert.equal(effects.steamRecoveryBonus({}),0);
 assert.equal(effects.steamRecoveryBonus(savedSense),.3,"既存のS7取得済みセーブにも反映");
 growth.setGrowthPreview(false); assert.equal(effects.steamRecoveryBonus(savedSense),0);
 growth.setGrowthPreview(true);
 const reserve = core.state.growth.hidane.any;
 core.state.growth.hidane.any=99;
 const recoveryPath=board.pathTo("S7",new Set()).path;
 assert(board.replay(core.state.growth,recoveryPath).pending.includes("S7"));
 assert.equal(effects.steamRecoveryBonus(core.state),0,"仮置き中は基本時間");
 assert(board.commitPending(recoveryPath).some(n=>n.feature==="steamRecovery"));
 assert.equal(effects.steamRecoveryBonus(core.state),.3);
 assert.equal(FEATURES.steamRecovery.bonus,.3,"効き目はデータの bonus（文章には数字を出さない。2026-12-13 の改修）"); assert.doesNotMatch(FEATURES.steamRecovery.text,/\d/);
 core.state.growth.nodes=[]; core.state.growth.hidane.any=reserve;
 assert.match(NOTABLES.friendly.text,/交流/); assert.match(NOTABLES.friendly.text,/固定分は除く/);
 assert.match(NOTABLES.ironsleep.text,/回復/); assert.match(NOTABLES.fire_eye.text,/蒸らし/);
 assert.match(NOTABLES.hairbreadth.text,/リフレッシュ/); assert.match(NOTABLES.leaf_eye.text,/吸いすぎ/);
 assert.equal(FEATURES.stage.bonus,.3,"効き目はデータの bonus（文章には数字を出さない。2026-12-13 の改修）");
 core.state.chapter=3;
 const route=["B1","B4","B7","B18"];
 const cup=()=>({mode:"tournament",chapter:3,pullDone:true,mix:{},holes:{score:80},heat:{score:80},
  stats:{craftQuality:80},careHistory:[{score:80},{score:80}]});
 const { finalize: score }=await import("../js/craft/score.js");
 core.state.growth.nodes=route;
 assert.equal(bonusOf(cup()).bonus,1,"B18 keeps its existing score before stage feature (華 0.4×中ほど2.5。SBD160)");
 const before=score(cup()).total;
 core.state.growth.nodes=[...route,"B19"];
 assert(Math.abs(bonusOf(cup()).bonus-1.3)<1e-9);
 const after=Math.round((before+.3)*10)/10;
 assert.equal(score(cup()).total,after,"B19 alone increases actual final score by 0.3");
 assert.equal(effects.boardPerks(board.NODES.map(n=>n.id)).stage,2.2);
 assert.equal(board.perkTotals("body",new Set()).find(p=>p.key==="stage").max,2.2);
 const capped=cup(); capped.holes.score=capped.heat.score=capped.stats.craftQuality=100; capped.careHistory.forEach(c=>c.score=100);
 assert.equal(score(capped).total,100,"B19 does not exceed the score cap");
 assert.equal(effects.boardPerks(["B19"]).charm,10,"keep existing charm instead of replacing it");
 const once=score(cup()); for(let i=0;i<3;i++)assert.equal(score(once).total,after);
 core.save(); core.load(); assert.equal(score(cup()).total,after,"SAVE/LOAD does not multiply stage bonus");
 core.state.growth.nodes=["B19"];
 assert.equal(bonusOf(cup()).bonus,.3,"stage also works on an old save without its approach route");
 // 華の最初の1点と✦の0.3点は満額。華の超過分だけを15%にする。
 for (const [ids, points] of [
  [["B18","B14"], 1.2],
  [["B17"], 1.2],
  [["B18","BG4"], 1.2],
  [["B18","B14","B15"], 1.3],
  [["B18","B14","B15","B17","BG4"], 1.9],
 ]) {
  core.state.growth.nodes=ids;
  assert.equal(bonusOf(cup()).bonus,points,ids.join("+"));
  core.state.growth.nodes=[...ids,"B19","B19"];
  assert.equal(bonusOf(cup()).bonus,Number((points+.3).toFixed(1)),"✦は華を重ねても1回だけ満額加算");
 }
 const fullStage=score(cup());
 assert.equal(fullStage.total,82.2);
 assert.equal(fullStage.gradeScore,80,"大会の第一印象は完成品のランク判定に影響しない");
 assert.deepEqual(fullStage.bonusNotes,["盤の第一印象 +2.2"]);
 assert.equal(score(capped).total,100,"華と✦を重ねても100点が上限");
 assert.equal(bonusOf({...cup(),mode:"practice"}).bonus,0);
 growth.setGrowthPreview(false); assert.equal(bonusOf(cup()).bonus,0);
 console.log("[notable contracts] PASS: all 9 named squares, 6 features, B19 +0.3 actual score, repeats/LOAD/off");
}
// #3117: 眠りマスの上乗せを端数として保存し、睡眠を重ねた時の実回復へ返す。
{
  const { buildCarryPackage } = await import("../js/core/carry.js");
  const { startNextCycle } = await import("../js/core/cycle-start.js");
  const sleepNodes = ["B6", "B2"]; // 通常の眠り＋6%、集約した眠り＋12%（単位は SBD160 で2%→3%）
  const resetSleep = (count) => {
    growth.setGrowthPreview(true); core.newGame();
    growth.ensureGrowth().nodes = sleepNodes.slice(0, count);
  };
  const night = (amount = 14) => { core.state.stamina = 50; return stats.addStamina(amount, { sleep: true }); };
  // 近くの通常の眠りのマスは1つ＋6%（単位3%×近くの帯2。SBD111・SBD160）。14回復の＋6%は一晩0.84で、ほぼ毎晩追加1になる
  for (const [count, expected] of [[0, [14,14,14,14]], [1, [14,15,15,15]], [2, [16,17,16,17]]]) {
    resetSleep(count);
    assert.deepEqual(Array.from({ length: 4 }, () => night()), expected, `${count}マス: 毎晩増えたとは扱わず、整数になった夜だけ返す`);
  }
  resetSleep(1);
  assert.equal(Array.from({ length: 100 }, () => night()).reduce((a,b) => a+b, 0), 1484, "100晩の+6%は合計84。丸めの積み増しをしない");
  resetSleep(2);
  assert.equal(Array.from({ length: 100 }, () => night()).reduce((a,b) => a+b, 0), 1652, "通常と集約を重ねた+18%も元の割合を維持");
  resetSleep(1); night(); night(); night();
  assert(Math.abs(core.state.growth.sleepCarry - .52) < 1e-9);
  core.save(); core.load();
  assert.equal(night(), 15, "SAVE/LOAD後も端数が実回復になる");
  assert(Math.abs(core.state.growth.sleepCarry - .36) < 1e-9);
  core.save(); core.load(); core.save(); core.load();
  assert(Math.abs(core.state.growth.sleepCarry - .36) < 1e-9, "読み直すだけでは端数を増やさない");
  resetSleep(1); night(); night(); night();
  startNextCycle(buildCarryPackage(core.state));
  assert.equal(night(), 15, "NG+の能力引継ぎで端数も一度だけ引き継ぐ");
  resetSleep(1); night();
  const carry = core.state.growth.sleepCarry;
  assert.equal(stats.addStamina(0, { sleep: true }), 0);
  assert.equal(core.state.growth.sleepCarry, carry, "回復0の前夜に端数を払い出さない");
  core.state.stamina = 50; assert.equal(stats.addStamina(14), 14);
  assert.equal(core.state.growth.sleepCarry, carry, "休憩では睡眠端数を使わない");
  stats.addStamina(-4, { sleep: true });
  assert.equal(core.state.growth.sleepCarry, carry, "消耗では端数を触らない");
  growth.setGrowthPreview(false); assert.equal(night(), 14);
  assert.equal(core.state.growth.sleepCarry, carry, "盤無効時は端数も凍結");
  growth.setGrowthPreview(true); core.state.growth.nodes = [];
  assert.equal(night(), 14); assert.equal(core.state.growth.sleepCarry, carry, "組み直して眠り無しの間は端数を払い出さない");
  core.state.growth.nodes = sleepNodes.slice(0, 1);
  core.state.stamina = stats.maxStamina(); assert.equal(stats.addStamina(14, { sleep: true }), 0);
  assert.equal(core.state.growth.sleepCarry, 0, "満タンの余りは貯めない");
  core.state.stamina = stats.maxStamina() - 1; assert.equal(stats.addStamina(14, { sleep: true }), 1);
  assert.equal(core.state.growth.sleepCarry, 0, "上限に切られた回復の端数も残さない");
  for (const invalid of [undefined, NaN, Infinity, -1, 1, "0.9"]) {
    core.state.growth.sleepCarry = invalid;
    assert.equal(night(), 14);
    assert(Math.abs(core.state.growth.sleepCarry - .84) < 1e-9, "旧保存の欠落/不正な端数は0から始める");
  }
  for (const [nodes, lavender, base] of [[[], false, 14], [["K03"], false, 15.4], [["M-S3"], true, 16.8], [["K03", "M-S3"], true, 18.48]]) {
    resetSleep(1); core.state.growth.nodes.push(...nodes);
    core.state.growth.learned = nodes.filter(id => id === "M-S3");
    if (lavender) core.state.flags._home_lavender_sleep = `${core.state.chapter}:${core.state.day}`;
    const sum = Array.from({ length: 100 }, () => night()).reduce((a,b) => a+b, 0);
    assert.equal(sum, Math.round(base) * 100 + Math.floor(base * .06 * 100 + 1e-9), "K03/ラベンダーの基礎回復丸めは維持、盤の上乗せ（近くの眠り1マス＝＋6%。SBD160）だけ蓄積");
  }
  resetSleep(1); night();
  startNextCycle(buildCarryPackage(core.state), {groups:{stats:false}});
  assert.equal(core.state.growth?.sleepCarry, undefined, "能力を引き継がないNG+では睡眠端数も渡さない");
  core.newGame(); assert.equal(core.state.growth, undefined, "NEW GAMEに前の保存の端数を漏らさない");
  growth.setGrowthPreview(false);
  console.log("[sleep carry] PASS: 0/1/2 nodes, repeated nights, SAVE/LOAD/NG+, cap, off, respec and K03/lavender");
}


// SBD160（2026-12-04）: 分かりやすい恩恵を2つ足した。理論盤の「学び」はもらう経験値、感覚盤の「勘」はパッキースロットの上乗せの経験値。
{
  growth.setGrowthPreview(true); core.newGame(); const g = growth.ensureGrowth();
  core.state.chapter = 1;
  const id = (b, perk) => board.boardNodes(b).filter(n => n.kind === "stat" && n.perk === perk).map(n => n.id);
  assert.equal(id("wisdom", "exp").length, 3, "学びは理論盤に3マス（近く・中ほど・色のマスの先）");
  assert.equal(id("sense", "luck").length, 3, "勘は感覚盤に3マス");
  assert.deepEqual(id("wisdom", "exp").map(n => board.NODE_BY_ID[n].band).sort(), [1, 2, 3]);
  assert.deepEqual(id("sense", "luck").map(n => board.NODE_BY_ID[n].band).sort(), [1, 2, 3]);
  const nearExp = id("wisdom", "exp").find(n => board.NODE_BY_ID[n].band === 1);
  const nearLuck = id("sense", "luck").find(n => board.NODE_BY_ID[n].band === 1);
  assert.equal(effects.boardPerks([nearExp]).exp, 8, "学び（近く）の効き目は合計で確かめる（文章には数字を出さない。2026-12-13 の改修）");
  assert.equal(effects.boardPerks([nearLuck]).luck, 28, "勘（近く）の効き目は合計で確かめる（文章には数字を出さない。2026-12-13 の改修）");
  const gain = (fn) => { const before = g.xp; fn(); return g.xp - before; };
  assert.equal(gain(() => growth.gainExp(100)), 100, "盤なしは100");
  g.nodes = [nearExp];
  assert.equal(gain(() => growth.gainExp(100)), 108, "学び（近く）で＋8%（SBD162 で基準3→4）");
  assert.equal(gain(() => growth.awardSlotExp("big", { actionXp: 50 })), 100, "スロットの上乗せには学びを重ねない（行動の経験値に入っている）");
  g.nodes = [nearLuck];
  assert.equal(gain(() => growth.gainExp(100)), 100, "勘は行動の経験値には効かない");
  assert.equal(gain(() => growth.awardSlotExp("big", { actionXp: 50 })), 128, "勘（近く）でスロットの上乗せ（50×2）に＋28%（SBD162 で基準10→14）");
  // 近くのマスを超える分だけ半分。盤の表示と報酬の計算で同じ合計を使う。
  g.nodes = [...id("wisdom", "exp"), ...id("sense", "luck")];
  const middle = effects.boardPerks(g.nodes.filter(n => board.NODE_BY_ID[n].band <= 2));
  assert.deepEqual([middle.exp, middle.luck], [13, 45.5], "中ほどまで灯すと、近くの効果に中ほどの半分が加わる");
  const all = effects.boardPerks(g.nodes);
  assert.deepEqual([all.exp, all.luck], [19, 66.5], "学びは8＋22÷2、勘は28＋77÷2");
  assert.deepEqual(effects.boardPerks([...g.nodes].reverse().concat(nearExp, nearLuck)), all, "順番や重複で合計が変わらない");
  for (const [key, perk] of [["wisdom", "exp"], ["sense", "luck"]]) {
    const { sum, max } = board.perkTotals(key, new Set(g.nodes)).find(p => p.key === perk);
    assert.deepEqual([sum, max], [all[perk], all[perk]]);
  }
  const actionXp = gain(() => growth.gainExp(100));
  assert.equal(actionXp, 119);
  assert.equal(gain(() => growth.awardSlotExp("big", { actionXp })), 396, "BIGの上乗せは119×2×1.665を最後に丸める");
  g.nodes = [];
  growth.setGrowthPreview(false);
  console.log("[new perks] PASS: 学び (+EXP%, not stacked on slot) and 勘 (+slot EXP%) wired through gainExp");
}

// サクッとジムの会員の運動（#5577・2026-12-19 オーナー決定）: 体力の上限が1回+1・ジムで合わせて+5まで。
// 体調の基準にも同じだけ入り、盤の分（体力の枠の長さ＝最大 − 体調の基準）は変わらない（枠が伸びて飛び出さない）。
{
  const gym = stats;
  core.newGame(); growth.setGrowthPreview(true);
  growth.ensureGrowth();
  core.state.growth.nodes = [];
  const board0 = stats.maxStamina() - stats.maxStamina({ forCondition: true });
  const base = stats.maxStamina(), condition = stats.maxStamina({ forCondition: true });
  assert.equal(gym.trainAtGym({}), 0, "flags の無い値は触らない");
  const gains = [];
  for (let i = 0; i < 7; i++) gains.push(gym.trainAtGym(core.state));
  assert.deepEqual(gains, [1, 1, 1, 1, 1, 0, 0], "1回+1、6回目からは上がらない");
  assert.equal(core.state.flags._gym_stamina, gym.GYM_STAMINA_MAX);
  assert.equal(stats.maxStamina(), base + 5);
  assert.equal(stats.maxStamina({ forCondition: true }), condition + 5);
  assert.equal(stats.maxStamina() - stats.maxStamina({ forCondition: true }), board0, "体力の枠の長さ（盤の分）は変えない");
  assert.equal(gym.gymLiftText(1, core.state), "体力の上限+1（ジムではここまで）");
  assert.equal(gym.gymLiftText(0, core.state), "");
  core.save(); core.load();
  assert.equal(stats.maxStamina(), base + 5, "LOAD のあとも同じ（積み増さない）");
  for (const broken of [99, -3, "x", null, 2.7]) {
    core.state.flags._gym_stamina = broken;
    assert.ok(gym.gymStaminaBonus(core.state) >= 0 && gym.gymStaminaBonus(core.state) <= gym.GYM_STAMINA_MAX, `壊れた値 ${broken} を0〜5に収める`);
  }
  core.state.flags._gym_stamina = 2;
  assert.equal(gym.gymLiftText(1, core.state), "体力の上限+1");
  delete core.state.flags._gym_stamina;
  assert.equal(stats.maxStamina(), base);
  console.log("[gym stamina] PASS: +1 per member workout, capped at +5, condition base follows, board track unchanged");
}
