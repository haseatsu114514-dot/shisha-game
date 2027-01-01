// 挑戦状は URL のフラグメント内で完結。配合の公開設定はゲーム内の表示用で、暗号化ではない。
import { SHARE_GAME_URL } from "../core/share-image.js";
import { FIGHTER_NAMES, duelStage } from "./rules.js";
import { isDuelEntry } from "./duel-rules.js";
import { designs } from "./ghost-designs.js";

const prefix = "#ghost=1.", cardPrefix = "#ghost=2.";
// 受信側が未解放でも相手の選手・店は再現する。自分の選手の解放判定とは別。
export const GHOST_ICONS = Object.keys(FIGHTER_NAMES);
export const validName = name => typeof name === "string" && [...name].length <= 10
  && !/[<>\p{Control}\p{Bidi_Control}\p{Surrogate}\p{Zl}\p{Zp}]/u.test(name)
  && /[^\p{White_Space}\p{Default_Ignorable_Code_Point}]/u.test(name);

const modes = ["off","after","name","lead","file","text"];
const slot = (n, size) => Number.isInteger(n) && n >= 0 && n < size;
function validCard(card, icon, reveal, line) {
  const n = designs[icon]?.length;
  return card === undefined || (card && (card.title === "" || validName(card.title))
    && modes.includes(card.mode) && reveal === (card.mode !== "off")
    && slot(card.variant, n) && slot(card.skin, 3) && slot(card.head, n + 5) && (card.head < n || card.head - n === line));
}
function valid({ name, character, icon, line, reveal, shop, entry, card }) {
  return validName(name) && GHOST_ICONS.includes(character) && GHOST_ICONS.includes(icon)
    && Number.isInteger(line) && line >= 0 && line < 5 && typeof reveal === "boolean"
    && validCard(card, icon, reveal, line) && !!duelStage(shop) && isDuelEntry(entry) && !entry.failed;
}

// 表示用の顔と採点に使う作り手は別。IDをそのまま持たせ、並び替えで過去の一台を変えない。
function fragment({ name, character, icon, line, reveal, shop, entry, card }) {
  const { mix, feel, resistance, score, equipment: { bowl, hms }, steps } = entry;
  const { water, pack, holes, heat, steam, pull } = steps;
  const json = JSON.stringify([name, character, icon, line, reveal, shop, mix, feel, resistance,
    score, bowl, hms, water, pack, holes, heat, steam, pull,
    ...(card ? [card.title, card.mode, card.variant, card.skin, card.head] : [])]);
  const bytes = new TextEncoder().encode(json);
  const token = btoa(String.fromCharCode(...bytes)).replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/, "");
  return (card ? cardPrefix : prefix) + token;
}

export function ghostUrl(ghost, base = globalThis.location?.href ?? SHARE_GAME_URL) {
  if (!valid(ghost)) throw new TypeError("挑戦状の記録が不正です");
  // 元のクエリや合言葉、版番号は引き継がない。
  const url = new URL("versus.html", base);
  url.username = url.password = "";
  url.hash = fragment(ghost);
  return url.href;
}

export function readGhost(hash) {
  if (typeof hash !== "string" || hash.length > 1024) return null;
  if (hash.startsWith("#g8-") || hash.startsWith("#ghost=g8-")) return readV8(hash.replace("#ghost=", "#"));
  const illustrated = hash.startsWith(cardPrefix);
  if (!illustrated && (hash.length > 768 || !hash.startsWith(prefix))) return null;
  try {
    const raw = atob(hash.slice(prefix.length).replaceAll("-", "+").replaceAll("_", "/"));
    const bytes = Uint8Array.from(raw, c => c.charCodeAt(0));
    const [name, character, icon, line, reveal, shop, mix, feel, resistance,
      score, bowl, hms, water, pack, holes, heat, steam, pull, title, mode, variant, skin, head] = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes));
    const entry = { mix, feel, score, equipment: { bowl, hms }, failed: false, steps: { water, pack, holes, heat, steam, pull } };
    if (resistance !== null) entry.resistance = resistance;
    const ghost = { name, character, icon, line, reveal, shop, entry };
    if (illustrated) ghost.card = { title, mode, variant, skin, head };
    // 余分なデータや途中で切れた URL も、発行時と同じ形式に戻せなければ受け取らない。
    return valid(ghost) && fragment(ghost) === hash ? ghost : null;
  } catch { return null; }
}

// Ghost8/index.html の既存URL。7番は欠番、見出しと絵は別々の番号。
const oldSlots = [["ageha",0],["minto",0],["hajime",0],["ageha",1],["minto",1],
  ["naru",0],["ageha",2],null,["adam",0],["ageha",3],["minto",2],["hajime",1]];
function readV8(hash) {
  const row = /^#g8-(\d{1,2})-(\d{1,2})-([012])-(file|name|lead|text|off|after)~([^=]*)=(1\.[\w-]+)$/.exec(hash);
  if (!row) return null;
  try {
    const [, a, b, skin, mode, title, token] = row;
    const ghost = readGhost("#ghost=" + token);
    if (!ghost || oldSlots[+a]?.[0] !== ghost.icon || oldSlots[+b]?.[0] !== ghost.icon) return null;
    ghost.card = { title:decodeURIComponent(title), mode, variant:oldSlots[+b][1], skin:+skin, head:oldSlots[+a][1] };
    return valid(ghost) ? ghost : null;
  } catch { return null; }
}
