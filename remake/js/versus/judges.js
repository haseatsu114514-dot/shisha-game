// 審査員の好み一覧と、対戦中（機材選び・作りパート）の一時停止つきチラ見シート。
// 文言は rules.js / guests.js の既存データ（preference / comment / hint）のみを使う。
import { el } from "../core/util.js";
import { judgePortrait } from "./guests.js";
import { FINAL } from "./rules.js";

const PEEK_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true">'
  + '<circle cx="12" cy="7.5" r="3"/><path d="M6.5 19.5a5.5 5.5 0 0 1 11 0"/>'
  + '<circle cx="5.2" cy="10" r="2.2"/><path d="M1.8 19.5a3.7 3.7 0 0 1 4.8-3.4"/>'
  + '<circle cx="18.8" cy="10" r="2.2"/><path d="M22.2 19.5a3.7 3.7 0 0 0-4.8-3.4"/>'
  + '</svg>';

/** 選択画面・チラ見シート共通で使う審査員表示データ。味の内部ID（flavor）は出さない。 */
export function judgeEntries(rival) {
  const final = rival?.id === FINAL.id;
  return (rival?.judges || []).map(guest => ({
    id: guest.id,
    name: guest.name,
    role: final ? "店主" : guest.seat === "resident" ? "店の客" : guest.visitor ? "ゲスト" : "常連",
    visitor: !!guest.visitor,
    final,
    preference: guest.preference || "",
    comment: guest.comment || "",
    color: guest.color || "#f4c684",
    portrait: final ? `img/ui/face_icons/new/face_${guest.id}.webp` : judgePortrait(guest),
    silhouette: !final && !guest.visitor,
  }));
}

/** 最初に表示する審査員席。通常戦はヒント（別の味を待つ常連）を優先し、即座に判断材料を見せる。 */
export function defaultJudgeSeat(rival) {
  const judges = rival?.judges || [];
  const hinted = judges.findIndex(guest => guest.comment && guest.comment === rival.hint);
  return hinted >= 0 ? hinted : 0;
}

function judgeFace(entry) {
  return el("span.sv-icon", [
    el("img", { src: entry.portrait, alt: "", class: entry.silhouette ? "vs-regular" : "sv-guest" }),
  ]);
}

let activeSheet = null;

/** 審査員の好みをモーダルで表示する。作りパート中は作業台とタイマーを一時停止する。 */
export function openJudgesSheet(rival, { sound, onPause, pauseBench = false, trigger = null, keyboard = false } = {}) {
  if (!rival || activeSheet?.open) return null;
  sound?.("cursor");

  const entries = judgeEntries(rival);
  const final = rival.id === FINAL.id;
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

  const list = el("ol.sv-judges-list", entries.map(entry =>
    el("li", {
      dataset: { role: entry.final ? "owner" : entry.visitor ? "guest" : "regular" },
      style: { "--judge-color": entry.color },
    }, [
      judgeFace(entry),
      el("div.sv-judge-meta", [
        el("small", [el("b", entry.role), entry.name]),
        entry.preference && el("strong.sv-judge-pref-tag", entry.preference),
      ]),
      entry.comment && el("p.sv-judge-quote", entry.comment),
    ])));

  const closeLabel = pauseBench ? "作業に戻る" : "閉じる";
  const closeButton = el("button.sv-back.sv-judges-close", {
    type: "button", text: closeLabel,
    onclick: () => { sound?.("confirm"); dialog.close(); },
  });

  const card = el("div.sv-judges-card", [
    el("header", [
      el("div.sv-judges-heading", [
        el("small", rival.shop + "　" + rival.name),
        el("h2", [
          "審査員の好み",
          pauseBench && el("span.sv-paused-tag", "一時停止中"),
        ]),
      ]),
    ]),
    final && rival.hint && el("p.sv-judges-hint", rival.hint),
    list,
    closeButton,
  ]);

  const dialog = el("dialog.sv-judges-sheet", {
    dataset: { rival: rival.id, final: String(final) },
    "aria-label": rival.name + "戦の審査員の好み",
  }, [card]);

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
    "aria-label": "審査員の好みを見る（一時停止）",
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
