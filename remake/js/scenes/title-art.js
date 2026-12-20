// 最新のセーブを読むだけ。見た場面の記録もタイトルの読み込み中だけ持つ。
import { imgFileUrl } from "../core/img-file.js";
import { pick } from "../core/util.js";
import { imageReady } from "../core/ui.js";
import { peekLatestSave } from "../core/state.js";
import { OPENING_SCENE, titleArtScenes } from "../core/title-art-unlock.js";

const seen = new Set();
let previous = null;

function latestSave() {
  try { return peekLatestSave(); } catch { return null; }
}

export function sceneArt(scene) {
  const file = `title_art_scene_${scene.id}.webp`;
  return {
    character: scene.id, file, url: imgFileUrl(`ui/title_arts/${file}`),
    // 読込中に別の画面へ進んだ場合は、見たことにしない。
    onDisplay() { previous = scene; seen.add(scene); },
  };
}

export function pickTitleArt(keep = null) {
  const pool = titleArtScenes(latestSave());
  const canChange = pool.length > 1;
  // 別のタブで保存が変わったとき、引き続き見られる絵ならそのまま残す。
  if (keep && pool.some(scene => scene.id === keep.character)) return { ...keep, canChange };
  // 一巡した境目でも直前の絵を続けて出さない。
  const candidates = canChange ? pool.filter(scene => scene !== previous) : pool;
  const fresh = candidates.filter(scene => !seen.has(scene));
  if (!fresh.length) seen.clear();
  return { ...sceneArt(pick(fresh.length ? fresh : candidates)), canChange };
}

async function prepareFallback(art) {
  const backup = sceneArt(OPENING_SCENE);
  if (art.url === backup.url || !await imageReady(backup.url, 1200)) {
    return { character: "background", file: "bg_title.webp", url: imgFileUrl("backgrounds/bg_title.webp"), ready: true, canChange: art.canChange };
  }
  return { ...backup, ready: true, canChange: art.canChange };
}

export async function prepareTitleArt(art = pickTitleArt(), timeoutMs = 3500) {
  if (await imageReady(art.url, timeoutMs)) return { ...art, ready: true };
  const pending = imageReady.pending(art.url);
  if (!pending) return prepareFallback(art);
  // メニューは先に出し、遅れて届く絵は背景で描画する。代替絵は通信失敗のときだけ読む。
  return { ...art, ready: true, fallbackOnFailure: pending.then(loaded => loaded ? null : prepareFallback(art)) };
}
