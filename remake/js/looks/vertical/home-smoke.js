// 口元からこぼれて目の前でほどける一息。立体の流れと光は事前に計算しておく。
// asset_sources/home-smoke/ の透過連番。左上から横12枚×縦10段。
import { imgFileUrl } from "../../core/img-file.js";

const COLS = 12, ROWS = 10, FPS = 20;
const RELEASE_MS = 600; // 吸い口が左へ戻り、手前を空けてから煙を出す

export function loadBreath() {
  const image = new Image();
  image.src = imgFileUrl("ui/home-exhale.webp");
  // 最初に描く瞬間に全コマの展開が重ならないよう、葉を選ぶ間に済ませる。
  return image.decode().then(() => image, () => null);
}

export function forwardBreath(view, ready) {
  const canvas = document.createElement("canvas");
  canvas.className = "vth-breath";
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  view.append(canvas);
  let sheet, raf, paused = false, last = null, elapsed = 0, frame = -1;

  function pause() {
    paused = true;
    cancelAnimationFrame(raf);
    last = null;
  }

  function destroy() {
    pause();
    canvas.remove();
    sheet = null;
  }

  function tick(now) {
    if (!canvas.isConnected) { destroy(); return; }
    // 重い画面切り替えの後も口元からの立ち上がりを飛ばさない。
    if (last != null) elapsed += Math.min(now - last, 1500 / FPS);
    last = now;
    const next = Math.floor((elapsed - RELEASE_MS) * FPS / 1000);
    if (next >= COLS * ROWS) { destroy(); return; }
    if (next >= 0 && next !== frame) {
      const { width, height } = canvas;
      ctx.clearRect(0, 0, width, height);
      ctx.drawImage(sheet, (next % COLS) * width, Math.floor(next / COLS) * height,
        width, height, 0, 0, width, height);
      frame = next;
    }
    raf = requestAnimationFrame(tick);
  }

  function resume() {
    paused = false;
    if (sheet) raf = requestAnimationFrame(tick);
  }

  ready.then(image => {
    if (!image || !canvas.isConnected) { destroy(); return; }
    sheet = image;
    canvas.width = sheet.naturalWidth / COLS;
    canvas.height = sheet.naturalHeight / ROWS;
    if (!paused) resume();
  });
  return { pause, resume, destroy };
}
