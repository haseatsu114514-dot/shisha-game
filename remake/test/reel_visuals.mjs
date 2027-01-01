// /remake/test/reel_visuals.html を実ブラウザで開く。実際のCSS補間を毎フレーム検査する。
// セーブへの報酬・回転数の加算は行わない（forceは表示専用）。
import { loadAll, faceIconUrl } from "../js/core/data.js";
import { initLayers, gainCard, layers } from "../js/core/ui.js";
import { newGame, state, loadConfig } from "../js/core/state.js";
import { mountReel, force, core } from "../js/daily/reel.js";
import { sleep, nextFrame } from "../js/core/util.js";

const output = document.querySelector("#checks");
const check = (ok, message) => { if (!ok) throw new Error(message); };
const reelWarns = [];
const originalWarn = console.warn.bind(console);
console.warn = (...args) => {
  reelWarns.push(args.map(String).join(" "));
  originalWarn(...args);
};
const fit = () => document.querySelector("#stage").style.setProperty("--k", Math.min(innerWidth / 1280, innerHeight / 720));
fit(); window.addEventListener("resize", fit);

async function waitFor(predicate, ms = 10000) {
  const end = performance.now() + ms;
  while (!predicate()) {
    check(performance.now() < end, "演出待ちのタイムアウト");
    await sleep(25);
  }
}
const pos = (node, cell) => new DOMMatrixReadOnly(getComputedStyle(node).transform).m42 / cell;
const smallReels = () => [...document.querySelectorAll(".rw-strip")];
const hotFace = new Image();
function checkReelSymbols(strips) {
  check(strips.length === 3, "図柄を確認するリールが足りない");
  for (const strip of strips) {
    const smoke = getComputedStyle(strip.querySelector(".sym-smoke"));
    check(smoke.backgroundImage.includes("pakki-slot/symbols.webp") && smoke.opacity > 0 && smoke.opacity < 1,
      "ブランクに薄い煙が使われていない");
    const symbol = strip.querySelector(".sym-pakki");
    check(symbol && getComputedStyle(symbol).backgroundImage.includes(hotFace.src), "リールに熱の入ったココタンが出ていない");
    const art = symbol.getBoundingClientRect(), cell = symbol.parentElement.getBoundingClientRect();
    check(art.width > 0 && art.height > 0 && art.width <= cell.width && art.height <= cell.height, "ココタン図柄の寸法が不正");
  }
}
const symbolAt = (strip, row = 0, cell = 26) =>
  strip.children[1 + row - Math.round(pos(strip, cell))]?.firstElementChild;

async function runCase(role, variant, remount = false) {
  output.textContent = `検証中: ${role} / ${variant}`;
  const rewardBefore = JSON.stringify({ stats: state.stats, count: state.reel.count });
  force(role, variant);
  await waitFor(() => document.querySelector(".rc-board"));
  checkReelSymbols(document.querySelectorAll(".rc-strip"));
  let frames = 0, rightOnly = 0, slowing = 0, remounted = false, diagonalLit = false;
  const slowPositions = new Set(), brakePhases = new Set();
  const frameTimes = [];
  while (document.querySelector(".rc-board")) {
    await nextFrame();
    frameTimes.push(performance.now());
    const large = [...document.querySelectorAll(".rc-strip")];
    if (!large.length) break;
    const mini = [...document.querySelectorAll(".rw-strip")];
    const diagonal = document.querySelector(".rc-board.done.diagonal .rc-diagonal-line");
    if (diagonal) {
      diagonalLit = Number(getComputedStyle(diagonal).opacity) > 0;
      check(large.every((strip, i) => symbolAt(strip, i - 1, 66)?.classList.contains("sym-seven")), "左上から右下のラインに7が揃っていない");
      check(new DOMMatrixReadOnly(getComputedStyle(diagonal).transform).b > 0, "点灯するラインが右下がりになっていない");
    }
    check(mini.length === 3, "小筐体のリールが足りない");
    for (let i = 0; i < 3; i++) {
      check(Math.abs(pos(large[i], 66) - pos(mini[i], 26)) < 0.025,
        `${role}/${variant}: リール${i + 1}の位置が拡大盤と一致しない`);
      check(large[i].classList.contains("spinning") === mini[i].classList.contains("spinning"),
        `${role}/${variant}: リール${i + 1}の回転/停止が一致しない`);
      check(getComputedStyle(mini[i]).animationName === "none", "小筐体が別の時計で回転している");
    }
    if (!large[0].classList.contains("spinning") && !large[1].classList.contains("spinning") && large[2].classList.contains("spinning")) {
      rightOnly++;
      if (remount && !remounted) {
        layers.screen.replaceChildren();
        mountReel(layers.screen);
        remounted = true;
        await nextFrame(); // 新しい筐体にも次の描画フレームで追従する。
      }
    }
    if (document.querySelector(".rc-board.braking")) {
      check(!document.querySelector(".reel-cutin[data-bonus], .rc-board .rc-emblem"), "減速中に当選役の装飾が出た");
      brakePhases.add(large[2].style.transitionDuration);
      slowing++;
      slowPositions.add(Math.round(pos(large[2], 66) * 1000));
    }
    frames++;
  }
  const elapsedSeconds = (frameTimes.at(-1) - frameTimes[0]) / 1000;
  const rafFps = elapsedSeconds > 0 ? frames / elapsedSeconds : 0;
  const diag = `frames=${frames} rightOnly=${rightOnly} slowing=${slowing} slowPositions=${slowPositions.size} rafFps=${rafFps.toFixed(1)} warns=${JSON.stringify(reelWarns)}`;
  check(frames > 60 && rightOnly > 10 && slowing > 10, `右だけ回転・減速する区間を検証できなかった [${diag}]`);
  check(brakePhases.has("0.83s") && brakePhases.has("0.42s"), "共通の減速区間と最後の分岐が揃っていない");
  check(slowPositions.size > 10, `最後のリールが実際に減速しながら動いていない [${diag}]`);
  check(!remount || remounted, "筐体の再マウントを検証できなかった");
  check(!document.querySelector(".rw-strip.mirrored"), "演出終了後に同期処理が残っている");
  const right = core.STRIPS[2];
  const sevenBar = right.findIndex((symbol, i) => symbol === "seven" && right[(i + 1) % right.length] === "bar");
  if (variant === "diagonal") check(diagonalLit, "斜めの入賞ラインが光らない");
  const expected = variant === "diagonal" ? [core.STRIPS[0].indexOf("seven") + 1, core.STRIPS[1].indexOf("seven"), sevenBar - 1]
    : [core.STRIPS[0].indexOf("seven"), core.STRIPS[1].indexOf("seven"), sevenBar + (role === "reg" ? 1 : 0)];
  [...document.querySelectorAll(".rw-strip")].forEach((node, i) => {
    check(Math.abs(pos(node, 26) + expected[i] + core.STRIPS[i].length - 1) < 0.025,
      `${role}/${variant}: 小筐体の最終出目が7・7・${role === "reg" ? "BAR" : "7"}になっていない`);
  });
  check(JSON.stringify({ stats: state.stats, count: state.reel.count }) === rewardBefore, "表示テストで報酬または回転数が変わった");
  console.log(`[reel-visuals] PASS ${role}/${variant}: ${frames} frames, right-only ${rightOnly}, slow ${slowing}, rafFps ${rafFps.toFixed(1)}, slowPositions ${slowPositions.size}, warns ${reelWarns.length}${remount ? ', remount' : ''}`);
}

async function runReverseCase() {
  output.textContent = "検証中: フリーズ後の逆回転";
  force("big", "reverse");
  await waitFor(() => document.querySelector(".reel-widget.reels-locked"));
  const frozen = smallReels().map(strip => pos(strip, 26));
  await sleep(950);
  check(document.querySelector(".reel-widget.reels-locked") &&
    smallReels().every((strip, i) => pos(strip, 26) === frozen[i]), "逆回転の前にリールが静止しない");
  await waitFor(() => document.querySelector(".reel-widget.reverse-spin"));
  const animations = smallReels().map(strip => strip.getAnimations()[0]);
  const delays = new Set(animations.map(animation => animation.effect.getTiming().delay));
  check(delays.size === 3, "逆回転が3本同時に始まる");
  for (const { effect } of animations) {
    const frames = effect.getKeyframes();
    check(effect.getTiming().duration >= 2000, "逆回転が速すぎる");
    check(frames.some((frame, i) => i && frame.transform === frames[i - 1].transform), "逆回転の途中に静止する間がない");
  }
  await sleep(720);
  check(smallReels().every((strip, i) => pos(strip, 26) < frozen[i]), "リールが逆向きに進まない");
  await waitFor(() => document.querySelector(".rc-board.done.landed"));
  check(!document.querySelector(".rc-strip.spinning"), "逆回転で揃えた後に再び回している");
  check(smallReels().every(strip => symbolAt(strip)?.classList.contains("sym-seven")), "逆回転の最終出目に7が揃わない");
  await waitFor(() => !document.querySelector(".rc-board"));
  console.log("[reel-visuals] PASS reverse: frozen, staggered backwards with holds, then 777");
}

async function runLockCase(tap) {
  output.textContent = `検証中: 第一停止後の間 ${tap ? "タップあり" : "操作なし"}`;
  force("big", "lock");
  check(!document.querySelector(".rw-stop, .rc-push"), "自動停止にボタンが残っている");
  await waitFor(() => document.querySelector(".reel-widget.stop-lights-locked"), 3000);
  const reels = smallReels();
  const middleLight = document.querySelector(".reel-widget .rw-rail i:nth-child(2)");
  const dimmed = getComputedStyle(middleLight).color;
  const left = pos(reels[0], 26);
  const moving = reels.slice(1).map(strip => strip.getAnimations()[0]);
  const startTimes = moving.map(animation => animation?.currentTime);
  check(symbolAt(reels[0])?.classList.contains("sym-seven"), "第一停止で左に7が止まらない");
  if (tap) { reels[1].click(); reels[2].click(); }
  await sleep(400);
  check(pos(reels[0], 26) === left && moving.every((animation, i) => animation?.currentTime > startTimes[i]) &&
    !document.querySelector(".rw-lamp.lit"), "告知前に左が動いたか、中・右の回転が止まった");
  await waitFor(() => document.querySelector('.lamp-lit[data-lamp-pattern="rainbow"]'));
  check(getComputedStyle(middleLight).color !== dimmed, "虹ランプの点灯で停止灯が復帰しない");
  check(!document.querySelector(".stop-lights-locked") &&
    document.querySelectorAll(".rw-strip.spinning").length === 2, "中・右が回転したまま虹ランプが光らない");
  await waitFor(() => !reels[1].classList.contains("spinning"));
  check(reels[2].classList.contains("spinning") && symbolAt(reels[1])?.classList.contains("sym-seven") &&
    pos(reels[0], 26) === left, "第三停止を待つ間に左・中の7が揃わない");
  await waitFor(() => document.querySelector(".rc-board.done.landed"));
  check(!document.querySelector(".rw-stop, .rc-push, .rc-strip.spinning"), "揃いのあとに停止ボタンか回転が残っている");
  check(smallReels().every(strip => symbolAt(strip)?.classList.contains("sym-seven")), "ロック解除後に7が揃わない");
  await waitFor(() => !document.querySelector(".rc-board"));
  console.log(`[reel-visuals] PASS automatic stops: ${tap ? "taps ignored" : "no input"}, middle/right spin until rainbow, then 777`);
}

function colorPreview() {
  gainCard({ kind: "stat", stat: "charm", badge: "魅", top: "STATUS UP", main: "魅力", sub: "上がった" });
  gainCard({ kind: "affinity", face: faceIconUrl("tsumugi"), top: "AFFINITY UP", main: "つむぎ", sub: "好感度が上がった", hearts: { from: [100,0,0,0,0], to: [100,40,0,0,0] } });
}

try {
  loadConfig();
  initLayers();
  await loadAll();
  await Promise.all(["500", "700"].map((w) => document.fonts.load(`${w} 20px "Suien Gothic"`)));
  newGame(); state.phase = "daily"; state.reel.introDone = true; state.reel.installed = true;
  await mountReel(layers.screen);
  for (const file of ["symbols.webp", "symbols-premium.webp", "bezel.webp"]) {
    const img = new Image(); img.src = `img/ui/pakki-slot/${file}`;
    await img.decode(); check(img.naturalWidth > 0, `生成画像が読めない: ${file}`);
  }
  for (const id of ["seven", "bar"]) {
    check(getComputedStyle(document.querySelector(`.sym-${id}`)).backgroundImage.includes("symbols-premium.webp"), `${id}の新しい図柄が反映されていない`);
  }
  hotFace.src = "img/ui/pakki-slot/symbol-cocotan.webp";
  await hotFace.decode();
  check(hotFace.naturalWidth === 324 && hotFace.naturalHeight === 400, "ココタン図柄の元の寸法が変わった");
  checkReelSymbols(smallReels());
  for (const node of document.querySelectorAll(".sym")) {
    const art = node.getBoundingClientRect(), cell = node.parentElement.getBoundingClientRect();
    check(art.width <= cell.width && art.height <= cell.height, "新しい図柄がリールのコマからはみ出している");
    check(Math.abs((art.top + art.bottom) - (cell.top + cell.bottom)) < 0.1, "図柄がコマの中央にない");
  }
  const seven = document.querySelector(".sym-seven").getBoundingClientRect();
  check(seven.width / seven.height > 1.6, "赤7が横長になっていない");
  check(getComputedStyle(document.querySelector(".rw-machine"), "::before").backgroundImage.includes("bezel.webp"), "枠の差し替えが反映されていない");
  const cabinet = document.querySelector(".reel-widget");
  const machine = cabinet.querySelector(".rw-machine");
  const bezel = getComputedStyle(machine, "::before").backgroundImage;
  cabinet.classList.add("setting-change");
  check(getComputedStyle(machine, "::before").backgroundImage === bezel, "設定変更で筐体の画像が変わった");
  check(getComputedStyle(machine, "::after").backgroundImage.includes("linear-gradient"), "設定変更の光が出ていない");
  cabinet.classList.remove("setting-change");
  colorPreview();
  await nextFrame();
  const charm = document.querySelector(".gain-card.st-charm"), affinity = document.querySelector(".gain-card.affinity");
  check(getComputedStyle(charm).getPropertyValue("--gc").trim() === "#b49aef", "魅力が紫になっていない");
  check(getComputedStyle(affinity).getPropertyValue("--gc").trim() === "#f48fb1", "好感度のピンクが変わっている");
  for (const [role, variant] of [["big", "before"], ["big", "after"], ["reg", "before"], ["reg", "after"]]) {
    await runCase(role, variant, role === "reg" && variant === "after");
  }
  await runCase("big", "diagonal");
  await runReverseCase();
  await runLockCase(true);
  await runLockCase(false);
  // 通常回転に戻ったあとにミラー用のCSS・補間設定が残らないことも確認。
  force("miss");
  await nextFrame();
  check([...document.querySelectorAll(".rw-strip")].every((n) => getComputedStyle(n).animationName === "rw-spin"), "通常回転が復帰しない");
  await waitFor(() => !document.querySelector(".rw-strip.spinning"));
  output.textContent = "PASS: BIG/REGの先告知・後告知、右リールの回転/減速、再マウント、通常回転、画像、通知色";
  document.body.dataset.result = "pass";
  const preview = document.querySelector("#preview"); preview.hidden = false;
  preview.onclick = async () => {
    preview.disabled = true;
    force("big", "before");
    await waitFor(() => document.querySelector(".rc-board.reach"));
    colorPreview();
    await waitFor(() => !document.querySelector(".rc-board"));
    preview.disabled = false;
  };
} catch (error) {
  output.textContent = `FAIL: ${error.message}`;
  document.body.dataset.result = "fail";
  console.error(error);
}
