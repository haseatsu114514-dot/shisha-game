import { shareCatSouvenir } from "./tetsuko-souvenirs.js";
// よその店にふらっと居合わせる人（2026-11-02 オーナー「ひよりみたいに別スポットに現れるキャラを他にも作りたい。
// 他のライバルとかちょい役とかで」「女性ももう少し欲しい。あまり店を持っていない人がいい」）。
// ひよりの相席（daily/hiyori.js）と同じ形:
// - 時間帯ごとに、保存の種で「今いる人（一人まで）と店」を決める。LOAD・地図の描き直しで変わらない
// - 地図の店に顔を出す（spot-people.js）。会ったことのない人は「見知らぬ客」、台詞の名前は？？？
// - その店を訪ねて一服を終えた時だけ、短い会話を読む。代金・体力・能力は店の来店のまま（この会話では増やさない）
//   （第3章の話だけの外出・mukai の店番の後も会う。書き出しの「一服を終えると」だけ合わせる。#5659）
// - 読み終えた時だけ回数・好感度・その日の印を残す（中断・LOADでは残さない）
// - 出るのは時間帯の4回に1回ほど。よその店で誰かと話した日は（ひより・隣町からの客も含め）、その日はもう出ない
// - ひより・隣町からの客・つむぎ（tonari）・組長（MELTY PUFF）がいる店、今日もう行った店、閉まっている店には出ない
// 台詞は data/dialogue/roaming_guests.json。初回の後は _a から巡回する。
// 店を持つライバル（2026-11-28 オーナー「基本的にライバルは定休日とか早じまいした日とかにエンカウントする」
// 「最初からいるのわかるケースもあるしゲリラもあるし」「地域が1・2、3、4で分かれてるので現実的な範囲で」）:
// - 自分の店が休み（定休日・臨時休業）の日か、早じまいした夜にだけ、よその店に居合わせる（shop＝自分の店）
// - 早じまいの夜は、自分の店を「今夜は早じまい」で閉める（daily/spots.js の isEarlyClosed）。理由は会話の中で後から明かす
//   （台本の condition_type "roam_reason"。reason が "early"＝早じまい／"closed"＝店が休み）
// - 地図に顔を出す回と、入ってみるまで分からない回（hidden・ゲリラ）がある。私服のお忍びのみんとはいつもゲリラ
// - 出る人は章の地域の中だけ（第1・2章は地元と柚ヶ谷、第3章は東京）
import { state, save } from "../core/state.js";
import { DB } from "../core/data.js";
import { seeded } from "../core/util.js";
import { gainAffinity, visitAffinity } from "../core/stats.js";
import { readDialogues } from "../core/chapter-data.js";
import { play, isPlaying, hooks } from "../vn/engine.js";
import { on } from "../core/bus.js";
import { allSpots, bgRef, isUnlocked, isClosed, isClosedBase, isClosedDay, isTemporaryClosed, hasNewEvent, setEarlyClosure, naruRiftActive } from "./spots.js";
import { hiyoriShopLocation } from "./hiyori.js";
import { cityGuestVisit } from "./city-guests.js";
import { ryujiAtMeltyPuff, kuraudoGreetingDue } from "../core/ryuji-visit.js";
import { shisharkOpen } from "../core/affinity-stages.js";
import { chainVisitDue, playChainStage } from "../chapters/visit-chain-play.js";
import { recordChapterFiveTalk } from "../chapters/visit-chains.js";

/** 人ごとの、読み終えた回数（数）。台本の flag_count 条件で読める（第5章の博士の「記録」など）。 */
export const roamSeenFlag = id => `_roam_seen_${id}`;
export const ROAM_DAY_FLAG = "_roam_day"; // 人ごとの、最後に会った日（"章:日"）
/**
 * 一つの時間帯に、誰かがよその店に居合わせる割合（2026-11-02 オーナー「毎回誰かしらいるのもくどいので頻度を適度に」）。
 * 4回に1回ほど。さらに、その日によその店で誰かと話したら（ひより・隣町からの客も含む）、その日はもう出ない。
 */
export const ROAM_RATE = 0.25;
/** 店を持つライバルが、定休日でない夜に早じまいして出てくる割合（選ばれた時だけ。店は誰かが居合わせた夜にだけ閉まる） */
export const EARLY_CLOSE_RATE = 0.5;
/** 地図に顔を出さず、入ってみるまで分からない回（ゲリラ）の割合 */
export const GUERRILLA_RATE = 0.35;

// 一服できる店（ひよりと同じ。買い物だけの店・家・ジムは除く）
const shishaShop = spot => spot.kind === "rival" || spot.kind === "samechan" || spot.id === "c_station";
const ownShop = id => spot => spot.charId === id || spot.face === id;
const metStory = id => value => id === "tsumugi" ? !!(value.flags._met_tsumugi || value.story?.tsumugi > 0) : !!value.met?.[id];
// 東京（第3章の日常ループ）の、一服できる店（mukai・煙幕・Smoke & Glory・鉄の煙）。買い物・部屋・公園などは除く
const tokyoShop = spot => spot.region === "tokyo" && ["mukai", "enmaku", "steve", "volk"].includes(spot.place);
// 第2章の柚ヶ谷の店（chapters/ch2-preparation.js の PREPARATION_SPOTS）。地元の人も柚ヶ谷の人も、電車で行き来できる範囲として両方に出る
const shopOf = id => ({ naru: "naru", adam: "adam", minto: "minto", samechan: "shishark", ageha: "ch2_ageha", kumicho: "ch2_kumicho", kuraudo: "ch2_rei" })[id];
const elsewhere = id => spot => shishaShop(spot) && spot.id !== shopOf(id);
// 組長・クラウドが MELTY PUFF に初めて顔を出すのは、それぞれの挨拶の回（core/ryuji-visit.js）。その前は MELTY PUFF に居合わせない
const greetedAgeha = (id, flag) => (spot, value) => elsewhere(id)(spot) && (spot.id !== "ch2_ageha" || !!value?.flags?.[flag]);
// サメちゃんの名前（あだ名）を知る前は「？？？」なので出さない（core/data.js の displayName と同じ条件）
const samechanKnown = value => !!value.met?.samechan && !!(value.flags?._samechan_name_known || value.flags?._samechan_nickname_known
  || value.flags?._lime_contact_samechan || value.contacts?.includes("samechan") || value.limeRead?.includes("lime_naru_samechan_nickname"));

// 大会中のカフェは、路地裏の約束を済ませた後か、中心地の夜（昼は店番も選べる）。
const dubaiCafe = (spot, value) => spot.id === "ch4_dubai_cafe" && value.slot === 1
  || spot.id === "ch4_dubai_alley" && !!value.flags?._ch4?.read?.ch4_stranger_second;
const dubaiReturn = (spot, value) => value.flags?._ch2_region === "dubai" && spot.id === "ch5_dubai_alley";
const atHome = value => (value.flags?._ch2_region || "home") === "home";

/**
 * 居合わせる人。chapters＝出る章、at＝居合わせる店、ready＝出はじめる条件、
 * bond＝読み終えた時に好感度が上がる（その章の通いの小会話と同じ量。core/stats.js の visitAffinity("talk")）。
 * 審査員は会う前でも出る（名前は伏せる。台詞は met で分岐）。友人・ライバルは会ったことがある時だけ。
 */
export const ROAMERS = Object.freeze([
  { id: "uezono", chapters: [1, 2], at: spot => shishaShop(spot) || spot.id === "cafe", ready: () => true },
  { id: "dr_charcoal", chapters: [1, 2], at: shishaShop, ready: () => true },
  // 自分のチェーン（C.STATION）ではなく、地元の小さな店をお忍びで見る
  { id: "sensu", chapters: [1, 2], at: spot => shishaShop(spot) && spot.id !== "c_station", ready: () => true },
  { id: "adam", chapters: [1, 2], shop: "adam", at: spot => shishaShop(spot) && !ownShop("adam")(spot), ready: metStory("adam"), bond: true },
  // 店を持つライバル（第1・2章）。自分の店の休みの日か、早じまいの夜だけ。なるは昼なら行きつけの喫茶にもいる（第2章の決裂の後は修行に出ている）
  { id: "naru", chapters: [1, 2], shop: "naru", at: spot => elsewhere("naru")(spot) || spot.id === "cafe",
    ready: value => metStory("naru")(value) && !naruRiftActive(value), bond: true },
  // みんとは私服のお忍び（正体がつながった後だけ）。地図には出さない
  { id: "minto", chapters: [1, 2], shop: "minto", at: elsewhere("minto"), incognito: true,
    ready: value => metStory("minto")(value) && !!value.flags?._minto_identity_revealed, bond: true },
  // 居合わせの台詞は自分の店を開いた後の話なので、SHISHARKの開店（第2章の試煙会の次の日・#5293）から
  { id: "samechan", chapters: [2], shop: "shishark", at: elsewhere("samechan"), ready: value => samechanKnown(value) && shisharkOpen(value), bond: true },
  { id: "ageha", chapters: [2], shop: "ch2_ageha", at: elsewhere("ageha"), ready: metStory("ageha"), bond: true },
  { id: "kumicho", chapters: [2], shop: "ch2_kumicho",
    at: (spot, value, reason) => spot.id === "ch2_ageha" ? reason === "closed" && !!value.flags._ryuji_melty_greeting : elsewhere("kumicho")(spot),
    ready: value => metStory("kumicho")(value) && !ryujiAtMeltyPuff(value), bond: true },
  { id: "kuraudo", chapters: [2], shop: "ch2_rei", at: greetedAgeha("kuraudo", "_kuraudo_melty_greeting"), ready: metStory("kuraudo"), bond: true },
  { id: "rio", chapters: [1, 2], at: shishaShop, ready: metStory("rio"), bond: true },
  { id: "tsumugi", chapters: [1, 2], at: spot => shishaShop(spot) || spot.id === "cafe", ready: metStory("tsumugi"), bond: true },
  // 第3章の東京。店を持つライバル（ヴォルク・洞吹・スティーブ）は、自分の店の定休日か早じまいの夜だけ、東京のよその店に出る。
  // ましろちゃんは休日（働いている mukai には出ない）、エミルは全国大会で名前を知るまで伏せる（台詞は met で分岐）
  { id: "volk", chapters: [3], shop: "ch3_tokyo_volk", at: spot => tokyoShop(spot) && spot.place !== "volk", ready: metStory("volk"), bond: true },
  { id: "ayatori", chapters: [3], shop: "ch3_tokyo_enmaku", at: spot => tokyoShop(spot) && spot.place !== "enmaku", ready: metStory("ayatori"), bond: true },
  { id: "steve", chapters: [3], shop: "ch3_tokyo_steve", at: spot => tokyoShop(spot) && spot.place !== "steve", ready: metStory("steve"), bond: true },
  { id: "mashiro", chapters: [3], at: spot => tokyoShop(spot) && spot.place !== "mukai", ready: metStory("mashiro"), bond: true },
  { id: "emil", chapters: [3], at: tokyoShop, ready: () => true },
  // 世界大会の前後で会う四人。なるは和解後の口調で話し、地元編とは別に数える。
  { id: "naru", series: "dubai_naru", chapters: [4], at: dubaiCafe, ready: metStory("naru"), bond: true },
  { id: "da_silva", chapters: [4], shop: "ch4_dubai_festa", at: dubaiCafe,
    ready: value => !!value.flags?._ch4?.read?.ch4_festa, bond: true },
  { id: "master_hookah", chapters: [4], shop: "ch4_dubai_longlong", at: dubaiCafe, ready: metStory("master_hookah"), bond: true },
  { id: "naru", series: "dubai_naru", chapters: [5], shop: "naru",
    at: (spot, value) => spot.id === "adam" || spot.id === "c_station" || spot.id === "minto" && !!value.met?.minto,
    ready: value => atHome(value) && metStory("naru")(value), bond: true },
  // 帰国後の再訪。出張ブースはもうなく、太陽は休暇、王煙楼はシェイクを訪ねた折に立ち寄る。
  { id: "da_silva", chapters: [5], at: dubaiReturn, ready: metStory("da_silva"), bond: true },
  { id: "master_hookah", chapters: [5], at: dubaiReturn, ready: metStory("master_hookah"), bond: true },
  { id: "sheikh", chapters: [5], at: dubaiReturn, ready: metStory("sheikh"), bond: true },
  // 第5章の地元。ひよりは自分の店を持たないので、仕事帰りによその店に居合わせる（BLC08。第1・2章の相席 daily/hiyori.js の続き）。
  // tonari での再会（_hiyori_tonari_return_done）を読んだ後だけ。恋人でも友人でも読める会話にしてある。
  { id: "hiyori", chapters: [5], at: shishaShop, ready: value => value.slot === 1 && atHome(value) && metStory("hiyori")(value) && !!value.flags?._hiyori_tonari_return_done, bond: true },
  // mukai の看板猫。裏口で一度構った後は、公園やよその店の帰り道で見かけることがある（2026-11-02 オーナー「てつこは作って」）
  { id: "tetsuko", chapters: [3], at: spot => spot.region === "tokyo" && (spot.place === "park" || tokyoShop(spot) && spot.place !== "mukai"),
    ready: value => (value.flags?._ch3_outings?.tetsuko || 0) >= 1 },
].map(Object.freeze));
const chapterEntry = (id, value) => ROAMERS.find(entry => entry.id === id && entry.chapters.includes(value?.chapter));
const seriesOf = (id, value) => chapterEntry(id, value)?.series || id;

// 章ごとの、地図の外の店（第2章の柚ヶ谷など）。章のモジュールが登録する（循環importを避ける）
const extraSources = [];
export function addRoamerSpots(source) { if (!extraSources.includes(source)) extraSources.push(source); }
const chapterSpots = () => [...allSpots(), ...extraSources.flatMap(source => source() || [])];
// 店を持つ人の、自分の店（地図に出ていない日もある。東京のライバルの店は用のある日だけ地図に出る）。章のモジュールが登録する
const shopSources = [];
export function addRoamerShops(source) { if (!shopSources.includes(source)) shopSources.push(source); }

// 検査用: 店を訪ねる他の検査で会話の流れを変えないよう、browser の support.mjs が既定で "off" にする。
// 居合わせる人の検査（roamers.mjs）だけが外す。遊ぶ時は使わない。
const switchedOff = () => { try { return globalThis.localStorage?.getItem("suien_roamers") === "off"; } catch { return false; } };
const dayStamp = value => `${value.chapter}:${value.day}`;
// 第1章は、地図に慣れた4日目から（最初の数日は案内と本筋の顔合わせが続く）
const started = value => value.chapter !== 1 || value.day >= 4;
function roll(value, key) {
  let salt = 2166136261;
  for (const char of `roam:${value.chapter}:${value.day}:${value.slot}:${key}`) salt = Math.imul(salt ^ char.charCodeAt(0), 16777619) >>> 0;
  return seeded(value.seed, salt % 1000003);
}
const metToday = (value, id) => value.flags?.[ROAM_DAY_FLAG]?.[id] === dayStamp(value);
// 第3章の外出で今日もう会った人（書き手は chapters/ch3-outing-progress.js の OUTING_MET_DAY_FLAG・#5659）。
// 接客した直後に、同じ人が「こんな所で会うとは」と通常の在店客で重ねて出ないようにする。本人だけを外し、他の人はその日も出る。
const outingMetToday = (value, id) => value.flags?.["_ch3_outing_met_day"]?.[id] === dayStamp(value);
/** その日、よその店でもう誰かと話したか（居合わせる人・ひより・隣町からの客）。一日に一度までにする。 */
const guestMetToday = value => Object.values(value.flags?.[ROAM_DAY_FLAG] || {}).includes(dayStamp(value))
  || value.flags?._hiyori_encounter_day === dayStamp(value) || value.flags?._city_guest_day === dayStamp(value);
const bookedToday = (value, id) => {
  const invite = value.pendingInvite;
  return !!invite && invite.sender === id && (invite.day ?? value.day) === value.day;
};

/** ほかの客がいる店（ひより・隣町からの客・組長・つむぎ）。重ねて出さない。 */
function busySpots(value) {
  const busy = new Set(["tonari"]);
  try { const hiyori = hiyoriShopLocation(); if (hiyori) busy.add(hiyori); } catch {}
  try { const city = cityGuestVisit(); if (city?.spotId) busy.add(city.spotId); } catch {}
  if (ryujiAtMeltyPuff(value)) busy.add("ch2_ageha"); // 組長が MELTY PUFF に来ている時間帯
  if (kuraudoGreetingDue(value)) busy.add("ch2_ageha"); // クラウドが MELTY PUFF へ挨拶に来る回（#3468）
  return busy;
}

const ownShopSpot = (entry, spots) => entry.shop
  ? spots.find(spot => spot?.id === entry.shop) || shopSources.flatMap(source => source() || []).find(spot => spot?.id === entry.shop) || null : null;
/** 店の休みの日（定休日・臨時休業）か。営業時間外（喫茶の夜など）は休みに数えない。 */
const shopOff = (spot, value) => isClosedDay(spot, value) || isTemporaryClosed(spot);
/** 今夜その店を早じまいにしてよいか。新しい話（地図の「！」）・今日の約束・第1章の配達が待っている店は閉めない。 */
function earlyCloseAllowed(entry, spot, value, busy) {
  if (value.slot !== 1 || busy.has(spot.id) || roll(value, `early:${entry.id}`) >= EARLY_CLOSE_RATE) return false;
  if (!isUnlocked(spot) || isClosedBase(spot) || spot.unavailable) return false;
  const invite = value.pendingInvite;
  if (invite && (invite.day ?? value.day) === value.day) return false;
  const f = value.flags || {};
  if (value.chapter === 1 && ["minto", "adam"].includes(entry.id) && !f[`_delivery_${entry.id}_done`]
    && (f[`_delivery_${entry.id}_told`] || f[`_delivery_${entry.id}`] || f._delivery_batch_started)) return false;
  try { return !hasNewEvent(spot); } catch { return false; }
}
/** 店を持つ人が、今よその店に出られる理由。"closed"（店が休み）／"early"（早じまい）／"free"（店を持たない）／null（出られない）。 */
function offReason(entry, value, spots, busy) {
  if (!entry.shop) return "free";
  const spot = ownShopSpot(entry, spots);
  if (!spot) return null;
  if (shopOff(spot, value)) return "closed";
  return earlyCloseAllowed(entry, spot, value, busy) ? "early" : null;
}

// 早じまいの判定（spots.js の isClosed）が、この抽選の中でまた抽選を呼ばないようにする
let planning = false;
/**
 * 今の時間帯に、よその店に居合わせている人。{ id, spotId, reason, hidden, shopId? } か null。
 * reason: "closed"（自分の店が休み）／"early"（早じまい。shopId の店を今夜は閉める）／"free"（店を持たない人）。
 * hidden: 地図に顔を出さない回（ゲリラ）。入って一服した後に会う。
 * 地図・来店の前に同じ答えを返す（保存は変えない）。
 */
export function roamerPlan(value = state) {
  if (planning) return null;
  if (switchedOff() || !value?.flags || value.phase !== "daily" || value.slot > 1 || !Number.isFinite(value.seed) || !started(value)) return null;
  if (guestMetToday(value) || roll(value, "rate") >= ROAM_RATE) return null;
  planning = true;
  try {
    const people = ROAMERS.filter(entry => entry.chapters.includes(value.chapter) && entry.ready(value)
      && !metToday(value, entry.id) && !outingMetToday(value, entry.id) && !bookedToday(value, entry.id));
    if (!people.length) return null;
    const busy = busySpots(value);
    const spots = chapterSpots();
    const open = spots.filter(spot => spot && !busy.has(spot.id) && !spot.unavailable
      && value.visitedDay?.[spot.id] !== value.day && isUnlocked(spot) && !isClosed(spot));
    // 選ぶ順も保存の種で決める。最初の人が居られる店が無ければ次の人へ
    const order = people.map(entry => ({ entry, r: roll(value, `who:${entry.id}`) })).sort((a, b) => a.r - b.r || a.entry.id.localeCompare(b.entry.id));
    for (const { entry } of order) {
      const reason = offReason(entry, value, spots, busy);
      if (!reason) continue;
      const here = open.filter(spot => spot.id !== entry.shop && entry.at(spot, value, reason)).sort((a, b) => a.id.localeCompare(b.id));
      if (!here.length) continue;
      const spot = here[Math.floor(roll(value, `where:${entry.id}`) * here.length) % here.length];
      const hidden = !!entry.incognito || roll(value, "hidden") < GUERRILLA_RATE;
      return { id: entry.id, spotId: spot.id, reason, hidden, ...(reason === "early" ? { shopId: entry.shop } : {}) };
    }
    return null;
  } finally { planning = false; }
}

/** その店に今いる人（来店の前に取る答え。地図に出ないゲリラの回も含む）。いなければ null。 */
export function roamerAt(spot, value = state) {
  const plan = spot ? roamerPlan(value) : null;
  return plan && plan.spotId === spot.id ? plan : null;
}

/** 早じまいの記録（会った後も、その夜は店を閉めたままにする）。"章:日" と店の id。 */
export const ROAM_EARLY_FLAG = "_roam_early_closed";
const earlyClosedTonight = (spot, value = state) => {
  if (!spot || !value?.flags || value.slot < 1) return false;
  const kept = value.flags[ROAM_EARLY_FLAG];
  if (kept && kept.stamp === dayStamp(value) && kept.shopId === spot.id) return true;
  const plan = roamerPlan(value);
  return !!plan && plan.reason === "early" && plan.shopId === spot.id;
};
setEarlyClosure(spot => earlyClosedTonight(spot));

export const roamerCount = (id, value = state) => Number(value?.flags?.[roamSeenFlag(seriesOf(id, value))] || 0);
const REPEATS = ["a", "b", "c"];
const repeatKeys = id => id === "hiyori" ? [...REPEATS, "d", "e", "f", "g", "h"] : REPEATS;
/** 次に読む会話。初回を読んだ後は、人物ごとの小会話を順に読む。 */
export function roamerScene(id, value = state) {
  const n = roamerCount(id, value);
  const keys = repeatKeys(id);
  const key = n === 0 ? "first" : keys[(n - 1) % keys.length];
  return `roam_${seriesOf(id, value)}_${key}`;
}
export const ROAMER_SCENES = Object.freeze([...new Set(ROAMERS.flatMap(({ id, series = id }) =>
  ["first", ...repeatKeys(id)].map(key => `roam_${series}_${key}`)))]);

// 一服をしない行動（話だけ・店番）の後に会う時の言い回し（#5659）。台本は「店で一服を終えた後」に会う前提で書いてあるので、
// 行の頭の決まった言い回しだけを差し替える（来客・台詞の中身・回数は変えない）。lead は来店の結果の roamLead
// （第3章の外出の定義 ch3-outing-progress.js の roamLead と、mukai のシフト）。
const LEAD_WORDS = Object.freeze({ talk: "話", work: "店番" });
const LEAD_HEADS = Object.freeze(["一服を終えて顔を上げると、", "一服を終えると、", "一服の終わりごろ、"]);
const LEAD_LINES = Object.freeze({ "俺がホースを置くと、": "俺が顔を上げると、" });
const LEAD_WHOLE = Object.freeze({ "スティーブさんも、ここで一服ですか": "スティーブさんは、ここで一服ですか" });
export function roamerLeadText(text, lead) {
  const word = LEAD_WORDS[lead];
  if (!word || typeof text !== "string") return text;
  if (Object.hasOwn(LEAD_WHOLE, text)) return LEAD_WHOLE[text];
  const head = LEAD_HEADS.find(prefix => text.startsWith(prefix));
  if (head) return head.replace("一服", word) + text.slice(head.length);
  const line = Object.keys(LEAD_LINES).find(prefix => text.startsWith(prefix));
  return line ? LEAD_LINES[line] + text.slice(line.length) : text;
}

// いつもの来客会話の後でだけ、店主との短い掛け合いを一度読む。
// 各店のIDで照合する。店主が客として他の店にいる場合や、同じ街の別の店には出さない。
const GUEST_PAIRS = [
  { guest: "rio", shop: "minto", host: "minto" },
  { guest: "adam", shop: "naru", host: "naru" },
  { guest: "samechan", shop: "ch2_rei", host: "kuraudo" },
  { guest: "kuraudo", shop: "ch2_ageha", host: "ageha" },
  { guest: "volk", shop: "ch3_tokyo_steve", host: "steve" },
  { guest: "steve", shop: "ch3_tokyo_enmaku", host: "ayatori" },
];
async function guestPair(guest, shop, owner) {
  const pair = GUEST_PAIRS.find(p => p.guest === guest && p.shop === shop);
  if (!pair || !owner.met?.[guest] || !owner.met[pair.host]) return null;
  const key = guest + "_" + pair.host;
  const seen = roamSeenFlag("pair_" + key);
  if (owner.flags[seen]) return null;
  const id = "shop_guest_" + key;
  if (!DB.dialogues[id]?.lines?.length) {
    // 短い続きだけが読めないときも通常の会話は残し、次の来客時に再試行する。
    try { Object.assign(DB.dialogues, await readDialogues("shop_guest_pairs", [id])); }
    catch { return null; }
  }
  return { id, seen };
}

let loading = null, active = false;
async function loadScenes() {
  if (ROAMER_SCENES.every(id => DB.dialogues[id]?.lines?.length)) return;
  loading ||= readDialogues("roaming_guests", ROAMER_SCENES).then(found => { Object.assign(DB.dialogues, found); })
    .catch(error => { loading = null; throw error; });
  await loading;
}

/**
 * 店の一服を終えた後に、居合わせた人と話す。scheduled は来店の前に roamerAt で取った答え
 * （来店で「今日行った店」が変わっても、入る前に地図で見た人と会う）。読み終えたら true。
 * lead: 一服をしない行動の後（"talk"＝話だけ／"work"＝店番）。書き出しの言い回しだけを合わせる（roamerLeadText）。
 */
export async function meetRoamer(spot, scheduled, { bg, deferSave = false, lead = null } = {}) {
  if (!spot || !scheduled || scheduled.spotId !== spot.id || active || isPlaying()) return false;
  const owner = state;
  const entry = chapterEntry(scheduled.id, owner);
  if (!entry || !owner?.flags || metToday(owner, entry.id)) return false;
  // 途中でLOAD・タイトルへ戻ったら、会話を止めて何も残さない
  const controller = new AbortController();
  const unsubscribe = on("hud", () => { if (state !== owner) controller.abort(); });
  active = true;
  try {
    const chain = entry.id === "hiyori" ? await chainVisitDue("ch5_roam_hiyori", owner) : null;
    if (!chain) {
      try { await loadScenes(); } catch { return false; } // 来店は済んでいるので、読めない会話は出さない
    }
    if (state !== owner || controller.signal.aborted || isPlaying()) return false;
    const pair = chain ? null : await guestPair(entry.id, spot.id, owner);
    if (state !== owner || controller.signal.aborted || isPlaying()) return false;
    const scene = roamerScene(entry.id, owner);
    // てつこに会うのは一服を終えて店を出た帰り道。公園ではそのまま園内で会う。
    if (entry.id === "tetsuko") bg = bgRef(spot.place === "park" ? "bg_tokyo_park" : "bg_street");
    // 台本の「なぜここにいるのか」（condition_type "roam_reason"）。早じまい／店の休みで出し分ける
    const previousCondition = hooks.evalCondition;
    const reasonHook = line => line?.condition_type === "roam_reason"
      ? (scheduled.reason || "free") === (line.reason || "early") : previousCondition?.(line);
    const previousInterpolate = hooks.interpolate;
    const leadHook = LEAD_WORDS[lead] ? text => roamerLeadText(previousInterpolate ? previousInterpolate(text) : text, lead) : null;
    const read = async id => {
      hooks.evalCondition = reasonHook;
      if (leadHook) hooks.interpolate = leadHook;
      try {
        const result = await play(id, { ...(bg ? { bg } : {}), signal: controller.signal });
        return state === owner && !controller.signal.aborted && !!result && !result.cancelled;
      } finally {
        if (hooks.evalCondition === reasonHook) hooks.evalCondition = previousCondition;
        if (leadHook && hooks.interpolate === leadHook) hooks.interpolate = previousInterpolate;
      }
    };
    if (!await (chain ? playChainStage(chain, read) : read(scene))) return false;
    if (pair && !await read(pair.id)) return false;
    await shareCatSouvenir(entry.id, { bg, signal: controller.signal });
    if (state !== owner || controller.signal.aborted) return false;
    if (!chain) {
      if (pair) owner.flags[pair.seen] = true;
      owner.flags[roamSeenFlag(entry.series || entry.id)] = roamerCount(entry.id, owner) + 1;
      recordChapterFiveTalk(owner, scene);
    }
    owner.flags[ROAM_DAY_FLAG] = { ...(owner.flags[ROAM_DAY_FLAG] || {}), [entry.id]: dayStamp(owner) };
    // 早じまいして来た人と会った夜は、その店を閉めたままにする（会った後で店に行くと本人がいる、を防ぐ）
    if (scheduled.reason === "early" && scheduled.shopId) owner.flags[ROAM_EARLY_FLAG] = { stamp: dayStamp(owner), shopId: scheduled.shopId };
    if (entry.bond) gainAffinity(entry.id, visitAffinity("talk", owner));
    if (!deferSave) save();
    return true;
  } finally {
    active = false;
    unsubscribe();
    controller.abort();
  }
}
