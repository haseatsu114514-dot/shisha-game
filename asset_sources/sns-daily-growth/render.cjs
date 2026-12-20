const {imagePath}=require('./files.cjs')
const covers=require('./covers.json')
const {chromium}=require('playwright'),fs=require('node:fs'),path=require('node:path')
;(async()=>{
process.chdir(__dirname)
const wanted=process.argv.slice(2).map(id=>covers.find(c=>c.letter===id.toUpperCase())?.file||id)
fs.mkdirSync('covers',{recursive:true})
fs.mkdirSync('out',{recursive:true})
const b=await chromium.launch({executablePath:process.env.CHROMIUM||(fs.existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined),args:['--disable-dev-shm-usage','--disable-gpu']})
const server=require('http').createServer((req,res)=>{const f=path.resolve('.'+new URL(req.url,'http://localhost').pathname);if(!f.startsWith(__dirname+'/')||!fs.existsSync(f)||!fs.statSync(f).isFile()){res.writeHead(404);return res.end()} res.setHeader('Content-Type',({'.js':'text/javascript','.html':'text/html;charset=utf-8','.png':'image/png','.webp':'image/webp','.woff2':'font/woff2'})[path.extname(f)]||'application/octet-stream');res.end(fs.readFileSync(f))});await new Promise(r=>server.listen(0,'127.0.0.1',r))
try{
 const p=await b.newPage({viewport:{width:1080,height:1350}})
 p.on('pageerror',e=>console.error(e))
 await p.goto('http://127.0.0.1:'+server.address().port+'/slides.html')
 await p.evaluate(async()=>{await document.fonts.ready;await Promise.all([...document.images].map(i=>i.decode()))
 for(const h of document.querySelectorAll('h2'))if(h.scrollWidth>1080) throw Error(h.innerText)})
 const ids=await p.locator('section').evaluateAll(rows=>rows.map(row=>row.id))
 for (const id of wanted) if(!ids.includes(id)) throw Error('画像の指定を確認してください　'+id)
 for (const n of await p.locator('section').all()){
 const id=await n.getAttribute('id')
 if(!wanted.length||wanted.includes(id))await n.screenshot({path:imagePath(id),timeout:60000})
 }
}finally{server.close();await b.close()}
})()
