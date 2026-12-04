import { el } from "../../core/util.js";
import { displayName } from "../../core/data.js";
import { chapterPlanner } from "../../daily/planner.js";
import { plannerInvitations } from "../../daily/phone.js";

const stamps = { morning: "朝", after: "行動後", from: "この夜以降", deadline: "期限", offer: "LIME・返事待ち", booked: "LIME・約束", story: "本編" };

export function drawPlanner(page, game, context, close) {
  const { days, goal, left } = chapterPlanner(game, { ...context, invitations: plannerInvitations(context),
    nameOf: id => displayName(id, game, { context: "private" }) });
  const body = el("div.vt-planner-days", { tabindex: 0, "aria-label": "日ごとの予定" });
  for (const day of days) {
    const date = el("div.vt-planner-date", [el("small", { text: day.prep ? "出発前" : "DAY" }),
      el("b", { text: String(day.number).padStart(2, "0") }), day.today ? el("em", { text: "今日" }) : null]);
    const row = el("div.vt-planner-row", { dataset: { today: String(day.today), day: String(day.date) } }, [date]);
    if (day.goal) row.append(el("div.vt-planner-final", [el("small", { text: "当日" }), el("b", { text: goal })]));
    else for (const [slot, entries] of day.slots.entries()) {
      const past = day.today && slot < game.slot;
      row.append(el("div.vt-planner-cell", { dataset: { slot: String(slot), past: String(past) } },
        entries.length ? entries.map(({ label, kind }) => el("div.vt-planner-entry", { dataset: { kind } }, [
          el("small", { text: stamps[kind] }), el("span", { text: label }),
        ])) : [el("span.vt-planner-empty", { text: past ? "終了" : "空き" })]));
    }
    body.append(row);
  }
  page.replaceChildren(el("header.vt-planner-head", [
    el("div", [el("small", { text: `第${game.chapter}章` }), el("h2", { text: "スケジュール帳" })]),
    el("button", { type: "button", text: "閉じる", onclick: close }),
  ]), el("div.vt-planner-goal", [el("b", { text: goal }),
    el("span", { text: left === null ? "日程未定" : left ? `まで あと${left}日` : "当日" })]),
  el("div.vt-planner-columns", [el("span", { text: "日付" }), el("span", { text: "昼" }), el("span", { text: "夜" })]), body);
}
