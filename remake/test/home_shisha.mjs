// Issue #638: 家シーシャ（寝る前の一服）。行動の枠を使わないちょい足し・一番低い能力・台による伸び・葉12g・体力 −6。
// node remake/test/home_shisha.mjs
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";

globalThis.document ||= { addEventListener() {}, querySelector() { return null; } };
globalThis.window ||= {};
const store = new Map();
globalThis.localStorage ||= { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k) };

const { DB } = await import("../js/core/data.js");
const { newGame, STAT_KEYS, SCHEMA, SAVE_KEY, save: saveGame, load: loadGame, saveToSlot, loadFromSlot } = await import("../js/core/state.js");
const { mixPercents } = await import("../js/craft/mix-ratio.js");
let state;
const home = await import("../js/daily/home-shisha.js");
const rig = await import("../js/daily/home-rig.js");

const read = (path) => JSON.parse(fs.readFileSync(new URL(path, import.meta.url), "utf8"));
const flavors = read("../../data/flavors.json").flavors;
const equipment = read("../../data/equipment.json").equipment;
DB.flavors = flavors;
DB.flavorById = Object.fromEntries(flavors.map((f) => [f.id, f]));
DB.equipment = equipment;
DB.equipById = Object.fromEntries(equipment.map((e) => [e.id, e]));
DB.recipes = read("../../data/recipes.json").recipes;
DB.dialogues = {};

// データ: スミさんの卓上台（ミャア）と、くじの大会公式モデルの台。どちらも非売品・売れない
const sumiRig = DB.equipById[rig.SUMI_RIG], proRig = DB.equipById[rig.PRO_RIG];
// D01: 受取で見せるのは、採用済みで自室の机上にも置いている同じ台。
{
  const { sceneArtUrls } = await import("../js/core/scene-art.js");
  const { img } = await import("../js/core/data.js");
  const oldManifest = DB.manifest;
  DB.manifest = read("../data/manifest.json");
  const s = newGame(); s.owned.push(rig.SUMI_RIG);
  for (const file of ["bg_home_day", "bg_home_night", "bg_home_overcast_day"]) {
    assert(sceneArtUrls(`img/backgrounds/${file}.webp`).includes(img(rig.SUMI_RIG_IMAGE)), `${file}: 受取と自室で同じ採用済み台を使う`);
  }
  assert(DB.manifest.webp.includes(rig.SUMI_RIG_IMAGE), "既存の配信用WebPを使う");
  // CI の quick ジョブは画像を取得しない（sparse checkout）。画像がある環境でだけ中身を確かめる。
  const originalUrl = new URL(`../../assets/${rig.SUMI_RIG_IMAGE}`, import.meta.url);
  if (fs.existsSync(originalUrl)) {
    const original = fs.readFileSync(originalUrl);
    assert.equal(original.subarray(1, 4).toString(), "PNG", "LFSポインタではなく画像実体がある");
  }
  const servedUrl = new URL(`../img/${rig.SUMI_RIG_IMAGE.replace(/\.png$/, ".webp")}`, import.meta.url);
  if (fs.existsSync(servedUrl)) assert.equal(fs.readFileSync(servedUrl).subarray(8, 12).toString(), "WEBP");
  DB.manifest = oldManifest;
}
assert.equal(sumiRig.name, "ミャア 卓上台");
assert.equal(proRig.name, "大会公式モデルの台");
for (const e of [sumiRig, proRig]) { assert.equal(e.chapter_min, 1); assert(e.unsellable && e.not_for_sale, e.id); }
assert.equal(sumiRig.home_growth, 0.5);
assert.equal(proRig.home_growth, 0.75);
const kuji = read("../../data/kuji.json").grades.g1000;
assert.equal(kuji.chapterMin, 1, "台が当たるくじは第1章から");
assert.equal(kuji.prizes.find((p) => p.rank === "S").equipId, rig.PRO_RIG);
const sumiScene = read("../../data/dialogue/ch1_sumi.json").dialogues.find((d) => d.dialogue_id === rig.RIG_SCENE);
assert(sumiScene?.lines.some((l) => l.text?.includes("ミャア")), "スミさんがミャアの卓上台を貸す場面");
assert.equal(sumiScene.lines.find((l) => l.speaker === "sumi").text, "これ 貸してやる");
assert(sumiScene.lines.some(l => l.text?.includes("自分の台が手に入ったら返してくれ")));
assert.match(sumiScene.lines.map(l => l.text || "").join(" "), /一酸化炭素.*中毒.*命.*窓を少し開けたくらいで安心するな.*十分に換気できない部屋じゃ 炭は使うなよ/);
// 中盤の修行（DAY7 の中間準備）の最後に渡す
const ch1Source = fs.readFileSync(new URL("../js/chapters/ch1.js", import.meta.url), "utf8");
const midPrep = ch1Source.slice(ch1Source.indexOf("async function midPreparation"), ch1Source.indexOf("async function rehearsal"));
assert(midPrep.includes("giveSumiRig("), "中間準備の最後にスミさんが台を渡す");

// D03: 受取日だけの自室演出。体力や葉の有無は誘いの条件と分ける。
{
  const scene = read("../../data/dialogue/ch1_sumi.json").dialogues.find(d => d.dialogue_id === rig.RIG_HOME_SCENE);
  assert.equal(scene.metadata.bg, "res://assets/backgrounds/bg_home_night.png");
  assert.equal(scene.lines.length, 2);
  assert(scene.lines.every(l => l.speaker === "" && l.text.length <= 48 && !l.text.includes("\n")));
  assert(scene.lines.some(l => l.text.includes("卓上台") && l.text.includes("机")));
  const s = newGame(); Object.assign(s, { day: 2, slot: 2 });
  assert.equal(rig.sumiRigHomecomingDue(), false, "受取前");
  await rig.giveEarlyHomeRig();
  assert.equal(s.flags._sumi_rig_received_day, "1:2", "D01の受取確定と同時に記録する");
  assert.equal(rig.sumiRigHomecomingDue(), true);
  for (const stamina of [0, 25, 50, 80]) {
    s.stamina = stamina;
    assert.equal(rig.sumiRigHomecomingDue(), true, `体力${stamina}でも置いたことは伝える`);
  }
  assert.equal(rig.sumiRigHomecomingDue({ ...s, owned: [rig.PRO_RIG] }), false);
  assert.equal(rig.sumiRigHomecomingDue({ ...s, day: 3 }), false, "翌日に持ち越さない");
  assert.equal(rig.sumiRigHomecomingDue({ ...s, chapter: 2 }), false, "別章の同じ日付に出さない");
  assert.equal(rig.sumiRigHomecomingDue({ ...s, flags: {} }), false, "台だけ持つ旧セーブでは再生しない");
  saveGame();
  assert.equal(rig.sumiRigHomecomingDue(loadGame()), true, "受取後のLOADでもその夜に表示できる");
  const loaded = loadGame(); loaded.flags._sumi_rig_home_seen = true; saveGame();
  const seen = loadGame();
  const before = JSON.stringify(seen);
  assert.equal(await rig.showSumiRigAtHome(), false, "既読の実行はSAVE/LOAD後もスキップする");
  assert.equal(JSON.stringify(seen), before);

  // 本物のhome-rig全体を評価し、VNだけを読了待ちにする。保存とLOADは実API。
  let current, finishScene;
  const played = [];
  const source = fs.readFileSync(new URL("../js/daily/home-rig.js", import.meta.url), "utf8")
    .replace(/^import .*;\n/gm, "").replace(/^export /gm, "");
  const isolated = vm.runInNewContext(`${source}\n({ showSumiRigAtHome });`, {
    get state() { return current; }, save: saveGame,
    DB: { dialogues: { [rig.RIG_HOME_SCENE]: scene } },
    play: id => { played.push(id); return new Promise(resolve => { finishScene = resolve; }); },
  });
  current = newGame(); Object.assign(current, { day: 2, slot: 2 });
  await rig.giveEarlyHomeRig();
  const pending = isolated.showSumiRigAtHome();
  assert.equal(current.flags._sumi_rig_home_seen, true);
  assert.equal(await isolated.showSumiRigAtHome(), false, "表示中の重複呼出しを防ぐ");
  current = loadGame();
  assert.equal(current.flags._sumi_rig_home_seen, true, "読了前でもオートセーブに既読が残る");
  assert.equal(await isolated.showSumiRigAtHome(), false, "表示中のLOADで再生しない");
  finishScene({});
  assert.equal(await pending, false, "旧SAVEの継続を止める");
  assert.deepEqual(played, [rig.RIG_HOME_SCENE]);

  current = newGame(); Object.assign(current, { day: 2, slot: 2 });
  saveToSlot("suien_remake_slot1"); // 台のない別の保存
  await rig.giveEarlyHomeRig();
  const interrupted = isolated.showSumiRigAtHome();
  current = loadFromSlot("suien_remake_slot1");
  const otherSave = JSON.stringify(current);
  finishScene({});
  assert.equal(await interrupted, false);
  assert.equal(JSON.stringify(current), otherSave, "別SAVEに台や既読を付けない");

  await rig.giveEarlyHomeRig();
  const completed = isolated.showSumiRigAtHome();
  finishScene({});
  assert.equal(await completed, true);
  saveToSlot("suien_remake_slot2");
  current = loadFromSlot("suien_remake_slot2");
  assert.equal(await isolated.showSumiRigAtHome(), false, "読了後の手動SAVE/LOADで再生しない");
  assert.equal(played.length, 3);
}

// 比率の表示: 整数%で合計がちょうど100（表示用）
assert.deepEqual(mixPercents({ lemon: 9, mint: 3 }), { lemon: 75, mint: 25 });
assert.deepEqual(mixPercents({ a: 4, b: 4, c: 4 }), { a: 34, b: 33, c: 33 });
assert.deepEqual(mixPercents({ a: 7, b: 5 }), { a: 58, b: 42 });
assert.deepEqual(mixPercents({ a: 0, b: 5 }), { a: 0, b: 100 });
const stepsSource = fs.readFileSync(new URL("../js/craft/steps.js", import.meta.url), "utf8");
assert(stepsSource.includes("mixPercents(cs.mix)") && stepsSource.includes("fr-ratio"), "大会・練習の配合画面にも比率を出す");

// 自宅練習は廃止。「寝る前の一服」はこのファイルの他のケースで維持する。
const src = (path) => fs.readFileSync(new URL(path, import.meta.url), "utf8");
assert(!src("../js/daily/map.js").includes("map-home-practice"));
assert(!fs.existsSync(new URL("../js/daily/home-practice.js", import.meta.url)));
const { benchBgRef, benchPlaceTag } = await import("../js/craft/worker.js");
assert.deepEqual([benchBgRef({ mode: "rehearsal", venue: "home" }), benchPlaceTag({ mode: "drill", venue: "home" })], ["bg_home", "HOME"]);
assert.deepEqual([benchBgRef({ mode: "rehearsal" }), benchPlaceTag({ mode: "rehearsal" })], ["bg_tonari_inside", "TONARI"]);

// 最初の一杯でも使う配合の上限処理。
{
  const { fitMixToStock } = await import("../js/craft/steps.js");
  // 配合を手持ちに収める: 並んでいない葉は外し、残量まで・器の量まで。minTotal で足りない分を足す
  const stock = { double_apple: 7, mint: 3, lemon: 20 };
  const lim = (id) => stock[id] ?? 0;
  const ids = ["double_apple", "mint", "lemon"];
  assert.deepEqual(fitMixToStock({ double_apple: 10, mint: 2, rose: 4 }, ids, lim, 25), { double_apple: 7, mint: 2 });
  assert.deepEqual(fitMixToStock({ double_apple: 9, mint: 3 }, ids, lim, 12, 12), { double_apple: 7, mint: 3, lemon: 2 });
  assert.deepEqual(fitMixToStock({ lemon: 20 }, ids, lim, 15), { lemon: 15 }, "器の量を超えない");
  assert.deepEqual(fitMixToStock({}, ["mint"], (id) => (id === "mint" ? 3 : 0), 12, 12), { mint: 3 }, "足りなければ足せる分だけ");

}

// 旧セーブ: 中間準備を終えていれば読み込み時に卓上台を渡す。終えていなければ渡さない（スミさんの会話の数では決めない）
const loadWith = (patch) => { const s = newGame(); Object.assign(s, patch); saveGame(); return loadGame(); };
assert(loadWith({ flags: { _ev_midcheck: true } }).owned.includes(rig.SUMI_RIG), "中間準備を終えた旧セーブ");
assert(loadWith({ chapter: 2, flags: {} }).owned.includes(rig.SUMI_RIG), "第2章の旧セーブ");
assert(!loadWith({ story: { sumi: 6 }, flags: {} }).owned.includes(rig.SUMI_RIG), "中間準備の前は渡さない");

// オート／手動の実LOADを通す。自分の台を持っていれば、貸出の順序を問わず返却済みにする。
// 所持品・能力・端数・在庫・所持金・装備・進行・関係を丸ごと比べ、再読込で二重付与しない。
for (const schema of [14, SCHEMA]) for (const [label, patch, grant] of [
  ["before training", { day: 7, flags: { _ch1_mid: { practiceDone: true } } }, false],
  ["story count alone", { day: 14, story: { sumi: 6 } }, false],
  ["completed training", { day: 7, flags: { _ev_midcheck: true } }, true],
  ["feedback read", { day: 7, flags: { _ch1_mid: { feedbackRead: true } } }, true],
  ["chapter two", { chapter: 2, day: 16 }, true],
  ["later chapter", { chapter: 3, day: 30 }, true],
  ["tabletop already owned", { chapter: 2, day: 16, extra: [rig.SUMI_RIG] }, true],
  ["pro already owned", { chapter: 2, day: 16, extra: [rig.PRO_RIG] }, false],
  ["both before training", { day: 2, extra: [rig.SUMI_RIG, rig.PRO_RIG] }, false],
  ["loan after own rig", { chapter: 3, day: 30, extra: ["stand_stainless", rig.SUMI_RIG] }, false],
  ["already sold", { chapter: 3, day: 30, flags: { _sumi_rig_returned: true } }, false],
]) for (const key of [SAVE_KEY, "suien_remake_slot1"]) {
  const s = newGame();
  const { extra = [], ...fields } = patch;
  Object.assign(s, { schema, money: 45678, stamina: 67, ...fields });
  s.owned.push("glass_bowl", ...extra);
  s.stats = { technique: 36, sense: 27, guts: 25, charm: 28, insight: 32 };
  s.statXp = { technique: .25, sense: .6, guts: .75 };
  s.flavorStock = { double_apple: 12.5, mint: 22 };
  s.affinity = { tsumugi: 31 }; s.affinityCarry = { tsumugi: .25 };
  const original = JSON.stringify(s);
  store.set(key, original);
  const expected = JSON.parse(original);
  expected.schema = SCHEMA;
  if (schema < 27) expected.affinity.sumi = Math.max(expected.affinity.sumi || 0, 9);
  if (schema < 19) expected.flags._sumi_double_apple_received = true;
  if (schema < 16) expected.flags._axe_bar_legacy_access = true; // #577の旧保存互換だけを追加。資源の厳密比較は維持
  if (schema < 25) expected.flags._dense_pack_legacy = true;
  if (grant && !expected.owned.includes(rig.SUMI_RIG)) expected.owned.push(rig.SUMI_RIG);
  if (extra.includes(rig.PRO_RIG) || extra.includes("stand_stainless")) {
    expected.flags._sumi_rig_returned = true;
    expected.owned = expected.owned.filter(id => id !== rig.SUMI_RIG);
  }
  const loaded = key === SAVE_KEY ? loadGame() : loadFromSlot(key);
  // 手動LOADのみ自動保存日時を更新する。元の手動枠は変更しない。
  const resources = v => { const copy = JSON.parse(JSON.stringify(v)); delete copy.savedAt; return copy; };
  assert.deepEqual(resources(loaded), resources(expected), `${label}: ${schema}/${key}`);
  if (key !== SAVE_KEY) assert.equal(store.get(key), original, "Manual source slot is preserved byte for byte");
  saveGame();
  assert.deepEqual(resources(loadGame()), resources(expected), `${label}: saved migrated state reload`);
  assert.deepEqual(resources(loadGame()), resources(expected), `${label}: repeated reload`);
  assert.equal(loaded.owned.filter(id => id === rig.SUMI_RIG).length, grant ? 1 : 0);
}

// 貸出より先に自分の台を得ても、初夜と中間準備で新たに借りない。最後の自前の台を売っても復活しない。
{
  const { sellEquipment } = await import("../js/daily/shop.js");
  const { equipSkin, equippedSkin, ownsSkin } = await import("../js/core/tool-skins.js");
  const s = newGame();
  s.day = 2;
  assert.equal(equipSkin(s, "rig", "stand_stainless"), false, "未入手の台の仕上げは選べない");
  s.owned.push("stand_stainless");
  assert.equal(equipSkin(s, "rig", "stand_stainless"), true);
  await rig.giveEarlyHomeRig();
  assert(!s.owned.includes(rig.SUMI_RIG));
  assert.equal(s.flags._sumi_rig_received_day, undefined);
  assert(sellEquipment("stand_stainless"));
  s.flags._ev_midcheck = true;
  saveGame();
  const restored = loadGame();
  assert(!restored.owned.includes("stand_stainless"));
  assert.equal(equippedSkin(restored, "rig").id, "stand_stainless", "台を売っても外観は残る");
  assert(equipSkin(restored, "rig", null));
  assert(ownsSkin(restored, "stand_stainless"));
  assert.equal(equippedSkin(restored, "rig"), null);
  assert.equal(await rig.giveSumiRig(), false);
  assert.equal(restored.flags._sumi_rig_returned, true);
  assert.equal(rig.homeRig(), null);
  assert.equal(rig.sumiRigHomecomingDue(), false);
}

// 台: 持っていなければ null、両方あれば伸びのいい大会公式モデル
state = newGame();
state.stats = { technique: 20, sense: 12, guts: 30, charm: 12, insight: 25 };
assert.equal(rig.homeRig(), null);
state.owned.push(rig.SUMI_RIG);
assert.deepEqual([rig.homeRig().id, rig.homeRig().growth], [rig.SUMI_RIG, 0.5]);
state.owned.push(rig.PRO_RIG);
assert.deepEqual([rig.homeRig().id, rig.homeRig().growth], [rig.PRO_RIG, 0.75]);
state.owned = state.owned.filter((id) => id !== rig.PRO_RIG);

// 聞くかどうか: 葉12g未満・今日もう吸った・大会前夜・台なしでは聞かない
state.flavorStock = { lemon: 6, mint: 5 };
state.stamina = 80;
assert.equal(home.homeShishaOffer(), null, "葉が12g未満");
state.flavorStock = { lemon: 9, mint: 3, double_apple: 0 };
assert.equal(home.homeShishaOffer()?.id, rig.SUMI_RIG);
assert.equal(home.homeShishaOffer(state, { eve: true }), null, "大会前夜は聞かない");

// #1081 D05: HUDと同じ現在残量の色。病気の制作補正とは分ける。
{
  const { maxStamina, addStamina } = await import("../js/core/stats.js");
  const { conditionForRatio } = await import("../js/core/condition.js");
  for (const guts of [0, 30, 100]) {
    state.stats.guts = guts;
    const max = maxStamina();
    for (const ratio of [0, .25, .2501, .5, .5001, 1]) {
      state.stamina = max * ratio;
      assert.equal(!!home.homeShishaOffer(), conditionForRatio(ratio).health === "green", `guts=${guts} ratio=${ratio}`);
    }
  }
  state.stats.guts = 30;
  const max = maxStamina();
  for (const [before, after, expected] of [[.7,.45,false],[.1,.4,false],[.4,.7,true]]) {
    state.stamina = Math.round(max * before);
    addStamina(Math.round(max * after) - state.stamina);
    assert.equal(!!home.homeShishaOffer(), expected, `${before}→${after}`);
    saveGame(); state = loadGame();
    assert.equal(!!home.homeShishaOffer(), expected, "LOAD後も現在の色で判定");
  }
  state.stamina = 80;
}

// レシピ帳から作る: 黄金比があればそれで、なければ割合の目安（ratio）、どちらも無ければ主役2:1（HSN05）
const limeRecipe = DB.recipes.find((r) => r.id === "lime_second_puff");
state.flavorStock = { lemon: 20, mint: 20, double_apple: 20, cinnamon: 20, lime: 20 };
assert.deepEqual(home.recipeMix(limeRecipe), { lemon: 9, lime: 3 }, "割合の目安 3:1");
assert.deepEqual(home.recipeMix(DB.recipes.find((r) => r.id === "apple_pie")), { double_apple: 10, cinnamon: 2 }, "割合の目安 5:1");
assert.deepEqual(home.recipeMix({ flavors: ["double_apple", "cinnamon"] }), { double_apple: 8, cinnamon: 4 }, "目安が無ければ主役2:1");
assert.deepEqual(home.recipeMix({ flavors: ["mint", "lemon"], golden: { lemon: 7, mint: 3 }, ratio: { lemon: 1, mint: 1 } }), { mint: 4, lemon: 8 }, "黄金比を先に使う");
state.flavorStock = { lemon: 3, lime: 20 };
assert.equal(home.recipeMix(limeRecipe), null, "在庫が足りなければ作れない");

// 味の手応え: 単体も完成した一台。知らないレシピや種類数だけでは失敗にしない。
const { evaluateMix } = await import("../js/craft/steps.js");
for (const flavor of flavors) for (const mode of ["home", "drill", "rehearsal", "tournament"]) {
  const info = evaluateMix({ mode, mix: { [flavor.id]: 12 }, equip: { bowl: "silicone_bowl" } });
  assert(info.score >= 80, `${mode}/${flavor.id}: 単体を種類数だけで減点しない`);
  assert.equal(home.tasteOf(info), "great", `${flavor.id}: 単体の完成した香り`);
  assert(!info.notes.some(note => note.includes("他の香りが隠れている")));
  if (mode === "tournament") assert.equal(info.regOk, (flavor.family || flavor.id) === "lemon", "第1章の課題はレモン");
}
state = newGame(); state.owned.push(rig.SUMI_RIG); state.flavorStock = { mint: 50 }; state.stamina = 80;
const singleMix = { mint: 12 };
const single = home.applyHomeShisha(singleMix, rig.homeRig());
assert.equal(single.taste, "great");
assert.equal(state.flavorStock.mint, 38);
assert.deepEqual(single.mix, { mint: 12 }, "感想には今回使った葉を渡す（SAVE項目は増やさない）");
assert.notEqual(single.mix, singleMix, "結果は選択画面のmixの参照を持ち続けない");
assert(!home.homeShishaDialogue(single, rig.homeRig()).lines.some(l => /イマイチ|もう一歩/.test(l.text)));
assert.equal(home.tasteOf({ recipe: limeRecipe, score: 100 }), "great");
assert.equal(home.tasteOf({ recipe: null, score: 88 }), "fine");
assert.equal(home.tasteOf({ recipe: null, score: 68 }), "meh");

// 作りパートでは消費を先に確定し、熟練度だけ完成まで保留する。
state = newGame(); state.owned.push(rig.SUMI_RIG); state.flavorStock = { double_apple: 20, mint: 20 }; state.stamina = 80;
const deferred = home.applyHomeShisha({ double_apple: 8, mint: 4 }, rig.homeRig(), state, { grantMastery: false });
assert(deferred);
assert.deepEqual(deferred.masteryGains, []);
assert.deepEqual(state.flavorMastery, {}, "完成前に熟練度を付けない");
assert.deepEqual(state.flavorStock, { double_apple: 12, mint: 16 }, "葉は12gだけ使う");
assert.equal(home.applyHomeShisha({ double_apple: 8, mint: 4 }, rig.homeRig()), null, "同じ夜の再実行を防ぐ");
const { strainBench } = await import("../js/craft/session.js");
const staminaAtBench = state.stamina;
assert.equal(strainBench({ mode: "home" }), true, "家の工程は続行できる");
assert.equal(state.stamina, staminaAtBench, "工程で体力を追加消費しない");

// 一服: 葉12g・体力24（根性で軽減）・行動枠不変。サンプルレシピと同じ配合でも、発見や印は出さない（RCE08）。熟練度のみ、能力成長なし
state = newGame();
state.stats = { technique: 20, sense: 12, guts: 30, charm: 14, insight: 25 };
state.statXp = Object.fromEntries(STAT_KEYS.map((k) => [k, 0]));
state.owned.push(rig.SUMI_RIG);
state.flavorStock = { double_apple: 20, mint: 20 };
state.stamina = 80;
const slotBefore = state.slot;
const statsBefore = structuredClone({stats:state.stats,xp:state.statXp});
const r1 = home.applyHomeShisha({ double_apple: 8, mint: 4 }, rig.homeRig());
assert.deepEqual(state.flavorStock, { double_apple: 12, mint: 16 });
assert.equal(state.stamina, 57);
assert.equal(state.slot, slotBefore, "行動の枠は使わない");
assert.equal(r1.taste, "great");
assert.equal(r1.info.golden, null, "黄金比のレシピは今は無い（氷レモネードは没・HSN07）");
assert.equal(r1.info.recipe, null, "サンプル「黒い実と薄荷」と同じ配合でも、特別な扱いはしない");
assert(!("recipes" in state) && !Object.keys(r1).includes("research"));
assert.deepEqual({stats:state.stats,xp:state.statXp},statsBefore,"家ではステータスは育たない");
assert.deepEqual(state.flavorMastery,{double_apple:4,mint:2});
assert.equal(home.homeShishaOffer(), null, "同じ日に二度は聞かない");
saveGame();
const savedHomeState = JSON.parse(store.get(SAVE_KEY));
state = loadGame();
const reloadedHomeState = JSON.parse(JSON.stringify(state));
delete savedHomeState.savedAt; delete reloadedHomeState.savedAt;
assert.deepEqual(reloadedHomeState, savedHomeState, "感想追加後もSAVEの既存資源・フラグをそのまま復元");
assert.equal(Object.hasOwn(savedHomeState, "mix"), false, "使用した葉の感想用データはSAVEに追加しない");
assert.equal(home.homeShishaOffer(), null, "LOAD後も同じ日の消費・成長を繰り返さない");
// 大会公式モデルも熟練度のみ。6gずつなら半分ずつ育つ。
state.day++;state.owned.push(rig.PRO_RIG);
assert(home.applyHomeShisha({double_apple:6,mint:6},rig.homeRig()));
assert.deepEqual(state.flavorMastery,{double_apple:7.75,mint:5.75});
assert.deepEqual({stats:state.stats,xp:state.statXp},statsBefore);

// #1081 D07: 単品もミックスも使った銘柄の味を学ぶ。内部評価・量の講評は出さない。
const dialogueFor = (mix, taste = "great", distant = false) => home.homeShishaDialogue({ mix, taste }, { id: rig.SUMI_RIG }, () => 0, { distant });
const textLines = (d) => d.lines.filter((l) => typeof l.text === "string");
for (const flavor of flavors) {
  const mix = { [flavor.id]: 12 };
  const d = dialogueFor(mix);
  const name = (flavor.short_name || flavor.name).split(" ").pop();
  assert(textLines(d)[1].text.includes(name), flavor.id);
  assert(!/確かめたい/.test(textLines(d)[1].text), `${flavor.id}: 現行の葉には具体的な感想がある`);
  assert.deepEqual(dialogueFor(mix, "meh"), d, "点数で出来栄え感想へ戻さない");
  for (const l of textLines(d)) assert(!/美味しい|普通に吸える|もう一歩|イマイチ|点|[0-9]|多すぎ|少なすぎ|配合/.test(l.text), l.text);
}
// サンプルレシピの連想（impression）は、同じ配合の夜にも言わない。黄金比の一台が入ってきても同じ
assert.deepEqual(home.homeShishaDialogue({ mix: { peach: 8, mint: 4 }, info: { recipe: { name: "名前", impression: "桃のシャーベット" } } }, { id: rig.SUMI_RIG }, () => 0),
  home.homeShishaDialogue({ mix: { peach: 8, mint: 4 } }, { id: rig.SUMI_RIG }, () => 0));
const lemonMint = dialogueFor({ lemon: 9, mint: 3, rose: 0 });
assert.match(textLines(lemonMint)[1].text, /レモン.*酸味/);
assert.match(textLines(lemonMint)[2].text, /ミント.*清涼感/);
assert.equal(textLines(lemonMint).length, 4, "使った葉だけを一言ずつ振り返る");
assert.match(textLines(dialogueFor({ double_apple: 12 }))[1].text, /アニス/);
assert.match(textLines(dialogueFor({ ice_lemon: 12 }))[1].text, /酸味.*冷涼感/);
assert.match(textLines(dialogueFor({ cool_mint: 12 }))[1].text, /強い清涼感/);
assert.match(textLines(dialogueFor({ nightside_blast_mint: 12 }))[1].text, /鋭い清涼感/);
assert.match(textLines(dialogueFor({ strawberry: 12 }))[1].text, /ストロベリー.*繊細/);
assert.match(textLines(dialogueFor({ afsahr_strawberry: 12 }))[1].text, /ストロベリー.*華やかな苺/);
assert.doesNotThrow(() => dialogueFor({ unknown_legacy_leaf: 12 }));
assert.match(textLines(dialogueFor({ unknown_legacy_leaf: 12 }))[1].text, /確かめたい/);
assert.equal(textLines(dialogueFor(single.mix))[1].text, textLines(home.homeShishaDialogue(single, { id: rig.SUMI_RIG }, () => 0))[1].text);
assert.equal(Object.hasOwn(state, "mix"), false, "感想のためのSAVEフィールドは追加しない");

// 場面の台本: 全角48字以内・手動改行なし・心の声は（）で閉じる
const width = (t) => [...t].reduce((n, c) => n + (c.charCodeAt(0) < 128 ? .5 : 1), 0);
for (const taste of ["great", "fine", "meh"]) for (const id of [rig.SUMI_RIG, rig.PRO_RIG]) for (const pick of [0, .5, .99]) for (const distant of [false, true]) {
  const d = home.homeShishaDialogue({ taste, mix: Object.fromEntries(flavors.map(f => [f.id, 1])) }, { id }, () => pick, { distant });
  for (const l of textLines(d)) {
    assert(!l.text.includes("配合"), l.text);
    assert(!/窓を少し|窓は少し|窓を開け.*炭/.test(l.text), "少量の開窓を安全手順として描かない");
    assert(width(l.text) <= 48 && !l.text.includes("\n"), l.text);
    if (l.speaker === "hajime") assert(l.text.startsWith("（") && l.text.endsWith("）"), l.text);
  }
}

// #952: 第2章の味覚不調中は「舌では受け取れない」主観を保つ。評価・成長・消費は同じ。
{
  const lines = taste => ({ normal: textLines(home.homeShishaDialogue({ taste }, { id: rig.SUMI_RIG }, () => 0))[1].text,
    distant: textLines(home.homeShishaDialogue({ taste }, { id: rig.SUMI_RIG }, () => 0, { distant: true }))[1].text });
  for (const taste of ["great", "fine", "meh"]) {
    const { normal, distant } = lines(taste);
    assert.notEqual(normal, distant);
    assert(!/美味しい/.test(distant), "Distant taste does not claim the flavour was received");
  }
  assert.match(lines("great").distant, /遠い/);
  const distant = dialogueFor({ lemon: 9, mint: 3 }, "great", true);
  assert.equal(textLines(distant).length, 3);
  assert(!textLines(distant).some(l => /酸味|冴え|覚えておこう/.test(l.text)), "味覚不調中に味の特徴を受け取ったと断定しない");
  // 演出: 炭を置く→吹かす→パチパチの順の効果音と、会話中だけの曲
  const normal = dialogueFor({ lemon: 9, mint: 3 });
  assert.deepEqual(normal.lines.filter((l) => l.type === "sfx").map((l) => l.id), ["coalPlace", "bubbling", "crackle"], "効果音は炭→泡→パチパチの順");
  assert.equal(normal.metadata.bgm, "kansetsu_shomei_to_black_coffee");
  assert.equal(distant.metadata.bgm, "bgm_taste_distant", "味覚不調中は ch2 の曲");
  const s = newGame();
  assert.equal(home.tasteDistant(s), false, "Chapter 1 never");
  s.chapter = 2; assert.equal(home.tasteDistant(s), false, "Before the DAY5 slump");
  s.flags._ch2_taste_distant = true; assert.equal(home.tasteDistant(s), true, "During the chapter 2 slump");
  // 第3章: 東京へ発つ前の3日と東京の前半は不調のまま。東京で ch3_taste_return を読んだら戻る（保存は変えない）。
  s.chapter = 3; s.flags._ch3_prep = { startDay: s.day, days: 3, step: 0, departed: false };
  s.flags._ch3_intro = { startDay: s.day + 3, stage: 0, titleSeen: false, routeVersion: 3 };
  assert.equal(home.tasteDistant(s), true, "Departure prep days: taste is still distant");
  s.flags._ch3_prep.departed = true; s.flags._ch3_intro.stage = 13;
  assert.equal(home.tasteDistant(s), true, "Tokyo before ch3_taste_return");
  s.flags._ch3_intro.stage = 14; assert.equal(home.tasteDistant(s), false, "ch3_taste_return has been read");
  assert.equal(s.flags._ch3_intro.stage, 14, "Reading the taste state does not move the chapter");
  const legacy = { chapter: 3, flags: { _ch2_taste_distant: true, _ch3_intro: { startDay: 1, stage: 8, titleSeen: true } } };
  assert.equal(home.tasteDistant(legacy), true, "Legacy Tokyo route: before its ch3_taste_return");
  legacy.flags._ch3_intro.stage = 9; assert.equal(home.tasteDistant(legacy), false, "Legacy Tokyo route: after its ch3_taste_return");
  assert.equal(home.tasteDistant({ chapter: 3, flags: { _ch3_prep: { departed: false } } }), false, "No slump record, no distant taste");
  s.chapter = 4; s.flags._ch3_intro.stage = 0; assert.equal(home.tasteDistant(s), false, "Chapter 4 and later: taste has returned");
}
// P18: 本物の選択フローと消費APIで、確認前・取消・資源変更・LOADの境界を検査する。
{
  const core = await import("../js/core/state.js"), stats = await import("../js/core/stats.js");
  const shop = await import("../js/daily/shop.js");
  const coal = await import("../js/core/coal-stock.js");
  const { conditionForRatio } = await import("../js/core/condition.js");
  const { goldenLabel } = await import("../js/craft/steps.js");
  const { notifyPracticeLemon } = await import("../js/core/mastery-notice.js");
  const { growthLesson, shishaStamina } = await import("../js/core/growth-effects.js");
  const source = src("../js/daily/home-shisha.js").slice(src("../js/daily/home-shisha.js").indexOf("function homeOptions("))
    .replace(/^export /gm, "");
  let pending = [], saves = 0, rainyNight = false;
  const flow = vm.runInNewContext(`${source}\n({ runHomeShisha });`, {
    growthLesson, shishaStamina,
    get state() { return core.state; }, DB, HOME_GRAMS: home.HOME_GRAMS, HOME_STAMINA: home.HOME_STAMINA,
    // 雨の夜（RNY02）: 天気は外から決める。作りパートの上乗せの判定と倍率は本物を使う
    isRainy: () => rainyNight, homeRainBonus: home.homeRainBonus, HOME_RAIN_MASTERY: home.HOME_RAIN_MASTERY,
    dayKey: s => `${s.chapter || 1}:${s.day}`, vnTest: { turbo: false },
    homeTrials: (await import("../js/core/growth-memory.js")).homeTrials, ownedFlavorIds: shop.ownedFlavorIds,
    // 自分の一杯に名前をつける（RCP01）。レシピ帳から作る夜は聞かないので、小窓が出たら落とす
    ownRecipes: (await import("../js/core/own-recipes.js")).ownRecipes, sameMix: (await import("../js/core/own-recipes.js")).sameMix,
    // 途中の思いつき（RCE06）は mix_ideas.mjs で確かめる
    homeMixIdea: async () => null, settleHomeMixIdea: () => assert.fail("no idea on these nights"),
    asksOwnName: home.asksOwnName, keepOwnRecipe: () => assert.fail("a night from the recipe book asks for no name"),
    recipeMix: home.recipeMix, homeShishaOffer: home.homeShishaOffer, applyHomeShisha: home.applyHomeShisha,
    knownSamples: (await import("../js/core/recipe-book.js")).knownSamples, homeMasteryBudget: home.homeMasteryBudget,
    // 炭は消耗品（COAL01）: 家シーシャは3個。足りない夜の知らせと、確認に出す残りの個数は本物の在庫を読む
    homeShishaCoalShort: home.homeShishaCoalShort, HOME_SHISHA_COALS: coal.HOME_SHISHA_COALS,
    homeCharcoal: coal.homeCharcoal, coalStock: coal.coalStock,
    homeRigImage: (await import("../js/core/scene-art.js")).homeRigImage,
    homeShishaDialogue: home.homeShishaDialogue, tasteDistant: home.tasteDistant,
    flavorStock: shop.flavorStock, staminaAfter: stats.staminaAfter, maxStamina: stats.maxStamina, conditionForRatio,
    el: (tag, attrs = {}, children = []) => ({ tag, ...(Array.isArray(attrs) ? { children: attrs } : { ...attrs, children }) }),
    modal: opts => new Promise(resolve => pending.push({ ...opts, body: typeof opts.body === "function" ? opts.body() : opts.body, resolve })),
    save: () => { saves++; saveGame(); }, toast() {}, notifyMastery() {}, notifyPracticeLemon, goldenLabel, play: async () => ({}),
  });
  const text = node => typeof node === "string" ? node : [node?.text || "", ...(node?.children || []).map(text)].join(" ");
  const advance = async (test, value) => {
    const prompt = pending.shift();
    assert(prompt?.options.some(option => option.test === test), `Expected ${test}`);
    prompt.resolve(value); await new Promise(setImmediate);
  };
  const start = (chapter = 1, lemon = 0) => {
    pending = []; saves = 0;
    state = newGame(); Object.assign(state, { chapter, phase: "daily", day: 9, slot: 2, stamina: 63 });
    state.stats.guts = 0; state.owned.push(rig.SUMI_RIG);
    state.flavorStock = lemon ? { lemon, lime: 3 } : { double_apple: 20, mint: 10, cool_mint: 30 };
    return flow.runHomeShisha();
  };
  const confirm = async () => {
    await advance("home-shisha-recipe", "recipe");
    await advance("home-recipe-sumi_basic", "sumi_basic");
    assert.match(text(pending[0].body), /12g.*ダブルアップル：8g使用 → 残り12g.*AH クールミント：4g使用 → 残り26g/);
    assert.match(text(pending[0].body), /体調：好調 → 通常/);
    assert.match(text(pending[0].body), /炭は3個（残り54個 → 51個）/, "炭の個数も確認に出す");
    assert.doesNotMatch(text(pending[0].body), /体力\s*\d|63|39/);
  };
  const enough = start(), expectedAfter = stats.staminaAfter(home.HOME_STAMINA);
  const original = JSON.stringify(state);
  await confirm(); assert.equal(JSON.stringify(state), original, "確認するまで何も消費しない"); assert.equal(saves, 0);
  await advance("home-recipe-confirm-ok", true); assert.equal(await enough, true);
  assert.deepEqual(state.flavorStock, { double_apple: 12, mint: 10, cool_mint: 26 }, "確認した実銘柄だけを消費する");
  assert.equal(state.stamina, expectedAfter); assert.equal(state.flags._home_shisha_day, "1:9");
  assert.deepEqual(state.flavorMastery, { double_apple: 4, mint: 2 }, "熟練度は従来どおり系統へ付与する");
  const saved = JSON.stringify(loadGame()); assert.equal(await flow.runHomeShisha(), false); assert.equal(JSON.stringify(core.state), saved);

  const growth = await import("../js/core/growth.js");
  growth.setGrowthPreview(true);
  const learned = start();
  growth.ensureGrowth().nodes = ["M-B5"];
  state.stamina = 72;
  await advance("home-shisha-recipe", "recipe"); await advance("home-recipe-sumi_basic", "sumi_basic");
  assert.match(text(pending[0].body), /肩の力を抜いて.*体調：好調 → 好調/);
  await advance("home-recipe-confirm-ok", true); assert.equal(await learned, true);
  assert.equal(state.stamina, 52, "基本消費24から20へ");
  assert.deepEqual(state.flavorStock, { double_apple: 12, mint: 10, cool_mint: 26 });

  const cancelled = start(), beforeCancel = JSON.stringify(state);
  await confirm(); await advance("home-recipe-confirm-back", false); await advance("home-shisha-skip", null);
  assert.equal(await cancelled, false); assert.equal(JSON.stringify(state), beforeCancel); assert.equal(saves, 0);

  // #5751: 私物のレモンを本当に使い切った時だけ。取消・残量あり・別章・同じ夜の再開では出さない。
  const notices = [];
  const off = (await import("../js/core/bus.js")).on("notice", ({ text }) => notices.push(text));
  for (const [chapter, grams, confirmMix] of [[1, 9, false], [1, 10, true], [2, 9, true], [1, 9, true]]) {
    const night = start(chapter, grams);
    await advance("home-shisha-recipe", "recipe");
    await advance("home-recipe-lime_second_puff", "lime_second_puff");
    assert.equal(notices.length, 0);
    if (confirmMix) await advance("home-recipe-confirm-ok", true);
    else { await advance("home-recipe-confirm-back", false); await advance("home-shisha-skip", null); }
    assert.equal(await night, confirmMix);
  }
  loadGame();
  assert.equal(await flow.runHomeShisha(), false);
  assert.equal(notices.length, 1);
  assert.match(notices[0], /練習用のレモン.*大会.*支給/);
  off();

  const strong = start(); state.stats.guts = 100; state.stamina = 100;
  await advance("home-shisha-recipe", "recipe"); await advance("home-recipe-sumi_basic", "sumi_basic");
  assert.equal(conditionForRatio((100 + home.HOME_STAMINA) / stats.maxStamina()).label, "通常");
  assert.match(text(pending[0].body), /体調：好調 → 好調/, "固定24ではなく根性補正後の体調を表示する");
  await advance("home-recipe-confirm-back", false); await advance("home-shisha-skip", null); assert.equal(await strong, false);

  for (const change of [s => { s.flavorStock.double_apple = 3; }, s => { s.flavorStock.cool_mint += 1; }, s => { s.stamina -= 1; }]) {
    const changed = start(); await confirm(); change(state); const before = JSON.stringify(state);
    await advance("home-recipe-confirm-ok", true); await advance("home-shisha-skip", null);
    assert.equal(await changed, false); assert.equal(JSON.stringify(state), before); assert.equal(saves, 0);
  }
  const insufficient = start(); await advance("home-shisha-recipe", "recipe");
  state.flavorStock.double_apple = 3; const beforeInsufficient = JSON.stringify(state);
  await advance("home-recipe-sumi_basic", "sumi_basic");
  assert(!pending[0].options.some(o => o.test === "home-shisha-recipe"), "不足したレシピを再提示しない");
  await advance("home-shisha-skip", null); assert.equal(await insufficient, false);
  assert.equal(JSON.stringify(state), beforeInsufficient); assert.equal(saves, 0);

  for (const at of ["list", "confirm"]) {
    const loaded = start(); saveGame();
    await advance("home-shisha-recipe", "recipe");
    if (at === "confirm") await advance("home-recipe-sumi_basic", "sumi_basic");
    state = loadGame(); const before = JSON.stringify(state);
    await advance(at === "list" ? "home-recipe-sumi_basic" : "home-recipe-confirm-ok", at === "list" ? "sumi_basic" : true);
    assert.equal(await loaded, false); assert.equal(JSON.stringify(state), before); assert.equal(saves, 0);
  }
  for (const field of ["day", "slot"]) {
    const interrupted = start(); await confirm(); state[field]++; const before = JSON.stringify(state);
    await advance("home-recipe-confirm-ok", true); assert.equal(await interrupted, false);
    assert.equal(JSON.stringify(state), before); assert.equal(saves, 0);
  }
  // 雨の夜（RNY02）: 作り方を選ぶ小窓に、湿気で熱が入りにくいこと・作りパートで適温に仕上げると熟練度が多めに育つことを添える。晴れの夜は出さない
  const rainText = /雨の夜は湿気で熱が入りにくい。適温に仕上げると、熟練度が多めに育つ。/;
  for (const rainy of [false, true]) {
    rainyNight = rainy;
    const night = start();
    assert.equal(rainText.test(text(pending[0].body)), rainy, `雨の注記は雨の夜だけ（${rainy}）`);
    await advance("home-shisha-skip", null); assert.equal(await night, false);
  }
  rainyNight = false;
}
// 雨の夜の一台（RNY02・RNY03）: 作りパートまで作り、吸い出しを適温で出せた雨の夜だけ、熟練度が1.5倍育つ。会話に「雨の夜はうまい気がする」を一言
{
  const done = { pullDone: true, failed: false, pull: { inZone: true } };
  assert.equal(home.HOME_RAIN_MASTERY, 1.5);
  assert.equal(home.homeRainBonus(true, done), true, "雨の夜に適温で出せた");
  assert.equal(home.homeRainBonus(false, done), false, "晴れの夜は上乗せなし");
  assert.equal(home.homeRainBonus(true, { ...done, pull: { inZone: false } }), false, "適温を外したら上乗せなし");
  assert.equal(home.homeRainBonus(true, { ...done, failed: "burnt" }), false, "失敗した一台は上乗せなし");
  assert.equal(home.homeRainBonus(true, null), false, "配合だけ（作りパートなし）は上乗せなし");
  const rainLine = "（雨の夜は、なんだかうまい気がする。……気のせいかな）";
  const said = (opts) => home.homeShishaDialogue({ mix: { mint: 12 } }, rig.homeRig(newGame()) || { id: "home_rig_set" }, () => 0, opts).lines.map((l) => l.text);
  assert(said({ rainy: true }).includes(rainLine), "雨の夜は一言足す");
  assert(!said({ rainy: false }).includes(rainLine), "晴れの夜は言わない");
  assert(!said({ rainy: true, distant: true }).includes(rainLine), "味が遠い間は言わない");
  assert([...rainLine].length <= 48, "48字以内");
}
// つむぎの人のマスは灯した時に身につく（SBD163）・その夜に使った花の葉だけ（2026-12-18 TSG02でラベンダーから花の葉全体へ）。無料の一服をEXPへ換算しない。
{
  const growth=await import("../js/core/growth.js"),stats=await import("../js/core/stats.js");
  growth.setGrowthPreview(true);state=newGame();Object.assign(state,{day:4,slot:2,stamina:80});
  state.owned.push(rig.SUMI_RIG);state.flavors.push("lavender");state.flavorStock={lavender:24};
  growth.ensureGrowth().nodes=["M-S3"];growth.ensureGrowth();assert(state.growth.learned.includes("M-S3"));
  const raw={...state.stats};assert(home.applyHomeShisha({lavender:12},rig.homeRig()));
  assert.equal(state.flags._home_lavender_sleep,"1:4");assert.equal(state.slot,2);assert.equal(state.day,4);
  assert.deepEqual(state.stats,raw);assert.equal(state.growth.xp,0);
  saveGame();state=loadGame();state.stamina=20;stats.addStamina(20,{sleep:true});assert.equal(state.stamina,44);
  state.stamina=20;stats.addStamina(20);assert.equal(state.stamina,40);
  state.day++;state.stamina=20;stats.addStamina(20,{sleep:true});assert.equal(state.stamina,40,"翌晩へ効き目を持ち越さない");
  growth.setGrowthPreview(false);
}
// 花の葉ならラベンダー以外（ローズ）でも効き、花でない葉（ミント）だけの夜は効かない（TSG02）。
{
  const growth=await import("../js/core/growth.js");
  for(const [id,expect] of [["rose","1:5"],["mint",undefined]]){
    growth.setGrowthPreview(true);state=newGame();Object.assign(state,{day:5,slot:2,stamina:80});
    state.owned.push(rig.SUMI_RIG);state.flavors.push(id);state.flavorStock={[id]:24};
    growth.ensureGrowth().nodes=["M-S3"];growth.ensureGrowth();
    assert(home.applyHomeShisha({[id]:12},rig.homeRig()),`${id}の一服を出せる`);
    assert.equal(state.flags._home_lavender_sleep,expect,`${id}: 花の葉だけが翌朝の回復を増やす`);
    growth.setGrowthPreview(false);
  }
}
console.log("[home shisha] PASS: rigs, offer rules, recipe confirmation, stock/stamina/LOAD boundaries, 12g/24 stamina/no slot, mastery only, safety lines, rainy night");
