// 配合の話（mix_ideas）の判定（2026-12-22 オーナー「程よく日常やスポットでレシピを閃いたり人伝いで知ったり」
// 「他の店に行った時にこれ何が入ってるんですかってやりとりから知ったり」・RCE01）。DOM を持たない。再生は daily/mix-ideas.js。
//
// レシピは渡さない（RCE08・2026-12-22 オーナー「イベントとして入手したとか閃いたとかになるとそれに従った方が強いのかなってなりそう」）:
// 割合もレシピ名も言わず、レシピ帳への記帳も通知もしない。採点・能力・好感度・代金も動かさない。
// 使った葉の名前だけを聞いて、続きは自分で組む（オリジナルレシピ）。サンプルレシピは、葉を手に入れると載る（core/recipe-book.js）。
//
// 話の種類（kind）:
//   - idea:     休みの日やスポットで、自分で思いつく（食べ物・うっかり・夢・雨・色・音・時間・余り物など。RCE05）
//   - told:     客席や店先で、人づてに聞く
//   - ask:      ほかの店で「これ、何が入ってるんですか」と訊く
//   - favorite: 仲良くなった人（heart 段）の、好きな一台の話
//   - 家シーシャの途中の思いつき（RCE06・下の HOME_IDEAS）
//
// 頻度（程よく）:
//   - 前にこの話を読んだ日から IDEA_GAP_DAYS 日は出ない。第1章は地図に慣れる IDEA_FIRST_DAY 日目から
//   - 初めて行った場所・長い話を読んだ来店（IDEA_CALM_LINES 行より長い）・誰かが居合わせる来店では出ない。同じ話は1周に一度だけ
//   - 家シーシャの思いつきは別に数える（HOME_IDEA_GAP_DAYS 日あける・昼夜の話を読んだ日は出さない）。日常の出番は減らさない
// 味の不調（第2章DAY5〜第3章前半）の間は、はじめが味や匂いを言わない話（numb）だけを読む。

export const IDEA_GAP_DAYS = 3;
export const IDEA_FIRST_DAY = 4;
/** 同じ来店で先に読んだ会話が、この行数までなら続けて読む（通いの小会話と短い段階会話まで。長い話の余韻に重ねない）。 */
export const IDEA_CALM_LINES = 24;
/** 最後に読んだ日。 */
export const IDEA_DAY_FLAG = "_mix_idea_day";

/** 家シーシャの途中の思いつきは、前の思いつきから4日あける。 */
export const HOME_IDEA_GAP_DAYS = 4;
export const HOME_IDEA_DAY_FLAG = "_mix_idea_home_day";

export const ideaReadFlag = id => `_mix_idea_read_${id}`;
export const ideaSceneId = id => `mix_idea_${id}`;

const REST = ["rest", "ch3_tokyo_room", "ch5_tokyo_attic"];
const GYM = ["choizap", "ch3_tokyo_gym", "ch5_tokyo_gym"];
const PARK = ["ch3_tokyo_park", "ch5_tokyo_park"];
const CLUB = ["ch3_tokyo_club", "ch5_tokyo_club"];
const INN = ["ch4_dubai_inn", "ch5_dubai_guest"];
const STEVE = ["ch3_tokyo_steve", "ch5_tokyo_steve"];

/**
 * 話ごとの出る条件。台本は data/dialogue/mix_ideas.json の mix_idea_<id>。上から順に、読める一本を選ぶ。
 * at は行き先のID（tonari の客席は "tonari_seat"）、slot は 0=昼・1=夜、person は面識のある人、heart はその人の好感度の段。
 */
export const MIX_IDEAS = Object.freeze([
  // 思いつき
  { id: "gym_breath", kind: "idea", chapters: [1, 2, 3, 5], at: GYM },
  { id: "rest_banana", kind: "idea", chapters: [1, 2, 3, 5], at: REST },
  { id: "cafe_cake", kind: "idea", chapters: [1, 2, 5], at: ["cafe"] },
  { id: "park_fruit_tea", kind: "idea", chapters: [3, 5], at: PARK, slot: 0 },
  { id: "club_perfume", kind: "idea", chapters: [3, 5], at: CLUB, person: "yoru" },
  { id: "rest_kiwi", kind: "idea", chapters: [4, 5], at: [...INN, "rest", "ch5_tokyo_attic"] },
  { id: "rest_salt", kind: "idea", chapters: [1, 2, 5], at: ["rest"] },
  { id: "rest_dream", kind: "idea", chapters: [1, 2, 3, 5], at: REST, numb: true },
  { id: "rest_rain", kind: "idea", chapters: [2, 3, 5], at: REST, rain: true, numb: true },
  { id: "gym_vending", kind: "idea", chapters: [2, 3, 5], at: GYM, numb: true },
  { id: "cafe_soda", kind: "idea", chapters: [1, 2, 5], at: ["cafe"], numb: true },
  { id: "seat_fingerprint", kind: "idea", chapters: [1], at: ["tonari_seat"] },
  { id: "aquarium_blue", kind: "idea", chapters: [2], at: ["ch2_aquarium"], numb: true },
  { id: "cinema_ice", kind: "idea", chapters: [2, 5], at: ["rojiura_cinema"], numb: true },
  { id: "creek_sky", kind: "idea", chapters: [4, 5], at: ["ch4_dubai_creek", "ch5_dubai_creek"], slot: 0 },
  { id: "lantern_next_table", kind: "idea", chapters: [4], at: ["ch4_dubai_cafe"] },
  { id: "inn_leftovers", kind: "idea", chapters: [4, 5], at: INN },
  { id: "attic_book", kind: "idea", chapters: [5], at: ["ch5_tokyo_attic"] },
  { id: "park_night_can", kind: "idea", chapters: [3, 5], at: PARK, slot: 1, numb: true },
  { id: "club_sound", kind: "idea", chapters: [3, 5], at: CLUB, person: "yoru", numb: true },
  // 人づて
  { id: "seat_cola", kind: "told", chapters: [1, 2], at: ["tonari_seat"], person: "sumi", numb: true },
  { id: "sento_milk", kind: "told", chapters: [2], at: ["ch2_sento"], numb: true },
  { id: "kumicho_ginger", kind: "told", chapters: [2, 5], at: ["ch2_kumicho"], person: "kumicho", numb: true },
  { id: "souq_orange", kind: "told", chapters: [4, 5], at: ["ch4_dubai_souq", "ch5_dubai_souq"] },
  { id: "naru_wafer", kind: "told", chapters: [4], at: ["ch4_dubai_naru"], person: "naru" },
  // ほかの店で訊く
  { id: "naru_guess", kind: "ask", chapters: [1, 2], at: ["naru"], person: "naru" },
  { id: "adam_lychee", kind: "ask", chapters: [1, 2, 5], at: ["adam"], person: "adam" },
  { id: "minto_windmill", kind: "ask", chapters: [1, 2], at: ["minto"], person: "minto" },
  { id: "ageha_seeds", kind: "ask", chapters: [2, 5], at: ["ch2_ageha"], person: "ageha", numb: true },
  { id: "kuraudo_card", kind: "ask", chapters: [2, 5], at: ["ch2_rei"], person: "kuraudo", numb: true },
  { id: "shishark_iceberg", kind: "ask", chapters: [2, 5], at: ["shishark"], person: "samechan", numb: true },
  { id: "enmaku_lemon", kind: "ask", chapters: [3, 5], at: ["ch3_tokyo_enmaku", "ch5_tokyo_saku"], person: "ayatori", numb: true },
  { id: "steve_bottle", kind: "ask", chapters: [3, 5], at: STEVE, person: "steve", numb: true },
  { id: "volk_label", kind: "ask", chapters: [3, 5], at: ["ch3_tokyo_volk", "ch5_tokyo_volk"], person: "volk", numb: true },
  { id: "longlong_dew", kind: "ask", chapters: [4], at: ["ch4_dubai_longlong"], person: "master_hookah" },
  { id: "alley_tea", kind: "ask", chapters: [4, 5], at: ["ch4_dubai_alley", "ch5_dubai_alley"] },
  { id: "festa_candy", kind: "ask", chapters: [4], at: ["ch4_dubai_festa"], person: "da_silva" },
  // 好きな一台の話（#2020 G のヒントの会話を、配合を教えない形に直したもの）
  { id: "steve_escape", kind: "favorite", chapters: [3, 5], at: STEVE, person: "steve", heart: 2, numb: true },
  { id: "enmaku_cake", kind: "favorite", chapters: [3], at: ["ch3_tokyo_enmaku"], person: "ayatori", heart: 2, numb: true },
  { id: "longlong_flower", kind: "favorite", chapters: [4], at: ["ch4_dubai_longlong"], person: "master_hookah", heart: 2 },
  { id: "festa_easy", kind: "favorite", chapters: [4], at: ["ch4_dubai_festa"], person: "da_silva", heart: 2 },
  { id: "volk_jam", kind: "favorite", chapters: [5], at: ["ch5_tokyo_volk"], person: "volk", heart: 2 },
  { id: "naru_luqaimat", kind: "favorite", chapters: [5], at: ["naru"], person: "naru", heart: 2 },
].map(Object.freeze));

/** 寝る前の家シーシャの途中の思いつき（どの葉の夜でも読める。rain: false は雨の夜に出さない）。 */
export const HOME_IDEAS = Object.freeze([
  { id: "home_eyes_closed" }, { id: "home_cream" }, { id: "home_blanket" }, { id: "home_fridge" }, { id: "home_drop" }, { id: "home_ash" },
  { id: "home_two_lights" }, { id: "home_breakfast" }, { id: "home_south_wind", rain: false }, { id: "home_star", rain: false },
  { id: "home_tins" }, { id: "home_snow_roof" },
].map(Object.freeze));

/** 台本の一覧（読み込み用）。 */
export const ideaScenes = () => [...MIX_IDEAS, ...HOME_IDEAS].map(idea => ideaSceneId(idea.id));

/** 前に読んだ日から gap 日を過ぎたか。日付が戻っている・壊れた値なら止めない。 */
const daysPassed = (value, flag, gap) => {
  const last = value?.flags?.[flag];
  return !Number.isFinite(last) || last > value.day || value.day - last >= gap;
};
const settled = value => value.chapter !== 1 || value.day >= IDEA_FIRST_DAY; // 第1章は、地図に慣れてから
const weatherFits = (idea, rain) => idea.rain === undefined || idea.rain === rain;
const unread = (value, idea) => !value.flags[ideaReadFlag(idea.id)];

/**
 * 今いる場所（行き先のID。tonari の客席は "tonari_seat"）で読める話。無ければ null。保存は変えない。
 * numb: 味の不調の間か（daily/taste-distant.js）。rain: 雨の日か。雨の日の話があれば、先に読む。
 * heartOf(人物ID) はその人の好感度の段（core/stats.js の affinityLevel）。
 */
export function mixIdeaAt(value, place, { numb = false, rain = false, heartOf = () => 0 } = {}) {
  if (!value?.flags || typeof place !== "string" || !place || value.phase !== "daily") return null;
  if (!settled(value) || !daysPassed(value, IDEA_DAY_FLAG, IDEA_GAP_DAYS)) return null;
  const found = MIX_IDEAS.filter(idea => idea.at.includes(place) && idea.chapters.includes(value.chapter)
    && (idea.slot === undefined || (value.slot || 0) === idea.slot)
    && (!idea.person || !!value.met?.[idea.person])
    && (!idea.heart || (Number(heartOf(idea.person)) || 0) >= idea.heart)
    && (!numb || idea.numb === true) && weatherFits(idea, rain) && unread(value, idea));
  return found.find(idea => idea.rain) || found[0] || null;
}

/** 今夜の家シーシャで浮かびうる思いつき。味の不調の間は、呼び出し側（daily/mix-ideas.js）が出さない。 */
export function homeIdeasFor(value, { rain = false } = {}) {
  if (!value?.flags || !settled(value) || !daysPassed(value, HOME_IDEA_DAY_FLAG, HOME_IDEA_GAP_DAYS)
    || value.flags[IDEA_DAY_FLAG] === value.day) return [];
  return HOME_IDEAS.filter(idea => weatherFits(idea, rain) && unread(value, idea));
}

/** 読み終えた話を確定する（中断・LOADでは呼ばない）。読んだ印と日だけを残す。 */
export function settleIdea(value, idea, dayFlag = IDEA_DAY_FLAG) {
  value.flags[ideaReadFlag(idea.id)] = true;
  value.flags[dayFlag] = value.day;
}

/** 来店の前に取る控え。lines は engine の readLineCount()、visited は前にも来た場所か。 */
export const visitSnapshot = (lines, visited) => ({ lines, visited: !!visited });

/** 続けて読んでよい来店か（二度目以降の場所・短い会話だけ）。 */
export const calmVisit = (before, lines) => !!before?.visited && lines - before.lines <= IDEA_CALM_LINES;
