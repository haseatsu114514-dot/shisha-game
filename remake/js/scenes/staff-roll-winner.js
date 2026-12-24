import { DB } from "../core/data.js";
import { buildFlavorCardData } from "../craft/flavor-card.js";
import { ownedRigIds } from "../core/home-rig-pick.js";

// 大会後の買い替えや着せ替えは反映しない。古い保存にない機材も現在の装備では補わない。
function winningCup(chapter, title, event, craft) {
  if (!craft?.mix || craft.failed || (craft.chapter != null && craft.chapter !== chapter)) return null;
  const leaves = Object.entries(craft.mix).filter(([, grams]) => grams !== 0);
  // 一部の葉だけを抜き出すと別の配合になる。確認できない一台は丸ごと見送る。
  if (!leaves.length || leaves.some(([id, grams]) =>
    !Object.hasOwn(DB.flavorById, id) || !Number.isFinite(grams) || grams <= 0)) return null;
  const grams = craft.tournamentFormat?.grams;
  if (grams != null && leaves.reduce((sum, [, g]) => sum + g, 0) !== grams) return null;

  const equip = {};
  for (const key of ["rig", "bowl", "hms", "charcoal"]) {
    const id = craft.equip?.[key];
    if (typeof id === "string" && DB.equipById[id]?.type === (key === "rig" ? "homeware" : key)) equip[key] = id;
  }
  if (!ownedRigIds([equip.rig]).length) delete equip.rig;
  const mix = Object.fromEntries(leaves);
  const { rows } = buildFlavorCardData({ mix, flavors: DB.flavorById });
  // リッドから見える炭は、制作時の個数と種類をそのまま servedLayout に渡す。
  const place = craft.place === "triangle" || craft.place === "four" ? craft.place : null;
  const coals = craft.coalTypes;
  const coalTypes = Array.isArray(coals) && coals.length === (place === "four" ? 4 : 3)
    && coals.every(id => typeof id === "string" && DB.equipById[id]?.type === "charcoal") ? [...coals] : [];
  return { chapter, title, event, equip, place, coalTypes, rows };
}

/** 今周回で優勝した最上位の一台。順位の履歴だけではその時の装備・配合は分からない。 */
export function staffRollWinner(value) {
  const flags = value?.flags;
  const events = [
    [4, "世界大会", "HAZE: GRAND SMOKE", flags?._ch4?.match],
    [3, "全国大会", "HAZE: NATIONAL TOKYO", flags?._ch3_tournament],
    [2, "県大会", "HAZE: OPEN CLOUD", flags?._ch2_tournament],
  ];
  for (const [chapter, title, event, match] of events) {
    const result = match?.result;
    // 世界大会の勝敗は win、全国・県大会は rank で確定する。矛盾のある記録は使わない。
    const won = chapter === 4 ? result?.win === true : result?.rank === 1;
    if (!won || result.failure || result.win === false || (result.rank != null && result.rank !== 1)) continue;
    if (result.attempt != null && match.attempts != null && result.attempt !== match.attempts) continue;
    const cup = winningCup(chapter, title, event, match.craft);
    if (cup) return cup;
  }
  // 第1章は優勝後のフレーバーカード用の配合だけが残る。
  const local = value?.tournament;
  return local?.lastRank === 1
    ? winningCup(1, "地元大会", "SMOKE CROWN CUP", { mix: local.winningMix }) : null;
}
