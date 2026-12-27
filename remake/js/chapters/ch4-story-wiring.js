// 第4章（ドバイ）の大会前夜を、data/story_routes.json の選択関数（core/story-routes.js）へつなぐ
// DOMを持たないアダプタ（#1895）。第3章の ch3-story-wiring.js に倣う。再生・保存・UIは ch4.js が担う。
import { selectStoryEvening } from "../core/story-routes.js";
import { overseasCompanion } from "../core/overseas-companion.js";
import { CH4_GUEST_ARRIVAL_SCENES, CH4_SUMI_CALL, chapterFourProgress } from "./ch4-progress.js";

const GUEST_REPLIES = Object.freeze({
  [CH4_GUEST_ARRIVAL_SCENES.kumicho]: "俺は今夜、前夜祭に行ってきます",
  [CH4_GUEST_ARRIVAL_SCENES.kuraudo]: "じゃあ、そのコートが目印ですね",
  [CH4_GUEST_ARRIVAL_SCENES.ayatori]: "じゃあ、俺は今夜の支度をしてきます",
  [CH4_GUEST_ARRIVAL_SCENES.steve]: "前夜祭で、時間を忘れないようにします",
  [CH4_GUEST_ARRIVAL_SCENES.volk]: "じゃあ、俺、ちょっと外に出てきます",
});

/** つむぎの同行と、前夜祭の予定を話した男の友人の到着は、どちらも既存の記録だけを見る。 */
export function chapterFourVisitScript(source, value) {
  const id = source.dialogue_id;
  if (id === CH4_SUMI_CALL && overseasCompanion(value).companion === "tsumugi") {
    return { ...source, lines: source.lines.map(line => {
      if (line.cue === "sumi_bowl") return { ...line, text: "ボウルは、常連が洗ってった" };
      if (line.cue === "sumi_bowl_reply") return { ...line, text: "うちのお客さんが？" };
      return line;
    }) };
  }
  if (!GUEST_REPLIES[id]) return source;
  const { read } = chapterFourProgress(value);
  if (!Object.values(CH4_GUEST_ARRIVAL_SCENES).some(other => other !== id && read[other] === true)) return source;
  return { ...source, lines: source.lines.map(line =>
    line.cue === "festival_plans" ? { ...line, text: GUEST_REPLIES[id] } : line) };
}

// loadDialogues が読む追加分（ファイル→場面ID）。第4章で再生しうる前夜デート（全員）と、重なった予定の保留。
// 第3章のスティーブの茶化し（near_conflict）は第4章では選ばれないので読まない。
export const CH4_EVENING_DIALOGUE_FILES = Object.freeze({
  tournament_dates: Object.freeze(["tournament_date_tsumugi", "tournament_date_minto", "tournament_date_rio",
    "tournament_date_ageha", "tournament_date_mashiro", "tournament_date_samechan", "tournament_date_hiyori",
    "tournament_date_noor"]),
  relationship_conflicts: Object.freeze(["tournament_evening_overlap"]),
});

// 前夜の会話に使うドバイの夜の街。
export const CH4_EVENING_BG = "bg_dubai_street_night";

/**
 * 前夜の context（location_contract 準拠）。好感度・渡航予定だけから恋人や到着を作らない。
 * - present: 出発前に選んだ同行者（同じ便で来ている）と、別便の応援のうち到着場面（routes.romance[id].arrival）を
 *   読み終えた人。到着の記録が無い別便の人は、その場に出さない。到着場面は前夜祭の日に ch4.js の renderEve で
 *   読む（ch4-progress.js の chapterFourArrivalsDue）。友人版で来た人（ましろ・つむぎ・♥5の友人）は恋人ではないので数えない。
 * - selected/accepted: 前夜の約束。第4章にはLIMEの予約が無いので、前夜カードで本人を誘った時だけ渡す。
 * - unresolved: 常に空。重なった予定は保留し、本格的な修羅場はエンディング後（第3章と同じ）。
 * - ドバイに住む恋人（ヌール・romance[id].resident === "dubai"・DSR20）は到着場面なしで、前夜も同じ街にいる。
 */
export function chapterFourEveningContext(routes, value, selected = null) {
  const { companion, supports } = overseasCompanion(value);
  const { read } = chapterFourProgress(value);
  const residents = (value.lovers || []).filter(id => routes.romance[id]?.resident === "dubai");
  const present = [companion, ...supports.filter(id => read[routes.romance[id]?.arrival] === true), ...residents]
    .filter((id, index, all) => id && all.indexOf(id) === index);
  return { present, selected, accepted: selected ? [selected] : [], unresolved: [] };
}

export function selectChapterFourEvening(routes, value, selected = null) {
  return selectStoryEvening(routes, value, chapterFourEveningContext(routes, value, selected));
}

/** 前夜に誘える恋人。同じ場所にいる恋人がちょうど1人で、その人とのデートが成立する時だけ（それ以外は null）。 */
export function chapterFourEveningPartner(routes, value) {
  if (selectChapterFourEvening(routes, value).kind !== "rest") return null;
  const lovers = new Set(value.lovers || []);
  const local = chapterFourEveningContext(routes, value).present.filter(id => lovers.has(id));
  return local.length === 1 && selectChapterFourEvening(routes, value, local[0]).kind === "date" ? local[0] : null;
}

/** 前夜の解決記録（保存用。flags._ch4_evening）。deferred は第3章の茶化し専用なので第4章では常に空。 */
export const chapterFourEveningRecord = result => ({ kind: result.kind, participants: [...result.participants] });

/**
 * 前夜にヌールと過ごした記録（完読後の flags._ch4_evening が date で、参加者にヌール）。前夜の「残る／帰る」は問わない。
 * 休んだ・別の人・予定の重なり・記録なしでは false。交際や好感度だけでは判定しない（#5260）。
 */
export const chapterFourNoorEveDate = value => {
  const evening = value?.flags?._ch4_evening;
  return evening?.kind === "date" && Array.isArray(evening.participants) && evening.participants.includes("noor");
};

// 前夜の「カフェ・オアシス。終わったら、ここ」「ミントティー、二つ用意しとく」の回収（#5260）。
// 勝った時は千翠が去った後、屋敷へ向かう前にカフェへ。負けた時はトングをしまった後、CONTINUE の前に写真が一枚。
const CH4_NOOR_STAR = Object.freeze({
  win: Object.freeze([
    { type: "bg", bg: "res://assets/backgrounds/bg_dubai_cafe_salim_day.png" },
    { speaker: "", face: "", text: "地図を開く前に、カフェ・オアシスの前で手を振る人が見えた。" },
    { speaker: "noor", face: "smile", text: "おかえり、ハジメ。迷わなかった？" },
    { speaker: "hajime", face: "smile", text: "はい。星、一つで十分でした" },
    { speaker: "", face: "", text: "グラスを二つ、軽く合わせた。ひと口飲んだら、やっと「ただいま」が出た。" },
  ]),
  loss: Object.freeze([
    { speaker: "", face: "", text: "ヌールさんから写真が一枚届いた。湯気の立つグラスが二つ。" },
    { speaker: "hajime", face: "normal", text: "……今、行きます" },
  ]),
});

/** 大会後の場面（勝ち: ch4_sensu_old_rival、負け: ch4_defeat）の末尾に、前夜にヌールと過ごした時だけ足す。 */
export function chapterFourNoorStarScript(source, value, outcome) {
  if (!chapterFourNoorEveDate(value) || !CH4_NOOR_STAR[outcome]) return source;
  return { ...source, lines: [...source.lines, ...CH4_NOOR_STAR[outcome].map(line => ({ ...line }))] };
}
