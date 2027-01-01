// 縦画面の作る場面: 水入れ（試作の water・VPL36・VPL46・VPL81・VPL92・VPL101・VPL111〜VPL113・VPL119）。
// 上の絵＝流し台と蛇口の下で、口の開いたボトルをまっすぐ満たす（水面は画面に水平で揺れ、蛇口から水が落ちる）。固定の黄色い点線が適量の下限と上限を示す。
// ボトルの右＝吸い感の目盛り（#4916）。軽い・普通・重いの上下の境界線で不足・過量を示す。注文がある時は該当する段に枠を付ける。
// 下＝同じ大きさの丸いボタンを1段に「こぼす」（左）・「注ぐ」（真ん中）・「決定」（右）。こぼす・注ぐは押している間だけ水が動く。
// 縦だけの時は stepWater の水量・注ぎ方・一言を直接受け取り、長押しと決定も同じ処理へ渡す（#5702）。
// 旧経路では元のメーターと操作ボタンを使う。
// 目安の線の高さは本編の値（craft/water.js の WATER の各境界）。ボトルの形・水面の揺れ・水流は試作の絵の動き（見た目だけ）。
// 説明の間（チュートリアルの初回の説明は本編が部品を出す前、「？」は本編が作業台を止めている）は、説明が指すボタンを押せる形で見せる
// （押しても本編へは届かない）。説明のスポットライト（craft/tutorial.js・VPN32）は、ボトル→目安の線→注ぐ・こぼす→決定の順に明るく抜く。
import { imgFileUrl } from "../../../core/img-file.js";
import { el } from "../../../core/util.js";
import { WATER, waterDrawFeel, waterDrawScale } from "../../../craft/water.js";
import { TUTORIAL_STEP_HELP, WATER_LESSON_LINES } from "../../../craft/bench-ui.js";
import { sessionAtBench } from "../../../craft/session.js";
import { rigPerformance } from "../../../craft/rig-performance.js";
import { rigFinishSkin, rigModelName } from "./rig-model.js";
import { waterReflections } from "./water-reflections.js";
import { bottleLiquid, spillStream } from "./water-tilt.js";
import { waterBottle, waterBottleFinish } from "./water-bottle.js";
import { drawImpact, drawTargets, drawWantsOf, wantMarks, waterAdvice } from "./draw-wants.js";
import { speech } from "./tutorial.js";

// 内側の左右の壁（高さ y での x）。水面の波を壁で跳ね返すのに使う
function bottleWalls(inner) {
  const pts = inner.slice(1, -1).split(" L").map((p) => p.split(" ").map(Number)), n = pts.length / 2;
  const left = pts.slice(0, n), right = pts.slice(n).reverse();
  const at = (side, y) => { let i = 1; while (i < n - 1 && side[i][1] < y) i++; const [x0, y0] = side[i - 1], [x1, y1] = side[i]; return x0 + (x1 - x0) * Math.max(0, Math.min(1, (y - y0) / (y1 - y0))); };
  return (y) => [at(left, y), at(right, y)];
}
// 流し台の絵（1152×1010）の吐水口の中心は (573,168)。水流と絵を同じ座標に固定する。
const w = 540, h = 800;
const FAUCET = { nx: w / 2, ny: -24 };
const sinkScale = 2.226 * w / 1152;
const sinkStyle = {
  "--sink-left": (FAUCET.nx - 573 * sinkScale) / w * 100 + "%",
  "--sink-top": (FAUCET.ny - 168 * sinkScale) / h * 100 + "%",
  "--sink-width": 1152 * sinkScale / w * 100 + "%",
  "--sink-bottom": (FAUCET.ny + (1010 - 168) * sinkScale) / h * 100 + "%",
};
// ボタンの白い図形（試作の TOOL_SVG.pour・drain。ボタンいっぱいの 100×100）
const BOTTLE_PATH = "M41 53C41 59 21 64 19 78C18 88 26 96 50 96C74 96 82 88 81 78C79 64 59 59 59 53";
const BOTTLE_ICON = `<rect x="38" y="44" width="24" height="9" rx="2"/><path class="vtc-gl-glass" d="${BOTTLE_PATH}"/>`;
const BOTTLE_WATER = `<path d="M21.5 76H78.5C79.5 85 73 92.5 50 92.5C27 92.5 20.5 85 21.5 76Z"/><path class="vtc-gl-glass thin" d="M29 65.5C26.5 68.5 25 71.5 24.5 74.5"/>`;
const POUR_SVG = `<svg class="vtc-tool vtc-tool-pour" viewBox="0 0 100 100" aria-hidden="true">
  <path class="vtc-gl-pipe" d="M18 8H40Q50 8 50 17V18"/><rect x="43.5" y="17" width="13" height="7" rx="2"/>
  <g class="vtc-gl-drops"><circle cx="50" cy="30.5" r="2.6"/><circle cx="50" cy="37.5" r="2.9"/></g>${BOTTLE_ICON}${BOTTLE_WATER}</svg>`;
const DRAIN_SVG = `<svg class="vtc-tool vtc-tool-drain" viewBox="0 0 100 100" aria-hidden="true"><g transform="translate(100 0) scale(-1 1)"><defs><clipPath id="vtc-drain-in"><path transform="translate(58 56) rotate(-40) translate(-50 -75)" d="${BOTTLE_PATH}Z"/></clipPath></defs>
  <rect x="0" y="60" width="100" height="40" clip-path="url(#vtc-drain-in)"/><g transform="translate(58 56) rotate(-40) translate(-50 -75)">${BOTTLE_ICON}</g>
  <g class="vtc-gl-drop"><path d="M25 46C25 46 19.5 53.5 19.5 56.5A5.5 5.5 0 0 0 30.5 56.5C30.5 53.5 25 46 25 46Z"/><path d="M22 66C22 66 17.5 71.5 17.5 74A4.5 4.5 0 0 0 26.5 74C26.5 71.5 22 66 22 66Z"/></g></g></svg>`;
// 押していない間の減衰（既定は slope 1.5・波 1.7 で、水面の傾きが 6〜7 秒ゆれ続けた）。slope はバネ 46（臨界減衰 ≒13.6）に対し 10 で、約 0.6 秒で平らに戻る。
const SETTLE_SLOPE_DAMP = 10, SETTLE_WAVE_DAMP = 7;
const LIVE = { pour: '[data-test="water-pour"]', drain: '[data-test="water-drain"]', ok: '[data-test="water-confirm"]' };
let uid = 0;
// 本編の説明（チュートリアルの初回と「？」。TUTORIAL_STEP_HELP.water）。この文の時は段を分けて、指す所を決める
const WATER_HELP = speech(TUTORIAL_STEP_HELP.water.detail);
// ほかの文（チュートリアル以外の「？」の本文と、本編が足す補足）は、話している部品を指す。決定を指す段は最後に回す
const AIM = [[/目安|線/, "band"], [/長押し|押して|注|こぼ|離す/, "hold"], [/決め|進む/, "ok"]];
const aimOf = (say) => AIM.find(([pattern]) => pattern.test(say))?.[1] || "bottle";
// 吸い感の3段を水量の多い方から並べる。
const SCALE_BANDS = [["high", "重い"], ["ideal", "普通"], ["low", "軽い"]];
// 適量の範囲を外れたときの補足。
const OUTSIDE_TEXT = { none: "ステムに届かない", low: "水が少ない", high: "水が多い" };

export const waterView = {
  id: "water",
  step: "setup", // 本編は機材と水入れを同じ setup の工程で出す（水入れの部品があるかで見分ける）
  match: (panel) => !!panel.querySelector('[data-test="water-step"]'),
  // チュートリアルは、水入れの部品を出す前に初回の説明を開く（機材の初回の説明とは作業台の見出しで見分ける）
  intro: (bench) => bench.craftTitle === "水入れ",
  // 説明のスポットライトの段（craft/tutorial.js）。本編の説明の文を段に分け、ボトル・目安の線・注ぐとこぼす・決定を順に指す
  tutorial: ({ text, lines, extras }) => {
    if (text === speech(TUTORIAL_STEP_HELP.lightWater.detail)) {
      return [{ target: "waterStart", label: "右上は一台の途中評価 時間とこぼした量で減点", say: text, startLabel: "注水スタート" }];
    }
    if (text === WATER_HELP) {
      const targets = ["bottle", "band", "hold", "hold", "suction"];
      return WATER_LESSON_LINES.map((say, i) => ({ target: targets[i], say }));
    }
    const steps = [...lines.map((say) => ({ say })), ...extras].map((line) => ({ ...line, target: aimOf(line.say) }));
    return [...steps.filter((step) => step.target !== "ok"), ...steps.filter((step) => step.target === "ok")];
  },
  create({ hold, relay, cs, sync, onFlow }) {
    // 未所持やレッスンでも公式台の Blender 素材を使う。所持・採点には影響させない。
    const model = rigModelName(cs) || "pro";
    const shape = waterBottle(model);
    const finish = rigFinishSkin(cs);
    const skin = finish?.moonlight && model !== "tabletop" ? finish : null;
    const src = imgFileUrl(`ui/served/water_${model}.webp`);
    const { upright: waterY, pose } = bottleLiquid(shape);
    const id = `vtcw${++uid}`, { inner, pivot: [px, py] } = shape;
    const walls = bottleWalls(inner);
    const spill = spillStream(y => walls(y)[1] + 20);
    // 同じ座標で判定の目安・水面・試遊版の波紋を描く。ボトルだけを回し、水面は水平を保つ。
    const tiltPoint = (x, y, angle, scale = 1, shift = 0) => {
      const a = angle * Math.PI / 180, dx = x - px, dy = y - py;
      return [px - shift + scale * (dx * Math.cos(a) - dy * Math.sin(a)), py + scale * (dx * Math.sin(a) + dy * Math.cos(a))];
    };
    const faucet = imgFileUrl("ui/vertical-craft/ui-sink-faucet.webp");
    // 本編とVSで同じガラス・金属の仕上げを使う。色つきの台は固有の色を残す。
    const finishStyle = {
      ...sinkStyle,
      "--glass-tone": model === "pro" ? `url(#${id}-pro)` : "brightness(1.04) saturate(1.05)",
      "--sink-tone": `url(#${id}-sink)`,
    };
    const bottle = el("div.vtc-bottle", { style: finishStyle, html: `<img class="vtc-sink" src="${faucet}" alt="" draggable="false">
      <svg class="vtc-bottle-svg" viewBox="0 0 ${w} ${h}" aria-hidden="true"><defs>
        <filter id="${id}-pro" color-interpolation-filters="sRGB" x="0" y="0" width="100%" height="100%">
          <feColorMatrix type="matrix" values=".685 .358 -.196 0 .246  .091 .686 .168 0 .121  -.805 .229 1.289 0 .363  0 0 0 1 0"/>
        </filter>
        <filter id="${id}-sink" color-interpolation-filters="sRGB" x="0" y="0" width="100%" height="100%">
          <feColorMatrix type="matrix" values="1.084 -.119 .032 0 .029  .105 .95 -.011 0 -.035  -.080 .185 .777 0 .089  0 0 0 1 0"/>
        </filter>
        <clipPath id="${id}"><path class="vtc-w-clip" d="${inner}"/></clipPath>
        <linearGradient id="${id}g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#d5dfe0"/><stop offset="0.2" stop-color="#9bb2ba"/><stop offset="1" stop-color="#5b7482"/></linearGradient>
        <linearGradient id="${id}s" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#c3d6db" stop-opacity="0.55"/><stop offset="0.4" stop-color="#fff" stop-opacity="0.92"/><stop offset="1" stop-color="#a8c4cc" stop-opacity="0.65"/></linearGradient></defs>
        <g clip-path="url(#${id})"><path class="vtc-w-body" fill="url(#${id}g)" d=""/><path class="vtc-w-deep" d=""/>
          <g class="vtc-w-bubbles">${"<circle r=\"0\"/>".repeat(12)}</g>
          <path class="vtc-w-stream in" fill="url(#${id}s)" d=""/><path class="vtc-w-surf" d=""/></g></svg>
      <img class="vtc-glass" style="transform-origin:${100 * px / w}% ${100 * py / h}%" src="${src}" alt="" draggable="false">
      <svg class="vtc-bottle-svg fx" viewBox="0 0 ${w} ${h}" aria-hidden="true"><defs><clipPath id="${id}f"><rect class="vtc-w-fxclip" x="-400" y="-900" width="${w + 800}" height="0"/></clipPath></defs>
        <g clip-path="url(#${id}f)"><path class="vtc-w-stream" fill="url(#${id}s)" d=""/></g><path class="vtc-w-spill" d=""/>
        <g clip-path="url(#${id})">${waterBottleFinish(id, shape, skin, waterY(WATER.high))}
          <path class="vtc-w-line2" d="M0 ${waterY(WATER.low)}H${w} M0 ${waterY(WATER.high)}H${w}"/></g>
        <g clip-path="url(#${id})"><g class="vtc-w-drops">${"<circle r=\"0\"/>".repeat(7)}</g></g></svg>
      <img class="vtc-sink front" src="${faucet}" alt="" draggable="false"><i class="vtc-cabinet"></i>` });
    const { spillCutPct } = rigPerformance(cs?.equip?.rig);
    const spillStatus = el("span.vtc-water-loss", { hidden: true, "aria-hidden": "true" });
    // 吸い感の目盛り。読み上げは絵の aria-label（吸い感　〇〇）が受け持つ
    const outTag = el("small.vtc-suction-out", { hidden: true });
    const wants = drawWantsOf(cs);
    const targets = wants && drawTargets(cs, wants);
    const advice = wants && waterAdvice(cs, wants);
    const impact = wants && el("small.vtc-water-impact", { hidden: true });
    const scale = el("div.vtc-suction", { "aria-hidden": "true", dataset: { test: "vt-water-suction", zone: "short", out: "" } }, [
      el("b.vtc-suction-title", { text: "吸い感" }),
      targets?.key,
      el("div.vtc-suction-scale", [
        el("div.vtc-suction-bands", [
          ...SCALE_BANDS.map(([band, name], i) => el("div.vtc-suction-row", { dataset: { band } }, [
            el("i.vtc-suction-seg", { dataset: { band } }), el("span.vtc-suction-name", { dataset: { band }, text: name }),
            wants && wantMarks(wants[2 - i]),
          ])),
          el("i.vtc-suction-now"),
          targets?.marks,
        ]),
        outTag, impact,
      ]),
    ]);
    let goal = null;
    const pic = el("div.vtc-water-pic", { dataset: { test: "vt-water-pic", zone: "low" }, role: "group", "aria-label": "ボトルの水量" }, [bottle, scale, spillStatus]);
    if (targets) pic.setAttribute("aria-description", targets.description + "。" + advice);
    const round = (cls, key, label, inner, lab) => el(`button.vtc-ok.${cls}`, { type: "button", "aria-label": label, dataset: { key, test: `vt-water-${key}` } }, [
      el("span.vtc-ok-t.vtc-tool-t", { html: inner }), el("small.vtc-lab", { text: lab }), el("small.vtc-long", { text: "長押し" }),
    ]);
    const drain = round("vtc-hold.vtc-w-drain", "drain", "こぼす（長押し）", DRAIN_SVG, "こぼす");
    const pour = round("vtc-hold.vtc-w-pour", "pour", "注ぐ（長押し）", POUR_SVG, "注ぐ");
    const decision = el("span.vtc-ok-t", { text: "決定" });
    const ok = el("button.vtc-ok.vtc-w-ok", { type: "button", "aria-label": "この水量で進む", dataset: { key: "ok", test: "vt-water-ok" } }, [decision]);
    const reading = el("span.vtc-water-amount", { "aria-hidden": "true" });
    const ctrl = el("div.vtc-water-ctrl", [drain, pour, ok, reading]);
    let panel = null, liveStep = null, liveMeter = null, direct = null, sig = "";
    const liveOf = (key) => panel?.querySelector(LIVE[key]) || null;
    // 作業台の支度中（本編の作業台が inert）は押せない
    const usable = (key) => {
      if (direct) return !liveStep.closest("[inert]") && (key !== "ok" || !direct.reading.disabled);
      const live = liveOf(key);
      return live && !live.disabled && !live.closest("[inert]") ? live : null;
    };
    for (const [button, flow] of [[pour, "pour"], [drain, "drain"]]) {
      hold(button, () => direct ? direct.hold(flow) : usable(flow));
    }
    ok.addEventListener("click", () => {
      const live = usable("ok");
      if (!live) return;
      if (direct) direct.confirm();
      else relay(live);
    });

    // ---- 水の揺れ（試作の stepWater と同じ動き。水量と注ぐ・こぼすは本編の画面から毎フレーム読む）
    const q = (c) => bottle.querySelector(c);
    const S = { h: new Float32Array(28), v: new Float32Array(28), turn: 0, tipTime: 0, trailing: false, slope: 0, slopeV: 0, head: null, tail: null, bub: [], drops: [], spawn: 0, kick: 0, was: false,
      skin: q(".vtc-w-skin"), glass: q(".vtc-glass"), clip: q(".vtc-w-clip"), body: q(".vtc-w-body"), deep: q(".vtc-w-deep"), surf: q(".vtc-w-surf"), guide: q(".vtc-w-line2"), stream: q(".fx .vtc-w-stream"), streamIn: q(".vtc-w-stream.in"),
      spill: q(".vtc-w-spill"), fxClip: q(".vtc-w-fxclip"),
      bubEls: [...bottle.querySelectorAll(".vtc-w-bubbles circle")], dropEls: [...bottle.querySelectorAll(".vtc-w-drops circle")] };
    const motion = window.matchMedia?.("(prefers-reduced-motion: reduce)");
    let raf = 0, last = 0, lastFlow = null, lastRotation = null, deepOffsetSet = false, idleFrames = 0, scalePos = "";
    const written = new WeakMap();
    const attr = (node, name, value) => {
      let values = written.get(node);
      if (!values) { values = new Map(); written.set(node, values); }
      if (values.get(name) === value) return;
      values.set(name, value); node.setAttribute(name, value);
    };
    // 試遊と装備台で同じ光と泡を使う。水の描画中だけ更新する。
    const reflect = waterReflections(pic, model !== "pro" || !!skin, attr);
    let lastSpray = 0;
    const wake = () => { if (!raf && panel) { last = 0; raf = requestAnimationFrame(frame); } };
    // 試遊版は水位と流れに合わせて音を変える。
    const notifyFlow = () => {
      if (!onFlow) return;
      const { level, flow, tilt } = readLive();
      onFlow({ level, flow, tilt, overflow: flow === "pour" && level >= 1 });
    };
    let observedSignature = "";
    const signature = () => `${liveMeter?.getAttribute("aria-valuenow")}|${liveStep?.dataset.flow}|${liveStep?.dataset.zone}|${liveStep?.dataset.tilt}|${liveStep?.dataset.spilled}`;
    const observer = new MutationObserver(() => {
      const next = signature();
      if (next !== observedSignature) { observedSignature = next; notifyFlow(); wake(); }
    });
    /** 本編の今の水量（0〜1）と、注いでいる・こぼしているか。 */
    function readLive() {
      if (direct) return direct.reading;
      const level = Math.max(0, Math.min(1, Number(liveMeter?.getAttribute("aria-valuenow")) / 100 || 0));
      const reading = liveStep?.dataset;
      return { level, flow: reading?.flow || "stopped", zone: reading?.zone || "low",
        tilt: (Number(reading?.tilt) || 0) / 100, spilled: Number(reading?.spilled) || 0 };
    }
    function frame(now) {
      raf = 0;
      if (!panel || !pic.isConnected) return;
      const live = readLive();
      if (pic.dataset.zone !== live.zone) {
        pic.dataset.zone = live.zone;
      }
      syncScale(live);
      const versus = cs?.practiceKind === "versus";
      const outside = scale.dataset.out;
      const percent = `${Math.floor(live.level * 100)}%`;
      const warning = versus && (live.level < .01 ? "水なし" : outside === "none" || outside === "low" ? "水不足" : "");
      const prefix = versus && outside === "high" ? "多い" : "水量";
      const amount = `${prefix} ${percent}`;
      if (versus) {
        const label = warning ? `${warning}で決定` : "決定";
        if (decision.textContent !== label) decision.textContent = label;
        ok.toggleAttribute("data-water-warning", !!warning);
        attr(ok, "aria-label", `${warning ? label + "、" : ""}${amount}、この水量で進む`);
      }
      if (reading.textContent !== amount) {
        if (reading.firstChild) reading.firstChild.data = amount;
        else reading.textContent = amount;
      }
      ctrl.toggleAttribute("data-empty", live.level < .01);
      const loss = live.flow === "pour" && live.level >= 1 ? `あふれています　${live.spilled}%`
        : live.spilled ? `こぼした量 ${live.spilled}%` : "";
      const lossText = loss && spillCutPct ? `${loss}\n台の効果で減点−${spillCutPct}%` : loss;
      if (spillStatus.textContent !== lossText) {
        if (spillStatus.firstChild) spillStatus.firstChild.data = lossText;
        else spillStatus.textContent = lossText;
        if (spillStatus.hidden !== !lossText) spillStatus.hidden = !lossText;
      }
      const match = `。${OUTSIDE_TEXT[scale.dataset.out] || "吸い感　" + waterDrawFeel(live.level)}`;
      const points = impact?.textContent ? "　" + impact.textContent : "";
      const bottlePercent = versus ? percent : `${Math.round(live.level * 100)}%`;
      const label = `ボトルの水量 ${bottlePercent}${match}${points}${lossText ? "。" + lossText : ""}`;
      if (pic.getAttribute("aria-label") !== label) pic.setAttribute("aria-label", label);
      // 入力の切替・目盛り・判定は間引かず、高リフレッシュ環境の水の絵だけ約60Hzまでにする。
      if (live.flow === lastFlow && last && now - last < 15) {
        raf = requestAnimationFrame(frame);
        return;
      }
      const dt = Math.min(0.05, last ? (now - last) / 1000 : 0);
      last = now;
      if (live.flow !== lastFlow) {
        pic.classList.toggle("pouring", live.flow === "pour");
        pic.classList.toggle("draining", live.flow === "drain");
        lastFlow = live.flow;
      }
      step(dt, now, live);
      const moving = live.flow !== "stopped" || S.head != null || S.bub.length > 0 || S.drops.length > 0
        || S.turn > 0 || S.trailing
        || Math.abs(S.slope) > .002 || Math.abs(S.slopeV) > .002
        || S.v.some(v => Math.abs(v) > .04) || S.h.some(h => Math.abs(h) > .04);
      idleFrames = moving ? 0 : idleFrames + 1;
      if (idleFrames < 2) raf = requestAnimationFrame(frame);
    }
    // 白線と各帯の色は同じ水量から描く。範囲外では白線を端に止め、対応する側に札を出す。
    function syncScale({ level, zone }) {
      const { position, outside } = waterDrawScale(level);
      const pos = position.toFixed(4);
      if (pos !== scalePos) { scale.style.setProperty("--suction-pos", pos); scalePos = pos; }
      const out = outside || "";
      if (scale.dataset.out !== out) {
        scale.dataset.out = out;
        outTag.textContent = out ? (out === "high" ? "多い" : "少ない") : "";
        outTag.hidden = !out;
      }
      if (outside) zone = outside === "high" ? "excess" : "short";
      if (scale.dataset.zone !== zone) {
        scale.dataset.zone = zone;
        if (impact) {
          const text = outside ? "" : drawImpact(wants, waterDrawFeel(level));
          impact.textContent = text;
          impact.dataset.impact = text;
          impact.hidden = !text;
        }
      }
    }
    function step(dt, now, { level: wl, flow, tilt }) {
      const N = 28, margin = w * .5, DX = (w + 2 * margin) / (N - 1), still = !!motion?.matches;
      const pouring = flow === "pour", draining = flow === "drain";
      // 口に水が届くまで傾ける。流量と採点の時計は本編に任せ、戻すときは残った水を水平に保つ。
      // 短押しでも水が口を通るところまで描く。実際の排水は離した時点で止まる。
      if (pouring || wl <= 0) S.tipTime = 0;
      else if (draining) S.tipTime = Math.max(S.tipTime, .055);
      const tip = S.tipTime > 0;
      S.turn = pouring ? 0 : Math.max(0, Math.min(1, S.turn + dt * (tip ? 4.6 : -3.8)));
      if (S.turn === 1) S.tipTime = Math.max(0, S.tipTime - dt);
      const progress = S.turn * S.turn * (3 - 2 * S.turn);
      const { angle: ang, surface } = pose(wl, progress);
      // 横向きになると首が目盛りに重なるため、流しの中で少し左へ引く。
      const scale = 1 - .19 * progress, shift = 34 * progress ** 3;
      const level = py + scale * (surface - py);
      const axisX = px - shift, yLocal = waterY(wl);
      // 注ぐ・こぼすを押していない間（ボトルがまっすぐな時）は、水面を早く平らに落ち着かせる（#4873）。
      // 押している間の揺れは従来どおり。まっすぐな時の判定の基準は「水面が水平で、軸の位置が水量どおりの高さ」。
      const settling = flow === "stopped";
      if (settling && S.turn === 0 && Math.abs(S.slope) <= .002 && Math.abs(S.slopeV) <= .002
        && S.h.every(v => Math.abs(v) <= .04) && S.v.every(v => Math.abs(v) <= .04)) {
        // 揺れが見えなくなったら、残りの傾き・波をぴったり 0 にする（水面は目安の線と平行・水量どおりの高さで止まる）
        S.slope = S.slopeV = 0; S.h.fill(0); S.v.fill(0);
      }
      const slopeDamp = settling ? SETTLE_SLOPE_DAMP : 1.5, waveDamp = settling ? SETTLE_WAVE_DAMP : 1.7;
      const [wallL, wallR] = walls(Math.max(shape.top, Math.min(shape.base, yLocal)));
      const xl = S.turn ? -margin : wallL, xr = S.turn ? w + margin : wallR;
      const iL = Math.max(0, Math.floor((xl + margin) / DX)), iR = Math.min(N - 1, Math.ceil((xr + margin) / DX));
      // 蛇口の水: 注ぎはじめは吐水口から落ちていき、止めると上から切れて落ちる
      const F = FAUCET, iS = Math.round((F.nx + margin) / DX);
      const land = wl > 0 ? level + S.slope * (F.nx - axisX) + S.h[iS] : waterY(0);
      if (pouring) { S.head = Math.min(land, (S.head ?? F.ny) + 2600 * dt); S.tail = F.ny; }
      else if (S.head != null) { S.tail = (S.tail ?? F.ny) + 2600 * dt; S.head = Math.min(land, S.head + 2600 * dt); if (S.tail >= S.head) S.head = S.tail = null; }
      const hitting = S.head != null && S.head >= land - 2 && wl > 0;
      if (hitting !== S.was) { S.slopeV += (hitting ? 0.5 : -0.35) * (still ? 0.2 : 1); S.was = hitting; }
      if (hitting && !still) {
        S.kick += dt;
        while (S.kick > 0.04) {
          S.kick -= 0.04;
          S.v[iS] += 190 + Math.random() * 190;
          for (const j of [iS - 1, iS + 1]) if (j >= iL && j <= iR) S.v[j] -= 90 + Math.random() * 150;
          for (const j of [iS - 2, iS + 2]) if (j >= iL && j <= iR) S.v[j] += (Math.random() - 0.5) * 170;
        }
      }
      const steps = Math.max(1, Math.ceil(dt / (1 / 240))), d = dt / steps;
      for (let k = 0; k < steps; k++) {
        S.slopeV += (-S.slope * 46 - S.slopeV * slopeDamp) * d;
        if (hitting && !still) S.slopeV += (Math.random() - 0.5) * 1.6 * d;
        S.slope += S.slopeV * d;
        for (let i = iL; i <= iR; i++) {
          const hl = S.h[i > iL ? i - 1 : i], hr = S.h[i < iR ? i + 1 : i];
          S.v[i] += ((hl + hr - 2 * S.h[i]) * 620 - S.h[i] * 16 - S.v[i] * waveDamp) * d;
        }
        if (hitting && !still) S.v[iS] += 1800 * d;
        for (let i = iL; i <= iR; i++) S.h[i] = Math.max(-16, Math.min(16, S.h[i] + S.v[i] * d));
      }
      for (let i = 0; i < N; i++) if (i < iL || i > iR) { S.h[i] = S.h[i < iL ? iL : iR]; S.v[i] = 0; }
      S.slope = Math.max(-0.16, Math.min(0.16, S.slope));
      // 描く: 傾けたボトルの絵と切り抜き、水面、目安の線
      const rotation = `translate(${px - shift} ${py}) scale(${scale}) rotate(${ang.toFixed(2)}) translate(${-px} ${-py})`;
      if (rotation !== lastRotation) {
        S.glass.style.translate = `${-100 * shift / w}% 0`;
        S.glass.style.scale = scale;
        S.glass.style.transform = `rotate(${ang.toFixed(2)}deg)`;
        attr(S.clip, "transform", rotation);
        if (S.skin) attr(S.skin, "transform", rotation);
        attr(S.guide, "opacity", Math.max(0, 1 - progress * 3).toFixed(2));
        lastRotation = rotation;
      }
      const y = (i) => level + (1 - progress) * (S.slope * (i * DX - margin - axisX) + S.h[i]);
      // 傾け切ったときの水面は完全に水平。空の時も曲線列を組み立てない。
      let top = "";
      if (wl > 0 && progress === 1) {
        top = `M${-margin - DX} ${level.toFixed(1)} H${w + margin + DX}`;
      } else if (wl > 0) {
        top = `M${-margin - DX} ${y(0).toFixed(1)} L${-margin} ${y(0).toFixed(1)}`;
        for (let i = 1; i < N; i++) { const xm = (i - 0.5) * DX - margin, ym = (y(i - 1) + y(i)) / 2; top += ` Q${((i - 1) * DX - margin).toFixed(1)} ${y(i - 1).toFixed(1)} ${xm.toFixed(1)} ${ym.toFixed(1)}`; }
        top += ` L${w + margin} ${y(N - 1).toFixed(1)} L${w + margin + DX} ${y(N - 1).toFixed(1)}`;
      }
      const shown = wl > 0;
      const fill = shown ? `${top} V${h + 260} H${-margin - DX} Z` : "";
      attr(S.body, "d", fill);
      attr(S.deep, "d", fill);
      if (!deepOffsetSet) { attr(S.deep, "transform", "translate(0 18)"); deepOffsetSet = true; }
      attr(S.surf, "d", shown ? top : "");
      // 水流（上が少し太く、下へ細る。わずかに揺れる）
      const showStream = S.head != null && S.head - S.tail > 4;
      if (showStream) {
        const t = now / 1000, wob = (yy) => Math.sin(t * 19 + yy * 0.045) * 1.6 + Math.sin(t * 31 + yy * 0.09) * 0.8, y0 = S.tail, y1 = S.head, seg = 6;
        let lft = "", rgt = "";
        for (let k = 0; k <= seg; k++) { const yy = y0 + (y1 - y0) * k / seg, half = 13 - 4.5 * k / seg + Math.sin(t * 23 + k) * 0.7, cx = F.nx + (still ? 0 : wob(yy)); lft += `${k ? "L" : "M"}${(cx - half).toFixed(1)} ${yy.toFixed(1)} `; rgt = `L${(cx + half).toFixed(1)} ${yy.toFixed(1)} ` + rgt; }
        attr(S.stream, "d", `${lft}${rgt}Z`); attr(S.streamIn, "d", `${lft}${rgt}Z`);
      } else { attr(S.stream, "d", ""); attr(S.streamIn, "d", ""); }
      attr(S.fxClip, "height", (tiltPoint(w / 2, shape.rim, ang)[1] + 900).toFixed(1));
      // 口元が水面より高い間は流さない。流しの手前の縁で水流を隠す。
      const overflowing = pouring && wl >= 1;
      const outlet = overflowing || (tip && S.turn === 1)
        ? tiltPoint(...shape.spill, ang, scale, shift) : null;
      const jet = spill(dt, outlet, overflowing ? .3 : tilt, h, overflowing);
      S.trailing = !!jet;
      if (jet) attr(S.spill, "transform", jet.transform);
      attr(S.spill, "d", jet?.path ?? "");
      // 泡としぶき
      if (hitting && !still) {
        S.spawn += dt;
        while (S.spawn > 0.035) {
          S.spawn -= 0.035;
          if (S.bub.length < S.bubEls.length) S.bub.push({ x: F.nx + (Math.random() - 0.5) * 34, y: land + 14 + Math.random() * 70, r: 2.5 + Math.random() * 5, vy: -(70 + Math.random() * 120), vx: (Math.random() - 0.5) * 50, life: 0.45 + Math.random() * 0.5, t: 0 });
          if (S.drops.length < S.dropEls.length && Math.random() < 0.6) S.drops.push({ x: F.nx + (Math.random() - 0.5) * 12, y: land - 2, r: 2 + Math.random() * 2.6, vx: (Math.random() - 0.5) * 260, vy: -(150 + Math.random() * 230), t: 0 });
        }
      }
      S.bub = S.bub.filter((b) => { b.t += dt; b.x += b.vx * dt; b.y += b.vy * dt; return b.t < b.life && b.y > level - 4; });
      S.drops = S.drops.filter((p) => { p.t += dt; p.vy += 1500 * dt; p.x += p.vx * dt; p.y += p.vy * dt; return p.t < 0.7 && (p.vy < 0 || p.y < level + 4); });
      // 小さな泡としぶきだけ約30Hz。水が止まる時は残った粒も確実に消す。
      if (now - lastSpray >= 31 || (!S.bub.length && !S.drops.length)) {
        lastSpray = now;
        S.bubEls.forEach((node, i) => { const b = S.bub[i]; if (b) { attr(node, "cx", b.x.toFixed(1)); attr(node, "cy", b.y.toFixed(1)); attr(node, "r", b.r.toFixed(1)); const opacity = (0.75 * (1 - b.t / b.life)).toFixed(2); if (node.style.opacity !== opacity) node.style.opacity = opacity; } else attr(node, "r", "0"); });
        S.dropEls.forEach((node, i) => { const p = S.drops[i]; if (p) { attr(node, "cx", p.x.toFixed(1)); attr(node, "cy", p.y.toFixed(1)); attr(node, "r", p.r.toFixed(1)); } else attr(node, "r", "0"); });
      }
      reflect(now, level, showStream ? S.head : null, shown);
    }

    return {
      pic, ctrl,
      spots: { bottle, waterStart: [bottle, scale], suction: scale, band: [bottle, scale], hold: [drain, pour], ok },
      coach: bench => (direct ? direct.reading.coach : bench.querySelector(".water-coach")?.textContent)
        || advice || "黄色い点線の間で 狙った吸い感になったら離せ",
      thermo: () => null, // 試作の水入れは温度計を出さない（加熱前の帯は配合・詰め方で見る）
      sync(livePanel, bench) {
        const sourceChanged = panel !== livePanel || !liveStep?.isConnected;
        if (sourceChanged) {
          if (direct) direct.onChange = null;
          observer.disconnect();
          liveStep = livePanel?.querySelector('[data-test="water-step"]') || null;
          direct = liveStep?.verticalWater;
          if (direct) {
            direct.onChange = previous => {
              notifyFlow();
              wake();
              if (previous?.coach !== direct.reading.coach || previous?.disabled !== direct.reading.disabled) sync();
            };
          } else {
            liveMeter = liveStep?.querySelector('[data-test="water-meter"]') || null;
            if (liveStep) observer.observe(liveStep, { attributes: true, attributeFilter: ["data-flow", "data-zone", "data-tilt", "data-spilled"] });
            if (liveMeter) observer.observe(liveMeter, { attributes: true, attributeFilter: ["aria-valuenow"] });
            observedSignature = signature();
          }
          if (liveStep) notifyFlow();
        }
        panel = livePanel;
        const order = sessionAtBench(bench)?.orderDraw || "";
        if (order !== goal) {
          goal = order;
          for (const row of scale.querySelectorAll(".vtc-suction-row")) row.classList.toggle("vtc-suction-goal", row.textContent === order);
        }
        if (sourceChanged || lastFlow === null) wake();
        // 説明の間は、説明が指すボタンを押せる形で見せる（本編のボタンが無い・止まっているので、押しても何も起きない）
        const explaining = !!bench?.craftGuide?.open;
        const state = Object.keys(LIVE).map((key) => !explaining && !usable(key));
        const next = JSON.stringify(state);
        if (next === sig) return;
        sig = next;
        [pour, drain, ok].forEach((button, i) => { button.disabled = state[i]; });
      },
      leave() {
        if (direct) direct.onChange = null;
        onFlow?.(null);
        cancelAnimationFrame(raf); raf = 0; panel = null; observer.disconnect();
      },
    };
  },
};
