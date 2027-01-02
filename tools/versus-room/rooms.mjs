// #6148 二つの席と、いま作っている一台だけを預かる。攻略のセーブは読まない。
import { ROOM_RULES, validBuild } from "../../remake/js/versus/room-version.js";
import { CRAFT_GRADES } from "../../remake/js/craft/rank-hud.js";
import { MAX_TAPS, STAMP_WINDOW, validStamp } from "../../remake/js/versus/stamps.js";
import { FIGHTER_NAMES, RIVALS, duelStage } from "../../remake/js/versus/rules.js";
import { STAGE_CAST } from "../../remake/js/versus/roster.js";
import { drawSeat, drawVenue, duelVenue, validBench } from "../../remake/js/versus/duel-panel.js";
import { compareEntries, isDuelEntry } from "../../remake/js/versus/duel-rules.js";
import { nextSeries, scoreSeries, startingSeries } from "../../remake/js/versus/duel-series.js";

const CHARACTERS = Object.keys(FIGHTER_NAMES);
const STAGES = STAGE_CAST.map(row => row.id);
const STEPS = ["water", "mix", "pack", "holes", "heat", "timer", "steam", "pull"];
const LETTERS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const MINUTE = 60_000;
const ONLINE = 15_000;
const COUNTDOWN = 3_000;

// Node と Worker 共通。合言葉の32文字と次の会場候補を等確率で選ぶ。
function randomInt(count) {
  const byte = new Uint8Array(1);
  do crypto.getRandomValues(byte); while (byte[0] >= 256 - 256 % count);
  return byte[0] % count;
}

export class RoomError extends Error {
  constructor(status, kind) {
    super(kind);
    this.status = status;
  }
}
function check(valid, status = 400, kind = "invalid") {
  if (!valid) throw new RoomError(status, kind);
}

export function checkRules(data) {
  check(data && typeof data === "object" && !Array.isArray(data));
  check(data.rules === ROOM_RULES && validBuild(data.build), 409, "version");
}

function roomCode(value) {
  check(typeof value === "string" && /^[A-HJ-NP-Z2-9]{6}$/i.test(value.trim()));
  return value.trim().toUpperCase();
}

// stages はその人がくじで引いた店。送ってこない更新前のゲームとは、店に登録された三人の審査員で遊ぶ。
function seat({ name, character, attempt, stages }, now) {
  check(stages === undefined || (Array.isArray(stages) && stages.length <= STAGES.length && stages.every(id => STAGES.includes(id))));
  check(attempt === undefined || (typeof attempt === "string" && /^[0-9a-f]{48}$/.test(attempt)));
  check(typeof name === "string" && CHARACTERS.includes(character));
  name = name.trim().normalize("NFC");
  check(name && [...name].length <= 10 && !/[<>\p{Control}\p{Bidi_Control}\p{Surrogate}\p{Zl}\p{Zp}]/u.test(name)
    && /[^\p{White_Space}\p{Default_Ignorable_Code_Point}]/u.test(name));
  const bytes = crypto.getRandomValues(new Uint8Array(24));
  const token = btoa(String.fromCharCode(...bytes)).replaceAll("+", "-").replaceAll("/", "_");
  return { token, name, character, last: now, attempt, stages };
}

// 二人のどちらかが持っている店は、同じ部屋で遊んでいる間だけ二人とも使える。
const sharedStages = room => STAGES.filter(id => room.rival.bench && room.players.some(p => p?.stages?.includes(id)));
const roomShops = room => [...RIVALS.map(shop => shop.id), ...sharedStages(room)];

// 受付直後の応答が届かなかった端末だけを元の席に戻す。鍵は snapshot には載せない。
function retry(room, side, data, now) {
  const p = room.players[side];
  check(p.attempt && p.attempt === data.attempt && p.character === data.character
    && typeof data.name === "string" && p.name === data.name.trim().normalize("NFC"), 409, "full");
  p.last = now;
  return snapshot(room, side, now);
}

function resetSeat(p) {
  Object.assign(p, { stamp: null, ready: false, rematch: false, step: null, grade: null, entry: null });
}
function reset(room, rival, now) {
  room.rival = rival;
  room.round++;
  room.start = null;
  room.result = null;
  room.receipt = undefined;
  room.deadline = now + 10 * MINUTE;
  for (const p of room.players) {
    if (p) resetSeat(p);
  }
}

export function expiresAt(room) {
  // 提供後に端末を閉じても、まだ作っている相手を退室させない。
  return Math.min(room.deadline, ...room.players.filter(p => p && !p.entry).map(p => p.last + 5 * MINUTE));
}
// 表示する連打数と、種類を変えても共通の送信上限を分ける。回数と時刻はサーバーで決める。
function recordStamp(self, id, now) {
  check(validStamp(id));
  const prev = self.stamp;
  const inWindow = prev && now - prev.start < 1000;
  const taps = inWindow ? prev.taps + 1 : 1;
  check(taps <= MAX_TAPS, 429, "rate");
  const repeat = prev?.id === id && now - prev.at <= STAMP_WINDOW;
  self.stamp = {
    id, at: now, seq: (prev?.seq ?? 0) + 1, count: repeat ? Math.min(prev.count + 1, 99) : 1,
    start: inWindow ? prev.start : now, taps,
  };
}
function snapshot(room, side, now) {
  const { code, players, round, rival, start, result } = room;
  const stamp = players[1 - side]?.stamp;
  const countdownMs = Math.max(0, (start ?? now) - now);
  const phase = result ? "result" : start === null ? "lobby" : countdownMs ? "countdown" : "playing";
  return {
    code, build: room.build, side, token: players[side].token, round, shop: rival.id, seat: rival.seat, phase, countdownMs,
    ...(rival.bench && { bench: rival.bench, stages: sharedStages(room) }),
    ...(stamp && now - stamp.at < 5000 && { stamp: { id: stamp.id, seq: stamp.seq, count: stamp.count } }),
    ...(room.series && { series: room.series }),
    players: players.map(p => p && ({
      name: p.name, character: p.character, ready: p.ready, step: p.step,
      ...(phase === "playing" && !p.entry && now - p.last < ONLINE && p.grade && { grade: p.grade }),
      submitted: !!p.entry, rematch: p.rematch, online: now - p.last < ONLINE,
    })),
    ...(result && { result, receipt: room.receipt, entries: players.map(p => p.entry) }),
  };
}

// 提出・開票・次戦への切り替えを分割しない。D1 の場合は該当する一室だけで実行する。
export function createRooms(rooms = new Map()) {
  function sweep(now) {
    for (const [code, room] of rooms) if (now >= expiresAt(room)) rooms.delete(code);
  }
  function act(action, data, now) {
    check(data && typeof data === "object" && !Array.isArray(data));
    if (action === "create") {
      check(duelStage(data.shop) && (!data.stages || validBench(data.bench)));
      const rival = duelVenue({ shop: data.shop, seat: data.seat, bench: data.stages && data.bench });
      check(data.seat == null || rival.seat === data.seat);
      const { bestOf = 1 } = data;
      check(bestOf === 1 || bestOf === 3);
      const requested = data.code === undefined ? undefined : roomCode(data.code);
      const asked = JSON.stringify([requested, bestOf, rival.id, rival.seat, rival.bench]);
      sweep(now);
      if (data.attempt) {
        for (const room of rooms.values()) {
          if (room.createAttempt !== data.attempt) continue;
          check(room.build === data.build, 409, "version");
          // 席の再取得を終えた後も、部屋が残る間は遅れて届いた同じ作成要求を拒む。
          check(room.players[0].attempt, 409, "forbidden");
          // 店は入室後に替えられるので、作成時に頼まれた内容どうしで比べる。
          check(room.asked === asked);
          return retry(room, 0, data, now);
        }
      }
      check(!rooms.has(requested), 409, "taken");
      check(rooms.size < 128, 503, "busy");
      let code = requested;
      while (!code || rooms.has(code)) {
        code = Array.from({ length: 6 }, () => LETTERS[randomInt(LETTERS.length)]).join("");
      }
      const room = { code, build: data.build, asked, createAttempt: data.attempt, round: 0, players: [seat(data, now), null] };
      if (bestOf === 3) room.series = startingSeries(rival.id);
      reset(room, rival, now);
      rooms.set(code, room);
      return snapshot(room, 0, now);
    }

    const code = roomCode(data.code);
    const room = rooms.get(code);
    if (!room || now >= expiresAt(room)) {
      rooms.delete(code);
      throw new RoomError(410, "expired");
    }
    // 参加・復帰・試合中の全操作で、席・期限・提出内容を変更する前に照合する。
    check(room.build === data.build, 409, "version");
    const { players } = room;
    if (action === "join") {
      if (players[1]) return retry(room, 1, data, now);
      check(!room.rival.bench || data.stages, 409, "version");
      players[1] = seat(data, now);
      resetSeat(players[1]);
      return snapshot(room, 1, now);
    }

    const side = players.findIndex(p => p && p.token === data.token);
    check(side !== -1, 403, "forbidden");
    const self = players[side];
    // 通常の席トークンで通信できたら、作成・参加時の再送用の鍵は役目を終える。
    self.attempt = undefined;
    // 再送や前の試合で遅れた通知で次の一台を上書きしない。
    if (action !== "state") {
      check(Number.isSafeInteger(data.round) && data.round > 0 && data.round <= room.round);
      // 再戦が成立する直前の画面からの退室だけ、次戦の準備前まで受け付ける。
      const leavingRematch = action === "leave" && data.afterRematch === true
        && data.round + 1 === room.round && room.start === null && !self.ready;
      if (data.round < room.round && !leavingRematch) return snapshot(room, side, now);
    }
    // 離席や再読み込みからの復帰後、最初の工程通知までは前の評価を出さない。
    if (now - self.last >= ONLINE || (action === "state" && data.resume === true)) self.grade = null;
    if (action === "leave") {
      rooms.delete(code);
      return { ok: true };
    } else if (action === "ready") {
      // 相手が店を替えたのと入れ違いに届いた分は、まだ見ていない店への返事なので数えない。
      if (data.shop === undefined || data.shop === room.rival.id) self.ready = true;
    } else if (action === "stage") {
      check(room.rival.bench && room.start === null, 409, "phase");
      const used = room.series?.shops.slice(0, -1) ?? [];
      check(roomShops(room).includes(data.shop) && !used.includes(data.shop));
      if (data.shop !== room.rival.id) {
        room.rival = drawVenue(data.shop);
        if (room.series) room.series = { ...room.series, shops: [...used, data.shop] };
        for (const p of players) if (p) p.ready = false;
      }
    } else if (action === "stamp") {
      check(room.start !== null && now >= room.start && !self.rematch, 409, "phase");
      recordStamp(self, data.id, now);
    } else if (action === "rematch") {
      check(room.result, 409, "phase");
      self.rematch = true;
    } else if (action === "step" || action === "submit") {
      check(room.start !== null && now >= room.start, 409, "phase");
      if (action === "step") {
        const index = STEPS.indexOf(data.step);
        check(index !== -1 && (data.grade === undefined || CRAFT_GRADES.includes(data.grade)));
        // 工程は戻さない。同じ工程でのランクの上昇・下降はどちらも表示する。
        if (!self.entry && index >= STEPS.indexOf(self.step)) {
          self.step = data.step;
          self.grade = data.grade ?? null;
        }
      } else if (!self.entry) {
        check(isDuelEntry(data.entry));
        if (players[1 - side].entry) {
          // 開票ごとに公開用の受取番号を発行する。両者の再接続・再送では同じ値を返す。
          room.receipt = crypto.randomUUID().replaceAll("-", "");
          room.result = compareEntries(room.rival, players[0].entry ?? data.entry, players[1].entry ?? data.entry, players);
          if (room.series) room.series = scoreSeries(room.series, room.result);
          room.deadline = now + 10 * MINUTE;
        }
        self.entry = data.entry;
      }
    } else check(action === "state");

    self.last = now;
    const together = players.every(p => p && now - p.last < ONLINE);
    if (together && room.result && players.every(p => p.rematch)) {
      const shops = roomShops(room);
      let shop;
      if (room.series) {
        room.series = nextSeries(room.series, randomInt, shops);
        shop = room.series.shops.at(-1);
      } else {
        const others = shops.filter(id => id !== room.rival.id);
        shop = others[randomInt(others.length)];
      }
      // 引き分けの取り直しは、前の一台と比べられるように同じ審査員のまま。
      reset(room, shop === room.rival.id ? room.rival
        : room.rival.bench ? drawVenue(shop) : duelVenue({ shop, seat: drawSeat() }), now);
    }
    if (together && room.start === null && players.every(p => p.ready)) {
      room.start = now + COUNTDOWN;
      room.deadline = room.start + 45 * MINUTE;
    }
    const reply = snapshot(room, side, now);
    if (action === "stamp") reply.sentStamp = { seq: self.stamp.seq, count: self.stamp.count };
    return reply;
  }
  return { act, sweep };
}
