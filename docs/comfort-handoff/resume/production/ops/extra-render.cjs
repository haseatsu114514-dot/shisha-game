const fs=require('fs'),path=require('path'),sharp=require('sharp'),assert=require('assert/strict')
const {pen}=require('../../lab/tools/pen.cjs'),edges=require('../cast/c5-edges.cjs')
const [tag,...ids]=process.argv.slice(2),stage=+tag[1],w=672,h=900,raw={width:w,height:h,channels:4}
const dir='extras/',spec=require('../ledger/other-faces.json')
const out=f=>{fs.mkdirSync(path.dirname(f),{recursive:true});return f}
const clamp=v=>Math.max(0,Math.min(255,Math.round(v)))
sharp.concurrency(1);sharp.cache(false)
const paint=(a,mask,x0,y0,width,height,amount)=>{
 const stride=width*2
 for(let j=0;j<height;j++)for(let i=0;i<width;i++){
  const t=2*j*stride+i*2,k=((y0+j)*w+x0+i)*4
  if(a[k+3]<235)continue
  if(mask.a[t]<0&&mask.a[t+1]<0&&mask.a[t+stride]<0&&mask.a[t+stride+1]<0)continue
  const previous=[a[k],a[k+1],a[k+2]]
  for(let c=0;c<3;c++){
   const base=previous[c];let sum=0
   for(const l of [t,t+1,t+stride,t+stride+1]){
    const code=mask.a[l],q=code<0?base:code>>(16-8*c)&255
    const delta=q-base
    const distance=code<0?0:Math.max(...[0,1,2].map(channel=>Math.abs((code>>(16-8*channel)&255)-previous[channel])))
    const coverage=stage<3?Math.abs(delta)>136?.22:1:distance<40?1:Math.max(.17,40/distance)
    sum+=base+delta*amount*coverage
   }
   a[k+c]=clamp(sum*.25)
  }
 }
}
async function art(r){
 const {id,face}=r
 const [u,v]=r.eye.map(x=>Math.floor(x*.75))
 const sleep=id==="tetsuko"&&face==="sleep"
 const x0=sleep?348:Math.max(0,Math.min(u-84,504)),y0=sleep?746:Math.max(0,Math.min(v-62,764))
 const ref=await sharp('base/'+r.source).resize(w,h,{fit:'fill'}).ensureAlpha().raw().toBuffer()
 const a=Buffer.from(ref),ink=pen(336,272,2),body=pen(w*2,h*2,8)
 const brush=require('./pencils/'+id+'.cjs')
 brush({ink,body,r,stage})
 if(stage>=2)paint(a,ink,x0,y0,168,136,.82)
 if(stage>=3)paint(a,body,0,0,w,h,.63)
 const mask={x:sleep?382:u,y:sleep?802:v,rx:52,ry:35}
 const b=edges(a,w,h,'h',stage>=3,mask)
 const stem=dir+tag+'/',master=out(stem+'masters/'+id+'/'+face+'.png')
 const dest=out(stem+r.output)
 await sharp(a,{raw}).png({compressionLevel:2}).toFile(master)
 await sharp(b,{raw}).webp({lossless:true,effort:1}).toFile(dest)
 const decoded=await sharp(dest).ensureAlpha().raw().toBuffer(),totals=[0,0,0]
 let mass=0,strokes=0,edgesChanged=0,maxAlpha=0
 for(let i=0;i<b.length;i+=4){
  if(!b[i+3]&&!decoded[i+3])continue
  assert.equal(decoded.readUInt32LE(i),b.readUInt32LE(i))
  if(ref.readUInt32LE(i)!==a.readUInt32LE(i))strokes++
  if(a.readUInt32LE(i)!==b.readUInt32LE(i))edgesChanged++
  maxAlpha=Math.max(maxAlpha,Math.abs(ref[i+3]-b[i+3]))
  if(ref[i+3]>=250&&b[i+3]>=250){for(let c=0;c<3;c++)totals[c]+=b[i+c]-ref[i+c];mass++}
 }
 if(!mass)throw Error(r.source+" has no painted area");const stats={id,face,tag,master,dest,source:r.source,strokes,edgesChanged,maxAlpha,mean:totals.map(k=>+(k/mass).toFixed(4))}
 assert(maxAlpha<=(stage>=3?60:114),JSON.stringify(stats));if(stage>1)assert(strokes>0,id+' '+face)
 fs.writeFileSync(out('checks/extra/'+tag+'/'+id+'-'+face+'.json'),JSON.stringify(stats,null,1))
 console.log(id,face,tag,strokes,stats.mean)
}
;(async()=>{for(const id of ids)for(const r of spec.filter(r=>r.id===id))await art(r)})()
