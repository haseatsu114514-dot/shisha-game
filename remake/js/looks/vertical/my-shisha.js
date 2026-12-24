// 着せ替え済みの一台を撮影する。背景と装備名の表示はこの画面だけの設定。
import { el } from "../../core/util.js";
import { imgFileUrl } from "../../core/img-file.js";
import {
  IMAGE_DOWNLOAD_STARTED, buildShareText, canShareImageFile, canvasToBlob,
  exportFilename, loadImage, saveImageBlob, shareImageBlob,
} from "../../core/share-image.js";
import { LOCATIONS, photoKit, photoProps, paintPhoto } from "./shisha-photo.js";

const test = id => ({ test: "my-shisha-" + id });
const glyph = path => el("span", { "aria-hidden": "true", html:
  `<svg width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" viewBox="0 0 24 24">${path}</svg>` });

export function myShisha(owner, back) {
  const kit = photoKit(owner);
  const card = el("canvas", {
    width: 1080, height: 1350, role: "button", tabindex: 0, "aria-pressed": "false", dataset: test("card"),
    onclick: zoom, onkeydown: event => {
      if (event.key !== "Enter" && event.key !== " ") return;
      event.preventDefault();
      if (!event.repeat) zoom();
    },
  });
  const viewport = el("div.vt-ms-viewport", [card]);
  const status = el("div.vt-ms-status", { role: "status", dataset: test("status") });
  const retry = el("button", { type: "button", text: "もう一度撮る", hidden: true, onclick: render });
  const loading = el("span", { text: "撮影中…" });
  const save = el("button.vt-ms-save", { type: "button", dataset: test("save"), onclick: () => send(false) }, [
    glyph('<path d="M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4"/>'), "画像を保存",
  ]);
  const shareLabel = el("span", "シェア");
  const share = el("button.vt-ms-share", { type: "button", dataset: test("share"), onclick: () => send(true) }, [
    glyph('<circle cx="6" cy="12" r="3"/><circle cx="18" cy="5" r="3"/><circle cx="18" cy="19" r="3"/><path d="m9 10 6-4M9 14l6 4"/>'), shareLabel,
  ]);
  let location = 0, labels = true, busy = false, version = 0;
  let props, blob, text, native;
  const scenes = LOCATIONS.map(({ name, image }, i) => el("button", {
    type: "button", dataset: test("theme-" + i),
    style: { backgroundImage: `linear-gradient(#100b1e48,#100b1ec7),url("${imgFileUrl(image)}")` },
    onclick: () => {
      if (!busy && location !== i) { location = i; render(); }
    },
  }, [name]));
  const toggle = el("button.vt-ms-labels", { type: "button", dataset: test("labels"), onclick: () => {
    if (!busy) { labels = !labels; render(); }
  } }, [el("i", { "aria-hidden": "true" }), "装備名"]);
  const root = el("section.vt-my-shisha", { dataset: { test: "my-shisha" }, "aria-label": "マイシーシャ" }, [
    el("div.vt-ms-head", [
      el("button", { type: "button", dataset: test("close"), onclick: back }, ["‹ 持ち物"]),
      el("b", "マイシーシャ"), toggle,
    ]),
    el("div.vt-ms-view", [viewport, loading, retry]),
    el("div.vt-ms-scenes", { role: "group", "aria-label": "撮影背景" }, scenes),
    status,
    el("div.vt-ms-actions", [save, share]),
  ]);

  function updateButtons() {
    save.disabled = share.disabled = busy || !blob;
    for (const control of [toggle, ...scenes]) control.disabled = busy;
  }

  function hint() {
    const action = viewport.classList.contains("zoom") ? "タップで全体に戻す" : "写真をタップで拡大";
    return native ? action : action + "　／　Xには保存した画像を添付";
  }

  // ピンポイントで見たい装飾をタップしたら、そこを中心にスクロールできる。原画は変えない。
  function zoom(event) {
    if (busy || !blob) return;
    const box = viewport.getBoundingClientRect();
    const scale = Math.min(box.width / card.width, box.height / card.height);
    const x = event?.detail ? (event.clientX - box.left - box.width / 2) / (scale * card.width) : 0;
    const y = event?.detail ? (event.clientY - box.top - box.height / 2) / (scale * card.height) : 0;
    const on = viewport.classList.toggle("zoom");
    card.setAttribute("aria-pressed", String(on));
    if (on) {
      viewport.scrollLeft = (x + .5) * card.clientWidth - viewport.clientWidth / 2;
      viewport.scrollTop = (y + .5) * card.clientHeight - viewport.clientHeight / 2;
    }
    status.textContent = hint();
  }

  // 連打で古い背景の読み込みやPNGの変換が後から終わっても、最後の選択だけを渡す。
  async function render() {
    const ticket = ++version;
    const theme = LOCATIONS[location];
    viewport.classList.remove("zoom");
    card.setAttribute("aria-pressed", "false");
    toggle.setAttribute("aria-pressed", String(labels));
    scenes.forEach((button, i) => button.setAttribute("aria-pressed", String(location === i)));
    retry.hidden = true;
    loading.hidden = false;
    status.textContent = "";
    blob = null;
    updateButtons();
    try {
      props ??= photoProps(owner, kit);
      const [images, background] = await Promise.all([props, loadImage(imgFileUrl(theme.image))]);
      if (ticket !== version) return;
      paintPhoto(card, kit, images, theme, background, labels);
      card.setAttribute("aria-label", ["写真の拡大", theme.name, kit.name, ...kit.parts.map(part => part.join("・"))].join("、"));
      // タップ時に画像変換を挟まず、端末の共有シートをその場で開けるよう先に書き出す。
      const png = await canvasToBlob(card);
      if (ticket !== version) return;
      blob = png;
      text = buildShareText({ lead: labels ? `マイシーシャ「${kit.name}」　${kit.parts[0][1]}` : "マイシーシャ" });
      native = typeof File === "function" && canShareImageFile(new File([png], "shisha.png", { type: png.type }), { text }).supported;
      shareLabel.textContent = native ? "シェア" : "Xでシェア";
      status.textContent = hint();
    } catch {
      if (ticket !== version) return;
      props = blob = null;
      retry.hidden = false;
      status.textContent = "撮影できませんでした。もう一度お試しください";
    } finally {
      if (ticket === version) {
        loading.hidden = true;
        updateButtons();
      }
    }
  }

  async function send(sharing) {
    if (busy || !blob || !root.isConnected) return;
    busy = true;
    updateButtons();
    const filename = exportFilename("suien-my-shisha");
    try {
      if (sharing) {
        const result = await shareImageBlob(blob, { filename, text });
        if (result.method === "cancelled") status.textContent = hint();
        if (result.method === "fallback") status.textContent = "画像の保存を開始しました。Xの投稿に添付してください";
        if (result.method === "web-share") status.textContent = "共有先に画像を渡しました";
      } else {
        saveImageBlob(blob, filename);
        status.textContent = IMAGE_DOWNLOAD_STARTED;
      }
    } catch {
      status.textContent = "画像を渡せませんでした。もう一度お試しください";
    } finally {
      busy = false;
      updateButtons();
    }
  }
  render();
  return root;
}
