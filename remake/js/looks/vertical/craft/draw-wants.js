// 吸い感の目盛りに添える「その吸い感が好きな審査員」の人の印（#6113 の13）。
// [軽い, 普通, 重い] の席の並びを使う。水煙VSは cs.drawWants で渡す。
// 本編は大会の本番だけ、審査席の顔ぶれから引く。店頭のタブレットと本戦の紹介で見せる好みと同じもので、セーブには書かない。
import { el } from "../../../core/util.js";
import { state } from "../../../core/state.js";
import { DRAW_LEVELS, drawFans, drawLabel, drawPosition, drawTarget, hasOppositeFans, judgeWeights, tournamentSeats } from "../../../core/judge-preferences.js";

const panels = new WeakMap(); // 同じ一台の間は同じ並びを返し、目盛りを作り直さない

// 配合の比重と目印は、実際に好みが票へ反映される試合だけで出す。
export function craftJudges(cs) {
  if (cs?.practiceKind === "versus") return cs.judges ?? [];
  if (cs?.mode !== "tournament" || cs.practiceKind) return [];
  const first = state.tournament, fourth = state.flags?._ch4?.match;
  if (cs.chapter === 1 && !first?.voteAttempt && first?.rulesVersion < 2) return [];
  if (cs.chapter === 4 && fourth?.craft && (fourth.rulesVersion ?? 1) < 3) return [];
  return tournamentSeats(cs.chapter, state);
}

export function drawWantsOf(cs) {
  if (cs?.drawWants || cs?.mode !== "tournament" || cs.practiceKind) return cs?.drawWants;
  if (!panels.has(cs)) {
    const fans = drawFans(craftJudges(cs));
    panels.set(cs, fans.some(seats => seats.length) ? fans : undefined);
  }
  return panels.get(cs);
}

// 注ぐ前に、広く喜ばれる仕上がりと、特に合わせたい人の狙いを分けて伝える。
export function waterAdvice(cs, wants) {
  const counts = wants.map(seats => seats.length);
  const popular = Math.max(...counts);
  const focus = craftJudges(cs).filter(judge => {
    const { draw, tech, taste } = judgeWeights(judge);
    return judge.id !== "balance" && draw > Math.max(tech, taste);
  });
  const priorities = new Set(focus.map(judge => drawLabel(drawTarget(judge))));
  const priority = priorities.size === 1 ? [...priorities][0] : null;
  if (hasOppositeFans(wants)) {
    const target = priority ? `吸い感重視は「${priority}」派だ` : "一人に合わせるなら三角だ";
    return `「普通」なら全員に加点\n${target}`;
  }
  if (counts.indexOf(popular) !== counts.lastIndexOf(popular)) {
    return priority ? `吸い感重視は「${priority}」派だ\nそこの三角を狙ってみろ` : "隣の段でも加点だ\n好きな三角を狙ってみろ";
  }
  const level = DRAW_LEVELS[counts.indexOf(popular)];
  const lead = popular === wants.flat().length ? `全員「${level}」派だ` : `「${level}」派が${popular}人だ`;
  return lead + "\n三角の近くで指を離せ";
}

// 人の印は好みが一致する人数のまま。隣の加点と正反対の減点は別に示す。
export function drawImpact(wants, feel) {
  if (!hasOppositeFans(wants)) return "";
  if (feel === "普通") return "全員＋";
  if (feel === "軽い") return `${wants[2].length}人減点`;
  if (feel === "重い") return `${wants[0].length}人減点`;
  return "";
}

export const wantMarks = seats => el("span.vtc-wants", { "aria-hidden": "true" }, seats.map(() => el("i")));

// 人の印は区間ごとの人数、三角はその中で特に好む位置。半分先生は区間だけで採点する。
export function drawTargets(cs, wants) {
  const judges = cs.practiceKind === "versus" ? cs.judges || [] : wants.flat();
  const points = judges.filter(judge => judge.id !== "balance").map(drawTarget).filter(Number.isFinite);
  const counts = wants.map((seats, i) => DRAW_LEVELS[i] + seats.length + "人");
  const positions = points.map(value => Math.round(parseFloat(drawPosition(value))) + "％");
  return {
    description: "審査員の好み　" + counts.join("、") + (points.length ? " 軽い端から" + positions.join("、") : ""),
    key: points.length ? el("small.vtc-draw-target-key", "好み") : null,
    marks: points.length ? el("span.vtc-draw-targets", points.map(value =>
      el("span.vtc-draw-target", { style: { "--target": drawPosition(value) } }))) : null,
  };
}

/** 横の目盛り（詰め方・穴あけ）の下に、三つの区間とそろえて並べる。 */
export function syncWantRow(gauge, cs) {
  const wants = drawWantsOf(cs);
  if (gauge.wants === wants) {
    if (gauge.impact || gauge.vsWants) syncFeel(gauge);
    return;
  }
  gauge.vsWants = null;
  gauge.impact = null;
  gauge.wants = wants;
  gauge.querySelector(".vtc-want-row")?.remove();
  gauge.querySelector(".vs-draw-key")?.remove();
  gauge.querySelector(".vtc-draw-targets")?.remove();
  gauge.querySelector(".vtc-draw-target-key")?.remove();
  gauge.removeAttribute("aria-description");
  if (!wants) return;
  const { description, key, marks } = drawTargets(cs, wants);
  gauge.setAttribute("aria-description", description);
  if (marks) {
    gauge.querySelector(".draw-gauge-label").append(key);
    gauge.querySelector(".draw-gauge-track").append(marks);
  }
  if (hasOppositeFans(wants) && key) gauge.impact = { key, description };
  if (cs.practiceKind !== "versus") {
    gauge.append(el("span.vtc-want-row", wants.map(wantMarks)));
    syncFeel(gauge);
    return;
  }
  // VSは最大4人。水入れと同じ人の印に人数を添え、吸い感の3区間に揃える。
  const counts = wants.map(seats => seats.length);
  const now = el("b"), next = el("b");
  const cells = counts.map((n, i) => el("span.vtc-wants", [
    DRAW_LEVELS[i], el("i"), el("b", String(n)),
  ]));
  gauge.append(
    el("span.vs-draw-key", [el("span", ["今", now]), el("span", ["予想", next])]),
    el("span.vtc-want-row.vs-draw-counts", cells),
  );
  gauge.vsWants = { now, next, cells };
  syncFeel(gauge);
}

// 目盛りは連続値。±0.5の境目はどちらも「普通」なので、輪の座標でなく判定から欄を選ぶ。
function syncFeel(gauge) {
  if (gauge.hidden) return;
  const { feel, forecast } = gauge.dataset;
  const predicted = forecast ? drawLabel(Number(forecast)) : "";
  if (gauge.impact) {
    const impact = drawImpact(gauge.wants, predicted || feel);
    const { key, description } = gauge.impact;
    if (impact && key.textContent !== impact) {
      key.textContent = impact;
      key.dataset.impact = impact;
      gauge.setAttribute("aria-description", description + "。吸い感の評価　" + impact);
    }
  }
  const row = gauge.vsWants;
  if (!row || (row.feel === feel && row.forecast === forecast)) return;
  row.feel = feel;
  row.forecast = forecast;
  row.now.textContent = feel;
  row.next.textContent = predicted;
  row.cells.forEach((cell, i) => cell.classList.toggle("on", DRAW_LEVELS[i] === (predicted || feel)));
}
