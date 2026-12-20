import fs from "node:fs";
import {execFileSync} from "node:child_process";
const items=Object.values(JSON.parse(fs.readFileSync('render-preview.json')).items)
const series=['彩りの樹脂','削り出し金属','日本の工芸','宝飾細工'],eng=['RESIN','MACHINED','CRAFT','JEWELRY'],colors=['91e7e3','f9ad82','ccdf9d','e3b8fa']
const name=(v,i)=>String(i+1).padStart(2,'0')
const open=(width,height)=>`<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${width}" height="${height}">`
function type(x,y,txt,size,col='f5eee2',anchor='start',face='Noto Sans CJK JP',space=0,weight=400){
 return `<text x="${x}" y="${y}" style="font-family:${face};font-size:${size}px;letter-spacing:${space}px;font-weight:${weight};text-anchor:${anchor};fill:#${col}">${txt}</text>`
}
const line=(x,y,x2,c='474c59')=>`<path d="M${x} ${y} H${x2}" fill="none" stroke="#${c}" stroke-width="1.5"/>`
const ser='Noto Serif CJK JP',sans='Noto Sans',ivory='fff9ef',pale='d4bc90'
const picture=(src,x,y,w,h,more='')=>`<image xlink:href="${src}" x="${x}" y="${y}" width="${w}" height="${h}" ${more}/>`
function render(name,s){
 fs.writeFileSync(name+'.svg',s+'</svg>')
 execFileSync('inkscape',[name+'.svg','--export-filename='+name+'.png'])
}
const w=2300,h=2810
let s=open(w,h)+`<defs><radialGradient id="halo"><stop stop-color="#445168" stop-opacity=".56"/><stop offset="1" stop-color="#334054" stop-opacity="0"/></radialGradient>
<linearGradient id="back" x2="0" y2="1"><stop stop-color="#182030"/><stop offset=".5" stop-color="#111722"/><stop offset="1" stop-color="#161421"/></linearGradient>
<radialGradient id="floor"><stop stop-color="#040610" stop-opacity=".88"/><stop offset="1" stop-color="#06070c" stop-opacity="0"/></radialGradient></defs>
<rect width="100%" height="100%" fill="url(#back)"/>`
s+=type(75,70,'SHISHA GAME    /    SKIN COLLECTION',25,pale,'start',sans,5,700)
s+=type(68,181,'マウスピース図鑑',91,ivory,'start',ser,6,700)
s+=type(2225,72,'EQUIPMENT     /     #5858',23,'9aa7be','end',sans,4)
s+=type(2224,177,'Mouthpieces',87,pale,'end','Noto Serif Display',1)
for(let row=0;row<4;row++){
 const y=260+row*631,c=colors[row]
 s+=`<path d="M74 ${y-14}l10 -10 10 10 -10 10z" fill="#${c}"/>`
 s+=type(114,y,series[row],36,c,'start','Noto Sans CJK JP',3,700)
 s+=type(140+series[row].length*39,y-3,eng[row],25,c,'start',sans,5)
 s+=line(184+series[row].length*39+eng[row].length*21,y-14,2225)
 for(let j=0;j<5;j++){
    const i=row*5+j, item=items[i], x=258+j*446, cy=y+262
    s+=`<ellipse cx="${x}" cy="${cy}" rx="280" ry="266" fill="url(#halo)"/>`
    s+=`<ellipse cx="${x-52}" cy="${cy+206}" rx="173" ry="22" fill="url(#floor)"/>`
    s+=picture(item.file,x-96,cy-256,192,512,`transform="rotate(30 ${x} ${cy})"`)
    const center=x-38*item.name.length/2-5
    s+=type(center-12,y+562,name(item,i),32,c,'end',sans,1,700)
    s+=type(center+9,y+562,item.name,38,ivory,'start','Noto Sans CJK JP',0,500)
 }
}
s+=line(75,2740,2225)
s+=type(76,2785,'BLENDER     /     20 DESIGNS',23,pale,'start',sans,4,700)
s+=type(2225,2785,'全長  66.4 mm      ｜      内径  6.8 mm',25,'b8c2d7','end','Noto Sans CJK JP',2)
render('Catalog',s)
let b=open(880,490)+`<defs><linearGradient id="shaft" x2="0" y2="1"><stop stop-color="#625c64"/><stop offset=".24" stop-color="#fffcf9"/><stop offset=".5" stop-color="#999aa1"/><stop offset=".78" stop-color="#4c4a50"/><stop offset="1" stop-color="#95959d"/></linearGradient></defs><rect width="880" height="490" fill="#1c2130"/>`
b+=type(25,42,'装着イメージ',22,ivory,'start',ser,1,700)+type(850,42,'口側 46 px   /   側面',14,pale,'end')
b+=line(25,62,852)
for(const [i,p] of items.entries()){
 const x=25+i%5*168,y=105+Math.floor(i/5)*98
 b+=`<rect x="${x}" y="${y-12}" rx="3" width="35" height="24" fill="#0c0d12"/><path d="M ${x+34} ${y-11} l21 1 v20 l-21 1z" fill="url(#shaft)"/>`
 const width=46/(p.side.joint[1]-p.side.end[1])*288, height=width*760/288
 b+=picture(p.side.file,-width/2,-height*p.side.joint[1]/760,width,height,`transform="translate(${x+97} ${y}) rotate(90)"`)
 b+=type(x+71,y+38,name(p,i)+'   '+p.name,14,ivory,'middle')
}
render('Fit-46px',b)

execFileSync('convert',['Catalog.png','-resize','1060x','-quality','91','compact.jpg'])
