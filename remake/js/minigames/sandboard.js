import { setResourceTimeout } from "../core/module-loading.js";
import { silenceBgm } from "../core/audio.js";
import { config } from "../core/state.js";
import { buildVersioned } from "../core/asset-version.js";
import { toast } from "../core/ui.js";
import { SANDBOARD_RULES_VERSION, desertDisplayBests, readResult } from "./desert-ride-model.js";

export function runSandboard({
  host, signal, tutorial = false, tier = "easy", tiers = ["easy"], cleared = [],
  rivals = ["noor"], naruSlot = true, reducedMotion = !!config.reduceShake, bests, legacyBest, tierNotes, onTier, onResult, onReady, beforeNaruRace,
} = {}) {
  if (!host || signal?.aborted) return Promise.resolve({ results: [], practiced: false });

  const src = new URL("../../previews/sandboard-astra/index.html?embed=1", import.meta.url);
  const frame = document.createElement("iframe");
  frame.dataset.test = "sandboard-frame";
  frame.className = "sandboard-frame";
  frame.title = "サンドボード";
  frame.allow = "autoplay";
  Object.assign(frame.style, {
    position: "absolute", inset: "0", width: "100%", height: "100%", border: "0", zIndex: "60", background: "#070e20",
  });

  return new Promise(resolve => {
    const results = [];
    const releaseBgm = silenceBgm();
    let practiced = false, initialized = false, done = false;
    let lastRun = 0;
    const loadTimer = setResourceTimeout(fail, 20000);

    function fail() {
      if (done) return;
      finish();
      toast("サンドボードを読み込めませんでした", { se: "error" });
    }
    function finish() {
      if (done) return;
      done = true;
      clearTimeout(loadTimer);
      window.removeEventListener("message", listen);
      window.removeEventListener("pagehide", finish);
      signal?.removeEventListener("abort", finish);
      frame.remove();
      releaseBgm();
      resolve({ results, practiced });
    }
    function send(type, data) {
      frame.contentWindow?.postMessage({ type, ...data }, src.origin);
    }
    let introducing = false;
    async function listen(event) {
      if (event.origin !== src.origin || event.source !== frame.contentWindow || done) return;
      const data = event.data;
      if (data?.type === "sandboard-ready" && !initialized) {
        initialized = true;
        clearTimeout(loadTimer);
        onReady?.();
        send("sandboard-init", {
          tutorial, tier, tiers, cleared, rivals, naruSlot, reducedMotion, legacyBest, tierNotes,
          bests: desertDisplayBests({ bests }, SANDBOARD_RULES_VERSION),
          muted: !!config.mute, bgmVolume: config.bgmVolume, seVolume: config.seVolume,
        });
      }
      if (!initialized || introducing) return;
      if (data?.type === "sandboard-naru-start" && naruSlot && rivals.includes("naru")) {
        introducing = true;
        frame.style.visibility = "hidden";
        try {
          if (beforeNaruRace && !await beforeNaruRace()) return finish();
          if (done) return;
          frame.style.visibility = "";
          frame.focus({ preventScroll: true });
          send("sandboard-naru-ready");
        } catch { fail(); }
        finally { introducing = false; }
        return;
      }
      if (data?.type === "sandboard-exit") finish();
      if (data?.type === "sandboard-practice") practiced = true;
      if (data?.type === "sandboard-tier" && tiers.includes(data.tier)) onTier?.(data.tier);
      if (data?.type !== "sandboard-result" || !Number.isInteger(data.run) || data.run <= lastRun) return;
      const result = readResult(data.result);
      if (result?.rulesVersion !== SANDBOARD_RULES_VERSION || !result.race || !rivals.includes(result.race.who)
          || (result.race.who === "noor" && !tiers.includes(result.tier))
          || (result.race.who === "naru" && (!naruSlot || result.tier))) return;
      lastRun = data.run;
      results.push(result);
      const update = onResult?.(result);
      if (update?.tiers) tiers = update.tiers;
      if (update?.cleared) cleared = update.cleared;
      if (update?.rivals && naruSlot) rivals = update.rivals;
      send("sandboard-progress", { tiers, cleared, rivals, note: update?.note, run: lastRun });
    }
    window.addEventListener("message", listen);
    window.addEventListener("pagehide", finish, { once: true });
    signal?.addEventListener("abort", finish, { once: true });
    frame.addEventListener("error", fail, { once: true });
    frame.addEventListener("load", () => {
      if (!frame.inert) frame.focus({ preventScroll: true });
    }, { once: true });
    frame.src = buildVersioned(src.href);
    host.append(frame);
  });
}
