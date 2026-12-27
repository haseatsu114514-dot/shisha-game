// 合言葉は部屋の入口。自分の席に戻る鍵は招待URLに載せず、このタブだけに持つ。
const KEY = "suien_versus_room_v1";
export const validCode = code => typeof code === "string" && /^[A-HJ-NP-Z2-9]{6}$/i.test(code.trim());
const validSeat = data => validCode(data?.code) && typeof data.token === "string" && /^[\w-]{32}$/.test(data.token);
const ended = reason => ["expired", "forbidden"].includes(reason);

export function savedRoom() {
  try {
    const seat = JSON.parse(sessionStorage.getItem(KEY));
    if (validSeat(seat)) return { code: seat.code, token: seat.token };
  } catch { /* 保存できないブラウザでは、開いている間だけ遊ぶ。 */ }
  return null;
}

function forget(seat) {
  // 古い部屋の応答が届いた時に、既に別の席へ移っていたら消さない。
  if (savedRoom()?.token !== seat.token) return;
  try { sessionStorage.removeItem(KEY); } catch { /* 保存不可 */ }
}

async function request(action, data) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 6000);
  let reply;
  try {
    const response = await fetch("/api/versus/" + action, {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(data),
      mode: "same-origin", credentials: "omit", redirect: "error", cache: "no-store",
      signal: controller.signal, keepalive: action === "leave",
    });
    reply = await response.json();
    if (!response.ok && !reply?.error) throw new Error();
  } catch {
    throw new Error("network");
  } finally {
    clearTimeout(timeout);
  }
  if (typeof reply?.error === "string") throw new Error(reply.error);
  if (action !== "leave" && (!validSeat(reply) || !Array.isArray(reply.players))) throw new Error("network");
  return reply;
}

export async function openRoom(action, body) {
  let state;
  try {
    state = await request(action, action === "state" ? { ...body, resume: true } : body);
  } catch (e) {
    if (action === "state" && ended(e.message)) forget(body);
    throw e;
  }
  const seat = { code: state.code, token: state.token };
  try { sessionStorage.setItem(KEY, JSON.stringify(seat)); } catch { /* 保存不可 */ }

  // 一時的な切断では開票後も再戦できる。席が無効になった時だけ結果画面に知らせる。
  const endedSeat = new AbortController();
  let error = null, disposed = false, timer, progress;
  // 復帰直後は既読位置だけを更新。非表示中・通信断中の発言は再生しない。
  let listener, seen = state.stamp?.seq ?? 0, interrupted = false;
  let ignoredThrough = seen;
  function interrupt() { interrupted = true; }
  window.addEventListener("offline", interrupt);
  document.addEventListener("visibilitychange", interrupt);
  let queue = Promise.resolve();
  function dispose() {
    disposed = true;
    listener = null;
    window.removeEventListener("offline", interrupt);
    document.removeEventListener("visibilitychange", interrupt);
    clearTimeout(timer);
    window.removeEventListener("online", resume);
  }
  function resume() {
    interrupt();
    poll();
  }
  function poll() {
    // 制作中は定期取得を兼ねて最新の工程と暫定ランクを知らせる。切断時も次回で追いつく。
    send(progress ? "step" : "state", progress).catch(() => {});
  }
  // 取得と操作は一つずつ送る。遅い応答で提出や開票が巻き戻らないようにする。
  function send(kind, payload = {}) {
    const data = { ...payload, ...seat, round: state.round };
    clearTimeout(timer);
    const pending = queue.catch(() => {}).then(async () => {
      if (disposed) throw new Error(error || "expired");
      try {
        // 通信中の離席を応答で消さない。復帰後に始めた最初の取得で既読にする。
        const resuming = interrupted || document.hidden || error;
        interrupted = false;
        const started = performance.now();
        const next = await request(kind, data);
        if (disposed) throw new Error("expired");
        if (state.round !== next.round) seen = ignoredThrough = 0;
        if (state.round !== next.round || next.players[next.side]?.submitted) progress = null;
        const stamp = next.stamp;
        const fresh = stamp && stamp.seq > seen && !resuming && !interrupted && !document.hidden
          && performance.now() - started < 2500 && next.round === state.round;
        if (stamp) seen = stamp.seq;
        state = next;
        if (fresh && listener) {
          // 受信を切っていた間の連打を、次の一押しに足さない。
          const count = Math.min(stamp.count, stamp.seq - ignoredThrough);
          const receive = listener;
          queueMicrotask(() => { if (!disposed && listener === receive) receive(stamp.id, count); });
        } else if (!listener || resuming || interrupted || document.hidden) ignoredThrough = seen;
        error = null;
        return state;
      } catch (e) {
        if (disposed) throw e;
        error = e.message;
        if (ended(error)) {
          forget(seat);
          dispose();
          endedSeat.abort(error);
        }
        throw e;
      } finally {
        if (!disposed && queue === pending) timer = setTimeout(poll, 1200);
      }
    });
    queue = pending;
    return pending;
  }
  window.addEventListener("online", resume);
  timer = setTimeout(poll, 1200);
  return {
    get state() { return state; },
    ended: endedSeat.signal,
    get error() { return error; },
    send,
    onStamp(fn) {
      // ミュート解除の直前に届いた分も含めて既読にする。
      if (fn && listener === null) resume();
      listener = fn;
      if (!fn) ignoredThrough = seen;
    },
    // 進行の送信列を待たせず、古いスナップショットも反映しない。
    async stamp(id) {
      if (disposed || error || navigator.onLine === false) return false;
      const round = state.round;
      const reply = await request("stamp", { ...seat, round, id });
      return !disposed && reply.round === round && state.round === round && reply.sentStamp;
    },
    step(step, grade) {
      // パート移動は即送信。工程内のランク変動は次の定期取得までの一件にまとめる。
      const moved = step !== progress?.step;
      progress = { step, grade: grade || undefined };
      if (moved) poll();
    },
    close() {
      if (endedSeat.signal.aborted) return;
      dispose();
      forget(seat);
      return request("leave", { ...seat, round: state.round }).catch(() => {});
    },
    dispose,
  };
}
