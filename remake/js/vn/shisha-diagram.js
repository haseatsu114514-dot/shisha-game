// スミさんの「シーシャの仕組み」解説に合わせて段階表示する図解（Issue #1128 / #4583）。
// 台詞行の "diagram" キー（engine の showLine）から呼ぶ。段階は絶対指定なので、
// SKIP・AUTO・連打・LOAD で飛んでも、その行に対応する段階へそのまま切り替わる（重なり・取りこぼしなし）。
// #4583: ホワイトボードに黒いマーカーの線で描いた図（2026-12-02 OpenAI の画像生成で描き直し・オーナーが黒の線画を選択）。部位名と矢印は絵の中に焼き込み、カードや凡例は重ねない。
// 水は煙を冷やして吸いやすくする（有害物質への効果は諸説あり）とだけ図に添え、断定しない。
import { layers } from "../core/ui.js";

const ART_SRC = new URL("../../img/ui/vn/shisha_diagram.webp", import.meta.url).href;

const PARTS = ["炭", "ボウル", "受け皿", "ステム", "ボトル", "水", "ホース"];

const ALT = "ホワイトボードに黒いマーカーで線だけで描いたシーシャの仕組み。蓋付きの器の中の炭の熱がボウルの葉っぱを温め、出た煙が受け皿の下のステムを通ってボトルの水をくぐり、泡になって上がる。煙は水面の上に溜まり、ボトルの口をふさぐステム下端の太い接続部の側面から、ホースへ流れる。水は煙を冷やして吸いやすくする（害への効果は諸説あり）";

let root = null; // 表示中の図（1つだけ。二重に出さない）

function build(host) {
  const box = document.createElement("div");
  box.className = "sd-diagram";
  box.setAttribute("role", "img");
  box.setAttribute("aria-label", ALT);
  const tags = PARTS.map((name) => `<li class="sd-tag">${name}</li>`).join("");
  box.innerHTML = `
    <div class="sd-art">
      <img class="sd-photo" src="${ART_SRC}" alt="${ALT}">
      <ul class="sd-parts">${tags}</ul>
    </div>`;
  host.append(box);
  return box;
}

/**
 * 図解を出す／次の段階へ進める。
 * @param {string} step  "show"（装置だけ）／"heat"/"smoke"/"bubble"/"hose"／"hide"（片付け）
 * @param {{still?: boolean, host?: Element}} opts  still=true で入退場アニメを止める（低減モーション・SKIP）
 */
export function showShishaDiagram(step, opts = {}) {
  if (step === "hide" || !step) { hideShishaDiagram(); return; }
  const host = opts.host || layers?.vn;
  if (!host) return;
  // すでに出ているときは作り直さない（連打・再入でも二重に出さない）
  if (!root || !root.isConnected) root = build(host);
  root.classList.toggle("sd-still", !!opts.still);
  root.dataset.step = step;
}

/** 図解を片付ける（会話終了・LOAD・場面転換で必ず呼ぶ） */
export function hideShishaDiagram() {
  root?.remove();
  root = null;
}
