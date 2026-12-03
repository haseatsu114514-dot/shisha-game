// アワード獲得の知らせ（#4619）。PlayStation のトロフィーのように、獲得した瞬間に画面上の空いている所へカードを出す。
// - 置き場所: 縦画面は上のHUD（章・日付・所持金）のすぐ下の帯。横画面・旧版は右上。会話・選択肢・下の操作には重ねない
//   （縦画面で知らせを出している間は、ほかの知らせ .vt-notices をカードの下へずらす。css/awards.css）
// - 1件ずつ約4秒。続けて獲得したら順に出す（プラチナは最後）。押せない・フォーカスを奪わない・読み上げは polite
// - 画面がかくれている間・ロード画面の間は待ってから出す。記録は core/awards.js がすでに済ませている
import { on } from "./bus.js";
import { el } from "./util.js";
import { SE } from "./audio.js";
import { AWARD_TIERS, awardIcon } from "./awards-data.js";

export const AWARD_NOTICE_MS = 4200;
const queue = [];
let showing = false;
let installed = false;

function busy() {
  if (document.hidden) return true;
  // 起動・章のロード画面・「縦向きにしてください」の案内の間は、出しても読めないので待つ
  if (document.querySelector("#boot:not(.done), .loading-gate")) return true;
  const hint = document.getElementById("rotate-hint");
  return !!hint && getComputedStyle(hint).display !== "none";
}

function card({ id, award }) {
  const tier = AWARD_TIERS[award.tier];
  return el(`div.award-notice.tier-${award.tier}`, { role: "status", "aria-live": "polite", dataset: { test: "award-notice", award: id } }, [
    el("img.award-notice-icon", { src: awardIcon(id), alt: "", width: 56, height: 56, decoding: "async" }),
    el("div.award-notice-text", [
      el("span.award-notice-head", [
        el("img.award-notice-cup", { src: tier.cup, alt: "", width: 18, height: 18, decoding: "async" }),
        el("span", { text: "アワード獲得" }),
      ]),
      el("strong.award-notice-name", { text: award.name }),
      el("span.award-notice-tier", { text: tier.label }),
    ]),
  ]);
}

async function next() {
  if (showing || !queue.length) return;
  if (busy()) { setTimeout(next, 600); return; }
  showing = true;
  const item = queue.shift();
  const node = card(item);
  const root = document.documentElement;
  document.body.append(node);
  root.dataset.awardNotice = item.award.tier;
  requestAnimationFrame(() => requestAnimationFrame(() => node.classList.add("show")));
  if (item.award.tier === "platinum" || item.award.tier === "gold") SE.jingle?.(); else SE.get?.();
  await new Promise(resolve => setTimeout(resolve, AWARD_NOTICE_MS));
  node.classList.remove("show");
  node.classList.add("out");
  await new Promise(resolve => setTimeout(resolve, 360));
  node.remove();
  if (!queue.length) delete root.dataset.awardNotice;
  showing = false;
  next();
}

/** 起動時に一度。core/awards.js の "award-earned" を受けて知らせる。 */
export function installAwardNotice() {
  if (installed || typeof document === "undefined") return;
  installed = true;
  on("award-earned", payload => {
    if (!payload?.award) return;
    queue.push(payload);
    // 獲得の瞬間（保存の直後）は場面の切り替えと重なりやすいので、少しだけ待ってから出す
    setTimeout(next, 500);
  });
}
