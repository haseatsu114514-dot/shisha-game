// Isolated native-button regression: actual kuji + save/load, no game/assets/dependencies.
// CHROME_EXECUTABLE_PATH=/path/to/chrome node remake/test/kuji_purchase.mjs
import assert from "node:assert/strict";
import { readFile, mkdtemp, rm } from "node:fs/promises";
import { spawn } from "node:child_process";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import path from "node:path";
import { TOOL_SKINS, MOUTHPIECES, BOND_MOUTHPIECE_BY_ID, ownsSkin, equippedSkin } from "../js/core/tool-skins.js";
import { rotateB, isTip } from "../js/daily/kuji-luck.js";

const read = file => readFile(new URL(file, import.meta.url), "utf8");
// The fixture shares one classic script scope. Keep the declarations and omit module-only export lists.
const strip = source => source
  .replace(/^import .*;\s*$/gm, "")
  .replace(/^export\s*\{[^}]*\};\s*$/gm, "")
  .replace(/^export /gm, "");
const [kuji, core, util, stats, data, travelBudget, galleryProgress, kujiTickets, equipment, kujiReveal, flavorMastery, growthStarter, growthLessons, legacyCastSave, chapterSave, mintoCheki, motionFrame, rules, rigPick, coalStock, growth, ramune, recipeBook] = await Promise.all([
  read("../js/daily/kuji.js"), read("../js/core/state.js"), read("../js/core/util.js"),
  read("../js/core/stats.js"), read("../../data/kuji.json"), read("../js/core/travel-budget.js"),
  read("../js/core/gallery-progress.js"), read("../js/daily/kuji-tickets.js"), read("../../data/equipment.json"),
  read("../js/daily/kuji-reveal.js"), // 結果の札（賞・景品名・重複の表示）。ガラガラと粒子は高速送りでは読み込まない
  // state.js と gallery-progress.js の依存も埋め込み、本番の SAVE/LOAD を通す。
  read("../js/core/flavor-mastery.js"), read("../js/core/growth-starter.js"),
  read("../js/core/growth-lessons.js"), // 現行のセーブでも読込時に migratePersonLessons を通る。
  read("../js/core/legacy-cast-save.js"), read("../js/core/chapter-save.js"),
  read("../js/core/minto-cheki-data.js"), // gallery-progress.js がチェキの絵の一覧（ALL_MINTO_CHEKIS）を読む（PFC14 から）
  read("../js/core/motion-frame.js"), // kuji-reveal.js が縦の舞台かを見る（VPO17。この検査は横の #modal のまま）
  read("../js/core/rules.js"), // くじ券の決まり（GCH25: どのくじにも1枚500円分・上限）は本物を使う
  read("../js/core/home-rig-pick.js"),
  read("../js/core/coal-stock.js"), // 炭の在庫（COAL01）: くじの炭の箱は在庫に加わる。始めの在庫は state.js が作る
  read("../js/core/growth.js"), read("../js/core/ramune.js"),
  read("../js/core/recipe-book.js"), // state.js の読込時の移行が、交流で教わったレシピの補完を通る（MXT03）
]);
const { meta, grades } = JSON.parse(data);
// 入手した色ごとに、どの札に色名が出たかを見る。以前から持つ色の位置は null。
function checkSkins(grade, state, cards, positions, hose = null) {
  for (const [n, id] of grades[grade].aSkins.entries()) {
    const at = positions[n], skin = TOOL_SKINS[id];
    assert.deepEqual(cards.map(text => text.includes(`限定色「${skin.name}」`)), cards.map((_, i) => i === at), grade);
    if (at != null) assert.match(cards[at], /A賞/);
    assert.equal(ownsSkin(state, id), n < positions.length, `${grade}: ${skin.name}の所持`);
  }
  assert.equal(equippedSkin(state, "hose")?.id ?? null, hose);
  assert.equal(equippedSkin(state, "tongs"), null);
}
const growthFn = name => {
  const fn = strip(growth).match(new RegExp("^function " + name + "\\([\\s\\S]*?^\\}", "m"))?.[0];
  assert(fn, name);
  return fn;
};
assert.equal(meta.version, 18);
// v13〜15ではこのC賞の葉が各1玉多かった。初回と補充済みの両方で移行を試す。
const oldExtraLeaves = {
  g1000: ["blueberry", "grapefruit", "cinnamon"], g3000: ["caramel", "cappuccino"],
  g5000: ["chocolate", "grape", "black_tea"], g10000: ["cappuccino"], g20000: [],
};
const ballsOf = box => box.prizes.flatMap((p, i) => Array(p.count).fill(i));
const sorted = prizes => prizes.map(p => JSON.stringify(p)).sort();
const tipsOf = box => box.prizes.filter(isTip).map(p => p.skinId);
// まだ1柄も持っていない人の箱: 移行した箱も新しい箱と同じ景品になる（マウスピースの玉は、まだ出ていない葉の玉の位置に入る）。
function checkMigration(id, old, current) {
  const { prizes } = rotateB(grades[id], old.rotation);
  assert.equal(old.order.length, grades[id].boxSize);
  assert.deepEqual([...current.order].sort((a, b) => a - b), ballsOf(current), id + " 移行後も全玉が定数どおり残る");
  assert.deepEqual(current, { ...old, version: meta.version, prizes: current.prizes, order: current.order });
  assert.deepEqual(sorted(current.prizes), sorted(prizes), id + " 移行後の景品は新しい箱と同じ");
  const used = new Map();
  for (const [pos, index] of old.order.entries()) {
    const before = old.prizes[index], after = current.prizes[current.order[pos]];
    used.set(index, (used.get(index) || 0) + 1);
    if (isTip(after)) {
      assert(pos >= old.drawn && before.rank === "C" && before.flavorId, id + " マウスピースに替わるのは、まだ出ていない葉の玉だけ");
    } else if (before.mouthpieceId) {
      assert.equal(after.rank, "A");
      assert.equal(after.mouthpieceId, before.mouthpieceId);
    } else if (before.rank === "C" && before.flavorId) {
      const removed = oldExtraLeaves[id].includes(before.flavorId) && used.get(index) === before.count;
      if (removed) assert.equal(after.rank, "A", id + " 減らした葉の位置だけA賞に変更");
      else assert.deepEqual({ ...after, count: before.count }, before);
    } else if (old.version < 15 && before.type === "skin") {
      assert.equal(after.rank, "C");
      assert(["skin", "coal"].includes(after.type));
    } else if (id === "g10000" && before.equipId === "flare_amaburst") {
      assert.equal(after.equipId, "frost_silicone");
    } else assert.deepEqual(after, before, id + " 旧景品の位置を維持");
  }
}
// くじ限定の台のくじ券と、機材が重複した時の中古買い取り額を実データで判定する。
const equipById = Object.fromEntries(JSON.parse(equipment).equipment.map(e => [e.id, e]));
// 本番の save（引数は版で変わる。#4716 で force が増えた）を persistState に改名し、回数を数える save で包む。頭が見つからなければ止める
const SAVE_HEAD = /function save\((\{[^)]*\} = \{\})\)/;
assert.match(strip(core), SAVE_HEAD, "state.js の save の頭が見つからない");
const coreWithPersist = strip(core).replace(SAVE_HEAD, "function persistState($1)");
const addMoneySource = stats.match(/export function addMoney\(n, \{ shishaShop = false \} = \{\}\) \{[\s\S]*?\n\}/)?.[0];
assert(addMoneySource, "stats.js の実際の addMoney が見つからない");
const html = `<!doctype html><meta charset="utf-8"><div id="screen"></div><div id="modal"></div><script>
${strip(util)}
${strip(travelBudget)}
let moneyEvents = 0, saves = 0, flavorGrants = 0, renders = 0, reentry = null, settlements = 0, notices = [];
const MAX_MONEY = 999999999, TOURNAMENT_DAY = 14;
${strip(rules.match(/export const COAL_BOX_PIECES[\s\S]*?\nexport const kujiTicketsPerDraw[^\n]*\n/)[0])}
${strip(rules.match(/export const KUJI_ONLY_EQUIPMENT[\s\S]*?export const CUSTOM_STANDS[^\n]*/)[0])}
${strip(rigPick)}
const emit = event => {
  if (event === 'money') { moneyEvents++; const callback=reentry; reentry=null; callback?.(); }
};
const setPortraitStyleSource = () => {}; // state.js registers a config reader at module level; unrelated to kuji.
${strip(mintoCheki)}
${strip(galleryProgress)}
${strip(flavorMastery)}
${strip(recipeBook)}
${strip(growthStarter)}
${strip(growthLessons)}
${strip(legacyCastSave)}
${strip(chapterSave)}
${coreWithPersist}
function save(options) { saves++; return persistState(options); }
${strip(addMoneySource)}
const DB = {kuji:${data}, equipById:${JSON.stringify(equipById)}}, displayName = () => 'リン';
const layers = {screen:document.querySelector('#screen'), modal:document.querySelector('#modal')};
const toast = text => notices.push(text), SE = new Proxy({}, {get: () => () => {}}), prizeArt = () => null; // 音と景品の絵はこの検査の対象外
const skinSetDescription = p => p.desc;
const createKujiAudio = () => SE; // 購入検査ではくじ専用の play・stop も無音にする
const kujiMarkUrl = () => ''; // 当たる物の一覧の賞の印（GCH22）も対象外
function settleGrowth() {
  settlements++;
  const box = state.kuji.g1000;
  const claimed = box?.emptyDay === state.day ? [{grade:'g1000', xp:60, parts:[]}] : [];
  return {claimed}; // 初回の経験値を決める処理は growth_levelup.mjs で実物を検査する
}
const growthSkill = () => false, SKILL_TUNING = {kujiLuck:.2}; // 心得の盤のスキル「くじ運」（K26）は灯していない扱い。効き目は growth_unique_skills.mjs が見る
${strip(await read("../js/daily/kuji-luck.js"))}
const vnTest = {turbo:true}, FLAVOR_BOX_GRAMS = 50, RIO_AWAY_DAY = 3;
function addFlavorStock(id, grams) {
  flavorGrants++;
  state.flavorStock[id] = (state.flavorStock[id] || 0) + grams;
  if (!state.flavors.includes(id)) state.flavors.push(id);
}
${strip(coalStock)}
${strip(ramune)}
${strip(await read("../js/core/tool-skins.js"))}
// このページはモジュールの URL を持たないので、ホースの画像だけページ基準にする。
const imgFileUrl = rel => "img/" + rel;
${strip(await read("../js/looks/vertical/tool-art.js"))}
${strip(await read("../js/looks/vertical/hose-preview.js"))}
// 初回特典は実際の受取判定を使う。上限・レベルアップと周回の検査は growth_levelup.mjs。
const MAX_LEVEL = 99, BOARD_TOTAL = 222, growthEnabled = () => true, levelTrial = () => false, levelSystem = () => true;
const ensureGrowth = () => state.growth ||= { level:1, xp:0, earned:0, hidane:{any:0}, rewards:{} };
function gainExp(n) { state.growth.xp += n; return n; }
${growthFn("giveColored")}
${growthFn("firstBOffer")}
${growthFn("claimFirstB")}
${strip(kujiTickets)}
${strip(motionFrame)}
${strip(kujiReveal)}
${strip(kuji)}
let root, old, oldTicket, shop = 'home';
// くじは店ごとに1種類（KJ11）。調べる等級を置いている店を開く。
function paint() { renders++; root.replaceChildren(...kujiRows(paint, shop)); }
function prepare(options = {}) {
  layers.modal.replaceChildren(); layers.modal.classList.remove('show');
  const want = DB.kuji.grades[options.grade || 'g1000'];
  shop = want.shop;
  newGame(); Object.assign(state, {phase:'daily', chapter:options.chapter || Math.max(2, want.chapterMin), day:options.day ?? 9});
  state.owned.push('home_rig_set'); // A valid chapter-2 save already has its home rig.
  state.flags._kuji_seen = true;
  root = el('section.shop'); layers.screen.replaceChildren(root); paint();
  // Deterministic valid box order, preserving the production prize counts/snapshots.
  for (const box of Object.values(state.kuji)) {
    box.order = box.prizes.flatMap((p,i) => Array(p.count).fill(i));
  }
  const grade = options.grade || 'g1000';
  if (options.legacy) state.kuji[grade] = {
    order:DB.kuji.legacyGrades[grade].prizes.flatMap((p,i)=>Array(p.count).fill(i)), drawn:0, emptyDay:null,
  };
  const box = state.kuji[grade];
  if (options.last) {
    // 最後の玉をフレーバーにしてラストワンとの同時受領を調べる。
    const at = box.order.findIndex(i => box.prizes[i].rank === 'C' && box.prizes[i].flavorId);
    box.order.push(...box.order.splice(at, 1));
    box.drawn = box.order.length - 1;
  }
  if (options.remaining) box.drawn = box.order.length - options.remaining;
  if (options.nextEquip) box.drawn = box.order.findIndex(i => box.prizes[i].equipId === options.nextEquip);
  if (options.nextFlavor) box.drawn = box.order.findIndex(i => box.prizes[i].flavorId === options.nextFlavor);
  if (options.empty) { box.drawn = box.order.length; box.emptyDay = state.day; }
  if (options.money != null) state.money = options.money;
  if (options.tickets != null) state.kujiTickets = options.tickets;
  if (options.owned) state.owned.push(...options.owned);
  paint(); saves = moneyEvents = flavorGrants = renders = settlements = 0; notices = [];
  old = root.querySelector('[data-test="kuji-' + grade + '"]');
  oldTicket = root.querySelector('[data-test="kuji-' + grade + '-ticket"]');
  old.focus();
  return snapshot();
}
function snapshot() {
  return JSON.parse(JSON.stringify({state, saves, moneyEvents, flavorGrants, renders, settlements, notices,
    overlays:layers.modal.children.length}));
}
function loadSnapshot() {
  const previous = state;
  if (!load() || state === previous) throw new Error('LOAD did not replace state');
  return snapshot();
}
const force = button => button.dispatchEvent(new MouseEvent('click', {bubbles:true}));
async function finish() {
  // Existing turbo result card waits 300ms; leave all reveal code/timing untouched.
  await sleep(850);
  const text = layers.modal.textContent;
  layers.modal.firstElementChild?.click();
  await sleep(0);
  return text;
}
window.K = {prepare, snapshot, finish, forceOld:()=>force(old),
  click:()=>old.click(), repaint:paint,
  // 回数を選んで（GCH22: − ＋ で1つずつ。引ける数より多くは選べない）、お金で引く
  pick:(grade, count)=>{
    for (let i=0;i<12;i++) {
      const value=root.querySelector('[data-test="kuji-' + grade + '-count"]'); if (!value) return;
      const now=Number(value.textContent.replace(/[^0-9]/g,'')); if (now===count) return;
      const step=root.querySelector('[data-test="kuji-' + grade + '-' + (now<count?'more':'less') + '"]'); if (!step || step.disabled) return;
      step.click();
    }
  },
  batch:(grade, count)=>{ K.pick(grade, count); root.querySelector('[data-test="kuji-' + grade + '"]')?.click(); },
  moveSkin:(grade,id,at)=>{
    const box=state.kuji[grade];
    const from=box.order.findIndex((i,pos)=>pos>=at && box.prizes[i].skinId===id);
    if(from<0) throw new Error('missing skin: '+id);
    box.order.splice(at,0,...box.order.splice(from,1));
  },
  batchResults:()=>[...layers.modal.querySelectorAll('.kuji-short')].map(card=>card.textContent),
  finishBatch:()=>layers.modal.querySelector('.kuji-multi-panel button')?.click(),
  burst:()=>{for(let i=0;i<5;i++) force(old);},
  reenter:()=>{reentry=()=>force(old);},
  rows:()=>[...root.querySelectorAll('.kuji-row')].map(row=>row.dataset.test),
  detach:()=>root.remove(), retire:()=>root.classList.add('done'),
  changeDay:()=>{state.day++;}, changeBox:()=>{state.kuji.g1000=structuredClone(state.kuji.g1000);},
  changeOrder:()=>{state.kuji.g1000.order=state.kuji.g1000.order.slice();},
  changeDrawn:()=>{state.kuji.g1000.drawn++;},
  saveLoad:()=>{
    if (!persistState()) throw new Error('SAVE failed');
    return loadSnapshot();
  },
  load:loadSnapshot,
  abandon:()=>{layers.modal.replaceChildren(); layers.modal.classList.remove('show');},
  refill:(days=3)=>{state.day+=days;paint();return snapshot();},
  finishBox:grade=>{
    const box=state.kuji[grade];
    box.drawn=box.order.length-2;
    paint();
    K.batch(grade,2);
    K.finishBatch();
    picked.delete(grade);
    return snapshot();
  },
  ticket:(grade='g20000')=>root.querySelector('[data-test="kuji-'+grade+'-ticket"]'),
  // くじ券の札の枚数と、くじ券のボタンの字（GCH19・GCH23・GCH25: 枚数は回数の段の券の形の札、ボタンは「くじ券で◯回」と使う枚数）
  ticketText:(grade='g20000')=>{const pass=root.querySelector('[data-test="kuji-pass-'+grade+'"]'); return pass && (pass.querySelector('b').textContent + '・' + root.querySelector('[data-test="kuji-'+grade+'-ticket"]').textContent);},
  ticketDisabled:(grade='g20000')=>root.querySelector('[data-test="kuji-'+grade+'-ticket"]')?.disabled,
  ticketClick:()=>oldTicket.click(), ticketForceOld:()=>force(oldTicket),
  ticketBurst:()=>{for(let i=0;i<5;i++) force(oldTicket);},
  revealText:()=>layers.modal.textContent,
  // 値下げ前（KJ17 より前）に作った箱: 値下げ前の景品20枚を持ち、price を持たない。drawn 枚だけ引いた状態にして描き直す
  oldBox:(grade, drawn)=>{
    const prizes=[{rank:'S',name:'ステンレス削り出しの台',equipId:'stand_stainless',type:'stand',sell:15000,count:1},
      {rank:'C',name:'ミルク（25g）',type:'flavor',flavorId:'milk',grams:25,sell:0,count:19}];
    state.kuji[grade]={order:prizes.flatMap((p,i)=>Array(p.count).fill(i)).reverse(),drawn,emptyDay:null,version:2,prizes,lastOne:null};
    paint(); old=root.querySelector('[data-test="kuji-'+grade+'"]');
    return {text:root.querySelector('.kuji-row').textContent, button:old.textContent, box:JSON.parse(JSON.stringify(state.kuji[grade]))};
  },
  // GCH28 より前の中身（meta.version 3）で作った、今の値段の箱。drawn 枚だけ引いた状態にして描き直す
  olderContents:(grade, drawn)=>{
    const g=DB.kuji.grades[grade], prizes=structuredClone(g.prizes.filter(p=>p.equipId && p.equipId!=='tanukish_lid'));
    prizes.find(p=>p.equipId==='cube_charcoal').count=2;
    prizes.splice(prizes.length-1,0,{rank:'A',name:'フラット炭（2箱）',type:'equip',equipId:'flat_charcoal',boxes:2,sell:0,count:1,desc:'家シーシャや大会で使う炭。フラット炭を2箱（108個）。手持ちの炭に加わる。'});
    prizes.push({rank:'B',name:'新入荷の葉 3種セット（各20g）',type:'flavor',sell:0,count:2,
      desc:'ミルク・レッドチェリー・パッションフルーツを各20g。手持ちの葉に加わる。',
      flavors:['milk','cherry','passion_fruit'].map(id=>({id,grams:20}))});
    for(const [id,count] of Object.entries({milk:10,cherry:9,passion_fruit:10})){
      const p=g.prizes.find(p=>p.rank==='C'&&p.flavorId===id);
      prizes.push({...p,name:p.name.replace(/（.*）$/,'（お試し10g）'),grams:10,count});
    }
    state.kuji[grade]={order:prizes.flatMap((p,i)=>Array(p.count).fill(i)),drawn,emptyDay:null,price:g.price,version:3,prizes,lastOne:structuredClone(DB.kuji.grades.g1000.lastOne)};
    paint();
    return JSON.parse(JSON.stringify(state.kuji[grade]));
  },
  // v10の限定台くじは炭が各6箱×2口、B賞が1口。v8では1万円・追加券なし。
  previousLimitedBox:(drawn,version=8)=>{
    const g=fillTips(DB.kuji.grades.g20000,[]), prizes=structuredClone(g.prizes.filter(p=>p.rank!=='B' && p.type!=='skin'));
    for(const p of prizes){
      if(['vanilla','melon','rose','banana'].includes(p.flavorId)) p.count=2;
      if(!p.boxes) continue;
      p.boxes=6; p.count=2; p.bonusTickets=20;
      p.name=p.name.replace('3箱','6箱');
      p.desc=p.desc.replace(/3箱（[0-9]+個）/,'6箱（'+6*coalBoxPieces(p.equipId)+'個）');
    }
    const bundle=structuredClone(g.prizes.find(p=>p.rank==='B'&&p.flavors.some(f=>f.id==='honey')));
    bundle.name='本店の葉 5種セット（各60g）';
    prizes.splice(prizes.findIndex(p=>p.rank==='C'),0,bundle);
    const lastOne={rank:'LAST',name:'ラストワン賞・ステンレス削り出しの台',equipId:'stand_stainless',
      type:'stand',sell:15000,count:1,desc:'箱を引き切った人だけがもらえる、引きの軽いステンレスの台。',secret:true};
    const box=state.kuji.g20000={order:prizes.flatMap((p,i)=>Array(p.count).fill(i)),drawn,emptyDay:null,price:20000,version,prizes,lastOne};
    if(version===8){
      box.price=10000;
      for(const prize of prizes) delete prize.bonusTickets;
      const at=box.order.findIndex(i=>prizes[i].equipId==='lotos_plus');
      [box.order[2], box.order[at]]=[box.order[at], box.order[2]];
    }
    const saved=K.saveLoad().state.kuji.g20000;
    paint(); old=root.querySelector('[data-test="kuji-g20000"]');
    return {saved, text:root.querySelector('.kuji-row').textContent, state:snapshot().state};
  },
  // v10までの本店はフラット炭が2口。v9以前はB・C賞の葉も当時の量・景品に戻す。
  previousHomeBox:(drawn,version=5,rotation=0)=>{
    const g=rotateB(DB.kuji.grades.g1000,rotation), prizes=structuredClone(g.prizes.filter(p=>p.equipId && p.equipId!=='suyaki_hagal' && (version>=11 || p.equipId!=='amaburst_hms')));
    if(version<=10) prizes.find(p=>p.equipId==='flat_charcoal').count=2;
    if(version>=10) {
      for(const p of g.prizes.filter(p=>p.flavorId)) {
        const count=p.rank==='B' ? 1 : ['strawberry','lemon','watermelon','orange','grapefruit'].includes(p.flavorId) ? 3 : 2;
        prizes.push({...p,count});
      }
    }
    else prizes.push(
      {rank:'B',name:'ミント（20g）',type:'flavor',flavorId:'mint',grams:20,sell:0,count:5,desc:'家シーシャやミックスで使えるミント20g。手持ちの葉に加わる。'},
      {rank:'C',name:'ミント（お試し5g）',type:'flavor',flavorId:'mint',grams:5,sell:0,count:14,desc:'ミックスに使えるミント5g。手持ちの葉に加わる。'},
      {rank:'C',name:'ブルーベリー（お試し5g）',type:'flavor',flavorId:'blueberry',grams:5,sell:0,count:15,desc:'ミックスに使えるブルーベリー5g。手持ちの葉に加わる。'}
    );
    if(version<=7){
      for(const p of prizes.filter(p=>p.rank==='C')){
        p.grams=10; p.name=p.name.replace('5g','10g'); p.desc=p.desc.replace('5g','10g');
      }
      const grams=version===7?40:50;
      Object.assign(prizes.find(p=>p.rank==='B'),{name:'ミント（'+grams+'g）',grams,desc:'ミント'+grams+'g。'});
    }
    if(version<7){
      prizes.splice(prizes.findIndex(p=>p.equipId==='amber_amaburst'),1);
      const set=structuredClone(DB.kuji.legacyGrades.g1000.prizes.find(p=>p.flavors));
      prizes.splice(prizes.findIndex(p=>p.boxes),0,{...set,rank:'A',count:1});
    }
    if(version===5){
      prizes.splice(prizes.findIndex(p=>p.equipId==='hagal_80beat'),2,{rank:'A',name:'クリアパイプ（中級機）',type:'goods',sell:2000,count:1});
      prizes.find(p=>p.rank==='C'&&p.flavorId==='mint').count=15;
    }
    state.kuji.g1000={order:prizes.flatMap((p,i)=>Array(p.count).fill(i)),drawn,emptyDay:null,price:500,version,prizes,lastOne:structuredClone(g.lastOne)};
    if(version>=11) state.kuji.g1000.rotation=rotation;
    const saved=K.saveLoad().state.kuji.g1000;
    paint(); old=root.querySelector('[data-test="kuji-g1000"]');
    return {...snapshot(),saved};
  },
  // v13〜15の箱を復元。旧版ではホースとトングの2点セットがなく、一部機材の構成も違う。B賞にマウスピースは無い。
  previousSkinBox:(id,version,rotation=0)=>{
    const g=fillTips(rotateB(DB.kuji.grades[id],rotation),[]);
    const added={g1000:'suyaki_hagal',g5000:'hagal_80beat'}[id];
    const prizes=structuredClone(g.prizes.filter(p=>!(added && p.equipId===added)
      && !(p.rank==='A' && p.type==='skin' && !p.mouthpieceId)
      && !(version<15 && p.rank==='C' && p.type!=='flavor')));
    for(const p of prizes) {
      if(p.rank==='C' && ${JSON.stringify(oldExtraLeaves)}[id].includes(p.flavorId)) p.count++;
      if(id==='g10000' && p.equipId==='frost_silicone') Object.assign(p,DB.kuji.grades.g5000.prizes.find(q=>q.equipId==='flare_amaburst'));
      if(version===13 && p.mouthpieceId){p.rank='C';p.dupeCoal/=2;}
    }
    if(version<15) {
      const ids={g1000:['lagoon','citron','taffy'],g10000:['kintsugi','raden','snowbloom','torque','spectrum','seigaiha','cryo']};
      for(const skinId of ids[id]||[]) prizes.push({
        rank:'C',type:'skin',skinId,count:id==='g1000'?2:1,name:MOUTHPIECES[skinId].name,dupeCoal:id==='g1000'?3:18,sell:0,
        desc:'マウスピースの着せ替え 持ち物から使える'});
    }
    const order=prizes.flatMap((p,i)=>Array(p.count).fill(i));
    return Object.assign(state.kuji[id],{version,rotation,prizes,order,drawn:1});
  },
  // v16の箱と、A賞セットにキャラのマウスピースが付いていたv17の箱。drawn 玉だけ引いた状態にする
  previousTipBox:(id,version,drawn,rotation=0)=>{
    const g=fillTips(rotateB(DB.kuji.grades[id],rotation),[]), prizes=structuredClone(g.prizes);
    const tips=DB.kuji.grades[id].prizes.filter(isTip).map(p=>p.skinId);
    if(version===17) prizes.filter(p=>p.rank==='A'&&p.type==='skin').forEach((p,i)=>{ if(tips[i]) p.characterMouthpieceBonus={primary:tips[i]}; });
    return Object.assign(state.kuji[id],{version,rotation,prizes,order:prizes.flatMap((p,i)=>Array(p.count).fill(i)),drawn});
  },
  claim:ids=>{ for(const id of ids) claimSkin(state,id); },
};
</script>`;

const server = createServer((_, res) => { res.setHeader("Content-Type", "text/html; charset=utf-8"); res.end(html); });
await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
const profile = await mkdtemp(path.join(tmpdir(), "kuji817-"));
const chrome = process.env.CHROME_EXECUTABLE_PATH || (process.platform === "darwin"
  ? "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" : "chromium");
const child = spawn(chrome, ["--headless=new", "--no-sandbox", "--disable-background-networking", "--disable-component-update",
  "--disable-sync", "--no-first-run", "--no-default-browser-check", `--user-data-dir=${profile}`,
  "--remote-debugging-pipe", "about:blank"], {stdio:["ignore","ignore","pipe","pipe","pipe"]});
let seq = 0, buffer = "";
const pending = new Map();
child.stderr.on("data", () => {});
const exited = new Promise(resolve => child.once("exit", resolve));
child.on("error", error => { for (const p of pending.values()) p.reject(error); pending.clear(); });
child.on("exit", () => { for (const p of pending.values()) p.reject(new Error("Chrome exited")); pending.clear(); });
child.stdio[4].on("data", data => {
  buffer += data;
  for (let end; (end = buffer.indexOf("\0")) >= 0;) {
    const raw = buffer.slice(0,end); buffer = buffer.slice(end+1); if (!raw) continue;
    const msg = JSON.parse(raw), p = pending.get(msg.id);
    if (p) { pending.delete(msg.id); msg.error ? p.reject(new Error(JSON.stringify(msg.error))) : p.resolve(msg.result); }
  }
});
function rpc(method, params = {}, sessionId) {
  return new Promise((resolve,reject) => {
    const id = ++seq; pending.set(id,{resolve,reject});
    child.stdio[3].write(JSON.stringify({id,method,params,...(sessionId ? {sessionId} : {})}) + "\0");
  });
}
const watchdog = setTimeout(() => child.kill(), 30000);
try {
  const {targetId} = await rpc("Target.createTarget", {url:"about:blank"});
  const {sessionId} = await rpc("Target.attachToTarget", {targetId,flatten:true});
  await rpc("Page.enable",{},sessionId);
  await rpc("Page.navigate",{url:`http://127.0.0.1:${server.address().port}`},sessionId);
  async function run(expression) {
    const r = await rpc("Runtime.evaluate",{expression,awaitPromise:true,returnByValue:true},sessionId);
    if (r.exceptionDetails) throw new Error(JSON.stringify(r.exceptionDetails));
    return r.result.value;
  }
  await run(`(async()=>{while(!window.K)await new Promise(r=>setTimeout(r,10));})()`);
  // 本店（シーシャくじ）と柚ヶ谷店（機材くじ）。店に並ぶくじは1種類だけ（KJ11）。
  for (const [grade, top] of [["g1000","home_rig_pro"],["g3000","stand_stainless"]]) {
    const before = await run(`K.prepare({grade:'${grade}'})`);
    assert.deepEqual(await run("K.rows()"), [`kuji-row-${grade}`], `${grade}: その店のくじは1種類`);
    await run("K.reenter(); K.click(); K.burst();");
    const bought = await run("K.snapshot()");
    assert.equal(bought.state.money, before.state.money - grades[grade].price, `${grade}: one debit`);
    assert.deepEqual(bought.state.ramuneStock, {}, "本店500円と柚ヶ谷のS賞にラムネは付かない");
    assert.equal(bought.state.shishaShopSpend, before.state.shishaShopSpend, `${grade}: くじの代金はシーシャ店の支出に含めない`);
    assert.equal(bought.state.kuji[grade].drawn,1,`${grade}: one ticket`);
    assert.equal(bought.saves,1); assert.equal(bought.moneyEvents,1); assert.equal(bought.overlays,1);
    assert.equal(bought.state.owned.filter(id=>id===top).length,1,`${grade}: S賞の台が持ち物に1つ`);
    assert(!bought.state.owned.includes("home_rig_set"), "当選確定時に卓上台を返す");
    assert.equal(bought.state.flags._sumi_rig_returned, true);
    assert.deepEqual(bought.state.kuji[grade].order,before.state.kuji[grade].order);
    await run("K.finish()");
    const finished = await run("K.snapshot()");
    assert.equal(finished.renders,1,"one completion render");
    assert.equal(finished.notices.filter(text => text.includes("スミさんに返した")).length, 1);
    await run("K.forceOld(); K.forceOld()");
    assert.deepEqual(await run("K.snapshot()"), finished,"old rendered button cannot buy again");
    assert.deepEqual((await run("K.load()")).state,bought.state,"normal purchase survives real SAVE/LOAD");
    console.log(`PASS ${grade}: rapid input / re-entry / old button`);
  }
  await run("K.prepare()");
  // Real native Enter activation + browser autorepeat, rather than JS key dispatch.
  for (let i=0;i<6;i++) await rpc("Input.dispatchKeyEvent",{type:"keyDown",key:"Enter",code:"Enter",
    windowsVirtualKeyCode:13,nativeVirtualKeyCode:13,autoRepeat:i>0,text:"\r"},sessionId);
  await rpc("Input.dispatchKeyEvent",{type:"keyUp",key:"Enter",code:"Enter",windowsVirtualKeyCode:13},sessionId);
  assert.equal((await run("K.snapshot()")).state.kuji.g1000.drawn,1,"Enter repeat buys once");
  await run("K.finish()");
  console.log("PASS native Enter / autorepeat");
  for (const action of ["detach","retire","repaint","changeDay","changeBox","changeOrder","changeDrawn","saveLoad"]) {
    await run(`K.prepare(); K.${action}()`);
    const before = await run("K.snapshot()");
    await run("K.forceOld()");
    assert.deepEqual(await run("K.snapshot()"),before,`${action}: stale purchase rejected`);
  }
  console.log("PASS detached / retired / repainted / changed day, box, drawn, save");
  {
    const before = await run("K.prepare({grade:'g20000',chapter:5,last:true,money:100000})");
    await run("K.click(); K.finish()");
    const after = await run("K.snapshot()");
    assert.equal(after.saves, 1);
    const { state } = await run("K.load()");
    assert.equal(state.money, before.state.money - 20000);
    assert.ok(state.owned.includes("ruby_straight"), "紅玉ストレートも残す");
    assert.equal(state.flags._kuji_tool_skins.unlocked.shitsuya, true, "機材とは別に漆夜の取得を保存");
    assert.equal(equippedSkin(state, "rig"), null, "入手だけでは着替えない");
  }

  const beforeLast = await run("K.prepare({last:true})");
  await run("K.click(); K.burst()");
  const last = await run("K.snapshot()");
  assert.equal(last.state.money,beforeLast.state.money-500);
  assert.equal(last.state.kuji.g1000.drawn,last.state.kuji.g1000.order.length);
  assert.equal(last.state.kuji.g1000.emptyDay,last.state.day);
  assert.equal(last.state.kuji.g1000.emptyCycle,last.state.cycle);
  assert.equal(last.state.flags._kuji_tool_skins.unlocked.kokugen, true, "ラストワンで黒弦が解放される");
  assert.equal(last.state.owned.filter(id=>id==='nightside_premier_hagal').length,0, "旧ラストワン装備は新箱では出ない");
  assert.equal(last.flavorGrants,1); assert.equal(last.saves,1); assert.equal(last.settlements,1);
  await run("K.finish()");
  assert.match((await run("K.snapshot()")).notices.join(" "), /経験値 \+60/);
  const loaded = await run("K.load()");
  assert.deepEqual(loaded.state,last.state,"real SAVE/LOAD preserves charged ticket and both prizes");
  await run("K.forceOld()");
  assert.deepEqual((await run("K.snapshot()")).state,last.state);
  const refilled = await run("K.refill()");
  assert.equal(refilled.state.kuji.g1000.drawn,0); assert.equal(refilled.state.kuji.g1000.emptyDay,null);
  assert.equal(refilled.state.kuji.g1000.price,500,"新しい箱は今の1回の値段を持つ");
  console.log("PASS last ticket / last-one / real save-load / refill");
  for (const opts of [{money:499},{empty:true}]) { // 1回500円に1円足りない／売り切れ
    const before = await run(`K.prepare(${JSON.stringify(opts)})`);
    await run("K.forceOld()");
    assert.deepEqual(await run("K.snapshot()"),before,"empty/poor: no purchase, save or reveal");
  }
  await run("K.prepare(); K.click()");
  const saved = await run("K.snapshot()");
  await run("K.load(); K.repaint(); K.forceOld()");
  assert.deepEqual((await run("K.snapshot()")).state,saved.state,"load during reveal cannot buy through old button");
  // Replacing the abandoned reveal must not leave a permanent purchase lock.
  await run("K.abandon(); document.querySelector('[data-test=kuji-g1000]').click()");
  assert.equal((await run("K.snapshot()")).state.kuji.g1000.drawn,2);
  await run("K.finish()");
  console.log("PASS insufficient money / empty / load during reveal / new-session purchase");
  for (const grade of ['g1000']) {
    const before = await run(`K.prepare({grade:'${grade}',legacy:true})`);
    await run("K.click(); K.burst()");
    const after = await run("K.snapshot()");
    // 古い箱（景品の控えを持たない12枚の箱）は、中身も1回の値段も当時のまま（値下げ前の1,000円・KJ17）
    assert.equal(after.state.money,before.state.money-grades[grade].priceWas);
    assert.equal(after.state.kuji[grade].price,1000);
    assert.equal(after.state.kuji[grade].drawn,1);
    assert.deepEqual(after.state.kuji[grade].order,before.state.kuji[grade].order);
    assert.equal(after.saves,1);
    await run("K.finish()");
    assert.deepEqual((await run("K.load()")).state,after.state,'legacy box survives real load');
  }
  console.log("PASS legacy 12-ticket order and save-load");
  // KJ17: 値下げ前に作った柚ヶ谷店の箱（20枚・1回3,000円）。まだ引いていなければ、今の箱（40枚・1回1,000円）に入れ替える。
  {
    await run("K.prepare({grade:'g3000'})");
    const fresh = await run("K.oldBox('g3000', 0)");
    assert.equal(fresh.box.order.length, 40, "未開封の旧箱は今の箱に入れ替わる");
    assert.equal(fresh.box.price, 1000); assert.equal(fresh.box.drawn, 0);
    assert.match(fresh.text, /機材くじ1回 ¥1,000[\s\S]*玉の残り40\/40/);
    assert.doesNotMatch(fresh.text, /次の入れ替えから/);
    // 引き途中の旧箱は、当時の景品と当時の値段（1回3,000円）のまま引き切る。安くなった値段で前の中身は引けない。
    const before = await run("K.prepare({grade:'g3000',money:10000})");
    const kept = await run("K.oldBox('g3000', 3)");
    assert.equal(kept.box.order.length, 20, "引き途中の旧箱はそのまま");
    assert.equal(kept.box.price, 3000, "1回の値段は値下げ前のもの");
    assert.match(kept.text, /機材くじ1回 ¥3,000[\s\S]*次の入れ替えから40玉・1回1,000円[\s\S]*玉の残り17\/20/);
    assert.equal(kept.button, "1回引く¥3,000");
    await run("K.click()");
    const drawn = await run("K.snapshot()");
    assert.equal(drawn.state.money, before.state.money - 3000, "旧箱は1回3,000円を払う");
    assert.equal(drawn.state.kuji.g3000.drawn, 4);
    await run("K.finish()");
    assert.deepEqual((await run("K.load()")).state.kuji.g3000, drawn.state.kuji.g3000, "旧箱の値段は保存される");
    console.log("PASS pre-price-cut box: untouched → new box, in progress → old contents at the old price");
  }
  // GCH28: B賞以下を豪華にする前（meta.version 3）の箱。まだ1枚も引いていなければ今の中身に入れ替え、引き途中ならそのまま引き切る
  {
    await run("K.prepare({grade:'g3000'})");
    const fresh = await run("K.olderContents('g3000', 0)");
    // 柚ヶ谷ではC賞は9種。どれが出ても10gで、A賞の炭は2箱1口。
    assert.equal(fresh.version, meta.version, "未開封の前の版の箱は今の中身に入れ替わる");
    assert.deepEqual(fresh.prizes.filter(p => p.rank === 'C' && p.type === 'flavor').map(p => p.grams), Array(9).fill(10), "C賞の葉は9種とも10g");
    assert(fresh.prizes.some(p => p.equipId === 'cube_charcoal' && p.boxes === 2 && p.count === 1), "炭の箱が入る");
    assert.equal(fresh.price, 1000); assert.equal(fresh.drawn, 0); assert.equal(fresh.order.length, 40);
    const kept = await run("K.olderContents('g3000', 2)");
    assert.equal(kept.version, 3, "引き途中の箱はそのまま");
    assert.deepEqual(kept.prizes.filter(p => p.rank === 'C').map(p => p.grams), [10, 10, 10]);
    assert.equal(kept.drawn, 2);
    console.log("PASS GCH28 older contents: untouched → new contents, in progress → kept");
  }
  {
    await run("K.prepare()");
    const fresh = (await run("K.previousHomeBox(0)")).state.kuji.g1000;
    assert.equal(fresh.version, meta.version);
    assert.equal(fresh.order.length, 40);
    assert.deepEqual(fresh.prizes, grades.g1000.prizes, "未開封のv5箱は機材入りの現行箱に更新");
    const before = (await run("K.previousHomeBox(1)")).state;
    assert.equal(before.kuji.g1000.version, 5);
    await run("K.click(); K.finish()");
    const after = (await run("K.load()")).state;
    assert.deepEqual(after.kuji.g1000, { ...before.kuji.g1000, drawn: 2 }, "引き途中のv5箱は残り順・値段・景品を維持");
    assert.deepEqual(after.goods, [...before.goods, { name: "クリアパイプ（中級機）", sell: 2000 }]);
    assert.deepEqual(after.owned, before.owned);
    assert.equal(after.money, before.money - 500);
    console.log("PASS v5 home box: untouched → new gear, in progress → old goods after save/load");
  }
  {
    await run("K.prepare()");
    const fresh = (await run("K.previousHomeBox(0,6)")).state.kuji.g1000;
    assert.equal(fresh.version, meta.version);
    assert.deepEqual(fresh.prizes, grades.g1000.prizes);
    const before = (await run("K.previousHomeBox(3,6)")).state;
    assert.equal(before.kuji.g1000.version, 6);
    await run("K.click(); K.finish()");
    const after = (await run("K.load()")).state;
    assert.deepEqual(after.kuji.g1000, { ...before.kuji.g1000, drawn: 4 });
    for (const id of ["grape", "rose"]) assert.equal(after.flavorStock[id], (before.flavorStock[id] || 0) + 50);
    assert(!after.owned.includes("amber_amaburst"));
    console.log("PASS v6 home box: untouched → new gear, in progress → original 50g set after save/load");
  }
  {
    await run("K.prepare()");
    const fresh = (await run("K.previousHomeBox(0,7)")).state.kuji.g1000;
    assert.equal(fresh.version, meta.version);
    assert.deepEqual(fresh.prizes, grades.g1000.prizes);
    for (const [drawn, amount] of [[6,40], [11,10]]) {
      const before = (await run(`K.previousHomeBox(${drawn},7)`)).state;
      await run("K.click(); K.finish()");
      const after = (await run("K.load()")).state;
      assert.deepEqual(after.kuji.g1000, { ...before.kuji.g1000, drawn: drawn+1 });
      assert.equal(after.flavorStock.mint, (before.flavorStock.mint || 0) + amount);
    }
    console.log("PASS v7 home box: untouched → current, in progress → original B and C grams after save/load");
  }
  {
    // v9の本店はミントが19口。未開封なら現行の箱を保存し、引き途中なら旧箱の順番で渡す。
    await run("K.prepare()");
    const unopened = await run("K.previousHomeBox(0,9)");
    assert.equal(unopened.saved.version, 9);
    assert.deepEqual(unopened.saved.prizes.filter(p => p.flavorId).map(p => [p.flavorId, p.grams, p.count]),
      [["mint", 20, 5], ["mint", 5, 14], ["blueberry", 5, 15]]);
    const fresh = unopened.state.kuji.g1000;
    assert.deepEqual([fresh.version, fresh.price, fresh.drawn, fresh.order.length], [meta.version, 500, 0, 40]);
    assert.deepEqual(fresh.prizes, grades.g1000.prizes);
    assert.deepEqual(fresh.prizes.filter(p => p.rank === "B").map(p => p.flavorId ?? p.skinId),
      ["mint", "double_apple", "blueberry", "pineapple", "grape", "bond_adam_a", "bond_ageha_a", "bond_hiyori_a", "bond_minto_a"]);
    assert.equal(new Set(fresh.prizes.filter(p => p.rank === "C" && p.type === "flavor").map(p => p.flavorId)).size, 12);
    assert.deepEqual((await run("K.load()")).state.kuji.g1000, fresh, "入れ替え後の順番も保存する");

    // 11玉目は旧B賞の最後のミント、12玉目は旧C賞の最初のミント。
    const kept = await run("K.previousHomeBox(10,9)");
    assert.deepEqual(kept.state.kuji.g1000, kept.saved);
    await run("K.batch('g1000', 2); K.finishBatch(); picked.delete('g1000')");
    const after = (await run("K.load()")).state;
    assert.deepEqual(after.kuji.g1000, { ...kept.saved, drawn: 12 });
    assert.equal(after.money, kept.state.money - 1000);
    assert.equal(after.flags._kuji_tool_skins, undefined, "引き途中の旧箱のB賞にもマウスピースは付かない");
    const stock = kept.state.flavorStock;
    assert.deepEqual(after.flavorStock, { ...stock, mint: (stock.mint || 0) + 20 + 5 });
    await run("K.finishBox('g1000')");
    assert.deepEqual((await run("K.refill()")).state.kuji.g1000.prizes, grades.g1000.prizes, "旧ミント箱の補充は初回の5種");
    console.log("PASS v9 home box: unopened → current, partial → original mint prizes after save/load");
  }
  {
    // v10の本店は5・6玉目がどちらも炭。引き途中は新しいHMDに置き換えない。
    await run("K.prepare()");
    const unopened = await run("K.previousHomeBox(0,10)");
    const fresh = unopened.state.kuji.g1000;
    assert.equal(unopened.saved.version, 10);
    assert.equal(fresh.version, meta.version);
    assert.deepEqual(fresh.prizes, grades.g1000.prizes);
    assert.deepEqual((await run("K.load()")).state.kuji.g1000, fresh);
    const kept = await run("K.previousHomeBox(4,10)");
    assert.deepEqual(kept.state.kuji.g1000, kept.saved);
    await run("K.batch('g1000',2); K.finishBatch(); picked.delete('g1000')");
    const after = (await run("K.load()")).state;
    assert.deepEqual(after.kuji.g1000, { ...kept.saved, drawn: 6 });
    assert.equal(after.coalStock.flat_charcoal, kept.state.coalStock.flat_charcoal + 2 * 54);
    assert(!after.owned.includes("amaburst_hms"));
    assert.equal(after.money, kept.state.money - 1000);
    await run("K.finishBox('g1000')");
    const next = (await run("K.refill()")).state.kuji.g1000;
    assert.equal(next.rotation, 1);
    assert.deepEqual(next.prizes.filter(p => p.rank === "B" && p.flavorId).slice(-3), grades.g1000.extraB);
    console.log("PASS v10 home box: unopened → current, partial → two original charcoal prizes");
  }
  {
    await run("K.prepare()");
    const unopened = await run("K.previousHomeBox(0,12)");
    assert.deepEqual(unopened.state.kuji.g1000.prizes, grades.g1000.prizes);
    const rotated = await run("K.previousHomeBox(0,12,1)");
    assert.equal(rotated.state.kuji.g1000.rotation, 1);
    assert.deepEqual(rotated.state.kuji.g1000.prizes.filter(p => p.rank === "B" && p.flavorId), rotated.saved.prizes.filter(p => p.rank === "B"));
    const kept = await run("K.previousHomeBox(38,12)");
    assert.equal(kept.saved.order.length, 40);
    assert.deepEqual(kept.state.kuji.g1000, kept.saved);
    assert(!kept.saved.prizes.some(p => p.type === "skin"));
    await run("K.batch('g1000',2); K.finishBatch(); picked.delete('g1000')");
    const after = (await run("K.load()")).state;
    assert.equal(after.flavorStock.lavender, (kept.state.flavorStock.lavender || 0) + 10);
    assert(ownsSkin(after, "kokugen"));
    const refill = (await run("K.refill()")).state.kuji.g1000;
    assert.equal(refill.rotation, 1);
    assert.deepEqual(refill.prizes, rotated.state.kuji.g1000.prizes);
    console.log("PASS v12 home box: original final flavors and last one, skin sets on refill");
  }
  {
    // 柚ヶ谷の先頭3枚はステンレスの台、未所持のプレミアハガル（ラストワンからA賞へ降格）、所持済みの氷晶シリコンボウル。
    await run("K.prepare({grade:'g3000',money:5000,owned:['frost_silicone']}); K.batch('g3000', 3)");
    await run("K.finishBatch()");
    const { state } = await run("K.load()");
    assert.equal(state.kuji.g3000.drawn, 3);
    assert.equal(state.money, 5000 - 3 * 1000 + 2400, "重複した氷晶シリコンボウルの買い取り額だけ戻る");
    for (const id of ["stand_stainless", "nightside_premier_hagal", "frost_silicone"]) {
      assert.equal(state.owned.filter(gear => gear === id).length, 1, `${id}: 読み込み後も1つ所持`);
    }
    console.log("PASS v7 equipment: new HMD and duplicate bowl after save/load");
  }
  for (const count of [5, 10]) {
    const before = await run("K.prepare({grade:'g1000'})");
    await run(`K.batch('g1000', ${count}); K.batch('g1000', ${count});`);
    const bought = await run("K.snapshot()");
    assert.equal(bought.state.kuji.g1000.drawn, count);
    assert.equal(bought.state.money, before.state.money - 500 * count);
    assert(bought.state.owned.includes("amber_amaburst"));
    assert(!bought.state.owned.includes("home_rig_set"), "まとめ引きの確定時に卓上台を返す");
    if (count === 10) {
      assert(bought.state.owned.includes("amaburst_hms"));
      assert(bought.state.owned.includes("suyaki_hagal"));
      assert.equal(bought.state.coalStock.flat_charcoal, before.state.coalStock.flat_charcoal + 54);
      const stock = { ...before.state.flavorStock };
      for (const id of ["mint", "double_apple", "blueberry"]) stock[id] = (stock[id] || 0) + 20;
      assert.deepEqual(bought.state.flavorStock, stock, "10連でB賞の先頭3種を各20gずつ獲得");
    }
    assert.equal(bought.saves, 1, "the purchase is saved before the reveal");
    const cards = await run("K.batchResults()");
    assert.equal(cards.length, count);
    checkSkins("g1000", bought.state, cards, []);
    for (const tip of Object.values(MOUTHPIECES)) {
      assert(!ownsSkin(bought.state, tip.id), "機材とB賞の葉だけではマウスピースは増えない");
      assert(!cards.some(text => text.includes(tip.name)));
    }
    assert.equal(cards.filter(t => t.includes("経験値 +40")).length, count === 10 ? 1 : 0);
    assert.doesNotMatch(cards.join(" "), /火種|紅火/);
    if (count === 10) {
      assert.equal(bought.state.growth.hidane.any, 0);
      assert.equal(bought.state.growth.xp, 40, "B賞3つでも経験値は一度だけ");
    }
    await run("K.finishBatch()");
    const finished = await run("K.snapshot()");
    assert.equal(finished.overlays, 0, "batch result closes");
    assert.equal(finished.notices.filter(text => text.includes("スミさんに返した")).length, 1);
    assert.deepEqual((await run("K.load()")).state, bought.state, "batch survives real save/load");
  }
  const beforeLastBatch = await run("K.prepare({grade:'g1000',remaining:3})");
  await run("K.batch('g1000', 5)");
  const lastBatch = await run("K.snapshot()");
  assert.equal(lastBatch.state.kuji.g1000.drawn, beforeLastBatch.state.kuji.g1000.drawn + 3);
  assert.equal(lastBatch.state.money, beforeLastBatch.state.money - 1500);
  assert.equal(lastBatch.state.flags._kuji_tool_skins.unlocked.kokugen, true, "まとめ引きでもラストワンの黒弦が解放される");
  assert.equal(lastBatch.saves, 1);
  const batchCards = await run("K.batchResults()");
  assert.equal(batchCards.length, 4, "last-one appears beside three tickets");
  assert.match(batchCards.at(-1), /経験値 \+60/);
  console.log("PASS 5/10 batch charge, immediate saves, last-one result and load");
  // v9: 値段を記録済みの旧箱も、未開封なら価格・内訳を一緒に更新。引きかけなら当時の券と景品のまま。
  {
    await run("K.prepare({grade:'g20000',chapter:5,tickets:20,money:100000})");
    const fresh = await run("K.previousLimitedBox(0)");
    assert.equal(fresh.saved.price, 10000);
    assert.equal(fresh.saved.version, 8);
    const box = fresh.state.kuji.g20000;
    assert.deepEqual([box.version, box.price, box.drawn], [meta.version, 20000, 0]);
    assert.deepEqual(box.prizes, grades.g20000.prizes);
    assert(box.prizes.some(p => p.bonusTickets === 20));
    assert.match(fresh.text, /限定台くじ1回 ¥20,000/);
    assert.equal(await run("K.ticketDisabled()"), true, "旧1回分の20枚では新箱を引けない");
    assert.deepEqual((await run("K.load()")).state.kuji.g20000, box, "入れ替え後の箱も保存する");

    await run("K.prepare({grade:'g20000',chapter:5,owned:['stand_custom_melty','stand_custom_tosu'],money:100000})");
    const kept = await run("K.previousLimitedBox(1)");
    assert.deepEqual(kept.state.kuji.g20000, kept.saved);
    assert.match(kept.text, /限定台くじ1回 ¥10,000[\s\S]*次の入れ替えから30玉・1回20,000円/);
    await run("K.click(); K.finish()");
    const dupe = (await run("K.snapshot()")).state;
    assert.equal(dupe.money, 90000);
    assert.equal(dupe.kujiTickets, 20, "旧箱のS賞重複は当時の1回分");
    assert.equal(await run("K.ticketText()"), "20枚・くじ券で1回20枚使う");
    const firstA = await run("K.ticket().click(); K.finish()");
    const used = (await run("K.load()")).state;
    checkSkins("g20000", used, [firstA], [0]);
    assert.equal(used.money, dupe.money);
    assert.equal(used.kujiTickets, 0, "旧箱のA賞に追加券は付かない");
    assert(used.owned.includes("lotos_plus"));
    assert.deepEqual(used.kuji.g20000, { ...kept.saved, drawn: 3 }, "旧価格・順番・景品の控えを保つ");
    console.log("PASS v8 limited box: unopened → current, partial → preserved ¥10,000 and 20 tickets");
  }
  {
    // 新箱の追加券は1回ずつ上限を適用し、実受取枚数を表示してから再読しても増えない。
    const before = await run("K.prepare({grade:'g20000',chapter:5,money:100000,tickets:KUJI_TICKET_MAX-21,owned:['lotos_plus'],nextEquip:'lotos_plus'})");
    await run("K.batch('g20000',3)");
    const after = await run("K.snapshot()");
    assert.equal(after.saves, 1);
    assert.equal(after.state.money, before.state.money - 60000 + equipById.lotos_plus.sell_price);
    assert.equal(after.state.kujiTickets, before.state.kujiTickets + 21);
    assert.equal(after.state.owned.filter(id => id === "lotos_plus").length, 1);
    assert(after.state.owned.includes("flare_amaburst"));
    assert.deepEqual(after.state.kuji.g20000, { ...before.state.kuji.g20000, drawn: before.state.kuji.g20000.drawn + 3 });
    const cards = await run("K.batchResults()");
    checkSkins("g20000", after.state, cards, []);
    assert.match(cards[0], /くじ券 \+20枚/);
    assert.match(cards[1], /くじ券 \+1枚/);
    assert.match(cards[2], /くじ券は上限/);
    await run("K.finishBatch(); picked.delete('g20000')");
    assert.deepEqual((await run("K.load()")).state, after.state);
    console.log("PASS limited bonus tickets: duplicate cash, capped grants, batch cards and save/load");
  }
  // KJ05: 限定台くじは第5章だけ。くじ券は1枚500円分なので、1回20,000円の限定台くじは40枚で1回（お金は使わない・GCH25）。
  // 連打・古いボタンでも1回分だけ。足りなければ押せない。
  {
    await run("K.prepare({grade:'g1000',chapter:4})");
    assert.equal(await run("K.ticket()"), null, "第4章には限定台くじもくじ券の行も無い");
    assert.deepEqual(await run("K.rows()"), ["kuji-row-g1000"], "第4章までの本店はシーシャくじ");
    const before = await run("K.prepare({grade:'g20000',chapter:5,tickets:40})");
    assert.deepEqual(await run("K.rows()"), ["kuji-row-g20000"], "第5章の本店は限定台くじに入れ替わる（KJ11）");
    assert.equal(await run("K.ticketText()"), "40枚・くじ券で1回40枚使う");
    assert.equal(await run("K.ticketDisabled()"), false);
    await run("K.ticketClick(); K.ticketBurst(); K.click();");
    const used = await run("K.snapshot()");
    assert.equal(used.state.kujiTickets, 0, "くじ券を40枚使った");
    assert.equal(used.state.money, before.state.money, "お金は使わない");
    assert.equal(used.state.kuji.g20000.drawn, 1, "1回だけ引いた");
    assert(used.state.owned.includes("stand_custom_melty"), "S賞の限定の台が持ち物に入る");
    assert.deepEqual(used.state.ramuneStock, { totemo_sugoi_ramune: 1 }, "初回はくじ券で引いても1個");
    assert.equal(used.state.flags._kuji_s_ramune.g20000, true);
    assert.equal(used.saves, 1); assert.equal(used.moneyEvents, 0); assert.equal(used.overlays, 1);
    await run("K.finish()");
    const done = await run("K.snapshot()");
    assert.equal(await run("K.ticketText()"), "0枚・くじ券で1回40枚使う");
    assert.equal(await run("K.ticketDisabled()"), true, "0枚では押せない");
    await run("K.ticketForceOld(); K.ticketForceOld()");
    assert.deepEqual(await run("K.snapshot()"), done, "古いくじ券のボタンでは引けない");
    assert.deepEqual((await run("K.load()")).state, used.state, "くじ券で引いた結果は SAVE/LOAD で残る");
  }
  {
    // 持っている限定の台が当たったら、お金ではなく、このくじ1回分のくじ券（40枚）。そのくじ券で次の1回を引ける。
    const before = await run("K.prepare({grade:'g20000',chapter:5,owned:['stand_custom_melty'],money:100000})");
    await run("K.click(); K.burst()");
    const dupe = await run("K.snapshot()");
    assert.equal(dupe.state.money, before.state.money - 20000, "1回20,000円だけ払い、買い取りのお金は無い");
    assert.equal(dupe.state.kujiTickets, 40);
    assert.deepEqual(dupe.state.ramuneStock, { totemo_sugoi_ramune: 1 }, "初めてのS賞が重複なら補償と初回特典の両方");
    assert.equal(dupe.state.owned.filter(id => id === "stand_custom_melty").length, 1);
    assert.match(await run("(async()=>{await sleep(500);return K.revealText();})()"), /持っているので くじ券を40枚受け取った/, "結果のカードにくじ券と出す");
    await run("K.finish()");
    assert.equal(await run("K.ticketText()"), "40枚・くじ券で1回40枚使う");
    await run("K.ticket().click()");
    const second = await run("K.snapshot()");
    assert.equal(second.state.kujiTickets, 0);
    assert.equal(second.state.money, dupe.state.money);
    assert.equal(second.state.kuji.g20000.drawn, 2);
    assert(second.state.owned.includes("stand_custom_tosu"));
    assert.deepEqual(second.state.ramuneStock, dupe.state.ramuneStock);
    assert.doesNotMatch(await run("K.finish()"), /ラムネ/);
    assert.deepEqual((await run("K.load()")).state, second.state, "くじ券と箱の状態は SAVE/LOAD で残る");
  }
  {
    // GCH23・GCH25: くじ券が何回分かあれば、最初の回数は券で引ける回数。券のボタンで、その回数ぶんまとめて引ける（お金は使わない）。連打しても1回分だけ
    const before = await run("K.prepare({grade:'g20000',chapter:5,tickets:125,money:100000})");
    assert.equal(await run("K.ticketText()"), "125枚・くじ券で3連120枚使う");
    await run("K.ticket().click(); K.ticket()?.click();");
    const used = await run("K.snapshot()");
    assert.equal(used.state.kujiTickets, 5, "120枚使い、端の5枚は残る");
    assert.equal(used.state.money, before.state.money, "お金は使わない");
    assert.equal(used.state.kuji.g20000.drawn, 3);
    assert.equal(used.saves, 1, "くじ券とすべての景品を、演出の前にまとめて1回保存（#4767）");
    const firstThree = await run("K.batchResults()");
    assert.equal(firstThree.length, 3);
    assert.deepEqual(firstThree.map(t => t.includes("とてもすごいラムネ")), [true, false, false]);
    assert.deepEqual(used.state.ramuneStock, { totemo_sugoi_ramune: 1 }, "限定台3種が同時に出ても1個だけ");
    await run("K.finishBatch()");
    assert.equal(await run("K.ticketText()"), "5枚・くじ券で1回40枚使う", "1回分に足りなければ回数は1回に戻る");
    assert.equal(await run("K.ticketDisabled()"), true, "1回分に足りなければ押せない");
    assert.deepEqual((await run("K.load()")).state, used.state, "まとめて引いた結果は SAVE/LOAD で残る");
  }
  {
    // GCH25: くじ券はどのくじにも使える。1回1,000円のくじは2枚で1回（オーナーの例「くじ券で3連(6枚消費)」）
    const before = await run("K.prepare({grade:'g3000',tickets:6,money:100000})");
    assert.equal(await run("K.ticketText('g3000')"), "6枚・くじ券で3連6枚使う");
    await run("K.ticket('g3000').click(); K.ticket('g3000')?.click();");
    const used = await run("K.snapshot()");
    assert.equal(used.state.kujiTickets, 0, "6枚使った");
    assert.equal(used.state.money, before.state.money, "お金は使わない");
    assert.equal(used.state.kuji.g3000.drawn, 3);
    checkSkins("g3000", used.state, await run("K.batchResults()"), []);
    await run("K.finishBatch()");
    assert.equal(await run("K.ticket('g3000')"), null, "使い切ったら、ほかのくじには券の段を出さない");
    // 1回500円のくじは1枚で1回（前の検査で選んだ回数は忘れさせる）
    await run("picked.delete('g1000'); K.prepare({grade:'g1000',tickets:1})");
    assert.equal(await run("K.ticketText('g1000')"), "1枚・くじ券で1回1枚使う");
  }
  console.log("PASS kuji tickets: limited 40/draw / no money / disabled when short / dupe → 40 tickets / tickets N連 / other kuji 2/draw / save-load");
  // 限定台くじの12〜19玉目は炭・詰め合わせと、v10では単品の葉、現行ではキャラのマウスピース。v10と現行の付属品を区別する。
  for (const version of [10, meta.version]) {
    const before = await run("K.prepare({grade:'g20000',money:200000,nextEquip:'dense_flat_charcoal'})");
    const box = version === 10 ? (await run("K.previousLimitedBox(11,10)")).saved : before.state.kuji.g20000;
    assert.equal(box.drawn, 11);
    assert.equal(box.version, version);
    await run("K.batch('g20000',8)");
    const cards = await run("K.batchResults()");
    assert.equal(cards.length, 8);
    assert.doesNotMatch(cards.join(" "), /ラムネ|経験値|火種/);
    await run("K.finishBatch(); picked.delete('g20000')");
    const after = (await run("K.load()")).state;
    assert.deepEqual(after.kuji.g20000, { ...box, drawn: 19 });
    assert.equal(after.money, 40000);
    assert.equal(after.kujiTickets, version === 10 ? 5 * 20 : 2 * 30 + 3 * 20);
    const boxes = version === 10 ? 12 : 3;
    assert.equal(after.coalStock.dense_flat_charcoal, boxes * 54);
    assert.equal(after.coalStock.dense_cube_charcoal, boxes * 36);
    assert.equal(after.flavorStock.vanilla, version === 10 ? 100 : 60);
    assert.equal(after.flavorStock.melon, version === 10 ? 50 : 60);
    assert.deepEqual(after.flags._kuji_tool_skins.unlocked, version === 10 ? { ruby: true, aurora: true }
      : { bond_master_hookah_b: true, bond_noor_a: true, bond_sheikh_a: true }, "v10はA賞の特典の2色、現行はB賞のマウスピース3種");
    assert.deepEqual(after.ramuneStock, before.state.ramuneStock);
  }
  console.log("PASS v10 and current limited boxes: charcoal, tickets, B bundles and mouthpieces, plain C prizes survive save/load");
  for (const [grade, id, grams] of [["g5000", "lime", 20], ["g10000", "nightside_earlgrey_release", 30]]) {
    const before = await run(`K.prepare({grade:'${grade}',money:50000,nextFlavor:'${id}'})`);
    await run("K.click(); K.burst()");
    assert.doesNotMatch(await run("K.finish()"), /ラムネ|経験値|火種/);
    const after = (await run("K.load()")).state;
    assert.deepEqual(after.ramuneStock, before.state.ramuneStock);
    assert(!grades[grade].aSkins.some(color => ownsSkin(after, color)), "C賞の葉に色は付かない");
    assert.equal(after.flavorStock[id], (before.state.flavorStock[id] || 0) + grams);
    assert.equal(after.money, before.state.money - grades[grade].price);
  }
  console.log("PASS Tokyo and Dubai C: flavor granted once without ramune or growth bonuses");
  {
    // v13で開封済みの箱。既に引いたセットと次のセットが元の位置のままA賞になる。
    const old = await run(`K.prepare({money:5000});
      K.previousSkinBox('g1000',13);
      K.moveSkin('g1000','peach',0);
      K.moveSkin('g1000','lilac',1);
      state.flags._kuji_tool_skins = {unlocked:{peach:true,soda:true},hose:'peach',tongs:null};
      K.saveLoad()`);
    const migrated = (await run("K.repaint(); K.load()")).state;
    const expected = migrated.kuji.g1000;
    checkMigration("g1000", old.state.kuji.g1000, expected);
    assert.deepEqual(migrated.flags._kuji_tool_skins, old.state.flags._kuji_tool_skins);
    assert.equal(migrated.money, old.state.money);
    assert.deepEqual(migrated.coalStock, old.state.coalStock);
    await run("K.repaint(); K.batch('g1000',2)");
    const cards = await run("K.batchResults()");
    assert.match(cards[0], /A賞.*夜藤セット/);
    const after = (await run("K.finishBatch(); picked.delete('g1000'); K.load()")).state;
    assert.deepEqual(after.kuji.g1000, { ...expected, drawn: 3 });
    assert.deepEqual(after.flags._kuji_tool_skins.unlocked, { peach: true, soda: true, lilac: true, mirage: true });
    assert.equal(after.flags._kuji_tool_skins.hose, "peach");
    console.log("PASS v13 partial box preserves order and received skins across migration and reload");
  }
  {
    // v14の本店で旧C単品が3種×2玉、B賞は一度補充済み。既出の「潮のリボン」を装備中。
    const old = await run(`K.prepare({money:5000});
      const v14 = K.previousSkinBox('g1000',14,1);
      v14.order.unshift(...v14.order.splice(-6));
      v14.order.splice(2,0,...v14.order.splice(v14.order.findIndex(i=>v14.prizes[i].rank==='B'),1));
      claimSkin(state,'lagoon');
      equipSkin(state,'mouthpiece','lagoon');
      K.saveLoad()`);
    const previous = old.state.kuji.g1000;
    const migrated = (await run("K.repaint(); K.load()")).state;
    const current = migrated.kuji.g1000;
    checkMigration("g1000", previous, current);
    // 既存の苺ミルク1玉とB賞の位置を保つ。旧Cの残る5枠に新しい景品を割り当てる。
    const first = current.order.slice(0,7).map(i => current.prizes[i]);
    assert.deepEqual(first.map(p => p.skinId ?? p.coalId ?? p.rank),
      ["rosewood","brass","B","iceblue","flat_charcoal","taffy","cube_charcoal"]);
    assert.deepEqual(migrated.flags._kuji_tool_skins, old.state.flags._kuji_tool_skins);
    assert.deepEqual(migrated.coalStock, old.state.coalStock);
    assert.equal(migrated.money, old.state.money);
    assert.deepEqual((await run("K.repaint(); K.saveLoad()")).state.kuji.g1000, current, "再開しても再移行しない");
    const cards = await run("K.repaint(); K.batch('g1000',6); K.batchResults()");
    assert.deepEqual(cards.map(text => text.match(/[ABC]賞/)[0]), ["C賞","B賞","C賞","C賞","C賞","C賞"]);
    const after = (await run("K.finishBatch(); picked.delete('g1000'); K.load()")).state;
    assert.deepEqual(after.kuji.g1000, { ...current, drawn: 7 });
    assert.equal(after.money, 2000);
    assert.equal(equippedSkin(after, "mouthpiece").id, "lagoon");
    assert.deepEqual(after.flags._kuji_tool_skins.unlocked, {lagoon:true, brass:true, iceblue:true, taffy:true});
    assert.equal(after.coalStock.flat_charcoal, old.state.coalStock.flat_charcoal + 3);
    assert.equal(after.coalStock.cube_charcoal, (old.state.coalStock.cube_charcoal || 0) + 2);
    console.log("PASS v14 home box: shared C slots split once, B rotation and equipped tip survive save/load");
  }
  // 旧配色を装備したまま移行。A賞のセットはマウスピースと抽選順を保ち、別店と重なっていた3色だけ変更。
  for (const [grade, colors] of [
    ["g10000", [["lime","celadon","bamboo"], ["cyan","cyan","peacock"]]],
    ["g20000", [["gold","amber","eclipse"], ["peach","petal","papillon"]]],
  ]) {
    const old = await run(`(()=>{
      K.prepare({grade:'${grade}', money:60000});
      const box=K.previousSkinBox('${grade}',14);
      const colors=${JSON.stringify(colors)};
      for(const [i,[skinId,id]] of colors.entries()){
        const p=box.prizes.find(p=>p.skinId===id);
        p.skinId=skinId;
        p.name=TOOL_SKINS[skinId].name+'セット';
        p.desc='ホースとトングの限定色「'+TOOL_SKINS[skinId].name+'」とマウスピース「'+MOUTHPIECES[p.mouthpieceId].name+'」。';
        K.moveSkin('${grade}',skinId,1+i);
      }
      claimSkin(state,colors[0][0]);
      equipSkin(state,'hose',colors[0][0]);
      return K.saveLoad();
    })()`);
    const cards = await run(`K.repaint(); K.batch('${grade}',2); K.batchResults()`);
    const after = (await run(`K.finishBatch(); picked.delete('${grade}'); K.load()`)).state;
    const previous = old.state.kuji[grade];
    checkMigration(grade, { ...previous, drawn: 3 }, after.kuji[grade]);
    assert.equal(equippedSkin(after, "hose").id, colors[0][0]);
    const expected = { [colors[0][0]]: true };
    for (const [i, [, id, tip]] of colors.entries()) {
      assert.equal(previous.prizes[previous.order[1+i]].mouthpieceId, tip);
      assert(cards[i].includes("A賞") && cards[i].includes(TOOL_SKINS[id].name + "セット"));
      expected[id] = expected[tip] = true;
    }
    assert.deepEqual(after.flags._kuji_tool_skins.unlocked, expected);
    assert.deepEqual(after.coalStock, old.state.coalStock);
    console.log(`PASS v14 ${grade}: migrated A sets retain mouthpieces, order and previously equipped color`);
  }
  // v15の補充済みの箱。旧C賞の葉のうち減らした玉の位置で、新しい機材と2点セットを受け取る。
  for (const grade of ["g1000", "g3000", "g5000", "g10000"]) {
    const leaves = oldExtraLeaves[grade];
    const old = await run(`(()=>{
      K.prepare({grade:'${grade}',money:150000});
      const box=K.previousSkinBox('${grade}',15,2);
      const pick=i=>box.prizes[i].rank==='C' && ${JSON.stringify(leaves)}.includes(box.prizes[i].flavorId);
      box.order.sort((a,b)=>Number(pick(b))-Number(pick(a)));
      const set=box.prizes.find(p=>p.mouthpieceId);
      K.moveSkin('${grade}',set.skinId,0);
      claimSkin(state,set.skinId);
      claimSkin(state,set.mouthpieceId);
      equipSkin(state,'hose',set.skinId);
      return K.saveLoad().state;
    })()`);
    const before = old.kuji[grade];
    const migrated = (await run("K.repaint(); K.load()")).state;
    const box = migrated.kuji[grade];
    checkMigration(grade, before, box);
    assert.deepEqual(migrated.flags._kuji_tool_skins, old.flags._kuji_tool_skins);
    const n = before.prizes.filter(p => p.rank === "C" && leaves.includes(p.flavorId)).reduce((sum, p) => sum + p.count, 0);
    const items = box.order.slice(1, n+1).map(i => box.prizes[i]);
    const extra = items.filter(p => p.rank === "A");
    const gear = { g1000: "suyaki_hagal", g5000: "hagal_80beat" }[grade];
    const pairs = box.prizes.filter(p => p.rank === "A" && p.type === "skin" && !p.mouthpieceId);
    assert.deepEqual(extra.map(p => p.equipId ?? p.skinId), [...(gear ? [gear] : []), ...pairs.map(p => p.skinId)]);
    const cards = await run(`K.repaint(); K.batch('${grade}',${n}); K.batchResults()`);
    for (const p of extra) assert(cards[items.indexOf(p)].includes(p.name));
    const after = (await run(`K.finishBatch(); picked.delete('${grade}'); K.load()`)).state;
    assert.deepEqual(after.kuji[grade], { ...box, drawn: 1+n });
    assert.equal(after.money, old.money - n * box.price);
    if (gear) assert(after.owned.includes(gear));
    const expected = structuredClone(old.flags._kuji_tool_skins);
    for (const p of pairs) expected.unlocked[p.skinId] = true;
    assert.deepEqual(after.flags._kuji_tool_skins, expected, grade + " 2点セットにマウスピースは付かない");
    assert.deepEqual(after.coalStock, old.coalStock);
  }
  console.log("PASS v15 refilled boxes: only excess C leaves become A gear or two-piece sets across save/load");
  {
    // Aセット、A機材、B賞の葉、所持済みのC単品、未所持のホース、所持済みのAセット、B賞のマウスピース、箱ができた後に持った柄を続けて引く。
    const before = await run(`K.prepare({money:5000});
      const homeBox = state.kuji.g1000;
      for(const id of ['taffy','peach','soda','bond_ageha_a']) claimSkin(state,id);
      equipSkin(state,'mouthpiece','taffy');
      const first = ['lilac','A','B','taffy','rosewood','peach','bond_adam_a','bond_ageha_a'].map(key => {
        const at = homeBox.order.findIndex(i => (homeBox.prizes[i].skinId || homeBox.prizes[i].rank) === key);
        if (at < 0) throw new Error(key);
        return homeBox.order.splice(at,1)[0];
      });
      homeBox.order.unshift(...first);
      K.snapshot()`);
    const cards = await run("K.batch('g1000',8); K.batchResults()");
    assert.match(cards[0], /A賞.*夜藤セット/);
    assert.match(cards[1], /A賞.*80beatハガル/);
    assert.match(cards[2], /B賞.*経験値 \+40/);
    assert.doesNotMatch(cards[2], /火種/);
    assert.match(cards[3], /C賞.*苺ミルク.*炭\+3/);
    assert.match(cards[5], /A賞.*白桃ソーダセット.*炭\+6/);
    assert.match(cards[6], /B賞.*リンのマウスピース$/, "誰の物かを名前で出す");
    assert.match(cards[7], /B賞.*リンのマウスピース.*炭\+3/);
    assert.doesNotMatch(cards.join(" "), /特典|相当/);
    await run("K.finishBatch(); picked.delete('g1000')");
    const after = (await run("K.load()")).state;
    assert.deepEqual(after.kuji.g1000, { ...before.state.kuji.g1000, drawn: 8 });
    assert(after.owned.includes("hagal_80beat"));
    assert.equal(equippedSkin(after, "mouthpiece").id, "taffy");
    assert.deepEqual(after.flags._kuji_tool_skins.unlocked,
      { taffy: true, peach: true, soda: true, lilac: true, mirage: true, rosewood: true, bond_adam_a: true, bond_ageha_a: true });
    assert.equal(after.coalStock.flat_charcoal, before.state.coalStock.flat_charcoal + 12);
    assert.equal(after.money, 1000);
    console.log("PASS A set and gear, B growth reward and mouthpiece, duplicate A/B/C skins and charcoal survive a batch save/load");
  }
  // 柚葉を装備したセーブを再開。柚葉セットの不足分と蜜柑セットを受け取る。
  {
    const old = await run(`K.prepare({grade:'g3000',money:5000,nextEquip:'frost_silicone'});
      K.moveSkin('g3000','mint',2);
      K.moveSkin('g3000','orange',3);
      state.flags._kuji_tool_skins = {unlocked:{mint:true},hose:'mint',tongs:null};
      K.saveLoad()`);
    assert.equal(old.state.kuji.g3000.drawn, 2);
    assert.deepEqual(old.state.flags._kuji_tool_skins.unlocked, { mint: true });
    await run("K.repaint(); K.batch('g3000',2)");
    const cards = await run("K.batchResults()");
    assert.equal(cards.length, 2);
    assert(cards.every(text => text.includes("A賞")));
    const resumed = (await run("K.finishBatch(); picked.delete('g3000'); K.load()")).state;
    assert.equal(resumed.kuji.g3000.drawn, 4);
    assert.match(cards[0], /柚葉セット/);
    assert.match(cards[1], /蜜柑セット/);
    assert.deepEqual(resumed.flags._kuji_tool_skins.unlocked, {mint:true, lagoon:true, orange:true, citron:true});
    assert.equal(equippedSkin(resumed, "hose").id, "mint");
    assert.equal(equippedSkin(resumed, "tongs"), null);
    assert.deepEqual(resumed.coalStock, old.state.coalStock);
    assert.deepEqual(resumed.owned, old.state.owned);
  }
  // 通常の上位2店。最初のA賞を引いて保存し、補充後のA賞で残りの色を受け取る。
  for (const grade of ["g5000", "g10000"]) {
    const [one, two] = grades[grade].prizes.filter(p => p.mouthpieceId);
    await run(`K.prepare({grade:'${grade}',money:150000}); K.moveSkin('${grade}','${one.skinId}',1); K.batch('${grade}',2)`);
    const cards = await run("K.batchResults()");
    assert.match(cards[0], /すごいラムネ/);
    const first = (await run("K.finishBatch(); K.load()")).state;
    assert(cards[1].includes("A賞") && cards[1].includes(one.name));
    assert(ownsSkin(first, one.skinId) && ownsSkin(first, one.mouthpieceId));
    assert(!ownsSkin(first, two.skinId) && !ownsSkin(first, two.mouthpieceId));
    assert.deepEqual(first.ramuneStock, { sugoi_ramune: 1 });
    assert.equal(first.flags._kuji_s_ramune[grade], true);
    await run(`K.finishBox('${grade}')`);
    await run(`K.refill(); state.kuji.${grade}.order.sort((a,b)=>a-b); K.moveSkin('${grade}','${two.skinId}',2); K.batch('${grade}',3)`);
    const results = await run("K.batchResults()");
    assert.match(results[0], /S賞/);
    assert.match(results[1], /A賞/);
    assert.match(results[2], /A賞/);
    assert.doesNotMatch(results.join(" "), /ラムネ/);
    const again = (await run("K.finishBatch(); K.load()")).state;
    assert.equal(again.kuji[grade].rotation, 1);
    assert.deepEqual(again.ramuneStock, first.ramuneStock);
    assert(results[2].includes(two.name));
    assert.doesNotMatch(results[1], /限定色/);
    for (const set of [one, two]) assert(ownsSkin(again, set.skinId) && ownsSkin(again, set.mouthpieceId));
  }
  console.log("PASS A skin sets: partial ownership, batch, reload and refill");
  console.log("PASS first S: limited three-in-one, normal high tiers, ticket, duplicate, reload and refill");
  // 各店で残り2玉を買い切り、2日後は同じ空箱、3日後に次の箱。入れ替えを2回繰り返す。
  const bPrizes = box => box.prizes.filter(p => p.rank === "B" && !isTip(p)); // マウスピースは、当たった柄だけ次の箱でほかの柄に替わる（下の MPC03）
  for (const [id, grade] of Object.entries(grades)) {
    let box = (await run(`K.prepare({grade:'${id}',day:3,money:400000})`)).state.kuji[id];
    assert.deepEqual(box.prizes, grade.prizes, id + " 初回は通常の景品");
    for (let round = 2; round <= 3; round++) {
      const empty = (await run(`K.finishBox('${id}')`)).state;
      assert.equal(empty.kuji[id].drawn, grade.boxSize);
      assert.equal(empty.kuji[id].emptyDay, empty.day);
      assert.deepEqual((await run("K.refill(2)")).state.kuji[id], empty.kuji[id]);
      const next = (await run("K.refill(1)")).state.kuji[id];
      assert.deepEqual([next.version, next.price, next.drawn, next.emptyDay], [meta.version, grade.price, 0, null]);
      assert.equal(next.order.length, grade.boxSize);
      assert.deepEqual(next.order.slice().sort((a,b) => a-b), next.prizes.flatMap((p,i) => Array(p.count).fill(i)));
      assert.equal(next.rotation, round - 1);
      const previous = bPrizes(box).map(p => p.name);
      const added = bPrizes(next).filter(p => !previous.includes(p.name));
      assert.equal(added.length, grade.extraB.length, id + " " + round + "箱目の入れ替え数");
      if (round === 2) assert.deepEqual(added, grade.extraB);
      assert.deepEqual(next.prizes.filter(p => p.rank !== "B"), grade.prizes.filter(p => p.rank !== "B"));
      assert.equal(tipsOf(next).length, tipsOf(grade).length);
      assert.deepEqual(next.lastOne, grade.lastOne);
      assert.deepEqual((await run("K.load(); K.repaint(); K.snapshot()")).state.kuji[id], next, id + " 読み直しても景品と並びは固定");
      box = next;
    }
  }
  console.log("PASS all stores: fresh prizes, 3-day refills, rotating B flavors and stable save/load");
  // MPC03: 新しい箱に入るのは、まだ持っていない柄だけ。その店の柄 → その章までに登場した人のほかの店の柄の順に入り、
  // ほかの箱に残っている柄とは重ねない。入れる柄が無ければ葉に戻る。
  {
    const own = Object.fromEntries(Object.entries(grades).map(([id, g]) => [id, tipsOf(g)]));
    const debut = JSON.parse(data).characterMouthpieces.items;
    const refill = async (prepare, grade) => (await run(`${prepare}; K.finishBox('${grade}'); K.refill(); K.saveLoad()`)).state.kuji[grade];
    const claim = ids => `K.claim(${JSON.stringify(ids)})`;
    const check = (box, grade, want, label) => {
      assert.deepEqual(tipsOf(box), want, label);
      for (const p of box.prizes.filter(isTip)) assert.equal(p.name, BOND_MOUTHPIECE_BY_ID[p.skinId].name);
      const leaves = b => b.prizes.filter(p => p.rank === "C" && p.flavorId).reduce((n, p) => n + p.count, 0);
      assert.equal(leaves(box), leaves(grades[grade]) + own[grade].length - want.length, label + ": 足りない玉は葉");
      assert.deepEqual([...box.order].sort((a, b) => a - b), ballsOf(box));
      assert.equal(box.order.length, grades[grade].boxSize);
    };
    check(await refill(`K.prepare({chapter:1}); ${claim(["bond_adam_a", "bond_hiyori_a"])}`, "g1000"), "g1000",
      ["bond_ageha_a", "bond_minto_a", ...own.g3000.slice(0, 2)], "2柄を持つ人の第1章の本店");
    const early = Object.keys(debut).filter(id => debut[id].debutChapter === 1);
    check(await refill(`K.prepare({chapter:1}); ${claim(early.slice(0, -1))}`, "g1000"), "g1000", early.slice(-1), "まだ登場していない人の柄は入れない");
    check(await refill(`K.prepare({chapter:1}); ${claim(Object.keys(debut))}`, "g1000"), "g1000", [], "19柄を全部持つ人の本店");
    // 第2章。柚ヶ谷の箱に残っている柄は、本店の新しい箱に入れない。柚ヶ谷で当たった柄も入れない。
    const two = `K.prepare({chapter:2}); kujiRows(paint,'widehanga'); ${claim(own.g1000)}`;
    check(await refill(two, "g1000"), "g1000", Object.keys(debut).filter(id => debut[id].debutChapter === 2).slice(0, 4), "柚ヶ谷の箱に残る柄と重ねない");
    // 第5章では本店のシーシャくじはもう引けない。その箱に残った柄は、ほかの店で出す。
    const five = `K.prepare({grade:'g3000',chapter:5}); state.chapter=4; kujiRows(paint,'home'); state.chapter=5; ${claim(own.g3000)}`;
    check(await refill(five, "g3000"), "g3000", own.g1000, "第5章は本店の箱に残る柄もほかの店で出す");
  }
  // v16・17の引き途中の箱。値段・引いた数・玉の位置を保ち、まだ出ていないC賞の葉の玉だけがB賞のマウスピースに替わる。
  for (const [id, version, drawn, rotation] of [["g1000", 16, 3, 1], ["g1000", 17, 9, 0], ["g3000", 17, 12, 2], ["g5000", 17, 20, 0], ["g10000", 16, 30, 1], ["g20000", 17, 1, 0]]) {
    const label = `v${version} ${id}`, own = tipsOf(grades[id]);
    const old = (await run(`K.prepare({grade:'${id}',money:400000});
      K.previousTipBox('${id}',${version},${drawn},${rotation}); K.claim(['${own[0]}']); K.saveLoad()`)).state;
    const before = old.kuji[id], after = (await run("K.repaint(); K.load()")).state, box = after.kuji[id];
    for (const key of ["money", "kujiTickets", "owned", "flavorStock", "coalStock", "flags"]) assert.deepEqual(after[key], old[key], `${label} ${key}は変わらない`);
    assert.deepEqual(box, { ...before, version: meta.version, prizes: box.prizes, order: box.order }, label);
    assert.equal(box.order.length, before.order.length);
    assert.deepEqual([...box.order].sort((a, b) => a - b), ballsOf(box), label + " 玉の数が景品の数と合う");
    assert(box.prizes.every(p => !p.characterMouthpieceBonus && p.count > 0), label);
    const extra = Object.entries(JSON.parse(data).characterMouthpieces.items).filter(([key, item]) => item.debutChapter <= after.chapter && !own.includes(key));
    assert.deepEqual(tipsOf(box), [...own.slice(1), extra[0][0]], label + " 持っている柄はほかの店の柄に替わる");
    for (const [pos, i] of box.order.entries()) {
      const was = { ...before.prizes[before.order[pos]] }, now = box.prizes[i];
      if (isTip(now)) assert(pos >= drawn && was.rank === "C" && was.flavorId, label + " 替わるのは、まだ出ていない葉の玉だけ");
      else { delete was.characterMouthpieceBonus; assert.deepEqual({ ...now, count: was.count }, was, label + " ほかの玉は位置も中身も同じ"); }
    }
    assert.deepEqual((await run("K.repaint(); K.saveLoad()")).state.kuji[id], box, label + " 開き直しても移行は一度だけ");
  }
  {
    // 残りが葉2玉だけなら、替わるのもその2玉まで。引き切った箱は次の補充で新しい中身になる。
    const leaf = "state.kuji.g1000.order.sort((a,b)=>Number(!!state.kuji.g1000.prizes[a].flavorId)-Number(!!state.kuji.g1000.prizes[b].flavorId))";
    await run(`K.prepare({money:5000}); K.previousTipBox('g1000',17,38); ${leaf}; K.repaint(); K.batch('g1000',2)`);
    const cards = await run("K.batchResults()");
    assert.deepEqual(cards.slice(0, 2).map(text => /B賞.*リンのマウスピース/.test(text)), [true, true]);
    const after = (await run("K.finishBatch(); picked.delete('g1000'); K.load()")).state;
    assert.deepEqual(Object.keys(after.flags._kuji_tool_skins.unlocked).sort(), ["bond_adam_a", "bond_ageha_a", "kokugen"]);
    assert.deepEqual(tipsOf((await run("K.refill()")).state.kuji.g1000).slice(0, 2), ["bond_hiyori_a", "bond_minto_a"]);
    const empty = (await run("K.prepare({money:5000}); K.previousTipBox('g1000',17,40); state.kuji.g1000.emptyDay=state.day; K.repaint(); K.saveLoad()")).state.kuji.g1000;
    assert.deepEqual([empty.version, empty.drawn, tipsOf(empty).length], [meta.version, 40, 0]);
  }
  console.log("PASS character mouthpieces: unowned only, no overlap between boxes, leaves as fallback, v16/v17 partial boxes");
  console.log("PASS kuji purchase guard (isolated real DOM; turbo reveal; actual state save/load)");
} finally {
  clearTimeout(watchdog); child.kill(); await exited;
  await new Promise(resolve => server.close(resolve));
  await rm(profile,{recursive:true,force:true,maxRetries:5,retryDelay:100});
}
