// A賞の限定色。色の所持と道具ごとの選択だけを保存し、機材・所持品・性能には触れない。
export const TOOL_SKINS = Object.freeze({
  lilac: { id: "lilac", name: "夜藤", light: "#ead9ff", base: "#a571ef", dark: "#502690" },
  mint:  { id: "mint",  name: "柚葉", light: "#c4ffe3", base: "#2ed7a3", dark: "#056652" },
  azure: { id: "azure", name: "宵藍", light: "#beefff", base: "#328bfa", dark: "#163c9b" },
  gold:  { id: "gold",  name: "砂金", light: "#fff6bc", base: "#ffbc39", dark: "#a05810" },
  ruby:  { id: "ruby",  name: "紅玉", light: "#ffd4dc", base: "#f53d62", dark: "#891033" },
});

const knownSkin = id => typeof id === "string" && Object.hasOwn(TOOL_SKINS, id);
const isTool = tool => tool === "hose" || tool === "tongs";

export function ownsSkin(state, id) {
  return knownSkin(id) && state.flags?._kuji_tool_skins?.unlocked?.[id] === true;
}

export function claimSkin(state, id) {
  if (!knownSkin(id) || ownsSkin(state, id)) return null;
  const skins = state.flags._kuji_tool_skins ??= { unlocked: {}, hose: null, tongs: null };
  skins.unlocked[id] = true;
  return TOOL_SKINS[id];
}

export function equippedSkin(state, tool) {
  const id = isTool(tool) && state?.flags?._kuji_tool_skins?.[tool];
  return ownsSkin(state, id) ? TOOL_SKINS[id] : null;
}

export function equipSkin(state, tool, id) {
  if (!isTool(tool) || (id !== null && !ownsSkin(state, id))) return false;
  const skins = state.flags?._kuji_tool_skins;
  if (skins) skins[tool] = id;
  return true;
}
