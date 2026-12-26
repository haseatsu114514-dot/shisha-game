// 下画面のボタンの押した手応え（2026-12-05 オーナー「押したときにちょっと凹んだり質をあげたい」「軽く押した時凹みませんでした」）。
// :active だけでは、軽いタップだと指を離すまでの一瞬しか付かず（スマホでは付かないこともある）、沈む前に戻ってしまう。
// 指を置いた瞬間に .vt-down を付け、離しても MIN_MS は残してから戻す（判定・click の時刻は変えない。見た目だけ）。
// 十字キーは押した扇に .vt-down を付け、輪（.vt-dpad）の data-press に向きを写して、押した側へ傾ける。見た目は css/look-vertical.css。
const ROUND = '.vt-a, .vt-chip, .vtc-ok, .vtc-cta, .vtc-dodge-input .dodge-action';
// 本編の紙札も同じ120msを使う。共用の問いやシートは対象を画面で絞る。
const PRESSABLE = [
  ROUND, ".vt-dp.live", ".vt-map-cta", ".vt-tt-item", ".vt-tt-pic",
  '.vt-shell:is([data-page="config"], [data-page="loop"], [data-page="data"], [data-page="rules"]) :is(.rs-btn, .rs-check)',
  '.vt-shell:is([data-sheet="log"], [data-sheet="lime"], [data-sheet="coach"]) button.rs-btn',
  '.vt-shell:is([data-scene="vn"], [data-scene="map"], [data-title-dialog], [data-menu="card"], [data-menu="stop"], [data-menu="sub"]:has([data-test="vt-tonari-customer"])) .vt-choice:not([aria-disabled="true"])',
].join(", ");
const MIN_MS = 120; // 沈みきって（0.06 秒）一拍おいてから戻る長さ

/** root の中のボタンに押した手応えを付ける（外枠を作る時に一度だけ）。 */
export function installPressFeel(root) {
  const held = new Map(); // ボタン → { since, who, timer, pad }
  // 離した指は外枠の外（演出の層など）で上がることもあるので、押している間だけ window で受ける
  const onEnd = (event) => release(event.pointerId);
  let listening = false;
  const listen = (on) => {
    if (listening === on) return;
    listening = on;
    for (const type of ["pointerup", "pointercancel"]) {
      if (on) window.addEventListener(type, onEnd, true); else window.removeEventListener(type, onEnd, true);
    }
  };

  const pick = (target) => {
    const node = target instanceof Element ? target.closest(PRESSABLE) : null;
    if (!node || !root.contains(node) || node.disabled || node.classList.contains("idle")) return null;
    return node;
  };

  function down(node, who) {
    const before = held.get(node);
    if (before) clearTimeout(before.timer);
    const pad = node.classList.contains("vt-dp") ? node.closest(".vt-dpad") : null;
    held.set(node, { since: performance.now(), who, timer: 0, pad });
    if (who !== "key") listen(true);
    node.classList.add("vt-down");
    if (pad) pad.dataset.press = node.dataset.dir;
  }

  function up(node) {
    const hold = held.get(node);
    if (!hold || hold.timer) return;
    const clear = () => {
      if (held.get(node) !== hold) return;
      held.delete(node);
      node.classList.remove("vt-down");
      if (hold.pad && hold.pad.dataset.press === node.dataset.dir) delete hold.pad.dataset.press;
      if (![...held.values()].some((other) => other.who !== "key")) listen(false);
    };
    const wait = MIN_MS - (performance.now() - hold.since);
    if (wait > 0) hold.timer = setTimeout(clear, wait); else clear();
  }

  const release = (who) => { for (const [node, hold] of held) if (hold.who === who) up(node); };

  // 本編へ中継するボタン（長押し・吸う）は自分の pointerdown で止めることがあるので、外枠の側で先に（capture で）受ける
  root.addEventListener("pointerdown", (event) => {
    if (event.button !== 0) return;
    const node = pick(event.target);
    if (node) down(node, event.pointerId);
  }, true);
  // キーボード（Space・Enter）で押した時も同じに沈む
  root.addEventListener("keydown", (event) => {
    if ((event.key !== " " && event.key !== "Enter") || event.repeat) return;
    const node = pick(event.target);
    if (node) down(node, "key");
  }, true);
  root.addEventListener("keyup", (event) => { if (event.key === " " || event.key === "Enter") release("key"); }, true);
  root.addEventListener("focusout", () => release("key"), true);
}
