// 第4章の大会当日の朝（4-4・SPC28・2026-11-15 オーナー採用）。大会の場面（ch4_tournament_start）の前に一度だけ読む。
// 導入（なると宿のロビー）→ 来てくれた人の一言（その場にいる人だけ。恋人を先に、最大 CH4_MORNING_CHEERS_MAX 人）→ 締め（会場まで歩く・開場前の舞台袖の控室。VOL21 第2弾）。
// その場にいる人は砂浜の顔ぶれと同じ決まり（ch4-beach.js の chapterFourBeachCast。同行者・到着を読んだ人・会ったヌール・♥5の男の友人）。
// なるは一緒に歩くので一言の枠には入れない。好感度・能力・お金・日付は動かさない。読み終えた時だけ旗を立てる。
import { chapterFourBeachCast, CH4_BEACH_RIVALS } from "./ch4-beach.js";
import { chapterFourJudges } from "./ch4-tournament-state.js";
import { noorBoardLines } from "./ch4-desert-progress.js";

export const CH4_MORNING_FLAG = "_ch4_morning_done";
export const CH4_MORNING_CHEERS_MAX = 4;
const CHEER_IDS = Object.freeze(["tsumugi", "minto", "rio", "ageha", "mashiro", "samechan", "hiyori", "noor",
  "adam", "kumicho", "kuraudo", "ayatori", "steve", "volk"]);
export const CH4_MORNING_SCENES = Object.freeze({
  open: "ch4_tournament_morning_open", crowd: "ch4_tournament_morning_crowd", more: "ch4_tournament_morning_more",
  close: "ch4_tournament_morning_close",
  cheers: Object.freeze(Object.fromEntries(CHEER_IDS.map(id => [id, `ch4_morning_cheer_${id}`]))),
});
// 結果発表のあと（#3097 第3弾・VOL23）: 朝に一言をくれた同じ人が、客席から降りてきて一言ずつ。恋人には恋人の台本。
// ヌールと男の友人は恋人にならないので、友人の台本だけ。
const AFTER_LOVER_IDS = Object.freeze(["tsumugi", "minto", "rio", "ageha", "mashiro", "samechan", "hiyori"]);
export const CH4_AFTER_SCENES = Object.freeze({
  open: "ch4_tournament_after_open", more: "ch4_tournament_after_more", close: "ch4_tournament_after_close",
  cheers: Object.freeze(Object.fromEntries(CHEER_IDS.map(id => [id, `ch4_after_cheer_${id}`]))),
  lovers: Object.freeze(Object.fromEntries(AFTER_LOVER_IDS.map(id => [id, `ch4_after_cheer_${id}_lover`]))),
});
// 決勝で、つむぎが描かずに見る一拍（TSG17・TSG53・#5697②）。ch4_final の、炭を寄せる手を止めて客を待つ心の声の後ろに差し込む。
export const CH4_TSUMUGI_GLANCE = Object.freeze({ id: "ch4_final_tsumugi_glance", after: "（炭を寄せるのは この人がホースを置いてからだ）" });
export const CH4_MORNING_FILES = Object.freeze({ ch4_morning: Object.freeze([CH4_MORNING_SCENES.open, CH4_MORNING_SCENES.crowd,
  CH4_MORNING_SCENES.more, CH4_MORNING_SCENES.close, ...Object.values(CH4_MORNING_SCENES.cheers), CH4_TSUMUGI_GLANCE.id,
  CH4_AFTER_SCENES.open, CH4_AFTER_SCENES.more, CH4_AFTER_SCENES.close,
  ...Object.values(CH4_AFTER_SCENES.cheers), ...Object.values(CH4_AFTER_SCENES.lovers)]) });

/** 朝に一言をくれる人（恋人を先に、その後は砂浜の顔ぶれの順。最大 CH4_MORNING_CHEERS_MAX 人）と、ほかにも来ている人がいるか。 */
export function chapterFourMorningCheers(value) {
  const lovers = new Set(value?.lovers || []);
  const present = chapterFourBeachCast(value).filter(id => !CH4_BEACH_RIVALS.includes(id) && CH4_MORNING_SCENES.cheers[id]);
  const ordered = [...present.filter(id => lovers.has(id)), ...present.filter(id => !lovers.has(id))];
  return { cheers: ordered.slice(0, CH4_MORNING_CHEERS_MAX), more: ordered.length > CH4_MORNING_CHEERS_MAX, present: ordered };
}

/** つむぎが決勝の会場にいるか（同行者か、別便の到着を読んだ。砂浜・朝の一言と同じ顔ぶれの決まり）。 */
export const chapterFourTsumugiPresent = value => chapterFourBeachCast(value).includes("tsumugi");

/**
 * 決勝（ch4_final）に、客席のつむぎのペンが止まる一拍を差し込んだ台本。つむぎがいない旧保存や、
 * 差し込む位置の台詞が無い時は元の台本のまま。好感度・能力・お金・日付は動かさない。
 */
export function chapterFourFinalTsumugi(source, value, dialogues) {
  const glance = dialogues[CH4_TSUMUGI_GLANCE.id]?.lines;
  const at = source.lines.findIndex(line => line.text === CH4_TSUMUGI_GLANCE.after);
  if (!glance?.length || at < 0 || !chapterFourTsumugiPresent(value)) return source;
  return { ...source, lines: [...source.lines.slice(0, at + 1), ...glance, ...source.lines.slice(at + 1)] };
}

/** 朝を読むか（大会の場面をまだ読んでいない・朝をまだ読み終えていない）。 */
export const chapterFourMorningDue = (value, startRead) => !startRead && value?.flags?.[CH4_MORNING_FLAG] !== true;

/** 読む台本（一本の会話につないだもの）。dialogues は台詞の表（DB.dialogues）。 */
export function chapterFourMorningScript(value, dialogues) {
  const lines = id => dialogues[id]?.lines || [];
  const { cheers, more } = chapterFourMorningCheers(value);
  return {
    dialogue_id: "ch4_tournament_morning",
    lines: [
      ...lines(CH4_MORNING_SCENES.open),
      ...(cheers.length ? lines(CH4_MORNING_SCENES.crowd) : []),
      ...cheers.flatMap(id => {
        const rows = lines(CH4_MORNING_SCENES.cheers[id]);
        return id === "noor" ? noorBoardLines(value, rows) : rows;
      }),
      ...(more ? lines(CH4_MORNING_SCENES.more) : []),
      ...lines(CH4_MORNING_SCENES.close),
    ],
    // 控室の王煙楼は、前夜祭の答えを一言だけ返す（#5225）。つないだ台本でも分岐先を引けるよう、締めの場面の分岐を持ち込む。
    ...(dialogues[CH4_MORNING_SCENES.close]?.branches ? { branches: dialogues[CH4_MORNING_SCENES.close].branches } : {}),
  };
}

/**
 * 結果発表（ch4_result・優勝の時だけ読む）の後ろに、来てくれた人の一言をつないだ台本。顔ぶれは朝と同じ
 * （chapterFourMorningCheers）。ただし、つむぎは枠から外れても必ず入れる。誰も来ていなければ元の台本のまま。
 * 好感度・能力・お金・日付は動かさない。
 */
export function chapterFourResultScript(source, value, dialogues) {
  const { cheers: picked, present } = chapterFourMorningCheers(value);
  // 観戦中に続いてつむぎの目に光が戻る祝福の場面（#5697）。一言の枠（恋人が先）から外れても最後に必ず降りてくる。
  const cheers = present.includes("tsumugi") && !picked.includes("tsumugi") ? [...picked, "tsumugi"] : picked;
  const more = present.length > cheers.length;
  // 第4章の旧試合では実際に審査した人物だけが講評する。
  const judges = chapterFourJudges(value?.flags?._ch4?.match);
  const mainLines = judges.includes("dr_charcoal") ? source.lines
    : source.lines.filter(line => line.speaker !== "dr_charcoal");
  if (!cheers.length) return mainLines === source.lines ? source : { ...source, lines: mainLines };
  const lines = id => dialogues[id]?.lines || [];
  const lovers = new Set(value?.lovers || []);
  return {
    ...source,
    lines: [
      ...mainLines,
      ...lines(CH4_AFTER_SCENES.open),
      ...cheers.flatMap(id => lines(lovers.has(id) && CH4_AFTER_SCENES.lovers[id] || CH4_AFTER_SCENES.cheers[id])),
      ...(more ? lines(CH4_AFTER_SCENES.more) : []),
      ...lines(CH4_AFTER_SCENES.close),
    ],
  };
}
