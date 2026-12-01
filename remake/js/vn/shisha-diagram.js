// スミさんの「シーシャの仕組み」解説に合わせて段階表示する図解（Issue #1128 / #4583）。
// 台詞行の "diagram" キー（engine の showLine）から呼ぶ。段階は絶対指定なので、
// SKIP・AUTO・連打・LOAD で飛んでも、その行に対応する段階へそのまま切り替わる（重なり・取りこぼしなし）。
// #4583: 実機の形に沿った断面図（生成画像）を使い、部位名は日本語ラベルで重ねる。
// 水は煙を冷やして吸いやすくする（有害物質への効果は諸説あり）とだけ図に添え、断定しない。
import { layers } from "../core/ui.js";

const ART_SRC = new URL("../../img/ui/vn/shisha_diagram.webp", import.meta.url).href;

// 段階の順番（凡例の番号と、段階インジケータに使う）
const STEPS = [
  { id: "heat",   mark: "①", label: "炭の熱" },
  { id: "smoke",  mark: "②", label: "煙がステムを下へ" },
  { id: "bubble", mark: "③", label: "水の中で泡" },
  { id: "hose",   mark: "④", label: "ホースから口へ" },
];

let root = null; // 表示中の図（1つだけ。二重に出さない）

// 断面図の上に、流れの印と部位ラベルを重ねる。viewBox は画像と同じ 3:4。
const OVERLAY = `
<svg class="sd-overlay" viewBox="0 0 300 400" aria-hidden="true">
  <defs>
    <marker id="sd-arrow" viewBox="0 0 10 10" refX="6" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse">
      <path d="M0 0 L10 5 L0 10 z" fill="currentColor"/>
    </marker>
  </defs>

  <!-- ① 炭の熱がボウルの葉へ -->
  <g class="sd-flow sd-flow-heat" stroke="#ff6a3c" color="#ff6a3c" stroke-width="4" stroke-linecap="round">
    <line class="sd-heat-ray" x1="150" y1="28" x2="150" y2="52" marker-end="url(#sd-arrow)"/>
  </g>

  <!-- ② 煙がステム→ダウンステムを下へ -->
  <g class="sd-flow sd-flow-smoke">
    <circle class="sd-smoke-dot" cx="150" cy="55" r="5"/>
    <circle class="sd-smoke-dot d2" cx="150" cy="55" r="5"/>
    <circle class="sd-smoke-dot d3" cx="150" cy="55" r="5"/>
  </g>

  <!-- ③ 水の中で泡 -->
  <g class="sd-flow sd-flow-bubble">
    <circle class="sd-bubble b1" cx="136" cy="348" r="4"/>
    <circle class="sd-bubble b2" cx="158" cy="352" r="5"/>
    <circle class="sd-bubble b3" cx="168" cy="342" r="3"/>
    <circle class="sd-bubble b4" cx="146" cy="354" r="3"/>
  </g>

  <!-- ④ 冷えた煙がホースを通って口へ -->
  <path class="sd-flow sd-flow-hose" d="M122 168 Q70 140 54 210 Q58 290 90 335 Q160 388 248 352" fill="none" stroke="#d7d2e0" stroke-width="4" stroke-linecap="round"/>

  <!-- 部位ラベル（初見でも「どこで何が起きるか」分かるように。段階に関わらず常に表示） -->
  <g class="sd-tags">
    <line class="sd-lead" x1="176" y1="18" x2="198" y2="18"/>
    <text class="sd-tag" x="202" y="23" text-anchor="start">炭</text>
    <line class="sd-lead" x1="126" y1="36" x2="108" y2="36"/>
    <text class="sd-tag" x="104" y="41" text-anchor="end">フレーバー</text>
    <line class="sd-lead" x1="168" y1="108" x2="200" y2="108"/>
    <text class="sd-tag" x="204" y="113" text-anchor="start">ステム</text>
    <line class="sd-lead" x1="118" y1="333" x2="90" y2="333"/>
    <text class="sd-tag" x="86" y="338" text-anchor="end">水</text>
    <line class="sd-lead" x1="210" y1="355" x2="232" y2="338"/>
    <text class="sd-tag" x="236" y="343" text-anchor="start">ホース</text>
  </g>
</svg>`;

function build(host) {
  const box = document.createElement("div");
  box.className = "sd-diagram";
  box.setAttribute("aria-hidden", "true");
  const legend = STEPS.map(
    (s) => `<li class="sd-step" data-step="${s.id}"><b>${s.mark}</b><span>${s.label}</span></li>`
  ).join("");
  box.innerHTML = `
    <div class="sd-card">
      <p class="sd-title">シーシャの仕組み</p>
      <div class="sd-art">
        <img class="sd-photo" src="${ART_SRC}" alt="シーシャの断面図。炭、ボウル、ステム、水、ホース">
        ${OVERLAY}
      </div>
      <ol class="sd-legend">${legend}</ol>
      <p class="sd-note">※水は煙を冷やして、吸いやすくしている（有害物質への効果は諸説あり）</p>
    </div>`;
  host.append(box);
  return box;
}

/**
 * 図解を出す／次の段階へ進める。
 * @param {string} step  "show"（装置だけ）／"heat"/"smoke"/"bubble"/"hose"／"hide"（片付け）
 * @param {{still?: boolean, host?: Element}} opts  still=true で静止図＋段階表示（低減モーション・SKIP）
 */
export function showShishaDiagram(step, opts = {}) {
  if (step === "hide" || !step) { hideShishaDiagram(); return; }
  const host = opts.host || layers?.vn;
  if (!host) return;
  // すでに出ているときは作り直さない（連打・再入でも二重に出さない）
  if (!root || !root.isConnected) root = build(host);
  root.classList.toggle("sd-still", !!opts.still);
  root.dataset.step = step;
  const idx = STEPS.findIndex((s) => s.id === step);
  root.querySelectorAll(".sd-step").forEach((li, i) => {
    li.classList.toggle("done", idx >= 0 && i < idx);
    li.classList.toggle("active", idx >= 0 && i === idx);
  });
}

/** 図解を片付ける（会話終了・LOAD・場面転換で必ず呼ぶ） */
export function hideShishaDiagram() {
  root?.remove();
  root = null;
}
