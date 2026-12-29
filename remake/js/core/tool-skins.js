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

// 「月あかり」限定のガラスと金具。以前の装備と受取履歴を保つため内部IDは固定する。
export const VS_RIG = Object.freeze({
  id: "raimei", name: "宵月", tool: "rig", moonlight: true, finish: "白",
  light: "#fffef6", base: "#eee4d4", dark: "#967963",
});
export const VS_HOSE = Object.freeze({
  id: "shiden", name: "霞", tool: "hose", moonlight: true, finish: "白",
  light: "#fffef8", base: "#ede3d6", dark: "#877a7a",
});
export const VS_TONGS = Object.freeze({
  id: "issen", name: "弦", tool: "tongs", portrait: "gold", moonlight: true, finish: "白",
  light: "#fff9e7", base: "#d9ba8e", dark: "#73513e",
});
export const VS_SKINS = Object.freeze([VS_RIG, VS_HOSE, VS_TONGS]);

export const VS_BLACK_SKINS = Object.freeze(VS_SKINS.map(skin => Object.freeze({
  ...skin, id: skin.id + "_black", finish: "黒",
  light: "#777579", base: "#363539", dark: "#141419",
  ...(skin.tool === "tongs" ? { portrait: "kokugen" } : {}),
})));
export const VS_ALL_SKINS = Object.freeze([...VS_SKINS, ...VS_BLACK_SKINS]);

// 水煙VSの記念色はあいことばでのみ解放。くじの景品・収集数・撮影背景には含めない。
const vsSkins = Object.fromEntries(VS_ALL_SKINS.map(skin => [skin.id, skin]));
const vsRigSkins = Object.fromEntries(VS_ALL_SKINS.filter(skin => skin.tool === "rig").map(skin => [skin.id, skin]));
const toolColors = { ...TOOL_SKINS, ...vsSkins };

// 同じ限定色の道具は所持を共有する。黒宵は各地のラストワン賞で部位ごとに集める。
const colorSeries = [
  ["lilac", "mirage"], ["azure", "seigaiha"], ["ruby", "regalia"], ["aurora", "spectrum"],
  ["cyan", "peacock"], ["peach", "papillon"], ["lime", "bamboo"], ["gold", "eclipse"],
].map(([id, mouthpiece]) => ({ id, name: TOOL_SKINS[id].name, rig: id, hose: id, tongs: id, mouthpiece }));

export const TOOL_SERIES = Object.freeze([
  ...colorSeries,
  { id: "kokusho", name: "黒宵", rig: "shitsuya", tongs: "kokugen", hose: "koei", mouthpiece: "gensho", handle: "yoikan" },
]);

const rigScene = (name, material, accent, light = false) => ({ name, material, accent, light });

// 台の仕上げもスキンとして使える。外観IDは現物のIDと揃え、台の装備欄とは別に保存する。
const rigFinishes = [
  ["home_rig_pro", "公式", rigScene("金砂紙", "mica", "#ffd182")],
  ["stand_stainless", "ステンレス", rigScene("銀磨き", "steel", "#dff5ff", true), "ステン"],
  ["stand_walnut", "くるみ", rigScene("胡桃材", "walnut", "#efbd8d")],
  ["stand_custom", "特注", rigScene("緑青", "verdigris", "#8ed9c9")],
  ...[
    ["melty", "MELTY PUFF", rigScene("桜貝", "shell", "#ffdae7", true), "MELTY"],
    ["tosu", "橙須", rigScene("赤銅", "copper", "#ffc191")],
    ["engraved", "逢縁", rigScene("金霞", "gilt", "#f8dbac", true)],
  ].map(([finish, ...labels]) => ["stand_custom_" + finish, ...labels]),
].map(([id, name, backdrop, shortName]) => {
  const model = id === "home_rig_pro" ? "pro" : id;
  return { id, name, shortName, backdrop, model, finish: true, image: "img/ui/scene_props/shisha_home_" + model + ".webp" };
});
const seriesBackdrops = {
  shitsuya: rigScene("黒漆", "lacquer", "#f4b2a2"),
  lilac: rigScene("藤絹", "silk", "#e3cef8"),
  azure: rigScene("藍染", "indigo", "#b3cefa"),
  ruby: rigScene("紅別珍", "velvet", "#ffb8bf"),
  aurora: rigScene("青螺鈿", "nacre", "#a3e8df"),
  cyan: rigScene("青硝子", "glass", "#9de3de"),
  peach: rigScene("桜和紙", "paper", "#ffceda", true),
  lime: rigScene("若竹", "bamboo", "#ceebbd"),
  gold: rigScene("真鍮", "brass", "#fbe1a8"),
};
const seriesRigs = TOOL_SERIES.map(({ rig: id }) => {
  const model = "stand_custom_" + id;
  const name = id === "shitsuya" ? "漆夜" : TOOL_SKINS[id].name;
  return { id, name, backdrop: seriesBackdrops[id], model, image: "img/ui/served/bare_" + model + ".webp" };
});
export const RIG_SKINS = Object.freeze(Object.fromEntries(
  [...rigFinishes, ...seriesRigs].map(skin => [skin.id, skin]),
));

// 撮影背景は台のスキンと同じ所持記録を使う。単品の道具には付けない。
export function rigBackdropName(id) {
  return RIG_SKINS[id]?.backdrop?.name ?? null;
}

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
// 限定色はホース・トングと同じ報酬なので、取得時は色データを返す。
const allSkins = { ...RIG_SKINS, ...toolColors, ...allTips };
const knownSkin = id => typeof id === "string" && Object.hasOwn(allSkins, id);
function skinsFor(tool) {
  if (tool === "rig") return { ...RIG_SKINS, ...vsRigSkins };
  if (tool === "hose" || tool === "tongs") {
    // 道具専用色（tool 持ち）はその道具のカタログにだけ入れる。
    return Object.fromEntries(Object.entries(toolColors).filter(([, skin]) => !skin.tool || skin.tool === tool));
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
  const unlocked = state?.flags?._kuji_tool_skins?.unlocked;
  if (unlocked?.[id] === true) return true;
  // 旧版の白3点を受け取った時点で黒も解放する。セーブ書き換えやラムネの再配布は不要。
  if (VS_BLACK_SKINS.includes(allSkins[id])) return VS_SKINS.every(skin => unlocked?.[skin.id] === true);
  // 旧セーブでも所持している台の仕上げをすべて選べる。
  if (RIG_SKINS[id]?.finish) return !!state?.owned?.includes(id);
  // 更新前に限定台くじのラストワン賞を受け取った人も、漆夜を使える。
  if (id === "shitsuya") return !!state?.owned?.includes("ruby_straight");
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
  (skins.unlocked ??= {})[id] = true;
  return allSkins[id];
}

// 売却・周回時には現物がなくても使えるよう、所持品を参照せず外観の解放だけを記録する。
export function rememberRigFinish(flags, itemId) {
  if (RIG_SKINS[itemId]?.finish) claimSkin({ flags }, itemId);
  if (itemId === "ruby_straight") claimSkin({ flags }, "shitsuya");
}

export function equippedSkin(state, tool) {
  const catalog = skinsFor(tool);
  const id = catalog && state?.flags?._kuji_tool_skins?.[tool];
  return ownsSkin(state, id) ? catalog[id] ?? null : null;
}

// 本編の標準表示はステンレス台。着せ替えの選択・所持判定や性能を決める装備IDとは分ける。
export function rigAppearance(state) {
  return equippedSkin(state, "rig") ?? RIG_SKINS.stand_stainless;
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

// シリーズは既存の見た目の組み合わせ。所持・装備の記録は道具ごとにだけ持つ。
export function seriesParts(state, series) {
  const tools = ["rig", "tongs", "hose", "mouthpiece"];
  if (series.handle) tools.push("handle");
  return tools.map(tool => {
    const id = series[tool];
    const skin = tool === "handle" ? HANDLE_SKINS[id] : skinsFor(tool)[id];
    const current = tool === "handle" ? equippedHandleSkin(state) : equippedSkin(state, tool);
    return { tool, skin, owned: ownsAnySkin(state, id), equipped: current === skin };
  });
}

export function equipSeries(state, id) {
  const series = TOOL_SERIES.find(entry => entry.id === id);
  if (!series) return false;
  // 未入手の部位やシリーズ外の部位は、別のシリーズや交流の贈り物を着けていても維持する。
  const parts = seriesParts(state, series).filter(part => part.owned);
  if (parts.length < 2 || parts.every(part => part.equipped)) return false;
  for (const { tool, skin } of parts) {
    if (tool === "handle") equipHandleSkin(state, skin.id);
    else equipSkin(state, tool, skin.id);
  }
  return true;
}
