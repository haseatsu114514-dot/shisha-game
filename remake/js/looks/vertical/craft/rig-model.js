// 水入れと提供では、制作開始時に確定した台を同じモデルで描く。
import { state } from "../../../core/state.js";
import { equippedSkin, rigAppearance } from "../../../core/tool-skins.js";
import { equippedRigId, isOwnedRig, pickHomeRigId, PRO_RIG, SUMI_RIG } from "../../../core/home-rig-pick.js";

const isMatch = cs => cs.mode === "tournament" || cs.previewCup || cs.previewDuel || cs.practiceOrder === "naru_match";

export function rigFinishSkin(cs) {
  if (cs?.practiceKind === "versus" || cs?.duelTools) return cs.duelTools?.rig ?? equippedSkin(state, "rig");
  return rigAppearance(state);
}

export function rigModelName(cs) {
  if (!cs || cs.mode === "tutorial") return null;
  const home = cs.mode === "home";
  // 台を記録する前のセッションでは所持品から補う。未所持時は大会と対戦だけ公式台が支給される。
  const id = cs.equip?.rig ?? (home ? pickHomeRigId(state?.owned, state?.equip?.rig) : equippedRigId(state));
  if (home && id === SUMI_RIG) return "tabletop";
  const rig = isOwnedRig(state, id) ? id : isMatch(cs) ? PRO_RIG : null;
  // 店の台と借りた卓上台は対象外。自前・支給の台は性能を決める装備IDを残し、絵だけ替える。
  if (!rig) return null;
  return rigFinishSkin(cs)?.model ?? (rig === PRO_RIG ? "pro" : rig);
}
