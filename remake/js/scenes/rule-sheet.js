import { formatForChapter, tournamentFormat } from "../craft/tournament-format.js";
import { modal } from "../core/ui.js";
import { treeDom } from "../core/sheet-tree.js";
import { DB } from "../core/data.js";
import { config, state } from "../core/state.js";
import { REGULATION, regulationFor } from "../craft/steps.js";
import { voteStyleFrom } from "../core/vote-style.js";
import { tournamentFinished } from "../core/story-context.js";
import { COMPARISON_MARGIN } from "../chapters/tournament-ballot.js";
import { ch1RoundPoints, isSakuraiVotes, SAKURAI } from "../craft/ch1-votes.js";
import { SPEND as CH2_SPEND, chapterTwoJudges } from "../chapters/ch2-tournament-state.js";
import { LINGERING, SPEND as CH3_SPEND, judgesFor as chapterThreeJudges } from "../chapters/ch3-tournament-state.js";
import { CH4_SPEND, chapterFourJudges } from "../chapters/ch4-tournament-state.js";

const regionalGuestAnnounced = () => tournamentFinished(state, 2) || state?.chapter === 2 && state.phase === "tournament";

export function ruleSheetPanel(chapter = state?.chapter || 1, options = {}) {
  return treeDom(ruleSheetTree(chapter, options));
}

/** 規則の紙の中身の木（core/sheet-tree.js）。縦だけの時の小窓は、この木を縦のシートが直接描く（#5702）。 */
export function ruleSheetTree(chapter = state?.chapter || 1, { guestAnnounced = regionalGuestAnnounced() } = {}) {
  const regulation = chapter === state?.chapter ? regulationFor({ mode: "tournament" }) : REGULATION[chapter];
  const tournament = { 1: "SMOKE CROWN CUP", 2: "県大会", 3: "全国大会", 4: "HAZE: GRAND SMOKE" }[chapter] || "大会";
  const challenge = chapter === 4 ? "自由課題（最高の一台）"
    : regulation?.label?.replace(/^課題フレーバー/, "").replace("（大会支給）", "使う") || "大会の課題を確認する";
  const stock = chapter === 4 ? declaredStock(regulation?.supply)
    : "課題の葉は大会支給で使い放題。ほかは手持ちから。";
  const supply = chapter === 4 ? "申請した葉は好きなだけ使える。" : "課題の葉は大会が用意し、好きなだけ使える。";
  const materialNotes = supply + "ほかの葉は自分の在庫から持ち込む。事前に練習した葉ほど手に馴染む。";
  const match = chapterMatch(chapter);
  const attempt = chapter === 1 && state?.chapter === 1 ? state.tournament?.voteAttempt : null;
  const format = match?.craft ? tournamentFormat(match.craft)
    : attempt?.voted ? tournamentFormat(attempt) : formatForChapter(chapter);
  const rounds = format?.rounds ?? 2;
  const legacyScore = chapter === 1 && state?.chapter === 1 && state.phase === "tournament" && !attempt && state.tournament?.rulesVersion < 2;
  const judging = chapter === 1 ? !legacyScore && ch1Judging(attempt, rounds) : laterJudging(chapter, match, guestAnnounced, rounds);
  const amount = format ? `全員${format.grams}g。1g単位で配合する。` : "";
  const summary = legacyScore ? "一台の総合点で順位を決める。"
    : chapter === 1 ? "審査員3人が各10点を準備・提供・調整に分けて投票。総得票で順位を決める。"
    : finalOnlyMatch(match, chapter) ? "最後の調整後に一度だけ投票し、総得票で順位を決める。"
    : "準備・提供・二度の調整で投票。総得票で順位を決める。";
  const craft = match?.craft;
  const article = (title, ...lines) => ({ tag: "section", cls: "rule-article", children: [
    { tag: "h3", text: title }, ...lines.filter(Boolean).map(paragraph),
  ] });
  return { tag: "article", cls: "rule-sheet", test: "rule-sheet", dom: { dataset: { chapter: String(chapter) }, "aria-label": `${tournament}の競技規則` }, children: [
    { tag: "p", cls: "rule-sheet-eyebrow", text: tournament },
    article("第一条　課題", challenge + "。"),
    article("第二条　配合", amount, judging ? stock : materialNotes),
    article(format ? "第三条　調整（ゲーム内時間）" : "第三条　調整", adjustmentSchedule(format)),
    (judging || legacyScore) && article("第四条　審査", summary),
    judging && { tag: "details", cls: "rule-fine-print", children: [
      { tag: "summary", text: "材料と投票の細則" },
      ...notes("使える葉", materialNotes),
      ...judging,
      ...(!craft || craft.tastingVersion === 1 ? notes("提供後の評価",
        "工程の出来が8割、試喫が2割。香り・味わい・煙・吸い心地・持ちを確かめる。",
        "味は十分に出ればよく、調整で熱を戻せば挽回できる。") : []),
      ...(!legacyFourth(chapter, match) ? notes("審査員の好み",
        "技術・吸い感・味の比重は審査員ごとに違う。",
        "吸い感は同じ「軽い」でも目印に近いほど高評価。水量・詰め方・穴あけで合わせよう。",
        "好みと同じ段は＋2〜3点、隣は＋1点、正反対は−1点。軽い派と重い派がいても「普通」なら全員に加点。",
        "味は好きな葉の割合が多いほど上がり、苦手な味で下がる。") : []),
    ] },
  ] };
}

function declaredStock(id) {
  const leaf = DB.flavorById?.[id];
  const name = id ? `「${leaf?.short_name || leaf?.name || id}」` : "葉";
  return `申請した${name}は使い放題。ほかは手持ちから。`;
}

function adjustmentSchedule(format) {
  if (!format) return "提供後に2回調整する。";
  const { minutes, rounds } = format;
  if (rounds === 1) return `提供から${minutes}分後に1回。`;
  const times = Array.from({ length: rounds }, (_, i) => (i + 1) * minutes / rounds);
  return `提供から${times.join("分・")}分後の${rounds}回。`;
}

const paragraph = text => ({ tag: "p", text });
const notes = (title, ...lines) => [{ tag: "h4", text: title }, ...lines.filter(Boolean).map(paragraph)];

const roundPoints = rounds => SAKURAI.rounds.slice(0, 2 + rounds).map((_, round) =>
  ch1RoundPoints("uezono", round, { tournamentFormat: { rounds } })).join("・");
const pacing = (personal, spend, judges = 3, rounds = 2) => personal
  ? `審査員${judges}人が各10点を持つ。準備・提供・${rounds === 1 ? "最後の調整" : "二度の調整"}のどこで何点入れるかは審査員次第。見送った票は次へ持ち越す。`
  : `審査員${judges}人が各10点を、準備・提供・${rounds === 1 ? "調整の3回" : "調整1回目・調整2回目の4回"}に分けて入れる（${spend}点）。`;
function allocationRule(useComparison, useForm) {
  if (!useComparison) return notes("票の配り方", "各回は1位に「その回の点−1」、2位に1点。");
  return [
    ...notes("票の配り方", "1点なら1位の台へ。2点以上なら1点を比較票にし、残りを1位の台に入れる。"),
    ...notes("比較票", "審査員は1位以外の台を順番に試す。投票の持ち点とは別に、台の出来を評価点で比べる。",
      `試した台と2位の評価差が${COMPARISON_MARGIN}点以内ならその台へ、差が大きければ2位の台へ入れる。`),
    useForm && paragraph("挑戦ごとにライバルの調子と台を回る順番が変わる。"),
  ];
}
function ch1Judging(attempt, rounds) {
  const sakurai = attempt ? isSakuraiVotes(attempt) : voteStyleFrom(config) === "sakurai";
  const evaluation = sakurai
    ? "各回は、その回に仕上げた工程の成績で決める。提供の回は制作ボーナスも加わる。温度計の「攻めの帯」で提供・調整を終えると、その回の審査が伸びる。"
    : "各回は、その回までに仕上げた工程の成績で決める。提供の回は制作ボーナスも加わる。";
  return [
    ...notes("投票のタイミング", pacing(!attempt || attempt.personalBallots, roundPoints(rounds), 3, rounds),
      "千翠は最後の1点を、もう一口吸いたい一台に入れる。"),
    ...allocationRule(!attempt || attempt.comparisonBallot, !attempt || attempt.rivalForm),
    ...notes("各回の評価", evaluation),
  ];
}

// 最終評価だけで決める試合（FVO・2026-12-12）。試合前は新しい方式、試合中は開始時の方式で説明する。
const FINAL_ONLY_CHAPTERS = new Set([2, 3, 4]);
const chapterMatch = chapter => chapter === 2 ? state?.flags?._ch2_tournament
  : chapter === 3 ? state?.flags?._ch3_tournament : chapter === 4 && state?.chapter === 4 ? state.flags?._ch4?.match : null;
/** 第4章の版2までの試合。はじめの台を工程の平均で比べ、審査員ごとの好みは見ない。 */
const legacyFourth = (chapter, match) => chapter === 4 && !!match?.craft && (match.rulesVersion ?? 1) < 3;
const finalOnlyMatch = (match, chapter) => FINAL_ONLY_CHAPTERS.has(chapter) && (!match?.craft || !!match.finalOnly);
const lastAdjustment = rounds => rounds === 3 ? "三度目の調整" : "二度目の調整";
function voteNotes(judges, spend, match, finalOnly, rounds) {
  const base = "新しい試合では全出場者に基礎票1点が入る。";
  if (finalOnly) return notes("投票のしかた",
    `審査員${judges.length}人が各10点を持つ。途中の回には入れず、${lastAdjustment(rounds)}のあとに上位から順に4・3・2・1点を入れる。`,
    `${base}挑戦ごとにライバルの調子が変わる。`);
  return [
    ...notes("投票のしかた", pacing(match.personalBallots, spend.join("・"), judges.length)),
    ...allocationRule(match.comparisonBallot, match.rivalForm),
    paragraph(base),
  ];
}

function laterJudging(chapter, match, guestAnnounced, rounds) {
  if (!FINAL_ONLY_CHAPTERS.has(chapter)) return null;
  const finalOnly = finalOnlyMatch(match, chapter);
  const votes = (judges, spend) => voteNotes(judges, spend, match, finalOnly, rounds);
  const ties = order => notes("同点の場合",
    `${finalOnly ? "" : "各回の"}審査で評価が同じなら${order}の順。`,
    `最終順位は総得票で決め、同点なら${finalOnly ? "最後" : "最終回"}の出来栄えで比べる。それも同じなら審査と同じ順。`,
    chapter === 4 ? "はじめの出来栄えは一台の総合点。" : "出来栄えは試喫や審査員の好みを反映する前の総合点。");
  if (chapter === 2) {
    const judges = chapterTwoJudges(match);
    return [
      ...notes("審査の対象", `${guestAnnounced || judges[0] !== "samechan" ? "" : "ゲスト審査員は大会当日発表。"}${finalOnly ? "最後に仕上がった一台" : "その回まで"}の出来栄えを比べる。`),
      ...votes(judges, CH2_SPEND),
      ...ties("あげは・はじめ・神崎竜二・クラウド"),
    ];
  }
  if (chapter === 3) {
    const { emil, dr_charcoal, uezono: guest } = LINGERING;
    const judges = chapterThreeJudges(match?.craft ? match : undefined);
    const uezono = judges.includes("uezono");
    return [
      ...notes("試喫順", finalOnly ? "最後の出来栄えを比べる。" : "その回までの出来栄えを比べる。",
        finalOnly ? "最後の試喫順は挑戦ごと・審査員ごとに決まり、洞吹は先になりやすい。" : "試喫順は挑戦ごと、審査員と回ごとに決まり、洞吹は先になりやすい。",
        `${finalOnly ? "" : "提供以降、"}審査員が水を挟まず洞吹の直後に吸った台の評価は、エミルなら${-emil.contrast}点${uezono ? `、上園なら${-guest.contrast}点` : ""}下がり、博士なら${dr_charcoal.contrast}点上がる。変わるのは投票前の評価点。`,
        `水を飲むかは自動で決まる。洞吹の後に飲む割合はエミルが${emil.waterChance * 100}%、博士が${dr_charcoal.waterChance * 100}%${uezono ? `、上園が${guest.waterChance * 100}%` : ""}。千翠は毎回飲む。`),
      ...votes(judges, CH3_SPEND),
      ...ties("はじめ・洞吹・スティーブ・ヴォルク"),
    ];
  }
  const judges = chapterFourJudges(match?.craft ? match : undefined);
  const legacy = legacyFourth(chapter, match);
  const late = rounds === 3 ? "調整2・3回目の平均" : "調整2回目";
  return [
    ...notes("審査の対象", legacy
      ? "千翠・ダ・シルヴァ・エミルは、はじめの台をその回までに仕上げた工程の平均で評価し、最後の回は一台の総合点を見る。"
      : `はじめの台は、穴あけ・炭の温度・提供・調整1回目・${late}・最終総合を見る。穴あけを省いた台は、その項目を外す。`,
      finalOnly ? `${lastAdjustment(rounds)}のあとに全項目で一度だけ評価する。`
        : !legacy && "その回までに確定した項目で評価する。",
      finalOnly ? "相手の台には、最後の出来栄えの点を使う。" : "相手の台には、各回ごとの出来栄えの点を使う。"),
    ...votes(judges, CH4_SPEND),
    ...ties("はじめ・なる・シェイク・王 煙楼"),
  ];
}

// 縦だけの時は横の紙を作らず、中身の木を縦のシートへ渡す（#5702）。小窓の本文は横に並ぶ箱（bodyRow）だった
export const openRuleSheet = () => {
  const tree = ruleSheetTree();
  return modal({
    title: "大会の規則",
    className: "rule-sheet-modal",
    body: () => treeDom(tree),
    verticalSheet: { tree, bodyRow: true },
    options: [{ label: "閉じる", value: true, primary: true, test: "rule-sheet-close" }],
  });
};
