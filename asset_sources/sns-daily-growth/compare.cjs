const {imagePath}=require('./files.cjs')
const sharp=require('sharp'),fs=require('fs')
const all=require('./covers.json'),items=all.slice(4).concat(all.slice(0,4))
;(async()=>{
 const cards=[]
 for (const c of items){
  const jpg=await sharp(imagePath(c.file)).jpeg({quality:92,chromaSubsampling:'4:4:4'}).toBuffer()
  cards.push('<figure data-letter="'+c.letter+'"><button class="photo" aria-label="'+c.letter+' '+c.title+'を拡大"><img alt="'+c.alt+'" src="data:image/jpeg;base64,'+jpg.toString('base64')+'" width="1080" height="1350"></button><figcaption><strong>'+c.letter+'</strong><button class="pick" aria-pressed="false" aria-label="'+c.letter+'を比較">＋ 比較</button></figcaption></figure>')
 }
 const html=fs.readFileSync('compare-template.html','utf8').replace('<!--NEW-->',cards.slice(0,8).join('')).replace('<!--FOUR-->',cards.slice(8).join(''))
 fs.writeFileSync('compare.html',html)
})()
