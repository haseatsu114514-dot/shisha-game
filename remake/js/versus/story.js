// 水煙VSの短い掛け合い。話者、本文、表情の順。guestは各店のゲスト席、regularは別の味を待つ常連。
import { bgUrl, faceIconUrl, realName, portraitInfo, preload } from "../core/data.js";
import { el } from "../core/util.js";
import { loadVnFonts } from "../core/vn-fonts.js";
import { createFrame, icon } from "../looks/vertical/frame.js";
import { accentOf } from "../looks/vertical/talk.js";
import { dialoguePages } from "../vn/layout.js";
import { formatHtml, visibleLength } from "../vn/text.js";
import { createTypedHtml } from "../vn/typed-html.js";
import { bodyAxis } from "../looks/vertical/body-axis.js";
import { mobUrl } from "../../previews/portrait-stage/mob-art.mjs";

const scenes = {
  naru: {
    intro: [
      ["naru", "はじめ、勝負の前にサメちゃんの隣、ひと席空けてくれ", "smile"],
      ["samechan", "ん？　わしは一人じゃぞ？", "surprise"],
      ["naru", "右手の王様、こないだ尾びれぶつけてたろ"],
      ["samechan", "うむ。今日は存分に振れるな", "ventriloquism"],
      ["regular", "なるさん、私の好きな味も覚えてる？"],
      ["naru", "おう。いつもの甘いやつだろ？", "smile"],
      ["regular", "正解。……でも今日は、スーッとするのがいいな"],
      ["guest"],
    ],
    win: [
      ["naru", "……負けた。もう一口くれよ、どこで差がついた？", "surprise"],
      ["naru", "バニラ、持ってけ。フルーツに乗せたら、うまいぞ", "smile"],
    ],
    loss: [
      ["naru", "まだまだ。何度でも来いよ、また並べようぜ", "smile"],
      ["hajime", "（次は、俺の一台が選ばれるように）"],
    ],
  },
  ageha: {
    intro: [
      ["ageha", "ハジメっち！ 負けたほうがアイスおごりね！", "smile"],
      ["regular", "アイスいいなあ。いつものフルーツにのせたい"],
      ["ageha", "だって！ ハジメっち、ふたつね♪", "smile"],
      ["hajime", "もう俺が負けてる"],
      ["guest"],
      ["regular", "シーシャの味の話だよ？"],
    ],
    win: [
      ["ageha", "うそ、ハジメっちの勝ち？ ……うち、ちょっと悔しいかも", "sad"],
      ["ageha", "しろくまグミあげる！ パイナップル味だよ♪", "smile"],
      ["ageha", "次の店でも、びっくりさせてきてよ？", "smile"],
    ],
    loss: [
      ["ageha", "うちの勝ちー！ でもさ、途中までマジでやばかったよ？", "smile"],
      ["hajime", "（途中から、何があったんだ）"],
    ],
  },
  adam: {
    intro: [
      ["adam", "……来たな、はじめ。煙には、二種類ある", "serious"],
      ["hajime", "ダブルアップルと、それ以外ですよね"],
      ["adam", "先に言うな", "surprise"],
      ["guest"],
      ["regular", "じゃあ今日は、それ以外で。南国の果物とか……"],
      ["adam", "ダブルアップルだ", "intense"],
      ["regular", "いつものダブルアップル……南国はどこへ？"],
      ["adam", "……楽園の味だ", "smile"],
    ],
    win: [
      ["adam", "ダブルアップルが負けたのではない。俺が負けたのだ", "serious"],
      ["adam", "持っていけ。次はお前が、ダブルアップルを勝たせろ", "smile"],
    ],
    loss: [
      ["adam", "悪くない。だが、ダブルアップルが足りん", "serious"],
      ["hajime", "（そこが足りないのか……）"],
    ],
  },
  minto: {
    intro: [
      ["minto", "はじめくん、指名ありがとっ♡ 負ける準備はできた？", "wink"],
      ["regular", "涼しいのもいいが、今日は濃いのが吸いたいねえ"],
      ["minto", "じゃあ、ミント二倍にするね♡", "smile"],
      ["hiyori", "そんなに冷えたら、私、消えちゃうかも……", "sad"],
      ["minto", "ひよりさん、奥の席にあったかい紅茶、置いといたよ♡", "smile"],
      ["hiyori", "ミルクもお願い。……そっちは二倍で", "smile"],
      ["guest"],
      ["regular", "私の一台、ミントはいつもの量で頼むよ"],
    ],
    win: [
      ["minto", "えーっ、はじめくんの勝ち？ ……悔しいけど、おかわりしたい♡", "surprise"],
      ["minto", "ミント、あげる。みんとのこと、忘れないでね？", "wink"],
    ],
    loss: [
      ["minto", "みんとの勝ちっ♡ また指名してくれるよね？", "smile"],
      ["hajime", "（次は、勝って帰る）"],
    ],
  },
  dr_charcoal: {
    intro: [
      ["dr_charcoal", "やあ、逢縁くん。四人ぶんの勝負、全部見せてもらったよ", "smile"],
      ["naru", "俺らも見に来たぜ。票は、甘くねえからな", "serious"],
      ["ageha", "うちのときの味、覚えてるよね？", "smile"],
      ["minto", "みんとが先でしょ♡", "wink"],
      ["adam", "ダブルアップルだ", "intense"],
      ["hajime", "（……四人とも、言いたい放題だな）"],
      ["dr_charcoal", "ちなみに、その道具。それ作ったの、俺だもん"],
    ],
    win: [
      ["dr_charcoal", "私の負けだ。いい熱だったよ、逢縁くん", "smile"],
      ["dr_charcoal", "今の一台、もう一度最初から測らせてくれないか", "serious"],
      ["hajime", "今日はもう、閉店です"],
    ],
    loss: [
      ["dr_charcoal", "惜しい。あと少しで、いい記録が取れたのに", "serious"],
      ["hajime", "（記録じゃなくて、勝ちに来たんだ）"],
    ],
  },
};

// 登場演出の間に初めの一枚を用意し、デコードした要素をそのまま本番に使う。
let opening;
const backdrop = rival => el("img.vt-bgimg", { src: bgUrl(rival.bg), alt: "" });
export async function prepareIntro(rival) {
  const [speaker, , face] = scenes[rival.id].intro[0];
  const bg = backdrop(rival);
  const pose = actor(speaker, face, rival);
  opening = { id: rival.id, bg, pose };
  // 演出を飛ばした場合も通信不良で画面を止めず、届いた絵から表示する。
  let timer;
  await Promise.race([
    Promise.allSettled([bg.decode?.(), pose.decode?.(), loadVnFonts()]),
    new Promise(resolve => { timer = setTimeout(resolve, 1800); }),
  ]).finally(() => clearTimeout(timer));
}

export function intro(rival, { first }) {
  const lines = scenes[rival.id].intro.map(line => {
    if (line[0] !== "guest") return line;
    const guest = rival.judges[1];
    return [guest.id, guest.intro, guest.face];
  });
  if (first) lines.push(
    ["pakki", "はじめての勝負ですねッ！ 作り方は、ボクが教えますよ〜♪", "smile"],
    ["pakki", "水入れから吸い出しまで、一緒にやりましょうッ！", "excited"],
  );
  const ready = opening?.id === rival.id ? opening : null;
  opening = null;
  // 勝敗はまだ決まっていない。どちらも最初の表情だけを本編の先読み列に渡す。
  const { win, loss } = scenes[rival.id];
  preload([win[0], loss[0]].map(([id, , face]) => portraitInfo(id, face).src), 0);
  return play(rival, lines, ready);
}

export function beforeVote(rival) {
  return play(rival, [
    ["pakki", "できあがりですッ！ いよいよ審査員の投票ですよ〜♪", "smile"],
    ["pakki", "票が多いほうの勝ちですッ！", "excited"],
  ]);
}

export function outro(rival, { won, first }) {
  const lines = scenes[rival.id][won ? "win" : "loss"].slice();
  if (first && won) lines.push(["pakki", "勝ちましたッ！ もらった味は、次の店で使えますよ〜♪", "excited"]);
  if (first && !won) lines.push(
    ["pakki", "負けちゃいましたね〜♪ でも、経験値は入ってますッ！", "smile"],
    ["pakki", "次は、少し楽になりますよ。もう一回いきますかッ！", "excited"],
  );
  return play(rival, lines);
}

// 博士の結果画面でだけ読み込む。カードをタイトルから開き直しても再生しない。
export function prepareChristmas() {
  const bg = el("img.vt-bgimg.vs-christmas", { src: "img/ui/versus/christmas.webp", alt: "" });
  const loaded = bg.decode().then(() => true, () => false);
  return async () => {
    // おまけの通信失敗で記念カードに進めなくなるのを防ぐ。
    let timer;
    const ready = await Promise.race([
      loaded, new Promise(resolve => { timer = setTimeout(resolve, 1500, false); }),
    ]).finally(() => clearTimeout(timer));
    if (!ready) return;
    return play({ shop: "EDEN　クリスマスの夜" }, [
      ["adam", "待たせたな。メリークリスマスだ、はじめ"],
      // 年齢の注意がスキップで切り離されないように、同じコマで返す。
      ["adam", "良い子にも悪い子にも、ダブルアップルだ", null, "ここ、二十歳からの店ですよ"],
      ["adam", "大人も、誰かの子だ"],
    ], { bg, still: true });
  };
}

// 日常の会話と同じ立ち位置（vertical/talk.js）。足元を画面高の138%、身長を118%基準にする。
function actor(speaker, face, rival) {
  // はじめの視点で進める。自分の台詞では直前の相手を画面に残す。
  if (speaker === "hajime") return null;
  if (speaker === "regular") return el("img.vt-actor.vs-regular", { src: mobUrl(rival.judges[2].idle), alt: "" });
  const info = portraitInfo(speaker, face);
  const pose = el("img.vt-actor", { src: info.src, alt: "", dataset: { id: speaker } });
  if (speaker !== "pakki") {
    const height = 118 * (1 + (info.scale - 1) * .6) / info.h;
    pose.style.height = height + "%";
    pose.style.top = 138 - height * (1 - info.b) + "%";
    pose.onload = () => pose.style.setProperty("--axis", -bodyAxis(pose, info.ax) * 100 + "%");
  }
  return pose;
}

// 本編の設定や既読・セーブには触れず、LOGはこの店で読んだ行だけ。速度はページを閉じるまで保持。
const speed = { text: 1, auto: 1 };
const typedCount = start => 1 + Math.floor((performance.now() - start) / [46, 26, 12][speed.text]);

function speedSetting(label, key, preview) {
  const row = el("div.vs-speeds", { role: "group", "aria-label": label });
  ["ゆっくり", "ふつう", "はやい"].forEach((value, i) => row.append(el("button.vt-chip", {
    type: "button", text: value, "aria-pressed": String(speed[key] === i),
    onclick() {
      speed[key] = i;
      for (const button of row.children) button.setAttribute("aria-pressed", String(button === this));
      preview?.();
    },
  })));
  return el("div.vs-speed-setting", [
    el("b", [el("i", { html: icon(key === "text" ? "speed" : "auto") }), label]), row,
  ]);
}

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

// 札を開いたときだけ顔を読む。常連は会話と同じシルエットを使う。
function logLine({ name, line, speaker, silhouette }) {
  const src = silhouette || faceIconUrl(speaker);
  const tint = silhouette ? "var(--ui)" : accentOf(speaker);
  return el("p.vs-log-line", { style: { "--speaker": tint } }, [
    el("span.vs-log-face", { "aria-hidden": "true" }, [
      src && el(silhouette ? "img.vs-regular" : "img", { src, alt: "", onerror: e => e.currentTarget.remove() }),
    ]),
    el("b", name), line,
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

function showSheet(frame, log, resume, line) {
  const title = log ? "会話ログ" : "会話の設定";
  const sample = log ? null : speedSample(line);
  const range = log && el("small.vs-log-range");
  const jump = log && el("button.vs-log-jump", { type: "button", hidden: true });
  const rows = el("div.vt-rows", log
    ? log.map(logLine)
    : [sample.button, speedSetting("文字速度", "text", sample.preview), speedSetting("AUTOの速度", "auto")]);
  const sheet = el("dialog.vt-sheet", { "aria-label": title }, [
    el("header", [el("i", { html: icon(log ? "log" : "gear") }), el("span", [title, range]),
      el("button", { onclick: () => sheet.close() }, [el("i", { html: icon("close") }), "閉じる"]), jump]), rows,
  ]);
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

async function play(rival, lines, ready) {
  const cast = ready?.still ? [] :
    lines.map(([speaker, , face], i) => i === 0 && ready ? ready.pose : actor(speaker, face, rival));
  const frame = createFrame({ a: advance, tapPicture: advance, tapTelop: advance, chip });
  const actors = el("div.vt-actors.vs-story-stage");
  const name = el("div.vt-name");
  const text = el("p.vt-text", { "aria-live": "polite" });
  const write = createTypedHtml(text);
  const reply = el("div.vs-story-reply");
  const next = el("i.vt-next", { "aria-hidden": "true" });
  const glass = el("div.vt-glass", [text, reply, next]);
  const bg = ready?.bg || backdrop(rival);
  frame.setAmbient(bg.src);
  frame.setHud("place", { place: rival.shop });
  frame.setPad({ a: { face: "next" } });
  frame.buttonA.classList.add("vs-story-next");
  frame.buttonA.autofocus = true;
  frame.picture.dataset.kind = "stage";
  frame.picture.append(bg);
  if (ready?.still) frame.setAccent(accentOf(lines[0][0]));
  frame.picture.append(actors);
  frame.telop.classList.add("vs-story-lines");
  frame.telop.append(name, glass);
  frame.root.hidden = false;
  frame.root.dataset.scene = "vn";
  const dialog = el("dialog.vs-story", { "aria-label": rival.shop }, [frame.root]);
  const log = [];
  let i = -1, pages = [], auto = false, timer, typing, html, length;

  function controls() {
    frame.setChips([
      { id: "vn-log", icon: "log", label: "LOG" },
      { id: "vn-auto", icon: "auto", label: "AUTO", on: auto },
      { id: "vn-skip", icon: "skip", label: "SKIP" },
      { id: "vn-config", icon: "gear", label: "設定" },
    ], "vn-auto");
    frame.chips.querySelector('[data-id="vn-skip"]').classList.add("vs-story-skip");
  }
  function chip(id) {
    if (id === "vn-skip") return dialog.close();
    if (id === "vn-auto") {
      auto = !auto;
      controls();
      return schedule();
    }
    complete();
    clearTimeout(timer);
    showSheet(frame, id === "vn-log" ? log : null, schedule, text.textContent);
  }
  function schedule() {
    clearTimeout(timer);
    if (auto && !next.hidden) timer = setTimeout(render, (1050 + length * 40) * [1.5, 1, .6][speed.auto]);
  }
  function complete() {
    cancelAnimationFrame(typing);
    write(html, length);
    next.hidden = false;
    schedule();
  }
  function advance() {
    if (auto) { auto = false; controls(); clearTimeout(timer); }
    if (next.hidden) complete();
    else render();
  }
  function render() {
    if (!pages.length) {
      if (++i === lines.length) return dialog.close();
      const [speaker, line, face, answer] = lines[i];
      // VSでは本編の面識にかかわらず店での呼び名を使う。腹話術の間は王様が話す。
      const label = speaker === "regular" ? rival.judges[2].name
        : speaker === "samechan" && face === "ventriloquism" ? "コロちゃん" : realName(speaker);
      const thought = line.startsWith("（");
      const current = actors.lastElementChild;
      const incoming = cast[i];
      if (!incoming) {
        current?.classList.add("hush");
      } else {
        if (current?.dataset.id === speaker) {
          incoming.classList.add("hop");
          current.remove();
        } else if (current) {
          current.classList.add("leave");
          setTimeout(() => current.remove(), 450);
        }
        actors.append(incoming);
        frame.setAccent(speaker === "regular" ? "var(--ui)" : accentOf(speaker));
      }
      name.classList.toggle("thought", thought);
      name.innerHTML = thought ? icon("think") : "";
      name.append(el("b", label));
      glass.dataset.kind = thought ? "thought" : "say";
      log.push({ name: label, line, speaker, silhouette: speaker === "regular" ? incoming?.src : null });
      reply.replaceChildren();
      if (answer) {
        reply.append(el("b", "はじめ"), answer);
        log.push({ name: "はじめ", line: answer, speaker: "hajime" });
      }
      pages = dialoguePages(line, "", text);
    }
    html = formatHtml(pages.shift().text);
    length = visibleLength(html);
    next.hidden = true;
    const start = performance.now();
    function tick() {
      const shown = typedCount(start);
      if (shown >= length) return complete();
      write(html, shown);
      typing = requestAnimationFrame(tick);
    }
    tick();
  }

  controls();
  dialog.onkeydown = event => {
    event.stopPropagation();
    // 丸ボタンにフォーカス中は、押しっぱなしでもブラウザが click を繰り返す。
    if (event.repeat && event.key === "Enter") event.preventDefault();
    if (event.repeat || event.ctrlKey || event.metaKey || event.altKey || frame.root.querySelector("dialog[open]")) return;
    const nextKey = ["Enter", " "].includes(event.key) && !event.target.closest("button");
    if (nextKey || event.key.toLowerCase() === "z") { event.preventDefault(); advance(); }
  };
  if (!ready) await loadVnFonts().catch(() => {});
  document.body.append(dialog);
  try {
    await new Promise(resolve => {
      dialog.onclose = resolve;
      dialog.showModal();
      render();
    });
  } finally {
    clearTimeout(timer);
    cancelAnimationFrame(typing);
    dialog.remove();
  }
}
