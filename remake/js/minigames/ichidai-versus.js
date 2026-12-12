// カードゲーム「一台勝負」の対戦前の「VS」演出。キャラが向かい合い、あいだを電撃が走る
// （2026-11-11 オーナー「対戦する前にVS演出が欲しい。1:1もあるし1:1:1:1の4人のやつとかもあるし。キャラのアイコンと
// ビリビリ電撃が走る感じで」）。人数で並べ方が変わる: 2人は上下、3人は縦3段、4人は四隅で向かい合う。
// 絵は登場カットインのグラフィック絵柄（顔の白い人物絵）と、その人の背景を使う（同日オーナー「VSカットインは登場カットインの
// 顔白いやつ使う。躍動感あるから。背景も登場カットインのやつで」。素材と置き方は vn/intro-graphic.js）。
// その絵が無いキャラは、顔アイコンと色の面で出す。
// 先頭が自分。縦の対戦画面に重ね、タップ・クリック・Enter・Space・Esc で飛ばせる。
// 見た目は css/ichidai-versus.css。規則にも保存にも触れない（見せるだけ）。
import { el } from "../core/util.js";
import { SE } from "../core/audio.js";
import { faceUrl } from "./ichidai-art.js";
import { graphicIntro } from "../vn/intro-graphic.js";

const sfx = (name) => { try { SE[name]?.(); } catch { /* 音は無くても進む */ } };
const NS = "http://www.w3.org/2000/svg";
const svg = (tag, attrs = {}) => { const n = document.createElementNS(NS, tag); for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v); return n; };

// 電撃だけを縦長の SVG に描く。切り分ける位置は css/ichidai-versus.css のパネルとそろえる。
export const VS_LAYOUT = Object.freeze({
  2: { bolts: [[-12, 662, 612, 538]], mark: [[300, 600]] },
  3: { bolts: [[-12, 438, 612, 362], [-12, 838, 612, 762]], mark: [[300, 400], [300, 800]] },
  4: { bolts: [[330, -12, 270, 1212], [-12, 650, 612, 550]], mark: [[300, 600]] },
});
// 登場カットインの人物絵は、頭の高さ280px・顔の中心 (268, 156) にそろえて置かれる（tools/intro_graphic_frames.py）
const HEAD = [268, 156];

/**
 * 稲妻の折れ線。両端は動かさず、あいだを半分に割るたびに中点を線の左右へ振る（割るほど振れ幅を半分に）。
 * 大きな曲がりと細かいギザギザが両方出て、本物の稲妻らしくなる。disp＝最初の振れ幅、minLen＝これより短くなったら割らない
 */
export function bolt(x1, y1, x2, y2, disp = 60, minLen = 12) {
  const out = [[x1, y1]];
  const split = (ax, ay, bx, by, d) => {
    const len = Math.hypot(bx - ax, by - ay);
    if (len < minLen) { out.push([bx, by]); return; }
    const off = (Math.random() * 2 - 1) * d, mx = (ax + bx) / 2 - ((by - ay) / len) * off, my = (ay + by) / 2 + ((bx - ax) / len) * off;
    split(ax, ay, mx, my, d / 2); split(mx, my, bx, by, d / 2);
  };
  split(x1, y1, x2, y2, disp);
  return out;
}
const points = (pts) => pts.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(" ");
const pick = (list) => list[Math.floor(Math.random() * list.length)];

/**
 * @param host 縦の画面いっぱいに広がる要素
 * @param players [{ id（顔アイコンのキャラID）, name, sub（一式の名前など） }] 2〜4人。先頭が自分
 * @param speed 早回し。signal が止まったら片付けて終わる
 * @returns 終わった（か飛ばされた）ら解決する Promise
 */
export function playVersus({ host, players, speed = 1, signal = null, reducedMotion = false } = {}) {
  const list = (players || []).slice(0, 4), n = list.length, layout = VS_LAYOUT[n];
  if (!host?.isConnected || !layout || signal?.aborted) return Promise.resolve();
  const reduced = reducedMotion || matchMedia("(prefers-reduced-motion: reduce)").matches;
  const face = (p) => {
    const url = faceUrl(p.id), blank = () => el("span.ichi-vs-face.is-blank", { text: (p.name || "？").slice(0, 1) });
    return url ? el("img.ichi-vs-face", { src: url, alt: "", draggable: "false", onerror: (e) => { e.currentTarget.replaceWith(blank()); } }) : blank();
  };
  // 登場カットインの絵と背景（無ければ null → 顔アイコンと色の面）
  const art = list.map((p) => graphicIntro(p.id, "graphic"));
  const panel = (g, i) => {
    if (!g) return el(`div.ichi-vs-panel.p-${i}`, { "aria-hidden": "true" });
    const f = g.frame;
    return el(`div.ichi-vs-panel.p-${i}.has-art`, { "aria-hidden": "true" }, [
      g.background ? el("i.ichi-vs-bg", { style: { backgroundImage: `url("${g.background}")` } }) : null,
      // 人物絵の入場は読み込みが終わってから始める（Issue #3643 の横展開。ラクダレース PR #3674 と同じ考え方）。
      // 挿入と同時にアニメーションを始めると、読み込みが遅れた絵だけ後から動きなしでポップインする。
      el("img.ichi-vs-art", { src: g.portrait, alt: "", draggable: "false", dataset: { test: `ichi-vs-art-${i}` },
        // 頭の大きさと位置を基準にする。画像の寸法が異なっても顔が各コマの同じ位置に来る。
        style: { width: `calc(var(--head) * ${f.width / 280})`, translate: `${(f.left - HEAD[0]) * 100 / f.width}% ${(f.top - HEAD[1]) * 100 / f.width}%` },
        onload: (e) => { e.currentTarget.classList.add("is-in"); },
        onerror: (e) => {
          const slot = e.currentTarget.closest(".ichi-vs")?.querySelector(`.ichi-vs-player.p-${i}`);
          e.currentTarget.remove();
          slot?.classList.add("no-art");
          slot?.prepend(el("span.ichi-vs-ring", face(list[i])));
        } }),
    ]);
  };
  const bolts = svg("svg", { class: "ichi-vs-bolts", viewBox: "0 0 600 1200", preserveAspectRatio: "none", "aria-hidden": "true" });
  // 1本の電撃＝太い光と細い芯の「主の筋」と、少しずれて走る「副の筋」。枝は主の筋の途中から斜めに分かれる。
  // まわりに火花が散り、「VS」の文字のまわりにも小さな放電がまとわりつく（2026-11-11 オーナー「稲妻をビリビリさせたい」）
  const strand = (cls) => ({ glow: svg("polyline", { class: `is-glow ${cls}` }), core: svg("polyline", { class: `is-core ${cls}` }) });
  const lines = layout.bolts.map(() => ({ main: strand("is-main"), sub: strand("is-sub"), twigs: Array.from({ length: 5 }, () => svg("polyline", { class: "is-twig" })) }));
  const sparks = Array.from({ length: 18 }, () => svg("line", { class: "is-spark" }));
  const arcs = layout.mark.map(() => Array.from({ length: 4 }, () => svg("polyline", { class: "is-arc" })));
  for (const l of lines) bolts.append(l.sub.glow, l.main.glow, ...l.twigs, l.sub.core, l.main.core);
  bolts.append(...arcs.flat(), ...sparks);
  const markSize = { 2: 175, 3: 112, 4: 132 }[n];
  const strike = () => {
    const along = [];
    layout.bolts.forEach(([x1, y1, x2, y2], k) => {
      const l = lines[k], dir = Math.atan2(y2 - y1, x2 - x1);
      const main = bolt(x1, y1, x2, y2, 32), sub = bolt(x1 + (Math.random() - 0.5) * 60, y1, x2 + (Math.random() - 0.5) * 60, y2, 42, 16);
      l.main.glow.setAttribute("points", points(main)); l.main.core.setAttribute("points", points(main));
      l.sub.glow.setAttribute("points", points(sub)); l.sub.core.setAttribute("points", points(sub));
      // 副の筋はときどき消える（明滅）
      const showSub = Math.random() < 0.7;
      l.sub.glow.style.opacity = showSub ? "" : "0"; l.sub.core.style.opacity = showSub ? "" : "0";
      for (const twig of l.twigs) {
        const [sx, sy] = main[1 + Math.floor(Math.random() * (main.length - 2))], a = dir + (Math.random() < 0.5 ? -1 : 1) * (0.35 + Math.random() * 0.9), r = 24 + Math.random() * 70;
        twig.setAttribute("points", points(bolt(sx, sy, sx + Math.cos(a) * r, sy + Math.sin(a) * r, r * 0.3, 8)));
        twig.style.opacity = Math.random() < 0.8 ? "" : "0";
      }
      along.push(...main);
    });
    for (const sp of sparks) {
      const [x, y] = pick(along), a = Math.random() * Math.PI * 2, r1 = 6 + Math.random() * 18, r2 = r1 + 8 + Math.random() * 26;
      sp.setAttribute("x1", (x + Math.cos(a) * r1).toFixed(1)); sp.setAttribute("y1", (y + Math.sin(a) * r1).toFixed(1));
      sp.setAttribute("x2", (x + Math.cos(a) * r2).toFixed(1)); sp.setAttribute("y2", (y + Math.sin(a) * r2).toFixed(1));
    }
    layout.mark.forEach(([cx, cy], m) => {
      for (const arc of arcs[m]) {
        const a = Math.random() * Math.PI * 2, b = a + (Math.random() < 0.5 ? -1 : 1) * (0.5 + Math.random() * 0.9), rx = markSize * 0.62, ry = markSize * 0.42;
        arc.setAttribute("points", points(bolt(cx + Math.cos(a) * rx, cy + Math.sin(a) * ry, cx + Math.cos(b) * rx, cy + Math.sin(b) * ry, markSize * 0.18, 7)));
        arc.style.opacity = Math.random() < 0.75 ? "" : "0";
      }
    });
    // 電撃の強弱は狭い範囲でつける
    bolts.style.setProperty("--zap", (0.72 + Math.random() * 0.28).toFixed(2));
  };
  strike();
  const node = el(`div.ichi-vs.n-${n}${reduced ? ".is-still" : ""}`, { role: "button", "aria-label": `対戦：${list.map((p) => p.name).join(" 対 ")}。演出をとばす`, tabindex: "0", dataset: { test: "ichi-vs", count: String(n) } }, [
    ...list.map((_, i) => panel(art[i], i)),
    bolts,
    ...list.map((p, i) => el(`div.ichi-vs-player.p-${i}${art[i] ? "" : ".no-art"}`, { dataset: { test: `ichi-vs-player-${i}`, id: p.id || "" } }, [
      art[i] ? null : el("span.ichi-vs-ring", face(p)), el("b", { text: p.name, class: [...(p.name || "")].length > 7 ? "is-long" : "" }), p.sub ? el("small", { text: p.sub }) : null])),
    ...layout.mark.map(([x, y]) => el("b.ichi-vs-mark", { text: "VS", style: { left: `${x / 6}%`, top: `${y / 12}%` } })),
    el("i.ichi-vs-flash", { "aria-hidden": "true" }),
    el("small.ichi-vs-skip", { text: "タップでとばす" }),
  ]);
  host.append(node);
  // キャッシュ済みで挿入前に読み終わっていた絵は load イベントを取りこぼすので、ここで入場させる
  node.querySelectorAll(".ichi-vs-art").forEach((img) => { if (img.complete && img.naturalWidth > 0) img.classList.add("is-in"); });

  return new Promise((resolve) => {
    const timers = []; let done = false;
    const at = (ms, fn) => timers.push(setTimeout(fn, ms / speed));
    const finish = () => {
      if (done) return; done = true;
      timers.forEach(clearTimeout); clearTimeout(flicker);
      signal?.removeEventListener("abort", finish);
      node.remove(); resolve();
    };
    // ビリビリ: 電撃の形を、短くて不ぞろいな間隔で引き直す
    let flicker = 0;
    const buzz = () => { strike(); flicker = setTimeout(buzz, (28 + Math.random() * 46) / Math.max(1, speed)); };
    if (!reduced) flicker = setTimeout(buzz, 40);
    node.addEventListener("click", (e) => { e.stopPropagation(); finish(); });
    node.addEventListener("keydown", (e) => { if (["Enter", " ", "Escape"].includes(e.key)) { e.preventDefault(); e.stopPropagation(); finish(); } });
    signal?.addEventListener("abort", finish, { once: true });
    node.focus({ preventScroll: true });
    if (reduced) { at(1400, finish); return; }
    sfx("whoosh");
    at(340, () => { node.classList.add("is-clash"); sfx("hit"); sfx("crackle"); });
    at(1080, () => sfx("crackle"));
    at(1950, () => node.classList.add("is-out"));
    at(2250, finish);
  });
}
