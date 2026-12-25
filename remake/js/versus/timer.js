// 水煙VSの1周。タイトルを抜けてから博士に勝つまで、表示されていた区間だけを足す。
import { FINAL, PROGRESS_KEY, loadProgress, saveProgress } from "./rules.js";

export function formatPlayTime(ms) {
  if (!Number.isSafeInteger(ms) || ms < 0) return "記録なし";
  const seconds = Math.floor(ms / 1000);
  const hours = Math.floor(seconds / 3600);
  const two = n => String(n).padStart(2, "0");
  return (hours ? hours + ":" : "") + two(Math.floor(seconds / 60) % 60) + ":" + two(seconds % 60);
}

export function createPlayTimer(current, page = window) {
  let playing = false, since = null, held = false;
  // 保存できなかった間は、端末に最後に残った進行を照合の起点にする。
  let unsavedBase = null;
  const now = () => Math.floor(page.performance.now());
  function resume() {
    if (playing && !held && since === null && !page.document.hidden && sync()) since = now();
  }
  function setPaused(paused) {
    const next = !!paused;
    if (held === next) return;
    if (next) {
      checkpoint();
      since = null;
      held = true;
    } else {
      held = false;
      resume();
    }
  }
  function start() {
    const progress = current();
    playing = progress.elapsedMs != null && !progress.defeated.includes(FINAL.id);
    resume();
  }
  function checkpoint() {
    const progress = current();
    if (since !== null) {
      const at = now();
      progress.elapsedMs += Math.max(0, at - since);
      since = at;
    }
    if (progress.defeated.includes(FINAL.id)) {
      playing = false;
      since = null;
    }
  }
  function sync(saved = loadProgress(null)) {
    const progress = current(), base = unsavedBase ?? progress;
    // 勝敗ごとに経験値が増え、周回時はクリア数と撃破順が変わる。
    if (saved && (saved.xp !== base.xp || saved.clears !== base.clears
        || saved.defeated.join() !== base.defeated.join())) {
      playing = false;
      since = null;
      return false;
    }
    // 同じ対戦前の記録なら、重なって表示された区間を足し合わせない。
    checkpoint();
    if (!unsavedBase && progress.elapsedMs != null && saved?.elapsedMs != null) {
      progress.elapsedMs = Math.max(progress.elapsedMs, saved.elapsedMs);
    }
    return true;
  }
  function commit(next) {
    const saved = loadProgress(null);
    if (!sync(saved)) return null;
    const progress = current();
    if (!progress.defeated.includes(FINAL.id)) next.elapsedMs = progress.elapsedMs;
    const written = saved !== null && saveProgress(next);
    unsavedBase = written ? null : unsavedBase ?? progress;
    return written;
  }
  // 勝敗・周回の保存。別タブの進行と衝突したら null、保存不可なら false で手元の一台を続ける。
  async function save(next) {
    if (next.defeated.includes(FINAL.id)) {
      checkpoint();
      playing = false;
      since = null;
    }
    try {
      if (page.navigator?.locks) return await page.navigator.locks.request(PROGRESS_KEY, () => commit(next));
    } catch { /* ロックを使えない環境でも、保存直前の照合は行う。 */ }
    return commit(next);
  }
  function pause() {
    if (since === null) return;
    commit(current()); // ページ離脱時は非同期処理を待てない。
    since = null;
  }
  page.document.addEventListener("visibilitychange", () => page.document.hidden ? pause() : resume());
  page.addEventListener("pagehide", pause);
  page.addEventListener("pageshow", resume);
  return { start, checkpoint, sync, save, setPaused };
}
