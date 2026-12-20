import { room } from './scene.js';
import { furniture } from './furniture.js';

// Each cutout uses the visible part of the game's 896 x 1200 illustration.
// [centre x, top, bottom] in the original, for normal and smiling poses.
export const shops = [
  { id:'tonari', name:'tonari', background:'bg_tonari_inside_night', people:[
    { id:'tsumugi', name:'つむぎ', x:-.45, z:3.42, h:1.54, crop:[[440,298,1176],[429,296,1176]],
      lines:['……はじめさん。ちょっと、そのままで。','窓に映ったランプが、肩に乗ってて。……今、描いてます。'] },
    { id:'sumi', name:'スミさん', x:.88, z:5.1, h:1.82, crop:[[466,96,1177],[442,96,1177]],
      lines:['はじめ、たまにはそっちのソファに座ってみろ。','な？　そこからだと、俺の手元までよく見えるだろ。'] }
  ] },
  { id:'peppermint', name:'PEPPERMINT', background:'peppermint', people:[
    { id:'minto', name:'みんと', x:.21, z:3.31, h:1.56, crop:[[508,233,1175],[483,226,1175]],
      lines:['はじめくんっ、ハートのクッション、ぎゅってしてみて♡','ふふっ。やっと肩の力、抜けたね♪'] }
  ] },
  { id:'kemuriya', name:'KEMURIYA', background:'kemurikusa', people:[
    { id:'naru', name:'なる', x:-.28, z:3.72, h:1.76, crop:[[478,118,1177],[489,117,1177]],
      lines:['お、はじめ。奥の棚の本、気になるか？','菓子の本なら、バニラのとこだけ開き癖がついてるぜ。'] }
  ] }
];

export function shopInterior(shop, pipe) {
  const scene = room();
  const { box, cylinder, quad, art, block, shadow, lights } = scene;
  const { sofa, table, stool, plant } = furniture(scene, shop.id);
  const night = shop.id === 'tonari', mint = shop.id === 'peppermint';
  const side = night ? 1 : -1; // which side the bar is on
  const trim = mint ? '#86ae9d' : night ? '#64301e' : '#512a1b';
  const panel = mint ? '#a2c6b4' : night ? '#984825' : '#945027';
  const wall = mint ? '#ffe1bd' : night ? '#efad75' : '#b5774e';
  const metal = mint ? '#cd8b50' : '#59301c';
  const counter = mint ? '#fff0d6' : '#cf7135';

  // Room shell and wall panels.
  box(0,3.35,4.25,5.82,.1,8.5,mint?'#ffe7cb':night?'#cf8952':'#845035');
  for(const n of [-1,1]) {
    const x=2.95*n, z=4.25+4.3*n;
    box(x,1.65,4.25,.1,3.3,8.5,wall);
    box(0,1.65,z,5.8,3.3,.1,wall);
    for(const [y,h] of [[.07,.14],[3.21,.18]]) {
      box(2.87*n,y,4.25,.08,h,8.5,trim);
      box(0,y,4.25+4.22*n,5.8,h,.08,trim);
    }
    if (mint) {
      box(2.88*n,.47,4.25,.06,.94,8.5,trim);
      box(0,.47,4.25+4.23*n,5.8,.94,.06,trim);
      for(let j=0;j<11;j++) box(2.85*n,.48,.39+j*.77,.03,.74,.71,panel);
      for(let j=0;j<8;j++) box(-2.54+j*.725,.48,4.25+4.2*n,.68,.74,.03,panel);
    }
    for(const k of [-1,1]) box(n*2.84,1.65,4.25+k*4.18,.13,3.3,.15,trim);
  }
  box(0,-.04,4.25,5.8,.072,8.5,trim);
  const boards = night ? 26 : 10;
  const width=5.8/boards;
  for(let i=0;i<boards;i++) {
    const x=i*width-2.9;
    for(let z=0; z<8.5;) {
      const length = z === 0 ? .75+(i*7%6)*.38 : 2.7;
      const end = Math.min(8.5, z+(night ? length : .58));
      const patch=night?[868,811,66,119]:mint?[26,1009,109,69]:[1050,818,222,128];
      art([x,0,end],[x+width-.003,0,end],[x+width-.003,0,z],[x,0,z],patch,.94+.043*Math.sin(i*12+z));
      z=end;
    }
  }

  // Paintings, window glass, books and shelving use details from the shop's own art.
  function frame(axis,offset,y,w,h,patch,depth=.065,bright=1) {
    const p = (dx,dy,d) => axis==='rear' ? [offset+dx,y+dy,8.5-d]
      : axis==='entry' ? [offset-dx,y+dy,d]
      : [axis*(2.9-d),y+dy,offset+axis*dx];
    const wide=typeof axis==='string';
    box(...p(0,0,depth/2),wide?w+.075:depth,h+.075,wide?depth:w+.075,trim);
    const edge=(i,j)=>p(i*w/2,j*h/2,depth+.002);
    art(edge(-1,1),edge(1,1),edge(1,-1),edge(-1,-1),patch,bright,true);
    if(h>1.1) box(...p(0,-h/2-.022,depth),wide?w+.15:.13,.06,wide?.13:w+.15,panel);
  }
  const print=night?[710,245,64,99]:mint?[1728,277,94,124]:[1700,232,87,203];
  frame('entry',-1.76,1.8,.62,.88,print);
  frame('entry',1.76,1.8,.62,.88,night?[290,254,60,132]:mint?[1204,287,78,117]:[1606,264,64,162]);
  box(0,1.14,.08,1.36,2.28,.16,trim);
  box(0,1.1,.17,1.17,2.2,.035,panel);
  box(0,1.54,.2,.88,.87,.04,trim);
  box(0,1.54,.23,.81,.8,.028,night?'#263150':'#f9c788');
  box(.45,.95,.24,.05,.31,.08,'#e4a451');
  if(night) {
    for (const z of [1.65,4.38,7.06]) frame(-1,z,1.89,1.72,1.91,[1072,258,176,158],.105,1.12);
    for (const z of [2.99,5.72]) frame(-1,z,1.83,.41,.63,print);
    frame('rear',1.81,1.8,1.58,1.55,[1072,259,176,158],.1,1.12);
    frame('rear',-1.57,1.91,.68,1.01,print);
    box(-.14,1.82,8.3,1.53,.07,.36,panel);
    for(const x of [-.66,-.28,.13,.41]) plant(x,8.27,x<0 ? .54 : .42,1.855);
  } else if(mint) {
    frame('rear',1.25,1.98,2.51,1.97,[1300,98,395,384],.09);
    frame('rear',-1.54,1.31,1.24,2.55,[992,166,192,501],.1);
    frame('rear',-.52,1.98,.53,.79,[1199,284,89,126]);
    for(const z of [1.9,5.85]) frame(1,z,1.98,2.57,1.9,[1301,98,395,384],.09);
    frame(1,3.9,1.92,.52,.75,print);
  } else {
    frame('rear',-.1,1.09,1.58,2.14,[1022,333,172,249],.27);
    block(-.1,8.34,1.7,.32);
    frame('rear',-1.79,1.14,1.11,2.18,[733,292,110,175],.11);
    for(const [z,patch] of [[1.94,[1837,180,76,263]],[3.76,print],[5.52,[1607,269,64,161]],[7.24,print]])
      frame(1,z,1.9,.73,1.19,patch);
    for(const x of [-1.69,1.69]) box(x,3.08,4.25,.21,.19,8.5,'#846047');
    for(let z=.5; z<8; z+=1.27) box(0,3.14,z,5.8,.05,.05,metal);
  }

  // Counter, cabinets, and bar seats. Leave a gap at the end of the bar.
  const bx = 1.98*side;
  block(bx,3.87,.84,5.72);
  block(2.74*side,3.87,.32,5.9);
  shadow(bx,3.87,1.6,6.52);
  box(bx,.49,3.87,.73,.98,5.62,trim);
  box(bx,1.015,3.87,.84,.09,5.72,counter);
  box(bx,.93,3.87,.77,.03,5.68,metal);
  box(bx,.2,3.87,.82,.03,5.65,'#c88749');
  for(let i=0;i<8;i++) {
    box(1.61*side,.54,1.43+i*.7,.04,.64,.62,panel);
    box(1.58*side,.54,1.43+i*.7,.025,.54,.525,trim);
  }
  for(const z of [1.58,2.63,3.68,6.18]) {
    stool(1.24*side,z);
    block(1.24*side,z,.42,.42);
  }
  for(let i=0;i<3;i++) {
    const z=1.96+i*1.94;
    if(night) {
      box(2.74,.49,z,.32,.98,1.93,panel);
      for(const dz of [-.47,.47]) {
        box(2.72,2.44,z+dz,.36,1.24,.935,trim);
        box(2.527,2.44,z+dz,.03,1.1,.82,panel);
        box(2.49,1.98,z+dz*.22,.06,.072,.06,'#cc9344');
      }
      box(2.65,1.795,z,.14,.022,1.89,'#ffde89');
      box(2.87,1.41,z,.065,.91,1.93,trim);
      for(const height of [1.02,1.39]) {
        box(2.74,height,z,.33,.045,1.92,counter);
        for(let j=0; j<7; j++) {
          const at=z+.238*(j-3);
          const color=['#a2592c','#66382c','#926334'][(j+i)%3];
          cylinder(2.73,height+.127,at,.081,.081,.21,color,8);
          cylinder(2.73,height+.239,at,.085,.085,.036,'#402925',8);
          box(2.65,height+.131,at,.012,.062,.10,'#ecc497');
        }
      }
    } else {
      frame(side,z,1.93,1.78,1.89,mint?[366,89,235,428]:[76,13,346,474],.18);
    }
  }
  plant(bx,1.3,.54,1.06);
  for(const z of [2.98,5.59]) {
    scene.props.push({image:pipe,top:32/1120,bottom:1051/1120,x:bx,z,y:1.06,w:.39,h:.61});
    shadow(bx,z,.35,.35,1.063);
  }

  // Lounge seating.
  for(const z of [2.4,5.56]) {
    const x=-2.39*side, tx=-1.4*side;
    sofa(x,z,2.62,night?'left':'right');
    block(x,z,.84,2.62);
    table(tx,z,.74,1.59);
    block(tx,z,.74,1.59);
    if(night) {
      scene.props.push({image:pipe,top:32/1120,bottom:1051/1120,x:tx+.08,z:z-.4,y:.48,w:.34,h:.54});
      shadow(tx+.08,z-.4,.32,.32,.483);
    }
  }
  const endX=night?-.48:1.55;
  sofa(endX,7.99,night?3.12:2.15,'back');
  block(endX,7.99,night?3.12:2.15,.84);
  table(endX,7.08,1.38,.66);
  block(endX,7.08,1.38,.66);
  for(const [x,z] of [[-side*2.36,.52],[side*2.37,7.96],[-side*2.47,7.44]]) {
    if(!night && x>0 && z>7) continue;
    plant(x,z,1.68);
    block(x,z,.39,.39);
  }
  if(night || mint) {
    const panel=(w,d,y,color) => quad([-w,y,4-d],[w,y,4-d],[w,y,4+d],[-w,y,4+d],color);
    panel(1.24,2.91,.002,mint?'#e79582':'#873735');
    panel(1.2,2.87,.003,mint?'#fcdbb7':'#f4b772');
    panel(1.18,2.85,.004,mint?'#a5b8a1':'#472f38');
    quad([-1.14,.006,1.19],[1.14,.006,1.19],[1.14,.006,6.81],[-1.14,.006,6.81],'#ffffff',-1);
  }

  // Pendants. Wrap mosaic glass from the painting around each faceted shade.
  const glass=[[682,96,57,49],[605,40,59,34],[798,68,55,36],[920,135,38,30],[1033,111,62,38]];
  const rows=night?4:3;
  for(let i=0;i<rows;i++) for(let j=0;j<3;j++) {
    const x=(j-1)*1.57 + (night ? (i%2 ? .45 : -.45) : 0);
    const z=2.25+i*(night?1.59:2.13)+j*.27;
    const y=2.42+.16*((i+j*2)%3);
    const radius=night ? .191 : mint ? .189 : .069;
    cylinder(x,(3.3+y)/2,z,.011,.011,3.3-y,metal,6);
    cylinder(x,3.253,z,.043,.078,.094,metal,10);
    cylinder(x,y+radius*.94,z,radius*.53,.047,.125,metal,10);
    const patch=night?glass[(i*3+j)%5]:mint?[183,83,94,41]:[499,75,18,40];
    const shape=night?[.46,.86,1,.92,.47]:mint?[.27,.63,.84,.93,1]:[.39,.65,.98,.9,.4];
    const height=night ? .28 : mint ? .24 : .19;
    for(let k=0;k<4;k++) for(let n=0;n<16;n++) {
      const point=(a,b)=>[x+Math.sin(a*Math.PI/8)*shape[b]*radius,y+height*(.5-b/4),z+Math.cos(a*Math.PI/8)*shape[b]*radius];
      const [u,v,w,h]=patch;
      art(point(n,k),point(n+1,k),point(n+1,k+1),point(n,k+1),
        [u+n%8*w/8,v+k*h/4,w/8,h/4],1.21,true);
    }
    cylinder(x,y-height/2,z,radius*shape[4],radius*shape[4],.022,night?metal:'#fff5c9',16);
    if(night) cylinder(x,y-.206,z,.015,.061,.112,metal,8);
    lights.push({ x,y:y-.78,z,w:1.56,h:1.56 });
  }
  for(const {x,z} of shop.people) {
    shadow(x,z,.93,.5,.011,.66);
    shadow(x,z,.52,.17,.013,.64);
  }
  return scene;
}
