// 水煙VSと合言葉の部屋を一緒に起動する。ポートを渡した場合は従来どおり別のゲームサーバーを中継。
import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import { request } from "node:http";
import { extname } from "node:path";
import { createRoomServer } from "./server.mjs";

const port = process.argv[2] === undefined ? null : Number(process.argv[2]);
if (port !== null && (!Number.isInteger(port) || port < 1024 || port > 65535 || port === 8911)) {
  throw new Error("ゲーム側のポートを指定してください");
}

const gameFiles = [
  /^\/icon\.svg$/,
  // クリア後の予告とスタッフロールで使う画像。
  /^\/promo\/img\/[\w/-]+\.webp$/,
  /^\/data\/(characters|equipment|flavors|recipes)\.json$/,
  /^\/remake\/(versus\.html|versus\.webmanifest|pwa-icon-\d+\.png|build\.json|sw\.js)$/,
  /^\/remake\/data\/(broadcast|manifest)\.json$/,
  /^\/remake\/js(-[\w-]+)?\/[\w./-]+\.m?js$/,
  /^\/remake\/css\/[\w./-]+\.css$/,
  /^\/remake\/previews\/portrait-stage\/mob-art\.mjs$/,
  // ソース版の共通処理が ch4-camel-progress.js 経由で読み込む。
  /^\/remake\/camel-astra\/bond\.js$/,
  /^\/(remake\/(fonts|img|previews\/portrait-stage\/img)|assets\/(audio|backgrounds|ui|sprites|fonts))\/[\w./-]+\.(webp|png|jpg|svg|woff2|wav|bgm|ogg|mp3)$/,
];
const types = {
  ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".mjs": "text/javascript",
  ".css": "text/css", ".json": "application/json", ".webmanifest": "application/manifest+json",
  ".svg": "image/svg+xml", ".webp": "image/webp", ".jpg": "image/jpeg", ".png": "image/png",
  ".woff2": "font/woff2", ".wav": "audio/wav", ".ogg": "audio/ogg", ".mp3": "audio/mpeg",
};
async function localFile(path, req, res) {
  const file = new URL("../.." + path, import.meta.url);
  const info = await stat(file).catch(() => null);
  if (res.destroyed) return;
  if (!info?.isFile()) return res.writeHead(404).end();
  res.setHeader("Content-Type", types[extname(path)] || "application/octet-stream");
  res.setHeader("Content-Length", info.size);
  if (req.method === "HEAD") return res.end();
  const stream = createReadStream(file);
  stream.on("error", () => res.destroy());
  res.on("close", () => stream.destroy());
  stream.pipe(res);
}
function game(req, res) {
  const path = req.url.split("?")[0];
  if (path.includes("/.") || path.includes("//") || !gameFiles.some(re => re.test(path))) {
    res.writeHead(404).end();
    return;
  }
  res.setHeader("Cross-Origin-Resource-Policy", "same-origin");
  if (port === null) return localFile(path, req, res);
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
    upstream.on("error", () => res.destroy());
    upstream.pipe(res);
  });
  file.setTimeout(10_000, () => file.destroy());
  file.on("error", () => { if (!res.headersSent) res.writeHead(502).end(); });
  res.on("close", () => file.destroy());
  file.end();
}
const origin = new URL(process.env.VS_ORIGIN || "http://127.0.0.1:8911").origin;
createRoomServer({ game, origin }).listen(8911, "127.0.0.1", () => {
  console.log("水煙VS　" + origin + "/remake/versus.html");
});
