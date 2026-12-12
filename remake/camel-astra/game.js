import { createRace, step, call, whip, LENGTH, PERFECT } from "./model.js";
import { createTrack } from "./track.js";
import { createAudio } from "./audio.js";
import { view } from "./view.js";

const levels = ["初級", "中級", "上級"];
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
export function mountRace(host, { onFinish = () => {} } = {}) {
  const node = document.createElement("div");
  const root = node.attachShadow({ mode: "open" });
  const style = document.createElement("link");
  style.rel = "stylesheet";
  style.href = new URL("./style.css", import.meta.url);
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
    audio = createAudio(),
    motion = matchMedia("(prefers-reduced-motion: reduce)");
  const track = createTrack($("canvas"));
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
    ".banner i",
  ])
    hud[selector] = $(selector);
  const controller = new AbortController();
  const listen = (el, type, handler) => el.addEventListener(type, handler, { signal: controller.signal });
  let muted = read("muted") === "1",
    level = 1,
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
    level = (n + levels.length) % levels.length;
    const best = Number(read("four.best" + level));
    set($(".level"), levels[level]);
    set($(".record"), best ? "自己ベスト  " + timeText(best) : "ドバイ  •  ４頭立て");
  }
  function change(next) {
    screen = shell.dataset.screen = next;
    race.inert = !["count", "race"].includes(next);
    if (next === "title") select(level);
    if (next !== "race") audio.update({ running: false });
    if (["count", "race", "finish"].includes(next)) {
      last = performance.now();
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(tick);
    } else cancelAnimationFrame(frame);
  }
  function start() {
    keyDown = false;
    pointer = null;
    s = createRace(level, Math.floor(Math.random() * 2 ** 32));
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
  function results() {
    const record = Number(read("four.best" + level));
    const best = !record || s.t < record;
    if (best) save("four.best" + level, s.t);
    set($(".result-level"), "DUBAI  •  " + LENGTH + " m  /  " + levels[level]);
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
    set($(".time"), timeText(s.t));
    set($(".best"), best ? "自己ベスト更新！" : "自己ベスト  " + timeText(record));
    const values = [
      s.perfect + s.good + " / " + (s.perfect + s.good + s.miss),
      s.bestCombo,
      s.duelWins + " / " + (s.duelWins + s.duelLosses),
    ];
    all(".stats b").forEach((el, i) => set(el, values[i]));
    const advice = s.won
      ? s.perfect +
        "回の PERFECT！ " +
        (level < 2 ? "次は" + levels[level + 1] + "に挑戦しよう。" : "さらに記録を縮めよう。")
      : s.miss > 4
        ? "輪が重なったら声掛け。スタミナも戻るよ。"
        : s.duelLosses > s.duelWins
          ? "競り合いでムチを使って、前に出よう。"
          : "残り200mでムチが強くなる。スタミナを温存してみよう。";
    set($(".advice"), advice);
    change("result");
    audio.play(s.won ? "victory" : "result");
    onFinish({
      rank: s.rank,
      order: [...s.order],
      level,
      time: s.t,
      margin: s.margin,
      perfect: s.perfect,
      good: s.good,
      miss: s.miss,
      duelWins: s.duelWins,
    });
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
      if (event === "win" || event === "lose" || event === "final") {
        message =
          event === "win"
            ? "競り勝ち！"
            : event === "lose"
              ? s.rivals.find((r) => r.id === s.lastDuelId).name + "が前へ"
              : "ラストスパート！";
        showUntil = s.t + 1.22;
      }
      if (event === "finish") change("finish");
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
    set(hud[".left strong"], Math.max(0, Math.ceil(LENGTH - s.distance)));
    set(
      hud[".gap"],
      Math.abs(gap) < 0.1 ? "横並び" : (s.rank === 1 ? "２位と " : "先頭と ") + Math.abs(gap).toFixed(1) + " m 差",
    );
    hud[".cutin"].hidden = countdown < 0.72;
    hud[".speed i"].style.transform = "rotate(" + (-90 + (Math.min(s.speed * 3.6, 110) * 180) / 110) + "deg)";
    set(hud[".chrono"], timeText(s.t));
    fill(hud[".progress i"], s.distance / LENGTH);
    set(hud[".speed b"], Math.round(s.speed * 3.6));
    set(hud[".breath b"], Math.ceil(s.stamina));
    hud[".bar i"].style.width = s.stamina + "%";
    hud[".dashboard"].classList.toggle("low", s.stamina < 20 || s.exhausted);
    boost.classList.toggle("active", s.boosting);
    boost.classList.toggle("locked", s.exhausted);
    set(
      hud[".whip span"],
      s.exhausted ? "30まで回復待ち" : s.boosting ? "加速中！" : s.final ? "加速力アップ" : "長押しで加速",
    );
    voice.classList.toggle("hit", hit);
    voice.style.setProperty("--visible", visible ? 1 : 0);
    if (visible) voice.style.setProperty("--ring", 1 + (delta / s.cue.lead) * 0.45);
    set(hud[".voice span"], hit ? "今だ！" : "輪が重なったら");
    const big = countdown > 0 || s.t < 0.57;
    banner.classList.toggle("big", big);
    banner.classList.toggle("duel", !!s.duel);
    if (s.duel) fill(hud[".banner i"], (s.duel.end - s.t) / (s.duel.end - s.duel.start));
    set(
      hud[".banner span"],
      countdown > 0
        ? Math.ceil(countdown)
        : s.done
          ? "GOAL"
          : s.t < 0.57
            ? "GO!"
            : s.duel
              ? s.rivals.find((r) => r.id === s.duel.id).name + "と競り合い"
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
    const dt = Math.max(0, Math.min(0.1, (now - last) / 1000));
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
        step(s, DT);
        carry -= DT;
      }
      feedback();
      audio.update({ running: !s.done, speed: s.speed, boost: s.boosting, duel: !!s.duel, final: s.final, t: s.t });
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
    save("muted", muted ? "1" : "0");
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
  action(".home", () => change("title"));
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
      if (screen === "paused") change(previous);
      else if (screen === "rules") change(returnTo);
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
  select(level);
  return () => {
    controller.abort();
    observer.disconnect();
    cancelAnimationFrame(frame);
    audio.dispose();
    node.remove();
  };
}
