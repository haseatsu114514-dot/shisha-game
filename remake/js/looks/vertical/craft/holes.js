// 縦画面の作る場面: 穴あけ（試作の holes・VPL27・VPL58・VPL80・VPL90）。上の絵＝アルミ（本編の foil_interactive_top）に、
// まだ開けていない目印の点（真鍮色に白い縁。アルミの銀にも開けた穴の黒にも紛れない・CRN20）・次の目印（大きめのひし形と、ちょうどいい穴の大きさの
// 点線の丸）・開けた穴・針（象牙色の道具と、刺す位置を囲む輪）。押している間は針先で穴が育つ。
// 下＝真ん中に大きな「刺す」（押すと色が下から満ち、満ちたら金＝離す時、深すぎると赤）、左下に開けた数。「刺す」のまわりの点の輪はやめた（CRN21）。
// 配置選び・開け直しから針・押し加減・判定まで runHoles の状態を直接描く。針は判定と同じフレームで SVG に反映する。
// 長押しの開始と終了、次のリングへ進む操作は runHoles に渡す。時間窓や穴の径・採点は本編だけで決める。
// チュートリアルの初回の説明（本編は配置の札の前に開く）の間は、穴あけの形（「刺す」と、既定の配置の数の点）を見せる。説明の間は「刺す」・
// 「決定」を押せる形で見せる（押しても本編へは届かない）。説明のスポットライト（craft/tutorial.js・VPN32）は、アルミ→刺す→開けた穴の数の順に明るく抜く。
import { imgFileUrl } from "../../../core/img-file.js";
import { el } from "../../../core/util.js";
import { onDrawScale, drawLabel } from "../../../core/judge-preferences.js";
import { drawResistance } from "../../../craft/draw-feel.js";
import { PRESS, RINGS, STANDARD_OPENINGS, foilWarmupLevel } from "../../../craft/holes_logic.js";
import { HOLE_TEMPLATES, DEFAULT_HOLE_TEMPLATE, ringsForTemplate } from "../../../craft/holes_templates.js";
import { TUTORIAL_STEP_HELP } from "../../../craft/bench-ui.js";
import { sayLines, speech } from "./tutorial.js";
import { createHolePractice } from "./holes-drill.js";

// 箔の上の穴の半径（箔の幅を200とした値。試作の HOLE_R）。本編の穴の深さ（.foil-hole の shallow・small・wide・large）ごと
// 2026-12-05 #4874: 旧 3／4／5 は小さすぎて（画面で直径 5〜9px・差は1〜2px）針先の輪の内側に隠れ、浅い／深いの差が見えなかった。
// 実際の穴径比（0.2：1：1.35：1.7）を保ったまま、輪より外へはみ出す大きさへ広げた（判定・採点は本編の HOLE_SIZES のまま変えない）
const HOLE_R = { shallow: 1.6, small: 4.2, wide: 6.4, large: 8.6 };
// まだ開けていない目印の半径と、次の目印のひし形の一辺（同じく箔の幅を200とした値）
const TODO_R = 2.4, TARGET = 15;
// 針先のまわりの押し具合の環（押している長さ 0〜満了を連続で見せる）の半径と一周の長さ
const PRESS_R = 12, PRESS_LEN = 2 * Math.PI * PRESS_R;
// 「刺す」の白い図形（試作の TOOL_SVG.needle）: 穴あけの道具を少し斜めに。押し具合（--level）で先の方へ突き出る
const NEEDLE_SHAPE = `<path d="M39.5 22C39.5 13.5 44 8 50 8S60.5 13.5 60.5 22V35C60.5 39.5 58 42 55.5 43H44.5C42 42 39.5 39.5 39.5 35Z"/><rect x="43" y="45.5" width="14" height="6" rx="1.5"/><path d="M46.8 53.5H53.2L52.3 82 50 92 47.7 82Z"/>`;
const NEEDLE_SVG = `<svg class="vtc-tool vtc-tool-needle" viewBox="0 0 100 100" aria-hidden="true"><g transform="rotate(32 50 50)"><g class="vtc-gl-needle">${NEEDLE_SHAPE}</g></g></svg>`;
const HOLES_ICON = '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="7.3" r="1.1" class="f"/><circle cx="16.3" cy="10.5" r="1.1" class="f"/><circle cx="14.7" cy="15.7" r="1.1" class="f"/><circle cx="9.3" cy="15.7" r="1.1" class="f"/><circle cx="7.7" cy="10.5" r="1.1" class="f"/>';
const fixed = (v) => (Number.isFinite(v) ? v : 0).toFixed(1);
/** 押している長さ（本編の深さ）→ 「刺す」の色（浅い＝白・ちょうどいい＝金・深すぎ＝赤） */
const ZONES = { shallow: "under", small: "good", wide: "over", large: "over" };
// 右欄は穴の大きさだけを示す。位置・コンボや工程全体の点数とは別。
const VS_SIZE = { shallow: "穴が小さい", small: "ぴったり", wide: "穴が少し大きい", large: "穴が大きすぎる" };
const VS_CUE = { under: "そのまま", good: "今離す", over: "押しすぎ", miss: "離して" };
// 配置の札と説明中の見本は同じ点列から描く。実際の穴と針の状態には触れない。
function patternPoints(template) {
  return ringsForTemplate(template).flatMap(({ r, targets }, ring) => Array.from({ length: targets }, (_, i) => {
    const a = i * 2 * Math.PI / targets - Math.PI / 2;
    return { x: 100 * r * Math.cos(a), y: 100 * r * Math.sin(a), current: ring === 0 };
  }));
}
const preview = patternPoints(HOLE_TEMPLATES.find(item => item.id === DEFAULT_HOLE_TEMPLATE) || HOLE_TEMPLATES[0]);
// 針の持ち手がアルミからはみ出さない左上の一穴に、輪が重なる瞬間を見せる。
const sample = preview.find(dot => dot.current && dot.x < 0 && dot.y < -1);
if (sample) sample.next = true;
const MISSED = { MISS: "押し遅れ", EARLY: "早すぎる", LATE: "遅すぎる" };
const LENGTH = { shallow: "短すぎる", small: "ぴったり", wide: "少し長い", large: "長すぎる" };
// 本編の説明（チュートリアルの初回と「？」）。この文の時は段を分けて、指す所を決める
const HOLES_HELP = speech(TUTORIAL_STEP_HELP.holes.detail);
// ほかの文（チュートリアル以外の「？」の本文と、本編 craft/holes.js が足す一覧）は、話している部品を指す。
// 一覧の行は名前で（リングの名前の行はアルミ）、ほかは中身で決める。並びの先は見えている物（配置選びの間は「刺す」が無いので、操作の段）
const AIM_BY_LABEL = { 狙う: "foil", 押し加減: "poke", 次へ: ["next", "count"], 吸い感: "draw", ズレたとき: "foil", 採点: "count", 技: "poke", 感: "poke" };
const AIM = [[/リング/, ["next", "count"]], [/テンプレート/, "cards"], [/開始/, "start"], [/押し|離す/, "poke"], [/時間/, "count"]];
const aimOf = ({ label, say }) => label ? AIM_BY_LABEL[label] || "foil" : AIM.find(([pattern]) => pattern.test(say))?.[1] || "foil";

/** テンプレートの札の小さな絵（本編のテンプレートのリングと穴の数から。箔の丸に点） */
function patternSvg(id) {
  const template = HOLE_TEMPLATES.find((item) => item.id === id);
  const dots = template ? patternPoints(template).map(({ x, y }) =>
    `<circle cx="${(24 + .19 * x).toFixed(2)}" cy="${(24 + .19 * y).toFixed(2)}" r="1.3"/>`).join("") : "";
  return `<svg class="vtc-ht-mark" viewBox="0 0 48 48" aria-hidden="true"><circle class="vtc-ht-disc" cx="24" cy="24" r="21"/>${dots}</svg>`;
}

// ガイドと実際の選択肢で同じ配置図・効果を使う。24穴は今の吸い感を変えない。
function fillFoilCard(card, template) {
  const { counts } = template;
  const total = Object.values(counts).reduce((sum, n) => sum + n, 0);
  const feel = total > STANDARD_OPENINGS ? "軽く" : total < STANDARD_OPENINGS ? "重く" : "そのまま";
  const heat = ["遅い", "標準", "早い"][foilWarmupLevel({ ...counts, total }) + 1];
  card.setAttribute("aria-label", `${template.label}。吸い感は${feel}。温まりは${heat}`);
  card.append(el("b", `${total}穴`),
    el("span.vtc-pack-stat", ["吸い感", el("strong", feel)]),
    el("span.vtc-pack-stat", ["温まり", el("strong", heat)]));
}

// VSは配置を決める前に、実際に刺す順と各周の穴数を見せる。図も本番の半径から。
function ringPlan(template) {
  const rings = ringsForTemplate(template);
  return rings.map(ring => {
    const circles = RINGS.map(other =>
      `<circle r="${other.r * 20}" class="${ring.id === other.id ? "on" : ""}"/>`).join("");
    const mark = el("span.sv-foil-mark", { html:
      `<svg viewBox="-18 -18 36 36" aria-hidden="true">${circles}</svg>` });
    return el("span.sv-foil-ring", [mark, ring.label, el("strong", String(ring.targets))]);
  });
}

export const holesView = {
  id: "holes",
  step: "holes",
  // 蓋の通気（stepVent）も同じ工程。配置と穴あけには craftStep があり、結果も穴あけ専用。
  match: (panel) => !!panel.craftResult,
  intro: (bench) => bench.craftTitle === "アルミ穴あけ", // チュートリアルの初回の説明
  persist: true, // 配置選び→穴あけ→結果で本編が部品を作り直しても、同じ画面のまま描き替える（結果の間も開けた穴を残す）
  // 説明のスポットライトの段（craft/tutorial.js）。本編の説明の文を段に分け、アルミ・刺す・開けた穴の数を順に指す
  tutorial: ({ text, lines, extras, mode }) => text === HOLES_HELP ? [
    { target: "foil", say: "穴が多いほど吸いは軽く 少ないほど重くなる" },
    { target: ["cards", "foil"], say: "狙う吸い感に合わせて 配置を選べ" },
    { target: "foil", say: "針先の輪がひし形に重なったら押せ 見送ってもまた狙えるぞ" },
    { target: "poke", label: "浅い穴と大穴は減点 COMBOも途切れるぞ", say: "金色で離せ 押す長さを揃えるんだ" },
    { target: "draw", say: "白い点が今の吸い感 点線の輪が完成予想だ" },
  ] : [
    // 穴あけ中の一覧には操作説明もある。見出しの要約は重ねない。
    ...(extras.some(line => line.label === "狙う")
      ? extras.filter(line => mode !== "drill" || ["狙う", "押し加減"].includes(line.label))
      : [...lines.map((say) => ({ say })), ...extras]).flatMap((line) => sayLines(line.say, mode === "drill" ? 20 : 30)
        .map((say) => ({ ...line, say, target: aimOf(line) }))),
  ],
  create({ hold, icon, sync, cs }) {
    // 目印と穴は動かない層、針（道具・輪・育つ穴）は毎フレーム書き替える軽い層に分ける
    const marks = el("div.vtc-foil-plane", {
      html: '<svg class="vtc-foil-marks" viewBox="-100 -100 200 200" aria-hidden="true"><g></g><g></g></svg>'
        + `<svg class="vtc-foil-live" viewBox="-100 -100 200 200" aria-hidden="true">
      <g class="vtc-needle" style="display: none">
        <circle class="vtc-press-track" r="${PRESS_R}"/><circle class="vtc-press-arc" r="${PRESS_R}" opacity="0" transform="rotate(-90)" stroke-dasharray="${PRESS_LEN.toFixed(2)}" stroke-dashoffset="${PRESS_LEN.toFixed(2)}"/>
        <circle class="vtc-grow-halo" r="0"/><circle class="vtc-grow" r="0"/>
        <circle class="vtc-tip-rim" r="5.2"/><circle class="vtc-tip" r="5.2"/>
        <g class="vtc-needle-tool" transform="rotate(32) translate(0 -5) scale(.27) translate(-50 -92)">${NEEDLE_SHAPE}</g>
      </g></svg>`,
    });
    const [svg, liveSvg] = marks.children;
    const [holeLayer, markerLayer] = svg.children;
    const versus = cs?.practiceKind === "versus";
    const track = versus ? document.createElementNS(svg.namespaceURI, "g") : null;
    if (track) svg.prepend(track);
    const needle = liveSvg.firstElementChild;
    const grow = needle.querySelector(".vtc-grow"), halo = needle.querySelector(".vtc-grow-halo"), pressArc = needle.querySelector(".vtc-press-arc");
    const releaseCue = versus ? document.createElementNS(svg.namespaceURI, "g") : null;
    if (releaseCue) {
      releaseCue.classList.add("sv-foil-release");
      releaseCue.setAttribute("visibility", "hidden");
      releaseCue.innerHTML = '<rect x="-36" y="-12" width="72" height="24" rx="4"/><text y="1"></text>';
      needle.append(releaseCue);
    }
    // 押している指で隠れないよう、針先にもボタンと同じ合図を出す。
    function showCue(zone, point, cue = releaseCue) {
      if (!cue) return;
      attr(cue, "visibility", zone ? "visible" : "hidden");
      if (!zone) return;
      attr(cue, "data-zone", zone);
      const text = VS_CUE[zone];
      if (cue.lastElementChild.textContent !== text) cue.lastElementChild.textContent = text;
      // 外周でも札を盤内に収め、上に置くときは針の持ち手を避ける。
      const x = Math.max(-62, Math.min(62, point.x)) - point.x;
      attr(cue, "transform", `translate(${fixed(x)} ${point.y > 55 ? -45 : 29})`);
    }
    // 初回・配置選び・途中の「？」で同じ拡大見本を使う。停止中の針と配置はそのまま残す。
    const exampleNeedle = versus ? needle.cloneNode(true) : null;
    function showExample(target) {
      const zone = { hold: "under", release: "good", over: "over" }[target];
      if (!zone && target !== "aim") { exampleNeedle.remove(); return; }
      if (!exampleNeedle.isConnected) {
        exampleNeedle.style.display = "";
        exampleNeedle.setAttribute("transform", "translate(0 -6) scale(1.5)");
        liveSvg.append(exampleNeedle);
      }
      exampleNeedle.classList.toggle("pressing", !!zone);
      const dot = exampleNeedle.querySelector(".vtc-grow");
      attr(dot, "class", `vtc-grow ${zone || ""}`);
      attr(dot, "r", String(({ under: HOLE_R.shallow, good: HOLE_R.small, over: HOLE_R.large })[zone] || 0));
      const arc = exampleNeedle.querySelector(".vtc-press-arc");
      const fill = { under: .12, good: .5, over: 1 }[zone] || 0;
      attr(arc, "class", `vtc-press-arc ${zone || ""}`);
      attr(arc, "opacity", zone ? "1" : "0");
      attr(arc, "stroke-dashoffset", fixed(PRESS_LEN * (1 - fill)));
      showCue(zone, { x: 0, y: 0 }, exampleNeedle.querySelector(".sv-foil-release"));
    }
    if (exampleNeedle) {
      exampleNeedle.classList.add("sv-foil-example");
      exampleNeedle.insertAdjacentHTML("afterbegin", '<rect x="-8" y="-8" width="16" height="16" transform="rotate(45)"/>');
    }
    const dots = el("div.vtc-foil-dots"); // 前回の穴の開け直しで押す穴
    const foil = el("div.vtc-foil", { dataset: { test: "vt-holes-foil" } }, [el("img", {
      src: imgFileUrl("ui/making/foil_interactive_top.webp"), alt: "", draggable: "false",
    }), marks, dots]);
    const pic = el("div.vtc-holes-pic", [foil]);

    // ---- 配置選び
    const cards = el("div.vtc-ht-cards", { role: "group", "aria-label": "穴の配置" });
    const infoDraw = el("span"), infoHeat = el("span");
    const plan = versus ? el("div.sv-foil-plan") : null;
    const info = el("div.vtc-packinfo.vtc-ht-info", { role: "status", "aria-live": "polite", dataset: { test: "vt-holes-info" } }, plan ? [el("small", "穴を開ける順番"), plan] : [infoDraw, infoHeat]);
    const start = el("button.vtc-ok.vtc-ht-ok", { type: "button", "aria-label": "この配置で穴あけを始める", dataset: { test: "vt-holes-start" } }, [el("span.vtc-ok-t", { text: "決定" })]);
    const practice = versus ? createHolePractice(hold, NEEDLE_SVG) : null;
    const drill = practice && el("button.sv-foil-practice", {
      type: "button", "aria-haspopup": "dialog", onclick: () => { if (chooser()) practice.open(drill); },
    }, "穴あけを練習");
    const choose = el("div.vtc-ht", [cards, info, drill, start, practice?.dialog]);
    // ---- 穴あけ
    const verb = el("small.vtc-lab", { text: "刺す" });
    const poke = el("button.vtc-ok.vtc-hold.vtc-poke", { type: "button", "aria-label": "刺す（長押し）", dataset: { test: "vt-holes-poke" } }, [
      el("i.vtc-fill"), el("i.vtc-fill-line"), el("span.vtc-ok-t.vtc-tool-t", { html: NEEDLE_SVG }), verb,
    ]);
    const countNum = el("b"), countAll = el("small");
    const currentRing = versus ? el("span.sv-foil-current") : null;
    const count = el("span.vtc-hole-count", { role: "img", dataset: { test: "vt-holes-count" }, html: icon(HOLES_ICON) }, [countNum, countAll, currentRing]);
    const next = el("button.vtc-cta.vtc-hole-next", { type: "button", hidden: true, dataset: { test: "vt-holes-next" } });
    const [where, pressHint, when, releaseHint] = versus
      ? ["① 輪と◆が重なる", "「刺す」を押す", "② 押したまま", "針先に注目"]
      : ["押す位置", "◆ で押す", "押す長さ", "金色で離す"];
    const timing = el("b", pressHint), length = el("b", releaseHint);
    const positionLabel = el("small", where), lengthLabel = el("small", when);
    const sizePanel = el("span", [lengthLabel, length]);
    const judges = el("div.vtc-judges", { "aria-live": "polite", "aria-atomic": "true", dataset: { test: "vt-holes-judge" } }, [
      el("span", [positionLabel, timing]),
      sizePanel,
    ]);
    const streak = el("b", { text: "0" });
    const combo = el("span.vtc-hole-combo", { dataset: { test: "vt-holes-combo" } }, [streak, el("small", { text: "COMBO" })]);
    const punch = el("div.vtc-hp", [judges, poke, count, combo, next]);
    const ctrl = el("div.vtc-holes-ctrl", [choose, punch]);

    let panel = null, active = null, phase = "", countSig = "", cardOptions = null, ctrlSig = "", holeCount = -1;
    let drawnMarkers = null, drawnHoles = 0, previewDots = null, target = null;
    let hasPressed = false, pressedAt = 0, reactRaf = 0, sentDone = false;
    const shown = new WeakMap();
    const attr = (node, name, value) => {
      let values = shown.get(node);
      if (!values) { values = new Map(); shown.set(node, values); }
      if (values.get(name) === value) return;
      values.set(name, value); node.setAttribute(name, value);
    };
    const still = window.matchMedia?.("(prefers-reduced-motion: reduce)");

    function paintPoke(level, fill, zone) {
      const levelValue = level.toFixed(3), fillValue = fill.toFixed(3);
      if (poke.style.getPropertyValue("--level") !== levelValue) poke.style.setProperty("--level", levelValue);
      if (poke.style.getPropertyValue("--fill") !== fillValue) poke.style.setProperty("--fill", fillValue);
      if (poke.dataset.zone !== zone) {
        poke.dataset.zone = zone;
        verb.textContent = versus ? VS_CUE[zone] || "刺す"
          : zone === "good" || zone === "over" ? "離す" : "刺す";
      }
    }

    function renderCursor(snapshot) {
      if (!panel || phase !== "punch" || !pic.isConnected) return;
      const now = performance.now();
      const showTip = !snapshot.hidden;
      const display = showTip ? "" : "none";
      if (needle.style.display !== display) needle.style.display = display;
      if (showTip) {
        const { x, y } = snapshot;
        attr(needle, "transform", `translate(${fixed(x)} ${fixed(y)})`);
        // 針が近い時だけひし形を一回り大きくする。針と判定の座標は動かさない。
        if (target) {
          const near = Math.max(0, 1 - Math.hypot(x - target.x, y - target.y) / 25);
          const scale = still?.matches || document.body.classList.contains("reduce-shake") ? 1 : .8 + .35 * near;
          attr(target.node, "transform", `translate(${fixed(target.x)} ${fixed(target.y)}) scale(${scale.toFixed(2)})`);
        }
        const resting = snapshot.resting;
        if (needle.classList.contains("resting") !== resting) needle.classList.toggle("resting", resting);
      }
      const pressing = showTip && snapshot.pressing;
      if (needle.classList.contains("pressing") !== pressing) needle.classList.toggle("pressing", pressing);
      if (pressing && !pressedAt) {
        flash?.remove();
        flash = null;
        pressedAt = now;
        hasPressed = true;
        attr(judges, "aria-busy", "true");
      }
      if (!pressing) pressedAt = 0;
      const depth = pressing ? snapshot.depth || "shallow" : "";
      // 空打ちでも押した時間は進む。合図は位置が合ったときだけ、判定と同じ深さに従う。
      const missed = versus && pressing && MISSED[active.feedback.timing];
      const zone = missed ? "miss" : ZONES[depth] || "";
      showCue(missed ? "" : zone, snapshot);
      // 色が満ちるまでの間は本編の「浅い」の長さ（PRESS.shallow）。満ちたら金＝離す時
      const t = pressing ? (depth === "shallow" ? Math.min(1, (now - pressedAt) / (PRESS.shallow * 1000)) : 1) : 0;
      const level = pressing ? 1 - (1 - t) ** 2 : 0;
      const fill = pressing ? snapshot.pressed : 0;
      paintPoke(missed ? 0 : level, fill, zone);
      if (poke.classList.contains("live-press") !== pressing) poke.classList.toggle("live-press", pressing);
      const growR = pressing && !missed ? (depth === "shallow" ? HOLE_R.shallow * level : HOLE_R[depth] || HOLE_R.small) : 0;
      attr(grow, "r", growR.toFixed(2));
      attr(grow, "class", `vtc-grow ${zone}`);
      // 深い穴（広い・大きい）のまわりのにじみ（色は深さの帯。filter を使わない太い半透明の輪）と、針先の押し具合の環（連続）
      attr(halo, "r", pressing && !missed && (depth === "wide" || depth === "large") ? (growR + 1.6).toFixed(2) : "0"); // 針先の輪より外に出る深さだけ
      attr(halo, "class", `vtc-grow-halo ${zone}`);
      attr(pressArc, "stroke-dashoffset", (PRESS_LEN * (1 - fill)).toFixed(2));
      attr(pressArc, "class", `vtc-press-arc ${zone}`);
      attr(pressArc, "opacity", pressing && !missed ? "1" : "0");
    }

    function bindPunch(step) {
      if (active === step) return;
      if (active) {
        active.onNeedle = null;
        active.sync = null;
      }
      active = step;
      if (!active) return;
      active.onNeedle = renderCursor;
      active.sync = sync;
      dots.replaceChildren();
      previewDots = drawnMarkers = null;
      holeLayer.replaceChildren();
      drawnHoles = 0;
    }

    const chooser = () => panel?.craftStep?.phase === "choose" && !panel.closest("[inert]") ? panel.craftStep : null;
    start.addEventListener("click", () => chooser()?.confirm());
    hold(poke, () => active && !active.disabled && !panel.closest("[inert]") ? active.press() : null);
    next.addEventListener("click", () => {
      if (!active?.next || panel.closest("[inert]")) return;
      if (active.next === "done") { sentDone = true; next.hidden = true; }
      active.advance();
    });

    // 初回、選択肢が作られる前の1ページだけ見本を映す。操作・計測はまだ始めない。
    let showPlans = false;
    function showControls() {
      const example = phase === "idle" && showPlans;
      if (example && !cards.childElementCount) {
        for (const template of HOLE_TEMPLATES) {
          if (!cs.availableHoleTemplateIds.includes(template.id)) continue;
          const card = el("button.vtc-card.vtc-ht-card", { type: "button", tabIndex: -1, inert: true }, [el("span.vtc-ht-art", { html: patternSvg(template.id) })]);
          fillFoilCard(card, template);
          attr(card, "aria-pressed", String(template.id === DEFAULT_HOLE_TEMPLATE));
          cards.append(card);
        }
      }
      choose.hidden = phase !== "choose" && !example;
      punch.hidden = !choose.hidden;
      if (info.hidden !== example) info.hidden = start.hidden = example;
    }

    function drawTemplate(step, explaining) {
      if (previewDots !== step.dots) {
        previewDots = step.dots;
        track?.replaceChildren();
        plan?.replaceChildren(...ringPlan(step.selected.template));
        holeLayer.replaceChildren();
        target = null;
        const markerHtml = step.selected.reuse ? "" : step.dots.map(({ a, ring }) =>
          `<circle class="vtc-todo" cx="${fixed(Math.cos(a) * ring.r * 100)}" cy="${fixed(Math.sin(a) * ring.r * 100)}" r="${TODO_R}"/>`).join("");
        markerLayer.innerHTML = markerHtml;
        dots.replaceChildren(...(step.selected.reuse ? step.dots.map(dot => el("button.vtc-redo", {
          type: "button", style: dot.position, "aria-label": dot.label,
          dataset: { live: dot.test, key: dot.key, depth: dot.depth },
          onclick: () => { if (chooser() === step) { step.toggle(dot.key); sync(); } },
        }, [el("i")])) : []));
      }
      for (const dot of dots.children) attr(dot, "aria-pressed", String(step.redo.has(dot.dataset.key)));

      if (cardOptions !== step.options) {
        cardOptions = step.options;
        cards.replaceChildren(...step.options.map(item => {
          const art = el("span.vtc-ht-art", { html: patternSvg(item.reuse ? "" : item.template.id) });
          const button = el("button.vtc-card.vtc-ht-card", {
            type: "button", dataset: { live: item.test, test: `vt-${item.test}` }, "aria-label": item.label || item.name,
            onclick: () => { if (chooser() === step) { step.select(item); sync(); } },
          }, [art]);
          if (versus && !item.reuse) {
            fillFoilCard(button, item.template);
          } else {
            button.append(el("b", item.name));
            if (item.holes) button.append(el("small.vtc-ht-holes", { text: item.holes, title: item.label }));
          }
          return button;
        }));
      }
      const paused = !!panel.closest("[inert]");
      step.options.forEach((item, i) => {
        const card = cards.children[i];
        card.disabled = paused;
        card.classList.toggle("recommended", !!item.recommended);
        attr(card, "aria-pressed", String(item === step.selected));
      });
      if (!plan) {
        if (infoDraw.textContent !== step.draw) infoDraw.textContent = step.draw;
        if (infoHeat.textContent !== step.heat) infoHeat.textContent = step.heat;
      }
      start.disabled = !explaining && (paused || step.disabled);
      if (drill) drill.disabled = paused || explaining;
      attr(start, "aria-label", step.startLabel);
      ctrlSig = "choose|";
    }

    // 針より手前を空け、刺し終えた区間を金の線でつなぐ。次の周では新しい線を引き始める。
    function drawRing(ring) {
      if (!track || !ring) return;
      const { r, phase, total, filled } = ring;
      if (currentRing.textContent !== ring.label) currentRing.textContent = ring.label;
      currentRing.classList.toggle("complete", filled === total);
      if (track.dataset.radius !== String(r) || !track.childElementCount) {
        track.dataset.radius = String(r);
        track.setAttribute("transform", `rotate(${fixed(phase * 180 / Math.PI - 180 / total)})`);
        track.innerHTML = `<circle class="sv-foil-orbit" r="${fixed(r * 100)}"/>
          <circle class="sv-foil-seam" r="${fixed(r * 100)}" pathLength="${total}" stroke-dasharray="${total}" stroke-dashoffset="${total}"/>`;
      }
      attr(track.lastElementChild, "stroke-dashoffset", String(total - filled));
      track.classList.toggle("complete", filled === total);
    }

    /** 穴は確定した順に追加し、目印は狙いが変わった時だけ更新する。 */
    function drawFoil({ markers, holes, ring }) {
      if (drawnHoles < holes.length) {
        holeLayer.insertAdjacentHTML("beforeend", holes.slice(drawnHoles).map(({ x, y, depth, good }) => {
          const at = `cx="${fixed(x)}" cy="${fixed(y)}"`;
          const rim = versus && depth === "small"
            ? `<circle class="sv-foil-rim" ${at} r="${HOLE_R.small + 2.8}"/>` : "";
          const size = versus ? ` data-depth="${depth}"` : "";
          return rim + `<circle class="vtc-hole${good ? " good" : ""}"${size} ${at} r="${HOLE_R[depth]}"/>`;
        }).join(""));
        drawnHoles = holes.length;
      }
      if (drawnMarkers === markers) return;
      drawnMarkers = markers;
      drawRing(ring);
      markerLayer.innerHTML = markers.map(({ x, y, next, current }) => {
        if (next) {
          return `<g class="vtc-target" transform="translate(${fixed(x)} ${fixed(y)})"><rect x="${-TARGET / 2}" y="${-TARGET / 2}" width="${TARGET}" height="${TARGET}" transform="rotate(45)"/><circle class="vtc-ideal" r="${HOLE_R.small}"/></g>`;
        }
        return `<circle class="vtc-todo${current ? "" : " later"}" cx="${fixed(x)}" cy="${fixed(y)}" r="${TODO_R}"/>`;
      }).join("");
      const aim = markers.find(marker => marker.next);
      target = aim ? { ...aim, node: markerLayer.querySelector(".vtc-target") } : null;
    }

    /** 左下の開けた数。 */
    function drawCount(holes, total) {
      const sig = `${holes.length}/${total}${currentRing?.textContent ? "、" + currentRing.textContent : ""}`;
      if (sig === countSig) return;
      countSig = sig;
      count.setAttribute("aria-label", `開けた穴 ${sig}`);
      countNum.textContent = String(holes.length);
      countAll.textContent = `/${total}`;
    }

    // 確定した最後の穴にだけ、次の目印と針の後ろで一度だけ光を出す。
    let flash = null;
    function showImpact(hole, good) {
      flash?.remove();
      if (still?.matches || document.body.classList.contains("reduce-shake")) return;
      if (hole.depth === "small" && !good) return; // 位置OK。大きさの二重丸だけ残す
      flash = document.createElementNS(svg.namespaceURI, "g");
      flash.setAttribute("transform", `translate(${fixed(hole.x)} ${fixed(hole.y)})`);
      flash.classList.add("sv-foil-impact");
      flash.innerHTML = good
        ? '<path d="M0 -8v-4 M0 8v4 M-8 0h-4 M8 0h4 M6 6l2 2 M-6 -6l-2 -2 M-6 6l-2 2 M6 -6l2 -2"/>'
        : `<circle r="${HOLE_R[hole.depth] + 2}"/>`;
      holeLayer.append(flash);
    }

    /** 位置と大きさが揃えば「刺す」を光らせる。VSで大きさだけ合った場合は揺らさない。 */
    function react(holes) {
      if (holeCount >= 0 && holes.length > holeCount) {
        const hole = holes.at(-1);
        const good = hole.good && hole.depth === "small";
        if (versus) showImpact(hole, good);
        poke.classList.remove("res-good", "res-off");
        cancelAnimationFrame(reactRaf);
        reactRaf = requestAnimationFrame(() => {
          reactRaf = 0;
          if (!pic.isConnected || (versus && !good && hole.depth === "small")) return;
          poke.classList.add(good ? "res-good" : "res-off");
        });
      }
      holeCount = holes.length;
    }

    // 判定は操作の上に二つだけ。穴に数字や判定札を重ねない。
    function drawFeedback({ timing: mark, depth, combo: chain }, holes = [], pressing = false) {
      const missed = versus && MISSED[mark];
      const action = !mark ? where : missed ? "空打ち（＋0穴）" : "押す位置";
      if (positionLabel.textContent !== action) positionLabel.textContent = action;
      let label = mark ? "押す長さ" : when;
      if (missed) label = pressing ? "一度離して" : "もう一度";
      else if (versus && depth) {
        label = depth === "small" ? "穴の大きさ"
          : LENGTH[depth] + (depth === "shallow" ? " → 長めに" : " → 早めに");
      } else if (!versus && holes.at(-1)?.depth === "shallow" && holes.at(-2)?.depth === "shallow") label = "金色まで長押し";
      if (versus) attr(sizePanel, "data-size", missed ? "" : depth || "");
      if (lengthLabel.textContent !== label) lengthLabel.textContent = label;
      const position = MISSED[mark] || mark || pressHint;
      const size = missed ? (pressing ? "◆を待つ" : "輪と◆を合わせる")
        : (versus ? VS_SIZE : LENGTH)[depth] || (MISSED[mark] ? "―" : releaseHint);
      if (timing.textContent !== position) {
        timing.textContent = position;
        timing.dataset.tone = MISSED[mark] ? "miss" : "hit";
      }
      if (length.textContent !== size) {
        length.textContent = size;
        length.dataset.tone = depth && depth !== "small" ? "miss" : "hit";
      }
      if (streak.textContent !== (chain || "0")) streak.textContent = chain || "0";
    }

    return {
      pic, ctrl,
      spots: { foil, poke, count, cards, start, next, aim: foil, hold: foil, release: foil, over: foil },
      guideStep(step) {
        if (versus) showExample(step?.target);
        // 針を合わせる説明の間は「刺す」。指を離す段でだけ、押し切った金色にする。
        if (phase !== "idle") return;
        if (versus) {
          showPlans = [].concat(step?.target).includes("cards");
          showControls();
        }
        const release = step?.target === (versus ? "release" : "poke");
        paintPoke(release ? 1 : 0, 0, release ? "good" : "");
      },
      coach: () => panel?.craftStep?.coach || ({
        choose: !versus && cards.childElementCount > 3
          ? "穴が多いほど軽くなるぞ 札を左に滑らせると12穴も選べる"
          : "穴が多い・大きいと軽く 少ないと重くなるぞ",
        next: "次はもう一つ内側の目印を狙え",
        done: "タイミングと穴の揃いを見てみよう",
      })[ctrlSig.split("|")[0]] || (holeCount === 0 ? "輪をひし形に合わせろ 見送ってもまた狙えるぞ" : "目印で押せ 毎回同じ長さで離すんだ"),
      showResult(report) {
        const holes = cs?.holes;
        if (!versus || !holes || !report) return;
        const draw = report.items.find(([label]) => label === "吸い感");
        if (!draw || draw.length > 2 || !Number.isFinite(cs.foilForecast)) return;
        const delta = onDrawScale(drawResistance(cs)) - cs.foilForecast;
        if (Math.abs(delta) < 1e-8) {
          draw.push("予想どおり");
          return;
        }
        const reason = delta < 0 ? "穴が広く" : holes.total < holes.targets ? "穴が少なく" : "穴が浅く";
        const shift = delta < 0 ? "軽めに" : "重めに";
        const before = drawLabel(cs.foilForecast);
        draw.push(before === draw[1] ? reason + " 予想より" + shift : "予想は「" + before + "」　" + reason + shift);
      },
      thermo: () => null, // 試作の穴あけは温度計を出さない（箔を真ん中に大きく）
      sync(livePanel, bench) {
        panel = livePanel;
        const explaining = bench?.craftGuide?.open;
        if (!explaining && exampleNeedle?.isConnected) exampleNeedle.remove();
        const step = panel?.craftStep;
        phase = step?.phase || "idle";
        bindPunch(phase === "punch" ? step : null);
        if (phase !== "punch") {
          if (hasPressed) {
            hasPressed = false;
            drawFeedback({});
            attr(judges, "aria-busy", "false");
          }
          pressedAt = 0; sentDone = false;
          needle.style.display = "none";
          attr(grow, "r", "0");
          attr(halo, "r", "0");
          attr(pressArc, "opacity", "0");
          if (releaseCue) attr(releaseCue, "visibility", "hidden");
        }
        ctrl.dataset.phase = pic.dataset.phase = phase;
        if (!explaining || phase !== "idle") showPlans = false;
        showControls();
        if (phase === "choose") {
          drawTemplate(step, explaining);
          return;
        }
        if (!active) {
          // 初回の説明中だけ、押す位置と離すときの色を実際の部品で示す。
          if (explaining && !step) {
            drawFoil({ markers: preview, holes: [] });
            if (sample) {
              attr(needle, "transform", `translate(${fixed(sample.x)} ${fixed(sample.y)})`);
              needle.style.display = "";
            }
          }
          drawCount([], preview.length);
          poke.disabled = !explaining;
          return;
        }
        drawFoil(active);
        renderCursor(active.cursor);
        const { holes, feedback } = active;
        // 初めて押すまでは説明を残す。タイミングと穴の大きさは一緒に読み上げる。
        if (hasPressed && (feedback.depth || !active.cursor.pressing || (versus && MISSED[feedback.timing]))) {
          drawFeedback(feedback, holes, active.cursor.pressing);
          attr(judges, "aria-busy", "false");
        }
        drawCount(holes, active.planned);
        react(holes);
        const paused = !!panel.closest("[inert]");
        const which = paused ? "" : active.next;
        const label = which === "next" ? "次のリングへ" : which === "done" && !sentDone ? "結果へ" : "";
        ctrlSig = `${which}|${label}`;
        next.hidden = !label;
        if (next.textContent !== label) next.textContent = label;
        next.dataset.kind = which;
        // 押し続けて自動確定になった場合も、離すまで押下状態は残す。
        poke.disabled = !explaining && (paused || active.disabled) && !poke.classList.contains("pressing");
      },
      leave() {
        practice?.close();
        cancelAnimationFrame(reactRaf); reactRaf = 0;
        bindPunch(null);
        panel = null;
      },
    };
  },
};
