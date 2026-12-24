// 4店の色を金の縁で留めた黒紫の象嵌。原寸60×12、中心を基準に道具の角度と幅に合わせる。
export function fourShopInlay(skin, transform) {
  if (!skin?.gems) return "";
  const stones = skin.gems.map((color, i) => `
    <g transform="translate(${i * 12 - 18})">
      <path d="M-5.5 0 0-4.8 5.5 0 0 4.8Z" fill="${color}" stroke="#ffe399" stroke-width=".85"/>
      <path d="M-4.8 0 0-4.2 4.8 0 0-1.7Z" fill="white" opacity=".74"/>
      <path d="M-4.8 0 0 4.2 4.8 0 0 1.6Z" fill="#320f53" opacity=".35"/>
    </g>`).join("");
  return `<g transform="${transform}" stroke="none" stroke-linejoin="round">
    <path d="M-30-4-26-6H26L30-4V4L26 6H-26L-30 4Z" fill="#210e34" stroke="#f8cd70" stroke-width="1.1"/>
    <path d="M-29-4-25-6H25L29-4H26L24-5H-24L-26-4Z M-29 0-26-3-25 0-26 3Z M29 0 26-3 25 0 26 3Z" fill="#fff2b3"/>
    ${stones}
  </g>`;
}

// 卓上の陰影と吸い出しの立ち絵で、同じ色の暗部・中間色・ハイライトを使う。
export function surfaceColors(skin) {
  const channels = ["R", "G", "B"].map((channel, i) => {
    const values = [skin.dark, skin.base, skin.light].map(hex => parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16) / 255);
    return `<feFunc${channel} type="table" tableValues="${values.join(" ")}"/>`;
  });
  return `<feComponentTransfer>${channels.join("")}</feComponentTransfer>`;
}

// 持ち物と景品の色見本。1本のシリコンホースを巻き、手前に銀のハンドルを寝かせる。
let hoseSerial = 0;
export function hosePreview(skin) {
  const id = "hose-metal-" + ++hoseSerial;
  const { light, base, dark } = skin || { light: "#888093", base: "#443c50", dark: "#181425" };
  const tube = "M23 30C48 3 113 -2 120 14C126 32 31 54 27 33C24 18 108 -2 124 15Q130 24 101 31";
  return `<svg viewBox="0 0 134 55" aria-hidden="true">
    <defs>
      <linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1">
        <stop stop-color="#605574"/><stop offset=".26" stop-color="#fff"/>
        <stop offset=".58" stop-color="#b7afc6"/><stop offset=".8" stop-color="#514765"/>
        <stop offset="1" stop-color="#eee9fb"/>
      </linearGradient>
    </defs>
    <g fill="none" stroke-linecap="round" stroke-linejoin="round">
      <path d="${tube}" stroke="#19102e" stroke-width="10"/>
      <path d="${tube}" stroke="${dark}" stroke-width="8"/>
      <path d="${tube}" stroke="${base}" stroke-width="6" transform="translate(0 -1)"/>
      ${skin?.gems ? `<path d="${tube}" stroke="#ffd374" stroke-width="1.25" transform="translate(0 2)"/>` : ""}
      <path d="${tube}" stroke="${light}" stroke-width="1.6" transform="translate(0 -2.4)"/>
    </g>
    <g stroke="#211734" stroke-width="1.2" fill="url(#${id})">
      <path transform="translate(24 29) rotate(-40)" d="M0 -5V5L-16 3V-3Z"/>
      <g transform="translate(101 31) rotate(-13)">
        <path d="M1 -5V5L-69 4L-74 3H-92V-3H-74L-69 -4Z"/>
        <path d="M-64 -5H-10V5H-64Z" fill="#342e43"/>
        <path d="M-61 -2H-12" stroke="#776d87" stroke-width="2"/>
        <path d="M-67 -4V4M-6 -5V5" stroke-width="3" stroke="${skin?.gems ? "#ffda74" : "#e5e2ef"}"/>
        ${fourShopInlay(skin, "translate(-37 0) scale(.92)")}
      </g>
    </g>
  </svg>`;
}
