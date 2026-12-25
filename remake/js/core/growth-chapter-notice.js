// 章が変わった時の心得の盤の知らせ（SPEC 6.3「章が変わった」・11章の章はじめの再案内・5.2 の組み直しの一言。C10）。
// - 章（周回）ごとに一度だけ、新しい章の日常の最初の朝に、組み直せる時はその案内を出す。
// - 「盤に新しいスキルがNつ」「結界が解けた」は、盤が章で閉じなくなったので出さない（SBD159・2026-12-04）。
// - 旧セーブを初めて読んだ章では出さない（組み直しの機会と同じく、初読だけで知らせを作らない）。
// - DOM に触れない。カードの中身を返すだけで、出すのは日常の側（daily/calendar.js）。
import { NODE_BY_ID } from "./growth-board-layout.js";
import { growthEnabled, levelGrowth } from "./growth-mode.js";
import { ensureGrowth } from "./growth.js";
import { ringsOpen } from "./growth-board.js";
import { canRespec, cycleOf } from "./growth-respec.js";

const noticeKey = s => `${cycleOf(s)}:${s.chapter || 1}`;
const validNotice = n => !!n && typeof n === "object" && !Array.isArray(n)
  && typeof n.key === "string" && Number.isInteger(n.ring) && n.ring >= 1 && n.ring <= 5;

/** 今の組み直しで戻せるマスがあるか（授業は組み直しで外さない。5.1） */
const respecWorthwhile = (g, s) => canRespec(g, s) && g.nodes.some(id => NODE_BY_ID[id]?.kind !== "lesson");

/**
 * 章はじめの知らせを一度だけ取り出す。出すものが無い時・出し済みの時は null。
 * 戻り値: { respec: 組み直せるか }
 */
export function takeChapterBoardNotice(s) {
  if (levelGrowth() || !growthEnabled() || !s?.growth || s.phase !== "daily") return null;
  const g = ensureGrowth(s);
  const key = noticeKey(s), ring = ringsOpen(s);
  if (!validNotice(g.chapterNotice)) { g.chapterNotice = { key, ring }; return null; }
  const seen = g.chapterNotice;
  if (seen.key === key) return null;
  g.chapterNotice = { key, ring };
  return respecWorthwhile(g, s) ? { respec: true } : null;
}

/** 知らせのカード（ui.js の gainCard にそのまま渡す形） */
export function chapterBoardCards(notice) {
  if (!notice) return [];
  const cards = [];
  if (notice.respec) cards.push({ kind: "info", badge: "盤", top: "REBUILD", main: "今なら盤を組み直せる",
    sub: "最初の自由行動か、日付が変わるまで", fx: "灯した火種が戻る（人のマスで覚えたスキルはそのまま）。内省の場所で盤を開く" });
  return cards;
}

/** 地図の右下の案内に添える一言（5.2 の帯の代わり。上の帯はピンと重なる）。組み直しが開いている間だけ */
export function respecMapNotice(s) {
  if (levelGrowth() || !growthEnabled() || !s?.growth) return "";
  return respecWorthwhile(ensureGrowth(s), s) ? "心得の盤の組み直しは、最初の行動まで" : "";
}

/**
 * 行動の確認ダイアログに添える一言（5.2「閉じる直前に一度だけ」）。開いている間の最初の確認だけ文を返し、返した時に出し済みにする。
 * 出し済みの記録は g.respec.warned（章・周回が変わって g.respec が作り直されると消える）。出すものが無い時は ""。
 */
export function takeRespecCloseWarning(s) {
  if (!respecMapNotice(s)) return "";
  const r = ensureGrowth(s).respec;
  if (r.warned) return "";
  r.warned = true;
  return "この行動をすると、この章の組み直しは閉じます";
}
