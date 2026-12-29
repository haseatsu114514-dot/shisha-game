// #590: adopted C from first display, all canonical expressions, fixed across caption/face changes.
import { savePortrait } from "./portrait.mjs";
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { chromium } from 'playwright';

const base = process.env.BASE_URL || 'http://127.0.0.1:8123/remake/';
const out = path.resolve(process.env.ARTIFACT_DIR || '.codex/artifacts/continue-closeup');
fs.mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ headless: true,
  ...(process.env.CHROME_EXECUTABLE_PATH ? { executablePath: process.env.CHROME_EXECUTABLE_PATH } : {}) });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [], failed = [], records = [];
function assertLatestPortrait(src, speaker, face) {
  const expectedFace = speaker === 'ageha' && face === 'excited' ? 'smile' : face;
  const folder = ["rio", "tsumugi"].includes(speaker) ? "new" : "new/handdrawn";
  const expected = `/img/sprites/character_variants/${folder}/${speaker}/chr_${speaker}_${expectedFace}.webp`;
  assert.ok(new URL(src).pathname.endsWith(expected), `${speaker} ${face} should load ${expected}, got ${src}`);
}
page.on('pageerror', e => errors.push(e.message));
page.on('response', r => {
  if (new URL(r.url()).origin === new URL(base).origin && r.status() >= 400) {
    failed.push({ url: r.url(), status: r.status() });
  }
});
await page.route('**/assets/audio/bgm/bgm_continue_urgent.mp3', r => r.abort());

try {
  await page.goto(new URL('continue-preview.html', base).href);
  await page.waitForFunction(() => !document.querySelector('#preview-play').disabled);
  // Measure settled composition; continue_typing/neon cover live entry, cues, reactions and motion reduction.
  await page.addStyleTag({ content: `
    #preview-tools,#preview-error{display:none!important}#viewport{inset:0!important}
    .gameover,.gameover *,.gameover *::before,.gameover *::after{animation:none!important;transition:none!important}
  ` });
  const { faces, scripted } = await page.evaluate(async () => {
    const { DB, portraitInfo } = await import('./js/core/data.js');
    const { config } = await import('./js/core/state.js');
    const { continueFraming, createContinueView } = await import('./js/chapters/continue-view.js');
    const { scriptFaces, SUMI_CONTINUE_SCRIPTS } = await import('./js/chapters/gameover.js');
    const { LOVER_CONTINUE_SCRIPTS } = await import('./js/chapters/continue-lovers.js');
    const scripts = { sumi: SUMI_CONTINUE_SCRIPTS, ...Object.fromEntries(
      Object.entries(LOVER_CONTINUE_SCRIPTS).map(([speaker, script]) => [speaker, [script]]),
    ) };
    config.bgmVolume = config.seVolume = 0;
    window.closeupQA = {
      mount(speaker, face, layout = 'neon') {
        const script = scripts[speaker][0];
        const view = createContinueView({
          script, speaker, character: speaker, lover: speaker !== 'sumi', layout,
        });
        document.querySelector('#screen').replaceChildren(view.root);
        this.initial = { src: view.root.querySelector('.go-sumi-img').src, face: script.cues[0].face };
        this.view = view;
        if (face) view.face(face, false);
        view.setCaption('お前いま諦めようとしたな！？');
        view.reveal();
        view.setCount(12, .4);
        return view;
      },
      async measure(speaker, face) {
        const view = this.mount(speaker, face);
        await Promise.all([...view.root.querySelectorAll('img')].map(i => i.decode()));
        await document.fonts.ready;
        const info = portraitInfo(speaker, face, view.root.dataset.portraitStyle), f = continueFraming(info);
        const stage = document.querySelector('#stage').getBoundingClientRect(), scale = stage.width / 1280;
        const box = element => {
          const r = element.getBoundingClientRect();
          return { x: (r.x - stage.x) / scale, y: (r.y - stage.y) / scale, w: r.width / scale, h: r.height / scale };
        };
        const portrait = view.root.querySelector('.go-sumi-img');
        const image = box(portrait);
        return {
          speaker, face, viewport: { width: innerWidth, height: innerHeight }, image,
          src: portrait.src, initial: this.initial,
          faceBox: { cx: image.x + image.w * f.cx, cy: image.y + image.h * (f.top + f.size / 2), size: image.h * f.size },
          left: box(view.root.querySelector('.go-left')), title: box(view.root.querySelector('.go-title')),
          hud: box(view.root.querySelector('.go-clock')), caption: box(view.dialogue), buttons: [box(view.retry), box(view.quit)],
          loaded: [...view.root.querySelectorAll('img')].every(i => i.complete && i.naturalWidth > 0),
        };
      },
      async switchFace(speaker, face) {
        const view = this.view;
        view.face(face, false);
        const image = view.root.querySelector('.go-sumi-img');
        await image.decode();
        const f = continueFraming(portraitInfo(speaker, face, view.root.dataset.portraitStyle)), before = image.style.cssText;
        view.setCaption('台詞送りで構図を変えない');
        view.reveal(.2);
        view.reveal();
        return {
          src: image.src,
          size: parseFloat(image.style.height) * f.size,
          cy: parseFloat(image.style.top) + parseFloat(image.style.height) * (f.top + f.size / 2),
          unchanged: before === image.style.cssText,
        };
      },
    };
    const draw = (speaker, expressions) => [...new Set(expressions)].map(face => ({ speaker, face }));
    return {
      faces: Object.entries(scripts).flatMap(([speaker, entries]) => draw(speaker, [
        ...Object.keys(DB.manifest.continuePortraits[speaker] || {}), ...entries.flatMap(scriptFaces),
      ])),
      scripted: Object.entries(scripts).flatMap(([speaker, entries]) => draw(speaker, entries.flatMap(scriptFaces))),
    };
  });
  const saveBefore = await page.evaluate(() => JSON.stringify({ ...localStorage }));
  const speakers = [...new Set(faces.map(f => f.speaker))];
  assert.equal(speakers.length, 9);
  assert.ok(scripted.some(({ speaker }) => speaker === 'noor'), 'Noor has a Continue script');
  assert.ok(scripted.some(({ speaker, face }) => speaker === 'ageha' && face === 'excited'), 'Ageha exercises the latest smile fallback');
  for (const viewport of [
    { width: 1280, height: 720 }, { width: 1920, height: 1080 },
    { width: 844, height: 390 }, { width: 667, height: 375 },
  ]) {
    await page.setViewportSize(viewport);
    for (const { speaker, face } of faces) {
      const m = await page.evaluate(({ speaker, face }) => closeupQA.measure(speaker, face), { speaker, face });
      assert.ok(m.loaded);
      assertLatestPortrait(m.initial.src, speaker, m.initial.face);
      assertLatestPortrait(m.src, speaker, face);
      assert.ok(Math.abs(m.faceBox.size - 524.8) < .15, JSON.stringify(m));
      assert.ok(Math.abs(m.faceBox.cx - 640) < .15, JSON.stringify(m));
      assert.ok(Math.abs(m.faceBox.cy - 273) < .15, JSON.stringify(m));
      assert.ok(Math.abs(m.left.y) < .15 && Math.abs(m.left.h - 720) < .15, JSON.stringify(m));
      // C's bbox bottom is 535.4, within one stage pixel of the subtitle's top border (535).
      assert.ok(m.faceBox.cy + m.faceBox.size / 2 <= m.caption.y + 1, 'face bbox reaches subtitle');
      assert.ok(m.faceBox.cx + m.faceBox.size / 2 <= m.hud.x, 'face bbox reaches HUD');
      records.push(m);
      if (viewport.width === 1280) await savePortrait(page, { path: path.join(out, `${speaker}-${face}.png`) });
    }
  }
  for (const speaker of speakers) {
    const expressions = faces.filter(f => f.speaker === speaker).map(f => f.face);
    await page.evaluate(({ speaker, face }) => { closeupQA.mount(speaker, face); }, { speaker, face: expressions[0] });
    for (const face of [...expressions, ...expressions.toReversed()]) {
      const m = await page.evaluate(({ speaker, face }) => closeupQA.switchFace(speaker, face), { speaker, face });
      assertLatestPortrait(m.src, speaker, face);
      assert.ok(m.unchanged, 'captions must not reframe the portrait');
      assert.ok(Math.abs(m.size - 524.8) < .001);
      assert.ok(Math.abs(m.cy - 273) < .02, JSON.stringify({ speaker, face, ...m }));
    }
  }
  await page.setViewportSize({ width: 390, height: 844 });
  const vertical = await page.evaluate(async () => {
    const { initLook } = await import('./js/core/look.js');
    const { verticalPortraits } = await import('./js/core/portrait-resolver.js');
    initLook({ look: 'vertical', chapter: () => 4 });
    return verticalPortraits();
  });
  assert.equal(vertical, true, 'the portrait viewport exercises the vertical art selection');
  for (const speaker of speakers) {
    const initial = await page.evaluate(speaker => {
      closeupQA.mount(speaker, undefined, 'manga');
      return closeupQA.initial;
    }, speaker);
    assertLatestPortrait(initial.src, speaker, initial.face);
    for (const { face } of scripted.filter(f => f.speaker === speaker)) {
      const m = await page.evaluate(({ speaker, face }) => closeupQA.switchFace(speaker, face), { speaker, face });
      assertLatestPortrait(m.src, speaker, face);
    }
  }
  assert.equal(await page.evaluate(() => JSON.stringify({ ...localStorage })), saveBefore);
  assert.deepEqual(errors, []);
  assert.deepEqual(failed, []);
  fs.writeFileSync(path.join(out, 'metrics.json'), JSON.stringify({
    faces: faces.length, speakers: speakers.length, viewportCases: records.length, switches: faces.length * 2,
    verticalCases: scripted.length, errors, failed, saveUnchanged: true, records,
  }, null, 2));
  console.log(`PASS: Latest portraits in landscape and portrait, C 524.8px centered at (640,273); ${faces.length} expressions × 4 sizes and ${scripted.length} portrait cases`);
} finally { await browser.close(); }
