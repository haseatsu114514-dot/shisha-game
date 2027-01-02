const sharp=require('sharp')
const color=c=>typeof c==='number'?c:parseInt(c,16)
function pen(w,h,s,ox=0,oy=0){
 const a=new Int32Array(w*h).fill(-1);
 function at(x,y){return x<0||y<0||x>=w||y>=h?-1:a[y*w+x]}
 function put(x,y,c){if(x>=0&&x<w&&y>=0&&y<h)a[y*w+x]=color(c)}
 // Half-open scanlines sampled at the pixel centre.
 function poly(c,...p){
   const col=color(c),n=p.length
   let lo=h,hi=0
   for(let i=0;i<n;i+=2){p[i]=(p[i]-ox)*s;p[i+1]=(p[i+1]-oy)*s;lo=Math.min(lo,p[i+1]);hi=Math.max(hi,p[i+1])}
   for(let y=Math.max(0,Math.floor(lo));y<h&&y<hi;y++){
    let f=y+.5,xx=[];
    for(let i=0,j=n-2;i<n;j=i,i+=2){
     let by=p[j+1],ay=p[i+1]
     if((by>f)!=(ay>f))xx.push(p[i]+(f-ay)*(p[j]-p[i])/(by-ay))
    }
    xx.sort((u,v)=>u-v)
    for(let i=0;i<xx.length;i+=2) for(let x=Math.max(0,Math.ceil(xx[i]-.5));x<w&&x<xx[i+1]-.5;x++)a[y*w+x]=col
   }
 }
 function line(c,width,...p){
  const rad=Math.max(0,Math.round(s*width-1))*.5
  const dot=(x,y)=>{for(let j=Math.floor(-rad);j<=rad;j++)for(let i=Math.floor(-rad);i<=rad;i++)if((i+rad%1)**2+(j+rad%1)**2<=(rad+.25)**2)put(x+i,y+j,c)}
  for(let i=0;i<p.length-2;i+=2){
    const x1=Math.floor((p[i]-ox)*s),y1=Math.floor((p[i+1]-oy)*s),dx=Math.floor((p[i+2]-ox)*s)-x1,dy=Math.floor((p[i+3]-oy)*s)-y1, n=Math.max(1,Math.abs(dx),Math.abs(dy));
    for(let j=0;j<=n;j++)dot(x1+Math.round(dx*j/n),y1+Math.round(dy*j/n))
  }
 }
 function oval(c,x,y,rx,ry=rx){
  const u=(x-ox)*s-.5,v=(y-oy)*s-.5,r=Math.max(.75,rx*s),t=Math.max(.75,ry*s)
  for(let j=Math.ceil(v-t);j<=v+t;j++)for(let i=Math.ceil(u-r);i<=u+r;i++)if(((i-u)/r)**2+((j-v)/t)**2<=1)put(i,j,c)
 }
 // Constrain a rim to occupied boundary cells only.
 function rim(test,r=1){
  let src=a.slice()
  for(let j=1;j<h-1;j++)for(let i=1;i<w-1;i++){
   const k=j*w+i;if(src[k]<0)continue;
   for(let t=1;t<=r;t++)if([src[k-t],src[k+t],src[k-w*t],src[k+w*t]].includes(-1)){a[k]=color(test((i+.5)/s+ox,(j+.5)/s+oy,src[k],t));break}
  }
 }
 async function out(file){let data=Buffer.alloc(w*h*4);a.forEach((v,i)=>{if(v>=0)data.writeUInt32BE(v*256+255,4*i)});return sharp(data,{raw:{width:w,height:h,channels:4}}).png({compressionLevel:9}).toFile(file)}
 return {w,h,a,at,put,poly,line,oval,rim,out}
}
module.exports={pen,sharp,color}
