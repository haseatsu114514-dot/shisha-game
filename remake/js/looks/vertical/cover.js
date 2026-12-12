// 縦画面「煙の舞台」: 見るだけの覆い（場面転換・日付の札・章タイトル・巻頭の詩・登場カットイン・読み込みの一言など）。
// 本編の覆い（#fx の中身・暗転の幕）に見えている文字と大きな絵を読み、縦の外枠の中に出す。パッドは消して、触れたら本編へ中継する。
// 登場カットインは、「一閃」。斜めに絵を開き、人物と名前の帯を両側から入れて一言を出す。
// 名前・二つ名・一言・好きなフレーバー・色・絵は、本編が出したカットイン（vn/intro-art.js の .cutin.art-intro）からそのまま読む。
// 章タイトル（タイトルコール）は VPN27 の形: 上にゲームタイトル（本編のタイトルのロゴ）、真ん中に章タイトルの絵、下の空きに章の情報。
// どの章かは本編の章タイトル（core/ui.js chapterTitle の .chapter-card）から読み、章名・英題は core/chapter-title-art.js の登録から（「〇〇編」は出さない・VPN23）。
// 出し方（2026-12-01 オーナー「出現の仕方とかなんかしょぼい」）: 光の線が横に走り（0〜0.5秒）、そこから絵が上下に開いて白く光る（0.5秒・効果音の「ドン」）、
// ロゴに光が走り、章の名前が一字ずつ浮かぶ（1.05秒〜・効果音の鈴）。後ろに煙と火の粉。時刻は効果音 cue/chapter_call.wav と同じ（css/look-vertical.css の .vt-ct）。
import { stageParked } from "../../core/portrait-mode.js";
import { MOTIONS } from "../../vn/intro-art.js";
import { graphicIntro } from "../../vn/intro-graphic.js";
import { introQuote } from "./intro-quote.js";
import { imgFileUrl } from "../../core/img-file.js";
import { el } from "../../core/util.js";
import { CHAPTER_TITLE_ART } from "../../core/chapter-title-art.js";
import { textOf, mirrorBackground, relayTap } from "./frame.js";
import { readLines as readBlockLines } from "./block-lines.js";
import { dialogueBackgroundOptions } from "./talk.js";

const HARMLESS = ".flash, .stat-flight, .lvup, .gfx-fly, .gfx-ring, .gfx-spark";

/** 覆いの中に見えている文字を、ブロックごとの行として読む（ふりがな・隠れている所は除く）。戻り値: [{ text, size }] */
function readLines(roots) {
  const lines = [];
  for (const root of roots) readBlockLines(root, 1, lines);
  return lines.filter((line, index) => lines.findIndex((other) => other.text === line.text) === index).slice(0, 8);
}

/** 画面いっぱいの絵（章タイトルの絵・漫画など）。 */
function readArt(roots) {
  const stage = document.getElementById("stage")?.getBoundingClientRect();
  const out = [];
  for (const root of roots) {
    for (const img of root.querySelectorAll("img")) {
      if (!img.complete || !img.naturalWidth) continue;
      const box = img.getBoundingClientRect();
      let opacity = 1;
      for (let node = img; node && node !== root.parentElement; node = node.parentElement) {
        const cs = getComputedStyle(node);
        if (cs.display === "none" || cs.visibility === "hidden") { opacity = 0; break; }
        opacity *= parseFloat(cs.opacity) || 0;
      }
      if (opacity < 0.08 || !stage?.width || box.width < stage.width * 0.35) continue;
      out.push({ url: img.currentSrc || img.src, alt: img.alt || "", opacity });
    }
  }
  return out.slice(-2);
}

/** 本編の登場カットイン（絵つき）の中身。 */
function readCutin(host) {
  const cs = getComputedStyle(host);
  const name = host.querySelector(".ci-name");
  const flavor = host.querySelector(".ci-flavor");
  return {
    id: host.dataset.char || "",
    graphic: host.dataset.art === "graphic",
    motion: host.dataset.motion || "sharp",
    color: cs.getPropertyValue("--accent").trim() || cs.getPropertyValue("--ci").trim() || "#c3b0ff",
    art: host.querySelector("img.ci-portrait")?.currentSrc || host.querySelector("img.ci-portrait")?.src || "",
    bg: host.querySelector("img.ci-art-background")?.currentSrc || host.querySelector("img.ci-art-background")?.src || "",
    name,
    subName: textOf(host.querySelector(".ci-name-sub")),
    plainName: name?.getAttribute("aria-label") || textOf(name),
    title: textOf(host.querySelector(".ci-title")),
    line: host.querySelector(".ci-line")?.dataset.line,
    flavorLabel: textOf(flavor?.querySelector(".ci-flavor-label")) || "好きなフレーバー",
    flavor: textOf(flavor?.querySelector(".ci-flavor-name")),
  };
}

/** ゲームタイトルのロゴ（本編のタイトル画面と同じ絵）。 */
const TITLE_LOGO = imgFileUrl("ui/ui_title_logo_rich.webp");
/**
 * 章タイトルの絵の置き方（VPN27・VPN28）: 上の空きにゲームタイトル、縦の真ん中に章タイトルの絵、下の空きに章の情報の3段。
 * 絵は、縦画面用に作り直した文字の無い正方形の絵（core/chapter-title-art.js の square。2026-11-28 オーナー「今の横長画像をベースに縦画面用のを再生成してみて
 * タイトルや章情報は上下でやるから画像メインのに」）を、画面の幅いっぱいに置く。正方形の絵が無い章は、横長の絵（1280×720）を切らずに置く。
 * 白地の絵（第1章）は、同じ絵をぼかした背景を敷かない（灰色ににごるため）。上下の白い余白を暗い画面へ溶かし、光の帯のように見せる。
 */
const TITLE_LIGHT = new Set([1]);
/** 火の粉（下から上がる小さな光）。位置・大きさ・速さ・遅れは毎回同じ（並びがちらつかないように固定）。 */
const EMBERS = [[8, 2.2, 6.4, 0.6], [17, 1.4, 7.6, 2.9], [26, 1.8, 5.8, 1.4], [37, 1.2, 8.2, 4.1], [46, 2, 6.8, 0.2], [55, 1.4, 7.2, 3.3],
  [63, 1.7, 6, 1.9], [72, 1.2, 8, 4.6], [81, 2.1, 6.6, 1.1], [90, 1.5, 7.4, 2.5]];

/** 覆いの中の章タイトル（本編の .chapter-title-shield の .chapter-card、第1章は専用の演出 .ch1-title-motion）。無ければ null。 */
function readChapterTitle(roots) {
  // 第1章は専用の演出（chapters/ch1-title-motion.js）。縦画面では、他の章と同じ形に組む
  const first = roots.find((node) => node.matches(".ch1-title-motion"));
  if (first) {
    if (first.dataset.phase !== "playing") return null;
    const entry = CHAPTER_TITLE_ART.find((item) => item.chapter === 1);
    return entry && { chapter: 1, no: entry.no, name: entry.name, english: String(entry.read || "").split("──").pop().trim(),
      art: entry.square || entry.url, square: !!entry.square, out: first.dataset.leaving === "true" };
  }
  const shield = roots.find((node) => node.matches(".chapter-title-shield"));
  const card = shield?.querySelector(".chapter-card");
  if (!card) return null;
  const entry = CHAPTER_TITLE_ART.find((item) => item.no === card.dataset.chapter);
  if (!entry) return null;
  const img = card.querySelector("img.cc-art");
  return {
    chapter: entry.chapter, no: entry.no, name: entry.name,
    english: String(entry.read || "").split("──").pop().trim(),
    art: img?.currentSrc || img?.src || "",
    square: !!entry.square && img?.src === entry.square,
    out: card.classList.contains("out"),
  };
}

/**
 * 名前（ふりがな付き）。本編の span.ci-ruby[data-ruby] を、漢字の箱の真上に置くふりがなへ組み直す（#4716）。
 * ブラウザの ruby 要素は Safari と Chrome で置き方（寄せ・高さ）が違い、iPhone で「じょういちろう」が右へ寄って浮き、
 * 「すみよし」が帯の縁にかかったので使わない。ふりがなは漢字の箱の中央に絶対配置し、帯の中に収まる高さを名前の上に取る（css/look-vertical.css .vt-cv-rb）。
 */
function nameHtml(node) {
  const out = el("div.vt-cv-name");
  for (const part of node?.childNodes || []) {
    if (part.nodeType !== Node.ELEMENT_NODE) { out.append(part.textContent); continue; }
    if (part.classList.contains("ci-name-gap")) { out.append(el("i.vt-cv-gap")); continue; }
    if (part.dataset.ruby) {
      out.classList.add("has-ruby");
      out.append(el("span.vt-cv-rb", [part.textContent, el("span.vt-cv-rt", { "aria-hidden": "true", text: part.dataset.ruby })]));
      continue;
    }
    out.append(part.textContent);
  }
  return out;
}

export function createCoverScene(frame, own) {
  const bg = el("div.vt-bg");
  const art = el("div.vt-cover-art", { hidden: true });
  const lines = el("div.vt-cover-lines", { dataset: { test: "vt-cover-text" } });
  const wait = el("div.vt-wait", { "aria-hidden": "true" }, [el("i"), el("i"), el("i")]);
  const tip = el("div.vt-tip", { hidden: true, text: "タッチで次へ", "aria-hidden": "true" });
  const poster = el("div.vt-cv", { hidden: true, dataset: { test: "vt-cutin" } });
  const call = el("div.vt-ct", { hidden: true, dataset: { test: "vt-title-call" } });
  let sig = "", posterHost = null, callSig = "", changedAt = 0, lastTap = 0, holding = false, gap = false;

  /** 本編のステージ中央の一番上の要素へ、タップを中継する（詩の送りなど、覆いがタップを待っている時に詰まらないように）。 */
  function relay() {
    if (holding) return;
    if (stageParked()) {
      const front = document.getElementById("fx")?.lastElementChild;
      if (front) { lastTap = performance.now(); relayTap(front); }
      return;
    }
    const stage = document.getElementById("stage");
    const rect = stage?.getBoundingClientRect();
    if (!rect?.width) return;
    const x = rect.left + rect.width / 2, y = rect.top + rect.height / 2;
    const target = document.elementsFromPoint(x, y).find((node) => !own.some((mine) => mine.contains(node)) && !document.getElementById("rotate-hint")?.contains(node));
    if (!target) return;
    lastTap = performance.now();
    relayTap(target);
  }

  function renderPoster(card) {
    const len = [...card.plainName.replace(/\s/g, "")].reduce((n, ch) => n + (/[\x20-\x7e]/.test(ch) ? 0.55 : 1), 0);
    // 縁取りと傾きを含めて左右に余白を残す。帯の高さと、ふりがな・副名による上限は CSS で決める。
    const size = 35.5 / Math.max(1, len);
    const { hold, out } = MOTIONS[card.motion] || MOTIONS.sharp;
    const quote = card.line ? introQuote(card.line) : null;
    const tagSize = Math.min(1.85, 33 / Math.max(1, [...card.title].length));
    poster.dataset.m = card.motion;
    poster.style.cssText = `--ci:${card.color};--name-size:${size.toFixed(2)};--tag-size:${tagSize.toFixed(2)};--cv-hold:${hold}ms;--cv-out:${out}ms`;
    // 人物の配置（単位 --u の数）。実際の大きさは画面の縦の長さに合わせて css/look-vertical.css の .vt-cv-art が引く
    const frame = card.graphic && graphicIntro(card.id, "graphic")?.frame.vertical;
    if (frame) {
      poster.style.setProperty("--fw", String(frame.width));
      poster.style.setProperty("--fl", String(frame.left));
      poster.style.setProperty("--ft", String(frame.top));
    }
    poster.dataset.char = card.id;
    poster.setAttribute("aria-label", `${card.plainName}の紹介`);
    poster.replaceChildren(...[ // 無い物（null）は除く
      el("div.vt-cv-window", [
        card.bg ? el("img.vt-cv-bg", { src: card.bg, alt: "", draggable: "false" }) : null,
        el("i.vt-cv-veil"),
        card.art ? el("div.vt-cv-figure", [el("img.vt-cv-art", { src: card.art, alt: "", draggable: "false" })]) : null,
        el("i.vt-cv-screen"),
      ].filter(Boolean)),
      el("div.vt-cv-lines", { "aria-hidden": "true" }, Array.from({ length: 6 }, (_, i) => el("i", { style: { "--i": i } }))),
      el("div.vt-cv-band", [card.subName
        ? el("div.vt-cv-name-stack", [nameHtml(card.name), el("small", { text: card.subName })])
        : nameHtml(card.name)]),
      card.title ? el("div.vt-cv-tag", { text: card.title }) : null,
      el("div.vt-cv-say", [
        quote,
        card.flavor ? el("p.vt-cv-flavor", [el("small", { text: card.flavorLabel }), el("b", { text: card.flavor })]) : null,
      ]),
    ].filter(Boolean));
  }

  /**
   * 章タイトルを組む（VPN27・VPN28）: 上にゲームタイトルのロゴ、真ん中に章タイトルの絵（正方形。無い章は横長）、下に章の情報（CHAPTER n・章名・線・英題）。
   * 動きは CSS（.vt-ct[data-ready="1"] から始まる）。絵を読み終えるまでは始めない（読み終えずに動くと、開いた所に何も無い）。
   */
  function renderCall(title) {
    const light = TITLE_LIGHT.has(title.chapter);
    call.dataset.chapter = String(title.chapter);
    call.dataset.tone = light ? "light" : "dark";
    call.dataset.shape = title.square ? "square" : "wide";
    call.dataset.ready = "0";
    call.setAttribute("aria-label", [title.no, title.name, title.english].filter(Boolean).join("　"));
    const art = title.art ? el("img.vt-ct-art", { src: title.art, alt: "", draggable: "false" }) : null;
    call.replaceChildren(...[ // 置かない物（null）は除く（replaceChildren は null を「null」という文字にしてしまう）
      title.art && !light ? el("img.vt-ct-amb", { src: title.art, alt: "", draggable: "false" }) : null,
      // 煙（下から立ちのぼる薄いもや）と火の粉
      el("div.vt-ct-smoke", { "aria-hidden": "true" }, [el("i"), el("i"), el("i"), el("i")]),
      el("div.vt-ct-embers", { "aria-hidden": "true" }, EMBERS.map(([x, size, sec, delay]) =>
        el("i", { style: `--x:${x}%;--s:${size};--t:${sec}s;--d:${delay}s` }))),
      // 3段の中身（絵が開く瞬間に、この段だけ小さく揺らす。下地は動かさないので画面の端が見えない）
      el("div.vt-ct-in", [
        el("div.vt-ct-head", { "aria-hidden": "true" }, [el("div.vt-ct-mark", { style: `--logo:url("${TITLE_LOGO}")` }, [
          el("img.vt-ct-logo", { src: TITLE_LOGO, alt: "", draggable: "false" })])]),
        art ? el("div.vt-ct-pic", [art]) : el("div.vt-ct-pic.empty"),
        // 絵の上に重ねる枠: 横に走る光の線と、そこから上下へ開いて絵の縁に残る金の線
        el("div.vt-ct-frame", { "aria-hidden": "true" }, [el("i.vt-ct-slash"), el("i.vt-ct-edge.top"), el("i.vt-ct-edge.bottom")]),
        el("div.vt-ct-copy", { "aria-hidden": "true" }, [
          el("div.vt-ct-en", { text: `CHAPTER ${title.chapter}` }),
          // 章の名前は一字ずつ浮かぶ（字の順は --i）
          el(`div.vt-ct-name${[...title.name].length > 5 ? ".long" : ""}`, [...title.name].map((ch, i) => el("span", { text: ch, style: `--i:${i}` }))),
          el("i.vt-ct-rule"),
          title.english ? el("div.vt-ct-read", { text: title.english }) : null,
          // 「〇〇編」は章によって有ったり無かったりするので、縦画面のタイトルコールでは出さない（VPN23）
        ]),
      ]),
      el("i.vt-ct-flash", { "aria-hidden": "true" }),
    ].filter(Boolean));
    // 絵を読み終えたら動き出す（本編が絵を先に読んでいるので、ふつうはすぐ。読めない時も 1.2 秒で文字だけ出す）
    const go = () => { if (call.contains(art) || !art) call.dataset.ready = "1"; };
    if (!art) { go(); return; }
    const timer = setTimeout(go, 1200);
    const done = () => { clearTimeout(timer); go(); };
    if (art.complete && art.naturalWidth) (art.decode ? art.decode() : Promise.resolve()).then(done, done);
    else { art.addEventListener("load", () => (art.decode ? art.decode() : Promise.resolve()).then(done, done), { once: true }); art.addEventListener("error", done, { once: true }); }
  }


  function sync(state = {}) {
    holding = !!state.hold;
    gap = !!state.gap;
    // 店のロゴは採用範囲を切り抜いた看板ごと専用の演出の舞台で表示する。
    const roots = state.preparation ? [] : [...(document.getElementById("fx")?.children || [])]
      .filter((node) => !node.matches(HARMLESS) && !node.matches(".store-arrival"));
    const cutin = roots.find((node) => node.matches(".cutin.art-intro"));
    const title = cutin ? null : readChapterTitle(roots);
    // タイトルコールの読み込み中（第1章は phase=loading の間、共通章題はカードがシールドに出る前）は
    // 通常の覆いにせず「タイトル」扱いにする。通常の覆いの待ち表示や行が一瞬出てしまうため（#5006）。
    const titlePending = !cutin && !title
      && roots.some((node) => node.matches(".chapter-title-shield, .ch1-title-motion"));
    const titleLoading = document.body.dataset.screen === "title" && !!state.preparation;
    frame.root.dataset.cover = cutin ? "cutin" : title || titlePending ? "title" : gap ? "gap"
      : titleLoading ? "title-loading" : roots.some((node) => node.matches(".chapter-poem.has-panel")) ? "poem" : "cover";
    if (title) {
      const next = JSON.stringify([title.chapter, title.art]);
      if (next !== callSig) { callSig = next; renderCall(title); }
      call.hidden = false;
      call.classList.toggle("out", title.out);
    } else {
      call.hidden = true;
      callSig = "";
    }
    if (cutin) {
      if (cutin !== posterHost) {
        poster.toggleAttribute("data-brief", cutin.hasAttribute("data-brief"));
        renderPoster(readCutin(cutin));
        posterHost = cutin;
      }
      poster.classList.toggle("out", cutin.classList.contains("ci-leaving"));
      poster.hidden = false;
    } else {
      poster.hidden = true;
      posterHost = null;
    }
    // タイトルから本編を待つ間は、背景の右寄りにあるシーシャを縦の絵に収める。
    // 会話の絵が幕の下で先に見える時から、会話と同じ切り抜きで描く。
    const url = mirrorBackground(bg, titleLoading ? { focusX: 80 } : dialogueBackgroundOptions());
    // 地図を開く前の待ちでは、前の背景（夜に替わる前の昼の地図・前の街の地図など）を出さず、暗い幕に一言だけ出す（VMC03）
    const mapWait = !!state.preparation?.map;
    bg.hidden = mapWait;
    frame.setAmbient(mapWait ? "" : url);
    const label = state.preparation?.label;
    const read = label ? [{ text: label, size: 0 }] : cutin || title || titlePending || gap ? [] : readLines(roots.filter((node) => !node.matches(".cutin")));
    const pics = cutin || title || titlePending || gap ? [] : readArt(roots);
    const next = JSON.stringify([read, pics.map((p) => p.url)]);
    if (next !== sig) {
      sig = next;
      changedAt = performance.now();
      // 字の大きさ: いちばん大きい字の行（と、それに近い短い行）を見出しの大きさで出す
      const biggest = Math.max(0, ...read.map((line) => line.size));
      const mixed = read.some((line) => line.size < biggest * 0.72);
      lines.replaceChildren(...read.map((line) => el(`div.vt-cover-line${mixed && line.size >= biggest * 0.72 && [...line.text].length <= 15 ? ".big" : ""}`, { text: line.text })));
      art.hidden = !pics.length;
      art.replaceChildren(...pics.map((pic) => el("img", { src: pic.url, alt: pic.alt, draggable: "false" })));
    }
    lines.hidden = !read.length;
    const arriving = !!document.querySelector('#vt-motion > .store-arrival, #fx > .scene-curtain[data-transition="move-zoom"]');
    wait.hidden = !!read.length || !!pics.length || !!cutin || !!title || titlePending || gap || arriving;
    tip.hidden = holding || !state.pressable || !!cutin || !!title || titlePending || performance.now() - Math.max(changedAt, lastTap) < 1500;
    frame.setChips([]);
    // 下画面はそのまま（指の位置を変えない）。丸ボタンは「次へ」＝本編の覆いへタップを中継
    frame.setPad({ dirs: [], a: { face: "next", label: "次へ", disabled: holding || (!state.pressable && !gap) } });
    frame.setHud("none");
  }

  return {
    name: "cover",
    enter() {
      frame.picture.dataset.kind = "stage";
      frame.picture.append(bg);
      frame.over.append(art, lines, wait, tip, poster, call);
      frame.over.hidden = false;
      posterHost = null; sig = callSig = ""; changedAt = performance.now(); bg.dataset.sig = "";
    },
    leave() { poster.hidden = true; call.hidden = true; delete frame.root.dataset.cover; },
    sync,
    dir() {},
    a: relay,
    chip() {},
    tap: relay,
    overTap: relay,
    hasContent: () => !lines.hidden || !art.hidden || !poster.hidden || !call.hidden,
    activeAt: () => Math.max(changedAt, lastTap),
  };
}
