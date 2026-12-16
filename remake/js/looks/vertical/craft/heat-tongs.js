// 炭の真上に一本のバネ式トング。丸穴から右側だけを描き、左側は鏡映する。
let nextId = 0;
function arm(id, side) {
  return `<g transform="scale(${side} 1)">
    <g class="vtc-tong-jaw">
      <path fill="url(#${id})" stroke="#241e2e" stroke-width="1.6" stroke-linejoin="round"
        d="M45 167 L45 165 l2 -2 -2 -2 2 -2 -2 -2 2 -2 -2 -2
          C44 122 4 83 3 30 L2 15 L4 8 Q13 9 13 23
          C13 65 26 77 46 125 Q53 141 50 164 Q49 168 45 167Z"/>
      <path fill="#fff9ec" d="M10 14 Q12 18 12 29 C13 66 43 102 50 144
          L44 125 C30 93 10 65 10 29Z"/>
      <path fill="#382e40" d="M4 17 C4 76 39 112 44 142 C38 105 9 82 8 25Z"/>
      <path fill="#504958" stroke="#fff8ec" stroke-width="1.2"
        d="M11 60 Q11 56 14 58 L34 103 Q34 107 31 105Z"/>
      <path fill="#ffac66" d="M45 138 L50 153 49 164 47 166 49 163 47 161 49 159 47 157 49 155 47 153Z"/>
      <path fill="#fff8d8" d="M50 139 L49 158 48 162Z"/>
    </g>
  </g>`;
}

export function grabCoal(button) {
  const id = `vtc-tong-${++nextId}`;
  const tool = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  tool.classList.add("vtc-coal-tong");
  tool.setAttribute("aria-hidden", "true");
  tool.setAttribute("viewBox", "0 0 100 80.5");
  // 左右の輪郭は歯先から描く。閉じたときの歯先は炭の両端 (5, 39) と (95, 39)。
  tool.innerHTML = `<defs>
    <linearGradient id="${id}">
      <stop stop-color="#443947"/><stop offset=".18" stop-color="#bbb1bd"/>
      <stop offset=".36" stop-color="#fffafa"/><stop offset=".54" stop-color="#827c8b"/>
      <stop offset=".76" stop-color="#faf4ff"/><stop offset=".9" stop-color="#aca1b0"/>
      <stop offset="1" stop-color="#54495b"/>
    </linearGradient>
  </defs>
  <g transform="translate(50 -128)">
    ${arm(id, -1)}${arm(id, 1)}
    <g class="vtc-tong-grip">
      <path fill="url(#${id})" stroke="#251c28" stroke-width="1.7" fill-rule="evenodd"
        d="M-8 -25 H8 L9 -10 C21 4 12 15 0 20 C-12 15 -21 4 -9 -10Z M-6 0a6 6 0 1 0 12 0a6 6 0 1 0 -12 0"/>
      <circle r="7" fill="none" stroke="#fff5e8" stroke-width="1.4"/>
      <path d="M-8 -19H8 M-6 0 A6 6 0 0 1 6 0" stroke="#463b4e" stroke-width="2" fill="none"/>
    </g>
  </g>`;
  button.append(tool);
  // 開いたまま降ろす → 両側から同時に挟む → 20ms 静止して親の炭と一緒に上がる。
  tool.animate([
    { transform: "translateY(-158%)", opacity: 0 },
    { opacity: 1, offset: .24 },
    { transform: "translateY(0)", opacity: 1 },
  ], { duration: 120, easing: "cubic-bezier(.28,.05,.32,1)" });
  for (const jaw of tool.querySelectorAll(".vtc-tong-jaw")) {
    jaw.animate([{ transform: "rotate(-2.2deg)" }, { transform: "rotate(0deg)" }],
      { delay: 114, duration: 86, easing: "ease-in-out", fill: "backwards" });
  }
}
