import { renderer, view, focalLength } from './scene.js';
import { shops, shopInterior } from './shops.js';
const $ = selector => document.querySelector(selector);
if (window.parent !== window) document.documentElement.classList.add("embedded");
const canvas = $('canvas'), menu = $('dialog'), stick = $('#stick');
const conversation = $('#conversation');
const clamp = (v,min,max) => Math.min(max,Math.max(min,v));
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const entrance = { x:0, y:1.36, z:.60, yaw:0, pitch:.14, zoom:1 };
const player = { ...entrance };
const keys = new Set();
const pad = { x:0, z:0 };
const panoramaButton = $('#panorama');
let scenery=false;
let game, shop, scene, pipe, speaker, line, target, drag, transition, last;
let dirty = true, tapped = false;

async function image(path) {
  const img = new Image();
  img.src = '../../img/' + path + '.webp';
  await img.decode();
  return img;
}

async function start() {
  game = renderer(canvas);
  pipe = await image('ui/scene_props/shisha_home_tabletop');
  await Promise.all(shops.map(async place => {
    place.art = await image('backgrounds/' + place.background);
    await Promise.all(place.people.map(async actor => {
      actor.poses = await Promise.all(['normal','smile'].map(pose =>
        image('sprites/characters/' + actor.id + '/chr_' + actor.id + '_' + pose)));
    }));
  }));
  for (const place of shops) {
    const button = document.createElement('button');
    button.style.setProperty('--painting', 'url("' + place.art.src + '")');
    button.innerHTML = '<b>' + place.name + '</b><span>' + place.people.map(p => p.name).join('　') + '</span>';
    button.onclick = () => { menu.close(); enter(place); };
    $('nav').append(button);
  }
  $('#status').hidden = true;
  $('#hud').hidden = false;
  enter(shops[0]);
  requestAnimationFrame(tick);
}

function enter(place) {
  stop();
  shop = place;
  scene = shopInterior(shop,pipe);
  game.load(scene,shop);
  document.body.style.setProperty('--painting','url("' + shop.art.src + '")');
  $('#name').textContent = shop.name;
  [...$('nav').children].forEach((button,i) => {
    if (shops[i] === shop) button.setAttribute('aria-current','location');
    else button.removeAttribute('aria-current');
  });
  $('#markers').replaceChildren();
  for (const person of shop.people) {
    const marker = document.createElement('button');
    marker.setAttribute('aria-label',person.name + 'と話す');
    marker.innerHTML = '<span></span>';
    marker.onclick = () => talk(person);
    $('#markers').append(marker);
    person.marker = marker;
  }
  Object.assign(player,entrance);
  transition = target = null;
  dirty = true;
}

function canStand(x,z) {
  const radius = .2;
  if (Math.abs(x)>2.9-radius || z<.32+radius || z>8.5-radius) return false;
  if (shop.people.some(p => Math.hypot(x-p.x,z-p.z)<.63)) return false;
  return !scene.walls.some(w => {
    const dx = Math.max(0,Math.abs(x-w.x)-w.w/2);
    const dz = Math.max(0,Math.abs(z-w.z)-w.d/2);
    return dx*dx+dz*dz < radius*radius;
  });
}

function move(dt) {
  const pressed = (...codes) => Number(codes.some(k => keys.has(k)));
  const x = pad.x + pressed('KeyD') - pressed('KeyA');
  const z = pad.z + pressed('KeyW','ArrowUp') - pressed('KeyS','ArrowDown');
  const turn = pressed('ArrowRight') - pressed('ArrowLeft');
  if (!(x || z || turn)) return;
  player.yaw += turn * dt * 1.94;
  const step = 1.86*dt/Math.max(1,Math.hypot(x,z));
  const c = Math.cos(player.yaw), s = Math.sin(player.yaw);
  const nextX = player.x + (x*c+z*s)*step;
  const nextZ = player.z + (z*c-x*s)*step;
  // Slide along the free axis when a chair or wall blocks the other.
  if (canStand(nextX,player.z)) player.x = nextX;
  if (canStand(player.x,nextZ)) player.z = nextZ;
  dirty = true;
}

function stage(camera,w,h) {
  const actors = [];
  target = null;
  let best = Infinity;
  for (const p of shop.people) {
    // Keep the selected speaker clear even when another cutout is in front.
    if (scenery || (speaker && p !== speaker)) continue;
    const pose = speaker && line===1 ? 1 : 0;
    const [cx,top,bottom,heel] = p.crop[pose];
    actors.push({ x:p.x, z:p.z, h:p.h, y:p.floor, angle:p.angle, shadowStart:p.shadowStart, heel, w:896*p.h/(bottom-top), center:cx/896,
      top:top/1200, bottom:bottom/1200, image:p.poses[pose], person:true });
    const head = camera.project(p.x,p.h+p.floor,p.z);
    const foot = camera.project(p.x,p.floor,p.z);
    p.screen = null;
    p.marker.hidden = true;
    if (head.depth<=.04 || head.y>h || (foot.depth>0 && foot.y<0)) continue;
    const distance = Math.hypot(p.x-player.x,p.z-player.z);
    const size = Math.max(24,Math.min(.22*h,.135*h/distance));
    if (head.x < -size || head.x > w+size) continue;
    p.screen = { x:head.x, y:head.y, bottom:foot.depth>0?foot.y:h, size, distance };
    if (head.x>12 && head.x<w-12 && head.y>94 && head.y<h-45) {
      p.marker.hidden = false;
      p.marker.style.transform = 'translate('+head.x+'px,'+head.y+'px)';
    }
    const score = distance + Math.abs(head.x/w-.5)*2.6;
    if (distance<3.35 && score<best) {
      best = score;
      target = p;
    }
  }
  $('#prompt').hidden = !target;
  if(target) $('#who').textContent = target.name;
  game.draw(scene,camera,shop.art,actors);
}

function angle(delta) { return Math.atan2(Math.sin(delta), Math.cos(delta)); }

// A conversation changes framing only. The player's position and bearing are preserved.
function cameraAt(now) {
  if (!transition) return player;
  const { from, to, start } = transition;
  const t = reduced.matches ? 1 : clamp((now-start)/380,0,1);
  const k = t*t*(3-2*t);
  const cam = {};
  for (const key in player) cam[key] = from[key]+k*(to[key]-from[key]);
  cam.yaw = from.yaw+k*angle(to.yaw-from.yaw);
  if (t>=1 && !speaker) transition = null;
  dirty = t<1;
  return cam;
}

function tick(now) {
  const dt = Math.min(.05,(now-(last??now))/1000);
  last = now;
  if (!speaker && !menu.open && !transition) move(dt);
  if (dirty) {
    dirty = false;
    const w=canvas.clientWidth, h=canvas.clientHeight;
    const scale=Math.min(1.75,window.devicePixelRatio);
    const width=Math.round(w*scale), height=Math.round(h*scale);
    if (canvas.width!==width || canvas.height!==height) {
      canvas.width=width;
      canvas.height=height;
    }
    if (w && h) stage(view(cameraAt(now),w,h),w,h);
  }
  requestAnimationFrame(tick);
}

function focus(person) {
  // Approach the nearer face of the fixed two-sided panel, even from the side.
  const dx=person.x-player.x, dz=person.z-player.z;
  const back=dx*Math.sin(person.angle)+dz*Math.cos(person.angle)<0;
  const yaw=person.angle+(back ? Math.PI : 0);
  const distance=Math.min(1.48,Math.hypot(dx,dz));
  return {
    x:person.x-Math.sin(yaw)*distance, z:person.z-Math.cos(yaw)*distance,
    y:person.h*.71+person.floor, yaw, pitch:0,
    zoom:1.19*distance*canvas.clientHeight/(person.h*focalLength(canvas.clientWidth,canvas.clientHeight))
  };
}

function talk(person) {
  if (!person || speaker || menu.open || transition) return;
  stop();
  speaker = person;
  line = 0;
  transition = { from:player, to:focus(person), start:performance.now() };
  $('#hud').hidden = true;
  conversation.hidden = false;
  $('#dialogue strong').textContent = person.name;
  showLine();
}
function showLine() {
  $('#line').textContent = speaker.lines[line];
  $('#next').textContent = line===speaker.lines.length-1 ? '会話を終える　×' : '次へ　▸';
  dirty = true;
}
function advance(close=false) {
  if (!speaker) return;
  if (!close && ++line<speaker.lines.length) return showLine();
  const now=performance.now();
  transition = { from:cameraAt(now), to:player, start:now };
  speaker = null;
  conversation.hidden = true;
  $('#hud').hidden = false;
  dirty = true;
}

function stop() {
  keys.clear();
  pad.pointer = null;
  pad.x = pad.z = 0;
  $('#stick span').style.transform = '';
  tapped = false;
  drag = null;
}
function panel(places) {
  stop();
  $('h1').textContent = places?'店を移る':'操作方法';
  $('nav').hidden = !places;
  $('section').hidden = places;
  menu.showModal();
}
$('#help').onclick = () => panel(false);
$('#place').onclick = () => panel(true);
$('#reset').onclick = () => { menu.close(); enter(shop); };
function panorama(on) {
  stop();
  scenery=on;
  $('#hud').hidden=on;
  $('#returnHint').hidden=!on;
  dirty=true;
}
// Some touch browsers suppress the click immediately after a drag.
panoramaButton.onpointerup = event => {
  if (event.pointerType==='touch') panorama(true);
};
panoramaButton.onclick = () => panorama(true);
$('#close').onclick = () => menu.close();
$('#talk').onclick = () => talk(target);
conversation.onclick = () => advance();

function steer(event) {
  if (event.pointerId!==pad.pointer) return;
  const rect=stick.getBoundingClientRect();
  const x=(event.clientX-rect.left-rect.width/2)/(rect.width*.32);
  const z=(rect.top+rect.height/2-event.clientY)/(rect.height*.32);
  const length=Math.max(1,Math.hypot(x,z));
  pad.x=x/length;
  pad.z=z/length;
  $('#stick span').style.transform='translate('+pad.x*70+'%,'+(-pad.z*70)+'%)';
}
stick.onpointerdown = event => {
  if (pad.pointer!=null) return;
  stick.setPointerCapture(event.pointerId);
  pad.pointer=event.pointerId;
  steer(event);
};
stick.onpointermove=steer;
stick.onlostpointercapture = event => {
  if (event.pointerId!==pad.pointer) return;
  pad.pointer=null;
  pad.x=pad.z=0;
  $('#stick span').style.transform='';
};

canvas.onpointerdown = event => {
  if (drag || !shop || transition || event.button!==0) return;
  tapped=false;
  canvas.setPointerCapture(event.pointerId);
  drag = { id:event.pointerId, x:event.clientX, y:event.clientY, yaw:player.yaw, pitch:player.pitch };
};
canvas.onpointermove = event => {
  if (drag?.id!==event.pointerId) return;
  const dx=event.clientX-drag.x, dy=event.clientY-drag.y;
  if (!drag.moved && Math.hypot(dx,dy)<6) return;
  drag.moved=true;
  player.yaw=drag.yaw-dx*1.64/canvas.clientWidth;
  player.pitch=clamp(drag.pitch-dy*1.42/canvas.clientHeight,-.83,.91);
  dirty=true;
};
canvas.onpointerup = event => {
  tapped = drag?.id===event.pointerId && !drag.moved;
  if (tapped && scenery) panorama(false);
};
// On touch screens the click after pointerup can otherwise advance a newly opened line.
canvas.onclick = event => {
  if (!tapped) return;
  tapped=false;
  const {left,top}=canvas.getBoundingClientRect();
  const hits=shop.people.filter(({screen:p}) => p && Math.abs(event.clientX-left-p.x)<p.size &&
    event.clientY-top>=p.y && event.clientY-top<=p.bottom);
  talk(hits.sort((a,b)=>a.screen.distance-b.screen.distance)[0]);
};
canvas.onlostpointercapture = event => { if (drag?.id===event.pointerId) drag=null; };

addEventListener('keydown', event => {
  if (menu.open || !shop || event.altKey || event.ctrlKey || event.metaKey) return;
  const key=event.code;
  if (['Enter','Space','KeyE','Escape'].includes(key)) {
    if (['Enter','Space'].includes(key) && event.target.closest('button') && !speaker) return;
    event.preventDefault();
    if (event.repeat) return;
    if (scenery) return panorama(false);
    if (speaker) advance(key==='Escape');
    else if (key!=='Escape') talk(target);
  } else if (!speaker && ['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(key)) {
    event.preventDefault();
    keys.add(key);
  }
});
addEventListener('keyup', event => keys.delete(event.code));
addEventListener('blur',stop);
addEventListener('resize',() => { dirty=true; });
canvas.addEventListener('webglcontextrestored',() => {
  game=renderer(canvas);
  if (scene) game.load(scene,shop);
  dirty=true;
});
canvas.addEventListener('webglcontextlost',e => e.preventDefault());
start().catch(error => {
  console.error(error);
  $('#status').textContent=error.message.includes('WebGL') ? error.message : '店内を読み込めませんでした。ページを再読み込みしてください。';
});
