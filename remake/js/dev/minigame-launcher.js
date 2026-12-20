// The debug menu calls the current game implementations directly. Results live only in memory.
import { LOADING_NOTICE_DELAY_MS } from "../core/module-loading.js";
import { realTime } from "./time-warp.js";
import { withMinigameStyles } from "../minigames/minigame-styles.js";
import { withSceneLoading } from "../core/ui.js";
import { config, newState, state } from "../core/state.js";
import { bgmDuckLevel, duckBgm, playBgm, requestedBgm, stopBgm } from "../core/audio.js";
import { DJ_SETS, djUrl } from "../minigames/dj.js";
import { CAMEL_CUPS } from "../minigames/camel-race-model.js";

const GAMES = [
  { id: "axe", label: "斧投げ", start: async (host, signal) => {
    const { runAxeThrow } = await import("../minigames/axe.js");
    if (signal.aborted) return;
    playBgm("bgm_axe");
    return runAxeThrow({ host, signal, mode: "practice", opponent: null });
  } },
  { id: "camel", label: "ラクダレース", start: async (host, signal) => {
    const { runCamelRace } = await import("../minigames/camel-chase.js");
    if (signal.aborted) return;
    return runCamelRace({ host, signal, tutorial: false, cups: CAMEL_CUPS.map(cup => cup.id) });
  } },
  // サンドボード（砂丘）は本編と同じ sandboard.js（iframe）で開くので、DJ・ろくろと同じく stage の外に出す。
  // 段は全部開き、ヌールにもなる（好敵手）にも最初から挑めるのがデバッグの意味（本編ではヌールに勝つと来る。
  // 2026-11-25 オーナー「デバッグからなると対戦できるようにしたい」）。旧 desert-naru の「なると直接対戦」は
  // 新UIに直接開始の指定方法が無いため、なるの札（EX）が最初から開いていることで代替する。
  { id: "desert", label: "サンドボード（砂丘）", fixed: true, start: async (host, signal) => {
    // 固定枠の裏に通常のロード表示が隠れるため、アプリから ready が届くまで枠内に出す。
    const notice = document.createElement("div");
    notice.className = "vn-loading";
    notice.setAttribute("role", "status");
    notice.style.cssText = "white-space:nowrap;font-size:14px";
    notice.textContent = "サンドボードを読み込み中…";
    const timer = realTime.setTimeout(() => host.append(notice), LOADING_NOTICE_DELAY_MS);
    const hide = () => { clearTimeout(timer); notice.remove(); };
    try {
      const { runSandboard } = await import("../minigames/sandboard.js");
      if (signal.aborted) return;
      await runSandboard({ host, signal, tutorial: false, tiers: ["easy", "normal", "hard"], tier: "normal", rivals: ["noor", "naru"], naruSlot: true, onReady: hide });
    } finally { hide(); }
  } },
  // DJ は iframe で開く。iPhone の Safari では、拡大縮小（transform）された #stage の中にある iframe が
  // 真っ黒に描かれてしまうことがあるため、デバッグでは stage の外（body 直下・画面いっぱい）に出して開く。
  ...DJ_SETS.map(set => ({ id: `dj-${set.id}`, label: `DJ ${set.name}`, fixed: true, djSet: set.id, start: async (host, signal) => {
    const { runDjSet } = await import("../minigames/dj.js");
    if (signal.aborted) return;
    return runDjSet({ host, signal, set: set.id, muted: !!(config.mute || config.muted), volume: config.bgmVolume });
  } })),
  // ろくろ（第3章東京の雲窯）も iframe なので、DJ と同じく stage の外に出して開く。段は全部選べる。焼いたハガルも段のクリアも記録しない（本編の状態に触れない）。
  { id: "rokuro", label: "ろくろ（雲窯）", fixed: true, start: async (host, signal) => {
    const { runRokuro } = await import("../minigames/rokuro.js");
    if (signal.aborted) return;
    return runRokuro({ host, signal, muted: !!(config.mute || config.muted), volume: config.seVolume, tiers: ["easy", "normal", "hard"], tier: "normal" });
  } },
  // 店内さんぽにはクリア判定がないので、DBG で終了・切り替えするまで開いておく。
  { id: "shop-walk", label: "店内さんぽ（3D）", fixed: true, start: (host, signal) => {
    const frame = document.createElement("iframe");
    frame.dataset.test = "shop-walk-frame";
    frame.title = "店内さんぽ（3D）";
    frame.src = new URL("../../previews/shop-walk/index.html", import.meta.url).href;
    frame.style.cssText = "display:block;width:100%;height:100%;border:0";
    host.append(frame);
    frame.focus();
    return new Promise(resolve => signal.addEventListener("abort", () => resolve(), { once: true }));
  } },
  // 縦画面の店番（looks/vertical/floor.js）。showScreen("vt-floor") で画面を差し替えるため replacesScreen 扱い。
  // discard: true で評判（flags._floor_rep）とギャラリー記録を一切書かず、結果は捨てる。
  // 旧・横画面の店番はデバッグに出さない（オーナー指示: デバッグは最新の店番だけ）。
  // 店舗は tonari / mukai（第3章）/ ドバイ（第4章）。BGM と来客候補は店舗定義から引く。
  // チュートリアルへの再入は、段取りが tonari 前提のため tonari だけ。
  ...[
    ["floor-vertical", "フロア営業（縦画面）", "tonari", 1],
    ["floor-vertical-mukai", "フロア営業（縦画面・ムカイ）", "mukai", 3],
    ["floor-vertical-dubai", "フロア営業（縦画面・ドバイ）", "dubai", 4],
  ].map(([id, label, venue, chapter]) => ({ id, label, replacesScreen: true, start: async (_host, signal) => {
    const isTonari = venue === "tonari";
    const [{ runVerticalFloor }, { floorVenue }, tonariFloor] = await Promise.all([
      import("../looks/vertical/floor.js"),
      import("../daily/floor-venues.js"),
      isTonari ? import("../daily/tonari-floor-view.js") : null,
    ]);
    if (signal.aborted) return;
    const startState = state;
    const isCurrent = () => !signal.aborted && state === startState;
    const venueDef = floorVenue(venue);
    playBgm(venueDef.bgm);
    const seed = Date.now() >>> 0;
    // tonari は従来どおり FLOOR_VISITORS から、他店はその店の visitors から選ぶ（他店に無い人物は解決できないため）
    const visitors = Object.keys((isTonari ? tonariFloor.FLOOR_VISITORS : venueDef.visitors) ?? {});
    const base = {
      venue, seed, level: 1, chapter, night: true,
      visitor: visitors.length ? visitors[seed % visitors.length] : null,
      discard: true, isCurrent, signal,
    };
    if (!isTonari) return runVerticalFloor({ ...base, offerTutorial: false });
    for (;;) {
      const result = await runVerticalFloor({ ...base, offerTutorial: true });
      if (!isCurrent() || !result || result.again !== "tutorial") return result;
      const tut = await runVerticalFloor({ ...base, tutorial: true });
      if (!isCurrent() || !tut) return null;
    }
  } })),
  { id: "tetsuko", label: "てつこといっしょ", replacesScreen: true, start: async (_host, signal) => {
    const value = newState();
    value.chapter = 3; value.phase = "daily"; value.day = 5;
    const { openTetsukoTime } = await import("../minigames/tetsuko-time.js");
    if (signal.aborted) return;
    return openTetsukoTime({ value, visitKey: "debug", signal });
  } },
  // ボドゲカフェは、本編と同じ本棚と卓を使い捨ての状態で開く試遊（TRF21。URL の ?trial=trpg と同じもの）。
  // 入口は1つに統一し、夜・物語（ready）から始める。昼（noon）は中の「試遊の設定」から選び直せる。
  { id: "trpg", label: "ボドゲカフェ（TRPG）", start: async (host, signal) => {
    const [{ mountTrpgTrial }, resources] = await withSceneLoading(Promise.all([
      import("../trpg/trial.js"), import("../trpg/index.js").then(m => m.loadTrpgShelf({ signal })),
      withMinigameStyles("trpg", signal, undefined, 15000),
    ]), "場面を準備しています…", { signal });
    if (signal.aborted) return;
    playBgm("bgm_trpg");
    return mountTrpgTrial(host, { preset: "ready", signal, resources, exitLabel: "試遊を閉じる" }).finished;
  } },
  // パッキースロット（daily/reel.js）。使い捨ての state で host に mount し、#fx・#modal を前面に出すため underFx 指定。
  { id: "slot", label: "パッキースロット", underFx: true, usesEphemeralState: true, start: async (host, signal) => {
    const { openDebugReel } = await import("./debug-reel.js");
    if (signal.aborted) return;
    return openDebugReel(host, signal);
  } },
  // シーシャくじ（daily/kuji.js ＋ kuji-reveal.js）。showScreen("shop") で本編の店シートへ載せ、縦の外枠（look-vertical-kuji.css）で写す。
  { id: "kuji", label: "シーシャくじ", replacesScreen: true, usesEphemeralState: true, start: async (host, signal) => {
    const { openDebugKuji } = await import("./debug-kuji.js");
    if (signal.aborted) return;
    return openDebugKuji(host, signal);
  } },
];

export const DEBUG_MINIGAMES = Object.freeze(GAMES.map(({ id, label }) => ({ id, label })));

export function mountMiniGameDebug() {
  const row = document.createElement("div");
  row.className = "dbg-row";
  let current = null;
  let epoch = 0;
  let bgmBefore = null;
  let duckBefore = 1;
  let screenBefore = null;
  let screenLost = false;

  const restoreAudio = () => {
    const key = bgmBefore;
    const duck = duckBefore;
    bgmBefore = null;
    duckBefore = 1;
    if (key) {
      playBgm(key);
      duckBgm(duck, 0);
    } else {
      stopBgm(0);
    }
  };

  for (const game of GAMES) {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = game.label;
    button.dataset.test = `debug-minigame-${game.id}`;
    button.onclick = async () => {
      const stage = document.getElementById("stage");
      const panel = document.querySelector("[data-test='debug-panel']");
      const toggle = document.querySelector("[data-test='debug-toggle']");
      if (!stage || !panel) return;
      epoch += 1;
      if (!current) {
        bgmBefore = requestedBgm();
        duckBefore = bgmDuckLevel();
        screenBefore = document.body?.dataset?.screen || null;
        screenLost = false;
      }
      current?.abort();
      document.querySelector("[data-test='debug-minigame-host']")?.remove();
      document.querySelector("[data-test='debug-minigame-close']")?.remove();
      stopBgm(0);
      if (game.replacesScreen || (game.usesEphemeralState && screenBefore !== "title")) screenLost = true;
      const controller = new AbortController();
      current = controller;
      const host = document.createElement("div");
      host.dataset.test = "debug-minigame-host";
      if (game.fixed) {
        // stage の拡大縮小の外に出す。ノッチ回避の幅は、stage 上のpxではなく画面のpxで渡す（dj.js の枠が参照する）。
        Object.assign(host.style, { position: "fixed", inset: "0", zIndex: "2147482000", background: "#100d18" });
        host.style.setProperty("--stage-safe-l", "env(safe-area-inset-left, 0px)");
        host.style.setProperty("--stage-safe-r", "env(safe-area-inset-right, 0px)");
        document.body.append(host);
      } else {
        Object.assign(host.style, { position: "absolute", inset: "0", zIndex: game.underFx ? "35" : "100", background: "#100d18" });
        if (!game.replacesScreen) stage.append(host);
      }
      const close = document.createElement("button");
      close.type = "button";
      const returnsToTitle = screenBefore === "title" || screenLost;
      close.textContent = returnsToTitle ? "ミニゲームを閉じる（タイトルへ）" : "ミニゲームを閉じる（元の画面へ）";
      close.dataset.test = "debug-minigame-close";
      close.style.marginBottom = "8px";
      close.onclick = async () => {
        controller.abort();
        host.remove();
        close.remove();
        if (current !== controller) return;
        const closeEpoch = ++epoch;
        current = null;
        panel.hidden = true;
        if (toggle) toggle.textContent = "DBG";
        if (screenLost) {
          const toTitle = screenBefore === "title";
          screenLost = false;
          screenBefore = null;
          if (toTitle) {
            const prevBgm = bgmBefore, prevDuck = duckBefore;
            bgmBefore = null;
            duckBefore = 1;
            try {
              const { showTitle } = await import("../scenes/title.js");
              if (current || epoch !== closeEpoch) return;
              showTitle();
              if (!prevBgm) stopBgm(0);
              else {
                if (prevBgm !== "title") playBgm(prevBgm);
                duckBgm(prevDuck, 0);
              }
              return;
            } catch {
              if (!current && epoch === closeEpoch) location.reload();
              return;
            }
          }
          restoreAudio();
          location.reload();
          return;
        }
        screenBefore = null;
        restoreAudio();
      };
      panel.prepend(close);
      panel.scrollTop = 0; // 一覧を下までスクロールして遊んだ後も、再度開いたときに終了ボタンを見せる。
      if (toggle) toggle.textContent = "DBG・終了";
      panel.hidden = true;
      // DJ の iframe が読み込まれなかった場合の見張り: 真っ黒なまま放置せず、直接開くリンクを出す。
      let watchTimer = null;
      if (game.djSet) {
        const deadline = realTime.now() + 10000;
        const checkFrame = () => {
          if (controller.signal.aborted || !host.isConnected) return;
          let loaded = false;
          try { loaded = !!host.querySelector("iframe")?.contentDocument?.querySelector("#dj-stage"); } catch { loaded = false; }
          if (loaded) return;
          if (realTime.now() < deadline) { watchTimer = realTime.setTimeout(checkFrame, 500); return; }
          host.replaceChildren();
          const note = document.createElement("p");
          note.style.cssText = "color:#f4f0e6;font:14px/1.6 system-ui,sans-serif;padding:24px 16px 8px;margin:0";
          note.textContent = "DJ の画面を読み込めませんでした。通信状態を確認するか、下のリンクから直接開いてください。";
          const link = document.createElement("a");
          link.href = djUrl(game.djSet, { muted: !!(config.mute || config.muted), volume: config.bgmVolume });
          link.textContent = "DJ を直接開く";
          link.style.cssText = "color:#a6e9e4;font:700 15px system-ui,sans-serif;padding:8px 16px";
          host.append(note, link);
        };
        watchTimer = realTime.setTimeout(checkFrame, 500);
      }
      try { await game.start(host, controller.signal); }
      catch (error) { if (!controller.signal.aborted) { host.textContent = `開始できませんでした: ${error.message}`; if (!host.isConnected) (game.fixed ? document.body : stage).append(host); } return; }
      finally { if (watchTimer) clearTimeout(watchTimer); }
      if (current === controller && !controller.signal.aborted) close.click();
    };
    row.append(button);
  }
  return row;
}
