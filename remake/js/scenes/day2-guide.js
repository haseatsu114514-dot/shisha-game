import { modal } from "../core/ui.js";
import { treeDom } from "../core/sheet-tree.js";
import { state } from "../core/state.js";
import { TOURNAMENT_DAY } from "../core/rules.js";
import { regulationFor } from "../craft/steps.js";
import { openRuleSheet } from "./rule-sheet.js";

export async function openDay2Guide() {
  const owner = state;
  if (owner?.chapter !== 1) return;
  const topics = [
    ["大会", `DAY${TOURNAMENT_DAY}にC.STATIONと同じビルのイベントホールでSMOKE CROWN CUP。${regulationFor({ mode: "tournament" }).label}。全員10gで作り、提供から15分後に一度調整する。`],
    ["公式アプリ", "ポワッとココタンは体力を使う自由行動で自動で1回転。ポワッと光ったら当たりで、経験値がもらえる。見逃したらMENUの「スロノート」で下へスクロールして当たり履歴を確認。人間関係の「スロットノート」からも開ける。"],
    ["昼と夜", "昼と夜に1回ずつ動ける。シフトの日は一日店番。夜の予定は地図の「！」が目印。行き先は看板をタップ。迷ったら十字キーで順に選べる。「成長↑」は経験値が多くもらえる印。"],
    ["配達", "PEPPERMINTとEDENへ届け、登録も済んだらtonariへ報告。配達で体力や行動枠は使わない。"],
  ];
  // 縦だけの時は縦のシートがこの木を直接描き、横の小窓は作らない（#5702）
  const tree = { tag: "div", cls: "guide-list", test: "day2-guide", children: [
    { tag: "div", cls: "guide-body", children: topics.map(([title, desc]) => ({ tag: "section", cls: "guide-topic", children: [
      { tag: "b", text: title }, { tag: "p", text: desc },
    ] })) },
  ] };
  while (state === owner) {
    const choice = await modal({
      title: "DAY2の案内",
      className: "guide-modal",
      body: () => treeDom(tree),
      verticalSheet: { tree },
      options: [
        { label: "閉じる", value: null, test: "day2-guide-close" },
        { label: "大会の規則", value: "rules", primary: true, test: "day2-guide-rules" },
      ],
    });
    if (choice !== "rules" || state !== owner) return;
    await openRuleSheet();
  }
}
