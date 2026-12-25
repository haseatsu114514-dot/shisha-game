// 造形のある道具は専用の原画、それ以外は標準の形にくじの3色を当てる。
const models = new Set(["lilac", "peach", "mint", "orange", "azure", "lime", "cyan", "gold", "ruby", "aurora", "kokugen", "koei"]);
export const toolTint = skin => skin && !models.has(skin.id) ? skin : null;

// 卓上の陰影と吸い出しの立ち絵で、同じ色の暗部・中間色・ハイライトを使う。
export function surfaceColors(skin) {
  const channels = ["R", "G", "B"].map((channel, i) => {
    const values = [skin.dark, skin.base, skin.light].map(hex => parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16) / 255);
    return `<feFunc${channel} type="table" tableValues="${values.join(" ")}"/>`;
  });
  return `<feComponentTransfer>${channels.join("")}</feComponentTransfer>`;
}

let serial = 0;
export function toolImage(src, width, height, tint, originalSize = false) {
  const id = "tool-paint-" + ++serial;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${originalSize ? width : "100%"}" height="${originalSize ? height : "100%"}" aria-hidden="true">
    ${tint ? `<defs><filter id="${id}" color-interpolation-filters="sRGB">${surfaceColors(tint)}</filter></defs>` : ""}
    <image href="${src}" width="${width}" height="${height}" ${tint ? `filter="url(#${id})"` : ""}/>
  </svg>`;
}
