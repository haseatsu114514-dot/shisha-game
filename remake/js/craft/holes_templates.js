// テンプレートの正本。追加時は countsを登録し、交流で解放する場合は
// unlockFlag を付ける。既存の state.flags にそのフラグが立った一台から選べる。
// 外周24穴は、心得の盤のスミさんの授業「四つ置き・混ぜ置き」（M-W2・第2章から）を習得すると開く（#2020 H）。
import { RINGS } from "./holes_logic.js";

// 保存済みの配置と照合するため、定義を調整した後も識別子は保持する。
export const LIGHT_HOLE_TEMPLATE = "outer12-middle16-inner8";

// 選ぶ札の名前は、穴の数より先に「吸いをどうするか」（feel）を大きく出す（2026-12-09 オーナー「軽くする、普通、重くするみたいに
// 初心者でもわかりやすいように」）。並びも軽い→重いの順。label は穴の数と配置（札の小さな字・結果・読み上げ）。
export const HOLE_TEMPLATES = [
  {
    id: LIGHT_HOLE_TEMPLATE, feel: "軽くする", label: "中心入り36穴",
    counts: { outer: 18, middle: 12, inner: 6 },
  },
  {
    id: "outer12-middle12", feel: "普通", label: "外周12穴＋中周12穴",
    counts: { outer: 12, middle: 12 },
  },
  {
    id: "outer24", feel: "普通・外周", label: "外周24穴",
    unlockFlag: "_hole_outer24_unlocked",
    counts: { outer: 24, middle: 0 },
  },
  {
    id: "outer12", feel: "重くする", label: "外周12穴",
    counts: { outer: 12, middle: 0 },
  },
];
/** 札・結果に出す名前（「軽くする（中心入り36穴）」）。 */
export const templateName = (template) => template?.feel ? `${template.feel}（${template.label}）` : template?.label || "";
export const DEFAULT_HOLE_TEMPLATE = "outer12-middle12";
export const availableHoleTemplates = (flags = {}, templates = HOLE_TEMPLATES) =>
  templates.filter((template) => !template.unlockFlag || flags[template.unlockFlag]);
export const ringsForTemplate = (template) => RINGS
  .map((ring) => ({ ...ring, targets: template.counts[ring.id] || 0 }))
  .filter((ring) => ring.targets > 0);
export const templateCountsLabel = (template) => RINGS
  .filter((ring) => ring.id !== "inner" || template.counts.inner)
  .map((ring) => `${ring.label}${template.counts[ring.id] || 0}`).join("・");
