// ライバルとの1対1のシーシャバトル（Issue #5161・#5239）の、地図の入口。
// 縦画面の地図（looks/vertical/map.js）が、「シーシャ屋」の右隣に VS ボタンを出す。勝負の本体は daily/rival-battle.js。
// 入口は通常表示され、?battle=0 で閉じられる（この端末に覚える）。?battle=1 で開き直せる。
// DOM を持たない。保存（state）は読むだけで変えない。押したかどうかは、この端末の localStorage にだけ残す。
import { displayName } from "../core/data.js";
import { AFFINITY_RANK_PTS } from "../core/stats.js";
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

const shopOwners = new Set(Object.values(BATTLE_SHOPS));
// 地図上で初めの約束を交わせる章。旅装のシェイクは世界大会まで正体を明かさない。
const invitationChapter = Object.freeze({
  ayatori: 3, steve: 3, volk: 3, master_hookah: 4, da_silva: 4, sheikh: 5,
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

/** 約束の読了記録。本編の初戦はこの判定を通さない。 */
export function battleUnlocked(s, charId) {
  return !!charId && battleIntroduced(s) && s.flags?._battle_promises?.[charId] === true;
}

/** 入店時の♥と接客の読了で決める。配達・顔合わせや今回の好感度加算では誘わない。 */
export function battlePromiseAtVisit(s, spotId, hearts, dialogues) {
  const charId = BATTLE_SHOPS[spotId];
  if (!charId || !(hearts >= 2) || s.flags._battle_promises?.[charId]) return null;
  // 地元の固有会話、柚ヶ谷の通い、第5章の通い店は別々に回数を持つ。
  if (!(s.story?.[charId] > 0 || s.flags._ch2_talks?.[charId] > 0 || s.flags._ch5_shop_talks?.[spotId] > 0)) return null;
  const scene = dialogues[`battle_promise_${charId}`];
  // 帰国後の差し替えは冒頭も含む。第5章で初めて誘われても大会の練習にはしない。
  const afterWorld = scene?.branches?.after_world;
  if (s.chapter >= 5 && afterWorld?.length) {
    return { charId, dialogue: { ...scene, lines: afterWorld, branches: {} } };
  }
  const rematch = charId === "naru" && s.flags._ch1_mid?.naruMatch && s.flags._ch1_mid.feedbackRead;
  const ending = tasteDistant(s) ? "after_recovery" : rematch ? "rematch" : "next_time";
  const tail = scene?.branches?.[ending];
  if (!scene?.lines?.length || !tail?.length) return null;
  const lines = [...scene.lines, ...tail];
  return {
    charId,
    // 今回の来店で盃を交わすこともある。誘いの条件は入店時、呼び方だけは再生時に決める（BAF05）。
    get dialogue() {
      const addressed = charId === "kumicho" && s.finales?.kumicho
        ? lines.map(line => line.speaker === charId ? { ...line, text: line.text.replaceAll("あんちゃん", "兄弟") } : line)
        : lines;
      return { ...scene, lines: addressed, branches: {} };
    },
  };
}

// 「ドバイへ」の顔は手紙の差出人。交通案内の顔を在店者と扱わない。
export const isBattleVenue = (spotId, category) => spotId !== "ch5_to_dubai"
  && (!category || category === "shisha" || category === "meeting");

/** 店主、実際に居合わせた客、第5章の固定の誘いを重複なしで並べる。表示だけでは約束を記録しない。 */
export function battleEntries(s, pin, { on = battleTrialOn(), storage = storageOf() } = {}) {
  if (!on || !pin || pin.locked || pin.guide || !battleIntroduced(s)) return [];
  if (!isBattleVenue(pin.id, pin.category)) return [];
  const choices = new Map();
  const people = pin.people || [];
  const owner = BATTLE_SHOPS[pin.id];
  if (battleUnlocked(s, owner)) {
    const name = people.find(person => person.role === "owner")?.name;
    choices.set(owner, name && name !== "？？？" ? name : s.met?.[owner] ? displayName(owner, s) : "");
  }
  for (const { id, name, role } of people) {
    if (!id || !s.met?.[id] || choices.has(id)) continue;
    if (shopOwners.has(id)) {
      if (role !== "guest" || !battleUnlocked(s, id)) continue;
    } else {
      if (!Object.hasOwn(invitationChapter, id) || s.chapter < invitationChapter[id]) continue;
      // 旧版では顔合わせだけで勝負できた。既に勝った相手も再び選べるが、約束の会話は省かない。
      if (!battleUnlocked(s, id) && !s.flags?._battle_wins?.[id] && !(s.affinity?.[id] >= AFFINITY_RANK_PTS[2])) continue;
    }
    choices.set(id, name || displayName(id, s));
  }
  // 第5章には龍龍水煙館がなく、博士には好感度がない。必ず通る顔合わせまで進んだ
  // 旧セーブでも、偶然の相席に頼らず挑める。博士本人は炭を置かず、記録と比べる。
  if (s.chapter === 5) {
    if (pin.id === "tonari" && (s.met?.dr_charcoal || s.flags?._ch5?.read?.ch5_opening)) {
      choices.set("dr_charcoal", displayName("dr_charcoal"));
    }
    if (pin.id === "ch5_dubai_alley" && (s.met?.master_hookah || s.flags?._ch4?.read?.ch4_wang_reception)) {
      choices.set("master_hookah", displayName("master_hookah"));
    }
  }
  const blocked = pin.closed || (pin.battleBlocked ?? pin.off);
  return Array.from(choices, ([charId, name]) => {
    const reason = tasteDistant(s) ? "今の舌じゃ、勝負にならない"
      : battleBeatenThisChapter(s, charId) ? "この章では勝負済み"
      : blocked ? pin.status || "今は店に入れない" : "";
    return { charId, name, enabled: !reason, reason, fresh: !seenBattle(charId, storage), needsPromise: !battleUnlocked(s, charId) };
  });
}

/** 相手を一人だけ表示する場合も、勝負済みの相手が他の人を隠さないようにする。 */
export function battleEntry(s, pin, options) {
  const entries = battleEntries(s, pin, options);
  return entries.find(entry => entry.enabled) || entries[0] || null;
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
