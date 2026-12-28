import {
  AIM_RANGE,
  CLUSTERS,
  DIVISIONS,
  KILLS,
  canCall,
  killState,
  gaugeAt,
  axisAt,
  totalOf,
  closuresOf,
} from "../minigames/axe-model.js";
import { AXE_FEEL } from "../minigames/axe-feel.js";
import { attachAxePullInput } from "../minigames/axe-pull-input.js";
import { contactHold, declarationCue, killPlaces, zoneLabel } from "../minigames/axe-presentation.js";
import { heatOf, rankTargets } from "../minigames/axe-challenges.js";
import { reaction, matchReaction } from "../minigames/axe-companions.js";
import { announce, celebrate, hitKind, milestone } from "./celebrate.js";
import { wrapSpeech } from "./wrap.js";
import { Session } from "./session.js";
import { Board, DRIVE_MS, SWING_MS, FLIGHT_MS } from "./board.js";
import { CAST, playScreen, icon, puck, portrait, setPose } from "./ui.js";

// 針が一往復する時間（ms）。青を宣言した投げは速くして、同じ大きさのブルより少し当てにくくする。
// 的の大きさは公式の寸法なので変えない。
const SWEEP_MS = 3600, CALLED_SWEEP_MS = 3000;
const aiming = (phase) => ["x", "y", "power"].includes(phase);
const moving = (phase) => phase === "x" || phase === "y";
const phases = { ready: "choice", x: "horizontal", y: "vertical", cpu: "opponent-ready" };
const actions = { ready: "構える", x: "横を止める", y: "縦を止める", power: "上へスワイプして投げる", flight: "投げています" };
const actionIcons = { ready: "focus", x: "across", y: "along" };

export const tiles = (shots, count, active = false) =>
  Array.from({ length: count }, (_, i) => {
    const s = shots[i];
    const style = s?.called ? "blue" : s?.score === 6 ? "red" : active && i === shots.length ? "now" : "";
    return `<i class="${style}">${s?.score ?? (style ? "◆" : "·")}</i>`;
  }).join("");

function feedback(shot, bonus) {
  if (shot.dropReason === "short") return "届かず 0点　もっと長く上へ" + (bonus ? "　宣言＋1" : "");
  if (!shot.stuck) return "板の外 ・ 0点" + (bonus ? "　宣言＋1" : "");
  if (shot.outcome === "killshot-miss") return "宣言した青を外したため 0点";
  if (shot.closedAdjust) return "閉じた円に命中 ・ " + shot.score + "点";
  if (shot.score === 8) return "8点　最高の一投！";
  if (shot.score === 7) return "7点　青に命中！";
  if (shot.score === 6) return "6点　ブル！";
  return shot.score + "点";
}

// The final throw can reach several ranks. Only recommend a blue if a call
// is still possible and it earns a higher rank than an open red.
function finalTip(s, available) {
  const ranks = rankTargets(totalOf(s.shots), s.rules.max);
  const normal = ranks.findLast(r => r.need <= 6);
  const blue = available && ranks.findLast(r => r.need <= 8 && r.need > 6);
  const choices = [];
  if (normal) choices.push((normal.need === 6 ? "赤" : normal.need + "点以上") + "で" + normal.rank);
  if (blue) choices.push((blue.need === 8 ? "青の中心" : "青") + "で" + blue.rank);
  return choices.join(" ・ ");
}

// Compare completed pairs, so a first throw alone never counts as a comeback.
function rallyLine(match, gap, blueChance) {
  const n = match.player.length;
  if (!n || n === 5) return;
  if (n === 9 && !gap) return "last-tied";
  if (blueChance && (n === 9 || n % 2 === 0)) return "blue-chance";
  const before = gap - match.player.at(-1).score + match.opponent.at(-1).score;
  if (!gap && before) return before > 0 ? "caught-player" : "caught-rival";
  if (gap * before < 0) return gap > 0 ? "passed-rival" : "passed-player";
  if (n !== 9 && n % 2 === 0 && gap && Math.abs(gap) < 10) return gap > 0 ? "behind-alt" : "ahead-alt";
}

export class Play {
  constructor(root, options, { sound, lines, finish, vibrate }) {
    this.session = new Session(options);
    this.best = Number.isFinite(options.best) && options.best >= 0 ? options.best : undefined;
    // Free practice resolves throws with the real rules but never commits
    // them. Reuse the same aim until the player chooses to line up again.
    this.freePractice = !!options.freePractice;
    this.attempts = 0;
    this.reached = 0;
    this.root = root;
    this.sound = sound;
    this.vibrate = vibrate;
    this.finish = finish;
    this.lines = lines;
    this.autoAdvance = options.autoAdvance !== false;
    this.life = new AbortController();
    this.$ = (selector) => root.querySelector(selector);
    root.innerHTML = playScreen(this.session.match, this.session.opponent);
    this.board = new Board(root);
    this.board.reduced = options.reducedMotion ?? this.board.reduced;
    root.tabIndex = -1;
    Object.assign(root.dataset, {
      test: "axe-game",
      inputMode: "tap-pull",
      mode: this.session.mode,
      gearId: this.session.gearId,
      division: this.session.division,
      tutorial: this.session.tutorial,
      freePractice: this.freePractice,
      reducedMotion: this.board.reduced,
      pulling: false,
      paused: false,
    });
    this.needle = this.$(".needle");
    this.advice = this.$(".advice");
    this.action = this.$(".action");
    this.swipeCue = this.$(".swipe-cue");
    const board = this.$(".board");
    const on = (el, type, fn) => el.addEventListener(type, fn, { signal: this.life.signal });

    // The final tap opens a new confirm button at the same position.
    // Finish that tap before changing the DOM, so it cannot also confirm.
    const atSummary = () => this.phase === "result" && this.session.gameOver;
    for (const field of [this.action, board]) {
      field.addEventListener("click", () => {
        if (atSummary()) this.press();
      }, { capture: true, signal: this.life.signal });
    }
    // Attach the swipe listener before the tap listener. The tap locking Y
    // must never start a swipe on that same pointerdown.
    this.pull = attachAxePullInput({
      root,
      board,
      handle: this.action,
      signal: this.life.signal,
      canPull: () => this.phase === "power" && !this.paused,
      onGesture: (progress) => {
        if (!this.pull.pulling) this.cued = false;
        else if (this.root.dataset.pulling === "false") this.sound.play("grab");
        // 指が動くたびに呼ばれる。同じ値を書き直すだけでも画面全体の見た目が計算し直されるので、変わった時だけ書く。
        const pulling = String(this.pull.pulling);
        if (this.root.dataset.pulling !== pulling) this.root.dataset.pulling = pulling;
        if (this.pull.pulling) {
          this.board.hold(this.pending, progress);
          this.advice.textContent = "";
        }
        // ○は指と同じだけ上がる。
        this.action.querySelector(".puck")?.style.setProperty("--rise", progress);
        const reason = this.pull.rejection;
        const armed = !reason;
        const power = this.pull.power;
        const ready = armed && power === 1;
        const message = !this.pull.pulling ? "照準固定" : reason === "lean" ? "まっすぐ上へ"
          : !armed ? "そのまま上へ" : ready ? "離して投げる" : this.session.tutorial ? "補助あり" : "離すと落下";
        if (ready && !this.cued) {
          this.cued = true;
          if (this.pull.touch && !this.board.reduced) this.vibrate?.(9);
        }
        this.swipeCue.style.setProperty("--power", power * 100 + "%");
        if (message !== this.swipeCue.textContent) {
          this.swipeCue.textContent = message;
          this.action.dataset.armed = ready;
          this.swipeCue.dataset.state = ready ? "ready" : armed ? "weak" : "";
        }
      },
      onRelease: (_, progress, { power = 1, touch = false } = {}) => {
        // 離した高さから、○が上へ弾かれて消える。
        this.$(".gesture").style.setProperty("--rise", progress);
        this.assisted = this.session.tutorial && power < 1;
        if (!this.session.tutorial && power < 1) {
          this.input.reach = power ** 2;
          this.pending = this.session.preview(this.input);
        }
        this.touchThrow = touch && !this.board.reduced;
        this.launch();
      },
      onCancel: (reason) => {
        if (this.life.signal.aborted) return;
        this.board.hold(this.pending);
        if (this.paused) return;
        this.advice.textContent = reason === "lean" ? "横に流さず、まっすぐ上へ" : "もう少し上へスワイプして離そう";
      },
    });
    for (const el of [this.action, board]) {
      on(el, "pointerdown", (e) => {
        if (!e.isPrimary || e.button !== 0 || this.paused || this.phase === "power" || atSummary()) return;
        e.preventDefault();
        if (el === board && this.phase === "ready" && !this.sudden) {
          const k = this.board.tappedKill(e.clientX, e.clientY);
          if (k) {
            this.declare(this.called === k.id ? null : k.id);
            return;
          }
        }
        this.press();
      });
      on(el, "contextmenu", (e) => e.preventDefault());
    }
    on(root, "keydown", (e) => {
      if (this.paused || e.altKey || e.metaKey || e.ctrlKey || e.defaultPrevented) return;
      if (!["Space", "Enter"].includes(e.code)) return;
      if (e.target !== this.action && e.target !== board && e.target.closest?.("button,select,input,a")) return;
      e.preventDefault();
      if (!e.repeat) {
        this.sound.unlock();
        this.press();
      }
    });
    // The vertical shell can still have #stage hidden during mount.
    this.focusFrame = requestAnimationFrame(() => {
      if (!this.paused && document.activeElement === document.body) root.focus({ preventScroll: true });
    });
    this.turn();
  }
  destroy() {
    this.clearCall();
    this.life.abort();
    cancelAnimationFrame(this.focusFrame);
    cancelAnimationFrame(this.frame);
  }
  pause(value) {
    if (this.paused === value) return;
    this.paused = value;
    this.root.dataset.paused = value;
    if (value) {
      this.clearCall();
      cancelAnimationFrame(this.frame);
      this.pull.cancel();
    } else {
      this.root.focus({ preventScroll: true });
      this.stamp = performance.now();
      this.schedule();
    }
  }
  schedule() {
    cancelAnimationFrame(this.frame);
    if (this.paused || this.life.signal.aborted || this.phase === "ready" || this.phase === "power") return;
    if (this.phase === "result" && this.settled && !this.action.disabled && !this.autoWait) return;
    this.frame = requestAnimationFrame(() => this.tick());
  }
  clock() {
    const now = performance.now(),
      delta = now - this.stamp;
    this.stamp = now;
    this.elapsed += delta;
    if (moving(this.phase)) {
      // Let the camera finish moving in before the first sweep starts.
      const lead = this.phase === "x" ? AXE_FEEL.tempo.guard : 0;
      this.aim[this.phase] = axisAt(gaugeAt((this.elapsed - lead) * this.session.steady, this.called ? CALLED_SWEEP_MS : SWEEP_MS));
    }
  }
  setPhase(phase) {
    this.clearCall();
    this.phase = phase;
    if (moving(phase)) this.aim[phase] = axisAt(0);
    if (phase === "power") {
      this.input = { ...this.aim, called: this.called };
      this.pending = this.session.preview(this.input);
    }
    this.root.dataset.phase = phases[phase] || phase;
    this.root.dataset.timing = "";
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
    this.pending = null;
    this.$(".burst").hidden = true;
    if (this.actor === "opponent") {
      this.input = s.plan();
      this.pending = s.preview(this.input);
      this.called = this.pending.called;
      this.setPhase("cpu");
      if (!this.sudden && this.called) this.showCall(declarationCue(null, this.called));
    } else {
      if (this.index === 5 || this.sudden || this.index === 9) {
        this.sound.play("switch");
        const cue = document.createElement("div");
        cue.className = "game-callout";
        cue.innerHTML = this.sudden
          ? "<small>SUDDEN DEATH</small>同点決着 ・ " + killPlaces[this.called] + "の青"
          : this.index === 5
            ? "<small>SECOND HALF</small>後半 ・ 的を交代！"
            : "<small>LAST THROW</small>最後の一投";
        this.$(".lane").append(cue);
        cue.onanimationend = () => cue.remove();
      }
      this.reset();
      if (this.freePractice) this.setPhase("power");
    }
  }
  reset() {
    this.$("[data-action=reset]").blur();
    this.pull.cancel();
    this.root.focus({ preventScroll: true });
    this.aim = { x: 0, y: 0 };
    this.setPhase("ready");
  }
  clearCall() {
    clearTimeout(this.callTimer);
    this.$(".declaration")?.remove();
  }
  showCall(cue) {
    this.$(".game-callout")?.remove();
    this.sound.play("call");
    announce(this.$(".board"), cue, this.board.position(this.target), this.board.edge());
    this.callTimer = setTimeout(() => this.clearCall(), 1160);
  }
  declare(id) {
    const s = this.session;
    if (this.phase !== "ready" || this.sudden || this.pull.pulling) return;
    if (id && !canCall(id, s.shots, s.rules.throws)) {
      this.advice.textContent = "この高さの青は宣言できません";
      return;
    }
    const cue = declarationCue(this.called, id);
    this.clearCall();
    this.called = id;
    this.render();
    if (cue) this.showCall(cue);
    else this.sound.play("tap");
  }
  press() {
    if (this.paused || this.pull.pulling) return;
    this.clock();
    if (this.phase === "ready") {
      this.sound.play("tap");
      this.setPhase("x");
    } else if (this.phase === "result" && this.elapsed >= AXE_FEEL.tempo.resultMin) this.next();
    else if (moving(this.phase) && this.elapsed >= AXE_FEEL.tempo.guard) {
      this.sound.play("lock");
      this.setPhase(this.phase === "x" ? "y" : "power");
      if (this.phase === "power") this.root.focus({ preventScroll: true });
    }
  }
  launch() {
    this.root.focus({ preventScroll: true });
    this.releaseAt = this.actor === "player" && !this.board.reduced ? SWING_MS : 0;
    this.throwSoundPlayed = false;
    this.released = false;
    this.setPhase("flight");
    this.throwFrame();
  }
  throwFrame() {
    const airTime = this.elapsed - this.releaseAt;
    const short = this.pending.dropReason === "short";
    // The wind sound swells for about 110 ms. Start it with the downward
    // stroke so it peaks as the handle leaves the fingers.
    if (!this.throwSoundPlayed && airTime >= -DRIVE_MS) {
      this.throwSoundPlayed = true;
      this.sound.play(short ? "weak" : this.releaseAt ? "swing" : "throw");
    }
    if (airTime < 0) return this.board.swing(this.elapsed, this.pending);
    if (!this.released) {
      this.released = true;
      if (this.actor === "player" && this.touchThrow) this.vibrate?.(short ? 11 : 25);
    }
    const flight = this.board.reduced ? 160
      : this.actor === "opponent" ? (this.called ? 820 : 570)
      : short ? 410 + 85 * this.pending.reach
      : this.pending.outcome === "killshot" ? 560
      : this.called ? 435 : FLIGHT_MS;
    if (airTime >= flight) this.land();
    else this.board.flight(this.pending, airTime / flight, airTime);
  }
  land() {
    if (this.freePractice) {
      this.attempts++;
      if (this.pending.dropReason !== "short") this.reached++;
    } else {
      const open = this.session.challenges.filter(g => g.state === "open");
      this.pending = this.session.commit(this.input);
      this.clearedNow = this.session.challenges.filter(g => g.state === "done" && open.some(prev => prev.id === g.id));
    }
    const shot = this.pending,
      burst = this.$(".burst");
    this.sound.play(shot.dropReason === "short" ? "floor" : hitKind(shot));
    if (this.actor === "player" && this.touchThrow) this.vibrate?.(shot.stuck ? [44, 24, 16] : 15);
    const heat = this.actor === "player" && !this.sudden ? heatOf(this.session.shots) : 0;
    this.moment = this.actor === "player" && !this.sudden && !this.freePractice ? milestone(this.session.shots, this.best) : {};
    if (this.moment.record || this.moment.bulls >= 2) this.sound.play("cheer", this.moment.record ? 4 : this.moment.bulls);
    else if (heat >= 2) this.sound.play("combo", heat);
    celebrate(burst, shot, heat, this.board.reduced, this.moment);
    this.settled = false;
    this.setPhase("result");
    this.contact = this.board.reduced ? 0 : contactHold(shot);
    this.autoWait = 0;
    if (this.autoAdvance && this.session.match && !this.sudden && !this.session.sudden && !this.session.gameOver) {
      if (this.actor === "opponent") this.autoWait = AXE_FEEL.tempo.autoToPlayer;
      else if (this.index + 1 < this.session.rules.throws) this.autoWait = AXE_FEEL.tempo.autoToOpponent;
    }
  }
  next() {
    if (this.freePractice) {
      this.$(".burst").hidden = true;
      this.setPhase("power");
      return;
    }
    if (this.session.gameOver) {
      this.pause(true);
      this.root.dataset.phase = "summary";
      this.$(".play").dataset.phase = "summary";
      this.action.disabled = true;
      delete this.action.dataset.test;
      this.finish(this.session.result());
    } else this.turn();
  }
  tick() {
    this.clock();
    if (moving(this.phase)) this.guide();
    if (this.phase === "cpu" && this.elapsed >= AXE_FEEL.tempo.opponentReady) this.launch();
    else if (this.phase === "flight") this.throwFrame();
    if (this.phase === "result") {
      if (!this.settled) {
        this.board.impact(this.pending, this.elapsed, this.contact);
        this.settled = this.board.reduced || this.elapsed >= this.contact + 560;
      }
      if (this.elapsed >= AXE_FEEL.tempo.resultMin && this.action.disabled) this.action.disabled = false;
      if (this.autoWait && this.elapsed >= this.autoWait) this.next();
    }
    this.schedule();
  }
  guide() {
    if (moving(this.phase)) {
      const value = (this.aim[this.phase] / AIM_RANGE + 1) / 2;
      this.root.dataset.timing = value;
      this.needle.style.left = value * 100 + "%";
    }
    this.root.dataset.aimX = this.aim.x;
    this.root.dataset.aimY = this.aim.y;
    this.board.aim(this.phase, this.aim, this.aim, this.target);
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
    const open = closuresOf(history, this.index, count, s.division);
    this.target =
      KILLS.find((k) => k.id === this.called) ||
      CLUSTERS.find((c) => !open.cluster.has(c.id) && !open.bull.has(c.id)) ||
      CLUSTERS[0];
    if (phase === "ready" || phase === "cpu" || phase === "power") this.board.draw(history, s, this.called, this.sudden);
    this.root.dataset.aimX = cpu ? this.pending.aim.x : this.aim.x;
    this.root.dataset.aimY = cpu ? this.pending.aim.y : this.aim.y;
    Object.assign(this.root.dataset, {
      actor: this.actor,
      playerThrows: s.shots.length,
      opponentThrows: s.match?.opponent.length || 0,
      called: this.called || "",
      stuck: result ? this.pending.stuck : "",
      dropReason: result ? this.pending.dropReason || "" : "",
      outcome: result ? this.pending.outcome : "",
      suddenDeath: this.sudden,
    });

    const score = (name, shots) =>
      `<small>${name}</small><strong>${String(totalOf(shots)).padStart(2, "0")}</strong>`;
    this.$(".total").innerHTML = this.freePractice
      ? `<small>投数</small><strong>${this.attempts}</strong>`
      : score(s.match ? "はじめ" : "SCORE", s.shots);
    const gap = s.match ? totalOf(s.shots) - totalOf(s.match.opponent) : 0;
    if (s.match) {
      this.$(".rival").innerHTML = score(CAST[s.opponent].name, s.match.opponent);
      const margin = this.$(".margin");
      margin.hidden = phase !== "ready" || this.sudden || !s.shots.length;
      margin.dataset.leader = gap > 0 ? "player" : gap < 0 ? "opponent" : "tie";
      margin.textContent = gap > 0 ? gap + "点リード" : gap < 0 ? -gap + "点ビハインド" : "同点";
    } else if (this.freePractice) {
      this.$(".slots").textContent = `的まで届いた回数　${this.reached}`;
    } else this.$(".slots").innerHTML = tiles(s.shots, count, !result);
    const mode = s.tutorial
      ? "レッスン"
      : DIVISIONS[s.division].name + " ・ " + (count < 5 ? "練習" : this.index < 5 ? "前半" : "後半");
    this.$(".round").innerHTML = this.freePractice ? "<span>自由練習</span><b>記録なし</b>" :
      `<span>${this.sudden ? "サドンデス" : s.match ? (cpu ? CAST[s.opponent].name : "はじめ") + "の番" : mode}</span>
       <b>${this.sudden ? killPlaces[this.called] : `${this.index + 1} / ${count} 投`}</b>`;
    const call = this.$(".call");
    call.disabled = phase !== "ready" || this.sudden || !available;
    call.dataset.on = !!this.called;
    call.title = phase !== "ready" && !this.sudden && available ? "宣言は構える前まで（構え直しで変更可）" : "";
    call.innerHTML = this.called
      ? icon("diamond") + killPlaces[this.called] + (this.sudden ? " 指定" : result ? " 宣言" : " 宣言中")
      : this.freePractice ? "キルショット" : `キルショット <b>×${available ? left : 0}</b>`;
    this.$("[data-action=reset]").disabled = !aiming(phase);
    const axis = moving(phase);
    this.$(".rail").hidden = !axis;
    this.swipeCue.hidden = axis;
    if (axis) {
      const center = (this.target[phase] / AIM_RANGE + 1) / 2;
      const width = phase === "y" ? 0.125 : this.called ? 0.035 : 0.055;
      const band = this.$(".band");
      band.style.width = width * 100 + "%";
      band.style.left = (center - width / 2) * 100 + "%";
    } else {
      this.swipeCue.textContent = phase === "power" ? "照準固定" : "";
    }
    this.action.disabled = phase === "cpu" || phase === "flight" || result;
    this.action.dataset.test = phase === "power" ? "axe-pull-handle" : "axe-action";
    let label = actions[phase], tip = "";
    const choice = s.match && phase === "ready" && !this.sudden && !this.called;
    const blueChance = choice && available && gap <= -6 && gap >= -8;
    if (choice && gap < 0) {
      if (blueChance) tip = gap === -8 ? "青の中心で同点" : gap === -7 ? "青の中心で逆転 ・ 外側で同点" : "青を宣言して当てれば逆転";
      else if (gap > -6) tip = (1 - gap) + "点以上で逆転";
      else if (gap === -6) tip = "赤の6点で同点";
    }
    if (phase === "ready" && this.called) tip = killPlaces[this.called] + "の青だけが得点 ・ 中心8点、外側7点";
    else if (phase === "ready" && !s.match && !s.tutorial && this.index === count - 1) tip = finalTip(s, available);
    if (phase === "power" && s.tutorial) tip = "的か画面下から上へスワイプ";
    if (phase === "cpu" || phase === "flight") {
      label = cpu ? CAST[s.opponent].name + "の番" : actions.flight;
      if (this.called) tip = killPlaces[this.called] + " ・ キルショット宣言";
    }
    if (result) {
      label = s.gameOver ? "結果を見る" : s.actor === "opponent" ? CAST[s.opponent].name + "の番へ" : "次の一投へ";
      if (this.freePractice) label = "同じ狙いでもう一投";
      tip = feedback(this.pending, !this.freePractice && !this.sudden && this.index < count - 1);
      if (this.pending.score && !this.pending.closedAdjust) tip = zoneLabel(this.pending) + "　" + tip;
      if (this.assisted) tip = "今回は補助あり ・ 本番はもう少し長く上へ";
    }
    this.advice.textContent = tip;
    this.action.innerHTML = phase === "power" ? `${puck}<span>${label}</span>` : icon(actionIcons[phase] || "arrow") + label;
    this.$(".board").setAttribute("aria-label", "的 ・ " + label);
    this.speak(phase, { rally: choice && rallyLine(s.match, gap, blueChance) });
    if (moving(phase)) this.guide();
    if (phase === "power") this.board.hold(this.pending);
  }
  speak(phase, { victory, rally } = {}) {
    const s = this.session;
    const context = {
      last: this.index === s.rules.throws - 1,
      switching: this.index === 5,
      heat: heatOf(s.shots),
      suddenDeath: this.sudden,
    };
    const id = s.tutorial ? "maki" : s.opponent;
    const cpu = this.actor === "opponent";
    const player = this.$(".hajime");
    const result = phase === "result";
    const perfect = result && this.pending.score === 8;
    const streak = result && this.moment.bulls >= 2;
    let stance = cpu ? "watch" : "ready";
    if (phase === "summary") {
      if (s.match) stance = victory === "opponent" ? "sad" : "cheer";
      else stance = s.result().rank === "D" ? "watch" : "cheer";
    } else if (perfect || streak || result && this.moment.record) stance = cpu ? "surprise" : "cheer";
    else if (result) stance = "watch";
    setPose(player, stance);
    if (!id) {
      const dialogue = this.$(".dialogue");
      if (!dialogue.classList.contains("solo")) {
        dialogue.classList.add("solo");
        dialogue.replaceChildren(player);
        dialogue.insertAdjacentHTML("beforeend", "<div><b></b><p></p></div>");
      }
      const caption = dialogue.querySelector("b");
      const detail = dialogue.querySelector("p");
      if (this.freePractice) {
        caption.textContent = "自由練習";
        detail.textContent = result ? "次の画面で「構え直す」と狙いを変更" : "狙いを決めて何度でも投げよう";
        return;
      }
      const goal = s.challenges.find((g) => g.state === "open");
      const target = rankTargets(totalOf(s.shots), s.rules.max)[0];
      const cleared = result && this.clearedNow.length;
      caption.classList.toggle("cleared", !!cleared);
      delete detail.dataset.test;
      if (moving(phase) && s.steady < 1) {
        caption.textContent = "装備効果";
        detail.dataset.test = "axe-steadiness";
        detail.textContent = "マイ斧で針が" + Math.round((1 - s.steady) * 100) + "%ゆっくり";
      } else if (cleared) {
        caption.textContent = "目標達成！　" + (target ? target.rank + "まであと" + target.need + "点" : "Sランク");
        detail.textContent = this.clearedNow[0].short + (cleared > 1 ? "　ほか" + (cleared - 1) + "件" : "");
      } else if (goal && phase !== "result") {
        caption.textContent = "目標（右上のⅡで一覧）";
        detail.textContent = goal.label + (goal.goal > 1 ? "　" + goal.value + "/" + goal.goal : "");
      } else {
        caption.textContent = "ランク";
        detail.textContent = target ? target.rank + "まであと" + target.need + "点" : "Sランク達成！";
      }
      return;
    }
    let line;
    if (s.tutorial) {
      const lesson = s.lessonContext;
      const key = {
        ready: lesson ? lesson + "_welcome_tap" : "welcome_tap",
        x: "horizontal",
        y: "vertical",
        power: "power",
        flight: "result",
        result: "result",
        summary: lesson ? lesson + "_finish" : "finish_tap",
      }[phase];
      if (phase === "result") {
        const tip = this.pending.dropReason === "short" ? "もっと勢いよく上へスワイプしよう"
          : this.called ? "宣言した青だけが得点だよ"
          : this.pending.score === 0 ? "次は黄色い三角に合わせてみよう"
          : "刃が触れた一番高いところだよ";
        line = { text: "今回は" + this.pending.score + "点！\n" + tip };
      } else line = { text: this.lines[key] };
    } else if (result && !perfect && !streak) {
      line = { text: "", face: CAST[id].faces[0] };
    } else if (rally && this.lines[rally]) {
      line = { text: this.lines[rally] };
    } else if (s.match) {
      line = matchReaction(this.lines, phase, s.match, this.actor, this.pending, this.called, {
        ...context,
        faces: CAST[id].faces,
        versusOnly: id !== "hiyori",
      });
    } else {
      if (phase === "summary") context.grade = s.result().grade;
      line = reaction(id, phase, s.shots, this.called, context);
      line = { ...line, text: line.text.replaceAll("\n", " ") };
    }
    const rival = this.$(".cut");
    rival.dataset.id = s.tutorial ? "coach" : id;
    if (s.match) {
      let pose = "watch";
      if (cpu && phase === "cpu") pose = "windup";
      else if (cpu && phase === "flight") pose = "throw";
      else if (victory === "opponent" || (perfect && cpu)) pose = "cheer";
      else if (victory === "player" || perfect || streak) pose = "surprise";
      setPose(rival, pose);
    } else {
      const img = rival.querySelector("img"), url = portrait(id, line.face);
      if (img.src !== url) img.src = url;
    }
    this.$(".bubble").hidden = !line.text;
    this.$(".bubble b").textContent = line.text ? CAST[id].name : "";
    this.$(".bubble p").textContent = wrapSpeech(line.text);
    return line;
  }
}
