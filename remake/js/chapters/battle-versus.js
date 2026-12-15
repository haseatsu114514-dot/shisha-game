// 本編の対戦直前。大会は入場と同じ縦の舞台、一対一ではその場だけ舞台を借りる。
import { el, rand } from "../core/util.js";
import { realName } from "../core/data.js";
import { layers, imageReady } from "../core/ui.js";
import { createVersusAudio } from "../core/audio.js";
import { STORE_LOGOS, storeLogo, storeLogoUrl } from "../core/store-logos.js";
import { bolt } from "../core/lightning.js";
import { graphicIntro } from "../vn/intro-graphic.js";
import { showMode, tournamentStylesReady } from "../craft/tournament-show.js";
import { tournamentTitle } from "./tournament-title.js";

const ART = "img/ui/tournament-show/";
const MARK = ART + "vs-clash.svg";
const ORBIT = ART + "vs-orbit.svg";
const WINGS = ART + "vs-wings.svg";
const TRIM = ART + "vs-frame.svg";
const DIAL = ART + "vs-dial.svg";
const EMBER = ART + "vs-ember.svg";
const DUEL_TITLE = ART + "vs-duel.svg";
const SHOPS = {
  hajime: "tonari", naru: "naru", adam: "adam", minto: "minto",
  ageha: "ch2_ageha", kumicho: "ch2_kumicho", kuraudo: "ch2_rei",
  ayatori: "ch3_enmaku", steve: "ch3_steve", volk: "ch3_volk",
  master_hookah: "ch4_dubai_longlong",
};
// 東京の店は看板の和名。シェイクは店章を付けず、9000には研究室の紋を付ける。
const LABELS = { volk: "鉄の煙", sheikh: "無所属", shisha_9000: "SMOKE LAB" };

// VS の顔合わせ用。原画の幅を100とした [頭の中心X, 中心Y, 頭頂〜顎の高さ]。
// 帽子・髪飾り・ひげは高さに含めない。縦長のみんとも Y は幅基準で測る。
// 登場ポスター側の「手・衣装まで入れる」ための倍率や下端の補正はここには掛けない。
const HEADS = {
  hajime: [56, 26, 42], naru: [47, 19, 30], adam: [49, 20.8, 30.5], minto: [51, 28.3, 38.5],
  ageha: [52, 26.8, 35.5], kumicho: [51, 23, 39], kuraudo: [52, 14.5, 23],
  ayatori: [50, 24.5, 35], steve: [54, 17.5, 24], volk: [56.5, 17.8, 26.5],
  master_hookah: [50, 23.8, 30.5], sheikh: [49, 22.8, 22.5], shisha_9000: [54, 26, 41.5],
};

// 左上から入場順。輪郭・名前の下線・放電を一人ずつ同じ色にする。
const COLORS = ["#29baff", "#ff3266", "#ffa824", "#13deb6"];

// 縦の切れ目を上下でずらし、右上がりの斜線でつなぐ。パネルと雷は同じ座標（%）を使う。
const left = [0, 60], right = [100, 40], top = [64, 0], bottom = [48.5, 100];
const upper = [46, 50.8], lower = [60, 48], center = [50, 50];
const upperBend = [51, 16], lowerBend = [50, 71];
const CUTS = [
  [[0, 0], top, upperBend, upper, left],
  [top, [100, 0], right, upper, upperBend],
  [left, lower, lowerBend, bottom, [0, 100]],
  [lower, right, [100, 100], bottom, lowerBend],
];
const SEAMS = [[upper, upperBend, top], [center, right], [center, left], [lower, lowerBend, bottom]];
const DUEL = [[center, [100, 45.78]], [center, [0, 54.22]]];

function fighter(id, index, delay, cut) {
  const art = graphicIntro(id, "vertical-poster");
  const shop = SHOPS[id];
  const name = id === "master_hookah" ? "王 煙楼" : realName(id);
  const label = LABELS[id] || STORE_LOGOS[shop]?.name;
  const emblem = shop ? storeLogo(shop, { width: 74, height: 56, mapPin: true })
    : id === "shisha_9000" && el("i.vs-insignia", { text: "SL" });
  const affiliation = label && el("div.vs-affiliation", [
    emblem ? el("span.vs-shield", { "aria-hidden": "true" }, [emblem]) : null,
    el("span.vs-shop", { text: label }),
  ]);
  const [x, y, height] = HEADS[id] || [50, 25, 40];
  const portrait = art && el("img.vs-art", {
    src: art.portrait, alt: "", draggable: "false", onerror: e => e.currentTarget.remove(),
    style: { width: `${10000 / height}%`, left: `${-100 * x / height}%`, top: `${-100 * y / height}%` },
  });
  const style = { "--tint": COLORS[index], "--arrival": `${delay}ms` };
  if (cut) style["--split"] = `polygon(${cut.map(([x, y]) => `${x}% ${y}%`).join(",")})`;
  const panel = el("div.vs-fighter", {
    dataset: { id }, style,
  }, [
    el("div.vs-plane", [
      el("div.vs-back", { style: { backgroundImage: art?.background ? `url("${art.background}")` : "" } }),
      el("div.vs-head", [portrait]),
    ]),
    el("div.vs-caption", [
      el("b.vs-name", { text: name, style: { "--letters": [...name].length } }),
      affiliation,
    ]),
  ]);
  return { panel, portrait, urls: [art?.portrait, art?.background, storeLogoUrl(shop)] };
}

// 入場中の変形に左右されない名札の最終位置を使う。文字と店章の周りには枝・光・火花も描かない。
function protectCaptions(ctx, node) {
  const { width, height } = ctx.canvas;
  const sx = width / node.clientWidth, sy = height / node.clientHeight;
  const mask = new Path2D();
  mask.rect(0, 0, width, height);
  for (const box of node.querySelectorAll(".vs-caption")) {
    // 幅の広い二人戦でも、傾けた名札の両端と縁取りを保護する。
    const padY = Math.ceil(box.offsetWidth / 2 * Math.sin(7 * Math.PI / 180)) + 8;
    mask.rect((box.offsetLeft - 20) * sx, (box.offsetTop - padY) * sy,
      (box.offsetWidth + 40) * sx, (box.offsetHeight + 2 * padY) * sy);
  }
  ctx.clip(mask, "evenodd");
}

// 芯が途切れないように白を最後に引き、細い枝と外側の光を各選手の色で描く。
function discharge(ctx, four, strength) {
  const cx = ctx.canvas.width / 2, cy = ctx.canvas.height / 2;
  const point = ([x, y]) => [cx * (x / 50 - 1), cy * (y / 50 - 1)];
  const stroke = (path, color, width) => {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.stroke(path);
  };
  const trace = (path, points) => {
    path.moveTo(...points[0]);
    for (const [x, y] of points) path.lineTo(x, y);
  };
  ctx.clearRect(-cx, -cy, cx * 2, cy * 2);
  for (const [i, seam] of (four ? SEAMS : DUEL).entries()) {
    const color = COLORS[i];
    const points = seam.map(point);
    const arc = (spread, step) => points.slice(1).flatMap((end, j) => bolt(...points[j], ...end, spread, step));
    const spine = arc(four ? 9 : 39, 9);
    const core = new Path2D(), forks = new Path2D();
    trace(core, spine);
    trace(forks, arc(four ? 30 : 75, 7));
    for (let j = 3; j < spine.length; j += 9) {
      const [x, y] = spine[j];
      trace(forks, bolt(x, y, x + rand(-60, 60), y + rand(-90, 90), 23, 7));
    }
    stroke(core, color + "29", 58 * strength);
    stroke(core, color + "5c", 30 * strength);
    stroke(core, color, 12 * strength);
    stroke(forks, color + "9e", 6);
    stroke(forks, color, 3);
    stroke(forks, "#ffffffcc", 1.1);
    stroke(core, "#ffffff", 4 * strength);
  }
}

// 衝突時は中央から大きく、その後は放電音に合わせて短く火花を飛ばす。
function sparks(ctx, four, impact) {
  const radius = impact ? 390 : 255;
  for (let i = 0; i < (impact ? 90 : 32); i++) {
    const angle = rand(0, Math.PI * 2), r = rand(92, radius);
    const x = Math.cos(angle), y = Math.sin(angle) * .68;
    const end = r + rand(4, impact ? 60 : 25);
    ctx.beginPath();
    ctx.moveTo(x * r, y * r);
    ctx.lineTo(x * end, y * end);
    ctx.strokeStyle = COLORS[(four && y > 0 ? 2 : 0) + (x > 0 ? 1 : 0)];
    ctx.lineWidth = 5;
    ctx.stroke();
    ctx.strokeStyle = "#fff8c5";
    ctx.lineWidth = 1.8;
    ctx.stroke();
  }
}

// まず火輪に点火。大会なら会場の紋へ、一対一は二人の目元へ抜ける。
// 顔の寄りは本編と同じ原画と頭の中心を使い、まだ名札や店章を重ねない。
function overture(cast, title) {
  const emblem = (file, cls) => el("img." + cls, {
    src: file, alt: "", draggable: "false", onerror: e => e.currentTarget.remove(),
  });
  const strip = ({ portrait }, i) => {
    const art = portrait?.cloneNode();
    if (art) {
      art.className = "vs-detail";
      art.onerror = () => art.remove();
    }
    return el("div.vs-strip", { style: { "--tint": COLORS[i] } }, [el("div.vs-zoom", [art])]);
  };
  return el("div.vs-overture", [
    el("div.vs-vault", { "aria-hidden": "true" }, [
      el("div.vs-stars"),
      emblem(DIAL, "vs-outer"),
      emblem(DIAL, "vs-inner"),
      el("div.vs-corona"),
      emblem(EMBER, "vs-ember"),
      el("i.vs-beam"),
    ]),
    title?.card || (cast.length === 2 && el("div.vs-pair", { "aria-hidden": "true" }, [
      ...cast.map(strip),
      el("div.vs-billing", [el("b", "RIVAL"), emblem(DUEL_TITLE, "vs-banner")]),
    ])),
  ]);
}

export const playDuel = (rival, canStart) => playBattleVersus(["hajime", rival], null, null, canStart);

export async function playBattleVersus(ids, entrance, chapter = null, canStart = () => true) {
  const mode = showMode();
  if (mode === "off" || !layers.fx) return;
  const four = ids.length === 4, full = mode === "full", still = mode === "still";
  // 180 BPM。4拍で点火、10拍目から選手、12拍でVS、23拍で幕を下ろす。
  // OSの静止設定では序曲を飛ばして従来の長さで表示する。
  const title = chapter && tournamentTitle(chapter);
  const beat = n => Math.round(n * 1000 / 3);
  const lead = still ? (title ? 1800 : 0) : beat(9.5);
  const impact = beat(12), duration = still ? lead + 1800 : beat(26);
  const arrivals = ids.map((_, i) => lead + beat(i * (four ? .5 : 1)));
  const cast = ids.map((id, i) => fighter(id, i, arrivals[i], four && CUTS[i]));
  const intro = still ? title?.card : overture(cast, title);
  const urls = [MARK, ORBIT, WINGS, TRIM, ...(title?.urls || []), ...cast.flatMap(p => p.urls)].filter(Boolean);
  if (!still) {
    urls.push(DIAL, EMBER);
    if (!four && !title) urls.push(DUEL_TITLE);
  }
  const audio = still ? null : createVersusAudio(chapter);
  const canvas = el("canvas.vs-volts", { width: 640, height: 1280, "aria-hidden": "true" });
  const node = el("div.entrance.battle-vs", {
    dataset: { mode, count: ids.length }, tabindex: "-1",
    style: {
      "--impact": `${impact}ms`, "--exit": `${beat(23)}ms`,
      "--reveal": `${beat(4)}ms`, "--lead": `${lead}ms`,
    },
  }, [
    ...cast.map(p => p.panel), canvas,
    el("div.vs-trim", { "aria-hidden": "true" }),
    el("div.vs-mark", [
      el("img.vs-wings", { src: WINGS, alt: "", onerror: e => e.currentTarget.remove() }),
      el("img.vs-orbit", { src: ORBIT, alt: "", onerror: e => e.currentTarget.remove() }),
      el("div.vs-type", [
        el("img", { src: MARK, alt: "VS", onerror: e => e.currentTarget.replaceWith("VS") }),
      ]),
    ]),
    intro,
  ]);
  const events = new AbortController();
  const timers = [];
  let nextArc, resize;
  try {
    await Promise.all([tournamentStylesReady(), audio?.ready, ...urls.map(url => imageReady(url, 700))]);
    if ((entrance && !entrance.isConnected) || !canStart()) return;
    if (entrance) entrance.replaceWith(node);
    else layers.fx.append(node);
    node.focus({ preventScroll: true });
    const ctx = canvas.getContext("2d");
    if (ctx) {
      // 横の本編から縦の入場画面に変わった後と、画面サイズ変更時に名札の位置を取り直す。
      resize = new ResizeObserver(() => {
        ctx.restore();
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.save();
        protectCaptions(ctx, node);
        ctx.translate(canvas.width / 2, canvas.height / 2);
        ctx.lineJoin = "round";
        discharge(ctx, four, 1);
      });
      resize.observe(node);
    }
    await new Promise(resolve => {
      // LOADなどで舞台が消えたら、以降の登場音や衝突音を新しい場面に持ち越さない。
      const later = (fn, ms) => timers.push(setTimeout(() => node.isConnected ? fn() : resolve(), ms));
      const skip = e => {
        if (e.type === "keydown" && ![" ", "Enter", "Escape"].includes(e.key)) return;
        e.stopPropagation();
        e.preventDefault();
        resolve();
      };
      node.addEventListener("click", skip, { signal: events.signal });
      window.addEventListener("keydown", skip, { capture: true, signal: events.signal });
      later(resolve, duration);
      if (intro) later(() => intro.remove(), lead);
      if (still) return;

      audio.start();
      if (title) later(() => audio.crest(), beat(4));
      arrivals.forEach((ms, i) => later(() => audio.entrance(i), ms));
      later(() => audio.exit(), beat(23));
      // 動きを抑えた設定では、光と稲妻は静止させる。
      const strike = (initial = false) => {
        if (initial) audio.clash();
        else audio.arc();
        if (!full || !ctx) return;
        clearTimeout(nextArc);
        discharge(ctx, four, initial ? 1.7 : 1.25);
        sparks(ctx, four, initial);
        const flicker = () => {
          if (!node.isConnected) return resolve();
          discharge(ctx, four, rand(.8, 1.05));
          nextArc = setTimeout(flicker, rand(78, 118));
        };
        nextArc = setTimeout(flicker, 108);
      };
      later(() => strike(true), impact);
      if (full) for (const n of [14, 16, 18, 20]) later(strike, beat(n));
    });
  } finally {
    resize?.disconnect();
    events.abort();
    audio?.stop();
    clearTimeout(nextArc);
    for (const timer of timers) clearTimeout(timer);
    node.remove();
  }
}
