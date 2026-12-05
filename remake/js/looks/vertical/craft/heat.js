// 縦画面の作る場面: 炭焼き（試作の coal・VPL54・VPL55・VPL57・VPL65・VPL104）。上の絵＝手ぶらのはじめと手前の炭壺（コンロが点くと下から熱の明かり。
// 取った炭は炭壺の中へ並び、判定の札が左上に出る）。下＝寄りで写したコンロ（ui-stove-zoom.webp）の上の炭。ふちが光ったら炭を押して取る。
// 本編の runHeat（craft/heat.js。画面は heat_view.js の buildHeatView）の画面を読んで描く: 炭の数と焼け具合（本編の炭の --red・--ash）、
// 取り頃の光（.pikan）、取った炭（.picked と data-phase）、判定の文字（.heat-feedback の .stamp）、自動で落ちた炭（取り出し結果の行）、
// 始まったか（.heat の aria-busy）。炭を押すと本編のその炭へ中継する（本編と同じく押した瞬間に取る）。焼ける速さ・取り頃・採点は本編のまま。
// チュートリアルの初回の説明（本編は炭を出す前に開く）の間は、説明が指すコンロの上に、まだ焼いていない炭を見せる（押しても何も起きない）。
// 説明のスポットライト（craft/tutorial.js・VPN32）は、はじめの絵→コンロの炭（ひとつ）→コンロの炭（全部）の順に明るく抜く。
import { imgFileUrl } from "../../../core/img-file.js";
import { el } from "../../../core/util.js";
import { relayTap, textOf, cssUrl } from "../frame.js";
import { TUTORIAL_STEP_HELP } from "../../../craft/bench-ui.js";
import { speech } from "./tutorial.js";

const ART = imgFileUrl("ui/vertical-craft/");
const MAKING = imgFileUrl("ui/making/");
// コンロの上の炭の中心（寄りのコンロの絵 1536×1024 に対する割合。コイルの上）。本編の炭の数ごと（並びは本編の炭の順: 3個＝奥・手前左・手前右）
const COAL_AT = {
  1: [[0.5, 0.47]],
  2: [[0.4, 0.34], [0.6, 0.62]],
  3: [[0.5, 0.32], [0.33, 0.62], [0.67, 0.62]],
  4: [[0.35, 0.33], [0.65, 0.33], [0.35, 0.63], [0.65, 0.63]],
};
// 取った炭の置き場所（炭壺の絵に対する割合）: 口の中。取った順に置く
const POT_SLOTS = [[0.44, 0.62], [0.56, 0.65], [0.51, 0.56], [0.50, 0.70]];
const BURN_LAYERS = ["red", "hot", "ash", "white"];
// 本編が炭を出す前（初回の説明の間）に見せる炭の数（チュートリアルは三つ置き。craft/coals.js の coalCount）
const PREVIEW_COALS = 3;
// 本編の説明（チュートリアルの初回と「？」。TUTORIAL_STEP_HELP.heat）。この文の時は段を分けて、指す所を決める
const HEAT_HELP = speech(TUTORIAL_STEP_HELP.heat.detail);

export const heatView = {
  id: "heat",
  step: "heat",
  match: (panel) => !panel.firstElementChild || !!panel.querySelector(".heat .stove .coal"),
  intro: true, // チュートリアルは炭を出す前に初回の説明を開く
  // 説明のスポットライトの段（craft/tutorial.js）。本編の説明の文を段に分け、はじめの絵・コンロの炭ひとつ・コンロの炭全部を順に指す
  // （コンロの絵は画面の幅より広いので、抜くのは炭）。ほかの文（チュートリアル以外の「？」の炭の取り方など）は、コンロの炭を指す
  tutorial: ({ text, lines }) => text === HEAT_HELP ? [
    { target: "hero", say: "炭の全面に火を入れる工程だ" }, // 本編の文のまま
    { target: "coal", say: "このフラット炭みたいに白っぽい灰をかぶれば、火が通った証拠だ", image: TUTORIAL_STEP_HELP.heat.image },
    { target: "coals", say: "ふちが光ったら押して取れ。三つとも焼くぞ" },
  ] : lines.map((say) => ({ target: "coals", say })),
  create() {
    const glow = el("i.vtc-heat-glow");
    const slots = el("div.vtc-slots");
    const carrier = el("div.vtc-coal-carrier", [el("img", { src: `${MAKING}heat_carrier.webp`, alt: "炭壺" }), slots]);
    const hero = el("div.vtc-coal-hero", [el("img", { src: imgFileUrl("sprites/characters/hajime/chr_hajime_normal.webp"), alt: "", draggable: "false" }), carrier]);
    const judges = el("div.vtc-coal-judges", { "aria-live": "polite", dataset: { test: "vt-heat-judge" } });
    const up = el("div.vtc-coal-up", [glow, hero, judges]);
    const pic = el("div.vtc-heat-pic", { dataset: { test: "vt-heat-pic" } }, [up]);
    const stove = el("div.vtc-stove", { dataset: { test: "vt-heat-stove" } }, [el("img", { src: `${ART}ui-stove-zoom.webp`, alt: "", draggable: "false" })]);
    const ctrl = el("div.vtc-heat-ctrl", [stove]);
    let panel = null, coals = [], raf = 0, stampSig = "", liveList = [], sourceHeat = null, sourceStamp = null, stoveOn = null, judgeDirty = true;
    const refreshSources = () => {
      liveList = [...(panel?.querySelectorAll(".heat .stove .coal") || [])];
      sourceHeat = panel?.querySelector(".heat") || null;
      sourceStamp = panel?.querySelector(".heat-feedback .stamp") || null;
    };
    const sourceObserver = new MutationObserver((changes) => {
      let relevant = false;
      for (const change of changes) {
        const target = change.target.nodeType === 1 ? change.target : change.target.parentElement;
        if (target?.closest?.(".heat-feedback")) { judgeDirty = true; relevant = true; }
        if (target?.closest?.(".heat .stove")) relevant = true;
        for (const node of [...change.addedNodes, ...change.removedNodes]) {
          if (node.nodeType !== 1) continue;
          const feedback = node.matches?.(".heat-feedback") || node.querySelector?.(".heat-feedback");
          if (feedback) judgeDirty = true;
          if (feedback || node.matches?.(".heat") || node.querySelector?.(".heat")) relevant = true;
        }
      }
      if (relevant) refreshSources();
    });
    /**
     * 本編の炭の数に合わせて、コンロの上の炭を作る（炭の絵は本編の炭と同じ種類）。list の null は、本編が炭を出す前に見せる
     * まだ焼いていない炭（フラットの絵。押しても何も起きない）。
     */
    function build(list) {
      const spots = COAL_AT[list.length] || COAL_AT[3];
      coals = list.map((live, i) => {
        const [x, y] = spots[i] || spots.at(-1);
        // 炭の絵は本編の炭と同じもの（本編は背景の絵で描く。フラットとキューブ）
        const art = (cls, file) => cssUrl(live?.querySelector(cls)?.style.backgroundImage) || `${MAKING}${file}`;
        const cold = art(".c-cold", "heat_flat_cold.webp"), lit = art(".c-red", "heat_flat_lit.webp");
        const images = [["cold", cold], ["lit", lit], ["hot", art(".c-hot", "coal_flat_glowing.webp")],
          ["ash", art(".c-ash", "coal_flat_just.webp")], ["white", art(".c-white", "coal_flat_white.webp")]];
        const button = el("button.vtc-coal", { type: "button", "aria-label": live?.getAttribute("aria-label") || `炭 ${i + 1}`,
          style: { left: `${x * 100}%`, top: `${y * 100}%` }, dataset: { i: String(i), test: `vt-heat-coal-${i}` } }, [
          el("i.vtc-c-seat"), ...images.map(([layer, src]) => el(`img.vtc-c-${layer}`, { src, alt: "", draggable: false })),
        ]);
        // 本編と同じく、押した瞬間に取る（離すまで待たない）。キーボードの決定でも取れる
        button.addEventListener("pointerdown", (event) => { if (event.button === 0) { event.preventDefault(); pick(i); } });
        button.addEventListener("click", (event) => { if (event.detail === 0) pick(i); });
        return { button, live, taken: false, phase: null, pikan: null };
      });
      stove.replaceChildren(stove.firstElementChild, ...coals.map((coal) => coal.button));
      slots.replaceChildren();
    }
    function pick(i) {
      const coal = coals[i];
      if (!coal?.live || coal.taken || coal.live.disabled || !coal.live.isConnected || coal.live.closest("[inert]")) return;
      relayTap(coal.live);
    }
    /** 取った炭を上の画面の炭壺の中へ（本編の取った時の焼け具合の段階で色を替える）。 */
    function place(coal) {
      const [x, y] = POT_SLOTS[slots.children.length] || POT_SLOTS.at(-1);
      slots.append(el("span.vtc-slot", { style: { left: `${x * 100}%`, top: `${y * 100}%` } }, [
        el("span.vtc-tcoal", { style: Object.fromEntries(BURN_LAYERS.map(layer => ["--" + layer, coal[layer]])) },
          Array.from(coal.button.querySelectorAll("img"), image => image.cloneNode())),
      ]));
    }
    /** 判定の札（本編の .heat-feedback の .stamp）。炭ごとに1枚、少しすると薄くなる。 */
    function judge() {
      const stamp = sourceStamp;
      const taken = coals.filter((coal) => coal.taken).length;
      const text = textOf(stamp);
      const sig = stamp ? `${taken}|${text}` : "";
      if (!stamp || sig === stampSig) return;
      stampSig = sig;
      const kind = /EXCELLENT|会心/.test(text) ? "excellent" : /GOOD/.test(text) ? "good" : "miss";
      const tag = el(`b.vtc-jtag.${kind}`, { text });
      judges.append(tag);
      setTimeout(() => tag.classList.add("out"), 1200);
    }

    /** 毎フレーム: 本編の炭の焼け具合・光・取った炭を写す。 */
    function frame() {
      raf = requestAnimationFrame(frame);
      const list = liveList;
      if (!list.length) {
        if (!coals.length) build(Array.from({ length: PREVIEW_COALS }, () => null)); // 本編が炭を出す前（初回の説明の間）
        return;
      }
      if (list.length !== coals.length || list.some((live, i) => coals[i].live !== live)) build(list);
      const on = sourceHeat?.getAttribute("aria-busy") === "false";
      if (on !== stoveOn) { stove.classList.toggle("on", on); up.classList.toggle("on", on); stoveOn = on; }
      coals.forEach((coal, i) => {
        const { live, button } = coal;
        if (coal.taken) return;
        for (const layer of BURN_LAYERS) {
          const value = live.style.getPropertyValue("--" + layer);
          if (coal[layer] !== value) { coal[layer] = value; button.style.setProperty("--" + layer, value); }
        }
        if (coal.phase !== live.dataset.phase) { coal.phase = live.dataset.phase; button.dataset.phase = coal.phase; }
        const pikan = live.classList.contains("pikan");
        if (coal.pikan !== pikan) { coal.pikan = pikan; button.classList.toggle("pikan", pikan); }
        if (live.classList.contains("picked")) {
          coal.taken = true;
          judgeDirty = true;
          // 放っておいて自動で落ちた炭（本編の取り出し結果の行が「自動」）は、炭壺へ入れずに落とす
          const dropped = /自動/.test(textOf(panel.querySelector(`[data-test="coal-timing-${i}"]`)));
          button.classList.remove("pikan");
          button.classList.add(dropped ? "dropped" : "taken");
          button.disabled = true;
          if (!dropped) place(coal);
        }
      });
      if (judgeDirty) { judgeDirty = false; judge(); }
    }
    raf = requestAnimationFrame(frame);

    return {
      pic, ctrl,
      spots: { hero, get coal() { return coals[0]?.button || null; }, get coals() { return coals.map((coal) => coal.button); } },
      coach: () => "ふちが光ったら取れ",
      thermo: () => null, // 試作の炭焼きは温度計を出さない（コンロとはじめを大きく）
      sync(livePanel) {
        if (panel !== livePanel) {
          sourceObserver.disconnect();
          panel = livePanel;
          if (panel) sourceObserver.observe(panel, { subtree: true, childList: true, characterData: true });
          refreshSources();
          judgeDirty = true;
        }
        panel = livePanel;
        for (const coal of coals) if (!coal.taken && coal.live) coal.button.disabled = !coal.live.isConnected || coal.live.disabled || !!coal.live.closest("[inert]");
      },
      leave() { cancelAnimationFrame(raf); raf = 0; panel = null; sourceObserver.disconnect(); },
    };
  },
};
