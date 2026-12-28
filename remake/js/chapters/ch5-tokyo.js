// 第5章の東京（#2033 D）。勝負の日を決める前の自由行動で、Dr.fookah の配送便に乗せてもらって東京へ行ける。
// オーナー指定（2026-11-02）: 東京はムカイさんの屋根裏に好きなだけ泊まれて、好きな時に帰れる。
// 交通（FIN13・オーナー「東京は配送便で」）: 問屋街から東京店へ葉を運ぶ車に乗せてもらうので運賃はかからない。
// 便は昼に出て夜に着く（その日の昼と夜の2行動）。帰りも同じ。決まりは chapters/ch5-travel.js。
// 最初に乗る日は、Dr.fookah の裏口で店員に乗せてもらう話になる（ch5_tokyo_van_first）。
// 行き先: mukai（手伝い）・Smoke & Glory（スティーブ）・鉄の煙（ヴォルク）・煙幕（洞吹）・公園・裏口のてつこ・東京の店・屋根裏・地元へ帰る。
// 第3章の東京と同じく、サクッとジム（会員の時だけ）とクラブSEAM（夜だけ・時間は使わない）にも寄れる（#2033）。
// mukai では、ましろとの小会話と関係別の時間をシフトと別に選べる。
// 洞吹の煙幕は、期間限定の間借りが好評につき全国大会のあとも延長営業している（#3676・2026-11-15 オーナー指示）。
// 第3章の帰郷の朝（ch3_enmaku_cleanup）で延長が決まる。福岡の店はバイトが回している。
// 台詞は data/dialogue/ch5_tokyo.json（てつこと夜の公園は第3章の場面を使う）。現在地は flags._ch2_region = "tokyo"。
import { ROKURO_PLACE, workshopOpen } from "../core/rokuro.js";
import { chapterFiveTalkIds } from "./ch5-talks.js";
import { state, save, timeOfDay, markMet } from "../core/state.js";
import { DB, loadConfessionDialogue, sceneBg } from "../core/data.js";
import { setBg, toast } from "../core/ui.js";
import { vanRide } from "../core/scene-motions.js";
import { play } from "../vn/engine.js";
import { readDialogues } from "../core/chapter-data.js";
import { chainStageAt, recordChapterFiveTalk } from "./visit-chains.js";
import { chainVisitDue, playChainStage } from "./visit-chain-play.js";
import { addMoney, addStamina, earnStat, gainAffinity, visitAffinity, earnSceneCompletion } from "../core/stats.js";
import { spendableMoney } from "../core/travel-budget.js";
import { tokyoVanBlock, TOKYO_VAN_SLOTS } from "./ch5-travel.js";
import { openShop } from "../daily/shop.js";
import { TOKYO_VISIT_COST, quietTurn } from "../daily/spots.js";
import { modal } from "../core/ui.js";
import { runMukaiShift, loadMukaiShift, MUKAI_SHIFT_STAMINA, mukaiShiftPayText, mukaiWorkShift, takeMukaiSeat } from "./tokyo-mukai.js";
import { loverMilestonesDue, prepareLoverMilestones, readLoverMilestone } from "./lover-entry.js";
import { reflectAt } from "../daily/reflection.js";
import { TOKYO_OUTINGS, TETSUKO_NAME_SCENE, hearTetsukoName, outingDialogueId, outingCounts, OUTINGS_FLAG } from "./ch3-outing-progress.js";
import { tetsukoDropIn, tetsukoPlayedToday } from "../minigames/tetsuko-model.js";
import { tetsukoBackdoorText } from "../minigames/tetsuko-shop.js";
import { consultLessons } from "../core/growth.js";
import { keepDailyHud } from "../daily/hud.js";
import { finaleAtVisit, playFinale, playQuestionVisit, questionVisitDue } from "../daily/bonds.js";
import { romanceRouteEligible } from "../daily/romance.js";
import { mashiroTimeOpen, spendMashiroTime, MASHIRO_TIME_FILE, MASHIRO_TIME_SCENES } from "./mashiro-time.js";
import { petitAfterDate } from "../daily/petit-shuraba.js";
import { bondAfterNext, markBondAfterRead, loadBondAfterScenes } from "../core/bond-after.js";

export const TOKYO = "tokyo";
const ATTIC_FLAG = "_ch5_tokyo_attic"; // ムカイさんに屋根裏を貸してもらった（最初の到着の場面を読んだ）
const VAN_FLAG = "_ch5_tokyo_van"; // Dr.fookah の配送便に乗せてもらう話を読んだ（最初に「東京へ」を選んだ日）
const HOME_ID = "ch5_tokyo_home";
const TALKS_FLAG = "_ch5_tokyo_talks"; // 小会話の巡回の回数（人ごと）
const MASHIRO_TALKS = chapterFiveTalkIds("ch5_tokyo_mashiro");
const MASHIRO_PLACE = "ch5_tokyo_mashiro";
const MASHIRO_TIME_STAMINA = -10; // 第3章の mukai で過ごす時間と同じ（ch3-tokyo-daily.js の readMashiroBond）
const ATTIC_BG = "bg_mukai_attic"; // ムカイさんの店の上の屋根裏（2026-11-02 採用）。夜は既存の夜の暗転を共用する

// 座標は東京の地図（bg_tokyo_map_*）に対する百分率。第3章の TOKYO_MAP_PLACES と同じ位置。
const spot = fields => Object.freeze({ region: TOKYO, kind: "ch5_tokyo", ...fields });
/** 第5章の東京の店で迎える♥5の締めくくり（スティーブ #2705・ヴォルク 2026-11-07 オーナー指示「スティーブと揃える」）。 */
const TOKYO_FINALES = Object.freeze(["ayatori", "steve", "volk"]);
/** この来店が♥5の締めくくりになるか（performTokyoSpot の分岐と、地図の利用料 cost の両方がこれを見る）。 */
const finaleVisit = entry => TOKYO_FINALES.includes(entry.charId) && finaleAtVisit(entry.charId);
// 洞吹・スティーブ・ヴォルクの店。第5章の締めくくりの来店はいつも代金を取らないので、その間は地図の利用料も0にして、4,000円に
// 足りない日でも入れる（第3章の ch3-tokyo-daily.js の cost と同じ考え方。第3章は払える日に一台も選べるので、足りない日だけ0）。
// ふだんの来店は TOKYO_VISIT_COST。
const rivalSpot = fields => Object.freeze(Object.defineProperty({ region: TOKYO, kind: "ch5_tokyo", ...fields }, "cost", {
  enumerable: true, get: () => finaleVisit(fields) ? 0 : TOKYO_VISIT_COST }));
export const TOKYO_SPOTS = Object.freeze([
  spot({ id: "ch5_tokyo_mukai", label: "mukai", area: "高架下の商店街", x: 29.6, y: 62.7, theme: "baito", glyph: "店", face: "mukai_master",
    preview: "bg_mukai_shop", stamina: MUKAI_SHIFT_STAMINA, shift: true, talks: ["ch5_tokyo_mukai_help", "ch5_tokyo_mukai_help_b", "ch5_tokyo_mukai_help_c"],
    desc: "ムカイさんの店。ましろと話しながら、客席で一服できる。" }),
  rivalSpot({ id: "ch5_tokyo_steve", charId: "steve", label: "Smoke & Glory", area: "スティーブの店", x: 23.3, y: 36.1, theme: "rival", glyph: "煙", face: "steve",
    preview: "bg_steve_shop", stamina: -16, stat: "technique",
    talks: chapterFiveTalkIds("ch5_tokyo_steve"), desc: "タイマーの並ぶ店。二口目までの一台。" }),
  rivalSpot({ id: "ch5_tokyo_volk", charId: "volk", label: "鉄の煙", area: "ヴォルクの店", x: 55.9, y: 40.4, theme: "rival", glyph: "煙", face: "volk",
    preview: "bg_volk_shop", stamina: -16, stat: "insight",
    talks: chapterFiveTalkIds("ch5_tokyo_volk"), desc: "温度計の立つ店。測ってから、客に聞く。" }),
  // 洞吹の煙幕（延長営業・#3676）。第3章の東京の地図の位置（45.3, 49.7）は、第5章だけにある帰りの配送便の札・屋根裏と重なるので、
  // 鉄の煙と公園のあいだの空いた所に置く（PC・スマホ横の両方で、ほかのピンや札と重ならないことを確かめた）。
  // 間借りを延長した後の締めくくりは、第3章を逃した人だけ。会っている保存だけ地図に出る（charId）。
  rivalSpot({ id: "ch5_tokyo_saku", charId: "ayatori", label: "煙幕", area: "洞吹の店", x: 58, y: 62, theme: "rival", glyph: "煙", face: "ayatori",
    preview: "bg_yohaku_shop", stamina: -16, stat: "insight",
    talks: ["ch5_tokyo_saku", "ch5_tokyo_ayatori_b", "ch5_tokyo_ayatori_c", "ch5_tokyo_saku_d", "ch5_tokyo_saku_e", "ch5_tokyo_saku_f", "ch5_tokyo_saku_g", "ch5_tokyo_saku_h"], desc: "好評につき延長中の間借り店。お茶と、ノートの続き。" }),
  spot({ id: "ch5_tokyo_kumogama", ...ROKURO_PLACE, kind: "shop", noTime: true, desc: "工房に預けたハガルを受け取る。" }),
  spot({ id: "ch5_tokyo_park", walk: true, label: "公園", area: "池のある公園", x: 69, y: 62, theme: "park", glyph: "園", preview: "bg_tokyo_park",
    stamina: 20, desc: "何も決めずに歩いて、少し体を休める。" }),
  // 裏口のてつこは地図の行き先にせず、mukai のシフトの帰りに会う（VOL11）。
  spot({ id: "ch5_tokyo_shop", kind: "shop", label: "Dr.fookah 東京店", area: "駅前の店", x: 15, y: 51, theme: "shop", glyph: "卸",
    preview: "bg_fookah_tokyo", desc: "東京の店。第3章と同じ品ぞろえ。" }),
  spot({ id: "ch5_tokyo_attic", label: "屋根裏", area: "mukaiの上", x: 45, y: 63, theme: "rest", glyph: "休", preview: ATTIC_BG,
    stamina: 55, desc: "ムカイさんの屋根裏で休む。体力が大きく戻る。" }),
  // サクッとジム（無人のジム）: 会員の時だけ地図に出す（ch5-daily.js）。gym の印で、地元と共通の体力上限を伸ばす（daily/calendar.js）。
  // 経験値の鍵は、第5章のほかの行き先と同じくこの行き先の id（第3章の東京の店とは分ける）。
  spot({ id: "ch5_tokyo_gym", freshnessKey: "tokyo:gym", label: "サクッとジム", area: "高架下のジム", x: 34.9, y: 75.9, theme: "gym", glyph: "体", preview: "bg_choizap",
    stamina: -8, stat: "charm", gym: true, desc: "全国の店で使える会員証で、体を動かす。" }),
  // クラブSEAM（DJ・セットを回し終えて帰ると1行動・MGX04）: 夜だけ。店主の針間ヨルに会うまでは「地下の店」と出す（daily/map.js の charId・unknownLabel）。
  spot({ id: "ch5_tokyo_club", charId: "yoru", label: "クラブSEAM", area: "路地の地下", x: 86, y: 50, theme: "stadium", glyph: "♪", night: true,
    unknownLabel: "地下の店", unknownDesc: "地下から低い音がする。のぞいてみる。",
    preview: "bg_club_seam_entrance", desc: "セットを選んで曲をつなぐ。" }),
  // 第3章と同じ池の弁天堂。参拝は時間を使わない。
  spot({ id: "ch5_tokyo_shrine", reflect: "tokyo_shrine", label: "池の弁天堂", area: "公園の池", x: 91, y: 73, theme: "rest", glyph: "弁",
    preview: "bg_tokyo_benten", desc: "池に浮かぶ小さなお堂に手を合わせる。時間は使わない。" }),
  // 帰りも東京店から出る配送便（地図の絵は配送便のアイコン #3022。新幹線の駅の絵は使わない）。
  // ピンの位置は、駅の絵だった頃（y: 20）と同じ所に見えるよう少し下げたもの。
  spot({ id: HOME_ID, label: "地元へ帰る（配送便）", area: "Dr.fookah 東京店の帰りの便", x: 40, y: 28, theme: "rest", glyph: "便", preview: "bg_street",
    desc: "配送便で橙須へ帰る（無料）。昼に出て夜に着くので、今日の2行動を使う。" }),
]);

/** 地元の地図に出す「東京へ（配送便）」。昼だけ出る。 */
// 位置: サクッとジム・観音堂・路上占いの出る場所と重ならない左端（新幹線の駅のアイコンだった頃に #2371 で決めた場所）。
// 駅の絵の頃（y: 40）と同じ所に見え、電車の「駅」（15,36）に重ならないよう少し下げた。
export const TO_TOKYO_SPOT = Object.freeze({
  id: "ch5_to_tokyo", kind: "ch5_tokyo", label: "東京へ（配送便）", area: "Dr.fookah の搬入口", x: 8, y: 48, theme: "stadium", glyph: "便",
  preview: "bg_shop",
  desc: "Dr.fookah の配送便に乗せてもらう（往復無料）。昼に出て夜に着くので、今日の2行動を使う。ムカイさんの屋根裏に好きなだけ泊まれる。",
});

// 配送便は昼だけ。乗れない時もピンは残し、理由を出す（ドバイの砂丘と同じ見せ方）。
const vanPin = (entry, value) => {
  const blocked = tokyoVanBlock(value);
  return blocked ? Object.freeze({ ...entry, unavailable: blocked.why, unavailableTag: blocked.tag }) : entry;
};
/** 地元の地図に出す今の「東京へ（配送便）」。 */
export const chapterFiveTokyoPin = (value = state) => vanPin(TO_TOKYO_SPOT, value);
// 通いの続き（chapters/visit-chains.js）の段が読める店は「！」。無い時は付けず、いつもの判定（締めくくり等・daily/spots.js）に任せる。
// 代金（rivalSpot の cost）は読み出しのたびに決まるので、写しも同じ getter を持たせる。
const chainPin = (entry, value) => (chainStageAt(value, entry.id)
  || entry.charId && bondAfterNext(value, entry.charId)?.kind === "story"
  || entry.shift && value.met?.mashiro && (bondAfterNext(value, "mashiro")?.kind === "story" || chainStageAt(value, MASHIRO_PLACE)
    || value === state && !!mashiroBondDue()))
  ? Object.freeze(Object.defineProperties({}, { ...Object.getOwnPropertyDescriptors(entry), hasNew: { value: () => true, enumerable: true } }))
  : entry;
/** 東京の地図に出す今の行き先（帰りの配送便は昼だけ）。 */
export const tokyoSpotsNow = (value = state) => TOKYO_SPOTS.filter(entry => entry.id !== "ch5_tokyo_kumogama" || workshopOpen(value)).map(entry => entry.id === HOME_ID ? vanPin(entry, value)
  : entry.shift ? Object.freeze({ ...chainPin(entry, value), workShift: mukaiWorkShift(), sideVisit: tetsukoDropIn(value),
    desc: `${entry.desc} 店番は${mukaiShiftPayText(value)}。` })
  : chainPin(entry, value));

export const inTokyo = (value = state) => value?.flags?._ch2_region === TOKYO;
const REST_SCENES = ["ch5_tokyo_attic_rest", "ch5_tokyo_attic_rest_b", "ch5_tokyo_attic_rest_c"];
const SCENES = TOKYO_SPOTS.flatMap(entry => entry.talks || []).concat(["ch5_tokyo_van_first", "ch5_tokyo_go", "ch5_tokyo_back", "ch5_tokyo_arrival", "ch5_tokyo_breakfast", "ch5_tokyo_park_day", ...REST_SCENES,
  "ch5_tokyo_gym_day", "ch5_tokyo_gym_night", "ch5_ayatori_bond_finale", "ch5_steve_bond_finale", "ch5_volk_bond_finale", ...MASHIRO_TALKS]);
// てつこのお世話は第3章の続き（通うほど懐いていく。回数も第3章と同じ記録。ch3-outing-progress.js の stages・loop）
const TETSUKO = TOKYO_OUTINGS.find(outing => outing.id === "tetsuko");
// 公園と サクッとジム は、昼・夜それぞれの小品を順番に読む（SPV03。daily/spots.js の quietTurn）。
// 一本目は第5章の場面、続きは第3章で書いた東京の小品（章に触れない文だけ。「遠征バッジ」の ch3_choizap_app は第3章だけ）。
const PARK_SCENES = Object.freeze({
  day: ["ch5_tokyo_park_day", "ch3_outing_park_walk_day_b", "ch3_outing_park_walk_day_c"],
  night: ["ch3_outing_park_walk_night", "ch3_outing_park_walk_night_b", "ch3_outing_park_walk_night_c"],
});
const GYM_SCENES = Object.freeze({
  day: ["ch5_tokyo_gym_day", "ch3_choizap_lunch", "ch3_choizap_train"],
  night: ["ch5_tokyo_gym_night", "ch3_choizap_locker"],
});
/** 今の時間帯の次の一本 { id, key, count }。読み終えたら flags[key] を count + 1 にする。 */
function quietScene(key, scenes) {
  const night = state.slot >= 1, ids = scenes[night ? "night" : "day"];
  return quietTurn(key, ids, night ? "night" : "") || { id: ids[0], key: null, count: 0 };
}
const readTurn = turn => { if (turn.key) state.flags[turn.key] = turn.count + 1; };
const CH3_ACTIVITY_SCENES = [...GYM_SCENES.day, ...GYM_SCENES.night].filter(id => id.startsWith("ch3_"));
const CH3_SCENES = [...PARK_SCENES.day, ...PARK_SCENES.night].filter(id => id.startsWith("ch3_")).concat(TETSUKO.stages, TETSUKO.loop, TETSUKO_NAME_SCENE);
async function careForTetsuko(owner) {
  const { openTetsukoTime, settleTetsukoTime, tetsukoVisitKey } = await import("../minigames/tetsuko-time.js");
  if (state !== owner || tetsukoPlayedToday(owner)) return false;
  if (!await hearTetsukoName(owner, id => read(id, TETSUKO.bg, owner)) || state !== owner) return false;
  const visitKey = tetsukoVisitKey(owner);
  const stageRead = (outingCounts(owner).tetsuko || 0) < TETSUKO.stages.length;
  if (stageRead && !await read(outingDialogueId(owner, TETSUKO), TETSUKO.bg, owner)) return false;
  if (state !== owner) return false;
  const result = await openTetsukoTime({ value: owner, visitKey,
    bg: sceneBg(TETSUKO.bg, timeOfDay()).url, isCurrent: () => state === owner });
  if (state !== owner || result?.cancelled) return false;
  const settled = settleTetsukoTime(owner, { ...result, visitKey, meaningful: stageRead || !!result?.meaningful });
  if (settled.memoriesSaved) save();
  return settled.committed;
}

// ましろの♥3の問い・♥5の締めくくり・告白（RMC05・2026-12-13 オーナー「みんな5章ラストまで恋愛受け入れは可能としたい」
// 「付き合うかどうかって好感度5のイベントの最後に発生するはず　だからタイミングは割と不問　好感度3のときに恋愛フラグ立てた上で」）。
// 第3章で着地しなかった人だけ、mukai に客として入った時に、小会話の代わりに一本ずつ読む。第3章の任意4場面は求めない
// （daily/bonds.js）。告白は締めくくりの後の来店で、第3章と同じ休日のお茶（confession_mashiro。返事で交際／友人に着地）。
const MASHIRO_BOND_FILE = "ch3_mashiro";
const MASHIRO_BOND_SCENES = Object.freeze(["ch3_mashiro_bond_question", "ch3_mashiro_bond_finale"]);
const MASHIRO_CONFESSION = "confession_mashiro";
/** 今、mukai で読むましろの関係の場面の種類（question / finale / confession）。無ければ null。 */
export function mashiroBondDue() {
  if (state?.chapter !== 5 || !state.met?.mashiro || state.lovers?.includes("mashiro")) return null;
  if (questionVisitDue("mashiro")) return "question";
  if (finaleAtVisit("mashiro")) return "finale";
  return state.finales?.mashiro?.route === "romance" && romanceRouteEligible("mashiro") ? "confession" : null;
}

/** ましろの関係の場面を一本読む（mashiroBondDue の順）。返事・答えは会話の処理（daily/bonds.js・daily/romance.js）が記録する。 */
async function readMashiroBond(spot, owner) {
  const kind = mashiroBondDue();
  const bg = spot.preview;
  if (kind === "question") return await playQuestionVisit("mashiro", { bg, deferSave: true }) && state === owner;
  if (kind === "finale") return await playFinale("mashiro", { bg, deferSave: true }) && state === owner;
  if (kind !== "confession") return false;
  try { await loadConfessionDialogue(); } catch {
    toast("会話を読み込めませんでした。行動は使っていません");
    return false;
  }
  if (state !== owner || mashiroBondDue() !== "confession" || !DB.dialogues[MASHIRO_CONFESSION]?.lines?.length) return false;
  await showBg("bg_home_day", "day"); // 絵は第3章の同じ場面と同じ。休みの日の午後の話なので、夜に選んでも昼の部屋を出す
  if (state !== owner) return false;
  const result = await play(MASHIRO_CONFESSION, { romanceWarningGuilt: true });
  return state === owner && !!result && !result.cancelled;
}

let loading = null;
async function loadTokyoScenes() {
  if ([...SCENES, ...CH3_SCENES, ...CH3_ACTIVITY_SCENES, ...MASHIRO_TIME_SCENES, ...MASHIRO_BOND_SCENES].every(id => DB.dialogues[id]?.lines?.length)) return loadMukaiShift();
  loading ||= Promise.all([readDialogues("ch5_tokyo", SCENES), readDialogues("ch3_outings", CH3_SCENES),
    readDialogues(MASHIRO_TIME_FILE, MASHIRO_TIME_SCENES), readDialogues("ch3_activities", CH3_ACTIVITY_SCENES),
    readDialogues(MASHIRO_BOND_FILE, MASHIRO_BOND_SCENES), loadMukaiShift().then(() => ({}))])
    .then(([tokyo, ch3, mashiro, activities, bond]) => { Object.assign(DB.dialogues, tokyo, ch3, mashiro, activities, bond); })
    .catch(error => { loading = null; throw error; });
  await loading;
}

/**
 * 東京にいる保存を再開・LOAD した時は、最初の行動の前に東京の台詞を読んでおく。地図の「!」と MENU の「次に会うと」は
 * 締めくくりの台詞が読み込まれているかを見る（daily/bonds.js の finaleDue）ので、読む前は出なかった。
 * 読めなくても地図は開く（行き先を選んだ時に読み直し、失敗ならそこで知らせる）。
 */
export async function preloadTokyoScenes(value = state) {
  if (!inTokyo(value)) return;
  try { await loadTokyoScenes(); } catch { /* 行き先を選んだ時の読み込みで知らせる */ }
}

// 夜は外光のある場所に既存の夜の暗転（tint）を掛ける。屋根裏の絵は昼の光なので、tint を落とさない。
const showBg = (ref, tod) => { const { url, tint } = sceneBg(ref, tod); return setBg(url, { tint }); };

/** 読み終えたら true。中断・LOADは false（代金・体力・既読を残さない）。tod は背景の時間帯（配送便で着く夜など）。 */
async function read(id, bg, owner, tod = timeOfDay(), options) {
  if (bg) await showBg(bg, tod);
  if (state !== owner) return false;
  const result = await play(id, options);
  return state === owner && !!result && !result.cancelled;
}

/**
 * 心得の盤の授業（SPEC 2.6・SBD61）: 会いに行った店で、灯した授業があれば相談して話を聞く（第5章のドバイの屋敷と同じ）。
 * スティーブのタイマーは盤を灯した時に習得する。ピザとシーシャの夜は第3章だけ。
 */
const TOKYO_TEACHERS = Object.freeze({ ch5_tokyo_volk: "volk" });

/** 東京の行き先と「東京へ」の処理。対象外の行き先は null（日常ループの通常の処理へ）。 */
export async function performTokyoSpot(spot, { staminaGuard, holdSaveUntilActionEnds, work, confirmVisitExp } = {}) {
  if (spot.id !== TO_TOKYO_SPOT.id && spot.region !== TOKYO) return null;
  if (work === true && !spot.shift) return { used: false, exerted: false };
  const owner = state;
  try { await loadTokyoScenes(); } catch {
    toast("会話を読み込めませんでした。代金と行動は減っていません。地図から選び直せます");
    return { used: false, exerted: false };
  }
  if (state !== owner) return { used: false, exerted: false };
  if (spot.id === TO_TOKYO_SPOT.id || spot.id === HOME_ID) {
    const blocked = tokyoVanBlock(state);
    if (blocked) { toast(blocked.why); return { used: false, exerted: false }; }
    return spot.id === HOME_ID ? goHome(owner, holdSaveUntilActionEnds) : goToTokyo(owner, holdSaveUntilActionEnds);
  }
  if (spot.reflect) { await reflectAt(spot.reflect); return { used: false, exerted: false }; }
  if (spot.id === "ch5_tokyo_shop") {
    await openShop({ branch: "tokyo" }); // 時間は使わない
    return { used: false, exerted: false };
  }
  if (spot.id === "ch5_tokyo_attic") {
    const turn = quietTurn(spot.id, REST_SCENES);
    if (!turn || !await read(turn.id, ATTIC_BG, owner)) return { used: false, exerted: false };
    owner.flags[turn.key] = turn.count + 1;
    addStamina(spot.stamina);
    return { used: true, exerted: false };
  }
  if (spot.id === "ch5_tokyo_park") {
    // 池のある公園の絵（昼夜の差分あり）。第3章の公園と同じ（ch3-outings.js の OUTING_BG.park）
    const turn = quietScene(spot.id, PARK_SCENES);
    if (!await read(turn.id, spot.preview, owner)) return { used: false, exerted: false };
    readTurn(turn);
    addStamina(spot.stamina);
    return { used: true, exerted: false };
  }
  if (spot.id === "ch5_tokyo_tetsuko") {
    if (!await careForTetsuko(owner)) return { used: false, exerted: false };
    addStamina(spot.stamina);
    return { used: true, exerted: false };
  }
  if (spot.id === "ch5_tokyo_kumogama") {
    const { visitWorkshop } = await import("../daily/rokuro-workshop.js");
    if (inTokyo(owner)) await keepDailyHud(() => visitWorkshop({ isCurrent: () => state === owner }));
    return { used: false, exerted: false };
  }
  if (spot.id === "ch5_tokyo_club") {
    // DJ は一度でもセットを回し終えて帰ると1行動（MGX04）。お金・体力は使わない（daily/dj-club.js）。
    // クラブの場面が HUD を外すので、戻ったら日常の HUD を戻す。
    const { visitDjClub } = await import("../daily/dj-club.js");
    const used = await keepDailyHud(() => visitDjClub({ isCurrent: () => state === owner }));
    return { used, exerted: false };
  }
  if (spot.gym) {
    // 第3章の東京の サクッとジム と同じ手順（体力・魅力・初めて読んだ場面）。昼と夜で場面が違う。
    if (staminaGuard && !(await staminaGuard(spot.stamina))) return { used: false, exerted: false };
    const turn = quietScene(spot.id, GYM_SCENES), scene = turn.id;
    if (!await read(scene, spot.preview, owner)) return { used: false, exerted: false };
    readTurn(turn);
    addStamina(spot.stamina);
    earnStat(spot.stat, 4);
    earnSceneCompletion(scene, owner);
    return { used: true, exerted: true };
  }
  if (!spot.talks) return null;
  // 裏口のてつこ（地図の札の「てつこに会う」、旧入口では店内の選択）。行動も時間も使わない
  const meetTetsuko = async () => {
    await keepDailyHud(() => visitTetsuko(owner));
    if (state === owner && tetsukoPlayedToday(owner)) save();
    return { used: false, exerted: false };
  };
  if (spot.shift && work === "side") return meetTetsuko();
  if (spot.shift && work !== true) {
    // 客として入ったら、そのままましろと話しながら一服する。店では選ばせない（2026-12-26 オーナー「ましろとはなすのも客席で
    // 一服すると同じでいい　特別に何しようとか無くても」）。仕事を分けていない旧入口だけ、シフト・てつこも含めて店内で選ぶ。
    const loverReady = await prepareLoverMilestones(["mashiro"]);
    if (state !== owner) return { used: false, exerted: false };
    if (!loverReady && owner.lovers?.includes("mashiro")) toast("恋人の会話を読み込めませんでした。もう一度お試しください");
    const mashiroMilestoneDue = () => loverMilestonesDue(["mashiro"]).length > 0;
    const loverTime = loverReady && mashiroTimeOpen(state, { milestoneDue: mashiroMilestoneDue() });
    let friendTalk = bondAfterNext(state, "mashiro");
    if (friendTalk?.kind !== "story") friendTalk = null;
    const customer = work === false, cat = customer ? null : tetsukoDropIn(owner);
    // 帰りに裏口をのぞける。今日もう遊んだ日は聞かない
    const thenTetsuko = async result => {
      if (customer && result.used && state === owner && !tetsukoPlayedToday(owner)) await offerTetsuko(owner);
      return result;
    };
    const talk = loverTime ? { label: "ましろと過ごす（恋人）", value: "lover", test: "tokyo-mukai-lover" }
      : friendTalk || state.met?.mashiro ? { label: "ましろと話す", value: friendTalk ? "friend" : "talk", test: "tokyo-mukai-friend" } : null;
    if (customer || talk || cat) {
      const pick = customer ? talk?.value || "seat" : await modal({ title: "mukai", className: "tokyo-visit-choice", body: "何をしよう。", options: [
        ...(talk ? [{ ...talk, primary: true }] : []),
        { label: `シフトに入る（店番・${mukaiShiftPayText(state)}）`, value: "shift", test: "tokyo-mukai-shift" },
        ...(cat ? [cat] : []),
        { label: "やめておく", value: null, test: "tokyo-visit-cancel" }] });
      if (!pick || state !== owner) return { used: false, exerted: false };
      if (pick === "seat") return thenTetsuko(await takeMukaiSeat(owner));
      if (pick === "tetsuko") return meetTetsuko();
      // 体力を使う交流だけが精算対象。通常の小会話や客席、てつこには出さない。
      const bondVisit = pick === "talk" && mashiroBondDue();
      if ((pick === "friend" || pick === "lover" || bondVisit) && confirmVisitExp && !await confirmVisitExp(spot.id)) {
        return { used: false, exerted: false };
      }
      if (pick === "friend") {
        try { await loadBondAfterScenes(DB); } catch {
          toast("会話を読み込めませんでした。行動は使っていません");
          return { used: false, exerted: false };
        }
        if (state !== owner || staminaGuard && !(await staminaGuard(MASHIRO_TIME_STAMINA))) return { used: false, exerted: false };
        if (!await read(friendTalk.scene, spot.preview, owner)) return { used: false, exerted: false };
        markBondAfterRead(state, "mashiro", friendTalk);
        addStamina(MASHIRO_TIME_STAMINA);
        gainAffinity("mashiro", visitAffinity("talk"));
        return thenTetsuko({ used: true, exerted: true });
      }
      if (pick === "lover") {
        if (staminaGuard && !(await staminaGuard(MASHIRO_TIME_STAMINA))) return { used: false, exerted: false };
        if (!await spendMashiroTime({ read: scene => read(scene, DB.dialogues[scene].metadata?.bg || spot.preview, owner), milestoneDue: mashiroMilestoneDue,
          readMilestone: () => readLoverMilestone("mashiro") }) || state !== owner) return { used: false, exerted: false };
        await petitAfterDate("mashiro"); // プチ修羅場（恋人が2人以上・一度きり。daily/petit-shuraba.js）
        if (state !== owner) return { used: false, exerted: false };
        addStamina(MASHIRO_TIME_STAMINA);
        return thenTetsuko({ used: true, exerted: true });
      }
      if (bondVisit) {
        if (staminaGuard && !(await staminaGuard(MASHIRO_TIME_STAMINA)) || state !== owner) return { used: false, exerted: false };
        if (!await readMashiroBond(spot, owner)) return { used: false, exerted: false };
        addStamina(MASHIRO_TIME_STAMINA);
        gainAffinity("mashiro", visitAffinity("talk"));
        return { used: true, exerted: true };
      }
      if (pick === "talk") {
        // G4 の追加: 通いの続き（visit-chains）の段が来ていればそちらを先に読む。段の間は小会話の巡回を進めない。
        const chain = await chainVisitDue(MASHIRO_PLACE, owner);
        if (state !== owner) return { used: false, exerted: false };
        const count = owner.flags[TALKS_FLAG]?.[MASHIRO_PLACE] || 0;
        const readTalk = id => read(id, spot.preview, owner);
        const scene = MASHIRO_TALKS[count % MASHIRO_TALKS.length];
        if (!await (chain ? playChainStage(chain, readTalk) : readTalk(scene))) return { used: false, exerted: false };
        if (!chain) {
          (owner.flags[TALKS_FLAG] ||= {})[MASHIRO_PLACE] = count + 1;
          recordChapterFiveTalk(owner, scene);
        }
        return thenTetsuko({ used: true, exerted: false });
      }
      if (pick !== "shift") return { used: false, exerted: false };
    }
  }
  if (spot.shift) {
    if (staminaGuard && !(await staminaGuard(spot.stamina)) || state !== owner) return { used: false, exerted: false };
    if (!await chapterFiveMukaiShift(owner, { holdSaveUntilActionEnds })) return { used: false, exerted: false };
    await offerTetsuko(owner);
    return { used: true, exerted: true };
  }
  // 洞吹・スティーブ・ヴォルク: 小会話を巡回して読む。代金は地図の利用料と同じ決まり（締めくくりの来店は0円・rivalSpot の cost）。
  const finale = finaleVisit(spot);
  const fee = spot.cost || 0;
  if (fee > spendableMoney(state)) {
    toast("お金が足りない", { se: "error" });
    return { used: false, exerted: false };
  }
  if (staminaGuard && !(await staminaGuard(spot.stamina))) return { used: false, exerted: false };
  // 洞吹・スティーブ・ヴォルクの♥5の締めくくり（#2705・2026-11-07）: 第3章で見ていない人は、店に通って♥5になった次の来店で一度だけ。
  // 小会話の巡回は進めず、好感度は足さず、代金も取らない（締めくくりは bonds.js の playFinale が記録・マウスピースを渡す）。
  // ヴォルクの授業の相談（TOKYO_TEACHERS）はこの来店では出さず、次の来店で（締めくくりと授業を一度に重ねない）。
  if (finale) {
    const bg = sceneBg(spot.preview, timeOfDay()).url;
    await showBg(spot.preview, timeOfDay());
    if (state !== owner || !await playFinale(spot.charId, { bg })) return { used: false, exerted: false };
    addStamina(spot.stamina);
    return { used: true, exerted: true };
  }
  const talks = state.flags[TALKS_FLAG] ||= {};
  const visits = talks[spot.id] || 0;
  // 小会話を一通り読んだ後は、通いの続き（chapters/visit-chains.js）の段を読む。代金・体力・好感度・能力はいつもの来店と同じで、
  // 小会話の巡回は進めない（段を読み終えると、また小会話に戻る）。
  const chain = await chainVisitDue(spot.id);
  if (state !== owner) return { used: false, exerted: false };
  // ♥5の締めくくりの後（#3693）: 小会話の代わりに、その人の♥5後の場面（5本）を一度ずつ。読み終えた後は短い汎用ではなく
  // 第5章の小会話に戻す（第5章の店の様子を残す。ch5-shops.js と同じ）。巡回は進めない。台本を読めなければ小会話のまま。
  let after = !chain && spot.charId ? bondAfterNext(state, spot.charId) : null;
  if (after?.kind !== "story") after = null;
  if (after) {
    try { await loadBondAfterScenes(DB); } catch { after = null; }
    if (state !== owner) return { used: false, exerted: false };
  }
  const scene = after?.scene || spot.talks[visits % spot.talks.length];
  const readVisit = id => read(id, spot.preview, owner, timeOfDay(), { growthScene: !!spot.charId });
  if (!await (chain ? playChainStage(chain, readVisit) : readVisit(scene))) return { used: false, exerted: false };
  markBondAfterRead(state, spot.charId, after);
  if (fee) addMoney(-fee, { shishaShop: true });
  if (spot.pay) addMoney(spot.pay);
  addStamina(spot.stamina);
  if (!chain && !after) {
    talks[spot.id] = visits + 1;
    recordChapterFiveTalk(owner, scene);
  }
  // 好感度は通いと同じ値（core/stats.js の visitAffinity。第5章はゆっくりの 10・5）。1回目は段階会話、2回目からは小会話。
  // ヴォルクは第3章の終盤に会うので、ここへ通って♥5に届き、授業（♥5）を相談できる（IR23）
  if (spot.charId) { gainAffinity(spot.charId, visitAffinity(visits ? "talk" : "story")); markMet(spot.charId); }
  earnStat(spot.stat, 4);
  const teacher = TOKYO_TEACHERS[spot.id];
  if (teacher && state === owner) await consultLessons(teacher, { bg: sceneBg(spot.preview, timeOfDay()).url });
  return { used: true, exerted: true };
}

/** 配送便で東京へ（昼に出て夜に着く。今日の昼と夜の2行動）。着いた夜は屋根裏で寝る。 */
async function goToTokyo(owner, holdSaveUntilActionEnds) {
  // 最初に選んだ日は、Dr.fookah の裏口で配送便に乗せてもらう話になる（読むだけでは行動を使わない）。
  if (!state.flags[VAN_FLAG]) {
    if (!await read("ch5_tokyo_van_first", "bg_shop", owner)) return { used: false, exerted: false };
    state.flags[VAN_FLAG] = true;
    save();
  }
  if (!await read("ch5_tokyo_go", "bg_street", owner)) return { used: false, exerted: false };
  holdSaveUntilActionEnds?.();
  state.flags._ch2_region = TOKYO;
  // 配送便の車窓。道路の灯が流れて、夜の東京に着く（#2688 A4）
  await vanRide(() => showBg(state.flags[ATTIC_FLAG] ? "bg_tokyo_map_night" : "bg_mukai_shop", "night"), { to: "tokyo" });
  if (state !== owner) return { used: false, exerted: false };
  await welcomeToTokyo(owner);
  return { used: true, exerted: false, slotsUsed: TOKYO_VAN_SLOTS };
}

/** 東京に初めて着いたとき。東京を経由せず渡航した旧セーブの帰国でも、屋根裏を紹介する。 */
export async function welcomeToTokyo(owner) {
  if (state !== owner || owner.flags[ATTIC_FLAG]) return;
  const id = "ch5_tokyo_arrival";
  if (!DB.dialogues[id]?.lines?.length) await preloadTokyoScenes(owner);
  if (state !== owner || !DB.dialogues[id]?.lines?.length) return;
  if (await read(id, "bg_mukai_shop", owner, "night")) {
    owner.flags[ATTIC_FLAG] = true;
    if (owner.flags._ch3_read_ch3_mukai_after_tournament) owner.flags._ch5_tokyo_breakfast_day = owner.day + 1;
    markMet("mukai_master");
    save();
  }
}

/** 初めて屋根裏を借りた翌朝。第3章でムカイさんと皿の話をした時だけ、地図を開く前に一緒に食べる。 */
export async function tokyoBreakfast() {
  const owner = state;
  if (!inTokyo(owner) || owner.slot !== 0 || owner.flags._ch5_tokyo_breakfast_day !== owner.day) return;
  const id = "ch5_tokyo_breakfast";
  if (!DB.dialogues[id]?.lines?.length) await preloadTokyoScenes(owner);
  if (state !== owner || !DB.dialogues[id]?.lines?.length) return;
  if (await read(id, "bg_mukai_shop", owner, "day")) {
    delete owner.flags._ch5_tokyo_breakfast_day;
    save();
  }
}

/** 帰りの配送便（昼に出て夜に地元へ着く。今日の昼と夜の2行動）。 */
async function goHome(owner, holdSaveUntilActionEnds) {
  if (!await read("ch5_tokyo_back", "bg_street", owner)) return { used: false, exerted: false };
  holdSaveUntilActionEnds?.();
  state.flags._ch2_region = "home";
  // 配送便の車窓で地元の夜へ（#2688 A4）
  await vanRide(() => showBg("bg_osu_map_night", "night"), { to: "town" });
  return { used: true, exerted: false, slotsUsed: TOKYO_VAN_SLOTS };
}

/**
 * mukai のシフト（VOL09。chapters/tokyo-mukai.js と第3章の東京で共通）。導入はムカイさんとの小会話を巡回して読む。
 * ムカイさんの LIME で呼ばれた日は called（日当に上乗せ）。
 */
export async function chapterFiveMukaiShift(owner = state, { called = false, holdSaveUntilActionEnds = null } = {}) {
  const entry = TOKYO_SPOTS.find(item => item.shift);
  const talks = state.flags[TALKS_FLAG] ||= {};
  const scene = entry.talks[(talks[entry.id] || 0) % entry.talks.length];
  holdSaveUntilActionEnds?.();
  const done = await runMukaiShift({ called, intro: () => read(scene, entry.preview, owner) });
  if (!done || state !== owner) return false;
  talks[entry.id] = (talks[entry.id] || 0) + 1;
  return true;
}

/** シフトの帰りに裏口のてつこへ（行動を使わない。体力が少し戻る・VOL11）。1日1回まで。 */
async function offerTetsuko(owner) {
  if (state !== owner) return;
  if (tetsukoPlayedToday(state)) {
    await modal({ title: "裏口のてつこ", body: "帰りに裏口をのぞくと、てつこはベンチで休んでいる。今日はもう遊んだので、また明日にしよう。",
      options: [
        { label: "てつこといっしょ（今日はもう遊んだ）", value: null, test: "tokyo-tetsuko-done", disabled: true },
        { label: "そっとしておく", value: null, test: "tokyo-tetsuko-no", primary: true },
      ] });
    return;
  }
  const go = await modal({ title: "裏口のてつこ", body: tetsukoBackdoorText(owner),
    options: [{ label: "てつこといっしょ", value: true, test: "tokyo-tetsuko-yes", primary: true }, { label: "今日はそっとしておく", value: false, test: "tokyo-tetsuko-no" }] });
  if (go && state === owner) await visitTetsuko(owner);
}

async function visitTetsuko(owner) {
  if (!await careForTetsuko(owner)) return;
  addStamina(12);
  toast("てつこに、少し元気をもらった", { kind: "good" });
}

/** 夜: 東京にいれば屋根裏で寝る（帰らない）。 */
export async function tokyoNight() {
  state.flags._home_tonight = true; // 地元の帰り道の一言・道での出会いは東京では出さない
  await showBg(ATTIC_BG, "night");
  return true;
}
export const tokyoWakeBackground = () => ATTIC_BG;
