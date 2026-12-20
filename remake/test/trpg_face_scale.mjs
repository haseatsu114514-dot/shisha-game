import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import { COSTUME_KEYS, resolvedCostumeKey } from "../js/trpg/costumes.js";
import { FACE_FRAC, EYE_Y, NPC_FRAMES, PORTRAIT_FRAMES, EXTRA_PORTRAIT_FRAMES, circleFaceStyle, costumeIconStyle, faceIconStyle, npcBustStyle, npcFaceFrame, portraitFaceFrame } from "../js/trpg/face-crops.js";

const frames = JSON.parse(await readFile(new URL("../img/ui/trpg/costumes/frames.json", import.meta.url), "utf8"));
const CAST = ["hajime", "hiyori", "samechan", "tsumugi", "ageha", "adam", "kuraudo", "sumi", "salaryman"];

function cropStats(frame) {
  const box = frame.box_exact || frame.box;
  const side = box[2] - box[0];
  const cheek = frame.face.w / side;
  const eye = (frame.face.eye_y - box[1]) / side;
  const cx = (frame.face.cx - box[0]) / side;
  return { side, cheek, eye, cx };
}

test("costume frames cover every wired role with a consistent face scale", () => {
  const keys = new Set(frames.map(f => `${f.scenario}/${f.character}/${f.role_id}`));
  assert.equal(frames.length, keys.size, "each costume has exactly one crop");
  assert.deepEqual(keys, COSTUME_KEYS, "every costume key has its matching crop");
  for (const rec of frames) {
    const s = cropStats(rec);
    assert.ok(Math.abs(s.cheek - FACE_FRAC) < 0.03, `${rec.file} cheek frac ${s.cheek}`);
    assert.ok(Math.abs(s.eye - EYE_Y) < 0.03, `${rec.file} eye line ${s.eye}`);
    assert.ok(Math.abs(s.cx - 0.5) < 0.03, `${rec.file} face center ${s.cx}`);
  }
});

test("costume hair gaps follow the art across portrait sizes without cutting eyes or clothing", async () => {
  const { bustFrameStyle, clipHairGaps } = await import("../js/trpg/face-crops.js");
  // Ray through a source pixel center, using the same even-odd rule as the CSS clip.
  function hidden(face, x, y) {
    let inside = false;
    for (const points of face.hair_gaps || []) {
      for (let i = 0, j = points.length - 2; i < points.length; j = i, i += 2) {
        const y1 = points[i + 1], y2 = points[j + 1];
        if ((y1 > y) !== (y2 > y) && x < points[i] + (points[j] - points[i]) * (y - y1) / (y2 - y1)) inside = !inside;
      }
    }
    return inside;
  }
  for (const frame of frames) {
    const { face, file, src } = frame;
    const clip = clipHairGaps({}, face).clipPath;
    assert.equal(costumeIconStyle(frame).clipPath, clip, file);
    assert.equal(bustFrameStyle(face, frame.character).clipPath, clip, file);
    if (!face.hair_gaps) {
      assert.equal(clip, undefined, file);
      continue;
    }
    assert.match(clip, /^polygon\(evenodd,/);
    assert.deepEqual(src, [896, 1200], file);
    for (const points of face.hair_gaps) {
      assert.ok(points.length >= 6 && points.length % 2 === 0, file);
      assert.ok(points.every((v, i) => Number.isFinite(v) && v >= 0 && v <= src[i % 2]), file);
    }
    for (const eye of [face.eye_l, face.eye_r]) assert.ok(!hidden(face, ...eye), file);
  }
  for (const [id, role, paper, keep] of [
    ["hajime", "apprentice", [[388, 132], [389, 177]], [[457, 159]]],
    ["adam", "nico", [[349, 132], [392, 220], [500, 183]], [[430, 160]]],
  ]) {
    const key = resolvedCostumeKey("regular-harbor", id, role);
    const { face } = frames.find(f => [f.scenario, f.character, f.role_id].join("/") === key);
    for (const [x, y] of paper) assert.ok(hidden(face, x + 0.5, y + 0.5), `${key} paper ${x},${y}`);
    for (const [x, y] of keep) assert.ok(!hidden(face, x + 0.5, y + 0.5), `${key} art ${x},${y}`);
  }
});

test("Tsumugi's current costumes use their original alpha, without cuts from the old paper artwork", () => {
  const roles = frames.filter(f => f.character === "tsumugi" && f.scenario !== "leaf-mail");
  assert.equal(roles.length, 12);
  for (const f of roles) {
    assert.equal(f.face.hair_gaps, undefined, f.file);
    assert.equal(costumeIconStyle(f).clipPath, undefined, f.file);
  }
  assert.equal(resolvedCostumeKey("regular-harbor", "tsumugi", "luca"), "ordinary-cup/tsumugi/luca");
});

test("TRPG seat portraits share the same cheek scale and eye line in both styles", () => {
  for (const style of ["classic", "new"]) {
    for (const id of CAST) {
      const frame = portraitFaceFrame(id, style);
      assert.ok(frame, `${style}/${id} has a crop`);
      const s = cropStats(frame);
      assert.ok(Math.abs(s.cheek - FACE_FRAC) < 0.03, `${style}/${id} cheek frac ${s.cheek}`);
      assert.ok(Math.abs(s.eye - EYE_Y) < 0.03, `${style}/${id} eye line ${s.eye}`);
      assert.ok(Math.abs(s.cx - 0.5) < 0.03, `${style}/${id} face center ${s.cx}`);
    }
  }
  assert.equal(Object.keys(PORTRAIT_FRAMES.new).sort().join(), CAST.slice().sort().join());
});

test("circleFaceStyle fills the parent with the crop and keeps the face centered", () => {
  const frame = portraitFaceFrame("samechan", "new");
  const style = circleFaceStyle(frame);
  assert.ok(style);
  const side = frame.face.w / FACE_FRAC;
  assert.ok(Math.abs(parseFloat(style.width) - frame.src[0] / side * 100) < 1e-6);
  assert.equal(style.top, "42%");
  assert.match(style.transform, /^translate\(/);
  // Samechan's shark hood must not be the crop: the face crop is tighter than 400px.
  assert.ok(side < 400, `samechan crop side ${side}`);
});

// オーナー 2026-11-13「キャラの拡大率とかなんか統一感がまだない。アイコンにした時とか並べた時に」（TRF26）
test("costume busts: one character keeps nearly one zoom across costumes, and every cast member lands on the shared frame", async () => {
  const { BUST, bustTypicalWidths, bustCheekWidth } = await import("../js/trpg/face-crops.js");
  const keyed = Object.fromEntries(frames.map(f => [`${f.scenario}/${f.character}/${f.role_id}`, { face: f.face }]));
  const typical = bustTypicalWidths(keyed);
  assert.deepEqual(Object.keys(typical).sort(), [...new Set(frames.map(f => f.character))].sort());
  const zooms = {}, raw = {};
  for (const f of frames) {
    const cheek = bustCheekWidth(f.face, f.character, typical[f.character]);
    assert.ok(cheek > 0 && Number.isFinite(cheek), f.file);
    // The zoom is how many times the art is enlarged so the cheeks fill BUST.face of the card.
    (zooms[f.character] ||= []).push(BUST.face * f.src[0] / cheek);
    (raw[f.character] ||= []).push(BUST.face * f.src[0] / f.face.w);
  }
  for (const [id, list] of Object.entries(zooms)) {
    const spread = Math.max(...list) / Math.min(...list), before = Math.max(...raw[id]) / Math.min(...raw[id]);
    assert.ok(spread <= 1.18, `${id}: the same character is drawn at ${spread.toFixed(2)}x different sizes across costume cards`);
    assert.ok(spread <= before + 1e-9, `${id}: the damping never widens the spread`);
  }
  // 測った頬の幅だけで決めていた時は、はじめの札は 1.4 倍以上ばらついていた。
  assert.ok(Math.max(...raw.hajime) / Math.min(...raw.hajime) > 1.4);
  // A character with a single measured costume, or one missing from the table, falls back to its own measurement.
  assert.equal(bustCheekWidth({ w: 90 }, "nobody", undefined), 90);
  assert.equal(bustCheekWidth({ w: 90 }, "nobody", 90), 90);
  // The eye line leaves room for the hair above it: the top of the head is not cut off for an ordinary haircut.
  assert.ok(BUST.eye >= 0.38 && BUST.eye <= 0.45 && BUST.face > 0.2 && BUST.face < 0.3 && BUST.damp > 0 && BUST.damp < 1);
});

test("NPC frames share the standard circular crop metrics and speaker bust framing", async () => {
  const { SPEAKER_NPC_BUST } = await import("../js/trpg/face-crops.js");
  const { TRPG_NPC_IDS } = await import("../js/trpg/presentation.js");
  const ids = Object.keys(NPC_FRAMES).sort();
  assert.deepEqual(ids, [...TRPG_NPC_IDS].sort(), "NPC_FRAMES matches every wired TRPG NPC portrait");
  assert.equal(ids.length, 24);
  for (const id of ids) {
    const frame = npcFaceFrame(id);
    assert.ok(frame, `missing NPC frame for ${id}`);
    const s = cropStats(frame);
    assert.ok(Math.abs(s.cheek - FACE_FRAC) < 0.03, `npc/${id} cheek frac ${s.cheek}`);
    assert.ok(Math.abs(s.eye - EYE_Y) < 0.03, `npc/${id} eye line ${s.eye}`);
    assert.ok(Math.abs(s.cx - 0.5) < 0.03, `npc/${id} face center ${s.cx}`);
    const bust = npcBustStyle(id);
    assert.ok(bust, `missing npcBustStyle for ${id}`);
    const widthPct = parseFloat(bust.width);
    const drawnCheekFrac = (frame.face.w / frame.src[0]) * (widthPct / 100);
    assert.ok(Math.abs(drawnCheekFrac - SPEAKER_NPC_BUST.face) < 1e-6, `npc/${id} bust cheek frac ${drawnCheekFrac}`);
    assert.equal(bust.top, `${SPEAKER_NPC_BUST.eye * 100}%`);
    assert.match(bust.transform, /^translate\(-[\d.]+%, -[\d.]+%\)$/);
  }
  assert.equal(npcFaceFrame("unknown_npc"), null);
  assert.equal(npcBustStyle("unknown_npc"), null);
});

test("extended cast (sai, regulars), regular-table costume aliases, speaker bust framing, and expression shifts share one eye line and center", async () => {
  const { bustTypicalWidths, bustFrameStyle, PORTRAIT_FACE_SHIFTS } = await import("../js/trpg/face-crops.js");
  const { portraitBoxStyle } = await import("../js/trpg/presentation.js");
  const manifest = JSON.parse(await readFile(new URL("../data/manifest.json", import.meta.url), "utf8"));
  for (const style of ["classic", "new"]) {
    for (const id of ["sai", "regulara", "regularb"]) {
      assert.ok(EXTRA_PORTRAIT_FRAMES[style]?.[id]);
      const frame = portraitFaceFrame(id, style, manifest);
      assert.ok(frame, `${style}/${id} resolves via portraitFaceFrame`);
      const s = cropStats(frame);
      assert.ok(Math.abs(s.cheek - FACE_FRAC) < 0.03, `${style}/${id} cheek frac ${s.cheek}`);
      assert.ok(Math.abs(s.eye - EYE_Y) < 0.03, `${style}/${id} eye line ${s.eye}`);
      assert.ok(Math.abs(s.cx - 0.5) < 0.03, `${style}/${id} face center ${s.cx}`);
    }
  }
  assert.equal(resolvedCostumeKey("regular-harbor", "hajime", "sailor"), "ordinary-cup/hajime/sailor");

  const keyed = Object.fromEntries(frames.map(f => [`${f.scenario}/${f.character}/${f.role_id}`, f]));
  const typical = bustTypicalWidths(keyed);
  for (const f of frames) {
    const st = bustFrameStyle(f.face, f.character, typical[f.character], { faceFrac: 0.24, eyeFrac: 0.4, forImg: true });
    for (const [width, height] of [[232, 318], [0.86 * 318, 318]]) {
      const wPx = width * parseFloat(st.width) / 100;
      const figTop = height * parseFloat(st.top) / 100 - (f.face.eye_y - f.face.figtop) * (wPx / f.src[0]);
      assert.ok(figTop >= 0, `${f.file} head/hat clipped in ${width}x${height} dock: ${figTop}`);
    }
    const match = /translate\(-([\d.]+)%,/.exec(st.transform);
    assert.ok(match && Math.abs(parseFloat(match[1]) - (f.face.cx / f.src[0] * 100)) < 0.01);
  }

  for (const id of [...CAST, "sai", "regulara", "regularb"]) {
    const base = portraitBoxStyle(manifest, id, { face: "normal", faceFrac: 0.245, eyeFrac: 0.35 });
    assert.equal(base.top, "35%");
    const exprs = PORTRAIT_FACE_SHIFTS.new?.[id] || {};
    for (const face of Object.keys(exprs)) {
      const shifted = portraitBoxStyle(manifest, id, { face, faceFrac: 0.245, eyeFrac: 0.35 });
      assert.equal(shifted.top, "35%");
      assert.equal(shifted.width, base.width);
      assert.notEqual(shifted.transform, base.transform, `new/${id}/${face} compensates canvas offset`);
    }
  }
});

test("round icons resolve the displayed style and expression before positioning the eyes", () => {
  const manifest = { portraits: { hiyori: { faces: ["normal", "surprise"] } },
    portraitVariants: { new: { hiyori: { faces: ["surprise"] } } } };
  assert.deepEqual(faceIconStyle("hiyori", "new", manifest), faceIconStyle("hiyori", "classic"));
  assert.notDeepEqual(faceIconStyle("hiyori", "new", manifest, "surprise"), faceIconStyle("hiyori", "new"));
  assert.deepEqual(faceIconStyle("hiyori", "classic", manifest, "missing"), faceIconStyle("hiyori", "classic"));
});

test("large TRPG portraits keep wide hair and tall costume headwear inside their frames", async () => {
  const { portraitBoxStyle } = await import("../js/trpg/presentation.js");
  const { bustFrameStyle, bustTypicalWidths } = await import("../js/trpg/face-crops.js");
  const manifest = JSON.parse(await readFile(new URL("../data/manifest.json", import.meta.url), "utf8"));
  const project = (style, x, y, ratio = 1) => {
    const [tx, ty] = style.transform.match(/-?[\d.]+/g).map(Number);
    const zoom = parseFloat(style.width) / 100 / 896;
    return [0.5 + (x + tx * 896 / 100) * zoom, parseFloat(style.top) / 100 + (y + ty * 1200 / 100) * zoom * ratio];
  };
  const face = "surprise";
  const ageha = portraitBoxStyle(manifest, "ageha", { face, fitStandingPortrait: true });
  assert.ok(project(ageha, 292, 201)[0] >= 0.02);
  assert.ok(project(ageha, 703, 201)[0] <= 0.98 + 1e-9);
  assert.deepEqual(portraitBoxStyle(manifest, "tsumugi", { face, fitStandingPortrait: true }),
    portraitBoxStyle(manifest, "tsumugi", { face }));

  const keyed = Object.fromEntries(frames.map(f => [`${f.scenario}/${f.character}/${f.role_id}`, f]));
  const typical = bustTypicalWidths(keyed);
  const costumeKey = "moonflower-encore/ageha/kirara";
  const kirara = bustFrameStyle(keyed[costumeKey].face, "ageha", typical.ageha, { costumeKey, faceFrac: 0.24 });
  assert.ok(project(kirara, 233, 204)[0] >= 0.02 - 1e-9);
  assert.ok(project(kirara, 712, 204)[0] <= 0.98 + 1e-9);
  for (const [key, { face: costumeFace, character }] of Object.entries(keyed)) {
    const cutIn = bustFrameStyle(costumeFace, character, typical[character], { costumeKey: key, boxAspect: 1 });
    assert.ok(project(cutIn, costumeFace.cx, costumeFace.figtop)[1] >= -1e-9, key + " crown is visible");
  }
});

test("Hiyori's lower face and cheek span stay registered across six costumes and expressions", () => {
  function project(style, [x, y]) {
    const [tx, ty] = style.transform.match(/-?[\d.]+/g).map(Number);
    const scale = parseFloat(style.width) / 100 / 896;
    return [0.5 + (x + tx * 8.96) * scale, EYE_Y + (y + ty * 12) * scale];
  }
  // Independent screenshot landmarks: chin and cheek contour, plus the mouth
  // (excluded from fitting because a surprised or smiling mouth changes shape).
  const samples = [
    ["normal", [517.5, 321.5], [478.5, 304.5], [540.5, 299.0], [512.5, 305.5], [482, 289], [522, 274]],
    ["rosa", [512.5, 308.5], [475.0, 290.5], [537.0, 286.0], [508.5, 292.5], [480, 276], [518, 262]],
    ["marta", [515.5, 310.5], [479.0, 293.5], [540.5, 289.5], [511.0, 295.0], [482, 278], [522, 265]],
    ["otto", [512.5, 322.0], [479.0, 302.0], [539.5, 301.0], [510.0, 304.5], [483, 283], [524, 274]],
    ["midori", [521.0, 322.0], [482.5, 304.5], [544.0, 300.0], [516.0, 305.5], [486, 289], [526, 273]],
    ["yura", [535.0, 324.5], [497.0, 306.0], [560.5, 302.5], [530.0, 308.0], [500, 290], [544, 274]],
    ["neri", [525.0, 315.5], [487.0, 298.5], [549.5, 294.0], [520.0, 300.0], [492, 284], [530, 269]],
    ["smile", [526.0, 323.0], [486.0, 306.0], [548.0, 299.5], [519.5, 308.5], [488, 294], [530, 276]],
    ["surprise", [520.5, 329.5], [482.0, 311.5], [546.0, 307.0], [515.5, 314.0], [485, 293], [526, 277]],
    ["sad", [519.5, 326.0], [480.0, 308.0], [543.5, 303.5], [515.0, 311.5], [484, 294], [526, 279]],
  ];
  const base = faceIconStyle("hiyori", "new");
  const [, chin0, left0, right0, mouth0] = samples[0];
  for (const [id, chin, left, right, mouth, eyeL, eyeR] of samples) {
    const frame = frames.find(f => f.character === "hiyori" && f.role_id === id);
    const style = frame ? costumeIconStyle(frame) : faceIconStyle("hiyori", "new", null, id);
    const maxError = (a, b) => Math.max(...a.map((v, i) => Math.abs(v - b[i])));
    assert.ok(maxError(project(style, chin), project(base, chin0)) < .016, id + " chin");
    const span = project(style, right)[0] - project(style, left)[0];
    assert.ok(Math.abs(span - (project(base, right0)[0] - project(base, left0)[0])) < .019, id + " jaw");
    const eyeY = (project(style, eyeL)[1] + project(style, eyeR)[1]) / 2;
    assert.ok(Math.abs(eyeY - EYE_Y) < .023, id + " eye line");
    if (!["surprise", "smile", "sad"].includes(id)) {
      assert.ok(maxError(project(style, mouth), project(base, mouth0)) < .025, id + " mouth");
    }
  }
});
