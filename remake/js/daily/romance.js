import { shareCatSouvenir } from "./tetsuko-souvenirs.js";
// 恋人システム（master_spec #11 / #24・CLAUDE.md「ヒロイン・好感度・修羅場システム」）。
// 好感度MAX → 交友の締めくくり（daily/bonds.js）→ 恋愛の答えを重ねた相手だけ告白（あげは以外は主人公が踏み出すかどうかから）
// → 付き合う／友達のまま。好感度MAXや訪問回数だけでは告白は起きない（HF05）。
// 恋人の絆（Lv1〜5）はプライベート（LIMEの誘いで行くデート・恋人とのLIME・恋愛イベント）でだけ深まる。
// 第5章では、地元にいる日にLIMEからこちらも恋人をデートに誘える。
// 2人以上と付き合うと、うしろめたさが積もり、大会当日に修羅場が起きる。
// 文面の正本: 告白=data/dialogue/confession.json、節目=lover_events.json、LIME・デート=remake/data/lover.json
import { DB, loadConfessionDialogue } from "../core/data.js";
import { loverCallName } from "../core/romance-hesitation.js";
import { state, save } from "../core/state.js";
import { chapterDay, departurePrep } from "../core/chapter-clock.js";
import { gainAffinity, releaseLoveAffinity, prepareLoveAffinity, privateBondScope, addStamina, AFFINITY_RANK_PTS } from "../core/stats.js";
import { emit } from "../core/bus.js";
import { hiyoriRoute, hiyoriFinaleReady } from "../core/hiyori-route.js";
import { play, isPlaying } from "../vn/engine.js";
import { samechanMilestoneDue, playSamechanMilestone } from "./samechan-bonds.js";
import { dateScene, dateVenue, relationshipDayTotal, advanceDateTopic } from "./date-scene.js";
import { playSamechanDate, samechanDateGap, samechanDateReady } from "./samechan-date.js";
import { questionDoneKey } from "../core/affinity-stages.js";
import { petitAfterDate } from "./petit-shuraba.js";
import { strainOf, STRAIN_SIGN2 } from "../core/lover-strain.js";
import { recordRouteLover, recordRouteEvent } from "../core/gallery-progress.js";

// 告白は「帰り道」の場面。背景を持たない台本は通りの絵で（前の場面の背景を引き継がない）
const STREET = "res://assets/backgrounds/bg_street.png";

const L = () => DB.lover || {};
const dayTotal = relationshipDayTotal;
const friendFlag = id => `_friend_${id}`;
export const isLover = (id) => (state.lovers || []).includes(id);
// 告白前の心の声は、表示名でなく私的な呼び方（つむぎちゃん／凛想さん／ひよりさん等）で統一する。
// 迷いの場面（core/romance-hesitation.js）と共有する loverCallName を使う（#5272）。
const privateCall = (id) => loverCallName(id, state);

/** この章から先に初めて届いた締めくくりでは告白しない（下の romanceRouteOpen。ヌールだけ例外・2026-11-07）。 */
export const NO_CONFESSION_FINALE_CHAPTER = 5;

/**
 * 告白できる相手か。交友の締めくくり（daily/bonds.js）で恋愛ルートに入り（答えた質問がすべて恋愛寄り）、
 * まだ恋人でも「友達のまま」でもない。予約（締めくくりの直後）と再生（夜の帰り道）の両方でこれを確かめる
 */
export function romanceRouteEligible(id) {
  const finale = state.finales?.[id];
  // あげはの告白は日常の帰り道ではなく、第3章の帰郷後（chapters/ch3-romance-entry.js）だけ。
  if (id === "ageha") return false;
  if (id === "mashiro" && state.chapter !== 3) return false; // 休日のお茶は第3章の寄り道だけ
  // 第5章で初めて届いた締めくくりでは告白しない（オーナー既定 B・2026-11-02。正本は「恋愛ルートは第3章までに着地」）。
  // 第4章までに始まった恋愛ルートだけは、第5章の地元の夜にも持ち越せる。
  // ただしヌールは、第5章のドバイで迎えた締めくくりでも砂丘の夕日で告白できる（2026-11-07 オーナー決定「ノールの告白は第5章でも可能にする」。
  // 台帳 CHB12 の既定 B をヌールだけ外す）。ヌールの告白は自分の場面（OWN_CONFESSION_SCENE）なので、夜の帰り道の予約は今までどおり入らない。
  if (id !== "noor" && (finale?.chapter || 0) >= NO_CONFESSION_FINALE_CHAPTER) return false;
  if (id === "hiyori") {
    const route = hiyoriRoute();
    if (!hiyoriFinaleReady() || !state.flags[route.finale?.flag]
      || ![route.question?.choice,route.finale?.question].every(key => state.romanceChoices[key]?.char === id && state.romanceChoices[key].value > 0)) return false;
  }
  // サメちゃんの恋愛の入口（最後の問い）は第2〜4章（chapter-features.js の samechanRomance）。出会いが第2章の後半へ移ったので、
  // 第4章の出発前の準備期間まで広げた（#5293・SMC05・2026-12-13 オーナー「広げましょう」）。第5章の SHISHARK は通いの小会話だけで、
  // 締めくくりは読めない（chapters/ch5-shops.js）。そこで迎えた締めくくりの告白は、ほかの相手と同じく持ち越して第5章の地元の夜に届く
  // （第3・4章の準備3日・東京・ドバイの夜は confessionHeld が持ち越す・IR36）。
  const samechanFinaleChapter = finale?.chapter || state.chapter;
  if (id === "samechan" && (!(samechanFinaleChapter >= 2 && samechanFinaleChapter <= 4)
    || !state.flags[questionDoneKey("samechan")]
    || state.romanceChoices?.bond_q1_samechan?.char !== id
    || state.romanceChoices?.bond_q2_samechan?.char !== id
    || !(state.romanceChoices?.bond_q1_samechan?.value > 0)
    || !(state.romanceChoices?.bond_q2_samechan?.value > 0))) return false;
  const answers = Object.values(state.romanceChoices || {}).filter((a) => a?.char === id);
  return !!id && finale?.route === "romance" && answers.length > 0 && answers.every((a) => a.value > 0)
    && !isLover(id) && !state.flags[friendFlag(id)];
}

export const romanceRouteOpen = id => romanceRouteEligible(id) && !!DB.dialogues[`confession_${id}`];

// ---------------------------------------------------------------- 付き合う

function becomeLovers(id) {
  if (isLover(id)) return;
  state.lovers.push(id);
  state.loveLevel[id] = state.loveLevel[id] || 1;
  state.lovePts[id] = Math.max(state.lovePts[id] || 0, AFFINITY_RANK_PTS[1]);
  if (state.loverSince[id] == null) state.loverSince[id] = dayTotal();
  if (state.lovers.length >= 2) state.guilt = (state.guilt || 0) + 2; // 2人目以降＝隠しごとが増える
  // コレクションのルート記録「恋人成立」（セーブ枠と別。実際に付き合った時だけ。読み込みでは記録しない）
  try { recordRouteLover(id); } catch { /* 記録の失敗で交際の成立を妨げない */ }
  emit("lovers", { id });
  save();
}

/**
 * 友達に戻った相手と、もう一度付き合う（すれ違いの別れ話の後のやり直し。daily/lover-strain.js・台帳 STR11）。
 * 絆の段・記念日の起点・読んだ場面は前のまま。「友達のまま」の印を外して、付き合う処理をもう一度通す
 */
export function rejoinLover(id) {
  if (isLover(id) || !state.flags[friendFlag(id)]) return false;
  delete state.flags[friendFlag(id)];
  becomeLovers(id);
  return true;
}

/** 会話に入るたびに呼ばれる（engine の hooks.onEnter）。告白の返事は分岐先の dialogue_id で決まる */
export function onDialogueEnter(id, dlg) {
  const m = /^confession_(\w+)_(accept|reject)$/.exec(id || "");
  // ましろの寄り道で友情を選んだ後、古い候補や再読から accept の metadata へ来ても上書きしない。
  if ((m?.[1] === "mashiro" || dlg?.metadata?.set_romance === "mashiro") && (isLover("mashiro")
    || state.flags[friendFlag("mashiro")] || state.finales?.mashiro?.route === "friend"
    || Object.values(state.romanceChoices || {}).some(a => a?.char === "mashiro" && a.value === 0))) return;
  if (m) {
    // この新規ルートは正式な締めくくりからだけ成立。既存の友人/恋人を再読で変更しない。
    if (m[1] === "samechan" && !romanceRouteOpen("samechan")) return;
    if (m[1] === "hiyori" && !romanceRouteOpen("hiyori")) return;
    if (m[2] === "accept") becomeLovers(m[1]);
    else state.flags[friendFlag(m[1])] = true; // 友達のまま（以後この告白は出ない）
  }
  const r = dlg?.metadata?.set_romance;
  if (r && (r !== "hiyori" || romanceRouteOpen(r))) becomeLovers(r);
}

// ---------------------------------------------------------------- 告白

const gateScene = (id) => ({
  dialogue_id: `remake_confession_gate_${id}`,
  metadata: { private_scene: true },
  lines: [
    { speaker: "", text: `（……${privateCall(id)}のことを考えると、胸の奥がずっと落ち着かない）` },
    { speaker: "", text: "（この気持ちに、名前をつけるなら——）" },
    { type: "choice", prompt: "告白のタイミングについて聞かれている", choices: [
      { text: "今日、想いを伝えよう", next: "go" },
      { text: "……まだ、今は胸にしまっておく", next: "wait" },
    ] },
  ],
  branches: {
    go: [{ type: "set_flag", flag: "_confession_go" }],
    // 第5章に大会は無い（持ち越した告白が届くのは帰郷後の第5章。目の前にあるのは博士との勝負）
    wait: [{ speaker: "", text: `（${(state.chapter || 1) >= 5 ? "博士との勝負" : "大会"}のこと、店のこと。……今は目の前のことに集中しよう。でも、いつかきっと）` }],
  },
});

// 告白の台本が自分の場面を持つ相手（daily/bonds.js の BOND_FINALES.ownConfession）。夜の帰り道では始めない。
// ましろは第3章の寄り道（休日の部屋。chapters/ch3-story-wiring.js の confession_mashiro・IR20）だけで告白する。
// ヌールはドバイの砂丘の夕日（chapters/ch4-desert.js の confession_noor・DSR20。第4章と第5章のドバイ）だけで告白する。
const OWN_CONFESSION_SCENE = Object.freeze(["mashiro", "noor"]);
const nightWalkConfession = (id) => !OWN_CONFESSION_SCENE.includes(id) && romanceRouteOpen(id);
const nightWalkEligible = (id) => !OWN_CONFESSION_SCENE.includes(id) && romanceRouteEligible(id);
let confessionPlaying = null;

/**
 * 今夜は帰り道の告白を始めない時期か（予約は残し、遠出から帰ってきてから）。
 * - 第3・4章の出発前の準備3日（#2024 A1・IR33。第4章はドバイへ来る人がもう決まっていて、新しい恋人が来られない）
 * - 東京・ドバイにいる夜（帰り道の告白 confession.json はどれも地元の場面）
 * 第3章の帰郷後と第4章の帰国後は場面カードで夜の帰り道が無いので、持ち越した告白は第5章の地元の夜に届く
 * （第5章で初めて届いた締めくくりは告白しない。romanceRouteOpen）。
 */
export const confessionHeld = (value = state) => !!departurePrep(value) || awayFromHome(value);

/**
 * ひよりの告白が、締めくくり（「続きは、帰り道で聞かせて」）の夜にそのまま続くか（#5259）。
 * now: 締めくくりと同じ章・同じ日で、今夜の同行者がひより。later: それ以外（日付だけで「さっき」にしない）。
 * unrecorded: 締めくくりの章・日の記録がない旧保存（過去の約束を引用しない入り）。
 */
export function hiyoriConfessionTiming(companion, value = state) {
  const finale = value?.finales?.hiyori;
  if (!Number.isFinite(finale?.day) || !Number.isFinite(finale?.chapter)) return "unrecorded";
  return finale.day === value.day && finale.chapter === (value.chapter || 1) && companion === "hiyori" ? "now" : "later";
}

/**
 * ひよりの告白の入りの三行（id が hiyori_walk_open_ で始まる行）を、後日（walk_later）・記録なし（walk_unrecorded）の枝に替えた台本。
 * 直後（now）と、台本が揃わない時は null（台本のまま読む）。読み込んだ台本は書き換えない。
 */
export function hiyoriConfessionScript(source, timing) {
  const branch = { later: "walk_later", unrecorded: "walk_unrecorded" }[timing];
  const replacement = branch && source?.branches?.[branch];
  if (!replacement?.length || !Array.isArray(source.lines)) return null;
  const open = line => typeof line?.id === "string" && line.id.startsWith("hiyori_walk_open_");
  const first = source.lines.findIndex(open);
  if (first < 0) return null;
  return { ...source, lines: [...source.lines.slice(0, first), ...replacement, ...source.lines.slice(first).filter(line => !open(line))] };
}

/**
 * 一日の終わり（夜の行動と固定イベントの後）に呼ぶ。恋愛ルートで告白を待つ相手がいれば告白イベントを始める。
 * 予約（_confession_due）は締めくくりの直後に入るが、再生の前にもルートを確かめ直す。
 * 旧セーブに残った予約だけ（好感度MAXの自動予約）では告白しない。
 * @param beat 「（……○○の顔が、ふと浮かんだ）」のような一拍を出す関数（前触れなくシーンへ飛ばない）
 * @param opts.busyNight 今夜すでに約束（誘い・締めくくり）で人と会った
 * @param opts.companion 今夜会った相手。同じ相手への告白は帰り道に続け、別の相手なら後日に回す
 * @returns 何か起きたか
 */
export async function maybeConfession(beat, { busyNight = false, companion = null } = {}) {
  if (!state) return false;
  const owner = state, day = state.day;
  const current = () => state === owner && state.day === day && state.phase === "daily" && state.slot >= 2 && !confessionHeld();
  if (!current() || confessionPlaying === owner || isPlaying()) return false;
  confessionPlaying = owner;
  try { return await playNightConfession(beat, { busyNight, companion, current }); }
  finally { if (confessionPlaying === owner) confessionPlaying = null; }
}

async function playNightConfession(beat, { busyNight, companion, current }) {
  const { flags, finales } = state;
  const reserved = flags._confession_due;
  const candidates = [...new Set([reserved, ...Object.keys(finales || {})])].filter(nightWalkEligible);
  if (!candidates.length) {
    delete flags._confession_due;
    delete flags._confession_wait;
    return false;
  }
  // 旧保存の共通の待ち日は、保留した一人だけのもの。予約を替えても本人の待ち日を失わない。
  const first = candidates[0];
  if ((!reserved || reserved === first) && Number.isFinite(flags._confession_wait)) {
    finales[first].waitUntil ??= flags._confession_wait;
  }
  flags._confession_due = first;
  if (finales[first].waitUntil) flags._confession_wait = finales[first].waitUntil;
  else delete flags._confession_wait;

  // 会った夜はその人だけ。空いた夜は未提示の相手、次に保留が古い相手。並びが同じなら締めくくり順。
  const available = candidates.filter(id => (!busyNight || companion === id)
    && (finales[id].waitUntil || 0) <= state.day
    && (id !== "minto" || flags._minto_name_known || flags._minto_identity_revealed))
    .sort((a, b) => (finales[a].waitUntil || 0) - (finales[b].waitUntil || 0));
  if (!available.length) return false;
  if (available.some(id => !DB.dialogues[`confession_${id}`])) {
    try { await loadConfessionDialogue(); } catch { return false; }
    if (!current() || isPlaying()) return false;
  }
  const id = available.find(nightWalkConfession);
  if (!id) return false;
  if (id === first) {
    delete flags._confession_due;
    delete flags._confession_wait;
  }
  delete finales[id].waitUntil;
  await beat(companion === id ? "——別れ際、もう少しだけ話したくなった。" : id === "ageha" ? "——と、そのとき。" : `（……${privateCall(id)}の顔が、ふと浮かんだ）`);
  if (!current() || !nightWalkConfession(id)) return false;
  // 恋人がいる時の迷いは、正式な返事の直前に共通VNで確認する。
  if (!state.lovers.length && id !== "ageha") {
    // あげは以外は、主人公が踏み出すかどうかから（あげはだけは向こうから来る）
    delete state.flags._confession_go;
    await play(gateScene(id), { bg: STREET });
    if (!current()) return false;
    if (!state.flags._confession_go) {
      finales[id].waitUntil = state.day + 2;
      if (!flags._confession_due) {
        flags._confession_due = id;
        flags._confession_wait = finales[id].waitUntil;
      }
      save();
      return true;
    }
    delete state.flags._confession_go;
  }
  // 旧セーブは私服の交流済みでも、本名を聞いた記録だけがないことがある。
  // 告白する意思を示した後で名乗りを補い、未知の名前を主人公が先に呼ばない。
  if (id === "minto" && !state.flags._minto_name_known) {
    await play({
      dialogue_id: "remake_minto_name_before_confession",
      metadata: { bg: "res://assets/backgrounds/bg_street_night.png", private_scene: true },
      lines: [
        { speaker: "", text: "仕事を終えて、私服の彼女と待ち合わせた。話し始める前に、彼女が小さく息を吸った。" },
        { speaker: "minto", face: "ura_normal", text: "……改めて、ちゃんと名乗るね。木成頼栞。お店では『みんと』だけど、2人の時は、栞って呼んでくれたら嬉しい" },
        { type: "set_flag", flag: "_minto_name_known" }, // ここから名前欄も「栞」
        { speaker: "hajime", face: "normal", text: "栞さん。……教えてくれて、ありがとう" },
        { speaker: "minto", face: "ura_smile", text: "……うん。その呼び方、ちょっと照れるけど。ちゃんと、私に話しかけてくれてる感じがする" },
      ],
    });
    if (!current()) return false;
    state.flags._minto_name_known = true;
    save();
  }
  // ひよりの告白の入り（#5259）: 締めくくりの章・日と今夜の同行者で「さっきの続き」か「後日」かを分ける。
  const script = id === "hiyori" ? hiyoriConfessionScript(DB.dialogues.confession_hiyori, hiyoriConfessionTiming(companion)) : null;
  await play(script || `confession_${id}`, { ...(DB.dialogues[`confession_${id}`]?.metadata?.bg ? {} : { bg: STREET }), romanceWarningGuilt: true });
  if (!current()) return false;
  if (id === "samechan" && isLover(id)) await playSamechanMilestone();
  if (!current()) return false;
  save();
  return true;
}

// ---------------------------------------------------------------- デート

let milestonePlaying = false;

/** 恋人の最初の節目（Lv1＝初めてのデート）が済んだら、通常のデートに切り替える。 */
const firstLoverDateSeen = (id) => (state.loverEventsSeen || []).includes(`lover_${id}_lv1`);

/**
 * 現在の絆Lvまでの最初の未読場面。LIMEや旧セーブで先に進んでも、未読の前段を飛ばさない。
 * 地元が舞台の節目（lover_events.json の metadata.hometown: tsumugi の部屋・tonari、栞さんの部屋・PEPPERMINT など）は、
 * はじめが東京・ドバイにいる間（第3章の東京へ会いに来た恋人とのデートなど）は読まず、地元に帰ってから読む（#2024）。
 * @param opts.home はじめが地元にいるか。省略時は現在地（flags._ch2_region）から。場面カードの章は呼び出し側が渡す
 */
export function loverMilestoneDue(id, { home = !awayFromHome() } = {}) {
  if (id === "samechan") return samechanMilestoneDue();
  if (!isLover(id)) return null;
  const seen = state.loverEventsSeen || [];
  const level = Math.min(5, state.loveLevel[id] || 0);
  for (let n = 1; n <= level; n++) {
    const base = `lover_${id}_lv${n}`;
    for (const eventId of [base, `${base}_b`]) {
      const scene = DB.dialogues[eventId];
      if ((eventId !== base && !scene) || seen.includes(eventId)) continue;
      // 通常台本が欠けた時や、未完成の追加台本がある時は後段へ進まない。
      if (!scene?.lines?.length || (scene.metadata?.min_chapter || 1) > (state.chapter || 1)) return null;
      if (scene.metadata?.hometown && !home) return null; // 地元の場面は、帰ってから（後段へは飛ばない）
      return eventId;
    }
  }
  return null;
}

/** 実際に会った私的な場面の読了後、未読の節目を一つだけ読む。読了前の保存では未読のまま。 */
export async function playLoverMilestone(id, { signal = null, home } = {}) {
  if (milestonePlaying || isPlaying() || signal?.aborted || !isLover(id)) return false;
  if (id === "samechan") return playSamechanMilestone({ signal });
  const owner = state;
  if (DB.loverEventsLoaded === false && !await prepareLoveAffinity([id], { signal })) return false;
  if (state !== owner || signal?.aborted || !isLover(id) || milestonePlaying || isPlaying()) return false;
  const due = () => loverMilestoneDue(id, { home });
  const eventId = due() || (releaseLoveAffinity(id) && due());
  if (!eventId) return false;
  const restorePrivate = privateBondScope();
  milestonePlaying = true;
  try {
    if (signal?.aborted) return false;
    const result = await play(eventId, { signal });
    if (state !== owner || signal?.aborted || (!result || result.cancelled)) return false;
    state.loverEventsSeen ||= [];
    if (!state.loverEventsSeen.includes(eventId)) state.loverEventsSeen.push(eventId);
    // ギャラリーのルート記録「閲覧した段階・派生」へも通知する（#3164 B。完読が確定したここでだけ通知するので、
    // 中断・キャンセル・別セーブへの差し替えでは記録されない。段階は基本=数値、_b 派生=文字列 "2b" 形式で
    // 既存の保存形式・ギャラリー表示に合わせ、recordRouteEvent 側で重複は排除される）
    try {
      const stageMatch = /_lv(\d+)(_b)?$/.exec(eventId);
      if (stageMatch) recordRouteEvent(id, stageMatch[2] ? `${stageMatch[1]}b` : Number(stageMatch[1]));
    } catch { /* 記録の失敗で節目の読了を妨げない */ }
    releaseLoveAffinity(id);
    save();
    return true;
  } finally {
    restorePrivate();
    milestonePlaying = false;
  }
}

/** デート（LIMEの誘いを受けた時間帯に呼ぶ）。行き先はデート回数でローテーション */
export async function playDate(id, { first = false, venueOpen = null } = {}) {
  if (id === "samechan") return playSamechanDate({ venueOpen });
  const owner = state, day = state.day;
  // 初デートは通常デートに重ねない。既読で再開した場合は予約の精算だけに戻す。
  if (first) {
    if (!isLover(id)) return false;
    if (firstLoverDateSeen(id)) return true;
    if (!await playLoverMilestone(id) || state !== owner || day !== state.day) return false;
    state.lastDate[id] = day;
    addStamina(-10);
    return true;
  }
  const sc = (L().dates || {})[id];
  if (!sc) {
    console.error(`[romance] Missing date scene for ${id}`);
    return false;
  }
  // 旧セーブに残った通常デートで Lv1 が未読なら、先に節目を読む（#4440 B-B15）
  if (!firstLoverDateSeen(id)) return playLoverMilestone(id);
  await prepareLoveAffinity([id]);
  if (state !== owner || state.day !== day || !isLover(id) || isPlaying()) return false;
  const venue = dateVenue(id, null, venueOpen);
  const restorePrivate = privateBondScope();
  try {
    const result = await play(dateScene(id, venue), { growthScene: true });
    if (state !== owner || !result || result.cancelled) return false;
    state.lastDate[id] = state.day;
    advanceDateTopic(id, state, venue); // 完読した店と次の話題を一緒に記録
    gainAffinity(id, 10);
  } finally { restorePrivate(); }
  // プチ修羅場（恋人が2人以上・一度きり）: 着信・気づきかけ・帰り道の誤爆。デートの場所のまま読み、報酬は無い
  await shareCatSouvenir(id);
  if (state !== owner) return false;
  await petitAfterDate(id);
  if (state !== owner) return false;
  addStamina(-10);
  save();
  await playLoverMilestone(id);
  return state === owner;
}

// ---------------------------------------------------------------- 恋人からの LIME

const chat = (id, msgId, v) => ({
  id: msgId, sender: id, type: "chat", lover: true,
  // 文字はそのまま、スタンプ・画像は { sender, stamp | image } の行として渡す（phone.js の receiveItem が選別する）
  messages: v.m.map((t) => typeof t === "string" ? t : t && typeof t === "object" ? { sender: id, ...t } : String(t)), replies: v.r,
});

/** 通常のデートは定休日の午後か仕事後。大事な物語は夜の予定と重なる日に臨時休暇を取れる。 */
export function dateSchedule(id, { day = state.day, fixedNight = () => false, allowTemporaryClosure = false } = {}) {
  // 神崎・クラウドは第2章の店の定休日（chapters/ch2-preparation.js の CH2_CLOSED_ON と同じ曜日）。
  const closedOn = { minto: 6, naru: 3, adam: 5, kumicho: 0, kuraudo: 1 }[id];
  if (closedOn != null && day % 7 === closedOn) return { time_slot: "noon", closed_on: closedOn };
  if (fixedNight(day)) return allowTemporaryClosure ? { time_slot: "noon", temporary_closed: true } : null;
  return { time_slot: "night", after_close: true };
}

// 恋人のデートは地元（橙須・柚ヶ谷）の店で会う約束（lover.json の venues）。はじめが東京・ドバイにいる間は誘いが届かず、
// 届いていた誘いにも乗れない（第5章の遠出・IR16）。東京に住む恋人（ましろ）は地元のデートに誘ってこない
// （第4章の地元で、ましろの節目を出さないのと同じ。chapters/ch3-story-wiring.js の TOKYO_RESIDENT_IDS）。
const AWAY_REGIONS = Object.freeze(["tokyo", "dubai"]);
const TOKYO_LOVERS = Object.freeze(["mashiro"]);
// ドバイに住む恋人（ヌール・DSR20）は、地元のデートに誘ってこない。会えるのはドバイにいる間だけで、離れている間は朝のLIMEとテレビ電話。
const DUBAI_LOVERS = Object.freeze(["noor"]);
/** はじめが地元から離れた街（東京・ドバイ）にいるか。現在地は第2章からの flags._ch2_region。 */
const awayFromHome = (value = state) => AWAY_REGIONS.includes(value?.flags?._ch2_region);
/** この恋人と、今、地元のデートの約束ができるか（ましろが東京に住むのは、出会う第3章から）。 */
export const hometownDateOpen = (id, value = state) => !awayFromHome(value)
  && !(TOKYO_LOVERS.includes(id) && (value?.chapter || 1) >= 3) && !DUBAI_LOVERS.includes(id);

// 恋人の連絡の塩梅（2026-10-31 オーナー「恋人とかはたまに連絡きて欲しい」「ストレスになるレベルで連絡きてる」LM01〜03）
// - 朝のひとことは3日おき・返事なし（読むだけ）。恋人が何人いても朝に1通まで（長く届いていない恋人から）。
//   日常の朝は、朝の枠が埋まって届かなかったら次の朝へ回る（LM09。全体の配分は lime-pacing.js）
// - 通常のデートの誘いは恋人全員あわせて LOVER_INVITE_GAP 日に1回まで。初回と延期の相談は別に扱う。
// - 朝のひとことの2回に1回は、短い一言とスタンプ（lover.json の morningStamp）
export const LOVER_MORNING_GAP = 3;
export const LOVER_INVITE_GAP = 4;
const lastInboxDay = (match) => Math.max(-99, ...(state.inbox || []).filter(match).map((i) => i.day ?? -99));
/** 東京への訪問で、今その恋人が東京に来ているか（core/tokyo-visits.js の visitingTokyo と同じ判定。読むだけ）。 */
const visitingTokyo = (id, value = state) => (value?.tokyoVisits?.plans || []).some(plan => plan.characterId === id
  && ["arrived", "staying"].includes(plan.status) && value.day >= plan.arrivalDay && value.day < plan.returnDay);
/**
 * はじめとこの恋人が離れた街にいるか（朝のひとことの morning_away を混ぜる・#2024）。
 * 地元の恋人: はじめが東京・ドバイにいて、恋人が東京へ会いに来ていない。
 * 東京に住むましろ（第3章から）: はじめが東京にいない（地元か、ドバイ）。場面カードで home を渡さない東京は、東京として読む
 */
function apartFrom(id, home, value = state) {
  if (TOKYO_LOVERS.includes(id) && (value?.chapter || 1) >= 3) return home || value?.flags?._ch2_region === "dubai";
  return !home && !visitingTokyo(id, value);
}

// 恋人と会う日。通常は4日おき。初デートは私用アカウントの挨拶の次から、延期の相談は2日後から。
const isDateOffer = i => i.msg?.lover && i.msg.type === "invitation";
const dateOffers = () => (state.inbox || []).filter(isDateOffer);
const introDue = id => L().privateAccount?.[id] && !state.limeRead.includes(`_lover_private_account_${id}`);
function dateOffer(id, { fixedNight, anniversary = null, manual = false, offers = dateOffers() } = {}) {
  if (!hometownDateOpen(id) || !isLover(id) || state.pendingInvite || state.flags?._story_shuraba_unresolved
    || departurePrep(state) || (state.chapter || 1) < 5 && chapterDay(state) >= 14 || introDue(id)) return null;
  if (id === "samechan" && !samechanDateReady()) return null;
  const first = id !== "samechan" && !firstLoverDateSeen(id);
  if (first && !L().firstDate?.[id]) return null;
  const schedule = dateSchedule(id, { fixedNight });
  if (!schedule || (manual && state.slot > (schedule.time_slot === "night" ? 1 : 0))) return null;
  const prev = offers.findLast(i => i.msg.sender === id);
  const lastInvite = prev?.day ?? -99;
  const retry = prev?.result === "postponed" || prev?.needsResend === true;
  if (state.day - lastInvite < (retry ? 2 : first ? 3 : 1)) return null;
  // 延期が続くときは3日あけ、ほかの恋人にも順番を回す。延期した一人の再提案で全員の枠を埋めない。
  const twice = offers.at(-1)?.result === "postponed" && offers.at(-2)?.result === "postponed";
  const wait = first && !prev ? 1 : twice ? 3 : retry ? 2 : LOVER_INVITE_GAP;
  if (!manual && state.day - (offers.at(-1)?.day ?? -99) < wait) return null;
  const maxed = (state.loveLevel[id] || 0) >= 5;
  const gap = id === "samechan" ? samechanDateGap() : state.day - (state.lastDate[id] ?? -9);
  if (!first && gap < (maxed ? 5 : 3)) return null;
  const chapterKey = id === "samechan" ? `_c${state.chapter || 1}` : "";
  const key = anniversary?.id || `_date_inv_${id}${chapterKey}_d${state.day}`;
  if (state.limeRead.includes(key)) return null;
  const time = schedule.time_slot;
  const opening = L().inviteOpening?.[id]?.[time]
    || (time === "noon" ? "今日はお休み。午後に会えたらうれしいな" : "今日は仕事を終えてから、少し会える？");
  const messages = anniversary ? [...anniversary.messages, first ? L().firstDate[id][time] : L().anniversaryInvite?.[id]?.[time] || opening]
    : first ? [L().firstDate[id][time]] : [opening, ...((maxed && L().inviteLinesMax?.[id]) || L().inviteLines?.[id] || [])];
  return { first, lastInvite, anniversary, msg: {
    id: key, sender: id, type: "invitation", lover: true, ...schedule, messages,
    accept_event: first ? `date_first_${id}` : `date_${id}`,
    decline_response: { text: L().declineLines?.[id] || "また今度ね" },
  } };
}

/** 第5章のLIMEから自分で誘える相手。未読・ほかの約束など共通の制限は端末側で確かめる。 */
export function manualDateInvite(id) {
  if (state.chapter !== 5 || state.phase !== "daily" || !["home", "widehanga"].includes(state.flags?._ch2_region || "home")) return null;
  return dateOffer(id, { manual: true })?.msg || null;
}

/**
 * 今朝届く恋人からの LIME（記念日・デートの誘い・朝のひとこと・試合の朝）。
 * @param opts.tournamentDay 大会当日の朝か
 * @param opts.fixedNight (day) => その夜に固定イベントがあるか（夜の約束を重ねない）
 * @param opts.invitations デートの誘いを出すか（約束の仕組みが無い場面カード式の章は false）
 * @param opts.away 大会当日、会場の街にいない恋人（配信で見る側の文面 gameday_away を使う。第3章の東京・IR19）
 * @param opts.exclude 今いっしょにいて、LIMEを送ってこない恋人（第4章のドバイの同行者・IR17）
 * @param opts.carryMorning 朝のひとことを、決まった日に届けられなかったら次の朝へ回すか（日常の朝の配分・LM09）
 * @param opts.home はじめが地元にいるか。離れた街（東京・ドバイ）にいる朝は、地元で会う前提の文面を送ってこない
 *   （朝のひとことの hometown を除き、記念日は anniversary_away・#2024）。省略時は現在地（flags._ch2_region）から。
 *   場面カードの章は帰郷・帰国の後も印が東京・ドバイのままなので、呼び出し側が渡す（chapters/lover-entry.js）
 */
export function loverMessages({ tournamentDay = false, fixedNight = () => false, invitations = true, away = [], exclude = [], home = !awayFromHome(), carryMorning = false } = {}) {
  const out = [];
  // 修羅場が未解決のあいだは、恋人の誰からも連絡が来ない（朝のひとこと・記念日・誘いのどれも。2026-11-11 オーナー
  // 「やってしまった感を出せるように」）。打ち上げの後、スマホが鳴らなくなる。一人ずつの話し直しが済めば、元どおり届く
  if (state.flags?._story_shuraba_unresolved) return out;
  const read = (id) => state.limeRead.includes(id);
  const phase = L().limePhase || {};
  const invites = [];
  const mornings = [];
  const offers = dateOffers();
  const lastSender = offers.at(-1)?.msg.sender;
  for (const id of state.lovers || []) {
    if (id === "samechan" && (state.chapter || 1) < 2) continue;
    if (exclude.includes(id)) continue;
    const chapterKey = id === "samechan" ? `_c${state.chapter || 1}` : "";
    if (tournamentDay) {
      // #2089: 第1章のみんとは対戦相手なので、送り出す側の文面にしない
      // 遠くの会場（第3章の東京）は、地元にいる恋人から「配信で見る」文面（IR19）。会場の街にいる恋人はいつもの文面
      const pool = (away.includes(id) && (L().gameday_away || {})[id])
        || ((state.chapter || 1) === 1 && (L().gameday_rival || {})[id]) || (L().gameday || {})[id];
      const msgId = `_lover_gameday_${id}_c${state.chapter}`;
      if (pool?.length && !read(msgId)) out.push(chat(id, msgId, pool[(state.day + (phase[id] || 0)) % pool.length]));
      continue;
    }
    // 付き合って最初の朝: 私用のLIMEからの最初のひとこと（みんと＝お仕事用とは別の「栞」・HF11）
    const intro = (L().privateAccount || {})[id];
    const introId = `_lover_private_account_${id}`;
    if (introDue(id)) {
      out.push(chat(id, introId, intro));
      continue;
    }
    // 記念日（付き合って10日ごと）。離れた街にいる日は「帰ってきてからお祝い」の文面（無い恋人はいつもの文面）
    const n = dayTotal() - (state.loverSince[id] ?? dayTotal());
    const anniv = (!home && (L().anniversary_away || {})[id]) || (L().anniversary || {})[id];
    const annivId = `_lover_anniv_${id}_n${n}`;
    const anniversary = n > 0 && n % 10 === 0 && anniv && !read(annivId)
      ? chat(id, annivId, { m: anniv.m.map(t => typeof t === "string" ? t.replace("{n}", n) : t), r: anniv.r }) : null;
    const offer = invitations && dateOffer(id, { fixedNight, anniversary, offers });
    if (offer) invites.push(offer);
    // 会えない人にもお祝いは伝える。誘いが選ばれた人だけ、同じ記念日の一通を約束に差し替える。
    if (anniversary) { out.push(anniversary); continue; }
    // 朝のひとこと（3日おき・キャラごとに位相をずらす・返事なし）。誘いの枠を取れなかった恋人もこちらへ
    // 地元で会う前提のひとこと（hometown）は、はじめが地元にいる朝だけ。離れた街にいる朝は、離れている前提の
    // ひとこと（morning_away）も混ぜる（東京へ会いに来ている恋人には混ぜない）
    const turn = state.day + (phase[id] || 0);
    const pool = [...((L().morning || {})[id] || []).filter((v) => home || !v.hometown),
      ...(apartFrom(id, home) ? (L().morning_away || {})[id] || [] : [])];
    const msgId = `_lover_morning_${id}${chapterKey}_d${state.day}`;
    const lastMorning = lastInboxDay((i) => String(i.id).startsWith(`_lover_morning_${id}`));
    // 日常の朝（carryMorning）は、前のひとことから3日あいていれば届けられる。ほかの連絡で朝の枠が埋まった日は
    // 次の朝へ回り、3日後まで待たされない（LM09）。場面カードの章の入口は、従来どおり3日ごとの決まった日だけ
    const due = carryMorning ? state.day - lastMorning >= LOVER_MORNING_GAP : turn % LOVER_MORNING_GAP === 0;
    // すれ違いが「話したい」の段まで溜まった恋人からは、いつもの朝のひとことが来なくなる（core/lover-strain.js。誘いは届く）
    if (pool?.length && due && !read(msgId) && strainOf(state, id) < STRAIN_SIGN2) {
      const k = Math.floor(turn / LOVER_MORNING_GAP);
      const stamp = (L().morningStamp || {})[id];
      const v = stamp && k % 2 === 1 ? { m: [stamp.text, { sender: id, stamp: stamp.stamp }] } : { m: pool[Math.floor(k / (stamp ? 2 : 1)) % pool.length].m };
      mornings.push({ id, last: lastMorning, msg: chat(id, msgId, v) }); // v に r が無いので返事なし
    }
  }
  // 前回断られた人が枠を取り続けないよう、会った日でなく誘った日を使う。
  // 初デートの初回を最優先。ほかの候補がいる朝は同じ相手を一巡休ませる。
  const priority = a => a.first && a.lastInvite === -99 ? 4 : a.msg.sender === lastSender ? 0
    : a.first ? 3 : a.anniversary ? 2 : 1;
  const invite = invites.sort((a, b) => priority(b) - priority(a) || a.lastInvite - b.lastInvite)[0];
  if (invite) {
    if (invite.anniversary) out.splice(out.indexOf(invite.anniversary), 1);
    out.unshift(invite.msg);
  }
  const morning = mornings.filter((c) => !out.some((m) => m.sender === c.id)).sort((a, b) => a.last - b.last)[0]?.msg;
  if (morning) out.push(morning);
  return out;
}

// ---------------------------------------------------------------- 修羅場（第1章）

/** 大会当日、恋人が2人以上いたら会場のロビーで鉢合わせる（1回だけ） */
export async function maybeShuraba() {
  const lv = (state.lovers || []).filter((id) => ["tsumugi", "minto", "rio", "hiyori"].includes(id)).sort();
  if (lv.length < 2 || state.flags._shuraba_ch1) return false;
  state.flags._shuraba_ch1 = true;
  // 3人以上: 既存の all は3人固定の台本。ひよりを含む場合は、居合わせた恋人の行だけを出す all_hiyori
  const key = lv.length >= 3 ? (lv.includes("hiyori") ? "all_hiyori" : "all") : lv.join("_");
  // 視線のカットイン（台本の motion "gaze" の短い版）に出すのは、ロビーで鉢合わせた恋人だけ
  // （第1章のみんとは出場者として営業の姿で来ているので、営業の顔で出す）
  await play(`remake_shuraba_${key}`, { cast: lv.map((id) => id === "minto" ? { id, face: "normal" } : id) });
  state.guilt = (state.guilt || 0) + 1;
  save();
  return true;
}

