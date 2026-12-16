import { on } from "./bus.js";
import { el } from "./util.js";

const VISIBLE_MS = 2000;
let installed = false;

export function installAutosaveNotice() {
  if (installed) return;
  installed = true;

  // 縦の外枠を移行・ミニゲーム中に畳んでも、通知は同じ位置に出せる。
  const status = el("div.vt-autosave", { role: "status", dataset: { test: "autosave-notice" } });
  document.body.append(status);
  let timer;
  const dismiss = () => {
    clearTimeout(timer);
    status.textContent = "";
  };
  // オートセーブは寝て日付が変わる時・章や大会の区切りだけ（core/state.js の save。#4716 OPF01）。地図のセーブは「セーブしました」。
  const show = (text) => {
    if (document.hidden || document.documentElement.dataset.vt !== "on" || document.body.dataset.screen === "title") return;
    // 続けて保存しても、同じ印を出し直さず表示時間だけ延ばす。
    if (status.textContent !== text) status.replaceChildren(el("i.vt-save-mark", { "aria-hidden": "true" }), text);
    clearTimeout(timer);
    timer = setTimeout(dismiss, VISIBLE_MS);
  };
  on("autosave-saved", () => show("オートセーブしました"));
  on("manual-saved", () => show("セーブしました"));
  on("save-failed", dismiss);
  on("save-conflict", dismiss);
  on("state-replaced", dismiss);
  document.addEventListener("visibilitychange", () => { if (document.hidden) dismiss(); });
}
