// プリ機の待機画面（#6042）。さわられるまで、機種ロゴ・シール見本・あそびかたを動かして呼びこむ。
// 人物の写真は出さない。見本のモデルは店のソファのクマ。原画と作り方は asset_sources/ui/purikura-attract-20261224/。
import { el } from "../core/util.js";
import { svg } from "../core/transition-kit.js";
import { preload } from "../core/data.js";

const file = (name) => `img/purikura/attract/${name}.webp`;
const art = (name, cls, alt = "") => el(`img.${cls}`, { src: file(name), alt, draggable: "false" });
/** 見本のプリント（背景はゲームで選べる柄）と、角に貼るシール */
const SAMPLES = [["zuttomo", "aura"], ["mokumoku", "ribbon"], ["kyun", "lips"], ["saikyo", "tiara"], ["pokapoka", "butterfly"], ["daisuki", "bow"]];
const STEPS = ["背景", "撮影", "らくがき", "完成"]; // 撮り始めてからの進み具合と同じ並び
/** ロゴのまわりに貼るシール: 絵・横と縦（ロゴの段の%）・大きさ（px）・傾き */
const SEALS = [["ball", 8, 0, 104, 0], ["butterfly", 93, 10, 116, 14], ["hearts", 5, 44, 92, -12], ["charm", 96, 56, 42, 0], ["star", 96, 56, 92, 12]];
/** またたくきらめき: 横と縦（ロゴの絵の%。ふちの石と、宝石・字のつやの上）・大きさ（px） */
const GLINTS = [[15, 21, 48], [81, 9, 44], [6, 39, 36], [96, 48, 50], [31, 77, 42], [82, 90, 46], [49, 3, 36], [55, 47, 40], [56, 20, 30], [69, 50, 32]];
const SPARK = "M50 2 C53 36 64 47 98 50 C64 53 53 64 50 98 C47 64 36 53 2 50 C36 47 47 36 50 2 Z";
const at = (x, y, size, turn, i) => ({ left: `${x}%`, top: `${y}%`, width: `${size}px`, rotate: `${turn}deg`, "--i": String(i) });

/** 待機画面の書体と絵を先に読んでおく（始まる前の会話の間に呼ぶ） */
export function preloadPurikuraAttract() {
  document.fonts?.load('400 40px "Purikura Pop"', "スタート").catch(() => {});
  const names = ["logo", "leopard", "start-long", "start-short", ...SAMPLES.flatMap(([id, seal]) => [`sample-${id}`, `seal-${seal}`]),
    ...SEALS.map(([id]) => `seal-${id}`), "seal-hand", "seal-badge", ...STEPS.map((_, i) => `step-${i + 1}`)];
  return preload([...new Set(names)].map(file), 0);
}

/** @param {{ title: string, fee?: number }} opts fee を渡したときだけ料金を出す */
export function purikuraAttract({ title, fee = 0 }) {
  return el("div.pks-intro", [
    el("div.pks-logo", [
      el("div.pks-logo-body", [art("logo", "pks-logo-art", "MELTY PUFF メルティプリ"), el("i.pks-logo-shine", { "aria-hidden": "true" }),
        el("div.pks-deco", { "aria-hidden": "true" }, GLINTS.map(([x, y, size], i) => el("i.pks-glint", { style: at(x, y, size, 0, i) }, [svg("svg", { viewBox: "0 0 100 100" }, [svg("path", { d: SPARK, fill: "#fff" })])]))),
        el("p.pks-puff.pks-catch", { text: "とろけるほど盛れちゃう♡" })]),
      el("div.pks-deco", { "aria-hidden": "true" }, SEALS.map(([id, x, y, size, turn], i) => el(`i.pks-seal.pks-seal-${id}`, { style: at(x, y, size, turn, i) }, [art(`seal-${id}`, "pks-seal-art")]))),
    ]),
    el("div.pks-samples", [
      el("p.pks-chip", { text: "背景＆らくがき見本" }),
      // 同じ並びを2つつなげて、切れ目なく流す
      el("div.pks-belt", { role: "img", "aria-label": "背景とらくがきの見本" }, [
        el("div.pks-belt-row", [...SAMPLES, ...SAMPLES].map(([id, seal]) => el("div.pks-sample", [art(`sample-${id}`, "pks-sample-art"), art(`seal-${seal}`, "pks-sample-seal")]))),
      ]),
    ]),
    el("div.pks-howto", [
      el("p.pks-chip", { text: "あそびかた" }),
      el("ol", { "aria-label": "あそびかた" }, STEPS.map((label, i) => el("li", { style: { "--i": String(i) } }, [art(`step-${i + 1}`, "pks-howto-art"), el("b", { text: String(i + 1) }), el("span", { text: label })]))),
    ]),
    el("div.pks-call", [
      el("strong", { text: title }),
      el("span.pks-puff", { text: fee ? "受け取り時に1回精算♪" : "スタートをタッチしてね♪" }),
      fee ? el("p.pks-fee", [el("small", { text: "1回" }), el("b", { text: String(fee) }), el("small", { text: "円" })]) : null,
    ]),
  ]);
}
