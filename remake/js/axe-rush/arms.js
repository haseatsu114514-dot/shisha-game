// All arms use the same flat colours and fine line as the story portraits.
// One mesh per equipped item, including the view before the throw.
import { drawHatchet, gripPose, inHand } from "./hatchet.js";

const ink = "#25191d";
const hajime = { light: "#ffdac3", shade: "#e8b299", deep: "#b67560" };
const maki = { light: "#f8bc97", shade: "#d98a69", deep: "#994d3c" };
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

// Thin folded cuff and the wide charcoal hoodie of chr_hajime_excited.
function sleeve(p) {
  p("M202 239 Q211 226 224 229 Q240 221 250 239 L291 251 Q304 244 334 261 L414 303 V420 H310 L244 328 Q219 317 222 292 Q195 281 202 239Z", "#333035", "#100d13", 2.2);
  p("M211 275 Q210 243 241 231 Q230 249 236 260 Q254 248 288 250 Q249 257 237 271 Q277 267 315 290 Q270 277 258 285 L270 301 L232 284Z M222 287 Q258 318 273 317 L306 352 L284 314 L393 375 V415 H312 L244 328 Q217 314 222 287", "#16151b");
  p("M241 242 L249 240 L271 245 L248 247 M273 264 Q311 239 348 267 L314 260 L336 274 Q302 261 273 264 M246 293 L270 306 L295 330 L273 317Z", "#48434a");
  p("M246 329 L254 310 M267 284 Q321 293 364 335 M294 252 Q267 257 244 268", null, "#121015", 1.3);
  p("M172 256 Q174 228 209 213 L236 233 Q236 250 217 267 Q206 279 198 277 L175 264Z", "#363238", "#100e14", 2);
  p("M177 258 Q196 258 217 239 L236 233 Q230 271 198 276 L175 264Z", "#211e23");
  p("M181 257 L200 273 M189 251 L209 268 M197 244 L218 262 M204 235 L227 252 M211 226 L232 242", null, "#151419", 1.35);
  p("M175 263 Q172 254 176 246 Q189 219 208 213 Q216 214 216 217 Q212 242 175 263Z", "#100e12", "#0e0e12");
}

// Palm behind the prop, four fingers curling across the wrap, then the thumb.
function grasp(c, p, mesh, skin) {
  const { light, shade, deep } = skin;
  // The second view faces the player. Keep the prop facing the same way.
  c.save();
  if (skin !== hajime) c.scale(-1, 1);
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

function openHand(p) {
  const { light, shade, deep } = hajime;
  p("M173 258 C157 236 140 227 114 223 L73 222 C59 222 56 210 68 207 L107 202 L54 186 C40 181 43 167 56 168 L112 179 L55 145 C42 137 51 124 62 128 L126 159 L89 121 C81 112 89 102 100 107 L151 150 Q165 159 172 155 L166 124 Q164 107 176 107 C184 107 183 119 192 132 Q205 151 203 178 C202 196 213 207 214 217 Q207 239 173 258Z", light, ink, 1.9);
  p("M66 219 L115 215 Q153 213 170 232 L187 249 L174 257 Q148 225 114 223Z M45 174 Q53 179 61 180 L109 195 L126 192 L106 202 L54 185Z M51 133 L110 166 L142 171 L113 178 L55 145Z M87 114 L137 159 L126 159 L90 121Z M168 127 Q173 155 185 162 Q155 187 168 217 C148 196 156 171 172 155Z", shade);
  p("M141 175 Q121 184 122 207 M155 186 Q150 198 153 206 M110 181 L114 185 M93 150 L89 155 M85 181 L83 185 M92 212 L92 216", null, deep, 1.05);
}

export function drawHands(hand, mesh) {
  for (const canvas of hand.querySelectorAll("canvas")) {
    const c = canvas.getContext("2d");
    const scale = canvas.width / gripPose.size;
    c.setTransform(scale, 0, 0, scale, 0, 0);
    c.clearRect(0, 0, gripPose.size, gripPose.size);
    const p = pen(c);
    sleeve(p);
    if (canvas.classList.contains("release")) openHand(p);
    else {
      c.save();
      c.translate(gripPose.x, gripPose.y);
      c.rotate(gripPose.angle);
      p("M-19 -38 Q5 -47 31 -36 Q49 -27 50 4 L64 34 Q57 54 16 58 L-4 38 L-20 21Z", hajime.light, ink, 1.65);
      p("M7 -37 Q39 -17 32 5 Q27 27 52 43 L43 52 L17 57 L-16 17 L-20 -35Z", hajime.shade);
      grasp(c, p, mesh, hajime);
      c.restore();
    }
  }
}

// Arms are drawn in portrait pixels. Maki's raised fist and Hiyori's
// rolled-up hand already give us the attachment points for the prop.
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
  } else if (id === "maki") {
    p("M248 274 Q262 252 268 226 Q271 204 288 196 L311 185 L334 193 Q352 241 334 249 Q323 257 303 258 Q294 264 288 274", maki.light, ink, 2);
    p("M282 252 L291 246 L316 236 L332 246 Q326 254 302 256 L291 270 L294 260Z", maki.shade);
    c.translate(320, 223);
    c.rotate(-.35);
    c.scale(-.93, .93);
    grasp(c, p, mesh, maki);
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
function followThrough(p, id) {
  const apron = id === "maki", skin = apron ? maki : adam;
  p("M334 310 Q294 293 250 278 L169 221 Q145 209 131 208 L99 177 Q89 165 84 173 Q79 181 100 204 L64 209 L31 207 Q17 207 23 216 Q26 224 61 226 L37 253 Q31 262 41 262 L81 234 L71 261 Q67 274 77 271 L99 240 L107 247 Q111 254 117 250 L125 239 L143 240 Q190 291 230 313 Q256 345 324 381Z", skin.light, ink, 2);
  p("M111 220 Q96 221 81 232 L40 261 L62 226 L36 221 L112 215 Q123 216 143 231 L160 230 L147 236 Q182 268 240 298 L309 330 L327 378 Q267 346 230 313 Q181 277 143 240 L124 239 L114 249 L106 246 L104 231 L77 269 L89 230Z", skin.shade);
  p("M62 226 L77 220 M91 228 L81 234 M100 204 L112 209 M107 247 L105 234 L114 227 M134 236 L145 234 M235 303 L249 308", null, skin.deep, 1.4);
  if (apron) {
    p("M376 268 Q340 263 306 285 L294 281 Q279 284 280 299 Q273 323 280 341 L273 365 L287 380 Q288 399 310 400 L344 410 Q378 406 397 355", "#a14232", ink, 2.4);
    p("M316 295 L336 315 L327 294 L378 329 L342 322 L358 358 L324 344 L338 367 L378 378 L341 407 L306 397Z", "#72241e");
    p("M304 287 Q280 327 293 371 L310 399 L333 392 Q309 337 326 300Z", "#843026", ink, 1.8);
    p("M311 300 Q290 323 306 367 L301 336 L313 316Z", "#c26244");
  } else {
    p("M346 272 Q306 270 273 283 L261 331 L265 380 L277 396 L336 406 L364 375", "#eee8ed", ink, 2);
    p("M280 308 L303 345 L297 316 L339 363 L325 331 L354 374 L333 404 L277 394 L266 373Z", "#afa6b1");
    p("M285 281 Q264 343 288 396 M325 355 L305 336", null, "#66596a");
  }
}

export function drawSwing(canvas, id, pose, crop, mesh) {
  const c = canvas.getContext("2d");
  const [x, y, width] = crop;
  const scale = canvas.width / width;
  c.resetTransform();
  c.clearRect(0, 0, canvas.width, canvas.height);
  c.setTransform(scale, 0, 0, scale, -x * scale, -y * scale);
  if (pose === "windup") windup(c, pen(c), mesh, id);
  else followThrough(pen(c), id);
}
