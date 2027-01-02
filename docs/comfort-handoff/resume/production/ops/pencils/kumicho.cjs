// Real highlights of the metal temples and the translucent amber lenses.
const face={
 normal:[72,55,106,63,64,89,79,85,94,88],sad:[70,54,104,65,64,88,79,85,94,91],
 serious:[74,56,108,65,68,92,83,89,97,92],smile:[71,56,105,65,60,81,72,86,90,90],
 smug:[75,57,110,66,66,82,82,87,99,91],surprise:[72,59,105,66,67,94,80,92,93,95],
 swim_normal:[73,56,109,63,66,92,82,88,95,90],swim_serious:[70,56,105,64,64,93,79,89,93,92],
 swim_smile:[70,55,106,63,62,82,76,86,91,88]}
module.exports=({ink,body,r,stage})=>{
 if(stage<2)return
 const [a,b,c,d,...m]=face[r.face],{line:L}=ink,s=r.face.startsWith('swim')
 for(const [x,y,w] of [[a,b,14],[c,d,11]]){
  L('563720',1.2,x-w,y-2,x-w+3,y-4,x+3,y-2,x+w,y+.4)
  L('a07d4b',.96,x-w+1,y-3,x-w+6,y-4,x-w+10,y-3)
 }
 L('c7a471',1.08,a+14,b+1,c-12,d-3)
 L('402a27',.87,...m)
 if(stage===2)return
 L(s?'626366':'817783',1,44,25,52,20,60,20)
 L('776e68',1.2,m[2]-1,m[3]-5,m[2]+3,m[3]-5,m[2]+8,m[3]-3)
 if(s){
  body.line('ab7b62',.54,110,105,110,117,109,119)
  body.line('9b877a',.6,85,105,86,101,89,99)
 }else{
  body.line('775536',.62,77,70,78,72,79,71)
  body.line('695950',.58,55,105,59,107,64,105)
  body.line('948174',.52,99,204,107,206,119,207)
 }
}
