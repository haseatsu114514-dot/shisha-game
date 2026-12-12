// 縦画面「煙の舞台」: 心得の盤。手帳と同じ白い札で星空の盤を挟む。配置は試作の縦の盤（VPM04・VPM15）がベース。
//   上＝元の画面へ戻る・題・レベル・手持ちの火種と、盤の札3枚／真ん中＝盤（大きく見せて一画面に全部は出さない。選んでいるマスにカーソル、
//   十字キーで隣のマスへ動くと盤がついてくる。指でずらす・つまんで拡大・「全体」「まとめ」）／その下＝選んでいるマスの札。
//   十字キーと丸ボタンは、外枠の下画面（どの場面でも同じ位置・VPN09）。丸ボタン＝選んでいるマスでできること（灯す・目標。組み直しの間は決定）。
//   2026-12-11（SBD164〜165）から、マスの大きさと間隔・選んでいるマスの札は試作と違う（マスを小さく離し、札を短く低くした）。
//   2026-12-11（SBD168）から、「灯す」でその場で灯って保存される（仮置きと「決定」は無い）。閉じる時に、この盤で灯した分のまとめの札を出す。
// 盤の中身（灯したマス・組み直しの下書き・火種・払い方・章で開く所・授業の錠）は本編の盤の画面（daily/growth-board-screen.js）が持っている。
// ここは本編の盤の「読み取りと操作の口」（boardControl）から状態を読んで描き、押した・灯した・閉じたは本編の盤の関数へ渡す
// （払い方・保存・音・はじめての案内・閉じた後の知らせ・組み直しは本編のまま）。本編の盤は演出の層に見えないまま開いている。
// 盤の上に出る確かめ（組み直しを決定しますか？）・見方の小窓は、シートの写し（vertical/sheet-mirror.js）で重ねる。はじめての案内は吹き出しで写す。
import { el } from "../../core/util.js";
import { state } from "../../core/state.js";
import {
  BOARD_KEYS, BOARD_JA, BOARD_HEAD, HIDANE_NAME, HUB_AT, GRID, FEATURES, NOTABLES, perkIcon,
  HUB, LAYOUTS, NODE_BY_ID, boardNodes, perkOf, statCount, statTotal, perkTotals, lessonKnown, lessonLock, boardRoutes, pendingTowards,
  paymentFor, spendableHidane,
} from "../../core/growth-board.js";
import { affinityLevel } from "../../core/stats.js";
import { HIDANE_KEYS, gaugeInfo } from "../../core/growth.js";
import { displayName, faceIconUrl } from "../../core/data.js";
import { paginateForBox } from "../../vn/layout.js";
import { createSheetMirror } from "./sheet-mirror.js";
import { escapeHtml as esc, textOf } from "./frame.js";

// 公開バンドルではモジュールの場所が変わるので、ゲームのページを基準にする。
const art = (name) => `img/ui/growth_board/${name}.webp`;
const image = (src, glyph = "", cls = "") =>
  `<img class="${cls}" src="${esc(src)}" alt="" draggable="false">${glyph ? `<span class="vb-image-fallback" aria-hidden="true">${esc(glyph)}</span>` : ""}`;
// 盤の色（本編 daily/growth-fx.js の HIDANE_COLOR と同じ意味: 紅・蒼・翠・白金）
const COLOR = { any: "#ffe9b8", body: "#ff8a5c", sense: "#6fc3ff", wisdom: "#6fe0a0" };
// 盤の方眼: 1マスの間隔（単位 u＝スマホの幅 39 の 1）と、盤の縁の余白（マス）。座標は紋からのずれ（HUB_AT を足すと方眼の座標）
// 2026-12-11 オーナー「盤が細かすぎてみずらい…マスを少し小さくして離す」（SBD164）: 間隔を 5.6→7.2 に広げ、マスは CSS で約2割小さくした
// （初期表示で、マスどうしの隙間が約1.3u→約3.4u。横に約5マス）
const CELL = 7.2, EDGE = 0.8;
const PLANE_W = (GRID.w * 2 + EDGE * 2) * CELL, PLANE_H = (GRID.h + EDGE * 2) * CELL;
const hubXY = (board) => HUB_AT[board].split(",").map(Number);
const planeXY = (board, gx, gy) => { const [hx, hy] = hubXY(board); return [(gx + hx + GRID.w + EDGE) * CELL, (gy + hy + GRID.h + EDGE) * CELL]; };
// 盤の見える大きさ: 初期表示は横に約5マス分。ピンチでさらに寄れる。
const DEFAULT_ZOOM = 1.06, ZOOM_MAX = 1.9;
const HEADING = { left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1] };
/** その盤で、はじめにカーソルを置くマス: 紋のすぐ上（無ければ紋の隣）。 */
const startNode = (board) => { const sides = boardNodes(board).filter((n) => n.links.includes(HUB)); return (sides.find((n) => n.gx === 0 && n.gy === -1) || sides[0])?.id || null; };
/** 十字キーの行き先: その向きの斜め45度までの中で、いちばん近いマス（真っ直ぐと、線でつながった隣を先に）。 */
function stepFrom(from, dir) {
  if (!from) return null;
  const [hx, hy] = HEADING[dir];
  let best = Infinity, to = null;
  for (const n of boardNodes(from.board)) {
    const dx = n.gx - from.gx, dy = n.gy - from.gy, along = dx * hx + dy * hy, across = Math.abs(dx * hy - dy * hx);
    if (along <= 0 || across > along) continue;
    const score = along + across * 1.5 - (from.links.includes(n.id) ? 0.4 : 0);
    if (score < best) { best = score; to = n; }
  }
  return to;
}
const fmtNum = (v) => String(Math.round(v * 10) / 10);
const shortPerkValue = (text) => /[＋−][\d.]+(?:%|ポイント)?/.exec(text || "")?.[0].replace("ポイント", "pt") || "";
const fmtPerk = (text, sum) => text.replace(/[\d.]+/, fmtNum(sum));
const whoName = (who) => (who === "sumi" ? "スミさん" : displayName(who, state));
const CHEVRON = '<svg class="vt-ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M14.5 5.5L8 12l6.5 6.5"/></svg>';
// 灯したマスに火が入る動きの長さ（CSS の .vb-node.fresh と同じ）
const FRESH_MS = 600;
const STATUS_WORD = { unlocked: "灯してある", pending: "組み直しで灯した", sealed: "まだ灯せない", far: "道がまだ", short: "火種が足りない", available: "今灯せる" };

let screenModule = null;
const loadScreen = () => screenModule ? Promise.resolve(screenModule)
  : import("../../daily/growth-board-screen.js").then((module) => { screenModule = module; return module; });

/** 本編の盤が開いているか。 */
export const boardOpen = () => !!document.querySelector("#fx > .gboard");

export function createBoardScene(frame) {
  // 骨組み（試作の growth.mjs の html と同じ並び。押す所は data-act）
  const root = el("div.vb", { dataset: { test: "vt-board" } });
  // 読めた画像だけ見せる。読み込み中と失敗時は画像の代わりに文字を残す。
  root.addEventListener("load", ({ target }) => {
    if (target.tagName === "IMG" && target.naturalWidth > 0) target.dataset.ready = "";
  }, true);
  root.innerHTML = `
    <div class="vb-top">
      <div class="vb-head">
        <button class="vb-back" type="button" data-act="leave" data-test="vt-board-close">${CHEVRON}<span>戻る</span></button>
        <h2>心得の盤</h2>
        <span class="vb-lv" data-slot="lv"></span>
        <span class="vb-wallet" data-slot="wallet" data-test="vt-board-wallet"></span></div>
      <div class="vb-tabs" role="tablist" data-slot="tabs"></div>
    </div>
    <div class="vb-view" data-slot="view">
      <div class="vb-plane">
        <svg class="vb-lines" aria-hidden="true"></svg>
        <div class="vb-nodes"></div>
        <div class="vb-pops" aria-hidden="true"></div>
      </div>
      <div class="vb-pend" data-slot="pend" hidden></div>
      <div class="vb-tut" data-slot="tut" hidden></div>
    </div>
    <div class="vb-card" data-slot="card" data-test="vt-board-card"></div>
    <div class="vb-sheet" data-slot="sheet" hidden></div>
    <div class="vb-result" data-slot="result" hidden></div>`;
  const q = (selector) => root.querySelector(selector);
  const refs = { view: q('[data-slot="view"]'), plane: q(".vb-plane"), lines: q(".vb-lines"), nodes: q(".vb-nodes"), pops: q(".vb-pops"), wallet: q('[data-slot="wallet"]'),
    lv: q('[data-slot="lv"]'), tabs: q('[data-slot="tabs"]'), card: q('[data-slot="card"]'), pend: q('[data-slot="pend"]'), tut: q('[data-slot="tut"]'),
    sheet: q('[data-slot="sheet"]'), result: q('[data-slot="result"]') };
  // 盤の上の小窓（確かめ・見方）の写し
  const modalHost = el("div.vt-sheet-host.vt-board-modal", { hidden: true, dataset: { paint: "hd", scene: "sheet" } });
  const modalTop = el("div.vt-sheet-top"), modalBottom = el("div.vt-sheet-bottom");
  modalHost.append(modalTop, modalBottom);
  let modalKeys = [];
  const modal = createSheetMirror({ top: modalTop, bottom: modalBottom, setStatus() {}, setKeys(items) { modalKeys = items; } });
  modalBottom.append(modal.pane);
  let modalOn = false;

  let ctl = null, peek = null, v = null, board = "body", cursor = null, cam = null, overview = false, sheet = false, sig = "", lastBoard = null;
  let drag = null, pinch = null, moved = false;
  // 灯したばかりのマス（id → 灯した時刻）。描き直しても火の入る動きが最初からやり直しにならないよう、経った分だけ先へ進めて描く
  const fresh = new Map();
  const pointers = new Map();
  const u = () => (frame.root.clientWidth || 390) / 39; // 1単位の px
  const statusOf = (node) => (node && ctl ? ctl.statusOf(node.id) : null);

  /* ── 見せ方の部品 ── */
  const revealOf = (node) => (ctl ? ctl.revealOf(node.id) : "open");
  const hiddenSkill = (node) => node.kind === "skill" && revealOf(node) === "hidden";
  function nodeIcon(node) {
    if (node.kind === "lesson") return lessonKnown(node, peek?.g)
      ? screenModule.boardFaceUrl(node.who) || faceIconUrl(node.who, state) || art("silhouette_unknown")
      : art("silhouette_unknown");
    if (node.kind === "gate") return art(`hidane_${node.board}`);
    if (hiddenSkill(node)) return art("badge_unknown");
    if (node.kind === "skill") return art(`icons/skill_${node.id}`);
    return art(`icons/${node.peak ? "peak" : perkIcon(node.perk)}`);
  }

  function nodeGlyph(node) {
    if (node.kind === "lesson") return lessonKnown(node, peek?.g) ? whoName(node.who).slice(0, 1) : "";
    if (node.kind === "gate") return "関";
    if (node.kind === "skill") return hiddenSkill(node) ? "" : node.glyph;
    return node.peak ? "極" : perkOf(node)?.glyph || "";
  }

  /* ── 描画 ── */
  // 盤を操作した直後の sync で、同じ全マスと札をもう一度作り直さない。
  const signature = () => JSON.stringify([board, cursor, peek.pending, peek.target, peek.g.nodes.length, v.hidane, peek.canLight, peek.rebuilding, u().toFixed(2)]);
  function render(next = signature()) {
    sig = next;
    root.dataset.board = board;
    root.style.setProperty("--bc", COLOR[board]);
    renderTop(); renderBoard(); renderCard(); renderPend();
    // 札の文は見えている幅で折るので、出してから描く
    refs.sheet.hidden = !sheet;
    if (sheet) renderSheet();
  }

  function renderTop() {
    q(".vb-back span").textContent = peek.place === "menu" ? "育成へ" : "戻る";
    const info = gaugeInfo(peek.g);
    refs.lv.innerHTML = `<small>Lv</small><b>${info?.level ?? 1}</b>`;
    refs.lv.setAttribute("aria-label", `レベル${info?.level ?? 1}`);
    // 手持ちの火種（組み直しの間は、下書きで灯した分を引いた残り）
    refs.wallet.innerHTML = HIDANE_KEYS.map((k) => `<span class="vb-fire${v.hidane[k] ? "" : " zero"}" style="--fire:${COLOR[k]}" aria-label="${HIDANE_NAME[k]} ${v.hidane[k] || 0}">${image(art(`hidane_${k}`), HIDANE_NAME[k].slice(0, 1))}<b>${v.hidane[k] || 0}</b></span>`).join("");
    refs.tabs.innerHTML = BOARD_KEYS.map((k) => {
      const count = statCount(k, v.unlocked), total = statTotal(k);
      const ready = peek.canLight && boardNodes(k).some((n) => statusOf(n) === "available");
      return `<button type="button" class="vb-tab" role="tab" data-act="tab" data-board="${k}" aria-selected="${k === board}" style="--bc:${COLOR[k]}" data-test="vt-board-tab-${k}">
        ${image(`img/ui/menu-notebook/${k}.webp`, "", "vb-tab-art")}<b>${BOARD_JA[k]}盤</b><span>${count}/${total}<i aria-hidden="true" style="--progress:${count / total * 100}%"></i></span>${peek.target && NODE_BY_ID[peek.target]?.board === k ? `<em class="aim" aria-label="目標がある">◎</em>` : ready ? `<em aria-label="今灯せるマスがある">✦</em>` : ""}</button>`;
    }).join("");
  }

  function renderBoard() {
    const nodes = boardNodes(board), layout = LAYOUTS[board], k = u();
    const byCell = Object.fromEntries(nodes.map((n) => [n.cell, n]));
    const stOf = Object.fromEntries(nodes.map((n) => [n.id, statusOf(n)]));
    const lit = (id) => id === HUB || stOf[id] === "unlocked";
    const on = (id) => lit(id) || stOf[id] === "pending";
    refs.plane.style.width = `${(PLANE_W * k).toFixed(1)}px`; refs.plane.style.height = `${(PLANE_H * k).toFixed(1)}px`;
    refs.lines.setAttribute("viewBox", `0 0 ${PLANE_W} ${PLANE_H}`);
    // 灯した道は盤の色、今灯せる隣への道は白金。光の縁は太い線を重ねて描き、マスごとのぼかしは使わない。
    const [hx, hy] = planeXY(board, 0, 0);
    const seg = (a, b, x1, y1, x2, y2) => {
      const ready = peek.canLight && ((on(a) && stOf[b] === "available") || (on(b) && stOf[a] === "available"));
      const tone = lit(a) && lit(b) ? "lit" : on(a) && on(b) ? "pending" : ready ? "ready" : "";
      const line = `<line x1="${x1.toFixed(2)}" y1="${y1.toFixed(2)}" x2="${x2.toFixed(2)}" y2="${y2.toFixed(2)}"/>`;
      return tone ? `<g class="${tone}">${line}${line}</g>` : line;
    };
    const lines = [];
    for (const n of nodes) if (n.links.includes(HUB)) { const [x, y] = planeXY(board, n.gx, n.gy); lines.push(seg(HUB, n.id, hx, hy, x, y)); }
    for (const [a, b] of layout.edges) {
      const na = byCell[a], nb = byCell[b];
      if (!na || !nb) continue;
      const [x1, y1] = planeXY(board, na.gx, na.gy), [x2, y2] = planeXY(board, nb.gx, nb.gy);
      lines.push(seg(na.id, nb.id, x1, y1, x2, y2));
    }
    refs.lines.innerHTML = lines.join("");
    const px = (n) => `${(n * k).toFixed(1)}px`;
    const hub = `<span class="vb-hub" style="left:${px(hx)};top:${px(hy)}" aria-hidden="true">${image(art(`hub_${board}`))}<b>${BOARD_HEAD[board]}</b></span>`;
    refs.nodes.innerHTML = hub + nodes.map((node) => {
      const st = stOf[node.id], [x, y] = planeXY(board, node.gx, node.gy);
      const known = lessonKnown(node, peek.g), perk = perkOf(node);
      const kind = node.peak ? "peak" : node.kind;
      // マスの下の短い札: 能力＝増える量、スキル＝火種の数、人のマス＝今の段（♥・今）。
      // 灯したマス（組み直しで灯したマスも）には出さない（2026-12-11 オーナー「解放した後にマスの下に数字出るのは難しそうに見えるのでいらない」SBD170）
      let tag = "";
      const lock = lessonLock(node, v.unlocked), lit = st === "unlocked" || st === "pending";
      if (lit) tag = "";
      else if (node.kind === "stat" || node.kind === "gate") tag = `<span class="vb-tag">${shortPerkValue(perk?.text)}</span>`;
      else if (node.kind === "skill") tag = hiddenSkill(node) ? "" : `<span class="vb-tag cost">${image(art("hidane_any"), "火")}${node.cost}</span>`;
      else if (!known) tag = "";
      else if (lock) tag = `<span class="vb-tag heart">♥${lock.heartNow}/${node.need}</span>`;
      else if (st === "available") tag = `<span class="vb-tag now">今</span>`;
      const veiled = hiddenSkill(node) || (node.kind === "lesson" && !known);
      const age = fresh.has(node.id) ? Date.now() - fresh.get(node.id) : Infinity, glow = age < FRESH_MS;
      return `<button type="button" class="vb-node k-${kind} s-${st}${node.notable ? " notable" : ""}${glow ? " fresh" : ""}" data-act="node" data-id="${node.id}" aria-pressed="${cursor === node.id}"
          style="left:${px(x)};top:${px(y)}${glow ? `;--delay:${-age}ms` : ""}" aria-label="${esc(ctl?.nodeTitle(node.id) || node.id)}（${STATUS_WORD[st] || ""}）" data-test="vt-board-node-${node.id}">
        <i class="vb-base"></i>${image(nodeIcon(node), nodeGlyph(node), "vb-ico")}
        ${veiled ? `<b class="vb-q">?</b>` : ""}${node.feature ? `<b class="vb-star">✦</b>` : ""}
        ${st === "unlocked" ? `<em class="vb-mark">✓</em>` : st === "pending" ? `<em class="vb-mark plus">＋</em>` : ""}
        ${peek.target === node.id && st !== "unlocked" ? `<em class="vb-aim">◎</em>` : ""}
        ${tag}
      </button>`;
    }).join("");
  }

  /** そのマスを目標にできるか（まだ灯していない・組み直しで灯していない・誰の授業か分かっている）。 */
  const canTarget = (node, st) => !peek.g.nodes.includes(node.id) && st !== "pending" && !(node.kind === "lesson" && !lessonKnown(node, peek.g));

  /** 丸ボタンの働き（選んでいるマスでできる、いちばん主なこと）。 */
  function primary() {
    const node = NODE_BY_ID[cursor];
    if (!node || !peek) return { text: "", label: "マスを選ぶ", run: null };
    const st = statusOf(node), id = node.id;
    if (st === "available" && peek.canLight) return { text: "灯す", label: "灯す", run: () => lightBy(() => { if (peek.selected !== id) ctl.tap(id); ctl.light(id); }) };
    if (peek.rebuilding) return { text: "決定", label: `組み直しを決定（${peek.pending.length}つ灯す）`, run: () => decide() };
    if (canTarget(node, st)) {
      if (peek.target !== id) return { text: "目標", label: "目標にする", run: () => ctl.toggleTarget(id) };
      if (peek.canLight && pendingTowards(peek.g, peek.pending, id).length > peek.pending.length) return { text: "灯す", label: "目標まで灯す", run: () => lightBy(() => ctl.towards(id)) };
      return { text: "解除", label: "目標をやめる", run: () => ctl.toggleTarget(id) };
    }
    return { text: st === "unlocked" ? "済" : "", label: STATUS_WORD[st] || "", run: null };
  }

  /** 払う火の札（火の絵と数）。pay は { any: 1 } や { body: 1 } */
  const price = (pay) => Object.entries(pay || {}).filter(([, n]) => n > 0).map(([k, n]) =>
    `<span class="vb-price k-${k}" aria-label="${esc(HIDANE_NAME[k])}${n}">${image(art(`hidane_${k}`), HIDANE_NAME[k].slice(0, 1))}<b>${n}</b></span>`).join("");
  /** そのマスを灯すのに要る火（今の払い方ではなく、マスの値段）。色のマスは色の火、それ以外は火種 */
  const ownPrice = (node) => price(node.kind === "gate" ? { [node.board]: node.cost } : { any: node.cost });

  /**
   * 今の状態の札（2026-12-11 オーナー「システム的にさらにわかりやすく」SBD167）。どのマスも同じ言葉・同じ色・同じ場所で、
   * 「状態の一語」＋「払う火」＋「次にすること（短い添え書き）」を出す。文で説明していた今の状態（本編の stateText）の代わり。
   */
  function stateChips(node, st) {
    if (st === "unlocked") return { word: node.kind === "lesson" ? "身についた" : "灯した", tone: "lit" };
    if (st === "pending") return { word: "組み直し中", tone: "pending", hint: "「決定」で確定" };
    if (node.kind === "lesson" && !lessonKnown(node, peek.g)) return { word: "まだ会っていない", tone: "lock" };
    if (hiddenSkill(node)) return { word: "まだ現れていない", tone: "lock" };
    if (st === "available") {
      const pay = paymentFor(node, v.hidane, v.ctx);
      return peek.canLight ? { word: "今灯せる", tone: "ready", price: pay ? price(pay) : ownPrice(node) }
        : { word: "灯せる", tone: "preview", price: pay ? price(pay) : ownPrice(node), hint: "観音堂などで内省" };
    }
    if (node.kind === "lesson" && st === "sealed") {
      return { word: `♥${Math.min(node.need, affinityLevel(node.who))}/${node.need}`, tone: "heart", price: ownPrice(node), hint: `${whoName(node.who)}と仲良くなる` };
    }
    if (st === "far") {
      const cost = boardRoutes(node.board, v.unlocked)(node.id)?.cost;
      return { word: "道がまだ", tone: "far", price: ownPrice(node), hint: cost ? `ここまで${price({ any: cost })}` : "線でつながった隣から" };
    }
    if (st === "short" && node.kind === "gate") return { word: "色の火が要る", tone: "short", price: ownPrice(node) };
    if (st === "short") return { word: "火種が足りない", tone: "short", price: ownPrice(node), hint: `あと${Math.max(1, node.cost - spendableHidane(node, v.hidane, v.ctx))}つ` };
    return { word: "まだ灯せない", tone: "lock", price: ownPrice(node) };
  }
  const chipsHtml = (c) => `<span class="vb-chip t-${c.tone}">${esc(c.word)}</span>${c.price || ""}${c.hint ? `<span class="vb-hint">${c.hint}</span>` : ""}`;

  /** マスの種類と名前（札と詳しくで同じ） */
  function titleOf(node) {
    const perk = perkOf(node), known = lessonKnown(node, peek.g), hidden = hiddenSkill(node);
    if (node.kind === "stat") return { kind: perk?.notable ? "金のマス" : node.feature ? "✦のマス" : "", name: perk?.notable ? perk.notable.name : perk?.name };
    if (node.kind === "gate") return { kind: "色のマス", name: perk?.name || "色のマス" };
    if (node.kind === "skill") return { kind: "スキル", name: hidden ? "？？？" : node.name };
    if (!known) return { kind: "人のマス", name: "？？？" };
    return { kind: `${whoName(node.who)}のスキル`, name: node.name };
  }

  /**
   * 選んでいるマスの札（2026-12-11 SBD165・SBD166 で簡潔に）。上の段＝小さな絵・種類・名前、
   * その下に状態の札（今灯せる／道がまだ／♥3/5 など）と払う火、何が起きるかの一行（✦や色のマスは2行目に一言）。右に目標と「詳しく」。
   * 全文・効く場面・♥の条件・この盤の合計は「詳しく」で開く札に出す。札の高さは決まっていて、盤の見える広さが動かない。
   */
  function renderCard() {
    const node = NODE_BY_ID[cursor];
    if (!node) { refs.card.innerHTML = ""; return; }
    const st = statusOf(node), perk = perkOf(node), known = lessonKnown(node, peek.g), hidden = hiddenSkill(node);
    const { kind, name } = titleOf(node);
    let lines;
    if (node.kind === "stat") lines = [perk?.short, node.feature ? `✦ ${FEATURES[node.feature].short}` : ""];
    else if (node.kind === "gate") lines = [perk?.short, "灯すと、この先の道が開く"];
    else if (node.kind === "skill") lines = [hidden ? "物語が進むと盤に現れる" : node.short];
    else if (!known) lines = ["誰かと仲良くなると灯せるらしい"];
    else lines = [node.short];
    lines = lines.filter(Boolean);
    const side = st === "pending" ? `<button type="button" class="vb-side" data-act="undo" data-test="vt-board-undo">やめる</button>`
      : canTarget(node, st) ? `<button type="button" class="vb-side aim" data-act="target" aria-pressed="${peek.target === node.id}" aria-label="${peek.target === node.id ? "目標をやめる" : "目標にする"}" data-test="vt-board-target"><i>◎</i>目標</button>` : "";
    const more = (node.kind === "lesson" && !known) || hidden ? "" : `<button type="button" class="vb-more" data-act="detail" data-test="vt-board-detail">詳しく</button>`;
    refs.card.innerHTML = `
      <div class="vb-card-head k-${node.peak ? "peak" : node.kind} s-${st}">
        <span class="vb-art">${image(nodeIcon(node), nodeGlyph(node))}${(node.kind === "lesson" && !known) || hidden ? "<b>?</b>" : ""}</span>
        <div class="vb-name">${kind ? `<small>${esc(kind)}</small>` : ""}<b>${esc(name || "")}</b></div>
        <div class="vb-state s-${st}" data-test="vt-board-state">${chipsHtml(stateChips(node, st))}</div>
      </div>
      <div class="vb-actions">${side}${more}</div>
      ${lines.map((line, i) => `<p class="${i ? "vb-note" : "vb-effect"}" data-fit data-max="${lines.length > 1 ? 1 : 2}">${esc(line)}</p>`).join("")}`;
    fitTexts(refs.card, 2);
  }

  /** 詳しくの札: 全文・効く場面・♥の条件・この盤の合計（灯した分）。文は1段落2行まで（入らない時は押すと続き） */
  function renderDetail() {
    const node = NODE_BY_ID[cursor];
    if (!node) { sheet = false; refs.sheet.hidden = true; return; }
    const st = statusOf(node), perk = perkOf(node), { kind, name } = titleOf(node);
    const paras = [];
    if (node.kind === "stat") {
      paras.push([perk?.text, "eff"]);
      if (perk?.notable) paras.push([perk.notable.text]);
      if (node.feature) paras.push([`✦ 灯すと：${FEATURES[node.feature].text}`]);
      const total = perkTotals(node.board, v.unlocked).find((p) => p.key === node.perk);
      if (total?.sum > 0) paras.push([`この盤の「${total.name}」の合計：${shortPerkValue(total.text) || total.text}`, "dim"]);
    } else if (node.kind === "gate") {
      paras.push([perk?.text, "eff"], [`${HIDANE_NAME[node.board]}などの色の火で灯す。灯すと、この先の道が開く`]);
    } else if (node.kind === "skill") {
      paras.push([node.text, "eff"], [`効く場面：${node.scene}　火種${node.cost}`, "dim"]);
    } else {
      paras.push([node.text, "eff"], [node.need ? `${whoName(node.who)}と♥${node.need}で灯せる　火種${node.cost}` : `道が届けば灯せる　火種${node.cost}`, "dim"]);
    }
    refs.sheet.innerHTML = `<div class="vb-sheet-card vb-detail" style="--bc:${COLOR[node.board]}" data-test="vt-board-detail-sheet">
      <div class="vb-card-head k-${node.kind}"><span class="vb-art">${image(nodeIcon(node), nodeGlyph(node))}</span>
        <div class="vb-name">${kind ? `<small>${esc(kind)}</small>` : ""}<b>${esc(name || "")}</b></div>
        <div class="vb-state s-${st}">${chipsHtml(stateChips(node, st))}</div></div>
      ${paras.filter(([text]) => text).map(([text, cls]) => `<p class="vb-para${cls ? ` ${cls}` : ""}" data-fit data-max="2">${esc(text)}</p>`).join("")}
      <button type="button" class="vb-btn" data-act="sheet-close">盤へ戻る</button></div>`;
    fitTexts(refs.sheet, Infinity);
  }

  /** 文は本編の組版で折る（1段落は data-max 行まで・container の中で合わせて total 行まで。
   * 収まらない時は字を一段小さく、それでも余る文は押すと続き）。 */
  function fitTexts(container, total) {
    for (const [sel, steps] of [[".vb-name b", ["fit1", "fit2"]]]) {
      const node = container.querySelector(sel);
      if (!node) continue;
      node.classList.remove("fit1", "fit2");
      for (const step of steps) { if (node.scrollWidth <= node.clientWidth + 1) break; node.classList.remove("fit1"); node.classList.add(step); }
    }
    let left = total;
    for (const node of container.querySelectorAll("[data-fit]")) {
      const text = node.dataset.full ?? node.textContent, lines = Math.max(1, Math.min(Number(node.dataset.max) || 2, left));
      node.dataset.full = text;
      node.classList.remove("vb-small", "vb-paged", "vb-fitted");
      node.textContent = text;
      if (!text || !node.clientWidth) continue;
      let pages = paginateForBox(text, node, undefined, lines);
      const oneLine = node.classList.contains("vb-effect") && pages.length === 1 && pages[0].includes("\n");
      if (pages.length > 1 || oneLine) {
        node.classList.add("vb-small");
        const smaller = paginateForBox(text, node, undefined, lines);
        if (oneLine && smaller[0].includes("\n")) node.classList.remove("vb-small"); else pages = smaller;
      }
      if (pages.length > 1) { node.classList.add("vb-paged"); pages = paginateForBox(text, node, undefined, lines); }
      const at = Math.min(Number(node.dataset.page) || 0, pages.length - 1);
      node.innerHTML = esc(pages[at]).split("\n").join("<br>");
      left -= pages[at].split("\n").length;
      node.classList.add("vb-fitted");
      if (pages.length > 1) { node.dataset.act = "more"; node.dataset.pages = String(pages.length); node.dataset.page = String(at); }
    }
  }

  /** 組み直しの間だけ、盤の下に浮かぶ「取り消す・決定」（ふだんは灯したその場で確定するので出さない。SBD168）。 */
  function renderPend() {
    const n = peek.pending.length, key = `${n}|${peek.rebuilding}`;
    refs.pend.hidden = !peek.rebuilding;
    if (refs.pend.dataset.key === key) return;
    refs.pend.dataset.key = key;
    refs.pend.innerHTML = peek.rebuilding ? `<button type="button" class="vb-pill" data-act="reset" data-test="vt-board-reset">取り消す</button><button type="button" class="vb-pill gold" data-act="decide" data-test="vt-board-decide">決定（${n}）</button>` : "";
  }

  /** 盤のまとめの札: その盤の恩恵の合計（組み直しで灯した分を含む）と、近い目的地（押すとそのマスへ）。 */
  function renderSheet() {
    if (sheet === "detail") { renderDetail(); return; }
    const totals = perkTotals(board, v.unlocked), base = perkTotals(board, new Set(peek.g.nodes));
    const perks = totals.map((p, i) => `<span class="vb-perk${p.sum > base[i].sum ? " up" : ""}" aria-label="${esc(p.name)}：${esc(p.text)}">
      ${image(art(`icons/${perkIcon(p.key)}`), p.glyph)}<b>${shortPerkValue(p.text)}</b><small>${esc(p.name)}</small><i><i style="width:${p.max ? Math.round(p.sum / p.max * 100) : 0}%"></i></i></span>`).join("");
    const route = boardRoutes(board, v.unlocked), goals = [];
    for (const n of boardNodes(board)) {
      if (v.unlocked.has(n.id) || n.peak || !(n.kind === "skill" || n.kind === "lesson" || n.kind === "gate" || n.feature || n.notable)) continue;
      const st = statusOf(n);
      if ((n.kind === "lesson" && !lessonKnown(n, peek.g)) || hiddenSkill(n)) continue;
      goals.push({ n, st, cost: route(n.id).cost });
    }
    goals.sort((a, b) => a.cost - b.cost || a.n.ring - b.n.ring);
    const rows = goals.slice(0, 3).map(({ n, st, cost }) => {
      const name = n.kind === "gate" ? perkOf(n)?.name || "" : n.feature ? FEATURES[n.feature].name : n.notable ? NOTABLES[n.notable].name : n.name;
      const side = st === "sealed" ? `<em class="lock">♥${n.need}</em>` : cost ? `<em>${image(art("hidane_any"), "火")}${cost}</em>` : `<em class="now">今</em>`;
      return `<button type="button" class="vb-goal k-${n.kind}" data-act="goal" data-id="${n.id}" aria-label="${esc(name)} 火種${cost}"><span class="vb-goal-ico">${image(nodeIcon(n), nodeGlyph(n))}</span><b>${esc(name)}</b>${side}</button>`;
    }).join("");
    refs.sheet.innerHTML = `<div class="vb-sheet-card" style="--bc:${COLOR[board]}"><div class="vb-sum-head"><b>${BOARD_JA[board]}盤</b><span>${statCount(board, v.unlocked)}/${statTotal(board)}</span></div>
      <div class="vb-perks">${perks}</div>${rows ? `<small class="vb-sum-label">近い目的地</small><div class="vb-goals">${rows}</div>` : ""}
      <button type="button" class="vb-btn" data-act="sheet-close">盤へ戻る</button></div>`;
  }

  /** 増えた能力の行（絵・名前・増えた量）。before＝灯す前のマス、after＝灯した後のマス */
  function gainRows(lit, before, after) {
    const rows = [];
    for (const b of BOARD_KEYS) {
      if (!lit.some((n) => n.board === b && (n.kind === "stat" || n.kind === "gate"))) continue;
      const was = perkTotals(b, before), now = perkTotals(b, after);
      for (const p of now) {
        const delta = p.sum - (was.find((x) => x.key === p.key)?.sum || 0);
        if (delta > 0.001) rows.push({ p, value: shortPerkValue(fmtPerk(p.text, delta)) });
      }
    }
    return rows;
  }

  /** 灯した数と増えた能力の札（盤が閉じるまでの間に出す。本編の盤のまとめの札は見えない層に出ている） */
  function showResult(lit, before) {
    if (!lit.length) return;
    const after = new Set([...before, ...lit.map((n) => n.id)]);
    const rows = gainRows(lit, before, after).map(({ p, value }) => `<li>${image(art(`icons/${perkIcon(p.key)}`), p.glyph)}<span>${esc(p.name)}</span><b>${value}</b></li>`);
    refs.result.innerHTML = `<div class="vb-result-card" style="--bc:${COLOR[lit[0].board]}">${image(art("burst_rays"), "", "vb-rays")}
      ${image(art("hidane_any"), "", "vb-result-fire")}<strong>火を<b>${lit.length}</b>つ灯した</strong>${rows.length ? `<ul class="vb-gains">${rows.join("")}</ul>` : ""}</div>`;
    refs.result.hidden = false;
  }

  /** 組み直しを決定する（保存と知らせは本編）。盤が閉じるまでの間、灯した数と増えた能力の札を出す。 */
  function decide() {
    showResult(peek.pending.map((id) => NODE_BY_ID[id]).filter(Boolean), new Set(peek.g.nodes));
    ctl.decide();
  }

  /** 盤を閉じる。この盤で灯したマスがあれば、閉じるまでの間にまとめの札を出す（組み直しの間は本編が「決定しますか？」を聞く） */
  function closeBoard() {
    if (!peek.rebuilding && !peek.finishing) {
      const lit = (peek.lit || []).map((id) => NODE_BY_ID[id]).filter(Boolean);
      showResult(lit, new Set(peek.g.nodes.filter((id) => !peek.lit.includes(id))));
    }
    ctl.close();
  }

  /**
   * 灯す（本編の盤で灯すとその場で保存される。SBD168）。灯ったマスに火が入る。スキル・人のマスは「覚えた」が小さく浮かぶ
   * （灯したマスに数字は出さない。増えた量は閉じる時のまとめの札で見る。SBD170）。目標まで灯す時は、紋に近い順に少しずつずらす。
   */
  function lightBy(run) {
    const before = new Set(peek.g.nodes);
    run();
    if (!pull()) return;
    const lit = peek.g.nodes.filter((id) => !before.has(id)).map((id) => NODE_BY_ID[id]).filter(Boolean);
    if (!lit.length) return;
    const now = Date.now(), k = u();
    for (const n of lit) fresh.set(n.id, now);
    setTimeout(() => { for (const n of lit) if (fresh.get(n.id) === now) fresh.delete(n.id); }, FRESH_MS);
    refs.pops.replaceChildren();
    lit.forEach((n, i) => {
      if (n.kind !== "skill" && n.kind !== "lesson") return;
      const [x, y] = planeXY(n.board, n.gx, n.gy);
      const pop = el("b.vb-pop", { text: "覚えた", style: { left: `${(x * k).toFixed(1)}px`, top: `${(y * k).toFixed(1)}px`, animationDelay: `${i * 120}ms` } });
      pop.addEventListener("animationend", () => pop.remove());
      refs.pops.append(pop);
    });
  }

  /* ── 盤の見える位置（カーソルを追う・指でずらす・つまんで拡大・全体） ── */
  function viewSize() {
    const k = u(), view = refs.view, pend = refs.pend;
    const pad = pend.hidden ? 0 : view.clientHeight - pend.offsetTop + 0.5 * k;
    return [view.clientWidth / k, (view.clientHeight - pad) / k];
  }
  const fitScale = () => { const [w, h] = viewSize(); return Math.min(w / PLANE_W, h / PLANE_H); };
  function setCam(next, animate = true) {
    const [w, h] = viewSize();
    if (!w || !h) return;
    const s = Math.max(fitScale(), Math.min(ZOOM_MAX, next.s));
    const clamp = (val, size, span) => size * s <= span ? (span - size * s) / 2 : Math.min(0, Math.max(span - size * s, val));
    cam = { s, x: clamp(next.x, PLANE_W, w), y: clamp(next.y, PLANE_H, h) };
    const k = u();
    refs.plane.classList.toggle("no-anim", !animate);
    refs.plane.style.transform = `translate(${(cam.x * k).toFixed(1)}px, ${(cam.y * k).toFixed(1)}px) scale(${cam.s.toFixed(3)})`;
    root.dataset.far = String(s < 0.72); // 引いた時は、マスの下の小さい札を出さない
  }
  function focus(id, animate = true) {
    const node = NODE_BY_ID[id], [w, h] = viewSize();
    if (!node || !w) return;
    const [x, y] = planeXY(node.board, node.gx, node.gy);
    const s = overview || !cam || cam.s < 1 ? DEFAULT_ZOOM : cam.s;
    overview = false;
    setCam({ s, x: w / 2 - x * s, y: h / 2 - y * s }, animate);
  }
  function home(animate = true) {
    if (overview) { setCam({ s: fitScale(), x: 0, y: 0 }, animate); return; }
    focus(cursor, animate);
  }
  function zoomAt(scale, mx, my, from = cam) {
    if (!from) return;
    const s = Math.max(fitScale(), Math.min(ZOOM_MAX, scale));
    const px = (mx - from.x) / from.s, py = (my - from.y) / from.s;
    setCam({ s, x: mx - px * s, y: my - py * s }, false);
  }
  const syncOverview = () => { overview = !!cam && cam.s <= fitScale() + 0.01; padState(); };

  refs.view.addEventListener("pointerdown", (event) => {
    if (event.target.closest(".vb-pend, .vb-tut")) return;
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (pointers.size === 1) drag = { x: event.clientX, y: event.clientY, cam: { ...cam }, moved: false };
    else if (pointers.size === 2) { const [a, b] = [...pointers.values()]; pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), cam: { ...cam } }; drag = null; moved = true; }
  });
  refs.view.addEventListener("pointermove", (event) => {
    if (!pointers.has(event.pointerId) || !cam) return;
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    const k = u();
    if (pinch && pointers.size >= 2) {
      const [a, b] = [...pointers.values()], box = refs.view.getBoundingClientRect();
      zoomAt(pinch.cam.s * Math.hypot(a.x - b.x, a.y - b.y) / pinch.d, ((a.x + b.x) / 2 - box.left) / k, ((a.y + b.y) / 2 - box.top) / k, pinch.cam);
      return;
    }
    if (!drag) return;
    const dx = event.clientX - drag.x, dy = event.clientY - drag.y;
    if (!drag.moved && Math.hypot(dx, dy) < 8) return;
    drag.moved = true; moved = true;
    try { refs.view.setPointerCapture?.(event.pointerId); } catch { /* 指が離れた後に届いた時は、つかまずに続ける */ }
    setCam({ s: drag.cam.s, x: drag.cam.x + dx / k, y: drag.cam.y + dy / k }, false);
  });
  const up = (event) => {
    pointers.delete(event.pointerId);
    if (pointers.size < 2) pinch = null;
    if (!pointers.size) { drag = null; if (moved) { syncOverview(); setTimeout(() => { moved = false; }, 0); } }
  };
  refs.view.addEventListener("pointerup", up);
  refs.view.addEventListener("pointercancel", up);
  refs.view.addEventListener("wheel", (event) => {
    if (!cam) return;
    event.preventDefault();
    const k = u(), box = refs.view.getBoundingClientRect();
    zoomAt(cam.s * (event.deltaY < 0 ? 1.12 : 0.89), (event.clientX - box.left) / k, (event.clientY - box.top) / k);
    syncOverview();
  }, { passive: false });

  /** カーソルをそのマスへ（本編の盤でも選ぶ。盤が違えば盤も替わる）。 */
  function select(id) {
    if (!NODE_BY_ID[id] || !ctl) return;
    cursor = id;
    ctl.tap(id);
    pull();
    render();
    focus(id);
    padState();
  }

  root.addEventListener("click", (event) => {
    if (moved) { moved = false; return; }
    const hit = event.target.closest("[data-act]");
    if (!hit) {
      if (event.target === refs.sheet) { sheet = false; refs.sheet.hidden = true; padState(); }
      return;
    }
    event.stopPropagation();
    if (!ctl) return;
    const act = hit.dataset.act, id = cursor;
    if (act === "sheet-close") { sheet = false; refs.sheet.hidden = true; padState(); return; }
    if (act === "more" && sheet) { hit.dataset.page = String((Number(hit.dataset.page) + 1) % Number(hit.dataset.pages)); fitTexts(refs.sheet, Infinity); return; }
    if (act === "goal") { sheet = false; refs.sheet.hidden = true; select(hit.dataset.id); return; }
    if (sheet) return;
    if (act === "node") {
      // マスを押すとカーソルが移る。カーソルのあるマスをもう一度押した時は、灯せるなら灯す（本編の盤と同じ）
      if (hit.dataset.id !== id || overview) { select(hit.dataset.id); return; }
      lightBy(() => ctl.tap(id));
    }
    else if (act === "tab") { ctl.setBoard(hit.dataset.board); cursor = null; overview = false; }
    else if (act === "more") { hit.dataset.page = String((Number(hit.dataset.page) + 1) % Number(hit.dataset.pages)); fitTexts(refs.card, 2); return; }
    else if (act === "detail") { sheet = "detail"; refs.sheet.hidden = false; renderSheet(); padState(); return; }
    else if (act === "undo") ctl.unlight(id);
    else if (act === "target") ctl.toggleTarget(id);
    else if (act === "reset") ctl.reset();
    else if (act === "decide") decide();
    else if (act === "leave") closeBoard();
    refresh();
  });

  /** 本編の盤の今の状態を読む。 */
  function pull() {
    ctl = screenModule?.boardControl?.() || null;
    if (!ctl) return false;
    peek = ctl.peek();
    v = peek.view;
    board = peek.board;
    if (peek.selected && NODE_BY_ID[peek.selected]?.board === board) cursor = peek.selected;
    if (!cursor || NODE_BY_ID[cursor]?.board !== board) cursor = startNode(board);
    return true;
  }
  /** 本編の盤を動かした後に、読み直して描き直す。 */
  function refresh() {
    if (!pull()) return;
    const boardChanged = board !== lastBoard;
    lastBoard = board;
    render();
    if (boardChanged || !cam) home(); else if (cursor) focus(cursor);
    renderTutorial();
    padState();
  }

  /** 十字キー・丸ボタン・補助ボタン（外枠の下画面）。 */
  function padState() {
    if (!peek) return;
    const next = tutorialButton(true), skip = tutorialButton(false);
    if (next) {
      frame.setChips(skip ? [{ id: "tutorial-skip", icon: "close", label: "説明を閉じる" }] : []);
      frame.setPad({ dirs: [], a: { face: "next", label: textOf(next) } });
      return;
    }
    const node = NODE_BY_ID[cursor];
    frame.setChips([
      skip ? { id: "tutorial-skip", icon: "close", label: "説明を閉じる" } : { id: "help", icon: "help", label: "見方" },
      { id: "sum", icon: "list", label: "まとめ", on: sheet === "sum" },
      { id: "zoom", icon: overview ? "near" : "wide", label: overview ? "寄る" : "全体", on: overview },
      { id: "close", icon: "close", label: "閉じる" },
    ]);
    if (sheet || !refs.result.hidden) { frame.setPad({ dirs: [], a: { face: "next", label: "盤へ戻る", disabled: !refs.result.hidden } }); return; }
    if (overview) { frame.setPad({ dirs: ["up", "down", "left", "right"], a: { face: "ok", text: "寄る", label: "寄る" } }); return; }
    const p = primary();
    frame.setPad({
      dirs: Object.keys(HEADING).filter((dir) => node && stepFrom(node, dir)),
      a: p.text ? { face: "ok", text: p.text, label: p.label, disabled: !p.run, hot: !!p.run && /灯す/.test(p.text) } : { face: "ok", label: p.label, disabled: true },
    });
  }

  /* はじめての盤の案内（本編の growth-board-tutorial.js の吹き出し）を、盤の上の吹き出しとして写す */
  const tutorial = () => document.querySelector("#fx > .gboard .gb-tutorial-bubble");
  const tutorialButton = (primaryButton) => [...(tutorial()?.querySelectorAll("button") || [])].find((button) => button.classList.contains("primary") === primaryButton);
  function renderTutorial() {
    const bubble = tutorial();
    refs.tut.hidden = !bubble;
    if (!bubble) { refs.tut.dataset.sig = ""; return; }
    const title = textOf(bubble.querySelector("h3")), lines = [...bubble.querySelectorAll("p")].map(textOf).filter(Boolean);
    const count = textOf(bubble.querySelector(".gb-tutorial-count")), wait = textOf(bubble.querySelector(".gb-tutorial-wait"));
    const next = JSON.stringify([title, lines, count, wait]);
    if (refs.tut.dataset.sig === next) return;
    refs.tut.dataset.sig = next;
    refs.tut.innerHTML = `<b>${esc(title)}</b>${lines.map((line) => `<p>${esc(line)}</p>`).join("")}<small>${esc([count, wait].filter(Boolean).join("　"))}</small>`;
  }

  function sync(stateInfo) {
    if (!screenModule) { loadScreen().then(() => { if (frame.root.dataset.scene === "board") sync(stateInfo); }); return; }
    // 盤の上の小窓（確かめ・見方）
    const dialog = document.querySelector("#modal.show");
    if (!!dialog !== modalOn) {
      modalOn = !!dialog;
      modalHost.hidden = !modalOn;
      if (modalOn) { modal.pane.hidden = false; modal.enter(); } else { modal.leave(); modal.pane.hidden = true; modalKeys = []; }
    }
    if (modalOn) {
      modal.sync(stateInfo);
      frame.setChips(modalKeys.filter((key) => key.id !== "close").map((key) => ({ id: `m:${key.id}`, icon: "dots", label: key.label })));
      const close = modalKeys.find((key) => key.id === "close");
      frame.setPad({ dirs: ["up", "down"], a: close ? { face: "close" } : null });
      return;
    }
    if (!pull()) return;
    frame.setAmbient("");
    frame.setAccent("#c3b0ff");
    frame.setHud("none");
    const next = signature();
    if (next !== sig) {
      const boardChanged = board !== lastBoard;
      lastBoard = board;
      render(next);
      if (!cam || boardChanged) { overview = false; requestAnimationFrame(() => home(false)); }
    }
    renderTutorial();
    padState();
  }

  return {
    name: "board",
    enter() {
      frame.picture.dataset.kind = "board";
      frame.over.append(root, modalHost);
      frame.over.hidden = false;
      modalOn = false; modalHost.hidden = true;
      sig = ""; cam = null; overview = false; sheet = false; lastBoard = null; cursor = null;
      refs.result.hidden = true; refs.sheet.hidden = true;
      loadScreen();
    },
    leave() { if (modalOn) { modal.leave(); modalOn = false; } ctl = null; peek = null; },
    sync,
    relayout() { if (peek) { render(); home(false); } },
    dir(dir) {
      if (modalOn) {
        const body = modalHost.querySelector(".rs-body");
        body?.scrollBy({ top: (dir === "up" ? -1 : 1) * body.clientHeight * 0.6, behavior: "smooth" });
        return;
      }
      if (!peek || sheet || !refs.result.hidden || tutorialButton(true)) return;
      if (overview) { overview = false; home(); padState(); return; }
      const to = stepFrom(NODE_BY_ID[cursor], dir);
      if (to) select(to.id);
    },
    a() {
      if (modalOn) { modalKeys.find((key) => key.id === "close")?.run?.(); return; }
      const next = tutorialButton(true);
      if (next) { next.click(); return; }
      if (!peek) return;
      if (sheet) { sheet = false; refs.sheet.hidden = true; padState(); return; }
      if (overview) { overview = false; home(); padState(); return; }
      const p = primary();
      if (p.run) { p.run(); refresh(); }
      else { refs.card.classList.remove("vb-nudge"); void refs.card.offsetWidth; refs.card.classList.add("vb-nudge"); }
    },
    chip(id) {
      if (id.startsWith("m:")) { modalKeys.find((key) => key.id === id.slice(2))?.run?.(); return; }
      if (!ctl) return;
      if (id === "tutorial-skip") tutorialButton(false)?.click();
      else if (id === "help") ctl.help();
      else if (id === "close") closeBoard();
      else if (id === "sum") { sheet = sheet === "sum" ? false : "sum"; refs.sheet.hidden = !sheet; if (sheet) renderSheet(); }
      else if (id === "zoom") { overview = !overview; home(); }
      padState();
    },
    tap() {},
  };
}
