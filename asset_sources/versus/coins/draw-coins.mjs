import { execFileSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';

// Each glyph is drawn on its native grid. The ends of runs are inclusive.
const palette = {
  outline: '270F38', stamp: '391538', ink: '29102F', glint: 'FFFFFF',
  ivory: 'FFFBD2', yellow: 'FFF483', light: 'FFE74F', gold: 'FFCE30',
  amber: 'FFAD21', orange: 'F47722', copper: 'C04221', edge: '90243B'
};
const colors = Object.fromEntries(Object.entries(palette).map(([key,hex])=>[key,Buffer.from(hex+'ff','hex')]));
const designs = [
  {
    n:24, outline:1.15, depth:1, bevel:2.15, face:3.15, star:[5,5],
    rows:{
      4:[11,12], 5:[11,13], 6:[9,11], 7:[9,10],
      9:[8,12,18,18], 10:[9,11,17,18], 11:[7,13,17,17],
      12:[10,10,16,17], 13:[9,11,17,17], 14:[10,10,12,14,17,17],
      15:[9,12,14,14,17,17], 16:[8,8,10,12,14,14,17,17],
      17:[7,7,9,13,15,16], 18:[7,13]
    }
  },
  {
    n:32, outline:1.35, depth:1.6, bevel:3.1, face:4.25, star:[6,6],
    rows:{
      6:[13,14,18,19], 7:[14,15,19,20], 8:[12,14,17,19], 9:[11,12,16,17],
      10:[12,12,17,17], 12:[11,16,24,25], 13:[12,15,23,24], 14:[9,18,23,24],
      15:[13,14,22,23], 16:[12,15,22,24], 17:[13,14,22,23],
      18:[13,14,17,20,23,24], 19:[12,17,20,21,23,24],
      20:[11,16,20,21,23,24], 21:[10,11,14,17,20,21,23,24],
      22:[9,10,13,18,21,23], 23:[9,9,12,18], 24:[10,17], 25:[9,18]
    }
  },
  {
    n:48, outline:1.85, depth:2.7, bevel:4.65, face:6.2, star:[9,9],
    rows:{
      8:[21,22,27,28], 9:[22,24,28,30], 10:[22,24,28,30],
      11:[20,23,26,29], 12:[18,22,24,28], 13:[18,20,24,26], 14:[19,21,25,27],
      15:[21,22,27,28],
      17:[17,26], 18:[17,26,36,37], 19:[18,25,36,37], 20:[20,23,35,37],
      21:[14,29,35,36], 22:[15,28,34,36], 23:[17,26,34,35], 24:[21,22,33,36],
      25:[20,23,33,36], 26:[19,24,34,35], 27:[20,23,34,35],
      28:[21,22,27,30,34,35], 29:[19,23,26,31,35,36], 30:[19,27,30,32,35,36],
      31:[18,25,31,32,35,36], 32:[17,19,22,26,31,32,35,36],
      33:[16,18,21,27,31,35], 34:[15,17,20,28,32,34], 35:[15,16,19,28],
      36:[15,28], 37:[16,27], 38:[15,28]
    }
  },
];

mkdirSync('sprites',{recursive:true});
for(const {n,outline,depth,bevel,face,star,rows} of designs) {
  const buf=Buffer.alloc(n*n*4);
  const put=(x,y,name)=>colors[name].copy(buf,4*(y*n+x));
  const r=n/2;
  for(let y=0;y<n;y++)for(let x=0;x<n;x++) {
    const u=x+.5-r, v=y+.5-r, k=depth/2;
    const d=Math.hypot(u,v), inset=r-Math.hypot(u,(v+k)*r/(r-k));
    if(d>r) continue;
    const a=Math.atan2(v+k,u)*180/Math.PI, side=u/r, up=(v+k)/r;
    let c='outline';
    if(d<=r-outline) {
      if(inset<outline) {
        c=(side<-.47 || side>.68) ? 'edge' : 'copper';
        if(inset>outline-depth*.55) c=side<.52?'orange':'copper';
      } else if(inset<bevel) {
        c='light';
        if((a<-112&&a>-156) || (a>-101&&a<-76) || (a<-30&&a>-57) || (a>=29&&a<=61) || (a>=111&&a<=126)) c='yellow';
        if(a>-148 && a<-122)c='amber';
        if(a>-8&&a<29 || a>61&&a<111 || a>=126) c='gold';
        if((inset<outline+.95&&up<-.14&&a>-120&&a<-49) || (a<-71&&a>-94) || (a>-66&&a<-63) || (a>-178&&a<-161) || (a>36&&a<51) || (a>115&&a<122) || (a>-46&&a<-40)) c='ivory';
        if(inset<outline+1&&up>.24) c='amber';
      } else if(inset<face) {
        c=up<-.15?'copper':up<.45?'orange':'ivory';
      } else {
        c=up<-.39?'light':up>.49?'amber':'gold';
        if(up<-.15&&inset<face+.95)c='amber';
        if(side+up<-.57 && side+up>-.79)c=up<-.39?'yellow':'light';
        if(side+up>.5&&side+up<.65)c=up>.49?'gold':'light';
      }
    }
    put(x,y,c);
  }
  const [sx,sy]=star;
  const arm=n===48?3:n===32?2:1;
  for(let i=-arm;i<=arm;i++){
    put(sx+i,sy,'glint'); put(sx,sy+i,'glint');
  }
  if(n===48) for(const x of [-1,1])for(const y of [-1,1])put(sx+x,sy+y,'glint');
  // Offset gold lip of the recessed design, then the dark stamped silhouette.
  for(const offset of [1,0]) for(const [row,runs] of Object.entries(rows)) {
    const y=Number(row);
    for(let i=0;i<runs.length;i+=2) {
      for(let x=runs[i];x<=runs[i+1];x++) put(x,y+offset,offset?'yellow':y<r?'stamp':'ink');
    }
  }
  execFileSync('magick',['-size',n+'x'+n,'-depth','8','rgba:-','-strip','PNG32:sprites/suien-coin-'+n+'.png'],{input:buf});
}

// Fourfold nearest-neighbor export for UI previews or high-density screens.
execFileSync('magick',['sprites/suien-coin-48.png','-scale','400%','-strip','PNG32:sprites/suien-coin-192.png']);
