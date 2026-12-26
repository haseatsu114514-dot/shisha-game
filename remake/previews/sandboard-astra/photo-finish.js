// 上空の判定カメラ。通常画面と同じく画面の上が進行方向。着順はレース側で確定済み。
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

function trackSurface(c, texture, h, scroll, line) {
  const sand = c.createLinearGradient(0,0,0,h);
  ["#612337","#e45826","#ffb64b","#ff9232","#a92d26","#281237"]
    .forEach((color,i) => sand.addColorStop([0,.12,.32,.6,.76,1][i],color));
  c.fillStyle = sand;
  c.fillRect(0,0,390,h);
  for (let y = scroll%320-320; y < h; y+=320) c.drawImage(texture,0,y,640,320);
  // 走路の縁と細かな砂目は下へ流す。白線は左右の旗と同じ位置で止まる。
  for (let i=0; i<83; i++) {
    c.fillStyle = i%2 ? "#fffdb365" : "#a3392245";
    c.fillRect(18+i*97%354,(i*113+scroll)%(h+100)-100,1+i%2,5+i*23%61);
  }
  for (const x of [17,369]) {
    c.fillStyle = "#fff494";
    c.fillRect(x,0,4,h);
    c.fillStyle = "#c83a20";
    for (let y=scroll%48-48; y<h; y+=48) c.fillRect(x,y,4,24);
  }
  c.fillStyle = "#ffedb288";
  for (let y=scroll%64-64; y<h; y+=64) c.fillRect(194,y,2,28);
  const glow = c.createLinearGradient(0,line-36,0,line+30);
  glow.addColorStop(0,"#ffd74200"); glow.addColorStop(.55,"#fffad1"); glow.addColorStop(1,"#ffd74200");
  c.fillStyle = glow;
  c.fillRect(0,line-36,390,66);
  c.fillStyle = "#ffffed";
  c.fillRect(0,line-24,390,24);
  c.fillStyle = ink;
  for (let i=0; i<39; i++) c.fillRect(i*10,line-23+(i%2)*10,10,10);
  c.beginPath();
  c.moveTo(0,line-17); c.lineTo(27,line); c.lineTo(0,line+17);
  c.moveTo(390,line-17); c.lineTo(363,line); c.lineTo(390,line+17);
  c.fill();
}

function rider(c, art, who, x, nose, size, scroll) {
  c.save();
  c.translate(x,nose);
  c.scale(size,size);
  const [light,base,dark] = colors[who];
  // 砂煙はテールより後ろに流し、他の選手や判定線を覆わない。
  for (const sign of [-1,1]) {
    c.save();
    c.scale(sign,1);
    c.translate(29,185); c.rotate(1.32);
    c.drawImage(art.fxWake,0,-66,187,70);
    c.restore();
    for (let i=0;i<16;i++) {
      const t = ((i*37+scroll)%139)/139;
      c.fillStyle = i%3 ? "#fff8c8" : light;
      c.fillRect(sign*(30+t*(i*41%55)),188+t*127,1+i%3,2+t*8);
    }
  }
  c.fillStyle = "#72202575";
  c.beginPath(); c.ellipse(12,149,45,122,-.11,0,Math.PI*2); c.fill();
  const deck = c.createLinearGradient(-36,0,36,0);
  deck.addColorStop(0,dark); deck.addColorStop(.12,base);
  deck.addColorStop(.78,base); deck.addColorStop(1,light);
  c.fillStyle = deck;
  c.strokeStyle = dark;
  c.lineWidth = 3;
  c.beginPath();
  c.moveTo(-34,43); c.bezierCurveTo(-37,-13,37,-13,34,43);
  c.bezierCurveTo(30,125,30,142,34,209);
  c.bezierCurveTo(40,262,-40,262,-34,209); c.closePath();
  c.fill(); c.stroke();
  c.fillStyle = light;
  c.fill(new Path2D("M-31 48L0 20 31 48 30 61 0 37 -30 61ZM-31 207L30 188 31 199 -31 218Z"));
  c.fillStyle = "#fffbdc";
  c.fill(new Path2D("M-30 38Q-30 6 0 5Q-21 12 -30 38M-26 224L31 207 31 212 -23 229Z"));
  const [id,cell,cx,cy,scale,outline] = poses[who];
  const sheet = art[id], side = sheet.width/(cell ? 3 : 2);
  // 靴と板の接点。判定の基準となる板先には影を落とさない。
  c.fillStyle = "#32122769";
  c.beginPath(); c.ellipse(3,161,30,61,-.16,0,Math.PI*2); c.fill();
  c.translate(who === "noor" ? 3 : -5,166);
  c.rotate(.27);
  c.scale(scale,scale);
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
  let lanes, won, calm, stage, winner, finishTime;
  const approach = [];
  // 終盤の抜き返しをそのまま再生するため、描画間隔によらず前後差を記録する。
  function track(g) {
    if (g.course.length - g.z > 65 || g.rivalFinishT !== null || g.finished) return;
    const r = rivalAt(g.rival,g.rivalClock);
    approach.push({ t: g.t, lead: toMeters(g.z-r.z), left: g.x < r.x });
  }
  function leadAt(time) {
    const i = approach.findIndex(sample => sample.t >= time);
    if (i < 0) return approach.at(-1).lead;
    if (i === 0) return approach[0].lead;
    const a = approach[i-1], b = approach[i];
    return a.lead + (b.lead-a.lead)*(time-a.t)/(b.t-a.t);
  }
  function start(g, firstLead, reduced) {
    won = g.race.won;
    calm = reduced;
    winner = won ? "hajime" : g.race.who;
    lanes = ["hajime",g.race.who];
    if (!approach.at(-1)?.left) lanes.reverse();
    finishTime = Math.min(g.photo.time, g.photo.rivalTime);
    approach.push({ t:finishTime, lead:g.photo.distance*(won ? 1 : -1) });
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
    const remaining = clamp(1-t/shot);
    const time = finishTime - .64 * remaining**1.45;
    if (!timer.hidden) {
      const reading = clock(time,true);
      if (digits.textContent !== reading) digits.textContent = reading;
    }
    const line = h*(.323-.043*remaining**2);
    const scroll = (1-remaining**2)*410 + Math.min(t,shot)*75;
    const lead = leadAt(time);
    const leader = h*(.323+.13*remaining);
    const size = Math.min(1.06,h*.00127)*(1-.28*remaining);
    c.save();
    trackSurface(c,texture,h,scroll,line);
    for (const [i,who] of lanes.entries()) {
      const first = who === winner;
      const x = 99+i*176;
      const back = who === "hajime" ? -lead : lead;
      const nose = leader + Math.min(.1,Math.max(0,back)*.066)*h;
      rider(c,art,who,x,nose,size,scroll);
      if (first && phase === 4) {
        c.fillStyle = ink;
        c.beginPath(); c.moveTo(x-12,line-41); c.lineTo(x+12,line-41); c.lineTo(x,line-25);
        c.fill(); c.strokeStyle = gold; c.lineWidth = 3; c.stroke();
      }
      portrait(c,who === "hajime" ? challenger : defender,who,98+194*i,h*.183,first && phase===4);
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
