// 水煙VSの1周。タイトルを抜けてからダークメカに勝つまで、表示されていた区間だけを足す。
import { PROGRESS_KEY, awardCoins, loadProgress, saveProgress } from "./rules.js";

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
  // 対戦とくじではストーリーの戦績が変わらない。古いタブの離脱や周回で残高を巻き戻さない。
  const sameProgress = (a, b) => a.difficulty === b.difficulty && a.losses === b.losses
    && a.clears === b.clears && a.defeated.join() === b.defeated.join()
    && a.coins === b.coins && a.gachaTutorial === b.gachaTutorial
    && a.unlocks.join() === b.unlocks.join() && a.stages.join() === b.stages.join()
    && a.extraFlavors.join() === b.extraFlavors.join()
    && a.paidDuels?.join() === b.paidDuels?.join()
    && JSON.stringify(a.pendingGacha) === JSON.stringify(b.pendingGacha);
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
  // タイトルと対戦報酬は別タブの進行も引き継ぐ。照合と取り込みには同じ読み取り結果を使う。
  function atTitle(saved = temporary ? null : loadProgress(null)) {
    if (temporary) return current();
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
    if (!progress.defeated.includes("dark_mecha")) next.elapsedMs = progress.elapsedMs;
    // 古いタブの離脱は経過時間だけを更新し、後から選んだ店を上書きしない。
    if (next === progress || (next.challenger === progress.challenger && next.losses === progress.losses
        && next.clears === progress.clears && next.defeated.join() === progress.defeated.join())) {
      next = withLatestChallenge(next, saved);
    }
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
    return locked(() => commit(next));
  }
  async function locked(write) {
    if (temporary) return write();
    let started = false;
    try {
      if (page.navigator?.locks) return await page.navigator.locks.request(PROGRESS_KEY, () => {
        started = true;
        return write();
      });
    } catch (error) {
      if (started) throw error; // 保存処理自体の失敗で二重に加算しない。
    }
    return write();
  }
  // 対戦はストーリーの時計・戦績を進めない。再接続時も席の鍵はタブの外へ出さない。
  function rewardDuel({ friend, code, receipt, round, side, entries, result }) {
    return locked(() => {
      const saved = temporary ? null : loadProgress(null);
      const base = atTitle(saved);
      // 同じ合言葉を使って作り直した部屋を、前の開票と区別する。旧サーバーの開票は従来の形式。
      const duelId = friend ? [receipt ?? code, side, round].join(":") : null;
      const paid = awardCoins(base, { won: result.winner === side, score: entries[side].score }, duelId);
      if (paid.earned && !temporary) {
        if (saved && saveProgress(paid.progress)) unsavedBase = null;
        else unsavedBase ??= base;
      }
      return paid;
    });
  }
  function pause() {
    // 審査員の札で計測を止めた後も、開く直前までの時間はまだ端末に書いていない。
    if (since === null && !(playing && held)) return;
    commit(current()); // ページ離脱時は非同期処理を待てない。
    since = null;
  }
  // タイトルではタブを開き直しても計測しない。再び相手を選ぶと start で再開する。
  function stop() {
    pause();
    playing = false;
    held = false;
  }
  page.document.addEventListener("visibilitychange", () => page.document.hidden ? pause() : resume());
  page.document.addEventListener("rotateguardchange", () => {
    if (!interrupted()) return resume();
    checkpoint();
    since = null;
  });
  page.addEventListener("pagehide", pause);
  page.addEventListener("pageshow", resume);
  return { start, stop, checkpoint, sync, atTitle, challenge, save, rewardDuel, playWithoutSaving, setPaused };
}
