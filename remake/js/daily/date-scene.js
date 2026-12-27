// 共通のデート画面。条件・料金・日付の確定は呼出し側が持つ。
import { DB, callName } from "../core/data.js";
import { state, STAT_KEYS } from "../core/state.js";
import { relationshipElapsedDay } from "../core/chapter-clock.js";

export const relationshipDayTotal = () => relationshipElapsedDay(state);
/** 過去の日（章と日付）を、今の保存と同じ数え方で通算した日。通算日の保存はその日のまま、章内日の旧保存は章の14日を足す。 */
export const relationshipDayOf = (day, chapter) => relationshipElapsedDay({ flags: state.flags, chapter, day });

/** この恋人とデートできる地元の店（lover.json の venues。自分の店は除く）。 */
function dateVenues(id) {
  const exclude = { minto: "pepermint", rio: "drfookah", samechan: "shishark" }[id];
  return (DB.lover?.venues || []).filter(v => v.id !== exclude);
}

const venueFlag = id => `_date_topic_venue_${id}`;
// 地図とは店のIDが違う。裏通りの隠れ家は定休日なし。来店時は地図と同じ判定で臨時休業・早じまいも避ける。
const venueSpots = { kemurikusa: "naru", eden: "adam", pepermint: "minto" };
export function dateVenue(id, savedId = null, venueOpen = null) {
  const venues = dateVenues(id);
  const saved = venues.find(v => v.id === savedId);
  if (saved) return saved; // 再開中の店は変えない
  const plan = datePlan(id);
  const start = plan?.kind === "short" ? venues.indexOf(plan.venue) : topicCount(state, id) % venues.length;
  const open = venues.slice(start).concat(venues.slice(0, start)).filter(v => {
    const spot = venueSpots[v.id];
    if (!spot) return true;
    return venueOpen ? venueOpen(spot) : state.day % 7 !== ({ naru: 3, adam: 5, minto: 6 })[spot];
  });
  return open.find(v => v.id !== state.flags?.[venueFlag(id)]) || open[0];
}

// デートの話題（#4030）。元の台本（0）→ topics を順に → 一周したら元へ。デートを読み終えるたびに一つ進む（advanceDateTopic）。
// 第5章は自由行動に期限が無く、恋人のデートが何度も続くので、毎回同じ会話にしない。arrive は元の台本のまま。
// いつものデート（2026-12-02 オーナー「そうしよう　友人キャラも結局そうだしね」・台帳 LDS01）: 話題を一周した後は、
// 短い版2回に話題のデート1回の順で出す。友人の♥5後（core/bond-after.js の「5本のあと短い汎用」）と同じ考え方で、
// 長い場面をまるごと続けて繰り返さない。短い版は lover.json の shortDates（店ごとに1本）。書いてある店を順に回るので、
// 同じ短い版は続けて出ない。短い版の無い恋人は、今までどおり話題のデートだけを巡回する。
export const dateTopicFlag = id => `_date_topic_${id}`; // 読み終えたデートの回数（話題・短い版の両方。旧保存の名前のまま）
export const SHORT_DATE_CYCLE = 3; // 一周の後は、この回数ごとに「短い版・短い版・話題のデート」
const topicCount = (value, id) => Math.max(0, Math.floor(Number(value?.flags?.[dateTopicFlag(id)]) || 0));
const validShort = short => !!short && STAT_KEYS.includes(short.stat) && Array.isArray(short.lines)
  && short.lines.length >= 2 && short.lines.length <= 3 && short.lines.every(line => typeof line?.text === "string" && line.text);
/** この恋人の、いつものデート（短い版）を書いてある店の順に。[{ venue, short }] */
export function shortDates(id) {
  const own = DB.lover?.shortDates?.[id] || {};
  return dateVenues(id).filter(venue => validShort(own[venue.id])).map(venue => ({ venue, short: own[venue.id] }));
}
/**
 * 今回のデートの中身。{ kind: "topic", script }（元の台本に話題の mid・choiceQ・optA・optB・close を重ねたもの）か、
 * { kind: "short", venue, short }（いつものデート）。デートの無い恋人は null。
 */
export function datePlan(id, value = state) {
  const base = DB.lover?.dates?.[id];
  if (!base) return null;
  const topics = Array.isArray(base.topics) ? base.topics : [];
  const variants = topics.length + 1;
  const count = topicCount(value, id);
  const shorts = shortDates(id);
  let at = count % variants;
  if (shorts.length && count >= variants) {
    const after = count - variants, round = Math.floor(after / SHORT_DATE_CYCLE), step = after % SHORT_DATE_CYCLE;
    if (step < SHORT_DATE_CYCLE - 1) return { kind: "short", ...shorts[(round * (SHORT_DATE_CYCLE - 1) + step) % shorts.length] };
    at = round % variants;
  }
  return { kind: "topic", script: at === 0 ? base : { ...base, ...topics[at - 1] } };
}
/** 今回が話題のデートなら、その台本。いつものデートの回とデートの無い恋人は null */
export function dateTopic(id, value = state) {
  const plan = datePlan(id, value);
  return plan?.kind === "topic" ? plan.script : null;
}
/** デートを読み終えた時だけ呼ぶ（話題・いつものデートのどちらも）。次のデートは次の回になる */
export function advanceDateTopic(id, value = state, venue = null) {
  if (!value?.flags) return;
  value.flags[dateTopicFlag(id)] = topicCount(value, id) + 1;
  if (venue) value.flags[venueFlag(id)] = venue.id;
}
/** 今回のデートで上がる能力。話題のデートは選んだ方（"optA" / "optB"）、いつものデートは店ごとに決まった能力 */
export function dateStat(id, selected = null, value = state, venue = null) {
  const plan = datePlan(id, value);
  if (plan?.kind === "short") return shortDates(id).find(entry => entry.venue.id === venue?.id)?.short.stat || plan.short.stat;
  return plan && selected ? plan.script[selected]?.stat || null : null;
}

const dateMetadata = (id, venue) => ({ bg: `res://assets/backgrounds/${venue.bg}`, private_scene: true,
  ...(id === "samechan" ? { min_chapter: 2, bgm: "sweets_or_sweets", bgm_on_speaker: id } : {}) });

/** いつものデート（短い版）。店に着いた一行のあと、店ごとの2〜3行。選択肢は無く、能力は店ごとに決まった方へ */
function shortDateScene(id, venue, short, { growth = true } = {}) {
  const name = callName(id, state, { context: "private" });
  return {
    dialogue_id: `remake_date_${id}`,
    metadata: dateMetadata(id, venue),
    lines: [
      { speaker: "", text: `${state.slot === 0 ? "定休日の午後。" : "仕事を終えてから。"}『${venue.name}』で、${name}といつもの一台を分け合う。` },
      ...short.lines.map(line => ({ speaker: line.speaker ?? id, ...(line.face ? { face: line.face } : {}), text: line.text,
        ...(line.inner ? { inner: line.inner } : {}), ...(line.voice ? { voice: line.voice } : {}) })), // voice: コロちゃんの腹話術（korochan）
      ...(growth ? [{ type: "apply", stats: { [short.stat]: 2 } }] : []),
    ],
    branches: {},
  };
}

export function dateScene(id, venue, { choice = null, choiceFlags = null, growth = true } = {}) {
  const plan = datePlan(id);
  if (plan?.kind === "short") {
    // 再開した保存の店（サメちゃんの中断）が今回の店と違っても、その店の短い版があればそちらを読む
    const atVenue = shortDates(id).find(entry => entry.venue.id === venue?.id);
    return shortDateScene(id, atVenue?.venue || plan.venue, atVenue?.short || plan.short, { growth });
  }
  const sc = plan.script;
  const name = callName(id, state, { context: "private" });
  const maxed = (state.loveLevel[id] || 0) >= 5;
  const closing = (option) => ({ speaker: id, face: sc.close.face, text: option?.closeText ?? sc.close.text, inner: sc.close.inner });
  const branchClosing = sc.optA.closeText || sc.optB.closeText;
  const branches = Object.fromEntries(["a", "b"].map(key => {
    const option = sc[key === "a" ? "optA" : "optB"];
    return [key, [
      ...(choiceFlags ? [{ type: "set_flag", flag: choiceFlags[key] }] : []),
      { speaker: id, face: sc.arrive.face, text: option.line, inner: option.inner },
      ...(growth ? [{ type: "apply", stats: { [option.stat]: 2 } }] : []),
      ...(branchClosing ? [closing(option)] : []),
    ]];
  }));
  return {
    dialogue_id: `remake_date_${id}`,
    metadata: dateMetadata(id, venue),
    lines: [
      { speaker: "", text: `${state.slot === 0 ? "定休日の午後。" : "それぞれの仕事を終えてから。"}約束の店——『${venue.name}』。${venue.note}。店先で、${name}が待っていた。` },
      { speaker: id, face: sc.arrive.face, text: sc.arrive.text, inner: sc.arrive.inner },
      { speaker: "", text: "2人で1台を頼んで、向かい合う。よその店の煙を、よその客として吸う時間。" },
      { speaker: id, face: sc.mid.face, text: sc.mid.text, inner: sc.mid.inner },
      { speaker: "", text: sc.choiceQ },
      ...(choice ? branches[choice] : [{ type: "choice", prompt: sc.choicePrompt, choices: [
        { text: sc.optA.text, next: "a" }, { text: sc.optB.text, next: "b" },
      ] }]),
      ...(branchClosing ? [] : [closing()]),
      { speaker: "", text: maxed
        ? "（もう何も進めなくていい。ただ隣にいる——それだけの時間が、いちばん贅沢だ）"
        : "（よその店の煙も、隣にこの人がいると、ぜんぶ思い出の味になる）" },
    ], branches,
  };
}
