import { el } from "../core/util.js";
import { SE } from "../core/audio.js";
import { blendSummary } from "./blend.js";
import { improvementOf } from "../craft/advice.js";

// 最後の一枚だけ差し替える。工程中の「次へ」の札は本編のままにする。
export function showResult(cs, step, { cup, duel, again = "astra.html" } = {}) {
  const full = step === "full";
  const stats = el("div.ar-scores", { "aria-live": "polite" });
  const work = [
    ["水入れ", cs.waterResult?.score], ["配合", full ? cs.stats?.mixScore ?? cs.mixInfo?.score : null],
    ["穴あけ", cs.holes?.skipped ? null : cs.holes?.score], ["炭焼き", cs.heat?.score],
    ["蒸らし", cs.steam?.score], ["吸い出し", cs.pull?.score],
    ["調整 1", cs.careHistory[0]?.score], ["調整 2", cs.careHistory[1]?.score],
  ];
  const taste = [
    ["香り", cs.stats.aroma], ["味の濃さ", cs.stats.taste], ["煙", cs.stats.smoke],
    ["持ち", cs.stats.duration], ["安定性", cs.stats.heatStability],
    ["焦げやすさ", cs.stats.burnRisk], ["完成度", cs.stats.craftQuality],
    ["重さ", cs.stats.drawWeight],
  ];
  const tabs = ["工程の評価", "一台の特性"].map((text, index) => el("button", {
    text, onclick() { SE.click(); select(index); },
  }));
  const tip = el("p");
  function select(index) {
    tip.textContent = index && cs.leafProperties ? blendSummary(cs) : improvementOf(cs);
    tabs.forEach((tab, i) => tab.setAttribute("aria-pressed", String(i === index)));
    const rows = index ? taste : work;
    stats.replaceChildren(...rows.filter(([, value]) => Number.isFinite(value)).map(([name, value]) =>
      el("div", [name, el("i", { style: { "--score": value + "%" } }), el("b", String(Math.round(value)))])));
  }
  select(0);

  const heading = { cold: "冷え切った", burnt: "焦げた", leaf: "葉が尽きた" }[cs.failed]
    || (full ? "一台、完成。" : "練習、終了。");
  const portrait = cs.failed ? "sad" : "smile";
  const totals = full ? `総合　${cs.total.toFixed(1)}` : "練習区間のランク";
  const finish = el("section.ar-finish", [
    el("img", { src: `img/sprites/characters/hajime/chr_hajime_${portrait}.webp`, alt: "はじめ" }),
    el("div", [
      el("h1", heading),
      el("img.ar-grade", { src: `img/ui/craft-rank/rank-${cs.rank}.webp`, alt: `ランク ${cs.rank}` }),
      el("b", totals),
    ]),
  ]);
  const review = el("section.ar-review", [
    el("nav", { "aria-label": "評価の切り替え" }, tabs),
    stats, tip,
    el("a.ar-again", { text: "もう一台作る", href: again }),
    cup || duel ? el("nav.ar-switch", { "aria-label": "この一台で対戦" }, [
      cup && el("button", { text: "大会の審査", onclick: cup }),
      duel && el("button", { text: "1対1で勝負", onclick: duel }),
      el("a", { text: "タイトルへ", href: "./" }),
    ]) : el("a.ar-return", full ? { text: "タイトルへ", href: "./" } : { text: "同じ工程から遊ぶ", href: location.href }),
  ]);
  document.body.append(el("main.astra-result", { "aria-label": "制作結果" }, [finish, review]));
  if (!cs.failed) SE.twinkle();
}
