import { portraitOnly } from "../../core/portrait-mode.js";
import { portraitHud } from "../../daily/hud.js";

// 現行の HUD（日付・時間帯・所持金・体力・LIME・MENU）の表示を読む。読むだけで書き換えない。
const text = (node) => node?.textContent?.trim() || "";

export function readHud() {
  if (portraitOnly()) return portraitHud();
  const hud = document.querySelector("#hud .hud");
  if (!hud) return null;
  const slot = hud.querySelector(".dc-slot");
  // 例: 「昼・雨 ── 今日はあと2回動ける」「帰宅」「大会当日」
  const title = slot?.title || text(slot);
  const [phase] = title.split(" ── ");
  const stamina = hud.querySelector(".hud-stamina");
  const lime = hud.querySelector(".hud-lime");
  return {
    area: text(hud.querySelector(".dc-area-full")),
    day: text(hud.querySelector(".dc-day b")),
    finalDay: text(hud.querySelector(".dc-day small")),
    phase: /[☀☂☾]/.test(phase) ? "" : phase,
    night: slot?.dataset.slot === "night",
    moves: /あと(\d+)回/.exec(title)?.[1] || "",
    money: text(hud.querySelector(".dc-row.money b")).replace(/円$/, ""),
    stamina: parseFloat(stamina?.querySelector(".gauge-track b")?.style.width) || 0,
    // 体力の枠の長さ（現行の HUD の全長に対する割合。盤の割り振り前は 0.5、盤の体力で 1 まで伸びる・#3821）。読めなければ全長
    track: Math.min(1, Math.max(0, Number(stamina?.dataset.track) || 1)),
    hasStamina: !!stamina,
    health: stamina?.dataset.health || "",
    unread: lime?.classList.contains("has") ? text(lime.querySelector(".badge-number")) : "",
    hidane: text(hud.querySelector(".hud-menu .hidane-badge:not([hidden])")),
    // まだ受け取っていないアワードのご褒美の数（MENU の赤丸・daily/hud.js）
    awards: text(hud.querySelector(".hud-menu .award-badge:not([hidden])")),
  };
}

/**
 * 補助ボタンの段の MENU。赤丸はまだ受け取っていないアワードのご褒美の数（LIME の未読と同じ形・2026-12-04 オーナー
 * 「メニューに達成した数がlimeとかみたいに1とか2とか」）、左上の火の印は未使用の火種の数（現行の HUD と同じく LIME の赤丸と別の形）。
 */
export function menuChip(hud) {
  const awards = hud?.awards || "", fire = hud?.hidane || "";
  const extras = [awards ? `受け取れるアワード ${awards}` : "", fire ? `未使用の火種 ${fire}` : ""].filter(Boolean);
  return { id: "menu", icon: "menu", label: "MENU", badge: awards, fire, name: extras.length ? `MENU（${extras.join("・")}）` : "MENU" };
}
