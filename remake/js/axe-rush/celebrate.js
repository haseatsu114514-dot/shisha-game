import { totalOf } from "../minigames/axe-model.js";

// A hand-lettered plank with a stamped brass score. All paths use a 360×122
// viewBox, including the rivets and the smaller chain hanging from the plank.
const letters = {
  F: "M0 0H29V10H11V18H25V28H11V44H0Z",
  V: "M0 0H11L16 30L21 0H32L23 44H9Z",
  E: "M0 0H29V10H11V17H25V27H11V34H29V44H0Z",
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
// Read at a glance (AXV04): one light fill per word on a near-black board, with
// open gaps between the letters. The colour of the hit lives in the frame.
function lettering(text, x, y, width, height, fill) {
  let w = 0;
  const paths = Array.from(text, (letter) => {
    const left = w;
    w += { I: 19, L: 32, M: 43, " ": 11 }[letter] || 38;
    return letter === " " ? "" : `<path transform="translate(${left} 0)" d="${letters[letter]}"/>`;
  }).join("");
  return `<g transform="translate(${x} ${y}) scale(${width / (w - 7)} ${height / 44}) skewX(-8)" fill-rule="evenodd" stroke-linejoin="round">
    <g transform="translate(0 2)" fill="#0b0605" stroke="#0b0605" stroke-width="6">${paths}</g>
    <g fill="${fill}">${paths}</g></g>`;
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

// Stamp the final score, including points downgraded by a closed target.
// A declared miss never earns the badge or sound for the ring behind it.
export function hitKind(shot) {
  if (!shot.stuck) return "drop";
  if (shot.score >= 7) return "kill";
  if (shot.score === 6) return "bull";
  if (shot.score === 5) return "five";
  return "hit";
}

const starMedal = `<g stroke-linejoin="round">
  <path d="M-15 11L-24 37L-10 31L-3 40L3 16L10 38L17 28L29 32L15 7Z" fill="#c84112" stroke="#1e0e09" stroke-width="3"/>
  <path d="M0 -27L7 -9L27 -8L12 5L17 25L0 14L-17 25L-12 5L-27 -8L-7 -9Z" stroke="#281208" stroke-width="6" fill="url(#rush-gold)"/>
  <path d="M0 -24L0 0L-25 -7L-7 -8Z M0 0L25 -7L11 5Z M0 0L-15 22L0 12Z" fill="#fff5af"/>
  <path d="M0 0L0 12L15 22Z M0 0L11 5L15 22Z" fill="#c7540e"/>
</g>`;
const bullMedal = `<circle r="25" stroke="#1b0f0a" stroke-width="6" fill="url(#rush-gold)"/>
  <circle r="21" fill="#a6100e" stroke="#66200b" stroke-width="2"/>
  <circle r="14" fill="#fffcda"/><circle r="7" fill="#f43318"/>
  <path d="M-17 -4Q-13 -17 1 -18L-1 -15Q-11 -14 -17 -4" fill="#ffb126"/>`;

// The wings sit outside the board ends. Keep this artwork in local plaque
// coordinates, so the score, lettering and enamel badge all settle together.
function crest(bull) {
  const wing = bull
    ? "M0 49Q-32 39 -60 2L-34 14L-51 -10Q-15 9 6 11L-12 -6L30 16L27 64Q-16 81 -48 63L-23 58L-61 32Z"
    : "M8 25L-40 5L-24 29L-42 24L-26 46L-35 46L-11 65L15 62Z";
  const accent = bull ? "#ef3415" : "#ffd43c";
  const left = bull ? 26 : 22;
  const right = bull ? 258 : 238;
  const side = `<path d="${wing}" stroke="#2b100b" stroke-width="5" fill="${accent}"/>
      <path d="M17 40L-28 17L-9 38L-29 33L1 53L-19 53L5 62L23 55Z" fill="${bull ? "#ffab12" : "#f6890b"}"/>
      <path d="M2 32L-24 21L4 43Z" fill="#fff6ab"/>`;
  return `<g class="rush-wings" stroke-linejoin="round">
    <g transform="translate(${left} 0)">${side}</g>
    <g transform="translate(${right} 0) scale(-1 1)">${side}</g>
  </g>`;
}

// Count scored bulls separately from the 5+ combo. Positive scores can cross
// an existing best only once. A first game has no previous score to beat.
export function milestone(shots, best) {
  let bulls = 0;
  while (shots.at(-1 - bulls)?.outcome === "bull") bulls++;
  const total = totalOf(shots);
  const record = Number.isFinite(best) && best >= 0 && total > best && total - shots.at(-1).score <= best;
  return { bulls, record };
}

// A single ribbon shares the chain's space, even on a record-breaking streak.
function ribbon(text, record, both) {
  const w = both ? 156 : record ? 111 : 91;
  return `<g class="rush-chain"><g transform="translate(180 94)" stroke-linejoin="round">
    <path d="M${-w} -18H${w}L${w - 6} 19H${6 - w}Z" fill="${record ? "url(#rush-gold)" : "#a31f0a"}" stroke="#1d0806" stroke-width="5"/>
    <path d="M${3 - w} -14H${w - 3}L${w - 8} 15H${8 - w}Z" fill="none" stroke="#fff5a3" stroke-width="1.5"/>
    ${record ? `<path d="M${14 - w} -7l9 6 5-10 5 10 9-6-4 13h-20zM${18 - w} 9h20" stroke="#562105" stroke-width="2" fill="#742203"/>`
      : rivet(-73, 0) + rivet(73, 0)}
    <text x="${record ? 16 : 0}" y="8" text-anchor="middle" fill="${record ? "#361406" : "#fff6d2"}" font-size="${both ? 19 : 22}" font-weight="900">${text}</text>
  </g></g>`;
}

export function celebrate(burst, shot, heat, reduced, { bulls = 0, record = false } = {}) {
  const { score, landing, stuck } = shot;
  const kind = hitKind(shot);
  const kill = kind === "kill", bull = kind === "bull", five = kind === "five";
  const label = kill ? "KILL SHOT" : bull ? "BULL" : five ? "FIVE" : score ? "" : stuck ? "MISS" : "DROP";
  const scoreText = score ? "+" + score : "";
  const combo = heat >= 2;
  const honor = [record && "自己ベスト更新", bulls >= 2 && bulls + "連続ブル"].filter(Boolean).join("・");
  const color = kill ? "#44faff" : bull ? "#ff632b" : five ? "#ffe546" : "#ffba42";
  // Keep the word clear of the axe or medal on its left and the score on its right.
  const wordAt = kill ? 70 : bull ? 60 : five ? 62 : 66;
  const word = kill ? 208 : bull ? 122 : five ? 104 : 112;
  const span = !label ? 34 : score ? wordAt + word - 34 : word + 12;
  const scale = kill ? 0.95 : bull ? 0.98 : five ? 0.94 : 0.84;
  const left = 180 - (span + (score ? 135 : 99)) / 2;
  burst.hidden = false;
  burst.className = "burst " + kind + (landing.y < 0 ? " low" : "") + (reduced ? " still" : "");
  burst.setAttribute("role", "img");
  burst.setAttribute("aria-label", [label, scoreText, combo ? heat + " COMBO" : "", honor].filter(Boolean).join(" "));
  burst.innerHTML = `<svg viewBox="0 0 360 122" aria-hidden="true">
    <defs>
      <linearGradient id="rush-steel" x2="0" y2="1"><stop stop-color="#fffde6"/><stop offset=".48" stop-color="#9aabb6"/><stop offset=".5" stop-color="#526277"/><stop offset="1" stop-color="#ced1c6"/></linearGradient>
      <linearGradient id="rush-edge" x2="0" y2="1"><stop offset=".5" stop-color="#fff"/><stop offset="1" stop-color="${kill ? "#b4f6ff" : bull ? "#ffe0b0" : "#fff0a0"}"/></linearGradient>
      <linearGradient id="rush-gold" x2=".3" y2="1"><stop stop-color="#fff8ac"/><stop offset=".45" stop-color="#ffc632"/><stop offset="1" stop-color="#ef6509"/></linearGradient>
      <linearGradient id="rush-brass" x2="0" y2="1"><stop stop-color="#fff6b8"/><stop offset="1" stop-color="#ffcb3d"/></linearGradient>
    </defs>
    <g transform="translate(180 45) scale(${scale}) translate(-180 -45)">
    <g class="rush-plank" transform="translate(${left} 0)">
      ${bull || five ? crest(bull) : ""}
      <path d="M2 46L54 47L3 9L109 32L84 17L${span + 122} 5L${span + 85} 22L${span + 142} 17L${span + 95} 42L${span + 123} 59L164 66L9 86L56 57Z" fill="${color}" stroke="#160f0d" stroke-width="3"/>
      <path d="M28 15L${span + 99} 12L${span + 90} 71L16 78L30 64L11 66L23 52L11 48L30 44L18 31L37 35Z" fill="#26110c" stroke="#160c08" stroke-width="6"/>
      <path d="M25 20L${span + 85} 15M29 47L${span + 85} 41M39 70L${span + 78} 64" stroke="#351a11" stroke-width="6"/>
      <path d="M27 15L${span + 90} 12M28 74L${span + 79} 68" stroke="#ffbc60" stroke-width="2"/>
      <path d="M39 42L168 37M109 68L${span + 78} 63M94 24L192 20M48 31L126 26" stroke="#190a07" stroke-width="2"/>
      ${bull || five ? `<g transform="translate(26 41)"><g class="rush-crest">${bull ? bullMedal : starMedal}</g></g>` : blade}
      ${label ? lettering(label, wordAt, 22, word, 40, score ? "url(#rush-edge)" : "#efd6bd") : ""}
      ${
        score
          ? `<g class="rush-score" transform="translate(${label ? span + 50 : 56} 0)">
        <path d="M14 5H72L85 18V60L72 76H10L-2 62V21Z" stroke="#20100c" stroke-width="6" fill="url(#rush-steel)"/>
        <path d="M16 10H69L78 20V58L68 69H13L3 59V24Z" fill="url(#rush-brass)" stroke="#512713" stroke-width="3"/>
        <text x="39" y="58" text-anchor="middle" font-size="53" font-weight="900" font-style="italic" font-family="Arial, sans-serif" letter-spacing="-1" fill="#1a0a05">${scoreText}</text>
        <path class="rush-glint" d="M80 -14L83 -4L94 -2L84 1L82 12L79 2L68 0L78 -4Z" fill="#fffef0"/>
      </g>`
          : ""
      }
      ${rivet(44, 67)}${rivet(61, 16)}
    </g></g>
    ${
      honor ? ribbon(honor, record, record && bulls >= 2) : combo
        ? `<g class="rush-chain">
      <path d="M103 75H257L249 111L109 115Z" fill="#19181e" stroke="#100a07" stroke-width="5"/>
      <path d="M104 76H254L247 109L109 112Z" fill="#26150f" stroke="#ef9c37" stroke-width="2"/>
      ${rivet(112, 92)}${rivet(246, 91)}
      <text x="156" y="106" text-anchor="end" fill="#ffd24d" font-family="Arial,sans-serif" font-size="34" font-weight="900" font-style="italic">${heat}</text>
      ${lettering("COMBO", 164, 83, 72, 21, "#fff")}
    </g>`
        : ""
    }
  </svg>`;
}

// The cue is anchored to the selected blue. Keep the lettering on the
// opposite half of the board so the player can still tap that same spot.
export function announce(board, cue, { left, top }, edge) {
  const el = document.createElement("span");
  el.className = "declaration";
  el.dataset.killId = cue.target;
  el.setAttribute("aria-hidden", "true");
  el.style.setProperty("--blue-x", left + "%");
  el.style.setProperty("--blue-y", top + "%");
  el.style.setProperty("--edge", edge);
  el.style.setProperty("--banner-y", top < 50 ? "63%" : "37%");
  el.innerHTML = `
    <svg class="pin" viewBox="-52 -52 104 104" fill="none">
      <circle r="34" stroke="#32efff" stroke-width="3" stroke-dasharray="43 10.4"/>
      <circle r="27" stroke="#fff" stroke-width="2"/>
      <path d="M-52 0H-24M52 0H24M0 -52V-24M0 52V24" stroke="#fff" stroke-width="4"/>
    </svg>
    <span class="shout">
      <svg viewBox="0 0 390 110">
        <defs>
          <linearGradient id="call-ice" x2="0" y2="1">
            <stop offset=".5" stop-color="#fff"/><stop offset="1" stop-color="#b4f6ff"/>
          </linearGradient>
        </defs>
        <path fill="#13c5f9" d="M0 30L149 6H377L337 30L390 58L291 66L230 86L4 79L49 60Z"/>
        <path fill="#081321" d="M31 19L362 8L332 28L387 43L330 62L358 72L8 79L55 54L2 40Z"/>
        <path fill="white" d="M8 17L234 0L86 14ZM174 86L390 73L273 86Z"/>
        ${lettering("KILL SHOT", 60, 16, 280, 48, "url(#call-ice)")}
      </svg>
      <b>${cue.place}に宣言！</b>
    </span>`;
  board.append(el);
}
