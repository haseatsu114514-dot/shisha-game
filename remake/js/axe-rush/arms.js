// All arms use the same flat colours and fine line as the story portraits.
// One mesh per equipped item, including the view before the throw.
import { drawHatchet, gripPose, inHand } from "./hatchet.js";

const ink = "#25191d";
// The atlas contains Hajime's two first-person views above Maki's two arm
// layers. Share the same image between the lineup and the game.
let frames;
export function loadArms() {
  if (!frames || (frames.complete && !frames.naturalWidth)) {
    frames = new Image();
    frames.src = new URL("../../axe-rush/arms.webp", import.meta.url);
  }
  return frames;
}

const adam = { light: "#f7c398", shade: "#d58c67", deep: "#954e36" };
const hiyori = { light: "#fcc9b0", shade: "#eeb195", deep: "#bb785f" };

function pen(c) {
  c.lineJoin = c.lineCap = "round";
  return (d, fill, stroke, width = 1.55) => {
    const path = new Path2D(d);
    if (fill) {
      c.fillStyle = fill;
      c.fill(path);
    }
    if (stroke) {
      c.lineWidth = width;
      c.strokeStyle = stroke;
      c.stroke(path);
    }
  };
}

// Palm behind the prop, four fingers curling across the wrap, then the thumb.
function grasp(c, p, mesh, skin) {
  const { light, shade, deep } = skin;
  // The second view faces the player. Keep the prop facing the same way.
  c.save();
  c.scale(-1, 1);
  drawHatchet(c, mesh, inHand, 0);
  c.restore();
  p("M-19 -30 Q-25 -27 -25 -19 Q-26 -14 -22 -11 Q-27 -2 -21 5 Q-24 12 -18 19 Q-19 25 -11 29 L4 31 Q11 31 11 24 L11 20 Q19 16 14 6 Q20 2 15 -7 Q22 -12 15 -22 L-7 -31Z", light, ink, 1.75);
  p("M-24 -22 Q-23 -15 -17 -15 L6 -14 L12 -17 L12 -7 L-22 -11Z M-23 -5 Q-21 0 -15 0 L11 2 L12 7 L-22 5Z M-20 11 L-14 15 L11 16 L10 20 L-19 18Z M-18 21 L-11 25 L8 27 L9 30 L-11 29Z", shade);
  p("M-22 -11 Q-13 -12 0 -9 L15 -7 M-21 5 L-10 3 L14 6 M-18 19 Q-7 17 11 20", null, "#693e35", 1.14);
  p("M-15 -6 L-16 -2 M-11 8 L-12 11 M-9 22 L-8 24", null, deep, .85);
  p("M43 -8 Q42 -22 29 -35 L10 -44 Q4 -47 -6 -43 L-21 -37 Q-31 -34 -28 -27 C-24 -19 -12 -20 -3 -24 L3 -25 L16 -14 Q16 5 30 15", light, ink, 1.65);
  p("M-28 -28 Q-21 -23 -10 -27 L4 -31 L25 -17 Q24 -3 30 8 L38 17 Q18 12 16 -14 L3 -25 L-8 -22 Q-22 -18 -28 -28", shade);
  p("M-25 -30 Q-26 -34 -18 -36 L-13 -37 L-11 -31 Q-19 -27 -25 -30Z", "#ffe1cb", deep, .72);
  p("M0 -38 L4 -39 M20 -23 Q24 -25 26 -29 M31 21 Q34 25 38 27", null, deep, .95);
}

// Exclude the fingers from the prop layer. This keeps both visible ends of
// the grip in the same projection, even with different equipment colours.
function underFingers(c, fingers) {
  const mask = new Path2D(fingers);
  mask.rect(-400, -400, 1300, 1300);
  c.clip(mask, "evenodd");
}

export function drawHands(hand, mesh) {
  for (const canvas of hand.querySelectorAll("canvas")) {
    const c = canvas.getContext("2d");
    // Leave another half frame for the sleeve during the forward swing.
    const size = gripPose.size * 1.5;
    const scale = canvas.width / size;
    c.save();
    c.setTransform(scale, 0, 0, scale, 0, 0);
    c.clearRect(0, 0, size, size);
    if (canvas.classList.contains("release")) {
      c.translate(137, 90);
      c.rotate(.45);
      c.drawImage(frames, 0, 752, 752, 248, 0, 0, 536, 177);
    } else {
      // Continue the cropped sleeve behind the fist with the same forearm.
      c.save();
      c.translate(279, 284);
      c.rotate(.54);
      c.drawImage(frames, 370, 854, 382, 146, 0, -53, 315, 112);
      c.restore();
      c.translate(gripPose.x, gripPose.y);
      c.rotate(gripPose.angle);
      c.drawImage(frames, 0, 0, 752, 752, -69, -79, 271, 271);
      underFingers(c, "M-34 -36 L-13 -39 Q-1 -46 6 -41 L16 -36 L30 -28 V55 L11 50 L6 47 Q2 53 -10 51 L-34 38Z");
      drawHatchet(c, mesh, inHand, 0);
    }
    c.restore();
  }
}

// Retain the exact story face, collar and apron. Mirror only the illustrated
// sleeve and arm into the same portrait coordinates as the original sprite.
function makiArm(c, mesh) {
  c.save();
  c.clip(new Path2D("M0 120H331V213L376 247V440H0Z"));
  c.translate(376, 120);
  c.scale(-1, 1);
  c.drawImage(frames, 0, 1000, 376, 320, 0, 0, 376, 320);
  c.restore();
  underFingers(c, "M257 215 L290 198 Q297 196 301 198 L316 209 L331 229 L327 263 Q318 271 310 266 Q302 258 294 261 L284 275 L254 268Z");
  c.translate(303, 230);
  c.rotate(.055);
  c.scale(.86, .86);
  drawHatchet(c, mesh, inHand, 0);
}

function windup(c, p, mesh, id) {
  if (id === "adam") {
    p("M325 304 Q265 329 231 382 L225 273 Q236 261 238 236 Q244 207 222 191 L186 190 Q159 201 157 231 Q158 249 174 270 Q162 338 154 385 Q142 444 173 463 Q197 489 263 451 L356 381Z", adam.light, ink, 2.3);
    p("M154 385 Q157 423 183 440 L201 451 Q204 421 240 386 L227 404 L308 332 L344 374 L261 450 Q195 493 168 456 Q146 437 154 385 M181 296 L206 325 L188 337Z", adam.shade);
    p("M218 401 Q223 391 231 382 M201 449 L213 440 M208 385 L211 403", null, "#8b4933", 1.35);
    p("M353 269 Q320 265 287 307 L257 340 Q280 381 312 422 Q340 415 362 377", "#efe9eb", ink, 2.3);
    p("M306 300 Q294 323 295 335 L283 327 L301 363 L331 337 L311 383 L345 366 L319 390 L348 385 L310 417 Q276 373 259 340Z", "#b5adb9");
    p("M272 330 Q279 373 324 415 M314 381 L337 337", null, "#594d5b", 1.45);
    c.translate(207, 237);
    c.rotate(-.06);
    c.scale(-1.04, 1.04);
    grasp(c, p, mesh, adam);
  } else {
    p("M352 384 Q358 368 350 358 Q334 346 333 333 Q333 311 353 307 Q382 311 381 340 L381 360 L375 384", hiyori.light, ink, 1.7);
    p("M339 341 Q344 348 363 351 L378 346 L375 380 L368 366Z", hiyori.shade);
    c.translate(359, 332);
    c.rotate(-.51);
    c.scale(-.60, .60);
    grasp(c, p, mesh, hiyori);
  }
}

export function drawFeatured(canvas, id, crop, mesh) {
  if (id === "maki") {
    const source = loadArms();
    if (!source.complete || !source.naturalWidth) {
      // On the selection screen, keep the original portrait intact until
      // both layers are ready. A change of opponent can detach this canvas.
      canvas.hidden = true;
      source.addEventListener("load", () => {
        if (!canvas.isConnected) return;
        canvas.hidden = false;
        drawFeatured(canvas, id, crop, mesh);
      }, { once: true });
      return;
    }
  }
  const c = canvas.getContext("2d");
  const [x, y, width] = crop;
  const scale = canvas.width / width;
  c.resetTransform();
  c.clearRect(0, 0, canvas.width, canvas.height);
  c.setTransform(scale, 0, 0, scale, -x * scale, -y * scale);
  c.save();
  if (id === "maki") makiArm(c, mesh);
  else windup(c, pen(c), mesh, id);
  c.restore();
}

// Each sheet has two poses separated by a transparent gutter. Register the
// grip in the first pose and fingertips in the second, in source pixels.
const rear = {
  maki: {
    split: 830, scale: 1, grip: [597, 220], reach: [1663, 160], tilt: 0,
    fingers: "M556 195 Q570 187 587 187 L611 176 L633 176 L642 265 L606 260 L598 256 Q581 261 568 247Z",
  },
  hiyori: {
    split: 716, scale: 1.06, grip: [582, 291], reach: [1455, 179], tilt: .025,
    fingers: "M545 257 L567 256 Q581 259 595 260 L604 258 L624 265 L628 336 L595 338 L588 327 Q574 323 560 318Z",
  },
  adam: {
    split: 768, scale: 1, grip: [604, 230], reach: [1414, 168], tilt: .095,
    fingers: "M555 203 L586 181 Q590 179 594 180 L620 186 Q644 189 657 209 L657 296 L618 287 Q593 282 580 270 L555 255Z",
  },
};

export function loadRival(id = "hiyori") {
  const art = rear[id];
  if (!art.image || (art.image.complete && !art.image.naturalWidth)) {
    art.image = new Image();
    art.image.src = new URL("../../axe-rush/" + id + "-back.webp", import.meta.url);
  }
  return art.image;
}

const stage = 900, release = { x: 658, y: 140 };
export function drawBack(canvas, id, pose, mesh) {
  const { image, split, scale, grip, reach, tilt, fingers } = rear[id];
  const c = canvas.getContext("2d");
  const unit = canvas.width / stage;
  c.save();
  c.setTransform(unit, 0, 0, unit, 0, 0);
  c.clearRect(0, 0, stage, stage);
  if (pose === "windup") {
    c.translate(600, 242);
    c.scale(scale, scale);
    c.translate(-grip[0], -grip[1]);
    c.drawImage(image, 0, 0, split, image.height, 0, 0, split, image.height);
    underFingers(c, fingers);
    c.translate(...grip);
    c.rotate(tilt);
    drawHatchet(c, mesh, inHand, 0);
  } else {
    const w = image.width - split;
    c.translate(release.x, release.y);
    c.rotate(-.25);
    c.scale(scale, scale);
    c.drawImage(image, split, 0, w, image.height, split - reach[0], -reach[1], w, image.height);
  }
  c.restore();
}

// Start the flight at the outstretched hand even on short screens.
export function rivalCamera(canvas, surface) {
  const box = canvas.getBoundingClientRect(), board = surface.getBoundingClientRect();
  const scale = 390 / board.width, unit = box.width / stage;
  return new DOMMatrix()
    .translate((box.left + unit * release.x - board.left) * scale - 195,
      (box.top + unit * release.y - board.top) * scale - 195)
    .scale(unit * scale).rotate(14);
}
