// Fractional coverage on staircase edges. Alpha is treated independently of the
// matte colour. Limit highlight attenuation to small bright flecks within a region.
const sat=x=>Math.max(0,Math.min(x,1))
const byte=x=>Math.max(0,Math.min(255,Math.round(x)))
module.exports=function edges(src,w,h,key,dense=false,eyes){
 const human='hi'.includes(key),bg=key==='bg'
 const out=Buffer.from(src),luma=new Float32Array(w*h)
 for(let i=0;i<w*h;i++)luma[i]=.2126*src[i*4]+.7152*src[i*4+1]+.0722*src[i*4+2]
 const dirs=[-w-1,-w,-w+1,-1,0,1,w-1,w,w+1]
 const weights=[1,3,1,3,9,3,1,3,1]
 for(let y=2;y<h-2;y++) for(let x=2;x<w-2;x++){
  const i=y*w+x,p=i*4,alpha=src[p+3],L=luma[i]
  let R=0,G=0,B=0,W=0,rough=0
  for(let d=0;d<9;d++){
   const q=i+dirs[d],j=q*4,a=src[j+3]*weights[d]
   W+=a;R+=a*src[j];G+=a*src[j+1];B+=a*src[j+2]
   rough+=Math.abs(luma[q]-L)*a
  }
  if(W===0||alpha===255&&W===6375&&rough===0)continue
  const eye=eyes?Math.abs(x-eyes.x)<eyes.rx && Math.abs(y-eyes.y)<eyes.ry:key==='h'?x>326&&x<401&&y>121&&y<157:
            key==='i'?x>66&&x<165&&y>100&&y<146:
            key==='m'?x>249&&x<387&&y>150&&y<226:
            key==='j'&&x>72&&x<183&&y>116&&y<174
  // Track steps on diagonals without softening every straight border.
  const X=(x,y)=>{const t=i+x+y*w;return src[t*4+3]?luma[t]:L}
  const gx=Math.abs(X(1,-1)+2*X(1,0)+X(1,1)-X(-1,-1)-2*X(-1,0)-X(-1,1))
  const gy=Math.abs(X(-1,1)+2*X(0,1)+X(1,1)-X(-1,-1)-2*X(0,-1)-X(1,-1))
  const diag=2*Math.min(gx,gy)/(gx+gy+1)
  const isolated=sat((rough/W-19)/44)*(1-sat((gx+gy)/245))
  const detail=sat(.85*diag+isolated)
  const amount = bg ? .22 : eye ? .12+detail*.31 :
     human ? .14+detail*.44 : .18+detail*.57
  const cov = bg ? 0 : dense ? .36 : .69
  const A=byte(alpha+cov*(W/25-alpha))
  out[p+3]=A
  if(A===0)continue
  let gain=0
  if(!bg && L>120 && alpha>0){
   let sum=0,n=0
   for(let dy=-2;dy<=2;dy++)for(let dx=-2;dx<=2;dx++){
    const j=i+dy*w+dx
    if(src[j*4+3]){sum+=luma[j];n++}
   }
   const peak=L-sum/n
   // Protect catchlights and retain the red of the lenses.
   const limit = eye ? (human ? .023 : .08) : (human ? .127 : .20)
   gain=sat((L-125)/95)*sat((peak-11)/107)*limit
  }
  const t = alpha ? amount*(dense ? .46 : 1) : 1
  out[p]=byte(((1-t)*src[p]+t*R/W)*(1-gain))
  out[p+1]=byte(((1-t)*src[p+1]+t*G/W)*(1-gain))
  out[p+2]=byte(((1-t)*src[p+2]+t*B/W)*(1-gain))
 }
 return out
}
