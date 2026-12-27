// 対戦モードはタイトルから独立して出入りする。攻略の進行、経験値、時計には触れない。
import { el } from "../core/util.js";
import { CRAFT_GRADES } from "../craft/rank-hud.js";
import { state } from "../core/state.js";
import { bgUrl, faceIconUrl } from "../core/data.js";
import { characterCrest } from "../vn/intro-graphic.js";
import { FINAL, RIVALS, FLAVORS, stats } from "./rules.js";
import { castArt, castName, fighterArt } from "./cast.js";
import { judgeEntries, openJudgeSheet } from "./judges.js";
import { createJudgeData } from "./judge-data.js";
import { rivalTools } from "./duel-tools.js";
import { chooseEquipment } from "./equipment.js";
import { runVersusCraft } from "./craft.js";
import { GENRES } from "../core/flavor-genres.js";
import { compareEntries, makeCpuEntry, flavorEdge, MAX_FLAVOR_EDGE, SPECIALTIES } from "./duel-rules.js";
import { nextSeries, scoreSeries, seriesWinner, startingSeries } from "./duel-series.js";
import { matchScore, roundLabel, showDuelResult } from "./duel-result.js";
import { drawSeat, withSeat } from "./duel-panel.js";
import { createStamps } from "./duel-stamps.js";
import { openRoom, savedRoom, validCode } from "./duel-room.js";

const names = { hajime: "はじめ", ...Object.fromEntries([...RIVALS, FINAL].map(r => [r.id, r.name])) };
const readyCaption = `1戦勝負　葉${Object.keys(FLAVORS).length}種と機材3組は共通。`;
const skills = { easy: "やさしい", normal: "ふつう", hard: "強い" };
const stages = { water: "水入れ", mix: "配合", pack: "詰め", holes: "穴あけ", heat: "炭焼き", timer: "蒸らし", steam: "雑念回避", pull: "吸い出し" };
const parts = Object.keys(stages);
const errors = {
  expired: "部屋が閉じました。新しい合言葉で遊べます。", forbidden: "この席には戻れません。",
  full: "この部屋は満席です。", invalid: "名前と合言葉を確認してください。",
  busy: "ただいま満室です。少し待ってからお試しください。", phase: "部屋の状況を確認しています。",
  network: "対戦サーバーに接続できません。通信を確認してください。",
};
const key = "suien_versus_player_v1";
const shopOf = id => RIVALS.find(r => r.id === id);
const roomShop = state => withSeat(shopOf(state.shop), state.seat);
const button = (cls, text, onclick) => el("button." + cls, { type: "button", text, onclick });
const focusOn = node => node.focus({ preventScroll: true });
const validName = name => name && [...name].length <= 10 && !/[<>\p{Control}\p{Bidi_Control}\p{Surrogate}\p{Zl}\p{Zp}]/u.test(name)
  && /[^\p{White_Space}\p{Default_Ignorable_Code_Point}]/u.test(name);

function profile() {
  try {
    const data = JSON.parse(localStorage.getItem(key));
    if (typeof data?.name === "string" && validName(data.name) && Object.hasOwn(names, data.character)) return data;
  } catch { /* 保存不可でもこの一戦は遊べる */ }
  return { name: "プレイヤー", character: "hajime" };
}

function nameTag(p) {
  return el("span.vd-tag", [el("b", { dir: "auto", class: p && [...p.name].length > 7 && "long", text: p?.name ?? "待機中" }),
    p && p.name !== names[p.character] && el("small", names[p.character])]);
}

// 選手の得手不得手は、配合棚と同じ印で両席に示す。来店客の好みは別。
function tasteMarks(id) {
  const tastes = SPECIALTIES[id];
  const traits = tastes ? tastes.map((key, i) => {
    const { icon, color, name } = GENRES[key];
    return el("i", { style: { "--ink": color }, title: name + (i ? "が苦手" : "が得意") }, [
      el("span", { "aria-hidden": "true", html: `<svg viewBox="0 0 24 24">${icon}</svg>` }),
      el("span", name), el("strong", { "aria-label": i ? "苦手" : "得意" }, i ? "▼" : "▲"),
    ]);
  }) : "バランス型";
  const label = tastes ? GENRES[tastes[0]].label + "が得意、" + GENRES[tastes[1]].label + "が苦手" : traits;
  return el("span.vd-traits", { role: "img", "aria-label": label }, traits);
}

function styleTag(id) {
  return el("span.vd-style", [el("b", names[id]), tasteMarks(id)]);
}

// 審査員が好む系統はハート、作り手の得意・苦手は選手選択と同じ矢印。
function makerTag(id, seat) {
  const marks = tasteMarks(id);
  const side = seat == null ? "" : (seat + 1) + "P";
  return el("span.vd-maker", { role: "img", "aria-label": side + names[id] + "　" + marks.getAttribute("aria-label") }, [
    side && el("strong", { dataset: { side: seat } }, side),
    side && el("img", { src: faceIconUrl(id), alt: "" }),
    el("b", names[id]), marks,
  ]);
}

// 選手を選んだ時点で、対戦開始に使う同じ画風の真剣な表情を読み込む。
function duelArt(id, seat) {
  return fighterArt(id, seat, id === "minto" ? "normal" : "serious");
}

function poster(players, { cpu = false, select, side, preview = false } = {}) {
  return el("div.vd-versus", [
    ...players.map((p, i) => {
      const char = p?.character;
      return el(select ? "button.vd-player" : "div.vd-player", {
        type: select && "button", "aria-pressed": select && String(i === side),
        onclick: select && (() => select(i)), dataset: { side: i, char: char ?? "" },
      }, [
        el("span.vd-art", char ? [duelArt(char, i)] : "？"),
        el("b.vd-side", preview ? (i === side ? "あなた" : "相手") : [(i + 1) + "P", i === 1 && cpu ? " CPU" : "",
          i === side && (select ? " 選択中" : " あなた")]),
        p && (preview || select) ? styleTag(char) : nameTag(p),
      ]);
    }),
    el("em", "VS"),
  ]);
}

function venue(rival, change, sound, maker) {
  const bench = judgeEntries(rival);
  const special = rival.seat === "balance";
  const label = special ? "レア！採点基準を見る" : "審査員を見る";
  const move = delta => el("button.vd-arrow", { type: "button", class: delta < 0 ? "prev" : "next",
    "aria-label": delta < 0 ? "前のお店" : "次のお店", onclick: () => change(delta) });
  return el("div.vd-venue", [
    change && move(-1),
    el("button.vd-shop", { type: "button", "aria-label": rival.shop + "の審査員データ" + (special ? "、半分先生が登場。" + label : ""), "aria-haspopup": "dialog",
      onclick: () => { sound("cursor"); openJudgeSheet(rival, { maker: maker() }); } }, [
      el("img.vd-scene", { src: bgUrl(rival.bg), alt: "" }),
      el("img.vd-crest", { src: characterCrest(rival.id), alt: "" }),
      el("b", rival.shop), el("span", bench.map(g => el("img", { src: g.portrait, alt: "" }))),
      el("small", label),
    ]),
    change && move(1),
  ]);
}

// 選手データを押した時だけ道具と補正を詳しく見る。数値は両プレイヤーに共通。
function profileSheet(id, sound) {
  const tools = rivalTools(id);
  const tastes = SPECIALTIES[id];
  const close = button("vd-done", "閉じる", () => dialog.close());
  const items = tools && [
    ["台", tools.rig.shortName ?? tools.rig.name, tools.rig.image],
    ["トング", tools.tongs.name, `img/tongs/${tools.tongs.id}.webp`],
    ["ホース", tools.hose.name, `img/hoses/${tools.hose.id}.webp`],
    ["マウスピース", tools.mouthpiece.name, tools.mouthpiece.image],
  ];
  const dialog = el("dialog.vd-profile", { "aria-label": names[id] + "の選手データ" }, [
    el("header", [
      el("img.vd-emblem", { src: characterCrest(id), alt: "" }),
      el("img.vd-head", { src: faceIconUrl(id), alt: "" }),
      el("h2", [el("small", "選手データ"), names[id]]),
    ]),
    el("section", [
      tastes ? el("div.vd-rating", tastes.map((key, i) => el("div", [
        el("b", [(i ? "▼ " : "▲ ") + GENRES[key].label]),
        el("span", ["最大 ", el("strong", (i ? "−" : "＋") + MAX_FLAVOR_EDGE), "点"]),
      ]))) : el("b.vd-even", "バランス型"),
      el("p", tastes ? ["得意と苦手の差が6gを超えると味に補正。", el("br"), "味が2系統の葉は重さを半分ずつ計算。"]
        : "どの系統でも味の補正はゼロ。常連の好みに合わせて自由に配合しよう。"),
    ]),
    tools && el("div", "下の道具は見た目だけ変わります。"),
    tools && el("div.vd-tools", items.map(([label, name, src]) => el("figure", [
      el("img", { src, alt: "", onerror: e => { e.target.hidden = true; } }),
      el("figcaption", [el("small", label), name]),
    ]))),
    close,
  ]);
  dialog.addEventListener("close", () => { sound("cursor"); dialog.remove(); }, { once: true });
  sound("confirm");
  document.body.append(dialog);
  dialog.showModal();
  close.focus({ preventScroll: true });
}

function setup(ui, config) {
  const { show, sound, friends } = ui;
  return new Promise(resolve => {
    // CPU戦で編集中の側と、合言葉で決まる自分の席は独立。
    let side = 0, ownSeat = 0;
    const name = el("input", { type: "text", value: config.player.name, autocomplete: "off",
      "aria-label": "プレイヤー名", placeholder: "名前を10文字以内で", onfocus: e => e.target.select() });
    const code = el("input", { type: "text", maxlength: 6, autocapitalize: "characters", autocomplete: "off",
      value: config.code, placeholder: "合言葉6文字", "aria-label": "合言葉", spellcheck: "false", enterkeyhint: "go",
      onkeydown: e => {
        if (e.key === "Enter" && !e.isComposing && code.value.trim()) start("join");
      } });
    function resetCode() {
      code.value = config.code = "";
      ui.consumeInvite();
      codeChanged();
    }
    const clear = button("vd-clear", "消す", () => {
      sound("cursor");
      resetCode();
      focusOn(code);
    });
    clear.setAttribute("aria-label", "合言葉を消す");
    const guide = el("p.vd-notice");
    const notice = el("p.vd-notice", { role: "status" });
    const info = button("vd-info", "", () => profileSheet(info.dataset.char, sound));
    const badge = el("b");
    info.append(badge, "データ");
    info.setAttribute("aria-haspopup", "dialog");
    const board = el("div.vd-pair");
    const cast = el("div.vd-cast", { role: "group", "aria-label": "キャラを選ぶ" });
    const room = el("div.vd-online");
    const owner = el("b");
    const difficulty = el("div.vd-row.vd-cpu", { role: "group", "aria-label": "CPUの強さ" }, [el("b", "CPU"), ...Object.entries(skills).map(([id, label]) =>
      button("vd-level", label, () => { config.skill = id; sound("cursor"); updateLevel(); }))]);
    const format = el("div.vd-row.vd-series", { role: "group", "aria-label": "対戦形式" }, [
      el("b", "ルール"),
      ...[1, 3].map(n => el("button", { type: "button", dataset: { bestOf: n }, onclick() {
        config.bestOf = n;
        sound("cursor");
        updateAction();
      } }, n === 1 ? "1戦勝負" : "3本勝負")),
    ]);
    const stage = el("div.vd-stage");
    // 自店を設定できるのは1Pだけ。CPUのキャラを編集中でも審査員の表は自分の味と見比べる。
    const host = () => makerTag(config.player.character, 0);
    const changes = delta => {
      const index = RIVALS.findIndex(r => r.id === config.rival.id);
      config.rival = withSeat(RIVALS[(index + RIVALS.length + delta) % RIVALS.length], config.rival.seat);
      sound("cursor");
      stage.replaceChildren(venue(config.rival, changes, sound, host));
      focusOn(stage.querySelector(delta > 0 ? ".next" : ".prev"));
    };
    stage.replaceChildren(venue(config.rival, changes, sound, host));

    // 合言葉を入れた時は相手の会場に参加する。部屋作成と参加を同じ位置で切り替える。
    const joining = () => config.friend && !!code.value.trim();
    const enter = button("sv-go", "勝負開始", () => start(!config.friend ? "cpu" : joining() ? "join" : "create"));
    function codeChanged() {
      // 作成と参加が切り替わる時だけ、左右の選手を入れ替える。
      if (Number(joining()) !== ownSeat) refresh();
      else updateAction();
    }
    function updateAction() {
      const join = joining();
      format.hidden = stage.hidden = join;
      for (const b of format.querySelectorAll("button")) {
        b.setAttribute("aria-pressed", String(config.bestOf === Number(b.dataset.bestOf)));
      }
      clear.hidden = !join;
      enter.classList.toggle("vd-join", join);
      enter.textContent = !config.friend ? "勝負開始" : join ? "参加する" : "部屋を作る";
      guide.textContent = !config.friend ? "1P・2Pの絵で切替　▲得意　▼苦手"
        : join ? "招待を受けたお店で対戦" : "合言葉の入力は「設定」から";
      delete notice.dataset.warning;
      notice.textContent = join ? "相手のお店とルールで対戦！"
        : config.bestOf === 3 ? "先に2勝！　引き分けは同じ店で再戦"
        : config.friend ? "招待を受けたら合言葉を入力" : "左右の矢印で対戦するお店を変更";
    }
    const heading = el("h1", "選手選択");
    const mode = friends && button("vd-mode", "", () => {
      config.friend = !config.friend;
      side = 0;
      sound("cursor");
      refresh();
    });
    function playerInfo() {
      return { name: [...name.value.trim()].slice(0, 10).join("") || names[config.player.character], character: config.player.character };
    }
    function updateLevel() {
      [...difficulty.querySelectorAll("button")].forEach((b, i) => b.setAttribute("aria-pressed", String(config.skill === Object.keys(skills)[i])));
    }
    function refresh() {
      owner.textContent = config.friend ? "名前" : "1P名";
      ownSeat = Number(joining());
      owner.dataset.side = ownSeat;
      const active = config.friend ? ownSeat : side;
      const pair = ownSeat ? [null, playerInfo()] : [playerInfo(), config.friend ? null : config.cpu];
      const prevChar = board.querySelectorAll(".vd-player")[active]?.dataset.char;
      board.replaceChildren(poster(pair, {
        cpu: !config.friend, preview: config.friend, side: active, select: !config.friend && (i => {
          side = i; sound("cursor"); refresh();
          focusOn(board.querySelectorAll("button")[i]);
        }),
      }));
      const target = pair[active];
      if (prevChar && prevChar !== target.character) board.querySelectorAll(".vd-art")[active].classList.add("is-new");
      for (const b of cast.children) {
        const id = b.dataset.char;
        const one = id === pair[0]?.character ? (config.friend ? "自分" : "1P") : "";
        const two = id === pair[1]?.character ? (config.friend ? "自分" : "2P") : "";
        b.dataset.one = one;
        b.dataset.two = two;
        b.setAttribute("aria-label", [names[id], one, two].filter(Boolean).join(" "));
        b.setAttribute("aria-pressed", String(id === target.character));
      }
      cast.dataset.side = active;
      updateLevel();
      difficulty.hidden = config.friend;
      room.hidden = !config.friend;
      info.dataset.char = target.character;
      info.dataset.side = active;
      badge.textContent = (active + 1) + "P";
      info.setAttribute("aria-label", badge.textContent + " " + names[target.character] + "の選手データ");
      if (mode) mode.textContent = config.friend ? "CPUと" : "友達と";
      updateAction();
    }
    for (const [id, label] of Object.entries(names)) {
      const pick = el("button.vd-choice", { type: "button", dataset: { char: id }, "aria-label": label,
        onclick: () => {
          sound("cursor");
          if (side) config.cpu = { character: id, name: label };
          else config.player.character = id;
          refresh();
        },
      }, [el("span", [el("img", { src: faceIconUrl(id), alt: "" })]),
        el("b", id === "dr_charcoal" ? "博士" : label)]);
      cast.append(pick);
    }
    // 縦に余裕のある時は三列、短い画面では横一列。実際の列数に合わせて移動する。
    cast.addEventListener("keydown", event => {
      if (!event.key.startsWith("Arrow") || event.isComposing) return;
      const choices = [...cast.children];
      const columns = getComputedStyle(cast).gridTemplateColumns.split(" ").length;
      const delta = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: columns, ArrowUp: -columns }[event.key];
      if (!delta) return;
      event.preventDefault();
      const next = choices[(choices.indexOf(event.target) + delta + choices.length) % choices.length];
      next.focus();
      next.click();
    });
    code.oninput = () => code.value.trim() ? codeChanged() : resetCode();
    name.oninput = () => {
      if (notice.hasAttribute("data-warning")) updateAction();
    };
    room.append(el("label.vd-pass", [el("b", "参加"), code]), clear);
    const seat = savedRoom();
    if (seat && friends) room.append(button("vd-resume", "部屋に戻る　" + seat.code, () => start("state")));
    // 選択はその場で反映。名前の欄へ自動フォーカスしてキーボードを出さない。
    const close = button("vd-options-close", "閉じる", () => options.close());
    close.autofocus = true;
    const options = el("dialog.vd-options", { "aria-label": "対戦設定" }, [
      el("h2", "対戦設定"),
      el("div.vd-fields", [el("label.vd-row.vd-name", [owner, name]), difficulty, format, stage, room, notice]),
      close,
    ]);
    const settings = button("vd-settings", "設定", () => {
      sound("confirm");
      options.showModal();
    });
    settings.setAttribute("aria-haspopup", "dialog");
    options.addEventListener("close", () => {
      if (screen.inert || !screen.isConnected) return;
      sound("cursor");
      focusOn(settings);
    });
    const screen = el("section.vd-menu.vd-select", [
      el("header", [heading, info, mode]),
      el("div.vd-body", [board, cast, guide]),
      el("footer", [button("sv-back", "戻る", () => { sound("cursor"); resolve(null); }), settings, enter]),
      options,
    ]);
    function warn(text) {
      if (!options.open) options.showModal();
      notice.textContent = text;
      notice.dataset.warning = "";
      notice.scrollIntoView({ block: "nearest" });
    }
    async function start(action) {
      if (screen.inert) return;
      const player = { name: name.value.trim().normalize("NFC"), character: config.player.character };
      config.code = code.value.trim().toUpperCase();
      if (action !== "state" && !validName(player.name)) {
        warn("名前は1〜10文字で入力してください。");
        name.focus();
        return;
      }
      if (action === "join" && !validCode(config.code)) {
        warn("合言葉は英数字6文字です。");
        code.focus();
        return;
      }
      sound("confirm");
      screen.inert = true;
      if (options.open) options.close();
      try {
        const result = action === "cpu" ? true : await openRoom(action, action === "state" ? seat :
          { ...player, ...(action === "join" ? { code: config.code } : { shop: config.rival.id, seat: config.rival.seat, bestOf: config.bestOf }) });
        if (action !== "state") {
          config.player = player;
          try { localStorage.setItem(key, JSON.stringify(player)); } catch { /* 保存できなくても続行 */ }
        }
        resolve(result);
      } catch (e) {
        screen.inert = false;
        // 通信失敗や満席なら再試行できる。別の部屋の復帰失敗で入力中の招待は消さない。
        if (e.message === "expired" && (action === "join" || seat?.code === config.code)) resetCode();
        warn(errors[e.message] ?? errors.network);
        if (!savedRoom()) room.querySelector(".vd-resume")?.remove();
      }
    }
    refresh();
    show(screen);
    focusOn(enter);
  });
}

// 工程はパート見出しの順。共有するのは制作中の目安だけで、配合・点数・票は開票まで伏せる。
function liveStatus(player, error) {
  if (error) return { text: error === "network" ? "再接続中" : "部屋終了", away: true };
  if (player.submitted) return { text: "提供完了", part: parts.length };
  if (!player.online) return { text: "離席中", away: true };
  const part = parts.indexOf(player.step) + 1;
  if (!part) return { text: "機材選び" };
  const grade = CRAFT_GRADES.includes(player.grade) ? player.grade : "";
  return { text: part + "/" + parts.length + " " + stages[player.step], part, grade };
}

function liveOpponent(other, seat, room) {
  const step = el("span.vd-live-step", { role: "status" });
  const badge = el("b.vd-live-grade");
  const rail = el("span.vd-live-rail", { "aria-hidden": "true" }, parts.map(() => el("i")));
  const label = (seat + 1) + "P ";
  const name = names[other.character];
  const shortName = other.character === "dr_charcoal" ? "博士" : name;
  const root = el("div.vd-live", [
    el("img.vd-live-face", { src: faceIconUrl(other.character), alt: "" }),
    el("b.vd-live-name", { text: label + shortName, title: label + name }), step, badge, rail,
  ]);
  function update() {
    const { text, part, grade, away } = liveStatus(room.state.players[seat], room.error);
    if (text !== step.textContent) {
      step.textContent = text;
      root.classList.toggle("is-away", !!away);
      for (const [i, mark] of [...rail.children].entries()) mark.classList.toggle("is-done", i < part);
    }
    const next = grade || "";
    if (badge.textContent !== next) {
      const prev = badge.textContent;
      badge.textContent = next;
      badge.dataset.grade = next;
      badge.setAttribute("aria-label", next ? "相手の暫定ランク " + next : "");
      if (prev && CRAFT_GRADES.indexOf(next) > CRAFT_GRADES.indexOf(prev)
          && !matchMedia("(prefers-reduced-motion: reduce)").matches && !document.body.classList.contains("reduce-shake")) {
        badge.animate([{ scale: "1" }, { scale: "1.18" }, { scale: "1" }], { duration: 340 });
      }
    }
  }
  update();
  return { root, update };
}

function opponent(other, seat, judges, room, stamps) {
  const live = room && liveOpponent(other, seat, room);
  const root = el("div.vs-foe.vd-opponent", { style: { "--foe": seat ? "#ffdb5d" : "#ff6395" } });
  if (live) root.append(live.root);
  else root.append(
    el("div.vs-foe-seat", [el("div.vs-foe-card", [el("div.vs-foe-face", [
      el("img", { src: faceIconUrl(other.character), alt: other.name }),
    ])])]),
    el("p.vs-foe-say", [el("b", (seat + 1) + "P CPU"), el("span", names[other.character])]),
  );
  root.append(judges);
  stamps.attach(root, live?.root);
  const interval = live && setInterval(live.update, 1000);
  let step, grade;
  return {
    root, roomEnded: room?.ended, react() {},
    sync(now) {
      const next = now.step === "dodge" ? "steam" : now.step;
      if (step !== next) stamps.step(next);
      if ((step !== next || grade !== now.grade) && Object.hasOwn(stages, next)) {
        step = next;
        grade = now.grade;
        room?.step(step, grade);
      }
    },
    dispose() { stamps.detach(); clearInterval(interval); root.remove(); },
  };
}

async function make(ui, { players, rival, side, stamps }, room) {
  ui.music("craft");
  const id = players[side].character;
  const judges = createJudgeData(rival, { sound: ui.sound, maker: () => makerTag(id, side) });
  try {
    const equipment = await chooseEquipment(rival, true, ui.sound, judges, { ...players[side], side }, room?.ended);
    if (!equipment) return null;
    state.flavors = Object.keys(FLAVORS);
    state.flavorStock = Object.fromEntries(state.flavors.map(id => [id, 12]));
    const avatar = { id, mixLabel: makerTag(id), tools: rivalTools(id), name: names[id], face: faceIconUrl(id), intro: castArt(id, ".vd-fighter") };
    // 未完成の配合を12gに換算しない。正負の幅は投票と同じ計算のみを使う。
    if (SPECIALTIES[id]) avatar.mixEdge = mix => flavorEdge(id, mix);
    return await runVersusCraft({ rival, equipment, judges, avatar, flavorIds: state.flavors, stats: stats(400),
      first: false, retry: true, stage: "local", duelOpponent: opponent(players[1 - side], 1 - side, judges.button, room, stamps) });
  } finally { judges.dispose(); }
}

// 縦の対峙。1Pを左上、2Pを右下に固定し、視線と名乗りを対角に置く。
function contender(player, seat, side, cpu) {
  const { character, name } = player;
  const label = names[character];
  const role = seat === side ? "あなた" : cpu ? "CPU" : "相手";
  return el("span.vd-contender", { dataset: { side: seat, char: character } }, [
    el("span.vd-closeup", [duelArt(character, seat)]),
    el("span.vd-sign", [
      el("span", [el("i", (seat + 1) + "P"), role]),
      castName(character, label),
      name !== label && el("b", { dir: "auto", text: name }),
    ]),
  ]);
}

async function match(ui, game, room) {
  const { players, side, rival, series } = game;
  ui.sound("enter");
  const announcement = ["対戦開始", rival.shop];
  if (series) announcement.push(roundLabel(series), ...series.wins.map((n, i) => (i + 1) + "P " + n + "勝"));
  const splash = el("button.vd-splash", {
    type: "button", "aria-label": announcement.join("　"),
    class: series?.shops.length === 3 && "is-final",
  }, [
    ...players.map((p, i) => contender(p, i, side, !room)),
    el("span.vd-strike"),
    el("img.vd-vs", { src: "img/ui/versus/clash.svg", alt: "VS" }),
    el("b.vd-location", [el("img", { src: characterCrest(rival.id), alt: "" }), rival.shop]),
    series && matchScore(series),
  ]);
  ui.show(splash);
  await new Promise(resolve => {
    const t = setTimeout(resolve, matchMedia("(prefers-reduced-motion: reduce)").matches ? 450 : 1500);
    splash.onclick = () => { clearTimeout(t); resolve(); };
  });
  return make(ui, game, room);
}

async function results(ui, game) {
  game.stamps.vote();
  ui.music("vote");
  const action = await showDuelResult({ ...game, sound: ui.sound, show: ui.show });
  ui.music("select");
  return action;
}

async function cpuBattle(ui, { player, cpu, rival, skill, bestOf }) {
  const players = [player, cpu], side = 0;
  let series = bestOf === 3 ? startingSeries(rival.id) : null;
  do {
    const stamps = createStamps(players, side);
    try {
      const cpuEntry = makeCpuEntry(cpu.character, skill, rival);
      const entries = [await match(ui, { players, side, rival, series, stamps }), cpuEntry];
      const result = compareEntries(rival, ...entries, players);
      if (series) series = scoreSeries(series, result);
      if (await results(ui, { players, entries, result, rival, side, series, stamps, friend: false }) !== "rematch") return;
    } finally { stamps.dispose(); }
    if (series) series = nextSeries(series, n => Math.floor(Math.random() * n));
    rival = withSeat(shopOf(series?.shops.at(-1) ?? rival.id), drawSeat());
  } while (true);
}

export async function playFree(ui) {
  const config = { player: profile(), cpu: { name: "なる", character: "naru" }, skill: "normal", bestOf: 1,
    rival: RIVALS[0], friend: !!ui.invite || (ui.friends && !!savedRoom()), code: ui.invite ?? "" };
  for (;;) {
    ui.music("select");
    config.rival = withSeat(shopOf(config.rival.id), drawSeat());
    const start = await setup(ui, config);
    if (!start) return;
    if (start === true) await cpuBattle(ui, config);
    else {
      // 退室すると部屋ごと閉じる。タイトルへ戻っても使い終えた招待を再入力しない。
      if (start.state.code === config.code || start.state.code === ui.invite?.toUpperCase()) {
        config.code = "";
        ui.consumeInvite();
      }
      await friendBattle(ui, start);
    }
  }
}

function roomPanel(ui, room, action, entry) {
  return new Promise(resolve => {
    const { code, side, round, series } = room.state;
    const continuing = series && seriesWinner(series) === null;
    const rival = roomShop(room.state);
    const board = el("div.vd-pair");
    const message = el("p.vd-notice", { role: "status" });
    const codeButton = button("vd-code", null, async () => {
      const url = new URL(location.href);
      url.search = "?friends=1";
      url.hash = "room=" + code;
      try {
        await navigator.clipboard.writeText(url.href);
        how.textContent = "招待URLをコピーしました";
      } catch {
        how.textContent = "この6文字を相手に伝えてね";
      }
    });
    const how = el("small", { role: "status", text: "招待URLをコピー" });
    codeButton.append(el("span", [el("small", "合言葉"), el("strong", code)]), how);
    const exit = button("sv-back", "退室", () => finish(false));
    const send = button("sv-go", "", request);
    const phase = el("div.vd-phase", { role: "status" });
    const screen = el("section.vd-menu.vd-lobby", [
      el("header", series ? [matchScore(series)] : [el("h1", "FRIEND BATTLE"), el("b", (side + 1) + "P")]),
      el("div.vd-body", [codeButton, board, venue(rival, null, ui.sound, () => makerTag(room.state.players[side].character, side)), phase, message]),
      el("footer", [exit, send]),
    ]);
    let busy = false, stopped = false, previous, manual, error, countdown;
    const interval = setInterval(render, 200);
    function finish(next) {
      if (stopped) return;
      stopped = true;
      clearInterval(interval);
      screen.inert = true;
      document.querySelector("dialog.sv-judges-sheet[open]")?.close();
      resolve(next);
    }
    async function request() {
      if (busy || stopped) return;
      busy = true;
      manual = false;
      error = null;
      send.disabled = true;
      try {
        await room.send(action, entry ? { entry } : {});
      } catch (e) {
        error = errors[e.message] ?? "接続できませんでした。もう一度お試しください。";
        manual = true;
      } finally {
        busy = false;
        if (!stopped) render();
      }
    }
    function render() {
      const s = room.state, me = s.players[side], other = s.players[1 - side];
      const ended = ["expired", "forbidden"].includes(room.error);
      if (!ended && (s.round !== round ||
          (action === "ready" && s.phase === "playing") || (action === "submit" && s.phase === "result"))) {
        return finish(true);
      }
      if (previous !== !!other) {
        board.replaceChildren(poster(s.players, { side }));
        previous = !!other;
      }
      if (action === "ready") {
        for (const [i, tile] of board.querySelectorAll(".vd-player").entries()) {
          const ready = String(Boolean(!ended && s.players[i]?.ready && s.players[i].online));
          if (tile.dataset.ready !== ready) tile.dataset.ready = ready;
        }
      }
      const done = action === "ready" ? me.ready : action === "rematch" ? me.rematch : me.submitted;
      let status = !other ? "もう一人を待っています" : !other.online ? "相手の復帰を待っています"
        : action === "rematch" ? (continuing ? "相手の準備を待っています" : "相手に再戦を申し込み中")
        : other.ready ? "相手は準備完了！" : "相手が入室しました";
      if (action === "submit" && other?.online) {
        const { text, grade } = liveStatus(other, room.error);
        status = "相手　" + text + (grade ? "　暫定 " + grade : "");
      }
      if (s.phase === "countdown") {
        countdown ??= performance.now() + s.countdownMs;
        const remaining = Math.ceil((countdown - performance.now()) / 1000);
        status = remaining > 0 ? "対戦開始まで　" + remaining : "勝負開始！";
      }
      if (room.error === "network") status = "再接続中…";
      const text = ended ? errors[room.error] : status;
      if (phase.textContent !== text) phase.textContent = text;
      const caption = ended ? "" : manual ? error : action === "ready" ? (series ? "3本勝負　先に2勝で決着！" : readyCaption)
        : action === "submit" ? "二人が提供したら開票！"
        : series?.draw ? "引き分け。同じお店でもう一度！" : "次の勝負ではお店と審査員が替わります。";
      message.toggleAttribute("data-warning", !!manual && !ended);
      if (message.textContent !== caption) message.textContent = caption;
      if (ended && !codeButton.hidden) {
        codeButton.hidden = true;
        exit.textContent = "対戦設定へ戻る";
      }
      send.hidden = ended;
      send.disabled = ended || busy || done;
      send.textContent = done ? ({ready:"準備OK", submit:"提供済み", rematch:"申込済み"})[action]
        : busy ? "送信中…" : manual ? "再送する" : "準備完了";
    }
    ui.show(screen);
    render();
    if (action !== "ready" && !send.disabled) request();
  });
}

async function friendBattle(ui, room) {
  let stamps;
  try {
    for (;;) {
      const { players, phase, side, series } = room.state;
      const rival = roomShop(room.state);
      if (phase === "lobby" || phase === "countdown") {
        if (!await roomPanel(ui, room, "ready")) break;
      } else if (phase === "playing") {
        stamps ??= createStamps(players, side, room);
        const entry = players[side].submitted ? null : await match(ui, { players, rival, side, series, stamps }, room);
        if (!await roomPanel(ui, room, "submit", entry)) break;
      } else {
        if (!players[side].rematch) {
          stamps ??= createStamps(players, side, room);
          if (await results(ui, { ...room.state, rival, stamps, friend: true, roomEnded: room.ended }) !== "rematch") break;
        }
        stamps?.dispose();
        stamps = null;
        if (!await roomPanel(ui, room, "rematch")) break;
      }
    }
    room.close();
  } finally { stamps?.dispose(); room.dispose(); }
}
