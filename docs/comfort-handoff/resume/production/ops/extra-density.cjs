const fs=require('fs'),path=require('path'),make=require('./scale.cjs')
const [stage,...ids]=process.argv.slice(2)
const spec=require('../ledger/other-faces.json')
;(async()=>{
 for(const r of spec.filter(q=>ids.includes(q.id))){
  const root='extras/'+stage+'/',folder=root+'remake/img/sprites/character_variants/dot/comfort/'+r.id
  const file=root+r.output,master=root+'masters/'+r.id+'/'+r.face+'.png'
  for(const scale of ['compact','medium',2,3])await make(r.face,file,master,scale,folder)
 }
})()
