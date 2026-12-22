// A賞の限定色とB賞のマウスピース。スキンの所持と道具ごとの選択だけを保存し、機材・所持品・性能には触れない。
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

export const MOUTHPIECES = Object.freeze(Object.fromEntries(
  Object.entries(mouthpieceNames).map(([id, name]) => {
    const path = "img/mouthpieces/";
    return [id, {
      id, name, image: path + id + ".webp", home: path + "home/" + id + ".webp",
      side: path + "side/" + id + ".webp", rest: path + "rest/" + id + ".webp",
    }];
  }),
));

const allSkins = { ...TOOL_SKINS, ...MOUTHPIECES };
const knownSkin = id => typeof id === "string" && Object.hasOwn(allSkins, id);
function skinsFor(tool) {
  if (tool === "hose" || tool === "tongs") {
    // 道具専用色（tool 持ち）はその道具のカタログにだけ入れる。
    return Object.fromEntries(Object.entries(TOOL_SKINS).filter(([, skin]) => !skin.tool || skin.tool === tool));
  }
  return tool === "mouthpiece" ? MOUTHPIECES : null;
}

// 装備画面など道具別の色一覧が要る場所向け。
export function paletteSkinsFor(tool) {
  return Object.values(skinsFor(tool) ?? {});
}

export function ownsSkin(state, id) {
  return knownSkin(id) && state?.flags?._kuji_tool_skins?.unlocked?.[id] === true;
}

// 所持記録から次の特典を決める。補充や周回をまたいでも再配布しない。
function nextSkin(state, ids, catalog) {
  const id = ids?.find(key => Object.hasOwn(catalog, key) && !ownsSkin(state, key));
  return catalog[id] ?? null;
}

export function nextToolSkin(state, grade) {
  return nextSkin(state, grade.aSkins, TOOL_SKINS);
}

export function nextMouthpiece(state, grade) {
  return nextSkin(state, grade.bMouthpieces, MOUTHPIECES);
}

export function claimSkin(state, id) {
  if (!knownSkin(id) || ownsSkin(state, id)) return null;
  const skins = state.flags._kuji_tool_skins ??= { unlocked: {}, hose: null, tongs: null, mouthpiece: null };
  skins.unlocked ??= {};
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
  const skins = state.flags?._kuji_tool_skins;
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
