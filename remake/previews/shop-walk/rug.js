// Individual, unobstructed pieces of the shop paintings mapped onto the floor.
// The drawing coordinates follow the 3.14 × 4.05 m rug; WebGL gets a square mip chain.
export function rug(mint, art) {
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=1024;
  const g=canvas.getContext('2d',{alpha:false});
  const w=1024, h=1320, rim=mint ? 83 : 142;
  g.scale(1,w/h);
  g.fillStyle=mint ? '#9aa88c' : '#ab6046';
  g.fillRect(0,0,w,h);

  // Each patch starts at (x,y). The two edge vectors follow the perspective
  // in the reference so that the rug's weave and stripes straighten out here.
  function patch([x,y,ux,uy,vx,vy],width,height) {
    g.save();
    g.beginPath();
    g.rect(0,0,width,height);
    g.clip();
    g.scale(width,height);
    g.setTransform(g.getTransform().multiply(new DOMMatrix([ux,uy,vx,vy,x,y]).inverse()));
    if(art) g.drawImage(art,0,0);
    g.restore();
  }

  // Mirror adjacent pieces to continue the small floral knots across the field.
  const field=mint ? [1340,809,186,6,-3,32] : [963,682,112,2,13,46];
  const cols=mint ? 3 : 5, rows=mint ? 7 : 6;
  const dx=w/cols, dy=h/rows;
  g.globalAlpha=mint ? .41 : .88;
  for(let j=0;j<rows;j++) for(let i=0;i<cols;i++) {
    g.save();
    g.translate((i+i%2)*dx,(j+j%2)*dy);
    g.scale(i%2?-1:1,j%2?-1:1);
    patch(field,dx,dy);
    g.restore();
  }
  // Thin overstitched vine and rosettes keep the knots legible at close range.
  const dark=mint ? '#758973' : '#424d44';
  const light=mint ? '#f6d798' : '#e4ad65';
  const rose=mint ? '#df9286' : '#ba4f36';
  const flower=new Path2D();
  for(let i=0;i<8;i++) {
    const a=i*Math.PI/4;
    flower.moveTo(16*Math.cos(a),16*Math.sin(a));
    flower.ellipse(8*Math.cos(a),8*Math.sin(a),8,3.7,a,0,Math.PI*2);
  }
  const vine=new Path2D('M0 0 Q20 -20 40 0 T80 0 M0 0 Q20 20 40 0 T80 0');
  const leaf=new Path2D('M8 -8 Q18 -23 31 -8 Q17 -2 8 -8 M49 8 Q63 21 73 8 Q62 3 49 8');
  function stitch(color) {
    g.lineWidth=1.5;
    g.strokeStyle=light;
    g.stroke(vine);
    g.fillStyle=dark;
    g.fill(leaf);
    g.fillStyle=color;
    g.fill(flower);
    g.strokeStyle=dark;
    g.stroke(flower);
    g.fillStyle=light;
    g.fillRect(-3,-3,6,6);
  }
  g.save();
  g.globalAlpha=mint ? .21 : .32;
  g.beginPath();
  g.rect(rim,rim,w-2*rim,h-2*rim);
  g.clip();
  for(let j=0;j<13;j++) for(let i=0;i<10;i++) {
    g.save();
    g.translate(78+i*96+48*(j%2),84+j*96);
    g.rotate((i+j)%2 ? Math.PI/4 : -Math.PI/4);
    g.scale(1.7,1.7);
    stitch((j+i)%3 ? rose : light);
    g.restore();
  }
  g.restore();
  // The original front border (back border in PEPPERMINT) contains the woven
  // bands, trailing flowers and narrow outer hem. Mitre it at each corner.
  const hem=mint ? [1334,772,188,9,-5,16] : [823,733,273,6,7,50];
  function edge(x,y,a,length) {
    g.save();
    g.translate(x,y);
    g.rotate(a);
    g.beginPath();
    g.moveTo(0,0);
    g.lineTo(length,0);
    g.lineTo(length-rim,rim);
    g.lineTo(rim,rim);
    g.clip();
    const count=mint ? 4 : 2;
    const step=length/count;
    g.globalAlpha=mint ? .79 : .96;
    for(let i=0;i<count;i++) {
      g.save();
      g.translate((i+i%2)*step,mint ? 0 : rim);
      g.scale(i%2?-1:1,mint ? 1 : -1);
      patch(hem,step,rim);
      g.restore();
    }
    const n=Math.round(length/62), cell=length/n;
    g.globalAlpha=mint ? .56 : .38;
    g.translate(0,rim*.53);
    g.scale(cell/80,cell/80);
    for(let i=0;i<n;i++) {
      stitch(i%2 ? light : rose);
      g.translate(80,0);
    }
    g.restore();
  }
  edge(0,0,0,w);
  edge(w,0,Math.PI/2,h);
  edge(w,h,Math.PI,w);
  edge(0,h,-Math.PI/2,h);

  for (const pad of [3,9,rim-9,rim-3]) {
    g.strokeStyle=pad===9||pad===rim-9 ? light : dark;
    g.lineWidth=2.5;
    g.globalAlpha=.65;
    g.strokeRect(pad,pad,w-2*pad,h-2*pad);
  }
  // Tiny flecks of uneven yarn and low-frequency patches of wear.
  const tile=document.createElement('canvas');
  tile.width=tile.height=128;
  const c=tile.getContext('2d');
  const noise=c.createImageData(128,128);
  let seed=783;
  for(let i=0;i<noise.data.length;i+=4) {
    seed=(Math.imul(seed,1664525)+1013904223)|0;
    const value=(seed>>>24)*.8 + (i&512 ? 51 : 0);
    noise.data[i]=noise.data[i+1]=noise.data[i+2]=value;
    noise.data[i+3]=255;
  }
  c.putImageData(noise,0,0);
  g.fillStyle=g.createPattern(tile,'repeat');
  for(const [sx,sy,opacity] of [[1,1,.14],[9,4,.056],[30,14,.034]]) {
    g.setTransform(sx,0,0,sy,0,0);
    g.globalAlpha=opacity;
    g.fillRect(0,0,w/sx,w/sy);
  }
  g.resetTransform();
  g.globalAlpha=1;
  return canvas;
}
