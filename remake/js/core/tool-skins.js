// くじの限定色とマウスピース、交流の贈り物。スキンの所持と道具ごとの選択だけを保存し、機材・所持品・性能には触れない。
export const TOOL_SKINS = Object.freeze({
  lilac: { id: "lilac", name: "夜藤", light: "#ead9ff", base: "#a571ef", dark: "#502690" },
  peach: { id: "peach", name: "白桃", light: "#fff1ed", base: "#ff9db9", dark: "#b74675" },
  mint:  { id: "mint",  name: "柚葉", light: "#c4ffe3", base: "#2ed7a3", dark: "#056652" },
  orange: { id: "orange", name: "蜜柑", light: "#ffe4ad", base: "#ff8026", dark: "#ad3110" },
  azure: { id: "azure", name: "宵藍", light: "#beefff", base: "#328bfa", dark: "#163c9b" },
  lime:  { id: "lime",  name: "若草", light: "#f7ffc0", base: "#b5e940", dark: "#487718" },
  gold:  { id: "gold",  name: "砂金", light: "#fff6bc", base: "#ffbc39", dark: "#a05810" },
  cyan:  { id: "cyan",  name: "孔雀", light: "#b5fcff", base: "#04bcd8", dark: "#084567" },
  ruby:  { id: "ruby",  name: "紅玉", light: "#ffd4dc", base: "#f53d62", dark: "#891033" },
  aurora: { id: "aurora", name: "極光", light: "#9effeb", base: "#8789ff", dark: "#88239d" },
  celadon: { id: "celadon", name: "青竹", light: "#bfffe1", base: "#21b486", dark: "#13513d" },
  amber: { id: "amber", name: "琥珀", light: "#ffdd8c", base: "#d98221", dark: "#733509" },
  petal: { id: "petal", name: "花霞", light: "#ffedf9", base: "#d48acc", dark: "#743e83" },
  // A賞の2点セット。1色を解放するとホースとトングで別々に選べる。
  cream_soda: { id: "cream_soda", name: "クリームソーダ", light: "#f7fff0", base: "#53dfcf", dark: "#167692" },
  roasted_tea: { id: "roasted_tea", name: "ほうじ茶", light: "#ffdb9c", base: "#a9633e", dark: "#492527" },
  gentian: { id: "gentian", name: "竜胆", light: "#e2e2ff", base: "#6552d0", dark: "#2c226d" },
  sencha: { id: "sencha", name: "煎茶", light: "#cfe77e", base: "#589533", dark: "#224128" },
  neon: { id: "neon", name: "ネオンピンク", light: "#ffdfed", base: "#ff378f", dark: "#8b185f" },
  asagi: { id: "asagi", name: "浅葱", light: "#b9fcff", base: "#168ba3", dark: "#163653" },
  lapis: { id: "lapis", name: "瑠璃金", light: "#ffd676", base: "#293ebb", dark: "#171543" },
  // C賞の単品は、指定された道具だけに使える。
  rosewood: { id: "rosewood", name: "薔薇木", tool: "hose", light: "#ffbfaf", base: "#a54546", dark: "#501f2a" },
  brass: { id: "brass", name: "真鍮", tool: "tongs", light: "#fff9ce", base: "#c9a65d", dark: "#6a4922" },
  iceblue: { id: "iceblue", name: "氷空", tool: "hose", light: "#ecfcff", base: "#92d8f6", dark: "#497aab" },
  moss: { id: "moss", name: "苔庭", tool: "hose", light: "#d8edab", base: "#7d9846", dark: "#384a22" },
  copper: { id: "copper", name: "赤銅", tool: "tongs", light: "#ffcfab", base: "#c57047", dark: "#672e21" },
  indigo: { id: "indigo", name: "紺青", tool: "hose", light: "#889fdf", base: "#323d87", dark: "#121b40" },
  titanium: { id: "titanium", name: "紫電", tool: "tongs", light: "#9cfff1", base: "#637af1", dark: "#6b288c" },
  orchid: { id: "orchid", name: "蘭紅", tool: "tongs", light: "#ffc8e7", base: "#cc367f", dark: "#5e113d" },
  terracotta: { id: "terracotta", name: "赤土", tool: "hose", light: "#ffd899", base: "#d56035", dark: "#723128" },
  moonstone: { id: "moonstone", name: "月白", tool: "tongs", light: "#ffffff", base: "#cce5f6", dark: "#7091b5" },
  // ラストワン限定（NIGHTSIDE「黒宵」）。tool を持つ色はその道具専用で、他方には着けられない。
  kokugen: { id: "kokugen", name: "黒弦", tool: "tongs", light: "#77747b", base: "#29272d", dark: "#0e0d11" },
  koei: { id: "koei", name: "鋼影", tool: "hose", light: "#626d78", base: "#20262d", dark: "#090d12" },
});

const mouthpieceNames = {
  lagoon: "潮のリボン",
  soda: "桃色ソーダ",
  citron: "柚子しぼり",
  mirage: "夢の鉱脈",
  taffy: "苺ミルク",
  knurl: "黒鉄の綾",
  cryo: "氷結炉",
  turbine: "紅の旋風",
  torque: "黄蜂",
  spectrum: "陽炎",
  seigaiha: "波千鳥",
  bamboo: "若竹",
  maple: "紅葉狩り",
  kintsugi: "翡翠の金継ぎ",
  raden: "螺鈿万華鏡",
  peacock: "孔雀の宮",
  snowbloom: "雪華",
  regalia: "紅の王冠",
  papillon: "花蝶",
  eclipse: "黒陽",
  gensho: "玄晶",
};

function mouthpiece(id, name, from = null) {
  const path = "img/mouthpieces/";
  return {
    id, name, from, image: path + id + ".webp", home: path + "home/" + id + ".webp",
    side: path + "side/" + id + ".webp", rest: path + "rest/" + id + ".webp",
  };
}

// くじの20柄とラストワン限定の玄晶。交流の贈り物は別に管理する。
export const MOUTHPIECES = Object.freeze(Object.fromEntries(
  Object.entries(mouthpieceNames).map(([id, name]) => [id, mouthpiece(id, name)]),
));

// 交流の贈り物は、オーナー選定（2026-12-21・#5922）で採用された一本だけを登録する。
// スミさん・アダム・つむぎ・洞吹・サメちゃんは作り直し候補から 2026-12-22 に採用が決まった（#5931）。
// 全19人の採用が揃い、作り直し待ちはいない。
const bondNames = {
  sumi: [["b", "店の灯り"]],
  adam: [["a", "双子の林檎"]],
  tsumugi: [["a", "棘の薔薇"]],
  ayatori: [["a", "法螺貝の笛"]],
  samechan: [["a", "コロンブレ"]],
  naru: [["b", "銀の泡立て器"]],
  minto: [["a", "小悪魔の翼"]],
  rio: [["a", "魔女の小瓶"]],
  kumicho: [["a", "兄弟の盃"]],
  kuraudo: [["a", "月下の十字"]],
  ageha: [["a", "くまグミペア"]],
  mashiro: [["a", "星読みポット"]],
  noor: [["a", "砂丘の夕日"]],
  steve: [["a", "十分の針"]],
  volk: [["a", "極夜の温度"]],
  master_hookah: [["b", "旅の茶壺"]],
  da_silva: [["a", "晴天フェスタ"]],
  sheikh: [["a", "白金の宮"]],
  hiyori: [["a", "桃のまどろみ"]],
};

export const BOND_MOUTHPIECES = Object.freeze(Object.fromEntries(
  Object.entries(bondNames).map(([from, tips]) => [from,
    tips.map(([suffix, name]) => mouthpiece(`bond_${from}_${suffix}`, name, from)),
  ]),
));

const allTips = { ...MOUTHPIECES };
for (const pair of Object.values(BOND_MOUTHPIECES)) {
  for (const tip of pair) allTips[tip.id] = tip;
}
const allSkins = { ...TOOL_SKINS, ...allTips };
const knownSkin = id => typeof id === "string" && Object.hasOwn(allSkins, id);
function skinsFor(tool) {
  if (tool === "hose" || tool === "tongs") {
    // 道具専用色（tool 持ち）はその道具のカタログにだけ入れる。
    return Object.fromEntries(Object.entries(TOOL_SKINS).filter(([, skin]) => !skin.tool || skin.tool === tool));
  }
  return tool === "mouthpiece" ? allTips : null;
}

// 装備画面など道具別の色一覧が要る場所向け。
export function paletteSkinsFor(tool) {
  return Object.values(skinsFor(tool) ?? {});
}

const legacyId = from => from === "kuraudo" ? "rei" : from === "ayatori" ? "saku" : from;

export function ownsSkin(state, id) {
  if (!knownSkin(id)) return false;
  if (state?.flags?._kuji_tool_skins?.unlocked?.[id] === true) return true;
  // 以前の贈り物を受け取った人も使える。所持中・装備中のハガルはそのまま。
  const from = allSkins[id].from;
  if (!from) return false;
  return !!state?.owned?.includes(`suyaki_${legacyId(from)}`);
}

/** 締めくくりの贈り物を受け取ったか（採用スキンの所持、または以前の専用ハガル所持）。 */
export function ownsBondGift(state, from) {
  return ownsBondPair(state, from) || !!state?.owned?.includes(`suyaki_${legacyId(from)}`);
}

// 所持記録から次の特典を決める。補充や周回をまたいでも再配布しない。
function nextSkin(state, ids, catalog) {
  const id = ids?.find(key => Object.hasOwn(catalog, key) && !ownsSkin(state, key));
  return catalog[id] ?? null;
}

export function nextToolSkin(state, grade) {
  return nextSkin(state, grade.aSkins, TOOL_SKINS);
}

export function ownsBondPair(state, from) {
  return !!BOND_MOUTHPIECES[from]?.every(tip => ownsSkin(state, tip.id));
}

function skinInventory(state) {
  return state.flags._kuji_tool_skins ??= { unlocked: {}, hose: null, tongs: null };
}

export function claimSkin(state, id) {
  if (!knownSkin(id) || ownsSkin(state, id)) return null;
  const skins = skinInventory(state);
  skins.unlocked[id] = true;
  return allSkins[id];
}

export function equippedSkin(state, tool) {
  const catalog = skinsFor(tool);
  const id = catalog && state?.flags?._kuji_tool_skins?.[tool];
  return ownsSkin(state, id) ? catalog[id] ?? null : null;
}

export function equipSkin(state, tool, id) {
  const catalog = skinsFor(tool);
  if (!catalog || (id !== null && (!ownsSkin(state, id) || !Object.hasOwn(catalog, id)))) return false;
  const skins = id ? skinInventory(state) : state.flags?._kuji_tool_skins;
  if (skins) skins[tool] = id;
  return true;
}

// ハンドルはホース絵に焼き込まれているため独立カテゴリとし、保存領域も _kuji_tool_skins と分ける。
// 標準ハンドルはカタログ外（equipped が null）で常時使える。
export const HANDLE_SKINS = Object.freeze({
  yoikan: { id: "yoikan", name: "宵環", image: "img/handles/yoikan.webp", desk: "img/handles/yoikan_desk.webp" },
});

export function ownsHandleSkin(state, id) {
  return Object.hasOwn(HANDLE_SKINS, id ?? "") && state?.flags?._kuji_handle_skin?.unlocked?.[id] === true;
}

export function claimHandleSkin(state, id) {
  if (!Object.hasOwn(HANDLE_SKINS, id ?? "") || ownsHandleSkin(state, id)) return null;
  const skins = state.flags._kuji_handle_skin ??= { unlocked: {}, equipped: null };
  skins.unlocked[id] = true;
  return HANDLE_SKINS[id];
}

export function equippedHandleSkin(state) {
  const id = state?.flags?._kuji_handle_skin?.equipped;
  return ownsHandleSkin(state, id) ? HANDLE_SKINS[id] : null;
}

export function equipHandleSkin(state, id) {
  if (id !== null && !ownsHandleSkin(state, id)) return false;
  const skins = state.flags?._kuji_handle_skin;
  if (skins) skins.equipped = id;
  return true;
}

// ラストワン付与など、カテゴリをまたいで扱う場所向け。
export function ownsAnySkin(state, id) {
  return ownsSkin(state, id) || ownsHandleSkin(state, id);
}

export function claimAnySkin(state, id) {
  return Object.hasOwn(HANDLE_SKINS, id ?? "") ? claimHandleSkin(state, id) : claimSkin(state, id);
}
