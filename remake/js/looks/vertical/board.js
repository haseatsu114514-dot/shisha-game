// 心得の盤の本編。意匠・座標・カメラは試遊と共用し、遊び方・保存は既存の boardControl に任せる。
import { el } from "../../core/util.js";
import { state } from "../../core/state.js";
import {
  BOARD_KEYS, BOARD_JA, HIDANE_NAME, FEATURES, NOTABLES, perkIcon,
  HUB, NODE_BY_ID, boardNodes, perkOf, statCount, statTotal, perkTotals, lessonKnown, lessonHeartNeed, hasMet, boardRoutes, isRivalLesson,
  paymentFor, spendableHidane,
} from "../../core/growth-board.js";
import { HIDANE_KEYS, gaugeInfo } from "../../core/growth.js";
import { displayName, faceIconUrl } from "../../core/data.js";
import { paginateForBox } from "../../vn/layout.js";
import { createSheetMirror } from "./sheet-mirror.js";
import { escapeHtml as esc, textOf } from "./frame.js";
import { byID as points, maps, emberEdgePath } from "../../ui/ember-board-layout.js";
import { camera } from "../../ui/ember-board-camera.js";
import { emberIcon as mark, emberAccent, emberClasp, emberMount, emberEmblem, emberDust } from "../../ui/ember-board-art.js";

// 公開バンドルではモジュールの場所が変わるので、ゲームのページを基準にする。
const art = (name) => `img/ui/growth_board/${name}.webp`;
const image = (src, glyph = "", cls = "") =>
  `<img class="${cls}" src="${esc(src)}" alt="" draggable="false">${glyph ? `<span class="vb-image-fallback" aria-hidden="true">${esc(glyph)}</span>` : ""}`;
// 盤の色（本編 daily/growth-fx.js の HIDANE_COLOR と同じ意味: 紅・蒼・翠・白金）
const COLOR = { any: "#ffe9b8", body: "#ff8a5c", sense: "#6fc3ff", wisdom: "#6fe0a0" };
const HEADING = { left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1] };
/** その盤で、はじめにカーソルを置くマス: 紋のすぐ上（無ければ紋の隣）。 */
const startNode = (board) => { const sides = boardNodes(board).filter((n) => n.links.includes(HUB)); return (sides.find((n) => n.gx === 0 && n.gy === -1) || sides[0])?.id || null; };
/** 十字キーの行き先: その向きの斜め45度までの中で、いちばん近いマス（真っ直ぐと、線でつながった隣を先に）。 */
function stepFrom(from, dir) {
  if (!from) return null;
  const origin = points[from.id], [hx, hy] = HEADING[dir];
  let best = Infinity, to = null;
  for (const n of maps[from.board]) {
    const dx = n.gx - origin.gx, dy = n.gy - origin.gy, along = dx * hx + dy * hy, across = Math.abs(dx * hy - dy * hx);
    if (along <= 0.015 || across > along * 1.18) continue;
    const score = along + across * 1.5 - (from.links.includes(n.id) ? 0.4 : 0);
    if (score < best) { best = score; to = n; }
  }
  return to;
}
const whoName = (who) => (who === "sumi" ? "スミさん" : displayName(who, state));
// 灯したマスに火が入る動きの長さ（共通の意匠の .fresh と揃える）。
const FRESH_MS = 600;
const STATUS_WORD = { unlocked: "灯してある", pending: "組み直しで灯した", sealed: "まだ灯せない", far: "道がまだ", short: "火種が足りない", available: "今灯せる" };

// 効き方を見せる図。量・速度は説明用で、採点やプレイ中のゲージには触れない。
function demoKind(node) {
  if (node.id === "K21") return "ring";
  if (node.perk === "pull") return "heat";
  return ["stamina", "heat", "gauge", "breath"].includes(node.perk) ? node.perk : "";
}

function effectDemo(node) {
  const kind = demoKind(node);
  if (!kind) return "";
  const picture = (on) => `<span class="eb-sample${on ? " on" : ""}"><b>${on ? "点灯後" : "点灯前"}</b>
    <i class="eb-example"><i></i></i></span>`;
  return `<div class="eb-demo" data-demo="${kind}" aria-hidden="true"><b>効果のイメージ</b>
    ${picture(false)}${mark("more")}${picture(true)}</div>`;
}

let screenModule = null;
const loadScreen = () => screenModule ? Promise.resolve(screenModule)
  : import("../../daily/growth-board-screen.js").then((module) => { screenModule = module; return module; });

/** 本編の盤が開いているか。 */
export const boardOpen = () => !!document.querySelector("#fx > .gboard");

export function createBoardScene(frame) {
  const root = el("section.vb.eb-board.eb-main", { "aria-label": "心得の盤", role: "dialog", "aria-modal": "true", tabIndex: -1, dataset: { test: "vt-board" } });
  // 読めた画像だけ見せる。読み込み中と失敗時は画像の代わりに文字を残す。
  root.addEventListener("load", ({ target }) => {
    if (target.tagName === "IMG" && target.naturalWidth > 0) target.dataset.ready = "";
  }, true);
  root.innerHTML = `
    <header>
      <div class="eb-title">${emberEmblem}<h1>心得の盤</h1><span class="eb-level" data-slot="lv"></span></div>
      <button type="button" class="eb-wallet" data-slot="wallet" data-act="help" data-test="vt-board-wallet" aria-label="火種と盤の見方"></button>
      <div class="utilities">
        <button type="button" data-act="sum" aria-label="育成のまとめ" data-test="vt-chip-sum">${mark("summary")}</button>
        <button type="button" data-act="leave" aria-label="戻る" data-test="vt-board-close">${mark("back")}<span class="eb-sr">戻る</span></button>
        <button type="button" class="eb-help" data-act="help" aria-label="盤の見方" data-test="vt-chip-help">?</button>
      </div>
    </header>
    <nav class="eb-tabs" role="tablist" aria-label="盤を切り替える" data-slot="tabs"></nav>
    <div class="eb-map" data-slot="view" role="region" aria-label="マスの配置">
      <div class="eb-dust" aria-hidden="true"></div>
      <div class="eb-painting" aria-hidden="true"><div class="motif"></div></div>
      <div class="eb-plane">
        <svg class="roads" viewBox="-650 -700 1300 1300" aria-hidden="true"></svg>
        <div class="eb-nodes"></div>
        <div class="vb-pops" aria-hidden="true"></div>
      </div>
      <div class="vb-pend" data-slot="pend" hidden></div>
      <aside class="vb-tut" data-slot="tut" aria-label="はじめての盤の案内" hidden></aside>
    </div>
    <div class="tools" aria-label="盤の操作">
      <button type="button" class="eb-next" data-act="next" data-test="vt-board-next">${mark("next")}<span>灯せるマス</span>${mark("more")}</button>
      <div class="zoom">
        <button type="button" class="eb-out" data-act="out" data-test="vt-board-zoom-out" aria-label="縮小">${mark("out")}</button>
        <button type="button" class="eb-in" data-act="in" data-test="vt-board-zoom-in" aria-label="拡大">${mark("in")}</button>
        <button type="button" class="eb-overview" data-act="zoom" data-test="vt-chip-zoom">${mark("overview")}<span>全体</span></button>
      </div>
    </div>
    <section class="eb-card vb-card" data-slot="card" data-test="vt-board-card" aria-label="選んだマス"></section>
    <div class="vb-sheet" data-slot="sheet" role="dialog" aria-modal="true" aria-label="心得の盤の詳細" hidden></div>
    <div class="vb-result" data-slot="result" role="status" hidden></div>`;
  const q = (selector) => root.querySelector(selector);
  emberDust(q(".eb-dust"));
  const refs = {
    view: q('[data-slot="view"]'), lines: q(".roads"), nodes: q(".eb-nodes"), pops: q(".vb-pops"), wallet: q('[data-slot="wallet"]'),
    lv: q('[data-slot="lv"]'), tabs: q('[data-slot="tabs"]'), card: q('[data-slot="card"]'), pend: q('[data-slot="pend"]'), tut: q('[data-slot="tut"]'),
    sheet: q('[data-slot="sheet"]'), result: q('[data-slot="result"]'), next: q(".eb-next"), out: q(".eb-out"),
    grow: q(".eb-in"), overview: q(".eb-overview"),
  };
  // 盤の上の小窓（確かめ・見方）の写し
  const modalHost = el("div.vt-sheet-host.vt-board-modal", { hidden: true, dataset: { paint: "hd", scene: "sheet" } });
  const modalTop = el("div.vt-sheet-top"), modalBottom = el("div.vt-sheet-bottom");
  modalHost.append(modalTop, modalBottom);
  let modalKeys = [];
  const modal = createSheetMirror({ top: modalTop, bottom: modalBottom, setStatus() {}, setKeys(items) { modalKeys = items; } });
  modalBottom.append(modal.pane);
  let modalOn = false;

  let ctl = null, peek = null, v = null, board = "body", cursor = null, sheet = false, sig = "", lastBoard = null;
  let shownNodes = null, guide = [], sheetReturn = null, lastCard = "";
  let choicePage = 0;
  const fresh = new Map();
  const u = () => frame.root.getBoundingClientRect().width / 39;
  const statusOf = (n) => n && ctl ? ctl.statusOf(n.id) : null;
  const hiddenSkill = (n) => n.kind === "skill" && ctl?.revealOf(n.id) === "hidden";
  const cam = camera(refs.view, () => points[cursor], {
    onChange: ({ fit, mini, canShrink, canGrow }) => {
      root.dataset.far = String(mini);
      refs.overview.querySelector("span").textContent = fit ? "寄る" : "全体";
      refs.out.disabled = !canShrink;
      refs.grow.disabled = !canGrow;
    },
    canInteract: (event) => !!peek && !sheet && !modalOn && !event.target.closest(".vb-pend, .vb-tut"),
  });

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
  function render() {
    const focusId = root.contains(document.activeElement) ? document.activeElement.dataset.test : "";
    root.dataset.board = board;
    root.style.setProperty("--bc", COLOR[board]);
    renderTop();
    renderBoard();
    renderCard();
    renderPend();
    if (sheet) renderSheet();
    if (focusId) root.querySelector(`[data-test="${CSS.escape(focusId)}"]:not(:disabled)`)?.focus({ preventScroll: true });
  }

  function renderTop() {
    const backLabel = peek.place === "menu" ? "育成へ" : "戻る";
    const back = q('[data-act="leave"]');
    back.setAttribute("aria-label", backLabel);
    back.querySelector("span").textContent = backLabel;
    const info = gaugeInfo(peek.g);
    refs.lv.innerHTML = `Lv. <b>${info?.level ?? 1}</b>`;
    refs.lv.setAttribute("aria-label", `レベル${info?.level ?? 1}`);
    refs.wallet.innerHTML = HIDANE_KEYS.map((k) => `<span class="vb-fire" aria-label="${HIDANE_NAME[k]} ${v.hidane[k] || 0}">
      ${image(art(`hidane_${k}`), "", "fire")}<small>${HIDANE_NAME[k]}</small><b>${v.hidane[k] || 0}</b></span>`).join("");
    refs.tabs.innerHTML = BOARD_KEYS.map((k) => {
      const count = statCount(k, v.unlocked), ready = peek.canLight && boardNodes(k).some((n) => statusOf(n) === "available");
      return `<button type="button" role="tab" tabindex="${k === board ? 0 : -1}" data-act="tab" data-tab="${k}" data-board="${k}" aria-selected="${k === board}" aria-label="${BOARD_JA[k]}盤 ${count} / ${statTotal(k)}" data-test="vt-board-tab-${k}">
        ${mark(k)}<strong>${BOARD_JA[k]}</strong><span>${count}<small> / ${statTotal(k)}</small></span>${ready ? "<i class='eb-ready' aria-hidden='true'></i>" : ""}</button>`;
    }).join("");
    refs.next.querySelector("span").textContent = guide.length ? `道順 ${guide.length}マス` : "灯せるマス";
    refs.next.setAttribute("aria-label", guide.length ? "道順を閉じる" : "灯せるマス");
  }

  function stone(node) {
    if (node.kind === "lesson" && !lessonKnown(node, peek.g)) return emberClasp;
    if (node.kind === "lesson") {
      const color = emberAccent[node.who] || "#e4bbff";
      return `<span class="cameo" style="--accent:${color}">${image(nodeIcon(node), nodeGlyph(node), "face vb-ico")}${emberMount}</span>`;
    }
    return image(nodeIcon(node), nodeGlyph(node), node.kind === "gate" ? "fire vb-ico" : "vb-ico");
  }

  function renderBoard() {
    const nodes = maps[board], lit = (id) => id === HUB || v.unlocked.has(id), links = new Set(), edges = [];
    for (const n of nodes) {
      for (const id of n.links) {
        const key = [n.id, id].sort().join(":");
        if (links.has(key)) continue;
        links.add(key);
        const other = id === HUB ? { gx: 0, gy: 0 } : points[id];
        if (!other || (id !== HUB && other.board !== board)) continue;
        const path = (guide.includes(n.id) && (guide.includes(id) || lit(id))) || (guide.includes(id) && lit(n.id));
        const cls = lit(n.id) && lit(id) ? "lit" : path ? "route" : lit(n.id) || lit(id) ? "near" : "";
        edges.push(`<path class="${cls}" d="${emberEdgePath(board, n, other)}"/>`);
      }
    }
    refs.lines.innerHTML = edges.join("");
    const hub = `<span class="hub" aria-hidden="true">${image(art(`hub_${board}`))}${image(art(`hidane_${board}`), "", "fire")}</span>`;
    refs.nodes.innerHTML = hub + nodes.map((n) => {
      const st = statusOf(n), current = cursor === n.id, unknown = n.kind === "lesson" && !lessonKnown(n, peek.g);
      const secret = hiddenSkill(n);
      const age = fresh.has(n.id) ? Date.now() - fresh.get(n.id) : Infinity, glow = age < FRESH_MS;
      const kind = n.peak ? "peak" : n.kind;
      const icon = st === "unlocked" ? mark("check") : st === "pending" ? "＋" : st === "sealed" && !unknown ? mark("lock")
        : !secret && (n.kind === "skill" || n.cost > 1) ? image(art("hidane_any"), "", "fire") + n.cost : "";
      const name = unknown ? "まだ見ぬ人" : (ctl.nodeTitle(n.id) || n.id);
      return `<button type="button" class="node vb-node k-${kind} ${kind} s-${st}${unknown ? " unknown" : ""}${n.notable ? " notable" : ""}${guide.includes(n.id) ? " trail" : ""}${glow ? " fresh" : ""}"
        data-act="node" data-id="${n.id}" data-status="${st}" aria-pressed="${current}" tabindex="${current ? 0 : -1}"
        style="left:calc(var(--cell) * ${n.gx});top:calc(var(--cell) * ${n.gy})${glow ? `;animation-delay:${-age}ms` : ""}"
        aria-label="${esc(name)}（${STATUS_WORD[st] || ""}）" data-test="vt-board-node-${n.id}">
        <i class="gem">${stone(n)}</i>${n.feature || n.notable ? '<i class="star">✦</i>' : ""}
        ${icon ? `<em aria-hidden="true">${icon}</em>` : ""}${current ? '<i class="cursor" aria-hidden="true"></i>' : ""}
      </button>`;
    }).join("");
  }

  /** アクションは本編が提示した状態でだけ有効。道順は表示だけで点灯・保存しない。 */
  function primary() {
    const node = NODE_BY_ID[cursor];
    if (!node || !peek) return { text: "マスを選ぶ", run: null };
    const st = statusOf(node), id = node.id;
    if (st === "available" && peek.canLight) return { text: node.kind === "lesson" ? "習得する" : "灯す", run: () => lightBy(() => { if (peek.selected !== id) ctl.tap(id); ctl.light(id); }), flame: true };
    if (peek.rebuilding) return { text: "決定", run: () => decide() };
    if (st === "far" && (!hiddenSkill(node) && (node.kind !== "lesson" || lessonKnown(node, peek.g)))) {
      return { text: "道順を見る", run: () => {
        const path = boardRoutes(board, v.unlocked)(id)?.path;
        guide = Array.isArray(path) ? path : [];
        if (guide.length) { select(guide[0], { preserveGuide: true, fit: true }); }
      } };
    }
    return { text: st === "unlocked" ? "灯してある" : stateChips(node, st).word, run: null };
  }

  /** 払う火の札（火の絵と数）。pay は { any: 1 } や { body: 1 } */
  const price = (pay) => Object.entries(pay || {}).filter(([, n]) => n > 0).map(([k, n]) =>
    `<span class="vb-price k-${k}" aria-label="${esc(HIDANE_NAME[k])}${n}">${image(art(`hidane_${k}`), HIDANE_NAME[k].slice(0, 1))}<b>${n}</b></span>`).join("");
  const emberPrice = (pay) => Object.entries(pay || {}).filter(([, n]) => n > 0).map(([k, n]) =>
    `<span class="cost eb-price vb-price" aria-label="${esc(HIDANE_NAME[k])} ${n}">${image(art(`hidane_${k}`), "", "fire")}${esc(HIDANE_NAME[k])} <b>× ${n}</b></span>`).join("");
  /** そのマスを灯すのに要る火（今の払い方ではなく、マスの値段）。色のマスは色の火、それ以外は火種 */
  const ownPrice = (node) => price(node.kind === "gate" ? { [node.board]: node.cost } : { any: node.cost });

  /**
   * 今の状態の札（2026-12-11 オーナー「システム的にさらにわかりやすく」SBD167）。どのマスも同じ言葉・同じ色・同じ場所で、
   * 「状態の一語」＋「払う火」＋「次にすること（短い添え書き）」を出す。文で説明していた今の状態（本編の stateText）の代わり。
   */
  function stateChips(node, st) {
    if (st === "unlocked") return { word: node.kind === "lesson" ? "身についた" : "灯した", tone: "lit" };
    if (st === "pending") return { word: "組み直し中", tone: "pending", hint: "「決定」で確定" };
    if (node.kind === "lesson" && !lessonKnown(node, peek.g)) return { word: hasMet(node.who) ? "物語の先" : "未対面", tone: "lock" };
    if (hiddenSkill(node)) return { word: "まだ現れていない", tone: "lock" };
    if (st === "available") {
      const pay = paymentFor(node, v.hidane, v.ctx);
      return peek.canLight ? { word: "今灯せる", tone: "ready", price: pay ? price(pay) : ownPrice(node) }
        : { word: "灯せる", tone: "ready", price: pay ? price(pay) : ownPrice(node), hint: "観音堂などで振り返ると灯せる" };
    }
    if (node.kind === "lesson" && st === "sealed") {
      if (isRivalLesson(node)) return { word: "勝負に勝つと", tone: "lock", price: ownPrice(node), hint: `${whoName(node.who)}と1対1で勝つ` };
      return { word: "仲良くなると", tone: "heart", price: ownPrice(node), hint: `${whoName(node.who)}と仲良くなる` };
    }
    if (st === "far") return { word: "道がまだ", tone: "far", price: ownPrice(node), hint: "線でつながった隣から" };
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
    if (!known) return { kind: "人のマス", name: hasMet(node.who) ? "まだ秘めた力" : "まだ見ぬ縁" };
    return { kind: `${whoName(node.who)}のスキル`, name: node.name };
  }

  function renderCard() {
    const node = NODE_BY_ID[cursor];
    if (!node) { refs.card.innerHTML = ""; lastCard = ""; return; }
    const st = statusOf(node), perk = perkOf(node), known = lessonKnown(node, peek.g), hidden = hiddenSkill(node);
    const unknown = node.kind === "lesson" && !known;
    const { kind, name } = titleOf(node);
    const status = stateChips(node, st), action = primary();
    const effect = node.kind === "stat" || node.kind === "gate" ? perk?.short
      : hidden ? "物語が進むと盤に現れる"
        : unknown ? (hasMet(node.who) ? "物語が進むとスキルが見える" : "出会うと顔とスキルが分かる") : node.short;
    const note = node.feature ? `✦ ${FEATURES[node.feature].short}` : "";
    const side = st === "pending" ? '<button type="button" class="eb-undo" data-act="undo" data-test="vt-board-undo">やめる</button>' : "";
    const more = unknown || hidden ? "" : `<button type="button" data-act="detail" data-test="vt-board-detail">${demoKind(node) ? "効果を見る" : "詳しく"}${mark("more")}</button>`;
    const pay = st === "available" ? paymentFor(node, v.hidane, v.ctx) : null;
    const payment = (pay && peek.canLight ? emberPrice(pay) : status.price) || (!unknown && !hidden && st === "available" ? ownPrice(node) : "");
    const hint = status.hint ? `<span class="eb-hint">${esc(status.hint)}</span>` : "";
    const html = `<div class="eb-state" data-test="vt-board-state">
      <div class="copy"><div class="seal"><i class="vb-art">${stone(node)}</i></div>
        <div class="text"><div class="meta">${esc(node.kind === "lesson" && known ? whoName(node.who) : kind || "能力")}<span class="vb-chip">${esc(status.word)}</span></div>
          <h2>${esc(name || "")}</h2><p class="vb-effect">${esc(effect || "")}${note ? `<span class="feature">${esc(note)}</span>` : ""}</p></div>
        ${more}
      </div>
      <div class="action"><div class="eb-payment">${payment}${hint}${side}</div>
        <button type="button" class="eb-primary" data-act="primary" data-test="vt-board-primary"${action.run ? "" : " disabled"}>${action.flame ? mark("flame") : ""}${esc(action.text)}</button>
      </div>
      </div>`;
    refs.card.dataset.status = st;
    refs.card.style.setProperty("--accent", emberAccent[node.who] || "#e4bbff");
    refs.card.classList.toggle("unknown", unknown);
    refs.card.classList.toggle("character", node.kind === "lesson" && known);
    if (html !== lastCard) { refs.card.innerHTML = html; lastCard = html; }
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
      if (total?.sum > 0) paras.push([`この盤の「${total.name}」：${total.text}`, "dim"]);
    } else if (node.kind === "gate") {
      paras.push([perk?.text, "eff"], [`${HIDANE_NAME[node.board]}などの色の火で灯す。灯すと、この先の道が開く`]);
    } else if (node.kind === "skill") {
      paras.push([node.text, "eff"], [`効く場面：${node.scene}　火種${node.cost}`, "dim"]);
    } else {
      paras.push([node.text, "eff"], [isRivalLesson(node) ? `${whoName(node.who)}と1対1のバトルで勝つと灯せる　火種${node.cost}` : lessonHeartNeed(node) ? `${whoName(node.who)}と仲良くなると灯せる　火種${node.cost}` : `道が届けば灯せる　火種${node.cost}`, "dim"]);
    }
    refs.sheet.innerHTML = `<div class="vb-sheet-card vb-detail" style="--bc:${COLOR[node.board]}" data-test="vt-board-detail-sheet">
      <div class="vb-card-head k-${node.kind}"><span class="vb-art">${image(nodeIcon(node), nodeGlyph(node))}</span>
        <div class="vb-name">${kind ? `<small>${esc(kind)}</small>` : ""}<b>${esc(name || "")}</b></div>
        <div class="vb-state s-${st}">${chipsHtml(stateChips(node, st))}</div></div>
      ${effectDemo(node)}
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

  // まず各盤から一つ。人物の技や、効果を見比べられるマスを先に並べ、残りも3件ずつ選べる。
  function availableChoices() {
    if (!peek.canLight) return [];
    const priority = n => n.kind === "lesson" ? 0 : demoKind(n) ? 1 : 2;
    const pools = [board, ...BOARD_KEYS.filter(k => k !== board)].map(k =>
      boardNodes(k).filter(n => statusOf(n) === "available" && !hiddenSkill(n)
        && (n.kind !== "lesson" || lessonKnown(n, peek.g))).sort((a, b) => priority(a) - priority(b)));
    const choices = [];
    while (pools.some(pool => pool.length)) {
      for (const pool of pools) if (pool.length) choices.push(pool.shift());
    }
    return choices;
  }

  function renderChoices(choices) {
    const pages = Math.ceil(choices.length / 3);
    choicePage %= pages;
    const rows = choices.slice(choicePage * 3, choicePage * 3 + 3).map(n => {
      const name = n.kind === "lesson" ? whoName(n.who) : titleOf(n).name;
      return `<button type="button" class="eb-choice" data-act="goal" data-tab="${n.board}" data-id="${n.id}" data-test="vt-board-choice-${n.id}">
        <i class="seal">${stone(n)}</i><span><b>${BOARD_JA[n.board]}・${esc(name)}</b>
        ${esc(perkOf(n)?.short || n.short || n.name)}</span>${mark("more")}</button>`;
    }).join("");
    refs.sheet.innerHTML = `<div class="vb-sheet-card eb-choices" data-test="vt-board-choices">
      <h2>今灯せるマス</h2><p>選ぶだけなら火種は減りません。</p>${rows}
      <div class="eb-choice-actions">
        ${pages > 1 ? `<button type="button" class="vb-btn" data-act="choices-more" data-test="vt-board-more">ほかの候補　${choicePage + 1}/${pages}</button>` : ""}
        <button type="button" class="vb-btn" data-act="sheet-close">盤へ戻る</button>
      </div></div>`;
  }

  /** 盤のまとめの札: その盤の恩恵の合計（組み直しで灯した分を含む）と、近い目的地（押すとそのマスへ）。 */
  function renderSheet() {
    if (sheet === "detail") { renderDetail(); return; }
    if (sheet === "choices") {
      const choices = availableChoices();
      if (choices.length) { renderChoices(choices); return; }
      sheet = "sum";
    }
    const totals = perkTotals(board, v.unlocked), base = perkTotals(board, new Set(peek.g.nodes));
    const perks = totals.map((p, i) => `<span class="vb-perk${p.sum > base[i].sum ? " up" : ""}" aria-label="${esc(p.name)}：${esc(p.text)}">
      ${image(art(`icons/${perkIcon(p.key)}`), p.glyph)}<small>${esc(p.name)}</small><i><i style="width:${p.max ? Math.round(p.sum / p.max * 100) : 0}%"></i></i></span>`).join("");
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
      const side = st === "available" ? `<em class="now">今</em>` : "";
      return `<button type="button" class="vb-goal k-${n.kind}" data-act="goal" data-id="${n.id}" aria-label="${esc(name)}"><span class="vb-goal-ico">${image(nodeIcon(n), nodeGlyph(n))}</span><b>${esc(name)}</b>${side}</button>`;
    }).join("");
    refs.sheet.innerHTML = `<div class="vb-sheet-card" style="--bc:${COLOR[board]}"><div class="vb-sum-head"><b>${BOARD_JA[board]}盤</b><span>${statCount(board, v.unlocked)}/${statTotal(board)}</span></div>
      <div class="vb-perks">${perks}</div><small class="vb-sum-label">近くのスキル（押すと、そのマスへ）</small><div class="vb-goals">${rows}</div>
      <button type="button" class="vb-btn" data-act="sheet-close">盤へ戻る</button></div>`;
  }

  /** 増えた能力の行（絵・名前・横棒ゲージの前→今）。before＝灯す前のマス、after＝灯した後のマス */
  function gainRows(lit, before, after) {
    const rows = [];
    for (const b of BOARD_KEYS) {
      if (!lit.some((n) => n.board === b && (n.kind === "stat" || n.kind === "gate"))) continue;
      const was = perkTotals(b, before), now = perkTotals(b, after);
      for (const p of now) {
        const prev = was.find((x) => x.key === p.key);
        const delta = p.sum - (prev?.sum || 0);
        if (delta > 0.001) rows.push({ p, was: prev?.sum || 0, now: p.sum });
      }
    }
    return rows.sort((a, b) => (b.now - b.was) / (b.p.max || 1) - (a.now - a.was) / (a.p.max || 1));
  }

  /** 灯した数と増えた能力の札（盤が閉じるまでの間に出す。本編の盤のまとめの札は見えない層に出ている） */
  function showResult(lit, before) {
    if (!lit.length) return;
    const after = new Set([...before, ...lit.map((n) => n.id)]);
    const skills = lit.filter((n) => n.kind === "skill" || n.kind === "lesson");
    const skillCards = skills.map((n, i) => `<li class="vb-new-skill" style="--i:${i}">
      <span class="vb-new-skill-icon">${image(nodeIcon(n), nodeGlyph(n))}</span>
      <span class="vb-new-skill-text"><small>スキルを覚えた</small><b>${esc(n.name)}</b></span>
      <em aria-hidden="true">NEW</em></li>`).join("");
    const rows = gainRows(lit, before, after).map(({ p, was, now }) => {
      const pct = (v) => p.max ? Math.max(0, Math.min(100, Math.round(v / p.max * 100))) : 0;
      return `<li>${image(art(`icons/${perkIcon(p.key)}`), p.glyph)}<span>${esc(p.name)}</span><span class="vb-gbar"><i class="was" style="width:${pct(was)}%"></i><i class="add" style="left:${pct(was)}%;width:${pct(now) - pct(was)}%"></i></span></li>`;
    });
    refs.result.innerHTML = `<div class="vb-result-card" style="--bc:${COLOR[lit[0].board]}">${image(art("burst_rays"), "", "vb-rays")}
      <small>LIGHT UP</small><strong>火を<b>${lit.length}</b>つ灯した</strong>${skillCards ? `<ul class="vb-new-skills">${skillCards}</ul>` : ""}${rows.length ? `<ul class="vb-gains">${rows.join("")}</ul>` : ""}</div>`;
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
    guide = guide.filter((id) => !peek.g.nodes.includes(id));
    const now = Date.now();
    for (const n of lit) fresh.set(n.id, now);
    setTimeout(() => { for (const n of lit) if (fresh.get(n.id) === now) fresh.delete(n.id); }, FRESH_MS);
    refs.pops.replaceChildren();
    lit.forEach((n, i) => {
      if (n.kind !== "skill" && n.kind !== "lesson") return;
      const { gx, gy } = points[n.id];
      const pop = el("b.vb-pop", { text: "覚えた", style: { left: `calc(var(--cell) * ${gx})`, top: `calc(var(--cell) * ${gy})`, animationDelay: `${i * 120}ms` } });
      pop.addEventListener("animationend", () => pop.remove());
      refs.pops.append(pop);
    });
  }

  function placeCamera({ overview = false, id = cursor } = {}) {
    if (shownNodes !== board) { shownNodes = board; cam.measure(maps[board]); }
    if (overview) cam.overview(true);
    else if (points[id]) cam.focus(points[id], true);
  }

  /** 見た目のカーソルを動かしても、選択と点灯の区別は本編の実装のまま。 */
  function select(id, { preserveGuide = false, fit = false } = {}) {
    if (!NODE_BY_ID[id] || !ctl) return;
    const fromNode = document.activeElement?.classList.contains("node");
    if (!preserveGuide) guide = [];
    cursor = id;
    if (peek.selected !== id) ctl.tap(id);
    pull();
    sig = "";
    render();
    lastBoard = board;
    placeCamera({ overview: fit, id });
    if (fromNode) refs.nodes.querySelector(`[data-id="${CSS.escape(id)}"]`)?.focus({ preventScroll: true });
  }

  function toggleSheet(kind) {
    const next = sheet === kind ? false : kind;
    if (!sheet && next) sheetReturn = document.activeElement?.dataset.test;
    sheet = next;
    refs.sheet.hidden = !sheet;
    for (const node of root.querySelectorAll(":scope > :not(.vb-sheet):not(.vb-result)")) node.inert = !!sheet;
    if (sheet) { renderSheet(); refs.sheet.querySelector("button")?.focus({ preventScroll: true }); }
    else if (sheetReturn) root.querySelector(`[data-test="${CSS.escape(sheetReturn)}"]`)?.focus({ preventScroll: true });
  }

  root.addEventListener("click", (event) => {
    const hit = event.target.closest("[data-act]");
    if (!hit) { if (event.target === refs.sheet) toggleSheet(false); return; }
    event.stopPropagation();
    if (!ctl) return;
    const act = hit.dataset.act, id = cursor;
    if (act === "sheet-close") { toggleSheet(false); return; }
    if (act === "more" && sheet) { hit.dataset.page = String((Number(hit.dataset.page) + 1) % Number(hit.dataset.pages)); fitTexts(refs.sheet, Infinity); return; }
    if (act === "choices-more" && sheet === "choices") {
      choicePage++; renderSheet(); refs.sheet.querySelector("button")?.focus({ preventScroll: true }); return;
    }
    if (act === "goal") {
      toggleSheet(false);
      select(hit.dataset.id);
      refs.nodes.querySelector('[aria-pressed="true"]')?.focus({ preventScroll: true });
      return;
    }
    if (sheet || modalOn || !refs.result.hidden) return;
    if (act === "tutorial-done") { tutorialButton(true)?.click(); return; }
    if (act === "tutorial-skip") { tutorialButton(false)?.click(); return; }
    if (act === "help") { ctl.help(); return; }
    if (act === "sum") { toggleSheet("sum"); return; }
    if (act === "zoom") { cam.overview(); return; }
    if (act === "out" || act === "in") { cam.zoom(act === "out" ? .81 : 1.23); return; }
    if (act === "next") {
      if (guide.length) { guide = []; render(); return; }
      choicePage = 0;
      toggleSheet("choices");
      return;
    }
    if (act === "primary") { primary().run?.(); refresh(); return; }
    if (act === "node") {
      // 同じマスをもう一度押す既存の点灯操作を残す。全体表示からは先にそのマスへ寄る。
      if (hit.dataset.id !== id || cam.fit) { select(hit.dataset.id); return; }
      lightBy(() => ctl.tap(id));
    } else if (act === "tab") {
      if (hit.dataset.board === board) return;
      ctl.setBoard(hit.dataset.board); cursor = null; guide = [];
    } else if (act === "detail") { toggleSheet("detail"); return; }
    else if (act === "undo") ctl.unlight(id);
    else if (act === "reset") ctl.reset();
    else if (act === "decide") decide();
    else if (act === "leave") { closeBoard(); return; }
    refresh();
  });

  // タブやコントローラーを外枠に戻さず、新しい画面内で循環させる。
  root.addEventListener("keydown", (event) => {
    if (modalOn) return;
    const tab = event.target.closest('[role="tab"][data-tab]');
    if (tab && ["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) {
      event.preventDefault(); event.stopPropagation();
      const last = BOARD_KEYS.length - 1;
      const index = event.key === "Home" ? 0 : event.key === "End" ? last
        : (BOARD_KEYS.indexOf(tab.dataset.tab) + (event.key === "ArrowRight" ? 1 : last)) % BOARD_KEYS.length;
      const id = `vt-board-tab-${BOARD_KEYS[index]}`;
      q(`[data-test="${id}"]`)?.click();
      q(`[data-test="${id}"]`)?.focus({ preventScroll: true });
      return;
    }
    if (event.key !== "Tab") return;
    const area = sheet ? refs.sheet : root;
    const buttons = [...area.querySelectorAll("button:not([disabled]):not([tabindex='-1'])")]
      .filter((b) => b.getClientRects().length && !b.closest("[hidden], [inert]"));
    if (!buttons.length) return;
    const current = buttons.indexOf(document.activeElement);
    if (current < 0 || (event.shiftKey ? current === 0 : current === buttons.length - 1)) {
      event.preventDefault();
      buttons[event.shiftKey ? buttons.length - 1 : 0].focus({ preventScroll: true });
    }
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
  /** 本編の盤を動かした後、同じ表示倍率で描き直す。 */
  function refresh() {
    if (!pull()) return;
    const boardChanged = board !== lastBoard;
    sig = ""; lastBoard = board;
    render();
    if (boardChanged || shownNodes !== board) placeCamera({ overview: true });
    renderTutorial();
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
    const primary = tutorialButton(true), skip = tutorialButton(false);
    const next = JSON.stringify([title, lines, count, wait, textOf(primary), textOf(skip)]);
    if (refs.tut.dataset.sig === next) return;
    refs.tut.dataset.sig = next;
    refs.tut.innerHTML = `<b>${esc(title)}</b>${lines.map((line) => `<p>${esc(line)}</p>`).join("")}<small>${esc([count, wait].filter(Boolean).join("　"))}</small>
      <div class="eb-tutorial-actions">${skip ? '<button type="button" data-act="tutorial-skip" data-test="vt-chip-tutorial-skip">説明を閉じる</button>' : ""}
      ${primary ? `<button type="button" data-act="tutorial-done">${esc(textOf(primary))}</button>` : ""}</div>`;
  }

  function sync(stateInfo) {
    if (!screenModule) { loadScreen().then(() => { if (frame.root.dataset.scene === "board") sync(stateInfo); }); return; }
    const dialog = document.querySelector("#modal.show");
    if (!!dialog !== modalOn) {
      modalOn = !!dialog;
      modalHost.hidden = !modalOn;
      root.inert = modalOn;
      if (modalOn) { modal.pane.hidden = false; modal.enter(); }
      else { modal.leave(); modal.pane.hidden = true; modalKeys = []; }
    }
    if (modalOn) { modal.sync(stateInfo); return; }
    if (!pull()) return;
    frame.setAccent("#c3b0ff");
    frame.setHud("none");
    const next = JSON.stringify([board, cursor, peek.pending, peek.g.nodes, v.hidane, peek.canLight, peek.rebuilding, u().toFixed(2)]);
    if (next !== sig) {
      const boardChanged = board !== lastBoard;
      sig = next; lastBoard = board;
      render();
      if (boardChanged || shownNodes !== board) requestAnimationFrame(() => { if (ctl && root.isConnected) placeCamera({ overview: true }); });
    }
    renderTutorial();
  }

  return {
    name: "board",
    layout: "full",
    enter() {
      frame.picture.dataset.kind = "board";
      frame.over.append(root, modalHost);
      frame.over.hidden = false;
      modalOn = false; modalHost.hidden = true; root.inert = false;
      sig = ""; sheet = false; root.querySelectorAll("[inert]").forEach((n) => { n.inert = false; }); lastBoard = null; cursor = null;
      shownNodes = null; guide = []; lastCard = ""; sheetReturn = null; cam.reset();
      refs.result.hidden = true; refs.sheet.hidden = true;
      frame.setAmbient(""); frame.setChips([]); frame.setPad({});
      root.focus({ preventScroll: true });
      loadScreen();
    },
    leave() { if (modalOn) { modal.leave(); modalOn = false; } cam.reset(); ctl = null; peek = null; },
    sync,
    relayout() { if (peek && shownNodes !== board) placeCamera({ overview: true }); },
    dir(dir) {
      if (modalOn) {
        const body = modalHost.querySelector(".rs-body");
        if (dir === "up" || dir === "down") body?.scrollBy({ top: (dir === "up" ? -1 : 1) * body.clientHeight * 0.6, behavior: "smooth" });
        return;
      }
      if (!peek || sheet || !refs.result.hidden || tutorialButton(true)) return;
      const to = stepFrom(NODE_BY_ID[cursor], dir);
      if (to) select(to.id);
    },
    a() {
      if (modalOn) { modalKeys.find((key) => key.id === "close")?.run?.(); return; }
      const next = tutorialButton(true);
      if (next) { next.click(); return; }
      if (!peek || !refs.result.hidden) return;
      if (sheet) { toggleSheet(false); return; }
      const action = primary();
      if (action.run) { action.run(); refresh(); }
    },
    back() {
      if (modalOn) {
        const close = modalKeys.find((key) => key.id === "close");
        if (close) close.run?.(); else modalHost.querySelector(".rs-foot button:not(.primary):last-child")?.click();
        return;
      }
      if (!peek || !refs.result.hidden) return;
      if (sheet) toggleSheet(false);
      else if (tutorialButton(true)) tutorialButton(false)?.click();
      else closeBoard();
    },
    tap() {},
  };
}
