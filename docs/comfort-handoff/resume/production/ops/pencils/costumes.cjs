// Face and hair details are local to the face window. Hand and fabric marks use full-body coordinates.
const designs={
 adam:{
  swim_normal:[65,64,102,63,2,[76,93,84,92,94,93]],
  swim_serious:[65,62,99,60,1,[74,90,83,90,92,90]],
  swim_smile:[65,64,102,62,2,[72,90,81,92,90,91,98,88]],
  swim_surprise:[69,67,101,64,4,[81,94,84,90,89,90,93,93]]
 },
 naru:{
  swim_normal:[66,66,99,57,1,[85,88,91,86,98,82]],
  swim_smile:[66,66,99,57,1,[77,85,85,84,96,79]],
  swim_surprise:[64,70,96,62,4,[78,89,82,85,90,85]]
 },
 ageha:{
  swim_normal:[67,70,105,61,3,[84,89,89,90,95,88,99,85]],
  swim_smile:[65,69,104,59,0,[82,86,94,82,99,82]],
  swim_surprise:[68,70,103,61,4,[84,91,89,86,95,88]]
 },
 minto:{
  swim_normal:[66,71,102,61,2,[81,90,87,91,95,88,98,85]],
  swim_smile:[65,70,103,60,2,[79,89,90,85,100,82]],
  swim_surprise:[66,69,105,59,3,[84,92,88,90,92,93]],
  swim_wink:[66,68,103,60,2,[82,89,90,86,98,83]],
  ura_normal:[67,71,104,60,2,[84,91,89,92,95,89]],
  ura_sad:[66,70,103,61,1,[85,91,91,90,95,91]],
  ura_smile:[66,72,104,60,2,[83,90,91,89,101,86]],
  ura_smug:[65,71,103,59,1,[83,91,90,91,97,88]],
  ura_surprise:[65,70,104,61,4,[84,93,88,90,93,92]]
 }
}
const palette={adam:['332015','966331','eebe66'],ageha:['302016','bf7915','fbd472'],naru:['311c13','ac6614','f1c55e'],minto:['17261c','47883d','a4dd76']}
module.exports=({ink,body,r,stage})=>{
 if(stage<2)return
 const {id,face}=r,[x,y,q,p,v,mouth]=designs[id][face],swim=face.startsWith('swim')
 const {line:L,oval:E}=ink,[iris,tint,light]=palette[id]
 for(const [a,b] of [[x,y],[q,p]]){
  if(!v||face==='swim_wink'&&a===q){
   L('20171a',1.53,a-9,b+4,a-4,b,a+2,b-1,a+9,b-.5)
   continue
  }
  const h=[0,2.36,3.26,5.77,6.11][v],wide=v===4
  const sh=id==='adam'?0:1.55
  L('241719',1.34,a-10,b-h+sh+2,a-3,b-h-.2,a+4,b-h-.68-sh,a+9,b-h-sh+.21)
  if(wide&&['naru','adam'].includes(id)){
    E('492917',a,b,1.33,1.8);continue
  }
  E(tint,a,b,Math.min(4.95,h+1),h*.9);E(iris,a,b-h*.23,h*.41,h*.63)
  L(light,.98,a-1.7,b+h*.75,a+1,b+h*.69,a+2,b+h*.61)
  if(v>=3)E('fff0cb',a-2.4,b-h*.69,1.02)
 }
 if(stage===2||id==='naru'&&face==='swim_normal'||id==='adam'&&face==='swim_serious')L('954e38',.88,...mouth)
 if(stage<3)return
 const B=body.line
 if(id==='adam'){
  L('a94121',1.39,62,13,56,18,47,27);L('638339',1.36,96,7,103,8,110,13)
  B('c87553',.47,52,115,54,120,54,125);B('b13723',.63,92,98,94,103,94,108)
 }else if(id==='ageha'){
  L('d87878',1.02,23,11,25,8,30,8);L('dfb85b',1.18,133,71,135,76,133,82)
  B('ffa995',.49,71,111,74,113,78,115);B('dc4867',.73,72,201,75,200,81,202)
 }else if(id==='naru'){
  L('f2edef',1.12,51,20,58,19,71,20);L('a09ca0',1.11,114,36,120,42,122,47)
  B('bfbbb1',.57,73,95,75,99,72,106);B('d98a5b',.62,57,117,58,121,61,123)
 }else if(swim){
  L('57595d',1.19,35,29,44,26,56,25);L('8eac43',1.03,88,130,90,127,95,128)
  B('9eba58',.69,53,117,59,112,64,109);B('d4cb77',.55,76,72,77,75,79,76)
 }else{
  L('5a545e',1.1,55,23,67,22,76,18);L('77ae74',1,135,67,135,71)
  B('5c4e43',.67,100,100,105,102,109,100)
  B('e0c799',.48,85,56,88,58,90,57)
 }
}
