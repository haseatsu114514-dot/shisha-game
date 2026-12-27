// シート: 全画面 MENU・LIME・小窓（設定・セーブ／ロード・セーブの引っ越し・規則の紙・確認の問い）・会話の LOG・
// 店（daily/shop.js の入口と1階の売り場）・LIME の初回の案内・章のクリアの画面を、外枠の中へ写す。
// 画面ごとに作り込まず、現行の DOM を読んで、ドット調の部品（見出し・文・一覧・ボタン・入力・絵）へ置き換える汎用の写し。
//   - 元の要素と写しの要素を対で覚え（cache）、中身が変わったら同じ写しの要素を使い回して書き直す
//     （押している途中のボタンを作り直さない。スクロールの位置も保つ）
//   - 写しのボタンを押すと元の要素の click()、範囲・チェック・選択は元の入力へ値を入れて input / change を送る
//     （保存・反映は元の処理がそのまま行う。進行・判定・セーブには触れない）
//   - 元の CSS は #stage の中でしか効かないので、写しは look-vertical-sheet.css の .vt-sheet-pane の規則だけで組む。
//     元のクラスは「s-元の名前」として写しに付ける（画面ごとの見た目の調整に使う）
import { sourceSize, stageParked } from "../../core/portrait-mode.js";
import { el } from "../../core/util.js";
import { phraseHost, phraseSource, phraseText } from "../../core/phrase-wrap.js";
import { affinityNoticeModel } from "../../core/ui.js";
import { limeReplyAffinity, limeCoachView } from "../../daily/phone.js";
import { icon } from "./frame.js";
import { createLimeSheet } from "./lime.js";
import { playAffinityCard } from "./affinity-notice.js";
import { createLoadout, centerLoadoutChoice } from "./loadout.js";
import { dialogueLog } from "../../vn/engine.js";
const SKIP_TAGS = new Set(["script", "style", "svg", "canvas", "video", "audio", "iframe", "template", "noscript", "rt", "rp", "dialog"]);
// 写さない飾り（端末の枠・幕・入力中の点々の顔の空き）。新版（looks/neo）が現行の画面に足す飾り（neo- で始まるクラス）も写さない
const SKIP = ".phone-notch, .phone-status, .modal-backdrop, .dm-backdrop, .lime-face.gap, .modal-ghost, [class^='neo-'], [class*=' neo-']";
const INTERACTIVE = "button, a[href], [role='button'], [role='tab'], [role='radio'], [role='switch'], summary";
// くじの景品の絵（daily/kuji-prize-art.js の窓の中の台・機材の絵）も、切り抜いた窓のまま写す
const CROP = ".shop-product-art, .store-logo, .kj-art-img";
// 絵文字（アイコン代わりの記号）は写さない。♥♡★☆♪ は文字として残す
const PICTO = /(?![♡♥★☆♪])[\u{1F000}-\u{1FAFF}\u{2300}-\u{23FF}\u{2600}-\u{27BF}\u{2B00}-\u{2BFF}\u{FE0F}\u{200D}]/gu;
// 意味を持つ記号は文字に置き換えてから外す（店の入口の「⏱ 0」＝時間を使わない）
const WORDS = { "\u23F1": "時間" };
const clean = (value) => String(value || "").replace(/[\u23F1]/gu, (mark) => WORDS[mark]).replace(PICTO, "");
const text = (node) => clean(node?.textContent || "").replace(/\s+/g, " ").trim();

// 写しに引き継ぐ状態（押している・選んでいる・開いている）
const STATE_ATTRS = ["aria-pressed", "aria-checked", "aria-selected", "aria-expanded", "aria-current", "data-errand-target"];

/** いま写す物。kind: "menu" | "lime" | "modal" | "coach" | "log" | "shop" | "end"。 */
function liveSheet() {
  const modal = document.getElementById("modal");
  if (modal?.classList.contains("show")) {
    const menu = modal.querySelector(":scope > .dmenu");
    if (menu) return { kind: "menu", root: menu, viewer: modal.querySelector(":scope > .keepsake-viewer") };
    const phone = modal.querySelector(":scope > .phone-overlay");
    if (phone) return { kind: "lime", root: phone };
    // 設定の上に重ねたセーブの引っ越しは、一番上の小窓
    const box = [...modal.querySelectorAll(":scope > .xfer-layer > .modal-box")].pop() || modal.querySelector(":scope > .modal-box");
    // 縦だけの時の設定などは、元の部品が無いので中身（model）から描く（#5702）
    // 家シーシャの小窓の中身は、専用の画面（vertical/home.js）だけが描ける。場面が切り替わるまで何も写さない
    if (box?.verticalSheet?.home) return null;
    if (box) return box.verticalSheet ? { kind: "modal", root: box, model: box.verticalSheet } : { kind: "modal", root: box };
  }
  // 縦だけの時の初回案内も、元の部品が無いので中身（model）から描く（#5702）
  const coachModel = limeCoachView();
  if (coachModel) return { kind: "coach", root: coachModel, model: coachModel };
  const coach = document.querySelector("#fx > .lime-coach");
  if (coach) return { kind: "coach", root: coach };
  // 縦だけの時の LOG は、元の部品が無いので中身（model）から描く（#5702）
  const model = dialogueLog();
  if (model) return { kind: "log", root: model, model };
  const log = document.querySelector("#vn .vn-log.show");
  if (log) return { kind: "log", root: log };
  const shop = document.querySelector("#screen > section.shop-paper:not(.done)");
  if (shop) return { kind: "shop", root: shop };
  const end = document.querySelector("#screen > .end-screen:not(.done)");
  // 縦だけの時の「続きを読み込めませんでした」も、元の部品が無いので中身（model）から描く（#5702）
  if (end) return end.verticalEnd ? { kind: "end", root: end, model: end.verticalEnd } : { kind: "end", root: end };
  return null;
}

/** 写しの部品の種類と並べ方を、元の要素から決める。写さない物は null。 */
function describe(src) {
  if (src.matches(".lime-affinity-reply")) return { kind: "affinity" };
  // 大きな図（章のクリアの成長のグラフなど）は、色を写した複製で見せる。小さな飾りの図は写さない
  if (src.localName === "svg" && !src.closest("[aria-hidden='true']") && (stageParked() ? src.viewBox?.baseVal.width || src.width?.baseVal.value || parseFloat(getComputedStyle(src).width) : src.getBoundingClientRect().width) >= 60) return { kind: "svg" };
  if (src.hidden || SKIP_TAGS.has(src.localName) || src.matches(SKIP)) return null;
  const cs = getComputedStyle(src);
  if (cs.display === "none" || cs.visibility === "hidden") return null;
  const tag = src.localName;
  // 閉じている <details> の中身（summary 以外）は見えていないので写さない
  if (src.parentElement?.localName === "details" && !src.parentElement.open && tag !== "summary") return null;
  // 切り抜いて見せる絵（商品の絵・店のロゴ）: 元の見えている窓の比率のまま写す（飾り扱いの aria-hidden でも写す）
  if (src.matches(CROP) && src.querySelector("img, .art")) return { kind: "crop" };
  // 量の目盛り（role="meter"）は帯で
  if (["meter", "progressbar"].includes(src.getAttribute("role"))) return { kind: "meter" };
  if (src.getAttribute("aria-hidden") === "true") {
    // 飾りは写さない。ただしゲージ（幅で量を見せる帯）は写す
    return src.querySelector("[style*='width']") ? { kind: "gauge" } : null;
  }
  if (tag === "br" || tag === "wbr") return { kind: tag };
  if (src.style.getPropertyValue("--v")) return { kind: "gauge" };
  if (tag === "img") return { kind: "img" };
  if (tag === "textarea") return { kind: "area" };
  if (tag === "input") return src.type === "range" ? { kind: "range" } : src.type === "checkbox" ? { kind: "check" } : null;
  if (tag === "select") return { kind: src.closest(".lime-actions") ? "dropdown" : "select" };
  if (src.getAttribute("role") === "img") return { kind: "pips" };
  if (src.matches(INTERACTIVE)) return { kind: "btn", flow: flowOf(cs) };
  if (/^h[1-6]$/.test(tag)) return { kind: "h", level: Number(tag[1]) };
  if (cs.display.startsWith("inline") || cs.display === "contents" || cs.display.startsWith("ruby")) {
    return cs.display === "inline-flex" || cs.display === "inline-grid" ? { kind: "blk", flow: flowOf(cs), inline: true } : { kind: "inl" };
  }
  return { kind: "blk", flow: flowOf(cs) };
}
/** 横並び（flex の row・2列以上の grid）か、縦並びか。 */
function flowOf(cs) {
  if (cs.display.includes("flex")) return cs.flexDirection.startsWith("row") ? "row" : "col";
  if (cs.display.includes("grid")) return cs.gridTemplateColumns.split(" ").filter(Boolean).length > 1 ? "row" : "col";
  return "col";
}

/**
 * 写しの部品を作る・書き直す道具。relay: 元の要素へ操作を中継する（押す・値を入れる）。
 * cache: 元の要素 → 写しの要素（同じ元の要素には同じ写しを使い回す）。
 */
function createMirror({ testPrefix = "sheet-", onRelay = () => {}, affinitySlots } = {}) {
  let cache = new WeakMap();

  // 中継の後は写し直す（チェックや範囲の値のように、DOM の属性が変わらない変化もあるため）
  const relayClick = (src) => { if (src.isConnected && !src.disabled) src.click(); onRelay(); };
  const relayValue = (src, value) => {
    if (!src.isConnected || src.disabled) return;
    src.value = value;
    src.dispatchEvent(new Event("input", { bubbles: true }));
    src.dispatchEvent(new Event("change", { bubbles: true }));
    onRelay();
  };
  // 文字の入力欄: 打った文字を元の欄へ入れて input を送る
  const fields = new Set();
  const relayText = (src, value) => {
    if (!src.isConnected || src.disabled || src.readOnly) return;
    src.value = value;
    src.dispatchEvent(new Event("input", { bubbles: true }));
  };

  function setChildren(parent, list) {
    const now = parent.childNodes, want = list.map(phraseHost);
    if (now.length === want.length && want.every((node, i) => now[i] === node)) return;
    parent.replaceChildren(...want);
  }
  function setAttr(node, name, value) {
    if (value == null || value === false) { if (node.hasAttribute(name)) node.removeAttribute(name); return; }
    const v = value === true ? "" : String(value);
    if (node.getAttribute(name) !== v) node.setAttribute(name, v);
  }
  function classes(src, spec) {
    const own = [`rs-${spec.kind}`];
    if (spec.kind === "dropdown") own.push("rs-btn");
    if (spec.flow) own.push(`rs-${spec.flow}`);
    if (spec.inline) own.push("rs-inline");
    if (spec.level) own.push(`rs-h${Math.min(spec.level, 4)}`);
    for (const name of src.classList) own.push(`s-${name}`);
    return own.join(" ");
  }

  function textNode(src) {
    // LIME の名前・プレビュー・本文は、絵文字だけでも意味を持つ（#5662）。本文の強調タグの中も含む。
    const inLime = src.parentElement?.closest(".lime-name, .lcr-name, .lcr-preview, .lime-bubble");
    const full = phraseText(src), data = inLime ? full : clean(full);
    let node = cache.get(src);
    if (!node || node.nodeType !== Node.TEXT_NODE) { node = document.createTextNode(data); cache.set(src, node); }
    else if (phraseText(node) !== data) node.data = data;
    return node;
  }

  function create(src, spec) {
    switch (spec.kind) {
      case "btn": return el("button", { type: "button", onclick: (event) => { event.stopPropagation(); relayClick(src); } });
      case "range": return el("input", { type: "range", oninput: (event) => relayValue(src, event.target.value) });
      case "check": return el("button", { type: "button", role: "switch", onclick: (event) => { event.stopPropagation(); relayClick(src); } });
      case "select": return el("div", { role: "radiogroup" });
      case "dropdown": return el("select", { onchange: event => relayValue(src, event.target.value) },
        [...src.options].map(option => option.cloneNode(true)));
      case "area": return el("textarea", { oninput: (event) => relayText(src, event.target.value) });
      case "crop": return el("span", {}, [el("img", { alt: "", draggable: "false", decoding: "async" })]);
      case "img": return el("img", { alt: "", draggable: "false", decoding: "async" });
      case "br": case "wbr": return document.createElement(spec.kind);
      case "gauge": case "pips": case "inl": return document.createElement("span");
      case "meter": return el("span", {}, [el("i.rs-fill")]);
      case "svg": return document.createElement("span");
      case "affinity": {
        const slot = el("div");
        affinitySlots.set(slot, src);
        return slot;
      }
      default: return document.createElement(spec.inline ? "span" : "div");
    }
  }

  /** 元の要素1つ（とその中身）を写す。写さない物は null。 */
  function mirror(src) {
    if (src.nodeType === Node.TEXT_NODE) return textNode(src);
    if (src.nodeType !== Node.ELEMENT_NODE) return null;
    // くじのスキンは画像と道具のSVGを重ねた見本。1枚の画像として切り抜くと道具が消える。
    if (src.kujiSkinPreview) {
      if (!cache.has(src)) cache.set(src, src.kujiSkinPreview());
      return cache.get(src);
    }
    const spec = describe(src);
    if (!spec) return null;
    let node = cache.get(src);
    if (!node || node.dataset?.kind !== spec.kind || (spec.kind === "blk" && node.localName !== (spec.inline ? "span" : "div"))) {
      node = create(src, spec);
      node.dataset.kind = spec.kind;
      cache.set(src, node);
    }
    const cls = classes(src, spec);
    if (node.className !== cls) node.className = cls;
    if (src.dataset.test) setAttr(node, "data-test", `${testPrefix}${src.dataset.test}`);
    if (src.classList.contains("xfer-status")) setAttr(node, "role", "status");
    for (const name of STATE_ATTRS) setAttr(node, name, src.getAttribute(name));
    fill(node, src, spec);
    return node;
  }

  // 元の文字が折り直してあっても（core/phrase-wrap.js）、写すのは折る前の1つの文字
  const children = (src) => [...src.childNodes].map((child) => mirror(phraseSource(child))).filter(Boolean);

  function fill(node, src, spec) {
    switch (spec.kind) {
      case "affinity": return;
      case "btn": {
        setAttr(node, "disabled", !!src.disabled || src.getAttribute("aria-disabled") === "true");
        setAttr(node, "value", src.getAttribute("value"));
        const list = children(src);
        // 絵文字だけのボタンは、名前（aria-label）を文字で出す。押した状態を持つトグル（ミュートなど）は
        // 名前が行の見出しと重なるので、ほかのトグルと同じ ON/OFF で今の状態を出す（#4871）
        const hasText = list.some((child) => (child.textContent || "").trim() || child.localName === "img" || child.querySelector?.("img"));
        const pressed = src.getAttribute("aria-pressed");
        const toggle = !hasText && (pressed === "true" || pressed === "false");
        if (!hasText) {
          const name = toggle ? (pressed === "true" ? "ON" : "OFF") : clean(src.getAttribute("aria-label") || src.title || "");
          if (name) list.push(labelNode(node, name));
        }
        setAttr(node, "aria-label", src.getAttribute("aria-label") && (hasText || toggle) ? clean(src.getAttribute("aria-label")) : null);
        setChildren(node, list);
        return;
      }
      case "range": {
        for (const name of ["min", "max", "step"]) setAttr(node, name, src.getAttribute(name));
        setAttr(node, "disabled", src.disabled);
        // 指で動かしている間は書き戻さない
        if (document.activeElement !== node && node.value !== src.value) node.value = src.value;
        const label = src.closest("label")?.querySelector("span")?.textContent || src.getAttribute("aria-label") || "";
        setAttr(node, "aria-label", label);
        return;
      }
      case "check": {
        setAttr(node, "aria-checked", String(!!src.checked));
        setAttr(node, "disabled", src.disabled);
        const label = src.closest("label")?.querySelector("span")?.textContent || src.getAttribute("aria-label") || "";
        setAttr(node, "aria-label", label);
        setChildren(node, [labelNode(node, src.checked ? "ON" : "OFF")]);
        return;
      }
      case "dropdown": {
        setAttr(node, "aria-label", src.getAttribute("aria-label"));
        setAttr(node, "disabled", src.disabled);
        node.value = src.value;
        return;
      }
      case "select": {
        const options = [...src.options];
        const list = options.map((option, index) => {
          const key = `option-${index}`;
          let button = node.querySelector(`:scope > [data-option="${key}"]`);
          if (!button) {
            button = el("button.rs-btn.rs-option", { type: "button", role: "radio", dataset: { option: key },
              onclick: (event) => { event.stopPropagation(); relayValue(src, src.options[index]?.value); } });
          }
          setAttr(button, "aria-checked", String(option.selected));
          if (button.textContent !== option.textContent) button.textContent = clean(option.textContent);
          return button;
        });
        setAttr(node, "aria-label", src.getAttribute("aria-label"));
        setChildren(node, list);
        return;
      }
      case "img": {
        const url = src.currentSrc || src.src || "";
        if (node.getAttribute("src") !== url) node.src = url;
        return;
      }
      case "area": {
        for (const name of ["rows", "placeholder", "spellcheck", "autocapitalize", "autocomplete"]) setAttr(node, name, src.getAttribute(name));
        setAttr(node, "readonly", src.readOnly);
        setAttr(node, "aria-label", src.getAttribute("aria-label") || src.placeholder || "");
        fields.add([node, src]);
        syncField(node, src);
        return;
      }
      case "crop": {
        // 窓（見えている枠）と、その中の絵の位置・大きさを、窓に対する割合で写す
        const img = src.querySelector("img");
        let box, url, part;
        if (img) {
          box = img.parentElement;
          url = img.currentSrc || img.src || "";
          if (stageParked()) {
            // 商品は px、ロゴは窓に対する % で切り出し位置を保持している。
            const frame = getComputedStyle(box), image = getComputedStyle(img);
            const px = (value, base = 1) => {
              const n = parseFloat(value) || 0;
              return Math.trunc((value.endsWith("%") ? n * base / 100 : n) * 64) / 64;
            };
            const w = px(frame.width), h = px(frame.height);
            if (w && h) part = { w, h, x: px(image.left, w), y: px(image.top, h), iw: px(image.width, w), ih: px(image.height, h) };
          } else {
            const b = box.getBoundingClientRect(), r = img.getBoundingClientRect();
            part = b.width && b.height ? { w: b.width, h: b.height, x: r.left - b.left, y: r.top - b.top, iw: r.width, ih: r.height } : null;
          }
        } else {
          // 背景の絵を切り抜く作り（craft/art.js の artImg）。大きさと位置は CSS の px のまま読む
          box = src.querySelector(".art");
          const cs = getComputedStyle(box);
          const [iw, ih] = cs.backgroundSize.split(" ").map(parseFloat), [x, y] = cs.backgroundPosition.split(" ").map(parseFloat);
          url = /url\((['"]?)(.*?)\1\)/.exec(cs.backgroundImage)?.[2] || "";
          const { w, h } = sourceSize(box);
          part = w && h && iw && ih ? { w, h, x: x || 0, y: y || 0, iw, ih } : null;
        }
        if (!part || !url) { node.hidden = true; return; }
        node.hidden = false;
        setAttr(node, "role", src.getAttribute("role") ? "img" : null);
        setAttr(node, "aria-label", src.getAttribute("aria-label"));
        // 従来の窓は 1280 基準の縮小後に小数第2位へ丸めていた。絵の縁を同じ位置に揃える。
        const scale = img && stageParked() ? Math.min(document.body.clientWidth / 1280, innerHeight / 720) : 1;
        const ratio = `${Math.round(part.w * scale * 100) / 100} / ${Math.round(part.h * scale * 100) / 100}`;
        if (node.style.aspectRatio !== ratio) node.style.aspectRatio = ratio;
        // 縦横比の数（幅÷高さ）。正方形の枠に収める所（くじの景品）は、CSS がこれで高さを決める
        const ar = String(Math.round(part.w / part.h * 1000) / 1000);
        if (node.style.getPropertyValue("--crop-ar") !== ar) node.style.setProperty("--crop-ar", ar);
        const pic = node.firstElementChild;
        if (pic.getAttribute("src") !== url) pic.src = url;
        if (pic.style.filter !== src.style.filter) pic.style.filter = src.style.filter;
        const pct = (v, total) => `${Math.round(v / total * 10000) / 100}%`;
        const place = { left: pct(part.x, part.w), top: pct(part.y, part.h), width: pct(part.iw, part.w), height: pct(part.ih, part.h) };
        for (const [key, value] of Object.entries(place)) if (pic.style[key] !== value) pic.style[key] = value;
        return;
      }
      case "gauge": {
        // ゲージ: 幅を持つ子（量）を、同じ幅の帯で写す（セーブの枠の能力の帯は --v の値）
        const own = src.style.getPropertyValue("--v");
        const sources = own ? [{ classList: [], width: own }] : [...src.querySelectorAll("[style*='width']")].map((part) => ({ classList: [...part.classList], width: part.style.width }));
        const parts = sources.map((part, index) => {
          const key = `fill-${index}`;
          let bar = node.querySelector(`:scope > [data-fill="${key}"]`);
          if (!bar) bar = el("i.rs-fill", { dataset: { fill: key } });
          const cls = `rs-fill ${part.classList.map((name) => `s-${name}`).join(" ")}`.trim();
          if (bar.className !== cls) bar.className = cls;
          if (bar.style.width !== part.width) bar.style.width = part.width;
          return bar;
        });
        setChildren(node, parts);
        return;
      }
      case "svg": {
        // 元の図の形と、計算済みの色・線（#stage の中でしか効かない CSS の分）を複製へ写す。形が変わった時だけ作り直す
        const sig = src.outerHTML.length + "|" + src.getAttribute("viewBox");
        if (node.dataset.sig === sig) return;
        node.dataset.sig = sig;
        const copy = src.cloneNode(true);
        const props = ["fill", "stroke", "stroke-width", "opacity", "fill-opacity", "stroke-opacity", "font-size", "text-anchor", "dominant-baseline"];
        const from = [src, ...src.querySelectorAll("*")], to = [copy, ...copy.querySelectorAll("*")];
        from.forEach((item, i) => {
          const cs = getComputedStyle(item);
          to[i].removeAttribute("class");
          for (const prop of props) to[i].style.setProperty(prop, cs.getPropertyValue(prop));
        });
        if (!copy.getAttribute("viewBox")) {
          const box = src.getBoundingClientRect(), k = (src.ownerSVGElement || src).getBoundingClientRect().width / (src.width?.baseVal?.value || box.width || 1);
          copy.setAttribute("viewBox", `0 0 ${src.width?.baseVal?.value || box.width / k} ${src.height?.baseVal?.value || box.height / k}`);
        }
        copy.removeAttribute("width"); copy.removeAttribute("height");
        copy.setAttribute("aria-hidden", "true");
        node.replaceChildren(copy);
        return;
      }
      case "meter": {
        const max = parseFloat(src.getAttribute("aria-valuemax")) || 100, min = parseFloat(src.getAttribute("aria-valuemin")) || 0;
        const now = parseFloat(src.getAttribute("aria-valuenow")) || 0;
        const width = `${Math.round(Math.max(0, Math.min(1, (now - min) / (max - min || 1))) * 1000) / 10}%`;
        const bar = node.firstElementChild;
        // 幅で見せる目盛り（予想の区間・まだ使い慣れていない葉の「だいたい」の強さ。craft/flavor-guide.js の --axis-low/high）は、区間のまま写す
        const low = parseFloat(src.style.getPropertyValue("--axis-low")), high = parseFloat(src.style.getPropertyValue("--axis-high"));
        const ranged = !!src.closest(".is-forecast") && Number.isFinite(low) && Number.isFinite(high);
        const left = ranged ? `${low}%` : "", span = ranged ? `${Math.max(0, high - low)}%` : width;
        if (bar.style.left !== left) bar.style.left = left;
        if (bar.style.width !== span) bar.style.width = span;
        setAttr(node, "data-range", ranged);
        setAttr(node, "role", "meter");
        for (const name of ["aria-label", "aria-valuemin", "aria-valuemax", "aria-valuenow", "aria-valuetext"]) setAttr(node, name, src.getAttribute(name));
        return;
      }
      case "pips": {
        // 段の丸・好感度のハート（role="img"）: 子の数だけ小さな印。中身が無ければ名前（aria-label）を文字で
        const marks = [...src.children];
        const list = marks.length ? marks.map((mark, index) => {
          const key = `pip-${index}`;
          let pip = node.querySelector(`:scope > [data-pip="${key}"]`);
          if (!pip) pip = el("i.rs-pip", { dataset: { pip: key } });
          const fillValue = parseFloat(mark.style.getPropertyValue("--fill"));
          const on = mark.classList.contains("on") || (Number.isFinite(fillValue) && fillValue >= 50);
          const cls = `rs-pip${on ? " on" : ""}${mark.classList.contains("ui-heart") ? " heart" : ""}`;
          if (pip.className !== cls) pip.className = cls;
          return pip;
        }) : [labelNode(node, clean(src.getAttribute("aria-label") || ""))];
        setAttr(node, "aria-label", clean(src.getAttribute("aria-label") || ""));
        setAttr(node, "role", "img");
        setChildren(node, list);
        return;
      }
      default:
        setChildren(node, children(src));
    }
  }

  /** 部品に付ける文字（同じ文字なら同じ text node を使い回す）。 */
  function labelNode(owner, value) {
    const first = phraseSource(owner.firstChild);
    if (first?.nodeType === Node.TEXT_NODE && owner.childNodes.length === 1) { if (phraseText(first) !== value) first.data = value; return first; }
    return document.createTextNode(value);
  }

  /** 入力欄の文字を合わせる（打っている間は書き戻さない。ファイルから読んだ文字など、属性の変わらない変化もここで拾う）。 */
  function syncField(node, src) {
    if (document.activeElement !== node && node.value !== src.value) node.value = src.value;
  }

  return {
    mirror,
    /** 元の要素の中身（子）を写した一覧。 */
    childrenOf: (src) => (src ? children(src) : []),
    refreshFields() {
      for (const pair of fields) {
        const [node, src] = pair;
        if (!node.isConnected || !src.isConnected) { fields.delete(pair); continue; }
        syncField(node, src);
      }
    },
    reset() { cache = new WeakMap(); fields.clear(); },
  };
}

export function createSheetMirror(shell) {
  const head = el("div.rs-region.rs-head", { dataset: { test: "vt-sheet-pane-head" } });
  const body = el("div.rs-region.rs-body", { dataset: { test: "vt-sheet-pane-body" } });
  const foot = el("div.rs-region.rs-foot", { dataset: { test: "vt-sheet-pane-foot" } });
  const pane = el("div.vt-sheet-pane", { hidden: true, dataset: { test: "vt-sheet-pane" } }, [head, body, foot]);
  let live = null, kind = "", identity = null, version = 0, drawn = -1, pressing = false, pressAt = 0;
  const affinitySlots = new WeakMap();
  const limeSheet = createLimeSheet(clean, affinitySlots);
  const mirror = createMirror({ onRelay: () => { version++; pressing = false; }, affinitySlots });
  // 比較を閉じたときは、見ていた候補・仕上げ・棚の位置に戻す。
  const loadouts = new WeakMap();
  // 縦だけの時の LOG。写しが元の LOG（vn/engine.js の openLog）から作っていた物と同じ部品・同じクラスで組む。開くたびに1回だけ作る
  const logs = new WeakMap();
  function logNodes(model) {
    if (logs.has(model)) return logs.get(model);
    const part = (tag, kind, cls, value) => {
      const node = el(tag, { class: cls, text: value == null || value === false ? null : String(value) });
      node.dataset.kind = kind;
      return node;
    };
    const close = el("button", { type: "button", class: "rs-btn rs-col s-btn s-small", text: "閉じる",
      onclick: (event) => { event.stopPropagation(); model.close(); version++; pressing = false; } });
    close.dataset.kind = "btn";
    const nodes = {
      head: [part("div", "blk", "rs-blk rs-col", "会話ログ"), close],
      rows: model.rows.map((row) => {
        const node = part("div", "blk", "rs-blk rs-col s-log-row");
        if (row.name === "▶") node.classList.add("s-log-reply");
        node.append(...[
          row.name ? part("div", "blk", "rs-blk rs-col s-log-speaker", row.name) : null,
          part("span", "inl", "rs-inl", row.text),
          row.inner ? part("div", "blk", "rs-blk rs-col s-log-inner", row.inner) : null,
        ].filter(Boolean));
        return node;
      }),
    };
    logs.set(model, nodes);
    return nodes;
  }
  // 縦だけの時の初回案内。写しが元の案内の吹き出し（daily/phone.js の limeCoach）から作っていた物と同じ部品で組む
  const coaches = new WeakMap();
  function coachNode(model) {
    if (coaches.has(model)) return coaches.get(model);
    const line = (value) => {
      const node = el("div", { class: "rs-blk rs-col", text: clean(value) });
      node.dataset.kind = "blk";
      return node;
    };
    const node = el("button", { type: "button", class: "rs-btn rs-col s-lc-bubble", "aria-label": "案内からLIMEを開く",
      onclick: (event) => { event.stopPropagation(); model.open(); version++; pressing = false; } },
    [line(model.title), ...model.lines.map(line)]);
    node.dataset.kind = "btn";
    node.dataset.test = "sheet-coach-lime-bubble";
    coaches.set(model, node);
    return node;
  }
  // 縦だけの時の「続きを読み込めませんでした」。写しが元の画面（chapters/ch1.js の showResumeError）から作っていた物と同じ部品で組む
  const ends = new WeakMap();
  function endNodes(model) {
    if (ends.has(model)) return ends.get(model);
    const line = (cls, value) => {
      const node = el("div", { class: `rs-blk rs-col ${cls}`, text: clean(value) });
      node.dataset.kind = "blk";
      return node;
    };
    const nodes = {
      head: [line("s-end-title", model.title), line("s-end-sub", model.sub)],
      foot: model.actions.map((action) => {
        const node = el("button", { type: "button", class: `rs-btn rs-col s-btn${action.primary ? " s-primary" : ""}`, text: clean(action.label),
          onclick: (event) => { event.stopPropagation(); action.run(); version++; pressing = false; } });
        node.dataset.kind = "btn";
        node.dataset.test = `sheet-${action.test}`;
        return node;
      }),
    };
    ends.set(model, nodes);
    return nodes;
  }
  // 縦だけの時の設定など（core/ui.js の modal の verticalSheet）。写しが元の小窓（scenes/title.js の openConfig）から
  // 作っていた物と同じ部品・同じクラスで組む。部品は開くたびに1回だけ作り、押した後の状態（ON/OFF・選んだ段・つまみ）は描くたびに中身から合わせる。
  // セーブの引っ越し（scenes/save-transfer.js）・規則の紙（scenes/rule-sheet.js）は、行の代わりに中身の木（tree・core/sheet-tree.js）を渡す。
  // 木の1つは { tag, cls?, test?, role?, text?, children?, row?, run?, disabled?, pressed?, attrs?, readOnly?, value?, input?, open?, src? }、
  // または { check, label }（設定の行と同じ ON/OFF の切り替え・周回の引き継ぎ）
  // tag は元の要素の名前。写しと同じく h1〜h6 は見出し、button は押す所（pressed: 選んでいるか、label: 読み上げ名）、textarea は入力欄、
  // span・small・b は文の中、br は改行、img は絵（src・alt）、details は見出し（summary）を押すと残りの子を出す箱（open: 初めから開く）、
  // ほかは箱にする（row: 横に並べる）。
  // text・disabled・pressed・readOnly・value・src は関数なら描くたびに読み直す（読み込んだファイルの文字・押せるか・描き直したカード）。
  // bodyRow: 本文の箱を横に並べる箱にする（規則の紙の小窓）
  const forms = new WeakMap();
  // 引き継ぎの上に小窓を重ねる前のボタン。戻ると同じ木が付け直される。
  const transferFocus = new WeakMap();
  function syncTransferDialog(model) {
    if (model?.actionClass !== "xfer-action") {
      pane.removeAttribute("role");
      pane.removeAttribute("aria-modal");
      pane.removeAttribute("aria-label");
      return;
    }
    pane.setAttribute("role", "dialog");
    pane.setAttribute("aria-modal", "true");
    pane.setAttribute("aria-label", model.title);
    const target = transferFocus.get(model) || (model.focusTest &&
      pane.querySelector(`button[data-test="sheet-${CSS.escape(model.focusTest)}"]`));
    target?.focus({ preventScroll: true });
  }
  const INLINE_TAGS = new Set(["span", "small", "b"]);
  function formNodes(model) {
    let built = forms.get(model);
    if (!built) {
      const refresh = [];
      const part = (tag, kind, cls, attrs = {}, children = []) => {
        const node = el(tag, { class: cls, ...attrs }, children);
        node.dataset.kind = kind;
        return node;
      };
      // 押したら、次に描くのを待たずにその場で状態を合わせる
      const pressed = (run) => (event) => { event.stopPropagation(); run(); version++; pressing = false; for (const sync of refresh) sync(); };
      const onOff = (node, on) => { if (node.textContent !== (on ? "ON" : "OFF")) node.textContent = on ? "ON" : "OFF"; };
      const sheetTest = (test) => (test ? { "data-test": `sheet-${test}` } : {});
      const control = (item) => {
        if (item.toggle) {
          const { toggle } = item;
          const node = part("button", "btn", `rs-btn rs-col s-${toggle.className}`, { type: "button", ...sheetTest(toggle.test), "aria-label": toggle.name, onclick: pressed(toggle.run) });
          refresh.push(() => { const on = toggle.pressed(); node.setAttribute("aria-pressed", String(on)); onOff(node, on); });
          return node;
        }
        if (item.range) {
          const { range } = item;
          const node = part("input", "range", "rs-range", { type: "range", ...sheetTest(range.test), min: range.min, max: range.max, step: range.step, "aria-label": item.name || item.label,
            oninput: (event) => { range.set(Number(event.target.value)); version++; pressing = false; fill(); } });
          // 溝のうち、つまみまでを塗る長さ（0〜1）
          const fill = () => {
            const at = (node.value - range.min) / (range.max - range.min);
            node.style.setProperty("--at", String(at));
            const value = `${Math.round(at * 100)}%`;
            const row = node.parentElement;
            if (row && row.dataset.volume !== value) {
              row.dataset.volume = value;
              node.setAttribute("aria-valuetext", value);
            }
          };
          refresh.push(() => { const value = String(range.value()); if (document.activeElement !== node && node.value !== value) node.value = value; fill(); });
          return node;
        }
        if (item.seg) {
          const { seg } = item;
          const buttons = seg.choices.map(([value, label]) => {
            const node = part("button", "btn", "rs-btn rs-col s-cfg-seg-btn", { type: "button", value, text: label, onclick: pressed(() => seg.pick(value)) });
            refresh.push(() => node.setAttribute("aria-checked", String(seg.current() === value)));
            return node;
          });
          return part("div", "blk", `rs-blk rs-row s-${model.form}-seg`, sheetTest(seg.test), buttons);
        }
        if (item.check) {
          const { check } = item;
          const node = part("button", "check", "rs-check", { type: "button", role: "switch", ...sheetTest(check.test), "aria-label": item.label, onclick: pressed(() => check.set(!check.checked())) });
          refresh.push(() => { const on = check.checked(); node.setAttribute("aria-checked", String(on)); onOff(node, on); });
          return node;
        }
        const { button } = item;
        const node = part("button", "btn", `rs-btn rs-col ${button.className.split(" ").map((name) => `s-${name}`).join(" ")}`, { type: "button", ...sheetTest(button.test), onclick: pressed(button.run) });
        refresh.push(() => { const label = clean(button.text()); if (node.textContent !== label) node.textContent = label; });
        return node;
      };
      // 関数の値は描くたびに読み直し、変わった時だけ書き換える
      const live = (value, apply) => {
        if (typeof value !== "function") { apply(value); return; }
        let last;
        refresh.push(() => { const now = value(); if (now !== last) { last = now; apply(now); } });
      };
      const treeNode = (item) => {
        // 売り場の明細は、タブの操作も持つ縦の部品をそのまま置く。
        if (item instanceof Node) return item;
        if (typeof item === "string") return document.createTextNode(clean(item));
        if (item.check) return control(item);
        if (item.tag === "br") return part("br", "br", "rs-br");
        const cls = String(item.cls || "").split(/[ .]/).filter(Boolean).map((name) => ` s-${name}`).join("");
        const attrs = { ...sheetTest(item.test), ...(item.role ? { role: item.role } : {}) };
        const level = /^h([1-6])$/.exec(item.tag)?.[1];
        let node;
        if (item.tag === "button") {
          node = part("button", "btn", `rs-btn rs-col${cls}`, { type: "button", ...attrs, onclick: pressed(item.run) });
          if (item.label) node.setAttribute("aria-label", item.label);
          live(item.disabled, (off) => { node.disabled = !!off; });
          if (item.pressed !== undefined) live(item.pressed, (on) => node.setAttribute("aria-pressed", String(!!on)));
        } else if (item.tag === "img") {
          node = part("img", "img", `rs-img${cls}`, { alt: item.alt || "", draggable: "false", decoding: "async", ...attrs });
          live(item.src, (url) => { if (node.getAttribute("src") !== url) node.src = url; });
          return node;
        } else if (item.tag === "textarea") {
          node = part("textarea", "area", `rs-area${cls}`, { ...item.attrs, ...attrs,
            oninput: (event) => { item.input?.(event.target.value); version++; pressing = false; for (const sync of refresh) sync(); } });
          live(item.readOnly, (on) => { node.readOnly = !!on; });
          // 打っている間は書き戻さない
          refresh.push(() => { const value = item.value(); if (document.activeElement !== node && node.value !== value) node.value = value; });
          return node;
        } else if (item.tag === "details") {
          // 写しは閉じた details の中身（summary 以外）を写さず、summary を押すと元の details が開いた
          const [summary, ...rest] = item.children.filter(Boolean);
          let open = !!item.open;
          node = part("div", "blk", `rs-blk rs-col${cls}`, attrs);
          const head = treeNode({ ...summary, tag: "button", run: () => { open = !open; } });
          const inner = rest.map(treeNode);
          refresh.push(() => {
            head.setAttribute("aria-expanded", String(open));
            const want = open ? [head, ...inner] : [head];
            if (node.childNodes.length !== want.length) node.replaceChildren(...want);
          });
          return node;
        } else if (level) node = part("div", "h", `rs-h rs-h${Math.min(Number(level), 4)}${cls}`, attrs);
        else if (INLINE_TAGS.has(item.tag)) node = item.row ? part("span", "blk", `rs-blk rs-row rs-inline${cls}`, attrs) : part("span", "inl", `rs-inl${cls}`, attrs);
        else node = part("div", "blk", `rs-blk rs-${item.row ? "row" : "col"}${cls}`, attrs);
        live(item.text, (value) => { if (value != null) node.textContent = clean(value); });
        // 空の物（出さない行の false・空の文字）は飛ばす
        if (item.children) node.append(...item.children.filter(Boolean).map(treeNode));
        if (item.icon) node.insertAdjacentHTML("afterbegin", icon(item.icon));
        return node;
      };
      const rows = model.tree ? [treeNode(model.tree)] : model.items.map((item) => item.heading
        ? part("div", "h", `rs-h rs-h4 s-${model.form}-heading`, { text: clean(item.heading) })
        : part("div", "blk", `rs-blk rs-row s-${model.form}-row`, {}, [
          part("div", "blk", "rs-blk rs-col", { html: `${item.icon ? icon(item.icon) : ""}${clean(item.label)}` }), control(item)]));
      const actionClass = model.actionClass ? ` s-${model.actionClass}` : "";
      built = {
        head: [part("div", "h", "rs-h rs-h3", { text: clean(model.title) })],
        body: [part("div", "blk", `rs-blk rs-${model.bodyRow ? "row" : "col"} s-modal-body`, {}, model.tree ? rows : [part("div", "blk", `rs-blk rs-col s-${model.form}`, {}, rows)])],
        foot: model.actions.map((action) => {
          const back = action.back || model.actions.length === 1;
          const node = part("button", "btn", `rs-btn rs-col s-btn${actionClass}${action.primary ? " s-primary" : ""}${back ? " s-back" : ""}`,
            { type: "button", ...sheetTest(action.test), text: clean(action.label), onclick: pressed(action.run) });
          live(action.disabled, (off) => { node.disabled = !!off; });
          return node;
        }),
        refresh,
      };
      forms.set(model, built);
    }
    for (const sync of built.refresh) sync();
    return built;
  }
  let observer = null;
  let affinityCard = null, affinitySource = null;

  function clearAffinity() {
    affinityCard?.remove();
    affinitySource?.remove();
    affinityCard = affinitySource = null;
  }

  function syncAffinity(visible) {
    if (affinityCard && (!affinityCard.isConnected || !limeReplyAffinity(affinitySource)?.live())) clearAffinity();
    affinityCard?.toggleAttribute("data-paused", !visible);
    if (!visible || kind !== "lime") return;
    for (const slot of body.querySelectorAll(".rs-affinity")) {
      const source = affinitySlots.get(slot);
      const reward = limeReplyAffinity(source);
      if (!reward || reward.shown || !reward.live()) continue;
      if (reward.promote) {
        reward.promote();
        source.remove();
      } else if (!affinityCard) {
        reward.shown = true;
        affinitySource = source;
        const atBottom = body.scrollHeight - body.scrollTop - body.clientHeight < 6;
        const model = affinityNoticeModel(reward.payload, reward.view);
        affinityCard = playAffinityCard(slot, { ...model, name: reward.name, face: reward.face }, {
          compact: true, onEnd: clearAffinity,
        });
        if (atBottom) body.scrollTop = body.scrollHeight;
      }
    }
  }

  const watch = () => {
    observer?.disconnect();
    observer = new MutationObserver(() => { version++; });
    for (const id of ["modal", "vn", "screen", "fx"]) {
      const node = document.getElementById(id);
      if (node) observer.observe(node, { subtree: true, childList: true, characterData: true, attributes: true });
    }
  };
  // 指が触れている間は書き直さない（押した要素を差し替えて click を失わないように）
  pane.addEventListener("pointerdown", () => { pressing = true; pressAt = performance.now(); });
  for (const type of ["pointerup", "pointercancel", "pointerleave"]) pane.addEventListener(type, () => { pressing = false; });

  // メニュー下端の項目を開いたら、見出しを残しつつ新しい内容を読める所まで送る。
  let reveal = null;
  body.addEventListener("click", event => {
    if (kind === "menu") reveal = event.target.closest('.rs-btn:is(.s-dm-btn, .s-dm-person, .s-dm-row)[aria-expanded="false"]');
  }, true);
  // 縦の手帳では押した欄がその場で開く。同期を待たず、同じタップで説明まで見せる。
  body.addEventListener("click", () => { if (live?.verticalMenu) revealDetail(); });
  function revealDetail() {
    if (reveal?.getAttribute("aria-expanded") === "true" && body.contains(reveal)) {
      const area = body.getBoundingClientRect();
      const { top } = reveal.getBoundingClientRect();
      // 能力の説明だけは同じ一覧の次の行に出る。
      const detail = reveal.matches(".s-dm-row") ? reveal.nextElementSibling : reveal.parentElement;
      const { bottom } = detail.getBoundingClientRect();
      if (bottom > area.bottom) body.scrollTop += Math.min(top - area.top, bottom - area.bottom + 8);
      else if (top < area.top) body.scrollTop += top - area.top;
    }
    reveal = null;
  }

  /** 縦長のシートは上画面の上端から下画面の下端まで。MENU は下画面だけ。 */
  function place(tall) {
    const device = shell.top.parentElement;
    const host = tall ? device : shell.bottom;
    if (pane.parentElement !== host) host.append(pane);
    pane.dataset.tall = String(tall);
    if (!tall) { pane.style.cssText = ""; return; }
    const top = shell.top.offsetTop, bottom = shell.bottom.offsetTop + shell.bottom.offsetHeight;
    const css = `left:${shell.top.offsetLeft}px;top:${top}px;width:${shell.top.offsetWidth}px;height:${bottom - top}px`;
    if (pane.style.cssText.replace(/\s/g, "") !== css) pane.style.cssText = css;
  }

  /** 送れる所の位置を保って書き直す。stick: 一番下にいたら（または初めて）一番下へ（LIME の会話・LOG）。 */
  function render(parts, { fresh, stick }) {
    const atBottom = body.scrollHeight - body.scrollTop - body.clientHeight < 6;
    const keep = body.scrollTop;
    const setRegion = (region, sources) => {
      const list = sources.flatMap((source) => source.built || (source.whole ? [mirror.mirror(source.node)] : mirror.childrenOf(source.node))).filter(Boolean);
      if (region === body && kind === "lime") {
        // 吹き出しが増えても表示中のカードを付け直さず、塗りを続ける。
        const keep = new Set(list);
        for (const node of [...region.childNodes]) if (!keep.has(node)) node.remove();
        list.forEach((node, i) => {
          const before = region.childNodes[i] || null;
          if (before !== node) region.insertBefore(node, before);
        });
      } else {
        const now = region.childNodes;
        if (!(now.length === list.length && list.every((node, i) => now[i] === node))) region.replaceChildren(...list);
      }
      region.hidden = !list.length;
    };
    setRegion(head, parts.head);
    pane.toggleAttribute("data-menu-full", !!(parts.loadout || parts.full));
    if (parts.loadout) {
      const grid = parts.loadout;
      if (!loadouts.has(grid)) loadouts.set(grid, createLoadout(grid, mirror.mirror));
      const view = loadouts.get(grid);
      body.hidden = false;
      if (body.firstChild !== view) {
        body.replaceChildren(view);
        centerLoadoutChoice(view);
      }
    } else setRegion(body, parts.body);
    setRegion(foot, parts.foot);
    if (fresh) body.scrollTop = stick ? body.scrollHeight : 0;
    else if (stick && atBottom) body.scrollTop = body.scrollHeight;
    else if (body.scrollTop !== keep) body.scrollTop = keep;
  }

  /** 写す範囲（見出し・中身・下のボタン）と、外枠の状態の行・本体のボタン・上画面の絵。 */
  function partsOf(sheet) {
    const root = sheet.root;
    const node = (selector) => root.querySelector(selector);
    const src = (n, whole = false) => (n ? [{ node: n, whole }] : []);
    if (sheet.kind === "menu") {
      if (root.verticalMenu) return root.verticalMenu;
      const tabs = [...root.querySelectorAll(".dm-tab")];
      const panel = node(".dm-panel");
      const picker = panel?.querySelector(".dm-loadout-picker");
      const loadout = !sheet.viewer && !picker?.hidden && picker?.querySelector(".opt-grid");
      const agenda = !sheet.viewer && root.dataset.tab === "agenda";
      const active = tabs.find((tab) => tab.getAttribute("aria-selected") === "true");
      return {
        tall: false, loadout,
        status: [[text(node(".dm-title > span")) || "MENU", text(node(".dm-cycle"))].filter(Boolean).join("\n"), text(active?.querySelector(".dm-label"))],
        // タイトルへ戻る（.dm-leave・#4871）はタブから離して、本文の末尾に置く
        head: agenda ? src(node(".dm-cover"), true) : [], foot: [],
        // チェキの拡大中は、その絵（タップで閉じる）だけ
        body: sheet.viewer ? src(sheet.viewer, true) : [
          ...(agenda ? src(node(".dm-vitals"), true) : []),
          ...src(panel), ...(picker || panel?.querySelector(".dm-recipe") ? [] : src(node(".dm-leave"), true)),
        ],
        identity: sheet.viewer || loadout || picker || `${root.dataset.tab}|${panel?.firstElementChild?.className || ""}`,
        keys: [
          // アワードの札（.dm-awards）はタブではなく一覧を開くボタン: 押した状態を持たず、受け取れるご褒美の数を赤丸で出す
          ...tabs.map((tab) => ({
            id: `tab-${tab.dataset.tab}`, label: text(tab.querySelector(".dm-label")) || text(tab),
            pressed: tab.hasAttribute("aria-selected") ? tab.getAttribute("aria-selected") === "true" : null,
            badge: text(tab.querySelector(".dm-badge")), name: tab.getAttribute("aria-label") || "",
            run: () => { liveSheet()?.viewer?.click(); liveSheet()?.root.querySelector(`.dm-tab[data-tab="${tab.dataset.tab}"]`)?.click(); },
          })),
          { id: "close", label: "閉じる", run: () => { const s = liveSheet(); if (s?.viewer) s.viewer.click(); else s?.root.querySelector(".dm-close")?.click(); } },
        ],
      };
    }
    if (sheet.kind === "lime") {
      if (root.limeSheet) return limeSheet(root.limeSheet);
      const back = node(".lime-header .lime-back"), close = node('[data-test="phone-close"]');
      return {
        tall: true,
        status: ["LIME", [...root.querySelectorAll(".phone-status > span:not(.phone-batt)")].map(text).filter(Boolean).join(" ・ ")],
        head: src(node(".lime-header")), body: src(node(".lime-chat")), foot: src(node(".lime-actions")),
        identity: text(node(".lime-header")), stick: true,
        keys: [
          ...(back ? [{ id: "back", label: "もどる", run: () => liveSheet()?.root.querySelector(".lime-header .lime-back")?.click() }] : []),
          ...(close ? [{ id: "close", label: "閉じる", run: () => liveSheet()?.root.querySelector('[data-test="phone-close"]')?.click() }] : []),
        ],
      };
    }
    if (sheet.kind === "log" && sheet.model) {
      const { head: top, rows } = logNodes(sheet.model);
      return {
        tall: true, status: ["", ""],
        head: [{ built: top }], body: [{ built: rows }], foot: [],
        identity: root, stick: true,
        keys: [{ id: "close", label: "閉じる", run: () => sheet.model.close() }],
      };
    }
    if (sheet.kind === "log") {
      const close = node(".log-head button");
      return {
        tall: true, status: ["", ""],
        head: src(node(".log-head")), body: src(node(".log-list")), foot: [],
        identity: root, stick: true,
        keys: close ? [{ id: "close", label: "閉じる", run: () => liveSheet()?.root.querySelector(".log-head button")?.click() }] : [],
      };
    }
    if (sheet.kind === "coach" && sheet.model) {
      return {
        tall: false, status: ["LIME", ""],
        head: [], body: [{ built: [coachNode(sheet.model)] }], foot: [],
        identity: root,
        keys: [{ id: "lime", label: "LIMEを開く", run: () => sheet.model.open() }],
      };
    }
    if (sheet.kind === "coach") {
      // LIME の初回の案内: 吹き出し（押すと LIME が開く）
      return {
        tall: false, status: ["LIME", ""],
        head: [], body: src(node(".lc-bubble"), true), foot: [],
        identity: root,
        keys: [{ id: "lime", label: "LIMEを開く", run: () => liveSheet()?.root.querySelector(".lc-bubble")?.click() }],
      };
    }
    if (sheet.kind === "end" && sheet.model) {
      const { head: top, foot: bottom } = endNodes(sheet.model);
      return {
        tall: true, status: [clean(sheet.model.title).replace(/\s+/g, " ").trim(), ""],
        head: [{ built: top }], body: [], foot: [{ built: bottom }],
        identity: root, keys: [],
      };
    }
    if (sheet.kind === "end") {
      // 章のクリア: 見出し・成長のグラフと一言・次の章へ／タイトルへ
      return {
        tall: true, status: [text(node(".end-title")), ""],
        head: [...src(node(":scope > .end-title"), true), ...src(node(":scope > .end-sub"), true)],
        body: [...root.children].filter((child) => !child.matches(".end-title, .end-sub, .end-actions")).map((child) => ({ node: child, whole: true })),
        foot: src(node(":scope > .end-actions")),
        identity: root, keys: [],
      };
    }
    if (sheet.kind === "shop") {
      if (root.verticalShop) return root.verticalShop;
      // 入口（1F・2F を選ぶ）と、1階の売り場
      const entry = root.matches(".shop-entry");
      const tabs = [...root.querySelectorAll(":scope > .shop-tabs > .shop-tab")];
      const name = text(node(".shop-head h2"));
      return {
        tall: true,
        status: [name, text(node(".shop-head .shop-sub"))],
        // 売り場では、売り場の札（フレーバー・機材・くじ・売却）も見出しの下に写す（縦画面は十字キーの段を出さず画面いっぱい・#4801）
        head: [...src(node(":scope > .shop-head"), true), ...(entry ? [] : src(node(":scope > .shop-tabs"), true)),
          ...src(node(":scope > .shop-errand"), true), ...(entry ? [] : src(node(":scope > .shop-filters"), true))],
        body: entry ? [...root.children].filter((child) => !child.matches(".shop-head, .shop-entry-foot")).map((child) => ({ node: child, whole: true }))
          : src(node(":scope > .shop-body")),
        foot: src(node(entry ? ":scope > .shop-entry-foot" : ":scope > .shop-foot")),
        identity: `${entry ? "entry" : "counter"}|${tabs.find((tab) => tab.classList.contains("on"))?.dataset.tab || ""}|${[...root.querySelectorAll(".shop-filter.on")].map((b) => b.dataset.category).join()}`,
        keys: tabs.map((tab) => ({
          id: `shop-${tab.dataset.tab}`, label: text(tab), pressed: tab.classList.contains("on"),
          run: () => liveSheet()?.root.querySelector(`:scope > .shop-tabs > .shop-tab[data-tab="${tab.dataset.tab}"]`)?.click(),
        })),
      };
    }
    if (sheet.kind === "modal" && sheet.model) {
      const { head: top, body: middle, foot: bottom } = formNodes(sheet.model);
      return {
        tall: true, status: [clean(sheet.model.title).replace(/\s+/g, " ").trim(), ""],
        head: [{ built: top }], body: [{ built: middle }], foot: [{ built: bottom }],
        identity: root, keys: [],
      };
    }
    // 小窓: 見出し（h3）・本文（送れる）・選択肢のボタン
    const title = node(":scope > h3");
    const actions = node(":scope > .modal-actions");
    // 選択肢が多い小窓では、本文と一緒に最後の選択肢までスクロールできるようにする。
    const scrollActions = actions?.childElementCount > 6;
    return {
      tall: true, status: [text(title), ""],
      head: src(title, true),
      body: [...root.children].filter((child) => child !== title && (scrollActions || child !== actions)).map((child) => ({ node: child, whole: true })),
      foot: scrollActions ? [] : src(actions),
      identity: root, keys: [],
    };
  }

  function sync() {
    const sheet = liveSheet();
    if (!sheet) return;
    const parts = partsOf(sheet);
    place(parts.tall);
    pane.dataset.kind = sheet.kind;
    kind = sheet.kind;
    const fresh = live !== sheet.root || identity !== parts.identity;
    const due = fresh || drawn !== version;
    // 押している途中は書き直しを少し待つ（長く押したままなら書き直す）
    if (due && (!pressing || performance.now() - pressAt > 1200)) {
      drawn = version;
      if (fresh && live?.verticalSheet?.actionClass === "xfer-action" && pane.contains(document.activeElement)) {
        transferFocus.set(live.verticalSheet, document.activeElement);
      }
      render(parts, { fresh, stick: !!parts.stick });
      if (fresh) syncTransferDialog(sheet.model);
      if (fresh && kind === "lime" && parts.stick) {
        // トークに直行する時は sheet.js が全画面に切り替え、吹き出しの改行も変わる。
        queueMicrotask(() => {
          if (live === sheet.root && identity === parts.identity) body.scrollTop = body.scrollHeight;
        });
      } else if (fresh && sheet.root.verticalMenu) {
        // 全画面から手帳へ戻るときは、sheet.js が外枠を縮めてからでないと送れる距離が足りない。
        queueMicrotask(() => {
          if (live !== sheet.root || identity !== parts.identity) return;
          body.scrollTop = parts.scroll || 0;
          parts.restoreFocus?.(body);
        });
      } else if (fresh && kind === "menu") {
        const panel = sheet.root.querySelector(".dm-panel");
        body.scrollTop = Number(panel?.dataset.portraitScroll) || 0;
        const recipeControl = panel?.querySelector(':is([data-recipe], [data-test="recipe-back"]):focus');
        if (recipeControl) body.querySelector(`[data-test="sheet-${CSS.escape(recipeControl.dataset.test)}"]`)?.focus({ preventScroll: true });
      }
      if (fresh) reveal = null;
      else revealDetail();
      live = sheet.root;
      identity = parts.identity;
    }
    mirror.refreshFields();
    shell.setStatus(parts.status[0] || "", parts.status[1] || "");
    shell.setKeys(parts.keys);
  }

  return {
    pane,
    sync,
    syncAffinity,
    clearAffinity,
    enter() {
      live = null; identity = null; drawn = -1; version = 0; kind = ""; pressing = false;
      watch();
    },
    leave() {
      clearAffinity();
      reveal = null;
      observer?.disconnect();
      observer = null;
      syncTransferDialog(null);
      head.replaceChildren(); body.replaceChildren(); foot.replaceChildren();
      mirror.reset();
      if (pane.parentElement !== shell.bottom) shell.bottom.append(pane);
      pane.style.cssText = "";
      delete pane.dataset.kind; delete pane.dataset.tall; delete pane.dataset.menuFull;
      live = null; identity = null; kind = "";
    },
    get kind() { return kind; },
  };
}
