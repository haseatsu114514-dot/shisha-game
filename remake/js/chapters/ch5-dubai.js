// 第5章のドバイ（#2033 E）。勝負の日を決める前の自由行動で、飛行機でドバイへ行ける。
// オーナー指定（2026-11-02）: シェイクがはじめを気に入り「また遊びに来い」と言ってくれて、宿（屋敷の客間）は
// 用意してくれる（無料）。移動は1行動。
// 交通（FIN14・オーナー「ドバイの交通費はシェイクの手紙で」）: シェイクの手紙に毎回、往復の切符が同封されている（運賃はかからない）。
// 招待は手紙で届く（シェイクはLIMEの相手ではない）。最初の手紙は「ドバイへ」を選んだ時に読み、2通目からは
// 帰ってから DUBAI_LETTER_DAYS 日後の朝に届く（届いた手紙も「ドバイへ」を選んだ時に読む）。決まりは chapters/ch5-travel.js。
// 行き先: シェイクの屋敷（話す）・屋敷の中庭・客間（休む）・スーク・カフェ・ランタン（店番も可）・路地裏のカフェ・クリーク沿い・Dr.fookah ドバイ店・空港（帰る）。
// 地図と座標は第4章の日常ループ（ch4-dubai-daily.js）と同じ。FESTAは大会の出張ブースだったので出さず、太陽は休暇で
// シェイクの屋敷に遊びに来ている（2026-11-02 オーナー「任せる」）。心得の盤の授業（シェイク・太陽）は、ここで会った時に相談する（SBD52）。
// 台詞は data/dialogue/ch5_dubai.json（クリーク沿いは第4章の場面を使う）。現在地は flags._ch2_region = "dubai"。
// ラクダレース（第4章で走っていなければ店先の出会いから）・カフェ・オアシス（ヌールの締めくくりまで）・「ヌールと砂丘へ」（誘われていれば）にも
// 行ける（chapterFiveDubaiLeisureSpots。2026-11-07 オーナー決定「第4章を飛ばしたプレイヤーも、第5章側で前提を補ってルートに入れる」）。
import { chapterFiveTalkIds } from "./ch5-talks.js";
import { DUBAI_CREEK_WALK, DUBAI_MAP_PLACES } from "./ch4-map-model.js";
import { CAFE_TASTE_IDS } from "./ch4-dubai-cafe.js";
import { dubaiCafeWorkShift, runDubaiCafeShift, orderAtCafe } from "./ch4-dubai-daily.js";
import { state, save, timeOfDay, markMet } from "../core/state.js";
import { DB, sceneBg } from "../core/data.js";
import { modal, setBg, toast, layers } from "../core/ui.js";
import { planeRide } from "../core/scene-motions.js";
import { showHud } from "../daily/hud.js";
import { CAMEL_DAILY_SPOT_ID, CAMEL_SCENES, CAMEL_STAGES, CH4_CAMEL_SCENE_FILES, CH5_CAMEL_MEET, camelDailySpot, camelRaceRecord, camelSceneBg,
  chapterFiveCamelMeetDue, advanceChapterFiveCamelMeet } from "./ch4-camel-progress.js";
import { DESERT_CAFE_PRICE, DESERT_GUIDE, DESERT_SPOT_IDS, NOOR_LOVER_SCENES, completeDesertReunion, desertChapterFiveSpots, desertProgress,
  noorConfessionWaiting, noorLoverReadFlag, noorLoverSceneDue, noorFarisDue, completeNoorFaris, desertDaytime, desertCafeVisit, completeDesertCafeVisit,
  CH5_NOOR_DESK_ID, CH5_NOOR_CAFE_CHATS, CH5_NOOR_DESK_CHATS } from "./ch4-desert-progress.js";
import { spendableMoney } from "../core/travel-budget.js";
import { play } from "../vn/engine.js";
import { readDialogues } from "../core/chapter-data.js";
import { welcomeToTokyo } from "./ch5-tokyo.js";
import { addMoney, addStamina, affinityLevel, earnStat, gainAffinity, visitAffinity } from "../core/stats.js";
import { dubaiTripStatus, receiveDubaiLetter, useDubaiTicket, recordDubaiReturn, DUBAI_LETTER_AGAIN, DUBAI_LETTER_DAYS } from "./ch5-travel.js";
import { openShop } from "../daily/shop.js";
import { reflectAt } from "../daily/reflection.js";
import { openingStatus, MOSQUE_VISITING_HOURS } from "../daily/spot-hours.js";
import { consultLessons } from "../core/growth.js";
import { finaleAtVisit, playFinale } from "../daily/bonds.js";
import { SHEIKH_BOND_IDS, TAIYO_BOND_IDS, nextDubaiBondStory, recordDubaiBondRead, recordSheikhBondLetter, sheikhBondLetterDue, sheikhReplyDue } from "./dubai-bonds.js";
import { chainStageAt } from "./visit-chains.js";
import { chainVisitDue, playChainStage } from "./visit-chain-play.js";
import { CREEK_SCENES, CREEK_SPOT_IDS, CREEK_TURN, creekSpotScenes } from "./ch4-dubai-local.js";
import { quietTurn } from "../daily/spots.js";
import { roamerPlan } from "../daily/roamers.js";
import { bondAfterNext, markBondAfterRead, loadBondAfterScenes } from "../core/bond-after.js";

export const DUBAI = "dubai";
// 手紙・切符・飛んだ回数・帰った日の旗は chapters/ch5-travel.js が持つ。
const GUEST_FLAG = "_ch5_dubai_guest"; // 最初の到着（屋敷の客間を用意してもらった）を読んだ
const TALKS_FLAG = "_ch5_dubai_talks"; // 小会話の巡回の回数（行き先ごと）
const RESIDENCE_BG = "bg_dubai_sheikh_residence";
const LANTERN = "ch5_dubai_cafe";
const dubaiTalkAt = (spot, visits) => spot.talks[visits % spot.talks.length];

// 座標は第4章のドバイの地図（bg_dubai_map）に対する百分率。第4章の行き先と同じ位置を使う。
// ただし客間・空港は、左上の状態表示と右上のボタンに隠れない位置へずらした（画面で確認）。
const spot = fields => Object.freeze({ region: DUBAI, kind: "ch5_dubai", ...fields });
export const DUBAI_SPOTS = Object.freeze([
  spot({ id: "ch5_dubai_sheikh", charId: "sheikh", label: "シェイクの屋敷", area: "中庭と低い卓の部屋", x: 19, y: 39, theme: "rival", glyph: "邸",
    face: "sheikh", preview: RESIDENCE_BG, stamina: -10, stat: "insight", talks: chapterFiveTalkIds("ch5_dubai_sheikh"),
    teacher: "sheikh", desc: "シェイクと話す。屋敷では、王族ではなく友人として。" }),
  spot({ id: "ch5_dubai_taiyo", charId: "da_silva", label: "屋敷の中庭", peopleLabel: "会える人", area: "シェイクの屋敷の中庭", x: 34, y: 32, theme: "park", glyph: "陽",
    face: "da_silva", preview: RESIDENCE_BG, stamina: -10, stat: "charm", teacher: "da_silva",
    talks: chapterFiveTalkIds("ch5_dubai_taiyo"),
    desc: "休暇で屋敷に遊びに来ている太陽。今日は審査じゃなく、ただのフェスタ。" }),
  spot({ ...DUBAI_MAP_PLACES.souq, id: "ch5_dubai_souq", area: "旧市街の市場", theme: "shop", glyph: "市",
    preview: "bg_dubai_souq_day", stamina: -10, stat: "insight", talks: ["ch5_dubai_souq", "ch5_dubai_souq_b", "ch5_dubai_souq_c"],
    desc: "スパイスの匂いが立つ市場を歩く。" }),
  spot({ ...DUBAI_MAP_PLACES.center_cafe, id: LANTERN, place: "center_cafe", area: "街の中心", theme: "store", glyph: "茶",
    preview: "bg_dubai_cafe_day", cost: 3000, stamina: -10, stat: "sense", mapSummary: "昼から店番もできる",
    desc: "現地の一台を味わう。3,000円（約70ディルハム）。「仕事」で昼から夜まで店番に入れる。" }),
  spot({ ...DUBAI_MAP_PLACES.alley_cafe, id: "ch5_dubai_alley", area: "路地の奥", theme: "store", glyph: "茶",
    preview: "bg_dubai_alley_cafe_night", cost: 3000, stamina: -10, stat: "technique", talks: ["ch5_dubai_alley", "ch5_dubai_alley_b", "ch5_dubai_alley_c"],
    // 小会話を一通り読んだ後の、店員に一台を渡す通いの続き（chapters/visit-chains.js）が読める時に「！」
    hasNew: () => !!chainStageAt(state, "ch5_dubai_alley"),
    desc: "前に旅装のシェイクと向かい合った、小さなカフェ。一台3,000円（約70ディルハム）。" }),
  spot({ ...DUBAI_CREEK_WALK, id: "ch5_dubai_creek", walk: true, label: "クリーク沿い", area: "水辺の遊歩道", theme: "park", glyph: "水",
    preview: "bg_dubai_street_night", stamina: 20, desc: "水辺を歩いて、少し体を休める。" }),
  spot({ ...DUBAI_MAP_PLACES.shop, id: "ch5_dubai_shop", kind: "shop", area: "街の中心", theme: "shop", glyph: "卸",
    preview: "bg_fookah_dubai", desc: "現地の葉と、日本で出た葉がそろう（時間は使わない）。" }),
  spot({ id: "ch5_dubai_guest", label: "客間", area: "シェイクの屋敷の二階", x: 8, y: 60, theme: "rest", glyph: "休", preview: RESIDENCE_BG,
    stamina: 55, desc: "屋敷の客間で休む。体力が大きく戻る。" }),
  // 心得の盤の内省（SPEC 2.8）: 第4章と同じ風の回廊モスク。灯せる火種がある時だけ地図に出す（ch5-daily.js）。時間は使わない。
  spot({ ...DUBAI_MAP_PLACES.mosque, id: "ch5_dubai_mosque", reflect: "dubai_mosque", area: "見学の回廊", theme: "rest", glyph: "回",
    preview: "bg_dubai_map", desc: "案内付きで見学し、中庭の回廊で振り返る（昼だけ・時間は使わない）。" }),
  spot({ id: "ch5_dubai_home", label: "東京へ帰る（飛行機）", area: "ドバイ国際空港", x: 88, y: 42, theme: "rest", glyph: "空", preview: "bg_dubai_airport_day",
    desc: "迎えの車で空港へ。帰りの切符で東京に戻る・1行動。東京から橙須へは配送便で帰れる。" }),
]);

/** 東京の地図に出す「ドバイへ（飛行機）」。シェイクの手紙に同封された往復の切符で行く。 */
export const TO_DUBAI_SPOT = Object.freeze({
  id: "ch5_to_dubai", kind: "ch5_dubai", region: "tokyo", label: "ドバイへ（飛行機）", area: "東京・空港行きのバス", x: 62, y: 81, theme: "stadium", glyph: "空",
  // face は付けない: spot-people.js が face を「その場に居る人」として地図に出し、VS勝負の入口まで付く（#5666）。
  // シェイクは切符の送り主で、東京の移動ピンには居ない。到着先の屋敷の札（DUBAI_SPOTS）には face が付いている。
  preview: "bg_tokyo_station",
  desc: `東京からシェイクの往復の切符で行く（運賃はかからない）・1行動。東京に戻ってから${DUBAI_LETTER_DAYS}日後に、次の切符入りの手紙が届く。屋敷の客間に泊まれて、好きな時に帰れる。`,
});

/** 東京の地図に出す今の「ドバイへ」。手紙が届いていれば「！」、次の手紙を待つ間は理由を出して押せない。 */
export function chapterFiveDubaiPin(value = state) {
  const status = dubaiTripStatus(value);
  if (!status.ok) {
    return Object.freeze({ ...TO_DUBAI_SPOT, unavailable: `シェイクの次の手紙は、まだ届いていない（あと${status.daysLeft}日）`, unavailableTag: "手紙待ち" });
  }
  return status.letter ? Object.freeze({ ...TO_DUBAI_SPOT, desc: `シェイクから手紙が届いている。${TO_DUBAI_SPOT.desc}`, hasNew: () => true }) : TO_DUBAI_SPOT;
}

export const inDubai = (value = state) => value?.flags?._ch2_region === DUBAI;

// ---- ラクダレース・カフェ・オアシス・ヌールと砂丘へ ------------------------------------------------
// 地図の id・アイコン・押せない理由・記録・報酬は第4章と同じ（ch4-camel-progress.js・ch4-desert-progress.js）。
// 2026-11-07 オーナー決定（「第4章のラクダレース／砂丘を飛ばしたプレイヤーも、第5章側で前提を補ってルートに入れる（完全な締め出しにはしない）」
// 「ノールの告白は第5章でも可能にする」）で、#2708 の「第4章で遊んだ人だけ」をやめた。第4章で走っていない人は Dr.fookah の店先で
// ファーリスと出会い（会い直し）、ヌールに会っていない人はカフェ・オアシスで出会う（どちらも第5章の場面。大会・宿の頃の話はしない）。
// 第5章の再会と、その後のレース場への再訪で一度ずつ読む。
const CAMEL_AGAIN = Object.freeze({ scene: "ch5_dubai_camel_again", flag: "_ch5_dubai_camel_again" });
const CAMEL_PHOTO = Object.freeze({ scene: "ch5_dubai_camel_photo", flag: "_ch5_dubai_camel_photo" });
const camelPhotoDue = value => value.flags?.[CAMEL_AGAIN.flag] && !value.flags[CAMEL_PHOTO.flag]
  && camelRaceRecord(value).stage === CAMEL_STAGES.unlocked;
// 空港・カフェ・表のデスクのどこで会っても砂丘前の再会を重ねない。旧保存は空港の既読も見る。
const DUNES_AGAIN = Object.freeze({ scene: "ch5_dubai_dunes_again", flag: "_ch5_dubai_dunes_again" });
const metNoorAgain = value => !!(value.flags?.[DUNES_AGAIN.flag] || value.flags?.[noorLoverReadFlag("welcome")]);
// 再会の場面を読む間だけ立てる印: 第4章の締めくくりのあと砂丘へ行けずに帰国し、ヌールが告白を待っている（台本の promise の分岐）
const NOOR_PROMISE_FLAG = "_noor_ch5_promise";
// 店先の場面を読む間だけ立てる印: 第4章の進み具合（0 初対面・1 顔見知り・2 招待を聞いた・3 本番を見た）。
const CH5_CAMEL_KNOWN = "_ch5_camel_known";
// 第4章でカフェ・オアシスに通っていた（締めくくりはまだ）人の、第5章で最初の来店（再会だけを今日の来店にする）。
const NOOR_CAFE_AGAIN = "ch5_noor_cafe_again";
// 第5章で読む書き出しの差し替え（第4章の宿・大会の前を前提にする言い方を使わない）。段階の数え方・報酬は元の id のまま（ch4-desert.js）。
const CH5_NOOR_SCENES = Object.freeze({ ch4_noor_meet: "ch5_noor_meet", ch4_noor_cafe_4: "ch5_noor_cafe_4", ch4_desert_sunset_first: "ch5_noor_sunset_first" });
const chapterFiveNoorScene = id => CH5_NOOR_SCENES[id] || id;

// 店先の段階の位置。第5章の地図では Dr.fookah ドバイ店（40,50）の札に重なるので、右上へずらす（画面で確認。第4章の位置は変えない）
const CH5_CAMEL_SHOP_AT = Object.freeze({ x: 48, y: 36 });

/** 今のドバイの地図に足す行き先（ラクダレース場か店先・カフェ・オアシス・ヌールと砂丘へ）。 */
export function chapterFiveDubaiLeisureSpots(value = state) {
  if (value?.chapter !== 5 || !inDubai(value)) return [];
  const camel = camelDailySpot(value, { region: DUBAI, kind: "ch5_dubai", stamina: 0 });
  return [camel && chapterFiveCamelMeetDue(value) ? Object.freeze({ ...camel, ...CH5_CAMEL_SHOP_AT }) : camel, ...desertChapterFiveSpots(value, value.day)]
    .filter(Boolean)
    .map(entry => {
      const noorTalk = entry.id === CH5_NOOR_DESK_ID || entry.id === DESERT_SPOT_IDS.desk;
      const chain = noorTalk && desertCafeVisit(value, value.day)?.kind === "talk" && chainStageAt(value, CH5_NOOR_DESK_ID);
      const after = noorTalk && bondAfterNext(value, DESERT_GUIDE)?.kind === "story";
      const reunion = entry.id === CAMEL_DAILY_SPOT_ID ? !value.flags?.[CAMEL_AGAIN.flag] || camelPhotoDue(value)
        : entry.id !== CH5_NOOR_DESK_ID && !metNoorAgain(value) && !value.flags?._story_shuraba_unresolved;
      return !entry.unavailable && (chain || reunion || after) ? Object.freeze({ ...entry, hasNew: () => true }) : entry;
    });
}
/** 地図で選んだ行き先を、今行ける時だけ返す（行けない行き先は処理しない）。 */
export const chapterFiveDubaiLeisureById = id => chapterFiveDubaiLeisureSpots().find(entry => entry.id === id && !entry.unavailable) || null;

const REST_SCENES = ["ch5_dubai_guest_rest", "ch5_dubai_guest_rest_b", "ch5_dubai_guest_rest_c"];

/** 路地裏のカフェで、旅装のシェイクや店員との続きがある来店には相席を重ねない。 */
export function chapterFiveDubaiRoamerSpots() {
  if (state.chapter !== 5 || !inDubai()) return [];
  const alley = DUBAI_SPOTS.find(spot => spot.id === "ch5_dubai_alley");
  const visits = state.flags[TALKS_FLAG]?.[alley.id] || 0;
  return dubaiTalkAt(alley, visits) !== "ch5_dubai_alley_b" && !chainStageAt(state, alley.id) ? [alley] : [];
}

const SCENES = DUBAI_SPOTS.flatMap(entry => entry.talks || [])
  .concat(["ch5_dubai_letter", ...DUBAI_LETTER_AGAIN, "ch5_dubai_go", "ch5_dubai_leave", "ch5_dubai_back", "ch5_dubai_arrival", ...REST_SCENES,
    CAMEL_AGAIN.scene, CAMEL_PHOTO.scene, DUNES_AGAIN.scene, CH5_CAMEL_MEET.scene, NOOR_CAFE_AGAIN, ...Object.values(CH5_NOOR_SCENES),
    ...Object.values(NOOR_LOVER_SCENES), "ch5_noor_dunes_cheese", "ch5_noor_dunes_honey",
    ...CH5_NOOR_CAFE_CHATS, ...CH5_NOOR_DESK_CHATS]);
const CH4_SCENES = ["ch4_creek_walk_day", "ch4_creek_walk_night", ...CAFE_TASTE_IDS];
// クリーク沿いは第4章と同じ場面を、同じ順番の続きから読む（SPV03）

let loading = null;
async function loadDubaiScenes() {
  if ([...SCENES, ...CH4_SCENES, ...CREEK_SPOT_IDS, ...SHEIKH_BOND_IDS, ...TAIYO_BOND_IDS].every(id => DB.dialogues[id]?.lines?.length)) return;
  loading ||= Promise.all([readDialogues("ch5_dubai", SCENES), readDialogues("ch4_dubai_daily", CH4_SCENES),
    readDialogues("sheikh_bond", SHEIKH_BOND_IDS), readDialogues("taiyo_bond", TAIYO_BOND_IDS), readDialogues("ch4_spots", CREEK_SPOT_IDS)])
    .then(([dubai, ch4, sheikh, taiyo, creek]) => { Object.assign(DB.dialogues, dubai, ch4, sheikh, taiyo, creekSpotScenes(creek)); })
    .catch(error => { loading = null; throw error; });
  await loading;
}

/**
 * ヌールに会ったことのある保存を再開・LOAD した時は、最初の行動の前にカフェ・オアシスと砂丘の台詞（ch4_desert.json）を読んでおく。
 * MENU の人間関係の「次にカフェ・オアシスで会うと」（daily/bonds.js の finaleDue）に使う。
 * 告白の台本は人間関係タブか、砂丘で約束の続きを読む直前に取得する。
 * 読めなくても地図は開く（カフェ・砂丘を選んだ時に読み直し、失敗ならそこで知らせる）。東京の preloadTokyoScenes と同じ（ch5-daily.js）。
 */
export async function preloadNoorScenes(value = state) {
  if (!value?.met?.[DESERT_GUIDE]) return;
  try { await (await import("./ch4-desert.js")).loadDesertDialogues(); } catch { /* カフェ・砂丘を選んだ時の読み込みで知らせる */ }
}

const showBg = (ref, tod) => { const { url, tint } = sceneBg(ref, tod); return setBg(url, { tint }); };

/** 読み終えたら true。中断・LOADは false（代金・体力・既読を残さない）。 */
async function read(id, bg, owner, options) {
  if (bg) await showBg(bg, timeOfDay());
  if (state !== owner) return false;
  const result = await play(id, options);
  return state === owner && !!result && !result.cancelled;
}

const unused = { used: false, exerted: false };
const LOAD_FAILED = "会話を読み込めませんでした。代金と行動は減っていません。地図から選び直せます";

/**
 * その行き先の本人が、この時間帯によその店へ居合わせに出ているか（#5578）。
 * 地図の在店表示（daily/spot-people.js）は外出中の人を本人の行き先から既に外しているので、
 * 行き先をタップした時の会話も表示に合わせる。外出先で会えば通常どおり進む。
 */
export const dubaiHostAway = (spot, value = state) => {
  if (!spot?.charId) return false;
  const out = roamerPlan(value);
  return !!out && out.id === spot.charId && out.spotId !== spot.id;
};

/** ドバイの行き先と「ドバイへ」の処理。対象外の行き先は null（日常ループの通常の処理へ）。 */
export async function performDubaiSpot(spot, { staminaGuard, holdSaveUntilActionEnds, work } = {}) {
  if (spot.id !== TO_DUBAI_SPOT.id && spot.region !== DUBAI) return null;
  const owner = state;
  if (spot.id === LANTERN && (owner.chapter !== 5 || !inDubai(owner) || owner.flags._ch5?.part !== "free"
    || owner.visitedDay?.[LANTERN] === owner.day)) return unused;
  if (work) return spot.id === LANTERN ? runDubaiCafeShift(owner, { staminaGuard, holdSaveUntilActionEnds }) : unused;
  if (spot.id === TO_DUBAI_SPOT.id && owner.flags._ch2_region !== "tokyo") return unused;
  if (spot.id === "ch5_dubai_home" && !inDubai(owner)) return unused;
  // 外出中の本人には本人の行き先では会えない。会話・段階・締めくくり・好感度は進めず、行動も使わない（#5578）
  if (dubaiHostAway(spot, owner)) {
    const out = roamerPlan(owner);
    toast(out?.hidden ? "今日はここにいないようだ" : "路地裏のカフェへ出かけているようだ");
    return unused;
  }
  try { await loadDubaiScenes(); } catch {
    toast(LOAD_FAILED);
    return unused;
  }
  if (state !== owner) return unused;
  if (spot.id === TO_DUBAI_SPOT.id) return goToDubai(owner, holdSaveUntilActionEnds);
  if (spot.id === "ch5_dubai_home") return returnToTokyo(owner, holdSaveUntilActionEnds);
  if (spot.id === CAMEL_DAILY_SPOT_ID) return visitCamelTrack(owner);
  if (spot.id === DESERT_SPOT_IDS.dunes) return visitDunes(spot, owner);
  if (spot.id === DESERT_SPOT_IDS.desk) return visitNoorCafe(spot, owner);
  if (spot.id === CH5_NOOR_DESK_ID) return visitNoorDesk(spot, owner);
  if (spot.reflect) {
    const hours = openingStatus(MOSQUE_VISITING_HOURS, state);
    if (!hours.ok) { toast(hours.why || "今は見学の時間ではない"); return unused; }
    await reflectAt(spot.reflect);
    return unused;
  }
  if (spot.id === "ch5_dubai_shop") {
    await openShop({ branch: "dubai" }); // 時間は使わない
    return unused;
  }
  if (spot.id === LANTERN) {
    // クリークと同じファイルの味わいだけを読む。第4章の大会や宿の話は繰り返さない。
    if (spendableMoney(owner) < spot.cost) { toast("お金が足りない", { se: "error" }); return unused; }
    if ((staminaGuard && !await staminaGuard(spot.stamina)) || state !== owner) return unused;
    holdSaveUntilActionEnds?.();
    if (!await orderAtCafe(spot, owner) || state !== owner) return unused;
    addMoney(-spot.cost, { shishaShop: true });
    addStamina(spot.stamina);
    earnStat(spot.stat, 4);
    return { used: true, exerted: true };
  }
  if (spot.id === "ch5_dubai_guest") {
    const turn = quietTurn(spot.id, REST_SCENES);
    if (!turn || !await read(turn.id, RESIDENCE_BG, owner)) return unused;
    owner.flags[turn.key] = turn.count + 1;
    addStamina(spot.stamina);
    return { used: true, exerted: false };
  }
  if (spot.id === "ch5_dubai_creek") {
    const turn = quietTurn(CREEK_TURN, CREEK_SCENES[state.slot >= 1 ? "night" : "day"], state.slot >= 1 ? "night" : "");
    const scene = turn?.id || (state.slot >= 1 ? "ch4_creek_walk_night" : "ch4_creek_walk_day");
    if (!await read(scene, "bg_dubai_street_night", owner)) return unused;
    if (turn) state.flags[turn.key] = turn.count + 1;
    addStamina(spot.stamina);
    return { used: true, exerted: false };
  }
  if (!spot.talks) return null;
  // シェイク・太陽（2026-11-11 RVE03）: ♥5の締めくくりが来ていれば先に一度だけ、次に屋敷の段階の会話、無ければ小会話（chapters/dubai-bonds.js）。
  const bond = BOND_PLACE[spot.id];
  if (bond && finaleAtVisit(bond.who)) return readDubaiFinale(spot, bond.who, staminaGuard, owner);
  const story = bond && bondStoryDue(spot, bond);
  if (story) return readDubaiBondStory(spot, bond.who, story, staminaGuard, owner);
  // 小会話を一通り読んだ後は、通いの続き（chapters/visit-chains.js）の段を読む（路地裏のカフェ）。
  const chain = await chainVisitDue(spot.id);
  if (state !== owner) return unused;
  if (chain) return readDubaiChain(spot, chain, staminaGuard, owner);
  // シェイクの屋敷・スーク・路地裏のカフェ: 小会話を巡回して読む。
  if ((spot.cost || 0) > spendableMoney(owner)) {
    toast("お金が足りない", { se: "error" });
    return unused;
  }
  if (staminaGuard && !(await staminaGuard(spot.stamina))) return unused;
  const talks = state.flags[TALKS_FLAG] ||= {};
  const visits = talks[spot.id] || 0;
  // ♥5の締めくくりの後（#3693）: 小会話の代わりに、その人の♥5後の場面（5本）を一度ずつ。読み終えた後は第5章の小会話に戻す
  // （第5章の通い店と同じ）。小会話の巡回は進めない。台本を読めなければ小会話のまま。
  let after = spot.charId ? bondAfterNext(state, spot.charId) : null;
  if (after?.kind !== "story") after = null;
  if (after) {
    try { await loadBondAfterScenes(DB); } catch { after = null; }
    if (state !== owner) return unused;
  }
  const scene = after?.scene || dubaiTalkAt(spot, visits);
  if (!await read(scene, spot.preview, owner, { growthScene: true })) return unused;
  if (spot.cost) addMoney(-spot.cost, { shishaShop: spot.id === "ch5_dubai_alley" });
  addStamina(spot.stamina);
  if (after) markBondAfterRead(state, spot.charId, after);
  else talks[spot.id] = visits + 1;
  // 好感度は会うたびに通いと同じ値（core/stats.js の visitAffinity。第5章はゆっくりの 10・5。東京と同じ。台帳 AFB01）。
  // 1回目は段階会話、2回目からは小会話（第3章の通いと同じ）。シェイク・太陽はここで♥5に届き、♥5の授業を相談できる（IR23）
  if (spot.charId) { gainAffinity(spot.charId, visitAffinity(visits ? "talk" : "story")); markMet(spot.charId); }
  earnStat(spot.stat, 4);
  // 心得の盤で灯した授業があれば、会ったこの場で相談して習う（盤が無効な時は何もしない・SBD52）
  if (spot.teacher && state === owner) await consultLessons(spot.teacher, { bg: sceneBg(spot.preview, timeOfDay()).url });
  return { used: true, exerted: true };
}

/**
 * 通いの続きの一段。代金・体力・能力はいつもの来店と同じ（閉店後の段は客の一台ではないので代金なし）。
 * 小会話の巡回は進めない。読み終えた時だけ段を記録する（chapters/visit-chain-play.js）。
 */
async function readDubaiChain(spot, due, staminaGuard, owner) {
  const fee = due.stage.free ? 0 : spot.cost || 0;
  if (fee > spendableMoney(owner)) {
    toast("お金が足りない", { se: "error" });
    return unused;
  }
  if (staminaGuard && !(await staminaGuard(spot.stamina))) return unused;
  if (!await playChainStage(due, id => read(id, spot.preview, owner, { growthScene: true })) || state !== owner) return unused;
  if (fee) addMoney(-fee, { shishaShop: spot.id === "ch5_dubai_alley" });
  addStamina(spot.stamina);
  // 人に会いに行く行き先（中庭の太陽）の続きは、いつもの小会話と同じだけ仲が深まる（#4010）。路地裏のカフェは店なので付けない。
  if (BOND_PLACE[spot.id]) { gainAffinity(BOND_PLACE[spot.id].who, visitAffinity("talk")); markMet(BOND_PLACE[spot.id].who); }
  earnStat(spot.stat, 4);
  return { used: true, exerted: true };
}

/** 屋敷の段階の会話がある行き先（中庭の太陽は、第5章の最初の来店の場面 ch5_dubai_taiyo の後から）。 */
const BOND_PLACE = Object.freeze({
  ch5_dubai_sheikh: Object.freeze({ who: "sheikh", where: "residence" }),
  ch5_dubai_taiyo: Object.freeze({ who: "da_silva", where: "courtyard", afterFirstTalk: true }),
});
function bondStoryDue(spot, bond) {
  if (bond.afterFirstTalk && !(state.flags[TALKS_FLAG]?.[spot.id] > 0)) return null;
  return nextDubaiBondStory(state, bond.who, bond.where, affinityLevel(bond.who));
}
/** 屋敷の行き先に、新しい段階の会話・締めくくり・通いの続きがあるか（地図の「！」）。 */
export const dubaiBondHasNew = spot => !!BOND_PLACE[spot.id] && !dubaiHostAway(spot)
  && (finaleAtVisit(BOND_PLACE[spot.id].who) || !!bondStoryDue(spot, BOND_PLACE[spot.id]) || !!chainStageAt(state, spot.id)
    || bondAfterNext(state, BOND_PLACE[spot.id].who)?.kind === "story");

/** 体力を使う通常の市場・路地裏は場所で精算。屋敷では不在時と体力を使わない締めくくりを除き、人物で精算する。 */
export function dubaiMapSpot(spot) {
  if (spot.id === LANTERN) {
    return Object.freeze({ ...spot, workShift: dubaiCafeWorkShift(), visitTarget: { key: spot.id, place: spot.id } });
  }
  const bond = BOND_PLACE[spot.id];
  if (bond) {
    const skip = dubaiHostAway(spot) || finaleAtVisit(bond.who);
    return Object.freeze({ ...spot, hasNew: () => dubaiBondHasNew(spot), ...(skip ? { stamina: 0, visitTarget: null } : {}) });
  }
  if (spot.charId || !(spot.stamina < 0)) return spot;
  // 路地裏の閉店後の段も体力は使う。地図では一台分の所持金を求めない。
  const free = spot.cost && chainStageAt(state, spot.id)?.stage.free;
  return Object.freeze({ ...spot, ...(free ? { cost: 0 } : {}), visitTarget: { key: spot.id, place: spot.id } });
}

/** 段階の会話を一本読む。読み終えた時だけ既読・体力・好感度（段階の値）・能力を確定する。 */
async function readDubaiBondStory(spot, who, scene, staminaGuard, owner) {
  if (staminaGuard && !(await staminaGuard(spot.stamina))) return unused;
  if (!await read(scene, spot.preview, owner, { growthScene: true })) return unused;
  recordDubaiBondRead(state, scene);
  addStamina(spot.stamina);
  gainAffinity(who, visitAffinity("story"));
  markMet(who);
  earnStat(spot.stat, 4);
  if (spot.teacher && state === owner) await consultLessons(spot.teacher, { bg: sceneBg(spot.preview, timeOfDay()).url });
  return { used: true, exerted: true };
}

/** ♥5の締めくくり（daily/bonds.js）。客の一台ではないので体力・能力は動かさない。読み終えた時だけ行動を使う。 */
async function readDubaiFinale(spot, who, staminaGuard, owner) {
  await showBg(spot.preview, timeOfDay());
  if (state !== owner) return unused;
  const done = await playFinale(who, { bg: sceneBg(spot.preview, timeOfDay()).url });
  if (!done || state !== owner) return unused;
  // 会った場で授業も相談できる（第3章の東京の締めくくりと同じ。ch3-tokyo-daily.js の withLesson）
  if (spot.teacher) await consultLessons(spot.teacher, { bg: sceneBg(spot.preview, timeOfDay()).url });
  return { used: true, exerted: false };
}

async function goToDubai(owner, holdSaveUntilActionEnds) {
  const status = dubaiTripStatus(state);
  if (!status.ok) {
    toast(`シェイクの次の手紙は、まだ届いていない（あと${status.daysLeft}日）`);
    return unused;
  }
  // 手紙が届いていれば先に読む（読むだけでは行動を使わない）。同封の往復の切符が手に入る。
  if (status.letter) {
    // 段階を読んだ後・締めくくりの後は、いつもの手紙の代わりにシェイクの手紙が一度ずつ届く（chapters/dubai-bonds.js）
    const bondLetter = sheikhBondLetterDue(state);
    const letter = bondLetter && DB.dialogues[bondLetter]?.lines?.length ? bondLetter : status.letter;
    if (!await read(letter, "bg_fookah_tokyo", owner)) return unused;
    if (letter === bondLetter) recordSheikhBondLetter(state, bondLetter);
    receiveDubaiLetter(state);
    save();
  }
  const go = await modal({
    title: "東京からドバイへ行く",
    body: "シェイクがくれた往復の切符で行く（帰りの便は東京着）・1行動。<br>宿はシェイクの屋敷の客間。好きな時に帰れる。",
    options: [
      { label: "行く（シェイクの切符）", value: "go", test: "ch5-dubai-go", primary: true },
      { label: "やめておく", value: null, test: "ch5-dubai-cancel" },
    ],
  });
  if (go !== "go" || state !== owner) return unused;
  if (!await read("ch5_dubai_go", "bg_tokyo_station", owner)) return unused;
  holdSaveUntilActionEnds?.();
  useDubaiTicket(state);
  state.flags._ch2_region = DUBAI;
  // 恋人の出迎えは到着ロビーで。客間に案内された後に空港へ戻らない。
  await planeRide(() => showBg("bg_dubai_airport_day", "day"), { from: "tokyo", to: "dubai" });
  if (state !== owner) return unused;
  const kind = noorLoverSceneDue(state, "welcome") ? "welcome" : noorLoverSceneDue(state, "again") ? "again" : null;
  if (kind && await read(NOOR_LOVER_SCENES[kind], "bg_dubai_airport_day", owner)) {
    state.flags[noorLoverReadFlag(kind)] = true;
    state.flags[DUNES_AGAIN.flag] = true;
    save();
  }
  if (state !== owner) return unused;
  // 第5章で初めて着いた日は、シェイクに迎えられて客間へ案内される。
  if (!state.flags[GUEST_FLAG]) {
    if (await read("ch5_dubai_arrival", RESIDENCE_BG, owner)) { state.flags[GUEST_FLAG] = true; markMet("sheikh"); save(); }
  } else {
    const reply = sheikhReplyDue(state);
    if (reply && await read(reply, RESIDENCE_BG, owner)) { recordDubaiBondRead(state, reply); save(); }
  }
  return { used: true, exerted: false };
}

async function returnToTokyo(owner, holdSaveUntilActionEnds) {
  if (!await read("ch5_dubai_leave", RESIDENCE_BG, owner)) return unused;
  // 恋人のヌールが空港で見送る（#4010。出迎えの後に一度だけ）。読み終えた時だけ印を付ける
  const farewell = noorLoverSceneDue(state, "farewell");
  if (farewell && await read(farewell, "bg_dubai_airport_day", owner)) { state.flags[noorLoverReadFlag("farewell")] = true; save(); }
  if (state !== owner) return unused;
  if (!await read("ch5_dubai_back", "bg_dubai_airport_day", owner)) return unused;
  // 帰りの便は往復の切符に入っている（ここでは払わない）。次の切符入りの手紙は、この日から数えて届く。
  holdSaveUntilActionEnds?.();
  recordDubaiReturn(state);
  state.flags._ch2_region = "tokyo";
  await planeRide(() => showBg("bg_tokyo_station", timeOfDay()), { to: "tokyo" });
  await welcomeToTokyo(owner);
  return { used: true, exerted: false };
}

/** 章の側の読み方やミニゲームは HUD を差し替えるので、終わったら日常ループの HUD を戻す（ch4-dubai-daily.js と同じ形）。 */
async function keepDailyHud(task) {
  const root = layers.hud.firstElementChild;
  try { return await task(); }
  finally {
    if (root && !root.isConnected) layers.hud.replaceChildren(root);
    showHud(true);
  }
}

let camelLoading = null;
/** ラクダレースの会話（第4章の台本 ch4_camel_race）は、レース場へ行く時だけ読み込む。 */
async function loadCamelScenes() {
  const ids = CH4_CAMEL_SCENE_FILES.ch4_camel_race;
  if (ids.every(id => DB.dialogues[id]?.lines?.length)) return;
  camelLoading ||= readDialogues("ch4_camel_race", ids).then(rows => { Object.assign(DB.dialogues, rows); })
    .catch(error => { camelLoading = null; throw error; });
  await camelLoading;
}

/**
 * ラクダレース場。練習レースの流れ・記録・報酬は第4章と同じ（ch4-camel-race.js。報酬は初めての完走だけ）。
 * 第4章で走っていない人の最初の一回は、Dr.fookah ドバイ店の店先で出会い（再会）と誘いの場面（時間・お金は使わない。第4章の店先と同じ）。
 * 翌日以降の昼にレース場で、本番を見ていなければ見学（ch4_camel_watch）から。
 * 第4章で走った人が第5章で最初に来た日は、レース前の会話（ch4_camel_replay）を再会の場面に替える。昼の枠は ch4-camel-race.js が完走の時だけ
 * 記録と一緒に進めて保存するので、日常ループには slotsUsed: 0 を返す（二重に進めない。第4章と同じ）。体力・お金は使わない。
 */
async function visitCamelTrack(owner) {
  if (chapterFiveCamelMeetDue(owner)) return meetFarisAtShop(owner);
  let race;
  try { [race] = await Promise.all([import("./ch4-camel-race.js"), loadCamelScenes()]); } catch {
    toast(LOAD_FAILED);
    return unused;
  }
  if (state !== owner) return unused;
  const result = await keepDailyHud(() => race.visitCamelRace({
    read: id => readCamelScene(id, owner),
    replayIntro: !owner.flags[CAMEL_AGAIN.flag] || camelPhotoDue(owner),
    isCurrent: () => state === owner,
    beforeRace: () => showHud(false),
  }));
  return result.used && state === owner ? { used: true, exerted: false, slotsUsed: 0 } : unused;
}

/** 第5章の店先。第4章で会ったか、招待を聞いたか、本番を見たかで会話を分け、誘われた段階に進める。 */
async function meetFarisAtShop(owner) {
  const camel = camelRaceRecord(owner);
  owner.flags[CH5_CAMEL_KNOWN] = camel.stage === CAMEL_STAGES.unknown ? 0 : camel.watched ? 3 : camel.stage;
  let done = false;
  try { done = await read(CH5_CAMEL_MEET.scene, camelSceneBg(CAMEL_SCENES.meet), owner); } finally { delete owner.flags[CH5_CAMEL_KNOWN]; }
  if (!done || !advanceChapterFiveCamelMeet(owner)) return unused;
  owner.flags[CAMEL_AGAIN.flag] = true; // 店先で会い直したので、レース場で再会を繰り返さない
  save();
  toast("レースは明日の朝。「昼の行動」で参加しよう", { kind: "good" });
  return unused;
}

async function readCamelScene(id, owner) {
  const extra = id !== CAMEL_SCENES.replay ? null : !owner.flags[CAMEL_AGAIN.flag] ? CAMEL_AGAIN
    : camelPhotoDue(owner) ? CAMEL_PHOTO : null;
  if (!await read(extra?.scene ?? id, camelSceneBg(id), owner)) return false;
  if (extra) { owner.flags[extra.flag] = true; save(); }
  return true;
}

/**
 * ヌールと砂丘へ（誘われていれば）。外出・ツアー代・1日1回・記録・報酬は第4章と同じ（ch4-desert.js の performDesertSpot）。
 * 第5章でまだヌールに会い直していなければ、カフェ・オアシスの表のデスクで再会の場面を読んでから出かける。なるは地元にいるので砂丘に来ない（naru: false）。
 * 初めての砂丘の夕日は第5章の言い方（CH5_NOOR_SCENES）。
 * 第4章の締めくくりで「二人で見たい」と答えたまま砂丘へ行けずに帰国した人は、告白を待たれている（ツアー代なし）。
 * 再会は約束の続きの言い方（台本の条件で出す一時の印 NOOR_PROMISE_FLAG）にし、滑ったあとの夕日で confession_noor を読む
 * （帰国した後の言い方は台本の tournament_finished の分岐。第5章で締めくくりを迎えた人は visiting の分岐）。
 * day は通算の日（ch4-desert-progress.js の desertChapterFiveSpots）。
 */
async function visitDunes(spot, owner) {
  let desert, romance;
  try {
    [desert, romance] = await Promise.all([import("./ch4-desert.js"), import("../daily/romance.js")]);
    await desert.loadDesertDialogues();
    if (state === owner && !metNoorAgain(owner) && noorConfessionWaiting(owner)) await desert.loadNoorConfession();
  } catch {
    toast(LOAD_FAILED);
    return unused;
  }
  if (state !== owner) return unused;
  if (!metNoorAgain(owner) && !owner.flags._story_shuraba_unresolved) {
    owner.flags[NOOR_PROMISE_FLAG] = noorConfessionWaiting(owner) && romance.romanceRouteOpen(DESERT_GUIDE);
    let done = false;
    try { done = await read(DUNES_AGAIN.scene, "bg_dubai_cafe_salim_day", owner); } finally { delete owner.flags[NOOR_PROMISE_FLAG]; }
    if (!done) return unused;
    state.flags[DUNES_AGAIN.flag] = true;
    save();
  }
  return desert.performDesertSpot(spot, { day: state.day, showHud, naru: false, scene: chapterFiveNoorScene });
}

/**
 * カフェ・オアシス（第5章・締めくくりを迎えるまで。2026-11-07 オーナー決定）。一台の代金・1日1回・段階の会話・♥3の問い・♥5の締めくくり・
 * 好感度（第5章の通いの値）は第4章と同じ（ch4-desert.js の performDesertSpot）。第4章の宿や大会の前を前提にする書き出しだけ第5章の場面に替える。
 * 第4章で通っていた人の、第5章で最初の来店は再会の場面だけを今日の来店にする（雑談と同じ一台・好感度。段階の会話は次の来店から）。
 */
async function visitNoorCafe(spot, owner) {
  let desert;
  try { desert = await import("./ch4-desert.js"); await desert.loadDesertDialogues(); } catch {
    toast(LOAD_FAILED);
    return unused;
  }
  if (state !== owner) return unused;
  if (!metNoorAgain(owner) && desertProgress(owner).talks > 0) {
    if (DESERT_CAFE_PRICE > spendableMoney(owner)) { toast(`お金が足りない（${DESERT_CAFE_PRICE.toLocaleString("ja-JP")}円）`, { se: "error" }); return unused; }
    if (!await read(NOOR_CAFE_AGAIN, "bg_dubai_cafe_salim_day", owner) || !completeDesertReunion(owner, owner.day)) return unused;
    addMoney(-DESERT_CAFE_PRICE);
    gainAffinity(DESERT_GUIDE, visitAffinity("talk"));
    owner.flags[DUNES_AGAIN.flag] = true;
    save();
    return { used: true, exerted: false };
  }
  const chain = await visitNoorChain(owner, DESERT_CAFE_PRICE);
  if (chain) return chain;
  if (state !== owner) return unused;
  const result = await desert.performDesertSpot(spot, { day: state.day, showHud, naru: false, scene: chapterFiveNoorScene });
  // 第5章で出会いを読み終えたら、砂丘の前の再会（久しぶり）は読まない
  if (state === owner && desertProgress(owner).talks > 0 && !owner.flags[DUNES_AGAIN.flag]) { owner.flags[DUNES_AGAIN.flag] = true; save(); }
  return result;
}

async function visitNoorDesk(spot, owner) {
  if (!owner.finales?.[DESERT_GUIDE] || !desertDaytime(owner)) return unused;
  const day = owner.day;
  const visit = desertCafeVisit(owner, day);
  if (visit?.kind !== "talk") return unused;
  const pair = noorFarisDue(owner, day);
  if (pair && !DB.dialogues[pair]?.lines?.length) {
    try { await (await import("./ch4-desert.js")).loadDesertDialogues(); } catch { toast(LOAD_FAILED); return unused; }
    if (state !== owner) return unused;
  }
  const chain = await visitNoorChain(owner, 0);
  if (state !== owner) return unused;
  const result = chain ?? await readNoorDeskTalk(spot, owner, visit, day);
  if (result.used && state === owner) owner.flags[DUNES_AGAIN.flag] = true;
  if (result.used && pair && await read(pair, spot.preview, owner)) completeNoorFaris(owner, pair, day);
  return result;
}

async function readNoorDeskTalk(spot, owner, visit, day) {
  let after = bondAfterNext(owner, DESERT_GUIDE);
  if (after?.kind !== "story") after = null;
  if (after) {
    try { await loadBondAfterScenes(DB); } catch { after = null; }
    if (state !== owner) return unused;
  }
  if (!await read(after?.scene || visit.id, spot.preview, owner)) return unused;
  if (after) {
    if (!completeDesertReunion(owner, day)) return unused;
    markBondAfterRead(owner, DESERT_GUIDE, after);
  } else if (!completeDesertCafeVisit(owner, visit, day)) return unused;
  return { used: true, exerted: false };
}

async function visitNoorChain(owner, fee) {
  const day = owner.day;
  if (desertCafeVisit(owner, day)?.kind !== "talk") return null;
  const chain = await chainVisitDue(CH5_NOOR_DESK_ID, owner);
  if (!chain || state !== owner) return null;
  if (fee > spendableMoney(owner)) {
    toast(`お金が足りない（${fee.toLocaleString("ja-JP")}円）`, { se: "error" });
    return unused;
  }
  if (!await playChainStage(chain, id => read(id, "bg_dubai_cafe_salim_day", owner)) || !completeDesertReunion(owner, day)) return unused;
  if (fee) {
    addMoney(-fee);
    gainAffinity(DESERT_GUIDE, visitAffinity("talk"));
  }
  return { used: true, exerted: false };
}

/** 夜: ドバイにいれば屋敷の客間で寝る（帰らない）。 */
export async function dubaiNight() {
  state.flags._home_tonight = true; // 地元の帰り道の一言・自宅の場面はドバイでは出さない（#5667。東京の tokyoNight と同じ）
  // 恋人のヌールが屋敷の門まで会いに来る夜（#4010。出迎えの後に一度だけ）
  const owner = state, scene = noorLoverSceneDue(state, "night");
  if (scene) {
    try { await loadDubaiScenes(); } catch { /* 読めなければ今夜は見送る */ }
    if (state === owner && DB.dialogues[scene]?.lines?.length && await read(scene, "bg_dubai_street_night", owner)) {
      state.flags[noorLoverReadFlag("night")] = true;
      save();
    }
  }
  await showBg(RESIDENCE_BG, "night");
  return true;
}
export const dubaiWakeBackground = () => RESIDENCE_BG;
