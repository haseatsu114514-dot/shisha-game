import { isInterrupted } from "../core/rotate-guard.js";
// ゲーム内のカメラ。庭の絵だけを撮る。端末カメラや画面の共有権限は使わない。
import { IMAGE_DOWNLOAD_STARTED, canvasToBlob, exportFilename, saveImageBlob } from "../core/share-image.js";

const clamp = (n, min, max) => Math.max(min, Math.min(max, n));
const WIDTH = 1080, HEIGHT = 1440;
const ZOOMS = [1, 1.5, 2];
const icons = {
  close: "M6 6l12 12M18 6 6 18",
  grid: "M3 3h18v18H3zM9 3v18M15 3v18M3 9h18M3 15h18",
  save: "M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5",
  retake: "M4 10a8 8 0 1 1 1 7M4 4v6h6",
};
const icon = id => '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="' + icons[id] + '"/></svg>';

// 背景の object-position は座面を合わせるための calc(割合 ± 論理px)。
function offset(position, space, scale) {
  const percent = position.match(/(-?[\d.]+)%/);
  const pixels = position.replaceAll(" ", "").match(/([+-]?[\d.]+)px/);
  return space * Number(percent?.[1] || 0) / 100 + Number(pixels?.[1] || 0) * scale;
}

// 絵の矩形は庭と同じ座標系で読む。名前・指示・効果音の文字は撮影に含めない。
function yardLens(yard) {
  const find = selector => yard.querySelector(selector);
  const backdrop = find(".tt-backdrop");
  const cat = find(".tt-cat");
  const lap = find(".tt-lap-art");
  const props = [...yard.querySelectorAll(".tt-slot .tt-prop > i, .tt-visitor-food:not([hidden])")].flatMap(node => {
    const style = getComputedStyle(node);
    if (style.visibility === "hidden") return [];
    const url = style.backgroundImage.match(/url\("([^"]+)"\)/)?.[1];
    if (!url) return [];
    const art = new Image();
    art.src = url;
    return [{ node, art, trim: node.querySelector("img.tt-prop-trim"),
      front: node.matches(".tt-prop-front") }];
  });
  const pictured = node => node instanceof HTMLCanvasElement || node?.naturalWidth && node.complete;
  function paint(canvas, center, zoom) {
    const ctx = canvas.getContext("2d", { alpha: false });
    const area = yard.getBoundingClientRect();
    const w = Math.min(area.width, area.height * WIDTH / HEIGHT) / zoom;
    const h = w * HEIGHT / WIDTH;
    if (!w || !ctx || !pictured(backdrop)) return false;
    // 読み込み中の小物や来客を欠いたまま最初の一枚を保存しない。
    const guests = yard.querySelectorAll(".tt-guest-cat:not([hidden]) > img, .tt-visitor:not([data-leaving]) > img");
    if (props.some(({ art, trim }) => !art.complete || (trim && !trim.complete)) ||
        [...guests].some(img => !img.complete)) return false;
    const x = clamp(center.x * area.width, w / 2, area.width - w / 2);
    const y = clamp(center.y * area.height, h / 2, area.height - h / 2);
    const k = canvas.width / w;
    ctx.setTransform(k, 0, 0, k, (w / 2 - x) * k, (h / 2 - y) * k);
    ctx.imageSmoothingQuality = "high";
    const rect = node => {
      const r = node.getBoundingClientRect();
      return { x: r.left - area.left, y: r.top - area.top, w: r.width, h: r.height };
    };
    const bg = rect(backdrop);
    const cover = Math.max(bg.w / backdrop.naturalWidth, bg.h / backdrop.naturalHeight);
    const bw = backdrop.naturalWidth * cover, bh = backdrop.naturalHeight * cover;
    const left = offset(getComputedStyle(backdrop).objectPosition, bg.w - bw, bg.w / backdrop.offsetWidth);
    ctx.drawImage(backdrop, bg.x + left, bg.y + (bg.h - bh) / 2, bw, bh);

    function image(node, source = node, flip = false, contain = false) {
      if (!pictured(source)) return;
      const box = rect(node);
      if (!box.w || !box.h) return;
      const fit = contain ? Math.min(box.w / source.naturalWidth, box.h / source.naturalHeight) : 1;
      const dw = contain ? fit * source.naturalWidth : box.w;
      const dh = contain ? fit * source.naturalHeight : box.h;
      ctx.save();
      ctx.translate(box.x + box.w / 2, box.y + box.h / 2);
      if (flip) ctx.scale(-1, 1);
      // 仰向けの絵は庭で横に寝かせてある。取得した矩形の幅・高さはすでに入れ替わっている。
      if (cat.dataset.art === "belly" && node.classList.contains("tt-cat-pose")) {
        ctx.rotate(Math.PI / 2);
        ctx.drawImage(source, -dh / 2, -dw / 2, dh, dw);
      } else ctx.drawImage(source, -dw / 2, -dh / 2, dw, dh);
      ctx.restore();
    }
    function shadow(cx, cy, rx, ry) {
      if (!rx || !ry) return;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(rx, ry);
      const shade = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
      shade.addColorStop(0, "#29180899");
      shade.addColorStop(1, "#29180800");
      ctx.fillStyle = shade;
      ctx.fillRect(-1, -1, 2, 2);
      ctx.restore();
    }
    function furniture(front) {
      for (const item of props) if ((item.front && !!item.node.closest(".holding")) === front) {
        image(item.node, item.art, false, true);
        if (item.trim) image(item.trim);
      }
    }
    for (const node of yard.querySelectorAll(".tt-slot .tt-prop-shadow")) {
      const box = rect(node);
      shadow(box.x + box.w / 2, box.y + box.h / 2, box.w / 2, box.h / 2);
    }
    furniture(false);
    if (cat.dataset.scene === "lap") {
      if (!pictured(lap)) return false;
      image(lap);
    } else {
      const floor = rect(find(".tt-cat-shadow"));
      shadow(floor.x + floor.w / 2, floor.y + floor.h / 2, floor.w / 2, floor.h / 2);
      const walk = find(".tt-walk:not([hidden])");
      if (walk) {
        image(walk, walk, cat.dataset.walk === "left");
      } else if (cat.dataset.pose !== "tunnel" || cat.dataset.walk) {
        const art = cat.dataset.art ? find(".tt-cat-pose") : find('.tt-cat-img[data-face="' + cat.dataset.face + '"]');
        if (!pictured(art)) return false;
        ctx.save();
        // 庭と同じ前板の内側に収める。体が傾いても箱のふちは動かさない。
        if (cat.hasAttribute("data-boxed")) {
          const opening = rect(find(".tt-cat-window"));
          ctx.beginPath();
          ctx.rect(opening.x, opening.y, opening.w, opening.h);
          ctx.clip();
        }
        if (!cat.dataset.art) {
          const frame = rect(find(".tt-cat-frame"));
          ctx.beginPath();
          ctx.rect(frame.x, frame.y, frame.w, frame.h);
          ctx.clip();
        }
        image(art, art, cat.dataset.walk ? cat.dataset.walk === "left" : cat.dataset.flip === "true");
        ctx.restore();
      }
      furniture(true);
      for (const guest of guests) {
        const box = rect(guest);
        // 黒猫の絵には下に余白がある。庭の影と同じ位置に合わせる。
        const feet = box.y + box.h - (guest.closest(".tt-guest-cat") ? box.w * .12 : 0);
        shadow(box.x + box.w / 2, feet, box.w * .52, box.w * .06);
        image(guest);
      }
    }
    return true;
  }
  return paint;
}

// 手帳の小さな写真も、シャッターを切った時と同じ構図で見せる。
// この訪問だけの控えは小さいJPEGと保存用のPNG Blob。描画用の大きなcanvasは残さない。
function thumbnail(photo) {
  const small = document.createElement("canvas");
  small.width = WIDTH / 5;
  small.height = HEIGHT / 5;
  const ctx = small.getContext("2d", { alpha: false });
  if (!ctx) return "";
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(photo, 0, 0, small.width, small.height);
  return small.toDataURL("image/jpeg", .9);
}

export function openCatCamera({ host, yard, el, title, guest, group, onShutter, onClose, print = null }) {
  const button = (id, label, click, contents = label) => el("button.tt-cam-" + id.replace(/^camera-/, "").replace(".", "-"), {
    type: "button", dataset: { test: "tetsuko-" + id }, "aria-label": label, onclick: click,
  }, contents);
  const glyph = id => el("span", { html: icon(id) });
  const finder = el("canvas", { width: WIDTH / 2, height: HEIGHT / 2, dataset: { test: "tetsuko-viewfinder" },
    "aria-label": "ファインダー。ドラッグで構図を調整" });
  const preview = el("img", { alt: title, hidden: true, dataset: { test: "tetsuko-camera-preview" } });
  const focus = el("i.tt-cam-focus", { "aria-hidden": "true" });
  const message = el("p.tt-cam-message", { role: "status" });
  const exit = button("camera-close", "撮影をやめる", onClose, glyph("close"));
  const grid = button("camera-grid", "グリッド", () => {
    root.dataset.grid = root.dataset.grid === "1" ? "0" : "1";
    grid.setAttribute("aria-pressed", String(root.dataset.grid === "1"));
  }, glyph("grid"));
  grid.setAttribute("aria-pressed", "false");
  const done = button("camera-done", "完了", onClose);
  const shutter = button("shutter", "シャッター", shoot, el("i"));
  const zooms = ZOOMS.map(value => button("zoom-" + value, value + "倍", () => {
    zoom = value;
    updateZoom();
  }, value + "×"));
  const retake = button("camera-retake", "撮り直す", start, [glyph("retake"), "撮り直す"]);
  const save = button("camera-save", "画像を保存", () => {
    try {
      saveImageBlob(blob, filename);
      message.textContent = IMAGE_DOWNLOAD_STARTED;
    } catch {
      message.textContent = "写真を長押しして保存できます";
    }
  }, [glyph("save"), "画像を保存"]);
  const root = el("section.tt-camera", { role: "dialog", "aria-modal": "true", "aria-label": print ? "手帳の写真" : "カメラ",
    dataset: { test: "tetsuko-camera" } }, [
    el("div.tt-cam-bar", [exit, el("b", title), grid, done]),
    el("div.tt-cam-view", [finder, preview, el("i.tt-cam-lines", { "aria-hidden": "true" }), focus]),
    el("div.tt-cam-controls", [el("div.tt-cam-zoom", zooms), shutter, message, el("div.tt-cam-review", [retake, save])]),
  ]);
  const inert = [...host.children].filter(n => !n.inert);
  inert.forEach(n => { n.inert = true; });
  host.append(root);
  let zoom = guest ? 2 : 1, drag, blob, filename, timer, url, closed = false;
  const controller = { shoot, close: onClose, destroy() {
    closed = true;
    clearInterval(timer);
    if (url) URL.revokeObjectURL(url);
    inert.forEach(n => { n.inert = false; });
    root.remove();
  } };
  function review(text) {
    root.dataset.mode = "review";
    finder.hidden = true;
    preview.hidden = false;
    message.textContent = text;
    done.focus({ preventScroll: true });
  }
  if (print) {
    // 手帳から開く時は庭を読み直さない。撮り直しも手帳への再登録も行わない。
    root.dataset.print = "1";
    retake.remove();
    ({ blob, filename } = print);
    url = URL.createObjectURL(blob);
    preview.src = url;
    review("この構図を残すなら、帰る前に画像を保存しよう");
    return controller;
  }
  const paint = yardLens(yard);
  const area = yard.getBoundingClientRect();
  const target = yard.querySelector(guest ? ".tt-guest-cat" : ".tt-cat").getBoundingClientRect();
  // 黒猫が屋根にいるときは、2倍でもケージの中のてつこまで一緒に収める。
  const cage = guest && yard.querySelector('.tt-slot[data-prop="cage"] .tt-prop-back');
  const bottom = cage ? cage.getBoundingClientRect().bottom : target.bottom;
  const center = { x: group ? .5 : (target.left + target.width / 2 - area.left) / area.width,
    y: group ? .61 : ((target.top + bottom) / 2 - area.top) / area.height };
  let waitingSince = 0;
  function view() {
    if (root.dataset.mode !== "live" || closed || isInterrupted()) return;
    shutter.disabled = !paint(finder, center, zoom);
    if (shutter.disabled && !waitingSince) {
      waitingSince = Date.now();
      message.textContent = "写真を準備しています";
    } else if (shutter.disabled && waitingSince > 0 && Date.now() - waitingSince > 5000) {
      message.textContent = "絵を読み込めません。×で戻れます";
      waitingSince = -1;
    } else if (!shutter.disabled && waitingSince) {
      waitingSince = 0;
      message.textContent = "ドラッグで構図を調整";
    }
  }
  function updateZoom() {
    zooms.forEach((node, i) => node.setAttribute("aria-pressed", String(ZOOMS[i] === zoom)));
    view();
  }
  function start() {
    if (url) URL.revokeObjectURL(url);
    url = blob = drag = null;
    preview.hidden = true;
    preview.removeAttribute("src");
    finder.hidden = false;
    root.dataset.mode = "live";
    message.textContent = "ドラッグで構図を調整";
    updateZoom();
    timer = setInterval(view, 100);
    exit.focus({ preventScroll: true });
  }
  finder.onpointerdown = event => {
    if (drag || root.dataset.mode !== "live") return;
    const box = finder.getBoundingClientRect();
    const a = yard.getBoundingClientRect();
    const ratio = Math.min(a.width / box.width, a.height / box.height) / zoom;
    const dx = ratio / a.width, dy = ratio / a.height;
    const mx = Math.min(.5, box.width * dx / 2), my = Math.min(.5, box.height * dy / 2);
    drag = { id: event.pointerId, x: event.clientX, y: event.clientY, dx, dy, mx, my,
      cx: clamp(center.x, mx, 1 - mx), cy: clamp(center.y, my, 1 - my) };
    finder.setPointerCapture(event.pointerId);
    focus.style.left = clamp((event.clientX - box.left) / box.width * 100, 10, 90) + "%";
    focus.style.top = clamp((event.clientY - box.top) / box.height * 100, 9, 91) + "%";
    focus.getAnimations().forEach(a => a.cancel());
    focus.animate([{ opacity: 1 }, { opacity: 1, offset: .55 }, { opacity: 0 }], 850);
  };
  finder.onpointermove = event => {
    if (drag?.id !== event.pointerId) return;
    center.x = clamp(drag.cx - (event.clientX - drag.x) * drag.dx, drag.mx, 1 - drag.mx);
    center.y = clamp(drag.cy - (event.clientY - drag.y) * drag.dy, drag.my, 1 - drag.my);
    view();
  };
  finder.onlostpointercapture = () => { drag = null; };
  async function shoot() {
    if (closed || shutter.disabled || root.dataset.mode !== "live") return;
    const photo = el("canvas", { width: WIDTH, height: HEIGHT });
    if (!paint(photo, center, zoom)) return;
    root.dataset.mode = "saving";
    clearInterval(timer);
    shutter.disabled = true;
    try {
      blob = await canvasToBlob(photo);
      if (closed) return;
      filename = exportFilename("suien-tetsuko");
      url = URL.createObjectURL(blob);
      preview.src = url;
      await preview.decode();
      if (closed) return;
      onShutter(group ? null : { blob, filename, thumb: thumbnail(photo) });
      review(group ? "猫図鑑に記録しました" : "てつこ手帳に記録しました");
    } catch {
      if (closed) return;
      start();
      message.textContent = "うまく撮れませんでした。もう一度どうぞ";
    }
  }
  start();
  return controller;
}
