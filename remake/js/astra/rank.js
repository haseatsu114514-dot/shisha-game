// 工程をまたいで使う一台分の札。ランクの判定・声・増減の残像は本編と共有する。
import { el } from "../core/util.js";
import { DB } from "../core/data.js";
import { createCraftRankCue } from "../core/audio.js";
import { buildCraftRank, CRAFT_GRADES, craftRankProgress, hitCraftRank } from "../craft/rank-hud.js";
import { cumulativeRankScore, cumulativeRankFloors, cumulativeRankMeasured } from "../craft/cumulative-rank.js";

export function makeRank(cs) {
  const hud = buildCraftRank();
  const node = hud.root;
  node.classList.add("astra-rank");
  const caption = node.querySelector(".craft-rank-caption");
  const badge = node.querySelector(".craft-rank-wide");
  const meter = node.querySelector(".craft-rank-meter");
  const next = el("span.ar-next", { "aria-hidden": "true", text: "未計測" });
  node.append(next);
  const cue = createCraftRankCue();
  const floors = cumulativeRankFloors(cs);
  let last = null, highest = -1, closed = false;

  function update(live) {
    if (closed || !cumulativeRankMeasured(cs, live)) return;
    const score = cumulativeRankScore(cs, DB.flavorById, live);
    if (score === last) return;
    const { grade, progress } = craftRankProgress(score, floors);
    const index = CRAFT_GRADES.indexOf(grade);
    const changed = grade !== node.dataset.grade;
    const loss = last !== null && score < last;
    // 直後の工程評価と同じ、現ランクの下限から次のランクまでの帯。
    // 昇格で帯の先頭に戻る時は減点の光を出さない。
    hud.update({ grade, progress, stepFill: progress, reset: changed },
      { pulse: !changed && score - last >= .75, miss: loss && last - score >= .5 });
    const goal = CRAFT_GRADES[index + 1];
    meter.setAttribute("aria-valuetext", goal ? `ランク${grade}内 ${Math.round(progress * 100)}%、次は${goal}` : "最高ランク");
    last = score;
    if (changed) {
      // ローカル試遊でも結果と同じ札を出す。読み込み中は大きな欧字を残す。
      const art = el("img", { alt:"", draggable:"false" });
      art.onload = () => { if (!closed && art.parentNode === badge) badge.dataset.artReady = "true"; };
      badge.append(art);
      art.src = `img/ui/craft-rank/rank-${grade}.webp`;
      caption.textContent = goal ? "NEXT" : "RANK";
      next.textContent = goal ? "› " + goal : "MAX";
      if (loss) hitCraftRank(node, [badge]);
      // 一度下がって戻った時にはコールを繰り返さない。
      if (highest >= 0 && index > highest) void cue.play(grade);
      highest = Math.max(index, highest);
    }
  }

  return { node, update, dispose() {
    closed = true;
    cue.stop();
    hud.dispose();
  } };
}
