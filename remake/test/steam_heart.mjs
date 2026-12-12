import assert from 'node:assert/strict';
import { HEART_SIZE, heartHitRadius, heartTouchesBullet, completeBulletGraze } from '../js/craft/steam-heart.js';
assert.equal(HEART_SIZE, 27); assert.equal(heartHitRadius(0), 4);
const b = (x, y, w = 2, h = 2) => ({ x, y, w, h });
assert(heartTouchesBullet(b(-1, -1), 0, 0, 4));
for (const bullet of [b(4, -1), b(-6, -1), b(-1, 4), b(-1, -6)]) {
  assert(!heartTouchesBullet(bullet, 0, 0, 4), 'Touching the white circle edge is safe');
}
assert(heartTouchesBullet(b(3.99, -1), 0, 0, 4));
assert(!heartTouchesBullet(b(8, -1), 0, 0, 4), 'The outer heart can overlap without a hit');
assert(!heartTouchesBullet(b(3, 3), 0, 0, 4), 'A rectangle corner outside the circle is safe');
assert(heartTouchesBullet(b(2.8, 2.8), 0, 0, 4));
assert(heartTouchesBullet(b(-100, -1, 101, 2), 0, 0, 4), 'Long word edges still hit');
// 光板の角と、二枚の間の抜け道を描画と同じ矩形で確かめる。
const panels = [b(0, 200, 100, 12), b(200, 200, 100, 12)];
assert(heartTouchesBullet(panels[0], 102, 201, 4));
assert(!heartTouchesBullet(panels[0], 104, 201, 4));
assert(panels.every(panel => !heartTouchesBullet(panel, 150, 206, 4)));
assert(!completeBulletGraze(panels[1], 190, 206, 4, false));
assert(completeBulletGraze(panels[1], 180, 206, 4, false));
for (const focus of [1.1, 1, .75]) {
  let previous = Infinity;
  for (const guts of [0, .25, .5, .75, 1]) {
    const radius = heartHitRadius(guts, focus);
    assert(radius > 0 && radius < previous); assert(radius * 2 < HEART_SIZE);
    assert(!heartTouchesBullet(b(radius + .01, -1), 0, 0, radius));
    assert(heartTouchesBullet(b(radius - .01, -1), 0, 0, radius));
    previous = radius;
  }
}
console.log('[steam heart] PASS: edges, corners, overlaps, long words, all guts and condition tiers');

const bullet = b(20, -1);
const pass = (left, shield = false) => {
  bullet.x = left;
  return completeBulletGraze(bullet, 0, 0, 4, shield);
};
assert(!pass(16), 'Outside the graze range');
assert(!pass(10), 'Approach does not signal a graze yet');
assert(!pass(3), 'A hit cancels the approach');
assert(!pass(17), 'No cue on exit after a hit');
assert(!pass(10, true), 'Invulnerability does not start a graze');
assert(!pass(17));
assert(!pass(4), 'The exact hit boundary can graze');
assert(!pass(9));
assert(pass(17), 'A safe pass gives one cue');
assert(!pass(9));
assert(!pass(17), 'The same bullet cannot graze twice');
const longWord = b(-110, 5, 126, 23);
assert(!completeBulletGraze(longWord, 0, 0, 4, false));
assert(!completeBulletGraze(longWord, 0, 0, 4, true));
longWord.y = 18;
assert(!completeBulletGraze(longWord, 0, 0, 4, false), 'Shield interrupts an in-progress graze');
console.log('[steam graze] PASS: safe exit, damage priority, shield, boundaries, and one cue per bullet');
