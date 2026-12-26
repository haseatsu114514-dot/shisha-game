// 七宝の地色・縁の影・飾り石。同じ勲章を結果と図鑑で同時に描けるよう、塗りは SVG ごとに定義する。
const enamel = {
  dawn: ["#ff8037", "#852336", "#ffb34f"],
  bell: ["#20bfc4", "#09394f", "#8ff9e4"],
  shield: ["#558bfa", "#192858", "#8de6ff"],
  star: ["#aa65ee", "#401968", "#efb5ff"],
  steps: ["#61bc63", "#0a493d", "#acff91"],
  crown: ["#e93266", "#690c38", "#ff8292"],
};
const repeatAround = (count, shape) =>
  Array.from({ length: count }, (_, i) => `<g transform="rotate(${(360 * i) / count} 50 50)">${shape}</g>`).join("");

const footprint = `<path d="M-1-9C-3-20-8-19-11-9C-15 5-9 17 0 17S15 5 11-9C8-19 3-20 1-9L0 1Z"/>
  <path fill="#fffbd6" stroke="none" d="M-10 1Q-11-9-6-14Q-8-9-7-3ZM4-6Q4-12 6-14L8-11Z"/>
  <path fill="#b76a22" stroke="none" d="M-6 11Q4 15 10 2Q7 19-6 11"/>`;
const bolt = `<path d="M65 24L38 46L50 50L24 76L64 52L54 48L78 34Z"/>
  <path d="M65 24L38 46L51 46ZM50 50L24 76L56 53Z" fill="#fffed2" stroke="none"/>`;

const motifs = {
  dawn: `<path d="M50 18L54 30H46ZM29 26L41 32L35 38ZM71 26L65 38L59 32ZM20 45L31 41V49ZM80 45L69 49V41Z"/>
    <circle cx="50" cy="47" r="15"/>
    <path fill="#fff6b2" stroke="none" d="M37 47A13 13 0 0 1 63 47Z"/>
    <path d="M18 55Q31 46 52 56L35 69Q22 67 18 55Z"/>
    <path d="M24 65C45 66 54 43 82 53Q71 77 44 74Q32 73 24 65Z"/>
    <path stroke="none" fill="#fffbc5" d="M39 64Q60 49 77 53Q61 54 39 64"/>`,
  bell: `<g transform="rotate(15 50 50)">
    <circle cx="50" cy="28" r="7"/><circle cx="50" cy="28" r="3" fill="#452136" stroke="none"/>
    <circle cx="50" cy="67" r="8"/>
    <path d="M25 61C36 52 27 30 50 30S64 52 75 61Z"/>
    <path d="M35 57Q39 51 39 43Q40 35 48 34Q43 39 43 54Z" fill="#fffdd4" stroke="none"/>
    <path d="M56 35Q62 39 64 56L57 55Z" fill="#af551f" stroke="none"/>
    <path d="M25 60Q50 51 75 60Q81 66 73 68Q50 64 27 68Q19 66 25 60Z"/>
    <path d="M29 61Q50 55 70 61" fill="none" stroke="#fffdd4" stroke-width="2.5"/>
  </g>`,
  shield: `<g transform="translate(100 0) scale(-1 1)" fill="#f9a33f">${bolt}</g>${bolt}`,
  star: `<path d="M50 18L59 38L81 41L65 56L69 78L50 67L31 78L35 56L19 41L41 38Z"/>
    <g stroke="none">${repeatAround(5, `<path d="M50 18L41 38L50 51Z" fill="#fffdda"/>
      <path d="M50 18L59 38L50 51Z" fill="#ffbf45"/>
      <path d="M59 38L52 49L79 41Z" fill="#e98c2e"/>`)}</g>
    <path d="M50 40L58 51L50 62L42 51Z" fill="#a353da" stroke="#fff6be"/>
    <path d="M50 43V51H45Z" fill="white" stroke="none"/>`,
  steps: `<g transform="translate(36 58) rotate(-17)">${footprint}</g>
    <g transform="translate(61 41) rotate(12)">${footprint}</g>`,
  crown: `<path d="M22 36L38 47L50 27L62 47L78 36L70 65H30Z"/>
    <path d="M25 40L35 60H31ZM40 47L50 31L45 52ZM60 50L74 41L65 51Z" stroke="none" fill="#fffee1"/>
    <path d="M50 40L57 50L50 59L43 50Z" fill="#cc274d" stroke="#984420"/>
    <path d="M50 43V50H46Z" stroke="none" fill="#ffbcbe"/>
    <circle cx="22" cy="36" r="4"/><circle cx="50" cy="26" r="5"/><circle cx="78" cy="36" r="4"/>
    <path d="M30 62Q50 57 70 62V71Q50 67 30 71Z"/>
    <path d="M34 64Q50 61 66 64" stroke="#fffbd5" fill="none"/>`,
};

let instance = 0;
export function medalArt(id) {
  const [light, dark, stone] = enamel[id];
  const key = `astra-medal-${++instance}`;
  const gold = `url(#${key}-gold)`;
  const rim = `url(#${key}-rim)`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" aria-hidden="true" stroke-linejoin="round">
    <defs>
      <linearGradient id="${key}-rim" x2=".55" y2="1">
        <stop stop-color="#fff9c3"/><stop offset=".18" stop-color="#ffd074"/>
        <stop offset=".36" stop-color="#9c5021"/><stop offset=".51" stop-color="#ffeb99"/>
        <stop offset=".78" stop-color="#eda24a"/><stop offset=".91" stop-color="#99471c"/><stop offset="1" stop-color="#ffd678"/>
      </linearGradient>
      <linearGradient id="${key}-gold" x2=".22" y2="1">
        <stop stop-color="#fffccc"/><stop offset=".36" stop-color="#ffe984"/>
        <stop offset=".7" stop-color="#f8a13c"/><stop offset="1" stop-color="#ffed93"/>
      </linearGradient>
      <radialGradient id="${key}-face" cx=".42" cy=".65" r=".63">
        <stop stop-color="${light}"/><stop offset="1" stop-color="${dark}"/>
      </radialGradient>
    </defs>
    <circle cx="50" cy="51" r="47" fill="${rim}" stroke="#783315" stroke-width="3"/>
    <circle cx="50" cy="49" r="46" fill="${rim}" stroke="#ffdf92" stroke-width="1.5"/>
    <circle cx="50" cy="50" r="41" fill="${dark}" stroke="#73401d" stroke-width="2"/>
    <circle cx="50" cy="50" r="37" fill="url(#${key}-face)" stroke="${gold}" stroke-width="2"/>
    <g fill="${stone}" opacity=".2">${repeatAround(12, '<path d="M46 15L50 50L54 15Z"/>')}</g>
    <g fill="${rim}" stroke="#74351a" stroke-width="1.5">${repeatAround(4, `<path d="M50 1L59 9L50 16L41 9Z"/>
      <path d="M50 4L55 9L50 13L45 9Z" fill="${stone}"/>
      <path d="M50 5V9H47Z" stroke="none" fill="white"/><circle cx="79" cy="21" r="3"/>`)}</g>
    <g fill="${gold}" stroke="#682b1b" stroke-width="2.4">${motifs[id]}</g>
    <path fill="#fffde0" d="M18 13L20 19L26 21L20 23L18 29L16 23L10 21L16 19ZM79 69L80 74L85 75L80 76L79 81L78 76L73 75L78 74Z"/>
  </svg>`;
}
