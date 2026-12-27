import { shareCatSouvenir } from "./tetsuko-souvenirs.js";
// 交友の締めくくり（好感度MAXイベント）・途中の恋愛／友情の質問・マウスピースの贈呈（HF04〜HF06）。
// 文面の正本: data/dialogue/ch1_bonds.json（質問・締めくくり）、贈り物: core/tool-skins.js、同封する葉: data/equipment.json（gift）、
// 私的な約束の誘い: data/lime_messages.json（delivery: "bond_finale"・ここで日付つきに複製して届ける）。
//
// - 固有会話を全部読み、好感度MAX（恋人を含む）になった相手は、次に会うと締めくくりの場面になる。
//   MAXだけを理由に前半の固有会話は飛ばさない。締めくくりは一度だけで、終わりにマウスピースのスキンを1本受け取る（以前の専用ハガルは新規には贈らない）。
// - 恋愛対象には途中で人物ごとの質問がある（choice.romance＝隠し恋愛値・選択肢 id ごとに一度だけ数える）。
//   友情寄りに答えた相手は、締めくくりも友情の着地になり告白は起きない。答えた質問がすべて恋愛寄りで、
//   締めくくりの最後の質問でも恋愛を選んだ相手だけが恋愛ルートに入り、告白を予約する（再生時も romance.js で確かめる）。
//   旧セーブで読み終えていた質問は推測で埋めない（答えていない質問は数えないだけ）。
// - 友情ルートでも締めくくりの場面と贈り物は同じだけ受け取れる。
// - 友人になった後（友情の締めくくり・告白で友達のまま）は、たまにシーシャのお誘いか雑談のLIMEが届く（HF09）。
//   文面と間隔は remake/data/friends.json。友人のLIMEは全員あわせて数日に1通、お誘いは全員あわせて週に1回ほど、
//   物語・恋人の誘いと同じ朝には重ねない（スミさんのバイトの誘いとは重なってよい）。恋人と告白待ちの相手には届かない。
import { DB, callName, loadConfessionDialogue } from "../core/data.js";
import { state, save } from "../core/state.js";
import { affinityLevel, AFFINITY_GATE_CHOICES, releaseAffinity } from "../core/stats.js";
import { AGEHA_AFFINITY_VISITS, questionComplete, questionDoneKey, CH2_VISIT_STORIES, ch2VisitStoriesDone, mashiroScenesRead, samechanHeartEventsDone } from "../core/affinity-stages.js";
import { emit } from "../core/bus.js";
import { friendFinaleReached } from "../core/bond-after.js";
import { chapterFeatureEnabled } from "../core/chapter-features.js";
import { play } from "../vn/engine.js";
import { BOND_MOUTHPIECES, claimSkin, ownsBondGift, ownsBondPair } from "../core/tool-skins.js";
import { giftOpen } from "../core/scene-motions.js";
import { isLover, romanceRouteOpen } from "./romance.js";
import { invitationReminderMessages } from "./invitations.js";
import { VISIT_SEQ, storyCount, hasContact } from "./spots.js";
import { hiyoriRoute, hiyoriStoriesDone, hiyoriFinaleReady } from "../core/hiyori-route.js";
import { noorBoardLines, noorStoriesDone } from "../chapters/ch4-desert-progress.js";
import { longlongStoriesDone } from "../chapters/ch4-longlong.js";
import { DUBAI_BOND_FINALES, dubaiBondStoriesDone } from "../chapters/dubai-bonds.js";
// #2090: 第2章の対峙（決裂・休業）以降か。spots.js の naruRiftActive と同じ条件（試験の依存を増やさないため写し）
const naruRiftActive = (save) => (save?.chapter || 1) >= 2 && !!(save?.flags?._ch2_read_ch2_naru_confrontation
  || save?.flags?._ch2_night_11_done || save?.flags?._ch2_naru_listened || save?.flags?._ch2_naru_hurt);

/**
 * 締めくくり（好感度MAXイベント）。gift=贈り主・同封の葉と旧セーブの対応ID（equipment.json）、question=最後の質問の選択肢 id。
 * night=閉店後の場面（夜の訪問でだけ始まる）。invite=店ではなく私的な約束（LIMEの誘い）で会う
 */
export const BOND_FINALES = {
  sumi: { dialogue: "ch1_sumi_bond_finale", gift: "suyaki_sumi", night: true },
  naru: { dialogue: "ch1_naru_bond_finale", homeDialogue: "ch5_naru_bond_finale", gift: "suyaki_naru" },
  adam: { dialogue: "ch1_adam_bond_finale", gift: "suyaki_adam" },
  tsumugi: { dialogue: "ch1_tsumugi_bond_finale", gift: "suyaki_tsumugi", night: true, question: "bond_q2_tsumugi" },
  minto: { dialogue: "ch1_minto_bond_finale", gift: "suyaki_minto", invite: "lime_minto_bond_finale", question: "bond_q2_minto" },
  rio: { dialogue: "ch1_rio_bond_finale", gift: "suyaki_rio", question: "bond_q2_rio" },
  // 第2章の店（柚ヶ谷）で会う。訪問列（CH2_VISIT_STORIES）を読み終えた♥5の次の来店で一度だけ（#2027）
  kumicho: { dialogue: "ch2_kumicho_bond_finale", homeDialogue: "ch5_kumicho_bond_finale", gift: "suyaki_kumicho" },
  kuraudo: { dialogue: "ch2_kuraudo_bond_finale", homeDialogue: "ch5_kuraudo_bond_finale", gift: "suyaki_rei" },
  samechan: { dialogue: "samechan_bond_finale", gift: "suyaki_samechan", night: true, question: "bond_q2_samechan" },
  // あげは（#2023）: 第2章のMELTY PUFFで。方向は♥3の答え（bond_q1_ageha）だけで決まり、最後の質問は置かない。
  // 告白は日常の予約ではなく、第3章の帰郷後に ch3-romance-entry.js が出す（laterConfession）。
  ageha: { dialogue: "ch2_ageha_bond_finale", gift: "suyaki_ageha", laterConfession: true },
  // ましろ（#2022）: 第3章の場面カードから（chapters/ch3.js）。告白は寄り道 confession_mashiro（#1930・IR20）が担うので予約しない。
  // 第5章の東京では、mukai に客として入ると、問い・締めくくり・告白を順に読む（RMC05・chapters/ch5-tokyo.js）。
  mashiro: { dialogue: "ch3_mashiro_bond_finale", gift: "suyaki_mashiro", question: "bond_q2_mashiro", ownConfession: true },
  // 洞吹（#2028）: 第3章の煙幕への来店（ch3-tokyo-daily.js）・旧行程の場面カード（chapters/ch3.js）・
  // 大会後の寄り道（ch3-aftermath.js）から。恋愛対象外なので友情の着地だけ。条件はほかの人物と同じ♥5（IR22）。
  // 煙幕には何度でも通えて♥5に届く（AFB02・#2347）ので、仮の♥1（#2281）は外した。
  ayatori: { dialogue: "ch3_ayatori_bond_finale", tokyoDialogue: "ch5_ayatori_bond_finale", gift: "suyaki_saku" },
  // ヌール（DSR20）: 第4章ドバイのカフェ・オアシスで（chapters/ch4-desert.js）。店の段階の会話と♥3の問いを読んだ♥5で一度だけ。
  // 告白は次の砂丘（ツアー代なし）の夕日の場面 confession_noor が担うので、夜の帰り道には予約しない。
  noor: { dialogue: "ch4_noor_bond_finale", gift: "suyaki_noor", question: "bond_q2_noor", ownConfession: true },
  // スティーブ（#2028）: 洞吹と同じく第3章の東京で、Smoke & Glory への来店（ch3-tokyo-daily.js）・旧行程の場面カード
  // （chapters/ch3.js）・大会後の寄り道（ch3-aftermath.js）から。恋愛対象外なので友情の着地だけ。条件は♥5。
  // 第5章の東京の Smoke & Glory でも届け直せる（#2705）。第3章で♥5に届かなかった人用の書き出し（tokyoDialogue）で、
  // 第3章で見た人は finales.steve があるので二度は出ない。
  steve: { dialogue: "ch3_steve_bond_finale", tokyoDialogue: "ch5_steve_bond_finale", gift: "suyaki_steve" },
  // ヴォルク（#2028）: 洞吹・スティーブと同じく第3章の東京で、鉄の煙への来店（ch3-tokyo-daily.js）・旧行程の場面カード
  // （chapters/ch3.js）・大会後の寄り道（ch3-aftermath.js）から。恋愛対象外なので友情の着地だけ。条件は♥5。
  // 鉄の煙は初来店（DAY12夜）から大会まで行動が一つしかないので、実際は大会後の寄り道で読むことが多い。
  // 第5章の東京の鉄の煙でも届け直せる（2026-11-07 オーナー指示「スティーブと揃える」）。スティーブと同じく第3章で見逃した人用の
  // 書き出し（tokyoDialogue）で、第3章で見た人は finales.volk があるので二度は出ない。
  volk: { dialogue: "ch3_volk_bond_finale", tokyoDialogue: "ch5_volk_bond_finale", gift: "suyaki_volk" },
  // 王煙楼: 第4章ドバイの龍々水煙館で、段階5本を読み終えた♥5の次の来店で一度だけ。恋愛対象外なので友情の着地だけ。
  master_hookah: { dialogue: "ch4_longlong_bond_finale", gift: "suyaki_master_hookah" },
  // 太陽・シェイク（2026-11-11 オーナー「ルートを新設」RVE03）: 第5章のシェイクの屋敷で、屋敷の段階を読み終えた♥5の次の来店で一度だけ。
  // 恋愛対象外なので友情の着地だけ。太陽は第4章のFESTAで仲良くなれるが、審査員だと明かすのは大会当日なので、締めくくりは大会の後の中庭で。
  // シェイクの連絡は手紙（chapters/ch5-travel.js）。締めくくりの後にも一通届く（chapters/dubai-bonds.js の SHEIKH_BOND_LETTERS）。
  da_silva: { dialogue: DUBAI_BOND_FINALES.da_silva, gift: "suyaki_da_silva" },
  sheikh: { dialogue: DUBAI_BOND_FINALES.sheikh, gift: "suyaki_sheikh" },
  hiyori: { dialogue: "hiyori_bond_finale", gift: "suyaki_hiyori", question: "bond_q2_hiyori", flag: "_hiyori_bond_finale_done", night: true },
};

/**
 * 途中の質問（恋愛／友情）。host を読んだ直後（after）か、host の後の最初の訪問（visit）で一度だけ。
 * choice は data 側の選択肢 id（romance_char つき）
 */
export const BOND_QUESTIONS = {
  tsumugi: { dialogue: "ch1_tsumugi_bond_question", choice: AFFINITY_GATE_CHOICES.tsumugi, host: "ch1_tsumugi_fourth", when: "after" },
  minto: { dialogue: "ch1_minto_bond_question", choice: AFFINITY_GATE_CHOICES.minto, host: "ch1_minto_private_1", alsoAfter: ["ch1_minto_fifth"], when: "after" },
  rio: { dialogue: "ch1_rio_bond_question", choice: AFFINITY_GATE_CHOICES.rio, host: "ch1_rio_third", when: "after" },
  // あげは（#1988）: 第2章の店に通う回「初めての客」（♥3）を読んだ直後。第3章の帰郷後の告白はこの答えが恋愛寄りで♥5のときだけ。
  // 第2章で聞かずに終えた保存は、第5章のMELTY PUFFで第5章版を聞く（chapterFiveDialogue・RMC03。chapters/ch5-shops.js）。
  ageha: { dialogue: "ch2_ageha_bond_question", chapterFiveDialogue: "ch5_ageha_bond_question", choice: AFFINITY_GATE_CHOICES.ageha,
    host: "remake_ch2_ageha_newcomer", when: "after" },
  // ましろ（#2022）: 第3章の寄り道「閉店後の練習」を読んだ後、♥3で場面カードから。
  mashiro: { dialogue: "ch3_mashiro_bond_question", choice: AFFINITY_GATE_CHOICES.mashiro, host: "ch3_mashiro_practice", when: "visit" },
  hiyori: { dialogue: "hiyori_bond_question", choice: "bond_q1_hiyori", host: "hiyori_work_talk", flag: "_hiyori_bond_question_done", when: "after" },
};

// 台本読込時に、既存のルート判定が使う形を正本から作る。when は afterStory 専用。
export function hiyoriBondDefinitions() {
  const { dialogue, choice, host, flag } = BOND_QUESTIONS.hiyori;
  return { question: { dialogue, choice, host, flag }, finale: { ...BOND_FINALES.hiyori } };
}

// ひよりは台本の到着後だけ使える。現在の route を読むので差し替えや未登録の項目もそのまま反映する。
export const bondFinale = (id) => id === "hiyori" ? hiyoriRoute().finale : BOND_FINALES[id];
const CHAPTER_FIVE_QUESTIONS = Object.freeze(Object.fromEntries(Object.entries(BOND_QUESTIONS)
  .filter(([, q]) => q.chapterFiveDialogue).map(([id, q]) => [id, Object.freeze({ ...q, dialogue: q.chapterFiveDialogue })])));
/** 今の章で聞く問い。第5章版を持つ相手（あげは）は、第5章では第5章版の台本を読む。 */
export const bondQuestion = (id) => id === "hiyori" ? hiyoriRoute().question
  : state?.chapter === 5 && CHAPTER_FIVE_QUESTIONS[id] || BOND_QUESTIONS[id];

// ---------------------------------------------------------------- 隠し恋愛値

/** 隠し恋愛値（恋愛寄りに答えた数）。プレイヤーには見せない */
export const romanceValue = (id) => state.romance?.[id] || 0;
const answers = (id) => Object.values(state.romanceChoices || {}).filter((a) => a.char === id);

/** 選んだ答えを記録する（engine の onChoice から）。同じ選択肢 id は一度だけ＝再読で稼げない */
export function recordRomanceChoice(line, choice) {
  const char = line?.romance_char;
  const key = line?.id;
  if (!char || !key || !Number.isFinite(choice?.romance)) return false;
  state.romanceChoices ||= {};
  state.romance ||= {};
  if (state.romanceChoices[key]) return false;
  const value = Math.max(0, Math.round(choice.romance));
  state.romanceChoices[key] = { char, value, day: state.day };
  if (value > 0) state.romance[char] = romanceValue(char) + value;
  return true;
}

/**
 * まだ恋愛に進める相手か（友情寄りの答えも、断った告白もない）。締めくくりの最後の質問を出す条件。
 * 第5章の終わりまで全員に開いている（2026-12-13 オーナー・RMC01。第5章を友情だけにしていた既定 B は撤廃）。
 */
export function romanceOpen(id) {
  if (id === "hiyori" && !hiyoriFinaleReady()) return false;
  if (id === "samechan" && (!chapterFeatureEnabled(state.chapter, "samechanRomance")
    || !state.flags[questionDoneKey("samechan")]
    || state.romanceChoices?.bond_q1_samechan?.char !== id)) return false;
  const def = bondFinale(id);
  // 最後の質問がない相手は、実際に答えた質問がある時だけ（未回答を恋愛と推測しない）
  return !!(def?.question || def?.laterConfession && answers(id).length) && !isLover(id) && !state.flags[`_friend_${id}`]
    && answers(id).every((a) => a.value > 0);
}

/** 恋愛の答えを重ねたか（答えた質問がすべて恋愛寄りで、締めくくりの最後の質問でも恋愛を選んだ） */
function romanceChosen(id) {
  if (BOND_FINALES[id]?.laterConfession) return romanceOpen(id);
  const last = bondFinale(id)?.question;
  return !!last && (state.romanceChoices?.[last]?.value || 0) > 0 && romanceOpen(id);
}

/** 会話の条件分岐（hooks.evalCondition）: lover / romance_open / finale_seen（締めくくりを読んだか）。知らない型は undefined */
export function bondCondition(line) {
  if (line.condition_type === "lover") return isLover(line.char_id);
  if (line.condition_type === "romance_open") return romanceOpen(line.char_id);
  if (line.condition_type === "finale_seen") return finaleSeen(line.char_id);
  return undefined;
}

// ---------------------------------------------------------------- 途中の質問

/** 固有会話（host）を読んだ直後に呼ぶ。対応する質問が残っていれば続けて出す */
export async function afterStory(dialogueId, { bg = null, signal = null, deferSave = false } = {}) {
  const host = bondQuestion("hiyori")?.host;
  if (host && dialogueId === host) return playHiyoriQuestion({ bg, signal, deferSave });
  for (const [id, q] of Object.entries(BOND_QUESTIONS)) {
    if (id === "hiyori" || q.when !== "after" || !(q.host === dialogueId || q.alsoAfter?.includes(dialogueId)) || !questionOpen(id)) continue;
    return playQuestionVisit(id, { bg, signal, deferSave });
  }
  return true;
}

/** 保存済みの実回答から反応へ戻す。友人のvalue:0も回答で、再選択・再加算しない。 */
function resumeChoice(scene, key, answer) {
  if (!scene || !answer) return scene;
  const rows = lines => (lines || []).flatMap(line => {
    if (line.type !== "choice" || line.id !== key) return [line];
    const selected = line.choices.find(c => (c.romance > 0) === (answer.value > 0));
    return selected ? scene.branches?.[selected.next] || [] : [line];
  });
  return { ...scene, lines: rows(scene.lines), branches: Object.fromEntries(Object.entries(scene.branches || {}).map(([k,v]) => [k,rows(v)])) };
}

/** 質問を実際に再生できるか。地図の在店表示も同じ条件を読む。 */
export function hiyoriQuestionReady() {
  const q = bondQuestion("hiyori"), scene = DB.dialogues[q?.dialogue];
  // 第5章は、夜のtonariの「ひよりと相席する」で問いを受ける（RMC04・daily/hiyori.js の hiyoriChapterFiveStep）
  if (!state || !hiyoriRoute().enabled || !state.flags._hiyori_work_talk_done
    || !state.flags._hiyori_real_self_known || !state.met.hiyori
    || !chapterFeatureEnabled(state.chapter, "hiyoriDaily") && state.chapter !== 5
    || !q?.flag || state.flags[q.flag] || !scene?.lines?.length || scene.metadata?.preview_only
    || finaleSeen("hiyori") || isLover("hiyori") || state.flags._friend_hiyori) return false;
  const answer = state.romanceChoices[q.choice];
  return !answer || answer.char === "hiyori" && Number.isFinite(answer.value) && answer.value >= 0;
}

/** 正式仕事相談の後、質問の反応も読み終えてから締めくくりへ進む。 */
export async function playHiyoriQuestion({ bg = null, signal = null, deferSave = false } = {}) {
  if (!hiyoriQuestionReady() || signal?.aborted) return false;
  const q = bondQuestion("hiyori"), scene = DB.dialogues[q.dialogue];
  const answer = state.romanceChoices[q.choice];
  const owner = state;
  const result = await play(resumeChoice(scene,q.choice,answer), { ...(bg && !scene.metadata?.bg ? { bg } : {}), signal, growthScene: true });
  if (state !== owner || signal?.aborted || (!result || result.cancelled) || state.romanceChoices[q.choice]?.char !== "hiyori") return false;
  state.flags[q.flag] = true;
  releaseAffinity("hiyori");
  if (!deferSave) save();
  return true;
}

const questionOpen = (id) => {
  if (id === "hiyori" && !hiyoriRoute().enabled) return false;
  if (id === "mashiro" && !chapterFeatureEnabled(state.chapter, "mashiroBond")) return false;
  if (AFFINITY_GATE_CHOICES[id] && affinityLevel(id) < 3) return false;
  const q = bondQuestion(id);
  const answer = state.romanceChoices?.[q?.choice];
  return !!q && !!DB.dialogues[q.dialogue]?.lines?.length && !questionComplete(state, id)
    && (!answer || answer.char === id && Number.isFinite(answer.value) && answer.value >= 0);
};
const hostSeen = (id) => {
  // 名乗りの記録だけ残る旧セーブでは、同じ名乗りを初めから求めず、次の対面で質問の続きへ。
  if (id === "minto") return !!(state.flags._minto_private_done || state.flags._minto_fifth_done
    || state.chapter === 5 && state.flags._minto_name_known && state.flags._minto_identity_revealed);
  if (id === "ageha") return !!state.flags[`_ch2_read_${BOND_QUESTIONS.ageha.host}`];
  // ましろ: 第5章の東京では、第3章の寄り道（閉店後の練習）はもう読めないので、mukaiで会えば問いへ（RMC05）
  if (id === "mashiro") return state.chapter === 5 || !!state.flags[`_ch3_read_${BOND_QUESTIONS.mashiro.host}`];
  const q = bondQuestion(id);
  const at = (VISIT_SEQ[id] || []).indexOf(q?.host);
  return at >= 0 && storyCount(id) > at;
};

/** 節目の読了と♥3が揃った次の実対面。先に節目を読んだ旧進行も未回答の質問を受け取る。 */
export const questionVisitDue = (id) => (BOND_QUESTIONS[id]?.when === "visit" || !!AFFINITY_GATE_CHOICES[id])
  && questionOpen(id) && hostSeen(id);

/** 訪問の中で質問の場面を出す（通い訪問の小会話の代わり） */
const questionsInFlight = new WeakMap();
export async function playQuestionVisit(id, { bg = null, signal = null, deferSave = false } = {}) {
  if (id === "hiyori") return playHiyoriQuestion({ bg, signal, deferSave });
  if (!questionOpen(id) || signal?.aborted) return false;
  const q = bondQuestion(id), owner = state;
  const active = questionsInFlight.get(owner) || new Set();
  if (active.has(id)) return false;
  questionsInFlight.set(owner, active); active.add(id);
  try {
    const scene = DB.dialogues[q.dialogue];
    const script = resumeChoice(scene, q.choice, state.romanceChoices?.[q.choice]);
    const result = await play(script, { ...(bg && !scene.metadata?.bg ? { bg } : {}), signal, growthScene: true });
    const answer = state.romanceChoices?.[q.choice];
    if (state !== owner || signal?.aborted || (!result || result.cancelled)
      || answer?.char !== id || !Number.isFinite(answer.value) || answer.value < 0) return false;
    state.flags[questionDoneKey(id)] = true;
    releaseAffinity(id);
    if (!deferSave) save();
    return true;
  } finally { active.delete(id); }
}

// ---------------------------------------------------------------- 締めくくり（好感度MAXイベント）

export const finaleSeen = (id) => !!state.finales?.[id];
/** 大会後の再訪では、前の章の任意の会話を前提にしない第5章専用の場面を読む。 */
const finaleDialogue = (id) => {
  const def = bondFinale(id);
  return state.chapter === 5 ? def?.tokyoDialogue || def?.homeDialogue || def?.dialogue : def?.dialogue;
};
/** 締めくくりに要る好感度の段階（既定は♥5＝MAX。heart を持つ相手だけ別） */
export const finaleHeart = (id) => BOND_FINALES[id]?.heart || 5;
/** 鉄の煙の再訪三つ（chapters/ch3-story-wiring.js の任意場面。既読は _ch3_read_<id>）。 */
const VOLK_VISITS = Object.freeze(["ch3_volk_second", "ch3_volk_third", "ch3_volk_fourth", "ch3_volk_fifth", "ch3_volk_revisit"]);
// かつての店の通い話は未読のままにする。地元で再会してから、次の来店で贈り物を受け取る。
const homeReunionRead = id => id === "naru" ? state.flags._ch5_shop_talks?.naru > 0
  : id === "kumicho" ? !!state.flags.ch2_kumicho_after_ch2_done
  : id === "kuraudo" && !!state.flags._talk_seen_ch5_kuraudo_shop;
const storiesDone = (id) => state.chapter === 5 && bondFinale(id)?.homeDialogue ? homeReunionRead(id)
  : id === "hiyori" ? hiyoriStoriesDone()
  // 第5章の東京では、第3章の任意4場面はもう読めないので、問いの答えと♥5だけで始める（RMC05。スティーブ・ヴォルクと同じ #2705）
  : id === "mashiro" ? ((state.chapter || 1) === 5 || mashiroScenesRead(state.flags)) && questionComplete(state, id)
  : id === "samechan"
  ? storyCount(id) >= 3 && !!state.flags._samechan_quiet_seat_done && !!state.flags._samechan_closing_check_done
    && (isLover(id) || !!state.flags._friend_samechan || !!state.flags[questionDoneKey("samechan")]
      && state.romanceChoices?.bond_q1_samechan?.char === id)
    && samechanHeartEventsDone(state) // ♥4・♥5の来店会話（#2025）
  // 洞吹: LIME交換の寄り道と、助言の後の「答えを返しに行く」外出の両方（ch3-story-wiring.js / ch3-outing-progress.js の保存キーの写し）
  : id === "ayatori" ? (state.chapter || 1) >= 5 || !!state.flags._ch3_read_ch3_ayatori_lime && !!state.flags._lime_contact_ayatori
    && (state.flags._ch3_outings?.enmaku_answer || 0) > 0
    && (["ch3_ayatori_missed", "ch3_ayatori_cleanup", "ch3_ayatori_liar", "ch3_ayatori_first_reply"].every((scene) => !!state.flags[`_ch3_read_${scene}`])
      || !!state.finales?.ayatori)
  : id === "noor" ? noorStoriesDone(state) && questionComplete(state, id)
  // スティーブ: LIME交換の寄り道と、味の会話（予備のタイマーを借りる外出）の両方。締めくくりはそのタイマーを受ける
  // 第5章の東京では、第3章の寄り道（LIME交換・予備のタイマー）はもう受けられないので、♥5だけで始める（#2705）
  : id === "steve" ? (state.chapter || 1) >= 5 || !!state.flags._ch3_read_ch3_steve_lime && !!state.flags._lime_contact_steve
    && (state.flags._ch3_outings?.steve_timer || 0) > 0
    && (["ch3_steve_two_timers", "ch3_steve_empty_seat", "ch3_steve_tongs", "ch3_steve_watch"].every((scene) => !!state.flags[`_ch3_read_${scene}`])
      || !!state.finales?.steve)
  // ヴォルク: 鉄の煙の再訪三つ（味の会話・七冊の記録・頷く順番）と、その後のLIME交換の寄り道。締めくくりは三つすべてを受ける
  // 第5章の東京では、第3章の再訪・LIME交換の寄り道はもう読めないので、スティーブと同じく♥5だけで始める（2026-11-07 オーナー指示）
  : id === "volk" ? (state.chapter || 1) >= 5 || VOLK_VISITS.every((scene) => !!state.flags[`_ch3_read_${scene}`])
    && !!state.flags._ch3_read_ch3_volk_lime && !!state.flags._lime_contact_volk
  : id === "master_hookah" ? longlongStoriesDone(state)
  : id === "da_silva" || id === "sheikh" ? dubaiBondStoriesDone(state, id)
  : id === "ageha" ? AGEHA_AFFINITY_VISITS.every((scene) => !!state.flags[`_ch2_read_${scene}`]) && questionComplete(state, id)
  : CH2_VISIT_STORIES[id] ? ch2VisitStoriesDone(state.flags, id)
  : storyCount(id) >= (VISIT_SEQ[id] || []).length
    && (!AFFINITY_GATE_CHOICES[id] || questionComplete(state, id));

/**
 * 締めくくりを始められるか: 固有会話を全部読み、好感度MAX（恋人も含む）で、まだ読んでいない。
 * みんとは私的な場面で会うので、私服の約束で本名を聞いた後
 */
/** 第3章の東京へ発つ前の準備期間か（core/chapter-clock.js の departurePrep と同じ判定）。 */
export const beforeTokyoDeparture = () => state.chapter === 3 && !!state.flags?._ch3_prep && !state.flags._ch3_prep.departed;
/**
 * 第3章の東京の店で、その店主に会える間か（#2028）。東京に着いてから、大会後の後日談でその人の窓が閉じるまで
 * （ch3-aftermath-progress.js の CH3_AFTERMATH_FINALES と同じ窓）。洞吹・スティーブはなるへの報告まで（煙幕の片づけの朝からは
 * 帰り支度で、その夜に地元へ帰る）、ヴォルクは鉄の煙の寄り道・授業と同じく片づけの朝まで。
 * 段階の番号は CH3_AFTERMATH_SCENES の写し（vm で読む試験の依存を増やさない。ch3_aftermath.mjs で照合）。
 * なるへの報告の後にピザとシーシャの夜が開く時（_ch3_naru_party_ready）は、その夜の画面に寄り道が無いので会えない扱い
 * （スティーブの授業の窓 CH3_AFTERMATH_LESSONS と同じ）。翌朝（片づけの朝）からは、ヴォルクにはまた会える。
 */
const NARU_RECONCILE_STAGE = 2;
export const AYATORI_LAST_AFTERMATH_STAGE = 2;
export const STEVE_LAST_AFTERMATH_STAGE = 2;
export const VOLK_LAST_AFTERMATH_STAGE = 3;
const tokyoShopInReach = (feature, lastStage) => {
  if (!chapterFeatureEnabled(state.chapter, feature) || beforeTokyoDeparture() || state.flags._ch3_cleared) return false;
  const stage = state.flags._ch3_aftermath?.stage;
  if (stage === undefined) return true;
  if (!Number.isInteger(stage) || stage > lastStage) return false;
  return !(state.flags._ch3_naru_party_ready && stage === NARU_RECONCILE_STAGE);
};
/** 第5章の東京にいる間か（chapters/ch5-tokyo.js の inTokyo と同じ判定） */
const inChapterFiveTokyo = () => state.chapter === 5 && state.flags?._ch2_region === "tokyo";
const TOKYO_SHOP_REACH = Object.freeze({
  ayatori: () => inChapterFiveTokyo() || tokyoShopInReach("sakuBond", AYATORI_LAST_AFTERMATH_STAGE),
  steve: () => inChapterFiveTokyo() || tokyoShopInReach("steveBond", STEVE_LAST_AFTERMATH_STAGE),
  volk: () => inChapterFiveTokyo() || tokyoShopInReach("volkBond", VOLK_LAST_AFTERMATH_STAGE),
});
/** 締めくくりの相手に、今の章・時点で会いに行けるか（MENU の「次に会うと」を、会えない間に約束しない）。 */
export const finaleReachable = (id) => id === "da_silva" || id === "sheikh" ? (state.chapter || 1) === 5 // 第5章のシェイクの屋敷だけ
  : !TOKYO_SHOP_REACH[id] || TOKYO_SHOP_REACH[id]();

export function finaleDue(id) {
  if (id === "hiyori" && !hiyoriFinaleReady()) return false;
  if (id === "samechan" && (state.chapter || 1) < 2) return false;
  // MELTY PUFFに通えるのは第2章と、第3章の東京へ発つ前の準備3日だけ（VOL02。東京にいる間は店が地図に無い）
  if (id === "ageha" && !chapterFeatureEnabled(state.chapter, "agehaVisit") && !beforeTokyoDeparture()) return false;
  if (id === "mashiro" && !chapterFeatureEnabled(state.chapter, "mashiroBond")) return false;
  if (id === "ayatori" && !TOKYO_SHOP_REACH.ayatori()) return false; // 第3章の煙幕か、第5章の東京
  if (id === "noor" && ![4, 5].includes(state.chapter)) return false; // カフェ・オアシスは第4章と第5章のドバイ（第5章は 2026-11-07 オーナー決定）
  if (id === "steve" && !TOKYO_SHOP_REACH.steve()) return false;
  if (id === "volk" && !TOKYO_SHOP_REACH.volk()) return false;
  if (id === "master_hookah" && (state.chapter || 1) !== 4) return false; // 龍々水煙館は第4章ドバイの日常だけ
  // シェイクの屋敷は第5章のドバイだけ（読むのは屋敷の行き先から。地元にいる間も MENU は「次に屋敷で会うと」を示す）
  if ((id === "da_silva" || id === "sheikh") && (state.chapter || 1) !== 5) return false;
  const def = bondFinale(id);
  if (!def || finaleSeen(id) || !DB.dialogues[finaleDialogue(id)] || !storiesDone(id)) return false;
  if (affinityLevel(id) < finaleHeart(id) || questionVisitDue(id)) return false;
  // つむぎは第1章本筋のDAY11「課題の絵を描き終えて提出する」を関係の節目にする。
  // DAY12以降は旧セーブで当時の読了フラグが欠ける場合だけ進行不能を避けるフォールバック。
  if (id === "tsumugi" && chapterFeatureEnabled(state.chapter || 1, "tsumugiContestGate") && state.day < 12 && !state.flags._tsumugi_contest_submitted) return false;
  if (id === "minto" && !(state.flags._minto_identity_revealed && state.flags._minto_name_known)) return false;
  return true;
}

/** 店で会ったときに始めるか（私的な約束で会う相手は除く・閉店後の場面は夜だけ） */
export const finaleAtVisit = (id, slot = state.slot) => finaleDue(id) && !BOND_FINALES[id].invite && (!bondFinale(id).night || slot >= 1);
export const isFinaleEvent = (dialogueId) => Object.keys(BOND_FINALES).some((id) => {
  const def = bondFinale(id);
  return (def?.dialogue ?? "") === dialogueId || def?.tokyoDialogue === dialogueId || def?.homeDialogue === dialogueId;
});

/** 締めくくりを再生し、ルート（恋人／恋愛／友情）を記録して贈り物を渡す。一度だけ */
export async function playFinale(id, { bg = null, deferSave = false, signal = null } = {}) {
  if ((state.chapter === 5 && bondFinale(id)?.homeDialogue
    || ["hiyori", "samechan", "mashiro", "ayatori", "noor", "steve", "volk", "master_hookah", "da_silva", "sheikh"].includes(id)) && !finaleDue(id)) return false;
  const def = bondFinale(id);
  if (!def || finaleSeen(id) || !DB.dialogues[finaleDialogue(id)]) return false;
  const owner = state;
  // 中断保存に実回答が残ったサメちゃんの最終質問は、その答えの続きへ戻す。
  // 未回答を補わず、読み直しで気持ちを変更/加算しない。
  const answer = ["samechan", "hiyori"].includes(id) && state.romanceChoices?.[def.question];
  if (id === "hiyori" && answer && (answer.char !== id || !Number.isFinite(answer.value) || answer.value < 0)) return false;
  const dialogue = finaleDialogue(id);
  const scene = DB.dialogues[dialogue];
  if (!scene) return false;
  const resumeRows = rows => (rows || []).flatMap(line => {
    if (line.type !== "choice" || line.id !== def.question) return [line];
    const choice = line.choices.find(c => (c.romance > 0) === (answer.value > 0));
    return scene.branches?.[choice.next] || [];
  });
  const script = answer ? { ...scene, lines: resumeRows(scene.lines),
    branches: Object.fromEntries(Object.entries(scene.branches || {}).map(([key, rows]) => [key, resumeRows(rows)])) }
    : id === "noor" ? { ...scene, lines: noorBoardLines(owner, scene.lines) } : dialogue;
  const result = await play(script, { ...(bg && !scene.metadata?.bg ? { bg } : {}), signal, growthScene: true });
  if (state !== owner || (!result || result.cancelled) || signal?.aborted) return false;
  const route = isLover(id) ? "lover" : romanceChosen(id) ? "romance" : "friend";
  // 二周目以降もこの周の贈り物として演出を見せる。所持と同封の葉は重複させない。
  // 全19人に採用スキンがあるので、贈呈演出は全員に出る。
  if (BOND_MOUTHPIECES[id] && (!ownsBondPair(state, id) || (state.cycle || 1) > 1)) await giftOpen(def.gift);
  if (state !== owner || signal?.aborted) return false;
  const reserve = route === "romance" && !def.laterConfession && !def.ownConfession && !state.flags._confession_due;
  if (reserve && !DB.dialogues[`confession_${id}`]) {
    try { await loadConfessionDialogue(); } catch { /* 締めくくりは確定し、帰り道で告白の候補を引き直す */ }
    if (state !== owner || signal?.aborted || finaleSeen(id)) return false;
  }
  state.finales ||= {};
  state.finales[id] = { day: state.day, chapter: state.chapter, route };
  if (def.flag) state.flags[def.flag] = true;
  // ヌールの友情着地でも LIME を交換する（台本の _lime_contact_noor。告白承諾時と同じ入口）
  if (id === "noor" && route === "friend") {
    state.flags._friend_noor = true;
    if (state.flags._lime_contact_noor && !(state.contacts || []).includes("noor")) (state.contacts ||= []).push("noor");
  }
  grantGift(def.gift);
  // 恋愛ルート: 告白を予約（一日の終わりに、再生前にもう一度ルートを確かめる）
  if (reserve && romanceRouteOpen(id) && !state.flags._confession_due) state.flags._confession_due = id;
  if (!deferSave) save(); // 有料訪問はcalendarの支払い/行動確定と同時に保存する。
  return true;
}

/** 着せ替えのスキンを一度だけ解放。対象のフレーバーが店に並んでいない相手は、葉も一箱ぶん添える */
export function grantGift(giftId) {
  const gear = DB.equipById[giftId];
  if (!gear) return false;
  const pair = BOND_MOUTHPIECES[gear?.gift?.from];
  // スキンが登録されていない相手には贈らない（現在は全19人分が登録済み・#5922／#5931）
  if (!pair) return false;
  if (ownsBondPair(state, gear.gift.from)) return false;
  for (const tip of pair) claimSkin(state, tip.id);
  addGiftLeaf(gear);
  emit("notice", { text: `マウスピース${pair.map(tip => `「${tip.name}」`).join("")}を受け取った（持ち物の着せ替えで選べる）` });
  return true;
}

function addGiftLeaf(gear) {
  const leaf = gear.gift?.flavor;
  const grams = gear.gift?.leaf_grams || 0;
  if (leaf && grams > 0 && DB.flavorById[leaf]) {
    state.flavorStock ||= {};
    state.flavorStock[leaf] = Math.max(0, state.flavorStock[leaf] || 0) + grams;
    if (!state.flavors.includes(leaf)) state.flavors.push(leaf);
  }
}

// ---------------------------------------------------------------- 私的な約束で会う相手の誘い（LIME）

/**
 * 今朝届く締めくくりの誘い（data/lime_messages.json の delivery: "bond_finale" を日付つきに複製）。
 * 章をまたいでも、断ったり約束が流れたりしても、締めくくりを読むまで二日おきに改めて届く。
 * 時刻は phone.js が休日午後か仕事後に決める
 */
export function bondInvites({ tournamentDay = false } = {}) {
  if (tournamentDay || state.phase !== "daily") return [];
  const out = [];
  for (const [id, def] of Object.entries(BOND_FINALES)) {
    if (!def.invite || !finaleDue(id) || !hasContact(id)) continue;
    const template = DB.lime.find((m) => m.id === def.invite);
    if (!template) continue;
    const sent = (state.inbox || []).filter((i) => (i.originId || i.id) === template.id);
    if (sent.some((i) => !i.done) || state.pendingInvite?.event === template.accept_event) continue;
    const last = Math.max(-9, ...sent.map((i) => i.day || 0));
    if (state.day - last < 2) continue;
    const msgId = `${template.id}_c${state.chapter || 1}_d${state.day}`;
    if (state.limeRead.includes(msgId)) continue;
    out.push({ ...template, id: msgId, origin_id: template.id, important: true,
      messages: sent.length ? invitationReminderMessages(template) : template.messages });
  }
  return out;
}

// ---------------------------------------------------------------- 友人になった後の、たまのLIME（HF09）

const FRIEND_PREFIX = "_friend_";
const friendData = (id) => DB.friends?.friends?.[id];

/**
 * 友人として落ち着いた相手か: 締めくくりを読み、恋人ではなく、友情の着地か告白で「友達のまま」を選んだ。
 * 告白を待つ恋愛ルートの相手は、まだ友人扱いにしない
 */
export function settledFriend(id) {
  // ヌールのカフェとシェイクの手紙は、定期LIMEの友人名簿に載らない専用の交流先。
  // それ以外は名簿と締めくくりの両方を確認し、記録だけあってデータのない相手を案内しない。
  return (id === "noor" || id === "sheikh" || !!friendData(id)) && friendFinaleReached(state, id);
}

/** 決裂したなるからは、仲直りしてKEMURIYAも再開した第5章に友人の連絡だけ再開する。 */
function friendContact(id, remember = true) {
  return !!friendData(id) && settledFriend(id) && (id !== "naru" || state.chapter === 5 || !naruRiftActive(state))
    && hasContact(id, { remember });
}

/** 誘われた時もこちらから誘った時も、待ち合わせる街と、読める一服は同じ。 */
export function friendHangoutRegion(id) {
  const f = friendData(id);
  return f?.invite && f.hangouts?.length ? f.region || "home" : null;
}

export function friendHangoutAvailable(id) {
  const region = friendHangoutRegion(id);
  if (!region || state.phase !== "daily" || !chapterFeatureEnabled(state.chapter || 1, "friendDailyLime")) return false;
  const here = state.flags._ch2_region || "home";
  // 橙須と柚ヶ谷は電車で往復できる。東京・ドバイでは滞在中の街の相手だけ。
  const local = place => place === "home" || place === "widehanga";
  return (local(here) ? local(region) : here === region) && friendContact(id, false);
}

/** 一緒に過ごした場面は、その周回で実際に読んだ人だけに思い出してもらう。 */
function friendMemory(id, scene) {
  const memory = scene.memory;
  if (!memory) return null;
  if (id === "adam") {
    const table = Object.values(state.trpg?.cleared || {})
      .filter(record => record?.gm === id || record?.participants?.includes?.(id))
      .sort((a, b) => b.day - a.day)[0];
    if (!table) return null;
    return { ...memory, line: memory.line.replace("{ending}", table.endingTitle ? `「${table.endingTitle}」` : "前の卓") };
  }
  if (id === "kuraudo" && state.flags._talk_seen_ch3_prep_kuraudo_live) return memory;
  if (id === "da_silva" && state.flags._ch4?.read?.ch4_festa) return memory;
  return null;
}

function nextHangout(id, f) {
  const index = (state.friendHangouts?.[id] || 0) % f.hangouts.length;
  return f.hangouts[index];
}

/** 休日・仕事後の確定は phone.js。受信・辞退だけでは一服の順番を進めない。 */
export function friendInvite(id) {
  if (!friendHangoutAvailable(id)) return null;
  const f = friendData(id);
  const scene = nextHangout(id, f);
  const messages = friendMemory(id, scene)?.invite || scene.invite || f.invite.messages;
  return { id: `${FRIEND_PREFIX}inv_${id}_d${state.day}`, sender: id, type: "invitation", friend: true,
    region: friendHangoutRegion(id), private_schedule: "holiday_or_after_close", accept_event: `friend_${id}`,
    accept_text: id === "naru" && state.chapter === 5 ? "行くよ" : f.invite.accept_text,
    messages: messages.slice(), decline_response: { text: f.invite.decline } };
}

const lastDay = items => items.reduce((last, item) => Math.max(last, item.day ?? -99), -99);

/** 挨拶や一服の結果はいつもの雑談と入れ替える。返事は不要で、通常の話題を飛ばさない。 */
function friendChat(id, sent, last) {
  const f = friendData(id);
  const previous = sent.at(-1);
  const hasGift = ownsBondGift(state, id);
  const intro = !sent.length && state.day - last <= 7;
  const base = { id: `${FRIEND_PREFIX}chat_${id}_d${state.day}`, sender: id, type: "chat", friend: true, friendIntro: intro };
  let note;
  if (intro && hasGift) note = f.greeting;
  else if (previous?.completed && previous.msg.type === "invitation") {
    note = f.hangouts?.[state.friendHangouts?.[id] - 1]?.followup;
  }
  if (note) return { ...base, friendNote: true, messages: [note] };
  if (!f.chats?.length) return null;
  const count = sent.filter(i => i.msg.type === "chat" && !i.msg.friendNote).length;
  let topic = f.chats[count % f.chats.length];
  // 贈り物や正体の開示が記録されていない旧セーブでは、先の話をしない。
  if (topic.requiresGift && !hasGift || topic.requiresIdentity && !state.flags._minto_identity_revealed) {
    topic = f.chats.find(chat => !chat.requiresGift && !chat.requiresIdentity);
  }
  return { ...base, messages: topic.m.slice(),
    replies: topic.r?.map(reply => reply.reopened && state.chapter === 5 ? { ...reply, text: reply.reopened } : reply) };
}

// 直前の人以外のうち、未読の一服を残す人から。日が合わなければ phone.js で次の候補を選ぶ。
function friendPriority(intro, invite, lastSender, unread) {
  if (intro) return 0;
  if (!invite) return 4;
  if (invite.sender === lastSender) return 3;
  return unread ? 1 : 2;
}

/**
 * 友達になった後の雑談と一服。第1・2・5章の日常の朝に約束を取り、場面カードの章では雑談だけ。
 * 友人全体で2日に1通、初回は締めくくりから3日、以降は同じ人から4日あける。誘いは雑談の次に全員で6日おき。
 * 実際の配信は phone.js が朝に1通だけ選ぶ。先約や固定の夜に重なれば雑談に切り替えられるようにする。
 */
export function friendMessages({ tournamentDay = false, sceneChapter = false } = {}) {
  if (tournamentDay) return [];
  if (sceneChapter ? !chapterFeatureEnabled(state.chapter, "friendSceneLime")
    : (state.phase !== "daily" || !chapterFeatureEnabled(state.chapter || 1, "friendDailyLime"))) return [];
  const cfg = DB.friends || {};
  const all = (state.inbox || []).filter(item => String(item.originId || item.id).startsWith(FRIEND_PREFIX));
  if (state.day - lastDay(all) < (cfg.globalGapDays || 2)) return [];
  const invites = all.filter(i => i.msg?.type === "invitation");
  const inviteOk = !sceneChapter && !state.pendingInvite && state.day - lastDay(invites) >= (cfg.inviteGapDays || 6);
  const due = [];
  for (const id of Object.keys(BOND_FINALES)) {
    if (!friendContact(id)) continue;
    const sent = all.filter(i => i.msg?.sender === id);
    const last = Math.max(state.finales[id].day || 0, lastDay(sent));
    if (state.day - last < (sent.length ? cfg.gapDays || 4 : cfg.firstChatDays || 3) || sent.some(i => !i.read && i.result !== "expired")) continue;
    const f = friendData(id);
    const chat = friendChat(id, sent, last);
    const invite = inviteOk && sent.at(-1)?.msg.type === "chat" ? friendInvite(id) : null;
    const unread = (state.friendHangouts?.[id] || 0) < (f.hangouts?.length || 0);
    const rank = friendPriority(chat?.friendIntro, invite, invites.at(-1)?.msg.sender, unread);
    due.push({ rank, last, invited: invite ? lastDay(sent.filter(i => i.msg.type === "invitation")) : -99, invite, chat });
  }
  due.sort((a, b) => a.rank - b.rank || a.invited - b.invited || a.last - b.last);
  // 夜に先約があっても別の人の定休日なら昼に会える。全員の誘いが合わないときだけ、代わりの雑談へ。
  const candidates = [...due.map(({ invite, chat }) => invite || chat), ...due.filter(c => c.invite).map(c => c.chat)];
  return candidates.filter(m => m && !state.limeRead.includes(m.id));
}

export const isFriendEvent = (event) => /^friend_/.test(event || "");

/**
 * シーシャのお誘いに乗ったときの一服（私的な場面）。報酬は相手の得意なステ。場面の言い回しは回ごとに入れ替わる
 */
export async function playFriendHangout(id) {
  const f = friendData(id);
  if (!f?.hangouts?.length) return false;
  const owner = state;
  const n = state.friendHangouts?.[id] || 0;
  const v = nextHangout(id, f);
  const name = id === "naru" && state.chapter === 5 ? "なる" : f.call || callName(id, state, { context: "private" });
  const memory = friendMemory(id, v);
  const result = await play({
    // 一服は回ごとに台本IDを分ける（交流の記録 #5332 が回ごとの原稿を引けるように）。
    dialogue_id: `remake_friend_${id}_${(n % f.hangouts.length) + 1}`,
    metadata: { bg: `res://assets/backgrounds/${f.bg}`, private_scene: true },
    lines: [
      { speaker: "", text: `${state.slot === 0 ? "定休日の午後。" : "仕事を終えてから。"}${f.place}で、${name}と一服した。` },
      { speaker: id, face: v.arrive.face, text: v.arrive.text, inner: v.arrive.inner },
      ...(memory?.line ? [{ speaker: id, face: "normal", text: memory.line }] : []),
      { speaker: "", text: v.action?.replace("{name}", name) || "1台の煙を、急がずに回す。勝ち負けも、試香の数字もない時間だった。" },
      { speaker: id, face: v.mid.face, text: v.mid.text, inner: v.mid.inner },
      ...(v.reply ? [{ speaker: "hajime", face: "normal", text: v.reply }] : []),
      { speaker: id, face: v.close.face, text: v.close.text, inner: v.close.inner },
      { type: "apply", stats: { [f.stat]: 2 } },
    ],
  }, { growthScene: true });
  if (state !== owner || !result || result.cancelled) return false;
  await shareCatSouvenir(id);
  if (state !== owner) return false;
  state.friendHangouts ||= {};
  state.friendHangouts[id] = n + 1;
  save();
  return true;
}


