// D1 では各リクエストが別の Worker に届く。判定はローカルと同じ rooms.mjs に任せる。
import { ROOM_RULES } from "../../remake/js/versus/room-version.js";
import { FIGHTER_NAMES, duelStage } from "../../remake/js/versus/rules.js";
import { duelVenue } from "../../remake/js/versus/duel-panel.js";
import { createRooms, expiresAt, RoomError } from "./rooms.mjs";

export function purgeExpired(db, now = Date.now()) {
  return db.prepare("DELETE FROM vs_rooms WHERE expires <= ?").bind(now).run();
}

async function invite(db, now) {
  // IP・端末情報を保存せず、作成・参加の受付枠を全 Worker で共有する。
  const { meta } = await db.prepare(`
    INSERT INTO vs_invites (id, reset_at, total) VALUES (1, ?, 1)
    ON CONFLICT (id) DO UPDATE SET
      total = CASE WHEN reset_at <= ? THEN 1 ELSE total + 1 END,
      reset_at = CASE WHEN reset_at <= ? THEN excluded.reset_at ELSE reset_at END
    WHERE reset_at <= ? OR total < 120
  `).bind(now + 60_000, now, now, now).run();
  if (!meta.changes) throw new RoomError(429, "busy");
  await purgeExpired(db, now);
}

function encode(room) {
  // 店・審査員は既存データから復元する。絵や台詞は保存しない。
  const { id, seat, bench } = room.rival;
  return JSON.stringify({ ...room, rules: ROOM_RULES, rival: { id, seat, bench } });
}

function decode(state) {
  const room = JSON.parse(state);
  if (room.rules !== ROOM_RULES) throw new RoomError(410, "expired");
  const { id: shop, seat, bench } = room.rival;
  if (!duelStage(shop) || room.players.some(p => p && !Object.hasOwn(FIGHTER_NAMES, p.character))) {
    throw new RoomError(410, "expired");
  }
  room.rival = duelVenue({ shop, seat, bench });
  return room;
}

export async function actStored(db, action, data, now = Date.now()) {
  const create = action === "create";
  if (create || action === "join") await invite(db, now);
  const key = create ? data?.attempt : data?.code;
  const lookup = create
    ? "SELECT state, version, expires FROM vs_rooms WHERE attempt = ?"
    : "SELECT state, version, expires FROM vs_rooms WHERE code = ?";
  // 送信が重なったら確定した最新版からやり直す。古い計算結果は返信しない。
  for (let i = 0; i < 5; i++) {
    const row = typeof key === "string"
      ? await db.prepare(lookup).bind(create ? key : key.trim().toUpperCase()).first() : null;
    if (row && row.expires <= now) {
      await purgeExpired(db, now);
      if (create) continue;
      throw new RoomError(410, "expired");
    }
    const rooms = new Map();
    const room = row && decode(row.state);
    if (room) {
      rooms.set(room.code, room);
      now = Math.max(now, ...room.players.map(p => p?.last ?? 0));
    }
    const last = room?.players.map(p => p?.last);
    const reply = createRooms(rooms).act(action, data, now);
    let write;
    if (!room) {
      const added = rooms.get(reply.code);
      // 部屋数の判定と挿入は一文。合言葉の重複や同じ作成要求の同時到着は再取得する。
      write = db.prepare(`
        INSERT OR IGNORE INTO vs_rooms (code, attempt, version, expires, state)
        SELECT ?, ?, ?, ?, ? WHERE (SELECT COUNT(*) FROM vs_rooms) < 128
      `).bind(added.code, added.createAttempt ?? null, crypto.randomUUID(), expiresAt(added), encode(added));
    } else if (!rooms.size) {
      write = db.prepare("DELETE FROM vs_rooms WHERE code = ? AND version = ?").bind(room.code, row.version);
    } else {
      // 1.2秒ごとの取得で在席時刻しか動かない間は書き込みをまとめる。
      if ((action === "state" || action === "step") && now - last[reply.side] < 5_000) {
        const self = room.players[reply.side];
        const touched = self.last;
        self.last = last[reply.side];
        if (encode(room) === row.state) return reply;
        self.last = touched;
      }
      const state = encode(room);
      if (state === row.state) return reply;
      write = db.prepare(`
        UPDATE vs_rooms SET state = ?, expires = ?, version = ? WHERE code = ? AND version = ?
      `).bind(state, expiresAt(room), crypto.randomUUID(), room.code, row.version);
    }
    if ((await write.run()).meta.changes) return reply;
    // 指定した合言葉を先に確保したのが同じ作成要求なら、次の周回で元の席を返す。
    if (create && !room && data.code !== undefined) {
      const owner = await db.prepare("SELECT attempt FROM vs_rooms WHERE code = ?").bind(reply.code).first();
      if (owner && (!data.attempt || owner.attempt !== data.attempt)) throw new RoomError(409, "taken");
    }
  }
  throw new RoomError(503, "busy");
}
