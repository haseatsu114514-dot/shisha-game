// 朝のLIMEの塩梅（2026-11-12 LM08〜LM11）。本番の phone.js・lime-pacing.js・romance.js・bonds.js・casual-lime.js をそのまま読み、
// 人づきあいの多い進行で何日も朝を進めて、届きすぎず・偏らず・静かな朝が続かないことを確かめる。
// node remake/test/lime_pacing.mjs
import assert from "node:assert/strict";
import fs from "node:fs";

const stub = () => ({ style: {}, classList: { add() {}, remove() {} }, append() {}, setAttribute() {}, addEventListener() {}, remove() {}, replaceChildren() {} });
globalThis.document ||= { addEventListener() {}, querySelector() { return null; }, querySelectorAll() { return []; }, getElementById() { return null; }, createElement: stub,
  body: { append() {}, classList: { add() {}, remove() {} } }, documentElement: { style: { setProperty() {} }, classList: { add() {}, remove() {}, toggle() {} }, dataset: {} } };
globalThis.window ||= globalThis;
const storage = new Map();
globalThis.localStorage ||= { getItem: (k) => storage.get(k) ?? null, setItem: (k, v) => storage.set(k, String(v)), removeItem: (k) => storage.delete(k) };

const core = await import("../js/core/state.js");
const { DB } = await import("../js/core/data.js");
const stats = await import("../js/core/stats.js");
const growth = await import("../js/core/growth.js");
const json = (path) => JSON.parse(fs.readFileSync(new URL(path, import.meta.url), "utf8"));
const lime = json("../../data/lime_messages.json");
DB.lime = lime.messages; DB.limeTemplates = lime.templates;
DB.lover = json("../data/lover.json"); DB.friends = json("../data/friends.json"); DB.casualLime = json("../data/casual_lime.json");
for (const c of json("../../data/characters.json")) DB.characters[c.id] = c;
DB.manifest = { limeMedia: json("../data/lime_media.json") };
const phone = await import("../js/daily/phone.js");
const pacing = await import("../js/daily/lime-pacing.js");
const { LIME_PACING } = pacing;
const PTS = stats.AFFINITY_RANK_PTS;
const byId = (id) => DB.lime.find((m) => m.id === id);

// ---------------------------------------------------------------- 連絡の種類（LM08）
{
  const cls = (id) => pacing.storyPaceClass(byId(id));
  // 物語の誘い・噂・交換した翌朝の最初の一通は必ず届く
  for (const id of ["lime_naru_day3", "lime_outing_naru_1", "lime_minto_bond_finale", "rumor_cigarman_urban_legend", "rumor_minto_late_night", "lime_kumicho_first", "L01", "lime_tsumugi_first"]) assert.equal(cls(id), "must", id);
  // 章の◯日目の連絡・章が始まって◯日目からの連絡
  for (const id of ["lime_minto_day5", "lime_kumicho_day9", "lime_ch4_tsumugi_counter", "lime_ch5_ayatori_title", "L07"]) assert.equal(cls(id), "timed", id);
  // 場面を読んだ・外出した後の続き
  for (const id of ["lime_kumicho_tools", "lime_kuraudo_lie", "lime_after_outing_naru", "lime_samechan_after_seat", "lime_mashiro_glass_cloth"]) assert.equal(cls(id), "react", id);
  // 交換の印だけ・♥だけで届く雑談
  for (const id of ["L02", "L09", "L16", "L22", "L30", "lime_kumicho_holiday", "lime_adam_bond_a", "lime_wang_02", "lime_wang_05"]) assert.equal(cls(id), "ambient", id);
  for (const m of DB.lime) assert(["must", "timed", "react", "ambient"].includes(pacing.storyPaceClass(m)), m.id);
  assert.equal(pacing.storyPaceClass(DB.limeTemplates.sumi_baito), "work");
  assert.equal(pacing.storyPaceClass(DB.limeTemplates.mukai_baito), "work");
  console.log("[LM08] PASS story LIME classes: must / timed / react / ambient / work");
}

// ---------------------------------------------------------------- 朝を何日も進める道具
const needsReply = (m) => m.type === "invitation" || !!m.replies?.length;
/** 届いた1通の種類（phone.js の morningMessages が候補に付けるのと同じ分け方） */
const kindOf = (m) => pacing.isWorkInvite(m) ? "work"
  : m.lover ? (String(m.id).startsWith("_lover_morning_") ? "ambient" : "must")
  : m.friend || m.casual || m.accept_event === "__hiyori_shop__" ? "ambient"
  : m.origin_id ? "must" : pacing.storyPaceClass(m);
const ambientLike = (m) => kindOf(m) === "ambient";
const optional = (row) => row.filter((m) => !["must", "work"].includes(kindOf(m)));
const contact = (s, ...ids) => { for (const id of ids) { if (!s.contacts.includes(id)) s.contacts.push(id); s.flags[`_lime_contact_${id}`] = true; s.met[id] = true; } };
const level = (s, map) => { for (const [id, n] of Object.entries(map)) s.affinity[id] = PTS[n]; };
const friend = (s, day, ...ids) => { for (const id of ids) { s.finales[id] = { route: "friend", day, chapter: s.chapter }; s.affinity[id] = PTS[5]; s.owned.push(({ kuraudo: "suyaki_rei", ayatori: "suyaki_saku" })[id] || `suyaki_${id}`); } };
const lover = (s, since, ...ids) => { for (const id of ids) { s.lovers.push(id); s.loverSince[id] = since; s.loveLevel[id] = 2; s.limeRead.push(`_lover_private_account_${id}`); s.finales[id] = { route: "lover", day: since }; } };
const outingsDone = (s) => { for (const m of DB.lime) if (/^lime_outing_/.test(m.id)) s.flags[`_invited_${m.id}`] = true; };

/** 毎朝すべて読んで返事をする人として進める。戻り値=朝ごとの届いた連絡 */
function run({ chapter, startDay, days, setup, perDay = () => {}, opts = () => ({}), read = () => true }) {
  const s = core.newGame();
  Object.assign(s, { chapter, phase: "daily", day: startDay, slot: 0, money: 99999, weatherSeed: 0, seed: 1 });
  s.flags._lime_tut = 1;
  setup(s);
  const rows = [];
  for (let i = 0; i < days; i++) {
    s.day = startDay + i; s.slot = 0;
    perDay(s, i + 1);
    const before = s.inbox.length;
    phone.deliverMorning({ fixedNight: () => false, ...opts(s, i + 1) });
    const got = s.inbox.slice(before);
    for (const item of got) {
      if (!read(s, item)) continue;
      item.read = true; item.done = true; item.replyState = needsReply(item.msg) ? "replied" : "none";
      if (!s.limeRead.includes(item.msg.id)) s.limeRead.push(item.msg.id);
      if (item.msg.type === "invitation") { item.result = "declined"; s.flags[`_invited_${item.originId}`] = true; }
    }
    rows.push(got.map((item) => item.msg));
  }
  return { rows, state: s };
}
const counted = (row) => row.filter((m) => !pacing.isWorkInvite(m));
const longestRun = (rows, pred) => { let best = 0, cur = 0; for (const r of rows) { cur = pred(r) ? cur + 1 : 0; best = Math.max(best, cur); } return best; };

/** どの進行でも守る決まり */
function checkRules(name, rows) {
  rows.forEach((row, i) => {
    const day = `${name} ${i + 1}日目`;
    assert(row.length <= LIME_PACING.hardCap, `${day}: 朝に${LIME_PACING.hardCap}通まで（${row.map((m) => m.id)}）`);
    assert.equal(new Set(row.map((m) => m.sender)).size, row.length, `${day}: 同じ相手からは1朝1話題`);
    // softCap 通を超えるのは、必ず届く連絡が重なった朝だけ
    if (counted(row).length > LIME_PACING.softCap) assert.equal(optional(row).length, 0, `${day}: 3通目は必ず届く連絡だけ（${row.map((m) => m.id)}）`);
    // にぎやかな朝の次は、必ず届く連絡のほかは afterBusyCap 通まで（章の◯日目の連絡は、枠が空いていれば別に届く）
    if (i > 0 && counted(rows[i - 1]).length >= LIME_PACING.softCap) {
      const waited = optional(row).filter((m) => m.trigger_condition !== "lime_exchanged");
      assert(waited.length <= LIME_PACING.afterBusyCap, `${day}: にぎやかな朝の翌朝は控えめ（${row.map((m) => m.id)}）`);
    }
    // 返事の要る雑談は、返事の要る連絡の後から重ねない
    const replyChats = row.filter((m) => ambientLike(m) && m.replies?.length);
    assert(replyChats.length <= 1, `${day}: 返事の要る雑談は朝に1通まで`);
  });
  // ふだんの雑談は、同じ人から続けて届かない（恋人で2日、ほかは3日以上あける）
  const last = new Map();
  rows.forEach((row, i) => { for (const m of row.filter(ambientLike)) {
    if (last.has(m.sender)) assert(i - last.get(m.sender) >= LIME_PACING.gapDays.lover, `${name}: ${m.sender} の雑談が${i - last.get(m.sender)}日で続いた（${m.id}）`);
    last.set(m.sender, i);
  } });
}

// ---------------------------------------------------------------- 雑談が2朝続いたら間を置く。仕事や期限のある連絡は同じ扱いにしない。
{
  const chats = ["L09", "lime_ch3_ageha_pouch_pin"];
  const tokyoMornings = (yesterday) => run({ chapter: 3, startDay: 53, days: 2,
    setup: (s) => {
      Object.assign(s.flags, { _ch3_intro: { startDay: 43, stage: 3, titleSeen: true, routeVersion: 3 }, _elapsed_calendar: true, _ch2_region: "tokyo" });
      contact(s, "steve", "ageha");
      s.limeRead.push(...DB.lime.filter((m) => !chats.includes(m.id)).map((m) => m.id));
      s.inbox.push({ day: 51, read: true, msg: byId("lime_adam_bond_a") }, { day: 52, read: true, msg: yesterday });
    }, opts: () => ({ invitations: false }) }).rows;
  const ids = (row) => row.map((m) => m.id).sort();
  const [quiet, next] = tokyoMornings(byId("L23"));
  assert.deepEqual(quiet, [], "雑談が2朝続いた後は、いつもの雑談と期限のない近況を待たせる");
  assert.deepEqual(ids(next), chats, "後に回した連絡は翌朝届く");
  assert.deepEqual(ids(tokyoMornings(DB.limeTemplates.sumi_baito)[0]), chats, "仕事だけの朝は雑談が続いたことにしない");

  const due = ["lime_kumicho_day9", "lime_kuraudo_bond_a"];
  const { rows } = run({ chapter: 2, startDay: 23, days: 1,
    setup: (s) => {
      Object.assign(s.flags, { _ch2_day1: { startDay: 15 }, _elapsed_calendar: true, _ch2_region: "home", _ch2_read_ch2_kuraudo_third: true });
      contact(s, "kumicho", "kuraudo");
      s.limeRead.push(...DB.lime.filter((m) => !due.includes(m.id)).map((m) => m.id));
      s.inbox.push({ day: 21, read: true, msg: byId("lime_adam_bond_a") }, { day: 22, read: true, msg: byId("L23") });
    } });
  assert.deepEqual(ids(counted(rows[0])), due, "章の日付がある連絡と、場面を読んだ後の続きは届く");
  assert(rows[0].some(pacing.isWorkInvite), "仕事の誘いは雑談を待たせる朝にも届く");
  console.log("[LM08] PASS consecutive small talk leaves breathing room, with dated messages, scene follow-ups and work preserved");
}

// ---------------------------------------------------------------- 第2章: 第1章の6人と仲が良く（友人2・恋人1）、新しい4人にも通う
{
  const { rows } = run({ chapter: 2, startDay: 15, days: 13,
    setup: (s) => {
      Object.assign(s.flags, { _ch2_day1: { startDay: 15 }, _elapsed_calendar: true, _ch2_region: "home" });
      contact(s, "sumi", "minto", "naru", "tsumugi", "rio", "adam");
      level(s, { sumi: 4, minto: 4, rio: 3 });
      friend(s, 12, "naru", "adam"); lover(s, 11, "tsumugi"); outingsDone(s);
      s.limeRead.push(...DB.lime.filter((m) => !m.chapter && m.trigger_condition === "lime_exchanged").map((m) => m.id));
      s.lastBaitoDay = 15;
    },
    perDay: (s, d) => {
      if (d >= 2) contact(s, "ageha"); if (d >= 3) contact(s, "kumicho"); if (d >= 4) contact(s, "kuraudo"); if (d >= 5) contact(s, "samechan");
      level(s, { ageha: Math.min(4, Math.floor(d / 3)), kumicho: Math.min(4, Math.floor((d - 1) / 3)), kuraudo: Math.min(4, Math.floor((d - 2) / 3)), samechan: Math.min(3, Math.floor((d - 3) / 3)) });
      if (d >= 4) s.flags._ch2_read_ch2_kumicho_third = true;
      if (d >= 6) s.flags._ch2_read_ch2_kuraudo_third = true;
      if (d >= 8) Object.assign(s.flags, { _ch2_read_ch2_kumicho_fifth: true, _ch2_read_ch2_kuraudo_fourth: true });
      if (d >= 10) Object.assign(s.flags, { _ch2_read_ch2_kumicho_sixth: true, _ch2_read_ch2_kuraudo_fifth: true });
      s.lastBaitoDay = s.day - (d % 3);
    } });
  checkRules("第2章", rows);
  const all = rows.flat(), ids = all.map((m) => m.id);
  const busyReplies = rows.filter(row => counted(row).filter(needsReply).length >= 2).length;
  assert(busyReplies <= 5, `第2章: 返事のある連絡が重なる朝（${busyReplies}朝）`);
  // 旧: 13日で37通・3通の朝が12日続いた。新: 1日2通を超えない
  assert(counted(all).length <= 13 * LIME_PACING.softCap, `第2章: 13日で${counted(all).length}通`);
  assert.equal(longestRun(rows, (r) => counted(r).length >= 3), 0, "第2章: 3通の朝は無い");
  assert(longestRun(rows, (r) => !r.length) <= 1, "第2章: 何も届かない朝は続かない");
  // 店で話を読んだ後の続きは、にぎやかな時期でも届く（日付の雑談より先）
  for (const id of ["lime_kumicho_tools", "lime_kumicho_young", "lime_kumicho_cup", "lime_kuraudo_bond_a", "lime_kuraudo_smile", "lime_kuraudo_mix"]) assert(ids.includes(id), `第2章: ${id} が届く`);
  // 噂（物語の伏線）と、交換した翌朝の最初の一通は必ず届く
  for (const id of ["rumor_kemuri_experiments", "rumor_kumicho_cigarman", "lime_kumicho_first", "lime_kuraudo_first"]) assert(ids.includes(id), `第2章: ${id} が届く`);
  // 恋人の朝のひとこと・デートの誘いも、物語の連絡に埋もれない
  assert(all.some((m) => m.lover && m.sender === "tsumugi"), "第2章: 恋人からも届く");
  console.log(`[LM08] PASS chapter 2, many contacts: ${counted(all).length} LIME in 13 days, never 3 in a morning, story follow-ups and rumors all arrive`);
}

// ---------------------------------------------------------------- 第3章の東京: 地元の10人＋東京の3人と交換していく
{
  const setup = (s) => {
    Object.assign(s.flags, { _ch3_intro: { startDay: 43, stage: 3, titleSeen: true, routeVersion: 3 }, _elapsed_calendar: true, _ch2_region: "tokyo" });
    contact(s, "sumi", "minto", "naru", "tsumugi", "rio", "adam", "ageha", "kumicho", "kuraudo", "samechan");
    level(s, { sumi: 3, minto: 4, rio: 3, ageha: 4, samechan: 3 });
    friend(s, 12, "naru", "adam"); friend(s, 26, "kumicho", "kuraudo"); lover(s, 11, "tsumugi"); outingsDone(s);
    s.limeRead.push("L22", "L39"); // スミさんの♥1の一言は読み終え、♥2〜3の分（L23ほか）が残っている
  };
  const perDay = (s, d) => {
    if (d >= 3) contact(s, "ayatori"); if (d >= 4) contact(s, "steve"); if (d >= 6) contact(s, "volk");
    level(s, { ayatori: Math.min(4, Math.floor(d / 3)), steve: Math.min(4, Math.floor((d - 1) / 3)), volk: Math.min(3, Math.floor((d - 3) / 3)) });
  };
  const { rows, state } = run({ chapter: 3, startDay: 43, days: 13, setup, perDay, opts: () => ({ invitations: false }) });
  checkRules("第3章の東京", rows);
  const all = rows.flat();
  const perSender = {};
  for (const m of all) perSender[m.sender] = (perSender[m.sender] || 0) + 1;
  // 旧: ヴォルクから8日続けて届いた。新: 同じ人に偏らず、いろんな人から届く
  for (const id of ["volk", "steve", "ayatori"]) assert(perSender[id] >= 2 && perSender[id] <= 4, `第3章: ${id} から${perSender[id]}通`);
  assert(Object.keys(perSender).length >= 8, `第3章: ${Object.keys(perSender).length}人から届く（${JSON.stringify(perSender)}）`);
  assert(longestRun(rows, (r) => !r.length) <= 1, "第3章: 何も届かない朝は続かない");
  assert(all.filter(needsReply).length <= 13 * 1.5, `第3章: 返事の要る連絡は1日1.5通まで（${all.filter(needsReply).length}通）`);
  // 交換した翌朝の最初の一通（届いたか、の確認）は必ず届く
  for (const id of ["L01", "L08", "L15"]) assert(all.some((m) => m.id === id), `第3章: ${id} が届く`);
  // 届かなかった雑談は消えず、後の朝に回る（いつでも読める話題）
  assert(DB.lime.some((m) => m.sender === "volk" && !m.chapter && !state.limeRead.includes(m.id)), "第3章: ヴォルクの雑談は後の章へ残る");
  // LM10: スミさんの♥で開く一言は店で顔を合わせている前提なので、東京では届かない。地元へ帰ると届く
  const sumiNotes = (list) => list.filter((m) => m.sender === "sumi" && byId(m.id)?.trigger_condition === "affinity_level");
  assert.equal(sumiNotes(all).length, 0, "第3章: スミさんの店の一言は東京では届かない");
  Object.assign(state, { chapter: 4, day: 56 });
  Object.assign(state.flags, { _ch2_region: "home", _ch4_prep: { startDay: 56, days: 3, step: 0, departed: false }, _ch4: { startDay: 59, day: 1, stage: 0, part: "prologue", read: {} } });
  const home = [];
  for (let day = 56; day <= 58; day++) {
    state.day = day;
    const before = state.inbox.length;
    phone.deliverMorning({ fixedNight: () => false });
    for (const item of state.inbox.slice(before)) { item.read = true; item.done = true; state.limeRead.push(item.msg.id); home.push(item.msg); }
  }
  assert(sumiNotes(home).length >= 1, `地元へ帰るとスミさんの一言が届く（${home.map((m) => m.id)}）`);
  console.log(`[LM08][LM10] PASS Tokyo with 13 contacts: ${all.length} LIME from ${Object.keys(perSender).length} people in 13 days, nobody more than 4, sumi's shop notes wait for home`);
}

// ---------------------------------------------------------------- 人づきあいの少ない進行でも、静かな朝は続かない（LM08 決まり6）
{
  const { rows } = run({ chapter: 2, startDay: 15, days: 13,
    setup: (s) => {
      Object.assign(s.flags, { _ch2_day1: { startDay: 15 }, _elapsed_calendar: true, _ch2_region: "home" });
      contact(s, "sumi", "naru"); level(s, { sumi: 3, naru: 1 }); outingsDone(s);
      s.limeRead.push(...DB.lime.filter((m) => m.trigger_condition === "lime_exchanged" || m.type === "rumor").map((m) => m.id));
      s.lastBaitoDay = 15;
    }, perDay: (s, d) => { s.lastBaitoDay = s.day - (d % 3); } });
  checkRulesQuiet(rows);
  console.log("[LM08] PASS few contacts: something arrives at least every other morning while a topic is left, never two in a row from the same person");
}
function checkRulesQuiet(rows) {
  const notes = rows.flat().filter((m) => m.sender === "sumi");
  assert(notes.length >= 5, `スミさんの一言が届く（${notes.length}通）`);
  // 話題が残っている間は、何も届かない朝が2日続かない。同じ人から連日は届かない
  const lastWithTopic = rows.findLastIndex((r) => r.length);
  assert(longestRun(rows.slice(0, lastWithTopic + 1), (r) => !r.length) <= 1, `静かな朝は続かない（${rows.map((r) => r.length)}）`);
  assert.equal(longestRun(rows, (r) => r.some((m) => m.sender === "sumi")), 1, `スミさんから連日は届かない（${rows.map((r) => r.length)}）`);
}

// ---------------------------------------------------------------- 読まずにためている間は、ふだんの雑談が積み上がらない（LM08 決まり4）
{
  const setup = (s) => {
    Object.assign(s.flags, { _ch3_intro: { startDay: 43, stage: 3, titleSeen: true, routeVersion: 3 }, _elapsed_calendar: true, _ch2_region: "tokyo" });
    contact(s, "ayatori", "steve", "volk", "minto", "rio", "adam", "ageha"); level(s, { ayatori: 3, steve: 3, volk: 3, minto: 3, rio: 3, adam: 3, ageha: 3 }); outingsDone(s);
    s.limeRead.push(...DB.lime.filter((m) => m.type === "rumor").map((m) => m.id));
  };
  const { rows, state } = run({ chapter: 3, startDay: 43, days: 10, setup, opts: () => ({ invitations: false }), read: () => false });
  const unread = state.inbox.filter((item) => !item.read);
  assert(unread.filter((item) => ambientLike(item.msg)).length <= LIME_PACING.backlog, `読まない間、雑談は${LIME_PACING.backlog}通までしかたまらない（${unread.map((i) => i.msg.id)}）`);
  assert(rows.slice(-3).every((r) => !r.some(ambientLike)), "未読がたまった後の朝は雑談が届かない");
  // たまった分を読むと、また届く
  for (const item of unread) { item.read = true; item.done = true; state.limeRead.push(item.msg.id); }
  state.day += 1;
  assert(phone.morningMessages({ fixedNight: () => false, invitations: false }).length >= 1, "読むと、また届く");
  console.log("[LM08] PASS unread backlog: small talk stops piling up at 3 unread and resumes once read");
}

// ---------------------------------------------------------------- 恋人の朝のひとことは、朝の枠が埋まった日に消えず次の朝へ回る（LM09）
{
  const { rows } = run({ chapter: 2, startDay: 15, days: 13,
    setup: (s) => {
      Object.assign(s.flags, { _ch2_day1: { startDay: 15 }, _elapsed_calendar: true, _ch2_region: "tokyo" }); // デートの誘いが出ない街で、朝のひとことだけを見る
      contact(s, "tsumugi", "kumicho", "kuraudo", "ageha"); lover(s, 11, "tsumugi"); outingsDone(s);
      level(s, { kumicho: 3, kuraudo: 3, ageha: 3 });
    } });
  const notes = rows.map((r, i) => r.some((m) => String(m.id).startsWith("_lover_morning_tsumugi")) ? i : -1).filter((i) => i >= 0);
  assert(notes.length >= 3, `恋人の朝のひとことが13日で${notes.length}通`);
  for (let i = 1; i < notes.length; i++) assert(notes[i] - notes[i - 1] >= 3, `朝のひとことは3日あける（${notes}）`);
  console.log(`[LM09] PASS lover morning notes survive busy mornings: ${notes.length} notes in 13 days, at least 3 days apart`);
}

// ---------------------------------------------------------------- 絆の深い相手からの誘いは、経験値が減らず多く入る（LM11）
{
  const s = core.newGame();
  Object.assign(s, { chapter: 1, phase: "daily", day: 5 });
  s.lovers.push("tsumugi"); s.finales.naru = { route: "friend", day: 3 };
  assert.equal(pacing.bondInvitation("date_tsumugi", "tsumugi"), true, "恋人のデート");
  assert.equal(pacing.bondInvitation("friend_naru", "naru"), true, "締めくくりを読んだ友人のお誘い");
  assert.equal(pacing.bondInvitation("outing_adam_1", "adam"), false, "締めくくり前の相手");
  s.finales.sumi = { route: "friend", day: 3 };
  assert.equal(pacing.bondInvitation("__sumi_baito__", "sumi"), false, "仕事の連絡は別");
  if (growth.growthEnabled()) {
    const base = growth.EXP.action;
    // 同じ相手の店に5回通うと、6回目の行動は「なじみ」で減る
    for (let i = 0; i < 5; i++) growth.awardActionExp({ key: "naru", person: "naru" });
    const before = s.growth.xp;
    const usual = growth.awardActionExp({ key: "naru", person: "naru" });
    assert.equal(usual, Math.round(base * growth.freshness(6)), "通い詰めた相手の行動は減る");
    const count = s.growth.fresh.counts.naru;
    const bond = growth.awardActionExp({ key: "naru", person: "naru", bond: true });
    assert.equal(bond, Math.round(base * growth.BOND_INVITE_MULT), "絆の深い相手からの誘いは減らず、多く入る");
    assert(bond > base && bond > usual * 3, `ふだんの行動より多い（${bond} / ${usual}）`);
    assert.equal(s.growth.fresh.counts.naru, count, "誘いは、店へ通う回数に数えない");
    assert.equal(s.growth.xp, before + usual + bond);
    // 第5章の決戦前は、日常の行動が各枠ひとつめから底上げされる（SBD130）。絆の誘いは底上げの後に1.5倍
    Object.assign(s, { chapter: 5, phase: "daily", day: 120, slot: 0 });
    s.flags._ch5 = { startDay: 100, stage: 2, part: "free" };
    const mult = growth.CHAPTER_MULT[5];
    const date = growth.awardActionExp({ key: "tsumugi", person: "tsumugi", bond: true }, { ...s, chapterFive: true });
    s.slot = 1;
    const shop = growth.awardActionExp({ key: "naru", person: "naru" }, { ...s, chapterFive: true });
    assert.equal(shop, Math.round(base * growth.CH5_PRACTICE_MULT * mult), "第5章の決戦前の日常は底上げされる");
    assert.equal(date - Math.round(growth.EXP.firstPerson * mult), Math.round(base * growth.CH5_PRACTICE_MULT * growth.BOND_INVITE_MULT * mult), "絆の誘いは底上げの後に1.5倍");
  }
  const calendar = fs.readFileSync(new URL("../js/daily/calendar.js", import.meta.url), "utf8");
  assert.match(calendar, /bond: bondInvitation\(inv\.event, inv\.sender\)/, "誘いの精算が絆の印を渡す");
  console.log("[LM11] PASS invitations from lovers and finale friends: no freshness decay, x1.5 EXP, not counted as a shop visit");
}


// 第5章の「こちらから誘う」。本番の連絡先・地域・日程・履歴を使い、確定前の照会と読了を区別する。
{
  const { inviteView, inviteAtShop } = await import("../js/chapters/ch5-invite.js");
  const { relationshipStatus } = await import("../js/daily/relationship-status.js");
  const fresh = (region = "home") => {
    const s = core.newGame();
    Object.assign(s, { chapter: 5, phase: "daily", day: 71, slot: 0, money: 3400 });
    Object.assign(s.flags, { _elapsed_calendar: true, _ch2_region: region, _ch5: { startDay: 66, stage: 2, part: "free" } });
    return s;
  };
  // 友人LIMEの名簿にいない二人にも専用の案内はある。一服への誘いは出さない。
  const remote = fresh();
  contact(remote, "sheikh", "noor"); friend(remote, 50, "sheikh", "noor");
  assert.equal(relationshipStatus("sheikh").label, "友達・手紙で交流");
  assert.match(relationshipStatus("sheikh").hint, /手紙/);
  assert.equal(relationshipStatus("noor").label, "友達");
  assert.match(relationshipStatus("noor").hint, /カフェ・オアシス/);
  assert.deepEqual(inviteView().contacts(), []);
  const friends = Object.entries(DB.friends.friends).filter(([, f]) => f.invite && f.hangouts?.length);
  assert.equal(friends.length, 16);
  for (const [id, f] of friends) {
    const s = fresh(f.region === "widehanga" ? "home" : f.region);
    contact(s, id); friend(s, 50, id);
    const before = JSON.stringify(s);
    const view = inviteView();
    assert.deepEqual(view.contacts(), [id]);
    assert.match(view.summary(id), /1行動/);
    assert.ok(relationshipStatus(id).hint);
    assert.equal(JSON.stringify(s), before, `${id} 一覧・人間関係の表示だけでは書き込まない`);
    view.onAction(id, "invite"); view.onAction(id, "invite");
    assert.equal(s.inbox.length, 1);
    assert.equal(s.inbox[0].msg.messages.at(-1).text, f.invite.confirm);
    assert.equal(s.pendingInvite.event, `friend_${id}`);
    assert.equal(s.pendingInvite.originId, s.inbox[0].originId);
    assert.equal(s.money, 3400); assert.ok(!s.friendHangouts?.[id]);
    assert.match(relationshipStatus(id).hint, s.pendingInvite.afterClose ? /今夜の閉店後に自動で会いに行く/ : /会う約束/);
    assert.deepEqual(inviteView().contacts(), []);
  }
  for (const id of ["rio", "minto", "tsumugi", "ageha", "hiyori", "samechan"]) {
    const s = fresh(); contact(s, id); lover(s, 44, id);
    const view = inviteView();
    assert.deepEqual(view.contacts(), [id]);
    if (id !== "samechan") assert.match(view.summary(id), /初デート.*無料/);
    view.onAction(id, "invite");
    assert.equal(s.pendingInvite.event, id === "samechan" ? "date_samechan" : `date_first_${id}`);
    assert.ok(s.inbox[0].msg.messages.at(-1).text);
    assert.ok(!s.loverEventsSeen.includes(`lover_${id}_lv1`));
  }
  const legacy = fresh();
  legacy.flags._lime_contact_adam = true; friend(legacy, 30, "adam");
  const before = JSON.stringify(legacy);
  assert.equal(typeof inviteAtShop({ charId: "adam" }), "function");
  assert.equal(inviteAtShop({ id: "tonari" }), null);
  assert.deepEqual(inviteView().contacts(), ["adam"]);
  assert.equal(JSON.stringify(legacy), before, "連絡先の印だけある保存では地図と一覧の表示で書き換えない");
  const s = fresh();
  contact(s, "kuraudo", "adam", "mashiro", "noor", "tsumugi");
  friend(s, 44, "kuraudo", "adam"); lover(s, 44, "mashiro", "noor", "tsumugi");
  assert.deepEqual(inviteView().contacts(), ["tsumugi", "kuraudo", "adam"]);
  assert.equal(inviteAtShop({ id: "tonari" }), null, "恋人は友達用の一服に混ぜない");
  assert.match(relationshipStatus("tsumugi").hint, /絆Lv2.*初デート/);
  s.trpg.shifts = [{ id: "tsumugi", chapter: 5, day: 71, slot: 1, busy: true }];
  assert.deepEqual(inviteView().contacts(), ["kuraudo", "adam"]);
  s.trpg.shifts = [];
  s.flags._story_shuraba_unresolved = true;
  assert.deepEqual(inviteView().contacts(), ["kuraudo", "adam"]);
  delete s.flags._story_shuraba_unresolved;
  s.slot = 1;
  assert(!inviteView().contacts().includes("kuraudo"), "過ぎた昼には約束しない");
  s.slot = 0; s.money--;
  const view = inviteView();
  assert.match(view.summary("kuraudo"), /3,400円.*往復.*不足/);
  assert.deepEqual(view.actions("kuraudo"), []);
  view.onAction("kuraudo", "invite"); assert.ok(!s.pendingInvite);
  s.money++; s.inbox.push({ day: s.day, msg: { sender: "adam", type: "invitation" } });
  assert.deepEqual(inviteView().contacts(), []);
  s.inbox[0].done = true; s.inbox[0].read = true;
  assert(!inviteView().contacts().includes("adam"), "断った相手を同じ日に誘い直さない");
  view.onAction("kuraudo", "invite");
  assert.equal(s.pendingInvite.slot, 0);
  assert.ok(core.save({ force: true }));
  const loaded = core.load();
  assert.deepEqual(loaded.pendingInvite, s.pendingInvite);
  assert.deepEqual(inviteView().contacts(), []);
  phone.completeInvitation(loaded.pendingInvite);
  loaded.pendingInvite = null;
  assert.equal(loaded.inbox.at(-1).completed, true);
  assert.deepEqual(inviteView().contacts(), [], "約束の後は同日にもう一人を誘わない");
  const other = fresh("tokyo");
  contact(other, "kuraudo", "steve"); friend(other, 46, "kuraudo", "steve");
  assert.deepEqual(inviteView().contacts(), ["steve"]);
  other.flags._ch2_region = "home";
  view.onAction("kuraudo", "invite");
  assert.equal(other.inbox.length, 0, "LOAD前の操作を別の保存へ書かない");
  console.log("[LIME] PASS ch5 outgoing invites: 16 friends / 6 dates, time, fare, place, pending, completion, LOAD");
}

// 初回配信の印も受信箱も無い交際済みの保存。出会った頃の挨拶や仕事用の勧誘で私用のデートを塞がない。
for (const id of ["tsumugi", "minto"]) {
  const s = core.newGame();
  Object.assign(s, { chapter: 1, phase: "daily", slot: 0, day: 4, money: 30000 });
  contact(s, id);
  lover(s, 3, id);
  s.loverEventsSeen = [`lover_${id}_lv1`];
  if (id === "minto") Object.assign(s.flags, { _minto_identity_revealed: true, _minto_name_known: true });
  phone.deliverMorning();
  phone.deliverMorning();
  assert.deepEqual(s.inbox.filter(i => i.msg.sender === id).map(i => i.msg.accept_event), [`date_${id}`]);
}
// #5266: ヌールの夕日の約束があっても、修羅場が未解決の間は人物欄で告白を予告しない（保留中と出す）。
{
  const { relationshipStatus } = await import("../js/daily/relationship-status.js");
  const s = core.newGame();
  Object.assign(s, { chapter: 5, phase: "daily", day: 71, slot: 0, money: 99999 });
  Object.assign(s.flags, { _elapsed_calendar: true, _ch2_region: "dubai", _ch5: { startDay: 66, stage: 2, part: "free" } });
  contact(s, "noor");
  s.finales.noor = { route: "romance", day: 40, chapter: 4 };
  s.romanceChoices = { bond_q1_noor: { char: "noor", value: 1 }, bond_q2_noor: { char: "noor", value: 1 } };
  s.affinity.noor = PTS[5];
  const open = relationshipStatus("noor");
  assert.equal(open.label, "告白を選べる", "約束が有効なら従来どおり告白を案内する");
  assert.match(open.hint, /ツアー代なし/);
  s.flags._story_shuraba_unresolved = true;
  const held = relationshipStatus("noor");
  assert.equal(held.label, "夕日の約束は保留中");
  assert.equal(held.hint, "今は砂丘で競走だけできる。まず、あの日のことを話し直そう");
  delete s.flags._story_shuraba_unresolved;
  assert.equal(relationshipStatus("noor").label, "告白を選べる", "話し直した後は約束の案内に戻る");
  console.log("[LM12] PASS noor sunset promise held while shuraba unresolved (#5266)");
}
// #5594: ひより再会の誘い（hiyori_sumi_tonari_report）は昼枠（time_slot: noon）で返事の期限は昼の行動前。
// 人物欄が「夜のtonariで再会」と案内すると期限に間に合わないため、昼の返事を案内する。
{
  const { relationshipStatus } = await import("../js/daily/relationship-status.js");
  const s = core.newGame();
  Object.assign(s, { chapter: 1, phase: "daily", day: 9, slot: 0 });
  s.met.hiyori = true; s.affinity.hiyori = PTS[3];
  s.flags._hiyori_cracks_done = true;
  const gated = relationshipStatus("hiyori");
  assert.equal(gated.label, "スミさんとの再会待ち");
  assert.match(gated.hint, /昼の行動前にLIMEで返事/);
  assert.ok(!gated.hint.includes("夜のtonariで再会"), "再会の誘いは昼枠なので夜と案内しない");
  console.log("[LM13] PASS hiyori reunion invite is guided as a noon LIME reply (#5594)");
}
// #5592: 人物メニューの案内文を実際の進行に合わせる（ましろの帰路・同日の再訪、クラウドの店名表記）。
{
  const { relationshipStatus } = await import("../js/daily/relationship-status.js");
  // 第5章・ドバイのましろ: 帰路は飛行機なので、移動手段を断定せず mukai で過ごせることだけを案内する。
  const dubai = core.newGame();
  Object.assign(dubai, { chapter: 5, phase: "daily", day: 71, slot: 0 });
  dubai.flags._ch2_region = "dubai";
  lover(dubai, 44, "mashiro");
  const dubaiHint = relationshipStatus("mashiro").hint;
  assert.match(dubaiHint, /東京のmukaiで「ましろちゃんと過ごす」を選べる/);
  assert.ok(!dubaiHint.includes("配送便"), "ドバイ滞在中に配送便で東京へとは案内しない");
  // 第3章・東京で同日に過ごした後は、節目が残っていない時だけ「今日は一緒に過ごした」と案内する。
  const tokyo = core.newGame();
  Object.assign(tokyo, { chapter: 3, phase: "daily", day: 40, slot: 1 });
  tokyo.flags._ch2_region = "tokyo";
  lover(tokyo, 30, "mashiro");
  tokyo.flags._mashiro_time = { count: 1, day: 40 };
  tokyo.loverEventsSeen = ["lover_mashiro_lv1", "lover_mashiro_lv2", "lover_mashiro_lv2_b"];
  assert.match(relationshipStatus("mashiro").hint, /今日は一緒に過ごした。また別の日にmukaiで/);
  // #5622: Lv2の後編（lover_mashiro_lv2_b）だけ未読なら、当日まだ mukai で読めるため「また別の日」と案内しない。
  tokyo.loverEventsSeen = ["lover_mashiro_lv1", "lover_mashiro_lv2"];
  assert.match(relationshipStatus("mashiro").hint, /mukaiの「ましろちゃんと過ごす」で、二人の時間を/);
  assert.ok(!relationshipStatus("mashiro").hint.includes("また別の日"), "後編が未読の日は別の日と断定しない");
  // 節目が残っている日は、同日に過ごした後でも mukai の枠が開くため通常の案内を保つ。
  tokyo.loverEventsSeen = ["lover_mashiro_lv1"];
  assert.match(relationshipStatus("mashiro").hint, /mukaiの「ましろちゃんと過ごす」で、二人の時間を/);
  // クラウドの店名は句点ごと括ってから助詞をつなぐ。
  const home = core.newGame();
  Object.assign(home, { chapter: 5, phase: "daily", day: 71, slot: 0 });
  home.met.kuraudo = true; home.affinity.kuraudo = PTS[5];
  home.flags._friend_kuraudo = true;
  const kuraudoHint = relationshipStatus("kuraudo").hint;
  assert.ok(kuraudoHint.includes("「貴方ノ為ノ此ノ煙。」"), `店名は括って示す: ${kuraudoHint}`);
  assert.ok(!kuraudoHint.includes("貴方ノ為ノ此ノ煙。で"), `句点の直後に助詞をつながない: ${kuraudoHint}`);
  console.log("[LM14] PASS relationship hints match travel, same-day mashiro time and kuraudo shop name (#5592)");
}
console.log("[lime pacing] PASS");
