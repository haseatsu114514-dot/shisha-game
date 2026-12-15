// Perspective in board space. Local origin is the centre of the contact line.
// Only the display moves. The shot already contains the model's final landing.
const rad = Math.PI / 180;
const lens = 540;
const hub = [0, 16, -30];
const origin = { x: 0, y: 0 };
const ready = { aim: origin, landing: origin, rotation: 360, stuck: true };

export function viewOf(shot, radius, travel, ms = 0, lift = 0, opponent = false) {
  shot ??= ready;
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
  // Start below the board, left for Hajime or at the rival’s outstretched hand.
  const dx = x * travel + (opponent ? -14 : -18) * u - drift * travel * u + (10 - pivot[0]) * reach;
  const dy = y * travel + (opponent ? 97 : 145 - 33 * lift) * u - 196 * travel * u + (12 - pivot[1]) * reach + 430 * fall * fall;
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
  return "rgb(" + rgb.join(",") + ")";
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
  function steel(z, w, h, bevel) {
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
    ]);
  }
  const edge = steel(0, 0.55, halfEdge, 0.3),
    bevel = steel(-6, 2.3, halfEdge - 1, 0.7);
  const throat = steel(-25, 6.5, 8, 1.4),
    eye = steel(-36, 7.8, 8.6, 1.6);
  const rear = steel(-49, 7, 7.5, 1.6),
    cap = steel(-50, 5.9, 6.4, 1.2);
  const blade = gear.blade || "#c6d5dd",
    head = gear.head || "#525d6b";
  const metal = (base) => [1.7, 1.38, 0.57, 0.42, 0.48, 0.66, 1, 1.65].map((f) => shade(base, f));
  join(edge, bevel, metal(blade));
  join(bevel, throat, metal(shade(head, 1.48)));
  join(throat, eye, metal(head));
  join(eye, rear, metal(shade(head, 0.8)));
  join(rear, cap, metal("#b4b6a9"));
  faces.push({ ids: cap, color: "#39414b" }, { ids: [...edge].reverse(), color: "#d9e3de" });

  const wood = gear.handle;
  const grip = gear.grip;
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
  shaft(15, -32, 6, "#462216");
  shaft(18, -32, 6.1, "#df9846");
  shaft(49, -34, 5.3, wood);
  shaft(58, -36, 5.7, wood);
  shaft(61, -36, 6.2, "#65341d");
  for (let i = 0; i < 6; i++) shaft(67 + 6 * i, -36 - i, 6.25 + i * 0.12, i % 2 ? grip : shade(grip, 0.7));
  shaft(100, -42, 7.6, "#e59b4c");
  shaft(104, -42, 8, "#61351b");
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
    return { p, fill: face.color };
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
