// 小窓の中身の木（#5702）。縦だけの時は縦のシート（looks/vertical/sheet-mirror.js の formNodes）がこの木を直接描き、
// 横の画面の経路（?verticalOnly=0・検査用の舞台）と、木を部品として使う所（審査員の紹介など）はここで要素に組む。
// 木の1つ: { tag, cls?, test?, role?, text?, children?, dom? }
//   tag: 要素の名前。cls: クラス（空白区切り）。test: data-test。text: 文字（関数なら読んだ時の値）。
//   children: 子（木・文字。false・null・空の文字は飛ばす）。dom: 横の要素だけに付ける属性（el の attrs と同じ書き方）。
// 縦のシートだけが読む物（row・run・disabled・pressed・attrs・readOnly・value・input・open・src・check）は looks/vertical/sheet-mirror.js を見る。
import { el } from "./util.js";

export function treeDom(item) {
  if (!item) return null;
  if (typeof item === "string") return document.createTextNode(item);
  const spec = item.tag + String(item.cls || "").split(/[ .]/).filter(Boolean).map((name) => `.${name}`).join("");
  const { dataset, ...dom } = item.dom || {};
  const attrs = {
    ...(item.test || dataset ? { dataset: { ...(item.test ? { test: item.test } : {}), ...dataset } } : {}),
    ...dom,
    ...(item.role ? { role: item.role } : {}),
    ...(item.text != null ? { text: typeof item.text === "function" ? item.text() : item.text } : {}),
  };
  return el(spec, attrs, (item.children || []).filter(Boolean).map(treeDom));
}
