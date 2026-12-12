import { whirl, jet, burst, speedLines } from "./effects.js";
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

// Tile of wind ripples. The texture is made once and sampled in perspective bands.
function dunes() {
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
    c.fillStyle = i % 3 ? "#902a1329" : "#fffccd73";
    c.fillRect(random() * 768, random() * 384, 1 + random() * 1.9, 1 + random());
  }
  return c.canvas;
}

// Height differences in camera space. The long descent flattens into bowls and
// rolls over short lips. Use the same surface for the board, shadows and gates.
function contour(z) {
  return Math.sin(z / 23) * .06 + Math.sin(z / 9 + 1) * .012;
}

export function createWorld(canvas, art) {
  const c = canvas.getContext("2d", { alpha: false });
  const texture = dunes(), props = roadside(art.props);
  const vistas = [art.dunes, art.oasis, art.sunset];
  let daylight, dusk;
  const random = rng(25);
  let h, front, skyline, cameraX, origin, course, reach, lastTime = 0;
  let shake = 0, ring = 0, reduced = false, rush = 0, shock = 0;
  let surface, grade, roll;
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
    const elevation = (surface - contour(z)) * h;
    const w = 267 * s * (1 - rush*.11);
    return { x: 195 + (x + bend - cameraX) * w, y: skyline + (front - skyline + elevation) * s, w, s };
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
    const ridge = .41 + .24*Math.sin(z/19 + side*2) + .082*Math.sin(z/8);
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
    const width = Math.max(535,h*.65);
    const pan = (390-width)/2 - (reduced ? 0 : 35*curveAt(course,origin) + 17*cameraX);
    for (let i = 0; i < 3; i++) {
      if ((i === 0 && valley === 1) || (i === 1 && (!valley || sunset === 1)) || (i === 2 && !sunset)) continue;
      c.globalAlpha = i === 0 ? 1 : i === 1 ? valley : sunset;
      const zoom = reduced ? 1 : 1 + clamp((progress - [0,.305,.675][i])*3)*.13 - rush*.035;
      const sky = h * .397 * zoom;
      const left = pan - (zoom-1)*width/2;
      const image = vistas[i], split = Math.round(image.height * .19);
      const top = h*(.424 + grade*.32) - sky*.8;
      c.drawImage(image,0,0,image.width,split,left,-24,width*zoom,top+25);
      c.drawImage(image,0,split,image.width,image.height-split,left,top,width*zoom,sky*.8);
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
  function gate(z, finish) {
    const p = project(z);
    c.save(); c.translate(p.x,p.y); c.scale(p.w/267,p.s);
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
      const p2 = project(z - 6);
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
    if (!lift && !r.boostT && (r.flow || r.inFlow)) {
      for (let i = -2; i <= 2; i++) {
        const tail = reduced ? 54 : 100+Math.sin(r.t*36 + i)*36;
        paint(c,tint,i*9,0,i*15+12,20,i*25,tail);
        paint(c,"#fff4bb",i*10,0,i*13+7,20,i*23,tail*.86);
      }
    }
    if (!lift && r.t > 0 && !reduced) {
      // The cut left in the sand fans out towards the trailing camera.
      const bend = r.vx*110;
      paint(c,"#97331552", -8,3,9,3, 78-bend,321,-23-bend,321);
      paint(c,"#fff1b088", -11,3,-8,3,-23-bend,321,-35-bend,321);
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
    if (self && shock && !reduced) burst(c, shock, tint);
    c.translate(0,-lift*Math.min(53,h*.065));
    if (!reduced && r.boostT) {
      c.save();
      c.globalAlpha *= Math.min(1,r.boostT*8);
      jet(c,r.t,r.vx,tint,lift);
      c.restore();
    }
    const spin = r.rot && !reduced && self;
    if (spin) whirl(c,r,true,aqua);
    const pose = riderPose(r);
    let key = self ? pose : who + "R" + pose.slice(1), flip = false;
    if (r.rot) {
      const frames = spinFrames(r.rot,who);
      const frame = frames.fade > .5 ? frames.to : frames.from;
      key = frame.name; flip = frame.flip;
    }
    const {anchor,size} = DESERT_ART[key];
    const sizeY = (174 + (self && !reduced ? lift*6-rush*11 : 0)) * Math.min(1, h / 755);
    const height = sizeY * (r.rot ? 1.05 : size[1]/768);
    const width = height*size[0]/size[1];
    if (!self) {
      c.font = "italic bold 17px Suien"; c.textAlign = "center";
      paint(c,ink,-42,-sizeY-10,46,-sizeY-15,35,-sizeY+11,-44,-sizeY+14,-38,-sizeY+3,-46,-sizeY+4);
      c.fillStyle = tint; c.fillText(rivalName(who),0,-sizeY+7);
    }
    c.save();
    c.rotate(reduced ? 0 : r.vx*.115 + (spin ? .235*Math.sin(r.rot*tau) : 0));
    c.scale(flip ? -1 : 1,1);
    c.drawImage(art[key],-anchor.x*width,-anchor.y*height,width,height);
    c.restore();
    if (spin) whirl(c,r,false,aqua);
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
    if (e.kind === "jump") shock = .65;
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
    course = g.course;
    rush = reduced ? 0 : Math.max(rush - dt*2.6, Math.min(1, g.boostT*6, rush + dt*6));
    const airborne = reduced ? 0 : jumpHeight(g)/4.2;
    surface = contour(origin);
    grade = reduced ? 0 : (surface - contour(origin+18))*.72 - airborne*.05;
    roll = reduced ? 0 : -.038*g.vx - .024*curveAt(course,origin);
    reach = 16 - rush*3 + airborne*2;
    front = h*(.703 + airborne*.038 + rush*.014);
    skyline = h*(.353 + grade*.54 + rush*.014 - (reduced ? 0 : .077*clamp(1-origin/59)));
    cameraX = .59*g.x;
    shock = Math.max(0,shock-dt*2.6);
    if (reduced) shake = ring = shock = 0;
    c.save();
    ring = Math.max(0,ring-dt*2.8);
    shake = Math.max(0,shake-dt*27);
    if (!reduced && shake) {
      c.translate(Math.sin(g.t*94)*shake - 9, Math.cos(g.t*110)*shake - 9);
      c.scale(1+18/390,1+18/h);
    }
    if (Math.abs(roll) > .002) {
      c.translate(195,front); c.rotate(roll); c.translate(-195,-front);
    }
    ground();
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
      if (d < -3) c.globalAlpha *= clamp((6+d)/3);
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
