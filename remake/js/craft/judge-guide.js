import { el } from "../core/util.js";
import { TOURNAMENT_PANELS, UNANNOUNCED_SEAT, drawPreferenceSummary, stationJudgeSeats } from "../core/judge-preferences.js";
import { tournamentFinished } from "../core/story-context.js";

const TABLET_BODY = new URL("../../img/ui/transitions/c-station-tablet/tablet.webp", import.meta.url).href;

function tournamentSeats(chapter, state) {
  const votes = chapter === 2 ? state?.flags?._ch2_tournament?.votes
    : chapter === 3 ? state?.flags?._ch3_tournament?.votes : chapter === 4 ? state?.flags?._ch4?.match?.votes : null;
  const saved = Object.keys(votes || {});
  return saved.length ? saved : TOURNAMENT_PANELS[chapter].seats;
}

function openJudgeGuide(chapter, seats, { rules, signal } = {}) {
  if (signal?.aborted) return Promise.resolve();
  const tablet = !!rules;
  const title = tablet ? "C.STATION 店頭タブレット" : "今大会の審査員データ";
  const source = new URL("../../judge-introduction-preview.html", import.meta.url);
  source.search = new URLSearchParams({ chapter, seats: seats.join(","), ...(tablet ? { view: "tablet" } : {}) });
  const frame = el("iframe", { title, src: source.href });
  const view = tablet ? el("div.station-tablet-device", [el("img", { src: TABLET_BODY, alt: "", draggable: "false" }), frame]) : frame;
  const close = () => dialog.close();
  const dialog = el(`dialog.judge-guide.${tablet ? "station-judge-tablet" : "water-judge-guide"}`, { "aria-label": title }, [
    view,
    el(tablet ? "button.station-tablet-close" : "button.btn", { type: "button", text: tablet ? "閉じる" : "水入れに戻る", onclick: close,
      dataset: tablet ? { test: "close-station-judge-tablet" } : {} }),
  ]);
  frame.addEventListener("load", () => {
    const frameDocument = frame.contentDocument;
    if (rules) frameDocument?.getElementById("tablet-rules")?.replaceChildren(rules);
    frameDocument?.addEventListener("keydown", event => {
      if (event.key === "Escape") close();
    });
  });
  return new Promise(resolve => {
    dialog.addEventListener("close", () => {
      signal?.removeEventListener("abort", close);
      dialog.remove();
      resolve();
    }, { once: true });
    signal?.addEventListener("abort", close, { once: true });
    document.body.append(dialog);
    dialog.showModal();
  });
}

export async function showStationJudges(state, signal) {
  const chapter = Number(state?.chapter);
  if (!TOURNAMENT_PANELS[chapter] || signal?.aborted) return;
  const seats = stationJudgeSeats(chapter, tournamentSeats(chapter, state), tournamentFinished(state, chapter));
  const { ruleSheetPanel } = await import("../scenes/rule-sheet.js");
  const rules = ruleSheetPanel(chapter, { guestAnnounced: !seats.includes(UNANNOUNCED_SEAT) });
  return openJudgeGuide(chapter, seats, { rules, signal });
}

export function judgeGuideButton(cs, state) {
  const chapter = cs.chapter ?? state?.chapter;
  if (cs.mode !== "tournament" || !TOURNAMENT_PANELS[chapter]) return null;
  const seats = tournamentSeats(chapter, state);
  return el("button.btn.water-judges", { type: "button", dataset: { test: "water-judges" },
    text: `審査員データ　${drawPreferenceSummary(seats)}　›`, onclick: () => openJudgeGuide(chapter, seats) });
}
