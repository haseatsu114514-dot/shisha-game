// はじめのステンレストングを、丸穴の中心 (0,0) から先端 (200,0) へ描く。
// ひとつの持ち手から、炭を挟んで手前・奥に開く。奥側は照り返しを抑える。
let nextId = 0;
function jawArt(front) {
  const id = `vtc-tong-${++nextId}`;
  const metal = `url(#${id})`;
  return `
    <defs>
      <linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1">
        <stop stop-color="#fffbff"/><stop offset=".09" stop-color="#cabccf"/>
        <stop offset=".21" stop-color="#696170"/><stop offset=".42" stop-color="#eee3ed"/>
        <stop offset=".57" stop-color="#fffafc"/><stop offset=".72" stop-color="#90838d"/>
        <stop offset=".89" stop-color="#423946"/><stop offset="1" stop-color="#fcd8c3"/>
      </linearGradient>
      <linearGradient id="${id}-tip" x1="0" y1="0" x2=".22" y2="1">
        <stop stop-color="#beb1c6"/><stop offset=".32" stop-color="#f9edf8"/>
        <stop offset=".53" stop-color="#6f6270"/><stop offset=".75" stop-color="#423a48"/>
        <stop offset="1" stop-color="#ffaf73"/>
      </linearGradient>
    </defs>
    <g class="vtc-tong-jaw">
      <g transform="scale(1 ${front ? -1 : 1})">
        <path fill="${metal}" stroke="#231a25" stroke-width="1.9"
          d="M10-8Q35-3 60-12Q69-15 78-12L98-6V6L78 12Q69 15 60 12Q35 3 10 8Z"/>
        <path fill="#fff9fa" d="M12-7Q35-3 63-12Q42-3 12-3Z"/>
        <path fill="#443949" d="M12 7Q33 1 60 11Q38 5 12 9Z"/>
        <path fill="url(#${id}-tip)" stroke="#271e29" stroke-width="1.75" stroke-linejoin="round"
          d="M64-11Q66-15 73-14L143-10L199-2L200 1${"l-2.5-1.7-2.5 2.35".repeat(10)}L81 14Q71 14 68 10L71 7L71-7Z"/>
        <path fill="#fff7f6" d="M66-11Q69-14 78-13L142-9L198-2L141-7L74-10Z"/>
        <path fill="#271f2e" d="M73 9L144 1L193-1L156 4L98 12L78 13Z"/>
        <path fill="#f6e9f4" d="M70-11L101-10L86-4L74-5ZM122-9L137-8L112 4L95 5Z"/>
        <path fill="#ffba81" d="M81 13L150 6L187 2L151 8L99 13Z"/>
        <rect x="72" y="-4.2" width="74" height="8.4" rx="4.2" fill="#372b3a" stroke="#fff6fa" stroke-width="1.4"/>
        <rect x="73" y="-2.5" width="72" height="6" rx="3" fill="${front ? "#d4c4cc" : "#928491"}"/>
        <path fill="#fff8fc" d="M74 1L144-2Q146 2 141 3L78 3Q74 3 74 1Z"/>
      </g>
    </g>
    ${front ? `<g class="vtc-tong-grip">
      <path fill="${metal}" stroke="#231a25" stroke-width="1.9" stroke-linejoin="round" fill-rule="evenodd"
        d="M-29-8L-12-9Q-4-19 12-12L26-8V8L12 12Q-4 19-12 9L-29 8Z
           M-7 0a7 7 0 1 0 14 0a7 7 0 1 0-14 0"/>
      <path fill="#fff9fa" d="M-28-7L-11-8Q-5-16 9-12L26-7L11-9Q0-15-10-6L-28-4Z"/>
      <path fill="#443949" d="M-24 8L-20-8H-16L-18 8ZM10 11L25 5V8Z"/>
      <circle r="8" fill="none" stroke="#e3d6de" stroke-width="1.3"/>
      <path d="M-8 0A8 8 0 0 1 8 0" fill="none" stroke="#4c404d" stroke-width="1.6"/>
    </g>` : ""}`;
}

/** はじめの右手と同じ左上から差し込む。炭を挟むため、奥の腕だけ炭の絵の背面に置く。 */
export function grabCoal(button) {
  // 100 × 80.5 の炭の中心から逆算した丸穴の位置。左端では持ち手を画面内に収める。
  const reach = parseFloat(button.style.left) < 50 ? 118 : 138;
  // 奥の炭は差し込む角度を浅くして、短い画面でも上端に持ち手を隠さない。
  const tilt = parseFloat(button.style.top) < 50 ? 20 : 30;
  const rad = tilt * Math.PI / 180;
  const x = 50 - reach * Math.cos(rad), y = 40.25 - reach * Math.sin(rad);
  // 中心を少し越えた所で、両先端を炭の厚みだけ離して止める。
  const halfGap = 34, length = reach + 12;
  const size = Math.hypot(length, halfGap) / 200;
  const closed = Math.atan2(halfGap, length) * 180 / Math.PI;
  for (const front of [false, true]) {
    const layer = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    layer.classList.add("vtc-coal-tong");
    layer.setAttribute("aria-hidden", "true");
    layer.setAttribute("viewBox", "0 0 100 80.5");
    layer.style.zIndex = front ? "2" : "-1";
    layer.innerHTML = `<g transform="translate(${x} ${y}) rotate(${tilt}) scale(${size})">${jawArt(front)}</g>`;
    button.append(layer);
    // 同じ軌道で接近 → 丸穴を中心に閉じる → 親の炭と一体で持ち上がる。
    layer.animate([
      { transform: "translate(-76%, -62%)", opacity: 0 },
      { opacity: 1, offset: .36 },
      { transform: "translate(0, 0)", opacity: 1 },
    ], { duration: 105, easing: "cubic-bezier(.18,.52,.34,1)" });
    const jaw = layer.querySelector(".vtc-tong-jaw");
    const sign = front ? 1 : -1;
    jaw.style.transform = `rotate(${sign * closed}deg)`;
    jaw.animate([
      { transform: `rotate(${sign * (closed + 8)}deg)` },
      { transform: jaw.style.transform },
    ], { delay: 85, duration: 85, easing: "ease-in-out", fill: "backwards" });
  }
}
