// 「てつこといっしょ / TETSUKO TIME」（#2454）のモデルと確定点。DOM を持たない部分だけを Node で確かめる
// （実UIの到達・確定は browser/ch3_tokyo_daily.mjs）。
// 入口の足場（PR #2521）の「保存を一切変えない」契約は、正ゲーム化で次の新しい契約に置き換えた:
//   確定点 settleTetsukoTime は、意味のあるふれあいで未確定の訪問キーのときだけ、来訪記録 +1 と _tetsuko_time を書き、
//   回復 12 を返す（体力の加算は呼び出し側）。#2455 の認定進捗と買い物の精算も保存する。能力・好感度・日付・時間帯は書かない。
import assert from "node:assert/strict";
import { pendingCatSouvenir } from "../js/daily/tetsuko-souvenirs.js";
import { CAT_DECOR, CAT_MEALS, catMeal, orderCatItem } from "../js/minigames/tetsuko-shop.js";
import { VISITORS, VISITOR_UNLOCK_STAGE, BASE_ARRIVAL, PROP_ARRIVAL_BONUS, BOND_ARRIVAL_STEP, MAX_ARRIVAL,
  visitorComment, openVisitorYard, visitorTick, visitorTrick, offerVisitorApple, leaveVisitorFood, takeGatheringPhoto,
  canMeetVisitors, knowsVisitors, visitorArrivalRate, readVisitors } from "../js/minigames/tetsuko-visitors.js";
import fs from "node:fs";
import { execFileSync } from "node:child_process";
import { newState } from "../js/core/state.js";
import { TOKYO_OUTINGS, OUTINGS_FLAG, hearTetsukoName } from "../js/chapters/ch3-outing-progress.js";
import { classifyFlag } from "../js/core/carry.js";
import { gait, hopAt } from "../js/minigames/tetsuko-walk.js";
import { yardLayout, localPoint, catPlacement, poseCenter, slotZoom } from "../js/minigames/tetsuko-portrait.js";
import { TETSUKO_TIME, TETSUKO_STAMINA, WATCH_IDLE_MS, petZoneAt,
  settleTetsukoTime, tetsukoVisitKey, tetsukoPlayedToday, openTetsukoTime, tetsukoVisitNotice } from "../js/minigames/tetsuko-time.js";
import {
  TETSUKO_TIME_FLAG, MOODS, MOMENTS, PROPS, SLOTS, ALBUM_LIMIT, BLACK_CAT_PHOTO, PET_REST_STREAK, PLAY_PAW, PLAY_AUTO_CATCH, AUTO_DELAY,
  JOY, JOY_MAX, JOY_HEARTS, JOY_UNIT, JOY_START, JOY_START_PER_LEVEL, VISIT_JOY, VISIT_TURNS, BOND_GAIN, BOND_STEP, BOND_TURN_LEVELS, BOND_GIFTS, BOND_MARKS, BOND_EMBERS,
  PHOTO_HEARTS, RARE_HEARTS, TOUCH_HEARTS, DROP, PET_LIMIT, MOOD_DISLIKE, CARE, CARE_CAP, PET_ZONES, SWEET_ZONES, WISH_PATIENCE,
  moodOf, moodFor, moodById, grumpyDay, moodLabel, sessionMoodLabel, relationStage, sessionStage, tetsukoVisits, readTetsukoRecord, createSession, previewTetsukoVisitors, openingReaction, act, canAct,
  autonomous, autoDelay, placeProp, canPlaceProp, takePhoto, farewell, sessionResult, unlockedProps, discoveryGuide,
  invite, peakReaction, wrapUpReaction, seekMoment, sweetZoneOf, joyHearts, bondLevel, visitOutcome, canPhoto, photoShy, sulky, dislikes, petLimit, lapReady,
} from "../js/minigames/tetsuko-model.js";
import { HELP, VISITOR_HELP, careHint } from "../js/minigames/tetsuko-help.js";
import { tetsukoThought, tetsukoVoiceCatalog, TETSUKO_VOICE_LEVEL } from "../js/minigames/tetsuko-voice.js";
import { on } from "../js/core/bus.js";
import { measure } from "../tools/balance/tetsuko_hearts.mjs";

const CAT = TOKYO_OUTINGS.find(item => item.id === "tetsuko");
/** その気分になる通算日（from から探す）。ご機嫌ななめは顔なじみ（段階1）から。 */
function dayFor(mood, stage = 3, from = 30) {
  for (let day = from; day < from + 400; day += 1) if (moodFor(day, stage).id === mood) return day;
  throw new Error(`no ${mood} day`);
}
// どの段階でも「のんびり」になる日（ご機嫌ななめの日ではない）。気分に関わらない検査は、この日で行う。
const CALM = dayFor("calm", 3);
// 予告は付き合ってくれる残りの回数を読むだけ（残り2回から）。終わり方や保存対象には触れない。
for (let day = 36; day < 44; day += 1) {
  const session = createSession(save({ day }));
  assert.equal(tetsukoVisitNotice(session), "");
  session.turns = session.maxTurns - 3;
  assert.equal(tetsukoVisitNotice(session), "", "残り3回までは出さない");
  session.turns = session.maxTurns - 2;
  const before = JSON.stringify(session);
  assert.equal(tetsukoVisitNotice(session), "そろそろおしまい");
  assert.equal(JSON.stringify(session), before);
  for (const reason of ["turns", "full"]) {
    session.ended = true; session.endReason = reason;
    assert.equal(tetsukoVisitNotice(session), "今日のふれあいはおしまい");
  }
}
/** 第3章・東京の一日。来訪回数と面識を決めたセーブ（日を指定しなければ、のんびりの日）。 */
function save({ count = 0, day = CALM, slot = 1, mashiro = true, record, affinity = {}, met = {}, lovers = [] } = {}) {
  const value = newState();
  Object.assign(value, { chapter: 3, day, slot, stamina: 40, money: 5000, phase: "daily" });
  value.flags[OUTINGS_FLAG] = count ? { tetsuko: count, mukai_help: 2 } : { mukai_help: 2 };
  if (record) value.flags[TETSUKO_TIME_FLAG] = record;
  if (mashiro) value.met.mashiro = true;
  Object.assign(value.affinity, { mashiro: 7 }, affinity);
  Object.assign(value.met, met);
  value.lovers = lovers;
  return value;
}
const everyText = [], everyPop = [];
const keep = reaction => {
  if (reaction?.text) everyText.push(reaction.text);
  if (reaction?.pop) everyPop.push(reaction.pop);
  for (const step of reaction?.steps || []) { everyText.push(step.text); if (step.pop) everyPop.push(step.pop); }
  return reaction;
};

// 入口の形: メタ情報・開く関数・確定点。回復は「少し構っていく」と同じ内部値。
{
  assert.deepEqual(TETSUKO_TIME, { id: "tetsuko_time", title: "てつこといっしょ", roman: "TETSUKO TIME" });
  assert.equal(typeof openTetsukoTime, "function");
  assert.equal(TETSUKO_STAMINA, 12);
  assert.equal(CAT.stamina, TETSUKO_STAMINA, "回復は内部値12のまま（二重化しない）");
}

// 回帰の砦: 既存の外出定義（4段階＋巡回・能力やお金の報酬なし。#1993。巡回は #3097 で3本→6本）を壊していない。
{
  assert.equal(CAT.place, "mukai");
  assert(CAT.repeat === true);
  assert(!CAT.stat && !CAT.money && !CAT.affinityWith, "能力・お金・好感度の報酬は付かない");
  assert.deepEqual(CAT.stages, ["ch3_outing_tetsuko", "ch3_outing_tetsuko_brush", "ch3_outing_tetsuko_wait", "ch3_outing_tetsuko_trust"]);
  assert.deepEqual(CAT.loop, ["ch3_outing_tetsuko_lap", "ch3_outing_tetsuko_belly", "ch3_outing_tetsuko_door",
    "ch3_outing_tetsuko_box", "ch3_outing_tetsuko_sit", "ch3_outing_tetsuko_tongue"]);
}

// 周回: 記録は来訪記録と同じく持ち越さない。
assert.equal(classifyFlag(TETSUKO_TIME_FLAG), "progression", "_tetsuko_time は周回で持ち越さない（_ch3_outings と同じ）");
assert.equal(classifyFlag(OUTINGS_FLAG), "progression");

// 気分は通算日で決まり、開き直しで変わらない。5つとも出る。段階0〜1の「甘えたい」は言い換える。
// ご機嫌ななめは、ほかの4つに重なる日（約2割）で、顔なじみ（段階1）から。様子見の段階には無い。
{
  for (let day = 1; day <= 30; day += 1) assert.equal(moodOf(day).id, moodOf(day).id);
  const plain = Array.from({ length: 60 }, (_, index) => index + 1).find(day => !grumpyDay(day));
  assert.equal(createSession(save({ day: plain })).mood, createSession(save({ day: plain, count: 3 })).mood, "同じ日は回数によらず同じ気分");
  const base = new Set(Array.from({ length: 60 }, (_, index) => moodOf(index + 1).id));
  assert.deepEqual([...base].sort(), ["calm", "clingy", "playful", "sleepy"], "moodOf が引くのは、もとの4つ（日ごとの並びは変えない）");
  const seen = new Set(Array.from({ length: 80 }, (_, index) => moodFor(index + 1, 3).id));
  assert.deepEqual([...seen].sort(), MOODS.map(mood => mood.id).sort(), "5つとも出る");
  const days = Array.from({ length: 400 }, (_, index) => index + 1);
  const share = days.filter(grumpyDay).length / days.length;
  assert(share > 0.15 && share < 0.3, `ご機嫌ななめは約2割の日（${share}）`);
  for (const day of days.filter(grumpyDay).slice(0, 20)) {
    assert.equal(moodFor(day, 0).id, moodOf(day).id, "様子見の段階には、ご機嫌ななめの日が無い");
    for (const stage of [1, 2, 3]) assert.equal(moodFor(day, stage).id, "grumpy");
    assert.equal(createSession(save({ day, count: 2 })).mood, "grumpy");
  }
  assert.equal(moodById("grumpy").id, "grumpy");
  assert.equal(moodById("nothing").id, "calm", "知らない気分は、のんびり");
  const clingy = MOODS.find(mood => mood.id === "clingy");
  assert.match(moodLabel(clingy, 0), /気にしている/);
  assert.match(moodLabel(clingy, 3), /甘えたい/);
}

// 関係の段階は来訪記録から導く（新しい数値を作らない）: 回数 0,1→0／2→1／3→2／4以上→3。
// 今回の段階は、入口で読む段階会話の分を含める（回数4未満なら次の会話を読んでから来る）。
{
  assert.deepEqual([0, 1, 2, 3, 4, 5, 9].map(relationStage), [0, 0, 1, 2, 3, 3, 3]);
  assert.deepEqual([0, 1, 2, 3, 4, 9].map(sessionStage), [0, 1, 2, 3, 3, 3]);
  // 旧セーブ（膝・見送りまで来ている）は最初から気を許した段階。_tetsuko_time が無くても既定で入れる。
  const old = save({ count: 7 });
  const session = createSession(old, { visitKey: tetsukoVisitKey(old) });
  assert.equal(session.stage, 3);
  assert.deepEqual(session.props, { bench: null, floor: null, bed: null });
  assert.deepEqual(session.found, []);
  assert.equal(readTetsukoRecord(old).sessions, 0);
}

// 画面を開いたとき: 段階2以上は「こちらを待っていた」（④）。どの段階でも反応がある。開いただけでは確定しない。
{
  for (const count of [0, 1, 2, 4]) {
    const session = createSession(save({ count }));
    const reaction = keep(openingReaction(session));
    assert(reaction.text.length > 0);
    assert.equal(session.meaningful, false, "開いただけでは意味のあるふれあいにならない");
    assert.equal(reaction.found === "waiting", session.stage >= 2, `回数${count}: 待っていたのは段階2以上`);
    assert.equal(session.turns, 0, "開いただけでは、付き合ってくれる回数を使わない");
  }
}

// 今日の気分は、入口の姿・表情・ひと声で分かる（文で説明しない）。気分ごとに、居場所か姿勢か擬音が違う。
// 様子見の段階は、気分にかかわらず、ベンチから一度見るだけ。
{
  const looks = {};
  for (const mood of MOODS) {
    const session = createSession(save({ count: 4, day: dayFor(mood.id) }));
    assert.equal(session.mood, mood.id);
    const reaction = keep(openingReaction(session));
    looks[mood.id] = [reaction.spot, reaction.pose, reaction.face, reaction.pop, session.cat.flip].join("/");
    assert.equal(reaction.joy.gain, reaction.found ? JOY.found * JOY_UNIT : 0, "開いただけでは、ごきげんは動かない（初めて見たしぐさの分だけ）");
  }
  assert.equal(new Set(Object.values(looks)).size, MOODS.length, `気分ごとに入口の姿が違う: ${JSON.stringify(looks)}`);
  const grumpy = createSession(save({ count: 4, day: dayFor("grumpy") }));
  const back = openingReaction(grumpy);
  assert.equal(grumpy.cat.flip, true, "ご機嫌ななめの日は、そっぽを向いている");
  assert.equal(back.pop, "つーん");
  assert.equal(back.found, null, "ご機嫌ななめの日は、待っていたしぐさは見せない");
  const sleepy = createSession(save({ count: 4, day: dayFor("sleepy") }));
  assert.equal(openingReaction(sleepy).face, "sleep");
  const clingy = createSession(save({ count: 4, day: dayFor("clingy") }));
  assert.equal(openingReaction(clingy).spot, "front", "甘えたい日は、足もとまで来ている");
  for (const mood of ["sleepy", "playful", "clingy"]) {
    const shy = createSession(save({ count: 0, day: dayFor(mood, 0) }));
    assert.match(openingReaction(shy).text, /一度だけ見た/, "様子見の段階は、気分にかかわらず同じ");
  }
}

// なでる: 段階で反応が変わる。続けすぎると「今は、もういいらしい」（知らせるだけ・ごきげんは減らない・回数も使わない）。
// それでも続けると、するりと逃げて、ごきげんが少し下がる（2回まで。その後は知らんぷりで、もう下がらない）。
// ほかの操作か、てつこが自分で動くと戻る。関係は下がらない（来訪記録・なかよしに触らない）。
{
  const value = save({ count: 1 });
  const before = structuredClone(value);
  const session = createSession(value);
  session.maxTurns = 99; // なですぎの挙動だけを単独で確かめる
  assert.equal(petLimit(session), PET_REST_STREAK, "のんびりの日は4回目で「もういい」");
  const texts = [];
  for (let i = 0; i < PET_REST_STREAK; i += 1) texts.push(keep(act(session, "pet")).text);
  assert.match(texts[PET_REST_STREAK - 1], /もういいらしい/, "続けすぎると「今は、もういいらしい」");
  assert(!texts.slice(0, -1).some(text => /もういい/.test(text)));
  const joy = session.joy, turns = session.turns;
  assert.equal(session.turns, PET_REST_STREAK - 1, "「もういい」の知らせは、付き合ってくれる回数を使わない");
  const first = keep(act(session, "pet"));
  assert.equal(first.drop, DROP.first, "知らせの後も続けると、ごきげんが少し下がる");
  assert.equal(session.joy, joy - DROP.first);
  assert.equal(first.joy.gain, -DROP.first);
  assert.equal(session.turns, turns + 1, "下がった時は、回数を1つ使う");
  assert.equal(keep(act(session, "pet")).drop, DROP.again, "2回目は少し小さい");
  const floor = session.joy;
  const third = keep(act(session, "pet"));
  assert.equal(third.drop, 0);
  assert.equal(third.ignored, true, "同じ理由で下がるのは2回まで。その後は知らんぷり");
  assert.equal(session.joy, floor, "もう下がらない");
  assert.equal(session.drops, DROP.limit);
  assert.equal(session.lost, DROP.first + DROP.again);
  keep(act(session, "watch"));
  const again = keep(act(session, "pet"));
  assert.doesNotMatch(again.text, /もういい/, "ほかの操作をすれば戻る");
  assert(!again.warn && !again.drop && !again.ignored);
  for (let i = 0; i < PET_REST_STREAK; i += 1) keep(act(session, "pet"));
  session.autoTicks = 0; session.wish = { kind: "watch" };
  assert(!autonomous(session).quiet);
  assert.doesNotMatch(keep(act(session, "pet")).text, /もういい/, "てつこが自分で動いた後も、またなでられる");
  assert.equal(session.stage, 1, "嫌がっても段階は下がらない");
  assert.equal(session.bond, 0, "嫌がっても、なかよしは下がらない");
  assert.deepEqual(value, before, "モデルはセーブを書かない");
  // 続けてなでさせてくれる回数は、気分で変わる（甘えたい日は長く、遊びたい日・ご機嫌ななめの日は短い）。
  assert.deepEqual(PET_LIMIT, { calm: 4, sleepy: 4, playful: 3, clingy: 5, grumpy: 3 });
  for (const mood of ["sleepy", "playful", "clingy"]) {
    const moody = createSession(save({ count: 2, day: dayFor(mood) }));
    moody.maxTurns = 99;
    const seen = [];
    for (let i = 0; i < PET_LIMIT[mood]; i += 1) seen.push(keep(act(moody, "pet", { zone: ["head", "chin", "back"][i % 3] })));
    assert(seen.slice(0, -1).every(item => !item.warn && !item.drop), `${mood}: 回数までは嫌がらない`);
    assert.equal(seen.at(-1).warn, true, `${mood}: ${PET_LIMIT[mood]}回目で知らせる`);
  }
  // 気を許した段階で、ごきげんが良い時（ハート PHOTO_HEARTS 以上）のなでるは「すりすり」（⑤）。足りない時は、まだ。
  const close = createSession(save({ count: 5 }));
  assert.equal(keep(act(close, "pet")).found, null, "ごきげんが足りない時は、すりすりはまだ");
  const happy = createSession(save({ count: 5, record: { affection: 40 } }));
  happy.joy = PHOTO_HEARTS * 20;
  assert.equal(keep(act(happy, "pet")).found, "first_rub");
  const shy = createSession(save({ count: 0 }));
  shy.joy = 80;
  assert.equal(keep(act(shy, "pet")).found, null, "様子見の段階では、すりすりはまだ");
}

// なでる場所（§10）: 頭・あご・背中のどれかが今日のお気に入り（日によって変わる・同じ日は同じ）。見つけると喉が鳴り、ごきげんが多めにたまる。
// しっぽだけは触らせてくれない。1回目は、じろりと見て知らせるだけ（ごきげんは減らず、回数も使わない）。続けると少し下がる。
// 続けた回数には数えない。広い範囲で分け、一点の正解探しにしない。
{
  const days = Array.from({ length: 40 }, (_, index) => sweetZoneOf(index + 1));
  assert.deepEqual([...new Set(days)].sort(), [...SWEET_ZONES].sort(), "お気に入りは3か所とも出る");
  for (let day = 1; day <= 20; day += 1) assert.equal(sweetZoneOf(day), sweetZoneOf(day), "同じ日は同じ場所");
  assert(!SWEET_ZONES.includes("tail") && PET_ZONES.includes("tail"));
  for (const count of [0, 1, 2]) {
    const session = createSession(save({ count }));
    session.maxTurns = 99;
    const plain = SWEET_ZONES.find(zone => zone !== session.sweet);
    const dull = keep(act(session, "pet", { zone: plain }));
    const liked = keep(act(session, "pet", { zone: session.sweet }));
    assert.equal(dull.sweet, false);
    assert.equal(liked.sweet, true, `回数${count}: お気に入りの場所に気づく`);
    assert(liked.joy.care > 0 && dull.joy.care > 0, "どこをなでても、今回のごきげん手応えは少し上がる");
    assert.notEqual(liked.text, keep(act(session, "pet", { zone: session.sweet })).text, "2回目からは別の文");
    const joy = session.joy, care = session.care, streak = session.petStreak, turns = session.turns;
    const tail = keep(act(session, "pet", { zone: "tail" }));
    assert.match(tail.text, /しっぽ/);
    assert.equal(tail.warn, true, "1回目は、しぐさで知らせるだけ");
    assert.equal(tail.joy.gain, 0);
    assert.equal(tail.joy.care, 0);
    assert.equal(session.joy, joy, "1回目は、ごきげんは減らない");
    assert.equal(session.turns, turns, "知らせは、付き合ってくれる回数を使わない");
    assert.equal(session.care, care, "しっぽを触っても、手応えは増えない");
    assert.equal(session.petStreak, streak, "しっぽは、続けた回数に数えない");
    const second = keep(act(session, "pet", { zone: "tail" }));
    assert.equal(second.drop, DROP.first, "知らせの後も触ると、ごきげんが少し下がる");
    assert.equal(session.joy, Math.max(0, joy - DROP.first), "下がるのは少しだけ（0 より下にはならない）");
    assert.equal(session.turns, turns + 1);
    assert.equal(session.petStreak, streak, "しっぽは、続けた回数に数えない");
    keep(act(session, "pet", { zone: "tail" }));
    const numb = session.joy;
    assert.equal(keep(act(session, "pet", { zone: "tail" })).ignored, true, "3回目からは知らんぷりで、もう下がらない");
    assert.equal(session.joy, numb);
    assert.equal(keep(act(session, "pet", { zone: "nowhere" })).zone, "head", "知らない場所は頭として扱う");
  }
  // 画面の当たり: 座った絵は上から頭・あご、下の左がしっぽ、ほかは背中。丸くなった絵は右が頭。向きを変えた時は左右を入れ替える。
  assert.equal(petZoneAt(.5, .2), "head");
  assert.equal(petZoneAt(.5, .55), "chin");
  assert.equal(petZoneAt(.6, .8), "back");
  assert.equal(petZoneAt(.15, .85), "tail");
  assert.equal(petZoneAt(.85, .85, { flip: true }), "tail");
  assert.equal(petZoneAt(.15, .85, { flip: true }), "back");
  assert.equal(petZoneAt(.8, .7, { curled: true }), "head");
  assert.equal(petZoneAt(.2, .7, { curled: true }), "back");
  assert.equal(petZoneAt(NaN, NaN), "head");
  for (let x = 0; x <= 1; x += .05) for (let y = 0; y <= 1; y += .05) assert(PET_ZONES.includes(petZoneAt(x, y)), "枠のどこを触っても、どこかの場所になる");
}

// 猫じゃらし: 見る→狙う→前足（①）→飛びつく。飛びついた先にじゃらしがあれば捕まえ（段階0は押さえてすぐ離す、1以上は抱える＝②）、
// 引いていれば空振り。5回振ったら必ず捕まえる（逃がし続ける勝負にしない）。空振りは2回まで続き、その次は必ず捕まえる。
{
  const shy = createSession(save({ count: 0 }));
  assert.equal(canAct(shy, "catch"), false, "振る前は捕まえられない");
  assert.equal(canAct(shy, "miss"), false, "振る前は空振りもない");
  const swings = [1, 2, 3, 4, 5].map(() => keep(act(shy, "play")));
  assert.deepEqual(swings.map(item => item.kind), ["play", "play", "play", "play", "catch"]);
  assert.equal(PLAY_PAW, 3);
  assert.equal(swings[2].found, "first_paw");
  assert.equal(swings[3].found, null, "同じしぐさは一度だけ記録");
  assert(swings.every(item => !item.pounce), "様子見の段階は飛びつかない（その場で前足を出す）");
  assert.equal(swings[4].found, null, "様子見の段階は押さえてすぐ離す（抱えるのはまだ）");
  assert.equal(shy.swings, 0, "捕まえたら、じゃらしは手元へ戻る");
  const friend = createSession(save({ count: 1 }));
  keep(act(friend, "play"));
  const hold = keep(act(friend, "catch"));
  assert.equal(hold.kind, "catch");
  assert.equal(hold.found, "hug_toy");
  const auto = createSession(save({ count: 3 }));
  const run = Array.from({ length: PLAY_AUTO_CATCH - 1 }, () => keep(act(auto, "play")));
  assert.deepEqual(run.map(item => !!item.pounce), [false, false, false, true], "前足の次のひと振りで飛びつく");
  assert.equal(keep(act(auto, "play")).found, "hug_toy", "5回目は必ず捕まえて抱える");
  // 空振り: 飛びついた先にじゃらしが無かった。てつこの負けではなく遊びの一コマで、ごきげん手応えは上がる。
  const dodge = createSession(save({ count: 2 }));
  for (let i = 0; i < PLAY_PAW + 1; i += 1) keep(act(dodge, "play"));
  const care = dodge.care;
  const first = keep(act(dodge, "miss"));
  assert.equal(first.kind, "miss");
  assert.match(first.text, /空振り/);
  assert(dodge.care > care, "空振りでも、ごきげん手応えは上がる");
  assert.equal(keep(act(dodge, "play")).pounce, true, "空振りの後は、もう一度飛びつく");
  assert.notEqual(keep(act(dodge, "miss")).text, first.text, "2回目の空振りは別の文");
  assert.equal(keep(act(dodge, "play")).kind, "catch", "空振りが2回続いたら、次は必ず捕まえる");
  assert.equal(dodge.swings, 0);
  assert.equal(dodge.misses, 0);
}

// 眠い日は、じゃらしに乗ってこない: 1回目はあくびで知らせるだけ。続けると背中を向けて、ごきげんが少し下がる。
// 振ったことにならないので、飛びつき・捕まえるには進まない。嫌がる操作は、おねだりにも手がかりにも出さない。
{
  assert.deepEqual(MOOD_DISLIKE, { sleepy: "play", playful: "brush" });
  const session = createSession(save({ count: 3, day: dayFor("sleepy") }));
  assert.equal(dislikes(session, "play"), true);
  assert.equal(dislikes(session, "pet"), false);
  const joy = session.joy;
  const yawn = keep(act(session, "play"));
  assert.equal(yawn.warn, true);
  assert.match(yawn.text, /あくび/);
  assert.equal(session.joy, joy);
  assert.equal(session.turns, 0, "知らせは回数を使わない");
  assert.equal(session.swings, 0, "振ったことにならない");
  assert.equal(canAct(session, "catch"), false);
  const sulk = keep(act(session, "play"));
  assert.equal(sulk.drop, DROP.first);
  assert.equal(session.joy, joy - DROP.first);
  assert.equal(sulk.found, null, "嫌がっている時は、しぐさを見つけない");
  assert.equal(discoveryGuide(session).kind === "play", false, "眠い日は、じゃらしを手がかりにしない");
  for (let tick = 0; tick < 40; tick += 1) {
    const reaction = autonomous(session);
    if (reaction.wish) assert.notEqual(reaction.wish.kind, "play", "眠い日は、じゃらしをねだらない");
  }
}

// ブラシ: ブラシの会話を読んだ後（段階1以上）。1回目でうっとり（③）。採点しない。
// ごきげんが良い時（ハート PHOTO_HEARTS 以上）は、1回おきにまたうっとりする（写真に残せる）。
{
  const shy = createSession(save({ count: 0 }));
  assert.equal(canAct(shy, "brush"), false);
  assert.equal(act(shy, "brush"), null, "できない操作は何も変えない");
  assert.equal(shy.meaningful, false);
  const friend = createSession(save({ count: 1 }));
  const bliss = keep(act(friend, "brush"));
  assert.equal(bliss.found, "brush_bliss");
  assert(keep(act(friend, "brush")).text.length > 0, "2回目以降も反応がある");
  assert.equal(keep(act(friend, "brush")).moment, null, "ごきげんが足りない時は、うっとりは1回目だけ");
  const happy = createSession(save({ count: 1, record: { affection: 40 } }));
  happy.joy = PHOTO_HEARTS * 20;
  keep(act(happy, "brush")); keep(act(happy, "brush"));
  assert.equal(keep(act(happy, "brush")).moment, "brush_bliss", "ごきげんが良い時は、またうっとりする");
  // 遊びたい日は、じっとしていられない: 1回目は前足で払って知らせるだけ。続けると逃げて、ごきげんが少し下がる。
  const lively = createSession(save({ count: 3, day: dayFor("playful") }));
  const joy = lively.joy;
  const swat = keep(act(lively, "brush"));
  assert.equal(swat.warn, true);
  assert.equal(swat.found, null);
  assert.equal(lively.brushes, 0, "嫌がった時は、かけたことにならない");
  assert.equal(lively.joy, joy);
  assert.equal(keep(act(lively, "brush")).drop, DROP.first);
  assert.equal(lively.joy, joy - DROP.first);
  assert.equal(discoveryGuide(lively).kind === "brush", false, "遊びたい日は、ブラシを手がかりにしない");
}

// ご機嫌ななめの日: 機嫌が直るまで（ハート TOUCH_HEARTS）は、なでる・ブラシを嫌がる。おやつ・じゃらし・そばで待つ、で直る。
// 直ったら、てつこのほうから一度だけ知らせる。その後は、いつもどおり触れる。
{
  const session = createSession(save({ count: 4, day: dayFor("grumpy") }));
  session.maxTurns = 99;
  assert.equal(session.joy, 0, "ご機嫌ななめの日は、ハートが空から（なかよしが無い時）");
  assert.equal(sulky(session), true);
  assert(dislikes(session, "pet") && dislikes(session, "brush") && !dislikes(session, "play") && !dislikes(session, "treat"));
  const tap = keep(act(session, "pet"));
  assert.equal(tap.warn, true, "1回目は、しっぽで床を打って知らせるだけ");
  assert.equal(session.joy, 0);
  assert.equal(keep(act(session, "brush")).drop, DROP.first, "なでる・ブラシは同じ理由（触る）なので、2回目から下がる");
  assert.equal(session.joy, 0, "空より下にはならない");
  for (let tick = 0; tick < 30; tick += 1) {
    const reaction = autonomous(session);
    assert(!reaction.wish, "機嫌が直るまで、おねだりはしない");
    assert(!["mew", "poke", "come"].includes(reaction.id), "機嫌が直るまで、寄ってこない");
    if (reaction.watched) break;
  }
  // おやつ・見守る（気分に合う＝+1）・じゃらしで、機嫌が直る。
  const treat = keep(act(session, "treat"));
  assert.equal(treat.joy.gain, (JOY.treat + 1) * JOY_UNIT, "ご機嫌ななめの日は、おやつが効く");
  while (sulky(session)) { keep(act(session, "play")); if (session.swings === 0) break; }
  if (sulky(session)) keep(act(session, "watch"));
  assert.equal(sulky(session), false, `機嫌が直った（ごきげん ${session.joy}）`);
  let thaw = null;
  for (let tick = 0; tick < 6 && !thaw; tick += 1) { const reaction = autonomous(session); if (reaction.thaw) thaw = keep(reaction); }
  assert(thaw, "機嫌が直ったら、てつこのほうから知らせる");
  assert.equal(session.thawed, true);
  for (let tick = 0; tick < 12; tick += 1) assert(!autonomous(session).thaw, "知らせるのは一度だけ");
  const pet = keep(act(session, "pet"));
  assert(!pet.warn && !pet.drop && !pet.ignored && pet.joy.gain > 0, "直った後は、なでられる");
  // 様子見の段階には、ご機嫌ななめの日が無い。
  assert.equal(createSession(save({ count: 0, day: dayFor("grumpy") })).mood === "grumpy", false);
}

// おやつ: ゲーム内の1日に1回。同じ日の2回目は押せない。翌日はまた出せる。なくても関係は進む。
{
  const value = save({ count: 2, day: 50 });
  const session = createSession(value);
  const treat = keep(act(session, "treat"));
  assert(treat.steps.length >= 2, "匂いを確かめる→食べる→顔を洗う");
  assert.equal(canAct(session, "treat"), false);
  assert.equal(act(session, "treat"), null);
  assert(settleTetsukoTime(value, { ...sessionResult(session), visitKey: "3:50:1:2" }).committed);
  assert.equal(value.flags[TETSUKO_TIME_FLAG].treatDay, 50);
  assert.equal(canAct(createSession(value), "treat"), false, "同じ日に入り直しても、今日はもうあげた");
  value.day = 51;
  assert.equal(canAct(createSession(value), "treat"), true, "翌日はまた出せる");
}

// 気分によっておやつの好みが違う。どちらも同じ一日一回で、おねだりに応えられる。
for (const [mood, favorite] of [["clingy", "sasami"], ["grumpy", "kibble"]]) {
  for (const treat of ["kibble", "sasami"]) {
    const session = createSession(save({ count: 5, day: dayFor(mood) }));
    session.wish = { kind: "treat" };
    const reaction = keep(act(session, "treat", { treat }));
    assert.match(reaction.steps[0].text, treat === "sasami" ? /ささみ/ : /カリカリ/);
    assert.equal(reaction.steps[2].pop, treat === "sasami" ? "はむっ" : "かりかり");
    assert(reaction.granted);
    assert.equal(reaction.joy.gain, (JOY.treat + Number(treat === favorite) + JOY.wish) * JOY_UNIT);
    assert.equal(session.turns, 1);
    assert.equal(act(session, "treat", { treat: treat === "sasami" ? "kibble" : "sasami" }), null);
    assert.equal(session.yard.record.foodDay, null, "てつこのおやつと来客用の置きごはんは別");
  }
}

// 見守る: 1回目は前足をそろえる（⑧）。気を許した段階で、ごきげんが良い時（ハート RARE_HEARTS 以上）は膝に乗ってくる（⑩・ムカイさんの小声）。
// ごきげんが足りない日は、膝に前足をかけて、やめる（もう少しで乗ってくる、の合図を一度だけ）。
{
  const session = createSession(save({ count: 0 }));
  const first = keep(act(session, "watch"));
  assert.equal(first.found, "paws_together");
  assert.equal(session.meaningful, true, "見守る1回だけでも意味のあるふれあい");
  assert(keep(act(session, "watch")).text.length > 0, "2回目以降も何か起きる");
  const close = createSession(save({ count: 4 }));
  assert.equal(lapReady(close), false);
  keep(act(close, "watch"));
  const tease = keep(act(close, "watch"));
  assert.match(tease.text, /やめた/, "ごきげんが足りない日は、膝に前足をかけて、やめる");
  assert(!close.found.includes("lap_nap"));
  assert.doesNotMatch(keep(act(close, "watch")).text, /やめた/, "合図は一度だけ");
  const lap = createSession(save({ count: 4, record: { affection: 40 } }));
  lap.joy = RARE_HEARTS * 20;
  assert.equal(lapReady(lap), true);
  const on = keep(act(lap, "watch"));
  assert.equal(on.found, "lap_nap", "気を許して、ごきげんが良ければ膝に乗ってくる");
  assert.equal(lap.cat.pose, "lap");
  assert.equal(on.face, "smile", "乗ってきた時は起きている（一枚絵 lap_sit）");
  assert(canAct(lap, "pet") && canAct(lap, "play"), "膝に乗られても、ほかの操作ができる（操作不能にしない）");
  lap.careBy.watch = CARE_CAP.watch; // 見守る手応えは、もう入らない（ハートが5つそろって切り上げにならないように）
  assert.equal(keep(act(lap, "watch")).face, "sleep", "そのまま見守ると寝る（一枚絵 lap_nap）");
  assert.equal(keep(act(lap, "pet")).face, "smile", "膝の上でなでると、起きて喉を鳴らす");
  const friend = createSession(save({ count: 2 }));
  friend.joy = 100 - 1;
  assert.equal(lapReady(friend), false, "待ってくれる段階までは、ごきげんが良くても膝には乗らない");
}

// 小物: 3枠に置く。解放は段階と面識で増え、減らない。同じ物は一か所だけ。
{
  const ids = (stage, met) => unlockedProps(stage, met).map(prop => prop.id);
  assert.deepEqual(ids(0, true), ["box", "ball"]);
  assert.deepEqual(ids(1, true), ["box", "ball", "cushion"]);
  assert.deepEqual(ids(2, false), ["box", "ball", "cushion", "scratcher"], "トンネルはましろちゃんを知ってから");
  assert.deepEqual(ids(2, true), ["box", "ball", "cushion", "scratcher", "tunnel"]);
  assert.deepEqual(ids(3, true), PROPS.map(prop => prop.id));
  const session = createSession(save({ count: 0 }));
  assert.deepEqual(session.newProps, ["box", "ball"], "初めての訪問で、箱とボールが使える");
  assert.equal(placeProp(session, "bench", "cushion"), false, "まだ借りていない物は置けない");
  assert.equal(placeProp(session, "bench", "ball"), false, "ボールは床だけ");
  assert.equal(placeProp(session, "bench", "box"), false, "大きな箱をベンチに重ねない");
  assert(placeProp(session, "floor", "box"), "別の枠へ置けば移る");
  assert.deepEqual(session.props, { bench: null, floor: "box", bed: null });
  assert(placeProp(session, "floor", null));
  assert.deepEqual(session.props, { bench: null, floor: null, bed: null });
  assert.equal(session.meaningful, false, "もようがえだけでは確定しない");
  assert.deepEqual(createSession(save({ count: 1 })).newProps, ["cushion"], "ブラシの会話の日に、座布団を借りる");
  assert.deepEqual(createSession(save({ count: 2 })).newProps, ["scratcher", "tunnel"], "待っていた日に、爪とぎとトンネル");
  assert.deepEqual(createSession(save({ count: 3 })).newProps, ["bed", "cage"], "すり寄ってきた日に、猫ベッドとケージ");
  assert.deepEqual(createSession(save({ count: 6 })).newProps, [], "その後は増えない");
  for (const prop of PROPS) for (const slot of prop.slots) assert(SLOTS.includes(slot));
}

// #3794: 大物の重ね置きを離しても確定しない。乗っている座布団を動かすと足元は床へ戻る。
{
  const session = createSession(save({ count: 4 }));
  assert(placeProp(session, "floor", "tunnel"));
  const before = { ...session.props };
  assert.equal(canPlaceProp(session, "bed", "box"), false);
  assert.equal(placeProp(session, "bed", "box"), false);
  assert.deepEqual(session.props, before, "無効なドロップでは元の配置を保つ");
  assert.equal(canPlaceProp(session, "bench", "box"), false);
  assert(placeProp(session, "bench", "cushion"));
  session.cat = { ...session.cat, inside: "cushion", spot: "bench", pose: "curl" };
  assert(placeProp(session, "bed", "cushion"));
  assert.equal(session.cat.inside, null, "乗っていた物を動かしたら猫を降ろす");
  assert.equal(session.cat.spot, "floor", "足元は床へ戻す");
  assert.equal(session.cat.pose, "sit");
  assert.deepEqual(session.props, { bench: null, floor: "tunnel", bed: "cushion" });
  const record = readTetsukoRecord(save({ record: { props: { bench: "box", floor: "tunnel", bed: "box" } } }));
  assert.deepEqual(record.props, { bench: null, floor: "tunnel", bed: null }, "旧記録の不正な積み重ねも正規化する");
}

// #5382 ケージは寝床の選択肢。置いたままでも、出入りとふれあいは自由。
{
  const value = save({ count: 4 });
  const session = createSession(value, { visitKey: tetsukoVisitKey(value) });
  assert.equal(placeProp(createSession(save({ count: 2 })), "bed", "cage"), false);
  for (const slot of ["bench", "floor"]) assert.equal(placeProp(session, slot, "cage"), false);
  assert(placeProp(session, "bed", "cage"));
  for (const prop of ["box", "tunnel"]) assert.equal(canPlaceProp(session, "floor", prop), false);
  assert.equal(keep(autonomous(session)).id, "cage_in");
  assert.equal(session.cat.inside, "cage");
  assert.equal(session.meaningful, false);
  assert.equal(keep(invite(session, "cage")).pose, "cage-press");
  assert.equal(keep(invite(session, "cage")).art, "loaf");
  assert.equal(session.cat.inside, "cage");
  assert(canAct(session, "pet") && canAct(session, "play"));
  keep(act(session, "pet"));
  assert.equal(session.cat.inside, null);
  assert(settleTetsukoTime(value, sessionResult(session)).committed);
  const loaded = createSession(JSON.parse(JSON.stringify(value)));
  assert.equal(loaded.props.bed, "cage");
  assert.equal(keep(invite(loaded, "cage")).id, "cage_in");
  assert(placeProp(loaded, "bed", null));
  assert.equal(loaded.cat.inside, null);
  assert.equal(invite(loaded, "cage"), null);
}

// 前から置いてあるケージ。日によっては既に中にいて、誘わなくても出入り・頬寄せ・昼寝をする。
{
  const poses = new Set(), actions = new Set();
  for (let day = 30; day < 80; day++) {
    const value = save({ count: 5, day, record: { props: { bed: "cage" } } });
    const session = createSession(value);
    assert.deepEqual(keep(openingReaction(session)), openingReaction(createSession(value)));
    poses.add(session.cat.inside ? session.cat.pose : "outside");
    for (let i = 0; i < 24; i++) {
      const before = session.cat.inside;
      const reaction = keep(autonomous(session));
      if (reaction.id === "cage_press" || reaction.id === "cage_sleep") assert.equal(before, "cage");
      if (session.cat.inside === "cage") actions.add(reaction.id);
      else if (before === "cage") actions.add("exit");
    }
  }
  assert.deepEqual(poses, new Set(["outside", "sit", "curl"]));
  for (const id of ["cage_in", "cage_press", "cage_sleep", "exit"]) assert(actions.has(id), id);
}

// 自律行動: 1回おきに待機を挟み、直前と同じ行動は引かない。置いた物を使う。未発見を優先する。
{
  for (const day of [3, 17, 40, 77]) {
    const session = createSession(save({ count: 2, day }));
    placeProp(session, "floor", "box");
    const picks = [];
    for (let i = 0; i < 24; i += 1) picks.push(keep(autonomous(session)));
    for (let i = 1; i < picks.length; i += 2) assert.equal(picks[i].quiet, true, "1回おきに落ち着く");
    const acts = picks.filter(pick => !pick.quiet).map(pick => pick.id);
    for (let i = 1; i < acts.length; i += 1) assert.notEqual(acts[i], acts[i - 1], "同じ行動を続けて引かない");
    assert(session.found.includes("box_peek"), `day ${day}: 箱を置くと、数回のうちに箱から顔だけ出す`);
    assert(acts.some(id => id === "box_in" || id === "box_peek"), "置いた物を使う");
    assert.equal(session.meaningful, true, "しぐさを見届けたら、見守ったのと同じ");
  }
  const quiet = createSession(save({ count: 0 }));
  assert.equal(autonomous(quiet).quiet, undefined);
  assert.equal(quiet.meaningful, false, "何も見つけなければ、眺めていただけでは確定しない");
  const s = createSession(save());
  for (let i = 0; i < 6; i += 1) {
    const delay = autoDelay(s);
    assert(delay >= AUTO_DELAY.min && delay <= AUTO_DELAY.max);
  }
  assert.equal(autoDelay(s, { reduced: true }), AUTO_DELAY.reduced);
}

// おねだり（§10）: てつこのほうから「これがいい」を見せる。最初の拍で出て、応えると多めにごきげんがたまる。
// 応えなくても損はなく、しばらくすると忘れる（ごきげんも段階も減らない）。寝ている・膝の上では出さない。
{
  const KINDS = ["pet", "play", "brush", "treat", "watch", "decor"];
  for (const count of [0, 1, 2, 4]) for (const day of [3, 8, 21, 40]) {
    const session = createSession(save({ count, day }));
    keep(openingReaction(session));
    const asleep = session.cat.face === "sleep";
    const first = keep(autonomous(session));
    if (asleep) { assert.notEqual(first.id, "ask", "寝ている間は、おねだりしない"); continue; }
    assert.equal(first.id, "ask", `回数${count}・${day}日目: 最初の拍で、してほしいことを見せる`);
    assert(KINDS.includes(first.wish.kind));
    assert.deepEqual(session.wish, first.wish);
    assert.equal(session.meaningful, false, "おねだりを見ただけでは確定しない");
    if (count === 0) assert.notEqual(first.wish.kind, "pet", "様子見の段階は、なでてとは言わない");
    if (first.wish.kind === "brush") assert(canAct(session, "brush"), "使えない道具はねだらない");
    // 応えない: 何拍かすると忘れる。ごきげんは減らない。
    const joy = session.joy;
    let forgot = false;
    for (let i = 0; i < (WISH_PATIENCE + 2) * 2 && !forgot; i += 1) forgot = !!autonomous(session).forgot;
    assert(forgot, "応えないと、そのうち忘れる");
    assert.equal(session.wish, null);
    assert(session.joy >= joy, "忘れても、ごきげんは減らない");
    assert.equal(session.stage, sessionStage(count), "段階も変わらない");
  }
  // 応える: じゃらしのおねだりは、振る・捕まえる・空振りのどれでも。応えた分だけ多くたまる。
  const eager = createSession(save({ count: 2, day: 9 }));
  eager.wish = { kind: "play", prop: null, moment: null };
  const granted = keep(act(eager, "play"));
  assert.equal(granted.granted, true);
  assert.equal(granted.joy.care, JOY.look + JOY.wish);
  assert.equal(eager.wish, null);
  assert.equal(keep(act(eager, "play")).granted, false, "同じおねだりは一度だけ");
  const other = createSession(save({ count: 2, day: 9 }));
  other.wish = { kind: "brush", prop: null, moment: null };
  assert.equal(keep(act(other, "pet")).granted, false, "別の遊びをしても叱られない（おねだりは残る）");
  assert.equal(other.wish.kind, "brush");
  // 物のおねだりは、置いた物をてつこが使った時に応えたことになる。
  const decor = createSession(save({ count: 0, day: 9 }));
  decor.wish = { kind: "decor", prop: "box", moment: "box_peek" };
  placeProp(decor, "floor", "box");
  assert.equal(keep(autonomous(decor)).granted, true, "箱を置くと、のぞきに来て喜ぶ");
  // 見つけたばかりのしぐさを保っている間（写真を撮れる間）も、姿を変えずにおねだりだけ出す。
  const held = createSession(save({ count: 4, day: 9, record: { affection: 40 } }));
  held.joy = PHOTO_HEARTS * 20;
  keep(act(held, "pet"));
  const pose = structuredClone(held.cat);
  const ask = keep(autonomous(held, { holding: true }));
  assert.equal(ask.id, "ask");
  assert.deepEqual(held.cat, pose, "姿は変えない");
  assert.equal(held.moment, "first_rub", "写真に撮れるしぐさのまま");
  assert.equal(autonomous(held, { holding: true }).quiet, true);
  assert.equal(autonomous(held, { holding: true }).quiet, true, "保っている間は、ほかの行動をしない");
  // 手帳の「このしぐさを探す」: 次のおねだりが、そのしぐさの手がかりになる。
  const seeker = createSession(save({ count: 0, day: 9 }));
  seekMoment(seeker, "ball_watch");
  const want = keep(autonomous(seeker));
  assert.equal(want.id, "ask");
  assert.deepEqual([want.wish.kind, want.wish.prop, want.wish.moment], ["decor", "ball", "ball_watch"]);
  // 手帳で選んだ小物のしぐさ。新しく置いた時は無料、すでに置いて見守る時は1回だけ使う。
  for (const [id, props] of [
    ["ball_watch", { floor: "ball" }], ["box_peek", { floor: "box" }], ["odd_sleep", { bench: "cushion" }],
    ["box_over_bed", { bed: "bed", floor: "box" }], ["box_over_bed", { floor: "box", bed: "bed" }],
  ]) {
    for (const placed of [false, true]) {
      const session = createSession(save({ count: 4, record: { props: placed ? props : {} } }));
      seekMoment(session, id);
      const asked = keep(autonomous(session));
      assert.equal(asked.wish.moment, id);
      if (!placed) for (const [slot, prop] of Object.entries(props)) assert(placeProp(session, slot, prop));
      const seen = keep(placed ? act(session, "watch") : autonomous(session));
      assert.equal(seen.granted, true, id);
      assert.equal(seen.found, id);
      assert.equal(session.focus, null);
      assert.equal(session.turns, placed ? 1 : 0);
      assert.equal(sessionResult(session).meaningful, true);
      assert.deepEqual(sessionResult(session).newFound, [id]);
    }
  }
}

// 触らずに眺めている（§10）: 隣で見守ったことになる（操作と同じ扱い。「そっと見守る」のボタンは無い）。
{
  assert(WATCH_IDLE_MS >= 5000 && WATCH_IDLE_MS <= 10000, "見守ったことになるまでの長さは数秒");
  const session = createSession(save({ count: 0, day: 9 }));
  session.wish = { kind: "play", prop: null, moment: null };
  const seen = keep(autonomous(session, { idle: true }));
  assert.equal(seen.watched, true);
  assert.equal(seen.found, "paws_together", "隣にいるだけで、前足をそろえる（⑧）");
  assert.equal(session.meaningful, true);
  assert.equal(session.wish.kind, "play", "見守っただけでは、じゃらしのおねだりは消えない");
  assert.equal(autonomous(session, { idle: true }).quiet, true);
  assert.notEqual(autonomous(session, { idle: true }).watched, true, "毎回は見守りにならない（合間に、てつこが自分で動く）");
  // 眺めているだけで回数だけが減っていくことは無い: 見守る手応えがいっぱいになったら、もう「見守った」ことにしない（膝に乗ってくる時を除く）。
  const idle = createSession(save({ count: 0, day: 9 }));
  for (let i = 0; i < 80 && !idle.ended; i += 1) autonomous(idle, { idle: true });
  assert.equal(idle.careBy.watch, CARE_CAP.watch);
  assert(idle.turns <= CARE_CAP.watch / JOY.watch, `眺めているだけで使う回数は、見守る手応えの分まで（${idle.turns}）`);
  assert.equal(idle.ended, false, "眺めているだけで、勝手に切り上げにならない");
  // 気を許した段階で、ごきげんが良ければ、眺めているうちに膝に乗ってくる（⑩）。膝の上では、しばらくそのまま寝ている。
  const close = createSession(save({ count: 5, day: 9, record: { affection: 40 } }));
  close.joy = RARE_HEARTS * 20; close.careBy.watch = CARE_CAP.watch;
  for (let i = 0; i < 40 && !close.found.includes("lap_nap"); i += 1) keep(autonomous(close, { idle: true }));
  assert(close.found.includes("lap_nap"), "眺めているだけで、そのうち膝で寝る");
  assert.equal(close.cat.pose, "lap");
  const naps = Array.from({ length: 6 }, () => autonomous(close, { idle: true })).filter(item => !item.quiet);
  assert(naps.length >= 3 && naps.every(item => close.cat.pose === "lap" && /膝/.test(item.text)), "膝に乗ったら、すぐには降りない");
  for (let i = 1; i < naps.length; i += 1) assert.notEqual(naps[i].id, naps[i - 1].id);
}

// ごきげん（その日のハート）と、なかよし（来訪をまたぐ肉球）: docs/spec/tetsuko_time.md §12（2026-11-27）。
// ・ハートは来るたびに JOY_START 付近から始まり、ふれあいで上がり、嫌がることを続けると少し下がる。保存しない。
// ・ハートの枠は、なかよしの段で3つ→4つ→5つ。枠がいっぱいになると、とっておきを見せる（切り上げにはしない。回数が残っていれば続けられる）。
// ・付き合ってくれる回数（maxTurns）を使い切ると「今日はこれぐらいにしておこう。」と切り上げる。
// ・帰る時のハートの数だけ、なかよし（_tetsuko_time.affection）が伸びる（BOND_GAIN。0でも少し伸びる・減らない）。
// ・同じ日の2回目は tetsukoPlayedToday でブロックし、settleTetsukoTime も二重確定させない。
// bestVisit: 嫌がる操作を避け、いろいろなお世話をして、おねだりに応える遊び方。ハートの枠がいっぱいになった所（とっておきの手前）で止める。
function bestVisit(session) {
  const over = () => session.ended || session.peakReady || session.joy >= session.joyMax;
  let last = session.joy;
  const seen = reaction => {
    if (!reaction) return;
    keep(reaction);
    assert(session.joy >= last, "嫌がることをしなければ、ごきげんは減らない");
    if (!reaction.quiet && reaction.joy) assert.equal(reaction.joy.value, session.joy);
    last = session.joy;
  };
  const run = (kind, opts) => { if (!over() && canAct(session, kind) && !dislikes(session, kind)) seen(act(session, kind, opts)); };
  seen(openingReaction(session));
  run("treat");
  for (let i = 0; i < 5 && !dislikes(session, "play") && (i === 0 || session.swings > 0); i += 1) run("play");
  run("brush");
  run("pet", { zone: session.sweet });
  if (!over()) { placeProp(session, "floor", "ball"); seen(invite(session, "ball")); }
  if (!over()) seen(invite(session, "ball"));
  run("watch");
  run("brush");
  for (let i = 0; i < 16 && !over(); i += 1) {
    const wish = session.wish;
    if (wish && wish.kind !== "decor" && canAct(session, wish.kind)) run(wish.kind, { zone: session.sweet });
    seen(autonomous(session, { idle: i % 3 === 0 }));
  }
}
{
  assert.equal(JOY_MAX % JOY_HEARTS, 0);
  assert.equal(JOY_MAX / VISIT_JOY, 10, "なかよしは、いちばん早くて10回（1回の上限は満タンの1/10）");
  assert.equal(BOND_STEP * 5, JOY_MAX, "肉球5つで満タン");
  assert.equal(BOND_GAIN.length, JOY_HEARTS + 1);
  assert.equal(BOND_GAIN.at(-1), VISIT_JOY, "ハート5つで帰った日が、1回の上限");
  assert(BOND_GAIN[0] > 0, "ふれあって帰れば、ハートが0でも少しは仲良くなる");
  for (let hearts = 1; hearts <= JOY_HEARTS; hearts += 1) assert(BOND_GAIN[hearts] > BOND_GAIN[hearts - 1], "ハートが多いほど、なかよしが伸びる");
  for (const key of Object.keys(JOY)) assert(CARE[key] && (CARE_CAP[CARE[key]] || key === "auto"), `${key} は、どのお世話かが決まっている`);
  assert.equal(JOY.auto, 0, "画面を開けておくだけ（てつこが自分で動くだけ）では溜まらない");
  assert(JOY.treat > JOY.pet && JOY.bliss > JOY.pet && JOY.catch > JOY.pet, "おやつ・ブラシ・じゃらしは、ふつうになでるより多く溜まる");
  assert(VISIT_TURNS.sleepy < VISIT_TURNS.calm, "眠そうな日は早めに切り上げやすい");
  const heartStep = JOY_MAX / JOY_HEARTS;
  assert(Object.values(CARE_CAP).every(cap => cap * JOY_UNIT < 3 * heartStep - JOY_START), "どのお世話も、一種類だけではハートの枠（最初の3つ）を満たせない");
  const dock = (CARE_CAP.pet + CARE_CAP.play + CARE_CAP.brush + CARE_CAP.treat) * JOY_UNIT;
  assert(JOY_START + 2 * JOY_START_PER_LEVEL + dock < JOY_MAX, "手元の道具を一通り使うだけでは、5つには届かない（おねだり・小物・見守るが要る）");
  assert(Object.values(CARE_CAP).reduce((sum, cap) => sum + cap, 0) * JOY_UNIT > JOY_MAX, "いろいろ組み合わせれば5つに届く");
  assert(DROP.again <= DROP.first && DROP.first <= heartStep / 2, "嫌がって下がるのは、ハート半分まで");
  assert(DROP.limit * DROP.first < 2 * heartStep, "同じ理由で下がるのは、合わせてハート1つ分ほどまで");
  // ハートの枠と、来た時のごきげん・付き合ってくれる回数は、なかよしの段で増える。
  assert.deepEqual([0, 1, 2, 3, 4, 5].map(level => createSession(save({ count: 5, record: { affection: level * BOND_STEP } })).heartCap), [3, 4, 5, 5, 5, 5]);
  assert.deepEqual([0, 19, 20, 59, 60, 100, 999].map(bondLevel), [0, 0, 1, 2, 3, 5, 5]);
  const fresh = createSession(save({ count: 5 }));
  assert.equal(fresh.joy, JOY_START, "なかよしが無い時は、ハート半分から");
  assert.equal(fresh.maxTurns, VISIT_TURNS.calm);
  const friend = createSession(save({ count: 5, record: { affection: 85 } }));
  assert.equal(friend.joy, JOY_START + 4 * JOY_START_PER_LEVEL, "なかよしの段の分だけ、来た時のごきげんが高い");
  assert.equal(friend.maxTurns, VISIT_TURNS.calm + BOND_TURN_LEVELS.length, "なかよしが2段・4段で、付き合ってくれる回数が1回ずつ増える");
  assert.equal(createSession(save({ count: 5, record: { affection: 45 } })).maxTurns, VISIT_TURNS.calm + 1);
  assert(createSession(save({ count: 5, day: dayFor("clingy") })).joy > fresh.joy, "甘えたい日は、少し高い所から");
  assert(createSession(save({ count: 5, day: dayFor("grumpy"), record: { affection: 45 } })).joy < createSession(save({ count: 5, record: { affection: 45 } })).joy, "ご機嫌ななめの日は、低い所から");
  assert.equal(createSession(save({ count: 5, day: dayFor("sleepy") })).maxTurns, VISIT_TURNS.sleepy);

  for (const count of [0, 1, 2, 5]) {
    const value = save({ count });
    const day = value.day;
    const before = structuredClone(value);
    const session = createSession(value, { visitKey: tetsukoVisitKey(value) });
    assert.equal(session.bond, 0, "旧い記録（affection が無い）は、なかよし 0 から");
    assert.equal(session.heartCap, 3, "なかよしが0段の時、ハートの枠は3つ");
    assert.equal(peakReaction(session), null, "たまる前は、とっておきは出ない");
    bestVisit(session);
    assert.equal(session.joy, 3 * heartStep, `回数${count}: ハートの枠がいっぱいになる（${session.turns}/${session.maxTurns}回）。枠より上には溜まらない`);
    assert.equal(joyHearts(session), 3);
    assert(Object.entries(session.careBy).every(([kind, got]) => got <= CARE_CAP[kind]), "お世話の種類ごとの上限を超えない");
    assert(session.peakReady, "枠がいっぱいで、とっておき");
    assert.equal(session.ended, false, "とっておきでは切り上げない（回数が残っていれば続けられる）");
    const peak = keep(peakReaction(session));
    assert.equal(peak.peak, true);
    assert.equal(peak.peaks, 1);
    assert.doesNotMatch(peak.text, /今日はこれぐらい/, "とっておきは切り上げの合図ではない");
    assert.equal(session.joy, 3 * heartStep, "とっておきの後も、ハートはそのまま");
    assert.equal(peakReaction(session), null, "とっておきは1回の来訪に一度だけ");
    if (session.stage >= 3) {
      assert.equal(peak.moment, "first_rub", "気を許した段階のとっておきは、写真に撮れるしぐさ");
      assert(canPhoto(session), "ごきげんが良い間は、撮らせてくれる");
    }
    assert(canAct(session, "pet"), "とっておきの後も、回数が残っていれば続けられる");
    // 付き合ってくれる回数を使い切ると、切り上げて終わる（その後は続けられない）。
    for (let i = 0; i < 40 && !session.ended; i += 1) keep(act(session, "watch"));
    assert.equal(session.ended, true);
    assert.equal(session.endReason, "turns");
    assert.equal(session.turns, session.maxTurns);
    assert.equal(session.joy, 3 * heartStep, "嫌がることをしなければ、ハートはそのまま");
    assert.equal(canAct(session, "pet"), false, "切り上げの後にだらだら続けられない");
    assert.equal(act(session, "pet"), null, "切り上げ後は主操作を受け付けない");
    const end = keep(wrapUpReaction(session));
    assert.match(end.text, /今日はこれぐらいにしておこう。$/);
    assert.equal(end.moment === "see_off", session.stage >= 3, "気を許した段階で、ごきげんが良ければ、戸の前まで見送ってくれる");
    assert.equal(autonomous(session).quiet, true, "切り上げ後は自律行動もしない");
    assert.deepEqual(value, before, "モデルはセーブを書かない");
    // この回の出来: 帰る時のハートの数で、なかよしの伸びが決まる。
    const outcome = visitOutcome(session);
    assert.deepEqual([outcome.hearts, outcome.gain, outcome.before, outcome.after], [3, BOND_GAIN[3], 0, BOND_GAIN[3]]);
    // 確定すると、この回の分が affection に、playedDay に今日の日付が記録される。
    assert.deepEqual([sessionResult(session).care, sessionResult(session).peaks, sessionResult(session).hearts], [BOND_GAIN[3], 1, 3]);
    assert(settleTetsukoTime(value, sessionResult(session)).committed);
    assert.deepEqual([value.flags[TETSUKO_TIME_FLAG].affection, value.flags[TETSUKO_TIME_FLAG].peaks], [BOND_GAIN[3], 1]);
    assert.equal(value.flags[TETSUKO_TIME_FLAG].playedDay, day, "遊んだ日が保存される");
    assert.equal(tetsukoPlayedToday(value), true, "同じ日は2回目を始められない");
    assert.deepEqual(settleTetsukoTime(value, { meaningful: true, visitKey: tetsukoVisitKey(value), care: VISIT_JOY }), { committed: false },
      "同じ日の2回目は確定点でも弾く");
    value.day = dayFor("calm", 3, day + 1);
    assert.equal(tetsukoPlayedToday(value), false, "次の日はまた遊べる");
    const again = createSession(value, { visitKey: tetsukoVisitKey(value) });
    assert.equal(again.bond, BOND_GAIN[3], "なかよしは次の来訪へ持ち越す");
    assert.equal(again.joy, JOY_START, "ハート（ごきげん）は、来るたびに始めから");
    assert.equal(again.care, 0, "その回の手応えも、来るたびに空から");
    assert.equal(again.pastPeaks, 1);
    // 嫌がることばかりして終わる日（しっぽを触り続ける）: ハートは下がって終わるが、なかよしは減らず、少しだけ伸びる。
    for (let i = 0; i < again.maxTurns + 1; i += 1) keep(act(again, "pet", { zone: "tail" }));
    assert.equal(again.ended, true, "付き合ってくれる回数を使い切って切り上がる");
    assert.equal(again.endReason, "turns");
    assert.equal(again.joy, Math.max(0, JOY_START - DROP.first - DROP.again), "下がるのは決まった回数まで");
    const wrap = keep(wrapUpReaction(again));
    assert(wrap && wrap.wrap === true && /今日はこれぐらいにしておこう。$/.test(wrap.text), "うまくいかなかった日も自然な切り上げ文");
    assert.equal(wrapUpReaction(again), null, "切り上げ反応は一度だけ");
    assert.equal(canAct(again, "treat"), false, "切り上げた後は続けられない");
    assert.equal(visitOutcome(again).gain, BOND_GAIN[0]);
    assert(settleTetsukoTime(value, sessionResult(again)).committed);
    assert.deepEqual([value.flags[TETSUKO_TIME_FLAG].affection, value.flags[TETSUKO_TIME_FLAG].peaks], [BOND_GAIN[3] + BOND_GAIN[0], 1], "うまくいかなかった日も減らない（少しだけ伸びる）");
    assert.equal(value.flags[TETSUKO_TIME_FLAG].playedDay, value.day, "その日の訪問済みとして記録される");
  }
  // なでるだけだと、ハートの枠を満たせずに終わる。
  const petter = createSession(save({ count: 5 }), { visitKey: "p" });
  for (let i = 0; i < 30 && !petter.ended; i += 1) keep(act(petter, "pet", { zone: SWEET_ZONES[i % 3] }));
  assert.equal(petter.ended, true);
  assert.equal(petter.endReason, "turns", "なでるだけでは枠を満たせず、なですぎて切り上がる");
  assert(joyHearts(petter) < petter.heartCap);
  // ふれあう前に帰った回は、なかよしも、おみやげも動かない。1回でもふれあえば、その時のハートの分だけ伸びる。
  const idle = createSession(save({ count: 5, record: { affection: 50 } }));
  assert.deepEqual([visitOutcome(idle).gain, visitOutcome(idle).gifts], [0, []]);
  assert.equal(sessionResult(idle).care, 0);
  keep(act(idle, "watch"));
  assert.equal(visitOutcome(idle).gain, BOND_GAIN[joyHearts(idle)]);
  // 段階ごとに別のとっておき。
  const peaks = [0, 1, 2, 5].map(count => { const session = createSession(save({ count })); session.peakReady = true; return keep(peakReaction(session)).text; });
  assert.equal(new Set(peaks).size, 4);
  // 膝の上でハートがいっぱいになった時は、膝の上のまま。
  const onLap = createSession(save({ count: 5, record: { affection: 60 } }));
  onLap.joy = RARE_HEARTS * 20;
  keep(act(onLap, "watch"));
  onLap.peakReady = true;
  const knead = keep(peakReaction(onLap));
  assert.deepEqual([knead.pose, knead.moment], ["lap", "lap_nap"]);
  // 最後の1回で枠がいっぱいになった時は、とっておきも切り上げも両方（画面は、とっておきの後で切り上げる）。
  const last = createSession(save({ count: 2 }));
  last.joy = last.joyMax - JOY_UNIT; last.turns = last.maxTurns - 1;
  const both = keep(act(last, "watch"));
  assert.deepEqual([both.joy.peak, both.joy.wrap, last.ended, last.peakReady, last.wrapReady], [true, true, true, true, true]);
  // 壊れた記録は 0 として読む。affection は 0〜JOY_MAX の整数。「少し構っていく」（結果に peaks・care が無い）は回数も、なかよしも変えない。
  assert.equal(readTetsukoRecord(save({ record: { peaks: "many" } })).peaks, 0);
  assert.equal(readTetsukoRecord(save({ record: { peaks: -2 } })).peaks, 0);
  assert.equal(readTetsukoRecord(save({ record: { playedDay: "bad" } })).playedDay, null);
  for (const [raw, read] of [[undefined, 0], ["x", 0], [-5, 0], [37.9, 37], [500, JOY_MAX], [JOY_MAX, JOY_MAX]])
    assert.equal(readTetsukoRecord(save({ record: { affection: raw } })).affection, read, `affection ${raw} → ${read}`);
  const short = save({ count: 5, record: { peaks: 3, affection: 40 } });
  assert(settleTetsukoTime(short, { meaningful: true, visitKey: tetsukoVisitKey(short) }).committed);
  assert.deepEqual([short.flags[TETSUKO_TIME_FLAG].peaks, short.flags[TETSUKO_TIME_FLAG].affection], [3, 40]);
  // 確定点も1回の上限を守る（壊れた・作られた結果で一度に満タンにしない）。
  for (const [care, got] of [[999, 40 + VISIT_JOY], [-10, 40], ["a lot", 40], [7.8, 47]]) {
    const forged = save({ count: 5, record: { affection: 40 } });
    assert(settleTetsukoTime(forged, { meaningful: true, visitKey: tetsukoVisitKey(forged), care }).committed);
    assert.equal(forged.flags[TETSUKO_TIME_FLAG].affection, got, `care ${care} → ${got}`);
  }
}

// 節目のおみやげ（なかよしが 20・40・80 に届いた来訪の帰りに、てつこが置いていく。一度だけ）と、火種の節目（60・100）。
// おみやげは手帳に貼るだけで、能力・お金・体力は増やさない。確定点は、なかよしの値と照らしてから書く（結果の値をそのまま信じない）。
{
  assert.deepEqual(BOND_GIFTS.map(gift => [gift.id, gift.at]), [["acorn", 20], ["cap", 40], ["feather", 80]]);
  assert.deepEqual(BOND_EMBERS, [60, JOY_MAX]);
  assert.equal(BOND_MARKS.length, JOY_MAX / BOND_STEP, "肉球1つごとに、節目のしるしが1つ");
  BOND_MARKS.forEach((mark, index) => {
    const at = (index + 1) * BOND_STEP;
    if (mark === "ember") assert(BOND_EMBERS.includes(at), `肉球${index + 1}つ目は火種`);
    else assert.equal(BOND_GIFTS.find(gift => gift.id === mark)?.at, at, `肉球${index + 1}つ目は ${mark}`);
  });
  for (const gift of BOND_GIFTS) { everyText.push(gift.memo); assert(gift.name.length <= 6, "おみやげの名前は短く"); }
  // なかよし 14 から、ハート3つで帰ると 21 → どんぐり。
  const value = save({ count: 5, record: { affection: 14 } });
  const session = createSession(value, { visitKey: tetsukoVisitKey(value) });
  assert.deepEqual(session.gifts, []);
  bestVisit(session);
  const outcome = visitOutcome(session);
  assert.deepEqual([outcome.after, outcome.levelUp, outcome.level, outcome.gifts, outcome.capUp, outcome.nextCap, outcome.embers], [14 + BOND_GAIN[3], true, 1, ["acorn"], true, 4, []]);
  // 火種の節目をまたいだ回は、帰りの札に火種のしるしを出す（embers）。
  const nearEmber = createSession(save({ count: 5, record: { affection: 58, gifts: ["acorn", "cap"] } }));
  keep(act(nearEmber, "watch"));
  assert.deepEqual(visitOutcome(nearEmber).embers, [60]);
  const nearWhite = createSession(save({ count: 5, record: { affection: 98, gifts: ["acorn", "cap", "feather"] } }));
  keep(act(nearWhite, "watch"));
  assert.deepEqual([visitOutcome(nearWhite).embers, visitOutcome(nearWhite).full], [[100], true]);
  const result = sessionResult(session);
  assert.deepEqual([result.gifts, result.newGifts], [["acorn"], ["acorn"]]);
  const stats = structuredClone({ money: value.money, stamina: value.stamina, affinity: value.affinity });
  assert(settleTetsukoTime(value, result).committed);
  assert.deepEqual(value.flags[TETSUKO_TIME_FLAG].gifts, ["acorn"]);
  assert.deepEqual({ money: value.money, stamina: value.stamina, affinity: value.affinity }, stats, "おみやげは、お金・体力・好感度を増やさない");
  // 次の来訪では、もう持っているので置いていかない。
  value.day = dayFor("calm", 3, value.day + 1);
  const next = createSession(value, { visitKey: tetsukoVisitKey(value) });
  assert.deepEqual(next.gifts, ["acorn"]);
  assert.equal(next.heartCap, 4, "肉球1つで、ハートの枠が4つに");
  keep(act(next, "watch"));
  assert.deepEqual(visitOutcome(next).gifts, [], "同じおみやげは一度だけ");
  // 作られた結果でも、なかよしが届いていない節目のおみやげは書かない。
  const forged = save({ count: 5, record: { affection: 10 } });
  assert(settleTetsukoTime(forged, { meaningful: true, visitKey: tetsukoVisitKey(forged), care: 5, gifts: ["acorn", "cap", "feather", "gold"] }).committed);
  assert.deepEqual(forged.flags[TETSUKO_TIME_FLAG].gifts, []);
  const near = save({ count: 5, record: { affection: 36 } });
  assert(settleTetsukoTime(near, { meaningful: true, visitKey: tetsukoVisitKey(near), care: 5, gifts: ["feather", "cap", "acorn"] }).committed);
  assert.deepEqual(near.flags[TETSUKO_TIME_FLAG].gifts, ["acorn", "cap"], "届いている節目の分だけ（並びは節目の順）");
  // 壊れた記録の gifts は捨てる。知らない id・重複も残さない。
  assert.deepEqual(readTetsukoRecord(save({ record: { gifts: "many" } })).gifts, []);
  assert.deepEqual(readTetsukoRecord(save({ record: { gifts: ["cap", "cap", "x", "acorn"] } })).gifts, ["acorn", "cap"]);
  // 旧保存（2026-11-26 までの記録: gifts が無く、affection が画面のハートだった）: 同じ値を、なかよしとして引き継ぐ。
  // 次の来訪の帰りに、届いている節目のおみやげを、まとめて置いていく。
  const old = save({ count: 9, record: { sessions: 9, peaks: 5, affection: 50, playedDay: 3, found: ["waiting", "first_rub"] } });
  assert.deepEqual(readTetsukoRecord(old).gifts, []);
  const oldSession = createSession(old, { visitKey: tetsukoVisitKey(old) });
  assert.deepEqual([oldSession.bond, oldSession.bondLevel, oldSession.heartCap, oldSession.pastPeaks], [50, 2, 5, 5]);
  keep(act(oldSession, "watch"));
  assert.deepEqual(visitOutcome(oldSession).gifts, ["acorn", "cap"]);
  assert(settleTetsukoTime(old, sessionResult(oldSession)).committed);
  assert.deepEqual(readTetsukoRecord(old).gifts, ["acorn", "cap"]);
  assert(readTetsukoRecord(old).affection > 50);
  // 満タン（旧保存でハートが5つそろっていた）: なかよしは増えないが、おみやげは3つとも置いていく。
  const maxed = save({ count: 12, record: { affection: JOY_MAX, peaks: 10 } });
  const top = createSession(maxed, { visitKey: tetsukoVisitKey(maxed) });
  keep(act(top, "watch"));
  assert.deepEqual([visitOutcome(top).gain, visitOutcome(top).gifts, visitOutcome(top).full], [0, ["acorn", "cap", "feather"], false]);
}

// なかよしが肉球5つになるまで: いちばん良い遊び方で、ハートの枠3つの来訪3回・4つの来訪3回・その後5つで、12回。
// 火種の節目（肉球3つ＝60・5つ＝100）に初めて届いた確定で "tetsuko-hearts" を1回ずつ知らせる。5つの後は5つのまま。SAVE/LOAD しても同じ。
{
  const events = [];
  const off = on("tetsuko-hearts", event => events.push({ ...event }));
  const value = save({ count: 0 });
  const caps = [], gains = [];
  let visits = 0;
  while (readTetsukoRecord(value).affection < JOY_MAX && visits < 40) {
    visits += 1;
    const session = createSession(value, { visitKey: tetsukoVisitKey(value) });
    bestVisit(session);
    keep(peakReaction(session));
    const was = readTetsukoRecord(value).affection;
    caps.push(session.heartCap);
    assert(settleTetsukoTime(value, sessionResult(session)).committed);
    gains.push(readTetsukoRecord(value).affection - was);
    assert(gains.at(-1) <= VISIT_JOY, "1回の来訪では、VISIT_JOY より多くは伸びない");
    value.day = dayFor("calm", 3, value.day + 1);
  }
  assert.equal(readTetsukoRecord(value).affection, JOY_MAX);
  assert(visits >= JOY_MAX / VISIT_JOY && visits <= 13, `いちばん良い遊び方で、およそ12回（${visits}回・伸び ${gains.join(",")}）`);
  assert.deepEqual([...new Set(caps)], [3, 4, 5], "ハートの枠は、なかよしになるにつれて3つ→4つ→5つ");
  assert.deepEqual(readTetsukoRecord(value).gifts, ["acorn", "cap", "feather"], "通ううちに、おみやげが3つそろう");
  assert.deepEqual(events.map(event => [event.affection >= 60, event.full]), [[true, false], [true, true]], "火種の節目の知らせは、肉球3つと5つで1回ずつ");
  assert.equal(events[0].state, value);
  assert(events[0].affection >= 60 && events[0].affection < 80);
  assert.equal(events[1].affection, JOY_MAX);
  // SAVE/LOAD（オートセーブの読み書き）: なかよし・おみやげ・playedDay は残り、読み込み後の確定で、もう一度は知らせない。
  const storage = new Map();
  globalThis.localStorage = { getItem: k => storage.get(k) ?? null, setItem: (k, v) => storage.set(k, String(v)), removeItem: k => storage.delete(k) };
  const core = await import("../js/core/state.js");
  const half = save({ count: 3, day: 22, record: { sessions: 3, affection: 60, peaks: 2, playedDay: 22, gifts: ["acorn", "cap"] } });
  core.setState(half);
  assert(core.save(), "保存できる");
  const loaded = core.load();
  assert.equal(readTetsukoRecord(loaded).affection, 60, "読み込んでも、なかよしは同じ");
  assert.deepEqual(readTetsukoRecord(loaded).gifts, ["acorn", "cap"], "読み込んでも、おみやげは同じ");
  assert.equal(tetsukoPlayedToday(loaded), true, "読み込んでも今日遊んだ記録は残る");
  assert.equal(createSession(loaded).bond, 60, "読み込んだ後の画面も、溜まったなかよしから");
  core.setState(value);
  assert(core.save());
  const full = core.load();
  assert.equal(readTetsukoRecord(full).affection, JOY_MAX);
  const after = createSession(full, { visitKey: tetsukoVisitKey(full) });
  bestVisit(after);
  assert.equal(joyHearts(after), JOY_HEARTS, "肉球5つの後も、ハートは来るたびに溜め直す");
  keep(peakReaction(after));
  assert.equal(sessionResult(after).affectionUp, false, "満タンの後は、なかよしは増えない");
  assert.equal(sessionResult(after).care, 0);
  assert(settleTetsukoTime(full, sessionResult(after)).committed);
  assert.equal(readTetsukoRecord(full).affection, JOY_MAX, "5つの後は5つのまま");
  assert.equal(events.length, 2, "読み込み後も、もう一度は知らせない");
  // 旧保存（affection・playedDay・gifts の無い記録）でも入れて、0 から溜まり、その日から遊べる。
  const old = save({ count: 7, record: { sessions: 9, peaks: 6, found: ["waiting", "first_rub"] } });
  delete old.flags[TETSUKO_TIME_FLAG].affection;
  delete old.flags[TETSUKO_TIME_FLAG].playedDay;
  assert.equal(tetsukoPlayedToday(old), false);
  const oldSession = createSession(old, { visitKey: tetsukoVisitKey(old) });
  assert.equal(oldSession.bond, 0);
  assert.equal(oldSession.joy, JOY_START);
  assert.equal(oldSession.pastPeaks, 6, "旧い記録の、ごきげんの回数はそのまま");
  bestVisit(oldSession);
  assert(settleTetsukoTime(old, sessionResult(oldSession)).committed);
  assert.equal(readTetsukoRecord(old).affection, BOND_GAIN[3]);
  off();
}

// 遊び方ごとの出来（tools/balance/tetsuko_hearts.mjs）:
// 丁寧に通えば、およそ12回で肉球5つ。気ままに遊ぶ・札を順に押すだけだと、ハートは3つ前後で、15〜20回ほど。
// なでるだけ（嫌がっても続ける）では、ハートは1つ前後のまま。
{
  const m = measure({ presses: [20], days: [5, 23, 41, 77] });
  for (const [key, row] of Object.entries(m)) assert(row.fastest >= JOY_MAX / VISIT_JOY, `${key}: 10回未満では肉球5つにならない`);
  const { "attentive/20": attentive, "buttons/20": buttons, "casual/20": casual, "petter/20": petter } = m;
  assert(attentive.visits >= 11 && attentive.visits <= 13, `丁寧に色々お世話して通えば、およそ12回（${attentive.visits}）`);
  assert(attentive.ember >= 6 && attentive.ember <= 9, `丁寧に通えば、火種（肉球3つ）まで7〜8回（${attentive.ember}）`);
  assert.equal(attentive.drops, 0, "嫌がるしぐさを見てやめれば、ハートは下がらない");
  assert(buttons.visits >= 13 && buttons.visits <= 20, `札を順に押すだけだと、およそ16回（${buttons.visits}）`);
  assert(casual.visits >= 13 && casual.visits <= 22, `気ままに遊ぶと、およそ17回（${casual.visits}）`);
  assert(casual.heartsMean < attentive.heartsMean && buttons.heartsMean < attentive.heartsMean, "てつこを見て合わせるほうが、ハートが多い");
  assert(casual.fullRate < 0.25 && buttons.fullRate < 0.4, "気ままに遊んで5つそろう日は少ない");
  assert(casual.drops > 0.3, "嫌がるしぐさを見ないと、ハートが下がる日が混ざる");
  assert(petter.hearts <= 1 && petter.drops >= 1.5, "なでるだけでは、嫌がらせてハートが伸びない");
}

// 置いてある物をタップして誘う（§10）: 箱なら顔を出す・入る、ボールなら見送る・転がす。一緒に遊んだことになる。
{
  const session = createSession(save({ count: 0, day: 6 }));
  session.maxTurns = 99;
  assert.equal(invite(session, "box"), null, "置いていない物では誘えない");
  assert.equal(session.meaningful, false);
  placeProp(session, "floor", "box");
  placeProp(session, "floor", "ball");
  assert.equal(invite(session, "box"), null, "片付いた物でも誘えない");
  const first = keep(invite(session, "ball"));
  assert.equal(first.id, "ball_watch");
  assert.equal(first.invited, "ball");
  assert.equal(session.meaningful, true, "物で誘ったら、ふれあったことになる");
  assert(first.joy.care >= JOY.invite);
  assert.equal(keep(invite(session, "ball")).id, "ball_paw", "続けて誘うと、別の反応");
  assert.equal(keep(invite(session, "ball")).id, "ball_watch");
  placeProp(session, "floor", "box");
  assert.equal(keep(invite(session, "box")).id, "box_peek");
  assert.equal(session.cat.inside, "box");
  assert.equal(keep(invite(session, "box")).id, "box_in");
}

// 同じ種なら同じ流れ（テスト・再現用）。
{
  const run = () => { const s = createSession(save({ count: 3, day: 21 })); placeProp(s, "floor", "ball"); return Array.from({ length: 12 }, () => autonomous(s).id); };
  assert.deepEqual(run(), run());
}

// 図鑑12件は、条件を満たせば十数回の訪問で全部見つかる（低確率を何十回も引かせない）。写真を撮らなくても失わない。
// ごきげんが要るしぐさ（すりすり＝ハート3つ・膝で寝る＝ハート4つ・見送り＝ハート3つで帰る）は、先にハートを上げてから試す。
{
  const value = save({ count: 0, day: 60 });
  let visits = 0;
  while (MOMENTS.some(moment => !readTetsukoRecord(value).found.includes(moment.id)) && visits < 16) {
    const session = createSession(value, { visitKey: tetsukoVisitKey(value) });
    keep(openingReaction(session));
    const stage = session.stage;
    const want = id => !session.found.includes(id);
    const run = (kind, opts) => (!session.ended && canAct(session, kind) && !dislikes(session, kind) ? keep(act(session, kind, opts)) : null);
    // その日の段階で置ける物を置く（ベッドと箱は両方）。
    if (stage >= 3) { placeProp(session, "bed", "bed"); placeProp(session, "floor", "box"); }
    else if (stage >= 1) { placeProp(session, "bench", "cushion"); placeProp(session, "floor", "box"); }
    else placeProp(session, "floor", "ball");
    // まだ見つかっていないしぐさに合わせて自然に遊ぶ。
    if (want("paws_together")) run("watch");
    run("treat");
    if (want("brush_bliss") || stage >= 3) run("brush");
    for (let i = 0; i < 5 && !dislikes(session, "play") && (i === 0 || session.swings > 0); i += 1) run("play");
    if (stage >= 3 && joyHearts(session) < PHOTO_HEARTS) run("brush");
    if (stage >= 3 && want("first_rub") && joyHearts(session) >= PHOTO_HEARTS) run("pet", { zone: session.sweet });
    if (stage >= 3 && want("lap_nap") && !lapReady(session)) { run("pet", { zone: session.sweet }); run("pet", { zone: "chin" }); }
    if (stage >= 3 && want("lap_nap") && lapReady(session)) run("watch");
    for (let i = 0; i < 16 && !session.ended; i += 1) keep(autonomous(session));
    keep(peakReaction(session));
    keep(wrapUpReaction(session));
    keep(farewell(session));
    const settled = settleTetsukoTime(value, sessionResult(session));
    assert(settled.committed);
    value.day += 1;
    visits += 1;
  }
  const record = readTetsukoRecord(value);
  assert.deepEqual(record.found, MOMENTS.map(moment => moment.id), `12件すべて見つかる（${visits}回の訪問）`);
  assert(visits <= 14, `十数回の訪問で揃う（${visits}回）`);
  assert.equal(record.album.length, 0, "写真を撮らなくても、発見は記録される");
  assert.equal(value.flags[OUTINGS_FLAG].tetsuko, visits);
}
// 写真: 今見えているしぐさだけ。ごきげんが良い時（ハート PHOTO_HEARTS 以上）に撮らせてくれる。
// 同じしぐさは1件（撮り直すと新しい方）、最大12件。画像は保存しない。
// happyAt: なかよしが2段（ハートの枠5つ）で、ハートが3つある来訪。
const happyAt = options => { const session = createSession(save({ count: 4, record: { affection: 40 }, ...options })); session.joy = PHOTO_HEARTS * 20; return session; };
{
  // ごきげんが足りない時: しぐさは見えていても撮らせてくれない。カメラを向けると顔をそむける（ごきげんは減らず、回数も使わない）。
  const low = createSession(save({ count: 4 }));
  keep(act(low, "watch"));
  assert.equal(low.moment, "paws_together");
  assert.equal(canPhoto(low), false);
  assert.equal(takePhoto(low), false, "ハートが足りない時は撮れない");
  assert.equal(low.album.length, 0);
  const joy = low.joy, turns = low.turns;
  const shy = keep(photoShy(low));
  assert.equal(shy.shy, true);
  assert.match(shy.text, /カメラ/);
  assert.deepEqual([low.joy, low.turns, low.moment], [joy, turns, null], "顔をそむけるだけ（しぐさは終わる）");
  assert.equal(photoShy(low), null, "しぐさが見えていない時は何も起きない");
  assert(low.found.includes("paws_together"), "撮れなくても、見つけたしぐさは図鑑に残る");
  const session = happyAt();
  assert.equal(takePhoto(session), false, "しぐさが見えていない時は撮れない");
  keep(act(session, "pet"));
  assert.equal(photoShy(session), null, "撮らせてくれる時は、顔をそむけない");
  assert(takePhoto(session));
  assert(takePhoto(session));
  assert.equal(session.album.length, 1, "同じしぐさは1件");
  const value = save({ count: 4, record: { album: MOMENTS.map((m, i) => ({ moment: m.id, day: i, props: {}, png: "data:image/png;base64,AAAA" }))
    .concat([{ moment: "first_paw", day: 99 }, { moment: "not_a_moment", day: 1 }]) } });
  const record = readTetsukoRecord(value);
  assert.equal(record.album.length, MOMENTS.length);
  assert(record.album.every(entry => !("png" in entry)), "画像データは記録に残さない");
  assert.equal(record.album.find(entry => entry.moment === "first_paw").day, 0, "重複は先の1件だけ");
  // 夜に撮った写真は night を残す（手帳で夜の裏口を背にして見せる）。昼の写真と旧い記録には付けない。壊れた値は昼。
  const night = happyAt({ slot: 1 });
  keep(act(night, "pet"));
  assert(takePhoto(night));
  assert.equal(night.album[0].night, true);
  const day = happyAt({ slot: 0 });
  keep(act(day, "pet"));
  assert(takePhoto(day));
  assert.equal("night" in day.album[0], false);
  const kept = readTetsukoRecord(save({ record: { album: [{ moment: "first_rub", day: 3, props: {}, night: true }, { moment: "hug_toy", day: 4, props: {}, night: "yes" }] } }));
  assert.equal(kept.album[0].night, true);
  assert.equal("night" in kept.album[1], false, "true 以外は昼として読む");
  const nightValue = save({ count: 4, slot: 1, record: { affection: 40 } });
  const nightSession = createSession(nightValue, { visitKey: tetsukoVisitKey(nightValue) });
  nightSession.joy = PHOTO_HEARTS * 20;
  keep(act(nightSession, "pet")); takePhoto(nightSession);
  assert(settleTetsukoTime(nightValue, sessionResult(nightSession)).committed);
  assert.equal(nightValue.flags[TETSUKO_TIME_FLAG].album[0].night, true, "確定しても夜の写真のまま");
}

// 確定点: 意味のあるふれあいでない／訪問キーが無い／同じキーの2回目は保存に触らない。
{
  const value = save({ count: 2 });
  const before = structuredClone(value);
  const session = createSession(value, { visitKey: tetsukoVisitKey(value) });
  placeProp(session, "floor", "box");
  assert.deepEqual(settleTetsukoTime(value, sessionResult(session)), { committed: false });
  assert.deepEqual(value, before, "もようがえだけでは保存しない");

  keep(openingReaction(session));
  assert.deepEqual(settleTetsukoTime(value, sessionResult(session)), { committed: false });
  assert.deepEqual(value, before, "入場が完了していない結果は保存しない");
  assert.deepEqual(settleTetsukoTime(value, { ...sessionResult(session), played: true }), { committed: false, memoriesSaved: true });
  assert(tetsukoPlayedToday(value));
  assert.deepEqual(settleTetsukoTime(value, { ...sessionResult(session), played: true }), { committed: false });
  value.day = dayFor("calm", 3, value.day + 1);
  assert.deepEqual(readTetsukoRecord(value).found, ["waiting"]);
  assert.equal(readTetsukoRecord(value).props.floor, null);
  assert.equal(readTetsukoRecord(value).sessions, 0);
  assert.equal(readTetsukoRecord(value).affection, 0);
  assert.equal(tetsukoVisits(value), 2);

  const photoVisit = createSession(value, { visitKey: tetsukoVisitKey(value) });
  keep(openingReaction(photoVisit));
  assert.deepEqual(photoVisit.newFound, []);
  assert.equal(takePhoto(photoVisit), false, "来たばかり（ごきげんが足りない）では、撮らせてくれない");
  photoVisit.joy = PHOTO_HEARTS * 20; // ごきげんが良ければ、開いた時のしぐさも撮れる
  assert(takePhoto(photoVisit));
  assert.deepEqual(settleTetsukoTime(value, { ...sessionResult(photoVisit), played: true }), { committed: false, memoriesSaved: true });
  assert.deepEqual(readTetsukoRecord(value).album.map(entry => entry.moment), ["waiting"]);
  const saved = structuredClone(value);
  assert.deepEqual(settleTetsukoTime(value, { meaningful: true }), { committed: false }, "訪問キーが無ければ確定しない");
  assert.deepEqual(settleTetsukoTime(value, undefined), { committed: false });
  assert.deepEqual(settleTetsukoTime(null, { meaningful: true, visitKey: "x" }), { committed: false });
  assert.deepEqual(value, saved);
  assert.equal(tetsukoPlayedToday(value), true, "画面を開いてすぐ帰っても、当日の遊びは終了");
  assert.equal(readTetsukoRecord(value).props.floor, null, "配置だけの変更は記録しない");
  assert.equal(readTetsukoRecord(value).sessions, readTetsukoRecord(before).sessions);
  assert.deepEqual(value.flags[OUTINGS_FLAG], before.flags[OUTINGS_FLAG]);
  assert.deepEqual(await openTetsukoTime({ value, visitKey: tetsukoVisitKey(value) }),
    { meaningful: false, visitKey: tetsukoVisitKey(value) }, "同じ日は画面を開く処理にも入らない");
}

// なかよしの肉球3つで心の声が聞こえる。その日のごきげんを上げても境目は動かない。
// 肉球4つ・5つで言い回しが増え、同じ場面でも日と回数で入れ替わる。元の一文は3つの段階に残る。
{
  const before = happyAt({ record: { affection: 3 * BOND_STEP - 1 } });
  const after = happyAt({ record: { affection: 3 * BOND_STEP } });
  assert.equal(TETSUKO_VOICE_LEVEL, 3);
  assert.equal(tetsukoThought(before, openingReaction(before)), "");
  const greet = heard(after, { kind: "open" });
  assert.ok(greet.has("来た。隣、あけといた"), "肉球3つのあいさつに、最初の一文が残る");
  assert.ok(greet.size >= 3, "肉球3つでも、あいさつの言い回しが複数ある");
  const sulk = heard(after, act(after, "pet", { zone: "tail" }));
  assert.ok([...sulk].some(line => line.includes("触るな")));
  const lap = heard(after, { kind: "watch", pose: "lap" });
  assert.ok(lap.has("あったかい。きみ、しばらく動くな"));
  assert.equal(tetsukoThought(after, { kind: "watch", line: { speaker: "mashiro", text: "おいで" } }), "");

  const close = happyAt({ record: { affection: 4 * BOND_STEP } });
  const full = happyAt({ record: { affection: 5 * BOND_STEP } });
  const greetClose = heard(close, { kind: "open" });
  const greetFull = heard(full, { kind: "open" });
  assert.ok(greetClose.size > greet.size, "肉球4つであいさつが増える");
  assert.ok(greetFull.size > greetClose.size, "肉球5つであいさつがさらに増える");
  for (const line of greet) assert.ok(greetFull.has(line), "上の段でも、下の段のあいさつが残る");

  const catalog = tetsukoVoiceCatalog();
  const texts = catalog.map(line => line.text);
  assert.equal(new Set(texts).size, texts.length, "心の声は一文ずつ違う");
  assert.ok(texts.length >= 184, "心の声は、元の場面に30文足した分を含む");
  for (const line of catalog) {
    assert.ok(line.at >= 3 && line.at <= 5, line.text);
    assert.ok(!line.text.includes("\n") && [...line.text].length <= 23, `心の声は23字以内: ${line.text}`);
    assert.ok((line.text.match(/。/g) || []).length <= 2, line.text);
    assert.ok(!line.text.includes("、……"), line.text);
    assert.ok(!/[。]$/.test(line.text), `心の声は。で終えない: ${line.text}`);
    assert.ok(!line.text.includes("わたし") && !/でしょ|からね|のね|てね/.test(line.text), `男の子の口調: ${line.text}`);
  }

  for (const mood of ["calm", "sleepy", "playful", "clingy", "grumpy"]) {
    const session = happyAt({ day: dayFor(mood), record: { affection: JOY_MAX } });
    assert.equal(session.mood, mood);
    const slot = `greet:${mood}`;
    assert.deepEqual(heard(session, { kind: "open" }), voiceSet(slot, 5));
  }
  for (const kind of ["pet", "brush", "treat", "catch", "miss", "watch", "leave"]) {
    assert.deepEqual(heard(full, { kind }), voiceSet(`care:${kind}`, 5));
  }
  for (const kind of ["pet", "play", "brush", "treat", "watch", "decor"]) {
    full.wish = { kind };
    assert.deepEqual(heard(full, { id: "ask" }), voiceSet(`wish:${kind}`, 5));
  }
  assert.deepEqual(heard(full, { warn: true, kind: "pet" }), voiceSet("sulk", 5));
  assert.deepEqual(heard(full, { kind: "watch", pose: "lap" }), voiceSet("lap", 5));
  assert.deepEqual(heard(full, { kind: "play" }), voiceSet("play", 5), "じゃらしを振っている間も、心の声が出る");
  assert.deepEqual(heard(full, { kind: "shy", shy: true }), voiceSet("shy", 5), "撮らせてくれない時も、心の声が出る");
  assert.deepEqual(heard(after, { kind: "open" }), voiceSet("greet:calm", 3), "肉球3つでは、4つ以降の文は出ない");

  const jealous = voiceSession({ affection: 80, meal: "tuna", foodDay: "today", treatDay: null });
  assert.deepEqual(heard(jealous, { kind: "open" }), voiceSet("jealous:in", 4), "レア寄りの餌だけだと、入った時に少し妬む");
  assert.deepEqual(heard(jealous, { kind: "pet" }), voiceSet("care:pet", 4), "妬みは、あいさつと帰り際だけ");
  const fed = voiceSession({ affection: 80, meal: "bonito", foodDay: "today", treatDay: "yesterday" });
  assert.deepEqual(heard(fed, { kind: "open" }), voiceSet("greet:calm", 4), "同じ日におやつを出していれば、妬まない");
  for (const meal of ["fish", "bonito", "tuna"]) {
    const leaving = voiceSession({ affection: 100, meal, foodDay: "tomorrow", treatDay: null });
    assert.deepEqual(heard(leaving, { kind: "leave" }), voiceSet("jealous:out", 5));
  }
  const treated = voiceSession({ affection: 100, meal: "tuna", foodDay: "tomorrow", treatDay: "today" });
  assert.deepEqual(heard(treated, { kind: "leave" }), voiceSet("care:leave", 5), "帰り際でも、おやつを出した日は普通の見送り");
  const usual = voiceSession({ affection: 100, meal: null, foodDay: "today", treatDay: null });
  assert.deepEqual(heard(usual, { kind: "open" }), voiceSet("greet:calm", 5), "いつもの小皿では妬まない");
  const quiet = voiceSession({ affection: 3 * BOND_STEP - 1, meal: "tuna", foodDay: "today", treatDay: null });
  assert.equal(tetsukoThought(quiet, { kind: "open" }), "", "肉球3つ未満では、妬みも聞こえない");
}

function heard(session, reaction, n = 40) {
  const out = new Set();
  const turns = session.turns;
  for (let i = 0; i < n; i += 1) {
    session.turns = i;
    out.add(tetsukoThought(session, reaction));
  }
  session.turns = turns;
  return out;
}
function voiceSet(slot, level) {
  return new Set(tetsukoVoiceCatalog().filter(line => line.slot === slot && line.at <= level).map(line => line.text));
}
function voiceSession({ affection, meal, foodDay, treatDay }) {
  const day = CALM;
  const visitors = { visits: { calico: 2 }, foodDay: foodDay === "tomorrow" ? day + 1 : day, ...(meal ? { meal } : {}) };
  const record = { affection, visitors, ...(treatDay === "today" ? { treatDay: day } : treatDay === "yesterday" ? { treatDay: day - 1 } : {}) };
  return createSession(save({ count: 4, day, record }));
}

// 黒猫は来訪を重ねると時々姿を見せる。写真専用の1枠で、既存のしぐさやなかよしに加算しない。
{
  const day = Array.from({ length: 100 }, (_, i) => CALM + i).find(day => createSession(save({ day, count: 4 })).blackCat);
  assert(day, "黒猫が来る日がある");
  assert(!createSession(save({ day })).blackCat, "初回はてつこに会う");
  const value = save({ day, count: 4, record: { album: MOMENTS.map(m => ({ moment: m.id, day: day - 1 })) } });
  const key = tetsukoVisitKey(value);
  const session = createSession(value, { visitKey: key });
  assert(session.blackCat && createSession(value).blackCat, "開き直しても同じ猫が来る");
  assert.equal(takePhoto(session), false, "てつこの撮影とは別の操作");
  assert(takePhoto(session, { blackCat: true }));
  assert.equal(takePhoto(session, { blackCat: true }), false, "その場で同じ猫を二重撮影しない");
  const result = settleTetsukoTime(value, { ...sessionResult(session), played: true });
  assert(result.memoriesSaved);
  const record = readTetsukoRecord(value);
  assert.equal(record.album.length, ALBUM_LIMIT);
  assert.deepEqual(record.album.at(-1), { moment: BLACK_CAT_PHOTO.id, day, props: { bench: null, floor: null, bed: null }, night: true });
  assert.equal(record.found.length, 0);
  assert.equal(record.affection, 0);
  assert.equal(tetsukoVisits(value), 4);
}

// 確定点: 確定で変わるのは来訪記録と _tetsuko_time だけ。能力・経験値・お金・好感度・日付・時間帯・体力は不変
// （体力は呼び出し側が返り値で足す）。同じ訪問キーで二度目は確定しない（二重押し・再入場）。
{
  const value = save({ count: 3 });
  const key = tetsukoVisitKey(value);
  assert.equal(key, `3:${CALM}:1:3`);
  const before = structuredClone(value);
  const session = createSession(value, { visitKey: key });
  keep(openingReaction(session));
  placeProp(session, "floor", "box");
  session.joy = PHOTO_HEARTS * 20; // ごきげんが良い時の、すりすり
  keep(act(session, "pet"));
  assert(takePhoto(session), "すりすりの瞬間を写真に残す");
  keep(act(session, "treat"));
  assert.equal(takePhoto(session), false, "おやつの後はしぐさが見えていない");
  const result = sessionResult(session);
  assert.deepEqual(settleTetsukoTime(value, result), { committed: true, stamina: 12 });
  assert.deepEqual(settleTetsukoTime(value, result), { committed: false }, "同じ訪問は二度確定しない");
  assert.equal(value.flags[OUTINGS_FLAG].tetsuko, 4);
  assert.equal(value.flags[OUTINGS_FLAG].mukai_help, 2, "ほかの外出の記録はそのまま");
  const record = value.flags[TETSUKO_TIME_FLAG];
  assert.deepEqual(record.props, { bench: null, floor: "box", bed: null }, "配置は次回も同じ場所");
  assert.deepEqual(record.found, MOMENTS.map(m => m.id).filter(id => result.found.includes(id)));
  assert.equal(record.treatDay, CALM);
  assert.equal(record.sessions, 1);
  assert.equal(record.lastKey, key);
  assert.equal(record.album.length, 1);
  const rest = structuredClone(value);
  delete rest.flags[OUTINGS_FLAG]; delete rest.flags[TETSUKO_TIME_FLAG];
  const was = structuredClone(before);
  delete was.flags[OUTINGS_FLAG]; delete was.flags[TETSUKO_TIME_FLAG];
  assert.deepEqual(rest.growth.playMastery.tetsuko.items.sort(), ["first_rub", "waiting"]);
  assert.equal(rest.growth.playMastery.tetsuko.done, false, "2種類では未認定");
  delete rest.growth.playMastery;
  if (!Object.keys(rest.growth).length && !was.growth) delete rest.growth;
  assert.deepEqual(rest, was, "認定の途中経過以外、能力・経験値・お金・好感度・面識・日付・時間帯・体力は不変");
  // 次の訪問は回数が進んだので別のキー。
  assert.notEqual(tetsukoVisitKey(value), key);
  // 「少し構っていく」（台本だけ）も同じ確定点を通る。記録した配置・発見は保たれる。
  value.slot = 0; value.day = 45;
  assert(settleTetsukoTime(value, { meaningful: true, visitKey: tetsukoVisitKey(value) }).committed);
  assert.equal(value.flags[OUTINGS_FLAG].tetsuko, 5);
  assert.deepEqual(value.flags[TETSUKO_TIME_FLAG].props, record.props);
  assert.deepEqual(value.flags[TETSUKO_TIME_FLAG].found, record.found);
  assert.equal(value.flags[TETSUKO_TIME_FLAG].sessions, 2);
}

// 壊れた記録・旧セーブでも入れる。未知の id・二重配置・置けない枠は捨てる。
{
  const value = save({ count: 4, record: { props: { bench: "ball", floor: "box", bed: "box" }, found: ["nope", "waiting", "first_paw"], treatDay: "x", sessions: -3 } });
  const record = readTetsukoRecord(value);
  assert.deepEqual(record.props, { bench: null, floor: "box", bed: null });
  assert.deepEqual(record.found, ["first_paw", "waiting"], "図鑑の並びで、知っている id だけ");
  assert.equal(record.treatDay, null);
  assert.equal(record.sessions, 0);
  assert.deepEqual(readTetsukoRecord({}).props, { bench: null, floor: null, bed: null });
  const flags = save({ record: [] });
  assert.deepEqual(readTetsukoRecord(flags).found, []);
}

// 帰りの見送り（⑫）は、気を許した段階で、ふれあいの後、ごきげんが良い時（ハート PHOTO_HEARTS 以上）だけ。
{
  const idle = createSession(save({ count: 4 }));
  idle.joy = PHOTO_HEARTS * 20;
  assert.equal(farewell(idle), null, "何もしていなければ見送りはない（確定もしない）");
  const low = createSession(save({ count: 4 }));
  keep(act(low, "pet"));
  assert.equal(farewell(low), null, "ごきげんが足りない日は、見送りはない");
  const close = createSession(save({ count: 4, record: { affection: 40 } }));
  close.joy = PHOTO_HEARTS * 20;
  keep(act(close, "pet"));
  assert.equal(keep(farewell(close)).found, "see_off");
  const shy = createSession(save({ count: 1, record: { affection: 40 } }));
  shy.joy = PHOTO_HEARTS * 20;
  keep(act(shy, "pet"));
  assert.equal(farewell(shy), null);
}

// 画面の文（text-style）: 地の文は「。」で終える・全角48字以内・旧表記なし。人物の一言は末尾に「。」を付けない。
{
  for (const day of [1, 2, 3, 4, 5, 6, 7, 8]) {
    for (const count of [0, 1, 2, 3, 6]) {
      const session = createSession(save({ count, day }));
      session.maxTurns = 999;
      for (const slot of SLOTS) for (const prop of PROPS) placeProp(session, slot, prop.id);
      keep(openingReaction(session));
      for (const kind of ["pet", "play", "play", "play", "play", "miss", "play", "miss", "play", "catch", "brush", "brush", "brush", "treat", "watch", "watch", "pet", "pet", "pet", "pet"]) keep(act(session, kind));
      for (const zone of [...PET_ZONES, ...PET_ZONES, ...PET_ZONES]) keep(act(session, "pet", { zone }));
      for (const prop of PROPS) keep(invite(session, prop.id));
      for (let i = 0; i < 40; i += 1) { const r = keep(autonomous(session, { idle: i % 7 === 0 })); if (r.line) everyText.push(`LINE:${r.line.text}`); }
      session.peakReady = true;
      const peak = keep(peakReaction(session));
      if (peak.line) everyText.push(`LINE:${peak.line.text}`);
      session.peakReady = true;
      keep(peakReaction(session));
      session.wrapReady = true; session.wrapped = false;
      keep(wrapUpReaction(session));
      keep(farewell(session));
    }
  }
  // 気分ごとの入口・嫌がった時（知らせ→下がる→知らんぷり）・機嫌が直った知らせ・撮らせてくれない時・切り上げ（ごきげんが良い時と悪い時）の文も集める。
  for (const mood of MOODS) for (const count of [1, 2, 4]) {
    const session = createSession(save({ count, day: dayFor(mood.id), record: { affection: 60 } }));
    session.maxTurns = 999;
    keep(openingReaction(session));
    for (const kind of ["play", "brush", "pet"]) for (let i = 0; i < 5; i += 1) keep(act(session, kind, { zone: "head" }));
    for (let i = 0; i < 5; i += 1) keep(act(session, "pet", { zone: "tail" }));
    for (let i = 0; i < 8; i += 1) keep(act(session, "pet", { zone: ["head", "chin", "back"][i % 3] }));
    session.wrapReady = true; session.wrapped = false;
    keep(wrapUpReaction(session));
    keep(act(session, "treat")); keep(act(session, "watch")); keep(act(session, "watch")); keep(act(session, "watch"));
    for (let i = 0; i < 12; i += 1) keep(autonomous(session));
    session.joy = 30; keep(act(session, "watch")); keep(photoShy(session));
    session.cat = { ...session.cat, pose: "curl", face: "sleep" }; session.moment = "odd_sleep"; keep(photoShy(session));
    session.joy = RARE_HEARTS * 20;
    keep(act(session, "watch")); keep(act(session, "watch")); keep(act(session, "pet"));
    session.wrapReady = true; session.wrapped = false;
    keep(wrapUpReaction(session));
  }
  // ご機嫌ななめのまま（機嫌が直る前に）切り上げになった日。
  const sour = createSession(save({ count: 4, day: dayFor("grumpy") }));
  sour.wrapReady = true;
  keep(wrapUpReaction(sour));
  for (const needed of [/じろりと見られた/, /するりと抜けた/, /あくびをした/, /ぺしっと払われた/, /しっぽが床をぱたんと打った/, /ようやくこちらを向いた/, /カメラを向けると/,
    /前足で顔を隠した/, /膝に前足をかけて/, /戸の前まで見送りにきた/, /最後までそっぽを向いていた/, /そっぽを向いて座っている/, /片目だけ開けた/, /こちらを狙っている/, /足もとまで来て/])
    assert(everyText.some(text => needed.test(text)), `集めた文に ${needed} がある`);
  const texts = [...new Set(everyText)];
  assert(texts.length >= 30, `反応の文が十分にある（${texts.length}）`);
  for (const text of texts) {
    if (text.startsWith("LINE:")) { assert(!/。$/.test(text), `台詞の末尾に「。」を付けない: ${text}`); continue; }
    assert(/。$/.test(text), `地の文は「。」で終える: ${text}`);
    assert(!text.includes("\n"), "手動改行を入れない");
    assert([...text].length <= 48, `全角48字以内: ${text}`);
  }
  // 擬音（猫のそばに大きく出す）は短く、句点を付けない。
  const pops = [...new Set(everyPop)];
  assert(pops.length >= 15, `擬音が十分にある（${pops.length}）`);
  for (const pop of pops) assert([...pop].length <= 5 && !/[。、\n]/.test(pop), `擬音は5字以内・句読点なし: ${pop}`);
  // 「？」の文は短く、「。」で終える。画面の道具（なでる・じゃらし・ブラシ・おやつ）と、しるし（ごきげん・吹き出し）が載っている。撮影も上の道具に載る。
  const helpRows = HELP.flatMap(group => group.rows);
  const visitorHelpRows = [...VISITOR_HELP.open.rows, ...VISITOR_HELP.known.rows];
  for (const row of [...helpRows, ...visitorHelpRows]) assert(/。$/.test(row.text) && [...row.text].length <= 30, `あそびかたの文は30字以内: ${row.text}`);
  for (const name of ["なでる", "じゃらし", "ブラシ", "おやつ", "ごきげん", "なかよし", "吹き出し", "見守る", "撮影", "もようがえ", "てつこ手帳", "帰る"]) assert(helpRows.some(row => row.name === name), `あそびかたに ${name} がある`);
  assert.equal(new Set(helpRows.map(row => row.icon)).size, helpRows.length, "あそびかたのアイコンは重ならない（検査の目印を兼ねる）");
  assert(helpRows.find(row => row.name === "撮影").text.includes(String(PHOTO_HEARTS)), "撮影に要るハートの数が載っている");
  const strings = [...texts, ...pops, ...helpRows.map(row => row.text), ...visitorHelpRows.map(row => row.text), ...MOODS.flatMap(mood => [mood.label, mood.shyLabel || ""]), ...MOMENTS.flatMap(m => [m.name, m.hint]), ...PROPS.flatMap(p => [p.name, p.from]),
    ...BOND_GIFTS.flatMap(gift => [gift.name, gift.memo])];
  for (const text of strings) assert(!/テツコ|ヤニネコ/.test(text), `旧表記を使わない: ${text}`);
  for (const mood of MOODS) assert(/。$/.test(mood.label) && (!mood.shyLabel || /。$/.test(mood.shyLabel)));
}

// ソース走査: モデルは DOM・保存・報酬の API を持たない。確定点は来訪記録と _tetsuko_time 以外を書かない
// （体力の加算・toast は呼び出し側 ch3-tokyo-daily.js）。
{
  // コメントの説明文（「呼び出し側が addStamina(12)」等）には当たらないよう、コードだけを見る。
  const code = file => fs.readFileSync(new URL(file, import.meta.url), "utf8").replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "").replace(/\s\/\/ .*$/gm, "");
  const model = code("../js/minigames/tetsuko-model.js");
  for (const banned of ["document.", "window.", "localStorage", "addStamina", "gainAffinity", "earnStat", "addMoney", "earnSceneCompletion", "save()", "value.flags["])
    assert(!model.includes(banned), `モデルは ${banned} を使わない`);
  const time = code("../js/minigames/tetsuko-time.js");
  for (const banned of ["addStamina", "gainAffinity", "earnStat", "addMoney", "earnSceneCompletion", "paidAction", "spinReel"])
    assert(!time.includes(banned), `てつこといっしょの画面と確定点は ${banned} を使わない（回復は呼び出し側）`);
  const writes = [...time.matchAll(/value\.flags\[([A-Z_]+)\]\s*=/g)].map(match => match[1]);
  assert.deepEqual([...new Set(writes)].sort(), ["OUTINGS_FLAG", "TETSUKO_TIME_FLAG"], "確定点が書くのは2つの記録だけ");
}

// てつこメモ（手帳の一言）と、絵の差し替え表（tetsuko-art.js）。
{
  for (const moment of MOMENTS) {
    assert(/。$/.test(moment.memo) && [...moment.memo].length <= 48, `てつこメモは地の文・48字以内: ${moment.memo}`);
    assert(!/テツコ|ヤニネコ/.test(moment.memo));
  }
  // #2690 の12枚と、#3214（TKT26）の跳ぶ・空振り・鳴く・つつく、スコ座りと後ろ足で立つ姿
  const POSES = ["loaf", "crouch", "reach", "hug", "groom", "yawn", "belly", "rub", "walk_a", "walk_b", "lookback", "stretch", "leap", "flop", "mew", "poke", "suko", "stand"];
  const hints = new Set(MOMENTS.map(moment => moment.art).filter(Boolean));
  for (const kind of ["pet", "play", "play", "play", "catch", "brush", "brush", "treat", "watch"]) {
    const reaction = act(createSession(save({ count: 4 })), kind);
    if (reaction?.art) hints.add(reaction.art);
  }
  const session = createSession(save({ count: 4, day: 7 }));
  for (const slot of SLOTS) for (const prop of PROPS) placeProp(session, slot, prop.id);
  for (let i = 0; i < 60; i += 1) { const reaction = autonomous(session); if (reaction.art) hints.add(reaction.art); }
  for (const hint of hints) assert(POSES.includes(hint), `しぐさは採用済みの絵のどれか: ${hint}`);
  const { ART_READY, artAttrs } = await import("../js/minigames/tetsuko-art.js");
  // quick の CI は画像を取らない（sparse checkout）ので、手元のファイルではなく Git に登録済みかで確かめる。
  const tracked = new Set(execFileSync("git", ["ls-files", "--", "remake/img/ui/tetsuko/", "remake/img/backgrounds/"],
    { cwd: new URL("../../", import.meta.url), encoding: "utf8" }).split("\n").filter(Boolean));
  const exists = rel => tracked.has(`remake/img/ui/tetsuko/${rel}`);
  for (const cat of VISITORS) for (const variant of ["", "_act"]) assert(exists(`guest_${cat.id}${variant}.webp`), `${cat.name}の姿とタップしたしぐさがある`);
  for (const pose of ART_READY.poses) {
    assert(POSES.includes(pose));
    const file = `cat_${pose}.${pose === "suko" || pose === "stand" ? "svg" : "webp"}`;
    assert(exists(file), `届いたしぐさの絵がある: ${file}`);
  }
  // 小物は、CSS が読むファイルが全部そろっていること（箱とベッドとケージは手前の層も・おやつは前後2枚・じゃらしは先と棒・ブラシはカーソルも）。
  const PROP_FILES = { box: ["prop_box.webp", "prop_box_front.webp"], bed: ["prop_bed.webp", "prop_bed_front.webp"],
    cage: ["prop_cage.svg", "prop_cage_front.svg"],
    plate: ["prop_plate_full.webp", "prop_plate_empty.webp"], teaser: ["prop_teaser_tip.webp", "prop_teaser_stick.webp"],
    brush: ["prop_brush.webp", "prop_brush_cursor.png"], lap: ["prop_lap.webp"], tunnel_tail: ["prop_tunnel_tail.webp"] };
  for (const prop of ART_READY.props) {
    assert(PROPS.some(item => item.id === prop) || PROP_FILES[prop], `小物の名前は依頼した物: ${prop}`);
    for (const file of PROP_FILES[prop] || [`prop_${prop}.webp`]) assert(exists(file), `届いた小物の絵がある: ${file}`);
  }
  const css = fs.readFileSync(new URL("../css/tetsuko-time.css", import.meta.url), "utf8");
  for (const prop of ART_READY.props.filter(id => PROPS.some(item => item.id === id)))
    assert(css.includes(`[data-art-props~="${prop}"] .tt-prop[data-prop="${prop}"] > .tt-prop-back`), `小物の絵を出す CSS がある: ${prop}`);
  // UI: 組の部品は全部の状態、シートは1つずつ切り出した絵が全部そろっていること（#3213）。
  const { TK_ICONS } = await import("../js/minigames/tetsuko-art.js");
  const UI_FILES = {
    tk_logo: ["ui_tk_wordmark.svg"],
    tk_icons: TK_ICONS.map(name => `ui_tk_icon_${name}.webp`),
    tk_fx: ["heart", "spark", "note", "sweat", "fur", "paw", "purr", "puff"].map(name => `ui_tk_fx_${name}.webp`),
    tk_token: ["ui_tk_token.webp", "ui_tk_token_pressed.webp", "ui_tk_token_active.webp"],
    tk_tab: ["ui_tk_tab.webp", "ui_tk_tab_pressed.webp", "ui_tk_tab_door.webp"],
    tk_heart: ["ui_tk_heart.webp", "ui_tk_heart_empty.webp"],
    tk_book: ["ui_tk_book.webp", "ui_tk_book_spine.webp"],
    tk_flap: ["ui_tk_flap.webp", "ui_tk_packtape.webp"],
  };
  for (const part of ART_READY.ui) for (const file of UI_FILES[part] || [`ui_${part}.webp`]) assert(exists(file), `届いたUIの絵がある: ${file}`);
  // CSS が読む小物・しぐさ・専用テーマの絵は、どれも登録済み（名前の書き間違いで 404 にしない）。
  // 紙×ラベンダーの ui_*（#2691・採用しない）の規則は ART_READY に名前が無いので読まれない。ここでは数えない。
  for (const file of ["../css/tetsuko-time.css", "../css/tetsuko-theme.css", "../css/tetsuko-portrait.css"]) {
    const text = fs.readFileSync(new URL(file, import.meta.url), "utf8");
    for (const [, name] of text.matchAll(/url\("\.\.\/img\/ui\/tetsuko\/((?:ui_tk_|cat_|prop_|meal_|title_alley_)[^"]+)"\)/g)) assert(exists(name), `${file} が読む絵がある: ${name}`);
  }
  // 新しい理由の書いてある素材は、CSS の描画を絵に替えている（膝・しっぽ・札・ハートなど）。
  const themeCss = fs.readFileSync(new URL("../css/tetsuko-theme.css", import.meta.url), "utf8");
  for (const part of ART_READY.ui.filter(name => name.startsWith("tk_"))) assert(themeCss.includes(`[data-art-ui~="${part}"]`), `専用テーマの絵を使う CSS がある: ${part}`);
  assert(css.includes('[data-art-props~="tunnel_tail"]') && css.includes('[data-art-props~="lap"]'), "膝としっぽの絵を使う CSS がある");
  if (ART_READY.background) assert(tracked.has("remake/img/backgrounds/bg_mukai_backdoor_day.webp"), "裏口の絵がある");
  assert.deepEqual(Object.keys(artAttrs()).sort(), ["artBg", "artProps", "artScenes", "artUi"]);
  // 膝の一枚絵（2026-11-27）: 膝で寝る・膝に乗ってきた、の2枚。重ね合わせの絵（prop_lap＋猫の絵）の代わりに出す。
  // 図鑑の「膝で寝る」は、この一枚絵から小さな絵を作る。CSS は、一枚絵が出ている間、猫の立ち絵を隠す。
  const { hasScene, sceneUrl, giftUrl } = await import("../js/minigames/tetsuko-art.js");
  assert.deepEqual(ART_READY.scenes, ["lap_nap", "lap_sit"]);
  for (const scene of ART_READY.scenes) assert(exists(`scene_${scene}.webp`), `膝の一枚絵がある: scene_${scene}.webp`);
  assert.equal(MOMENTS.find(moment => moment.id === "lap_nap").scene, "lap_nap");
  for (const moment of MOMENTS) if (moment.scene) assert(hasScene(moment.scene), `図鑑の一枚絵は届いた物だけ: ${moment.scene}`);
  assert.match(sceneUrl("lap_nap"), /ui\/tetsuko\/scene_lap_nap\.webp/);
  assert.equal(sceneUrl("lap_dance"), null, "届いていない絵は読みに行かない");
  assert(css.includes('.tt-cat[data-scene="lap"] :is(.tt-cat-body, .tt-cat-shadow) { opacity: 0; }'), "一枚絵の間は、猫の立ち絵・しぐさの絵と影を隠す");
  assert(css.includes('[data-art-scenes~="lap_nap"] .tt-lap[data-scene]'), "膝の一枚絵を出す CSS がある");
  // おみやげの絵（節目の3つ）
  assert.deepEqual(ART_READY.gifts, BOND_GIFTS.map(gift => gift.id));
  for (const gift of BOND_GIFTS) { assert(exists(`gift_${gift.id}.webp`), `おみやげの絵がある: gift_${gift.id}.webp`); assert.match(giftUrl(gift.id), /gift_/); }
  assert.equal(giftUrl("gold"), null);
}

// おねだりには実際に選べる手を案内する。「見守る」のボタンはない。
{
  const session = createSession(save({ count: 5 }));
  const hint = wish => careHint(session, { wish });
  assert.match(hint({ kind: "decor", prop: "box" }), /ほか.*もようがえ.*段ボール箱/);
  assert.match(hint({ kind: "watch" }), /待って/);
  assert.match(hint({ kind: "play" }), /じゃらし/);
  assert.match(careHint(session, { warn: true }), /手を止め/);
  assert.equal(careHint({ ...session, ended: true }, { kind: "play" }), "");
}

// 縦の庭は画面の横幅そのもの。膝、三つの置き場所、ジャンプの両端、実際のタッチ位置を検査する。
for (const [width, height] of [[320, 568], [390, 664], [390, 844], [430, 932], [640, 1024]]) {
  const w = 640, k = width / w, h = (height - 126) / k;
  const layout = yardLayout(w, h);
  const { spots, lapHeight, leap, hand, plate } = layout;
  const props = { bench: "cushion", floor: "box", bed: "bed" };
  const place = (cat, free) => catPlacement(layout, cat, props, free);
  const seat = place({ spot: "bench", pose: "sit" });
  assert.equal(seat.y, spots.bench.y - 18 * .88, "自然に座る時も座布団の厚みを反映する");
  assert.equal(place({ spot: "bench", inside: "cushion" }).y, seat.y);
  assert.equal(place({ spot: "bench", art: "stretch" }).support, "", "地面に下りたら座布団の高さを引き継がない");
  assert.equal(place({ spot: "lap", pose: "sit" }).y, spots.floor.y, "膝の絵がない時に膝の高さで座らない");
  assert.equal(place({ spot: "lap", pose: "lap" }).y, spots.lap.y);
  assert.equal(place({ spot: "floor", inside: "box" }).y, spots["slot-floor"].y);
  const landing = { x: leap.min, y: leap.y };
  assert.equal(place({ spot: "front" }).s, leap.s);
  assert.equal(place({ spot: "floor", art: "hug" }, landing).s, place({ spot: "floor" }).s, "着地しても体格を変えない");
  assert.equal(place({ spot: "bench", inside: "cushion", face: "sleep" }).s, seat.s, "座布団では寝ても同じ体格");
  assert.equal(place({ spot: "floor" }, landing).x, landing.x, "飛びついた後は着地点に座る");
  assert.equal(place({ spot: "floor", inside: "box" }, landing).x, spots["slot-floor"].x, "箱に入る時は着地点から離れる");
  for (const [prop, size] of [["bed", 290], ["cage", 330]]) {
    const half = size * slotZoom("bed", prop) / 2;
    assert(spots["slot-floor"].x + 330 * slotZoom("floor", "box") / 2 < spots.bed.x - half, "箱と寝床が重ならない");
    assert(spots.bed.x + half < w, "寝床が画面内に収まる");
  }
  for (const y of [spots.front.y, spots.floor.y, leap.y]) {
    assert(y - 40 > Math.max(spots["slot-floor"].y, spots.bed.y), "床の手前で座る時と着地時の足元は小物の影より下");
  }
  assert(plate.x > spots.floor.x && plate.x + 70 < w && plate.y === spots.floor.y, "小皿は猫が近づく先の口元に置く");
  assert.deepEqual(Object.keys(spots), ["bench", "floor", "bed", "front", "lap", ...SLOTS.map(slot => "slot-" + slot)]);
  for (const [at, point] of Object.entries(spots)) {
    const scale = at === "lap" ? 1.32 : 1.03;
    assert(point.x - 135 * scale >= 10 && point.x + 135 * scale <= w - 10, at + " 左右に余白が残る");
    assert(point.y - 280 * scale >= 0 && point.y <= h, at + " 操作の板に重ならない");
  }
  const lapCenter = h - lapHeight * 5 / 9;
  assert(lapHeight * 14 / 9 >= w, "膝は左右まで続く");
  assert(lapCenter < spots.lap.y && lapCenter > spots.lap.y - 280 * 1.32, "膝の猫をなでられる");
  assert(lapHeight * 430 / 900 < w - 40, "膝の猫は左右に切れない");
  assert(hand.x > w && hand.y < h, "じゃらしの手元は庭のすぐ右");
  assert(leap.max - leap.min >= w * .42, "庭の4割以上を跳び回れる");
  for (const x of [leap.min, w / 2, leap.max]) {
    for (const [art, span] of [["leap", 232], ["flop", 205], ["walk_a", 208], ["walk", 166], ["crouch", 177]]) {
      const cx = poseCenter(x, w, art, leap.s), reach = span * leap.s;
      assert(cx - reach >= 10 && cx + reach <= w - 10 && leap.y >= 280 * leap.s + 190 && leap.y < h,
        art + " は体格を変えずに左右の端でも庭に収まる");
      if (art === "crouch") assert.equal(cx, x, "伏せたとき狙った着地点に届く");
    }
    const node = { offsetWidth: w, getBoundingClientRect: () => ({ left: 8, top: 36, width }) };
    const point = localPoint(node, 8 + x * k, 36 + leap.y * k);
    assert(Math.abs(point.x - x) < .01 && Math.abs(point.y - leap.y) < .01, "指の座標が拡縮後の着地点と一致");
  }
}

// 休憩中もおねだりと小物への反応は止めず、気まぐれな移動だけを控える。
{
  const s = createSession(save({ count: 3, day: 33 }));
  s.nextWishTick = 0;
  assert.equal(autonomous(s, { resting: true }).id, "ask");
  const cat = s.cat;
  for (let i = 0; i < 2; i++) assert(autonomous(s, { resting: true }).quiet);
  assert.equal(s.cat, cat);
  placeProp(s, "floor", "ball");
  assert.equal(autonomous(s, { resting: true }).id, "ball_watch");
}
// 腰を沈めてから離陸し、着地後に前足で衝撃を受け止める。空中での水平速度は一定。
{
  assert.deepEqual(hopAt(.11), { flight: 0, dip: 1 });
  assert(Math.abs(hopAt(.51).flight - .5) < 1e-8);
  assert.equal(hopAt(.9).flight, 1);
  assert(hopAt(.9).dip > .99);
  for (let i = 23; i < 80; i++) {
    const { flight, dip } = hopAt(i / 100);
    assert(Math.abs(flight - hopAt((i - 1) / 100).flight - 1 / 58) < 1e-8);
    assert.equal(dip, 0);
  }
}

// 4本すべてに独立した踏み出しがあり、接地中の足は地面を滑らない。
for (const distance of [64, 162, 311]) {
  const steps = Array.from({ length: 241 }, (_, i) => gait(distance, i / 240).feet);
  const peaks = new Set();
  for (let paw = 0; paw < 4; paw++) {
    const heights = steps.map(step => step[paw].lift);
    assert(Math.max(...heights) > 28 && Math.min(...heights) === 0);
    peaks.add(heights.indexOf(Math.max(...heights)));
    for (let i = 1; i < steps.length; i++) {
      const before = steps[i - 1][paw], after = steps[i][paw];
      if (!before.lift && !after.lift) assert(Math.abs(after.dx - before.dx + distance / 240) < 1e-8);
    }
  }
  assert.equal(peaks.size, 4, "手前と奥の後ろ足・前足は別々に上がる");
  assert(steps.every(feet => feet.filter(foot => foot.lift === 0).length >= 2), "歩行中は常に2本以上が接地");
}

// 見守る初回だけの発見を、膝に乗ってくる時や見守った後に案内しない。
{
  const ready = createSession(save({ count: 4, record: { affection: 60 } }));
  ready.joy = RARE_HEARTS * 20;
  ready.found = MOMENTS.filter(moment => moment.id !== "paws_together").map(moment => moment.id);
  assert.notEqual(discoveryGuide(ready, "paws_together").id, "paws_together", "膝に乗ってくる時は、前足をそろえる案内をしない");
  for (const count of [0, 1, 4]) for (const mood of MOODS) for (const watches of [0, 1, 2]) {
    const session = createSession(save({ count }));
    session.mood = mood.id;
    session.watches = watches;
    session.found = MOMENTS.filter(moment => moment.id !== "paws_together").map(moment => moment.id);
    const reachable = watches === 0 && !lapReady(session);
    assert.equal(discoveryGuide(session, "paws_together").id === "paws_together", reachable,
      `前足をそろえる案内は今できる時だけ: ${count}/${mood.id}/${watches}`);
    if (reachable) assert.equal(act(session, "watch").moment, "paws_together");
  }
}

// 次の一手・模様替えの反応・撤去の回帰。旧セーブの確定点は変えない。
{
for(let count=0;count<5;count++) {
 const s=createSession(save({ count }));
 assert.equal(discoveryGuide(s).kind,'play');
 act(s,'play');act(s,'play');assert.match(discoveryGuide(s).text,/もうひと振り/);
 act(s,'play');assert(s.found.includes('first_paw'));
 assert.notEqual(discoveryGuide(s).id,'first_paw');
 if(count>0){assert.equal(discoveryGuide(s).kind,'play');assert.equal(discoveryGuide(s).id,'hug_toy');act(s,'catch');assert(s.found.includes('hug_toy'));}
 placeProp(s,'floor','box');const a=autonomous(s);assert.equal(a.id,'box_peek');
 assert.equal(s.cat.inside,'box');placeProp(s,'floor',null);assert.equal(s.cat.inside,null);
 assert.equal(s.curiousProp,null);
 placeProp(s,'floor','ball');assert.equal(autonomous(s).id,'ball_watch');
 assert(!('curiousProp' in sessionResult(s)));
}
const s=createSession(save({ count: 0 }));assert.notEqual(discoveryGuide(s,'lap_nap').id,'lap_nap');
assert.equal(discoveryGuide(s,'box_peek').kind,'decor');
console.log('discovery loop / immediate prop curiosity / removal / stage gates: PASS');

}
// 初回（様子見）から次回のごはんを用意できる。2回目からは小物・ふれあい・ごきげん満タンでも三毛が初来訪。数えるのは猫ごとに一日一回。
{
  assert.equal(VISITOR_UNLOCK_STAGE, 1);
  const value = save({ count: 0, day: 10 });
  let session = createSession(value);
  assert.equal(canMeetVisitors(session), false);
  session.peakReady = true;
  assert.equal(peakReaction(session).visitorLine, null);
  placeProp(session, "floor", "ball");
  assert.equal(visitorTick(session), null);
  assert(leaveVisitorFood(session));
  assert.equal(session.yard.record.foodDay, 11);
  assert.equal(openVisitorYard(session), null, "初日に置いたごはんにその場では来ない");
  assert.equal(session.yard.guests.length, 0);

  // 段階1（顔なじみ・2回目）では「気を許す」やごきげん満タンなしでも、小物を置く・ふれあいで過ごすだけで三毛が初来訪する。
  value.flags[OUTINGS_FLAG].tetsuko = 1;
  {
    const byProp = createSession(value, { visitKey: tetsukoVisitKey(value) });
    assert.equal(byProp.stage, 1);
    assert(canMeetVisitors(byProp) && !knowsVisitors(byProp));
    assert.equal(openVisitorYard(byProp), null);
    assert(placeProp(byProp, "floor", "ball"));
    const arriveText = visitorTick(byProp);
    assert.match(arriveText, /三毛/);
    assert(/。$/.test(arriveText) && [...arriveText].length <= 48);
    assert(knowsVisitors(byProp) && byProp.yard.firstVisitor === true);
    // 2回目の段階でも、三毛との出会い後に買った品・置き餌は確定点で精算される。
    const buySave = save({ count: 1, day: 10 });
    buySave.money = 1000;
    const buySession = createSession(buySave, { visitKey: tetsukoVisitKey(buySave) });
    placeProp(buySession, "floor", "ball");
    assert.match(visitorTick(buySession), /三毛/);
    assert(orderCatItem(buySession.wallet, "temari"));
    assert(leaveVisitorFood(buySession, "fish"));
    assert.equal(settleTetsukoTime(buySave, { ...sessionResult(buySession), meaningful: true, played: true }).committed, true);
    assert.equal(buySave.money, 1000 - CAT_DECOR[0].price - catMeal("fish").price);
    assert.deepEqual(readTetsukoRecord(buySave).shop.owned, ["temari"]);
    assert.equal(readTetsukoRecord(buySave).visitors.meal, "fish");
  }
  {
    const byCare = createSession(value, { visitKey: tetsukoVisitKey(value) });
    // 何もしない間は来ない。ふれあった後、3拍目で三毛が顔を出す（ごきげん満タン不要）。
    for (let i = 0; i < 3; i++) assert.equal(visitorTick(byCare), null);
    assert.equal(knowsVisitors(byCare), false);
    act(byCare, "pet");
    assert.equal(visitorTick(byCare), null);
    assert.equal(visitorTick(byCare), null);
    assert.match(visitorTick(byCare), /三毛/);
    assert(knowsVisitors(byCare) && byCare.yard.firstVisitor === true);
  }

  session = createSession(value, { visitKey: tetsukoVisitKey(value) });
  assert.equal(openVisitorYard(session), null);
  session.peakReady = true;
  assert.match(peakReaction(session).visitorLine, /三毛/);
  assert(knowsVisitors(session) && session.yard.firstVisitor === true);
  leaveVisitorFood(session);
  const first = { ...sessionResult(session), played: true };
  assert(settleTetsukoTime(value, first).committed);
  assert.equal(settleTetsukoTime(value, first).committed, false);
  assert.deepEqual(readTetsukoRecord(value).visitors, { visits: { calico: 1 }, foodDay: 11, appleDay: null, photo: null });

  // 通常の来客率はなかよし（肉球0〜5）に応じて緩やかに上がる。買い置き分は必ず来る。
  for (let level = 0; level <= 5; level++) {
    const bare = createSession(save({ count: 2, record: { affection: level * BOND_STEP, visitors: { visits: { calico: 1 } } } }));
    const withProp = createSession(save({ count: 2, record: { affection: level * BOND_STEP, props: { floor: "box" }, visitors: { visits: { calico: 1 } } } }));
    assert(Math.abs(visitorArrivalRate(bare, null) - (BASE_ARRIVAL + level * BOND_ARRIVAL_STEP)) < 1e-9);
    assert(Math.abs(visitorArrivalRate(withProp, null) - (BASE_ARRIVAL + level * BOND_ARRIVAL_STEP + PROP_ARRIVAL_BONUS)) < 1e-9);
    const usual = catMeal("usual");
    assert(Math.abs(visitorArrivalRate(bare, usual) - (usual.arrival + (1 - usual.arrival) * level * BOND_ARRIVAL_STEP)) < 1e-9);
    assert(visitorArrivalRate(bare, usual) < visitorArrivalRate(bare, catMeal("fish")), "なかよし最大でも無料小皿が有料ごちそうの来客率を追い抜かない");
    assert(visitorArrivalRate(withProp, usual) <= MAX_ARRIVAL, "通常の抽選は上限 98% を超えない");
    for (const meal of CAT_MEALS.filter(item => item.price)) assert.equal(visitorArrivalRate(withProp, meal), 1);
  }
  {
    const sample = affection => {
      let arrives = 0, rare = 0;
      for (let d = 1; d <= 4000; d++) {
        const s = createSession(save({ count: 2, day: d, record: { affection, visitors: { visits: { calico: 1 } } } }));
        openVisitorYard(s);
        if (s.yard.guests.length) {
          arrives++;
          if (VISITORS.find(cat => cat.id === s.yard.guests[0].id)?.friend) rare++;
        }
      }
      return { arriveRate: arrives / 4000, rareRate: rare / arrives };
    };
    const low = sample(0), high = sample(JOY_MAX);
    assert(high.arriveRate > low.arriveRate + .14, `肉球5つは肉球0より来客率が高い (${low.arriveRate} -> ${high.arriveRate})`);
    assert(Math.abs(low.arriveRate - BASE_ARRIVAL) < .03);
    assert(Math.abs(high.arriveRate - (BASE_ARRIVAL + 5 * BOND_ARRIVAL_STEP)) < .03);
    assert(Math.abs(high.rareRate - catMeal("usual").rare) < .025, "似顔猫率はなかよしで変えない");
  }

  const arrivals = (day, foodDay, affinity = {}) => {
    const next = createSession(save({ count: 4, day, affinity, record: { visitors: { visits: { calico: 1 }, foodDay } } }));
    openVisitorYard(next);
    return next.yard.guests.map(cat => cat.id);
  };
  let fedDays = 0, bareDays = 0;
  for (let day = 1; day <= 100; day++) {
    const fed = arrivals(day, day), bare = arrivals(day, null);
    assert.deepEqual(arrivals(day, day), fed);
    assert.deepEqual(arrivals(day, day - 1), bare, "過ぎた日の置き餌は来訪率を上げない");
    assert.deepEqual(arrivals(day, day + 1), bare, "置いた当日は来訪率を上げない");
    if (fed.length) fedDays++;
    if (bare.length) bareDays++;
  }
  assert(fedDays > bareDays + 25 && fedDays < 100 && bareDays > 0);
  const firstGuests = Array.from({ length: 900 }, (_, i) => arrivals(i + 1, i + 1, { adam: 66 })[0]).filter(Boolean);
  const rate = firstGuests.filter(id => VISITORS.find(cat => cat.id === id)?.friend).length / firstGuests.length;
  assert(rate > .025 && rate < .06, "ダブアポは気ままな来訪のレア枠だけに現れる");
  assert(firstGuests.includes("white") && firstGuests.includes("mackerel"));
  assert(!VISITORS.some(cat => cat.id === "grape"));
  value.day++;
  session = createSession(value, { visitKey: tetsukoVisitKey(value) });
  session.yard.random = () => .96;
  assert.match(openVisitorYard(session), /足あと/);
  session.yard.random = () => .5;
  assert(placeProp(session, "floor", "ball"));
  assert.match(visitorTick(session), /ハチワレ/);
  assert.equal(session.yard.record.visits.tuxedo, 1);
  for (let i = 0; i < 9; i++) visitorTick(session);
  assert.equal(session.yard.guests.length, 0);
  placeProp(session, "floor", null);
  placeProp(session, "floor", "ball");
  visitorTick(session);
  assert.equal(session.yard.record.visits.tuxedo, 1);
  leaveVisitorFood(session);
  assert.equal(settleTetsukoTime(value, { ...sessionResult(session), played: true }).committed, false);
  const quiet = readTetsukoRecord(value);
  assert.equal(quiet.visitors.foodDay, 12);
  assert.equal(quiet.props.floor, "ball");
  assert.equal(quiet.affection, first.care, "猫と小皿だけの日にふれあいの報酬を重ねない");

  const regulars = { visits: { calico: 2, tuxedo: 2 } };
  session = createSession(save({ count: 6, day: 14, record: { visitors: regulars } }));
  session.yard.random = () => 0;
  assert.match(openVisitorYard(session), /サバトラ/);
  session.peakReady = true;
  assert.match(peakReaction(session).visitorLine, /輪になって/);
  assert(takeGatheringPhoto(session));
  assert.deepEqual(sessionResult(session).visitors.photo, { day: 14, night: true, cats: ["calico", "tuxedo"] });
  assert.equal(session.yard.record.visits.calico, 3);
  assert.equal(session.album.length, 0);
  session = createSession(save({ count: 5, met: { adam: true }, record: { visitors: { visits: { calico: 1 } } } }));
  assert(placeProp(session, "floor", "ball"));
  visitorTick(session);
  assert.equal(session.yard.record.visits.double_apple, undefined);
  assert.equal(offerVisitorApple(session), null);
  assert.match(visitorTrick(session, "tuxedo"), /打ち返した/);
  assert(placeProp(session, "bench", "cushion"));
  { const rolls = [.98, 0]; session.yard.random = () => rolls.shift() ?? .4; }
  assert.match(visitorTick(session), /ダブアポ/);
  assert.equal(session.yard.firstLookalike.friend, "adam");
  const careBeforeApple = [session.turns, session.joy, session.treatDay];
  const firstApple = offerVisitorApple(session);
  assert.match(firstApple.text, /りんごをひとかけ/);
  assert.match(firstApple.thought, /なんか、アダムさんみたい/);
  assert.equal(offerVisitorApple(session), null);
  assert.deepEqual([session.turns, session.joy, session.treatDay], careBeforeApple);
  assert.match(visitorTrick(session, "double_apple"), /てつこに真ん中を空け/);
  assert.equal(visitorTrick(session, "black"), null);
  const appleTomorrow = createSession(save({ count: 5, met: { adam: true }, day: session.day + 1, record: sessionResult(session) }));
  assert.equal(appleTomorrow.yard.record.appleDay, session.day);
  placeProp(appleTomorrow, "bench", null);
  placeProp(appleTomorrow, "bench", "cushion");
  { const rolls = [.98, 0]; appleTomorrow.yard.random = () => rolls.shift() ?? .4; }
  visitorTick(appleTomorrow);
  assert.equal(offerVisitorApple(appleTomorrow).thought, null, "翌日もりんごは食べる。はじめの第一印象は一度だけ");
  assert.equal(appleTomorrow.yard.firstLookalike, null, "初対面の会話は同じ子に繰り返さない");
  assert.deepEqual(readVisitors({ visits: { grape: 4, calico: 1, tuxedo: 2 }, photo: { cats: ["calico", "grape", "tuxedo"], day: 5 } }).photo.cats,
    ["calico", "tuxedo"], "引退した猫を含む旧写真でも、残りの集会の顔ぶれを保つ");
  assert.deepEqual(readVisitors({ visits: { unknown: 2, calico: -2, black: Infinity }, foodDay: "10", appleDay: 8, photo: {} }),
    { visits: {}, foodDay: null, appleDay: null, photo: null });
}
// 好感度は抽選に使わず、面識ははじめの呼び方にだけ使う。
{
  const locals = VISITORS.filter(cat => cat.friend);
  assert.equal(locals.length, 8);
  const record = { props: { floor: "ball", bench: "cushion" }, visitors: { visits: { calico: 1 } } };
  const pick = (value, roll) => {
    const s = createSession(value);
    s.yard.lure = "ball"; s.yard.random = () => roll;
    visitorTick(s); return s.yard.guests[0]?.id;
  };
  for (const cat of locals) {
    const value = save({ count: 5, record, affinity: { [cat.friend]: 65 } });
    const before = pick(value, .99); value.affinity[cat.friend]++;
    assert.equal(pick(value, .99), before);
    assert.notEqual(pick(value, .5), cat.id);
    assert(cat.calls.length >= 2 && cat.pitch > 0 && cat.trick || cat.id === "double_apple");
    const yard = createSession(value).yard; yard.familiar.delete(cat.friend);
    assert.equal(visitorComment(cat, yard), cat.observation);
    yard.familiar.add(cat.friend); assert.equal(visitorComment(cat, yard), cat.comment);
    assert.equal(pendingCatSouvenir(value, cat.friend), null);
    const visits = { ...record.visitors.visits, [cat.id]: 1 };
    value.flags[TETSUKO_TIME_FLAG] = { visitors: { visits } };
    assert.equal(pendingCatSouvenir(value, cat.friend)[0], cat.id);
    assert.equal(pendingCatSouvenir(value, "mashiro"), null);
    value.flags[TETSUKO_TIME_FLAG].visitors.told = [cat.id];
    assert.equal(pendingCatSouvenir(value, cat.friend), null);
    assert.deepEqual(readTetsukoRecord(value).visitors.told, [cat.id]);
  }
  const lover = save({ count: 5, record, lovers: ["minto"] });
  assert.equal(pick(lover, .99), pick(save({ count: 5, record }), .99));

  const samples = Array.from({ length: 2400 }, (_, i) => {
    const s = createSession(save({ count: 5, day: i + 1, record }));
    s.peakReady = true; peakReaction(s); return s.yard.guests[0].id;
  });
  const rare = samples.filter(id => locals.some(cat => cat.id === id));
  assert.equal(new Set(rare).size, locals.length);
  assert(rare.length / samples.length > .025 && rare.length / samples.length < .06);
  assert(samples.filter(id => ["tuxedo", "black", "calico", "white", "mackerel"].includes(id)).length > samples.length * .94);
  const leader = save({ count: 5, record: { visitors: { visits: { calico: 2, tuxedo: 2, double_apple: 3 } } } });
  assert.notEqual(pick(leader, .99), "tonari");
  const s = createSession(leader); s.yard.random = () => .99; s.peakReady = true; peakReaction(s);
  assert(s.yard.gathering && s.yard.record.gathered);
  assert(s.yard.guests.some(cat => cat.id === "double_apple"), "来たことのある常連は好感度によらず集会に戻れる");
  leader.flags[TETSUKO_TIME_FLAG] = sessionResult(s);
  assert.equal(pick(leader, .99), "tonari");
  assert.equal(readTetsukoRecord(leader).visitors.visits.double_apple, 4);
  // 置き餌・買い切り・買い直しの防止・再確定・残高不足。途中で中断すればセーブの財布はそのまま。
  for (const meaningful of [true, false]) {
    const value = save({ count: 5, day: 60, record }); value.money = 900;
    const session = createSession(value, { visitKey: tetsukoVisitKey(value) });
    assert(orderCatItem(session.wallet, "temari")); assert(!orderCatItem(session.wallet, "temari"));
    assert(!orderCatItem(session.wallet, "sashiko")); session.wallet.equipped = ["temari"];
    assert(leaveVisitorFood(session, "fish")); assert(!leaveVisitorFood(session, "fish"));
    assert.equal(value.money, 900);
    const result = { ...sessionResult(session), meaningful, played: true };
    settleTetsukoTime(value, result); settleTetsukoTime(value, result);
    assert.equal(value.money, 900 - CAT_DECOR[0].price - catMeal("fish").price);
    assert.deepEqual(readTetsukoRecord(value).shop, { owned: ["temari"], equipped: ["temari"] });
    value.day++;
    const next = createSession(value); assert.equal(next.yard.record.foodDay, 61);
    assert.equal(next.yard.record.meal, "fish"); next.yard.random = () => .95; assert(openVisitorYard(next));
    assert.equal(next.yard.record.meal, undefined); assert(!orderCatItem(next.wallet, "temari"));
    next.wallet.equipped = []; assert(!leaveVisitorFood(next, "fish")); assert(leaveVisitorFood(next));
    const quiet = { ...sessionResult(next), played: true, visitKey: tetsukoVisitKey(value) };
    settleTetsukoTime(value, quiet); assert.equal(value.money, 60); assert.deepEqual(readTetsukoRecord(value).shop.equipped, []);
  }
}
{
  const value = save({ count: 0 });
  let reads = 0;
  const read = async id => { assert.equal(id, "ch3_outing_tetsuko_name"); reads++; return true; };
  assert(await hearTetsukoName(value, read)); assert.equal(reads, 0);
  value.flags[OUTINGS_FLAG].tetsuko = 8;
  assert(!await hearTetsukoName(value, async () => false)); assert(!value.flags._tetsuko_name_known);
  assert(await hearTetsukoName(value, read)); assert(await hearTetsukoName(value, read)); assert.equal(reads, 1);
  for (const meal of CAT_MEALS) {
    const counts = { arrives: 0, rare: 0 };
    for (let d = 1; d <= 4000; d++) {
      const visitors = { visits: { calico: 1 }, foodDay: d, meal: meal.id };
      const s = createSession(save({ count: 5, day: d, record: { visitors } }));
      openVisitorYard(s);
      if (s.yard.guests.length) {
        counts.arrives++;
        if (VISITORS.find(cat => cat.id === s.yard.guests[0].id).friend) counts.rare++;
      }
      assert.equal(s.yard.record.meal, undefined);
    }
    if (meal.price) {
      assert.deepEqual(counts, { arrives: 4000, rare: 4000 }, "旧セーブの有料ごはんでも必ず地元の誰かに似た猫が来る");
    } else {
      assert(Math.abs(counts.rare / counts.arrives - meal.rare) < .019, meal.name);
      assert(Math.abs(counts.arrives / 4000 - meal.arrival) < .026, meal.name);
    }
  }
  assert.equal(VISITORS.length, 15); assert.equal(new Set(VISITORS.map(c => c.comment)).size, 15);
}
// 買い置きは本編の通算日で一度だけ。帰った時の精算まで、料金も食数も保存へは反映しない。
{
  const visit = value => createSession(value, { visitKey: tetsukoVisitKey(value) });
  const settle = (value, session) => settleTetsukoTime(value, { ...sessionResult(session), played: true });
  const record = value => readTetsukoRecord(value).visitors;
  assert.deepEqual(CAT_MEALS.map(m => [m.price, m.servings]), [[0, 1], [240, 1], [800, 4], [3200, 20]]);
  for (const meal of CAT_MEALS.filter(item => item.price)) {
    const value = save({ day: 83 });
    value.met = { minto: true };
    value.contacts = [];
    const shop = visit(value);
    assert(leaveVisitorFood(shop, meal.id));
    assert(!leaveVisitorFood(shop), "無料の皿で買い置きを上書きしない");
    assert.equal(openVisitorYard(shop), null);
    assert.equal(record(value).foodDay, null, "LOADや中断で購入は確定しない");
    assert.equal(value.money, 5000);
    assert.deepEqual(settle(value, shop), { committed: false, memoriesSaved: true }, "購入だけなら体力を付けずに保存");
    assert.equal(record(value).servings, meal.servings);
    assert.equal(record(value).foodDay, 84);
    assert.equal(settle(value, shop).committed, false);
    assert.equal(value.money, 5000 - meal.price);
    assert.equal(tetsukoVisits(value), 0);
    value.day += 3;
    // 3章の会話だけの経路で、皿も猫もなくならない。
    assert(settleTetsukoTime(value, { visitKey: tetsukoVisitKey(value), meaningful: true }).committed);
    assert.equal(record(value).servings, meal.servings);
    assert.equal(record(value).meal, meal.id);
    const seen = new Set();
    for (let left = meal.servings; left > 0; left--) {
      value.day += 5;
      if (left === meal.servings - 1) value.chapter = 5;
      const s = visit(value);
      assert(openVisitorYard(s));
      assert.equal(s.yard.servedMeal, meal.id);
      const id = s.yard.mealGuest;
      assert(VISITORS.find(cat => cat.id === id)?.friend);
      if (left === meal.servings) {
        assert.equal(id, "mint", "初めてなら、地元で面識のある相手に似た猫を先に");
        assert(s.yard.guests.some(cat => cat.id === "calico") && s.yard.firstVisitor, "三毛にも会え、手帳が開く");
      }
      if (seen.size < 8) assert(!seen.has(id), "八人分の猫に会えるまで初来訪を優先する");
      seen.add(id);
      assert.equal(record(value).servings, left, "中断しても食数を失わない");
      const retry = visit(JSON.parse(JSON.stringify(value)));
      openVisitorYard(retry);
      assert.equal(retry.yard.mealGuest, id, "LOADしても同じ子がいる");
      assert.equal(openVisitorYard(s), null);
      if (left > 1) assert(!leaveVisitorFood(s, "fish"), "残っている間は買い直さない");
      assert.deepEqual(settle(value, s), { committed: false, memoriesSaved: true }, "出会いだけでも手帳と食数を保存");
      assert.equal(record(value).servings ?? 0, left - 1);
      assert.equal(record(value).foodDay, left > 1 ? value.day + 1 : null);
      assert.equal(value.money, 5000 - meal.price);
      assert.equal(tetsukoVisits(value), 1);
      assert(pendingCatSouvenir(value, "minto"), "地元で本人に話せる");
      assert.equal(settle(value, s).committed, false);
      assert.equal(record(value).servings ?? 0, left - 1);
    }
    assert.equal(seen.size, Math.min(8, meal.servings));
    assert.equal(record(value).meal, undefined);
  }
  // 旧セーブは一食分。集会になっても、時間を置いても、その子に触れられる。
  const value = save({ count: 5, day: 108, record: { visitors: { visits: { calico: 2, tuxedo: 2 }, foodDay: 70, richFood: true } } });
  const session = visit(value);
  assert.equal(record(value).servings, 1);
  openVisitorYard(session);
  session.peakReady = true;
  peakReaction(session);
  assert(takeGatheringPhoto(session));
  assert(session.yard.record.photo.cats.includes(session.yard.mealGuest));
  for (let i = 0; i < 50; i++) visitorTick(session);
  assert(visitorTrick(session, session.yard.mealGuest));
  assert(leaveVisitorFood(session, "bonito"), "最後の一食を出した帰りに補充できる");
  settle(value, session);
  assert.equal(record(value).servings, 4);
  assert.equal(value.money, 4200);
  // 画面から返る残り食数は信用せず、所持金と確定済みの在庫から再計算。
  value.day++;
  const forged = visit(value);
  openVisitorYard(forged);
  forged.yard.record.meal = "tuna";
  forged.yard.record.servings = 999;
  forged.wallet.purchases = ["tuna"];
  settle(value, forged);
  assert.equal(record(value).meal, "bonito");
  assert.equal(record(value).servings, 3);
  assert.equal(value.money, 4200);
  const poor = save({ day: 79 });
  const purchase = visit(poor);
  assert(leaveVisitorFood(purchase, "fish"));
  poor.money = 100;
  settle(poor, purchase);
  assert.equal(poor.money, 100);
  assert.equal(record(poor).foodDay, null);
  assert.equal(record(poor).meal, undefined);
  assert.equal(record(poor).servings, undefined);
}

// 「てつこといっしょ」のタイトルは、mukai の近道がない初回にも実際の来客を予告する。
for (const [meal, expected] of [["usual", "ordinary"], ["bonito", "rare"]]) {
  const value = save({ day: 42, record: { visitors: { foodDay: 42, meal, servings: catMeal(meal).servings } } });
  const before = structuredClone(value);
  assert.equal(previewTetsukoVisitors(value), expected, "三毛と似顔猫が一緒に来る時はレア猫を優先する");
  assert.deepEqual(value, before, "予告だけでは皿数も初対面の記録も変わらない");
}
// まだ三毛と会っていない日でも、撮影できる黒猫がいれば知らせる。
assert.equal(previewTetsukoVisitors(save({ count: 4, day: 47 })), "ordinary");
assert.equal(previewTetsukoVisitors(save({ count: 4, day: 48 })), "");
for (const chapter of [3, 5]) {
  for (let day = 42; day <= 52; day++) {
    const value = save({ count: 4, day, record: { visitors: { visits: { calico: 1 } } } });
    value.chapter = chapter;
    const before = structuredClone(value);
    const session = createSession(value);
    openingReaction(session);
    openVisitorYard(session);
    assert.equal(!!previewTetsukoVisitors(value), session.blackCat || session.yard.guests.length > 0);
    assert.deepEqual(value, before);
  }
}

// #5385 同じひと鳴きが、関係の深まりに合わせて少しずつ分かる。心の声の解禁は肉球3つのまま。
{
  for (const mood of MOODS) {
    assert.notEqual(moodLabel(mood, 1), mood.label);
    assert.equal(moodLabel(mood, 2), mood.label);
  }
  for (const [count, clue] of [/短く鳴いた/, /じゃらしのほう/, /遊びたいのかな/, /遊ぼう、の合図/].entries()) {
    const session = createSession(save({ count }));
    const ask = autonomous(session);
    assert.equal(ask.wish.kind, "play");
    assert.equal(ask.pop, "にゃ");
    assert.match(ask.text, clue);
    assert.equal(tetsukoThought(session, ask), "");
  }
}

// トントンに会った後、誰も来ない時間が続くと一度だけ塀に向かって鳴く。
for (const count of [1, 2, 3]) {
  const session = createSession(save({ count, record: { affection: 60, visitors: { visits: { calico: 1 } } } }));
  session.yard.random = () => .99;
  session.blackCat = false;
  session.nextWishTick = 99;
  const normal = sessionMoodLabel(session);
  for (let i = 0; i < 5; i++) assert.equal(visitorTick(session), null);
  assert.notEqual(autonomous(session).id, "lonely");
  assert.equal(visitorTick(session), null);
  const before = [session.turns, session.joy, session.meaningful];
  autonomous(session); // 静かな拍
  const call = autonomous(session);
  assert.equal(call.id, "lonely");
  assert.deepEqual([session.turns, session.joy, session.meaningful], before);
  if (count === 3) {
    assert.match(call.text, /ほかの猫が来なくて寂しい/);
    assert.match(sessionMoodLabel(session), /寂しい/);
    assert(voiceSet("lonely", 3).has(tetsukoThought(session, call)));
    assert.equal(tetsukoThought({ ...session, bondLevel: 2 }, call), "");
  } else {
    assert.doesNotMatch(call.text + sessionMoodLabel(session), /寂し/);
    assert.match(call.text, count === 1 ? /長く鳴いた/ : /誰かを待って/);
    assert.equal(tetsukoThought(session, call), "");
  }
  for (let i = 0; i < 4; i++) assert.notEqual(autonomous(session).id, "lonely");
  session.yard.lure = "box";
  session.yard.random = () => 0;
  assert(visitorTick(session));
  assert.equal(sessionMoodLabel(session), normal, "来客があると、いつもの気分に戻る");
}
console.log("tetsuko time model and settle: ok");

