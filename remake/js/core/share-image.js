// Canvas 画像の書き出し（端末保存・Web Share API・X共有フォールバック）の共通部品（#4793）。
// プリクラ・フレーバーカードなど、Canvas 描画した画像を PNG で保存／共有する機能から共通で使う。
// 外部ライブラリは使わず、ブラウザ標準 API（Canvas / Blob / File / Web Share API）だけで完結させる。

export const IMAGE_DOWNLOAD_STARTED = "画像のダウンロードを開始しました";
export const SHARE_GAME_URL = "https://haseatsu114514-dot.github.io/shisha-game/remake/";
export const SHARE_HASHTAG = "#水煙前線";
export const X_IMAGE_HINT = "保存した画像をXの投稿画面で添付してください";
const X_INTENT_BASE = "https://twitter.com/intent/tweet";
const XLINK_NS = "http://www.w3.org/1999/xlink";
const SVG_NS = "http://www.w3.org/2000/svg";

/**
 * 共有テキストを組み立てる。既定でゲーム URL と #水煙前線 を含める。
 * lead に既に同じハッシュタグや URL が入っている場合は重複させない。
 */
export function buildShareText({ lead = "", hashtag = SHARE_HASHTAG, url = SHARE_GAME_URL } = {}) {
  const parts = [];
  const head = String(lead || "").trim();
  const tag = String(hashtag || "").trim();
  const link = String(url || "").trim();
  if (head) parts.push(head);
  if (tag && !head.split(/\s+/).includes(tag)) parts.push(tag);
  if (link && !head.includes(link)) parts.push(link);
  return parts.join("\n");
}

/** 本文だけを渡された場合も、Xには必ず独立したゲームのタグを含める。 */
export function buildXIntentUrl(text, hashtag = SHARE_HASHTAG) {
  const lead = text === undefined ? buildShareText({ hashtag }) : text;
  const tagged = buildShareText({ lead, hashtag, url: "" });
  return `${X_INTENT_BASE}?text=${encodeURIComponent(tagged)}`;
}

/** 保存用のファイル名（例: suien-purikura-20261205-041230.png）。 */
export function exportFilename(prefix = "suien", date = new Date(), ext = "png") {
  const safePrefix = String(prefix || "suien").toLowerCase().replace(/[^a-z0-9_-]+/g, "-").replace(/^-+|-+$/g, "") || "suien";
  const safeExt = String(ext || "png").toLowerCase().replace(/[^a-z0-9]+/g, "") || "png";
  const pad = (v) => String(v).padStart(2, "0");
  const stamp = `${date.getFullYear()}${pad(date.getMonth() + 1)}${pad(date.getDate())}-${pad(date.getHours())}${pad(date.getMinutes())}${pad(date.getSeconds())}`;
  return `${safePrefix}-${stamp}.${safeExt}`;
}

/** data URL（base64）を Blob に変換する。canvas.toBlob 非対応時のフォールバック用。 */
export function dataUrlToBlob(dataUrl) {
  const match = /^data:([^;,]+)?;base64,([\s\S]+)$/.exec(String(dataUrl || ""));
  if (!match) throw new Error("Invalid data URL");
  const type = match[1] || "image/png";
  const binary = atob(match[2]);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return new Blob([bytes], { type });
}

/** Canvas（HTMLCanvasElement / OffscreenCanvas）を PNG 等の Blob に書き出す。 */
export async function canvasToBlob(canvas, type = "image/png", quality) {
  if (!canvas) throw new Error("Canvas unavailable");
  if (typeof canvas.convertToBlob === "function") {
    return await canvas.convertToBlob({ type, ...(quality !== undefined ? { quality } : {}) });
  }
  if (typeof canvas.toBlob === "function") {
    const blob = await new Promise((resolve) => {
      canvas.toBlob((result) => resolve(result), type, quality);
    });
    if (blob) return blob;
  }
  if (typeof canvas.toDataURL === "function") {
    return dataUrlToBlob(canvas.toDataURL(type, quality));
  }
  throw new Error("Canvas export unavailable");
}

/** Blob を端末へダウンロードさせる。 */
export function downloadBlob(blob, filename = exportFilename(), {
  documentRef = globalThis.document,
  urlApi = globalThis.URL,
  revokeDelayMs = 4000,
} = {}) {
  if (!blob) throw new Error("Blob unavailable");
  if (!documentRef?.createElement || !urlApi?.createObjectURL) throw new Error("Download unavailable");
  const href = urlApi.createObjectURL(blob);
  const link = documentRef.createElement("a");
  link.href = href;
  link.download = filename;
  if (link.style) link.style.display = "none";
  documentRef.body?.append?.(link);
  link.click();
  link.remove?.();
  if (typeof urlApi.revokeObjectURL === "function") {
    const timer = setTimeout(() => { try { urlApi.revokeObjectURL(href); } catch { /* ignore */ } }, revokeDelayMs);
    timer?.unref?.();
  }
  return true;
}

/** Web Share API で画像ファイルを渡せるかを navigator.canShare で判定する。 */
export function canShareImageFile(file, { text = "", navigatorRef = globalThis.navigator } = {}) {
  if (!file || typeof navigatorRef?.share !== "function" || typeof navigatorRef?.canShare !== "function") {
    return { supported: false, withText: false };
  }
  if (text) {
    try {
      if (navigatorRef.canShare({ files: [file], text })) return { supported: true, withText: true };
    } catch { /* files+text 非対応なら files のみを試す */ }
  }
  try {
    if (navigatorRef.canShare({ files: [file] })) return { supported: true, withText: false };
  } catch { /* 非対応 */ }
  return { supported: false, withText: false };
}

/** Blob を PNG として端末に保存する。 */
export function saveImageBlob(blob, filename = exportFilename(), deps = {}) {
  downloadBlob(blob, filename, deps);
  return { ok: true, method: "download", filename };
}

/** Xの投稿画面は画像を受け取れない。タップ中に画像を保存し、タグ付きの下書きを開く。 */
export function shareImageOnX(blob, {
  filename = exportFilename(), hashtag = SHARE_HASHTAG, text = buildShareText({ hashtag }),
  windowRef = globalThis.window, documentRef, urlApi,
} = {}) {
  const intentUrl = buildXIntentUrl(text, hashtag);
  downloadBlob(blob, filename, { documentRef, urlApi });
  const popup = windowRef?.open?.(intentUrl, "_blank", "noopener,noreferrer");
  return { ok: true, method: "x", filename, intentUrl, popupOpened: popup != null };
}

/**
 * 画像 Blob を共有する。
 * - 本命: Web Share API（navigator.share に画像 File を渡す。canShare で事前判定）。
 *   共有シートのキャンセル（AbortError）時はフォールバックせず静かに戻る。
 * - フォールバック: 画像を端末にダウンロードし、X の投稿画面（intent/tweet）を開く。
 */
export async function shareImageBlob(blob, {
  filename = exportFilename(),
  hashtag = SHARE_HASHTAG,
  text = buildShareText({ hashtag }),
  navigatorRef = globalThis.navigator,
  windowRef = globalThis.window,
  documentRef = globalThis.document,
  urlApi = globalThis.URL,
  fileCtor = globalThis.File,
} = {}) {
  if (!blob) throw new Error("Blob unavailable");
  const shareText = String(text || buildShareText({ hashtag }));
  const file = typeof fileCtor === "function"
    ? new fileCtor([blob], filename, { type: blob.type || "image/png" })
    : null;
  const capability = canShareImageFile(file, { text: shareText, navigatorRef });
  if (capability.supported) {
    const payload = capability.withText && shareText ? { files: [file], text: shareText } : { files: [file] };
    try {
      await navigatorRef.share(payload);
      return { ok: true, method: "web-share", filename, withText: capability.withText };
    } catch (error) {
      if (error?.name === "AbortError") {
        return { ok: false, method: "cancelled", filename };
      }
      // 共有の実行に失敗した環境は、保存＋X投稿画面のフォールバックへ倒す。
    }
  }
  const result = shareImageOnX(blob, { filename, text: shareText, hashtag, windowRef, documentRef, urlApi });
  return { ...result, method: "fallback" };
}

/** Canvas を PNG 化して保存する。 */
export async function saveCanvasImage(canvas, { filename = exportFilename(), type = "image/png", quality, ...deps } = {}) {
  const blob = await canvasToBlob(canvas, type, quality);
  return saveImageBlob(blob, filename, deps);
}

/** Canvas を PNG 化して共有する（本命 Web Share API／フォールバック 保存＋X投稿画面）。 */
export async function shareCanvasImage(canvas, {
  filename = exportFilename(),
  hashtag = SHARE_HASHTAG,
  text = buildShareText({ hashtag }),
  type = "image/png",
  quality,
  ...deps
} = {}) {
  const blob = await canvasToBlob(canvas, type, quality);
  return shareImageBlob(blob, { filename, text, hashtag, ...deps });
}

/** 画像 URL を読み込み、デコード済みの Image を返す。 */
export function loadImage(url, { timeoutMs = 15000, imageCtor = globalThis.Image } = {}) {
  if (!url) return Promise.reject(new Error("Missing image URL"));
  if (typeof imageCtor !== "function") return Promise.reject(new Error("Image constructor unavailable"));
  return new Promise((resolve, reject) => {
    const img = new imageCtor();
    let settled = false;
    const done = (fn, value) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      img.onload = img.onerror = null;
      fn(value);
    };
    const timer = setTimeout(() => done(reject, new Error(`Image load timed out: ${url}`)), timeoutMs);
    img.decoding = "async";
    img.onload = () => {
      if (typeof img.decode === "function") {
        img.decode().then(() => done(resolve, img), () => done(resolve, img));
      } else {
        done(resolve, img);
      }
    };
    img.onerror = () => done(reject, new Error(`Failed to load image: ${url}`));
    img.src = url;
  });
}

/** 読み込み済みの Image を PNG data URL に変換する（SVG 内の <image> インライン化用）。 */
export function imageToDataUrl(img, { documentRef = globalThis.document } = {}) {
  const w = img?.naturalWidth || img?.width || 0;
  const h = img?.naturalHeight || img?.height || 0;
  if (!w || !h) throw new Error("Empty image dimensions");
  const canvas = documentRef.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas unavailable");
  ctx.drawImage(img, 0, 0, w, h);
  return canvas.toDataURL("image/png");
}

/**
 * SVG を複製し、内部の外部参照 <image href="..."> を PNG の data URL にインライン化する。
 * ブラウザは <img> 経由で描画する SVG の外部リソースを読み込まないため、Canvas 転写前に埋め込む。
 */
export async function inlineSvgImages(svgNode, {
  documentRef = globalThis.document,
  loadImageFn = loadImage,
  imageToDataUrlFn = imageToDataUrl,
} = {}) {
  const clone = svgNode.cloneNode(true);
  if (!clone.getAttribute("xmlns")) clone.setAttribute("xmlns", SVG_NS);
  const images = [...clone.querySelectorAll("image")];
  const cache = new Map();
  let usedXlink = false;
  for (const node of images) {
    const href = node.getAttribute("href") || node.getAttributeNS?.(XLINK_NS, "href") || "";
    if (!href || href.startsWith("data:")) continue;
    let task = cache.get(href);
    if (!task) {
      task = Promise.resolve()
        .then(() => loadImageFn(href))
        .then((img) => imageToDataUrlFn(img, { documentRef }))
        .catch(() => null);
      cache.set(href, task);
    }
    const dataUrl = await task;
    if (dataUrl) {
      node.setAttribute("href", dataUrl);
      node.setAttributeNS?.(XLINK_NS, "xlink:href", dataUrl);
      usedXlink = true;
    } else {
      node.removeAttributeNS?.(XLINK_NS, "href");
      node.remove();
    }
  }
  if (usedXlink && !clone.getAttribute("xmlns:xlink")) {
    clone.setAttribute("xmlns:xlink", XLINK_NS);
  }
  return clone;
}

/** SVG ノードを Canvas 描画に安全な UTF-8 data URL へ直列化する。 */
export function svgToDataUrl(svgNode, width, height, { serializerCtor = globalThis.XMLSerializer } = {}) {
  if (!svgNode.getAttribute("xmlns")) svgNode.setAttribute("xmlns", SVG_NS);
  if (width) svgNode.setAttribute("width", String(width));
  if (height) svgNode.setAttribute("height", String(height));
  const xml = new serializerCtor().serializeToString(svgNode);
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(xml)}`;
}

/** SVG ノードを外部画像ごと Canvas の指定矩形へ描画する。 */
export async function drawSvgToCanvas(ctx, svgNode, x, y, width, height, opts = {}) {
  const inlined = await inlineSvgImages(svgNode, opts);
  const dataUrl = svgToDataUrl(inlined, width, height, opts);
  const img = await (opts.loadImageFn || loadImage)(dataUrl);
  ctx.drawImage(img, x, y, width, height);
}
