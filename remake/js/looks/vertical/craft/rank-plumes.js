// 第13案の煙。112×83.5 のランク枠に、昇格時だけ光の筋を一度走らせる。
const plumesByGrade = {
  B: [
    {curve: [46,74, -17,64, 15,32, 52,16], width: 3.2},
    {curve: [16,53, 1,45, 19,27, 40,24], width: 1.2}
  ],
  A: [
    {curve: [36,79, -15,65, 9,10, 70,9], width: 4.7},
    {curve: [84,74, 121,58, 103,13, 67,4], width: 3.5},
    {curve: [18,58, 1,35, 27,18, 45,20], width: 1.5},
    {curve: [99,44, 110,30, 95,18, 90,16], width: 1.3}
  ]
};

export function drawRankPlumes(ctx, grade, dt) {
  const plumes = plumesByGrade[grade];
  if (!plumes) return;
  const a = grade === "A";
  const elapsed = Math.max(0, Math.min(1000, dt));
  const t = elapsed / (a ? 920 : 680);
  const entry = Math.min(1, t * 7);
  const burst = t < 1 ? Math.sin(Math.PI * t) ** 2 : 0;
  const hue = a ? '171,89,255' : '91,126,255';
  const light = a ? '235,203,255' : '192,225,255';
  const rgba = (rgb, opacity) => 'rgba(' + rgb + ',' + opacity + ')';
  ctx.save();
  ctx.beginPath();
  ctx.rect(0,0,112,83.5);
  ctx.clip();
  ctx.globalCompositeOperation = 'screen';
  ctx.globalAlpha *= entry;

  // Soft lobes sit under the letter on the sides that develop a plume.
  const clouds = a ? [[23,42,30,40],[85,32,26,36]] : [[22,49,24,32]];
  for (const [x,y,w,h] of clouds) {
    ctx.save();
    ctx.translate(x,y);
    ctx.scale(w,h);
    const mist = ctx.createRadialGradient(0,0,0,0,0,1);
    mist.addColorStop(0, rgba(hue, (a ? .42 : .30) + burst * .20));
    mist.addColorStop(.56, rgba(hue,.12 + burst * .06));
    mist.addColorStop(1, rgba(hue,0));
    ctx.fillStyle = mist;
    ctx.fillRect(-1,-1,2,2);
    ctx.restore();
  }

  // Trace tapered ribbons along the edge of the existing smoke. The brighter
  // part races ahead of the settled plume once on promotion.
  for (const [index, plume] of plumes.entries()) {
    const [x0,y0,x1,y1,x2,y2,x3,y3] = plume.curve;
    const moving = Math.max(0, Math.min(1, (t - index * .055) * 1.48));
    const end = 1 - (1-moving)**2;
    if (end <= 0) continue;
    const stops = 32;
    const left = [], right = [];
    for (let j=0; j<=stops; j++) {
      const s=end*j/stops, u=1-s;
      const x=u**3*x0+3*u*u*s*x1+3*u*s*s*x2+s**3*x3;
      const y=u**3*y0+3*u*u*s*y1+3*u*s*s*y2+s**3*y3;
      const dx=u*u*(x1-x0)+2*u*s*(x2-x1)+s*s*(x3-x2);
      const dy=u*u*(y1-y0)+2*u*s*(y2-y1)+s*s*(y3-y2);
      const width=plume.width*Math.sin(Math.PI*j/stops)**1.25*(.83+.30*burst);
      const normal=width/(2*Math.hypot(dx,dy));
      left.push([x-dy*normal,y+dx*normal]);
      right.push([x+dy*normal,y-dx*normal]);
    }
    const tint=ctx.createLinearGradient(x0,y0,x3,y3);
    tint.addColorStop(0,rgba(hue,0));
    tint.addColorStop(.24,rgba(hue,.36));
    tint.addColorStop(.55,rgba(hue,.55+burst*.27));
    tint.addColorStop(.77,rgba(light,.49+burst*.32));
    tint.addColorStop(1,rgba(hue,0));
    ctx.fillStyle=tint;
    ctx.beginPath();
    ctx.moveTo(...left[0]);
    for (const p of left) ctx.lineTo(...p);
    for (let j=stops;j>=0;j--) ctx.lineTo(...right[j]);
    ctx.closePath();
    ctx.fill();
    if (burst > 0 && index<2) {
      const crest=Math.min(stops,Math.round((.24+.75*end)*stops));
      ctx.beginPath();
      ctx.moveTo(...left[Math.max(0,crest-7)]);
      for (let j=Math.max(0,crest-6);j<=crest;j++) ctx.lineTo(...left[j]);
      ctx.strokeStyle=rgba(light,burst*.85);
      ctx.lineWidth=a?1.15:.86;
      ctx.stroke();
    }
  }
  ctx.restore();
}
