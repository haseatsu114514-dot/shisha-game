const designs={
 normal:[62,69,95,57,1,[80,86,84,87,89,85,93,82]],
 sad:[64,69,98,59,0,[85,86,89,85,93,86]],
 serious:[64,68,98,57,1,[83,86,87,86,90,87]],
 shock:[63,71,95,59,3,[81,87,87,84,91,85]],
 smile:[62,68,96,56,1,[79,83,87,80,93,78]],
 smug:[62,69,97,57,0,[80,83,86,83,93,79]],
 surprise:[63,69,95,56,2,[83,88,84,86,86,88]],
 swim_normal:[64,69,98,57,1,[83,86,89,85,94,81]],
 swim_smug:[64,70,97,56,0,[82,86,87,86,96,80]]
}
module.exports=({ink,body,r,stage})=>{
 if(stage===1)return
 const {line:L,oval:E}=ink,[x,y,q,p,open,lip]=designs[r.face],swim=r.face.startsWith('swim')
 for(const [a,b] of [[x,y],[q,p]]){
  if(open===0){
   if(r.face==='swim_smug')L('18131a',1.55,a-8,b+4,a-3,b,a+2,b-1,a+8,b-1)
   else L('17131c',1.32,a-8,b+1,a-3,b+1,a+3,b-.6,a+8,b-3)
  }else{
   const wide=open>=2
   L('151222',1.46,a-8,b+(wide?-1:0),a-4,b-(wide?5:1.6),a+4,b-(wide?6:3.6),a+9,b-(wide?4:5))
   E(open===3?'818694':'437bb4',a,b,wide?3.26:2.86,wide?3.95:2.02)
   E('1f2335',a,b-.8,open===3?.97:1.52,wide?2.3:1.36)
   L('cee5f3',.99,a,b+(wide?3:1.7),a+1.2,b+(wide?2:1))
  }
 }
 if(stage===2||['serious'].includes(r.face))L('ac645b',.83,...lip)
 if(stage===2)return
 if(!swim){
  L('574c61',1.05,37,32,43,21,48,16)
  body.line('d3c6b5',.44,76,82,81,82,81,85,76,85,76,83)
  body.line('f9d3bb',.62,102,113,102,119,104,117)
  body.line('ccc7cb',.55,57,81,62,81,66,83)
 }else{
  L('615063',1.16,63,14,68,18,71,22)
  body.line('e9dcc9',.51,101,109,102,120,104,121)
  body.line('122649',.55,70,205,74,204,78,205)
 }
}
