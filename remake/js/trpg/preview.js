import "./trial-redirect.js"; // 人が開いた時は本編の試遊へ送る（TRF21）。検査と ?harness=1 はこのページのまま
import { mountTrpgCollection } from "./collection.js";
import { initTrpgPreview } from "./preview-layout.js";

const host = initTrpgPreview();
let collection = null;

function setScenarioUrl(id) {
  const url = new URL(location.href);
  if (id) url.searchParams.set("scenario", id); else url.searchParams.delete("scenario");
  history.replaceState(null, "", url);
}
function boot() {
  collection?.destroy();
  const params = new URLSearchParams(location.search);
  collection = mountTrpgCollection(host, {
    initialScenarioId: params.get("scenario") || (params.has("traveler") || params.has("seed") ? "ordinary-cup" : null),
    seed: params.has("seed") ? Number(params.get("seed")) : undefined,
    profileId: params.get("traveler"), onScenarioChange: setScenarioUrl, tutorial: params.get("tutorial") === "1",
  });
  window.__trpg = Object.freeze({ snapshot: () => collection.snapshot(), audio: () => collection.audioSnapshot(),
    get ready() { return collection.loaded; } });
}
window.addEventListener("pagehide", () => collection?.destroy());
window.addEventListener("pageshow", event => { if (event.persisted) boot(); });
boot();
