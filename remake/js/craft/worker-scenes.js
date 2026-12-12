// 工程の行動素材だけを管理する。判定・温度・時計・入力はここへ持ち込まない。
import { el } from "../core/util.js";
import { imgFileUrl } from "../core/img-file.js";
import { makingUrl } from "../core/data.js";
import { imageReady } from "../core/ui.js";

export const WORKER_SCENES = Object.freeze({
  mix: { file: "hajime_craft_mix.png", description: "閉じたタッパーを前に、はじめが香りの組み合わせを考えている" },
  pack: { file: "hajime_craft_pack.png", description: "はじめの手がハガルに葉をほぐして詰めている" },
  holes: { file: "hajime_craft_holes.png", description: "掌でハガルを支え、張ったアルミに針で小穴を開けている" },
  heat: { asset: "ui/vertical-craft/craft-coal-hajime.webp", description: "トングを持ったはじめが炭の焼け具合を待っている" },
  pull: { file: "hajime_craft_pull_rest.png", description: "はじめがホースの硬いハンドルと吸い口を持ち、煙を確かめている" },
  inhale: { file: "hajime_craft_pull.png", description: "はじめがハンドル先端の吸い口から吸っている" },
});

export const workerSceneUrl = scene => scene.asset ? imgFileUrl(scene.asset) : makingUrl(scene.file);

export function workerSceneKey(step, draw, mode) {
  // 初回の配合は手本を聞く場面。考え込む作業絵は通常練習・大会に残す。
  if (mode === "tutorial" && step === "mix") return null;
  if (["pull", "care", "serve"].includes(step)) return draw ? "inhale" : "pull";
  return WORKER_SCENES[step] ? step : null;
}

async function loadWorkerImage(img, url) {
  if (!await imageReady(url, null, { keep: true, pin: true })) return false;
  if (img.getAttribute("src") !== url || (img.complete && !img.naturalWidth)) img.src = url;
  if (typeof img.decode === "function") {
    try { await img.decode(); } catch { return false; }
    return img.naturalWidth > 0;
  }
  return new Promise(resolve => {
    const finishLoad = () => {
      img.removeEventListener("load", finishLoad);
      img.removeEventListener("error", finishLoad);
      resolve(img.complete && img.naturalWidth > 0);
    };
    img.addEventListener("load", finishLoad);
    img.addEventListener("error", finishLoad);
    if (img.complete) finishLoad();
  });
}

// 表示する要素のデコードまで待つ。操作を止める時間だけに上限を設け、
// 遅れて届く同じ画像は裏で受け取る。通信やデコードの失敗は次の準備で再試行できる。
export function workerImage(img, url, onReady) {
  let loaded = false, pending = null;
  return { img, get loaded() { return loaded; }, prepare() {
    if (loaded || !url) return Promise.resolve(loaded);
    if (pending) return pending;
    let finish;
    let timer;
    pending = new Promise(resolve => {
      finish = resolve;
      timer = setTimeout(() => resolve(false), 15000);
    });
    void loadWorkerImage(img, url).then(ok => {
      clearTimeout(timer);
      loaded = ok;
      pending = null;
      finish(ok);
      if (ok) onReady();
    });
    return pending;
  } };
}

export function buildWorkerActions(onReady) {
  const entries = Object.entries(WORKER_SCENES).map(([key, scene]) => {
    const img = el("img.worker-action", { alt: "", hidden: true, draggable: false, dataset: { scene: key } });
    return { key, scene, image: workerImage(img, workerSceneUrl(scene), () => onReady(key)) };
  });
  const root = el("div.worker-actions", { "aria-hidden": "true" }, entries.map(e => e.image.img));
  let current;
  return { root, prepare: key => entries.find(e => e.key === key)?.image.prepare(), show(key) {
    const next = entries.find(e => e.key === key && e.image.loaded);
    if (next !== current) {
      if (current) current.image.img.hidden = true;
      if (next) next.image.img.hidden = false;
      current = next;
    }
    return next?.scene || null;
  } };
}
