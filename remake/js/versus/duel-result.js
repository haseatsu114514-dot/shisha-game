// 一台勝負の開票。名札・票・一台の比較は常に同じ席順。両端末で同じ側に同じ色を出す。
import { el } from "../core/util.js";
import { DB } from "../core/data.js";
import { fighterArt } from "./cast.js";
import { judgePortrait } from "./guests.js";
import { FINAL, RIVALS, shortFlavor } from "./rules.js";

const names = { hajime: "はじめ", ...Object.fromEntries([...RIVALS, FINAL].map(r => [r.id, r.name])) };
const steps = { water: "水入れ", holes: "穴あけ", heat: "炭焼き", steam: "雑念回避", pull: "吸い出し" };
const seat = i => i === null ? "見送り" : (i + 1) + "P";
const number = n => n == null ? "─" : String(Math.round(n * 10) / 10);

function recipes(entries) {
  const row = (title, cells, highlight = false) => {
    const cell = i => el("td", {
      text: highlight ? number(cells[i]) : cells[i],
      class: highlight && cells.every(Number.isFinite) && cells[i] > cells[1 - i] ? "best" : "",
    });
    return el("tr", [cell(0), el("th", { scope: "row", text: title }), cell(1)]);
  };
  const flavors = [...new Set(entries.flatMap(e => Object.keys(e.mix)))];
  return el("table", { "aria-label": "1Pと2Pの一台を比較" }, [
    el("tbody", [
      row("技術点", entries.map(e => e.failed ? "失敗" : e.score.toFixed(1) + "点")),
      row("吸い感", entries.map(e => e.feel ?? "─")),
      ...flavors.map(id => row(shortFlavor(id), entries.map(e => e.mix[id] ? e.mix[id] + "g" : "─"))),
    ]),
    el("tbody", [
      row("ハガル", entries.map(e => DB.equipById[e.equipment.bowl].name)),
      row("熱管理器", entries.map(e => DB.equipById[e.equipment.hms].name)),
    ]),
    el("tbody", Object.entries(steps).map(([id, name]) => row(name, entries.map(e => e.steps[id]), true))),
  ]);
}

export async function showDuelResult({ players, entries, result, rival, side, sound, show, friend }) {
  const { votes, winner } = result;
  const totals = [0, 0];
  const counts = players.map(() => el("strong", "0"));
  const faces = players.map(({ character, name }, i) => el("div.sv-dr-player", { dataset: { seat: i, self: String(i === side) } }, [
    el("div.sv-dr-face", [fighterArt(character, i), el("div", [counts[i], "票"])]),
    el("div.sv-dr-tag", [el("b", seat(i) + (i === side ? " あなた" : !friend ? " CPU" : " 相手")),
      friend || i === side ? el("span", names[character]) : null]),
    el("b.sv-dr-name", [el("bdi", name)]),
  ]));
  const title = el("h1", { "aria-live": "polite", text: "開票" });
  const slips = rival.judges.map(guest => el("li", [
    el("img", { src: judgePortrait(guest), alt: "" }),
    el("span", [el("span", guest.code), el("b", guest.alias)]),
  ]));
  const list = el("ol.sv-dr-votes", { "aria-live": "polite" }, slips);
  const details = el("div.sv-dr-compare", { hidden: true, tabindex: "0" }, [
    el("p", "技術点・注目工程・味と吸い感で一人一票"),
    recipes(entries),
  ]);
  const skip = el("button.sv-go", { type: "button", text: "結果を見る", onclick: () => finish(true) });
  const toggle = el("button.sv-dr-toggle", { type: "button", text: "配合と工程を比べる", hidden: true, onclick: () => {
    sound("cursor");
    details.hidden = !details.hidden;
    list.hidden = !details.hidden;
    screen.classList.toggle("is-comparing", !details.hidden);
    toggle.textContent = details.hidden ? "配合と工程を比べる" : "投票に戻る";
    if (!details.hidden) {
      details.scrollTop = 0;
      details.focus({ preventScroll: true });
    }
  } });
  const footer = el("footer", { hidden: true });
  const screen = el("section.sv-duel-result", [
    el("header", [...faces, title]), list, details, skip, toggle, footer,
  ]);
  show(screen);
  skip.focus({ preventScroll: true });

  let timer, count = 0;
  function reveal() {
    const { side: pick, reason, focus } = votes[count];
    const slip = slips[count++];
    slip.dataset.seat = pick;
    // 技術点の低い一台が選ばれたときだけ逆転の印。比較表と同じ桁で判定する。
    const upset = pick !== null && entries.every(e => !e.failed)
      && Number(entries[pick].score.toFixed(1)) < Number(entries[1 - pick].score.toFixed(1));
    slip.append(el("small", "注目 " + steps[focus]), el("strong", reason),
      el("b", [upset && el("em", "逆転"), seat(pick)]));
    if (pick !== null) {
      counts[pick].textContent = ++totals[pick];
      if (!screen.classList.contains("is-fast")) counts[pick].animate?.(
        [{ transform: "scale(1.55)" }, { transform: "scale(1)" }], { duration: 240, easing: "ease-out" });
    }
  }
  function finish(fast) {
    if (skip.hidden) return;
    clearTimeout(timer);
    if (fast) screen.classList.add("is-fast");
    while (count < votes.length) reveal();
    if (winner !== null) faces[winner].classList.add("is-winner");
    title.textContent = winner === null ? "引き分け" : winner === side ? "勝利" : "敗北";
    title.classList.add("is-done", winner === null ? "is-draw" : winner === side ? "is-win" : "is-loss");
    skip.hidden = true;
    toggle.hidden = footer.hidden = false;
    toggle.focus({ preventScroll: true });
    sound("enter");
  }
  function tick() {
    if (!screen.isConnected) return;
    if (count === votes.length) return finish(false);
    reveal();
    sound("confirm");
    timer = setTimeout(tick, 720);
  }
  return new Promise(resolve => {
    const exit = (label, type, action) => el("button." + type, { type: "button", text: label, onclick: () => {
      sound("confirm");
      resolve(action);
    } });
    footer.append(exit(friend ? "退室" : "選び直す", "sv-back", "back"), exit("再戦", "sv-go", "rematch"));
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) finish(true);
    else timer = setTimeout(tick, 400);
  });
}
