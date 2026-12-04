import { recordPlayMastery, syncPlayMastery, masteryLine } from "../core/play-mastery.js";
// 第4章ドバイ・砂丘のサンドボード（DESERT RIDE）の進み具合と記録。純粋関数だけ（UI・保存は ch4-desert.js）。
// 進み具合は flags._ch4_desert（店で読んだ段階の数・雑談の数・最後に寄った日・外出回数・最後に出かけた日）、記録は state.desert。
// 2026-11-02 オーナー「ヌールはシーシャ屋もしつつガイドもしてる。シーシャの方へ行くと交流が深まり、好感度3ぐらいでサンドボードに誘われる。
// 最初は無料、その後は相場」（DSR21）: 宿の隣のカフェ・オアシス（ヌールの父の店。表にツアーデスク）で一台頼んで話すと好感度が上がる。
// 段階の会話は♥0・1・2・3で読み、♥3の誘いで砂丘へ。2回目以降の砂丘は 6,000円（相場: ガイド付きのサンドボード単体 約150ディルハム）。
import { readResult, resultTier, desertBestKey, desertDisplayBests, rankAtLeast, RANK_ORDER, RULES_VERSION } from "../minigames/desert-ride-model.js";
import { recordTierClear, tierLine, tierRecord } from "../core/play-tiers.js";
import { spendableMoney } from "../core/travel-budget.js";
import { questionDoneKey } from "../core/affinity-stages.js";
import { camelRaceRecord, CAMEL_STAGES } from "./ch4-camel-progress.js";
import { chapterFiveTalkIds } from "./ch5-talks.js";
import { recordChapterFiveTalk } from "./visit-chains.js";

export const DESERT_FLAG = "_ch4_desert";
export const DESERT_GUIDE = "noor";
// 第5章、恋人のヌール（ドバイに住む）: はじめがドバイへ着いた時の出迎えと、その夜（#4010）。ほかの恋人の第4章の
// 「別便の到着」（ch4_*_dubai_girlfriend）と「到着の夕方」（ch4_*_dubai_evening）に当たる。台本は data/dialogue/ch5_dubai.json、
// 再生は chapters/ch5-dubai.js（goToDubai・dubaiNight）。読んだ印は周回で持ち越さない（core/carry.js の progression）。
// 帰る時の見送り（札を預ける）と、次に着いた時の二度目の出迎え（札に星を足す）も一度ずつ。
export const NOOR_LOVER_SCENES = Object.freeze({ welcome: "ch5_noor_lover_welcome", night: "ch5_noor_lover_night",
  farewell: "ch5_noor_lover_farewell", again: "ch5_noor_lover_again" });
/** その場面の前に読んでおく場面（夜と見送りは出迎えの後、二度目の出迎えは見送りの後） */
const NOOR_LOVER_AFTER = Object.freeze({ night: "welcome", farewell: "welcome", again: "farewell" });
export const noorLoverReadFlag = kind => `_ch5_noor_lover_${kind}`;
/**
 * 今読む恋人の場面の ID（kind: "welcome" 着いた時 / "night" ドバイの夜 / "farewell" 帰る時 / "again" 次に着いた時）。
 * 恋人でない・第5章でない・修羅場が未解決・読んだ後・前に読む場面がまだなら null
 */
export function noorLoverSceneDue(value, kind) {
  const flags = value?.flags || {};
  if (!NOOR_LOVER_SCENES[kind] || value?.chapter !== 5 || !(value.lovers || []).includes(DESERT_GUIDE) || flags._story_shuraba_unresolved) return null;
  if (NOOR_LOVER_AFTER[kind] && !flags[noorLoverReadFlag(NOOR_LOVER_AFTER[kind])]) return null;
  return flags[noorLoverReadFlag(kind)] ? null : NOOR_LOVER_SCENES[kind];
}
// DSR20（ヒロイン化）: 誘いの後に♥3の問い（恋愛／友情。bond_q1_noor）と♥4の会話。段階を読み終えた♥5で締めくくり（daily/bonds.js の
// BOND_FINALES.noor・専用ハガル）。最後の問い（bond_q2_noor）で恋愛を選ぶと、次の砂丘（ツアー代なし）の夕日で告白（confession_noor）。
// 締めくくりのあと砂丘へ行けないまま帰国した時は、第5章のドバイの最初の砂丘が約束の日（chapters/ch5-dubai.js）。同じ告白を、
// 帰国した後の言い方（台本の tournament_finished の分岐）で読む。
export const DESERT_TALKS = Object.freeze(["ch4_noor_meet", "ch4_noor_talk2", "ch4_noor_cafe_3", "ch4_noor_invite", "ch4_noor_bond_question", "ch4_noor_cafe_4"]);
/** 段階の会話を読むのに要る♥（DESERT_TALKS と同じ順）。前の段階を読み、この♥に届いていれば読める。 */
export const DESERT_TALK_HEARTS = Object.freeze([0, 1, 2, 3, 3, 4]);
/** 砂丘への誘いまで読んだ段階の数（誘いの後も店の段階の会話は続く）。 */
export const DESERT_INVITE_STAGE = DESERT_TALKS.indexOf("ch4_noor_invite") + 1;
/** ♥3の問い（恋愛／友情）の選択肢 id。答えは bonds.js の recordRomanceChoice が state.romanceChoices に一度だけ記録する。 */
export const NOOR_QUESTION_CHOICE = "bond_q1_noor";
/** ♥5の締めくくり（daily/bonds.js の BOND_FINALES.noor が再生・記録する）と、砂丘の夕日の告白。 */
export const NOOR_FINALE = "ch4_noor_bond_finale";
export const NOOR_CONFESSION = "confession_noor";
/** 告白の場面で「ほかに恋人がいる」ひとことを出す一時の印（再生の直前に立て、終わったら消す）。 */
export const NOOR_OTHER_LOVER_FLAG = "_noor_confession_other_lover";
/** 第5章で締めくくりを迎えた人の告白で「また日本に帰る」の言い方を出す一時の印（2026-11-07。再生の前に立て、終わったら消す）。 */
export const NOOR_VISIT_CONFESSION_FLAG = "_noor_confession_visit";
/** 段階の会話が無い日の、店での雑談（順に巡回）。 */
export const DESERT_CAFE_CHATS = Object.freeze(["ch4_noor_cafe_chat_a", "ch4_noor_cafe_chat_b", "ch4_noor_cafe_chat_c"]);
export const CH5_NOOR_CAFE_CHATS = Object.freeze(chapterFiveTalkIds("ch5_noor_cafe_chat").slice(DESERT_CAFE_CHATS.length));
const CH5_CAFE_CHATS = Object.freeze([...DESERT_CAFE_CHATS, ...CH5_NOOR_CAFE_CHATS]);
export const CH5_NOOR_DESK_CHATS = Object.freeze(chapterFiveTalkIds("ch5_noor_desk_chat").slice(0, DESERT_CAFE_CHATS.length));
const CH5_DESK_CHATS = Object.freeze([...CH5_NOOR_DESK_CHATS, ...CH5_NOOR_CAFE_CHATS]);
// #3081。段階会話に続くカフェ・オアシスの物語。♥や大会の日付で先取りせず、読了だけを一度ずつ保存する。
// 同じ来店で2〜3本ずつ読む。第5章で遅れて店に通う場合も同じ順で読める。
export const NOOR_STORY_EXTRAS = Object.freeze([
  ...["seat_edge", "second_cup"].map(name => ({ id: `ch4_noor_story_${name}`, afterTalks: 1 })),
  ...["map_corner", "water_glass"].map(name => ({ id: `ch4_noor_story_${name}`, afterTalks: 2 })),
  ...["tray_order", "quiet_counter", "empty_chair"].map(name => ({ id: `ch4_noor_story_${name}`, afterTalks: 3 })),
  ...["board_angle", "pencil_line", "waiting_wind"].map(name => ({ id: `ch4_noor_story_${name}`, afterTalks: 4 })),
  ...["pinky_gap", "father_seat", "return_mark"].map(name => ({ id: `ch4_noor_story_${name}`, afterTalks: 5 })),
  ...["table_edge", "unsaid_question", "doorway"].map(name => ({ id: `ch4_noor_story_${name}`, afterTalks: 6 })),
].map(entry => Object.freeze(entry)));
export const noorStoryFlag = id => `_noor_story_${id.slice("ch4_noor_story_".length)}`;
export const DESERT_CAFE_PRICE = 3000; // ドバイのカフェの一台（ch4-dubai-daily.js の中心地・路地裏のカフェと同じ）
export const DESERT_RIDE_PRICE = 6000; // 2回目以降のサンドボード（2026-11-02 オーナー「6,000円」）
// 好感度の段階の境目（core/stats.js の AFFINITY_RANK_PTS と同じ。このファイルは単体で読み込めるよう import しない）
const HEART_PTS = Object.freeze([0, 9, 20, 33, 48, 66]);
export const DESERT_SCENES = Object.freeze({ arrive: "ch4_desert_arrive", again: "ch4_desert_again", sunsetFirst: "ch4_desert_sunset_first", sunsetAgain: "ch4_desert_sunset_again",
  raceFirstWin: "ch4_desert_race_first_win", naruArrive: "ch4_desert_naru_arrive", naruFirstWin: "ch4_desert_naru_first_win",
  // 一区切り（ミニゲームのドラマ・SPC26）: 競走でヌールに3回目に勝った日、夕日の写真をもらう
  raceThirdWin: "ch4_desert_race_third_win" });
export const DESERT_THIRD_WIN = 3;
/** 競走でヌールに勝った完走のひとこと（ランクのひとことの代わり）。 */
export const DESERT_RACE_WIN_LINE = "venue_noor_race_win";
/** なる（裏の相手）との競走のひとこと。 */
export const DESERT_NARU_LINES = Object.freeze({ win: "venue_naru_race_win", lose: "venue_naru_race_lose" });
export const NOOR_STORY_FILE = "noor";
export const NOOR_STORY_DIALOGUE_IDS = Object.freeze(NOOR_STORY_EXTRAS.map(entry => entry.id));
export const NOOR_CONFESSION_DIALOGUE_IDS = Object.freeze([NOOR_CONFESSION, `${NOOR_CONFESSION}_accept`, `${NOOR_CONFESSION}_reject`]);
export const DESERT_DIALOGUE_IDS = Object.freeze([...DESERT_TALKS, ...DESERT_CAFE_CHATS, ...Object.values(DESERT_SCENES), ...RANK_ORDER.map(rank => `venue_noor_result_${rank}`), DESERT_RACE_WIN_LINE,
  ...Object.values(DESERT_NARU_LINES), NOOR_FINALE]);
export const DESERT_DIALOGUE_FILE = "ch4_desert";
// 地図の位置（百分率）。ドバイの地図で HUD・案内の枠・ほかの行き先と重ならない所（デスクは宿・FESTA・店の間、砂丘は左下＝街の外）。
export const DESERT_PLACES = Object.freeze({
  tour_desk: Object.freeze({ id: "tour_desk", label: "カフェ・オアシス", x: 34, y: 30 }),
  dunes: Object.freeze({ id: "dunes", label: "砂丘", x: 13, y: 92 }),
});

const integer = (value, min = 0) => Number.isInteger(value) && value >= min ? value : null;

/** ヌールの好感度の段階（恋人なら5）。value.affinity.noor のポイントから。 */
export function noorHeart(value) {
  if ((value?.lovers || []).includes(DESERT_GUIDE)) return 5;
  const pts = Number(value?.affinity?.[DESERT_GUIDE]) || 0;
  let heart = 0;
  for (let i = 1; i < HEART_PTS.length; i++) if (pts >= HEART_PTS[i]) heart = i;
  return heart;
}

/** 進み具合を読める形にそろえる（読むだけ。state は変えない）。 */
export function desertProgress(value) {
  const raw = value?.flags?.[DESERT_FLAG];
  const record = raw && typeof raw === "object" && !Array.isArray(raw) ? raw : {};
  let talks = integer(record.talks) ?? 0;
  // 以前の保存（デスクの会話3つ: 名乗り・地図・誘い）で誘いまで読んだ人は、誘われたまま（店の3つ目は飛ばす）
  if (record.v !== 2 && talks >= 3) talks = DESERT_INVITE_STAGE;
  return {
    talks: Math.min(DESERT_TALKS.length, talks),
    chats: integer(record.chats) ?? 0,
    lastTalkDay: integer(record.lastTalkDay, 1),
    outings: integer(record.outings) ?? 0,
    lastOutingDay: integer(record.lastOutingDay, 1),
  };
}
const write = (value, progress) => { value.flags[DESERT_FLAG] = { v: 2, ...progress }; return progress; };

export const desertInvited = value => desertProgress(value).talks >= DESERT_INVITE_STAGE;
/** 店の段階の会話を全部読んだか（締めくくりの前提。daily/bonds.js の storiesDone が読む）。 */
export const noorStoriesDone = value => desertProgress(value).talks >= DESERT_TALKS.length;
/**
 * 締めくくりを待っているか（地図の印と来店の場面選びの目安）。実際に始めるかは bonds.js の finaleDue が確かめる。
 * 段階の会話と♥3の問いを読み、♥5で、まだ締めくくりを読んでいない。
 */
export const noorFinaleWaiting = value => noorStoriesDone(value) && !value?.finales?.[DESERT_GUIDE]
  && !!value?.flags?.[questionDoneKey(DESERT_GUIDE)] && noorHeart(value) >= 5;
/** 締めくくりで恋愛を選び、まだ告白の返事をしていない（次の砂丘はツアー代なしで、夕日で告白）。 */
export const noorConfessionWaiting = value => value?.finales?.[DESERT_GUIDE]?.route === "romance"
  && !(value.lovers || []).includes(DESERT_GUIDE) && !value.flags?.[`_friend_${DESERT_GUIDE}`];

/** 読める物語の先頭。締めくくりの後に過去の恋愛の前振りを再生しない。告白の日数条件にはしない。 */
export function noorStoryDue(value) {
  if (value?.finales?.[DESERT_GUIDE]) return null;
  const { talks } = desertProgress(value);
  return NOOR_STORY_EXTRAS.find(entry => talks >= entry.afterTalks && !value?.flags?.[noorStoryFlag(entry.id)])?.id || null;
}
export function completeNoorStory(value, id) {
  if (!value?.flags || noorStoryDue(value) !== id) return false;
  value.flags[noorStoryFlag(id)] = true;
  return true;
}

// #3468 D案。ヌール×ファーリス「客の席が決まらない」と後日の一言。カフェ・オアシスの一台の後に一度ずつ（ch4-desert.js の visitDesert）。
// はじめが二人と面識を得た後だけ: ヌールは名乗りを読んだ来店の次から、ファーリスは店先で知り合った後（第4章のラクダレースの段階か、
// 第5章の店先の場面 _met_faris）。後日の一言は本場面を読んだ日より後の来店。好感度・段階・大会結果は動かさない。
// 既読は _noor_story_* に置く（周回へ持ち越さない。core/carry.js）。本場面は読んだ日を値にする。
export const NOOR_FARIS_SCENES = Object.freeze({ seat: "ch4_noor_faris_seat", again: "ch4_noor_faris_seat_again" });
export const NOOR_FARIS_FLAGS = Object.freeze({ seat: "_noor_story_faris_seat", again: "_noor_story_faris_seat_again" });
export const farisMet = value => camelRaceRecord(value).stage >= CAMEL_STAGES.met || !!value?.flags?._met_faris;
/** 今日の来店の後に読める二人の場面（本場面→後日の一言）。来店の前に呼ぶ（名乗りの来店では出さない）。無ければ null。 */
export function noorFarisDue(value, day) {
  const flags = value?.flags;
  if (!flags || desertProgress(value).talks < 1 || !farisMet(value)) return null;
  const seat = flags[NOOR_FARIS_FLAGS.seat];
  if (!seat) return NOOR_FARIS_SCENES.seat;
  if (flags[NOOR_FARIS_FLAGS.again] || Number.isInteger(seat) && Number.isInteger(day) && seat >= day) return null;
  return NOOR_FARIS_SCENES.again;
}
export function completeNoorFaris(value, id, day) {
  if (!value?.flags || noorFarisDue(value, day) !== id) return false;
  const key = id === NOOR_FARIS_SCENES.seat ? "seat" : "again";
  value.flags[NOOR_FARIS_FLAGS[key]] = key === "seat" && Number.isInteger(day) ? day : true;
  return true;
}

// 旧カードの地図（版2より前の5日の保存）は日数が少ないので、以前と同じ3つ（名乗り・地図・誘い）で誘う。店の3つ目は飛ばす
const LEGACY_SKIP = "ch4_noor_cafe_3";

/**
 * 今日店で読める段階の会話。1日1つ。次の段階の♥に届いていなければ null。heart を省くと♥を問わない。
 * legacy（旧カードの地図）では店の3つ目を飛ばす。
 */
export function desertTalkScene(value, day, heart = Infinity, { legacy = false } = {}) {
  const progress = desertProgress(value);
  let index = progress.talks;
  if (legacy && DESERT_TALKS[index] === LEGACY_SKIP) index += 1;
  if (index >= DESERT_TALKS.length) return null;
  if (progress.lastTalkDay !== null && progress.lastTalkDay >= day) return null;
  if (heart < DESERT_TALK_HEARTS[index]) return null;
  return DESERT_TALKS[index];
}

/** 読了を確定する。次の場面以外・同じ日の2回目は受け付けない。 */
export function completeDesertTalk(value, id, day, heart = Infinity, { legacy = false } = {}) {
  if (!value?.flags || desertTalkScene(value, day, heart, { legacy }) !== id) return false;
  const progress = desertProgress(value);
  write(value, { ...progress, talks: DESERT_TALKS.indexOf(id) + 1, lastTalkDay: day });
  return true;
}

/**
 * 今日カフェ・オアシスへ寄った時の会話: { id, kind: "story"（段階の会話）|"talk"（雑談） } か、今日はもう寄ったなら null。
 * 段階の会話が♥待ちの日・全部読んだ後は、雑談を順に読む。
 */
export function desertCafeVisit(value, day, { legacy = false } = {}) {
  const progress = desertProgress(value);
  if (progress.lastTalkDay !== null && progress.lastTalkDay >= day) return null;
  const atDesk = value?.chapter === 5 && !!value.finales?.[DESERT_GUIDE];
  if (!atDesk) {
    const story = desertTalkScene(value, day, legacy ? Infinity : noorHeart(value), { legacy });
    if (story) return { id: story, kind: "story" };
    if (!legacy && noorFinaleWaiting(value)) return { id: NOOR_FINALE, kind: "finale" };
  }
  if (progress.talks === 0) return null; // 名乗りの前に雑談はしない（名乗りは♥0で読める）
  const chats = atDesk ? CH5_DESK_CHATS : value?.chapter === 5 ? CH5_CAFE_CHATS : DESERT_CAFE_CHATS;
  return { id: chats[progress.chats % chats.length], kind: "talk" };
}

/** カフェの会話の読了を確定する（段階なら進み、雑談なら数える）。 */
export function completeDesertCafeVisit(value, visit, day, { legacy = false } = {}) {
  // 締めくくりは bonds.js の playFinale が state.finales に記録した後に、今日の来店として確定する
  if (visit?.kind === "finale") {
    const progress = desertProgress(value);
    if (!value?.flags || legacy || visit.id !== NOOR_FINALE || !value.finales?.[DESERT_GUIDE]
      || (progress.lastTalkDay !== null && progress.lastTalkDay >= day)) return false;
    write(value, { ...progress, lastTalkDay: day });
    return true;
  }
  const expected = desertCafeVisit(value, day, { legacy });
  if (!value?.flags || !visit || !expected || expected.id !== visit.id) return false;
  if (visit.kind === "story") return completeDesertTalk(value, visit.id, day, legacy ? Infinity : noorHeart(value), { legacy });
  const progress = desertProgress(value);
  write(value, { ...progress, chats: progress.chats + 1, lastTalkDay: day });
  recordChapterFiveTalk(value, visit.id);
  return true;
}

/** 砂丘へ行けるか。誘われていて、今日まだ行っていない昼だけ。 */
/** 昼か（value.slot が 0）。ラクダレース（ch4-camel-progress.js の isDaytime）と同じ判定で、昼の行動を分け合う。 */
export const desertDaytime = value => (value?.slot ?? 0) === 0;

/** 砂丘へ行けるか。誘われていて、今日まだ行っていない昼だけ。2回目からはツアー代（DESERT_RIDE_PRICE）が要る。 */
export function desertOutingStatus(value, day) {
  const progress = desertProgress(value);
  // 締めくくりで「二人で見たい」と答えた後の砂丘は、ヌールの誘い（ツアー代なし）
  const invited = noorConfessionWaiting(value);
  const first = progress.outings === 0, price = first || invited ? 0 : DESERT_RIDE_PRICE;
  if (progress.talks < DESERT_INVITE_STAGE) return { ok: false, why: "まだ誘われていない", first, price, invited };
  if (progress.lastOutingDay !== null && progress.lastOutingDay >= day) return { ok: false, why: "今日はもう砂丘へ行った", first: false, price, invited };
  if (!desertDaytime(value)) return { ok: false, why: "今日の昼はもう別の予定に使った", first, price, invited };
  if (price > spendableMoney(value)) return { ok: false, why: `お金が足りない（${price.toLocaleString("ja-JP")}円）`, first, price, invited };
  return { ok: true, why: "", first, price, invited };
}

/**
 * 外出を確定する。昼の行動を1つ使う（今の章では slot を 1 にする。ラクダレースと同じ。14日化の runDaily では calendar が同じ slot を進める）。
 * この外出の中の再挑戦はもう消費しない。
 */
export function beginDesertOuting(value, day) {
  if (!value?.flags || !desertOutingStatus(value, day).ok) return false;
  const progress = desertProgress(value);
  write(value, { ...progress, outings: progress.outings + 1, lastOutingDay: day });
  value.slot = 1;
  return true;
}

/** 保存済みの記録（state.desert）。形の合わない保存は空扱い。 */
export function desertRecords(value) {
  const raw = value?.desert && typeof value.desert === "object" && !Array.isArray(value.desert) ? value.desert : {};
  const best = readResult(raw.best);
  const legacyBest = readResult(raw.legacyBest);
  // 初級の自己ベスト（#3779）。初級は自己ベスト・評価のご褒美（bestRank）に数えないので、別に持つ
  const easyBest = readResult(raw.easyBest);
  const bests = desertDisplayBests({ best, easyBest, bests: raw.bests });
  const ranks = [best?.rank, legacyBest?.rank, raw.bestRank].filter(rank => RANK_ORDER.includes(rank));
  const bestRank = ranks.sort((a, b) => RANK_ORDER.indexOf(b) - RANK_ORDER.indexOf(a))[0] ?? null;
  const firstClear = raw.firstClear && Number.isInteger(raw.firstClear.day) ? { chapter: raw.firstClear.chapter ?? null, day: raw.firstClear.day } : null;
  return { runs: integer(raw.runs) ?? 0, best, ...(Object.keys(bests).length ? { bests } : {}), ...(legacyBest ? { legacyBest } : {}), ...(easyBest ? { easyBest } : {}), bestRank, firstClear, rewarded: raw.rewarded === true, wins: integer(raw.wins) ?? 0,
    naruMet: raw.naruMet === true, naruWins: integer(raw.naruWins) ?? 0 };
}

/**
 * 本番で競える相手。上級をクリアする（上級でヌールより先にゴールする）と、なる（好敵手）が砂丘に来る
 * （DSR107・2026-11-27 オーナー「なると勝負は上級まで全部やると級みたいに解放される完じ」。それまでは、ヌールに一度勝てば来ていた）。
 * 前の決まりで、もうなるに会っている保存（来た場面を読んだ・なると滑った記録がある）からは取り上げない。
 * ヌールに勝ってはいたが、まだなるに会っていない保存は、上級をクリアするまで待つ。
 */
export const desertRivals = value => {
  const records = desertRecords(value);
  const met = records.naruMet || records.naruWins > 0 || !!records.bests?.naru;
  return met || tierRecord(value, "desert").cleared.includes("hard") ? ["noor", "naru"] : ["noor"];
};
/** なるが初めて砂丘に来た場面を読んだ印。 */
export function markNaruMet(value) {
  if (!value || typeof value !== "object" || !value.desert || typeof value.desert !== "object") return false;
  if (value.desert.naruMet === true) return false;
  value.desert.naruMet = true;
  return true;
}

/**
 * 完走を記録する。自己ベストは点数で比べる。初めての完走だけ awardExp（growth.js の awardActionExp）を呼ぶ。二度目以降は呼ばない。
 * 競走でヌールに勝った回数（wins）も数える。
 * なる（裏の相手）に勝った回数は naruWins。
 * 三段階（#3779・core/play-tiers.js）: ヌールより先にゴールしたら、その段（result.tier。段の無い結果は中級）のクリアを recordTierClear で確定する。
 * 初級は楽なので、自己ベスト（best）・評価のご褒美（bestRank）・勝ち数（wins＝なるが来る・初勝利の場面）・達人認定には数えない
 * （初級の自己ベストは easyBest に別に持つ）。完走の数と初めての完走の報酬は段を問わない。中級・上級は前と同じに数える。
 * 戻り値: { entry, newBest, firstClear, exp, won, firstWin, who, firstNaruWin, thirdWin, tier, tierAdded } か、形の合わない結果なら null。
 * newBest は初級なら初級の自己ベストの更新。tierAdded は新しくクリアした段（core/play-tiers.js の tierUnlockNote に渡す）。
 */
export function recordDesertResult(value, data, { awardExp = null } = {}) {
  const result = readResult(data);
  if (!value || typeof value !== "object" || !result) return null;
  syncPlayMastery(value);
  const before = desertRecords(value);
  const tier = resultTier(result), counted = tier !== "easy";
  const sameRules = before.best && (before.best.rulesVersion ?? 1) === (result.rulesVersion ?? 1);
  // 旧ルールの高得点を残し、新ルールの初回は必ず新しいベストとして扱う。
  if (before.best?.rulesVersion === RULES_VERSION && result.rulesVersion !== RULES_VERSION) return null;
  const legacyBest = before.legacyBest || (counted && !sameRules && before.best ? before.best : null);
  const newOverallBest = counted ? !sameRules || result.score > before.best.score : !before.easyBest || result.score > before.easyBest.score;
  const easyBest = !counted && newOverallBest ? result : before.easyBest;
  const bests = before.bests || {};
  const key = desertBestKey(result), top = bests[key];
  const newBest = result.rulesVersion === RULES_VERSION ? !top || result.score > top.score : newOverallBest;
  if (newBest && result.rulesVersion === RULES_VERSION) bests[key] = { score: result.score, rank: result.rank, rulesVersion: result.rulesVersion };
  const firstClear = !before.firstClear;
  const who = result.race?.who === "naru" ? "naru" : "noor", won = result.race?.won === true;
  const noorWin = counted && won && who === "noor";
  const firstWin = noorWin && before.wins === 0, firstNaruWin = won && who === "naru" && before.naruWins === 0;
  const thirdWin = noorWin && before.wins === DESERT_THIRD_WIN - 1;
  const desert = { ...(legacyBest ? { legacyBest } : {}), runs: before.runs + 1, best: counted && newOverallBest ? result : before.best, ...(Object.keys(bests).length ? { bests } : {}), ...(easyBest ? { easyBest } : {}),
    firstClear: before.firstClear || { chapter: Number.isInteger(value.chapter) ? value.chapter : null, day: Number.isInteger(value.day) ? value.day : 0 },
    rewarded: before.rewarded, wins: before.wins + (noorWin ? 1 : 0), naruMet: before.naruMet, naruWins: before.naruWins + (won && who === "naru" ? 1 : 0) };
  let exp = 0;
  if (!before.rewarded) {
    desert.rewarded = true;
    exp = awardExp ? awardExp({ key: "desert_ride", place: "dubai_dunes", person: DESERT_GUIDE }) : 0;
  }
  const rank = counted ? desert.best.rank : null;
  desert.bestRank = before.bestRank && (!rank || rankAtLeast(before.bestRank, rank)) ? before.bestRank : rank;
  value.desert = desert;
  // 段のクリアは記録を書き終えてから、達人認定より先に（上級なら growth.js がその場で火種を精算する）。
  // 認定が先だと、growth.js の精算が旧保存の取り込み（勝ち数があれば中級クリア）を先に済ませ、初めての中級クリアが知らされない
  const tierAdded = won && who === "noor" ? recordTierClear(value, "desert", tier) : [];
  if (counted) recordPlayMastery(value, "desert", result, `${value.cycle || 1}:${desert.runs}`);
  return { entry: result, newBest, firstClear, exp, won, firstWin, who, firstNaruWin, thirdWin, tier, tierAdded };
}

/** 遊びのご褒美の判定（growth.js が読む）: 自己ベストが need 以上か。 */
export const desertRankAtLeast = (value, need) => { const rank = desertRecords(value).bestRank; return !!rank && rankAtLeast(rank, need); };

/**
 * 第4章の自由行動の地図（版2より前の5日の保存）に足す行き先。誘われるまではカフェ・オアシス（時間は使わない）、誘われたら砂丘。
 * ほかの行き先と同じ形（id/label/x/y/scenes/purpose/kind/ok/why/unreadCount/consumes）。
 */
export function desertDestinations(value, day) {
  const progress = desertProgress(value);
  if (progress.talks < DESERT_INVITE_STAGE) {
    const visit = desertCafeVisit(value, day, { legacy: true });
    const first = progress.talks === 0;
    return [{ ...DESERT_PLACES.tour_desk, kind: "desert_talk", legacy: true, scenes: visit ? [visit.id] : [], consumes: false, ok: !!visit,
      label: first ? "宿の隣のカフェに入る" : "カフェ・オアシスでヌールと話す", visited: !first, background: "bg_dubai_inn_day",
      description: "宿の隣のシーシャカフェ。表に砂漠ツアーのデスクがある。", unreadCount: visit?.kind === "story" ? 1 : 0,
      why: visit ? "" : "今日はもう寄った",
      purpose: visit ? (first ? "表のツアーデスクの写真が気になる。中で一台頼んでみる。" : "一台吸いながら、ヌールと話す。")
        : "今日はもう寄った。また別の日に。" }];
  }
  const status = desertOutingStatus(value, day);
  const records = desertRecords(value);
  return [{ ...DESERT_PLACES.dunes, kind: "desert", scenes: [], consumes: true, ok: status.ok, why: status.why,
    label: "ヌールと砂丘へ（サンドボード）", visited: progress.outings > 0, background: "bg_dubai_inn_day",
    description: "街の外の砂丘。ヌールの車で出かける。", unreadCount: progress.outings === 0 ? 1 : 0,
    purpose: !status.ok ? `${status.why}。宿に戻って日を終えると、また行ける。`
      : status.first ? "約束の砂漠。サンドボードを教わる（初回は無料）。昼の行動を1つ使う（滑り直しは何度でも）。"
        : `もう一度砂丘を滑る（ツアー代 ${status.price.toLocaleString("ja-JP")}円）。自己ベスト ${records.best ? `${records.best.score.toLocaleString("ja-JP")}点／${records.best.rank}` : "なし"}。昼の行動を1つ使う。` }];
}

// ---- 日常ループ（版2・14日のドバイ: chapters/ch4-dubai-daily.js）の地図の行き先 ----------------------------
// 地図ではカフェ・オアシスに入り、一台を頼むか、誘われた後は砂丘へ出かけるかを選ぶ。
// 砂丘は昼だけ・同じ日は一度。出かけると beginDesertOuting が slot を使うので、日常ループには追加の消費をさせない。
export const DESERT_SPOT_IDS = Object.freeze({ desk: "ch4_dubai_tour_desk", dunes: "ch4_dubai_dunes" });
const dailySpot = fields => Object.freeze({ region: "dubai", kind: "ch4_desert", ...fields });

// 第4章の地図は宿の隣。旧カードの地図は DESERT_PLACES を使う。
const CH4_CAFE = Object.freeze({ x: 34, y: 26, area: "宿の隣" });

/**
 * カフェ・オアシスで選べる行動。day はドバイの章内日。
 * 行けない日は選択肢に理由を添える（unavailable）。
 */
export function desertDailySpots(value, day) {
  const progress = desertProgress(value);
  const visit = desertCafeVisit(value, day), first = progress.talks === 0;
  const poor = DESERT_CAFE_PRICE > spendableMoney(value);
  const cafeWhy = !visit ? "今日はもう寄った。また明日" : poor ? `お金が足りない（${DESERT_CAFE_PRICE.toLocaleString("ja-JP")}円）` : "";
  const spots = [dailySpot({ ...CH4_CAFE, id: DESERT_SPOT_IDS.desk, place: "tour_desk", label: first ? "宿の隣のカフェ" : "カフェ・オアシス",
    theme: "store", glyph: "茶", preview: "bg_dubai_cafe_salim_day", cost: DESERT_CAFE_PRICE,
    menuLabel: `シーシャを吸う（${DESERT_CAFE_PRICE.toLocaleString("ja-JP")}円）`,
    desc: first ? "宿の隣のシーシャカフェ。表に砂漠ツアーのデスクがある。一台3,000円（約70ディルハム）。"
      : "ヌールの父の店。一台頼んで、ヌールと話す。一台3,000円（約70ディルハム）。",
    unavailable: cafeWhy, unavailableTag: !visit ? "また明日" : poor ? "お金が足りない" : "",
    hasNew: () => (visit?.kind === "story" || visit?.kind === "finale") && !poor })];
  if (progress.talks < DESERT_INVITE_STAGE) return spots;
  const status = desertOutingStatus(value, day);
  const best = desertRecords(value).best;
  const mastery = masteryLine(value, "desert");
  const tag = status.ok ? "" : status.why === "今日はもう砂丘へ行った" ? "今日はもう行った" : status.why.startsWith("お金") ? "お金が足りない" : "砂丘は昼だけ";
  spots.push(dailySpot({ id: DESERT_SPOT_IDS.dunes, place: "dunes", label: "ヌールと砂丘へ", area: "街の外の砂丘",
    theme: "park", glyph: "砂", preview: "bg_dubai_dunes_day",
    menuLabel: `サンドボード（${status.price ? `${status.price.toLocaleString("ja-JP")}円` : status.first && !status.invited ? "初回無料" : "無料"}）`,
    menuDetail: [
      status.invited ? "ヌールとの約束。滑ったあとは、夕日の砂丘へ。" : "サンドボードは昼の1コマを使います。",
      best ? `自己ベスト ${best.score.toLocaleString("ja-JP")}点／${best.rank}` : "",
      mastery,
    ].filter(Boolean).join("<br>"),
    desc: (status.invited ? "ヌールとの約束。滑ったあと、夕日の砂丘に少しだけ残る（ツアー代はいらない）。昼の行動を使う。"
      : status.first ? "サンドボードを教わる（初回は無料）。昼の行動を使う（滑り直しは何度でも）。"
      : `もう一度砂丘を滑る（ツアー代 6,000円・約140ディルハム）。昼の行動を使う。${best ? `自己ベスト ${best.score.toLocaleString("ja-JP")}点／${best.rank}。` : ""}`) + ` ${mastery}。`,
    unavailable: status.ok ? "" : status.why === "今日はもう砂丘へ行った" ? "今日はもう砂丘へ行った。また明日" : status.why.startsWith("お金") ? status.why : "砂丘へは昼に出かける",
    unavailableTag: tag, hasNew: () => status.ok && (status.first || status.invited) }));
  return spots;
}

/** カフェの看板から、解禁済みの行動を選べるようにまとめる。 */
export function oasisMapSpot(actions) {
  const cafe = actions.find(action => action.id !== DESERT_SPOT_IDS.dunes);
  const dunes = actions.find(action => action.id === DESERT_SPOT_IDS.dunes);
  if (!cafe && !dunes) return null;
  const entry = cafe || { ...dunes, ...CH5_CAFE, id: CH5_NOOR_DESK_ID, theme: "store", glyph: "茶", preview: "bg_dubai_cafe_salim_day" };
  const available = actions.some(action => !action.unavailable);
  return dailySpot({ ...entry, label: "カフェ・オアシス", place: "tour_desk", oasisActions: actions,
    destinationType: "cafe", cost: dunes ? 0 : entry.cost,
    desc: dunes ? "カフェ・オアシスで、今日の過ごし方を選ぶ。" : entry.desc,
    unavailable: available ? "" : entry.unavailable,
    unavailableTag: available ? "" : entry.unavailableTag,
    hasNew: () => actions.some(action => !action.unavailable && action.hasNew?.()),
  });
}

/** 地図で選んだ店と、記録に使う砂丘の行動を解決する。 */
export function desertDailySpotById(value, day, id) {
  const actions = desertDailySpots(value, day);
  const spot = id === DESERT_SPOT_IDS.desk ? oasisMapSpot(actions) : actions.find(entry => entry.id === id);
  return spot && !spot.unavailable ? spot : null;
}

// ---- 第5章のドバイ（chapters/ch5-dubai.js） -------------------------------------------------------------------------
// 2026-11-07 オーナー決定「第4章のラクダレース／砂丘を飛ばしたプレイヤーも、第5章側で前提を補ってルートに入れる」「ノールの告白は第5章でも可能にする」:
// 第5章でも、締めくくりを迎えるまではカフェ・オアシスに通える（会っていなければ第5章の出会いから。段階の会話・♥3の問い・♥5の締めくくりは
// 第4章と同じ順。好感度は第5章の通いの値）。締めくくりの後は、一台を頼まず昼の表のデスクで話せる。
// はじめは宿ではなくシェイクの屋敷に泊まるので「宿の隣」と書かず、第5章の地図（中庭の太陽 34,32・ラクダの店先 48,36）と重ならない所に置く。
// day は通算の日（第4章は章内の日 ≤14 で記録したので、第5章の通算の日は必ずそれより大きく、1日1回の判定は崩れない）。
const CH5_CAFE = Object.freeze({ x: 21, y: 67, area: "旧市街の通り" });
export const CH5_NOOR_DESK_ID = "ch5_dubai_noor_desk";
const CH5_CAFE_FIRST = Object.freeze({ label: "砂漠ツアーのカフェ",
  desc: `表に砂漠ツアーのデスクがあるシーシャカフェ。一台${DESERT_CAFE_PRICE.toLocaleString("ja-JP")}円（約70ディルハム）。` });
/** 第5章のカフェ・オアシスで選べる行動。締めくくりの後は昼に受付で話す。 */
export function desertChapterFiveSpots(value, day) {
  const spots = desertDailySpots(value, day);
  const dunes = spots.filter(entry => entry.id === DESERT_SPOT_IDS.dunes);
  if (value?.finales?.[DESERT_GUIDE]) {
    if (!desertDaytime(value) || !desertProgress(value).talks) return dunes;
    const available = !!desertCafeVisit(value, day);
    const desk = dailySpot({ ...CH5_CAFE, id: CH5_NOOR_DESK_ID, label: "ヌールと話す", theme: "store", glyph: "話", menuLabel: "受付でヌールと話す",
      preview: "bg_dubai_cafe_salim_day", desc: "カフェ・オアシスの表のツアーデスクでヌールと話す。1行動。",
      unavailable: available ? "" : "今日はもう寄った。また明日", unavailableTag: available ? "" : "また明日" });
    return [desk, ...dunes];
  }
  const cafe = spots.find(entry => entry.id === DESERT_SPOT_IDS.desk);
  return [Object.freeze({ ...cafe, ...CH5_CAFE, ...(desertProgress(value).talks === 0 ? CH5_CAFE_FIRST : {}) }), ...dunes];
}
/** 第5章で、第4章に通っていた人の最初の来店（再会の場面だけ・chapters/ch5-dubai.js）を今日の来店として数える（段階は進めない）。 */
export function completeDesertReunion(value, day) {
  const progress = desertProgress(value);
  if (!value?.flags || progress.talks === 0 || progress.lastTalkDay !== null && progress.lastTalkDay >= day) return false;
  write(value, { ...progress, lastTalkDay: day });
  return true;
}

