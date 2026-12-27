import { formatForChapter, tournamentFormat } from "../craft/tournament-format.js";
import { modal } from "../core/ui.js";
import { treeDom } from "../core/sheet-tree.js";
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
  const challenge = regulation?.label?.replace(/^課題フレーバー/, "") || (chapter === 4 ? "自由課題（最高の一台）" : "大会の課題を確認する。");
  // 第4章で申請した葉は、課題の欄に銘柄と使える量が出る。
  const stock = regulation?.free && regulation.supply ? "ほかの葉は手持ちから。"
    : chapter === 4 ? "申請した葉は使い放題、ほかは手持ちから。" : "課題の葉は使い放題、ほかは手持ちから。";
  const supply = chapter === 4 ? "申請した葉は好きなだけ使える。" : "課題の葉は大会が用意し、好きなだけ使える。";
  const materialNotes = supply + "ほかの葉は自分の在庫から持ち込む。事前に練習した葉ほど手に馴染む。";
  const article = (title, text, icon) => ({ tag: "section", cls: "rule-article", icon, children: [{ tag: "h3", text: title }, { tag: "p", text }] });
  const match = chapterMatch(chapter);
  const attempt = chapter === 1 && state?.chapter === 1 ? state.tournament?.voteAttempt : null;
  const format = match?.craft ? tournamentFormat(match.craft)
    : attempt?.voted ? tournamentFormat(attempt) : formatForChapter(chapter);
  const rounds = format?.rounds ?? 2;
  const judging = chapter === 1 ? [ch1Judging(rounds)] : laterJudging(chapter, guestAnnounced, rounds);
  const legacyScore = chapter === 1 && judging[0] === "一台の総合点で順位を決める。";
  const craft = match?.craft;
  if (judging && !legacyScore) {
    if (!craft || craft.tastingVersion === 1)
      judging[0] += "提供からは工程の出来が8割、一口の中身が2割。香り・味わい・煙・吸い心地・持ちを確かめる。味は十分に出ればよく、調整で熱を戻せば挽回できる。";
    if (!legacyFourth(chapter, match)) judging[0] += "技術・吸い感・味の比重は審査員ごとに違う。吸い感は同じ「軽い」でも目印に近いほど高評価。水量・詰め方・穴あけで合わせよう。味は好きな葉の割合が多いほど上がり、苦手な味で下がる。";
  }
  const hasDetails = judging && !legacyScore;
  const amount = format ? `全員${format.grams}g。1g単位で配合。` : "";
  const summary = legacyScore ? judging[0] : chapter === 1
    ? ch1JudgingSummary()
    : finalOnlyMatch(match, chapter) ? finalOnlySummary(rounds) : "準備・提供・二度の調整で投票。総得票で順位が決まる。";
  const course = format ? ["制作", "提供", ...Array.from({ length: rounds }, (_, i) => `${(i + 1) * format.minutes / rounds}分`)]
    : ["制作", "提供", "調整", "再調整"];
  return { tag: "article", cls: "rule-sheet", test: "rule-sheet", dom: { dataset: { chapter: String(chapter) }, "aria-label": `${tournament}の競技規則` }, children: [
    { tag: "p", cls: "rule-sheet-eyebrow", text: tournament },
    article("第一条　課題", challenge, "flask"),
    article("第二条　材料", amount + (hasDetails ? stock : materialNotes), "bag"),
    { tag: "section", cls: "rule-article", icon: "shisha", children: [{ tag: "h3", text: format ? `第三条　審査${format.minutes}分・調整${rounds}回（提供後のゲーム内時間）` : "第三条　一台の進行" },
      { tag: "ol", cls: "rule-course", row: true, children: course.map(text => ({ tag: "li", cls: "rule-stop", text })) },
    ] },
    judging && article(chapter === 1 && !legacyScore ? "第四条　審査　総得票で順位を決定" : "第四条　審査", summary, "trophy"),
    hasDetails && { tag: "details", cls: "rule-fine-print", children: [
      { tag: "summary", text: "材料と投票の細則" },
      { tag: "h4", text: "第二条　材料" }, { tag: "p", text: materialNotes },
      { tag: "h3", text: "第四条　審査" },
      ...judging.map(text => ({ tag: "p", text })),
    ] },
  ] };
}

const roundPoints = rounds => SAKURAI.rounds.slice(0, 2 + rounds).map((_, round) =>
  ch1RoundPoints("uezono", round, { tournamentFormat: { rounds } })).join("・");
const pacing = (personal, spend, judges = 3, rounds = 2) => personal
  ? `審査員${judges}人が各10点を持つ。準備・提供・${rounds === 1 ? "最後の調整" : "二度の調整"}のどこで何点入れるかは審査員次第。見送った票は次へ持ち越す。`
  : `審査員${judges}人が各10点を、準備・提供・${rounds === 1 ? "調整の3回" : "調整1回目・調整2回目の4回"}に分けて入れる（${spend}点）。`;
const formNote = "挑戦ごとにライバルの調子と比較票を回す卓順が変わる。";
const allocationRule = (useComparison, useForm) => useComparison
  ? `1点なら最高評価の台へ。2点以上なら、1点を別の台への比較票とし、残りを最高評価の台へ入れる。台の出来を示す評価点と、投票の持ち点は別。審査員が持ち回りで見る台が次点の評価から${COMPARISON_MARGIN}点以内ならその台へ、それより差があれば次点へ入れる。${useForm ? formNote : ""}`
  : "各回は1位に「その回の点−1」、2位に1点。";
function ch1JudgingSummary() {
  const attempt = state?.chapter === 1 ? state.tournament?.voteAttempt : null;
  const pace = !attempt || attempt.personalBallots ? "どこで何点入れるかは審査員次第。" : "各回の配点は固定。";
  return `審査員3人が各10点。${pace}千翠の最後の1点はもう一口吸いたい一台へ。`;
}
function ch1Judging(rounds) {
  const tournament = state?.chapter === 1 ? state.tournament : null;
  const attempt = tournament?.voteAttempt;
  // 試合中は開始時の方式。票の記録がない旧版の試合は、一台の総合点で順位が決まる。
  if (state?.chapter === 1 && state.phase === "tournament" && !attempt && tournament?.rulesVersion < 2) {
    return "一台の総合点で順位を決める。";
  }
  const sakurai = attempt ? isSakuraiVotes(attempt) : voteStyleFrom(config) === "sakurai";
  const evaluation = sakurai
    ? "各回は、その回に仕上げた工程の成績で決める。提供の回は制作ボーナスも加わる。温度計の「攻めの帯」で提供・調整を終えると、その回の審査が伸びる。"
    : "各回は、その回までに仕上げた工程の成績で決める。提供の回は制作ボーナスも加わる。";
  const rule = allocationRule(!attempt || attempt.comparisonBallot, !attempt || attempt.rivalForm);
  return `${pacing(!attempt || attempt.personalBallots, roundPoints(rounds), 3, rounds)}${rule}千翠は最終回の持ち点から1点を残し、もう一口吸いたい一台へ入れる。${evaluation}`;
}

// 最終評価だけで決める試合（FVO・2026-12-12）。試合前は新しい方式、試合中は開始時の方式で説明する。
const FINAL_ONLY_CHAPTERS = new Set([2, 3, 4]);
const chapterMatch = chapter => chapter === 2 ? state?.flags?._ch2_tournament
  : chapter === 3 ? state?.flags?._ch3_tournament : chapter === 4 && state?.chapter === 4 ? state.flags?._ch4?.match : null;
/** 第4章の版2までの試合。はじめの台を工程の平均で比べ、審査員ごとの好みは見ない。 */
const legacyFourth = (chapter, match) => chapter === 4 && !!match?.craft && (match.rulesVersion ?? 1) < 3;
const finalOnlyMatch = (match, chapter) => FINAL_ONLY_CHAPTERS.has(chapter) && (!match?.craft || !!match.finalOnly);
const lastAdjustment = rounds => rounds === 3 ? "三度目の調整" : "二度目の調整";
const finalOnlySummary = rounds => `途中の票はなし。${lastAdjustment(rounds)}のあとに一度だけ投票する。`;
const finalOnlyAllocation = (judges, rounds) =>
  `審査員${judges}人が各10点を持つ。途中の回には入れず、${lastAdjustment(rounds)}まで吸ってから、4台を上から並べて4・3・2・1点を入れる。挑戦ごとにライバルの調子が変わる。新しい試合では全出場者に基礎票1点が入る。`;
const finalOnlyStandings = order =>
  `審査で評価が同じなら${order}の順。最終順位は総得票で決め、同点なら最後の出来栄え（一台の総合点。試飲や審査員の好みを反映する前）、それも同じなら審査と同じ順。`;
const allocation = (spend, match, judges) =>
  `${pacing(!match?.craft || match.personalBallots, spend.join("・"), judges)}${allocationRule(!match?.craft || match.comparisonBallot, !match?.craft || match.rivalForm)}新しい試合では全出場者に基礎票1点が入る。`;
const standings = order =>
  `各回の審査で評価が同じなら${order}の順。最終順位は総得票で決め、同点なら最終回の出来栄え（一台の総合点。試飲や審査員の好みを反映する前）、それも同じなら各回の審査と同じ順。`;

function laterJudging(chapter, guestAnnounced, rounds) {
  if (chapter === 2) {
    const progress = state?.flags?._ch2_tournament;
    const judges = chapterTwoJudges(progress), finalOnly = finalOnlyMatch(progress, 2);
    return [
      `${guestAnnounced || judges[0] !== "samechan" ? "" : "ゲスト審査員は大会当日発表。"}${finalOnly ? "最後に仕上がった一台" : "その回まで"}の出来栄えを比べる。`,
      finalOnly ? finalOnlyAllocation(judges.length, rounds) : allocation(CH2_SPEND, progress, judges.length),
      (finalOnly ? finalOnlyStandings : standings)("あげは・はじめ・神崎竜二・クラウド"),
    ];
  }
  if (chapter === 3) {
    const { emil, dr_charcoal, uezono: guest } = LINGERING;
    const progress = state?.flags?._ch3_tournament;
    const judges = chapterThreeJudges(progress?.craft ? progress : undefined);
    const uezono = judges.includes("uezono"), finalOnly = finalOnlyMatch(progress, 3);
    return [
      `${finalOnly ? "最後の" : "その回までの"}出来栄えを比べる。`,
      `${finalOnly ? "最後の試喫順は挑戦ごと・審査員ごとに決まり、洞吹は先になりやすい。" : "試喫順は挑戦ごと、審査員と回ごとに決まり、洞吹は先になりやすい。提供以降、"}審査員が水を挟まず洞吹の直後に吸った台の評価は、エミルなら${-emil.contrast}点${uezono ? `、上園なら${-guest.contrast}点` : ""}下がり、博士なら${dr_charcoal.contrast}点上がる。変わるのは投票前の評価点。水を飲むかは自動で決まり、洞吹の後に飲む割合はエミルが${emil.waterChance * 100}%、博士が${dr_charcoal.waterChance * 100}%${uezono ? `、上園が${guest.waterChance * 100}%` : ""}。千翠は毎回飲む。`,
      finalOnly ? finalOnlyAllocation(judges.length, rounds) : allocation(CH3_SPEND, progress, judges.length),
      (finalOnly ? finalOnlyStandings : standings)("はじめ・洞吹・スティーブ・ヴォルク"),
    ];
  }
  if (chapter === 4) {
    const match = state?.chapter === 4 ? state.flags?._ch4?.match : null;
    const legacy = legacyFourth(chapter, match);
    const judges = chapterFourJudges(match?.craft ? match : undefined);
    const finalOnly = finalOnlyMatch(match, 4);
    const late = rounds === 3 ? "調整2・3回目の平均" : "調整2回目";
    return [
      legacy
        ? "千翠・ダ・シルヴァ・エミルは、はじめの台をその回までに仕上げた工程の平均で評価し、最後の回は一台の総合点を見る。"
        : `はじめの台は、穴あけ・炭の温度・提供・調整1回目・${late}・最終総合のうち、${finalOnly ? lastAdjustment(rounds) + "のあとに全項目で一度だけ評価する" : "その回までに確定した項目で評価する"}。穴あけを省いた台は、その項目を外す。`,
      finalOnly ? "相手の台には、最後の出来栄えの点を使う。" : "相手の台には、各回ごとの出来栄えの点を使う。",
      finalOnly ? finalOnlyAllocation(judges.length, rounds) : allocation(CH4_SPEND, match, judges.length),
      finalOnly
        ? "審査で評価が同じなら、はじめ・なる・シェイク・王 煙楼の順。最終順位は総得票で決め、同点なら最後の出来栄え（はじめは一台の総合点）、それも同じなら審査と同じ順。"
        : "各回の審査で評価が同じなら、はじめ・なる・シェイク・王 煙楼の順。最終順位は総得票で決め、同点なら最終回の出来栄え（はじめは一台の総合点）、それも同じなら各回の審査と同じ順。",
    ];
  }
  return null;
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
