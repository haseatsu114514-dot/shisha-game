const path=require('path'),fs=require('fs'),{chromium}=require('playwright')
const out=path.resolve(process.env.OUT||'out')
const titles=['大会と店番','ましろとひより','屋外ラウンジ','りおの夜','店番の5卓','カウンター越し','さめちゃん','シーシャを囲んで','閉店後のふたり','大会と吸い出し','夕暮れから夜へ','スナップ写真']
const files=fs.readdirSync(out).filter(f=>/^\d\d-.*\.png$/.test(f)).sort()
if(files.length!==12)throw Error('12枚のPNGが必要です')
;(async()=>{const b=await chromium.launch({executablePath:process.env.CHROMIUM||(fs.existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined)})
const page=await b.newPage({viewport:{width:2000,height:1800}})
const f64=f=>fs.readFileSync(f,'base64')
let layouts=[['index',3,396],['mobile',2,496],['wide',4,496]]
for(let [name,n,w] of layouts){
 const gap=16,lab=Math.floor(w/7.4),height=lab+1.25*w
 const x=n*(gap+w)+gap,y=Math.ceil(12/n)*(height+gap)+gap
 await page.setViewportSize({width:x,height:y})
 await page.setContent('<style>@font-face{font-family:D;src:url(data:font/ttf;base64,'+f64('fonts/Dela.ttf')+')}@font-face{font-family:N;src:url(data:font/woff2;base64,'+f64('fonts/NotoSansJP-Bold.woff2')+')}*{margin:0;padding:0}body{display:grid;gap:'+gap+'px;background:#25232b;color:#fffaf2;grid-template-columns:repeat('+n+','+w+'px);padding:'+gap+'px;font:'+Math.round(lab*.43)+'px N}span{font:'+Math.round(lab*.54)+'px D;color:#ff9976;padding-right:.58em}img{width:'+w+'px;display:block}div{line-height:1;height:'+lab+'px;display:flex;align-items:center}</style>'+files.map((file,i)=>'<article><div><span>'+file.slice(0,2)+'</span>'+titles[i]+'</div><img src="data:image/png;base64,'+f64(path.join(out,file))+'"></article>').join(''))
 await page.evaluate(()=>document.fonts.ready)
 await page.screenshot({path:path.join(out,name+'.png')})
}
await b.close()})().catch(e=>{console.error(e);process.exit(1)})
