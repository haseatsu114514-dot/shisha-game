import { shareCatSouvenir } from "../daily/tetsuko-souvenirs.js";
// 第5章の通い店（#2033 F）。第1・2章の物語の続きが流れる店は、第5章では帰国後の再会・締めくくりと通いの小会話で出す。
//   KEMURIYA（なる）: 第4章で再開した店（ch4_naru_dubai_3）。第2章の決裂の判定（naruRiftActive）は LIME・誘いでも
//     使うので変えず、第5章の地図だけこの通い店で出す（charId を持たせない＝臨時休業の判定に掛からない）。
//   C.STATION: 大会を運営するチェーン店。世界大会の後の、新しい王者としての来店。
//   Dr.fookah の2階（凛想・夜だけ）: 地図のピンは1階の店。来店の時に階を選ぶ（chapterFiveShowroom・BLC08）。
//   PEPPERMINT（みんと）・SHISHARK（サメちゃん）・MELTY PUFF（あげは・柚ヶ谷）: ヒロインの店。恋人でも友人でも
//     不自然にならない、店での会話にする（オーナー指定 2026-11-02）。恋人の好感度は店では深まらない（core/stats.js）。
//     関係を結ぶ途中の人（締めくくり前）は、帰国後の最初の小会話の後、元の店の来店で続きを読む（みんと・凛想・サメちゃん。
//     RMC02・2026-12-13 オーナー「みんな5章ラストまで恋愛受け入れは可能としたい」。下の relationshipVisitDue）。
//     あげはは同じ来店で、第5章の♥3の問いと帰り際の告白を読む（RMC03・ch3-romance-entry.js の agehaChapterFiveRomanceScene）。
// 代金・体力・能力は元の店の来店と同じ。好感度は第5章の通いの +5。台詞は data/dialogue/ch5_shops.json。
// 通い店でない常連（アダム・クラウド・神崎）の、第5章の最初の来店で一度だけ読む会話も、ここで同じ精算で出す（ch5-first-talks.js）。
import { state, timeOfDay, markMet } from "../core/state.js";
import { DB, loadConfessionDialogue, loadDeferredDialogues, sceneBg } from "../core/data.js";
import { setBg, toast } from "../core/ui.js";
import { playBgm } from "../core/audio.js";
import { play } from "../vn/engine.js";
import { readDialogues } from "../core/chapter-data.js";
import { addMoney, addStamina, earnStat, gainAffinity } from "../core/stats.js";
import { spendableMoney } from "../core/travel-budget.js";
import { SPOTS, CHAR_STAT, VISIT_BG, hasNewStory, isClosed, visitChar } from "../daily/spots.js";
import { spotFollowupDue } from "../daily/spot-encounters.js";
import { tsumugiAtTonari } from "../daily/tsumugi-schedule.js";
import { PREPARATION_SPOTS } from "./ch2-preparation.js";
import { samechanRelationshipDue, samechanSpot, visitSamechan } from "../daily/samechan.js";
import { receiveRioSample } from "../daily/shop.js";
import { finaleAtVisit, playFinale, playQuestionVisit } from "../daily/bonds.js";
import { AGEHA_CH5_QUESTION, agehaChapterFiveRomanceScene } from "./ch3-romance-entry.js";
import { consultLessons } from "../core/growth.js";
import { CH5_FIRST_TALKS, chapterFiveFirstTalkDue, chapterFiveFirstTalkSeenFlag } from "./ch5-first-talks.js";
import { chapterFiveTalkIds } from "./ch5-talks.js";
import { bondAfterNext, markBondAfterRead, loadBondAfterScenes } from "../core/bond-after.js";
import { hiyoriChapterFiveSeatOpen, hiyoriChapterFiveStep, playHiyoriChapterFiveStep, hiyoriChapterFiveSumiTalkDue, playHiyoriEvent } from "../daily/hiyori.js";
import { hiyoriAxeAffordable } from "../daily/hiyori-axe.js";
import { chainVisitDue, playChainStage } from "./visit-chain-play.js";
import { recordChapterFiveTalk } from "./visit-chains.js";

const TALKS_FLAG = "_ch5_shop_talks"; // 小会話の巡回の回数（店ごと）

// 地図のピン・定休日・代金・体力は元の店のまま。charId だけ外し、話し相手は talkWith に持つ。
const shop = (base, fields) => base ? Object.freeze({ ...base, charId: undefined, ch5Shop: true, ...fields }) : null;
const homeBase = id => SPOTS.find(spot => spot.id === id);
const talksOf = id => chapterFiveTalkIds(`ch5_${id}`);

export const CH5_SHOPS = Object.freeze([
  shop(homeBase("naru"), { talkWith: "naru", stat: CHAR_STAT.naru, bg: VISIT_BG.naru, affinity: 5,
    talks: talksOf("naru_shop"), desc: "なるの店。再開してから、前からの客が戻ってきた。" }),
  shop(homeBase("c_station"), { bg: "bg_c_station", talks: ["ch5_c_station", "ch5_c_station_b", "ch5_c_station_c"],
    desc: "大会を運営するチェーン店。世界大会の後は、少し落ち着かない。" }),
  shop(homeBase("minto"), { talkWith: "minto", stat: CHAR_STAT.minto, bg: VISIT_BG.minto, affinity: 5,
    needsMet: true, talks: talksOf("minto_shop"), desc: "みんとのコンセプトカフェ。今日も、ミントの香りがする。" }),
]);
// Dr.fookah の2階（凛想・夜だけ・BLC08）。地図のピンは1階の店のままで、来店の時に階を選ぶ（ch5-daily.js）。
// ほかのヒロインの店と同じ通いの小会話にする。締めくくり前の人だけ、第1・2章の続き（段階の会話・問い・締めくくり）を読む（RMC02）。代金はかからない。
const SHOWROOM_ID = "ch5_rio_showroom";
// extras: 通いの小会話の代わりに一度だけ読む、街の人同士の話（REL06）。after は先に読む通いの小会話の数、met は居合わせる人、
// seen は先に読んでおく extras（#3468 E案の仕入れ相談は、お茶の場面の続き）。lover はその人が恋人の時だけ（#4010）。相関の正本は brand/character_profiles.md「キャラ同士のつながり」。
const showroom = () => shop(homeBase("shop"), { id: SHOWROOM_ID, talkWith: "rio", stat: CHAR_STAT.rio, bg: VISIT_BG.rio, affinity: 5,
  needsMet: true, stamina: -14, talks: talksOf("rio_shop"), desc: "Dr.fookah の2階。夜は、凛想さんがショールームにいる。",
  extras: Object.freeze([Object.freeze({ scene: "ch5_rio_naru_tea", after: 1, met: "naru" }),
    Object.freeze({ scene: "ch5_rio_naru_order", after: 2, met: "naru", seen: "ch5_rio_naru_tea" })]) });
/** 今、Dr.fookah の2階へ上がれるか（凛想に会ったことがあり、夜）。上がれるならその通い店、無ければ null。 */
export function chapterFiveShowroom(value = state) {
  const entry = showroom();
  return value?.chapter === 5 && (value.slot || 0) >= 1 && known(value, entry) ? entry : null;
}
// SHISHARK は台本データ（samechan.json の spot）、MELTY PUFF は柚ヶ谷の店から作る（読み込み後に決まる）。
const samechanShop = () => shop(DB.samechan?.spot && { ...DB.samechan.spot, region: "home" }, {
  talkWith: "samechan", stat: "insight", bg: DB.samechan?.spot?.bg || "bg_shishark", affinity: 5,
  needsMet: true, talks: talksOf("samechan_shop"), desc: "海とサメがモチーフの店。サメちゃんと側近がいる。" });
const agehaShop = () => shop(PREPARATION_SPOTS.find(spot => spot.charId === "ageha"), {
  talkWith: "ageha", stat: "sense", bgUrl: PREPARATION_SPOTS.find(spot => spot.charId === "ageha")?.previewUrl, affinity: 5,
  needsMet: true, talks: talksOf("ageha_shop"), desc: "あげはの店。ギャルとオタクで、今日もにぎやか。",
  // 恋人のあげはの時だけの一度きりの場面（#4010。ほかの恋人の第3章の東京の合流に当たる）。lover は、その人が恋人の時だけ読む
  extras: Object.freeze([Object.freeze({ scene: "ch5_ageha_lover_two_hands", after: 1, lover: "ageha" }),
    Object.freeze({ scene: "ch5_ageha_lover_closing", after: 2, lover: "ageha", seen: "ch5_ageha_lover_two_hands" })]) });

const known = (value, entry) => !!entry && (!entry.needsMet || !!value?.met?.[entry.talkWith])
  && (!entry.requiresMet || !!value?.met?.[entry.requiresMet]);
/** 第5章の地元の地図に出す通い店（会ったことのある人の店だけ。C.STATION は第1章と同じく、なるに会ってから）。 */
export const chapterFiveShops = (value = state) => [...CH5_SHOPS, samechanShop()].filter(entry => known(value, entry));
/** 第5章の柚ヶ谷の地図に出す通い店（あげはの店）。 */
export const chapterFiveCityShops = (value = state) => [agehaShop()].filter(entry => known(value, entry));
const allShops = () => [...CH5_SHOPS, samechanShop(), agehaShop(), showroom()].filter(Boolean);
const extraSeenFlag = scene => `_talk_seen_${scene}`;
/** 通いの小会話の代わりに一度だけ読む話（extras）。読めるものが無ければ null。既読は来店の精算と一緒に付ける。 */
export function chapterFiveShopExtraDue(entry, value = state) {
  const talks = value?.flags?.[TALKS_FLAG]?.[entry?.id] || 0;
  return (entry?.extras || []).find(extra => talks >= (extra.after || 0) && !value.flags?.[extraSeenFlag(extra.scene)]
    && (!extra.met || !!value.met?.[extra.met]) && (!extra.seen || !!value.flags?.[extraSeenFlag(extra.seen)])
    && (!extra.lover || (value.lovers || []).includes(extra.lover) && !value.flags?._story_shuraba_unresolved)
    && !!DB.dialogues[extra.scene]?.lines?.length)?.scene || null;
}
/** spotById 用（地図の外から id で引く）。 */
export const chapterFiveShopById = id => allShops().find(entry => entry.id === id) || null;

/**
 * 最初の会話の後は、第5章の小会話に進む。EDEN で交流の段階や訪問の続きが読める時は従来の来店へ渡す。
 */
const REGULAR_TALKS = Object.fromEntries(Object.keys(CH5_FIRST_TALKS).map(id => [id, talksOf(`${id}_repeat`)]));
function regularShop(spot) {
  const id = spot?.charId;
  const talk = Object.hasOwn(CH5_FIRST_TALKS, id) ? CH5_FIRST_TALKS[id] : null;
  if (!talk || (spot.region || "home") !== talk.region) return null;
  const firstTalk = chapterFiveFirstTalkDue(id, state);
  if (!firstTalk && (!state.flags[chapterFiveFirstTalkSeenFlag(talk)] || !state.met?.[id] ||
    (id === "adam" && (hasNewStory(id) || spotFollowupDue(id, state, DB.dialogues))))) return null;
  return Object.freeze({ ...spot, talkWith: id, stat: talk.stat, affinity: 5, talks: REGULAR_TALKS[id], firstTalk, regular: talk,
    ...(spot.previewUrl ? { bgUrl: spot.previewUrl } : { bg: VISIT_BG[id] }) });
}

// 台本ファイルごとに、要る場面だけを読み込む（失敗したら次の来店で読み直す）。readDialogues はファイルの全場面を返すが、
// 第2章の台本（ch2_kumicho）の段階会話などは第5章の DB に入れない（来店の判定が台本の有無を見るため）。
const loading = new Map();
function loadScenes(file, scenes) {
  if (scenes.every(id => DB.dialogues[id]?.lines?.length)) return Promise.resolve();
  const key = `${file}:${scenes.join(",")}`;
  if (!loading.has(key)) loading.set(key, readDialogues(file, scenes)
    .then(found => { for (const id of scenes) DB.dialogues[id] = found[id]; })
    .catch(error => { loading.delete(key); throw error; }));
  return loading.get(key);
}
async function loadShopScenes(entry) {
  const firstTalks = Object.values(CH5_FIRST_TALKS);
  await loadScenes("ch5_shops", [...allShops().flatMap(shop => [...shop.talks, ...(shop.extras || []).map(extra => extra.scene)]),
    AGEHA_CH5_QUESTION, "ch5_ageha_first_lesson", "ch5_kuraudo_next_live",
    ...Object.values(REGULAR_TALKS).flat(),
    ...firstTalks.filter(talk => talk.file === "ch5_shops").map(talk => talk.scene)]);
  const talk = entry.firstTalk;
  if (talk && talk.file !== "ch5_shops") {
    const scenes = [talk.scene];
    if (talk.scene === "ch2_kumicho_after_ch2") scenes.push("ch5_kumicho_usual");
    await loadScenes(talk.file, scenes);
  }
}

// 自主来店を終えた印（daily/spots.js の visitRival と同じ）。visitChar で来店回数を記録したときはこの印のみ。
function markHomeVisit(id) {
  state.flags[`_spot_guide_${id}`] = true;
}

/** 元の店と同じ来店回数・印。 */
function recordRegularVisit(entry) {
  const id = entry.talkWith;
  if (entry.firstTalk) state.flags[chapterFiveFirstTalkSeenFlag(entry.firstTalk)] = true;
  state.visits[id] = (state.visits[id] || 0) + 1;
  if (entry.regular.region === "widehanga") {
    // 柚ヶ谷の通い訪問の回数（ch2-preparation.js の小会話の巡回）にも数える
    const regular = state.flags._ch2_talks ||= {};
    regular[id] = (regular[id] || 0) + 1;
  } else markHomeVisit(id);
}

const homeFinaleDue = entry => !entry.firstTalk && ["naru", "kumicho", "kuraudo"].includes(entry.talkWith)
  && finaleAtVisit(entry.talkWith);

// 帰国後の「おかえり」（第5章の最初の通いの小会話）を聞いたら、関係を結ぶ途中の人だけ、元の店の来店で未読の続きに戻る
// （段階の会話・♥3の問い・締めくくり）。みんとの名前を聞く私的な約束と締めくくりは、引き続きLIMEで会う。
// 凛想（2階のショールーム）とサメちゃん（SHISHARK）も同じ（RMC02・2026-12-13 オーナー「みんな5章ラストまで恋愛受け入れは可能としたい」）。
// あげは（MELTY PUFF）は第2章の店の話を第5章では読まず、第5章の♥3の問いと告白だけを読む（RMC03）。告白は締めくくりの有無に
// よらない（第3章と同じく、♥3の答えと♥5で決まる）ので、締めくくりを読んだ保存も対象にする。
const RELATIONSHIP_VISITS = Object.freeze({
  minto: () => hasNewStory("minto"),
  rio: () => hasNewStory("rio"),
  samechan: () => !!samechanRelationshipDue(),
  ageha: () => !!agehaChapterFiveRomanceScene(state),
});
const relationshipVisitDue = entry => {
  const id = entry?.talkWith || "";
  return Object.hasOwn(RELATIONSHIP_VISITS, id) && (id === "ageha" || !state.finales?.[id])
    && !state.lovers?.includes(id) && RELATIONSHIP_VISITS[id]();
};

/** 地図と来店で同じ店・話し相手を見る。後日談を読み切った後の繰り返しに印は付けない。 */
export function chapterFiveShopHasNew(spot) {
  if (state?.chapter !== 5 || !spot) return false;
  const entry = spot.id === "shop" ? chapterFiveShowroom() : spot.ch5Shop ? spot : regularShop(spot);
  if (!entry) return false;
  if (relationshipVisitDue(entry)) return true;
  if (entry.talkWith === "naru" && !state.flags[TALKS_FLAG]?.naru && !state.finales?.naru) return true;
  return !!entry.firstTalk || homeFinaleDue(entry) || !!chapterFiveShopExtraDue(entry)
    || bondAfterNext(state, entry.talkWith)?.kind === "story";
}

const unused = { used: false, exerted: false };

/** 通い店の来店。対象外は null（日常ループの通常の処理へ）。中断・LOADでは代金・体力・回数を残さない。 */
export async function performChapterFiveShop(spot, { staminaGuard } = {}) {
  if (state?.chapter !== 5) return null;
  const entry = spot?.ch5Shop ? chapterFiveShopById(spot.id) : regularShop(spot);
  if (!entry) return null;
  const owner = state;
  try { await loadShopScenes(entry); } catch {
    toast("会話を読み込めませんでした。代金と行動は使っていません。地図からもう一度選べます");
    return unused;
  }
  if (state !== owner) return unused;
  if (entry.regular && isClosed(spot)) return unused;
  if ((entry.cost || 0) > spendableMoney(state)) {
    toast("お金が足りない", { se: "error" });
    return unused;
  }
  if (staminaGuard && !(await staminaGuard(entry.stamina))) return unused;
  if (state !== owner) return unused;
  if (relationshipVisitDue(entry) && state.flags[TALKS_FLAG]?.[entry.id] > 0) return relationshipVisit(entry, owner);
  if (homeFinaleDue(entry)) {
    const bg = entry.bgUrl || sceneBg(entry.bg, timeOfDay()).url;
    await setBg(bg);
    if (state !== owner || !await playFinale(entry.talkWith, { bg, deferSave: true }) || state !== owner) return unused;
    // 通常の一台と同じ精算。贈り物と個別の能力は締めくくりで付くので重ねない。
    if (entry.cost) addMoney(-entry.cost, { shishaShop: true });
    addStamina(entry.stamina || -16);
    if (entry.regular) recordRegularVisit(entry);
    return { used: true, exerted: true };
  }
  const talkCount = state.flags[TALKS_FLAG]?.[entry.id] || 0;
  const extra = entry.firstTalk ? null : chapterFiveShopExtraDue(entry, state);
  // ♥5の締めくくりの後（#3693）: 通いの小会話の代わりに、その人の♥5後の場面（5本）を一度ずつ（core/bond-after.js）。
  // 5本を読み終えた後は、短い汎用ではなく第5章の通いの小会話を巡回する（第5章の店の様子を残すため）。台本を読めなければ小会話のまま。
  let after = !entry.firstTalk && !extra && entry.talkWith ? bondAfterNext(state, entry.talkWith) : null;
  if (after?.kind !== "story") after = null;
  if (after) {
    try { await loadBondAfterScenes(DB); } catch { after = null; }
    if (state !== owner) return unused;
  }
  const chain = !entry.firstTalk && !extra && !after ? await chainVisitDue(entry.id, owner) : null;
  if (state !== owner) return unused;
  const scene = entry.firstTalk ? entry.firstTalk.scene : extra || after?.scene || entry.talks[talkCount % entry.talks.length];
  if (entry.bgUrl) await setBg(entry.bgUrl);
  else {
    const { url, tint } = sceneBg(entry.bg, timeOfDay());
    await setBg(url, { tint });
  }
  if (state !== owner) return unused;
  if (entry.regular && !entry.firstTalk && !extra && !after && !chain) {
    if (entry.talkWith === "adam") playBgm("bgm_rival_shop");
    const welcome = `venue_${entry.talkWith}_${timeOfDay()}`;
    if (DB.dialogues[welcome]?.lines?.length && !await readShopScene(owner, welcome)) return unused;
  }
  // 1コマと体力を使う来店の本編だけを完読報酬の対象にする。挨拶や同じ来店の追話では重ねない。
  if (!await readShopScene(owner, scene, chain, { growthScene: true })) return unused;
  // 初回来店の続きと、あげはの練習（小会話の最初の一巡だけ）。最後まで読んでから、まとめて一回の来店にする。
  if (!chain) {
    const followup = scene === "ch5_kuraudo_shop" && owner.flags._talk_seen_ch3_prep_kuraudo_live ? "ch5_kuraudo_next_live"
      : scene === "ch2_kumicho_after_ch2" && owner.flags._ch2_read_ch2_kumicho_fifth ? "ch5_kumicho_usual"
      : scene === "ch5_ageha_shop_c" && talkCount < entry.talks.length ? "ch5_ageha_first_lesson" : null;
    if (followup && !await readShopScene(owner, followup)) return unused;
  }
  if (entry.cost) addMoney(-entry.cost, { shishaShop: true });
  addStamina(entry.stamina || -16);
  if (entry.regular) recordRegularVisit(entry);
  if (extra) state.flags[extraSeenFlag(extra)] = true; // 通いの小会話の巡回は進めない（次はいつもの続きから）
  else if (after) markBondAfterRead(state, entry.talkWith, after); // 同じく、巡回は進めない
  else if (!entry.firstTalk && !chain) recordShopTalk(owner, entry.id, scene, talkCount);
  if (entry.talkWith) { gainAffinity(entry.talkWith, entry.affinity || 5); markMet(entry.talkWith); }
  if (entry.stat) earnStat(entry.stat, 4);
  // 心得の盤の授業（SPEC 2.6・SBD61）: 通い店で会った人に、灯した授業があれば相談する（なる・みんと・サメちゃん・あげは。
  // 一度だけの会話を読んだアダム・クラウド・神崎も、いつもの来店と同じく相談する）
  if (entry.talkWith && state === owner) await consultLessons(entry.talkWith, { bg: entry.bgUrl || sceneBg(entry.bg, timeOfDay()).url });
  return { used: true, exerted: true };
}

/** 関係の続きを元の店の来店で読む。読了・好感度・能力は元の来店（visitChar・visitSamechan）が記録し、通いの巡回は進めない。 */
async function relationshipVisit(entry, owner) {
  const id = entry.talkWith;
  if (id === "ageha") return agehaRomanceVisit(entry, owner);
  if (id === "samechan") {
    // SHISHARK の来店（daily/samechan.js）が代金・体力・好感度・既読をまとめて精算する
    if (!await visitSamechan(samechanSpot()) || state !== owner) return unused;
  } else {
    if (id === "minto") playBgm("bgm_rival_shop");
    if (!await visitChar(id) || state !== owner) return unused;
    if (entry.cost) addMoney(-entry.cost, { shishaShop: true });
    addStamina(entry.stamina);
    if (id === "rio") receiveRioSample();
  }
  markHomeVisit(id);
  await consultLessons(id, { bg: entry.bgUrl || sceneBg(entry.bg, timeOfDay()).url });
  return { used: true, exerted: true };
}

/**
 * あげはの第5章の恋愛の入口（RMC03）。♥3の問いは店の中で、告白は帰り際の店の裏で（第3章の告白と同じ台本。台本が大会の章で
 * 「再会の翌日」と「世界大会の後」の入りを分ける）。返事は会話の入口の処理（daily/romance.js の onDialogueEnter）が確定する。
 * 精算はいつもの通いと同じで、小会話の巡回は進めない。中断・LOADでは代金・体力を残さない（問いと返事は、答えた時点で記録される）。
 */
async function agehaRomanceVisit(entry, owner) {
  const scene = agehaChapterFiveRomanceScene(state);
  const shopBg = entry.bgUrl || sceneBg(entry.bg, timeOfDay()).url;
  if (scene === AGEHA_CH5_QUESTION) {
    await setBg(shopBg);
    if (state !== owner || !await playQuestionVisit("ageha", { bg: shopBg, deferSave: true }) || state !== owner) return unused;
  } else {
    try { await loadConfessionDialogue(); } catch {
      toast("会話を読み込めませんでした。代金と行動は使っていません。地図からもう一度選べます");
      return unused;
    }
    if (state !== owner || agehaChapterFiveRomanceScene(state) !== scene || !DB.dialogues[scene]?.lines?.length) return unused;
    const result = await play(scene, { bg: sceneBg("bg_street_night", "night").url, romanceWarningGuilt: true, growthScene: true });
    if (state !== owner || !result || result.cancelled) return unused;
  }
  if (entry.cost) addMoney(-entry.cost, { shishaShop: true });
  addStamina(entry.stamina || -16);
  gainAffinity("ageha", entry.affinity || 5);
  markMet("ageha");
  if (entry.stat) earnStat(entry.stat, 4);
  if (state === owner) await consultLessons("ageha", { bg: shopBg });
  return { used: true, exerted: true };
}

async function readShopScene(owner, scene, chain, options) {
  const read = async id => {
    const result = await play(id, options);
    return state === owner && !!result && !result.cancelled;
  };
  return chain ? playChainStage(chain, read) : read(scene);
}

function recordShopTalk(owner, place, scene, count) {
  (owner.flags[TALKS_FLAG] ||= {})[place] = count + 1;
  recordChapterFiveTalk(owner, scene);
}

function wangPhoneAfter(value) {
  const next = bondAfterNext(value, "master_hookah");
  return next?.kind === "story" ? next : null;
}

const TONARI_TALKS = [
  // ひよりに会った後、まだスミさんに話していなければ、その話（昔のひよりと伝言）を先に読む（RMC06。第1・2章はtonariの次の対面で読む）
  { id: "ch5_tonari_sumi", label: "スミさんと話す", available: () => true, hasNew: (value = state) => hiyoriChapterFiveSumiTalkDue(value) },
  { id: "ch5_tonari_tsumugi", label: "つむぎと話す", available: tsumugiAtTonari },
  // 仕事帰りの相席。第1・2章の店で読んだところから続きを読み、5本の後は短い雑談に戻る。
  // 締めくくり前なら、tonariでの再会の後の続き（斧投げ・仕事の相談・♥3の問い・♥4・♥5・締めくくり）を一本ずつ読む（RMC04・daily/hiyori.js）
  { id: "ch5_tonari_hiyori", label: "ひよりと相席する",
    available: value => hiyoriChapterFiveSeatOpen(value) && (!!bondAfterNext(value, "hiyori") || value === state && !!hiyoriChapterFiveStep()),
    hasNew: (value = state) => bondAfterNext(value, "hiyori")?.kind === "story" || value === state && !!hiyoriChapterFiveStep() },
  { id: "ch5_tonari_master_hookah", label: "王煙楼に電話する",
    hasNew: (value = state) => !!wangPhoneAfter(value), available: value => value.inbox?.some(item =>
      (item.originId || item.msg?.origin_id || item.id) === "lime_wang_tonari_visit" && item.completed) },
];

export function chapterFiveTonariTalks(value = state) {
  return value?.chapter === 5 ? TONARI_TALKS.filter(entry => entry.available(value)) : [];
}

/**
 * 締めくくり前のひよりとの相席（RMC04）。読み終えた段階だけ進行に数える。1行動で体力は使わない（いつもの相席と同じ）。
 * 斧投げの夜だけは、第1・2章の「ひよりと斧投げへ」と同じく参加費3000円と体力を使い、時間帯も斧投げの処理が進める。
 */
async function hiyoriSeat(owner, entry, { staminaGuard = null } = {}) {
  const axe = hiyoriChapterFiveStep() === "axe_reveal";
  if (axe && !hiyoriAxeAffordable()) {
    toast("斧投げには、参加費3000円と体力が要る");
    return unused;
  }
  if (axe && staminaGuard && !await staminaGuard(-10)) return unused;
  try { await loadDeferredDialogues(); } catch {
    toast("会話を読み込めませんでした。地図からもう一度選べます");
    return unused;
  }
  if (state !== owner || !entry.available(owner)) return unused;
  const { url, tint } = sceneBg("bg_tonari_inside", timeOfDay());
  await setBg(url, { tint });
  if (state !== owner || !await playHiyoriChapterFiveStep() || state !== owner) return unused;
  owner.flags._hiyori_encounter_day = `5:${owner.day}`;
  return axe ? { used: true, exerted: true, slotsUsed: 0 } : { used: true, exerted: false };
}

/**
 * ひよりに会った後のスミさんの話（RMC06）。いつものスミさんとの会話と同じく1行動で、体力は使わない。巡回は進めない。
 * 読み終えると、地元の夜の店でひよりと相席できるようになる（daily/hiyori.js の hiyoriShopLocation）。
 */
async function hiyoriSumiTalk(owner) {
  try { await loadDeferredDialogues(); } catch {
    toast("会話を読み込めませんでした。地図からもう一度選べます");
    return unused;
  }
  if (state !== owner || !hiyoriChapterFiveSumiTalkDue(owner)) return unused;
  const { url, tint } = sceneBg("bg_tonari_inside", timeOfDay());
  await setBg(url, { tint });
  if (state !== owner || !await playHiyoriEvent("sumi_message") || state !== owner) return unused;
  return { used: true, exerted: false };
}

/** @param opts.staminaGuard 体力の確認（calendar.js の行き先の処理と同じ。斧投げの夜だけ使う） */
export async function performChapterFiveTonariTalk(id, opts = {}) {
  const owner = state;
  const entry = TONARI_TALKS.find(talk => talk.id === id);
  if (!entry) return null;
  if (owner?.chapter !== 5 || !entry.available(owner)) return unused;
  if (id === "ch5_tonari_hiyori" && hiyoriChapterFiveStep()) return hiyoriSeat(owner, entry, opts);
  if (id === "ch5_tonari_sumi" && hiyoriChapterFiveSumiTalkDue(owner)) return hiyoriSumiTalk(owner);
  if (id === "ch5_tonari_hiyori") {
    const next = bondAfterNext(owner, "hiyori");
    try { await loadBondAfterScenes(DB); } catch {
      toast("会話を読み込めませんでした。地図からもう一度選べます");
      return unused;
    }
    if (state !== owner || !entry.available(owner)) return unused;
    const { url, tint } = sceneBg("bg_tonari_inside", timeOfDay());
    await setBg(url, { tint });
    if (state !== owner || !await readShopScene(owner, next.scene, null)) return unused;
    markBondAfterRead(owner, "hiyori", next);
    owner.flags._hiyori_encounter_day = `5:${owner.day}`;
    return { used: true, exerted: false };
  }
  const topics = chapterFiveTalkIds(id);
  const count = owner.flags[TALKS_FLAG]?.[id] || 0;
  // 龍々水煙館で読み残した話だけ電話用の稿で続ける。既読は店と共有し、通常の電話の回数は進めない。
  const after = id === "ch5_tonari_master_hookah" ? wangPhoneAfter(owner) : null;
  const scene = after ? after.scene.replace("bond_after_", "ch5_phone_") : topics[count % topics.length];
  const chain = after ? null : await chainVisitDue(id, owner);
  if (!chain) {
    try { await loadScenes("ch5_shops", after ? [scene] : topics); } catch {
      toast("会話を読み込めませんでした。地図からもう一度選べます");
      return unused;
    }
  }
  if (state !== owner) return unused;
  const { url, tint } = sceneBg("bg_tonari_inside", timeOfDay());
  await setBg(url, { tint });
  if (state !== owner) return unused;
  if (!await readShopScene(owner, scene, chain)) return unused;
  const who = { ch5_tonari_sumi: "sumi", ch5_tonari_tsumugi: "tsumugi" }[id];
  if (who) await shareCatSouvenir(who, { bg: url });
  if (state !== owner) return unused;
  if (after) markBondAfterRead(owner, "master_hookah", after);
  else if (!chain) recordShopTalk(owner, id, scene, count);
  return { used: true, exerted: false };
}
