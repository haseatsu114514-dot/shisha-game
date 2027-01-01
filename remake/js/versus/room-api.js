// 合言葉や招待URLから送信先を受け取らない。公式ページだけ固定の対戦APIに接続する。
const page = globalThis.location;
const official = page?.origin === "https://haseatsu114514-dot.github.io"
  && page.pathname === "/shisha-game/remake/versus.html";
export const roomOrigin = official ? "https://suien-versus-api.atk9119.chatgpt.site"
  : /(^|\.)github\.io\.?$/i.test(page?.hostname) ? null : "";

export function fetchRoom(action, options) {
  if (roomOrigin === null) throw new Error("network");
  return fetch(roomOrigin + "/api/versus/" + action, {
    ...options, mode: official ? "cors" : "same-origin", credentials: "omit",
    redirect: "error", cache: "no-store", referrerPolicy: "no-referrer",
  });
}

// 対戦サーバーが動いているか。bench が付くのは、店の常連十人から引いた三人と、二人の店の共有に対応した版。
// つながらなかった時は覚えず、次に友達と遊ぶ時に確かめ直す。
let status;
export async function roomStatus() {
  try {
    if (status) return status;
    const response = await fetchRoom("status", { signal: AbortSignal.timeout(1500) });
    const reply = response.ok ? await response.json() : null;
    if (reply?.ok === true) status = reply;
    return status ?? null;
  } catch { return null; }
}
