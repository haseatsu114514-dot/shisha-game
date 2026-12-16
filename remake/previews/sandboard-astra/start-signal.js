// Outlined, cut-corner race numerals. Match the cover lettering at any DPI.
const marks = {
  3: "M0 0H62L74 12V41L65 50L74 58V87L61 100H0L4 78H48V60H15L18 39H48V22H0Z",
  2: "M0 0H61L74 13V47L61 59L26 67V78H75L71 100H0V58L12 46L48 38V22H0Z",
  1: "M9 15L34 0H56V78H73L70 100H0L3 78H28V30L9 38Z",
  "GO!": "M16 0H75L71 22H27V78H49V60H35L38 40H75V86L61 100H13L0 86V16Z M96 0H149L162 14V85L147 100H94L81 87V16Z M108 22V78H135V22Z M172 0H200L195 66H176Z M173 75H198V100H173Z",
  "GOAL!": "M16 0H75L71 22H27V78H49V60H35L38 40H75V86L61 100H13L0 86V16Z M96 0H149L162 14V85L147 100H94L81 87V16Z M108 22V78H135V22Z M199 0H233L259 100H230L227 83H199L195 100H166Z M205 63H223L216 25Z M262 0H289V78H333L329 100H262Z M341 0H369L364 66H345Z M342 75H367V100H342Z",
};

export function signal(message) {
  if (!message) return "";
  const count = Number(message);
  const width = count ? 74 : message === "GO!" ? 200 : 369;
  const color = count ? "var(--yellow)" : message === "GO!" ? "var(--lilac)" : "#fff5cb";
  const size = width > 200 ? .76 : 1;
  const lamps = [0,1,2].map(i =>
    `<path d="M${-52+i*38} 120h32l-3 9h-32Z" fill="${!count || 3-count >= i ? color : "#674987"}"/>`).join("");
  return `<div class="signal" role="img" aria-label="${message}">
    <svg viewBox="0 0 390 178" aria-hidden="true">
      <defs>
        <pattern id="grid" width="22" height="22" patternUnits="userSpaceOnUse">
          <path d="M0 0h11v11H0Zm11 11h11v11H11Z" fill="#fff4cf"/>
        </pattern>
        <path id="race-letter" fill-rule="evenodd" d="${marks[message]}"/>
      </defs>
      <g transform="translate(207 32) rotate(-5) skewX(-13)">
        <path fill="#9752de" d="M-197 32L108 10L63 16L193 20L123 35L200 34L107 83L-179 97L-103 69L-197 67Z"/>
        <path fill="var(--ink)" d="M-193 26L134 20L91 26L201 19L148 49L205 43L151 80L-121 90L-192 84L-147 74L-202 70L-169 40Z"/>
        <path fill="url(#grid)" d="M-176 30H-45V78H-156ZM185 28L159 78H39V28Z"/>
        <path fill="var(--ink)" d="M-74 14H80L64 132H-68Z"/>
        <g transform="translate(${-width*size/2} ${(1-size)*50}) scale(${size})" stroke-linejoin="round">
          <use href="#race-letter" stroke="#170c2a" stroke-width="13" y="9"/>
          <use href="#race-letter" stroke="#8744cf" stroke-width="5" y="6"/>
          <use href="#race-letter" stroke="#170c2a" stroke-width="9" fill="${color}" paint-order="stroke"/>
          <path fill="#fff9de" d="M-14 8L-3 5L1 -11L4 5L16 8L4 10L0 24L-3 11Z"/>
        </g>
        ${lamps}
      </g>
    </svg>
  </div>`;
}
