// 一台勝負の開票。名札・票・一台の比較は常に同じ席順。両端末で同じ側に同じ色を出す。
import { el } from "../core/util.js";
import { DB } from "../core/data.js";
import { flavorPackageArt } from "../daily/shop-product-art.js";
import { fighterArt } from "./cast.js";
import { judgePortrait } from "./guests.js";
import { FINAL, RIVALS, shortFlavor } from "./rules.js";

const names = { hajime: "はじめ", ...Object.fromEntries([...RIVALS, FINAL].map(r => [r.id, r.name])) };
const steps = { water: "水入れ", holes: "穴あけ", heat: "炭焼き", steam: "雑念回避", pull: "吸い出し" };
const seat = i => i === null ? "見送り" : (i + 1) + "P";
const number = n => n == null ? "─" : String(Math.round(n * 10) / 10);

// 末尾の「ド」「ル」だけを次の行に残さず、狭い時は器の種類の前で折る。
function kitName(id) {
  return DB.equipById[id].name.split(/(?=リッド$|ハガル$|ボウル$)/).map(part => el("span", part));
}

// 両席の順序、色、技術点は切り替えても不変。配合は12g、工程は100点を満量にする。
function recipes(entries, votes, judges) {
  const row = (title, cells, { leaf, step } = {}) => {
    function cell(i) {
      const value = cells[i];
      const amount = Number.isFinite(value) ? value / (leaf ? 12 : 100) : null;
      const label = leaf ? value ? value + "g" : "─" : step ? number(value) : value;
      const best = step && cells.every(Number.isFinite) && Number(label) > Number(number(cells[1 - i]));
      return el("td", { dataset: { seat: i }, class: best ? "best" : "" }, [
        el("span", label),
        amount !== null && el("i", {
          "aria-hidden": "true", style: { "--amount": amount },
        }),
      ]);
    }
    const art = leaf && flavorPackageArt(leaf, 1.85, { unit: "em", fallback: () => document.createDocumentFragment() });
    const watcher = step && judges[votes.findIndex(vote => vote.focus === step)];
    return el("tr", [cell(0), el("th", { scope: "row" }, [
      art, watcher && el("small", watcher.code + " 注目"), title,
    ]), cell(1)]);
  }
  const flavors = [...new Set(entries.flatMap(e => Object.keys(e.mix)))];
  const density = flavors.length <= 2 ? "few short" : flavors.length <= 4 ? "few" : "";
  return el("table", { "aria-label": "1Pと2Pの一台を比較" }, [
    el("tbody.sv-dr-scores", [
      row("技術点", entries.map(e => e.failed ? "失敗" : e.score.toFixed(1) + "点")),
    ]),
    el("tbody.sv-dr-blend", { class: density }, [
      row("吸い感", entries.map(e => e.feel ?? "─")),
      ...flavors.map(id => row(shortFlavor(id), entries.map(e => e.mix[id] ?? 0), { leaf: id })),
    ]),
    el("tbody.sv-dr-work", { hidden: true }, [
      ...Object.entries(steps).map(([id, name]) => row(name, entries.map(e => e.steps[id]), { step: id })),
      row("ハガル", entries.map(e => kitName(e.equipment.bowl))),
      row("熱管理器", entries.map(e => kitName(e.equipment.hms))),
    ]),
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
  const table = recipes(entries, votes, rival.judges);
  const details = el("div.sv-dr-compare", { hidden: true, tabindex: "0" }, [table]);
  const skip = el("button.sv-go", { type: "button", text: "結果を見る", onclick: () => finish(true) });
  // 開票箱、葉の箱、炭。選択中の札に合わせてインクの色を反転する。
  const symbols = [
    "M3 12h5l-1-2H4L2 15h20l-2-5h-3l-1 2h4 M2 17h20v5H2z M7 6l8-4 3 6-4 5h-4z",
    "M3 5l9-3 9 3-9 3z M3 7l8 3v12l-8-3z M13 10l8-3v12l-8 3z",
    "M2 14h20l-4 7H6z M5 12L3 6l6-2 2 6z M13 10l2-7 6 2-2 7z",
  ];
  const views = el("div.sv-dr-views", { role: "group", "aria-label": "二人の一台を比べる", hidden: true },
    ["投票", "配合", "工程"].map((text, i) => el("button", {
      type: "button", "aria-pressed": String(i === 0), onclick: () => display(i),
    }, [el("span", { "aria-hidden": "true", html: `<svg viewBox="0 0 24 24"><path d="${symbols[i]}" fill="currentColor"/></svg>` }), text])));
  // 短い画面では、選択中の札をもう一度押して続きを読める。
  const more = el("small", { hidden: true });
  const atEnd = () => details.scrollTop + details.clientHeight >= details.scrollHeight - 1;
  const track = () => {
    more.hidden = details.scrollHeight <= details.clientHeight + 1;
    const text = atEnd() ? "先頭▲" : "続き▼";
    if (more.textContent !== text) more.textContent = text;
  };
  details.addEventListener("scroll", track, { passive: true });
  const observer = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(track);
  observer?.observe(details);
  observer?.observe(table);
  function display(i) {
    sound("cursor");
    const button = views.children[i];
    if (button.getAttribute("aria-pressed") === "true") {
      if (i !== 0 && !more.hidden) {
        const step = details.clientHeight - table.tBodies[0].offsetHeight;
        // 最後の行が途中で切れても、次のページでその行を読み直せるように。
        const rows = table.tBodies[i].rows;
        const next = [...rows].find(row => row.offsetTop + row.offsetHeight > details.scrollTop + details.clientHeight);
        const top = next ? next.offsetTop - table.tBodies[0].offsetHeight : 0;
        details.scrollTop = atEnd() ? 0 : top > details.scrollTop ? top : details.scrollTop + step;
        track();
      }
      return;
    }
    if (i !== 0) button.append(more);
    else more.remove();
    for (const [j, button] of [...views.children].entries()) button.setAttribute("aria-pressed", String(i === j));
    list.hidden = i !== 0;
    details.hidden = i === 0;
    table.tBodies[1].hidden = i !== 1;
    table.tBodies[2].hidden = i !== 2;
    screen.classList.toggle("is-comparing", i !== 0);
    details.scrollTop = 0;
    track();
  }
  const footer = el("footer", { hidden: true });
  const screen = el("section.sv-duel-result", [
    el("header", [...faces, title]), list, details, skip, views, footer,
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
    views.hidden = footer.hidden = false;
    views.firstElementChild.focus({ preventScroll: true });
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
      observer?.disconnect();
      resolve(action);
    } });
    footer.append(exit(friend ? "退室" : "選び直す", "sv-back", "back"), exit("再戦", "sv-go", "rematch"));
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) finish(true);
    else timer = setTimeout(tick, 400);
  });
}
