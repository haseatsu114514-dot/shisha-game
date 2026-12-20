const fs=require('fs'),sharp=require('sharp')
const posts=require('./copy.json'),covers=require('./covers.json')
const w=s=>Array.from(s).reduce((n,c)=>n+(c.codePointAt(0)<4352?1:2),0)
const {imagePath:path,textFor}=require('./files.cjs')
const pic=async(n,left,top,width)=>({left,top,input:await sharp(path(n)).resize(width).png().toBuffer()})
const composite=async(items,width,height,file)=>sharp({create:{width,height,channels:3,background:'#18131f'}}).composite(await Promise.all(items)).jpeg({quality:94,chromaSubsampling:'4:4:4'}).toFile(file+'.jpg')
async function run(){
fs.mkdirSync('covers',{recursive:true})
for(const post of posts){
 if(w(post.text)>280||post.images.length!==post.alt.length)throw Error(post.images.join(' '))
}
const {text,alt}=textFor(covers[0])
fs.writeFileSync('posts.txt',text)
fs.writeFileSync('alt.txt',alt)
fs.writeFileSync('covers/alt.txt',covers.map(c=>c.letter+'.png　'+c.title+'\n'+c.alt).join('\n\n')+'\n')
const main=posts.flatMap(p=>p.images)
for(const n of new Set([...main,...covers.map(c=>c.file)])){
 const meta=await sharp(path(n)).metadata()
 if(meta.width!==1080||meta.height!==1350)throw Error(n)
}
async function sheet(list,cols,file,w=400){
 const choices=[],h=w*1.25,gap=12,legend=45
 for(const [i,c] of list.entries()){
  let left=gap+i%cols*(w+gap),top=gap+Math.floor(i/cols)*(h+gap+legend)
  choices.push(pic(c.file,left,top,w))
  choices.push({left,top:top+h,input:Buffer.from('<svg width="'+w+'" height="45" viewBox="0 0 480 45"><path fill="none" stroke="#7f654a" d="M112 23 L211 23 M269 23 L368 23"/><text x="240" y="33" font-family="DejaVu Serif" font-size="30" fill="#ffe1a4" font-weight="bold" text-anchor="middle">'+c.letter+'</text></svg>')})
 }
 await composite(choices,gap+cols*(w+gap),gap+Math.ceil(list.length/cols)*(h+gap+legend),file)
}
await sheet(covers,4,'covers')
await sheet(covers.slice(4),4,'new')
await sheet(covers.slice(4,8),2,'E-H',480)
await sheet(covers.slice(8),2,'I-L',480)
await composite(main.map((n,i)=>i<3?pic(n,12+464*i,12,452):pic(n,12+(i-3)*348,589,336)),1404,1021,'preview')
await composite([pic('s6',12,12,480),pic('s7',504,12,480)],996,624,'love')
}
run()
