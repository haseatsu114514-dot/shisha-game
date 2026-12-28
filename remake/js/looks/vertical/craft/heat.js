// 縦画面の作る場面: 炭焼き（試作の coal・VPL54・VPL55・VPL57・VPL65・VPL104）。上の絵＝トングを持つはじめ（コンロが点くと下から熱の明かり。
// 取った炭はコンロから消え、判定の札が左上に出る）。下＝寄りで写したコンロ（ui-stove-zoom.webp）の上の炭。炭がフラッシュしたらタッチして取る。
// runHeat から炭の数・焼け具合・取り頃・取り出し操作を受け取る。判定と採点は本編に任せる。
// チュートリアルの初回の説明（本編は炭を出す前に開く）の間は、説明が指すコンロの上に、一部に火が入った炭を見せる（押しても何も起きない）。
// 初回の説明では、はじめの絵に続いてコンロ上の炭をひとつだけ光らせる。
import { imgFileUrl } from "../../../core/img-file.js";
import { el } from "../../../core/util.js";
import { makingArtwork } from "../../../core/making-art.js";
import { HEAT_PICK_CUE, TUTORIAL_STEP_HELP } from "../../../craft/bench-ui.js";
import { sessionAtBench } from "../../../craft/session.js";
import { coalShape, coalTypes } from "../../../craft/coals.js";
import { HEAT_TUNING } from "../../../craft/heat_logic.js";
import { coalSpriteFiles, STOVE_ZOOM_SPOTS } from "../../../craft/heat_view.js";
import { coalHero, risingSparks, fireLayers, heatEffects } from "./heat-effects.js";
import { speech } from "./tutorial.js";

const ART = imgFileUrl("ui/vertical-craft/");
const MAKING = imgFileUrl("ui/making/");
// 本編の説明（チュートリアルの初回と「？」。TUTORIAL_STEP_HELP.heat）。この文の時は段を分けて、指す所を決める
const HEAT_HELP = speech(TUTORIAL_STEP_HELP.heat.detail);

/** 個数選び・説明中も、すでに火が入った炭を見せる。 */
export function coalLayers(type, live) {
  const files = coalSpriteFiles(type);
  const layers = [el("i.vtc-c-seat")];
  for (const [target, file] of Object.entries(files)) {
    if (!live && !["cold", "lit", "hot"].includes(target)) continue;
    const src = (live && makingArtwork(file)?.url) || MAKING + file.replace(/\.png$/, ".webp");
    layers.push(el(`img.vtc-c-${target}`, { src, alt: "", draggable: "false" }));
  }
  return layers;
}

/**
 * 焼け色の変数を書く相手。ボタンに書くと、火の粉や揺らぎなど色を使わない部品まで毎コマ計算し直しになるので、使う部品にだけ書く
 * （どの部品がどの変数を使うかは css/look-vertical-craft.css の .vtc-c-*・.vtc-fire-glow。灰の間の縮みは全部の絵が使う）。
 */
function inkTargets(button) {
  const pick = (...names) => names.flatMap(name => [...button.querySelectorAll(name)]);
  return [["--red", pick(".vtc-c-lit", ".vtc-c-seat")], ["--hot", pick(".vtc-c-hot", ".vtc-fire-glow")],
    ["--dust", pick(".vtc-c-dust", ".vtc-fire-glow")], ["--ash", pick("img")], ["--white", pick("img")]];
}

/** 炭選びから取り出す瞬間まで、同じ作業台を使う。 */
export function heatScene(cs) {
  const glow = el("i.vtc-heat-glow");
  const portrait = cs?.makerPoses?.heat?.() ?? cs?.craftPortrait?.cloneNode(false);
  const hero = portrait ? el("div.vd-heat-player", [portrait]) : coalHero(cs?.makerPoses?.coal);
  const judges = el("div.vtc-coal-judges", { "aria-live": "polite", dataset: { test: "vt-heat-judge" } });
  const up = el("div.vtc-coal-up", [glow, hero, judges]);
  const pic = el("div.vtc-heat-pic", { dataset: { test: "vt-heat-pic" } }, [up]);
  const stove = el("div.vtc-stove", { dataset: { test: "vt-heat-stove" } }, [el("img", { src: `${ART}ui-stove-zoom.webp`, alt: "", draggable: "false" })]);
  stove.style.setProperty("--start-burn", String(HEAT_TUNING.startBurn));
  const ctrl = el("div.vtc-heat-ctrl", [stove]);
  return { up, hero, judges, pic, stove, ctrl };
}

export const heatView = {
  id: "heat",
  step: "heat",
  match: panel => !panel.firstElementChild,
  intro: true, // チュートリアルは炭を出す前に初回の説明を開く
  // 実演は開始前の仮の炭だけ。本番中に「？」を開いたら、その時の焼け具合を保つ。
  tutorial: ({ text, lines }) => text === HEAT_HELP ? [
    { target: "hero", say: "炭の全面に火を入れる工程だ" }, // 本編の文のまま
    { target: "coal", label: "光るのは各1回 待ちすぎると自動で回収されて減点だ", say: HEAT_PICK_CUE },
  ] : lines.map((say) => ({ target: "coals", say })),
  create({ cs } = {}) {
    const { up, hero, judges, pic, stove, ctrl } = heatScene(cs);
    up.append(risingSparks());
    const effects = heatEffects({ up, hero, stove, judges, tongs: cs?.duelTools?.tongs });
    let panel = null, coals = [], raf = 0, step = null, stoveOn = null;
    let session;
    /**
     * 本編の炭の数に合わせて、コンロの上の炭を作る（炭の絵は本編の炭と同じ種類）。list の null は、本編が炭を出す前に見せる
     * 選んだ種類の一部に火が入った炭（押しても何も起きない）。
     */
    function build(list) {
      const spots = STOVE_ZOOM_SPOTS[list.length] || STOVE_ZOOM_SPOTS[3];
      const types = coalTypes(session || {}, list.length);
      coals = list.map((live, i) => {
        const [x, y] = spots[i] || spots.at(-1);
        const button = el("button.vtc-coal", { type: "button", "aria-label": live ? live.label + "の炭を取り出す" : `炭 ${i + 1}`,
          style: { left: `${x * 100}%`, top: `${y * 100}%` }, dataset: { i: String(i), shape: coalShape(types[i]), test: `vt-heat-coal-${i}` } }, [
          ...coalLayers(types[i], live), fireLayers(i),
        ]);
        // 本編と同じく、押した瞬間に取る（離すまで待たない）。キーボードの決定でも取れる
        button.addEventListener("pointerdown", (event) => { if (event.button === 0) { event.preventDefault(); pick(i); } });
        button.addEventListener("click", (event) => { if (event.detail === 0) pick(i); });
        return { button, live, taken: false, phase: null, pikan: null, inks: inkTargets(button), shown: {} };
      });
      stove.replaceChildren(stove.firstElementChild, ...coals.map((coal) => coal.button));
    }
    function pick(i) {
      const coal = coals[i];
      if (!coal?.live || coal.taken || !panel.isConnected || panel.craftStep !== step || panel.closest("[inert]")) return;
      coal.live.take();
    }
    /** 毎フレーム: 本編の炭の焼け具合・光・取った炭を写す。 */
    function frame() {
      raf = requestAnimationFrame(frame);
      const list = step?.coals;
      if (!list) {
        if (!coals.length) build(coalTypes(session || {}).map(() => null)); // 本編が炭を出す前（初回の説明の間）
        return;
      }
      if (list.length !== coals.length || list.some((live, i) => coals[i].live !== live)) build(list);
      const on = step.burning;
      if (on !== stoveOn) { stove.classList.toggle("on", on); up.classList.toggle("on", on); stoveOn = on; }
      const picks = [];
      coals.forEach(coal => {
        const { live, button } = coal;
        if (coal.taken) return;
        for (const [name, nodes] of coal.inks) {
          const opacity = live.colors[name] || "";
          if (coal.shown[name] === opacity) continue;
          coal.shown[name] = opacity;
          for (const node of nodes) node.style.setProperty(name, opacity);
        }
        if (coal.phase !== live.phase) { coal.phase = live.phase; button.dataset.phase = coal.phase; }
        const pikan = live.pikan;
        if (coal.pikan !== pikan) {
          coal.pikan = pikan;
          button.classList.toggle("pikan", pikan);
          if (pikan) effects.flash(button);
        }
        if (live.result) {
          coal.taken = true;
          picks.push(coal);
        }
      });
      if (picks.length > 1) picks.sort((a, b) => Number(a.live.result.pickOrder) - Number(b.live.result.pickOrder));
      for (const coal of picks) effects.take(coal, panel);
    }
    raf = requestAnimationFrame(frame);

    return {
      pic, ctrl,
      spots: { hero, get coal() { return coals[0]?.button || null; }, get coals() { return coals.map((coal) => coal.button); } },
      coach: () => "炭がフラッシュしたらタッチしろ",
      resultSpots: count => STOVE_ZOOM_SPOTS[count], // 結果の一つずつの成績は、炭があった所に出す
      thermo: () => null, // 試作の炭焼きは温度計を出さない（コンロとはじめを大きく）
      sync(livePanel, bench) {
        session = sessionAtBench(bench);
        panel = livePanel;
        step = panel.craftStep;
        for (const coal of coals) if (!coal.taken && coal.live) coal.button.disabled = !!panel.closest("[inert]");
      },
      leave() { effects.dispose(); cancelAnimationFrame(raf); panel = null; step = null; },
    };
  },
};
