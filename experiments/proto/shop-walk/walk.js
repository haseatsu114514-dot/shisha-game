import { renderer, view } from './scene.js';
import { shops, shopInterior } from './shops.js';
import { painting } from './painting.js';
import { inkRenderer } from './ink.js';

const $ = selector => document.querySelector(selector);
const canvas = $('canvas'), menu = $('dialog'), stick = $('#stick');
const conversation = $('#conversation');
const clamp = (v,min,max) => Math.min(max,Math.max(min,v));
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const entrance = { x:0, y:1.36, z:.85, yaw:0, pitch:.15, zoom:1 };
const player = { ...entrance };
const keys = new Set();
const pad = { x:0, z:0 };
const panoramaButton = $('#panorama');
let ink, model, painted=true, scenery=false;
let game, shop, scene, people, pipe, photo, speaker, line, target, drag, transition, last;
let dirty = true, tapped = false;

async function image(path) {
  const img = new Image();
  img.src = '../../../remake/img/' + path + '.webp';
  await img.decode();
  return img;
}

async function start() {
  [pipe,photo] = await Promise.all([image('ui/scene_props/shisha_home_tabletop'),image('backgrounds/photo/bg_tonari_inside_night')]);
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
  game = painted ? (ink ??= inkRenderer(canvas)) : (model ??= renderer(canvas));
  scene = painted ? painting(shop) : shopInterior(shop,pipe);
  people = scene.people ?? shop.people;
  document.body.classList.toggle('painted',painted);
  $('#style').textContent=painted ? '前の3D版で歩く' : '背景絵の中を歩く';
  panoramaButton.hidden=!painted;
  game.load(scene,shop.id,photo);
  document.body.style.setProperty('--painting','url("' + shop.art.src + '")');
  $('#name').textContent = shop.name;
  [...$('nav').children].forEach((button,i) => {
    if (shops[i] === shop) button.setAttribute('aria-current','location');
    else button.removeAttribute('aria-current');
  });
  $('#markers').replaceChildren();
  for (const person of people) {
    const marker = document.createElement('button');
    marker.setAttribute('aria-label',person.name + 'と話す');
    marker.innerHTML = '<span></span>';
    marker.onclick = () => talk(person);
    $('#markers').append(marker);
    person.marker = marker;
  }
  Object.assign(player,scene.home ?? entrance);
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
  if(painted) {
    const step=dt*1.34/Math.max(1,Math.hypot(x,z));
    player.x=clamp(player.x+x*step,-.86,.86);
    player.z=clamp(player.z+z*step,0,2.5);
    player.yaw+=turn*dt*.72;
    dirty=true;
    return;
  }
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
  for (const p of people) {
    // Keep the selected speaker clear even when another cutout is in front.
    if (scenery || (speaker && p !== speaker)) continue;
    const pose = speaker && line===1 ? 1 : 0;
    const [cx,top,bottom] = p.crop[pose];
    actors.push({ x:p.x, z:p.z, h:p.h, stance:p.stance, w:896*p.h/(bottom-top), center:cx/896,
      top:top/1200, bottom:bottom/1200, image:p.poses[pose], person:true });
    const head = camera.project(p.x,p.h,p.z);
    const foot = camera.project(p.x,0,p.z);
    p.screen = null;
    p.marker.hidden = true;
    if (head.depth<=.04 || head.y>h || (foot.depth>0 && foot.y<0)) continue;
    // Normalise reach and hit area for the longer aisle in the painted view.
    const distance = Math.hypot(p.x-player.x,p.z-player.z)/(painted ? 2 : 1);
    const size = Math.max(24,Math.min(.22*h,.135*h/distance));
    if (head.x < -size || head.x > w+size) continue;
    p.screen = { x:head.x, y:head.y, bottom:foot.depth>0?foot.y:h, size, distance };
    if (head.x>12 && head.x<w-12 && head.y>94 && head.y<h-45) {
      p.marker.hidden = false;
      p.marker.style.transform = 'translate('+head.x+'px,'+head.y+'px)';
    }
    const score = distance + Math.abs(head.x/w-.5)*2.6;
    if (distance<2.95 && score<best) {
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
    const scale=Math.min(2,window.devicePixelRatio);
    const width=Math.round(w*scale), height=Math.round(h*scale);
    if (canvas.width!==width || canvas.height!==height) {
      canvas.width=width;
      canvas.height=height;
    }
    if (w && h) {
      const pose=cameraAt(now);
      const camera=painted ? scene.camera(pose,w,h) : view(pose,w,h);
      if(painted && pose===player) {
        player.yaw=camera.yaw;
        player.pitch=camera.pitch;
      }
      stage(camera,w,h);
    }
  }
  requestAnimationFrame(tick);
}

function focus(person) {
  if(painted) return scene.focus(player,person);
  const dx = person.x-player.x, dz = person.z-player.z;
  const yaw = Math.atan2(dx,dz);
  const distance = Math.min(1.48,Math.hypot(dx,dz));
  return {
    x:person.x-Math.sin(yaw)*distance, z:person.z-Math.cos(yaw)*distance,
    y:person.h*.71, yaw, pitch:0,
    zoom:1.19*distance/(person.h*Math.max(.535,.93*canvas.clientWidth/canvas.clientHeight))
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
$('#style').onclick = () => { menu.close(); painted=!painted; enter(shop); };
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
  player.yaw=drag.yaw-dx*(painted ? .89 : 2.65)/canvas.clientWidth;
  player.pitch=clamp(drag.pitch-dy*(painted ? .76 : 1.94)/canvas.clientHeight,-.83,.91);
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
  const hits=people.filter(({screen:p}) => p && Math.abs(event.clientX-left-p.x)<p.size &&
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
  ink=model=null;
  game=painted ? (ink=inkRenderer(canvas)) : (model=renderer(canvas));
  game.load(scene,shop.id,photo);
  dirty=true;
});
canvas.addEventListener('webglcontextlost',e => e.preventDefault());
start().catch(error => {
  console.error(error);
  $('#status').textContent=error.message.includes('WebGL') ? error.message : '店内を読み込めませんでした。ページを再読み込みしてください。';
});
