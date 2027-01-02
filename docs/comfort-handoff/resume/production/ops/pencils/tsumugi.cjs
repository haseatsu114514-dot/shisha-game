// Keep the lack of catchlights and the subtly different mouths on this character.
const faces={
 normal:[64,67,107,59,6,[87,86,89,86,92,85]],
 baito_bow:[64,67,106,61,0,[85,82,89,83,94,81]],
 baito_evil:[64,67,109,62,4,[85,87,89,87]],
 baito_mouthsmile:[69,64,114,59,7,[86,85,91,86,98,84]],
 baito_normal:[68,63,112,59,6,[89,86,94,86]],
 baito_sad:[66,67,108,62,4,[86,86,91,85]],
 baito_serious:[69,64,114,60,6,[91,85,96,85]],
 baito_smile:[69,66,113,61,6,[87,86,92,87,98,84]],
 baito_surprise:[64,66,107,62,8,[84,89,87,88,89,89]],
 baito_yandere:[66,66,108,62,4,[84,87,89,87,93,86]],
 bottom:[64,66,106,61,4,[87,79,89,79]],
 bow:[65,68,107,61,0,[84,83,89,84,96,81]],
 dark:[63,68,106,61,5,[86,83,90,84]],
 evil:[64,66,107,59,5,[87,86,91,86]],
 fake_smile:[64,67,108,59,6,[80,84,86,87,92,87,98,83]],
 mouthsmile:[64,67,108,59,7,[85,86,89,87,93,85]],
 sad:[64,66,106,60,4,[88,85,91,85]],
 serious:[63,65,108,61,6,[87,86,91,86]],
 smile:[64,67,108,59,6,[88,86,91,86,93,85]],
 surprise:[64,66,108,59,7,[88,87,91,86]],
 swim_normal:[64,68,104,60,5,[85,86,89,86]],
 swim_smile:[64,67,104,60,5,[84,84,87,85,91,83]],
 vacant:[64,68,107,60,5,[86,86,90,85,92,87]],
 vacant_smile:[63,66,107,58,5,[86,84,91,84,94,82]],
 yandere:[64,67,108,59,6,[83,85,88,86,92,85]]
}
module.exports=({ink,body,r,stage})=>{
 if(stage===1)return
 const f=r.face,[x,y,q,p,h,mouth]=faces[f],{line:L,oval:E}=ink
 const summer=f.startsWith('swim_'),apron=f.startsWith('baito_')
 for(const [a,b] of [[x,y],[q,p]]){
  if(!h){L('1d1522',1.16,a-8,b,a-4,b+1.4,a+1,b+.84,a+9,b-2.66);continue}
  const unlit=['vacant','vacant_smile','bottom','dark','evil','baito_evil'].includes(f)
  const shadow=unlit?'22151a':summer?'493d1c':'453029'
  L('191323',1.12,a-12,b-h+4,a-5,b-h+.12,a+1,b-h-.84,a+11,b-h-1.7)
  L(shadow,1.4,a-3,b-2.4,a,b-1.74,a+4.4,b-2.2)
  if(!unlit)L(summer?'7c6736':'815f55',1.04,a-4,b+h-1,a,b+h,a+4,b+h-1.3)
  L('23172b',.9,a+(a===x?-13:13),b-h+(a===x?3:-1.1),a+(a===x?-16:16),b-h+(a===x?2:-3))
 }
 if(stage===2||f==='fake_smile'||f==='bow')L('915e5c',.8,...mouth)
 if(stage<3)return
 if(h)L('604960',1.1,38,19,36,29,37,37)
 if(summer){
  body.line('eabda4',.6,93,106,96,109,98,111)
  body.line('724659',.51,72,192,76,190,80,191)
 }else if(f==='bow'||f==='baito_bow'){
  body.line('baafa0',.51,75,109,78,108,87,108,91,109)
  body.line('f3dad1',.52,81,117,84,118,87,118)
 }else{
  body.line('b9aea0',.41,72,101,74,100,89,100,91,101)
  body.line('f7d9c7',.55,82,112,86,113,88,112)
  body.line(apron?'906a63':'513b49',.64,68,132,75,130,81,132)
  body.line('373342',.61,76,197,81,198,86,197)
 }
}
