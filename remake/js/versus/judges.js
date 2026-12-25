// 審査員データ。対戦相手を選ぶ画面・機材を選ぶ画面・作りパート（一時停止つき）の、どこから開いても同じ一枚を見せる。
// 載せるのは、票の計算（rules.js の appraise）に使う「吸い感」と「四つの味の好き度」だけ（2026-12-25 オーナー）。
// 審査員を横に並べ、同じ味を全員ぶん見比べられるようにする。何人いてもスクロールなしで収める。
import { el } from "../core/util.js";
import { DRAW_LEVELS } from "../core/judge-preferences.js";
import { GENRES } from "../core/flavor-genres.js";
import { judgePortrait } from "./guests.js";
import { FINAL, likingOf } from "./rules.js";

const PEEK_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true">'
  + '<circle cx="12" cy="7.5" r="3"/><path d="M6.5 19.5a5.5 5.5 0 0 1 11 0"/>'
  + '<circle cx="5.2" cy="10" r="2.2"/><path d="M1.8 19.5a3.7 3.7 0 0 1 4.8-3.4"/>'
  + '<circle cx="18.8" cy="10" r="2.2"/><path d="M22.2 19.5a3.7 3.7 0 0 0-4.8-3.4"/>'
  + '</svg>';

/** 選択画面の顔札とひとこと。 */
export function judgeEntries(rival) {
  return rival.judges.map(guest => ({
    id: guest.id, role: guest.code, name: guest.name, preference: guest.preference, comment: guest.comment,
    color: guest.color, portrait: judgePortrait(guest),
  }));
}

// 本編の審査員紹介と同じ4段階と印。
const LIKING = [["苦手", "▼"], ["ふつう", ""], ["好き", "♥"], ["大好き", "♥"]];
const steps = (count, lit) => el("span.sv-steps", { "aria-hidden": "true" }, Array.from({ length: count }, (_, i) => el(lit(i) ? "i.on" : "i")));

function judgeTable(judges) {
  const row = (label, cells, props = {}) => el("tr", props, [el("th", { scope: "row" }, label), ...cells]);
  return el("table", [
    el("thead", [el("tr", [el("td"), ...judges.map(guest => el("th", { scope: "col", style: { "--judge-color": guest.color } }, [
      el("span.sv-judge-face", [el("img", { src: judgePortrait(guest), alt: "", class: guest.code ? "shadow" : "" })]),
      el("b", guest.code ?? guest.name), guest.alias && el("small", guest.alias),
    ]))])]),
    el("tbody", [
      row("吸い感", judges.map(guest => el("td", { dataset: { level: "好き" } }, [
        el("b", "♥" + guest.feel), steps(DRAW_LEVELS.length, i => DRAW_LEVELS[i] === guest.feel),
      ])), { class: "sv-feel" }),
      ...Object.entries(GENRES).map(([id, { label, color, icon }]) => row([
        el("i", { "aria-hidden": "true", html: `<svg viewBox="0 0 24 24">${icon}</svg>` }), label,
      ], judges.map(guest => {
        const level = likingOf(guest, id), at = LIKING.findIndex(([name]) => name === level);
        return el("td", { dataset: { level } }, [el("b", LIKING[at][1] + level), steps(LIKING.length, i => i <= at)]);
      }), { style: { "--taste": color } })),
    ]),
  ]);
}

let activeSheet = null;

/** 審査員データを開く。作りパート中は作業台とタイマーを一時停止する。 */
export function openJudgesSheet(rival, { sound, onPause, pauseBench = false, trigger = null, keyboard = false } = {}) {
  if (!rival || activeSheet?.open) return null;
  sound?.("cursor");

  const bench = pauseBench ? document.querySelector("#screen > .bench:not(.done)") : null;
  const panel = bench?.querySelector(".bench-panel") || null;
  const prevInert = panel ? panel.inert : false;
  const prevHelpPaused = bench?.dataset.helpPaused;
  const prevVersusPaused = bench?.dataset.versusPaused;

  if (bench) {
    bench.dataset.versusPaused = "true";
    bench.dataset.helpPaused = "true";
    bench.dispatchEvent(new Event("versuspausechange"));
  }
  if (panel) panel.inert = true;
  if (pauseBench) {
    document.activeElement?.blur?.();
    window.dispatchEvent(new Event("blur"));
  }
  onPause?.(true);

  const closeButton = el("button.sv-judges-close", {
    type: "button", text: pauseBench ? "作業に戻る" : "閉じる",
    onclick: () => { sound?.("confirm"); dialog.close(); },
  });
  const dialog = el("dialog.sv-judges-sheet", { "aria-label": rival.name + "戦の審査員データ" }, [el("div", [
    el("header", [
      el("h2", "審査員データ"),
      pauseBench ? el("b", "一時停止中") : el("span", rival.id === FINAL.id ? "FINAL　" + rival.shop : rival.shop),
    ]),
    judgeTable(rival.judges),
    el("footer", [closeButton]),
  ])]);

  // 背景（backdrop）タップでも閉じられるようにする。カード内のタップは通さない。
  dialog.addEventListener("click", event => {
    if (event.target === dialog) {
      sound?.("cursor");
      dialog.close();
    }
  });
  dialog.addEventListener("keydown", event => {
    event.stopPropagation();
    if (event.repeat && (event.key === "Enter" || event.key === " ")) event.preventDefault();
  });

  let closed = false;
  function cleanup() {
    if (closed) return;
    closed = true;
    if (activeSheet === dialog) activeSheet = null;
    dialog.remove();
    if (panel?.isConnected) panel.inert = prevInert;
    if (bench?.isConnected) {
      if (prevHelpPaused === undefined) delete bench.dataset.helpPaused;
      else bench.dataset.helpPaused = prevHelpPaused;
      if (prevVersusPaused === undefined) delete bench.dataset.versusPaused;
      else bench.dataset.versusPaused = prevVersusPaused;
      bench.dispatchEvent(new Event("versuspausechange"));
    }
    onPause?.(false);
    // キーボード操作で開いた時だけトリガーへ戻す。ポインタ操作ではスペース誤爆を防ぐ。
    if (keyboard && trigger?.isConnected) trigger.focus({ preventScroll: true });
    else document.activeElement?.blur?.();
  }
  dialog.addEventListener("close", cleanup, { once: true });

  activeSheet = dialog;
  document.body.append(dialog);
  dialog.showModal();
  closeButton.focus({ preventScroll: true });

  return {
    dialog,
    close() {
      if (dialog.open) dialog.close();
      else cleanup();
    },
  };
}

/** 作りパート中に審査員データを開くボタンを外枠（.vt-shell）へ装着する。 */
export function mountCraftJudgesPeek(rival, { sound, onPause } = {}) {
  const host = document.querySelector(".vt-shell");
  if (!host || !rival) return () => {};
  host.querySelectorAll(".sv-judges-peek").forEach(node => node.remove());

  let sheet = null;
  const button = el("button.sv-judges-peek", {
    type: "button",
    "aria-label": "審査員データを見る（一時停止）",
    "aria-haspopup": "dialog",
    dataset: { test: "vs-judges-peek", rival: rival.id },
  }, [
    el("span.sv-peek-icon", { html: PEEK_ICON }),
    el("span", "審査員"),
  ]);
  button.addEventListener("pointerdown", event => {
    // 作業台側（カウントダウンのスキップや操作盤）へ押下を漏らさない。
    event.stopPropagation();
  });
  button.addEventListener("click", event => {
    event.stopPropagation();
    const vtc = host.querySelector(".vtc");
    if (!vtc || vtc.dataset.tut === "on" || vtc.dataset.result === "on" || vtc.dataset.verdict === "on") return;
    const count = vtc.querySelector(":scope > .vtc-count");
    if (count && !count.hidden) return;
    sheet = openJudgesSheet(rival, {
      sound, onPause, pauseBench: true, trigger: button, keyboard: event.detail === 0,
    });
  });

  host.append(button);
  return () => {
    sheet?.close();
    sheet = null;
    button.remove();
  };
}
