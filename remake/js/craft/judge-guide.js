import { el } from "../core/util.js";
import { TOURNAMENT_PANELS, drawPreferenceSummary } from "../core/judge-preferences.js";

export function judgeGuideButton(cs, state) {
  const chapter = cs.chapter ?? state?.chapter;
  if (cs.mode !== "tournament" || !TOURNAMENT_PANELS[chapter]) return null;
  const votes = chapter === 2 ? state?.flags?._ch2_tournament?.votes
    : chapter === 3 ? state?.flags?._ch3_tournament?.votes : chapter === 4 ? state?.flags?._ch4?.match?.votes : null;
  const saved = Object.keys(votes || {});
  const seats = saved.length ? saved : TOURNAMENT_PANELS[chapter].seats;
  const button = el("button.btn.water-judges", { type: "button", dataset: { test: "water-judges" },
    text: `審査員データ　${drawPreferenceSummary(seats)}　›`, onclick: () => {
      const source = new URL("../../judge-introduction-preview.html", import.meta.url);
      source.search = new URLSearchParams({ chapter, seats: seats.join(",") });
      const dialog = el("dialog.water-judge-guide", { "aria-label": "今大会の審査員データ" }, [
        el("iframe", { title: "審査員データ", src: source.href }),
        el("button.btn", { type: "button", text: "水入れに戻る", onclick: () => dialog.close() }),
      ]);
      dialog.addEventListener("close", () => dialog.remove(), { once: true });
      document.body.append(dialog);
      dialog.showModal();
    } });
  return button;
}
