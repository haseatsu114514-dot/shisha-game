// 表彰と最終リザルトは本編が所有する。横持ちに戻した時は、動かしたノードを元の位置へ戻す。
import { el } from "../../core/util.js";
import { SE } from "../../core/audio.js";

const FAIL_HEADINGS = { cold: "冷え切った", burnt: "焦げた", leaf: "葉が尽きた" };

function arrangeRecord(table) {
  const marks = new Map();
  const keep = node => {
    if (!node) return null;
    const mark = document.createComment("");
    node.before(mark);
    marks.set(node, mark);
    return node;
  };
  const $ = selector => table.querySelector(selector);
  const added = [];
  function review(title, content, triggerClass) {
    const heading = el("h2", { text: title, tabindex: "-1" });
    const body = el("div.review-body", { tabindex: "0" }, content.filter(Boolean));
    const dialog = el("dialog.review", { "aria-label": title }, [
      heading, body,
      el("button", { type: "button", text: "閉じる", onclick: () => dialog.close() }),
    ]);
    function onBackdrop(event) {
      if (event.target !== dialog) return false;
      const { left, top, right, bottom } = dialog.getBoundingClientRect();
      return event.clientX < left || event.clientX > right || event.clientY < top || event.clientY > bottom;
    }
    let startedOnBackdrop = false;
    dialog.addEventListener("pointerdown", event => { startedOnBackdrop = onBackdrop(event); });
    dialog.addEventListener("click", event => {
      if (startedOnBackdrop && onBackdrop(event)) dialog.close();
      startedOnBackdrop = false;
    });
    const trigger = el(`button.${triggerClass}`, { type: "button", text: title, "aria-haspopup": "dialog", onclick: () => {
      dialog.showModal();
      heading.focus({ preventScroll: true });
      body.scrollTop = 0;
    } });
    table.append(dialog);
    added.push(dialog, trigger);
    return trigger;
  }

  const summary = table._craftSummary || null;
  const rank = summary?.rank ?? (Number(table.dataset.rank) || 0);
  const failed = summary?.failed || null;

  // 投票内訳モーダル（本編の .rt-votes と決定理由をそのまま収める）
  const breakdown = [...table.querySelectorAll(".rt-row")].map(row => {
    const name = row.querySelector(".rt-name")?.firstChild?.textContent || "";
    const votes = row.querySelector(".rt-votes");
    return votes ? el("p", [el("strong", { text: name }), document.createTextNode("　"), keep(votes)]) : null;
  }).filter(Boolean);
  const reason = $(".tournament-result-reason");
  if (reason) breakdown.push(keep(reason));
  const rankingHead = $(".rt-ranking-head");
  if (rankingHead && breakdown.length) rankingHead.prepend(review("投票の内訳", breakdown, "vote-breakdown"));

  // 詳細・審査員評モーダル（本編の工程札・審査員評・減点理由・完成品中身をそのまま収める）
  const detail = $(".rt-detail-scroll");
  const rankBadge = detail?.querySelector('[data-test="craft-final-rank"]');
  const nextTip = detail?.querySelector(".rt-next-tip");
  const goodPoint = detail?.querySelector(".rt-good-point");
  const save = $(".rt-save");
  const nextBtn = $('[data-test="result-next"]');
  const extraParts = detail
    ? [...detail.children].filter(node => !node.matches("h4, .rt-part.total, .rt-next-tip, .rt-good-point, .rt-save"))
    : [];
  const reviewDialogTrigger = extraParts.length
    ? review("審査員評・詳細", extraParts.map(keep), "review-more")
    : null;

  // 上段：はじめ立ち絵＋見出し＋ランク紋章＋総合点（本編のランク・総合点をそのまま表示）
  const heading = FAIL_HEADINGS[failed] || "一台、完成。";
  const portrait = failed ? "sad" : "smile";
  const eyebrow = rank ? `SMOKE CROWN CUP · ${rank === 1 ? "優勝" : `${rank}位`}` : "SMOKE CROWN CUP";
  const gradeNode = rankBadge
    ? keep(rankBadge)
    : summary?.grade
      ? el("img.vtr-grade", { src: `img/ui/craft-rank/rank-${summary.grade}.webp`, alt: `ランク ${summary.grade}` })
      : null;
  const totalText = Number.isFinite(summary?.total) ? `総合　${summary.total.toFixed(1)}` : "";
  const finish = el("section.vtr-finish", [
    el("img", { src: `img/sprites/characters/hajime/chr_hajime_${portrait}.webp`, alt: "はじめ" }),
    el("div", [
      el("span.vtr-eyebrow", { text: eyebrow }),
      el("h1", { text: heading }),
      gradeNode,
      totalText ? el("b.vtr-total", { text: totalText }) : null,
    ]),
  ]);

  // 下段：タブ切替（工程の評価／一台の特性／最終順位）＋改善案＋次へ＋保存・詳細
  const workRows = (summary?.work || []).filter(([, value]) => Number.isFinite(value));
  const tasteRows = (summary?.taste || []).filter(([, value]) => Number.isFinite(value));
  const ranking = $(".rt-ranking");
  const panel = el("div.vtr-panel", { "aria-live": "polite" });
  const rankingView = el("div.vtr-standings", [
    keep(ranking),
    goodPoint ? keep(goodPoint) : null,
  ]);
  const fallbackParts = !workRows.length
    ? extraParts.filter(node => node.matches(".rt-part")).map(node => [
      node.querySelector("span")?.textContent || "",
      node.querySelector("b")?.textContent || "",
    ])
    : [];

  const renderBars = (rows, drawFeelText = null) => {
    const items = rows.map(([name, value]) =>
      el("div", [
        el("span", { text: name }),
        el("i", { style: { "--score": `${Math.max(0, Math.min(100, value))}%` } }),
        el("b", { text: String(Math.round(value)) }),
      ]));
    if (drawFeelText) {
      items.push(el("div.vtr-draw-row", [
        el("span", { text: "吸い感" }),
        el("strong", { text: drawFeelText }),
      ]));
    }
    return el("div.vtr-scores", items);
  };

  const workPanel = workRows.length
    ? renderBars(workRows)
    : el("div.vtr-scores", fallbackParts.map(([name, mark]) =>
      el("div", [el("span", { text: name }), el("b", { text: mark })])));
  const tastePanel = tasteRows.length || summary?.drawFeel
    ? renderBars(tasteRows, summary?.drawFeel)
    : null;

  const tabDefs = [
    ["工程の評価", "work", workPanel],
    tastePanel ? ["一台の特性", "taste", tastePanel] : null,
    ranking ? ["最終順位", "standings", rankingView] : null,
  ].filter(Boolean);

  panel.append(...tabDefs.map(([, , node]) => node));

  const tabs = tabDefs.map(([text, id], index) => el("button", {
    type: "button", text, dataset: { tab: id },
    onclick() { SE.click(); select(index); },
  }));

  function select(index) {
    const [, id] = tabDefs[index] || tabDefs[0];
    tabs.forEach((tab, i) => tab.setAttribute("aria-pressed", String(i === index)));
    tabDefs.forEach(([, , node], i) => { node.hidden = i !== index; });
    panel.dataset.tab = id;
    panel.scrollTop = 0;
  }
  select(0);

  const switchBar = save || reviewDialogTrigger
    ? el("div.vtr-switch", [keep(save), reviewDialogTrigger])
    : null;

  const reviewSection = el("section.vtr-review", [
    el("nav.vtr-tabs", { "aria-label": "評価の切り替え" }, tabs),
    panel,
    nextTip ? keep(nextTip) : null,
    el("div.result-actions", [keep(nextBtn)]),
    switchBar,
  ]);

  table.append(finish, reviewSection);
  added.push(finish, reviewSection);

  return () => {
    table.querySelector("dialog.review[open]")?.close();
    for (const [node, mark] of marks) mark.replaceWith(node);
    for (const node of added) node.remove();
  };
}

export function createTournamentResultScene() {
  let current = null, restore = null, illustration = null;
  function poster(img) {
    if (img === illustration) return;
    illustration?.removeAttribute("srcset");
    illustration = img;
    if (img) img.srcset = "img/ui/conversation_cutin/hajime_grateful.webp";
  }
  function sync() {
    poster(document.querySelector('.ts-splash[data-portrait="grateful"] .ts-splash-bust img'));
    const next = document.querySelector("#screen > .result-table:not(.done)");
    if (next === current) return;
    restore?.();
    current = next;
    restore = current && arrangeRecord(current);
  }
  return { native: true, enter: sync, sync, leave() {
    restore?.();
    current = restore = null;
    poster(null);
  } };
}
