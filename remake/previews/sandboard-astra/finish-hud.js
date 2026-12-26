import { toMeters } from "./race.js";
import { marginText } from "./menu.js";
import { rivalName } from "./art.js";

// 全長のバーでは終盤の二人が重なる。残り100mだけ同じ縮尺の上下2本に切り替える。
const last100 = meters => Math.max(0, Math.min(1, 1 - meters / 100));

export function createFinishHud(nodes, set) {
  const { done, other, duel, place, gap, course } = nodes;
  const rail = done.parentElement;
  const challenger = duel.querySelector(".challenger img");
  const defender = duel.querySelector(".defender img");
  let firstLead;

  function reset(portrait, who) {
    firstLead = 0;
    place.classList.remove("leading");
    duel.hidden = true;
    delete duel.dataset.side;
    duel.dataset.who = who || "";
    if (portrait) defender.src = portrait;
  }

  function update(g, rival, reduced) {
    const remaining = toMeters(g.course.length - g.z);
    const sprint = !!rival && remaining <= 100;
    rail.classList.toggle("sprint", sprint);
    course.classList.toggle("remaining", sprint && !g.finished);
    done.style.transform = "scaleX(" + (sprint ? last100(remaining) : g.z / g.course.length) + ")";
    if (!rival) return false;

    const lead = toMeters(g.z - rival.z);
    const distance = Math.abs(lead);
    const name = rivalName(g.rival.who);
    const ahead = g.race ? g.race.won : lead >= 0;
    set(place, ahead ? "1st" : "2nd");
    place.classList.toggle("leading", sprint && ahead);
    if (g.race) {
      set(gap, marginText(g.timing));
    } else if (rival.finished) {
      set(gap, name + " ゴール");
    } else {
      const meters = sprint && distance < 10 ? distance.toFixed(1) : String(Math.round(distance));
      const side = ahead ? "後" : "前";
      set(gap, Number(meters) ? `${name} ${meters}m${side}` : name + " 並走");
    }
    if (sprint) {
      if (!g.finished) set(course, "残り " + Math.ceil(remaining) + "m");
      other.style.transform = "scaleX(" + last100(remaining + lead) + ")";
    } else {
      other.style.transform = "translateX(" + Math.min(100,rival.z/g.course.length*100) + "%)";
    }

    // 残り60mで最初に先行していた方を記録。並走中の微差では逆転扱いにしない。
    if (!firstLead && remaining <= 60 && distance >= .3) firstLead = Math.sign(lead);
    // 一度並んだら、境界付近の小さな差でカットインを出し直さない。
    const close = !g.finished && g.rivalFinishT === null && remaining <= 60
      && distance <= Math.min(duel.hidden ? 8 : 12, 1.5 + remaining*.25);
    const show = close && g.airKind !== "big" && !g.fallT && challenger.naturalWidth > 0 && defender.naturalWidth > 0;
    if (duel.hidden === show) duel.hidden = !show;
    if (show) {
      // 最後のカットインも判定と同じ左右に。重なったときは直前の並びを保つ。
      if (Math.abs(g.x-rival.x) > .04 || !duel.dataset.side) duel.dataset.side = g.x < rival.x ? "left" : "right";
      const offset = reduced ? 0 : Math.max(-24,Math.min(24,Math.round(lead * 9)));
      duel.style.setProperty("--edge", (19.5 + offset / 10) + "rem");
    }
    return sprint;
  }
  return { reset, update, get firstLead() { return firstLead; } };
}
