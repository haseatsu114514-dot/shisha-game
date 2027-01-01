// 寝る時のオートセーブ（#4716 OPF01・2026-12-04 オーナー「オートセーブは基本的に寝た時ぐらいに寄せたい」
// 「マップのメニューUIからセーブ/ロード……セーブボタンを作る＋寝てもセーブ」）。core/state.js の useBedtimeSaves。
// 確かめること: 日常の同じ日の途中の save() は端末へ書かない（true を返す）／大会など日常でない場面は毎回書く／寝て日付が変わる・章や場面が変わると書いて知らせる／
// 地図のセーブ（saveNow）・くじやスロットの先行保存（force）・タイトルへ戻る時は、その場で書く／読み込んだ日の途中も書かない／
// 行動の一時保留は今までどおり書かない／アワードなどの記録のための処理は書かない時も止めない。
import assert from "node:assert/strict";
import * as core from "../js/core/state.js";
import { on } from "../js/core/bus.js";
import { buildCarryPackage } from "../js/core/carry.js";
import { KUJI_TICKET_MAX } from "../js/core/rules.js";
import {
  checkGiftCode, checkVersusGift, hasVersusGift, receivedGiftCount, redeemGiftCode, redeemVersusGift,
} from "../js/core/gift-code.js";
import { VS_RIG_SKINS } from "../js/core/versus-gift.js";
import { PROGRESS_KEY, FINAL, RIVALS, TRUE_FINAL } from "../js/versus/rules.js";
import {
  VS_RIG, VS_HOSE, VS_TONGS, VS_BLACK_SKINS, VS_ALL_SKINS,
  RIG_SKINS, TOOL_SKINS, claimSkin, ownsSkin, equipSkin, equippedSkin, paletteSkinsFor,
} from "../js/core/tool-skins.js";

const files = new Map();
globalThis.localStorage = {
  getItem: (key) => files.get(key) ?? null,
  setItem(key, value) { files.set(key, String(value)); },
  removeItem(key) { files.delete(key); },
};
const notices = [];
on("autosave-saved", () => notices.push("auto"));
on("manual-saved", () => notices.push("manual"));
const disk = () => JSON.parse(files.get(core.SAVE_KEY));

core.useBedtimeSaves(true);
assert.equal(core.bedtimeSavesOn(), true);
core.newGame();
Object.assign(core.state, { phase: "daily", day: 3, slot: 0, money: 1000 });
assert.equal(core.save(), true);
assert.deepEqual([disk().day, disk().money], [3, 1000], "a new game is written at its first save");
assert.deepEqual(notices, [], "the first write of a new game is quiet");

// 同じ日の途中（会話・店・地図の移動）は書かない
core.state.money = 800; core.state.slot = 1;
assert.equal(core.save(), true, "a deferred save still reports success to the game");
assert.deepEqual([disk().money, disk().slot], [1000, 0], "a save within the same day is not written");
assert.deepEqual(notices, [], "nothing is announced during the day");

// 地図のセーブ: その場で書いて「セーブしました」
assert.deepEqual(core.saveNow(), { saved: true, conflict: false });
assert.deepEqual([disk().money, disk().slot], [800, 1], "the map's save button writes right away");
assert.deepEqual(notices, ["manual"]);

// くじ・スロットの結果を演出の前に（force）。知らせは出さない
core.state.money = 500;
assert.equal(core.save({ force: true }), true);
assert.equal(disk().money, 500, "kuji/slot results are written before their animation");
assert.deepEqual(notices, ["manual"], "a forced save within the day is not announced as an autosave");

// タイトルへ戻る（scenes/saves.js の returnToTitle）も、その場で書く
core.state.money = 450;
assert.equal(core.autoSaveResult({ force: true }).saved, true);
assert.equal(disk().money, 450);

// 寝て日付が変わる: 書いて「オートセーブしました」
core.state.money = 300;
core.state.day = 4; core.state.slot = 0;
assert.equal(core.save(), true);
assert.deepEqual([disk().day, disk().money], [4, 300], "sleeping into the next day writes the autosave");
assert.deepEqual(notices, ["manual", "auto"]);
core.state.money = 200;
core.save();
assert.equal(disk().money, 300, "the rest of the new day is not written");

// 大会に入る（場面が変わる）も区切り
core.state.phase = "tournament";
core.save();
assert.deepEqual([disk().phase, disk().money], ["tournament", 200], "entering the tournament is a checkpoint");
assert.deepEqual(notices, ["manual", "auto", "auto"]);
// 日常でない場面（大会の勝敗・冒頭・後日談）は、同じ日の途中も今までどおり書く。知らせは出さない
core.state.tournament = { victory: { step: 0, revealed: false } };
core.save();
assert.deepEqual(disk().tournament, { victory: { step: 0, revealed: false } }, "a tournament result is written right away");
assert.deepEqual(notices, ["manual", "auto", "auto"], "saves inside the tournament are quiet");
// 章が変わるのも区切り
core.state.chapter = 2; core.state.phase = "daily"; core.state.day = 15;
core.save();
assert.deepEqual([disk().chapter, disk().day], [2, 15], "a new chapter is a checkpoint");

// 読み込んだ日の途中も書かない（ロードはその日の保存から再開する）
core.state.money = 99;
assert.equal(core.load().money, 200, "load returns to the last written save");
core.state.money = 77;
core.save();
assert.equal(disk().money, 200, "after a load, the same day is still not written");
const quiet = notices.length;
core.state.day = 16;
core.save();
assert.equal(disk().day, 16);
assert.equal(notices.length, quiet + 1, "the next night after a load is announced");

// 行動の一時保留は、地図のセーブでも書かない
const release = core.holdActionSave(core.state);
core.state.money = 5;
assert.equal(core.saveNow().saved, false);
assert.notEqual(disk().money, 5);
release();

// 新しい版への更新・読み込み失敗の読み直し（main.js の resumeAfterUpdate）: 書かずにおいたその日の最後の save() の時点を書く。
// save() を呼んでいない途中の変化（場面の途中）は入れない
core.state.money = 40;
core.save();
const beforeFlush = disk().money;
assert.notEqual(beforeFlush, 40, "the day is still deferred");
core.state.money = 41; // save() の後の、まだ区切りでない変化
const flushNotices = notices.length;
assert.equal(core.flushPendingSave(), true);
assert.equal(disk().money, 40, "a system reload keeps the day's last save point");
assert.equal(notices.length, flushNotices, "flushing before a reload is quiet");
assert.equal(core.flushPendingSave(), true, "nothing left to flush");
assert.equal(disk().money, 40);
// 書いた後は、同じ日の続きはまた書かない
core.state.money = 39;
core.save();
assert.equal(disk().money, 40);
// 別のタブが AUTO を変えていたら上書きしない
files.set(core.SAVE_KEY, JSON.stringify({ ...disk(), money: 1 }));
assert.equal(core.flushPendingSave(), false, "another tab's save is not overwritten");
assert.equal(disk().money, 1);
core.load();
// 読み込むと書かずにおいた分は捨てる（ロードは前のセーブへ戻る）
assert.equal(core.flushPendingSave(), true);
assert.equal(disk().money, 1, "a load drops the deferred progress");

// あいことばは受け取り成功時だけ即時保存。誤入力・競合・保存失敗は再入力できる。
// 旧画面で控えた合言葉を固定して、配布終了後も両方の表記を確かめる。
const VS_PHRASE = "いっぷく";

{
  const code = VS_PHRASE;
  const before = JSON.stringify(core.state);
  const original = new Map(files);
  assert.equal(checkGiftCode("ｲｯﾌﾟｸ").ok, true);
  assert.equal(checkGiftCode(" ｼｮｳﾘ　の イップク ").ok, true, "合言葉を伝えても受け取るまでは所持品もセーブも変わらない");
  assert.equal(redeemGiftCode("けむりのむこう").reason, "invalid", "旧あいことばは無効");
  assert.equal(redeemGiftCode(code.slice(0, -1)).reason, "invalid");
  assert.equal(JSON.stringify(core.state), before);
  assert.deepEqual(files, original);

  const newer = JSON.stringify({ ...disk(), money: 250 });
  files.set(core.SAVE_KEY, newer);
  assert.equal(redeemGiftCode(code).reason, "conflict");
  assert.equal(files.get(core.SAVE_KEY), newer);
  assert.equal(core.state.flags._kuji_tool_skins, undefined);
  assert.deepEqual(core.state.ramuneStock, {});
  core.load();

  // すでに持っている色・装備・アイテムは、失敗・再入力のどちらでも失わない。
  claimSkin(core.state, "mint");
  equipSkin(core.state, "hose", "mint");
  core.state.ramuneStock = { sugoi_ramune: 2, totemo_sugoi_ramune: 1 };
  const write = localStorage.setItem;
  localStorage.setItem = (key, value) => {
    if (key === core.SAVE_KEY) throw new Error("storage full");
    write(key, value);
  };
  try {
    assert.equal(redeemGiftCode(code).reason, "save");
    for (const skin of VS_ALL_SKINS) assert.equal(ownsSkin(core.state, skin.id), false);
    assert.deepEqual(core.state.ramuneStock, { sugoi_ramune: 2, totemo_sugoi_ramune: 1 });
    assert.equal(equippedSkin(core.state, "hose").id, "mint");
    assert.equal(files.get(core.SAVE_KEY), newer);
  } finally { localStorage.setItem = write; }

  assert.deepEqual(redeemGiftCode(" ｼｮｳﾘ　の イップク "), {
    ok: true, skins: [VS_RIG, VS_BLACK_SKINS[0]],
    ramune: { id: "sugoi_ramune", count: 2 },
  });
  assert(hasVersusGift(disk()), "受け取りは日中でも即時保存");
  assert.deepEqual(VS_BLACK_SKINS.map(skin => skin.id), ["raimei_black", "shiden_black", "issen_black"]);
  for (const skin of VS_ALL_SKINS) assert.equal(ownsSkin(disk(), skin.id), skin.tool === "rig");
  assert.deepEqual(disk().ramuneStock, { sugoi_ramune: 4, totemo_sugoi_ramune: 1 });
  assert.equal(equippedSkin(disk(), "rig"), null);
  assert.equal(equippedSkin(disk(), "hose").id, "mint");
  assert.equal(equippedSkin(disk(), "tongs"), null);
  core.load();
  const received = files.get(core.SAVE_KEY);
  assert.equal(redeemGiftCode(code).reason, "owned");
  assert.equal(files.get(core.SAVE_KEY), received);
  assert.deepEqual(core.state.ramuneStock, disk().ramuneStock);
  assert.deepEqual(paletteSkinsFor("rig"), [...Object.values(RIG_SKINS), VS_RIG, VS_BLACK_SKINS[0]],
    "既存の台スキンに宵月の白・黒だけを追加する");
  assert.equal(equipSkin(core.state, "rig", "mint"), false);
  for (const skin of VS_RIG_SKINS) {
    assert.equal(TOOL_SKINS[skin.id], undefined, "くじの色に含めない");
    for (const tool of ["rig", "hose", "tongs"]) {
      assert.equal(equipSkin(core.state, tool, skin.id), tool === skin.tool);
    }
    assert.equal(equippedSkin(core.state, skin.tool), skin);
  }
  const carry = buildCarryPackage(core.state);
  assert(hasVersusGift(carry));
  for (const skin of VS_ALL_SKINS) assert.equal(ownsSkin(carry, skin.id), skin.tool === "rig");
  assert.equal(equippedSkin(carry, "rig"), VS_BLACK_SKINS[0]);
  assert.equal(equipSkin(core.state, "rig", null), true);
  assert.equal(equippedSkin(core.state, "rig"), null);
  assert.deepEqual(carry.ramuneStock, disk().ramuneStock);
  assert.equal(redeemGiftCode(code).reason, "owned", "標準に戻しても受け取り済み");
}

// 毎回書く設定（node の検査・自動操作のブラウザの検査）では今までどおり
core.useBedtimeSaves(false);
core.state.money = 1234;
core.save();
assert.equal(disk().money, 1234, "with bedtime saves off, every save writes");

// 旧3点セットを受け取ったセーブでは、着けていた白を維持し、黒も使える。再保存やラムネの追加はしない。
{
  core.newGame();
  for (const id of ["raimei", "shiden", "issen"]) {
    const skin = claimSkin(core.state, id);
    equipSkin(core.state, skin.tool, id);
  }
  core.save();
  core.load();
  const before = files.get(core.SAVE_KEY);
  assert(hasVersusGift(core.state));
  assert.equal(redeemGiftCode(VS_PHRASE).reason, "owned");
  assert.deepEqual(core.state.ramuneStock, {});
  assert.equal(files.get(core.SAVE_KEY), before);
  const carry = buildCarryPackage(core.state);
  for (const skin of [VS_RIG, VS_HOSE, VS_TONGS]) assert.equal(equippedSkin(carry, skin.tool), skin);
  for (const skin of VS_BLACK_SKINS) assert(equipSkin(core.state, skin.tool, skin.id));
  core.save();
  core.load();
  for (const skin of VS_BLACK_SKINS) assert.equal(equippedSkin(core.state, skin.tool), skin);
  assert.equal(redeemGiftCode("つき").ok, true, "旧セットの受取済みでも別の包みを受け取れる");
  assert.deepEqual(disk().ramuneStock, { sugoi_ramune: 1 });
}

// 試作版でホースだけを受け取ったセーブは不足分を一度だけ受け取れる。
{
  core.newGame();
  claimSkin(core.state, "shiden");
  equipSkin(core.state, "hose", "shiden");
  core.save();
  core.load();
  assert.equal(hasVersusGift(core.state), false);
  for (const skin of VS_BLACK_SKINS) assert.equal(ownsSkin(core.state, skin.id), false);
  assert.equal(redeemGiftCode(VS_PHRASE).ok, true);
  for (const skin of VS_ALL_SKINS) {
    assert.equal(ownsSkin(disk(), skin.id), skin.tool === "rig" || skin === VS_HOSE);
  }
  assert.equal(equippedSkin(disk(), "hose"), VS_HOSE);
  assert.deepEqual(disk().ramuneStock, { sugoi_ramune: 2 });
  core.state.ramuneStock.sugoi_ramune--;
  assert.equal(redeemGiftCode(VS_PHRASE).reason, "owned");
  assert.deepEqual(core.state.ramuneStock, { sugoi_ramune: 1 });
  delete core.state.ramuneStock.sugoi_ramune;
  core.save();
  core.load();
  assert.equal(redeemGiftCode(VS_PHRASE).reason, "owned", "使いきった後も再配布しない");
  assert.deepEqual(core.state.ramuneStock, {});
}

// 侠煙堂の裏。合言葉ごとの受け取りは独立し、消費・読み直し・周回でも復活しない。
{
  core.newGame();
  core.useBedtimeSaves(true);
  Object.assign(core.state, { phase: "daily", day: 3, kujiTickets: KUJI_TICKET_MAX });
  core.save();
  const before = files.get(core.SAVE_KEY);
  assert.equal(checkGiftCode("つき").ok, true);
  assert.equal(redeemGiftCode("ゆげ").reason, "full");
  assert.equal(core.state.flags._gift_claims, undefined);
  assert.equal(files.get(core.SAVE_KEY), before);

  assert.equal(redeemGiftCode(" ﾋ　バナ ").ok, true);
  assert.deepEqual(disk().ramuneStock, { totemo_sugoi_ramune: 1 });
  const claims = disk().flags._gift_claims;
  assert.ok(claims);
  const newer = JSON.stringify({ ...disk(), kujiTickets: 0 });
  files.set(core.SAVE_KEY, newer);
  assert.equal(redeemGiftCode("つき").reason, "conflict");
  assert.deepEqual(core.state.flags._gift_claims, claims);
  assert.deepEqual(core.state.ramuneStock, disk().ramuneStock);
  assert.equal(files.get(core.SAVE_KEY), newer);
  core.load();
  const resume = core.holdActionSave(core.state);
  try {
    assert.equal(redeemGiftCode("ゆげ").reason, "save");
    assert.equal(core.state.kujiTickets, 0);
    assert.deepEqual(core.state.flags._gift_claims, claims);
  } finally { resume(); }

  assert.equal(redeemGiftCode("ゆげ").ok, true);
  assert.equal(disk().kujiTickets, 1);
  assert.equal(redeemGiftCode("つき").ok, true);
  assert.deepEqual(disk().ramuneStock, { totemo_sugoi_ramune: 1, sugoi_ramune: 1 });
  assert.equal(redeemGiftCode(VS_PHRASE).ok, true);
  assert.equal(redeemGiftCode("しょうりのいっぷく").reason, "owned", "旧表記でも同じ特典を二度渡さない");
  assert.deepEqual(disk().ramuneStock, { totemo_sugoi_ramune: 1, sugoi_ramune: 3 });
  assert.doesNotMatch(files.get(core.SAVE_KEY), /つき|ゆげ|ひばな|ﾋ　バナ/, "入力した言葉は保存しない");
  core.state.kujiTickets = 0;
  core.state.ramuneStock = {};
  core.save({ force: true });
  core.load();
  const carry = buildCarryPackage(core.state);
  assert.deepEqual(carry.flags._gift_claims, core.state.flags._gift_claims);
  Object.assign(core.newGame(), carry);
  for (const code of ["つき", "ユゲ", "ひばな", VS_PHRASE]) assert.equal(redeemGiftCode(code).reason, "owned");
  assert.equal(core.state.kujiTickets, 0);
  assert.deepEqual(core.state.ramuneStock, {});
}
// 本編2章以降はこのブラウザのVSクリア記録で、旧合言葉と同じ包みを一度だけ受け取る。
{
  const defeated = [...RIVALS.map(rival => rival.id), FINAL.id];
  const legacy = JSON.stringify({ defeated, clears: 1 });
  const cleared = JSON.stringify({ defeated: [...defeated, TRUE_FINAL.id], clears: 1, coins: 8 });
  files.set(PROGRESS_KEY, legacy);
  core.newGame();
  assert.equal(redeemVersusGift().reason, "unavailable", "1章では未解放");
  core.useBedtimeSaves(true);
  Object.assign(core.state, { chapter: 2, day: 15, phase: "daily" });
  claimSkin(core.state, VS_HOSE.id);
  equipSkin(core.state, "hose", VS_HOSE.id);
  core.save({ force: true });
  const before = files.get(core.SAVE_KEY);
  assert.equal(checkVersusGift().ok, true, "旧クリアでも確認できる");
  assert.equal(files.get(core.SAVE_KEY), before, "確認だけでは付与しない");
  assert.equal(files.get(PROGRESS_KEY), legacy, "旧記録を保存し直さない");
  for (const raw of [null, "{", JSON.stringify({ defeated, clears: 0 })]) {
    if (raw === null) files.delete(PROGRESS_KEY);
    else files.set(PROGRESS_KEY, raw);
    assert.equal(redeemVersusGift().reason, "unavailable", "受取時にもクリアを確認");
    assert.equal(files.get(core.SAVE_KEY), before);
  }
  files.set(PROGRESS_KEY, cleared);
  const read = localStorage.getItem;
  localStorage.getItem = key => {
    if (key === PROGRESS_KEY) throw new Error("storage unavailable");
    return read(key);
  };
  try {
    assert.equal(redeemVersusGift().reason, "unavailable");
    assert.equal(files.get(core.SAVE_KEY), before);
  } finally { localStorage.getItem = read; }

  core.state.ramuneStock.sugoi_ramune = Number.MAX_SAFE_INTEGER;
  assert.equal(redeemVersusGift().reason, "full");
  assert.equal(hasVersusGift(core.state), false);
  delete core.state.ramuneStock.sugoi_ramune;
  const newer = JSON.stringify({ ...disk(), money: 301 });
  files.set(core.SAVE_KEY, newer);
  assert.equal(redeemVersusGift().reason, "conflict");
  assert.equal(files.get(core.SAVE_KEY), newer);
  assert.equal(hasVersusGift(core.state), false);
  assert.deepEqual(core.state.ramuneStock, {});
  core.load();
  const write = localStorage.setItem;
  localStorage.setItem = (key, value) => {
    if (key === core.SAVE_KEY) throw new Error("storage full");
    write(key, value);
  };
  try {
    assert.equal(redeemVersusGift().reason, "save");
    assert.equal(hasVersusGift(core.state), false);
    assert.deepEqual(core.state.ramuneStock, {});
    assert.equal(files.get(core.SAVE_KEY), newer);
  } finally { localStorage.setItem = write; }

  assert.equal(redeemVersusGift().ok, true);
  assert.equal(files.get(PROGRESS_KEY), cleared, "VSの記録は読み取り専用");
  assert.equal(hasVersusGift(disk()), true);
  assert.equal(receivedGiftCount(disk()), 1);
  assert.equal(equippedSkin(disk(), "hose"), VS_HOSE);
  assert.deepEqual(disk().ramuneStock, { sugoi_ramune: 2 });
  core.load();
  const saved = files.get(core.SAVE_KEY);
  files.set(PROGRESS_KEY, JSON.stringify({ defeated: [], clears: 1 }));
  assert.equal(redeemVersusGift().reason, "owned", "周回を始めても再配布しない");
  assert.equal(redeemGiftCode(VS_PHRASE).reason, "owned");
  assert.equal(files.get(core.SAVE_KEY), saved);

  core.newGame();
  core.state.chapter = 3;
  assert.equal(checkVersusGift().ok, true, "周回中でも未受領なら受け取れる");
  assert.equal(redeemGiftCode(VS_PHRASE).ok, true);
  assert.equal(redeemVersusGift().reason, "owned", "旧合言葉で受け取っても再配布しない");
  assert.deepEqual(disk().ramuneStock, { sugoi_ramune: 2 });
  files.delete(PROGRESS_KEY);
}
console.log("save_bedtime OK: written at night, chapter and tournament turns, the map's save and forced results; not during the day");
