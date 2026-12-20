// 映画館のポスターを横に送って選ぶ選択肢（choice の layout: "posters"）。
// 2026-12-02 オーナー「映画の選び方は左右と決定だけにしてあとはしっかりポスターを映す」:
// 1枚だけを大きく丸ごと映し、操作は左右の矢印と「決定」の札（.vn-choice）だけ。隣の作品は覗かせず、数も出さない。
// 指・マウスのドラッグ（送る途中だけ隣が滑り込む）と←→キーでも送れる。端で止まり、ループはしない。
import { el } from "../core/util.js";

export const POSTER_SWIPE_THRESHOLD = 48; // 送ったとみなす横の移動（ステージpx）
const TAP_SLOP = 8;
// 会話を送った指の続き（同じタップの click）で、出たばかりの棚が作品を決めないように。
export const POSTER_PICK_GUARD_MS = 400;

/**
 * @param {{ choices: Array<{text:string, poster?:string, poster_id?:string, seen?:boolean}>,
 *   onPick: (choice: object) => void, onMove?: (index: number) => void, start?: number, direct?: boolean }} options
 */
export function createPosterSwipe({ choices, onPick, onMove = () => {}, start = 0, direct = false }) {
  const list = choices || [];
  let index = Math.max(0, Math.min(list.length - 1, start | 0));
  const shownAt = performance.now();
  const pick = () => { if (performance.now() - shownAt >= POSTER_PICK_GUARD_MS) onPick(list[index]); };
  const cards = list.map((c, i) => el("button.vn-poster-card", {
    type: "button",
    "aria-label": `${c.text}${c.seen ? "（視聴済み）" : ""}`,
    dataset: { test: `poster-${i}`, posterId: c.poster_id || "", seen: c.seen ? "true" : "false" },
    onclick: (e) => {
      e.stopPropagation();
      if (dragMoved) return;
      if (i === index) pick(); else go(i);
    },
  }, [
    el("img.vn-poster-img", { src: c.poster || "", alt: "", draggable: "false", decoding: "async" }),
    c.seen ? el("span.vn-poster-seen", { text: "視聴済み", "aria-hidden": "true" }) : null,
  ].filter(Boolean)));
  const track = el("div.vn-poster-track", cards);
  const viewport = el("div.vn-poster-viewport", [track]);
  const arrow = (dir, label) => el(`button.vn-poster-arrow.${dir}`, {
    type: "button", text: dir === "prev" ? "‹" : "›", "aria-label": label,
    dataset: { test: `poster-${dir}` },
    onclick: (e) => { e.stopPropagation(); go(index + (dir === "prev" ? -1 : 1)); },
  });
  const prev = arrow("prev", "前の映画"), next = arrow("next", "次の映画");
  // 縦専用の決定ボタンは同じ pick を直接呼ぶ。連打防止の時間も棚のタップと共通。
  const confirm = direct ? null : el("button.vn-choice.vn-poster-confirm", {
    type: "button", text: "決定", dataset: { test: "poster-confirm" },
    onclick: (e) => { e.stopPropagation(); pick(); },
  });
  const root = el("div.vn-poster-swipe", {
    role: "group", "aria-roledescription": "ポスターの棚", "aria-label": "上映中の映画",
  }, [prev, viewport, next]);

  function render() {
    cards.forEach((card, i) => {
      const offset = i - index;
      card.dataset.offset = String(Math.max(-2, Math.min(2, offset)));
      card.setAttribute("aria-current", offset === 0 ? "true" : "false");
      card.tabIndex = offset === 0 ? 0 : -1;
      card.style.setProperty("--offset", String(offset));
    });
    prev.disabled = index <= 0;
    next.disabled = index >= list.length - 1;
    const title = list[index]?.text || "";
    if (confirm) {
      confirm.setAttribute("aria-label", `${title}${list[index]?.seen ? "（視聴済み）" : ""}を見る`);
      confirm.dataset.title = title;
    }
    root.dataset.index = String(index);
  }
  function go(target) {
    const to = Math.max(0, Math.min(list.length - 1, target));
    if (to === index) return false;
    index = to; render(); onMove(index);
    return true;
  }

  // ドラッグ（タッチ・マウス・ペン共通）。ステージは transform で縮むので、見た目の幅で割って戻す。
  let drag = null, dragMoved = false;
  const scale = () => {
    const box = viewport.getBoundingClientRect();
    return viewport.offsetWidth ? box.width / viewport.offsetWidth : 1;
  };
  viewport.addEventListener("pointerdown", (e) => {
    if (e.button > 0 || list.length < 2) return;
    drag = { id: e.pointerId, x: e.clientX, k: scale() || 1, dx: 0 };
    dragMoved = false;
  });
  viewport.addEventListener("pointermove", (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    drag.dx = (e.clientX - drag.x) / drag.k;
    if (!dragMoved && Math.abs(drag.dx) > TAP_SLOP) {
      dragMoved = true;
      viewport.setPointerCapture?.(e.pointerId);
      root.classList.add("dragging");
    }
    if (dragMoved) {
      // 端では引っぱりを弱める。
      const edge = (drag.dx > 0 && index === 0) || (drag.dx < 0 && index === list.length - 1);
      track.style.setProperty("--drag", `${edge ? drag.dx / 3 : drag.dx}px`);
    }
  });
  const release = (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    const { dx } = drag;
    drag = null;
    root.classList.remove("dragging");
    track.style.setProperty("--drag", "0px");
    if (dragMoved && Math.abs(dx) >= POSTER_SWIPE_THRESHOLD) go(index + (dx < 0 ? 1 : -1));
    // 直後の click（指を離した位置のカード）を選択にしない。
    if (dragMoved) setTimeout(() => { dragMoved = false; }, 0);
  };
  viewport.addEventListener("pointerup", release);
  viewport.addEventListener("pointercancel", release);
  viewport.addEventListener("lostpointercapture", release);

  render();
  return {
    root, confirm, cards, pick,
    get index() { return index; },
    current: () => list[index],
    move: (delta) => go(index + delta),
    go,
  };
}
