const list={
 normal:[58,67,108,64,0,[81,95,85,94,89,95]],
 sad:[62,67,112,63,0,[84,91,91,91]],
 serious:[59,69,109,66,1,[82,97,86,96,90,97]],
 sleep:[60,78,110,58,-1,[89,91,94,88,98,89]],
 smile:[58,69,111,63,0,[78,93,85,95,91,94,95,91]],
 surprise:[60,69,110,65,2,[84,96,86,96,88,98]],
 swim_normal:[59,68,108,65,0,[82,94,85,93,90,94]],
 swim_sleep:[56,71,108,67,-1,[80,96,84,92,89,95]],
 swim_smile:[58,70,109,66,1,[78,94,85,96,90,95,93,93]],
 swim_yawn:[56,68,108,63,-2,[77,93,80,88,87,88,91,94]],
 yawn:[55,69,109,61,-1,[79,89,82,86,89,87,93,89]]
}
module.exports=({ink,body,r,stage})=>{
 if(stage<2)return
 const {line:L,oval:E}=ink,[x,y,q,p,k,lip]=list[r.face],swim=r.face.startsWith('swim')
 for(const [a,b] of [[x,y],[q,p]]){
  if(k<0){
   const d=r.face==='sleep'?4:1
   if(k===-2)L('231819',1.5,a-10,b+2,a,b-1,a+10,b-1.5)
   else L('26181a',1.4,a-10,b+d-1,a-4,b+d*.7,a+2,b+.55,a+10,b-d-1)
   continue
  }
  const v=[4,5.3,8][k]
  E('bf903d',a,b,4,v*.82)
  E('493627',a,b-1,1.68,v*.66)
  L('fff4b9',1.04,a-3,b+v*.6,a,b+v*.74,a+2,b+v*.57)
  L('221b17',1.32,a-12,b-v+2,a-6,b-v,a+4,b-v-.6,a+10,b-v+.38)
  if(k===2)E('fff2cc',a-3.4,b-2,1.14)
 }
 if(stage===2||['normal','sad','swim_normal','serious','smile'].includes(r.face))L('955550',.8,...lip)
 if(stage<3)return
 if(r.face!=='sleep')L('e0cb9d',1.03,43,15,42,23,42,38)
 if(swim){
  body.line('f6f4d4',.69,57,127,64,130,69,130,74,132,81,132)
  body.line('895534',.64,70,71,76,75,75,80)
  body.line('634b2d',.42,87,76,91,79,95,78)
 }else{
  if(r.face==='yawn')L('af7560',.83,69,117,74,104,75,99)
  else if(r.face==='sleep')body.line('c9947f',.63,83,110,85,112,87,111)
  else if(r.face==='serious')body.line('e8bd97',.6,49,76,55,77,60,81)
  else body.line('c19165',.47,57,105,66,105,66,109)
  body.line('382728',.55,74,167,79,168,82,167)
 }
}
