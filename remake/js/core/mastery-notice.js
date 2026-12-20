import { DB } from "./data.js";
import { emit } from "./bus.js";
import { flavorFamily, MASTERY_THRESHOLDS } from "./flavor-mastery.js";
import { gainCard } from "./ui.js";
import { flavorPackageArt } from "../daily/shop-product-art.js";

// 配合を確定して私物を消費した直後だけ。まかない分や元から空の缶では知らせない。
export function notifyPracticeLemon(s, own) {
  if (s.chapter !== 1 || s.phase !== "daily" || s.flags._legacy_mint_tournament) return;
  if (own?.lemon > 0 && s.flavorStock.lemon === 0) {
    emit("notice", { text: "練習用のレモンが切れた。大会では支給される。" });
  }
}

// 獲得処理の戻り値だけを通知。描画・LOADから経験値や通知を再生成しない。
export function notifyMastery(gains, mix = {}) {
  for (const gain of gains) {
    if (gain.level <= gain.before) continue;
    // 同系統が入っていたら、今回もっとも多く使った銘柄の箱を見せる。経験値の集計は変えない。
    const used = Object.entries(mix)
      .filter(([id, grams]) => Number.isFinite(grams) && grams > 0 && flavorFamily(id, DB.flavorById) === gain.id)
      .sort((a, b) => b[1] - a[1]);
    const id = used[0]?.[0] || gain.id;
    const main = DB.flavorById[id]?.short_name || gain.id;
    const mastery = { before: gain.before, level: gain.level, total: MASTERY_THRESHOLDS.length,
      delta: gain.delta, packageArt: () => flavorPackageArt(id, 64) };
    if (document.documentElement?.dataset?.vt === "on") {
      emit("vertical-reward", { kind: "mastery", id: gain.id, name: main, ...mastery });
    } else {
      gainCard({ kind: "info", top: "熟練度アップ", main, points: gain.delta, mastery });
    }
  }
}
