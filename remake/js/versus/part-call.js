// パートが変わる時だけ出す工程の見出し（2026-12-25 オーナー「上の工程のUIは出さず、パート移動時に出して次のパートに入ったとわかるように」）。
// 今のパートの名前を大きく、8つの並びを小さく見せて、約1.3秒で去る。操作は受けない。触れたら早く引く。
// 初回の説明・相手の一言・3・2・1 は、見出しが去ってから始まる（looks/vertical/craft.js）。
import { SE } from "../core/audio.js";
import { el } from "../core/util.js";
import { craftIcon, STEP_ICONS } from "../looks/vertical/craft/step-icons.js";

const HEART = '<path d="M12 20C5.5 15.2 3.5 12 3.5 8.9a4.4 4.4 0 0 1 8.5-1.5 4.4 4.4 0 0 1 8.5 1.5C20.5 12 18.5 15.2 12 20Z"/>';
const PARTS = [
  ["water", "水入れ"], ["mix", "配合"], ["pack", "詰め"], ["holes", "穴あけ"],
  ["heat", "炭焼き"], ["timer", "蒸らし", STEP_ICONS.steam], ["dodge", "雑念回避", HEART], ["pull", "吸い出し"],
];
// SHOW_MS は退場も含む表示時間。続けて押していた指で消えないよう、出てすぐの操作では引かない。
const SHOW_MS = 1300, LEAVE_MS = 200, MIN_MS = 350;
// 数えを待たせたまま、縦の画面がこれだけ戻らなければ、見出しを待たずに始める。
const LOST_MS = 1500;

export function createPartCall() {
  const still = matchMedia("(prefers-reduced-motion: reduce)");
  const number = el("b.vs-part-no"), name = el("strong.vs-part-name");
  const stops = PARTS.map(([id, , icon = STEP_ICONS[id]]) => el("li", { html: craftIcon(icon) }));
  const root = el("div.vs-part", { hidden: true, role: "status", dataset: { test: "vs-part-call" } }, [
    el("div.vs-part-band", [number, name, el("ol.vs-part-line", { "aria-hidden": "true" }, stops)]),
  ]);
  let step = "", waiting = false, held = false, shownAt = 0, timer = 0, waiters = [];
  const busy = () => waiting || !root.hidden;

  // その工程の見出しが去ったら、待たせていた数えを始める。
  function release() {
    if (!busy()) start(wait => wait.step === step);
  }
  function start(match) {
    const ready = waiters.filter(match);
    waiters = waiters.filter(wait => !ready.includes(wait));
    for (const { go } of ready) go();
  }
  function hide() {
    clearTimeout(timer);
    root.hidden = true;
    delete root.dataset.leaving;
  }
  function leave(immediate = false) {
    if (root.hidden || root.dataset.leaving !== undefined) return;
    clearTimeout(timer);
    root.dataset.leaving = "";
    const finish = () => {
      hide();
      release();
      call.onLeave?.();
    };
    // 帯が画面から消えてから説明とカウントを出す。退出中の帯を説明に重ねない。
    if (immediate || still.matches) finish();
    else timer = setTimeout(finish, LEAVE_MS);
  }
  function press(event) {
    if (event.repeat) return;
    held = !root.hidden;
    // 「審査員」を押した時は引かない。先に数えが始まると、そのボタンが効かなくなる。
    if (held && performance.now() - shownAt > MIN_MS && !event.target.closest?.(".vs-judges")) leave(true);
  }
  // 見出しの間に触れた指で、入れ替わりに出る説明まで進めない（離した時の click は説明の方へ届く）。
  function click(event) {
    if (held && event.target.closest?.(".vtc-tut")) event.stopImmediatePropagation();
    held = false;
  }
  const touches = [["pointerdown", press], ["keydown", press], ["click", click]];
  for (const [type, on] of touches) window.addEventListener(type, on, true);
  function show(at) {
    waiting = false;
    hide();
    root.hidden = false;
    number.textContent = `PART ${at + 1}`;
    name.textContent = PARTS[at][1];
    stops.forEach((stop, i) => { stop.className = i < at ? "done" : i === at ? "now" : ""; });
    shownAt = performance.now();
    timer = setTimeout(leave, SHOW_MS - (still.matches ? 0 : LEAVE_MS));
    SE.whoosh();
  }

  const call = {
    root,
    /** 見出しが消えた時に呼ぶ（作業台の描き替え）。 */
    onLeave: null,
    /** 見出しを待っているか、出している間。 */
    get busy() { return busy(); },
    /** 作業台の描き替えごとに呼ばれる。hold は始まりの演出か審査員データが出ている間。 */
    sync(next, hold) {
      const at = PARTS.findIndex(([id]) => id === next);
      if (next !== step) {
        step = next;
        hide();
        waiting = at >= 0;
        release();
      }
      if (waiting && !hold) show(at);
    },
    /** 数えを始めてよくなるまで待つ。今の工程の見出しが出て去り、審査員データも閉じてから。 */
    async over(bench) {
      const now = bench.querySelector(".bench-panel")?.craftStep?.id;
      if (now !== step || busy()) await new Promise(go => {
        const wait = { step: now, go };
        waiters.push(wait);
        setTimeout(() => { if (now !== step) start(other => other === wait); }, LOST_MS);
      });
      while (bench.dataset.versusPaused === "true") {
        await new Promise(resolve => bench.addEventListener("versuspausechange", resolve, { once: true }));
      }
    },
    dispose() {
      waiting = false;
      hide();
      start(() => true);
      for (const [type, on] of touches) window.removeEventListener(type, on, true);
      root.remove();
    },
  };
  return call;
}
