// 縦画面の作る場面: 穴あけ（試作の holes・VPL27・VPL58・VPL80・VPL90）。上の絵＝アルミ（本編の foil_interactive_top）に、
// まだ開けていない目印の点（真鍮色に白い縁。アルミの銀にも開けた穴の黒にも紛れない・CRN20）・次の目印（大きめのひし形と、ちょうどいい穴の大きさの
// 点線の丸）・開けた穴・針（象牙色の道具と、刺す位置を囲む輪）。押している間は針先で穴が育つ。
// 下＝真ん中に大きな「刺す」（押すと色が下から満ち、満ちたら金＝離す時、深すぎると赤）、左下に開けた数。「刺す」のまわりの点の輪はやめた（CRN21）。
// 本編の runHoles（craft/holes.js）の画面を読んで描く: 目印・穴・針の位置（本編の .foil-target-plane の中の %）、押している長さ（針の --press と
// data-depth）、穴の判定（.foil-hole の種類と深さ）、押した瞬間と離した瞬間の判定（.hr-feedback）。「刺す」は本編の「穴を開ける」（data-test hole-punch）へ長押しのまま
// 中継する（押し始めと離す。押す長さの判定・穴の位置・テンプレート・制限時間は本編のまま）。
// 本編が出す前段と後段も同じ画面で写す: 穴の配置（テンプレート）を選ぶ札と「決定」（hole-template-*・hole-reuse・hole-start。前回の穴の開け直しは
// 絵の穴を押す）、桜井版の「次のリングへ」「結果へ」（hole-next・hole-done）。
// チュートリアルの初回の説明（本編は配置の札の前に開く）の間は、穴あけの形（「刺す」と、既定の配置の数の点）を見せる。説明の間は「刺す」・
// 「決定」を押せる形で見せる（押しても本編へは届かない）。説明のスポットライト（craft/tutorial.js・VPN32）は、アルミ→刺す→開けた穴の数の順に明るく抜く。
import { imgFileUrl } from "../../../core/img-file.js";
import { el } from "../../../core/util.js";
import { textOf } from "../frame.js";
import { PRESS } from "../../../craft/holes_logic.js";
import { HOLE_TEMPLATES, DEFAULT_HOLE_TEMPLATE, ringsForTemplate } from "../../../craft/holes_templates.js";
import { TUTORIAL_STEP_HELP } from "../../../craft/bench-ui.js";
import { sayLines, speech } from "./tutorial.js";

const FOIL = imgFileUrl("ui/making/foil_interactive_top.webp");
// 箔の上の穴の半径（箔の幅を200とした値。試作の HOLE_R）。本編の穴の深さ（.foil-hole の shallow・small・wide・large）ごと
// 2026-12-05 #4874: 旧 3／4／5 は小さすぎて（画面で直径 5〜9px・差は1〜2px）針先の輪の内側に隠れ、浅い／深いの差が見えなかった。
// 実際の穴径比（0.2：1：1.35：1.7）を保ったまま、輪より外へはみ出す大きさへ広げた（判定・採点は本編の HOLE_SIZES のまま変えない）
const HOLE_R = { shallow: 1.6, small: 4.2, wide: 6.4, large: 8.6 };
// まだ開けていない目印の半径と、次の目印のひし形の一辺（同じく箔の幅を200とした値）
const TODO_R = 2.4, TARGET = 15;
// 針先のまわりの押し具合の環（押している長さ 0〜満了を連続で見せる）の半径と一周の長さ
const PRESS_R = 12, PRESS_LEN = 2 * Math.PI * PRESS_R;
const DEPTHS = Object.keys(HOLE_R);
// 「刺す」の白い図形（試作の TOOL_SVG.needle）: 穴あけの道具を少し斜めに。押し具合（--level）で先の方へ突き出る
const NEEDLE_SHAPE = `<path d="M39.5 22C39.5 13.5 44 8 50 8S60.5 13.5 60.5 22V35C60.5 39.5 58 42 55.5 43H44.5C42 42 39.5 39.5 39.5 35Z"/><rect x="43" y="45.5" width="14" height="6" rx="1.5"/><path d="M46.8 53.5H53.2L52.3 82 50 92 47.7 82Z"/>`;
const NEEDLE_SVG = `<svg class="vtc-tool vtc-tool-needle" viewBox="0 0 100 100" aria-hidden="true"><g transform="rotate(32 50 50)"><g class="vtc-gl-needle">${NEEDLE_SHAPE}</g></g></svg>`;
const HOLES_ICON = '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="7.3" r="1.1" class="f"/><circle cx="16.3" cy="10.5" r="1.1" class="f"/><circle cx="14.7" cy="15.7" r="1.1" class="f"/><circle cx="9.3" cy="15.7" r="1.1" class="f"/><circle cx="7.7" cy="10.5" r="1.1" class="f"/>';
// 本編の盤（.foil-target-plane）の中の % → 絵の SVG（-100〜100）
const at = (node) => [(parseFloat(node.style.left) - 50) * 2, (parseFloat(node.style.top) - 50) * 2];
const fixed = (v) => (Number.isFinite(v) ? v : 0).toFixed(1);
const depthOf = (node) => DEPTHS.find((depth) => node.classList.contains(depth)) || "small";
const goodHole = (node) => (node.classList.contains("perfect") || node.classList.contains("good")) && !node.classList.contains("shallow");
const live = (node) => node && !node.disabled && !node.closest("[inert]") ? node : null;
/** 押している長さ（本編の深さ）→ 「刺す」の色（浅い＝白・ちょうどいい＝金・深すぎ＝赤） */
const ZONES = { shallow: "under", small: "good", wide: "over", large: "over" };
// 本編が配置を出す前（初回の説明の間）に見せる点の数（本編の既定の配置 DEFAULT_HOLE_TEMPLATE の穴の数）
const PREVIEW_HOLES = ringsForTemplate(HOLE_TEMPLATES.find((item) => item.id === DEFAULT_HOLE_TEMPLATE) || HOLE_TEMPLATES[0])
  .reduce((sum, ring) => sum + ring.targets, 0);
const MISSED = { MISS: "押し遅れ", EARLY: "早すぎる", LATE: "遅すぎる" };
const LENGTH = { shallow: "短すぎる", small: "ぴったり", wide: "少し長い", large: "長すぎる" };
// 本編の説明（チュートリアルの初回と「？」）。この文の時は段を分けて、指す所を決める
const HOLES_HELP = speech(TUTORIAL_STEP_HELP.holes.detail);
// ほかの文（チュートリアル以外の「？」の本文と、本編 craft/holes.js が足す一覧）は、話している部品を指す。
// 一覧の行は名前で（リングの名前の行はアルミ）、ほかは中身で決める。並びの先は見えている物（配置選びの間は「刺す」が無いので、操作の段）
const AIM_BY_LABEL = { 狙う: "foil", 押し加減: "poke", ズレたとき: "foil", 採点: "count", 技: "poke", 感: "poke" };
const AIM = [[/リング/, ["next", "count"]], [/テンプレート/, "cards"], [/開始/, "start"], [/押し|離す/, "poke"], [/時間/, "count"]];
const aimOf = ({ label, say }) => label ? AIM_BY_LABEL[label] || "foil" : AIM.find(([pattern]) => pattern.test(say))?.[1] || "foil";

/** テンプレートの札の小さな絵（本編のテンプレートのリングと穴の数から。箔の丸に点） */
function patternSvg(id) {
  const template = HOLE_TEMPLATES.find((item) => item.id === id);
  const dots = template ? ringsForTemplate(template).flatMap(({ r, targets }) => Array.from({ length: targets }, (_, i) => {
    const a = 2 * Math.PI * i / targets - Math.PI / 2;
    return `<circle cx="${(24 + 19 * r * Math.cos(a)).toFixed(2)}" cy="${(24 + 19 * r * Math.sin(a)).toFixed(2)}" r="1.3"/>`;
  })).join("") : "";
  return `<svg class="vtc-ht-mark" viewBox="0 0 48 48" aria-hidden="true"><circle class="vtc-ht-disc" cx="24" cy="24" r="21"/>${dots}</svg>`;
}

export const holesView = {
  id: "holes",
  step: "holes",
  // 蓋の通気（stepVent。同じ holes の工程）とは、穴あけの部品（配置の札・アルミ）があるかで見分ける。結果の札だけの時も穴あけ（通気は結果を出さない）
  match: (panel) => !!panel.querySelector('[data-test="hole-start"], [data-test="hole-punch"], [data-test="foil"]')
    || !!panel.querySelector(":scope > .result-card"),
  intro: (bench) => bench.querySelector(".bench-title")?.textContent.trim() === "アルミ穴あけ", // チュートリアルの初回の説明
  persist: true, // 配置選び→穴あけ→結果で本編が部品を作り直しても、同じ画面のまま描き替える（結果の間も開けた穴を残す）
  // 説明のスポットライトの段（craft/tutorial.js）。本編の説明の文を段に分け、アルミ・刺す・開けた穴の数を順に指す
  tutorial: ({ text, lines, extras, mode }) => text === HOLES_HELP ? [
    { target: "foil", say: "穴が多いほど吸いは軽く、少ないほど重くなる" },
    { target: ["cards", "foil"], say: "狙う吸い感に合わせて、配置を選べ" },
    { target: "foil", say: "針先の輪がひし形に重なったら押せ" },
    { target: "poke", say: "金色で離せ。押す長さを揃えるんだ" },
    // 「左下は開けた穴の数だ。外した目印には穴が開かないぞ」は、画面で分かるので省いた（TRIM12）
    { target: "draw", say: "白い点が今の吸い感、点線の輪が完成予想だ" },
  ] : [
    // 一覧の行は、二文以上なら一文ずつの段にする（2行に収める）
    ...(mode === "drill" && extras.some(line => line.label === "狙う")
      ? extras.filter(line => ["狙う", "押し加減"].includes(line.label))
      : [...lines.map((say) => ({ say })), ...extras]).flatMap((line) => sayLines(line.say).map((say) => ({ ...line, say, target: aimOf(line) }))),
  ],
  create({ hold, relay, icon }) {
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
    const needle = liveSvg.firstElementChild;
    const grow = needle.querySelector(".vtc-grow"), halo = needle.querySelector(".vtc-grow-halo"), pressArc = needle.querySelector(".vtc-press-arc");
    const dots = el("div.vtc-foil-dots"); // 前回の穴の開け直しで押す穴
    const foil = el("div.vtc-foil", { dataset: { test: "vt-holes-foil" } }, [el("img", { src: FOIL, alt: "", draggable: "false" }), marks, dots]);
    const pic = el("div.vtc-holes-pic", [foil]);

    // ---- 配置選び
    const cards = el("div.vtc-ht-cards", { role: "group", "aria-label": "穴の配置" });
    const infoDraw = el("span"), infoHeat = el("span");
    const info = el("div.vtc-packinfo.vtc-ht-info", { role: "status", "aria-live": "polite", dataset: { test: "vt-holes-info" } }, [infoDraw, infoHeat]);
    const start = el("button.vtc-ok.vtc-ht-ok", { type: "button", "aria-label": "この配置で穴あけを始める", dataset: { test: "vt-holes-start" } }, [el("span.vtc-ok-t", { text: "決定" })]);
    const choose = el("div.vtc-ht", [cards, info, start]);
    // ---- 穴あけ
    const verb = el("small.vtc-lab", { text: "刺す" });
    const poke = el("button.vtc-ok.vtc-hold.vtc-poke", { type: "button", "aria-label": "刺す（長押し）", dataset: { test: "vt-holes-poke" } }, [
      el("i.vtc-fill"), el("i.vtc-fill-line"), el("span.vtc-ok-t.vtc-tool-t", { html: NEEDLE_SVG }), verb,
    ]);
    const countNum = el("b"), countAll = el("small");
    const count = el("span.vtc-hole-count", { role: "img", dataset: { test: "vt-holes-count" }, html: icon(HOLES_ICON) }, [countNum, countAll]);
    const next = el("button.vtc-pill.vtc-hole-next", { type: "button", hidden: true, dataset: { test: "vt-holes-next" } });
    const timing = el("b", { text: "◆ で押す" }), length = el("b", { text: "金色で離す" });
    const judges = el("div.vtc-judges", { "aria-live": "polite", "aria-atomic": "true", dataset: { test: "vt-holes-judge" } }, [
      el("span", [el("small", { text: "押す位置" }), timing]),
      el("span", [el("small", { text: "押す長さ" }), length]),
    ]);
    const streak = el("b", { text: "0" });
    const combo = el("span.vtc-hole-combo", { dataset: { test: "vt-holes-combo" } }, [streak, el("small", { text: "COMBO" })]);
    const punch = el("div.vtc-hp", [judges, poke, count, combo, next]);
    const ctrl = el("div.vtc-holes-ctrl", [choose, punch]);

    let panel = null, sourceBench = null, phase = "", countSig = "", cardSig = "", ctrlSig = "", holeCount = -1;
    let foilSig = "", holeParts = [], markerHtml = "", redoSig = "";
    let hasPressed = false, pressedAt = 0, raf = 0, reactRaf = 0, sentDone = false, cursor = null, foilDirty = true;
    const shown = new WeakMap();
    const attr = (node, name, value) => {
      let values = shown.get(node);
      if (!values) { values = new Map(); shown.set(node, values); }
      if (values.get(name) === value) return;
      values.set(name, value); node.setAttribute(name, value);
    };
    const wake = () => { if (!raf && phase === "punch" && panel) raf = requestAnimationFrame(frame); };
    const one = (selector) => panel?.querySelector(selector) || null;
    const plane = () => one('[data-test="foil"] .foil-target-plane') || one('[data-test="hole-preview"] .foil-target-plane');
    const isFxNoise = (node) => node?.nodeType === 1 && (node.classList.contains("fx-layer") || !!node.closest?.(".fx-layer"));
    const cursorKey = (node) => node
      ? `${node.style.left}|${node.style.top}|${node.className}|${node.hidden}|${node.dataset.depth}|${node.style.getPropertyValue("--press")}`
      : "";
    let cursorSignature = "";
    let lastNeedleState = null, target = null;
    const still = window.matchMedia?.("(prefers-reduced-motion: reduce)");

    function renderCursor(now, snapshot = null) {
      if (!panel || phase !== "punch" || !pic.isConnected) return;
      const hidden = snapshot ? !!snapshot.hidden : !cursor || cursor.hidden;
      const showTip = !hidden && !!cursor;
      const display = showTip ? "" : "none";
      if (needle.style.display !== display) needle.style.display = display;
      if (showTip) {
        // 針（道具・輪・育つ穴）はまとめて本編の判定の座標（針の left/top）へ動かす。本編が針を動かしたその場で写す（#4819）
        const [x, y] = at(cursor);
        attr(needle, "transform", `translate(${fixed(x)} ${fixed(y)})`);
        // 針が近い時だけひし形を一回り大きくする。針と判定の座標は動かさない。
        if (target) {
          const near = Math.max(0, 1 - Math.hypot(x - target.x, y - target.y) / 25);
          const scale = still?.matches || document.body.classList.contains("reduce-shake") ? 1 : .8 + .35 * near;
          attr(target.node, "transform", `translate(${fixed(target.x)} ${fixed(target.y)}) scale(${scale.toFixed(2)})`);
        }
        const resting = snapshot && typeof snapshot.resting === "boolean" ? snapshot.resting : cursor.classList.contains("resting");
        if (needle.classList.contains("resting") !== resting) needle.classList.toggle("resting", resting);
      }
      const pressing = showTip && (snapshot && typeof snapshot.pressing === "boolean" ? snapshot.pressing : cursor.classList.contains("pressing"));
      if (needle.classList.contains("pressing") !== pressing) needle.classList.toggle("pressing", pressing);
      if (pressing && !pressedAt) {
        pressedAt = now;
        hasPressed = true;
        attr(judges, "aria-busy", "true");
      }
      if (!pressing) pressedAt = 0;
      const depth = pressing ? ((snapshot && snapshot.depth !== undefined ? snapshot.depth : cursor.dataset.depth) || "shallow") : "";
      const zone = ZONES[depth] || "";
      // 色が満ちるまでの間は本編の「浅い」の長さ（PRESS.shallow）。満ちたら金＝離す時
      const t = pressing ? (depth === "shallow" ? Math.min(1, (now - pressedAt) / (PRESS.shallow * 1000)) : 1) : 0;
      const level = pressing ? 1 - (1 - t) ** 2 : 0;
      const fill = pressing ? Math.max(0, Math.min(1, snapshot && Number.isFinite(snapshot.pressed) ? snapshot.pressed : parseFloat(cursor.style.getPropertyValue("--press")) || 0)) : 0;
      const levelValue = level.toFixed(3), fillValue = fill.toFixed(3);
      if (poke.style.getPropertyValue("--level") !== levelValue) poke.style.setProperty("--level", levelValue);
      if (poke.style.getPropertyValue("--fill") !== fillValue) poke.style.setProperty("--fill", fillValue);
      if (poke.dataset.zone !== zone) {
        poke.dataset.zone = zone;
        verb.textContent = zone === "good" || zone === "over" ? "離す" : "刺す";
      }
      if (poke.classList.contains("live-press") !== pressing) poke.classList.toggle("live-press", pressing);
      const growR = pressing ? (depth === "shallow" ? HOLE_R.shallow * level : HOLE_R[depth] || HOLE_R.small) : 0;
      attr(grow, "r", growR.toFixed(2));
      attr(grow, "class", `vtc-grow ${zone}`);
      // 深い穴（広い・大きい）のまわりのにじみ（色は深さの帯。filter を使わない太い半透明の輪）と、針先の押し具合の環（連続）
      attr(halo, "r", pressing && (depth === "wide" || depth === "large") ? (growR + 1.6).toFixed(2) : "0"); // 針先の輪より外に出る深さだけ
      attr(halo, "class", `vtc-grow-halo ${zone}`);
      attr(pressArc, "stroke-dashoffset", (PRESS_LEN * (1 - fill)).toFixed(2));
      attr(pressArc, "class", `vtc-press-arc ${zone}`);
      attr(pressArc, "opacity", pressing ? "1" : "0");
    }

    function bindCursor(nextCursor) {
      if (cursor === nextCursor) return;
      if (cursor && cursor._onNeedle === onNeedle) cursor._onNeedle = null;
      cursor = nextCursor;
      if (cursor) cursor._onNeedle = onNeedle;
    }

    function onNeedle(snapshot) {
      lastNeedleState = snapshot;
      cursorSignature = cursorKey(cursor);
      renderCursor(performance.now(), snapshot);
    }

    const sourceObserver = new MutationObserver((changes) => {
      let sawCursor = false;
      for (const change of changes) {
        if (change.type === "childList") {
          if (change.target.closest?.(".fx-layer")) continue;
          const allNoise = [...change.addedNodes, ...change.removedNodes].every(isFxNoise);
          if (!allNoise) {
            foilDirty = true;
            bindCursor(plane()?.querySelector(".foil-cursor") || null);
            sawCursor = true;
          }
          continue;
        }
        if (change.target === cursor) {
          sawCursor = true;
        } else if (!change.target.closest?.(".hr-time-bar, .fx-layer")) {
          foilDirty = true;
        }
      }
      if (!sawCursor) return;
      const signature = cursorKey(cursor);
      if (signature === cursorSignature) return;
      cursorSignature = signature;
      lastNeedleState = null;
      renderCursor(performance.now()); // 本編が針を DOM だけで動かした時も、次のフレームを待たずに写す（#4819）
      wake();
    });

    hold(poke, () => live(one('[data-test="hole-punch"]')));
    start.addEventListener("click", () => { const target = live(one('[data-test="hole-start"]')); if (target) relay(target); });
    next.addEventListener("click", () => {
      const target = live(one('[data-test="hole-next"]')) || live(one('[data-test="hole-done"]'));
      if (!target) return;
      // 「結果へ」は本編が結果の札を出すまで少し間がある（その間も本編のボタンは押せる形のまま）。二度押さないよう、押したら隠す
      if (target.dataset.test === "hole-done") { sentDone = true; next.hidden = true; }
      relay(target);
    });
    cards.addEventListener("click", (event) => {
      const card = event.target.closest(".vtc-card");
      const target = card && live(one(`[data-test="${card.dataset.live}"]`));
      if (target) relay(target);
    });
    dots.addEventListener("click", (event) => {
      const dot = event.target.closest(".vtc-redo");
      const target = dot && live(one(`[data-test="${dot.dataset.live}"]`));
      if (target) relay(target);
    });

    /** 絵: 目印・穴・針先（本編の盤から）。前回の穴の開け直しの穴は押せるボタンにする。 */
    function drawFoil() {
      foilDirty = false;
      const host = plane();
      if (!host) return; // 結果の札だけの間などは、最後に描いた箔を残す
      const markers = [...host.querySelectorAll(".foil-marker")];
      const holes = [...host.querySelectorAll(".foil-holes > .foil-hole")];
      const redo = [...host.querySelectorAll(".foil-reuse-dot")];
      const nextRedo = JSON.stringify(redo.map((node) => [node.style.left, node.style.top, node.dataset.test, node.getAttribute("aria-pressed"),
        node.getAttribute("aria-label"), node.querySelector(".foil-hole")?.className]));
      const nextFoil = JSON.stringify([holes, markers].map(group => group.map(node => [node.style.left, node.style.top, node.className])));
      if (foilSig === nextFoil && redoSig === nextRedo) return;
      foilSig = nextFoil;
      const parts = holes.map((hole) => {
        const [x, y] = at(hole);
        return `<circle class="vtc-hole${goodHole(hole) ? " good" : ""}" cx="${fixed(x)}" cy="${fixed(y)}" r="${HOLE_R[depthOf(hole)]}"/>`;
      });
      if (parts.length < holeParts.length || holeParts.some((part, i) => part !== parts[i])) {
        holeLayer.innerHTML = parts.join("");
      } else if (parts.length > holeParts.length) {
        holeLayer.insertAdjacentHTML("beforeend", parts.slice(holeParts.length).join(""));
      }
      holeParts = parts;
      const nextMarkers = markers.map((marker) => {
        const [x, y] = at(marker);
        if (marker.classList.contains("next")) {
          return `<g class="vtc-target" transform="translate(${fixed(x)} ${fixed(y)})"><rect x="${-TARGET / 2}" y="${-TARGET / 2}" width="${TARGET}" height="${TARGET}" transform="rotate(45)"/><circle class="vtc-ideal" r="${HOLE_R.small}"/></g>`;
        }
        return `<circle class="vtc-todo${marker.classList.contains("cur") || marker.classList.contains("planned") ? "" : " later"}" cx="${fixed(x)}" cy="${fixed(y)}" r="${TODO_R}"/>`;
      }).join("");
      if (markerHtml !== nextMarkers) {
        markerHtml = nextMarkers;
        markerLayer.innerHTML = markerHtml;
        const node = markerLayer.querySelector(".vtc-target");
        const [x, y] = node ? at(markers.find(marker => marker.classList.contains("next"))) : [];
        target = node ? { node, x, y } : null;
      }
      if (redoSig === nextRedo) return;
      redoSig = nextRedo;
      dots.replaceChildren(...redo.map((dot) => {
        const hole = dot.querySelector(".foil-hole");
        return el("button.vtc-redo", { type: "button", style: { left: dot.style.left, top: dot.style.top }, "aria-pressed": dot.getAttribute("aria-pressed") || "false",
          "aria-label": dot.getAttribute("aria-label") || "開け直す", dataset: { live: dot.dataset.test, depth: hole ? depthOf(hole) : "small" } }, [el("i")]);
      }));
    }

    /** 毎フレーム: 針先・押している長さ（外部から DOM が書き替わった時の予備経路）。 */
    function frame(now) {
      raf = 0;
      if (!panel || phase !== "punch" || !pic.isConnected) return;
      renderCursor(now, lastNeedleState);
      if (cursor && !cursor.hidden && cursor.classList.contains("pressing") && cursor._onNeedle !== onNeedle) {
        raf = requestAnimationFrame(frame);
      }
    }

    /** 左下の開けた数。 */
    function drawCount(holes, total) {
      const sig = `${holes.length}/${total}`;
      if (sig === countSig) return;
      countSig = sig;
      count.setAttribute("aria-label", `開けた穴 ${sig}`);
      countNum.textContent = String(holes.length);
      countAll.textContent = `/${total}`;
    }

    /** 穴が1つ増えた時、「刺す」を光らせる（ちょうどいい穴＝金の光、そのほか＝小さく揺れる）。 */
    function react(holes) {
      if (holeCount >= 0 && holes.length > holeCount) {
        const hole = holes.at(-1);
        const good = goodHole(hole) && depthOf(hole) === "small";
        poke.classList.remove("res-good", "res-off");
        cancelAnimationFrame(reactRaf);
        reactRaf = requestAnimationFrame(() => {
          reactRaf = 0;
          if (pic.isConnected) poke.classList.add(good ? "res-good" : "res-off");
        });
      }
      holeCount = holes.length;
    }

    // 判定は操作の上に二つだけ。穴に数字や判定札を重ねない。
    function drawFeedback({ timing: mark, depth, combo: chain }) {
      const position = MISSED[mark] || mark || "◆ で押す";
      const size = LENGTH[depth] || (MISSED[mark] ? "―" : "金色で離す");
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
      spots: { foil, poke, count, cards, start, next },
      coach: () => textOf(panel?.querySelector(".ht-lesson-coach")) || ({
        choose: "穴が多いほど軽く、少ないほど重くなるぞ。",
        next: "次はもう一つ内側の目印を狙え。",
        done: "タイミングと穴の揃いを見てみよう。",
      })[ctrlSig.split("|")[0]] || (holeCount === 0 ? "針は時計回りだ。輪をひし形に合わせろ。" : "目印で押せ。毎回同じ長さで離すんだ。"),
      thermo: () => null, // 試作の穴あけは温度計を出さない（箔を真ん中に大きく）
      sync(livePanel, bench) {
        const panelChanged = panel !== livePanel;
        const previousPhase = phase, previousCursorSignature = cursorSignature;
        if (sourceBench !== bench) {
          sourceBench?.removeAttribute("data-portrait-holes");
          sourceBench = bench || null;
          sourceBench?.setAttribute("data-portrait-holes", "");
        }
        if (panelChanged) {
          foilDirty = true;
          sourceObserver.disconnect();
          if (livePanel) sourceObserver.observe(livePanel, { subtree: true, childList: true, attributes: true,
            attributeFilter: ["style", "class", "hidden", "data-depth", "aria-pressed"] });
        }
        panel = livePanel;
        // 説明の間は、説明が指す「刺す」「決定」を押せる形で見せる（本編のボタンが無い・止まっているので、押しても何も起きない）
        const explaining = !!bench?.querySelector(".bench-guide")?.open;
        const choosing = !!one('[data-test="hole-start"]');
        if (choosing) sentDone = false; // 同じ工程のやり直し
        const punching = !!one('[data-test="hole-punch"]');
        phase = choosing ? "choose" : punching ? "punch" : phase || "idle";
        if (phase !== previousPhase) foilDirty = true;
        if (phase !== "punch") {
          if (hasPressed) {
            hasPressed = false;
            drawFeedback({});
            attr(judges, "aria-busy", "false");
          }
          cancelAnimationFrame(raf); raf = 0; pressedAt = 0;
          needle.style.display = "none";
          attr(grow, "r", "0");
          attr(halo, "r", "0");
          attr(pressArc, "opacity", "0");
        }
        ctrl.dataset.phase = pic.dataset.phase = phase;
        choose.hidden = phase !== "choose";
        punch.hidden = phase === "choose";
        if (foilDirty) drawFoil();
        bindCursor(plane()?.querySelector(".foil-cursor") || null);
        cursorSignature = cursorKey(cursor);
        if (phase === "punch" && (panelChanged || phase !== previousPhase || cursorSignature !== previousCursorSignature)) {
          lastNeedleState = null;
          renderCursor(performance.now());
        }
        if (phase === "choose") {
          const options = [...panel.querySelectorAll(".ht-option, .hole-reuse")];
          // 札は大きく「軽くする／普通／重くする」、下に小さく穴の数。リング別の内訳は各札の読み上げに残す。
          const items = options.map((node) => ({ live: node.dataset.test, name: textOf(node.querySelector(".btn-label")) || textOf(node),
            holes: node.dataset.holes, label: node.getAttribute("aria-label") || "",
            on: node.getAttribute("aria-pressed") === "true", off: !live(node), recommended: node.dataset.recommended === "true",
            id: (node.dataset.test || "").replace(/^hole-template-/, "") }));
          const nextCards = JSON.stringify(items.map((item) => [item.live, item.name, item.holes]));
          if (nextCards !== cardSig) {
            cardSig = nextCards;
            cards.replaceChildren(...items.map((item) => el("button.vtc-card.vtc-ht-card", { type: "button", dataset: { live: item.live, test: `vt-${item.live}` }, "aria-label": item.label || item.name }, [
              el("span.vtc-ht-art", { html: item.live === "hole-reuse" ? patternSvg("") : patternSvg(item.id) }), el("b", { text: item.name }),
              item.holes ? el("small.vtc-ht-holes", { text: item.holes, title: item.label }) : null,
            ])));
          }
          items.forEach((item, i) => {
            const card = cards.children[i];
            card.disabled = item.off;
            card.classList.toggle("recommended", item.recommended);
            card.setAttribute("aria-pressed", String(item.on));
          });
          for (const [node, selector] of [[infoDraw, ".ht-draw"], [infoHeat, ".ht-heat"]]) {
            const label = textOf(one(selector));
            if (node.textContent !== label) node.textContent = label;
          }
          const go = one('[data-test="hole-start"]');
          start.disabled = !explaining && !live(go);
          start.setAttribute("aria-label", textOf(go?.querySelector(".btn-label")) || "この配置で穴あけを始める");
          ctrlSig = "choose|";
          return;
        }
        const host = plane();
        if (host) {
          const holes = [...host.querySelectorAll(".foil-holes > .foil-hole")];
          const feedback = one('[data-test="hole-feedback"]')?.dataset;
          const total = Number(feedback?.planned) || holes.length + host.querySelectorAll(".foil-markers > .foil-marker").length;
          // 初めて押すまでは、目印を通過しても操作の案内を残す。
          // 押す位置と長さは一緒に読み上げる。最後の穴は深さの確定時に針の更新が止まる。
          if (feedback && hasPressed && (feedback.depth || !cursor?.classList.contains("pressing"))) {
            drawFeedback(feedback);
            attr(judges, "aria-busy", "false");
          }
          drawCount(holes, total);
          react(holes);
          // 桜井版の「次のリングへ」「結果へ」は本編で押せる時だけ出す。
          const ring = live(one('[data-test="hole-next"]')), done = live(one('[data-test="hole-done"]'));
          const which = ring ? "next" : done ? "done" : "";
          const label = ring ? textOf(ring) : done && !sentDone ? "結果へ" : "";
          ctrlSig = `${which}|${label}`;
          next.hidden = !label;
          if (next.textContent !== label) next.textContent = label;
          next.dataset.kind = which;
          // 押している間は止めない（押しすぎで本編が先に刺し抜けても、指を離すまでボタンを生かす）
          poke.disabled = !explaining && !live(one('[data-test="hole-punch"]')) && !poke.classList.contains("pressing");
        } else {
          // 本編の盤が無い間（チュートリアルの初回の説明は配置の札の前）は、既定の配置の数の点を、まだ開けていない形で見せる
          if (phase === "idle") drawCount([], PREVIEW_HOLES);
          poke.disabled = !explaining && !poke.classList.contains("pressing");
        }
      },
      leave() {
        cancelAnimationFrame(raf); raf = 0;
        cancelAnimationFrame(reactRaf); reactRaf = 0;
        bindCursor(null);
        sourceBench?.removeAttribute("data-portrait-holes");
        sourceBench = null;
        panel = null;
        sourceObserver.disconnect();
      },
    };
  },
};
