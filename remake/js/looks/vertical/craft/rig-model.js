// 水入れと提供では、制作開始時に確定した台を同じモデルで描く。
import { state } from "../../../core/state.js";
import { equippedRigId, isOwnedRig, pickHomeRigId, PRO_RIG, SUMI_RIG } from "../../../core/home-rig-pick.js";

const isMatch = cs => cs.mode === "tournament" || cs.previewCup || cs.previewDuel || cs.practiceKind === "rival_battle" || cs.practiceOrder === "naru_match";

export function rigModelName(cs) {
  if (!cs || cs.mode === "tutorial") return null;
  const home = cs.mode === "home";
  // 台を記録する前のセッションでは所持品から補う。未所持時は大会と一台勝負だけ公式台が支給される。
  const id = cs.equip?.rig ?? (home ? pickHomeRigId(state?.owned, state?.equip?.rig) : equippedRigId(state));
  if (home && id === SUMI_RIG) return "tabletop";
  if (isOwnedRig(state, id)) return id === PRO_RIG ? "pro" : id;
  return isMatch(cs) ? "pro" : null;
}
