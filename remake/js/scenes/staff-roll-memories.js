// 終幕に挟むのは今のセーブの二点まで。ギャラリーへの追記や現在の装備の変更はしない。
import { el } from "../core/util.js";
import { DB } from "../core/data.js";
import { PRO_RIG } from "../core/home-rig-pick.js";
import { chapterTitleEntry } from "../core/chapter-title-art.js";
import { formatFlavorCardGrams, formatFlavorRowLabel } from "../craft/flavor-card.js";
import { servingGear, servingModel } from "../looks/vertical/craft/serve-gear.js";
import { staffRollPhoto } from "./staff-roll-photo.js";
import { staffRollWinner } from "./staff-roll-winner.js";

function printMemory(photo) {
  const stamp = [chapterTitleEntry(photo.chapter)?.no, photo.chapterDay && `DAY ${photo.chapterDay}`];
  return el("div.staff-roll-memory.staff-roll-snapshot", [
    photo.element,
    el("div.staff-roll-inscription", [
      el("span", stamp.filter(Boolean).join("  /  ") || "MELTY PUFF"),
      el("strong", photo.label),
    ]),
  ]);
}

function coals({ equip, coalTypes }) {
  if (!coalTypes.length) return DB.equipById[equip.charcoal]?.name;
  const counts = new Map();
  for (const id of coalTypes) counts.set(id, (counts.get(id) ?? 0) + 1);
  return Array.from(counts, ([id, count]) => `${DB.equipById[id].name} ×${count}`).join(" ＋ ");
}

function winningMemory(cup) {
  const { rig, bowl, hms } = cup.equip;
  let stand;
  if (rig && bowl && hms) {
    const id = rig === PRO_RIG ? "pro" : rig;
    const gear = servingGear(id, cup);
    // リッドは中の炭まで見えるため、数と形が不明な旧データならカードだけを出す。
    if (gear.hms.shape !== "tanukish_lid" || (cup.place && (cup.coalTypes.length || cup.equip.charcoal))) {
      const { model } = servingModel(id, gear);
      stand = el("div.staff-roll-rig", [model]);
      stand.addEventListener("error", () => stand.remove(), true);
    }
  }
  const gear = [rig, bowl, hms].map(id => DB.equipById[id]?.name);
  const items = [...gear, coals(cup)].filter(Boolean);
  // 自由課題の多品種ミックスでも、紙からはみ出さないよう残りの種類数と重さをまとめる。
  const rows = cup.rows.length > 5 ? cup.rows.slice(0, 4) : cup.rows;
  const rest = cup.rows.slice(rows.length);
  const line = (label, grams) => el("div.staff-roll-leaf", [
    el("span", label), el("b", formatFlavorCardGrams(grams)),
  ]);
  return el("div.staff-roll-memory.staff-roll-cup", [
    stand,
    el("div.staff-roll-slip", [
      el("span.staff-roll-contest", cup.event),
      el("strong", cup.title + " 優勝"),
      ...rows.map(row => line(formatFlavorRowLabel(row), row.grams)),
      rest.length ? line(`ほか${rest.length}種`, rest.reduce((sum, row) => sum + row.grams, 0)) : null,
      items.length ? el("div.staff-roll-kit", items.map(item => el("div", item))) : null,
    ]),
  ]);
}

export function staffRollMemories(value, shots) {
  const memories = [];
  // 各章の後半。撮影と優勝が同じ章なら写真を前半に置く。初回サービスの撮影日は不明。
  const cup = staffRollWinner(value);
  const photo = staffRollPhoto(value);
  function insert(element, chapter, first = false) {
    const match = shot => shot[1] === chapter;
    const index = first ? shots.findIndex(match) : shots.findLastIndex(match);
    if (index < 0) return;
    memories.push({ element, from: shots[index][0] + 2, to: shots[index + 1][0] });
  }
  if (photo) {
    const chapter = photo.chapter ?? 2;
    const print = printMemory(photo);
    print.addEventListener("error", () => print.remove(), true);
    insert(print, chapter, chapter === cup?.chapter);
  }
  if (cup) insert(winningMemory(cup), cup.chapter);
  return memories.sort((a, b) => a.from - b.from);
}
