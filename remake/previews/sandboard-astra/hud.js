import { signal } from "./start-signal.js";
import { createChatter } from "./chatter.js";
import { gradeAt, canJumpBig, canRecover, JUMP, toKmh, toMeters, BOOST, EDGE, nextBumpDistance, curveAt, PRACTICE_LESSONS as lesson } from "./race.js";
import { clock, number, label } from "./menu.js";
import { rivalName, face } from "./art.js";
import { icon } from "./icons.js";

function hint(g) {
  if (canRecover(g)) return "今だよ！ ブーストで立て直して！";
  if (g.stats.recoveries && g.z < 950) return "立て直せたね！ そのまま滑ろう！";
  if (g.airKind === "big") {
    if (g.landingPress !== null) return "膝を曲げて、着地に備えてね。";
    if (g.spinHold && g.air < .75) return "左右を離して着地の準備！";
    if (g.air < .55) return "輪が重なったら着地！";
    return g.z < lesson.trick ? "右の輪が縮んだら着地だよ！" : "左右どちらかを押して回ってみて！";
  }
  if (canJumpBig(g)) return "ここでジャンプ！";
  if (g.z < lesson.rock) return "左右を長押しして、行きたい方へ体を傾けてみて！";
  if (g.z < lesson.bump) return "右に岩があるよ。左によけるか、跳び越えて！";
  if (g.z < lesson.firstBump) return "水色の台に近づくとボタンが光るよ。そこでジャンプ！";
  if (g.z < lesson.trick) return "跳んだ後、足が砂につく直前にもう一度押すと着地が決まるよ。";
  if (g.z < lesson.trickBump) return "台で跳んだら、左右を長押しで回転！ 着地の少し前に離してね。";
  if (g.z < lesson.boost) return "着地や回転が決まるとゲージがたまるよ。";
  if (g.z < lesson.recover) return "25%でブーストが使えるよ。岩を砕いてみて！";
  if (g.z < 950) return "岩で転んでも、すぐにブーストを押せば起き上がれるよ。";
  if (g.z < 1230) return "左カーブ！ 左を少しずつ押すと、ゲージもたまるよ。";
  if (g.z < 1380) return "稲妻を取って、金色の砂でブースト！ 一気に加速するよ！";
  return "ゴールまであと少し！";
}

const feedback = {
  near: "かすめ", smash: "粉砕", carve: "カービング", boost: "BOOST!", recover: "復帰！",
  flow: "砂流れ", bounce: "踏み切りが遅い！", gaugeFull: "FULL CHARGE",
};
const landing = { perfect: "PERFECT", good: "GOOD", plain: "着地" };

function set(el, text) {
  if (el.textContent !== text) el.textContent = text;
}

export function createHud(play) {
  const nodes = Object.fromEntries([...play.querySelectorAll("[id]")].map(el => [el.id,el]));
  const buttons = Object.fromEntries([...play.querySelectorAll("[data-key]")].map(el => [el.dataset.key, el]));
  const tip = nodes.lesson.querySelector("span");
  const completion = nodes.done, enemy = nodes.other;
  const chatter = createChatter();
  const portrait = nodes.voice.querySelector("img"), bubble = nodes.voice.querySelector("span");
  let notice, until, priority, countdown, pickupUntil;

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
    portrait.removeAttribute("src");
    if (g.rival) {
      portrait.src = face(g.rival.who);
      portrait.alt = rivalName(g.rival.who);
      nodes.voice.classList.toggle("extra",g.rival.who === "naru");
    }
    pickupUntil = 0;
    set(nodes.charge,"");
    play.hidden = false;
    nodes.lesson.hidden = !g.course.practice;
    enemy.hidden = !g.rival;
    set(nodes.points.previousElementSibling,g.rival ? "SCORE" : "LESSON");
    nodes.points.classList.toggle("training",!g.rival);
    set(nodes.course, g.course.practice ? "練習" : (g.tier ? label(g.tier) : "なる戦") + " / " + g.course.name);
  }

  function announce(text, t, weight, duration) {
    if (priority > weight && until > t) return;
    notice = text; until = t + duration; priority = weight;
  }

  function event(e,g) {
    chatter.event(e,g);
    if (e.kind === "bolt") {
      pickupUntil = e.t + .88;
      set(nodes.charge, e.extended > 0 ? "延長 +" + Number(e.extended.toFixed(2)) + "秒" :
        e.gained > 0 ? "チャージ +" + Math.round(e.gained*100) + "%" : "FULL");
    }
    const pts = e.points ? " +" + number(e.points) : "";
    if (e.kind === "fall") announce(e.reason === "spin" ? "回転オーバー" : "転倒 −150",e.t,4,.75);
    if (e.kind === "land" && landing[e.grade]) {
      const spin = g.lastTrick?.t === e.t ? g.lastTrick.degrees + "° " : "";
      announce(spin + landing[e.grade] + (spin ? "" : pts), e.t,3,1.1);
    }
    if (feedback[e.kind]) announce(feedback[e.kind] + pts,e.t,e.kind === "recover" ? 5 : 1,.72);
  }

  function render(g, r, message) {
    if (message !== countdown) {
      countdown = message;
      nodes.count.innerHTML = signal(message);
    }
    const phrase = !message && r ? chatter.line(g,r) : "";
    nodes.voice.hidden = !phrase;
    if (phrase) set(bubble,phrase);
    if (pickupUntil && g.t >= pickupUntil) {
      set(nodes.charge,"");
      pickupUntil = 0;
    }
    const angle = Math.round(gradeAt(g.course,g.z));
    set(nodes.angle,angle+"°");
    nodes.pitch.classList.toggle("steep", angle >= 23);
    set(nodes.power, g.inFlow ? g.boostT ? "MAX BOOST" : "加速中" : g.boostT ? "BOOST" : "");
    const progress = g.z / g.course.length;
    completion.style.transform = "scaleX(" + progress + ")";
    if (r) {
      enemy.style.transform = "translateX(" + Math.min(100,r.z/g.course.length*100) + "%)";
      const lead = g.z - r.z;
      set(nodes.place, (g.race ? g.race.won : lead >= 0) ? "1st" : "2nd");
      const distance = Math.round(Math.abs(toMeters(lead)));
      const suffix = g.rivalFinishT != null ? " ゴール" : distance < 1 ? " 並走" : " " + distance + "m" + (lead > 0 ? "後" : "前");
      set(nodes.gap, rivalName(g.rival.who) + suffix);
    } else {
      set(nodes.place, Math.floor(progress*100) + "%");
      set(nodes.gap, "PRACTICE");
      set(tip, hint(g));
    }
    set(nodes.points, g.rival ? number(Math.max(0,g.score)) :
      g.z < lesson.rock ? "左右移動" : g.z < lesson.bump ? "岩よけ" : g.z < lesson.trick ? "ジャンプ" :
      g.z < lesson.boost ? "トリック" : g.z < lesson.recover ? "ブースト" : g.z < 950 ? "復帰" :
      g.z < 1230 ? "カーブ" : "砂流れ");
    set(nodes.time,clock(g.t));
    set(nodes.chain,r && !phrase && g.combo >= 2 ? g.combo + " COMBO" : "");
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
    const hit = /PERFECT|GOOD|BOOST|粉砕|復帰/.test(call);
    nodes.call.classList.toggle("hit",hit);
    nodes.call.classList.toggle("lower",!!phrase);
    nodes.call.classList.toggle("trick",hit || !!(big && g.rot));
    set(nodes.call,call);
  }
  return { reset, event, render, buttons };
}
