import { lanterns } from './lanterns.js';

// Match the vanishing point, rear wall and the characters' feet in each painting.
// Feet: x/y in the uncropped source, shoe offsets in metres and the raised
// heel's height relative to the full cutout. World distances are metres.
const rooms = {
  tonari: {
    vp:[933,355], base:549, center:930,
    feet:[[839,699,-.057,.055,.005],[1036,623,-.145,.19,.025]]
  },
  peppermint: {
    vp:[1220,436], base:673, center:973,
    feet:[[977,842,-.05,.08,.005]]
  },
  kemuriya: {
    vp:[1105,419], base:592, center:1091,
    feet:[[1084,751,-.155,.17,.029]]
  }
};
const eye = 1.55, rear = 8.4;
const clip = (v,min,max) => Math.min(max,Math.max(min,v));

// Furniture and architecture share one rigid plane. Camera motion can only
// translate and uniformly scale it, so straight edges retain the painted angles.
export function painting(shop) {
  const {vp:[cx,cy],base,feet,center} = rooms[shop.id];
  const {width,height} = shop.art;
  const focal=(base-cy)*rear/eye;
  const point = (u,v,z) => [(u-cx)*z/focal,eye+(cy-v)*z/focal,z];
  const roomZ=6.85;
  const data=[];
  function vertex(u,v,z=roomZ,s=u,t=v) {
    return [...point(u,v,z),s/width,t/height];
  }
  function strip(a,b,c,d) { data.push(...a,...b,...d,...d,...b,...c); }
  strip(vertex(0,0),vertex(width,0),vertex(width,height),vertex(0,height));
  // The complete painting stays visible through gaps between the foreground
  // fixtures. Moving past one never exposes a hole in the original picture.
  for (const {x,bottom,z,rows,scale} of lanterns(shop.id)) {
    const [tip,l,r]=rows.at(-1);
    let last;
    for(const [v,a,b] of rows) {
      const edge=u=>vertex(x+(u-(l+r)/2)*scale,bottom+(v-tip)*scale,z,u,v);
      const pair=[edge(a),edge(b)];
      if(last) strip(last[0],last[1],pair[1],pair[0]);
      last=pair;
    }
  }

  const people=shop.people.map((person,i)=>{
    const [u,v,...stance]=feet[i];
    const [x,,z]=point(u,v,focal*eye/(v-cy));
    return {...person,x,z,stance};
  });
  const home={x:0,y:eye,z:0,yaw:0,pitch:0,zoom:1};
  // Limit the field of view to the painted sides of the room. Moving the
  // eye changes parallax, looking around changes the off-axis projection.
  function camera(p,w,h) {
    const half=height*.5/p.zoom;
    const left=half*w/h;
    const side=u=>((u-cx)*roomZ-p.x*focal)/(roomZ-p.z);
    const minX=side(0)+left, maxX=side(width)-left;
    const aim=clip(center-cx+p.yaw*height,minX,maxX);
    const rise=clip(height/2-cy+p.pitch*height, -cy/(1-p.z/roomZ)+half, (height-cy)/(1-p.z/roomZ)-half);
    const k=h/(2*half);
    const px=w/2-k*aim, py=h/2-k*rise;
    function project(x,y,z) {
      const depth=z-p.z;
      return {x:px+k*focal*(x-p.x)/depth,y:py+k*focal*(eye-y)/depth,depth};
    }
    return { eye:[p.x,eye,p.z], offset:[2*px/w-1,1-2*py/h], scale:[2*k*focal/w,2*k*focal/h],project,
      yaw:(aim-center+cx)/height, pitch:(rise-height/2+cy)/height };
  }
  function focus(p,person) {
    const z=Math.min(2.05,person.z-2.35);
    const d=person.z-z;
    return {...home,x:p.x,z,
      yaw:(cx-center+(person.x-p.x)*focal/d)/height,
      pitch:(cy-height/2+(eye-person.h*.69)*focal/d)/height,
      zoom:1.17*d*height/(focal*person.h)};
  }
  return { home,people,camera,focus,data:new Float32Array(data) };
}
