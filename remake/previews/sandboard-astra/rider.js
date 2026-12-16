// 軸を板に合わせ、横移動や姿勢の切り替えで足元がずれないようにする。
// 原画は各辺1254px。はじめは2×2、対戦相手は3×3。
function pose(id, cell, x, y, width, flip = false) {
  const columns = id === "noor" || id === "naru" ? 3 : 2;
  const unit = width * columns / 1254;
  return { id, columns, col: cell % columns, row: Math.floor(cell / columns),
    x: x * unit, y: y * unit, width, flip };
}

const hajime = {
  cruise: pose("ride",0,311,525,143), compress: pose("ride",1,312,527,143),
  left: pose("ride",2,393,502,143), right: pose("ride",3,238,508,143),
  tuck: pose("action",0,323,456,126), land: pose("action",1,292,482,128),
  lift: pose("action",2,300,498,123,true), fall: pose("action",3,282,510,154),
  grab: [pose("grab",0,318,476,124),pose("grab",1,335,498,124),
    pose("grab",2,305,450,125),pose("grab",3,310,466,126)],
};

function opponent(id, axes) {
  const frames = axes.map(([x,y,w],i) => pose(id,i,x,y,w));
  const [cruise,tuck,left,lift,a,b,c,d,land] = frames;
  return { cruise,tuck,left,right: { ...left, flip:true },lift,land,grab:[a,b,c,d] };
}

const cast = {
  hajime,
  noor: opponent("noor",[[210,337,141],[180,330,134],[289,333,135],[204,314,129],
    [192,309,124],[171,314,123],[196,317,123],[214,329,123],[214,350,140]]),
  naru: opponent("naru",[[222,350,142],[210,335,135],[269,341,137],[205,295,129],
    [187,318,124],[186,304,127],[200,304,126],[188,305,128],[208,338,137]]),
};

// 背中→斜め後ろ→横→斜め前→正面。後半は中間の3姿勢を反転して逆順に使う。
for (const poses of Object.values(cast)) {
  const back = poses.grab.slice(0,3).reverse().map(frame => ({ ...frame, flip:true }));
  poses.spin = [poses.lift, ...poses.grab, ...back];
}

function select(r, poses) {
  if (r.fallT > .3) return poses.fall || poses.land;
  if (r.air && r.airKind !== "bounce") {
    return poses.spin[(Math.round(r.rot*8) % 8 + 8) % 8];
  }
  if (r.fallT || (r.landedAt != null && r.t - r.landedAt < .17)) return poses.land;
  if (Math.abs(r.vx) > .34) return r.vx > 0 ? poses.right : poses.left;
  if (r.boostT || r.inFlow || r.flow) return poses.tuck;
  return poses.compress && r.speed > 31 ? poses.compress : poses.cruise;
}

export function drawRider(c, art, who, r) {
  const p = select(r, cast[who]);
  const sheet = art[p.id], side = sheet.width / p.columns;
  if (p.flip) c.scale(-1,1);
  c.drawImage(sheet,p.col*side,p.row*side,side,side,-p.x,-p.y,p.width,p.width);
}
