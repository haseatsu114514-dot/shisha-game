// 手帳の索引は位置を固定して、絵と文字だけを動かす。本文の再同期・開閉では再生しない。
import { el } from "../../core/util.js";
import { SE } from "../../core/audio.js";
import { calmFx, reducedMotion } from "../../daily/growth-fx.js";
import { flavorPackageArt } from "../../daily/shop-product-art.js";

function headerArt(pane, tab) {
  const strip = el("div.vt-index-art", { "aria-hidden": "true" });
  if (tab === "people") {
    // 未登場の相手を出さず、いま一覧にいる人の写真だけ。
    for (const face of [...pane.querySelectorAll("img.s-dm-face")].slice(0, 3)) {
      strip.append(el("img", { src: face.src, alt: "" }));
    }
  } else if (tab === "items") {
    const prefix = "sheet-menu-flavor-";
    const leaves = pane.querySelectorAll(`.s-dm-flavor[data-test^="${prefix}"]`);
    for (const leaf of [...leaves].slice(0, 3)) {
      strip.append(flavorPackageArt(leaf.dataset.test.slice(prefix.length), 36));
    }
    if (!strip.childElementCount) {
      for (const group of pane.querySelectorAll("img.s-dm-group-art")) strip.append(el("img", { src: group.src, alt: "" }));
    }
  } else if (tab === "status") {
    strip.append(el("i.vt-ember-portrait"));
  }
  return strip.childElementCount ? strip : null;
}

// 本文と読み上げには常に確定値を残し、数字が動く間だけ同じ位置に途中の値を重ねる。
function rollStatus(pane) {
  const numbers = [...pane.querySelectorAll(".s-dm-lv > :last-child, .s-dm-hidane .s-dm-big, .s-dm-board-row .s-dm-count")]
    .map((node, i) => ({
      node, value: parseInt(node.textContent, 10), delay: i * 65,
      from: node.closest(".s-dm-lv") ? 1 : 0,
    }))
    .filter(({ value, from }) => value > from);
  const start = performance.now();
  function step(now) {
    let active = false;
    for (const { node, value, delay, from } of numbers) {
      const t = Math.max(0, (now - start - delay) / 680);
      if (!node.isConnected || t >= 1) {
        delete node.dataset.rolling;
        continue;
      }
      const n = Math.round(value - (value - from) * (1 - t) ** 3);
      const next = node.textContent.replace(/^\d+/, String(n));
      if (node.dataset.rolling !== next) node.dataset.rolling = next;
      active = true;
    }
    if (active) requestAnimationFrame(step);
  }
  step(start);
}

export function syncNotebook(frame, pane, tab) {
  const last = frame.root.dataset.notebook || "";
  if (last === tab) return;
  frame.hud.querySelector(".vt-index-art")?.remove();
  if (!tab) {
    if (!frame.root.dataset.layout && !reducedMotion()) {
      const puff = el("i.vt-notebook-puff", { "aria-hidden": "true" });
      if (puff.animate) {
        frame.root.append(puff);
        puff.animate([{ opacity: .68 }, { opacity: 0, translate: "0 -16%", scale: 1.18 }],
          { duration: 370, easing: "ease-in-out" }).finished.catch(() => {}).finally(() => puff.remove());
      }
    }
    delete frame.root.dataset.notebook;
    delete frame.root.dataset.notebookCycle;
    return;
  }
  frame.root.dataset.notebook = tab;
  // 周回数の表示がある時は見出しの文字を優先。
  const cycle = frame.hud.querySelector(".vt-where b")?.textContent !== "メニュー";
  frame.root.toggleAttribute("data-notebook-cycle", cycle);
  if (!cycle) {
    const strip = headerArt(pane, tab);
    if (strip) frame.hud.append(strip);
  }
  if (reducedMotion()) return;
  if (tab === "status" && !calmFx()) rollStatus(pane);
  if (!last) {
    SE.page();
    [...frame.chips.querySelectorAll(".vt-chip")].slice(0, 4).forEach((chip, index) => {
      for (const part of chip.querySelectorAll("svg, span")) part.animate?.([
        { opacity: 0, translate: "-10px 12px", rotate: "-9deg" },
        { opacity: 1, translate: "0 -2px", offset: .75 },
        { translate: "0 0" },
      ], { delay: 220 + 55 * index, duration: 350, fill: "backwards", easing: "ease-out" });
    });
  }
  // 列の位置とタップ範囲は固定し、見えている絵を順に弾ませる。
  const rows = pane.querySelectorAll(tab === "people" ? ".s-dm-person .s-dm-face"
    : tab === "items" ? ".s-dm-group-art, .s-dm-equip-slot .rs-crop"
    : tab === "status" ? ".s-dm-board-art, .s-dm-hidane" : ".s-dm-agenda-art");
  [...rows].slice(0, 7).forEach((row, i) => row.animate?.([
    { opacity: 0, scale: ".74", rotate: i % 2 ? "12deg" : "-12deg" },
    { opacity: 1, scale: "1.08", offset: .73 }, { scale: "1" },
  ], { duration: 360, delay: i * 42, fill: "backwards", easing: "ease-out" }));
}

// アワード・設定は別の画面に渡す。押された絵だけを短く残し、切り替え自体は待たせない。
export function notebookAction(frame, id) {
  if (!frame.root.dataset.notebook || reducedMotion()) return;
  const icon = frame.chips.querySelector(`[data-id="${id}"] svg`);
  if (!icon?.animate) return;
  const mark = el("div.vt-index-mark", { "aria-hidden": "true", dataset: { action: id } }, [icon.cloneNode(true)]);
  frame.root.append(mark);
  const dial = id === "tab-config";
  const motion = mark.animate([
    { scale: dial ? ".5" : "1.85", rotate: dial ? "-110deg" : "-20deg", opacity: 0 },
    { scale: "1", rotate: "-6deg", opacity: 1, offset: .38 },
    { scale: "1", rotate: dial ? "20deg" : "-6deg", opacity: 1, offset: .62 },
    { scale: ".8", translate: "0 -12px", opacity: 0 },
  ], { duration: 480, easing: "ease-in-out" });
  motion.finished.catch(() => {}).finally(() => mark.remove());
}
