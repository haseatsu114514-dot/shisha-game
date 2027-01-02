const fs=require('fs'),path=require('path'),sharp=require('sharp'),assert=require('assert/strict'),grid=require('./grid-fast.cjs')
const dir='batches/scales/remake/img/ui/versus/dot/comfort',base='remake/img/ui/versus/dot/'
fs.mkdirSync(dir,{recursive:true})
sharp.concurrency(1);sharp.cache(false)
const raw=async img=>sharp(img).ensureAlpha().raw().toBuffer(),clear=buf=>{for(let j=0;j<buf.length;j+=4)if(!buf[j+3])buf.writeUInt32LE(0,j);return buf}
async function generate(name,file,master,scale,folder=dir){
 fs.mkdirSync(folder,{recursive:true})
 const dst=folder+'/'+name+'-'+scale+'.webp'
 if(fs.existsSync(dst)&&fs.statSync(dst).mtimeMs>fs.statSync(file).mtimeMs)return
 const {data,info:{width,height}}=await sharp(file).ensureAlpha().raw().toBuffer({resolveWithObject:true})
 const n=Number(scale)||0
 const size=n?height*n:Math.round(height*(scale==='compact'?.84:.907))
 const W=n?width*n:Math.round(size*width/height)
 let pixels
 if(n)pixels=grid(data,width,height,n,n===3?await raw(master):null)
 else pixels=await sharp(file).resize(W,size,{fit:'fill',kernel:'lanczos3'}).ensureAlpha().raw().toBuffer()
 const tmp=dst+'.part'
 await sharp(pixels,{raw:{width:W,height:size,channels:4}}).webp({lossless:true,effort:1}).toFile(tmp)
 assert(clear(pixels).equals(clear(await raw(tmp))),name)
 fs.renameSync(tmp,dst)
 console.log(name,scale,W,size,fs.statSync(dst).size)
}
async function build(){
 const rows=[],args=process.argv.slice(2)
 for(const [file,group] of [['hajime_serious','hajime'],['dark_mecha_win','metal'],['dark_mecha_lose','metal']])rows.push([file,group])
 for(const id of ['naru','ageha','adam','minto','dr_charcoal'])for(const p of fs.readdirSync('cast/v3/'+base))if(p.startsWith(id+'_'))rows.push([p.slice(0,-5),'cast'])
 for(const face of ['smile','sad','excited','smug','surprise'])rows.push(['hajime_'+face,'hajime'])
 for(const [key,group] of rows){
  if(args.length&&!args.includes(key)&&!args.includes(group))continue
  const main=group==='hajime',metal=group==='metal'
  const origin=main?'batches/hajime/v4':group+'/v3'
  const file=origin+'/'+base+key+'.webp'
  const master=main?'masters/hajime/v4/'+key.slice(7)+'.png':metal?'metal/masters/v3/'+key+'.png':'cast/masters/v3/'+base+key+'.png'
  for(const scale of ['compact','medium',2,3])await generate(key,file,master,scale)
 }
}
module.exports=generate
if(require.main===module)build().catch(e=>{console.error(e);process.exitCode=1})
