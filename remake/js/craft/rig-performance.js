// こぼした水の減点と吸い出しの針の往復時間に効く。装備欄と制作中の案内も同じ値を使う。
import { CUSTOM_STANDS } from "../core/rules.js";
import { SUMI_RIG } from "../core/home-rig-pick.js";

function spec(label, pullPeriodPct, spillCutPct, fallback) {
  const pull = pullPeriodPct ? `吸い出しの針の往復時間＋${pullPeriodPct}%` : "";
  const water = spillCutPct ? `こぼした水の減点−${spillCutPct}%` : "";
  return Object.freeze({ label, pullPeriodPct, spillCutPct, hint: [pull, water].filter(Boolean).join("・") || fallback });
}

const standard = spec("標準", 0, 0, "水入れと吸い出しは標準");
const custom = spec("両立", 10, 40);
const stands = new Map([
  [SUMI_RIG, spec("家専用", 0, 0, "スミさんから借りた家専用の台")],
  ["stand_stainless", spec("吸い出し", 12, 0)],
  ["stand_walnut", spec("水入れ", 0, 50)],
  ...CUSTOM_STANDS.map(id => [id, custom]),
]);

// 借りる大会公式台、台の記録がない旧セーブや指定のない作業台は従来のまま。
export const rigPerformance = id => stands.get(id) || standard;
