import { el } from "../core/util.js";
import { faceIconUrl } from "../core/data.js";
import { expressionArt } from "./duel-portraits.js";
import { STAMPS, COOLDOWN, validStamp } from "./stamps.js";

const KEY = "suien_vs_stamp_mute";
const variants = {
  naru: { smug: "excited" },
  ageha: { smug: "serious", excited: "smile" },
  adam: { sad: "surprise", smug: "intense", excited: "smile" },
  minto: { smug: "wink", excited: "wink", serious: "normal" },
  dr_charcoal: { sad: "surprise", smug: "evil", excited: "evil" },
};

function sticker(id, character) {
  const [label, mood] = STAMPS[id];
  const face = variants[character]?.[mood] ?? mood;
  const icon = el("img", { src: faceIconUrl(character), alt: "" });
  const art = expressionArt(character, face, ".vd-expression");
  if (art) art.onload = () => icon.remove();
  return el("span.vd-sticker", { dataset: { mood } }, [
    el("span.vd-stamp-face", [art, icon]), el("b", label),
  ]);
}

// 一台ごとに生成。対戦進行やポーズには触れず、開票中だけ最後の受信を保留する。
export function createStamps(players, side, room) {
  let muted = false, disposed = false, voting = false, pending, cooldown, hide, reaction;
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
  ]);
  close.onclick = () => sheet.close();
  sheet.onclick = e => { if (e.target === sheet) sheet.close(); };
  trigger.onclick = () => {
    if (!grid.childElementCount) for (const id of Object.keys(STAMPS)) {
      grid.append(el("button", { type: "button", onclick: () => send(id) }, [sticker(id, players[side].character)]));
    }
    sheet.showModal();
  };
  const layer = el("div.vd-stamps", [trigger, bubble, sheet]);
  document.body.append(layer);

  function show(id, own = false) {
    if (disposed || document.hidden || !validStamp(id) || (!own && muted)) return;
    if (voting && !own) { pending = id; return; }
    const seat = own ? side : 1 - side;
    bubble.dataset.owner = own ? "self" : "other";
    bubble.dataset.seat = seat;
    bubble.replaceChildren(el("small", own ? "自分" : room ? (seat + 1) + "P" : "CPU"), sticker(id, players[seat].character));
    clearTimeout(hide);
    hide = setTimeout(() => bubble.replaceChildren(), own ? 1250 : 2100);
  }
  room?.onStamp(show);
  function cpu(id, probability, delay = 850) {
    if (room || muted || performance.now() - last < 15000 || Math.random() >= probability) return;
    clearTimeout(reaction);
    reaction = setTimeout(() => {
      if (document.hidden || muted) return;
      last = performance.now();
      show(id);
    }, delay);
  }
  async function send(id) {
    if (cooldown || disposed) return;
    sheet.close();
    trigger.disabled = true;
    cooldown = setTimeout(() => { trigger.disabled = false; cooldown = null; }, COOLDOWN);
    if (room && !await room.stamp(id).catch(() => false)) {
      if (!disposed) {
        bubble.textContent = "送信できません";
        clearTimeout(hide);
        hide = setTimeout(() => bubble.replaceChildren(), 1600);
      }
      return;
    }
    if (disposed) return;
    show(id, true);
    const reply = ["start", "water"].includes(phase) && id === "hello" ? "hello"
      : phase === "end" && id === "gg" ? "gg"
      : phase !== "end" && ["ready", "show", "win"].includes(id) ? "think"
      : ["start", "water"].includes(phase) && id === "come" ? "show" : null;
    if (reply) cpu(reply, .55, 1550);
  }
  return {
    attach(root) { root.append(trigger); },
    detach() { layer.prepend(trigger); },
    step(step) {
      if (phase === step) return;
      phase = step;
      if (step === "pull") cpu("ready", .55, 2400);
    },
    vote() {
      phase = "vote";
      voting = true;
      clearTimeout(reaction);
      bubble.replaceChildren();
      sheet.close();
    },
    finish(result) {
      voting = false;
      phase = "end";
      if (pending) show(pending);
      const sweep = result.winner === side && result.votes.every(v => v.side === side);
      cpu(sweep ? "wow" : "gg", .72);
    },
    dispose() {
      disposed = true;
      room?.onStamp(null);
      clearTimeout(hide);
      clearTimeout(cooldown);
      clearTimeout(reaction);
      sheet.close();
      trigger.remove();
      layer.remove();
    },
  };
}
