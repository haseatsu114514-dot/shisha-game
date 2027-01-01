// 水煙VSの演出（票が入った時の当たり・WINの星と煙・決着の炎）。#6372
// 絵は CodeManu の Free VFX asset pack（CC0）を、色数を減らして1コマずつ縦に並べた物。大きさと速さは css/versus-dot.css の .sv-fx。
import { el } from "../core/util.js";
import { imgFileUrl } from "../core/img-file.js";
import { calmFlash } from "../core/transition-kit.js";

const sheet = name => imgFileUrl("ui/versus/fx-" + name + ".webp");

/** 最初の一票から欠けずに出るよう、画面を組む時に読んでおく。 */
export function loadFx(...names) {
  if (!calmFlash()) for (const name of names) new Image().src = sheet(name);
}

/** 演出を1つ作る。一度きりの物は終わると自分で消える。「動きを減らす」「揺れ・閃光を減らす」の時は作らない。 */
export function dotFx(name, style) {
  if (calmFlash()) return null;
  const node = el("i.sv-fx", { "aria-hidden": "true", dataset: { fx: name }, style: { backgroundImage: `url("${sheet(name)}")`, ...style } });
  node.addEventListener("animationend", () => node.remove());
  return node;
}
