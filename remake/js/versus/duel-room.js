import { ROOM_RULES, LEGACY_ROOM_RULES, ROOM_BUILD, roomInvite } from "./room-version.js";
import { duelStage, FIGHTER_NAMES } from "./rules.js";
import { fetchRoom, roomOrigin, roomStatus } from "./room-api.js";
import { validBench } from "./duel-panel.js";

export const ROOM_STAGES = { water: "水入れ", mix: "配合", pack: "詰め", holes: "穴あけ", heat: "炭焼き", timer: "蒸らし", steam: "雑念回避", pull: "吸い出し" };
export const ROOM_PARTS = Object.keys(ROOM_STAGES);

// 合言葉は部屋の入口。自分の席に戻る鍵は招待URLに載せず、このタブだけに持つ。
const KEY = "suien_versus_room_v2";
export const validCode = code => typeof code === "string" && /^[A-HJ-NP-Z2-9]{6}$/i.test(code.trim());
const validSeat = data => validCode(data?.code) && typeof data.token === "string" && /^[\w-]{32}$/.test(data.token);
const ended = reason => ["expired", "forbidden"].includes(reason);

export function savedRoom() {
  try {
    const seat = JSON.parse(sessionStorage.getItem(KEY));
    if (validSeat(seat) && (seat.build == null || seat.build === ROOM_BUILD)) return { code: seat.code, token: seat.token };
  } catch { /* 保存できないブラウザでは、開いている間だけ遊ぶ。 */ }
  return null;
}

function forget(seat) {
  // 古い部屋の応答が届いた時に、既に別の席へ移っていたら消さない。
  if (savedRoom()?.token !== seat.token) return;
  try { sessionStorage.removeItem(KEY); } catch { /* 保存不可 */ }
}

// ゲームとAPIは別配信。旧APIだと明示された場合だけ既存の部屋ルールで接続する。
// 新APIの拒否・通信エラーで旧ルールに切り替えない。
async function connectionRules(action, body) {
  const invite = roomInvite();
  if (action === "join" && invite?.[2] && invite[1].toUpperCase() === body.code.trim().toUpperCase()
      && invite[2] !== ROOM_BUILD) throw new Error("version");
  if (!roomOrigin) return ROOM_RULES;
  const api = await roomStatus();
  if (!api) throw new Error("network");
  if (api.rules === ROOM_RULES) return ROOM_RULES;
  if (api.rules !== LEGACY_ROOM_RULES) throw new Error("version");
  // 旧APIは相手の版を返せない。少なくとも古いタブで新しく対戦を始めない。
  await checkLatest();
  return LEGACY_ROOM_RULES;
}

async function checkLatest() {
  let latest;
  try {
    const response = await fetch("build.json?t=" + Date.now(), { cache: "no-store", signal: AbortSignal.timeout(3000) });
    if (response.ok) latest = (await response.json()).build;
  } catch { /* 通信失敗を版違いとして扱わない */ }
  if (!latest) throw new Error("network");
  if (latest !== ROOM_BUILD) throw new Error("version");
}

async function request(action, data, rules) {
  if (rules === LEGACY_ROOM_RULES && (action === "ready" || action === "rematch")) await checkLatest();
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 6000);
  let reply;
  try {
    const response = await fetchRoom(action, {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...data, rules, build: ROOM_BUILD }),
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
  if (reply?.rules !== rules) throw new Error("version");
  if (action !== "leave" && (rules === ROOM_RULES ? reply.build !== ROOM_BUILD : reply.build !== undefined)) {
    throw new Error("version");
  }
  if (action !== "leave") {
    if (!validSeat(reply) || !Array.isArray(reply.players) || !reply.players[reply.side]) throw new Error("network");
    if (!duelStage(reply.shop) || reply.players.some(p => p && !Object.hasOwn(FIGHTER_NAMES, p.character))) {
      throw new Error("version");
    }
  }
  return reply;
}

// 応答前に再読み込みされても同じ席を求められるよう、送信前にこのタブだけに控える。
const PENDING = "suien_versus_open_v2";
const RETRY_WINDOW = 5 * 60_000;
let pendingOpen;

function remember(value) {
  pendingOpen = value;
  try {
    if (value) sessionStorage.setItem(PENDING, JSON.stringify(value));
    else sessionStorage.removeItem(PENDING);
  } catch { /* 保存不可でも同じ画面では再試行できる。 */ }
}

function pending() {
  if (pendingOpen === undefined) {
    try { pendingOpen = JSON.parse(sessionStorage.getItem(PENDING)); }
    catch { remember(null); }
  }
  if (pendingOpen == null) return null;
  const { action, body, attempt, until } = pendingOpen;
  const left = until - Date.now();
  if ((pendingOpen.build == null || pendingOpen.build === ROOM_BUILD)
      && Number.isFinite(until) && left > 0 && left <= RETRY_WINDOW
      && typeof attempt === "string" && /^[0-9a-f]{48}$/.test(attempt)
      && typeof body?.name === "string" && typeof body.character === "string"
      && (action === "join" ? validCode(body.code)
        : action === "create" && typeof body.shop === "string" && (body.code === undefined || validCode(body.code))
          && (body.seat == null || typeof body.seat === "string") && (body.bench === undefined || validBench(body.bench))
          && [1, 3].includes(body.bestOf ?? 1))) {
    return pendingOpen;
  }
  remember(null);
  return null;
}

// メニューに渡すのは選択内容だけ。別の招待を開いた場合は新しい合言葉を優先。
export function pendingSelection(invite) {
  const current = pending();
  if (!current) return null;
  const { action, body } = current;
  if (invite && (action !== "join" || invite.toUpperCase() !== body.code)) return null;
  return selection(action, body);
}

// 入力順や省略された既定値に依存せず、作成・参加に必要な項目だけを控える。
function selection(action, { name, character, code, shop, seat, bench, bestOf = 1 }) {
  return action === "join" ? { name, character, code: code.trim().toUpperCase() }
    : { name, character, shop, seat: seat ?? undefined, ...(bench && { bench }), bestOf, ...(code && { code: code.trim().toUpperCase() }) };
}

function opening(action, body) {
  if (action === "state") return { ...body, resume: true };
  const current = pending();
  const choice = selection(action, body);
  if (current?.action !== action || JSON.stringify(current.body) !== JSON.stringify(choice)) {
    const bytes = crypto.getRandomValues(new Uint8Array(24));
    const attempt = Array.from(bytes, b => b.toString(16).padStart(2, "0")).join("");
    remember({ action, body: choice, attempt, build: ROOM_BUILD, until: Date.now() + RETRY_WINDOW });
  }
  return { ...body, attempt: pendingOpen.attempt };
}

export async function openRoom(action, body) {
  let state;
  const rules = await connectionRules(action, body);
  const data = opening(action, body);
  try {
    state = await request(action, data, rules);
  } catch (e) {
    if (pendingOpen && pendingOpen.attempt === data.attempt) {
      // 再送の応答も失った場合は、サーバーが席を更新した可能性がある。混雑中は元の試行を残す。
      if (e.message === "network") remember({ ...pendingOpen, until: Date.now() + RETRY_WINDOW });
      else if (!["busy", "version"].includes(e.message)) remember(null);
    }
    if (action === "state" && ended(e.message)) forget(body);
    throw e;
  }
  if (data.attempt && pendingOpen?.attempt === data.attempt) remember(null);
  const seat = { code: state.code, token: state.token };
  try { sessionStorage.setItem(KEY, JSON.stringify({ ...seat, build: ROOM_BUILD })); } catch { /* 保存不可 */ }

  // 一時的な切断では開票後も再戦できる。席が無効になった時だけ結果画面に知らせる。
  const endedSeat = new AbortController();
  let error = null, disposed = false, timer, progress, rematchRound;
  // 通信断からの復帰直後は既読位置だけを更新し、切断中の発言は再生しない。
  // タブの表示切替は別扱い: 非表示中は既読を進めず、戻った時に最新の1件を受け取る。
  let listener, seen = state.stamp?.seq ?? 0, interrupted = false, visibility = 0;
  let ignoredThrough = seen;
  function interrupt() { interrupted = true; }
  function onVisibility() {
    visibility++;
    if (!document.hidden && !disposed) poll();
  }
  window.addEventListener("offline", interrupt);
  document.addEventListener("visibilitychange", onVisibility);
  let queue = Promise.resolve(), checkPace;
  function dispose() {
    disposed = true;
    checkPace?.();
    listener = null;
    window.removeEventListener("offline", interrupt);
    document.removeEventListener("visibilitychange", onVisibility);
    clearTimeout(timer);
    window.removeEventListener("online", resume);
  }
  function stopIfEnded(reason) {
    // バージョン違いでは再読み込み後に復帰できるよう、タブの鍵を消さない。
    if (disposed || (!ended(reason) && reason !== "version")) return;
    error = reason;
    if (ended(reason)) forget(seat);
    dispose();
    endedSeat.abort(reason);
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
        // 通信断・ミュート中の発言は既読にして再生しない。非表示中や遅い応答では
        // 既読を進めず、表示に戻った次の取得でサーバーの保持期限内の最新1件を受け取る。
        const recover = interrupted || error;
        const shownAtStart = visibility, hiddenAtStart = document.hidden;
        interrupted = false;
        const started = performance.now();
        // 申込の応答が届く前に退室した場合も、どの試合で再戦を押したか区別する。
        if (kind === "rematch") rematchRound = data.round;
        const next = await request(kind, data, rules);
        if (disposed) throw new Error("expired");
        const roundChanged = state.round !== next.round;
        if (roundChanged || next.players[next.side]?.submitted) progress = null;
        const stamp = next.stamp;
        state = next;
        if (roundChanged) {
          seen = ignoredThrough = stamp?.seq ?? 0;
        } else if (stamp && stamp.seq > seen) {
          if (recover || interrupted || !listener) {
            seen = ignoredThrough = stamp.seq;
          } else if (!hiddenAtStart && shownAtStart === visibility && !document.hidden
              && performance.now() - started < 2500) {
            seen = stamp.seq;
            // 受信を切っていた間の連打を、次の一押しに足さない。
            const count = Math.min(stamp.count, stamp.seq - ignoredThrough);
            const receive = listener;
            queueMicrotask(() => { if (!disposed && listener === receive) receive(stamp.id, count); });
          }
          // 非表示・表示切替を跨いだ・遅い応答では未読のままにし、次回取得で受け取る。
        }
        error = null;
        return state;
      } catch (e) {
        if (disposed) throw e;
        error = e.message;
        stopIfEnded(error);
        throw e;
      } finally {
        checkPace?.();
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
      try {
        const reply = await request("stamp", { ...seat, round, id }, rules);
        return !disposed && reply.round === round && state.round === round && reply.sentStamp;
      } catch (e) {
        stopIfEnded(e.message);
        throw e;
      }
    },
    step(step, grade) {
      // パート移動は即送信。工程内のランク変動は次の定期取得までの一件にまとめる。
      const moved = step !== progress?.step;
      progress = { step, grade: grade || undefined };
      if (moved) poll();
    },
    // 次へ進んでよいのは、相手が今終えたパートに入ってから。機材選びはパート0。
    // 進捗は部屋の定期取得で再判定する。表示用の「離席中」等で到達済みの工程を巻き戻さない。
    waitForOpponent(finished, onWait) {
      if (disposed) return;
      // 描画を挟まなかった工程も相手に知らせる。互いに未通知のまま待つのを防ぐ。
      if (progress?.step !== finished) this.step(finished);
      return new Promise(resolve => {
        checkPace = () => {
          const other = state.players[1 - state.side];
          if (disposed || other.submitted || ROOM_PARTS.indexOf(other.step) >= ROOM_PARTS.indexOf(finished)) {
            checkPace = null;
            resolve();
          } else {
            onWait(other);
          }
        };
        checkPace();
      });
    },
    requestLeave() {
      // 待機を解除して制作を中断し、通常の退室経路で一度だけ leave を送る。
      endedSeat.abort("left");
      dispose();
    },
    async close() {
      if (endedSeat.signal.aborted && endedSeat.signal.reason !== "left") return;
      dispose();
      forget(seat);
      const { round, side, phase } = state;
      const afterRematch = phase === "result" && (rematchRound === round || state.players[side].rematch);
      try {
        const reply = await request("leave", { ...seat, round, afterRematch }, rules);
        // 更新前の対戦APIは古い番号に現在の状態を返す。直後のロビーで本人が未準備の時だけ一度送り直す。
        if (afterRematch && reply.round === round + 1 && reply.phase === "lobby"
            && reply.code === seat.code && reply.token === seat.token && reply.side === side
            && reply.players?.[side]?.ready === false) {
          await request("leave", { ...seat, round: reply.round }, rules);
        }
      } catch { /* 通信できなくてもこのタブでは退室する。 */ }
    },
    dispose,
  };
}
