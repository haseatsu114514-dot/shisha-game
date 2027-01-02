const keys={
 normal:[68,63,96,68,69,92,78,92,84,93],sad:[73,61,99,66,69,86,81,87,85,88],
 serious:[69,64,97,69,70,93,79,93,84,94],smile:[70,63,97,68,67,90,76,92,84,92],
 surprise:[71,66,99,71,74,98,79,96,86,98],
 swim_normal:[70,62,96,67,70,90,80,91,85,92],swim_serious:[71,62,98,68,73,91,81,90,88,92],
 swim_smile:[71,62,99,68,63,84,75,89,88,91]}
module.exports=({ink,body,r,stage})=>{
 if(stage<2)return
 const [a,b,c,d,...m]=keys[r.face],{line:L,oval:E}=ink,s=r.face.startsWith('swim')
 const wide=r.face==='surprise'
 for(const [x,y,t] of [[a,b,1],[c,d,.78]]){
  L('3e333a',1.09,x-9*t,y-(wide?3:2),x-5*t,y-(wide?4:1.7),x+6*t,y-(wide?2:0))
  E(s?'4891a3':wide?'a9bac9':'6b839b',x,y,2.19*t,wide?3.44:1.42)
  if(!wide)L('213440',.89,x-1,y-1,x+.4,y+.5)
 }
 L(s?'6a4335':'8a635a',.89,...m)
 if(stage<3)return
 L(s?'9c805e':'a38b73',1.12,43,21,47,18,55,21)
 L(s?'d4b483':'e6d6bf',1.3,63,9,69,8,73,12)
 if(s){
  body.line('a36a50',.46,58,103,59,109,61,112)
  body.line('153056',.61,85,94,90,98,92,101)
 }else{
  body.line('8c8074',.47,88,91,92,91,93,92)
  body.line('61565c',.55,53,117,50,153,55,157)
  if(r.face==='sad')body.line('f4d4c7',.54,82,65,88,64,90,66)
  else body.line('ebc1a5',.53,60,118,64,124,66,123)
 }
}
