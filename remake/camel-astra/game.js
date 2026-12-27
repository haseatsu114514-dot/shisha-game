import { installStandaloneRotateGuard, isInterrupted, watchGameVisibility } from "../js/core/rotate-guard.js";
import { installPhraseWrap } from "../js/core/phrase-wrap.js";
import { attackProgress, canCounter, countering, createRace, step, call, whip, pilotInput, scoreState, PERFECT } from "./model.js";
import { raceBib } from "./camel.js";
import { createTrack, finishLanes, slowFinish, PHOTO, HOME_STRETCH } from "./track.js";
import { createAudio } from "./audio.js";
import { view } from "./view.js";

import { CAMEL_CUPS, PLAYER, scoreRace } from "../js/minigames/camel-race-model.js";
import { createTraining } from "./training.js";
import { rivalGuide } from "./rivals.js";
import { createStable } from "./stable.js";
import { skills } from "./bond.js";
import { meeting } from "./meeting.js";
const DT = 1 / 120;
const timeText = (seconds, precision = 2) => {
  const unit = 10 ** precision;
  const ticks = Math.floor(seconds * unit);
  return (
    Math.floor(ticks / (60 * unit)) +
    ":" +
    String(Math.floor(ticks / unit) % 60).padStart(2, "0") +
    "." +
    String(ticks % unit).padStart(precision, "0")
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
function localBond() {
  try {
    const saved = JSON.parse(read("bond"));
    if (saved) return saved;
  } catch {
    // 壊れていればタイムから復元する。
  }
  // 単体版の旧記録は大会ごとにタイムだけ。記録がある各大会の1走分を反映する。
  const plays = CAMEL_CUPS.filter(({ id }) => Number(read("time." + id)) > 0).length;
  return { plays };
}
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
  if (!onExit) installStandaloneRotateGuard();
  const node = document.createElement("div");
  if (onExit) {
    node.className = "camel-game astra";
    node.dataset.test = "camel-game";
  }
  const root = node.attachShadow({ mode: "open" });
  const style = document.createElement("link");
  // Shadow DOM 内の CSS が届くまで、各画面が同時に表示されるのを防ぐ。
  node.style.visibility = "hidden";
  style.rel = "stylesheet";
  style.href = stylesheet ?? assets("style.css");
  const reveal = () => node.style.removeProperty("visibility");
  if (options.watchStyle) options.watchStyle(style, reveal);
  else style.onload = style.onerror = reveal;
  const resultStyle = style.cloneNode();
  resultStyle.href = assets("result.css") + new URL(style.href).search;
  root.innerHTML = view;
  root.prepend(style, resultStyle);
  host.append(node);
  installPhraseWrap(root);
  const $ = (selector) => root.querySelector(selector);
  const all = (selector) => root.querySelectorAll(selector);
  const shell = $(".shell"),
    race = $(".race"),
    photo = $(".photo"),
    banner = $(".banner"),
    judge = $(".judge");
  const voice = $(".voice"),
    boost = $(".whip"),
    audio = createAudio(options),
    motion = matchMedia("(prefers-reduced-motion: reduce)");
  const logo = $(".logo img");
  logo.onerror = () => {
    $(".logo").textContent = logo.alt;
  };
  logo.src = assets("title.webp");
  const track = createTrack($(".race canvas"), assets);
  const pack = [0, 1, 2, 3].map(saddlecloth);
  $(".pack").append(...pack);
  const hud = {};
  for (const selector of [
    ".left strong",
    ".place b",
    ".chrono",
    ".gap",
    ".progress i",
    ".bar",
    ".bar i",
    ".breath b",
    ".recover-fx",
    ".skill-call",
    ".speed b",
    ".speed i",
    ".cutin",
    ".dashboard",
    ".voice i",
    ".voice span",
    ".whip span",
    ".counter-time",
    ".banner span",
    ".contest",
    ".challenger",
    ".tactic",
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
  let skillUntil = 0, skillAt;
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
  let training;
  function resetInput() {
    keyDown = false;
    if (pointer !== null && boost.hasPointerCapture(pointer)) boost.releasePointerCapture(pointer);
    pointer = null;
    if (s) {
      whip(s, false);
      s.boosting = false;
    }
  }
  function change(next) {
    if (screen === "guide" && next !== screen) menu.closeGuide();
    if (screen === "training" && next !== screen) {
      resetInput();
      training = null;
      voice.disabled = boost.disabled = false;
    }
    screen = shell.dataset.screen = next;
    node.dataset.phase = next;
    options.onPhase?.(next);
    // 終了と一時停止は同じ位置の操作。表示中の入口だけを有効にする。
    const close =
      next === "title" && onExit
        ? $(".leave")
        : ["cups", "guide", "rivals"].includes(next)
          ? $("." + next + " .return-title")
          : next === "stable" ? $(".stable-back") : $(".pause");
    const lastClose = $('[data-test="camel-close"]');
    if (close !== lastClose) {
      delete lastClose.dataset.test;
      close.dataset.test = "camel-close";
    }
    race.inert = !["count", "race", "training"].includes(next);
    if (next === "title" && !onExit) select(level);
    if (next !== "race") audio.update({ running: false });
    if (["count", "race", "finish", "training", "rivals"].includes(next)) {
      last = performance.now();
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(tick);
    } else cancelAnimationFrame(frame);
  }
  function start(index = level) {
    level = index;
    const cup = CAMEL_CUPS[level];
    resetInput();
    s = createRace(Math.max(0, level - 1), seed ?? Math.floor(Math.random() * 2 ** 32), { ...cup, skill: stable.skill });
    skillUntil = 0;
    skillAt = null;
    carry = gradeUntil = pulseUntil = showUntil = finishTime = 0;
    message = "";
    countdown = 3;
    audio.play("count");
    change("count");
    track.start();
    render(0);
  }
  const coach = $(".training"),
    summary = $(".summary");
  const back = $(".training > .return-title");
  const keyboard = matchMedia("(pointer: fine)");
  function train() {
    resetInput();
    delete coach.dataset.step;
    training = createTraining();
    s = training.race;
    carry = gradeUntil = pulseUntil = showUntil = finishTime = countdown = 0;
    message = "";
    // リトライ時にもカメラの距離、演出、入力をリセットする。
    change("training");
    track.start();
    render(0);
  }
  function coachStep() {
    const phase = training.phase;
    const ready = training.canCall();
    const done = phase === "done";
    if (coach.dataset.step !== phase) {
      coach.dataset.step = phase;
      summary.hidden = !done;
      race.inert = done;
      const parent = done ? summary : coach;
      if (back.parentElement !== parent) parent.append(back);
      boost.disabled = !training.canWhip;
    }
    voice.disabled = !ready;
    if (done) return;
    const first = phase === "voice";
    const second = phase === "whip" || phase === "release";
    set($(".lesson-id"), "操作練習　" + (first ? 1 : second ? 2 : 3) + " / 3");
    set($(".coach strong"), first ? "声掛け" : second ? "ムチ" : "競り合い");
    set($(".coach span"), training.instruction(keyboard.matches));
    if (phase === "release") set(hud[".whip span"], "指を離そう");
  }
  // 合図を待つ間はフレームを予約しない。操作した時だけ時計を動かす。
  function resumeTraining() {
    if (!training || frame || training.phase === "done") return;
    last = performance.now();
    frame = requestAnimationFrame(tick);
  }
  function hold(held) {
    whip(s, held);
    if (training && !held) s.boosting = false;
    resumeTraining();
  }
  function pause() {
    if (screen === "training") {
      resetInput();
      resumeTraining();
      return;
    }
    if (screen !== "count" && screen !== "race") return;
    previous = screen;
    resetInput();
    change("paused");
  }
  let run, award;
  function marginText() {
    const other = s.rivals.find((r) => r.rank === (s.won ? 2 : 1));
    const margin = Math.abs(s.margin);
    const difference = margin < 0.005 ? "鼻差" : margin.toFixed(2) + " m 差";
    return (s.won ? "2着の" : "先頭の") + other.name + "と " + difference;
  }
  function showRecord(tab) {
    for (const name of ["order", "stats", "review"]) {
      $(".show-" + name).setAttribute("aria-pressed", String(tab === name));
      $("." + name).hidden = tab !== name;
    }
    const { rank, timing, stamina } = run.parts;
    const breakdown = `着順 ${rank}/40　声掛け ${timing}/35　スタミナ ${stamina}/25`;
    const note = $(".result-note");
    set(note, tab === "stats" ? breakdown : tab === "order" && award ? award : marginText());
    const target = tab === "review" && menu.nextTarget?.(run);
    if (target) {
      const label = document.createElement("strong");
      label.textContent = target;
      note.append(label);
    }
  }

  function advice() {
    const lastTurn = s.splits[2];
    if (!s.whipTime && !s.perfect && !s.good && !s.badCalls) {
      return "まずは声を届けよう。白い輪が背中の輪に重なったら、左を一度だ。";
    }
    if (s.rank <= 3 && run.stats.spam > (run.cup === "standard" ? 1 : 0)) {
      return "声が続くと迷うんだ。輪が合うたびに一度だけ呼んでくれ。";
    }
    if (s.rank <= 3 && run.parts.stamina < 25) {
      if (s.stamina > PLAYER.warning) return "まだ走れるぞ。直線でムチを使って、残り30〜40でゴールだ。";
      if (s.stamina < PLAYER.tired) return "少し飛ばしたな。スタミナを30〜40残してゴールだ。";
    }
    if (s.won) {
      if (s.counters >= 2 && !s.duelLosses) return "相手が動くたびに、こっちも一歩。……悪くない。";
      if (lastTurn.rank > 1) return "最後の直線で" + (lastTurn.rank - 1) + "頭抜いたな。……悪くない。";
      if (!s.miss && !s.badCalls) return "呼ぶたびに耳が動いてたぞ。……悪くない。";
      if (s.margin < 1) return "鼻先ひとつでも勝ちは勝ちだ。水をやってこい。";
      if (s.duelWins) return "並ばれても慌てなかったな。……悪くない。";
      return "お前の声を覚えたようだな。帰りも呼んでみろ。";
    }
    if (s.spam) return "そう何度も呼ぶな。輪が重なる時に、一度だ。";
    if (s.earlyMiss > s.miss / 2) return "声が早い。白い輪が背中の輪に重なるまで待て。";
    if (s.miss > s.good + s.perfect) return "まずはムチを置け。輪が重なるたびに呼んでやれ。";
    if (s.emptyWhip > 1) return "息が切れたらムチを離せ。その方が早く息が戻る。";
    if (lastTurn.stamina < 20) return "直線の手前でもう息が荒い。次はスタミナを残せ。";
    if (!s.spurtWhip) return "直線まで脚を残せたな。そこでムチを長押しだ。";
    if (s.duelLosses && !s.counters) return "相手が出たら、金色のムチを押し直せ。息がもつ。";
    if (s.duelLosses) return "並んだらムチを押したまま、輪に合わせて呼べ。";
    if (Math.abs(s.margin) < 1) return "あと一歩だ。次も最後まで声を届けてやれ。";
    return "声がぴたりと合うと、あいつはもうひと伸びするぞ。";
  }

  function showReview() {
    $(".splits").replaceChildren(...s.splits.map(({ marker, rank, stamina }) => {
      const point = document.createElement("div");
      point.innerHTML = `<span>${marker} m</span><strong>${rank}<small>位</small></strong>
        <meter min="0" max="100" low="20" optimum="100" value="${stamina}" aria-label="スタミナ"></meter>
        <span>スタミナ ${stamina}</span>`;
      return point;
    }));
    $(".advice img").src = assets("../img/ui/face_icons/new/face_khalil.webp");
    set($(".advice p"), advice());
  }
  function saddlecloth(index) {
    const { number, cloth, edge, fold } = raceBib(index);
    const bib = document.createElement("span");
    bib.className = "bib";
    bib.setAttribute("role", "img");
    bib.setAttribute("aria-label", "ゼッケン" + number + "番");
    bib.style.setProperty("--cloth", cloth);
    bib.style.setProperty("--edge", edge);
    bib.style.setProperty("--fold", fold);
    set(bib, number);
    return bib;
  }
  function results() {
    const cup = CAMEL_CUPS[level];
    Object.assign($(".result").dataset, { rank: run.rank, grade: run.grade, total: run.total });
    set($(".result-level span"), cup.name);
    set($(".result h2 b"), run.rank);
    set($(".rating strong"), run.grade);
    set($(".score"), run.total);
    if (!onExit) {
      const key = "time." + cup.id;
      const record = Number(read(key));
      const best = !record || s.t < record;
      if (best) save(key, s.t);
      set($(".best"), timeText(best ? s.t : record, 3));
      $(".result").classList.toggle("new-best", best);
    }
    award = onExit ? menu.record(run) : "";
    const rows = s.order.map((id, i) => {
      const lane = s.photo.lanes.find((r) => r.id === id);
      const row = document.createElement("li");
      row.dataset.id = id;
      const place = document.createElement("span"),
        rank = document.createElement("b"),
        label = document.createElement("strong"),
        time = document.createElement("span");
      set(rank, i + 1);
      place.className = "placing";
      place.append(rank, "着");
      set(label, lane.name);
      if (id === "player") {
        set($(".board-name"), lane.name);
        const player = document.createElement("small");
        set(player, "あなた");
        label.append(player);
      }
      // 10 cm 程度の差だと百分の一秒では同じタイムに見える。
      const finish = id === "player" ? s.finishedAt : s.rivals.find((r) => r.id === id).finishedAt;
      time.className = "finish-time";
      set(time, timeText(finish, 3));
      row.append(place, saddlecloth(lane.index), label, time);
      return row;
    });
    $(".order").replaceChildren(...rows);
    const values = [
      s.perfect + s.good + " / " + (s.perfect + s.good + s.miss),
      s.bestCombo,
      s.duelWins + " / " + (s.duelWins + s.duelLosses),
      s.counters + " 回",
    ];
    all(".stats > :not(.skill-log) dd:not(.best)").forEach((el, i) => set(el, values[i]));
    set($(".stats .spam"), "連打 " + run.stats.spam + "回");
    const skill = skills.find(({ id }) => id === s.skill);
    set($(".skill-log dt"), skill ? "得意技　" + skill.name : "得意技");
    set($(".skill-log dd"), !skill ? "選択なし"
      : skillAt != null ? "残り" + skillAt + " mで発動"
      : s.skill === "grit" ? "未発動（競り負けなし）" : "未発動（スタミナ20超）");
    $(".skill-log").classList.toggle("used", skillAt != null);
    showReview();
    showRecord("order");
    change("result");
  }

  function showPhoto() {
    const decided = !slowFinish(s) || motion.matches || finishTime >= PHOTO.reveal;
    const left = PHOTO.shutter - finishTime;
    let phase = "slow";
    if (decided) phase = "decided";
    else if (left <= 0) phase = "shutter";
    else if (left <= 0.46) phase = "lastBeat";
    else if (left <= 1.06) phase = "beat";
    if (photo.dataset.phase === phase) return;
    photo.dataset.phase = phase;
    if (phase === "beat" || phase === "lastBeat") audio.play("duel");
    if (phase === "shutter") audio.play("finish");
    if (!decided) return;
    const winner = s.photo.lanes.find((r) => r.id === s.order[0]);
    set($(".winner strong"), winner.name);
    const cheer = stable.firstWin ? "初勝利！ やったな、ハビーバ！"
      : s.splits[2]?.rank > 1 ? "大逆転！ 信じてたぞ、相棒！"
      : Math.abs(s.margin) < 1 ? "逃げ切った！ いいぞ、相棒！"
      : "やったな、ハビーバ！";
    set($(".outcome"), s.won ? cheer : "ハビーバ（あなた）は" + s.rank + "着");
    set($(".difference"), marginText());
    audio.play(s.won ? "victory" : "result");
  }

  let barFlashTimer = 0;
  function flashBar() {
    const bar = hud[".bar"];
    bar.classList.add("flash");
    clearTimeout(barFlashTimer);
    barFlashTimer = setTimeout(() => bar.classList.remove("flash"), 550);
  }
  function popNumber(scale = "1.3") {
    if (motion.matches) return;
    hud[".breath b"].animate([{ scale }, { scale: "1" }], { duration: 220 });
  }
  // 瞬間回復の見せ方（#5558）: バーの上に実際の回復量を浮かせ、バーを光らせて数値を跳ねさせる。
  function showRecoverFx({ amount, source }) {
    const el = hud[".recover-fx"];
    el.textContent = "+" + Math.round(amount);
    el.classList.toggle("duel", source === "duel");
    el.classList.remove("show");
    void el.offsetWidth;
    el.classList.add("show");
    flashBar();
    popNumber(source === "duel" ? "1.45" : "1.3");
  }

  function duelCall(won) {
    const rival = s.rivals.find((r) => r.id === s.lastDuelId);
    if (won) {
      if (s.duelWins >= 2 && !s.duelLosses) return rival.name + "を抑え、" + s.duelWins + "連勝！";
      if (rival.id === "kamal") return "カマルを振り切った！";
      if (rival.id === "reef") return "リーフに競り勝った！";
      return "粘るサブールに競り勝った！";
    }
    if (rival.id === "kamal") return "カマル、一歩先へ！";
    if (rival.id === "reef") return "リーフが前に出た！";
    return "サブール、譲らない！";
  }

  function feedback() {
    for (const fx of s.fx) if (fx.type === "recover") showRecoverFx(fx);
    s.fx.length = 0;
    for (const event of s.events) {
      if (event !== "finish") audio.play(event === "skill" ? "ready" : event);
      if (event === "skill") {
        set(hud[".skill-call"], skills.find(({ id }) => id === s.skill).call);
        skillAt = Math.ceil(s.length - s.distance);
        skillUntil = s.t + 1.65;
      }
      if (["perfect", "good", "miss"].includes(event)) {
        judge.dataset.grade = event;
        set(judge, event.toUpperCase() + (event === "miss" ? "" : "!"));
        if (event === "miss") {
          const hint = document.createElement("small");
          set(hint, s.lastEarly ? "早い！ ひと呼吸" : "輪が重なる時に！");
          judge.append(hint);
        }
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
      if (event === "ready") {
        // 息切れ解除はテキストでなくバーの光と数値の跳ねで知らせる（#5558）。
        flashBar();
        popNumber("1.2");
      }
      if (event === "win" || event === "lose" || event === "final") {
        message = event === "final" ? "ラストスパート！" : duelCall(event === "win");
        showUntil = s.t + 1.22;
      }
      if (event === "finish") {
        // ゴール演出中に訪問が中断されても完走を落とさない。
        run = { ...scoreRace(scoreState(s)), skill: s.skill, bestCombo: s.bestCombo, counters: s.counters };
        stable.finish(run);
        delete photo.dataset.phase;
        photo.classList.toggle("win", s.won);
        // 接戦か1着の時だけリプレイを映す。1頭だけなら最後のひと伸びから映す（#5470、#5558）。
        if (!motion.matches && slowFinish(s)) {
          if (finishLanes(s).length === 1) finishTime = PHOTO.shutter - 0.8;
          else audio.play("duel");
        }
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
    if (s.done) {
      showPhoto();
      track.draw(s, dt, 0, motion.matches, finishTime, false);
      return;
    }
    hud[".skill-call"].hidden = !!training || s.t >= skillUntil;
    hud[".dashboard"].classList.toggle("skill-active", !hud[".skill-call"].hidden);
    const delta = s.cue ? s.cue.at - s.t : Infinity;
    const visible = s.cue && delta <= s.cue.lead;
    const hit = training ? training.canCall() : Math.abs(delta) <= PERFECT;
    const leader = s.rivals.find((r) => r.rank === (s.rank === 1 ? 2 : 1));
    const gap = s.distance - leader.distance;
    set(hud[".place b"], s.rank);
    // 左から着順。ゼッケン自体は動かさず、追い抜いた時だけ並べ替える。
    if (pack[0].style.order !== String(s.rank)) pack[0].style.order = s.rank;
    s.rivals.forEach((r, i) => {
      if (pack[i + 1].style.order !== String(r.rank)) pack[i + 1].style.order = r.rank;
    });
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
    fill(hud[".bar i"], s.stamina / 100);
    // 自然回復中はバーを淡く緑に染める。警告色（low）が優先されるよう CSS 側で低優先にする（#5558）。
    hud[".bar"].classList.toggle("recovering", !s.boosting && s.stamina < 100);
    hud[".dashboard"].classList.toggle("low", s.stamina < 20 || s.exhausted);
    boost.classList.toggle("active", s.boosting);
    boost.classList.toggle("locked", s.exhausted);
    const opening = canCounter(s);
    const saving = countering(s);
    boost.classList.toggle("opening", opening);
    boost.classList.toggle("saving", saving);
    hud[".bar"].classList.toggle("saving", saving);
    if (opening || saving) {
      fill(hud[".counter-time"], opening ? 1 - attackProgress(s) : s.duel.counterUntil - s.t);
    }
    set(
      hud[".whip span"],
      s.exhausted ? "離して息を整える"
        : saving ? "消費ゼロ！"
        : opening ? (s.held ? "押し直して応戦" : "長押しで応戦")
        : s.boosting ? "加速中！"
        : s.final ? "加速力アップ" : "長押しで加速",
    );
    voice.classList.toggle("hit", hit);
    // 輪だけが伸縮する。毎コマ変わる値をボタンの文字や装飾 SVG に継承させない。
    hud[".voice i"].style.opacity = visible ? "1" : "0";
    if (visible) hud[".voice i"].style.setProperty("--ring", 1 + (delta / s.cue.lead) * 0.45);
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
      contest.classList.toggle("opening", opening);
      contest.classList.toggle("saving", saving);
      set(hud[".tactic"], saving ? "応戦成功！" : opening ? "相手が加速！" : opponent.style);
      set(hud[".challenger"], opponent.name);
      set(hud[".clock"], "残り " + (Math.ceil(left * 10) / 10).toFixed(1) + "秒");
      set(
        hud[".situation b"],
        Math.abs(lead) < 0.1 ? "横並び！" : Math.abs(lead).toFixed(1) + (lead > 0 ? " m リード" : " m ビハインド"),
      );
      hud[".tug i"].style.transform = "translateX(" + Math.min(24, Math.max(-24, lead * 4.8)) + "%)";
    }
    const remaining = s.length - s.distance;
    const stretch = remaining <= HOME_STRETCH;
    banner.classList.toggle("stretch", stretch);
    let line = "";
    if (countdown > 0) line = Math.ceil(countdown);
    else if (s.t < 0.57) line = "GO!";
    else if (!s.duel) {
      if (s.t < showUntil) line = message;
      else if (stretch) {
        // 読んでいる間に先頭が入れ替わっても、順位表示と食い違わない実況にする。
        if (Math.abs(gap) < PHOTO.threshold) {
          line = s.rank <= 2 ? "ハビーバと" + leader.name + "、大接戦！" : "先頭争いは大混戦！";
        } else if (gap < -10) line = "ハビーバ、もうひと伸び！";
        else line = gap > 10 ? "ハビーバ、最後まで駆け抜けろ！" : "ハビーバ、ここが勝負だ！";
        message = line;
        showUntil = remaining < HOME_STRETCH * 0.65 ? Infinity : s.t + 1.4;
      } else if (s.final) line = "ラストスパート！";
    }
    set(hud[".banner span"], line);
    judge.hidden = s.t >= gradeUntil;
    if (training) coachStep();
    track.draw(s, dt, Math.max(0, (pulseUntil - s.t) / 0.38), motion.matches, finishTime, countdown >= 0.72);
  }
  function tick(now) {
    // カウント終了やゴールで change が先に次のフレームを予約したら二重に回さない。
    frame = 0;
    // 練習中とゴール演出中は一時停止メニューがないため、時計だけを止める。
    if (isInterrupted()) {
      last = now;
      frame = requestAnimationFrame(tick);
      return;
    }
    if (screen === "rivals") {
      guide.draw(now);
      if (!motion.matches) frame = requestAnimationFrame(tick);
      return;
    }
    if (screen === "race") track.sampleFrame(now - last);
    const dt =
      Math.max(0, Math.min(0.1, (now - last) / 1000)) * (training ? 1 : Math.max(0.25, Math.min(12, timeScale)));
    last = now;
    if (screen === "training") {
      carry += dt;
      let elapsed = 0,
        waiting = false;
      while (carry >= DT) {
        if (!training.advance(DT)) {
          waiting = true;
          carry = 0;
          break;
        }
        elapsed += DT;
        carry -= DT;
      }
      feedback();
      render(elapsed);
      if (training.phase === "done") {
        audio.play("victory");
        resetInput();
        return;
      }
      if (!waiting) frame = requestAnimationFrame(tick);
      return;
    }
    if (screen === "finish") {
      finishTime += dt;
      // リプレイ対象（接戦か1着）でなければ尺は使わず、短く結果へ進む（#5470、#5558）。
      const limit = slowFinish(s) ? (motion.matches ? PHOTO.end - PHOTO.reveal : PHOTO.end) : PHOTO.skipDuration;
      if (finishTime >= limit) return results();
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
  if (!onExit) action(".start", start);
  action(".show-order", () => showRecord("order"));
  action(".show-stats", () => showRecord("stats"));
  action(".show-review", () => showRecord("review"));
  action(".retry", start);
  action(".pause", pause);
  action(".resume", () => change(previous));
  action(".home", () => (onExit ? onExit() : change("title")));
  const speak = () => {
    if (screen === "training") {
      training.speak();
      feedback();
      coachStep();
      resumeTraining();
      return;
    }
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
    if (!["count", "race", "training"].includes(screen) || boost.disabled || pointer !== null || e.button) return;
    boost.setPointerCapture(e.pointerId);
    pointer = e.pointerId;
    hold(true);
  });
  function release(e) {
    if (e.pointerId !== pointer) return;
    pointer = null;
    hold(keyDown);
  }
  for (const type of ["pointerup", "pointercancel", "lostpointercapture"]) listen(boost, type, release);
  listen(shell, "contextmenu", (e) => e.preventDefault());
  listen(window, "keydown", (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey || e.repeat) return;
    if (e.code === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      if (screen === "paused") change(previous);
      else if (screen === "stable") stable.back();
      else if (screen === "rules") change(returnTo);
      else if (["guide", "cups", "training", "rivals"].includes(screen)) change("title");
      else if (onExit && ["title", "result"].includes(screen)) onExit();
      else pause();
    } else if (
      ["race", "count", "training"].includes(screen) &&
      training?.phase !== "done" &&
      ["Space", "KeyX"].includes(e.code)
    ) {
      e.preventDefault();
      if (e.code === "Space") speak();
      else if (!boost.disabled) {
        keyDown = true;
        hold(true);
      }
    }
  });
  listen(window, "keyup", (e) => {
    if (e.code === "KeyX" && keyDown) {
      keyDown = false;
      hold(pointer !== null);
    }
  });
  listen(window, "blur", pause);
  watchGameVisibility(() => {
    if (isInterrupted()) pause();
  }, { signal: controller.signal });
  const menu = meeting(node, { $, assets, action, change, start, train }, options);
  const stable = createStable({
    $, action, change,
    canEnter: menu.canEnter,
    record: onExit ? options.camelRecord : localBond(),
    save: onExit ? null : (bond) => save("bond", JSON.stringify(bond)),
    onEquip: options.onEquip,
  });
  const guide = rivalGuide({ $, action, assets, change, track, motion });
  const observer = new ResizeObserver(() => {
    if (screen === "rivals") guide.resize();
    if (s && race.offsetWidth) {
      track.resize();
      render(0);
    }
  });
  observer.observe(race);
  observer.observe($(".portrait"));
  listen(motion, "change", () => {
    if (screen !== "rivals") return;
    cancelAnimationFrame(frame);
    guide.resize();
    if (!motion.matches) frame = requestAnimationFrame(tick);
  });
  sound();
  change("title");
  if (!onExit) {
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
