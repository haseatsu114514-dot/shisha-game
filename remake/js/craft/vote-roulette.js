// 確定済みの票を発表する。出場者の並び以外、試合データ・乱数には触れない。
import { displayName, faceFrame, portraitInfo } from "../core/data.js";
import { imgFileUrl } from "../core/img-file.js";
import { bgmDuckLevel, requestedBgm, duckBgm, silenceBgm, createVoteRouletteAudio } from "../core/audio.js";
import { state } from "../core/state.js";
import { el } from "../core/util.js";
import { withMinigameStyles } from "../minigames/minigame-styles.js";
import { fxMode } from "./fx.js";

// 各キューは前のアニメーションの完了通知を待たず、同じ時計で動かす。
const SHOW = { intro: 0, windup: 850, press: 1720, spin: 1880, brake: 4280,
  hold: 5760, reveal: 6700, result: 7450, end: 10200 };
const STILL = { intro: 0, windup: 260, press: 590, spin: 780, brake: 980,
  hold: 1220, reveal: 1780, result: 2150, end: 4150 };
const PHASES = ["intro", "windup", "press", "spin", "brake", "hold", "reveal", "result"];

// 16面の円盤の上端を横切る。回転音の終わりで残り4マス、ブレーキ音の終わりで停止。
// 境目で速度が飛ばないよう、前半の終速を後半の初速にする（34マスで約9マス/秒）。
const SECTORS = 16;
const DEG = 360 / SECTORS;
function travel(ms, distance) {
  const run = SHOW.brake - SHOW.spin;
  const remaining = SHOW.hold - SHOW.brake;
  const fast = distance - 4;
  if (ms < SHOW.brake) {
    const t = (ms - SHOW.spin) / run;
    return fast * t * (1.12 + .04 * t - .16 * t * t);
  }
  const t = (ms - SHOW.brake) / remaining;
  const v = .72 * fast * remaining / run;
  // 2乗と5乗の減速を混ぜ、残り4マスの初速が v、終速が0となるようにする。
  const blend = (v - 8) / 12;
  return distance - 4 * ((1 - blend) * (1 - t) ** 2 + blend * (1 - t) ** 5);
}

// 勝利時の表情。画風とファイル名の解決は本編の立ち絵と共通。
const VICTORY_FACE = {
  hajime: "excited", naru: "excited", da_silva: "excited", minto: "wink",
  kumicho: "smug", ayatori: "smug", sheikh: "smug", master_hookah: "laugh", shisha_9000: "normal",
};

// 本編の勝利ポーズ（896×1200）ごとの [画面中央のX, 目のY, 画面の横幅]。
// 手を振る・指を広げるポーズは顔を少し右へ置き、手の側を広く見せる。
const VICTORY_FRAME = {
  hajime: [432, 185, 414], naru: [424, 171, 430], adam: [424, 170, 398], minto: [424, 202, 410],
  ageha: [486, 347, 430], kumicho: [452, 162, 400], kuraudo: [454, 171, 392], ayatori: [392, 209, 428],
  steve: [448, 161, 420], volk: [459, 146, 350], da_silva: [424, 163, 504], sheikh: [420, 144, 356],
  master_hookah: [427, 139, 390], dr_charcoal: [363, 182, 405], shisha_9000: [444, 178, 394],
};

function victoryCrop(id, art) {
  const pose = art?.style === "new" && (id === "hajime" || art.rel.includes("/handdrawn/"));
  const frame = pose && VICTORY_FRAME[id];
  const [x, y, width = 420] = frame || faceFrame(id, art?.style)?.eye || [448, 180];
  return { "--anchor-x": `${-100 * x / 896}%`, "--anchor-y": `${-100 * y / 1200}%`, "--crop": width };
}

function face(name, src) {
  return el("span.vr-face", [
    el("img", { src, alt: "", draggable: "false", onerror: event => {
      event.currentTarget.parentNode.textContent = Array.from(name)[0];
    } }),
  ]);
}

// 両端のクラッカーと落ちてくる紙吹雪。発表時計から直接描くのでスキップ・中断時にも
// 別のタイマーや乱数は不要。中央の顔には掛からないようにする。
function confetti(canvas, seconds) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const colors = ["#ffef36", "#48ffeb", "#fffdf1", "#ff408b"];
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.save();
  ctx.scale(2, 2);
  for (let i = 0; i < 88; i++) {
    const side = i % 2 ? -1 : 1;
    const edge = side > 0 ? 0 : 390;
    const t = seconds - (i % 7) * .018;
    if (t < 0) continue;
    const launch = i < 48;
    // 一斉に跳ね上がる細片と、ゆっくりひるがえりながら降ってくる長いテープ。
    const x = launch ? edge + side * t * (38 + i * 37 % 285)
      : (i * 137 % 403) + Math.sin(t * 4 + i) * 28;
    const y = launch ? 572 - (900 + i * 83 % 725) * t + 930 * t * t
      : (t * (193 + i * 17 % 140) + i * 73) % 920 - 55;
    if (y > 830 || x < -22 || x > 412) continue;
    ctx.save();
    const clearance = Math.max(0, (Math.abs(x - 195) - 132) / 32, (Math.abs(y - 315) - 108) / 28);
    ctx.globalAlpha = Math.min(1, t * 6, clearance, Math.max(0, (y - 40) / 28));
    ctx.translate(x, y);
    ctx.rotate(i + t * (3 + i % 6));
    const w = 3 + Math.abs(Math.sin(i + t * 6)) * 7;
    const h = 9 + i % 5 * 3;
    ctx.fillStyle = "#0c0814";
    ctx.fillRect(-w / 2 - 1, -h / 2 + 1, w + 1, h + 1);
    ctx.fillStyle = colors[(i + Math.floor(i / 4)) % colors.length];
    ctx.fillRect(-w / 2, -h / 2, w, h);
    ctx.restore();
  }
  ctx.restore();
}

/** isCurrent は章・再開位置の所有者を確認する。中断時は false を返す。 */
export async function showVoteRoulette({
  contestants, winner, names = {}, title = "審査結果", resultLabel = "優勝",
  faceUrl = id => imgFileUrl(`ui/vote-roulette/${id}.png`),
  host = document.body, isCurrent = () => true,
}) {
  const owner = state;
  const current = () => state === owner && host.isConnected && isCurrent();
  await withMinigameStyles("tournament");
  if (!current()) return false;

  const target = contestants.indexOf(winner);
  if (target < 0) throw new Error("ルーレットの勝者が出場者に含まれていません");
  const nameOf = id => names[id] || (id === "hajime" ? "はじめ" : displayName(id, state));
  const portrait = id => face(nameOf(id), faceUrl(id));
  const mode = fxMode();
  const cue = mode === "still" ? STILL : SHOW;
  const moving = mode === "full" || mode === "calm";
  const audio = mode === "off" ? null : createVoteRouletteAudio();

  const candidates = contestants.map((id, slot) => el("li.vr-candidate", { dataset: { id, slot } }, [
    portrait(id), el("span.vr-candidate-name", { text: nameOf(id) }),
  ]));
  const count = contestants.length;
  const distance = Math.round((34 - target) / count) * count + target;
  const landing = distance % SECTORS;
  const cells = Array.from({ length: SECTORS }, (_, index) => {
    const slot = index % count;
    const id = contestants[slot];
    return el("div.vr-cell", { dataset: { id, slot }, style: { "--angle": `${index * DEG}deg` } }, [portrait(id)]);
  });
  const track = el("div.vr-track", cells);
  const place = index => { track.style.transform = `rotate(${-index * DEG}deg)`; };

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
  // 立ち絵は回転中にデコードする。未取得や通信失敗時も顔と氏名は発表できる。
  const art = portraitInfo(winner, VICTORY_FACE[winner] || "smile");
  const hero = el("img.vr-hero", { hidden: true, alt: "", draggable: "false", dataset: { id: winner },
    style: victoryCrop(winner, art) });
  function useIcon() {
    hero.onerror = null;
    hero.classList.add("vr-fallback");
    hero.src = faceUrl(winner);
  }
  if (art?.src) {
    hero.onerror = useIcon;
    hero.src = art.src;
    void hero.decode().catch(() => {});
  } else useIcon();
  const caption = el("span.vr-result-label");
  const result = el("strong.vr-result-name");
  const skip = el("button.vr-skip", { type: "button", text: "発表へ" });
  const lamps = Array.from({ length: 17 }, (_, i) => el("i", { style: { "--angle": `${(i - 8) * 6}deg` } }));
  const lineup = el("ul.vr-lineup", { "aria-label": "出場者" }, candidates);
  const plate = el("div.vr-plate", [result]);
  const verdict = el("div.vr-verdict", { role: "status", "aria-live": "polite", "aria-atomic": "true" },
    [plate, caption, el("i.vr-crown", { "aria-hidden": "true" })]);
  const paper = mode === "full" ? el("canvas.vr-confetti", { width: 780, height: 1600 }) : null;
  const dialog = el("dialog.vote-roulette", {
    dataset: { test: "vote-roulette", phase: "intro", mode }, "aria-label": title,
  }, [el("section.vr-stage", [
    el("header.vr-heading", [el("h1", { text: title }), el("strong.vr-broadcast", { text: "開票" })]),
    lineup,
    el("div.vr-rail", { "aria-hidden": "true" }, [
      el("div.vr-window", [track]), el("div.vr-lights", lamps),
      el("i.vr-pointer"), el("i.vr-pointer-foot"),
    ]),
    hostFigure,
    el("div.vr-podium", { "aria-hidden": "true" }, [
      el("i.vr-rays"), el("div.vr-burst"), el("i.vr-impact-lines"), el("i.vr-winner"),
      el("i.vr-streamer"), el("i.vr-streamer.vr-right"), el("div.vr-photo", [hero]),
      paper, el("i.vr-glint"), el("i.vr-glint.vr-right"),
    ]),
    verdict,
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
  let previousCell = 0, selected;
  function rollTo(index) {
    place(index);
    const cell = Math.round(index);
    if (previousCell === cell) return;
    previousCell = cell;
    selected?.classList.remove("is-current");
    selected = candidates[cell % count];
    selected.classList.add("is-current");
    dialog.dataset.detent = String(cell % 2);
    audio?.step(dialog.dataset.phase === "brake");
  }
  function reveal() {
    releaseSilence?.();
    releaseSilence = null;
    selected?.classList.remove("is-current");
    place(distance);
    cells[landing].classList.add("is-winner");
    candidates[target].classList.add("is-winner");
    // 盤上と同じ顔が、そのまま優勝者の名前の左に付く。
    lineup.replaceChildren(candidates[target]);
    lineup.setAttribute("aria-hidden", "true");
    plate.prepend(lineup);
    hero.hidden = false;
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
        if (next === "press") audio?.play("press", moving ? 0 : .055);
        if (next === "spin" && moving) audio?.play("spin");
        if (next === "brake" && moving) audio?.play("brake");
        if (next === "hold") {
          place(distance);
          selected?.classList.remove("is-current");
          cells[landing].classList.add("is-stopped");
          candidates[target].classList.add("is-stopped");
          audio?.silence();
          audio?.play("stop");
          mixBgm(0, Math.max(100, cue.reveal - cue.hold - 320));
        }
        if ((next === "reveal" || next === "result") && !skip.hidden) reveal();
        if (next === "result") {
          caption.textContent = resultLabel;
          result.textContent = nameOf(winner);
          const letters = Array.from(result.textContent, c => /[a-z0-9-]/i.test(c) ? .75 : 1);
          result.style.setProperty("--letters", String(letters.reduce((sum, width) => sum + width, 0)));
        }
      }
      if ((phase === "spin" || phase === "brake") && moving) {
        rollTo(travel(elapsed, distance));
      }
      if (phase === "hold" && elapsed >= cue.reveal - 320 && !releaseSilence) {
        releaseSilence = silenceBgm({ ui: true });
      }
      if (phase === "result" && paper) confetti(paper, (elapsed - cue.result) / 1000);
      if (elapsed >= cue.end) { finish(true); return; }
      frame = requestAnimationFrame(update);
    }
    frame = requestAnimationFrame(update);
  });
}

export function showRivalVerdict(rival, outcome, isCurrent, faceUrl) {
  if (outcome !== "win" && outcome !== "lose") throw new Error("対決の勝敗が確定していません");
  return showVoteRoulette({ contestants: ["hajime", rival], winner: outcome === "win" ? "hajime" : rival,
    title: "一台勝負", resultLabel: "勝者", isCurrent, faceUrl });
}
