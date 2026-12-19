// ハガルと熱管理器の組み合わせ。個々の容量や熱特性は各機材の定義を使う。
const STYLES = new Map(Object.entries({
  phunnel: {
    bowl: "hagal_80beat", hms: "tanukish_lid", bowlName: "ファンネル", hmsName: "保温系",
    name: "安定・保温", hint: "熱が冷めにくく、調整で温度がぶれにくい",
    heat: { coolingRate: .74, wobbleRate: .87 },
  },
  straight: {
    bowl: "suyaki_hagal", hms: "amaburst_hms", bowlName: "ストレート", hmsName: "直熱系",
    name: "高火力", hint: "蒸らしと一口で熱が入りやすい",
    heat: { steamRate: 1.22, pullRate: 1.16, coolingRate: 1.06 },
  },
  silicone: {
    bowl: "silicone_bowl", hms: "lotos_hagal", bowlName: "シリコン", hmsName: "安定系",
    name: "堅実", hint: "急な温度変化を抑える。熱はゆっくり入る",
    heat: { wobbleRate: .84 },
  },
}));

export const EQUIPMENT_STYLES = Object.freeze([...STYLES.values()]);

const FINISHES = new Map(Object.entries({
  midnight: "saturate(.5) hue-rotate(30deg) brightness(.83)",
  glaze: "sepia(.52) saturate(1.3) hue-rotate(98deg)",
  gold: "sepia(.8) saturate(1.4) brightness(1.12)",
  blue: "sepia(.5) saturate(1.8) hue-rotate(165deg)",
  silver: "saturate(0) brightness(1.18)",
  indigo: "sepia(.6) saturate(1.7) hue-rotate(175deg) brightness(.82)",
  wine: "grayscale(1) sepia(1) saturate(3) hue-rotate(-55deg) brightness(.7) contrast(1.05)",
  green: "sepia(.56) saturate(1.4) hue-rotate(78deg)",
  brick: "saturate(1.2) brightness(1.2)",
  amber: "grayscale(1) sepia(1) saturate(4.1) hue-rotate(-14deg) brightness(1.07)",
  frost: "grayscale(1) sepia(.84) saturate(3) hue-rotate(151deg) brightness(1.85)",
  vermilion: "sepia(1) saturate(5) hue-rotate(-34deg) brightness(.96)",
  moon: "grayscale(1) sepia(.56) saturate(2.3) hue-rotate(182deg) brightness(1.45)",
  crown: "grayscale(1) sepia(1) saturate(2.6) brightness(1.05) contrast(1.08)",
  obsidian: "grayscale(1) sepia(.56) saturate(2.5) hue-rotate(215deg) brightness(.68) contrast(1.12)",
  celadon: "grayscale(1) sepia(.65) saturate(2.1) hue-rotate(101deg) brightness(1.32)",
  aurora: "grayscale(1) sepia(.76) saturate(2.2) hue-rotate(127deg) brightness(1.04)",
  gift: "sepia(.35) saturate(.78) brightness(1.08)",
}));

export const equipmentStyle = item => STYLES.get(item?.family);
export const equipmentBaseArt = item => equipmentStyle(item)?.[item.type] || item?.id;
export const equipmentFinish = item => FINISHES.get(item?.finish);
export const equipmentFamilyName = item => equipmentStyle(item)?.[item.type + "Name"];

// 提供と家シーシャの完成品は銘ごとの造形・刻印・炭の色を残す。
// 同じ素焼きの器を贈り主ごとに仕上げたものだけ、基本の絵に色を重ねる。
export function mountedEquipmentArt(item, hms) {
  if (item.type !== "bowl") return { art: item.id, filter: "" };
  const gift = item.id.startsWith("suyaki_") && item.id !== "suyaki_hagal";
  const bowl = gift ? "suyaki_hagal" : item.id;
  // シリコンは直置き。器の縁を覆うリッドには、首元で折り返したアルミを使う。
  const deep = equipmentBaseArt(item) !== "silicone_bowl" && equipmentBaseArt(hms) === "tanukish_lid";
  return { art: deep ? bowl + "-deep" : bowl, filter: gift ? equipmentFinish(item) || "" : "" };
}

// bowls.py と同じく80beatは口縁を基準にヒーマネと炭を一緒に縮める。
// 一辺20cmの画像の中心（皿から7cm）と接地面（9.145cm）のずれを補正する。
export function mountedHmsFit(bowl) {
  if (bowl !== "hagal_80beat") return { scale: 1, rise: 0 };
  const scale = .84;
  return { scale, rise: 1.3 + (9.145 - 7) * (1 - scale) };
}

export function matchingEquipmentStyle(bowl, hms) {
  if (bowl?.family === hms?.family) return equipmentStyle(bowl);
}
