// 水煙VSの1周。タイトルを抜けてから博士に勝つまで、表示されていた区間だけを足す。
import { FINAL, loadProgress, saveProgress } from "./rules.js";

export function formatPlayTime(ms) {
  if (!Number.isSafeInteger(ms) || ms < 0) return "記録なし";
  const seconds = Math.floor(ms / 1000);
  const hours = Math.floor(seconds / 3600);
  const two = n => String(n).padStart(2, "0");
  return (hours ? hours + ":" : "") + two(Math.floor(seconds / 60) % 60) + ":" + two(seconds % 60);
}

export function createPlayTimer(current, page = window) {
  let playing = false, since = null;
  const now = () => Math.floor(page.performance.now());
  function resume() {
    if (playing && since === null && !page.document.hidden) since = now();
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
  function pause() {
    if (since === null) return;
    checkpoint();
    since = null;
    // 別タブで進めた対戦結果を、このタブを閉じたときに巻き戻さない。
    const saved = loadProgress(), progress = current();
    if (saved.xp === progress.xp && saved.clears === progress.clears
        && saved.defeated.join() === progress.defeated.join() && saved.elapsedMs <= progress.elapsedMs) {
      saveProgress(progress);
    }
  }
  page.document.addEventListener("visibilitychange", () => page.document.hidden ? pause() : resume());
  page.addEventListener("pagehide", pause);
  page.addEventListener("pageshow", resume);
  return { start, checkpoint };
}
