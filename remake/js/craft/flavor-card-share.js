// 大会の一台のフレーバーカードを選んで、端末へ保存・Xへ共有する小窓（#4793）。
// 書き出し・共有はプリクラと同じ共通部品（core/share-image.js）を使う。
import { el } from "../core/util.js";
import { DB } from "../core/data.js";
import { modal } from "../core/ui.js";
import { imgFileUrl } from "../core/img-file.js";
import { STORE_LOGOS, storeLogoUrl } from "../core/store-logos.js";
import {
  IMAGE_DOWNLOAD_STARTED, X_IMAGE_HINT, buildShareText, canShareImageFile, dataUrlToBlob,
  exportFilename, loadImage, saveImageBlob, shareImageBlob, shareImageOnX,
} from "../core/share-image.js";
import { state } from "../core/state.js";
import { canvasFontReady } from "../core/vn-fonts.js";
import { chapterDay } from "../core/chapter-clock.js";
import { FLAVOR_CARD_TEMPLATES, buildFlavorCardData, flavorCardGameDay, formatFlavorCardGrams, formatFlavorRowLabel, renderFlavorCard } from "./flavor-card.js";

const GAME_LOGO = "ui/ui_title_logo_rich.webp";
let gameLogoTask = null;
let tonariLogoTask = null;
// ロゴが読めない時は文字で代えて、保存・共有は止めない。
const loadGameLogo = () => gameLogoTask ||= loadImage(imgFileUrl(GAME_LOGO), { timeoutMs: 8000 })
  .catch(() => { gameLogoTask = null; return null; });
/** Tonari ロゴをカードの紙色に合わせたセピア単色へ寄せ、少し透かして印刷らしく馴染ませる。 */
function tintTonariLogo(image) {
  if (!image || typeof document === "undefined") return image;
  const w = image.naturalWidth || image.width, h = image.naturalHeight || image.height;
  if (!w || !h) return image;
  const canvas = document.createElement("canvas");
  canvas.width = w; canvas.height = h;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return image;
  ctx.drawImage(image, 0, 0);
  try {
    const data = ctx.getImageData(0, 0, w, h);
    const px = data.data;
    const dark = [74, 52, 38], light = [247, 242, 230];
    for (let i = 0; i < px.length; i += 4) {
      if (px[i + 3] === 0) continue;
      const l = (0.299 * px[i] + 0.587 * px[i + 1] + 0.114 * px[i + 2]) / 255;
      px[i] = dark[0] + (light[0] - dark[0]) * l;
      px[i + 1] = dark[1] + (light[1] - dark[1]) * l;
      px[i + 2] = dark[2] + (light[2] - dark[2]) * l;
      px[i + 3] = px[i + 3] * 0.85;
    }
    ctx.putImageData(data, 0, 0);
    return canvas;
  } catch { return image; }
}

const loadTonariLogo = () => tonariLogoTask ||= (() => {
  const url = storeLogoUrl("tonari");
  const frame = STORE_LOGOS.tonari?.frame;
  if (!url) return Promise.resolve(null);
  return loadImage(url, { timeoutMs: 8000 })
    .then(image => ({ image: tintTonariLogo(image), frame }))
    .catch(() => { tonariLogoTask = null; return null; });
})();

/** Canvas 描画前にカード用の同梱フォント（ペン字 "Suien Hand"・本文 "Suien Gothic"）を読み込む。 */
async function ensureCardFonts(data) {
  const fonts = globalThis.document?.fonts;
  if (!fonts) return;
  const sample = [
    data.day, data.made,
    ...(data.rows || []).flatMap(row => [row.brand, row.name, formatFlavorCardGrams(row.grams)]),
  ].filter(Boolean).join("") || "あア亜Aa0123456789g";
  if (typeof fonts.load === "function") {
    await Promise.race([
      Promise.allSettled([
        fonts.load('400 40px "Suien Hand"', sample),
        canvasFontReady(),
      ]),
      new Promise(resolve => setTimeout(resolve, 4000)),
    ]).catch(() => {});
  }
  await Promise.resolve(fonts.ready).catch(() => {});
}

/** 配合が記録された一台だけカードにできる（古い保存・記録なしは出さない）。 */
export const hasFlavorCardMix = mix => Object.values(mix || {}).some(grams => Number.isFinite(grams) && grams > 0);

/** 共有文の頭。場面（大会・章の節目）で少し変える。 */
export const flavorCardShareLead = ({ event = "", milestone = "" } = {}) =>
  milestone ? `${milestone}。${event ? `${event}で作った一台を` : "作った一台を"}フレーバーカードにしました。`
    : `${event ? `${event}で作った一台を` : "作った一台を"}フレーバーカードにしました。`;

// 提供時の見本と、開いて保存する画像は同じ一枚を使う。画面の幅に合わせて描き直さない。
function makeCard(mix, event) {
  // 日付は端末の実日付でなくゲーム内の日（通算日と章内日）で書く。
  const data = buildFlavorCardData({ mix, flavors: DB.flavorById, event, dayText: flavorCardGameDay(state.day || 1, chapterDay(state)) });
  const canvas = document.createElement("canvas");
  const ready = Promise.all([ensureCardFonts(data), loadTonariLogo(), loadGameLogo()]).then(([, tonariLogo, gameLogo]) => {
    const art = { tonariLogo, gameLogo };
    renderFlavorCard(canvas, data, art);
    return { art, png: canvas.toDataURL("image/png") };
  });
  return { canvas, data, ready };
}

const recipeText = data => data.rows.map(row => `${formatFlavorRowLabel(row)} ${formatFlavorCardGrams(row.grams)}`).join("、");

export async function openFlavorCard({ mix, event = "", milestone = "", prepared } = {}) {
  const { canvas, data, ready } = prepared || makeCard(mix, event);
  const { art, png } = await ready;
  // 提供時は見本の下に配合の一覧がある。結果から開いたときだけ、画像に配合も読み上げさせる。
  const alt = [data.day, data.made, !prepared && recipeText(data)].filter(Boolean).join("、");
  // 見本の絵・選んだ型・案内の文・書き出し中のボタンはここに持つ。縦だけの時は横の部品を作らず、
  // 縦のシート（looks/vertical/sheet-mirror.js の formNodes）がこの値を読んで描く（#5702）。
  let src = png, blob = dataUrlToBlob(png), said = "", template = FLAVOR_CARD_TEMPLATES[0].id;
  let busy = null;
  let parts = null;
  const paint = () => {
    if (!parts) return;
    parts.preview.src = src;
    parts.status.textContent = said;
    for (const chip of parts.chips) chip.setAttribute("aria-pressed", String(chip.dataset.template === template));
    for (const [id, button] of Object.entries(parts.buttons)) button.disabled = busy === id;
  };
  const pick = id => {
    if (busy || template === id) return;
    template = id;
    renderFlavorCard(canvas, data, { template, ...art });
    src = canvas.toDataURL("image/png");
    blob = dataUrlToBlob(src);
    paint();
  };
  const filename = () => exportFilename("suien-flavor-card");
  const text = buildShareText({ lead: flavorCardShareLead({ event, milestone }) });
  const native = typeof File === "function" && canShareImageFile(new File([blob], filename(), { type: blob.type }), { text }).supported;
  const actions = [
    { id: "save", label: "画像を保存", short: "保存", act: () => { saveImageBlob(blob, filename()); return IMAGE_DOWNLOAD_STARTED; } },
    native && { id: "share", label: "シェア", act: async () => {
      const result = await shareImageBlob(blob, { filename: filename(), text });
      return result.method === "fallback" ? X_IMAGE_HINT
        : result.method === "cancelled" ? "" : "共有しました";
    } },
    { id: "x", label: "Xで共有", act: () => {
      shareImageOnX(blob, { filename: filename(), text });
      return X_IMAGE_HINT;
    } },
  ].filter(Boolean);
  const run = ({ id, act }) => async () => {
    if (busy) return;
    busy = id;
    said = "";
    paint();
    try {
      said = await act();
    } catch {
      said = "画像を書き出せませんでした。もう一度お試しください";
    } finally {
      busy = null;
      paint();
    }
  };
  const chooser = FLAVOR_CARD_TEMPLATES.length > 1;
  // 横の画面の部品。縦の写し（looks/vertical/sheet-mirror.js）は style を写さないので、並びは fc-row の class でも組む。
  const body = () => {
    const row = children => el("div.fc-row", { style: { display: "flex", gap: "8px", marginTop: "10px" } }, children);
    const preview = el("img.fc-preview", { alt, dataset: { test: "flavor-card-preview" },
      style: { display: "block", width: "100%", height: "auto", borderRadius: "6px" } });
    const status = el("small.fc-status", { role: "status", dataset: { test: "flavor-card-status" } });
    const chips = FLAVOR_CARD_TEMPLATES.map(item => el("button.btn.fc-template", { type: "button", text: item.label,
      "aria-pressed": "false", dataset: { test: "flavor-card-template", template: item.id },
      style: { flex: "1 1 0", minWidth: "0", minHeight: "44px", padding: "6px 8px" },
      onclick: () => pick(item.id) }));
    const buttons = Object.fromEntries(actions.map(action => [action.id, el("button.btn", { type: "button", text: action.label,
      dataset: { test: `flavor-card-${action.id}` }, style: { flex: "1 1 0", minWidth: "0", minHeight: "44px" }, onclick: run(action) })]));
    parts = { preview, status, chips, buttons };
    paint();
    return el("div.fc-dialog", { dataset: { test: "flavor-card" } }, [
      preview,
      prepared && el("div.fc-mix", data.rows.map(row => el("div.fc-ingredient", [
        el("span", formatFlavorRowLabel(row)), el("b", formatFlavorCardGrams(row.grams)),
      ]))),
      ...(chooser ? [row(chips)] : []),
      row(Object.values(buttons)),
      status,
    ]);
  };
  // 縦のシートの中身。写しが横の部品から作っていた物と同じ並び・同じクラスで組む（読み上げの印 role="status" は元の部品のまま付ける）。
  const tree = { tag: "div", cls: "fc-dialog", test: "flavor-card", children: [
    { tag: "img", cls: "fc-preview", test: "flavor-card-preview", alt, src: () => src },
    prepared && { tag: "div", cls: "fc-mix", children: data.rows.map(row => ({ tag: "div", cls: "fc-ingredient", children: [
      { tag: "span", text: formatFlavorRowLabel(row) }, { tag: "b", text: formatFlavorCardGrams(row.grams) },
    ] })) },
    chooser && { tag: "div", cls: "fc-row", row: true, children: FLAVOR_CARD_TEMPLATES.map(item => ({
      tag: "button", cls: "btn fc-template", test: "flavor-card-template", text: item.label,
      pressed: () => template === item.id, run: () => pick(item.id) })) },
    { tag: "div", cls: "fc-row", row: true, children: actions.map(action => ({
      tag: "button", cls: "btn", test: `flavor-card-${action.id}`, text: action.short || action.label,
      label: action.label,
      disabled: () => busy === action.id, run: run(action) })) },
    { tag: "small", cls: "fc-status", role: "status", test: "flavor-card-status", text: () => said },
  ] };
  return modal({
    title: prepared ? "フレーバーカード" : "カードを作る",
    className: "flavor-card-modal",
    body,
    verticalSheet: { tree },
    options: [{ label: "閉じる", value: null, test: "flavor-card-close" }],
  });
}

/** 結果画面・章の節目に置く入口のボタン。配合の記録が無い一台では作らない。 */
export function flavorCardButton({ mix, event = "", milestone = "", test = "flavor-card-open", preview = false } = {}) {
  if (!hasFlavorCardMix(mix)) return null;
  const snapshot = { ...mix };
  const prepared = preview && makeCard(snapshot, event);
  const button = el("button.btn", { type: "button", text: "フレーバーカード", dataset: { test }, onclick: async () => {
    if (button.disabled) return;
    button.disabled = true;
    try { await openFlavorCard({ mix: snapshot, event, milestone, prepared }); }
    finally { button.disabled = false; }
  } });
  if (prepared) {
    const { canvas, data } = prepared;
    // ロゴや書体の読み込み中も文字で配合を表示する。
    renderFlavorCard(canvas, data);
    button.setAttribute("aria-label", `フレーバーカードを開く　${recipeText(data)}`);
    button.replaceChildren(canvas);
    // 小画面で手書きの細い線が欠けないよう、原画の完成後は画像として縮小表示する。
    prepared.ready.then(({ png }) => {
      const image = el("img", { alt: "", draggable: "false", onload: () => canvas.replaceWith(image), src: png });
    });
  }
  return button;
}
