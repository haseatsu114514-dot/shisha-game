// 本編の対戦直前。大会は入場と同じ縦の舞台、一対一ではその場だけ舞台を借りる。
import { el, rand } from "../core/util.js";
import { bgUrl, faceFrame, portraitInfo, realName } from "../core/data.js";
import { layers, imageReady } from "../core/ui.js";
import { createVersusAudio } from "../core/audio.js";
import { STORE_LOGOS, storeLogo, storeLogoUrl } from "../core/store-logos.js";
import { bolt } from "../core/lightning.js";
import { graphicIntro } from "../vn/intro-graphic.js";
import { showMode, tournamentStylesReady } from "../craft/tournament-show.js";
import { tournamentTitle } from "./tournament-title.js";

const ART = "img/ui/tournament-show/";
const MARK = ART + "vs-clash.svg";
const DUEL_MARK = ART + "vs-duel.svg";
const DIAL = ART + "vs-dial.svg";
const MEDALLION = ART + "vs-medallion.svg";
const SCROLLS = ART + "vs-scrolls.svg";
const SMOKE = "img/ui/neo/band-smoke.webp";
const FILIGREE = "img/ui/title/filigree.svg";
const SHOPS = {
  hajime: "tonari", naru: "naru", adam: "adam", minto: "minto",
  ageha: "ch2_ageha", kumicho: "ch2_kumicho", kuraudo: "ch2_rei",
  ayatori: "ch3_enmaku", steve: "ch3_steve", volk: "ch3_volk",
  master_hookah: "ch4_dubai_longlong", da_silva: "ch4_festa",
};
// 東京の店は看板の和名。シェイクは店章を付けず、9000には研究室の紋を付ける。
const LABELS = { volk: "鉄の煙", sheikh: "無所属", shisha_9000: "SMOKE LAB", dr_charcoal: "SMOKE LAB" };

// 地図での申し込みと一対一のカットインで、同じ店と差し色を引き継ぐ。
const DUEL_ART = {
  hajime: ["HAJIME", "#53d9ce", "bg_tonari_inside"],
  naru: ["NARU", "#ff5934", "kemurikusa"],
  adam: ["ADAM", "#efb04b", "bg_eden_shop"],
  minto: ["MINTO", "#80df97", "peppermint"],
  ageha: ["AGEHA", "#ff83bc", "../assets/backgrounds/bg_ch2_ageha_entry.webp"],
  kumicho: ["KANZAKI", "#ed585d", "../assets/backgrounds/bg_ch2_kumicho_entry.webp"],
  kuraudo: ["KURAUDO", "#b893ff", "../assets/backgrounds/bg_ch2_rei_entry.webp"],
  ayatori: ["AYATORI", "#dcc269", "bg_yohaku_shop"],
  steve: ["STEVE", "#a0caff", "bg_steve_shop"],
  volk: ["VOLK", "#fc9560", "bg_volk_shop"],
  master_hookah: ["WANG", "#f8d478", "bg_longlong_shop"],
  sheikh: ["SHEIKH", "#eedcb8", "bg_dubai_sheikh_residence"],
  da_silva: ["TAIYO", "#ffab38", "bg_dubai_festa"],
  dr_charcoal: ["CHARCOAL", "#b6d6fc", "bg_smoke_lab"],
  shisha_9000: ["9000", "#8bafff", "bg_smoke_lab_duel_day"],
};
export function duelIdentity(id) {
  const [latin, tint, room] = DUEL_ART[id] || ["", "#ff5934", null];
  // CSS変数の相対URLはスタイルシートから解決されるため、先読みと同じURLにそろえる。
  const background = room?.startsWith("../") ? room : bgUrl(room, "night");
  return {
    name: id === "master_hookah" ? "王 煙楼" : realName(id),
    label: LABELS[id] || STORE_LOGOS[SHOPS[id]]?.name,
    background: background ? new URL(background, document.baseURI).href : null,
    latin, tint,
  };
}

// VS の顔合わせ用。原画の幅を100とした [頭の中心X, 中心Y, 頭頂〜顎の高さ]。
// 帽子・髪飾り・ひげは高さに含めない。縦長のみんとも Y は幅基準で測る。
// 登場ポスター側の「手・衣装まで入れる」ための倍率や下端の補正はここには掛けない。
const HEADS = {
  hajime: [56, 26, 42], naru: [47, 19, 30], adam: [49, 20.8, 30.5], minto: [51, 28.3, 38.5],
  ageha: [52, 26.8, 35.5], kumicho: [51, 23, 39], kuraudo: [52, 14.5, 23],
  ayatori: [50, 24.5, 35], steve: [54, 17.5, 24], volk: [56.5, 17.8, 26.5],
  master_hookah: [50, 23.8, 30.5], sheikh: [49, 22.8, 22.5], shisha_9000: [54, 26, 41.5],
};

// 左上から入場順。最初の帯と立ち絵の差し色をそろえる。
const COLORS = ["#ab3242", "#4759a4", "#974275", "#207e78"];

// 四人戦は中央のシーシャの上下に二人ずつ。顔と名札の間を縦の光で区切る。
const center = [50, 50];
const SEAMS = [
  [[50, 40], [50, 0]], [center, [100, 50]], [center, [0, 50]], [[50, 60], [50, 100]],
];
const DUEL = [[center, [100, 45.78]], [center, [0, 54.22]]];

function fighter(id, index, duel) {
  const info = duel && portraitInfo(id, "normal");
  const frame = info && faceFrame(info.folder, info.style);
  const src = frame ? info.src : graphicIntro(id, "vertical-poster")?.portrait;
  const shop = SHOPS[id];
  const { name, label, latin, tint, background } = duelIdentity(id);
  const emblem = shop ? storeLogo(shop, { width: 74, height: 56, mapPin: true })
    : label === "SMOKE LAB" && el("i.vs-insignia", { text: "SL" });
  const affiliation = label && el("div.vs-affiliation", [
    emblem ? el("span.vs-shield", { "aria-hidden": "true" }, [emblem]) : null,
    el("span.vs-shop", { text: label }),
  ]);
  const [x, y, height] = HEADS[id] || [50, 25, 40];
  // 通常立ち絵は顔アイコンの実測値（896×1200）から目の位置を合わせる。
  const portrait = src && el("img.vs-art", {
    src, alt: "", draggable: "false", onerror: e => e.currentTarget.remove(),
    style: frame ? {
      width: `${89600 / frame.unit}%`, left: `${-100 * frame.eye[0] / frame.unit}%`, top: `${-100 * frame.eye[1] / frame.unit}%`,
    } : { width: `${10000 / height}%`, left: `${-100 * x / height}%`, top: `${-100 * y / height}%` },
  });
  const style = { "--tint": duel ? tint : COLORS[index] };
  if (duel && background) style["--room"] = `url("${background}")`;
  const panel = el("div.vs-fighter", {
    dataset: { id }, style,
  }, [
    el("div.vs-plane", [
      el("div.vs-back"),
      duel && el("span.vs-latin", { text: latin, "aria-hidden": "true" }),
      el("div.vs-head", [portrait]),
    ]),
    el("div.vs-caption", [
      el("b.vs-name", { text: name, style: { "--letters": [...name].length } }),
      affiliation,
    ]),
  ]);
  return { panel, portrait, name, label, style, urls: [src, storeLogoUrl(shop), duel && background] };
}

// 文字と店章の周りには境界の光を描かない。
function protectCaptions(ctx, node) {
  const { width, height } = ctx.canvas;
  const sx = width / node.clientWidth, sy = height / node.clientHeight;
  const mask = new Path2D();
  mask.rect(0, 0, width, height);
  for (const box of node.querySelectorAll(".vs-caption")) {
    const pad = 12;
    mask.rect((box.offsetLeft - pad) * sx, (box.offsetTop - pad) * sy,
      (box.offsetWidth + 2 * pad) * sx, (box.offsetHeight + 2 * pad) * sy);
  }
  ctx.clip(mask, "evenodd");
}

// 芯が途切れないように白を最後に引き、細い枝と外側の光を各選手の色で描く。
function discharge(ctx, four) {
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
    const color = four ? COLORS[i] : "#ff5821";
    const points = seam.map(point);
    if (!four) {
      const line = new Path2D();
      trace(line, points);
      stroke(line, color + "33", 28);
      stroke(line, color, 9);
      stroke(line, "#ffe6a1", 5);
      continue;
    }
    const arc = (spread, step) => points.slice(1).flatMap((end, j) => bolt(...points[j], ...end, spread, step));
    const spine = arc(6, 9);
    const core = new Path2D(), forks = new Path2D();
    trace(core, spine);
    trace(forks, arc(17, 7));
    for (let j = 3; j < spine.length; j += 24) {
      const [x, y] = spine[j];
      trace(forks, bolt(x, y, x + rand(-60, 60), y + rand(-90, 90), 23, 7));
    }
    stroke(core, color + "29", 29);
    stroke(core, color + "5c", 15);
    stroke(core, color, 6);
    stroke(forks, color + "9e", 6);
    stroke(forks, color, 3);
    stroke(forks, "#ffffffcc", 1.1);
    stroke(core, "#ffffff", 2);
  }
}

// 白地の時計盤を抜けると、同じ選手・同じ順序の顔と名札が同時に入る。
// 名札の本体は後段にあるので読み上げは重複させない。
function overture(cast, title) {
  const strips = cast.map(({ portrait, name, label, style }) => {
    const art = portrait?.cloneNode();
    if (art) {
      art.className = "vs-detail";
      art.onerror = () => art.remove();
    }
    return el("div.vs-strip", { style: { ...style, "--letters": [...name].length } }, [
      el("div.vs-zoom", [art]),
      el("div.vs-id", [
        el("b", { text: name }),
        el("span", { text: label }),
      ]),
    ]);
  });
  return el("div.vs-overture", [
    title?.card,
    el("div.vs-lineup", { "aria-hidden": "true" }, [
      ...strips,
      el("img.vs-word", { src: MARK, alt: "" }),
    ]),
    el("div.vs-shutter", { "aria-hidden": "true" }, [
      el("img.vs-dial", { src: DIAL, alt: "" }),
    ]),
  ]);
}

export const playDuel = (rival, canStart) => playBattleVersus(["hajime", rival], null, null, canStart);

export async function playBattleVersus(ids, entrance, chapter = null, canStart = () => true) {
  const mode = showMode();
  if (mode === "off" || !layers.fx) return;
  const four = ids.length === 4, still = mode === "still";
  // 専用曲は150 BPM。16分音符（100ms）を単位に、顔合わせ、紋章、最後の和音へつなぐ。
  const title = chapter && tournamentTitle(chapter);
  const reveal = 800, gate = 3900, impact = 5800;
  const lead = still ? (title ? 1800 : 0) : gate + 240;
  const duration = still ? lead + 1800 : 8000;
  const cast = ids.map((id, index) => fighter(id, index, !four));
  const intro = still ? title?.card : overture(cast, title);
  const urls = [MARK, MEDALLION, SCROLLS, SMOKE, FILIGREE, ...(title?.urls || []), ...cast.flatMap(p => p.urls)].filter(Boolean);
  if (!still) urls.push(DIAL);
  if (!four) urls.push(DUEL_MARK);
  const audio = still ? null : createVersusAudio(chapter, { rushOnly: true });
  const canvas = el("canvas.vs-volts", { width: 640, height: 1280, "aria-hidden": "true" });
  const node = el("div.entrance.battle-vs", {
    dataset: { mode, count: ids.length }, tabindex: "-1",
    style: {
      "--reveal": `${reveal}ms`, "--gate": `${gate}ms`, "--impact": `${impact}ms`, "--exit": `${duration - 400}ms`,
    },
  }, [
    ...cast.map(p => p.panel), canvas,
    el("div.vs-mark", [
      el("div.vs-emblem", { "aria-hidden": "true" }, [
        el("img.vs-scrolls", { src: SCROLLS, alt: "", onerror: e => e.currentTarget.remove() }),
        el("img.vs-medallion", { src: MEDALLION, alt: "", onerror: e => e.currentTarget.remove() }),
      ]),
      el("div.vs-type", [
        el("img", { src: four ? MARK : DUEL_MARK, alt: "VS", onerror: e => e.currentTarget.replaceWith("VS") }),
      ]),
    ]),
    intro,
    !still && el("div.vs-cross", { "aria-hidden": "true" }),
  ]);
  const events = new AbortController();
  const timers = [];
  let resize;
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
        discharge(ctx, four);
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

      // 時計盤では曲の弱起をそのまま聴かせ、煙が広がる時だけ風を足す。
      audio.start();
      later(() => audio.entrance(1), gate);
    });
  } finally {
    resize?.disconnect();
    events.abort();
    audio?.stop();
    for (const timer of timers) clearTimeout(timer);
    node.remove();
  }
}
