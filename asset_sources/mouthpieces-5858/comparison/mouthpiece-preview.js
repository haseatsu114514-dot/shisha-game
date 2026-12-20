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
// All anchors are measured on the original illustration (798 x 1200).
const poses = {
  hold: { joint:[467.45,393.70], tip:[440.50,351.20], width:44.8, rise:0 },
  rest: { joint:[554.91,415.10], tip:[532.10,374.00], width:45.7, rise:.16 },
};
const makeCanvas = (width, height) => {
  const el = document.createElement("canvas");
  el.width = width;
  el.height = height;
  return el;
};

function ramp(g, endpoints, stops) {
  const color = g.createLinearGradient(...endpoints);
  for (const [t, value] of stops) color.addColorStop(t, value);
  return color;
}

function paint(g, shape, color, line = 0) {
  const p = new Path2D(shape);
  if (line) {
    g.lineWidth = line;
    g.strokeStyle = color;
    g.stroke(p);
  } else {
    g.fillStyle = color;
    g.fill(p);
  }
}

// Local coordinates are measured downward from the lip along the silver tube.
function mountGeometry({joint, tip, width, rise}) {
  const dx = joint[0] - tip[0], dy = joint[1] - tip[1];
  const length = Math.hypot(dx, dy);
  const cosine = dy / length, sine = dx / length;
  const end = length * 66.4 / 34.4;
  // The 760 px Blender frame covers 76 mm. Allow for axial foreshortening.
  const height = length * 76 / 34.4 * Math.hypot(1, rise);
  const point = (x,y) => [tip[0] + cosine*x + sine*y, tip[1] + cosine*y - sine*x];
  return {length, end, height, width, tip, cosine, sine, point};
}

function backLayer(g, hold, length) {
  if (!hold) return;
  // Rejoin the jaw and jacket contours behind the narrower replacement tips.
  paint(g, "M-15 15.2 L-15 1 Q-12 -4 -9.5 -4.5 L8 -4.3 Q16 -3 16 4 L16 16.6 Z",
    ramp(g,[0,-4,0,16],[[0,"#f6cbb5"],[1,"#f5cdb6"]]));
  paint(g, "M-20.5 3.7 Q-14 2.7 -8 6 L-6 15 L-14.4 15 Q-14 7 -20.5 3.7",
    ramp(g,[-18,0,-7,1],[[0,"#d6a48930"],[.38,"#d5a58af0"],[1,"#d09c80"]]));
  paint(g, "M-15.6 15.8 Q0 16.4 16.6 16.9", "#120b10", 2.6);
  paint(g, "M-15 30.3 L5 "+(length+4)+" H-15 Z", "#28242a");
  paint(g, "M-15 30.2 L5 "+(length+4), "#10090d", 2.8);
}

function lipLayer(g) {
  // The rim enters the mouth. The lip line and the edge of the cheek are in front.
  paint(g,"M-10.5 -4.9 L-4 -3.5 L8.2 -3.8 Q8.2 -.4 6 .9 Q3 2.25 -1 2.05 Q-6.1 1.6 -10.5 -4.9",
    ramp(g,[0,-3,0,2.5],[[0,"#f6cbb5"],[.62,"#f3c7ad"],[1,"#dc9c84"]]));
  paint(g, "M-13.7 -8.9 C-9.6 -5.8 -6.8 .1 -1.1 1 Q3.2 1.5 8.7 -1 C6.2 .4 3.6 3 -1.55 2.8 Q-7.5 2.3 -13.7 -8.9",
    ramp(g,[-10,0,8,0],[[0,"#280f0f"],[.55,"#30141a"],[1,"#60211760"]]));
}

// Ink the silhouette once, then lay down a single color pass. This keeps bright
// facets separate from the outline, including the open space in the orbital design.
function coloredTip(img, geometry, hold) {
  const {width, length, height, end} = geometry;
  const layer = makeCanvas(288,720);
  const g = layer.getContext("2d");
  g.setTransform(6,0,0,6,144,48);
  g.imageSmoothingQuality = "high";
  const top = height / 2 - end / 2;
  g.save();
  g.clip(new Path2D("M-24 -8 H24 V"+end+" H14 Q0 "+(end-4.3)+" -14 "+end+" H-24 Z"));
  g.drawImage(img,-width/2,-top,width,height);
  g.restore();
  g.globalCompositeOperation = "source-atop";
  // Pick up the warm shadow and broad gray reflection on the illustrated handle.
  g.fillStyle = ramp(g,[-14,0,14,0],[
    [0,"#17151c"],[.12,"#211d24"],[.42,"#2b282f"],[.62,"#3d3a40"],
    [.73,"#464348"],[.81,"#353239"],[1,"#1b181f"]
  ]);
  g.globalAlpha = .84;
  g.fillRect(-22,length,44,55);
  g.globalAlpha = 1;
  g.fillStyle = ramp(g,[0,length,0,length+4.2],[[0,"#100b14d0"],[1,"#180f1a00"]]);
  g.fillRect(-21,length,42,4.2);
  g.fillStyle = ramp(g,[-16,0,15,0],[
    [0,"#24121d80"],[.26,"#36203140"],[.57,"#f5d1b417"],[.83,"#fff2e715"],[1,"#33182848"]]);
  g.fillRect(-21,-7,42,length+7);
  if (hold) {
    g.fillStyle = ramp(g,[0,0,0,7.5],[[0,"#52251ed0"],[.5,"#552e2545"],[1,"#552e2500"]]);
    g.fillRect(-19,-3,38,11);
  }
  return layer;
}

function drawAccessory(g, color, geometry, hold) {
  const {length, end, tip, cosine, sine} = geometry;
  g.save();
  g.transform(cosine,-sine,sine,cosine,...tip);
  g.filter="blur(3px)";
  backLayer(g,hold,length);
  const contact = "M-12 "+end+" Q0 "+(end-4.3)+" 12 "+end;
  paint(g,contact,"#2c1b2980",4.75);
  paint(g,contact,"#130e16",2.25);
  const ink=makeCanvas(288,720);
  const pen=ink.getContext("2d");
  for (let n=0;n<12;n++) {
    const a=n*Math.PI/6;
    pen.drawImage(color, 8.2*Math.cos(a),8.2*Math.sin(a));
  }
  pen.globalCompositeOperation="source-in";
  pen.fillStyle="#170f17";
  pen.fillRect(0,0,ink.width,ink.height);
  g.drawImage(ink,-24,-8,48,120);
  g.filter="none";
  g.drawImage(color,-24,-8,48,120);
  g.filter="blur(2.6px)";
  if (hold) lipLayer(g);
  g.restore();
}

// Combine the two layers at illustration coordinates. The browser then paints a
// single surface per pose at the device scale, avoiding independent minification.
function createPose(pic, name) {
  const hold = name === "hold";
  const geom = mountGeometry(poses[name]);
  const {point, length} = geom;
  const img = pic.querySelector("img."+name);
  const plate = makeCanvas(1,1);
  plate.className = "mouthpiece "+name;
  plate.setAttribute("aria-hidden","true");
  Object.assign(plate.style,{position:"absolute",inset:0,width:"100%",height:"100%",pointerEvents:"none"});
  pic.append(plate);
  const mask = new Path2D();
  mask.rect(0,0,798,1200);
  const top = hold ? 10 : -7;
  const extent = hold ? 14 : 16;
  mask.moveTo(...point(-extent,top));
  mask.lineTo(...point(extent,top));
  mask.lineTo(...point(extent,length+3));
  mask.lineTo(...point(-extent,length+3));
  mask.closePath();
  let overlay;
  const cx = poses[name].joint[0] - 72, cy = poses[name].joint[1] - 72;
  // A separate high resolution detail can be sampled without scaling up the phone render.
  plate.drawPose = g => {
    g.save();
    g.imageSmoothingQuality="high";
    if (overlay) g.clip(mask,"evenodd");
    g.drawImage(img,0,0);
    g.restore();
    if (overlay) g.drawImage(overlay,cx,cy,144,144);
  };
  function repaint() {
    if (!overlay || !pic.isConnected) return;
    const bounds = pic.getBoundingClientRect();
    if (!bounds.width) return;
    plate.width = Math.round(bounds.width*devicePixelRatio);
    plate.height = Math.round(bounds.height*devicePixelRatio);
    const g = plate.getContext("2d");
    g.scale(plate.width/798,plate.height/1200);
    g.imageSmoothingQuality="high";
    plate.drawPose(g);
    img.style.opacity = "0";
  }
  const observer = new ResizeObserver(repaint);
  observer.observe(pic);
  return async (tip, id) => {
    await img.decode();
    if (!tip) {
      img.style.opacity = "";
      plate.width = 1;
      overlay = null;
    } else {
      overlay = makeCanvas(864,864);
      const g = overlay.getContext("2d");
      g.scale(6,6);
      g.translate(-cx,-cy);
      g.imageSmoothingQuality="high";
      drawAccessory(g,coloredTip(tip,geom,hold),geom,hold);
      repaint();
    }
    plate.dataset.skin = id;
  };
}

export function attachTip(pic) {
  const id = Number(new URL(location.href).searchParams.get("mouthpiece"));
  if (!Number.isInteger(id) || !skins[id - 1]) return;
  const plates = Object.keys(poses).map(name=>createPose(pic,name));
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
    if (i!==0 && (!Number.isInteger(i) || !skins[i-1])) return;
    selected=i;
    const tips=i?await Promise.all([load(i,false),load(i,true)]):[null,null];
    if (selected!==i) return;
    await Promise.all(plates.map((draw,j)=>draw(tips[j],i)));
  }
  pic.selectMouthpiece=select;
  select(id).catch(()=>select(0));
}
