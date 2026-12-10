// 縦画面の作る場面: 水入れ（試作の water・VPL36・VPL46・VPL81・VPL92・VPL101・VPL111〜VPL113・VPL119）。
// 上の絵＝流し台と蛇口の下で、口の開いたボトルをまっすぐ満たす（水面は画面に水平で揺れ、蛇口から水が落ちる）。2本の破線で軽い・普通・重いの境界を示す。
// ボトルの右＝吸い感の目盛り（#4916）。破線の間を拡大した3段（下から軽い・普通・重い）を、水面と同じ白い破線が水量どおりに上下する。
// 下＝同じ大きさの丸いボタンを1段に「こぼす」（左）・「注ぐ」（真ん中）・「決定」（右）。こぼす・注ぐは押している間だけ水が動く。
// 本編の stepWater（craft/water-view.js の mountWater）の画面を読んで描く: 水量はメーター（data-test water-meter の aria-valuenow）を
// 毎フレーム読み、浸かり具合は status の data-band、注いでいる・こぼしているは .craft-water の data-flow。押す操作は本編のボタン
// （water-pour・water-drain は長押しのまま pointerdown／pointerup、water-confirm はタップ）へ中継する。水量の増え方・目安・判定は本編のまま。
// 目安の線の高さは本編の値（craft/water.js の WATER の各境界）。ボトルの形・水面の揺れ・水流は試作の絵の動き（見た目だけ）。
// 説明の間（チュートリアルの初回の説明は本編が部品を出す前、「？」は本編が作業台を止めている）は、説明が指すボタンを押せる形で見せる
// （押しても本編へは届かない）。説明のスポットライト（craft/tutorial.js・VPN32）は、ボトル→目安の線→注ぐ・こぼす→決定の順に明るく抜く。
import { imgFileUrl } from "../../../core/img-file.js";
import { el } from "../../../core/util.js";
import { WATER, WATER_DRAW_BANDS, waterDrawFeel, waterDrawScale } from "../../../craft/water.js";
import { TUTORIAL_STEP_HELP, WATER_LESSON_LINES } from "../../../craft/bench-ui.js";
import { speech } from "./tutorial.js";

const ART = imgFileUrl("ui/vertical-craft/");
// ボトルの絵（ui-bottle-open.webp 540×800。2026-12-09 オーナー指示で Blender 版から最初の金縁のボトルへ戻した）の中の形。
// inner＝ガラスの内側（底 y=755 から受け口のすぐ下 y=209 まで）。
// drain＝こぼす時の最大の傾き（度）。注ぐ時はまっすぐ。
// rim＝受け口の穴の手前の縁（水流はここから下は受け口の陰）
const BOTTLE = { w: 540, h: 800, cx: 270, base: 755, top: 209, pivot: [270, 340], mouth: [270, 32], rim: 50, drain: -48,
  inner: "M185 209 L187 223 L186 237 L183 251 L179 265 L173 279 L166 293 L157 307 L146 321 L135 335 L123 349 L114 363 L105 377 L99 391 L93 405 L89 419 L86 433 L84 447 L83 461 L83 475 L83 489 L83 503 L83 517 L82 531 L81 545 L79 559 L77 573 L72 587 L66 601 L58 615 L45 629 L30 643 L20 657 L21 671 L19 685 L20 699 L24 713 L31 727 L44 741 L63 755 L477 755 L496 741 L508 727 L515 713 L519 699 L520 685 L518 671 L520 657 L509 643 L495 629 L482 615 L473 601 L467 587 L463 573 L460 559 L458 545 L457 531 L457 517 L457 503 L457 489 L457 475 L456 461 L455 447 L453 433 L450 419 L446 405 L441 391 L434 377 L426 363 L416 349 L405 335 L393 321 L383 307 L373 293 L366 279 L360 265 L356 251 L354 237 L353 223 L354 209Z" };
// 水量（本編の 0〜1）→ 絵の中の水面の高さ。肩の上（水量 0.8）で受け口の下まで満ちる（試作と同じ見せ方）
const waterY = (w) => BOTTLE.base - w * (BOTTLE.base - BOTTLE.top) * 1.2;
// ボトルを ang 度傾けた時の、絵の中の点（x, y）の画面上の位置
const tiltPoint = (x, y, ang) => { const r = ang * Math.PI / 180, [px, py] = BOTTLE.pivot, dx = x - px, dy = y - py; return [px + dx * Math.cos(r) - dy * Math.sin(r), py + dx * Math.sin(r) + dy * Math.cos(r)]; };
// 内側の左右の壁（高さ y での x）。水面の波を壁で跳ね返すのに使う
const BOTTLE_WALL = (() => {
  const pts = BOTTLE.inner.slice(1, -1).split(" L").map((p) => p.split(" ").map(Number)), n = pts.length / 2;
  const left = pts.slice(0, n), right = pts.slice(n).reverse();
  const at = (side, y) => { let i = 1; while (i < n - 1 && side[i][1] < y) i++; const [x0, y0] = side[i - 1], [x1, y1] = side[i]; return x0 + (x1 - x0) * Math.max(0, Math.min(1, (y - y0) / (y1 - y0))); };
  return (y) => [at(left, y), at(right, y)];
})();
// 流し台の絵（1152×1010）の吐水口の中心は (573,168)。水流と絵を同じ座標に固定する。
const FAUCET = { nx: BOTTLE.mouth[0], ny: -24 };
const sinkScale = 2.226 * BOTTLE.w / 1152;
const sinkStyle = {
  "--sink-left": (FAUCET.nx - 573 * sinkScale) / BOTTLE.w * 100 + "%",
  "--sink-top": (FAUCET.ny - 168 * sinkScale) / BOTTLE.h * 100 + "%",
  "--sink-width": 1152 * sinkScale / BOTTLE.w * 100 + "%",
  "--sink-bottom": (FAUCET.ny + (1010 - 168) * sinkScale) / BOTTLE.h * 100 + "%",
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
// 吸い感の目盛りの3段（上から）。帯の色・太さ・名前の3つで見分ける（色だけに頼らない）
const SCALE_BANDS = [["high", "重い"], ["ideal", "普通"], ["low", "軽い"]];
// 点線の外の札（waterComfort の区分。吸い感は近い端のまま）
const OUTSIDE_TEXT = { none: "ステムに届かない", low: "水が少ない", high: "水が多い" };

export const waterView = {
  id: "water",
  step: "setup", // 本編は機材と水入れを同じ setup の工程で出す（水入れの部品があるかで見分ける）
  match: (panel) => !!panel.querySelector('[data-test="water-step"] [data-test="water-pour"]'),
  // チュートリアルは、水入れの部品を出す前に初回の説明を開く（機材の初回の説明とは作業台の見出しで見分ける）
  intro: (bench) => bench.querySelector(".bench-title")?.textContent.trim() === "水入れ",
  // 説明のスポットライトの段（craft/tutorial.js）。本編の説明の文を段に分け、ボトル・目安の線・注ぐとこぼす・決定を順に指す
  tutorial: ({ text, lines, extras }) => {
    if (text === speech(TUTORIAL_STEP_HELP.lightWater.detail)) {
      return [{ target: "lightBand", say: text, startLabel: "注水スタート" }];
    }
    if (text === WATER_HELP) {
      const targets = ["bottle", "band", "hold", "hold", "suction"];
      return WATER_LESSON_LINES.map((say, i) => ({ target: targets[i], say }));
    }
    const steps = [...lines.map((say) => ({ say })), ...extras].map((line) => ({ ...line, target: aimOf(line.say) }));
    return [...steps.filter((step) => step.target !== "ok"), ...steps.filter((step) => step.target === "ok")];
  },
  create({ hold, relay }) {
    const id = `vtcw${++uid}`, { w, h, inner } = BOTTLE;
    const lowY = waterY(WATER.low), highY = waterY(WATER.high);
    const bands = WATER_DRAW_BANDS.map(({ id: band, from, to }) =>
      `<rect class="vtc-w-band" data-band="${band}" x="0" y="${waterY(to)}" width="${w}" height="${waterY(from) - waterY(to)}"/>`
    ).join("");
    const bottle = el("div.vtc-bottle", { style: sinkStyle, html: `<img class="vtc-sink" src="${ART}ui-sink-faucet.webp" alt="" draggable="false">
      <svg class="vtc-bottle-svg" viewBox="0 0 ${w} ${h}" aria-hidden="true"><defs><clipPath id="${id}"><path class="vtc-w-clip" d="${inner}"/></clipPath>
        <linearGradient id="${id}g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#d5dfe0"/><stop offset="0.2" stop-color="#9bb2ba"/><stop offset="1" stop-color="#5b7482"/></linearGradient>
        <linearGradient id="${id}s" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#c3d6db" stop-opacity="0.55"/><stop offset="0.4" stop-color="#fff" stop-opacity="0.92"/><stop offset="1" stop-color="#a8c4cc" stop-opacity="0.65"/></linearGradient></defs>
        <g clip-path="url(#${id})"><path class="vtc-w-body" fill="url(#${id}g)" d=""/><path class="vtc-w-deep" d=""/>
          <g class="vtc-w-bubbles">${"<circle r=\"0\"/>".repeat(12)}</g>
          <path class="vtc-w-stream in" fill="url(#${id}s)" d=""/><path class="vtc-w-surf" d=""/><path class="vtc-w-level" d=""/></g></svg>
      <img class="vtc-glass" src="${ART}ui-bottle-open.webp" alt="" draggable="false">
      <svg class="vtc-bottle-svg fx" viewBox="0 0 ${w} ${h}" aria-hidden="true"><defs><clipPath id="${id}f"><rect class="vtc-w-fxclip" x="-400" y="-900" width="${w + 800}" height="0"/></clipPath></defs>
        <g clip-path="url(#${id}f)"><path class="vtc-w-stream" fill="url(#${id}s)" d=""/></g><path class="vtc-w-spill" d=""/>
        <defs><clipPath id="${id}guide"><path d="${BOTTLE.inner}"/></clipPath></defs>
        <g class="vtc-w-guide" clip-path="url(#${id}guide)">
          ${bands}
          <path class="vtc-w-line2" d="M-40 ${lowY}H${w + 40}M-40 ${highY}H${w + 40}"/>
          </g>
        <g clip-path="url(#${id})"><g class="vtc-w-drops">${"<circle r=\"0\"/>".repeat(7)}</g></g></svg>
      <img class="vtc-sink front" src="${ART}ui-sink-faucet.webp" alt="" draggable="false"><i class="vtc-cabinet"></i>` });
    const spillStatus = el("span.vtc-water-loss", { hidden: true, "aria-hidden": "true" });
    // 吸い感の目盛り。読み上げは絵の aria-label（吸い感　〇〇）が受け持つ
    const outTag = el("small.vtc-suction-out", { hidden: true });
    const scale = el("div.vtc-suction", { "aria-hidden": "true", dataset: { test: "vt-water-suction", zone: "low", out: "" } }, [
      el("b.vtc-suction-title", { text: "吸い感" }),
      el("div.vtc-suction-scale", [
        el("div.vtc-suction-bar", [...SCALE_BANDS.map(([band]) => el("i.vtc-suction-seg", { dataset: { band } })), el("i.vtc-suction-water")]),
        ...SCALE_BANDS.map(([band, name]) => el("span.vtc-suction-name", { dataset: { band }, text: name })),
        el("i.vtc-suction-now"), el("i.vtc-suction-goal"),
      ]),
      outTag,
    ]);
    const guide = el("button.vtc-judge-guide", { type: "button", hidden: true, dataset: { test: "vt-water-judges" },
      onclick: () => { const source = panel?.querySelector(".water-judges"); if (source) relay(source); } });
    const pic = el("div.vtc-water-pic", { dataset: { test: "vt-water-pic", zone: "low" }, role: "group", "aria-label": "ボトルの水量" }, [bottle, scale, spillStatus, guide]);
    const round = (cls, key, label, inner, lab) => el(`button.vtc-ok.${cls}`, { type: "button", "aria-label": label, dataset: { key, test: `vt-water-${key}` } }, [
      el("span.vtc-ok-t.vtc-tool-t", { html: inner }), lab ? el("small.vtc-lab", { text: lab }) : null,
    ]);
    const drain = round("vtc-hold.vtc-w-drain", "drain", "こぼす（長押し）", DRAIN_SVG, "こぼす");
    const pour = round("vtc-hold.vtc-w-pour", "pour", "注ぐ（長押し）", POUR_SVG, "注ぐ");
    const ok = el("button.vtc-ok.vtc-w-ok", { type: "button", "aria-label": "この水量で進む", dataset: { key: "ok", test: "vt-water-ok" } }, [el("span.vtc-ok-t", { text: "決定" })]);
    const ctrl = el("div.vtc-water-ctrl", [drain, pour, ok]);
    let panel = null, liveStep = null, liveMeter = null, sig = "";
    const liveOf = (key) => panel?.querySelector(LIVE[key]) || null;
    // 作業台の支度中（本編の作業台が inert）は押せない
    const usable = (key) => { const live = liveOf(key); return live && !live.disabled && !live.closest("[inert]") ? live : null; };
    hold(pour, () => usable("pour"));
    hold(drain, () => usable("drain"));
    ok.addEventListener("click", () => { const live = usable("ok"); if (live) relay(live); });

    // ---- 水の揺れ（試作の stepWater と同じ動き。水量と注ぐ・こぼすは本編の画面から毎フレーム読む）
    const q = (c) => bottle.querySelector(c);
    const S = { h: new Float32Array(28), v: new Float32Array(28), ang: 0, angV: 0, slope: 0, slopeV: 0, head: null, tail: null, bub: [], drops: [], spawn: 0, kick: 0, was: false,
      glass: q(".vtc-glass"), clip: q(".vtc-w-clip"), body: q(".vtc-w-body"), deep: q(".vtc-w-deep"), surf: q(".vtc-w-surf"), level: q(".vtc-w-level"), stream: q(".fx .vtc-w-stream"), streamIn: q(".vtc-w-stream.in"),
      spill: q(".vtc-w-spill"), fxClip: q(".vtc-w-fxclip"), guide: q(".vtc-w-guide"),
      bubEls: [...bottle.querySelectorAll(".vtc-w-bubbles circle")], dropEls: [...bottle.querySelectorAll(".vtc-w-drops circle")] };
    const motion = window.matchMedia?.("(prefers-reduced-motion: reduce)");
    let raf = 0, last = 0, lastFlow = null, lastRotation = null, deepOffsetSet = false, idleFrames = 0, scalePos = "", scaleZone = null;
    const written = new WeakMap();
    const attr = (node, name, value) => {
      let values = written.get(node);
      if (!values) { values = new Map(); written.set(node, values); }
      if (values.get(name) === value) return;
      values.set(name, value); node.setAttribute(name, value);
    };
    const wake = () => { if (!raf && panel) { last = 0; raf = requestAnimationFrame(frame); } };
    let observedSignature = "";
    const signature = () => `${liveMeter?.getAttribute("aria-valuenow")}|${liveStep?.dataset.flow}|${liveStep?.dataset.zone}|${liveStep?.dataset.tilt}|${liveStep?.dataset.spilled}`;
    const observer = new MutationObserver(() => {
      const next = signature();
      if (next !== observedSignature) { observedSignature = next; wake(); }
    });
    /** 本編の今の水量（0〜1）と、注いでいる・こぼしているか。 */
    function readLive() {
      const level = Math.max(0, Math.min(1, Number(liveMeter?.getAttribute("aria-valuenow")) / 100 || 0));
      const reading = liveStep?.dataset;
      return { level, flow: reading?.flow || "stopped", zone: reading?.zone || "low",
        tilt: (Number(reading?.tilt) || 0) / 100, spilled: Number(reading?.spilled) || 0 };
    }
    function frame(now) {
      raf = 0;
      if (!panel || !pic.isConnected) return;
      const dt = Math.min(0.05, last ? (now - last) / 1000 : 0);
      last = now;
      const live = readLive();
      if (pic.dataset.zone !== live.zone) {
        pic.dataset.zone = live.zone;
      }
      syncScale(live);
      const lossText = live.flow === "pour" && live.level >= 1 ? `あふれています　${live.spilled}%`
        : live.spilled ? `こぼした量 ${live.spilled}%` : "";
      if (spillStatus.textContent !== lossText) { spillStatus.textContent = lossText; spillStatus.hidden = !lossText; }
      const match = `。吸い感　${waterDrawFeel(live.level)}`;
      const label = `ボトルの水量 ${Math.round(live.level * 100)}%${match}${lossText ? "。" + lossText : ""}`;
      if (pic.getAttribute("aria-label") !== label) pic.setAttribute("aria-label", label);
      if (live.flow !== lastFlow) {
        pic.classList.toggle("pouring", live.flow === "pour");
        pic.classList.toggle("draining", live.flow === "drain");
        lastFlow = live.flow;
      }
      step(dt, now, live);
      const moving = live.flow !== "stopped" || S.head != null || S.bub.length > 0 || S.drops.length > 0
        || Math.abs(S.angV) > .02 || Math.abs(S.ang - targetAngle(live.flow, live.tilt)) > .02
        || Math.abs(S.slope) > .002 || Math.abs(S.slopeV) > .002
        || S.v.some(v => Math.abs(v) > .04) || S.h.some(h => Math.abs(h) > .04);
      idleFrames = moving ? 0 : idleFrames + 1;
      if (idleFrames < 2) raf = requestAnimationFrame(frame);
    }
    // 吸い感の目盛り: 白い破線を水量どおりに動かし、今の段の名前を強調する。段が変わった時だけ名前が小さく弾む（音は足さない。
    // 開いた時の水量に合わせる最初の1回は弾まない）
    function syncScale({ level, zone }) {
      const { position, outside } = waterDrawScale(level);
      const pos = position.toFixed(4);
      if (pos !== scalePos) { scale.style.setProperty("--suction-pos", pos); scalePos = pos; }
      const out = outside || "";
      if (scale.dataset.out !== out) {
        scale.dataset.out = out;
        outTag.textContent = OUTSIDE_TEXT[out] || "";
        outTag.hidden = !out;
      }
      if (zone === scaleZone) return;
      const first = scaleZone === null;
      scaleZone = zone;
      scale.dataset.zone = zone;
      if (first || motion?.matches) return;
      scale.querySelector(`.vtc-suction-name[data-band="${zone}"]`)?.animate?.(
        [{ transform: "scale(1.22)" }, { transform: "scale(1)" }], { duration: 260, easing: "cubic-bezier(0.2, 0.8, 0.3, 1.3)" });
    }
    // 傾きの行き先（度）: こぼす間は本編の排水の強さと同じ傾き、どちらも押していない間はまっすぐ（0）。
    const targetAngle = (flow, tilt) => flow === "drain" ? -8 + (BOTTLE.drain + 8) * tilt : 0;
    function step(dt, now, { level: wl, flow, tilt }) {
      const N = 28, margin = BOTTLE.w * .5, DX = (BOTTLE.w + 2 * margin) / (N - 1), still = !!motion?.matches;
      const pouring = flow === "pour", draining = flow === "drain";
      const target = targetAngle(flow, tilt), av0 = S.angV;
      // 注ぐ・こぼすを押していない間（ボトルがまっすぐな時）は、水面を早く平らに落ち着かせる（#4873）。
      // 押している間の揺れは従来どおり。まっすぐな時の判定の基準は「水面が水平で、軸の位置が水量どおりの高さ」。
      const settling = flow === "stopped";
      if (settling && Math.abs(S.ang) <= .05 && Math.abs(S.angV) <= .02 && Math.abs(S.slope) <= .002 && Math.abs(S.slopeV) <= .002
        && S.h.every(v => Math.abs(v) <= .04) && S.v.every(v => Math.abs(v) <= .04)) {
        // 揺れが見えなくなったら、残りの傾き・波をぴったり 0 にする（水面は目安の線と平行・水量どおりの高さで止まる）
        S.ang = S.angV = S.slope = S.slopeV = 0; S.h.fill(0); S.v.fill(0);
      }
      const slopeDamp = settling ? SETTLE_SLOPE_DAMP : 1.5, waveDamp = settling ? SETTLE_WAVE_DAMP : 1.7;
      S.angV += ((target - S.ang) * 70 - S.angV * 15) * dt; S.ang += S.angV * dt;
      if (pouring) { S.ang = 0; S.angV = 0; }
      const ang = S.ang;
      const yLocal = waterY(wl), [axisX, level] = tiltPoint(BOTTLE.cx, yLocal, ang);
      const [wallL, wallR] = BOTTLE_WALL(Math.max(BOTTLE.top, Math.min(BOTTLE.base, yLocal)));
      const xl = tiltPoint(wallL, yLocal, ang)[0], xr = tiltPoint(wallR, yLocal, ang)[0];
      const iL = Math.max(0, Math.floor((xl + margin) / DX)), iR = Math.min(N - 1, Math.ceil((xr + margin) / DX));
      // 蛇口の水: 注ぎはじめは吐水口から落ちていき、止めると上から切れて落ちる
      const F = FAUCET, iS = Math.round((F.nx + margin) / DX);
      const land = wl > 0 ? level + S.slope * (F.nx - axisX) + S.h[iS] : tiltPoint(F.nx, BOTTLE.base, 0)[1];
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
        S.slopeV += (-S.slope * 46 - S.slopeV * slopeDamp) * d + (S.angV - av0) / steps * 0.016;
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
      const glassRotation = `rotate(${ang.toFixed(2)}deg)`;
      if (S.glass.style.transform !== glassRotation) S.glass.style.transform = glassRotation;
      const rotation = `rotate(${ang.toFixed(2)} ${BOTTLE.pivot[0]} ${BOTTLE.pivot[1]})`;
      if (rotation !== lastRotation) {
        attr(S.clip, "transform", rotation);
        attr(S.guide, "transform", rotation);
        lastRotation = rotation;
      }
      const y = (i) => level + S.slope * (i * DX - margin - axisX) + S.h[i];
      let top = `M${-margin - DX} ${y(0).toFixed(1)} L${-margin} ${y(0).toFixed(1)}`;
      for (let i = 1; i < N; i++) { const xm = (i - 0.5) * DX - margin, ym = (y(i - 1) + y(i)) / 2; top += ` Q${((i - 1) * DX - margin).toFixed(1)} ${y(i - 1).toFixed(1)} ${xm.toFixed(1)} ${ym.toFixed(1)}`; }
      top += ` L${BOTTLE.w + margin} ${y(N - 1).toFixed(1)} L${BOTTLE.w + margin + DX} ${y(N - 1).toFixed(1)}`;
      const shown = wl > 0;
      attr(S.body, "d", shown ? `${top} V${BOTTLE.h + 260} H${-margin - DX} Z` : "");
      attr(S.deep, "d", shown ? `${top} V${BOTTLE.h + 260} H${-margin - DX} Z` : "");
      if (!deepOffsetSet) { attr(S.deep, "transform", "translate(0 18)"); deepOffsetSet = true; }
      attr(S.surf, "d", shown ? top : "");
      attr(S.level, "d", shown ? `M${-margin} ${level}H${BOTTLE.w + margin}` : "");
      // 水流（上が少し太く、下へ細る。わずかに揺れる）
      if (S.head != null && S.head - S.tail > 4) {
        const t = now / 1000, wob = (yy) => Math.sin(t * 19 + yy * 0.045) * 1.6 + Math.sin(t * 31 + yy * 0.09) * 0.8, y0 = S.tail, y1 = S.head, seg = 6;
        let lft = "", rgt = "";
        for (let k = 0; k <= seg; k++) { const yy = y0 + (y1 - y0) * k / seg, half = 13 - 4.5 * k / seg + Math.sin(t * 23 + k) * 0.7, cx = F.nx + (still ? 0 : wob(yy)); lft += `${k ? "L" : "M"}${(cx - half).toFixed(1)} ${yy.toFixed(1)} `; rgt = `L${(cx + half).toFixed(1)} ${yy.toFixed(1)} ` + rgt; }
        attr(S.stream, "d", `${lft}${rgt}Z`); attr(S.streamIn, "d", `${lft}${rgt}Z`);
      } else { attr(S.stream, "d", ""); attr(S.streamIn, "d", ""); }
      attr(S.fxClip, "height", (tiltPoint(BOTTLE.mouth[0], BOTTLE.rim, ang)[1] + 900).toFixed(1));
      // こぼす間は、傾けたボトルの口の右の縁から、流し台の底へ水が流れ落ちる
      const overflowing = pouring && wl >= 1;
      if (overflowing || draining && wl > 0 && ang < -4) {
        const side = overflowing ? 1 : -1;
        const [lipX, lipY] = tiltPoint(BOTTLE.mouth[0] + side * 98, BOTTLE.rim - 10, ang);
        const height = Math.max(1, BOTTLE.h - lipY);
        const width = overflowing ? 7 : 3 + 6 * tilt;
        const sway = still ? 0 : 2 * Math.sin(now / 110);
        attr(S.spill, "transform", `translate(${lipX.toFixed(1)} ${lipY.toFixed(1)}) scale(${side} 1)`);
        attr(S.spill, "d", `M0 0 Q25 7 ${26 + sway} ${height / 2} L${26 + sway} ${height} h${-width} Q24 12 0 ${width}Z`);
      } else attr(S.spill, "d", "");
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
      S.bubEls.forEach((node, i) => { const b = S.bub[i]; if (b) { attr(node, "cx", b.x.toFixed(1)); attr(node, "cy", b.y.toFixed(1)); attr(node, "r", b.r.toFixed(1)); const opacity = (0.75 * (1 - b.t / b.life)).toFixed(2); if (node.style.opacity !== opacity) node.style.opacity = opacity; } else attr(node, "r", "0"); });
      S.drops = S.drops.filter((p) => { p.t += dt; p.vy += 1500 * dt; p.x += p.vx * dt; p.y += p.vy * dt; return p.t < 0.7 && (p.vy < 0 || p.y < level + 4); });
      S.dropEls.forEach((node, i) => { const p = S.drops[i]; if (p) { attr(node, "cx", p.x.toFixed(1)); attr(node, "cy", p.y.toFixed(1)); attr(node, "r", p.r.toFixed(1)); } else attr(node, "r", "0"); });
    }

    return {
      pic, ctrl,
      // 目安の線の段は、ボトルの帯と吸い感の目盛り（目盛りの外に出る札・初回の矢印も。隠れている間は抜かない）を一緒に抜く
      spots: { bottle, suction: scale, lightBand: [...scale.querySelectorAll('[data-band="low"], .vtc-suction-goal')], band: [...bottle.querySelectorAll(".vtc-w-band"), scale, outTag, scale.querySelector(".vtc-suction-goal")], hold: [drain, pour], ok },
      coach: bench => bench.querySelector(".water-coach")?.textContent || "黄色い点線の間で、下から軽い・普通・重いだ",
      thermo: () => null, // 試作の水入れは温度計を出さない（加熱前の帯は配合・詰め方で見る）
      sync(livePanel, bench) {
        const sourceChanged = panel !== livePanel || !liveStep?.isConnected || !liveMeter?.isConnected;
        if (sourceChanged) {
          liveStep = livePanel?.querySelector('[data-test="water-step"]') || null;
          liveMeter = livePanel?.querySelector('[data-test="water-meter"]') || null;
          observer.disconnect();
          if (liveStep) observer.observe(liveStep, { attributes: true, attributeFilter: ["data-flow", "data-zone", "data-tilt", "data-spilled"] });
          if (liveMeter) observer.observe(liveMeter, { attributes: true, attributeFilter: ["aria-valuenow"] });
          observedSignature = signature();
        }
        panel = livePanel;
        const judges = panel?.querySelector(".water-judges");
        guide.hidden = !judges;
        if (judges && guide.textContent !== judges.textContent) guide.textContent = judges.textContent;
        pic.classList.toggle("light-lesson", liveStep?.dataset.lightLesson === "true" || livePanel?.dataset.lightBriefing === "true");
        if (sourceChanged || lastFlow === null) wake();
        // 説明の間は、説明が指すボタンを押せる形で見せる（本編のボタンが無い・止まっているので、押しても何も起きない）
        const explaining = !!bench?.querySelector(".bench-guide")?.open;
        const state = Object.keys(LIVE).map((key) => !explaining && !usable(key));
        const next = JSON.stringify(state);
        if (next === sig) return;
        sig = next;
        [pour, drain, ok].forEach((button, i) => { button.disabled = state[i]; });
      },
      leave() { cancelAnimationFrame(raf); raf = 0; panel = null; observer.disconnect(); },
    };
  },
};
