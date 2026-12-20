// Glass cross-sections in painting pixels: centre x, y positions, half-widths.
// Keep the complete rosette on each hemisphere, including the narrower ends.
const mosaics = [
  [550,[137,143,154,167,180,190,195],[21,35,44,47,44,35,22]],
  [636,[24,29,40,54,67,77,82],[17,26,33,36,33,26,17]],
  [712,[92,97,108,122,136,147,152],[19,30,38,41,38,30,19]],
  [827,[60,65,75,88,101,111,115],[19,30,38,41,37,30,18]],
  [939,[133,137,144,153,163,170,173],[13,21,26,29,26,20,12]],
  [1060,[104,109,118,131,143,153,158],[20,33,42,45,42,34,20]],
  [1006,[203,207,214,224,235,243,247],[20,30,37,39,37,30,20]],
];

export function pendants(scene, shop) {
  const { cylinder, lathe, art, quad } = scene;
  const brass = shop === 'peppermint' ? '#d0a061' : '#99622f';
  const bronze = '#5c3019';

  function hang(x,y,z,neck,span,chain=false) {
    const start = y+neck;
    if (chain) {
      // Alternating oval links terminate exactly at the socket and canopy.
      const count=Math.round((3.24-start)/.051);
      const pitch=(3.24-start)/count;
      for(let i=0;i<count;i++) {
        const angle=i%2 ? .56 : .56+Math.PI/2;
        const link=(a,r)=>{
          const t=a*Math.PI/4, dx=r*Math.cos(t);
          return [x+dx*Math.cos(angle),start+pitch*(i+.5)+(r+pitch*.37)*Math.sin(t),z+dx*Math.sin(angle)];
        };
        for(let j=0;j<8;j++) quad(link(j,.017),link(j+1,.017),link(j+1,.009),link(j,.009),bronze,'metal');
      }
    } else {
      cylinder(x,(3.29+start)/2,z,.005,.005,3.29-start,'#37261e',6,'metal');
    }
    lathe(x,3.3,z,[[.006,-.077],[.022,-.074],[.024,-.048],[.072,-.026],[.075,0]],brass,'metal',12);
    scene.lights.push({x,y:y-span/2,z,w:span,h:span});
  }

  function globe(x,y,z,radius,height,[cx,ys,widths]) {
    const size=Math.max(...widths);
    const azimuth=Math.atan2(x,z-.6);
    // The longitude determines both the world position and the mirrored
    // projection onto the artwork. UVs meet continuously at the side seams.
    const rings=ys.map((v,j)=>{
      const r=radius*widths[j]/size;
      const dy=height*(.5-(v-ys[0])/(ys.at(-1)-ys[0]));
      return Array.from({length:24},(_,i)=>{
        const a=i*Math.PI/12;
        const position=[x+r*Math.sin(a-azimuth),y+dy,z-r*Math.cos(a-azimuth)];
        return {position,uv:[cx+widths[j]*Math.sin(a),v]};
      });
    });
    for(let j=1;j<rings.length;j++) for(let i=0;i<24;i++) {
      const k=(i+1)%24;
      const points=[rings[j-1][i],rings[j-1][k],rings[j][k],rings[j][i]];
      quad(...points.map(p=>p.position),'#ffffff',2,points.map(p=>p.uv));
    }
  }

  function lantern(x,y,z,index) {
    const patch=mosaics[index];
    const height=.16*(patch[1].at(-1)-patch[1][0])/Math.max(...patch[2]);
    const half=height/2;
    hang(x,y,z,half+.102,1.22,true);
    globe(x,y,z,.16,height,patch);
    lathe(x,y+half,z,[[.083,-.016],[.09,.002],[.087,.012],[.068,.018],
      [.06,.045],[.029,.069],[.023,.089],[0,.108]],bronze,'metal',16);
    lathe(x,y-half,z,[[0,-.146],[.013,-.132],[.008,-.116],[.024,-.101],[.019,-.081],
      [.052,-.054],[.068,-.021],[.086,-.009],[.083,.01]],bronze,'metal',16);
    for(const dy of [-half-.008,half+.01]) cylinder(x,y+dy,z,.087,.087,.006,brass,16,'metal');
    // Pinholes across the lower brass collar.
    for(let i=0;i<16;i++) {
      const a=i*Math.PI/8;
      const edge=(offset,h)=>[x+(.062+h*.47)*Math.sin(a+offset),y-half-.034+h,z+(.062+h*.47)*Math.cos(a+offset)];
      quad(edge(-.05,.005),edge(.05,.005),edge(.05,-.005),edge(-.05,-.005),'#ffba55','light');
    }
  }

  if (shop==='tonari') {
    for(const fixture of [
      [-.59,2.36,3.47,0],[.03,2.61,3.76,3],[.62,2.35,3.53,5],
      [-.34,2.58,4.37,2],[.37,2.48,4.56,4],
      [-1.22,2.37,5.04,1],[1.36,2.39,5.25,6],
      [-.69,2.35,5.89,4],[.052,2.45,5.95,1],[.87,2.56,5.84,0],
      [-1.56,2.52,7.4,6],[-.34,2.55,7.22,5],[1.49,2.48,7.32,2],
      [-1.77,2.39,1.67,2],[1.85,2.33,1.76,3],
    ]) lantern(...fixture);
    return;
  }

  function petals(x,y,z) {
    // The rippled bottom edge follows the folded silk of PEPPERMINT's shade.
    const rows=[[.055,.105],[.115,.075],[.146,.024],[.164,-.042],[.188,-.118]];
    function point(i,j) {
      const [r,dy]=rows[j], a=i*Math.PI/24;
      const wave=Math.sin(i*Math.PI/6)**2;
      const radius=r*(1+.064*wave);
      return [x+radius*Math.sin(a),y+dy-.023*wave*j/4,z+radius*Math.cos(a)];
    }
    for(let i=0;i<48;i++) {
      for(let j=0;j<4;j++) {
        art(point(i,j),point(i+1,j),point(i+1,j+1),point(i,j+1),[202+i%6*8.4,58+j*16.5,8.4,16.5],1,true);
      }
      const a=point(i,4), b=point(i+1,4);
      quad(a,b,[b[0],b[1]-.008,b[2]],[a[0],a[1]-.008,a[2]],brass,'metal');
    }
    lathe(x,y,z,[[0,-.086],[.052,-.064],[.06,-.023],[.035,.043],[.033,.105]],'#fff0ce','light',16);
  }

  const mint=shop==='peppermint';
  for(const side of [-1,1]) for(let i=0;i<5;i++) {
    const x=side*(i%2 ? .52 : 1.59), z=1.61+i*1.48+.21*side;
    const y=2.44+.072*side*(i%2 ? -1 : 1);
    hang(x,y,z,.22,mint ? 1.25 : .96);
    lathe(x,y,z,[[.062,.093],[.064,.108],[.044,.133],[.041,.178],[.025,.186],
      [.023,.215],[0,.224]],mint ? brass : bronze,'metal',14);
    if(mint && i%2) {
      petals(x,y,z);
    } else {
      if(mint) globe(x,y,z,.12,.205,[822,[162,169,179,190,202,212,217],[12,21,27,30,27,18,8]]);
      else globe(x,y,z,.064,.222,[504,[68,79,93,108,116,123,127],[10,12,14,18,17,12,5]]);
      cylinder(x,y+.101,z,.063,.063,.014,brass,16,'metal');
      cylinder(x,y-(mint?.103:.111),z,.033,.033,.004,'#ffdeb0',12,'light');
    }
  }
}
