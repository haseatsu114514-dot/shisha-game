// 上空の判定カメラ。通常画面と同じく画面の上が進行方向。着順はレース側で確定済み。
import { jet } from "./effects.js";
import { finishGate } from "./world.js";
import { rivalName } from "./art.js";
import { rivalAt, toMeters } from "./race.js";
import { clock, marginText } from "./menu.js";

const clamp = x => Math.min(1, Math.max(0, x));
const ink = "#211236", gold = "#ffe535";
const shot = 1.23, reveal = 1.65;
const colors = {
  hajime: [gold,"#ff6b0b","#a12a19"],
  noor: ["#74fff5","#0ac6b9","#055576"],
  naru: ["#edbdff","#ac51ed","#561484"],
};

// 滑走中の低い構えを使う。足元の板は全員が同じ縮尺になるよう真上から描き直す。
// シート、コマ、足の中心、縮尺、ブーツの輪郭（元画像座標）。
const poses = {
  hajime: ["action",0,210,305,.47,"M0 0H438V286L303 320 301 348 287 352 240 359 215 354 207 339 211 322 230 304 243 302 212 268 210 280 158 283 145 274 147 259 167 242 153 209H0Z"],
  noor: ["noor",1,132,224,.74,"M0 0H292V270L175 240 149 250 128 254 121 249 120 236 136 221 129 209 93 215 86 208 88 197 104 183 92 162H0Z"],
  naru: ["naru",1,145,222,.81,"M0 0H292V264L194 257 170 262 152 260 145 254 151 243 162 237 140 205 139 232 116 233 96 225 97 215 105 206 87 181H0Z"],
};

// 市松の手前を基準に、走路の白帯・紅白の杭・風紋と門を一緒に動かす。
function trackSurface(c, texture, h, line, scale) {
  const sand = c.createLinearGradient(0,0,0,h);
  ["#742333","#e95922","#ff9a36","#ffad49","#e76626","#4c1934"]
    .forEach((color,i) => sand.addColorStop([0,.13,.29,.52,.72,1][i],color));
  c.fillStyle = sand;
  c.fillRect(0,0,390,h);
  c.save();
  c.translate(195,line);
  c.scale(scale,scale);
  for (let y = -768; y < h; y+=384) c.drawImage(texture,-384,y);
  for (const side of [-1,1]) {
    c.save();
    c.scale(side,1);
    c.fillStyle = "#fff5b8cb";
    c.fillRect(224,-768,8,1800);
    for (let y = -720; y < h; y+=90) {
      c.fillStyle = "#f53a16dd";
      c.fillRect(234,y,17,45);
      c.fillStyle = "#ffe891ca";
      c.beginPath(); c.moveTo(198,y); c.lineTo(181,y+21); c.lineTo(198,y+87); c.fill();
    }
    for (const y of [-215,214,480]) {
      c.fillStyle = "#79352665";
      c.beginPath(); c.moveTo(248,y); c.lineTo(205,y+32); c.lineTo(254,y+4); c.fill();
      c.fillStyle = ink;
      c.fillRect(246,y-79,5,82);
      c.fillStyle = "#ff4213";
      c.beginPath(); c.moveTo(250,y-79); c.lineTo(313,y-89);
      c.lineTo(303,y-63); c.lineTo(312,y-39); c.lineTo(250,y-30); c.fill();
      c.fillStyle = "#fff1c9";
      c.beginPath(); c.moveTo(250,y-79); c.lineTo(277,y-82); c.lineTo(250,y-63); c.fill();
    }
    c.restore();
  }
  c.save();
  c.fillStyle = "#69203945";
  c.transform(1,-.015,-.57,1,0,0);
  c.fillRect(-269,32,534,22);
  c.restore();
  // 拡大中も目元の帯の下に看板を収める。
  finishGate(c,(line-h*.24)/scale,26);
  c.restore();
}

// 板と選手は一組で縮尺を合わせる。判定点は先端、ブーツは中央寄りの二つの留め具に置く。
const deck = new Path2D("M0 0Q26 0 23 36Q18 90 23 151Q26 184 0 184Q-26 184 -23 151Q-18 90 -23 36Q-26 0 0 0Z");
function rider(c, art, who, x, nose, size, time, boost) {
  c.save();
  c.translate(x,nose);
  c.scale(size,size);
  const [light,base,dark] = colors[who];
  const scroll = time*720;
  if (boost > 0) {
    c.save();
    c.globalAlpha = clamp(boost*8);
    c.translate(0,163);
    c.scale(.33,.56);
    jet(c,time,0,base,0);
    c.restore();
  }
  for (const sign of [-1,1]) {
    c.save();
    c.scale(sign,1);
    c.fillStyle = "#b1412759";
    c.fillRect(12,147,4,325);
    const ripple = Math.sin(scroll*.037+sign+x);
    c.translate(16,150); c.rotate(1.43+ripple*.035);
    c.drawImage(art.fxWake,0,-46,170+12*ripple,54);
    c.restore();
    for (let i=0;i<16;i++) {
      const t = ((i*37+scroll)%139)/139;
      c.fillStyle = i%3 ? "#fff8c8" : light;
      c.fillRect(sign*(19+t*(i*41%55)),155+t*127,1+i%3,2+t*8);
    }
  }
  c.fillStyle = "#72202565";
  c.beginPath(); c.ellipse(-10,121,33,81,.18,0,Math.PI*2); c.fill();
  const veneer = c.createLinearGradient(-23,0,23,0);
  veneer.addColorStop(0,dark); veneer.addColorStop(.12,base);
  veneer.addColorStop(.82,base); veneer.addColorStop(.94,light); veneer.addColorStop(1,dark);
  c.fillStyle = veneer;
  c.strokeStyle = "#332539";
  c.lineWidth = 3;
  c.fill(deck); c.stroke(deck);
  c.fillStyle = light;
  c.fill(new Path2D("M-20 33L0 17 20 33 20 42 0 26 -20 42ZM-20 160L21 146 21 155 -18 168Z"));
  c.fillStyle = "#fffbdc";
  c.fill(new Path2D("M-19 27Q-19 3 0 3Q-14 9 -19 27M-15 172L19 160 17 164 -12 175Z"));
  const [id,cell,cx,cy,scale,outline] = poses[who];
  const sheet = art[id], side = sheet.width/(cell ? 3 : 2);
  c.fillStyle = "#3212277d";
  c.beginPath(); c.ellipse(1,119,20,43,-.16,0,Math.PI*2); c.fill();
  c.translate(who === "noor" ? 5 : -3,130);
  c.rotate(.27);
  c.scale(scale*.92,scale*.79);
  c.translate(-cx,-cy);
  c.clip(new Path2D(outline));
  c.drawImage(sheet,cell*side,0,side,side,0,0,side,side);
  c.restore();
}

// 保持していた目元のカットインを左右の選手に合わせて並べる。
function portrait(c, image, who, x, y, win) {
  const player = who === "hajime";
  const tint = colors[who][0];
  c.save(); c.translate(x,y);
  c.rotate(-.025);
  c.scale(1,Math.min(1,y/160));
  c.save();
  const frame = new Path2D("M-87 -31H95L78 31H-101Z");
  c.lineWidth = 10; c.strokeStyle = ink; c.stroke(frame);
  c.lineWidth = 4; c.strokeStyle = win ? gold : "#fff6cd"; c.stroke(frame);
  c.clip(frame);
  c.fillStyle = tint; c.fill(frame);
  if (image.naturalWidth) {
    if ((x<195) !== player) c.scale(-1,1);
    if (player) c.drawImage(image,140,216,360,124,-103,-35,206,71);
    else c.drawImage(image,648+20,who === "noor" ? 66 : 60,169,57,-103,-35,206,70);
  }
  c.restore();
  c.translate(0,32);
  c.fillStyle = win ? gold : ink;
  c.fill(new Path2D("M-49 -12H49L40 12H-58Z"));
  c.fillStyle = win ? ink : tint;
  c.font = "italic 900 16px Suien"; c.textAlign = "center";
  c.fillText(player ? "はじめ" : rivalName(who),-3,6);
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

// 同じ再生時計で絵と音を進め、再挑戦をまたぐタイマーは作らない。
export function createPhotoFinish(canvas, panel, art, texture, sound) {
  const c = canvas.getContext("2d");
  const challenger = document.querySelector(".challenger img");
  const defender = document.querySelector(".defender img");
  const decision = panel.querySelector(".decision");
  const skip = panel.querySelector("button");
  const timer = panel.querySelector(".race-clock");
  const digits = timer.querySelector("b");
  let lanes, won, calm, stage, winner, finishTime, span, range;
  const approach = [];
  // 両者の残距離を別々に記録する。先頭の入れ替わりをカメラの基準にしない。
  function track(g) {
    if (g.course.length - g.z > 65 || g.rivalFinishT !== null || g.finished) return;
    const r = rivalAt(g.rival,g.rivalClock);
    approach.push({
      t:g.t, player:toMeters(g.course.length-g.z), rival:toMeters(g.course.length-r.z),
      mid:(g.x+r.x)/2, separation:g.x-r.x, playerBoost:g.boostT, rivalBoost:r.boostT,
    });
  }
  function positionsAt(time) {
    const i = approach.findIndex(sample => sample.t >= time);
    if (i < 0) return approach.at(-1);
    if (i === 0) return approach[0];
    const a = approach[i-1], b = approach[i];
    const k = (time-a.t)/(b.t-a.t);
    const mix = (x,y) => x+(y-x)*k;
    return {
      player:mix(a.player,b.player), rival:mix(a.rival,b.rival),
      mid:mix(a.mid,b.mid), separation:mix(a.separation,b.separation),
      playerBoost:mix(a.playerBoost,b.playerBoost), rivalBoost:mix(a.rivalBoost,b.rivalBoost),
    };
  }
  function start(g, firstLead, reduced) {
    won = g.race.won;
    calm = reduced;
    winner = won ? "hajime" : g.race.who;
    lanes = ["hajime",g.race.who];
    const last = approach.at(-1) ?? { mid:0, separation:0, playerBoost:0, rivalBoost:0 };
    if (last.separation >= 0) lanes.reverse();
    finishTime = Math.min(g.photo.time, g.photo.rivalTime);
    approach.push({
      ...last, t:finishTime, player:won ? 0 : g.photo.distance, rival:won ? g.photo.distance : 0,
    });
    // ゴール直前を等速のスローで映す。逆転が早いときは並ぶ少し前まで戻す。
    span = .32;
    for (let i = approach.length-2; i >= 0; i--) {
      const {t,player,rival} = approach[i];
      if (finishTime-t >= .64) break;
      if (won ? player > rival : rival > player) {
        span = Math.min(.64,Math.max(span,finishTime-t+.14));
        break;
      }
    }
    const start = positionsAt(finishTime-span);
    range = Math.max(1,start.player,start.rival);
    stage = 0;
    delete timer.dataset.beat;
    timer.hidden = calm;
    panel.classList.toggle("lost",!won);
    panel.querySelector(".champion").textContent = won ? "はじめ" : rivalName(winner);
    panel.querySelector(".placing").textContent = won ? "WIN!" : "先着";
    panel.querySelector(".margin").textContent = marginText(g.timing);
    panel.querySelector(".win-call").textContent = !won ? "惜しくも2位" : firstLead < 0 ? "逆転勝利！" : "接戦を制した！";
    decision.hidden = skip.hidden = true;
    panel.hidden = false;
    if (!calm) sound.cue("photo");
  }
  function draw(elapsed) {
    const h = 390*canvas.height/canvas.width;
    const t = calm ? reveal : elapsed;
    const age = t-shot;
    const phase = t >= reveal ? 4 : age >= 0 ? 3 : age >= -.34 ? 2 : age >= -.82 ? 1 : 0;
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
    const progress = clamp(t/shot);
    const time = finishTime - span*(1-progress);
    if (!timer.hidden) {
      const reading = clock(time,true);
      if (digits.textContent !== reading) digits.textContent = reading;
    }
    // 最初から二人を大きく映し、板先が線に届く直前には画角を固定する。
    const base = Math.min(.686,h/1190);
    const opening = 1.5;
    const push = clamp(t/(shot-.1));
    const zoom = opening + (1.9-opening)*push*push*(3-2*push);
    const scale = base*zoom;
    const line = h*.408;
    // 開始時の最後尾の板を時計の上に収め、二人の残距離と走路に同じ倍率を使う。
    const pixelsPerMeter = (h*.78-line-184*base*opening)/range*(zoom/opening);
    const { player, rival, mid, separation, playerBoost, rivalBoost } = positionsAt(time);
    // 端の選手の腕とヌールのスカーフまで入るよう、二人を一緒にフレームに収める。
    const left = 18+(lanes[0]==="naru" ? 40 : 32)*scale;
    const right = 372-(lanes[1]==="noor" ? 112 : 71)*scale;
    const half = Math.min((right-left)/2,Math.max(83,Math.min(132,Math.abs(separation)*133.5))*scale);
    const center = Math.max(left+half, Math.min(right-half,195+Math.max(-43,Math.min(43,mid*267))*base));
    c.save();
    trackSurface(c,texture,h,line,scale);
    for (const [i,who] of lanes.entries()) {
      const first = who === winner;
      const x = center+(i ? half : -half);
      const self = who === "hajime";
      const nose = line + (self ? player : rival)*pixelsPerMeter;
      rider(c,art,who,x,nose,scale,time,self ? playerBoost : rivalBoost);
      if (first && phase === 4) {
        c.fillStyle = gold;
        const y = line-26*scale;
        c.beginPath(); c.moveTo(x-13,y-8); c.lineTo(x+13,y-8); c.lineTo(x,y+10); c.closePath();
        c.fill(); c.strokeStyle = ink; c.lineWidth = 3; c.stroke();
      }
      portrait(c,who === "hajime" ? challenger : defender,who,98+194*i,h*.178,first && phase===4);
    }
    if (!calm && won && phase === 4) streamers(c,h,t-reveal);
    if (!calm && age >= 0 && age < .16) {
      // シャッターの光は枠だけに留め、板先と白線を隠さない。
      c.strokeStyle = "rgba(255,255,236," + (1-age/.16) + ")";
      c.lineWidth = 28*(1-age/.16);
      c.strokeRect(0,0,390,h);
    }
    c.restore();
  }
  const skipAt = () => calm ? .35 : .7;
  return { track, start, draw, skipAt, duration: () => calm ? 1.4 : 2.75 };
}
