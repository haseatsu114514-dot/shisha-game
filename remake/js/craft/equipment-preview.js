// 選ぶ前に、一式の特徴を読む。採点や温度の計算は既存モデルに任せる。
import { el } from "../core/util.js";
import { DB } from "../core/data.js";
import { equipSpecOf, temperatureBands, handlingFactor, usesCraftEquipment } from "./temperature-model.js";
import { coalWarmth } from "./coals.js";
import { usesFoil } from "./holes_logic.js";
import { mountedBowlArt } from "./art.js";
import { matchingEquipmentStyle } from "./equipment-style.js";

export function equipmentStats(cs) {
  const bowl = equipSpecOf(cs.equip.bowl, cs.rokuroPieces), hms = equipSpecOf(cs.equip.hms);
  // 個数は後の工程で選ぶ。個別比較と同じく、選んだ炭3個で読む。
  const heat = coalWarmth({ equip: cs.equip, place: "triangle" });
  const width = temperatureBands({ mode: cs.mode, equip: cs.equip, rokuroPieces: cs.rokuroPieces }).equipWidth;
  const bowlItem = DB.equipById[cs.equip.bowl];
  const style = usesCraftEquipment(cs) && matchingEquipmentStyle(bowlItem, DB.equipById[cs.equip.hms]);
  const warmup = heat.power * heat.steamFactor * handlingFactor(cs, "steamRate");
  const response = heat.pullResponse * handlingFactor(cs, "pullRate");
  return {
    capacity: bowl?.capacity || bowlItem?.capacity || 12, stability: hms?.stabilityBonus || 0,
    heat, width, warmup, response, style,
  };
}

export function equipmentPreview(cs, { candidate = false } = {}) {
  const { capacity, stability, heat, width, warmup, response, style } = equipmentStats(cs);
  const bowlItem = DB.equipById[cs.equip.bowl];
  const foil = usesFoil(cs);
  const rows = [
    ["葉を詰める量", `最大${capacity}g`],
    ["適温の合わせやすさ", `適温幅 ×${width.toFixed(2)}（道具一式の補正）`],
    ["熱の安定", `仕上がり補正 +${stability}`],
    ["炭3個の加熱", `×${heat.power.toFixed(2)}。大きいほど熱が強く入る`],
    ["上げ吸い", `炭の反応 ×${heat.pullResponse.toFixed(2)}`],
    ["一式の熱の入り方", `蒸らし ×${warmup.toFixed(2)} ／ 一口 ×${response.toFixed(2)}`],
    ["アルミの工程", foil ? "あり：アルミを張って、穴を開ける" : "なし：穴あけを飛ばして、通気を選ぶ"],
  ];
  return el("section.equipment-guide.equipment-set-preview", { dataset: { test: "setup-preview" }, "aria-label": "一式の性能プレビュー" }, [
    el("b", { text: candidate ? "この候補で組む一式" : "いま選んでいる一式" }),
    // 文は「器 ／ HMD ／ 炭」のまま。名前ごとに分けておき、折れる時は「／」の後ろで折る（行の頭に「／」を残さない）
    el("small.flavor-guide-caption", ["bowl", "hms", "charcoal"].map(type => DB.equipById[cs.equip[type]]?.name || cs.equip[type])
      .flatMap((name, i, all) => i < all.length - 1 ? [el("span.equipment-set-name", { text: `${name} ／` }), " "] : [el("span.equipment-set-name", { text: name })])),
    style ? el("span.equipment-family.equipment-pair", { text: `${style.name} · ${style.hint}`, dataset: { family: bowlItem.family } }) : null,
    mountedBowlArt(cs, 38, "equipment-mounted-preview"),
    el("dl.equipment-guide-rows", rows.flatMap(([label, value]) => [el("dt", { text: label }), el("dd", { text: value })])),
    el("small.flavor-guide-caption", { text: "炭は3個での目安。葉の配合や、この後の配置・吸い方でも仕上がりは変わるよ" }),
  ]);
}
