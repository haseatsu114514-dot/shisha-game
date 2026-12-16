// Tapered ribbons, impact stars and air streaks, all in portrait stage units.
const tau = Math.PI*2;
function shard(c, x,y, endX,endY, w,h) {
  c.beginPath();
  c.moveTo(x,y);
  c.lineTo(endX-w,endY-h);
  c.lineTo(endX+w,endY+h);
  c.fill();
}
function star(c,x,y,size) {
  c.beginPath();
  c.moveTo(x-size,y);
  c.lineTo(x-size*.16,y-size*.18);
  c.lineTo(x,y-size*1.55);
  c.lineTo(x+size*.16,y-size*.18);
  c.lineTo(x+size,y);
  c.lineTo(x+size*.16,y+size*.18);
  c.lineTo(x,y+size*1.55);
  c.lineTo(x-size*.16,y+size*.18);
  c.fill();
}

// The two halves of each arc are drawn on opposite sides of the rider.
export function whirl(c, r, back, tint) {
  const phase = r.rot*tau;
  c.save();
  c.translate(0,-50);
  c.scale(r.spinDir < 0 ? -1 : 1,1);
  c.rotate(-.26+.18*Math.sin(phase));
  c.beginPath();
  c.rect(-220,back ? -100 : 0,440,100);
  c.clip();
  const turns = Math.abs(r.rot);
  const alpha = Math.min(1, turns*5, r.air*5);
  c.globalAlpha *= alpha;
  for (let i=0; i<3; i++) {
    const head = turns*6.28+i*tau/3;
    const radius = (i === 0 ? 114 : i === 1 ? 102 : 91) + Math.sin(phase)*7;
    const size = 1 + .088*Math.sin(head);
    c.save();
    c.scale(radius*size, 34*size);
    c.fillStyle = i===1 ? tint : i===2 ? "#ffb524" : "#fffbea";
    c.beginPath();
    c.arc(0,0,1,head-2.65,head);
    c.arc(.13*Math.cos(head-2.65),.13*Math.sin(head-2.65),.87,head,head-2.65,true);
    c.fill();
    c.restore();
    const x = Math.cos(head)*radius*size, y = Math.sin(head)*34*size;
    c.fillStyle = "#fffdea";
    star(c,x,y,7+3*Math.sin(phase));
  }
  c.restore();
}

// Low arcs of kicked sand give way to a pair of long hot tails at full speed.
export function jet(c,time,bend,tint,lift) {
  c.save();
  c.translate(0,6);
  c.transform(1,0,-bend*.19,1,0,0);
  if (lift) c.scale(.7,.47);
  for (const sign of [-1,1]) {
    c.save();
    c.scale(sign,1);
    for (let i=0; i<3; i++) {
      const length = (225+Math.sin(time*32+i+sign)*36)*(1-i*.18);
      const k = 1-i*.24;
      c.fillStyle = [tint,"#ffcd16","#ffffce"][i];
      c.beginPath();
      c.moveTo(1,1);
      c.quadraticCurveTo(67*k,18,119*k,50);
      c.lineTo(86*k,42);
      c.quadraticCurveTo(183*k,103,215*k,length);
      c.lineTo(120*k,112);
      c.lineTo(136*k,164);
      c.quadraticCurveTo(61*k,65,1,1);
      c.fill();
      c.fillStyle = "#fff";
      shard(c,3,2,93*k,88,9,-6);
    }
    for (let i=0; i<12; i++) {
      const t = (time*3.4+i*.3925)%1;
      const x = t*(70+12*i);
      const y = t*(229-i*17);
      c.fillStyle = i%2 ? "#fffec1" : "#ffde18";
      shard(c,x*.62,y*.62,x,y,3,-4);
    }
    c.restore();
  }
  c.restore();
}

export function burst(c, t, tint) {
  const amount = 1-t;
  c.save();
  c.globalAlpha *= t;
  for(let i=0;i<22;i++) {
    const angle = i*2.4;
    const dx = Math.cos(angle), dy = Math.sin(angle)*.67;
    const radius = amount*(111+(i%5)*30);
    const x = dx*radius, y = dy*radius;
    c.fillStyle = i%2 ? "#ffda14" : tint;
    shard(c,x,y,x*.45,y*.45,dy*t*17,-dx*t*17);
    c.fillStyle = "#fffde2";
    if (i%3) star(c,x,y,12*t);
    else shard(c,x*1.18,y*1.18,x*.6,y*.6,dy*t*9,-dx*t*9);
  }
  c.restore();
}

export function speedLines(c, g, sky, h, rush, shock) {
  const strength = Math.min(1,g.speed/105 + (g.inFlow ? .23 : 0) + rush*.58 + shock*.49);
  const focus = sky + (g.airKind === "big" ? h*.19 : 0);
  const speed = g.z*.058;
  c.save();
  c.globalAlpha = strength*.9;
  const count = Math.ceil(16 + strength*47);
  for (let i=0; i<count; i++) {
    const phase = (i*.763+speed)%1;
    const scale = .38 + (1-strength)*.42 + phase*.82;
    const dx = (i%2 ? -1 : 1)*(200+i%4*13);
    const dy = ((i*.271)%1)*h*1.5 - focus - 60;
    const x = 195 + dx*scale, y = focus + dy*scale;
    c.fillStyle = !rush || i%4 ? "#fffce7" : "#ffe023";
    const end = scale + .18 + strength*.32;
    const weight = (2+i%6)*strength;
    shard(c,x,y,195+dx*end,focus+dy*end,-dy/400*weight,dx/230*weight);
  }
  c.restore();
}
