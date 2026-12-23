// プリ機の待機画面（#6042）。さわられるまで、ロゴ・シール見本・あそびかたを動かして呼びこむ。
// 人物の写真は出さない。見本のモデルは店のクマ。絵の作り方は asset_sources/ui/purikura-attract-20261224/。
import { el } from "../core/util.js";
import { svg } from "../core/transition-kit.js";
import { itemNode } from "../core/purikura-doodle.js";

const art = (name, cls, alt = "") => el(`img.${cls}`, { src: `img/purikura/attract/${name}.svg`, alt, draggable: "false" });
const SAMPLES = ["zuttomo", "yumekawa", "saikyo", "daisuki", "age"];
const STEPS = ["背景", "撮影", "らくがき", "完成"]; // 撮り始めてからの進み具合と同じ並び
/** ロゴのまわりに貼るデコ（らくがきで使えるスタンプ）: スタンプ・横と縦（ロゴの段の%）・大きさ（px）・傾き・色 */
const DECO = [
  ["ribbon", 6, 11, 96, -16, "hot"], ["star", 95, 24, 92, 14, "yellow"], ["heart", 5, 38, 88, -14, "aqua"], ["lips", 95, 47, 84, 14, "red"],
  ["hookah", 6, 88, 112, -10, "purple"], ["crown", 94, 6, 84, 12, "yellow"], ["heart2", 94, 72, 84, 12, "hot"], ["flower", 90, 93, 76, -8, "purple"],
];
/** またたくきらめき: 横と縦（ロゴの段の%）・大きさ（px） */
const GLINTS = [[15, 5, 50], [84, 14, 40], [12, 26, 34], [98, 35, 46], [3, 60, 44], [88, 60, 34], [50, 3, 30], [80, 85, 42], [31, 47, 40], [66, 27, 34]];
const SPARK = "M50 2 C53 36 64 47 98 50 C64 53 53 64 50 98 C47 64 36 53 2 50 C36 47 47 36 50 2 Z";
const put = (cls, x, y, size, turn, i, child, viewBox) =>
  el(`i.${cls}`, { style: { left: `${x}%`, top: `${y}%`, width: `${size}px`, rotate: `${turn}deg`, "--i": String(i) } }, [svg("svg", { viewBox }, [child])]);

/** @param {{ title: string, fee?: number }} opts fee を渡したときだけ料金を出す */
export function purikuraAttract({ title, fee = 0 }) {
  return el("div.pks-intro", [
    el("div.pks-rays", { "aria-hidden": "true" }),
    el("div.pks-logo", [
      el("div.pks-logo-body", [art("logo", "pks-logo-art", "MELTY PUFF メルティプリ"), el("i.pks-logo-shine", { "aria-hidden": "true" })]),
      el("div.pks-deco", { "aria-hidden": "true" }, [
        ...DECO.map(([id, x, y, size, turn, c], i) => put("pks-deco-seal", x, y, size, turn, i, itemNode({ t: "stamp", id, x: 0, y: 0, s: 1, r: 0, c }), "-60 -60 120 120")),
        ...GLINTS.map(([x, y, size], i) => put("pks-glint", x, y, size, 0, i, svg("path", { d: SPARK, fill: "#fff" }), "0 0 100 100")),
      ]),
      el("p.pks-catch", { text: "とろけるほど盛れちゃう♡" }),
    ]),
    el("div.pks-belt", { role: "img", "aria-label": "背景とらくがきの見本" }, [
      el("p.pks-chip", { text: "背景＆らくがき見本" }),
      // 同じ並びを2つつなげて、切れ目なく流す
      el("div.pks-belt-row", [...SAMPLES, ...SAMPLES].map((id) => art(`sample-${id}`, "pks-belt-seal"))),
    ]),
    el("div.pks-howto", [
      el("p.pks-chip", { text: "あそびかた" }),
      el("ol", { "aria-label": "あそびかた" }, STEPS.map((label, i) => el("li", { style: { "--i": String(i) } }, [art(`step-${i + 1}`, "pks-howto-art"), el("b", { text: String(i + 1) }), el("span", { text: label })]))),
    ]),
    el("div.pks-call", [
      el("strong", { text: title }),
      el("span", { text: "スタートをタッチしてね♪" }),
      fee ? el("p.pks-fee", [el("small", { text: "1回" }), el("b", { text: String(fee) }), el("small", { text: "円" })]) : null,
    ]),
  ]);
}
