import { createRace, step, call, whip, pilotInput, scoreState, PERFECT } from "./model.js";
import { createTrack } from "./track.js";
import { createAudio } from "./audio.js";
import { view } from "./view.js";

import { CAMEL_CUPS, scoreRace } from "../js/minigames/camel-race-model.js";
import { meeting } from "./meeting.js";
const DT = 1 / 120;
const timeText = (seconds) => {
  const cs = Math.floor(seconds * 100);
  return (
    Math.floor(cs / 6000) +
    ":" +
    String(Math.floor(cs / 100) % 60).padStart(2, "0") +
    "." +
    String(cs % 100).padStart(2, "0")
  );
};
const read = (key) => {
  try {
    return localStorage.getItem("astra5191." + key);
  } catch {
    return null;
  }
};
const save = (key, value) => {
  try {
    localStorage.setItem("astra5191." + key, value);
  } catch {
    /* セッション内だけでも走れる */
  }
};
const set = (el, value) => {
  if (el.textContent !== String(value)) el.textContent = value;
};
const fill = (el, value) => {
  el.style.transform = "scaleX(" + value + ")";
};

// host は縦画面のマウント先。本編の進行や報酬は呼び出し側に任せる。
export function mountRace(host, options = {}) {
  const {
    onFinish = () => {},
    onExit,
    assets = (name) => new URL(name, import.meta.url),
    stylesheet,
    pilot,
    timeScale = 1,
    seed,
  } = options;
  const node = document.createElement("div");
  if (onExit) {
    node.className = "camel-game astra";
    node.dataset.test = "camel-game";
  }
  const root = node.attachShadow({ mode: "open" });
  const style = document.createElement("link");
  // Shadow DOM 内の CSS が届くまで、各画面が同時に表示されるのを防ぐ。
  node.style.visibility = "hidden";
  style.onload = style.onerror = () => node.style.removeProperty("visibility");
  style.rel = "stylesheet";
  style.href = stylesheet ?? assets("style.css");
  root.innerHTML = view;
  root.prepend(style);
  host.append(node);
  const $ = (selector) => root.querySelector(selector);
  const all = (selector) => root.querySelectorAll(selector);
  const shell = $(".shell"),
    race = $(".race"),
    banner = $(".banner"),
    judge = $(".judge");
  const voice = $(".voice"),
    boost = $(".whip"),
    audio = createAudio(options),
    motion = matchMedia("(prefers-reduced-motion: reduce)");
  const track = createTrack($("canvas"), assets);
  const hud = {};
  for (const selector of [
    ".left strong",
    ".place b",
    ".chrono",
    ".gap",
    ".progress i",
    ".bar i",
    ".breath b",
    ".speed b",
    ".speed i",
    ".cutin",
    ".dashboard",
    ".voice span",
    ".whip span",
    ".banner span",
    ".contest",
    ".challenger",
    ".situation b",
    ".clock",
    ".tug i",
  ])
    hud[selector] = $(selector);
  const controller = new AbortController();
  const listen = (el, type, handler) => el.addEventListener(type, handler, { signal: controller.signal });
  let muted = !onExit && read("muted") === "1",
    level = 2,
    screen = "title",
    previous,
    returnTo;
  let s, frame, last, countdown, carry, showUntil, message, gradeUntil, pulseUntil, finishTime;
  let pointer = null,
    keyDown = false;
  function sound() {
    audio.mute(muted);
    all(".sound").forEach((button) => button.setAttribute("aria-pressed", String(!muted)));
  }
  function select(n) {
    level = (n + CAMEL_CUPS.length) % CAMEL_CUPS.length;
    const cup = CAMEL_CUPS[level];
    const best = Number(read("time." + cup.id));
    set($(".level"), cup.name);
    set($(".record"), cup.length + " m　" + (best ? "自己ベスト  " + timeText(best) : "４頭立て"));
  }
  function change(next) {
    screen = shell.dataset.screen = next;
    node.dataset.phase = next;
    // 終了と一時停止は同じ位置の操作。表示中の入口だけを有効にする。
    const close = next === "cups" || next === "guide" ? $("." + next + " .home") : $(".pause");
    const lastClose = $('[data-test="camel-close"]');
    if (close !== lastClose) {
      delete lastClose.dataset.test;
      close.dataset.test = "camel-close";
    }
    race.inert = !["count", "race"].includes(next);
    if (next === "title") select(level);
    if (next !== "race") audio.update({ running: false });
    if (["count", "race", "finish"].includes(next)) {
      last = performance.now();
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(tick);
    } else cancelAnimationFrame(frame);
  }
  function start(index = level) {
    level = index;
    const cup = CAMEL_CUPS[level];
    keyDown = false;
    pointer = null;
    s = createRace(Math.max(0, level - 1), seed ?? Math.floor(Math.random() * 2 ** 32), cup);
    carry = gradeUntil = pulseUntil = showUntil = finishTime = 0;
    message = "";
    countdown = 3;
    audio.play("count");
    change("count");
    track.resize();
    render(0);
  }
  function pause() {
    if (screen !== "count" && screen !== "race") return;
    previous = screen;
    keyDown = false;
    pointer = null;
    whip(s, false);
    s.boosting = false;
    change("paused");
  }
  let run;
  function results() {
    const cup = CAMEL_CUPS[level];
    Object.assign($(".result").dataset, { rank: run.rank, grade: run.grade, total: run.total });
    set($(".result-level"), cup.name + "　/　" + cup.length + " m");
    set($(".score"), run.total + "点　" + run.grade);
    if (!visit) {
      const key = "time." + cup.id;
      const record = Number(read(key));
      const best = !record || s.t < record;
      if (best) save(key, s.t);
      set($(".best"), best ? "自己ベスト更新" : "ベスト " + timeText(record));
    }
    set($(".result h2"), s.won ? "優勝！" : s.rank + "着");
    const other = s.rivals.find((r) => r.rank === (s.won ? 2 : 1));
    const margin = Math.abs(s.margin);
    const difference = margin < 0.005 ? "鼻差" : margin.toFixed(2) + " m 差";
    set($(".margin"), other.name + (s.won ? "に" : "と") + difference + (s.won ? "で勝利" : ""));
    const rows = s.order.map((id, i) => {
      const runner = s.rivals.find((r) => r.id === id);
      const row = document.createElement("li");
      row.dataset.id = id;
      const rank = document.createElement("b"),
        label = document.createElement("strong"),
        time = document.createElement("span");
      set(rank, i + 1 + "着");
      set(label, runner ? runner.name : "ハビーバ");
      set(time, timeText(runner ? runner.finishedAt : s.t));
      row.append(rank, label, time);
      return row;
    });
    $(".order").replaceChildren(...rows);
    const values = [
      s.perfect + s.good + " / " + (s.perfect + s.good + s.miss),
      s.bestCombo,
      s.duelWins + " / " + (s.duelWins + s.duelLosses),
    ];
    all(".stats b").forEach((el, i) => set(el, values[i]));
    const advice = visit
      ? visit.record(run)
      : s.won
        ? s.perfect + "回の PERFECT！"
        : s.miss > 4
          ? "輪が重なったら声掛け。スタミナも戻るよ。"
          : "終盤までムチを残すと一気に加速できるよ。";
    set($(".advice"), advice);
    change("result");
    audio.play(s.won ? "victory" : "result");
  }

  function feedback() {
    for (const event of s.events) {
      audio.play(event);
      if (["perfect", "good", "miss"].includes(event)) {
        judge.dataset.grade = event;
        set(judge, event.toUpperCase() + (event === "miss" ? "" : "!"));
        if (s.combo >= 2) {
          const combo = document.createElement("small");
          set(combo, s.combo + " COMBO");
          judge.append(combo);
        }
        gradeUntil = s.t + 0.84;
        if (event !== "miss") pulseUntil = s.t + 0.38;
        if (!motion.matches) judge.animate([{ scale: "1.35" }, { scale: "1" }], { duration: 180 });
      }
      if (event === "breakthrough") {
        judge.dataset.grade = "burst";
        const burst = document.createElement("strong");
        burst.textContent = "超加速！";
        judge.append(burst);
        gradeUntil = s.t + 1.04;
        track.burst(s.t);
      }
      if (event === "win" || event === "lose" || event === "final") {
        message =
          event === "win"
            ? "競り勝ち！"
            : event === "lose"
              ? s.rivals.find((r) => r.id === s.lastDuelId).name + "が前へ"
              : "ラストスパート！";
        showUntil = s.t + 1.22;
      }
      if (event === "finish") {
        // ゴール演出中に訪問が中断されても完走を落とさない。
        run = scoreRace(scoreState(s));
        change("finish");
        onFinish({
          ...run,
          order: [...s.order],
          level: s.level,
          margin: s.margin,
          perfect: s.perfect,
          good: s.good,
          miss: s.miss,
          duelWins: s.duelWins,
        });
      }
    }
    s.events.length = 0;
  }
  function render(dt) {
    const delta = s.cue ? s.cue.at - s.t : Infinity;
    const visible = s.cue && delta <= s.cue.lead;
    const hit = Math.abs(delta) <= PERFECT;
    const leader = s.rivals.find((r) => r.rank === (s.rank === 1 ? 2 : 1));
    const gap = s.done ? s.margin : s.distance - leader.distance;
    set(hud[".place b"], s.rank);
    set(hud[".left strong"], Math.max(0, Math.ceil(s.length - s.distance)));
    set(
      hud[".gap"],
      Math.abs(gap) < 0.1 ? "横並び" : (s.rank === 1 ? "２位と " : "先頭と ") + Math.abs(gap).toFixed(1) + " m 差",
    );
    hud[".cutin"].hidden = countdown < 0.72;
    hud[".speed i"].style.transform = "rotate(" + (-90 + (Math.min(s.speed * 3.6, 110) * 180) / 110) + "deg)";
    set(hud[".chrono"], timeText(s.t));
    fill(hud[".progress i"], s.distance / s.length);
    set(hud[".speed b"], Math.round(s.speed * 3.6));
    set(hud[".breath b"], Math.ceil(s.stamina));
    hud[".bar i"].style.width = s.stamina + "%";
    hud[".dashboard"].classList.toggle("low", s.stamina < 20 || s.exhausted);
    boost.classList.toggle("active", s.boosting);
    boost.classList.toggle("locked", s.exhausted);
    set(
      hud[".whip span"],
      s.exhausted ? "離して息を整える" : s.boosting ? "加速中！" : s.final ? "加速力アップ" : "長押しで加速",
    );
    voice.classList.toggle("hit", hit);
    voice.style.setProperty("--visible", visible ? 1 : 0);
    if (visible) voice.style.setProperty("--ring", 1 + (delta / s.cue.lead) * 0.45);
    set(hud[".voice span"], hit ? "今だ！" : "輪が重なったら");
    const big = countdown > 0 || s.t < 0.57;
    banner.classList.toggle("big", big);
    const contest = hud[".contest"];
    contest.hidden = !s.duel;
    race.classList.toggle("duel", !!s.duel);
    if (s.duel) {
      const opponent = s.rivals.find((r) => r.id === s.duel.id);
      const lead = s.distance - opponent.distance;
      const left = s.duel.end - s.t;
      if (contest.dataset.rival !== opponent.id) contest.dataset.rival = opponent.id;
      contest.classList.toggle("last", left <= 1.5);
      set(hud[".challenger"], opponent.name);
      set(hud[".clock"], "残り " + (Math.ceil(left * 10) / 10).toFixed(1) + "秒");
      set(
        hud[".situation b"],
        Math.abs(lead) < 0.1 ? "横並び！" : Math.abs(lead).toFixed(1) + (lead > 0 ? " m リード" : " m ビハインド"),
      );
      hud[".tug i"].style.transform = "translateX(" + Math.min(24, Math.max(-24, lead * 4.8)) + "%)";
    }
    set(
      hud[".banner span"],
      countdown > 0
        ? Math.ceil(countdown)
        : s.done
          ? "GOAL"
          : s.t < 0.57
            ? "GO!"
            : s.duel
              ? ""
              : s.t < showUntil
                ? message
                : s.final
                  ? "ラストスパート！"
                  : "",
    );
    judge.hidden = s.t >= gradeUntil || s.done;
    track.draw(s, dt, Math.max(0, (pulseUntil - s.t) / 0.38), motion.matches, finishTime, countdown >= 0.72);
  }
  function tick(now) {
    // カウント終了やゴールで change が先に次のフレームを予約したら二重に回さない。
    frame = 0;
    const dt = Math.max(0, Math.min(0.1, (now - last) / 1000)) * Math.max(0.25, Math.min(12, timeScale));
    last = now;
    if (screen === "finish") {
      finishTime += dt;
      if (finishTime >= 1.35) return results();
    } else if (screen === "count") {
      const count = Math.ceil(countdown);
      countdown -= dt;
      if (countdown <= 0) {
        change("race");
        audio.play("go");
      } else if (count !== Math.ceil(countdown)) audio.play("count");
    } else if (screen === "race") {
      carry += dt;
      while (carry >= DT && !s.done) {
        if (pilot) pilotInput(s, pilot);
        step(s, DT);
        carry -= DT;
      }
      feedback();
      const duel = s.duel;
      audio.update({
        running: !s.done,
        speed: s.speed,
        boost: s.boosting,
        duel: !!duel,
        duelGap: duel ? s.distance - s.rivals.find((r) => r.id === duel.id).distance : 0,
        duelProgress: duel ? (s.t - duel.start) / (duel.end - duel.start) : 0,
        final: s.final,
        t: s.t,
      });
    } else return;
    render(dt);
    if (!frame) frame = requestAnimationFrame(tick);
  }
  function action(selector, fn) {
    all(selector).forEach((el) =>
      listen(el, "click", () => {
        audio.unlock();
        audio.play("select");
        fn();
      }),
    );
  }
  action(".sound", () => {
    muted = !muted;
    sound();
    audio.unlock();
    if (!onExit) save("muted", muted ? "1" : "0");
  });
  action(".help", () => {
    returnTo = screen;
    change("rules");
  });
  action(".close", () => change(returnTo));
  action(".prev", () => select(level - 1));
  action(".next", () => select(level + 1));
  action(".start,.retry", start);
  action(".pause", pause);
  action(".resume", () => change(previous));
  action(".home", () => (onExit ? onExit() : change("title")));
  const speak = () => {
    if (screen !== "race") return;
    call(s);
    feedback();
  };
  listen(voice, "pointerdown", (e) => {
    if (!e.button) speak();
  });
  listen(voice, "click", (e) => {
    if (!e.detail) speak();
  });
  listen(boost, "pointerdown", (e) => {
    if (!["count", "race"].includes(screen) || pointer !== null || e.button) return;
    boost.setPointerCapture(e.pointerId);
    pointer = e.pointerId;
    whip(s, true);
  });
  function release(e) {
    if (e.pointerId !== pointer) return;
    pointer = null;
    whip(s, keyDown);
  }
  for (const type of ["pointerup", "pointercancel", "lostpointercapture"]) listen(boost, type, release);
  listen(shell, "contextmenu", (e) => e.preventDefault());
  listen(window, "keydown", (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey || e.repeat) return;
    if (e.code === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      if (screen === "paused") change(previous);
      else if (screen === "rules") change(returnTo);
      else if (onExit && ["guide", "cups", "result"].includes(screen)) onExit();
      else pause();
    } else if (["race", "count"].includes(screen) && ["Space", "KeyX"].includes(e.code)) {
      e.preventDefault();
      if (e.code === "Space") speak();
      else {
        keyDown = true;
        whip(s, true);
      }
    }
  });
  listen(window, "keyup", (e) => {
    if (e.code === "KeyX" && keyDown) {
      keyDown = false;
      whip(s, pointer !== null);
    }
  });
  listen(window, "blur", pause);
  listen(document, "visibilitychange", () => {
    if (document.hidden) pause();
  });
  const observer = new ResizeObserver(() => {
    if (s && race.offsetWidth) {
      track.resize();
      render(0);
    }
  });
  observer.observe(race);
  sound();
  const visit = onExit ? meeting(node, { $, assets, action, change, start }, options) : null;
  if (visit) visit.open();
  else {
    select(level);
    $(".choose").hidden = true;
    $(".result .home").textContent = "タイトルへ";
  }
  return () => {
    controller.abort();
    observer.disconnect();
    cancelAnimationFrame(frame);
    audio.dispose();
    node.remove();
  };
}
