// 行き先の写真に重ねる小さな実演。選択中の札だけで一度動き、入店や次の選択を待たせない。
// 盤やプレイ記録を参照せず、未読の登場人物・物語や結果は見せない。
import { el } from "../../core/util.js";

const desert = `
  <path fill="#f58b63" d="M0 0h120v60H0z"/><circle cx="92" cy="16" r="12" fill="#ffe7a1"/>
  <path fill="#ae4957" d="M0 38 Q18 16 43 28 T92 29 T126 20 V60 H0Z"/>
  <path fill="#ffca81" d="M0 36 Q27 45 63 36 T120 40 V60 H0Z"/>
  <path fill="#e48251" d="M0 57 Q40 36 80 48 T120 49 V60 H0Z"/>`;
const scenes = {
  axe: `
    <g stroke="#d29553" opacity=".38"><path d="M6 0v60M27 0v60M48 0v60M69 0v60M90 0v60M111 0v60"/></g>
    <circle cx="84" cy="30" r="26" fill="#eec487" stroke="#b96940" stroke-width="3"/>
    <circle cx="84" cy="30" r="19" fill="none" stroke="#6d3436" stroke-width="2"/>
    <circle cx="84" cy="30" r="12" fill="none" stroke="#6d3436" stroke-width="2"/>
    <circle cx="84" cy="30" r="6" fill="#c93733"/>
    <g class="map-axe" stroke="#321f30" stroke-width="2" stroke-linejoin="round">
      <path fill="#db8846" d="M38 54L72 18L77 23L43 58Z"/>
      <path fill="#9ac5cf" d="M56 17L64 11L75 22L84 24L83 36Q73 39 64 33L68 28Z"/>
      <path fill="#f8fcff" stroke="none" d="M67 32Q76 35 82 30V35Q74 38 66 33Z"/>
    </g>
    <path class="map-hit" stroke="#fff4a1" stroke-width="3" d="M90 23l6-9M95 29l11-4M93 35l8 5M78 42l2 6"/>`,
  dj: `
    <g transform="translate(35 30)">
      <g class="map-record">
        <circle r="27" fill="#150d29" stroke="#74e7ff" stroke-width="2"/>
        <circle r="20" fill="none" stroke="#6453ae" stroke-width="7" stroke-dasharray="22 41"/>
        <circle r="10" fill="#ff56ad"/><path fill="#fff6ce" d="M-2-9H2V-4H-2Z"/><circle r="2"/>
      </g>
      <path d="M24-25L22-6L12 3" fill="none" stroke="#ffe6ee" stroke-width="3"/>
    </g>
    ${[17,30,43,21,36,27,18].map((h,i)=>`<rect class="map-meter" x="${69+7*i}" y="${52-h}" width="5" height="${h}" rx="2" fill="${i%2 ? "#65ffec" : "#ff78c4"}" style="animation-delay:${i*.063}s"/>`).join("")}`,
  dice: `
    <path fill="#326564" d="M0 0h120v60H0Z"/>
    <g transform="translate(36 31) rotate(-18)"><rect x="-19" y="-24" width="38" height="48" rx="4" fill="#793356" stroke="#ffdeab" stroke-width="2"/>
      <path fill="#ffdeab" d="M0-18L5-6L15 0L5 5L0 17L-5 5L-15 0L-5-6Z"/></g>
    <g class="map-die"><rect x="57" y="15" width="38" height="38" rx="7" fill="#e7b38f"/>
      <rect x="57" y="12" width="38" height="36" rx="7" fill="#ffefd0"/>
      <path stroke="#632942" stroke-width="6" stroke-linecap="round" d="M66 21h.1M86 21h.1M76 30h.1M66 39h.1M86 39h.1"/></g>`,
  camel: desert + `
    <g class="map-camel">
      <g class="map-stride" fill="none" stroke="#65333a" stroke-linecap="round" stroke-width="3">
        <path d="M48 35l-7 8-9 4M67 34l9 6 7 7"/>
        <path d="M50 35l6 7-5 6M68 35l-4 7-7 4" stroke="#8b4040"/>
      </g>
      <path fill="#753539" d="M38 37Q40 28 46 28Q51 26 55 18Q59 11 66 24Q74 34 79 13L77 8L82 10Q85 6 92 12L97 14Q99 19 93 19L86 18Q84 35 72 37L49 37L45 31L39 40Z"/>
      <circle cx="87" cy="13" r="1.1" fill="white"/>
      <path fill="#54e1ee" d="M51 25L65 23L67 30L60 34L52 31Z"/>
    </g>`,
  sandboard: desert + `
    <path fill="#ffe09a" d="M0 24Q42 65 76 37Q93 55 120 41V60H0Z"/>
    <g class="map-rider" stroke-width="4" stroke-linecap="round" stroke-linejoin="round">
      <path stroke="#371b34" d="M48 37Q58 42 78 32" fill="none"/>
      <path stroke="#412548" d="M56 37L55 27L64 26L71 35M48 21L65 15L78 21" fill="none"/>
      <path stroke="#0f666b" stroke-width="8" d="M64 17L59 26"/>
      <circle cx="67" cy="9" r="5" fill="#412548"/>
    </g>`,
};

export function playPreview(activity) {
  return el("span.vt-play-preview", {
    "aria-hidden": "true", dataset: { activity },
    html: `<svg viewBox="0 0 120 60">${scenes[activity]}</svg>`,
  });
}
