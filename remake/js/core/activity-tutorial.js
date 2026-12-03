import { buildVersioned } from "./asset-version.js";
import { imgFileUrl } from "./img-file.js";
import { el } from "./util.js";
import { createSpotlight } from "../looks/vertical/craft/tutorial.js";

const completed = new Set();
let styles;

export function activityTutorialPortrait() {
  return window.matchMedia("(orientation: portrait)").matches ||
    (document.documentElement.dataset.vt === "on" && !window.matchMedia("(pointer: coarse)").matches);
}

function loadStyles() {
  if (document.documentElement.dataset.vt === "on") return Promise.resolve();
  if (styles) return styles;
  styles = new Promise((resolve, reject) => {
    const href = buildVersioned(new URL("../../css/vertical-spotlight.css", import.meta.url).href);
    const link = el("link", { rel: "stylesheet", href, onload: resolve, onerror: (error) => {
      link.remove();
      reject(error);
    } });
    document.head.append(link);
  });
  styles.catch(() => { styles = null; });
  return styles;
}

/**
 * 縦画面のゲームに、作業台と同じスポットライトを出す。
 * target は root 内のセレクタ、要素、または要素を返す関数。steps は表示直前に作る関数にもできる。
 * 計時のあるゲームは開始前に open({ once: true, onClose: start }) を呼び、false の場合はそのまま始める。
 */
export function addActivityTutorial(root, {
  id, speaker, name = speaker, face, steps, mount = root, controls, signal, onClose, auto = true, remember = true,
  isPortrait = activityTutorialPortrait, holdOnRotate = document.documentElement.dataset.look === "vertical",
}) {
  const key = `suien_activity_tutorial_${id}`;
  const portrait = window.matchMedia("(orientation: portrait)");
  let active, destroyed = false;
  const spotlight = createSpotlight({
    face: face ?? imgFileUrl(`ui/face_icons/new/face_${speaker}.webp`),
    onClose: () => finish(false),
    onStep: (step) => step.onShow?.(),
    pick: (target) => {
      if (typeof target === "function") return target();
      if (typeof target === "string") return root.querySelector(target);
      return target;
    },
  });
  const overlay = spotlight.root;
  overlay.classList.add("activity-tutorial");
  Object.assign(overlay.dataset, { test: "activity-tutorial", activity: id, speaker });
  overlay.setAttribute("aria-label", `${name}の説明`);
  for (const part of ["hole", "say", "next", "go"]) {
    overlay.querySelector(`.vtc-tut-${part}`).dataset.test = `activity-tutorial-${part}`;
  }
  const coach = overlay.querySelector(".vtc-tut-coach");
  const say = overlay.querySelector(".vtc-tut-say");
  say.before(el("b.activity-tutorial-name", { text: name }));
  coach.querySelector("img")?.addEventListener("error", (event) => event.currentTarget.remove(), { once: true });

  const next = overlay.querySelector(".vtc-tut-next");
  const go = overlay.querySelector(".vtc-tut-go");
  next.textContent = "つぎへ";
  const skip = el("button.activity-tutorial-skip", {
    type: "button", dataset: { test: "activity-tutorial-skip" },
    onclick: (event) => { event.stopPropagation(); finish(true); },
  });
  next.before(skip);

  const button = controls && el("button.activity-tutorial-replay", {
    type: "button", text: "遊び方", dataset: { test: "activity-tutorial-replay" },
    onclick: () => open(),
  });
  if (button) {
    controls.append(button);
    updateReplay();
    portrait.addEventListener("change", updateReplay);
    void loadStyles().catch(() => {});
  }

  overlay.addEventListener("keydown", (event) => {
    event.stopPropagation();
    if (event.key !== "Tab") return;
    event.preventDefault();
    const advance = next.hidden ? go : next;
    (skip.hidden || document.activeElement === skip ? advance : skip).focus({ preventScroll: true });
  });
  overlay.addEventListener("keyup", (event) => event.stopPropagation());

  function updateReplay() {
    button.hidden = !isPortrait();
  }

  function hasSeen() {
    try { return completed.has(key) || localStorage.getItem(key) === "1"; }
    catch { return completed.has(key); }
  }

  function close() {
    const run = active;
    if (!run) return;
    active = null;
    run.events.abort();
    run.resize.disconnect();
    run.mutations.disconnect();
    spotlight.hide();
    overlay.remove();
    for (const node of run.inert) node.inert = false;
    if (run.initialPosition !== undefined) mount.style.position = run.initialPosition;
    if (!run.focus?.matches(":disabled") && run.focus?.isConnected) run.focus.focus({ preventScroll: true });
  }

  function finish(skipped) {
    if (!active) return;
    const callback = skipped ? active.onSkip : active.onClose;
    close();
    if (remember) {
      completed.add(key);
      try { localStorage.setItem(key, "1"); } catch { /* 保存できなくても、今のページでは既読のまま。 */ }
    }
    callback?.();
  }

  function open({ once = false, onClose: finishRun = onClose, onSkip = finishRun,
    finishLabel = "やってみる", skipLabel = "スキップ" } = {}) {
    if (destroyed || active || signal?.aborted || !root.isConnected || !mount.isConnected ||
        !isPortrait() || (once && hasSeen())) return false;
    const pages = (typeof steps === "function" ? steps() : steps)
      .filter((step) => step?.text)
      .map((step) => ({ ...step, say: step.text.replace(/。$/, "") }));
    if (!pages.length) return false;

    const run = { onClose: finishRun, onSkip, focus: document.activeElement, inert: new Set(), events: new AbortController() };
    active = run;
    const eventOptions = { signal: run.events.signal };
    const update = () => {
      if (active !== run) return;
      if (!root.isConnected || !overlay.isConnected) { close(); return; }
      const vertical = isPortrait();
      // 本編は回転案内の間だけ停止する。横でも遊べる試遊は説明を閉じて操作に戻す。
      if (!vertical && !holdOnRotate) {
        close();
        run.onClose?.();
        return;
      }
      const shown = run.ready && vertical;
      overlay.style.setProperty("--u", `${mount.clientWidth / 39}px`);
      const wasHidden = overlay.style.visibility === "hidden";
      overlay.style.visibility = shown ? "" : "hidden";
      if (shown && spotlight.showing) {
        spotlight.relayout();
        if (wasHidden) (next.hidden ? go : next).focus({ preventScroll: true });
      }
    };
    run.resize = new ResizeObserver(update);
    run.resize.observe(mount);
    // 背景に後から出る操作も、ガイドを閉じるまでは入力を受けない。
    const blockBackground = () => {
      for (const node of mount.children) {
        if (node === overlay || node.inert) continue;
        node.inert = true;
        run.inert.add(node);
      }
      update();
    };
    run.mutations = new MutationObserver(blockBackground);
    run.mutations.observe(mount, { childList: true });
    const stage = mount.closest("#stage");
    if (stage && stage !== mount) run.mutations.observe(stage, { attributes: true, attributeFilter: ["data-portrait-scene"] });
    if (getComputedStyle(mount).position === "static") {
      run.initialPosition = mount.style.position;
      mount.style.position = "relative";
    }
    overlay.style.visibility = "hidden";
    mount.append(overlay);
    blockBackground();
    window.addEventListener("resize", update, eventOptions);
    portrait.addEventListener("change", update, eventOptions);
    mount.addEventListener("transitionend", (event) => {
      if (!overlay.contains(event.target)) update();
    }, eventOptions);
    const blockKey = (event) => {
      if (!overlay.contains(event.target)) {
        event.preventDefault();
        event.stopImmediatePropagation();
      }
    };
    for (const type of ["keydown", "keyup"]) window.addEventListener(type, blockKey, { ...eventOptions, capture: true });

    skip.textContent = skipLabel;
    skip.hidden = !skipLabel;
    go.textContent = finishLabel;
    loadStyles().then(() => {
      if (active !== run) return;
      if (!root.isConnected || !overlay.isConnected) { close(); return; }
      run.ready = true;
      update();
      spotlight.open(run, pages);
    }, () => {
      if (active !== run) return;
      close();
      finishRun?.();
    });
    return true;
  }

  function destroy() {
    close();
    destroyed = true;
    portrait.removeEventListener("change", updateReplay);
    signal?.removeEventListener("abort", destroy);
    button?.remove();
  }

  if (signal?.aborted) destroy();
  else signal?.addEventListener("abort", destroy, { once: true });
  if (auto) requestAnimationFrame(() => open({ once: true }));
  return { open, destroy, button, get showing() { return !!active; } };
}
