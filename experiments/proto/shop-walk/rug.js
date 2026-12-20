// One quarter of the woven field, mirrored like a knotted medallion rug.
export function rug(mint) {
  const tile = document.createElement('canvas');
  tile.width = 512;
  tile.height = 1024;
  const g = tile.getContext('2d', {alpha:false,willReadFrequently:true});
  const [ground, deep, stem, gold, rose, ivory] = mint
    ? ['#aebca8', '#6f9489', '#819879', '#daba92', '#d28d81', '#f4ddbd']
    : ['#9a4433', '#3d4141', '#737552', '#ca9059', '#b75e40', '#dbb888'];
  const leaf = new Path2D('M0 0 Q-16 -11 -9 -22 L-6 -20 Q-11 -26 0 -39 Q11 -26 6 -20 L9 -22 Q16 -11 0 0');
  const sprig = new Path2D('M0 0 C36 -19 4 -82 45 -94 C76 -102 75 -65 55 -77 M22 -50 Q-27 -55 4 -91');
  const petal = new Path2D(mint ? 'M0 2 C-23 -14 -3 -30 0 -20 C3 -30 23 -14 0 2' : 'M0 2 C-8 -3 -12 -13 -7 -17 L-4 -17 L0 -24 L4 -17 L7 -17 C12 -13 8 -3 0 2');
  const petals = [new Path2D(),new Path2D()];
  for (let i=0; i<8; i++) petals[i%2].addPath(petal,new DOMMatrix().rotate(i*45));
  const center = new Path2D();
  center.arc(0,0,9,0,2*Math.PI);
  function paint(path, fill, edge=deep, width=1.6, ctx=g) {
    if (fill) { ctx.fillStyle=fill; ctx.fill(path); }
    ctx.strokeStyle=edge;
    ctx.lineWidth=width;
    ctx.stroke(path);
  }
  function stamp(x,y,angle,scale,draw) {
    g.save();
    g.translate(x,y);
    g.rotate(angle);
    g.scale(scale,scale);
    draw();
    g.restore();
  }
  // Reuse stamped flowers along the border and around the scrolls.
  const roses = new Map();
  for(const color of [ivory, rose]) {
    const bloom=document.createElement('canvas');
    bloom.width=bloom.height=112;
    roses.set(color,bloom);
    const c=bloom.getContext('2d',{willReadFrequently:true});
    c.setTransform(2,0,0,2,56,56);
    paint(petals[1],gold,deep,1.6,c);
    paint(petals[0],color,deep,1.6,c);
    paint(center,deep,ivory,2,c);
    c.fillStyle=rose;
    c.fillRect(-4,-4,8,8);
  }
  function flower(x,y,r,color) {
    const radius=r*56/48;
    g.drawImage(roses.get(color),x-radius,y-radius,radius*2,radius*2);
  }
  function branch(x,y,angle,s) {
    stamp(x,y,angle,s,()=>{
      paint(sprig,null,ivory,3);
      for(const [dx,dy,a] of [[13,-20,-1],[20,-43,1],[26,-77,-.5],[0,-64,-.9]]) {
        stamp(dx,dy,a,.77,()=>paint(leaf,stem,gold,2));
      }
      flower(4,-91,14,rose);
      flower(56,-77,11,ivory);
    });
  }
  function border(length,count) {
    const step=length/count;
    for(let i=0;i<count;i++) {
      stamp(0,step*i,Math.PI/2,step/100,()=>{
        paint(new Path2D('M0 0 Q25 -41 50 0 T100 0'),null,gold,2);
        stamp(24,-20,1.6,.72,()=>paint(leaf,stem,ivory));
        stamp(76,20,-1.55,.72,()=>paint(leaf,stem,ivory));
        flower(50,0,14,ivory);
        flower(0,0,24,rose);
      });
    }
  }

  for (const [pad,fill] of [[0,deep],[7,gold],[12,ground],[27,ivory],[31,deep],
    [96,gold],[101,deep],[105,ivory],[118,rose],[122,deep],[127,ground]]) {
    g.fillStyle=fill;
    g.fillRect(0,0,512-pad,1024-pad);
  }
  function quarter() {
    stamp(448,0,0,1,()=>border(960,9));
    stamp(0,960,-Math.PI/2,1,()=>border(448,4));
    flower(448,960,29,ivory);
    for(const [pad,color] of [[19,ivory],[111,deep]]) {
      g.setLineDash([5,8]);
      g.strokeStyle=color;
      g.lineWidth=5;
      g.strokeRect(-512+pad,-1024+pad,1024-pad*2,2048-pad*2);
      g.setLineDash([]);
    }
    g.beginPath();
    g.rect(0,0,385,897);
    g.clip();
    // Flower sprays between the corner spandrels and central stepped cartouche.
    for(let j=0;j<6;j++) for(let i=0;i<3;i++) {
      const alternate=(i+j)%2;
      const cx=i*126+57, cy=j*142+87;
      branch(cx,cy,alternate ? .47 : 3.59,1.09);
      flower(cx,cy,alternate ? 21 : 16,alternate ? rose : ivory);
    }
    const medallion = new Path2D(mint
      ? 'M-5 -6 H283 Q303 86 237 98 Q285 237 126 244 Q137 327 70 347 Q81 430 -5 468'
      : 'M-5 -6 H319 L277 40 Q308 112 241 135 L257 166 L222 174 Q204 258 129 267 L142 304 L104 306 Q129 378 56 411 L71 438 L36 448 L0 561 H-5');
    const motif = () => {
      for (const [r,color,line] of [[1,deep,ivory],[.965,rose,gold],[.94,deep,ivory],[.89,deep,gold]]) {
        stamp(0,0,0,r,()=>paint(medallion,color,line,3));
      }
      for(const [cx,cy,a,s] of [[217,55,-1,1],[80,302,.1,1.16],[83,160,1.65,1.2],[9,225,2.85,.98]]) {
        branch(cx,cy,a,s);
        flower(cx,cy,24,rose);
      }
      flower(0,395,32,ivory);
      flower(163,60,19,rose);
      flower(51,90,20,ivory);
      for(let i=0;i<4;i++) stamp(0,0,Math.PI*.5+i*.39,3.8,()=>paint(leaf,stem,gold,.9));
      flower(0,0,106,ivory);
      flower(0,0,66,rose);
      flower(0,0,30,ivory);
    };
    motif();
    stamp(385,897,Math.PI,.68,motif);
  }

  quarter();

  const canvas = document.createElement('canvas');
  canvas.width=1024;
  canvas.height=2048;
  const out=canvas.getContext('2d',{alpha:false});

  for (const x of [-1,1]) for (const y of [-1,1]) {
    out.setTransform(x,0,0,y,512,1024);
    out.drawImage(tile,0,0);
  }
  out.resetTransform();
  // Fine pile and low-frequency, uneven dye over the mirrored field.
  const noise=g.createImageData(128,128);
  let seed=783;
  for(let i=0;i<noise.data.length;i+=4) {
    seed = (Math.imul(seed,1664525)+1013904223)|0;
    const value=(seed>>>24)*.8 + (i&512 ? 51 : 0);
    noise.data[i]=noise.data[i+1]=noise.data[i+2]=value;
    noise.data[i+3]=255;
  }
  tile.width=tile.height=128;
  g.putImageData(noise,0,0);
  out.fillStyle=out.createPattern(tile,'repeat');
  for (const [w,h,opacity] of [[1,1,.196],[9,4,.094],[30,14,.065]]) {
    out.setTransform(w,0,0,h,0,0);
    out.globalAlpha=opacity;
    out.fillRect(0,0,1024/w,2048/h);
  }
  out.resetTransform();
  out.globalAlpha=1;
  return canvas;
}
