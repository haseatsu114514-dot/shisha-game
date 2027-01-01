// 対戦モードはタイトルから独立して出入りする。攻略の進行、経験値、時計には触れない。
import { el } from "../core/util.js";
import { withDuelPortraits } from "./duel-judge-art.js";
import { expressionArt } from "./duel-portraits.js";
import { duelFaceUrl } from "./duel-face.js";
import { playBattleVersus } from "../chapters/battle-versus.js";
import { CRAFT_GRADES } from "../craft/rank-hud.js";
import { state } from "../core/state.js";
import { FLAVORS, duelStage, loadProgress, stagesFor, stats } from "./rules.js";
import { castArt } from "./cast.js";
import { createJudgeData } from "./judge-data.js";
import { rivalTools } from "./duel-tools.js";
import { chooseEquipment } from "./equipment.js";
import { runVersusCraft } from "./craft.js";
import { compareEntries, makeCpuEntry, flavorEdge, SPECIALTIES, compareGhost, ghostBoost, ghostVenue } from "./duel-rules.js";
import { playChallenges, ghostRound } from "./ghost.js";
import { nextGhostSeries, nextSeries, scoreSeries, seriesWinner, startingSeries } from "./duel-series.js";
import { matchScore, showDuelResult } from "./duel-result.js";
import { drawVenue, duelVenue } from "./duel-panel.js";
import { ROOM_STAGES as stages, ROOM_PARTS as parts } from "./duel-room.js";
import { createStamps } from "./duel-stamps.js";

import { names, shortName, errors, button, playableProfile, makerTag, poster, showVenue, venue } from "./duel-menu.js";

const readyCaption = `1戦勝負　葉${Object.keys(FLAVORS).length}種と機材3組は共通`;
// くじで引いた店も含め、自分が持っている店。CPU戦の二戦目からは、この中から選ぶ。
const ownShops = () => stagesFor(loadProgress()).map(shop => shop.id);

// 工程はパート見出しの順。共有するのは制作中の目安だけで、配合・点数・票は開票まで伏せる。
function liveStatus(player, { error, ended }) {
  if (ended.aborted) return { text: "部屋終了", away: true };
  if (error) return { text: error === "network" ? "再接続中" : "状況確認中", away: true };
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
  const root = el("div.vd-live", [
    el("img.vd-live-face", { src: duelFaceUrl(other.character), alt: "" }),
    el("b.vd-live-name", { text: label + shortName(other.character), title: label + name }), step, badge, rail,
  ]);
  function update() {
    const { text, part, grade, away } = liveStatus(room.state.players[seat], room);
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

// 待機中の表情はこの端末だけで切り替える。スタンプや進捗は送らない。
function waitFace(character) {
  const frame = el("span", [el("img", { src: duelFaceUrl(character), alt: "", draggable: "false" })]);
  const faces = ["normal", "smile", "surprise"].map(face => expressionArt(character, face, ".vd-expression")).filter(Boolean);
  let current = 0;
  function show() {
    const image = faces[current];
    // 読込中や取得失敗なら直前の顔を残す。遅れて届いた表情で新しい選択を上書きしない。
    if (image?.naturalWidth && frame.firstChild !== image) frame.replaceChildren(image);
  }
  for (const image of faces) image.onload = show;
  show();
  return el("button.vd-wait-face", {
    type: "button", "aria-label": shortName(character) + "の表情を変える",
    onclick() {
      for (let i = 0; i < faces.length; i++) {
        current = (current + 1) % faces.length;
        if (!faces[current].complete || faces[current].naturalWidth) break;
      }
      show();
    },
  }, [frame, el("i", { "aria-hidden": "true",
    html: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M8 12V6a2 2 0 0 1 4 0v4l6 1q3 1 2 5l-2 6H9l-6-8a2 2 0 0 1 3-2l2 2zM4 8a6 6 0 0 1 12-2"/></svg>' })]);
}

// 完了したパートの操作をもう一度受け付けず、次の見出し・説明・時計も始めない。
async function waitForPart(room, finished) {
  let dialog;
  const status = el("p", { role: "status" });
  try {
    await room.waitForOpponent(finished, other => {
      const { text } = liveStatus(other, room);
      if (status.textContent !== text) status.textContent = text;
      if (dialog) return;
      const exit = button("vd-wait-exit", "退室", () => {
        if (window.confirm("退室すると二人の対戦が終了します。退室しますか？")) room.requestLeave();
      });
      dialog = el("dialog.vd-part-wait", { "aria-label": "相手の進行待ち", oncancel: e => e.preventDefault() }, [
        waitFace(other.character), el("strong", "相手を待っています"), status, exit,
      ]);
      document.body.append(dialog);
      dialog.showModal();
    });
  } finally {
    dialog?.close();
    dialog?.remove();
  }
}

function opponent(other, seat, judges, room, stamps, ghost) {
  const live = room && liveOpponent(other, seat, room);
  const root = el("div.vs-foe.vd-opponent", { style: { "--foe": seat ? "#ffdb5d" : "#ff6395" } });
  if (live) root.append(live.root);
  else root.append(
    el("div.vs-foe-seat", [el("div.vs-foe-card", [el("div.vs-foe-face", [
      el("img", { src: duelFaceUrl(other.character), alt: other.name }),
    ])])]),
    el("p.vs-foe-say", [el("b", ghost ? "ゴースト" : (seat + 1) + "P CPU"), el("span", shortName(other.character))]),
  );
  root.append(judges);
  stamps.attach(root, live?.root);
  const interval = live && setInterval(live.update, 1000);
  let step, grade;
  return {
    root, roomEnded: room?.ended, react() {},
    waitForOpponent: room && (finished => waitForPart(room, finished)),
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

async function make(ui, { players, rival, side, stamps, previousMix, local }, room) {
  ui.music("gear");
  const id = players[side].character;
  const judges = createJudgeData(withDuelPortraits(rival), { sound: ui.sound, maker: () => makerTag(id, side, true) });
  try {
    const equipment = await chooseEquipment(rival, true, ui.sound, judges, { ...players[side], side }, room?.ended);
    if (!equipment) return null;
    ui.music("craft");
    state.flavors = Object.keys(FLAVORS);
    state.flavorStock = Object.fromEntries(state.flavors.map(id => [id, 12]));
    const avatar = { id, mixLabel: makerTag(id), tools: rivalTools(id), name: names[id], face: duelFaceUrl(id), intro: castArt(id, ".vd-fighter") };
    // 未完成の配合を12gに換算しない。正負の幅は投票と同じ計算のみを使う。
    if (SPECIALTIES[id]) avatar.mixEdge = mix => flavorEdge(id, mix);
    return await runVersusCraft({ rival, equipment, judges, avatar, previousMix, local, flavorIds: state.flavors, stats: stats(400),
      first: false, retry: true, stage: "local", duelOpponent: opponent(players[1 - side], 1 - side, judges.button, room, stamps, rival.seat === "ghost") });
  } finally { judges.dispose(); }
}

async function match(ui, game, room) {
  const { players, series } = game;
  // 本編の白い幕と名前のコールは、両端末で同じ1P・2P順。会場の店主は選手とは限らない。
  ui.show();
  const score = series && matchScore(series);
  if (score) document.body.append(score);
  try {
    const ids = players.map(p => p.character);
    await playBattleVersus(ids, null, null, undefined, null,
      ids.includes("sumi") ? { id: "sumi", label: "tonari" } : undefined);
  } finally {
    score?.remove();
  }
  return make(ui, game, room);
}

async function results(ui, game) {
  game.stamps.vote();
  ui.music("vote");
  game.coins = await ui.rewardDuel(game);
  const action = await showDuelResult({ ...game, canSelect: ui.canSelect, sound: ui.sound, show: ui.show, music: ui.music });
  ui.music("duel");
  return action;
}

async function cpuBattle(ui, { player, cpu, rival, skill, bestOf, ghost }) {
  let players = [player, cpu], side = 0;
  let previous;
  let series = bestOf === 3 ? startingSeries(rival.id) : null;
  do {
    players = [player, cpu];
    if (ghost) {
      const stage = venue(rival, null, ui.sound, () => makerTag(player.character, side));
      if (!await ghostRound(ui, { ghost, series, stage, player, makerTag })) return;
    }
    const stamps = createStamps(players, side);
    try {
      const cpuEntry = ghost?.entry ?? makeCpuEntry(cpu.character, skill, rival);
      // 吸い感の予想と失敗の種類は自分の画面だけ。部屋や挑戦状へは送らない。
      const local = {};
      const previousMix = previous?.shop === rival.id ? previous.mix : null;
      const entries = [await match(ui, { players, side, rival, series, stamps, previousMix, local }), cpuEntry];
      const result = ghost ? compareGhost(rival, ...entries, [player, ghost], series) : compareEntries(rival, ...entries, players);
      // 採点時の技術点を結果にも使う。開票後の勝ち数でこの一戦を本気扱いにしない。
      if (ghost) entries[1] = { ...cpuEntry, score: cpuEntry.score + ghostBoost(series) };
      if (series) series = scoreSeries(series, result);
      const action = await results(ui, { players, entries, result, rival, side, series, stamps, friend: false, ghost, ...local });
      if (action !== "rematch") return action;
      previous = { shop: rival.id, mix: entries[side].mix };
    } finally { stamps.dispose(); }
    if (ghost) {
      series = nextGhostSeries(series);
      rival = ghostVenue(duelStage(series.shops.at(-1)));
    } else if (series) {
      series = nextSeries(series, n => Math.floor(Math.random() * n), ownShops());
      const shop = series.shops.at(-1);
      // 同じ店の再戦では審査員を残し、比較しながら配合を変えられるようにする。
      if (shop !== rival.id) rival = drawVenue(shop);
    }
  } while (true);
}

export async function playFree(ui, config, start) {
  if (ui.challenge) {
    const player = playableProfile(ui.canSelect);
    return playChallenges(ui, ghost => {
      ui.music("duel");
      // 登場・対戦中の顔は挑戦状のアイコン。審査には一台を作った本人を渡す。
      const cpu = { name: ghost.name, character: ghost.icon };
      return cpuBattle(ui, { player, cpu, rival: ghostVenue(duelStage(ghost.shop)), bestOf: 3, ghost });
    });
  }
  if (start === true) return cpuBattle(ui, config);
  // 退室すると部屋ごと閉じる。タイトルへ戻っても使い終えた招待は再入力しない。
  if (start.state.code === config.code || start.state.code === ui.invite?.toUpperCase()) {
    config.code = "";
    ui.consumeInvite();
  }
  await friendBattle(ui, start);
}

function roomPanel(ui, room, action, entry) {
  return new Promise(resolve => {
    const { code, side, round, series } = room.state;
    const continuing = series && seriesWinner(series) === null;
    const own = ownShops();
    const board = el("div.vd-pair");
    const stage = el("div");
    // 店は二人が準備を終えるまで替えられる。相手が持っている店も、同じ部屋にいる間は選べる。
    let shown, picked, swapped = false;
    function drawStage() {
      const { shop, seat, bench, stages } = room.state;
      const key = [shop, seat, bench].join();
      if (shown === key) return;
      swapped = shown !== undefined && shop !== picked;
      shown = key;
      showVenue(stage, duelVenue(room.state), action === "ready" && stages && change, ui.sound,
        () => makerTag(room.state.players[side].character, side));
    }
    async function change(delta) {
      if (busy) return;
      const { shop, stages, series } = room.state;
      // 三本勝負で使い終えた店には戻れない。
      const used = series?.shops.slice(0, -1) ?? [];
      const shops = stagesFor({ stages }).map(row => row.id).filter(id => !used.includes(id));
      picked = shops.at((shops.indexOf(shop) + delta) % shops.length);
      ui.sound("cursor");
      await post("stage", { shop: picked });
      picked = null;
    }
    const message = el("p.vd-notice", { role: "status" });
    const codeButton = button("vd-code", null, async () => {
      const url = new URL("versus.html", location.href);
      url.username = url.password = "";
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
      el("div.vd-body", [codeButton, board, stage, phase, message]),
      el("footer", [exit, send]),
    ]);
    let busy = null, stopped = false, previous, manual, error, countdown;
    const interval = setInterval(render, 200);
    function finish(next) {
      if (stopped) return;
      stopped = true;
      clearInterval(interval);
      screen.inert = true;
      document.querySelector("dialog.sv-judges-sheet[open]")?.close();
      resolve(next);
    }
    function request() {
      swapped = false;
      return post(action, entry ? { entry } : action === "ready" ? { shop: room.state.shop } : {});
    }
    async function post(kind, payload) {
      if (busy || stopped) return;
      busy = kind;
      manual = false;
      error = null;
      // 自動送信中の提供・再戦を、次のラウンドの「準備完了」として一瞬見せない。
      render();
      if (stopped) return;
      try {
        await room.send(kind, payload);
      } catch (e) {
        error = errors[e.message] ?? "接続できませんでした もう一度お試しください";
        manual = kind === action;
      } finally {
        busy = null;
        if (!stopped) render();
      }
    }
    function render() {
      const s = room.state, me = s.players[side], other = s.players[1 - side];
      const ended = room.ended.aborted;
      if (!ended && (s.round !== round ||
          (action === "ready" && s.phase === "playing") || (action === "submit" && s.phase === "result"))) {
        return finish(true);
      }
      if (previous !== !!other) {
        board.replaceChildren(poster(s.players, { side }));
        previous = !!other;
      }
      drawStage();
      for (const arrow of stage.querySelectorAll(".vd-arrow")) arrow.disabled = ended || s.phase !== "lobby";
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
        const { text, grade } = liveStatus(other, room);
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
      const caption = ended ? "" : error ? error
        : action === "ready" ? (swapped ? "相手がお店を替えました" : !own.includes(s.shop) ? "相手のお店！ 一緒に遊ぶ間は使えるよ"
          : series ? "3本勝負　先に2勝で決着！" : readyCaption)
        : action === "submit" ? "二人が提供したら開票！"
        : series?.draw ? "引き分け 同じお店でもう一度！" : "次の勝負ではお店と審査員が替わります";
      message.toggleAttribute("data-warning", !!error && !ended);
      if (message.textContent !== caption) message.textContent = caption;
      if (ended && !codeButton.hidden) {
        codeButton.hidden = true;
        exit.textContent = "対戦設定へ戻る";
      }
      send.hidden = ended;
      send.disabled = ended || busy || done;
      send.textContent = done ? ({ready:"準備OK", submit:"提供済み", rematch:"申込済み"})[action]
        : busy === action ? "送信中…" : manual ? "再送する" : "準備完了";
    }
    ui.show(screen);
    render();
    if (action !== "ready" && !send.disabled) request();
  });
}

async function friendBattle(ui, room) {
  let stamps, previous, local = {};
  try {
    for (;;) {
      const { players, phase, side, series } = room.state;
      const rival = duelVenue(room.state);
      if (phase === "lobby" || phase === "countdown") {
        if (!await roomPanel(ui, room, "ready")) break;
      } else if (phase === "playing") {
        stamps ??= createStamps(players, side, room);
        const previousMix = previous?.shop === rival.id ? previous.mix : null;
        const entry = players[side].submitted ? null : await match(ui, { players, rival, side, series, stamps, previousMix, local }, room);
        if (room.ended.reason === "left" || !await roomPanel(ui, room, "submit", entry)) break;
      } else {
        // 結果を開いた後に相手が退室しても、自分の一台はこの開票のものを使う。
        previous = { shop: rival.id, mix: room.state.entries[side].mix };
        if (!players[side].rematch) {
          stamps ??= createStamps(players, side, room);
          if (await results(ui, { ...room.state, rival, stamps, ...local, friend: true, roomEnded: room.ended }) !== "rematch") break;
        }
        stamps?.dispose();
        stamps = null;
        local = {};
        if (!await roomPanel(ui, room, "rematch")) break;
      }
    }
    // 同じ合言葉で作り直す前に退室の応答を待つ。
    await room.close();
  } finally { stamps?.dispose(); room.dispose(); }
}
