import { DB } from "./data.js";
import { emit } from "./bus.js";
import { flavorFamily, masteryDelta, MASTERY_THRESHOLDS } from "./flavor-mastery.js";
import { gainCard } from "./ui.js";
import { flavorPackageArt } from "../daily/shop-product-art.js";

// ★1 は最初から点灯。次の★は、その段の必要量のうち進んだ分だけ塗る。
function stars(xp) {
  return MASTERY_THRESHOLDS.map((end, i) => {
    if (!i || xp >= end) return 100;
    const start = MASTERY_THRESHOLDS[i - 1];
    return xp <= start ? 0 : 100 * (xp - start) / (end - start);
  });
}

// 同じ味を混ぜたら予告も獲得時も最も多く使った銘柄で表示する。
export function masteryLeaf(mix, family) {
  return Object.entries(mix)
    .filter(([id, g]) => Number.isFinite(g) && g > 0 && flavorFamily(id, DB.flavorById) === family)
    .sort((a, b) => b[1] - a[1])[0]?.[0] || family;
}

// 獲得処理の戻り値だけを通知。描画・LOADから経験値や通知を再生成しない。
export function notifyMastery(gains, mix = {}) {
  const vertical = globalThis.document?.documentElement?.dataset?.vt === "on";
  for (const gain of gains) {
    const levelUp = gain.level > gain.before;
    const delta = masteryDelta(gain) || 0;
    const progressed = delta > 0 || gain.xp > gain.beforeXp;
    if (!levelUp && !(vertical && progressed)) continue;
    // 同系統が入っていたら、今回もっとも多く使った銘柄の箱を見せる。経験値の集計は変えない。
    const id = masteryLeaf(mix, gain.id);
    const main = DB.flavorById[id]?.short_name || gain.id;
    if (levelUp) {
      // 段上がりは箱・星・実際の加点のみ（解禁文は出さない・INK03）。
      const mastery = { before: gain.before, level: gain.level, total: MASTERY_THRESHOLDS.length,
        delta, packageArt: () => flavorPackageArt(id, 64) };
      if (vertical) {
        emit("vertical-reward", { kind: "mastery", id: gain.id, name: main, ...mastery });
      } else {
        gainCard({ kind: "info", top: "熟練度アップ", main, points: delta, mastery });
      }
      continue;
    }
    emit("vertical-mastery", {
      kind: "mastery", id: gain.id, leaf: id, name: main, levelUp: false, level: gain.level, delta,
      stars: {
        from: stars(gain.beforeXp ?? MASTERY_THRESHOLDS[gain.before - 1]),
        to: stars(gain.xp ?? MASTERY_THRESHOLDS[gain.level - 1]),
      },
    });
  }
}
