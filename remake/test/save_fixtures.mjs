// 過去の版のセーブを固定して、版を上げても読めることを確かめる（#3726 B-7）。
//
// remake/test/fixtures/saves/ の JSON は、その時点の SCHEMA で作ったセーブをそのまま凍結したもの。
// 中身を書き換えない。SCHEMA を上げたら migrate() に1段足し、この検査が通ることを確かめる。
// 公開（リリース）した版のセーブは、公開時に新しい名前で1つ足す（schemaNN-<場面>.json）。
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as core from '../js/core/state.js';

const dir = path.join(path.dirname(fileURLToPath(import.meta.url)), 'fixtures/saves');
const files = new Map();
globalThis.localStorage = {
  getItem: key => files.get(key) ?? null,
  setItem(key, value) { files.set(key, String(value)); },
  removeItem(key) { files.delete(key); },
};

const fixtures = fs.readdirSync(dir).filter(name => /^schema\d+-.+\.json$/.test(name)).sort();
assert.ok(fixtures.length >= 2, 'fixtures exist');

// 移行で変えてはいけない、遊んだ結果そのものの値
const KEPT = ['chapter', 'phase', 'day', 'slot', 'money', 'stats', 'equip', 'lovers', 'loveLevel', 'baitoCount', 'cycleId'];
// くじ券は schema 31 で、限定台くじだけの券1枚（1回10,000円分）を、どのくじにも使える1枚500円分の20枚へ替えた（GCH25。値打ちは同じ）
const kujiTicketsAfter = (original, schema) => schema < 31 ? (original.kujiTickets || 0) * 20 : original.kujiTickets;
// 持ち物・連絡先は、章に応じた支給品が読み込み時に足されることがあるので「減らない」を見る
const NOT_LOST = ['owned', 'flavors', 'contacts'];
const stable = (s) => { const c = structuredClone(s); delete c.savedAt; delete c.playMs; return JSON.stringify(c); };

for (const name of fixtures) {
  const raw = fs.readFileSync(path.join(dir, name), 'utf8');
  const original = JSON.parse(raw);
  const fixtureSchema = Number(name.match(/^schema(\d+)-/)[1]);
  assert.equal(original.schema, fixtureSchema, `${name}: file name matches its schema`);
  assert.ok(fixtureSchema <= core.SCHEMA, `${name}: not from the future`);

  // 起動時のオートセーブとして読む
  files.clear();
  core.setState(null);
  files.set(core.SAVE_KEY, raw);
  assert.ok(core.isLoadableSave(JSON.parse(raw)), `${name}: loadable`);
  const loaded = core.load();
  assert.ok(loaded, `${name}: load() succeeds`);
  assert.equal(loaded.schema, core.SCHEMA, `${name}: migrated to current schema`);
  for (const key of KEPT) {
    if (key in original) assert.deepEqual(loaded[key], original[key], `${name}: ${key} kept`);
  }
  if ('kujiTickets' in original) assert.equal(loaded.kujiTickets, kujiTicketsAfter(original, fixtureSchema), `${name}: kujiTickets keeps its worth`);
  for (const key of NOT_LOST) {
    for (const item of original[key] || []) assert.ok(loaded[key].includes(item), `${name}: ${key} keeps ${item}`);
  }
  for (const [id, value] of Object.entries(original.affinity || {})) {
    assert.ok((loaded.affinity[id] ?? 0) >= value, `${name}: affinity.${id} not lowered`);
  }

  // 保存し直しても同じ形で読める（移行は2度かけても変わらない）
  assert.equal(core.save(), true, `${name}: save after load`);
  const resaved = files.get(core.SAVE_KEY);
  core.setState(null);
  const reloaded = core.load();
  assert.ok(reloaded, `${name}: reload after save`);
  assert.equal(stable(reloaded), stable(JSON.parse(resaved)), `${name}: migrate is idempotent`);

  // 手動スロットから読んでも同じ
  for (const { key } of core.SAVE_SLOTS) {
    files.clear();
    core.setState(null);
    files.set(key, raw);
    const fromSlot = core.loadFromSlot(key);
    assert.ok(fromSlot, `${name}: loadFromSlot(${key})`);
    assert.equal(fromSlot.schema, core.SCHEMA);
    assert.equal(fromSlot.money, original.money);
  }
  console.log(`ok ${name} (schema ${fixtureSchema} -> ${core.SCHEMA})`);
}
// 旧箱と受信済みの入荷案内は、抽選順・数量・既読を保って略称だけを更新する。
const legacy = core.newState();
const oldMint = JSON.parse(fs.readFileSync(new URL('./fixtures/kuji-legacy.json', import.meta.url))).grades.g500.prizes
  .find(prize => prize.flavorId === 'mint');
legacy.kuji.g500 = { prizes: [{ ...oldMint, desc: 'AF ミントの葉。' }], order: [0, 0], drawn: 1, price: 500 };
// メーカーを箱に合わせた葉（AIU41）は、引きかけの箱の商品名も今の名前になる。
const madeBy = desc => ({ type: 'flavor', flavors: [{ id: 'rose', grams: 15 }], desc });
legacy.kuji.g3000 = { prizes: [madeBy('アフサール ジャスミン・アフサール ローズ・AH ピスタチオ・AH 桜を各15g。')], order: [0], drawn: 0, price: 3000 };
legacy.inbox = [{ id: 'lime_fookah_promo_1', read: true, msg: { sender: 'rio', messages: [{ text: '『AF グレープ』' }] } }];
files.set(core.SAVE_KEY, JSON.stringify(legacy));
const loaded = core.load();
assert.deepEqual(loaded.kuji.g500, { ...legacy.kuji.g500, prizes: [{ ...oldMint, name: 'AH ミント（お試し3g）', desc: 'AH ミントの葉。' }] });
assert.deepEqual(loaded.kuji.g3000.prizes, [madeBy('アフサール ジャスミン・AH ローズ・フワリ ピスタチオ・フォースフェクタ 桜を各15g。')]);
assert.equal(loaded.inbox[0].msg.messages[0].text, '『AH グレープ』');
assert.equal(loaded.inbox[0].read, true);

// 廃止した銘柄と統合先を両方持っていた場合も、在庫・配合は重量を、熟練度は系統ごとの到達点を保つ。
{
  const { startNextCycle } = await import('../js/core/cycle-start.js');
  const { recoverTournamentResources } = await import('../js/chapters/tournament-resource-snapshot.js');
  const mix = { dobaj_double_apple: 4, absal_double_apple: 1, mint: 2, absal_mint: 1, strawberry: 4 };
  const merged = { double_apple: 5, mint: 3, strawberry: 4 };
  const flavorStock = { ...mix, double_apple: 10, dobaj_mint: 7, afsahr_strawberry: 12, cool_mint: 0 };
  const flavorMastery = { mint: 36, dobaj_mint: 24, double_apple: 6, absal_double_apple: 18, strawberry: 48, afsahr_strawberry: 32 };
  const old = { ...core.newState(), schema: 35, flavorStock, flavors: Object.keys(flavorStock), flavorMastery,
    kuji: { g1000: { order: [1, 0], drawn: 1, prizes: [
      { type: 'flavor', flavorId: 'strawberry', name: 'AF ストロベリー（5g）', grams: 5 },
      { type: 'flavor', flavors: [{ id: 'dobaj_mint', grams: 6 }, { id: 'mint', grams: 3 }] },
    ] } },
    growth: { memory: { lastMix: mix, homeTrials: [{ day: 4, mix }], crafts: { _free: { mix, total: 92 } } } },
    staffPractice: { day: '1:1', used: { mint: 2, dobaj_mint: 3 } },
    tournament: { stockSnap: flavorStock, entryResources: { flavorStock }, victory: { voteMix: mix } },
    flags: { _prep_flavor: 'strawberry', _craft_practice_runs: [{ mix }], _craft_last_preparation: { trial: { mix } },
      _home_research: { berry: { short: 'strawberry', long: 'absal_mint', mix } },
      _ch2_tournament: { entry: { flavorStock }, rollback: { flavorStock: { dobaj_mint: 14 } },
        craft: { mix, masteryAtStart: flavorMastery, mixInfo: { recipe: { flavors: ['strawberry', 'mint'] } } } },
      _ch4: { match: { entry: { flavorStock } } }, _ch5: { secondCup: { mix } } } };
  const checkInventory = save => {
    assert.deepEqual(save.flavorStock, { double_apple: 15, mint: 10, strawberry: 4, afsahr_strawberry: 12, cool_mint: 0 });
    assert.deepEqual(save.flavors, ['double_apple', 'mint', 'strawberry', 'afsahr_strawberry', 'cool_mint']);
    assert.deepEqual(save.flavorMastery, { double_apple: 18, mint: 36, strawberry: 48 });
    assert.deepEqual(save.kuji.g1000, { order: [1, 0], drawn: 1, prizes: [
      { type: 'flavor', flavorId: 'strawberry', name: 'AH ストロベリー（5g）', grams: 5 },
      { type: 'flavor', flavors: [{ id: 'mint', grams: 6 }, { id: 'mint', grams: 3 }] },
    ] });
    assert.deepEqual(save.growth.memory.lastMix, merged);
    assert.deepEqual(save.growth.memory.homeTrials, [{ day: 4, mix: merged }]);
    assert.deepEqual(save.growth.memory.crafts._free, { mix: merged, total: 92 });
  };
  files.set(core.SAVE_KEY, JSON.stringify(old));
  const migrated = core.load();
  checkInventory(migrated);
  const { flags, tournament } = migrated;
  assert.deepEqual(migrated.staffPractice.used, { mint: 5 });
  assert.equal(flags._prep_flavor, 'strawberry');
  assert.equal(flags._home_research, undefined, '廃止した研究ノートは片付ける（RCE08）');
  const attempt = flags._ch2_tournament;
  for (const record of [attempt.craft, flags._craft_practice_runs[0], flags._craft_last_preparation.trial, flags._ch5.secondCup]) {
    assert.deepEqual(record.mix, merged);
  }
  assert.deepEqual(attempt.craft.masteryAtStart, migrated.flavorMastery);
  assert.deepEqual(attempt.craft.mixInfo.recipe.flavors, ['strawberry', 'mint'], 'レシピは銘柄IDではなく系統キー');
  assert.deepEqual(tournament.victory.voteMix, merged);
  for (const stock of [tournament.stockSnap, tournament.entryResources.flavorStock, attempt.entry.flavorStock, flags._ch4.match.entry.flavorStock]) {
    assert.deepEqual(stock, migrated.flavorStock);
  }
  assert(core.save());
  checkInventory(core.load());
  recoverTournamentResources(migrated, attempt);
  assert.deepEqual(migrated.flavorStock, { mint: 14 }, '巻き戻しはその時点の在庫を復元する');
  checkInventory(startNextCycle(old));
  assert.equal(old.flavorStock.dobaj_mint, 7, '元の周回の引き継ぎパッケージを変更しない');
}

console.log(`save fixtures: ${fixtures.length} files load on schema ${core.SCHEMA}`);
