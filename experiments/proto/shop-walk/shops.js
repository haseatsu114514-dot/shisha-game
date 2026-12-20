import { pendants } from './pendants.js';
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
  const { box, rounded, lathe, cylinder, quad, art, block, shadow, lights } = scene;
  const { sofa, table, stool, plant } = furniture(scene, shop.id);
  const night = shop.id === 'tonari', mint = shop.id === 'peppermint';
  const side = night ? 1 : -1; // which side the bar is on
  const trim = mint ? '#86ae9d' : night ? '#503123' : '#512f22';
  const panel = mint ? '#a2c6b4' : night ? '#734226' : '#834b2d';
  const wall = '#946046';
  const metal = mint ? '#cd8b50' : '#59301c';
  const counter = mint ? '#fae8dc' : '#ac693c';

  // Tonari's exposed timber, plaster cornice in PEPPERMINT, concrete in KEMURIYA.
  const wood = mint ? null : 'wood';
  const oak = mint ? null : 'woodX';
  const bronze = mint ? '#dcad6c' : '#956239';
  const plaster = mint ? '#eedac4' : '#97694d';
  box(0,3.35,4.25,5.82,.1,8.5,mint?'#e8dfce':night?'#4d2b1a':'#938578','plaster');
  for(const n of [-1,1]) {
    const x=2.95*n, z=4.25+4.3*n;
    box(x,1.65,4.25,.1,3.3,8.5,night?wall:plaster,night?'wood':'plaster');
    box(0,1.65,z,5.8,3.3,.1,night?wall:plaster,night?'wood':'plaster');
    for(const [y,h] of [[.07,.14],[3.21,.18]]) {
      box(2.87*n,y,4.25,.08,h,8.5,trim,mint?null:'woodZ');
      box(0,y,4.25+4.22*n,5.8,h,.08,trim,oak);
    }
    if (mint) {
      box(2.88*n,.47,4.25,.06,.94,8.5,trim);
      box(0,.47,4.25+4.23*n,5.8,.94,.06,trim);
      for(let j=0;j<11;j++) rounded(2.85*n,.48,.39+j*.77,.04,.74,.71,.018,panel);
      for(let j=0;j<8;j++) rounded(-2.54+j*.725,.48,4.25+4.2*n,.68,.74,.04,.018,panel);
      for(const [i,h] of [[0,.95],[1,3.11],[2,3.2],[3,3.26]]) {
        const d=.095+i*.056;
        rounded(n*(2.9-d/2),h,4.25,d,.048,8.5,.019,i===2?bronze:panel,i===2?'metal':null);
        rounded(0,h,4.25+n*(4.25-d/2),5.8,.048,d,.019,i===2?bronze:panel,i===2?'metal':null);
      }
    }
    for(const k of [-1,1]) box(n*2.81,1.65,4.25+k*4.09,.18,3.3,.22,trim,wood);
  }
  if(night) {
    for(let i=0;i<24;i++) {
      const c=['#694734','#68402b','#53341f','#61402e','#5a3827'][i%5];
      box(-2.9+(i+.5)*5.8/24,3.3,4.25,5.8/24-.006,.035,8.5,c,'woodZ');
    }
    for(const x of [-2.28,-1.14,0,1.14,2.28]) rounded(x,3.23,4.25,.117,.134,8.5,.008,'#5a3521','woodZ');
    for(const z of [1.58,4.24,6.96]) {
      rounded(0,3.14,z,5.8,.204,.192,.012,'#70432a','woodX');
      for(const n of [-1,1]) {
        box(2.62*n,3.02,z,.64,.085,.205,trim,'woodX');
        box(2.44*n,3.12,z,.075,.185,.208,'#4a342a','metal');
      }
    }
  }
  box(0,-.04,4.25,5.8,.072,8.5,mint?'#c8b199':'#362115');
  const boards = night ? 30 : 9;
  const width=5.8/boards;
  for(let i=0;i<boards;i++) {
    const x=i*width-2.9;
    for(let z=0; z<8.5;) {
      const length = z === 0 ? .75+(i*7%6)*.38 : 2.7;
      const end = Math.min(8.5, z+(night ? length : width));
      const floor = night ? ['#966343','#825431','#89583a','#825139'][i%4] : mint?'#e5cdb7':'#a07a5f';
      box(x+width/2,-.01,(z+end)/2,width-.003,.02,end-z-.003,floor,night?'woodZ':'tile');
      z=end;
    }
  }

  // Paintings, window glass, books and shelving use details from the shop's own art.
  function frame(axis,offset,y,w,h,patch,depth=.065,bright=1,photo=false) {
    const p = (dx,dy,d) => axis==='rear' ? [offset+dx,y+dy,8.5-d]
      : axis==='entry' ? [offset-dx,y+dy,d]
      : [axis*(2.9-d),y+dy,offset+axis*dx];
    const wide=typeof axis==='string';
    rounded(...p(0,0,depth/2),wide?w+.075:depth,h+.075,wide?depth:w+.075,.014,trim,wood);
    const edge=(i,j)=>p(i*w/2,j*h/2,depth+.002);
    art(edge(-1,1),edge(1,1),edge(1,-1),edge(-1,-1),patch,bright,true,photo);
    if(h>1.1) box(...p(0,-h/2-.022,depth),wide?w+.15:.13,.06,wide?.13:w+.15,panel,wide?oak:wood);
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
    // A second frame in front of the glass gives the sash and sill real depth.
    function windowBay(rear,offset) {
      const z=rear?8.34:offset, x=rear?offset:-2.74;
      const frameWood=(u,y,w,h,d) => rounded(x+(rear?u:0),y,z+(rear?0:u),
        rear?w:d,h,rear?d:w,.008,'#48312a',rear?'woodX':'woodZ');
      frame(rear?'rear':-1,offset,1.85,2.05,1.86,[84,734,395,246],.128,1.18,true);
      for(const u of [-1,1]) frameWood(u,1.85,.071,1.92,.107);
      for(const y of [.92,2.78]) frameWood(0,y,2.1,.066,.123);
      frameWood(0,.858,2.22,.072,.282);
      frameWood(0,2.34,2.04,.043,.074);
    }
    for (const z of [1.65,4.38,7.06]) windowBay(false,z);
    for (const z of [2.99,5.72]) frame(-1,z,1.83,.39,.63,print);
    windowBay(true,1.60);
    frame('rear',-1.87,1.93,.74,1.06,print,.088,.77);
    // Hand-thrown pots and a trailing vine on the back shelf.
    rounded(-.42,1.76,8.31,1.72,.094,.37,.014,panel,'woodX');
    box(-.42,1.709,8.32,1.52,.018,.064,'#ffd199','light');
    for (const x of [-1.05,.18]) {
      box(x,1.64,8.41,.042,.21,.075,bronze,'metal');
      plant(x,8.29,x<0 ? .62 : .48,1.807);
    }
    for(const [x,h,color] of [[-.75,.24,'#cb905b'],[-.48,.36,'#778b76'],[-.24,.17,'#b49274']]) {
      lathe(x,1.81,8.29,[[.076,0],[.103,.36*h],[.088,.75*h],[.039,.84*h],[.044,h],[.033,h]],color,'metal',18);
    }
    for(const x of [-1.02,.17,2.18]) {
      const high=x>1;
      if(high) plant(x,7.22,.46,2.77);
      for(let j=0;j<3;j++) for(let i=0;i<11+j*3;i++) {
        const y=(high?2.86:1.88)-.045*i;
        const a=i*2.75+j, dx=x+.096*(j-1)+Math.sin(a)*.048, z=(high?7.16:8.11)+.033*Math.cos(a);
        const r=.043+.019*Math.sin(i*1.25);
        quad([dx,y,z],[dx+r,y-.015,z+.04],[dx+.47*r,y-.096,z],[dx-r,y-.037,z-.024],
          ['#354e2a','#728041','#52652d'][(i+j)%3],'leaf');
      }
    }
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
    frame('rear',1.58,1.95,.68,1.12,[1607,269,64,161],.084,.85);
    for(const [z,patch] of [[1.94,[1837,180,76,263]],[3.76,print],[5.52,[1607,269,64,161]],[7.24,print]])
      frame(1,z,1.9,.73,1.19,patch);
    for(const x of [-1.69,1.69]) {
      for(const [z,len,r] of [[4.25,8.5,.129],[1.88,.048,.145],[4.2,.048,.145],[6.58,.048,.145]]) {
        const arc = (i,d) => [x+r*Math.cos(i*Math.PI/12),3.076+r*Math.sin(i*Math.PI/12),z+d*len/2];
        for(let i=0;i<24;i++) quad(arc(i,-1),arc(i+1,-1),arc(i+1,1),arc(i,1),
          len>1?'#806c57':'#473931','metal');
      }
    }
    for(let z=.5; z<8; z+=1.27) box(0,3.14,z,5.8,.05,.05,metal,'metal');
  }

  // Counter, cabinets, and bar seats. Leave a gap at the end of the bar.
  const bx = 1.98*side;
  block(bx,3.87,.84,5.72);
  block(2.74*side,3.87,.32,5.9);
  shadow(bx,3.87,1.6,6.52);
  box(bx,.49,3.87,.73,.98,5.62,trim,wood);
  rounded(bx,1.015,3.87,.84,.09,5.72,.018,counter,mint?'marble':'woodZ');
  box(bx,.93,3.87,.77,.03,5.68,bronze,'metal');
  box(bx,.2,3.87,.82,.03,5.65,bronze,'metal');
  for(let i=0;i<8;i++) {
    rounded(1.61*side,.54,1.43+i*.7,.046,.64,.62,.016,panel,wood);
    rounded(1.58*side,.54,1.43+i*.7,.025,.54,.525,.008,trim,wood);
  }
  for(const z of [1.58,2.63,3.68,6.18]) {
    stool(1.24*side,z);
    block(1.24*side,z,.42,.42);
  }
  for(let i=0;i<3;i++) {
    const z=1.96+i*1.94;
    if(night) {
      box(2.74,.49,z,.32,.98,1.93,panel,wood);
      for(const dz of [-.47,.47]) {
        box(2.72,2.44,z+dz,.36,1.24,.935,trim,wood);
        box(2.527,2.44,z+dz,.03,1.1,.82,panel,wood);
        box(2.49,1.98,z+dz*.22,.06,.072,.06,bronze,'metal');
      }
      box(2.65,1.795,z,.14,.022,1.89,'#ffde89','light');
      box(2.87,1.41,z,.065,.91,1.93,trim,wood);
      for(const height of [1.02,1.39]) {
        box(2.74,height,z,.33,.045,1.92,counter,'woodZ');
        for(let j=0; j<7; j++) {
          const at=z+.238*(j-3);
          const color=['#a2592c','#66382c','#926334'][(j+i)%3];
          cylinder(2.73,height+.127,at,.081,.081,.21,color,16,'glass');
          cylinder(2.73,height+.239,at,.085,.085,.036,'#402925',16,'metal');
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
    quad([-1.22,.006,1.13],[1.22,.006,1.13],[1.22,.006,6.87],[-1.22,.006,6.87],'#ffffff','rug');
  }
  pendants(scene,shop.id);
  for(const {x,z} of shop.people) {
    shadow(x,z,.93,.5,.011,.66);
    shadow(x,z,.52,.17,.013,.64);
  }
  // Retain only packed geometry for context restoration, not the builder arrays.
  return { data:new Float32Array(scene.data), shadows:{data:new Float32Array(scene.shadows.data)},
    lights:scene.lights, props:scene.props, walls:scene.walls };
}
