const fs=require('fs'),slow=require('./grid.cjs')
const mod=require('path').resolve(__dirname,'../cache/scale-native.node')
module.exports=(data,w,h,n,reference)=>{
 if(!fs.existsSync(mod)||!fs.existsSync(mod+'.checked')||n===3&&!reference||n===1)return slow(data,w,h,n,reference)
 return require(mod)(data,reference||data,Buffer.alloc(w*h*n*n*4),w,h,n)
}
