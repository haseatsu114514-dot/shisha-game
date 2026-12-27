import { AGEHA_AFFINITY_VISITS } from "../core/affinity-stages.js";
import { CITY_BACKGROUNDS, CH2_SCENE_BACKGROUNDS } from "../core/city-locations.js";
// 章内日で記す。保存日時・夜の予定表へ渡すときだけ通算日に変換する。
// あげは（#626）: 3日目（なるの祝福のあと）の偵察返し・9日目の試煙会・10日目のスランプ来店を強制の夜にする。
// 9日目はC.STATION柚ヶ谷店の客席で開くアフサール新作の先行試煙会（#929）。旧IDと読了フラグは保存互換のため維持。
// 2日目と8日目の夜は、TRPGなど自由に使える夜として空けておく（#639）。
// #1652: 事故・決裂・試煙会・前夜など前後すると成立しない転機は固定。DAY6の残る匂いは閉店後のtonariの会話なので
// preparation にし、休養や夜の約束で後送りできる。deadline（章内日）までに必ず読み、大会後へ持ち越さない。
// 後送りした夜は CH2_FREE_NIGHTS（DAY2・8）に入れない（期限の救済を除く）。
// VOL13: DAY7のアダム・DAY12のみんとは schedule "visit"。夜に自動では読まず、day（章内日）から地図の店（charId）を
// 選んだ行動で読む（slots があればその時間帯だけ）。deadline の夜までに訪ねなかった時だけ、その夜に救済で読む。
// これで必ず読む夜は8夜（DAY3・4・5・6・9・10・11・13）。
export const CH2_FREE_NIGHTS = [2, 8];
// room は会話の前に出す店内（.webp の店内画は metadata.bg で指定できないため）。bg は店内以外の場所の背景。met は読み終えたら面識にする相手。
// 連絡先の交換は台本の set_flag _lime_contact_<id> に置く（交換の演出が出る・#2023）。
// #921の柚ヶ谷店の客席を夜景にした背景。県大会ホールや地元店と区別する。
export const C_STATION_TASTING_BG = CITY_BACKGROUNDS.c_station_night;
export const CH2_NIGHTS = [
  { day: 3, pin: "naru", label: "なるの祝福", beat: "夜。なるの話を聞きに、KEMURIYAへ──", doneFlag: "_ch2_naru_warm_done", steps: [
    { id: "ch2_naru_warm", file: "ch2_isolation" },
    { id: "remake_ch2_ageha_scout", file: "ch2_ageha_story", met: "ageha" },
    // 全体講評S6: あげはを見送ったあと、優勝目当ての客が大会の一台を半分残す。DAY4の居残りと炭の事故の前段。
    // DAY3の夜を読み終えた保存には足さない（夜ごと完了済み）。
    { id: "ch2_title_customer_half", file: "ch2_main", flag: "_stk_title_customer_half" },
  ] },
  { day: 4, pin: "tonari", label: "焦げたソファ", beat: "夜。預けていたノートを取りに、閉店前のtonariへ──", steps: [
    // VOL17（#3097 計画 2-10）: ノートを取りに寄った満席の閉店前に、手伝いを頼まれてエプロンを結ぶ（県大会の控室の縮んだエプロンの前段）。
    // 事故を読んだ保存（途中保存を含む）には足さない
    { id: "ch2_full_house_help", file: "ch2_story_extra", when: ({ flags }) => !flags._ch2_read_ch2_sofa_burn },
    { id: "ch2_sofa_burn", file: "ch2_main" },
    { id: "ch2_abyss_baito", file: "ch2_main" },
  ] },
  { day: 5, pin: "tonari", label: "遠くなった味", beat: "夜。閉店間際のtonariへ──", steps: [
    // #929: 閉店前に神崎が挨拶に来て、前夜の事故を聞く。味の不調を先に読んだ保存では順序を戻さない
    { id: "ch2_kumicho_greeting", file: "ch2_main", when: ({ flags }) => !flags._ch2_read_ch2_slump_taste },
    { id: "ch2_slump_taste", file: "ch2_main", flag: "_ch2_taste_distant" },
  ] },
  { day: 6, schedule: "preparation", deadline: 7, pin: "tonari", label: "残る匂い", beat: "夜。残る匂いのことが気になって、tonariへ──", prerequisites: ["_ch2_read_ch2_sofa_burn"], steps: [
    // #1652: 事故と味の不調が続いたあと、閉店前の炭替えを二人でやり遂げる短い成果。読了フラグは場面ごとの既定だけで、
    // 新しい進行フラグは足さない。DAY6の夜をすでに読み終えた保存は夜ごと完了済みなので読まない。
    // 全体講評S6: 半分残した客が、軽い一台を最後まで吸う。DAY3の場面を見た保存だけ、二人の炭替えの前に読む。
    { id: "ch2_title_customer_back", file: "ch2_main", flag: "_stk_title_customer_back", when: ({ flags }) =>
      !!flags._stk_title_customer_half && !flags._ch2_read_ch2_coal_together },
    { id: "ch2_coal_together", file: "ch2_main" },
    { id: "ch2_lingering_smell", file: "ch2_main" },
  ] },
  // EDENは章内DAY12が定休日（通算26日）。訪ねられるのはDAY7〜11で、DAY12の夜に救済する。
  { day: 7, schedule: "visit", charId: "adam", deadline: 12, pin: "adam", label: "アダムとの距離", beat: "夜。アダムの試作を味わいに、EDENへ──", steps: [
    { id: "ch2_adam_distance", file: "ch2_isolation" },
  ] },
  { day: 9, pin: "ch2_c_station", label: "アフサール新作の試煙会", beat: "夜。C.STATIONの試煙会へ──", steps: [
    // 全体講評S13: 開場前の客席で、博士が吸う間隔から不調に気づき、温度計を貸そうとする。
    // 選択の記録（_stk_kemuri_thermo_borrowed / _declined）は台本が付ける。試煙会を読み終えた保存には足さない。
    { id: "ch2_kemuri_thermometer", file: "ch2_main", bg: C_STATION_TASTING_BG, when: ({ flags }) =>
      !flags._ch2_read_remake_ch2_ageha_tasting },
    { id: "ch2_samechan_tasting_seats", file: "ch2_main", bg: C_STATION_TASTING_BG, when: ({ flags }) =>
      !flags._ch2_read_remake_ch2_ageha_tasting },
    { id: "remake_ch2_ageha_tasting", file: "ch2_ageha_story", bg: C_STATION_TASTING_BG },
    // 2-5 A（SPC28）: 試煙会の終わりに、あげはが初めての二人組へ吸い方を教える。苺を受け取った保存には足さない
    { id: "ch2_ageha_lesson", file: "ch2_story_extra", bg: C_STATION_TASTING_BG, when: ({ flags }) =>
      !flags._ch2_read_ch2_strawberry_sample },
    // #1650: 帰り際に試供品の苺を受け取り、tonariのまかないで熱だけを試す導線にする
    { id: "ch2_strawberry_sample", file: "ch2_main", bg: C_STATION_TASTING_BG, sample: true },
  ] },
  { day: 10, pin: "tonari", label: "スミさんの沈黙", beat: "夜。配合ノートのある、閉店間際のtonariへ──", steps: [
    // #1733: ノートを受け取りに寄った閉店間際にあげはが来る→駅まで送って店へ戻り、半分灯りの落ちた店でスミさんの話を聞く
    { id: "remake_ch2_ageha_slump", file: "ch2_ageha_story" },
    { id: "ch2_sumi_silence", file: "ch2_main" },
    // VOL17（#3097 計画 2-10）: ノートを取らずに帰る道で、スマホに練習の採点表を作る（DAY11の「開いたままの採点表」の前段）
    { id: "ch2_phone_score_sheet", file: "ch2_story_extra" },
  ] },
  { day: 11, pin: "naru", label: "なるの言葉", beat: "夜。試作の話をしに、KEMURIYAへ──", steps: [
    { id: "ch2_naru_confrontation", file: "ch2_isolation" },
  ] },
  // 正本どおり「DAY12の夜、ぺぱーみんとからの帰り」に閉じたKEMURIYAを見る。訪問は夜の行動だけ（昼はいつもの来店）。
  // 夜にほかの所へ行った時は、その夜に救済で読む。前夜（DAY13）へは持ち越さない。
  { day: 12, schedule: "visit", charId: "minto", slots: [1], deadline: 12, pin: "minto", label: "みんとの心配", beat: "夜。みんとの様子を見に、PEPPERMINTへ──", steps: [
    { id: "ch2_minto_warning", file: "ch2_isolation" },
    // #929: 帰り道のKEMURIYA。DAY11の選択の記録がある時だけ、距離の違いを見せる
    { id: "ch2_naru_window", file: "ch2_isolation", bg: CH2_SCENE_BACKGROUNDS.naruWindow, when: ({ flags }) =>
      !flags._ch2_read_ch2_tsumugi_color && !!(flags._ch2_naru_listened || flags._ch2_naru_hurt) },
  ] },
  { day: 13, pin: "tonari", label: "大会前夜", beat: "夜。大会前夜のtonariへ──", steps: [
    { id: "ch2_tsumugi_color", file: "ch2_isolation" },
    { id: "remake_ch2_eve_arrival", file: "remake_ch2", bg: CH2_SCENE_BACKGROUNDS.venueBench },
    // #929: あげはが搬入の確認へ行った間に、クラウドと一曲。前夜を読み終えた保存には足さない
    { id: "remake_ch2_eve_kuraudo", file: "remake_ch2", bg: CH2_SCENE_BACKGROUNDS.venueBench, when: ({ flags }) =>
      !flags._ch2_read_ch2_pre_tournament_realisation && !flags._ch2_eve_done },
    { id: "remake_ch2_eve_choices", file: "ch2_choice_echoes", when: ({ flags }) =>
      !flags._ch2_read_ch2_pre_tournament_realisation && !flags._ch2_eve_done
      && !!(flags._ch2_rest_taken || flags._ch2_naru_listened || flags._ch2_naru_hurt) },
    { id: "ch2_pre_tournament_realisation", file: "ch2_main", bg: CH2_SCENE_BACKGROUNDS.venueBench, flag: "_ch2_eve_done" },
  ] },
];

// 昼の本筋（SPC28・2026-11-15 オーナー「2.4章の本筋を強化したい」→「2の2」「2の4」）。その章内日の朝、出かける前に読み、
// 読み終えたら昼の行動を使う（第3章の準備の再診と同じ）。中断・LOADは未読のまま、同じ朝に戻る。その日の朝を過ぎたら出さない
// （旧保存を後の日に読ませない）。読了の印は夜の本編と同じ _ch2_read_<ID>。報酬なし。
// 2-2 耳鼻科の受診（DAY6）: DAY5の夜に味が遠くなった保存だけ。夜の ch2_lingering_smell でスミさんに伝える。
// 2-4 なるの店で昼（DAY8）: 祝い（DAY3）と決裂（DAY11）の間のまかない。
// keepsAction: 家の朝の短い場面で、昼の行動を使わない（VOL17・#3097 計画 2-10。第2章は自由に使える枠が少ないため）。
// 同じ朝に行動を使う場面があれば、その前に読む。病気の朝（slot が進んだ朝）には出さないのは同じ。
// VOL17 朝のメモ（DAY7）: 耳鼻科で言われたとおり、眠りと食事を書き留め、吸って確かめずに出かける。DAY10の夜の採点表と対になる。
export const CH2_DAY_SCENES = Object.freeze([
  Object.freeze({ day: 6, id: "ch2_ent_clinic", label: "耳鼻科へ", file: "ch2_story_extra", bg: "bg_street_day", when: ({ flags }) => !!flags._ch2_taste_distant }),
  Object.freeze({ day: 7, id: "ch2_morning_notes", label: "朝の記録", file: "ch2_story_extra", bg: "bg_home", keepsAction: true,
    when: ({ flags }) => !!flags._ch2_read_ch2_ent_clinic }),
  Object.freeze({ day: 8, id: "ch2_naru_lunch", label: "KEMURIYAで昼食", file: "ch2_story_extra", bg: "kemurikusa" }),
]);
/**
 * 今朝読む昼の本筋（無ければ null）。day は章内日。dialogues は台詞の表（読めない台本は出さない）。
 * 既定は昼の行動を使う場面だけ。keepsAction: true で、行動を使わない家の朝の場面を返す。
 */
export function chapterTwoDaySceneDue(save, day, dialogues, { keepsAction = false } = {}) {
  if (save?.chapter !== 2 || save.slot !== 0) return null;
  return CH2_DAY_SCENES.find(scene => scene.day === day && !!scene.keepsAction === keepsAction
    && !save.flags?.[`_ch2_read_${scene.id}`]
    && (!scene.when || scene.when(save)) && !!dialogues?.[scene.id]?.lines?.length) || null;
}

// 試作の講評を読んだ時にだけ残る結果を、県大会の作業台に立った瞬間に返す（第2章・#2020）。
// 試供品所持や試煙会の既読だけでは、試作をしたことにしない。会話の中で思い返すだけで票は動かさない。
export function strawberryTournamentMemory(source, value) {
  if (source?.dialogue_id !== "ch2_tournament_stations" || value?.chapter !== 2) return source;
  const result = value.flags?._ch2_strawberry_trial;
  const memory = ["gentle", "hot", "thin"].includes(result) ? source.branches?.[`strawberry_${result}`] : null;
  if (!memory?.length) return source;
  return { ...source, lines: source.lines.flatMap(line => line.cue === "strawberry_trial_memory" ? memory : [line]) };
}

// まかない練習で一度だけ読む苺の試作（#1650）。結果は熱の一点で gentle / hot / thin、苺なしはやり直し。
export const STRAWBERRY_TRIAL_IDS = ["ch2_strawberry_trial_intro", ...["gentle", "hot", "thin", "no_berry"].map(r => `ch2_strawberry_trial_${r}`)];
/** 試煙会のあと、まだ試作の感想を聞いていない第2章だけ。台本が読めない時は出さない。 */
export function strawberryTrialReady(s, dialogues) {
  return s.chapter === 2 && !!s.flags?._ch2_read_remake_ch2_ageha_tasting && !s.flags._ch2_strawberry_trial
    && STRAWBERRY_TRIAL_IDS.every(id => dialogues?.[id]?.lines?.length);
}

// あげはの店に通う回（初回・続編のあと、この順に一度ずつ）。第2章の7日目以降は先に「ダメな日」を挟む。
export const AGEHA_VISITS = AGEHA_AFFINITY_VISITS;
export const AGEHA_BADDAY = { id: "remake_ch2_ageha_badday", fromDay: 7 };
const VIBES = ["scout", "gyaru", "newcomer", "magazine"];

/** バイブスの答え合わせで2回以上当てたら、試煙会であげはが不安を少し話す */
export function syncAgehaVibes(flags) {
  const hits = VIBES.filter((id) => flags[`_ch2_vibes_hit_${id}`]).length;
  if (hits >= 2) flags._ch2_vibes_understood = true;
  return hits;
}

/** あげはの店の3回目以降に読む場面（なければ null＝いつもの会話）。第2章で章内日 day が7以上なら「ダメな日」を先に */
export function agehaStoryScene(save, day, dialogues) {
  const unread = (id) => !!dialogues[id]?.lines?.length && !save.flags?.[`_ch2_read_${id}`];
  // 「ダメな日」は大会前の第2章だけ（#3922）。大会後の準備期間に初めて読むと、渡していない水の礼を第3章の再会で受けてしまう。
  // 読まずに大会を越えた保存は、再会で本人から震えを聞く（ch3_ageha_reunion の tremor_told）。
  if (save?.chapter === 2 && day >= AGEHA_BADDAY.fromDay && unread(AGEHA_BADDAY.id)) return AGEHA_BADDAY.id;
  const next = AGEHA_VISITS.find(id => !save.flags?.[`_ch2_read_${id}`]);
  const required = AGEHA_VISITS.indexOf(next) + 2;
  // 次の実会話の♥を満たすまで、いつもの会話。欠落原稿を飛ばして後段へ進めない。
  const threshold = [0, 9, 20, 33, 48, 66][required];
  return next && unread(next) && (save.affinity?.ageha || 0) >= threshold ? next : null;
}

// 通う回とダメな日のあと、MELTY PUFFで一度ずつ（#3081）。小品の巡回には混ぜない。
// #3091 のグミ・店の言葉のあとに、#3089 の白いクマの席。
export const AGEHA_LATER_SCENES = Object.freeze([
  { id: "ch1_ageha_gummy_share", flag: "_ageha_gummy_share_done" },
  { id: "ch1_ageha_floor_words", flag: "_ageha_floor_words_done" },
  { id: "ch1_ageha_bear_seat", flag: "_ageha_bear_seat_done" },
]);
export function agehaLaterScene(save, dialogues) {
  // 「ダメな日」は第2章でしか出ないので、第2章の外では前提に数えない（#3922）
  const needed = save?.chapter === 2 ? [...AGEHA_VISITS, AGEHA_BADDAY.id] : AGEHA_VISITS;
  if (!needed.every((id) => save?.flags?.[`_ch2_read_${id}`])) return null;
  for (const extra of AGEHA_LATER_SCENES) {
    if (save?.flags?.[extra.flag]) continue;
    if (dialogues?.[extra.id]?.lines?.length) return extra.id;
  }
  return null;
}
