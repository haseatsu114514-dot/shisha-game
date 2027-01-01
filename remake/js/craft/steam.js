// 蒸らし ── 雑念を躱す（CLAUDE.md: 蒸らしミニゲームは雑念弾幕。「覚悟＋締め」には戻さない）
// 選んだ蒸らし時間のあいだ、飛んでくる雑念の弾を心(♥)で避け続ける。被弾が少ないほど良い。
import { state } from "../core/state.js";
import { ATTACK_LOCK_REASON, hasAttackTraining } from "./attack-training.js";
import { el, sleep, clamp, rand, pick } from "../core/util.js";
import { setText, setAttr, setData, setFlag } from "../core/dom-write.js";
import { createCraftClock } from "./clock.js";
import { countdown } from "../core/ui.js";
import { SE } from "../core/audio.js";
import { tier01, step } from "../core/stats.js";
import { levelGrowth } from "../core/growth-mode.js";
import { growthPerks, growthSkill, growthFeature, steamRecoveryBonus, growthLesson, settleGrowthPhase, LESSON_TUNING, SKILL_TUNING } from "../core/growth-effects.js";
import { REFRESH_RADII, REFRESH_LABELS, refreshRestoresMental } from "../core/stat-step-tables.js";
import { craftBeatDelay, stepPanel, refreshBench, reactAudience, setPlayerMental, setBenchTemperature, setBenchRankProgress, scoreStep, waitBenchReady, explainTutorialStep, benchRoot } from "./session.js";
import { steamSecondsOf, steamDodgeSeconds, steamTimeLabel } from "./steam-time.js";
import { buildDigitalClock } from "./digital-clock.js";
import { autoSkill, resultCard, keys, popStamp } from "./common.js";
import { craftConditions, temperatureAfterSteam, steamFocusNote, rollSteamVariation } from "./conditions.js";
import { renewalCraft } from "../core/craft-version.js";
import { buildSteamTemperature } from "./steam-forecast.js";
import { steamClimate } from "./steam-climate.js";
import { buildSteamWorld, HEART_ART, BULLET_ART } from "./steam-art.js";
import { makingUrl } from "../core/data.js";
import { buildMentalTrace } from "./mental.js";
import { craftCondition } from "../core/condition.js";
import { SLASH_ART, SLASH_RECHARGE_SECONDS, slashProfile, slashAngle, slashTouchesBullet, buildSlashFx, buildCrystalCutFx, buildSharkFx, sharkPulseTouchesBullet } from "./steam-slash.js";
import { HEART_SIZE, heartHitRadius, heartTouchesBullet, completeBulletGraze } from "./steam-heart.js";
import { STEAM_STAGES, steamStageOf, steamTableFor, steamPace, waveTiming, createWaveSequence, aimedEntry, planWave, waveBullets, crystalPair } from "./steam-patterns.js";
import { groupWaveShots, placeBullet, advanceFlight, syncBloom, launchMotion, flightStep, placeLaser } from "./steam-flights.js";
import { MIND_LEVELS } from "./steam-mind.js";
import { effectVisible, effectBadge, effectLine } from "./effect-visual.js";
import { portraitDodgeSize } from "./dodge-field.js";

// 同じ相手は同じ順番。勝利数に応じた速度で、得意の図案を一つおきに繰り返す。
const DUETS = new Map([
  ["naru", ["sugar", "drop", "sugar", "pinwheel"]],
  ["ageha", ["ribbon", "butterfly", "ribbon", "swallow"]],
  ["adam", ["apples", "lantern", "apples", "shell"]],
  ["minto", ["mint", "sprout", "mint", "snowflake"]],
  ["dr_charcoal", ["turbine", "sunburst", "turbine", "hourglass"]],
]);
const VS_LIMIT = 72;
const VS_BEAT = 60 / 126;
const OBJECTS = ["coal", "orb", "orb", "smoke"];
const GRAZE_CUE_INTERVAL = .16;
const GRAZE_CHAIN_SECONDS = 1.2;

// SF63: ストックを使い切ったら8秒でリチャージ。根性は範囲と回復にも効く。
export const REFRESH_RECHARGE_SECONDS = 8;
/**
 * 雑念よけの手触りの調整値（CRN・P8）。試遊ページの ?tune=steam.hitPenalty:10 で差し替えて試せる。
 * hitPenalty: 1回当たるごとに下がる点／invulnerable: 当たった後に無敵になる秒／speed・preciseSpeed: 心の移動の速さ（px/秒）
 */
export const STEAM_TUNING = { hitPenalty: 14, invulnerable: 1.2, speed: 290, preciseSpeed: 120 };
/** 声援は大会で最初の被弾の集中減点だけ半減。被弾そのもの・コンボ・メンタルは通常通り。 */
export function steamScoreFor(cs, hits) {
  const cheer = hits > 0 && cs.mode === "tournament" && levelGrowth() && growthSkill(state, "K13");
  return clamp(100 - (hits - (cheer ? .5 : 0)) * STEAM_TUNING.hitPenalty, 0, 100);
}

// 無傷の経過点は従来通り、被弾ごとに0.9秒だけ加算を休む。無敵の強化で評価を下げない。
const RANK_HIT_PAUSE = .9;
// dodge枠は784×414px。根性1段の半径90pxから10段の画面全体まで広がる。
// SB01: 基本1回、組長の「サウナでととのう」で基本2回。根性★4（内部値61〜・7段）と★5（81〜・9段）で1回ずつ増え、返し風の1回と合算する。
// 第1章は根性の上限48なので★では増えない。回数が多すぎればバランス再測定で調整する（オーナー仮判断・合算案）。
export function refreshStock(cs = null) {
  const guts = step("guts", cs?.versusStats); // 7段＝★4（61〜）、9段＝★5（81〜）
  const base = growthLesson(state, "M-W4") ? 2 : 1;
  return base + (guts >= 7 ? 1 : 0) + (guts >= 9 ? 1 : 0) + (growthSkill(state, "K06") ? 1 : 0);
}
// メンタル回復はどれか1つで効く（重ねても増えない）。盤の右のパネルがそれを知らせる（growth-board-data.js の OVERLAPS）。判定を変えたらそちらも直す
export function refreshEffect(cs = null) {
  const level = step("guts", cs?.versusStats);
  const bonus = cs?.practiceKind === "versus" ? cs.refreshBonus ?? 0 : 0;
  return { radius: REFRESH_RADII[level - 1] + (growthPerks(state)?.breath || 0) + bonus,
    mentalRecovery: refreshRestoresMental(level) || growthFeature(state, "mental") || cs?.mode === "tournament" && growthSkill(state, "K13"),
    label: REFRESH_LABELS[level - 1] };
}

/** 旧根性の縮小分に、盤の「かわし」の縮小分を足す。保存値への書き戻しはしない。 */
export function steamHeartRadius(focus = 1, cs = null) {
  return heartHitRadius(tier01("guts", cs?.versusStats), focus)
    - heartHitRadius(0, focus) * (growthPerks(state)?.dodge || 0) / 100;
}

// 旧授業の手動操作だけが使う。レベル制ではボタンもロックの表示も作らない。
function makeAttackControl(directCraft) {
  const slashRing = el("i.recharge-ring");
  const slashArt = directCraft ? null : el("span", { html: SLASH_ART });
  const slashCharge = el("span.action-recharge");
  const slashCount = el("span.slash-count", { text: "×0" });
  const slashGrowth = el("span.slash-growth", [slashCount]);
  const slashFeedback = el("span.slash-feedback", { role: "status", "aria-live": "polite", "aria-atomic": "true", dataset: { test: "slash-feedback" } });
  const slashLock = el("span.slash-lock", { text: "🔒", "aria-hidden": "true", dataset: { test: "slash-lock" } });
  const slashBtn = el("button.btn.dodge-action.dodge-slash", { disabled: true, "aria-keyshortcuts": "Z", title: "Z／ボタンで前方へアタック", dataset: { test: "dodge-slash", uses: "0" } }, [
    el("span.refresh-emblem", { "aria-hidden": "true" }, [slashArt, slashRing, slashCharge, slashGrowth, slashLock]),
    el("span.refresh-copy", { text: "アタック" }),
  ]);
  const slashControl = el("div.slash-control", [slashBtn, slashFeedback]);
  return { slashControl, slashBtn, slashArt, slashRing, slashCharge, slashCount, slashFeedback, slashLock };
}

export async function runSteamDodge(cs) {
  const owner = state;
  await waitBenchReady(cs, "steam");
  const root = benchRoot(cs);
  if (state !== owner || !root) return;
  SE.coalPlace();
  const stock = refreshStock(cs);
  const extraRefresh = growthSkill(state, "K06");
  const effect = refreshEffect(cs);
  const tutorial = cs.mode === "tutorial";
  const eased = tutorial || cs.retryAssist;
  // 本番と自主練・リハーサルで章に応じた弾幕を使う。
  const stage = steamStageOf(cs), table = steamTableFor(stage), pace = steamPace(table, eased, cs.roomMatch);
  const duet = cs.practiceKind === "versus" && !tutorial && DUETS.get(cs.steamRival);
  // 選んだ難易度は一台の作業だけに使用。予告・楽曲の拍・弾数上限は共通。
  const course = cs.storyPace;
  if (course) {
    pace.speedScale *= course.speed;
    pace.waveSpeed *= course.speed;
    pace.spawnEvery *= course.interval;
  }
  if (duet) pace.waveEvery = (table.rank >= 3 ? 6 : 7) * VS_BEAT;
  // 旧「0分立ち上げ」の習得者だけ、待たずに吸い出しへ進める。
  if (cs.zeroSteam && state.growth?.legacyZeroSteam !== true) delete cs.zeroSteam;
  const seconds = steamSecondsOf(cs), min = seconds / 60;
  const rainy = craftConditions(cs).rainy;
  if (seconds === 0) {
    // 縦画面は待つ工程が無いので、作業台の画面を挟まず吸い出しへ進む（#5948）
    const direct = root.ownerDocument?.documentElement.dataset.vt === "on";
    const panel = direct ? null : stepPanel("steam", "0分蒸らし", "蒸らさず 低温から吸って立ち上げる");
    const temp = temperatureAfterSteam(cs,0,cs.steamVariation ?? 0);
    cs.steam = { min:0, seconds:0, temp, hits:0, score:100, refreshesUsed:0, slashesUsed:0, wordsCut:0, combo:0, maxCombo:0, zeroSteam:true };
    // 回避をしていないので、次の工程のジャストボーナスは作らない。
    settleGrowthPhase(state,cs,"steam",cs.steam,false);
    scoreStep(cs,"steam",cs.steam.score); setBenchTemperature(cs,temp); refreshBench();
    if (panel) await resultCard(panel,{title:"0分蒸らし",lines:["待たずに立ち上げる 吸い出しで低温から熱を運ぼう"]});
    return;
  }
  const dodgeHelp = [
    "ハートの白丸に弾が当たると蒸らし点が下がる",
    "盤面かスティックをドラッグして雑念を避けよう",
    "「精密」でゆっくり移動 もう一度押すと元に戻る",
    Number.isFinite(effect.radius) ? "「リフレッシュ」でハートの周りの弾を消せる" : "「リフレッシュ」で画面全体の弾を消せる",
    growthLesson(state, "M-B6") && Number.isFinite(effect.radius) ? "この一台の最初のリフレッシュだけ画面全体に届く" : "",
    "被弾すると吸い出しに暴走マスが増える 蒸らし後の温度は変わらない",
  ].filter(Boolean).join("\n");
  const levels = levelGrowth();
  const trained = hasAttackTraining(state.flags);
  const shark = (levels || trained) && growthLesson(state, "M-W7");
  const iai = levels && (trained || growthLesson(state, "M-S1") || shark);
  const manualAttack = !levels;
  const attackHelp = iai && !tutorial
    ? (shark ? "サメが前方の結晶に自動で噛みつく\n被弾せずに3つ砕くごとに 周りの雑念も消す" : "前方の結晶は「居合い」で自動的に斬り払う\n被弾せずに斬り続けると 刃が広がる")
    : manualAttack && trained
    ? "アタックはZ／ボタンで上側の前方を斬る\n移動中も向きは変わらない\nコンボが3・6になると刃が水色→紫→金に変わり 範囲が広がって再使用も早くなる\n小さな物体弾も斬れる\n空振り・リフレッシュでは維持し 被弾で途切れる\n次の蒸らしでは0から始まる"
    : "";
  const windHelp = extraRefresh && levels && !tutorial
    ? "返し風で増えた最後の1回は 消せる範囲が半分\nそれまでにリフレッシュで周りの雑念を一度に3つ以上消すと 最後も通常の範囲に！" : "";
  const panel = stepPanel("steam", "蒸らし", [dodgeHelp, attackHelp, windHelp].filter(Boolean).join("\n"), { brief: "" });
  const isCurrent = () => state === owner && benchRoot(cs) === root && panel.dataset.step === "steam";
  // 縦は同じ面積（570×570）で、枠の形に合わせた長方形（portraitDodgeSize）。描画・出現位置・接触判定・指の座標がこの寸法を共用する。
  const portrait = root.ownerDocument?.documentElement.dataset.vt === "on";
  const { W, H } = portrait ? portraitDodgeSize() : { W: 784, H: 414 };
  const box = el("div.dodge", { style: { width: `${W}px`, height: `${H}px` }, dataset: { test: "dodge", mental: "steady", refreshRadius: String(effect.radius), stage, table: table.id } });
  if (duet) box.dataset.palette = cs.steamRival;
  const heart = el(`div.dodge-heart${effectVisible("guts") ? ".guts-visible" : ""}`, { role: "img", "aria-label": "心。中央の白丸が当たり判定", style: { transform: `translate3d(${W / 2 - 14}px, ${H / 2 - 14}px, 0)` } }, [el("span", { html: HEART_ART }), el("i.dodge-core"), effectBadge("guts", "根")]);
  const clock = buildDigitalClock("dodge-timer", { label: "蒸らしの残り時間", test: "steam-clock", countdown: true, textOnly: panel.directCraft });
  const knob = el("i.dodge-knob");
  // 縦画面の操作部品はCSSとSVGで描く。横用の原画や非表示の温度計は組み立てない。
  const controlArt = name => panel.directCraft ? null : el("img", {
    loading: portrait ? "lazy" : "eager", src: makingUrl(name), alt: "", draggable: false, "aria-hidden": "true",
  });
  const pad = el("div.dodge-pad", { tabindex: 0, role: "group", "aria-label": "移動スティック。ドラッグまたは矢印キーで移動", dataset: { test: "dodge-pad" } }, [el("span", { "aria-hidden": "true" }, [controlArt("steam_stick_simple_base.png")]), knob]);
  const refreshBtn = el("button.btn.primary.dodge-action.dodge-refresh", { disabled: true, dataset: { test: "dodge-refresh", stock: String(stock) } });
  const refreshRing = el("i.recharge-ring");
  const refreshCharge = el("span.action-recharge");
  const refreshCopy = el("span.refresh-copy", { text: "リフレッシュ" });
  refreshBtn.append(el("span.refresh-emblem", { "aria-hidden": "true" }, [controlArt("steam_refresh_simple.png"), refreshRing, refreshCharge]),
    refreshCopy);
  const { slashControl, slashBtn, slashArt, slashRing, slashCharge, slashCount, slashFeedback, slashLock }
    = manualAttack ? makeAttackControl(panel.directCraft) : {};
  const precisionState = el("span.precision-state", { text: "オフ", "aria-hidden": "true" });
  const precisionBtn = el("button.btn.dodge-action.dodge-precision", { disabled: true, "aria-pressed": "false", "aria-keyshortcuts": "Shift", title: "Shiftで精密モードを切り替える", dataset: { test: "dodge-precision" } }, [
    el("span.refresh-emblem", { "aria-hidden": "true" }, [controlArt("steam_precision_simple.png")]),
    el("span.precision-copy", [el("span.refresh-copy", { text: "精密" }), precisionState]),
  ]);
  const thermometer = panel.directCraft ? null : buildSteamTemperature(cs, seconds);
  const heatJitter = cs.steamVariation ?? rollSteamVariation();
  // 心の重圧は舞台の格・直前の炭・救済から。演出だけに使い、採点と温度へは渡さない。
  const stagePressure = cs.mode === "tournament" || stage === cs.stage ? STEAM_STAGES[stage].pressure : 0;
  const mental = buildMentalTrace(W, H, { stagePressure, heatScore: cs.heat?.score, retryAssist: cs.retryAssist === true });
  const initialMind = mental.update(0, 0);
  box.dataset.mental = initialMind;
  setPlayerMental(cs, initialMind);
  const world = buildSteamWorld(W, H, initialMind, box.dataset.palette ?? stage, cs.makerPoses?.steam() ?? cs.craftPortrait?.cloneNode(false));
  const vignette = el("i.dodge-vignette", { "aria-hidden": "true" });
  const renderTemperature = (temp) => { thermometer?.update(temp); setBenchTemperature(cs, temp); };
  renderTemperature(temperatureAfterSteam(cs, 0, heatJitter));
  mental.root.style.contain = "layout style";
  box.append(world.root, vignette, mental.root, heart);
  const controls = el("div.dodge-controls", [refreshBtn, slashControl, precisionBtn, pad]);
  let steamPlay = null;
  // 弾・時計・操作パッドはゲームの更新対象そのものを使う。説明から戻っても同じ盤を再び置ける。
  if (panel.directCraft) panel.craftStep = {
    id: "dodge", board: box, clock: clock.root, controls,
    // 蒸らし時計と同じ進行を使い、ポーズ・速度補正中も雑念回避の残り秒数を一致させる。
    get dodgeSecondsLeft() { return cs.steam ? 0 : Math.max(0, Math.ceil(dur - time)); },
  };
  else {
    steamPlay = el("div.steam-play", [clock.root, box]);
    steamPlay.dataset.mental = initialMind;
    panel.append(el("div.steam", [
      steamPlay, controls, thermometer.root,
    ]));
  }

  const steveTimer = !tutorial && growthLesson(state, "M-S5");
  const patternDuration = steamDodgeSeconds(cs, seconds);
  const dur = steveTimer ? steamDodgeSeconds(cs, seconds, true) : patternDuration;
  const random = () => rand(0, 1);
  const nextWaveKind = createWaveSequence(table, random);
  const chapterWaves = !tutorial && (table.rank > 0 || !!duet);
  const firstWave = tutorial ? 4 : chapterWaves ? 0 : table.waveEvery;
  const focus = craftCondition(cs).focus;
  const hitR = steamHeartRadius(focus, cs);
  const recovery = STEAM_TUNING.invulnerable + steamRecoveryBonus(state);
  heart.style.setProperty("--heart-size", `${HEART_SIZE}px`);
  heart.style.setProperty("--hit-diameter", `${hitR * 2}px`);
  const spawnEvery = pace.spawnEvery * (1 + 0.25 * tier01("insight", cs.versusStats)) * focus;
  let hx = W / 2, hy = H / 2, hits = 0, lastHit = -Infinity, refreshes = stock;
  let rankTick = 0, rankProgress = 0, rankElapsed = 0, rankScore = 100, unhitTime = 0;
  let grazes = 0, bulletsCleared = 0;
  const publishRank = (pulse = false, miss = false) => {
    cs.steamLive = { hits, progress: rankProgress, elapsed: rankElapsed, grazes, bulletsCleared };
    setBenchRankProgress(cs, { step: "steam", score: rankScore, progress: rankProgress }, { pulse, miss });
  };
  const recordClear = (count) => {
    if (count === 0) return;
    bulletsCleared += count;
    publishRank(true);
  };
  const renewal = renewalCraft(cs);
  let refreshesUsed = 0, refreshReadyAt = 0, slashesUsed = 0, slashReadyAt = 0;
  let returnWind = false;
  let wordsCut = 0, totalWordsCut = 0, maxCombo = 0, slashCooldown = SLASH_RECHARGE_SECONDS;
  let afterglowUntil = 0, afterglows = 0, sharkPulses = 0;
  let warmingUp = false;
  let running = false, precise = false, time = 0, nextSpawn = 0.8, nextWave = firstWave;
  const beat = duet ? VS_BEAT : pace.waveEvery / 8;
  const subdivision = beat / 4;
  const pairInterval = subdivision * Math.max(4, Math.round(2 * spawnEvery / subdivision));
  if (chapterWaves) nextSpawn = Math.ceil(nextSpawn / beat) * beat;
  let currentPattern = null, phrase = 0;
  const firstSide = duet ? -1 : chapterWaves && random() < .5 ? -1 : 1;
  let peakMind = initialMind, peakMindIndex = MIND_LEVELS.indexOf(initialMind), shownMental = initialMind, clearSeconds = 0;
  let warning = null, grazeCue = null, spawnCount = 0, raf = 0;
  let lastGraze = -Infinity, grazeChain = 0;
  let portraitTimeFill, lastTimeFill = "", lastClockSeconds = -1, nextTemperaturePaint = 0;
  const bullets = [], keysDown = new Set();
  const transients = [];
  const flights = new Set();
  // VSの丸・星・結晶は2D移動に揃え、独立した合成レイヤーを弾ごとに作らない。
  const bulletTransform = duet
    ? ({ x, y }) => `translate(${x}px, ${y}px)`
    : ({ x, y }) => `translate3d(${x}px, ${y}px, 0)`;
  const pendingNodes = [];
  const reduceMotion = globalThis.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;
  const bulletPool = new Map(), linePool = new Map(), fxPool = new Map(), bulletShapes = new Map(), flightNodePool = [];
  let pooledBullets = 0, pooledLines = 0, pooledFx = 0;
  const removeAt = (list, i) => {
    const last = list.pop();
    if (i < list.length) list[i] = last;
  };
  const syncMental = (level) => {
    if (level === shownMental) return;
    shownMental = level;
    setPlayerMental(cs, level);
    setData(box, "mental", level);
    if (steamPlay) setData(steamPlay, "mental", level);
    const idx = MIND_LEVELS.indexOf(level);
    if (idx > peakMindIndex) { peakMindIndex = idx; peakMind = level; }
  };
  let shownHasObjects = false;
  const syncHasObjects = () => {
    let has = false;
    for (let i = 0; i < bullets.length; i++) {
      const b = bullets[i];
      if (b.type === "laser" || b.type === "light-bar") continue;
      if (!b.flight || (b.flight.mounted && !b.flight.detached)) { has = true; break; }
    }
    if (has !== shownHasObjects) {
      shownHasObjects = has;
      box.classList.toggle("dodge-has-objects", has);
    }
  };
  // 出現時にレイアウトを読まず、実際のテーマの弾の寸法を開始前にまとめて測る。
  const measureBullets = () => {
    const samples = [...Object.keys(BULLET_ART), "orb", "spark"].map(type =>
      [type, el(`div.dodge-object.${type}`, { "aria-hidden": "true", html: BULLET_ART[type] })]);
    box.append(...samples.map(([, node]) => node));
    for (const [type, node] of samples) bulletShapes.set(type, { template: node, w: node.offsetWidth, h: node.offsetHeight });
    for (const [, node] of samples) node.remove();
  };
  const recycleBullet = ({ node, type, flight }) => {
    node.remove();
    if (flight && --flight.count === 0) {
      if (!flight.detached) flight.node.remove();
      flights.delete(flight);
      if (flightNodePool.length < 16) flightNodePool.push(flight.node);
    }
    if (!type) return;
    if (type === "laser" || type === "light-bar") {
      if (pooledLines < 32) {
        let free = linePool.get(type);
        if (!free) { free = []; linePool.set(type, free); }
        free.push(node); pooledLines++;
      }
      return;
    }
    if (pooledBullets < 90) {
      let free = bulletPool.get(type);
      if (!free) { free = []; bulletPool.set(type, free); }
      free.push(node); pooledBullets++;
    }
  };
  const takeFx = (key, factory, until, update = () => {}, batch = null) => {
    const free = fxPool.get(key);
    const node = free?.pop() || factory();
    if (free) {
      pooledFx--;
      if (free.length === 0) fxPool.delete(key);
    }
    update(node);
    if (batch) batch.push(node);
    else box.append(node);
    transients.push({ node, key, until });
    return node;
  };
  const recycleFx = ({ node, key }) => {
    node.remove();
    if (key && pooledFx < 90) {
      let free = fxPool.get(key);
      if (!free) { free = []; fxPool.set(key, free); }
      free.push(node); pooledFx++;
    }
  };
  const input = new AbortController();
  const listen = (target, type, fn) => target.addEventListener(type, fn, { signal: input.signal });
  let padPointer = null, axisX = 0, axisY = 0, knobX = 0, knobY = 0;
  let dodgePointer = null, pointerTarget = null;
  let boxRect = null, padMetrics = null;
  const invalidateGeometry = () => { boxRect = null; padMetrics = null; };
  listen(window, "resize", invalidateGeometry);
  listen(window, "orientationchange", invalidateGeometry);
  listen(window, "scroll", invalidateGeometry);
  globalThis.visualViewport?.addEventListener?.("resize", invalidateGeometry, { signal: input.signal });

  let lastHx = W / 2, lastHy = H / 2, lastKnobTransform = "";
  const renderHeart = () => {
    if (hx === lastHx && hy === lastHy) return;
    lastHx = hx; lastHy = hy;
    heart.style.transform = `translate3d(${hx - 14}px, ${hy - 14}px, 0)`;
  };
  const setKnobTransform = (value) => {
    if (lastKnobTransform === value) return;
    lastKnobTransform = value;
    knob.style.transform = value;
  };
  const moveTo = (x, y) => { hx = clamp(x, 16, W - 16); hy = clamp(y, 16, H - 16); renderHeart(); };
  const readBoxRect = () => {
    if (!boxRect) {
      const r = box.getBoundingClientRect();
      if (r.width > 0 && r.height > 0) boxRect = r;
      else return r;
    }
    return boxRect;
  };
  const toLocal = (e) => {
    const r = readBoxRect();
    return [(e.clientX - r.left) * W / r.width, (e.clientY - r.top) * H / r.height];
  };
  const acceptsPointer = e => (running || warmingUp) && !e.target.closest(".steam-warmup");
  listen(box, "pointerdown", e => {
    if (!acceptsPointer(e) || dodgePointer !== null || e.button !== 0) return;
    e.preventDefault();
    dodgePointer = e.pointerId;
    box.setPointerCapture(e.pointerId);
    boxRect = null;
    pointerTarget = toLocal(e);
  });
  listen(box, "pointerenter", () => { boxRect = null; });
  listen(box, "pointermove", e => {
    if (acceptsPointer(e) && (e.pointerId === dodgePointer || (dodgePointer === null && e.pointerType === "mouse"))) {
      pointerTarget = toLocal(e);
    }
  });
  for (const type of ["pointerup", "pointercancel", "lostpointercapture"]) listen(box, type, e => {
    if (e.pointerId !== dodgePointer) return;
    dodgePointer = null;
    if (type !== "pointerup" || e.pointerType !== "mouse") pointerTarget = null;
  });
  listen(box, "pointerleave", () => { if (dodgePointer === null) pointerTarget = null; });

  const measurePad = () => {
    const r = pad.getBoundingClientRect();
    const lift = parseFloat(getComputedStyle(pad).getPropertyValue("--stick-lift")) || 0;
    const offsetHeight = pad.offsetHeight || r.height || 1;
    padMetrics = { left: r.left, top: r.top, width: r.width, height: r.height, radius: r.width * 0.34, liftOffset: lift * r.height / offsetHeight };
    return padMetrics;
  };
  const movePad = (e) => {
    const m = padMetrics || measurePad();
    let x = (e.clientX - m.left - m.width / 2) / m.radius;
    let y = (e.clientY - m.top - m.height / 2 + m.liftOffset) / m.radius;
    const length = Math.hypot(x, y);
    if (length > 1) { x /= length; y /= length; }
    knobX = x; knobY = y;
    axisX = Math.abs(x) < 0.12 ? 0 : x;
    axisY = Math.abs(y) < 0.12 ? 0 : y;
  };
  const resetPad = () => { padPointer = null; padMetrics = null; axisX = axisY = knobX = knobY = 0; setKnobTransform(""); pad.classList.remove("held"); };
  listen(pad, "pointerdown", (e) => {
    if ((!running && !warmingUp) || padPointer !== null) return;
    e.preventDefault(); padPointer = e.pointerId; pad.setPointerCapture(e.pointerId); measurePad(); pad.classList.add("held"); movePad(e);
  });
  listen(pad, "pointermove", (e) => { if (e.pointerId === padPointer) movePad(e); });
  for (const type of ["pointerup", "pointercancel", "lostpointercapture"]) listen(pad, type, (e) => { if (e.pointerId === padPointer) resetPad(); });
  listen(window, "blur", () => { keysDown.clear(); resetPad(); pointerTarget = null; });
  const togglePrecision = () => {
    if (!running) return;
    precise = !precise;
    precisionBtn.setAttribute("aria-pressed", String(precise));
    box.closest?.(".vtc")?.classList.toggle("vtc-dodge-precision", precise);
    precisionState.textContent = precise ? "オン" : "オフ";
    SE.click();
  };
  // 2本目の指ではブラウザのclickが出ないことがある。refreshと同じく押した時に処理する。
  listen(precisionBtn, "pointerdown", e => { e.preventDefault(); togglePrecision(); });
  listen(precisionBtn, "click", e => { if (e.detail === 0) togglePrecision(); });

  const removeBullets = (touches) => {
    const cleared = [];
    for (let i = bullets.length - 1; i >= 0; i--) {
      const b = bullets[i];
      if (touches(b)) { cleared.push(b); recycleBullet(b); removeAt(bullets, i); }
    }
    syncHasObjects();
    return cleared;
  };
  const clearBullets = (radius = Infinity) => {
    if (!Number.isFinite(radius)) {
      for (const f of flights) {
        if (!f.detached) { f.node.remove(); f.detached = true; }
      }
      const cleared = bullets.slice();
      for (let i = bullets.length - 1; i >= 0; i--) recycleBullet(bullets[i]);
      bullets.length = 0;
      syncHasObjects();
      return cleared;
    }
    const r2 = radius * radius;
    return removeBullets(b => {
      const dx = hx - clamp(hx, b.x, b.x + b.w), dy = hy - clamp(hy, b.y, b.y + b.h);
      return dx * dx + dy * dy <= r2;
    });
  };
  // 縦画面の外周は残り秒と同じ0.1秒刻み。値が変わった時だけ描画先の輪を更新する（#3500 F-4）。
  const rechargeProgress = (remaining, rounded, duration) =>
    Math.max(0, 1 - (portrait ? rounded : remaining) / duration).toFixed(3);
  const shownRecharge = new WeakMap();
  const updateRechargeRing = (ring, recharge) => {
    if (shownRecharge.get(ring) === recharge) return;
    shownRecharge.set(ring, recharge);
    ring.style.setProperty("--recharge", recharge);
  };
  let refreshLabelState = null;
  const refreshLabel = () => {
    const remaining = refreshes > 0 ? 0 : Math.max(0, refreshReadyAt - time);
    const hasRemaining = remaining > 0;
    const cooling = running && hasRemaining;
    const rounded = hasRemaining ? Math.ceil(remaining * 10) / 10 : 0;
    const recharge = rechargeProgress(remaining, rounded, REFRESH_RECHARGE_SECONDS);
    const prev = refreshLabelState;
    if (prev && prev.running === running && prev.refreshes === refreshes
      && prev.hasRemaining === hasRemaining && prev.rounded === rounded && prev.recharge === recharge) return;
    const stockChanged = !prev || prev.refreshes !== refreshes;
    const textChanged = !prev || prev.running !== running || prev.hasRemaining !== hasRemaining
      || prev.rounded !== rounded || stockChanged;
    if (!prev) refreshLabelState = { running, refreshes, hasRemaining, rounded, recharge };
    else { prev.running = running; prev.refreshes = refreshes; prev.hasRemaining = hasRemaining; prev.rounded = rounded; prev.recharge = recharge; }
    updateRechargeRing(refreshRing, recharge);
    if (!textChanged) return;
    if (stockChanged) {
      setData(refreshBtn, "remaining", refreshes);
      setData(refreshBtn, "returnWind", returnWind);
      const name = returnWind ? "返し風" : "リフレッシュ";
      setText(refreshCopy, !portrait && stock > 1 ? `${name} ×${refreshes}` : name);
    }
    const cooldownText = rounded.toFixed(1);
    setData(refreshBtn, "cooldown", cooldownText);
    setData(refreshBtn, "cooling", cooling);
    setText(refreshCharge, cooling ? `${cooldownText}秒` : "");
    const bonus = returnWind ? "返し風で最後の1回も通常の範囲"
      : extraRefresh && refreshes === 1 ? `${stock === 2 ? "2回目" : "最後の1回"}は半分の範囲` : "";
    const area = growthLesson(state, "M-B6") && !cs.festaRefreshUsed ? "画面全体" : effect.label;
    const label = `リフレッシュ ${area}の雑念を消す${bonus}`;
    const uses = stock > 1 ? `残り${refreshes}回` : "";
    setAttr(refreshBtn, "aria-label", `${label}${uses}。${!running ? "操作停止中" : hasRemaining ? `再使用まで${cooldownText}秒` : "使用可能"}`);
    setFlag(refreshBtn, "disabled", !running || hasRemaining);
  };
  let slashLabelState = null;
  const slashLabel = () => {
    if (!slashBtn) return;
    const remaining = Math.max(0, slashReadyAt - time);
    const hasRemaining = remaining > 0;
    const cooling = running && hasRemaining;
    const rounded = hasRemaining ? Math.ceil(remaining * 10) / 10 : 0;
    const learned = hasAttackTraining(state.flags);
    const recharge = rechargeProgress(remaining, rounded, slashCooldown);
    const prev = slashLabelState;
    if (prev && prev.running === running && prev.learned === learned && prev.wordsCut === wordsCut
      && prev.totalWordsCut === totalWordsCut && prev.maxCombo === maxCombo
      && prev.hasRemaining === hasRemaining && prev.rounded === rounded && prev.recharge === recharge) return;
    const metaChanged = !prev || prev.learned !== learned || prev.wordsCut !== wordsCut
      || prev.totalWordsCut !== totalWordsCut || prev.maxCombo !== maxCombo;
    const textChanged = !prev || prev.running !== running || prev.hasRemaining !== hasRemaining
      || prev.rounded !== rounded || metaChanged;
    if (!prev) slashLabelState = { running, learned, wordsCut, totalWordsCut, maxCombo, hasRemaining, rounded, recharge };
    else {
      prev.running = running; prev.learned = learned; prev.wordsCut = wordsCut;
      prev.totalWordsCut = totalWordsCut; prev.maxCombo = maxCombo;
      prev.hasRemaining = hasRemaining; prev.rounded = rounded; prev.recharge = recharge;
    }
    updateRechargeRing(slashRing, recharge);
    if (!textChanged) return;
    const profile = slashProfile(wordsCut);
    const cooldownText = rounded.toFixed(1);
    setData(slashBtn, "cooldown", cooldownText);
    setData(slashBtn, "cooling", cooling);
    setText(slashCharge, cooling ? cooldownText : "");
    setAttr(slashBtn, "aria-label", !learned
      ? `アタック。${ATTACK_LOCK_REASON}`
      : `アタック。上側の前方の雑念を斬る。移動中も方向は固定。Zキーでも使用。コンボ${wordsCut}。射程${profile.reach}px、リチャージ${profile.recharge}秒。${!running ? "操作停止中" : hasRemaining ? `再使用まで${cooldownText}秒` : "使用可能"}`);
    setFlag(slashBtn, "disabled", !learned || !running || hasRemaining);
    if (metaChanged) {
      setData(slashBtn, "locked", !learned);
      slashControl.classList.toggle("dodge-slash-locked", !learned);
      controls.closest?.(".vtc-dodge-input")?.classList.toggle("dodge-slash-locked", !learned);
      setFlag(slashLock, "hidden", learned);
      setAttr(slashBtn, "title", learned ? "Z／ボタン／標準ゲームパッド下ボタンでアタック" : ATTACK_LOCK_REASON);
      setData(slashBtn, "cutWords", wordsCut);
      setData(slashBtn, "totalWordsCut", totalWordsCut);
      setData(slashBtn, "maxCombo", maxCombo);
      setData(slashBtn, "reach", profile.reach);
      setData(slashBtn, "recharge", profile.recharge);
      setData(slashBtn, "tier", profile.tier);
      setText(slashCount, `×${wordsCut}`);
    }
  };
  const pressAction = (button, strong) => {
    if (!portrait || reduceMotion) return;
    button.animate?.([{ scale: ".9" }, { scale: strong ? "1.08" : "1.02", offset: .48 }, { scale: "1" }],
      { duration: strong ? 230 : 150, easing: "ease-out" });
  };
  const refresh = () => {
    if (!running || refreshes === 0) return;
    refreshes--; refreshesUsed++; refreshReadyAt = time + REFRESH_RECHARGE_SECONDS;
    const festa = growthLesson(state, "M-B6") && !cs.festaRefreshUsed;
    if (festa) cs.festaRefreshUsed = true;
    const radius = festa ? Infinity : extraRefresh && !returnWind && refreshes === 0
      ? (Number.isFinite(effect.radius) ? effect.radius : Math.hypot(W, H)) / 2 : effect.radius;
    const cleared = clearBullets(radius);
    // 一度に3つ消すと、最後の追加分も通常の範囲へ。使い切ったら次の補充には持ち越さない。
    if (!refreshes) returnWind = false;
    else if (extraRefresh && !tutorial && cleared.length >= 3 && levels) returnWind = true;
    pressAction(refreshBtn, true);
    world.dissolve(time, cleared, hx, hy, "refresh");
    recordClear(cleared.length);
    if (effect.mentalRecovery) syncMental(mental.recoverStep(time, hits));
    reactAudience(cs, "good");
    const reach = Number.isFinite(radius) ? radius : Math.hypot(W, H);
    takeFx("refresh", () => el(`div.dodge-refresh-fx${effectVisible("guts") ? ".guts-visible" : ""}`, { "aria-hidden": "true" }, [
      el("i.dr-flash"), el("i.dr-ring"), el("i.dr-ring.second"),
      ...Array.from({ length: 8 }, (_, i) => el("i.dr-ray", { style: { "--angle": `${i * 45}deg` } })),
    ]), time + .95, fx => {
      fx.style.setProperty("--x", `${hx}px`); fx.style.setProperty("--y", `${hy}px`);
      fx.style.setProperty("--reach", `${reach}px`);
    });
    if (effect.mentalRecovery && effectVisible("guts")) {
      const recoveryLine = takeFx("recovery", () => el("span.effect-line.effect-guts.dodge-guts-recovery", [effectBadge("guts", "根"), el("span", { text: "根性で持ち直した" })]), Infinity);
      setTimeout(() => {
        const index = transients.findIndex(item => item.node === recoveryLine);
        if (index >= 0) recycleFx(transients.splice(index, 1)[0]);
      }, 1100);
    }
    SE.whoosh(); SE.just(); refreshLabel();
  };
  listen(refreshBtn, "pointerdown", (e) => { e.preventDefault(); refresh(); });
  // キーボードや支援技術による click でも使える（pointerdown と重ねて消費しない）。
  listen(refreshBtn, "click", (e) => { if (e.detail === 0) refresh(); });
  const angle = slashAngle("u");
  const inReach = b => slashTouchesBullet(b, hx, hy, angle, slashProfile(wordsCut).reach, shark ? Math.PI / 2 : undefined);
  // 居合いは画面内の前方の結晶だけに反応する。後ろから白丸に重なっただけでは発動しない。
  const target = b => b.type === "crystal" && b.y + b.h / 2 <= hy && b.y + b.h > 0
    && b.x + b.w > 0 && b.x < W && inReach(b);
  const slash = () => {
    if (!running || time < slashReadyAt) return;
    if (iai ? !bullets.some(target) : !hasAttackTraining(state.flags)) return;
    const before = slashProfile(wordsCut);
    const cleared = removeBullets(inReach);
    let cutWords = 0;
    for (let i = 0; i < cleared.length; i++) if (cleared[i].type === "crystal") cutWords++;
    const pulse = shark && Math.floor((wordsCut + cutWords) / 3) > Math.floor(wordsCut / 3);
    if (pulse) {
      const extra = removeBullets(b => sharkPulseTouchesBullet(b, hx, hy, before.reach * LESSON_TUNING.sharkRadius));
      for (let i = 0; i < extra.length; i++) {
        const eb = extra[i];
        cleared.push(eb);
        if (eb.type === "crystal") cutWords++;
      }
      sharkPulses++;
    }
    const beforeCuts = wordsCut;
    wordsCut += cutWords; totalWordsCut += cutWords; maxCombo = Math.max(maxCombo, wordsCut);
    if (cutWords) syncMental(mental.cut(time, hits, cutWords)); // 雑念を断つと少し落ち着く
    if (growthSkill(state,"K22") && Math.floor(wordsCut/3) > Math.floor(beforeCuts/3)) {
      afterglowUntil = time + SKILL_TUNING.afterglowSeconds; afterglows++;
    }
    const after = slashProfile(wordsCut);
    slashCooldown = after.recharge;
    slashesUsed++; slashReadyAt = time + slashCooldown;
    const hit = cleared.length > 0;
    if (slashBtn) {
      slashBtn.dataset.uses = String(slashesUsed); slashBtn.dataset.direction = "u";
      slashBtn.dataset.lastCut = String(cleared.length);
      slashFeedback.dataset.hit = String(hit);
      slashFeedback.textContent = cleared.length ? `${cleared.length}個${shark?"噛んだ":"斬った"}${pulse?"・大きく噛みついた！":after.tier > before.tier ? "・強化！" : ""}` : "空振り";
      pressAction(slashBtn, hit);
    }
    world.dissolve(time, cleared, hx, hy, "slash");
    recordClear(cleared.length);
    const reach = before.reach * (pulse ? LESSON_TUNING.sharkRadius : 1);
    pendingNodes.length = 0;
    takeFx(`slash:${shark}:${pulse}:${hit}:${reach}:${after.tier}`,
      () => shark ? buildSharkFx(hx, hy, angle, reach, pulse, hit) : buildSlashFx(hx, hy, angle, reach, hit, after.tier),
      time + (hit ? .48 : .32), fx => {
        fx.style.left = `${hx}px`; fx.style.top = `${hy}px`; fx.style.setProperty("--angle", `${angle}rad`);
      }, pendingNodes);
    for (let i = 0; i < cleared.length; i++) {
      const b = cleared[i];
      if (b.type === "crystal") {
        takeFx("crystal-cut", () => buildCrystalCutFx(b, hx, hy, angle, before.reach), time + .5,
          halves => buildCrystalCutFx(b, hx, hy, angle, before.reach, halves), pendingNodes);
      }
      takeFx(`impact:${after.tier}:${shark}`, () => el("span.dodge-slash-impact", { "aria-hidden": "true",
        dataset: { tier: String(after.tier), shark: String(shark) } }, [el("i.slash-impact-glint")]),
      time + .42, impact => {
        impact.style.left = `${clamp(b.x + b.w / 2, 0, W)}px`;
        impact.style.top = `${b.beam ? clamp(hy, b.y, b.y + b.h) : clamp(b.y + b.h / 2, 0, H)}px`;
      }, pendingNodes);
    }
    if (pendingNodes.length) { box.append(...pendingNodes); pendingNodes.length = 0; }
    if (!portrait) {
      slashArt?.getAnimations?.().forEach(animation => animation.cancel());
      if (!reduceMotion)
        slashArt?.animate?.([{ transform: "scale(1)" }, { transform: "scale(.93)" }, { transform: "scale(1)" }], { duration: 200, easing: "ease-out" });
    }
    SE.steamSlash(hit, after.tier);
    slashLabel();
  };
  if (slashBtn) {
    listen(slashBtn, "pointerdown", e => { e.preventDefault(); slash(); });
    listen(slashBtn, "click", e => { if (e.detail === 0) slash(); });
  }
  const direction = { ArrowLeft: "l", ArrowRight: "r", ArrowUp: "u", ArrowDown: "d", a: "l", d: "r", w: "u", s: "d", A: "l", D: "r", W: "u", S: "d" };
  const unkey = keys(Object.fromEntries([
    ...Object.entries(direction).map(([key, value]) => [key, () => { if (running || warmingUp) keysDown.add(value); }]),
    ["Shift", (e) => { if (!e.repeat) togglePrecision(); }],
    [" ", (e) => { if (!e.repeat) refresh(); }],
    ["x", (e) => { if (!e.repeat) refresh(); }],
    ["X", (e) => { if (!e.repeat) refresh(); }],
    ...(manualAttack ? ["z", "Z"].map(key => [key, e => { if (!e.repeat) slash(); }]) : []),
  ]), { actionSpace: true });
  listen(window, "keyup", (e) => keysDown.delete(direction[e.key]));

  const addBullet = (shot, born = time, center = H / 2 + 20) => {
    const { type, x, y, angle, speed, flight, path } = shot;
    const { template, w, h } = bulletShapes.get(type);
    const free = bulletPool.get(type);
    let node;
    if (free?.length) {
      node = free.pop(); pooledBullets--;
      if (!free.length) bulletPool.delete(type);
    } else node = template.cloneNode(true);
    const ux = Math.cos(angle), uy = Math.sin(angle);
    const b = { node, type, x: x - w / 2, y: y - h / 2, w, h, vx: ux * speed,
      vy: uy * speed, ux, uy, speed, born, flight, path };
    if (flight) {
      if (!flight.count) {
        flight.node = flightNodePool.pop() || el("div.dodge-formation", { "aria-hidden": "true" });
        flight.born = born;
        launchMotion(flight, speed, center);
        flight.minX = Infinity; flight.minY = Infinity;
        flight.maxX = -Infinity; flight.maxY = -Infinity;
        flight.detached = false;
        flights.add(flight);
      }
      if (b.x < flight.minX) flight.minX = b.x;
      if (b.y < flight.minY) flight.minY = b.y;
      if (b.x + w > flight.maxX) flight.maxX = b.x + w;
      if (b.y + h > flight.maxY) flight.maxY = b.y + h;
      b.localX = b.x; b.localY = b.y;
      node.style.transform = `translate(${b.localX}px, ${b.localY}px)`;
      flight.node.append(node);
      flight.count++;
    } else {
      if (chapterWaves) launchMotion(b, speed, center);
      if (path) { b.baseX = b.x; b.baseY = b.y; }
      node.style.transform = bulletTransform(b);
      pendingNodes.push(node);
    }
    bullets.push(b);
  };
  const spawn = () => {
    // 一斉射は図案を丸ごと出し切り、弾が多い間は追加の結晶を休ませる。
    // 予告した隊列の全弾を予約し、途中で欠けさせない。
    if (duet && bullets.length + (warning ? warning.shots.length - warning.launched : 0) + 2 > VS_LIMIT) return;
    if (bullets.length + Math.max(2, pace.objects) > 90) return;
    pendingNodes.length = 0;
    if (chapterWaves && currentPattern) {
      // 前の波の結晶が次の開口を塞がないよう、VSの結晶は外側の列を通す。
      const lanes = duet ? { side: currentPattern.side, openingX: W / 2, halfGap: W * .28 - 18 } : currentPattern;
      for (const p of crystalPair(lanes, W, H, 150 * pace.speedScale)) {
        addBullet({ type: "crystal", ...p }, nextSpawn);
      }
      if (pendingNodes.length) { box.append(...pendingNodes); pendingNodes.length = 0; }
      return;
    }
    const { x, y, angle } = aimedEntry(W, H, hx, hy, table.rank > 0, random);
    const speed = rand(140, 190) * pace.speedScale;
    const isCrystal = spawnCount++ % 5 !== 4;
    if (isCrystal) addBullet({ type: "crystal", x, y, angle, speed: speed * .8 });
    else {
      const count = pace.objects;
      const type = pick(OBJECTS);
      for (let i = 0; i < count; i++) addBullet({ type, x, y, angle: angle + (i - (count - 1) / 2) * .24, speed });
    }
    if (pendingNodes.length) { box.append(...pendingNodes); pendingNodes.length = 0; }
  };
  const addLine = (shot, born) => {
    const { type, w, h, speed, angle } = shot;
    const x = shot.x - w / 2, y = shot.y - h / 2;
    const free = linePool.get(type);
    let node;
    if (free?.length) {
      node = free.pop(); pooledLines--;
      if (!free.length) linePool.delete(type);
    } else node = el(`div.dodge-line.${type}`, { "aria-hidden": "true" });
    node.style.width = `${w}px`;
    node.style.height = `${h}px`;
    node.style.transform = `translate3d(${x}px,${y}px,0)`;
    node.style.setProperty("--beam-angle", w > h ? "0deg" : "90deg");
    pendingNodes.push(node);
    const b = { type, node, x, y, w, h, born, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed };
    if (type === "laser") {
      b.beam = shot;
      b.until = born + shot.grow + shot.hold + shot.drain;
    } else {
      b.path = shot.path; b.baseX = x; b.baseY = y;
      launchMotion(b, speed, H / 2 + h / 2);
    }
    bullets.push(b);
  };
  let lastShotSound = -Infinity;
  const shotSound = (kind, accent) => {
    if (!(duet && accent) && time - lastShotSound < .12) return;
    lastShotSound = time;
    SE.steamFire(kind, accent);
  };
  const launchWave = (plan) => {
    const firstBeat = plan.launched === 0, previousCount = bullets.length;
    pendingNodes.length = 0;
    // スロー中に発射位置を後退させた分も、中央までの加速距離に含める。
    const center = H / 2 + (plan.radius ? plan.radius + (plan.constellation ? 16 : 18) : 20);
    let shot = plan.shots[plan.launched];
    while (shot && time >= plan.due + (shot.delay ?? 0)) {
      const born = plan.due + (shot.delay || 0);
      if (plan.line) addLine(shot, born);
      else addBullet(shot, born, center + (shot.backstep || 0));
      shot = plan.shots[++plan.launched];
    }
    if (pendingNodes.length) { box.append(...pendingNodes); pendingNodes.length = 0; }
    if (bullets.length > previousCount) shotSound(plan.line || "volley", firstBeat);
    if (!shot) warning = null;
  };

  const moveInput = (dt) => {
    const x = axisX + (keysDown.has("r") ? 1 : 0) - (keysDown.has("l") ? 1 : 0);
    const y = axisY + (keysDown.has("d") ? 1 : 0) - (keysDown.has("u") ? 1 : 0);
    const length = Math.max(1, Math.hypot(x, y));
    if (padPointer !== null) setKnobTransform(`translate3d(${knobX * 26}px, ${knobY * 26}px, 0)`);
    else setKnobTransform(x || y ? `translate3d(${x / length * 26}px, ${y / length * 26}px, 0)` : "");
    const distance = (precise ? STEAM_TUNING.preciseSpeed : STEAM_TUNING.speed) * dt;
    if (x || y) {
      pointerTarget = null;
      moveTo(hx + x / length * distance, hy + y / length * distance);
    } else if (pointerTarget) {
      const dx = clamp(pointerTarget[0], 16, W - 16) - hx;
      const dy = clamp(pointerTarget[1], 16, H - 16) - hy;
      const travel = Math.hypot(dx, dy);
      if (travel > 0) {
        const fraction = Math.min(1, distance / travel);
        moveTo(hx + dx * fraction, hy + dy * fraction);
      }
    }
  };

  lastClockSeconds = seconds;
  clock.update(seconds);
  refreshLabel();
  slashLabel();
  try {
    if (tutorial) box.classList.add("dodge-intro");
    if (!await explainTutorialStep(cs, "steam") || !isCurrent()) return;
    if (tutorial && cs.onboarding && !autoSkill()) {
      warmingUp = true;
      const start = el("button.btn.primary.craft-warmup-start", { text: "蒸らしを始める", dataset: { test: "steam-warmup-start" } });
      const practice = el("div.steam-warmup", [
        el("b", { text: "移動の練習・採点なし" }),
        el("p", { text: "画面のドラッグか スティックでハートを動かせます" }),
        start,
      ]);
      box.append(practice);
      clock.root.style.visibility = "hidden";
      const gameClock = createCraftClock(panel);
      let last = gameClock.now();
      await new Promise(resolve => {
        start.addEventListener("click", resolve, { once: true, signal: input.signal });
        const practiceFrame = () => {
          if (!isCurrent()) return resolve();
          const now = gameClock.now();
          if (!gameClock.paused) moveInput(Math.min(.05, (now - last) / 1000));
          last = now;
          raf = requestAnimationFrame(practiceFrame);
        };
        raf = requestAnimationFrame(practiceFrame);
      });
      cancelAnimationFrame(raf);
      raf = 0;
      gameClock.dispose();
      warmingUp = false;
      keysDown.clear();
      resetPad();
      pointerTarget = null;
      moveTo(W / 2, H / 2);
      practice.remove();
      clock.root.style.removeProperty("visibility");
      if (!isCurrent()) return;
    }
    SE.prepareSteam();
    await countdown();
    box.classList.remove("dodge-intro");
    if (!isCurrent()) return;
    // 試遊でカウントダウン中に音を解禁した場合も、最初の発射前に用意する。
    SE.prepareSteam();
    measureBullets();
    box.classList.add("dodge-active");
    box.closest?.(".vtc")?.classList.add("vtc-dodge-active");
    running = true; precisionBtn.disabled = false; refreshLabel(); slashLabel();
    publishRank();
    const auto = autoSkill();
    if (auto) { await sleep(200); hits = auto === "good" ? 0 : 4; unhitTime = Math.max(0, dur - hits); }
    else await new Promise((resolve) => {
      const gameClock = createCraftClock(panel);
      let last = gameClock.now();
      const pressedPads = new Set();
      const pollAttackPad = enabled => {
        if (!manualAttack || !hasAttackTraining(state.flags)) return;
        const pads = navigator.getGamepads?.();
        if (!pads) return;
        for (let i = 0; i < pads.length; i++) {
          const pad = pads[i];
          const pressed = pad?.mapping === "standard" && pad.buttons[0]?.pressed;
          if (pressed && !pressedPads.has(i) && enabled) slash();
          if (pressed) pressedPads.add(i); else pressedPads.delete(i);
        }
      };
      pollAttackPad(false);

      let frameDelay = 0, lightEffects = false;
      let shownAfterglow = null, shownInv = false, shownDim = false;
      const temperatureInterval = portrait ? .1 : .05;
      const loop = (now) => {
        raf = 0;
        if (!isCurrent()) { gameClock.dispose(); return resolve(); }
        const current = gameClock.now();
        const dt = Math.min(0.05, (current - last) / 1000); last = current;
        pollAttackPad(!gameClock.paused);
        if (gameClock.paused) {
          if (!gameClock.onPauseChange) raf = requestAnimationFrame(loop);
          return;
        }
        time += dt;
        // 単発の引っかかりは無視し、40fpsを継続して下回る時だけ装飾を軽くする。
        if (!lightEffects) {
          frameDelay = Math.max(0, frameDelay + dt - 1 / 40);
          if (frameDelay > .18) {
            lightEffects = true;
            box.classList.add("dodge-light");
          }
        }
        if (!refreshes && time >= refreshReadyAt) refreshes = stock;
        refreshLabel(); slashLabel();
        if (time >= nextTemperaturePaint) {
          renderTemperature(temperatureAfterSteam(cs, Math.min(1, time / dur) * seconds, heatJitter));
          nextTemperaturePaint = time + temperatureInterval;
        }
        moveInput(dt);
        // 刃の判定は今見えている位置で一度だけ。出現・移動・接触の処理中に弾を抜かない。
        if (iai && !tutorial) slash();
        if (time >= nextWave && time < dur - 2) {
          const opening = !duet && nextWave === 0 && patternDuration >= 2 * pace.waveEvery;
          const kind = duet ? duet[phrase % duet.length] : opening ? (random() < .5 ? "fallingStars" : "passingStars") : nextWaveKind();
          // 切れ目を一節ずつ左右へ渡す。最初の向きだけは回ごとに反転する。
          const lead = chapterWaves && !opening ? firstSide * (phrase % 2 ? -1 : 1) : 0;
          const cueX = duet ? W * (.5 + lead * (eased ? .115 : course?.offset ?? .115))
            : clamp(hx + lead * Math.min(W * (table.rank === 1 ? .10 : .14), 84), 16, W - 16);
          const plan = planWave(kind, { width: W, height: H, hx: cueX, hy, random: duet ? () => .5 : random,
            gapScale: duet ? course?.gap : undefined });
          const { warn, speed } = waveTiming(table, pace, kind);
          const shots = waveBullets(plan, { width: W, height: H, speed });
          if (duet && bullets.length + shots.length > VS_LIMIT) {
            // スロー中は図形を切らず、空きができるまで一拍休む。
            nextWave += beat;
          } else {
            if (lead) phrase++;
            currentPattern = plan;
            // BGM未再生時はゲーム時計の2.5拍。発射周期が半拍ずつ縮むのを防ぐ。
            const delay = duet ? craftBeatDelay(cs) : null;
            const due = !duet ? nextWave + warn
              : delay == null ? nextWave + 2.5 * beat : time + 2 * beat + delay;
            warning = { ...plan, showGap: !!duet, shots: chapterWaves ? groupWaveShots(shots) : shots, launched: 0, due };
            box.dataset.wave = warning.kind;
            if (duet || warning.line === "laser") SE.steamFire("charge");
            // 次の主拍の2拍半前に予告を開始し、音楽時計で端数を補う。
            nextWave = duet ? due + pace.waveEvery - 2.5 * beat : nextWave + pace.waveEvery;
          }
        }
        if (time >= nextSpawn && time < (chapterWaves ? dur : dur - 0.8)) {
          const previousCount = bullets.length;
          spawn();
          if (bullets.length > previousCount && !warning) shotSound("shot");
          nextSpawn = chapterWaves ? nextSpawn + pairInterval
            : time + spawnEvery * rand(0.8, 1.15) * (1 - 0.2 * time / patternDuration);
        }
        let inv = time - lastHit < recovery;
        unhitTime += Math.max(0, Math.min(dt, time - lastHit - RANK_HIT_PAUSE));
        const afterglow = time < afterglowUntil;
        if (afterglow !== shownAfterglow) {
          shownAfterglow = afterglow;
          setData(box, "afterglow", afterglow);
          if (box.classList.contains?.("afterglow") !== afterglow) box.classList.toggle("afterglow", afterglow);
          setData(box, "bulletSpeed", afterglow ? SKILL_TUNING.afterglowSpeed : 1);
        }
        const speedFactor = afterglow ? SKILL_TUNING.afterglowSpeed : 1;
        if (warning && time >= warning.due) {
          syncBloom(warning, time, dt, speedFactor);
          launchWave(warning);
        }
        const bulletDt = dt * speedFactor;
        pendingNodes.length = 0;
        for (const flight of flights) {
          const elapsed = Math.min(dt, Math.max(0, time - flight.born));
          advanceFlight(flight, afterglow ? elapsed * speedFactor : elapsed);
          if (!flight.detached && (
            (flight.x + flight.maxX < -60 && flight.vx <= 0)
            || (flight.x + flight.minX > W + 60 && flight.vx >= 0)
            || (flight.y + flight.maxY < -60 && flight.vy <= 0)
            || (flight.y + flight.minY > H + 60 && flight.vy >= 0)
          )) {
            if (flight.mounted) flight.node.remove();
            flight.detached = true;
          } else {
            flight.node.style.transform = bulletTransform(flight);
            if (!flight.mounted) { pendingNodes.push(flight.node); flight.mounted = true; }
          }
        }
        if (pendingNodes.length) { box.append(...pendingNodes); pendingNodes.length = 0; }
        let grazedBullet, grazesThisFrame = 0;
        for (let i = bullets.length - 1; i >= 0; i--) {
          const b = bullets[i];
          if (b.until !== undefined && time >= b.until) {
            recycleBullet(b); removeAt(bullets, i); continue;
          }
          if (b.beam) {
            const full = b.h === b.beam.h;
            const offset = placeLaser(b, time - b.born);
            if (!full || offset) b.node.style.transform = `translate3d(${b.x}px,${offset}px,0)`;
            if (!b.h) continue;
          } else if (b.flight) {
            const f = b.flight;
            if (b.path) {
              placeBullet(b, f.x + b.localX, f.y + b.localY, H);
              b.node.style.transform = `translate(${b.x - f.x}px,${b.y - f.y}px)`;
            } else {
              b.x = f.x + b.localX;
              b.y = f.y + b.localY;
            }
          } else {
            const elapsed = time - b.born < dt ? Math.max(0, time - b.born) * speedFactor : bulletDt;
            const step = flightStep(b, elapsed);
            const dx = b.vx * step, dy = b.vy * step;
            if (b.path) {
              b.baseX += dx; b.baseY += dy;
              placeBullet(b, b.baseX, b.baseY, H);
            } else {
              b.x += dx; b.y += dy;
            }
            if (dx || dy) b.node.style.transform = bulletTransform(b);
          }
          if (!inv && heartTouchesBullet(b, hx, hy, hitR)) {
            hits++; lastHit = time; inv = true;
            // 経過時間の加算と被弾を分け、直前に見えていた位置から同じフレームで減点する。
            rankTick = time;
            // 直前工程からの勢いも本採点の処理で見積もる。記録するのは実際に蒸らしを終えた時だけ。
            rankScore = settleGrowthPhase(state, { ...cs, growthPhases: { ...cs.growthPhases } }, "steam", { score: steamScoreFor(cs, hits) });
            publishRank(false, true);
            wordsCut = 0;
            if (slashFeedback) slashFeedback.textContent = "被弾 コンボが途切れた";
            slashLabel();
            syncMental(mental.hit(time, hits));
            reactAudience(cs, "miss");
            SE.steamHit();
            recycleBullet(b); removeAt(bullets, i); continue;
          }
          if (completeBulletGraze(b, hx, hy, hitR, inv)) {
            grazedBullet = b;
            grazesThisFrame++;
          }
          if ((b.x + b.w < -60 && b.vx <= 0) || (b.x > W + 60 && b.vx >= 0)
            || (b.y + b.h < -60 && b.vy <= 0) || (b.y > H + 60 && b.vy >= 0)) {
            recycleBullet(b); removeAt(bullets, i);
          }
        }
        syncHasObjects();
        if (inv !== shownInv) {
          shownInv = inv;
          heart.classList.toggle("shield", inv);
          box.closest?.(".vtc")?.classList.toggle("vtc-dodge-shield", inv);
        }
        const dim = inv && !reduceMotion && Math.floor((time - lastHit) / .16) % 2 === 1;
        if (dim !== shownDim) { shownDim = dim; heart.classList.toggle("shield-dim", dim); }
        const earnedGraze = !inv && grazesThisFrame > 0;
        if (earnedGraze) grazes += grazesThisFrame;
        // VS の残像の色だけに使う。かすり音をまとめる間も、無傷で抜けた弾は一発ずつ数える。
        if (earnedGraze && cs.practiceKind === "versus") {
          if (lastHit > lastGraze || time - lastGraze > GRAZE_CHAIN_SECONDS) grazeChain = 0;
          grazeChain += grazesThisFrame;
          lastGraze = time;
          if (grazeCue) grazeCue.chain = grazeChain;
        }
        if (earnedGraze || time - rankTick >= .1 || time >= dur) {
          rankTick = time;
          rankProgress = Math.min(1, unhitTime / dur);
          rankElapsed = Math.min(1, time / dur);
          publishRank(earnedGraze);
        }
        // 同じフレームの被弾を優先し、密集した弾のかすり音は一度にまとめる。
        if (!inv && grazedBullet && time - (grazeCue?.time ?? -Infinity) >= GRAZE_CUE_INTERVAL) {
          const dx = clamp(hx, grazedBullet.x, grazedBullet.x + grazedBullet.w) - hx;
          const dy = clamp(hy, grazedBullet.y, grazedBullet.y + grazedBullet.h) - hy;
          grazeCue = { time, angle: Math.atan2(dy, dx), chain: grazeChain };
          SE.steamGraze();
        }
        if (portrait) {
          // 残り時間の更新をゲージだけに限定し、盤上の全弾にスタイルを再計算させない。
          if (!portraitTimeFill?.isConnected) { portraitTimeFill = box.querySelector(".vtc-dodge-time i"); lastTimeFill = ""; }
          if (portraitTimeFill) {
            const fill = Math.max(0, 1 - time / dur).toFixed(3);
            if (fill !== lastTimeFill) { lastTimeFill = fill; portraitTimeFill.style.transform = `scale3d(${fill}, 1, 1)`; }
          }
        }
        const clockSec = Math.max(0, Math.ceil((dur - time) * seconds / dur));
        if (clockSec !== lastClockSeconds) { lastClockSeconds = clockSec; clock.update(clockSec); }
        const level = mental.update(time, hits);
        syncMental(level);
        if (level === "clear") clearSeconds += dt;
        world.draw(time, hx, hy, bullets, warning, level, inv ? null : grazeCue, lightEffects, speedFactor);
        for (let i = transients.length - 1; i >= 0; i--) {
          if (time >= transients[i].until) { recycleFx(transients[i]); removeAt(transients, i); }
        }
        if (time >= dur) { gameClock.dispose(); return resolve(); }
        raf = requestAnimationFrame(loop);
      };
      gameClock.onPauseChange?.((paused) => {
        if (paused) { keysDown.clear(); resetPad(); pointerTarget = null; dodgePointer = null; }
        if (!paused && running && isCurrent() && !raf) {
          last = gameClock.now();
          pollAttackPad(false);
          raf = requestAnimationFrame(loop);
        }
      });
      if (!gameClock.onPauseChange || !gameClock.paused) raf = requestAnimationFrame(loop);
    });
  } finally {
    running = false; precisionBtn.disabled = true; cancelAnimationFrame(raf); raf = 0;
    delete cs.steamLive;
    unkey(); input.abort(); resetPad(); clearBullets(); refreshLabel(); slashLabel();
    transients.forEach(recycleFx);
    transients.length = 0;
    world.draw(time + 1, hx, hy);
    heart.classList.remove("shield", "shield-dim"); box.classList.remove("dodge-intro", "dodge-active", "dodge-has-objects");
    box.closest?.(".vtc")?.classList.remove("vtc-dodge-active", "vtc-dodge-shield");
    setPlayerMental(cs, "steady");
    if (!isCurrent() && panel.dataset.step === "steam") {
      root.craftGuide.open = false;
      panel.inert = false; root.dataset.helpPaused = "false";
    }
  }
  if (!isCurrent()) return;
  const score = steamScoreFor(cs, hits);
  clock.update(0);
  const temp = temperatureAfterSteam(cs, seconds, heatJitter);
  renderTemperature(temp);
  // 舞台・難度表・心の経過はこの実行のローカル値だけ。保存される制作結果には加えない。
  cs.steam = { min, seconds, temp, hits, score, unhitFraction: Math.min(1, unhitTime / dur), grazes, bulletsCleared,
    refreshesUsed, slashesUsed, wordsCut: totalWordsCut, combo: wordsCut, maxCombo, afterglows, sharkPulses, warmingFactor: steamClimate(cs.environment).transfer };
  settleGrowthPhase(state, cs, "steam", cs.steam, hits === 0);
  scoreStep(cs, "steam", cs.steam.score, "蒸らし");
  refreshBench();
  const outcome = hits === 0 ? "無心" : hits <= 2 ? "持ちこたえた" : "雑念まみれ";
  popStamp(panel, outcome, hits === 0 ? "just" : hits <= 2 ? "good" : "bad", "50%", "40%");
  await sleep(renewal ? 120 : 400); // 結果前の間（CRN08）。桜井版はリニューアル前の 400ms
  if (!isCurrent()) return;
  // CRN10: 雑念よけの出来が、次の吸い出しの針と芯にどう効くかを、ボタンを押す前に読めるようにする
  const focusNote = renewal ? steamFocusNote(cs) : null; // 桜井版は出さない（CRN16）
  const vsReport = cs.practiceKind === "versus" ? cs.rankModel?.steamReport?.(cs.steam) : null;
  await resultCard(panel, {
    title: "雑念回避 結果",
    report: {
      score: vsReport?.score ?? cs.steam.score,
      status: outcome,
      note: vsReport ? [vsReport.note, focusNote?.line].filter(Boolean).join("　") : focusNote?.line,
      items: [
        ["蒸らし", steamTimeLabel(seconds)],
        ["リフレッシュ", `${refreshesUsed}回`],
      ],
    },
    summary: [hits === 0 ? "雑念に一度もつかまらなかった" : `雑念に${hits}回つかまった`, focusNote?.line].filter(Boolean),
    lines: [
      rainy ? "雨の日は熱の立ち上がりが少し遅い 吸い出しで温度を確かめよう" : "",
      `${steamTimeLabel(seconds)}蒸らした ${hits === 0 ? "最後まで一度も揺れなかった" : `雑念に${hits}回つかまった`}`,
      cs.steam.refreshesUsed ? `リフレッシュで${cs.steam.refreshesUsed}回 雑念を吹き払った` : "",
      effectLine("insight", "察", "洞察で雑念が少し減っていた"),
      "",
      clearSeconds >= 2 ? "途中から雑念が遠のいて 無心で待てた" : peakMind === "shaken" && STEAM_STAGES[stage].pressure >= .15 ? "舞台の大きさに 心が呑まれかけた" : "",
      "吸い出しで熱を整える 温度計は緑で合格 虹が理想",
      min >= 8 ? "じっくり待った分 熱が入り 吸い出しに余裕ができる" : min <= 3 ? "早めの立ち上げ 温度合わせは忙しくなる" : "香りの輪郭を残した 吸い出しでしっかり熱を入れよう",
    ],
  });
}
