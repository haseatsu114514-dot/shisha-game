// 再訪時のプリ機。スタートから印刷まで縦の舞台を1枚だけ使う。
// 受け取りで落書き（おまかせは null）を返す。中断は false。料金・履歴は呼び出し側で確定する。
import { clamp, el } from "../core/util.js";
import { DB } from "../core/data.js";
import { homeRigFile } from "../core/scene-art.js";
import { SE, playBgm, requestedBgm, preloadBgm } from "../core/audio.js";
import { on } from "../core/bus.js";
import { trapModalTab } from "../core/ui.js";
import { svg, calmFlash } from "../core/transition-kit.js";
import { createMotionLayer } from "../looks/vertical/motion-layer.js";
import { bindPurikuraGestures } from "./purikura-gestures.js";
import { photoZoom } from "./purikura-zoom.js";
import { purikuraDoodleImage } from "../core/purikura-photo.js";
import { purikuraAttract } from "./purikura-attract.js";
import { unlockedPurikuraStampIds } from "../core/award-rewards.js";
import {
  DOODLE_W, DOODLE_H, DOODLE_FONTS, DOODLE_COLORS, DOODLE_EDGES, DOODLE_PENS, DOODLE_STAMPS, DOODLE_STAMP_CATS,
  DOODLE_LIMITS, DOODLE_BGS, normalizeDoodle, itemNode, strokeNode, doodleSvg, backdropSvg, bgSwatch, photoRig,
} from "../core/purikura-doodle.js";
export { preloadPurikuraAttract } from "./purikura-attract.js";

const TABS = [
  ["pen", "お絵描き", "M5 19l4-1 12-12-4-4L5 14z M14 5l4 4 M3 22h18"],
  ["stamp", "スタンプ", "M12 21C-8 8 6-2 12 6C18-2 32 8 12 21Z"],
  ["text", "もじ", "M4 8V4h16v4 M12 4v16 M8 20h8"],
  ["bg", "背景", "M2 4h20v16H2z M2 18l7-8 5 5 3-3 5 6 M16 8h1"],
  ["rig", "小道具", "M4 20h16L12 3z M9 10h6 M7 15h10 M17 4h5 M19.5 1.5v5"],
];
const icon = d => svg("svg", { viewBox: "0 0 24 24", "aria-hidden": "true" }, [
  svg("path", { d, fill: "none", stroke: "currentColor", "stroke-width": 2.3, "stroke-linecap": "round", "stroke-linejoin": "round" }),
]);
const button = (cls, test, label, onclick) => el("button." + cls, { type: "button", dataset: { test }, onclick }, [label]);

// プリクラの曲（motions/purikura.js の PURIKURA_BGM と同じ3曲。演出の部品は読み込まない）
const MUSIC = ["bgm_purikura", "bgm_purikura_b", "bgm_purikura_d"];
const DOODLE_SECONDS = 120; // らくがきタイムの残り時間（0 になっても終わらせず「延長サービス」にする）
const TARGETS = [{ id: "both", label: "2コマとも" }, { id: "top", label: "上のコマ" }, { id: "bottom", label: "下のコマ" }];
const VIEWS = [{ id: "top", label: "1枚目" }, { id: "bottom", label: "2枚目" }, { id: "whole", label: "全体" }];
const ROW_LABELS = { both: "4コマとも", top: "上の段", bottom: "下の段", whole: "全体" };
const DRAW_ZOOM = 1.25;
const UNDO_MAX = 40;
const sound = (name) => { try { SE[name]?.(); } catch { /* 音が出せなくても描ける */ } };

/** 置く場所（写真の2コマに交互に、前に置いた物と重ならない所から。8つ置いたら少しずらして2周目） */
const SPOTS = [[320, 430], [320, 960], [150, 190], [490, 640], [490, 200], [150, 720], [320, 290], [470, 900]];
function spot(n, [start, end]) {
  const spots = SPOTS.filter(([, y]) => y >= start && y < end);
  const [x, y] = spots[n % spots.length], lap = Math.floor(n / spots.length) % 3;
  return { x: x + lap * 24, y: y + lap * 30 };
}

export function openPurikuraStudio({
  photo, title = "今日のプリクラ", autoLabel = "あげはにおまかせ", receiveLabel = "受け取る",
  renderPhoto, initial = null, owned = [], agehaStarter = false, partnerName = "", fee = 0, signal,
} = {}) {
  if (signal?.aborted) return Promise.resolve(false);
  return new Promise((resolve) => {
    let doc = normalizeDoodle(initial) || normalizeDoodle({ v: 1 }); // らくがきし直す時は、前の落書きから
    const undo = [], redo = [];
    let phase = "start", erasing = false, editing = false, expanded = false;
    let result, timeout, messageTimeout, ticking, closed = false;
    let shelfOpen = false;
    let tab = "bg", selected = -1, placed = doc.items.length, target = "both", view = "whole";
    const pen = { c: "hot", w: "m", e: "white" };
    const style = { f: "maru", c: "hot", e: "white" };
    let stampColor = "hot";
    let stampCat = "all";

    // ───── 写真と落書きの層 ─────
    const rigG = svg("g", { "aria-hidden": "true" });
    const strokesG = svg("g"), itemsG = svg("g"), selG = svg("g", { class: "pks-sel-box" });
    const live = svg("g");
    const layer = svg("svg", { viewBox: `0 0 ${DOODLE_W} ${DOODLE_H}`, class: "pks-layer", "data-test": "pks-layer" }, [rigG, strokesG, itemsG, live, selG]);
    // 下から: 選んだコマの背景 → グリーンバックで抜いた写真（枠つき）→ 落書き
    let backdrop = backdropSvg(doc.bg, photo.panels);
    let shownBg = doc.bg.join(), shownRig = "";
    const shot = purikuraDoodleImage(photo, "落書き前のプリクラ");
    shot.classList.add("pks-shot");
    const photoBox = el("div.pks-photo", { dataset: { test: "pks-photo" } }, [backdrop, shot, layer]);
    // 半分で重ねて切り出すと、下コマの上端に上コマが残る。印刷する原画の同じ境界で切り分ける。
    const split = photo.splitY ?? photo.panels?.[1]?.[1] ?? DOODLE_H / 2;
    const viewBounds = { whole: [0, DOODLE_H], top: [0, split], bottom: [split, DOODLE_H] };
    function cropStyle(id) {
      const [start, end] = viewBounds[id], height = end - start;
      return {
        "--pks-ratio": String(DOODLE_W / height),
        "--pks-photo-layer-height": `${100 * DOODLE_H / height}%`,
        "--pks-photo-layer-top": `${-100 * start / height}%`,
      };
    }

    // 表示範囲を切り替えても、写真と落書きの座標は640×1080の全体を使う。
    function showView(id) {
      endGesture();
      view = id;
      photoBox.dataset.view = id;
      for (const [name, value] of Object.entries(cropStyle(id))) photoBox.style.setProperty(name, value);
      const [start, end] = viewBounds[id];
      const item = doc.items[selected];
      if (item && (item.y < start || item.y >= end)) select(-1);
      resetToolZoom();
    }

    // ペンは選んだ1コマに寄り、置く道具はコマ全体が収まる状態に戻す。
    const drawing = () => phase === "edit" && tab === "pen";
    function resetToolZoom() {
      zoom.reset(drawing() && view !== "whole" ? DRAW_ZOOM : 1);
    }

    // ───── 道具 ─────
    const swatches = (current, pick, test) => el("div.pks-swatches", { role: "radiogroup", "aria-label": "色" }, DOODLE_COLORS.map((c) => el("button.pks-swatch", {
      type: "button", title: c.label, "aria-label": c.label, role: "radio", "aria-checked": String(c.id === current()), dataset: { id: c.id, test: `${test}-${c.id}` },
      style: { "--sw": c.hex }, onclick: () => { pick(c.id); sound("select"); sync(); },
    })));
    const choices = (list, current, pick, cls, test, label = (x) => x.label) => el(`div.pks-choices.${cls}`, { role: "radiogroup" }, list.map((x) => el("button.pks-choice", {
      type: "button", role: "radio", "aria-checked": String(x.id === current()), dataset: { id: x.id, test: `${test}-${x.id}` },
      onclick: () => { pick(x.id); sound("select"); sync(); },
    }, [label(x)])));

    const input = el("input.pks-input", { type: "text", maxlength: String(DOODLE_LIMITS.text), placeholder: "文字を入れる", enterkeyhint: "done", autocomplete: "off", dataset: { test: "pks-input" }, "aria-label": "入れる文字" });
    const placeText = el("button.pks-place", { type: "button", text: "置く", dataset: { test: "pks-place-text" }, onclick: () => addText() });
    input.addEventListener("keydown", (e) => { if (e.key === "Enter" && !e.isComposing && e.keyCode !== 229) { e.preventDefault(); addText(); } });

    // もじ・スタンプの書体と色は、選んでいる物にもそのまま効く
    const restyle = (key, value) => { style[key] = value; const it = doc.items[selected]; if (it?.t === "text" && it[key] !== value) { record(); it[key] = value; render(); } };
    const fontLabel = (f) => el("span", { "aria-hidden": "true", text: "あ", style: { fontFamily: f.family, fontWeight: String(f.weight) } });
    // 選べる物の並び（印の付け直しは sync() が、ここで持っている並びに対して行う）
    const pick = {
      font: choices(DOODLE_FONTS, () => style.f, (id) => restyle("f", id), "pks-fonts", "pks-font", (f) => el("span.pks-font-face", [fontLabel(f), el("small", { text: f.label })])),
      textEdge: choices(DOODLE_EDGES, () => style.e, (id) => restyle("e", id), "pks-edges", "pks-edge"),
      textColor: swatches(() => style.c, (id) => restyle("c", id), "pks-text-color"),
      stampColor: swatches(() => stampColor, changeStampColor, "pks-stamp-color"),
      penColor: swatches(() => pen.c, (id) => { pen.c = id; erasing = false; }, "pks-pen-color"),
      pen: choices(DOODLE_PENS, () => pen.w, (id) => { pen.w = id; erasing = false; }, "pks-pens", "pks-pen", (p) => el("span.pks-pen-dot", { style: { "--w": `${p.width}px` } }, [el("small", { text: p.label })])),
      penEdge: choices(DOODLE_EDGES, () => pen.e, (id) => { pen.e = id; erasing = false; }, "pks-edges", "pks-pen-edge"),
    };
    pick.font.setAttribute("aria-label", "書体");
    pick.textEdge.setAttribute("aria-label", "文字のふち");
    pick.pen.setAttribute("aria-label", "ペンの太さ");
    pick.penEdge.setAttribute("aria-label", "ペンのふち");
    // どちらのポーズかを、描いているコマを閉じずに見分けられる。
    const viewRow = choices(VIEWS, () => view, id => {
      if (tab === "bg") target = id === "whole" ? "both" : id;
      showView(id);
    }, "pks-views", "pks-view", ({ id, label }) => el("span.pks-frame-label", [
      id === "whole" ? icon("M5 2h14v20H5z M5 12h14") :
        el("span.pks-snap", { "aria-hidden": "true", style: cropStyle(id) }, [purikuraDoodleImage(photo, "")]),
      photo.fourPanel ? ROW_LABELS[id] : label,
    ]));
    viewRow.setAttribute("aria-label", "写真の表示範囲");
    const stampExample = (id) => itemNode({ t: "stamp", id, x: 0, y: 0, s: 1, r: 0, c: stampColor });
    const unlockedStamps = unlockedPurikuraStampIds();
    const availableStamps = DOODLE_STAMPS.filter((st) => st.cat !== "character" || unlockedStamps.has(st.id));
    const stampButtons = availableStamps.map((st) => el("button.pks-stamp", { type: "button", title: st.label, "aria-label": st.label, dataset: { id: st.id, cat: st.cat || "all", test: `pks-stamp-${st.id}` }, onclick: () => addStamp(st.id) },
      [svg("svg", { viewBox: "-60 -60 120 120", "aria-hidden": "true" }, [stampExample(st.id)])]));
    const stampHint = el("p.pks-hint", { hidden: true, text: "好感度♥5のアワード報酬を受け取ると使えます。" });
    // スタンプのカテゴリ絞り込み（増えてきたのでタブで選ぶ。2026-12-05 オーナー指示）
    const applyStampCat = () => {
      for (const b of stampButtons) b.hidden = stampCat !== "all" && b.dataset.cat !== stampCat;
      stampHint.hidden = stampCat !== "character" || stampButtons.some((b) => !b.hidden);
    };
    pick.cat = choices(DOODLE_STAMP_CATS, () => stampCat, (id) => {
      stampCat = id;
      applyStampCat();
      toolPanels.scrollTop = 0;
    }, "pks-cats", "pks-stamp-cat");
    pick.cat.setAttribute("aria-label", "スタンプの種類");
    // 職人プリは左右2コマずつ、段ごとに背景を選ぶ。
    const targetRow = choices(TARGETS, () => target, (id) => { target = id; showView(id === "both" ? "whole" : id); },
      "pks-targets", "pks-bg-target", ({ id, label }) => photo.fourPanel ? ROW_LABELS[id] : label);
    targetRow.setAttribute("aria-label", "背景を変えるコマ");
    const bgButtons = DOODLE_BGS.map((b) => el("button.pks-bg", { type: "button", "aria-label": b.label, role: "radio", dataset: { id: b.id, test: `pks-bg-${b.id}` },
      onclick: () => setBg(b.id) }, [bgSwatch(b.id), el("span", { text: b.label })]));
    for (const b of bgButtons) b.firstChild.setAttribute("preserveAspectRatio", "xMidYMid slice");
    const bgGroup = id => id?.startsWith("flavor-") ? 1 : id?.startsWith("nagoya-") ? 2 : 0;
    const bgGrid = el("div.pks-bgs", { role: "radiogroup", "aria-label": "背景" }, bgButtons);
    const bgPages = el("div.pks-pages", { role: "group", "aria-label": "背景の種類" },
      ["パターン", "フレーバー", "名古屋"].map((label, i) =>
        button("pks-choice", "pks-page-" + i, label, () => {
          showPage(i);
          sound("select");
        })));
    function showPage(page) {
      bgGrid.classList.toggle("scenery", page !== 0);
      bgButtons.forEach(b => { b.hidden = bgGroup(b.dataset.id) !== page; });
      [...bgPages.children].forEach((b, i) => b.setAttribute("aria-pressed", String(i === page)));
      toolPanels.scrollTop = 0;
    }
    const rigs = [...new Set(["home_rig_set", ...(owned || [])])].filter(homeRigFile);
    const rigSelect = el("select.pks-rig", { "aria-label": "撮影用の台", dataset: { test: "pks-rig" }, onchange: (event) => {
      record();
      doc.rig = event.target.value;
      closeShelf();
      render();
      sound("select");
    } }, [el("option", { value: "", text: "台なし" }), ...rigs.map(id => el("option", {
      value: id, text: id === "home_rig_set" ? "撮影用の卓上台" : DB.equipById?.[id]?.name || "シーシャ台",
    }))]);
    const eraser = button("pks-choice.pks-eraser", "pks-eraser", "消しゴム", () => {
      erasing = !erasing;
      sync();
    });
    const panels = {
      bg: el("div.pks-panel", { dataset: { tab: "bg" } }, [targetRow, bgPages, bgGrid]),
      rig: el("div.pks-panel", { dataset: { tab: "rig" } }, [el("label.pks-row", [el("span", { text: "撮影用の台" }), rigSelect])]),
      text: el("div.pks-panel", { dataset: { tab: "text" } }, [el("div.pks-row.pks-typing", [input, placeText]), el("div.pks-row.pks-faces", [pick.font, pick.textEdge]), pick.textColor]),
      stamp: el("div.pks-panel", { dataset: { tab: "stamp" } }, [pick.cat, pick.stampColor, stampHint, el("div.pks-stamps", stampButtons)]),
      pen: el("div.pks-panel", { dataset: { tab: "pen" } }, [el("div.pks-row.pks-pen-options", [pick.pen, eraser]), pick.penColor, pick.penEdge]),
    };
    const toolPanels = el("div.pks-tool-panels", Object.values(panels));
    const tabs = el("div.pks-tabs", { role: "tablist", "aria-label": "らくがきの道具" }, TABS.map(([id, label, path]) =>
      el("button.pks-tab", { type: "button", role: "tab", dataset: { id, test: "pks-tab-" + id },
        onclick: () => {
          const switching = tab !== id;
          message.hidden = true;
          shelfOpen = switching ? id !== "pen" : !shelfOpen;
          if (switching) {
            endGesture();
            tab = id;
            erasing = false;
            select(-1);
            if (id === "rig") showView("bottom");
            else resetToolZoom();
            if (id === "bg") target = view === "whole" ? "both" : view;
          }
          sound("select");
          sync();
          toolPanels.scrollTop = 0;
        },
      }, [icon(path), label])));

    function closeShelf() {
      if (phase !== "edit" || !shelfOpen) return;
      const focused = toolPanels.contains(document.activeElement);
      shelfOpen = false;
      sync();
      zoom.apply();
      if (focused) tabs.querySelector('[aria-selected="true"]').focus({ preventScroll: true });
    }
    // ペンの設定を1つ選ぶと、写真へ戻ってそのまま描ける。
    panels.pen.addEventListener("click", event => { if (event.target.closest("button")) closeShelf(); });

    // 選んでいる物（文字・スタンプ）の大きさ・傾き・消す
    const size = el("input.pks-range", { type: "range", min: "0.3", max: "4", step: "0.05", dataset: { test: "pks-size" }, "aria-label": "大きさ" });
    const turn = el("input.pks-range", { type: "range", min: "-180", max: "180", step: "1", dataset: { test: "pks-turn" }, "aria-label": "傾き" });
    const sizeValue = el("span", { "aria-hidden": "true" }), turnValue = el("span", { "aria-hidden": "true" });
    let sliding = false;
    const slide = (key, input) => {
      input.addEventListener("input", () => {
        const it = doc.items[selected];
        if (!it || it[key] === Number(input.value)) return;
        if (!sliding) record();
        sliding = true;
        it[key] = Number(input.value);
        render();
      });
      input.addEventListener("change", () => { sliding = false; });
      input.addEventListener("pointerup", () => { sliding = false; });
      input.addEventListener("pointercancel", () => { sliding = false; });
    };
    slide("s", size); slide("r", turn);
    const remove = el("button.pks-remove", { type: "button", text: "けす", dataset: { test: "pks-remove" }, onclick: () => { if (selected < 0) return; record(); doc.items.splice(selected, 1); select(-1); render(); sound("click"); } });
    const editText = button("pks-tool", "pks-edit-text", "書き直す", () => {
      tab = "text";
      resetToolZoom();
      shelfOpen = true;
      editing = true;
      input.value = doc.items[selected].text;
      placeText.textContent = "変更";
      sync();
      toolPanels.scrollTop = 0;
      input.focus();
      input.select();
    });
    const selBar = el("div.pks-selbar", { hidden: true, dataset: { test: "pks-selbar" } }, [
      el("label.pks-slide", [el("span.pks-slide-caption", ["大きさ", sizeValue]), size]),
      el("label.pks-slide", [el("span.pks-slide-caption", ["傾き", turnValue]), turn]), editText, remove,
    ]);

    const undoButton = button("pks-tool", "pks-undo", "戻す", () => restore(undo, redo));
    const redoButton = button("pks-tool", "pks-redo", "やり直す", () => restore(redo, undo));
    const clearButton = button("pks-tool", "pks-clear", "全消し", () =>
      confirm("らくがきを全部消す？", "背景と小道具は残るよ", "消す", "pks-clear-confirm", () => {
        record();
        doc = { ...doc, items: [], strokes: [] };
        select(-1);
        render();
      }));
    const heading = el("h2.pks-title", { dataset: { test: "pks-title" } });
    const timer = el("span.pks-timer", { hidden: true, dataset: { test: "pks-timer" }, "aria-live": "off" });
    const progress = el("ol.pks-progress", { "aria-label": "プリクラの流れ" },
      ["背景", "撮影", "らくがき", "完成"].map(label => el("li", { text: label })));
    const compare = el("div.pks-compare", { role: "group", "aria-label": "仕上がりの比較" },
      ["らくがき前", "仕上がり"].map((label, i) => button("pks-choice", i ? "pks-after" : "pks-before", label, () => {
        comparePhoto(!i);
        sound("select");
      })));
    function comparePhoto(before) {
      proof.classList.toggle("before", before);
      compare.firstElementChild.setAttribute("aria-pressed", String(before));
      compare.lastElementChild.setAttribute("aria-pressed", String(!before));
      receive.hidden = before;
      returnToProof.hidden = !before;
      edit.hidden = before;
      proofHint.hidden = !before;
    }
    const head = el("header.pks-head", [progress, el("div.pks-heading", [heading, timer, compare]), selBar]);

    const sampleInk = svg("svg", { class: "pks-ink", viewBox: "0 0 140 80", role: "img" });
    const tip = el("span");
    const guide = el("div.pks-guide", [sampleInk, tip]);
    const zoomLabel = el("span");
    const expand = button("pks-expand", "pks-expand", zoomLabel, () => {
      expanded = !expanded;
      root.classList.toggle("expanded", expanded);
      expand.setAttribute("aria-pressed", String(expanded));
      if (tab === "pen") {
        if (expanded) history.append(eraser);
        else panels.pen.firstChild.append(eraser);
        clearButton.hidden = expanded;
      }
      zoom.apply();
      sync();
    });
    expand.prepend(icon("M9 3H3v6 M15 3h6v6 M9 21H3v-6 M15 21h6v-6"));
    expand.setAttribute("aria-pressed", "false");
    const pan = button("pks-choice", "pks-pan", "移動", () => zoom.togglePan());
    const smaller = button("pks-tool", "pks-zoom-out", "−", () => zoom.step(-0.25));
    const larger = button("pks-tool", "pks-zoom-in", "＋", () => zoom.step(0.25));
    smaller.setAttribute("aria-label", "縮小");
    larger.setAttribute("aria-label", "拡大");
    const percent = button("pks-tool", "pks-zoom-reset", "100%", () => zoom.reset());
    percent.setAttribute("aria-label", "等倍に戻す");
    const zoomBar = el("div.pks-zoom", [smaller, percent, larger, pan]);
    undoButton.prepend(icon("M10 5L3 11l7 6 M4 11h10q7 0 7 8"));
    redoButton.prepend(icon("M14 5l7 6-7 6 M20 11H10q-7 0-7 8"));
    clearButton.prepend(icon("M4 6h16 M6 6l1 15h10l1-15 M10 3h4 M10 10v7 M14 10v7"));
    const history = el("div.pks-history", [undoButton, redoButton, clearButton]);
    const viewBar = el("div.pks-viewbar", [viewRow, expand]);
    const toolbar = el("div.pks-toolbar", [history, zoomBar, guide]);
    const tools = el("div.pks-tools", [tabs, toolPanels]);
    const countdown = el("div.pks-count", { dataset: { test: "pks-countdown" }, "aria-live": "polite" });
    const wrap = el("div.pks-photo-wrap", { dataset: { test: "pks-photo-wrap" } }, [photoBox, countdown]);

    const intro = purikuraAttract({ title, fee });
    const start = button("pks-done", "pks-start", "スタート", () => go("background"));
    const shoot = button("pks-done", "pks-shoot", "撮影する", takePhotos);
    shoot.prepend(icon("M2 7h5l2-3h6l2 3h5v13H2z M16 13a4 4 0 1 1-8 0 4 4 0 1 1 8 0"));
    const done = button("pks-done", "pks-done", "できた！", () => {
      if (input.value.trim() && tab === "text" && !addText()) return;
      preview(normalizeDoodle(doc));
    });
    const leave = button("pks-leave", "pks-auto", autoLabel, () => {
      if (phase === "start") preview(null);
      else confirm("おまかせに戻す？", "今の背景も小道具も、らくがきも消えるよ", "おまかせにする", "pks-auto-confirm", () => preview(null));
    });
    const back = button("pks-leave", "pks-back", "戻る", () => go("start"));
    const edit = button("pks-leave", "purikura-doodle-self", "描き直す", () => go(result ? "edit" : "background"));
    const receive = button("pks-done", "purikura-receive", receiveLabel, print);
    const returnToProof = button("pks-leave", "pks-return", "仕上がりへ", () => {
      comparePhoto(false);
      compare.lastElementChild.focus({ preventScroll: true });
      sound("select");
    });
    const proofHint = el("span.pks-proof-hint", { text: fee > 0 ? "比較中・まだ精算されません" : "らくがき前を表示中" });
    const footer = el("footer.pks-foot");
    const proof = el("div.pks-proof");
    const message = el("p.pks-notice", { role: "status", hidden: true });
    const screen = el("div.pks-screen", [intro, head, viewBar, wrap, toolbar, tools, proof, footer, message]);
    const root = el("div.pks.tall.mo-portrait", {
      role: "dialog", "aria-modal": "true", "aria-label": title, tabindex: "-1",
      dataset: { test: "pks", fitHeight: "live" },
    }, [screen]);

    function notify(text) {
      clearTimeout(messageTimeout);
      message.textContent = text;
      message.hidden = false;
      messageTimeout = setTimeout(() => { message.hidden = true; }, 2200);
    }
    function confirm(question, note, accept, test, act) {
      const before = document.activeElement;
      const close = () => {
        overlay.remove();
        screen.inert = false;
        before?.focus({ preventScroll: true });
      };
      const cancel = button("pks-leave", "pks-cancel", "やめる", close);
      const ok = button("pks-done", test, accept, () => { close(); act(); });
      const overlay = el("div.pks-confirm", { role: "alertdialog", "aria-label": question }, [
        el("div", [el("strong", { text: question }), el("span", { text: note }), el("div.pks-foot", [cancel, ok])]),
      ]);
      overlay.addEventListener("keydown", e => { if (e.key === "Escape") close(); });
      screen.inert = true;
      root.append(overlay);
      cancel.focus({ preventScroll: true });
    }

    function record(snapshot = JSON.stringify(doc)) {
      undo.push(snapshot);
      if (undo.length > UNDO_MAX) undo.shift();
      redo.length = 0;
    }
    function restore(from, to) {
      if (!from.length) return;
      to.push(JSON.stringify(doc));
      doc = JSON.parse(from.pop());
      select(-1);
      render();
      sound("click");
    }
    function setBg(id) {
      const next = doc.bg.map((v, i) => (target === "both" || (target === "top" ? i === 0 : i === 1) ? id : v));
      closeShelf();
      if (next.join() === doc.bg.join()) return;
      record();
      doc.bg = next;
      render();
      sync();
      sound("select");
    }
    function render() {
      if (shownBg !== doc.bg.join()) {
        shownBg = doc.bg.join();
        const fresh = backdropSvg(doc.bg, photo.panels);
        backdrop.replaceWith(fresh);
        backdrop = fresh;
      }
      if (shownRig !== (doc.rig || "")) {
        shownRig = rigSelect.value = doc.rig || "";
        const rig = photoRig(doc.rig);
        rigG.replaceChildren(...(rig ? [rig] : []));
      }

      strokesG.replaceChildren(...doc.strokes.map(strokeNode));
      itemsG.replaceChildren(...doc.items.map((it, i) => { const n = itemNode(it); n.dataset.index = String(i); return n; }));
      drawSelection();
      undoButton.disabled = !undo.length;
      redoButton.disabled = !redo.length;
      clearButton.disabled = !doc.items.length && !doc.strokes.length;
    }
    function drawSelection() {
      selG.replaceChildren();
      const it = doc.items[selected], node = itemsG.children[selected];
      if (!it || !node) return;
      sizeValue.textContent = `${Math.round(it.s * 100)}%`;
      turnValue.textContent = `${it.r}°`;
      size.setAttribute("aria-valuetext", sizeValue.textContent);
      turn.setAttribute("aria-valuetext", turnValue.textContent);
      let box;
      try { box = node.getBBox(); } catch { box = { x: -60, y: -40, width: 120, height: 80 }; }
      const pad = 10 / it.s;
      selG.append(svg("g", { transform: node.getAttribute("transform") }, [svg("rect", {
        x: box.x - pad, y: box.y - pad, width: box.width + pad * 2, height: box.height + pad * 2, rx: 8 / it.s,
        fill: "none", stroke: "#ffffff", "stroke-width": 3, "stroke-dasharray": "10 8", "vector-effect": "non-scaling-stroke",
      })]));
    }
    function select(index) {
      if (editing && index !== selected) {
        editing = false;
        input.value = "";
        placeText.textContent = "置く";
      }
      if (index >= 0) message.hidden = true;
      selected = index;
      const it = doc.items[selected];
      selBar.hidden = !it;
      editText.hidden = it?.t !== "text";
      if (it) {
        size.value = String(it.s);
        turn.value = String(it.r);
        if (it.t === "text") Object.assign(style, { f: it.f, c: it.c, e: it.e });
        else if (it.t === "stamp" && stampColor !== it.c) updateStamps(it.c);
      }
      sync();
      drawSelection();
    }
    function updateStamps(id) {
      stampColor = id;
      for (const b of stampButtons) b.firstChild.replaceChildren(stampExample(b.dataset.id));
    }
    function changeStampColor(id) {
      updateStamps(id);
      const it = doc.items[selected];
      if (it?.t !== "stamp" || it.c === id) return;
      record();
      it.c = id;
      render();
    }

    function sync() {
      root.dataset.tab = tab;
      root.dataset.shelf = shelfOpen ? "open" : "closed";
      // 閉じたときはCSSで設定をしまう。背の高い画面ではペンの色と消しゴムだけ残す。
      root.dataset.view = view;
      root.classList.toggle("erasing", tab === "pen" && erasing);
      for (const b of tabs.children) {
        const active = b.dataset.id === tab;
        b.setAttribute("aria-selected", String(active));
        b.setAttribute("aria-expanded", String(active && shelfOpen));
      }
      for (const [id, panel] of Object.entries(panels)) panel.hidden = id !== tab;
      // 選べる物の印（今の書体・色・太さ）を付け直す
      const mark = (group, value) => [...group.children].forEach((b) => b.setAttribute("aria-checked", String(b.dataset.id === value)));
      mark(pick.font, style.f); mark(pick.textColor, style.c); mark(pick.textEdge, style.e);
      mark(pick.stampColor, stampColor);
      mark(pick.cat, stampCat);
      mark(pick.penColor, pen.c); mark(pick.pen, pen.w); mark(pick.penEdge, pen.e);
      mark(targetRow, target); mark(viewRow, view);
      const shown = target === "both" && doc.bg[0] !== doc.bg[1] ? null : doc.bg[target === "bottom" ? 1 : 0];
      if (targetRow.dataset.pattern !== doc.bg.join()) {
        targetRow.dataset.pattern = doc.bg.join();
        doc.bg.forEach((id, i) => {
          const b = targetRow.children[i + 1];
          b.querySelector("svg")?.remove();
          b.prepend(bgSwatch(id));
          b.setAttribute("aria-label", b.textContent + "・" + DOODLE_BGS.find(x => x.id === id)?.label);
        });
      }
      if (tab !== "bg" || !shelfOpen) delete bgPages.dataset.target;
      else if (bgPages.dataset.target !== target) {
        bgPages.dataset.target = target;
        showPage(bgGroup(shown));
      }
      for (const b of bgButtons) b.setAttribute("aria-checked", String(b.dataset.id === shown));
      eraser.setAttribute("aria-pressed", String(erasing));
      layer.classList.toggle("drawing", tab === "pen");
      zoomLabel.textContent = expanded ? "道具へ" : "大画面";
      expand.setAttribute("aria-label", expanded ? "道具に戻る" : "写真を大きく表示");
      const color = DOODLE_COLORS.find(c => c.id === pen.c);
      pick.pen.style.setProperty("--pen-color", color.hex);
      sampleInk.replaceChildren();
      if (tab === "pen" && !erasing) {
        const sample = strokeNode({ ...pen, p: [25, 49, 60, 25, 65, 62, 115, 30] });
        // 色見本は写真上の筆跡とは区別する。
        sample.classList.remove("pkd-stroke");
        sampleInk.append(sample);
        const width = DOODLE_PENS.find(w => w.id === pen.w);
        const edge = DOODLE_EDGES.find(e => e.id === pen.e);
        sampleInk.setAttribute("aria-label", [color.label, width.label, edge.label].join("・"));
      }
      const item = doc.items[selected];
      const stamp = tab === "stamp" && item?.t === "stamp" && availableStamps.find(st => st.id === item.id);
      tip.textContent = ({
        pen: erasing ? "消しゴムで線をなぞろう" : "指でらくがき！\n2本指で拡大・移動",
        text: "文字を置いたら、指で好きなところへ",
        stamp: stamp ? `${stamp.label}\n指で動かせるよ` : "タップで貼って\n指で動かせるよ",
        bg: "上と下で違う背景にもできるよ",
        rig: photo.fourPanel ? "下の段にシーシャ台を飾ろう" : "下のコマにシーシャ台を飾ろう",
      })[tab];
    }

    function addText() {
      const text = [...input.value.trim()].slice(0, DOODLE_LIMITS.text).join("");
      if (!text) { input.focus(); return; }
      if (!editing && doc.items.length >= DOODLE_LIMITS.items) return notify("文字かスタンプを消すと、また置けるよ");
      record();
      closeShelf();
      const it = editing ? doc.items[selected] : { t: "text", ...spot(placed++, viewBounds[view]), s: 1, r: -4, ...style };
      it.text = text;
      if (!editing) doc.items.push(it);
      const index = editing ? selected : doc.items.length - 1;
      editing = false;
      placeText.textContent = "置く";
      input.value = "";
      input.blur();
      render();
      const width = itemsG.children[index].getBBox().width;
      if (width * it.s > 590) it.s = Math.max(0.3, Math.floor(590 / width * 20) / 20);
      const margin = Math.min(DOODLE_W / 2, 25 + width * it.s / 2);
      it.x = Math.round(clamp(it.x, margin, DOODLE_W - margin));
      select(index);
      render();
      sound("select");
      return true;
    }
    function addStamp(id) {
      if (doc.items.length >= DOODLE_LIMITS.items) return notify("文字かスタンプを消すと、また置けるよ");
      record();
      closeShelf();
      doc.items.push({ t: "stamp", ...spot(placed++, viewBounds[view]), s: 1, r: Math.round(Math.random() * 24 - 12), id, c: stampColor });
      select(doc.items.length - 1);
      render();
      sound("select");
    }

    // ペン・消しゴム・移動。拡大中も実際に描くのは同じ1枚のSVG。
    const endGesture = bindPurikuraGestures({
      layer, live, itemsG, strokesG, pen, record, select, render, drawSelection,
      getDoc: () => doc, getBounds: () => viewBounds[view],
      getTool: () => phase !== "edit" ? null : tab !== "pen" ? "move" : erasing ? "erase" : "pen",
      revert: snapshot => { doc = JSON.parse(snapshot); },
      onLimit: () => notify("線を消すか、1つ戻すとまた描けるよ"),
    });
    const zoom = photoZoom({
      wrap, photo: photoBox, endGesture, enabled: drawing,
      onZoom(scale, moving) {
        zoomBar.hidden = !drawing();
        percent.textContent = Math.round(scale * 100) + "%";
        smaller.disabled = pan.disabled = scale <= 1;
        larger.disabled = scale >= 4;
        pan.setAttribute("aria-pressed", String(moving));
        pan.textContent = moving ? "移動中" : "移動";
      },
    });
    root.addEventListener("pointerdown", e => {
      message.hidden = true;
      if (!wrap.contains(e.target)) endGesture();
    }, true);
    // 片手で写真を移動したあとも、色や道具を選べばそのまま描ける。
    tools.addEventListener("click", zoom.resumeTool);
    eraser.addEventListener("click", zoom.resumeTool);
    root.addEventListener("keydown", e => {
      e.stopPropagation();
      if (e.key === "Tab") trapModalTab(e, root);
      if (e.key === "Escape" && screen.contains(e.target) && !e.isComposing) closeShelf();
    });

    let left = DOODLE_SECONDS;
    function tick() {
      timer.replaceChildren(...(left ? [el("small", { text: "のこり" }), el("b", { text: String(left) }), "秒", el("small", { text: "無料で自動延長" })] : ["延長サービス♡"]));
      if (left === 10) sound("tick");
      if (!left) clearInterval(ticking);
    }
    const steps = {
      background: ["背景をえらんでね♪", back, shoot],
      shoot: [photo.fourPanel ? "上下2段を連写するよ！" : "2枚連写するよ！"],
      edit: ["らくがきタイム♪", leave, done],
      preview: ["仕上がりをチェック！", edit, returnToProof, proofHint, receive],
    };

    let editView = "top";
    function go(next) {
      if (phase === "edit" && next === "preview") editView = view;
      const resume = phase === "preview" && result;
      endGesture();
      phase = root.dataset.phase = next;
      const editingPhoto = next === "edit", choosing = next === "background";
      const [label, ...buttons] = steps[next] || ["", start, leave];
      intro.hidden = next !== "start";
      head.hidden = !intro.hidden;
      wrap.hidden = !editingPhoto && !choosing && next !== "shoot";
      countdown.hidden = next !== "shoot";
      footer.hidden = next === "shoot";
      viewBar.hidden = toolbar.hidden = timer.hidden = !editingPhoto;
      tools.hidden = !editingPhoto && !choosing;
      proof.hidden = next !== "preview";
      if (proof.hidden) proof.replaceChildren();
      message.hidden = true;
      tabs.hidden = choosing;
      footer.replaceChildren(...buttons);
      leave.textContent = next === "start" ? "おまかせ見本へ" : autoLabel;
      heading.textContent = label;
      heading.hidden = next === "preview" && !!(result?.items.length || result?.strokes.length || result?.rig);
      compare.hidden = !heading.hidden;
      comparePhoto(false);
      [...progress.children].forEach((item, i) => item.setAttribute("aria-current", Object.keys(steps)[i] === next ? "step" : "false"));
      shelfOpen = choosing;
      if (choosing) delete bgPages.dataset.target;
      tab = choosing ? "bg" : "pen";
      erasing = false;
      target = "both";
      toolPanels.scrollTop = 0;
      showView(editingPhoto ? (resume ? editView : "top") : "whole");
      select(-1);
      clearInterval(ticking);
      if (editingPhoto) {
        tick();
        if (left) ticking = setInterval(() => { left--; tick(); }, 1000);
      }
      root.focus({ preventScroll: true });
      sound("select");
    }
    function takePhotos() {
      if (phase !== "background") return;
      left = DOODLE_SECONDS;
      go("shoot");
      let n = 3;
      function snap() {
        if (n > 0) {
          countdown.textContent = String(n--);
          if (!calmFlash()) countdown.animate([{ scale: "1.2" }, { scale: "1" }], { duration: 220 });
          sound("tick");
          timeout = setTimeout(snap, 600);
        } else if (n >= -1) {
          heading.textContent = photo.fourPanel ? (n === 0 ? "上の段を撮ったよ！" : "下の段もOK！") : (n === 0 ? "1枚目を撮ったよ！" : "2枚目もOK！");
          showView(n === 0 ? "top" : "bottom");
          countdown.textContent = n-- === 0 ? "1 / 2" : "2 / 2";
          countdown.classList.add("taken");
          if (!calmFlash()) wrap.animate([{ opacity: 0.55 }, { opacity: 1 }], { duration: 220 });
          sound("shutter");
          timeout = setTimeout(snap, 430);
        } else {
          countdown.classList.remove("taken");
          go("edit");
          if (!initial && (agehaStarter || partnerName)) {
            const mark = agehaStarter ? { id: "heart", c: "hot" } : { id: "star", c: "yellow" };
            record();
            doc.items.push({ t: "stamp", ...mark, x: 520, y: 130, s: 0.85, r: 12 });
            render();
            notify(agehaStarter ? "あげは「ハジメっちも描いてよ♡」" : `${partnerName}が星をひとつ貼った。`);
          }
        }
      }
      snap();
    }
    // 印刷の左右にも、それぞれ独立したSVG（背景の柄・グラデーションID）を作る。
    function printedSheet(drawn) {
      if (renderPhoto) return renderPhoto(drawn);
      const image = shot.cloneNode(true);
      image.classList.add("pkd-photo");
      return el("div.purikura-photo.purikura-photo-real.purikura-photo-doodle",
        { dataset: { test: "purikura-photo", doodle: drawn ? "own" : "auto" } },
        [backdropSvg(doc.bg, photo.panels), image, doodleSvg(doc)]);
    }
    function preview(drawn) {
      result = drawn;
      if (!drawn) {
        doc = normalizeDoodle({ v: 1 });
        undo.length = redo.length = placed = 0;
        input.value = "";
        render();
      }
      proof.replaceChildren(printedSheet(drawn));
      edit.textContent = drawn ? "描き直す" : "自分でらくがき";
      go("preview");
    }
    function print() {
      if (phase !== "preview" || receive.hidden) return;
      phase = root.dataset.phase = "print";
      screen.inert = true;
      sound("whoosh");
      const original = proof.firstElementChild;
      const shared = original.dataset.mode !== "solo";
      const paper = el("div.pks-strips", { "aria-hidden": "true" }, [
        el("div.pks-strip", [original]),
        shared && el("div.pks-strip", [printedSheet(result)]),
      ]);
      screen.hidden = true;
      root.append(el("div.pks-print", { role: "status", dataset: { test: "pks-print", shared: String(shared) } }, [
        el("div.pks-brand", { text: "MELTY PUFF" }),
        el("div.pks-dispenser", [paper]),
        el("strong", { text: shared ? "シールを半分こ♪" : "シールができたよ♪" }),
        fee > 0 && el("span.pks-album", { text: "ギャラリーの「プリクラ」で見返せるよ" }),
      ]));
      timeout = setTimeout(() => { sound("perfect"); finish(result); }, calmFlash() ? 1500 : 2400);
    }

    const previousFocus = document.activeElement;
    // 通常は既存の縦舞台。単体起動でも横の #stage / #fx には描画しない。
    const fallback = document.getElementById("vt-motion") ? null : createMotionLayer();
    fallback?.root.classList.add("pks-host");
    fallback?.mount();
    const host = document.getElementById("vt-motion");
    host.append(root);
    const blocked = [...document.querySelectorAll("#stage:not([inert]), .vt-shell:not([inert])")];
    for (const node of blocked) node.inert = true;
    const fit = () => {
      fallback?.relayout();
      const k = root.getBoundingClientRect().width / root.offsetWidth;
      if (k > 0) root.style.setProperty("--k", String(k));
      zoom.apply();
    };
    const observer = new ResizeObserver(fit);
    observer.observe(wrap);
    window.visualViewport?.addEventListener("resize", fit);
    fit();

    const music = MUSIC[Math.floor(Math.random() * MUSIC.length)];
    const previousMusic = requestedBgm();
    try { void preloadBgm(music); playBgm(music); } catch { /* 音が出せなくても描ける */ }
    const abort = () => finish(false);
    const offLoad = on("state-replaced", abort);
    signal?.addEventListener("abort", abort, { once: true });
    function finish(value) {
      if (closed) return;
      closed = true;
      clearInterval(ticking);
      clearTimeout(timeout);
      clearTimeout(messageTimeout);
      offLoad();
      signal?.removeEventListener("abort", abort);
      window.visualViewport?.removeEventListener("resize", fit);
      observer.disconnect();
      root.remove();
      fallback?.unmount();
      for (const node of blocked) node.inert = false;
      if (previousFocus?.isConnected) previousFocus.focus({ preventScroll: true });
      try { if (requestedBgm() === music) playBgm(previousMusic); } catch { /* 音が出せなくても閉じる */ }
      resolve(value);
    }
    go(initial ? "edit" : "start");
    render();
  });
}
