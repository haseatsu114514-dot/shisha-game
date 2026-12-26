import { drawRider } from "./rider.js";
import { whirl, jet, burst, speedLines, spinLanding } from "./effects.js";
import { gradeAt, curveAt, lateralAt, jumpHeight, rng, EDGE, SPEED } from "./race.js";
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

// 同じ門を滑走カメラと上空の判定カメラに投影する。原点は市松の手前の縁。
export function finishGate(c, height, depth, crossed = false) {
  const cell = 26.7;
  c.fillStyle = ink;
  c.fillRect(-267,-2*depth,534,2*depth);
  c.fillStyle = "#fffbea";
  for (let i=0; i<20; i++) c.fillRect(i*cell-267,(i%2-2)*depth,cell,depth);
  if (crossed) return;
  const face = Math.min(94,height*.43);
  // 柱、黄色い袖旗、上部の看板はあおりと俯瞰で高さだけを変える。
  for (const side of [-1,1]) {
    c.save();
    c.scale(side,1);
    c.fillStyle = ink;
    c.fillRect(264,-height,12,height);
    c.fillStyle = gold;
    c.fillRect(266,-height+face,3,height-face);
    c.translate(275,-height*.34);
    c.scale(1,height/340);
    paint(c,gold,0,-32,53,-47,45,50,0,70);
    c.fillStyle = ink;
    c.fillRect(0,20,46,9);
    c.restore();
  }
  c.save();
  c.translate(0,-height);
  c.scale(1,face/94);
  c.fillStyle = ink;
  c.fillRect(-276,0,552,94);
  c.fillStyle = gold;
  c.fillRect(-276,0,552,5);
  c.fillRect(-276,90,552,4);
  for (const side of [-1,1]) {
    c.save(); c.scale(side,1);
    for (const x of [194,224,254]) {
      paint(c,x===194 ? gold : "#ff921c",x,47,x+20,14,x+8,14,x-14,47,x+8,80,x+20,80);
    }
    c.restore();
  }
  c.font = "italic 900 86px Arial"; c.textAlign = "center";
  c.fillStyle = gold;
  c.fillText("FINISH",0,78);
  c.restore();
}

function layer(w, h) {
  const plane = document.createElement("canvas");
  plane.width = w; plane.height = h;
  return plane.getContext("2d");
}

// Split the atlas once. The cliff base extends under the neighbouring canopy.
function roadside(atlas) {
  const cut = (x, w, points) => {
    const c = layer(w / 2, 512);
    c.scale(.5,.5);
    c.translate(-x,0);
    c.beginPath();
    for (let i = 0; i < points.length; i+=2) c.lineTo(points[i],points[i+1]);
    c.clip();
    c.drawImage(atlas,0,0);
    const small = layer(Math.ceil(w / 8),128);
    small.imageSmoothingQuality = "high";
    small.drawImage(c.canvas,0,0,small.canvas.width,128);
    return [c.canvas,small.canvas];
  };
  return {
    palm: cut(438,648,[438,0,1086,0,1086,1024,566,1024,566,642,438,642]),
    banner: cut(1086,450,[1086,0,1536,0,1536,1024,1086,1024]),
  };
}

// The same seeded tile is sampled in perspective bands on every course.
// Build it in short batches while the sheets load, and reuse it across retries.
let duneTexture;
export async function prepareDunes(signal) {
  if (duneTexture) return duneTexture;
  const c = layer(768, 384), random = rng(807);
  for (let i = 0; i < 105; i++) {
    const y = random() * 384, x = random() * 768, w = random() * 93 + 12;
    c.beginPath();
    c.moveTo(x - w, y + 8);
    c.quadraticCurveTo(x, y - 8, x + w, y);
    c.quadraticCurveTo(x, y - 4 + 8 * random(), x - w, y + 8);
    c.fillStyle = i % 2 ? "#a0402234" : "#fff4a651";
    c.fill();
  }
  for (let i = 0; i < 16000; i++) {
    if (i % 2000 === 0) {
      await new Promise(resolve => setTimeout(resolve, 0));
      if (signal.aborted) return;
    }
    c.fillStyle = i % 3 ? "#902a1329" : "#fffccd73";
    c.fillRect(random() * 768, random() * 384, 1 + random() * 1.9, 1 + random());
  }
  duneTexture = c.canvas;
  return duneTexture;
}

export function createWorld(canvas, art, texture) {
  const c = canvas.getContext("2d", { alpha: false });
  const props = roadside(art.props);
  const vistas = [art.dunes, art.oasis, art.sunset];
  let daylight, dusk;
  const random = rng(25);
  let h, front, skyline, cameraX, origin, course, reach, halfWidth, lastTime = 0;
  let shake = 0, ring = 0, reduced = false, rush = 0, shock = 0;
  let spinImpact;
  let grade, clock, collected = 0;
  let landmarks;
  const chips = [];
  function resize() {
    const width = canvas.clientWidth, height = canvas.clientHeight;
    if (!width || !height) return;
    const ratio = Math.min(1.65, devicePixelRatio, 660 / width, Math.sqrt(760000 / (width * height)));
    canvas.width = Math.round(width * ratio); canvas.height = Math.round(height * ratio);
    h = height * 390 / width;
    c.setTransform(canvas.width / 390, 0, 0, canvas.height / h, 0, 0);
    function sand(top,mid,bottom) {
      const fill = c.createLinearGradient(0, h*.32, 0, h*.92);
      fill.addColorStop(0, top + "00");
      fill.addColorStop(.13,top);
      fill.addColorStop(.5,mid);
      fill.addColorStop(1,bottom);
      return fill;
    }
    daylight = sand("#ffac3a","#ffc258","#f37a22");
    dusk = sand("#fb8634","#ff9a36","#c7412a");
  }
  resize();

  function project(z, x = 0) {
    const d = z - origin, s = reach / (reach + d);
    const bend = d > 0 ? lateralAt(course, z, origin) * .22 / (1 + d*d/16000) : 0;
    const w = halfWidth * s;
    return { x: 195 + (x + bend - cameraX) * w, y: skyline + (front - skyline) * s, w, s };
  }
  function strip(a, b, l, r, color) {
    paint(c, color, a.x + a.w*l, a.y, a.x + a.w*r, a.y, b.x + b.w*r, b.y, b.x + b.w*l, b.y);
  }

  // Sample in world units so ripples track the flags all the way past the camera.
  // Near strips are shorter in depth and the texture repeats every 32m.
  function ripples(start) {
    let a = project(start);
    for (let z = start; z < origin + 114; ) {
      const step = Math.min(5, .28 / (a.s * a.s));
      const next = Math.min(z + step, (Math.floor(z/32) + 1)*32);
      const b = project(next);
      const w = Math.max(a.w, 143);
      const end = (Math.floor(z/32)+1)*32;
      const y = (end - next)*12;
      c.globalAlpha = Math.min(.8, a.s*1.25);
      const center = 195 - cameraX*a.w;
      c.drawImage(texture,0,y,768,(next-z)*12,center-w*2.4,b.y,w*4.8,Math.max(.5,a.y-b.y+.65));
      a = b;
      z = next;
    }
    c.globalAlpha = 1;
  }

  // Sloping sandbanks with sharp sunlit crests and long lee-side shadows.
  function shoulder(p,z,side) {
    const ridge = .39 + .13*Math.sin(z/68 + side*2);
    const root = p.x + p.w*side*EDGE;
    return {root, x:root+side*p.w*(.48+ridge*.85), y:p.y-p.w*ridge};
  }
  function bank(a,b,side,fa,fb) {
    paint(c,side > 0 ? "#ffda726e" : "#99302e8f",fa.root,a.y,fa.x,fa.y,fb.x,fb.y,fb.root,b.y);
    const end = side>0 ? 440 : -50;
    paint(c,"#7e290f24",fa.root,a.y,fa.root+side*a.w*.12,a.y,fb.root+side*b.w*.12,b.y,fb.root,b.y);
    if (side*(end-fa.x)>0 || side*(end-fb.x)>0) {
      paint(c,side>0 ? "#b53223a6" : "#ffdd6288",fa.x,fa.y,end,fa.y,end,fb.y,fb.x,fb.y);
      paint(c,"#ffeb9cba",fa.x,fa.y,fa.x-side*a.w*.022,fa.y+a.w*.01,fb.x-side*b.w*.022,fb.y+b.w*.01,fb.x,fb.y);
    }
  }
  function ground() {
    const progress = origin / course.length;
    const valley = clamp((progress-.305)*23);
    const sunset = clamp((progress-.675)*23);
    // One rigid panorama. Only its position changes when entering a steeper
    // section. Keep the screen horizon level, including while steering.
    const width = Math.max(539,h*.684);
    const pan = (390-width)/2 - (reduced ? 0 : 24*curveAt(course,origin) + 8*cameraX);
    for (let i = 0; i < 3; i++) {
      if ((i === 0 && valley === 1) || (i === 1 && (!valley || sunset === 1)) || (i === 2 && !sunset)) continue;
      c.globalAlpha = i === 0 ? 1 : i === 1 ? valley : sunset;
      const image = vistas[i], height = width * image.height / image.width;
      c.drawImage(image,pan,h*(.434-grade*.027)-height,width,height);
    }
    c.globalAlpha = 1;
    c.fillStyle = daylight;
    c.fillRect(-40, h*.32, 470, h*.75);
    if (sunset) {
      c.globalAlpha = sunset;
      c.fillStyle = dusk;
      c.fillRect(-40,h*.32,470,h*.75);
      c.globalAlpha = 1;
    }
    const end = origin + 168, start = origin - reach*.54;
    ripples(start);
    let a = project(end);
    let left = shoulder(a,end,-1), right = shoulder(a,end,1);
    for (let z = Math.floor(end/2)*2; z >= start - 1.95; z -= 2) {
      const b = project(z);
      const l = shoulder(b,z,-1), r = shoulder(b,z,1);
      c.globalAlpha = clamp((end-z)/76);
      if (a.y < h + 200) {
        c.globalAlpha *= clamp((a.s-.08)*5);
        bank(a,b,-1,left,l);
        bank(a,b,1,right,r);
        c.globalAlpha = clamp((end-z)/76);
        // Ribbon markers follow the edges of the packed sand.
        for (const side of [-1,1]) {
          strip(a,b,side*.84,side*.87,"#fff5b8cb");
          if (z%4 === 0) strip(a,b,side*.875,side*.94,"#f53a16dd");
          if (z%12 === 0) {
            const x = side*.74;
            paint(c,"#ffe891ef",a.x+a.w*x,a.y,a.x+a.w*(x-.06*side),a.y+(b.y-a.y)*.23,b.x+b.w*x,b.y);
          }
        }
        if (z%8 === 0) {
          const far = (z%16 ? -1 : 1);
          // Marks left by the descent slant across the slope.
          paint(c,"#a537161e",a.x-a.w*.84*far,a.y,b.x-b.w*.84*far,b.y,a.x-a.w*.04*far,a.y);
          paint(c,"#ffffbe52",a.x-a.w*.84*far,a.y,b.x-b.w*.84*far,b.y,a.x-a.w*.72*far,a.y);
        }
      }
      a = b; left = l; right = r;
    }
    c.globalAlpha = 1;
    for (const f of course.flows) flowStrip(f,start,end);
    // Place the palms only near the desert camp. Closely spaced flags flow
    // past the shoulders in pairs, with pennants every third gate.
    for (let z = Math.floor(end/11)*11; z > start; z -= 11) {
      const index = z/11;
      const region = z/course.length;
      if (region > .34 && region < .68 && index%2) {
        const side = index%4 === 1 ? 1 : -1;
        const p = project(z, side * (1.45+.07*(index%5)));
        const sprite = props.palm[p.s < .23 ? 1 : 0];
        const size = p.s * (431+46*(index%5));
        const w = size*sprite.width/sprite.height;
        if (p.x > -w && p.x < 390 + w) {
          c.save();
          c.globalAlpha = clamp((end-z-32)/92);
          c.translate(p.x,p.y);
          c.scale(side,1);
          paint(c,"#78313755",-w*.3,0,w*.3,0,w*1.4,-w*.21,w*.7,-w*.19);
          c.drawImage(sprite,-w*.5,-size*.975,w,size);
          c.restore();
        }
      }
      const p = project(z);
      c.globalAlpha = clamp((end-z-14)/82);
      for (const side of [-1,1]) {
        const x = p.x + side*p.w*.93;
        if (x < -92 || x > 482) continue;
        c.save();
        c.translate(x,p.y);
        c.scale(side*p.s,p.s);
        const shadow = side === 1 ? -85 : 85;
        paint(c,"#6f2b2970",0,0,shadow,37,shadow,30,0,-4);
        if (index%3) {
          c.scale(.78,.78);
          c.fillStyle = ink; c.fillRect(-2,-145,5,145);
          paint(c,"#fa3d0c",0,-147,67,-157,56,-119,65,-85,0,-73);
          paint(c,"#fff1c9",0,-147,27,-151,0,-126,0,-105,47,-90,0,-80);
        } else c.drawImage(props.banner[p.s < .47 ? 1 : 0],-25,-274,124,282);
        c.restore();
      }
    }
    c.globalAlpha = 1;
  }
  function windMarks() {
    // Short, wind-scoured gouges on the ground. They pass under the rider
    // even with no steering or boost, making the speed visible in the centre.
    for (let z=Math.floor((origin+36)/3)*3;z>origin-5;z-=3) {
      const x = Math.sin(2.23*z)*.68;
      const a = project(z,x), b = project(z-1,x);
      paint(c,"#fff2a67e",a.x,a.y,b.x-2*b.s,b.y,b.x+2*b.s,b.y);
    }
  }

  function bolt(item) {
    const p = project(item.z,item.x);
    const size = p.s*1.06;
    c.save(); c.translate(p.x,p.y); c.scale(size,size);
    oval(c,"#8a341476",0,1,33,8);
    c.translate(0,reduced ? -63 : -63 + 5*Math.sin(6*clock+item.z));
    c.rotate(.095);
    // The faceted token matches the boost icon, including at long range.
    paint(c,"#0c132e",0,-57,48,-28,48,25,0,55,-48,25,-48,-28);
    paint(c,"#fffa9a",0,-51,42,-25,42,23,0,48,-42,23,-42,-25);
    paint(c,"#ff9b00",0,-44,36,-21,36,20,0,42,-36,20,-36,-21);
    paint(c,"#ffe219",0,-44,36,-21,-36,20,-36,-21);
    paint(c,ink,2,-33,24,-33,5,-5,23,-5,-14,35,-6,7,-22,7);
    paint(c,"#fff",28,-49,31,-35,43,-31,31,-28,28,-14,25,-28,13,-31,25,-35);
    c.restore();
  }

  function flowStrip(f,start,end) {
    const length = f.z + f.length;
    if (f.z > end || length < start) return;
    const half = f.half;
    for (let z=f.z; z<length; z+=6) {
      if (z+6 < start) continue;
      const a = project(Math.max(start,z),f.x), b = project(Math.min(z+6,length),f.x);
      strip(a,b,-half,half,"#ff7b00e5");
      strip(a,b,-half*.91,half*.91,"#ffde17ed");
      for (const side of [-1,1]) {
        const edge = side*half;
        strip(a,b,edge,edge*1.07,"#fffde0");
        const x = a.x + a.w*edge*.86;
        paint(c,"#ff711f",x,a.y,b.x,b.y,b.x,b.y+(a.y-b.y)*.64,x,a.y+(a.y-b.y)*.06);
        paint(c,"#fffdea",x,a.y,b.x,b.y,b.x,b.y+(a.y-b.y)*.32,x,a.y+(a.y-b.y)*.04);
      }
    }
  }

  function gate(z, finish, crossed = false) {
    const p = project(z);
    c.save(); c.translate(p.x,p.y); c.scale(p.w/267,p.s);
    if (finish) {
      finishGate(c,340,17,crossed);
      c.restore();
      return;
    }
    const p2 = project(z - 6);
    const y = Math.min(185,(p2.y - p.y)/p.s);
    const ramp = c.createLinearGradient(0,-28,0,y);
    ramp.addColorStop(0, "#fff1b0"); ramp.addColorStop(.12, "#f69238"); ramp.addColorStop(1, "#ffbc5400");
    paint(c,ramp,-255,-28,255,-28,285,y,-285,y);
    c.fillStyle = ink; c.fillRect(-266,-44,532,32);
    c.fillStyle = aqua; c.fillRect(-266,-48,532,7);
    for (let x = -210; x <= 210; x+=70)
      paint(c,aqua,x-31,-16,x,-41,x+31,-16,x+12,-16,x,-25,x-12,-16);
    for (const side of [-1,1]) {
      c.save(); c.scale(side,1);
      c.fillStyle = ink; c.fillRect(265,-148,10,148);
      paint(c,aqua,275,-148,328,-163,320,-66,275,-46);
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

  function spray(r) {
    const full = 37, edgeY = 12;
    const speed = clamp(r.speed / full);
    if (!speed) return;
    const wake = Math.sin(.73*r.z);
    const spread = clamp((r.speed - SPEED.start) / (full - SPEED.start)) ** 2;
    c.save();
    c.globalAlpha *= speed;
    c.scale(.55 + .45*speed, .3 + .7*speed);
    for (let j=0;j<18;j++) {
      const q = (r.z*.11 + j*.31)%1, side = j%2 ? 1 : -1;
      c.fillStyle = j%3 ? "#fff4bfdd" : "#ffa843d1";
      c.fillRect(side*(14+q*(21+j*2))-q*r.vx*54, edgeY+q*(24+j*3)-Math.sin(q*Math.PI)*35, 4-q*3,4-q*3);
    }
    if (spread) {
      c.save();
      c.globalAlpha *= spread;
      c.translate(0,14*spread);
      c.rotate(.12);
      c.drawImage(art.fxWake,-96-r.vx*45,-12,192,59+wake*8);
      c.restore();
    }
    // The plume fans out from the bottom centre of the sprite.
    // Keep that point on the board at launch, even during a turn.
    const height = 82 + wake*6;
    const top = (edgeY - height)*(1 - spread) - 45*spread;
    c.drawImage(art.fxPlume,-76-r.vx*47*spread,top,152,height);
    c.restore();
  }

  function rider(r, who, p) {
    const self = who === "hajime", tint = self ? "#ff5c1a" : who === "naru" ? "#af70ff" : aqua;
    const scale = p.s * (who === "naru" ? 1.02 : self ? 1 : .977);
    const lift = jumpHeight(r);
    c.save(); c.translate(p.x,p.y); c.scale(scale, scale);
    oval(c,"#70282766",12,1,32+lift*5,10);
    if (!lift && !r.boostT && (r.flow || r.inFlow)) {
      for (let i = -2; i <= 2; i++) {
        const tail = reduced ? 54 : 100+Math.sin(r.t*36 + i)*36;
        paint(c,tint,i*9,0,i*15+12,20,i*25,tail);
        paint(c,"#fff4bb",i*10,0,i*13+7,20,i*23,tail*.86);
      }
    }
    if (!lift && r.t > 0 && !reduced) spray(r);
    if (self && collected && !reduced) burst(c,collected,aqua);
    if (self && ring && !reduced) {
      c.strokeStyle = "#fffabb"; c.lineWidth = 6*ring;
      c.beginPath(); c.ellipse(0,0,141-111*ring,41-29*ring,0,0,tau); c.stroke();
    }
    if (self && !reduced) {
      const double = spinImpact?.degrees >= 720;
      const phase = spinImpact && (lastTime-spinImpact.t)/(double ? .56 : .46);
      if (spinImpact && phase < 1) {
        spinLanding(c,phase,spinImpact.dir,double);
      } else if (shock) burst(c, shock, tint);
    }
    c.translate(0,-lift*Math.min(53,h*.065));
    if (!reduced && r.boostT) {
      c.save();
      c.globalAlpha *= Math.min(1,r.boostT*8);
      jet(c,r.t,r.vx,tint,lift);
      c.restore();
    }
    const spin = r.rot && !reduced && self;
    if (spin) whirl(c,r,true,aqua);
    c.save();
    const size = Math.min(1,h/755) * (1 + lift*.04 - (self ? rush*.036 : 0));
    c.scale(size,size);
    // 体が端に寄ったときも名前は一語で読める位置に置く。
    if (!self && p.x >= 0 && p.x <= 390) {
      const pad = 48*scale*size;
      const offset = Math.min(390-pad,Math.max(pad,p.x)) - p.x;
      c.save();
      // 最後の数メートルは市松に名札が重なるので、順位欄の相手名だけを残す。
      c.globalAlpha *= clamp((course.length-origin-10)/6);
      c.translate(offset/(scale*size),0);
      const y = r.air ? -125 : r.boostT || r.flow ? -119 : -136;
      c.font = "italic bold 17px Suien"; c.textAlign = "center";
      paint(c,"#211236",-42,y-9,46,y-14,35,y+12,-44,y+15,-38,y+4,-46,y+5);
      c.fillStyle = who === "naru" ? "#f4a9ff" : "#c3b0ff"; c.fillText(rivalName(who),0,y+8);
      c.restore();
    }
    if (!reduced) {
      const load = lift || !r.t ? 0 : Math.sin(r.z*.18)*Math.min(1,r.speed/35);
      c.rotate(r.vx*.07 + (spin ? .135*Math.sin(r.rot*tau) : load*.02));
    }
    drawRider(c,art,who,r);
    c.restore();
    if (spin) whirl(c,r,false,aqua);
    c.restore();
  }

  function event(e, race) {
    if (!h || reduced) return;
    if (["smash","fall","recover","finish"].includes(e.kind)) {
      const finish = e.kind === "finish";
      if (finish && race && !race.won) return;
      shake = finish ? 0 : e.kind === "fall" ? 8 : 4;
      for (let i = 0; i < (finish ? 72 : 16); i++) {
        const color = finish ? [aqua,gold,"#fff","#f64320"][i%4] : i%2 ? "#912e0c" : "#ffbe54";
        chips.push({ color, x:finish ? random()*390 : project(origin,e.x).x, y:finish ? random()*h*.38 : front,
          vx: (random()-.5)*440, vy: finish ? random()*280 : -random()*420, life:finish ? 1.5 : .6 });
      }
    }
    if (["boost","recover","land"].includes(e.kind)) ring = 1;
    if (e.kind === "bolt") collected = 1;
    if (e.kind === "flow") shock = .75;
    if (e.kind === "jump") shock = .65;
    if (e.grade === "perfect" && e.trick?.degrees >= 360) spinImpact = e.trick;
    if (e.grade === "perfect" || ["boost","recover","smash"].includes(e.kind)) {
      shock = 1;
      shake = Math.max(shake, 3.2);
    }
  }

  function draw(g, rival, calm, coast = 0) {
    if (!h) return;
    reduced = calm;
    const dt = Math.max(0,Math.min(.1,g.t+coast-lastTime));
    lastTime = g.t+coast;
    origin = g.z + 16 * Math.min(1,coast);
    const d = rival && rival.z - origin;
    if (course !== g.course) {
      course = g.course;
      landmarks = [...course.features,...course.bolts].sort((a,b) => a.z-b.z);
    }
    rush = reduced ? 0 : Math.max(rush - dt*2.6, Math.min(1, g.boostT*6, rush + dt*6));
    const airborne = reduced ? 0 : jumpHeight(g)/4.2;
    // One vanishing line per slope. Depth is strictly ordered even at the
    // crest. The horizon stays still during a jump or a burst of speed.
    clock = g.t;
    grade = (gradeAt(course,origin)-10)/18;
    reach = 15.5 - rush*1.9;
    halfWidth = 267 * (1 - rush*.11);
    front = h*(.693 + airborne*.032);
    skyline = h*(.32 + grade*.054);
    cameraX = .59*g.x;
    collected = Math.max(0,collected-dt*3.6);
    shock = Math.max(0,shock-dt*2.6);
    if (reduced) shake = ring = shock = 0;
    if (reduced || g.fallT || g.air) spinImpact = null;
    c.save();
    ring = Math.max(0,ring-dt*2.8);
    shake = Math.max(0,shake-dt*27);
    if (!reduced && shake) {
      c.translate(Math.sin(g.t*94)*shake, Math.cos(g.t*110)*shake);
    }
    ground();
    if (course.length - origin < 182 && course.length > origin - 8) gate(course.length, true, g.finished);
    if (g.t && !reduced) windMarks();
    const player = project(origin,g.x);
    function opponent() {
      const pos = project(rival.z,rival.x);
      const gap = pos.x - player.x;
      // Avoid masking the player's board on parallel lines.
      if (Math.abs(d) < 7 && Math.abs(gap) < 75) {
        const close = clamp((7-Math.abs(d))/4) * (1-Math.abs(gap)/75);
        pos.x += gap * close;
        c.globalAlpha = 1 - .58*close;
      }
      if (d < -3) c.globalAlpha *= clamp((6+d)/3);
      rider(rival,g.rival.who,pos);
      c.globalAlpha = 1;
    }
    let visible = rival && d > -6 && d < 170;
    const list = landmarks;
    for (let i = list.length - 1; i >= 0; i--) {
      const f = list[i], depth = f.z-origin;
      if (depth < -9) break;
      if (depth > 160 || g.smashedRocks.has(f) || (f.kind === "bump" && depth < -1)) continue;
      if (visible && depth < d) { opponent(); visible = false; }
      c.globalAlpha = clamp((160-depth)/48);
      if (f.kind === "bump") gate(f.z,false);
      else if (f.kind === "bolt") {
        if (depth > 0) bolt(f);
      } else obstacle(f);
      c.globalAlpha = 1;
    }
    if (visible) opponent();
    rider(g,"hajime",player);
    if (!reduced && g.t && !g.finished) speedLines(c,g,skyline,h,rush,shock);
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
