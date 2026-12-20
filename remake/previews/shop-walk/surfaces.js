// Profiles are [radius, height] pairs in metres, relative to the Y axis.
export function surfaces(face) {
  function rounded(x,y,z,width,height,depth,bevel,color,material,rotX=0,rotY=0,rotZ=0) {
    const half = [width/2, height/2, depth/2];
    if (Math.min(...half) <= 0) return;
    const r = Math.max(0,Math.min(bevel,...half));
    const core = half.map(h => h-r);
    const [sx,sy,sz] = [rotX,rotY,rotZ].map(Math.sin);
    const [cx,cy,cz] = [rotX,rotY,rotZ].map(Math.cos);
    function rotate([a,b,c]) {
      const v = b*cx-c*sx, w = b*sx+c*cx;
      const u = a*cy+w*sy;
      return [u*cz-v*sz,u*sz+v*cz,w*cy-a*sy];
    }
    // Project a 3×3 grid on each side onto a box with a spherical bevel.
    // Adjacent sides share positions and normals, even at the eight corners.
    const ticks = half.map((h,i) => [...new Set([-h,-core[i],core[i],h])]);
    for (let axis=0; axis<3; axis++) for (const sign of [-1,1]) {
      const u = (axis+1)%3, v = (axis+2)%3;
      const grid = ticks[u].map(a => ticks[v].map(b => {
        const p = [];
        p[axis] = sign*half[axis];
        p[u] = a;
        p[v] = b;
        const q = p.map((s,i) => Math.max(-core[i],Math.min(core[i],s)));
        const n = p.map((s,i) => s-q[i]);
        if (!r) n[axis] = sign;
        const length = Math.hypot(...n);
        const normal = rotate(n.map(s => s/length));
        const [dx,dy,dz] = rotate(q);
        const point = [x+dx+r*normal[0],y+dy+r*normal[1],z+dz+r*normal[2]];
        return {point,normal};
      }));
      for (let i=1; i<grid.length; i++) for (let j=1; j<grid[i].length; j++) {
        const patch = [grid[i-1][j-1],grid[i][j-1],grid[i][j],grid[i-1][j]];
        if (sign<0) patch.reverse();
        face(patch.map(p => p.point),patch.map(p => p.normal),color,material);
      }
    }
  }

  function lathe(x,y,z,profile,color,material,sides=24,closed=false) {
    const rows = profile.filter(([r,h],i) => !i || r!==profile[i-1][0] || h!==profile[i-1][1]);
    const count = rows.length;
    if (count<2 || sides<3) return;
    const circle = Array.from({length:sides},(_,i) => {
      const a = i*2*Math.PI/sides;
      return [Math.sin(a),Math.cos(a)];
    });
    const rings = rows.map(([r,h],j) => {
      const prev = rows[j-1] ?? (closed ? rows[count-1] : rows[j]);
      const next = rows[j+1] ?? (closed ? rows[0] : rows[j]);
      const dr = next[0]-prev[0], dh = next[1]-prev[1];
      const length = Math.hypot(dr,dh);
      const radial = length ? dh/length : 1, vertical = length ? -dr/length : 0;
      return circle.map(([s,c]) => ({
        point:[x+s*r,y+h,z+c*r], normal:[s*radial,vertical,c*radial]
      }));
    });
    for (let j=0; j<(closed ? count : count-1); j++) {
      const k = (j+1)%count;
      if (!rows[j][0] && !rows[k][0]) continue;
      for (let i=0; i<sides; i++) {
        const m = (i+1)%sides;
        // On the axis, emit one pole vertex so a cone ends in triangles.
        const patch = [rings[j][i]];
        if (rows[j][0]) patch.push(rings[j][m]);
        patch.push(rings[k][m]);
        if (rows[k][0]) patch.push(rings[k][i]);
        face(patch.map(p => p.point),patch.map(p => p.normal),color,material);
      }
    }
  }

  function cylinder(x,y,z,r1,r2,h,color,sides=16,material) {
    if (h<=0 || sides<3) return;
    lathe(x,y,z,[[r1,-h/2],[r2,h/2]],color,material,sides);
    // Independent cap normals keep the rim sharp.
    for (const [r,dy,sign] of [[r1,-h/2,-1],[r2,h/2,1]]) {
      if (!r) continue;
      const n = [0,sign,0], center = [x,y+dy,z];
      const at = i => {
        const a = i*sign*2*Math.PI/sides;
        return [x+r*Math.sin(a),y+dy,z+r*Math.cos(a)];
      };
      for (let i=0; i<sides; i++) face([center,at(i),at((i+1)%sides)],[n,n,n],color,material);
    }
  }

  function torus(x,y,z,radius,tube,color,material) {
    if (radius<=0 || tube<=0) return;
    const profile = Array.from({length:6},(_,i) => {
      const a = i*Math.PI/3;
      return [radius+tube*Math.cos(a),tube*Math.sin(a)];
    });
    lathe(x,y,z,profile,color,material,24,true);
  }
  return {rounded,torus,cylinder,lathe};
}
