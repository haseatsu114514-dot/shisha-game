import { cardPortrait, originalPortrait, renderActor } from "./ghost-portraits.js";
import { designs } from "./ghost-designs.js";

// [顔中心x, 目の高さy, 顔枠の辺] を元画像の幅に対する百分率で指定。
// 最初の5人は v8 で調整済み。追加9人は standing-frames.js と manifest の顔枠に合わせる。
const positions = {
  hajime: [55.1, 20.5, 23.5], naru: [46.2, 18.9, 22.3], ageha: [53.6, 37.4, 22.9],
  adam: [46.2, 18.5, 23.2], minto: [46.7, 21.3, 23.7],
  kuraudo: [52.7, 17.6, 23], dr_charcoal: [36.6, 19.2, 21.9],
  samechan: [51.9, 24.4, 27.5], mashiro: [49.6, 21.9, 28.9],
  ayatori: [47, 21.8, 22.8], kumicho: [51.8, 16.7, 24.1],
  rio: [47.3, 18.2, 20.4], hiyori: [56.7, 31.4, 21], sumi: [46.4, 17.3, 22.2],
};

// 表情によって人物が身を乗り出す場合は、その絵の目の位置を使う。
const alternatePositions = {
  hajime_smug: [53.1, 20.9, 23.5], minto_smile: [46.7, 21.9, 23.7],
  ageha_smile: [53.9, 38.5, 22.9], ageha_serious: [53.5, 38.3, 22.9], ageha_surprise: [53.7, 37.7, 22.9],
  naru_smile: [48.2, 18.3, 22.3], adam_intense: [47.5, 19.4, 23.2],
  kuraudo_serious: [54.6, 18.6, 23], dr_charcoal_evil: [40.8, 20.4, 21.9],
  samechan_ventriloquism: [53.1, 23.2, 27.5], mashiro_surprise: [49.7, 21.3, 28.9],
  ayatori_smug: [42.1, 23, 22.8], kumicho_smile: [51.9, 17.1, 24.1],
  rio_serious: [47.2, 18.8, 20.4], hiyori_sad: [56, 31.7, 21], sumi_serious: [45.9, 18.5, 22.2],
};

const cssColors = ["#ffdc55", "#ff72b7", "#77ffed"];
const colors = ["#ff7295", "#75e5d1", "#ffca61", "#b79bff", "#ef9c5e", "#7cc3ff"];
const pending = new WeakMap();

async function image(path) {
  if (!path) return null;
  const pic = new Image();
  pic.src = new URL("../../img/" + path, import.meta.url).href;
  await pic.decode();
  return pic;
}

async function actorImage(icon, face) {
  const src = cardPortrait(icon, face);
  try {
    return await image(src.slice(4));
  } catch (error) {
    const original = originalPortrait(icon, face);
    if (src === original) throw error;
    return image(original.slice(4));
  }
}

// URL に保存される既存のひとことは変更せず、画像の上段だけを指定する。
const upperLines = [
  "今までで", "最後のひと吸いまで", "おい 勝ち方は", "こいつはちょっと", "お前の一台も",
  "真っ向勝負と", "どんな香りか", "ほう 勝てると", "みんとに", "負けたら泣いちゃうかも",
  "さあ 限界を", "君の仮説を", "勝利は", "コロちゃんも", "七つの海から", "お主の分も",
  "負けたら わしが", "負けたら……", "葉の声を", "君の一口目の", "私が煙に", "勝負？ 受けて立つに",
  "負けたら儚く散るの", "お前の一台", "いい火が", "師匠に遠慮なんて", "店を開ける前に",
];
function headline(line, variants) {
  const original = variants.find(d => d.line === line);
  if (original) return original;
  const parts = line.split("\n");
  if (parts.length > 1) return { first: parts[0], last: parts.slice(1).join("") };
  const upper = upperLines.find(part => line.startsWith(part) && part !== line);
  if (upper) return { first: upper, last: line.slice(upper.length).trimStart() };
  const spaces = Array.from(line.matchAll(/\s+/g), match => match.index);
  if (spaces.length) {
    const mid = line.length / 2;
    const at = spaces.reduce((a, b) => Math.abs(a - mid) <= Math.abs(b - mid) ? a : b);
    return { first: line.slice(0, at), last: line.slice(at).trimStart() };
  }
  if (line.startsWith("負けたら")) return { first: "負けたら", last: line.slice(4) };
  const chars = Array.from(line);
  const at = Math.floor(chars.length / 2);
  return { first: chars.slice(0, at).join(""), last: chars.slice(at).join("") };
}

// mode=file の recipe は「フレーバー名 8g」を改行で連結する。
// mode=lead は主役と残りの種類数を表示。非公開時は recipe を渡さない。
export async function paintCard(canvas, {
  icon, variant = 0, skin: requestedSkin, name = "", title = "", line: caption,
  lead = "本文のURLから", recipe = "", mode, hero = false,
}) {
  const token = {};
  pending.set(canvas, token);
  const variants = Object.hasOwn(designs, icon) && designs[icon];
  if (!variants) throw new Error("この選手のカードは表示できません");
  const chosen = variants[variant] || variants[0];
  const skin = [0, 1, 2].includes(requestedSkin) ? requestedSkin : chosen.skin;
  const text = caption ?? chosen.line;
  const d = headline(text, variants);
  const mixName = title || (name ? name + "のミックス" : "");
  const showRows = !hero && (mode === "file" || (!mode && recipe.includes("\n")));
  const rows = showRows ? recipe.split(/\r?\n/).map(row => row.trim()).filter(Boolean) : [];
  const mainRow = !hero && (mode === "lead" || (!mode && !showRows)) ? recipe : "";
  const fonts = document.fonts?.load('900 48px "Suien Gothic"', text + mixName + lead + recipe + "挑む種").catch(() => {});
  const [person, vessel, bowl, lid, brand, city, plume, sky] = await Promise.all([
    actorImage(icon, chosen.face).then(renderActor), image("ui/served/served_pro.webp"),
    image("ui/served/hagal_80beat-deep.webp"), image("ui/served/tanukish_lid.webp"),
    image(!hero && "ui/versus/logo.svg"),
    image(skin !== 2 && "ui/versus/midnight.svg"), image(skin === 1 && "ui/versus/plume.svg"),
    image(skin === 2 && "ui/versus/rooftop.svg"), fonts,
  ]);
  // 表情を連続で選んでも、遅く届いた前の画像が最終選択を上書きしない。
  if (pending.get(canvas) !== token) return;
  const w = 1200, h = hero ? 900 : rows.length ? Math.min(1500, 1126 + rows.length * 125) : 1118;
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d", { alpha: false });
  const rect=(x,y,W,H,col)=>{ctx.fillStyle=col;ctx.fillRect(x,y,W,H)}
  function poly(points,fill){ctx.beginPath();points.forEach(([x,y])=>ctx.lineTo(x,y));ctx.closePath();ctx.fillStyle=fill;ctx.fill()}
  function line(x,y,X,Y,col,width=3){ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(X,Y);ctx.lineWidth=width;ctx.strokeStyle=col;ctx.stroke()}
  function txt(t,x,y,size,color,max,align='left',edge=0,ink='#170a27'){
    ctx.font='900 '+size+'px "Suien Gothic","Noto Sans CJK JP",sans-serif';ctx.textAlign=align;ctx.lineJoin='round'
    if(edge){ctx.strokeStyle=ink;ctx.lineWidth=edge;ctx.strokeText(t,x,y,max)}
    ctx.fillStyle=color;ctx.fillText(t,x,y,max)
  }
  const gradient=(y,Y,...cols)=>{const a=ctx.createLinearGradient(0,y,0,Y);cols.forEach((c,i)=>a.addColorStop(i/(cols.length-1),c));return a}
  const accent=cssColors[skin]
  const star=(x,y,r,c='#fffee4')=>poly([[x,y-r*1.55],[x+r*.17,y-r*.2],[x+r,y],[x+r*.17,y+r*.2],[x,y+r*1.55],[x-r*.17,y+r*.2],[x-r,y],[x-r*.17,y-r*.2]],c)
  const circle=(x,y,r,c)=>{ctx.fillStyle=c;ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fill()}
  rect(0,0,w,h,'#100922')
  ctx.save();ctx.beginPath();ctx.rect(0,0,w,900);ctx.clip()
  if(skin===0){
      rect(0,0,w,900,gradient(0,880,'#ffdf70','#ff9145','#b11457'))
      for(let i=0;i<32;i++){
        const a=i*Math.PI/16
        poly([[386,336],...[a,a+.092].map(u=>[386+1200*Math.cos(u),336+1200*Math.sin(u)])],'#fff2ad80')
      }
      for(let x=0;x<1200;x+=18)for(let y=0;y<904;y+=18)circle(x,y+((x/18)%2)*9,3.9,'#55133944')
      poly([[855,0],[1200,0],[1200,900],[466,900]],'#311249')
      poly([[869,0],[1200,0],[1200,900],[484,900]],gradient(0,900,'#9c245d','#481f7a','#120c32'))
      ctx.drawImage(city,630,410,970,490)
      line(872,0,476,900,'#ffefa3',8)
      for(let x=705;x<1230;x+=55)line(x,749,x-110,909,'#d98cfa6e',4)
  }else if(skin===1){
      rect(0,0,w,900,gradient(0,840,'#221057','#6934a0','#fe668a','#210f49'))
      for(let i=1;i<80;i++)circle((i*951.5)%1200,(i*127)%540,i%3+1,'#fff9ee9a')
      ctx.save();ctx.beginPath();ctx.arc(312,422,295,0,7);ctx.clip()
      for(let j=0;j<605;j+=25)rect(0,124+j,710,Math.min(26,30-j*.033),gradient(124,717,'#ffef9c','#ff966e','#fc307e'))
      ctx.restore()
      ctx.drawImage(city,0,326,w,468)
      rect(0,685,w,215,gradient(685,900,'#300853','#160827'))
      for(let i=-8;i<=15;i++)line(351,685,351+i*170,920,'#cf69ff80',3)
      for(let i=0;i<9;i++)line(0,689+i*i*3.6,1200,689+i*i*3.6,'#f26dea8c',3)
      ctx.globalAlpha=.76;ctx.drawImage(plume,-180,536,1010,364);ctx.globalAlpha=1
  }else{
      rect(0,0,w,900,gradient(0,900,'#100b35','#462575','#2b1249'))
      for(let i=-8;i<17;i++){
        const y=i*80
        poly([[0,y+236],[1200,y-90],[1200,y-78],[0,y+251]],i%3?'#7152f483':'#ef447aba')
      }
      poly([[0,0],[530,0],[832,900],[0,900]],gradient(10,850,'#59fff1','#1598ba','#152978'))
      for(let y=0;y<900;y+=13)line(0,y,530+y*.33,y,'#28296855',4)
      poly([[487,0],[555,0],[859,900],[787,900]],'#100e2d')
      line(540,0,844,900,'#53fff1',11)
      ctx.drawImage(sky,0,625,1200,275)
      for(let j=0;j<3;j++)poly([[938+j*74,680],[983+j*74,680],[887+j*74,860],[842+j*74,860]],'#b682eb90')
  }
  const [px, py, z] = alternatePositions[icon + "_" + chosen.face] || positions[icon];
  const size = [54300, 52000, 54500][skin] / z;
  const hx=[332,872,329][skin],hy=[302,301,298][skin]+(icon==='ageha'?12:0)
  ctx.save();ctx.imageSmoothingEnabled=false
  ctx.shadowColor='#1e092d';ctx.shadowOffsetX=(skin===1?-14:14);ctx.shadowOffsetY=10
  ctx.drawImage(person,hx-size*px/100,hy-size*py/100,size,size*person.height/person.width)
  ctx.restore()
  const rh=786,rw=rh*.632,rx=skin===1?-13:719,ry=74,cx=rx+rw/2
  ctx.save();ctx.shadowColor='#ffecbd';ctx.shadowBlur=15
  ctx.drawImage(vessel,rx,ry,rw,rw*vessel.naturalHeight/vessel.naturalWidth)
  for(const [im,k,delta] of [[bowl,.2829,0],[lid,.2376,-.0963]]){
    const H=k*rh,W=H*im.naturalWidth/im.naturalHeight
    ctx.drawImage(im,cx-W/2,ry+rh*.1072-H/2+delta*H,W,H)
  }
  ctx.restore()
  if(!hero){const lx=[545,362,523][skin];ctx.drawImage(brand,lx,9,358,195)}
  if(skin===0){star(762,297,30);star(813,361,13);star(1100,540,24)}
  if(skin===1){star(87,413,30);star(401,338,39);star(455,292,12);star(1001,66,20)}
  if(skin===2){
    for(let i=0;i<2;i++){
      const x=557+i*71,y=547-i*24
      poly([[x,y],[x+208,y-92],[x+208,y-72]],i%2?'#fffde8c9':'#afffea90')
    }
  }
  if (text) {
    ctx.save()
    const left=[94,466,60][skin],len=[678,690,730][skin]
    ctx.translate(left,691);ctx.rotate([-.091,-.058,-.126][skin]);ctx.transform(1,0,-.138,1,0,0)
    const under=skin===0?'#a30943':skin===1?'#bb045d':'#083da3'
    if(skin===2){
      const span=Math.min(len,104*d.first.length);poly([[-30,-110],[span+63,-110],[span+7,23],[-31,23]],'#131031')
      line(-25,-118,span+72,-118,'#8dfff3',8)
    }else{
      rect(-29,-108,Math.min(len+47,104*d.first.length+48),139,'#150c2a')
      rect(-29,-108,10,139,accent)
    }
    txt(d.first,5,0,101,'#fff9ec',len)
    const lastSize=d.last.length<=4?181:155
    const end=skin===1?len*.51:0,align=skin===1?'center':'left'
    const bright=skin===0?['#fffba5','#ffd438']:skin===1?['#fff4f7','#ff88c7']:['#d3fff7','#35fbe4']
    txt(d.last,end+3,183,lastSize,under,len+31,align,27)
    txt(d.last,end,166,lastSize,gradient(46,164,...bright),len+31,align,14)
    ctx.restore();
  }
  ctx.restore();
  if (hero) return canvas;

  rect(0, 866, w, 34, gradient(866, 900, "#10092200", "#100922"));
  rect(0, 900, w, h - 900, gradient(900, 1118, "#291443", "#130b29"));
  line(0, 900, w, 900, accent, 6);
  const zone = lead ? 656 : w - 84;
  const extra = mainRow.length > 17 && mainRow.match(/^(.*?)\s*(?:[＋+]\s*)?(ほか\s*\d+\s*種)$/);
  if (!mainRow && !rows.length) {
    txt(mixName, 42, 1043, 94, "#fff5dc", zone);
  } else if (extra) {
    txt(mixName, 42, 983, 73, "#fff5dc", zone);
    txt(extra[1], 42, 1044, 52, accent, zone);
    txt(extra[2], 42, 1097, 48, accent, zone);
  } else {
    txt(mixName, 42, 1004, 82, "#fff5dc", zone);
    if (mainRow) txt(mainRow, 42, 1082, 57, accent, zone);
    if (rows.length) txt(rows.length + "種  ／  12g", 42, 1080, 54, accent, zone);
  }

  if (lead) {
    const edge = [[761,920],[1169,920],[1169,1078],[1144,1103],[736,1103],[736,945]];
    poly(edge, "#a33d28");
    poly(edge.map(([x, y]) => [x, y - 10]), gradient(911, 1093, "#fff39b", "#ffdc49", "#ffbb28"));
    poly([[1118,910],[1169,910],[1169,1068],[1144,1093],[1055,1093]], "#ff9927");
    line(764, 916, 1164, 916, "#fffada", 7);
    txt(lead, 941, 971, 49, "#471a36", 345, "center");
    txt("挑む", 930, 1071, 105, "#190b2d", 264, "center");
    poly([[1111,982],[1150,1011],[1111,1040]], "#271132");
  }
  if (rows.length) {
    const step = (h - 1138) / rows.length;
    const size = Math.min(74, step * .85);
    rows.forEach((row, i) => {
      const y = 1110 + step * i;
      const baseline = y + step / 2 + size * .34;
      const grams = row.match(/^(.*?)\s*(\d+(?:\.\d+)?\s*[gｇ])$/i);
      if (i) line(45, y, 1156, y, "#473665", 2);
      rect(44, y + step * .22, 11, step * .56, colors[i % colors.length]);
      txt(grams ? grams[1] : row, 82, baseline, size, "#fff7ed", grams ? 898 : 1069);
      if (grams) txt(grams[2], 1151, baseline, size, accent, 156, "right");
    });
  }
  return canvas;
}
