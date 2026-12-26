import { loadTrpgShelf, loadTrpgResources, mountTrpg } from "./index.js";
import { mountTrpgLibrary } from "./library.js";
import { interludeHistory } from "./session.js";
import { createTrpgAudio } from "./audio.js";
import { el } from "../core/util.js";
import { playTrpgEntrance } from "./entrance.js";

function fontsReady(signal) {
  return new Promise(resolve => {
    const finish = () => { clearTimeout(timer); signal.removeEventListener("abort", finish); resolve(); };
    const timer = setTimeout(finish, 6000);
    signal.addEventListener("abort", finish, { once: true });
    document.fonts.ready.then(finish, finish);
    if (signal.aborted) finish();
  });
}

/** Owned tabletop collection. No main-game state, saves, or URL changes. */
export function mountTrpgCollection(host, {
  signal, initialScenarioId = null, seed, profileId = null, tutorial = false,
  closeLabel = "閉じる", closable = false, onScenarioChange = () => {},
} = {}) {
  let controller = null, resources = null, request = null, generation = 0;
  const discoveries = new Map();
  const readBooks = new Set();
  let disposed = false, phase = "loading", entrance = null;
  const audio = createTrpgAudio();
  let resolve;
  const finished = new Promise(r => { resolve = r; });

  function destroy() {
    if (disposed) return;
    disposed = true; generation++; request?.abort(); entrance?.cancel();
    controller?.destroy(); audio.destroy(); resources = null;
    host.replaceChildren(); signal?.removeEventListener("abort", destroy);
    resolve({ closed: true });
  }
  // 読み込みが済んで最初の画面を出す時だけ、開幕を一度（#2719・見た目だけ）。
  function enter() {
    if (!entrance && !disposed) entrance = playTrpgEntrance(host, { foot: "物語の本棚へ" });
  }
  function library() {
    if (disposed) return;
    enter();
    generation++; controller?.destroy(); phase = "library";
    onScenarioChange(null);
    controller = mountTrpgLibrary(host, { ...resources, audio, onChoose: open, onRead: id => readBooks.add(id),
      onClose: closable ? destroy : null, closeLabel });
  }
  async function open(id) {
    if (disposed) return;
    if (!resources.scenarios.some(s => s.id === id)) { library(); return; }
    enter();
    const ticket = ++generation;
    request?.abort(); request = new AbortController();
    controller?.destroy(); controller = null; phase = "loading";
    const back = el("button.trpg-button", { type: "button", text: "本棚へ戻る", onclick: () => { request.abort(); library(); } });
    host.replaceChildren(el("div.trpg-loading", [el("p", { text: "選んだ物語を読み込んでいます…" }), back]));
    let table;
    try { table = await loadTrpgResources({ scenarioId: id, shared: resources, signal: request.signal, preloadAssets: false }); }
    catch {
      if (disposed || ticket !== generation) return;
      phase = "load-error";
      host.replaceChildren(el("div.trpg-loading", [el("p", { role: "status", text: "物語を読み込めませんでした。" }),
        el("button.trpg-button", { type: "button", text: "再読み込み", onclick: () => open(id) }), back]));
      return;
    }
    if (disposed || ticket !== generation) return;
    const { scenario } = table;
    phase = "session"; onScenarioChange(id);
    const mounted = mountTrpg(host, { ...table, audio, tutorial, pictureBookRead: readBooks.has(id), interludesSeen: discoveries.get(id),
      seed: seed ?? Date.now(), profileId: scenario.profiles.some(p => p.id === profileId) ? profileId : null,
      closeLabel: "本棚へ戻る" });
    controller = mounted;
    mounted.finished.then(result => {
      if (disposed || ticket !== generation) return;
      if (result.interlude) discoveries.set(id, interludeHistory(scenario, discoveries.get(id), result.interlude));
      if (result.replayRequested) open(id); else library();
    });
  }
  async function boot() {
    if (disposed) return;
    const ticket = ++generation; phase = "loading";
    request?.abort(); request = new AbortController();
    const actions = () => closable ? [el("button.trpg-button", { type: "button", text: closeLabel,
      dataset: { test: "trpg-collection-close" }, onclick: destroy })] : [];
    host.replaceChildren(el("div.trpg-loading", [
      el("span", { text: "小さな卓を用意しています" }),
      el("small", { text: "背景と、今夜の仲間を迎えています……" }), ...actions(),
    ]));
    try {
      resources = await loadTrpgShelf({ signal: request.signal });
      await fontsReady(request.signal);
      if (disposed || ticket !== generation) return;
      if (initialScenarioId) await open(initialScenarioId); else library();
    } catch (error) {
      if (disposed || ticket !== generation) return;
      phase = "load-error";
      host.replaceChildren(el("div.trpg-loading", [
        el("p", { text: "卓の用意が間に合いませんでした" }),
        el("small", { text: "通信を確認して、もう一度お試しください" }),
        el("button.trpg-button.primary", { type: "button", text: "もう一度用意する",
          dataset: { test: "trpg-retry-load" }, onclick: boot }), ...actions(),
      ]));
    }
  }

  signal?.addEventListener("abort", destroy, { once: true });
  if (signal?.aborted) destroy();
  const ready = disposed ? Promise.resolve() : boot();
  return { ready, finished, destroy,
    get disposed() { return disposed; },
    get loaded() { return !disposed && phase !== "loading" && phase !== "load-error"; },
    snapshot: () => disposed ? { phase: "closed" } : controller?.snapshot() || { phase },
    audioSnapshot: () => audio.snapshot(),
  };
}
