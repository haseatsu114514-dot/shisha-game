import { el } from "../core/util.js";
import { STAMPS, MAX_TAPS, STAMP_WINDOW, validStamp } from "./stamps.js";

const KEY = "suien_vs_stamp_mute";

function sticker(id, character) {
  const art = el("img.vd-emote", {
    src: `img/ui/versus/stamps/${character}-${id}.webp`, alt: "", draggable: "false",
  });
  // 回線が不安定でも台詞と連打の操作は残す。
  art.onerror = () => { art.style.visibility = "hidden"; };
  return el("span.vd-sticker", { dataset: { stamp: id } }, [
    art, el("b", STAMPS[character][id]),
  ]);
}

// 一台ごとに生成。開票中と自分の連打中は相手の最新の1件だけ保留する。
export function createStamps(players, side, room) {
  let muted = false, disposed = false, voting = false, pending, hide, reaction;
  let lastTap = -Infinity, lastId, localCount = 0, taps = 0, windowStart = -Infinity;
  let sent = 0, cleared = 0, shown = 0;
  const character = players[side].character;
  let last = -Infinity, phase = "start";
  try { muted = localStorage.getItem(KEY) === "1"; } catch { /* この試合だけ */ }
  const bubble = el("div.vd-bubble", { role: "status" });
  const trigger = el("button.vd-stamp-open", { type: "button", "aria-label": "スタンプ", "aria-haspopup": "dialog",
    html: '<svg viewBox="0 0 32 28" aria-hidden="true"><path fill="currentColor" d="M2 5Q2 1 7 1H25Q30 1 30 6V16Q30 21 25 21H14L6 27L7 21Q2 21 2 16Z"/><path stroke="#36184d" stroke-width="3" stroke-linecap="round" d="M9 11h.2m6.8 0h.2m6.8 0h.2"/></svg><b>スタンプ</b>' });
  const mute = el("button", { type: "button" });
  function updateMute() {
    mute.textContent = muted ? "受信 OFF" : "受信 ON";
    mute.setAttribute("aria-pressed", String(!muted));
  }
  updateMute();
  mute.onclick = () => {
    muted = !muted;
    updateMute();
    room?.onStamp(muted ? null : receive);
    if (muted) {
      pending = null;
      clearTimeout(reaction);
      if (bubble.dataset.owner === "other") bubble.replaceChildren();
    }
    try { localStorage.setItem(KEY, muted ? "1" : "0"); } catch { /* 保存不可 */ }
  };
  const grid = el("div.vd-stamp-grid");
  const close = el("button", { type: "button", text: "閉じる" });
  const sheet = el("dialog.vd-stamp-sheet", { "aria-label": "スタンプを選ぶ" }, [
    el("header", [el("strong", "スタンプ"), mute, close]), grid,
    el("p", room ? "送ったスタンプをタップで連打！" : "CPUに送信。表示中はタップで連打！"),
  ]);
  close.onclick = () => sheet.close();
  sheet.onclick = e => { if (e.target === sheet) sheet.close(); };
  trigger.onclick = () => {
    if (!grid.childElementCount) for (const id of Object.keys(STAMPS[character])) {
      grid.append(el("button", { type: "button", onclick: () => send(id) }, [sticker(id, character)]));
    }
    sheet.showModal();
  };
  const layer = el("div.vd-stamps", [trigger, bubble, sheet]);
  document.body.append(layer);

  function receive(id, count = 1) {
    if (muted || disposed || document.hidden || !validStamp(id)) return;
    if (voting || bubble.querySelector(".vd-repeat")) { pending = { id, count }; return; }
    show(id, count, false);
  }
  room?.onStamp(muted ? null : receive);
  function flush() {
    if (!pending || voting) return;
    const { id, count } = pending;
    pending = null;
    receive(id, count);
  }
  function hideAfter(ms) {
    clearTimeout(hide);
    hide = setTimeout(() => {
      bubble.replaceChildren();
      flush();
    }, ms);
  }
  function show(id, count, own) {
    const seat = own ? side : 1 - side;
    bubble.dataset.owner = own ? "self" : "other";
    bubble.dataset.seat = seat;
    const label = own ? "自分" : room ? (seat + 1) + "P" : "CPU";
    const text = label + (count > 1 ? " ×" + count : "") + (own ? " ↻" : "");
    // 連打中はタッチ対象を作り直さず、次の指が触れていても回数だけ更新する。
    if (own && bubble.querySelector(".vd-repeat .vd-sticker")?.dataset.stamp === id) {
      bubble.querySelector("small").textContent = text;
    } else {
      const art = sticker(id, players[seat].character);
      const tag = el("small", text);
      if (own) bubble.replaceChildren(el("button.vd-repeat", {
        type: "button", "aria-label": STAMPS[character][id] + "をもう一度送る",
        onclick: () => send(id),
      }, [tag, art]));
      else bubble.replaceChildren(tag, art);
    }
    hideAfter(own ? STAMP_WINDOW : 2100);
  }
  function cpu(id, probability, delay = 850) {
    if (room || muted || performance.now() - last < 15000 || Math.random() >= probability) return;
    clearTimeout(reaction);
    reaction = setTimeout(() => {
      if (document.hidden || muted) return;
      last = performance.now();
      receive(id);
    }, delay);
  }
  async function send(id) {
    if (disposed || document.hidden) return;
    sheet.close();
    const now = performance.now();
    if (now - windowStart >= 1000) { windowStart = now; taps = 0; }
    if (taps >= MAX_TAPS) return;
    taps++;
    const serial = ++sent;
    let count;
    if (room) {
      try {
        const ack = await room.stamp(id);
        // 並行した通信の到着順が変わっても、相手と同じサーバーの順序で表示。
        if (ack) {
          if (ack.seq <= shown) return;
          shown = ack.seq;
          count = ack.count;
        }
      } catch (e) {
        if (e.message === "rate") return;
      }
    } else {
      count = id === lastId && now - lastTap <= STAMP_WINDOW ? Math.min(99, localCount + 1) : 1;
      localCount = count;
      lastId = id;
      lastTap = now;
    }
    // 遅れて返った確認で、次のスタンプや退室後の画面を上書きしない。
    if (disposed || document.hidden || serial <= cleared) return;
    if (!count) {
      if (serial !== sent) return;
      bubble.textContent = "送信できません";
      hideAfter(1600);
      return;
    }
    show(id, count, true);
    if (room || count > 1) return;
    const opening = ["start", "water"].includes(phase);
    const reply = opening && id === "hello" ? "hello"
      : phase === "end" && id === "gg" ? "gg"
      : phase === "pull" && id === "ready" ? "wow"
      : opening && id === "come" ? "come" : null;
    if (reply) cpu(reply, .55, 2100);
  }
  function clearTransient() {
    pending = null;
    clearTimeout(reaction);
    clearTimeout(hide);
    bubble.replaceChildren();
    cleared = sent;
  }
  document.addEventListener("visibilitychange", clearTransient);
  const roomEnded = room?.ended;
  const stamps = {
    attach(root) { if (!disposed) root.append(trigger); },
    detach() { if (!disposed) layer.prepend(trigger); },
    step(step) {
      if (phase === step) return;
      phase = step;
      if (step === "pull") cpu("ready", .55, 2400);
    },
    vote() {
      phase = "vote";
      voting = true;
      clearTransient();
      sheet.close();
    },
    finish(result) {
      voting = false;
      phase = "end";
      flush();
      const sweep = result.winner === side && result.votes.every(v => v.side === side);
      cpu(sweep ? "wow" : "gg", .72);
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      roomEnded?.removeEventListener("abort", stamps.dispose);
      room?.onStamp(null);
      document.removeEventListener("visibilitychange", clearTransient);
      clearTransient();
      sheet.close();
      trigger.remove();
      layer.remove();
    },
  };
  // 一時的な通信断では残し、席が無効になったら画面遷移を待たずに閉じる。
  if (roomEnded?.aborted) stamps.dispose();
  else roomEnded?.addEventListener("abort", stamps.dispose, { once: true });
  return stamps;
}
