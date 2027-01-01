// 同じサイトの /api/versus/ だけをこのプロセスへ転送する。ファイルは一切配信しない。
import { createServer } from "node:http";
import { pathToFileURL } from "node:url";
import { ROOM_RULES } from "../../remake/js/versus/room-version.js";
import { checkRules, createRooms, RoomError } from "./rooms.mjs";

const ACTIONS = /^\/api\/versus\/(create|join|state|stage|ready|step|stamp|submit|rematch|leave)$/;
const LIMIT = 4096;
async function body(req) {
  if (!/^application\/json(?:\s*;\s*charset=utf-8)?$/i.test(req.headers["content-type"] ?? "")) {
    throw new RoomError(415, "invalid");
  }
  const chunks = [];
  let size = 0;
  for await (const chunk of req.iterator({ destroyOnReturn: false })) {
    size += chunk.length;
    if (size > LIMIT) throw new RoomError(413, "invalid");
    chunks.push(chunk);
  }
  try {
    return JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(Buffer.concat(chunks)));
  } catch {
    throw new RoomError(400, "invalid");
  }
}

export function createRoomServer({ origin, clock = Date.now, game } = {}) {
  const rooms = createRooms();
  // 単一プロセス全体の上限。プロキシからの自己申告の IP は信用しない。
  let invites = 0, resetAt = 0;
  const server = createServer({ requestTimeout: 10_000, headersTimeout: 5_000 }, async (req, res) => {
    res.setHeader("Content-Type", "application/json; charset=utf-8");
    res.setHeader("Cache-Control", "no-store");
    res.setHeader("X-Content-Type-Options", "nosniff");
    try {
      const site = origin ?? "http://127.0.0.1:" + req.socket.localPort;
      // 別サイトで受け取った招待からもゲーム本体だけは開ける。APIは同じサイトから呼ぶ。
      const invite = game && req.method === "GET" && req.url.split("?")[0] === "/remake/versus.html"
        && req.headers["sec-fetch-mode"] === "navigate" && req.headers["sec-fetch-dest"] === "document";
      if (req.headers.host !== new URL(site).host || (req.headers.origin && req.headers.origin !== site)
          || (!invite && req.headers["sec-fetch-site"] && !["same-origin", "none"].includes(req.headers["sec-fetch-site"]))) {
        throw new RoomError(403, "forbidden");
      }
      if (req.method === "GET" && req.url === "/api/versus/status") {
        res.end(JSON.stringify({ ok: true, rules: ROOM_RULES, bench: true }));
        return;
      }
      if (game && (req.method === "GET" || req.method === "HEAD") && !req.url.startsWith("/api/")) {
        return game(req, res);
      }
      const action = req.method === "POST" && req.url.match(ACTIONS)?.[1];
      if (!action) throw new RoomError(404, "invalid");
      const data = await body(req);
      checkRules(data);
      const now = clock();
      if (action === "create" || action === "join") {
        if (now >= resetAt) { resetAt = now + 60_000; invites = 0; }
        if (++invites > 120) throw new RoomError(429, "busy");
      }
      res.end(JSON.stringify({ ...rooms.act(action, data, now), rules: ROOM_RULES }));
    } catch (error) {
      if (!req.complete) {
        res.setHeader("Connection", "close");
        req.resume();
      }
      res.statusCode = error instanceof RoomError ? error.status : 500;
      res.end(JSON.stringify({ error: error instanceof RoomError ? error.message : "busy" }));
    }
  });
  const sweep = setInterval(() => rooms.sweep(clock()), 30_000).unref();
  server.on("close", () => clearInterval(sweep));
  return server;
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const origin = new URL(process.env.VS_ORIGIN || "http://127.0.0.1:8911").origin;
  createRoomServer({ origin }).listen(8910, "127.0.0.1");
}
