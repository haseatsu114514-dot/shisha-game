// 公開中の水煙VSから、合言葉の部屋だけを受け付ける。ゲーム本体とセーブの置き場所は変えない。
import { actStored } from "./room-store.mjs";
import { ROOM_RULES } from "../../remake/js/versus/room-version.js";
import { checkRules, RoomError } from "./rooms.mjs";

const GAME = "https://haseatsu114514-dot.github.io/shisha-game/remake/versus.html";
const ORIGIN = new URL(GAME).origin;
const ACTION = /^\/api\/versus\/(create|join|state|stage|ready|step|stamp|submit|rematch|leave)$/;
const MAX_BYTES = 4096;

async function readAction(req) {
  if (!/^application\/json(?:\s*;\s*charset=utf-8)?$/i.test(req.headers.get("Content-Type") ?? "")) {
    throw new RoomError(415, "invalid");
  }
  // Content-Length のないリクエストも同じ上限で打ち切る。
  if (Number(req.headers.get("Content-Length")) > MAX_BYTES) throw new RoomError(413, "invalid");
  const bytes = new Uint8Array(MAX_BYTES);
  let offset = 0;
  if (req.body) {
    for await (const chunk of req.body) {
      if (offset + chunk.byteLength > MAX_BYTES) throw new RoomError(413, "invalid");
      bytes.set(chunk, offset);
      offset += chunk.byteLength;
    }
  }
  try {
    return JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes.subarray(0, offset)));
  } catch {
    throw new RoomError(400, "invalid");
  }
}

export default {
  async fetch(req, env) {
    const { pathname, search } = new URL(req.url);
    const origin = req.headers.get("Origin");
    const allowed = origin === ORIGIN;
    const headers = {
      "Cache-Control": "no-store", "Vary": "Origin", "X-Content-Type-Options": "nosniff",
      "Referrer-Policy": "no-referrer", "X-Robots-Tag": "noindex",
    };
    if (allowed) headers["Access-Control-Allow-Origin"] = origin;
    const json = (value, status = 200) => Response.json(value, { headers, status });
    if (req.method === "GET" && pathname === "/" && !search) {
      return new Response(null, { status: 302, headers: { ...headers, Location: GAME } });
    }
    // 合言葉と各席の鍵はJSON本文で受け取り、URL・ログには入れない。
    if (search) return json({ error: "invalid" }, 400);
    if (req.method === "GET" && pathname === "/api/versus/status") {
      if (origin && !allowed) return json({ error: "forbidden" }, 403);
      try {
        await env.DB.prepare("SELECT 1 FROM vs_rooms LIMIT 1").first();
        return json({ ok: true, rules: ROOM_RULES, bench: true });
      } catch { return json({ error: "busy" }, 503); }
    }
    const action = ACTION.exec(pathname)?.[1];
    if (!action) return json({ error: "invalid" }, 404);
    if (!allowed) return json({ error: "forbidden" }, 403);
    if (req.method === "OPTIONS" && req.headers.get("Access-Control-Request-Method") === "POST") {
      return new Response(null, { status: 204, headers: {
        ...headers, "Access-Control-Allow-Methods": "POST", "Access-Control-Allow-Headers": "Content-Type",
        "Access-Control-Max-Age": "600",
      } });
    }
    if (req.method !== "POST") return json({ error: "invalid" }, 405);
    try {
      const data = await readAction(req);
      checkRules(data);
      return json({ ...await actStored(env.DB, action, data), rules: ROOM_RULES });
    } catch (error) {
      if (error instanceof RoomError) return json({ error: error.message }, error.status);
      return json({ error: "busy" }, 503);
    }
  },
};
