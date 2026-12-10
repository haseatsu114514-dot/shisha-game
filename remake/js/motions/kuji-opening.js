// 箱から引いた後、筐体を映す前の予告。賞の抽選・購入・保存は呼び出し元で完了している。
import { el } from "../core/util.js";

export function openingFor(ranks, roll = Math.random()) {
  if (ranks.includes("LAST")) return roll < 0.5 ? ["chance", "LAST"] : ["LAST"];
  if (ranks.includes("S")) {
    if (roll < 0.45) return ["chance", "S"];
    if (roll < 0.75) return ["S"];
    return roll < 0.90 ? ["chance"] : [];
  }
  if (ranks.includes("A")) {
    if (roll < 0.18) return ["A"];
    return roll < 0.82 ? ["chance"] : [];
  }
  return roll < (ranks.includes("B") ? 0.25 : 0.035) ? ["chance"] : [];
}

const titles = { chance: "期待度", A: "A 賞", S: "S 賞", LAST: "ラストワン賞" };

export async function playOpening(host, phases, { sounds, calm, skipped }) {
  const screen = el("div.kj-opening", { dataset: { calm: String(calm) } });
  const dial = el("div.kj-opening-dial", { "aria-hidden": "true" }, [
    el("i.kj-opening-ticks"), el("i.kj-opening-facet"), el("i.kj-opening-facet.inner"),
  ]);
  const lamps = el("div.kj-opening-lamps", { "aria-hidden": "true" }, [el("i"), el("i"), el("i")]);
  const heading = el("span.kj-opening-award"), word = el("strong.kj-opening-word");
  const seal = el("div.kj-opening-seal", { role: "status" }, [dial, heading, word, lamps]);
  screen.append(el("i.kj-opening-beams"), seal);
  host.append(screen);
  try {
    for (let i = 0; i < phases.length; i++) {
      const phase = phases[i], chance = phase === "chance";
      screen.dataset.phase = phase;
      heading.textContent = titles[phase];
      word.textContent = chance ? "上昇" : "確定";
      const duration = calm ? 760 : chance ? 1020 : 1400;
      if (!calm) {
        seal.animate([{ transform: "scale(1.25)", opacity: 0 }, { transform: "scale(.96)", opacity: 1, offset: .65 }, { transform: "scale(1)" }],
          { duration: 290, easing: "cubic-bezier(.16,.84,.22,1)" });
      }
      if (chance) sounds.play("build");
      else {
        sounds.play("lock", phase === "LAST" ? 0.85 : phase === "A" ? 1.16 : 1);
        sounds.play("crash", 1, 0.65);
      }
      if (i === phases.length - 1) screen.animate([{ opacity: 1 }, { opacity: 0 }], { delay: duration - 190, duration: 190, fill: "forwards" });
      await new Promise(resolve => {
        const begin = performance.now();
        function step(now) {
          if (skipped() || now - begin >= duration) resolve();
          else requestAnimationFrame(step);
        }
        requestAnimationFrame(step);
      });
      if (skipped()) return;
    }
  } finally {
    screen.remove();
  }
}
