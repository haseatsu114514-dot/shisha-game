// 侠煙堂の合言葉。言葉は共有でき、見つけた順にかかわらず今のセーブで各一回受け取れる。
// 入力や発見場所は保存しない。配布を追加するときは、過去の受け取りと重ならない id を使う。
import { state, autoSaveResult } from "./state.js";
import { hasVersusClear, VS_RAMUNE, VS_RIG_SKINS } from "./versus-gift.js";
import { hasClearReceipt } from "./versus-receipt.js";
import { claimSkin, ownsSkin } from "./tool-skins.js";
import { giveRamune } from "./ramune.js";
import { KUJI_TICKET_MAX } from "./rules.js";
import { grantKujiTickets, kujiTickets } from "../daily/kuji-tickets.js";

export const ENTRY_GIFT = {
  id: "welcome", phrase: "つき", label: "初回特典",
  reward: { ramune: { id: "sugoi_ramune", count: 1 } },
};
export const BATH_GIFT = {
  id: "bath", phrase: "ゆげ", label: "湯上がりの包み",
  reward: { tickets: 1 },
};
// 水煙VSのセーブと、過去に控えた合言葉は同じ包みの受け取り口。受取履歴も共通。
const VERSUS_GIFT = {
  id: "versus", label: "水煙VS特典", reward: { skins: VS_RIG_SKINS, ramune: VS_RAMUNE },
};
// 告知で配る分は本編の手がかりに出さない。
const GIFTS = [
  ENTRY_GIFT, BATH_GIFT,
  { id: "promo01", phrase: "ひばな", label: "催しの記念品", reward: { ramune: { id: "totemo_sugoi_ramune", count: 1 } } },
  { ...VERSUS_GIFT, phrase: "いっぷく", aliases: ["しょうりのいっぷく"] },
];

function normalize(value) {
  if (typeof value !== "string") return "";
  return value.normalize("NFKC").replace(/\s/g, "")
    .replace(/[ァ-ヶ]/g, kana => String.fromCharCode(kana.charCodeAt(0) - 0x60));
}

// 旧版でホースだけを受け取った人は残りを受け取れる。台を両方持っていれば受け取り済み。
export function hasVersusGift(save) {
  return VS_RIG_SKINS.every(skin => ownsSkin(save, skin.id));
}

export function hasGift(save, gift) {
  return gift.id === "versus" ? hasVersusGift(save) : save?.flags?._gift_claims?.[gift.id] === true;
}

export function receivedGiftCount(save) {
  return GIFTS.filter(gift => hasGift(save, gift)).length;
}

// 耳打ちの段階ではセーブも所持品も変えない。包みを受け取る瞬間にもう一度確かめる。
export function checkGiftCode(value) {
  const phrase = normalize(value);
  const gift = GIFTS.find(item => item.phrase === phrase || item.aliases?.includes(phrase));
  return gift ? checkGift(gift) : { ok: false, reason: "invalid" };
}

export function checkVersusGift() {
  if (!Number.isInteger(state?.chapter) || state.chapter < 2 || !(hasVersusClear() || hasClearReceipt())) {
    return { ok: false, reason: "unavailable" };
  }
  return checkGift(VERSUS_GIFT);
}

function checkGift(gift) {
  if (!state?.flags) return { ok: false, reason: "inactive" };
  if (hasGift(state, gift)) return { ok: false, reason: "owned", gift };
  const { tickets, ramune } = gift.reward;
  if (tickets && kujiTickets(state) + tickets > KUJI_TICKET_MAX) return { ok: false, reason: "full", gift };
  if (ramune && (state.ramuneStock?.[ramune.id] || 0) + ramune.count > Number.MAX_SAFE_INTEGER) {
    return { ok: false, reason: "full", gift };
  }
  return { ok: true, gift };
}

export function redeemGiftCode(value) {
  return redeemGift(checkGiftCode(value));
}

export function redeemVersusGift() {
  return redeemGift(checkVersusGift());
}

function redeemGift(check) {
  if (!check.ok) return check;

  // 消耗しても再配布しない。特典と受け取りの印を同じセーブに書き、保存できなければ両方を戻す。
  const owner = state;
  const { flags, ramuneStock, kujiTickets: previousTickets } = owner;
  const { id, reward } = check.gift;
  const { skins, ramune, tickets } = reward;
  const previous = flags._kuji_tool_skins;
  const claims = flags._gift_claims;
  if (skins) {
    if (previous) flags._kuji_tool_skins = { ...previous, unlocked: { ...previous.unlocked } };
    for (const skin of skins) claimSkin(owner, skin.id);
  }
  if (id !== "versus") flags._gift_claims = { ...claims, [id]: true };
  if (ramune) {
    owner.ramuneStock = { ...ramuneStock };
    giveRamune(owner, ramune.id, ramune.count);
  }
  if (tickets) grantKujiTickets(tickets, "gift_code", owner);
  const { saved, raw, conflict } = autoSaveResult({ force: true });
  if (saved && raw) return { ok: true, ...reward };

  owner.ramuneStock = ramuneStock;
  owner.kujiTickets = previousTickets;
  if (previous) flags._kuji_tool_skins = previous;
  else delete flags._kuji_tool_skins;
  if (claims) flags._gift_claims = claims;
  else delete flags._gift_claims;
  return { ok: false, reason: conflict ? "conflict" : "save" };
}
