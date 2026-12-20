const {imagePath}=require('./files.cjs')
const fs=require('fs'),sharp=require('sharp')
const covers=require('./covers.json'),posts=require('./copy.json')
;(async()=>{
const all=[...new Set([...posts.flatMap(p=>p.images),...covers.map(c=>c.file)])],imgs={}
for(const id of all){
 imgs[id]='data:image/jpeg;base64,'+(await sharp(imagePath(id)).resize(920).jpeg({quality:94,chromaSubsampling:'4:4:4'}).toBuffer()).toString('base64')
}
let html=`<!doctype html><html lang="ja"><meta name="viewport" content="width=device-width, initial-scale=1"><meta charset="utf-8"><title>水煙前線 ｜ シーシャ屋の日常</title>
<style>
*{box-sizing:border-box}body{margin:auto;max-width:648px;background:#110d16;color:#fffaf1;font:16px/1.7 system-ui,sans-serif;padding:0 17px 48px}h1{font-family:"Yu Mincho",serif;font-size:clamp(21px,5vw,29px);margin:1.5em 0 1em;letter-spacing:.04em}article{padding:24px 0 32px;border-top:1px solid #443d49}header{display:flex;justify-content:space-between;align-items:center;color:#ffdd9f;letter-spacing:.05em;font-size:14px}p{white-space:pre-line;overflow-wrap:anywhere;margin:1.15em 0 1.4em}img{width:100%;display:block;height:auto}button{border:1px solid #796e80;border-radius:20px;background:transparent;color:#fffbf5;padding:6px 14px;font:inherit;cursor:pointer}button:hover{background:#281f2a}button:focus-visible{outline:3px solid #ffd476}details{color:#c7bfcf;font-size:14px;margin:8px 0 20px}summary{cursor:pointer}nav{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:6px;margin:9px 0 12px}nav button{border:2px solid transparent;border-radius:2px;overflow:hidden;padding:0;font:700 16px/1.65 Georgia,serif;background:#28212e;color:#dfd5e8}nav button[aria-pressed=true]{color:#180d1c;background:#ffdd9f;border-color:#ffdd9f}#current{color:#ffdd9f;font-weight:600;margin:0 0 12px}h2{font-size:14px;margin:0;font-weight:500;color:#c7bfcf}figure{margin:0}
</style><body><h1>水煙前線 ｜ シーシャ屋の日常</h1>`
for(const [i,p] of posts.entries()){
 html+='<article><header><span>0'+(i+1)+' / 04</span><button class="copy">本文をコピー</button></header><p>'+p.text+'</p>'
 if(!i){
  html+='<h2>表紙をタップして比較</h2><nav aria-label="表紙の切り替え">'
  for(const [j,c] of covers.entries()) html+='<button data-letter="'+c.letter+'" aria-label="'+c.letter+'　'+c.title+'" aria-pressed="'+(j===0)+'"><img width="920" height="1150" alt="" src="'+imgs[c.file]+'">'+c.letter+'</button>'
  html+='</nav><div id="current" aria-live="polite">A　'+covers[0].title+'</div>'
 }
 for(const [j,id] of p.images.entries()){
  html+='<figure><img width="920" height="1150" alt="'+(i?p.alt[j]:covers[0].alt)+'" src="'+imgs[id]+'"><details><summary>'+(i?id+'.png':'表紙 A')+'　代替テキスト</summary><span>'+(i?p.alt[j]:covers[0].alt)+'</span></details></figure>'
 }
 html+='</article>'
}
html+=`<script>
const covers=`+JSON.stringify(covers)+`;
const tabs=Array.from(document.querySelectorAll('nav button')),first=document.querySelector('figure')
tabs.forEach((b,i)=>b.onclick=()=>{
 const c=covers[i]
 tabs.forEach(t=>t.setAttribute('aria-pressed',String(t===b)))
 first.querySelector('img').src=b.querySelector('img').src
 first.querySelector('img').alt=c.alt
 first.querySelector('details span').textContent=c.alt
 first.querySelector('summary').textContent='表紙 '+c.letter+'　代替テキスト'
 document.getElementById('current').textContent=c.letter+'　'+c.title
})
for(const b of document.querySelectorAll('.copy')) b.onclick=async()=>{
 const p=b.closest('article').querySelector('p')
 try{await navigator.clipboard.writeText(p.textContent);b.textContent='コピーしました'}catch{const r=document.createRange();r.selectNodeContents(p);getSelection().removeAllRanges();getSelection().addRange(r);b.textContent=document.execCommand('copy')?'コピーしました':'本文を選択しました'}
 setTimeout(()=>b.textContent='本文をコピー',2100)}
</script></body></html>`
fs.writeFileSync('thread.html',html)
})()
