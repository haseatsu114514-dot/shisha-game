import { installStandaloneRotateGuard, isInterrupted, watchGameVisibility } from "../../js/core/rotate-guard.js";
import { installPhraseWrap } from "../../js/core/phrase-wrap.js";
import { finishLine } from "./chatter.js";
import { createSplits } from "./splits.js";
import { SANDBOARD_RULES_VERSION } from "../../js/minigames/desert-ride-model.js";
import { config } from "../../js/core/state.js";
import { canJumpBig, canRecover, COURSE_PACKS, press, boost, createGame, rivalAt, rivalRun, summary, practiceCourse, buildCourse, step, desertDisplayBests } from "./race.js";
import { createWorld, prepareDunes } from "./world.js";
import { createHud } from "./hud.js";
import { prepare } from "./art.js";
import { createPhotoFinish } from "./photo-finish.js";
import { createSound } from "./sound.js";
import { levels, menu, selectLevel, brief, soundButton, guide, panel, pause, results } from "./menu.js";

installStandaloneRotateGuard();
installPhraseWrap();

const stage = document.querySelector("#dunes");
const canvas = stage.querySelector("canvas");
const screen = stage.querySelector("#screen");
const play = stage.querySelector("#play");
const replay = stage.querySelector("#replay");
const hud = createHud(play);
const splits = createSplits();
const sound = createSound();
const storage = "desert-ride.astra.1";
const params = new URLSearchParams(location.search);
const embedded = parent !== window && params.get("embed") === "1";
const send = (type, data) => parent.postMessage({ type, ...data }, location.origin);
let runId = 0, note = "";
const state = {
  embedded, tiers: levels.slice(0, 3), cleared: [], naruSlot: true,
  best: {}, naru: false, muted: false, reduced: matchMedia("(prefers-reduced-motion: reduce)").matches,
  level: "normal",
};
try {
  const saved = !embedded && JSON.parse(localStorage.getItem(storage));
  state.best = desertDisplayBests({ bests: saved?.best });
  state.naru = saved?.naru === true;
  state.muted = saved?.muted === true;
  state.reduced ||= saved?.reduced === true;
  const choice = params.get("tier") || saved?.level;
  if (levels.includes(choice) && (choice !== "naru" || state.naru)) state.level = choice;
} catch { /* Private browsing can disable storage. */ }
function save() {
  if (embedded) return;
  try { localStorage.setItem(storage,JSON.stringify(state)); } catch { /* Keep the session playable. */ }
}
sound.mute(state.muted);

let mode, g, world, previous, result, record, unlocked;
let preparing, reply, camera;
let frame, last, countdown, beat, coast, accumulator, freeze, generation = 0;
const held = new Map();
const dt = 1/60;

function clearKeys() {
  held.clear();
  for (const btn of Object.values(hud.buttons)) btn.classList.remove("held");
}
function show(next, html) {
  clearKeys();
  cancelAnimationFrame(frame);
  mode = next;
  screen.hidden = false;
  screen.className = "screen-" + next;
  stage.classList.toggle("reduced", state.reduced);
  screen.innerHTML = html;
}
function home() {
  generation++;
  preparing?.abort();
  sound.menu();
  play.hidden = true;
  world = g = camera = null;
  show("home",menu(state));
  selectLevel(screen, state);
}
function pick(different) {
  const pinned = COURSE_PACKS.find(c => c.id === params.get("course"));
  const choices = COURSE_PACKS.filter(c => !different || c.id !== previous?.id);
  return pinned || choices[Math.floor(Math.random()*choices.length)];
}
let naruIntroDue = false, waitingForNaru = false;
async function start(practice, retry = false) {
  if (waitingForNaru) return;
  if (!practice && state.level === "naru" && naruIntroDue) {
    waitingForNaru = true;
    send("sandboard-naru-start");
    return;
  }
  if (!practice && !(state.level === "naru" ? state.naru : state.tiers.includes(state.level))) return;
  const token = ++generation;
  const who = practice ? "practice" : state.level === "naru" ? "naru" : "noor";
  const tier = who === "noor" ? state.level : null;
  const pack = retry ? previous : pick(mode === "results");
  if (!practice) previous = pack;
  play.hidden = true;
  show("loading",panel("準備中", "LOADING", '<button data-do="home">戻る</button>'));
  const request = preparing = new AbortController();
  try {
    sound.start(who);
    const [art, texture] = await Promise.all([prepare(who, request.signal), prepareDunes(request.signal)]);
    if (generation !== token) return;
    const course = practice ? practiceCourse() : buildCourse({ id: pack.id, tier });
    const rival = practice ? null : rivalRun(course,{ who,tier });
    world = createWorld(canvas,art,texture);
    camera = rival && createPhotoFinish(canvas,replay,art,texture,sound);
    g = createGame(course,{ rival,tier });
    coast = freeze = accumulator = 0;
    note = "";
    countdown = practice ? 0 : (retry ? 1.2 : 2.4);
    beat = countdown / 3;
    splits.reset(retry && !practice);
    hud.reset(g);
    render();
    run();
    if (isInterrupted()) interrupt();
    else if (countdown) sound.cue("count", 3);
  } catch (err) {
    if (generation !== token) return;
    console.error(err);
    sound.stop();
    show("error", panel("読込エラー","DESERT RIDE",'<button class="slab" data-do="home">メニューに戻る</button>'));
  } finally {
    request.abort(); // On failure, release the other in-flight pictures too.
    if (preparing === request) preparing = null;
  }
}
function run() {
  mode = "play";
  play.inert = false;
  screen.hidden = true;
  screen.replaceChildren();
  last = performance.now();
  frame = requestAnimationFrame(tick);
}
function interrupt() {
  if (mode !== "play") return;
  if (g.finished) return end();
  sound.pause();
  play.inert = true;
  show("pause",pause(state));
}
function finish() {
  result = summary(g);
  const duel = result.race;
  record = unlocked = false;
  if (g.photo) {
    camera.start(g, hud.firstLead, state.reduced);
    clearKeys();
    play.hidden = true;
  } else sound.cue(!duel ? "finish" : duel.won ? "win" : "lose");
  if (!duel) {
    if (embedded) send("sandboard-practice");
    return;
  }
  reply = finishLine(result, splits.finish, reply, hud.firstLead, !!g.photo);
  if (embedded) {
    result.rulesVersion = SANDBOARD_RULES_VERSION;
    send("sandboard-result", { result, run: ++runId });
  } else if (parent !== window) send("sandboard-astra-result", { result });
  const old = state.best[state.level];
  record = !old || old.score < result.score;
  unlocked = !embedded && !state.naru && duel.won && state.level !== "easy" && duel.who === "noor";
  state.naru ||= unlocked;
  if (record) {
    const {score,rank,rulesVersion} = result;
    state.best[state.level] = {score,rank,rulesVersion};
  }
  save();
}
function end() {
  replay.hidden = true;
  play.hidden = true;
  show("results", results(result, record, unlocked, !!params.get("course"), g.stats, state, note, splits.finish, reply, g.timing));
}
function render() {
  if (!replay.hidden) return camera.draw(coast);
  // 通常ゴールはそのまま滑り抜ける。後続だけが勝者を追い越して見えないようにする。
  let rivalTime = g.rivalClock + coast;
  if (g.race?.won) rivalTime = Math.min(rivalTime,g.rival.finishTime);
  const rival = g.rival && rivalAt(g.rival,rivalTime);
  const message = countdown > 0 ? String(Math.ceil(countdown/beat)) : g.finished ? "GOAL!" :
    g.t < .55 && g.rival ? "GO!" : "";
  world.draw(g,rival,state.reduced,coast);
  hud.render(g,rival,message,splits.current(g.t),state.reduced);
}
function tick(now) {
  const elapsed = Math.max(0, Math.min(.1,(now-last)/1000));
  last = now;
  if (countdown > 0) {
    const index = Math.ceil(countdown/beat);
    countdown = Math.max(0,countdown-elapsed);
    if (index !== Math.ceil(countdown/beat)) {
      sound.cue(countdown ? "count" : "go", Math.ceil(countdown/beat));
      render();
    }
  } else if (g.finished) {
    coast += elapsed;
    if (coast >= (replay.hidden ? 1.15 : camera.duration())) return end();
    render();
  } else if (freeze > 0) freeze -= elapsed;
  else {
    // Give a first-time rider time to read and act on short practice windows.
    const assist = g.course.practice && (canJumpBig(g) || canRecover(g) ||
      (g.airKind === "big" && g.air <= .5));
    accumulator += elapsed * (assist ? .4 : 1);
    // 高リフレッシュ端末や練習のスロー中、物理更新のないコマで同じ砂丘を描き直さない。
    // ジャンプやブーストは入力時に発生するので、次の物理更新を待たずに反映する。
    const redraw = accumulator >= dt || g.events.length > 0;
    const input = {left:false,right:false};
    for (const key of held.values()) input[key] = true;
    while (accumulator >= dt && !g.finished) {
      step(g,input,dt);
      camera?.track(g);
      splits.update(g);
      accumulator -= dt;
    }
    for (const ev of g.events) {
      hud.event(ev,g);
      sound.event(ev);
      world.event(ev,g.race);
      if (!state.reduced) {
        if (ev.kind === "fall") freeze = .12;
        if (ev.kind === "smash" || ev.grade === "perfect") freeze = .05;
      }
    }
    g.events.length = 0;
    sound.update(g);
    if (g.finished) finish();
    if (redraw) render();
  }
  frame = requestAnimationFrame(tick);
}

function skipFinish() {
  if (coast >= (replay.hidden ? .35 : camera.skipAt())) end();
}
function control(key, id) {
  if (mode !== "play" || isInterrupted() || held.has(id)) return;
  if (g.finished) return skipFinish();
  sound.unlock();
  hud.buttons[key].classList.add("held");
  held.set(id,key);
  if (countdown) return;
  if (key === "jump") press(g);
  if (key === "boost" && boost(g)) freeze = 0;
}
function release(id) {
  const key = held.get(id);
  held.delete(id);
  if (key && ![...held.values()].includes(key)) hud.buttons[key].classList.remove("held");
}
stage.addEventListener("pointerdown", e => {
  if (mode !== "play" || e.button !== 0) return;
  if (g.finished) {
    e.preventDefault();
    stage.setPointerCapture(e.pointerId);
    return skipFinish();
  }
  const key = e.target.closest("[data-key]")?.dataset.key || (e.target === canvas ? "jump" : "");
  if (!key) return;
  e.preventDefault();
  stage.setPointerCapture(e.pointerId);
  control(key,e.pointerId);
});
for (const event of ["pointerup","pointercancel","lostpointercapture"])
  stage.addEventListener(event,e => release(e.pointerId));
stage.addEventListener("contextmenu", e => e.preventDefault());

const keys = {
  ArrowLeft:"left", KeyA:"left", ArrowRight:"right", KeyD:"right",
  Space:"jump", ArrowUp:"jump", KeyW:"jump", ArrowDown:"boost", KeyS:"boost", KeyB:"boost", ShiftLeft:"boost", ShiftRight:"boost",
};
window.addEventListener("keydown", e => {
  if (isInterrupted() || e.ctrlKey || e.metaKey || e.altKey || (e.code === "Escape" && e.repeat)) return;
  if (mode === "play" && g.finished && e.code === "Enter") {
    e.preventDefault();
    if (!e.repeat) skipFinish();
    return;
  }
  if (e.code === "Escape") {
    if (mode === "play") interrupt();
    else if (mode === "pause-guide") show("pause",pause(state));
    else if (mode === "pause") { sound.resume(); run(); }
    else home();
  } else if (mode === "play" && keys[e.code]) {
    e.preventDefault();
    if (!e.repeat) control(keys[e.code],e.code);
  }
});
window.addEventListener("keyup",e => release(e.code));
window.addEventListener("blur",interrupt);
watchGameVisibility(() => { if (isInterrupted()) interrupt(); });
window.addEventListener("resize",() => {
  if (world && g) { world.resize(); render(); }
});
window.addEventListener("pagehide",() => { interrupt(); sound.pause(); });
window.addEventListener("pageshow",() => { if (!isInterrupted() && mode !== "pause" && mode !== "pause-guide") sound.resume(); });
stage.addEventListener("click",e => {
  const key = e.target.closest("[data-key]")?.dataset.key;
  if (e.detail === 0 && key) {
    control(key,"assist");
    release("assist");
    return;
  }
  const button = e.target.closest("[data-do]");
  const action = button?.dataset.do;
  if (!action) return;
  if (action === "skip") return skipFinish();
  sound.unlock();
  if (action !== "sound") sound.cue(action === "home" ? "back" : "select");
  if (action === "locked") return show("guide",guide(true,state));
  if (levels.includes(action)) {
    if (!(action === "naru" ? state.naru : state.tiers.includes(action))) return;
    if (embedded && action !== "naru") send("sandboard-tier", { tier: action });
    state.level = action;
    save();
    selectLevel(screen, state);
  } else switch (action) {
    case "exit": if (embedded) { sound.destroy(); send("sandboard-exit"); } break;
    case "home": home(); break;
    case "race": start(false); break;
    case "challenge": state.level = "naru"; start(false); break;
    case "practice": start(true); break;
    case "retry": start(g.course.practice,true); break;
    case "pause": interrupt(); break;
    case "tip":
    case "intro": brief(screen, state.level, action); break;
    case "tier-lock": brief(screen, button.dataset.level, "locked"); break;
    case "help": {
      const fromPause = mode === "pause";
      show(fromPause ? "pause-guide" : "guide",guide(false,state,fromPause));
      break;
    }
    case "back-to-pause": show("pause",pause(state)); break;
    case "resume": sound.resume(); run(); break;
    case "sound":
    case "motion":
      if (action === "motion") state.reduced = !state.reduced;
      else { state.muted = !state.muted; sound.mute(state.muted); }
      save();
      if (mode === "pause") show("pause",pause(state));
      else button.outerHTML = soundButton(state.muted);
  }
});
if (embedded) {
  window.addEventListener("message", ({ origin, source, data }) => {
    if (origin !== location.origin || source !== parent) return;
    if (data?.type === "sandboard-init" && !mode) {
      const { tiers, cleared, naruSlot, rivals, bests, legacyBest, tierNotes, reducedMotion, muted, bgmVolume, seVolume } = data;
      Object.assign(config, { bgmVolume, seVolume });
      Object.assign(state, { tiers, cleared, naruSlot, legacyBest, tierNotes, best: bests,
        naru: naruSlot && rivals.includes("naru"), muted, reduced: state.reduced || reducedMotion,
        level: tiers.includes(data.tier) ? data.tier : tiers[0],
      });
      sound.mute(muted);
      if (data.tutorial) start(true);
      else home();
    }
    if (data?.type === "sandboard-naru-ready" && waitingForNaru) {
      waitingForNaru = naruIntroDue = false;
      start(false);
    }
    if (data?.type === "sandboard-progress" && data.run === runId) {
      state.tiers = data.tiers;
      state.cleared = data.cleared;
      unlocked = !state.naru && state.naruSlot && data.rivals.includes("naru");
      if (unlocked) naruIntroDue = true;
      state.naru ||= unlocked;
      if (state.cleared.includes("hard")) state.tierNotes = null;
      note = data.note || "";
      if (mode === "results") end();
      else if (mode === "home") home();
    }
  });
  send("sandboard-ready");
} else home();
