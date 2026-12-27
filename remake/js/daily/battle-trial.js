// ライバルとの1対1のシーシャバトル（Issue #5161・#5239）の、地図の入口。
// 縦画面の地図（looks/vertical/map.js）が、「シーシャ屋」の右隣に VS ボタンを出す。勝負の本体は daily/rival-battle.js。
// 入口は通常表示され、?battle=0 で閉じられる（この端末に覚える）。?battle=1 で開き直せる。
// DOM を持たない。保存（state）は読むだけで変えない。押したかどうかは、この端末の localStorage にだけ残す。
import { tasteDistant } from "./taste-distant.js";
import { hasRivalWin } from "../core/growth-lessons.js";
import { naruDuelDone, naruDuelOpen } from "../chapters/naru-match.js";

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

// 店主以外は、本編で面識を得てから実際に居合わせた場所で申し込める。
const invitations = Object.freeze({
  ayatori: "僕のノート、今日は二列に分けてみようか。君の一台と、僕の一台。",
  steve: "ヘイ、ハジメ。二口目までライムが残るか、勝負しようぜ。",
  volk: "同じ時刻に火を入れる。熱の回し方にどう差が出るか、比べよう。",
  master_hookah: "君の台をこちらに並べてごらん。一口ずつ、交互に吸ってみよう。",
  sheikh: "席を二つ空けよう。今度は私も、君の隣で作りたい。",
  dr_charcoal: "台が二つなら比較ができるな。君はどの炭から試す？",
});

// 以前の保存に約束や勝利記録が残っていても、今の相手でなければ地図の勝負には使わない。
const rivals = new Set([...Object.values(BATTLE_SHOPS), ...Object.keys(invitations)]);

const storageOf = () => { try { return globalThis.localStorage || null; } catch { return null; } };
const searchOf = () => { try { return globalThis.location?.search || ""; } catch { return ""; } };

/** 入口を出すか。通常は出す。URL の ?battle=0 で閉じ（この端末に覚える）、?battle=1 で開き直せる。 */
export function battleTrialOn(search = searchOf(), storage = storageOf()) {
  let asked = null;
  try { asked = new URLSearchParams(search || "").get("battle"); } catch { /* 読めないURLは覚えた値に従う */ }
  try {
    if (asked === "1") { storage?.setItem(TRIAL_KEY, "1"); return true; }
    if (asked === "0") { storage?.setItem(TRIAL_KEY, "0"); return false; }
    return storage?.getItem(TRIAL_KEY) !== "0";
  } catch { return asked !== "0"; }
}

/** この周回で勝った相手には、第5章でも再挑戦できない。 */
export function battleBeatenThisCycle(s, charId) {
  return rivals.has(charId) && hasRivalWin(s, charId);
}

/** ほかの店での勝負は、第1章ではなるとの最初の勝負（DAY7〜12）の講評から。旧版の中間準備を終えた保存も通す。 */
export function battleIntroduced(s) {
  if (!s) return false;
  if (s.chapter >= 2) return true;
  const mid = s.flags?._ch1_mid;
  if (mid?.naruMatch) return !!mid.feedbackRead;
  return !!(mid?.feedbackRead || s.flags?._ev_midcheck || s.flags?._battle_intro_legacy);
}

/**
 * 地図での勝負は、店で約束した相手だけ。第1章のなるだけは、DAY7にこちらから挑みに行くので約束を待たない（#5938）。
 * その最初の勝負に負けた後も、続けてここから挑み直せる。
 */
export function battleUnlocked(s, charId) {
  if (charId === "naru" && (naruDuelOpen(s) || naruDuelDone(s))) return true;
  return rivals.has(charId) && battleIntroduced(s) && s.flags?._battle_promises?.[charId] === true;
}

/** 入店時の♥と接客の読了で決める。配達・顔合わせや今回の好感度加算では誘わない。 */
export function battlePromiseAtVisit(s, spotId, hearts, dialogues) {
  const charId = BATTLE_SHOPS[spotId];
  if (!charId || !(hearts >= 2) || s.flags._battle_promises?.[charId]) return null;
  const mid = charId === "naru" && s.flags._ch1_mid;
  const fought = !!mid?.naruMatch && !!mid.feedbackRead;
  const won = battleBeatenThisCycle(s, charId);
  // DAY7で勝った後も、なるのノートの話は普段の会話として読める。味覚が戻るまでは待つ。
  if (won && (!fought || tasteDistant(s))) return null;
  // 地元の固有会話、柚ヶ谷の通い、第5章の通い店は別々に回数を持つ。
  if (!(s.story?.[charId] > 0 || s.flags._ch2_talks?.[charId] > 0 || s.flags._ch5_shop_talks?.[spotId] > 0)) return null;
  const scene = dialogues[`battle_promise_${charId}`];
  const ending = won ? "won" : tasteDistant(s) ? "after_recovery" : fought ? "rematch" : "next_time";
  const tail = scene?.branches?.[ending];
  if (!scene?.lines?.length || !tail?.length) return null;
  return { charId, dialogue: { ...scene, lines: [...scene.lines, ...tail], branches: {} } };
}

/**
 * 地図の札に出すボタン。null なら出さない。
 * pin は縦画面の地図が読んだピン（id・off・closed・locked・status・people）。duelOff は、勝負では要らない料金を除いて見た off。
 * 出す時は { charId, name, enabled, reason, fresh }。押せない時は reason に理由を一言。
 */
export function battleEntry(s, pin, { on = battleTrialOn(), storage = storageOf() } = {}) {
  if (!on || !pin || pin.locked || !battleIntroduced(s) && !naruDuelOpen(s)) return null;
  // すでに勝った人が居合わせても、同じ場所の未勝利の相手を隠さない。
  const candidates = pin.people?.filter(person => Object.hasOwn(invitations, person.id) && s?.met?.[person.id]) || [];
  const shop = BATTLE_SHOPS[pin.id];
  if (battleUnlocked(s, shop)) {
    const owner = pin.people?.find(person => person.role === "owner");
    candidates.push({ id: shop, name: owner?.name });
  }
  if (!candidates.length) return null;
  const rival = candidates.find(person => !battleBeatenThisCycle(s, person.id)) || candidates[0];
  const charId = rival.id;
  const name = rival.name && rival.name !== "？？？" ? rival.name : "";
  // ノートの話をする前のなるは、ノートに触れずに受けて立つ。
  const invitation = charId === "naru" && !s.flags._battle_promises?.naru ? "力試しだって？　手加減はしねえぞ。" : invitations[charId];
  const base = { charId, name, invitation, fresh: !seenBattle(charId, storage) };
  if (pin.closed) return { ...base, enabled: false, reason: pin.status || "休業中" };
  if (tasteDistant(s)) return { ...base, enabled: false, reason: "今の舌じゃ、勝負にならない" };
  if (battleBeatenThisCycle(s, charId)) return { ...base, enabled: false, reason: "勝利済み" };
  if (pin.duelOff ?? pin.off) return { ...base, enabled: false, reason: pin.status || "今は店に入れない" };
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
