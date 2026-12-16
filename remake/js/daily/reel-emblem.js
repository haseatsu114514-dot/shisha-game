// 当たりの文字は輪郭を共有し、金属の面・切り口・背面を別々に重ねる。
// 上段は100×110の字枠。下段のBONUSは同じ字を小さく組む。
const letters = {
  B: "M0 0H72L94 17V43L81 54L98 66V94L80 110H0ZM32 23V44H59L64 39V28L59 23ZM32 65V87H61L66 82V70L61 65Z",
  I: "M18 0H82V22H67V88H82V110H18V88H33V22H18Z",
  G: "M20 0H80L99 18V36H66V29L61 24H37L32 30V80L38 86H64L69 81V66H49V45H99V94L81 110H18L0 92V19Z",
  R: "M0 0H78L96 17V55L78 70L102 110H65L44 73H32V110H0ZM32 24V49H59L65 43V30L59 24Z",
  E: "M0 0H94V24H32V43H86V65H32V86H96V110H0Z",
  F: "M0 0H96V25H32V46H87V70H32V110H0Z",
  Z: "M0 0H96V23L40 85H96V110H-1V87L56 25H0Z",
  O: "M19 0H81L100 19V91L81 110H19L0 91V19ZM38 24L32 30V80L38 86H62L68 80V30L62 24Z",
  N: "M0 0H32L68 57V0H99V110H68L31 53V110H0Z",
  U: "M0 0H32V80L38 86H62L68 80V0H100V91L81 110H19L0 91Z",
  S: "M18 0H80L97 16V35H65V29L60 24H35L31 28V38L37 43H81L99 60V93L81 110H18L0 93V74H32V81L37 86H63L68 81V72L62 67H18L0 50V17Z",
};

function word(text, x, y, width, height) {
  const step = 114;
  return `<g transform="translate(${x + height * .075} ${y}) scale(${width / (step * text.length - 14)} ${height / 110}) skewX(-5)">
    ${[...text].map((c, i) => `<path transform="translate(${step * i})" d="${letters[c]}"/>`).join("")}
  </g>`;
}

const crest = {
  big: `<path fill="url(#pk-metal)" d="M211 100 191 25 250 57 300 8 350 57 409 25 389 100Z"/>
    <path fill="#a81411" d="M219 88 206 44 252 69 300 23 348 69 394 44 381 88Z"/>
    <path fill="#fff794" d="M300 23 324 58 300 83 276 58Z"/><path fill="#ff3533" d="M300 39 313 57 300 71 287 57Z"/>
    <path fill="#fff9c1" d="M300 39 313 57H300Z"/> `,
  reg: `<path fill="url(#pk-metal)" d="M200 49 245 7H355L400 49 300 140Z"/>
    <path fill="#176aff" d="M215 49 250 15H350L385 49 300 124Z"/>
    <path fill="#53ffff" d="M215 49 250 15 266 49 300 15 334 49 350 15 385 49Z"/>
    <path fill="#adfcff" d="M250 15 266 49 300 15 334 49 350 15Z"/><path fill="#07dfde" d="M266 49H334L300 124Z"/> `,
  freeze: `<path fill="url(#pk-spectrum)" d="M43 131 77 43 195 91 170 25 256 74 300 3 344 74 430 25 405 91 523 43 557 131Z"/>
    <path fill="#e9ffff" d="M77 43 195 91 120 104ZM170 25 256 74 242 100ZM300 3 344 74 300 111ZM430 25 405 91 345 84ZM523 43 557 131 484 114Z"/> `,
};

const wing = {
  big: "M170 122Q71 109 9 52Q18 118 85 147L29 136Q54 189 123 192L78 201Q118 236 193 211Z",
  reg: "M177 95 6 57 48 127 117 146 43 146 78 187 125 188 86 207 173 224Z",
  freeze: "M125 96 14 44 45 119 3 151 70 207 129 220Z",
};

export function bonusEmblem(bonus) {
  const freeze = bonus === "freeze";
  const [bright, light, mid, edge, dark] = {
    big: ["#fffeae", "#ffdf28", "#ff9315", "#bb2607", "#49052a"],
    reg: ["#eeffff", "#88fff9", "#08cbe5", "#135cba", "#090752"],
    freeze: ["#fffaf8", "#b9fcff", "#a48ffd", "#8335ca", "#27095b"],
  }[bonus];
  return `<svg viewBox="0 0 600 310" class="rc-emblem" aria-hidden="true" fill-rule="evenodd" stroke-linejoin="round">
    <defs>
      <linearGradient id="pk-spectrum" x2="1" y2=".2">
        <stop stop-color="#ff67e1"/><stop offset=".24" stop-color="#ffed82"/><stop offset=".5" stop-color="#58ffff"/>
        <stop offset=".75" stop-color="#8784ff"/><stop offset="1" stop-color="#fd5bf6"/>
      </linearGradient>
      <linearGradient id="pk-metal" x2="0" y2="1">
        <stop stop-color="white"/><stop offset=".22" stop-color="${bright}"/><stop offset=".44" stop-color="${light}"/>
        <stop offset=".48" stop-color="white"/><stop offset=".5" stop-color="${mid}"/><stop offset=".76" stop-color="${light}"/>
        <stop offset=".93" stop-color="${bright}"/><stop offset="1" stop-color="${mid}"/>
      </linearGradient>
      <linearGradient id="pk-edge" x2="0" y2="1">
        <stop stop-color="${light}"/><stop offset=".3" stop-color="${edge}"/><stop offset=".68" stop-color="${dark}"/><stop offset="1" stop-color="${edge}"/>
      </linearGradient>
      <g id="pk-wing">
        <path fill="url(#pk-metal)" stroke="${dark}" stroke-width="6" d="${wing[bonus]}"/>
        <path fill="url(#pk-edge)" d="M31 89 140 138 117 150ZM62 159 150 172 123 184Z"/>
      </g>
      <g id="pk-word">${word(bonus.toUpperCase(), freeze ? 34 : 108, 75, freeze ? 526 : 380, 132)}</g>
      <path id="pk-glint" d="M0-38 5-5 27 0 5 5 0 38-5 5-27 0-5-5Z"/>
    </defs>
    <use href="#pk-wing"/><use href="#pk-wing" transform="translate(600) scale(-1 1)"/>
    ${crest[bonus]}
    <path fill="url(#pk-edge)" stroke="url(#pk-metal)" stroke-width="7" d="M65 226 133 203H467L535 226 489 251 510 293 413 275H187L90 293 111 251Z"/>
    <use href="#pk-word" y="14" stroke="${dark}" stroke-width="25"/>
    <use href="#pk-word" y="9" stroke="url(#pk-edge)" stroke-width="24"/>
    <use href="#pk-word" stroke="${dark}" stroke-width="21"/>
    <use href="#pk-word" stroke="${freeze ? "url(#pk-spectrum)" : "url(#pk-metal)"}" stroke-width="16"/>
    <use href="#pk-word" stroke="${edge}" stroke-width="8"/>
    <use href="#pk-word" fill="url(#pk-metal)" stroke="white" stroke-width="2"/>
    <path fill="${dark}" stroke="${light}" stroke-width="5" d="M128 218H472L451 298H149Z"/>
    <g fill="${freeze ? "url(#pk-spectrum)" : bright}">${word("BONUS", 168, 232, 263, 52)}</g>
    <g fill="white" class="rc-glints"><use href="#pk-glint" x="110" y="78"/><use href="#pk-glint" x="476" y="202"/>
      <use href="#pk-glint" transform="translate(353 46) scale(.6)"/></g>
  </svg>`;
}
