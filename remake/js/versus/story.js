import { isInterrupted, watchGameVisibility } from "../core/rotate-guard.js";
// 水煙VSの会話の画面。台本は script.js、その回のゲストの掛け合いは guests.js。
import { DB, faceFrame, faceIconUrl, realName, portraitInfo, preload } from "../core/data.js";
import { el } from "../core/util.js";
import { loadVnFonts } from "../core/vn-fonts.js";
import { createFrame, icon } from "../looks/vertical/frame.js";
import { accentOf } from "../looks/vertical/talk.js";
import { dialoguePages } from "../vn/layout.js";
import { formatHtml, visibleLength } from "../vn/text.js";
import { createTypedHtml } from "../vn/typed-html.js";
import { characterCrest } from "../vn/intro-graphic.js";
import { standingFrame } from "../core/standing-frames.js";
import { backdrop, mountBackdrop } from "./backdrop.js";
import { duelFaceUrl } from "./duel-face.js";
import { headAxis } from "./head-axis.js";
import { bgmLevel, setBgmLevel } from "./bgm.js";
import { guestPortrait, judgePortrait, selectionPortrait, visitorOf } from "./guests.js";
import { guestBookButton, rememberGuestLine } from "./story-guests.js";
import { FINAL, TRUE_FINAL, RIVALS, lossCount } from "./rules.js";
import { scenes, coach, shopIntro, winLines, lossLines, ending as epilogue, awakening } from "./script.js";

// 常連は席から呼び名・色・顔札を引き、立ち絵は直前の話者を残す。
const SEATS = { a: 0, b: 1, c: 2, all: 0 };
const APPRENTICE = "シーシャ屋の見習い";

/** 名前の札に出すもの。note＝名前に添える一言（常連はその人らしさ、名前のある人は、はじめやこの店とのつながり）。 */
function speakerOf(rival, speaker, face) {
  if (speaker === "walkIn") return { name: "一見さん", note: "", tint: accentOf("hajime") };
  const regular = rival.judges[SEATS[speaker]];
  if (regular) {
    const everyone = speaker === "all";
    const shopNote = !everyone && regular.alias && regular.alias !== regular.name;
    return { name: everyone ? "常連三人" : regular.name, note: shopNote ? `（${regular.alias}）` : "", always: true,
      tint: regular.color, icon: judgePortrait(regular) };
  }
  const guests = rival.visitors ?? (rival.visitor ? [rival.visitor] : []);
  const visitor = guests.find(guest => guest.id === speaker);
  const person = visitor ?? [rival, ...rival.judges].find(({ id }) => id === speaker);
  // VSでは本編の面識にかかわらず店での呼び名を使う。腹話術の間は相棒が話す。
  const { name, who } = face === "ventriloquism" && person?.puppet || person || {};
  return { name: name ?? realName(speaker), note: who ?? (speaker === "hajime" ? APPRENTICE : ""), always: visitor,
    tint: accentOf(speaker), icon: speaker === TRUE_FINAL.id ? duelFaceUrl(speaker) : faceIconUrl(speaker) };
}

// 登場演出の間に初めの一枚を用意し、デコードした要素をそのまま本番に使う。
let opening;
export async function prepareIntro(rival, first = false) {
  const lines = shopIntro(rival.id, first, shortMode());
  const [speaker, , face] = lines[0];
  const bg = backdrop(rival);
  const pose = actor(speaker, face);
  opening = { id: rival.id, bg, pose, lines };
  // 演出を飛ばした場合も通信不良で画面を止めず、届いた絵から表示する。
  let timer;
  await Promise.race([
    Promise.allSettled([bg.decode?.(), pose.decode?.(), loadVnFonts()]),
    new Promise(resolve => { timer = setTimeout(resolve, 1800); }),
  ]).finally(() => clearTimeout(timer));
}

const withGuest = (rival, lines, part) =>
  lines.flatMap(line => line[0] === "guest" ? (rival.visitors ?? [rival.visitor]).flatMap(guest => guest?.[part] ?? []) : [line]);

const shortMode = () => document.documentElement.hasAttribute("data-vs-quick");
const openingLines = (lines, brief) => shortMode() ? brief.map(index => lines[index]) : lines;

export function intro(rival) {
  const ready = opening?.id === rival.id ? opening : null;
  opening = null;
  // 勝敗はまだ決まっていない。どちらも最初の表情だけを本編の先読み列に渡す。
  const { win, briefWin, loss } = scenes[rival.id];
  const lines = ready?.lines ?? shopIntro(rival.id, false, shortMode());
  const victory = shortMode() && briefWin ? briefWin : win[0];
  preload(rival.id === TRUE_FINAL.id
    ? ["lose", "win"].map(pose => selectionPortrait(rival.id, pose))
    : [victory, loss[0]].map(([id, , face]) => actorSource(portraitInfo(id, face))), 0);
  return play(rival, withGuest(rival, lines, "talk"), { back: "相手選択へ", leap: "バトルへ", introduce: true, ready });
}

/** 初めての勝負で、水入れを教わる前に。店の会話を飛ばしても、誰が教えるのかは必ず分かるようにする。 */
export const meetCoach = rival => play(rival, openingLines(coach.hello, coach.brief), { back: "機材選択へ", leap: "水入れへ", debut: true });

export const beforeVote = rival => play(rival, coach.vote, { leap: "投票へ" });

export function outro(rival, outcome) {
  const { won, first } = outcome;
  const brief = won && shortMode();
  const dialogue = won ? winLines(rival.id, outcome, brief) : lossLines(rival.id, outcome);
  const script = rival.id === TRUE_FINAL.id ? dialogue.map(line =>
    line[0] === rival.id ? [rival.id, line[1], won ? "lose" : "win"] : line) : dialogue;
  if (brief) return play(rival, script, { leap: "結果へ", brief });
  const result = won ? "win" : outcome.failed ? "failed" : "loss";
  const lines = won ? withGuest(rival, script, "cheer") : script;
  return play(rival, first ? [...lines, ...coach[result]] : lines, { leap: "結果へ" });
}

/** 全員に勝った夜。leap＝とばした時に始まるもの。 */
export async function ending(progress, leap) {
  const { regulars, brief, lines, title, ...shop } = epilogue;
  const judges = [
    // 四店の常連が混ざるので、あだ名を名前にし、どの店の人かを添える。
    ...regulars.map(([id, seat]) => {
      const rival = RIVALS.find(row => row.id === id);
      const { alias, ...guest } = rival.judges[seat];
      return { ...guest, name: alias, alias: rival.name + "の店の常連" };
    }),
    // 他店を観戦した店主も、今夜のtonariではお客さん。スミさんは師匠の肩書きで迎える。
    FINAL.judges.find(guest => guest.id === "sumi"),
    ...[...RIVALS, FINAL].map(({ id, name }) => ({ id, name, who: "今夜は お客さん" })),
    ...RIVALS.flatMap(shop => visitorOf(shop.id)),
  ];
  const losses = Math.max(0, Math.round(lossCount(progress))); // 壊れた記録でも、会話に端数や負の数を出さない
  // 店に来るのは四店の店主と博士。試作機の分まで博士を二度映さない。
  const script = lines(losses, progress.defeated.filter(id => id !== TRUE_FINAL.id));
  const read = await play({ ...shop, judges }, openingLines(script, brief), { leap, title, introduce: true });
  // とばした時と「会話を短く」の時は、研究所の幕後も一緒に省く。
  if (!read || shortMode()) return;
  const { title: later, lines: words, ...lab } = awakening;
  await play({ ...lab, judges: [FINAL] }, words, { leap, title: later });
}

// はじめの視線。店の中を見渡して、一人ずつ目が合う。台本では、表情の場所に見る順の id を並べる。
const GAZE_MS = 1100;
const gaze = (rival, ids) => el("div.vs-gaze", { style: { "--beat": GAZE_MS + "ms" } }, [
  backdrop(rival),
  ...ids.map((id, seat) => {
    const person = actor(id, "smile");
    person.style.setProperty("--seat", seat);
    return person;
  }),
]);

// 会話の配置は standingFrame が参照する元絵のまま、先読みと表示で同じ差分を引く。
const actorSource = info => selectionPortrait(info.folder, info.face) ?? guestPortrait(info.folder, info.face) ?? info.src;

// 通常立ち絵の頭頂（portrait_metrics.json の原画1200px）と靴底（ドット絵750px）。
// 帽子・角・跳ね毛は身長に含めない。表情が変わっても拡大率は固定。
const standingLimits = {
  naru: [63, 712], ageha: [224, 734],
  adam: [64, 711], minto: [84, 712], dr_charcoal: [77, 712],
};
function standingSize(id, src) {
  const cm = DB.characters[id]?.height_cm;
  if (!cm || !Object.hasOwn(standingLimits, id) || !src.startsWith("img/ui/versus/dot/")) return null;
  const [crown, shoe] = standingLimits[id];
  const foot = shoe / 750;
  // はじめの従来の頭頂〜靴底を基準にし、CSS の scale(1.03) と原点 32% を含めて足元をそろえる。
  const height = 115.2 * (cm / 172) / (foot - crown / 1200);
  return { height, top: 140.5 - height * (foot + .03 * (foot - .32)) };
}

function actor(speaker, face) {
  // はじめの視点で進める。自分やお客さんの台詞では、直前の相手を画面に残す。
  if (speaker === "hajime" || speaker === "walkIn" || speaker in SEATS) return null;
  if (speaker === TRUE_FINAL.id) {
    const src = selectionPortrait(speaker, face);
    const pose = el("img.vt-actor", { src, alt: "", dataset: { id: speaker, face } });
    if (src !== selectionPortrait(speaker)) pose.addEventListener("error", () => {
      delete pose.dataset.face;
      pose.src = selectionPortrait(speaker);
    }, { once: true });
    return pose;
  }
  const info = portraitInfo(speaker, face);
  const src = actorSource(info);
  const pose = el("img.vt-actor", { src, alt: "", dataset: { id: speaker } });
  if (src !== info.src) pose.addEventListener("error", () => { pose.src = info.src; }, { once: true });
  const size = standingSize(speaker, src);
  if (size) {
    pose.style.height = size.height + "%";
    pose.style.top = size.top + "%";
  } else if (speaker !== "pakki") {
    const height = 118 * (1 + (info.scale - 1) * .6) / info.h;
    pose.style.height = height + "%";
    pose.style.top = 138 - height * (1 - info.b) + "%";
  }
  const measured = standingFrame(info, info.src);
  if (measured) {
    const axis = measured.x / 896 * 100;
    pose.style.setProperty("--axis", -axis + "%");
    // VSは猫も顔の寄り。寝姿のまま床に置く本編と異なり、閉じ目を通常の目線にそろえる。
    const shiftY = speaker === "tetsuko" && info.face === "sleep"
      ? ((faceFrame(info.folder, info.style)?.eye?.[1] ?? measured.y) - measured.y) * 1.03
      : measured.shiftY;
    const neutral = size && standingFrame({ ...info, face: "normal" }, info.src);
    pose.style.setProperty("--eye-shift", (shiftY - (neutral?.shiftY ?? 0)) / 1200 * 100 + "%");
    pose.style.transformOrigin = axis + "% 32%";
  } else if (speaker !== "pakki") {
    const frame = faceFrame(info.folder, info.style);
    pose.onload = () => pose.style.setProperty("--axis", -headAxis(pose, frame, info.ax) * 100 + "%");
  }
  return pose;
}

// 本編の設定や既読・セーブには触れず、LOGはこの店で読んだ行だけ。速度はページを閉じるまで保持。
const speed = { text: 1, auto: 1 };
const typedCount = start => 1 + Math.floor((performance.now() - start) / [46, 26, 12][speed.text]);

function setting(label, mark, values, current, change) {
  const row = el("div.vs-speeds", { role: "group", "aria-label": label });
  values.forEach((value, i) => row.append(el("button.vt-chip", {
    type: "button", text: value, "aria-pressed": String(current === i),
    onclick() {
      change(i);
      for (const button of row.children) button.setAttribute("aria-pressed", String(button === this));
    },
  })));
  return el("div.vs-speed-setting", [el("b", [el("i", { html: icon(mark) }), label]), row]);
}
const speedSetting = (label, key, mark, preview) =>
  setting(label, mark, ["ゆっくり", "ふつう", "はやい"], speed[key], i => { speed[key] = i; preview?.(); });

// 表示中のページだけで試す。未表示の文字の幅も残し、途中で改行位置やボタンが動かないようにする。
function speedSample(line) {
  const shown = el("span", line);
  const rest = el("span", { style: { visibility: "hidden" } });
  let animation;
  const stop = () => cancelAnimationFrame(animation);
  function preview() {
    stop();
    const start = performance.now();
    function tick() {
      const n = typedCount(start);
      shown.textContent = line.slice(0, n);
      rest.textContent = line.slice(n);
      if (n < line.length) animation = requestAnimationFrame(tick);
    }
    tick();
  }
  const button = el("button.vs-sample", { type: "button", onclick: preview, "aria-label": "試し読み　" + line }, [
    el("b", [el("i", { html: icon("auto") }), "試し読み"]), el("span", [shown, rest]),
  ]);
  return { button, preview, stop };
}

// ログでも発言時と同じ顔を使う。
function logLine({ name, note, line, icon, tint }, share) {
  return el(share ? "button.vs-log-line" : "p.vs-log-line", { onclick: share, style: { "--speaker": tint } }, [
    el("span.vs-log-face", { "aria-hidden": "true" }, [
      icon && el("img", { src: icon, alt: "", onerror: e => e.currentTarget.remove() }),
    ]),
    el("span.vs-log-name", [el("b", name), note && el("small", note)]), line,
  ]);
}

// 境目の線や顔の端だけが覗く発言は、表示範囲に含めない。
function visibleRange(rows, lines) {
  const area = rows.getBoundingClientRect();
  const minimum = Math.min(parseFloat(getComputedStyle(rows).lineHeight), area.height / 3);
  const first = lines.findIndex(item => item.getBoundingClientRect().bottom > area.top + minimum) + 1;
  const last = lines.findLastIndex(item => item.getBoundingClientRect().top < area.bottom - minimum * 1.5) + 1;
  return (first === last ? first : first + "–" + last) + " / " + lines.length;
}

function showSheet(frame, log, resume, line, rival) {
  const title = log ? "会話ログ" : "会話の設定";
  const sample = log ? null : speedSample(line);
  const range = log && el("small.vs-log-range");
  const jump = log && el("button.vs-log-jump", { type: "button", hidden: true });
  const rows = el("div.vt-rows", log
    ? log.map(entry => logLine(entry))
    : [sample.button, speedSetting("文字速度", "text", "speed", sample.preview), speedSetting("AUTOの速度", "auto", "auto"),
      setting("音楽", "note", ["なし", "小さめ", "ふつう"], bgmLevel(), setBgmLevel)]);
  const sheet = el("dialog.vt-sheet", { "aria-label": title }, [
    el("header", [el("i", { html: icon(log ? "log" : "gear") }), el("span", [title, range]),
      el("button", { onclick: () => sheet.close() }, [el("i", { html: icon("close") }), "閉じる"]), jump]), rows,
  ]);
  if (log) {
    const book = guestBookButton(frame.root, rival, (shop, [id, line, face], share) => {
      const who = speakerOf(shop, id, face);
      return logLine({ ...who, note: "", line }, share && (() => share(who.name, line)));
    });
    if (book) sheet.append(book);
  }
  let observer;
  sheet.onclose = () => {
    sample?.stop();
    observer?.disconnect();
    sheet.remove();
    // 閉じた直後の Enter で同じ小窓を開き直さず、続きを読めるようにする。
    frame.buttonA.focus({ preventScroll: true });
    resume();
  };
  frame.root.append(sheet);
  sheet.showModal();
  if (sample && !matchMedia("(prefers-reduced-motion: reduce)").matches) sample.preview();
  if (log) {
    const lines = [...rows.children];
    let follow = true;
    const onScroll = () => {
      follow = rows.scrollHeight - rows.scrollTop - rows.clientHeight < 2;
      const earlier = rows.scrollTop > 1;
      sheet.toggleAttribute("data-earlier", earlier);
      jump.hidden = !earlier && follow;
      if (jump.hidden) {
        range.textContent = "";
        return;
      }
      const text = (earlier ? "↑ " : "") + visibleRange(rows, lines) + (follow ? "" : " ↓");
      if (range.textContent !== text) range.textContent = text;
      const action = follow ? "先頭へ" : "最新へ";
      if (jump.textContent !== action) jump.textContent = action;
    };
    jump.onclick = () => {
      rows.scrollTop = follow ? 0 : rows.scrollHeight;
      rows.focus({ preventScroll: true });
      onScroll();
    };
    // 末尾から丸ごと入る発言を数え、上端が顔と話者名から始まる高さにする。
    const fit = () => {
      const saved = rows.scrollTop;
      rows.style.maxHeight = "";
      let latest = rows.scrollHeight;
      if (rows.scrollHeight > rows.clientHeight) {
        const area = rows.getBoundingClientRect();
        const last = rows.lastElementChild.getBoundingClientRect();
        const bottom = last.bottom + parseFloat(getComputedStyle(rows).paddingBottom);
        const first = lines.find(line => bottom - line.getBoundingClientRect().top <= area.height);
        if (first) {
          rows.style.maxHeight = Math.ceil(bottom - first.getBoundingClientRect().top) + "px";
        } else {
          // 一人分でも収まらない長文は、名前から下へ読めるようにする。
          latest = rows.scrollTop + last.top - area.top;
        }
      }
      rows.scrollTop = follow ? latest : saved;
      const scrollable = rows.scrollHeight > rows.clientHeight;
      const needsFocus = scrollable && rows.tabIndex < 0;
      rows.tabIndex = scrollable ? 0 : -1;
      if (needsFocus) rows.focus({ preventScroll: true });
      onScroll();
    };
    fit();
    rows.onscroll = onScroll;
    if (typeof ResizeObserver !== "undefined") {
      observer = new ResizeObserver(fit);
      observer.observe(frame.root);
      // Xの上下バーや端末の安全域だけが変わると、外枠は同じ大きさでも絵の高さが変わる。
      observer.observe(frame.picture);
      observer.observe(sheet.firstElementChild);
      for (const line of lines) observer.observe(line);
    }
  }
}

// 早送りは一枚をこれだけ見せて次へ。誰が話しているかは分かり、一場面が3秒ほどで終わる。
const FAST_MS = 140;
const READ = "read"; // 最後の一枚まで進めて閉じた印
// 自動で進む二つは、補助ボタンの ID をそのまま状態に使う。同時には働かない。
const AUTO = "vn-auto", FAST = "vn-skip";
// 左のパッドと補助ボタンは同じ操作。並びも上・左・右・下で揃える。
const shortcuts = {
  up:    { id: "vn-log", label: "LOG", name: "会話ログ" },
  left:  { id: AUTO, label: "AUTO", name: "オート" },
  right: { id: FAST, label: "早送り", name: "早送り" },
  down:  { id: "vn-config", label: "設定", name: "会話の設定" },
};
const LEAP_ICON = '<svg class="vt-ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5v14l11-7z" fill="currentColor"/><path d="M18.5 5.5v13" stroke="currentColor" stroke-width="2.25" stroke-linecap="round"/></svg>';

/**
 * 会話を一場面。leap＝全部とばすボタンの行き先、introduce＝店主とはじめも、初めて話すときに肩書きを出す、
 * debut＝最初の立ち絵をゆっくり見せる、ready＝先に用意した一枚目、title＝幕が上がる前に暗い画面へ出す一行。
 * 最後まで読めば true、とばせば false。勝負前に back の行き先へ戻るときだけ null。
 */
async function play(rival, lines, { back, leap, introduce = false, debut = false, ready = null, brief = false, title = "" }) {
  // 立ち絵は少し先の台詞の分だけ用意する。全員ぶんを一度に頼むと、いま話す人の絵が後回しになる。
  const cast = [];
  function summon(last) {
    for (let n = cast.length; n <= last && n < lines.length; n++) {
      const [speaker, , face] = lines[n];
      cast.push(n === 0 && ready ? ready.pose : Array.isArray(face) ? gaze(rival, face) : actor(speaker, face));
    }
  }
  summon(3);
  const frame = createFrame({
    a: advance, tapPicture: advance, tapTelop: advance,
    chip, dir: dir => chip(shortcuts[dir].id),
  });
  const actors = el("div.vt-actors.vs-story-stage");
  const name = el("div.vt-name");
  const text = el("p.vt-text", { "aria-live": "polite" });
  const write = createTypedHtml(text);
  const next = el("i.vt-next", { "aria-hidden": "true" });
  const glass = el("div.vt-glass", [text]);
  const bg = ready?.bg || backdrop(rival);
  if (brief) {
    // 短縮時は一言だけ。送りと結果を兼ねるボタンを親指の位置に残す。
    frame.root.classList.add("vs-concession");
    frame.setPad({ a: { face: "ok", label: leap, text: leap } });
    frame.buttonA.parentElement.append(el("strong.sv-cleared", "撃破"));
  } else {
    frame.setHud("place", { place: rival.shop, sub: rival.sub });
    frame.setPad({ dirs: Object.keys(shortcuts), a: { face: "ok", label: "次へ", text: "次へ" } });
    frame.buttonA.append(next);
    for (const key of frame.dpad.children) {
      key.setAttribute("aria-label", key.getAttribute("aria-label") + "　" + shortcuts[key.dataset.dir].name);
    }
    // 試作機と夜の研究所は博士の紋、終幕のtonariはスミさんの紋。
    const owner = rival.id === TRUE_FINAL.id || rival.night ? FINAL.id : rival.id ?? "sumi";
    const crest = characterCrest(owner);
    if (crest) frame.ctrl.style.setProperty("--shop-crest", `url("${new URL(crest, document.baseURI)}")`);
  }
  frame.buttonA.classList.add("vs-story-next");
  frame.buttonA.autofocus = true;
  frame.picture.dataset.kind = "stage";
  mountBackdrop(frame, bg);
  frame.picture.append(actors);
  frame.telop.classList.add("vs-story-lines");
  frame.telop.append(name, glass);
  frame.root.hidden = false;
  frame.root.dataset.scene = "vn";
  // 絵のタップは台詞送りなので、とばすボタンは絵の外（外枠の直下）に置く。
  if (back) frame.root.append(el("button.sv-story-back", {
    type: "button", text: back, onclick: () => dialog.close("back"),
  }));
  if (!brief) frame.root.append(el("button.vt-chip.vs-story-leap", {
    type: "button", "aria-label": "会話をとばして" + leap, onclick: () => dialog.close(),
  }, [el("span", leap), el("i", { html: LEAP_ICON })]));
  const dusk = title && el("button.vs-dusk", { type: "button", text: title, onclick: lift });
  const dialog = el("dialog.vs-story", { "aria-label": rival.shop }, [frame.root, dusk]);
  const log = [], met = new Set();
  let i = -1, pages = [], pace = null, timer, typing, html, length;

  function setPace(value) {
    const touched = value ?? pace;
    pace = value;
    frame.setChips(Object.values(shortcuts).map(item => ({
      ...item, icon: "tri", on: item.id === AUTO || item.id === FAST ? item.id === pace : null,
    })), touched);
    for (const key of frame.dpad.children) {
      const { id } = shortcuts[key.dataset.dir];
      if (id === AUTO || id === FAST) key.setAttribute("aria-pressed", String(id === pace));
    }
  }
  function chip(id) {
    if (id === AUTO || id === FAST) {
      setPace(pace === id ? null : id);
      return pace === FAST && next.hidden ? complete() : schedule();
    }
    if (pace === FAST) setPace(null);
    complete();
    clearTimeout(timer);
    showSheet(frame, id === "vn-log" ? log : null, schedule, text.textContent, rival);
  }
  function schedule() {
    clearTimeout(timer);
    if (!pace || next.hidden || !dialog.open || isInterrupted() || frame.root.querySelector("dialog[open]")) return;
    timer = setTimeout(render, pace === FAST ? FAST_MS : (1050 + length * 40) * [1.5, 1, .6][speed.auto]);
  }
  function complete() {
    cancelAnimationFrame(typing);
    write(html, length);
    next.hidden = false;
    if (!pages.length && pace !== FAST) rememberGuestLine(rival, lines[i]);
    schedule();
  }
  // 幕が上がるまでは、どこを押しても「始める」だけにする。
  function lift() {
    if (!frame.root.inert) return;
    clearTimeout(timer);
    frame.root.inert = false;
    dusk.classList.add("lift");
    setTimeout(() => dusk.remove(), 600);
    frame.buttonA.focus({ preventScroll: true });
    render();
  }
  function advance() {
    if (frame.root.inert) return lift();
    const rushing = pace === FAST;
    if (pace) { setPace(null); clearTimeout(timer); }
    // 早送りを止めた一押しでは進めず、いま出ている台詞から読めるようにする。
    if (rushing) return;
    if (next.hidden) complete();
    else render();
  }
  function render() {
    if (!pages.length) {
      if (++i === lines.length) return dialog.close(READ);
      summon(i + 3);
      const [speaker, line, face, alias] = lines[i];
      const who = speakerOf(rival, speaker, face);
      if (alias) who.name = alias;
      const note = who.always || introduce && !met.has(who.name) ? who.note : "";
      met.add(who.name);
      const thought = line.startsWith("（");
      const regular = speaker in SEATS;
      const current = actors.lastElementChild;
      const incoming = cast[i];
      actors.classList.toggle("vs-offscreen-speaker", regular || speaker === "walkIn");
      if (!incoming) {
        current?.classList.add("hush");
      } else {
        // はじめの呼びかけには立ち絵がない。返事をしたところで初めて姿を見せる。
        if (debut && !current) incoming.classList.add("debut");
        const same = current?.dataset.id === speaker;
        if (same && pace !== FAST) incoming.classList.add("hop");
        if (same || pace === FAST) {
          current?.remove();
        } else if (current) {
          current.classList.add("leave");
          setTimeout(() => current.remove(), 450);
        }
        actors.append(incoming);
        frame.setAccent(who.tint);
      }
      name.classList.toggle("thought", thought);
      frame.telop.dataset.speaker = regular ? "regular" : speaker;
      frame.telop.style.setProperty("--acc", who.tint);
      const faces = speaker === "all" ? rival.judges.map(judgePortrait) : [who.icon];
      const badge = el("span.vs-speaker-faces", { "aria-hidden": "true" }, faces.filter(Boolean).map(src =>
        el("img", { src, alt: "", decoding: "async", onerror: event => event.currentTarget.remove() })));
      name.replaceChildren(badge, el("b", [thought && el("i", { html: icon("think") }), who.name]));
      if (note) name.append(el("small", note));
      glass.dataset.kind = thought ? "thought" : "say";
      log.push({ ...who, note, line });
      pages = dialoguePages(line, "", text);
    }
    html = formatHtml(pages.shift().text);
    length = visibleLength(html);
    next.hidden = true;
    if (pace === FAST || brief) return complete();
    const start = performance.now();
    const seen = lines[i][2];
    const watch = Array.isArray(seen) ? seen.length * GAZE_MS : 0; // 全員と目が合うまで、送りの印を出さない
    function tick() {
      const shown = typedCount(start);
      if (shown >= length && performance.now() - start >= watch) return complete();
      write(html, Math.min(shown, length));
      typing = requestAnimationFrame(tick);
    }
    tick();
  }

  if (!brief) setPace(null);
  // 戻る操作で未読の会話まで飛ばさない。ログ・設定は内側の dialog で閉じる。
  function stay(event) {
    event.preventDefault();
    if (pace) {
      clearTimeout(timer);
      setPace(null);
    }
  }
  dialog.oncancel = stay;
  dialog.onkeydown = event => {
    event.stopPropagation();
    if (event.key === "Escape" && !frame.root.querySelector("dialog[open]")) return stay(event);
    // 丸ボタンにフォーカス中は、押しっぱなしでもブラウザが click を繰り返す。
    if (event.repeat && event.key === "Enter") event.preventDefault();
    if (event.repeat || event.ctrlKey || event.metaKey || event.altKey || frame.root.querySelector("dialog[open]")) return;
    if (!brief && !frame.root.inert && event.key.startsWith("Arrow")) {
      const dir = event.key.slice(5).toLowerCase();
      if (Object.hasOwn(shortcuts, dir)) { event.preventDefault(); return chip(shortcuts[dir].id); }
    }
    const nextKey = ["Enter", " "].includes(event.key) && !event.target.closest("button");
    if (nextKey || event.key.toLowerCase() === "z") { event.preventDefault(); advance(); }
  };
  if (!ready) await loadVnFonts().catch(() => {});
  document.body.append(dialog);
  const stopWatching = watchGameVisibility(schedule);
  try {
    await new Promise(resolve => {
      dialog.onclose = resolve;
      dialog.showModal();
      if (!dusk) return render();
      frame.root.inert = true;
      dusk.focus({ preventScroll: true });
      timer = setTimeout(lift, 2200);
    });
  } finally {
    clearTimeout(timer);
    cancelAnimationFrame(typing);
    stopWatching();
    dialog.remove();
  }
  return dialog.returnValue === "back" ? null : dialog.returnValue === READ;
}
