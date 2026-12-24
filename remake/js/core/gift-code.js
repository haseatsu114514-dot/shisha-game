// 本編のあいことば。入力は端末内で照合し、今のセーブの所持記録だけを受け取りの印にする。
import { state, autoSaveResult } from "./state.js";
import { VS_PHRASE, VS_RAMUNE, VS_RIG_SKINS } from "./versus-gift.js";
import { claimSkin, ownsSkin } from "./tool-skins.js";
import { giveRamune } from "./ramune.js";

function normalize(value) {
  if (typeof value !== "string") return "";
  return value.normalize("NFKC").replace(/\s/g, "")
    .replace(/[ァ-ヶ]/g, kana => String.fromCharCode(kana.charCodeAt(0) - 0x60));
}

// ラムネを使った後でも再配布しない。旧版でホースだけを受け取った人は残りを受け取れる。
export function hasVersusGift(save) {
  return VS_RIG_SKINS.every(skin => ownsSkin(save, skin.id));
}

// 耳打ちの段階ではセーブも所持品も変えない。包みを受け取る瞬間にもう一度確かめる。
export function checkGiftCode(value) {
  if (normalize(value) !== VS_PHRASE) return { ok: false, reason: "invalid" };
  if (!state?.flags) return { ok: false, reason: "inactive" };
  if (hasVersusGift(state)) return { ok: false, reason: "owned" };
  return { ok: true };
}

export function redeemGiftCode(value) {
  const check = checkGiftCode(value);
  if (!check.ok) return check;

  // 日中でも特典をまとめて保存する。失敗時は着せ替えと持ち物の両方を元に戻す。
  const owner = state;
  const { flags, ramuneStock } = owner;
  const previous = flags._kuji_tool_skins;
  if (previous) flags._kuji_tool_skins = { ...previous, unlocked: { ...previous.unlocked } };
  owner.ramuneStock = { ...ramuneStock };
  // 旧セットのホース・トングの所持や装備は変えない。
  for (const skin of VS_RIG_SKINS) claimSkin(owner, skin.id);
  giveRamune(owner, VS_RAMUNE.id, VS_RAMUNE.count);
  const { saved, raw, conflict } = autoSaveResult({ force: true });
  if (saved && raw) return { ok: true, skins: VS_RIG_SKINS, ramune: VS_RAMUNE };

  owner.ramuneStock = ramuneStock;
  if (previous) flags._kuji_tool_skins = previous;
  else delete flags._kuji_tool_skins;
  return { ok: false, reason: conflict ? "conflict" : "save" };
}
