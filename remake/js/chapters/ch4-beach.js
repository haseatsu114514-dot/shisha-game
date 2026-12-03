// 第4章ドバイの水着回（SPC18・Issue #3657）。前夜祭の日の夕方、来てくれた人たちと宿の裏の砂浜へ行く（2026-11-15 オーナー指示で強制イベント・SPC25。必ず一度）。
// 顔ぶれ・出せる時・確定だけを持つ（DOMを持たない）。再生とボタンは ch4.js の renderBeach。
// - 顔ぶれは「その場に実際にいる人」だけ: 同行者（同じ便）、到着場面を読んだ別便の人（恋人版・友人版のどちらでも）、
//   会ったことのあるヌール（ドバイに住む）。好感度・渡航予定・同行の選択だけでは足さない（location_contract）。
// - 男の枠（SPC24・2026-11-15 オーナー「水着回に男性も混ぜたい　ハーレムにならないようにとネタやワイワイ枠で」）:
//   第4章の最初から同じ宿にいるなる（第二代表）と、到着場面を読んだ♥5の男の友人（overseasGuests）。ネタとにぎやかしの場面。
// - 2026-12-02 オーナー（t499u・t500u）:「誰々と遊ぶ」ではなく、いるメンバーみんなで行く。来た人のセリフが足され、来ていない人の分を抜いても成り立つ。
//   一本のグループ場面（chapterFourBeachScript）に、来た人の追加セリフだけを足す（大会当日の朝 ch4-morning.js と同じ型）。
// - 恋人かどうかでグループのセリフは変えない。解散のあと、来ている恋人がいれば一人だけ誘える（t501u・CH4_BEACH_LOVER_SCENES）。
//   仲間の遊びとして描き、前夜の過ごし方・修羅場には数えない（present を書き換えない）。好感度・能力は付けない。
import { OVERSEAS_HEROINES, OVERSEAS_GUESTS, overseasCompanion, overseasGuests } from "../core/overseas-companion.js";
import { chapterFourProgress, chapterFourArrivalsDue, CH4_ARRIVAL_SCENES, CH4_FRIEND_ARRIVAL_SCENES,
  CH4_GUEST_ARRIVAL_SCENES, CH4_FESTIVAL_STARTED } from "./ch4-progress.js";

/** ドバイに住んでいて、会ったことがあれば砂浜に来る人。並びは渡航してきた人の後ろ。 */
export const CH4_BEACH_RESIDENTS = Object.freeze(["noor"]);
/** 第4章の最初から同じ宿にいる選手（なる・第二代表。ch4_arrival_inn で一緒に着く）。男の枠の先頭。 */
export const CH4_BEACH_RIVALS = Object.freeze(["naru"]);
const RIVALS_ARRIVED = "ch4_arrival_inn";
/** 砂浜に来られる人の全員（顔ぶれの並び: 渡航してくるヒロイン → ドバイに住むヌール → なる → ♥5の男の友人）。 */
export const CH4_BEACH_PEOPLE = Object.freeze([...OVERSEAS_HEROINES, ...CH4_BEACH_RESIDENTS, ...CH4_BEACH_RIVALS, ...OVERSEAS_GUESTS]);
/**
 * 台本の id。導入（open）→ 一本のグループ場面（来た人の追加セリフだけを足す）→ 解散 →（恋人がいれば「誰か誘う？」→ 二人の時間）→
 * 締め（二人の時間のあとは close、誘わなかった・恋人がいない時はそのまま宿へ戻る closeDirect）。
 * - join: その人が砂浜で遊び始める短い追加セリフ。wave: みんなに来る大波への、その人の反応（join の続き）。
 *   来ていない人の join / wave は読まない。骨格（groupOpen / wave / dusk）だけでも話は通る。
 * - many: 二人以上いる時だけ足す、にぎやかさの一行（一人の時は読まない）。
 */
const byPerson = prefix => Object.freeze(Object.fromEntries(CH4_BEACH_PEOPLE.map(id => [id, `${prefix}${id}`])));
export const CH4_BEACH_SCENES = Object.freeze({
  open: "ch4_beach_open",
  groupOpen: "ch4_beach_group_open",
  many: "ch4_beach_group_many",
  wave: "ch4_beach_group_wave",
  dusk: "ch4_beach_group_dusk",
  close: "ch4_beach_close",
  closeDirect: "ch4_beach_close_direct",
  join: byPerson("ch4_beach_join_"),
  waves: byPerson("ch4_beach_wave_"),
});
/** グループ場面を一本につないだ台本の id（ch4.js が DB.dialogues に置いて読む。ch4-lovers.js と同じやり方）。 */
export const CH4_BEACH_GROUP_SCENE = "ch4_beach_group";

/**
 * 解散のあと、来ている恋人から一人だけ誘って過ごす「二人の時間」（2026-12-02 オーナー t501u）。
 * 凛想は前からある恋人の続き（ch4_beach_rio_lover）。ほかの恋人は短い場面。好感度・能力は付けず、present・前夜の過ごし方も書き換えない。
 */
export const CH4_BEACH_LOVER_SCENES = Object.freeze({
  tsumugi: "ch4_beach_lover_tsumugi", minto: "ch4_beach_lover_minto", rio: "ch4_beach_rio_lover", ageha: "ch4_beach_lover_ageha",
  mashiro: "ch4_beach_lover_mashiro", samechan: "ch4_beach_lover_samechan", hiyori: "ch4_beach_lover_hiyori", noor: "ch4_beach_lover_noor",
});
/**
 * 締めの台本（2026-12-03 オーナー BCH01「恋人いないと発生しなくもしたい　そのままホテルに帰ることに」）。
 * 恋人を誘って二人の時間を読んだ時は、夕日の続きの締め（close）。来ている恋人がいない時・誰も誘わなかった時は、
 * 浜に残らず解散のまま宿へ戻る締め（closeDirect）。
 */
export const chapterFourBeachCloseScene = invited => invited ? CH4_BEACH_SCENES.close : CH4_BEACH_SCENES.closeDirect;

/** その人が恋人で「二人の時間」の台本があれば、その id。無ければ null。 */
export const chapterFourBeachLoverScene = (value, speaker) =>
  (value?.lovers || []).includes(speaker) && Object.hasOwn(CH4_BEACH_LOVER_SCENES, speaker) ? CH4_BEACH_LOVER_SCENES[speaker] : null;

/** 水着にしない人（ヌールはドバイに住んでいて、仕事帰りの服のまま来る）。 */
const WORK_CLOTHES = Object.freeze(["noor"]);
/** グループ場面の衣装: その場にいる人全員を水着にする（ヌールを除く。はじめは立ち絵が出ない）。 */
export function chapterFourBeachGroupCostume(cast) {
  const speakers = (cast || []).filter(id => CH4_BEACH_PEOPLE.includes(id) && !WORK_CLOTHES.includes(id));
  return speakers.length ? { speakers, key: "swim" } : undefined;
}
/** 二人の時間の衣装: 誘った相手だけ水着（ヌールは仕事服）。それ以外の台本では何も変えない。 */
export function chapterFourBeachCostume(speaker, scene) {
  if (WORK_CLOTHES.includes(speaker) || !Object.hasOwn(CH4_BEACH_LOVER_SCENES, speaker)) return undefined;
  return scene && CH4_BEACH_LOVER_SCENES[speaker] === scene ? { speaker, key: "swim" } : undefined;
}

/** 台本の読み込み対象（ch4.js が FILES に使う）。 */
export const CH4_BEACH_SCENE_FILES = Object.freeze({
  ch4_beach: Object.freeze([CH4_BEACH_SCENES.open, CH4_BEACH_SCENES.groupOpen, CH4_BEACH_SCENES.many, CH4_BEACH_SCENES.wave,
    CH4_BEACH_SCENES.dusk, ...Object.values(CH4_BEACH_SCENES.join), ...Object.values(CH4_BEACH_SCENES.waves),
    ...Object.values(CH4_BEACH_LOVER_SCENES), CH4_BEACH_SCENES.close, CH4_BEACH_SCENES.closeDirect]),
});
/** 砂浜の背景。専用の絵（ドバイの砂浜）が届くまでは、モスクの見える水辺の夕方を仮に使う。 */
export const CH4_BEACH_BG = "bg_dubai_map_dusk";
const KEY = "_ch4_beach";

/** 今、砂浜にいる人（OVERSEAS_HEROINES の順、ドバイに住む人、なる、♥5の男の友人の順）。状態は変えない。 */
export function chapterFourBeachCast(value) {
  const { read } = chapterFourProgress(value);
  const { companion, supports } = overseasCompanion(value);
  const arrived = id => read[CH4_ARRIVAL_SCENES[id]] === true || read[CH4_FRIEND_ARRIVAL_SCENES[id]] === true;
  const travelers = OVERSEAS_HEROINES.filter(id => (companion && id === companion) || (supports.includes(id) && arrived(id)));
  const residents = CH4_BEACH_RESIDENTS.filter(id => !!value?.met?.[id]);
  const rivals = read[RIVALS_ARRIVED] === true ? [...CH4_BEACH_RIVALS] : [];
  const guests = overseasGuests(value).filter(id => read[CH4_GUEST_ARRIVAL_SCENES[id]] === true);
  return [...travelers, ...residents, ...rivals, ...OVERSEAS_GUESTS.filter(id => guests.includes(id))];
}

/**
 * 済ませた記録（{ cast, invited }）。cast はグループ場面にいた人、invited は解散後に誘った恋人（誘わなければ null）。
 * 旧版（3か所選ぶ版）の記録 { picks } も「済ませた」として読む（cast に picks を入れる）。無ければ null。
 */
export function chapterFourBeachRecord(value) {
  const raw = value?.flags?.[KEY];
  if (!raw || typeof raw !== "object") return null;
  if (Array.isArray(raw.cast)) return { cast: [...raw.cast], invited: typeof raw.invited === "string" ? raw.invited : null };
  return Array.isArray(raw.picks) ? { cast: [...raw.picks], invited: null } : null;
}

/**
 * 砂浜へ行けるか。前夜の part の間、別便の到着を読み終えた後、前夜祭が始まる前、前夜の過ごし方を記録する前、
 * まだ行っていない時だけ。誰もいなければ出さない。大会の後・前夜祭が始まった後の保存には足さない（強制イベントだが、旧保存へ遡って差し込まない）。
 */
export function chapterFourBeachDue(value) {
  const progress = chapterFourProgress(value);
  if (progress.part !== "eve" || value?.flags?._ch4_evening || chapterFourBeachRecord(value)
    || CH4_FESTIVAL_STARTED.some(id => progress.read[id] === true) || chapterFourArrivalsDue(value).length) return false;
  // 水着回なので、ヒロイン（ドバイに住むヌールを含む）が一人もいない時は出さない（男の枠だけの砂浜にしない）。
  const men = new Set([...CH4_BEACH_RIVALS, ...OVERSEAS_GUESTS]);
  return chapterFourBeachCast(value).some(id => !men.has(id));
}

/** 解散のあとに誘える人: 今砂浜にいる恋人（顔ぶれの順）。いなければ空で、「誰か誘う？」は出さない。 */
export function chapterFourBeachInvitees(value, cast = chapterFourBeachCast(value)) {
  const lovers = new Set(value?.lovers || []);
  return cast.filter(id => lovers.has(id) && Object.hasOwn(CH4_BEACH_LOVER_SCENES, id));
}

/**
 * グループ場面を一本につないだ台本（導入から解散まで）。cast はその場にいる人（並びは顔ぶれの順）。dialogues は台詞の表（DB.dialogues）。
 * いない人の join / wave は入れない。サメちゃんの分岐（branches）は、つないだ台本へそのまま持ち込む。状態は変えない。
 */
export function chapterFourBeachScript(cast, dialogues) {
  const people = (cast || []).filter(id => CH4_BEACH_PEOPLE.includes(id));
  const scenes = [CH4_BEACH_SCENES.open, CH4_BEACH_SCENES.groupOpen, ...(people.length >= 2 ? [CH4_BEACH_SCENES.many] : []),
    ...people.map(id => CH4_BEACH_SCENES.join[id]), CH4_BEACH_SCENES.wave, ...people.map(id => CH4_BEACH_SCENES.waves[id]),
    CH4_BEACH_SCENES.dusk];
  const branches = {};
  for (const id of scenes) {
    for (const [key, lines] of Object.entries(dialogues[id]?.branches || {})) {
      if (Object.hasOwn(branches, key)) throw new Error(`水着回の分岐名が重なっています: ${key}`);
      branches[key] = lines;
    }
  }
  return { dialogue_id: CH4_BEACH_GROUP_SCENE, lines: scenes.flatMap(id => dialogues[id]?.lines || []), branches };
}

/**
 * 済ませたことを確定する唯一の入口（締めまで読んだ時だけ ch4.js が呼ぶ）。顔ぶれは今の砂浜（chapterFourBeachCast）のまま記録する。
 * invited は誘った恋人（今いる恋人の一人だけ）か null。好感度・能力・お金・日付・前夜の記録は変えない。
 */
export function commitChapterFourBeach(value, invited = null) {
  if (!chapterFourBeachDue(value)) return false;
  if (invited !== null && !chapterFourBeachInvitees(value).includes(invited)) return false;
  value.flags[KEY] = { cast: chapterFourBeachCast(value), invited };
  return true;
}
