// シーシャくじの結果を見せる: ガラガラ（motions/garagara.js）を回し、賞の色の玉が出る → 賞の札が開く。
// 抽選と景品の受け渡し・保存は kuji.js が先に済ませている。ここは見せるだけで、状態は変えない。
// - 1回引き: ガラガラ → 光の中で札が開く。箱の最後の1枚なら、札を閉じたあとにもう一度回してラストワン賞（extras）。
// - 連続（5回・10回）: 玉が次々に出て玉置きに並ぶ → 玉の並んだ札を1枚ずつ開く。S賞・ラストワン賞は1枚ずつ大きく見せる。
// - SKIP 中とテストの高速送りでは回さずに札だけ出す（ラストワン賞はトーストで知らせる）。
import { el, sleep } from "../core/util.js";
import { calmFlash } from "../core/transition-kit.js";
import { layers, toast } from "../core/ui.js";
import { SE, createKujiAudio } from "../core/audio.js";
import { RAMUNE } from "../core/ramune.js";
import { rigStageName } from "../core/home-rig-pick.js";
import { TOOL_SKINS, RIG_SKINS, HANDLE_SKINS, MOUTHPIECES, rigBackdropName } from "../core/tool-skins.js";
import { hosePreview } from "../looks/vertical/hose-preview.js";
import { vnTest } from "../vn/engine.js";
import { prizeArt } from "./kuji-prize-art.js";
import { portraitMotion, mountMotion, frameOf } from "../core/motion-frame.js";

/** 持っていた機材をお金（限定の台はくじ券）に替えた賞か。札に出す文は kuji.js が賞に添えている（dupText・dupShort） */
const isDupe = (prize) => prize.dupText != null;

const instant = () => vnTest.turbo || document.body.classList.contains("vn-skip");
const stillOnly = () => !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
const isTop = (rank) => rank === "S" || rank === "LAST";
const rankWord = (prize) => (prize.rank === "LAST" ? "ラストワン賞" : `${prize.rank}賞`);
const prizeName = (prize) => (prize.rank === "LAST" ? prize.name.replace(/^ラストワン賞・/, "") : prize.name);
const bonusExp = (xp) => `経験値 +${xp}`;
// A賞では台本体と限定色を同時に引き、背景が二つ増えることもある。
function photoReward(prize, short = false) {
  const names = [prize.rigSkin, prize.aSkin].map(rigBackdropName).filter(Boolean);
  if (!names.length) return "";
  return short ? `背景 ${names.join("・")}` : `撮影背景「${names.join("」「")}」解放`;
}
const ORDER = ["LAST", "S", "A", "B", "C"];
const bestRank = (results) => ORDER.find((r) => results.some((p) => p.rank === r)) || "C";

// 縦用の描画は幅700の座標で、画面の高さに応じて光・玉受け・題の位置を決める。
// 既存の光学演出と粒子も同じ範囲で合成する。
const PORTRAIT_VIEW = { x: 340, w: 700 };
function openOverlay(ov) {
  if (!portraitMotion()) {
    layers.modal.replaceChildren(ov);
    layers.modal.classList.add("show");
    return () => { layers.modal.classList.remove("show"); layers.modal.replaceChildren(); };
  }
  ov.classList.add("vt-kj");
  ov.dataset.fitHeight = "live";
  let keyboard = false;
  const mounted = mountMotion(ov, { portrait: true });
  ov.setAttribute("role", "dialog");
  ov.setAttribute("aria-label", "シーシャくじ");
  ov.setAttribute("aria-modal", "true");
  ov.onpointerdown = () => { keyboard = false; };
  ov.onkeydown = event => {
    keyboard = true;
    if (event.repeat && (event.key === "Enter" || event.key === " ")) event.preventDefault();
    // 上位賞を拡大した間は背後の一覧にフォーカスを渡さない。
    const layer = ov.querySelector(".kj-showcase") || ov;
    if (event.key !== "Tab") {
      const list = layer.querySelector(".kuji-multi-cards, .kj-body");
      if (!list || list.scrollHeight <= list.clientHeight) return;
      const turn = { ArrowUp: -78, ArrowDown: 78, PageUp: -list.clientHeight, PageDown: list.clientHeight }[event.key];
      if (turn) {
        event.preventDefault();
        list.scrollTop += turn;
      }
      return;
    }
    const items = [...layer.querySelectorAll("button")].filter(b => !b.closest("[inert]") && b.offsetWidth && getComputedStyle(b).visibility === "visible");
    event.preventDefault();
    if (!items.length) return;
    const index = items.indexOf(document.activeElement);
    items[(index + (event.shiftKey ? -1 : 1) + items.length) % items.length].focus({ preventScroll: true });
  };
  return () => {
    mounted.remove();
    // 購入後に売り場が描き直される。Enterを押し続けても再購入しないようタブへ戻す。
    if (keyboard) requestAnimationFrame(() => {
      if (document.activeElement !== document.body) return;
      document.querySelector('[data-test="sheet-shop-tab-kuji"]')?.focus({ preventScroll: true });
    });
  };
}
/** ガラガラを置く器。縦の舞台では 1280×720 の座標の箱を、抽選器のまわりが幅いっぱいになる倍率で置く（中身は箱の外へもはみ出して描く） */
function machineHost(ov) {
  if (!ov.classList.contains("vt-kj")) return { host: ov, opts: {}, done() {} };
  const box = el("div.vt-kj-stage");
  const view = { x: PORTRAIT_VIEW.x, y: 0, w: PORTRAIT_VIEW.w, h: 0 };
  function fit() {
    const { W, H } = frameOf(ov), k = W / view.w;
    view.h = H / k;
    box.style.transform = `translateX(${-view.x * k}px) scale(${k})`;
    for (const key of ["x", "y", "w", "h"]) box.style.setProperty(`--kj-view-${key}`, `${view[key]}px`);
    box.style.setProperty("--vt-skip-top", `${view.h - 130}px`);
  }
  ov.append(box);
  fit();
  const observer = new ResizeObserver(fit);
  observer.observe(ov);
  return { host: box, opts: { narrow: true, view }, done() { observer.disconnect(); box.remove(); } };
}
// 演出の部品は引くときに読み込む（高速送りでは読まない）
const loadMotion = () => Promise.all([import("../motions/garagara.js"), import("../motions/kuji-fx.js"),
  import("../motions/garagara-stage.js"), import("../motions/kuji-night.js")])
  .then(([g, f, s, night]) => ({ garagara: g.garagara, createFx: f.createFx, light: s.RANK_LIGHT,
    shopBackdrop: s.shopBackdrop, paintNight: night.paintNight }));

/** 売り場と結果の小さい札でも、分量・英語のブランド名・台名の末尾はひとまとまりで折り返す。 */
export function nameParts(name, make = el, short = false) {
  if (short && name.endsWith("リッド")) {
    return [name.slice(0, -3), make("span.kj-nowrap", { text: "リッド" })];
  }
  return name.split(/(（[^）]*）|[A-Z]+(?: [A-Z]+)+|モデルの台|削り出しの台)/)
    .map((part, i) => i % 2 ? make("span.kj-nowrap", { text: part }) : part).filter(Boolean);
}

/** 賞の札。short は連続の結果に並べる小さい札（玉が載った伏せた札から開く） */
function prizeCard(prize, short = false) {
  const bonus = prize.bonusReceived;
  const tickets = bonus == null ? "" : bonus > 0 ? `くじ券 +${bonus}枚` : "くじ券は上限";
  const first = prize.firstB;
  const ramune = RAMUNE[prize.firstSRamune];
  const skin = TOOL_SKINS[prize.aSkin];
  const dupe = isDupe(prize);
  const rig = !short && !dupe && rigStageName(prize.equipId);
  const rigSkin = RIG_SKINS[prize.rigSkin];
  const photo = photoReward(prize, short);
  const tip = prize.charBonus;
  const id = prize.skinId;
  const tool = short && prize.rank === "LAST" && id && !dupe
    ? HANDLE_SKINS[id] ? "ハンドル" : MOUTHPIECES[id] ? "マウスピース"
      : { tongs: "トング", hose: "ホース" }[TOOL_SKINS[id]?.tool]
    : "";
  const card = el(`div.kuji-card.rank-${prize.rank}${short ? ".kuji-short" : ""}`, [
    ...(short ? [el("div.kj-ball", { "aria-hidden": "true" })] : prize.rank === "S" ? [el("div.kj-banner", { "aria-hidden": "true", text: "大当たり" })] : []),
    el("div.kj-art", { "aria-hidden": "true" }, [
      prizeArt(prize, short ? 112 : 232),
    ]),
    el("div.kj-body", [
      el("div.kuji-rank", { text: rankWord(prize) }),
      el("div.kuji-name", nameParts(tool ? `${tool}・${prizeName(prize)}` : prizeName(prize), el, short)),
      ...(short ? [] : [el("div.kuji-desc", { text: prize.desc || "" })]),
      rig ? el("div.kuji-hidane.kuji-rig-reward", { text: rigSkin ? `${rig} ＋ 台のスキン` : rig }) : null,
      rigSkin && !rigSkin.finish ? el("div.kuji-hidane.kuji-rig-reward", { text: `台の外観「${rigSkin.name}」` }) : null,
      prize.lastOneXp ? el("div.kuji-hidane", { text: bonusExp(prize.lastOneXp) }) : null,
      ramune ? el("div.kuji-hidane.kuji-first-s", [
        short ? null : el("img", { src: ramune.image, alt: "" }),
        short ? null : el("b", { text: "初回特典" }),
        `${ramune.name} ×1`,
      ]) : null,
      skin ? el("div.kuji-hidane.kuji-skin-reward", [
        short ? null : el("span", { html: hosePreview(skin) }),
        short ? `限定色「${skin.name}」` : el("div", [
          el("b", { text: `限定色「${skin.name}」獲得` }),
          el("div", { text: "持ち物で着せ替え" }),
        ]),
      ]) : null,
      tip ? el("div.kuji-hidane.kuji-mouthpiece-reward", [
        tip.image ? el("img", { src: tip.image, alt: "" }) : null,
        el("div", [
          el("div.kuji-mouthpiece-label", { text: short ? "キャラ特典" : "キャラクター特典" }),
          el("b", short ? { text: tip.pattern || "？？？" } : [tip.title, tip.pattern ? el("span.kj-nowrap", { text: `「${tip.pattern}」` }) : null]),
          tip.note && !short ? el("div", { text: tip.note }) : null,
        ]),
      ]) : null,
      photo ? el("div.kuji-hidane.kuji-photo-reward", { text: photo }) : null,
      first ? el("div.kuji-hidane.kuji-first-b", [
        short ? null : el("b", { text: "初回特典" }),
        el("span", { text: bonusExp(first.xp) }),
      ]) : null,
      tickets ? el("div.kuji-hidane.kuji-bonus", { text: tickets }) : null,
      // 小さい札の重複は「同」バッジと買い取り額（限定の台はくじ券）だけにして、文字を詰めない（#2835）
      ...(!dupe ? [] : short ? [el("div.kuji-dupe", { title: `持っている → ${prize.dupShort}`, "aria-label": `持っている → ${prize.dupShort}` }, [
        el("span.kuji-dupe-badge", { text: "同" }),
        el("span", { text: prize.dupShort }),
      ])] : [el("div.kuji-dupe", { text: prize.dupText })]),
    ]),
    // 札全体のタップで閉じる。文の案内は置かず、右上の × だけ見せる（#2835）
    ...(short ? [] : [el("button.kuji-close", { type: "button", text: "×", "aria-label": "閉じる", dataset: { test: "kuji-close" } })]),
  ]);
  card.title = short ? prizeName(prize) : prize.desc || ""; // スマホでは説明を札に出さず、長押し・ポインタの title で読む（#2729）
  return card;
}

/** 抽選器の舞台を引き継ぎ、札の後ろに賞の色の光を重ねる。 */
function scenery(ov, kit) {
  const { W, H, portrait } = frameOf(ov);
  if (!portrait) return kit.shopBackdrop();
  const width = PORTRAIT_VIEW.w;
  const sky = el("canvas.kj-prize-night", { width, height: Math.round(H * width / W) });
  const ctx = sky.getContext("2d");
  if (ctx) kit.paintNight(ctx, sky.height);
  return sky;
}
const backdrop = (rank, on = false) => el(`div.kj-backdrop${on ? ".on" : ""}`, { "aria-hidden": "true", dataset: { rank } },
  [el("i.kj-rays"), el("i.kj-rays.kj-rays-b"), el("i.kj-halo")]);

function cardSound(rank, sounds) {
  if (rank === "LAST") sounds.play("finale");
  else if (rank === "S") sounds.play("fanfare");
  else if (rank === "A") sounds.play("lock");
  else sounds.play("bell", rank === "B" ? 1.1 : 0.88, 0.55);
}

/** 札が開いた瞬間の粒子。上位ほど多く、S賞・ラストワン賞は紙吹雪 */
function celebrate(fx, light, rank, x = 640, y = 330) {
  const power = { S: 1, LAST: 1, A: 0.6, B: 0.3, C: 0.12 }[rank] ?? 0.12;
  const colors = light[rank] || light.C;
  fx.burst(x, y, { n: Math.round(14 + 80 * power), colors, speed: [160, 420 + 520 * power], spread: Math.PI, gravity: 240, life: [0.5, 1.2], size: [8, 22] });
  fx.burst(x, y, { n: Math.round(8 + 30 * power), colors: [colors[1], "#ffffff"], kind: "streak", speed: [320, 760], spread: Math.PI, gravity: 120, life: [0.25, 0.55], size: [1.6, 3] });
  if (isTop(rank)) fx.confetti({ seconds: 2.9, perSecond: 31, silver: rank === "LAST" });
}

/** 1つの賞を引いて見せる。札が開いたら、片付け用の end() を持つ舞台を返す */
function revealOne(ov, prize, skip, prev, machine = {}) {
  return new Promise((done) => {
    const sounds = createKujiAudio();
    const card = prizeCard(prize);
    const back = backdrop(prize.rank);
    let fx = null, shown = false;
    const stage = { end() { sounds.stop(); fx?.destroy(); back.remove(); card.remove(); } };
    // 前の札が残っていれば、ガラガラが上に重なり切ってから外す（いきなり消えて背景だけになる間を作らない）
    if (prev) setTimeout(() => prev.end(), skip ? 0 : 360);
    const show = (kit) => {
      if (shown) return;
      shown = true;
      prev?.end(); // すぐ SKIP した時も、前の札と重ねて出さない
      ov.dataset.rank = prize.rank;
      if (kit) back.prepend(scenery(ov, kit));
      ov.prepend(back, card);
      card.classList.add("reveal");
      back.classList.add("on");
      if (ov.classList.contains("vt-kj")) card.querySelector(".kuji-close").focus({ preventScroll: true });
      cardSound(prize.rank, sounds);
      if (kit && !calmFlash()) {
        // 光の粒は札の後ろ（明るい紙の上に重ねると濁って見える）。札のまわりにだけ見える
        fx = kit.createFx(ov, { className: "kj-fx kj-fx-card" });
        back.after(fx.canvas);
        celebrate(fx, kit.light, prize.rank, 640, ov.clientHeight / 2);
      }
      done(stage);
    };
    if (skip) { sleep(300).then(() => show(null)); return; }
    // ガラガラが消え始めたところで札を下で開き、重ねて受け渡す
    const spot = machineHost(ov);
    loadMotion().then((kit) => kit.garagara(spot.host, prize.rank, { ...machine, ...spot.opts, onHandoff: () => show(kit) }).then(() => { spot.done(); show(kit); }))
      .catch((e) => { console.error(e); spot.done(); show(null); });
  });
}

/** 1回引きの演出。prize の札を閉じると extras（ラストワン賞）へ続き、全部閉じたら解決する。
 * machine はそのくじの抽選器（{ look: 見た目, title: 黒板に書く名前 }。motions/garagara.js へそのまま渡す） */
export function reveal(prize, extras = [], machine = {}) {
  return new Promise((resolve) => {
    const ov = el("div.kuji-overlay", { dataset: { test: "kuji-reveal" } });
    const closeOverlay = openOverlay(ov);
    const skip = instant();
    const queue = skip ? [prize] : [prize, ...extras];
    let open = false, stage = null, shownAt = 0;
    const next = async () => {
      const p = queue.shift();
      if (!p) {
        stage?.end();
        closeOverlay();
        resolve();
        return;
      }
      stage = await revealOne(ov, p, skip, stage, machine);
      shownAt = performance.now();
      open = true;
      if (skip) for (const ex of extras) {
        await sleep(500);
        const text = isDupe(ex) ? `「${ex.name}」は${ex.dupText}` : `「${ex.name}」を手に入れた！`;
        const rig = RIG_SKINS[ex.rigSkin];
        toast([text, rig && `台の外観「${rig.name}」`, photoReward(ex), ex.lastOneXp && bonusExp(ex.lastOneXp)].filter(Boolean).join(" "), { kind: "good" });
      }
    };
    ov.onclick = (event) => {
      if (!open) return;
      // SKIPや回転を連打した指で、出たばかりの札を閉じない。×は即応。
      if (!skip && ov.classList.contains("vt-kj") && performance.now() - shownAt < 280 && !event.target.closest(".kuji-close")) return;
      open = false;
      SE.click();
      next();
    };
    next();
  });
}

/** 連続で引いた結果。results は引いた順の賞（ラストワン賞を含む）、count は引いた回数。machine は reveal と同じ */
export function revealMany(results, count, machine = {}) {
  return new Promise((resolve) => {
    const quick = instant();
    const best = bestRank(results);
    const sounds = createKujiAudio();
    let fx = null, showFx = null, kit = null, timer = 0, flipping = !quick, closeShow = null, started = false, index = 0;
    let closeOverlay = () => {};
    const finish = () => {
      closeShow?.();
      sounds.stop();
      flipping = false;
      clearTimeout(timer);
      fx?.destroy(); showFx?.destroy();
      closeOverlay();
      resolve();
    };
    const close = el("button.btn.kj-done", { text: "結果を閉じる", onclick: finish });
    const cards = results.map((prize, i) => {
      const card = prizeCard(prize, true);
      card.style.setProperty("--i", String(i));
      if (!quick) card.classList.add("kuji-facedown");
      return card;
    });
    const back = backdrop(best, quick);
    const portrait = portraitMotion();
    const panel = el("div.kuji-multi-panel", [
      portrait ? el("h2", [
        el("span", { text: machine.title || "シーシャくじ" }),
        el("small", { text: `${count}連` }),
      ]) : el("h2", { text: `${count}回の結果` }),
      el("div.kuji-multi-cards", { dataset: { n: String(cards.length) } }, cards),
      el("div.kj-actions", [close]),
    ]);
    const ov = el("div.kuji-overlay.kuji-multi", { dataset: { test: "kuji-multi-reveal", rank: best } }, [back, panel]);
    closeOverlay = openOverlay(ov);
    if (quick) {
      if (portrait) close.focus({ preventScroll: true });
      return;
    }

    /** 札の中心（ステージの座標） */
    const centerOf = (node) => {
      const r = node.getBoundingClientRect(), o = ov.getBoundingClientRect();
      const s = o.width / ov.offsetWidth || 1;
      return [(r.left + r.width / 2 - o.left) / s - (ov.offsetWidth - 1280) / 2, (r.top + r.height / 2 - o.top) / s];
    };
    const openCard = (i, loud) => {
      const card = cards[i], rank = results[i].rank;
      if (!card.classList.contains("kuji-facedown")) return;
      card.classList.remove("kuji-facedown");
      card.classList.add("kj-open");
      if (!loud) return;
      sounds.play("rattle", 1.68, .57);
      if (rank === "A") sounds.play("lock", 1.15, .74);
      if (!fx) return;
      const [x, y] = centerOf(card), colors = kit.light[rank] || kit.light.C;
      const power = { S: 1, LAST: 1, A: 0.7, B: 0.35, C: 0.15 }[rank] ?? 0.15;
      fx.burst(x, y, { n: Math.round(6 + 30 * power), colors, speed: [80, 220 + 320 * power], spread: Math.PI, gravity: 260, life: [0.35, 0.9], size: [8, 18] });
    };
    const complete = () => {
      flipping = false;
      // 同じ場所を連打しても閉じないよう、めくるボタンの枠は受取内訳に渡す。
      if (portrait) {
        close.focus({ preventScroll: true });
        const hits = results.filter(p => p.rank === best);
        const label = best === "LAST" ? rankWord(hits[0]) : `${rankWord(hits[0])}　${hits.length}本`;
        flipBtn.replaceWith(el(`span.kj-tally-result.rank-${best}`, [
          el("i.kj-ball", { "aria-hidden": "true" }), label,
        ]));
      } else flipBtn.remove();
      panel.classList.add("kj-complete");
      if (best !== "C" && best !== "B") sounds.play("bell", 1.25);
    };
    /** S賞・ラストワン賞は1枚ずつ大きく見せる（タップで戻る） */
    const showcase = (prize) => new Promise((shownDone) => {
      const prizeSounds = createKujiAudio();
      const big = prizeCard(prize);
      big.classList.add("reveal");
      const glow = backdrop(prize.rank, true);
      if (kit) glow.prepend(scenery(ov, kit));
      const layer = el("div.kj-showcase", { dataset: { rank: prize.rank, test: "kuji-showcase" } }, [glow, big]);
      const end = () => {
        if (!closeShow) return;
        closeShow = null;
        prizeSounds.stop();
        showFx?.destroy(); showFx = null;
        layer.remove();
        if (portrait) flipBtn.focus({ preventScroll: true });
        shownDone();
      };
      layer.onclick = (e) => { e.stopPropagation(); SE.click(); end(); };
      closeShow = end;
      ov.append(layer);
      if (portrait) big.querySelector(".kuji-close").focus({ preventScroll: true });
      cardSound(prize.rank, prizeSounds);
      if (fx) {
        showFx = kit.createFx(layer, { className: "kj-fx kj-fx-card" });
        glow.after(showFx.canvas);
        celebrate(showFx, kit.light, prize.rank, 640, layer.clientHeight / 2);
      }
    });
    const step = async () => {
      if (!flipping || !ov.isConnected) return;
      if (index >= cards.length) { complete(); return; }
      const i = index++, rank = results[i].rank;
      if (isTop(rank)) {
        await showcase(results[i]);
        if (!flipping) return;
      }
      openCard(i, true);
      // ひと組ずつ右の札を追いかけ、次の段に移る時だけ間を取る。
      const beat = portrait ? (i % 2 ? 203 : 117) : 240;
      timer = setTimeout(step, isTop(rank) ? 420 : rank === "A" ? (portrait ? 345 : 560) : beat);
    };
    const flipAll = () => {
      flipping = false;
      clearTimeout(timer);
      closeShow?.();
      panel.classList.add("kj-instant");
      cards.forEach((_, i) => openCard(i, false));
      complete();
    };
    const flipBtn = el("button.btn.small.kuji-flip-all", { text: "すべてめくる", dataset: { test: "kuji-flip-all" }, onclick: flipAll });
    close.before(flipBtn);
    panel.classList.add("kj-wait"); // ガラガラが終わるまで隠す
    /** 玉の並んだ札を配り、1枚ずつ開き始める */
    const start = (loaded) => {
      if (started || !ov.isConnected) return;
      started = true;
      kit = loaded;
      panel.classList.remove("kj-wait");
      panel.classList.add("kj-in");
      if (portrait) flipBtn.focus({ preventScroll: true });
      if (kit) back.prepend(scenery(ov, kit));
      back.classList.add("on");
      if (kit && !calmFlash()) {
        fx = kit.createFx(ov, { className: "kj-fx kj-fx-card" });
        back.after(fx.canvas); // 粒は札の後ろ
      }
      timer = setTimeout(step, stillOnly() ? 200 : portrait ? 370 : 300 + cards.length * 45);
    };
    const spot = machineHost(ov);
    loadMotion().then((loaded) => loaded.garagara(spot.host, results.map((p) => p.rank), { ...machine, ...spot.opts, onHandoff: () => start(loaded) }).then(() => { spot.done(); start(loaded); }))
      .catch((e) => { console.error(e); spot.done(); start(null); });
  });
}
