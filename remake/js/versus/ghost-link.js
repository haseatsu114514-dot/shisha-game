// 挑戦状は URL のフラグメント内で完結。配合の公開設定はゲーム内の表示用で、暗号化ではない。
import { SHARE_GAME_URL } from "../core/share-image.js";
import { FIGHTER_NAMES, FINAL, RIVALS } from "./rules.js";
import { STARTER_FIGHTERS } from "./roster.js";
import { isDuelEntry } from "./duel-rules.js";

const prefix = "#ghost=1.";
const fighters = Object.keys(FIGHTER_NAMES);
// 専用のひとことがある顔札。採点には顔札を持たない選手も含め、作り手本人を使う。
// クラウドはくじ解放に移ったが、発行済み挑戦状の顔札を無効にしないため残す（未解放時は選択不可）。
export const GHOST_ICONS = [...STARTER_FIGHTERS, "kuraudo", FINAL.id];
export const validName = name => typeof name === "string" && [...name].length <= 10
  && !/[<>\p{Control}\p{Bidi_Control}\p{Surrogate}\p{Zl}\p{Zp}]/u.test(name)
  && /[^\p{White_Space}\p{Default_Ignorable_Code_Point}]/u.test(name);

function valid({ name, character, icon, line, reveal, shop, entry }) {
  return validName(name) && fighters.includes(character) && GHOST_ICONS.includes(icon)
    && Number.isInteger(line) && line >= 0 && line < 5 && typeof reveal === "boolean"
    && RIVALS.some(r => r.id === shop) && isDuelEntry(entry) && !entry.failed;
}

// 表示用の顔と採点に使う作り手は別。IDをそのまま持たせ、並び替えで過去の一台を変えない。
function fragment({ name, character, icon, line, reveal, shop, entry }) {
  const { mix, feel, resistance, score, equipment: { bowl, hms }, steps } = entry;
  const { water, pack, holes, heat, steam, pull } = steps;
  const json = JSON.stringify([name, character, icon, line, reveal, shop, mix, feel, resistance,
    score, bowl, hms, water, pack, holes, heat, steam, pull]);
  const bytes = new TextEncoder().encode(json);
  const token = btoa(String.fromCharCode(...bytes)).replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/, "");
  return prefix + token;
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
  if (typeof hash !== "string" || hash.length > 768 || !hash.startsWith(prefix)) return null;
  try {
    const raw = atob(hash.slice(prefix.length).replaceAll("-", "+").replaceAll("_", "/"));
    const bytes = Uint8Array.from(raw, c => c.charCodeAt(0));
    const [name, character, icon, line, reveal, shop, mix, feel, resistance,
      score, bowl, hms, water, pack, holes, heat, steam, pull] = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes));
    const entry = { mix, feel, score, equipment: { bowl, hms }, failed: false, steps: { water, pack, holes, heat, steam, pull } };
    if (resistance !== null) entry.resistance = resistance;
    const ghost = { name, character, icon, line, reveal, shop, entry };
    // 余分なデータや途中で切れた URL も、発行時と同じ形式に戻せなければ受け取らない。
    return valid(ghost) && fragment(ghost) === hash ? ghost : null;
  } catch { return null; }
}
