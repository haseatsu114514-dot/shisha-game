const fs=require('fs'),assert=require('assert/strict')
const staged=()=>fs.existsSync('ledger/extra-stage.json')?JSON.parse(fs.readFileSync('ledger/extra-stage.json')):{}
function inject(src,rows){
 const start='// Additional dialogue art',end='// End dialogue art',hit='  const faces = DOT_PORTRAITS[resolved.folder];'
 if(src.includes(start))src=src.slice(0,src.indexOf(start))+src.slice(src.indexOf(end)+end.length+1)
 assert(src.includes(hit))
 const data=Object.create(null)
 const versions=staged()
 for(const r of [...require('../ledger/other-faces.json').filter(r=>versions[r.id]),...rows]){
  const faces=data[r.id]??=[]
  if(!faces.includes(r.face))faces.push(r.face)
 }
 if(!Object.keys(data).length)return src
 const marker='/**\n * 解決済みの立ち絵'
 assert(src.includes(marker))
 const map=start+'\nconst additionalExpressions = '+JSON.stringify(data,null,2)+';\n'+end+'\n'
 const body=`  if (resolved.style === "new" && resolved.rel?.startsWith("sprites/character_variants/new/")
      && manifest?.portraitVariants?.new?.[resolved.folder]
      && additionalExpressions[resolved.folder]?.includes(resolved.face)) {
    const art = characterArtStem(resolved.folder);
    return { ...resolved, dot: true, dotSource: resolved.rel.includes("/handdrawn/") ? "handdrawn" : "new",
      rel: "sprites/character_variants/dot/" + art + "/chr_" + art + "_" + resolved.face + ".webp" };
  }
`
 return src.replace(marker,map+marker).replace(body,'').replace(hit,body+hit)
}
module.exports=inject
module.exports.staged=staged
