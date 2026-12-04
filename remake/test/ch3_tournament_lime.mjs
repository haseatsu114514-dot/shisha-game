// #4688 案C: 第3章・全国大会の日に、SHISHARKのモニターで中継を流すサメちゃんのLIME（朝の知らせと優勝の後の反応）。
// node --experimental-vm-modules remake/test/ch3_tournament_lime.mjs
import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';

const root = new URL('../../', import.meta.url);
const read = p => fs.readFileSync(new URL(p, root), 'utf8');
const lime = JSON.parse(read('data/lime_messages.json')).messages;
const context = vm.createContext({});
let state, visiting = [];
const port = (names, get) => new vm.SyntheticModule(names, function () { for (const n of names) this.setExport(n, get(n)); }, { context });
const statePort = port(['state'], () => state);
const ports = {
  '../core/data.js': port(['DB'], () => ({ lime })),
  '../core/state.js': statePort,
  '../daily/spots.js': port(['hasContact'], () => id => state.contacts.includes(id)),
  '../core/tokyo-visits.js': port(['visitingTokyo'], () => (value, id) => value === state && visiting.includes(id)),
};
const mod = new vm.SourceTextModule(read('remake/js/chapters/ch3-tournament-lime.js'), { context });
await mod.link(spec => { assert(ports[spec], spec); return ports[spec]; });
await mod.evaluate();
const { chapterThreeCheers, chapterThreeCongratulations } = mod.namespace;
function reset(extra = {}) {
  state = { chapter: 3, day: 40, flags: {}, inbox: [], limeRead: [], contacts: [], lovers: [], ...extra };
  statePort.setExport('state', state);
  visiting = [];
}
const ids = list => Array.from(list, m => m.id);

// 第3章の大会の日のLIMEは、サメちゃんの店の中継の2通だけ。文面は1行48字以内・改行なし、優勝の後は返信を一つ選ぶ。
const ch3Day = lime.filter(m => m.chapter === 3 && ['tournament_day', 'ch3_victory'].includes(m.trigger_condition));
assert.deepEqual(ids(ch3Day).sort(), ['ch3_congrats_samechan_stream', 'encourage_ch3_samechan_stream']);
for (const m of ch3Day) {
  assert.equal(m.sender, 'samechan');
  for (const line of m.messages) {
    assert(!line.text.includes('\n') && [...line.text].length <= 48, `${m.id}: ${line.text}`);
    assert(!line.text.endsWith('。'), `${m.id}: 台詞の文末に句点を付けない`);
  }
  for (const r of m.replies || []) assert([...r.text].length <= 19, `${m.id} reply`);
}
assert.equal(lime.find(m => m.id === 'ch3_congrats_samechan_stream').replies.length, 1);

// 連絡先が無ければ届かない。交換済みなら朝と優勝の後に一通ずつ。
reset();
assert.deepEqual(ids(chapterThreeCheers()), []);
assert.deepEqual(ids(chapterThreeCongratulations()), []);
reset({ contacts: ['samechan'] });
assert.deepEqual(ids(chapterThreeCheers()), ['encourage_ch3_samechan_stream']);
assert.deepEqual(ids(chapterThreeCongratulations()), ['ch3_congrats_samechan_stream']);

// 恋人の朝は恋人の応援（gameday_away）が届くので、朝の中継の知らせは重ねない。優勝の後の反応は届く。
reset({ contacts: ['samechan'], lovers: ['samechan'] });
assert.deepEqual(ids(chapterThreeCheers()), []);
assert.deepEqual(ids(chapterThreeCongratulations()), ['ch3_congrats_samechan_stream']);

// 東京へ会いに来ている間は、店の中継の文面を送らない。
reset({ contacts: ['samechan'], lovers: ['samechan'] });
visiting = ['samechan'];
assert.deepEqual(ids(chapterThreeCheers()), []);
assert.deepEqual(ids(chapterThreeCongratulations()), []);

// 中断・LOADの読み直しで重ねて届けない（受信箱か既読に残っていれば除く）。
reset({ contacts: ['samechan'], inbox: [{ id: 'encourage_ch3_samechan_stream', msg: {} }], limeRead: ['ch3_congrats_samechan_stream'] });
assert.deepEqual(ids(chapterThreeCheers()), []);
assert.deepEqual(ids(chapterThreeCongratulations()), []);

// 大会の朝は恋人の応援と同じ画面、優勝の後は結果の場面の直後に読む。
const flow = read('remake/js/chapters/ch3-tournament.js');
assert.match(flow, /readTournamentCheers\(\{ away, others: chapterThreeCheers\(\) \}\)/);
assert.match(flow, /read\(owner, "national_result"\)\) return;\n\s+if \(!await victoryLime\(owner\)\) return;/);
console.log('ch3_tournament_lime: ok');
