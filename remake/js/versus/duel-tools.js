import { imagePath } from "../core/img-file.js";
import { BOND_MOUTHPIECES, MOUTHPIECES, RIG_SKINS, TOOL_SKINS } from "../core/tool-skins.js";

// 選手紹介と水入れ・炭焼き・吸い出し・提供で同じ道具を使う。
// 台は外観だけを着せる。所持品や、性能を決めるセッションの装備IDは変えない。
const colors = {
  sumi: { tools: "amber", rig: "stand_walnut" },
  naru: { tools: "gold", rig: "gold" },
  ageha: { tools: "peach", rig: "stand_custom_melty" },
  adam: { tools: "ruby", rig: "ruby" },
  minto: { tools: "mint", rig: "lime" },
  kuraudo: { tools: "lilac", rig: "shitsuya" },
  dr_charcoal: { tools: "aurora", rig: "aurora" },
};

export function rivalTools(id) {
  if (!Object.hasOwn(colors, id)) return null;
  const { tools, rig } = colors[id];
  const skin = TOOL_SKINS[tools];
  // VSではアダムのホースを若葉色にする。台・トング・金の帯と紅玉の装飾は既存のまま。
  const hose = id === "adam"
    ? { ...skin, dark: "#22582a", base: "#63b339", light: "#d5f88e" }
    : skin;
  const tip = BOND_MOUTHPIECES[id]?.[0] ?? MOUTHPIECES.cryo;
  return {
    rig: RIG_SKINS[rig], tongs: skin, hose,
    mouthpiece: { ...tip, rest: imagePath(tip.rest) },
  };
}
