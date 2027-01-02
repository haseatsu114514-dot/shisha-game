const fs=require('fs')
module.exports=function actualSize(file,w,d,h=w===320?568:844){
 if(!fs.existsSync(file)||fs.statSync(file).size<24)return false
 const header=Buffer.alloc(24),fd=fs.openSync(file,'r')
 try{fs.readSync(fd,header,0,24,0)}finally{fs.closeSync(fd)}
 return header.readUInt32BE(16)===w*d&&header.readUInt32BE(20)===h*d
}
