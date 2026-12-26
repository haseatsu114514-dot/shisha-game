// 開発中に2窓で試すための入口。ローカルのゲーム用サーバーから、水煙VSで必要なパスだけ中継する。
import { request } from "node:http";
import { createRoomServer } from "./server.mjs";

const port = Number(process.argv[2] || 8767);
if (!Number.isInteger(port) || port < 1024 || port > 65535 || port === 8911) throw new Error("ゲーム側のポートを指定してください");

const gameFiles = [
  /^\/icon\.svg$/,
  /^\/data\/(characters|equipment|flavors|recipes)\.json$/,
  /^\/remake\/(versus\.html|versus\.webmanifest|pwa-icon-\d+\.png|build\.json|sw\.js)$/,
  /^\/remake\/data\/(broadcast|manifest)\.json$/,
  /^\/remake\/js(-[\w-]+)?\/[\w./-]+\.m?js$/,
  /^\/remake\/css\/[\w./-]+\.css$/,
  /^\/remake\/previews\/portrait-stage\/mob-art\.mjs$/,
  // ソース版の共通処理が ch4-camel-progress.js 経由で読み込む。
  /^\/remake\/camel-astra\/bond\.js$/,
  /^\/(remake\/(fonts|img|previews\/portrait-stage\/img)|assets\/(audio|ui|sprites|fonts))\/[\w./-]+\.(webp|png|jpg|svg|woff2|wav|bgm|ogg|mp3)$/,
];
function game(req, res) {
  const path = req.url.split("?")[0];
  if (path.includes("/.") || path.includes("//") || !gameFiles.some(re => re.test(path))) {
    res.writeHead(404).end();
    return;
  }
  // 固定の宛先。Cookie、認証情報、クエリを転送せず、先方のリダイレクトもたどらない。
  const file = request({ hostname: "127.0.0.1", port, method: req.method, path }, upstream => {
    if (upstream.statusCode !== 200) {
      upstream.resume();
      res.writeHead(404).end();
      return;
    }
    for (const name of ["content-type", "content-length"]) {
      if (upstream.headers[name]) res.setHeader(name, upstream.headers[name]);
    }
    res.setHeader("Cross-Origin-Resource-Policy", "same-origin");
    upstream.on("error", () => res.destroy());
    upstream.pipe(res);
  });
  file.setTimeout(10_000, () => file.destroy());
  file.on("error", () => { if (!res.headersSent) res.writeHead(502).end(); });
  res.on("close", () => file.destroy());
  file.end();
}
createRoomServer({ game }).listen(8911, "127.0.0.1");
