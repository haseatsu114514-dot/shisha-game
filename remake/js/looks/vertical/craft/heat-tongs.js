// 炭の真上に一本のバネ式トング。丸穴から右側だけを描き、左側は鏡映する。
let nextId = 0;
function arm(id, side) {
  return `<g transform="scale(${side} 1)">
    <g class="vtc-tong-jaw">
      <path fill="url(#${id})" stroke="#241e2e" stroke-width="1.6" stroke-linejoin="round"
        d="M3 9 Q14 10 17 20 L43 76 Q53 96 53 113 L50 148 Q49 151 43 150
          L43 147 l2 -2 -2 -2 2 -2 -2 -2 2 -2 -2 -2 2 -2 -2 -2 2 -2 -2 -2
          Q42 110 33 86 L10 28 Q8 22 2 17 Z"/>
      <path fill="#fff9ec" d="M13 15L42 76 Q55 103 51 122 L50 107 38 76 15 24Z"/>
      <path fill="#382e40" d="M7 18L17 31 35 78 43 106 34 85 12 28Z"/>
      <path fill="#504958" stroke="#fff8ec" stroke-width="1.2"
        d="M24 53 Q23 48 27 51 L43 88 Q44 93 40 91Z"/>
      <path fill="#ffac66" d="M43 109 L49 127 49 148 45 148 47 145 45 143 47 141 45 139 47 137 45 135 47 133 45 131 47 129 45 127Z"/>
      <path fill="#fff8d8" d="M51 111 L50 138 48 144Z"/>
    </g>
  </g>`;
}

export function grabCoal(button) {
  const id = `vtc-tong-${++nextId}`;
  const tool = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  tool.classList.add("vtc-coal-tong");
  tool.setAttribute("aria-hidden", "true");
  tool.setAttribute("viewBox", "0 0 100 80.5");
  // 中心線は常に炭の中央。閉じても歯の内縁は左右43ずつ離れている。
  tool.innerHTML = `<defs>
    <linearGradient id="${id}">
      <stop stop-color="#443947"/><stop offset=".18" stop-color="#bbb1bd"/>
      <stop offset=".36" stop-color="#fffafa"/><stop offset=".54" stop-color="#827c8b"/>
      <stop offset=".76" stop-color="#faf4ff"/><stop offset=".9" stop-color="#aca1b0"/>
      <stop offset="1" stop-color="#54495b"/>
    </linearGradient>
  </defs>
  <g transform="translate(50 -97)">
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
    jaw.animate([{ transform: "rotate(-6deg)" }, { transform: "rotate(0deg)" }],
      { delay: 114, duration: 86, easing: "ease-in-out", fill: "backwards" });
  }
}
