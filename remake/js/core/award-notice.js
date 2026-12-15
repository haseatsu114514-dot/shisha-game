// アワード獲得の知らせ（#4619）。PlayStation のトロフィーのように、獲得した瞬間に画面上の空いている所へ小さな札を出す。
// 札は絵（等級の外枠つき）と2行（「アワード獲得・等級」＋名前）だけ（2026-12-03「もう少しスッキリ見た目をよく」）。報酬の案内は MENU の赤い数字（まだ受け取っていないご褒美の数・daily/hud.js）と、MENU の「アワード」の札に任せる。
// - 置き場所: 縦画面は上のHUD（章・日付・所持金）のすぐ下の帯。横画面・旧版は右上。会話・選択肢・下の操作には重ねない
//   （縦画面で知らせを出している間は、ほかの知らせ .vt-notices をカードの下へずらす。css/awards.css）
// - 1件ずつ約4秒。続けて獲得したら順に出し、後ろに待ちがある間は1件を約2.6秒に縮める（章クリアと人ごとの♥5などが
//   一度に来る時）。プラチナは最後。押せない・フォーカスを奪わない・読み上げは polite
// - 画面がかくれている間・ロード画面の間は待ってから出す。記録は core/awards.js がすでに済ませている
import { on } from "./bus.js";
import { el } from "./util.js";
import { SE } from "./audio.js";
import { AWARD_TIERS, FIRST_AWARD } from "./awards-data.js";
import { readAwards } from "./awards.js";
import { awardArt } from "./award-art.js";

export const AWARD_NOTICE_MS = 4200;
/** 後ろに待ちがある時の1件の長さ（名前を読める長さは残す）。 */
export const AWARD_NOTICE_QUEUED_MS = 2600;
const queue = [];
/** はじめてのアワード（エントリー完了）より前に取ったアワードの知らせ。地図でそれを出した後に続けて出す（AWD31） */
const held = [];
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
    awardArt(award, "award-notice-icon"),
    el("div.award-notice-text", [
      el("span.award-notice-head", [
        el("img.award-notice-cup", { src: tier.cup, alt: "", width: 16, height: 16, decoding: "async" }),
        el("span", { text: `アワード獲得・${tier.label}` }),
      ]),
      el("strong.award-notice-name", { text: award.name }),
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
  if (item.award.tier === "platinum" || item.award.tier === "gold") SE.specialAward?.(); else SE.get?.();
  await new Promise(resolve => setTimeout(resolve, queue.length ? AWARD_NOTICE_QUEUED_MS : AWARD_NOTICE_MS));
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
    // はじめてのアワードは地図で出す（2026-12-04 オーナー「初アワードは他のシーンを邪魔しないやつを入れたい」AWD31）。
    // それ（エントリー完了・FIRST_AWARD）がまだ無い間に取ったものは、シーシャ作りなどの途中には出さず、
    // 地図で「エントリー完了」を出した後に続けて出す。記録はもう済んでいるので、読み込み直すと出ないだけ（一覧には残る）
    if (payload.id !== FIRST_AWARD && !readAwards().earned[FIRST_AWARD]) { held.push(payload); return; }
    queue.push(payload);
    if (payload.id === FIRST_AWARD) queue.push(...held.splice(0));
    // 獲得の瞬間（保存の直後）は場面の切り替えと重なりやすいので、少しだけ待ってから出す
    setTimeout(next, 500);
  });
}
