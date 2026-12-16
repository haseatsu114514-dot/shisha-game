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
    const scale = canvas.width / gripPose.size;
    c.save();
    c.setTransform(scale, 0, 0, scale, 0, 0);
    c.clearRect(0, 0, gripPose.size, gripPose.size);
    if (canvas.classList.contains("release")) {
      c.translate(99, 118);
      c.rotate(.45);
      c.drawImage(frames, 0, 752, 752, 248, 0, 0, 536, 177);
    } else {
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
function makiArm(c, pose, mesh) {
  c.save();
  c.clip(new Path2D("M0 120H331V213L376 247V440H0Z"));
  c.translate(376, 120);
  c.scale(-1, 1);
  c.drawImage(frames, pose === "windup" ? 0 : 376, 1000, 376, 320, 0, 0, 376, 320);
  c.restore();
  if (pose !== "windup") return;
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

// Hiyori already has the extended-arm pose in the original character set.
function adamRelease(p) {
  p("M334 310 Q294 293 250 278 L169 221 Q145 209 131 208 L99 177 Q89 165 84 173 Q79 181 100 204 L64 209 L31 207 Q17 207 23 216 Q26 224 61 226 L37 253 Q31 262 41 262 L81 234 L71 261 Q67 274 77 271 L99 240 L107 247 Q111 254 117 250 L125 239 L143 240 Q190 291 230 313 Q256 345 324 381Z", adam.light, ink, 2);
  p("M111 220 Q96 221 81 232 L40 261 L62 226 L36 221 L112 215 Q123 216 143 231 L160 230 L147 236 Q182 268 240 298 L309 330 L327 378 Q267 346 230 313 Q181 277 143 240 L124 239 L114 249 L106 246 L104 231 L77 269 L89 230Z", adam.shade);
  p("M62 226 L77 220 M91 228 L81 234 M100 204 L112 209 M107 247 L105 234 L114 227 M134 236 L145 234 M235 303 L249 308", null, adam.deep, 1.4);
  p("M346 272 Q306 270 273 283 L261 331 L265 380 L277 396 L336 406 L364 375", "#eee8ed", ink, 2);
  p("M280 308 L303 345 L297 316 L339 363 L325 331 L354 374 L333 404 L277 394 L266 373Z", "#afa6b1");
  p("M285 281 Q264 343 288 396 M325 355 L305 336", null, "#66596a");
}

export function drawSwing(canvas, id, pose, crop, mesh) {
  if (id === "maki") {
    const source = loadArms();
    if (!source.complete || !source.naturalWidth) {
      // On the selection screen, keep the original portrait intact until
      // both layers are ready. A change of opponent can detach this canvas.
      canvas.hidden = true;
      source.addEventListener("load", () => {
        if (!canvas.isConnected || canvas.parentElement.dataset.pose !== pose) return;
        canvas.hidden = false;
        drawSwing(canvas, id, pose, crop, mesh);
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
  if (id === "maki") makiArm(c, pose, mesh);
  else if (pose === "windup") windup(c, pen(c), mesh, id);
  else adamRelease(pen(c));
  c.restore();
}
