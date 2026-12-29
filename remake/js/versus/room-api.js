// 招待URLや入力値から送信先を受け取らない。公式版と本人限定の動作確認で同じ部屋を使う。
const SERVER = "https://suien-versus-api.uranai-rokkon.chatgpt.site";
const PUBLIC_ROOM_ORIGIN = SERVER; // 公開ページだけ受付を停止する場合は null
const page = globalThis.location;
const ownerSite = page?.origin === SERVER && page.pathname === "/remake/versus.html";
const official = page?.origin === "https://haseatsu114514-dot.github.io"
  && page.pathname === "/shisha-game/remake/versus.html";
export const roomOrigin = ownerSite ? SERVER : official ? PUBLIC_ROOM_ORIGIN
  : /(^|\.)github\.io\.?$/i.test(page?.hostname) ? null : "";

export function fetchRoom(action, options) {
  if (roomOrigin === null) throw new Error("network");
  // 本人限定サイト上だけ、そのサイト自身への通信にログイン状態が必要。
  return fetch(roomOrigin + "/api/versus/" + action, {
    ...options, mode: official ? "cors" : "same-origin",
    credentials: ownerSite ? "same-origin" : "omit",
    redirect: "error", cache: "no-store", referrerPolicy: ownerSite ? "origin" : "no-referrer",
  });
}
