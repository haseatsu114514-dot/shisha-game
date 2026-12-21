// 最新のセーブを読むだけ。表示済みの人物はページを開いている間だけ記録する。
import { imgFileUrl } from "../core/img-file.js";
import { pick } from "../core/util.js";
import { imageReady } from "../core/ui.js";
import { peekLatestSave } from "../core/state.js";
import { titleArtDisplayCharacters, titleArtFile } from "../core/title-art-unlock.js";

const seen = new Set();
let previous = null;

function latestSave() {
  try { return peekLatestSave(); } catch { return null; }
}

function keyVisual(canChange) {
  const file = "title_art_keyvisual_01.webp";
  return { character: "keyvisual", file, url: imgFileUrl(`ui/title_arts/${file}`), canChange };
}

export function pickTitleArt(keep = null) {
  const pool = titleArtDisplayCharacters(latestSave());
  if (!pool.length) return keyVisual(false);
  const canChange = pool.length > 1;
  // 別のタブで保存が変わったとき、引き続き見られる絵ならそのまま残す。
  if (keep && pool.includes(keep.character)) return { ...keep, canChange };
  // 一巡した境目でも直前の人物を続けて出さない。
  const candidates = canChange ? pool.filter(id => id !== previous) : pool;
  const fresh = candidates.filter(id => !seen.has(id));
  if (!fresh.length) seen.clear();
  const character = pick(fresh.length ? fresh : candidates);
  const file = titleArtFile(character);
  return {
    character, file, url: imgFileUrl(`ui/title_arts/${file}`), canChange,
    // 読込中に別の画面へ進んだ場合は、見たことにしない。
    onDisplay() { previous = character; seen.add(character); },
  };
}

async function prepareFallback(art) {
  const backup = keyVisual(art.canChange);
  if (art.url === backup.url || !await imageReady(backup.url, 1200)) {
    return { character: "background", file: "bg_title.webp", url: imgFileUrl("backgrounds/bg_title.webp"), ready: true, canChange: art.canChange };
  }
  return { ...backup, ready: true };
}

export async function prepareTitleArt(art = pickTitleArt(), timeoutMs = 3500) {
  if (await imageReady(art.url, timeoutMs)) return { ...art, ready: true };
  const pending = imageReady.pending(art.url);
  if (!pending) return prepareFallback(art);
  // メニューは先に出し、遅れて届く絵は背景で描画する。代替絵は通信失敗のときだけ読む。
  return { ...art, ready: true, fallbackOnFailure: pending.then(loaded => loaded ? null : prepareFallback(art)) };
}
