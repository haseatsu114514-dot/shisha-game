// 心得の盤のはじめての案内（2026-11-02 オーナー「チュートリアルは誰の解説とかでもなく説明したい。ちょっと複雑な機能なので
// わかりやすく説明したい。あと最初は少し多めにもらえて振っていく体験もさせてあげたい」）。
// - キャラの台詞ではなく、盤の画面の部品を一つずつ光らせて短い文で説明する。
// - はじめて盤で灯せる時に、最初の火種（STARTER_HIDANE）を渡し、実際に1マス選んで「灯す」まで手を動かしてもらう。
// - 「説明を閉じる」でいつでも飛ばせる。済んだら二度と出さない（くわしい決まりは「？」の見方）。
// 縦では案内の文・操作と待っている手順を渡す。従来の舞台では部品の位置も見る。

import { giveColored } from "../core/growth.js";
import { STARTER_HIDANE, STARTER_FLAG } from "../core/growth-starter.js";
export { STARTER_HIDANE, STARTER_FLAG } from "../core/growth-starter.js";
export const TUTORIAL_FLAG = "_board_tutorial_done";

// 検査用: 盤を開く他の検査で火種の数と操作を変えないよう、browser の support.mjs が既定で "off" にする。
// 案内そのものの検査（board_tutorial.mjs）だけが外す。遊ぶ時は使わない。
const SWITCH_KEY = "suien_board_tutorial";
const switchedOff = () => { try { return globalThis.localStorage?.getItem(SWITCH_KEY) === "off"; } catch { return false; } };

/** 最初の火種をまだ渡していないか（観音堂などで、火種が0でも初回だけは盤を開ける）。 */
export const starterPending = (s) => !switchedOff() && !!s?.flags && !s.flags[STARTER_FLAG];

/**
 * 最初の火種を一度だけ渡す。手元の火種が STARTER_HIDANE になるまでの差だけ火種を渡す（もう持っていれば0。SBD153）。
 * 戻り値＝渡した数（渡し済み・足りている・上限なら0）。
 */
export function grantStarterHidane(s, growth) {
  if (!starterPending(s) || !growth?.hidane) return 0;
  const held = Object.values(growth.hidane).reduce((n, v) => n + (Number.isFinite(v) && v > 0 ? v : 0), 0);
  const given = giveColored(growth, "any", Math.max(0, STARTER_HIDANE - held)).n;
  growth.starterAccounted = true;
  s.flags[STARTER_FLAG] = true;
  return given;
}
export const tutorialPending = (s) => !switchedOff() && !!s?.flags && !s.flags[TUTORIAL_FLAG];

/**
 * 案内の手順。target は光らせる部品（無ければ盤の全体）、wait は「次へ」の代わりに待つ操作（満たすと自動で次へ）、
 * place: "above" は吹き出しを部品の上に出す（下にある紋などを隠さないため）。文は1行ずつ、全角24字前後まで。
 */
export const TUTORIAL_STEPS = Object.freeze([
  { id: "intro", title: "育成", target: '[data-test="board-viewport"]',
    text: ["これまでの一服を振り返ろう。", "「内省」では、心得の盤を育てられる。", "レベルが上がると、火種がたまる。"] },
  // 財布は粒の絵と数だけ（SBD116）。どの粒が何かをここで伝える。
  // 火種はふつうのマスだけ、色の火はひし形の色のマスだけ（SBD169。火種で色のマスを灯せるのは受け取りが上限に届いた後だけ。core/growth-board.js の paymentFor）。
  // 上限の時は CAPPED_WHITE_LINE に替える（#1801 U5）
  { id: "wallet", title: "火種", target: '[data-test="board-wallet"]',
    text: ["白い粒は、ふつうの「火種」。", `はじめての今回は、火種を${STARTER_HIDANE}つ渡しておく。`, "火種は、ひし形のマスを除き、どの盤のマスにも使える。", "色つきの火は、ひし形の色のマスだけに使う。"] },
  { id: "tabs", title: "3枚の盤", target: ".gb-tabs",
    text: ["盤は「才能」「感覚」「理論」の3枚。", "ここで切り替える。どの盤から灯してもいい。"] },
  { id: "kinds", title: "マスの形", target: '[data-test="board-viewport"]', place: "above",
    text: ["丸の中の絵が伸びる力を表す。六角の枠はスキル。", "顔の札は、その人から教わるスキル。条件は札を選ぶと出る。", "ひし形の枠に角炭があるのが色のマス。色の火で灯すと先が開く。"] },
  { id: "pick", title: "灯せるマス", target: ".gb-node.s-available", wait: "selected", place: "above",
    text: ["金の輪がついたマスは今灯せる。", "まずは中央の火の隣を選ぼう。"] },
  // 灯すとその場で確定する（仮置きと「決定」は無い。SBD168）
  { id: "light", title: "灯す", target: ".gb-light", wait: "lit",
    text: ["このマスで伸びる力は、効果に表示される。", "「灯す」を押そう。"] },
  { id: "more", title: "続けて灯す", target: '[data-test="board-viewport"]',
    text: ["これで、ひとつ心得が身についた。", "太い光の道と✓が灯した印だ。", "ほかのマスも、続けて灯せる。"] },
  { id: "side", title: "効果のパネル", target: '[data-test="board-preview"]',
    text: ["マスを選ぶと、効果が表示される。", "選ぶだけなら、火種は減らない。"] },
  { id: "help", title: "絵つきの見方", target: '[data-test="board-help"]',
    text: ["マスの印や火種のもらい方は「？」で確認できる。", "次からは地図のメニューにある「心得の盤」でも、", "時間や体力を使わずに灯せる。"] },
]);
/** 火種の受け取りが上限に届いた後の「火種」の行（その時は火種で色のマスも灯せる） */
export const CAPPED_WHITE_LINE = "火種は、色のマスにも、どの盤のマスにも使える。";

const STYLE_ID = "gb-tutorial-style";
const STYLE = `
.gb-tutorial{position:absolute;inset:0;z-index:40;pointer-events:none}
.gb-tutorial[data-step="light"]{--gb-tutorial-shade:transparent}
.gb-tutorial-spot{position:absolute;border-radius:12px;box-shadow:0 0 0 9999px var(--gb-tutorial-shade,rgba(8,6,16,.55)),0 0 0 3px var(--gold-hi,#ffe2a6),0 0 18px 4px rgba(255,226,166,.55);transition:all .25s ease;pointer-events:none}
.gb-tutorial-bubble{position:absolute;max-width:min(var(--gb-tutorial-width,420px),calc(100% - 32px));background:var(--panel,rgba(16,12,28,.94));color:var(--text,#f4ede0);border:1px solid var(--panel-edge,rgba(232,194,122,.5));border-radius:12px;padding:14px 16px 12px;box-shadow:0 8px 28px rgba(0,0,0,.45);pointer-events:auto;font-size:15px;line-height:1.6}
.gb-tutorial-bubble h3{margin:0 0 6px;font-size:16px;color:var(--gold,#e8c27a)}
.gb-tutorial-bubble p{margin:0;word-break:auto-phrase;text-wrap:var(--tidy)}
.gb-tutorial-bubble .gb-tutorial-row{display:flex;align-items:center;gap:8px;margin-top:10px}
.gb-tutorial-bubble .gb-tutorial-count{margin-right:auto;font-size:12px;color:var(--text-dim,#b6aa96)}
.gb-tutorial-bubble .gb-tutorial-wait{font-size:13px;color:var(--gold-hi,#ffe2a6)}
html[data-density="phone"] .gb-tutorial-bubble{--gb-tutorial-width:520px;font-size:22px;line-height:1.45}
html[data-density="phone"] .gb-tutorial-bubble h3{font-size:26px}
html[data-density="phone"] .gb-tutorial-bubble .gb-tutorial-count{font-size:17px}
html[data-density="phone"] .gb-tutorial-bubble .gb-tutorial-wait{font-size:20px}
html[data-density="phone"] .gb-tutorial-bubble .btn.small{min-height:64px;padding:10px 18px;font-size:21px}
@media (prefers-reduced-motion:reduce){.gb-tutorial-spot{transition:none}}
`;

function ensureStyle(doc) {
  if (doc.getElementById(STYLE_ID)) return;
  const style = doc.createElement("style");
  style.id = STYLE_ID;
  style.textContent = STYLE;
  doc.head.append(style);
}

/**
 * 盤の画面（root）に案内を重ねる。onDone は完了・飛ばした時に一度だけ呼ばれる（済んだ印を立てる）。
 * 縦専用時は root を渡さず、view で文と操作を受け取る。stop は盤を閉じた時に呼ぶ。
 */
export function startBoardTutorial(root, { onDone = () => {}, starterAmount = STARTER_HIDANE, canPractice = starterAmount !== 0, capped = false } = {}) {
  let index = 0, finished = false;
  // 旧セーブや再開などで今灯せるマスがなければ、操作を待たず説明だけにする。
  const steps = !canPractice
    ? TUTORIAL_STEPS.filter((s) => !["pick", "light", "more"].includes(s.id))
    : TUTORIAL_STEPS;
  const step = () => steps[index];
  let model = null;
  const guide = {
    view: () => finished ? null : model,
    advance: action => { if (!finished && step().wait === action) next(); },
    stop: () => { if (!finished) { finished = true; detach(); } },
  };
  function update() {
    const s = step();
    // null＝渡すものが無い（前に受け取った・もう手元に足りている）、0＝上限で渡せなかった
    const starterText = starterAmount === null ? "火種の残りはここで確認できる。"
      : starterAmount === 0 ? "火種の獲得は上限に届いている。"
        : `はじめての今回は、火種を${starterAmount}つ渡しておく。`;
    const lines = s.id === "wallet" ? [s.text[0], starterText, capped ? CAPPED_WHITE_LINE : s.text[2], s.text[3]] : s.text;
    const last = index === steps.length - 1;
    model = {
      id: s.id, title: s.title, lines, count: `${index + 1} / ${steps.length}`,
      wait: s.wait === "selected" ? "金の輪が光っているマスを押す" : s.wait === "lit" ? "「灯す」を押す" : "",
      primary: s.wait ? null : { label: last ? "灯しはじめる" : "次へ", run: next },
      skip: finish,
    };
  }
  let detach = () => {};
  update();
  if (!root) return guide;

  const doc = root.ownerDocument;
  ensureStyle(doc);
  const layer = doc.createElement("div");
  layer.className = "gb-tutorial";
  layer.dataset.test = "board-tutorial";
  const spot = doc.createElement("div");
  spot.className = "gb-tutorial-spot";
  const bubble = doc.createElement("div");
  bubble.className = "gb-tutorial-bubble";
  bubble.setAttribute("role", "dialog");
  layer.append(spot, bubble);
  root.append(layer);

  const targetOf = (s) => root.querySelector(s.target) || root.querySelector('[data-test="board-viewport"]');
  // 灯した数は盤の画面が data-lit に書く（この盤を開いてから灯した数）
  const satisfied = (s) => s.wait === "selected" ? root.dataset.status === "available" || !!root.querySelector(".gb-light")
    : s.wait === "lit" ? Number(root.dataset.lit || 0) > 0 : false;

  function place() {
    if (finished) return;
    const s = step();
    const box = root.getBoundingClientRect(), target = targetOf(s)?.getBoundingClientRect();
    // ゲーム全体の拡縮（transform）を割り戻して、盤の画面の座標に直す
    const scale = root.offsetWidth ? box.width / root.offsetWidth : 1;
    if (target) {
      const pad = 6;
      Object.assign(spot.style, {
        left: `${(target.left - box.left) / scale - pad}px`, top: `${(target.top - box.top) / scale - pad}px`,
        width: `${target.width / scale + pad * 2}px`, height: `${target.height / scale + pad * 2}px`,
      });
      // 吹き出しは光らせた部品の下（place:"above" なら上）、入らなければ反対側。どちらも入らない大きな部品（盤の全体など）は部品の中の下寄せ。
      // 横・縦とも画面からはみ出さない所に収める
      const w = root.offsetWidth, h = root.offsetHeight, bw = bubble.offsetWidth, bh = bubble.offsetHeight || 150;
      const top = (target.top - box.top) / scale, bottom = (target.bottom - box.top) / scale;
      const left = Math.max(16, Math.min(w - bw - 16, (target.left - box.left) / scale));
      const below = bottom + 14, above = top - 14 - bh;
      const fitsBelow = below + bh <= h - 16, fitsAbove = above >= 16;
      const y = s.place === "above" && fitsAbove ? above : fitsBelow ? below : fitsAbove ? above
        : Math.max(16, Math.min(h - bh - 16, bottom - bh - 24));
      bubble.style.left = s.id === "light" ? "calc(16px + var(--stage-safe-l, 0px))" : `${left}px`;
      bubble.style.top = `${y}px`;
      bubble.style.bottom = "";
    }
  }

  function draw() {
    if (finished) return;
    const s = step();
    // 焦点（#1801 U4）: 盤の中にあった焦点は、描き直した吹き出しの「次へ」へ。操作を待つ手順は、押す部品（光っているマス・「灯す」）へ
    const keepFocus = root.contains(doc.activeElement);
    layer.dataset.step = s.id;
    bubble.replaceChildren();
    const title = doc.createElement("h3");
    title.textContent = model.title;
    bubble.append(title, ...model.lines.map((line) => { const p = doc.createElement("p"); p.textContent = line; return p; }));
    const row = doc.createElement("div");
    row.className = "gb-tutorial-row";
    const count = doc.createElement("span");
    count.className = "gb-tutorial-count";
    count.textContent = model.count;
    row.append(count);
    const skip = button("説明を閉じる", "board-tutorial-skip", () => finish());
    if (s.wait) {
      const hint = doc.createElement("span");
      hint.className = "gb-tutorial-wait";
      hint.textContent = model.wait;
      row.append(skip, hint);
    } else {
      const last = index === steps.length - 1;
      row.append(skip, button(model.primary.label, last ? "board-tutorial-done" : "board-tutorial-next", () => next(), true));
    }
    bubble.append(row);
    place();
    if (keepFocus) ((s.wait && root.querySelector(s.target)) || row.querySelector(".btn.primary") || skip).focus({ preventScroll: true });
  }
  function button(text, test, onclick, primary = false) {
    const b = doc.createElement("button");
    b.className = `btn small${primary ? " primary" : ""}`;
    b.textContent = text;
    b.dataset.test = test;
    b.addEventListener("click", (event) => { event.stopPropagation(); onclick(); });
    return b;
  }
  function next() {
    if (index >= steps.length - 1) return finish();
    index += 1;
    update();
    if (root) draw();
  }
  function finish() {
    if (finished) return;
    guide.stop();
    onDone();
  }
  // 盤の画面は操作のたびに描き直すので、部品の位置と「待つ操作」を見張る
  const observer = new MutationObserver((records) => {
    // 案内そのものの描き直しには反応しない（位置を直すたびに見張りが動いて止まらなくなる）
    if (finished || records.every((record) => layer.contains(record.target))) return;
    if (step().wait && satisfied(step())) { next(); return; }
    place();
  });
  observer.observe(root, { childList: true, subtree: true, attributes: true, attributeFilter: ["class", "data-status", "data-lit", "style"] });
  window.addEventListener("resize", place);
  draw();
  detach = () => { observer.disconnect(); window.removeEventListener("resize", place); layer.remove(); };
  return guide;
}
