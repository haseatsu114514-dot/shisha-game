// 縦画面「煙の舞台」: 会話と返事。本編の会話（#vn）を読み、上の絵に背景と立ち絵、下にテロップと返事の札を出す。
// 送る・選ぶは本編の会話へ中継する（進行・判定・報酬・既読・LOG は本編のまま）。
// 本文は本編の会話エンジンが、縦のテロップと同じ字数の幅で2行ずつにページを分ける（css/look-vertical.css が、縦画面の間だけ
// 本編の .vn-text をテロップと同じ比の幅・字の大きさにする）。ここでは本編が今出しているページをそのまま写す。
// 立ち位置: 1人は中央で少し寄り（身長差は半分だけ・見えている頭を中央に）、2人は左右（24%・76%）で身長差そのまま、話す側が手前で明るい。
import { el } from "../../core/util.js";
import { DB, portraitInfo } from "../../core/data.js";
import { icon, mirrorBackground, textOf, cssUrl, placeOf } from "./frame.js";
import { portraitStillUrl } from "./stills.js";
import { FRAMES } from "../../vn/conversation-cutin.js";
import { activeDialogueId, isActiveDialogueLine } from "../../vn/engine.js";

const DEFAULT_ACC = "#c3b0ff";
const CH1_PAKKI_DIALOGUES = new Set(["ch1_tournament_opening", "ch1_tournament_r1_end"]);
const CH1_TOURNAMENT_WIDE_OPENERS = new Set([
  "ch1_tournament_served",
  "tournament_craft_1_serve",
  "ch1_tournament_r3_end",
  "remake_round4_end",
]);
const CH1_TONARI_PAIR = new Map([
  ["ch1_tsumugi_research", "tsumugi"],
  ["remake_first_brew_order", "oneesan"],
  ["ch1_tutorial_oneesan", "oneesan"],
]);
/**
 * 1人表示の横位置（VPN34・#4561）: 見えている頭の中心を画面の中央に置く。
 * 縦画面の1人表示は頭から腰までしか見えないので、足元の中心（manifest の ax）で置くと、頭や上半身が傾いた絵
 * （スミさんの考え顔・みんとの私服など）が左右へ寄って見える。絵の不透明部分の上から2割（頭）の重心で合わせる
 * （build_manifest.py の spriteAnchor "head" と同じ測り方）。絵ごとに一度だけ小さく描いて測るので、表情・衣装・ドット絵のどれにも効く。
 * 測れない時（読み取り不可など）は null を返し、呼び出し側は ax のまま置く。
 */
const headCenters = new Map();
const HEAD_SHIFT_MAX = 0.08; // 腕を上げた絵などで頭の帯が大きく偏っても、体が画面から外れないよう ax からの差を抑える
function headCenter(img) {
  const key = img.currentSrc || img.src;
  if (headCenters.has(key)) return headCenters.get(key);
  let center = null;
  try {
    const w = 160, h = Math.max(1, Math.round(w * img.naturalHeight / img.naturalWidth));
    const canvas = document.createElement("canvas");
    canvas.width = w; canvas.height = h;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    ctx.drawImage(img, 0, 0, w, h);
    const alpha = ctx.getImageData(0, 0, w, h).data;
    const solid = (x, y) => alpha[(y * w + x) * 4 + 3] >= 24;
    const rowHas = (y) => { for (let x = 0; x < w; x++) if (solid(x, y)) return true; return false; };
    let top = 0, bottom = h - 1;
    while (top < h && !rowHas(top)) top++;
    while (bottom > top && !rowHas(bottom)) bottom--;
    if (top < h) {
      const band = Math.max(1, Math.round((bottom - top + 1) * 0.2));
      let sum = 0, count = 0;
      for (let y = top; y < Math.min(h, top + band); y++) for (let x = 0; x < w; x++) if (solid(x, y)) { sum += x + 0.5; count++; }
      if (count) center = sum / count / w;
    }
  } catch { center = null; }
  headCenters.set(key, center);
  return center;
}

/** 人物の色（登場カットインの色を少し明るくした物）。会話の名前の線・送りの印・返事の光に使う。 */
export function accentOf(id) {
  const color = DB.manifest?.introArt?.[id]?.color || DB.characters?.[id]?.intro_cutin?.color;
  return color ? `color-mix(in srgb, ${color} 70%, #fff)` : DEFAULT_ACC;
}

/** 本編の会話へ「送る」を中継する。本編は #vn の pointerup で進む（vn/engine.js の buildDom）。 */
export function advanceVn() {
  const box = document.querySelector("#vn.active .vn-box");
  if (!box) return;
  const init = { bubbles: true, cancelable: true, view: window };
  box.dispatchEvent(typeof PointerEvent === "function"
    ? new PointerEvent("pointerup", { ...init, pointerId: 1, pointerType: "touch", isPrimary: true })
    : new MouseEvent("pointerup", init));
}

const liveChoices = () => [...document.querySelectorAll("#vn .vn-choices.show > .vn-choice")];
// 映画館のポスター棚（vn/poster-swipe.js）。縦画面の間は上の絵へ移し、送り・決定は本物の棚のまま使う。
const liveShelf = () => document.querySelector("#vn .vn-choices.posters.show > .vn-poster-swipe");
const shelfArrow = (dir) => document.querySelector(`.vt-pic > .vn-poster-swipe .vn-poster-arrow.${dir}`);
const usable = (button) => button && button.getAttribute("aria-disabled") !== "true" && !button.disabled;

export function createTalkScene(frame) {
  const bg = el("div.vt-bg");
  const actors = el("div.vt-actors");
  const cg = el("div.vt-cg", { hidden: true });
  // 会話カットイン（本編の vn/conversation-cutin.js が #vn の中に出す帯）を、縦の絵の場所へ写す層（VPT13）
  const cutin = el("div.vt-cutin", { "aria-hidden": "true", dataset: { test: "vt-cutin" } });
  let cutinSig = "";
  const name = el("div.vt-name", { dataset: { test: "vt-name" } });
  const text = el("p.vt-text", { dataset: { test: "vt-text" } });
  const inner = el("p.vt-inner", { hidden: true });
  const next = el("i.vt-next", { hidden: true, "aria-hidden": "true" });
  // 選択肢の見出し行（#4562 / #4589）: 本編の .vn-choices[data-prompt]（「〇〇について聞かれている」の1行）。選んでいる間だけ、テロップの直前の台詞と名前に替えて出す。
  // 台詞の上に足すと返事の札の分だけ画面が上へ押し上がるため（オーナー 2026-12-01「上に圧迫されすぎる」。直前の台詞は LOG で読める）
  const prompt = el("p.vt-prompt", { hidden: true, dataset: { test: "vt-prompt" } });
  const glass = el("div.vt-glass", [text, inner, prompt, next]);
  const choices = el("div.vt-choices", { hidden: true, dataset: { test: "vt-choices" } });
  let pick = 0, choiceSig = "", nameSig = "", castSig = "", acc = DEFAULT_ACC;

  choices.addEventListener("click", (event) => {
    const button = event.target.closest(".vt-choice");
    if (!button) return;
    event.stopPropagation();
    const index = Number(button.dataset.index);
    pick = index;
    const live = liveChoices()[index];
    if (usable(live)) live.click();
    else renderPick();
  });

  function renderPick() {
    for (const button of choices.children) button.setAttribute("aria-current", String(Number(button.dataset.index) === pick));
  }

  /** 立ち絵: 本編の立ち絵（同じ絵・同じ表情）を、縦の絵の場所の大きさで置き直す。 */
  function layoutActors(force = false) {
    const imgs = [...document.querySelectorAll("#vn .vn-portraits img.portrait")]
      .filter((img) => img.complete && img.naturalWidth && (parseFloat(getComputedStyle(img).opacity) || 0) > 0.02)
      .sort((a, b) => Number(a.dataset.slot || 0) - Number(b.dataset.slot || 0));
    const w = actors.clientWidth, h = actors.clientHeight;
    const speaking = imgs.find((img) => img.classList.contains("active"))?.dataset.speaker || null;
    const dialogue = activeDialogueId();
    const sig = JSON.stringify([w, h, dialogue, speaking, imgs.map((img) => [img.dataset.speaker, img.currentSrc || img.src])]);
    if (!force && sig === castSig) return speaking;
    castSig = sig;
    if (!w || !h) return speaking;
    const pair = imgs.length >= 2;
    // 第1章の連絡先交換・初回接客では、両端の腕を残すため横幅に合わせて少し引く。
    const partner = CH1_TONARI_PAIR.get(dialogue);
    const tonariPair = partner && pair && imgs.some((img) => img.dataset.speaker === "sumi")
      && imgs.some((img) => img.dataset.speaker === partner);
    const body = tonariPair ? Math.min(h * 0.90, w * 1.36) : h * (pair ? 1.08 : 1.3);
    const feet = h * (tonariPair ? 1.07 : pair ? 1.28 : 1.46);
    const safeTop = h * (pair ? 0.13 : 0.07); // 頭がこれより上へ行かない
    const slots = tonariPair ? [0.27, 0.72] : [0.24, 0.76];
    const keep = new Set();
    imgs.forEach((source, index) => {
      const id = source.dataset.speaker;
      keep.add(id);
      const info = portraitInfo(id, source.dataset.face || "normal") || {};
      const c = { h: info.h || 0.9, b: info.b ?? 0.05, ax: info.ax ?? 0.5, scale: info.scale || 1 };
      const aspect = source.naturalWidth / source.naturalHeight || 896 / 1200;
      const scale = pair ? c.scale : 1 + (c.scale - 1) * 0.5;
      // 煙の頭が人より広く、顔が低い。開会と準備のアナウンスでは高さを抑え、目と口をテロップの上へ。
      const pakki = id === "pakki" && CH1_PAKKI_DIALOGUES.has(dialogue);
      const imgH = pakki ? Math.min(h * (pair ? 0.64 : 0.80), w * (pair ? 0.84 : 1.2)) : body * scale / c.h;
      const imgW = imgH * aspect;
      const head = pakki ? h * 0.16 : Math.max(safeTop, feet - body * scale);
      const top = head - (1 - c.b - c.h) * imgH;
      // 審査員の右に立つ開会カットでは、パッキーの広げた手が入るよう少し内へ寄せる。
      const rightHost = pakki && dialogue === "ch1_tournament_opening" && index === 1;
      const slot = rightHost ? 0.70 : pair ? slots[index] : 0.5;
      let img = actors.querySelector(`img[data-id="${id}"]`);
      const src = source.currentSrc || source.src;
      if (!img) {
        img = el("img.vt-actor.enter", { alt: "", draggable: "false", dataset: { id } });
        img.src = src;
        actors.append(img);
        requestAnimationFrame(() => requestAnimationFrame(() => img.classList.remove("enter")));
      } else if (img.getAttribute("src") !== src) {
        img.src = src;
        img.classList.remove("hop"); void img.offsetWidth; img.classList.add("hop");
      }
      const flip = source.style.transform.includes("scaleX(-1)") || /matrix\(-/.test(getComputedStyle(source).transform);
      img.classList.toggle("flip", flip);
      // 1人は見えている頭を中央へ（VPN34）。2人は従来どおり足元の ax で左右の立ち位置へ
      const headX = pair ? null : headCenter(source);
      const ax = headX === null ? c.ax : Math.min(c.ax + HEAD_SHIFT_MAX, Math.max(c.ax - HEAD_SHIFT_MAX, headX));
      const anchor = flip ? 1 - ax : ax; // 左右反転（scale: -1 1）の絵は、測った位置も鏡写しになる
      Object.assign(img.style, { height: `${imgH}px`, left: `${w * slot - imgW * anchor}px`, top: `${top}px` });
      const active = id === speaking;
      img.classList.toggle("active", active);
      img.classList.toggle("back", pair && speaking !== null && !active);
      img.classList.toggle("hush", speaking === null);
    });
    for (const img of [...actors.children]) if (!keep.has(img.dataset.id)) img.remove();
    return speaking;
  }

  /** 会話の一枚絵。縦に作り直した絵（stills.js）があればそれを幅いっぱいに（VPT12）、無ければ横長の絵を縦の絵の場所に収め、余白はぼかした同じ絵で埋める。 */
  function syncCg(wideTournamentStage) {
    const node = document.querySelector("#vn .vn-cg");
    const cs = node ? getComputedStyle(node) : null;
    const landscape = cs ? cssUrl(cs.backgroundImage) : "";
    const id = node?.dataset.portraitCg || node?.dataset.cg || "";
    const portrait = portraitStillUrl(id);
    const portraitOnly = !!(node?.dataset.portraitCg && portrait);
    const opacity = cs ? (portraitOnly ? 1 : parseFloat(cs.opacity)) * parseFloat(getComputedStyle(node.parentElement).opacity) : 0;
    const on = !!(landscape || portraitOnly) && opacity > 0.05;
    const url = portrait || landscape;
    cg.hidden = !on;
    // 提供・調整の引き絵では、実況の名前と声を残し、台に重なる立ち絵を外す。
    actors.hidden = on || wideTournamentStage;
    if (on && (cg.dataset.url !== url || cg.dataset.cg !== id)) {
      cg.dataset.url = url;
      cg.dataset.cg = id;
      cg.classList.toggle("tall", !!portrait); // "portrait" は本編の立ち絵のクラス名なので使わない
      cg.replaceChildren(el("i.vt-cg-fill", { style: { backgroundImage: `url("${url}")` } }), el("i.vt-cg-art", { style: { backgroundImage: `url("${url}")` } }));
    }
    if (on) cg.style.opacity = String(Math.min(1, opacity));
  }

  /**
   * 会話カットイン（VPT13。オーナー「縦画面でも会話中にカットインとかたまに入る演出復活させたい」）。
   * 本編の帯（舞台 1280×720 の座標）をそのまま写し、縦の絵の場所の大きさに縮めて置く。出し方・消え方の動きは本編の CSS（css/vn/conversation-cutin.css）のまま。
   * 寄りの帯は左端から、絵の場所の幅の 68% で、下端（テロップのすぐ上）に。大会の目元の帯は幅いっぱいで、絵の場所の真ん中より少し上に。
   */
  function syncCutin() {
    const layer = document.querySelector("#vn .vn-cutin-layer");
    const parts = layer ? [...layer.children] : [];
    const band = parts.find((n) => n.classList.contains("vn-cutin"));
    const sig = parts.map((n) => `${n.className}|${n.dataset.cue || ""}|${n.dataset.art || ""}|${n.dataset.leave || ""}`).join("\n");
    if (sig === cutinSig) return;
    cutinSig = sig;
    if (!band) { cutin.replaceChildren(); cutin.hidden = true; delete cutin.dataset.frame; return; }
    const f = FRAMES[band.dataset.frame] || FRAMES.band;
    const W = frame.picture.clientWidth, H = frame.picture.clientHeight;
    const wide = band.dataset.frame === "eyes";
    // 目元の帯は、幅に合わせると縦画面では細すぎる（高さ 162 → 50px ほど）ので、高さを絵の場所の 3 割にして、顔を真ん中に左右を切る
    // 寄りの帯は絵の場所の幅の 68%（2026-11-28 オーナー「少し大きすぎかも　もう一回り小さく」で 80% から縮めた）
    const s = wide ? (H * 0.3) / f.h : (W * 0.68) / f.w;
    const top = wide ? H * 0.38 - (f.h * s) / 2 : H * 0.78 - f.h * s;
    const left = wide ? W / 2 - f.face[0] * s : 0;
    const holder = el("div.vt-cutin-band", { style: { width: `${f.w}px`, height: `${f.h}px`, transform: `translate(${left}px, ${top}px) scale(${s})` } });
    holder.append(band.cloneNode(true));
    const dim = parts.find((n) => n.classList.contains("vn-cutin-dim"));
    cutin.replaceChildren(...(dim ? [el(`i.vt-cutin-dim${dim.classList.contains("leave") ? ".leave" : ""}`)] : []), holder);
    cutin.dataset.frame = band.dataset.frame;
    cutin.hidden = false;
  }

  function syncText(box = document.querySelector("#vn .vn-box")) {
    if (!box) return;
    const source = box.querySelector(".vn-text"), voice = box.querySelector(".vn-inner");
    const visible = !!voice && !voice.hidden && !!voice.textContent;
    inner.hidden = !visible;
    for (const [from, to] of [[source, text], [visible ? voice : null, inner]]) {
      if (from?.childNodes.length === 1 && from.firstChild.nodeType === Node.TEXT_NODE
        && to.childNodes.length === 1 && to.firstChild.nodeType === Node.TEXT_NODE) {
        if (to.firstChild.data !== from.firstChild.data) to.firstChild.data = from.firstChild.data;
      } else if (to.innerHTML !== (from?.innerHTML || "")) {
        to.replaceChildren(...Array.from(from?.childNodes || [], node => node.cloneNode(true)));
      }
    }
  }

  function sync() {
    const box = document.querySelector("#vn .vn-box");
    if (!box) return;
    // 上の絵: 背景と立ち絵（一枚絵の間は一枚絵だけ）
    const dialogueId = activeDialogueId();
    // 提供と二回の調整の直後は、場面を開く行で舞台の四台を見せる。
    const wideTournamentStage = CH1_TOURNAMENT_WIDE_OPENERS.has(dialogueId) && isActiveDialogueLine(0);
    const url = mirrorBackground(bg, { dialogueId, wideTournamentStage });
    frame.setAmbient(url);
    syncCg(wideTournamentStage);
    syncCutin();
    const speaking = layoutActors();

    // 名前と色
    const srcName = box.querySelector(".vn-name");
    const nameText = srcName?.classList.contains("show") ? textOf(srcName) : "";
    const kind = box.classList.contains("reward") ? "reward" : box.classList.contains("thought") ? "thought" : box.classList.contains("narration") ? "narration" : "say";
    if (speaking) acc = accentOf(speaking);
    frame.setAccent(acc);
    const nextName = `${kind}|${nameText}`;
    if (nextName !== nameSig) {
      nameSig = nextName;
      name.className = `vt-name ${kind}`;
      name.innerHTML = kind === "thought" ? `${icon("think")}<b></b>` : "<b></b>";
      name.querySelector("b").textContent = nameText;
      name.hidden = !nameText && kind !== "thought";
    }

    syncText(box);
    glass.dataset.kind = kind;
    next.hidden = !box.querySelector(".vn-next")?.classList.contains("show");

    // ポスター棚は上の絵へ。決めた後は本編が外す（engine.js dropPosterShelf）。
    const shelf = liveShelf();
    if (shelf) frame.picture.append(shelf);
    const posters = !!frame.picture.querySelector(":scope > .vn-poster-swipe");
    frame.root.dataset.posters = String(posters); // 選ぶ間はテロップと返事の札を隠す（css/vn/poster-swipe.css）

    // 返事
    const list = liveChoices();
    const ask = list.length ? document.querySelector("#vn .vn-choices.show")?.dataset.prompt || "" : "";
    const nextChoices = [ask, ...list.map((button) => `${button.getAttribute("aria-disabled")}|${button.className}|${button.innerHTML}`)].join("\n");
    if (nextChoices !== choiceSig) {
      choiceSig = nextChoices;
      pick = Math.max(0, list.findIndex(usable));
      choices.replaceChildren(...list.map((source, index) => {
        const reason = source.querySelector(".vn-choice-reason");
        const main = [...source.childNodes].filter((node) => node !== reason).map((node) => node.textContent).join("").replace(/\s+/g, " ").trim();
        const button = el("button.vt-choice", {
          type: "button", style: { "--i": String(index) },
          dataset: { index: String(index), test: `vt-choice-${index}`, hint: source.matches(".fortune-hint") ? "fortune" : source.matches(".growth-hint") ? "growth" : "" },
          "aria-disabled": usable(source) ? null : "true",
        }, [el("i"), el("span", [el("b", { text: main }), reason ? el("small", { text: textOf(reason) }) : null])]);
        return button;
      }));
      // 見出しは1行（「〇〇について聞かれている」）。改行があっても行ごとに出す
      prompt.replaceChildren(...ask.split("\n").map((part) => el("span", { text: part })));
      if (ask) { choices.setAttribute("role", "group"); choices.setAttribute("aria-label", ask.replace(/\n/g, "")); }
      else { choices.removeAttribute("role"); choices.removeAttribute("aria-label"); }
      renderPick();
    }
    const choosing = list.length > 0;
    choices.hidden = !choosing;
    prompt.hidden = !(choosing && ask);
    glass.classList.toggle("ask", choosing);
    glass.classList.toggle("prompting", choosing && !!ask);
    frame.root.dataset.choosing = String(choosing);

    // 補助ボタン: 本編の操作（LOG・AUTO・SKIP・設定）。
    const control = (test) => document.querySelector(`#vn .vn-controls button.vn-ctl[data-test="${test}"]`);
    const pressed = (test) => control(test)?.getAttribute("aria-pressed") === "true";
    frame.setChips([
      { id: "vn-log", icon: "log", label: "LOG" },
      { id: "vn-auto", icon: "auto", label: "AUTO", on: pressed("vn-auto") },
      { id: "vn-skip", icon: "skip", label: "SKIP", on: pressed("vn-skip") },
      { id: "vn-config", icon: "gear", label: "設定" },
    ].filter((item) => control(item.id)));
    frame.setPad(choosing
      ? { dirs: posters ? ["left", "right"] : list.length > 1 ? ["up", "down"] : [], a: { face: "ok", disabled: !usable(list[pick]) } }
      : { dirs: [], a: { face: "next" } });

    // 中継の光・帯は liveFrame の実物を使う。連続する会話での更新・撤去は本編が行う。
    const vn = box.parentElement;
    const back = vn.querySelector(":scope > .ts-live-back");
    const front = vn.querySelector(":scope > .ts-live-front");
    if (back) actors.before(back);
    if (front) cutin.before(front);
    frame.picture.classList.toggle("vt-live-hidden", vn.matches(".flashback, .sepia") || !cg.hidden);
    // 上の表示: 場所の名前だけ（VPL12）
    frame.setHud("place", { place: placeOf(url) });
  }

  function move(by) {
    const list = liveChoices();
    if (!list.length) return;
    pick = (pick + by + list.length) % list.length;
    renderPick();
    sync();
  }

  return {
    name: "vn",
    enter() {
      frame.picture.dataset.kind = "stage";
      frame.picture.append(bg, actors, cg, cutin);
      cutin.replaceChildren(); cutin.hidden = true; cutinSig = "";
      frame.telop.append(name, glass, choices);
      nameSig = castSig = choiceSig = "\u0000";
      actors.replaceChildren();
      bg.dataset.sig = "";
    },
    leave() {
      const vn = document.getElementById("vn");
      const back = frame.picture.querySelector(".ts-live-back");
      const front = frame.picture.querySelector(".ts-live-front");
      if (back) vn.prepend(back);
      if (front) vn.append(front);
      frame.picture.classList.remove("vt-live-hidden");
      // 選んでいる途中で横画面へ戻ったら、棚を本編の選択欄へ返す。
      const shelf = frame.picture.querySelector(":scope > .vn-poster-swipe");
      const home = document.querySelector("#vn .vn-choices.posters.show");
      if (shelf) { if (home) home.prepend(shelf); else shelf.remove(); }
      actors.replaceChildren();
      cg.hidden = true; delete cg.dataset.url;
      cutin.replaceChildren(); cutin.hidden = true; cutinSig = "";
      frame.root.dataset.choosing = "false";
      delete frame.root.dataset.posters;
    },
    sync, syncText,
    relayout() { layoutActors(true); cutinSig = ""; syncCutin(); },
    dir(dir) {
      if (dir === "left" || dir === "right") { shelfArrow(dir === "left" ? "prev" : "next")?.click(); sync(); return; }
      if (dir === "up") move(-1); else if (dir === "down") move(1);
    },
    a() {
      const list = liveChoices();
      if (list.length) { if (usable(list[pick])) list[pick].click(); return; }
      advanceVn();
    },
    chip(id) { document.querySelector(`#vn .vn-controls button.vn-ctl[data-test="${id}"]`)?.click(); },
    tap() { if (!liveChoices().length) advanceVn(); },
  };
}
