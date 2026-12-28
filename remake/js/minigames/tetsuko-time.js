import { isInterrupted, watchGameVisibility } from "../core/rotate-guard.js";
import { openMinigamePause } from "./minigame-pause.js";
import { recordPlayMastery, syncPlayMastery, masteryLine } from "../core/play-mastery.js";
import { withMinigameStyles } from "./minigame-styles.js";
import { emit } from "../core/bus.js";
import { levelGrowth } from "../core/growth-mode.js";
import { MAX_LEVEL } from "../core/rules.js";
import { phraseChunks } from "../vn/text.js";
// 「てつこといっしょ / TETSUKO TIME」（#2454）の画面と本編との確定点。猫の状態・反応・自律行動は tetsuko-model.js。
//
// 初めは mukai の帰りに裏口へ。一度会うと、次の日から店で行動せずに直接立ち寄れる。
// 「てつこといっしょ」→ 来訪4回未満なら既存の段階会話を先に読む（関係進展の正本）→ この画面 →
// 閉じたら settleTetsukoTime で確定し、呼び出し側が回復12と toast。第3章・第5章とも地図のピンは作らない。
//
// 画面（計画 §5・UI v2 は docs/spec/tetsuko_time.md §6）: 縦の #stage いっぱいに、裏口の庭と手元の道具を並べる。
// 背景は裏口の絵（届くまでは bg_street に CSS の壁・戸・ベンチ）。猫は既存の5表情を同じ枠で切り出して大きく見せ、
// しぐさの絵が届いた物から差し替える（tetsuko-art.js の ART_READY）。小物・UI も同じ。文字は絵に焼き込まない。
// 手元の道具: なでる手／猫じゃらし／ブラシ。じゃらしは指やマウスで直接動かし、てつこが飛びつく。ブラシは猫をなぞる。
// どれも下のボタン1回でも同じ結果（筆圧・精度・時間制限は求めない）。「帰る」は膝に乗られている時にも押せる。
// 手応えの作り直し（§10・2026-11-11）: ごきげんのハート・おねだりの吹き出し・なでる場所・飛びつきと空振り・擬音と小さな粒・
// 触らずにいると見守ったことになる。常に出す文字は道具の名前だけにし、反応の一行は少しで消す。
// ごきげんとなかよし（§12・2026-11-27）: 画面のハート5つは、その日のごきげん（上がり下がりする）。5つそろうか、付き合ってくれる回数を
// 使い切ると切り上げる。帰る時のハートの数だけ、なかよし（肉球5つ・来訪をまたいで溜まる）が伸び、節目でおみやげを置いていく。
//
// てつこと裏口の猫の原画・採用記録は asset_sources/tetsuko-care/README.md。
//
// DOM 依存（ui.js / util.js / audio.js / data.js）は openTetsukoTime の中で遅延 import する。
// 本ファイルの top-level（確定点）は DOM 非依存で、Node のテストからそのまま import できる。
import { TOKYO_OUTINGS } from "../chapters/ch3-outing-progress.js";
import {
  OUTINGS_FLAG, TETSUKO_TIME_FLAG, readTetsukoRecord, tetsukoVisits, tetsukoPlayedToday, createSession, previewTetsukoVisitors, openingReaction, act, canAct, toyOut,
  autonomous, autoDelay, placeProp, canPlaceProp, takePhoto, farewell, sessionResult, sessionMoodLabel, propById, momentById, propUnlocked,
  MOMENTS, PROPS, SLOTS, SLOT_NAMES, discoveryGuide, invite, peakReaction, wrapUpReaction, seekMoment, joyHearts, JOY_MAX, JOY_HEARTS, PLAY_AUTO_CATCH, VISIT_JOY,
  canPhoto, photoShy, sulky, visitOutcome, bondLevel, BOND_GIFTS, BOND_MARKS, BOND_STEP, BOND_TURN_LEVELS, BOND_EMBERS, PHOTO_HEARTS, BLACK_CAT_PHOTO,
} from "./tetsuko-model.js";
export { tetsukoPlayedToday };
import { ART_READY, PROP_TRIM, BENCH_CUSHIONS,
  hasPose, poseUrl, artAttrs, hasUi, tkIconUrl, hasScene, sceneUrl, giftUrl, blackCatUrl } from "./tetsuko-art.js";
import { tetsukoTheme, titleCat } from "./tetsuko-theme.js";
import { HELP_TITLE, helpCard, careHint } from "./tetsuko-help.js";
import { tetsukoThought, bookThought, visitCaption, visitNote, TETSUKO_VOICE_LEVEL } from "./tetsuko-voice.js";
import { visitorById, isRareVisitor, rareGuest, visitorComment, visitorTrick, offerVisitorApple, canMeetVisitors, knowsVisitors, readVisitors,
  openVisitorYard, visitorTick, takeGatheringPhoto } from "./tetsuko-visitors.js";
import { CAT_DECOR, orderCatItem, settleCatOrder } from "./tetsuko-shop.js";
import { openCatCamera } from "./tetsuko-camera.js";
import { playCard } from "./tetsuko-play-card.js";
import { highFive } from "./tetsuko-high-five.js";
import { walkCanvas } from "./tetsuko-walk.js";
import { fingerReply } from "./tetsuko-touch.js";
import { catTravel } from "./tetsuko-motion.js";
import { slotZoom, yardLayout, catPlacement, localPoint } from "./tetsuko-portrait.js";
import { openPantry } from "./tetsuko-pantry.js";
import { guestImage, renderVisitorBook } from "./tetsuko-visitor-book.js";

/** 訪問中の進行を読むだけの予告（読み上げ用。画面は残りの回数を数字と丸で見せる）。切り上げの判定はモデルに任せる。 */
export function tetsukoVisitNotice(session) {
  if (session.ended) return "今日のふれあいはおしまい";
  if (session.maxTurns - session.turns <= 2) return "そろそろおしまい";
  return "";
}

export const TETSUKO_TIME = Object.freeze({
  id: "tetsuko_time",
  title: "てつこといっしょ",
  roman: "TETSUKO TIME",
});

/** 有効なふれあい1回で戻る体力。「少し構っていく」と同じ内部値（正本は TOKYO_OUTINGS.tetsuko.stamina = 12）。 */
export const TETSUKO_STAMINA = TOKYO_OUTINGS.find(outing => outing.id === "tetsuko")?.stamina ?? 12;

/**
 * 本編アダプターの確定点（#2454 §10-4・実装計画 §3）。DOM を持たない同期の純関数。
 * 意味のあるふれあい（result.meaningful）で、まだ確定していない訪問キー（result.visitKey）のときだけ、
 * この一回の処理の中で (a) 来訪記録 _ch3_outings.tetsuko を +1、(b) _tetsuko_time に小物の配置・発見・
 * アルバム・おやつの日・とっておきの通算回数・溜まったごきげん（affection）・訪問キーを書き、{ committed:true, stamina:12 } を返す。
 * 呼び出し側が同じ処理の中で addStamina(12) と toast を出す。画面を開いてすぐ帰った回は、遊んだ日と、その日に発見・撮影したしぐさを記録する。
 * #2455: 確定後に共通の達人進捗を記録し、認定時の火種は growth の購読先で精算する。
 * なかよし（affection）は来訪をまたいで溜まる。この回の分（result.care＝帰る時のハートの数で決まる・上限 VISIT_JOY）を足し、
 * 火種の節目（BOND_EMBERS: 肉球3つ・5つ）に初めて届いた確定で "tetsuko-hearts"（{ state, affection, full }）を知らせる
 * （火種は growth の購読先が精算する。full は肉球5つ）。5つの後は5つのまま。おみやげ（gifts）は、なかよしが節目に届いている物だけ書く。
 * 買い物の代金だけ所持金から差し引く。経験値・能力・人物の好感度・日付・時間帯は変えない。
 * 「少し構っていく」（台本だけ読む短い経路）も同じ確定点を通る（result に小物・発見が無ければ記録を保つ）。
 * @param {object} value 現在のセーブ
 * @param {{ meaningful?: boolean, played?: boolean, photoTaken?: boolean, newFound?: string[], visitKey?: string, props?: object, found?: string[], album?: object[], treatDay?: number|null, peaks?: number, care?: number }} [result]
 * @returns {{ committed: boolean, stamina?: number, memoriesSaved?: boolean }}
 */
export function settleTetsukoTime(value, result) {
  if (!value?.flags || typeof result?.visitKey !== "string" || !result.visitKey) return { committed: false };
  const record = readTetsukoRecord(value);
  if (record.lastKey === result.visitKey || tetsukoPlayedToday(value)) return { committed: false };
  if (!result.meaningful && !result.played) return { committed: false };
  const playedDay = Number.isFinite(value.day) ? value.day : record.playedDay;
  const visitors = readVisitors(result.visitors ?? record.visitors);
  const before = value.money;
  const receipt = result.visitKey === tetsukoVisitKey(value) ? result.shopping : null;
  const shop = settleCatOrder(value, record, receipt, visitors);
  const purchased = shop.owned.length ? { shop } : {};
  if (value.money < before) { emit("money", { delta: value.money - before }); emit("hud"); }
  if (!result.meaningful) {
    const memoriesSaved = result.newFound?.length || result.photoTaken || value.money < before
      || JSON.stringify(record.visitors) !== JSON.stringify(visitors);
    value.flags[TETSUKO_TIME_FLAG] = readTetsukoRecord({ flags: { [TETSUKO_TIME_FLAG]: {
      ...record, ...purchased, playedDay, lastKey: result.visitKey, visitors, props: visitors.visits.calico ? result.props ?? record.props : record.props,
      found: [...record.found, ...(Array.isArray(result.newFound) ? result.newFound : [])],
      album: result.photoTaken ? result.album : record.album,
    } } });
    return memoriesSaved ? { committed: false, memoriesSaved: true } : { committed: false };
  }
  syncPlayMastery(value);
  const counts = value.flags[OUTINGS_FLAG] && typeof value.flags[OUTINGS_FLAG] === "object" ? value.flags[OUTINGS_FLAG] : {};
  value.flags[OUTINGS_FLAG] = { ...counts, tetsuko: tetsukoVisits(value) + 1 };
  // 新しい記録は正規化してから書く（壊れた値・未知の id・同じ瞬間の重複を残さない）。
  const next = readTetsukoRecord({ flags: { [TETSUKO_TIME_FLAG]: {
    ...purchased, props: result.props || record.props,
    visitors,
    found: [...record.found, ...(Array.isArray(result.found) ? result.found : [])],
    album: Array.isArray(result.album) ? result.album : record.album,
    treatDay: result.treatDay === undefined ? record.treatDay : result.treatDay,
    playedDay,
    // とっておきを見た通算の回数（手帳に出すだけ）。壊れた値は足さない。
    peaks: record.peaks + Math.max(0, Math.floor(Number(result.peaks) || 0)),
    // 溜まった、なかよし: 1回の来訪は VISIT_JOY まで（肉球5つまで、いちばん早くて10回）。壊れた値・「少し構っていく」（care が無い）は足さない。
    affection: record.affection + Math.min(VISIT_JOY, Math.max(0, Math.floor(Number(result.care) || 0))),
    gifts: [...record.gifts, ...(Array.isArray(result.gifts) ? result.gifts : [])],
  } } });
  // おみやげは、なかよしが節目に届いている物だけ（結果の値をそのまま信じない）。
  next.gifts = next.gifts.filter(id => record.gifts.includes(id) || BOND_GIFTS.some(gift => gift.id === id && gift.at <= next.affection));
  value.flags[TETSUKO_TIME_FLAG] = { ...next, sessions: record.sessions + 1, lastKey: result.visitKey };
  recordPlayMastery(value, "tetsuko", result, `${value.cycle || 1}:${result.visitKey}`);
  if (BOND_EMBERS.some(at => record.affection < at && next.affection >= at))
    emit("tetsuko-hearts", { state: value, affection: next.affection, full: next.affection >= JOY_MAX });
  return { committed: true, stamina: TETSUKO_STAMINA };
}

/** 親の mukai 訪問から作る、安定した訪問キー（同じ訪問の再確定・二重押しを止める）。 */
export const tetsukoVisitKey = value => `${value?.chapter ?? 0}:${value?.day ?? 0}:${value?.slot ?? 0}:${tetsukoVisits(value)}`;

// ---- 画面 ---------------------------------------------------------------------------------------
const yen = n => n.toLocaleString("ja-JP") + "円";
const FACES = Object.freeze(["normal", "smile", "serious", "surprise", "sleep"]);
// 手元の道具（右下）。tool のある物は、押すとその道具に持ち替えて1回行う（じゃらし・ブラシは直接も動かせる）。おやつは種類を選んでから1回。
// 「止める」「そっと見守る」のボタンは無い: じゃらしは、てつこが自分で飛びつく。触らずにいれば、隣で見守ったことになる。
const DOCK = Object.freeze([
  { kind: "pet", tool: "hand", label: "なでる", icon: "hand" },
  { kind: "play", tool: "toy", label: "じゃらし", icon: "teaser" },
  { kind: "brush", tool: "brush", label: "ブラシ", locked: "まだ早い", icon: "brush" },
  { kind: "treat", label: "おやつ", locked: "今日はもう", icon: "treat" },
]);
// 線のアイコン（Codex のアイコンが届くまで。currentColor の細い線で描く）
const ICONS = Object.freeze({
  ticket: '<rect x="1.5" y="5" width="21" height="14" rx="3"/><path d="M5 12h.1M12 12h.1M19 12h.1" stroke-width="3.5" stroke-linecap="round"/>',
  save: '<path d="M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5"/>',
  help: '<circle cx="12" cy="12" r="9"/><path d="M9 9a3 3 0 1 1 4 3c-1 .5-1 1-1 2m0 3v.1"/>',
  catalog: '<path fill="#ffc67b" d="M3 11 4 3l5 3a11 11 0 0 1 6 0l5-3 1 8a9 8 0 1 1-18 0Z"/><path d="M8 11v1m8-1v1m-6 3q1 1.5 2 0 1 1.5 2 0M2 14l3 .5m14 0 3-.5M2 17l3-1m14 0 3 1"/>',
  hand: '<path d="M8.5 13V6.2a1.4 1.4 0 0 1 2.8 0V12m0-1.6V4.6a1.4 1.4 0 0 1 2.8 0v6.2m0-5a1.4 1.4 0 0 1 2.8 0v6m0-3.6a1.4 1.4 0 0 1 2.8 0v5.6c0 4-2.6 6.8-6.4 6.8-2.7 0-4.4-1.3-5.7-3.4L4.6 14.4a1.5 1.5 0 0 1 2.4-1.8L8.5 14"/>',
  teaser: '<path d="M4 20 15.5 8.5"/><path d="M15.5 8.5c1.6-3.4 3.3-4.6 5-4.5-.2 1.9-1.2 3.6-4.3 5.3"/><path d="M15.2 8.8c3.5-.4 5 .5 5.6 1.8-1.7.8-3.6.6-5.8-1.4"/><circle cx="16.5" cy="7.5" r="1.1"/>',
  brush: '<rect x="3.5" y="4.5" width="11" height="7" rx="2"/><path d="M5.5 11.5v2.2m2.5-2.2v2.6m2.5-2.6v2.2m2.5-2.2v2.6"/><path d="M12.8 7.2 20.5 18.6a1.6 1.6 0 0 1-2.7 1.7L10.6 9"/>',
  treat: '<ellipse cx="12" cy="15.5" rx="8.5" ry="3"/><path d="M3.5 15.5c.6 2.4 3.9 4 8.5 4s7.9-1.6 8.5-4"/><path d="M8.5 12.4c1.6-1.5 3.7-1.9 6.1-.6m-4.4-1.4c1-.9 2.6-1.1 4 .1"/>',
  watch: '<path d="M3.5 13.5h17M5.5 13.5v6m13-6v6"/><path d="M6.5 13.5c.4-1.6 1.7-2.4 5.5-2.4s5.1.8 5.5 2.4"/><circle cx="12" cy="5.6" r="1.9"/><path d="M12 7.5v3.6"/>',
  decor: '<path d="M4 9.5 12 6l8 3.5v8.5L12 21.5 4 18z"/><path d="M4 9.5 12 13l8-3.5M12 13v8.5"/><path d="M4 9.5 2 6.4 9.8 3.2 12 6m8 3.5 2-3.1L14.2 3.2 12 6"/>',
  book: '<path d="M4.5 4.5h10.5a2.5 2.5 0 0 1 2.5 2.5v13H7a2.5 2.5 0 0 1-2.5-2.5z"/><path d="M4.5 17.5A2.5 2.5 0 0 1 7 15h10.5"/><circle cx="11" cy="10.6" r="1.6"/><circle cx="8.6" cy="8.2" r=".8"/><circle cx="10.4" cy="7.3" r=".8"/><circle cx="12.4" cy="7.4" r=".8"/><circle cx="13.9" cy="8.6" r=".8"/>',
  photo: '<rect x="3.5" y="6.5" width="17" height="13" rx="2"/><path d="M8.5 6.5 10 4h4l1.5 2.5"/><circle cx="12" cy="13" r="3.6"/><path d="M17.3 9.3h.01"/>',
  back: '<path d="M6 21V4.5A1.5 1.5 0 0 1 7.5 3h9A1.5 1.5 0 0 1 18 4.5V21"/><path d="M4 21h16"/><rect x="9" y="6" width="6" height="5" rx=".5"/><path d="M14.8 15.2h.01"/>',
  heart: '<path d="M12 20.3C7.4 17 3 13.4 3 8.9 3 6 5.1 3.9 7.8 3.9c1.7 0 3.2.9 4.2 2.3 1-1.4 2.5-2.3 4.2-2.3C18.9 3.9 21 6 21 8.9c0 4.5-4.4 8.1-9 11.4z"/>',
  wish: '<path d="M4 5.5h16a1.5 1.5 0 0 1 1.5 1.5v8a1.5 1.5 0 0 1-1.5 1.5h-8L8 20.5v-4H4A1.5 1.5 0 0 1 2.5 15V7A1.5 1.5 0 0 1 4 5.5z"/><path d="M8 11h.01M12 11h.01M16 11h.01"/>',
  turns: '<circle cx="5" cy="12" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="19" cy="12" r="2"/>',
  bag: '<g stroke="#502519" stroke-width="1.3"><path d="M8 6V4q0-2 2-2h4q2 0 2 2v2" stroke-width="2.1"/><rect x="2" y="6" width="20" height="15" rx="3.5" fill="#c9763b"/><rect x="3.5" y="7" width="17" height="12" rx="2.5" fill="#f4ae53" stroke="none"/><path fill="#ffd782" d="M2 8Q2 5 5 5h14q3 0 3 3v3l-10 3-10-3Z"/><path d="M4 8h16" stroke="#fff4c8"/><rect x="9.6" y="11" width="4.8" height="5.5" rx="1.4" fill="#fff6cd"/><path d="M12 13v1"/></g>',
  tap: '<circle cx="12" cy="13" r="3.2"/><path d="M12 3.5v3M5.3 6.3l2.1 2.1M18.7 6.3l-2.1 2.1M3.5 13h3M17.5 13h3"/>',
  paw: '<path d="M12 12.2c-2.8 0-5 2.2-5 4.6 0 1.6 1.2 2.6 2.7 2.6.9 0 1.5-.4 2.3-.4s1.4.4 2.3.4c1.5 0 2.7-1 2.7-2.6 0-2.4-2.2-4.6-5-4.6z"/><ellipse cx="6" cy="10.4" rx="1.7" ry="2.2"/><ellipse cx="9.7" cy="6.6" rx="1.7" ry="2.3"/><ellipse cx="14.3" cy="6.6" rx="1.7" ry="2.3"/><ellipse cx="18" cy="10.4" rx="1.7" ry="2.2"/>',
});
// 怒りのしるし（嫌がった時に頭のそばへ出す）と、火種のしるし（手帳の「なかよし」の節目）。
const ANGER_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9.5 3c0 4-2.5 6.5-6.5 6.5M14.5 3c0 4 2.5 6.5 6.5 6.5M9.5 21c0-4-2.5-6.5-6.5-6.5M14.5 21c0-4 2.5-6.5 6.5-6.5"/></svg>';
const BOND_REWARD_SVG = levelGrowth()
  ? '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2 15 8.5 22 9.4 17 14.4 18.2 21.5 12 18 5.8 21.5 7 14.4 2 9.4 9 8.5Z"/></svg>'
  : '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.5C12.6 6 9 8 7.6 11.6 6.3 15 8 20.5 12 21c4-.5 5.7-5.1 4.6-8.6-.6-1.4-1.6-2.4-2-3.6-.8 1.2-1.4 1.7-2.4 1.9.8-3.2.8-5.7-.2-8.2z"/></svg>';
// 専用テーマのアイコンの絵（#3213）が届いていれば絵、無ければ線の SVG。
const icon = name => {
  const art = tkIconUrl(name);
  if (art) return `<img class="tt-ico tt-ico-art" src="${art}" alt="" aria-hidden="true" draggable="false" decoding="async">`;
  return `<svg class="tt-ico" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">${ICONS[name] || ""}</svg>`;
};
const HEART_SVG = `<svg viewBox="0 0 24 24" aria-hidden="true">${ICONS.heart}</svg>`;
// おねだりの吹き出しに出すアイコン（見守る＝隣に座る。何もせず待つ）
const WISH_ICON = Object.freeze({ pet: "hand", play: "teaser", brush: "brush", treat: "treat", watch: "watch", decor: "decor" });
const WISH_LABEL = Object.freeze({ pet: "なでてほしい", play: "じゃらしで遊びたい", brush: "ブラシをかけてほしい", treat: "おやつがほしい", watch: "そばにいてほしい", decor: "何か置いてほしい" });
/**
 * なでた場所（猫の枠の中の割合 rx・ry から）。広い範囲で分け、隠れた一点の正解探しにしない。
 * 座った絵: 上が頭、その下があご、下の左がしっぽ、ほかは体（背中）。丸くなった絵: 右が頭、左が背中。
 */
export function petZoneAt(rx, ry, { curled = false, flip = false } = {}) {
  const x = flip ? 1 - rx : rx;
  if (!Number.isFinite(x) || !Number.isFinite(ry)) return "head";
  if (curled) return x > 0.52 ? "head" : "back";
  if (ry < 0.46) return "head";
  if (ry < 0.64) return "chin";
  return x < 0.28 ? "tail" : "back";
}
const STEP_MS = 1000, STEP_REDUCED_MS = 700, FAREWELL_MS = 3000, FAREWELL_REDUCED_MS = 1800, WRAP_MS = 4500, WRAP_REDUCED_MS = 2200, AFTER_ACTION_MS = 1600;
const HOLD_MS = 580;
const STROKE_PX = 80, STROKE_GAP_MS = 420, BRUSH_PX = 100, BRUSH_GAP_MS = 520;
const TOY_SWING_PX = 170, TOY_SWING_GAP_MS = 480, TOY_STILL_MS = 750, TOY_CATCH_PX = 300, TOY_HELD_MS = 1700;
const POUNCE_MS = 380, POUNCE_HIT_PX = 150, POUNCE_LEAD = 0.5, HEADING_FRESH_MS = 140;
const TOAST_MS = 3200, CAPTION_MS = 3800, PHOTO_HOLD_MS = 6500, PEAK_DELAY_MS = 900, PEAK_GLOW_MS = 2400, HEART_FLY_MS = 480, GHOST_MS = 1500;
// 帰りの札（今日のハート → なかよし）: 肉球が伸びはじめるまで・おみやげが出るまで・自分で帰った時に出しておく長さ・おみやげがある時に足す長さ。
const RESULT_FILL_MS = 700, RESULT_GIFT_MS = 2200, RESULT_LEAVE_MS = 2800, RESULT_GIFT_HOLD_MS = 2600;
/** この長さだけ触らずにいると、隣で見守っていることになる（見守る＝操作と同じ扱い）。 */
export const WATCH_IDLE_MS = 7000;
// 一瞬だけのしぐさの絵（鳴く・つつく）は、この長さで表情の絵に戻す（口を開けたまま止まらない）。
const FLEETING_ART = Object.freeze({ mew: 1500, poke: 1300, stand: 1500 });
// 体の小さな動き（.tt-cat-body に Web Animations で掛ける。姿勢の transform とは別の層）
const MOVES = Object.freeze({
  squish: [[{ transform: "scale(1.03, .97)" }, { transform: "scale(.98, 1.03)", offset: .55 }, { transform: "none" }], 320],
  wiggle: [[{ transform: "none" }, { transform: "rotate(-4deg) scale(1.025, .98)", offset: .25 }, { transform: "rotate(4deg) scale(1.025, .98)", offset: .6 }, { transform: "none" }], 560],
  hop: [[{ transform: "translateY(0) scale(1.04, .96)" }, { transform: "translateY(-34px) scale(.98, 1.03)", offset: .45 }, { transform: "translateY(0) scale(1.04, .96)", offset: .85 }, { transform: "none" }], 420],
  hop2: [[{ transform: "translateY(0) scale(1.04, .96)" }, { transform: "translateY(-40px) scale(.98, 1.03)", offset: .22 }, { transform: "translateY(0) scale(1.04, .96)", offset: .45 },
    { transform: "translateY(-26px) scale(.97, 1.04)", offset: .68 }, { transform: "translateY(0) scale(1.03, .97)", offset: .9 }, { transform: "none" }], 820],
  jolt: [[{ transform: "none" }, { transform: "translateY(-18px) scale(.98, 1.03)", offset: .3 }, { transform: "none" }], 280],
  skid: [[{ transform: "none" }, { transform: "translateX(28px) rotate(10deg) scale(1.04, .96)", offset: .32 }, { transform: "translateX(-8px) rotate(-4deg)", offset: .7 }, { transform: "none" }], 580],
  turn: [[{ transform: "none" }, { transform: "translateX(10px) rotate(6deg)", offset: .4 }, { transform: "translateX(4px) rotate(2deg)", offset: .8 }, { transform: "none" }], 520],
  shake: [[{ transform: "none" }, { transform: "translateX(-5px)", offset: .2 }, { transform: "translateX(5px)", offset: .4 }, { transform: "translateX(-4px)", offset: .6 }, { transform: "translateX(4px)", offset: .8 }, { transform: "none" }], 380],
  nod: [[{ transform: "none" }, { transform: "rotate(-1.5deg) scaleY(.967)", offset: .4 }, { transform: "none" }], 780],
  tilt: [[{ transform: "none" }, { transform: "rotate(2.5deg)", offset: .38 }, { transform: "rotate(2.5deg)", offset: .65 }, { transform: "none" }], 1100],
  sway: [[{ transform: "none" }, { transform: "rotate(-1.4deg)", offset: .25 }, { transform: "rotate(1.4deg)", offset: .75 }, { transform: "none" }], 1520],
  stretch: [[{ transform: "none" }, { transform: "scale(1.02, .98)", offset: .35 }, { transform: "scale(1.02, .98)", offset: .7 }, { transform: "none" }], 980],
  melt: [[{ transform: "none" }, { transform: "scale(1.02, .98)", offset: .5 }, { transform: "none" }], 620],
  munch: [[{ transform: "none" }, { transform: "translateY(5px)", offset: .17 }, { transform: "none", offset: .34 }, { transform: "translateY(5px)", offset: .5 }, { transform: "none", offset: .67 }, { transform: "translateY(5px)", offset: .84 }, { transform: "none" }], 720],
});
// 小さな粒（文字の形の物は字で、そうでない物は CSS で描く）
const BIT = Object.freeze({ heart: "♥", spark: "✦", note: "♪", zzz: "z" });

/**
 * 「てつこといっしょ」の画面を開く（#2454 §10-2）。切り上げ・「帰る」・中断で閉じ、確定に渡す結果を返す。
 * 保存はここでは書かない（確定は呼び出し側が settleTetsukoTime で同じ処理の中に行う）。
 * @param {object} ctx
 * @param {object} ctx.value 現在のセーブ（読むだけ）
 * @param {string} [ctx.visitKey] 親の mukai 訪問の訪問キー（tetsukoVisitKey）
 * @param {string} [ctx.bg] 背景の URL（裏口）。裏口の絵（bg_mukai_backdoor）が届くまでの代わり
 * @param {() => boolean} [ctx.isCurrent] このセッションがまだ有効か（LOAD/章跨ぎで false）
 * @param {AbortSignal} [ctx.signal] 中断シグナル（pagehide などで閉じる）
 * @returns {Promise<object>} sessionResult と入場の記録。中断・LOAD・訪問済みでは meaningful:false
 */
export function openTetsukoTime(options = {}) {
  if (tetsukoPlayedToday(options.value)) return Promise.resolve({ meaningful: false, visitKey: options.visitKey ?? null });
  return withMinigameStyles("tetsuko", options.signal, () => startTetsukoTime(options));
}

async function startTetsukoTime({ value = null, visitKey = null, bg = null, isCurrent = () => true, signal = null } = {}) {
  const idle = { meaningful: false, visitKey };
  if (signal?.aborted || !isCurrent() || !value) return idle;
  const [{ el }, ui, audio, data, kit, { addActivityTutorial, activityTutorialPortrait }] = await Promise.all([
    import("../core/util.js"),
    import("../core/ui.js"),
    import("../core/audio.js"),
    import("../core/data.js"),
    import("../core/transition-kit.js"),
    import("../core/activity-tutorial.js"),
  ]);
  if (signal?.aborted || !isCurrent() || tetsukoPlayedToday(value)) return idle;
  const tod = value.slot >= 1 ? "night" : "day";
  const backdoor = ART_READY.background ? data.sceneBg?.("bg_mukai_backdoor", tod) : null;
  const scene = backdoor?.url ? backdoor : bg ? { url: bg, tint: null } : null;
  if (scene) await ui.setBg(scene.url, { instant: true, ...(scene.tint ? { tint: scene.tint } : {}) });
  if (signal?.aborted || !isCurrent()) return idle;
  const { layers, showScreen } = ui;
  const catVoices = audio.createTetsukoVoices();
  const SE = audio.SE || {};
  const bgmBefore = audio.currentBgm();
  const reduced = !!kit.reducedMotion?.();
  const session = createSession(value, { visitKey });
  const prints = new Map();
  const name = id => data.displayName?.(id, value) || (id === "mukai_master" ? "ムカイさん" : id);
  const faceSrc = face => data.portraitInfo?.("tetsuko", face)?.src || "";
  const startDay = Number(value.flags?._ch3_intro?.startDay) || null;
  const dayLabel = day => startDay && day >= startDay ? `東京 ${day - startDay + 1}日目` : "";

  return await new Promise(resolve => {
    let done = false, leaving = false, wrapping = false, mounted = false, panel = null, pauseDialog = null, tutorial;
    let farewellTimer = 0, farewellUntil = 0;
    let timer = 0, stepTimer = 0, fxTimer = 0, purrTimer = 0, stillTimer = 0, heldTimer = 0, quietUntil = 0;
    let capTimer = 0, peakTimer = 0, peakGlowTimer = 0, pounceTimer = 0, ghostTimer = 0, joyTimer = 0, wishTimer = 0, artTimer = 0;
    let tool = "hand", stroke = null, lastPetAt = 0, lastBrushAt = 0, lastSwingAt = 0, toyTravel = 0, held = false, pouncing = false;
    let toyTip = null, toyGoal = null, toyVel = { x: 0, y: 0 }, toyFrame = 0, heldFrame = 0, toyHeading = { x: 0, y: 0 }, toyMovedAt = 0;
    const guestTimers = new Map();
    let nextGuestMove = 0, guestTurn = 0;
    let shopOpen = false, visitorPage = 0;
    let selected = null, fresh = [], bookSel = null, lastAt = null, lastX = null;
    let drag = null, suppressItemClick = false, suppressSlotClick = false;
    let photoUntil = 0, free = null, lastInputAt = Date.now(), pressZone = 0, lastBitAt = 0, motion = null, asked = false;

    // -- 猫（5表情を重ねて置き、表情は data-face で切り替える。しぐさの絵が届いていれば .tt-cat-pose に出す）。
    //    .tt-cat-body は体の小さな動き（はねる・のびる・傾く）の層。姿勢（.tt-cat-frame の transform）とは別に動かす。
    const imgs = FACES.map(face => el("img.tt-cat-img", { src: faceSrc(face), alt: "", draggable: "false", dataset: { face }, decoding: "async" }));
    const pose = el("img.tt-cat-pose", { alt: "", draggable: "false", hidden: true, decoding: "sync" });
    // 座り絵の頭としっぽを元と同じ原画から切り分ける。足と胸は動かさず、首と尾の付け根を軸にする。
    const frame = el("span.tt-cat-frame", [...imgs, el("span.tt-cat-head"), el("span.tt-cat-tail")]);
    // 外部 CSS の url() が CSS からの相対パスにならないよう、同じ絵の解決後の URL を使う。
    const paint = img => `url("${img.src}")`;
    frame.style.setProperty("--soft-eyes", paint(imgs[FACES.indexOf("smile")]));
    function poseParts(face) {
      const img = imgs.find(node => node.dataset.face === face);
      const ready = !reduced && face !== "sleep" && img?.naturalWidth > 0;
      if (ready) frame.style.setProperty("--portrait", paint(img));
      frame.classList.toggle("tt-parts", ready);
    }
    for (const img of imgs) img.addEventListener("load", () => {
      if (cat.dataset.face === img.dataset.face) poseParts(img.dataset.face);
    }, { once: true });
    const body = el("span.tt-cat-body", [frame, pose]);
    const purr = el("span.tt-purr", { "aria-hidden": "true" }, [el("i"), el("i"), el("i")]);
    // おねだりの吹き出し（頭の上。文字ではなくアイコン）と、はじめての人への手本（なでる手が頭の上を往復する）
    const wish = el("button.tt-wish", { type: "button", hidden: true, onclick: answerWish, dataset: { test: "tetsuko-wish" } });
    const ghost = el("span.tt-ghost", { "aria-hidden": "true", hidden: true, html: icon("hand") });
    const touch = el("button.tt-cat-touch", { type: "button", "aria-label": "てつこ", "aria-keyshortcuts": "H",
      "aria-description": "手で長押し、またはHキーで指を差し出す" });
    const fingerMark = el("span.tt-finger", { hidden: true, "aria-hidden": "true" });
    const cat = el("div.tt-cat", { dataset: { test: "tetsuko-cat" } }, [
      el("span.tt-cat-shadow"), el("span.tt-cat-window", [walkCanvas(el), body]), purr, el("span.tt-fx", { "aria-hidden": "true" }), touch, wish, ghost, fingerMark,
    ]);
    const blackCat = session.blackCat ? el("button.tt-guest-cat", {
      type: "button", "aria-label": "黒猫を撮る", title: "黒猫を撮る", dataset: { test: "tetsuko-photo-black-cat" },
      onclick: () => openCamera({ guest: true }),
    }, [el("img", { src: blackCatUrl(), alt: "", draggable: "false", decoding: "async" }),
      el("span", { "aria-hidden": "true", html: icon("photo") })]) : null;
    const toyStick = el("i.tt-toy-stick"), toyTipEl = el("i.tt-toy-tip");
    const toy = el("span.tt-toy", { "aria-hidden": "true", dataset: { test: "tetsuko-toy" } }, [toyStick, toyTipEl]);
    const plate = el("span.tt-plate", { "aria-hidden": "true" });
    const visitorFood = el("span.tt-visitor-food", { hidden: true, role: "img", "aria-label": "来客用の置きごはん",
      dataset: { test: "tetsuko-visitor-food" } });
    // 膝（気を許した段階で、ごきげんが良いと乗ってくる）。一枚絵（膝ごと描いた、てつこ）が届いていれば、その絵を出して猫の立ち絵は隠す。
    const lapArt = el("img.tt-lap-art", { alt: "", draggable: "false", decoding: "async", hidden: true });
    const lap = el("span.tt-lap", { "aria-hidden": "true" }, [lapArt]);
    for (const name of ART_READY.scenes) { if (typeof Image !== "undefined" && session.stage >= 3) new Image().src = sceneUrl(name); }
    const slots = Object.fromEntries(SLOTS.map(slot => [slot, el("div.tt-slot", { dataset: { slot } })]));
    // 置き場所の当たり: もようがえの間は「置く・片付ける」、ふだんは置いてある物をタップして、てつこを誘う。
    const slotHits = Object.fromEntries(SLOTS.map(slot => [slot, el("button.tt-slot-hit", { type: "button", hidden: true,
      dataset: { slot, test: `tetsuko-slot-${slot}` }, "aria-label": `${SLOT_NAMES[slot]}に置く`, onclick: () => {
        if (suppressSlotClick) return;
        return panel === "decor" ? pickSlot(slot) : pokeProp(slot);
      }, onpointerdown: event => { if (panel === "decor" && session.props[slot]) beginPropDrag(event, session.props[slot]); } },
      [el("span.tt-slot-label", { text: SLOT_NAMES[slot] })])]));
    // 擬音と小さな粒（庭の左上を基準に置く）
    const pops = el("div.tt-pops", { "aria-hidden": "true" });
    const visitors = el("div.tt-visitors", { role: "group", "aria-label": "裏口に来ている猫", dataset: { test: "tetsuko-visitors" } });
    const pawprints = el("i.tt-visitor-tracks", { hidden: true, "aria-label": "小皿のそばの足あと", role: "img",
      html: `<svg viewBox="0 0 24 24">${ICONS.paw}</svg>`.repeat(2) });
    // 絵と遊びの層は庭の実寸に揃える。陰とごきげんの明かりは猫の後ろに置く。
    const camPlay = el("div.tt-cam.tt-cam-play", [...Object.values(slots), lap, plate, visitorFood, pawprints, blackCat, visitors, cat, toy, ...Object.values(slotHits), pops]);
    const yard = el("div.tt-yard", { dataset: { opening: "1" } }, [
      el("div.tt-cam.tt-cam-set", { "aria-hidden": "true" }, [
        // 裏口の絵（届いていれば）。庭の大きさに合わせて座面を揃える。
        backdoor?.url ? el("img.tt-backdrop", { src: backdoor.url, alt: "", draggable: "false", decoding: "async" }) : null,
        el("div.tt-set", [
          el("div.tt-wall", [el("div.tt-door", [el("i.tt-door-window"), el("i.tt-door-knob")]), el("i.tt-lamp")]),
          el("div.tt-ground"),
          el("div.tt-bench", [el("i.tt-bench-seat"), el("i.tt-bench-leg.l"), el("i.tt-bench-leg.r")]),
          el("div.tt-sacks", [el("i"), el("i"), el("i")]),
        ]),
      ]),
      el("i.tt-vignette", { "aria-hidden": "true" }, reduced ? [] :
        Array.from({ length: 12 }, (_, i) => el("i", { style: {
          left: (3 + (i * 23) % 54) + "%", top: (10 + i * 41 % 59) + "%",
          animationDelay: -i * 1.83 + "s", animationDuration: (7 + i % 5) + "s",
        } }))),

      el("i.tt-glow", { "aria-hidden": "true" }),
      camPlay,
    ]);

    // -- ごきげん（題の札の下。ハート5つ）と、今日のてつこ（気分のしるし。文は「？」で読める）
    const hearts = Array.from({ length: JOY_HEARTS }, () => el("i.tt-heart", { html: HEART_SVG + HEART_SVG }));
    const joyBar = el("div.tt-joy", { role: "img", dataset: { test: "tetsuko-joy" } }, hearts);
    const mood = el("span.tt-mood", { role: "img", dataset: { test: "tetsuko-mood", mood: session.mood } });
    const visitNotice = el("span.tt-visit-notice", { role: "status", hidden: true, dataset: { test: "tetsuko-visit-notice" } });
    // なかよし（肉球と段の数字。来訪をまたいで溜まる。この画面の中では変わらない）と、付き合ってくれる残りの回数。
    const bondBadge = el("span.tt-bond", { role: "img", "aria-label": `なかよし ${session.bondLevel} / ${JOY_MAX / BOND_STEP}`,
      dataset: { test: "tetsuko-bond", level: String(session.bondLevel) } }, [el("i.tt-paw", { "aria-hidden": "true", style: { "--f": "1" } }), el("b", { text: String(session.bondLevel) })]);
    const pips = Array.from({ length: session.maxTurns }, () => el("i"));
    const remaining = el("b");
    const turnBar = el("div.tt-turns", { role: "img", dataset: { test: "tetsuko-turns" } }, [
      el("span.tt-turn-count", [el("span", { text: "ふれあい" }), remaining]),
      el("span.tt-turn-dots", { "aria-hidden": "true" }, pips),
    ]);
    const status = el("div.tt-status", [joyBar, bondBadge, turnBar, mood, visitNotice]);
    // -- 左下の札は上から、発見・撮影のお知らせ、てつこの反応、人物のセリフ。
    const text = el("p.tt-text.tt-caption-paper", { dataset: { test: "tetsuko-caption" } });
    const line = el("p.tt-line.tt-caption-paper", { hidden: true }, [el("b.tt-line-name"), el("span.tt-line-text")]);
    const chips = el("div.tt-chips");
    const hint = el("p.tt-care-hint", { hidden: true, dataset: { test: "tetsuko-care-hint" } });
    const caption = el("div.tt-caption", { role: "status", "aria-live": "polite", dataset: { stale: "false" } }, [chips, text, line, hint]);

    // ふれあいの道具を手元に置き、撮影・手帳などは「ほか」から開く。
    const dockButtons = Object.fromEntries(DOCK.map(item => [item.kind,
      el("button.tt-act", { type: "button", dataset: { test: `tetsuko-${item.kind}`, kind: item.kind }, onclick: () => press(item) }, [
        el("span.tt-act-token", { html: icon(item.icon) }), el("span.tt-act-label", { text: item.label }),
      ])]));
    const more = el("button.tt-act.tt-more", { type: "button", dataset: { test: "tetsuko-more" },
      "aria-controls": "tt-extras", "aria-expanded": "false", onclick: () => {
        noteInput();
        const open = host.dataset.more !== "1";
        host.dataset.more = open ? "1" : "";
        more.setAttribute("aria-expanded", String(open));
      } }, [el("span.tt-act-token", { html: icon("bag") }), el("span.tt-act-label", "ほか")]);
    const dock = el("nav.tt-dock", { "aria-label": "てつことのふれあい" }, [...Object.values(dockButtons), more]);
    const tool_ = (id, label, ico, onclick, attrs = {}) => el("button.tt-tool", { type: "button", dataset: { test: `tetsuko-${id}` }, onclick, ...attrs },
      [el("span.tt-tool-ico", { html: icon(ico) }), el("span.tt-tool-label", { text: label })]);
    // 撮り逃しやすい未撮影のしぐさだけ、道具を開かずに撮れる。
    const quickShot = el("button.tt-quick-shot", { type: "button", hidden: true, onclick: () => openCamera(),
      dataset: { test: "tetsuko-quick-photo" }, html: icon("photo") });
    const decorButton = tool_("decor", "もようがえ", "decor", () => openDecor());
    const bookButton = tool_("book", "てつこ手帳", "book", () => openBook());
    const backButton = tool_("time-back", "帰る", "back", askLeave);
    const shot = tool_("photo", "撮影", "photo", () => openCamera(), { class: "tt-shot", disabled: true, "aria-keyshortcuts": "P" });
    // 撮らせてくれない時（ごきげんが足りない）に出す、要るハートの数のしるし。
    shot.append(el("i.tt-shot-need", { "aria-hidden": "true" }, [el("span", { html: HEART_SVG }), el("b", { text: String(PHOTO_HEARTS) })]));
    // 遊び方は画面に常に出さず、「？」を開いた時だけ見せる（#2717・ミニゲーム共通の方針）。
    const helpButton = el("button.tt-tool.tt-help-btn", { type: "button", dataset: { test: "tetsuko-help" }, "aria-label": HELP_TITLE, title: HELP_TITLE,
      onclick: () => openHelp() }, [el("span.tt-help-q", { "aria-hidden": "true", text: "？" })]);
    const pantryButton = tool_("pantry-open", "置きごはん", "treat", () => chooseFood());
    decorButton.append(el("i.tt-new", { text: "新", "aria-hidden": "true" }));
    const watchButton = tool_("watch-view", "眺める", "watch", () => {
      noteInput();
      clearFinger();
      host.dataset.watch = "1";
      yard.inert = true;
      resumeView.focus({ preventScroll: true });
    });
    function showControls() {
      if (!host.dataset.watch) return;
      host.dataset.watch = "";
      yard.inert = false;
      noteInput();
      watchButton.focus({ preventScroll: true });
      showRareArrival();
    }
    const resumeView = el("button.tt-resume-view", { type: "button", dataset: { test: "tetsuko-resume-view" },
      "aria-label": "操作を表示", onclick: showControls });
    const catalogButton = tool_("catalog", "猫図鑑", "catalog", () => openCatalog());
    const extras = el("div.tt-extras", { id: "tt-extras" }, [shot, decorButton, bookButton, catalogButton, watchButton]);
    const tools = el("div.tt-tools", [extras, pantryButton, helpButton, backButton]);
    const titleButton = (id, label, ico, onclick) => el("button.tt-title-btn", { type: "button",
      dataset: { test: `tetsuko-${id}` }, onclick }, [el("span", { html: icon(ico) }), el("b", label)]);
    const titleGuide = titleButton("title-guide", "ましろの説明", "help", () => startTitle(true));
    const guideFace = data.faceIconUrl("mashiro", value);
    if (guideFace) titleGuide.firstElementChild.replaceChildren(el("img.tt-guide-face", { src: guideFace, alt: "" }));
    const titleCatalog = titleButton("title-catalog", "猫図鑑", "catalog", () => openCatalog());
    const titleStart = titleButton("start", "てつこに会う", "paw", () => startTitle(false));
    const titleVisitor = previewTetsukoVisitors(value);
    if (titleVisitor) titleStart.append(el("small.tt-title-visitor", {
      dataset: { test: "tetsuko-title-visitor" },
      text: titleVisitor === "rare" ? "★ レア猫が来ています" : "ほかの猫も来ています",
    }));
    const mascot = titleCat({ el, portrait: faceSrc("normal"), smile: faceSrc("smile"), reduced, meow: () => catVoices.play("tetsuko", [0, 1, 3], .88) });
    const titleScreen = el("div.tt-title", { dataset: { test: "tetsuko-title" }, onclick(event) {
      if (event.target.closest("button, .tt-title-menu") || !host.dataset.title || panel) return;
      const rect = titleScreen.getBoundingClientRect();
      mascot.call((event.clientX - rect.left) / rect.width);
    } }, [
      el("p.tt-title-goal", "なでて、遊んで、なかよしに。"),
      mascot.node,
      el("div.tt-title-menu", [
        titleStart,
        titleGuide,
        titleCatalog,
      ]),
      titleButton("title-back", "もどる", "back", () => finish(true)),
    ]);
    const rareNotice = el("button.tt-rare-arrival", { type: "button", hidden: true, "aria-live": "polite",
      dataset: { test: "tetsuko-rare-arrival" }, onclick: () => openCatalog(rareNotice.dataset.guest) });
    let rareTimer = 0;
    const rareQueue = [];
    const drawer = el("div.tt-drawer", { hidden: true, dataset: { test: "tetsuko-decor-panel" } });
    const book = el("div.tt-book", { hidden: true, dataset: { test: "tetsuko-book-panel" }, role: "dialog", "aria-label": "てつこ手帳" });
    const help = el("div.tt-help", { hidden: true, dataset: { test: "tetsuko-help-panel" }, role: "dialog", "aria-label": HELP_TITLE });
    // 入った時に箱が開く演出中もタイトルの操作は受け付ける。
    const theme = tetsukoTheme({ el, title: TETSUKO_TIME.title, roman: TETSUKO_TIME.roman, reduced, SE });
    const playSheet = el("div.tt-play-sheet", { role: "dialog", "aria-modal": "true", hidden: true });
    const today = playCard({ el, session, icon, open: openPlaySheet, close: closePlaySheet, choose: chooseGame });

    const host = el("section.tetsuko-time", {
      dataset: { test: "tetsuko-time-screen", title: "1", stage: String(session.stage), mood: session.mood, tod, tool, reduced: String(reduced), ...artAttrs(),
        artBg: String(!!backdoor?.url), ...theme.attrs },
      "aria-label": TETSUKO_TIME.title,
    }, [yard, status, tools, today.ticket, quickShot, caption, dock, drawer, book, help, rareNotice, titleScreen, resumeView, ...theme.nodes, playSheet]);

    // トンネルに入っているときは道具を見せる。膝の一枚絵では猫に重ねてある当たり判定を使う。
    const petSpot = () => cat.dataset.pose === "tunnel" ? dockButtons.pet : cat;
    const tutorialSteps = [
      { target: petSpot, text: "頭やあごをなでてみてねぇ。長押しすると、好きな場所を教えてくれるかも" },
      { target: dockButtons.play, text: "じゃらしは指で動かせるよ。先っぽを追いかけてくるの" },
      { target: joyBar, text: "ハートは今日のごきげん。吹き出しをそのまま押しても応えられるよぉ" },
      { target: () => [turnBar, today.ticket], text: "「ふれあい」は残りの回数だよ。左上の札に肉球を3つ集めると、ハイタッチできるの" },
      { target: shot, text: `「ほか」を開いてね。ハートが${PHOTO_HEARTS}つあれば、手帳に載るしぐさを撮影できるよぉ` },
      { target: bookButton, text: "しぐさはてつこ手帳に、会った猫は猫図鑑に残るよ" },
      { target: joyBar, text: "帰る時のハートが多いほど、てつこちゃんと仲良くなれるよぉ" },
      { target: pantryButton, text: "ごはんを買って置いとくとね、今度は誰かに似た子が来るよぉ" },
      { target: petSpot, text: "ふふ、てつこちゃんって、こう見えてボスの器なんだよぉ" },
    ];

    // -- 表示の更新
    const slotOf = id => SLOTS.find(slot => session.props[slot] === id) || null;
    const noteInput = () => { lastInputAt = Date.now(); if (!ghost.hidden) ghost.hidden = true; clearTimeout(ghostTimer); };
    // 案内を読んでいるうちに消えないよう、プレイ画面に戻ってから順に知らせる。
    function showRareArrival() {
      if (done || leaving || wrapping || panel || yard.dataset.opening || tutorial?.showing ||
          host.dataset.watch || host.dataset.title || !rareNotice.hidden || !rareQueue.length) return;
      const profile = rareQueue.shift();
      rareNotice.dataset.guest = profile.id;
      rareNotice.setAttribute("aria-label", `レア猫の${profile.name}が来たよ。猫図鑑を開く`);
      rareNotice.replaceChildren(el("img", { src: guestImage(profile.id), alt: "" }),
        el("b", "レア猫"), el("span", profile.name + "が来たよ"), el("i", { text: "›", "aria-hidden": "true" }));
      rareNotice.hidden = false;
      rareTimer = setTimeout(() => { rareNotice.hidden = true; showRareArrival(); }, 5500);
    }
    // -- BGM: 懐く前は bgm_tetsuko_time、気を許した段階（stage 3）からは bgm_tetsuko_bond。
    //    レア猫が来ている間は bgm_tetsuko_rare を優先し、帰ったら通常側へ戻す。
    //    playBgm は同じキーでは何もしないので、来客の顔ぶれが変わるたびに呼び直してよい。
    const TETSUKO_BGMS = ["bgm_tetsuko_time", "bgm_tetsuko_bond", "bgm_tetsuko_rare"];
    function tetsukoBgmKey() {
      if (rareGuest(session.yard.guests)) return "bgm_tetsuko_rare";
      return session.stage >= 3 ? "bgm_tetsuko_bond" : "bgm_tetsuko_time";
    }
    function syncTetsukoBgm() { audio.playBgm(tetsukoBgmKey()); }
    function showVisitors(message, besideCaption = false) {
      const guests = session.yard.guests;
      for (const node of [...visitors.children]) {
        if (guests.some(cat => cat.id === node.dataset.guest) || node.dataset.leaving) continue;
        if (reduced) node.remove();
        else {
          node.dataset.leaving = "1";
          node.addEventListener("animationend", () => node.remove(), { once: true });
        }
      }
      for (const [seat, guest] of guests.entries()) {
        let node = visitors.querySelector(`[data-guest="${guest.id}"]:not([data-leaving])`);
        if (!node) {
          const profile = visitorById(guest.id);
          const rare = isRareVisitor(profile);
          if (rare) rareQueue.push(profile);
          node = el("button.tt-visitor", { type: "button", "aria-label": `${profile.name}の様子を見る`,
            dataset: { guest: guest.id, rare: String(rare), test: "tetsuko-guest-" + guest.id },
            onclick: () => playGuestTrick(guest.id) }, [
            el("img", { src: guestImage(guest.id), alt: "", draggable: "false" }),
            el("span.tt-guest-name", { text: profile.name, "aria-hidden": "true" }),
            guest.id === "tuxedo" ? el("i.tt-pass-ball", { "aria-hidden": "true" }) : null,
          ]);
          const actionArt = new Image(); actionArt.src = guestImage(guest.id + "_act");
          visitors.append(node);
        }
        if (guest.id === "double_apple" && session.yard.record.appleDay !== session.day)
          node.setAttribute("aria-label", "ダブアポにりんごをひとかけあげる");
        node.dataset.seat = String(seat);
        node.dataset.meal = String(guest.id === session.yard.mealGuest);
      }
      showRareArrival();
      pawprints.hidden = !session.yard.tracks;
      host.dataset.gathering = String(session.yard.gathering);
      const firstVisitor = session.yard.firstVisitor;
      session.yard.firstVisitor = false;
      const firstLookalike = session.yard.firstLookalike;
      session.yard.firstLookalike = null;
      if (firstVisitor && session.metMashiro) {
        if (message && !besideCaption) setCaption(message);
        showLine(name("mashiro"), "「ほら、ボスの風格に引かれて来たよぉ。てつこちゃんに気に入られると、もっと増えるの」");
        wakeCaption(PHOTO_HOLD_MS);
      } else if (firstLookalike?.mashiro && session.metMashiro && session.metMukai) {
        setCaption(`ましろ「${firstLookalike.mashiro}」`);
        showLine(name("mukai_master"), `「${firstLookalike.mukai}」`);
        wakeCaption(PHOTO_HOLD_MS);
      } else if (firstLookalike?.afterGathering && session.metMashiro) {
        setCaption(firstLookalike.greeting);
        showLine(name("mashiro"), "「首をかしげるとこまで、はじめくんにそっくりだねぇ」");
        wakeCaption(PHOTO_HOLD_MS);
      } else if (firstLookalike?.greeting) {
        setCaption(firstLookalike.greeting);
        showLine(name("hajime"), "（" + visitorComment(firstLookalike, session.yard) + "）");
        wakeCaption(PHOTO_HOLD_MS);
      } else if (message && besideCaption) {
        showLine("", message);
        wakeCaption(PHOTO_HOLD_MS);
      } else if (message) { setCaption(message); line.hidden = true; }
      renderButtons();
      syncTetsukoBgm();
    }
    function playGuestTrick(id, echo = false) {
      if (done || leaving || panel || wrapping) return;
      const node = visitors.querySelector(`[data-guest="${id}"]:not([data-leaving])`);
      if (!node) return;
      const apple = !echo && id === "double_apple" ? offerVisitorApple(session) : null;
      const message = apple?.text ?? visitorTrick(session, id);
      if (!message) return;
      if (!echo) {
        noteInput();
        setCaption(message);
        if (apple?.thought) {
          showLine(name("hajime"), `（${apple.thought}）`);
          wakeCaption(PHOTO_HOLD_MS);
        } else line.hidden = true;
        if (apple) node.setAttribute("aria-label", "ダブアポの様子を見る");
        if (id === "kitten") move("stretch");
      }
      const profile = visitorById(id);
      if (!echo) catVoices.play(id, profile.calls, profile.pitch);
      const guestArt = node.querySelector("img");
      guestArt.src = guestImage(id + "_act");
      clearTimeout(guestTimers.get(node));
      guestTimers.set(node, setTimeout(() => {
        guestArt.src = guestImage(id); node.removeAttribute("data-trick"); guestTimers.delete(node);
      }, 1500));
      node.dataset.ball = String(session.props.floor === "ball");
      node.removeAttribute("data-trick");
      void node.offsetWidth;
      node.dataset.trick = apple ? "apple" : "1";
      if (id === "black") node.dataset.crept = "false";
    }
    function renderProps() {
      host.dataset.temari = String(session.wallet.equipped.includes("temari"));
      const walking = !!cat.dataset.walk;
      const boxed = walking ? travel.boxed : cat.dataset.inside === "box";
      cat.toggleAttribute("data-boxed", boxed);
      for (const slot of SLOTS) {
        const id = session.props[slot];
        const node = slots[slot];
        node.dataset.prop = id || "";
        node.style.setProperty("--slot-zoom", slotZoom(slot, id));
        // 歩いて向かっている途中は、箱の手前壁やトンネルのしっぽを先に出さない（猫が二重に見える・手前壁の裏を歩くのを防ぐ）。
        node.classList.toggle("holding", id === "box" ? boxed : !!id && cat.dataset.inside === id && !walking);
        const skin = skinFor(id);
        const shown = node.firstElementChild?.dataset;
        if ((shown?.prop || "") === (id || "") && (shown?.skin || "") === skin) continue;
        node.replaceChildren(...(id ? [propNode(id, skin, slot)] : []));
      }
    }
    const skinFor = id => CAT_DECOR.find(item => item.prop === id && session.wallet.equipped.includes(item.id))?.id || "";
    function propNode(id, skin = skinFor(id), slot = "") {
      // 寝床や道具箱は上からの絵。ベンチだけは接地影と刺繍を含む横からの絵にする。
      const pad = slot === "bench" && id === "cushion" && BENCH_CUSHIONS[skin || "normal"];
      const trim = !pad && !skin && PROP_TRIM[id] && el("img.tt-prop-trim", { src: PROP_TRIM[id], alt: "", draggable: "false" });
      const rim = id === "box" || id === "bed";
      return el("span.tt-prop", { dataset: { prop: id, skin }, "aria-hidden": "true" }, [
        !!slot && !pad && el("span.tt-prop-shadow"),
        el("i.tt-prop-back", pad ? { style: { backgroundImage: `url("${pad}")` } } : {}, [!rim && trim]),
        el("i.tt-prop-front", [rim && trim]), id === "tunnel" && el("i.tt-prop-tail"),
      ]);
    }
    // じゃらしが出ている間は、先のあるほうを向く。
    const faceLeft = () => (tool === "toy" && toyTip && !held ? toyTip.x < catCenter().x - 20 : !!session.cat.flip);
    let restUntil = 0;
    const travel = catTravel(cat, body, () => {
      if (!done) { renderPose(); renderProps(); }
    });
    function renderCat({ snap = false } = {}) {
      const c = session.cat;
      const { at, x: toX, y: footY, s, support, seatLift } = catPlacement(layout, c, session.props, free);
      const changed = lastAt && at !== lastAt;
      // 入った日の最初のしぐさは普段どおり。実際に場所を移した後にだけ休む。
      if (changed && !yard.dataset.opening) restUntil = Date.now() + 10000;
      const from = changed && !snap && !reduced && !pouncing && host.isConnected &&
        lastAt !== "lap" && at !== "lap" && panel !== "decor" ? travel.foot() : null;
      if (snap || changed) travel.stop();
      if (at !== "free" && lastAt === "free") free = null;
      // 「眺める」は足元を収めながら一緒に寄る。背景と猫を同じ座標で動かす。
      const zoom = 1.65;
      const shift = (span, target, point) => Math.max(span * (1 - zoom), Math.min(0, span * target - point * zoom));
      yard.style.setProperty("--view-x", shift(layout.width, .5, toX) + "px");
      yard.style.setProperty("--view-y", shift(yard.clientHeight, .72, footY) + "px");
      yard.style.setProperty("--view-zoom", zoom);
      cat.style.setProperty("--cat-size", s);
      cat.style.setProperty("--x", toX + "px");
      const onBench = at.endsWith("bench");
      camPlay.dataset.side = onBench ? "bench" : toX > 420 ? "right" : toX < 230 ? "left" : "center";
      // 置きごはんはてつこの反対側の道端に。中央に戻ったときは元の位置に残す。
      if (toX !== layout.spots.front.x || !visitorFood.dataset.side)
        visitorFood.dataset.side = toX < layout.spots.front.x ? "right" : "left";
      camPlay.style.setProperty("--seat-lift", seatLift + "px");
      cat.style.setProperty("--y", `${footY}px`);
      const previousSupport = cat.dataset.inside;
      if (cat.dataset.face !== c.face) poseParts(c.face);
      Object.assign(cat.dataset, { at, spot: c.spot, pose: c.pose, face: c.face, flip: String(faceLeft()), inside: support || "" });
      if (from) {
        motion?.cancel();
        // 箱の縁は床と同じ高さの座標でも、歩いて通り抜けずに跳び越す。
        const jump = onBench !== lastAt.endsWith("bench") || Math.abs(footY - from.y) > 80 ||
          ["box", "bed"].includes(support) || ["box", "bed"].includes(previousSupport);
        travel.go(from, travel.foot(), { jump });
      }
      lastAt = at; lastX = toX;
      const onLap = c.pose === "lap";
      lap.classList.toggle("show", onLap);
      const lapScene = onLap ? (c.face === "sleep" ? "lap_nap" : "lap_sit") : null;
      if (lapScene && hasScene(lapScene)) {
        if (lapArt.getAttribute("src") !== sceneUrl(lapScene)) lapArt.src = sceneUrl(lapScene);
        lapArt.hidden = false;
        lap.dataset.scene = lapScene;
        cat.dataset.scene = "lap";
      } else if (!onLap) { cat.dataset.scene = ""; lap.dataset.scene = ""; }
      else { cat.dataset.scene = ""; lap.dataset.scene = ""; lapArt.hidden = true; }
      host.dataset.lap = cat.dataset.scene === "lap" ? "1" : "";
      renderPose();
      renderProps();
    }
    // 背丈が変わるときは、猫・置き場所・じゃらしを同じ庭の寸法から引き直す。
    let layout = yardLayout(640, 960);
    function fitYard() {
      const { clientWidth: width, clientHeight: height } = yard;
      if (!width || !height || done) return;
      layout = yardLayout(width, height);
      for (const id of SLOTS) {
        const point = layout.spots["slot-" + id];
        for (const node of [slots[id], slotHits[id]]) {
          node.style.left = point.x + "px";
          node.style.top = point.y + "px";
        }
      }
      plate.style.left = layout.plate.x + "px";
      plate.style.top = layout.plate.y + "px";
      lap.style.setProperty("--lap-h", layout.lapHeight + "px");
      toy.style.setProperty("--hand-x", layout.hand.x + "px");
      toy.style.setProperty("--hand-y", layout.hand.y + "px");
      if (free) free.y = layout.leap.y;
      if (toyTip) toyTip = clampTip(toyTip);
      if (toyGoal) toyGoal = clampTip(toyGoal);
      renderCat({ snap: true });
      placeToy();
    }
    const resize = new ResizeObserver(fitYard);
    const aimWhenShown = () => {
      if (done) return;
      if (!host.isConnected) { requestAnimationFrame(aimWhenShown); return; }
      resize.observe(yard);
      fitYard();
      tutorial = addActivityTutorial(host, {
        // 旧画面の説明を聞いた人にも、新しい道具の場所を一度だけ案内する。
        id: `${TETSUKO_TIME.id}_portrait`, speaker: "mashiro", name: "ましろ", face: data.faceIconUrl("mashiro", value) ?? undefined,
        // 「ほか」は撮影と手帳を案内する間だけ開き、閉じたら元の状態に戻す。
        steps: tutorialSteps.map(step => ({ ...step, onShow: () => {
          host.dataset.guideTools = step.target === shot || step.target === bookButton ? "1" : "";
        } })),
        mount: layers.screen, signal, auto: false,
        onClose: () => {
          delete host.dataset.guideTools;
          showRareArrival();
          noteInput();
          if (session.stage === 0 && !session.turns && !session.wish) {
            ghost.hidden = reduced;
            showLine("ましろ", "「はじめくんも、頭をそっとなでてみて？」");
          }
          if (!session.turns) wakeCaption();
          schedule();
        },
      });
      theme.start(host, mascot.start);
    };
    function startTitle(guide) {
      if (done || host.dataset.title !== "1" || !tutorial || !host.isConnected) return;
      theme.stop();
      mascot.stop();
      host.dataset.title = "";
      // 最初の鳴き声も、タイトルを閉じた後の座面の高さに合わせる。
      fitYard();
      beginVisit();
      // タイトルを閉じた後の庭で猫の位置を確定してから照らす。
      requestAnimationFrame(() => {
        if (done || leaving || !host.isConnected) return;
        fitYard();
        delete yard.dataset.opening;
        if (panel || !tutorial.open({ once: !guide })) { showRareArrival(); schedule(); }
      });
    }
    // しぐさの絵（届いた物だけ）。移動中はその手前の canvas に四足と顔を描く。
    // しぐさの絵は読み込みが確定してから差し替える（Issue #3643 の横展開。ラクダレース PR #3674 と同じ考え方）。
    // 先に data-art を立てると表情フレームが先に消え、絵が届くまで猫が消えたように見え、その後に絵がポップインする。
    // 読み込み中は今の見た目（表情／表示済みのしぐさ）を保ったまま先読みだけ進め、読めなかった絵は表情表示のままにする。
    const poseLoads = new Map(); // src -> "loading" | "ready" | "failed"
    let poseWanted = null; // 直近に求めた絵。歩行の切り替えで、古い読み込みの完了が後から効かないようにする
    function applyPose(art, src) {
      cat.dataset.art = art;
      pose.hidden = false;
      if (pose.getAttribute("src") !== src) pose.src = src;
    }
    function renderPose() {
      const art = travel.boxed ? null : session.cat.art;
      const src = hasPose(art) ? poseUrl(art) : null;
      poseWanted = src;
      if (!src) { cat.dataset.art = ""; pose.hidden = true; return; }
      const load = poseLoads.get(src);
      if (load === "ready" || typeof Image === "undefined") { applyPose(art, src); return; }
      if (load === "failed") { cat.dataset.art = ""; pose.hidden = true; return; }
      // 着地後の絵が届くまでは、その姿勢の表情を見せる。飛びつきの絵を地面に残さない。
      if (cat.dataset.art === "leap" && art !== "leap") { cat.dataset.art = ""; pose.hidden = true; }
      if (!load) loadPose(src);
    }
    function loadPose(src) {
      poseLoads.set(src, "loading");
      const image = new Image();
      image.onload = async () => {
        // 読み込み直後の1コマも空白にしない。表示中の絵は次の姿勢を描けるまで残す。
        if (image.decode) await image.decode().catch(() => {});
        poseLoads.set(src, "ready");
        if (!done && poseWanted === src) renderPose();
      };
      image.onerror = () => { poseLoads.set(src, "failed"); if (!done && poseWanted === src) renderPose(); };
      image.src = src;
    }
    if (!reduced && typeof Image !== "undefined") {
      for (const art of ["crouch", "leap", "stand"]) if (hasPose(art)) loadPose(poseUrl(art));
    }
    const canShoot = () => !done && !panel && (!!session.moment || session.yard.gathering) && (!leaving || session.moment === "see_off");
    const canShootGuest = () => !done && !panel && !leaving && !wrapping && !session.ended && session.blackCat;
    function renderButtons() {
      more.disabled = watchButton.disabled = !!panel || leaving || wrapping;
      today.ticket.hidden = !!panel || leaving || (wrapping && !today.ready);
      today.ticket.disabled = pouncing;
      more.classList.toggle("new", session.newProps.length > 0);
      if (blackCat) blackCat.hidden = !canShootGuest();
      const moodText = sessionMoodLabel(session);
      if (mood.title !== moodText) {
        mood.title = moodText;
        mood.setAttribute("aria-label", moodText);
      }
      const notice = tetsukoVisitNotice(session);
      visitNotice.hidden = !notice;
      if (visitNotice.textContent !== notice) visitNotice.textContent = notice;
      for (const item of DOCK) {
        const button = dockButtons[item.kind];
        const ok = canAct(session, item.kind);
        button.disabled = !ok || leaving || wrapping || pouncing || !!panel;
        button.classList.toggle("active", !!item.tool && item.tool === tool);
        button.title = !ok && item.locked ? item.locked : "";
      }
      // 残りの回数。残り2つからは、ゆっくり点滅する。
      const left = Math.max(0, session.maxTurns - session.turns);
      pips.forEach((node, index) => { node.dataset.used = String(index >= left); });
      turnBar.dataset.left = String(left);
      turnBar.dataset.low = String(left <= 2 && !session.ended);
      turnBar.setAttribute("aria-label", `あと ${left} 回`);
      remaining.textContent = host.dataset.ended === "turns" ? "おしまい" : `あと${left}回`;
      // 写真: しぐさが見えていて、ごきげんが良い時（ハート PHOTO_HEARTS 以上）に撮れる（まだ撮っていないしぐさは光る）。
      // しぐさは見えているのに撮らせてくれない時は、要るハートの数を札に出す（押すと、顔をそむける）。
      const gathering = session.yard.gathering;
      const visible = canShoot(), shootable = visible && (gathering || canPhoto(session));
      shot.disabled = !visible;
      shot.dataset.shy = String(visible && !shootable);
      shot.classList.toggle("ready", shootable && (gathering ? !session.yard.record.photo : !session.album.some(entry => entry.moment === session.moment)));
      quickShot.hidden = !shot.classList.contains("ready") || leaving || wrapping || pouncing || !!panel;
      if (!quickShot.hidden) quickShot.setAttribute("aria-label", gathering ? "猫集会を撮る" : `${momentById(session.moment).name}を撮る`);
      shot.title = gathering ? "裏口の猫集会を撮る（P）" : shootable ? `今のしぐさ（${momentById(session.moment)?.name}）を写真に残す（P）`
        : visible ? `ハートが${PHOTO_HEARTS}つあると、撮らせてくれる` : "しぐさが見えると撮影できる";
      decorButton.classList.toggle("new", session.newProps.length > 0);
      decorButton.disabled = leaving || wrapping;
      // 最後のしぐさを見てからでも、帰る前に次回のごはんを買える。
      pantryButton.disabled = leaving || !!panel || pouncing || (wrapping && !host.dataset.ended);
      const { foodDay, servings, meal } = session.yard.record;
      visitorFood.hidden = !foodDay;
      visitorFood.dataset.meal = pantryButton.dataset.meal = meal || "usual";
      pantryButton.dataset.stocked = String(!!foodDay);
      pantryButton.querySelector(".tt-tool-label").textContent = foodDay ? `あと${servings || 1}食` : "置きごはん";
      pantryButton.setAttribute("aria-label", foodDay ? `置きごはん　あと${servings || 1}食` : "置きごはんを選ぶ");
      for (const button of [bookButton, catalogButton, helpButton]) button.disabled = leaving;
      backButton.disabled = leaving || (wrapping && !host.dataset.ended);
      host.dataset.tool = tool;
      host.dataset.toy = held ? "held" : tool === "toy" ? "out" : "";
      for (const guest of visitors.children) guest.disabled = !!panel || leaving || wrapping || !!guest.dataset.leaving;
      renderSlots();
    }
    // ごきげんのハート（5つ。途中まで満ちた分も見える）
    function renderJoy({ bump = false } = {}) {
      const per = JOY_MAX / JOY_HEARTS;
      hearts.forEach((node, index) => {
        const fill = Math.max(0, Math.min(1, (session.joy - index * per) / per));
        node.style.setProperty("--f", fill.toFixed(2));
        node.dataset.full = String(fill >= 1);
        // ハートの枠（なかよしの段で3〜5つ）の外は、まだ開いていない（薄く見せる）。
        node.dataset.locked = String(index >= session.heartCap);
      });
      if (bump) { joyBar.classList.remove("bump"); void joyBar.offsetWidth; joyBar.classList.add("bump"); }
    }
    function joyAttrs() {
      joyBar.dataset.value = String(session.joy);
      joyBar.dataset.hearts = String(joyHearts(session));
      joyBar.dataset.cap = String(session.heartCap);
      joyBar.setAttribute("aria-label", `ごきげん ${joyHearts(session)} / ${session.heartCap}`);
    }
    // ごきげんが下がった: ハートの札が揺れて、減った分のハートが1つこぼれ落ちる（動きを減らす設定では、札の色だけ変える）。
    function loseJoy() {
      joyAttrs();
      clearTimeout(joyTimer);
      renderJoy();
      joyBar.classList.remove("drop"); void joyBar.offsetWidth; joyBar.classList.add("drop");
      if (reduced || !host.isConnected) return;
      const index = Math.min(JOY_HEARTS - 1, Math.floor(session.joy / (JOY_MAX / JOY_HEARTS)));
      const box = hearts[index].getBoundingClientRect(), frame = host.getBoundingClientRect();
      const scale = frame.width / host.offsetWidth || 1;
      const fallen = el("i.tt-fall-heart", { "aria-hidden": "true", html: HEART_SVG,
        style: { left: `${(box.left - frame.left + box.width / 2) / scale}px`, top: `${(box.top - frame.top + box.height / 2) / scale}px` } });
      host.append(fallen);
      setTimeout(() => fallen.remove(), 900);
    }
    function gainJoy() {
      joyAttrs();
      clearTimeout(joyTimer);
      if (reduced || !host.isConnected) { renderJoy(); return; }
      // 猫のところからハートが一つ飛んできて、着いたところで満ちる。
      const from = catCenter(), box = joyBar.getBoundingClientRect(), frame = host.getBoundingClientRect();
      const scale = frame.width / host.offsetWidth || 1;
      const to = { x: (box.left - frame.left + box.width / 2) / scale, y: (box.top - frame.top + box.height / 2) / scale };
      // 顔に重ならないよう、頭の上あたりから飛ばす。
      const flying = el("i.tt-fly-heart", { "aria-hidden": "true", html: HEART_SVG, style: { left: `${from.x + 60}px`, top: `${Math.max(60, from.y - 210)}px` } });
      host.append(flying);
      requestAnimationFrame(() => { flying.style.left = `${to.x}px`; flying.style.top = `${to.y}px`; flying.classList.add("go"); });
      setTimeout(() => flying.remove(), HEART_FLY_MS + 80);
      joyTimer = setTimeout(() => { renderJoy({ bump: true }); }, HEART_FLY_MS);
    }
    // おねだりの吹き出しと、応える道具のしるし
    // 吹き出しからも通常の道具と同じ入口を通る。おやつと小物は選んだ後にだけ確定する。
    function answerWish() {
      const want = session.wish;
      if (!want || panel || done || leaving || wrapping || pouncing || held || tutorial?.showing) return;
      if (want.kind === "decor") {
        openDecor();
        const prop = want.moment === "box_over_bed" ? (slotOf("box") === "floor" ? "bed" : "box") : want.prop;
        if (prop && (!slotOf(prop) || (prop === "box" && slotOf(prop) !== "floor"))) {
          selected = prop;
          renderDrawer(); renderSlots();
        }
      } else if (want.kind === "watch") {
        setTool("hand");
        doAct("watch");
      } else {
        const item = DOCK.find(item => item.kind === want.kind);
        if (item && !dockButtons[item.kind].disabled) press(item);
      }
    }
    function renderWish(reaction) {
      const want = session.wish;
      clearTimeout(wishTimer);
      wish.disabled = !want || leaving || wrapping;
      if (want) {
        // てつこの合図が出たら、なでる見本と二つの指示を同時に出さない。
        clearTimeout(ghostTimer);
        ghost.hidden = true;
        wish.hidden = false;
        wish.innerHTML = icon(WISH_ICON[want.kind] || "dots");
        // 猫が画面の左寄り（ベンチ）にいる時は、頭の右上に出す（左上の題の札とハートに重ねない）。
        Object.assign(wish.dataset, { kind: want.kind, state: "ask", side: lastX < yard.clientWidth / 2 ? "right" : "left" });
        wish.title = WISH_LABEL[want.kind] || "";
        wish.setAttribute("aria-label", `おねだりに応える　${wish.title}`);
      } else if (reaction?.granted && !wish.hidden) {
        wish.dataset.state = "granted";
        wishTimer = setTimeout(() => { if (!session.wish) wish.hidden = true; }, 650);
      } else wish.hidden = true;
      for (const [kind, button] of Object.entries(dockButtons)) button.classList.toggle("asked", !!want && want.kind === kind);
      decorButton.classList.toggle("asked", !!want && want.kind === "decor");
      host.dataset.wish = want?.kind || "";
      const guide = !want && session.focus ? discoveryGuide(session, session.focus) : null;
      host.dataset.seeking = guide && guide.id === session.focus ? guide.kind : "";
    }
    function fx(kind) {
      clearTimeout(fxTimer);
      host.dataset.fx = "";
      void host.offsetWidth; // 同じ演出を続けて出す時も最初から
      host.dataset.fx = kind || "";
      if (kind && !kind.startsWith("toy") && kind !== "treat") fxTimer = setTimeout(() => { if (host.dataset.fx === kind) host.dataset.fx = ""; }, 1800);
    }
    // 喉の音（気を許してなでた時・お気に入りの場所・膝の上）。波の線と小さな音。
    function purrNow() {
      clearTimeout(purrTimer);
      host.dataset.purr = "1";
      SE.purr?.();
      purrTimer = setTimeout(() => { host.dataset.purr = ""; }, 1700);
    }
    // 体の小さな動き（動きを減らす設定では出さない）
    function move(id, { mirror = false } = {}) {
      const spec = MOVES[id];
      if (!spec || reduced || cat.dataset.walk || !body.animate) return;
      motion?.cancel();
      const frames = mirror ? spec[0].map(frame => ({ ...frame, transform: frame.transform.replace(/translateX\((-?)([\d.]+)px\)/g, (_, sign, n) => `translateX(${sign ? "" : "-"}${n}px)`)
        .replace(/rotate\((-?)([\d.]+)deg\)/g, (_, sign, n) => `rotate(${sign ? "" : "-"}${n}deg)`) })) : spec[0];
      const moves = frames.map(({ transform, ...timing }) => ({ ...timing, "--tt-move": transform === "none" ? "rotate(0deg)" : transform }));
      motion = body.animate(moves, { duration: spec[1], easing: "ease-out" });
    }
    function moveFor(reaction) {
      if (reaction.peak) return "hop2";
      if (reaction.drop || reaction.ignored || reaction.shy) return "turn";
      if (reaction.warn) return "shake";
      if (reaction.kind === "pet") return reaction.pop === "ぷいっ" ? "turn" : reaction.pop === "ぱたん" ? "shake" : reaction.sweet ? "wiggle" : "squish";
      if (reaction.kind === "catch") return "squish";
      if (reaction.kind === "miss") return "skid";
      if (reaction.kind === "play") return reaction.pounce ? null : reaction.pop === "ぺしっ" ? "jolt" : reaction.pop === "じりっ" ? "shake" : "tilt";
      if (reaction.kind === "brush") return "melt";
      if (reaction.kind === "treat" || reaction.pop === "かりかり" || reaction.pop === "はむっ") return "munch";
      if (reaction.kind === "watch") return "nod";
      if (reaction.kind === "leave") return "hop";
      return { ask: "tilt", yawn: "stretch", stretch: "stretch", mew: "nod", poke: "jolt", tail: "sway", box_in: "hop", box_peek: "jolt", ball_paw: "jolt",
        scratch: "shake", mashiro: "jolt", groom: "nod", tunnel: "shake", come: "hop" }[reaction.id] || null;
    }
    // 小さな粒（ハート・きらきら・音符・Zzz・汗・肉球・毛）。庭の左上を基準に置く。
    function burst(kind, point, count = 3, spread = 90) {
      if (reduced || !point || !host.isConnected) return;
      for (let i = 0; i < count; i += 1) {
        const angle = Math.random() * Math.PI * 2, far = spread * (.45 + Math.random() * .55);
        const node = el("i.tt-bit", { text: BIT[kind] || "", dataset: { kind }, style: { left: `${Math.round(point.x)}px`, top: `${Math.round(point.y)}px`,
          "--dx": `${Math.round(Math.cos(angle) * far)}px`, "--dy": `${Math.round(Math.sin(angle) * far * .6 - spread * .7)}px`,
          "--rot": `${Math.round(Math.random() * 70 - 35)}deg`, animationDelay: `${i * 45}ms` } });
        pops.append(node);
        setTimeout(() => node.remove(), 1500 + i * 45);
      }
    }
    // 擬音（猫の頭の上に、大きく短く）。読み上げは反応の一行が受け持つ。
    function popWord(word, point) {
      if (!word || word === "……" || !point || !host.isConnected) return;
      for (const old of pops.querySelectorAll(".tt-pop")) old.remove();
      // おねだりの吹き出し（頭の左上）が出ている間は、右へ寄せて重ねない。
      const shift = wish.hidden ? 0 : wish.dataset.side === "right" ? -70 : 70;
      const node = el("b.tt-pop", { text: word, style: { left: `${Math.round(point.x + shift + (reduced ? 0 : Math.random() * 70 - 35))}px`, top: `${Math.round(point.y)}px`,
        "--rot": `${Math.round(Math.random() * 14 - 7)}deg` } });
      pops.append(node);
      const edge = node.offsetWidth * .6 + 8;
      node.style.left = Math.max(edge, Math.min(yard.clientWidth - edge, node.offsetLeft)) + "px";
      setTimeout(() => node.remove(), 1300);
    }
    // 怒りのしるし（嫌がった時。頭の斜め上に、ぴくっと出る）
    function angerMark(point, strong) {
      if (!point || !host.isConnected) return;
      const node = el("i.tt-anger", { "aria-hidden": "true", html: ANGER_SVG, dataset: { strong: String(!!strong) },
        style: { left: `${Math.round(point.x + 74)}px`, top: `${Math.round(point.y + 34)}px` } });
      pops.append(node);
      const edge = node.offsetWidth * .6 + 8;
      node.style.left = Math.max(edge, Math.min(yard.clientWidth - edge, node.offsetLeft)) + "px";
      setTimeout(() => node.remove(), 1300);
    }
    function bitsFor(reaction, head, chest) {
      if (reaction.peak) { burst("heart", chest, 9, 170); burst("spark", chest, 9, 210); return; }
      if (reaction.warn || reaction.drop) angerMark(head, !!reaction.drop);
      if (reaction.shy) burst("sweat", head, 2, 60);
      if (reaction.thaw) burst("note", head, 3, 80);
      if (reaction.found) burst("spark", chest, 6, 150);
      if (reaction.granted) burst("note", head, 3, 80);
      if (reaction.kind === "pet" && reaction.sweet) burst("spark", head, 4, 80);
      if (reaction.kind === "catch") burst("heart", chest, 4, 110);
      if (reaction.kind === "miss") burst("sweat", head, 2, 60);
      // ぷいっ・ぱたん（触られたくない）は、小さな鼻息（粒の絵が届いた時だけ。文字の代わりが無いので CSS では描かない）
      if ((reaction.pop === "ぷいっ" || reaction.pop === "ぱたん") && hasUi("tk_fx")) burst("puff", { x: head.x + 50, y: head.y + 60 }, 1, 30);
      if (reaction.fx === "zzz") burst("zzz", head, 2, 40);
      if (reaction.fx === "mew") burst("note", head, 1, 50);
      if (reaction.fx === "poke") burst("paw", { x: chest.x + 40, y: chest.y + 10 }, 1, 0);
      if (reaction.fx === "scratch" || reaction.kind === "brush") burst("fur", chest, 3, 70);
    }
    function sound(reaction) {
      if (reaction.peak) { SE.twinkle?.(); return; }
      if (reaction.warn || reaction.drop || reaction.ignored || reaction.shy) { SE.cancel?.(); return; }
      if (reaction.found) SE.perfect?.();
      if (reaction.kind === "pet") { (reaction.pop === "ぷいっ" || reaction.pop === "ぱたん" ? SE.cancel : SE.pon)?.(); return; }
      if (reaction.kind === "catch") { SE.select?.(); return; }
      if (reaction.kind === "miss") { SE.boing?.(); return; }
      if (reaction.kind === "play") { if (!reaction.pounce) SE.click?.(); return; }
      if (reaction.kind === "brush") { SE.pour?.(); return; }
      if (reaction.id === "mew" || reaction.id === "ask" || reaction.id === "lonely" || reaction.kind === "leave") { catVoices.play("tetsuko", [0, 1, 3], .88); return; }
      if (reaction.id === "poke" || reaction.invited) { SE.pon?.(); return; }
      if (reaction.granted) SE.good?.();
    }
    // 本編と同じ句読点・文節でまとめる。狭い画面でも「てつこちゃん」を一続きで読めるようにする。
    const phrases = value => phraseChunks(value).flatMap(part => [el("span.tt-phrase", { text: part.trim() }), / $/.test(part) ? " " : ""]).filter(Boolean);
    function showLine(speaker, value) {
      line.firstElementChild.textContent = speaker;
      line.lastElementChild.replaceChildren(...phrases(value));
      hint.hidden = true;
      line.hidden = false;
    }
    // 反応の一行: 自分の操作への反応・新しいしぐさ・人物の一言・おねだりは見せる。てつこが勝手にしている、いつものしぐさは
    // 擬音と動きだけで見せ、文は出さない（quiet。帯が消えている間だけ、読み上げ用に文を入れ替える）。
    function setCaption(value, { quiet = false, thought = "", tip = "" } = {}) {
      if (quiet) { if (caption.dataset.stale === "true") text.textContent = value; return; }
      hint.hidden = !tip;
      if (tip) hint.replaceChildren(...phrases(tip));
      text.replaceChildren(el("span", phrases(value)));
      if (thought) text.append(el("span.tt-thought", phrases(`（${thought}）`)));
      wakeCaption();
    }
    // 反応の一行は少しで消える（見つけた・撮った札が出ている間は残す）。読み上げと検査のために文は残る。
    // ms: とっておきの札のように長く出す物は、その間は帯を消さない（ふだんは CAPTION_MS。後から来た反応で短くはしない）。
    let captionUntil = 0;
    function wakeCaption(ms = CAPTION_MS) {
      caption.dataset.stale = "false";
      captionUntil = Math.max(captionUntil, Date.now() + ms);
      clearTimeout(capTimer);
      capTimer = setTimeout(() => { caption.dataset.stale = "true"; }, captionUntil - Date.now());
    }
    // 読ませたい反応の上に、同じ拍で来客の知らせを重ねない。
    // 戸の向こうのましろは画面に映らないので、誰に耳を向けたかを一行残す。
    function routineReaction(reaction) {
      return reaction.kind === "auto" && !reaction.found && !reaction.line && !reaction.invited && !reaction.watched
        && !reaction.thaw && reaction.id !== "mashiro" && reaction.id !== "lonely" && reaction.id !== "cage_press" && !(reaction.id === "ask" && !asked);
    }
    const seenMoments = new Set();
    function show(reaction) {
      if (!reaction || reaction.quiet) return;
      if (reaction.kind === "watch" || reaction.invited) recordPlay(reaction);
      clearFinger();
      if (reaction.moment) seenMoments.add(reaction.moment);
      renderCat();
      // 来客の抽選間隔はそのまま。二度目以降のおねだりも字幕では案内する。
      // 丸まっていた時の文がスコ座りに重ならないよう、座り直したところで更新する。
      const routine = routineReaction(reaction) && !reaction.wish && !reaction.granted && reaction.id !== "lean";
      if (reaction.id === "ask") asked = true;
      const thought = routine ? "" : tetsukoThought(session, reaction);
      setCaption(visitCaption(session, reaction), { quiet: routine, thought, tip: routine ? "" : careHint(session, reaction) });
      if (reaction.line) showLine(name(reaction.line.speaker), `「${reaction.line.text}」`);
      else if (!routine) line.hidden = true;
      if (reaction.found) { toast("found", reaction.found); photoUntil = Date.now() + PHOTO_HOLD_MS; }
      fx(reaction.fx);
      travel.respond(reaction);
      const head = headPoint(), chest = catCenter();
      popWord(reaction.pop, head);
      bitsFor(reaction, head, chest);
      const id = moveFor(reaction);
      if (id) move(id, { mirror: cat.dataset.flip === "true" });
      sound(reaction);
      if (reaction.kind === "pet" || reaction.art === "stretch") playGuestTrick("kitten", true);
      if (reaction.pop === "ごろごろ" || reaction.pop === "すりすり" || reaction.pose === "lap" || (reaction.kind === "pet" && session.stage >= 2 && reaction.fx === "heart")) purrNow();
      host.dataset.sulk = String(sulky(session));
      if (reaction.joy?.gain < 0) loseJoy();
      else if (reaction.joy?.gain || reaction.peak) gainJoy();
      renderWish(reaction);
      renderButtons();
      placeToy();
      clearTimeout(artTimer);
      const shown = session.cat;
      if (FLEETING_ART[shown.art] && hasPose(shown.art)) artTimer = setTimeout(() => {
        if (done || session.cat !== shown) return;
        session.cat = { ...shown, art: null };
        renderPose();
      }, FLEETING_ART[shown.art]);
    }
    // 途中の様子（おやつの「匂いを確かめる→食べる」）を順に見せてから、反応の本体を出す。
    // 途中で別の操作をすれば、そちらの反応に切り替わる（待たせない）。
    function play(reaction) {
      clearTimeout(stepTimer);
      const steps = reaction?.steps || [];
      if (!steps.length) { show(reaction); return; }
      const final = { ...session.cat };
      let index = 0;
      const next = () => {
        if (done) return;
        if (panel || tutorial?.showing || isInterrupted()) { stepTimer = setTimeout(next, 250); return; }
        if (index < steps.length) {
          const step = steps[index++];
          session.cat = { spot: step.spot, pose: step.pose, face: step.face, inside: null, flip: false, art: step.art || null };
          show({ ...step, found: null, line: null });
          quietUntil = Date.now() + AFTER_ACTION_MS + STEP_MS;
          stepTimer = setTimeout(next, reduced ? STEP_REDUCED_MS : STEP_MS);
        } else {
          session.cat = final;
          show(reaction);
          queueEnd();
        }
      };
      next();
    }

    // -- 見つけた・撮った時の小さな札（反応の上）。数秒で消え、手帳に残る。
    // 撮った写真（photo: アルバムの1件）は、裏口の絵を背にして見せる（生成りの紙の上の切り抜きにしない）。昼夜は撮った時のもの。
    const photoScene = shot => (ART_READY.background ? data.sceneBg?.("bg_mukai_backdoor", shot?.night ? "night" : "day")?.url : null) || null;
    function thumb(momentId, { photo = null, compact = false } = {}) {
      // 幅29pxの通知は、引いて撮った写真でも表情が判るようにしぐさの絵を使う。手帳には撮った構図を残す。
      const print = !compact && photo && prints.get(momentId);
      if (print) return el("span.tt-thumb.tt-print", { dataset: { photo: "1" } }, [el("img", { src: print.thumb, alt: "" })]);
      const moment = momentById(momentId);
      const guest = momentId === BLACK_CAT_PHOTO.id;
      // 膝で寝る: 膝ごと描いた一枚絵から、てつこのあたりを見せる（顔の絵を切り抜かない）。
      const whole = moment?.scene && hasScene(moment.scene) ? sceneUrl(moment.scene) : null;
      const art = !whole && moment?.art && hasPose(moment.art) ? poseUrl(moment.art) : null;
      const scene = photo ? photoScene(photo) : null;
      return el("span.tt-thumb", { dataset: { face: moment?.face || "normal", art: art ? "1" : "", pose: art ? moment.art : "", whole: whole ? "1" : "", photo: scene ? "1" : "", guest: guest ? "1" : "" },
        style: scene ? { backgroundImage: `url("${scene}")` } : null },
        [el("img", { src: guest ? blackCatUrl() : whole || art || faceSrc(moment?.face || "normal"), alt: "" })]);
    }
    const albumEntry = momentId => session.album.find(entry => entry.moment === momentId) || null;
    function toast(kind, momentId) {
      const card = el("div.tt-toast", { dataset: { kind } }, [
        thumb(momentId, { photo: kind === "photo" ? albumEntry(momentId) : null, compact: true }),
        el("p", { dataset: { test: "tetsuko-note" } }, [
          el("small", { text: kind === "photo" ? "写真に残した" : "てつこ手帳に記録" }),
          el("b", { text: momentById(momentId)?.name || "" }),
        ]),
        kind === "found" ? el("i.tt-stamp", { "aria-hidden": "true" }) : null,
      ]);
      for (const old of chips.querySelectorAll(".tt-toast:not(.tt-toast-joy)")) old.remove();
      chips.append(card);
      wakeCaption();
      setTimeout(() => card.remove(), TOAST_MS);
      if (kind === "found") { bookButton.classList.remove("got"); void bookButton.offsetWidth; bookButton.classList.add("got"); }
    }
    // 肉球の列（なかよし。1つ＝BOND_STEP。途中まで溜まった分も見える）
    const pawRow = (affection, attrs = {}) => el("div.tt-paws", attrs, Array.from({ length: JOY_MAX / BOND_STEP }, (_, index) => {
      const fill = Math.max(0, Math.min(1, (affection - index * BOND_STEP) / BOND_STEP));
      return el("i.tt-paw", { style: { "--f": fill.toFixed(2) }, dataset: { full: String(fill >= 1) } });
    }));
    const fillPaws = (row, affection) => [...row.children].forEach((node, index) => {
      const fill = Math.max(0, Math.min(1, (affection - index * BOND_STEP) / BOND_STEP));
      const was = node.dataset.full === "true";
      node.style.setProperty("--f", fill.toFixed(2));
      node.dataset.full = String(fill >= 1);
      if (!was && fill >= 1) node.classList.add("pop");
    });
    const giftNode = (id, tag = "span.tt-gift") => {
      const gift = BOND_GIFTS.find(item => item.id === id);
      const src = giftUrl(id);
      return el(tag, { dataset: { gift: id }, title: gift?.name || "" }, [src ? el("img", { src, alt: "", draggable: "false", decoding: "async" }) : el("i", { text: "？" })]);
    };
    // 帰りの札: 今日のハートの数だけ、なかよし（肉球）が伸びる。節目に届いたら、てつこがおみやげを置いていく。
    // 帰りの札。待ち時間が過ぎ、おみやげも見えてから「帰る」を示す。
    let resultTimers = [];
    function resultCard() {
      showControls();
      clearFinger();
      if (host.querySelector(".tt-result")) return 0;
      const outcome = visitOutcome(session);
      if (!session.meaningful) return 0;
      const paws = pawRow(outcome.before, { dataset: { test: "tetsuko-result-paws" } });
      const gain = el("b.tt-result-gain", { text: outcome.gain > 0 ? `+${outcome.gain}` : "" });
      const gifts = el("div.tt-result-gifts");
      const note = visitNote(session, seenMoments);
      const hasReward = outcome.gifts.length > 0 || outcome.embers.length > 0;
      const heartLabel = outcome.capUp ? `次から上限${outcome.nextCap}つ` : "今日のごきげん";
      const bondLabel = outcome.levelUp && BOND_TURN_LEVELS.includes(outcome.level) ? "次からふれあい＋1回"
        : outcome.levelUp && outcome.level === TETSUKO_VOICE_LEVEL ? "次から心の声が聞ける"
        : outcome.after === JOY_MAX ? "なかよし満タン" : `なかよし　次の肉球まで${BOND_STEP - outcome.after % BOND_STEP}`;
      const card = el("button.tt-result", { type: "button", "aria-label": `${note} ${heartLabel}。ハート ${outcome.hearts}。${bondLabel}。なかよし ${outcome.gain > 0 ? `+${outcome.gain}` : "そのまま"}。帰る`, "aria-disabled": "true",
        dataset: { test: "tetsuko-result", hearts: String(outcome.hearts), gain: String(outcome.gain), level: String(outcome.level), up: String(outcome.levelUp),
          full: String(outcome.full), capUp: String(outcome.capUp), gifts: outcome.gifts.join(" "), embers: outcome.embers.join(" ") },
        onclick: () => { if ((leaving || host.dataset.ended) && card.getAttribute("aria-disabled") !== "true") finish(); } }, [
        el("span.tt-visit-note", [
          el("b", { text: name("hajime") }), el("span", { text: note }),
          el("i.tt-result-next", { text: "帰る", "aria-hidden": "true" }),
        ]),
        el("div.tt-result-hearts", [el("small", { text: heartLabel }), ...Array.from({ length: JOY_HEARTS }, (_, index) =>
          el("i.tt-heart", { html: HEART_SVG + HEART_SVG, style: { "--f": index < outcome.hearts ? "1" : "0" },
            dataset: { full: String(index < outcome.hearts), locked: String(index >= outcome.cap), opens: String(index >= outcome.cap && index < outcome.nextCap) } }))]),
        el("i.tt-result-arrow", { "aria-hidden": "true" }),
        el("div.tt-result-bond", [el("small", { text: bondLabel }), paws, gain]),
        gifts,
      ]);
      host.append(card);
      host.dataset.result = "1";
      resultTimers.push(setTimeout(() => {
        fillPaws(paws, outcome.after);
        card.dataset.filled = "1";
        // 段が上がってハートの枠が増える時は、次から使える枠が開く。
        for (const node of card.querySelectorAll('.tt-heart[data-opens="true"]')) node.dataset.locked = "false";
        if (outcome.levelUp) { SE.perfect?.(); } else if (outcome.gain > 0) SE.good?.();
      }, reduced ? 0 : RESULT_FILL_MS));
      // 節目のごほうびは帰る時に確定するため、ここでは種類だけを示す。
      const rewardLabel = at => levelGrowth() ? (value.growth?.level >= MAX_LEVEL ? "レベル上限" : "経験値") : (at >= JOY_MAX ? "火種" : "蒼火");
      if (hasReward) resultTimers.push(setTimeout(() => {
        gifts.replaceChildren(...outcome.gifts.map(id => el("span.tt-result-gift", { dataset: { test: `tetsuko-result-gift-${id}` } },
          [giftNode(id), el("b", { text: BOND_GIFTS.find(item => item.id === id)?.name || "" })])),
        ...outcome.embers.map(at => el("span.tt-result-gift.tt-result-ember", { dataset: { test: `tetsuko-result-ember-${at}`, white: String(at >= JOY_MAX) } },
          [el("i.tt-bond-mark", { "aria-hidden": "true", dataset: { mark: "ember", got: "true", white: String(at >= JOY_MAX) }, html: BOND_REWARD_SVG }), el("b", { text: rewardLabel(at) })])));
        card.dataset.gift = "1";
        SE.twinkle?.();
        if (outcome.gifts.length)
          setCaption(outcome.gifts.length > 1 ? "てつこが、どこからか宝物を運んできた。" : `てつこが、${BOND_GIFTS.find(item => item.id === outcome.gifts[0])?.name}を足もとに置いていった。`);
      }, reduced ? 0 : RESULT_GIFT_MS));
      const readyAt = hasReward && !reduced ? RESULT_GIFT_MS : RESULT_FILL_MS + 500;
      resultTimers.push(setTimeout(() => card.removeAttribute("aria-disabled"), readyAt));
      return hasReward ? RESULT_GIFT_HOLD_MS : 0;
    }
    // 撮った写真が、猫のところから手帳へ飛んでいく（動きを減らす設定では飛ばさない）。
    function flyToBook(momentId, subject = null) {
      if (reduced) return;
      let c = catCenter();
      if (subject) {
        const box = subject.getBoundingClientRect(), frame = host.getBoundingClientRect();
        const scale = frame.width / host.offsetWidth || 1;
        c = { x: (box.left - frame.left + box.width / 2) / scale, y: (box.top - frame.top + box.height / 2) / scale };
      }
      const card = el("span.tt-fly", { "aria-hidden": "true", style: { left: `${c.x}px`, top: `${c.y}px` } }, [thumb(momentId, { photo: albumEntry(momentId) })]);
      host.append(card);
      requestAnimationFrame(() => card.classList.add("go"));
      setTimeout(() => card.remove(), 900);
    }

    // -- 操作
    function recordPlay(reaction) {
      if (!today.mark(reaction)) return;
      if (today.ready) SE.pon?.();
    }
    let pausedNodes = [], fivePlayed = false;
    function openPlaySheet() {
      if (done || leaving || panel || pouncing || tutorial?.showing || (wrapping && !today.ready)) return;
      noteInput();
      clearTimeout(stillTimer);
      clearFinger();
      stroke = null;
      panel = host.dataset.panel = "play";
      renderButtons();
      pausedNodes = [...host.children].filter(n => n !== playSheet && !n.inert);
      for (const node of pausedNodes) node.inert = true;
      playSheet.setAttribute("aria-label", today.ready ? "てつことハイタッチ" : "今日の遊び");
      playSheet.replaceChildren(today.ready ? highFive({
        el, session, reduced, SE, close: closePlaySheet, onComplete: () => { fivePlayed = true; },
      }) : today.page());
      playSheet.hidden = false;
      const first = playSheet.querySelector('.tt-game-line[data-asked="true"]')
        || playSheet.querySelector('[data-test="tetsuko-five-paw"], .tt-game-line:enabled');
      first?.focus({ preventScroll: true });
      SE.click?.();
    }
    function closePlaySheet() {
      closePanel();
      today.ticket.focus({ preventScroll: true });
    }
    function chooseGame(game) {
      closePlaySheet();
      if (game.action === "decor") { openDecor(); return; }
      if (game.action === "watch") {
        setTool("hand");
        doAct("watch");
        return;
      }
      const item = DOCK.find(entry => entry.kind === game.action);
      if (game.action === "treat") { press(item); return; }
      setTool(item.tool);
      dockButtons[game.action].focus({ preventScroll: true });
      line.hidden = true;
      const tip = game.action === "pet" ? "てつこを長押しすると、好きな場所がわかるよ。" : "下の道具を押しても遊べるよ。";
      setCaption(game.tip, { tip });
      quietUntil = Date.now() + CAPTION_MS;
    }
    function doAct(kind, { landing = false, ...opts } = {}) {
      if (done || leaving || wrapping || (panel && !landing)) return null;
      const reaction = act(session, kind, opts);
      if (!reaction) return null;
      if (kind !== "watch") recordPlay(reaction);
      // 飛びついた先からおやつへ。現在の足元を測るまで表示位置は残す。
      if (kind === "treat") free = null;
      noteInput();
      quietUntil = Date.now() + AFTER_ACTION_MS;
      play(reaction);
      // 捕まえたら、じゃらしはしばらく猫の胸元にある。
      if (reaction.kind === "catch") holdToy();
      queueEnd({ waitForSteps: !!reaction.steps?.length });
      schedule();
      return reaction;
    }
    function press(item) {
      if (done || leaving || wrapping || pouncing || panel) return;
      noteInput();
      if (item.kind === "play") {
        if (tool !== "toy") setTool("toy");
        if (held) return;
        // ボタンでも1回振ったことになる（先が猫の近くで小さく揺れる）。
        const home = toyHome();
        toyGoal = { x: home.x + (session.swings % 2 ? -46 : 46), y: home.y - 18 };
        if (reduced) { toyTip = toyGoal; placeToy(); } else if (!toyFrame) toyFrame = requestAnimationFrame(springToy);
        swing();
        return;
      }
      if (item.tool) setTool(item.tool);
      else if (tool === "toy") setTool("hand");
      // ボタンのなでるは、頭→あご→背中の順に手を移す（ボタンだけでも、お気に入りの場所が見つかる）。
      if (item.kind === "pet") { doAct("pet", { zone: fingerMark.dataset.spot || ["head", "chin", "back"][pressZone++ % 3] }); return; }
      if (item.kind === "treat") { chooseFood(true); return; }
      doAct(item.kind);
    }
    function setTool(next) {
      if (tool === next) return;
      clearFinger();
      tool = next;
      clearTimeout(stillTimer); clearTimeout(heldTimer);
      cancelAnimationFrame(toyFrame); toyFrame = 0;
      held = false; toyTravel = 0; toyVel = { x: 0, y: 0 }; toyHeading = { x: 0, y: 0 };
      toyTip = toyGoal = tool === "toy" ? toyHome() : null;
      cat.dataset.flip = String(faceLeft());
      renderButtons();
      placeToy();
    }

    // -- 猫じゃらし: 先は指・マウスの位置を、少し遅れて弾みながら追う。動かすと振ったことになり、3回目で前足、その次で飛びつく。
    //    飛びついた先にじゃらしがあれば捕まえ、引いていれば空振り（どちらも遊びのうち）。止めて近くに置いておいても捕まえる。
    const yardPoint = event => localPoint(camPlay, event.clientX, event.clientY);
    // 移動途中の実際の位置を使う。行き先へじゃらしだけが先に飛ばない。
    const catCenter = () => {
      const rect = cat.getBoundingClientRect();
      return yardPoint({ clientX: rect.left + rect.width / 2, clientY: rect.top + rect.height * .62 });
    };
    const headPoint = () => {
      const rect = cat.getBoundingClientRect();
      const curled = session.cat.face === "sleep" || session.cat.pose === "tunnel";
      // 後ろ足で立った時は、座った姿の枠より上に耳が出る。
      const top = session.cat.art === "stand" ? -.38 : curled ? .4 : .04;
      return yardPoint({ clientX: rect.left + rect.width / 2, clientY: rect.top + rect.height * top });
    };
    const toyHome = () => { const c = catCenter(); return { x: Math.min(yard.clientWidth - 48, c.x + 132), y: c.y - 30 }; };
    const clampTip = point => ({ x: Math.max(36, Math.min(yard.clientWidth - 36, point.x)), y: Math.max(90, Math.min(yard.clientHeight - 30, point.y)) });
    const TOY_STICK_LEN = 420;
    function placeToy() {
      if (tool !== "toy") { toy.hidden = true; frame.style.removeProperty("--gaze"); return; }
      toy.hidden = false;
      let tip;
      if (held) {
        const center = catCenter();
        tip = { x: center.x - 10, y: center.y + 40 };
      } else {
        tip = toyTip ||= toyHome();
      }
      if (frame.classList.contains("tt-parts") && !cat.dataset.art && !pouncing) {
        // じゃらしの上下に合わせて首だけ傾ける。耳や前足に当たっても座面はずれない。
        const angle = Math.min(3, Math.max(-6, (tip.y - catCenter().y + 85) / 40));
        frame.style.setProperty("--gaze", angle.toFixed(1) + "deg");
      }
      const dx = tip.x - layout.hand.x, dy = tip.y - layout.hand.y;
      toy.style.setProperty("--tx", `${tip.x}px`);
      toy.style.setProperty("--ty", `${tip.y}px`);
      toyStick.style.transform = `rotate(${Math.atan2(dy, dx)}rad) scaleX(${Math.hypot(dx, dy) / TOY_STICK_LEN})`;
    }
    function springToy() {
      toyFrame = 0;
      if (done || tool !== "toy" || held || !toyGoal || !toyTip) return;
      toyVel = { x: toyVel.x * .68 + (toyGoal.x - toyTip.x) * .2, y: toyVel.y * .68 + (toyGoal.y - toyTip.y) * .2 };
      toyTip = { x: toyTip.x + toyVel.x, y: toyTip.y + toyVel.y };
      placeToy();
      const left = String(faceLeft());
      if (!pouncing && cat.dataset.flip !== left) cat.dataset.flip = left;
      if (Math.abs(toyVel.x) + Math.abs(toyVel.y) > .25 || Math.hypot(toyGoal.x - toyTip.x, toyGoal.y - toyTip.y) > .5) toyFrame = requestAnimationFrame(springToy);
    }
    function moveToy(point) {
      if (done || held || panel || leaving || wrapping) return;
      const next = clampTip(point), now = performance.now();
      if (toyGoal) {
        toyTravel += Math.hypot(next.x - toyGoal.x, next.y - toyGoal.y);
        // 手の向きと速さ（舞台の px／ミリ秒）。飛びつく時に、行き先を少しだけ先読みする。
        const dt = Math.max(8, Math.min(120, now - toyMovedAt));
        toyHeading = { x: toyHeading.x * .5 + (next.x - toyGoal.x) / dt * .5, y: toyHeading.y * .5 + (next.y - toyGoal.y) / dt * .5 };
      }
      toyMovedAt = now;
      toyGoal = next;
      if (reduced || !toyTip) { toyTip = next; placeToy(); }
      else if (!toyFrame) toyFrame = requestAnimationFrame(springToy);
      if (!pouncing && toyTravel >= TOY_SWING_PX && Date.now() - lastSwingAt >= TOY_SWING_GAP_MS) {
        toyTravel = 0; lastSwingAt = Date.now();
        swing();
      }
      clearTimeout(stillTimer);
      stillTimer = setTimeout(() => {
        if (done || panel || leaving || isInterrupted() || tool !== "toy" || held || pouncing || !toyOut(session) || !toyTip) return;
        const c = catCenter();
        if (Math.hypot(toyTip.x - c.x, toyTip.y - c.y) <= TOY_CATCH_PX) pounce({ sure: true });
      }, TOY_STILL_MS);
    }
    // ひと振り。5回目は、必ず捕まえる飛びつき。
    function swing() {
      if (session.swings + 1 >= PLAY_AUTO_CATCH && toyOut(session)) { pounce({ sure: true }); return; }
      const reaction = doAct("play");
      if (reaction?.pounce) pounce();
    }
    // 飛びつく: じゃらしの先へ弧を描いて跳び、着いた時に先が近くにあれば捕まえる。様子見の段階・動きを減らす設定では跳ばない。
    function pounce({ sure = false } = {}) {
      const land = () => {
        if (done || leaving || tool !== "toy") return;
        const c = catCenter(), tip = toyTip || toyGoal;
        const near = !!tip && (reduced || session.stage === 0 ? Math.hypot(tip.x - c.x, tip.y - c.y) <= TOY_CATCH_PX : Math.abs(tip.x - c.x) <= POUNCE_HIT_PX);
        // パネルが開いても着地させる。途中の飛びつきの絵のまま止まるのを防ぐ。
        doAct(sure || near ? "catch" : "miss", { landing: true });
      };
      if (reduced || session.stage === 0 || !toyTip) { land(); return; }
      if (sure) session.cat = { ...session.cat, spot: "floor", pose: "paw", art: "leap", inside: null };
      // 狙うのは手の行き先（指・マウスの位置）を少し先読みした所。ゆっくり動かす・止めると届き、速く振る・切り返すと空振りになる。
      // （先そのものは少し遅れてついてくるので、遅れた先へ跳ぶと届かない。）
      const goal = toyGoal || toyTip;
      const moving = !sure && performance.now() - toyMovedAt <= HEADING_FRESH_MS;
      const aim = moving ? clampTip({ x: goal.x + toyHeading.x * POUNCE_MS * POUNCE_LEAD, y: goal.y + toyHeading.y * POUNCE_MS * POUNCE_LEAD }) : goal;
      leapTo(aim, { ms: sure ? 300 : POUNCE_MS, onLand: land });
    }
    function leapTo(point, { ms = POUNCE_MS, onLand }) {
      const from = travel.foot();
      const dir = point.x >= from.x ? 1 : -1;
      free = { x: Math.max(layout.leap.min, Math.min(layout.leap.max, point.x - dir * 34)), y: layout.leap.y, s: layout.leap.s };
      pouncing = true;
      travel.stop();
      clearTimeout(pounceTimer);
      motion?.cancel();
      cat.style.setProperty("--x", `${free.x}px`);
      cat.style.setProperty("--y", `${free.y}px`);
      cat.style.setProperty("--cat-size", free.s);
      Object.assign(cat.dataset, { at: "free", flip: String(dir < 0), inside: "" });
      lastAt = "free"; lastX = free.x;
      restUntil = Date.now() + 10000;
      travel.go(from, free, { jump: true, rise: Math.max(58, Math.min(145, free.y - point.y)), ms });
      renderPose();
      renderProps();
      renderButtons();
      SE.swish?.();
      function land() {
        if (isInterrupted()) { pounceTimer = setTimeout(land, 250); return; }
        travel.stop();
        pouncing = false;
        onLand();
      }
      pounceTimer = setTimeout(land, ms);
    }
    function holdToy() {
      held = true;
      toyTravel = 0; toyVel = { x: 0, y: 0 };
      clearTimeout(stillTimer); clearTimeout(heldTimer);
      cancelAnimationFrame(toyFrame); toyFrame = 0;
      renderButtons(); placeToy();
      if (!heldFrame) heldFrame = requestAnimationFrame(followHeldToy);
      heldTimer = setTimeout(() => { held = false; toyTip = toyGoal = tool === "toy" ? toyHome() : null; renderButtons(); placeToy(); }, TOY_HELD_MS);
    }
    yard.addEventListener("pointermove", event => {
      if (tool !== "toy" || panel || leaving || wrapping) return;
      if (event.pointerType !== "mouse" && !(event.buttons & 1)) return;
      noteInput();
      moveToy(yardPoint(event));
    });
    yard.addEventListener("pointerdown", event => {
      if (tool !== "toy" || panel || leaving || wrapping || done || wish.contains(event.target)) return;
      noteInput();
      yard.setPointerCapture?.(event.pointerId);
      moveToy(yardPoint(event));
    });
    yard.addEventListener("pointercancel", () => { clearTimeout(stillTimer); toyTravel = 0; });
    // 捕まえた先は猫と一緒に運ぶ。操作も移動もない時はフレームを回さない。
    function followHeldToy() {
      if (done || !held || !(cat.dataset.walk || pouncing)) { heldFrame = 0; return; }
      placeToy(); heldFrame = requestAnimationFrame(followHeldToy);
    }

    // -- 猫を直接: なでる手ならタップ／ゆっくりなぞる＝なでる（触った場所で反応が変わる）。ブラシなら、なぞる＝ブラシ。
    //    じゃらしの時は猫を押しても振らない。なぞっている間は、手のほうへ体を少し寄せる。
    const zoneOf = event => {
      const rect = cat.getBoundingClientRect();
      if (!rect.width || !Number.isFinite(event.clientX) || (event.type === "click" && event.detail === 0)) return ["head", "chin", "back"][pressZone++ % 3];
      const c = session.cat;
      return petZoneAt((event.clientX - rect.left) / rect.width, (event.clientY - rect.top) / rect.height,
        { curled: c.face === "sleep" || c.pose === "curl" || c.pose === "lap", flip: cat.dataset.flip === "true" });
    };
    const lean = event => {
      const rect = cat.getBoundingClientRect();
      if (!rect.width) return;
      cat.style.setProperty("--lean", `${(Math.max(-.5, Math.min(.5, (event.clientX - rect.left) / rect.width - .5)) * 10).toFixed(1)}deg`);
      cat.dataset.press = "1";
    };
    const unlean = () => { cat.style.removeProperty("--lean"); cat.dataset.press = ""; };
    // 指を止めた時だけ合図を待つ。手を離すまで同じ指でなでる操作は発生させない。
    let holdTimer = 0;
    function cancelHold() {
      clearTimeout(holdTimer);
      delete cat.dataset.holding;
    }
    function clearFinger() {
      cancelHold();
      fingerMark.hidden = true;
      delete fingerMark.dataset.spot;
    }
    function offerFinger(zone) {
      if (done || leaving || wrapping || panel || tool !== "hand" || tutorial?.showing || isInterrupted()) return;
      clearFinger();
      noteInput();
      const reply = fingerReply(session, zone);
      line.hidden = true;
      setCaption(reply.text, { tip: reply.tip });
      quietUntil = Date.now() + CAPTION_MS;
      popWord(reply.pop, headPoint());
      if (reply.spot) {
        fingerMark.dataset.spot = reply.spot;
        fingerMark.hidden = false;
        travel.respond({ kind: "pet", zone: reply.spot, face: session.cat.face, art: session.cat.art });
        SE.pon?.();
      }
      schedule();
    }
    touch.addEventListener("keydown", event => {
      if (event.key.toLowerCase() === "h" && !event.repeat && !event.ctrlKey && !event.altKey && !event.metaKey)
        offerFinger("head");
    });
    touch.addEventListener("contextmenu", event => event.preventDefault());
    touch.addEventListener("pointerdown", event => {
      if (done || leaving || wrapping || panel || tool === "toy" || !event.isPrimary || event.button !== 0) return;
      noteInput();
      touch.setPointerCapture?.(event.pointerId);
      const point = yardPoint(event);
      stroke = { ...point, dist: 0, done: false, id: event.pointerId };
      if (tool === "hand") {
        const zone = zoneOf(event), start = stroke;
        cat.dataset.holding = "1";
        holdTimer = setTimeout(() => {
          cancelHold();
          if (stroke !== start || stroke.done) return;
          stroke.done = stroke.offered = true;
          unlean();
          offerFinger(zone);
        }, HOLD_MS);
      }
      lean(event);
    });
    touch.addEventListener("pointermove", event => {
      if (!stroke || stroke.offered || event.pointerId !== stroke.id || !(event.buttons & 1) || panel || done || leaving || wrapping) return;
      const point = yardPoint(event), now = Date.now();
      stroke.dist += Math.hypot(point.x - stroke.x, point.y - stroke.y);
      stroke.x = point.x; stroke.y = point.y;
      if (stroke.dist > 22) cancelHold();
      lean(event);
      if (now - lastBitAt > 150) { lastBitAt = now; burst(tool === "brush" ? "fur" : "dot", point, 1, 24); }
      if (tool === "hand" && stroke.dist >= STROKE_PX && now - lastPetAt >= STROKE_GAP_MS) { stroke.dist = 0; stroke.done = true; lastPetAt = now; doAct("pet", { zone: zoneOf(event) }); }
      if (tool === "brush" && stroke.dist >= BRUSH_PX && now - lastBrushAt >= BRUSH_GAP_MS) { stroke.dist = 0; stroke.done = true; lastBrushAt = now; doAct("brush"); }
    });
    touch.addEventListener("pointerup", event => {
      if (event.pointerId !== stroke?.id) return;
      cancelHold();
      unlean();
      const id = event.pointerId;
      setTimeout(() => { if (stroke?.id === id) stroke = null; }, 120); // click が来なかった時の後始末
    });
    touch.addEventListener("pointercancel", () => { stroke = null; cancelHold(); unlean(); });
    cat.addEventListener("click", event => {
      // 試遊の止め絵は猫の外枠を直接押す。吹き出しを押した時はなでない。
      if (event.target !== touch && event.target !== cat) return;
      const stroked = stroke?.done;
      stroke = null;
      unlean();
      if (stroked || panel || done || leaving || wrapping || tool === "toy") return;
      if (tool === "brush") { lastBrushAt = Date.now(); doAct("brush"); return; }
      lastPetAt = Date.now();
      doAct("pet", { zone: zoneOf(event) });
    });
    // 置いてある物をタップして、てつこを誘う（箱なら入る・顔を出す、ボールなら転がす・見送る）。
    function pokeProp(slot) {
      if (done || leaving || wrapping || panel) return;
      const reaction = invite(session, session.props[slot]);
      if (!reaction) return;
      clearTimeout(stepTimer);
      noteInput();
      quietUntil = Date.now() + AFTER_ACTION_MS;
      show(reaction);
      queueEnd();
      schedule();
    }

    // -- ハートが枠いっぱいになったら「とっておき」を見せる（切り上げにはしない。回数が残っていれば、写真・膝・すり寄りを楽しめる）。
    //    付き合ってくれる回数を使い切ったら、切り上げて終わる（最後の1回で枠いっぱいになった時は、とっておきの後で切り上げる）。
    function queueEnd({ waitForSteps = false } = {}) {
      if (!session.ended && !session.peakReady) return;
      if (session.ended) { wrapping = true; renderButtons(); }
      // 直前の一手で予約した「とっておき」も、おやつの顔洗いを見せてから予約し直す。
      clearTimeout(peakTimer);
      if (waitForSteps) return;
      peakTimer = setTimeout(session.peakReady ? firePeak : fireWrapUp, reduced ? 300 : PEAK_DELAY_MS);
    }
    function firePeak() {
      if (done || leaving) return;
      // 発見と同じ一手でハートが満ちても、写真を撮る前に別のしぐさで上書きしない。
      const framing = !wrapping && photoUntil > Date.now() && session.newFound.includes(session.moment)
        && canPhoto(session) && !albumEntry(session.moment)
        && !(session.stage >= 3 && (session.moment === "first_rub" || session.cat.pose === "lap"));
      if (framing || panel || tutorial?.showing || pouncing || held || isInterrupted()) { peakTimer = setTimeout(firePeak, 400); return; }
      const reaction = peakReaction(session);
      if (!reaction) return;
      clearTimeout(stepTimer);
      if (tool === "toy") setTool("hand");
      quietUntil = Date.now() + PEAK_GLOW_MS;
      host.dataset.peak = "1";
      clearTimeout(peakGlowTimer);
      peakGlowTimer = setTimeout(() => { host.dataset.peak = ""; }, PEAK_GLOW_MS);
      show(reaction);
      if (reaction.visitorLine) {
        showVisitors(reaction.visitorLine, true);
        popWord("にゃっ", headPoint());
        catVoices.play("tetsuko", [0, 1, 3], .88);
      }
      // とっておきのしぐさは、写真に撮れるようにしばらく保つ。
      photoUntil = Date.now() + PHOTO_HOLD_MS;
      if (session.ended) peakTimer = setTimeout(fireWrapUp, reaction.visitorLine ? PHOTO_HOLD_MS : reduced ? 600 : PEAK_GLOW_MS);
      else schedule();
    }
    function fireWrapUp() {
      if (done || leaving) return;
      if (panel || tutorial?.showing || pouncing || held || isInterrupted()) { peakTimer = setTimeout(fireWrapUp, 400); return; }
      const reaction = wrapUpReaction(session);
      if (!reaction) return;
      clearTimeout(stepTimer);
      if (tool === "toy") setTool("hand");
      host.dataset.ended = "turns";
      show(reaction);
      finishFarewellAfter((reduced ? WRAP_REDUCED_MS : WRAP_MS) + resultCard());
    }

    // -- 自律行動（画面を開いている間だけ。閉じている間は進めない）。落ち着く間は、小さな身じろぎだけ入れる。
    function schedule() {
      clearTimeout(timer);
      if (done) return;
      timer = setTimeout(tick, autoDelay(session, { reduced }));
    }
    function life() {
      if (reduced || done || cat.dataset.walk || pouncing || stroke) return;
      const c = session.cat;
      // 座っている間は、呼吸・まばたき・しっぽだけ。体ごと揺らさない。
      if (c.face === "sleep" || c.pose === "tunnel" || c.pose === "odd") burst("zzz", headPoint(), 1, 36);
    }
    function tick() {
      if (done) return;
      // LOAD などで画面が差し替わったら、ここで閉じる（確定しない）。
      if (host.isConnected) mounted = true;
      if (!isCurrent() || (mounted && !host.isConnected)) { finish(true); return; }
      if (leaving || wrapping || panel || tutorial?.showing || held || pouncing || stroke || isInterrupted() || Date.now() < quietUntil) { schedule(); return; }
      // 見つけたばかりのしぐさは、写真を撮れるようにしばらく保つ（その間も体は小さく動き、おねだりは出る）。
      const now = Date.now();
      const reaction = autonomous(session, { idle: now - lastInputAt >= WATCH_IDLE_MS, holding: now < photoUntil, resting: now < restUntil });
      const routine = session.cat.pose !== "lap" && (reaction.quiet || routineReaction(reaction));
      if (reaction.quiet) life();
      else { show(reaction); queueEnd(); }
      const arrival = routine ? visitorTick(session) : null;
      if (arrival) showVisitors(arrival);
      // 静かな時に一匹ずつ、来客が足踏みや伸びをする。鳴き声や台詞、食べ物の消費は伴わない。
      if (!reduced && !host.dataset.lap && routine && !arrival && session.yard.guests.length &&
          (host.dataset.watch || Date.now() - lastInputAt >= WATCH_IDLE_MS) && Date.now() >= nextGuestMove) {
        const guest = session.yard.guests[guestTurn++ % session.yard.guests.length];
        playGuestTrick(guest.id, true);
        nextGuestMove = Date.now() + 8500;
      }
      const shyGuest = visitors.querySelector('[data-guest="black"]:not([data-leaving])');
      if (shyGuest && Date.now() - lastInputAt >= WATCH_IDLE_MS) shyGuest.dataset.crept = "true";
      schedule();
    }

    // 撮影中はしぐさと来客を保つ。シャッターを切る前に戻った時は手帳にも書かない。
    let camera = null;
    function openCamera({ guest = false } = {}) {
      if (!(guest ? canShootGuest() : canShoot())) return;
      noteInput();
      const id = guest ? BLACK_CAT_PHOTO.id : session.moment;
      const group = !guest && session.yard.gathering && session.yard.guests.length >= 2;
      if (!guest && !group && !canPhoto(session)) {
        const shy = photoShy(session);
        if (!shy) return;
        clearTimeout(stepTimer);
        quietUntil = Date.now() + AFTER_ACTION_MS;
        photoUntil = 0;
        show(shy);
        schedule();
        return;
      }
      let recorded = false;
      const title = group ? "裏口の猫集会" : guest ? "黒猫" : momentById(id)?.name || "てつこ";
      panel = host.dataset.panel = "camera";
      clearTimeout(stillTimer);
      stroke = null;
      camera = openCatCamera({ host, yard, el, title, guest, group,
        onShutter(print) {
          if (!recorded) recorded = group ? takeGatheringPhoto(session) : takePhoto(session, { blackCat: guest });
          if (print && recorded && !group) prints.set(id, print);
          (SE.shutter || SE.click)?.();
        },
        onClose() {
          if (done) return;
          closePanel();
          if (recorded) {
            if (group) setCaption("てつこを囲む猫たちを、手帳の一枚に残した。");
            else { toast("photo", id); flyToBook(id, guest ? blackCat : null); }
            photoUntil = 0;
          } else photoUntil = Date.now() + PHOTO_HOLD_MS;
          if (leaving || host.dataset.ended) finishFarewellAfter(TOAST_MS);
          const target = guest && !recorded ? blackCat : !shot.disabled && shot.offsetWidth ? shot : !quickShot.hidden ? quickShot : more;
          target.focus({ preventScroll: true });
        },
      });
    }

    // -- もようがえ: 道具箱から物を選び、光った場所をタップして置く。置いた物をタップすると片付ける。
    function openDecor() {
      if (done || leaving || wrapping) return;
      noteInput();
      SE.click?.();
      closePanelQuietly();
      setTool("hand");
      panel = "decor"; host.dataset.panel = "decor";
      clearTimeout(stillTimer); stroke = null;
      shopOpen = false;
      fresh = [...session.newProps];
      session.newProps = [];
      selected = null;
      renderDrawer(); renderButtons();
    }
    function renderDrawer() {
      const items = PROPS.filter(item => propUnlocked(item, session.stage, session.metMashiro));
      const guide = session.focus && discoveryGuide(session, session.focus);
      const target = session.wish || (guide && guide.id === session.focus ? { ...guide, moment: guide.id } : null);
      const cageTip = selected === "cage" && (canPlaceProp(session, "bed", "cage")
        ? "寝床に置くと、てつこが自由に出入りする" : "先に床の大きな小物を片づけよう");
      drawer.hidden = false;
      drawer.replaceChildren(
        el("div.tt-drawer-head", [
          el("b", shopOpen ? "お店" : "もようがえ"),
          knowsVisitors(session) && el("button.btn.small.tt-shop-switch", {
            type: "button", text: shopOpen ? "道具に戻る" : "お店へ", dataset: { test: "tetsuko-shop" },
            onclick: () => { shopOpen = !shopOpen; selected = null; renderDrawer(); renderSlots(); } }),
          el("button.btn.small.tt-drawer-close", { type: "button", text: "おわる", dataset: { test: "tetsuko-panel-close" },
            onclick: () => { SE.cancel?.(); closePanel(); } }),
        ]),
        shopOpen ? el("div.tt-shop-items", CAT_DECOR.map(item => {
          const owned = session.wallet.owned.includes(item.id), equipped = session.wallet.equipped.includes(item.id);
          const label = owned ? equipped ? "元に戻す" : "使う" : yen(item.price) + "で買う";
          return el("button.tt-shop-item", { type: "button", disabled: !owned && session.wallet.balance < item.price,
            dataset: { test: "tetsuko-buy-" + item.id }, onclick: () => {
              if (!owned && !orderCatItem(session.wallet, item.id)) return;
              session.wallet.equipped = session.wallet.equipped.filter(id => id !== item.id);
              if (!equipped) session.wallet.equipped.push(item.id);
              selected = item.prop; shopOpen = false; SE.click?.(); renderProps(); renderDrawer(); renderSlots();
            } }, [el("span.tt-item-pic", [propNode(item.prop, item.id)]), el("b", { text: item.name }),
              el("small", { text: !owned && session.wallet.balance < item.price ? yen(item.price) + "・残高不足" : label })]);
        })) : el("div.tt-drawer-items", items.map(item => {
          const at = slotOf(item.id);
          const name = CAT_DECOR.find(skin => skin.prop === item.id && session.wallet.equipped.includes(skin.id))?.name || item.name;
          const parts = name.split(/(?=トンネル|手まり|座布団)/);
          const wanted = target?.moment === "box_over_bed"
            ? (item.id === "box" && at !== "floor") || (item.id === "bed" && !at)
            : !at && target?.prop === item.id;
          return el("button.tt-item", { type: "button", dataset: { wanted: String(wanted), prop: item.id, test: `tetsuko-item-${item.id}` }, "aria-pressed": String(selected === item.id),
            title: item.from, onpointerdown: event => beginPropDrag(event, item.id), onclick: () => {
              if (suppressItemClick) return;
              SE.click?.(); selected = selected === item.id ? null : item.id; renderDrawer(); renderSlots();
            } }, [
            el("span.tt-item-pic", [propNode(item.id)]),
            el("b", parts.map(part => el("span", part))),
            at ? el("small.tt-item-at", { text: SLOT_NAMES[at] }) : null,
            fresh.includes(item.id) ? el("i.tt-new", { text: "新" }) : null,
          ]);
        })),
        el("small.tt-drawer-tip", { role: "status", text: shopOpen ? "所持金 " + yen(session.wallet.balance)
          : selected ? cageTip || "光った場所をタップして置く" : SLOTS.some(slot => session.props[slot])
            ? "置いた小物をタップして片づける" : "小物を選んで、好きな場所に置こう" }),
      );
    }
    function renderSlots() {
      for (const slot of SLOTS) {
        const hit = slotHits[slot];
        const id = session.props[slot];
        if (panel === "decor") {
          const allowed = !!selected && canPlaceProp(session, slot, selected);
          hit.hidden = false;
          Object.assign(hit.dataset, { mode: "decor", allowed: String(allowed), filled: String(!!id), active: String(!!selected) });
          hit.disabled = !selected && !id;
          hit.setAttribute("aria-label", !selected && id ? `${SLOT_NAMES[slot]}の${propById(id).name}を片づける` : `${SLOT_NAMES[slot]}に置く`);
        } else {
          // ふだんは、置いてある物をタップして誘える（じゃらしを振っている間は、じゃらしに任せる）。
          const playable = !panel && !leaving && !wrapping && !!id && tool !== "toy";
          hit.hidden = !playable;
          Object.assign(hit.dataset, { mode: "play", allowed: "false", filled: String(!!id) });
          hit.disabled = false;
          if (id) hit.setAttribute("aria-label", `${propById(id)?.name || ""}で誘う`);
        }
      }
    }
    function pickSlot(slot) {
      if (panel !== "decor") return;
      const ok = selected ? placeProp(session, slot, selected) : !!session.props[slot] && placeProp(session, slot, null);
      if (!ok) return;
      SE.click?.();
      selected = null;
      renderCat(); renderDrawer(); renderWish(); renderButtons();
    }

    // 道具箱や置いた物からドラッグ。判定を外して離した場合は session.props を触らず、元の場所に残す。
    function beginPropDrag(event, id) {
      if (event.button !== 0 || panel !== "decor" || drag) return;
      const source = event.currentTarget;
      drag = { id, source, pointerId: event.pointerId, x: event.clientX, y: event.clientY, moved: false, ghost: null };
      source.setPointerCapture?.(event.pointerId);
      source.addEventListener("pointermove", movePropDrag);
      source.addEventListener("pointerup", endPropDrag);
      source.addEventListener("pointercancel", cancelPropDrag);
    }
    function dragSlot(x, y) {
      return SLOTS.find(slot => {
        const rect = slotHits[slot].getBoundingClientRect();
        return x >= rect.left && x <= rect.right && y >= rect.top && y <= rect.bottom;
      }) || null;
    }
    function movePropDrag(event) {
      if (!drag || event.pointerId !== drag.pointerId) return;
      if (!drag.moved && Math.hypot(event.clientX - drag.x, event.clientY - drag.y) < 6) return;
      if (!drag.moved) {
        drag.moved = true;
        selected = drag.id;
        renderSlots();
        drag.ghost = el("span.tt-drag-ghost", { "aria-hidden": "true" }, [el("span.tt-item-pic", [propNode(drag.id)])]);
        host.append(drag.ghost);
      }
      const rect = host.getBoundingClientRect(), scale = rect.width / host.offsetWidth || 1;
      Object.assign(drag.ghost.style, { left: `${(event.clientX - rect.left) / scale}px`, top: `${(event.clientY - rect.top) / scale}px` });
      const target = dragSlot(event.clientX, event.clientY);
      for (const slot of SLOTS) slotHits[slot].dataset.hover = slot === target ? (canPlaceProp(session, slot, drag.id) ? "valid" : "invalid") : "";
    }
    function finishPropDrag(event, cancelled) {
      if (!drag || event.pointerId !== drag.pointerId) return;
      const { source, pointerId, moved, id, ghost } = drag;
      source.removeEventListener("pointermove", movePropDrag);
      source.removeEventListener("pointerup", endPropDrag);
      source.removeEventListener("pointercancel", cancelPropDrag);
      if (source.hasPointerCapture?.(pointerId)) source.releasePointerCapture(pointerId);
      ghost?.remove();
      for (const slot of SLOTS) slotHits[slot].dataset.hover = "";
      drag = null;
      if (!moved) return;
      if (source.classList.contains("tt-item")) suppressItemClick = true;
      else suppressSlotClick = true;
      setTimeout(() => { suppressItemClick = false; suppressSlotClick = false; }, 0);
      const target = !cancelled && dragSlot(event.clientX, event.clientY);
      if (target && placeProp(session, target, id)) { SE.click?.(); selected = null; renderCat(); renderWish(); renderButtons(); }
      renderDrawer(); renderSlots();
    }
    function endPropDrag(event) { finishPropDrag(event, false); }
    function cancelPropDrag(event) { finishPropDrag(event, true); }
    function onInterruption() {
      if (!isInterrupted()) return;
      stroke = null;
      cancelHold();
      unlean();
      clearTimeout(stillTimer);
      toyTravel = 0;
      if (drag) cancelPropDrag(drag);
    }

    // -- てつこ手帳: 左に12のしぐさ、右に選んだしぐさ（写真・てつこメモ）。
    // タイトルでは記録済みの猫だけを表示。訪問開始後はその日に来た子を優先する。
    function openCatalog(id) {
      if (host.dataset.title) { theme.stop(); mascot.stop(); }
      clearTimeout(rareTimer);
      rareNotice.hidden = true;
      const { guests, record } = session.yard;
      const visitor = rareGuest(guests) || guests[0];
      openBook(id || visitor?.id || Object.keys(record.visits).find(key => record.visits[key]) || "calico");
    }
    function openBook(focus = null) {
      if (done || leaving) return;
      noteInput();
      SE.click?.();
      closePanelQuietly();
      panel = "book"; host.dataset.panel = "book";
      clearTimeout(stillTimer); stroke = null;
      bookSel = focus || session.newFound.at(-1) || session.found.at(-1) || MOMENTS[0].id;
      renderBook(); renderButtons();
    }
    function renderBook() {
      const select = id => { SE.click?.(); bookSel = id; renderBook(); };
      const tab = (label, id) => el("button.btn.small.tt-visitor-tab", { type: "button", text: label,
        dataset: { test: "tetsuko-book-switch" }, onclick: () => select(id) });
      const close = el("button.btn.small.tt-book-close", { type: "button", text: "閉じる",
        dataset: { test: "tetsuko-panel-close" }, onclick: () => { SE.cancel?.(); closePanel(); } });
      const catalog = visitorById(bookSel) || bookSel === "gathering";
      book.setAttribute("aria-label", catalog ? "猫図鑑" : "てつこ手帳");
      if (catalog) {
        book.hidden = false;
        visitorPage = renderVisitorBook(book, {
          el, yard: session.yard, selected: bookSel, page: visitorPage, select, dayLabel, sceneBg: data.sceneBg, close,
          switchTab: host.dataset.title ? null : tab("しぐさへ", MOMENTS[0].id),
        });
        return;
      }
      const count = session.found.length;
      const peaks = session.pastPeaks + session.peaks;
      const clues = new Map();
      if (!wrapping && !session.ended) for (const { id } of MOMENTS) {
        const guide = discoveryGuide(session, id);
        if (guide.id === id) clues.set(id, guide);
      }
      const cards = MOMENTS.map((moment, index) => {
        const found = session.found.includes(moment.id);
        const photo = session.album.find(entry => entry.moment === moment.id);
        const clue = clues.get(moment.id);
        const label = found ? moment.name : clue ? "今日探せるしぐさ" : "まだ見つけていないしぐさ";
        return el("button.tt-card", { type: "button", "aria-label": `${index + 1}番　${label}${photo ? "　撮影済み" : ""}`,
          dataset: { clue: String(!!clue), found: String(found), photo: String(!!photo), test: `tetsuko-book-${moment.id}` },
          "aria-pressed": String(bookSel === moment.id), onclick: () => { SE.click?.(); bookSel = moment.id; renderBook(); } }, [
          el("span.tt-card-no", { text: String(index + 1).padStart(2, "0") }),
          found ? thumb(moment.id, { photo }) : el("span.tt-thumb.unknown", { text: "？" }),
          el("b", { text: found ? moment.name : "？？？" }),
          found ? el("i.tt-stamp", { "aria-hidden": "true" }) : clue
            ? el("i.tt-clue", { "aria-hidden": "true", html: icon(WISH_ICON[clue.kind]) }) : null,
        ]);
      });
      const guestPhoto = albumEntry(BLACK_CAT_PHOTO.id);
      const guestCard = guestPhoto ? el("button.tt-guest-photo-tab", {
        type: "button", dataset: { test: "tetsuko-book-black_cat" }, "aria-label": BLACK_CAT_PHOTO.name,
        "aria-pressed": String(bookSel === BLACK_CAT_PHOTO.id),
        onclick: () => { SE.click?.(); bookSel = BLACK_CAT_PHOTO.id; renderBook(); },
      }, [thumb(BLACK_CAT_PHOTO.id, { photo: guestPhoto }), el("b", { text: "黒猫" })]) : null;
      // なかよし: 肉球5つ（1つ＝BOND_STEP）と、その節目に何があるか（おみやげのシール・火種）。押すと、右のページで、もらったおみやげを見られる。
      // 肉球の列ごと1つのボタンにする（スマホでも押せる大きさ。しるし1つずつは小さすぎる）。
      const outcome = host.dataset.ended ? visitOutcome(session) : null;
      const bondNow = outcome ? outcome.after : session.bond;
      const owned = [...session.gifts, ...(outcome?.gifts || [])];
      const bondPick = bookSel === "bond";
      const bondRow = el("button.tt-book-bond", { type: "button", "aria-pressed": String(bondPick), "aria-label": `なかよし ${bondLevel(bondNow)} / ${BOND_MARKS.length}。おみやげを見る`,
        dataset: { test: "tetsuko-book-bond", level: String(bondLevel(bondNow)), value: String(bondNow) }, onclick: () => { SE.click?.(); bookSel = "bond"; renderBook(); } }, [
        el("small", { text: "なかよし" }),
        ...BOND_MARKS.map((mark, index) => {
          const fill = Math.max(0, Math.min(1, (bondNow - index * BOND_STEP) / BOND_STEP));
          const paw = el("i.tt-paw", { style: { "--f": fill.toFixed(2) }, dataset: { full: String(fill >= 1) } });
          const got = mark === "ember" ? fill >= 1 : owned.includes(mark);
          return el("span.tt-book-bond-col", [paw, el("i.tt-bond-mark", { "aria-hidden": "true", dataset: { mark, got: String(got), white: String(index === BOND_MARKS.length - 1) },
            ...(mark === "ember" ? { html: BOND_REWARD_SVG } : {}) }, mark === "ember" ? [] : [giftNode(mark)])]);
        }),
      ]);
      const bondDetail = () => el("div.tt-detail.tt-bond-detail", { dataset: { test: "tetsuko-book-gift-detail" } }, [
        el("h4", { text: "なかよし" }),
        pawRow(bondNow),
        el("ul.tt-gift-list", BOND_GIFTS.map(gift => {
          const has = owned.includes(gift.id);
          return el("li", { dataset: { gift: gift.id, got: String(has), test: `tetsuko-book-gift-${gift.id}` } },
            [giftNode(gift.id), el("b", { text: has ? gift.name : "？？？" }), has ? el("span.tt-gift-memo", { text: gift.memo }) : null]);
        })),
      ]);
      const pick = momentById(bookSel) || MOMENTS[0];
      const photo = session.album.find(entry => entry.moment === pick.id);
      const known = pick.id === BLACK_CAT_PHOTO.id ? !!photo : session.found.includes(pick.id);
      const clue = clues.get(pick.id);
      const keyClue = !bondPick && (clue || clues.values().next().value);
      const aside = known && bookThought(bondLevel(bondNow), pick.id, photo);
      const print = photo && prints.get(pick.id);
      const viewPrint = event => {
        if (!print || camera || panel !== "book") return;
        const opener = event.currentTarget;
        camera = openCatCamera({ host, el, title: pick.name, print, onClose() {
          camera.destroy(); camera = null;
          opener.focus({ preventScroll: true });
        } });
      };
      const detail = bondPick ? bondDetail() : el("div.tt-detail", [
        el(print ? "button.tt-polaroid" : "div.tt-polaroid", {
          ...(print ? { type: "button", onclick: viewPrint, "aria-label": pick.name + "の写真を開く", dataset: { photo: "true", known: "true", test: "tetsuko-print" } }
            : { dataset: { photo: String(!!photo), known: String(known) } }),
        }, [
          el("i.tt-tape"), known ? thumb(pick.id, { photo }) : el("span.tt-thumb.unknown", { text: "？" }),
          el("small", { text: print ? "写真を開く" : photo ? dayLabel(photo.day) || "写真" : known ? "写真はまだ" : "" }),
        ]),
        el("h4", { text: known ? pick.name : clue ? "今日、探せそう！" : "まだ見つけていない" }),
        el("p.tt-detail-memo", { text: known ? pick.memo : clue?.text || pick.hint }),
        aside ? el("p.tt-book-thought", { "aria-label": `てつこの心の声　${aside}` },
          [el("i.tt-paw", { "aria-hidden": "true" }), `（${aside}）`]) : null,
        clue ? el("button.btn.small.tt-seek", { type: "button", text: "このしぐさを探す", dataset: { test: "tetsuko-seek" }, onclick: () => {
          seekMoment(session, pick.id);
          if (clue.kind !== "play") setTool("hand");
          closePanel();
          renderWish();
          line.hidden = true;
          setCaption(clue.text, { tip: clue.kind === "decor" ? "「もようがえ」で、印のついた小物を選ぼう。" : "" });
          quietUntil = Date.now() + AFTER_ACTION_MS;
        } }) : null,
      ]);
      book.hidden = false;
      book.replaceChildren(el("div.tt-book-spread", [
        el("div.tt-page.left", [el("div.tt-book-head", [el("h3", { text: value.flags?._tetsuko_name_known ? "鉄虎の手帳" : "てつこ手帳" }),
          tab("猫図鑑", session.yard.mealGuest || "calico"), bondRow]),
          el("p.tt-book-count", { text: masteryLine(value, "tetsuko"), dataset: { test: "tetsuko-mastery" } }),
          el("div.tt-book-summary", [el("p.tt-book-count", [`見つけたしぐさ　${count} / ${MOMENTS.length}`,
            peaks > 0 ? el("span.tt-book-joy", { dataset: { test: "tetsuko-book-joy" } }, [el("i.tt-book-heart", { "aria-hidden": "true", html: HEART_SVG }), `とっておき　${peaks}回`]) : null]), guestCard]),
          el("div.tt-cards", cards)]),
        el("div.tt-page.right", [detail]),
        keyClue ? el("p.tt-clue-key", [
          el("i.tt-clue", { "aria-hidden": "true", html: icon(WISH_ICON[keyClue.kind]) }),
          "印つき＝今日探せるしぐさ",
        ]) : null,
      ]), close);
    }
    // -- あそびかた（「？」）: 開いている間は自律行動を止める。Esc・閉じるで戻る。
    function openHelp() {
      if (done || leaving) return;
      noteInput();
      SE.click?.();
      closePanelQuietly();
      panel = "help"; host.dataset.panel = "help";
      clearTimeout(stillTimer); stroke = null;
      help.hidden = false;
      const onReplay = tutorial && !wrapping && activityTutorialPortrait() ? () => {
        closePanel();
        helpButton.focus({ preventScroll: true });
        tutorial.open();
      } : null;
      help.replaceChildren(helpCard({ el, icon, mood: sessionMoodLabel(session), visitors: knowsVisitors(session) ? true : canMeetVisitors(session) ? "open" : false,
        onReplay, onClose: () => { SE.cancel?.(); closePanel(); } }));
      renderButtons();
    }
    function closePanelQuietly() {
      if (panel === "play") {
        for (const node of pausedNodes) node.inert = false;
        pausedNodes = [];
        playSheet.replaceChildren();
        playSheet.hidden = true;
      }
      camera?.destroy(); camera = null;
      panel = null; host.dataset.panel = ""; selected = null;
      drawer.hidden = true; drawer.replaceChildren();
      book.hidden = true; book.replaceChildren();
      help.hidden = true; help.replaceChildren();
      renderSlots();
    }
    function closePanel() {
      closePanelQuietly();
      if (host.dataset.title) { mascot.start(); titleCatalog.focus({ preventScroll: true }); return; }
      showRareArrival();
      lastInputAt = Date.now();
      renderButtons();
      if (host.dataset.ended) { farewellUntil = 0; finishFarewellAfter(reduced ? WRAP_REDUCED_MS : WRAP_MS); }
      schedule();
    }
    const onKey = event => {
      if (tutorial?.showing) return;
      if (camera) {
        if (event.defaultPrevented || event.repeat || event.isComposing || event.ctrlKey || event.altKey || event.metaKey) return;
        if (event.key === "Escape") camera.close();
        else if (event.key.toLowerCase() === "p") camera.shoot();
        else return;
        event.preventDefault(); event.stopPropagation();
        return;
      }
      if (event.key === "Escape") {
        if (pauseDialog?.open || done || leaving || event.defaultPrevented || !host.isConnected || !isCurrent()
            || layers.modal?.classList.contains("show")) return;
        event.preventDefault(); event.stopPropagation();
        if (event.repeat) return;
        if (panel === "play") closePlaySheet();
        else if (panel) closePanel();
        else if (host.dataset.title) finish(true);
        else if (host.dataset.watch) showControls();
        else askLeave();
        return;
      }
      if (host.dataset.title || host.dataset.watch || event.key.toLowerCase() !== "p" || event.defaultPrevented || event.repeat || event.isComposing
          || event.ctrlKey || event.altKey || event.metaKey || shot.disabled || !host.isConnected || !isCurrent()
          || layers.modal?.classList.contains("show")) return;
      const target = event.target;
      if (target?.isContentEditable || target?.closest?.("input, textarea, select")) return;
      event.preventDefault();
      openCamera();
    };

    function chooseFood(treat = false) {
      const button = treat ? dockButtons.treat : pantryButton;
      if (done || button.disabled || pauseDialog?.open) return;
      noteInput();
      panel = "pantry";
      renderButtons();
      pauseDialog = openPantry({ host, session, el, treat, onClose: choice => {
        if (done) return;
        closePanel();
        if (choice && treat) {
          plate.dataset.treat = choice;
          doAct("treat", { treat: choice });
        } else if (choice) {
          SE.select?.();
          line.hidden = true;
          setCaption("てつこから離れたところに、" + choice.name + "を置いた。");
        }
        button.focus({ preventScroll: true });
      } });
    }
    // -- 帰る（気を許した段階で、ふれあいの後なら戸の前まで見送ってくれる）
    function askLeave() {
      if (done || leaving || pauseDialog?.open) return;
      if (wrapping) { leave(); return; }
      closePanelQuietly();
      panel = "quit";
      renderButtons();
      const { foodDay, servings } = session.yard.record;
      const content = foodDay ? el("p.tt-stock-note", { text: servings
        ? `置きごはんはあと${servings}食。次に来る日まで、ここに置いておこう。`
        : "いつもの小皿を置いておいた。" }) : null;
      pauseDialog = openMinigamePause(host, { id: "tetsuko", title: "そろそろ帰る？", quitLabel: "帰る", content,
        onResume: closePanel,
        onQuit: () => { closePanelQuietly(); leave(); },
      });
    }
    function onFarewellTimer() {
      if (done) return;
      if (isInterrupted() || camera || (wrapping && panel)) { farewellTimer = setTimeout(onFarewellTimer, 400); return; }
      finish();
    }
    function finishFarewellAfter(ms) {
      // 最後の一手でそろっても、初めてのハイタッチは急かさない。「帰る」と結果札はそのまま使える。
      if (host.dataset.ended === "turns" && today.ready && !fivePlayed) return;
      const until = Date.now() + ms;
      if (until <= farewellUntil) return;
      farewellUntil = until;
      clearTimeout(farewellTimer);
      farewellTimer = setTimeout(onFarewellTimer, ms);
    }
    function leave() {
      if (done || leaving || (wrapping && !host.dataset.ended)) return;
      SE.select?.();
      // 切り上げ中は「帰る」でそのまま即終了する（とっておき後に余計な待ちを作らない）。
      if (wrapping) { finish(); return; }
      const bye = farewell(session);
      if (!bye && !session.meaningful) { finish(); return; }
      leaving = true;
      clearTimeout(stepTimer); clearTimeout(peakTimer); clearTimeout(pounceTimer);
      pouncing = false;
      motion?.cancel();
      closePanelQuietly();
      setTool("hand");
      if (bye) show(bye);
      else renderButtons();
      backButton.disabled = true;
      host.dataset.ended = "leave";
      const extra = resultCard();
      finishFarewellAfter((bye ? (reduced ? FAREWELL_REDUCED_MS : FAREWELL_MS) : (reduced ? WRAP_REDUCED_MS : RESULT_LEAVE_MS)) + extra);
    }
    function finish(aborted = false) {
      if (done) return;
      done = true;
      prints.clear();
      clearFinger();
      camera?.destroy(); camera = null;
      resize.disconnect();
      catVoices.stop();
      for (const t of guestTimers.values()) clearTimeout(t);
      guestTimers.clear();
      for (const t of [timer, rareTimer, stepTimer, fxTimer, purrTimer, stillTimer, heldTimer, capTimer, peakTimer, peakGlowTimer, pounceTimer,
        ghostTimer, joyTimer, wishTimer, artTimer, farewellTimer, ...resultTimers]) clearTimeout(t);
      travel.stop();
      cancelAnimationFrame(toyFrame); cancelAnimationFrame(heldFrame);
      motion?.cancel();
      tutorial?.destroy();
      theme.stop();
      mascot.stop();
      window.removeEventListener("pagehide", abort);
      window.removeEventListener("keydown", onKey);
      stopWatchingVisibility();
      signal?.removeEventListener?.("abort", abort);
      if (layers.screen?.firstElementChild === host) showScreen("none", null);
      if (TETSUKO_BGMS.includes(audio.currentBgm())) audio.playBgm(bgmBefore);
      if (host.dataset.title) resolve({ ...idle, cancelled: true });
      else resolve(aborted || !isCurrent() ? idle : { ...sessionResult(session), played: true });
    }
    const abort = () => finish(true);

    window.addEventListener("pagehide", abort, { once: true });
    window.addEventListener("keydown", onKey);
    const stopWatchingVisibility = watchGameVisibility(onInterruption);
    // overflow: clip の無い古いブラウザでも、画面がスクロールしてずれたら戻す（画面の外の物へのフォーカスで起きる）。
    host.addEventListener("scroll", () => { if (host.scrollLeft || host.scrollTop) host.scrollTo(0, 0); });
    signal?.addEventListener?.("abort", abort, { once: true });
    // タイトルから戻った時は来客もごはんも確定しない。
    function beginVisit() {
      // 開いた時の居場所・表情を先に決めてから出す（ベンチから滑ってこない）。
      show(openingReaction(session));
      showVisitors(openVisitorYard(session));
      renderButtons();
      joyAttrs();
      renderJoy();
      // 通いはじめの人には、なでる手の手本を少しだけ見せる（触ると消える）。
      if (!reduced && session.sessions < 2) ghostTimer = setTimeout(() => {
        if (!done && !session.wish && !yard.dataset.opening && !tutorial?.showing && Date.now() - lastInputAt >= GHOST_MS - 50) ghost.hidden = false;
      }, GHOST_MS);
      lastInputAt = Date.now();
    }
    showScreen("tetsuko-time", host);
    aimWhenShown();
    syncTetsukoBgm();
  });
}
