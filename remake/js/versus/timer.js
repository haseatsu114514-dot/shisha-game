// 水煙VSの1周。タイトルを抜けてからダークメカに勝つまで、表示されていた区間だけを足す。
import { PROGRESS_KEY, loadProgress, saveProgress } from "./rules.js";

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
  // 「保存せずに遊ぶ」を選んだら、書き込みが復旧しても前の記念カードには触れない。
  let temporary = false;
  function playWithoutSaving() {
    temporary = true;
  }
  const now = () => Math.floor(page.performance.now());
  const interrupted = () => page.document.hidden || page.document.documentElement?.dataset?.rotateGuard === "true";
  function resume() {
    if (playing && !held && since === null && !interrupted() && sync()) since = now();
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
    playing = progress.elapsedMs != null && !progress.defeated.includes("dark_mecha");
    resume();
  }
  function checkpoint() {
    const progress = current();
    if (since !== null) {
      const at = now();
      progress.elapsedMs += Math.max(0, at - since);
      since = at;
    }
    if (progress.defeated.includes("dark_mecha")) {
      playing = false;
      since = null;
    }
  }
  // 勝敗ごとに経験値が増え、周回時はクリア数と撃破順が変わる。
  const sameProgress = (a, b) => a.xp === b.xp && a.clears === b.clears && a.defeated.join() === b.defeated.join();
  function sync(saved = temporary ? null : loadProgress(null)) {
    const progress = current();
    if (saved && !sameProgress(saved, unsavedBase ?? progress)) {
      playing = false;
      since = null;
      return false;
    }
    // 同じ対戦前の記録なら、重なって表示された区間を足し合わせない。
    checkpoint();
    if (progress.elapsedMs != null && saved?.elapsedMs != null && sameProgress(saved, progress)) {
      progress.elapsedMs = Math.max(progress.elapsedMs, saved.elapsedMs);
    }
    return true;
  }
  // 別タブで進んだ記録を採用するのはタイトルだけ。照合と取り込みには同じ読み取り結果を使う。
  function atTitle() {
    if (temporary) return current();
    const saved = loadProgress(null);
    if (sync(saved)) return withLatestChallenge(current(), saved);
    unsavedBase = null;
    return saved;
  }
  function withLatestChallenge(progress, saved) {
    if (!saved || unsavedBase || saved.challenger === progress.challenger) return progress;
    const next = { ...progress };
    if (saved.challenger) next.challenger = saved.challenger;
    else delete next.challenger;
    return next;
  }
  // 勝負を決めた時点で店を記録する。強制終了で pagehide が届かなくても相手選びに戻れる。
  function challenge(id) {
    const progress = current();
    const status = commit({ ...progress, challenger: id });
    if (status !== null) progress.challenger = id;
    return status;
  }
  function commit(next) {
    const saved = temporary ? null : loadProgress(null);
    if (!sync(saved)) return null;
    const progress = current();
    // 古い記念カードから次周を始める時、別タブのくじ・対戦の獲得分を巻き戻さない。
    if (saved && progress.defeated.includes("dark_mecha") && !next.defeated.length) {
      const base = unsavedBase ?? progress;
      if (saved.coins !== base.coins || saved.gachaTutorial !== base.gachaTutorial
          || saved.unlocks.join() !== base.unlocks.join() || saved.extraFlavors.join() !== base.extraFlavors.join()) return null;
    }
    if (!progress.defeated.includes("dark_mecha")) next.elapsedMs = progress.elapsedMs;
    // 古いタブの離脱は経過時間だけを更新し、後から選んだ店を上書きしない。
    if (next === progress) next = withLatestChallenge(next, saved);
    const written = saved !== null && saveProgress(next);
    if (written) unsavedBase = null;
    else if (!sameProgress(next, progress) || next.challenger !== progress.challenger) unsavedBase ??= progress;
    return written;
  }
  // 勝敗・周回の保存。別タブの進行と衝突したら null、保存不可なら false で手元の一台を続ける。
  async function save(next) {
    if (next.defeated.includes("dark_mecha")) {
      checkpoint();
      playing = false;
      since = null;
    }
    if (temporary) return commit(next);
    try {
      if (page.navigator?.locks) return await page.navigator.locks.request(PROGRESS_KEY, () => commit(next));
    } catch { /* ロックを使えない環境でも、保存直前の照合は行う。 */ }
    return commit(next);
  }
  function pause() {
    // 審査員の札で計測を止めた後も、開く直前までの時間はまだ端末に書いていない。
    if (since === null && !(playing && held)) return;
    commit(current()); // ページ離脱時は非同期処理を待てない。
    since = null;
  }
  page.document.addEventListener("visibilitychange", () => page.document.hidden ? pause() : resume());
  page.document.addEventListener("rotateguardchange", () => {
    if (!interrupted()) return resume();
    checkpoint();
    since = null;
  });
  page.addEventListener("pagehide", pause);
  page.addEventListener("pageshow", resume);
  return { start, checkpoint, sync, atTitle, challenge, save, playWithoutSaving, setPaused };
}
