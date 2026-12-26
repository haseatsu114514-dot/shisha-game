import { difference } from "./splits.js";
import { createFinishHud } from "./finish-hud.js";
import { signal } from "./start-signal.js";
import { createChatter } from "./chatter.js";
import { gradeAt, canJumpBig, canRecover, JUMP, toKmh, isCloseFinish, BOOST, EDGE, nextBumpDistance, curveAt, PRACTICE_LESSONS as lesson } from "./race.js";
import { clock, number, label } from "./menu.js";
import { rivalName, scenery } from "./art.js";
import { icon } from "./icons.js";

function hint(g) {
  if (canRecover(g)) return "今だよ！「復帰」を押して！";
  if (g.stats.recoveries && g.z < 950) return "立て直せたね！ その調子！";
  if (g.airKind === "big") {
    if (g.spinHold && g.air < .75) return "指を離して着地の準備！";
    if (g.air < .55) return "輪が重なったら着地！";
    if (g.z >= lesson.trick && !g.spinArmed && g.steer) return "いったん離してから\n左か右を長押し！";
    return g.z < lesson.trick ? "右の輪が縮んだら着地だよ！" : "左か右を長押ししてみて！";
  }
  if (canJumpBig(g)) return "ここでジャンプ！";
  if (g.z < lesson.rock) return "行きたい方を長押ししてみて！";
  if (g.z < lesson.bump) return "右に岩！ 左によけるか跳んで！";
  if (g.z < lesson.firstBump) return "水色の台でボタンが光るよ。\nそこでジャンプ！";
  if (g.z < lesson.trick) return "「着地」ですぐ降りるよ。\n輪が重なる瞬間を狙って！";
  if (g.z < lesson.trickBump) return "台で跳んで左か右を長押し！\n回ったら離してね。";
  if (g.z < lesson.boost) return "着地や回転でゲージがたまるよ！";
  if (g.z < lesson.recover) return "25%からブースト！\n岩を砕いてみて！";
  if (g.z < 950) return "岩で転んだら即ブースト！\n25%未満でも残りがあれば復帰！";
  if (g.z < 1230) return "左カーブ！ 左をこまめに押して\nゲージをためよう！";
  if (g.z < 1380) return "稲妻で25%補給！\nブースト中なら時間が延びるよ！";
  return "ゴールまであと少し！";
}

const feedback = {
  near: "かすめ", smash: "粉砕", carve: "カービング", boost: "BOOST!", recover: "復帰！",
  flow: "砂流れ", bounce: "踏み切りが遅い！", gaugeFull: "FULL CHARGE",
};
const landing = { perfect: "PERFECT", good: "GOOD", plain: "着地" };

// The right-hand panel follows the eyes in the dialogue portraits. Keep all text live.
const cutIn = `<svg viewBox="0 0 390 70" aria-hidden="true">
  <path fill="var(--flash)" d="M5 17 293 6 327 48 276 59 278 61 56 68 119 63 4 64 29 50 0 52 24 33 4 34 32 23Z"/>
  <path fill="var(--ink)" d="M2 12 68 13 21 9 296 6 285 3 390 0 390 64 282 70 286 61 21 63 32 56 0 58 25 43 9 44 31 22Z"/>
  <path fill="#fff6d9" d="M12 19 69 16 33 12 300 9 293 29 306 31 288 38 281 56 41 60 54 56 13 55 38 41 22 41 40 23Z"/>
  <path fill="var(--flash)" d="M310 4 390 3 390 62 286 67ZM303 8 307 6 288 52ZM152 61 258 58 246 61Z"/>
  <path fill="#fff9de" d="M288 63 311 4 322 4 298 63Z"/>
  <g stroke="var(--ink)" stroke-width="1.8" stroke-linejoin="round">
    <path class="burst" fill="#ffe228" d="M283 14 292 8 303 25ZM299 4 309 3 307 21ZM279 23 280 31 300 30Z"/>
    <path class="spark" fill="#fffef2" d="M297 6 300 17 308 20 299 23 296 34 293 24 285 21 294 17ZM282 9 284 14 289 15 284 17 282 22 280 17 275 16 280 14Z"/>
  </g>
</svg>`;

function coachExpression(g) {
  if (g.fallT) return "sad";
  if (g.airKind === "big") return g.air < .55 ? "serious" : "surprise";
  if (g.boostT || (g.landedAt != null && g.t - g.landedAt < .8)) return "smile";
  return canJumpBig(g) ? "serious" : "normal";
}

function set(el, text) {
  if (el.textContent !== text) el.textContent = text;
}

export function createHud(play) {
  const nodes = Object.fromEntries([...play.querySelectorAll("[id]")].map(el => [el.id,el]));
  const buttons = Object.fromEntries([...play.querySelectorAll("[data-key]")].map(el => [el.dataset.key, el]));
  const tip = nodes.lesson.querySelector("span");
  const coach = nodes.lesson.querySelector("img");
  const finish = createFinishHud(nodes, set);
  const chatter = createChatter();
  const portrait = nodes.voice.querySelector("img"), bubble = nodes.voice.querySelector("span");
  nodes.voice.insertAdjacentHTML("afterbegin",cutIn);
  let courseName, notice, until, priority, countdown, pickupUntil, prizeUntil;

  for (const key of ["left","right"]) buttons[key].innerHTML = icon(key);
  function button(key, type, text) {
    const el = buttons[key];
    if (el.dataset.action === type) return;
    el.dataset.action = type;
    el.innerHTML = icon(type === "land" ? type : key) + "<span>" + text + "</span>";
  }

  function reset(g) {
    notice = ""; until = priority = 0; countdown = "";
    set(nodes.count, "");
    chatter.reset(g);
    nodes.voice.hidden = true;
    prizeUntil = 0;
    nodes.triumph.hidden = true;
    portrait.removeAttribute("src");
    if (g.rival) {
      portrait.src = scenery + "shout_" + g.rival.who + ".webp";
      portrait.alt = rivalName(g.rival.who);
      nodes.voice.classList.toggle("extra",g.rival.who === "naru");
    } else coach.src = scenery + "shout_noor.webp";
    pickupUntil = 0;
    set(nodes.charge,"");
    play.hidden = false;
    nodes.lesson.hidden = !g.course.practice;
    nodes.other.hidden = !g.rival;
    finish.reset(portrait.src, g.rival?.who);
    set(nodes.points.previousElementSibling,g.rival ? "SCORE" : "LESSON");
    nodes.points.classList.toggle("training",!g.rival);
    courseName = g.course.practice ? "練習" : (g.tier ? label(g.tier) : "なる戦") + " / " + g.course.name;
  }

  function announce(text, t, weight, duration) {
    if (priority > weight && until > t) return;
    notice = text; until = t + duration; priority = weight;
  }

  function event(e,g) {
    chatter.event(e,g);
    if (e.kind === "bolt") {
      pickupUntil = e.t + .88;
      const seconds = Number(e.extended.toFixed(2)), charge = Math.round(e.gained*100);
      const bonus = charge ? " +" + charge + "%" : "";
      set(nodes.charge,seconds ? "延長 +" + seconds + "秒" + bonus : charge ? "チャージ" + bonus : "FULL");
    }
    const pts = e.points ? " +" + number(e.points) : "";
    if (e.kind === "fall") announce(e.reason === "spin" ? "回転オーバー" : "転倒 −150",e.t,4,.75);
    if (e.kind === "land" && landing[e.grade]) {
      const spin = e.trick ? e.trick.degrees + "° " : "";
      announce(spin + landing[e.grade] + (spin ? "" : pts), e.t,3,1.1);
      if (e.grade === "perfect" && e.trick?.degrees >= 360) {
        prizeUntil = e.t + 1.1;
        nodes.triumph.classList.toggle("double", e.trick.degrees >= 720);
        set(nodes.degrees, spin);
        // 回転と着地には別々のコンボ倍率が掛かる。加算済みの点だけを足す。
        nodes.bonus.hidden = g.course.practice;
        set(nodes.bonus, "+" + number(e.trick.points + e.points));
      }
    }
    if (e.kind === "fall" || e.kind === "jump" || e.kind === "hop") prizeUntil = 0;
    if (feedback[e.kind]) announce(feedback[e.kind] + pts,e.t,e.kind === "recover" ? 5 : 1,.72);
  }

  function render(g, r, message, delta = null, reduced = false) {
    if (message !== countdown) {
      countdown = message;
      nodes.count.innerHTML = signal(message);
      if (isCloseFinish(g.race)) {
        const title = document.createElement("b");
        title.className = "photo";
        title.textContent = (g.race.won ? "はじめ" : rivalName(g.race.who)) + " WIN!";
        nodes.count.append(title);
      }
    }
    const sprint = finish.update(g,r,reduced);
    const duel = !nodes.duel.hidden;
    const phrase = !message && r && !duel ? chatter.line(g,r) : "";
    if (phrase && nodes.voice.hidden) {
      nodes.voice.dataset.mood = chatter.expression;
      set(bubble,phrase);
      nodes.voice.hidden = false;
    } else if (!phrase && !nodes.voice.hidden) {
      nodes.voice.hidden = true;
    }
    if (pickupUntil && g.t >= pickupUntil) {
      set(nodes.charge,"");
      pickupUntil = 0;
    }
    const angle = Math.round(gradeAt(g.course,g.z));
    set(nodes.angle,angle+"°");
    nodes.pitch.classList.toggle("steep", angle >= 23);
    set(nodes.power, g.inFlow ? g.boostT ? "MAX BOOST" : "加速中" : g.boostT ? "BOOST" : "");
    const progress = g.z / g.course.length;
    if (!r) {
      set(nodes.place, Math.floor(progress*100) + "%");
      set(nodes.gap, "PRACTICE");
      const mood = coachExpression(g);
      if (nodes.lesson.dataset.mood !== mood) nodes.lesson.dataset.mood = mood;
      set(tip, hint(g));
    }
    set(nodes.points, g.rival ? number(Math.max(0,g.score)) :
      g.z < lesson.rock ? "左右移動" : g.z < lesson.bump ? "岩よけ" : g.z < lesson.trick ? "ジャンプ" :
      g.z < lesson.boost ? "トリック" : g.z < lesson.recover ? "ブースト" : g.z < 950 ? "復帰" :
      g.z < 1230 ? "カーブ" : "砂流れ");
    const split = delta !== null && (!sprint || g.finished);
    nodes.course.classList.toggle("split", split);
    nodes.course.classList.toggle("faster", split && delta < 0);
    if (split) set(nodes.course, difference(delta));
    else if (sprint && g.finished) set(nodes.course, "FINISH");
    else if (!sprint) set(nodes.course, courseName);
    set(nodes.time,clock(g.t));
    set(nodes.chain,r && !phrase && !duel && g.combo >= 2 ? g.combo + " COMBO" : "");
    const jump = canJumpBig(g), hop = g.airKind === "hop", big = g.airKind === "big";
    const landingNow = big && g.air <= JUMP.landingWindow;
    const recover = canRecover(g);
    button("jump", big || hop ? "land" : "jump", big || hop ? "着地" : "ジャンプ");
    button("boost",recover ? "recover" : "boost", recover ? "復帰" : "BOOST");
    buttons.jump.classList.toggle("now", jump || landingNow);
    buttons.jump.classList.toggle("aim",big);
    if (big) buttons.jump.style.setProperty("--ring",Math.max(1,1+(g.air-JUMP.landingWindow)*.32));
    buttons.boost.classList.toggle("charged",g.gauge >= BOOST.minGauge || recover);
    nodes.fuel.style.transform = "scaleX(" + g.gauge + ")";
    set(nodes.percent, Math.floor(g.gauge*100) + "%");
    nodes.burn.style.transform = "scaleX(" + g.boostT / BOOST.duration + ")";
    nodes.speed.classList.toggle("accelerating",!!(g.boostT || g.inFlow));
    nodes.speed.parentElement.classList.toggle("boosting",g.boostT > 0);
    set(nodes.speed, g.t ? String(Math.round(toKmh(g.speed))) : "0");
    const curve = curveAt(g.course,g.z);
    let call = "";
    if (!message && !g.course.practice) {
      if (recover) call = "BOOST で復帰！";
      else if (g.fallT) call = notice;
      else if (big) call = (g.rot ? Math.round(Math.abs(g.rot)*360) + "° " : "") + (landingNow ? "着地！" : "");
      else if (jump) call = "JUMP!";
      else if (Math.abs(g.x) >= EDGE) call = "深い砂　減速";
      else if (until > g.t + .55 && priority === 3) call = notice;
      else if (nextBumpDistance(g) < g.speed * 1.15 && !g.air) call = "↑ ジャンプ台";
      else if (until > g.t) call = notice;
      else if (Math.abs(curve) > .47) call = curve < 0 ? "◀ 左カーブ" : "右カーブ ▶";
    }
    const prize = !message && g.t < prizeUntil && (g.course.practice || call === notice);
    if (nodes.triumph.hidden === prize) nodes.triumph.hidden = !prize;
    if (prize) {
      nodes.triumph.classList.toggle("lower", !!phrase || duel || g.course.practice);
      call = "";
    }
    const hit = /PERFECT|GOOD|BOOST|粉砕|復帰/.test(call);
    nodes.call.classList.toggle("hit",hit);
    nodes.call.classList.toggle("lower",!!phrase || duel);
    nodes.call.classList.toggle("trick",hit || !!(big && g.rot));
    set(nodes.call,call);
  }
  return { reset, event, render, buttons, get firstLead() { return finish.firstLead; } };
}
