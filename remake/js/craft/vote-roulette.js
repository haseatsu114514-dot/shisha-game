// 確定済みの票を発表する。出場者の並び以外、試合データ・乱数には触れない。
import { displayName, faceIconUrl, portraitInfo } from "../core/data.js";
import { characterArtStem } from "../core/portrait-resolver.js";
import { imgFileUrl } from "../core/img-file.js";
import { bgmDuckLevel, requestedBgm, duckBgm, silenceBgm, SE } from "../core/audio.js";
import { state } from "../core/state.js";
import { el } from "../core/util.js";
import { withMinigameStyles } from "../minigames/minigame-styles.js";
import { fxMode } from "./fx.js";

const START = 6;
const TRAVEL = 34;
const LAND = START + TRAVEL;
const SPIN_MS = 3500;
const HOLD_MS = 1700;
const REVEAL_MS = 1200;
const NAME_MS = 1300;

// 3.5秒・34マス。13→11→8マス/秒と落とし、最後の半秒で止める。
// 位置は経過時間から求めるので、フレームが飛んでも同じ顔の中央（同票なら境目）で止まる。
function travel(t) {
  if (t < 1.5) return 13 * t - (2 / 3) * t * t;
  if (t < 3) {
    const d = t - 1.5;
    return 18 + 11 * d - d * d;
  }
  const d = Math.min(.5, t - 3);
  return 32.25 + 8 * d - 11 * d * d + 4 * d * d * d;
}

function face(name, src) {
  return el("span.vr-face", [
    el("span", { text: Array.from(name)[0], "aria-hidden": "true" }),
    el("img", { src, alt: "", draggable: "false", onerror: event => { event.currentTarget.hidden = true; } }),
  ]);
}

/** isCurrent は章・再開位置の所有者を確認する。中断時は false を返す。 */
export async function showVoteRoulette({
  contestants, winners, names = {}, title = "審査結果", resultLabel,
  host = document.body, isCurrent = () => true,
}) {
  const owner = state;
  const current = () => state === owner && host.isConnected && isCurrent();
  await withMinigameStyles("tournament");
  if (!current()) return false;
  const tied = winners.length > 1;
  const nameOf = id => names[id] || (id === "hajime" ? "はじめ" : displayName(id, state));
  const faces = new Map(contestants.map(id => [id,
    faceIconUrl(id, state) || portraitInfo(id, "normal")?.src || imgFileUrl(`ui/face_icons/face_${characterArtStem(id)}.webp`),
  ]));
  const portrait = id => face(nameOf(id), faces.get(id));
  const mode = fxMode();
  const speed = mode === "off" ? .055 : 1;
  const still = mode === "still" || mode === "off";
  const introMs = mode === "still" ? 450 : 2500;
  const spinMs = mode === "still" ? 250 : SPIN_MS;
  const stopAt = introMs + spinMs, revealAt = stopAt + HOLD_MS;
  const nameAt = revealAt + REVEAL_MS, endAt = nameAt + NAME_MS;
  const label = resultLabel || (tied ? "同率優勝" : "優勝");

  const candidates = contestants.map(id => el("li.vr-candidate", { dataset: { id } }, [
    portrait(id), el("span.vr-candidate-name", { text: nameOf(id) }),
  ]));
  // 同票の選手はベルトでもひと続きにし、一覧の順序は試合どおりに保つ。
  const cycle = tied ? [...winners, ...contestants.filter(id => !winners.includes(id))] : contestants;
  const targetIndex = cycle.indexOf(winners[0]);
  // 最初の顔はいつも出場順の先頭。2人戦でも、回転前の針から勝者を読み取れない。
  const startPhase = ((START - LAND + targetIndex) % cycle.length + cycle.length) % cycle.length;
  const correction = (cycle.indexOf(contestants[0]) - startPhase + cycle.length) % cycle.length;
  const startAt = START + (correction > cycle.length / 2 ? correction - cycle.length : correction);
  const cells = Array.from({ length: LAND + winners.length + 7 }, (_, i) => {
    const id = cycle[((i - LAND + targetIndex) % cycle.length + cycle.length) % cycle.length];
    return el("div.vr-cell", { dataset: { id } }, [portrait(id)]);
  });
  const track = el("div.vr-track", cells);
  const landAt = LAND + (winners.length - 1) / 2;
  const place = index => { track.style.transform = `translateX(calc(var(--vr-step) * ${-(index + .5)}))`; };
  place(startAt);
  const hostArt = portraitInfo("pakki", "normal")?.src
    || imgFileUrl("sprites/character_variants/new/handdrawn/pakki/chr_pakki_normal.webp");
  const hostFigure = el("div.vr-host", [
    el("img.vr-pakki", { src: hostArt, alt: "スタートボタンに手をかけるパッキー", draggable: "false" }),
    el("i.vr-switch", { "aria-hidden": "true" }, [el("i")]),
  ]);
  const caption = el("span.vr-result-label");
  const result = el("strong.vr-result-name");
  const skip = el("button.vr-skip", { type: "button", text: "発表へ" });
  const dialog = el("dialog.vote-roulette", {
    dataset: { test: "vote-roulette", phase: "intro", mode }, "aria-label": title,
  }, [el("section.vr-stage", [
    el("header.vr-heading", [el("h1", { text: title })]),
    el("ul.vr-lineup", { "aria-label": "出場者" }, candidates),
    el("div.vr-rail", { "aria-hidden": "true" }, [
      el("div.vr-window", [track]), el("i.vr-pointer"), el("i.vr-pointer-foot"),
    ]),
    hostFigure,
    el("div.vr-verdict", { role: "status", "aria-live": "polite", "aria-atomic": "true" }, [caption, result]),
    skip,
  ])]);
  host.append(dialog);
  dialog.showModal();
  // Escape はこの自動進行の発表だけを飛ばし、背後の画面に操作を渡さない。
  let seek = 0;
  const advance = () => { seek = Math.max(seek, revealAt); };
  skip.addEventListener("click", advance);
  dialog.addEventListener("cancel", event => { event.preventDefault(); advance(); });

  let frame, phase = "intro", previousCell = startAt, releaseSilence;
  const music = requestedBgm(), originalLevel = bgmDuckLevel();
  let ducked = false;
  const restoreMusic = () => {
    releaseSilence?.();
    releaseSilence = null;
    if (ducked && requestedBgm() === music && bgmDuckLevel() === 0) duckBgm(originalLevel, 200);
    ducked = false;
  };
  return new Promise(resolve => {
    const finish = completed => {
      cancelAnimationFrame(frame);
      window.removeEventListener("pagehide", cancel);
      restoreMusic();
      dialog.remove();
      resolve(completed);
    };
    const cancel = () => finish(false);
    window.addEventListener("pagehide", cancel, { once: true });
    let previousFrame = performance.now(), elapsed = 0;
    function update(now) {
      if (!current() || !dialog.isConnected || !dialog.open) { finish(false); return; }
      elapsed = Math.max(seek, elapsed + (now - previousFrame) / speed);
      previousFrame = now;
      const next = elapsed < introMs ? "intro" : elapsed < stopAt ? "spin" : elapsed < revealAt ? "hold"
        : elapsed < nameAt ? "reveal" : "result";
      if (phase !== next) {
        phase = dialog.dataset.phase = next;
        if (next === "spin" && mode !== "off") SE.reelLever();
        if (next === "hold" && music && requestedBgm() === music) {
          duckBgm(0, 1400 * speed);
          ducked = true;
        }
        if (next === "reveal" || next === "result") {
          if (!skip.hidden) {
            releaseSilence?.();
            releaseSilence = null;
            skip.hidden = true;
            for (const cell of cells.slice(LAND, LAND + winners.length)) cell.classList.add("is-winner");
            for (const card of candidates) card.classList.toggle("is-winner", winners.includes(card.dataset.id));
            caption.textContent = label;
            if (mode !== "off") SE.just();
          }
          if (next === "result") result.textContent = winners.map(nameOf).join("・");
        }
      }
      if (phase === "spin" && !still) {
        const t = (elapsed - introMs) / 1000;
        const moved = travel(t);
        const index = startAt + moved * (landAt - startAt) / TRAVEL;
        place(index);
        const cell = Math.round(index);
        if (cell !== previousCell) { SE.tick(); previousCell = cell; }
      } else if (elapsed >= stopAt) place(landAt);
      if (phase === "hold" && elapsed >= revealAt - 300 && !releaseSilence) releaseSilence = silenceBgm({ ui: true });
      if (elapsed >= endAt) { finish(true); return; }
      frame = requestAnimationFrame(update);
    }
    frame = requestAnimationFrame(update);
  });
}

export function showRivalVerdict(rival, result, isCurrent) {
  const contestants = ["hajime", rival];
  const draw = result === "draw";
  return showVoteRoulette({ contestants, winners: draw ? contestants : [result === "win" ? "hajime" : rival],
    title: "一台勝負", resultLabel: draw ? "引き分け" : "勝者", isCurrent });
}
