import { el } from "../core/util.js";

// 埋め込みでは読み出し自体が拒否されるほか、読み出せても書き込めない端末がある。
// 進行キーには触らない。他のタブの storage イベントからこの点検を呼ばない。
export function canSaveHere() {
  const key = "suien_vs_check_" + Math.random().toString(36).slice(2);
  try {
    const store = window.localStorage;
    store.setItem(key, "1");
    try { return store.getItem(key) === "1"; }
    finally { store.removeItem(key); }
  } catch { return false; }
}

// 共有用URLに戻すとまた埋め込みになる。招待と挑戦状を含め、ゲーム自身のURLを使う。
export function directLink(text) {
  const url = new URL(location.href);
  url.searchParams.delete("v");
  return el("a.sv-direct", { href: url.href, target: "_blank", rel: "noopener noreferrer", text });
}

export function showSaveGuide(note) {
  if (!note || canSaveHere()) return;
  note.setAttribute("role", "status");
  note.replaceChildren(el("strong", "この画面では進行を保存できません"), el("br"),
    ...(window.top !== window
      ? [directLink("ゲームを別タブで開く"), el("br"), "今のプレイは別タブに移せません"]
      : ["ブラウザの保存設定を確認して", el("br"), "SafariかChromeで開き直してください"]));
}
