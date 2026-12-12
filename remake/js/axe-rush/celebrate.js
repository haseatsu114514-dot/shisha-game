// A hand-lettered plank with a stamped brass score. All paths use a 360×122
// viewBox, including the rivets and the smaller chain hanging from the plank.
const letters = {
  K: "M0 0H10V17L19 0H31L19 20L31 44H19L11 27L10 29V44H0Z",
  I: "M1 0H12V44H1Z",
  L: "M0 0H11V34H25V44H0Z",
  S: "M6 0H29V10H11V16L25 21L30 26V38L24 44H0V34H19V29L4 23L0 19V6Z",
  H: "M0 0H11V16H19V0H30V44H19V26H11V44H0Z",
  O: "M6 0H25L31 6V38L25 44H6L0 38V6Z M11 10V34H20V10Z",
  T: "M0 0H31V10H21V44H10V10H0Z",
  B: "M0 0H24L30 6V18L26 22L30 26V38L24 44H0Z M11 9V17H19V9Z M11 26V35H19V26Z",
  U: "M0 0H11V34H19V0H30V38L24 44H6L0 38Z",
  M: "M0 0H12L18 16L24 0H36V44H26V20L18 35L10 20V44H0Z",
  D: "M0 0H22L31 9V35L22 44H0Z M11 10V34H20V10Z",
  R: "M0 0H25L31 6V23L25 28L33 44H21L14 29H11V44H0Z M11 10V19H20V10Z",
  P: "M0 0H24L30 6V24L24 30H11V44H0Z M11 10V20H19V10Z",
  C: "M6 0H29V10H11V34H29V44H6L0 38V6Z",
};
function lettering(text, x, y, width, height, fill) {
  let w = 0;
  const paths = Array.from(text, (letter) => {
    const left = w;
    w += { I: 16, L: 28, M: 39, " ": 8 }[letter] || 34;
    return letter === " " ? "" : `<path transform="translate(${left} 0)" d="${letters[letter]}"/>`;
  }).join("");
  return `<g transform="translate(${x} ${y}) scale(${width / (w - 3)} ${height / 44}) skewX(-8)" fill-rule="evenodd" stroke-linejoin="round">
    <g transform="translate(0 3)" stroke="#100e12" stroke-width="5">${paths}</g>
    <g fill="${fill}" stroke="#140c0a" stroke-width="2" paint-order="stroke">${paths}</g></g>`;
}
const rivet = (x, y) =>
  `<g transform="translate(${x} ${y})"><circle r="3.3" fill="#100905"/><circle cy="-1" r="2.5" fill="#d99551"/><path d="M-2 -1L1 -3" stroke="#fff3be"/></g>`;
const blade = `<g stroke="#120c0a" stroke-linejoin="round" stroke-width="3">
  <path d="M17 75L50 11L57 15L26 79L16 81Z" fill="#b45118"/>
  <path d="M45 9L60 16L53 29L38 23L23 25L18 28Q12 18 24 2L32 10Z" fill="url(#rush-steel)"/>
  <path d="M24 4Q16 14 19 25L26 22L30 9Z" fill="#fffbdb" stroke="none"/>
  <path d="M37 14L51 19L50 22L35 19Z" fill="#4b4852" stroke="none"/>
  <path d="M21 65L29 69M24 60L32 64M26 55L34 59" stroke="#482018"/>
</g>`;

export function celebrate(burst, shot, heat, reduced) {
  const { score, landing, stuck } = shot;
  const kill = score >= 7;
  const label = kill ? "KILL SHOT" : score === 6 ? "BULL" : score ? "" : stuck ? "MISS" : "DROP";
  const scoreText = score ? "+" + score : "";
  const combo = heat >= 2;
  const color = kill ? "#44faff" : score === 6 ? "#ff6634" : "#ffba42";
  const span = kill ? 215 : label ? 118 : 34;
  burst.hidden = false;
  burst.className = "burst" + (landing.y < 0 ? " low" : "") + (kill ? " kill" : "") + (reduced ? " still" : "");
  burst.setAttribute("aria-label", [label, scoreText, combo ? heat + " COMBO" : ""].filter(Boolean).join(" "));
  burst.innerHTML = `<svg viewBox="0 0 360 122" aria-hidden="true">
    <defs>
      <linearGradient id="rush-steel" x2="0" y2="1"><stop stop-color="#fffde6"/><stop offset=".48" stop-color="#9aabb6"/><stop offset=".5" stop-color="#526277"/><stop offset="1" stop-color="#ced1c6"/></linearGradient>
      <linearGradient id="rush-edge" x2="0" y2="1"><stop stop-color="#fff"/><stop offset=".44" stop-color="#fffbe4"/><stop offset=".48" stop-color="${color}"/><stop offset="1" stop-color="${kill ? "#00bdeb" : "#ffac22"}"/></linearGradient>
      <linearGradient id="rush-gold" x2=".3" y2="1"><stop stop-color="#fff8ac"/><stop offset=".45" stop-color="#ffc632"/><stop offset="1" stop-color="#ef6509"/></linearGradient>
    </defs>
    <g transform="translate(180 45) scale(${kill ? 1 : label && score ? 0.84 : 0.71}) translate(-180 -45)">
    <g class="rush-plank" transform="translate(${kill ? 0 : score && label ? 50 : label ? 78 : 104} 0)">
      <path d="M2 46L54 47L3 9L109 32L84 17L${span + 122} 5L${span + 85} 22L${span + 142} 17L${span + 95} 42L${span + 123} 59L164 66L9 86L56 57Z" fill="${color}" stroke="#160f0d" stroke-width="3"/>
      <path d="M28 15L${span + 99} 12L${span + 90} 71L16 78L30 64L11 66L23 52L11 48L30 44L18 31L37 35Z" fill="#4e2111" stroke="#160c08" stroke-width="6"/>
      <path d="M25 20L${span + 85} 15M29 47L${span + 85} 41M39 70L${span + 78} 64" stroke="#a45522" stroke-width="6"/>
      <path d="M27 15L${span + 90} 12M28 74L${span + 79} 68" stroke="#ffbc60" stroke-width="2"/>
      <path d="M39 42L168 37M109 68L${span + 78} 63M94 24L192 20M48 31L126 26" stroke="#2e140e" stroke-width="2"/>
      ${blade}
      ${label ? lettering(label, 53, 21, span, 42, score ? "url(#rush-edge)" : "#efd6bd") : ""}
      ${
        score
          ? `<g class="rush-score" transform="translate(${label ? span + 50 : 56} 0)">
        <path d="M14 5H72L85 18V60L72 76H10L-2 62V21Z" stroke="#20100c" stroke-width="6" fill="url(#rush-steel)"/>
        <path d="M16 10H69L78 20V58L68 69H13L3 59V24Z" fill="url(#rush-gold)" stroke="#512713" stroke-width="3"/>
        <text x="39" y="57" text-anchor="middle" font-size="49" font-weight="1000" font-style="italic" font-family="Arial, sans-serif" letter-spacing="-3" stroke="#431b0e" stroke-width="2" fill="#311509">${scoreText}</text>
        <path class="rush-glint" d="M71 -9L75 4L89 6L76 10L73 24L69 11L55 8L68 4Z" fill="#fffef0"/>
      </g>`
          : ""
      }
      ${rivet(44, 67)}${rivet(61, 16)}
    </g></g>
    ${
      combo
        ? `<g class="rush-chain">
      <path d="M115 75H245L237 109L121 113Z" fill="#19181e" stroke="#100a07" stroke-width="5"/>
      <path d="M116 76H242L235 107L121 110Z" fill="#35251f" stroke="#ef9c37" stroke-width="2"/>
      ${rivet(125, 91)}${rivet(232, 90)}
      <text x="148" y="103" text-anchor="middle" fill="#ffbb38" font-family="Arial,sans-serif" font-size="31" font-weight="1000" font-style="italic">${heat}</text>
      ${lettering("COMBO", 166, 82, 60, 19, "#fff2bd")}
    </g>`
        : ""
    }
  </svg>`;
}
