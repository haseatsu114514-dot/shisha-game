// Capture exactly the mobile viewport at device pixels. Clip and fullPage can reset zoom on mobile.
const fs=require('fs'),sessions=new WeakMap(),assert=require('assert/strict')
module.exports=async(page,file,width,dpr)=>{
 if(!sessions.has(page))sessions.set(page,await page.context().newCDPSession(page))
 const dev=sessions.get(page),height=width===320?568:844
 const {data}=await dev.send('Page.captureScreenshot',{format:'png',fromSurface:true,optimizeForSpeed:true,captureBeyondViewport:false})
 const buf=Buffer.from(data,'base64')
 if(buf.readUInt32BE(16)!==width*dpr||buf.readUInt32BE(20)!==height*dpr)return require('./pixel-slow.cjs')(page,file,width,dpr)
 fs.writeFileSync(file,buf)
}
