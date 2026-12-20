// A賞の限定色。色の所持と道具ごとの選択だけを保存し、機材・所持品・性能には触れない。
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

const knownSkin = id => typeof id === "string" && Object.hasOwn(TOOL_SKINS, id);
const isTool = tool => tool === "hose" || tool === "tongs";

export function ownsSkin(state, id) {
  return knownSkin(id) && state.flags?._kuji_tool_skins?.unlocked?.[id] === true;
}

// 所持色から次の特典を決める。初回の色を受け取った旧セーブも2色目から続く。
export function nextToolSkin(state, grade) {
  const id = grade.aSkins?.find(id => knownSkin(id) && !ownsSkin(state, id));
  return TOOL_SKINS[id] ?? null;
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
