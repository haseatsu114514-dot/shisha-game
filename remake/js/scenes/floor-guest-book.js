import { el } from "../core/util.js";
import { layers } from "../core/ui.js";
import { SE } from "../core/audio.js";
import { faceIconUrl } from "../core/data.js";
import { readGalleryProgress } from "../core/gallery-progress.js";
import { UNUSUAL_GUESTS } from "../daily/tonari-floor-data.js";
import { MOB_ART, mobUrl, unusualMobUrl } from "../../previews/portrait-stage/mob-art.mjs";

const VENUE_NAMES = { tonari: "tonari", mukai: "mukai", dubai: "ドバイ" };

export function openFloorGuestBook() {
  const { floorGuests: seen } = readGalleryProgress();
  const sections = Object.entries(MOB_ART).map(([venue, kinds]) => ({
    name: VENUE_NAMES[venue], entries: Object.values(kinds).flat().map(({ id, name, idle }) => ({ id, name, image: mobUrl(idle) })),
  }));
  sections.push({ name: "変わった客", entries: Object.entries(UNUSUAL_GUESTS).map(([art, who]) => ({
    id: who.catalogId, name: who.name, image: unusualMobUrl(art),
  })) });
  sections.push({ name: "顔なじみ", entries: Object.entries(seen).filter(([id]) => id.startsWith("named:")).map(([id, name]) => {
    const char = id.slice("named:".length);
    return { id, name, image: faceIconUrl(char === "minto" ? "minto_private" : char) };
  }) });

  return new Promise(resolve => {
    const grid = el("div.gal-grid.gal-guest-grid", { dataset: { test: "floor-guest-cards" } });
    const count = el("span.gal-guest-count", { dataset: { test: "floor-guest-count" } });
    const closeButton = el("button.gal-close", { text: "閉じる", type: "button", onclick: close, dataset: { test: "floor-guest-close" } });
    const tabs = sections.map(({ name }, index) => el("button.gal-tab", { type: "button", text: name, onclick: () => draw(index),
      dataset: { test: `floor-guest-group-${index}` } }));
    const overlay = el("div.gal-overlay.gal-album", { dataset: { test: "floor-guest-book" } }, [el("div.gal.gal-guest-book", {
      role: "dialog", "aria-modal": "true", "aria-label": "常連図鑑",
    }, [el("div.gal-head", [el("h2", { text: "常連図鑑" }), count, closeButton]), el("nav.gal-tabs", { "aria-label": "客の種類" }, tabs), grid])]);

    function draw(index) {
      const entries = sections[index].entries;
      count.textContent = index === sections.length - 1 ? `${entries.length}人` : `${entries.filter(({ id }) => Object.hasOwn(seen, id)).length} / ${entries.length}`;
      tabs.forEach((tab, i) => tab.setAttribute("aria-pressed", String(i === index)));
      // 来店帳: 来た人は似顔絵と名前の行、まだの人は番号だけの空いた行。
      grid.replaceChildren(...entries.map(({ id, name, image }, i) => {
        const unlocked = Object.hasOwn(seen, id);
        return el("div.gal-guest-card", { dataset: { seen: String(unlocked) } }, [
          el("i.gal-guest-no", { text: String(i + 1).padStart(2, "0"), "aria-hidden": "true" }),
          unlocked ? el("img", { src: image, alt: "", loading: "lazy" }) : null,
          el("b", { text: unlocked ? name : "未来店" }),
        ].filter(Boolean));
      }));
      if (!entries.length) grid.append(el("p.gal-empty", { text: "顔なじみが来店すると、ここに記録されます。" }));
      grid.scrollTop = 0;
    }
    function close() {
      document.removeEventListener("keydown", onKey);
      if (overlay.parentNode === layers.modal) { layers.modal.classList.remove("show"); layers.modal.replaceChildren(); }
      SE.cancel(); resolve();
    }
    function onKey(event) { if (event.key === "Escape") { event.preventDefault(); event.stopPropagation(); close(); } }
    draw(0);
    layers.modal.replaceChildren(overlay);
    layers.modal.classList.add("show");
    document.addEventListener("keydown", onKey);
    closeButton.focus({ preventScroll: true });
  });
}
