// アワード（PS風のトロフィー・#4619）の判定と記録。一覧は awards-data.js、知らせの画面は award-notice.js。
//
// - 記録はセーブ枠と別（localStorage の suien_remake_awards_v1）。古い枠のLOAD・上書き・次の周回でも消えない。
//   形: { version: 1, earned: { <id>: { at: "ISO日時" | null } } }。at が null は「過去の記録」（日時の分からない補完）。
// - 判定は2通り。① セーブのたびに、保存する state から確かめられる条件（章クリア・恋人・店番の回数・ミニゲームの段など）を
//   scanAwards で読む（state.js の writeSave）。② その場の成績でしか分からない条件（SSS・手札のままで・大会の1位の発表）は、
//   確定した所から grantAward を呼ぶ。どちらも初めての時だけ記録し、"award-earned" を送る（画面は award-notice.js）。
// - 初めて記録を作る時（この機能が入った後の最初の保存）は、全セーブ枠とコレクションの記録から、すでに満たした条件を
//   知らせずに補完する（日時は「過去の記録」）。
// - 試遊・確認用のページ（*-preview.html など）では記録しない。本編（index.html）だけが獲得できる。
import { BATTLE_ROSTER } from "./battle-roster.js";
import { emit } from "./bus.js";
import { parseCastSave } from "./legacy-cast-save.js";
import { AWARDS, AWARD_BY_ID, AWARD_CHARACTERS, AUTO_AWARDS, FLOOR_GUEST_AWARDS } from "./awards-data.js";
import { readGalleryProgress } from "./gallery-progress.js";
import { MINTO_CHEKIS } from "./minto-cheki-data.js";
import { tierRecord } from "./play-tiers.js";
import { CINEMA_FILM_LIST } from "./cinema-discovery.js";
import { BOARD_NODE_IDS } from "./growth-board-data.js";
import { reelBigCount, SLOT_BIG_NEEDED, SLOT_LINES_NEEDED } from "./reel-progress.js";

export { SLOT_LINES_NEEDED } from "./reel-progress.js";

export const AWARDS_KEY = "suien_remake_awards_v1";
export const AWARDS_VERSION = 1;

/** 攻略対象（data/story_routes.json の heroine_ids と同じ。test/awards.mjs が照合する）。 */
export const AWARD_HEROINES = Object.freeze(["tsumugi", "minto", "rio", "ageha", "mashiro", "samechan", "hiyori", "noor"]);
/** ♥3 に要る好感度（core/stats.js の AFFINITY_RANK_PTS[3]。state.js との循環を避けて写す。test/awards.mjs が照合する）。 */
export const HEART3_POINTS = 33;
/** ♥5（MAX）に要る好感度（AFFINITY_RANK_PTS[5]。同上）。 */
export const HEART5_POINTS = 66;
/** 店番の記録（daily/floor-venues.js の progressFlag）。 */
export const FLOOR_FLAGS = Object.freeze(["_tonari_floor", "_mukai_floor", "_dubai_floor"]);
/** パッキースロットの天井（daily/reel.js の CEILING.mainRun。test/awards.mjs が照合する）。 */
export const SLOT_CEILING = 15;
/** TRPG の最後の本（data/trpg_catalog.json の finale: true。test/awards.mjs が照合する）。 */
export const TRPG_FINALE = "mist-kingdom";
/** 「休日が足りない」の4つの遊び（core/play-tiers.js の TIER_GAMES）。 */
export const HOLIDAY_GAMES = Object.freeze(["axe", "dj", "camel", "desert"]);
const SOLO_CHEKIS = new Set(MINTO_CHEKIS.filter(c => c.kind === "solo").map(c => c.id));

const object = v => !!v && typeof v === "object" && !Array.isArray(v);
/** 聞いたパッキーの設定の一言の種類の数（reel.js が残す note.heard。前からのセーブは示唆の記録 hints・lastHint からも数える） */
const slotLinesHeard = s => {
  const note = object(s?.reel?.note) ? s.reel.note : {};
  const texts = [...(Array.isArray(note.heard) ? note.heard : []), ...(Array.isArray(note.hints) ? note.hints.map(h => h?.text) : []), note.lastHint];
  return new Set(texts.filter(text => typeof text === "string" && text)).size;
};
const flagsOf = s => (object(s?.flags) ? s.flags : {});
const on = v => v === true || v === 1;
const chapterCleared = (s, n) => on(flagsOf(s)[`_ch${n}_cleared`]) || [1, 2].includes(n) && s?.chapter === n && s?.phase === "cleared";
const floorNights = (s, key) => Number(flagsOf(s)[key]?.nights) || 0;
const tierAny = (s, game) => tierRecord(s, game).cleared.length > 0;
const isLover = (s, id) => Array.isArray(s?.lovers) && s.lovers.includes(id);
const loverCount = s => AWARD_HEROINES.filter(id => isLover(s, id)).length;
// 第5章のフィナーレを読み終えた保存（章をクリアした時）。次の周回（第1章から）では立たない
const endingReached = s => Number(s?.chapter) === 5 && chapterCleared(s, 5);
// 一度でも恋人になったか（別れても loverSince・loveLevel は残る。core/lover-strain.js の endLoverRelation）
const everLover = s => loverCount(s) > 0 || Object.keys(object(s?.loverSince) ? s.loverSince : {}).length > 0
  || Object.keys(object(s?.loveLevel) ? s.loveLevel : {}).length > 0;
// 恋人は♥5扱い（core/stats.js の affinityLevel）
const heartAtLeast = (s, id, points) => isLover(s, id) || (Number(s?.affinity?.[id]) || 0) >= points;
const heartLevel3 = (s, id) => heartAtLeast(s, id, HEART3_POINTS);
const purikuraModes = (s, progress) => new Set([
  ...(Array.isArray(progress?.purikura) ? progress.purikura : []),
  ...(Array.isArray(flagsOf(s)._ageha_purikura_history) ? flagsOf(s)._ageha_purikura_history : []),
].map(p => p?.mode));

/**
 * 保存された state だけで確かめられる条件。progress はセーブ枠の外のコレクションの記録（gallery-progress.js）。
 * SSS・手札のままで・第4章の1位は、ここでは「その後に必ず通る所」（章クリアなど）からだけ補う。
 */
export const AWARD_CHECKS = Object.freeze({
  // 第1章は優勝しないと先へ進めない。発表（victory.revealed）より前の保存では知らせない。
  rival_first: s => BATTLE_ROSTER.some(id => flagsOf(s)._battle_wins?.[id] === true),
  rival_all: s => BATTLE_ROSTER.every(id => flagsOf(s)._battle_wins?.[id] === true),
  first_crown: s => chapterCleared(s, 1) || s?.chapter === 1 && (s?.tournament?.victory?.revealed === true || s?.phase === "aftermath"),
  ch1_clear: s => chapterCleared(s, 1),
  ch2_clear: s => chapterCleared(s, 2),
  ch3_clear: s => chapterCleared(s, 3),
  // 第4章は勝つまで大会をやり直す。発表の瞬間は ch4.js から授与し、ここでは勝ちの台本（ch4_final）の既読・章クリアから補う
  ch4_win: s => chapterCleared(s, 4) || flagsOf(s)._ch4?.read?.ch4_final === true,
  ch4_clear: s => chapterCleared(s, 4),
  // 勝ちの台本（ch5_second_cup_result）を読み終えた時点。負け・同数では立たない（chapters/ch5-progress.js）。
  ch5_win: s => flagsOf(s)._ch5?.won === true || flagsOf(s)._ch5?.read?.ch5_second_cup_result === true,
  ch5_clear: s => chapterCleared(s, 5),
  first_lover: s => Array.isArray(s?.lovers) && s.lovers.length > 0,
  first_shift: s => FLOOR_FLAGS.some(key => floorNights(s, key) > 0),
  shisha_spend_100k: s => Number.isSafeInteger(s?.shishaShopSpend) && s.shishaShopSpend > 100_000,
  shisha_spend_200k: s => Number.isSafeInteger(s?.shishaShopSpend) && s.shishaShopSpend > 200_000,
  ...Object.fromEntries(FLOOR_GUEST_AWARDS.map(({ id, count }) => [id, (_, progress) => Object.keys(progress?.floorGuests ?? {}).length >= count])),
  // 十投の腕前（上級の S）は daily/axe-bar.js の結果から授与する（段の記録には S が残らない）。
  // 砂上の一番乗りは chapters/ch4-camel-race.js から授与し、ここでは上級大会の最高記録が1位の保存から補う
  camel_win: s => [flagsOf(s)._camel_cups?.expert, flagsOf(s)._ch4_camel?.cups?.expert].some(cup => Number(cup?.best?.rank) === 1),
  minto_cheki: s => Array.isArray(s?.keepsakes) && s.keepsakes.some(id => SOLO_CHEKIS.has(id)),
  two_timer: s => on(flagsOf(s)._petit_seen_date_call),
  // 同時に何人と恋人か（攻略対象の8人のうち、いま恋人の人数）
  lovers_2: s => loverCount(s) >= 2,
  lovers_3: s => loverCount(s) >= 3,
  lovers_8: s => loverCount(s) >= AWARD_HEROINES.length,
  // 遊びとの連動
  // DJ の上級（SET 3）の自己ベストが S（minigames/dj.js の s.dj.sets。S はいちばん上のランク）
  dj_ace: s => object(s?.dj?.sets) && s.dj.sets[3]?.best?.rank === "S",
  // サンドボードの裏の相手（なる）に勝った回数（chapters/ch4-desert-progress.js の desert.naruWins）
  desert_rival: s => (Number(s?.desert?.naruWins) || 0) > 0,
  // TRPG の最後の本（data/trpg_catalog.json の finale）を本編の卓で遊びきった（試遊の記録 ending: "trial" は数えない）
  trpg_finale: s => object(s?.trpg?.cleared?.[TRPG_FINALE]) && s.trpg.cleared[TRPG_FINALE].ending !== "trial",
  // てつこのなかよし（flags._tetsuko_time.affection。満タンは100・core/growth.js の TETSUKO_AFFECTION_FULL）
  tetsuko_heart: s => (Number(flagsOf(s)._tetsuko_time?.affection) || 0) >= 100,
  // パッキースロット（daily/reel.js の reel と、スロットノート reel.note）
  slot_first: s => (Number(s?.reel?.bonusCount) || 0) > 0,
  slot_ceiling: s => (Number(s?.reel?.note?.maxGap) || 0) >= SLOT_CEILING,
  slot_big10: s => reelBigCount(s?.reel?.note) >= SLOT_BIG_NEEDED,
  slot_six: s => slotLinesHeard(s) >= SLOT_LINES_NEEDED,
  // パッキースロットのフリーズ（reel.freezeCount）
  slot_freeze: s => (Number(s?.reel?.freezeCount) || 0) > 0,
  // シーシャくじの箱を引ききった（限定台くじは除く）。寝る前の精算でラストワン賞を受け取った記録（growth.rewards の kuji:）で読む。
  // 限定台くじは精算が記録しない（core/growth.js の claimPlayRewards・#2455）ので、限定台の区別はここで持たない
  kuji_lastone: s => Object.keys(object(s?.growth?.rewards) ? s.growth.rewards : {}).some(key => key.startsWith("kuji:")),
  // 路地裏シネマの12本すべて（core/cinema-discovery.js の seenFlag）
  cinema_all: s => CINEMA_FILM_LIST.every(film => flagsOf(s)[film.seenFlag] === true),
  // 心得の盤の、火種で灯すマスがすべて灯った（core/growth-board-data.js の BOARD_NODE_IDS。core/growth.js の盤が埋まったかと同じ）
  board_all: s => Array.isArray(s?.growth?.nodes) && Object.values(BOARD_NODE_IDS).every(ids => ids.every(id => s.growth.nodes.includes(id))),
  // 恋人の人数で迎えるエンディング
  solo_clear: s => endingReached(s) && !everLover(s),
  womanizer_clear: s => endingReached(s) && loverCount(s) >= 3,
  harem_clear: s => endingReached(s) && loverCount(s) >= AWARD_HEROINES.length,
  wide_circle: s => AWARD_HEROINES.filter(id => heartLevel3(s, id)).length >= 3,
  three_shops: s => FLOOR_FLAGS.every(key => floorNights(s, key) > 0),
  purikura_book: (s, progress) => ["solo", "pair", "guest"].every(mode => purikuraModes(s, progress).has(mode)),
  recipe_return: s => Object.entries(flagsOf(s)).some(([key, value]) => key.startsWith("_recipe_return_") && !!value),
  holiday_short: s => HOLIDAY_GAMES.every(game => tierAny(s, game)),
  one_flavor: s => Object.values(object(s?.flavorMastery) ? s.flavorMastery : {}).some(xp => Number(xp) >= 60),
  // 人ごと: ♥5（恋人は♥5扱い）
  ...Object.fromEntries(AWARD_CHARACTERS.map(({ id }) => [`bond_${id}`, s => heartAtLeast(s, id, HEART5_POINTS)])),
});

/** コレクションの記録（セーブ枠の外）だけで確かめられる条件。消えたセーブ枠の章クリア・写真を補う。 */
function progressAwards(progress) {
  const ids = [];
  const cleared = new Set(progress?.clearedChapters || []);
  if (cleared.has(1)) ids.push("first_crown", "ch1_clear");
  if (cleared.has(2)) ids.push("ch2_clear");
  if (cleared.has(3)) ids.push("ch3_clear");
  if (cleared.has(4)) ids.push("ch4_win", "ch4_clear");
  if (cleared.has(5)) ids.push("ch5_clear");
  if (Object.values(progress?.routeRecords || {}).some(r => r?.becameLover)) ids.push("first_lover");
  // 恋人になった記録（消えたセーブ枠の分も）。恋人は♥5扱いなので、その人の絆
  for (const { id, lover } of AWARD_CHARACTERS) {
    if (lover && progress?.routeRecords?.[id]?.becameLover) ids.push(`bond_${id}`);
  }
  if ((progress?.keepsakes || []).some(id => SOLO_CHEKIS.has(id))) ids.push("minto_cheki");
  if (AWARD_CHECKS.purikura_book(null, progress)) ids.push("purikura_book");
  for (const { id } of FLOOR_GUEST_AWARDS) if (AWARD_CHECKS[id](null, progress)) ids.push(id);
  return ids;
}

/** 保存された state（とコレクションの記録）が満たしているアワード。判定だけで、記録はしない。 */
export function awardsMetBy(value, progress = null) {
  if (!object(value)) return progress ? progressAwards(progress) : [];
  const ids = Object.entries(AWARD_CHECKS).filter(([, check]) => {
    try { return check(value, progress); } catch { return false; }
  }).map(([id]) => id);
  return progress ? [...new Set([...ids, ...progressAwards(progress)])] : ids;
}

// ---------------------------------------------------------------- 記録

const validAt = at => at === null || typeof at === "string" && Number.isFinite(Date.parse(at));

/**
 * 保存済みの記録をそろえる（知らないID・壊れた日時は落とす）。
 * claimed は報酬を受け取ったアワード（ID → 受け取った日時）。受け取りは全セーブで1回だけ（core/award-rewards.js）。
 */
export function normalizeAwards(value) {
  const earned = {}, claimed = {};
  if (object(value?.earned)) {
    for (const [id, rec] of Object.entries(value.earned)) {
      if (!Object.hasOwn(AWARD_BY_ID, id)) continue;
      earned[id] = { at: object(rec) && validAt(rec.at) ? rec.at : null };
    }
  }
  if (object(value?.claimed)) {
    for (const [id, at] of Object.entries(value.claimed)) {
      if (Object.hasOwn(earned, id) && typeof at === "string" && Number.isFinite(Date.parse(at))) claimed[id] = at;
    }
  }
  return { version: AWARDS_VERSION, earned, claimed };
}

/** 2つの記録を合わせる（セーブの引っ越し）。同じIDは、分かっている日時の早い方。 */
export function mergeAwards(a, b) {
  const earned = { ...normalizeAwards(a).earned };
  const other = normalizeAwards(b);
  for (const [id, rec] of Object.entries(other.earned)) {
    const old = earned[id];
    if (!old) { earned[id] = rec; continue; }
    const times = [old.at, rec.at].filter(Boolean).sort((x, y) => Date.parse(x) - Date.parse(y));
    earned[id] = { at: times[0] || null };
  }
  // 受け取りは、どちらかで受け取っていれば受け取り済み（二重に受け取れないように）
  const claimed = { ...normalizeAwards(a).claimed };
  for (const [id, at] of Object.entries(other.claimed)) if (!claimed[id] || Date.parse(at) < Date.parse(claimed[id])) claimed[id] = at;
  return { version: AWARDS_VERSION, earned, claimed };
}

// 保存できない端末（プライベートウィンドウ等）でも、開いている間は二度知らせない控え。
let memory = null;

function readRawLedger() {
  try { return localStorage.getItem(AWARDS_KEY); } catch { return null; }
}

/** いまの記録。 */
export function readAwards() {
  let stored = null;
  const raw = readRawLedger();
  if (raw !== null) {
    try { stored = normalizeAwards(parseCastSave(raw)); } catch { stored = null; }
  }
  if (stored && memory) return mergeAwards(stored, memory);
  return stored || memory || normalizeAwards(null);
}

function writeLedger(ledger) {
  memory = ledger; // 書けなくても開いている間は覚えておき、次の獲得でもう一度書く
  let written = false;
  try { localStorage.setItem(AWARDS_KEY, JSON.stringify(ledger)); written = true; } catch { written = false; }
  // 獲得・受け取りのたびに、MENU の数（daily/hud.js）と縦画面の案内（looks/vertical/award-tutorial.js）が読み直す
  emit("awards-changed");
  return written;
}

/** 本編のページだけが獲得できる（試遊・確認用のページは記録しない）。Node の検査では常に有効。 */
export function awardsActive() {
  const path = globalThis.location?.pathname;
  if (typeof path !== "string") return true;
  return /\/(index\.html)?$/.test(path);
}

const now = () => new Date().toISOString();

/**
 * アワードをまとめて記録する。初めてのものだけを返す。notify なら "award-earned" を1つずつ送る（プラチナは最後）。
 * past なら日時を「過去の記録」にする（補完）。
 */
export function grantAwards(ids, { notify = true, past = false } = {}) {
  if (!awardsActive()) return [];
  const ledger = readAwards();
  const added = [];
  const add = id => {
    if (!Object.hasOwn(AWARD_BY_ID, id) || ledger.earned[id]) return;
    ledger.earned[id] = { at: past ? null : now() };
    added.push(id);
  };
  const auto = new Set(AUTO_AWARDS.map(rule => rule.id));
  for (const id of ids) if (!auto.has(id)) add(id);
  addAutoAwards(ledger, add);
  if (!added.length) return [];
  writeLedger(ledger);
  if (notify) for (const id of added) emit("award-earned", { id, award: AWARD_BY_ID[id], at: ledger.earned[id].at });
  return added;
}

/** 対象がそろったプラチナ（AUTO_AWARDS）を、並びの順に足す。煙のすべては他のプラチナの後。 */
function addAutoAwards(ledger, add) {
  for (const rule of AUTO_AWARDS) if (!ledger.earned[rule.id] && rule.requires.every(id => ledger.earned[id])) add(rule.id);
}

/** 報酬を受け取ったか。 */
export const awardClaimed = (id, ledger = readAwards()) => Object.hasOwn(ledger.claimed, id);
/** 報酬を受け取った印を付ける（獲得していないアワードには付けない）。戻り値は付けたか。 */
export function markAwardClaimed(id) {
  const ledger = readAwards();
  if (!ledger.earned[id] || ledger.claimed[id]) return false;
  ledger.claimed[id] = now();
  writeLedger(ledger); // 書けない端末でも開いている間は覚えておく（memory）
  return true;
}
/** まだ受け取っていない報酬の数（獲得済みで、報酬のあるアワード）。 */
export function unclaimedAwardCount(ledger = readAwards()) {
  return AWARDS.filter(a => ledger.earned[a.id] && !ledger.claimed[a.id] && Object.keys(a.reward || {}).length).length;
}

/** その場で確定した1つを授与する（SSS・大会の1位の発表など）。 */
export const grantAward = (id, options) => grantAwards([id], options);

/**
 * 初めて記録を作る時だけ、全セーブ枠とコレクションの記録から知らせずに補完する。
 * seeds は保存済みのセーブ（オートと手動の枠）を返す関数。
 */
export function ensureAwardsLedger(seeds = () => []) {
  if (!awardsActive() || readRawLedger() !== null || memory) return false;
  const progress = readGalleryProgress();
  const ids = new Set(progressAwards(progress));
  let saves = [];
  try { saves = seeds() || []; } catch { saves = []; }
  for (const value of saves) for (const id of awardsMetBy(value, progress)) ids.add(id);
  const ledger = normalizeAwards(null);
  for (const id of ids) ledger.earned[id] = { at: null };
  addAutoAwards(ledger, id => { ledger.earned[id] ||= { at: null }; });
  writeLedger(ledger);
  return true;
}

/**
 * 保存する state を読んで、満たしたアワードを記録する（state.js の writeSave から）。
 * notify はいま遊んでいる state の時だけ。ほかの枠・上書きされる古いオートセーブは「過去の記録」として静かに足す。
 */
export function scanAwards(value, { notify = false, seeds } = {}) {
  if (!awardsActive() || !object(value)) return [];
  ensureAwardsLedger(seeds);
  const ids = awardsMetBy(value, readGalleryProgress());
  return grantAwards(ids, { notify, past: !notify });
}

/** ギャラリー用の一覧（一覧の順・獲得の有無と日時つき）。 */
export function awardEntries(ledger = readAwards()) {
  return AWARDS.map(a => ({ ...a, earned: !!ledger.earned[a.id], at: ledger.earned[a.id]?.at ?? null, claimed: Object.hasOwn(ledger.claimed, a.id) }));
}

/** 獲得数と、等級ごと・種類ごと（game / unique / character）の数。 */
export function awardStats(entries = awardEntries()) {
  const byTier = {}, byKind = {};
  for (const e of entries) {
    for (const [table, key] of [[byTier, e.tier], [byKind, e.kind]]) {
      table[key] ||= { earned: 0, total: 0 };
      table[key].total += 1;
      if (e.earned) table[key].earned += 1;
    }
  }
  const earned = entries.filter(e => e.earned).length;
  return { earned, total: entries.length, rate: entries.length ? Math.floor(earned * 100 / entries.length) : 0, byTier, byKind };
}

/**
 * 出会った人（人ごとのアワードの名前と顔を出してよい人）。セーブ枠の state の met から。
 * シェイクは正体が明かされるまで（_ch4_sheikh_revealed）は出会っていない扱い。
 */
export function awardKnownCharacters(saves = []) {
  const known = new Set();
  for (const s of saves) {
    if (!object(s?.met)) continue;
    for (const { id } of AWARD_CHARACTERS) {
      if (!s.met[id]) continue;
      if (id === "sheikh" && flagsOf(s)._ch4_sheikh_revealed !== true && (Number(s.chapter) || 1) <= 4) continue;
      known.add(id);
    }
  }
  return known;
}

/** 検査用: 開いている間の控えを捨てる。 */
export function resetAwardsMemory() { memory = null; }
