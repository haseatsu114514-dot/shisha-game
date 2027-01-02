// CPU戦と合言葉の部屋に共通する選手選択。制作・対戦演出の初期化前から使える。
import { el } from "../core/util.js";
import { faceIconUrl } from "../core/data.js";
import { imgFileUrl } from "../core/img-file.js";
import { toolImage, toolTint } from "../looks/vertical/tool-art.js";
import { characterArtStem } from "../core/portrait-resolver.js";
import { GENRES } from "../core/flavor-genres.js";
import { characterCrest } from "../vn/intro-graphic.js";
import { FIGHTER_NAMES as names, RIVALS, loadProgress, stagesFor } from "./rules.js";
import { STARTER_FIGHTERS } from "./roster.js";
import { fighterArt } from "./cast.js";
import { guestPortrait, selectionPortrait } from "./guests.js";
import { tasteDot } from "./dot-icons.js";
import { withDuelPortraits } from "./duel-judge-art.js";
import { judgeEntries, openJudgeSheet } from "./judges.js";
import { rivalTools } from "./duel-tools.js";
import { CPU_DIFFICULTIES, MAX_FLAVOR_EDGE, SPECIALTIES } from "./duel-rules.js";
import { validName } from "./ghost-link.js";
import { drawVenue, duelVenue } from "./duel-panel.js";
import { duelFaceUrl } from "./duel-face.js";
import { shopScene } from "./shop-scene.js";
import { openRoom, pendingSelection, savedRoom, validCode } from "./duel-room.js";
import { roomStatus } from "./room-api.js";
import { openVenueTour, tourProgress } from "./venue-tour.js";

export { names };
// 札や配合中の狭い欄では読みを使い、選択中の名前・選手データには正式名を残す。
export const shortName = id => id === "kuraudo" ? "クラウド" : id === "dr_charcoal" ? "博士" : names[id];
const formatLabel = n => n === 1 ? "1戦勝負" : "3本勝負";
export const errors = {
  expired: "部屋が閉じました 新しい合言葉で遊べます", forbidden: "この席には戻れません",
  taken: "この合言葉は使用中です　別の合言葉を選んでください",
  full: "この部屋は満席です", invalid: "名前と合言葉を確認してください",
  busy: "少し待ってから もう一度お試しください", phase: "部屋の状況を確認しています",
  network: "対戦サーバーに接続できません 通信を確認してください",
  version: "ゲームの版が違います　2人とも再読み込みして部屋を作り直してください",
  locked: "くじで解放",
};
const key = "suien_versus_player_v1";
export const button = (cls, text, onclick) => el("button." + cls, { type: "button", text, onclick });
const focusOn = node => node.focus({ preventScroll: true });

// 対戦画面を開くのに制作データを待たせない。顔は選手のアイコンだけで表示する。
const menuFace = id => faceIconUrl(id) ?? `img/ui/face_icons/new/face_${characterArtStem(id)}.webp`;

function profile() {
  try {
    const data = JSON.parse(localStorage.getItem(key));
    if (typeof data?.name === "string" && validName(data.name) && Object.hasOwn(names, data.character)) return data;
  } catch { /* 保存不可でもこの一戦は遊べる */ }
  return { name: "プレイヤー", character: "hajime" };
}

// 旧版の選手や再試行の控えが未解放でも、入力済みの名前は使う。
export function playableProfile(canSelect, { name, character } = profile()) {
  return { name, character: canSelect(character) ? character : "hajime" };
}

function nameTag(p) {
  return el("span.vd-tag", [el("b", { dir: "auto", class: p && [...p.name].length > 7 && "long", text: p?.name ?? "待機中" }),
    p && p.name !== names[p.character] && el("small", names[p.character])]);
}

// 選手の得手不得手は、配合棚と同じ印で両席に示す。来店客の好みは別。
function tasteMarks(id) {
  const tastes = SPECIALTIES[id];
  const traits = tastes ? tastes.map((key, i) => {
    const { color, name } = GENRES[key];
    return el("i", { style: { "--ink": color }, title: name + (i ? "が苦手" : "が得意") }, [
      el("span", { html: tasteDot(key) }),
      el("span", name), el("strong", { "aria-label": i ? "苦手" : "得意" }, i ? "▼" : "▲"),
    ]);
  }) : "バランス型・補正なし";
  const label = tastes ? GENRES[tastes[0]].label + "が得意、" + GENRES[tastes[1]].label + "が苦手" : traits;
  return el("span.vd-traits", { role: "img", "aria-label": label }, traits);
}

function styleTag(id) {
  return el("span.vd-style", [el("b", names[id]), tasteMarks(id)]);
}

// 審査員が好む系統はハート、作り手の得意・苦手は選手選択と同じ矢印。
export function makerTag(id, seat, inMatch = false) {
  const marks = tasteMarks(id);
  const side = seat == null ? "" : (seat + 1) + "P";
  return el("span.vd-maker", { dataset: { char: id }, role: "img", "aria-label": side + names[id] + "　" + marks.getAttribute("aria-label") }, [
    side && el("strong", { dataset: { side: seat } }, side),
    side && el("img", { src: inMatch ? duelFaceUrl(id) : menuFace(id), alt: "" }),
    el("b", shortName(id)), marks,
  ]);
}

// 選手選択と通信対戦の待機画面で使う絵の表情。ここにない選手は真剣な顔。
const artFaces = {
  minto: "normal", sumi: "normal", mashiro: "normal", kumicho: "smug",
  samechan: "smile", rio: "smile", hiyori: "smile", ayatori: "smile",
};
// 待機画面では、くじの選手も紹介絵にせず、会話と同じ立ち絵で店主とそろえる。
const lobbyPortrait = (id, face) => selectionPortrait(id, face) ?? guestPortrait(id, face);

export function poster(players, { cpu = false, select, side, preview = false } = {}) {
  const picking = preview || select;
  return el("div.vd-versus", [
    ...players.map((p, i) => {
      const char = p?.character;
      return el(select ? "button.vd-player" : "div.vd-player", {
        type: select && "button", "aria-pressed": select && String(i === side),
        onclick: select && (() => select(i)), dataset: { side: i, char: char ?? "" },
      }, [
        el("span.vd-art", char ? [fighterArt(char, i, artFaces[char] ?? "serious", picking ? undefined : lobbyPortrait)] : "？"),
        el("b.vd-side", preview ? (i === side ? "あなた" : "相手") : [(i + 1) + "P", i === 1 && cpu ? " CPU" : "",
          i === side && (select ? " 選択中" : " あなた")]),
        p && picking ? styleTag(char) : nameTag(p),
      ]);
    }),
    el("em", "VS"),
  ]);
}

// 長い店名を二行で見せる時は「貴方ノ為ノ／此ノ煙。」で折る。
const shopLines = shop => shop.split(/(?<=為ノ)/).map((part, _, parts) => parts.length > 1 ? el("i", part) : part);

export function venue(shop, change, sound, maker) {
  const rival = withDuelPortraits(shop);
  const bench = judgeEntries(rival);
  const special = rival.seat === "balance";
  const label = special ? "レア！採点基準を見る" : "審査員を見る";
  const move = delta => el("button.vd-arrow", { type: "button", class: delta < 0 ? "prev" : "next",
    "aria-label": delta < 0 ? "前のお店" : "次のお店", onclick: () => change(delta) });
  return el("div.vd-venue", [
    change && move(-1),
    el("button.vd-shop", { type: "button", class: special && "is-rare", "aria-label": rival.shop + "の審査員データ" + (special ? "、半分先生が登場。" + label : ""), "aria-haspopup": "dialog",
      onclick: () => { sound("cursor"); openJudgeSheet(rival, { maker: maker() }); } }, [
      el("img.vd-scene", { src: shopScene(rival.bg), alt: "" }),
      el("img.vd-crest", { src: characterCrest(rival.id), alt: "" }),
      el("b", shopLines(rival.shop)), el("span", bench.map(g => el("img", { src: g.portrait, alt: "" }))),
      el("small", label),
    ]),
    change && move(1),
  ]);
}

// 会場の札を差し替える。前の店の審査員データは閉じ、押していた矢印から続けて替えられるようにする。
export function showVenue(stage, ...shop) {
  document.querySelector("dialog.sv-judges-sheet[open]")?.close();
  const focused = stage.contains(document.activeElement) && document.activeElement.className;
  stage.replaceChildren(venue(...shop));
  if (focused) stage.getElementsByClassName(focused)[0]?.focus({ preventScroll: true });
}

// 選手データを押した時だけ道具と補正を詳しく見る。数値は両プレイヤーに共通。
function profileSheet(id, sound) {
  const tools = rivalTools(id);
  const tastes = SPECIALTIES[id];
  const close = button("vd-done", "閉じる", () => dialog.close());
  // 琥珀など専用原画のない色は、本編の道具と同じ標準画像・配色で復元する。
  const tool = (skin, dir, base, width, height) => {
    const tint = toolTint(skin);
    if (!tint) return `img/${dir}/${skin.id}.webp`;
    return el("span", { html: toolImage(imgFileUrl(`${dir}/${base}.webp`), width, height, tint) });
  };
  const items = tools && [
    ["台", tools.rig.shortName ?? tools.rig.name, tools.rig.image],
    ["トング", tools.tongs.name, tool(tools.tongs, "tongs", "silver", 1280, 456)],
    ["ホース", tools.hose.name, tool(tools.hose, "hoses", "standard", 1050, 420)],
    ["マウスピース", tools.mouthpiece.name, tools.mouthpiece.image],
  ];
  const dialog = el("dialog.vd-profile", { "aria-label": names[id] + "の選手データ" }, [
    el("header", [
      el("img.vd-emblem", { src: characterCrest(id), alt: "" }),
      el("img.vd-head", { src: menuFace(id), alt: "" }),
      el("h2", [el("small", "選手データ"), names[id]]),
    ]),
    tastes ? el("section", [
      el("div.vd-rating", tastes.map((key, i) => el("div", [
        el("b", [(i ? "▼ " : "▲ ") + GENRES[key].label]),
        el("span", ["最大 ", el("strong", (i ? "−" : "＋") + MAX_FLAVOR_EDGE), "点"]),
      ]))),
      el("p", ["得意と苦手の差が6gを超えると味に補正", el("br"), "味が2系統の葉は重さを半分ずつ計算"]),
    ]) : el("section", [
      el("div.vd-even", "バランス型"),
      el("p", ["どんな配合でもキャラ補正は0点", el("br"), "審査員の好みに合わせて自由に作ろう"]),
    ]),
    tools && el("div", "下の道具は見た目だけ変わります"),
    tools && el("div.vd-tools", items.map(([label, name, src]) => el("figure", [
      typeof src === "string" ? el("img", { src, alt: "", onerror: e => { e.target.hidden = true; } }) : src,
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
  return new Promise((resolve, reject) => {
    // CPU戦で編集中の側と、合言葉で決まる自分の席は独立。
    let side = 0, ownSeat = 0;
    const name = el("input", { type: "text", value: config.player.name, autocomplete: "off",
      "aria-label": "プレイヤー名", placeholder: "名前を10文字以内で", onfocus: e => e.target.select() });
    const code = el("input", { type: "text", maxlength: 6, autocapitalize: "characters", autocomplete: "off",
      value: config.code, placeholder: "合言葉6文字", "aria-label": "合言葉", spellcheck: "false", enterkeyhint: "go",
      onkeydown: e => {
        if (e.key === "Enter" && !e.isComposing && code.value.trim()) start(config.roomAction);
      } });
    function resetCode() {
      code.value = config.code = "";
      ui.consumeInvite();
      updateAction();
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
    const roomMode = el("div.vd-row.vd-series", { role: "group", "aria-label": "部屋" }, [
      el("b", "部屋"),
      ...["create", "join"].map(action => el("button", {
        type: "button", dataset: { roomAction: action }, onclick() {
          sound("cursor");
          config.roomAction = action;
          if (action === "create" && ui.invite) ui.consumeInvite();
          refresh();
        },
      }, action === "create" ? "作る" : "参加")),
    ]);
    const owner = el("b");
    const levels = Object.entries(CPU_DIFFICULTIES).map(([id, { label }]) => {
      const pick = button("vd-level", label, () => { config.skill = id; sound("cursor"); updateLevel(); });
      return [id, pick];
    });
    const levelHint = el("p.vd-level-hint", { role: "status" });
    const difficulty = el("div.vd-difficulty", [
      el("div.vd-row.vd-cpu", { role: "group", "aria-label": "CPUの強さ" }, [el("b", "CPU"), ...levels.map(([, pick]) => pick)]),
      levelHint,
    ]);
    const format = el("div.vd-row.vd-series", { role: "group", "aria-label": "対戦形式" }, [
      el("b", "ルール"),
      ...[1, 3].map(n => el("button", { type: "button", dataset: { bestOf: n }, onclick() {
        config.bestOf = n;
        sound("cursor");
        updateAction();
      } }, formatLabel(n))),
    ]);
    const stage = el("div.vd-stage");
    // 自店を設定できるのは1Pだけ。CPUのキャラを編集中でも審査員の表は自分の味と見比べる。
    const host = () => makerTag(config.player.character, 0);
    const tourCount = el("b");
    const tour = el("button.vd-tour-open", {
      type: "button", "aria-haspopup": "dialog",
      onclick() {
        if (config.friend || screen.inert) return;
        sound("confirm");
        openVenueTour({ trigger: tour, progress: loadProgress(), current: config.rival.id, onSelect: selectShop, sound });
      },
    }, [el("span", "12店の味めぐり"), tourCount]);
    function selectShop(shop) {
      const { seat, bench } = config.rival;
      config.rival = duelVenue({ shop, seat, bench });
      sound("cursor");
      drawStage();
      updateConditions();
    }
    const changes = delta => {
      const shops = stagesFor(loadProgress());
      const index = Math.max(0, shops.findIndex(r => r.id === config.rival.id));
      selectShop(shops[(index + shops.length + delta) % shops.length].id);
    };
    // 更新前の対戦サーバーは、店に登録された三人で票を数える。部屋を作る前から、実際に審査する顔ぶれを見せる。
    let drawsBench = false;
    function drawStage() {
      const { id: shop, seat } = config.rival;
      showVenue(stage, config.friend && !drawsBench ? duelVenue({ shop, seat }) : config.rival, changes, sound, host);
    }
    async function checkServer() {
      if (!config.friend || drawsBench) return;
      drawsBench = !!(await roomStatus())?.bench;
      if (drawsBench && stage.isConnected && stage.firstElementChild) drawStage();
    }

    // 作成側は合言葉を指定しても1Pのまま。空欄ならサーバーが自動で決める。
    const joining = () => config.friend && config.roomAction === "join";
    const enter = button("sv-go", "勝負開始", () => start(!config.friend ? "cpu" : joining() ? "join" : "create"));
    function updateAction() {
      const join = joining();
      format.hidden = stage.hidden = join;
      tour.hidden = config.friend;
      for (const b of format.querySelectorAll("button")) {
        b.setAttribute("aria-pressed", String(config.bestOf === Number(b.dataset.bestOf)));
      }
      for (const b of roomMode.querySelectorAll("button")) {
        b.setAttribute("aria-pressed", String(config.roomAction === b.dataset.roomAction));
      }
      code.placeholder = join ? "相手の合言葉" : "空欄で自動発行";
      clear.hidden = !code.value.trim();
      enter.classList.toggle("vd-join", join);
      enter.textContent = !config.friend ? "勝負開始" : join ? "参加する" : "部屋を作る";
      guide.textContent = !config.friend ? "1P・2Pの絵で切替　▲得意　▼苦手"
        : join ? "招待を受けたお店で対戦" : "合言葉の指定・参加は「設定」から";
      delete notice.dataset.warning;
      notice.textContent = config.friend ? "半角英数字6文字　I・O・0・1は使えません"
        : config.bestOf === 3 ? "先に2勝！ 引き分けは同じ店で再戦"
        : "左右の矢印で対戦するお店を変更";
      updateConditions();
    }
    const heading = el("h1", "選手選択");
    const mode = friends && button("vd-mode", "", () => {
      config.friend = !config.friend;
      side = 0;
      sound("cursor");
      stage.replaceChildren();
      refresh();
      void checkServer();
    });
    function playerInfo() {
      return { name: [...name.value.trim()].slice(0, 10).join("") || names[config.player.character], character: config.player.character };
    }
    function updateLevel() {
      for (const [id, pick] of levels) pick.setAttribute("aria-pressed", String(config.skill === id));
      const { benchmark } = CPU_DIFFICULTIES[config.skill];
      levelHint.textContent = "味と吸い感を合わせて " + benchmark + "点前後で接戦";
      updateConditions();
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
        b.setAttribute("aria-label", b.disabled ? errors.locked : [names[id], one, two].filter(Boolean).join(" "));
        b.setAttribute("aria-pressed", String(id === target.character));
      }
      cast.dataset.side = active;
      updateLevel();
      difficulty.hidden = config.friend;
      roomMode.hidden = room.hidden = !config.friend;
      info.dataset.char = target.character;
      info.dataset.side = active;
      badge.textContent = (active + 1) + "P";
      info.setAttribute("aria-label", badge.textContent + " " + names[target.character] + "の選手データ");
      if (mode) mode.textContent = config.friend ? "CPUと" : "友達と";
      updateAction();
    }
    for (const [id, label] of Object.entries(names)) {
      const locked = !ui.canSelect(id);
      const initial = STARTER_FIGHTERS.includes(id);
      const pick = el("button.vd-choice", { type: "button", dataset: { char: id }, disabled: locked,
        class: !initial && "vd-unlock", title: locked ? errors.locked : label,
        onclick: !locked && (() => {
          sound("cursor");
          if (side) config.cpu = { character: id, name: label };
          else config.player.character = id;
          refresh();
        }),
      }, [el("span", [el("img", { src: menuFace(id), alt: "", fetchpriority: "low" })]),
        el("b", locked ? "くじ" : shortName(id))]);
      cast.append(pick);
    }
    // 初期選手とくじの列数が違うので、上下は次の行で中心が一番近い選手へ移る。
    cast.addEventListener("keydown", event => {
      if (!event.key.startsWith("Arrow") || event.isComposing) return;
      const choices = [...cast.children].filter(b => !b.disabled);
      const current = event.target;
      if (!choices.includes(current)) return;
      event.preventDefault();
      const step = event.key === "ArrowUp" || event.key === "ArrowLeft" ? -1 : 1;
      const cycle = (list, item) => list[(list.indexOf(item) + step + list.length) % list.length];
      let next = cycle(choices, current);
      if (event.key === "ArrowUp" || event.key === "ArrowDown") {
        const rows = [...new Set(choices.map(b => b.offsetTop))];
        const row = cycle(rows, current.offsetTop);
        const center = b => b.offsetLeft + b.offsetWidth / 2;
        const distance = b => Math.abs(center(b) - center(current));
        next = choices.filter(b => b.offsetTop === row).sort((a, b) => distance(a) - distance(b))[0];
      }
      next.focus();
      next.click();
    });
    code.oninput = () => code.value.trim() ? updateAction() : resetCode();
    name.oninput = () => {
      if (notice.hasAttribute("data-warning")) updateAction();
    };
    room.append(el("label.vd-pass", [el("b", "合言葉"), code]), clear);
    const seat = savedRoom();
    if (seat && friends) room.append(button("vd-resume", "部屋に戻る　" + seat.code, () => start("state")));
    // 選択はその場で反映。名前の欄へ自動フォーカスしてキーボードを出さない。
    const close = button("vd-options-close", "閉じる", () => options.close());
    close.autofocus = true;
    const options = el("dialog.vd-options", { "aria-label": "対戦設定" }, [
      el("h2", "対戦設定"),
      el("div.vd-fields", [el("label.vd-row.vd-name", [owner, name]), difficulty, roomMode, room, format, stage, tour, notice]),
      close,
    ]);
    function showOptions() {
      // 選手選択だけを開いた時は、まだ見えない会場の絵を読まない。
      if (!stage.firstElementChild) drawStage();
      if (!config.friend) tourCount.textContent = tourProgress(loadProgress());
      if (!options.open) options.showModal();
    }
    const settingsLabel = el("b", "設定");
    const conditions = el("span.vd-conditions");
    const settings = button("vd-settings", null, () => {
      sound("confirm");
      showOptions();
    });
    settings.append(conditions, settingsLabel);
    settings.setAttribute("aria-haspopup", "dialog");
    function updateConditions() {
      settings.toggleAttribute("data-cpu", !config.friend);
      conditions.hidden = config.friend;
      settingsLabel.textContent = config.friend ? "設定" : "対戦設定";
      if (config.friend) {
        settings.removeAttribute("aria-label");
        return;
      }
      const cpuLabel = "CPU " + CPU_DIFFICULTIES[config.skill].label;
      const current = [cpuLabel, config.rival.shop, config.bestOf === 1 ? "1戦" : "3本"];
      conditions.replaceChildren(...current.map(label => el("span", label)));
      settings.setAttribute("aria-label", [cpuLabel, config.rival.shop, formatLabel(config.bestOf), "対戦設定"].join("、"));
    }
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
      showOptions();
      notice.textContent = text;
      notice.dataset.warning = "";
      notice.scrollIntoView({ block: "nearest" });
    }
    async function start(action) {
      if (screen.inert) return;
      const player = { name: name.value.trim().normalize("NFC"), character: config.player.character };
      config.code = code.value.trim().toUpperCase();
      if (action !== "state" && !validName(player.name)) {
        warn("名前は1〜10文字　半角の「<」「>」は使えません");
        name.focus();
        return;
      }
      if ((action === "join" || (action === "create" && config.code)) && !validCode(config.code)) {
        warn("合言葉は半角英数字6文字　I・O・0・1は使えません");
        code.focus();
        return;
      }
      sound("confirm");
      screen.inert = true;
      if (options.open) options.close();
      const label = enter.textContent;
      enter.textContent = "対戦の準備中…";
      try {
        await ui.prepare();
      } catch (error) {
        reject(error);
        return;
      }
      enter.textContent = label;
      try {
        // 別の合言葉で参加する時は、再読込で元の招待が入力内容を上書きしないようにする。
        if (action === "join" && ui.invite && config.code !== ui.invite.toUpperCase()) ui.consumeInvite();
        // 持っている店を伝えると、同じ部屋で遊んでいる間だけ相手も使える。
        const result = action === "cpu" ? true : await openRoom(action, action === "state" ? seat :
          { ...player, stages: loadProgress().stages, ...(config.code && { code: config.code }),
            ...(action === "create" && { shop: config.rival.id, seat: config.rival.seat, bench: config.rival.bench, bestOf: config.bestOf }) });
        if (action !== "state") {
          config.player = player;
          try { localStorage.setItem(key, JSON.stringify(player)); } catch { /* 保存できなくても続行 */ }
        }
        // 旧版で博士を選んだ席への復帰も、自分の選手だけを確認する。部屋は閉じない。
        if (action === "state" && !ui.canSelect(result.state.players[result.state.side].character)) {
          result.dispose();
          throw new Error("locked");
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
    void checkServer();
    focusOn(enter);
    // 札を描いてから制作を準備する。選手・会場・審査員はすぐ操作できる。
    requestAnimationFrame(() => requestAnimationFrame(() => {
      if (screen.isConnected) void ui.prepare().catch(() => {});
    }));
  });
}

export async function playDuelMenu(ui) {
  // 招待消費後も、対戦サーバーが利用可能なら同じタブの席・再試行を復元する。
  const retry = ui.friends && pendingSelection(ui.invite);
  const friend = !!(ui.invite || (ui.friends && (retry || savedRoom())));
  const config = { player: profile(), cpu: { name: "なる", character: "naru" }, skill: "normal", bestOf: 1,
    rival: RIVALS[0], friend, roomAction: ui.invite ? "join" : "create", code: ui.invite ?? "" };
  let restoreShop = false;
  if (retry && validName(retry.name) && Object.hasOwn(names, retry.character)
      && (retry.shop ? stagesFor(loadProgress()).some(r => r.id === retry.shop) : retry.code)) {
    config.player = { name: retry.name, character: retry.character };
    config.code = retry.code ?? "";
    config.roomAction = retry.shop ? "create" : "join";
    config.bestOf = retry.bestOf ?? 1;
    if (retry.shop) {
      config.rival = duelVenue(retry);
      restoreShop = true;
    }
  }
  config.player = playableProfile(ui.canSelect, config.player);
  // 作成の再試行では通常席（seatなし）も含めて初戦の抽選をやり直さない。
  if (!restoreShop) config.rival = drawVenue(config.rival.id);
  for (;;) {
    ui.music("duel");
    const start = await setup(ui, config);
    if (!start) return;
    const game = await ui.prepare();
    const action = await game.freeBattle(ui, config, start);
    if (action === "challenge") return action;
    if (!config.code) config.roomAction = "create";
    config.rival = drawVenue(config.rival.id);
  }
}
