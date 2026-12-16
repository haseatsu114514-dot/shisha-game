// ライバルとの1対1のシーシャバトル（Issue #5161・#5239）の、地図の入口。
// 縦画面の地図（looks/vertical/map.js）が、「シーシャ屋」の右隣に VS ボタンを出す。勝負の本体は daily/rival-battle.js。
// 入口は通常表示され、?battle=0 で閉じられる（この端末に覚える）。?battle=1 で開き直せる。
// DOM を持たない。保存（state）は読むだけで変えない。押したかどうかは、この端末の localStorage にだけ残す。
import { tasteDistant } from "./taste-distant.js";
import { realName } from "../core/data.js";

const TRIAL_KEY = "suien_battle_trial";
const SEEN_KEY = "suien_battle_trial_seen";

// 地図のピン（data-spot）→ 対戦相手。別の章で会い直しても約束は共通。
export const BATTLE_SHOPS = Object.freeze({
  naru: "naru",
  adam: "adam",
  minto: "minto",
  ch2_ageha: "ageha",
  ch2_kumicho: "kumicho",
  ch2_rei: "kuraudo",
  ch3_tokyo_enmaku: "ayatori", ch3_tokyo_steve: "steve", ch3_tokyo_volk: "volk",
  ch4_dubai_festa: "da_silva", ch4_dubai_longlong: "master_hookah",
  ch5_tokyo_saku: "ayatori", ch5_tokyo_steve: "steve", ch5_tokyo_volk: "volk",
  ch5_dubai_sheikh: "sheikh", ch5_dubai_taiyo: "da_silva", ch5_dubai_longlong: "master_hookah",
  ch5_doctor_lab: "dr_charcoal",
});

// 店主以外は、本編で面識を得てから実際に居合わせた場所で申し込める。
const invitations = Object.freeze({
  ayatori: "僕のノート、今日は二列に分けてみようか。君の一台と、僕の一台。",
  steve: "ヘイ、ハジメ。二口目までライムが残るか、勝負しようぜ。",
  volk: "同じ時刻に火を入れる。熱の回し方にどう差が出るか、比べよう。",
  master_hookah: "君の台をこちらに並べてごらん。一口ずつ、交互に吸ってみよう。",
  sheikh: "席を二つ空けよう。今度は私も、君の隣で作りたい。",
  da_silva: "一本ずつ作ろうぜ。吸った人がどんな顔するか、見てみたいんだ。",
  dr_charcoal: "台が二つなら比較ができるな。君はどの炭から試す？",
});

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

/** その章でその相手にもう勝ったか（勝つと枠を消費する。第5章では消費しないので常に false）。 */
export function battleBeatenThisChapter(s, charId) {
  if (!s || !charId || (s.chapter || 1) >= 5) return false;
  return s.flags?._battle_chapter_wins?.[charId] === s.chapter;
}

/** 中間準備はDAY12まで延期できる。なる戦の講評を待ち、旧版の中間準備を終えた保存も通す。 */
export function battleIntroduced(s) {
  if (!s) return false;
  if (s.chapter >= 2) return true;
  const mid = s.flags?._ch1_mid;
  if (mid?.naruMatch) return !!mid.feedbackRead;
  return !!(mid?.feedbackRead || s.flags?._ev_midcheck || s.flags?._battle_intro_legacy);
}

/** 地図での練習は、なるも含めて店で約束した相手だけ。本編の初戦はこの判定を通さない。 */
export function battleUnlocked(s, charId) {
  if (charId === "dr_charcoal") return s?.chapter === 5 && s.flags?._ch5?.read?.ch5_opening === true;
  return !!charId && battleIntroduced(s) && s.flags?._battle_promises?.[charId] === true;
}

// 導入前のセーブでも、その店で読んだ会話・通いの記録を使う。別の店での接客や大会での顔合わせは含めない。
function shopTalkRead(s, spotId, who) {
  const f = s.flags;
  if (f._battle_visit_talks?.[spotId] > 0 || f._ch5_shop_talks?.[spotId] > 0
    || f._ch5_tokyo_talks?.[spotId] > 0 || f._ch5_dubai_talks?.[spotId] > 0) return true;
  const outings = f._ch3_outings || {};
  switch (spotId) {
    case "ch3_tokyo_enmaku": return outings.enmaku_notes > 0 || outings.enmaku_answer > 0 || outings.enmaku_visit > 0
      || f._ch3_read_ch3_ayatori_bakery || f._ch3_read_ch3_ayatori_lime;
    case "ch3_tokyo_steve": return outings.steve_timer > 0 || outings.steve_visit > 0 || f._ch3_read_ch3_steve_two_timers;
    case "ch3_tokyo_volk": return outings.volk_visit > 0 || f._ch3_read_ch3_volk_second;
    case "ch4_dubai_festa": return f._ch4?.read?.ch4_festa;
    case "ch4_dubai_longlong": return f._ch4_longlong?.read?.ch4_longlong_first;
    case "ch5_dubai_sheikh": return f._dubai_bonds?.read?.ch5_sheikh_bond_1;
    default: return s.story?.[who] > 0 || f._ch2_talks?.[who] > 0;
  }
}

/** 入店時の♥と接客の読了で決める。配達・顔合わせや今回の好感度加算では誘わない。 */
export function battlePromiseAtVisit(s, spotId, hearts, dialogues) {
  const charId = BATTLE_SHOPS[spotId];
  if (!charId || charId === "dr_charcoal" || !(hearts >= 2) || s.flags._battle_promises?.[charId]) return null;
  if (charId === "sheikh" && s.flags?._ch4?.read?.ch4_stranger_third !== true) return null;
  if (!shopTalkRead(s, spotId, charId)) return null;
  const scene = dialogues[`battle_promise_${charId}`];
  const rematch = charId === "naru" && s.flags._ch1_mid?.naruMatch && s.flags._ch1_mid.feedbackRead;
  const ending = tasteDistant(s) ? "after_recovery" : rematch ? "rematch" : "next_time";
  const tail = scene?.branches?.[ending];
  if (!scene?.lines?.length || !tail?.length) return null;
  return { charId, dialogue: { ...scene, lines: [...scene.lines, ...tail], branches: {} } };
}

/**
 * 地図の札に出すボタン。null なら出さない。
 * pin は縦画面の地図が読んだピン（id・off・closed・locked・status・people）。
 * 出す時は { charId, name, enabled, reason, fresh }。押せない時は reason に理由を一言。
 */
export function battleEntry(s, pin, { on = battleTrialOn(), storage = storageOf() } = {}) {
  if (!on || !pin || pin.locked || pin.guide) return null;
  const present = pin.people?.find(person => Object.hasOwn(invitations, person.id) && s?.met?.[person.id]);
  const charId = present?.id || BATTLE_SHOPS[pin.id];
  if (present ? !battleIntroduced(s) : !battleUnlocked(s, charId)) return null;
  const owner = pin.people?.find((person) => person.role === "owner");
  const name = present?.name || (owner?.name && owner.name !== "？？？" ? owner.name
    : ["sheikh", "dr_charcoal"].includes(charId) ? realName(charId) : "");
  const base = { charId, name, invitation: invitations[charId], fresh: !seenBattle(charId, storage) };
  if (tasteDistant(s)) return { ...base, enabled: false, reason: "今の舌じゃ、勝負にならない" };
  if (battleBeatenThisChapter(s, charId)) return { ...base, enabled: false, reason: "この章では勝負済み" };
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
