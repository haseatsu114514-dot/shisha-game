import fs from 'node:fs'
import {execFileSync} from 'node:child_process'
const N='Noto Sans CJK JP'
const label=(x,y,str,sz,color,anchor="start",weight=500)=>`<text x="${x}" y="${y}" style="text-anchor:${anchor};font-size:${sz}px;fill:#${color};font-family:${N};font-weight:${weight}">${str}</text>`
let s=`<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="1600" height="2250"><defs>
<linearGradient id="bg" x2="0" y2="1"><stop stop-color="#141928"/><stop offset=".45" stop-color="#333449"/><stop offset=".52" stop-color="#1f2334"/><stop offset="1" stop-color="#333449"/></linearGradient></defs><rect width="100%" height="100%" fill="url(#bg)"/>`
s+=label(48,65,'SHISHA GAME   /   01 — 20',26,'dfc691')
s+=label(43,143,'ホースへの装着図',58,'fffaf2','start',700)
s+=label(1556,135,'マウスピース 66.4 mm  ＋  ハンドル・ホース',29,'fbe3b1','end')
s+='<image xlink:href="polished/handles-raw.png" x="0" y="235" width="1600" height="2000"/>'
for(let i=0;i<20;i++){
const x=110.5+(i%10)*156, y=224+Math.floor(i/10)*1025
s+=label(x,y,String(i+1).padStart(2,'0'),30,['92e4dc','ffc092','bee89a','e1affc'][i/5|0],'middle',700)
}
fs.writeFileSync('Mounted.svg',s+'</svg>')
execFileSync('inkscape',['Mounted.svg','--export-filename=Mounted.png'])

execFileSync('convert',['Mounted.png','-resize','720x','-quality','90','mounted-small.jpg'])
