// 本番LIME・恋人モジュールをVMで読み、受信/返信/予約/再案内を実際のボタン経由で検証する。
// node --experimental-vm-modules remake/test/lime_consistency.mjs
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import vm from "node:vm";
import { clamp } from "../js/core/util.js";
import { wrapPhrases } from "../js/core/phrase-wrap.js";
import { MAX_MONEY } from "../js/core/rules.js";
import { STAT_JA, hasAffinity } from "../js/core/state.js";
import { chapterDay, chapterDaysLeft, departurePrep, relationshipElapsedDay } from "../js/core/chapter-clock.js";
import { chapterFeatureEnabled } from "../js/core/chapter-features.js";
import { TOKYO_FREE_TIMES_V3 } from "../js/core/tokyo-clock.js";
import { CH5_LIME_MILESTONES, CH5_PROLOGUE, chapterFiveLimeDue } from "../js/chapters/ch5-progress.js";
const root = new URL("../", import.meta.url);
const dataRoot = new URL("../../", import.meta.url);
const limeData = JSON.parse(await fs.readFile(new URL("data/lime_messages.json", dataRoot), "utf8"));
const db = { lime: limeData.messages, limeTemplates: limeData.templates, lover: {}, dialogues: {} };
const legacyScheduledSource = (function legacyScheduledInvitation(m, opts = {}) {
  const holidayOnly = m.private_schedule === "holiday_or_temporary";
  if (!holidayOnly && m.private_schedule !== "holiday_or_after_close") return m;
  const day = opts.day ?? state.day;
  const schedule = holidayOnly
    ? { time_slot: "noon", ...(day % 7 === m.closed_on ? { closed_on: m.closed_on } : { temporary_closed: true }) }
    : dateSchedule(m.sender, { ...opts, allowTemporaryClosure: importantInvite(m) });
  if (!schedule) return null;
  const daytime = schedule.time_slot === "noon";
  const context = schedule.temporary_closed ? "今日は臨時のお休みだから 午後"
    : daytime ? "今日はお店がお休みだから 午後" : "今日 仕事を終えたあと";
  const when = daytime ? "午後" : "仕事のあと"; // 返事のボタン「{privateWhen} 会おう（行動を1回使う）」が1行に収まる長さ
  const render = (value) => String(value).replaceAll("{privateContext}", context).replaceAll("{privateWhen}", when);
  // DBの雛形を変更せず、その日の受信トークへ解決済みの時刻を保存する。
  const resolved = { ...m, ...schedule, after_close: !!schedule.after_close };
  if (schedule.closed_on == null) delete resolved.closed_on;
  resolved.messages = (m.messages || []).map((line) => typeof line === "string" ? render(line) : typeof line?.text === "string" ? { ...line, text: render(line.text) } : { ...line });
  if (schedule.temporary_closed && !JSON.stringify(m.messages).includes("{privateContext}")) {
    const text = { naru: "今日は店を臨時で閉めたから 午後ちょっと付き合えよ",
      adam: "今日は店を臨時で休む 午後 共に出かけよう",
      minto: "今日は臨時でお店を休みにしたの 午後 会えたら嬉しいな" }[m.sender]
      || "今日は臨時のお休み 午後 会えたらうれしいな";
    resolved.messages.unshift({ sender: m.sender, text });
  }
  if (m.reminder_text) resolved.reminder_text = render(m.reminder_text);
  if (m.accept_text) resolved.accept_text = render(m.accept_text);
  return resolved;
}).toString();
const allMessages = db.lime, state = {}, gains = [], plays = [], statGains = [], nudges = [];
const completedPlay = (scene) => ({ id: typeof scene === "string" ? scene : scene?.dialogue_id, visited: [] });
let playResult = completedPlay;
let playHook = async () => {};
class Element {
  constructor(spec) {
    const [tag, ...classes] = spec.split("."); this.tag = tag; this.children = []; this.dataset = {};
    const names = new Set(classes);
    this.classList = { add: (...v) => v.forEach((x) => names.add(x)), remove: (...v) => v.forEach((x) => names.delete(x)), contains: (v) => names.has(v) };
  }
  append(...children) { for (const node of children.flat(Infinity).filter(Boolean)) { node.parent = this; this.children.push(node); } }
  replaceChildren(...children) { this.children.forEach((n) => n.parent = null); this.children = []; this.append(...children); }
  remove() { if (this.parent) { this.parent.children = this.parent.children.filter((n) => n !== this); this.parent = null; } }
  querySelectorAll(selector) { return this.children.flatMap((n) => [...(n.classList.contains(selector.slice(1)) ? [n] : []), ...n.querySelectorAll(selector)]); }
  get scrollHeight() { return this.children.length * 20; }
}
function el(spec, attrs = {}, children = []) {
  if (Array.isArray(attrs)) { children = attrs; attrs = {}; }
  const node = new Element(spec); Object.assign(node, attrs); node.append(children); return node;
}
const layers = Object.fromEntries(["modal", "toasts", "fx"].map((k) => [k, new Element("div")]));
const context = vm.createContext({ console, clearTimeout, setTimeout: () => {}, requestAnimationFrame: (fn) => fn(), document: { querySelector: () => null }, Math, Date, Set, Promise });
let hiyoriSpots = null;
const noop = () => {}, mods = new Map();
const values = {
  "chapter-clock.js": { chapterDay, chapterDaysLeft, departurePrep, relationshipElapsedDay },
  "chapter-features.js": { chapterFeatureEnabled },
  "hiyori-route.js": { hiyoriEventStatus: () => "disabled", hiyoriRoute: () => db.hiyori?.route || {}, hiyoriFinaleReady: () => false },
  "util.js": { el, clamp, sleep: async () => {}, fitOneLine: () => {}, yen: (n) => `¥${Number(n).toLocaleString("ja-JP")}` },
  "phrase-wrap.js": { wrapPhrases },
  "data.js": { DB: db, loadLoverEvents: async () => db, loadConfessionDialogue: async () => db,
    displayName: (id) => id, limeAccountName: (id) => id, callName: (id) => id, faceIconUrl: () => null },
  "lime-icons.js": { customLimeIconUrl: () => null },
  "ui.js": { layers, toast: (text) => nudges.push(text) }, "state.js": { state, save: noop, STAT_JA, hasAffinity, STAT_KEYS: ["technique", "sense", "guts", "charm", "insight"] },
  "stats.js": { setStoryAffinityCap() {}, affinityGateWaiting: () => false, gainStat: noop, earnStat: noop, paidAction: noop, addMoney: noop, gainAffinity: (id, pts) => gains.push({ id, pts }), affinityLevel: () => 5, applyStats: (stats) => statGains.push(stats), bond: {}, addStamina: noop, AFFINITY_RANK_PTS: [0, 9, 20, 33, 48, 66] },

  "audio.js": { SE: { phone: noop, phoneReceive: noop, phoneSend: noop, select: noop, click: noop, cancel: noop } },
  "engine.js": { isPlaying: () => false, hooks: { interpolate: (t) => t.replace("{daysLeft}", String(14 - state.day)) }, play: async (...a) => { plays.push(a); await playHook(...a); return playResult(...a); } },
  "rules.js": { MAX_MONEY, TOURNAMENT_DAY: 14 },
  "text.js": { formatHtml: (t) => t }, "spots.js": { hasContact: (id) => state.contacts.includes(id), spotById: (id) => hiyoriSpots ? hiyoriSpots.find(s => s.id === id) : ({ charId: id, closedOn: 6 }),
    isClosed: (spot) => state.day % 7 === spot.closedOn || state.flags[`_temporary_closed_${spot.charId}`] === `${state.chapter}:${state.day}` }, "bus.js": { emit: noop },
  "bonds.js": { bondInvites: () => [], friendMessages: () => [] }, // 締めくくりの誘い・友人のLIMEは remake/test/bonds.mjs
  "story-knowledge.js": { syncMintoKnowledge: () => {} },
  // サメちゃんのデート（samechan-date.js）が読む心得の盤。LIMEの検査なので旧しくみ（盤は無効）の代役にする
  "growth.js": { growthEnabled: () => false, awardActionExp: () => 0, gainExp: () => { throw Error("盤無効時のLIMEでEXPを与えない"); } },
  "petit-shuraba.js": { petitAfterDate: async () => false }, // プチ修羅場（デートの後の寄り道）は remake/test/petit_shuraba.mjs
  "lover-strain.js": { strainOf: () => 0, STRAIN_SIGN2: 7, priorRelationLime: (item) => !!item?.priorRelation }, // すれ違い（恋人の裏の数値）は remake/test/lover_strain.mjs。この検査では動かない。priorRelationLime は実物と同じ判定（印つきの未読だけ朝の配信制限から外す #5271）
  "gallery-progress.js": { recordRouteLover: noop, recordRouteEvent: noop }, // コレクションのルート記録（恋人成立・閲覧した段階）は remake/test/gallery_route_records.mjs
};
// 同じVM stateに実statsを接続。新しいexportを空の成功stubで埋めない。
const coreFiles = { "ui-icons.js": "ui-icons.js", "story-context.js": "story-context.js", "stat-step-tables.js": "stat-step-tables.js", "production-stats.js": "stats.js", "condition.js": "condition.js", "affinity-stages.js": "affinity-stages.js", "travel-budget.js": "travel-budget.js", "cinema-discovery.js": "cinema-discovery.js", "romance-hesitation.js": "romance-hesitation.js" };
// 部品は1つずつしか作らず、つなぐのは入口（load）の1回だけ。つなぎ終わる前の部品を渡すと、ファイルを読み終える順番しだいで落ちる
const moduleOf = (name) => mods.get(name) ?? mods.set(name, createModule(name)).get(name);
async function createModule(name) {
  if (values[name]) return new vm.SyntheticModule(Object.keys(values[name]), function () { for (const [key, value] of Object.entries(values[name])) this.setExport(key, value); }, { context, identifier: name });
  return new vm.SourceTextModule(await fs.readFile(new URL(coreFiles[name] ? `js/core/${coreFiles[name]}` : `js/daily/${name}`, root), "utf8") + (name === "phone.js" ? "\nexport { eligible as testEligible, hiyoriInvite as testHiyoriInvite, sumiBaitoInvite as testSumiBaitoInvite, scheduledInvitation as testScheduledInvitation };\n" + legacyScheduledSource + "\nexport { legacyScheduledInvitation };" : ""), { context, identifier: name });
}
async function load(name) {
  const mod = await moduleOf(name);
  if (mod.status === "unlinked") await mod.link((specifier) => moduleOf(specifier.split("/").at(-1)));
  return mod;
}
const statsModule = await load("production-stats.js"); await statsModule.evaluate();
const actualStats = statsModule.namespace;
Object.assign(values["stats.js"], { bond: actualStats.bond, prepareLoveAffinity: actualStats.prepareLoveAffinity,
  privateBondScope: actualStats.privateBondScope, releaseLoveAffinity: actualStats.releaseLoveAffinity });
const phoneModule = await load("phone.js"); await phoneModule.evaluate();
const phone = phoneModule.namespace, romance = (await load("romance.js")).namespace;
const clone = (v) => JSON.parse(JSON.stringify(v));
function reset(overrides = {}) {
  for (const key of Object.keys(state)) delete state[key];
  Object.assign(state, { chapter: 1, phase: "daily", money: 30000, day: 6, slot: 0, flags: {}, limeRead: [], inbox: [], contacts: ["minto", "rio", "tsumugi", "naru", "adam", "sumi"], met: {}, story: {}, lastBaitoDay: overrides.day ?? 6, lovers: [], loveLevel: {}, loverSince: {}, lastDate: {}, lovePts: {}, loverEventsSeen: [] }, overrides);
  db.lime = allMessages; db.lover = {}; db.dialogues = {}; gains.length = 0; plays.length = 0; statGains.length = 0; nudges.length = 0; playHook = async () => {}; playResult = completedPlay;
  for (const layer of Object.values(layers)) layer.replaceChildren();
}
function find(node, test) { if (node.dataset?.test === test) return node; for (const c of node.children || []) { const v = find(c, test); if (v) return v; } return null; }
const settle = async () => { for (let i = 0; i < 80; i++) await Promise.resolve(); };
async function click(test) {
  await settle(); const node = find(layers.modal, test) || find(layers.toasts, test);
  assert(node, `Missing button: ${test}`); assert(!node.disabled, `Disabled button: ${test}`); node.onclick(); await settle(); return node;
}
function item(msg, values = {}) { return { id: msg.id, originId: msg.id, day: state.day, msg, read: false, done: false, replyState: "waiting", log: [], ...values }; }
function invitation(id, sender, meta = {}) { return { id, sender, type: "invitation", time_slot: "night", trigger_condition: "affinity_level", trigger_value: 3, messages: ["今日、会える？"], accept_event: `outing_${sender}`, decline_response: { text: "うん、またね" }, ...meta }; }
async function closeThread(session) { await click("phone-next"); await click("phone-close"); await session; }

// #814: phone/romanceが実際に使うprivate scopeと保留解放を、実statsのまま通す。
// 描画/VNは制御port。正常結果・欠落・取消・例外・signalを混同しない。
assert.equal(values["stats.js"].bond, actualStats.bond);
for (const outcome of ["complete", "cancel", "missing", "throw", "abort"]) {
  reset({ chapter: 2, lovers: ["tsumugi"], loveLevel: { tsumugi: 1 }, lovePts: { tsumugi: 9 }, flags: { _tsumugi_love_waiting_pts: 40 } });
  db.dialogues = Object.fromEntries([1, 2].map(level => [`lover_tsumugi_lv${level}`, { lines: [{ speaker: "tsumugi", text: "話そう", face: "normal" }] }]));
  const controller = new AbortController();
  if (outcome === "cancel") playResult = () => ({ cancelled: true });
  if (outcome === "missing") playResult = () => undefined;
  if (outcome === "throw") playHook = async () => { throw Error("controlled milestone failure"); };
  if (outcome === "abort") playHook = async () => controller.abort();
  assert.equal(actualStats.bond.private, false);
  const reading = romance.playLoverMilestone("tsumugi", { signal: controller.signal });
  if (outcome === "throw") await assert.rejects(reading, /controlled milestone failure/);
  else assert.equal(await reading, outcome === "complete");
  assert.equal(actualStats.bond.private, false, `${outcome}: scope restored`);
  if (outcome === "complete") {
    assert.deepEqual(clone(state.loverEventsSeen), ["lover_tsumugi_lv1"]);
    assert.equal(state.lovePts.tsumugi, 32); assert.equal(state.loveLevel.tsumugi, 2);
    assert.equal(state.flags._tsumugi_love_waiting_pts, 17, "Actual release stops before the next unread stage");
    assert.equal(actualStats.releaseLoveAffinity("tsumugi"), 0, "No second release before reading that stage");
  } else {
    assert.deepEqual(clone(state.loverEventsSeen), []); assert.equal(state.lovePts.tsumugi, 9);
    assert.equal(state.flags._tsumugi_love_waiting_pts, 40);
  }
  console.log(`[814 stats port] PASS ${outcome}: real scope/release and existing public milestone`);
}
reset();

// 新着だけを送り主ごとにまとめる。最初の通知を開いたあとは、地図に戻るまで次を待つ。
reset();
const readWhileAway = item(invitation("later", "minto"));
state.inbox.push(item(invitation("old", "naru")), item(invitation("a", "minto")), readWhileAway,
  item(invitation("b", "rio")), item(invitation("c", "rio")));
const opened = [], timers = [];
const savedDocument = context.document, savedTimeout = context.setTimeout;
context.document = { body: { dataset: { screen: "map" } }, querySelector: () => true };
context.setTimeout = (fn, ms) => { timers.push({ fn, ms }); return timers.length; };
phone.pushNotice(4, { onOpen: sender => opened.push(sender) });
const notice = find(layers.toasts, "lime-notice");
assert.equal(notice.tag, "button");
assert.equal(notice.querySelectorAll(".lp-sender")[0].text, "rioから");
assert.equal(notice.querySelectorAll(".lp-meta")[0].text, "いま");
assert.equal(notice.querySelectorAll(".lp-text")[0].text, "メッセージが2件届いています");
assert.doesNotMatch(notice["aria-label"], /今日、会える/);
assert.equal(layers.toasts.children.length, 1);
notice.onclick(); notice.onclick();
assert.deepEqual(opened, ["rio"]); assert.equal(notice.parent, null);
context.document.body.dataset.screen = "vn";
const resumeNotices = timers.find(timer => timer.ms === 0).fn;
resumeNotices();
assert.equal(layers.toasts.children.length, 0);
readWhileAway.read = true;
context.document.body.dataset.screen = "map";
resumeNotices();
const secondNotice = find(layers.toasts, "lime-notice");
assert.equal(secondNotice.querySelectorAll(".lp-sender")[0].text, "mintoから");
assert.equal(secondNotice.querySelectorAll(".lp-meta")[0].text, "いま");
assert.equal(secondNotice.querySelectorAll(".lp-text")[0].text, "メッセージが届いています");
secondNotice.onclick();
assert.deepEqual(opened, ["rio", "minto"]);
resumeNotices();
assert.equal(layers.toasts.children.length, 0, "古い未読は再通知しない");

context.document = savedDocument;
context.setTimeout = savedTimeout;

// #4823: 第1章の最初のLIMEはつむぎから（DAY2の夜・calendar.js）。それまでの朝は何も届かず、スミさんの♥1の一言が
// 初日に繰り上がらない。DAY2の夜に届かなかった時はDAY3以降の朝にほかの連絡より先に。旧セーブ（受信箱あり）には届けない。
{
  const firstLime = allMessages.find(m => m.id === "lime_tsumugi_first");
  assert(firstLime && !allMessages.some(m => m.id === "L21"), "スミさんの説明役の一通（L21）は削除済み");
  assert.equal(phone.testEligible(firstLime), false, "最初のLIMEは朝の配信の候補にならない");
  for (const day of [1, 2]) {
    reset({ day, lastBaitoDay: 0, contacts: ["sumi", "tsumugi"] });
    assert.equal(phone.deliverMorning(), 0, `DAY${day}の朝は最初のLIMEより前なので何も届かない`);
    assert.deepEqual(state.inbox, []);
  }
  reset({ day: 2, contacts: ["sumi", "tsumugi"] });
  assert.equal(phone.deliverFirstLime(), 1);
  assert.equal(state.inbox[0].id, "lime_tsumugi_first");
  assert.equal(state.inbox[0].replyState, "waiting");
  assert.equal(state.flags._first_lime_sent, true);
  assert.equal(phone.deliverFirstLime(), 0, "一度だけ");
  for (const day of [3, 4, 7]) {
    reset({ day, lastBaitoDay: 0, contacts: ["sumi", "tsumugi"] });
    const count = phone.deliverMorning();
    assert.equal(state.inbox[0].id, "lime_tsumugi_first", `DAY${day}の朝はほかの連絡より先`);
    assert.equal(count, state.inbox.length);
    if (day === 3) assert(!state.inbox.some(i => i.id === "L22"), "最初のLIMEの朝にスミさんの♥の一言を重ねない");
    phone.deliverMorning();
    assert.equal(state.inbox.filter(i => i.id === "lime_tsumugi_first").length, 1, "朝を再処理しても一度だけ");
  }
  reset({ day: 3, contacts: ["sumi"] });
  assert.equal(phone.deliverFirstLime(), 0, "連絡先を交換していない相手からは届かない");
  for (const [label, overrides] of [["受信箱のある旧セーブ", { day: 2, inbox: [item({ id: "old", sender: "sumi", type: "chat", messages: ["灰、捨てたか"] })] }],
    ["配信済みの保存", { day: 4, flags: { _first_lime_sent: true } }], ["第2章", { chapter: 2, day: 2 }]]) {
    reset({ contacts: ["sumi", "tsumugi"], ...overrides });
    assert.equal(phone.deliverFirstLime(), 0, label);
  }
  console.log("[#4823] PASS first LIME: tsumugi on DAY2 night or first thing from DAY3 onward, quiet mornings before, never for existing inboxes");
}

// #1081 C03: 未読/既読保留の重要な誘いは、再案内で時計を戻さず3日後に一度だけ促す。
for (const read of [false, true]) {
  reset({ day: 1, contacts: ["minto"] });
  db.lime = [invitation("nudge_story", "minto", { important: true })];
  phone.deliverMorning();
  state.inbox[0].read = read;
  if (read) state.limeRead.push("nudge_story");
  for (const day of [2, 3]) {
    state.day = day; phone.deliverMorning(); assert.equal(nudges.length, 0, "3日未満は促さない");
  }
  state.day = 4; phone.deliverMorning();
  assert.equal(nudges.length, 1, "再案内の初回受信から3日で促す");
  assert.match(nudges[0], /LIME.*そろそろ/);
  assert.equal(state.inbox[0].read, read, "促しで既読にしない");
  assert.equal(state.inbox[0].result, "expired", "過去の誘いは失効のまま");
  assert(state.inbox.some(i => i.id.includes("_retry_c1_d4") && !i.read && !i.done));
  assert.equal(state.pendingInvite, undefined); assert.equal(gains.length, 0);
  assert.deepEqual(clone(state.limeRead), read ? ["nudge_story"] : []);
  const saved = clone(state);
  reset(saved); db.lime = [invitation("nudge_story", "minto", { important: true })];
  for (const day of [4, 5, 8]) { state.day = day; phone.deliverMorning(); }
  assert.equal(nudges.length, 0, "保存復元・同日再実行・翌日以降の再案内で繰り返さない");
}

// 重要な返信付き連絡/読むだけの連絡も対象。新着がない朝でも、まとめて一つの通知。
reset({ day: 4, contacts: [] }); db.lime = [];
state.inbox.push(...[false, true].map((read, index) => item({ id: `important_chat_${index}`, sender: "minto",
  type: "chat", important: true, messages: ["大事な連絡"], replies: [{ text: "わかった" }] }, { day: 1, read })));
state.inbox.push(item({ id: "important_note", sender: "adam", type: "chat", important: true, messages: ["連絡"] }, { day: 1 }));
const beforeNudge = clone(state.inbox);
assert.equal(phone.deliverMorning(), 0); assert.equal(nudges.length, 1);
assert.deepEqual(clone(state.inbox), beforeNudge, "既読/返信/履歴を書き換えない");
phone.deliverMorning(); assert.equal(nudges.length, 1);

// 雑談、返信済み、期限切れだけの履歴、他章限定/完了済みの連絡からは促さない。
for (const variant of ["ordinary", "read_note", "replied", "expired_only", "other_chapter", "completed", "tournament", "declined_retry"]) {
  reset({ day: 4, contacts: [] }); db.lime = [];
  const msg = invitation("excluded_nudge", "minto", { important: true });
  const old = item(msg, { day: 1 });
  if (variant === "ordinary") delete msg.important;
  if (variant === "read_note") { msg.type = "chat"; old.read = true; old.done = true; old.replyState = "none"; }
  if (variant === "replied") { old.done = true; old.replyState = "replied"; old.result = "declined"; }
  if (variant === "expired_only") { old.done = true; old.replyState = "expired"; old.result = "expired"; }
  if (variant === "other_chapter") msg.chapter = 2;
  if (variant === "completed") { msg.exclude_flag = "_story_done"; state.flags._story_done = true; }
  if (variant === "tournament") state.phase = "tournament";
  if (variant === "declined_retry") { old.done = true; old.replyState = "replied"; old.result = "declined"; }
  state.inbox.push(old);
  if (!["read_note", "expired_only", "replied"].includes(variant)) {
    // 今日の再案内があっても、完了/章/直近の返信は尊重する。
    state.inbox.push(item({ ...msg, id: `${msg.id}_retry_c1_d4`, origin_id: msg.id }, { originId: msg.id }));
  }
  phone.deliverMorning(); assert.equal(nudges.length, 0, variant);
}
console.log("[1081 C03] PASS unread/deferred/3-day boundary/retries/once/restore/important contacts/exclusions");

// 通知からトーク直行。読んでも保留なら返事待ちのまま一覧へ戻る。
reset(); const waiting = item(invitation("later", "minto", { important: true })); state.inbox.push(waiting);
let session = phone.openLime({ sender: "minto" }); await settle(); assert(!find(layers.modal, "lime-chat-minto")); await click("reply-2");
assert(find(layers.modal, "lime-chat-minto")); assert(waiting.read); assert(!waiting.done); assert.equal(waiting.replyState, "waiting"); assert.equal(waiting.log.length, 0); assert(!state.flags._invited_later);
await click("phone-close"); await session;

// 一方の承諾で、他の競合誘いへ自動辞退を送る。未読はそのまま、重要な誘いは翌日以降に再案内。
reset(); db.lime = [invitation("one", "minto", { important: true }), invitation("two", "rio", { important: true }), invitation("ordinaryConflict", "sumi")];
assert.equal(phone.deliverMorning(), 3); session = phone.openLime({ sender: "minto" }); await click("reply-0");
const automaticallyDeclined = state.inbox[1], politeDeclined = state.inbox[2];
assert.equal(state.pendingInvite.sender, "minto"); assert.equal(state.pendingInvite.day, 6); assert.equal(state.inbox[0].result, "accepted");
assert.equal(automaticallyDeclined.result, "conflict_declined"); assert.equal(automaticallyDeclined.replyState, "replied"); assert(!automaticallyDeclined.read); assert(automaticallyDeclined.needsResend); assert(!state.flags._invited_two);
assert(automaticallyDeclined.log.some((entry) => entry.me && /別の約束/.test(entry.text))); assert(automaticallyDeclined.log.some((entry) => !entry.me && entry.text === "うん、またね")); assert(automaticallyDeclined.log.some((entry) => /今回は断った/.test(entry.note || "")));
assert(politeDeclined.log.some((entry) => entry.me && entry.text.startsWith("すみません"))); assert(!politeDeclined.needsResend); assert(state.flags._invited_ordinaryConflict);
assert.equal(phone.deliverMorning(), 0); await click("phone-next"); await click("lime-chat-rio"); assert(!find(layers.modal, "reply-0")); await closeThread(session);
state.day = 7; state.slot = 0; phone.deliverMorning(); assert(state.inbox.some((i) => i.msg.origin_id === "two" && i.id.includes("_retry_c1_d7"))); assert(!state.inbox.some((i) => i.msg.origin_id === "ordinaryConflict"));

// 自動辞退した重要トークを未読のまま残しても、翌日の再案内を止めない。
reset(); db.lime = [invitation("yes", "minto", { important: true }), invitation("unseenConflict", "rio", { important: true })]; phone.deliverMorning();
session = phone.openLime({ sender: "minto" }); await click("reply-0"); await closeThread(session); const unseen = state.inbox[1]; assert(!unseen.read);
state.day = 7; phone.deliverMorning(); assert(!unseen.read); assert(state.inbox.some((i) => i.originId === "unseenConflict" && i.id.includes("_retry_c1_d7")));

// 既に約束がある時に届いた別の誘いには、明示辞退か保留を選べる。
reset(); const existing = invitation("existing", "minto"); state.inbox.push(item(existing, { read: true, done: true, result: "accepted" }));
state.pendingInvite = { day: 6, originId: "existing", event: existing.accept_event, sender: "minto", slot: 1 };
const busy = item(invitation("busy", "rio", { important: true })); state.inbox.push(busy);
session = phone.openLime({ sender: "rio" }); await settle(); assert(find(layers.modal, "reply-0").disabled); assert(find(layers.modal, "reply-2"));
await click("reply-1"); await closeThread(session); assert.equal(busy.result, "declined"); assert(state.flags._invited_busy); assert.equal(state.pendingInvite.sender, "minto");

// 未読でも既読・未返信でも、期限切れの重要誘いを翌適合日に一度だけ再案内。
for (const read of [false, true]) {
  reset(); const msg = invitation("important", "minto", { important: true, closed_on: 6, time_slot: "noon" }); db.lime = [msg];
  const missed = item(clone(msg), { day: 5, read }); state.inbox.push(missed); if (read) state.limeRead.push("important");
  assert.equal(phone.deliverMorning(), 1); assert.equal(missed.read, read); assert.equal(missed.result, "expired"); assert.equal(missed.replyState, "expired"); assert.equal(state.inbox[1].originId, "important"); assert(state.inbox[1].id.includes("_retry_c1_d6"));
  assert.equal(phone.deliverMorning(), 0); assert(!state.flags._invited_important);
  session = phone.openLime({ sender: "minto" }); await click("reply-0"); await closeThread(session); assert(state.flags._invited_important); assert(!state.flags[`_invited_${state.inbox[1].id}`]);
}
reset(); db.lime = [invitation("ordinary", "rio")]; state.inbox.push(item(db.lime[0], { day: 5 })); assert.equal(phone.deliverMorning(), 0); assert.equal(state.inbox[0].result, "expired");

// 旧セーブの過去予約や固定夜との衝突も、既読履歴を保って次の適合日に再案内。
reset(); const legacyImportant = invitation("legacy", "minto", { important: true, closed_on: 6, time_slot: "noon" });
db.lime = [legacyImportant]; const legacy = item({ ...legacyImportant, important: false }, { day: 5, read: true, done: true, result: "accepted" });
state.inbox.push(legacy); state.limeRead.push("legacy"); state.flags._invited_legacy = true;
state.pendingInvite = { day: 5, originId: "legacy", event: legacyImportant.accept_event, sender: "minto", slot: 1 };
assert.equal(phone.deliverMorning({ fixedNight: () => true }), 1); assert.equal(state.pendingInvite, null); assert(legacy.needsResend);
assert(legacy.read); assert(state.limeRead.includes("legacy")); assert(!state.flags._invited_legacy); assert(legacy.log.some((l) => /時間を過ぎ/.test(l.note || "")));
reset({ day: 3 }); const fixedInvite = invitation("fixed", "rio", { trigger_condition: "lime_exchanged", trigger_day: 3 }); db.lime = [fixedInvite];
const fixed = item(fixedInvite, { read: true, done: true, result: "accepted" }); state.inbox.push(fixed); state.limeRead.push("fixed"); state.flags._invited_fixed = true;
state.pendingInvite = { day: 3, originId: "fixed", event: fixedInvite.accept_event, sender: "rio", slot: 1 };
phone.expireInvitations({ fixedNight: () => true }); assert.equal(state.pendingInvite, null); assert(fixed.log.some((l) => /別の日に改める/.test(l.note || "")));
state.day = 6; assert.equal(phone.deliverMorning({ fixedNight: () => false }), 1); assert.equal(state.inbox.at(-1).originId, "fixed");
// inbox照合ができない壊れた古い予約も、消去する前にトークに経緯を補う。
reset(); db.lime = []; state.pendingInvite = { day: 5, event: "date_minto", sender: "minto", slot: 1 };
phone.expireInvitations(); assert.equal(state.pendingInvite, null); assert.equal(state.inbox.length, 1); assert(state.inbox[0].log.some((l) => /約束/.test(l.note || "")));

// #485: 承諾後の所持金不足は、予約と再案内の抑止を一緒に解除する。既読・報酬は戻さない。
reset(); const moneyInvite = invitation("money", "minto", { important: true }); db.lime = [moneyInvite];
phone.deliverMorning(); session = phone.openLime({ sender: "minto" }); await click("reply-0"); await closeThread(session);
const moneyBooking = state.pendingInvite, moneyHistory = state.inbox[0], moneyGains = gains.length;
state.money = 0; phone.rescheduleInvitation(moneyBooking, "所持金が足りなかったため 約束を別の日に改めることにした");
assert.equal(state.pendingInvite, null); assert.equal(moneyHistory.result, "expired"); assert(moneyHistory.needsResend);
assert(!state.flags._invited_money); assert(moneyHistory.read); assert(state.limeRead.includes("money"));
assert(moneyHistory.log.some((l) => /所持金が足りなかった/.test(l.note || ""))); assert.equal(gains.length, moneyGains);
state.day = 7; state.money = 30000; assert.equal(phone.deliverMorning(), 1); assert.equal(phone.deliverMorning(), 0);
assert.equal(state.inbox.at(-1).originId, "money");
session = phone.openLime({ sender: "minto" }); await click("reply-0"); await closeThread(session);
const retriedBooking = state.pendingInvite, retriedHistory = state.inbox.at(-1);
phone.completeInvitation(retriedBooking); state.pendingInvite = null;
assert(retriedHistory.completed); assert.equal(retriedHistory.result, "accepted"); assert(!retriedHistory.needsResend);
state.day = 8; phone.deliverMorning(); assert.equal(state.inbox.filter(i => i.originId === "money").length, 2); assert.equal(retriedHistory.log.length, 2);

// 予約だけ消えていた旧セーブは、未完了の重要な招待だけを救済する。後の辞退や再案内を上書きしない。
for (const event of ["ch1_minto_fifth", "ch1_minto_private_1", "ch1_adam_outing_dagurikura", "outing_tsumugi_1", "outing_rio_1", "outing_hiyori_1", "ch1_minto_bond_finale", "hiyori_tonari_return"]) {
  reset({ day: 7 }); const source = allMessages.find(m => m.accept_event === event);
  db.lime = [source]; const history = item({ ...source, important: false }, { day: 6, read: true, done: true, result: "accepted" });
  state.inbox.push(history); state.limeRead.push(source.id); state.flags[`_invited_${source.id}`] = true;
  phone.expireInvitations(); assert.equal(history.result, "expired", event); assert(history.needsResend, event);
  assert(!state.flags[`_invited_${source.id}`], event); assert(history.read, event); assert(state.limeRead.includes(source.id), event);
  const logs = history.log.length; phone.expireInvitations(); assert.equal(history.log.length, logs, event);
}
for (const [event, done] of [
  ["ch1_minto_fifth", () => state.flags._minto_fifth_done = true],
  ["ch1_minto_private_1", () => state.flags._minto_private_done = true],
  ["ch1_adam_outing_dagurikura", () => state.flags._adam_arcade_done = true],
  ["outing_tsumugi_1", () => state.flags._outing_done_tsumugi = true],
  ["outing_rio_1", () => state.flags._outing_done_rio = true],
  ["outing_hiyori_1", () => state.flags._outing_done_hiyori = true],
  ["ch1_minto_bond_finale", () => state.finales = { minto: { route: "friend" } }],
  ["hiyori_tonari_return", () => state.flags._hiyori_tonari_return_done = true],
]) {
  reset({ day: 7 }); const source = allMessages.find(m => m.accept_event === event); db.lime = [source]; done();
  const history = item(source, { day: 6, read: true, done: true, result: "accepted" }); state.inbox.push(history);
  state.flags[`_invited_${source.id}`] = true; phone.expireInvitations();
  assert.equal(history.result, "accepted", event); assert(!history.needsResend, event); assert(state.flags[`_invited_${source.id}`], event);
}
reset(); db.lime = [moneyInvite]; state.inbox.push(item(moneyInvite, { day: 5, done: true, result: "accepted" }),
  item({ ...moneyInvite, id: "money_retry_c1_d6", origin_id: "money" }, { originId: "money", done: true, result: "declined" }));
state.flags._invited_money = true; phone.expireInvitations(); assert.equal(state.inbox[0].result, "accepted"); assert(state.flags._invited_money);

// 閉店待ちとしてslot2へ送った予約は、当日は過去slotや固定営業イベントとの衝突で消さない。
for (const event of ["outing_minto", "date_minto"]) {
  reset({ slot: 2 }); const msg = invitation("queued", "minto", { accept_event: event, after_close: true }); db.lime = [msg];
  const booked = item(msg, { read: true, done: true, result: "accepted" }); state.inbox.push(booked); state.flags._invited_queued = true;
  const pending = { day: 6, originId: "queued", event, sender: "minto", slot: 1, afterClose: true, queuedAfterClose: true };
  state.pendingInvite = pending; phone.expireInvitations({ fixedNight: () => true });
  assert.equal(state.pendingInvite, pending); assert.equal(booked.result, "accepted"); assert.equal(booked.log.length, 0); assert(state.flags._invited_queued);
  state.day = 7; phone.expireInvitations(); assert.equal(state.pendingInvite, null); assert.equal(booked.result, "expired");
}
reset({ slot: 2 }); const notQueued = invitation("notQueued", "minto", { after_close: true }); db.lime = [notQueued];
state.inbox.push(item(notQueued, { read: true, done: true, result: "accepted" })); state.pendingInvite = { day: 6, originId: "notQueued", event: notQueued.accept_event, sender: "minto", slot: 1, afterClose: true };
phone.expireInvitations(); assert.equal(state.pendingInvite, null);

// #326: 未読・既読保留・旧版失効・保存済み予約の店LIMEは同日夜も可。日付/休日/私的外出は守る。
const shopMsg = allMessages.find(m => m.id === "lime_minto_day4");
for (const read of [false, true]) {
  reset({ day: 4, slot: 0 }); const late = item(clone(shopMsg), { read }); state.inbox.push(late);
  if (read) state.limeRead.push(shopMsg.id);
  state.slot = 1; phone.expireInvitations({ fixedNight: () => true });
  assert(!late.done); session = phone.openLime({ sender: "minto", fixedNight: () => true });
  await click("reply-0"); await closeThread(session);
  assert.equal(state.pendingInvite.slot, 1); assert.equal(state.pendingInvite.day, 4);
  const reserved = clone(state.pendingInvite); phone.expireInvitations({ fixedNight: () => true });
  assert.deepEqual(clone(state.pendingInvite), reserved); assert.equal(late.result, "accepted");
  const count = gains.length; session = phone.openLime({ sender: "minto" }); await closeThread(session);
  assert.equal(gains.length, count); assert.deepEqual(clone(state.pendingInvite), reserved);
  state.slot = 2; phone.expireInvitations(); assert.equal(state.pendingInvite, null);
}
reset({ day: 4, slot: 1 }); const oldExpired = item(clone(shopMsg), { read: true, done: true, result: "expired" });
state.inbox.push(oldExpired); phone.expireInvitations(); assert(!oldExpired.done); assert.equal(oldExpired.replyState, "waiting");
reset({ day: 4, slot: 1 }); const oldBooking = item(clone(shopMsg), { read: true, done: true, result: "accepted" });
state.inbox.push(oldBooking); state.pendingInvite = { day: 4, slot: 0, originId: shopMsg.id, sender: "minto", event: shopMsg.accept_event };
phone.expireInvitations({ fixedNight: () => true }); assert.equal(state.pendingInvite.slot, 1); assert.equal(oldBooking.result, "accepted");
for (const scenario of [{ day: 5, slot: 1, itemDay: 4 }, { day: 6, slot: 0, itemDay: 6 }, { day: 4, slot: 2, itemDay: 4 },
  { day: 4, slot: 1, itemDay: 4, flags: { _temporary_closed_minto: "1:4" } }]) {
  reset(scenario); const unavailable = item(clone(shopMsg), { day: scenario.itemDay }); state.inbox.push(unavailable);
  phone.expireInvitations(); assert.equal(unavailable.result, "expired"); assert.equal(state.pendingInvite, undefined);
}
reset({ day: 4, slot: 1 }); const lunchOnly = item(invitation("day_outing", "tsumugi", { time_slot: "noon", accept_event: "outing_tsumugi_1" }));
state.inbox.push(lunchOnly); phone.expireInvitations(); assert.equal(lunchOnly.result, "expired");

// 雑談の返事は小さな加点。0点を尊重し、読むだけでは返信報酬を付けない。
for (const pts of [0, 1, 2]) {
  reset(); const msg = { id: `chat${pts}`, sender: "minto", type: "chat", messages: ["おはよう"], replies: [{ text: "おはよう", response: "返事、ありがと", affinity: pts }] };
  state.inbox.push(item(msg)); session = phone.openLime({ sender: "minto" }); await settle(); assert.equal(gains.length, 0);
  await click("reply-0"); await closeThread(session); assert.deepEqual(gains, [{ id: "minto", pts }]); assert.equal(state.inbox[0].replyState, "replied");
}
reset({ lovers: ["minto"] }); state.inbox.push(item({ id: "loverchat", sender: "minto", type: "chat", messages: ["おはよう"], replies: [{ text: "おはよう", affinity: 1 }] }));
session = phone.openLime({ sender: "minto" }); await click("reply-0"); await closeThread(session); assert.equal(gains[0].pts, 3);

// 五つの噂も返信可能（千翠は連絡先を交換しないため噂LIMEなし・#2026）。全選択肢が自然な文面/反応/小さい点数を持ち、洞察報酬は読む時に一度だけ。
const rumors = allMessages.filter((m) => m.type === "rumor"); assert.equal(rumors.length, 5);
for (const rumor of rumors) {
  assert(rumor.replies.length >= 2); assert(rumor.replies.some((r) => r.affinity === 0));
  for (let index = 0; index < rumor.replies.length; index++) {
    const reply = rumor.replies[index]; assert(reply.text && reply.response); assert([0, 1, 2].includes(reply.affinity));
    reset(); state.contacts.push(rumor.sender); state.inbox.push(item(rumor)); session = phone.openLime({ sender: rumor.sender }); await settle();
    assert.equal(gains.length, 0); assert.equal(statGains.length, 0);
    await click(`reply-${index}`); await closeThread(session); assert.equal(gains.length, 1); assert.equal(gains[0].pts, reply.affinity); assert.equal(statGains.length, 0);
    assert(state.inbox[0].log.some((entry) => entry.me && entry.text === reply.text)); assert(state.inbox[0].log.some((entry) => !entry.me && entry.text === reply.response));
  }
}

// 初私服の約束は店の第五会話後、休日午後か営業後。週一の定休日を待って進行不能にしない。
reset({ day: 5, story: { minto: 4 } }); assert(!phone.morningMessages().some((m) => m.id === "lime_minto_first_holiday"));
state.story.minto = 5; const firstWorkday = phone.morningMessages().find((m) => m.id === "lime_minto_first_holiday");
assert.equal(firstWorkday.time_slot, "night"); assert(firstWorkday.after_close);
// 同じ雛形を読む旧版はprivateContext/privateWhenを置換しない。本文・返事は単独でも自然に表示できる。
const firstTemplate = db.lime.find((m) => m.id === "lime_minto_first_holiday");
assert.equal(firstTemplate.time_slot, "night");
assert(!JSON.stringify(firstTemplate).includes("{private"));
const firstTemporary = phone.morningMessages({ fixedNight: () => true }).find((m) => m.id === "lime_minto_first_holiday"); assert.equal(firstTemporary.time_slot, "noon"); assert(firstTemporary.temporary_closed);
assert.equal(firstTemporary.messages.length, firstTemplate.messages.length);
assert.match(firstTemporary.messages[0].text, /おはよう .*臨時.*午後 外で少し会わない？/);
assert.deepEqual(clone(firstTemporary.messages[1]), firstTemplate.messages[1]);
assert.deepEqual(clone(firstWorkday.messages), firstTemplate.messages);
state.day = 6; const firstHoliday = phone.morningMessages().find((m) => m.sender === "minto"); assert.equal(firstHoliday.id, "lime_minto_first_holiday"); assert.equal(firstHoliday.time_slot, "noon"); assert.equal(firstHoliday.accept_event, "ch1_minto_fifth");
state.lovers.push("minto"); assert.equal(phone.morningMessages().find((m) => m.sender === "minto").id, "lime_minto_first_holiday");
state.flags._minto_fifth_done = true; assert(!phone.morningMessages().some((m) => m.id === "lime_minto_first_holiday"));

// アダムのゲームセンター外出は店の第四会話後、営業後の重要誘いとして届く。
reset({ day: 8, story: { adam: 4 } }); const arcade = phone.morningMessages({ fixedNight: () => false }).find((m) => m.sender === "adam");
assert.equal(arcade.id, "lime_adam_arcade_after_close"); assert.equal(arcade.accept_event, "ch1_adam_outing_dagurikura"); assert(arcade.important && arcade.after_close); assert.equal(arcade.time_slot, "night");
state.inbox.push(item(arcade)); session = phone.openLime({ sender: "adam" }); await click("reply-0"); await closeThread(session); assert(state.pendingInvite.afterClose); assert.equal(state.pendingInvite.slot, 1);
reset({ day: 8, story: { adam: 4 } }); assert(!phone.morningMessages({ fixedNight: () => true }).some((m) => m.id === "lime_adam_arcade_after_close"));
state.day = 5; assert(!phone.morningMessages().some((m) => m.id === "lime_adam_arcade_after_close"));
state.day = 11; state.inbox.push(item(arcade, { day: 8, read: true })); state.limeRead.push(arcade.id);
const arcadeRetry = phone.morningMessages().find((m) => m.sender === "adam"); assert.equal(arcadeRetry.origin_id, "lime_adam_arcade_after_close"); assert(arcadeRetry.id.includes("_retry_c1_d11"));
state.flags._adam_arcade_done = true; assert(!phone.morningMessages().some((m) => m.accept_event === "ch1_adam_outing_dagurikura"));

// 店休日以外は閉店後、固定夜イベントの日は昼へ無理に振り替えない。
reset({ lovers: ["minto", "rio", "tsumugi"], day: 5, loverEventsSeen: ["lover_minto_lv1", "lover_rio_lv1", "lover_tsumugi_lv1"] }); assert.equal(romance.dateSchedule("minto", { fixedNight: () => false }).time_slot, "night"); assert(romance.dateSchedule("rio", { fixedNight: () => false }).after_close);
assert.equal(romance.dateSchedule("minto", { fixedNight: () => true }), null); assert(!romance.loverMessages({ fixedNight: () => true }).some((m) => m.type === "invitation"));
state.day = 6; const date = romance.loverMessages({ fixedNight: () => true }).find((m) => m.sender === "minto"); assert.equal(date.time_slot, "noon"); assert.equal(date.closed_on, 6);

// 告白は交友の締めくくりで恋愛ルートに入った相手だけ（HF05）。答えた質問がすべて恋愛寄りで、締めくくりの記録がある。
const romanceRoute = (id) => ({ finales: { [id]: { day: 5, chapter: 1, route: "romance" } },
  romanceChoices: { [`bond_q1_${id}`]: { char: id, value: 1, day: 3 }, [`bond_q2_${id}`]: { char: id, value: 1, day: 5 } }, romance: { [id]: 2 } });
// 告白待ちを昼に消さず、仕事を終える夜の行動後まで保留する。
reset({ slot: 1, flags: { _confession_due: "minto" }, ...romanceRoute("minto") }); db.dialogues.confession_minto = {};
assert.equal(await romance.maybeConfession(async () => {}), false); assert.equal(state.flags._confession_due, "minto"); assert.equal(plays.length, 0);

reset({ slot: 2, flags: { _confession_due: "minto" }, ...romanceRoute("minto") }); db.dialogues.confession_minto = {};
assert.equal(await romance.maybeConfession(async () => {}), false); assert.equal(state.flags._confession_due, "minto"); assert.equal(plays.length, 0);
// 旧セーブに残った自動予約（好感度MAXだけ）では告白しない。予約は消え、場面も出ない。
reset({ slot: 2, flags: { _confession_due: "minto", _minto_identity_revealed: true, _minto_name_known: true } }); db.dialogues.confession_minto = {};
assert.equal(await romance.maybeConfession(async () => {}), false); assert.equal(state.flags._confession_due, undefined); assert.equal(plays.length, 0);
// 友情寄りの答えが一つでもあれば、締めくくりの記録が恋愛でも告白しない。
reset({ slot: 2, flags: { _confession_due: "rio" }, ...romanceRoute("rio") }); db.dialogues.confession_rio = {};
state.romanceChoices.bond_q1_rio.value = 0;
assert.equal(await romance.maybeConfession(async () => {}), false); assert.equal(plays.length, 0); assert.equal(state.flags._confession_due, undefined);
// 予約が無くても、恋愛ルートの相手は夜の帰り道で拾う。別の約束で会った夜は重ねず、予約を残して後日へ。
reset({ slot: 2, ...romanceRoute("rio") }); db.dialogues.confession_rio = {};
assert.equal(await romance.maybeConfession(async () => {}, { busyNight: true }), false); assert.equal(state.flags._confession_due, "rio"); assert.equal(plays.length, 0);
playHook = async (dialogue) => { if (dialogue?.dialogue_id === "remake_confession_gate_rio") state.flags._confession_go = true; };
assert.equal(await romance.maybeConfession(async () => {}), true); assert.deepEqual(plays.map(([d]) => d?.dialogue_id || d), ["remake_confession_gate_rio", "confession_rio"]);
assert.equal(state.flags._confession_due, undefined);
// 恋人デートの到着でも、午後の休みか仕事後かを明示する。
for (const slot of [0, 1]) {
  // デートはLv1（初めてのデート）を読んだ恋人のものとして用意する（#4440 B-B15）
  reset({ slot, lovers: ["minto"], loveLevel: { minto: 1 }, loverEventsSeen: ["lover_minto_lv1"] });
  const face = { face: "ura_smile", text: "待ってたよ" };
  db.lover = { venues: [{ id: "cafe", bg: "bg_cafe.png", name: "カフェ", note: "静かな席" }], dates: { minto: {
    arrive: face, mid: face, close: face, choiceQ: "どれにする？", optA: { text: "ミント", line: "うん", stat: "sense" }, optB: { text: "果物", line: "うん", stat: "sense" } } } };
  await romance.playDate("minto"); assert.match(plays[0][0].lines[0].text, slot === 0 ? /定休日の午後/ : /仕事を終えてから/);
}

// 私服交流済みの旧セーブは、告白を選んでから本名紹介を補完し、紹介済みなら繰り返さない。
for (const known of [false, true]) {
  reset({ slot: 2, flags: { _confession_due: "minto", _minto_identity_revealed: true, _minto_name_known: known }, ...romanceRoute("minto") }); db.dialogues.confession_minto = {};
  playHook = async (dialogue) => { if (dialogue?.dialogue_id === "remake_confession_gate_minto") state.flags._confession_go = true; };
  assert.equal(await romance.maybeConfession(async () => {}), true);
  const introIndex = plays.findIndex(([dialogue]) => dialogue?.dialogue_id === "remake_minto_name_before_confession");
  const confessionIndex = plays.findIndex(([dialogue]) => dialogue === "confession_minto");
  assert(confessionIndex > 0); assert(state.flags._minto_name_known);
  if (known) assert.equal(introIndex, -1);
  else { assert(introIndex > 0 && introIndex < confessionIndex); const lines = plays[introIndex][0].lines;
    assert(lines.some((line) => line.speaker === "minto" && /木成頼栞.*2人の時/.test(line.text)));
    assert(lines.some((line) => line.speaker === "hajime" && line.text.startsWith("栞さん")));
  }
}
reset({ slot: 2, flags: { _confession_due: "minto", _minto_identity_revealed: true }, ...romanceRoute("minto") }); db.dialogues.confession_minto = {};
assert.equal(await romance.maybeConfession(async () => {}), true); assert.equal(plays.length, 1); assert(!state.flags._minto_name_known); assert.equal(state.flags._confession_due, "minto");

// 外出後の話は後日読んでも時間が食い違わない。私的LIMEに店の呼び込み口調を持ち込まない。
const afterOutings = allMessages.filter((m) => m.id.startsWith("lime_after_outing_")); assert.equal(afterOutings.length, 13); // 神崎・クラウドの2通（#3097 PR-A）と、洞吹・スティーブ・ヴォルクの3通（PR-H）を含む
for (const message of afterOutings) { const text = JSON.stringify(message); assert(!/昨日|昨夜/.test(text)); assert(text.includes("この前")); }
const privateMinto = allMessages.filter((m) => m.sender === "minto" && m.id !== "lime_minto_day4");
for (const message of privateMinto) assert(!/♡|生きてる〜|おはよっ|チェキ/.test(JSON.stringify(message)), message.id);
assert(JSON.stringify(allMessages.find((m) => m.id === "lime_minto_day4")).includes("ツーショット"));

// 朝文面と本名の先行表示。通知の親layerはpointer-events:noneでもボタン自身を操作可能にする。
const rumor = allMessages.find((m) => m.id === "rumor_minto_late_night");
assert.equal(rumor.trigger_flag, "_minto_phantom_shared", "既に話した後の続報として届ける");
assert(rumor.messages.some((m) => /聞いてくれてありがとう/.test(m.text)));
assert(!rumor.messages.some((m) => /まだ起きてる|おやすみ|こんな時間/.test(m.text)));
assert(!JSON.stringify(allMessages.find((m) => m.id === "lime_after_outing_minto")).match(/おやすみ|栞さん/));
const css = await fs.readFile(new URL("css/daily.css", root), "utf8"); assert(css.match(/\.lime-push\s*\{[^}]*pointer-events:\s*auto/s));
// 店の私的な用事は営業中の訪問から分離する。買い物の昼は店休日、夜は仕事後。
const invitationById = Object.fromEntries(allMessages.filter((m) => m.type === "invitation").map((m) => [m.id, m]));
assert.equal(invitationById.lime_outing_naru_1.closed_on, 3); assert.equal(invitationById.lime_outing_naru_1.time_slot, "noon");
assert.equal(invitationById.lime_outing_minto_1.closed_on, 6); assert.equal(invitationById.lime_outing_minto_1.time_slot, "noon");
for (const id of ["lime_naru_day3", "lime_outing_adam_1", "lime_adam_arcade_after_close", "lime_outing_ageha_1", "lime_outing_samechan_1"]) {
  assert.equal(invitationById[id].time_slot, "night"); assert(invitationById[id].after_close, id);
}
assert.equal(invitationById.lime_minto_day4.time_slot, "noon"); assert(!invitationById.lime_minto_day4.after_close); assert.equal(invitationById.lime_minto_day4.closed_on, undefined);
// サメちゃんの♥3の外出（#2025）は、第2章以降で本人から路地裏シネマを紹介された後にだけ届く。
const sharkOuting = () => phone.morningMessages().some((m) => m.id === "lime_outing_samechan_1");
reset({ chapter: 2, day: 5, contacts: ["samechan"], affinity: { samechan: 33 } }); assert(!sharkOuting(), "紹介前の♥3では誘わない");
reset({ chapter: 2, day: 5, contacts: ["samechan"], affinity: { samechan: 33 }, flags: { _samechan_cinema_introduced: true } }); assert(sharkOuting(), "紹介後の♥3で誘う");
reset({ chapter: 1, day: 5, contacts: ["samechan"], affinity: { samechan: 33 }, flags: { _samechan_cinema_introduced: true } }); assert(!sharkOuting(), "第1章では誘わない");
reset({ chapter: 2, day: 5, contacts: ["samechan"], affinity: { samechan: 33 }, flags: { _samechan_cinema_introduced: true, _invited_lime_outing_samechan_1: true, _outing_done_samechan: true } });
assert(phone.morningMessages().some((m) => m.id === "lime_after_outing_samechan"), "外出の後日談は『この前』で届く");
// 凛想の♥3の外出（#2025）は昼の豆屋。♥3で届き（affinity_level の汎用判定）、はじめが地元を離れる第3章以降は届かない。
assert.equal(invitationById.lime_outing_rio_1.time_slot, "noon"); assert(!invitationById.lime_outing_rio_1.after_close);
assert.equal(invitationById.lime_outing_rio_1.accept_event, "outing_rio_1");
const rioOuting = () => phone.morningMessages().some((m) => m.id === "lime_outing_rio_1");
reset({ chapter: 1, day: 5, contacts: ["rio"], affinity: { rio: 33 } }); assert(rioOuting(), "第1章の♥3で誘う");
reset({ chapter: 2, day: 5, contacts: ["rio"], affinity: { rio: 33 } }); assert(rioOuting(), "第2章の♥3でも誘う");
reset({ chapter: 3, day: 5, contacts: ["rio"], affinity: { rio: 33 } }); assert(!rioOuting(), "東京にいる第3章では誘わない");
reset({ chapter: 1, day: 5, contacts: ["rio"], affinity: { rio: 33 }, limeRead: ["lime_fookah_promo_1"], flags: { _invited_lime_outing_rio_1: true, _outing_done_rio: true } });
assert(!rioOuting()); assert(phone.morningMessages().some((m) => m.id === "lime_after_outing_rio"), "凛想の外出の後日談も『この前』で届く");
// ひよりの♥3の外出（#2025）は第1章の昼だけ。tonariでの再会の後に♥3で届き（affinity_level の汎用判定）、第2章以降には届かない。
assert.equal(invitationById.lime_outing_hiyori_1.time_slot, "noon"); assert(!invitationById.lime_outing_hiyori_1.after_close);
assert.equal(invitationById.lime_outing_hiyori_1.accept_event, "outing_hiyori_1");
const hiyoriOuting = () => phone.morningMessages().some((m) => m.id === "lime_outing_hiyori_1");
const hiyoriReturned = { _lime_contact_hiyori: true, _hiyori_tonari_return_done: true };
reset({ chapter: 1, day: 5, contacts: ["hiyori"], affinity: { hiyori: 33 }, flags: { ...hiyoriReturned } }); assert(hiyoriOuting(), "第1章の再会後の♥3で誘う");
reset({ chapter: 1, day: 5, contacts: ["hiyori"], affinity: { hiyori: 33 }, flags: { _lime_contact_hiyori: true } }); assert(!hiyoriOuting(), "tonariでの再会の前は誘わない");
reset({ chapter: 2, day: 5, contacts: ["hiyori"], affinity: { hiyori: 33 }, flags: { ...hiyoriReturned } }); assert(!hiyoriOuting(), "第2章では誘わない");
reset({ chapter: 1, day: 5, contacts: ["hiyori"], affinity: { hiyori: 33 }, flags: { ...hiyoriReturned, _invited_lime_outing_hiyori_1: true, _outing_done_hiyori: true } });
assert(!hiyoriOuting()); assert(phone.morningMessages().some((m) => m.id === "lime_after_outing_hiyori"), "ひよりの外出の後日談も『この前』で届く");
// 神崎・クラウドの♥3の外出（#3097）。第2章だけ。場面が前提にする話（銭湯の紹介・最初の「同士」）を読んだ後、♥5の締めくくりの前に届く。
// ♥3の判定は affinity_level の汎用判定（この試験では affinityLevel が常に5）。
assert.equal(invitationById.lime_outing_kumicho_1.accept_event, "outing_kumicho_1"); assert.equal(invitationById.lime_outing_kumicho_1.time_slot, "noon");
assert.equal(invitationById.lime_outing_kumicho_1.closed_on, 0); assert.equal(invitationById.lime_outing_kumicho_1.private_schedule, "holiday_or_temporary");
assert.equal(invitationById.lime_outing_kuraudo_1.accept_event, "outing_kuraudo_1"); assert.equal(invitationById.lime_outing_kuraudo_1.time_slot, "night"); assert(invitationById.lime_outing_kuraudo_1.after_close);
const rivalOuting = (id) => phone.morningMessages().some((m) => m.id === `lime_outing_${id}_1`);
const rivalOutingReady = { kumicho: { _kumicho_sento_introduced: true }, kuraudo: { _ch2_read_ch2_kuraudo_second: true } };
for (const id of ["kumicho", "kuraudo"]) {
  const base = { chapter: 2, day: 5, contacts: [id], affinity: { [id]: 33 } };
  reset({ ...base, flags: { ...rivalOutingReady[id] } }); assert(rivalOuting(id), `${id}: 第2章の♥3で誘う`);
  reset({ ...base }); assert(!rivalOuting(id), `${id}: 場面が前提にする話を読む前は誘わない`);
  reset({ ...base, flags: { ...rivalOutingReady[id] }, finales: { [id]: { route: "friend" } } }); assert(!rivalOuting(id), `${id}: ♥5の締めくくりの後は誘わない`);
  reset({ ...base, chapter: 3, flags: { ...rivalOutingReady[id] } }); assert(!rivalOuting(id), `${id}: 第2章の外では誘わない`);
  reset({ ...base, flags: { ...rivalOutingReady[id], [`_invited_lime_outing_${id}_1`]: true, [`_outing_done_${id}`]: true } });
  assert(!rivalOuting(id)); assert(phone.morningMessages().some((m) => m.id === `lime_after_outing_${id}`), `${id}: 外出の後日談も『この前』で届く`);
}
// 洞吹・スティーブ・ヴォルクの♥3の外出（#3097 PR-H）。東京の日常ループ（版3）の昼の空きにだけ、この周回で LIME を交換した後
// （交換の場面の既読）・♥5の締めくくりの前に届く。地元で会う誘いと違い、東京にいる間に届く（region: "tokyo"）。日を改めて届け直さない。
for (const id of ["ayatori", "steve", "volk"]) {
  const invite = invitationById[`lime_outing_${id}_1`];
  assert.equal(invite.accept_event, `outing_${id}_1`); assert.equal(invite.time_slot, "noon");
  assert.equal(invite.chapter, 3); assert.equal(invite.region, "tokyo"); assert(!invite.important, `${id}: 日を改めて届け直さない`);
  const exchanged = { [`_ch3_read_ch3_${id}_lime`]: true };
  // 東京の章内日 = day - startDay + 1（startDay 40 の day 45 は DAY6 の昼の空き、day 47 は本筋が昼を使う DAY8）
  const tokyo = (day, flags = {}, extra = {}) => reset({ chapter: 3, day, contacts: [id], affinity: { [id]: 33 },
    flags: { _ch3_intro: { startDay: 40, stage: 5, routeVersion: 3 }, _ch2_region: "tokyo", ...flags }, ...extra });
  tokyo(45, exchanged); assert(rivalOuting(id), `${id}: 東京の昼の空きに誘う`);
  // 届く日は core/tokyo-clock.js の昼の空き（TOKYO_FREE_TIMES_V3）と同じ（phone.js の写しがずれていないか）
  for (let tokyoDay = 1; tokyoDay <= 14; tokyoDay++) {
    tokyo(39 + tokyoDay, exchanged);
    assert.equal(rivalOuting(id), TOKYO_FREE_TIMES_V3.some((w) => w.day === tokyoDay && w.slot === 0), `${id}: DAY${tokyoDay}`);
  }
  tokyo(45); assert(!rivalOuting(id), `${id}: この周回で LIME を交換する前は誘わない`);
  tokyo(47, exchanged); assert(!rivalOuting(id), `${id}: 本筋の場面が昼の行動を使う日は誘わない`);
  tokyo(45, exchanged, { finales: { [id]: { route: "friend" } } }); assert(!rivalOuting(id), `${id}: ♥5の締めくくりの後は誘わない`);
  tokyo(45, { ...exchanged, _ch2_region: "home" }); assert(!rivalOuting(id), `${id}: 東京の外（出発前の地元）では誘わない`);
  tokyo(45, { ...exchanged, _ch3_intro: { startDay: 40, stage: 5, routeVersion: 2 } }); assert(!rivalOuting(id), `${id}: 日常ループでない旧行程では誘わない`);
  tokyo(45, exchanged, { tokyoVisits: { plans: [{ status: "planned", meetup: { id: "d6-noon", day: 45, slot: 0 }, date: { id: "d6-night", day: 45, slot: 1 } }] } });
  assert(!rivalOuting(id), `${id}: 恋人の東京訪問の約束がある昼には誘わない`);
  // 一度届いた誘いは、返事をしそびれても日を改めて届かない（東京の空き時間を誘いで塞がない）
  tokyo(46, exchanged, { limeRead: [invite.id], inbox: [item(invite, { day: 45, read: true, done: true, result: "expired", replyState: "expired" })] });
  assert(!rivalOuting(id), `${id}: 返事をしそびれた誘いを日を改めて届けない`);
  // 受けた昼の約束は、東京にいても誘いの時間帯として有効（地元の約束のように流さない）
  tokyo(45, { ...exchanged, [`_invited_${invite.id}`]: true }, { inbox: [item(invite, { read: true, done: true, result: "accepted", replyState: "replied" })] });
  state.pendingInvite = { event: invite.accept_event, sender: id, slot: 0, day: 45, originId: invite.id };
  phone.expireInvitations(); assert.equal(state.pendingInvite?.originId, invite.id, `${id}: 東京で受けた約束を流さない`);
  tokyo(46, { ...exchanged, [`_invited_${invite.id}`]: true, [`_outing_done_${id}`]: true });
  assert(!rivalOuting(id)); assert(phone.morningMessages().some((m) => m.id === `lime_after_outing_${id}`), `${id}: 外出の後日談も『この前』で届く`);
}
// 神崎の店の定休日（day % 7 === 0）以外は、臨時休業の一言を添えて誘う（なると同じ holiday_or_temporary）。
reset({ chapter: 2, day: 5, contacts: ["kumicho"], affinity: { kumicho: 33 }, flags: { _kumicho_sento_introduced: true } });
const kumichoTemporary = phone.morningMessages().find((m) => m.id === "lime_outing_kumicho_1");
assert(kumichoTemporary.temporary_closed); assert.match(kumichoTemporary.messages[0].text, /臨時/);
reset({ chapter: 2, day: 7, contacts: ["kumicho"], affinity: { kumicho: 33 }, flags: { _kumicho_sento_introduced: true } });
const kumichoHoliday = phone.morningMessages().find((m) => m.id === "lime_outing_kumicho_1");
assert(!kumichoHoliday.temporary_closed); assert.equal(kumichoHoliday.closed_on, 0);
reset({ chapter: 1, day: 6, contacts: ["hiyori"], flags: { _lime_contact_hiyori: true, _hiyori_charm_done: true } });
assert(phone.morningMessages().some((m) => m.id === "lime_hiyori_charm"), "相席のあと、席の話が届く");
reset({ chapter: 1, day: 6, contacts: ["hiyori"], flags: { _lime_contact_hiyori: true, _hiyori_peach_talk_done: true } });
assert(phone.morningMessages().some((m) => m.id === "lime_hiyori_peach"), "桃の話のあと、本音のひとことが届く");
// 夢の話（SPC11）: 一通目が「朝まで……」で止まり、続きで飲み明かす夢と分かる。
// 涙の再会の翌朝には届けず、再会の続き（hiyori_tonari_followup）を読んだ後に届く。
const hiyoriDream = () => phone.morningMessages().some((m) => m.id === "lime_hiyori_dream");
reset({ chapter: 1, day: 6, contacts: ["hiyori"], flags: { _lime_contact_hiyori: true, _hiyori_tonari_return_done: true, _invited_lime_outing_hiyori_1: true } });
assert(!hiyoriDream(), "再会の直後には夢の話が届かない");
// 同じ人からは1朝1話題。外出の誘い（lime_outing_hiyori_1）を受け取った後の朝で確かめる
reset({ chapter: 1, day: 6, contacts: ["hiyori"], flags: { _lime_contact_hiyori: true, _hiyori_tonari_return_done: true, _hiyori_tonari_followup_done: true, _invited_lime_outing_hiyori_1: true } });
assert(hiyoriDream(), "再会の続きのあと、夢の話が届く");
reset({ day: 3, contacts: ["naru"] }); const naruDayOff = phone.morningMessages().find((m) => m.id === "lime_outing_naru_1"); assert(naruDayOff); assert(naruDayOff.messages.some((line) => /休み/.test(typeof line === "string" ? line : line.text)));
state.day = 4; const naruTemporary = phone.morningMessages().find((m) => m.id === "lime_outing_naru_1"); assert.equal(naruTemporary.time_slot, "noon"); assert(naruTemporary.temporary_closed);
// #5583: 臨時休業の前置きで誘いを重ねない。受信済みの旧トークや返事は書き換えない。
for (const [sender, id, offDay, question] of [
  ["naru", "lime_outing_naru_1", 10, /お前も来る？/g],
  ["minto", "lime_outing_minto_1", 6, /(?:買い物 付き合ってくれる|一緒に選んでくれる)？/g],
]) {
  const template = invitationById[id], original = clone(template);
  reset({ day: offDay, contacts: [sender], flags: { _minto_identity_revealed: true } });
  db.lime = [template];
  const regular = phone.morningMessages().find((m) => m.id === id);
  assert.equal(regular.time_slot, "noon"); assert.equal(regular.closed_on, template.closed_on);
  assert.deepEqual(clone(regular.messages), original.messages, "定休日の本文はそのまま");
  state.day = 9;
  const temporary = phone.morningMessages().find((m) => m.id === id);
  assert.equal(temporary.time_slot, "noon"); assert(temporary.temporary_closed);
  assert.equal(temporary.messages.length, 2, "本題の吹き出しを残し、臨時休業を別に足さない");
  assert.match(temporary.messages[0].text, /臨時/);
  assert.deepEqual(clone(temporary.messages[1]), original.messages[1]);

  const old = item({ ...temporary, messages: [db.limeTemplates.temporary_closure_preface[sender], ...original.messages] },
    { day: 7, read: true, done: true, result: "expired", replyState: "expired", log: [{ note: "旧履歴" }] });
  const snapshot = clone(old);
  state.inbox.push(clone(old)); state.limeRead.push(id);
  assert.equal(phone.deliverMorning(), 1);
  let received = state.inbox.at(-1);
  assert.equal(received.id, `${id}_retry_c1_d9`); assert.equal(received.originId, id);
  const text = received.msg.messages.map((line) => line.text || line).join("\n");
  assert.equal(received.msg.messages.length, 2); assert.equal([...text.matchAll(/臨時/g)].length, 1);
  assert.equal([...text.matchAll(question)].length, 1); assert(!text.includes("{private"));
  assert.deepEqual(clone(received.msg.messages[1]), original.messages[1]);
  let reopen = phone.openLime({ sender }); await click("reply-2"); await click("phone-close"); await reopen;
  assert(received.read && !received.done && received.replyState === "waiting");
  // シリアライズ済みの受信箱を再現し、同じ朝の再配信で重ならないこと・返事が一度だけなことを確認。
  state.inbox = clone(state.inbox); received = state.inbox.at(-1);
  assert.equal(phone.deliverMorning(), 0);
  reopen = phone.openLime({ sender }); await click(sender === "naru" ? "reply-0" : "reply-1"); await closeThread(reopen);
  assert.equal(received.result, sender === "naru" ? "accepted" : "declined");
  if (sender === "naru") assert.deepEqual([state.pendingInvite.slot, state.pendingInvite.temporaryClosed], [0, true]);
  else assert(!state.pendingInvite);
  assert.equal(received.log.filter((entry) => entry.me).length, 1);
  assert.equal(state.limeRead.filter((readId) => readId === received.id).length, 1);
  assert.deepEqual(state.inbox[0], snapshot, "旧トークそのものを書き換えない");
  assert.deepEqual(clone(template), original, "テンプレートそのものを書き換えない");
}
// #5606/#5607: 翌日の再案内は専用の本文だけ。保留と明示的な辞退は別に扱う。
for (const [id, chapter, day, flags] of [
  ["lime_outing_kumicho_1", 2, 21, { _ch2_day1: { startDay: 18 }, _kumicho_sento_introduced: true }],
  ["lime_wang_tonari_visit", 5, 66, { _ch5: { startDay: 61 }, _ch2_region: "home" }],
]) {
  const template = invitationById[id], { sender } = template;
  reset({ chapter, day, contacts: [sender], flags });
  db.lime = [template];
  assert.equal(phone.deliverMorning(), 1);
  assert.deepEqual(clone(state.inbox[0].msg.messages), template.messages, "初回の本文はそのまま");
  let reopen = phone.openLime({ sender }); await click("reply-2"); await click("phone-close"); await reopen;
  assert.equal(state.inbox[0].replyState, "waiting"); assert(!state.pendingInvite);
  state.day++;
  assert.equal(phone.deliverMorning(), 1);
  assert.equal(state.inbox[0].result, "expired");
  assert.deepEqual(clone(state.inbox[0].msg.messages), template.messages, "旧トークに上書きしない");
  let reply = state.inbox[1];
  assert.equal(reply.originId, id);
  assert.equal(reply.msg.time_slot, "noon");
  const text = reply.msg.messages.map(line => line.text || line);
  if (sender === "kumicho") {
    assert(reply.msg.temporary_closed);
    assert.equal(state.flags._temporary_closed_kumicho, "2:22");
    assert.deepEqual(clone(text), [db.limeTemplates.temporary_closure_preface.kumicho, ...template.reminder_messages]);
  } else {
    assert.deepEqual(clone(text), template.reminder_messages);
    assert.match(text[0], /^まだ日本にいる/);
    assert(!text.some(line => line.includes("日本に着いた")));
  }
  state.inbox = clone(state.inbox);
  assert.equal(phone.deliverMorning(), 0, "同じ日のロードで重複配信しない");
  reply = state.inbox[1];
  const legacyResponse = { sender, text: "分かった。日本には、もう少しいる。また聞くよ" };
  // 更新前に受信して、返事だけ決めずにセーブした場合。
  if (sender === "master_hookah") reply.msg.decline_response = legacyResponse;
  reopen = phone.openLime({ sender }); await click(sender === "kumicho" ? "reply-0" : "reply-1"); await closeThread(reopen);
  if (sender === "kumicho") {
    assert.equal(reply.result, "accepted");
    assert.equal(state.pendingInvite.slot, 0);
    assert(state.pendingInvite.temporaryClosed);
  } else {
    assert.equal(reply.result, "declined");
    assert(reply.log.some(entry => entry.me === false && entry.text === "分かった 急に声をかけて悪かったね"));
    assert(!reply.log.some(entry => entry.text === legacyResponse.text));
    assert.equal(reply.msg.decline_response, legacyResponse, "保存済みの受信内容は書き換えない");
    assert(!reply.needsResend && !state.pendingInvite);
    for (let i = 0; i < 6; i++) { state.day++; assert.equal(phone.deliverMorning(), 0); }
  }
}
// 別の約束への承諾で自動辞退するときも、古い返事を新しくログに書かない。競合時の再案内は維持。
{
  reset({ chapter: 5, day: 66, contacts: ["master_hookah", "rio"], flags: { _ch5: { startDay: 61 }, _ch2_region: "home" } });
  const wang = invitationById.lime_wang_tonari_visit;
  const rival = invitation("other-noon", "rio", { time_slot: "noon" });
  db.lime = [wang, rival];
  const oldResponse = { sender: "master_hookah", text: "分かった。日本には、もう少しいる。また聞くよ" };
  const saved = item({ ...wang, decline_response: oldResponse });
  const history = item({ ...wang, decline_response: oldResponse }, { id: "past", originId: "past", day: 65, read: true, done: true,
    result: "declined", replyState: "replied", log: [{ me: false, text: oldResponse.text }] });
  state.inbox.push(history, saved, item(rival));
  const reopen = phone.openLime({ sender: "rio" }); await click("reply-0"); await closeThread(reopen);
  assert.equal(saved.result, "conflict_declined");
  assert(saved.needsResend);
  assert(saved.log.some(entry => entry.me === false && entry.text === "分かった 急に声をかけて悪かったね"));
  assert(!saved.log.some(entry => entry.text === oldResponse.text));
  assert.equal(saved.msg.decline_response, oldResponse);
  assert.equal(history.log[0].text, oldResponse.text, "送信済みの履歴は書き換えない");
}
// 次の私服の約束を定休日だけに縛らない。配信した時点で本文と予約時刻を一緒に確定。
for (const day of [6, 11]) {
  reset({ day, lastBaitoDay: day, flags: { _minto_identity_revealed: true, _minto_fifth_done: true }, contacts: ["minto"] }); db.lime = [invitationById.lime_outing_minto_2];
  const flexible = phone.morningMessages({ fixedNight: () => false })[0]; assert(flexible); assert.equal(flexible.time_slot, day === 6 ? "noon" : "night");
  assert.equal(flexible.after_close, day !== 6); assert.equal(flexible.closed_on, day === 6 ? 6 : undefined);
  const text = JSON.stringify(flexible); assert(!text.includes("{private")); assert.match(text, day === 6 ? /お店がお休み.*午後/ : /仕事を終えたあと/);
  assert.equal(phone.deliverMorning({ fixedNight: () => false }), 1);
  const received = state.inbox[0]; assert.equal(received.msg.time_slot, flexible.time_slot);
  session = phone.openLime({ sender: "minto" }); await click("reply-0"); await closeThread(session);
  assert.equal(state.pendingInvite.slot, day === 6 ? 0 : 1); assert.equal(state.pendingInvite.afterClose, day !== 6);
  phone.expireInvitations({ fixedNight: () => false }); assert(state.pendingInvite, "resolved night slot must survive reopening LIME");
}
reset({ day: 11, lastBaitoDay: 11, flags: { _minto_identity_revealed: true, _minto_fifth_done: true }, contacts: ["minto"] }); db.lime = [invitationById.lime_outing_minto_2]; assert.equal(phone.deliverMorning({ fixedNight: () => true }), 1); assert(state.inbox[0].msg.temporary_closed);
session = phone.openLime({ sender: "minto" }); await click("reply-0"); await closeThread(session);
assert.equal(state.pendingInvite.slot, 0); assert(state.pendingInvite.temporaryClosed); assert(!state.pendingInvite.afterClose);
assert.equal(state.flags._temporary_closed_minto, "1:11");
phone.expireInvitations(); assert(state.pendingInvite, "temporary holiday must survive reopening LIME without fixed-night options");
// 返事を忘れた休日の約束を、次の適合する仕事後の夜に再案内。本文に古い休日を残さない。
reset({ day: 11, lastBaitoDay: 11, flags: { _minto_identity_revealed: true, _minto_fifth_done: true }, contacts: ["minto"] }); db.lime = [invitationById.lime_outing_minto_2];
const oldHoliday = { ...invitationById.lime_outing_minto_2, time_slot: "noon", closed_on: 6, after_close: false, messages: ["午後、会える？"] };
state.inbox.push(item(oldHoliday, { day: 6, read: true })); state.limeRead.push(oldHoliday.id);
assert.equal(phone.deliverMorning({ fixedNight: () => false }), 1); const laterPrivate = state.inbox.at(-1).msg;
assert(laterPrivate.origin_id === oldHoliday.id && laterPrivate.id.includes("_retry_c1_d11")); assert.equal(laterPrivate.time_slot, "night"); assert(laterPrivate.after_close); assert(!/お店がお休み|\{private/.test(JSON.stringify(laterPrivate)));
// 既存予約が古い休日枠だった場合も、営業時間外でない昼の約束を履歴付きで再案内へ。
reset({ day: 11, lastBaitoDay: 11, flags: { _minto_identity_revealed: true, _minto_fifth_done: true }, contacts: ["minto"] }); db.lime = [invitationById.lime_outing_minto_2];
const oldWrongDay = item(oldHoliday, { read: true, done: true, result: "accepted" }); state.inbox.push(oldWrongDay);
state.pendingInvite = { day: 11, originId: oldHoliday.id, event: oldHoliday.accept_event, sender: "minto", slot: 0 };
phone.expireInvitations({ fixedNight: () => false }); assert.equal(state.pendingInvite, null); assert(oldWrongDay.needsResend); assert(oldWrongDay.log.some((l) => /別の日/.test(l.note || "")));

// 第2章は通算日を保存し、朝の条件と記念日だけを適切な時計で読む。
reset({ chapter: 2, day: 16, flags: { _ch2_day1: { startDay: 15 }, _ch2_ageha_contact: true }, contacts: ["ageha"] });
db.lime = allMessages.filter(m => m.id === "lime_ch2_ageha_after_visit");
assert.equal(phone.deliverMorning(), 1); assert.equal(state.inbox[0].msg.sender, "ageha");
assert.equal(phone.deliverMorning(), 0, "Read/unread buffers must not duplicate the new contact's message");
reset({ chapter: 2, day: 16, flags: { _ch2_day1: { startDay: 15 }, _ch2_ageha_contact: true }, contacts: [] });
db.lime = allMessages.filter(m => m.id === "lime_ch2_ageha_after_visit"); assert.equal(phone.deliverMorning(), 0, "No message without an actual contact exchange");
reset({ chapter: 1, day: 3, flags: { _ch2_ageha_contact: true }, contacts: ["ageha"] });
db.lime = allMessages.filter(m => m.id === "lime_ch2_ageha_after_visit"); phone.deliverMorning(); assert(!state.inbox.some(item => item.msg.sender === "ageha"));
reset({ chapter: 2, day: 17, flags: { _ch2_day1: { startDay: 15 } }, contacts: ["naru"] });
db.lime = [{ id: "ch2_clock_probe", sender: "naru", chapter: 2, type: "chat", trigger_condition: "lime_exchanged", trigger_day: 3, messages: ["章内DAY3"] }];
assert.equal(phone.deliverMorning(), 1, "Chapter-scoped triggers use local DAY3, not elapsed day17");
reset({ chapter: 2, day: 16, flags: { _ch2_day1: { startDay: 15 } }, lovers: ["minto"], contacts: ["minto"], loverSince: { minto: 6 } });
db.lime = []; db.lover = { anniversary: { minto: { m: ["{n}日"], r: [] } } };
assert.equal(phone.morningMessages()[0].id, "_lover_anniv_minto_n10", "Chapter transition must preserve ten-day anniversaries");
reset({ chapter: 2, day: 16, flags: { _ch2_day1: { startDay: 15 } }, lovers: ["minto"], contacts: ["minto"], lastDate: { minto: 12 }, loverEventsSeen: ["lover_minto_lv1"] });
db.lime = []; db.lover = { inviteLines: { minto: ["仕事のあと"] } };
assert.equal(phone.morningMessages()[0].type, "invitation", "Dates remain available before the chapter-two tournament");

// #2035: 正本へ移した3通は、条件・未読/既読の復元後も一度だけ配信する。
for (const [id, sender, chapter, flag] of [
  // サメちゃんとは第2章の開店準備中の店先で出会う（#5293）。第1章には届かない
  ["lime_naru_samechan_nickname", "naru", 2, "_samechan_first_encounter"],
  ["lime_samechan_preparing_thanks", "samechan", 2, "_samechan_first_encounter"],
  ["lime_samechan_opening", "samechan", 2, "_shishark_opened"],
]) {
  const message = allMessages.find(m => m.id === id);
  assert(message, id);
  const setup = (overrides = {}) => {
    reset({ chapter, day: 9, contacts: [sender], flags: { [flag]: true }, ...overrides });
    db.lime = [message];
  };
  setup({ flags: {} });
  assert.equal(phone.deliverMorning(), 0, `${id}: flag required`);
  setup({ contacts: [] });
  assert.equal(phone.deliverMorning(), 0, `${id}: contact required`);
  setup({ chapter: chapter === 1 ? 2 : 1 });
  assert.equal(phone.deliverMorning(), 0, `${id}: chapter required`);
  setup();
  assert.equal(phone.deliverMorning(), 1, `${id}: deliver when eligible`);
  assert.equal(state.inbox[0].id, id);
  assert.equal(state.inbox[0].read, false);
  const unread = clone(state);
  setup(unread);
  assert.equal(phone.deliverMorning(), 0, `${id}: unread survives restore without duplicate`);
  assert.equal(state.inbox[0].read, false);
  state.inbox[0].read = true; state.inbox[0].done = true; state.limeRead.push(id);
  const read = clone(state);
  setup(read);
  assert.equal(phone.deliverMorning(), 0, `${id}: read survives restore without redelivery`);
  assert.equal(state.inbox[0].read, true);
}

// #5293: 準備中のお礼は、開店（試煙会の次の日）より後には届けない（開店の知らせと順序が逆にならない）。
{
  const message = allMessages.find(m => m.id === "lime_samechan_preparing_thanks");
  reset({ chapter: 2, day: 9, contacts: ["samechan"], flags: { _samechan_first_encounter: true, _shishark_opened: true } });
  db.lime = [message];
  assert.equal(phone.deliverMorning(), 0, "開店の後は準備中のお礼を届けない");
}

// #3081: 目をそらす話を読んだあと、章を問わず一度だけ届く。
{
  const id = "lime_samechan_after_seat";
  const message = allMessages.find(m => m.id === id);
  assert(message, id);
  const setup = (overrides = {}) => {
    reset({ chapter: 2, day: 9, contacts: ["samechan"], flags: { _samechan_look_away_done: true }, ...overrides });
    db.lime = [message];
  };
  setup({ flags: {} });
  assert.equal(phone.deliverMorning(), 0, `${id}: flag required`);
  setup({ contacts: [] });
  assert.equal(phone.deliverMorning(), 0, `${id}: contact required`);
  setup();
  assert.equal(phone.deliverMorning(), 1, `${id}: deliver when eligible`);
  assert.equal(state.inbox[0].id, id);
  setup({ chapter: 4 });
  assert.equal(phone.deliverMorning(), 1, `${id}: later chapters still deliver`);
}

// #3081: ヌールは砂丘の告白に応えた時だけ連絡先を交換する。交換前・断った時は届かない。
{
  const id = "lime_noor_after_sunset";
  const message = allMessages.find(m => m.id === id);
  assert(message, id);
  const setup = (overrides = {}) => {
    reset({ chapter: 4, day: 11, contacts: ["noor"], flags: { _lime_contact_noor: true }, ...overrides });
    db.lime = [message];
  };
  setup({ flags: {} });
  assert.equal(phone.deliverMorning(), 0, `${id}: accepted confession required`);
  setup({ contacts: [] });
  assert.equal(phone.deliverMorning(), 0, `${id}: exchanged contact required`);
  setup();
  assert.equal(phone.deliverMorning(), 1, `${id}: delivered after exchange`);
  assert.equal(state.inbox[0].id, id);
  assert.equal(phone.deliverMorning(), 0, `${id}: unread is not stacked`);
  setup({ chapter: 5, day: 61 });
  assert.equal(phone.deliverMorning(), 1, `${id}: a late chapter 5 confession also delivers`);
}

// 帰国後の時差の2通（第5章・はじめが地元にいる朝・恋人だけ）。行き違い→朝の三十分の順に、1通目を読んでから2通目。
{
  const ids = ["lime_noor_missed_call", "lime_noor_noon_call"];
  const [missed, noon] = ids.map(id => allMessages.find(m => m.id === id));
  assert(missed && noon, ids.join(","));
  for (const m of [missed, noon]) {
    assert.equal(m.route, "romance", `${m.id}: lovers only`);
    assert.equal(m.region, "home", `${m.id}: only while hajime is home`);
  }
  // 第5章の1日目は通算55日目（章内日 = day - 54）
  const setup = (overrides = {}, flags = {}) => {
    reset({ chapter: 5, day: 57, contacts: ["noor"], lovers: ["noor"], ...overrides,
      flags: { _lime_contact_noor: true, _ch5: { startDay: 55 }, _ch2_region: "home", ...flags } });
    db.lime = [missed, noon];
  };
  setup({ day: 56 });
  assert.equal(phone.deliverMorning(), 0, "missed_call: not before chapter day 3");
  setup();
  assert.equal(phone.deliverMorning(), 1, "missed_call: delivered at home on chapter day 3");
  assert.equal(state.inbox[0].id, missed.id);
  assert.equal(phone.deliverMorning(), 0, "missed_call: unread is not stacked");
  setup({}, { _ch2_region: "dubai" });
  assert.equal(phone.deliverMorning(), 0, "missed_call: not while hajime is in Dubai");
  setup({}, { _friend_noor: true });
  assert.equal(phone.deliverMorning(), 0, "missed_call: not on the friend landing");
  setup({ contacts: [], lovers: [] }, { _lime_contact_noor: false });
  assert.equal(phone.deliverMorning(), 0, "missed_call: not before the confession");
  setup({ chapter: 4 });
  assert.equal(phone.deliverMorning(), 0, "missed_call: chapter 5 only");
  // 2通目は章内7日目から。1通目が先に届き、読んだ後の朝に届く
  setup({ day: 61 });
  assert.equal(phone.deliverMorning(), 1);
  assert.equal(state.inbox[0].id, missed.id, "missed_call comes first");
  state.inbox[0].read = true; state.limeRead.push(missed.id); state.day = 62;
  assert.equal(phone.deliverMorning(), 1, "noon_call: next morning after reading the first");
  assert.equal(state.inbox[1].id, noon.id);
  setup({ day: 60, limeRead: [missed.id] });
  assert.equal(phone.deliverMorning(), 0, "noon_call: not before chapter day 7");
}

// ヌールの砂丘の節目は既存の恋人Lvと既読判定を使い、飛ばし読み・再読をしない。
{
  reset({ chapter: 4, lovers: ["noor"], loveLevel: { noor: 1 }, lovePts: { noor: 9 } });
  const events = JSON.parse(await fs.readFile(new URL("data/dialogue/lover_events.json", dataRoot), "utf8"));
  db.dialogues = Object.fromEntries(events.dialogues.filter(scene => scene.dialogue_id.startsWith("lover_noor_")).map(scene => [scene.dialogue_id, scene]));
  assert.equal(romance.loverMilestoneDue("noor", { home: false }), "lover_noor_lv1");
  assert.equal(await romance.playLoverMilestone("noor", { home: false }), true);
  assert.deepEqual(clone(state.loverEventsSeen), ["lover_noor_lv1"]);
  assert.equal(romance.loverMilestoneDue("noor", { home: false }), null);
  state.loveLevel.noor = 2;
  assert.equal(romance.loverMilestoneDue("noor", { home: false }), "lover_noor_lv2");
  assert.equal(actualStats.bond.private, false);
}

// #3081: 水が減るまでいた夜のあと、章を問わず一度だけ届く。
{
  const id = "lime_tsumugi_low_water";
  const message = allMessages.find(m => m.id === id);
  assert(message, id);
  const setup = (overrides = {}) => {
    reset({ chapter: 2, day: 9, contacts: ["tsumugi"], flags: { _spot_seen_ch1_tsumugi_low_water: true }, ...overrides });
    db.lime = [message];
  };
  setup({ flags: {} });
  assert.equal(phone.deliverMorning(), 0, `${id}: flag required`);
  setup({ contacts: [] });
  assert.equal(phone.deliverMorning(), 0, `${id}: contact required`);
  setup();
  assert.equal(phone.deliverMorning(), 1, `${id}: deliver when eligible`);
  assert.equal(state.inbox[0].id, id);
  assert.equal(phone.deliverMorning(), 0, `${id}: unread is not stacked`);
  setup({ chapter: 1 });
  assert.equal(phone.deliverMorning(), 1, `${id}: chapter 1 still delivers`);
  setup({ chapter: 4 });
  assert.equal(phone.deliverMorning(), 1, `${id}: later chapters still deliver`);
}

// #5267: 遅れて届いても過去の日付・天気・時刻と食い違わない文面。ヌールの友達LIME（L41・離れた店を想像し合う）は、
// はじめが東京・ドバイにいる朝には届かず、地元に帰ってから（友達になれるのは第4章のドバイなので、第5章の地元）。返事は店を開けた事実を求めない。
{
  const byId = id => allMessages.find(m => m.id === id);
  const lines = id => byId(id).messages.map(m => m.text).filter(Boolean);
  assert.equal(lines("lime_rio_report")[0], "おはよ モルモットくん この前のB-7 本国がレポート気に入ったって");
  assert.equal(lines("lime_tsumugi_low_water")[1], "……この前は 炭が終わるまで いさせてもらいました");
  assert.equal(lines("L23")[0], "雨の日は 炭を搬入口に出すなよ", "Sumi's advice does not claim today's weather");
  assert.deepEqual(lines("L36"), ["昨日の記録 もう閉じたか", "お前の店の一日だ 書けたか", "空なら 今日から書け 推測で埋めるな"]);
  assert.deepEqual(byId("L36").replies.map(r => [r.text, r.response]), [["書きました あとで送ります", "送れ 測ったものだけを 書け"],
    ["まだ空です 今日から書きます", "それでいい 昨日の欄は空けておけ"]]);
  assert.equal(lines("L20")[0], "熱の順番 一から見直してるんだ", "the shared first line works after either chapter 5 Ayatori LIME");
  assert(lines("L20").some(text => text.startsWith("メモの一行目だけ シェアする")), "the memo line stays");
  assert.equal(byId("L41").replies[0].text, "店に立つたび そっちを思い出すよ");
  for (const id of ["lime_rio_report", "lime_tsumugi_low_water"]) assert(!lines(id).some(text => text.includes("昨日")), id);
  // 同じ種類の文面（#5326 で横断確認）: はじめの前日の一台を前提にしない／朝に届く連絡で、その日の閉店後を今のこととして言わない
  assert.equal(lines("L22")[0], "客が この前の一台の礼を言いに来た 作ったのはお前だ");
  assert.deepEqual(lines("L24").slice(0, 2), ["ゆうべ 閉店後の一台を多めに詰めた", "カルダモンだけだ 次は お前の分も残しとく"]);
  assert.deepEqual(byId("L24").replies.map(r => r.text), ["残してくれるんですね", "スミさんは吸わないんですか"]);
  assert.equal(lines("L18")[0], "ゆうべ 煙幕を閉めたあと 一台だけやり直した");
  assert.equal(lines("L26")[0], "ゆうべは風が強くて カフェを少し早く閉めた 席の砂を払うだけで 一日が終わった");
  for (const id of ["L18", "L22", "L24", "L26"]) assert(!lines(id).some(text => /昨日|今日はもう閉め|今日は多めに|早く閉めた .*座ったところ/.test(text)), id);
  const message = byId("L41");
  assert.equal(message.region, "home");
  assert.equal(message.chapter, 5);
  const setup = (overrides = {}) => {
    reset({ chapter: 5, day: 80, contacts: ["noor"], flags: { _friend_noor: true, _lime_contact_noor: true }, finales: { noor: { route: "friend", day: 50 } }, ...overrides });
    db.lime = [message];
  };
  for (const region of ["dubai", "tokyo"]) {
    setup(); state.flags._ch2_region = region;
    assert.equal(phone.deliverMorning(), 0, `L41: not while Hajime is in ${region}`);
  }
  for (const region of [undefined, "home", "widehanga"]) {
    setup(); if (region) state.flags._ch2_region = region;
    assert.equal(phone.deliverMorning(), 1, `L41: delivered at home (${region ?? "no region"})`);
    assert.equal(state.inbox[0].id, "L41");
  }
  setup({ chapter: 4, day: 50 });
  assert.equal(phone.deliverMorning(), 0, "L41: not during chapter 4 (Dubai)");
}

// #1178 CH2-TF-02/03: 実データの日数指定LIMEを章内日で配信する。
for (const [id, sender, due] of [
  ["lime_ageha_day3", "ageha", 3],
  ["lime_ageha_day5", "ageha", 5],
  ["rumor_kemuri_experiments", "naru", 3],
]) {
  const message = allMessages.find(m => m.id === id);
  assert(message, id);
  for (const startDay of [8, 15]) {
    const setup = (localDay, overrides = {}) => {
      reset({ chapter: 2, day: startDay + localDay - 1, lastBaitoDay: startDay + localDay - 1,
        flags: { _ch2_day1: { startDay } }, contacts: [sender], ...overrides });
      db.lime = [message];
    };
    for (const [day, expected] of [[due - 1, 0], [due, 1], [due + 1, 1], [due + 2, 0]]) {
      setup(day);
      assert.equal(phone.deliverMorning(), expected, `${id}: start=${startDay}, DAY${day}`);
      if (expected) {
        assert.equal(state.inbox[0].id, id);
        assert.equal(phone.deliverMorning(), 0, `${id}: 未読を二重配信しない`);
        state.inbox[0].read = true; state.inbox[0].done = true; state.limeRead.push(id);
        const saved = clone(state);
        assert.equal(phone.deliverMorning(), 0, `${id}: 既読を再配信しない`);
        setup(day, saved);
        assert.equal(phone.deliverMorning(), 0, `${id}: 保存復元後も一度きり`);
      }
    }
    setup(due, { contacts: [] });
    assert.equal(phone.deliverMorning(), 0, `${id}: 連絡先交換前は配信しない`);
    for (const chapter of [1, 3]) {
      setup(due, { chapter, day: due, lastBaitoDay: due });
      phone.deliverMorning(); // 第1章DAY3にはスミの固定バイト連絡もある。
      assert(!state.inbox.some(item => item.id === id), `${id}: 第${chapter}章では配信しない`);
    }
    setup(due);
    state.inbox.push(item({ id: `older_${id}`, sender, type: "chat" }));
    assert.equal(phone.deliverMorning(), 0, `${id}: 同じ相手の未読を優先`);
    setup(due);
    assert.equal(phone.deliverMorning({ tournamentDay: true }), 0, `${id}: 大会当日は配信しない`);
  }
}
console.log("[1178 CH2-TF-02/03] PASS actual messages/local days/contacts/chapter/once/restore");

// #1210: 訪問直後の返信は、同じ朝に窓が開く定期雑談より先。定期雑談は次の朝（+1日）に届く。
{
  const day3 = allMessages.find(m => m.id === "lime_ageha_day3");
  const afterVisit = allMessages.find(m => m.id === "lime_ch2_ageha_after_visit");
  assert(day3 && afterVisit);
  reset({ chapter: 2, day: 17, flags: { _ch2_day1: { startDay: 15 }, _ch2_ageha_contact: true }, contacts: ["ageha"] });
  db.lime = [day3, afterVisit]; // ファイル順では定期雑談が先。priority で返信を先に届ける。
  assert.equal(phone.deliverMorning(), 1);
  assert.equal(state.inbox.map(i => i.id).join(), "lime_ch2_ageha_after_visit");
  state.inbox[0].read = true; state.inbox[0].done = true; state.limeRead.push(afterVisit.id);
  state.day = 18; // chapterDay 4。day3 の trigger_day 3 は +1 日まで有効。
  assert.equal(phone.deliverMorning(), 1);
  assert.equal(state.inbox.at(-1).id, "lime_ageha_day3");
  assert.equal(state.inbox.filter(i => i.id === "lime_ageha_day3").length, 1);
  assert.equal(state.inbox.filter(i => i.id === "lime_ch2_ageha_after_visit").length, 1);
}
console.log("[1210] PASS ageha after-visit precedes day3; day3 arrives the next morning");

// #3081: 白いクマの席を読み終えた旗の朝。連絡先があるときだけ、章を問わず一度
{
  const seat = allMessages.find(m => m.id === "lime_ageha_bear_seat");
  assert(seat && seat.trigger_flag === "_ageha_bear_seat_done");
  const deliver = (overrides) => {
    reset({ contacts: ["ageha"], flags: { _ageha_bear_seat_done: true }, ...overrides });
    db.lime = [seat];
    return phone.deliverMorning();
  };
  assert.equal(deliver({ chapter: 2, day: 20, flags: { _ch2_day1: { startDay: 15 }, _ageha_bear_seat_done: true } }), 1);
  assert.equal(state.inbox[0].msg.sender, "ageha");
  assert.equal(phone.deliverMorning(), 0, "unread buffer does not duplicate the seat message");
  assert.equal(deliver({ chapter: 2, day: 20, contacts: [], flags: { _ch2_day1: { startDay: 15 }, _ageha_bear_seat_done: true } }), 0);
  assert.equal(deliver({ chapter: 2, day: 20, flags: { _ch2_day1: { startDay: 15 } } }), 0);
  assert.equal(deliver({ chapter: 1, day: 6, flags: { _ageha_bear_seat_done: true } }), 0);
  assert.equal(deliver({ chapter: 4, day: 40, flags: { _ageha_bear_seat_done: true } }), 1);
  state.inbox[0].read = true; state.inbox[0].done = true; state.limeRead.push(seat.id);
  assert.equal(phone.deliverMorning(), 0, "the seat message is once");
}
console.log("[3081] PASS ageha bear-seat LIME");

// #782 / #4035 D2: 移行前と同じ朝に、友人雑談の先頭2件と同じ本文・返信・好感度で届く。
const earlyNotes = allMessages.filter(m => m.id.startsWith("lime_tsumugi_note_day"));
db.friends = JSON.parse(await fs.readFile(new URL("data/friends.json", root), "utf8"));
const originalFriends = JSON.stringify(db.friends);
function noteMorning(day, overrides = {}, competing = []) {
  reset({ day, contacts: ["tsumugi"], ...overrides });
  db.lime = [...competing, ...earlyNotes];
}
for (const [day, due] of [[4, null], [5, 5], [6, 5], [7, null], [9, null], [10, 10], [11, null]]) {
  noteMorning(day);
  const original = JSON.stringify(db.lime);
  assert.equal(phone.deliverMorning(), due ? 1 : 0, `DAY${day}`);
  if (!due) continue;
  const { id, msg, replyState } = state.inbox[0];
  const chat = db.friends.friends.tsumugi.chats[due === 5 ? 0 : 1];
  assert.equal(id, `lime_tsumugi_note_day${due}`);
  assert.equal(msg.sender, "tsumugi");
  assert.equal(msg.chapter, 1);
  assert.equal(msg.trigger_day, due);
  assert.equal(msg.trigger_condition, "lime_exchanged");
  assert.equal(msg.type, "chat");
  assert.deepEqual(clone(msg.messages), chat.m);
  assert.deepEqual(clone(msg.replies), chat.r);
  assert.equal(replyState, "waiting");
  assert.equal(phone.deliverMorning(), 0);
  state.inbox[0].read = true; state.inbox[0].done = true;
  assert.equal(phone.deliverMorning(), 0);
  state.day++;
  assert.equal(phone.deliverMorning(), 0);
  assert.equal(JSON.stringify(db.lime), original);
  assert.equal(gains.length, 0, "配信だけで好感度を変更した");
}
for (const day of [5, 6, 10]) {
  noteMorning(day, { contacts: [] }); assert.equal(phone.deliverMorning(), 0);
  noteMorning(day, { chapter: 2 }); assert.equal(phone.deliverMorning(), 0);
  noteMorning(day); assert.equal(phone.deliverMorning({ tournamentDay: true }), 0);
  const due = day === 6 ? 5 : day;
  noteMorning(day, { limeRead: [`lime_tsumugi_note_day${due}`] }); assert.equal(phone.deliverMorning(), 0);
  for (const [ago, chapter, sender, read, expected] of [
    [0, 1, "tsumugi", true, 0], [1, 1, "tsumugi", true, 0], [2, 1, "tsumugi", true, 1],
    [2, 1, "tsumugi", false, 0], [1, 2, "tsumugi", true, 1], [1, 1, "naru", true, 1],
  ]) {
    const inbox = [item({ id: "older", sender, type: "chat" }, { day: day - ago, chapter, read, done: read })];
    noteMorning(day, { inbox });
    assert.equal(phone.deliverMorning(), expected, `DAY${day}, ${ago}日前, 第${chapter}章, ${sender}, 既読=${read}`);
  }
}
noteMorning(5, {}, [{ id: "priority_tsumugi", sender: "tsumugi", priority: 1, type: "chat",
  trigger_condition: "lime_exchanged", trigger_day: 5, messages: ["既存の優先連絡"] }]);
assert.equal(phone.deliverMorning(), 1); assert.equal(state.inbox[0].id, "priority_tsumugi");
noteMorning(5, { contacts: ["naru", "adam", "minto", "tsumugi"] },
  ["naru", "adam", "minto"].map(sender => ({ id: `cap_${sender}`, sender, priority: 1,
    type: "chat", trigger_condition: "lime_exchanged", trigger_day: 5, messages: ["既存の優先連絡"] })));
assert.equal(phone.deliverMorning(), 3);
assert(!state.inbox.some(item => item.msg.sender === "tsumugi"));
assert.equal(JSON.stringify(db.friends), originalFriends);
console.log("[4035 D2] PASS つむぎの朝の配信日・受信間隔・本文と返信・一度きり・優先順");

// 章をまたぐ同じ日付と、chapter がない旧セーブの表示。
reset({ chapter: 2, day: 3 });
const historyMessage = { id: "history", sender: "minto", type: "chat", messages: ["履歴"] };
state.inbox.push(
  item(historyMessage, { chapter: 1, day: 14, read: true, done: true }),
);
session = phone.openLime(); await settle();
assert.equal(find(layers.modal, "lime-chat-minto").children[2].children[0].text, "第1章 DAY 14");
await click("phone-close"); await session;
state.inbox.push(
  item(historyMessage, { chapter: 1, day: 3, read: true, done: true }),
  item(historyMessage, { chapter: 2, day: 3, read: true, done: true }),
  item(historyMessage, { day: 2, read: true, done: true }),
);
session = phone.openLime(); await settle();
const row = find(layers.modal, "lime-chat-minto");
assert.equal(row.children[2].children[0].text, "昨日");
await click("lime-chat-minto");
assert.deepEqual(layers.modal.querySelectorAll(".day").map((node) => node.text), ["第1章 DAY 14", "第1章 DAY 3", "今日", "昨日"]);
await closeThread(session);

// #1081 C04: 未読の誘いを前提に約束の場面を始めない。先に開かせるトークを返し、既読や予約済みなら案内しない。
reset({ day: 5, contacts: ["minto"] });
const c04Invite = { originId: "c04_minto", sender: "minto", event: "ch1_minto_fifth", day: 5, slot: 1 };
// 予約だけ残り、本文を読んでいない（旧セーブ/復元）→ そのトークを先に開かせる。
state.inbox.push(item(invitation("c04_minto", "minto"), { read: false, done: true, result: "accepted", replyState: "replied" }));
assert.equal(phone.invitationReadBeforeMeeting(c04Invite), "minto");
// 読み終えていれば案内しない。
state.inbox[0].read = true;
assert.equal(phone.invitationReadBeforeMeeting(c04Invite), null);
// 受信箱に無い予約・予約そのものが無い場合は何も返さない（進行を止めない）。
assert.equal(phone.invitationReadBeforeMeeting({ originId: "missing", sender: "naru" }), null);
assert.equal(phone.invitationReadBeforeMeeting(null), null);
// みんとの私用アカウントなど、トーク単位（account）が分かれていてもその単位で開かせる。
reset({ day: 5, contacts: ["minto"], lovers: ["minto"], loveLevel: { minto: 1 }, met: { minto: true } });
state.inbox.push(item(invitation("c04_private", "minto"), { account: "minto_private", read: false, done: true, result: "accepted" }));
assert.equal(phone.invitationReadBeforeMeeting({ originId: "c04_private", sender: "minto" }), "minto_private");
reset();

// #1897: 大会当日の応援は、本文がある相手のうち連絡先を交換した人から届く（固定の送り主リストを持たない）。
const cheers = (overrides) => { reset({ day: 14, ...overrides }); return [...phone.morningMessages({ tournamentDay: true }).map((m) => m.id)].sort(); };
assert.deepEqual(cheers({ contacts: ["tsumugi", "minto", "rio"] }), ["encourage_minto", "encourage_rio", "encourage_tsumugi"]);
assert.deepEqual(cheers({ contacts: ["ageha", "hiyori"] }), [], "第1章のあげは・儚い演技中のひよりからは届かない");
assert.deepEqual(cheers({ contacts: ["hiyori"], flags: { _hiyori_tonari_return_done: true } }), ["encourage_hiyori"]);
assert.deepEqual(cheers({ contacts: ["samechan"] }), [], "サメちゃんとは第2章で出会うので、第1章の大会の応援は無い（#5293）");
assert.deepEqual(cheers({ chapter: 2, contacts: ["ageha", "samechan"] }), ["encourage_ageha", "encourage_ch2_samechan"], "第2章は審査員として会場へ行く応援");
assert.equal(cheers({ contacts: ["tsumugi", "minto", "rio", "hiyori"], flags: { _hiyori_tonari_return_done: true } }).length, 3, "大会の朝も3通まで");
reset();
// #2025: みんとは第2章では出場せず、店からの応援を別IDで届ける。
assert.deepEqual(cheers({ chapter: 2, contacts: ["minto"], limeRead: ["encourage_minto"] }), ["encourage_ch2_minto"], "第1章の応援を読んだ保存にも第2章の1通が届く");
for (const chapter of [1, 3, 4, 5]) assert(!cheers({ chapter, contacts: ["minto"] }).includes("encourage_ch2_minto"), `第${chapter}章へ県大会の応援を混ぜない`);
assert(!cheers({ chapter: 2, contacts: [] }).includes("encourage_ch2_minto"), "連絡先がなければ届かない");
assert(!cheers({ chapter: 2, contacts: ["minto"], limeRead: ["encourage_ch2_minto"] }).includes("encourage_ch2_minto"), "既読の応援を再送しない");
reset({ chapter: 2, contacts: ["minto"] });
assert(!phone.morningMessages().some(m => m.id === "encourage_ch2_minto"), "大会日以外は届かない");
assert.equal(phone.deliverMorning({ tournamentDay: true }), 1);
assert.equal(phone.deliverMorning({ tournamentDay: true }), 0, "受信直後の再実行でも増殖しない");
const mintoCheer = state.inbox.find(i => i.id === "encourage_ch2_minto");
assert(mintoCheer && !mintoCheer.read);
const savedCheer = clone(state.inbox);
reset({ chapter: 2, contacts: ["minto"], inbox: savedCheer });
assert.equal(phone.deliverMorning({ tournamentDay: true }), 0, "保存を復元しても同じ応援を重ねない");
assert.deepEqual(clone(state.inbox), savedCheer);
reset();
console.log("[1897] PASS tournament-day cheers follow data senders, contacts, ch1 ageha and hiyori gate");

// #1668 2-8: 第5章の節目のLIMEは朝の配信に乗らない。返信つきで一度だけ履歴に残り、好感度は動かない。
{
  const chapterFive = allMessages.filter((m) => m.trigger_condition === "ch5_milestone");
  for (const day of [6, 14]) for (const tournamentDay of [false, true]) {
    reset({ chapter: 5, day, contacts: ["mashiro", "adam", "minto", "tsumugi", "rio"], met: { mashiro: true, adam: true } });
    const ids = phone.morningMessages({ tournamentDay }).map((m) => m.id);
    assert(!ids.some((id) => chapterFive.some((m) => m.id === id)), "Chapter 5 milestone LIME is not a morning message");
  }
  for (const milestone of ["prep", "after_match"]) {
    reset({ chapter: 5, phase: "aftermath", day: 70, contacts: ["mashiro", "adam"], met: { mashiro: true, adam: true } });
    const due = chapterFive.filter((m) => m.milestone === milestone);
    assert.equal(due.length, 2);
    const items = due.map(phone.deliverLimeMessage);
    const checkpoints = [];
    const onRead = () => checkpoints.push(items.map(item => [item.read, item.done]));
    const session = phone.openLime({ story: { items, title: "勝負のあと", time: "夜", sequential: true, onRead } });
    for (let index = 0; index < due.length; index += 1) { await click(`reply-${index % 2}`); await click("phone-next"); }
    await session;
    assert.deepEqual(checkpoints, [
      [[true, false], [false, false]], [[true, true], [false, false]],
      [[true, true], [true, false]], [[true, true], [true, true]],
    ]);
    assert.deepEqual(state.inbox.map((i) => i.id), due.map((m) => m.id));
    for (const [index, entry] of state.inbox.entries()) {
      const reply = due[index].replies[index % 2];
      assert(entry.read && entry.done && entry.replyState === "replied", entry.id);
      assert.deepEqual(clone(entry.log), [{ me: true, text: reply.text }, { me: false, text: reply.response }]);
    }
    assert(gains.every((gain) => gain.pts === 0), "No affinity from the finale's LIME");
    assert.deepEqual(statGains, []);
  }
  reset();
  console.log("[1668] PASS chapter 5 milestone LIME stays out of morning delivery and reads once with a reply");
}

// #2035: 第5章の章側の入口と実際のLIMEを通し、本文だけ読んだ通は中断時に取り下げる。
{
  reset({ chapter: 5, phase: "scheduled", day: 70, contacts: ["mashiro", "adam"], flags: {
    _ch5_match_scheduled: true,
    _ch5: { part: "scheduled", startDay: 65, stage: CH5_PROLOGUE.length, titleSeen: true, prologueRoute: "tsumugi",
      read: { ch5_free_mashiro_visit: true, ch5_free_eden_adam: true }, scheduleDecision: "decide",
      aftermath: 0, finale: 0, finaleScenes: null, won: null },
  } });
  const milestone = CH5_LIME_MILESTONES.prep;
  const [first, second] = chapterFiveLimeDue(state, milestone, allMessages, values["spots.js"].hasContact);
  const unrelated = phone.deliverLimeMessage({ id: "old-unread", sender: "adam", messages: ["別の未読"] });
  const stale = phone.deliverLimeMessage(first);
  const saves = [];
  const source = await fs.readFile(new URL("js/chapters/ch5.js", root), "utf8");
  const start = source.indexOf("const LIME_SCREEN =");
  const end = source.indexOf("\n/** 読了", start);
  assert(start >= 0 && end > start);
  const context = vm.createContext({ state, DB: db, AbortController, CH5_LIME_MILESTONES, chapterFiveLimeDue,
    current: owner => owner.active, showScreen: noop, hud: noop, save: () => saves.push(clone(state.inbox)) });
  const deliver = vm.runInContext(`${source.slice(start, end)}\ndeliverLime`, context, {
    importModuleDynamically: specifier => load(specifier.split("/").at(-1)),
  });

  const owner = { state, active: true, controller: null };
  const reading = deliver(owner, milestone);
  await click("reply-0");
  assert.equal((await click("phone-next")).text, "次のトーク ▶");
  await settle();
  assert(find(layers.modal, "reply-0"));
  assert(state.limeRead.includes(second.id), "The body was read, but no reply was sent");
  assert.deepEqual(saves, [], "Do not save on body read or reply");
  owner.active = false;
  owner.controller.abort();
  assert.equal(await reading, false);
  assert.deepEqual(state.inbox.map(item => item.id), [unrelated.id, first.id]);
  assert(state.inbox[1].done && state.inbox[1] !== stale);
  assert.deepEqual(saves, []);
  assert.equal(owner.controller, null);

  const revisit = deliver({ state, active: true, controller: null }, milestone);
  await click("reply-1");
  assert.equal((await click("phone-next")).text, "スマホを閉じる");
  assert.equal(await revisit, true);
  assert.deepEqual(state.inbox.map(item => item.id), [unrelated.id, first.id, second.id]);
  assert.deepEqual(state.inbox.map(item => item.done), [false, true, true]);
  assert.equal(state.limeRead.filter(id => id === second.id).length, 1);
  assert.equal(saves.length, 1);
  assert.equal(await deliver({ state, active: true, controller: null }, milestone), true);
  assert.equal(saves.length, 1);
  console.log("[2035] PASS chapter 5 abort/revisit keeps only completed messages and saves after closing");
}

// #2035: 誤爆の本番経路を実際のLIMEへ接続し、保存と締めの場面まで通す。
{
  reset({ chapter: 2, day: 20, slot: 1, lovers: ["minto", "rio"] });
  db.lover = JSON.parse(await fs.readFile(new URL("data/lover.json", root), "utf8"));
  const events = [];
  const source = await fs.readFile(new URL("js/daily/petit-shuraba.js", root), "utf8");
  const start = source.indexOf("async function misfire(");
  const end = source.indexOf("\n/** 恋人", start);
  assert(start >= 0 && end > start);
  const misfire = vm.runInNewContext(`${source.slice(start, end)}\nmisfire`, {
    state, DB: db,
    play: async id => { events.push(id); return { cancelled: false }; },
    markPetit: (owner, key) => { assert.equal(owner, state); events.push(key); },
    strainSuspect: (owner, ids) => { assert.equal(owner, state); assert.deepEqual(clone(ids), ["rio"]); },
    save: () => { assert(state.inbox[0].done); events.push("save"); },
  }, { importModuleDynamically: specifier => load(specifier.split("/").at(-1)) });
  const reading = misfire({ to: "rio", key: "lime_misfire" });
  await settle();
  const [firstBubble] = layers.modal.querySelectorAll(".lime-row");
  assert(firstBubble?.classList.contains("me"));
  assert.deepEqual(events, ["petit_lime_misfire_open"]);
  await click("reply-1");
  assert.deepEqual(events, ["petit_lime_misfire_open"]);
  await click("phone-next");
  assert.equal(await reading, true);
  assert.deepEqual(events, ["petit_lime_misfire_open", "lime_misfire", "save", "petit_lime_misfire_close"]);
  const [misdirected] = state.inbox;
  assert(misdirected.read && misdirected.done);
  assert.deepEqual(state.limeRead, ["_petit_lime_misfire"]);
  const reply = db.lover.misfire.to.rio.r[1];
  assert.deepEqual(clone(misdirected.log), [{ me: true, text: reply.text }, { me: false, text: reply.response }]);
  assert(gains.every(gain => gain.pts === 0));
  console.log("[2035] PASS misfire keeps its own message, reply, reward and save order");
}

console.log("[remake LIME] notification/reply/invitations/legacy + #782 contact/unread/once/gap/priority + #1081 C04 unread guard: PASS");

// #2035: compare the moved definition with the previous production algorithm.
const spotSource = await fs.readFile(new URL("js/daily/spots.js", root), "utf8");
hiyoriSpots = ["naru", "adam", "minto"].map(id => {
  const line = spotSource.split("\n").find(line => line.includes(`{ id: "${id}",`));
  assert(line, id);
  return { id, charId: /charId: "([^"]+)"/.exec(line)[1], label: /label: "([^"]+)"/.exec(line)[1], closedOn: Number(/closedOn: (\d+)/.exec(line)[1]) };
});
const { hasContact, spotById, isClosed } = values["spots.js"];
function legacyHiyoriInvite({ tournamentDay = false, fixedNight = () => false } = {}) {
  if (tournamentDay || fixedNight(state.day) || ![1, 2].includes(state.chapter) || !hasContact("hiyori")
    || !state.flags._hiyori_tonari_return_done || (state.lovers || []).includes("hiyori")) return null;
  const recent = (state.inbox || []).filter(i => i.msg?.accept_event === "__hiyori_shop__" && i.chapter === state.chapter);
  if (recent.some(i => state.day - i.day < 3) || (state.seed + state.day) % 4 !== 0) return null;
  const open = ["naru", "adam", "minto"].map(spotById).filter(s => s && state.met[s.charId] && !isClosed(s));
  if (!open.length) return null;
  const spot = open[Math.floor(state.day / 4) % open.length];
  return { id: `_hiyori_shop_c${state.chapter}_d${state.day}`, sender: "hiyori", type: "invitation",
    time_slot: "night", accept_event: "__hiyori_shop__", visit_spot: spot.id,
    messages: [`今夜 ${spot.label}で一緒に一服しない？ 私が煙になっちゃう前に……`], accept_text: "今夜 行きます",
    decline_response: { text: "うん また都合のいい日に" } };
}
const templateBefore = JSON.stringify(db.limeTemplates);
const plain = v => v == null ? v : clone(v);
let comparedInvites = 0;
for (const chapter of [0, 1, 2, 3]) for (let day = 1; day <= 28; day++) for (let seed = 0; seed < 8; seed++) {
  for (const met of [{}, { naru: true }, { adam: true, minto: true }, { naru: true, adam: true, minto: true }]) {
    reset({ chapter, day, seed, contacts: ["hiyori"], met, flags: { _hiyori_tonari_return_done: true } });
    const expected = legacyHiyoriInvite();
    assert.deepEqual(plain(phone.testHiyoriInvite()), plain(expected));
    if (expected) comparedInvites++;
  }
}
assert(comparedInvites > 0);
for (const override of [{ contacts: [] }, { flags: {} }, { lovers: ["hiyori"] },
  ...[1, 2, 3, 4].map(gap => ({ inbox: [{ chapter: 2, day: 8-gap, read: true, done: true, msg: { accept_event: "__hiyori_shop__" } }] })),
  { inbox: [{ chapter: 1, day: 8, msg: { accept_event: "__hiyori_shop__" } }] },
  { flags: { _hiyori_tonari_return_done: true, _temporary_closed_naru: "2:8" } }]) {
  for (const opts of [{}, { tournamentDay: true }, { fixedNight: () => true }]) {
    reset({ chapter: 2, day: 8, seed: 0, contacts: ["hiyori"], met: { naru: true, adam: true, minto: true }, flags: { _hiyori_tonari_return_done: true }, ...override });
    assert.deepEqual(plain(phone.testHiyoriInvite(opts)), legacyHiyoriInvite(opts));
  }
}
reset({ chapter: 2, day: 8, seed: 0, contacts: ["hiyori"], met: { naru: true }, flags: { _hiyori_tonari_return_done: true } });
const first = phone.testHiyoriInvite(), second = phone.testHiyoriInvite();
assert.notEqual(first, second); assert.notEqual(first.messages, second.messages); assert.notEqual(first.decline_response, second.decline_response);
first.messages[0] = "changed"; first.decline_response.text = "changed";
assert.deepEqual(plain(phone.testHiyoriInvite()), legacyHiyoriInvite());
assert.equal(JSON.stringify(db.limeTemplates), templateBefore);
console.log("PASS #2035: legacy invitation equivalence, boundaries and immutable template", comparedInvites);
// Saved dynamic messages remain self-contained: acceptance does not re-resolve a template.
const oldMessage = clone(legacyHiyoriInvite());
state.inbox = [item(JSON.parse(JSON.stringify(oldMessage)), { chapter: 2 })];
session = phone.openLime({ sender: "hiyori" }); await click("reply-0");
assert.equal(state.pendingInvite.event, "__hiyori_shop__");
assert.equal(state.pendingInvite.originId, "_hiyori_shop_c2_d8");
assert.equal(state.pendingInvite.visitSpot, "naru");
assert.equal(state.inbox[0].result, "accepted");
assert(state.flags._invited__hiyori_shop_c2_d8);
await closeThread(session);
assert.equal(phone.deliverMorning(), 0, "Saved dynamic ID must not be delivered twice");
assert.equal(JSON.stringify(db.limeTemplates), templateBefore);
console.log("PASS #2035: old saved dynamic ID, acceptance event, destination and history");

// #2035: frozen pre-move algorithm versus real-data template output.
const TOURNAMENT_DAY = 14;
function legacySumiBaitoInvite({ tournamentDay = false, fixedNight = null } = {}) {
  if (tournamentDay || ![1, 2].includes(state.chapter) || (state.chapter === 1 && state.day >= TOURNAMENT_DAY)) return null;
  const id = `_sumi_baito_inv_d${state.day}`;
  if (state.limeRead.includes(id)) return null;
  const fixed = state.chapter === 1 && (state.day === 3 || state.day === 8);
  const slacking = state.day >= 5 && state.day - (state.lastBaitoDay || 0) >= 4;
  if (!fixed && !slacking) return null;
  // #2088: 夜のtonariに外せない予定がある日は「シフトには入れない」と断るので、サボり気味の催促は出さない（翌日以降に再送）。
  // DAY3・DAY8 の固定の誘いは台本の一部なので残す
  if (!fixed && fixedNight?.(state.day)) return null;
  // 毎回同じ理由にならないよう日付で選ぶ（固定のDAY3とDAY8は別の理由になる）
  const reasons = [
    "今日は昼から客が重なりそうでな もう一人欲しい",
    "昼に仕入れの品が届くんだが 受け取りまで手が回らん",
    "仕込みがまだ残っててな 店の方を任せたい",
  ];
  return {
    id,
    sender: "sumi",
    type: "invitation",
    time_slot: "noon",
    accept_event: "__sumi_baito__",
    accept_text: "入ります！",
    accept_reply: { sender: "sumi", stamp: "st_sumi_ack" },
    hint: "乗るとそのまま昼から夜までの店番へ（行動を2回使う） いつもの給料に上乗せがつく",
    messages: [
      "急で悪い 今日 昼のシフト入れるか？",
      reasons[state.day % reasons.length],
      "……代わりと言っちゃなんだが 給料は弾むぞ",
    ],
    decline_response: { text: "……そうか なら こっちで回す" },
  };
}
const sumiTemplateBefore = JSON.stringify(db.limeTemplates);
let sumiCases = 0, sumiGenerated = 0;
for (const chapter of [0, 1, 2, 3]) for (let day = 1; day <= 30; day++) {
  for (const lastBaitoDay of [undefined, 0, day-3, day-4, day-5, day]) for (const read of [false, true]) {
    for (const opts of [{}, { tournamentDay: true }, { fixedNight: () => true }]) {
      reset({ chapter, day, lastBaitoDay, limeRead: read ? [`_sumi_baito_inv_d${day}`] : [] });
      const expected = legacySumiBaitoInvite(opts), before = JSON.stringify(state);
      const actual = phone.testSumiBaitoInvite(opts);
      assert.deepEqual(plain(actual), plain(expected));
      assert.equal(JSON.stringify(state), before);
      if (actual) { sumiGenerated++; assert(!Object.hasOwn(actual, "reasons")); }
      sumiCases++;
    }
  }
}
reset({ day: 3 });
const sumiOne = phone.testSumiBaitoInvite(), sumiTwo = phone.testSumiBaitoInvite();
for (const key of ["messages", "decline_response", "accept_reply"]) assert.notEqual(sumiOne[key], sumiTwo[key]);
sumiOne.messages[0] = "changed"; sumiOne.decline_response.text = "changed"; sumiOne.accept_reply.stamp = "changed";
assert.deepEqual(plain(phone.testSumiBaitoInvite()), plain(legacySumiBaitoInvite()));
assert.equal(JSON.stringify(db.limeTemplates), sumiTemplateBefore);
const savedSumi = JSON.parse(JSON.stringify(legacySumiBaitoInvite()));
state.inbox = [item(savedSumi, { chapter: 1 })];
session = phone.openLime({ sender: "sumi" }); await click("reply-0");
assert.equal(state.inbox[0].result, "accepted");
assert(state.flags._invited__sumi_baito_inv_d3);
await closeThread(session);
assert.equal(JSON.stringify(db.limeTemplates), sumiTemplateBefore);
console.log("PASS #2035 sumi: equivalence / boundaries / independent copies / saved acceptance", sumiCases, sumiGenerated);

// 急なシフトの誘いは受信箱に残る直近の日付から間隔を取る。旧保存も同じ履歴から判定する。
for (const chapter of [1, 2]) {
  for (const gap of [1, 2, 3]) {
    reset({ chapter, day: 10, lastBaitoDay: 3,
      inbox: [item(savedSumi, { chapter, day: 10 - gap, read: true, done: true, result: "declined" })] });
    assert.equal(!!phone.testSumiBaitoInvite(), gap === 3, `第${chapter}章: 前のシフトの誘いから${gap}日`);
  }
}
reset({ chapter: 1, day: 8, lastBaitoDay: 7,
  inbox: [item(savedSumi, { day: 7, read: true, done: true, result: "declined" })] });
assert.equal(phone.testSumiBaitoInvite()?.id, "_sumi_baito_inv_d8", "固定のシフトは急な誘いの間隔に関わらず届く");


// #2035: only the temporary-closure preface moved; use actual dateSchedule.
const prefaceDBBefore = JSON.stringify(db.limeTemplates);
let closureCases = 0, closureNull = 0, closureNoon = 0, closureNight = 0, closurePrepended = 0;
for (const sender of ["naru", "adam", "minto", "rio", "sumi"]) {
  for (const schedule of [undefined, "holiday_or_temporary", "holiday_or_after_close"]) {
    for (const day of [3, 5, 6, 8]) for (const fixed of [false, true]) for (const placeholder of ["none", "string", "object"]) for (const slot of ["noon", "night"]) {
      reset({ day, lovers: [sender], met: { [sender]: true }, contacts: [sender] });
      const message = { id: "saved_invitation", sender, type: "invitation", accept_event: "outing_"+sender,
        priority: 1, private_schedule: schedule, closed_on: 6, time_slot: slot,
        messages: [placeholder === "string" ? "{privateContext}、話そう" : "待ち合わせしよう",
          { sender, text: placeholder === "object" ? "{privateContext}、{privateWhen}、会おう" : "{privateWhen} 会おう" }, { sender, stamp: "existing_stamp" }],
        reminder_text: "{privateWhen}、忘れずに", accept_text: "{privateWhen} 行く" };
      const before = JSON.stringify(message), opts = { day, fixedNight: () => fixed };
      const expected = phone.legacyScheduledInvitation(message, opts);
      const actual = phone.testScheduledInvitation(message, opts);
      assert.deepEqual(plain(actual), plain(expected));
      assert.deepEqual(plain(phone.testScheduledInvitation(message, opts)), plain(expected));
      assert.equal(JSON.stringify(message), before);
      assert.equal(JSON.stringify(db.limeTemplates), prefaceDBBefore);
      if (actual === null) closureNull++;
      else {
        if (actual.time_slot === "noon") closureNoon++; else closureNight++;
        if (actual.messages.length > message.messages.length) {
          closurePrepended++;
          assert.deepEqual(plain(actual.messages.slice(1)), plain(expected.messages.slice(1)));
          assert.equal(actual.messages[0].sender, sender);
        }
        if (schedule) { assert.notEqual(actual.messages, message.messages); actual.messages[0] = "changed"; }
      }
      assert.equal(JSON.stringify(message), before);
      closureCases++;
    }
  }
}
assert(closureNull>0 && closureNoon>0 && closureNight>0 && closurePrepended>0);
console.log("PASS #2035 closure preface: frozen algorithm / schedules / mixed messages / placeholders / order / input and DB invariance", { closureCases, closureNull, closureNoon, closureNight, closurePrepended });

// #2035: 章の機能表へ移す前と同じ、地元外出と本筋シフトの境界。
let chapterGateCases = 0;
for (const chapter of [1, 2, 3, 4, 5, 6, "1", "2", undefined, null, 0, false, NaN]) {
  for (const returned of [false, true]) for (const tournamentDay of [false, true]) {
    reset({ chapter, contacts: ["hiyori"], flags: { _hiyori_tonari_return_done: returned } });
    const before = JSON.stringify(state);
    const message = invitation("lime_outing_hiyori_1", "hiyori");
    assert.equal(phone.testEligible(message, { tournamentDay }), chapter === 1 && returned && !tournamentDay,
      `home outing: chapter=${String(chapter)}, returned=${returned}, tournament=${tournamentDay}`);
    assert.equal(JSON.stringify(state), before, "外出候補の照会は状態を変えない");
    chapterGateCases++;
  }
  for (const day of [3, 5, 8, 13, 14, 20]) for (const worked of [0, day - 1, day - 5])
    for (const tournamentDay of [false, true]) for (const fixedNight of [false, true]) {
      reset({ chapter, day, lastBaitoDay: worked });
      const before = JSON.stringify(state);
      const fixed = chapter === 1 && (day === 3 || day === 8);
      const slacking = day >= 5 && day - (worked || 0) >= 4;
      const expected = !tournamentDay && [1, 2].includes(chapter) && !(chapter === 1 && day >= 14)
        && (fixed || slacking) && (fixed || !fixedNight);
      const actual = phone.testSumiBaitoInvite({ tournamentDay, fixedNight: () => fixedNight });
      assert.equal(!!actual, expected, `shift: chapter=${String(chapter)}, day=${day}, worked=${worked}, tournament=${tournamentDay}, fixedNight=${fixedNight}`);
      if (actual) {
        assert.equal(actual.id, `_sumi_baito_inv_d${day}`);
        assert.equal(actual.sender, db.limeTemplates.sumi_baito.sender);
      }
      assert.equal(JSON.stringify(state), before, "シフト候補の照会は状態を変えない");
      chapterGateCases++;
    }
}
console.log("PASS #2035 phone chapter features", { chapterGateCases });

// L01–L43 / ヌールの友情着地でも LIME を交換する。恋愛稿は友情ルートに届かない。
{
  const afterSunset = allMessages.find(m => m.id === "lime_noor_after_sunset");
  const firstFriend = allMessages.find(m => m.id === "L29");
  const romanceChat = allMessages.find(m => m.id === "L26");
  const firstVolk = allMessages.find(m => m.id === "L01");
  const volkHeart = allMessages.find(m => m.id === "L04");
  assert(firstFriend && romanceChat && firstVolk && volkHeart);
  assert.equal(afterSunset.route, "romance");
  assert.equal(firstFriend.route, "friend");
  assert.equal(romanceChat.route, "romance");
  for (let n = 1; n <= 43; n++) {
    const id = `L${String(n).padStart(2, "0")}`;
    if (id === "L21") continue; // スミさんの説明役の一通は #4823 で削除（最初のLIMEはつむぎから）
    assert(allMessages.some(m => m.id === id), id);
  }

  const setup = (id, overrides = {}) => {
    const message = allMessages.find(m => m.id === id);
    reset({ chapter: 4, day: 12, contacts: [message.sender], flags: {}, finales: {}, levels: {}, ...overrides });
    db.lime = [message];
    return message;
  };

  setup("lime_noor_after_sunset", { contacts: ["noor"], flags: { _lime_contact_noor: true } });
  assert.equal(phone.deliverMorning(), 1, "after_sunset: romance exchange still delivers");

  setup("lime_noor_after_sunset", { contacts: ["noor"], flags: { _lime_contact_noor: true, _friend_noor: true } });
  assert.equal(phone.deliverMorning(), 0, "after_sunset: friend landing does not deliver the romance thread");

  setup("lime_noor_after_sunset", { contacts: ["noor"], flags: { _lime_contact_noor: true }, finales: { noor: { route: "friend" } } });
  assert.equal(phone.deliverMorning(), 0, "after_sunset: finale friend route does not deliver the romance thread");

  setup("L26", { contacts: ["noor"], flags: { _lime_contact_noor: true } });
  assert.equal(phone.deliverMorning(), 1, "L26: romance chat after accepted confession");
  setup("L26", { contacts: ["noor"], flags: { _lime_contact_noor: true, _friend_noor: true } });
  assert.equal(phone.deliverMorning(), 0, "L26: hidden on the friend route");

  setup("L29", { contacts: ["noor"], flags: { _lime_contact_noor: true, _friend_noor: true } });
  assert.equal(phone.deliverMorning(), 1, "L29: friend chat after friend landing and exchange");
  assert.equal(state.inbox[0].id, "L29");
  setup("L29", { contacts: ["noor"], flags: { _lime_contact_noor: true } });
  assert.equal(phone.deliverMorning(), 0, "L29: not delivered on the romance path");
  setup("L29", { contacts: [], flags: { _friend_noor: true } });
  assert.equal(phone.deliverMorning(), 0, "L29: contact still required");
  setup("L29", { contacts: ["noor"], flags: { _lime_contact_noor: true, _friend_noor: true }, lovers: ["noor"] });
  assert.equal(phone.deliverMorning(), 0, "L29: not delivered to a lover");

  setup("L01", { contacts: ["volk"], flags: { _lime_contact_volk: true } });
  assert.equal(phone.deliverMorning(), 1, "L01: delivers after volk exchange");
  setup("L01", { contacts: [], flags: { _lime_contact_volk: true } });
  assert.equal(phone.deliverMorning(), 0, "L01: contact required");
  assert.equal(volkHeart.trigger_condition, "affinity_level");
  assert.equal(volkHeart.trigger_value, 3);
}
console.log("PASS L01-L43 noor friend lime hook");

// #4035 D3: 第2章の実際の入口を、本番受信箱・返信処理と組み合わせて通す。
// 章の描画と存命判定だけ代役。旧専用画面と同じ既読・返信・報酬が一度だけ確定する。
{
  const source = await fs.readFile(new URL("js/chapters/ch2-tournament.js", root), "utf8");
  const start = source.indexOf("async function message(");
  const end = source.indexOf("\nfunction checkpoint(", start);
  assert(start >= 0 && end > start);
  let active = true;
  const saves = [];
  const entryContext = vm.createContext({ state, hud: noop, live: () => active,
    save: () => saves.push(clone(state)),
    deliverLimeMessage: phone.deliverLimeMessage, openLime: phone.openLime,
  });
  const readMessage = vm.runInContext(`(${source.slice(start, end)})`, entryContext);
  const entry = suffix => reset({ chapter: 2, day: 28, slot: suffix === "morning" ? 0 : 1,
    phase: suffix === "morning" ? "tournament" : "aftermath", flags: { _ch2_day1: { startDay: 15 } } });
  const resultOf = () => state.inbox.map(({ id, originId, account, read, done, replyState, log }) =>
    ({ id, originId, account, read, done, replyState, log: clone(log) }));

  for (const suffix of ["morning", "tokyo"]) {
    const ids = suffix === "morning" ? ["encourage_ch2_tsumugi_welcome", "encourage_ch2_minto"]
      : ["ch2_congrats_tsumugi_welcome", "ch2_congrats_minto"];
    const peers = ids.map(id => allMessages.find(m => m.id === id));
    assert(peers.every(Boolean));
    const key = `ch2_tournament_sumi_${suffix}`;
    const lines = ["既存の章メッセージ"];
    const sumi = { id: key, sender: "sumi", type: "message", messages: lines, afterClose: [] };

    // 強制順送りで全通を読んだ場合と比較する。
    entry(suffix);
    const items = [...peers, sumi].map(phone.deliverLimeMessage);
    const previous = phone.openLime({ story: { items, sequential: true } });
    for (const m of [...peers, sumi]) {
      if (m.replies?.length) await click("reply-0");
      await click("phone-next");
    }
    await previous;
    const expected = resultOf(), expectedGains = clone(gains);

    entry(suffix); saves.length = 0;
    let collected = 0;
    const others = () => { collected++; return peers; };
    let reading = readMessage({}, suffix, lines, others);
    await settle();
    assert.equal(state.inbox.length, 3, "all messages are delivered before opening the inbox");
    assert.equal(saves[0].inbox.length, 3, "delivery is saved before UI interaction");
    // 他のトークを先に選んでも、スミさんだけ読んで章を進められない。
    await click("lime-back"); await click("lime-chat-sumi");
    await closeThread(reading);
    assert.equal(await reading, false, "unread cheers/congratulations keep the chapter checkpoint");
    assert(state.inbox.find(i => i.id === key).done);
    assert(!state.inbox.find(i => i.id === ids[1]).done);
    const firstGains = clone(gains);
    const saved = clone(state);
    reset(saved); // SAVE/LOAD後にも未読グループと返事待ちを保持する。
    reading = readMessage({}, suffix, lines, others);
    await settle();
    for (const id of ids) {
      const pending = state.inbox.find(i => i.id === id);
      if (pending.done) continue;
      await click("lime-back");
      await click(`lime-chat-${pending.account || pending.msg.sender}`);
      if (pending.msg.replies?.length) await click("reply-0");
    }
    await closeThread(reading);
    assert.equal(await reading, true);
    assert.equal(collected, 1, "reload never regenerates the already delivered group");
    assert.deepEqual(resultOf(), expected, "read/reply/account/history match the previous path");
    assert.deepEqual([...firstGains, ...gains], expectedGains, "same rewards, once only");
    const finished = clone(state);
    assert.equal(await readMessage({}, suffix, lines, others), true);
    assert.deepEqual(clone(state), finished, "completed entry does not reopen or redeliver");
  }

  // 既存保存（関連通ID欄なし）と、他の応援がない入口。
  for (const existing of [false, true]) {
    entry("morning");
    const key = "ch2_tournament_sumi_morning";
    if (existing) phone.deliverLimeMessage({ id: key, sender: "sumi", messages: ["既存の章メッセージ"] });
    const reading = readMessage({}, "morning", ["既存の章メッセージ"]);
    await closeThread(reading);
    assert.equal(await reading, true);
    assert.equal(state.inbox.length, 1); assert.deepEqual(gains, []);
  }
  entry("tokyo"); saves.length = 0;
  const reading = readMessage({}, "tokyo", ["既存の章メッセージ"]);
  await settle(); const beforeCloseSaves = saves.length;
  active = false;
  await closeThread(reading);
  assert.equal(await reading, false, "closed chapter session cannot advance");
  assert.equal(saves.length, beforeCloseSaves, "closed chapter session cannot save after the phone");
  console.log("[#4035 D3] PASS chapter 2 inbox: morning/night, pending replies, reload, rewards, legacy and session guard");
}

// 第1章はスミさんの固定通知が朝にはない。実際に選ばれた応援だけを束ねて保存する。
{
  const source = await fs.readFile(new URL("js/chapters/ch1.js", root), "utf8");
  const start = source.indexOf("async function readTournamentInbox(");
  const end = source.indexOf("function prepareTournamentAttempt(", start);
  assert(start >= 0 && end > start);
  const lover = JSON.parse(await fs.readFile(new URL("data/lover.json", root), "utf8"));
  const seed = () => {
    reset({ day: 14, phase: "tournament", tournament: {}, lovers: ["minto"], loveLevel: { minto: 1 } });
    db.lover = lover;
    phone.deliverLimeMessage({ id: "older", sender: "minto", messages: ["別の未読"] });
  };
  seed();
  const cheers = [allMessages.find(m => m.id === "encourage_tsumugi"), allMessages.find(m => m.id === "encourage_rio"),
    romance.loverMessages({ tournamentDay: true }).find(m => m.sender === "minto")];
  assert(cheers[2].replies.length);
  const outcome = () => clone({ inbox: state.inbox.map(({ requiredMessageIds, ...item }) => item),
    read: state.limeRead, flags: state.flags, money: state.money });
  const items = cheers.map(phone.deliverLimeMessage);
  const previous = phone.openLime({ story: { items, sequential: true } });
  for (const m of cheers) {
    if (m.replies?.length) await click("reply-0");
    await click("phone-next");
  }
  await previous;
  const expected = outcome(), expectedGains = clone(gains);

  seed();
  const saves = [];
  let selections = 0, entries = 0;
  const entry = vm.createContext({ state, TOURNAMENT_DAY: 14, showHud: noop, playBgm: noop, dayCard: noop, toast: noop,
    captureEntryResources: () => entries++, save: () => saves.push(clone(state)),
    morningMessages: ({ tournamentDay }) => { assert(tournamentDay); selections++; return cheers; },
    deliverLimeMessage: phone.deliverLimeMessage, openLime: phone.openLime });
  vm.runInContext(source.slice(start, end), entry);
  const reading = entry.enterTournamentDay();
  await settle();
  assert.deepEqual(saves[0].inbox[1].requiredMessageIds, cheers.map(m => m.id));
  assert(saves[0].inbox.every(i => !i.read), "all cheers are saved before the first opens");
  // 1通読んで一覧から閉じる。次の未読に戻り、制作前の資源はまだ確定しない。
  await click("phone-next"); await click("phone-close");
  assert.equal(entries, 0);
  assert.equal(state.inbox[2].done, true);
  assert.equal(state.inbox[3].read, false);
  // 私用の応援は、本文を読んだ後で返事を残したままLOADする。
  await click("phone-next"); await click("lime-chat-minto_private");
  assert(find(layers.modal, "reply-0"));
  const firstGains = clone(gains);
  const saved = saves.at(-1);
  assert(saved.inbox[2].done && saved.inbox[3].read && !saved.inbox[3].done);
  entry.state = {}; // 旧セッションの完了で新しいSAVEに触れない。
  await click("lime-back"); await click("phone-close"); await reading;
  assert.equal(saves.at(-1), saved); assert.equal(entries, 0);
  reset(saved); entry.state = state;
  const resume = entry.enterTournamentDay(state.inbox[1]);
  await settle();
  await click("reply-0");
  await closeThread(resume);
  assert.equal(entries, 1); assert.equal(selections, 1);
  assert.deepEqual(outcome(), expected, "unrelated unread, replies, flags and history match the direct phone");
  assert.deepEqual([...firstGains, ...gains], expectedGains);
  console.log("[#4035 D3] PASS chapter 1 morning inbox, early close, LOAD, rewards and entry checkpoint");
}
