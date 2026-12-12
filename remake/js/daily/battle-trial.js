// ライバルとの1対1のシーシャバトル（Issue #5161）の、地図の入口だけの試作。
// 2026-12-12 オーナー「マップでバトルみたいなボタンを作って、UIの中で解禁されるようにするのがいい」
// 「ある程度話が進んだら、（行くの）下にバトルが解禁されるようなイメージ」「まだ確定ではないけど…作ってみて」。
// 勝負の本体はまだ無い。縦画面の地図（looks/vertical/map.js）が、店の札の下の段にボタンを出す。
// 試作の間は ?battle=1 で開き（この端末に覚える）、?battle=0 で閉じる。開いていなければ何も出ない。
// DOM を持たない。保存（state）は読むだけで変えない。押したかどうかは、この端末の localStorage にだけ残す。
import { tasteDistant } from "./taste-distant.js";

const TRIAL_KEY = "suien_battle_trial";
const SEEN_KEY = "suien_battle_trial_seen";

// 地図のピン（data-spot）→ 店の主。第1章の三店と、第2章の柚ヶ谷の三店（クラウドの店のピンは ch2_rei）。
export const BATTLE_SHOPS = Object.freeze({
  naru: "naru",
  adam: "adam",
  minto: "minto",
  ch2_ageha: "ageha",
  ch2_kumicho: "kumicho",
  ch2_rei: "kuraudo",
});

const storageOf = () => { try { return globalThis.localStorage || null; } catch { return null; } };
const searchOf = () => { try { return globalThis.location?.search || ""; } catch { return ""; } };

/** 試作を出すか。URL の ?battle=1 / 0 を、この端末に覚える。 */
export function battleTrialOn(search = searchOf(), storage = storageOf()) {
  let asked = null;
  try { asked = new URLSearchParams(search || "").get("battle"); } catch { /* 読めないURLは覚えた値に従う */ }
  try {
    if (asked === "1") storage?.setItem(TRIAL_KEY, "1");
    else if (asked === "0") storage?.removeItem(TRIAL_KEY);
    return storage?.getItem(TRIAL_KEY) === "1";
  } catch { return asked === "1"; }
}

/**
 * バトルという遊びを、もう知っているか。第1章DAY7のなるとの一台勝負（スミさん審査・#1089）が最初の一回。
 * 第1章は DAY7 の講評を読み終えたか、DAY8 以降（旧版の中間準備を通った保存）。第2章以降は知っている。
 */
export function battleIntroduced(s) {
  if (!s) return false;
  if (s.chapter >= 2) return true;
  return !!s.flags?._ch1_mid?.feedbackRead || (s.chapter === 1 && s.day >= 8);
}

/** その店でバトルが解禁されているか。なるは DAY7 の勝負で、ほかは店に客として一度行ってから。 */
export function battleUnlocked(s, charId) {
  if (!battleIntroduced(s) || !charId) return false;
  return charId === "naru" || (s.visits?.[charId] || 0) >= 1;
}

/**
 * 地図の札に出すボタン。null なら出さない。
 * pin は縦画面の地図が読んだピン（id・off・closed・locked・status・people）。
 * 出す時は { charId, name, enabled, reason, fresh }。押せない時は reason に理由を一言。
 */
export function battleEntry(s, pin, { on = battleTrialOn(), storage = storageOf() } = {}) {
  if (!on || !pin || pin.locked) return null;
  const charId = BATTLE_SHOPS[pin.id];
  if (!battleUnlocked(s, charId)) return null;
  const owner = pin.people?.find((person) => person.role === "owner") || pin.people?.[0];
  const name = owner?.name && owner.name !== "？？？" ? owner.name : "";
  const base = { charId, name, fresh: !seenBattle(charId, storage) };
  if (tasteDistant(s)) return { ...base, enabled: false, reason: "今の舌じゃ、勝負にならない" };
  if (pin.off || pin.closed) return { ...base, enabled: false, reason: pin.status || "今は店に入れない" };
  return { ...base, enabled: true, reason: "" };
}

function seenList(storage) {
  try { const list = JSON.parse(storage?.getItem(SEEN_KEY) || "[]"); return Array.isArray(list) ? list : []; } catch { return []; }
}
/** 解禁したばかりの印（NEW）を消したか。一度押したら消える。 */
export function seenBattle(charId, storage = storageOf()) { return seenList(storage).includes(charId); }
export function markBattleSeen(charId, storage = storageOf()) {
  const list = seenList(storage);
  if (list.includes(charId)) return;
  try { storage?.setItem(SEEN_KEY, JSON.stringify([...list, charId])); } catch { /* 覚えられなくても遊べる */ }
}
