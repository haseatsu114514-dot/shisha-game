// 公式ページからだけ固定の対戦先へ。招待URLや入力値から送信先を受け取らない。
const PUBLIC_ROOM_ORIGIN = "https://suien-versus-api.uranai-rokkon.chatgpt.site"; // 停止時は null
const page = globalThis.location;
export const roomOrigin = page?.origin === "https://haseatsu114514-dot.github.io"
  && page.pathname === "/shisha-game/remake/versus.html"
  ? PUBLIC_ROOM_ORIGIN
  : /(^|\.)github\.io\.?$/i.test(page?.hostname) ? null : "";

export function fetchRoom(action, options) {
  if (roomOrigin === null) throw new Error("network");
  return fetch(roomOrigin + "/api/versus/" + action, {
    ...options, mode: roomOrigin ? "cors" : "same-origin", credentials: "omit",
    redirect: "error", cache: "no-store", referrerPolicy: "no-referrer",
  });
}
