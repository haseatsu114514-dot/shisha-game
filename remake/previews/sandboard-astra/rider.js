// セルごとに板の荷重点を合わせる。空中では板を引き寄せるので腰の高さを基準にする。
// [シート, 列, 行, 横の軸, 縦の軸, 表示サイズ]
const glide = ["ride",0,0,315,447,166];
const pump = ["ride",1,0,331,460,162];
const left = ["ride",0,1,373,441,158];
const right = ["ride",1,1,240,437,158];
const brace = ["action",1,0,328,453,150];
const tuck = ["action",0,1,315,441,154];
const fall = ["action",1,1,337,427,177];
const grab = [
  ["grab",0,0,335,471,168], ["grab",1,0,335,462,164],
  ["grab",0,1,319,472,170], ["grab",1,1,301,454,164],
  ["action",0,0,298,442,160],
];

function draw(c,art,frame,flip) {
  const [id,col,row,cx,cy,size] = frame;
  // 転倒時の左手が隣の空きにかかるため、下段のみ切り出し位置をずらす。
  const inset = frame === fall ? -51 : 0;
  const width = frame === tuck ? 576 : 627 - inset;
  const image = art[id], scale = image.width/1254;
  c.save();
  c.scale((flip ? -1 : 1)*size/627,size/627);
  c.drawImage(image,(627*col+inset)*scale,627*row*scale,width*scale,627*scale,inset-cx,-cy,width,627);
  c.restore();
}

export function drawHajime(c,art,g,calm) {
  if (g.fallT > .3) return draw(c,art,fall,false);
  if (g.air && g.airKind !== "bounce") {
    const index = (Math.round(g.rot*8)%8 + 8)%8;
    const frame = g.airKind === "hop" || (g.landingPress !== null && g.air < .16) ? brace : grab[index > 4 ? 8-index : index];
    return draw(c,art,frame,index > 4);
  }
  if (g.fallT || (g.landedAt != null && g.t - g.landedAt < .2)) return draw(c,art,brace,false);
  const turn = Math.abs(g.vx);
  const loaded = !calm && g.t && Math.sin(g.z*.091) < -.5;
  const pose = turn > .34 ? (g.vx > 0 ? right : left) : g.boostT || g.inFlow ? tuck : loaded ? pump : glide;
  draw(c,art,pose,false);
}
