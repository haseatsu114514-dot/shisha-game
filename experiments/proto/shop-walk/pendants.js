// Heights are measured to the middle of the glass, including for lighting.
export function pendants(scene, shop) {
  const { cylinder, lathe, art, quad } = scene;
  const brass = shop === 'peppermint' ? '#d0a061' : '#a4753e';
  const bronze = '#654123';
  const mosaic = [
    [407,65,62,52,[1.27,.63,.46]], [270,147,51,44,[.54,1.05,1.19]],
    [305,226,57,48,[1.21,.94,.63]], [368,348,64,43,[.65,.79,1.32]],
  ];

  function hang(x,y,z,neck,span) {
    const start = y+neck;
    cylinder(x,(3.29+start)/2,z,.006,.006,3.29-start,'#37261e',6,'metal');
    lathe(x,3.3,z,[[.006,-.077],[.022,-.074],[.024,-.048],[.072,-.026],[.075,0]],brass,'metal',12);
    scene.lights.push({x,y:y-span/2,z,w:span,h:span});
  }

  // Wrap each photographed pane around the profile. The scalloped glass has
  // a rolled brass edge following the curve of each individual petal.
  function glass(x,y,z,rows,patch,repeats,photo) {
    const [u,v,w,h,tint]=patch, sides=repeats*6;
    function point(i,j) {
      const [r,dy]=rows[j], a=(i-3)*2*Math.PI/sides;
      const wave=photo ? 0 : Math.sin(i*Math.PI/6)**2;
      const radius=r*(1+.064*wave);
      return [x+radius*Math.sin(a),y+dy-.023*wave*j/(rows.length-1),z+radius*Math.cos(a)];
    }
    for(let i=0;i<sides;i++) {
      const bands=photo ? 3 : rows.length-1;
      const step=h/bands;
      for(let j=0;j<rows.length-1;j++) {
        const pane=[u+i%6*w/6,v+j%bands*step,w/6,step];
        const glow=1.08-.22*Math.abs((2*j+1)/(rows.length-1)-1);
        art(point(i,j),point(i+1,j),point(i+1,j+1),point(i,j+1),pane,
          tint ? tint.map(c=>c*glow) : glow,true,photo && 'lantern');
      }
      if(!photo) {
        const a=point(i,rows.length-1), b=point(i+1,rows.length-1);
        quad(a,b,[b[0],b[1]-.008,b[2]],[a[0],a[1]-.008,a[2]],brass,'metal');
      }
    }
  }

  function lantern(x,y,z,index) {
    hang(x,y,z,.22,1.32);
    glass(x,y,z,[[.085,.112],[.127,.081],[.15,.042],[.158,0],[.15,-.042],
      [.127,-.081],[.085,-.112]],mosaic[index],4,true);
    // The lead between panes traces four eight-point stars around the globe.
    const star=(i,offset)=>{
      const a=i*Math.PI/8, r=(i%2 ? .054 : .093)-offset;
      const angle=Math.floor(i/16)*Math.PI/2 + r*Math.sin(a)/.156;
      const dy=r*Math.cos(a), radius=Math.sqrt(.159**2-1.24*dy**2);
      return [x+radius*Math.sin(angle),y+dy,z+radius*Math.cos(angle)];
    };
    for(let i=0;i<64;i++) {
      const a=i+1;
      const next=a%16 ? a : a-16;
      quad(star(i,0),star(next,0),star(next,.006),star(i,.006),bronze,'metal');
    }
    // Spun brass caps, stepped collars and a drop finial.
    lathe(x,y,z,[[.087,.105],[.096,.116],[.095,.125],[.078,.128],[.052,.158],
      [.047,.175],[.052,.182],[.038,.19],[.022,.192],[.018,.22],[0,.226]],brass,'metal',14);
    lathe(x,y,z,[[0,-.288],[.016,-.263],[.009,-.248],[.031,-.227],[.022,-.209],
      [.047,-.19],[.066,-.157],[.074,-.128],[.096,-.12],[.089,-.107]],bronze,'metal',14);
    for(const dy of [-.128,.132]) cylinder(x,y+dy,z,.091,.091,.008,'#dfb467',16,'metal');
  }

  if (shop==='tonari') {
    // Stagger the groups so that the hanging drops clear the central aisle.
    for(const fixture of [
      [-.53,2.39,3.05,1],[.04,2.61,3.31,3],[.49,2.29,3.05,0],
      [-.25,2.37,3.96,2],[.51,2.48,4.48,1],
      [-1.24,2.29,4.48,0],[1.63,2.49,5.25,2],
      [.23,2.48,5.62,3],[-.83,2.53,6.2,1],[1.06,2.58,6.48,0],
      [-1.83,2.47,7.36,2],[-.39,2.52,7.15,0],[2.05,2.35,7.42,1],
      [-1.77,2.39,1.67,2],[1.85,2.33,1.76,3],
    ]) lantern(...fixture);
    return;
  }

  const mint=shop==='peppermint';
  for(const side of [-1,1]) for(let i=0;i<5;i++) {
    const x=side*(i%2 ? .52 : 1.59), z=1.46+i*1.48+.21*side;
    const y=2.44+.072*side*(i%2 ? -1 : 1);
    hang(x,y,z,.22,mint ? 1.25 : .96);
    lathe(x,y,z,[[.065,.093],[.064,.108],[.044,.133],[.041,.178],[.025,.186],
      [.023,.215],[0,.224]],mint ? brass : bronze,'metal',14);
    if(mint && i%2) {
      glass(x,y,z,[[.055,.105],[.115,.075],[.146,.024],[.164,-.042],
        [.188,-.118]],[202,58,51,66],8,false);
      lathe(x,y,z,[[0,-.086],[.052,-.064],[.06,-.023],[.035,.043],[.033,.105]],'#fff0ce','light',16);
    } else {
      const bulb=mint ? [[0,-.142],[.07,-.124],[.109,-.071],[.12,0],[.104,.058],[.06,.1]]
        : [[0,-.123],[.04,-.112],[.058,-.081],[.061,-.041],[.036,.05],[.035,.102]];
      lathe(x,y,z,bulb,mint ? '#ffe6c5' : '#ffbf66','light',20);
      cylinder(x,y+.101,z,.064,.064,.014,brass,16,'metal');
    }
  }
}
