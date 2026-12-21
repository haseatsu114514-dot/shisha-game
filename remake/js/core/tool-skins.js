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
  if (tool === "hose" || tool === "tongs") return TOOL_SKINS;
  return tool === "mouthpiece" ? MOUTHPIECES : null;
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
  const skins = state.flags._kuji_tool_skins ??= { unlocked: {}, hose: null, tongs: null };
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
