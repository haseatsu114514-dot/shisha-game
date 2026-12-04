// 公開版は頻繁に更新されるため、コードと台詞を Cache Storage に保存しない。
self.addEventListener("install", (event) => {
  event.waitUntil(self.skipWaiting());
});

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== self.location.origin) return;
  // 画像・音声は通常のブラウザ経路を保つ。毎回 SW から取り直す必要はなく、
  // 画像の失敗・遅延を扱う呼び出し側の通信にも介入しない。
  if (request.mode !== "navigate" && !/\.(?:html?|m?js|css|json|woff2)$/i.test(url.pathname)) return;
  // 公開版のフォントは ?v= に中身のハッシュ（16桁の16進）を持つ（stamp_deploy.py）。中身が同じなら
  // 公開をまたいでも URL が同じなので、Pages の max-age・ETag によるキャッシュを使う（#4610）。
  // 手元の ?v=20261122 などは今までどおり取り直し、作り直したフォントがすぐ反映されるようにする。
  if (/\.woff2$/i.test(url.pathname) && /^[0-9a-f]{16}$/.test(url.searchParams.get("v") || "")) return;
  // stamp_deploy.py gives published scripts/styles a new URL for each build.
  if (request.mode !== "navigate" && url.href.startsWith(self.registration.scope)) {
    const rel = url.href.slice(self.registration.scope.length).split("?")[0];
    if (/^js-[\w-]+\/.+\.m?js$/.test(rel)) return;
    if (url.searchParams.get("v") && (/^css\/.+\.css$/.test(rel) || rel === "js/page-boot.js")) return;
  }
  // core/data.js・chapter-data.js・trpg は no-cache で必ず再検証する。
  // すでに鮮度を指定した通信は再発行せず、その cache・signal 等を尊重する。
  if (["no-cache", "no-store", "reload"].includes(request.cache)) return;
  event.respondWith(fetch(new Request(request, { cache: "no-store" })));
});
