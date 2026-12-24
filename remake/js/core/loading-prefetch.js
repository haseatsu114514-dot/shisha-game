// Only side-effect-free preparation belongs here: never advance a scene or a save.
export function createPrefetchQueue({ concurrency = 2, capacity = 24 } = {}) {
  if (!Number.isInteger(concurrency) || concurrency < 1 || !Number.isInteger(capacity) || capacity < 1) {
    throw new RangeError("Invalid prefetch limits");
  }
  const entries = new Map(), pending = [];
  let active = 0;
  function trim() {
    for (const [key, entry] of entries) {
      if (entries.size <= capacity) break;
      if (entry.done) entries.delete(key);
    }
  }
  function pump() {
    while (active < concurrency && pending.length) {
      const entry = pending.shift();
      active++;
      Promise.resolve().then(entry.prepare).then(value => {
        entry.done = true;
        entry.resolve(value);
      }, error => {
        entries.delete(entry.key); // Failed requests may be retried.
        entry.reject(error);
      }).finally(() => { active--; trim(); pump(); });
    }
  }
  return {
    prepare(key, prepare) {
      const existing = entries.get(key);
      if (existing) {
        entries.delete(key); entries.set(key, existing);
        return existing.promise;
      }
      // Bound pending work as well as retained results. Callers can retry later.
      trim();
      if (entries.size >= capacity) {
        const old = [...entries].find(([, entry]) => entry.done);
        if (old) entries.delete(old[0]);
        else return Promise.reject(new Error("Prefetch queue is full"));
      }
      const entry = { key, prepare, done: false };
      entry.promise = new Promise((resolve, reject) => Object.assign(entry, { resolve, reject }));
      entries.set(key, entry); pending.push(entry); pump();
      return entry.promise;
    },
    // Background callers must observe failure; foreground gates still receive it.
    warm(key, prepare) { return this.prepare(key, prepare).then(() => true, () => false); },
  };
}

// いま出す画面に要る読み込み（本編の部品・場面の背景・地図の絵）。残っている間は、先読みを新しく始めない（#6012）。
// 地図の絵（約1MB）が、効果音や別の章の店ロゴと回線を分け合い、暗い背景に看板だけが先に出ていた。
// 値は、曲かどうか。曲は絵と台本の後、ほかの先読みより先に取る。曲どうしは待ち合わない。
const needed = new Map();

/** いま要る読み込みとして数える。渡した物をそのまま返す（imageReady.pending の null も受け取る）。 */
export function needNow(load, { music = false } = {}) {
  if (typeof load?.then === "function" && !needed.has(load)) {
    const done = () => { needed.delete(load); };
    needed.set(load, music);
    load.then(done, done);
  }
  return load;
}

const waitingFor = (music) => [...needed].flatMap(([load, isMusic]) => music && isMusic ? [] : [load]);

/** 先読みを1件始める前に呼ぶ。いま要る読み込みが無ければ null（待たない）、あれば無くなるまで待つ Promise。止まった通信に付き合うのは ms まで。 */
export const lineFree = (ms = 15000, { music = false } = {}) => waitingFor(music).length ? waitForNeeded(Date.now() + ms, music) : null;

async function waitForNeeded(until, music) {
  for (let loads; (loads = waitingFor(music)).length;) {
    const rest = until - Date.now();
    if (rest <= 0) return;
    let timer;
    await Promise.race([Promise.allSettled(loads), new Promise(resolve => { timer = setTimeout(resolve, rest); })]);
    clearTimeout(timer);
  }
}

/** 急がない物（ずっと後の場面の絵・全部入りの書体）を読む前に呼ぶ。いま要る読み込みが無い時が、少し続くまで待つ。 */
export async function lineQuiet(ms = 500) {
  do {
    await lineFree();
    await new Promise(resolve => setTimeout(resolve, ms));
  } while (lineFree());
}

/** Resolves with a decoded Image. Retaining it in the bounded queue avoids a second decode. */
export function prepareImage(src, { timeoutMs = 8000, signal } = {}) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    let timer, settled = false;
    const finish = (error) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      img.onload = img.onerror = null;
      signal?.removeEventListener("abort", abort);
      if (error) {
        // Closing a loading gate must also stop its unused image request. In particular,
        // slow comic art must not compete with the next scene after timeout/abort.
        img.removeAttribute("src");
        reject(error);
      } else resolve(img);
    };
    const abort = () => finish(signal.reason || new DOMException("Aborted", "AbortError"));
    if (signal?.aborted) { abort(); return; }
    signal?.addEventListener("abort", abort, { once: true });
    timer = setTimeout(() => finish(new Error(`Image preparation timed out: ${src}`)), timeoutMs);
    img.onerror = () => finish(new Error(`Image preparation failed: ${src}`));
    img.onload = () => Promise.resolve().then(() => {
      if (!settled) return img.decode?.();
    }).then(() => finish(), finish);
    img.src = src;
  });
}

export const loadingPrefetch = createPrefetchQueue();


/** Best-effort, one-at-a-time speculative preparation. Never blocks scene entry.
 * Recheck ownership after yielding: a new save/chapter must not inherit old work.
 * Returning false drops the remaining jobs, but does not abort shared in-flight assets.
 */
export async function warmInBackground(tasks, {
  isCurrent = () => true,
  yieldTask = () => new Promise(resolve => {
    if (typeof requestIdleCallback === "function") requestIdleCallback(resolve, { timeout: 1000 });
    else setTimeout(resolve, 100);
  }),
  isHidden = () => globalThis.document?.hidden === true,
  saveData = () => globalThis.navigator?.connection?.saveData === true,
} = {}) {
  for (const task of tasks) {
    // A task may be { run, light: true }: light tasks are small data only
    // (scripts / dialogue JSON, never images) and may still warm under
    // saveData, so entrances do not each pay a cold fetch there (#5636).
    const run = typeof task === "function" ? task : task?.run;
    const light = typeof task === "function" ? false : task?.light === true;
    if (typeof run !== "function") continue;
    if (!isCurrent()) return;
    if (saveData() && !light) continue;
    await yieldTask();
    const busy = lineFree();
    if (busy) await busy;
    // Hidden pages do not need speculative work; foreground entry still loads on demand.
    if (!isCurrent() || isHidden()) return;
    if (saveData() && !light) continue;
    try { await run(); } catch { /* Foreground loaders own errors and retries. */ }
  }
}
