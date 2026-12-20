// 盤の「効果を見る」用。ゲージの幅と速度は比較用の絵で、本編の判定や時間には触れない。
import { emberIcon } from "./ember-board-art.js";

export function demoKind(node) {
  if (node.id === "K21") return "ring";
  if (node.perk === "pull") return "heat";
  return ["stamina", "heat", "gauge", "breath"].includes(node.perk) ? node.perk : "";
}

// 体力は現在値を保ったまま器が伸びる。増える部分だけを光らせる。
function stamina(on) {
  const cells = Array.from({ length: on ? 8 : 6 }, (_, i) =>
    `<path d="M${24 + i * 12} 32h10l-3 15H${21 + i * 12}Z" fill="${i < 5 ? "#79e5b4" : i < 6 ? "#463557" : "#d9a55788"}"/>`).join("");
  const end = on ? 123 : 99;
  return `<path d="M13 28H${end - 6}l6 6-4 17H13Z" stroke="currentColor" fill="#130f25"/>
    ${cells}<path d="M25 34h55" stroke="#fbfff3" stroke-opacity=".55"/>
    <path d="M16 50C-6 32 10 24 16 34C23 24 38 32 16 50Z" fill="#fa777e" stroke="#ffe6b5" stroke-width="2"/>
    ${on ? '<path class="eb-spark" d="M108 10l2 8 7 2-7 2-2 8-2-8-7-2 7-2Z" fill="#ffdf81"/>' : ""}`;
}

// 吸い出しと同じ半円の針を使う。火加減は当たり幅、段取りは往復速度の違い。
function dial(kind, on) {
  const ticks = Array.from({ length: 25 }, (_, i) => `<path transform="rotate(${i * 7.5 - 90} 64 65)" d="M64 14v${i % 3 ? 5 : 10}"/>`).join("");
  const width = kind === "heat" && on ? 70 : 34;
  return `<path d="M7 65a57 57 0 0 1 114 0Z" fill="#141022" stroke="currentColor"/>
    <path d="M19 65a45 45 0 0 1 90 0" stroke="#544469" stroke-width="15"/>
    <path d="M19 65a45 45 0 0 1 90 0" stroke="currentColor" stroke-width="15" pathLength="180" stroke-dasharray="${width} 180" stroke-dashoffset="${width / 2 - 90}"/>
    <g stroke="#130d20" stroke-width="1.4">${ticks}</g>
    <path d="M9 65a55 55 0 0 1 110 0M29 65a35 35 0 0 1 70 0" stroke="#ffd497" stroke-width="1.4"/>
    <path class="eb-needle" d="M64 11l4 12-3 37h-2l-3-37Z" fill="#fff2ce" stroke="#632a20" stroke-width="1.2"/>
    <circle cx="64" cy="62" r="8" fill="#2d2037" stroke="#ffcd80" stroke-width="2"/>
    <path d="M64 56l5 6-5 6-5-6Z" fill="#ffe9b8"/>`;
}

function breath(on) {
  const sparks = [[14, 43], [32, 29], [40, 50], [84, 23], [88, 56], [107, 35]];
  return `<g class="eb-breathe">
    <circle cx="64" cy="40" r="${on ? 36 : 19}" stroke="currentColor" stroke-dasharray="1 3"/>
    <circle cx="64" cy="40" r="${on ? 32 : 15}" fill="#71cfff26" stroke="currentColor" stroke-width="2"/>
    </g>
    <path d="M64 27q2 12 12 13-10 2-12 13-2-11-12-13 10-1 12-13" fill="#fff0bd"/>
    ${sparks.map(([x,y], i) => `<path class="${on && i > 0 && i < 5 ? "eb-cleared" : ""}" transform="translate(${x} ${y})" d="M0-6l4 6-4 6-4-6Z" fill="#ff8752" stroke="#ffc991"/>`).join("")}`;
}

function smoke(on) {
  // 煙の筋は輪の奥と手前で濃さを変える。
  const trails = Array.from({ length: 5 }, (_, i) =>
    `<path transform="translate(${i * 2} ${i})" d="M26 68C20 38 83 64 53 36S87 16 84 4" opacity="${.5 - .08 * i}"/>`).join("");
  return `<g stroke="#d1cdff" stroke-width="5" stroke-linecap="round" opacity="${on ? .28 : .8}">${trails}</g>
    ${on ? `<g class="eb-smoke-ring"><g transform="rotate(-16 67 37)">
      <ellipse cx="67" cy="37" rx="35" ry="20" stroke="#abdcff50" stroke-width="11"/>
      <ellipse cx="67" cy="37" rx="34" ry="20" stroke="#d7eaff" stroke-width="5"/>
      <path d="M33 38C41 64 98 64 101 38" stroke="white" stroke-width="5"/>
      <ellipse cx="69" cy="35" rx="39" ry="23" stroke="#f3edffc4" stroke-dasharray="38 12 18 6"/>
    </g></g>` : ""}`;
}

export function effectDemo(node) {
  const kind = demoKind(node);
  if (!kind) return "";
  const sample = on => {
    const drawing = kind === "stamina" ? stamina(on) : kind === "breath" ? breath(on)
      : kind === "ring" ? smoke(on) : dial(kind, on);
    return `<span class="eb-sample${on ? " on" : ""}">
      <svg class="eb-drawing" viewBox="0 0 128 80">${drawing}</svg><b>${on ? "点灯後" : "点灯前"}</b></span>`;
  };
  return `<div class="eb-demo" data-demo="${kind}" aria-hidden="true">
    ${sample(false)}${emberIcon("more")}${sample(true)}</div>`;
}
