// 炭の上面の傾きに合わせて左手前と右奥を挟む。奥の腕は奥行きの分だけ短く見える。
let nextId = 0;
// 旧クナイ型の肩・溝・歯を縦向きに描く。輪郭の始点 (16, 165) が炭に当たる歯先。
function arm(id, near) {
  return `<g transform="scale(${near ? "-1 1" : "1 .75"})" opacity="${near ? 1 : .9}">
    <g class="vtc-tong-jaw" data-side="${near ? "near" : "far"}">
      <path fill="url(#${id}-tip)" stroke="#271e29" stroke-width="1.4" stroke-linejoin="round"
        d="M16 165${"l1 -2 -1.6 -2".repeat(10)}L2 67 Q1 60 4 56
          L5 50 Q6 30 2 10 L12 9 Q11 29 18 49 L18 53 Q20 54 20 60
          L20.3 118 L18 164Z"/>
      <path fill="url(#${id})" stroke="#231a25" stroke-width="1.2"
        d="M2 10 Q6 31 2.5 51 L5 59 H15 L19 53 Q11 33 13 10Z"/>
      <path fill="#fff9fa" d="M12 11 Q11 29 18 52 Q11 40 9 12Z"/>
      <path fill="#443949" d="M3 11 Q7 30 3 50 Q9 28 6 11Z"/>
      <path fill="#fff7f6" d="M18 55 Q20 57 19 65 L19.6 117 17.5 162 18 116 17.5 63Z"/>
      <path fill="#271f2e" d="M5 60 L13 119 17 159 12 129 4 82 3 64Z"/>
      <path fill="#f6e9f4" d="M18 58 L18 83 14 71 14 61Z M19 100 L19 113 10 92 9 78Z"/>
      <path fill="#ffba81" d="M3 67 L11 124 15 154 9.5 125 3.5 82Z"/>
      <g transform="rotate(-3.3 10.5 60)">
        <rect x="7.5" y="59" width="6" height="61" rx="3" fill="#372b3a" stroke="#fff6fa" stroke-width="1.2"/>
        <rect x="8.3" y="60" width="4.3" height="59" rx="2" fill="${near ? "#d4c4cc" : "#928491"}"/>
        <path fill="#fff8fc" d="M10 61 L12 117 Q10 120 9 116 L9 64Z"/>
      </g>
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
      <stop stop-color="#fffbff"/><stop offset=".09" stop-color="#cabccf"/>
      <stop offset=".21" stop-color="#696170"/><stop offset=".42" stop-color="#eee3ed"/>
      <stop offset=".57" stop-color="#fffafc"/><stop offset=".72" stop-color="#90838d"/>
      <stop offset=".89" stop-color="#423946"/><stop offset="1" stop-color="#fcd8c3"/>
    </linearGradient>
    <linearGradient id="${id}-handle" href="#${id}" x1="0" y1="0" x2="0" y2="1"/>
    <linearGradient id="${id}-tip" x1="1" y1="0" x2="0" y2=".22">
      <stop stop-color="#beb1c6"/><stop offset=".32" stop-color="#f9edf8"/>
      <stop offset=".53" stop-color="#6f6270"/><stop offset=".75" stop-color="#423a48"/>
      <stop offset="1" stop-color="#ffaf73"/>
    </linearGradient>
  </defs>
  <g transform="translate(50 ${gripY})">
    ${arm(id, true)}${arm(id, false)}
    <g class="vtc-tong-grip" transform="rotate(90)">
      <path fill="url(#${id}-handle)" stroke="#231a25" stroke-width="1.9" stroke-linejoin="round" fill-rule="evenodd"
        d="M-29-8L-12-9Q-4-19 12-12Q16-11 22-11Q18 0 22 11Q16 11 12 12Q-4 19-12 9L-29 8Z
           M-7 0a7 7 0 1 0 14 0a7 7 0 1 0-14 0"/>
      <path fill="#fff9fa" d="M-28-7L-11-8Q-5-16 9-12L21-10L11-9Q0-15-10-6L-28-4Z"/>
      <path fill="#443949" d="M-24 8L-20-8H-16L-18 8ZM10 11L20 6V10Z"/>
      <circle r="8" fill="none" stroke="#e3d6de" stroke-width="1.3"/>
      <path d="M-8 0A8 8 0 0 1 8 0" fill="none" stroke="#4c404d" stroke-width="1.6"/>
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
