// Perspective in board space. Local origin is the centre of the contact line.
// Only the display moves. The shot already contains the model's final landing.
const rad = Math.PI / 180;
const lens = 540;
const hub = [0, 16, -30];

export function viewOf(shot, radius, travel, ms = 0, lift = 0, opponent = false) {
  const x = shot.landing.x * radius,
    y = shot.landing.y * radius;
  const u = 1 - travel;
  const fall = shot.stuck ? 0 : Math.min(1, Math.max(0, ms - 65) / 430);
  const recoil = Math.sin(ms * 0.052) * Math.exp(-ms / 115);
  const residual = (360 - shot.rotation) * rad;
  const rest = shot.stuck ? -0.065 + residual * 0.31 : residual;
  const pitch = rest + (shot.rotation * rad + residual - rest) * u + recoil * 0.085 - fall * 1.85;
  const yaw = -0.41 + Math.atan(x / lens) * travel - 0.68 * u + recoil * 0.055;
  const cp = Math.cos(pitch),
    sp = Math.sin(pitch),
    cy = Math.cos(yaw),
    sy = Math.sin(yaw);
  function rotate([vx, vy, vz]) {
    const z = vy * sp + vz * cp;
    return [vx * cy + z * sy, vy * cp - vz * sp, z * cy - vx * sy];
  }

  // Tumble around the centre of mass in flight. At impact the pivot becomes
  // the strike itself, even for glancing hits and during the final oscillation.
  const pivot = rotate(hub);
  const reach = Math.min(1, u * 3.5 + fall);
  const drift = (shot.landing.x - shot.aim.x) * radius;
  // Match the two illustrated release poses without moving the contact point.
  const dx = x * travel + (opponent ? -79 : -25 + 23 * lift) * u - drift * travel * u + (10 - pivot[0]) * reach;
  const dy = y * travel + (opponent ? 129 : 145 - 33 * lift) * u - 196 * travel * u + (12 - pivot[1]) * reach + 430 * fall * fall;
  const dz = -206 * u - 90 * fall - (pivot[2] + 30) * reach;
  return (vertex) => {
    const [a, b, c] = rotate(vertex);
    const z = dz + c;
    const scale = lens / (lens + z);
    return { x: (dx + a) * scale, y: (dy + b) * scale, z };
  };
}

function shade(hex, factor) {
  const rgb = [1, 3, 5].map((i) => Math.min(255, Math.round(parseInt(hex.slice(i, i + 2), 16) * factor)));
  return "#" + rgb.map((v) => v.toString(16).padStart(2, "0")).join("");
}

// Small indexed mesh. Build the geometry and palette once per equipment change.
export function hatchet(gear, halfEdge) {
  const vertices = [],
    faces = [];
  function ring(points) {
    return points.map((v) => vertices.push(v) - 1);
  }
  function join(a, b, colors) {
    a.forEach((v, i) => {
      const j = (i + 1) % a.length;
      faces.push({ ids: [v, a[j], b[j], b[i]], color: colors[i] });
    });
  }
  function steel(z, w, h, bevel, offset = 0) {
    const i = w - bevel,
      j = h - bevel;
    return ring([
      [-i, -h, z],
      [i, -h, z],
      [w, -j, z],
      [w, j, z],
      [i, h, z],
      [-i, h, z],
      [-w, j, z],
      [-w, -j, z],
    ].map(([x, y, z]) => [x, y + offset, z]));
  }
  // Pick up the warm overhead light and violet rim of the foreground art.
  const blade = gear.blade || "#d9dcf0", head = gear.head || "#373044";
  const metal = (base, side) => ["#ffd683", "#fff0bd", side, "#6e537e", "#160f22", "#7550b8", side, shade(base, 1.7)];
  const edge = steel(0, .55, halfEdge, .3);
  const bevel = steel(-7, 2.4, halfEdge - 2, .7, -1);
  const neck = steel(-16, 4.6, 9, 1, -1.4);
  const eye = steel(-29, 7.7, 7.6, 1.6, -.6);
  const rear = steel(-47, 7.5, 9.5, 1.6);
  const cap = steel(-50, 6, 8, 1.2);
  join(edge, bevel, metal(blade, ["#ffcb63", "#fffde8", shade(blade, .6), "#ffffff", blade]));
  join(bevel, neck, metal(head, shade(head, 1.55)));
  join(neck, eye, metal(head, head));
  join(eye, rear, metal(head, ["#695261", head, "#181420", shade(head, 1.4)]));
  join(rear, cap, metal(head, "#927db0"));
  faces.push({ ids: cap, color: "#251d31" }, { ids: [...edge].reverse(), color: "#fff5d1" });

  const wood = gear.tier < 2 ? "#e06a20" : gear.handle;
  const grip = gear.tier ? gear.grip : "#302336";
  function section(y, z, r) {
    return ring(
      Array.from({ length: 8 }, (_, i) => {
        const angle = ((i + 0.5) * Math.PI) / 4;
        return [r * Math.cos(angle), y, z + 1.15 * r * Math.sin(angle)];
      })
    );
  }
  let prev = section(7, -32, 6.1);
  function shaft(y, z, r, base) {
    const next = section(y, z, r);
    join(
      prev,
      next,
      [0.6, 0.96, 0.62, 0.48, 0.78, 1.36, 1, 0.52].map((f) => shade(base, f))
    );
    prev = next;
  }
  shaft(15, -32, 6.8, "#332133");
  shaft(17, -32, 6.6, "#ffb440");
  shaft(47, -34, 5.7, wood);
  shaft(49, -34, 6.1, "#ffbc54");
  for (let i = 0; i < 6; i++) shaft(55 + 5 * i, -35 - i, 6.4 + i * .11, i % 2 ? grip : shade(grip, .56));
  shaft(91, -41, 6.9, wood);
  shaft(93, -41, 7.6, "#ffbf54");
  shaft(99, -42, 7.6, "#292137");
  shaft(101, -42, 7.6, "#ffac37");
  shaft(104, -42, 7, wood);
  faces.push({ ids: prev, color: "#492516" });
  return { vertices, faces };
}

export function drawHatchet(c, mesh, project, shadow) {
  const points = mesh.vertices.map(project);
  const visible = [];
  for (const face of mesh.faces) {
    const [i, j, k] = face.ids,
      a = points[i],
      b = points[j],
      d = points[k];
    if ((b.x - a.x) * (d.y - a.y) <= (b.y - a.y) * (d.x - a.x)) continue;
    const depth = face.ids.reduce((s, i) => s + points[i].z, 0) / face.ids.length;
    visible.push({ face, depth });
  }
  visible.sort((a, b) => b.depth - a.depth);
  c.save();
  c.lineJoin = "round";
  // The cast shadow fans away from the wood towards the grip.
  if (shadow > 0) {
    c.fillStyle = "rgba(30,10,6," + shadow * 0.31 + ")";
    c.beginPath();
    for (const { face } of visible) {
      face.ids.forEach((i, j) => {
        const p = points[i],
          x = p.x - 0.25 * p.z,
          y = p.y - 0.41 * p.z;
        if (j) c.lineTo(x, y);
        else c.moveTo(x, y);
      });
      c.closePath();
    }
    c.fill();
  }
  const outline = new Path2D();
  const surfaces = visible.map(({ face }) => {
    const p = new Path2D();
    face.ids.forEach((i, j) => {
      if (j) p.lineTo(points[i].x, points[i].y);
      else p.moveTo(points[i].x, points[i].y);
    });
    p.closePath();
    outline.addPath(p);
    let fill = face.color;
    if (Array.isArray(fill)) {
      const a = points[face.ids[0]], b = points[face.ids[2]];
      const shine = c.createLinearGradient(a.x, a.y, b.x, b.y);
      fill.forEach((color, i) => shine.addColorStop(i / (fill.length - 1), color));
      fill = shine;
    }
    return { p, fill };
  });
  c.strokeStyle = "#23150e";
  c.lineWidth = 2.5;
  c.stroke(outline);
  c.lineWidth = 0.65;
  for (const { p, fill } of surfaces) {
    c.fillStyle = c.strokeStyle = fill;
    c.fill(p);
    c.stroke(p);
  }
  c.restore();
}
