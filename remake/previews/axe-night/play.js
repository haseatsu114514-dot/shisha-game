import {
  AIM_RANGE,
  CLUSTERS,
  DIVISIONS,
  KILLS,
  POWER,
  SWAY,
  canCall,
  killState,
  gaugeAt,
  axisAt,
  releaseAimAt,
  totalOf,
  liftFor,
  closuresOf,
} from "../../js/minigames/axe-model.js";
import { AXE_FEEL } from "../../js/minigames/axe-feel.js";
import { axePower, axeGreenBand } from "../../js/minigames/axe-equipment.js";
import { KEYBOARD_HOLD_MS } from "../../js/minigames/axe-pull-input.js";
import { FLICK, flickRead, flickDriftScale } from "../../js/minigames/axe-pull-model.js";
import { killPlaces } from "../../js/minigames/axe-presentation.js";
import { heatOf } from "../../js/minigames/axe-challenges.js";
import { COMPANIONS, reaction, matchReaction } from "../../js/minigames/axe-companions.js";
import { Session } from "./session.js";
import { Board } from "./board.js";
import { playScreen, icon, portrait } from "./ui.js";

const aiming = (phase) => ["x", "y", "power"].includes(phase);
const sample = (e) => ({ x: e.clientX, y: e.clientY, t: e.timeStamp });
const inBand = (power) => power >= POWER.sweetMin && power <= POWER.sweetMax;
const actions = { ready: "構える", x: "横を止める", y: "縦を止める", power: "長押し → 離す", flight: "投げています" };
const hint = {
  ready: "青を狙うなら、構える前に宣言",
  x: "左右に動く白線をタップで止めよう",
  y: "上下に動く白線をタップで止めよう",
  power: "緑で離すか、上にフリック",
};
const step = { ready: 0, x: 0, y: 1, power: 2, flight: 3, cpu: 3, result: 3 };

export const tiles = (shots, count, active = false) =>
  Array.from({ length: count }, (_, i) => {
    const s = shots[i];
    const style = s?.called ? "blue" : s?.score === 6 ? "red" : active && i === shots.length ? "now" : "";
    return `<i class="${style}">${s?.score ?? (style ? "◆" : "·")}</i>`;
  }).join("");

function feedback(shot, bonus) {
  if (!shot.stuck) {
    const why = { "off-board": "板の外", weak: "回転不足", rotation: "回りすぎ" }[shot.dropReason];
    return why + " ・ " + Math.round(shot.power * 100) + "%" + (bonus ? "　宣言＋1" : "");
  }
  if (shot.outcome === "killshot-miss") return "宣言した青を外したため 0点";
  if (shot.closedAdjust) return "閉じた円に命中 ・ " + shot.score + "点";
  const pct = Math.round(shot.power * 100);
  return `${shot.score}点　回転 ${pct}% ・ ${inBand(shot.power) ? "ちょうどいい" : shot.power < POWER.ideal ? "弱め" : "強め"}`;
}

// The same clock drives the guide, fatigue, focus and release. No timers run in menus.
export class Play {
  constructor(root, options, { sound, lines, finish }) {
    this.session = new Session(options);
    this.root = root;
    this.sound = sound;
    this.finish = finish;
    this.lines = lines;
    this.life = new AbortController();
    this.$ = (selector) => root.querySelector(selector);
    root.innerHTML = playScreen();
    this.board = new Board(root);
    this.needle = this.$(".needle");
    this.advice = this.$(".advice");
    this.action = this.$(".action");
    this.focusButton = this.$("[data-action=focus]");
    const on = (el, type, fn) => el.addEventListener(type, fn, { signal: this.life.signal });
    for (const el of [this.action, this.$(".board")]) {
      on(el, "pointerdown", (e) => {
        if (!e.isPrimary || e.button !== 0 || this.paused) return;
        e.preventDefault();
        if (el !== this.action && this.phase === "ready" && !this.sudden) {
          const k = this.board.tappedKill(e.clientX, e.clientY);
          if (k) {
            this.declare(this.called === k.id ? null : k.id);
            return;
          }
        }
        if (this.phase === "power") el.setPointerCapture(e.pointerId);
        this.press(e.pointerId, e);
      });
      on(el, "pointermove", (e) => {
        if (this.hold?.id === e.pointerId) {
          const samples = this.hold.samples;
          samples.push(sample(e));
          if (samples.length > 100) samples.splice(1, 1);
        }
      });
      on(el, "pointerup", (e) => this.release(e.pointerId, e));
      on(el, "pointercancel", (e) => {
        if (this.hold?.id === e.pointerId) this.cancelHold();
      });
      on(el, "lostpointercapture", (e) => {
        if (this.hold?.id === e.pointerId) this.cancelHold();
      });
      on(el, "contextmenu", (e) => e.preventDefault());
    }
    on(window, "keydown", (e) => {
      if (this.paused || e.altKey || e.metaKey || e.ctrlKey) return;
      if (e.code === "KeyF" && !e.repeat) this.focus();
      if (!["Space", "Enter"].includes(e.code)) return;
      if (e.target.closest?.("button[data-action]:focus-visible")) return;
      e.preventDefault();
      if (!e.repeat) this.press(e.code);
    });
    on(window, "keyup", (e) => this.release(e.code));
    this.turn();
  }
  destroy() {
    this.life.abort();
    cancelAnimationFrame(this.frame);
  }
  pause(value) {
    if (this.paused === value) return;
    this.paused = value;
    if (value) {
      cancelAnimationFrame(this.frame);
      this.cancelHold();
    } else {
      this.stamp = performance.now();
      this.schedule();
    }
  }
  schedule() {
    cancelAnimationFrame(this.frame);
    if (this.paused || this.phase === "ready" || this.life.signal.aborted) return;
    if (this.phase === "result" && !this.session.match && this.elapsed >= 650) return;
    this.frame = requestAnimationFrame(() => this.tick());
  }
  clock() {
    const now = performance.now(),
      delta = now - this.stamp;
    this.stamp = now;
    this.elapsed += delta;
    if (aiming(this.phase)) this.held += delta;
    if (this.phase === "x" || this.phase === "y") this.aim[this.phase] = axisAt(gaugeAt(this.elapsed, 3600));
  }
  setPhase(phase) {
    this.phase = phase;
    if (phase !== "ready") this.$(".game-callout")?.remove();
    this.root.querySelector(".play").dataset.phase = phase;
    this.elapsed = 0;
    this.stamp = performance.now();
    this.render();
    this.schedule();
  }
  turn() {
    const s = this.session;
    this.actor = s.actor;
    this.sudden = s.sudden;
    this.called = s.forcedCall;
    this.index = this.actor === "player" ? s.shots.length : s.match.opponent.length;
    this.focusUsed = false;
    this.pending = null;
    this.$(".burst").hidden = true;
    this.$(".board")
      .getAnimations()
      .forEach((a) => a.cancel());
    if (this.actor === "opponent") {
      this.input = s.plan();
      this.pending = s.preview(this.input);
      this.called = this.pending.called;
      this.setPhase("cpu");
    } else {
      if (this.index === 5 || this.sudden || this.index === 9) {
        this.sound.play("switch");
        const cue = document.createElement("div");
        cue.className = "game-callout";
        cue.innerHTML = this.sudden
          ? "<small>SUDDEN DEATH</small>同点決着 ・ " + killPlaces[this.called] + "の青"
          : this.index === 5
            ? "<small>LANE 02</small>後半 ・ 的を交代！"
            : "<small>LAST THROW</small>最後の一投";
        this.$(".lane").append(cue);
        cue.onanimationend = () => cue.remove();
      }
      this.reset();
    }
  }
  reset() {
    this.$("[data-action=reset]").blur();
    this.held = 0;
    this.focusUntil = 0;
    this.hold = null;
    this.aim = { x: 0, y: 0 };
    this.setPhase("ready");
  }
  declare(id) {
    const s = this.session;
    if (this.phase !== "ready" || this.sudden) return;
    if (id && !canCall(id, s.shots, s.rules.throws)) {
      this.advice.textContent = "この高さの青は宣言できません";
      return;
    }
    this.called = id;
    this.sound.play(id ? "call" : "tap");
    this.render();
  }
  focus() {
    if (this.paused || this.focusUsed || !aiming(this.phase)) return;
    this.focusUntil = this.held + SWAY.focusDuration;
    this.focusUsed = true;
    this.focusButton.blur();
    this.sound.play("focus");
    this.focusButton.disabled = true;
  }
  press(id, e) {
    if (this.paused || this.hold) return;
    this.clock();
    if (this.phase === "ready") {
      this.sound.play("tap");
      this.setPhase("x");
    } else if (this.phase === "result" && this.elapsed >= AXE_FEEL.tempo.resultMin) this.next();
    else if (this.phase === "power") {
      this.hold = { id, at: this.elapsed, samples: e ? [sample(e)] : [], height: this.root.clientHeight };
      this.action.textContent = "緑で離す";
    } else if (["x", "y"].includes(this.phase) && this.elapsed >= AXE_FEEL.tempo.guard) {
      this.sound.play("lock");
      this.setPhase(this.phase === "x" ? "y" : "power");
    }
  }
  cancelHold() {
    if (!this.hold) return;
    this.hold = null;
    this.action.innerHTML = icon("up") + actions.power;
    this.advice.textContent = hint.power;
  }
  readHold() {
    const { samples, height, at } = this.hold;
    // Once a drag leaves the tap zone it stays a flick, even if the player
    // brings it back to cancel. Never turn a cancelled flick into a timed throw.
    if (samples.some((p) => Math.abs(p.y - samples[0].y) > height * FLICK.tapRise)) {
      const flick = flickRead(samples, height);
      return flick.throw || { miss: flick.miss || "shallow" };
    }
    return { raw: Math.min(1, (this.elapsed - at) / KEYBOARD_HOLD_MS), tilt: 0 };
  }
  inputAt(raw, tilt = 0) {
    const s = this.session,
      power = axePower(raw, s.gearId);
    const { x, y, sway } = releaseAimAt(this.aim, this.held, power, s.shots.length, this.held < this.focusUntil, s.steady);
    const { drift, leanOutside } = AXE_FEEL.flick;
    return {
      x,
      y,
      sway,
      baseAim: { ...this.aim },
      power,
      called: this.called,
      drift: flickDriftScale(tilt) * drift * (inBand(power) ? 1 : leanOutside),
    };
  }
  release(id, e) {
    if (this.paused || this.hold?.id !== id) return;
    this.clock();
    if (e) this.hold.samples.push(sample(e));
    const { raw, tilt, miss } = this.readHold();
    this.cancelHold();
    if (miss || raw < 0.06) {
      this.advice.textContent = miss === "lean" ? "真上に向かって弾こう" : "長押しして緑で離すか、上に弾こう";
      return;
    }
    this.input = this.inputAt(raw, tilt);
    this.pending = this.session.preview(this.input);
    this.launch();
  }
  launch() {
    this.sound.play("throw");
    this.setPhase("flight");
  }
  land() {
    this.pending = this.session.commit(this.input);
    const shot = this.pending,
      burst = this.$(".burst");
    this.sound.play(!shot.stuck ? "drop" : shot.score >= 7 ? "kill" : shot.score === 6 ? "bull" : "hit");
    burst.hidden = false;
    burst.className = "burst" + (shot.landing.y < 0 ? " low" : "") + (shot.score >= 7 ? " kill" : "");
    burst.textContent =
      shot.score >= 7
        ? "KILL SHOT +" + shot.score
        : shot.score === 6
          ? "BULL +6"
          : shot.score
            ? "+" + shot.score
            : shot.stuck
              ? "MISS"
              : "DROP";
    const heat = heatOf(this.session.shots);
    if (this.actor === "player" && !this.sudden && heat >= 2) {
      const streak = document.createElement("small");
      streak.textContent = heat + " COMBO";
      burst.append(streak);
    }
    this.setPhase("result");
    this.settled = false;

    if (!this.board.reduced && shot.stuck) {
      const r = shot.score >= 6 ? 4 : 2;
      this.$(".board").animate(
        [
          { transform: `translateY(${r}px) scale(0.984)` },
          { transform: `translateY(-${r}px) scale(1.014)`, offset: 0.32 },
          { transform: "translateY(1px)", offset: 0.65 },
          { transform: "none" },
        ],
        { duration: 210, easing: "ease-out" }
      );
    }
  }
  next() {
    if (this.session.gameOver) {
      this.pause(true);
      this.finish(this.session.result());
    } else this.turn();
  }
  tick() {
    this.clock();
    if (aiming(this.phase)) this.guide();
    if (this.phase === "cpu" && this.elapsed >= 850) this.launch();
    if (this.phase === "flight") {
      const duration = this.board.reduced ? 160 : this.called ? 820 : 570;
      if (this.elapsed >= duration) this.land();
      else this.board.flight(this.pending, this.elapsed / duration);
    }
    if (this.phase === "result") {
      if (!this.settled) {
        const contact = this.pending.stuck && !this.board.reduced ? 45 : 0;
        this.board.impact(this.pending, Math.max(0, this.elapsed - contact));
        this.settled = this.elapsed >= contact + 560;
      }
      if (this.session.match && this.elapsed >= (this.actor === "player" ? 1400 : 1750)) this.next();
    }
    this.schedule();
  }
  guide() {
    const charging = this.phase === "power";
    const { raw = POWER.ideal, tilt, miss } = this.hold ? this.readHold() : {};
    const input = this.inputAt(raw, tilt);
    const value = charging ? (this.hold ? raw : 0) : (this.aim[this.phase] / AIM_RANGE + 1) / 2;
    this.needle.style.left = value * 100 + "%";
    const marker = { x: input.x + input.drift, y: input.y + liftFor(input.power) };
    this.board.aim(this.phase, this.aim, marker, this.target, input.sway.focused);
    const tag = this.focusButton.lastElementChild;
    const label = input.sway.focused ? ((this.focusUntil - this.held) / 1000).toFixed(1) + "秒" : this.focusUsed ? "使用済" : "集中";
    if (tag.textContent !== label) {
      tag.textContent = label;
      this.focusButton.dataset.on = input.sway.focused;
    }
    if (miss) {
      this.advice.textContent = "真上に向かって弾こう";
    } else if (this.hold) {
      const pct = Math.round(input.power * 100);
      const text = `回転 ${pct}%　${inBand(input.power) ? "今、離す！" : input.power < POWER.ideal ? "もう少し" : "強すぎる！"}`;
      if (text !== this.advice.textContent) this.advice.textContent = text;
    }
  }
  render() {
    const s = this.session,
      phase = this.phase,
      { throws: count } = s.rules;
    const cpu = this.actor === "opponent",
      result = phase === "result";
    const history = cpu ? s.match.opponent : s.shots;
    const available = KILLS.some((k) => canCall(k.id, history, count));
    const left = killState(history, count).remaining;
    const open = closuresOf(s.shots, this.index, count, s.division);
    this.target =
      KILLS.find((k) => k.id === this.called) || CLUSTERS.find((c) => !open.cluster.has(c.id) && !open.bull.has(c.id)) || CLUSTERS[0];
    if (phase === "ready" || phase === "cpu") this.board.draw(history, s, this.called, this.sudden);

    this.$(".total").innerHTML =
      `<small>${s.match ? "YOU" : "SCORE"}</small><strong>${String(totalOf(s.shots)).padStart(2, "0")}</strong>`;
    const versus = s.match ? `${COMPANIONS[s.opponent].name} ${totalOf(s.match.opponent)}点` : "";
    const mode = s.tutorial
      ? "レッスン"
      : DIVISIONS[s.division].name + " ・ " + (count < 5 ? "練習" : this.index < 5 ? "前半" : "後半");
    this.$(".round").innerHTML =
      `<span>${this.sudden ? "サドンデス" : versus || mode}</span><b>${this.sudden ? killPlaces[this.called] : `${this.index + 1} / ${count} 投`}</b>`;
    this.$(".slots").innerHTML = tiles(s.shots, count, !result && !cpu);
    const call = this.$(".call");
    call.disabled = phase !== "ready" || this.sudden || !available;
    call.dataset.on = !!this.called;
    call.innerHTML = this.called
      ? icon("diamond") + killPlaces[this.called] + (this.sudden ? " 指定" : result ? " 宣言" : " 宣言中")
      : `キルショット <b>×${available ? left : 0}</b>`;
    this.focusButton.disabled = !aiming(phase) || this.focusUsed;
    this.focusButton.dataset.on = false;
    this.focusButton.lastElementChild.textContent = this.focusUsed ? "使用済" : "集中";
    this.$("[data-action=reset]").disabled = !aiming(phase);
    this.$(".steps")
      .querySelectorAll("span")
      .forEach((node, i) => {
        node.className = i === step[phase] ? "active" : i < step[phase] ? "done" : "";
      });
    const axis = phase === "x" || phase === "y",
      band = this.$(".band");
    const center = axis ? (this.target[phase] / AIM_RANGE + 1) / 2 : 0;
    const width = phase === "y" ? 0.125 : this.called ? 0.035 : 0.055;
    const { min, max } = axis ? { min: center - width / 2, max: center + width / 2 } : axeGreenBand(s.gearId);
    this.$(".rail").classList.toggle("power", !axis);
    band.style.width = (max - min) * 100 + "%";
    band.style.left = min * 100 + "%";
    // At impact show the resolved power (including gear), on the real scoring band.
    if (this.pending) {
      band.style.left = POWER.sweetMin * 100 + "%";
      band.style.width = (POWER.sweetMax - POWER.sweetMin) * 100 + "%";
      this.needle.style.left = this.pending.power * 100 + "%";
    }
    this.needle.hidden = phase === "ready" || phase === "cpu";
    this.action.disabled = phase === "cpu" || phase === "flight";
    let label = actions[phase],
      tip = hint[phase];
    if (phase === "ready" && this.called) tip = killPlaces[this.called] + "の青だけが得点 ・ 中心8点、外側7点";
    if (phase === "ready" && !available && !this.called) tip = "開いている赤い中心を狙おう";
    if (phase === "cpu" || phase === "flight") {
      label = cpu ? COMPANIONS[s.opponent].name + "の番" : actions.flight;
      tip = this.called ? killPlaces[this.called] + " ・ キルショット宣言" : cpu ? "相手の一投に注目" : "";
    }
    if (result) {
      label = s.gameOver ? "結果を見る" : s.actor === "opponent" ? "相手の番へ" : "次の一投へ";
      tip = feedback(this.pending, !this.sudden && this.index < count - 1);
      if (cpu) tip = COMPANIONS[s.opponent].name + "　" + tip;
    }
    this.advice.textContent = tip;
    this.action.innerHTML = icon(phase === "power" ? "up" : phase === "ready" ? "play" : aiming(phase) ? "target" : "arrow") + label;
    this.speak(phase);
    if (aiming(phase)) this.guide();
  }
  speak(phase) {
    const s = this.session;
    const context = {
      last: this.index === s.rules.throws - 1,
      switching: this.index === 5,
      heat: heatOf(s.shots),
      suddenDeath: this.sudden,
    };
    const id = s.tutorial ? "maki" : s.opponent;
    if (!id) {
      this.$(".dialogue").hidden = true;
      return;
    }
    let line;
    if (s.tutorial) {
      const key = {
        ready: "welcome",
        x: "horizontal",
        y: "vertical",
        power: "power",
        flight: "result",
        result: "result",
        summary: "finish",
      }[phase];
      line = { text: this.lines[key] };
    } else if (s.match) {
      line = matchReaction(this.lines, phase, s.match, this.actor, this.pending, this.called, {
        ...context,
        faces: COMPANIONS[id].faces,
        versusOnly: id === "adam",
      });
    } else {
      if (phase === "summary") context.grade = s.result().grade;
      line = reaction(id, phase, s.shots, this.called, context);
    }
    const img = this.$(".cut img"),
      url = portrait(id, line.face);
    if (img.getAttribute("src") !== url) img.src = url;
    this.$(".cut").dataset.id = id;
    this.$(".bubble b").textContent = id === "maki" ? "マキ" : COMPANIONS[id].name;
    this.$(".bubble p").textContent = line.text;
    return line;
  }
}
