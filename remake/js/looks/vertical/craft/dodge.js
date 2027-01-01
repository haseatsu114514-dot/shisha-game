// 心、雑念、時計と操作部品は本編と同じ要素を使う。回転・小窓・終了時は元の位置へ戻す。
import { el } from "../../../core/util.js";
import { setText, setData } from "../../../core/dom-write.js";
import { sessionAtBench } from "../../../craft/session.js";
import { waveColors } from "../../../craft/steam-art.js";
import { MIND_LABELS } from "../../../craft/steam-mind.js";
import { setPortraitDodgeRatio } from "../../../craft/dodge-field.js";
import { RUNAWAY_HIT_GUIDE } from "../../../craft/runaway-cells.js";
import { portraitTools } from "./art.js";

const PAD_LAYOUT_KEY = "suien.verticalDodgePadLayout";
const PAD_LAYOUTS = [["default", "標準"], ["mirror", "左右反転"]];

function dial() {
  return el("div.vtc-dodge-dial", { "aria-hidden": "true", html: `<svg viewBox="-160 -160 320 320" fill="none" stroke="currentColor">
    <defs>
      <!-- 白い下地が残る輪郭だけを内側へ詰め、毛先には薄い墨色の縁を残す。 -->
      <filter id="vtc-hajime-edge" color-interpolation-filters="sRGB">
        <feMorphology in="SourceAlpha" operator="erode" radius="1.5" result="core"/>
        <feFlood flood-color="#191626" flood-opacity=".55" result="ink"/>
        <feComposite in="ink" in2="SourceAlpha" operator="in" result="outline"/>
        <feComposite in="SourceGraphic" in2="core" operator="in" result="portrait"/>
        <feComposite in="portrait" in2="outline" operator="over"/>
      </filter>
    </defs>
    <circle r="150" stroke-width=".7"/><circle r="142" stroke-width="5" stroke-dasharray=".85 6.12"/>
    <circle r="130" stroke-width=".55"/><circle r="115" stroke-dasharray="2 8" opacity=".5"/>
    ${Array.from({ length: 12 }, (_, i) => `<g transform="rotate(${i * 30})"><path d="M0 -157 3 -150 0 -143 -3 -150Z" fill="currentColor"/><path d="M0 -139V-124"/></g>`).join("")}
    <path d="M-150 0H150 M0 -150V150" stroke-width=".5" opacity=".5"/></svg>` });
}

// 芯と光を一枚の小さな絵にまとめ、同種の全弾で共用。弾本体の測定寸法は変えない。
function light(color, shape) {
  const image = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-28 -28 56 56">
    <radialGradient id="halo">
      <stop offset=".2" stop-color="${color}" stop-opacity=".82"/>
      <stop offset=".53" stop-color="${color}" stop-opacity=".25"/>
      <stop offset="1" stop-color="${color}" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="pearl">
      <stop offset=".36" stop-color="white"/>
      <stop offset=".56" stop-color="${color}"/>
      <stop offset=".82" stop-color="${color}"/>
      <stop offset="1" stop-color="#26103d"/>
    </radialGradient>
    <circle r="27" fill="url(#halo)"/>
    <g stroke-linejoin="round">
      <g stroke="#120c26" stroke-width="4">${shape}</g>
      <g fill="url(#pearl)" stroke="#fff" stroke-width="1.2">${shape}</g>
    </g>
    <circle r="3.3" fill="white"/><circle cx="-4" cy="-4" r="1.35" fill="#fff"/></svg>`;
  return `url("data:image/svg+xml,${encodeURIComponent(image)}")`;
}

function lights(pic, stage) {
  const [orb, spark] = waveColors(stage);
  const images = {
    orb: light(orb, '<circle r="7.5"/>'),
    spark: light(spark, '<path d="M0-12Q3-5 6-5L11 0 6 5Q3 5 0 12Q-3 5-6 5L-11 0-6-5Q-3-5 0-12Z"/>'),
    crystal: light("#ffc552", '<path d="M0-12L9 0 0 12-9 0Z"/>'),
    coal: light("#ff7966", '<circle r="10"/>'),
    smoke: light("#c2a3ff", '<circle r="13"/>'),
  };
  for (const [type, image] of Object.entries(images)) pic.style.setProperty("--vtc-bullet-" + type, image);
}

// 盤と入力要素は作り直さずに配置（標準／左右反転）だけを変える。本編の設定・セーブからは独立。
function padLayouts(ctrl, persist) {
  const buttons = PAD_LAYOUTS.map(([id, text]) => el("button", {
    type: "button", text, dataset: { layout: id },
    onclick() {
      if (ctrl.querySelector(".dodge-pad.held")) return;
      select(id);
      if (!persist) return;
      try { localStorage.setItem(PAD_LAYOUT_KEY, id); } catch { /* 保存不可でもこの一台では使える */ }
    },
  }));
  function select(id) {
    ctrl.dataset.layout = PAD_LAYOUTS.some(([name]) => name === id) ? id : "default";
    for (const button of buttons) {
      button.setAttribute("aria-pressed", String(button.dataset.layout === ctrl.dataset.layout));
    }
  }
  let saved;
  if (persist) {
    try { saved = localStorage.getItem(PAD_LAYOUT_KEY); } catch { /* 初期配置を使う */ }
  }
  select(saved);
  const layouts = el("div.vtc-dodge-layouts", { role: "group", "aria-label": "操作パッドの配置" }, buttons);
  ctrl.append(layouts);
  return layouts;
}

/**
 * 雑念をよけている間は、指の動きをブラウザに渡さない（ページのスクロール・引っ張って更新・画面端からの「戻る」）。
 * スティックの少し外から滑らせても、途中で操作が切れない。説明・結果・ダイアログは今までどおり送れる。
 */
function holdPage(areas) {
  const stop = new AbortController();
  const listen = (target, type, free) => target.addEventListener(type, event => {
    if (event.cancelable && !event.target.closest?.(free)) event.preventDefault();
  }, { passive: false, signal: stop.signal });
  listen(document, "touchmove", "dialog, .vtc-tut, .vtc-result");
  // ボタンのクリックは残し、盤と操作盤の余白から始まる指だけを最初から受け取る。
  for (const area of areas) listen(area, "touchstart", "button, a, .steam-warmup, .vtc-tut, .vtc-result");
  return () => stop.abort();
}

/**
 * 盤を置く枠（.vtc-dodge-arena）の縦横比。本編が盤の寸法を決める時（工程の部品を出す前）に読むので、その時の作る場面は前の工程の形か、
 * まだ出ていない。雑念よけの形の作る場面を見えないまま外枠（作る場面は外枠いっぱい）に置いて、同じ CSS で枠を測る。縦の外枠が無い時は 1（正方形）。
 */
function arenaRatio() {
  const host = document.querySelector(".vt-shell");
  if (!host) return 1;
  const arena = el("div.vtc-dodge-arena");
  const probe = el("div.vtc", { "aria-hidden": "true", dataset: { step: "dodge" }, style: { visibility: "hidden", pointerEvents: "none" } },
    [el("div.vtc-pic", [arena])]);
  host.append(probe);
  const { width, height } = arena.getBoundingClientRect();
  probe.remove();
  return width > 0 && height > 0 ? width / height : 1;
}
setPortraitDodgeRatio(arenaRatio);

const GUIDE_SPOTS = [["白丸", "core"], ["リフレッシュ", "refresh"], ["精密", "precision"], ["スティック", "pad"], ["ハート", "core"]];

export const dodgeView = {
  id: "dodge", step: "steam",
  match: panel => !!panel.querySelector(":scope > .steam"),
  tutorial: ({ lines, extras }) => [
    ...lines.map(say => {
      const target = GUIDE_SPOTS.find(([word]) => say.includes(word))?.[1] ?? "field";
      const label = say.includes("白丸") ? "飛んでくる弾が雑念だ 時間切れまでよけろ"
        : say.includes("ペナルティ") || say.includes("暴走マス") ? RUNAWAY_HIT_GUIDE
        : target === "refresh" ? "使い切ると8秒で補充される" : "";
      return { say, target, label };
    }),
    ...extras.map(line => ({ target: "controls", ...line })),
  ],
  create({ cs }) {
    const outcome = el("strong.vtc-dodge-outcome", { hidden: true });
    const sky = dial();
    const mind = el("b"), hits = el("b");
    const versus = cs?.practiceKind === "versus";
    const time = el(versus ? "div.sv-steam-clock" : "div", [el("small", versus ? "蒸らし" : "残り時間")]);
    const left = versus ? el("b") : null;
    const status = el("div.vtc-dodge-status", versus ? [
      el("div.sv-dodge-face", [
        ...(cs.mindPortraits?.() ?? []),
        el("small", "心境"), mind,
      ]),
      el("div.sv-dodge-time", [el("small", "雑念回避"), left, el("span", "秒")]),
      el("div.sv-dodge-hits", [el("small", "被弾"), hits, el("span", "回")]),
      time,
    ] : [
      el("div", [el("small", "心境"), mind]), time, el("div", [el("small", "被弾"), hits]),
    ]);
    const pic = el("div.vtc-dodge-arena", [outcome, status]);
    const ctrl = el("div.vtc-dodge-input");
    const layouts = padLayouts(ctrl, !versus);
    const spots = { field: pic, controls: ctrl };
    const limit = versus && cs.rankModel?.grazeLimit;
    let grazeCount, shownGrazes;
    if (limit) {
      grazeCount = el("b");
      spots.graze = el("div.sv-graze", [
        el("span", "かすり"), grazeCount,
        el("div", { "aria-hidden": "true" }, Array.from({ length: limit }, () => el("i"))),
      ]);
      layouts.append(spots.graze);
    }
    let resize, source, board, sourceBench, vtc;
    const vtcRoot = () => (vtc?.isConnected ? vtc : (vtc = pic.closest(".vtc")));
    const restores = [holdPage([pic, ctrl])], icons = [];
    function move(node, parent) {
      if (!node.parentNode) {
        parent.append(node);
        restores.push(() => node.remove());
        return;
      }
      const anchor = document.createComment("portrait");
      node.replaceWith(anchor);
      parent.append(node);
      restores.push(() => anchor.replaceWith(node));
    }
    return { pic, ctrl, spots,
      coach: () => "ハートを動かして 雑念をよけよう",
      thermo: () => null,
      // 盤の真ん中の言葉は、結果の札と同じ時に出す。次の定期描画を待つと、札だけが先に出て盤が空に見える
      showResult(report) {
        const text = report?.status || "";
        if (outcome.textContent === text) return;
        outcome.textContent = text;
        outcome.hidden = !text;
        outcome.dataset.calm = String(Number(report?.score) === 100);
        vtcRoot()?.classList.toggle("vtc-dodge-outcome-shown", !!text);
      },
      sync(panel, bench) {
        const direct = panel.craftStep;
        const steam = direct || panel.querySelector(":scope > .steam");
        if (steam && source !== steam) {
          source = steam;
          sourceBench = panel.closest(".bench");
          sourceBench?.setAttribute("data-portrait-dodge", "");
          board = direct?.board || steam.querySelector(".dodge");
          const clock = direct?.clock || steam.querySelector(".dodge-timer");
          const controls = direct?.controls || steam.querySelector(".dodge-controls");
          lights(pic, board.dataset.palette ?? board.dataset.stage);
          move(board, pic);
          move(clock, time);
          move(controls, ctrl);
          const hajime = board.querySelector(".dodge-hajime-bg");
          if (hajime) hajime.before(sky);
          else board.querySelector(".dodge-world-layers")?.append(sky);
          icons.push(sky);
          spots.core = board.querySelector(".dodge-core");
          spots.pad = controls.querySelector(".dodge-pad");
          spots.precision = controls.querySelector(".dodge-precision");
          spots.refresh = controls.querySelector(".dodge-refresh");
          const host = vtcRoot();
          if (host) {
            host.classList.toggle("vtc-dodge-active", board.classList.contains("dodge-active"));
            host.classList.toggle("vtc-dodge-precision", spots.precision?.getAttribute("aria-pressed") === "true");
            host.classList.toggle("vtc-dodge-shield", !!board.querySelector(".dodge-heart.shield"));
            host.classList.toggle("vtc-dodge-outcome-shown", !outcome.hidden);
          }
          const slashBtn = controls.querySelector(".dodge-slash");
          const slashLocked = slashBtn?.dataset.locked === "true";
          ctrl.classList.toggle("dodge-slash-locked", slashLocked);
          slashBtn?.closest(".slash-control")?.classList.toggle("dodge-slash-locked", slashLocked);
          const arrows = el("i.vtc-dodge-arrows", { "aria-hidden": "true" },
            ["▲","▶","▼","◀"].map(mark => el("i", { text: mark })));
          spots.pad.append(arrows);
          icons.push(arrows);
          const progress = el("i.vtc-dodge-time", { "aria-hidden": "true" }, [el("i")]);
          board.append(progress);
          icons.push(progress);
          for (const [selector, tool] of [[".dodge-precision","slow"], [".dodge-refresh","bomb"], [".dodge-slash","attack"]]) {
            const button = controls.querySelector(selector);
            if (!button) continue; // 居合いは自動。旧授業の手動アタックだけにボタンがある。
            const icon = el("span.vtc-dodge-icon", { html: portraitTools[tool], "aria-hidden": "true" });
            // 元のテーマの長方形ボタン装飾は、元の作業台に戻す時に復元する。
            const skin = ["btn", "primary"].filter(name => button.classList.contains(name));
            button.classList.remove(...skin);
            restores.push(() => button.classList.add(...skin));
            button.prepend(icon);
            for (const badge of button.querySelectorAll(".recharge-ring,.action-recharge,.slash-count")) move(badge, icon);
            icons.push(icon);
          }
          // 盤は縦横同じ倍率で枠に収め、真ん中に置く（引き伸ばさない。本編が枠の形に合わせた寸法で盤を作るので、余りはほぼ出ない）
          const fit = () => {
            const width = parseFloat(board.style.width), height = parseFloat(board.style.height);
            if (!pic.clientWidth || !pic.clientHeight || !width || !height) return;
            const scale = Math.min(pic.clientWidth / width, pic.clientHeight / height);
            const x = (pic.clientWidth - width * scale) / 2, y = (pic.clientHeight - height * scale) / 2;
            board.style.transform = `translate(${x.toFixed(2)}px, ${y.toFixed(2)}px) scale(${scale.toFixed(5)})`;
          };
          fit();
          resize = new ResizeObserver(fit);
          resize.observe(pic);
        }
        if (board) {
          const cs = sessionAtBench(bench);
          const level = board.dataset.mental;
          setData(mind, "level", level);
          setText(mind, MIND_LABELS[level] ?? "");
          const count = cs?.steamLive?.hits ?? cs?.steam?.hits ?? 0;
          setText(hits, versus ? String(count) : count + " 回");
          if (versus) {
            setData(status, "level", level);
            setText(left, String(direct?.dodgeSecondsLeft ?? 0).padStart(2, "0"));
            const filled = Math.min(limit, cs?.steamLive?.grazes ?? cs?.steam?.grazes ?? 0);
            if (grazeCount && shownGrazes !== filled) {
              shownGrazes = filled;
              setText(grazeCount, filled + "/" + limit);
              [...spots.graze.lastChild.children].forEach((pip, i) => pip.classList.toggle("lit", i < filled));
            }
          }
        }
      },
      leave() {
        resize?.disconnect();
        (vtc || pic.closest(".vtc"))?.classList.remove("vtc-dodge-active", "vtc-dodge-precision", "vtc-dodge-shield", "vtc-dodge-outcome-shown");
        sourceBench?.removeAttribute("data-portrait-dodge");
        board?.style.removeProperty("transform");
        icons.forEach(n => n.remove());
        restores.reverse().forEach(fn => fn());
      },
    };
  },
};
