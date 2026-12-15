// 確定済みの票を発表する。出場者の並び以外、試合データ・乱数には触れない。
import { displayName, faceIconUrl, portraitInfo } from "../core/data.js";
import { characterArtStem } from "../core/portrait-resolver.js";
import { imgFileUrl } from "../core/img-file.js";
import { bgmDuckLevel, requestedBgm, duckBgm, silenceBgm, createVoteRouletteAudio } from "../core/audio.js";
import { state } from "../core/state.js";
import { el } from "../core/util.js";
import { withMinigameStyles } from "../minigames/minigame-styles.js";
import { fxMode } from "./fx.js";

// 各キューは前のアニメーションの完了通知を待たず、同じ時計で動かす。
const SHOW = { intro: 0, windup: 850, press: 1720, spin: 1880, brake: 4280,
  hold: 5760, reveal: 7460, result: 8200, end: 10200 };
const STILL = { intro: 0, windup: 260, press: 590, spin: 780, brake: 980,
  hold: 1220, reveal: 1780, result: 2150, end: 4150 };
const PHASES = ["intro", "windup", "press", "spin", "brake", "hold", "reveal", "result"];

// 最後の3マス。それぞれ爪に噛み、ひとつ手前で一呼吸止まってから、最後の顔が針に滑り込む。
function finalSteps(ms) {
  const step = (start, duration) => {
    const t = Math.min(1, Math.max(0, (ms - start) / duration));
    return t * (2 - t);
  };
  return step(0, 230) + step(260, 360) + step(830, 650);
}

function face(name, src) {
  return el("span.vr-face", [
    el("span", { text: Array.from(name)[0], "aria-hidden": "true" }),
    el("img", { src, alt: "", draggable: "false", onerror: event => { event.currentTarget.hidden = true; } }),
  ]);
}

/** isCurrent は章・再開位置の所有者を確認する。中断時は false を返す。 */
export async function showVoteRoulette({
  contestants, winner, names = {}, title = "審査結果", resultLabel = "優勝",
  host = document.body, isCurrent = () => true,
}) {
  const owner = state;
  const current = () => state === owner && host.isConnected && isCurrent();
  await withMinigameStyles("tournament");
  if (!current()) return false;

  const target = contestants.indexOf(winner);
  if (target < 0) throw new Error("ルーレットの勝者が出場者に含まれていません");
  const nameOf = id => names[id] || (id === "hajime" ? "はじめ" : displayName(id, state));
  const faces = new Map(contestants.map(id => [id,
    faceIconUrl(id, state) || portraitInfo(id, "normal")?.src || imgFileUrl(`ui/face_icons/face_${characterArtStem(id)}.webp`),
  ]));
  const portrait = id => face(nameOf(id), faces.get(id));
  const mode = fxMode();
  const cue = mode === "still" ? STILL : SHOW;
  const moving = mode === "full" || mode === "calm";
  const audio = mode === "off" ? null : createVoteRouletteAudio();

  const candidates = contestants.map(id => el("li.vr-candidate", { dataset: { id } }, [
    portrait(id), el("span.vr-candidate-name", { text: nameOf(id) }),
  ]));
  // 常に出場順の先頭から始め、34マスにいちばん近い周回数で勝者の中央に止める。
  const start = 8;
  const count = contestants.length;
  const distance = Math.round((34 - target) / count) * count + target;
  const landing = start + distance;
  const cells = Array.from({ length: landing + 9 }, (_, index) => {
    const id = contestants[((index - start) % count + count) % count];
    return el("div.vr-cell", { dataset: { id } }, [portrait(id)]);
  });
  const track = el("div.vr-track", cells);
  const place = index => { track.style.transform = `translateX(calc(var(--vr-step) * ${-(index + .5)}))`; };
  place(start);

  const hostPortrait = portraitInfo("pakki", "normal");
  const hostArt = hostPortrait?.src || imgFileUrl("sprites/character_variants/new/handdrawn/pakki/chr_pakki_normal.webp");
  const raisedArt = portraitInfo("pakki", "excited")?.src
    || imgFileUrl("sprites/character_variants/new/handdrawn/pakki/chr_pakki_excited.webp");
  // 同じ立ち絵の手だけをボタンより前に重ねる。上げた拳・押した拳のどちらも既存の絵。
  const hostFigure = el("div.vr-host", { role: "img", "aria-label": "パッキーが拳を振り下ろして開票ボタンを押す",
    dataset: { pakki: hostPortrait?.style || "new" } }, [
    el("img.vr-pakki.vr-pakki-raised", { src: raisedArt, alt: "", draggable: "false" }),
    el("img.vr-pakki.vr-pakki-strike", { src: hostArt, alt: "", draggable: "false" }),
    el("i.vr-switch", { "aria-hidden": "true" }, [el("i.vr-switch-cap")]),
    el("img.vr-pakki.vr-pakki-hand", { src: hostArt, alt: "", draggable: "false" }),
    el("i.vr-switch-front", { "aria-hidden": "true" }),
  ]);
  // 発表より前に一枚絵をデコードし、読み込み中でも中央の顔と名前は正しく出す。
  const heroArt = portraitInfo(winner, "smile") || portraitInfo(winner, "normal");
  const heroImage = new Image();
  heroImage.src = heroArt?.src || faces.get(winner);
  void heroImage.decode().catch(() => {});
  const hero = el("img.vr-hero", { hidden: true, alt: "", draggable: "false", onerror: () => {
    if (hero.classList.contains("vr-face-cut")) { hero.hidden = true; return; }
    hero.classList.add("vr-face-cut");
    hero.src = faces.get(winner);
  } });
  const broadcast = el("span.vr-broadcast", { text: "開票" });
  const caption = el("span.vr-result-label");
  const result = el("strong.vr-result-name");
  const skip = el("button.vr-skip", { type: "button", text: "発表へ" });
  const meter = Array.from({ length: 12 }, () => el("i"));
  const sparks = Array.from({ length: 12 }, (_, i) => el("i", { style: { "--i": String(i) } }));
  const dialog = el("dialog.vote-roulette", {
    dataset: { test: "vote-roulette", phase: "intro", mode, light: "normal" }, "aria-label": title,
  }, [el("section.vr-stage", [
    el("div.vr-house-lights", { "aria-hidden": "true" }, [el("i"), el("i")]),
    el("header.vr-heading", [broadcast, el("h1", { text: title })]),
    el("ul.vr-lineup", { "aria-label": "出場者" }, candidates),
    el("div.vr-rail", { "aria-hidden": "true" }, [
      el("div.vr-window", [track]), el("i.vr-pointer"), el("i.vr-pointer-foot"),
    ]),
    el("div.vr-meter", { "aria-hidden": "true" }, meter),
    hostFigure, hero,
    el("div.vr-result-sparks", { "aria-hidden": "true" }, sparks),
    el("div.vr-verdict", { role: "status", "aria-live": "polite", "aria-atomic": "true" }, [caption, result]),
    el("div.vr-shutter", { "aria-hidden": "true" }, [el("i"), el("i")]),
    skip,
  ])]);
  host.append(dialog);
  dialog.showModal();
  let seek = 0;
  const advance = () => { if (!skip.hidden) { audio?.silence(); seek = cue.reveal; } };
  skip.addEventListener("click", advance);
  dialog.addEventListener("cancel", event => { event.preventDefault(); advance(); });

  const music = requestedBgm(), originalLevel = bgmDuckLevel();
  let sceneLevel = originalLevel, releaseSilence;
  function mixBgm(level, ms) {
    if (audio && music && requestedBgm() === music && bgmDuckLevel() === sceneLevel) {
      sceneLevel = level;
      duckBgm(level, ms);
    }
  }
  mixBgm(originalLevel * .40, 350);
  let previousCell = start, selected, lit = 0;
  function lightMeter(level) {
    if (lit === level) return;
    lit = level;
    meter.forEach((lamp, i) => lamp.classList.toggle("is-lit", i < lit));
  }
  function rollTo(index) {
    place(index);
    const cell = Math.round(index);
    if (previousCell === cell) return;
    previousCell = cell;
    selected?.classList.remove("is-current");
    selected = candidates[(cell - start) % count];
    selected.classList.add("is-current");
    dialog.dataset.detent = String(cell % 2);
    audio?.step(dialog.dataset.phase === "brake");
  }
  function reveal() {
    releaseSilence?.();
    releaseSilence = null;
    dialog.dataset.light = "normal";
    selected?.classList.remove("is-current");
    place(landing);
    cells[landing].classList.add("is-winner");
    candidates[target].classList.add("is-winner");
    hero.classList.toggle("vr-face-cut", !heroArt);
    hero.src = heroImage.src;
    hero.hidden = false;
    broadcast.textContent = "結果発表";
    caption.textContent = resultLabel;
    result.textContent = nameOf(winner);
    lightMeter(meter.length);
    skip.hidden = true;
    audio?.silence();
    audio?.play("reveal");
  }

  return new Promise(resolve => {
    let frame, elapsed = 0, phase = "intro";
    let previousFrame = performance.now();
    const finish = completed => {
      cancelAnimationFrame(frame);
      window.removeEventListener("pagehide", cancel);
      releaseSilence?.();
      audio?.dispose();
      mixBgm(originalLevel, 200);
      dialog.remove();
      resolve(completed);
    };
    const cancel = () => finish(false);
    window.addEventListener("pagehide", cancel, { once: true });
    function update(now) {
      if (!current() || !dialog.isConnected || !dialog.open) { finish(false); return; }
      elapsed = Math.max(seek, elapsed + (now - previousFrame) * (mode === "off" ? 18 : 1));
      previousFrame = now;
      const next = PHASES.findLast(id => elapsed >= cue[id]) || "intro";
      if (next !== phase) {
        phase = dialog.dataset.phase = next;
        if (next === "windup" && moving) audio?.play("windup");
        if (next === "press") {
          lightMeter(meter.length);
          audio?.play("press", moving ? 0 : .055);
        }
        if (next === "spin" && moving) audio?.play("spin");
        if (next === "brake" && moving) audio?.play("brake");
        if (next === "hold") {
          place(landing);
          selected?.classList.remove("is-current");
          lightMeter(0);
          audio?.silence();
          audio?.play("stop");
          mixBgm(0, Math.max(100, cue.reveal - cue.hold - 320));
        }
        if ((next === "reveal" || next === "result") && !skip.hidden) reveal();
      }
      if (phase === "windup" && moving) lightMeter(Math.ceil(meter.length * (elapsed - cue.windup) / (cue.press - cue.windup)));
      if (phase === "spin" && moving) {
        const t = (elapsed - cue.spin) / (cue.brake - cue.spin);
        rollTo(start + (distance - 3) * t * (1.14 - .14 * t));
      }
      if (phase === "brake" && moving) {
        const steps = finalSteps(elapsed - cue.brake);
        rollTo(landing - 3 + steps);
        lightMeter(Math.ceil((3 - steps) * 3));
      }
      if (phase === "hold" && elapsed >= cue.reveal - 320 && !releaseSilence) {
        dialog.dataset.light = "dark";
        releaseSilence = silenceBgm({ ui: true });
      }
      if (elapsed >= cue.end) { finish(true); return; }
      frame = requestAnimationFrame(update);
    }
    frame = requestAnimationFrame(update);
  });
}

export function showRivalVerdict(rival, outcome, isCurrent) {
  if (outcome !== "win" && outcome !== "lose") throw new Error("対決の勝敗が確定していません");
  return showVoteRoulette({ contestants: ["hajime", rival], winner: outcome === "win" ? "hajime" : rival,
    title: "一台勝負", resultLabel: "勝者", isCurrent });
}
