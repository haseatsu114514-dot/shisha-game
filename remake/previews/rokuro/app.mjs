// ろくろ（陶芸工房「雲窯 東京工房」でハガルを挽く）の画面。2026-12-02 試作。
// 仕組みは model.mjs、描画は render.mjs、音は sfx.mjs。ここは入力・毎コマの進行・画面の文字・本編との受け渡し。
//
// 本編からは DJ と同じく iframe で重ねて開く（?embed=1）。本編へ送るのは2つだけ:
//   {type:'rokuro-result', version:2, grade, score, shape, family, tier, cleared, clears, steps, evenness, warped, collapses, piercedBottom, twisted, hagal}
//     … 結果の札で「これにする」を押した時に1回だけ（「もう一度」で挽き直した器は送らない）。clears は、この回
//       （「もう一度」を含む）にクリアした段。本編は窯に入れた時に段のクリアを記録する（上級を初めてなら白火1つ）
//   {type:'rokuro-exit'} … 「戻る」か「これにする」の後。本編は iframe を片付ける
// 引数: ?embed=1 / ?mute=1 / ?vol=0〜1 / ?bgm=0〜1 / ?time=night（夜の工房）/ ?style=classic（顔アイコンを現行版の絵に）
//       ?tiers=easy,normal（選べる段）&tier=normal（はじめに選んでおく段）&cleared=easy（クリア済みの段）
//       … 本編が渡す。単体で開いた時（embed なし・tiers なし）は全部の段を選べて、はじめは初級
//       ?pilot=auto&shape=tsutsu|wan|hira&rate=1〜6（試験用の自動操縦。上手な人の入力で最後まで挽く）
//       ?gl=0（立体を使わず 2D で描く）/ ?hq=1（GPU の無い環境でも立体を細かく描く。試験の撮影用）
import { MAX_RPM, STEPS, STEP_LABELS, SPEED_BANDS, SHAPES, WEIGHTS, createThrow, step, throwResult, pilotInput, nearestShape, autoPedal,
  TIERS, TIER_LABEL, ROKURO_CLEAR_GRADE } from './model.mjs';
import { rokuroKey, rokuroArt } from '../../js/core/rokuro.js';
import { tierLockNote } from '../../js/core/play-tiers.js';
import { draw, targetParams, easeParams, spawnSlip, pullBounds, ART, prepareRenderArt } from './render.mjs';
import { createGL } from './gl.mjs';
import { drawOverlay, surface, preparePovArt } from './pov.mjs';
import { createSfx } from './sfx.mjs';
import { drawGuide } from './guide-diagram.mjs';
import { prepareFinishing, drawFinishing, drawKiln, PUNCH_START, PUNCH_COMPLETE, FINISH_STILLS, FINISH_SOUND_CUES } from './finish-drawing.mjs';
import { createPunch } from './punch.mjs';
import { createFiredViewer } from './fired-view.mjs';

const params = new URLSearchParams(location.search);
const embedded = params.get('embed') === '1' && window.parent !== window;
const pilot = params.get('pilot') === 'auto';
const fullQuality = params.get('hq') === '1';
const pilotShape = Object.hasOwn(SHAPES, params.get('shape') || '') ? params.get('shape') : 'wan';
const rate = pilot ? Math.min(6, Math.max(1, Number(params.get('rate')) || 1)) : 1;
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
function audioLevel(name, fallback) {
  const raw = params.get(name), value = Number(raw);
  return raw === null || !Number.isFinite(value) ? fallback : Math.max(0, Math.min(1, value));
}
const volume = audioLevel('vol', 0.6);
const sfx = createSfx({ muted: params.get('mute') === '1', volume, musicVolume: audioLevel('bgm', audioLevel('vol', 0.5)) });
const tell = message => { try { if (embedded) window.parent.postMessage(message, location.origin); } catch { /* 本編が無くても遊べる */ } };

const $ = id => document.getElementById(id);
const board = $('board'), canvas = $('wheel'), ctx = canvas.getContext('2d');
const firedViewer = createFiredViewer($('res-fired'), $('res-turn'), $('res-art'));
// 立体の土と盤（WebGL）と作業用スプライト。初期の見本画面を速く出すため、開始時または初回描画後のアイドル時に遅延初期化する。
let gl3d = null;
let playReady = false;
function ensurePlayResources() {
  if (playReady) return;
  playReady = true;
  prepareRenderArt(scheduleFrame);
  preparePovArt(scheduleFrame);
  if (params.get('gl') !== '0') {
    gl3d = createGL($('clay3d'), {
      texture: ART.clay, full: fullQuality, onMaterialReady: scheduleFrame,
    });
  }
}
const night = params.get('time') === 'night';
const IMG = '../../img/';
const art = name => `${IMG}ui/making/${name.replace(/\.png$/, '.webp')}`;
$('studio').src = `${IMG}backgrounds/bg_kumogama_studio_${params.get('time') === 'night' ? 'night' : 'day'}.webp`;
$('face').src = `${IMG}ui/face_icons/${params.get('style') === 'classic' ? '' : 'new/'}face_meguru.webp`;
// 作りたい見本を先に選び、挽き上げたときの土の幅と形の印に反映する。
let pattern;
let family = params.get('family') === 'phunnel' ? 'phunnel' : 'straight';
let pendingHotSrc = '';
function loadIntroHot() {
  if (pendingHotSrc && $('intro-hot').getAttribute('src') !== pendingHotSrc) $('intro-hot').src = pendingHotSrc;
}
function syncEasyShapeArt() {
  for (const b of $('easy-shapes').children) {
    const sample = art(rokuroArt(b.dataset.easyShape, family).cool);
    b.style.setProperty('--cup-art', `url("${sample}")`);
  }
}
function choosePattern(id) {
  pattern = id;
  const sh = SHAPES[id];
  const preview = rokuroArt(id, family);
  const coolSrc = art(preview.cool);
  pendingHotSrc = art(preview.hot);
  $('intro-art').src = coolSrc;
  if ($('glaze-sample').getAttribute('aria-pressed') === 'true' || ($('intro-art').complete && $('intro-art').naturalWidth)) loadIntroHot();
  else $('intro-art').addEventListener('load', loadIntroHot, { once: true });
  $('pattern-note').textContent = `${sh.capacity}g　${sh.quirk}　／　${family === 'phunnel' ? '保温系' : '直熱系'}と好相性`;
  const kind = family === 'phunnel' ? 'ファンネル' : 'ストレート';
  $('start').textContent = `${sh.label}の${kind}を挽く`;
  for (const b of document.querySelectorAll('[data-pattern]')) b.setAttribute('aria-pressed', String(id === b.dataset.pattern));
  for (const el of document.querySelectorAll('#shape-marks li,[data-easy-shape]')) {
    el.toggleAttribute('data-goal', id === (el.dataset.shape || el.dataset.easyShape));
  }
}
for (const b of document.querySelectorAll('[data-pattern]')) b.addEventListener('click', () => choosePattern(b.dataset.pattern));
function chooseFamily(value) {
  family = value;
  board.dataset.family = family;
  for (const b of document.querySelectorAll('.families button')) {
    b.setAttribute('aria-pressed', String(b.dataset.family === family));
  }
  if (board.dataset.phase !== 'intro') syncEasyShapeArt();
  choosePattern(pattern || pilotShape);
}
for (const b of document.querySelectorAll('.families button')) b.addEventListener('click', () => {
  if (phase !== 'intro') return;
  chooseFamily(b.dataset.family);
  s = createThrow(tier, family);
  scheduleFrame();
});
chooseFamily(family);
$('glaze-sample').addEventListener('pointerenter', loadIntroHot, { once: true });
$('glaze-sample').addEventListener('click', () => {
  loadIntroHot();
  const hot = $('glaze-sample').getAttribute('aria-pressed') !== 'true';
  $('glaze-sample').setAttribute('aria-pressed', String(hot));
  $('glaze-hint').textContent = hot ? 'もう一度触れて冷ます' : '器に触れて温める';
});
if (embedded) $('exit').hidden = false;

// ── 段（初級・中級・上級）。初級は最初から、上の段はひとつ下の段のクリアで開く（この回にクリアした段でも開く） ──
const tierList = name => (params.get(name) || '').split(',').filter(t => TIERS.includes(t));
const givenOpen = embedded || params.has('tiers') ? tierList('tiers') : [...TIERS];
const knownClears = new Set(tierList('cleared')), sessionClears = new Set();
const clearedTier = t => knownClears.has(t) || sessionClears.has(t);
function tierIsOpen(t) {
  const i = TIERS.indexOf(t);
  return i === 0 || givenOpen.includes(t) || TIERS.some((c, j) => j >= i - 1 && clearedTier(c));
}
const highestOpen = () => [...TIERS].reverse().find(tierIsOpen);
const wantedTier = params.get('tier') || (embedded || params.has('tiers') ? null : 'easy');
let tier = TIERS.includes(wantedTier) && tierIsOpen(wantedTier) ? wantedTier : highestOpen();
const TIER_HINT = { easy: '片手・自動回転', normal: 'ペダル手動', hard: '精密な力加減' };
function renderTiers() {
  board.dataset.tier = tier;
  $('tiers').replaceChildren(...TIERS.map(t => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'tier';
    b.dataset.tier = t;
    b.dataset.test = `rokuro-tier-${t}`;
    b.disabled = !tierIsOpen(t);
    b.setAttribute('aria-pressed', String(t === tier));
    const name = document.createElement('b'), note = document.createElement('small');
    name.textContent = TIER_LABEL[t] + (clearedTier(t) ? ' ✓' : '');
    note.textContent = tierIsOpen(t) ? TIER_HINT[t] : tierLockNote(t);
    b.append(name, note);
    b.addEventListener('click', () => {
      tier = t;
      renderTiers();
      // 最初の画面で選び直したら、メグルの案内で照らす合図・目安もその段のものにする
      if (phase === 'intro') { s = createThrow(tier, family); scheduleFrame(); }
    });
    return b;
  }));
  const gift = embedded ? (clearedTier('hard') ? '上級はクリア済み' : '上級を初めてクリアすると白火1つ') : '';
  $('tier-note').textContent = `評価${ROKURO_CLEAR_GRADE}以上でクリア。${gift}`;
}
renderTiers();

// メグルの一言（「／」で改行。台詞の終わりに「。」を付けない）
const LINES = {
  ready: '手、見せて。……うん。／火の世話で忙しそうな手だ',
  center: 'ほら、土が暴れてる。／両側からおさえよう',
  centerHalf: 'ずいぶん素直だねえ。／……土に言ったんだよ',
  tooHard: '土に恨みでもある？／ちょっと力を抜こう',
  collapse: 'あ、逃げた。足もないのに。／大丈夫、まだ戻せるよ',
  centerSlow: '芯出しは、ペダルを深めに踏んで',
  open: 'あんまり深いと、底が抜けるよ',
  openEasy: '底は残そうね。／「離す」が出たら指を上げて',
  shallow: 'もう少しだけ。／底の土は残してね',
  pierce: '底まで開通。早いなあ。／底は僕がつなぐよ',
  openDone: 'いい底。／穴を抜く厚みが残ってる',
  pull: '指は、縁の手前まで',
  pullGood: '手つきがいい。しゃくだなあ。／もう一回、下から',
  pullOk: 'うん、いい厚み。／もう一回、下から',
  pullTap: '指をつけたまま、／金の輪を追ってごらん',
  pullRetry: '下の丸から、もう一度。／上まで指を離さずにね',
  pullShort: '途中で離すと、／そこで段になるよ',
  pullTrace: '土の壁をそろえるよ。／指の高さを輪に合わせて',
  pullFast: '挽くときは、回転をゆるめて',
  shape: '器の口を決めようか。／口ほどに物を言うからね',
  shapeHint: '押したまま、／左右にずらしてみて',
  tsutsu: '筒か。欲張りだねえ。／背が高いと棚を選ぶよ',
  wan: '椀。素直すぎて、／ちょっと退屈だな',
  hira: '平か。僕よりせっかちだね。／温まるのも冷めるのも早い',
  cut: '糸は水平にね',
  twisted: '底までひねくれた。／せっかくだし残そうか',
  cleanCut: 'はい、切れた',
  S: '上手だね。困ったなあ。／ケチをつける仕事がなくなった',
  A: 'いい器になるよ。／窯の中で猫かぶりが取れる',
  B: 'ちゃんと器になった。／指の跡が残ってて、いい',
  C: '癖があるねえ。／僕なら、棚の真ん中に置く',
  finish: 'ここからは窯番の出番。／土より気難しいんだよ、窯は',
  spire: '真ん中は残してね。／周りをくぼませよう',
  drySpire: '真ん中の出っ張りに、／一つだけ穴を抜こう',
  dry: '半乾きのうちに、／底に煙の通り道を作ろう',
};
const THROW_DEMO = 'https://www.youtube.com/watch?v=rLcj-9tmnww';
const HOLE_DEMO = 'https://www.lakesidepottery.com/HTML%20Text/Tips/making-large-hookah-bowl-tutorial.htm#:~:text=When%20clay%20is%20leather-hard';
const GUIDE = {
  center: {
    purpose: '土のぶれを抑える',
    reason: '回る土を両手で包んで、軸を真ん中に。ここでぶれを取ると、壁の厚みがそろう。',
    diagram: '横と上から土を支えて回転の中心にそろえる図',
    input: '土の端から中心へ寄せて止める。押す・離すでも調節できる',
    easyInput: '両手の間に向けてなぞり、そのまま押さえる。長押しだけでもOK',
    check: '土のぶれが止まると次へ',
    easyCheck: '長押しでもOK。土のぶれが消えるまで',
    demo: 317,
  },
  open: {
    purpose: '底を残してくぼませる',
    reason: '親指で中心を押し下げ、器の底を作る。半乾きになってから通気穴を抜けるよう、厚みを残そう。',
    diagram: '親指を中心に沈め、底の厚みを残して横へ広げる図',
    input: '下に引くと深くなる。長押しでも進む。金の帯で離そう',
    easyInput: '真ん中から下へなぞるか、長押し。「離す」の合図で指を上げる',
    check: '深さが金の帯の中で離すと、底が残る',
    easyCheck: '長押しでもOK。金の帯で離して底を残す',
    demo: 477,
  },
  pull: {
    purpose: '壁を薄く高く伸ばす',
    reason: '回転を落とし、内と外から壁を挟んでゆっくり上へ。指が通ったところから、土が薄く伸びていく。',
    diagram: '内と外から壁を挟み、両方の指を一緒に上げる断面図',
    input: '金の輪を下から上へ ×3',
    easyInput: '下から上へなぞる ×2',
    check: '金の輪と指の高さを合わせて、厚みをそろえる',
    easyCheck: '土の下から上へ。途中で離してもやり直せる',
    demo: 523,
  },
  shape: {
    purpose: '口の広さを整える',
    reason: '内側で支えながら、外側から木のコテを当てる。左ですぼめて筒に、右で広げて平に、真ん中で椀に。',
    diagram: '内側から壁を支え、外側にコテを当てて口の広さを変える図',
    input: '押して左右へ → 離して決定',
    easyInput: '土を左右に動かして見比べ、札をタップで決定',
    check: '金色になった形で指を離すと決まる',
    easyCheck: '土を左右になぞると、口の広さが変わる',
    demo: 708,
  },
  cut: {
    purpose: '底に糸を通して外す',
    reason: 'ろくろを止めて、張った糸を盤に沿わせて引く。糸が浮くと、せっかく挽いた脚まで削れてしまう。',
    diagram: '張った糸を器の底に沿わせ、水平に引く図',
    input: 'ペダルを戻し、糸を横に引く。タップでも切れる',
    easyInput: '指を横に滑らせる。タップでも切れる',
    check: '回転が止まってから切ると、底がねじれない',
    easyCheck: 'タップでもOK。止まるまで少し待とう',
    demo: 1154,
  },
};
const PULL_TIPS = {
  early: '輪が上に着くまで指を離さない',
  fastWheel: 'ペダルを戻して回転を落とす',
  slowWheel: 'ペダルを踏んで回転を上げる',
  wheel: '回転をペダルの金の帯に保つ',
  lag: '指を少し速く動かす',
  lead: '指を少しゆっくり動かす',
  trace: '指と金の輪の高さを合わせる',
};
const PRACTICE_TIPS = {
  center: '回転と押す力を金の帯に保つ',
  open: '深さが金の帯に届いたら指を離す',
  pull: '指と金の輪の高さを合わせる',
  shape: '狙う形の印に合わせて指を離す',
  cut: '回転が止まってから糸を引く',
};
/** 形を選ぶ理由。性能は形だけで決まる（評価と段は器の記録）。本編の機材の札（looks/vertical/craft/equipment.js）と同じ中身を短く */
const SHAPE_EFFECT = { tsutsu: '量が多い。熱がこもり冷めにくい', wan: '示温釉の色で温度がいちばん読める', hira: '適温の幅が広め。すぐ冷める' };
/** 適温の幅の比べる基準（はじめのシリコンボウル。temperature-model.js の EQUIP_WIDTH_FACTORS.bowl.silicone_bowl） */
const BASE_WIDTH = 1;
const PAD_WORDS = { open: '沈める', pull: '下から上へ', shape: '', cut: '糸を引く' };
// 帯の端に届く少し前に合図し、指を動かす余裕を作る。帯は段で違う（s.cfg.center）
const centerCue = () => { const c = s.cfg.center; return { press: (c.band[0] + c.sweet) / 2, release: (c.sweet + c.band[1]) / 2 }; };

let s = createThrow(tier, family), phase = 'intro', viewParams = null, lastResult = null, kept = false, memory = {};
let weakestPull = null;
let finishElapsed = 0, finishCue = 0;
let heatLevel = 0, heatTarget = 0, heatTick = 0;
const startEffects = () => ({ collapse: 0, lift: 0, parts: [] });
let fx = startEffects();
const input = { pedal: 0, press: false, handX: 0, handY: 0, shapeChoice: null, cutTap: false };
const view = { ctx, w: 686, h: 600 };
let offTime = 0, lastSaid = { key: '', at: -9 }, clock = 0, keyHold = false;

// UI は実寸の縦グリッド。絵の座標だけを盤の幅にそろえ、見えている手元の高さでカメラを決める。
function fit() {
  const w = canvas.clientWidth, h = canvas.clientHeight;
  if (!w || !h) return;
  if (board.dataset.phase === 'play') ensurePlayResources();
  const pixelRatio = gl3d?.software && !fullQuality ? 1 : devicePixelRatio || 1;
  const ratio = pixelRatio * w / view.w;
  const pr = fullQuality ? Math.min(2, Math.max(1, ratio)) : Math.min(1.5, ratio);
  view.h = view.w * h / w;
  view.scale = w / view.w;
  $('scene').style.setProperty('--span', w + 'px');
  view.pr = pr;
  canvas.width = Math.round(view.w * pr);
  canvas.height = Math.round(view.h * pr);
  ctx.setTransform(pr, 0, 0, pr, 0, 0);
  scheduleFrame();
}

// ── メグルの一言・案内・ポップ ──
function say(key, { force = false } = {}) {
  const text = LINES[key];
  if (!text || (!force && lastSaid.key === key && clock - lastSaid.at < 4)) return;
  lastSaid = { key, at: clock };
  const el = $('say');
  el.textContent = text.replaceAll('／', '\n');
  el.dataset.line = key;
}
function pop(text, bad = false, pullFeedback = false) {
  if (!text) return;
  const el = $('pop');
  el.textContent = text;
  el.classList.toggle('bad', bad);
  el.classList.toggle('pull-feedback', pullFeedback);
  el.classList.remove('show');
  void el.offsetWidth;
  el.classList.add('show');
}
let toastTimer = 0;
function toast(text) {
  const el = $('toast');
  el.textContent = text;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 2200);
}
const mark = score => score >= 85 ? '◎' : score >= 60 ? '○' : '△';
/** 少し後に一言（その時もまだ当てはまる時だけ） */
const later = (key, still, ms = 1800) => setTimeout(() => { if (still()) say(key, { force: true }); }, ms / rate);

function coachHtml() {
  if (s.done) return '成形完了';
  if (s.needRelease && input.press) return 'いったん指を離そう';
  if (s.tier === 'easy') {
    switch (s.step) {
      case 'center': return '土を<em>中心に寄せて</em>押さえる';
      case 'open': return s.depth >= s.cfg.open.target[0] ? '<em>指を離す</em>' : s.family === 'phunnel' ? '中央を残して<em>下へ</em>押し込む' : '真ん中から<em>下へ</em>押し込む';
      case 'pull': return `下から上へ<em>なぞる</em>（${Math.min(s.cfg.pull.count, s.pulls.length + 1)}/${s.cfg.pull.count}）`;
      case 'shape': return '左右で口を整え、<em>形を選ぶ</em>';
      case 'cut': return '底に沿って<em>横に</em>糸を引く';
    }
  }
  if (offTime > 0.8) {
    if (s.step === 'cut') return '<em>ペダルを戻す</em>';
    return s.speedState === 'slow' ? '<em>回転を上げる</em>' : '<em>回転を落とす</em>';
  }
  switch (s.step) {
    case 'center': return '力を<em>金の帯</em>に。押す・離す';
    case 'open': return '下に沈めて<em>金の帯</em>で離す';
    case 'pull': return `<em>金の輪</em>を追う（${Math.min(s.cfg.pull.count, s.pulls.length + 1)}/${s.cfg.pull.count}）`;
    case 'shape': return '左右へ動かす → 離して決定';
    case 'cut': return s.speed > SPEED_BANDS.cut[1] + 0.02 ? '<em>ペダルを戻す</em>' : '糸を引く';
  }
  return '';
}

function handle(events) {
  for (const e of events) {
    switch (e.type) {
      case 'stepStart':
        offTime = 0;
        if (gl3d && !reduced && (e.step === 'open' || e.step === 'pull')) sfx.play('wash');
        // 前の工程の一言（反応）を先に聞かせてから、次の工程の案内を言う
        if (e.step === 'open') say(s.family === 'phunnel' ? 'spire' : s.tier === 'easy' ? 'openEasy' : 'open', { force: true });
        if (e.step === 'shape') {
          prepareFinishing();
          if (s.tier === 'easy') s.shapeX = SHAPES[pattern].x;
          say('shape', { force: true });
        }
        if (e.step === 'pull') {
          if (!s.pierced) say('openDone', { force: true });
          later('pull', () => s.step === 'pull' && !s.pull && !s.pulls.length);
        }
        if (e.step === 'cut') {
          prepareFinishing();
          later('cut', () => s.step === 'cut' && !s.done);
        }
        break;
      case 'stepDone':
        if (e.step !== 'cut' && e.step !== 'pull') {
          sfx.play('step', e.step);
          const label = e.step === 'shape' ? SHAPES[s.shape].label :
            e.step === 'center' && s.tier === 'easy' ? '芯が出た' : STEP_LABELS[e.step];
          pop(`${label} ${mark(e.score)}`);
        }
        if (e.step === 'shape') say(s.shape, { force: true });
        break;
      case 'centerHalf':
        if (s.tier === 'easy') {
          sfx.play('centerHalf');
          pop('ぶれが収まってきた');
        }
        say('centerHalf');
        break;
      case 'collapse':
        fx.collapse = 1;
        sfx.play('collapse');
        pop('崩れた', true);
        say('collapse', { force: true });
        if (!reduced) { board.classList.remove('shake'); void board.offsetWidth; board.classList.add('shake'); }
        break;
      case 'shallow': say('shallow'); break;
      case 'pierce':
        sfx.play('pierce');
        pop('底が抜けた', true);
        say('pierce', { force: true });
        break;
      case 'pullTap': say('pullTap'); break;
      case 'pullRetry': sfx.play('retry'); say('pullRetry', { force: true }); break;
      case 'pullStart':
        if ($('pop').classList.contains('pull-feedback')) $('pop').classList.remove('show');
        break;
      case 'pullDone': {
        sfx.play('pull', e.accuracy);
        const tip = PULL_TIPS[e.issue];
        const score = Math.round(e.accuracy * 100);
        const feedback = s.tier === 'easy' ? 'OK' : `${score}点${tip ? `　${tip}` : ''}`;
        pop(`${e.index + 1}回目 ${feedback}`, !!tip, true);
        if (tip && (!weakestPull || e.accuracy < weakestPull.accuracy)) weakestPull = e;
        if (s.pulls.length === s.cfg.pull.count) break;
        const reaction = !tip ? 'pullGood' : e.accuracy >= 0.6 ? 'pullOk' : 'pullTrace';
        const speedLine = e.issue === 'fastWheel' ? 'pullFast' : 'pull';
        say(e.short ? 'pullShort' : e.offSpeed ? speedLine : reaction, { force: true });
        break;
      }
      case 'shapeHint': say('shapeHint', { force: true }); break;
      case 'cut':
        sfx.play('cut', e.twisted);
        say(e.twisted ? 'twisted' : 'cleanCut', { force: true });
        break;
      case 'done':
        lastResult = throwResult(s);
        tierNews = clearNews(lastResult);
        later(s.family === 'phunnel' ? 'drySpire' : 'dry', () => s.done && phase === 'play', 900);
        break;
    }
  }
}

// 迷っている時の一言（言い過ぎないよう、同じ言葉は4秒あける）
function idleHints() {
  if (s.done || s.tier === 'easy') return;
  if (s.step === 'center' && s.pressure > 0.86) say('tooHard');
  if (s.step === 'center' && s.speedState === 'slow' && offTime > 1.5) say('centerSlow');
  if (s.step === 'pull' && s.speedState === 'fast' && offTime > 1.5) say('pullFast');
}

// ── 画面の更新（値が変わった所だけ） ──
const lastUI = {};
const setOnce = (key, value, apply) => { if (lastUI[key] !== value) { lastUI[key] = value; apply(value); } };
const setStyle = (el, name, value) => setOnce(name, value, v => el.style.setProperty(name, v));
function updateUI() {
  const easy = s.tier === 'easy';
  setOnce('step', s.done ? 'done' : s.step, v => {
    board.dataset.step = v;
    for (const li of $('lamps').children) {
      const i = STEPS.indexOf(li.dataset.step), now = STEPS.indexOf(s.step);
      li.classList.toggle('now', !s.done && i === now);
      li.classList.toggle('done', s.done || i < now);
      if (!s.done && i === now) li.setAttribute('aria-current', 'step');
      else li.removeAttribute('aria-current');
    }
  });
  setOnce('coach', coachHtml(), v => { $('coach').innerHTML = v; $('coach').classList.toggle('warn', /いったん|ペダル|回転を/.test(v)); });
  const currentShape = s.step === 'shape' ? nearestShape(s.shapeX) : null;
  const shape = currentShape ? SHAPES[currentShape] : null;
  const check = s.done ? (s.family === 'phunnel' ? '次は中央の突起に穴を1つ開けよう' : '次は半乾きの底に通気穴を開けよう')
    : shape && !easy ? `${shape.label} ${shape.capacity}g：${SHAPE_EFFECT[currentShape]}`
      : easy ? GUIDE[s.step].easyCheck : GUIDE[s.step].check;
  const chip = s.done ? '次' : shape && !easy ? '形' : '目安';
  setOnce('coachWhy', `${chip}|${check}`, () => { $('coach-why').textContent = check; $('coach-why').dataset.chip = chip; });
  const [lo, hi] = SPEED_BANDS[s.step];
  const pedal = $('pedal');
  const pad = $('pad');
  setOnce('controlsActive', phase === 'play' && !s.done, active => {
    pad.tabIndex = pedal.tabIndex = active ? 0 : -1;
  });
  setOnce('band', `${lo},${hi}`, () => { pedal.style.setProperty('--lo', String(lo)); pedal.style.setProperty('--hi', String(hi)); });
  setStyle(pedal, '--speed', s.speed.toFixed(3));
  setStyle(pedal, '--pedal', input.pedal.toFixed(3));
  setOnce('pedalNow', Math.round(input.pedal * 100), v => pedal.setAttribute('aria-valuenow', String(v)));
  setOnce('pedalState', phase === 'play' && offTime > 0.8 ? s.speedState : 'ok', v => { pedal.dataset.state = v; });
  setOnce('easyShapes', easy && phase === 'play' && s.step === 'shape', show => {
    const focusPad = document.activeElement === pad;
    pad.tabIndex = show ? -1 : 0;
    $('easy-shapes').hidden = !show;
    if (show && focusPad) $('easy-shapes').querySelector('button').focus({ preventScroll: true });
    if (!show && phase === 'play' && s.step === 'cut') pad.focus({ preventScroll: true });
  });
  pad.classList.toggle('down', !!hand && phase === 'play');
  setOnce('release', !!(s.needRelease && input.press), v => $('cue').classList.toggle('release', v));
  let word = s.needRelease && input.press ? 'いったん離す' : PAD_WORDS[s.step] ?? '';
  const openReady = s.step === 'open' && !s.needRelease && s.depth >= s.cfg.open.target[0];
  setOnce('openReady', openReady, ready => { if (ready) sfx.play('centerHalf'); });
  const cue = centerCue(), centerRelease = !easy && s.step === 'center' && input.press && s.pressure >= cue.release;
  setOnce('centerRelease', centerRelease || openReady, v => $('cue').classList.toggle('center-release', v));
  if (s.step === 'center') {
    if (input.press && input.squeeze != null) word = s.pressure > s.cfg.center.band[1] ? '少し戻す' : s.pressure < s.cfg.center.band[0] ? '中央へ' : 'そのまま';
    else if (input.press) word = centerRelease ? '離す' : '押したまま';
    else word = s.pressure > cue.press ? '待つ' : '押す';
  }
  if (shape) word = `${shape.label}　${shape.capacity}g　${shape.quirk}`;
  if (s.step === 'cut' && s.speed > SPEED_BANDS.cut[1] + 0.02) word = '止めてから';
  if (easy && !(s.needRelease && input.press)) {
    if (s.step === 'center') word = input.press ? 'そのまま' : '押さえる';
    if (s.step === 'open') word = openReady ? '離す' : input.press ? 'そのまま' : '沈める';
    if (s.step === 'pull') word = '下から上へ';
    if (s.step === 'cut') word = s.cutQueued ? '回転が止まるまで' : '糸を引く';
  }
  if (!easy && s.step === 'open' && input.dig != null && s.depth >= input.dig - 0.01) word = 'もう少し下へ';
  if (!easy && openReady && input.press) word = '離す';
  if (s.step === 'pull' && s.pull) {
    const offset = s.handY - s.guide;
    word = easy ? 'そのまま上へ' : Math.abs(offset) <= s.cfg.pull.tolerance ? 'その調子' : offset < 0 ? '少し速く' : 'ゆっくり';
  }
  if (!easy && s.step !== 'cut' && s.speed < 0.05) word = '回転を上げる';
  if ((s.needRelease || (s.step === 'pull' && !s.pull)) && input.press) word = 'いったん離す';
  if (s.done) word = '操作はここまで';
  setOnce('rpm', s.done ? 0 : Math.round(s.speed * MAX_RPM), v => { $('rpm').textContent = v; });
  setOnce('drive', easy ? '自動' : '手動', v => { $('drive').textContent = v; });
  const measure = s.step === 'open' ? '深さ' : s.step === 'center' ? (easy ? '芯出し' : '力') : '';
  setOnce('measure', measure, v => { $('measure').textContent = v; });
  setOnce('word', word, v => { $('pad-word').textContent = v; });
  if (s.step === 'center' || s.step === 'open') {
    const gauge = $('gauge'), open = s.step === 'open', c = open ? s.cfg.open : s.cfg.center;
    setOnce('gaugeBand', `${s.step},${s.tier}`, () => {
      gauge.style.setProperty('--lo', String(open ? c.target[0] : c.band[0]));
      gauge.style.setProperty('--hi', String(open ? c.target[1] : c.band[1]));
      gauge.style.setProperty('--burst', String(open ? c.pierce : c.burst));
    });
    setStyle(gauge, '--p', (open ? s.depth : easy ? 1 - s.wobble : s.pressure).toFixed(3));
    setOnce('over', open ? s.depth > c.target[1] : s.pressure > 0.86, v => gauge.classList.toggle('over', v));
    setOnce('settling', (easy && !open && s.centerHalf) || (open && s.depth >= c.target[0] && s.depth <= c.target[1]), v => gauge.classList.toggle('settling', v));
  }
  if (s.step === 'shape') {
    setOnce('shapeX', s.shapeX.toFixed(3), v => {
      $('shape-cursor').style.setProperty('--x', v);
    });
    setOnce('near', currentShape, v => {
      for (const li of $('shape-marks').children) li.classList.toggle('near', li.dataset.shape === v);
      for (const b of $('easy-shapes').children) b.classList.toggle('near', b.dataset.easyShape === v);
    });
  }
}

function updateHeatArt() {
  const eased = heatLevel * heatLevel * (3 - 2 * heatLevel);
  $('res-art').style.setProperty('--heat', eased.toFixed(3));
  firedViewer.setHeat(eased);
}

function finishHeatChange() {
  updateHeatArt();
  $('heat-label').textContent = heatLevel ? '温まった色・朱' : '常温・藍';
  if (heatLevel === 1) sfx.play('heatReady');
}

function heatFrame(now) {
  const elapsed = heatTick ? Math.min(75, now - heatTick) : 0;
  heatTick = now;
  if (heatTarget) heatLevel = Math.min(1, heatLevel + elapsed / 1900);
  else heatLevel = Math.max(0, heatLevel - elapsed / 2300);
  if (heatLevel === heatTarget) finishHeatChange();
  else { updateHeatArt(); scheduleFrame(); }
}

/** 工程ごとの点を、評価の重みと一緒に並べる（いちばん総合点を落とした工程に印） */
function showSteps(result, weakest, perfect) {
  $('res-score-head').textContent = `評価${result.grade}（${result.score}点）＝5工程の点の重み付き合計`;
  $('res-steps').replaceChildren(...STEPS.map(name => {
    const li = document.createElement('li'), label = document.createElement('small'), score = document.createElement('b'), weight = document.createElement('span');
    li.dataset.step = name;
    if (!perfect && name === weakest) li.dataset.weakest = 'true';
    label.textContent = STEP_LABELS[name];
    score.textContent = `${mark(result.steps[name])}${result.steps[name]}`;
    weight.textContent = `${Math.round(WEIGHTS[name] * 100)}%`;
    li.append(label, score, weight);
    li.setAttribute('aria-label', `${STEP_LABELS[name]} ${result.steps[name]}点（評価の${Math.round(WEIGHTS[name] * 100)}%）`);
    return li;
  }));
}

function showPractice(result) {
  // いちばん総合点を落とした工程を一つだけ見せる。
  const loss = name => (100 - result.steps[name]) * WEIGHTS[name];
  const weakest = STEPS.reduce((worst, name) => loss(name) > loss(worst) ? name : worst);
  const perfect = loss(weakest) === 0;
  let tip = PRACTICE_TIPS[weakest];
  if (weakest === 'center' && result.collapses) tip = '力が金の帯を越える前に指を離す';
  if (weakest === 'pull' && weakestPull) tip = PULL_TIPS[weakestPull.issue];
  $('res-practice-step').textContent = perfect ? '全工程が100点' : `次は${STEP_LABELS[weakest]}`;
  $('res-practice-score').textContent = perfect ? '' : `${result.steps[weakest]}点`;
  $('res-practice-tip').textContent = perfect ? '' : tip;
  showSteps(result, weakest, perfect);
}

function showResult() {
  if (!lastResult || phase !== 'finishing') return;
  punching = false;
  punch.stop();
  $('finishing').hidden = true;
  finishStage('result');
  for (const region of guideBackground) region.inert = false;
  phase = 'result';
  board.dataset.phase = phase;
  sfx.setMode('result');
  const r = lastResult, h = r.hagal;
  heatLevel = heatTarget = heatTick = 0;
  delete $('heat-toggle').dataset.heating;
  $('heat-toggle').textContent = '見本を温める';
  finishHeatChange();
  $('res-grade').textContent = r.grade;
  $('res-grade').dataset.grade = r.grade;
  $('res-name').textContent = h.name;
  $('res-capacity').textContent = `${h.capacity}g`;
  $('res-width').textContent = `×${h.widthFactor.toFixed(2)}`;
  $('res-width-base').textContent = `標準 ×${BASE_WIDTH.toFixed(2)}`;
  $('res-quirk').textContent = h.quirk;
  $('res-why').textContent = `${SHAPE_EFFECT[r.shape]}。性能は形で決まり、評価では変わらない`;
  $('res-family').textContent = r.family === 'phunnel' ? 'ファンネル × 保温系' : 'ストレート × 直熱系';
  $('res-tier-name').textContent = TIER_LABEL[r.tier];
  $('res-tier-text').textContent = tierNews;
  $('res-tier').dataset.cleared = String(r.cleared);
  showPractice(r);
  $('res-note').textContent = r.warped ? '少しゆがんだ。それも味' : r.piercedBottom ? '底はメグルがつないだ' : r.twisted ? '底が少しねじれた' : '';
  zoomPiece(false);
  overhead(false);
  $('result').hidden = false;
  $('keep').disabled = false;
  sfx.play('result', r.grade);
  say(r.grade, { force: true });
  if ($('howto').hidden) $('keep').focus({ preventScroll: true });
  scheduleFrame();
}

/** 結果の札の段の一言。クリアなら、この回にクリアした段に入れる（開いた段は「もう一度」で選べる） */
let tierNews = '';
function clearNews(r) {
  if (!r.cleared) return `評価${ROKURO_CLEAR_GRADE}以上でクリア`;
  const first = !clearedTier(r.tier);
  sessionClears.add(r.tier);
  renderTiers();
  if (!first) return 'クリア';
  if (r.tier === 'hard') return embedded ? 'はじめてのクリア！ 窯に入れると白火が1つ届く' : 'はじめてのクリア！';
  return `クリア！ ${TIER_LABEL[TIERS[TIERS.indexOf(r.tier) + 1]]}が開いた`;
}

function begin() {
  ensurePlayResources();
  syncEasyShapeArt();
  s = createThrow(tier, family);
  board.dataset.tier = s.tier;
  const gauge = $('gauge'), c = s.cfg.center;
  gauge.style.setProperty('--lo', String(c.band[0]));
  gauge.style.setProperty('--hi', String(c.band[1]));
  gauge.style.setProperty('--burst', String(c.burst));
  memory = {};
  weakestPull = null;
  $('pop').classList.remove('show');
  viewParams = null;
  lastResult = null;
  kept = false;
  fx = startEffects();
  offTime = 0;
  Object.assign(input, { pedal: 0, press: false, handX: 0, handY: 0, shapeChoice: null, cutTap: false });
  phase = 'play';
  board.dataset.phase = phase;
  sfx.setMode('play');
  $('intro').hidden = true;
  $('result').hidden = true;
  fit();
  pad.focus({ preventScroll: true });
  say('center', { force: true });
  scheduleFrame();
}

// ろくろの上を直接なぞる。もう一本の指はペダル専用にして、持ち替えで土が跳ねるのを防ぐ。
const pad = $('pad'), pedalEl = $('pedal');
let hand = null, pedalPointer = null;
const clamp01 = n => Math.max(0, Math.min(1, n));
const canTouch = () => phase === 'play' && !s.done && $('howto').hidden && !pilot;

function positionHand(event) {
  const { rect, bottom, travel, startX, startY, stage } = hand;
  const dx = event.clientX - startX, dy = event.clientY - startY;
  const inset = Math.abs(startX - rect.left - rect.width / 2) - Math.abs(event.clientX - rect.left - rect.width / 2);
  if (stage === 'center' && (inset > 8 || input.squeeze != null)) {
    input.squeeze = clamp01(inset / (rect.width * 0.24));
  }
  if (stage === 'open' && (dy > 8 || input.dig != null)) {
    input.dig = clamp01(hand.depth + dy / Math.max(76, rect.width * 0.34));
  }
  if (stage === 'cut') {
    hand.cut = Math.max(hand.cut || 0, Math.abs(dx) / rect.width);
    input.press = hand.cut >= 0.25;
  }
  $('trail').style.left = (event.clientX - rect.left) + 'px';
  $('trail').style.top = (event.clientY - rect.top) + 'px';
  input.handX = clamp01((event.clientX - rect.left) / rect.width) * 2 - 1;
  input.handY = clamp01((bottom - event.clientY) / travel);
}

// 底から口までの距離を基準にする。浅い器でも細かな調整ができるよう、指の移動には最低幅を持たせる。
function pullStroke() {
  const { bottom, top } = pullBounds(view, viewParams, gl3d);
  return {
    start: bottom * view.scale,
    travel: Math.max(64, view.w * view.scale * .215, (bottom - top) * view.scale),
  };
}

function touchClay(event) {
  if (!canTouch() || hand || keyHold || event.button !== 0) return;
  const target = event.currentTarget;
  const rect = target.getBoundingClientRect();
  hand = { id: event.pointerId, rect, bottom: rect.bottom, travel: rect.height,
    startX: event.clientX, startY: event.clientY, stage: s.step, depth: s.depth };
  if (s.step === 'pull' && viewParams) {
    // 土が高くなっても、前の回と同じ所から挽ける。上へ動いた分を最初の1pxから反映する。
    hand.travel = pullStroke().travel;
    hand.bottom = event.clientY;
  }
  sfx.start();
  target.setPointerCapture(event.pointerId);
  input.press = true;
  positionHand(event);
  // 低速端末で次の描画までに指が離れても、なぞり始めの位置と糸切りは拾う。
  handle(step(s, 0, input));
  event.preventDefault();
}

function liftHand(event) {
  if (event.pointerId !== hand?.id) return;
  if (event.type !== 'pointerup') return releaseControls();
  positionHand(event);
  if (canTouch() && s.step === 'cut' && hand.stage === 'cut' && (hand.cut < 0.04 || input.press)) {
    input.press = true;
    handle(step(s, 0, input));
  }
  input.squeeze = input.dig = null;
  hand = null;
  input.press = false;
  if (canTouch()) handle(step(s, 0, input));
}

function releaseControls() {
  // OS の割り込み、画面切替や解説の表示を、離して確定する操作にしない。
  if (input.press) {
    s.pull = s.shapeGrab = null;
    s.guide = 0;
    s.wasPress = false;
  }
  input.squeeze = input.dig = null;
  hand = pedalPointer = null;
  keyHold = input.press = false;
}

{
  const zone = $('scene');
  zone.addEventListener('pointerdown', touchClay);
  zone.addEventListener('pointermove', event => { if (event.pointerId === hand?.id) positionHand(event); });
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) zone.addEventListener(type, liftHand);
}
function pedalAt(event) {
  const r = pedalEl.querySelector('.pedal-track').getBoundingClientRect();
  input.pedal = clamp01(1 - (event.clientY - r.top) / r.height);
}
pedalEl.addEventListener('pointerdown', event => {
  if (!canTouch() || s.tier === 'easy' || pedalPointer !== null || event.button !== 0) return;
  sfx.start();
  pedalPointer = event.pointerId;
  pedalEl.setPointerCapture(event.pointerId);
  pedalAt(event);
  event.preventDefault();
});
pedalEl.addEventListener('pointermove', event => { if (event.pointerId === pedalPointer) pedalAt(event); });
const pedalUp = event => { if (event.pointerId === pedalPointer) pedalPointer = null; };
for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) pedalEl.addEventListener(type, pedalUp);
addEventListener('blur', releaseControls);
// キーボード（画面には出さない）: スペース＝押す、上下＝ペダル、左右＝形。挽き上げでスペースを押している間は、指が一定の速さで上がる
addEventListener('keydown', event => {
  if (phase === 'finishing') {
    if (event.key === 'Escape') showResult();
    return;
  }
  if (!$('howto').hidden) {
    if (event.key === 'Escape') setHelp(false);
    return;
  }
  if (phase === 'result' && event.key === 'Escape') zoomPiece(false);
  if (!canTouch()) return;
  if (event.target.closest?.('button') && (event.key === 'Enter' || event.key === ' ')) return;
  if (event.key === ' ' || event.key === 'Enter') {
    sfx.start();
    if (canTouch() && !hand && !event.repeat) {
      if (s.tier === 'easy' && s.step === 'cut') input.cutTap = true;
      keyHold = true; input.press = true; input.handY = 0;
    }
    event.preventDefault();
  } else if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
    if (s.tier !== 'easy') input.pedal = Math.max(0, Math.min(1, input.pedal + (event.key === 'ArrowUp' ? 0.05 : -0.05)));
    event.preventDefault();
  } else if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
    input.handX = Math.max(-1, Math.min(1, input.handX + (event.key === 'ArrowRight' ? 0.08 : -0.08)));
    event.preventDefault();
  }
});
addEventListener('keyup', event => {
  if ((event.key === ' ' || event.key === 'Enter') && keyHold) { keyHold = false; input.press = false; }
});

$('start').addEventListener('click', () => { sfx.start(); begin(); });
for (const button of document.querySelectorAll('[data-easy-shape]')) {
  const shape = SHAPES[button.dataset.easyShape];
  button.querySelector('small').textContent = `${shape.capacity}g`;
  button.querySelector('span').textContent = shape.quirk;
  button.querySelector('em').textContent = SHAPE_EFFECT[button.dataset.easyShape];
  const selectShape = () => {
    if (canTouch() && !hand && s.tier === 'easy' && s.step === 'shape') {
      handle(step(s, 0, { ...input, shapeChoice: button.dataset.easyShape }));
      updateUI();
    }
  };
  // スワイプ直後にブラウザが互換クリックを省く場合でも、形の決定を1回だけ受け取る。
  button.addEventListener('pointerup', event => {
    if (event.pointerType === 'touch' && button.contains(document.elementFromPoint(event.clientX, event.clientY))) selectShape();
  });
  button.addEventListener('click', selectShape);
}
// もう一度: 最初の画面に戻って、段を選び直せる（この回に開いた段も選べる）
$('again').addEventListener('click', () => {
  phase = 'intro';
  board.dataset.phase = phase;
  sfx.setMode('idle');
  s = createThrow(tier, family);
  viewParams = null;
  fx = startEffects();
  lastResult = null;
  releaseControls();
  $('result').hidden = true;
  $('intro').hidden = false;
  renderTiers();
  say('ready', { force: true });
  scheduleFrame();
  $('start').focus({ preventScroll: true });
});
$('keep').addEventListener('click', () => {
  if (!lastResult || kept) return;
  kept = true;
  $('keep').disabled = true;
  tell({ ...lastResult, clears: TIERS.filter(t => sessionClears.has(t)) });
  if (embedded) { sfx.stop(); tell({ type: 'rokuro-exit' }); } else toast('このハガルに決めた');
});
function overhead(top) {
  $('res-art').toggleAttribute('data-top', top);
  $('overhead').setAttribute('aria-pressed', String(top));
  $('overhead').textContent = top ? '横から' : '上から';
}
$('overhead').addEventListener('click', () => overhead(!$('res-art').hasAttribute('data-top')));
function zoomPiece(expanded) {
  $('result').toggleAttribute('data-zoom', expanded);
  $('zoom').setAttribute('aria-expanded', String(expanded));
  $('zoom').textContent = expanded ? '評価に戻る' : '拡大';
}
$('zoom').addEventListener('click', () => zoomPiece(!$('result').hasAttribute('data-zoom')));
$('heat-toggle').addEventListener('click', () => {
  if (phase !== 'result' || !$('howto').hidden) return;
  sfx.start();
  heatTarget = 1 - heatTarget;
  heatTick = 0;
  $('heat-toggle').dataset.heating = String(!!heatTarget);
  $('heat-toggle').textContent = heatTarget ? '見本を冷ます' : '見本を温める';
  if (heatTarget) sfx.play('warm');
  if (reduced || heatLevel === heatTarget) {
    heatLevel = heatTarget;
    finishHeatChange();
  } else {
    $('heat-label').textContent = heatTarget ? '温めています' : '冷ましています';
    scheduleFrame();
  }
});
$('exit').addEventListener('click', () => { if (!embedded) return; sfx.stop(); tell({ type: 'rokuro-exit' }); });
const guideSteps = document.querySelectorAll('[data-guide-step]');
const guideBackground = [$('scene'), board.querySelector('.top'), board.querySelector('.controls'), $('intro'), $('result')];
function showGuideStep(step) {
  const lesson = GUIDE[step];
  for (const button of guideSteps) button.setAttribute('aria-pressed', String(button.dataset.guideStep === step));
  const phunnel = s.family === 'phunnel';
  $('guide-title').textContent = phunnel && step === 'open' ? '中央に突起を残す' : lesson.purpose;
  $('guide-reason').textContent = phunnel && step === 'open'
    ? '中央の土を残し、周りを輪の形にくぼませる。半乾きで突起に穴を1つ開け、煙の通り道を作ろう。' : lesson.reason;
  $('guide-input').textContent = tier === 'easy' ? lesson.easyInput : lesson.input;
  $('guide-reference').href = `${THROW_DEMO}&t=${lesson.demo}s`;
  $('guide-hole-reference').hidden = step !== 'cut' || phunnel;
  $('guide-diagram').setAttribute('aria-label', phunnel && step === 'open' ? '中央の土を残して周囲を押し下げる図' : lesson.diagram);
  drawGuide($('guide-diagram'), step, s.family);
}
$('guide-hole-reference').href = HOLE_DEMO;
for (const button of guideSteps) {
  button.addEventListener('click', () => showGuideStep(button.dataset.guideStep));
}
function setHelp(open) {
  $('howto').hidden = !open;
  board.toggleAttribute('data-guide-open', open);
  $('help').setAttribute('aria-expanded', String(open));
  for (const region of guideBackground) region.inert = open;
  if (phase === 'play') sfx.setMode(open ? 'paused' : 'play');
  if (open) { heatTick = 0; releaseControls(); }
  if (open) {
    showGuideStep(s.step);
    $('howto-close').focus({ preventScroll: true });
  } else {
    (phase === 'play' ? pad : $('help')).focus({ preventScroll: true });
  }
  scheduleFrame();
}
$('help').addEventListener('click', () => setHelp($('howto').hidden));
$('howto-close').addEventListener('click', () => setHelp(false));
$('finish-skip').addEventListener('click', showResult);
addEventListener('pagehide', event => {
  if (event.persisted) sfx.setHidden(true);
  else { sfx.stop(); gl3d?.dispose(); }
});
addEventListener('pageshow', event => { if (event.persisted) sfx.setHidden(document.hidden); });

/**
 * 描くのが遅い端末: 毎秒24コマに届かない状態が続いたら、立体の画素を段階的に減らす（0.75 倍ずつ、半分まで）。
 * いちばん粗くしても遅い時と、GPU の都合で描けなくなった時は、軽い 2D の描き方に切り替える。
 * コマが遅いと、合図を見て押す・離すまでに力が大きく動いてしまうため。
 */
const pace = { avg: 1 / 60, slow: 0 };
function keepPace(frameTime) {
  if (!gl3d) return;
  if (gl3d.lost()) return fallBack2D();
  if (fullQuality) return;
  if (frameTime > 0.5) return; // 別のタブから戻った時などの長い1コマは数えない
  pace.avg += (frameTime - pace.avg) * 0.1;
  pace.slow = pace.avg > 1 / 24 ? pace.slow + frameTime : 0;
  if (pace.slow < 0.7) return;
  pace.slow = 0;
  if (gl3d.quality > 0.5) gl3d.quality = Math.max(0.5, gl3d.quality * 0.75);
  else fallBack2D();
}
function fallBack2D() {
  gl3d.dispose();
  gl3d = null;
  $('clay3d').hidden = true;
  fit();
}

// ── プレー中に描画し、札や遊び方を出している間は最後の絵を残す ──
let last = 0;
let frameId = 0;
function scheduleFrame() {
  if (!frameId && !document.hidden) frameId = requestAnimationFrame(frame);
}

const FINISH_DURATION = 8300;
const FINISH_HOLD = 950;
const KILN_DURATION = 2550;

const FINISH_STAGES = ['throw', 'holes', 'kiln', 'result'];
function finishStage(stage) {
  const now = FINISH_STAGES.indexOf(stage);
  for (const li of $('finish-flow').children) {
    const i = FINISH_STAGES.indexOf(li.dataset.stage);
    li.classList.toggle('done', i < now);
    li.classList.toggle('now', i === now);
    if (i === now) li.setAttribute('aria-current', 'step');
    else li.removeAttribute('aria-current');
  }
}
const FINISH_TEXT = {
  dry: ['半乾きの器', '乾かしてから、底に煙の通り道を抜く'],
  punch: ['通気穴を抜く', '筒の抜き型を刺して、底の土を抜く'],
  punched: ['通気穴が5つ開いた', '次は窯で焼く'],
  kiln: ['窯で焼く', '示温釉が焼けて、熱で色が変わる器になる'],
};
function finishText(key) {
  const [caption, note] = FINISH_TEXT[key];
  $('finish-caption').textContent = key === 'punched' && s.family === 'phunnel' ? '中央に穴が開いた' : caption;
  $('finish-note').textContent = note;
}

// 抜き型を当てる順番は自由。採点はろくろの五工程だけで、焦らず作業できる。
let punching = false;
const holeCount = () => s.family === 'phunnel' ? 1 : 5;
const punch = createPunch($('punch'), {
  onPunch(count) {
    if (!punching) return;
    sfx.play('punch', count - 1, count === holeCount());
    $('finish-count').textContent = `${count} / ${holeCount()}`;
    $('finish-count').setAttribute('aria-valuenow', String(count));
    if (count === holeCount()) finishText('punched');
  },
  onDone() {
    if (!punching) return;
    punching = false;
    $('punch').hidden = true;
    $('finish-scene').hidden = $('finish-auto').hidden = false;
    finishElapsed = FINISH_DURATION + FINISH_HOLD;
    last = 0;
    scheduleFrame();
  },
});

function startFinishing() {
  prepareFinishing();
  phase = 'finishing';
  board.dataset.phase = phase;
  finishStage('holes');
  finishElapsed = finishCue = last = 0;
  for (const region of guideBackground) region.inert = true;
  $('res-cool').src = art(lastResult.hagal.art.cool);
  $('res-hot').src = art(lastResult.hagal.art.hot);
  firedViewer.show(rokuroKey(lastResult.shape, lastResult.family));
  $('finishing').dataset.finishingStage = 'holes';
  finishText('dry');
  delete lastUI.finishCaption;
  $('finish-scene').setAttribute('aria-label', '半乾きの器の底に、筒状の道具を通して通気穴を開ける');
  $('finish-count').hidden = false;
  $('finish-count').setAttribute('aria-valuemax', String(holeCount()));
  $('finish-count').textContent = `0 / ${holeCount()}`;
  $('finish-count').setAttribute('aria-valuenow', '0');
  const phunnel = lastResult.family === 'phunnel';
  if (pilot && !phunnel) drawFinishing($('finish-scene'), 0, lastResult.shape, { reduced, night });
  $('finishing').hidden = false;
  punching = !pilot || phunnel;
  $('punch').hidden = !punching;
  $('finish-scene').hidden = $('finish-auto').hidden = punching;
  if (punching) {
    $('finish-caption').textContent = '通気穴を抜く';
    $('finish-note').textContent = phunnel ? '半乾きの突起の中央をタップ' : '半乾きの底にある、5つの印をタップ';
    say(phunnel ? 'drySpire' : 'dry', { force: true });
    punch.start(lastResult.shape, lastResult.family);
    if (pilot) {
      const piece = lastResult;
      setTimeout(() => { if (punching && lastResult === piece) punch.next(); }, 1000 / rate);
    }
    $('punch').focus({ preventScroll: true });
  } else $('finish-skip').focus({ preventScroll: true });
  sfx.update(0, 0);
  sfx.setMode('finishing');
  scheduleFrame();
}

function finishFrame(now) {
  if (punching) return;
  finishElapsed += last ? Math.min(80, now - last) * rate : 0;
  last = now;
  const kilnElapsed = finishElapsed - FINISH_DURATION - FINISH_HOLD;
  if (kilnElapsed >= 0) {
    if ($('finishing').dataset.finishingStage !== 'kiln') {
      $('finishing').dataset.finishingStage = 'kiln';
      finishStage('kiln');
      finishText('kiln');
      say('finish', { force: true });
      $('finish-count').hidden = true;
      $('finish-scene').setAttribute('aria-label', '窯に入れた器を焼く様子');
      delete lastUI.kilnPicture;
      sfx.play('kiln');
    }
    const kiln = reduced ? 0.6 : Math.min(1, kilnElapsed / KILN_DURATION);
    setOnce('kilnPicture', kiln, value => drawKiln($('finish-scene'), value, $('res-cool'), reduced, firedViewer.atlas));
    if (kilnElapsed >= KILN_DURATION) showResult();
    else scheduleFrame();
    return;
  }
  const progress = Math.min(1, finishElapsed / FINISH_DURATION);
  while (FINISH_SOUND_CUES[finishCue]?.time <= progress) {
    const cue = FINISH_SOUND_CUES[finishCue++];
    sfx.play(cue.name, ...cue.args);
  }
  setOnce('finishHoles', Math.floor(finishCue / 2), count => {
    const counter = $('finish-count');
    counter.textContent = `${count} / ${holeCount()}`;
    counter.setAttribute('aria-valuenow', String(count));
  });
  const caption = progress < PUNCH_START ? 'dry' : progress < PUNCH_COMPLETE ? 'punch' : 'punched';
  let picture = progress;
  if (reduced) picture = progress >= PUNCH_COMPLETE ? 1 : FINISH_STILLS.findLast(time => time <= progress);
  setOnce('finishCaption', caption, finishText);
  setOnce('finishPicture', picture, value => drawFinishing($('finish-scene'), value, lastResult.shape, { reduced, night }));
  scheduleFrame();
}

function frame(now) {
  frameId = 0;
  if (phase === 'finishing') return finishFrame(now);
  if (phase === 'result') {
    if (heatLevel !== heatTarget && $('howto').hidden) heatFrame(now);
    return;
  }
  if (phase === 'intro' && board.dataset.phase === 'intro') {
    updateUI();
    return;
  }
  const playing = phase === 'play' && $('howto').hidden;
  const elapsed = last ? (now - last) / 1000 : 1 / 60;
  const real = playing ? Math.min(0.05, elapsed) : 0;
  last = playing ? now : 0;
  if (playing || gl3d?.lost()) keepPace(elapsed);
  const dt = real * rate;
  clock += dt;
  if (playing && !s.done) {
    if (pilot) { memory.dt = dt; Object.assign(input, pilotInput(s, pilotShape, memory)); }
    else if (keyHold && s.step === 'pull' && s.pull) input.handY = Math.min(1, input.handY + dt / s.cfg.pull.duration);
    if (s.tier === 'easy') input.pedal = autoPedal(s.step);
    const events = step(s, dt, input);
    input.shapeChoice = null;
    input.cutTap = false;
    offTime = s.speedState === 'ok' || s.done ? 0 : offTime + dt;
    handle(events);
    idleHints();
  }
  fx.collapse = Math.max(0, fx.collapse - dt * 1.6);
  if (s.done) fx.lift = Math.min(1, fx.lift + dt * 1.5);
  viewParams = easeParams(viewParams, targetParams(s, fx), dt);
  if (gl3d) {
    gl3d.render(view, s, viewParams, fx, { dt: real, phase, night, snap: phase === 'intro', ...surface(s, fx, dt) });
    drawOverlay(view, s, viewParams, fx, gl3d, { dt, reduced, night });
  } else {
    spawnSlip(fx, view, s, viewParams, dt, reduced);
    draw(view, s, viewParams, fx);
  }
  if (playing && s.step === 'pull' && !hand) {
    const stroke = pullStroke();
    setStyle($('scene'), '--lift-start', Math.round(stroke.start) + 'px');
    setStyle($('scene'), '--lift-travel', Math.round(stroke.travel) + 'px');
  }
  updateUI();
  // 水を含んだ壁をこする音も、指の位置と回転に合わせる。
  const contact = s.step === 'center' ? s.pressure : s.step === 'pull' ? (s.pull ? 0.7 - 0.32 * s.handY : 0)
    : s.step === 'open' ? 0.32 + s.depth * 0.45 : 0.6;
  const touch = playing && input.press && !s.needRelease ? contact * Math.min(1, s.speed * 6) : 0;
  sfx.update(playing && !s.done ? s.speed : 0, touch, s.step);
  if (playing && s.done) {
    fx.afterCut = (fx.afterCut ?? 0) + real;
    if (fx.afterCut >= (reduced ? 0.6 : 2)) return startFinishing();
  }
  if (playing) scheduleFrame();
}
new ResizeObserver(fit).observe(canvas);
addEventListener('resize', fit);
document.addEventListener('visibilitychange', () => {
  sfx.setHidden(document.hidden);
  if (document.hidden) {
    releaseControls();
    cancelAnimationFrame(frameId);
    frameId = last = 0;
    heatTick = 0;
  } else scheduleFrame();
});
$('clay3d').addEventListener('webglcontextlost', scheduleFrame);
fit();
if (pilot) begin();
else {
  say('ready');
  // 見本画面の初回表示・load を妨げないタイミングで、ろくろ本体の描画資源を先読みしておく。
  const warm = () => {
    const run = () => { if (!playReady && !document.hidden) ensurePlayResources(); };
    if (typeof requestIdleCallback === 'function') requestIdleCallback(run, { timeout: 1200 });
    else setTimeout(run, 300);
  };
  if (document.readyState === 'complete') requestAnimationFrame(warm);
  else addEventListener('load', () => requestAnimationFrame(warm), { once: true });
}

/** 試験用: いまの状態 */
export function snapshot() {
  return { phase, family: s.family, tier: s.tier, chosenTier: tier, sessionClears: [...sessionClears], step: s.step, done: s.done, scores: { ...s.scores }, speed: s.speed, pedal: input.pedal, pulls: [...s.pulls], shape: s.shape, shapeX: s.shapeX, handY: s.handY, result: lastResult, kept, say: $('say').dataset.line || '',
    time: s.time, stepTime: s.stepTime, pressure: s.pressure, depth: s.depth, pulling: !!s.pull, guide: s.guide, grab: !!s.shapeGrab, gl: !!gl3d, quality: gl3d?.quality ?? 0 };
}
