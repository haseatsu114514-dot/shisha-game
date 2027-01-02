// Eyelids, lapel pin and the two facets of the green hand prop.
const map={
 normal:[60,60,68,58,76,62,94,66,101,66,108,70,67,85,74,88,88,92,76,48],
 serious:[58,61,67,64,76,65,94,67,101,68,108,69,68,93,76,92,84,94,77,48],
 smile:[58,64,67,61,76,65,94,68,100,67,106,70,68,89,76,91,89,92,77,48],
 surprise:[57,59,66,61,74,61,94,65,102,66,108,69,76,89,80,87,83,89,77,48],
 thinking:[59,66,67,68,76,70,95,72,102,73,107,71,69,96,78,95,86,98,76,48]
}
module.exports=({ink,body,r,stage})=>{
 if(stage<2)return
 const s=map[r.face]
 ink.line('2c2024',1.42,...s.slice(0,6))
 ink.line('2c2024',1.45,...s.slice(6,12))
 if(stage===2||r.face!=="surprise")ink.line("79423e",.88,...s.slice(12,18))
 if(stage<3)return
 const [x,y]=s.slice(-2)
 body.line('259659',.51,x-4.5,y-6.3,x-1.6,y-7.3,x-.3,y-5.4)
 body.line('08472e',.46,x-5.1,y-3.2,x-2.6,y-2.6,x-.5,y-4.3)
 body.line('ecc473',.52,100,55,101,56,100,58)
 body.line('e9b899',.6,67,47,66,45,68,43)
}
