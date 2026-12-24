// 本編のあいことば。入力は端末内で照合し、今のセーブの所持記録だけを受け取りの印にする。
import { state, autoSaveResult } from "./state.js";
import { VS_HOSE, VS_PHRASE } from "./versus-gift.js";
import { claimSkin, ownsSkin } from "./tool-skins.js";

function normalize(value) {
  if (typeof value !== "string") return "";
  return value.normalize("NFKC").replace(/\s/g, "")
    .replace(/[ァ-ヶ]/g, kana => String.fromCharCode(kana.charCodeAt(0) - 0x60));
}

export function redeemGiftCode(value) {
  if (normalize(value) !== VS_PHRASE) return { ok: false, reason: "invalid" };
  if (!state?.flags) return { ok: false, reason: "inactive" };
  if (ownsSkin(state, VS_HOSE.id)) return { ok: false, reason: "owned", skin: VS_HOSE };

  // 同じ日の途中でもその場で保存する。失敗時は着せ替えの記録を戻し、再入力できるようにする。
  const flags = state.flags;
  const previous = flags._kuji_tool_skins;
  if (previous) flags._kuji_tool_skins = { ...previous, unlocked: { ...previous.unlocked } };
  const skin = claimSkin(state, VS_HOSE.id);
  const { saved, raw, conflict } = autoSaveResult({ force: true });
  if (saved && raw) return { ok: true, skin };

  if (previous) flags._kuji_tool_skins = previous;
  else delete flags._kuji_tool_skins;
  return { ok: false, reason: conflict ? "conflict" : "save" };
}
