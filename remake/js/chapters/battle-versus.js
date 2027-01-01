// 本編の対戦直前。大会は入場と同じ縦の舞台、一対一ではその場だけ舞台を借りる。
import { el, rand } from "../core/util.js";
import { realName } from "../core/data.js";
import { layers, imageReady } from "../core/ui.js";
import { createVersusAudio } from "../core/audio.js";
import { STORE_LOGOS, storeLogo, storeLogoPinUrl, storeLogoUrl } from "../core/store-logos.js";
import { bolt } from "../core/lightning.js";
import { characterCrest, DOCTOR_INTRO, graphicIntro, headOf } from "../vn/intro-graphic.js";
import { showMode, tournamentStylesReady } from "../craft/tournament-show.js";
import { tournamentTitle } from "./tournament-title.js";

const ART = "img/ui/tournament-show/";
const MARK = ART + "vs-clash.svg";
const SMOKE_RING = ART + "vs-dial.svg";
const SCALE = ART + "vs-scale.svg";
const NEEDLE = ART + "vs-needle.svg";
const MEDALLION = ART + "vs-medallion.svg";
const SCROLLS = ART + "vs-scrolls.svg";
const FILIGREE = "img/ui/title/filigree.svg";
const SHOPS = {
  hajime: "tonari", naru: "naru", adam: "adam", minto: "minto",
  ageha: "ch2_ageha", kumicho: "ch2_kumicho", kuraudo: "ch2_rei",
  ayatori: "ch3_enmaku", steve: "ch3_steve", volk: "ch3_volk",
  master_hookah: "ch4_dubai_longlong",
};
// 東京の店は看板の和名。シェイクは店章を付けず、博士と9000には共通の研究室の紋を付ける。
const LABELS = { volk: "鉄の煙", sheikh: "無所属", dr_charcoal: "SMOKE LAB", shisha_9000: "SMOKE LAB" };

// 地図用の看板が届くまでは SL を残す。
function labInsignia(doctor) {
  const initials = el("i.vs-insignia", "SL");
  if (doctor) {
    el("img.vs-lab-mark", {
      src: storeLogoPinUrl("ch5_lab"), alt: "", draggable: "false",
      onload: e => initials.replaceWith(e.currentTarget),
    });
  }
  return initials;
}

// 左上から入場順。最初の帯と立ち絵の差し色をそろえる。
const CUP_COLORS = ["#b51c37", "#3150a2", "#a33063", "#188276"];
// 一対一は上のはじめが青。大会の入場順と配色は変えない。
const DUEL_COLORS = [CUP_COLORS[1], CUP_COLORS[0]];

// 四人戦の光は、各区画の斜辺と中央の余白に沿わせる。
const center = [50, 50];
const SEAMS = [
  [[46, 41], [59, 0]], [center, [100, 44]], [center, [0, 56]], [[54, 59], [41, 100]],
];
const DUEL = [[center, [100, 45.78]], [center, [0, 54.22]]];

function fighter(id, tint, profile) {
  const name = profile?.name ?? (id === "master_hookah" ? "王 煙楼" : realName(id));
  const art = profile?.portrait ? profile : graphicIntro(id, "vertical-poster");
  const crest = characterCrest(id);
  const doctor = id === "dr_charcoal" && document.body.classList.contains("versus");
  const shop = SHOPS[id];
  const label = profile?.label || LABELS[id] || STORE_LOGOS[shop]?.name;
  const emblem = shop ? storeLogo(shop, { width: 74, height: 56, mapPin: true })
    : label === "SMOKE LAB" && labInsignia(doctor);
  const affiliation = label && el("div.vs-affiliation", [
    emblem ? el("span.vs-shield", { "aria-hidden": "true" }, [emblem]) : null,
    el("span.vs-shop", { text: label }),
  ]);
  const [x, y, height] = profile?.head ?? headOf(id);
  const frame = { width: `${10000 / height}%`, left: `${-100 * x / height}%`, top: `${-100 * y / height}%` };
  const portrait = art && el("img.vs-art", {
    src: doctor ? DOCTOR_INTRO : art.portrait, alt: "", draggable: "false",
    dataset: doctor ? { labPortrait: "" } : null, style: doctor ? null : frame,
  });
  if (portrait) portrait.onerror = ({ currentTarget: img }) => {
    if (!img.hasAttribute("data-lab-portrait")) return img.remove();
    // 寄りと引きの両方で、読込失敗時は本編の絵とその顔位置へ戻す。
    delete img.dataset.labPortrait;
    Object.assign(img.style, frame);
    img.src = art.portrait;
  };
  const panel = el("div.vs-fighter", {
    dataset: { id }, style: { "--tint": tint },
  }, [
    el("div.vs-plane", [
      el("div.vs-back", [
        crest && el("img.vs-personal", { src: crest, alt: "", draggable: "false", onerror: e => {
          const scene = e.currentTarget.closest(".battle-vs");
          if (scene) scene.dataset.emblems = "common";
          e.currentTarget.remove();
        } }),
      ]),
      el("div.vs-head", [portrait]),
    ]),
    el("div.vs-caption", [
      el("b.vs-name", { text: name, style: { "--letters": [...name].length } }),
      affiliation,
    ]),
  ]);
  return { panel, portrait, name, label, crest, tint, urls: [portrait?.getAttribute("src"), storeLogoUrl(shop), crest] };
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
function discharge(ctx, four, colors) {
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
    const color = colors[i];
    const points = seam.map(point);
    const arc = (spread, step) => points.slice(1).flatMap((end, j) => bolt(...points[j], ...end, spread, step));
    const spine = arc(four ? 6 : 10, 9);
    const core = new Path2D(), forks = new Path2D();
    trace(core, spine);
    trace(forks, arc(four ? 17 : 24, 7));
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

// シーシャの紋を抜けると、同じ選手・同じ順序の顔と名札が同時に入る。
// 名札の本体は後段にあるので読み上げは重複させない。
function lineup(cast) {
  const strips = cast.map(({ portrait, name, label, crest, tint }) => {
    const art = portrait?.cloneNode();
    if (art) {
      art.className = "vs-detail";
      art.onerror = portrait.onerror;
    }
    return el("div.vs-strip", { style: { "--tint": tint, "--letters": [...name].length } }, [
      crest && el("img.vs-print", { src: crest, alt: "", draggable: "false", onerror: e => e.currentTarget.remove() }),
      el("div.vs-zoom", [art]),
      el("div.vs-id", [
        el("b", { text: name }),
        el("span", { text: label }),
      ]),
    ]);
  });
  return el("div.vs-lineup", { "aria-hidden": "true" }, [
    ...strips,
    el("img.vs-word", { src: MARK, alt: "" }),
  ]);
}

function overture(cast, title, poster = false) {
  return el("div.vs-overture", [
    title?.card,
    !poster && lineup(cast),
    el("div.vs-shutter", { "aria-hidden": "true" }, [
      el("div.vs-clock", [
        el("img.vs-dial", { src: SCALE, alt: "" }),
        el("img.vs-needle", { src: NEEDLE, alt: "" }),
        el("img.vs-sigil", { src: MEDALLION, alt: "" }),
      ]),
    ]),
  ]);
}

const reveal = 800, gate = 3900, impact = 5800;

// 表示と試合の進行を分離。予告では同じ顔合わせを使い、入力や音声・セーブを扱わない。
function versusStage(cast, mode, intro, duration) {
  const still = mode === "still";
  const canvas = el("canvas.vs-volts", { width: 640, height: 1280, "aria-hidden": "true" });
  const node = el("div.entrance.battle-vs", {
    // 個人紋が揃わない対戦は、これまで通り中央に共通紋を一つだけ出す。
    dataset: { mode, count: cast.length, emblems: cast.every(p => p.crest) ? "players" : "common" },
    tabindex: "-1",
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
        el("img", { src: MARK, alt: "VS", onerror: e => e.currentTarget.replaceWith("VS") }),
      ]),
    ]),
    !still && el("div.vs-call", { text: "対戦開始" }),
    intro,
    !still && el("div.vs-cross", { "aria-hidden": "true" }),
  ]);
  return { node, canvas };
}

export function cupPreview(players, still) {
  const cast = players.map(({ id, name }, i) => fighter(id, CUP_COLORS[i], { name }));
  const { node, canvas } = versusStage(cast, still ? "still" : "full", still ? null : overture(cast), 8000);
  const ctx = canvas.getContext("2d");
  if (ctx) {
    ctx.translate(canvas.width / 2, canvas.height / 2);
    discharge(ctx, true, CUP_COLORS);
  }
  return node;
}

export const playDuel = (rival, canStart, skipLabel, profile) =>
  playBattleVersus(["hajime", rival], null, null, canStart, skipLabel, profile);

// 本編のなる戦と地図の一台勝負。保存済みの勝敗だけを読み、引き分け・提供失敗では従来の講評へ。
export async function playDuelResult(rival, match, current, profile) {
  if (match?.failed || !["win", "lose"].includes(match?.result) || !current()
      || showMode() === "off" || !document.documentElement.hasAttribute("data-vt")) return;
  try {
    const { showWinnerRoulette } = await import("../craft/winner-roulette.js");
    if (!current()) return;
    const styles = tournamentStylesReady();
    if (styles) await styles;
    if (!current()) return;
    const winner = match.result === "win" ? "hajime" : rival;
    const nameOf = id => id === "hajime" ? "はじめ" : profile?.name ?? realName(id);
    await showWinnerRoulette({ finalists: ["hajime", rival], winner, duel: true, runoff: match.runoff, profile },
      match.ballots && !match.runoff ? "常連の投票結果" : "RIVAL BATTLE", nameOf);
  } catch (error) {
    // 発表の読み込みに失敗しても、記録済みの勝負をやり直さずに会話を続ける。
    console.warn("一台勝負の発表を省略しました", error);
  }
}

export async function playBattleVersus(ids, entrance, chapter = null, canStart = () => true, skipLabel = null, profile) {
  const mode = showMode();
  if (mode === "off" || !layers.fx) return;
  const four = ids.length === 4, still = mode === "still";
  const duel = ids.length === 2 ? ids : null;
  // 大会曲の150 BPMを基準にした演出。一対一も同じ8秒で、VSを5.8秒に合わせる。
  const title = chapter && tournamentTitle(chapter);
  const lead = still ? (title ? 1800 : 0) : gate + 240;
  const duration = still ? lead + 1800 : 8000;
  const colors = four ? CUP_COLORS : DUEL_COLORS;
  const cast = ids.map((id, i) => fighter(id, colors[i], id === profile?.id ? profile : undefined));
  // 水煙VSの名乗りは後段と同じポスターに直接入れる。音の起点になる時計の幕は共通。
  const versusDuel = !!duel && document.body.classList.contains("versus");
  const intro = still ? title?.card : overture(cast, title, versusDuel);
  const urls = [
    SMOKE_RING, MARK, MEDALLION, SCROLLS, FILIGREE, ...(still ? [] : [SCALE, NEEDLE]),
    ...(title?.urls || []), ...cast.flatMap(p => p.urls),
  ].filter(Boolean);
  const audio = still ? null : createVersusAudio(chapter, { rushOnly: true, duel, clearCalls: versusDuel, skipNames: profile?.skipNames });
  const { node, canvas } = versusStage(cast, mode, intro, duration);
  if (versusDuel && !still) node.classList.add("sv-poster-duel");
  if (skipLabel) node.append(el("span.sv-duel-skip", skipLabel));
  const events = new AbortController();
  const timers = [];
  let resize, removal;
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
        // 四人の白紋の間は境界を途切れさせず、名札が出たら不透明な下地で光を隠す。
        if (!four || still) protectCaptions(ctx, node);
        ctx.translate(canvas.width / 2, canvas.height / 2);
        ctx.lineJoin = "round";
        discharge(ctx, four, colors);
      });
      resize.observe(node);
    }
    await new Promise(resolve => {
      // LOADなどで舞台が消えたら、予約済みの名前と開始の掛け声もすぐ止める。
      removal = new MutationObserver(() => { if (!node.isConnected) resolve(); });
      removal.observe(node.parentNode, { childList: true });
      const later = (fn, ms) => timers.push(setTimeout(() => node.isConnected ? fn() : resolve(), ms));
      const skip = e => {
        if (e.type === "keydown") {
          if (![" ", "Enter", "Escape"].includes(e.key)) return;
          // 水煙VSのスタンプだけは舞台の外側でも操作する。本編の背面のボタンにはキーを渡さない。
          if (document.querySelector(".vd-stamps .vd-stamp-sheet[open]")) return;
          // 一覧を閉じたキーの長押しでは飛ばさず、押し直したEscapeで演出を飛ばす。
          if (e.target instanceof Element && e.target.closest(".vd-stamps button")
              && (e.key !== "Escape" || e.repeat)) return;
        }
        e.stopPropagation();
        e.preventDefault();
        resolve();
      };
      node.addEventListener("click", skip, { signal: events.signal });
      window.addEventListener("keydown", skip, { capture: true, signal: events.signal });
      // 冒頭の白い幕が開いたら、二人の名前または大会名から開始の掛け声までを予約する。
      const shutter = intro?.querySelector(".vs-shutter");
      function start() {
        if (!node.isConnected || events.signal.aborted) return resolve();
        const started = performance.now();
        later(resolve, duration);
        if (intro) later(() => intro.remove(), lead);
        if (still) return;

        audio.start();
        // 水煙VSは曲の開始時に予約し、幕の描画が遅れても長い名前まで読み切る。
        // 音が揃わなければ幕が開くまで読み込みを待ち、開始の合図だけでも鳴らす。
        const queued = versusDuel && audio.announce(impact / 1000, { requireAll: true });
        if (!queued && (duel || title)) later(async () => {
          await Promise.allSettled(shutter.getAnimations().map(a => a.finished));
          if (events.signal.aborted || !intro.isConnected || !canStart()) return;
          if (performance.now() - started >= gate || (title && !title.card.isConnected)) return;
          audio.announce(impact / 1000);
        }, reveal);
        later(() => audio.entrance(1, gate / 1000), gate - 200);
      }
      // 顔のアニメーションと曲の起点を揃える。
      const first = shutter?.getAnimations()[0];
      if (first) first.ready.then(start, resolve);
      else start();
    });
  } finally {
    removal?.disconnect();
    resize?.disconnect();
    events.abort();
    audio?.stop();
    for (const timer of timers) clearTimeout(timer);
    node.remove();
  }
}
