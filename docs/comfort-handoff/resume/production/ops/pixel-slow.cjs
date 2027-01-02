const fs=require('fs'),assert=require('assert/strict')
module.exports=async (page,file,width,dpr)=>{
 const h=width===320?568:844
 const data=await page.screenshot({scale:'device',path:file,timeout:120000})
 assert.equal(data.readUInt32BE(16),width*dpr,file+' pixel width')
 assert.equal(data.readUInt32BE(20),h*dpr,file+' pixel height')
}
