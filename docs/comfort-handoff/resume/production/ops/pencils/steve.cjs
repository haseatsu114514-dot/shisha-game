const specs={
 normal:[65,57,100,66,56,78,76,80,92,85],sad:[64,62,96,69,57,87,70,84,83,88],
 serious:[71,59,103,65,61,86,74,83,89,86],smile:[65,54,100,64,54,74,64,79,91,84],
 surprise:[65,56,101,64,69,91,78,87,88,92],
 swim_normal:[69,55,100,65,58,76,76,80,94,86],swim_serious:[68,59,100,66,61,89,74,87,90,90],
 swim_smile:[67,51,100,61,56,73,73,79,91,83]}
module.exports=({ink,body,r,stage})=>{
 if(stage===1)return
 const [a,b,c,d,...m]=specs[r.face],{line:L,oval:E}=ink,sw=r.face.startsWith('swim')
 const wide=r.face==='surprise'
 for(const [x,y,t] of [[a,b,1],[c,d,.83]]){
  L('3a231d',1.28,x-8*t,y-2,x-3,y-(wide?5:2.8),x+5,y-1,x+8*t,y+.7)
  E(wide?'6b4326':'583621',x,y,wide?3.09:2.07,wide?3.9:1.97)
  L('f0ceb0',.89,x,y+.9,x+1.2,y+.08)
  if(stage>2)L('362626',1,x-11*t,y+4,x-8*t,y+9,x+3*t,y+12,x+9*t,y+11)
 }
 L('2e1f1d',1.25,a+16,b+1,c-11,d-3)
 if(stage===2||sw)L('693c2d',.83,...m)
 if(stage<3)return
 L('825343',1.15,44,17,56,12,63,12)
 if(!sw)body.line('613e36',.51,77,113,82,110,90,110)
 else body.line('dcc598',.43,63,88,69,88,68,93)
 body.line('a8a4a0',.45,50,37,52,35,58,35,59,39)
 body.line('c6c3c3',.51,120,62,126,60,127,61)
 body.line('db9b79',.52,116,70,123,68,127,68)
}
