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
    state = await request(action, body);
  } catch (e) {
    if (action === "state" && ended(e.message)) forget(body);
    throw e;
  }
  const seat = { code: state.code, token: state.token };
  try { sessionStorage.setItem(KEY, JSON.stringify(seat)); } catch { /* 保存不可 */ }

  // 一時的な切断では開票後も再戦できる。席が無効になった時だけ結果画面に知らせる。
  const endedSeat = new AbortController();
  let error = null, disposed = false, timer;
  let queue = Promise.resolve();
  function dispose() {
    disposed = true;
    clearTimeout(timer);
    window.removeEventListener("online", poll);
  }
  function poll() {
    send("state").catch(() => {}); // 一時的な切断なら鍵を保持して次回も試す。
  }
  // 取得と操作は一つずつ送る。遅い応答で提出や開票が巻き戻らないようにする。
  function send(kind, payload = {}) {
    const data = { ...payload, ...seat, round: state.round };
    clearTimeout(timer);
    const pending = queue.catch(() => {}).then(async () => {
      if (disposed) throw new Error(error || "expired");
      try {
        const next = await request(kind, data);
        if (disposed) throw new Error("expired");
        state = next;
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
  window.addEventListener("online", poll);
  timer = setTimeout(poll, 1200);
  return {
    get state() { return state; },
    ended: endedSeat.signal,
    get error() { return error; },
    send,
    step(step) { send("step", { step }).catch(() => {}); },
    close() {
      if (endedSeat.signal.aborted) return;
      dispose();
      forget(seat);
      return request("leave", { ...seat, round: state.round }).catch(() => {});
    },
    dispose,
  };
}
