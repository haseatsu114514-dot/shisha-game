// DOM ports exercise the real view/session; these do not measure browser layout.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import vm from 'node:vm';
class Dom {
  constructor(tag = 'div', text = '') {
    this.tagName = tag.toUpperCase(); this.children = []; this.dataset = {}; this.attrs = {}; this.events = {};
    this._text = text; this.className = ''; this.style = { setProperty() {} };
    this.classList = { add: (...xs) => { this.className = [...new Set([...this.className.split(' '), ...xs])].join(' '); },
      remove: x => { this.className = this.className.split(' ').filter(y => y !== x).join(' '); },
      toggle: (x, on) => on ? this.classList.add(x) : this.classList.remove(x), contains: x => this.className.split(' ').includes(x) };
  }
  append(...nodes) { for (let n of nodes) { if (!(n instanceof Dom)) n = new Dom('#text', String(n)); n.parentNode = this; this.children.push(n); } }
  prepend(n) { n.parentNode = this; this.children.unshift(n); }
  replaceChildren(...nodes) { this.children.forEach(n => n.parentNode = null); this.children = []; this._text = ''; this.append(...nodes); }
  insertBefore(n, before) { n.parentNode = this; this.children.splice(this.children.indexOf(before), 0, n); }
  replaceWith(n) { const p = this.parentNode; const i = p.children.indexOf(this); p.children[i] = n; n.parentNode = p; this.parentNode = null; }
  get firstChild() { return this.children[0]; }
  get textContent() { return this._text + this.children.map(c => c.textContent).join(''); }
  set textContent(t) { this._text = String(t); this.children = []; }
  set innerHTML(t) { this.textContent = t; }
  setAttribute(k, v) { this.attrs[k] = String(v); if (k === 'disabled') this.disabled = true; if (k === 'hidden') this.hidden = true; }
  getAttribute(k) { return this.attrs[k] ?? null; }
  addEventListener(k, fn) { (this.events[k] ||= []).push(fn); }
  removeEventListener() {}
  focus() { documentPort.activeElement = this; }
  remove() { if (this.parentNode) this.parentNode.children = this.parentNode.children.filter(c => c !== this); this.parentNode = null; }
  get isConnected() { return !!this.parentNode; }
  matches(s) {
    if (s.includes(':not(:disabled)')) { if (this.disabled) return false; s = s.replace(':not(:disabled)', ''); }
    const attr = /\[([\w-]+)(?:=["']?([^\]"']+)["']?)?\]/.exec(s);
    if (attr) { const key = attr[1]; const value = key.startsWith('data-') ? this.dataset[key.slice(5).replace(/-([a-z])/g, (_, c) => c.toUpperCase())] : this.getAttribute(key);
      if (value == null || attr[2] !== undefined && String(value) !== attr[2]) return false; s = s.replace(attr[0], ''); }
    const cls = /\.([\w-]+)/.exec(s); if (cls && !this.classList.contains(cls[1])) return false;
    const tag = /^[\w-]+/.exec(s); return !tag || this.tagName.toLowerCase() === tag[0];
  }
  closest(s) { return this.matches(s) ? this : this.parentNode?.closest(s) || null; }
  querySelectorAll(s) { const out = []; const selectors = s.split(',').map(s => s.trim());
    const visit = n => { for (const child of n.children) { if (selectors.some(s => child.matches(s))) out.push(child); visit(child); } }; visit(this); return out; }
  querySelector(s) { return this.querySelectorAll(s)[0] || null; }
  click() { assert(!this.disabled, 'disabled control'); for (const fn of this.events.click || []) fn({ currentTarget: this }); }
  change() { for (const fn of this.events.change || []) fn({ currentTarget: this }); }
  scrollTo() {}
}
let decodeImage = () => Promise.resolve(), now = 0;
const documentPort = { createElement(tag) {
  const node = new Dom(tag);
  if (tag === 'img') node.decode = () => decodeImage(node);
  if (tag === 'template') node.content = { firstChild: new Dom('svg') }; // 共通の印（core/ui-icons.js）は template から取り出す
  return node;
}, createTextNode: text => new Dom('#text', text), addEventListener() {}, removeEventListener() {}, hidden: false };
const timers = [];
const delays = [], tickers = []; let reducedMotion = true;
const context = vm.createContext({ Node: Dom, document: documentPort, URL, structuredClone, console,
  Image: class { decode() { return Promise.resolve(); } }, matchMedia: () => ({ matches: reducedMotion }),
  performance: { now: () => now }, AbortController,
  setTimeout: (fn, delay) => { timers.push(fn); delays.push(delay); return timers.length; }, clearTimeout() {}, setInterval: fn => { tickers.push(fn); return tickers.length; }, clearInterval() {} });
const modules = new Map();
function sourceModule(url) {
  // Cache before reading: simultaneous imports of the same URL must get one module.
  if (!modules.has(url.href)) modules.set(url.href, (async () => {
    const code = url.pathname.endsWith('/audio.js') ? 'export function createTrpgAudio() { throw new Error("audio port required"); }' : await readFile(url, 'utf8');
    return new vm.SourceTextModule(code, { context, identifier: url.href, initializeImportMeta: meta => { meta.url = url.href; } });
  })());
  return modules.get(url.href);
}
async function load(url) {
  const mod = await sourceModule(url);
  // Let the root link the shared graph; the callback only supplies module instances.
  if (mod.status === 'unlinked') await mod.link((specifier, parent) => sourceModule(new URL(specifier, parent.identifier)));
  return mod;
}
const mod = await load(new URL('../js/trpg/view.js', import.meta.url)); await mod.evaluate();
const feedback = await load(new URL('../js/trpg/feedback.js', import.meta.url));
const { rollOdds } = feedback.namespace;
const scenarios = await Promise.all(['ordinary', 'shark'].map(async theme => {
  const { pictureBook, ...scenario } = JSON.parse(await readFile(new URL('../../data/dialogue/trpg_' + theme + '.json', import.meta.url), 'utf8'));
  return scenario; // The table tests below enter directly. The prologue tests add their own pages.
}));
function mount(scenario, extra = {}) {
  const host = new Dom();
  const manifest = extra.manifest || { portraits: Object.fromEntries(scenario.cast.map(c => [c.id, { faces: ['normal'], h: .7, b: .1, aspect: 1 }])) };
  const audio = { enabled: false, available: true, setTheme() {}, play() {}, silence() {}, setEnabled() {}, ...extra.audio };
  let completions = 0, result = null;
  const api = mod.namespace.mountTrpg(host, { ...extra, onComplete: r => { completions++; result = r; return extra.onComplete?.(r); }, scenario, characters: [], manifest, seed: 9, profileId: scenario.profiles[0].id, audio });
  const root = host.children[0];
  const q = id => { const node = root.querySelector('[data-test="' + id + '"]'); assert(node, id); return node; };
  const drain = () => { let n = 0; while (!q('trpg-next').hidden) { q('trpg-next').click(); assert(++n < 100); } };
  const roll = () => { q('trpg-roll').click(); timers.shift()(); };
  // A real table declares who acts before the dice: pick the first approach and read the declaration.
  const declare = kind => { const first = scenario.checks[kind].approaches?.[0]; if (first) { q('trpg-approach-' + first.id).click(); drain(); } };
  // New scenes: two questions for the story's character, then a twist with its own tactic and roll.
  const interview = () => {
    if (api.snapshot().phase !== 'interview') return;
    for (const topic of scenario.interview.topics.slice(0, scenario.interview.picks || 2)) { q('trpg-topic-' + topic.id).click(); drain(); }
    q('trpg-interview-done').click();
  };
  const twist = () => {
    if (api.snapshot().phase !== 'twist') return;
    const field = scenario.flow.twist[0];
    q('trpg-plan-' + field + '-' + scenario.options[field][0].id).click();
    q('trpg-twist-open').click(); declare('twist'); roll(); q('trpg-settle').click(); drain();
  };
  return { api, root, q, drain, roll, declare, interview, twist, get completions() { return completions; }, get result() { return result; } };
}

test('a repeat helper is marked used even when the last teamwork card is gone', () => {
  // 現行の本は助力役が重ならない。この卓だけ、同じ人を二つの判定の助力役にする。
  const scenario = structuredClone(scenarios[0]);
  const helper = scenario.checks.prepare.helper;
  scenario.checks.listen.helper = scenario.checks.twist.helper = helper;
  for (const reroll of [false, true]) {
    const { api, root, q, drain, roll, declare, interview } = mount(scenario);
    q('trpg-start').click(); drain(); declare('listen');
    q('trpg-support-' + helper).checked = true; roll();
    if (reroll) q('trpg-reroll-0').click();
    q('trpg-settle').click(); drain(); interview();
    for (const spot of scenario.spots.slice(0, 3)) { q('trpg-spot-' + spot.id).click(); drain(); }
    q('trpg-interpret').click(); q('trpg-hypothesis-quiet').click(); drain();
    q('trpg-plan-tactic-back').click(); q('trpg-twist-open').click(); declare('twist');
    assert.equal(api.snapshot().teamwork, reroll ? 0 : 1);
    assert.equal(api.snapshot().used[helper], true);
    assert.equal(root.querySelector('.trpg-aid'), null);
    const reason = root.querySelector('.trpg-aid-spent').textContent;
    assert.match(reason, /のスキルは使用済み/);
    assert.equal(reason.includes('連携札0枚'), reroll);
    api.destroy();
  }
});

test('ordinary-cup compares the two stakes before declaring and shows each actual setback', () => {
  const [scenario] = scenarios;
  for (const [tactic, summary] of [['back', '椅子がつかえ 戸口で待たせた'], ['mix', '話がはずみ 好みを聞けなかった']]) {
    const { api, root, q, drain, roll, declare, interview } = mount(scenario);
    q('trpg-start').click(); drain(); declare('listen'); roll(); q('trpg-settle').click(); drain(); interview();
    for (const spot of scenario.spots.slice(0, 3)) { q('trpg-spot-' + spot.id).click(); drain(); }
    q('trpg-interpret').click(); q('trpg-hypothesis-quiet').click(); drain();
    const stakes = root.querySelectorAll('[data-test="trpg-tactic-stakes"]');
    assert.equal(stakes.length, 2);
    assert.match(stakes[0].textContent, /成功で .*のヒント.*失敗で 入口が混み合う/);
    assert.match(stakes[1].textContent, /成功で .*のヒント.*失敗で 話が長引く/);
    assert.equal(root.querySelector('[data-test="trpg-plan-tactic-dim"]'), null);
    q('trpg-plan-tactic-' + tactic).click();
    q('trpg-twist-open').click();
    assert.equal(q('trpg-stake').textContent, stakes[tactic === 'back' ? 0 : 1].children[0].textContent.replace('で ', 'で'));
    declare('twist'); roll();
    assert.equal(q('trpg-tactic-outcome').textContent, summary);
    q('trpg-settle').click();
    const actual = scenario.twist.stakes[tactic].outcomes.mixed.dialogue;
    const firstLine = scenario.dialogues.find(d => d.dialogue_id === actual).lines[0].text;
    const lines = [];
    while (!q('trpg-next').hidden) {
      lines.push(root.querySelector('.trpg-speech p').textContent);
      q('trpg-next').click();
    }
    assert(lines.some(line => line.includes(firstLine)));
    assert.equal(api.snapshot().phase, 'prepare');
    for (const [field, value] of [['aroma', 'tea'], ['seat', 'window']]) q('trpg-plan-' + field + '-' + value).click();
    q('trpg-prepare-open').click(); declare('prepare'); roll(); q('trpg-settle').click(); drain();
    q('trpg-plan-approach-quiet').click();
    q('trpg-serve-open').click(); declare('serve'); roll(); q('trpg-settle').click(); drain();
    q('trpg-recap').click();
    assert.match(q('trpg-recap-path').textContent, /聞いた話.*人の多い道.*見立て.*的中.*提案の結果.*提案が届いた/);
    api.destroy();
  }
});

for (const scenario of scenarios) {
  // 物語の層と卓の層（TRF10）: 台本の role から、語り・GMが演じる人物・役の台詞・卓の会話を見分けて、名札と舞台の層を切り替える。
  // GMは本人の顔＋バッジ（#3793）。語りでは顔を出さず、物語の人物は固有の立ち絵を使う。
  test(scenario.id + ': each line is staged as table talk, narration, a character the GM plays, or a player in role; the GM shows a face with a badge at the table', () => {
    const mounted = mount(scenario), { api, root, q } = mounted;
    const gm = scenario.cast.find(c => c.part === 'GM').id, seen = {};
    // The cover lists everyone as themselves, with what they will be at this table.
    const roster = root.querySelectorAll('.trpg-cover-person').map(n => n.children.map(c => c.textContent));
    assert.equal(roster.length, scenario.cast.length);
    assert.deepEqual(roster[scenario.cast.findIndex(c => c.id === gm)].slice(1), [gm, 'ゲームマスター']);
    q('trpg-start').click();
    const dock = () => root.querySelector('.trpg-dock'), art = () => root.querySelector('.trpg-speaker-art');
    const label = () => root.querySelector('.trpg-speaker-label').children.map(n => n.textContent);
    for (let n = 0; !q('trpg-next').hidden; n++) {
      assert(n < 100);
      const byGm = dock().dataset.gm === 'true', kind = root.dataset.kind + (byGm && root.dataset.kind === 'table' ? ':gm' : ''), [who, aside] = label();
      seen[kind] ||= { who, aside, gm: byGm, layer: root.dataset.layer, dock: dock().dataset.layer, art: art().children.length,
        face: art().querySelectorAll('img').length, mark: art().querySelectorAll('.trpg-gm-badge').length,
        portrait: art().dataset.portrait || null, src: art().querySelector('img')?.getAttribute('src') || null };
      if (!byGm || kind === 'narration') assert.equal(art().querySelectorAll('img').some(img => img.getAttribute('alt') === gm), false, 'the GM does not replace fictional characters');
      q('trpg-next').click();
    }
    assert(seen.table && seen['table:gm'] && seen.narration && seen.npc && seen.pc, 'the opening of ' + scenario.id + ' uses every layer: ' + Object.keys(seen));
    for (const kind of ['table', 'table:gm']) { assert.equal(seen[kind].layer, 'table'); assert.equal(seen[kind].dock, 'table'); }
    for (const kind of ['narration', 'npc', 'pc']) { assert.equal(seen[kind].layer, 'fiction'); assert.equal(seen[kind].dock, 'fiction'); }
    // A player at the table is themselves, with their own portrait.
    assert(scenario.cast.some(c => c.part !== 'GM' && c.id === seen.table.who)); assert.equal(seen.table.face, 1); assert.equal(seen.table.gm, false);
    // The GM's own voice: face and badge and "ゲームマスター（name）", at the table and when narrating (the narration shows no art at all).
    assert.deepEqual([seen['table:gm'].who, seen['table:gm'].aside, seen['table:gm'].face, seen['table:gm'].mark], ['ゲームマスター', gm, 1, 1]);
    assert.deepEqual([seen.narration.who, seen.narration.aside, seen.narration.art, seen.narration.gm], ['ゲームマスター', gm, 0, true]);
    // The first character the GM plays uses that actor's costume and credits them as GMPC.
    assert.equal(seen.npc.aside, 'GMPC ' + gm, 'the GM is credited beside the character they play');
    assert.deepEqual([seen.npc.art, seen.npc.face, seen.npc.mark, seen.npc.gm, seen.npc.portrait], [1, 1, 0, false, 'npc']);
    const role = scenario.cast.find(c => c.id === gm).costumeRole;
    assert(seen.npc.src.endsWith(`/img/ui/trpg/costumes/${scenario.id}/${gm}_${role}.webp`));
    assert(seen.npc.who && seen.npc.who !== gm && !/物語|\{pc/.test(seen.npc.who), 'the story character is named: ' + seen.npc.who);
    const sheets = api.snapshot(), names = scenario.cast.filter(c => c.sheet).map(c => c.sheet.name);
    assert(names.includes(seen.pc.who) || Object.values(scenario.companionBuilds || {}).some(byPlayer => Object.values(byPlayer).flat().some(o => o.name === seen.pc.who)),
      'a player in role is named by the character: ' + seen.pc.who);
    assert(scenario.cast.some(c => c.id === seen.pc.aside), 'with the player credited: ' + seen.pc.aside);
    assert.equal(sheets.phase, 'listen');
    // Waiting for input is neither layer: the scene is the player's again, and the prompt is the game master's.
    q('trpg-declare-back').click();
    assert.equal(root.dataset.layer, 'idle');
    assert.deepEqual(label(), ['ゲームマスター', gm]); assert.equal(dock().dataset.gm, 'true');
    assert.equal(art().querySelectorAll('img').length, 1); assert.equal(art().querySelectorAll('.trpg-gm-badge').length, 1);
    // Every seat has a face; the GM's also carries a badge.
    for (const c of scenario.cast) {
      const seat = root.querySelectorAll('.trpg-table-person').find(n => n.dataset.speaker === c.id), face = seat.querySelector('.trpg-seat-face');
      assert.equal(face.dataset.gm, String(c.id === gm));
      assert.equal(face.querySelectorAll('img').length, 1);
      if (c.id === gm) { assert.equal(face.querySelector('.trpg-gm-badge').textContent, 'GM'); assert.equal(seat.getAttribute('title'), 'ゲームマスター ' + gm); }
    }
    // The log names the game master too.
    q('trpg-log').click();
    assert(root.querySelectorAll('.trpg-log-line').some(line => line.children[0].textContent.startsWith('ゲームマスター（' + gm + '）')));
    api.destroy();
  });
  test(scenario.id + ': cast seats follow dialogue and idle GM; no invented participants', () => {
    const { api, root, q, drain } = mount(scenario); q('trpg-start').click();
    assert.equal(root.querySelectorAll('.trpg-table-person').length, scenario.cast.length);
    const active = root.querySelector('.trpg-table-person.active'); assert(active); assert.equal(active.querySelector('.trpg-seat-speaking').textContent, '話者');
    drain(); q('trpg-declare-back').click();
    assert.equal(root.querySelector('.trpg-table-person.active').dataset.speaker, scenario.cast.find(c => c.part === 'GM').id);
    assert.equal(root.querySelectorAll('[data-test^="trpg-seat-pc-"], .trpg-seat-pc').length >= scenario.cast.length - 1, true, 'player seats carry their PC sheet');
    api.destroy();
  });
  test(scenario.id + ': support cancellation does not spend; confirmed help and reroll share seat receipts', () => {
    const mounted = mount(scenario); const { api, root, q, drain, roll, declare, interview, twist } = mounted; q('trpg-start').click(); drain(); declare('listen'); roll();
    const reroller = scenario.cast.find(c => c.abilityType === 'reroll');
    const pcName = api.snapshot().pc.name;
    assert.equal(root.querySelector('.trpg-roll-trump').textContent, pcName + 'の「' + reroller.ability + '」 · 連携札1枚');
    assert.deepEqual(Array.from(api.snapshot().pending.dice), [2, 10]);
    assert.equal(root.querySelector('[data-test="trpg-reroll-1"]'), null, 'the higher die is safe');
    assert.match(q('trpg-reroll-0').textContent, /1個目（2）を振り直す/);
    q('trpg-reroll-0').click();
    assert.equal(api.snapshot().pending.dice[1], 10);
    assert(q('trpg-reroll-receipt').textContent.endsWith(pcName + 'の振り直し'));
    assert.equal(root.querySelectorAll('.trpg-reroll-stamp').length, 1);
    for (const die of root.querySelectorAll('.trpg-die')) {
      const face = die.querySelector('.trpg-d20-value'); assert(face, 'd20 has a numeric face');
      assert.equal(die.getAttribute('aria-label'), '20面ダイス ' + face.textContent);
      assert(Number(face.textContent) >= 1 && Number(face.textContent) <= 20);
      assert.equal(die.querySelectorAll('.trpg-pip').length, 0, 'No d6 pips remain');
    }
    assert.equal(api.snapshot().used[reroller.id], true); q('trpg-settle').click(); drain();
    const gm = scenario.cast.find(c => c.part === 'GM');
    assert(root.querySelector('.trpg-interview-host').querySelector('img').getAttribute('src')
      .endsWith(`/costumes/${scenario.id}/${gm.id}_${gm.costumeRole}.webp`));
    interview();
    for (const spot of scenario.spots.slice(0, 3)) { q('trpg-spot-' + spot.id).click(); drain(); }
    q('trpg-interpret').click(); q('trpg-hypothesis-' + scenario.hypotheses[0].id).click(); drain(); twist();
    for (const field of Object.keys(api.snapshot().plan).filter(f => scenario.flow?.prepare?.includes(f) || !scenario.flow && ['aroma', 'seat'].includes(f))) {
      q('trpg-choice-tab-' + field).click(); q('trpg-plan-' + field + '-' + scenario.options[field][0].id).click();
    }
    q('trpg-prepare-open').click(); declare('prepare'); const helper = scenario.checks.prepare.helper;
    const helperRole = api.snapshot().companions[helper];
    const helperName = scenario.companionBuilds[helper][helper].find(role => role.id === helperRole).name;
    const aid = root.querySelector('.trpg-aid');
    assert.equal(root.querySelector('.trpg-aid-spent'), null);
    assert(aid.querySelector('strong').textContent.startsWith(helperName + 'の「'));
    assert(aid.querySelector('.trpg-aid-art').querySelector('img').getAttribute('src').endsWith('/costumes/' + scenario.id + '/' + helper + '_' + helperRole + '.webp'));
    const before = JSON.stringify(api.snapshot()); q('trpg-support-' + helper).checked = true; q('trpg-support-' + helper).change(); q('trpg-check-back').click();
    assert.equal(JSON.stringify(api.snapshot()), before);
    q('trpg-prepare-open').click(); declare('prepare'); assert(!q('trpg-support-' + helper).checked); q('trpg-support-' + helper).checked = true; roll();
    assert(q('trpg-actor-receipt').textContent.includes(scenario.cast.find(c => c.id === 'hajime').sheet.name), 'the roll names the declared character');
    assert(q('trpg-helper-receipt').textContent.endsWith(helperName + ' ＋7')); assert.equal(api.snapshot().used[helper], true);
    const seat = root.querySelectorAll('.trpg-table-person').find(n => n.dataset.speaker === helper);
    assert.equal(seat.querySelector('.trpg-seat-ability').dataset.spent, 'true');
    q('trpg-settle').click(); drain();
    const fields = scenario.flow?.serve || ['approach'];
    for (const field of fields) q('trpg-plan-' + field + '-' + scenario.options[field][0].id).click();
    q('trpg-serve-open').click(); declare('serve');
    assert.equal(root.querySelector('.trpg-aid'), null);
    const reason = root.querySelector('.trpg-aid-spent').textContent;
    assert.match(reason, /の助力.*連携札0枚/);
    assert.doesNotMatch(reason, /使用済み/);
    roll(); assert(!root.querySelector('[data-test="trpg-helper-receipt"]'));
    q('trpg-settle').click(); drain(); assert.equal(api.snapshot().phase, 'ending');
    assert.equal(root.querySelectorAll('.trpg-table-clue').length, 3); assert(!q('trpg-finish').disabled);
    assert.equal(api.snapshot().teamwork, 0); assert.equal(mounted.completions, 1); drain(); assert.equal(mounted.completions, 1, 'Fast advance cannot deliver completion twice'); api.destroy(); assert.equal(mounted.completions,1);
  });
  // 部の成長（TRF13）: 本編の卓は成長点を受け取り、結末で「今夜の卓で増えた部の実績」を出す。試遊の卓には何も出ない。
  test(scenario.id + ': growth shows on the cover and the sheet, and the ending shows what the club gained', () => {
    const play = extra => {
      const mounted = mount(scenario, extra), { root, q, drain, roll, declare, interview, twist } = mounted;
      const cover = { chip: root.querySelector('[data-test="trpg-growth"]')?.textContent ?? null, stats: { ...mounted.api.snapshot().pc.stats } };
      q('trpg-start').click(); drain(); declare('listen'); roll(); q('trpg-settle').click(); drain(); interview();
      for (const spot of scenario.spots.slice(0, 3)) { q('trpg-spot-' + spot.id).click(); drain(); }
      q('trpg-interpret').click(); q('trpg-hypothesis-' + scenario.hypotheses[0].id).click(); drain(); twist();
      for (const field of scenario.flow.prepare) { q('trpg-choice-tab-' + field).click(); q('trpg-plan-' + field + '-' + scenario.options[field][0].id).click(); }
      q('trpg-prepare-open').click(); declare('prepare'); roll(); q('trpg-settle').click(); drain();
      for (const field of scenario.flow.serve) q('trpg-plan-' + field + '-' + scenario.options[field][0].id).click();
      q('trpg-serve-open').click(); declare('serve'); roll(); q('trpg-settle').click(); drain();
      const club = root.querySelector('[data-test="trpg-ending-club"]');
      extra.afterEnding?.(mounted);
      const out = { cover, club: club && { up: club.dataset.up, text: club.textContent }, completions: mounted.completions };
      mounted.api.destroy(); return out;
    };
    const base = scenario.builder.archetypes[0].stats, sum = stats => Object.values(stats).reduce((n, v) => n + v, 0);
    const plain = play({});
    assert.equal(plain.cover.chip, null); assert.deepEqual(plain.cover.stats, base); assert.equal(plain.club, null, 'a table outside the campaign shows no club line');
    const next = { rank: 3, name: '評判の部', at: 16, need: 9, growth: 1 };
    const grown = play({ growth: 1, onComplete: () => ({ club: { gained: 4, points: 7, rank: 2, name: 'なじみの部', growth: 1, rankUp: true, growthUp: 1, next } }) });
    assert.equal(grown.cover.chip, '成長点 ＋1'); assert.equal(sum(grown.cover.stats), sum(base) + 1); assert.equal(grown.completions, 1);
    assert.equal(grown.club.up, 'true'); assert.match(grown.club.text, /部の実績 ＋4/); assert.match(grown.club.text, /ランク 2 · なじみの部/); assert.match(grown.club.text, /能力＋1/);
    const steady = play({ growth: 1, onComplete: () => ({ club: { gained: 1, points: 8, rank: 2, name: 'なじみの部', growth: 1, rankUp: false, growthUp: 0, next: { ...next, need: 8 } } }) });
    assert.equal(steady.club.up, 'false'); assert.match(steady.club.text, /部の実績 ＋1次のランクまで あと 8/); assert.doesNotMatch(steady.club.text, /能力＋/);
    assert.equal(play({ growth: 1, onComplete: () => ({ club: { gained: 0, rankUp: false, growthUp: 0, next } }) }).club, null, 'nothing gained, nothing shown');
    for (const action of ['yes', 'no', 'escape', 'load']) {
      const decisions = [];
      const ending = play({
        onComplete: () => ({ chooseReplay: keep => { decisions.push(keep); return keep ? '本棚にリプレイを保存しました' : 'リプレイは保存しませんでした'; } }),
        afterEnding: ({ api, root, q }) => {
          const prompt = q('trpg-replay-save-question'), yes = q('trpg-replay-save-yes'), no = q('trpg-replay-save-no');
          assert.equal(prompt.getAttribute('role'), 'dialog');
          assert.equal(documentPort.activeElement, prompt, 'held Enter cannot accept a focused save button');
          assert.match(prompt.textContent, /保存しますか？.*本編の進行は残ります/);
          assert.deepEqual(decisions, [], 'reaching the prompt does not save a replay');
          if (action === 'load') { api.destroy(); yes.click(); assert.deepEqual(decisions, []); return; }
          if (action === 'escape') {
            for (const close of root.events.keydown) close({ key: 'Escape', target: prompt, preventDefault() {} });
          } else (action === 'yes' ? yes : no).click();
          yes.click(); no.click();
          assert.equal(root.querySelector('[data-test="trpg-replay-save-question"]'), null);
          assert.deepEqual(decisions, [action === 'yes'], 'repeated clicks and Escape cannot accept twice');
          assert.equal(documentPort.activeElement, q('trpg-finish'));
        },
      });
      assert.equal(ending.completions, 1, 'the replay choice or LOAD cannot spend a second action');
    }
  });
  // じっくり調べる（目星・TRF14）: 見立ての卓で一度だけ振れる。出目と結果の帯・違いそうな見立ての付箋が出て、しおりにも残る。
  test(scenario.id + ': a closer look rolls once on the guess board, marks the wrong guesses and is kept in the bookmark', () => {
    const marks = [];
    const mounted = mount(scenario, { onBookmark: mark => marks.push(mark) }), { api, root, q, drain, roll, declare, interview } = mounted;
    q('trpg-start').click(); drain(); declare('listen'); roll(); q('trpg-settle').click(); drain(); interview();
    for (const spot of scenario.spots.slice(0, 3)) { q('trpg-spot-' + spot.id).click(); drain(); }
    q('trpg-interpret').click();
    const eye = api.snapshot().pc.stats.eye;
    assert.equal(q('trpg-search').textContent, 'じっくり調べる' + scenario.presentation.stats.eye + ' ＋' + eye + ' · 1回 · 成功＋ひと手間 約' + (rollOdds(eye).success + rollOdds(eye).mixed) + '%');
    assert.match(q('trpg-search').getAttribute('aria-label'), /一度だけ。成功＋ひと手間 約\d+%。成功 約\d+%で違う見立てが2つ、ひと手間 約\d+%で1つ分かる/);
    assert.equal(root.querySelectorAll('.trpg-hint-mark').length, 0);
    const pending = timers.length;
    q('trpg-search').click(); for (const fn of timers.splice(pending)) fn();
    const found = api.snapshot().search;
    assert.equal(found.base, eye); assert.equal(root.querySelector('[data-test="trpg-search"]'), null, 'one look per table');
    const strip = q('trpg-search-result');
    assert.equal(strip.dataset.grade, found.grade); assert.equal(strip.dataset.fresh, 'true');
    assert(strip.textContent.startsWith(found.dice.join('') + '＋' + eye + ' ＝ ' + found.total), strip.textContent);
    assert(strip.textContent.endsWith(found.ruled.length ? '× ' + found.ruled.length + 'つ' : '決め手なし'), strip.textContent);
    assert.equal(root.querySelectorAll('.trpg-hint-mark').length, found.ruled.length);
    for (const h of scenario.hypotheses) assert.equal(q('trpg-hypothesis-' + h.id).dataset.ruled, String(found.ruled.includes(h.id)));
    assert(marks.at(-1).actions.some(([key]) => key === 'search'), 'the bookmark keeps the look');
    // Reopening the board shows the same result without replaying the roll.
    q('trpg-hypothesis-back').click(); q('trpg-interpret').click();
    assert.equal(q('trpg-search-result').dataset.fresh, 'false');
    assert.equal(root.querySelectorAll('.trpg-hint-mark').length, found.ruled.length);
    // A marked guess can still be chosen, and the table goes on as usual.
    const pick = found.ruled[0] || scenario.hypotheses[0].id;
    q('trpg-hypothesis-' + pick).click(); drain();
    assert.equal(api.snapshot().hypothesis, pick);
    const actions = marks.at(-1).actions; api.destroy();
    // Continuing from the bookmark lands on the same look.
    const again = mount(scenario, { resume: { actions } });
    assert.deepEqual(again.api.snapshot().search, found); again.api.destroy();
  });
  test(scenario.id + ': a role against type says one line in the role before the ending and one as the player after the table (S17)', () => {
    const text = id => scenario.dialogues.find(d => d.dialogue_id === id).lines[0].text;
    // Play the whole table with the seat's player bringing the given role, and keep every line the ending talk shows.
    const read = (seat, role) => {
      const m = mount(scenario, { companions: { [seat]: role.id } }); const { api, root, q, drain, roll, declare, interview, twist } = m;
      q('trpg-start').click(); drain(); declare('listen'); roll(); q('trpg-settle').click(); drain(); interview();
      for (const spot of scenario.spots.slice(0, 3)) { q('trpg-spot-' + spot.id).click(); drain(); }
      q('trpg-interpret').click(); q('trpg-hypothesis-' + scenario.hypotheses[0].id).click(); drain(); twist();
      for (const field of scenario.flow.prepare) { q('trpg-choice-tab-' + field).click(); q('trpg-plan-' + field + '-' + scenario.options[field][0].id).click(); }
      q('trpg-prepare-open').click(); declare('prepare'); roll(); q('trpg-settle').click(); drain();
      for (const field of scenario.flow.serve) q('trpg-plan-' + field + '-' + scenario.options[field][0].id).click();
      q('trpg-serve-open').click(); declare('serve'); roll(); q('trpg-settle').click();
      const said = [];
      for (let n = 0; !q('trpg-next').hidden; n++) { said.push(root.querySelector('.trpg-speech').textContent); q('trpg-next').click(); assert(n < 100); }
      assert.equal(api.snapshot().phase, 'ending'); assert.equal(m.completions, 1);
      assert.equal(m.result.companions[seat], role.id, 'the table kept the role the player brought');
      api.destroy(); return said;
    };
    let checked = 0;
    for (const [seat, byPlayer] of Object.entries(scenario.companionBuilds)) {
      const against = (byPlayer[seat] || []).find(o => o.aside), usual = (byPlayer[seat] || []).find(o => !o.aside);
      if (!against) continue;
      // The speech box also shows the speaker and the role label in front of the line.
      const at = (lines, line) => lines.findIndex(shown => shown.endsWith(line));
      const said = read(seat, against), epilogue = at(said, text(scenario.epilogue)), aside = at(said, text(against.aside));
      assert(epilogue > 0, 'the epilogue is read');
      assert(aside >= 0 && aside < epilogue, 'the line in the role comes before the ending');
      assert(said.at(-1).endsWith(text(against.after)), 'the player has the last word after the table');
      const plain = read(seat, usual);
      assert(at(plain, text(against.aside)) < 0 && at(plain, text(against.after)) < 0, 'the usual role adds nothing');
      assert.equal(plain.length + 2, said.length, 'exactly the two lines are added');
      checked++;
    }
    assert(checked >= 1, 'this table has a role against type');
  });
  test(scenario.id + ': 0/1/3 clue cards open the existing notes without inspecting again', () => {
    const { api, root, q, drain, roll, declare, interview } = mount(scenario); q('trpg-start').click(); drain(); declare('listen'); roll(); q('trpg-settle').click(); drain(); interview();
    assert.equal(root.querySelectorAll('.trpg-table-clue').length, 0);
    for (const [i, spot] of scenario.spots.slice(0, 3).entries()) {
      q('trpg-spot-' + spot.id).click(); drain(); assert.equal(root.querySelectorAll('.trpg-table-clue').length, i + 1);
      const before = JSON.stringify(api.snapshot()); q('trpg-compare-notes').click();
      // The notebook keeps the interview answers above the room's clues.
      assert.equal(root.querySelectorAll('.trpg-note-card').length, i + 1 + api.snapshot().asked.length); q('trpg-notes-close').click(); assert.equal(JSON.stringify(api.snapshot()), before);
    }
    assert.match(q('trpg-investigation').textContent, /手がかり 3\/3/);
    for (const [i, spot] of scenario.spots.entries()) assert.equal(!!q('trpg-spot-' + spot.id).disabled, i >= 3);
    assert.deepEqual(Array.from(root.querySelectorAll('.trpg-table-clue'), n => n.dataset.clue), Array.from(api.snapshot().clues).slice(0, 3)); api.destroy();
  });
  test(scenario.id + ': bookmarks keep a prior high-die reroll and all previously discovered clues', () => {
    const clues = scenario.spots.slice(0, 4).map(s => s.id);
    const actions = [['start'], ['beginCheck', 'listen'], ['reroll', 1], ['settleCheck'],
      ['ask', scenario.interview.topics[0].id], ['endInterview'], ...clues.map(id => ['inspect', id])];
    const { api, q, drain } = mount(scenario, { resume: { actions } });
    assert.equal(api.snapshot().phase, 'explore');
    assert.deepEqual(Array.from(api.snapshot().clues), clues);
    assert.equal(api.snapshot().checks[0].rerolled, true);
    assert.equal(api.snapshot().checks[0].dice[0], 2);
    assert.match(q('trpg-investigation').textContent, /手がかり 4個/);
    assert(q('trpg-spot-' + scenario.spots[4].id).disabled);
    q('trpg-spot-' + clues[3]).click(); drain();
    q('trpg-interpret').click(); q('trpg-hypothesis-' + scenario.hypotheses[0].id).click(); drain();
    assert.equal(api.snapshot().phase, 'twist');
    api.destroy();
  });
}

for (const scenario of scenarios) {
  test(scenario.id + ': the cover builds the player character; seats, lines and the result use it', () => {
    const { api, root, q, drain, declare, roll, interview } = mount(scenario);
    const builder = scenario.builder, origin = builder.archetypes[1];
    assert.equal(q('trpg-cover-pc-name').textContent, builder.archetypes[0].name);
    q('trpg-build').click();
    // The look is not chosen (#3050): no look buttons; the PC wears the player's own face.
    // Only two parts remain: the origin and the name/stats (#3050).
    assert.deepEqual([...q('trpg-builder').children].map(n => String(n.className).trim()), ['trpg-builder-origins', 'trpg-builder-stats'], 'no look choice in the builder');
    q('trpg-archetype-' + origin.id).click();
    // Beginners never see +/- unless they ask; every stat carries a plain explanation.
    assert(!root.querySelector('[data-test="trpg-stat-eye-up"]'), 'easy mode hides the point-buy');
    assert.equal(root.querySelectorAll('.trpg-builder-stat-help').length, 4);
    q('trpg-builder-advanced').click();
    const lowered = Object.keys(origin.stats).find(k => origin.stats[k] > builder.min), raised = Object.keys(origin.stats).find(k => k !== lowered && origin.stats[k] < builder.max);
    q('trpg-stat-' + lowered + '-down').click();
    assert.equal(q('trpg-stat-points').dataset.left, '1');
    q('trpg-stat-' + raised + '-up').click();
    assert.equal(q('trpg-stat-points').dataset.left, '0');
    assert(q('trpg-stat-' + raised + '-up').disabled, 'no points left to spend');
    q('trpg-build-confirm').click();
    const pc = api.snapshot().pc;
    assert.equal(pc.name, origin.name); assert(!('look' in pc), 'the built character has no look');
    assert.equal(pc.stats[lowered], origin.stats[lowered] - 1); assert.equal(pc.stats[raised], origin.stats[raised] + 1);
    assert.equal(q('trpg-cover-pc-name').textContent, origin.name);
    const coverFace = root.querySelector('.trpg-cover-pc-face img');
    assert(coverFace, 'the cover shows a face');
    assert(!String(coverFace.src || '').includes('/ui/trpg/'), 'the cover shows the player\'s own portrait, not a look');
    q('trpg-start').click();
    assert(q('trpg-seat-pc-hajime').textContent.includes(origin.name), 'the seat shows the built character');
    assert(!root.textContent.includes('{pc}'), 'the name token never leaks to the screen');
    drain(); declare('listen'); roll(); q('trpg-settle').click(); drain(); interview();
    assert.equal(api.snapshot().checks[0].base, pc.stats[scenario.checks.listen.approaches[0].stat]);
    api.destroy();
  });
}

// Static cascade regression for the actual card and existing pocket-span rules.
// This is selector/media/container evidence, not a browser/computed-style or pixel test.
const stageCss = await readFile(new URL('../css/trpg-stage.css', import.meta.url), 'utf8');
function cardDeclarations(width, height) {
  const stack = [], rules = []; let start = 0;
  const css = stageCss.replace(/\/\*[\s\S]*?\*\//g, '');
  for (let i = 0; i < css.length; i++) {
    if (css[i] === '{') { stack.push(css.slice(start, i).trim()); start = i + 1; }
    else if (css[i] === '}') {
      const selector = stack.pop();
      if (selector && !selector.startsWith('@') &&
          (selector.endsWith(' .trpg-table-clue') || selector.endsWith(' .trpg-stage-pockets :is(small, span)'))) {
        const active = stack.every(context => {
          if (!context.startsWith('@')) return true;
          const query = context.startsWith('@media ') ? context.slice(7)
            : context.startsWith('@container game-window ') ? context.slice('@container game-window '.length) : null;
          assert(query, 'Unexpected conditional around card rules: ' + context);
          return query.split(/,|\s+or\s+/).some(part => {
          const constraints = [...part.matchAll(/\(max-(width|height):\s*(\d+)px\)/g)];
          assert(constraints.length, 'Unexpected size condition around card rules: ' + context);
          return constraints.every(([, axis, max]) => (axis === 'width' ? width : height) <= Number(max));
          });
        });
        if (active) {
          // :is(small,span) contributes one type selector, not both arguments.
          const simple = selector.replace(':is(small, span)', 'span');
          const specificity = [(simple.match(/#[\w-]+/g) || []).length,
            (simple.match(/\.[\w-]+/g) || []).length, (simple.match(/(?:^|\s)(?:small|span)(?=\s|$)/g) || []).length];
          rules.push({ specificity, declarations: Object.fromEntries(css.slice(start, i).split(';').filter(x => x.includes(':')).map(x => {
            const at = x.indexOf(':'); return [x.slice(0, at).trim(), x.slice(at + 1).trim()];
          })) });
        }
      }
      start = i + 1;
    }
  }
  assert(rules.length >= 2, 'Card and existing pocket rule must both participate');
  rules.sort((a, b) => { for (let i = 0; i < 3; i++) if (a.specificity[i] !== b.specificity[i]) return a.specificity[i] - b.specificity[i]; return 0; });
  return Object.assign({}, ...rules.map(r => r.declarations));
}
for (const [width, height, size] of [[1280, 720, '12px'], [1001, 720, '12px'], [1000, 720, '0'], [844, 390, '0'], [390, 844, '0']]) {
  test(`clue card cascade ${width}x${height}`, () => {
    const styles = cardDeclarations(width, height);
    assert.equal(styles.color, '#273d3a', 'Dark card text must beat inherited pocket text');
    assert.equal(styles['font-size'], size, 'Narrow card text must collapse without changing other pockets');
    assert.equal(styles.background, '#eaddbb');
  });
}

// Exercise the real preview resize callback and existing readiness predicate.
// No DOM layout/rendering: reflect the stage's portrait dimensions and scale.
test('seat rail measurement waits for preview resize outputs', async () => {
  const browserTest = await readFile(new URL('./browser/trpg_tabletop.mjs', import.meta.url), 'utf8');
  const seatLoop = browserTest.slice(browserTest.indexOf('// Adopted table presentation:'), browserTest.indexOf('// Reach the real preparation check'));
  assert.match(seatLoop, /await p\.setViewportSize\(\{width,height\}\);\s*await settledPreview\(p\);\s*const seats=/);
  assert.match(seatLoop, /assert\(seats\.visible&&seats\.inside,/);
  const previewSource = await readFile(new URL('../js/trpg/preview.js', import.meta.url), 'utf8');
  const listeners = {}, styles = new Map();
  const stage = { style: { setProperty: (k, v) => styles.set(k, v), getPropertyValue: k => styles.get(k), removeProperty: k => styles.delete(k) },
    dataset: {}, clientWidth: 640, get clientHeight() { return parseInt(styles.get('--stage-h'), 10); },
    getBoundingClientRect() {
      const k = Number(styles.get('--k')), width = this.clientWidth * k, left = (port.innerWidth - width) / 2;
      return { width, height: this.clientHeight * k, left, right: left + width };
    } };
  const port = vm.createContext({ URL, URLSearchParams, setTimeout() {},
    innerWidth: 390, innerHeight: 844, visualViewport: undefined,
    document: { documentElement: { dataset: {} }, getElementById: id => id === 'stage' ? stage : id === 'trpg-app' ? {} : null },
    // The preview fits with the game's shared core/stage-fit.js, which reads the window's size.
    window: { addEventListener: (event, fn) => { listeners[event] = fn; }, get innerWidth() { return port.innerWidth; },
      get innerHeight() { return port.innerHeight; }, get visualViewport() { return port.visualViewport; } },
    matchMedia: () => ({ matches: reducedMotion }), location: { href: 'https://example.invalid/remake/trpg-preview.html', search: '' }, history: { replaceState() {} } });
  const preview = new vm.SourceTextModule(previewSource, { context: port });
  const layout = new vm.SourceTextModule(await readFile(new URL('../js/trpg/preview-layout.js', import.meta.url), 'utf8'), { context: port });
  const stageFit = new vm.SourceTextModule(await readFile(new URL('../js/core/stage-fit.js', import.meta.url), 'utf8'), { context: port });
  const portraitMode = new vm.SourceTextModule(await readFile(new URL('../js/core/portrait-mode.js', import.meta.url), 'utf8'), { context: port });
  const stub = (name, fn = () => {}) => new vm.SyntheticModule([name], function () { this.setExport(name, fn); }, { context: port });
  let guardInstalls = 0;
  const imports = {
    './trial-redirect.js': new vm.SyntheticModule([], () => {}, { context: port }),
    './collection.js': stub('mountTrpgCollection', () => ({ loaded: true })),
    './preview-layout.js': layout,
    '../core/stage-fit.js': stageFit,
    './portrait-mode.js': portraitMode,
    '../core/side-area.js': stub('initSideArea'),
    '../core/rotate-guard.js': stub('installRotateGuard', () => { guardInstalls++; }),
    './portrait-layout.js': stub('mountPortraitTable'),
  };
  await preview.link(specifier => imports[specifier]);
  await preview.evaluate();
  assert.equal(guardInstalls, 1, 'the preview installs the portrait guard on startup');
  const { settledPreview } = await import('./browser/trpg_layout.mjs');
  let readiness;
  await settledPreview({ waitForFunction: async predicate => { readiness = predicate; } });
  const ready = () => vm.runInContext('(' + readiness.toString() + ')()', port);
  assert.equal(stage.dataset.portraitScene, 'trpg');
  assert.equal(Number(styles.get('--k')), 390 / 640);
  assert.equal(ready(), true);
  port.innerHeight = 740;
  assert.equal(ready(), false, 'the old stage height is stale even when the width stays the same');
  listeners.resize();
  assert.equal(stage.clientHeight, Math.round(740 * 640 / 390));
  assert.equal(ready(), true);
  port.innerWidth = 768; port.innerHeight = 1024;
  assert.equal(ready(), false, 'new viewport with old scale must not be measured');
  listeners.resize();
  assert.equal(Number(styles.get('--k')), 1024 * 39 / 66 / 640);
  assert(stage.clientHeight > stage.clientWidth);
  assert.equal(ready(), true);
});


for (const reduced of [true, false]) test('d20 roll once and settle once; reduced-motion=' + reduced, async () => {
  reducedMotion = reduced; timers.length = delays.length = tickers.length = 0;
  const { api, root, q, drain, declare } = mount(scenarios[0]); q('trpg-start').click(); drain(); declare('listen');
  const roll = q('trpg-roll'), click = roll.events.click[0];
  click({currentTarget:roll}); const pending = JSON.stringify(api.snapshot().pending);
  click({currentTarget:roll}); assert.equal(JSON.stringify(api.snapshot().pending), pending, 'Double click cannot roll twice');
  // The dice are thrown into the tray and bounce before they settle (2026-11-02: 650ms → 1050ms).
  assert.equal(delays.at(-1), reduced ? 40 : 1050);
  for (const tick of tickers) tick(); assert.equal(JSON.stringify(api.snapshot().pending), pending, 'Animation cannot update actual dice');
  timers.shift()();
  const values = root.querySelectorAll('.trpg-d20-value').map(n => Number(n.textContent));
  assert.deepEqual(values, Array.from(api.snapshot().pending.dice));
  const settle = q('trpg-settle').events.click[0]; settle(); settle();
  assert.equal(api.snapshot().checks.length, 1, 'Double callback cannot settle twice');
  api.destroy(); reducedMotion = true;
});

test('actual runTrpg public caller: pre-abort and in-flight abort return cancellation without completion', async () => {
  const entry = await load(new URL('../js/trpg/index.js', import.meta.url)); await entry.evaluate();
  const scenario = scenarios[0], host = new Dom(), signal = new AbortController(); let completed = 0;
  const manifest = { portraits: Object.fromEntries(scenario.cast.map(c => [c.id, {faces:['normal'],h:.7,b:.1,aspect:1}])) };
  const options = { resources: {scenario,characters:scenario.cast.map(c=>({id:c.id,name:c.id})),manifest}, signal:signal.signal,
    audio:{available:false,enabled:false,setTheme(){},play(){},silence(){}}, onComplete:()=>completed++ };
  const pending = entry.namespace.runTrpg(host, options); signal.abort(); signal.abort();
  assert.equal((await pending).cancelled, true); assert.equal(completed, 0);
  const again = await entry.namespace.runTrpg(new Dom(), options); assert.equal(again.cancelled,true); assert.equal(completed,0);
});

test('the shopkeeper tutorial plays on the cover, blocks the start until it ends, and can be replayed', async () => {
  const tutorial = JSON.parse(await readFile(new URL('../../data/dialogue/trpg_tutorial.json', import.meta.url), 'utf8'));
  for (const scenario of scenarios) {
    const host = new Dom();
    const manifest = { portraits: Object.fromEntries(scenario.cast.map(c => [c.id, { faces: ['normal'], h: .7, b: .1, aspect: 1 }])) };
    const audio = { enabled: false, available: true, setTheme() {}, play() {}, silence() {}, setEnabled() {} };
    let done = 0;
    const api = mod.namespace.mountTrpg(host, { scenario, characters: [], manifest, seed: 9, profileId: scenario.profiles[0].id, audio,
      tutorialLines: tutorial.lines, tutorial: true, onTutorialDone: () => done++ });
    const root = host.children[0];
    const q = id => { const node = root.querySelector('[data-test="' + id + '"]'); assert(node, id); return node; };
    assert.match(root.querySelector('.trpg-speaker-label').textContent, /^sai店長/, 'the shopkeeper speaks first');
    assert.equal(q('trpg-tutorial-panel').dataset.panel, 'welcome');
    q('trpg-start').click();
    assert.equal(api.snapshot().phase, 'cover', 'the story cannot start over the tutorial');
    const panels = new Set();
    for (let n = 0; !q('trpg-next').hidden; n++) {
      const panel = root.querySelector('[data-test="trpg-tutorial-panel"]'); if (panel) panels.add(panel.dataset.panel);
      assert(!root.querySelector('.trpg-speech').textContent.includes('{gm}'), 'the GM name is filled in');
      q('trpg-next').click(); assert(n < 40);
    }
    assert.equal(done, 1); assert.equal(panels.size, 8); assert.equal(root.querySelector('[data-test="trpg-tutorial-panel"]'), null);
    q('trpg-tutorial').click(); assert(!q('trpg-next').hidden, 'the cover button replays the tutorial');
    while (!q('trpg-next').hidden) q('trpg-next').click();
    assert.equal(done, 2);
    // Session zero: the companions announce the characters they made before the story begins.
    q('trpg-start').click();
    const said = [];
    for (let n = 0; n < 6; n++) { said.push(root.querySelector('.trpg-speech').textContent); q('trpg-next').click(); }
    for (const option of Object.values(api.snapshot().companions)) assert(option);
    const names = Object.keys(scenario.companionBuilds).map(seat => scenario.companionBuilds[seat][seat].find(o => o.id === api.snapshot().companions[seat]).name);
    assert(names.every(name => said.join('').includes(name)), 'each companion names their character: ' + said.join(' / '));
    assert(!said.join('').includes('{pc'), 'no name token leaks');
    api.destroy();
  }
});

test('each authored GM role uses the actor in costume and marks GMPC in the dock and log', async () => {
  const frames = JSON.parse(await readFile(new URL('../img/ui/trpg/costumes/frames.json', import.meta.url), 'utf8'));
  const costumeFrames = Object.fromEntries(frames.map(f => [`${f.scenario}/${f.character}/${f.role_id}`, f]));
  const manifest = JSON.parse(await readFile(new URL('../data/manifest.json', import.meta.url), 'utf8'));
  const cases = [
    ['regular_harbor', 'sai', '旅人オル', 'oru', { 漁師の親方: 'fisher' }],
    ['ordinary', 'hiyori', '旅人オル', 'oru', { 漁師の女親方: 'fisher' }],
    ['shark', 'samechan', '無線のミラ', 'mira', {}],
    ['leaf_mail', 'tsumugi', '郵便猫ミトン', 'mitten', { 灯台守のおばあさん: 'keeper', 遠い町の子: 'child', 屋根裏の絵描き: 'painter' }],
    ['apple_thief', 'adam', '執事ベルナール', 'bernard', { 怪盗ミルフィーユ: 'thief', 主人アルマン: 'armand' }],
    ['moonflower_encore', 'kuraudo', '家令ギルバート', 'gilbert', { 伯爵ヴァレリオ: 'valerio', 幽霊の客席: 'ghost' }, 'rei'],
    ['purikura_hero', 'sai', '写真屋のおじいさん', 'shopkeep', { 魔王プリズマ: 'prisma', 無表情ゴーレム: 'golem' }],
    ['mist_kingdom', 'sai', '霧の王', 'herald', { 侍従長ミルテ: 'mirute', 霧の王子ミナ: 'mina', 実況の伝令: 'messenger' }],
  ];
  const pres = await load(new URL('../js/trpg/presentation.js', import.meta.url)); await pres.evaluate();
  const { trpgLineKind, trpgRoleName, isTrpgReading } = pres.namespace;
  for (const [file, gm, role, costume, others, stem = gm] of cases) {
    const { pictureBook, ...scenario } = JSON.parse(await readFile(new URL(`../../data/dialogue/trpg_${file}.json`, import.meta.url), 'utf8'));
    const lines = scenario.dialogues.flatMap(block => block.lines);
    const spoken = lines.filter(l => trpgLineKind(l, gm) === 'npc').map(l => trpgRoleName(l.role)).filter(name => !isTrpgReading(name));
    assert.deepEqual(new Set(spoken), new Set([role, ...Object.keys(others)]), file);
    const find = name => lines.find(line => line.speaker === gm && trpgRoleName(line.role) === name);
    scenario.sessionZero = null;
    scenario.dialogues.find(block => block.dialogue_id === scenario.intro).lines = [
      find('GM／卓の会話'), ...Object.keys(others).map(find), find(role), find('GM／場面'),
    ];
    assert(scenario.dialogues.find(block => block.dialogue_id === scenario.intro).lines.every(Boolean));
    const { api, root, q } = mount(scenario, { costumeFrames, manifest });
    const art = () => root.querySelector('.trpg-speaker-art');
    const label = () => root.querySelector('.trpg-speaker-label').children.map(n => n.textContent);
    q('trpg-start').click();
    assert.deepEqual(label(), ['ゲームマスター', gm]);
    assert.equal(art().querySelector('.trpg-gm-badge').textContent, 'GM');
    q('trpg-next').click();
    for (const [other, outfit] of Object.entries(others)) {
      assert.deepEqual(label(), [other, 'GMPC ' + gm]);
      const image = art().querySelector('img');
      const frame = costumeFrames[`${scenario.id}/${gm}/${outfit}`];
      assert.equal(frame.file, `costumes/${scenario.id}/${stem}_${outfit}.webp`);
      assert(image.getAttribute('src').endsWith('/trpg/' + frame.file), image.getAttribute('src'));
      assert.equal(image.getAttribute('alt'), other);
      assert(image.style.width.endsWith('%'), other);
      q('trpg-next').click();
    }
    assert.deepEqual(label(), [role, 'GMPC ' + gm]);
    const img = art().querySelector('img');
    assert(img.getAttribute('src').endsWith(`/trpg/costumes/${scenario.id}/${stem}_${costume}.webp`));
    assert.equal(img.getAttribute('alt'), role);
    assert(img.style.width.endsWith('%'), 'the costume uses its measured face frame');
    q('trpg-next').click();
    assert.deepEqual(label(), ['ゲームマスター', gm]);
    assert.equal(art().children.length, 0);
    q('trpg-log').click();
    assert(root.querySelectorAll('.trpg-log-line').some(line => line.children[0].textContent === role + ' · GMPC ' + gm));
    api.destroy();
  }
});

test('all 24 NPC portraits render in .trpg-speaker-art without disturbing unpictured fallbacks, korochan, or asset preloading', async () => {
  const pres = await load(new URL('../js/trpg/presentation.js', import.meta.url)); await pres.evaluate();
  const { TRPG_NPC_BY_NAME, TRPG_NPC_IDS } = pres.namespace;
  assert.equal(Object.keys(TRPG_NPC_BY_NAME).length, 24);
  assert.equal(TRPG_NPC_IDS.size, 24);
  const custom = structuredClone(scenarios[0]);
  const gmActor = custom.cast.find(c => c.part === 'GM');
  const gm = gmActor.id;
  delete gmActor.costumeRole;
  delete gmActor.costumeSpeaker;
  delete gmActor.extraCostumes;
  custom.sessionZero = null;
  custom.listen = 'custom_mix';
  const expectedNames = Object.entries(TRPG_NPC_BY_NAME);
  custom.dialogues.find(d => d.dialogue_id === custom.intro).lines = [
    ...expectedNames.map(([label]) => ({ speaker: gm, role: label + '／物語', text: label + 'の台詞' })),
    { speaker: gm, role: '別名義', voice: 'oru', text: 'voice指定のNPC' },
    { speaker: gm, role: '主人アルマン／物語', text: '立ち絵のない人物' },
    { speaker: gm, role: '予告状／物語', text: '紙の読み物' },
    { speaker: 'samechan', role: 'コロちゃん／卓の会話', voice: 'korochan', text: 'コロちゃん腹話術' },
    { speaker: gm, role: 'GM／場面', text: '場面の語り' },
    { speaker: 'hajime', role: '{pc}／物語', text: 'PCの台詞' },
  ];
  custom.dialogues.push({ dialogue_id: 'custom_mix', lines: [{ speaker: gm, role: '旅人オル', text: '終わり' }] });
  const { api, root, q } = mount(custom);
  const art = () => root.querySelector('.trpg-speaker-art');
  const label = () => root.querySelector('.trpg-speaker-label').children.map(n => n.textContent);
  q('trpg-start').click();
  for (const [npcName, npcId] of expectedNames) {
    assert.equal(root.dataset.kind, 'npc');
    assert.deepEqual(label(), [npcName, 'GMPC ' + gm]);
    assert.equal(art().dataset.portrait, 'npc');
    const img = art().querySelector('img');
    assert(img, npcName + ' renders an <img>');
    assert.equal(img.getAttribute('alt'), npcName);
    assert.match(img.getAttribute('src'), new RegExp('/img/ui/trpg/npc/' + npcId + '\\.webp$'));
    q('trpg-next').click();
  }
  // voice fallback resolves an NPC portrait when role lacks a mapped name
  assert.equal(art().dataset.portrait, 'npc');
  assert.match(art().querySelector('img').getAttribute('src'), /\/img\/ui\/trpg\/npc\/oru\.webp$/);
  q('trpg-next').click();
  // unpictured person NPC keeps silhouette fallback and clears data-portrait
  assert.equal(art().dataset.portrait, undefined);
  assert.equal(art().querySelectorAll('img').length, 0);
  assert.equal(art().querySelector('.trpg-npc-figure').dataset.shape, 'person');
  assert.deepEqual(label(), ['主人アルマン', 'GMPC ' + gm]);
  q('trpg-next').click();
  // paper NPC keeps paper fallback and clears data-portrait
  assert.equal(art().dataset.portrait, undefined);
  assert.equal(art().querySelector('.trpg-npc-figure').dataset.shape, 'paper');
  assert.deepEqual(label(), ['予告状', 'ゲームマスター ' + gm]);
  q('trpg-next').click();
  // samechan korochan line keeps コロちゃん behavior unchanged
  assert.equal(root.dataset.kind, 'table');
  assert.equal(label()[0], 'コロちゃん');
  assert.equal(art().dataset.portrait, undefined);
  assert.equal(art().querySelectorAll('img').length, 1);
  assert.doesNotMatch(art().querySelector('img').getAttribute('src'), /\/img\/ui\/trpg\/npc\//);
  q('trpg-next').click();
  // narration keeps art empty and clears data-portrait
  assert.equal(root.dataset.kind, 'narration');
  assert.equal(art().dataset.portrait, undefined);
  assert.equal(art().children.length, 0);
  q('trpg-next').click();
  // pc keeps player costume and clears data-portrait
  assert.equal(root.dataset.kind, 'pc');
  assert.equal(art().dataset.portrait, undefined);
  assert.equal(art().querySelectorAll('img').length, 1);
  // drain to idle and ensure data-portrait is absent in idle too
  while (!q('trpg-next').hidden) q('trpg-next').click();
  q('trpg-declare-back').click();
  assert.equal(root.dataset.layer, 'idle');
  assert.equal(art().dataset.portrait, undefined);
  api.destroy();

  // Only scenarios without a GM costume use the standalone NPC portraits.
  const preloaded = [];
  const prevImage = context.Image;
  context.Image = class {
    set src(v) { preloaded.push(v); queueMicrotask(() => this.onload?.()); }
    decode() { return Promise.resolve(); }
  };
  try {
    const entry = await load(new URL('../js/trpg/index.js', import.meta.url)); await entry.evaluate();
    const s0 = scenarios[0];
    const manifest = { portraits: Object.fromEntries(s0.cast.map(c => [c.id, { faces: ['normal'], h: .7, b: .1, aspect: 1 }])) };
    const resources = { characters: s0.cast.map(c => ({ id: c.id, name: c.id })), manifest, tableTalk: {}, tutorialLines: [] };
    await entry.namespace.preloadTrpgAssets(resources, s0);
    assert(preloaded.some(u => u.endsWith('/costumes/ordinary-cup/hiyori_oru.webp')));
    assert(preloaded.some(u => u.endsWith('/costumes/ordinary-cup/hiyori_fisher.webp')));
    assert(!preloaded.some(u => u.includes('/trpg/npc/')));
    await entry.namespace.preloadTrpgAssets(resources, custom);
    for (const id of TRPG_NPC_IDS) assert(preloaded.some(u => u.endsWith(`/trpg/npc/${id}.webp`)), id);
  } finally { context.Image = prevImage; }
});

test('speaker dock aligns expressions and role costumes consistently across scenes and aliased scenarios', async () => {
  const framesList = JSON.parse(await readFile(new URL('../img/ui/trpg/costumes/frames.json', import.meta.url), 'utf8'));
  const costumeFrames = Object.fromEntries(framesList.map(f => [`${f.scenario}/${f.character}/${f.role_id}`, f]));
  // 常連卓は元の本の衣装を借りる（regular-harbor → ordinary-cup）
  const { pictureBook, ...harbor } = JSON.parse(await readFile(new URL('../../data/dialogue/trpg_regular_harbor.json', import.meta.url), 'utf8'));
  const mounted = mount(harbor, { costumeFrames }), { api, root, q } = mounted;
  let enteredStory = false;
  const seen = new Set();
  q('trpg-start').click();
  for (let n = 0; !q('trpg-next').hidden; n++) {
    assert(n < 120);
    const kind = root.dataset.kind;
    if (kind !== 'table') enteredStory = true;
    const seat = root.querySelector('[data-speaker="hajime"]').querySelector('img');
    const src = seat.getAttribute('src');
    if (enteredStory) {
      assert.match(src, /costumes\/ordinary-cup\/hajime_\w+\.webp$/);
      const regular = root.querySelector('[data-speaker="regulara"]');
      assert.equal(regular.querySelector('.trpg-missing-costume'), null);
      assert.match(regular.querySelector('img').getAttribute('src'), /costumes\/ordinary-cup\/regulara_\w+\.webp$/);
    } else {
      assert.doesNotMatch(src, /costumes/);
    }
    const art = root.querySelector('.trpg-speaker-art');
    const active = root.querySelectorAll('[data-speaker]').find(node => node.classList.contains('active'));
    if (active?.dataset.speaker === 'hajime' && (kind === 'pc' || kind === 'table')) {
      const img = art.querySelector('img');
      if (enteredStory) assert.equal(img.getAttribute('src'), src);
      assert.equal(img.style.top, enteredStory ? '40%' : '35%');
      assert.match(img.style.width, /%$/);
      assert.match(img.style.transform, /^translate\(/);
      seen.add(enteredStory ? kind : 'prologue');
    }
    q('trpg-next').click();
  }
  assert.deepEqual([...seen].sort(), ['pc', 'prologue', 'table']);
  api.destroy();
});

test('check result cut-in marks cutin state to lower/hide standing portrait and restores cleanly on completion or early cancel', async () => {
  const framesList = JSON.parse(await readFile(new URL('../img/ui/trpg/costumes/frames.json', import.meta.url), 'utf8'));
  const costumeFrames = Object.fromEntries(framesList.map(f => [`${f.scenario}/${f.character}/${f.role_id}`, f]));
  reducedMotion = false;
  Dom.prototype.animate = () => ({ cancel() {}, finished: Promise.resolve() });
  try {
    timers.length = 0; delays.length = 0;
    const mounted = mount(scenarios[0], { costumeFrames }), { api, root, q, drain, declare, roll } = mounted;
    q('trpg-start').click(); drain(); declare('listen');
    while (timers.length) timers.shift()();
    roll();
    while (timers.length) timers.shift()();
    // 劇場を出せる時は、振り直せる出目なら劇場の中で「振り直す？」を選ぶ（横の本編も既定）。ここでは振り直さずに結果の窓へ
    root.querySelector('[data-test="trpg-show-keep"]')?.click();
    q('trpg-settle').click();

    assert.equal(root.dataset.cutin, 'true', 'cutin dataset flag is active while trpg-cutin is shown');
    assert.ok(root.querySelector('.trpg-cutin'), 'trpg-cutin node is mounted in fx layer');
    assert.ok(root.querySelector('.trpg-dock')?.querySelector('.trpg-speaker-art'), 'dock speaker-art container stays intact in DOM');

    assert.ok(timers.length > 0, 'cut-in schedules its cleanup timer');
    while (timers.length) timers.shift()();
    assert.equal(root.dataset.cutin, undefined, 'cutin dataset flag clears once cut-in finishes');
    assert.equal(root.querySelector('.trpg-cutin'), null, 'trpg-cutin is removed after timeout');

    // Verify destroy() on mounted table also cancels an active cut-in and clears dataset.cutin.
    const fxMod = await load(new URL('../js/trpg/stage-fx.js', import.meta.url)); await fxMod.evaluate();
    const cutinFx = fxMod.namespace.playResultCut(root, { label: '成功！', grade: 'success' });
    assert.equal(root.dataset.cutin, 'true');
    cutinFx.cancel();
    assert.equal(root.dataset.cutin, undefined, 'cancelling cut-in restores portrait visibility immediately');

    const standaloneRoot = new Dom('section');
    const hostRoot = new Dom('div'); hostRoot.append(standaloneRoot);
    const fxA = fxMod.namespace.playResultCut(standaloneRoot, { label: '成功！', grade: 'success' });
    const fxB = fxMod.namespace.playResultCut(standaloneRoot, { label: 'クリティカル！', special: 'critical' });
    assert.equal(standaloneRoot.dataset.cutin, 'true');
    fxA.cancel();
    assert.equal(standaloneRoot.dataset.cutin, 'true', 'stays hidden while a second cut-in remains active');
    fxB.cancel();
    assert.equal(standaloneRoot.dataset.cutin, undefined, 'restores once all cut-ins cancel');
    api.destroy();
  } finally {
    delete Dom.prototype.animate;
    reducedMotion = true;
  }
});

test('Hiyori’s expressive GM dialogue resolves the matching crop, while her seat uses normal', async () => {
  const manifest = JSON.parse(await readFile(new URL('../data/manifest.json', import.meta.url), 'utf8'));
  const { api, root, q } = mount(scenarios[0], { manifest });
  try {
    q('trpg-start').click();
    for (let i = 0; i < 85 && !q('trpg-next').hidden; i++) {
      const dock = root.querySelector('.trpg-speaker-art').querySelector('img');
      if (dock?.getAttribute('src')?.endsWith('chr_hiyori_smile.webp')) {
        const seat = root.querySelector('[data-speaker="hiyori"]').querySelector('img');
        assert.match(seat.getAttribute('src'), /chr_hiyori_normal\.webp$/);
        const crops = (await load(new URL('../js/trpg/face-crops.js', import.meta.url))).namespace;
        for (const [img, expression] of [[seat, 'normal'], [dock, 'smile']]) {
          const expected = img === seat ? crops.faceIconStyle('hiyori', 'new', manifest, expression)
            : (await load(new URL('../js/trpg/presentation.js', import.meta.url))).namespace.portraitBoxStyle(manifest, 'hiyori', { face: expression, fitStandingPortrait: true });
          assert.equal(img.style.width, expected.width);
          assert.equal(img.style.transform, expected.transform);
        }
        return;
      }
      q('trpg-next').click();
    }
    assert.fail('expected an actual smiling Hiyori GM line');
  } finally { api.destroy(); }
});

test('incarnation shows each seated player and GM once and finishes or skips without advancing the story', () => {
  const originalMotion = reducedMotion;
  let animated = [];
  Dom.prototype.animate = function(frames) {
    animated.push({ node: this, frames });
    return { cancel() {}, finished: Promise.resolve() };
  };
  const startFx = mounted => {
    mounted.q('trpg-start').click();
    for (let n = 0; !mounted.root.querySelector('.trpg-incarnate'); n++) {
      assert(n < 60);
      mounted.q('trpg-next').click();
    }
    return mounted.root.querySelector('.trpg-incarnate');
  };
  const resetTimers = () => { timers.length = 0; delays.length = 0; };
  try {
    for (const setting of ['normal', 'system', 'game']) {
      for (const action of ['finish', 'skip', 'leave']) {
        resetTimers(); animated = [];
        reducedMotion = setting === 'system';
        documentPort.body = new Dom('body');
        if (setting === 'game') documentPort.body.classList.add('reduce-shake');
        const mounted = mount(scenarios[0]);
        try {
          const { root, q, api } = mounted;
          const effect = startFx(mounted);
          const cards = effect.querySelectorAll('.trpg-incarnate-card');
          assert.equal(cards.length, scenarios[0].cast.length);
          const gmCard = cards.at(-1);
          assert.equal(gmCard.querySelector('.front').querySelector('strong').textContent, 'GM hiyori');
          assert.equal(gmCard.querySelector('.back').querySelector('strong').textContent, '旅人オル');
          assert(cards.every(card => !card.dataset.side));
          const moving = animated.some(a => cards.includes(a.node) && a.frames.some(f => f.transform));
          assert.equal(moving, setting === 'normal');
          const beams = effect.querySelectorAll('.trpg-incarnate-streak');
          assert.equal(beams.length, cards.length);
          assert.equal(animated.filter(a => beams.includes(a.node)).length, setting === 'normal' ? cards.length : 0);
          assert.equal(animated.some(a => a.node === effect.querySelector('.trpg-incarnate-lights')), setting === 'normal');
          const line = root.querySelector('.trpg-speech').querySelector('p').textContent;
          const snapshot = JSON.stringify(api.snapshot());
          if (action === 'skip') {
            const skip = q('trpg-incarnate-skip');
            skip.focus(); skip.click(); skip.click();
            assert.equal(documentPort.activeElement, q('trpg-next'));
          }
          if (action === 'leave') api.destroy();
          const callbacks = timers.map((fn, i) => ({ fn, delay: delays[i] })).sort((a, b) => a.delay - b.delay);
          for (const { fn } of callbacks) fn();
          assert.equal(root.querySelector('.trpg-incarnate'), null);
          assert.equal(root.querySelector('.trpg-incarnate-skip'), null);
          assert(cards.every(c => action === 'finish' ? c.dataset.side === 'back' : !c.dataset.side));
          if (action !== 'leave') {
            assert.equal(JSON.stringify(api.snapshot()), snapshot);
            assert.equal(root.querySelector('.trpg-speech').querySelector('p').textContent, line);
            q('trpg-next').click();
            assert.notEqual(root.querySelector('.trpg-speech').querySelector('p').textContent, line);
          }
        } finally { mounted.api.destroy(); }
      }
    }
    const restored = mount(scenarios[0], { resume: { actions: [['start']] } });
    try {
      assert.equal(restored.api.snapshot().phase, 'listen');
      assert.equal(restored.root.querySelector('.trpg-incarnate'), null);
      restored.q('trpg-listen-open').click();
      restored.declare('listen');
      assert.equal(restored.root.querySelector('.trpg-incarnate'), null);
    } finally { restored.api.destroy(); }
  } finally {
    delete Dom.prototype.animate; delete documentPort.body;
    reducedMotion = originalMotion; resetTimers();
  }
});

const pictureBookScenario = {
  ...scenarios[0],
  presentation: { ...scenarios[0].presentation, backdrop: "linear-gradient(#33474b, #152124)" },
  pictureBook: { pages: [1, 2, 3, 4].map(i => ({
    image: `../../img/ui/trpg/picturebook/test/page-${i}.webp`, alt: `絵 ${i}`, text: `文 ${i}。`,
  })) },
};
const flush = () => new Promise(resolve => setImmediate(resolve));

test('dialogue warms two upcoming portraits and reuses a repeated speaker image', t => {
  const images = [], previousImage = context.Image;
  context.Image = class {
    set src(url) { this.url = url; images.push(this); }
    decode() { return Promise.resolve(); }
    removeAttribute(name) { assert.equal(name, 'src'); this.cancelled = true; }
  };
  t.after(() => { context.Image = previousImage; });
  const base = scenarios[0];
  const scenario = { ...base, sessionZero: null, intro: 'warmup-test', dialogues: [...base.dialogues, {
    dialogue_id: 'warmup-test', lines: [
      { speaker: 'hiyori', text: 'はじめよう。' },
      { speaker: 'adam', text: 'よろしく。' },
      { speaker: 'tsumugi', text: '楽しみ。' },
      { speaker: 'adam', face: 'smile', text: '僕も。' },
      { speaker: 'adam', face: 'smile', text: 'さあ行こう。' },
    ],
  }] };
  const manifest = { portraits: Object.fromEntries(base.cast.map(({ id }) => [id, { faces: ['normal', 'smile'] }])) };
  const { api, q, root } = mount(scenario, { manifest });
  t.after(() => api.destroy());
  const requested = () => images.map(img => img.url.split('/').at(-1));
  assert.deepEqual(requested(), []);
  q('trpg-start').click();
  assert.deepEqual(requested(), ['chr_adam_normal.png', 'chr_tsumugi_normal.png']);
  q('trpg-next').click();
  assert.deepEqual(requested(), ['chr_adam_normal.png', 'chr_tsumugi_normal.png', 'chr_adam_smile.png']);
  q('trpg-next').click();
  q('trpg-next').click();
  const speakerImage = root.querySelector('.trpg-speaker-art').firstChild;
  q('trpg-next').click();
  assert.equal(root.querySelector('.trpg-speaker-art').firstChild, speakerImage);
  assert.equal(requested().filter(name => name === 'chr_adam_smile.png').length, 1);
  api.destroy();
  assert(images.every(img => img.cancelled));
});

test('the image bank keeps the shown picture until its replacement has arrived, and limits background loading', async t => {
  const images = [], previousImage = context.Image;
  context.Image = class {
    constructor() { images.push(this); this.arrived = new Promise(resolve => { this.arrive = () => { this.onload(); resolve(); }; }); }
    decode() { return this.arrived; }
    removeAttribute() { this.cancelled = true; }
  };
  t.after(() => { context.Image = previousImage; });
  const { createImageBank } = (await load(new URL('../js/trpg/image-bank.js', import.meta.url))).namespace;
  const sources = () => images.map(img => img.src);
  const bank = createImageBank({ lanes: 2, saveData: () => false });
  const shown = documentPort.createElement('img'); shown.setAttribute('src', 'a');
  let dressed = 0;
  bank.swap(shown, 'b', () => { dressed++; });
  assert.equal(shown.getAttribute('src'), 'a', 'the old expression stays while the new one loads');
  images[0].arrive(); await flush();
  assert.equal(shown.getAttribute('src'), 'b'); assert.equal(dressed, 1);
  // 続けて送った時は、最後に頼んだ表情だけを出す。
  bank.swap(shown, 'c'); bank.swap(shown, 'd');
  images[2].arrive(); images[1].arrive(); await flush();
  assert.equal(shown.getAttribute('src'), 'd');
  const waiting = bank.picture({ src: 'e' });
  assert.equal(waiting.dataset.arriving, 'true'); assert.equal(sources().includes('e'), false, 'the element itself loads its picture');
  assert.equal(bank.picture({ src: 'd' }).dataset.arriving, undefined);
  assert.equal(bank.picture({ src: 'd' }).getAttribute('decoding'), 'sync');
  bank.warm(['f', 'g', 'h', 'd']);
  assert.deepEqual(sources().slice(3), ['f', 'g'], 'two at a time, never an owned picture');
  images[3].arrive(); await flush();
  assert.deepEqual(sources().slice(3), ['f', 'g', 'h']);
  bank.rest();
  assert.deepEqual(images.filter(img => img.cancelled).map(img => img.src), ['g', 'h'], 'leaving a table drops only unfinished pictures');
  assert(bank.ready('f') && !bank.ready('g'));
  bank.close(); assert(images.every(img => img.cancelled));
  createImageBank({ saveData: () => true }).warm(['z']);
  assert.equal(sources().includes('z'), false);
});

test('a failed picture keeps the shown one and is asked for again, and leaving a table frees the loading lanes', async t => {
  const images = [], previousImage = context.Image;
  context.Image = class {
    constructor() { images.push(this); this.settled = new Promise((resolve, reject) => { this.arrive = () => { this.onload(); resolve(); }; this.fail = () => { this.onload(); reject(Error('decode')); }; }); this.settled.catch(() => {}); }
    decode() { return this.settled; }
    removeAttribute() { this.cancelled = true; }
  };
  t.after(() => { context.Image = previousImage; });
  const { createImageBank } = (await load(new URL('../js/trpg/image-bank.js', import.meta.url))).namespace;
  const bank = createImageBank({ lanes: 2, saveData: () => false });
  const shown = documentPort.createElement('img'); shown.setAttribute('src', 'a');
  let dressed = 0;
  const ask = () => bank.swap(shown, 'b', () => { dressed++; });
  ask(); images[0].fail(); await flush();
  assert.equal(shown.getAttribute('src'), 'a', 'a picture that cannot be decoded never replaces the shown one');
  assert.equal(dressed, 0); assert(!bank.ready('b'));
  ask(); assert.equal(images.length, 2, 'the same picture is requested again');
  images[1].arrive(); await flush();
  assert.equal(shown.getAttribute('src'), 'b'); assert.equal(dressed, 1);
  // 卓を片付けると、読みかけの絵には load も error も来ない。それでも本棚で先読みを続けられる。
  bank.warm(['c', 'd', 'e']);
  assert.deepEqual(images.slice(2).map(img => img.src), ['c', 'd']);
  bank.rest(); await flush();
  bank.warm(['f', 'c', 'g']);
  assert.deepEqual(images.slice(4).map(img => img.src), ['f', 'c'], 'both lanes are free again');
  images[4].arrive(); await flush();
  assert.equal(images.at(-1).src, 'g');
  bank.close();
});

test('scene changes reuse the painted room and the seats instead of drawing them again', () => {
  const { api, root, q, drain, declare, roll } = mount(scenarios[0]);
  q('trpg-start').click(); drain();
  const room = () => root.querySelector('.trpg-room').querySelector('img');
  const seats = () => [...root.querySelector('.trpg-table').children];
  const [picture, people] = [room(), seats()];
  const ability = () => root.querySelector('.trpg-table').querySelectorAll('.trpg-seat-ability').map(n => n.textContent);
  assert(ability().every(text => text === '札 未使用'));
  declare('listen'); const helper = scenarios[0].checks.listen.helper;
  if (helper) q('trpg-support-' + helper).checked = true;
  roll(); q('trpg-settle').click(); drain();
  assert.equal(room(), picture); seats().forEach((seat, i) => assert.equal(seat, people[i]));
  if (helper) assert.equal(ability().filter(text => text === '札 使用済').length, 1, 'a kept seat still shows its spent card');
  api.destroy();
});

test('picture book waits for decode, preloads one page, and turns, returns and skips before the unchanged opening', async t => {
  const fetched = [], marks = [], themes = [];
  let finishFirst;
  decodeImage = image => {
    const page = /page-(\d)/.exec(image.src)?.[1];
    fetched.push(page);
    if (page === '1') return new Promise(resolve => { finishFirst = resolve; });
    if (page === '2') return Promise.reject(new Error('failed image'));
    return Promise.resolve();
  };
  const direct = mount(scenarios[0]);
  const { api, root, q, drain } = mount(pictureBookScenario, { onBookmark: mark => marks.push(mark), audio: {
    setTheme: theme => themes.push(theme), silence: () => themes.push('silenced'),
  } });
  t.after(() => { api.destroy(); direct.api.destroy(); decodeImage = () => Promise.resolve(); });
  const before = JSON.stringify(api.snapshot());
  const originalStart = q('trpg-start');
  assert.deepEqual(fetched, [], 'cover does not request picture book illustrations');
  originalStart.click();
  originalStart.click();
  const book = q('trpg-picturebook');
  const number = q('trpg-picturebook-number');
  const read = q('trpg-picturebook-page');
  const skip = q('trpg-picturebook-skip');
  const back = q('trpg-picturebook-back');
  const next = q('trpg-picturebook-next');
  const currentArt = () => book.querySelector('.trpg-picturebook-image');
  const input = (type, attrs) => book.events[type][0]({ target: book, preventDefault() {}, stopPropagation() {}, ...attrs });
  book.getBoundingClientRect = () => ({ left: 0, width: 1280 });
  assert.equal(root.dataset.phase, 'picturebook');
  assert.equal(book.dataset.motion, 'reduce');
  assert.equal(book.dataset.ready, 'false');
  assert.equal(read.textContent, '');
  assert.equal(next.disabled, true);
  assert.equal(skip.disabled, false);
  assert.deepEqual(fetched, ['1']);
  assert(originalStart.closest('.trpg-cover').inert);
  finishFirst();
  await flush();
  assert.equal(book.dataset.ready, 'true');
  assert.equal(number.textContent, '1/4');
  assert.equal(currentArt().getAttribute('alt'), '絵 1');
  assert.deepEqual(fetched, ['1', '2']);
  assert(back.disabled);
  input('click', { clientX: 600 });
  input('keydown', { key: 'Enter' });
  assert.equal(number.textContent, '1/4', 'inputs carried over from cover are ignored');

  now += 300;
  input('keydown', { key: 'Enter', repeat: true });
  assert.equal(number.textContent, '1/4', 'holding Enter does not turn');
  input('keydown', { key: 'Enter' });
  await flush();
  assert.equal(number.textContent, '2/4');
  assert.equal(currentArt(), null);
  assert.equal(read.textContent, '文 2。');
  assert.equal(book.style.background, pictureBookScenario.presentation.backdrop);
  assert.deepEqual(fetched, ['1', '2', '3']);

  back.click();
  await flush();
  assert.equal(number.textContent, '1/4');
  now += 300;
  input('keydown', { key: ' ' });
  await flush();
  assert.equal(number.textContent, '2/4');
  now += 300;
  input('click', { clientX: 600 });
  await flush();
  assert.equal(number.textContent, '3/4');
  assert.deepEqual(fetched, ['1', '2', '3', '4']);
  now += 300;
  input('click', { clientX: 20 });
  await flush();
  assert.equal(number.textContent, '2/4');
  skip.click();
  await flush();
  assert.equal(number.textContent, '4/4');
  assert.equal(next.textContent, '物語へ入る');
  assert.equal(JSON.stringify(api.snapshot()), before);
  assert.deepEqual(marks, []);
  assert.deepEqual(themes, [pictureBookScenario.presentation.theme]);

  next.click();
  await flush();
  direct.q('trpg-start').click();
  assert.equal(root.querySelector('.trpg-picturebook'), null);
  assert.equal(root.dataset.phase, 'listen');
  assert.equal(direct.root.querySelector('.trpg-picturebook'), null);
  assert.equal(root.querySelector('.trpg-speech').textContent, direct.root.querySelector('.trpg-speech').textContent);
  assert.equal(JSON.stringify(api.snapshot()), JSON.stringify(direct.api.snapshot()));
  drain();
  assert.deepEqual(JSON.parse(JSON.stringify(marks[0].actions)), [['start']]);
});

test('a stalled illustration cannot trap the reader and late art only appears on its own page', async t => {
  const delayed = [];
  decodeImage = () => new Promise(resolve => delayed.push(resolve));
  const { api, q } = mount(pictureBookScenario);
  t.after(() => { api.destroy(); decodeImage = () => Promise.resolve(); });
  timers.length = delays.length = 0;
  q('trpg-start').click();
  const book = q('trpg-picturebook'), next = q('trpg-picturebook-next');
  const caption = q('trpg-picturebook-page');
  const art = () => book.querySelector('.trpg-picturebook-image')?.getAttribute('alt');
  assert.equal(next.disabled, true);
  timers[delays.indexOf(1500)]();
  assert.equal(caption.textContent, '文 1。');
  assert.equal(next.disabled, false);
  assert.equal(art(), undefined);
  delayed[0](); await flush();
  assert.equal(art(), '絵 1', 'the current illustration still appears after a delay');
  next.click();
  timers[delays.lastIndexOf(1500)]();
  assert.equal(caption.textContent, '文 2。');
  assert.equal(art(), undefined, 'the previous illustration is not shown with new text');
  next.click();
  delayed[2](); await flush();
  delayed[1](); await flush();
  assert.equal(caption.textContent, '文 3。');
  assert.equal(art(), '絵 3', 'a late page cannot replace the current illustration');
  q('trpg-picturebook-back').click(); await flush();
  assert.equal(art(), '絵 2');
});

test('picture book switches artwork with the page shape and falls back after a portrait decode failure', async t => {
  const fetched = [];
  let resize, disconnected = false;
  context.ResizeObserver = class {
    constructor(onResize) { resize = onResize; }
    observe() {}
    disconnect() { disconnected = true; }
  };
  decodeImage = ({ src }) => {
    const image = src.split('/').at(-1);
    fetched.push(image);
    return image === 'page-2-portrait.webp' ? Promise.reject(new Error('failed portrait')) : Promise.resolve();
  };
  const scenario = { ...pictureBookScenario, pictureBook: { pages: pictureBookScenario.pictureBook.pages.map(page => ({
    ...page, portraitImage: page.image.replace('.webp', '-portrait.webp'),
  })) } };
  const { api, q } = mount(scenario);
  t.after(() => { api.destroy(); delete context.ResizeObserver; decodeImage = () => Promise.resolve(); });
  q('trpg-start').click();
  const book = q('trpg-picturebook'), next = q('trpg-picturebook-next');
  const art = () => book.querySelector('.trpg-picturebook-image').src.split('/').at(-1);
  book.clientWidth = 640; book.clientHeight = 1100;
  resize();
  await flush();
  assert.equal(book.dataset.layout, 'portrait');
  assert.equal(art(), 'page-1-portrait.webp');
  assert.equal(q('trpg-picturebook-page').textContent, '文 1。');
  next.click();
  await flush();
  assert.equal(art(), 'page-2.webp');
  assert.equal(q('trpg-picturebook-number').textContent, '2/4');
  assert(fetched.includes('page-2-portrait.webp'));
  book.clientWidth = 1280; book.clientHeight = 720;
  resize();
  await flush();
  assert.equal(book.dataset.layout, 'landscape');
  assert.equal(q('trpg-picturebook-number').textContent, '2/4');
  q('trpg-picturebook-back').click();
  await flush();
  assert.equal(art(), 'page-1.webp');
  assert.equal(fetched.filter(src => src === 'page-1.webp').length, 1);
  api.destroy();
  assert(disconnected);
});

test('a bookmark bypasses the picture book and disposing a fresh prologue cancels the pending page', async t => {
  const fetched = [];
  let finishFirst;
  decodeImage = image => {
    fetched.push(image.src);
    return new Promise(resolve => { finishFirst = resolve; });
  };
  const restored = mount(pictureBookScenario, { resume: { actions: [['start']] } });
  const fresh = mount(pictureBookScenario);
  t.after(() => { restored.api.destroy(); fresh.api.destroy(); decodeImage = () => Promise.resolve(); });
  assert.equal(restored.api.snapshot().phase, 'listen');
  assert.equal(restored.root.querySelector('.trpg-picturebook'), null);
  assert.deepEqual(fetched, []);

  fresh.q('trpg-start').click();
  assert.equal(fetched.length, 1);
  fresh.api.destroy();
  finishFirst();
  await flush();
  assert.equal(fresh.root.querySelector('.trpg-picturebook'), null);
  assert.equal(fresh.api.snapshot().phase, 'cover');
  assert.equal(fetched.length, 1);
});
