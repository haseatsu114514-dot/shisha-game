// 比較用の独立ページ。本編の立ち絵設定、既読、保存には触れない。
import { el } from "./core/util.js";
import { graphicIntro } from "./vn/intro-graphic.js";
import { introFlavor } from "./vn/intro-flavors.js";
import { MOTIONS, motionOf, nameParts, plainName } from "./vn/intro-art.js";
import { introQuote } from "./looks/vertical/intro-quote.js";

const cast = ["minto", "sumi", "rio", "ageha"];
const gallery = document.querySelector("#gallery"), person = document.querySelector("#person");
const play = document.querySelector("#play"), replay = document.querySelector("#replay");
const seek = document.querySelector("input"), status = document.querySelector("#status");
const tabs = [...document.querySelectorAll("[data-scene]")];
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
const single = matchMedia("(max-width: 759px)");
let animations = [], frame = 0, duration = 0, generation = 0;

function render(scene, { id, intro, art, palette }) {
  const parts = nameParts(intro.display_name);
  const name = el("h2", { "aria-label": plainName(intro.display_name) }, parts.map(part => {
    if (part.gap) return el("i.gap");
    return el("span", [part.text, part.ruby && el("small", { text: part.ruby })]);
  }));
  const flavor = introFlavor(id);
  const portrait = el("img.portrait", { src: art.portrait, alt: "" });
  const stage = el(`article.card.${scene}`, { dataset: { id }, style: {
    "--accent": palette.color, "--shadow": palette.shadow,
    "--size": `${art.frame.vertical.width / 39 * 100}%`,
    "--x": `${art.frame.vertical.left / 39 * 100}%`,
    "--y": `${art.frame.vertical.top / 39 * 100}cqw`,
  } }, [
    el("div.illustration", [
      el("img.backdrop", { src: art.background, alt: "" }),
      el("div.tone"), el("div.figure", [portrait]), el("div.grade"),
    ]),
    el("div.details", { "aria-hidden": "true" }, Array.from({ length: 6 }, (_, j) => el("i", { style: { "--i": j } }))),
    el("div.nameplate", [name]),
    el("div.epithet", { text: intro.title }),
    el("div.copy", [introQuote(intro.line)]),
    el("div.flavor", [el("span", { text: "好きなフレーバー" }), el("strong", { text: flavor.main })]),
  ]);
  return el(`section.view.${scene}`, [el("h3", { text: tabs.find(t => t.dataset.scene === scene).textContent }), stage]);
}

function pause() {
  cancelAnimationFrame(frame);
  frame = 0;
  play.textContent = "再生";
}

function draw(ms) {
  for (const a of animations) a.currentTime = ms;
  seek.value = Math.round(1000 * ms / duration);
}

function jump(ms) {
  pause();
  delete play.dataset.done;
  draw(ms);
}

function run() {
  if (Number(seek.value) >= 1000 || play.dataset.done) jump(0);
  const start = performance.now() - duration * Number(seek.value) / 1000;
  play.textContent = "一時停止";
  function tick(now) {
    const time = Math.max(0, now - start);
    if (time >= duration) {
      // 退場まで通して見せた後、比較しやすいよう決め絵で止める。
      jump(duration * .60);
      play.dataset.done = "1";
      return;
    }
    draw(time);
    frame = requestAnimationFrame(tick);
  }
  frame = requestAnimationFrame(tick);
}

function choreograph(card, motion) {
  const $ = selector => card.querySelector(selector);
  const out = "cubic-bezier(.16,.85,.2,1)", soft = "cubic-bezier(.42,0,.2,1)";
  const move = (target, frames, ms, delay = 0, easing = out) => {
    const a = (typeof target === "string" ? $(target) : target).animate(frames, { duration: ms, delay, easing, fill: "both" });
    a.pause(); a.currentTime = 0;
    animations.push(a);
  };
  const appear = (target, from, ms, delay, ease) => move(target, [
    { opacity: 0, transform: from }, { opacity: 1, transform: "none" },
  ], ms, delay, ease);
  const { hold: base, out: exit } = MOTIONS[motion];
  const hold = base + (card.querySelectorAll(".vt-cv-phrase").length > 1 ? 400 : 0);
  duration = hold + exit;
  const a = card.classList.contains("a"), b = card.classList.contains("b");
  // 3案の時計は共通。退場の時刻まで再生し、同じ位置で止めて比べられる。
  move(card, [{ opacity: 0 }, { opacity: 1, offset: .04 }, { opacity: 1, offset: hold / duration }, { opacity: 0 }], duration, 0, "linear");
  if (a) {
    // 左から右に切り込む窓、人物、反対側からの名前。白い紙面は斜めに抜ける。
    move(".illustration", [
      { clipPath: "polygon(0 37%,0 37%,0 38%,0 38%)" },
      { clipPath: "polygon(0 35%,100% 22%,100% 36%,0 49%)", offset: .33 },
      { clipPath: "polygon(0 0,100% 0,100% 100%,0 100%)" },
    ], 440, 0, soft);
    move(".figure", [{ transform: "translateX(-22%) scale(1.32)" }, { transform: "translateX(1.5%) scale(.985)", offset: .76 }, { transform: "none" }], 460, 35);
    move(".backdrop", [{ transform: "translateX(8%) scale(1.2)" }, { transform: "scale(1.02)" }], hold);
    appear(".nameplate", "translateX(110%)", 340, 255);
    appear(".epithet", "translateX(-90%)", 295, 350);
    card.querySelectorAll(".details i").forEach((line, i) => move(line, [
      { transform: "translateX(-120%)" }, { transform: "translateX(135%)" },
    ], 360, 60 + 34 * i, soft));
    move(card, [{ clipPath: "inset(0)" }, { clipPath: "inset(0 0 0 100%)" }], exit, hold, soft);
  } else if (b) {
    // 背景と人物分離。金の枠の内側からゆっくり浮かび、文字の間が詰まる。
    move(".illustration", [{ opacity: 0 }, { opacity: 1 }], 570, 0, soft);
    move(".figure", [{ transform: "translateY(3%) scale(.95)", opacity: 0 }, { transform: "none", opacity: 1 }], 880, 70);
    move(".backdrop", [{ transform: "scale(1.14)" }, { transform: "scale(1.01)" }], duration, 0, "linear");
    move(".nameplate", [{ opacity: 0, filter: "blur(5px)" }, { opacity: 1, filter: "blur(0px)" }], 560, 320);
    move("h2", [{ letterSpacing: ".17em" }, { letterSpacing: ".03em" }], 900, 320);
    appear(".epithet", "translateY(25%)", 460, 350);
    move(".details", [{ clipPath: "inset(50% 0)" }, { clipPath: "inset(0)" }], 680, 35, soft);
    card.querySelectorAll(".details i").forEach((star, i) => move(star, [
      { scale: 0, translate: "0 22px", opacity: 0 }, { scale: 1, opacity: 1, offset: .38 }, { scale: .22, translate: "0 -46px", opacity: 0 },
    ], 1650, i * 240 + 250, "ease-in-out"));
  } else {
    // 有色の紙、人物の切り抜き、縦の名前札、肩書の順に貼る。
    move(".illustration", [{ transform: "translateY(-75%)" }, { transform: "none" }], 360, 0, soft);
    move(".figure", [{ transform: "translateY(90%) rotate(12deg)" }, { transform: "translateY(-2%) rotate(-2deg)", offset: .76 }, { transform: "none" }], 450, 80);
    move(".nameplate", [{ transform: "translateY(-130%)" }, { transform: "translateY(3%)", offset: .8 }, { transform: "none" }], 400, 195);
    move(".epithet", [{ opacity: 0, scale: 1.9 }, { opacity: 1, scale: .94, offset: .8 }, { scale: 1 }], 230, 470);
    card.querySelectorAll(".details i").forEach((star, i) => appear(star, "scale(0) rotate(-90deg)", 260, 350 + i * 55));
    move(card, [{ clipPath: "inset(0)" }, { clipPath: "inset(100% 0 0)" }], exit, hold, soft);
  }
  appear(".copy", "translateY(14%)", b ? 550 : 300, b ? 650 : 540);
  appear(".flavor", "translateY(9%)", 330, b ? 840 : 715);
}

async function show() {
  const ticket = ++generation;
  pause();
  gallery.replaceChildren();
  animations.forEach(a => a.cancel());
  animations = [];
  play.disabled = replay.disabled = seek.disabled = true;
  const id = person.value;
  const intro = characters.find(c => c.id === id).intro_cutin;
  const art = graphicIntro(id, "vertical-poster");
  const choices = single.matches ? [gallery.dataset.active] : ["a", "b", "c"];
  const views = choices.map(key => render(key, { id, intro, art, palette: manifest.introArt[id] }));
  status.textContent = "読み込み中…";
  try {
    await Promise.all(views.flatMap(view => [...view.querySelectorAll("img")].map(img => img.decode())));
    if (ticket !== generation) return;
    gallery.replaceChildren(...views);
    gallery.style.visibility = "hidden";
    await document.fonts.ready;
    if (ticket !== generation) return;
    status.textContent = "";
    for (const view of views) choreograph(view.querySelector(".card"), motionOf(intro));
    play.disabled = replay.disabled = seek.disabled = false;
    jump(reduced.matches ? duration * .6 : 0);
    gallery.style.visibility = "visible";
    if (!reduced.matches) run();
  } catch (err) {
    if (ticket === generation) status.textContent = "素材を読み込めませんでした。別の人物を選ぶか、もう一度開いてください。";
    console.error(err);
  }
}

const json = url => fetch(url).then(r => r.json());
const [characters, manifest] = await Promise.all([json("../data/characters.json"), json("data/manifest.json")]).catch(error => {
  status.textContent = "人物データを読み込めませんでした。ページを開き直してください。";
  throw error;
});
for (const id of cast) {
  const intro = characters.find(c => c.id === id).intro_cutin;
  person.add(new Option(plainName(intro.display_name), id));
}
person.onchange = show;
tabs.forEach(t => t.onclick = () => {
  gallery.dataset.active = t.dataset.scene;
  tabs.forEach(b => b.setAttribute("aria-pressed", String(b === t)));
  show();
});
play.onclick = () => frame ? pause() : run();
replay.onclick = () => { jump(0); run(); };
seek.oninput = () => jump(duration * Number(seek.value) / 1000);
single.addEventListener("change", show);
reduced.addEventListener("change", show);
show();
