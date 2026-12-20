// #5858 / comparison build. Same phone artwork coordinates as pull.js (798 × 1200).
// Only invoked when the page is opened with ?mouthpiece=1 through 20.
const skins = [
  "01-lagoon.png",
  "02-soda.png",
  "03-citron.png",
  "04-mirage.png",
  "05-taffy.png",
  "06-knurl.png",
  "07-cryo.png",
  "08-turbine.png",
  "09-torque.png",
  "10-spectrum.png",
  "11-seigaiha.png",
  "12-bamboo.png",
  "13-maple.png",
  "14-kintsugi.png",
  "15-raden.png",
  "16-peacock.png",
  "17-snowbloom.png",
  "18-regalia.png",
  "19-papillon.png",
  "20-eclipse.png"
];
// Positions on the unscaled 798×1200 character. Measure the shaft, not the old tip.
const mounts = {
  hold: {base:[467.45,393.70], lip:[440.50,351.20], width:39.9},
  rest: {base:[554.91,415.10], lip:[532.10,374.00], width:40.7},
};
const path = (ctx, points) => {
  ctx.beginPath();
  for (const [x,y] of points) ctx.lineTo(x,y);
  ctx.closePath();
};
function poseLayer(pic, pose, {base,lip,width}) {
  const img = pic.querySelector("img."+pose);
  const dx=base[0]-lip[0], dy=base[1]-lip[1], length=Math.hypot(dx,dy);
  const angle=-Math.atan2(dx,dy);
  const transform=([x,y])=>[lip[0]+(x*dy+y*dx)/length, lip[1]+(y*dy-x*dx)/length];
  // The exhale pose has clear air all around the tip. In the hold pose
  // the cutout follows the bottom of the chin and top of the jacket.
  const cut=(pose==="rest"
    ? [[-16,-7],[16,-7],[16,length+3],[-16,length+3]]
    : [[-14,10],[14,10],[14,length+3],[-14,length+3]]
  ).map(transform);
  const hole = [[0,0],[798,0],[798,1200],[0,1200],[0,0],...cut,cut[0]];
  const clip = "polygon(evenodd,"+hole.map(([x,y])=>(x/798*100)+"% "+(y/1200*100)+"%").join(",")+")";
  const plate = document.createElement("canvas");
  plate.width = plate.height = 384;
  plate.className = "mouthpiece " + pose;
  plate.ariaHidden = "true";
  Object.assign(plate.style, {position:"absolute",left:(base[0]-64)/798*100+"%",top:(base[1]-64)/1200*100+"%",
    width:128/798*100+"%",height:128/1200*100+"%",pointerEvents:"none"});
  pic.append(plate);
  const g = plate.getContext("2d");
  g.scale(3,3);
  g.translate(64-dx,64-dy);
  g.rotate(angle);
  g.imageSmoothingQuality="high";
  // Zoomed detail view uses the same clip as the sprite.
  plate.drawPose = ctx => {
    ctx.save();
    if(img.style.clipPath) {path(ctx,hole);ctx.clip("evenodd");}
    ctx.drawImage(img,0,0);ctx.restore();
    ctx.drawImage(plate,base[0]-64,base[1]-64,128,128);
  };
  const scale=length/344;
  const top = pose==="hold" ? 40*scale : (340*Math.hypot(1,.16)-300)*scale;
  const height=pose==="hold" ? 680*scale : 680*scale*Math.hypot(1,.16);
  const end=length+256*scale;
  return tip => {
    g.clearRect(-160,-160,320,320);
    img.style.clipPath = tip ? clip : "";
    if(!tip) return;
    g.save();
    if(pose==="hold"){
      // Complete the short visible edges beside narrow mouthpieces.
      const skin=g.createLinearGradient(0,-4,0,15);
      skin.addColorStop(0,"#f6cbb5");skin.addColorStop(1,"#f5cdb6");
      g.fillStyle=skin;
      path(g,[[-14.5,15.3],[-15,2],[-10,-4.4],[6,-4.3],[16,0],[16,16.5]]);
      g.fill();
      g.fillStyle="#d5a288";
      path(g,[[-18,4],[-11,4.4],[-6,6.4],[-3,15],[-15,15]]);
      g.fill();
      g.strokeStyle="#291111";g.lineWidth=1.65;
      g.beginPath();g.moveTo(-10.6,-5.9);g.quadraticCurveTo(-8.7,-.6,-4.3,.2);g.stroke();
      g.strokeStyle="#10090d";g.lineWidth=2.7;
      g.beginPath();g.moveTo(-15.4,15.9);g.lineTo(16.5,16.86);g.stroke();
      g.fillStyle="#25222a";
      path(g,[[-14.8,30.4],[4,length+3.5],[-14.8,length+3.5]]);
      g.fill();
      g.beginPath();g.moveTo(-14.8,30.2);g.lineTo(4,length+3.5);g.stroke();
    }
    // A rounded sleeve edge sits in front of the metal. Keep the shadow on the tube.
    const shadow=g.createLinearGradient(0,end-3,0,end+4.3);
    shadow.addColorStop(0,"#0d0a13");shadow.addColorStop(.47,"#0d0a13bb");shadow.addColorStop(1,"#0d0a1300");
    g.fillStyle=shadow;g.fillRect(-12.1,end-3,24.2,7.3);
    g.beginPath();g.moveTo(-24,-5);g.lineTo(24,-5);g.lineTo(24,end);
    g.lineTo(14,end);g.quadraticCurveTo(0,end-4.5,-14,end);g.lineTo(-24,end);
    g.clip();
    g.shadowColor="#0c080f";g.shadowBlur=3.2;
    for(const [x,y] of [[-.63,0],[.63,0],[0,-.52]])g.drawImage(tip,x-width/2,y-top,width,height);
    g.shadowBlur=0;
    g.drawImage(tip,-width/2,-top,width,height);
    g.restore();
  };
}

export function attachTip(pic) {
  const id = Number(new URL(location.href).searchParams.get("mouthpiece"));
  if (!Number.isInteger(id) || !skins[id - 1]) return;
  const plates = Object.entries(mounts).map(([pose,mount])=>poseLayer(pic,pose,mount));
  const cache = new Map();
  async function load(i, rest) {
    const key=(rest ? "rest/" : "")+skins[i-1];
    if (!cache.has(key)) {
      const tip = new Image();
      tip.src = new URL("previews/portrait-stage/tips/" + key, document.baseURI).href;
      cache.set(key,tip.decode().then(()=>tip));
    }
    return cache.get(key);
  }
  let selected;
  async function select(i) {
    selected=i;
    const tips=i?await Promise.all([load(i,false),load(i,true)]):[null,null];
    if (selected!==i) return;
    plates.forEach((draw,j)=>draw(tips[j]));
    pic.querySelectorAll("canvas.mouthpiece").forEach(e=>e.dataset.skin=i);
  }
  pic.selectMouthpiece=select;
  select(id);
}
