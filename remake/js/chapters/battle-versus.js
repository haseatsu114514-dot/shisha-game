// 本編の対戦直前。大会は入場と同じ縦の舞台、一対一ではその場だけ舞台を借りる。
import { el, rand } from "../core/util.js";
import { realName } from "../core/data.js";
import { layers, imageReady } from "../core/ui.js";
import { SE, SYNTH_SE } from "../core/audio.js";
import { STORE_LOGOS, storeLogo, storeLogoUrl } from "../core/store-logos.js";
import { bolt } from "../core/lightning.js";
import { graphicIntro } from "../vn/intro-graphic.js";
import { showMode, tournamentStylesReady } from "../craft/tournament-show.js";

const MARK = "img/ui/tournament-show/versus.svg";
const SHOPS = {
  hajime: "tonari", naru: "naru", adam: "adam", minto: "minto",
  ageha: "ch2_ageha", kumicho: "ch2_kumicho", kuraudo: "ch2_rei",
  ayatori: "ch3_enmaku", steve: "ch3_steve", volk: "ch3_volk",
  master_hookah: "ch4_dubai_longlong",
};
// 東京の店は看板の和名。店舗のない二人には王冠と研究室の紋を付ける。
const LABELS = { volk: "鉄の煙", sheikh: "ドバイ王族", shisha_9000: "SMOKE LAB" };

function fighter(id) {
  const art = graphicIntro(id, "vertical-poster");
  const shop = SHOPS[id];
  const name = id === "master_hookah" ? "王 煙楼" : realName(id);
  const label = LABELS[id] || STORE_LOGOS[shop]?.name;
  const emblem = shop ? storeLogo(shop, { width: 74, height: 56, mapPin: true })
    : el("i.vs-insignia", { text: id === "sheikh" ? "" : "SL" });
  const affiliation = label && el("div.vs-affiliation", [
    el("span.vs-shield", { "aria-hidden": "true" }, [emblem]),
    el("span.vs-shop", [label, id === "sheikh" ? null : el("span", { text: "所属" })]),
  ]);
  // 登場絵の共通の頭の位置 (268,156)、高さ280を基準に、胸から上までを切り取る。
  const f = art?.frame;
  const portrait = f && el("img.vs-art", {
    src: art.portrait, alt: "", draggable: "false", onerror: e => e.currentTarget.remove(),
    style: { width: `${100 * f.width / 280}%`, left: `${100 * (f.left - 268) / 280}%`, top: `${100 * (f.top - 156) / 280}%` },
  });
  const panel = el("div.vs-fighter", { dataset: { id } }, [
    el("div.vs-plane", [
      el("div.vs-back", { style: { backgroundImage: art?.background ? `url("${art.background}")` : "" } }),
      el("div.vs-head", [portrait]),
    ]),
    el("div.vs-caption", [
      el("b.vs-name", { text: name, style: { "--letters": Math.max(4, [...name].length) } }),
      affiliation,
    ]),
  ]);
  return { panel, urls: [art?.portrait, art?.background, storeLogoUrl(shop)] };
}

// 交点から四方へ走る白い芯と色の違う枝。全画面を明滅させず、放電の形だけを更新する。
function discharge(canvas, four, full) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const cx = canvas.width / 2, cy = canvas.height / 2;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.save();
  ctx.translate(cx, cy);
  ctx.globalCompositeOperation = "lighter";
  ctx.lineJoin = "round";
  const stroke = (path, color, width) => {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.stroke(path);
  };
  const strand = (a, b, amplitude) => {
    const path = new Path2D();
    for (const [x, y] of bolt(...a, ...b, amplitude, 7)) path.lineTo(x, y);
    return path;
  };
  const ends = [[cx, -54], [-cx, 54]];
  if (four) ends.push([27, -cy], [-27, cy]);
  for (const [i, end] of ends.entries()) {
    const color = i % 2 ? "#ff298e" : "#22abff";
    const spine = bolt(0, 0, ...end, four ? 24 : 46, 9);
    const core = new Path2D(), forks = new Path2D();
    for (const [x, y] of spine) core.lineTo(x, y);
    forks.addPath(strand([0, 0], end, four ? 38 : 75));
    for (let j = 1; j < spine.length; j += 9) {
      const [x, y] = spine[j];
      forks.addPath(strand([x, y], [x + rand(-78, 78), y + rand(-95, 95)], 22));
    }
    stroke(core, color + "35", 36);
    stroke(core, color + "80", 17);
    stroke(core, color, 9);
    stroke(core, "#ffffff", 4);
    stroke(forks, color + "80", 5);
    stroke(forks, "#fff5ff", 1.5);
  }
  if (full) {
    const sparks = new Path2D();
    for (let i = 0; i < 74; i++) {
      const angle = rand(0, Math.PI * 2), r = rand(94, 380), end = r + rand(3, 38);
      sparks.moveTo(Math.cos(angle) * r, Math.sin(angle) * r * .68);
      sparks.lineTo(Math.cos(angle) * end, Math.sin(angle) * end * .68);
    }
    stroke(sparks, "#ff5e1166", 5);
    stroke(sparks, "#ffde80", 2);
  }
  ctx.restore();
}

export const playDuel = rival => playBattleVersus(["hajime", rival]);

export async function playBattleVersus(ids, entrance) {
  const mode = showMode();
  if (mode === "off" || !layers.fx) return;
  const four = ids.length === 4, full = mode === "full", still = mode === "still";
  const cast = ids.map(fighter);
  const urls = [MARK, ...cast.flatMap(p => p.urls)].filter(Boolean);
  await Promise.all([tournamentStylesReady(), ...urls.map(url => imageReady(url, 700))]);
  if (entrance && !entrance.isConnected) return;
  const canvas = el("canvas.vs-volts", { width: 640, height: 1280, "aria-hidden": "true" });
  const node = el("div.entrance.battle-vs", { dataset: { mode, count: ids.length }, tabindex: "-1" }, [
    ...cast.map(p => p.panel), canvas,
    el("div.vs-mark", [
      el("img", { src: MARK, alt: "VS", onerror: e => e.currentTarget.replaceWith("VS") }),
    ]),
  ]);
  if (entrance) entrance.replaceWith(node);
  else layers.fx.append(node);
  const events = new AbortController();
  const timers = [];
  const later = (fn, ms) => timers.push(setTimeout(fn, ms));
  let nextArc;
  try {
    node.focus({ preventScroll: true });
    discharge(canvas, four, full);
    await new Promise(resolve => {
      const skip = e => {
        if (e.type === "keydown" && ![" ", "Enter", "Escape"].includes(e.key)) return;
        e.stopPropagation();
        e.preventDefault();
        resolve();
      };
      node.addEventListener("click", skip, { signal: events.signal });
      window.addEventListener("keydown", skip, { capture: true, signal: events.signal });
      later(resolve, still ? 1800 : four ? 3200 : 2700);
      if (!still) SE.whoosh();
      if (!full) return;
      const arc = () => {
        if (!node.isConnected) return resolve();
        discharge(canvas, four, true);
        nextArc = setTimeout(arc, rand(70, 115));
      };
      later(() => { SE.hit(); arc(); }, 440);
      for (const delay of [440, 750, 1430, 2080]) later(() => SYNTH_SE.crackle(), delay);
    });
  } finally {
    events.abort();
    clearTimeout(nextArc);
    for (const timer of timers) clearTimeout(timer);
    node.remove();
  }
}
