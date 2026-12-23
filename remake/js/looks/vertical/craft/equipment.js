import { bowlCapacity } from "../../../craft/tournament-format.js";
import { equipmentUse } from "../../../craft/flavor-guide.js";
import { el } from "../../../core/util.js";
import { DB } from "../../../core/data.js";
import { rokuroShape } from "../../../core/rokuro.js";
import { sessionAtBench } from "../../../craft/session.js";
import { heatDelta, temperatureAfterSteam, careCoolingRate } from "../../../craft/conditions.js";
import { temperatureBands, usesCraftEquipment, heatPreference } from "../../../craft/temperature-model.js";

const tips = {
  silicone_bowl: "一口が穏やか。低温の香りを狙うときに。高めの葉は長めに蒸らそう。",
  hagal_80beat: "上げ下げが素直な普段使いの器。強く吸うと一口で大きく動く。",
  nightside_premier_hagal: "合わせた温度がぶれにくい。大きく戻すときは早めに。",
  suyaki_hagal: "長めに蒸らすと芯まで温まり、調整まで熱が残る。過熱も戻しにくい。",
  kumogama_phunnel: "提供と最初の調整を近い適温で終えると香りが残る。",
  rokuro_tsutsu: "熱がこもって早く温まる。上がりすぎたら早めに戻そう。",
  rokuro_wan: "示温釉の色で、蒸らし温度がいちばん読みやすい。",
  rokuro_hira: "ひと口で熱が大きく動き、すぐ冷める。小さく吸って合わせよう。",
  lotos_hagal: "中に炭を入れ、蓋で熱を加減する。アルミを張ると穴あけが加わる。",
  tanukish_lid: "適温の幅が広く、熱が安定しやすい。通常容量20gのストレートハガルには使えない。",
  winkwink_hagal: "交換した炭が遅れて効き、温かさが続く。少し早めに交換しよう。",
  amaburst_hms: "一口で熱が動く。高温へ早く届くので、狙いに届いたらキープしよう。",
  lotos_plus: "一口が穏やかで、調整中もぶれにくい。熱を一気に戻すのは苦手。",
  dr_kemuri_proto_hmd: "葉が傷んだとき、緑の帯が縮む量を半分に抑える。",
  flat_charcoal: "熱をゆっくり入れる炭。低めで止めやすく、大きい器は蒸らしを長めに。",
  dense_flat_charcoal: "フラットと同じ火力で、調整まで熱が残る。短い蒸らしでも温まる。",
  dense_cube_charcoal: "キューブと同じ火力で、調整まで熱が残る。短い蒸らしでも温まる。",
  cube_charcoal: "早く温まり煙が太くなる。もう一口で熱が上がりすぎないか見よう。",
};

function tip(item, cs) {
  const shape = rokuroShape(item.id);
  if (shape && item.family === "phunnel") return tips[`rokuro_${shape}`] + " 葉は中央の穴の周りに詰める。";
  if (tips[item.id]) return tips[item.id];
  const gift = item.gift;
  if (gift?.flavor) {
    const leaf = DB.flavorById[gift.flavor];
    return `素焼きはゆっくり温めよう。${leaf?.short_name || leaf?.name || "対応する葉"}を${gift.min_grams}g以上で香りが立つ。`;
  }
  if (item.id.startsWith("suyaki_")) return tips.suyaki_hagal;
  return item.type === "bowl" ? equipmentUse(item, cs).use : item.description;
}

function sample(equip, session) {
  const cs = { equip, mode: session.mode, rokuroPieces: session.rokuroPieces, mixInfo: { total: bowlCapacity(session, 12) }, steamSeconds: 480, place: "triangle" };
  return [
    Math.round(temperatureAfterSteam(cs, 480) * 100),
    Math.round(heatDelta(cs, .15) * 100),
    Number(temperatureBands(cs).equipWidth.toFixed(2)),
    Math.round(careCoolingRate(cs) * 100),
  ];
}

// 制作と持ち物で同じ条件の試算を使う。表示する項目・順はどちらも同じ。
export function equipmentComparisons(cs, items) {
  const before = sample(cs.equip, cs);
  return items.map(item => ({
    item, before, values: sample({ ...cs.equip, [item.type]: item.id }, cs), note: tip(item, cs),
  }));
}

export function equipmentComparisonRows(cs, items) {
  return equipmentComparisons(cs, items).map(({ item, before, values, note }) => {
    const stat = (label, i, unit) => {
      const changed = before[i] !== values[i];
      const value = changed ? `${before[i]} → ${values[i]}` : values[i];
      return el("span", { class: changed ? "changed" : "", text: `${label}${value}${unit}` });
    };
    return el("li", [el("b", { text: item.name }), el("div.vt-gear-stats", [
      stat("蒸らし後 ", 0, "%"), stat("一口で ＋", 1, "%"),
      stat("適温の幅 ", 2, "倍"), stat("冷める速さ ", 3, "%"),
    ]), item.family ? el("p", { text: note }) : null]);
  });
}

// 縦の機材画面にだけ札を添える。決定・購入済み判定・装着可否は本編のボタンで行う。
export function mountPortraitEquipment(stage) {
  const screen = stage.querySelector("#screen");
  let currentGrid;
  function update() {
    const panel = screen.querySelector('.bench:not(.done) .bench-panel[data-step="setup"]');
    const grid = panel?.querySelector(".opt-grid");
    if (!grid || currentGrid === grid) return;
    currentGrid = grid;
    const cs = sessionAtBench(panel.closest(".bench"));
    if (!usesCraftEquipment(cs)) return;
    const choices = Array.from(grid.querySelectorAll("button.opt"), button =>
      ({ button, item: DB.equipById[button.dataset.test?.slice(4)] })).filter(choice => choice.item);
    if (!choices.length) return;
    const rows = equipmentComparisonRows(cs, choices.map(choice => choice.item));
    for (const { button, item } of choices) if (!item.family) button.append(el("small.vt-gear-tip", { text: tip(item, cs) }));
    const original = panel.querySelector('[data-test="setup-compare"]');
    const compare = el("details.vt-gear-compare", { dataset: { test: "vt-gear-compare" } }, [
      el("summary", { text: "同じ一口で見比べる" }),
      el("p", { text: `晴れ・葉${bowlCapacity(cs, 12)}g・炭3個で8分。矢印は今の装備 → 候補。蒸らし後と一口の変化は焦げる温度を100%とした目安。冷める速さは標準が100%。` }),
      el("ul", rows),
      original ? el("button.btn.small", { type: "button", text: "容量・熱安定・アルミの詳細", onclick: () => original.click() }) : null,
    ]);
    grid.before(compare);
  }
  update();
  const observer = new MutationObserver(update);
  observer.observe(screen, { childList: true, subtree: true });
  return () => {
    observer.disconnect();
    screen.querySelectorAll(".vt-gear-tip, .vt-gear-compare").forEach(node => node.remove());
  };
}

export function mixHeatPlan(cs) {
  if (!usesCraftEquipment(cs) || (cs.mode === "tournament" && cs.chapter === 2)) return "";
  const bands = temperatureBands(cs);
  if (!bands.selected) return "";
  if (bands.delicateShare > 0) return "低温向きの葉で緑の帯が広がった。中央より低めで提供すると香りが伸びる。";
  const pref = heatPreference(bands.t);
  if (pref === "高温") return "緑の帯は高め。先に熱を入れて、緑に届いたらキープしよう。";
  if (pref === "低温") return "緑の帯は低め。上げ吸いを重ねる前に温度を見よう。";
  return "緑の帯は中ほど。温度計を見て一口ずつ合わせよう。";
}
