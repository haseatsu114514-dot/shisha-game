// 寝る前の一服。会話を送る操作とは独立して、最初の一口を一度だけ描く。
// 時間を進めるのは絵が見えている間だけ。葉や熟練度は動かさない。
import { mouthBreath, smokeAllowed, smokeLayer } from "../../core/smoke.js";
import { el } from "../../core/util.js";

export function createHomeBreath(picture) {
  const breath = el("div.vth-breath");
  const actor = el("div.vth-hajime", { dataset: { test: "vt-home-breath" }, "aria-hidden": "true" }, [breath]);
  let poses, layer, last = null, elapsed = 0, reduced = false;

  // 葉を選ぶ間に、吸い口をくわえた絵と離した絵の両方を読んでおく。
  function preload() {
    if (poses) return;
    poses = ["craft-pull-hajime", "craft-pull-hajime-exhale"].map(file =>
      el("img", { src: new URL(`previews/portrait-stage/img/${file}.webp`, document.baseURI).href, alt: "", draggable: "false" }));
    actor.prepend(...poses);
  }

  function pause() {
    last = null;
    actor.toggleAttribute("data-paused", true);
  }

  function clear() {
    layer?.destroy();
    layer = null;
    actor.remove();
    delete actor.dataset.phase;
    last = null;
    elapsed = 0;
  }

  function sync(now, visible) {
    if (!visible) { pause(); return; }
    preload();
    if (!actor.dataset.phase) {
      reduced = !smokeAllowed() || document.body.classList.contains("reduce-shake");
      actor.classList.toggle("still", reduced);
      actor.dataset.phase = "inhale";
    }
    if (!actor.isConnected) picture.querySelector(".vt-actors")?.after(actor);
    actor.removeAttribute("data-paused");
    if (last != null) elapsed += Math.max(0, now - last);
    last = now;
    if (actor.dataset.phase === "inhale" && elapsed >= (reduced ? 600 : 1500)) {
      actor.dataset.phase = "exhale";
      if (!reduced && poses[1].naturalWidth) {
        layer = smokeLayer(breath, { zIndex: 1, gridScale: .75 });
        const [puff] = mouthBreath("up", { x: .28, y: .62 });
        // 口元を離れる細い流れと、ゆっくり膨らんで窓の方へ昇る煙。
        layer.breathe([
          { ...puff, dur: 1.55, size: .016, rate: 43, life: .7, swell: .12, speed: .36, spread: .14, buoy: .06, lean: true },
          { ...puff, dur: 1.55, size: .037, rate: 18, life: 2.5, alpha: .68, speed: .51, spread: .32, buoy: .18 },
        ]);
      }
    }
  }

  return { preload, sync, pause, clear, get active() { return !!actor.dataset.phase; } };
}
