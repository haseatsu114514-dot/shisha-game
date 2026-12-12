import assert from "node:assert/strict";
import { test } from "node:test";
import { createD20, pose, restPose } from "../js/trpg/dice3d.js";

// No browser or raster comparisons required. Record the draw commands sent to Canvas.
function recorder() {
  const ctx = {
    gradients: 0, strokes: 0, numbers: [],
    clearRect() { this.gradients = this.strokes = this.numbers.length = 0; },
    setTransform(...args) {
      assert(args.every(Number.isFinite));
      this.transform = args;
    },
    moveTo() {}, lineTo() {}, beginPath() {}, closePath() {}, fill() {}, fillRect() {},
    createLinearGradient() { this.gradients++; return { addColorStop() {} }; },
    stroke() { this.strokes++; },
    fillText(label) { this.numbers.push({ label, transform: this.transform, opacity: this.globalAlpha }); },
  };
  const canvas = { getContext: () => ctx };
  const die = createD20(canvas);
  return { canvas, ctx, die };
}

test("each d20 settles with only the rolled number at full contrast, upright and centred", () => {
  const { canvas, ctx, die } = recorder();
  die.resize(300, 1.5);
  for (let value = 1; value <= 20; value++) {
    die.tone(value === 20 ? "critical" : value === 1 ? "fumble" : "ivory");
    die.draw(pose(restPose(value), [1, 0, 0], 0));
    const front = ctx.numbers.filter(n => n.opacity === 1);
    assert.deepEqual(front.map(n => n.label), [String(value)]);
    const [a, b, c, d, x, y] = front[0].transform;
    assert(a > Math.abs(b) && d > Math.abs(c));
    assert(Math.hypot(x / canvas.width - .5, y / canvas.height - .5) < .1);
    assert(ctx.gradients > 0);
  }
});

test("rotating d20 batches edges, defers gradients, and restores sharpness on landing", () => {
  const { canvas, ctx, die } = recorder();
  die.resize(300, .8);
  assert.equal(canvas.width, 240);
  const target = restPose(9);
  for (let i = 1; i <= 90; i++) {
    die.draw(pose(target, [0, 1, 0], Math.PI * i / 45), { fast: true });
    assert.equal(ctx.strokes, 2);
    assert.equal(ctx.gradients, 0);
  }
  die.resize(300, 1.5);
  die.draw(target);
  assert.equal(canvas.width, 450);
  assert.equal(ctx.numbers.find(n => n.opacity === 1).label, "9");
  assert.equal(createD20({ getContext: () => null }), null);
});
