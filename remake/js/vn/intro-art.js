// PR226の採用組版。文言・表情は正本から受け取り、配色と人物配置は目録から読む。
import { el } from "../core/util.js";
import { introFlavor } from "./intro-flavors.js";

export function flavorTag(flavor) {
  if (!flavor) return null;
  return el("div.ci-flavor", { "aria-label": `好きなフレーバー ${flavor.main}${flavor.small || ""}` }, [
    el("span.ci-flavor-label", { text: "好きなフレーバー" }),
    el("span.ci-flavor-name", [
      el("span", { text: flavor.main }),
      ...(flavor.small ? [el("span.ci-flavor-small", { text: flavor.small })] : []),
    ]),
  ]);
}

/**
 * カットインの名前の書き方（intro_cutin.display_name）を読む。NAMES-1106「カットインの名前表示ルール」（2026-11-06）
 *   「漢字《よみ》」で直前の漢字にふりがな、「｜かな《よみ》」で｜から《までにふりがな、半角空白は苗字と名前の小さな空き。
 * 戻り値は { text, ruby } と { gap: true } の並び
 */
export function nameParts(source = "") {
  const parts = [];
  for (const m of String(source).matchAll(/｜([^｜《]+)《([^》]+)》|([\p{Script=Han}々]+)《([^》]+)》| +|[^｜《 \p{Script=Han}々]+|[\p{Script=Han}々]+/gu)) {
    if (m[1] || m[3]) parts.push({ text: m[1] || m[3], ruby: m[2] || m[4] });
    else if (!m[0].trim()) parts.push({ gap: true });
    else parts.push({ text: m[0] });
  }
  return parts;
}

/** ふりがなと空きを除いた、読み上げ・字の読み込み用の名前 */
export const plainName = (source = "") => nameParts(source).map((part) => part.text || "").join("");

/** 名前の欄。漢字の上に小さいふりがな（data-ruby を CSS で描くので、本文は名前だけ）、苗字と名前のあいだに小さな空き */
export function nameNode(tag, source, attrs = {}) {
  const parts = nameParts(source);
  const node = el(tag, { "aria-label": plainName(source), ...attrs }, parts.map((part) => part.gap
    ? el("span.ci-name-gap", { "aria-hidden": "true" })
    : el(part.ruby ? "span.ci-ruby" : "span", { text: part.text, dataset: part.ruby ? { ruby: part.ruby } : undefined })));
  node.classList.toggle("has-ruby", parts.some((part) => part.ruby));
  return node;
}

/** 一言の改行位置の指定「／」を除いた本文 */
export const plainLine = (text = "") => String(text).replace(/([！？♪])／/g, "$1 ").replaceAll("／", "");

/** 横・縦のカットインで同じ文節を使い、かぎ括弧は両端に添える。 */
export function introQuoteParts(raw = "") {
  const cut = raw.indexOf("／");
  return cut > 0
    ? [`「${plainLine(raw.slice(0, cut))}`, `${plainLine(raw.slice(cut + 1))}」`]
    : [`「${plainLine(raw)}」`];
}

/** グラフィック絵柄で名前の欄を右へ寄せる量（px）。intro.css の [data-art="graphic"] と合わせる */
export const GRAPHIC_META_SHIFT = 56;

/** 動きの型（データの motion）。未指定は従来の滑り込み */
export const MOTIONS = {
  sharp: { hold: 3600, out: 240 },  // 刃: ライバル。帯が突入し、名前を判のように押す
  soft: { hold: 4000, out: 400 },   // 余韻: 静かな人・私生活。滑らず浮かぶ
  still: { hold: 4200, out: 420 },  // 静: 審査員・王者・機械。動かずに切り替わる
  bounce: { hold: 3600, out: 280 }, // 跳: マスコット・賑やか。弾んで入る
};
export const motionOf = (intro) => (Object.hasOwn(MOTIONS, intro?.motion) ? intro.motion : "sharp");

/** 頭の大きさをそろえた配置で、絵の下端が画面に届かないときは下を薄く、右へはみ出す分は名前の手前で薄く消す */
function portraitMask(frame) {
  const masks = [];
  if (frame.fade) masks.push(`linear-gradient(to bottom,#000 ${100 - frame.fade}%,transparent)`);
  if (frame.right) masks.push(`linear-gradient(to right,#000 ${Math.max(0, frame.right - 4)}%,transparent ${frame.right}%)`);
  if (!masks.length) return "";
  const image = masks.join(",");
  return `-webkit-mask-image:${image};mask-image:${image};-webkit-mask-composite:source-in;mask-composite:intersect;`;
}

/** 背景の部品。動画がある人物は動画を流し、読み込めなければ従来の静止画へ差し替える（読み込み中は poster の静止画が見える） */
function backgroundNode(background, backgroundVideo) {
  if (!backgroundVideo) return el("img.ci-art-background", { src: background, alt: "", draggable: "false" });
  const video = el("video.ci-art-background", {
    src: backgroundVideo, poster: background,
    autoplay: true, muted: true, loop: true, playsinline: true, preload: "auto",
  });
  video.muted = true; // 属性だけではミュート扱いにならない環境でも自動再生できるように
  video.addEventListener("error", () => {
    video.replaceWith(el("img.ci-art-background", { src: background, alt: "", draggable: "false" }));
  });
  video.play?.().catch(() => {});
  return video;
}

export function illustratedIntro(id, variant, intro, main, portrait, art, background, backgroundVideo = null) {
  const frame = art.frames[portrait.face] || art.frames[intro.face] || art.frames.normal;
  const flavor = introFlavor(id, variant, main === intro.display_name_after?.display_name);
  return el("div.cutin.art-intro", {
    dataset: { char: id, variant, motion: motionOf(intro) },
    style: `--accent:${art.color};--secondary:${art.secondary};--portrait-bg:${art.shadow};--ci:${art.color}`,
    role: "dialog", "aria-label": `${plainName(main)}の紹介`,
  }, [
    backgroundNode(background, backgroundVideo),
    el("div.ci-art-veil", { "aria-hidden": "true" }),
    ...(id === "hiyori" ? [el("div.ci-ember-glow", { "aria-hidden": "true" })] : []),
    el("div.ci-accent-line", { "aria-hidden": "true" }),
    el("div.ci-ribbon", [
      el("div.ci-art-meta", [
        el("div.ci-title", { text: intro.title || "" }),
        el(`div.ci-name-line${intro.sub_name ? ".has-sub" : ""}`, [
          ...(intro.sub_name
            ? [el("div.ci-name-stack", [nameNode("span.ci-name", main), nameNode("span.ci-name-sub", intro.sub_name)])]
            : [nameNode("span.ci-name", main)]),
        ]),
      ]),
    ]),
    el("img.ci-portrait", {
      src: portrait.src, alt: "", draggable: "false",
      style: `width:${frame.width}px;left:${frame.left}px;top:${frame.top}px;${portraitMask(frame)}`,
    }),
    // 読む順番: 名前→二つ名→一言→好きなフレーバー（2026-10-31）
    el(`div.ci-quote-area${flavor ? ".has-flavor" : ""}`, [
      el("div.ci-quote-rule", { "aria-hidden": "true" }),
      el("div.ci-line", { text: `「${plainLine(intro.line)}」`, dataset: { line: intro.line ?? "" } }),
      flavorTag(flavor),
    ].filter(Boolean)),
    el("div.ci-flash", { "aria-hidden": "true" }),
  ]);
}

function fitWidth(node, scaleX, high, low, limit) {
  const fits = () => Math.max(node.offsetWidth, node.scrollWidth) * scaleX <= limit;
  node.style.fontSize = `${high}px`;
  if (fits()) return high;
  let lo = low, hi = high - 1;
  while (lo < hi) {
    const size = Math.ceil((lo + hi) / 2);
    node.style.fontSize = `${size}px`;
    if (!fits()) hi = size - 1;
    else lo = size;
  }
  node.style.fontSize = `${lo}px`;
  return lo;
}

/** 一言は1行を優先し、収まらなければ文節の切れ目で2行にする。 */
export function layoutIntro(host, id, variant, intro) {
  // グラフィック絵柄は人物が大きいので、名前の欄を右へ寄せたぶん幅を詰める（intro.css と同じ値）
  const shift = host.dataset.art === "graphic" ? GRAPHIC_META_SHIFT : 0;
  const name = host.querySelector(".ci-name");
  const sub = host.querySelector(".ci-name-sub");
  // ふりがなの分だけ上に空けるので、帯（高さ148px）に収まるよう最大の字を小さくする
  // 2行目の小さい名前（sub_name）がある時は主の名前を少し抑え、2行分を帯の中へ収める
  fitWidth(name, .86, sub ? 92 : (name.classList.contains("has-ruby") ? 116 : 150), 40, 596 - shift);
  if (sub) {
    fitWidth(sub, 1, 26, 16, 596 - shift);
    sub.parentElement.style.width = `${Math.max(sub.offsetWidth, name.offsetWidth * .86)}px`;
  }
  const title = host.querySelector(".ci-title");
  title.style.fontSize = "28px";
  if (title.scrollWidth > 580 - shift) fitWidth(title, 1, 27, 20, 580 - shift);
  const quote = host.querySelector(".ci-line"), raw = intro.line || "";
  quote.textContent = `「${plainLine(raw)}」`;
  const oneLine = () => quote.offsetHeight <= parseFloat(getComputedStyle(quote).lineHeight) + 1;
  for (const size of [42, 38]) {
    quote.style.fontSize = `${size}px`;
    if (oneLine()) return false;
  }
  quote.style.fontSize = "36px";
  const parts = introQuoteParts(raw);
  if (parts.length > 1 && !oneLine()) {
    quote.replaceChildren(...parts.map(part => el("span", { text: part })));
    fitWidth(quote, 1, 36, 20, quote.parentElement.clientWidth);
  }
  return !oneLine();
}

/** 型ごとの登場。戻り値は止めるための Animation の配列 */
export function animateIntro(host, id, motion = "sharp", { skip = new Set() } = {}) {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return [];
  const animations = [];
  // skip: つなぎ（intro-transition.js）が先に見せた部品は動かさない（"background" / "portrait"）
  const skipped = { ".ci-art-background": "background", ".ci-portrait": "portrait" };
  const animate = (selector, frames, options) => {
    if (skip.has(skipped[selector])) return;
    const node = host.querySelector(selector);
    if (node) animations.push(node.animate(frames, { duration: 600, easing: "cubic-bezier(.2,.8,.2,1)", fill: "both", ...options }));
  };
  const textIn = (from, delays, duration, easing) => [".ci-title", ".ci-line", ".ci-flavor"].forEach((selector, i) =>
    animate(selector, from === "none" ? [{ opacity: 0 }, { opacity: 1 }] : [{ opacity: 0, transform: from }, { opacity: 1, transform: "none" }],
      { duration, delay: delays[i], ...(easing ? { easing } : {}) }));
  animate(".ci-quote-rule", [{ opacity: 0, transform: "scaleX(0)" }, { opacity: 1, transform: "none" }], { duration: 400, delay: motion === "still" ? 900 : 650 });
  if (host.querySelector(".ci-ember-glow")) {
    animate(".ci-ember-glow", [{ opacity: .15 }, { opacity: .65 }, { opacity: .2 }], { duration: 2300, iterations: Infinity, easing: "ease-in-out" });
  }
  if (motion === "soft") {
    animate(".ci-art-background", [{ opacity: 0, transform: "scale(1.008)" }, { opacity: 1, transform: "none" }], { duration: 1400 });
    for (const selector of [".ci-ribbon", ".ci-accent-line"]) {
      animate(selector, [{ opacity: 0, transform: "rotate(4deg)" }, { opacity: 1, transform: "rotate(4deg)" }], { duration: 900, delay: 150 });
    }
    animate(".ci-portrait", [{ opacity: 0, transform: "translateY(12px)" }, { opacity: 1, transform: "none" }], { duration: 1200, delay: 120 });
    animate(".ci-name-line", [{ opacity: 0, transform: "translateY(8px)" }, { opacity: 1, transform: "none" }], { duration: 700, delay: 500 });
    textIn("translateY(8px)", [500, 800, 1000], 700);
    return animations;
  }
  if (motion === "still") {
    animate(".ci-art-background", [{ opacity: 0 }, { opacity: 1 }], { duration: 900, easing: "ease-out" });
    for (const [selector, delay] of [[".ci-ribbon", 200], [".ci-accent-line", 260]]) {
      // 上下は広げておく: 帯の上にはみ出した二つ名を切り取らない
      animate(selector, [{ clipPath: "inset(-120px 100% -120px 0)" }, { clipPath: "inset(-120px 0 -120px 0)" }], { duration: 500, delay, easing: "cubic-bezier(.7,0,.3,1)" });
    }
    animate(".ci-portrait", [{ opacity: 0 }, { opacity: 1 }], { duration: 800, delay: 200, easing: "ease-out" });
    animate(".ci-name-line", [{ opacity: 0 }, { opacity: 1 }], { duration: 1, delay: 600 });
    textIn("none", [700, 900, 1100], 500, "ease-out");
    return animations;
  }
  if (motion === "bounce") {
    animate(".ci-art-background", [{ opacity: 0 }, { opacity: 1 }], { duration: 500 });
    animate(".ci-ribbon", [{ transform: "translateX(1480px) rotate(4deg)" }, { transform: "translateX(-40px) rotate(4deg)", offset: .55 },
      { transform: "translateX(14px) rotate(4deg)", offset: .8 }, { transform: "rotate(4deg)" }], { duration: 600, delay: 130, easing: "ease-out" });
    animate(".ci-accent-line", [{ transform: "translateX(-1480px) rotate(4deg)" }, { transform: "rotate(4deg)" }], { duration: 500, delay: 200 });
    animate(".ci-portrait", [{ opacity: 0, transform: "translate(-100px,40px) scale(1.06,.9)" }, { opacity: 1, transform: "translate(5px,-6px) scale(.98,1.03)", offset: .7 },
      { opacity: 1, transform: "none" }], { duration: 620, delay: 160 });
    animate(".ci-name-line", [{ opacity: 0, transform: "rotate(-2deg) scale(1.2)" }, { opacity: 1, transform: "rotate(1deg)", offset: .7 },
      { opacity: 1, transform: "none" }], { duration: 360, delay: 420 });
    [".ci-title", ".ci-line", ".ci-flavor"].forEach((selector, i) => animate(selector, [{ opacity: 0, transform: "translateY(26px)" },
      { opacity: 1, transform: "translateY(-6px)", offset: .7 }, { opacity: 1, transform: "none" }], { duration: 440, delay: [480, 700, 900][i] }));
    return animations;
  }
  // sharp: 帯が6px行き過ぎて戻る。着地で白い閃光と小さな揺れ、名前を判のように押す
  const fast = id === "adam";
  animate(".ci-art-background", [{ opacity: 0, transform: "scale(1.035)" }, { opacity: 1, transform: "none" }], { duration: 300 });
  const ribbonDelay = 130;
  animate(".ci-ribbon", [{ transform: "translateX(1480px) rotate(4deg)" }, { transform: "translateX(-6px) rotate(4deg)", offset: .85 },
    { transform: "rotate(4deg)" }], { duration: fast ? 260 : 300, delay: ribbonDelay });
  animate(".ci-accent-line", [{ transform: "translateX(-1480px) rotate(4deg)" }, { transform: "rotate(4deg)" }], { duration: 420, delay: 180 });
  animate(".ci-flash", [{ opacity: 0 }, { opacity: .5, offset: .3 }, { opacity: 0 }], { duration: 120, delay: 400, easing: "linear" });
  for (const selector of [".ci-art-background", ".ci-ribbon"]) {
    animate(selector, [{ translate: "0 0" }, { translate: "3px -2px", offset: .3 }, { translate: "-2px 1px", offset: .6 }, { translate: "0 0" }],
      { duration: 160, delay: 400, fill: "none" });
  }
  animate(".ci-portrait", [{ opacity: 0, transform: "translateX(-130px)" }, { opacity: 1, transform: "none" }], { duration: fast ? 430 : 540, delay: 160 });
  animate(".ci-name-line", [{ opacity: 0, transform: "scale(1.15)" }, { opacity: 1, transform: "none" }],
    { duration: 160, delay: 380, easing: "cubic-bezier(.1,.9,.2,1)" });
  textIn("translateX(30px)", [480, 700, 900], 440);
  return animations;
}

/** 型ごとの退場。終わるまでの時間（ms）を返す */
export function exitIntro(host, motion = "sharp") {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return 0;
  const { out } = MOTIONS[motion] || MOTIONS.sharp;
  const fade = (node, duration, delay = 0) => node?.animate([{ opacity: 1 }, { opacity: 0 }], { duration, delay, fill: "forwards" });
  if (motion === "sharp") {
    host.querySelector(".ci-ribbon")?.animate([{ transform: "rotate(4deg)" }, { transform: "translateX(1480px) rotate(4deg)" }],
      { duration: 220, easing: "cubic-bezier(.6,0,.9,.4)", fill: "forwards" });
    fade(host, out - 40, 40);
  } else if (motion === "still") {
    const flash = host.querySelector(".ci-flash");
    if (flash) { flash.style.background = "#000"; flash.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 120, easing: "steps(1,end)", fill: "forwards" }); }
    fade(host, out - 120, 120);
  } else fade(host, out);
  return out;
}
