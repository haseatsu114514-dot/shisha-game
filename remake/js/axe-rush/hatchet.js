// Perspective in board space. Local origin is the centre of the contact line.
// Only the display moves. The shot already contains the model's final landing.
const rad = Math.PI / 180;
const lens = 540;
// Most of the mass is in the steel, just ahead of the handle socket.
const hub = [0, 11, -30];
const side = -.6;
// Seen from behind a rival, the edge leads into the lane.
const away = .5;
export const gripPose = { x: 155, y: 216, angle: -.26, size: 360 };

// Side view at the point where the fingers cross the handle. The same
// vertex indices, colours and size ratios are used in all three views.
function gripSpace([x, y, z], yaw = side) {
  const cos = Math.cos(yaw), sin = Math.sin(yaw);
  return [x * cos + (z + 38) * sin, y - 66, (z + 38) * cos - x * sin];
}
function closeUp(x, y, depth) {
  // Look slightly down onto the top plane. Perspective broadens the head
  // in the foreground without changing its silhouette on the target.
  const zoom = 2.28 / (1 + (depth + y * .57) / 310);
  return { x: zoom * x, y: zoom * (y * .98 - depth * .21), z: depth + y * .21, zoom };
}
export function inHand(vertex) {
  return closeUp(...gripSpace(vertex));
}

// The title shows the whole silhouette instead of a throwing grip.
export const inProfile = vertex => closeUp(...gripSpace(vertex, -1.12));

// Map the hand's local origin and rotation onto the flight canvas just once
// at release. This also covers the smaller lesson view and partial swipes.
export function handCamera(hand, board) {
  const box = hand.getBoundingClientRect(), target = board.getBoundingClientRect();
  const units = 390 / target.width;
  const { a, b } = new DOMMatrix(getComputedStyle(hand).transform);
  const scale = box.width * units * Math.hypot(a, b) / (gripPose.size * (Math.abs(a) + Math.abs(b)));
  return new DOMMatrix()
    .translate((box.x + box.width / 2 - target.x) * units - 195, (box.y + box.height / 2 - target.y) * units - 195)
    .scale(scale).rotate(Math.atan2(b, a) / rad)
    .translate(gripPose.x - gripPose.size / 2, gripPose.y - gripPose.size / 2)
    .rotate(gripPose.angle / rad);
}

function rotation(pitch, yaw) {
  const cp = Math.cos(pitch), sp = Math.sin(pitch), cy = Math.cos(yaw), sy = Math.sin(yaw);
  return ([vx, vy, vz]) => {
    const z = vy * sp + vz * cp;
    return [vx * cy + z * sy, vy * cp - vz * sp, z * cy - vx * sy];
  };
}

// A short throw runs out of range partway down the lane. Keep the rotation
// about the steel and blend from the exact grip projection into floor space.
function shortThrow(shot, radius, t, ms, camera) {
  const near = 1 - t, remaining = 1 - shot.reach;
  const size = 1 + remaining * .62;
  // The bedding catches the steel first. Let the grip fall onto it a beat
  // later with just a small rebound, keeping the back corner low as it rolls.
  const slide = 1 - Math.exp(-ms / 65);
  const rock = Math.abs(Math.cos(ms * .015)) * (1 - slide);
  const pitch = 2 * Math.PI * near + t * (1.52 + .93 * rock);
  const rotate = rotation(pitch, side * near - (1.08 + .22 * slide) * t);
  const pivot = rotate(hub);
  const floorX = 36 + shot.aim.x * radius * .5 - 9 * slide;
  const floorY = 305 + remaining * 38 - 5 * slide - 10 * size * rock;
  const start = gripSpace(hub);
  const origin = closeUp(...start);
  const startY = camera ? camera.b * origin.x + camera.d * origin.y + camera.f : 0;
  // Gravity accelerates the head downward. Aim still affects the initial arc.
  const drop = (floorY - startY) * t * t + (44 + shot.aim.y * 65) * t * near;
  return vertex => {
    const [x, y, z] = rotate(vertex);
    const dx = x - pivot[0], dy = y - pivot[1], dz = z - pivot[2];
    const scale = size / (1 + dz * size / lens);
    const farX = floorX + dx * scale, farY = dy * scale;
    if (!near || !camera) return { x: farX, y: floorY + farY, z };
    const p = closeUp(start[0] + dx, start[1] + dy, start[2] + dz);
    return {
      x: (camera.a * p.x + camera.c * p.y + camera.e) * near + farX * t,
      y: (camera.b * p.x + camera.d * p.y + camera.f) * near + (startY + farY) * t + drop,
      z: p.z * near + z * t,
    };
  };
}

export function viewOf(shot, radius, travel, ms = 0, opponent = false, camera) {
  if (shot.dropReason === "short") return shortThrow(shot, radius, travel, ms, camera);
  const x = shot.landing.x * radius,
    y = shot.landing.y * radius;
  const u = 1 - travel;
  const fall = shot.stuck ? 0 : Math.min(1, Math.max(0, ms - 65) / 430);
  // The blade bites first. Let the grip kick once, then settle against the wood.
  const recoil = shot.stuck ? Math.sin(ms * .033) * Math.exp(-ms / 115) : 0;
  const residual = (360 - shot.rotation) * rad;
  const rest = shot.stuck ? -0.065 + residual * 0.31 : residual;
  const pitch = rest + (shot.rotation * rad + residual - rest) * u - recoil * .24 - fall * 1.85;
  const finalYaw = Math.atan(x / lens) - .41;
  const rotate = rotation(pitch, (opponent ? away : side) * u + finalYaw * travel + recoil * .14);

  // Tumble around the centre of mass in flight. At impact the pivot becomes
  // the strike itself, even for glancing hits and during the final oscillation.
  const pivot = rotate(hub);
  if (camera && !opponent) {
    // Move the spinning head from the actual grip to its resting position.
    // Interpolate in depth before dividing by perspective so the axe recedes
    // continuously, including on a short screen or in the smaller lesson view.
    const start = gripSpace(hub), end = rotation(rest, finalYaw)(hub);
    // Let the foreground silhouette linger through the first quarter turn.
    // Only the perspective blend changes, never the angular velocity.
    const distance = travel * (.7 + .3 * travel);
    // Keep the top of the turning grip clear of the scoreboard on high throws.
    const arc = Math.max(0, 55 + Math.min(0, y)) * distance * (1 - distance);
    const scale = Math.hypot(camera.a, camera.b);
    // Project the shadow from the actual depth of the flying axe. It closes
    // the gap to the edge on the last turn and meets it exactly at contact.
    const clearance = lens * Math.max(0, 1 - 1 / (scale * closeUp(...start).zoom)) * (1 - distance);
    return vertex => {
      const [a, b, c] = rotate(vertex);
      const dx = a - pivot[0], dy = b - pivot[1], dz = c - pivot[2];
      const p = closeUp(start[0] + dx, start[1] + dy, start[2] + dz);
      const near = (1 - distance) / (scale * p.zoom);
      const depth = near + distance * (1 + (end[2] + dz) / lens);
      return {
        x: ((camera.a * p.x + camera.c * p.y + camera.e) * near + (x + end[0] + dx) * distance) / depth,
        y: ((camera.b * p.x + camera.d * p.y + camera.f) * near + (y + end[1] + dy) * distance - arc) / depth,
        z: p.z * (1 - distance) + c * distance - clearance,
      };
    };
  }
  const reach = Math.min(1, u * 3.5 + fall);
  const drift = (shot.landing.x - shot.aim.x) * radius;
  const dx = x * travel + 18 * u - drift * travel * u + (10 - pivot[0]) * reach;
  const dy = y * travel + 115 * u - 196 * travel * u + (12 - pivot[1]) * reach + 430 * fall * fall;
  // The rival releases farther from the camera. Match that depth so the
  // mesh recedes out of the hand instead of growing towards the viewer.
  const dz = -100 * u - 90 * fall - (pivot[2] + 30) * reach;
  const near = camera ? Math.max(0, 1 - travel * 4) ** 2 : 0;
  // Roll around the bite, keeping the middle of the edge at the scored point.
  const roll = recoil * .17, cos = Math.cos(roll), sin = Math.sin(roll);
  return (vertex) => {
    const [a, b, c] = rotate(vertex);
    const z = dz + c;
    const scale = lens / (lens + z);
    const p = { x: (dx + a * cos - b * sin) * scale, y: (dy + a * sin + b * cos) * scale, z };
    if (near) {
      const { x: vx, y: vy } = closeUp(...gripSpace(vertex, away));
      p.x += (camera.a * vx + camera.c * vy + camera.e - p.x) * near;
      p.y += (camera.b * vx + camera.d * vy + camera.f - p.y) * near;
    }
    return p;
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
  function join(a, b, colors, detail) {
    a.forEach((v, i) => {
      const j = (i + 1) % a.length;
      faces.push({ ids: [v, a[j], b[j], b[i]], color: colors[i], detail: detail?.[i] });
    });
  }
  function steel(z, w, h, bevel, offset = 0, rake = 0) {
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
    ].map(([x, y, z]) => [x, y + offset, z + rake * y / h]));
  }
  // Cool planes against warm stage lights. Keep the scoring line at z = 0.
  const blade = gear.blade || "#ccdaeb", head = gear.head || "#413c50";
  const metal = (side) => ["#dfab78", "#fff3cf", side, "#916994", "#261933", "#8971bb", side, "#ffdfaa"];
  const edge = steel(0, .48, halfEdge, .24);
  const lip = steel(-1.2, 1.2, halfEdge - .2, .4);
  const bevel = steel(-7.5, 2.6, halfEdge + .25, .55, .3, -.9);
  const cut = steel(-9.7, 3.3, 12.3, .9, -.9, -1);
  const shoulder = steel(-13.8, 4.6, 10.2, 1, -2, -1.3);
  const neck = steel(-19, 5.9, 8.7, 1.2, -2.6);
  const eye = steel(-27, 8.8, 11.1, 1.25, -1.9);
  const rear = steel(-48, 8.8, 11.7, 1.25, -1.9);
  const cap = steel(-51, 7.5, 10.1, 1, -2);
  join(edge, lip, metal("#fffbea"));
  join(lip, bevel, metal(["#fac680", "#fff", blade, shade(blade, .58), "#ebf7ff", "#fdfdff", "#ac9fcc"]));
  join(bevel, cut, metal(shade(head, 1.75)));
  join(cut, shoulder, metal(shade(head, 1.55)));
  join(shoulder, neck, metal(shade(head, 1.24)));
  join(neck, eye, metal(shade(head, .75)));
  join(eye, rear, metal(["#847483", head, shade(head, .62), head]));
  join(rear, cap, metal(["#ffe2c5", "#9fa2c0", "#686987", "#413450"]));
  faces.push({ ids: cap, color: "#292234" }, { ids: [...edge].reverse(), color: "#fff5d1" });

  const wood = gear.tier < 2 ? "#c6672e" : gear.handle;
  const grip = gear.tier ? gear.grip : "#3d3141";
  function section(y, z, r, slant) {
    return ring(
      Array.from({ length: 8 }, (_, i) => {
        const angle = ((i + .5) * Math.PI) / 4;
        return [r * Math.cos(angle), y + slant * Math.sin(angle), z + 1.09 * r * Math.sin(angle)];
      })
    );
  }
  let prev = section(6, -36, 6.2, 0);
  function shaft(y, z, r, base, slant = 0) {
    const next = section(y, z, r, slant);
    join(prev, next, [.58, 1.05, .78, .56, 1, 1.46, 1.14, .52].map((f) => shade(base, f)),
      base === wood ? { 3: grain, 4: grain } : null);
    prev = next;
  }
  shaft(11, -36, 6.4, "#2a2031");
  shaft(12.3, -36, 6.4, "#fab25e");
  shaft(14.5, -36, 6.2, "#5c3731");
  shaft(34, -37, 5.7, wood);
  shaft(37, -37, 5.9, "#342839");
  shaft(38, -37, 6, "#ffa644");
  for (let i = 0; i < 9; i++) {
    const y = 43 + 6 * i;
    shaft(y, -38, 6.05, grip, 1.9);
    shaft(y + 1.1, -38, 6.2, shade(grip, .5), 1.9);
  }
  shaft(96, -38.2, 6.5, grip);
  shaft(97.5, -38.4, 6.7, "#da964b");
  shaft(101, -39, 7.2, wood);
  shaft(103, -39, 7.3, "#513747");
  shaft(104, -39, 7, "#af896c");
  faces.push({ ids: prev, color: "#34232a" });
  return { vertices, faces };
}

function grain(c) {
  c.fillStyle = "#54221499";
  c.fill(new Path2D("M-8 -8 Q3 -5 10 -7 Q2 -3 -8 -8M-10 4 Q-1 -3 10 2 Q-2 -.5 -10 6"));
  c.fillStyle = "#ffcf8055";
  c.fill(new Path2D("M-10 0 L-10 -3 Q-4 0 6 -4Z"));
}

function decorate(c, path, points, face) {
  const [a, b, , d] = face.ids.map(i => points[i]);
  c.save();
  c.clip(path);
  c.transform((d.x - a.x) / 20, (d.y - a.y) / 20, (b.x - a.x) / 16, (b.y - a.y) / 16,
    (d.x + b.x) / 2, (d.y + b.y) / 2);
  face.detail(c);
  c.restore();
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
    return { p, fill, face };
  });
  c.strokeStyle = "#23150e";
  c.lineWidth = 2.5;
  c.stroke(outline);
  c.lineWidth = 0.65;
  for (const { p, fill, face } of surfaces) {
    c.fillStyle = c.strokeStyle = fill;
    c.fill(p);
    c.stroke(p);
    if (face.detail) decorate(c, p, points, face);
  }
  c.restore();
}
