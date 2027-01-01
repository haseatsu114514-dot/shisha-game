import { el } from "../core/util.js";
import { STAMPS, MAX_TAPS, STAMP_WINDOW, validStamp } from "./stamps.js";
import { playStampSound } from "./stamp-sound.js";
import { duelFaceUrl } from "./duel-face.js";
import { hasDotPortrait } from "./guests.js";

const KEY = "suien_vs_stamp_mute";
const stampLines = character => STAMPS[character] ?? STAMPS.hajime;

function sticker(id, character) {
  // スミさんは通常の顔札を維持し、スタンプだけ専用絵を使う。
  const hasStamp = character === "sumi" || hasDotPortrait(character);
  const art = el("img.vd-emote", {
    src: hasStamp ? `img/ui/versus/stamps/${character}-${id}.webp` : duelFaceUrl(character),
    alt: "", draggable: "false",
  });
  // 回線が不安定でも台詞と連打の操作は残す。
  const hideArt = () => { art.style.visibility = "hidden"; };
  art.onerror = (character === "kuraudo" || character === "sumi") ? () => {
    art.onerror = hideArt;
    art.src = duelFaceUrl(character);
  } : hideArt;
  return el("span.vd-sticker", { dataset: { stamp: id } }, [
    art, el("b", stampLines(character)[id]),
  ]);
}

// 一台ごとに生成。開票中と自分の連打中は相手の最新の1件だけ保留する。
export function createStamps(players, side, room) {
  let muted = false, disposed = false, voting = false, pending, hide, reaction;
  let lastTap = -Infinity, lastId, localCount = 0, taps = 0, windowStart = -Infinity;
  let stopSound;
  let sent = 0, cleared = 0, shown = 0;
  const character = players[side].character;
  const lines = stampLines(character);
  let last = -Infinity, phase = "start";
  try { muted = localStorage.getItem(KEY) === "1"; } catch { /* この試合だけ */ }
  const bubble = el("div.vd-bubble", { role: "status" });
  const trigger = el("button.vd-stamp-open", { type: "button", "aria-label": "スタンプ", "aria-haspopup": "dialog",
    html: '<svg viewBox="0 0 32 28" aria-hidden="true"><path fill="currentColor" d="M2 5Q2 1 7 1H25Q30 1 30 6V16Q30 21 25 21H14L6 27L7 21Q2 21 2 16Z"/><path stroke="#36184d" stroke-width="3" stroke-linecap="round" d="M9 11h.2m6.8 0h.2m6.8 0h.2"/></svg><b>スタンプ</b>' });
  const mute = el("button", { type: "button", onkeydown(event) {
    // 一覧を開いたEnterのリピートで、先頭にある受信設定を切り替えない。
    if (event.key === "Enter" && event.repeat) event.preventDefault();
  } });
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
      if (bubble.dataset.owner === "other") {
        stopSound?.();
        bubble.replaceChildren();
      }
    }
    try { localStorage.setItem(KEY, muted ? "1" : "0"); } catch { /* 保存不可 */ }
  };
  const grid = el("div.vd-stamp-grid");
  const close = el("button", { type: "button", text: "閉じる" });
  const unset = el("button", { type: "button", text: "解除", onclick: () => select(null) });
  const heading = el("strong"), hint = el("p");
  const sheet = el("dialog.vd-stamp-sheet", { "aria-label": "スタンプを選ぶ" }, [
    el("header", [heading, mute, unset, close]), grid, hint,
  ]);
  close.onclick = () => sheet.close();
  // 長押しの指を離すと背景に click が届く端末がある。背景で押し始めたときだけ閉じる。
  let backdrop;
  sheet.onpointerdown = e => { backdrop = e.target === sheet; };
  sheet.onclick = e => { if (backdrop && e.target === sheet) sheet.close(); };
  // 未設定なら従来通り選んで送信。長押しで一台の間だけ連打用の一枚を設定する。
  const defaultIcon = [...trigger.childNodes];
  let quick, choosing, press, hover, skipClick;
  function select(id) {
    quick = id;
    if (id) {
      trigger.replaceChildren(sticker(id, character).firstChild, el("b", "長押し"));
      trigger.setAttribute("aria-label", lines[id] + "を送る。長押しか下矢印で変更");
    } else {
      trigger.replaceChildren(...defaultIcon);
      trigger.setAttribute("aria-label", "スタンプ");
    }
    sheet.close();
  }
  function openPicker(change) {
    if (disposed || document.hidden || sheet.open) return;
    choosing = change;
    backdrop = false;
    heading.textContent = change ? "セット" : "スタンプ";
    hint.textContent = change ? "選んでセット 次のタップで送信" : "選んで送信 スタンプボタン長押しでセット";
    unset.hidden = !quick;
    if (!grid.childElementCount) for (const id of Object.keys(lines)) {
      grid.append(el("button", { type: "button", value: id,
        onclick: () => choosing ? select(id) : send(id) }, [sticker(id, character)]));
    }
    for (const item of grid.children) item.classList.toggle("is-set", item.value === quick);
    sheet.showModal();
  }
  function cancelHold() {
    clearTimeout(press?.timer);
    press = null;
    hover?.classList.remove("is-hover");
    hover = null;
  }
  trigger.oncontextmenu = e => e.preventDefault();
  trigger.onpointerdown = e => {
    if (e.button || !e.isPrimary || press) return;
    skipClick = false;
    trigger.setPointerCapture(e.pointerId);
    press = { id: e.pointerId, x: e.clientX, y: e.clientY, timer: setTimeout(() => {
      skipClick = true;
      if (!trigger.hasPointerCapture(e.pointerId)) return cancelHold();
      openPicker(true);
      if (sheet.open) sheet.setPointerCapture(e.pointerId);
    }, 450) };
  };
  trigger.onpointermove = e => {
    if (press?.id === e.pointerId && Math.hypot(e.clientX - press.x, e.clientY - press.y) > 14) {
      skipClick = true;
      cancelHold();
    }
  };
  trigger.onpointerup = trigger.onpointercancel = e => {
    if (press?.id === e.pointerId) cancelHold();
  };
  trigger.onlostpointercapture = e => {
    if (press?.id === e.pointerId && !sheet.hasPointerCapture(e.pointerId)) cancelHold();
  };
  // 長押しから指を滑らせても選べる。その場で離した場合は一覧を残す。
  sheet.onpointermove = e => {
    if (press?.id !== e.pointerId) return;
    hover?.classList.remove("is-hover");
    hover = document.elementFromPoint(e.clientX, e.clientY)?.closest(".vd-stamp-grid button");
    hover?.classList.add("is-hover");
  };
  sheet.onpointerup = e => {
    if (press?.id !== e.pointerId) return;
    const item = hover && document.elementFromPoint(e.clientX, e.clientY)?.closest(".vd-stamp-grid button");
    cancelHold();
    if (item) select(item.value);
  };
  sheet.onpointercancel = () => { if (press) { cancelHold(); sheet.close(); } };
  trigger.onkeydown = e => {
    if (e.key === "ArrowDown") { e.preventDefault(); openPicker(true); }
  };
  trigger.onclick = e => {
    if (sheet.open || (skipClick && e.detail)) return;
    if (quick) send(quick);
    else openPicker(false);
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
    let tag;
    // 連打中はタッチ対象を作り直さず、次の指が触れていても回数だけ更新する。
    const repeating = own && bubble.querySelector(".vd-repeat .vd-sticker")?.dataset.stamp === id;
    if (repeating) {
      tag = bubble.querySelector("small");
      tag.textContent = text;
    } else {
      const art = sticker(id, players[seat].character);
      tag = el("small", text);
      if (own) bubble.replaceChildren(el("button.vd-repeat", {
        type: "button", "aria-label": lines[id] + "をもう一度送る",
        onclick: () => send(id),
      }, [tag, art]));
      else bubble.replaceChildren(tag, art);
    }
    tag.dataset.compact = count > 1 ? "×" + count : own ? "自分" : "";
    hideAfter(own ? STAMP_WINDOW : 2100);
    // 送信成功・相手の受信・CPUの返答で共通。まとめて届いた連打も表示1回につき1音。
    stopSound?.();
    stopSound = playStampSound(players[seat].character, id, repeating ? count - 1 : 0);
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
    cancelHold();
    sheet.close();
    pending = null;
    stopSound?.();
    stopSound = null;
    clearTimeout(reaction);
    clearTimeout(hide);
    bubble.replaceChildren();
    cleared = sent;
  }
  document.addEventListener("visibilitychange", clearTransient);
  const roomEnded = room?.ended;
  const stamps = {
    attach(root, live) {
      if (disposed) return;
      root.append(trigger);
      // 友達対戦の制作中だけ顔の位置を借りる。工程とランクは残す。
      if (live) live.append(bubble);
    },
    detach() { if (!disposed) layer.prepend(trigger, bubble); },
    step(step) {
      if (phase === step) return;
      phase = step;
      if (step === "pull") cpu("ready", .55, 2400);
    },
    vote() {
      phase = "vote";
      voting = true;
      clearTransient();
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
      trigger.remove();
      bubble.remove();
      layer.remove();
    },
  };
  // 一時的な通信断では残し、席が無効になったら画面遷移を待たずに閉じる。
  if (roomEnded?.aborted) stamps.dispose();
  else roomEnded?.addEventListener("abort", stamps.dispose, { once: true });
  return stamps;
}
