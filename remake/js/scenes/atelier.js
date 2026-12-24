// タイトルから開く「街の記憶」。本編の収集率や既読印とは独立した鑑賞用の棚。
import { el } from "../core/util.js";
import { renderObject } from "../core/atelier.js";

const shelves = [
  ["tonari", [
    ["tonari-dusk", "西日の差す席"], ["lights", "開店の灯り"], ["tonari-lamp", "モザイクガラス"],
    ["tonari-counter", "カウンターの内側"], ["tonari-day", "昼下がり"], ["tonari-rain", "雨宿り"],
    ["tonari-night", "いつもの夜"], ["tonari-closed", "最後の一人が帰ったあと"],
  ]],
  ["あの人の持ち物", [
    ["tsumugi", "つむぎのタブレット"], ["sumi", "スミさんの道具箱", 5], ["naru", "なるのレシピノート"],
    ["adam", "アダムの林檎"], ["minto", "みんとのコースター"], ["ageha", "あげはのデコケータイ", 2],
    ["steve", "スティーブのタイマー", 3], ["volk", "ヴォルクの計器", 3], ["robot", "SHISHA-9000 の内部", 5],
  ]],
  ["店先の看板", [
    ["sign-tonari", "tonari"], ["sign-eden", "EDEN"], ["sign-minto", "ぺぱーみんと"],
    ["sign-ageha", "MELTY PUFF", 2], ["sign-kanzaki", "侠煙堂", 2], ["sign-kuraudo", "貴方ノ為ノ此ノ煙。", 2],
  ]],
  ["仕事道具", [
    ["journal", "はじめの手帳"], ["cards", "ショップカード", 2], ["samples", "香りの見本"],
    ["receipt", "一日の売上"], ["pass", "選手パス"], ["trophies", "栄光の記念品"],
    ["mouthpieces", "贈り物のケース"], ["equipment", "旅の機材ケース"],
  ]],
  ["旅の思い出", [
    ["desk-1", "はじめの机　練習の日々"], ["desk-2", "はじめの机　初めての大会のあと", 2], ["desk-3", "はじめの机　旅の記憶", 5],
    ["city-1", "橙須の商店街"], ["city-2", "柚ヶ谷の街並み", 2], ["city-3", "東京の空", 3], ["city-4", "ドバイの砂と海", 4],
    ["figures", "手のひらの仲間たち", 2],
  ]],
  ["ささやかな動き", [
    ["train", "窓の向こうへ"], ["phone", "夜の着信"], ["page", "次のページ"], ["ice", "グラスの氷"],
    ["receipt-roll", "お会計"], ["vote", "一票の重み"], ["sign", "また明日"],
    ["light", "灯りを横切る煙"], ["swirl", "グラスに沿う煙"], ["floor", "足元の煙"],
  ]],
];

export function atelierPanel(chapter, decorate = () => {}) {
  let shelf = 0, index = 0;
  const select = el("select", { "aria-label": "展示の種類", onchange: () => {
    shelf = select.selectedIndex;
    index = 0;
    draw();
  } }, shelves.map(([title]) => el("option", { text: title })));
  const next = step => {
    index = (index + step + works.length) % works.length;
    draw();
  };
  const label = el("strong", { "aria-live": "polite" });
  const number = el("small");
  const plate = el("div.atelier-plate");
  const repeat = el("button", { type: "button", text: "再生", onclick: () => draw(true) });
  const button = (text, step) => el("button", { type: "button", text, onclick: () => next(step) });
  const panel = el("section.atelier", { "aria-label": "街の記憶", dataset: { test: "atelier" } }, [
    el("div.atelier-index", [select, number]), plate,
    label, el("div.atelier-nav", [button("‹　前へ", -1), repeat, button("次へ　›", 1)]),
  ]);
  let down = null, works;
  plate.onpointerdown = e => { down = e.clientX; };
  plate.onpointercancel = () => { down = null; };
  plate.onpointerup = e => {
    if (down != null && Math.abs(e.clientX - down) > 45) next(e.clientX < down ? 1 : -1);
    down = null;
  };
  panel.addEventListener("keydown", e => {
    if (e.target !== select && (e.key === "ArrowLeft" || e.key === "ArrowRight")) {
      e.preventDefault();
      next(e.key === "ArrowRight" ? 1 : -1);
    }
  });
  function draw(replay = false) {
    works = shelves[shelf][1].filter(([, , min = 1]) => min <= chapter);
    const [id, title] = works[index];
    const art = renderObject(id, title, { replay });
    decorate(id, art);
    plate.replaceChildren(art);
    number.textContent = String(index + 1).padStart(2, "0") + " / " + String(works.length).padStart(2, "0");
    label.textContent = title;
    repeat.hidden = shelf !== shelves.length - 1 && id !== "lights";
  }
  draw();
  return panel;
}
