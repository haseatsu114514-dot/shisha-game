import { recordPlayMastery, syncPlayMastery } from "../core/play-mastery.js";
import { spendableMoney } from "../core/travel-budget.js";
import { isTrpgRegular } from "./regulars.js";
import { interludeHistory, trpgExperience } from "./session.js";
import { buildTrpgPlayRecord } from "./play-record.js";
// Campaign rules only. All mutations are explicit; this module has no DOM/storage.
const clone = value => JSON.parse(JSON.stringify(value));
const excluded = new Set(["sumi", "naru", "salaryman"]);
export const emptyTrpgProgress = () => ({ stock: [], owned: [], cleared: {}, club: { founded: null, members: {} } });

export function foundTrpgClub(state, catalog) {
  if (!state || state.chapter < catalog.unlockChapter || state.phase !== "daily" || state.trpg?.club?.founded) return false;
  state.trpg ||= emptyTrpgProgress();
  state.trpg.club = { founded: { chapter: state.chapter, day: state.day }, members: {} };
  return true;
}

/** Recruitment requires a real conversation; work schedules only affect the later table. */
export function recruitmentStatus(state, person, catalog, { allowUnheard = false } = {}) {
  if (!state || state.chapter < catalog.unlockChapter) return { ok: false, reason: "第2章から勧誘できる" };
  if (state.phase !== "daily") return { ok: false, reason: "街で会った時に誘おう" };
  if (!state.trpg?.club?.founded) return { ok: false, reason: "バーで部活を作ろう" };
  if (!person || excluded.has(person.id) || person.interested !== true) return { ok: false, reason: "参加対象外" };
  if (state.trpg.club.members?.[person.id]) return { ok: false, reason: "入部済み" };
  if (!state.met?.[person.id]) return { ok: false, reason: "まだ知り合っていない" };
  if (!allowUnheard && !state.flags?.[`_trpg_topic_${person.id}`]
    && !(person.id === "kuraudo" && state.flags?._kuraudo_trpg_introduced)) return { ok: false, reason: "会って部活の話を聞こう" };
  return { ok: true, reason: "会った時に、部活へ誘える" };
}

export function joinTrpgClub(state, catalog, id) {
  const person = catalog.participants.find(p => p.id === id);
  if (!recruitmentStatus(state, person, catalog).ok) return false;
  state.trpg.club.members[id] = { chapter: state.chapter, day: state.day };
  return true;
}

export function participantStatus(state, person) {
  if (excluded.has(person.id)) return { ok: false, reason: "参加対象外" };
  if (!state.met?.[person.id]) return { ok: false, reason: "まだ知り合っていない" };
  if (!state.trpg?.club?.founded) return { ok: false, reason: "バーで部活を作ろう" };
  if (person.interested !== true || !state.trpg.club.members?.[person.id]) return { ok: false, reason: "会って部活へ勧誘しよう" };
  const override = (state.trpg?.shifts || []).find(s => s.id === person.id && s.chapter === state.chapter
    && s.day === state.day && s.slot === state.slot);
  const temporaryClosed = state.flags?.[`_temporary_closed_${person.id}`] === `${state.chapter}:${state.day}`;
  // 夜の卓は各店の営業が終わるまで待つ。通常シフトは昼だけを遮り、個別の予定は夜も優先する。
  const shift = override ? override.busy : state.slot === 0 && !temporaryClosed && (person.shifts || []).some(s =>
    s.slot === state.slot && s.days.includes(state.day % 7));
  if (shift) return { ok: false, reason: override?.reason || person.workLabel || "シフト中" };
  const invite = state.pendingInvite;
  if (invite?.sender === person.id && (invite.day ?? state.day) === state.day) return { ok: false, reason: "別の約束がある" };
  return { ok: true, reason: "今夜、参加できる" };
}

export function tableStatus(state, catalog, { nightBusy = false } = {}) {
  if (!state || state.chapter < (catalog.unlockChapter || 2)) return { ok: false, reason: "第2章から遊べる" };
  if (state.phase !== "daily") return { ok: false, reason: "街で過ごせる日に遊ぼう" };
  if (!state.trpg?.club?.founded) return { ok: false, reason: "まずは、この店で部活を作ろう" };
  if (state.slot !== 1) return { ok: false, reason: "卓を囲むのは夜の1枠" };
  if (nightBusy || state.pendingInvite && (state.pendingInvite.day ?? state.day) === state.day && state.pendingInvite.slot === 1) {
    return { ok: false, reason: nightBusy ? "今夜は本編のため、卓は別の夜に" : "今夜は先約あり。卓は別の夜に" };
  }
  // #1045 B03: 卓は開けるが、仲間か本が欠けていると遊べない。今の不足と次の目標を一行で示す。
  const hasCompanion = (catalog?.participants || []).some(p => participantStatus(state, p).ok)
    || (catalog?.scenarios || []).some(b => b.zeroMemberCast && (state.trpg.owned?.includes(b.id) || state.trpg.stock?.includes(b.id)));
  // 遊び終えた本も、もう一度遊べる（TMX14）。
  const hasBook = (catalog?.scenarios || []).some(b => state.trpg.owned?.includes(b.id) || state.trpg.stock?.includes(b.id));
  if (!hasCompanion && !hasBook) return { ok: true, reason: "今は招集できる仲間／遊べる本がない。知り合いとの交流を深めよう" };
  if (!hasCompanion) return { ok: true, reason: "今夜来られる部員がいない。知り合いとの交流を深めよう" };
  if (!hasBook) return { ok: true, reason: "今は遊べる本がない。部員が増えると入荷する" };
  return { ok: true, reason: "今夜の卓を囲もう" };
}

/** Stock persists after the first eligible visit; a work shift never removes a book. */
export function syncTrpgStock(state, catalog) {
  if (!state || state.chapter < catalog.unlockChapter || !state.trpg?.club?.founded) return false;
  state.trpg ||= emptyTrpgProgress();
  let changed = false;
  for (const book of catalog.scenarios) {
    const ready = book.stockRequires.every(id => {
      const p = catalog.participants.find(p => p.id === id);
      return p && !excluded.has(id) && p.interested === true && !!state.trpg.club.members?.[id];
    });
    if (ready && trpgBookProgress(state, book).ok && !state.trpg.stock.includes(book.id)) { state.trpg.stock.push(book.id); changed = true; }
  }
  return changed;
}

/** A book that replaced an older one: the old book's finished table still counts toward the final book (TSG38). */
export const EARLIER_EDITIONS = Object.freeze({ "thorn-princess": Object.freeze(["leaf-mail"]) });
/** The final book follows the six members' stories, even in saves that bought its earlier edition. */
export function trpgBookProgress(state, book) {
  const required = book.clearRequires || [];
  const cleared = id => typeof state?.trpg?.cleared?.[id]?.ending === "string";
  const done = required.filter(id => [id, ...(EARLIER_EDITIONS[id] || [])].some(cleared)).length;
  return { ok: done === required.length,
    reason: done === required.length ? "" : `部員の物語を遊ぼう（${done}／${required.length}冊）` };
}

export function buyTrpgBook(state, catalog, id) {
  const book = catalog.scenarios.find(b => b.id === id);
  if (!book || !trpgBookProgress(state, book).ok || state.chapter < catalog.unlockChapter || !state.trpg?.stock.includes(id)
    || state.trpg.owned.includes(id) || !Number.isInteger(book.price) || book.price < 0 || spendableMoney(state) < book.price) return false;
  state.money -= book.price;
  state.trpg.owned.push(id);
  return true;
}

/** Deterministic casting: mandatory seats first, then free compatible companions. */
export function castTrpgTable(state, catalog, scenario, options = {}) {
  const ready = tableStatus(state, catalog, options);
  if (!ready.ok) return ready;
  const book = catalog.scenarios.find(b => b.id === scenario.id);
  if (!book) return { ok: false, reason: "今は選べない物語" };
  const progress = trpgBookProgress(state, book);
  if (!progress.ok) return progress;
  // onShelf: 入荷済みでまだ買っていない本も、顔ぶれが成り立つかだけを見る（tablePlayableTonight）
  if (!options.onShelf && !state.trpg?.owned?.includes(scenario.id)) return { ok: false, reason: "シナリオ本を買うと遊べる" };
  const available = new Set(catalog.participants.filter(p => participantStatus(state, p).ok).map(p => p.id));
  if (book?.zeroMemberCast) for (const id of book.zeroMemberCast) available.add(id);
  for (const id of catalog.regulars || []) if (isTrpgRegular(id)) available.add(id);
  available.add("hajime");
  const used = new Set();
  const assignments = {};
  for (const seat of scenario.campaign.seats) {
    const id = seat.candidates.find(id => available.has(id) && !used.has(id)
      && !excluded.has(id));
    if (!id && seat.required) return { ok: false, reason: "今夜は必要な部員の都合がつかない" };
    assignments[seat.actor] = id || null;
    if (id) used.add(id);
  }
  return { ok: true, assignments, participants: [...used], gm: assignments[scenario.cast.find(c => c.part === "GM").id] };
}

/**
 * 今夜、棚の本（入荷済み・遊び終えた本を含む）のどれかで卓を囲めるか。本棚の画面の「今は遊べる本と仲間が
 * 揃っていません」と同じ見方で、来店のやり取りの出し分けに使う（daily/trpg.js）。状態は変えない。
 */
export function tablePlayableTonight(state, catalog, scenarios, options = {}) {
  const shelved = id => state?.trpg?.owned?.includes(id) || state?.trpg?.stock?.includes(id);
  return (scenarios || []).some(scenario => shelved(scenario.id)
    && castTrpgTable(state, catalog, scenario, { ...options, onShelf: true }).ok);
}

/** Authored alternatives are required for any replacement actor; never reuse another person's voice. */
export function materializeTrpgCast(scenario, assignments) {
  const table = clone(scenario);
  const gm = scenario.cast.find(c => c.part === "GM").id;
  if (!assignments[gm] || assignments.hajime !== "hajime") throw new Error("Missing required TRPG participant");
  if (Object.values(assignments).some(id => excluded.has(id))) throw new Error("Excluded TRPG participant");
  // PC sheets stay keyed by the authored seat: the character exists even when the GM plays an empty seat.
  table.sheets = Object.fromEntries(scenario.cast.filter(c => c.sheet).map(c => [c.id, c.sheet]));
  table.cast = table.cast.filter(c => assignments[c.id]).map(c => {
    const id = assignments[c.id];
    return { ...c, ...(c.alternatives?.[id] || {}), id, seat: c.id };
  });
  table.consult = Object.fromEntries(Object.entries(table.consult).filter(([id]) => assignments[id])
    .map(([id, value]) => [assignments[id], value]));
  for (const check of Object.values(table.checks)) {
    check.helper = assignments[check.helper] || null;
    // A declared approach follows its player; an empty seat's PC is voiced by the GM (npc).
    check.approaches = (check.approaches || []).map(approach => {
      const seat = approach.sheet || approach.actor;
      return { ...approach, sheet: seat, actor: assignments[approach.actor] || assignments[gm], npc: !assignments[approach.actor] };
    });
  }
  const present = new Set(Object.values(assignments).filter(Boolean));
  for (const block of table.dialogues) {
    // A companion's character-making talk is written in that player's own voice: keep it only when they are at the table.
    if (block.metadata?.making) { block.lines = block.lines.filter(line => present.has(line.speaker)); continue; }
    let previousSpeaker = null;
    block.lines = block.lines.flatMap(line => {
      const id = assignments[line.speaker];
      if (!id) return [];
      if (id !== line.speaker && !line.variants?.[id]) throw new Error("Missing authored TRPG voice: " + id);
      const updated = { ...line, ...(line.variants?.[id] || {}), speaker: id };
      delete updated.variants;
      // 代役の組み合わせで話題が変わるときは、実際に直前の台詞を言った人に合わせて返す。
      if (updated.replies) {
        updated.text = updated.replies[previousSpeaker]?.text ?? updated.text;
        delete updated.replies;
      }
      previousSpeaker = id;
      if (updated.castIntro) {
        updated.text = table.cast.length < scenario.cast.length ? updated.smallTableText : updated.text;
        delete updated.castIntro; delete updated.smallTableText;
      }
      return [updated];
    });
  }
  table.presentation.prepareIdle = "準備を選ぼう。仲間がいれば、スキルも頼める";
  table.presentation.endingIdle = "この晩の話は、ここまで。本棚で遊んだ記録を見返せます";
  table.presentation.exitText = "中断した物語は、また遊べます。今夜の行動は使いません。";
  return table;
}

/**
 * 部の実績とランク（TRF13）。本棚の記録から数えるので、保存は増やさない: 周回の引き継ぎも、記録と一緒に付いてくる。
 * 1冊につき 遊び終えた＋2・見た結末1つにつき＋1・星1つにつき＋1（1冊で最大 2＋4＋3＝9）。同じ結末を繰り返しても増えない。
 * ランクが上がると、はじめの役の能力に成長点（growth）が付く。
 */
export const CLUB_RANKS = Object.freeze([
  { at: 0, name: "かけだしの部", growth: 0 },
  { at: 6, name: "なじみの部", growth: 1 },
  { at: 16, name: "評判の部", growth: 1 },
  { at: 30, name: "名物の部", growth: 2 },
  { at: 50, name: "伝説の部", growth: 2 },
]);
const ENDINGS_PER_BOOK = 4;
export function bookMerits(memory) {
  if (!memory || typeof memory.ending !== "string") return { clear: 0, endings: 0, stars: 0 };
  const seen = Array.isArray(memory.endingsSeen) ? new Set(memory.endingsSeen).size : 1;
  const stars = Number.isInteger(memory.stars) ? Math.max(0, Math.min(3, memory.stars)) : 0;
  return { clear: 2, endings: Math.max(1, Math.min(ENDINGS_PER_BOOK, seen)), stars };
}
export function bookPoints(memory) {
  const { clear, endings, stars } = bookMerits(memory);
  return clear + endings + stars;
}
// 旧セーブで plays がなくても、結末まで遊んだ記録は1卓として数える。
function completedPlays(memory) {
  if (typeof memory?.ending !== "string") return 0;
  return Number.isSafeInteger(memory.plays) && memory.plays > 0 ? memory.plays : 1;
}
export function clubRecord(state, catalog) {
  const cleared = state?.trpg?.cleared || {};
  const books = new Set([...(catalog?.scenarios || []).map(book => book.id), ...(catalog?.retiredScenarios || [])]);
  const points = [...books].reduce((n, id) => n + bookPoints(cleared[id]), 0);
  const experience = trpgExperience([...books].reduce((n, id) => n + completedPlays(cleared[id]), 0));
  const index = CLUB_RANKS.reduce((best, rank, i) => points >= rank.at ? i : best, 0);
  const rank = CLUB_RANKS[index], next = CLUB_RANKS[index + 1] || null;
  return { points, experience, rank: index + 1, ranks: CLUB_RANKS.length, name: rank.name, growth: rank.growth, floor: rank.at,
    next: next ? { rank: index + 2, name: next.name, at: next.at, need: next.at - points, growth: next.growth } : null };
}
/** What one finished table added to the club: for the ending screen and the note on the shelf. */
export function clubGain(before, after) {
  return { gained: after.points - before.points, points: after.points, rank: after.rank, name: after.name, growth: after.growth,
    rankUp: after.rank > before.rank, growthUp: after.growth - before.growth, next: after.next };
}

export const TRPG_END_LABELS = Object.freeze({ true: "トゥルーエンド", normal: "ノーマルエンド", bad: "バッドエンド" });

/** Older saves lack this index; keep only first visits that correspond to an actual play. */
export function firstTrpgEndingPlays(memory) {
  const firsts = {};
  for (const tier of Object.keys(TRPG_END_LABELS)) {
    const play = memory?.firstEndingPlays?.[tier];
    if (Number.isSafeInteger(play) && play > 0 && play <= memory.plays) firsts[tier] = play;
  }
  return firsts;
}

/** The three stars come from the hypothesis, the proposal and two successful checks. */
export function trpgCampaignEnding(scenario, result) {
  const tier = ["bad", "normal", "normal", "true"][result.rating.stars];
  return { tier, label: TRPG_END_LABELS[tier], line: scenario.campaign.aftermath?.[tier] || scenario.endings[result.ending].line };
}

/** A play beats the kept memory when it earns more stars, or as many stars with a livelier table. */
function betterPlay(next, kept) {
  if (!kept) return true;
  const stars = r => Number.isInteger(r.stars) ? r.stars : -1, heat = r => Number.isInteger(r.heat) ? r.heat : -1;
  return stars(next) > stars(kept) || stars(next) === stars(kept) && heat(next) > heat(kept);
}

/** Commits once, after all ending dialogue is read; includes the action in the same save.
 *  Replaying a finished book (TMX14) also uses the night, keeps the better memory and adds to the endings seen. */
export function completeTrpgTable(state, catalog, scenario, ticket, result, options = {}) {
  if (result?.cancelled || result?.scenarioId !== scenario.id || !scenario.endings[result?.ending]
    || state.chapter !== ticket.chapter || state.day !== ticket.day || state.slot !== ticket.slot) return false;
  const current = castTrpgTable(state, catalog, scenario, options);
  if (!current.ok || JSON.stringify(current.assignments) !== JSON.stringify(ticket.assignments)) return false;
  syncPlayMastery(state);
  const kept = state.trpg.cleared[scenario.id] || null;
  const seen = [...new Set([...(Array.isArray(kept?.endingsSeen) ? kept.endingsSeen : kept ? [kept.ending] : []), result.ending])];
  const plays = completedPlays(kept) + 1;
  const memory = {
    chapter: state.chapter, day: state.day, gm: current.gm, participants: [...current.participants],
    ending: result.ending, endingTitle: scenario.endings[result.ending].title,
    variant: result.variant, plan: clone(result.plan), version: scenario.version,
    ...(Number.isInteger(result.rating?.stars) ? { stars: result.rating.stars } : {}),
    ...(Number.isInteger(result.heat?.value) ? { heat: result.heat.value, night: result.heat.night } : {}),
    // The player's own character, as built for this table: name, origin and stats (older saves may also carry a look).
    ...(result.pc && typeof result.pc.name === "string" ? { pc: clone(result.pc) } : {}),
  };
  const firsts = firstTrpgEndingPlays(kept);
  const interludes = interludeHistory(scenario, kept?.interludes, result.interlude);
  if (options.outcome) firsts[options.outcome.tier] ??= plays;
  state.trpg.cleared[scenario.id] = { ...(betterPlay(memory, kept) ? memory : kept), endingsSeen: seen, plays,
    ...(interludes.length ? { interludes } : {}),
    ...(Object.keys(firsts).length ? { firstEndingPlays: firsts } : {}),
    ...(kept?.records !== undefined ? { records: kept.records } : {}) };
  if (state.trpg.bookmark?.id === scenario.id) delete state.trpg.bookmark;
  state.slot++;
  recordPlayMastery(state, "trpg", result, `${state.cycle || 1}:${scenario.id}:${plays}`);
  // 本編の完了はここで確定。再生データは選ばれた時だけ作り、進行セーブを妨げない。
  if (options.recordTable && options.onReplayOffer) {
    const ended = { chapter: state.chapter, day: state.day, flags: state.flags };
    options.onReplayOffer(() => buildTrpgPlayRecord(options.recordTable, result, memory, ended, plays, options.characters, options.outcome));
  }
  return true;
}

/** しおり（TMX13）: one table in progress at a time. It stores what was pressed, not the screen; nothing is spent. */
export function keepTrpgBookmark(state, scenario, ticket, mark) {
  if (!state?.trpg || !scenario || !ticket || !Array.isArray(mark?.actions) || !mark.actions.length) return false;
  state.trpg.bookmark = { id: scenario.id, version: scenario.version, chapter: ticket.chapter, day: ticket.day,
    seed: ticket.seed, assignments: clone(ticket.assignments), pc: mark.pc ? clone(mark.pc) : null,
    actions: clone(mark.actions), phase: mark.phase, title: mark.title || "",
    // 成長点（TRF13）: 続きから遊ぶ時は、しおりを挟んだ時と同じ能力で始める（押した順番の再生が同じ結果になる）。
    // ダイスを買い替えても再開時の盛り上がりと判定を保つ。未購入の0も記録する。
    ...(Number.isInteger(ticket.warmStart) ? { warmStart: ticket.warmStart } : {}),
    ...(Number.isSafeInteger(ticket.experience) && ticket.experience > 0 ? { experience: ticket.experience } : {}),
    ...(Number.isInteger(ticket.growth) && ticket.growth > 0 ? { growth: ticket.growth } : {}) };
  return true;
}

/** The bookmark this table can continue from: same story and version, and tonight's seats match the bookmarked ones. */
export function trpgBookmarkFor(state, scenario, assignments) {
  const mark = state?.trpg?.bookmark;
  if (!mark || mark.id !== scenario.id || mark.version !== scenario.version) return { mark: null };
  if (JSON.stringify(mark.assignments) !== JSON.stringify(assignments)) return { mark, ok: false, reason: "今夜は顔ぶれが違うので、最初から" };
  return { mark, ok: true };
}
