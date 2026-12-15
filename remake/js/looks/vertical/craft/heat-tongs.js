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
    <path fill="${metal}" stroke="#231a25" stroke-width="1.9" stroke-linejoin="round" fill-rule="evenodd"
      d="M-29-8L-12-9Q-4-19 12-12C32-4 44-6 60-12Q69-15 78-12L98-6V6L78 12Q69 15 60 12C44 6 32 4 12 12Q-4 19-12 9L-29 8Z
         M-7 0a7 7 0 1 0 14 0a7 7 0 1 0-14 0"/>
    <path fill="#fff9fa" d="M-28-7L-11-8Q-5-16 9-12C36-2 45-7 63-12Q46 0 14-8Q0-15-10-6L-28-4Z"/>
    <path fill="#443949" d="M-24 8L-20-8H-16L-18 8ZM10 11Q32 0 60 11Q34 4 14 12Z"/>
    <circle r="8" fill="none" stroke="#e3d6de" stroke-width="1.3"/>
    <path d="M-8 0A8 8 0 0 1 8 0M16-8Q38 0 62-10" fill="none" stroke="#4c404d" stroke-width="1.6"/>
    <path fill="url(#${id}-tip)" stroke="#271e29" stroke-width="1.75" stroke-linejoin="round"
      d="M64-11Q66-15 73-14L143-10L199-2L200 1${"l-2.5-1.7-2.5 2.35".repeat(10)}L81 14Q71 14 68 10L71 7L71-7Z"/>
    <path fill="#fff7f6" d="M66-11Q69-14 78-13L142-9L198-2L141-7L74-10Z"/>
    <path fill="#271f2e" d="M73 9L144 1L193-1L156 4L98 12L78 13Z"/>
    <path fill="#f6e9f4" d="M70-11L101-10L86-4L74-5ZM122-9L137-8L112 4L95 5Z"/>
    <path fill="#ffba81" d="M81 13L150 6L187 2L151 8L99 13Z"/>
    <rect x="72" y="-4.2" width="74" height="8.4" rx="4.2" fill="#372b3a" stroke="#fff6fa" stroke-width="1.4"/>
    <rect x="73" y="-2.5" width="72" height="6" rx="3" fill="${front ? "#d4c4cc" : "#928491"}"/>
    <path fill="#fff8fc" d="M74 1L144-2Q146 2 141 3L78 3Q74 3 74 1Z"/> `;
}

/** 右の炭だけ右側から入る。手前の炭は角度を立てて、奥の取り頃を隠さない。 */
export function grabCoal(button, { just, final }) {
  const left = parseFloat(button.style.left);
  const side = left > 50 ? -1 : 1;
  const near = parseFloat(button.style.top) > 50;
  // 奥に炭が並ぶ配置では少し上から入り、持ち手をコンロの内側に残す。
  const [x, y, size, frontAngle, backAngle] = near ? [-35, -74, .77, 67, 42]
    : left === 50 ? [-99, 4, .81, 23, 0] : [-56, -13, .7, 34, 8];
  const mirror = side < 0 ? "translate(100 0) scale(-1 1)" : "";
  for (const front of [false, true]) {
    const jaw = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    jaw.classList.add("vtc-coal-tong");
    jaw.setAttribute("aria-hidden", "true");
    jaw.setAttribute("viewBox", "0 0 100 80.5");
    jaw.style.cssText = "position:absolute;inset:0;width:100%;height:100%;overflow:visible;pointer-events:none";
    jaw.style.zIndex = front ? "2" : "-1";
    const angle = front ? frontAngle : backAngle;
    jaw.innerHTML = `<g transform="${mirror} translate(${x} ${y}) rotate(${angle}) scale(${size} ${front ? size : -.8 * size})">${jawArt(front)}</g>`;
    if (!front) jaw.style.filter = "brightness(.75)";
    button.append(jaw);
    jaw.style.transformOrigin = `${side > 0 ? x : 100 - x}% ${y / .805}%`;
    const open = `rotate(${side * (front ? 6 : -6)}deg)`;
    jaw.animate([
      { transform: `translate(${side * (near ? -42 : -84)}%, ${near ? -97 : -42}%) ${open}`, opacity: 0 },
      { transform: open, opacity: 1, offset: .58 },
      { transform: "rotate(0deg)" },
    ], { duration: final ? 100 : just ? 95 : 85, easing: "ease-out" });
  }
}
