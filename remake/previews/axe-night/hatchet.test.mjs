import assert from "node:assert/strict";
import test from "node:test";
import { BLADE, KILLS, resolveThrow } from "../../js/minigames/axe-model.js";
import { AXE_EQUIPMENT } from "../../js/minigames/axe-equipment.js";
import { hatchet, viewOf } from "../../js/axe-rush/hatchet.js";

const radius = 134;
const center = { x: 0, y: 0 };
const grip = [0, 104, -42];
const head = [0, 0, -32];

test("the edge stays on the scored point throughout recoil at the center and all four blue marks", () => {
  for (const { x, y, id } of [center, ...KILLS]) {
    for (const drift of [-.3, 0, .3]) {
      const shot = Object.freeze(resolveThrow({ x, y, drift, called: id }));
      assert.ok(shot.stuck);
      assert.equal(shot.rotation, 360);
      if (!drift) assert.equal(shot.score, id ? 8 : 6);
      for (const ms of [0, 30, 90, 170, 600]) {
        const project = viewOf(shot, radius, 1, ms);
        const strike = project([0, 0, 0]);
        assert.equal(strike.x, shot.landing.x * radius);
        assert.equal(strike.y, shot.landing.y * radius);
        assert.equal(strike.z, 0);
        assert.ok(project(grip).y - project(head).y > 80);
      }
    }
  }
});

test("the grip passes above the head during flight and all equipment projects in front of the camera", () => {
  const shot = resolveThrow(center);
  const halfway = viewOf(shot, radius, 0.5);
  assert.ok(halfway(grip).y < halfway(head).y);
  for (const gear of Object.values(AXE_EQUIPMENT)) {
    const { vertices, faces } = hatchet(gear, radius * BLADE.halfLength);
    assert.ok(faces.length && faces.every(face => face.ids.every(i => vertices[i])));
    for (let frame = 0; frame <= 36; frame++) {
      for (const { x, y, z } of vertices.map(viewOf(shot, radius, frame / 36))) {
        assert.ok(Number.isFinite(x) && Number.isFinite(y) && Number.isFinite(z));
      }
    }
  }
});

test("a rival's off-board throw falls away on either side", () => {
  for (const drift of [-2, 2]) {
    const shot = resolveThrow({ ...center, drift });
    assert.equal(shot.stuck, false);
    assert.equal(shot.dropReason, "off-board");
    const after = viewOf(shot, radius, 1, 540)([0, 0, 0]);
    assert.ok(after.y > shot.landing.y * radius + 300);
  }
});
