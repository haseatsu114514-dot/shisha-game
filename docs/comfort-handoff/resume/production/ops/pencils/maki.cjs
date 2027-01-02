const spec={
 normal:[[67,58,100,68],[65,82,77,85,90,88],[76,86,80,85,84,87]],
 excited:[[68,57,100,69],[64,81,76,82,91,86],[114,41,118,39,121,41]],
 serious:[[68,58,99,68],[74,90,82,89,91,92],[120,43,120,39,121,37]],
 smile:[[71,60,108,71],[68,85,79,87,95,90],[113,56,114,52,117,52]],
 surprise:[[71,60,105,68],[77,88,82,87,88,90],[69,67,71,62,72,62]]
}
module.exports=({ink,body,r,stage})=>{
 if(stage<2)return
 const [[x,y,a,b],lip,finger]=spec[r.face]
 for(const [u,v] of [[x,y],[a,b]]){
  if(r.face==='smile'){ink.line('2f1b1c',1.5,u-8,v-1,u-3,v-2,u+1,v-1,u+6,v+2);continue}
  ink.oval('67331d',u,v,2.34,2.31)
  ink.oval('221318',u,v-.57,1.32,1.81)
  ink.oval('f1ac59',u-.5,v+1.48,1.52,.69)
  ink.oval('fff5dd',u-1.6,v-1.3,.84)
 }
 if(stage===2||r.face==="serious")ink.line("703531",.97,...lip)
 if(stage<3)return
 ink.line('f99353',1.17,34,49,42,43,50,36)
 body.line('fac29b',.62,...finger)
 body.line('c9915f',.45,82,63,85,65,86,68)
 body.line('b37648',.51,83,88,98,89)
}
