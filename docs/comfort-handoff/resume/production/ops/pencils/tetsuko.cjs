const pos={normal:[68,54,108,72,81,73],smile:[60,55,109,73,82,73],surprise:[62,54,105,69,76,73],serious:[87,58,121,69,106,71]}
module.exports=({ink,body,r,stage})=>{
 if(stage===1)return
 const {line:L,oval:E}=ink
 if(r.face==='sleep'){
  L('422726',1.53,10,45,16,50,26,54)
  L('422726',1.48,47,64,55,68,64,69,70,68)
  L('a0655f',1.15,27,67,33,64,38,68)
  if(stage>2){
   L('927669',1.08,55,99,54,105,55,108)
   L('f5ebdf',.93,53,75,68,75,83,81)
   body.line('bd6d39',.52,72,197,77,198,80,201)
  }
  return
 }
 const [a,b,c,d,u,v]=pos[r.face],happy=r.face==='smile',cross=r.face==='serious'
 for(const [x,y] of [[a,b],[c,d]]){
  if(happy||cross){
   const rise=happy?-2:1
   L('382022',1.52,x-11,y-4,x-4,y+rise-2,x+5,y+rise+1,x+12,y+4)
   L('a15a23',.96,x-5,y+.17,x,y+1,x+3,y+2)
  }else{
   L('3f2016',1.55,x-9,y-.1,x-6,y-6,x-1,y-8,x+4,y-7,x+9,y-.4)
   E('2a1819',x+.73,y-.53,3.81,4.05)
   L('fff0d4',1.34,x+3,y-3,x+4,y-2)
  }
 }
 L('c57a68',1.06,u-4,v,u,v-2,u+4,v)
 if(stage===2)return
 L('f6e6d9',1.04,u+16,v+10,u+30,v+14,u+44,v+23)
 L('f6e6d9',1.02,u-28,v+7,u-37,v+9,u-47,v+14)
 body.line('b58068',.49,78,210,79,214,81,214)
 body.line('cb7a3c',.52,63,194,67,193,71,194)
}
