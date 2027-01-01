// 縦画面「煙の舞台」: シーシャ作り（作る場面・2026-11-28 VPN30・VPN31）。見た目は試作（remake/previews/portrait-stage/ の app.mjs の craftHtml・
//   craftTelopHtml・craftCtrlHtml・thermoHtml・rankHtml、style.css の作る場面の部分）と同じ:
//   上＝工程の並び（今の作業名と前後の絵記号）と制作ランク、真ん中＝工程の絵と温度計、
//   下＝スミさんの顔と一言・「？」、いちばん下＝工程ごとの操作。日付・体力・お金は出さない（VPL12）。外枠の十字キーと丸ボタンは使わず、
//   画面いっぱいに組む（layout "full"。下画面の操作は工程ごとに形が違うため）。
// 本編の「操作の説明」（工程の初回と「？」）は、説明の箱ではなくスミさんの説明のスポットライトで見せる（craft/tutorial.js・VPN32）:
//   画面を暗くし、スミさんの一言と、その一言が指す所だけを明るく抜く。段は工程の画面の定義の tutorial（無ければ本編の文を「。」で区切る）。
// 工程の値と操作は本編の作業台（craft/session.js）の panel.craftStep から受け取る。
//   工程の並び・ランク・説明・結果も、作業台の値から直接描く。
//   規則・数値・採点・チュートリアル・自動の検査（craftTest）は本編のまま。試作の写しの計算は持ち込まない。
//   どの工程にも共通の、始まりの 3・2・1・GO!（core/ui.js の countdown）と工程の結果の札（craft/common.js の resultCard）もここで写す。
// 工程ごとの画面は looks/vertical/craft/<工程>.js に分け、下の登録表（VIEWS）から呼ぶ。登録の無い工程（まだ縦にしていない工程）では
//   live-stage.js が本編の要素を縦に配置する。
import { SE } from "../../core/audio.js";
import { SKILL_TUNING } from "../../core/growth-effects.js";
import { imgFileUrl } from "../../core/img-file.js";
import { lineQuiet } from "../../core/loading-prefetch.js";
import { el } from "../../core/util.js";
import { setAttr, setData, setFlag } from "../../core/dom-write.js";
import { createRankBadge, rankMotionAllowed } from "./craft/rank-badge.js";
import { createRankLighting } from "./craft/rank-smoke.js";
import { hitCraftRank } from "../../craft/rank-hud.js";
import { sessionAtBench } from "../../craft/session.js";
import { TUTORIAL_STEP_HELP } from "../../craft/bench-ui.js";
import { lightDrawLesson } from "../../craft/draw-feel.js";
import { equipSpecOf } from "../../craft/temperature-model.js";
import { bowlAromaBonus } from "../../craft/temperature-records.js";
import { relayTap, relayPress, mirrorBackground, liveBackground, textOf } from "./frame.js";
import { createDrawGauge, updateDrawGauge } from "../../craft/draw-gauge.js";
import { syncWantRow } from "./craft/draw-wants.js";
import { craftIcon, STEP_ICONS } from "./craft/step-icons.js";
import { createThermo } from "./craft/thermo.js";
import { paginateForBox } from "../../vn/layout.js";
import { showSpeechLines, createSpotlight, readGuide, tutorialSteps } from "./craft/tutorial.js";
import { dodgeView } from "./craft/dodge.js";
import { waterView } from "./craft/water.js";
import { mixView } from "./craft/mix.js";
import { pullView } from "./craft/pull.js";
import { prepareServing, servingScene } from "./craft/serve.js";
import { packView } from "./craft/pack.js";
import { holesView } from "./craft/holes.js";
import { coalCountView } from "./craft/coal-plan.js";
import { heatView } from "./craft/heat.js";
import { careView } from "./craft/care.js";
import { timerView } from "./craft/timer.js";

/**
 * 工程ごとの縦の画面の登録表。工程を足す時は craft/<工程>.js に同じ形の物を作り、ここへ足す（並びは本編の工程の順）。
 *   id     … 外枠での名前（.vtc の data-step。css/look-vertical-craft.css の切り替え）
 *   step   … 本編の作業台の data-step（stepPanel の id）
 *   match(panel) … 本編のその工程の部品が出ているか（同じ data-step の別の画面と見分ける。蒸らしは時間決めと雑念回避が同じ "steam"）
 *   intro  … true なら、工程の部品を出す前の初回の「操作の説明」（パネルが空で説明が開いている間）もこの画面で写す
 *            （同じ data-step の工程のうち、部品の前に説明を開くのは1つだけ。蒸らしでは時間決め。雑念回避は場を出してから説明する）。
 *            同じ data-step のほかの工程も部品の前に説明を開く時は、関数 intro(bench) で見分ける（水入れと機材は作業台の見出し）
 *   persist … true なら、本編がその工程の部品を作り直しても外枠の画面を作り直さず、同じ画面のまま描き替える
 *            （穴あけ: 配置選び→穴あけ→結果で本編がパネルの中身を替える。結果の間も開けた穴を絵に残す）
 *   create(kit)  … 画面を作る。{ pic, ctrl, coach(bench), thermo(bench), sync(panel, bench), showResult(report), leave(), spots } を返す
 *                  （pic＝真ん中の絵、ctrl＝いちばん下の操作、coach＝スミさんの一言、
 *                   thermo＝写す本編の温度計と見せ方 { node, mode: "bands"|"forecast"|"live", label, note }（無ければ null で温度計を出さない）。
 *                   押す操作は kit.relay(本編の要素) で中継する。長押しは kit.hold(外枠のボタン, () => 本編の要素) で、
 *                   押した時に本編の要素へ pointerdown、離した時に pointerup を送る。
 *                   spots＝説明のスポットライトが明るく抜ける所の名前と要素 { bowl: 要素, dial: [要素, 要素], … }（無くてよい））
 *   tutorial     … 説明のスポットライトの段（無くてよい。書き方は craft/tutorial.js の冒頭）。
 *                  例: tutorial: (guide) => [{ target: "pic", say: "…" }, { target: "cards", say: "…" }, { target: "ok", say: "…" }]
 */
const VIEWS = [waterView, mixView, packView, holesView, coalCountView, heatView, timerView, dodgeView, pullView, careView, { ...pullView, step: "care", intro: false }];

// 調整では、炭を替えた後も同じ工程のまま選択肢と操作が変わる。
function currentInstructions(step, tutorial) {
  if (step?.id === "care" && step.phase === "pull") return [
    { target: "thermo", say: "温度計を見ろ ちょうどよければ「このまま戻す」だ" },
    { target: "ctrl", say: tutorial ? "「吸って調整する」で試せるぞ 最初の一口は葉が減らない"
      : "一口試すなら「吸って調整する」だ 吸うたびに葉が減るぞ" },
  ];
  if (step?.id === "pull" && step.care) return [
    { target: "gauge", say: "「吸う」で針を止めて温度を確かめろ" },
    { target: "actions", say: `一口で「${step.serveLabel}」を押せるぞ ${tutorial ? step.safeLimit + 1 + "口目から葉が減る" : "吸うたびに葉が減る"}` },
  ];
  if (step?.id === "coal-count") return [
    { target: "choices", say: step.options.some(o => o.value === "four" && !o.disabled)
      ? "炭の数を選べ 4個は火力が強いぶん 焦げやすいぞ" : "今回は炭を3個焼くぞ" },
    { target: "ctrl", say: "個数を確かめたら「焼く」を押せ" },
  ];
}

function momentumNote(cs, step) {
  const { growthPhaseBonus: bonus, growthNextBonus: next } = cs?.[step] ?? {};
  if (cs?.failed || !Number.isFinite(next) || !(bonus > 0 || next > 0)) return "";
  const boost = value => value >= SKILL_TUNING.chainedMomentum ? "大きく上昇" : "少し上昇";
  const gained = bonus > 0 ? `評価が${boost(bonus)}` : "";
  const forecast = next > 0 ? `次の工程${gained ? "も" : "の評価が"}${boost(next)}` : "";
  return ["継ぎ火", gained, forecast].filter(Boolean).join("　");
}

const IMG = imgFileUrl("");
const SUMI_FACE = `${IMG}ui/face_icons/new/face_sumi.webp`;
const GRADES = ["D", "C", "B", "A", "S", "SS", "SSS"]; // 本編の制作ランク（craft/rank-hud.js の CRAFT_GRADES）。絵は img/ui/craft-rank/
// 演出の層に出ていると、作る場面を写さない物（自分で操作する画面・ボタンのある覆い。結果の札など）。
// 工程の結果の札（common.js の resultCard）は作る場面の上に写す
const FX_BLOCKERS = ".gboard, .reel-intro, .lime-coach, .kuji-overlay";
const CONTROLS = "button, input, select, textarea, a[href]";
// 導入「SHISHA MAKE START」は制作の一台につき一度（#4841）。作業台を描き直しても繰り返さない。
const introducedSessions = new WeakSet();
// css/look-vertical-craft.css の .vtc-intro の動きの長さ。消すのは題が去り終えた時（vtc-intro-leave の animationend）で、時間で消すのは動きが走らない時の保険（#4914）
const INTRO_MS = 2600;
// 雨の札（RNY02）は一台につき一度、導入「SHISHA MAKE START」が去った後に少しだけ出す（2026-12-12 オーナー「ずっと出てると邪魔」）。
// 長さは css/look-vertical-craft.css の vtc-weather-flash と同じ。消すのはその animationend で、時間で消すのは動きが走らない時の保険
const rainNoticed = new WeakSet();
const WEATHER_MS = 3600;
// 雨の日の札の傘（24×24 の線画）
const RAIN_ICON = '<path d="M3 12a9 9 0 0 1 18 0z"/><path d="M12 12v6.200a2 2 0 0 1-4 0M12 3V2"/>';

/** 写してよい作業台（表示中で、上に小窓・読み込み・操作する覆いが無い）。無ければ null。 */
function liveBench() {
  const bench = document.querySelector("#screen > .bench:not(.done)");
  // 作業台と親の層は DOM にある間は描画される。非表示フラグはレイアウトを読まずに確認する。
  if (!bench || bench.closest("[hidden]")) return null;
  if (document.getElementById("modal")?.classList.contains("show") || document.querySelector(".loading-gate")) return null;
  if (bench.dataset.demoPaused === "true" || bench.querySelector(".bench-demo-sheet")) return null;
  for (const node of document.getElementById("fx")?.children || []) {
    if (node.matches(FX_BLOCKERS) || node.querySelector(CONTROLS)) return null;
  }
  return bench;
}
function viewFor(bench) {
  const panel = bench?.querySelector(".bench-panel");
  if (!panel) return null;
  const mine = VIEWS.filter((view) => view.step === panel.dataset.step);
  if (panel.craftStep) return mine.find(view => view.id === panel.craftStep.id);
  const shown = mine.find((view) => view.match(panel));
  if (shown) return shown;
  // 工程の初回の「操作の説明」（craft/session.js の explainStepOnce）は、工程の部品を出す前に開く。読む間も作る場面に写す
  const intro = !panel.firstElementChild && bench.craftGuide?.open;
  return intro ? mine.find((view) => view.intro === true || (typeof view.intro === "function" && view.intro(bench))) || null : null;
}

/**
 * 外枠のボタンを長押しのボタンにする（試作の「注ぐ」「こぼす」「刺す」）。押している間 .pressing を付け、本編の要素へ
 * pointerdown を送り、離した時に pointerup を送る。live() は本編の要素か、直接操作した場合は離す関数を返す（押せなければ null）。
 */
function holdButton(button, live, keyClick) {
  let release = null, pointer = null;
  const start = (who) => {
    if (release) return;
    const target = live();
    if (!target) return;
    pointer = who;
    release = typeof target === "function" ? target : relayPress(target);
    button.classList.add("pressing");
  };
  const end = () => {
    if (!release) return;
    const done = release;
    release = null; pointer = null;
    button.classList.remove("pressing");
    done();
  };
  button.addEventListener("pointerdown", (event) => {
    if (event.button !== 0 || release) return;
    // 配合の±は短押しを click で数える。WebKit は指の pointerdown を取り消すと click も送らない。
    if (!keyClick || event.pointerType !== "touch") event.preventDefault();
    try { button.setPointerCapture(event.pointerId); } catch { /* 捕まえられない指でも、離した時の pointerup は届く */ }
    start(event.pointerId);
  });
  for (const type of ["pointerup", "pointercancel", "lostpointercapture"]) {
    button.addEventListener(type, (event) => { if (event.pointerId === pointer) end(); });
  }
  button.addEventListener("keydown", (event) => {
    if ((event.key === " " || event.key === "Enter") && !event.repeat) { event.preventDefault(); start("key"); }
  });
  button.addEventListener("keyup", (event) => {
    if ((event.key === " " || event.key === "Enter") && pointer === "key") {
      event.preventDefault();
      end();
      keyClick?.(); // 配合の±は本編の click が短押しを1回に数える
    }
  });
  button.addEventListener("blur", end);
  button.addEventListener("contextmenu", (event) => event.preventDefault());
  return { end };
}

/** 作業台が見えていて、今の工程に縦の画面があるか（vertical.js の evaluate が見る）。 */
export const craftOpen = () => !!viewFor(liveBench());

/**
 * お手本動画シート（craft/demo.js）が開いているか。シートは動画のネイティブ操作と背後の作業台との
 * 位置関係をそのまま保つ必要があるので、開いている間は作業台を写さず元の構図で見せる（vertical.js の native 場面 benchDemo）。
 */
export const benchDemoOpen = () => !!document.querySelector("#screen > .bench:not(.done) > .bench-demo-sheet");

export function createCraftScene(frame) {
  const bgHost = el("div.vtc-bg");
  const { wall: lighting, setGrade: setLighting } = createRankLighting();
  const pic = el("div.vtc-pic", { dataset: { test: "vt-craft-pic" } }, [bgHost, lighting]);
  const veil = el("i.vtc-veil", { "aria-hidden": "true" });
  const steps = el("ol.vtc-steps", { "aria-label": "工程", dataset: { test: "vt-craft-steps" } });
  const badge = createRankBadge(lighting);
  const rankBox = badge.box;
  const rank = el("div.vtc-rank", { hidden: true, role: "img", dataset: { test: "vt-craft-rank" } }, [
    rankBox,
  ]);
  // 雨の日の札（2026-12-11 オーナー・RNY02）: 雨の日の一台は、湿気で熱が入りにくい（蒸らしと吸い出しの温度の上がり方が遅い。
  // craft/steam-climate.js・conditions.js）。本編の作業台の数値はそのままで、縦の画面ではこの札で知らせる。雨でない日は出さない。
  // 出しっぱなしにせず、一台の始まりに数秒だけ（syncWeather）。蒸らし時間ではスミさんが「長めに蒸らせ」と言う（craft/timer.js）
  const weather = el("span.vtc-weather", { hidden: true, role: "img", "aria-label": "雨の日。湿気で熱が入りにくい", dataset: { test: "vt-craft-weather" } }, [
    el("span", { html: craftIcon(RAIN_ICON) }), el("b", { text: "雨" }), el("small", { text: "湿気で熱が入りにくい" }),
  ]);
  const thermo = createThermo(craftIcon);
  const drawGauge = createDrawGauge();
  const sayText = el("span.vtc-say-text");
  const bubble = el("span.vtc-say", [sayText]);
  const coachFace = el("img", { src: SUMI_FACE, alt: "", draggable: "false" });
  const coach = el("button.vtc-coach", { type: "button", "aria-label": "スミさんの一言", dataset: { test: "vt-craft-coach" } }, [
    coachFace, bubble,
  ]);
  const help = el("button.vtc-help", { type: "button", text: "?", "aria-label": "操作の説明", dataset: { test: "vt-craft-help" } });
  const ctrl = el("div.vtc-ctrl", { dataset: { test: "vt-craft-ctrl" } });
  const body = el("div.vtc-body", [el("div.vtc-telop", [coach, help]), ctrl]);
  // 本編の「?」の説明（工程の初回の「操作の説明」も同じ）を、スミさんの説明のスポットライトで見せる。最後の段の「やってみる」は本編の
  // 「説明を閉じて進む」へ中継する
  const liveGuide = () => bench?.craftGuide;
  // 「？」は既読の記録や初回の待機処理には触れず、今の画面にだけ重ねる。
  let review = null;
  function endReview() {
    if (!review) return;
    const { live, onPause } = review;
    review = null;
    live.open = false;
    if (result.hidden) body.inert = false;
    onPause?.(false);
  }
  const spotlight = createSpotlight({
    face: SUMI_FACE,
    onStep: step => view?.guideStep?.(step),
    pick: (target) => typeof target === "function" ? (view ? target(view) : null)
      : target === "pic" ? view?.pic : target === "ctrl" ? view?.ctrl : target === "thermo" ? thermo.root : target === "draw" ? drawGauge : view?.spots?.[target],
    onClose: () => {
      if (review) {
        const { returnFocus } = review;
        endReview();
        // 説明用に明るく見せたボタンを、次の入力より先に本来の可否へ戻す。
        view?.sync(panel, bench);
        if (returnFocus) help.focus({ preventScroll: true });
        return;
      }
      const live = liveGuide();
      const button = live?.querySelector?.('[data-test="bench-guide-close"]');
      if (button) relayTap(button);
      else if (live) live.open = false;
    },
  });
  // 工程の結果は下の段の代わりに出し、「次へ」で確定する
  const resultMark = el("b.vtc-result-mark"), resultTitle = el("b.vtc-result-title"), resultLines = el("div.vtc-result-lines");
  const resultScore = el("strong.vtc-result-score-value");
  const scoreBadge = el("span.vtc-result-score", { hidden: true }, [resultScore, el("small", { text: " / 100" })]);
  const resultStats = el("dl.vtc-result-stats", { hidden: true });
  const resultNext = el("button.vtc-cta.vtc-result-next", { type: "button", dataset: { test: "vt-craft-result-next" } });
  const result = el("div.vtc-result", { hidden: true, role: "dialog", "aria-label": "工程の結果", dataset: { test: "vt-craft-result" } }, [
    el("div.vtc-result-card", [el("div.vtc-result-head", [resultMark, resultTitle, scoreBadge]), resultStats, resultLines, resultNext]),
  ]);
  // 始まりの 3・2・1・GO!（本編の .countdown）を全工程共通の位置（下部中央・#6099）に写す
  const count = el("b.vtc-count", { hidden: true, "aria-live": "assertive", dataset: { test: "vt-craft-count" } });
  const comments = el("div.vtc-comments", { "aria-hidden": "true" });
  const mirroredComments = new Map();
  // 開幕ポスターの前面だけがスキップを受ける。下の説明や作業台にタップを渡さない。
  const skip = el("button.vtc-intro-skip", { type: "button", "aria-label": "シーシャメイク スタートをスキップ",
    dataset: { test: "vt-craft-intro-skip" } }, [el("span", { text: "SKIP  »" })]);
  // この場面はゲームの開始時に作る。絵（111KB）は、最初の台詞や地図に要る物の後に読む（#6012）
  const introHero = el("img.vtc-intro-hero", { alt: "", draggable: "false", fetchpriority: "low" });
  const loadIntroHero = () => { if (!introHero.src) introHero.src = IMG + "ui/vertical-craft/hajime-start.jpg"; };
  void lineQuiet().then(loadIntroHero);
  const intro = el("div.vtc-intro", { hidden: true, role: "group", "aria-label": "シーシャメイク スタート",
    dataset: { test: "vt-craft-intro" }, style: { "--duration": INTRO_MS + "ms" } }, [
    el("div.vtc-intro-title", { "aria-hidden": "true" }, [
      el("i.vtc-intro-paper"), el("i.vtc-intro-sun"), el("i.vtc-intro-streaks"),
      el("div.vtc-intro-cut", [introHero]),
      el("i.vtc-intro-smoke"),
      el("div.vtc-intro-type", [
        el("b.vtc-intro-kicker", { text: "SHISHA MAKE" }),
        el("strong.vtc-intro-word", [..."START"].map((ch, i) => el("span", { text: ch, style: { "--i": i } }))),
      ]),
      el("div.vtc-intro-sparks", [el("i"), el("i"), el("i"), el("i")]),
    ]),
    skip,
  ]);
  let introTimer = 0, introFrame = 0;
  const root = el("div.vtc", { dataset: { test: "vt-craft" } }, [pic, veil, steps, weather, rank, thermo.root, drawGauge, count, body, comments, result, spotlight.root, intro]);

  let bench = null, view = null, viewDef = null, panel = null, content = null;
  let rankGrade = "", countMotion;
  let stepSig = "", rankSig = "", countSig = "", coachText = null;
  let shownAside = null, asideUntil = 0;
  let shownResult, shownGuide;
  let servingArt, opponent = null, partCall = null;
  let backgroundLayer, backgroundObserver, backgroundDirty = true, ambientUrl;

  const kit = { relay: relayTap, hold: holdButton, icon: craftIcon, img: IMG, sync };

  const hideIntro = () => { cancelAnimationFrame(introFrame); clearTimeout(introTimer); intro.hidden = true; };
  // 水煙VSは、導入が去ったら間を置かずに最初のパートの見出しへ。
  const endIntro = () => { hideIntro(); partCall?.sync(viewDef?.id, false); };
  const armIntroTimeout = () => { clearTimeout(introTimer); introTimer = setTimeout(endIntro, INTRO_MS * 2); };
  skip.addEventListener("click", event => { event.stopPropagation(); endIntro(); });
  let weatherTimer = 0;
  const hideWeather = () => { clearTimeout(weatherTimer); weather.hidden = true; };
  weather.addEventListener("animationend", (event) => { if (event.animationName === "vtc-weather-flash") hideWeather(); });
  intro.addEventListener("animationstart", event => {
    if (intro.hidden) return;
    // 初回の描画に時間がかかっても、保険のタイマーが題字や打音を追い越さないようにする。
    if (event.target.matches(".vtc-intro-title")) armIntroTimeout();
    if (event.animationName === "vtc-intro-slice") SE.whoosh();
    const firstLetter = event.animationName === "vtc-intro-letter" && event.target.matches(".vtc-intro-word > :first-child");
    if (firstLetter || event.animationName === "vtc-intro-still") SE.introImpact();
  });
  intro.addEventListener("animationend", (event) => { if (event.target.matches(".vtc-intro-title") && ["vtc-intro-leave", "vtc-intro-still"].includes(event.animationName)) endIntro(); });
  // キーボードで「？」を押すときだけ、決定キーが同時にゲームに届かないようにする。
  help.addEventListener("keydown", event => {
    if (event.key === "Enter" || event.key === " ") event.stopPropagation();
  });
  spotlight.root.addEventListener("keydown", event => {
    if (!review) return;
    if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      spotlight.root.querySelector(".vtc-tut-go").click();
    } else if (event.key === "Tab") {
      event.preventDefault();
      const buttons = [...spotlight.root.querySelectorAll("button:not([hidden])")];
      (buttons.find(button => button !== document.activeElement) ?? buttons[0]).focus({ preventScroll: true });
    }
  });
  help.addEventListener("click", event => {
    const live = liveGuide(), cs = sessionAtBench(bench);
    if (!live || live.hidden || live.open || !cs || !viewDef || partCall?.busy || !intro.hidden || readingJudges()
      || !count.hidden || !result.hidden || panel.craftResult || ctrl.querySelector(".pressing")) return;
    review = { live, view: viewDef, lesson: cs.reviewLesson?.(), onPause: cs.onReview, returnFocus: event.detail === 0 };
    live.open = true;
    body.inert = true;
    review.onPause?.(true);
  });
  function foldCoach(quiet) {
    coach.classList.toggle("quiet", quiet);
    setAttr(coach, "aria-expanded", String(!quiet));
  }
  coach.addEventListener("click", () => foldCoach(!coach.classList.contains("quiet")));
  // 選択を始めたらすぐ通常の助言に戻す。炭の交換で葉が傷む警告などを隠さない。
  ctrl.addEventListener("click", () => { asideUntil = 0; }, true);
  resultNext.addEventListener("click", () => {
    panel?.craftResult?.confirm();
  });

  /** 工程の画面を差し替える（工程が替わった・本編の部品が作り直された時）。 */
  function mount(nextDef, nextPanel) {
    if (review) {
      endReview();
      spotlight.hide();
    }
    view?.leave?.();
    view?.pic.remove();
    viewDef = nextDef; panel = nextPanel;
    servingArt = nextDef === pullView ? prepareServing(sessionAtBench(bench)) : null;
    const cs = nextDef && sessionAtBench(bench);
    view = nextDef ? nextDef.create({ ...kit, cs }) : null;
    // 水煙VSのフリー対戦では、配合中だけ作り手の札をひとことに添える。
    const label = nextDef === mixView && cs?.lessonCoach?.mixLabel;
    if (label || bubble.childElementCount > 1) bubble.replaceChildren(...(label ? [label, sayText] : [sayText]));
    root.dataset.step = nextDef?.id || "";
    foldCoach(false);
    coachText = null;
    if (view) pic.append(view.pic);
    ctrl.replaceChildren(...(view ? [view.ctrl] : []));
  }

  /** 工程の並び。水入れを独立させるのは縦画面だけ。 */
  function syncSteps() {
    const progress = bench.craftProgress;
    if (!progress) return;
    const phases = progress.phases.map(({ id, label, icon }, i) => ({
      id, label, icon, state: i === progress.active ? "now" : i < progress.active ? "done" : "",
    }));
    if (progress.water) {
      const packing = phases.find(phase => phase.id === "pack");
      const waterNow = viewDef?.id === "water";
      const waterDone = packing?.state === "done" || packing?.state === "now" && panel.dataset.step !== "setup";
      phases.unshift({ id: "water", state: waterNow ? "now" : waterDone ? "done" : "" });
      if (waterNow && packing) packing.state = "";
    }
    // パッキングには配合・詰め・穴あけが含まれる。工程の番号を進めずに手元の作業名を出す。
    const at = phases.findIndex(phase => phase.state === "now");
    const detail = phases[at]?.id === "water" ? "" : progress.detail;
    const sig = phases.map(({ id, state }) => `${id}:${state}`).join(",") + "|" + detail;
    if (sig === stepSig) return;
    stepSig = sig;
    const first = Math.max(0, Math.min(at - 1, phases.length - 3));
    steps.style.setProperty("--phases", phases.length);
    steps.style.setProperty("--reached", Math.max(0, at + 1));
    steps.replaceChildren(...phases.map(({ label, icon: paths, id, state }, i) => {
      const current = state === "now";
      const name = current && detail || label || "水入れ";
      const icon = current && STEP_ICONS[panel.dataset.step] ? panel.dataset.step : id;
      const item = el("li", { dataset: { step: id }, "aria-label": name,
        html: STEP_ICONS[icon] ? craftIcon(STEP_ICONS[icon]) : craftIcon(paths || "", "0 0 36 36"),
      });
      item.className = state;
      if (current) {
        item.setAttribute("aria-current", "step");
        item.append(el("b", { text: name }));
      }
      if (i < first || i >= first + 3) item.hidden = true;
      return item;
    }));
  }

  let rankFillPrev = null;
  /** ランクの字を本編の帯と同じだけ染め、増減・被弾に応じて光らせる。 */
  function syncRankFill(grade) {
    const meter = bench.craftRank;
    const fill = meter?.fill ?? 0;
    const value = grade === "SSS" ? "1" : String(fill);
    if (rankBox.style.getPropertyValue("--rank-fill") !== value) rankBox.style.setProperty("--rank-fill", value);
    if (rankBox.dataset.fill !== value) rankBox.dataset.fill = value;
    const debt = meter?.debt || 0;
    const signed = fill - debt;
    const { step, gain, loss, hit, drawing, drawDelta } = meter || {};
    const previous = rankFillPrev;
    rankFillPrev = meter?.fill != null ? { meter, step, grade, signed, gain, loss, hit, drawDelta } : null;
    // 工程の切り替えによるリセットと、吸っている途中の小刻みな更新には反応しない。
    if (!rankFillPrev || !grade || !previous || previous.meter !== meter || previous.step !== step) return false;
    if (drawing || !rankMotionAllowed()) return false;
    // 吸い終わった瞬間だけ、一口ぶんの変化をまとめて見せる。
    const ended = drawDelta !== undefined && previous.drawDelta !== drawDelta;
    const delta = ended ? Number(drawDelta) / 100 : signed - previous.signed;
    // 一度に帯の18%以上が入った昇格には飛び級と同じ重みを付ける。
    const burst = delta >= .18 && hit === previous.hit;
    if (previous.grade !== grade) return !!previous.grade && burst;
    if (grade !== "SSS" && (burst || delta <= -.025 || gain !== previous.gain || loss !== previous.loss)) {
      badge.flow(signed - delta, signed, burst);
      if (burst) SE.rankImpact("surge");
    }
    if (hit !== previous.hit) hitCraftRank(rank, [rankBox]);
  }

  /** 制作ランク。ランク対象の一台で未計測なら空けておく。 */
  function syncRank() {
    const live = bench.craftRank;
    const visible = !!live && !live.hidden;
    const grade = GRADES.includes(live?.grade) ? live.grade : "";
    const largeGain = syncRankFill(grade);
    const sig = `${visible}|${grade}`;
    if (sig === rankSig) return;
    const wasVisible = !!rankSig && !rank.hidden;
    rankSig = sig;
    rank.hidden = !visible;
    lighting.hidden = !visible || !grade;
    setLighting(grade);
    setData(root, "rank", visible ? grade : "");
    root.classList.toggle("vtc-rank-ss", grade.startsWith("SS"));

    if (grade !== rankGrade || visible !== wasVisible) {
      const moving = grade && visible && wasVisible && rankMotionAllowed();
      const change = !moving ? 0 : !rankGrade ? 1 : GRADES.indexOf(grade) - GRADES.indexOf(rankGrade);
      const leap = change > 1 || (change === 1 && largeGain);
      if (visible && grade) SE.prepareRankImpacts();
      badge.setGrade(grade, change, leap);
      if (change < 0) SE.rankImpact("fall");
      if (leap) SE.rankImpact("leap");
      rankGrade = grade;
    }
    if (!live) return;
    const label = live.title;
    setAttr(rank, "aria-label", label);
  }

  /**
   * 本編の「?」の説明（工程の初回の「操作の説明」も）を、スミさんの説明のスポットライトで見せる。開いている間は上に重ねて、
   * 最後の段の「やってみる」まで工程の操作を止める（本編も同じ間は操作を止めている）。説明の文が替わったら、はじめの段から。
   */
  function syncGuide() {
    const live = liveGuide();
    if (review && (review.live !== live || !live.open || live.hidden || review.view !== viewDef || !result.hidden)) endReview();
    setFlag(help, "hidden", !live || live.hidden || !result.hidden);
    setFlag(help, "disabled", !count.hidden || !!partCall?.busy);
    if (!live?.open || live.hidden || !viewDef || partCall?.busy) { spotlight.hide(); return; }
    const source = review?.lesson ?? sessionAtBench(bench);
    // 本編の通常時も水・炭・配置選びは初回と同じ箇所を指す。配合の課題やタイマー、刺し始めた後の説明は現在のものを使う。
    const explain = review && !source?.lessonHelp && (viewDef === waterView || viewDef === heatView
      || viewDef === holesView && panel.craftStep?.phase === "choose");
    const lessonId = explain && viewDef === waterView && lightDrawLesson(source) ? "lightWater" : viewDef.id;
    const tip = explain ? { text: TUTORIAL_STEP_HELP[lessonId].detail, extras: [] } : live.querySelector?.(".bench-guide-tip") ?? live;
    const guide = readGuide(tip, bench.dataset.mode || "");
    const previous = shownGuide?.guide;
    if (spotlight.showing && shownGuide?.id === viewDef.id && guide.text === previous.text && guide.extras.length === previous.extras.length
      && guide.extras.every(({ label, say }, i) => label === previous.extras[i].label && say === previous.extras[i].say)) {
      spotlight.place();
      return;
    }
    shownGuide = { id: viewDef.id, guide };
    // 水入れと機材は setup、時間設定と弾幕は steam を共有する。個別の案内を優先。
    const steps = (review && currentInstructions(panel.craftStep, bench.dataset.mode === "tutorial"))
      ?? (source?.lessonHelp?.[viewDef.id] ?? source?.lessonHelp?.[viewDef.step])?.steps ?? tutorialSteps(viewDef, guide);
    const pages = review ? steps.map(step => {
      const page = { ...step, skippable: true, startLabel: "閉じる" };
      if (viewDef === holesView && panel.craftStep?.phase === "choose" && step.target === "poke") {
        // 配置選びではまだ「刺す」がない。「決定」を指し、続きの操作だと分かるようにする。
        page.target = "start";
        page.label ??= "「決定」で穴あけ開始";
      }
      return page;
    }) : steps;
    spotlight.open(shownGuide, pages, source?.lessonCoach ?? { name: "スミさん", face: SUMI_FACE });
  }

  function clearResult() {
    delete root.dataset.result;
    delete root.dataset.verdict;
    body.inert = false;
    result.querySelector(".vtc-serve")?.remove();
  }

  /**
   * 工程の結果。題・評価の印・まとめ（無ければ詳しい行の先頭）と、次へ進むボタン。
   * 提供だけは完成品を画面いっぱいに見せる（data-result）。ほかの工程は、作っていた絵と道具・盤を残したまま、空いた所に重ねる（data-verdict）。
   */
  function syncResult() {
    const card = panel?.craftResult;
    view?.showResult?.(card?.report);
    if (!card) {
      if (!result.hidden) {
        result.hidden = true;
        shownResult = null;
        clearResult();
      }
      return;
    }
    const { report, summary, title, mark, button: next, disabled, precision } = card;
    const lines = report ? [report.note, precision].filter(Boolean)
      : card.brief ? [...card.brief] : summary.length ? summary.filter(Boolean) : card.lines.map(line => typeof line === "string" ? line : textOf(line)).filter(Boolean).slice(0, 3);
    const cs = sessionAtBench(bench);
    const momentum = momentumNote(cs, panel.dataset.step);
    if (momentum) lines.push(momentum);
    if (viewDef?.id === "pull" || viewDef?.id === "care") {
      const aroma = cs && bowlAromaBonus(cs);
      if (aroma >= .05) {
        const delicate = equipSpecOf(cs.equip.bowl)?.aroma === "delicate";
        lines.push(delicate
          ? `低めの温度で葉の香りが${aroma >= 2 ? "大きく" : "少し"}開いた`
          : `最初の調整まで香りが${aroma >= 2 ? "しっかり" : "少し"}残った`);
      }
    }
    const evaluation = mark?.mark || "";
    setFlag(result, "hidden", false);
    // 結果だけ先に同期する経路（panel.onCraftResult）でも、直前の「？」を残さない。
    setFlag(help, "hidden", true);
    endReview();
    if (shownResult?.card === card && title === shownResult.title && evaluation === shownResult.evaluation && next === shownResult.next
      && disabled === shownResult.disabled && lines.length === shownResult.lines.length && lines.every((line, i) => line === shownResult.lines[i])) return;
    if (shownResult?.card !== card) {
      thermo.sync(view?.thermo?.(bench) || null); // 調整の道のり（調整前 → 今）を温度計に描く
      result.querySelector(".vtc-serve")?.remove();
      // 失敗時にも pullDone が立つ。調整中や失敗の結果には完成演出を重ねない。
      if (servingArt && cs?.pullDone && cs.pull && !cs.failed && !cs.pull.failed) {
        result.prepend(servingScene(cs, servingArt, title === "提供"));
      }
      const served = !!result.querySelector(".vtc-serve");
      delete root.dataset[served ? "verdict" : "result"];
      setData(root, served ? "result" : "verdict", "on");
      body.inert = true;
    }
    shownResult = { card, title, evaluation, next, disabled, lines };
    setData(result, "step", panel.dataset.step || "");
    result.toggleAttribute("data-failed", !!cs?.failed);
    const scored = !!report;
    if (scored) {
      result.dataset.report = panel.dataset.step;
      resultScore.textContent = report.score;
      const spots = view.resultSpots?.(report.items.length);
      resultStats.replaceChildren(...report.items.map(([label, value, note], i) => el("div", {
        style: spots ? { "--x": `${spots[i][0] * 100}%`, "--y": `${spots[i][1] * 100}%` } : {},
      }, [el("dt", { text: label }), el("dd", { text: value }), note ? el("small", { text: note }) : null])));
    } else {
      delete result.dataset.report;
      resultStats.replaceChildren();
    }
    scoreBadge.hidden = resultStats.hidden = !scored;
    resultTitle.textContent = title;
    resultMark.textContent = evaluation;
    resultMark.hidden = scored || !mark;
    resultMark.dataset.tone = mark?.tone || "";
    if (mark) resultMark.setAttribute("aria-label", mark.label || ""); else resultMark.removeAttribute("aria-label");
    resultLines.replaceChildren(...lines.map((text) => el((report && text === precision) || text === momentum ? "p.vtc-precision" : "p", { text })));
    resultNext.textContent = next || "次へ";
    resultNext.disabled = disabled;
    fitResult();
  }
  // 結果の札の高さは行数で変わる。道具を札の上へ逃がす工程（調整の炭入れ）が使う。
  const fitResult = () => root.style.setProperty("--result-h", result.offsetHeight + "px");

  /** 始まりの数え。時間とスキップの判定は本編の countdown を使う。 */
  function syncCount() {
    const text = bench.craftCountdown || "";
    if (text === countSig) return;
    countSig = text;
    count.hidden = !text;
    count.textContent = text;
    count.classList.toggle("go", /GO/.test(text));
    countMotion?.cancel();
    // 位置決めの translate(-50%, -50%) を保ったまま拡大する（CSS の .vtc-count が中央基準）
    if (text) countMotion = count.animate([{ transform: "translate(-50%, -50%) scale(1.6)", opacity: 0 }, { transform: "translate(-50%, -50%) scale(1)", opacity: 1 }],
      { duration: 450, easing: "cubic-bezier(0.16, 1, 0.3, 1)" });
  }

  // 抽選・行・表示期限は大会中継側が持つ。同じコメントを同期のたびに先頭から流さない。
  function syncComments() {
    const live = bench?.querySelector(".bc-lane");
    for (const [source, copy] of mirroredComments) {
      if (!live || source.parentNode !== live) {
        copy.remove();
        mirroredComments.delete(source);
      }
    }
    for (const source of live?.children || []) {
      if (mirroredComments.has(source)) continue;
      const copy = source.cloneNode(true);
      mirroredComments.set(source, copy);
      comments.append(copy);
    }
  }

  /** 作業台に初めて縦の作る場面を写した時に一度だけ、導入を流す（読み込みの画面が消えて作業台が見えてから）。 */
  function syncIntro() {
    if (panel?.dataset.step === "care") { if (!intro.hidden) hideIntro(); return; }
    const cs = bench && sessionAtBench(bench);
    // 単独の工程で、すでに制限時間のカウントが出ている時はそちらを優先する。
    if (!cs || panel?.dataset.lightBriefing === "true") return;
    if (!count.hidden || !result.hidden) { introducedSessions.add(cs); if (!intro.hidden) hideIntro(); return; }
    if (introducedSessions.has(cs)) return;
    introducedSessions.add(cs);
    hideIntro();
    // 一台勝負では選んだ人のポスターを使い、次のセッションには持ち越さない。
    const cut = intro.querySelector(".vtc-intro-cut");
    if (!cs.introPortrait) loadIntroHero();
    if (cut.firstElementChild !== (cs.introPortrait ?? introHero)) cut.replaceChildren(cs.introPortrait ?? introHero);
    void intro.offsetWidth; // 前の一台の導入が残っていても、動きを頭から
    intro.hidden = false;
    introFrame = requestAnimationFrame(armIntroTimeout);
  }

  function syncBackground() {
    if (backgroundObserver.takeRecords().length) backgroundDirty = true;
    if (!backgroundDirty) return;
    const source = liveBackground();
    // フェード中は DOM に変化がなくても、見えている層が変わる。
    backgroundDirty = !source || source !== backgroundLayer?.firstElementChild || source.nextElementSibling !== null
      || !source.classList.contains("show") || !!source.style.opacity || source.matches(".cold-open, .tonari-opening");
    const url = mirrorBackground(bgHost, { focusX: 30, focusY: 50 }, source);
    if (url !== ambientUrl) { ambientUrl = url; frame.setAmbient(url); }
  }

  /**
   * 雨の札を、一台につき一度だけ少し出す。導入の題が去り、説明のスポットライトも閉じてから（調整だけの一台は導入が無いのでそのまま）。
   * 雨でない一台では出さない。
   */
  function syncWeather() {
    const cs = sessionAtBench(bench);
    if (!cs?.environment?.rainy) { if (!weather.hidden) hideWeather(); return; }
    if (rainNoticed.has(cs) || !intro.hidden || !spotlight.root.hidden) return;
    if (!introducedSessions.has(cs) && panel?.dataset.step !== "care") return;
    rainNoticed.add(cs);
    clearTimeout(weatherTimer);
    weather.hidden = true;
    void weather.offsetWidth; // 前の一台の札が残っていても、動きを頭から
    weather.hidden = false;
    weatherTimer = setTimeout(hideWeather, WEATHER_MS * 2);
  }

  function fitCoach() {
    if (sessionAtBench(bench)?.practiceKind === "versus") {
      // 短い案内は改行を保ち、折り返しは次の描画に任せる。棚を取り付けた直後に幅を測り直さない。
      showSpeechLines(sayText, coachText ? [coachText] : [], bench.dataset.mode === "tutorial");
      return;
    }
    // 配合の吹き出しは文の長さに縮む。折る位置は、広げた幅で測ってから決める。
    coach.classList.add("measuring");
    if (!coachText) sayText.replaceChildren();
    // 炭の質問の下は一行分。短い反応には、画面の幅が変わる途中の改行を残さない。
    else if (viewDef === careView && coachFace.getAttribute("src") !== SUMI_FACE) sayText.textContent = coachText;
    else if (sayText.clientWidth) showSpeechLines(sayText, paginateForBox(coachText, sayText), bench?.dataset.mode === "tutorial");
    coach.classList.remove("measuring");
  }
  function syncCoach() {
    const cs = sessionAtBench(bench);
    const rival = cs?.practiceKind === "rival_battle" && cs.rivalAside;
    // 一台勝負の相手は確定直後だけ。調整では、お客さん・審査員が入った時に一声かける（care.js の aside）。
    const aside = rival && rival.step === viewDef.id && (viewDef === packView || (viewDef === careView && cs.careRound === 1 && view.fresh?.()))
      ? rival : view.aside?.();
    let speaker = null;
    // 素材待ちや初回説明の時間は、一言を読む時間に含めない。
    if (aside && intro.hidden && spotlight.root.hidden && result.hidden && !bench.inert) {
      const now = performance.now();
      if (shownAside !== aside) {
        shownAside = aside;
        asideUntil = now + 3200;
      }
      if (now < asideUntil) speaker = aside;
    }
    speaker ??= cs?.lessonCoach;
    const say = speaker?.text ?? speaker?.hint?.(cs?.lessonHelp?.[viewDef.id] ? viewDef.id : viewDef.step, panel.craftStep) ?? view.coach(bench);
    if (say === coachText) return;
    // 詰め方と穴を刺す間は、初回説明の後も普段の一言を顔に畳み、実際の課題だけを開く。配合は、決めるのに足りない分を一言で出す（AIU32）。
    // 同じ台詞の間は顔を押した時の開閉を維持する。
    coach.hidden = (viewDef === mixView || viewDef === packView) && !say?.trim();
    const quiet = !speaker && (
      (viewDef === packView && !panel.craftStep?.coach) ||
      (viewDef === holesView && panel.craftStep?.phase === "punch" && cs?.mode !== "tutorial" && !cs?.orderDraw)
    );
    foldCoach(coach.hidden || quiet);
    setAttr(coachFace, "src", speaker?.face || SUMI_FACE);
    const maker = viewDef === mixView && speaker?.mixLabel?.getAttribute("aria-label");
    setAttr(coach, "aria-label", speaker ? `${maker || speaker.name + "の一言"}　${say}` : "スミさんの一言");
    coachText = say;
    fitCoach();
  }
  /** 水煙VSの一台だけが持つ部品（versus/opponent.js・part-call.js）。一台が替わった時に差し替える。 */
  function adopt(current, next = null) {
    if (next === current) return current;
    current?.root.remove();
    if (next) count.before(next.root);
    return next;
  }
  /** 審査員データを開いている間（versus/judge-data.js）。見出しと一言は、裏で済ませず閉じてから出す。 */
  const readingJudges = () => bench.dataset.versusPaused === "true";
  // 上段の審査員ボタンと相手のコメント欄。説明と結果の札より奥に置く。
  function syncOpponent() {
    opponent = adopt(opponent, sessionAtBench(bench)?.opponent);
    opponent?.sync({ step: viewDef.id, grade: rankGrade, hits: bench.craftRank?.hit,
      quiet: !intro.hidden || partCall?.busy || !spotlight.root.hidden || !count.hidden || !result.hidden || bench.inert || readingJudges() });
  }
  // パートが変わった時の見出し。始まりの演出が去ってから出し、数えは見出しが去るまで待たせる。
  function syncPartCall() {
    partCall = adopt(partCall, sessionAtBench(bench)?.partCall);
    if (!partCall) return;
    partCall.onLeave = () => { if (root.isConnected) sync(); }; // 見出しが消えてから説明と相手の一言を出す
    partCall.sync(viewDef.id, !intro.hidden || readingJudges());
    // 工程が替わる一瞬は縦の画面が外れる。数えはその間に始まるので、外れても残しておく。
    const { over } = partCall, live = bench;
    live.beforeCraftCount ??= () => over(live);
  }
  // カウントの終了・結果・ランクは、次の定期描画を待つと最初の入力が先に届く。
  function disconnectBench() {
    if (bench?.onCraftCount === syncCount) delete bench.onCraftCount;
    if (bench?.onCraftRank === syncRank) delete bench.onCraftRank;
    if (panel?.onCraftResult === syncResult) delete panel.onCraftResult;
  }
  function sync() {
    const nextBench = liveBench();
    if (bench !== nextBench) {
      disconnectBench();
      rankGrade = rankSig = "";
      rankFillPrev = null;
      badge.stop();
    }
    bench = nextBench;
    const nextDef = viewFor(bench);
    const nextPanel = bench?.querySelector(".bench-panel") || null;
    const session = sessionAtBench(bench);
    // 本編の工程の部品を作り直した時（やり直し・同じ工程の2回目）も、外枠の画面を作り直す
    const nextContent = nextPanel?.craftStep || nextPanel?.firstElementChild || null;
    // VSの背景は店内の一枚を通して使う。素材が変わった時は背景の監視で拾う。
    if (nextDef !== viewDef && session?.practiceKind !== "versus") backgroundDirty = true;
    if (nextDef !== viewDef || nextPanel !== panel || (nextContent !== content && !nextDef?.persist)) mount(nextDef, nextPanel);
    if (nextDef) syncBackground();
    syncComments();
    content = nextContent;
    if (!bench || !view) return;
    bench.onCraftCount = syncCount;
    bench.onCraftRank = syncRank;
    panel.onCraftResult = syncResult;
    if (!session?.partCall) syncSteps(); // VSの工程は切り替え時の帯だけに描く。
    syncRank();
    view.sync(panel, bench);
    setData(drawGauge, "order", session?.orderDraw || "");
    thermo.sync(view.thermo?.(bench) || null);
    const draw = panel.drawGauge;
    const source = draw ? null : bench.querySelector(".draw-feel-gauge");
    const hideDraw = !draw && (viewDef === waterView || !source || source.hidden);
    if (drawGauge.hidden !== hideDraw) drawGauge.hidden = hideDraw;
    if (draw) updateDrawGauge(drawGauge, draw.current, draw.forecast);
    else if (!hideDraw) {
      const { current, forecast } = source.dataset;
      updateDrawGauge(drawGauge, current ? Number(current) : null, forecast ? Number(forecast) : null);
    }
    syncWantRow(drawGauge, session);
    syncCount();
    syncResult();
    syncIntro();
    syncPartCall();
    syncGuide();
    syncCoach();
    syncOpponent();
    syncWeather();
  }

  return {
    name: "craft",
    layout: "full", // 下画面（十字キーと丸ボタン）を出さず、工程ごとの操作を画面いっぱいの中に置く
    enter() {
      frame.over.append(root);
      frame.over.hidden = false;
      frame.setHud("none");
      frame.setAccent("#ffc978");
      rankGrade = "";
      rankFillPrev = null;
      stepSig = rankSig = countSig = ""; coachText = null;
      shownResult = shownGuide = null;
      spotlight.hide();
      result.hidden = true; clearResult();
      count.hidden = true;
      backgroundLayer = document.getElementById("bg");
      backgroundDirty = true;
      ambientUrl = null;
      backgroundObserver = new MutationObserver(() => { backgroundDirty = true; });
      if (backgroundLayer) backgroundObserver.observe(backgroundLayer, { subtree: true, childList: true, attributes: true });
      backgroundObserver.observe(document.body, { attributeFilter: ["data-weather", "data-weather-sky"] });
      sync();
    },
    leave() { endReview(); disconnectBench(); hideIntro(); hideWeather(); backgroundObserver.disconnect(); badge.stop(); countMotion?.cancel(); spotlight.hide(); mount(null, null); content = null; bench = null; syncComments(); delete bgHost.dataset.sig; },
    sync,
    relayout() {
      backgroundDirty = true;
      if (sessionAtBench(bench)?.practiceKind !== "versus") fitCoach();
      if (!result.hidden) fitResult();
      spotlight.relayout();
    },
    dir() {}, a() { if (!intro.hidden) hideIntro(); }, chip() {}, tap() {},
  };
}
