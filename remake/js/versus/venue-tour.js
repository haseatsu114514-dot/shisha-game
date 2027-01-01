import { el } from "../core/util.js";
import { GENRES } from "../core/flavor-genres.js";
import { DRAW_LEVELS } from "../core/judge-preferences.js";
import { tasteDot } from "./dot-icons.js";
import { CREWS } from "./regulars.js";
import { STAGE_CAST } from "./roster.js";
import { favoriteTaste, stagesFor } from "./rules.js";

// 各店のA・Cに座る主流の好みから一覧を作る。B席の飛び入りや抽選結果は別扱い。
const allVenues = stagesFor({ stages: STAGE_CAST.map(row => row.id) });
const venueByTaste = new Map(allVenues.map(venue => {
  const [regular] = CREWS[venue.id].mains;
  return [favoriteTaste(regular) + "/" + regular.feel, venue];
}));
const afterClear = new Set(STAGE_CAST.filter(row => row.afterClear).map(row => row.id));
export const tourProgress = progress => stagesFor(progress).length + " / " + allVenues.length + "店";

// 狭い札は店名の意味の切れ目で改行できるようにする。
function venueLabel(name) {
  return el("b", name.split(/(?<=PEPPER)(?=MINT)|(?<=為ノ)(?=此ノ)/).flatMap((part, i) => i ? [el("wbr"), part] : [part]));
}

export function openVenueTour({ trigger, progress, current, onSelect, sound }) {
  const unlocked = new Set(stagesFor(progress).map(venue => venue.id));
  const dialog = el("dialog.vd-venue-tour", { "aria-label": "12店の味めぐり" });
  const shopName = el("strong");
  const tendency = el("p.vd-tour-tendency");
  const status = el("p.vd-tour-status");
  const details = el("div.vd-tour-details", { "aria-live": "polite", "aria-atomic": "true" }, [shopName, tendency, status]);
  const close = el("button.vd-tour-close", { type: "button", onclick: () => dialog.close() }, "戻る");
  let selected;
  const apply = el("button.vd-tour-apply", { type: "button", onclick() {
    if (!unlocked.has(selected?.id) || selected.id === current) return;
    onSelect(selected.id);
    dialog.close();
  } }, "会場に選ぶ");
  const cells = new Map();

  function inspect(venue, genre, feel) {
    selected = venue;
    for (const [id, tile] of cells) tile.setAttribute("aria-pressed", String(id === venue.id));
    const owned = unlocked.has(venue.id);
    const active = venue.id === current;
    shopName.textContent = owned ? venue.shop : "未解放の会場";
    tendency.textContent = GENRES[genre].label + "が好き・吸い感は「" + feel + "」";
    status.textContent = active ? "現在の対戦会場" : owned ? "対戦会場として選べます"
      : afterClear.has(venue.id) && !progress.clears ? "ストーリーを最後までクリアするとカードガチャに登場"
        : "カードガチャで会場を解放";
    apply.disabled = !owned || active;
    apply.textContent = active ? "選択中" : owned ? "会場に選ぶ" : "会場が未解放";
  }

  const row = ([genre, style]) => el("tr", [
    el("th", { scope: "row", style: { "--taste": style.color } }, [
      el("span", { "aria-hidden": "true", html: tasteDot(genre) }),
      style.label,
    ]),
    ...DRAW_LEVELS.map(feel => {
      const venue = venueByTaste.get(genre + "/" + feel);
      if (!venue) return el("td", "―");
      const owned = unlocked.has(venue.id);
      const active = venue.id === current;
      const name = owned ? venue.shop : "未解放";
      const tile = el("button.vd-tour-shop", {
        type: "button", "aria-pressed": "false",
        "aria-label": [name, style.label, feel, active && "現在の会場"].filter(Boolean).join("、"),
        dataset: { owned, ...(active && { current: "" }) },
        onclick() { sound("cursor"); inspect(venue, genre, feel); },
      }, [venueLabel(name), active && el("small", "現在")]);
      cells.set(venue.id, tile);
      return el("td", [tile]);
    }),
  ]);
  dialog.append(
    el("header", [el("h2", "12店の味めぐり"), el("b", tourProgress(progress))]),
    el("div.vd-tour-body", [
      el("p.vd-tour-guide", "常連二人の好みを見比べよう"),
      el("table.vd-tour-map", { "aria-label": "会場ごとの主流の味と吸い感" }, [
        el("thead", [el("tr", [el("th", { scope: "col" }, "味"), ...DRAW_LEVELS.map(feel => el("th", { scope: "col" }, feel))])]),
        el("tbody", Object.entries(GENRES).map(row)),
      ]),
      details,
    ]),
    el("footer", [close, apply]),
  );
  dialog.addEventListener("close", () => {
    dialog.remove();
    if (trigger.isConnected) trigger.focus({ preventScroll: true });
  }, { once: true });
  const initial = [...venueByTaste.entries()].find(([, venue]) => venue.id === current)
    ?? [...venueByTaste.entries()].find(([, venue]) => unlocked.has(venue.id));
  const [key, venue] = initial;
  inspect(venue, ...key.split("/"));
  document.body.append(dialog);
  dialog.showModal();
  cells.get(venue.id).focus({ preventScroll: true });
}
