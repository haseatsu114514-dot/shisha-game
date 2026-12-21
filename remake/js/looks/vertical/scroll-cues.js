import { el } from "../../core/util.js";
import { topDialog } from "./detect.js";

// 縦の外枠と、本編の操作部品をそのまま出す場面のスクロール欄。
// 配合の棚は左右に「前の葉」「次の葉」のボタンがあるので、矢印を重ねない。
const SHELL_PORTS = ".rs-body, .s-shop-filters, .vt-rows, .vt-choices, [data-prompt] .vt-text, .vth-page, .vth-shelf, .vth-recipes, .vt-loadout-cards, .vtc-mix-recall > div";
const NATIVE_PORTS = [
  "dialog[open], .shop-body, .shop-filters, .lime-chat, .log-list, .guide-body, .ss-list, .modal-box, .modal-body, .dm-panel, .sub-menu, .sub-panel, .vn-choices",
  ".gal-grid, .gal-tabs, .gal-characters, .gal-awards, .gal-viewer-content, .gal-comic-scroll, .recipe-detail-text, .gift-notes, .home-mix, .gh-page, .gb-board, .gb-side",
  ".bench-right, .bench-panel, .bench-guide-tip, .mix-list, .mix-side, .hole-chooser-scroll, .mix-taste, .rc-lines, .result-card, .wpour-info",
  ".ch3-map-sidebar, .chapter-clear, .result-screen, .rt-layout, .rt-detail-scroll, .rt-ranking, .review-body, .end-body, .tournament-board, .ballot-verdict, .judge-panel",
  ".trpg-library-books, .trpg-evidence, .trpg-evidence-list, .trpg-modal-body, .trpg-sheet-grid, .trpg-campaign-side, .trpg-hypothesis-evidence, .trpg-notes-grid",
  ".tf-preset-list, .tf-intro, .tf-pause, .tf-result, .tf-sheet, .axe-panel, .axe-setup-card, .axe-rules-scroll, .axe-coach-scroll, .axe-rules-card, .axe-dialog, .axe-result-card",
  ".bench-appearance-dialog, .bench-demo-card, .bench-demo-instructions, .audience-note, .pack-caption, .equipment-set-preview, .ht-side, .mix-recall > div",
  ".ch2-stop-card, .ch2-end-card, .ch2-error-card, .ch2-contest-actions, .ch2-contest, .ch2-contest-board, .pb-dialog, .pb-swatches, .xs-track, .xs-slide",
  ".trpg-campaign, .axe-game, .axe-side, .axe-menu, .axe-score-tiles, .tf-layer, .xfer-box, .dr-card, .dr-howto, .camel-card, .rn-panel, .ri-panel, .ichi-detail-text, .ichi-feed > ul, .ichi-help ul, .pks-tool-panels, .tt-help-groups",
].join(", ");
const scrollable = value => value === "auto" || value === "scroll";

// 祖先のスクロールやクリップを含めて、操作できる欄の見えている部分だけに描く。
function visibleBox(port, dialog) {
  let { left, top, right, bottom } = port.getBoundingClientRect();
  left = Math.max(0, left);
  top = Math.max(0, top);
  right = Math.min(innerWidth, right);
  bottom = Math.min(innerHeight, bottom);
  // 最前面の dialog は、DOM 上でその外にある先祖のクリップを受けない。
  const parent = port === dialog ? null : port.parentElement;
  for (let node = parent; node && node !== document.body; node = node === dialog ? null : node.parentElement) {
    const style = getComputedStyle(node);
    if (style.overflowX === "visible" && style.overflowY === "visible") continue;
    const rect = node.getBoundingClientRect();
    if (style.overflowX !== "visible") {
      left = Math.max(left, rect.left);
      right = Math.min(right, rect.right);
    }
    if (style.overflowY !== "visible") {
      top = Math.max(top, rect.top);
      bottom = Math.min(bottom, rect.bottom);
    }
  }
  if (right - left < 14 || bottom - top < 14) return null;
  if (!port.contains(document.elementFromPoint((left + right) / 2, (top + bottom) / 2))) return null;
  return { left, top, width: right - left, height: bottom - top };
}

// 印は商品・選択肢のDOMの外に置く。タップやキー操作、欄の scrollHeight に影響させない。
export function createScrollCues(shell, motionLayer) {
  const layer = el("div.vt-scroll-cues", { "aria-hidden": "true" });
  const cues = new Map();
  let ports = [];
  let dialog = null;
  let frame = 0;

  function paint() {
    frame = 0;
    if (!ports.length && !cues.size) return;
    const wanted = new Set();
    const origin = layer.getBoundingClientRect();
    // transform で拡縮配置された本編の <dialog> でも同じ画面位置へ置く。
    const scaleX = origin.width ? layer.clientWidth / origin.width : 1;
    const scaleY = origin.height ? layer.clientHeight / origin.height : 1;
    for (const port of ports) {
      if (!port.isConnected || port.closest("#vt-measure") || !port.clientWidth || !port.clientHeight) continue;
      const maxY = port.scrollHeight - port.clientHeight;
      const maxX = port.scrollWidth - port.clientWidth;
      if (maxY <= 1 && maxX <= 1) continue;
      const style = getComputedStyle(port);
      const y = maxY > 1 && scrollable(style.overflowY);
      const x = maxX > 1 && scrollable(style.overflowX);
      if (!x && !y) continue;
      const bounds = visibleBox(port, dialog);
      if (!bounds) continue;
      wanted.add(port);
      let cue = cues.get(port);
      if (!cue) {
        cue = el("div.vt-scroll-cue", [el("span.vt-scroll-rail"), el("span.vt-scroll-sides")]);
        cue.classList.toggle("on-shop-filters", port.classList.contains("s-shop-filters"));
        cues.set(port, cue);
        layer.append(cue);
      }
      Object.assign(cue.style, {
        left: (bounds.left - origin.left) * scaleX + "px",
        top: (bounds.top - origin.top) * scaleY + "px",
        width: bounds.width * scaleX + "px",
        height: bounds.height * scaleY + "px",
      });
      cue.toggleAttribute("data-up", y && port.scrollTop > 1);
      cue.toggleAttribute("data-down", y && port.scrollTop < maxY - 1);
      cue.toggleAttribute("data-left", x && port.scrollLeft > 1);
      cue.toggleAttribute("data-right", x && port.scrollLeft < maxX - 1);
      if (y) {
        const railHeight = Math.max(1, bounds.height * scaleY - 24);
        const fraction = Math.min(1, Math.max(12 / railHeight, port.clientHeight / port.scrollHeight));
        const progress = Math.max(0, Math.min(1, port.scrollTop / maxY));
        cue.style.setProperty("--thumb-size", fraction * 100 + "%");
        cue.style.setProperty("--thumb-top", (1 - fraction) * progress * 100 + "%");
      }
    }
    for (const [port, cue] of cues) {
      if (wanted.has(port)) continue;
      cue.remove();
      cues.delete(port);
    }
  }
  function schedule() {
    if (!frame && (ports.length || cues.size)) frame = requestAnimationFrame(paint);
  }
  document.addEventListener("scroll", schedule, true);
  window.addEventListener("resize", schedule);
  return {
    layer,
    sync(covered) {
      dialog = topDialog();
      const game = shell.hidden ? document.getElementById("stage") : shell;
      const scope = dialog || (motionLayer.childElementCount ? motionLayer : game);
      layer.classList.toggle("over-motion", scope === motionLayer);
      const host = dialog || document.body;
      if (layer.parentElement !== host) host.append(layer);
      const selectors = scope === shell ? SHELL_PORTS : NATIVE_PORTS;
      ports = scope && !covered ? [...scope.querySelectorAll(selectors)] : [];
      if (scope && !covered && scope.matches(selectors)) ports.unshift(scope);
      // 隠した欄には印を出さない。寸法を読む前に外し、出す印が無い画面で定期の計算を起こさない
      ports = ports.filter(port => !port.closest("[hidden]"));
      schedule();
    },
    stop() {
      document.removeEventListener("scroll", schedule, true);
      window.removeEventListener("resize", schedule);
      cancelAnimationFrame(frame);
      layer.remove();
    },
  };
}
