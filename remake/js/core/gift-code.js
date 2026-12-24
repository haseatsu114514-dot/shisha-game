// 本編のあいことば。入力は端末内で照合し、今のセーブの所持記録だけを受け取りの印にする。
import { state, autoSaveResult } from "./state.js";
import { VS_PHRASE, VS_RAMUNE_IDS, VS_SKINS, VS_ALL_SKINS } from "./versus-gift.js";
import { claimSkin, ownsSkin } from "./tool-skins.js";
import { giveRamune } from "./ramune.js";

function normalize(value) {
  if (typeof value !== "string") return "";
  return value.normalize("NFKC").replace(/\s/g, "")
    .replace(/[ァ-ヶ]/g, kana => String.fromCharCode(kana.charCodeAt(0) - 0x60));
}

// ラムネを使った後でも再配布しない。旧版でホースだけを受け取った人は残りを受け取れる。
export function hasVersusGift(save) {
  return VS_SKINS.every(skin => ownsSkin(save, skin.id));
}

export function redeemGiftCode(value) {
  if (normalize(value) !== VS_PHRASE) return { ok: false, reason: "invalid" };
  if (!state?.flags) return { ok: false, reason: "inactive" };
  if (hasVersusGift(state)) return { ok: false, reason: "owned" };

  // 日中でも特典をまとめて保存する。失敗時は着せ替えと持ち物の両方を元に戻す。
  const owner = state;
  const { flags, ramuneStock } = owner;
  const previous = flags._kuji_tool_skins;
  if (previous) flags._kuji_tool_skins = { ...previous, unlocked: { ...previous.unlocked } };
  owner.ramuneStock = { ...ramuneStock };
  // 受け取りの印は従来の3点だけ。黒も同時に ownsSkin で使えるようになる。
  for (const skin of VS_SKINS) claimSkin(owner, skin.id);
  for (const id of VS_RAMUNE_IDS) giveRamune(owner, id);
  const { saved, raw, conflict } = autoSaveResult({ force: true });
  if (saved && raw) return { ok: true, skins: VS_ALL_SKINS, ramuneIds: VS_RAMUNE_IDS };

  owner.ramuneStock = ramuneStock;
  if (previous) flags._kuji_tool_skins = previous;
  else delete flags._kuji_tool_skins;
  return { ok: false, reason: conflict ? "conflict" : "save" };
}
