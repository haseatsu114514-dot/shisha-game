// この一台で初めて届いたランクだけ、作業台が呼ぶ rankCue に合わせて光と声を出す。
import { bgmDuckLevel, duckBgm, loadSeBuffer, recordedVoice } from "../core/audio.js";
import { el } from "../core/util.js";
import { CRAFT_GRADES } from "../craft/rank-hud.js";

// それぞれのコールで、語尾に重ねた打音の位置（ms）。
const ACCENT = { C: 586, B: 640, A: 690, S: 699, SS: 890, SSS: 1248 };

function promotion(grade) {
  const count = 6 + 2 * CRAFT_GRADES.indexOf(grade);
  const stars = Array.from({ length: count }, (_, i) => {
    const angle = 2 * Math.PI * i / count;
    const d = 4.2 + (i % 3) * .98;
    return el("i", { style: {
      "--x": (d * 1.18 * Math.cos(angle)).toFixed(2), "--y": (d * .82 * Math.sin(angle)).toFixed(2),
      "--lag": (i % 5) * 33 + "ms",
    } });
  });
  return el("div.astra-promotion", { "aria-hidden": "true", dataset: { grade },
    style: { "--hit": ACCENT[grade] + "ms" } }, [
    el("div.apr-halo"),
    el("div.apr-trail", { html: `<svg viewBox="0 0 220 80" fill="none" stroke="currentColor" stroke-linecap="round">
      <path d="M4 70 Q37 82 94 69 C148 57 147 79 194 42 Q220 20 188 10" stroke-width="1.4"/>
      <path d="M43 77 C115 70 127 90 183 59 Q214 41 209 23" opacity=".65"/>
      <path d="M124 40 C171 37 151 9 199 4" opacity=".55"/>
    </svg>` }),
    el("div.apr-particles", stars),
    el("div.apr-banner", [el("span", "RANK UP")]),
  ]);
}

export function installPromotions(bench) {
  const initial = bench.rankCue;
  const file = grade => `astra_rank/${grade}.mp3`;
  let voice;
  let effect, finish, release, previous, lowered, ticket = 0;

  function warmNext() {
    const next = CRAFT_GRADES[CRAFT_GRADES.indexOf(bench.rankCueTop || "D") + 1];
    if (next) void loadSeBuffer(file(next));
  }
  function restore() {
    clearTimeout(release);
    if (previous != null && bgmDuckLevel() === lowered) duckBgm(previous, 240);
    previous = null;
  }
  // 直後の被弾で降格した時、下がった札に「RANK UP」を残さない。
  const gradeChanged = new MutationObserver(([change]) => {
    if (effect && change.target.textContent !== effect.dataset.grade) cancel();
  });
  function clear() {
    gradeChanged.disconnect();
    clearTimeout(finish);
    effect?.remove();
    effect = null;
  }
  function cancel() {
    ++ticket;
    initial.stop();
    voice?.stop(.04);
    restore();
    clear();
  }
  function stop() {
    document.removeEventListener("visibilitychange", visibility);
    window.removeEventListener("pagehide", cancel);
    cancel();
  }
  function visibility() { if (document.hidden) cancel(); }

  async function play(grade) {
    if (grade === "D") return initial.play(grade);
    if (!ACCENT[grade] || document.hidden) return;
    initial.stop();
    voice?.stop(.04);
    const id = ++ticket;
    const start = performance.now();
    clear();
    // 読み込みを待って操作や表示を止めない。無音設定でも、同じ時機に光る。
    const rank = document.querySelector(".vtc-rank");
    const mark = rank?.querySelector(".vtc-rank-mark");
    if (mark) {
      gradeChanged.observe(mark, { childList: true });
      effect = promotion(grade);
      rank.append(effect);
      finish = setTimeout(clear, ACCENT[grade] + 850);
    }
    const buffer = await loadSeBuffer(file(grade));
    if (id !== ticket) return;
    warmNext();
    // 通信の遅れで、次の操作を始めてから遅れてコールが始まらないようにする。
    if (!buffer || performance.now() - start > 450 || document.documentElement.dataset.rotateGuard === "true") {
      restore();
      return;
    }
    voice = recordedVoice(file(grade), { gain: .94 });
    if (!voice) { restore(); return; }
    effect?.style.setProperty("--hit", (ACCENT[grade] + Math.round(performance.now() - start)) + "ms");
    clearTimeout(release);
    previous ??= bgmDuckLevel();
    lowered = previous * .46;
    duckBgm(lowered, 65);
    release = setTimeout(restore, buffer.duration * 1000 - 290);
  }

  document.addEventListener("visibilitychange", visibility);
  window.addEventListener("pagehide", cancel);
  bench.rankCue = { play, stop };
  warmNext();
  return { warmNext, stop };
}
