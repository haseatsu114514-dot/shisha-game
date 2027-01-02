import { focusObject } from "./object-cuts.js";
// 縦画面「煙の舞台」: 会話と返事。縦専用は会話エンジンからページと絵を直接受け取る。横に戻せる版は #vn から写す。
// 送る・選ぶは本編の会話へ中継する（進行・判定・報酬・既読・LOG は本編のまま）。
// 本文の折り返し・2行ごとの改ページ・文字送りのタイミングはどちらの版も本編の会話エンジンが決める。
// 立ち位置: 今話している人だけを、顔の中心で画面の中央に出す（2026-11-29 オーナー「縦画面は話者だけ出して」「センタリングを」）。
// 大きさははじめ172cmを基準に固定（本体 1.18 倍・足元 1.38 倍）。身長差は spriteScale のずれの約6割。話す人が替わると短い出入りで入れ替える。
import { el } from "../../core/util.js";
import { setData, setFlag } from "../../core/dom-write.js";
import { DB, portraitInfo } from "../../core/data.js";
import { icon, mirrorBackground, textOf, cssUrl, placeOf } from "./frame.js";
import { portraitStillUrl } from "./stills.js";
import { standingFrame } from "../../core/standing-frames.js";
import { bodyAxis } from "./body-axis.js";
import { dialogueBackgroundOptions } from "./dialogue-background.js";
import { FRAMES } from "../../vn/conversation-cutin.js";
import { dialogueView, dialogueControls, dialogueReplies, tapAdvance, CHOICE_KEY_GUARD_MS, activeDialogueId, activeSpeaker } from "../../vn/engine.js";
import { createTypedHtml } from "../../vn/typed-html.js";
import { showShishaDiagram } from "../../vn/shisha-diagram.js";
import { phraseChunks } from "../../vn/text.js";
import { SE } from "../../core/audio.js";

const DEFAULT_ACC = "#c3b0ff";
const BENCH_POSES = new Set(["suko", "watch", "stand", "home", "lookback", "brush", "brush-lift", "bench-groom", "tail"]);

/** 人物の色（登場カットインの色を少し明るくした物）。会話の名前の線・送りの印・返事の光に使う。 */
export function accentOf(id) {
  const color = DB.manifest?.introArt?.[id]?.color || DB.characters?.[id]?.intro_cutin?.color;
  return color ? `color-mix(in srgb, ${color} 70%, #fff)` : DEFAULT_ACC;
}

export const advanceVn = tapAdvance;

const liveChoices = () => dialogueView() ? dialogueReplies() || [] : [...document.querySelectorAll("#vn .vn-choices.show > .vn-choice")];
const choose = (reply) => reply.choose ? reply.choose() : reply.click();
// 映画館のポスター棚（vn/poster-swipe.js）。縦画面の間は上の絵へ移し、送り・決定は本物の棚のまま使う。
const shelfArrow = (dir) => document.querySelector(`.vt-pic > .vn-poster-swipe .vn-poster-arrow.${dir}`);
const usable = (button) => button && !button.disabled && (button.choose || button.getAttribute("aria-disabled") !== "true");

export function createTalkScene(frame, refresh) {
  const bg = el("div.vt-bg");
  const actors = el("div.vt-actors");
  // 香りの霞（本編の .vn-scent）。立ち絵の上・一枚絵の下という本編の重なり順のまま、絵の場所へ写す。
  const scent = el("div.vt-scent", { hidden: true, "aria-hidden": "true", dataset: { test: "vt-scent" } });
  let scentSource = null;
  const cg = el("div.vt-cg", { hidden: true });
  // シーシャの図解（#vn の .sd-diagram, #4583）。縦の絵の場所へ大きく写して読めるようにする。
  const diagram = el("div.vt-diagram", { hidden: true, "aria-hidden": "true", dataset: { test: "vt-diagram" } });
  let diagramSig = "";
  // 会話カットイン（本編の vn/conversation-cutin.js が #vn の中に出す帯）を、縦の絵の場所へ写す層（VPT13）
  const cutin = el("div.vt-cutin", { "aria-hidden": "true", dataset: { test: "vt-cutin" } });
  let cutinSource = null;
  const name = el("div.vt-name", { dataset: { test: "vt-name" } });
  const text = el("p.vt-text", { "aria-live": "polite", dataset: { test: "vt-text" } });
  const inner = el("p.vt-inner", { hidden: true, "aria-live": "polite", "aria-label": "ひよりの本心（はじめには聞こえない）" });
  const next = el("i.vt-next", { hidden: true, "aria-hidden": "true" });
  // 選択肢の見出し行（#4562 / #4589）: 本編の .vn-choices[data-prompt]（「〇〇について聞かれている」の1行）。選んでいる間だけ、テロップの直前の台詞と名前に替えて出す。
  // 台詞の上に足すと返事の札の分だけ画面が上へ押し上がるため（オーナー 2026-12-01「上に圧迫されすぎる」。直前の台詞は LOG で読める）
  const prompt = el("p.vt-prompt", { hidden: true, dataset: { test: "vt-prompt" } });
  const glass = el("div.vt-glass", [text, inner, prompt, next]);
  const choices = el("div.vt-choices", { hidden: true, dataset: { test: "vt-choices" } });
  let firstChoice = null, confirmAfter = 0;
  let pick = 0, choiceSig = "", nameSig = "", castSig = "", acc = DEFAULT_ACC;

  choices.addEventListener("click", (event) => {
    const button = event.target.closest(".vt-choice");
    if (!button) return;
    event.stopPropagation();
    const index = Number(button.dataset.index);
    pick = index;
    const live = liveChoices()[index];
    if (usable(live)) choose(live);
    else renderPick();
  });

  function renderPick() {
    for (const button of choices.children) button.setAttribute("aria-current", String(Number(button.dataset.index) === pick));
  }

  /** 立ち絵: 本編の立ち絵（同じ絵・同じ表情）を、縦の絵の場所の大きさで置き直す。今話している人だけを中央に出す。 */
  let lastKeepId = null;
  function layoutActors(force = false) {
    const view = dialogueView();
    const imgs = view ? [] : [...document.querySelectorAll("#vn .vn-portraits img.portrait")]
      .filter((img) => img.complete && img.naturalWidth && (parseFloat(getComputedStyle(img).opacity) || 0) > 0.02)
      .sort((a, b) => Number(a.dataset.slot || 0) - Number(b.dataset.slot || 0));
    const w = actors.clientWidth, h = actors.clientHeight;
    const speaker = activeSpeaker();
    const byId = view?.actors || new Map(imgs.map((img) => [img.dataset.speaker, img]));
    // 本編は主人公・地の文では立ち絵を出さず、直前の相手を残す。縦も同じ（一人称視点）。
    let showId = null;
    if (speaker && byId.has(speaker)) {
      showId = speaker;
      lastKeepId = speaker;
    } else if (lastKeepId && byId.has(lastKeepId)) {
      showId = lastKeepId;
    }
    const source = showId ? byId.get(showId) : null;
    const dialogue = activeDialogueId();
    const src = source ? (source.currentSrc || source.src) : "";
    const face = (view ? source?.face : source?.dataset.face) || "normal";
    const sig = JSON.stringify([w, h, dialogue, speaker, showId, src, face]);
    const liveId = (speaker && showId === speaker) ? speaker : null;
    if (!force && sig === castSig) return liveId;
    castSig = sig;
    if (!w || !h) return liveId;
    // 大きさは1人のときも2人分の台本のときも同じ（2026-11-29 オーナー「サイズを変えないで」）。
    // 基準: はじめ（spriteScale 1.0＝172cm）の本体の高さを絵の場所の 1.18 倍、足元を 1.38 倍の位置。
    // 身長差は spriteScale の 1.0 からのずれの約6割だけ出す（effective = 1 + (spriteScale - 1) * 0.6）。
    // 横位置は表示する表情の顔を枠の中央へ。
    const body = h * 1.18;
    const feet = h * 1.38;
    const keep = new Set();
    if (source) {
      const id = showId;
      keep.add(id);
      let img = actors.querySelector(`img[data-id="${id}"]:not(.leave)`);
      if (!img) {
        img = el("img.vt-actor.enter", { alt: "", draggable: "false", dataset: { id } });
        if (view) {
          // 縦専用は表示する絵そのものから体の中心を測る。読込中に話者が替わったら古い絵を戻さない。
          img.onload = () => {
            if (img.parentNode === actors && !img.classList.contains("leave")) layoutActors(true);
          };
          img.onerror = () => {
            const actor = view.actors.get(id);
            if (img.parentNode === actors && !img.classList.contains("leave") && actor?.src === img.getAttribute("src")) actor.failed();
          };
        }
        img.src = src;
        actors.append(img);
      } else if (img.getAttribute("src") !== src) {
        img.src = src;
        img.classList.remove("hop"); void img.offsetWidth; img.classList.add("hop");
      }
      if (img.classList.contains("enter") && (!view || img.naturalWidth)) {
        requestAnimationFrame(() => requestAnimationFrame(() => img.classList.remove("enter")));
      }
      const info = portraitInfo(id, face) || {};
      const c = { h: info.h || 0.9, b: info.b ?? 0.05, ax: info.ax ?? 0.5, scale: info.scale || 1 };
      const art = view ? img : source;
      const aspect = art.naturalWidth / art.naturalHeight || 896 / 1200;
      const scale = 1 + (c.scale - 1) * 0.6;
      // ココタンは角炭全体が顔。靴先だけを本文枠の上端に重ね、たれた耳の先と広げた手が画面に収まる幅まで寄る。
      const pakki = id === "pakki", cat = id === "tetsuko";
      // てつこは名前欄の上に足元をそろえる。寝姿も座った姿と同じ縮尺で、耳からしっぽまで見せる。
      const baseline = cat ? h - glass.offsetHeight - w * 0.12 : pakki ? h - glass.offsetHeight + w * 0.025 : feet;
      const visibleH = cat ? Math.min(h * 0.34, w * 0.55) : pakki ? Math.min(w * 1.06, baseline - w * 0.16) : body * scale;
      const imgH = visibleH / c.h;
      const imgW = imgH * aspect;
      const head = baseline - visibleH;
      const measured = standingFrame(info, src);
      const top = head - (1 - c.b - c.h) * imgH + (measured?.shiftY ?? 0) * imgH / 1200;
      const flipped = !view && (source.style.transform.includes("scaleX(-1)") || /matrix\(-/.test(getComputedStyle(source).transform));
      // 未測定の素材は従来の配置へ戻す。ココタンとてつこは体の軸の代わりに目録の ax を使う。
      const axis = measured ? measured.x / 896 : pakki || cat ? c.ax : bodyAxis(art, c.ax);
      const ax = flipped ? 1 - axis : axis;
      img.classList.toggle("flip", flipped);
      // 読込中は前の絵の座標を保ち、onload で新しい顔と軸を同時に切り替える。
      if (art.naturalWidth && (!view || img.complete)) {
        const changedFace = img.dataset.face != null && img.dataset.face !== face;
        img.dataset.face = face;
        img.style.transformOrigin = `${ax * 100}% ${pakki || cat ? (1 - c.b) * 100 : 32}%`;
        Object.assign(img.style, { height: `${imgH}px`, left: `${w * 0.5 - imgW * ax}px`, top: `${top}px` });
        // 差分ごとの余白の違いを移動として見せない。呼吸・跳ね・入退場には触れない。
        if (changedFace && measured) {
          for (const motion of img.getAnimations()) {
            if (motion.transitionProperty === "left" || motion.transitionProperty === "top") motion.finish();
          }
        }
      }
      const live = !!speaker && id === speaker;
      img.classList.toggle("active", live);
      img.classList.remove("back");
      img.classList.toggle("hush", !live);
    }
    for (const img of [...actors.children]) {
      if (keep.has(img.dataset.id) || img.classList.contains("leave")) continue;
      img.classList.add("leave");
      img.classList.remove("enter", "active", "hop");
      const remove = () => { if (img.isConnected) img.remove(); };
      img.addEventListener("transitionend", remove, { once: true });
      setTimeout(remove, 450);
    }
    return liveId;
  }

  /** 香りの霞（vn/engine.js の scent()）。色と生成・消滅のタイミングを会話に合わせる。 */
  function syncScent() {
    const view = dialogueView();
    const src = view ? view.scent : document.querySelector("#vn > .vn-scent");
    if (!src) {
      if (scentSource) { scentSource = null; scent.replaceChildren(); scent.hidden = true; }
      return;
    }
    if (src === scentSource) return;
    scentSource = src;
    scent.replaceChildren(view ? el("div.vn-scent", { style: { "--c1": src.c1, "--c2": src.c2 } }) : src.cloneNode(true));
    scent.hidden = false;
  }

  /** 会話の一枚絵。縦に作り直した絵（stills.js）があればそれを幅いっぱいに（VPT12）、無ければ横長の絵を縦の絵の場所に収め、余白はぼかした同じ絵で埋める。 */
  function legacyCg() {
    const node = document.querySelector("#vn .vn-cg");
    const cs = node ? getComputedStyle(node) : null;
    const landscape = cs ? cssUrl(cs.backgroundImage) : "";
    const id = node?.dataset.portraitCg || node?.dataset.cg || "";
    const portrait = !node?.dataset.portraitCg && node?.dataset.wideFallback === id ? null : portraitStillUrl(id);
    const portraitOnly = !!(node?.dataset.portraitCg && portrait);
    const opacity = cs ? (portraitOnly ? 1 : parseFloat(cs.opacity)) * parseFloat(getComputedStyle(node.parentElement).opacity) : 0;
    if ((landscape || portraitOnly) && opacity > 0.05) return { id, url: portrait || landscape, tall: !!portrait, opacity };
  }
  function syncCg(wideTournamentStage) {
    const view = dialogueView();
    const shot = view ? view.portraitCg || view.cg : legacyCg();
    const on = !!shot;
    const { id, url, tall, opacity = 1 } = shot || {};
    setFlag(cg, "hidden", !on);
    // 提供・調整の引き絵では、実況の名前と声を残し、台に重なる立ち絵を外す。
    setFlag(actors, "hidden", on || wideTournamentStage);
    if (on && (cg.dataset.url !== url || cg.dataset.cg !== id)) {
      cg.dataset.url = url;
      cg.dataset.cg = id;
      cg.classList.toggle("tall", tall); // "portrait" は本編の立ち絵のクラス名なので使わない
      cg.replaceChildren(el("i.vt-cg-fill", { style: { backgroundImage: `url("${url}")` } }), el("i.vt-cg-art", { style: { backgroundImage: `url("${url}")` } }));
    }
    if (on) cg.style.opacity = String(Math.min(1, opacity));
    else if (view && cg.dataset.url) {
      cg.replaceChildren();
      delete cg.dataset.url;
    }
  }

  /** 本編のシーシャ図解を、縦画面の立ち絵の手前へ写す（#4583）。 */
  function syncDiagram() {
    const view = dialogueView();
    const src = view ? view.diagram : document.querySelector("#vn > .sd-diagram");
    const on = !!src;
    // 講座中は立ち絵を滑らせない鍵（#5954。css/vn/shisha-diagram.css）。図解の表示と一緒に付け外しする。
    frame.picture.classList.toggle("sumi-lesson", on);
    setFlag(diagram, "hidden", !on);
    if (!on) {
      if (diagramSig) { diagram.replaceChildren(); diagramSig = ""; }
      return on;
    }
    if (view) {
      if (diagramSig !== src || !diagram.firstElementChild) {
        diagramSig = src;
        showShishaDiagram(src.step, { host: diagram, still: src.still });
        diagram.firstElementChild.classList.add("vt-sd");
      }
      return on;
    }
    const sig = `${src.dataset.step || ""}|${src.classList.contains("sd-still") ? "still" : "motion"}|${src.querySelector(".sd-photo")?.getAttribute("src") || ""}`;
    if (sig === diagramSig) return on;
    diagramSig = sig;
    const copy = src.cloneNode(true);
    copy.classList.add("vt-sd");
    diagram.replaceChildren(copy);
    return on;
  }

  /**
   * 会話カットイン（VPT13。オーナー「縦画面でも会話中にカットインとかたまに入る演出復活させたい」）。
   * 本編の帯（舞台 1280×720 の座標）をそのまま写し、縦の絵の場所の大きさに縮めて置く。出し方・消え方の動きは本編の CSS（css/vn/conversation-cutin.css）のまま。
   * 寄りの帯はテロップの上辺を基準に置き、背景・立ち絵を暗くする幕の手前に出す。大会の目元の帯は幅いっぱいで、絵の場所の真ん中より少し上に。
   */
  function syncCutin(resize = false) {
    const view = dialogueView();
    const layer = view ? null : document.querySelector("#vn .vn-cutin-layer");
    const band = view ? view.cutin?.band : layer?.querySelector(".vn-cutin");
    if (!band) {
      if (cutinSource) { cutin.replaceChildren(); cutin.hidden = true; cutinSource = null; }
      return;
    }
    // 消え始めに作り直すと、顔がもう一度跳ねてしまう。同じ帯には退場の指定だけを写す。
    if (band === cutinSource) {
      const copy = cutin.querySelector(".vn-cutin");
      if (!view && band.dataset.leave && !copy.dataset.leave) {
        copy.dataset.leave = band.dataset.leave;
        copy.classList.add("leave");
        cutin.querySelector(".vn-cutin-dim")?.classList.add("leave");
      }
      if (!resize) return;
    }
    const f = FRAMES[band.dataset.frame] || FRAMES.band;
    const W = frame.picture.clientWidth, H = frame.picture.clientHeight;
    const wide = band.dataset.frame === "eyes";
    // 寄りの帯は幅68%→60%（アダム初回は60%→53%）。背の低い画面では高さも制限する。
    // 決意の目元は全幅のまま高さを30%→26.5%に縮め、顔の中心に合わせて左右を切る。
    const widthRatio = Number(band.dataset.portraitWidth) || 0.60;
    const s = wide ? H * 0.265 / f.h : Math.min(W * widthRatio / f.w, H * 0.207 / f.h);
    const top = wide ? H * 0.38 - (f.h * s) / 2 : 0;
    const left = wide ? W / 2 - f.face[0] * s : 0;
    if (band !== cutinSource) {
      const holder = el("div.vt-cutin-band", { style: { width: `${f.w}px`, height: `${f.h}px` } });
      holder.append(view ? band : band.cloneNode(true));
      const dim = view ? view.cutin.dim : layer.querySelector(".vn-cutin-dim")?.cloneNode(true);
      (wide ? frame.picture : frame.telop).append(cutin);
      cutin.replaceChildren(...(dim ? [dim] : []), holder);
      cutin.dataset.frame = band.dataset.frame;
      cutin.hidden = false;
      cutinSource = band;
    }
    cutin.querySelector(".vt-cutin-band").style.transform = `translate(${left}px, ${top}px) scale(${s})`;
  }

  let drawnPage, writeText = createTypedHtml(text), writeInner = createTypedHtml(inner);
  function syncText(box) {
    const view = dialogueView();
    if (view) {
      const { page } = view;
      if (page === drawnPage) return;
      drawnPage = page;
      // 送り中は増分だけを追加し、出切った時は本編の finalizeRender と同様に全文を描き直す。
      if (page?.complete) { writeText = createTypedHtml(text); writeInner = createTypedHtml(inner); }
      writeText(page?.text || "", page?.spoken || 0);
      writeInner(page?.inner || "", page?.innerShown || 0);
      inner.hidden = !page?.innerShown;
      return;
    }
    box ||= document.querySelector("#vn .vn-box");
    if (!box) return;
    const source = box.querySelector(".vn-text"), voice = box.querySelector(".vn-inner");
    const visible = !!voice && !voice.hidden && !!voice.textContent;
    setFlag(inner, "hidden", !visible);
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
    const view = dialogueView();
    const box = view ? null : document.querySelector("#vn .vn-box");
    if (!view && !box) return;
    // 上の絵: 背景と立ち絵（一枚絵の間は一枚絵だけ）
    const background = dialogueBackgroundOptions();
    const url = mirrorBackground(bg, background);
    frame.setAmbient(url);
    syncScent();
    syncCg(background.wideTournamentStage);
    // 皿を出す行では、直前の話者が残ってテーブルを隠す。洞吹は鉢を持って流しへ。
    const { dialogueId, line } = background;
    // 裏口の短い訪問。通常の座り絵では姿勢が合わない間だけ、ふれあいで使う絵に寄る。
    let pose = "";
    if (dialogueId === "ch3_outing_tetsuko_brush") {
      // ブラシが当たって目を閉じ、手が止まった一拍だけ背を上げる。
      pose = line < 3 ? "lookback" : line === 7 ? "brush-lift" : "brush";
    } else if (dialogueId === "ch3_outing_tetsuko_trust" && line >= 0 && line <= 6) {
      pose = line === 0 ? "approach" : "rub";
    } else if (dialogueId === "ch3_outing_tetsuko_door") {
      if (line <= 1) pose = "home";
      else if (line <= 4) pose = "approach";
      else if (line <= 6) pose = "return";
      else if (line === 7) pose = "tail";
    } else if (dialogueId === "ch3_outing_tetsuko_tongue") {
      pose = line >= 7 ? "bench-groom" : "watch";
    } else if (dialogueId === "ch3_outing_tetsuko_sit" ||
        (dialogueId === "ch3_outing_tetsuko" && line >= 0 && line <= 3)) {
      pose = "suko";
    } else if (dialogueId === "ch3_outing_tetsuko_wait" && line >= 0 && line <= 6) {
      // パンを口に運ぶ一瞬だけ立ち、しまうと前足をつく。選択後の鳴き声は通常の立ち絵。
      pose = line === 3 ? "stand" : "watch";
    } else if (dialogueId === "ch3_outing_tetsuko_lap") {
      // 膝に乗ってから目を閉じる。選択後は本筋の行番号がないので、直前の寝姿を保つ。
      if (line < 0) pose = actors.dataset.tetsuko === "nap" ? "nap" : "";
      else if (line >= 5) pose = "nap";
      else if (line >= 2) pose = "lap";
    } else if (dialogueId === "ch3_outing_tetsuko_belly") {
      pose = "belly";
    } else if (dialogueId === "ch3_outing_tetsuko_box" && line >= 1) {
      pose = line >= 8 ? "box-deep" : "box";
    } else if (dialogueId === "roam_tetsuko_first" && line >= 2) {
      // 塀の上でひと鳴きしてから歩き出す。姿が消えたあとも塀は残す。
      if (line < 5) pose = "wall";
      else if (line < 8) pose = `wall-step-${line - 5}`;
      else pose = "wall-empty";
    } else if (dialogueId === "roam_tetsuko_a" && line >= 0) {
      // 顔を洗う手を止めてから鳴き終わるまで、こちらを向く。
      pose = line >= 3 && line <= 5 ? "glance" : "groom";
    } else if (dialogueId === "roam_tetsuko_c" && line >= 6) {
      pose = "home";
    }
    setData(actors, "tetsuko", pose);
    bg.classList.toggle("tetsuko-bench", BENCH_POSES.has(pose));
    actors.classList.toggle("show-table", dialogueId === "ch1_naru_first" && line === 18);
    actors.classList.toggle("at-sink", dialogueId === "ch3_outing_enmaku_visit_f" && (line === 9 || line === 10));
    const diagramOn = syncDiagram();
    syncCutin();
    const speaking = layoutActors();
    focusObject(actors, background.dialogueId, !cg.hidden || diagramOn || !cutin.hidden || background.wideTournamentStage);

    // 名前と色
    const srcName = box?.querySelector(".vn-name");
    const nameText = view ? view.name.replace(/\s+/g, " ").trim() : srcName?.classList.contains("show") ? textOf(srcName) : "";
    const kind = view ? view.kind : box.classList.contains("reward") ? "reward" : box.classList.contains("thought") ? "thought" : box.classList.contains("narration") ? "narration" : "say";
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
    setData(glass, "kind", kind);
    setFlag(next, "hidden", view ? !view.next : !box.querySelector(".vn-next")?.classList.contains("show"));

    // ポスター棚は上の絵へ。決めた後は本編が外す（engine.js dropPosterShelf）。
    const shelf = view ? view.shelf : document.querySelector("#vn .vn-choices.posters.show > .vn-poster-swipe");
    if (shelf && shelf.parentNode !== frame.picture) frame.picture.append(shelf);
    const posters = !!frame.picture.querySelector(":scope > .vn-poster-swipe");
    setData(frame.root, "posters", posters); // 選ぶ間はテロップと返事の札を隠す（css/vn/poster-swipe.css）

    // 返事
    const list = liveChoices();
    // 送りと決定は同じ位置。札の直接タップは待たせず、丸ボタンの連打だけを防ぐ。
    const first = list[0] || null;
    if (first !== firstChoice) {
      firstChoice = first;
      confirmAfter = first && !posters ? performance.now() + CHOICE_KEY_GUARD_MS : 0;
    }
    const ask = list.length ? (view ? view.prompt : document.querySelector("#vn .vn-choices.show")?.dataset.prompt || "") : "";
    const nextChoices = [ask, ...list.map((button) => button.choose ? JSON.stringify(button) : `${button.getAttribute("aria-disabled")}|${button.className}|${button.innerHTML}`)].join("\n");
    if (nextChoices !== choiceSig) {
      choiceSig = nextChoices;
      pick = Math.max(0, list.findIndex(usable));
      choices.replaceChildren(...list.map((source, index) => {
        const content = source.choose ? el("span", { html: source.html }) : source;
        const note = content.querySelector(".vn-choice-reason");
        const reason = source.reason || textOf(note);
        const main = [...content.childNodes].filter((node) => node !== note).map((node) => node.textContent).join("").replace(/\s+/g, " ").trim();
        const button = el("button.vt-choice", {
          type: "button", style: { "--i": String(index) },
          dataset: { index: String(index), test: `vt-choice-${index}`, hint: (source.hint ?? source.matches(".growth-hint")) ? "growth" : "" },
          "aria-disabled": usable(source) ? null : "true",
        }, [el("i"), el("span", [el("b.vt-ph", phraseChunks(main).flatMap((chunk, i) => (i ? [el("wbr"), chunk] : [chunk]))), reason ? el("small", { text: reason }) : null])]);
        return button;
      }));
      // 見出しは1行（「〇〇について聞かれている」）。改行があっても行ごとに出す
      prompt.replaceChildren(...ask.split("\n").map((part) => el("span", { text: part })));
      if (ask) { choices.setAttribute("role", "group"); choices.setAttribute("aria-label", ask.replace(/\n/g, "")); }
      else { choices.removeAttribute("role"); choices.removeAttribute("aria-label"); }
      renderPick();
    }
    const choosing = list.length > 0;
    setFlag(choices, "hidden", !choosing);
    setFlag(prompt, "hidden", !(choosing && ask));
    glass.classList.toggle("ask", choosing);
    glass.classList.toggle("prompting", choosing && !!ask);
    setData(frame.root, "choosing", choosing);

    // 補助ボタン: 本編の操作（LOG・AUTO・SKIP・設定）。
    const commands = dialogueControls();
    const control = (test) => view ? commands?.[test] : document.querySelector(`#vn .vn-controls button.vn-ctl[data-test="${test}"]`);
    const pressed = (test) => commands ? commands[test].on : control(test)?.getAttribute("aria-pressed") === "true";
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
    const vn = document.getElementById("vn");
    const back = vn.querySelector(":scope > .ts-live-back");
    const front = vn.querySelector(":scope > .ts-live-front");
    if (back) actors.before(back);
    if (front) diagram.after(front);
    frame.picture.classList.toggle("vt-live-hidden", vn.matches(".flashback, .sepia") || !cg.hidden || diagramOn);
    // 上の表示: 場所の名前だけ（VPL12）
    const naruAway = !cg.hidden && cg.dataset.cg === "cg_naru_after_hours";
    frame.setHud("place", { place: naruAway ? "海沿いの町" : placeOf(url) });
  }

  function move(by) {
    const list = liveChoices();
    if (!list.length) return;
    const before = pick;
    pick = (pick + by + list.length) % list.length;
    // 十字キーで選んでいる札を動かした時の小さな音（決定の音とは別。#4716 2026-12-04 オーナー「カーソル移動にもちょっとした効果音」）
    if (pick !== before) {
      confirmAfter = 0;
      SE.uiCursor?.();
    }
    renderPick();
    sync();
  }

  return {
    name: "vn",
    enter() {
      const view = dialogueView();
      if (view) { view.changed = refresh; view.typed = syncText; }
      frame.picture.dataset.kind = "stage";
      frame.picture.append(bg, actors, scent, cg, diagram);
      scent.replaceChildren(); scent.hidden = true; scentSource = null;
      cutin.replaceChildren(); cutin.hidden = true; cutinSource = null;
      diagram.replaceChildren(); diagram.hidden = true; diagramSig = ""; frame.picture.classList.remove("sumi-lesson");
      frame.telop.append(name, glass, choices);
      nameSig = castSig = choiceSig = "^@";
      actors.replaceChildren();
      bg.dataset.sig = "";
    },
    leave() {
      const view = dialogueView();
      if (view) { view.changed = view.typed = null; }
      const vn = document.getElementById("vn");
      const back = frame.picture.querySelector(".ts-live-back");
      const front = frame.picture.querySelector(".ts-live-front");
      if (back) vn.prepend(back);
      if (front) vn.append(front);
      frame.picture.classList.remove("vt-live-hidden");
      // 選んでいる途中で横画面へ戻ったら、棚を本編の選択欄へ返す。
      const shelf = frame.picture.querySelector(":scope > .vn-poster-swipe");
      const home = view ? null : document.querySelector("#vn .vn-choices.posters.show");
      if (shelf) { if (home) home.prepend(shelf); else shelf.remove(); }
      firstChoice = null;
      focusObject(actors, null, true);
      actors.replaceChildren();
      scent.replaceChildren(); scent.hidden = true; scentSource = null;
      cg.hidden = true; cg.replaceChildren(); delete cg.dataset.url;
      diagram.replaceChildren(); diagram.hidden = true; diagramSig = ""; frame.picture.classList.remove("sumi-lesson");
      cutin.replaceChildren(); cutin.hidden = true; cutinSource = null;
      frame.root.dataset.choosing = "false";
      delete frame.root.dataset.posters;
    },
    sync, syncText,
    relayout() { layoutActors(true); syncCutin(true); diagramSig = ""; syncDiagram(); },
    dir(dir) {
      if (dir === "left" || dir === "right") { shelfArrow(dir === "left" ? "prev" : "next")?.click(); sync(); return; }
      if (dir === "up") move(-1); else if (dir === "down") move(1);
    },
    a() {
      const list = liveChoices();
      if (list.length) {
        if (list[0] !== firstChoice || performance.now() < confirmAfter) return;
        if (usable(list[pick])) choose(list[pick]);
        return;
      }
      advanceVn();
    },
    chip(id) {
      const commands = dialogueControls();
      if (dialogueView()) commands?.[id]?.run();
      else document.querySelector(`#vn .vn-controls button.vn-ctl[data-test="${id}"]`)?.click();
    },
    tap() { if (!liveChoices().length) advanceVn(); },
  };
}
