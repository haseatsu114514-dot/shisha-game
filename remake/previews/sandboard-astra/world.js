import { DESERT_ART, riderPose, spinFrames } from "../../js/minigames/desert-ride-art.js";
import { curveAt, lateralAt, jumpHeight, rng, EDGE } from "./race.js";
import { rivalName } from "./art.js";

const ink = "#101934", aqua = "#4efbff", gold = "#ffe323";
const clamp = x => Math.max(0, Math.min(1, x));
const tau = Math.PI * 2;

function paint(c, color, ...points) {
  c.fillStyle = color;
  c.beginPath();
  c.moveTo(points[0], points[1]);
  for (let i = 2; i < points.length; i += 2) c.lineTo(points[i], points[i + 1]);
  c.fill();
}
function oval(c, color, x, y, w, h) {
  c.fillStyle = color;
  c.beginPath();
  c.ellipse(x, y, w, h, 0, 0, tau);
  c.fill();
}

function layer(w, h) {
  const plane = document.createElement("canvas");
  plane.width = w; plane.height = h;
  return plane.getContext("2d");
}

// The distant ridges, haze and sun move as a single panoramic layer.
// Its lower edge is the base sand colour used by the projected track.
function horizon(art, dusk) {
  const c = layer(1160, 800);
  c.drawImage(dusk ? art.duskSky : art.sky, 0, 0, 1800, 220, 0, 0, 1160, 360);
  const sunY = dusk ? 305 : 220;
  const halo = c.createRadialGradient(760, sunY, 25, 760, sunY, 160);
  halo.addColorStop(0, "#fffad5");
  halo.addColorStop(.25, "#ffedac88");
  halo.addColorStop(1, "#fff18800");
  oval(c, halo, 760, sunY, 160, 160);
  oval(c, "#fffef3", 760, sunY, 31, 27);
  c.drawImage(dusk ? art.duskValley : art.valley, -110, 306, 1360, 528);
  const sand = c.createLinearGradient(0, 400, 0, 590);
  sand.addColorStop(0, "#ffbe6200");
  sand.addColorStop(1, dusk ? "#dd7143" : "#ffb755");
  c.fillStyle = sand;
  c.fillRect(0, 400, 1160, 400);
  return c.canvas;
}

// Tile of wind ripples. The texture is made once and sampled in perspective bands.
function dunes() {
  const c = layer(768, 384), random = rng(807);
  for (let i = 0; i < 105; i++) {
    const y = random() * 384, x = random() * 768, w = random() * 175 + 24;
    c.beginPath();
    c.moveTo(x - w, y + 8);
    c.quadraticCurveTo(x, y - 8, x + w, y);
    c.quadraticCurveTo(x, y - 4 + 8 * random(), x - w, y + 8);
    c.fillStyle = i % 2 ? "#a0402234" : "#fff4a651";
    c.fill();
  }
  for (let i = 0; i < 23000; i++) {
    c.fillStyle = i % 3 ? "#902a1329" : "#fffccd73";
    c.fillRect(random() * 768, random() * 384, 1 + random() * 3, 1 + random());
  }
  const tile = layer(768, 424);
  tile.drawImage(c.canvas, 0, 0);
  tile.drawImage(c.canvas, 0, 384);
  return tile.canvas;
}

export function createWorld(canvas, art) {
  const c = canvas.getContext("2d", { alpha: false });
  const day = horizon(art, false), evening = horizon(art, true), texture = dunes();
  const random = rng(25);
  let h, front, skyline, cameraX, origin, course, reach, lastTime = 0;
  let shake = 0, ring = 0, reduced = false;
  const chips = [];
  function resize() {
    const width = canvas.clientWidth, height = canvas.clientHeight;
    if (!width || !height) return;
    const ratio = Math.min(2, devicePixelRatio, 780 / width, Math.sqrt(1.15e6 / (width * height)));
    canvas.width = Math.round(width * ratio); canvas.height = Math.round(height * ratio);
    h = height * 390 / width;
    front = h * .68;
    skyline = h * .275;
    c.setTransform(canvas.width / 390, 0, 0, canvas.height / h, 0, 0);
  }
  resize();

  // Perspective is in portrait CSS coordinates. One lane is [-1,1].
  // Curvature is eased off in the distance so the next chicane remains visible.
  function project(z, x = 0) {
    const d = z - origin, s = reach / (reach + d);
    const bend = d > 0 ? lateralAt(course, z, origin) * .17 / (1 + d * d / 18000) : 0;
    return { x: 195 + (x + bend - cameraX) * 267 * s, y: skyline + (front - skyline) * s, w: 267 * s, s };
  }
  function strip(a, b, l, r, color) {
    paint(c, color, a.x + a.w*l, a.y, a.x + a.w*r, a.y, b.x + b.w*r, b.y, b.x + b.w*l, b.y);
  }

  function ground(g) {
    const dusk = course.practice ? 0 : clamp((origin / course.length - .32) * 1.6);
    const pan = -95 - 44 * curveAt(course, origin) - cameraX * 20;
    if (dusk < 1) c.drawImage(day, pan, 0, 580, h * .54);
    if (dusk) {
      c.globalAlpha = dusk;
      c.drawImage(evening, pan, 0, 580, h * .54);
      c.globalAlpha = 1;
    }
    c.fillStyle = dusk ? `rgb(${255-34*dusk} ${183-70*dusk} ${85-18*dusk})` : "#ffb755";
    c.fillRect(0, h * .535, 390, h * .47);
    // Keep the same features fixed on the slope while the rider passes them.
    const end = origin + 182, start = origin - reach * .46;
    for (let y = Math.floor(h*.325); y < h; ) {
      const s = (y - skyline) / (front - skyline);
      const sy = (origin + reach * (1/s - 1) + 50) * 9.6;
      const dh = s < .6 ? 3 : 5;
      const sh = Math.min(40, dh * reach * 9.6 / ((front - skyline) * s * s));
      c.globalAlpha = Math.min(.57, s * 1.25);
      c.drawImage(texture, 0, 384 - (sy % 384), 768, sh, 195 - (460 + cameraX*267)*Math.max(.65,s), y, 920*Math.max(.65,s), dh);
      y += dh;
    }
    c.globalAlpha = 1;
    let a = project(end);
    for (let z = Math.floor(end/4)*4; z >= start; z -= 4) {
      const b = project(z);
      const fade = clamp((end-z)/75);
      c.globalAlpha = fade;
      for (const sign of [-1, 1]) {
        strip(a,b,sign*EDGE,sign*9,"#a0371749");
        strip(a,b,sign*.84,sign*.87,"#fff4bca8");
        strip(a,b,sign*.9,sign*.98, z%8 ? "#f75428cb" : "#ffefcfea");
        strip(a,b,sign*.4,sign*.416,"#ae4b2333");
        strip(a,b,sign*.42,sign*.427,"#fffac485");
      }
      a = b;
    }
    c.globalAlpha = 1;
    for (const f of course.flows) {
      if (f.z > end || f.z + f.length < start) continue;
      for (let i = 0; i < f.length; i += 5) {
        const z = f.z + i;
        if (z < start - 4) continue;
        const a = project(z, f.x), b = project(z + 5, f.x);
        strip(a,b,-f.half,f.half,"#ffde00aa");
        for (const sign of [-1,1]) {
          strip(a,b,sign*f.half,sign*(f.half+.015),"#ffffc8");
          paint(c,"#fffed8",a.x + a.w*.15*sign,a.y,b.x,b.y,b.x,b.y+a.w*.047,a.x+a.w*.15*sign,a.y+a.w*.047);
        }
      }
    }
    for (let z = Math.floor(end/19)*19; z > start; z -= 19) {
      const p = project(z);
      c.globalAlpha = clamp((end-z)/90);
      for (const side of [-1,1]) {
        const x = p.x + side * p.w * 1.025;
        if (x < -30 || x > 420) continue;
        c.save();
        c.translate(x, p.y); c.scale(side*p.s, p.s);
        paint(c, "#76342760",0,0,80,-9,90,-8,5,3);
        c.drawImage(art.flag,-2,-131,30,131);
        if (z % 57 === 0) {
          paint(c,ink,0,-130,34,-136,29,-37,0,-15);
          for (let k = 0; k < 3; k++) {
            const y = -113 + k*24;
            paint(c, gold,3,y,15,y-4,28,y+5,15,y+4,3,y+12,12,y+2);
          }
        }
        c.restore();
      }
    }
    c.globalAlpha = 1;
  }

  function gate(z, finish) {
    const p = project(z);
    c.save(); c.translate(p.x,p.y); c.scale(p.s,p.s);
    if (finish) {
      for (let i = 0; i < 20; i++) {
        c.fillStyle = i%2 ? "#fff" : ink;
        c.fillRect(i*26.7-267,0,27,17);
        c.fillStyle = i%2 ? ink : "#fff";
        c.fillRect(i*26.7-267,-17,27,17);
      }
      c.fillStyle = ink;
      c.fillRect(-276,-340,552,94);
      c.fillStyle = gold; c.font = "italic 900 86px Arial"; c.textAlign = "center";
      c.fillText("FINISH",0,-263);
    } else {
      const p2 = project(z - 7);
      const y = Math.min(185,(p2.y - p.y)/p.s);
      const ramp = c.createLinearGradient(0,-28,0,y);
      ramp.addColorStop(0, "#fff1b0"); ramp.addColorStop(.12, "#f69238"); ramp.addColorStop(1, "#ffbc5400");
      paint(c,ramp,-255,-28,255,-28,285,y,-285,y);
      c.fillStyle = ink; c.fillRect(-266,-44,532,32);
      c.fillStyle = aqua; c.fillRect(-266,-48,532,7);
      for (let x = -210; x <= 210; x+=70)
        paint(c,aqua,x-31,-16,x,-41,x+31,-16,x+12,-16,x,-25,x-12,-16);
    }
    for (const side of [-1,1]) {
      c.save(); c.scale(side,1);
      c.fillStyle = ink; c.fillRect(265,finish ? -340 : -148,10,finish ? 340 : 148);
      paint(c,finish ? gold : aqua,275,-148,328,-163,320,-66,275,-46);
      c.fillStyle = ink; c.fillRect(275,-95,46,9);
      c.restore();
    }
    c.restore();
  }

  function obstacle(f) {
    const p = project(f.z,f.x);
    const w = p.w * f.w * 2.2;
    oval(c,"#642a2677",p.x + w*.17,p.y,w*.67,w*.115);
    c.drawImage(f.size === "big" ? art.rockLarge : art.rockSmall,p.x-w*.5,p.y-w*.5,w,w*.55);
  }

  function rider(r, who, p) {
    const self = who === "hajime", tint = self ? "#ff5c1a" : who === "naru" ? "#af70ff" : aqua;
    const scale = p.s * (who === "naru" ? 1.02 : self ? 1 : .977);
    const lift = jumpHeight(r);
    c.save(); c.translate(p.x,p.y); c.scale(scale, scale);
    oval(c,"#70282766",12,1,32+lift*5,10);
    if (!reduced && r.boostT && !lift) {
      for (const side of [-1, 1]) {
        c.save(); c.scale(side,1);
        const phase = 9*Math.cos(r.t*40+side);
        paint(c, tint, 7,20, 53,38, 44,23, 104+phase,69, 77,61, 128+phase,142, 15,40);
        paint(c,"#fffea7",5,18, 48,34, 42,28, 93+phase,63, 60,48, 105+phase,114);
        paint(c,"#fff",3,13, 55,32, 45,32, 79+phase,70);
        c.restore();
      }
    }
    if (r.boostT || r.flow || r.inFlow) {
      for (let i = -2; i <= 2; i++) {
        const tail = reduced ? 54 : 100+Math.sin(r.t*36 + i)*36;
        paint(c,tint,i*9,0,i*15+12,20,i*25,tail);
        paint(c,"#fff4bb",i*10,0,i*13+7,20,i*23,tail*.86);
      }
    }
    if (!lift && r.t > 0 && !reduced) {
      // A widening spray on either edge of the board follows the carve.
      for (let j=0;j<18;j++) {
        const q = (r.t*3.1 + j*.31)%1, side = j%2 ? 1 : -1;
        c.fillStyle = j%3 ? "#fff4bfdd" : "#ffa843d1";
        c.fillRect(side*(14+q*(21+j*2))-q*r.vx*54, 12+q*(24+j*3)-Math.sin(q*Math.PI)*35, 4-q*3,4-q*3);
      }
      const wake = Math.sin(27*r.t);
      c.save(); c.translate(0,14); c.rotate(.12); c.drawImage(art.fxWake,-89-r.vx*45,-18,178,53+wake*6); c.restore();
      if (Math.abs(r.vx) > .3 || r.fallT || r.boostT) c.drawImage(art.fxPlume,-76-r.vx*47,-45,152,82+wake*6);
    }
    if (self && ring && !reduced) {
      c.strokeStyle = "#fffabb"; c.lineWidth = 6*ring;
      c.beginPath(); c.ellipse(0,0,141-111*ring,41-29*ring,0,0,tau); c.stroke();
    }
    c.translate(0,-lift*37);
    const pose = riderPose(r);
    let key = self ? pose : who + "R" + pose.slice(1), flip = false;
    if (r.rot) {
      const frames = spinFrames(r.rot,who);
      const frame = frames.fade > .5 ? frames.to : frames.from;
      key = frame.name; flip = frame.flip;
    }
    const {anchor,size} = DESERT_ART[key];
    const sizeY = 164 * Math.min(1, h / 755);
    const height = sizeY * (r.rot ? 1.05 : size[1]/768);
    const width = height*size[0]/size[1];
    if (!self) {
      c.fillStyle = ink; c.font = "bold 16px Suien"; c.textAlign = "center";
      c.fillRect(-39,-sizeY-11,78,24);
      c.fillStyle = tint; c.fillText(rivalName(who),0,-sizeY+7);
    }
    c.rotate(reduced ? 0 : r.vx * .115);
    c.scale(flip ? -1 : 1,1);
    c.drawImage(art[key],-anchor.x*width,-anchor.y*height,width,height);
    if (r.rot && !reduced) {
      c.strokeStyle = "#fff9bc"; c.lineWidth = 3;
      c.beginPath(); c.ellipse(0,-38,70,15,-.19,r.rot*tau,r.rot*tau+4); c.stroke();
    }
    c.restore();
  }

  function event(e) {
    if (!h || reduced) return;
    if (["smash","fall","recover","finish"].includes(e.kind)) {
      const finish = e.kind === "finish";
      shake = finish ? 0 : e.kind === "fall" ? 8 : 4;
      for (let i = 0; i < (finish ? 72 : 16); i++) {
        const color = finish ? [aqua,gold,"#fff","#f64320"][i%4] : i%2 ? "#912e0c" : "#ffbe54";
        chips.push({ color, x:finish ? random()*390 : project(origin,e.x).x, y:finish ? random()*h*.38 : front,
          vx: (random()-.5)*440, vy: finish ? random()*280 : -random()*420, life:finish ? 1.5 : .6 });
      }
    }
    if (["boost","recover","land"].includes(e.kind)) ring = 1;
  }

  function draw(g, rival, calm, coast = 0) {
    if (!h) return;
    reduced = calm;
    const dt = Math.min(.1,g.t+coast-lastTime);
    lastTime = g.t+coast;
    origin = g.z + 16 * Math.min(1,coast);
    course = g.course;
    reach = 22 - (reduced ? 0 : Math.min(1,g.boostT*2)*3);
    cameraX = .56*g.x;
    c.save();
    ring = Math.max(0,ring-dt*2.8);
    shake = Math.max(0,shake-dt*27);
    if (!reduced && shake) {
      c.translate(Math.sin(g.t*94)*shake - 9, Math.cos(g.t*110)*shake - 9);
      c.scale(1+18/390,1+18/h);
    }
    ground(g);
    if (course.length - origin < 182 && course.length > origin - 8) gate(course.length, true);
    const d = rival && rival.z - origin;
    function opponent() {
      const pos = project(rival.z,rival.x);
      const gap = pos.x - project(origin,g.x).x;
      // Avoid masking the player's board on parallel lines.
      if (Math.abs(d) < 7 && Math.abs(gap) < 75) {
        const close = clamp((7-Math.abs(d))/4) * (1-Math.abs(gap)/75);
        pos.x += gap * close;
        c.globalAlpha = 1 - .58*close;
      }
      if (d < 0) c.globalAlpha *= clamp(1+d/6);
      rider(rival,g.rival.who,pos);
      c.globalAlpha = 1;
    }
    let visible = rival && d > -6 && d < 170;
    const list = course.features;
    for (let i = list.length - 1; i >= 0; i--) {
      const f = list[i], depth = f.z-origin;
      if (depth < -9) break;
      if (depth > 160 || g.smashedRocks.has(f) || (f.kind === "bump" && depth < -1)) continue;
      if (visible && depth < d) { opponent(); visible = false; }
      c.globalAlpha = clamp((160-depth)/48);
      if (f.kind === "bump") gate(f.z,false);
      else obstacle(f);
      c.globalAlpha = 1;
    }
    if (visible) opponent();
    rider(g,"hajime",project(origin,g.x));
    if (!reduced && (g.boostT || g.inFlow)) {
      for (let i=0;i<24;i++) {
        const y = h*((g.t*1.9 + i*.372)%1), side = i%2 ? 390 : 0;
        paint(c,"#ffffeba8",side,y,side,y+42,side+(side ? -1 : 1)*(13+i%7*4),y+(skyline-y)*.34);
      }
    }
    if (!reduced) for (let i = chips.length-1; i >= 0; i--) {
      const f = chips[i];
      if ((f.life -= dt) <= 0) { chips.splice(i,1); continue; }
      f.x += dt*f.vx; f.y += dt*f.vy; f.vy += dt*790;
      c.fillStyle = f.color; c.fillRect(f.x,f.y,7,9*Math.cos(f.life*18));
    }
    else chips.length = 0;
    c.restore();
  }
  return { draw, resize, event };
}
