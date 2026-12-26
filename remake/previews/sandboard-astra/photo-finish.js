// 横から見た判定カメラ。着順と板先の差は先着した瞬間の値を使い、再計算しない。
import { rivalName } from "./art.js";
import { DESERT_ART } from "../../js/minigames/desert-ride-art.js";
import { rivalAt, toMeters } from "./race.js";
import { clock, marginText } from "./menu.js";

const clamp = x => Math.min(1, Math.max(0, x));
const ink = "#211236", gold = "#ffe535";
// 既存の横向きポーズの板先、接地位置、板幅（元画像の座標）。
const poses = { hajime:[695,799,600], naru:[673,790,634], noor:[632,789,594] };
const profiles = {};

function backdrop(c, art, texture, h, travel) {
  const horizon = h * .26;
  const width = Math.max(632, horizon * 2.9);
  c.drawImage(art.sunset,195-width*.55-travel*.058,horizon-width*.411,width,width*2/3);
  const sand = c.createLinearGradient(0,horizon-24,0,h*.93);
  ["#ffb64100","#ffba56","#f8782a","#ffad43","#d74b23","#32132e"].forEach((color,i) => sand.addColorStop([0,.09,.3,.49,.68,1][i],color));
  c.fillStyle = sand;
  c.fillRect(0,horizon-24,390,h);
  c.globalAlpha = .75;
  for (let i = 0; i < 2; i++) {
    c.drawImage(texture,-travel%524 + i*524,horizon,524,h*.526);
  }
  c.globalAlpha = 1;
  // 遠景はゆっくり、砂粒とスピード線は手前ほど速く流す。
  for (let i = 0; i < 132; i++) {
    const depth = i/132;
    const x = (i*197 + 5000 - travel*(.42+depth*1.6)) % 540 - 150;
    c.fillStyle = ["#ffdc81a0","#fff4bb70","#a3311766"][i%3];
    c.fillRect(x,horizon + depth*h*.55,12+(i*31)%125,.7+depth);
  }
}

function beam(c, x, h) {
  const top = h*.18, bottom = h*.737;
  const glow = c.createLinearGradient(x-22,0,x+24,0);
  glow.addColorStop(0,"#ffcc0000"); glow.addColorStop(.52,"#fff395"); glow.addColorStop(1,"#ffb70000");
  c.fillStyle = glow;
  c.fillRect(x-22,top,46,bottom-top);
  c.fillStyle = "#fffee9";
  c.fillRect(x,top,4,bottom-top);
  for (let i = 0; i*7 < bottom-top-6; i++) {
    c.fillStyle = i%2 ? "#4f2333c0" : "#fffeddc0";
    c.fillRect(x+5,top+i*7,7,7);
    c.fillStyle = i%2 ? "#fffeddc0" : "#4f2333c0";
    c.fillRect(x+12,top+i*7,7,7);
  }
  c.fillStyle = ink;
  c.beginPath(); c.moveTo(x-10,top-9); c.lineTo(x+14,top-9); c.lineTo(x+2,top+6); c.fill();
}

function board(c, art, who, nose, y, length, travel) {
  const [tip, foot, width] = poses[who];
  const scale = length / width;
  c.save();
  c.translate(nose,y);
  c.fillStyle = "#6a241e88";
  c.beginPath(); c.ellipse(-length*.53,2,length*.54,5,0,0,Math.PI*2); c.fill();
  c.save();
  c.scale(-1,1);
  c.drawImage(art.fxWake,length*.39,-78,220,84);
  c.restore();
  for (let i=0; i<44; i++) {
    const t = ((i*61 + travel*.65)%180)/180;
    c.fillStyle = i%3 ? "#fff6a7" : "#ff7515";
    c.fillRect(-length*(.5+t*.92),3-t*(i*23%68),3+7*t,1+i%3);
  }
  // 逆光でも板と影が重ならないように、エッジに反射光を入れる。
  c.fillStyle = who === "naru" ? "#ad51ff" : who === "noor" ? "#34ffed" : "#ff8e1b";
  c.beginPath(); c.ellipse(-length*.5,0,length*.48,2.2,0,0,Math.PI*2); c.fill();
  c.scale(scale,scale);
  c.translate(-tip,-foot);
  if (who === "hajime") {
    // 本編の帽子とパーカーはグラブ姿勢から。接地中の足元と板だけ横向きポーズを使う。
    c.scale(2,2);
    c.save();
    c.clip(new Path2D("M0 365H70L127 325 151 275 205 244 267 249V350H355V411H0Z"));
    c.drawImage(profiles[who],0,0,405.5,507);
    c.restore();
    c.translate(-459,29);
    c.clip(new Path2D("M450 5H810V254L756 264 739 262 713 271 687 292 665 325 657 341 664 356 660 370 648 374 631 367 616 332 617 308 580 293 450 295Z"));
    c.drawImage(art.grab,438,0,438,438,438,0,438,438);
  } else c.drawImage(profiles[who],0,0);
  c.restore();
}

function spark(c,x,y,age) {
  c.save(); c.translate(x,y);
  const power = Math.max(0,1-age*2);
  for (let i=0;i<28;i++) {
    const d = (1-power)*(28+i*47%88);
    c.rotate(2.4);
    c.fillStyle = i%2 ? "#fff9c2" : gold;
    c.fillRect(d,0,power*(12+i*37%61),power*3);
  }
  c.fillStyle = "#fffdeb";
  c.beginPath();
  for (let i=0;i<8;i++) {
    const a=i*Math.PI/4, r=i%2 ? 4+power*5 : 16+power*52;
    c.lineTo(Math.cos(a)*r,Math.sin(a)*r);
  }
  c.fill();
  c.restore();
}

function streamers(c,h,t) {
  // 紙吹雪は判定した後、画面端から上がり、板先にはかからない。
  c.save();
  for (let i = 0; i < 54; i++) {
    const age = t - (i%7)*.023;
    if (age < 0) continue;
    const x = ((i*37)%148+15)*age;
    const y = h*.83 - age*(i*131%606+303) + 404*age*age;
    if (y > h || (x>42 && y<h*.72 && y>h*.24)) continue;
    c.fillStyle = [gold,"#fffdea","#ff6496","#5bffff"][i%4];
    c.save();
    c.translate(i%2 ? x : 390-x,y);
    c.rotate(i + age*6);
    c.fillRect(-3,-6,7*Math.cos(i+age*11),12);
    c.restore();
  }
  c.restore();
}

// 最後の直線のカットインを左右の視線から、同じゴールを見つめる縦二段に切り替える。
function portrait(c, image, h, y, who, first, decided, enter) {
  const player = who === "hajime";
  const tint = player ? gold : who === "naru" ? "#e2abff" : "#72fff1";
  c.save();
  c.translate(-146*(1-enter),y-h*.187);
  if (image.naturalWidth) {
    c.save();
    c.rotate(-.07);
    const height = Math.min(125,h*.148);
    c.scale(.9,height/125);
    const wedge = new Path2D("M-10 7L136 0 98 125 -10 129Z");
    c.strokeStyle = ink;
    c.lineWidth = 11;
    c.stroke(wedge);
    c.strokeStyle = first && decided ? gold : "#fffce1";
    c.lineWidth = 5;
    c.stroke(wedge);
    c.fillStyle = tint;
    c.fill(wedge);
    c.clip(wedge);
    if (player) c.drawImage(image,180,160,290,280,-7,-3,150,145);
    else {
      c.translate(130,0);
      c.scale(-1,1);
      c.drawImage(image,648+(who === "noor" ? 49 : 35),31,134,128,-6,-12,155,148);
    }
    c.restore();
  }
  c.translate(9,-1); c.rotate(-.052);
  c.fillStyle = first && decided ? gold : ink;
  c.beginPath(); c.moveTo(8,-12); c.lineTo(78,-12); c.lineTo(68,12); c.lineTo(0,12); c.fill();
  c.fillStyle = first && decided ? ink : tint;
  c.font = "italic 900 15px Suien";
  c.textAlign = "center";
  c.fillText(who === "hajime" ? "はじめ" : rivalName(who),38,6);
  c.restore();
}

// 同じ再生時計から絵と音を進める。一時停止や再挑戦をまたぐタイマーは作らない。
export function createPhotoFinish(canvas, panel, art, texture, sound, rival) {
  for (const id of ["hajime",rival]) {
    if (profiles[id]?.naturalWidth) continue;
    const image = new Image();
    image.src = "img/" + DESERT_ART[id+"Spin090"].file;
    profiles[id] = image;
  }
  const c = canvas.getContext("2d");
  const challenger = document.querySelector(".challenger img");
  const defender = document.querySelector(".defender img");
  const decision = panel.querySelector(".decision");
  const skip = panel.querySelector("button");
  const timer = panel.querySelector(".race-clock");
  const digits = timer.querySelector("b");
  let lanes, close, won, calm, shot, reveal, stage, winner, finishTime;
  const approach = [];
  // 終盤の抜き返しをそのまま再生するため、描画間隔によらず走行ごとに板の前後差を採る。
  function track(g) {
    if (g.course.length - g.z > 65 || g.rivalFinishT !== null || g.finished) return;
    approach.push({ t: g.t, lead: toMeters(g.z - rivalAt(g.rival,g.rivalClock).z) });
  }
  function leadAt(time) {
    const i = approach.findIndex(sample => sample.t >= time);
    if (i < 0) return approach.at(-1).lead;
    if (i === 0) return approach[0].lead;
    const a = approach[i-1], b = approach[i];
    return a.lead + (b.lead-a.lead)*(time-a.t)/(b.t-a.t);
  }
  function start(g, firstLead, reduced) {
    close = !!g.photo;
    won = g.race.won;
    // 絵の読み込みが間に合わなくても、通常のGOALと結果画面へ進める。
    if ((!close && !won) || !profiles.hajime.naturalWidth || (close && !profiles[rival].naturalWidth)) return false;
    calm = reduced;
    winner = won ? "hajime" : g.race.who;
    lanes = close ? [g.race.who, "hajime"] : ["hajime"];
    shot = close ? 1.23 : .39;
    reveal = close ? 1.56 : .52;
    stage = 0;
    delete timer.dataset.beat;
    finishTime = close ? Math.min(g.photo.time, g.photo.rivalTime) : g.t;
    if (close) approach.push({ t: finishTime, lead: toMeters(g.photo.distance)*(won ? 1 : -1) });
    timer.hidden = calm || !close;
    panel.classList.toggle("solo",!close);
    panel.querySelector(".camera-label").textContent = close ? "写真判定" : "トップ通過";
    panel.querySelector(".camera-title").textContent = close ? "PHOTO FINISH" : "FINISH!";
    panel.querySelector(".champion").textContent = won ? "はじめ" : rivalName(winner);
    const pass = won ? firstLead < 0 : firstLead > 0;
    panel.querySelector(".margin").textContent = marginText(g.race,g.photo);
    panel.querySelector(".win-call").textContent = pass ? "逆転勝利！" : close ? "接戦を制した！" : "堂々の１着！";
    decision.hidden = true;
    skip.hidden = true;
    panel.hidden = false;
    if (!calm) sound.cue("photo");
    return true;
  }
  function draw(elapsed) {
    const h = 390*canvas.height/canvas.width;
    const t = calm ? shot + .59 : elapsed;
    const age = t-shot;
    const phase = t >= reveal ? 4 : age >= 0 ? 3 : !close ? 0 : age >= -.34 ? 2 : age >= -.82 ? 1 : 0;
    if (stage !== phase) {
      stage = phase;
      if (phase === 4) {
        timer.hidden = true;
        decision.hidden = false;
        sound.cue(won ? "win" : "lose");
      } else {
        sound.cue(phase === 3 ? "shutter" : "pulse");
        timer.dataset.beat = phase;
      }
    }
    skip.hidden = elapsed < skipAt();
    const remaining = clamp(1-t/shot);
    const time = finishTime - .64 * remaining**1.45;
    if (!timer.hidden) {
      const reading = clock(time,true);
      if (digits.textContent !== reading) digits.textContent = reading;
    }
    const follow = clamp((age-.88)/.78);
    const line = 323 + 130*remaining**2 - follow*280;
    const move = 148*(1-remaining**2) + Math.min(t,shot)*42 + 310*follow;
    const lead = close ? leadAt(time) : 0;
    const separation = Math.min(81,Math.abs(lead)*30);
    // 後ろに伸ばした手が名前を隠さないように、差が広がった時だけ少し引く。
    const length = Math.min(h*(close ? .192 : .318),close ? 164-separation*.38 : 270)*(1-.25*remaining);
    // 先着の板先を白線に合わせ、後続の差は長い時だけ画角に収める。
    const leader = 323 - 52*(remaining*.65 + .35*remaining**3) + follow**3*490;
    c.save();
    backdrop(c,art,texture,h,move);
    beam(c,line,h);
    for (const [i,who] of lanes.entries()) {
      const first = who === winner;
      const y = h*(close ? .443+i*.244 : .623);
      const nose = leader - ((who === "hajime") === (lead >= 0) ? 0 : separation);
      if (!first && age >= 0) {
        const shade = c.createLinearGradient(0,y-h*.222,0,y+h*.034);
        shade.addColorStop(0,"#25123200"); shade.addColorStop(.2,"#25123258");
        shade.addColorStop(.83,"#25123258"); shade.addColorStop(1,"#25123200");
        c.fillStyle = shade;
        c.fillRect(0,y-h*.222,390,h*.256);
      }
      if (close) {
        const enter = clamp((t-.09*i)*4.8) * clamp(1-follow*3);
        portrait(c,who === "hajime" ? challenger : defender,h,y,who,first,phase===4,enter);
      }
      board(c,art,who,nose,y,length,move);
      if (first && age >= 0 && !follow) spark(c,line,y-length*.035,age);
    }
    if (!calm && phase === 4) streamers(c,h,t-reveal);
    if (!calm && age >= 0 && age < .16) {
      c.fillStyle = "rgba(255,247,210," + .68*(1-age/.16) + ")";
      c.fillRect(0,0,390,h);
    }
    c.restore();
  }
  const skipAt = () => close && !calm ? .7 : .35;
  return { track, start, draw, skipAt, duration: () => calm ? 1.4 : close ? 2.75 : 1.6 };
}
