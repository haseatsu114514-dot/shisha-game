import { el } from "../core/util.js";
import { layers } from "../core/ui.js";
import { SE } from "../core/audio.js";
import { sceneBg } from "../core/data.js";
import { catMeal } from "../minigames/tetsuko-shop.js";
import { visitorBookEntry, visitorYard } from "../minigames/tetsuko-visitors.js";
import { renderVisitorBook } from "../minigames/tetsuko-visitor-book.js";
import { withMinigameStyles } from "../minigames/minigame-styles.js";

export async function openCatVisitorBook(value, current) {
  const entry = visitorBookEntry(value);
  if (!entry) return;
  const { record, selected } = entry;
  await withMinigameStyles("tetsuko");
  if (!current() || !layers.modal) return;
  // 一覧は現在のセーブのコピーで読む。ふれあい・抽選・保存は始めない。
  const yard = visitorYard(record, null, value);
  const startDay = Number(value.flags?._ch3_intro?.startDay);
  const dayLabel = day => startDay && day >= startDay ? `東京 ${day - startDay + 1}日目` : "";
  const home = layers.modal;

  return new Promise(resolve => {
    let page = 0;
    const closeButton = el("button.gal-close", { type: "button", text: "閉じる", dataset: { test: "cat-visitor-book-close" }, onclick: close });
    const book = el("div.tt-menu-visitor-body");
    const overlay = el("div.gal-overlay", { dataset: { test: "cat-visitor-book" } }, [
      el("section.gal.gal-cat-visitor-book", { role: "dialog", "aria-modal": "true", "aria-label": "猫図鑑" }, [
        el("header.gal-head", [el("h2", { text: "猫図鑑" }), closeButton]),
        record.meal && el("p.tt-menu-meal", { text: `${catMeal(record.meal).name}　あと${record.servings}食`, dataset: { test: "cat-visitor-book-meal" } }),
        book,
      ]),
    ]);
    const select = selected => {
      const focus = book.contains(document.activeElement) ? document.activeElement.dataset.test : null;
      SE.click?.();
      draw(selected);
      if (focus) {
        const controls = [...book.querySelectorAll("button")];
        (controls.find(node => node.dataset.test === focus) || controls.find(node => node.dataset.test === `tetsuko-card-${selected}`))?.focus({ preventScroll: true });
      }
    };
    function close() {
      document.removeEventListener("keydown", onKey);
      observer.disconnect();
      if (overlay.parentNode === home) {
        home.classList.remove("show");
        overlay.remove();
        SE.cancel?.();
      }
      resolve();
    }
    function onKey(event) {
      if (event.key !== "Escape") return;
      event.preventDefault();
      event.stopPropagation();
      close();
    }
    function draw(selected) {
      page = renderVisitorBook(book, { el, yard, selected, page, select, dayLabel, sceneBg });
    }
    const observer = new MutationObserver(() => { if (overlay.parentNode !== home || !home.classList.contains("show")) close(); });
    draw(selected);
    home.replaceChildren(overlay);
    home.classList.add("show");
    observer.observe(home, { childList: true, attributes: true, attributeFilter: ["class"] });
    document.addEventListener("keydown", onKey);
    closeButton.focus({ preventScroll: true });
  });
}
