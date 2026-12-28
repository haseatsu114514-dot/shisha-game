import { isInterrupted, watchGameVisibility } from "../core/rotate-guard.js";
import { setResourceTimeout } from "../core/module-loading.js";
import { loadArms, loadRival } from "./arms.js";
import { loadVenue } from "./board.js";
import { createSound } from "./sound.js";
import { Play, tiles } from "./play.js";
import { openReview, reviewTiles } from "./review.js";
import { DIVISIONS, KILLS, canCall, killState } from "../minigames/axe-model.js";
import { AXE_EQUIPMENT, axeEffect } from "../minigames/axe-equipment.js";
import { adamUnlocked, recordAdamUnlock } from "../minigames/axe-secret-boss.js";
import { killPlaces } from "../minigames/axe-presentation.js";
import { CAST, icon, portrait, rivalPose, setPose, drawCover, titles, help } from "./ui.js";
import { makiTitle } from "./title.js";

import { wrapSpeech } from "./wrap.js";
import { rankTargets } from "../minigames/axe-challenges.js";
import { Session } from "./session.js";

// The venue supplies a locked session. EXTRA and the standalone page get the
// title screen instead. Only a confirmed result goes back to the caller.
export function mountRush(host, preset = null, { signal, se = 1, reducedMotion, extra = false } = {}) {
  if (!host?.isConnected) throw new Error("Connected game host required");
  const locked = !!preset && !extra;
  const previous = document.activeElement;
  const stage = host.closest("#stage");
  const caller = stage?.querySelector("#screen")?.firstElementChild;
  const lifetime = new AbortController();
  const on = (node, name, fn) => node.addEventListener(name, fn, { signal: lifetime.signal });
  const root = document.createElement("section");
  root.className = "axe-rush" + (stage ? " axe-game" : "");
  root.setAttribute("aria-label", "斧投げ AXE RUSH");
  root.setAttribute("role", "dialog");
  root.setAttribute("aria-modal", "true");
  root.tabIndex = -1;
  const game = document.createElement("div");
  game.className = "ar-field";
  const modal = document.createElement("dialog");
  root.append(game, modal);
  const sound = createSound({ bgm: preset ? 0 : 1, se });
  const soundName = preset ? "効果音" : "サウンド";
  const canVibrate = navigator.maxTouchPoints > 0 && typeof navigator.vibrate === "function";
  let vibration = canVibrate;
  function vibrate(pattern) {
    if (!vibration || isInterrupted()) return;
    // Browsers and embedded web views may deny access to the motor.
    try { navigator.vibrate(pattern); } catch { /* Keep the throw playable. */ }
  }
  let play,
    options = preset,
    busy = false,
    muted = false,
    returnToPrevious;
  function back() {
    const restore = returnToPrevious;
    returnToPrevious = null;
    restore();
  }
  let resolve, reject;
  const finished = new Promise((yes, no) => {
    resolve = yes;
    reject = no;
  });
  function exit(result, error) {
    if (lifetime.signal.aborted) return;
    lifetime.abort();
    watcher.disconnect();
    play?.destroy();
    sound.destroy();
    root.remove();
    if (previous?.isConnected) previous.focus({ preventScroll: true });
    if (error) reject(error);
    else resolve(result);
  }
  function cancel() {
    exit(play?.session.result(true) ?? (preset ? new Session(preset).result(true) : null));
  }
  const watcher = new MutationObserver(() => {
    if (!game.isConnected || (caller && !caller.isConnected)) cancel();
  });
  if (signal?.aborted) {
    cancel();
    return finished;
  }
  host.append(root);
  // Observe removals, not per-frame HUD updates.
  for (const node of new Set([root, host, host.parentNode, stage, stage?.parentNode, caller?.parentNode, document.body])) {
    if (node) watcher.observe(node, { childList: true });
  }
  if (signal) on(signal, "abort", cancel);
  on(window, "pagehide", cancel);
  on(root, "pointerdown", () => sound.unlock());
  on(root, "pointerup", (event) => event.stopPropagation());
  function leaveTitle() {
    if (preset) return cancel();
    if (window.parent !== window && location.origin !== "null") {
      window.parent.postMessage({ type: "axe-night-back" }, location.origin);
      return;
    }
    if (history.length > 1 && document.referrer) history.back();
    else if (location.protocol !== "file:") location.assign("../../");
    else {
      sound.pause(true);
      sheet(
        "試遊を終了しました",
        "<p>このタブを閉じてください。</p>",
        '<button class="playbtn" data-action="resume">タイトルへ</button>',
        false
      );
    }
  }
  function home() {
    root.focus({ preventScroll: true });
    loadArms();
    const art = new URL("../../axe-rush/", import.meta.url).href;
    for (const key of Object.keys(game.dataset)) delete game.dataset[key];
    if (reducedMotion) game.dataset.reducedMotion = "true";
    game.innerHTML = `<section class="ar-screen home">
    <div class="topbar">
      <button class="square exit" data-test="axe-cancel" data-action="exit">${icon("arrow")}戻る</button>
      <button class="square" data-action="sound" aria-label="${soundName}" aria-pressed="${!muted}">${icon(muted ? "mute" : "sound")}</button>
    </div>
    <div class="cover">
      <img class="hero" src="${portrait("hajime", "smug")}" alt="斧投げに挑むはじめ">
      <canvas width="720" height="720" class="cover-axe" aria-hidden="true"></canvas>
      <h1 class="logo"><img src="${art}logo.svg" alt="AXE RUSH"><span>斧投げ</span></h1>
    </div>
    <div class="menu">
      <button class="playbtn primary" data-mode="league"><i></i><span>10投チャレンジ${extra ? `<small>${DIVISIONS[preset.division].name}</small>` : ""}</span>${icon("arrow")}</button>
      <button class="playbtn" data-mode="practice"><i></i><span>3投練習</span>${icon("arrow")}</button>
      <button class="playbtn" data-mode="versus"><i></i><span>対戦</span>${icon("arrow")}</button>
      <div class="training">
        <button class="lesson" data-mode="lesson"><img src="${portrait("maki")}" alt="">マキの1投レッスン</button>
        <button class="lesson" data-mode="free">${icon("practice")}自由練習</button>
      </div>
    </div>
  </section>`;
    drawCover(game.querySelector(".cover-axe"));
    // The cover keeps the whole upper screen; Maki guides the menu from a
    // slim band at its head instead of replacing the cover.
    game.querySelector(".menu").prepend(makiTitle());
    if (extra && preset.mode === "practice") {
      const league = game.querySelector("[data-mode=league]");
      const first = game.querySelector("[data-mode=practice]");
      league.before(first);
      league.classList.remove("primary");
      first.classList.add("primary");
    }
  }
  const memory = new Map();
  const namespace = extra ? "axe-extra:" : "axe-night:";
  const storage = {
    getItem(k) {
      try {
        return memory.get(k) ?? localStorage.getItem(namespace + k);
      } catch {
        return memory.get(k);
      }
    },
    setItem(k, v) {
      memory.set(k, v);
      try {
        localStorage.setItem(namespace + k, v);
      } catch {}
    },
  };

  function close() {
    modal.close();
    modal.replaceChildren();
    game.inert = false;
    play?.pause(false);
    if (!play) root.focus({ preventScroll: true });
  }
  function sheet(title, content, footer = "", dismiss = true) {
    play?.pause(true);
    modal.innerHTML = `<header><h2>${title}</h2>${dismiss ? `<button class="square" aria-label="閉じる" data-action="close">${icon("close")}</button>` : ""}</header>
    <div class="body">${content}</div>${footer ? `<footer>${footer}</footer>` : ""}`;
    modal.setAttribute("aria-label", title);
    modal.dataset.dismiss = dismiss;
    game.inert = true;
    if (!modal.open) modal.show();
    modal.querySelector('button:not(:disabled, .scorecard, [data-action="review"])')?.focus({ preventScroll: true });
  }

  function setup(tuning = false) {
    root.focus({ preventScroll: true });
    const { mode, opponent, gearId, division, difficulty, bestOf } = options;
    const vs = mode === "versus";
    const people = vs ? ["hiyori", "maki"] : ["hiyori", "shark"];
    if (vs && adamUnlocked(storage)) people.push("adam");
    const levels = { easy: "やさしい", normal: "ふつう", hard: "むずかしい" };
    const lengths = { 1: "1ゲーム", 3: "2本先取" };
    const gear = AXE_EQUIPMENT[gearId];
    const summary = [
      ...(vs ? [levels[difficulty] || "裏ボス戦", lengths[bestOf]] : []),
      DIVISIONS[division].name, gear.short || gear.name,
    ].join(" ・ ");
    const group = (label, key, items) =>
      `<div class="setting" role="group" aria-label="${label}"><b>${label}</b>${Object.entries(items)
        .map(([value, text]) =>
            `<button data-key="${key}" data-value="${value}" aria-pressed="${String(options[key]) === value}">${text}</button>`
        ).join("")}</div>`;
    const divisions = Object.fromEntries(Object.entries(DIVISIONS)
      .filter(([id]) => !extra || preset.divisions.includes(id))
      .map(([id, d]) => [id, d.name]));
    const rivals = people.map(id => {
      const selected = id === opponent;
      const art = vs ? rivalPose(id, "watch", "avatar") : `<img alt="" src="${portrait(id, CAST[id].faces[selected ? 1 : 0])}">`;
      return `<button data-key="opponent" data-value="${id}" aria-pressed="${selected}">
        ${art}<strong>${CAST[id].name}</strong>
      </button>`;
    }).join("");
    game.innerHTML = `<section class="ar-screen lineup">
      <div class="topbar">
        <button class="exit" data-action="${tuning ? "lineup" : "menu"}">${icon("arrow")}戻る</button>
        <button data-action="help" aria-label="遊び方">${icon("help")}</button>
      </div>
      <h2>${tuning ? "ルールと斧" : vs ? "誰と投げる？" : "応援する人"}</h2>
      ${tuning ? `<div class="settings">
        ${vs && opponent !== "adam" ? group("強さ", "difficulty", levels) : ""}
        ${vs ? group("本数", "bestOf", lengths) : ""}
        ${mode === "practice" ? "" : group("難しさ", "division", divisions) + `<p>${DIVISIONS[division].note}</p>`}
        <label class="setting"><b>斧</b><select aria-label="斧を選ぶ">${Object.values(AXE_EQUIPMENT)
          .filter(g => !extra || preset.axes.includes(g.id))
          .map(g => `<option value="${g.id}" ${gearId === g.id ? "selected" : ""}>${g.short || g.name}</option>`).join("")}</select></label>
        <p class="gear-effect">${axeEffect(gear)}</p>
      </div>` : `${vs ? rivalPose(opponent, "windup", "featured") : ""}
      <div class="rivals" role="group" aria-label="${vs ? "対戦相手" : "応援"}">${rivals}</div>
      <button class="rules-link" data-action="tune">${summary}${icon("arrow")}</button>`}
      <button class="action" data-action="start">${icon("play")}${vs ? CAST[opponent].name + "と勝負" : "始める"}</button>
    </section>`;
    for (const frame of game.querySelectorAll(".pose")) setPose(frame, frame.dataset.pose);
  }
  on(game, "change", (e) => {
    if (!e.target.matches(".lineup select")) return;
    options.gearId = e.target.value;
    game.querySelector(".gear-effect").textContent = axeEffect(AXE_EQUIPMENT[options.gearId]);
  });

  async function dialogue({ mode, tutorial, opponent }, signal) {
    if (!tutorial && mode !== "versus") return null;
    const file = tutorial ? "axe_tutorial" : "axe_versus";
    const response = await fetch(new URL(`../../../data/dialogue/${file}.json`, import.meta.url), { signal });
    if (!response.ok) throw new Error(`Failed to load ${file}: ${response.status}`);
    const data = await response.json();
    const lines = tutorial
      ? data.dialogues.flatMap((d) => d.lines)
      : (opponent === "hiyori" ? data.axe_versus : data.axe_versus[opponent]).lines;
    // 改行は、縦の投げで短く出す一文の区切り（minigames/axe.js）。ここでは全文を続けて出す
    return Object.fromEntries(lines.map((l) => [l.id, l.text.replaceAll("\n", " ")]));
  }
  // The whole field is inert until these resources arrive. One stalled sheet or
  // script must not permanently lock a visit. A retry owns a fresh timeout.
  async function prepare() {
    const request = new AbortController();
    const pictures = [loadArms(), loadVenue()];
    if (options.mode === "versus") pictures.push(loadRival(options.opponent));
    const pending = new Set(pictures);
    const stop = () => request.abort();
    const timeout = setResourceTimeout(stop, 25000);
    lifetime.signal.addEventListener("abort", stop, { once: true });
    try {
      const [lines] = await Promise.race([
        Promise.all([dialogue(options, request.signal), ...pictures.map(image => image.decode().then(() => pending.delete(image)))]),
        // decode() need not settle while the browser waits for image bytes.
        new Promise((_, reject) => request.signal.addEventListener("abort", () => reject(request.signal.reason), { once: true })),
      ]);
      return lines;
    } finally {
      clearTimeout(timeout);
      lifetime.signal.removeEventListener("abort", stop);
      stop();
      for (const image of pending) image.removeAttribute("src");
    }
  }
  const recordKey = () => [options.mode, options.division, options.gearId].join("/");
  function previousBest() {
    if (options.tutorial || options.mode === "versus" || options.freePractice) return;
    if (locked) return options.best;
    const saved = storage.getItem(recordKey());
    return saved == null ? undefined : Number(saved);
  }
  async function start() {
    busy = true;
    play?.destroy();
    play = null;
    modal.close();
    modal.replaceChildren();
    game.inert = true;
    let loaded = false;
    try {
      const lines = await prepare();
      loaded = true;
      if (lifetime.signal.aborted) return;
      game.inert = false;
      sound.play("start");
      play = new Play(game, { ...options, reducedMotion, best: previousBest() }, { sound, lines, finish, vibrate });
      if (options.tutorial) {
        const greeting = (options.lessonContext ? options.lessonContext + "_" : "") + "welcome_tap";
        sheet(
          "マキの1投レッスン",
          `<div class="greeting" data-test="axe-coach" data-kind="welcome"><img src="${portrait("maki")}" alt="マキ"><p data-test="axe-coach-line"></p></div>`,
          `<button class="playbtn" data-test="axe-coach-skip" data-action="home">スキップ</button><button class="playbtn primary" data-test="axe-coach-next" data-action="close">教わる</button>`,
          false
        );
        modal.querySelector("p").textContent = [greeting, greeting + "_2", greeting + "_3"]
          .map((k) => wrapSpeech(lines[k], 20))
          .join("\n");
      } else if (isInterrupted()) pause();
    } catch (error) {
      if (lifetime.signal.aborted) return;
      if (!loaded) {
        sheet("読み込めませんでした", "<p>接続を確かめて、もう一度お試しください。</p>",
          '<button class="playbtn" data-action="load-back">戻る</button><button class="playbtn primary" data-action="start">再読み込み</button>', false);
        return;
      }
      if (locked) return exit(null, error);
      console.error(error);
      home();
      sheet("読み込めませんでした", "<p>接続を確かめて、もう一度お試しください。</p>");
    } finally {
      game.inert = modal.open;
      busy = false;
    }
  }
  function goals(s, final = false) {
    const challenges = s.challenges;
    if (!challenges.length) return "";
    const count = challenges.filter(g => g.state === "done").length;
    const all = final && count === challenges.length;
    const summary = final ? `　${count}/${challenges.length} ${all ? "全達成！" : "達成"}` : "";
    return `<h3 class="${all ? "all-clear" : ""}">チャレンジ${summary}</h3>` + challenges.map(g => {
      const progress = g.state === "done" ? "達成"
        : g.state === "failed" && (g.end || g.goal === 1) ? "未達" : g.value + "/" + g.goal;
      return `<p class="goal ${g.state}"><span>${g.label}</span><b>${progress}</b></p>`;
    }).join("");
  }
  function pause() {
    const s = play.session;
    sheet(
      "一時停止",
      `<p>${play.freePractice ? "自由練習 ・ 記録なし" : titles[s.tutorial ? "lesson" : s.mode] + " ・ " + DIVISIONS[s.division].name} ・ ${AXE_EQUIPMENT[s.gearId].short || "店の斧"}</p>
    ${s.match ? `<h3>あなた</h3><div class="slots">${tiles(s.shots, 10)}</div><h3>${CAST[s.opponent].name}</h3><div class="slots">${tiles(s.match.opponent, 10)}</div>` : ""}
    ${play.freePractice ? "<p>同じ狙いで何度でも試せます。狙いを変えるときは「構え直す」を押してください。</p>" : goals(s)}
    <div class="group utility"><button data-action="help">${icon("help")}遊び方</button><button data-action="sound">${soundName} ${muted ? "OFF" : "ON"}</button>
    ${canVibrate && !play.board.reduced ? `<button data-action="vibration" aria-pressed="${vibration}">振動 ${vibration ? "ON" : "OFF"}</button>` : ""}</div>
    <button class="back" data-action="leave">${play.freePractice ? "自由練習を終える" : options.nextMode ? "レッスンを終えて本番へ" : "ゲームをやめる"}</button>`,
      '<button class="playbtn primary" data-action="close">再開</button>'
    );
  }
  function call() {
    if (!play || play.phase !== "ready" || play.sudden) return;
    const s = play.session,
      n = s.rules.throws,
      state = killState(s.shots, n);
    // Reuse pause, focus management and Escape, but put the choices directly
    // on the lane. The inert playfield cannot start aiming under a tap.
    const targets = KILLS.map((k) => {
      const { left, top } = play.board.position(k);
      return `<button data-kill="${k.id}" aria-label="${killPlaces[k.id]}の青" style="left:${left}%;top:${top}%"
        ${canCall(k.id, s.shots, n) ? "" : "disabled"}></button>`;
    });
    sheet(
      "青い的をタップ",
      `<div class="choices">${targets.join("")}</div>
      <p>残り ${state.remaining} 回　中心 <b>8点</b> ・ 外側 <b>7点</b><br>
      ほかは0点。針も少し速くなる。<br>
      ${state.mustRow ? "追加分は反対の高さだけ。" : "当てた段は左右とも閉鎖。"}</p>`,
      '<button class="action" data-kill="">宣言しない</button>'
    );
  }
  function scorecard(cumulative) {
    const { match, opponent } = play.session;
    const rows = [match.player, match.opponent].map((shots) => {
      let sum = 0;
      return shots.map((shot) => sum += shot.score);
    });
    const row = (name, shots, side) => {
      const cells = cumulative ? rows[side].map((points, i) =>
        `<i class="${points > rows[1 - side][i] ? "leading" : ""}">${points}</i>`).join("") : tiles(shots, shots.length);
      return `<span class="slots"><small>${name}</small>${cells}</span>`;
    };
    return `<span class="view">${cumulative ? "累計" : "各投"}　⇄　${cumulative ? "各投を見る" : "累計を見る"}</span>
      ${row("はじめ", match.player, 0)}${row(CAST[opponent].name, match.opponent, 1)}`;
  }

  function finish(result) {
    const { title, match, series, stats, total, maximum, rank, tutorial, completed } = result;
    const nextRank = rankTargets(total, maximum)[0];
    const progress = nextRank ? nextRank.rank + "まであと" + nextRank.need + "点" : "最高ランク達成！";
    const unlock = !locked && !adamUnlocked(storage) && recordAdamUnlock(result, storage);
    const gameResult = series?.games.at(-1);
    const victory = series?.winner || gameResult?.winner;
    const heading = tutorial ? "レッスン完了" : match ? (victory === "player" ? "勝利！" : "敗北") : "リザルト";
    const line = play.speak("summary", { victory });
    const best = play.best;
    if (!locked && !match && !tutorial && (best == null || total > best)) storage.setItem(recordKey(), String(total));
    sound.play((match ? victory === "player" : rank !== "D") ? "win" : "lose");
    sheet(
      heading,
      `<div class="results">
    ${
      match
        ? `<h3>はじめ　${match.playerTotal} – ${match.opponentTotal}　${CAST[options.opponent].name}</h3>
      ${match.suddenDeath ? `<p>サドンデス　${match.suddenDeath.rounds} 組目で決着</p>` : ""}
      ${series.bestOf === 3 ? `<p>ゲーム数　${series.wins.player} – ${series.wins.opponent}</p>` : ""}`
        : ""
    }
    ${
      completed
        ? `<div class="rank"><strong>${rank}</strong><span>${total}<small> / ${maximum} PT</small></span></div>
      <b class="earned-title">${title || "マキの1投レッスン"}</b>
      ${!match && !tutorial ? `<p class="rank-next">${progress}</p>` : ""}${best != null ? `<p>${total > best ? "自己ベスト更新！ " + best + " → " + total + "点" : "ベスト " + best + "点"}</p>` : ""}`
        : ""
    }
    ${unlock ? "<h3>アダムとの対戦を解放！</h3>" : ""}
    ${match ? `<button class="scorecard" data-action="scores" aria-label="累計点を表示" aria-pressed="false">${scorecard(false)}</button>
      <button class="review-label" data-action="review">${icon("target")} このゲームの着弾を見る</button>`
      : tutorial ? `<div class="slots">${tiles(play.session.shots, 1)}</div>` : reviewTiles(play.session.shots)}
    <p>赤6点×${stats.bulls}　青成功×${stats.killshots}　平均${stats.average}点</p>
    <p class="quote"></p></div>${goals(play.session, true)}`,
      locked && completed
        ? `<button class="playbtn primary" data-test="axe-action" data-action="confirm">${options.lessonContext ? "本番へ" : tutorial ? "戻る" : "結果を確定"}</button>
         ${options.allowRetry !== false ? '<button class="playbtn" data-test="axe-retry" data-action="start">もう一度</button>' : `<button class="back" data-test="axe-cancel" data-action="home">${tutorial || match ? "中止" : "記録せず戻る"}</button>`}`
        : completed
          ? '<button class="playbtn" data-action="home">タイトル</button><button class="playbtn primary" data-action="start">もう一度</button>'
          : '<button class="playbtn primary" data-action="next">次のゲーム</button>',
      false
    );
    if (locked && completed) {
      const confirm = modal.querySelector('[data-action="confirm"]');
      if (options.lessonContext === "first" && options.nextMode) {
        // 店の初回レッスンは終了方法にかかわらず選択済みのゲームへ進む。
        modal.querySelector('[data-action="home"]')?.remove();
        confirm.textContent = options.nextMode === "practice" ? "3投練習へ" : options.nextMode === "versus" ? "マキ戦へ" : "10投ゲームへ";
      } else if (options.visitFee) {
        confirm.textContent = "確定 " + options.visitFee;
      }
    }
    if (completed && !reducedMotion && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
      modal.querySelector(".rank strong").animate([
        { transform: "scale(1.45) rotate(-10deg)", opacity: 0 },
        { transform: "scale(.93)", offset: .72 },
        { transform: "scale(1)", opacity: 1 },
      ], { duration: 280, easing: "ease-out" });
    }
    if (locked) {
      game.querySelector(".exit").removeAttribute("data-test");
      if (!options.nextMode && !modal.querySelector('[data-test="axe-cancel"]')) {
        const back = document.createElement("button");
        back.className = "square";
        back.dataset.action = "home";
        back.dataset.test = "axe-cancel";
        back.setAttribute("aria-label", "結果を破棄して戻る");
        back.innerHTML = icon("close");
        modal.querySelector("header").append(back);
      }
    }
    const quote = modal.querySelector(".quote");
    if (line?.text) quote.textContent = wrapSpeech(line.text, 19);
    else quote.remove();
  }

  on(root, "click", (e) => {
    const btn = e.target.closest("button");
    if (!btn || busy) return;
    const { mode, action, key, value, kill } = btn.dataset;
    if (!mode && !action && !key && kill === undefined) return;
    if (action === "sound") {
      muted = !muted;
      sound.mute(muted);
    }
    sound.unlock();
    sound.play("tap");
    if (mode) {
      options = {
        mode,
        opponent: "hiyori",
        division: mode === "practice" ? "rec" : extra ? preset.division : "am",
        bestOf: 1,
        difficulty: "normal",
        gearId: "house",
      };
      if (mode === "free") {
        options = { mode: "practice", freePractice: true, opponent: null, gearId: preset?.gearId || "house" };
        start();
      } else if (extra && ["practice", "league"].includes(mode)) {
        options = { ...preset, mode, division: mode === "practice" ? "rec" : preset.division };
        start();
      } else if (mode === "lesson") {
        options = { mode: "practice", tutorial: true };
        start();
      } else setup();
    } else if (key) {
      options[key] = key === "bestOf" ? Number(value) : value;
      if (key === "opponent") {
        if (value === "adam") options.difficulty = "secret";
        else if (options.difficulty === "secret") options.difficulty = "normal";
      }
      setup(key !== "opponent");
      game.querySelector(`[data-key="${key}"][aria-pressed=true]`).focus({ preventScroll: true });
    } else if (kill !== undefined) {
      close();
      play.declare(kill || null);
    } else
      switch (action) {
        case "review":
          returnToPrevious = openReview(modal, sheet, play.session, Number(btn.dataset.index || 0));
          break;
        case "scores": {
          const cumulative = btn.getAttribute("aria-pressed") !== "true";
          btn.setAttribute("aria-pressed", String(cumulative));
          btn.innerHTML = scorecard(cumulative);
          break;
        }
        case "close":
          close();
          break;
        case "tune":
          setup(true);
          break;
        case "lineup":
          setup();
          break;
        case "menu":
          home();
          break;
        case "load-back":
          // A lesson that could not start is not a deliberate tutorial skip.
          if (locked) return exit({ ...new Session(preset).result(true), loadFailed: true });
          close();
          home();
          break;
        case "start":
          start();
          break;
        case "sound":
          if (play) btn.textContent = soundName + (muted ? " OFF" : " ON");
          else {
            btn.innerHTML = icon(muted ? "mute" : "sound");
            btn.setAttribute("aria-pressed", String(!muted));
          }
          break;
        case "vibration":
          vibration = !vibration;
          btn.textContent = vibration ? "振動 ON" : "振動 OFF";
          btn.setAttribute("aria-pressed", String(vibration));
          break;
        case "help":
          returnToPrevious = play && modal.open ? pause : close;
          sheet("遊び方", help, '<button class="playbtn" data-action="back">戻る</button>', false);
          break;
        case "back":
          back();
          break;
        case "exit":
          leaveTitle();
          break;
        case "resume":
          sound.pause(false);
          close();
          break;
        case "confirm":
          exit(play.session.result());
          break;
        case "quit":
          if (play.freePractice || (!options.nextMode && play.phase === "ready" && !play.session.shots.length)) {
            goHome();
            break;
          }
          askQuit();
          break;
        case "reset":
          play.reset();
          break;
        case "call":
          if (play?.phase === "ready" && !play.sudden) call();
          break;
        case "pause":
          pause();
          break;
        case "leave":
          if (play.freePractice) goHome();
          else askQuit();
          break;
        case "home":
          goHome();
          break;
        case "next":
          play.session.nextGame();
          play.turn();
          close();
          break;
      }
  });

  function askQuit() {
    sheet(
      options?.nextMode ? "レッスンを終えて本番へ進みますか？" : "ゲームをやめますか？",
      "<p>途中の記録は残りません。</p>",
      '<button class="playbtn" data-test="axe-quit-confirm" data-action="home">' + (options?.nextMode ? "本番へ" : "やめる") + '</button><button class="playbtn primary" data-action="close">続ける</button>'
    );
  }
  function goHome() {
    if (locked) return cancel();
    const result = play.session.result(game.dataset.phase !== "summary");
    play.destroy();
    play = null;
    close();
    if (!preset && window.parent !== window && location.origin !== "null") {
      window.parent.postMessage({ type: "axe-night-result", result }, location.origin);
    }
    home();
  }
  on(root, "keydown", (e) => {
    e.stopPropagation();
    if (e.key === "Tab") {
      const buttons = [...(modal.open ? modal : game).querySelectorAll("button:enabled,select")].filter(
        (n) => n.getClientRects().length
      );
      const first = buttons[0],
        last = buttons.at(-1);
      if (document.activeElement === (e.shiftKey ? first : last) || !buttons.includes(document.activeElement)) {
        e.preventDefault();
        (e.shiftKey ? last : first)?.focus();
      }
    }
    if (e.key !== "Escape" || e.repeat || busy) return;
    e.preventDefault();
    if (!modal.open && game.querySelector(".lineup")) {
      if (game.querySelector(".settings")) setup();
      else home();
    } else if (!modal.open) play ? pause() : leaveTitle();
    else if (modal.querySelector("[data-action=back]")) back();
    else if (modal.dataset.dismiss === "true") close();
    else if (modal.querySelector("[data-action=resume]")) {
      sound.pause(false);
      close();
    }
  });
  watchGameVisibility(() => {
    sound.pause(isInterrupted());
    if (isInterrupted() && play && !modal.open) pause();
  }, { signal: lifetime.signal });
  on(window, "blur", () => {
    if (play && !modal.open) pause();
  });
  root.focus({ preventScroll: true });
  if (locked) start();
  else home();
  return finished;
}
