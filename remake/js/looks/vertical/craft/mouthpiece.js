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
    ramp(g,[0,-4,0,16],[[0,"#f8cab2"],[1,"#f7ccb3"]]));
  paint(g, "M-20.5 3.7 Q-14 2.7 -8 6 L-6 15 L-14.4 15 Q-14 7 -20.5 3.7",
    ramp(g,[-18,0,-7,1],[[0,"#cb8f7930"],[.38,"#c9917af0"],[1,"#c2856f"]]));
  paint(g, "M-15.6 15.8 Q0 16.4 16.6 16.9", "#120b10", 2.6);
  paint(g, "M-15 30.3 L5 "+(length+4)+" H-15 Z", "#181519");
  paint(g, "M-15 30.2 L5 "+(length+4), "#10090d", 2.8);
}

function lipLayer(g) {
  // The rim enters the mouth. The lip line and the edge of the cheek are in front.
  paint(g,"M-10.5 -4.9 L-4 -3.5 L8.2 -3.8 Q8.2 -.4 6 .9 Q3 2.25 -1 2.05 Q-6.1 1.6 -10.5 -4.9",
    ramp(g,[0,-3,0,2.5],[[0,"#f8cab2"],[.62,"#f5c4a8"],[1,"#d48573"]]));
  paint(g, "M-13.7 -8.9 C-9.6 -5.8 -6.8 .1 -1.1 1 Q3.2 1.5 8.7 -1 C6.2 .4 3.6 3 -1.55 2.8 Q-7.5 2.3 -13.7 -8.9",
    ramp(g,[-10,0,8,0],[[0,"#280f0f"],[.55,"#30141a"],[1,"#60211760"]]));
}

// 宵環の艶黒と真鍮の帯。標準の吸い口でも、交換用と同じ位置に帯を重ねる。
function drawGrip(g, start, height) {
  g.fillStyle = ramp(g,[-16,0,16,0],[
    [0,"#101014"],[.3,"#2e2e34"],[.5,"#4a4a52"],[.7,"#26262c"],[1,"#0b0b0e"]
  ]);
  g.fillRect(-22,start,44,height);
  g.fillStyle = ramp(g,[0,start+13,0,start+18],[[0,"#6d5626"],[.35,"#c4a46e"],[.6,"#997747"],[1,"#57431f"]]);
  g.fillRect(-22,start+13,44,5);
}

// 標準の吸い口は元絵を残し、銀色の筒の内側だけを小さなレイヤーで覆う。
function mountGrip(pic, name, handleSkin) {
  const { joint } = poses[name];
  const { cosine, sine } = mountGeometry(poses[name]);
  const layer = makeCanvas(192, 192);
  layer.setAttribute("aria-hidden", "true");
  layer.dataset.handleSkin = handleSkin.id;
  // 原寸96px四方を2倍で描く。継ぎ目を左上から16pxの位置に置く。
  Object.assign(layer.style, {
    left: (joint[0] - 16) / 798 * 100 + "%", top: (joint[1] - 16) / 1200 * 100 + "%",
    width: 96 / 798 * 100 + "%", height: 96 / 1200 * 100 + "%",
  });
  const g = layer.getContext("2d");
  g.setTransform(2*cosine,-2*sine,2*sine,2*cosine,32,32);
  g.clip(new Path2D(name === "hold"
    ? "M-10.5 4 Q0 -5 10.3 4 V67 Q0 59 -10.5 67 Z"
    : "M-11.5 4.5 Q0 -5.5 11.5 4.5 V74 Q0 65 -11.5 74 Z"));
  drawGrip(g, -0.5, 75);
  pic.querySelector("." + name + " > img").after(layer);
}

// Ink the silhouette once, then lay down a single color pass. This keeps bright
// facets separate from the outline, including the open space in the orbital design.
function coloredTip(img, geometry, hold, handleSkin) {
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
  if (handleSkin) drawGrip(g, length, 55);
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

// Mount one illustration and its tip together at device resolution. The pose itself
// switches visibility, including the hose above the canvas. No drawing in the timing loop.
function preparePose(pic, name, tip, skin, handleSkin) {
  const hold = name === "hold";
  const geom = mountGeometry(poses[name]);
  const { point, length } = geom;
  const img = pic.querySelector("." + name + " > img");
  const plate = makeCanvas(1, 1);
  plate.dataset.mouthpiece = skin.id;
  plate.setAttribute("aria-hidden", "true");
  const mask = new Path2D();
  mask.rect(0, 0, 798, 1200);
  const top = hold ? 10 : -7;
  const extent = hold ? 14 : 16;
  mask.moveTo(...point(-extent, top));
  mask.lineTo(...point(extent, top));
  mask.lineTo(...point(extent, length + 3));
  mask.lineTo(...point(-extent, length + 3));
  mask.closePath();

  const cx = poses[name].joint[0] - 72, cy = poses[name].joint[1] - 72;
  const overlay = makeCanvas(864, 864);
  const ink = overlay.getContext("2d");
  ink.scale(6, 6);
  ink.translate(-cx, -cy);
  ink.imageSmoothingQuality = "high";
  drawAccessory(ink, coloredTip(tip, geom, hold, handleSkin), geom, hold);
  return (width, height) => {
    if (plate.width === width && plate.height === height) return;
    plate.width = width;
    plate.height = height;
    const g = plate.getContext("2d");
    g.scale(width / 798, height / 1200);
    g.imageSmoothingQuality = "high";
    g.save();
    g.clip(mask, "evenodd");
    g.drawImage(img, 0, 0);
    g.restore();
    g.drawImage(overlay, cx, cy, 144, 144);
    if (!plate.parentNode) {
      img.after(plate);
      img.style.opacity = "0";
    }
  };
}

export function mountMouthpiece(pic, skin, handleSkin = null) {
  if (!skin) {
    if (handleSkin) for (const name of Object.keys(poses)) mountGrip(pic, name, handleSkin);
    return;
  }
  let disposed = false, observer;
  const ready = Object.keys(poses).map(async name => {
    const tip = new Image();
    tip.src = name === "hold" ? skin.side : skin.rest;
    const img = pic.querySelector("." + name + " > img");
    await Promise.all([img.decode(), tip.decode()]);
    if (!disposed) return preparePose(pic, name, tip, skin, handleSkin);
  });
  Promise.all(ready).then(paintPoses => {
    if (disposed) return;
    function repaint() {
      const bounds = pic.getBoundingClientRect();
      if (!bounds.width || !bounds.height) return;
      const width = Math.round(bounds.width * devicePixelRatio);
      const height = Math.round(bounds.height * devicePixelRatio);
      for (const draw of paintPoses) draw(width, height);
    }
    observer = new ResizeObserver(repaint);
    observer.observe(pic);
    repaint();
  }).catch(() => {
    // Keep the original portraits when a skin cannot be loaded.
    observer?.disconnect();
  });
  return () => {
    disposed = true;
    observer?.disconnect();
  };
}
