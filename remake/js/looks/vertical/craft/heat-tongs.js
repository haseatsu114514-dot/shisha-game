// 炭の上面の傾きに合わせて左手前と右奥を挟む。奥の腕は奥行きの分だけ短く見える。
let nextId = 0;
function arm(id, near) {
  return `<g transform="scale(${near ? "-1 1" : "1 .75"})">
    <g class="vtc-tong-jaw" data-side="${near ? "near" : "far"}">
      <path fill="url(#${id})" stroke="#241e2e" stroke-width="1.5" stroke-linejoin="round"
        d="M16 165 L16 163 l2 -2 -2 -2 2 -2 -2 -2 2 -2 -2 -2
          C16 113 3 60 2 22 L3 9 Q13 10 13 24
          C13 68 25 112 22 153 L21 163 Q20 166 16 165Z"/>
      <path fill="#fff9ec" d="M10 16 Q13 18 12 32 C14 65 25 128 21 149
          C21 119 11 66 10 16Z"/>
      <path fill="#382e40" d="M3 18 C4 62 16 118 16 149 L16 121 7 24Z"/>
      <path fill="#504958" stroke="#fff8ec" stroke-width="1.2"
        d="M8 54 Q9 49 12 53 L19 112 Q18 116 16 113Z"/>
      <path fill="#ffac66" d="M17 137 L21 152 20 163 18 164 20 161 18 159 20 157 18 155 20 153 18 151Z"/>
      <path fill="#fff8d8" d="M22 136 L20 158 19 151Z"/>
    </g>
  </g>`;
}

export function grabCoal(button) {
  const id = `vtc-tong-${++nextId}`;
  const tool = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  tool.classList.add("vtc-coal-tong");
  tool.setAttribute("aria-hidden", "true");
  tool.setAttribute("viewBox", "0 0 100 80.5");
  // 各画像の上面に合わせる。フラットの歯先は (34, 46) と (66, 4.75)、キューブは13上。
  const gripY = button.dataset.shape === "cube" ? -132 : -119;
  tool.innerHTML = `<defs>
    <linearGradient id="${id}">
      <stop stop-color="#443947"/><stop offset=".18" stop-color="#bbb1bd"/>
      <stop offset=".36" stop-color="#fffafa"/><stop offset=".54" stop-color="#827c8b"/>
      <stop offset=".76" stop-color="#faf4ff"/><stop offset=".9" stop-color="#aca1b0"/>
      <stop offset="1" stop-color="#54495b"/>
    </linearGradient>
  </defs>
  <g transform="translate(50 ${gripY})">
    ${arm(id, true)}${arm(id, false)}
    <g class="vtc-tong-grip">
      <path fill="url(#${id})" stroke="#251c28" stroke-width="1.7" fill-rule="evenodd"
        d="M-8 -25 H8 L9 -10 C21 4 12 15 0 20 C-12 15 -21 4 -9 -10Z M-6 0a6 6 0 1 0 12 0a6 6 0 1 0 -12 0"/>
      <circle r="7" fill="none" stroke="#fff5e8" stroke-width="1.4"/>
      <path d="M-8 -19H8 M-6 0 A6 6 0 0 1 6 0" stroke="#463b4e" stroke-width="2" fill="none"/>
    </g>
  </g>`;
  button.append(tool);
  // ほぼ閉じて降ろす → 前後の縁を歯先で挟む → 20ms 静止して親の炭と一緒に上がる。
  tool.animate([
    { transform: "translateY(-158%)", opacity: 0 },
    { opacity: 1, offset: .24 },
    { transform: "translateY(0)", opacity: 1 },
  ], { duration: 120, easing: "cubic-bezier(.28,.05,.32,1)" });
  for (const jaw of tool.querySelectorAll(".vtc-tong-jaw")) {
    // 開くと手前は少し下、奥は少し上に投影される。閉じる間も丸穴の位置は固定する。
    const reach = jaw.dataset.side === "near" ? 1.02 : .975;
    jaw.animate([
      { transform: `scaleY(${reach}) rotate(-1deg)` },
      { transform: "scaleY(1) rotate(0deg)" },
    ], { delay: 114, duration: 86, easing: "ease-in-out", fill: "backwards" });
  }
}
