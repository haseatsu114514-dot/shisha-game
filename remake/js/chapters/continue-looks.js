// 縦画面は漫画版の部品を使った「灯火」が既定。比較ページで旧漫画と新3案を切り替えられる。
// 旧レイアウトの比較用設定は縦画面には引き継がない。
import { el } from "../core/util.js";

export const CONTINUE_LOOKS = ["ember", "manga"];
export const DEFAULT_CONTINUE_LAYOUT = "manga";
const CHOICES = [...CONTINUE_LOOKS, "neon"];
const KEY = "suien_continue_look";

export const isVerticalContinue = () => globalThis.document?.documentElement?.dataset?.look === "vertical";
export function continueLayoutSetting() {
  if (isVerticalContinue()) return DEFAULT_CONTINUE_LAYOUT;
  try {
    const q = new URLSearchParams(location.search).get("continueLook");
    if (CHOICES.includes(q)) localStorage.setItem(KEY, q);
    const saved = localStorage.getItem(KEY);
    return CHOICES.includes(saved) ? saved : DEFAULT_CONTINUE_LAYOUT;
  } catch { return DEFAULT_CONTINUE_LAYOUT; }
}

// 火の粉の位置は決まった数列から作る（毎回同じ見え方にする）。
function sequence(seed) {
  let s = seed;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}
const svg = (name, attrs = {}, children = []) => {
  const node = document.createElementNS("http://www.w3.org/2000/svg", name);
  for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, value);
  node.append(...children);
  return node;
};

// 人物の形にだけ色の光を重ねる（絵そのものは加工しない）。表情の差し替え・位置合わせ・弾みに追従する。
function portraitLight(root) {
  const image = root.querySelector(".go-sumi-img");
  if (!image) return;
  const light = el("i.go-look-light", { "aria-hidden": "true" });
  const sync = (records = []) => {
    light.style.cssText = image.style.cssText;
    const url = `url("${image.src}")`;
    light.style.setProperty("-webkit-mask-image", url);
    light.style.setProperty("mask-image", url);
    if (records.some(record => record.attributeName === "class")) {
      light.classList.remove("go-beat");
      if (image.classList.contains("go-beat")) { void light.offsetWidth; light.classList.add("go-beat"); }
    }
  };
  sync();
  new MutationObserver(sync).observe(image, { attributes: true, attributeFilter: ["src", "style", "class"] });
  image.after(light);
}

// 縦画面は漫画版の進行・ボタンを共有し、灯火の飾りを重ねる。比較ページは同じDOMで案を切り替える。
function decorateEncore(root, back, fore) {
  root.dataset.encore = "light";
  const next = sequence(20261212);
  const sparks = Array.from({ length: 36 }, (_, i) => el("i", { style: {
    left: `${(i % 2 ? 79 : 0) + next() * 21}%`, top: `${next() * 98}%`,
    "--n": String(i % 7), "--delay": `-${next() * 4.7}s`,
  } }));
  back.append(el("div.encore-art", [el("i.halo"), el("i.rays"), ...sparks.slice(14)]));
  fore.append(el("div.encore-sparks", sparks.slice(0, 14)));
  const decorative = { "aria-hidden": "true" };
  root.querySelector(".go-title").append(
    el("span.encore-logo", decorative, ["CONTINUE", el("span", ["?"])]),
    el("span.encore-motto", decorative, ["もう一度、", el("b", ["火"]), "を灯せ"])
  );
  root.querySelector(".go-retry").prepend(
    el("span.encore-call", decorative),
    svg("svg", { class: "encore-arrow", viewBox: "0 0 70 72", ...decorative }, [
      svg("path", { d: "M0 6h20l22 30-22 30H0l22-30zM29 6h19l22 30-22 30H29l22-30z" }),
    ]),
    svg("svg", { class: "encore-fire", viewBox: "0 0 60 80", ...decorative }, [
      svg("path", { fill: "currentColor", d: "M28 2C44 19 32 23 43 35Q49 29 48 21C63 44 65 67 34 78C46 62 35 56 31 42C30 56 16 62 26 78C-3 69-5 48 12 28Q9 39 16 43C27 27 32 20 28 2Z" }),
    ])
  );
}

const BUILD = {
  // A 熾火: 炭火の色・足元の火・上がる火の粉・燃え尽きていく炭の輪。
  ember({ root, back, fore }) {
    const next = sequence(20261111);
    const sparks = el("div.go-ember-sparks", Array.from({ length: 30 }, () => el("i", { style: {
      "--x": `${(next() * 100).toFixed(1)}%`, "--s": `${(3 + next() * 5).toFixed(1)}px`,
      "--d": `${(4.5 + next() * 5).toFixed(2)}s`, "--delay": `${(-next() * 9).toFixed(2)}s`,
      "--dx": `${(-70 + next() * 140).toFixed(0)}px`, "--h": `${(360 + next() * 330).toFixed(0)}px` } })));
    // 筆文字の絵（白い芯＋色の光）から芯だけを温かい白で取り出す。光は CSS の drop-shadow で炭火の色に付け直す。
    const core = svg("svg", { class: "go-look-defs", width: "0", height: "0", "aria-hidden": "true" }, [
      svg("filter", { id: "go-ember-core", "color-interpolation-filters": "sRGB" }, [
        svg("feColorMatrix", { in: "SourceGraphic", type: "matrix", result: "core",
          values: "0 0 0 0 1  0 0 0 0 0.97  0 0 0 0 0.9  1.3 4.3 0.4 0 -4.2" }),
        svg("feComposite", { in: "core", in2: "SourceAlpha", operator: "in" }),
      ]),
    ]);
    back.append(core, el("i.go-ember-tint"), el("i.go-ember-backlight"), sparks);
    root.querySelector(".go-clock").prepend(el("i.go-ember-ring", [el("i")]), el("i.go-ember-spark"));
    // 人物の胸元に下の帯を敷いてからセリフと2択を置く。足元の火は帯の手前、画面の下の縁だけで灯る。
    fore.append(el("i.go-ember-shade"), el("i.go-ember-coal"), el("i.go-ember-flare"));
    portraitLight(root);
  },
  // C 漫画の大ゴマ: 紙・集中線の大ゴマ・コマ枠・ギザギザの残り秒数・吹き出しと名札。
  manga({ root, back, fore, character }) {
    // 筆文字の絵（白い芯＋色の光）から芯だけを墨の黒で取り出す。光のにじみは落とす。
    const ink = svg("svg", { class: "go-look-defs", width: "0", height: "0", "aria-hidden": "true" }, [
      svg("filter", { id: "go-manga-ink", "color-interpolation-filters": "sRGB" }, [
        svg("feColorMatrix", { in: "SourceGraphic", type: "matrix", result: "core",
          values: "0 0 0 0 0.07  0 0 0 0 0.07  0 0 0 0 0.07  1.3 4.3 0.4 0 -4.2" }),
        svg("feComposite", { in: "core", in2: "SourceAlpha", operator: "in" }),
      ]),
    ]);
    back.append(ink, el("i.go-manga-paper"), el("i.go-manga-tone"), el("i.go-manga-lines"), el("i.go-manga-panel"));
    fore.append(svg("svg", { class: "go-manga-frames", viewBox: "0 0 1280 720", preserveAspectRatio: "none" }, [
      svg("polygon", { points: "24,24 806,24 748,696 24,696" }),
      svg("polygon", { points: "828,24 1256,24 1256,318 803,318" }),
      svg("polygon", { class: "go-manga-fill", points: "801,334 1256,334 1256,508 786,508" }),
      svg("polygon", { class: "go-manga-fill", points: "785,524 1256,524 1256,696 770,696" }),
    ]));
    if (isVerticalContinue()) decorateEncore(root, back, fore);
    root.querySelector(".go-clock").prepend(el("i.go-manga-burst"));
    root.querySelector(".go-right").prepend(el("span.go-look-name", { text: character, "aria-hidden": "true" }));
  },
};

/** createContinueView が作った neon 系の root に、候補の飾りを足す。 */
export function decorateContinueLook(root, look, { character = "" } = {}) {
  if (!BUILD[look]) return root;
  const back = el("div.go-look-back", { "aria-hidden": "true" });
  const fore = el("div.go-look-fore", { "aria-hidden": "true" });
  root.insertBefore(back, root.querySelector(".go-count-back") || root.querySelector(".go-heading"));
  root.insertBefore(fore, root.querySelector(".go-right"));
  BUILD[look]({ root, back, fore, character });
  return root;
}
