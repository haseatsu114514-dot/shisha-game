// All arms use the same flat colours and fine line as the story portraits.
// One mesh per equipped item, including the view before the throw.
import { drawHatchet, gripPose, inHand } from "./hatchet.js";

// Hajime's right hand in first person, top to bottom: closed on the handle,
// empty after the throw, and open around the handle before the touch.
let frames;
export function loadArms() {
  if (!frames || (frames.complete && !frames.naturalWidth)) {
    frames = new Image();
    frames.src = new URL("../../axe-rush/arms.webp", import.meta.url);
  }
  return frames;
}

// Exclude the fingers from the prop layer. This keeps both visible ends of
// the grip in the same projection, even with different equipment colours.
function underFingers(c, fingers) {
  const mask = new Path2D(fingers);
  mask.rect(-400, -400, 1300, 1300);
  c.clip(mask, "evenodd");
}

// Each sleeve ends at the frame. Carry its folds on past both cropped edges
// in line with the forearm, so a raised arm always reaches out of the view.
function longSleeve(c, top) {
  const edge = 750, lean = .65;
  c.save();
  c.transform(1, 0, lean, 1, -lean * edge, 0);
  c.drawImage(frames, 0, top + edge, 752, 1, 0, edge, 752, 900);
  c.restore();
  c.save();
  c.transform(1, 1 / lean, 0, 1, 0, -edge / lean);
  c.drawImage(frames, edge, top, 1, 752, edge, 0, 900, 752);
  c.restore();
  c.drawImage(frames, 0, top, 752, 752, 0, 0, 752, 752);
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
      const closed = canvas.classList.contains("grip");
      c.translate(gripPose.x, gripPose.y);
      c.rotate(gripPose.angle);
      c.save();
      c.translate(-69, -79);
      c.scale(271 / 752, 271 / 752);
      longSleeve(c, closed ? 0 : 1000);
      c.restore();
      if (closed) underFingers(c, "M-34 -36 L-13 -39 Q-1 -46 6 -41 L16 -36 L30 -28 V55 L11 50 L6 47 Q2 53 -10 51 L-34 38Z");
      drawHatchet(c, mesh, inHand, 0);
    }
    c.restore();
  }
}

// Each sheet has two poses separated by a transparent gutter. The windup is
// drawn with the axe in the fist. `anchor` keeps that body in place on the
// stage; `reach` registers the open hand in the second pose, in source pixels.
const rear = {
  maki: { split: 725, scale: 1, anchor: [565, 315], reach: [1510, 243] },
  hiyori: { split: 710, scale: 1.06, anchor: [582, 291], reach: [1455, 179] },
  adam: { split: 750, scale: 1, anchor: [604, 230], reach: [1414, 168] },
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
export function drawBack(canvas, id, pose) {
  const { image, split, scale, anchor, reach } = rear[id];
  const c = canvas.getContext("2d");
  const unit = canvas.width / stage;
  c.save();
  c.setTransform(unit, 0, 0, unit, 0, 0);
  c.clearRect(0, 0, stage, stage);
  if (pose === "windup") {
    c.translate(600, 242);
    c.scale(scale, scale);
    c.drawImage(image, 0, 0, split, image.height, -anchor[0], -anchor[1], split, image.height);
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
