// 周回開始（Issue #1228、NGPLUS-DESIGN.md §2・§3.3〜§3.5・§8）。
import { state, newState, newCycleId, setState, save, STAT_KEYS, legacyFreeTickets, migrateFlavorIds } from "./state.js";
import { migratePersonLessons } from "./growth-lessons.js";
import { readCycleMeta } from "./cycle-meta.js";
import { MAX_MONEY, KUJI_LIMITED_GRADES, KUJI_ONLY_EQUIPMENT, KUJI_TICKET_HARD_MAX } from "./rules.js";
import { SUMI_RIG, closeSumiRigLoan } from "./home-rig-pick.js";
import { rememberRigFinish } from "./tool-skins.js";
import { maxStamina } from "./stats.js";
import { syncRespecOpportunity } from "./growth-respec.js";
import { growthEnabled, levelGrowth } from "./growth-mode.js";
import { NODES, BOARD_TOTAL_COST } from "./growth-board-layout.js";

// §3.5: 自己ベスト best は知識・記録系として knowledge に含める。
const GROUP_KEYS = {
  stats: ["stats", "statXp", "growth"],
  money: ["money"],
  items: ["owned", "equip", "goods", "kuji", "kujiTickets", "reel", "trpg", "flavorStock", "coalStock", "keepsakes", "ramuneStock", "consumableEffects"],
  knowledge: ["flavors", "flavorMastery", "flavorLessons", "ownRecipes", "best"],
};

/** §4: 難易度へ渡す周回開始の根拠。1周目は能力の持ち込みなし。 */
export function difficultyEvidence(state) {
  return { cycle: state.cycle, carryStats: state.cycle > 1 && state.carryOptions?.groups?.stats !== false };
}

/**
 * difficultyForRun(value, { cycle, carryStats }) へ渡す周回の根拠。
 * 結果は state に保存しない。
 */
export function confirmRunDifficulty(state, difficultyForRunFn) {
  return typeof difficultyForRunFn === "function" ? difficultyForRunFn(state, difficultyEvidence(state)) : 0;
}

/**
 * §3.2・§7: 解放判定は U2 の周回メタ層（suien_remake_cycle）を正本とする。
 * 解放の書き込みは recordTrueEnd の明示通知だけが行い、章クリアだけでは解放しない。
 * 真エンド到達の判定自体は #517 / D7 の領域であり、ここでは決めない。
 */
export function isNextCycleUnlocked() {
  return readCycleMeta().unlocked === true;
}

/** 抽出済みパッケージを適用して次の周回を開始する（§3.4）。 */
export function startNextCycle(pkg, options = {}) {
  // buildCarryPackage の出力に fromCycle はない。U2 recordTrueEnd のメタ層パッケージが
  // fromCycle を持つ場合はそちらを優先し、なければ呼び出し側・現在の周回の順で補う。
  const fromCycle = pkg.fromCycle ?? options.fromCycle ?? state?.cycle ?? 1;
  const next = newState();
  const defaultEquip = structuredClone(next.equip);
  const groups = Object.fromEntries(Object.keys(GROUP_KEYS).map(key => [key, options.groups?.[key] !== false]));
  next.carryOptions = { groups };

  // §2・§3.4-2: 許可されたグループだけを複製。関係・進行は newState の初期値に保つ。
  for (const [group, keys] of Object.entries(GROUP_KEYS)) {
    if (!groups[group]) continue;
    for (const key of keys) {
      if (Object.hasOwn(pkg, key)) next[key] = structuredClone(pkg[key]);
    }
  }
  if (groups.money) next.money = Math.min(MAX_MONEY, next.money);
  if (Number.isSafeInteger(pkg.shishaShopSpend)) next.shishaShopSpend = Math.max(0, pkg.shishaShopSpend);
  // くじ券は0〜上限の枚数（GCH25）。昔のパッケージはくじ券を持たず、無料券をくじごとの枚数（kujiFree）で持つので、
  // 持ち物を持ち越す時だけ1枚500円分のくじ券に直して足す
  const tickets = Number.isInteger(next.kujiTickets) && next.kujiTickets > 0 ? next.kujiTickets : 0;
  const legacy = groups.items && Object.hasOwn(pkg, "kujiFree") ? legacyFreeTickets(pkg.kujiFree) : 0;
  next.kujiTickets = Math.min(KUJI_TICKET_HARD_MAX, tickets + legacy); // 換算分（#4775）は新規獲得の上限で切り捨てない
  // flags はパッケージ側で carry 判定済みなので、グループ選択によらず適用する。
  if (Object.hasOwn(pkg, "flags")) next.flags = structuredClone(pkg.flags);
  // 旧パッケージは外観を別に記録していない。持ち物の引き継ぎを外しても、元の所持品から外観だけを補う。
  for (const id of Array.isArray(pkg.owned) ? pkg.owned : []) {
    if (typeof id === "string") rememberRigFinish(next.flags, id);
  }
  // KJ05: くじ限定の台と第5章の限定台くじの箱は、どう作ったパッケージから始めても持ち越さない。
  if (Array.isArray(next.owned)) {
    // 旧版の引き継ぎに借りた卓上台があっても持ち越さない。自分の台を持ち越した場合は貸出不要。
    next.owned = next.owned.filter((id) => id !== SUMI_RIG && !KUJI_ONLY_EQUIPMENT.includes(id));
    closeSumiRigLoan(next);
  }
  if (next.kuji && typeof next.kuji === "object") for (const grade of KUJI_LIMITED_GRADES) delete next.kuji[grade];

  migratePersonLessons(next);
  migrateFlavorIds(next);

  // §3.4-3: 抽出時に落ちた枠も復旧する。既定装備も所持していなければ枠を落とす。
  for (const slot of new Set([...Object.keys(defaultEquip), ...Object.keys(next.equip)])) {
    if (next.owned.includes(next.equip[slot])) continue;
    if (next.owned.includes(defaultEquip[slot])) next.equip[slot] = defaultEquip[slot];
    else delete next.equip[slot];
  }

  // §3.4-5〜7: 確定した5能力を独立した開始時スナップショットにする。
  next.cycle = fromCycle + 1;
  next.cycleId = newCycleId();
  next.cycleStartStats = structuredClone(Object.fromEntries(STAT_KEYS.map(key => [key, next.stats[key]])));
  next.statsAtChapterStart = structuredClone(next.cycleStartStats);
  // 盤の成長は旧5能力に表れない。持ち込んだマスの火種の割合をここで固定し、
  // 周回中にマスを灯したり、組み直したりしても相手の強さは変えない。
  if (!levelGrowth() && growthEnabled() && Array.isArray(next.growth?.nodes)) {
    const lit = new Set(next.growth.nodes);
    const cost = NODES.reduce((sum, node) => sum + (lit.has(node.id) ? node.cost : 0), 0);
    next.carryOptions.startBoardRatio = cost / BOARD_TOTAL_COST;
  }
  setState(next);
  // 前の周から持ち込んだレベルで固定。今回の周で上げた分で対戦相手が強くなることはない。
  if (levelGrowth() && groups.stats && next.growth) next.carryOptions.startLevel = next.growth?.level || 1;
  if (!levelGrowth() && next.growth?.respec) syncRespecOpportunity(next.growth, next);
  // §3.4-4: maxStamina はグローバル state の根性を読むため、差し替えの後で計算する。
  next.stamina = maxStamina();

  // §3.4-8: highestCycleStarted の永続化は U2（cycle-meta）への申し送り。
  options.onCycleStarted?.({ cycle: next.cycle, cycleId: next.cycleId, cycleStartStats: next.cycleStartStats });
  confirmRunDifficulty(next, options.difficultyForRun);
  // §3.4-9・§8: オートセーブ上書き確認の UI は U10 が呼び出し前に行う（本単元の範囲外）。
  save();
  return next;
}
