// 大会の一台のフレーバーカードを選んで、端末へ保存・Xへ共有する小窓（#4793）。
// 書き出し・共有はプリクラと同じ共通部品（core/share-image.js）を使う。
import { el } from "../core/util.js";
import { DB } from "../core/data.js";
import { modal } from "../core/ui.js";
import { imgFileUrl } from "../core/img-file.js";
import { buildShareText, exportFilename, loadImage, saveCanvasImage, shareCanvasImage } from "../core/share-image.js";
import { FLAVOR_CARD_TEMPLATES, buildFlavorCardData, renderFlavorCard } from "./flavor-card.js";

const LOGO = "ui/ui_title_logo_rich.webp";
let logoTask = null;
// ロゴが読めない時は題名の文字で代えて、保存・共有は止めない。
const titleLogo = () => logoTask ||= loadImage(imgFileUrl(LOGO), { timeoutMs: 8000 }).catch(() => { logoTask = null; return null; });

/** 配合が記録された一台だけカードにできる（古い保存・記録なしは出さない）。 */
export const hasFlavorCardMix = mix => Object.values(mix || {}).some(grams => Number.isFinite(grams) && grams > 0);

/** 共有文の頭。場面（大会・章の節目）で少し変える。 */
export const flavorCardShareLead = ({ event = "", milestone = "" } = {}) =>
  milestone ? `${milestone}。${event ? `${event}で作った一台を` : "作った一台を"}フレーバーカードにしました。`
    : `${event ? `${event}で作った一台を` : "作った一台を"}フレーバーカードにしました。`;

export async function openFlavorCard({ mix, event = "", milestone = "" } = {}) {
  await globalThis.document?.fonts?.ready;
  const logo = await titleLogo();
  const data = buildFlavorCardData({ mix, flavors: DB.flavorById, event });
  const canvas = document.createElement("canvas");
  const preview = el("img.fc-preview", { alt: "フレーバーカードの見本", dataset: { test: "flavor-card-preview" },
    style: { display: "block", width: "100%", height: "auto", borderRadius: "6px" } });
  const status = el("small.fc-status", { role: "status", dataset: { test: "flavor-card-status" } });
  let template = FLAVOR_CARD_TEMPLATES[0].id;
  let busy = false;
  const draw = () => {
    renderFlavorCard(canvas, data, { template, logo });
    preview.src = canvas.toDataURL("image/png");
    for (const chip of chips) chip.setAttribute("aria-pressed", String(chip.dataset.template === template));
  };
  const chips = FLAVOR_CARD_TEMPLATES.map(item => el("button.btn.fc-template", { type: "button", text: item.label,
    "aria-pressed": "false", dataset: { test: "flavor-card-template", template: item.id },
    style: { flex: "1 1 0", minWidth: "0", minHeight: "44px", padding: "6px 8px" },
    onclick: () => { if (busy || template === item.id) return; template = item.id; draw(); } }));
  const filename = () => exportFilename("suien-flavor-card");
  const run = (button, action) => async () => {
    if (busy) return;
    busy = true;
    button.disabled = true;
    status.textContent = "";
    try {
      status.textContent = await action();
    } catch {
      status.textContent = "画像を書き出せませんでした。もう一度お試しください";
    } finally {
      busy = false;
      button.disabled = false;
    }
  };
  const save = el("button.btn", { type: "button", text: "画像で保存", dataset: { test: "flavor-card-save" },
    style: { flex: "1 1 0", minWidth: "0", minHeight: "44px" } });
  save.onclick = run(save, async () => { await saveCanvasImage(canvas, { filename: filename() }); return "端末に保存しました"; });
  const share = el("button.btn", { type: "button", text: "Xで共有", dataset: { test: "flavor-card-share" },
    style: { flex: "1 1 0", minWidth: "0", minHeight: "44px" } });
  share.onclick = run(share, async () => {
    const result = await shareCanvasImage(canvas, { filename: filename(), text: buildShareText({ lead: flavorCardShareLead({ event, milestone }) }) });
    return result.method === "fallback" ? "画像を保存し、Xの投稿画面を開きました。画像を添えて投稿してください"
      : result.method === "cancelled" ? "" : "共有しました";
  });
  draw();
  // 縦画面の写し（looks/vertical/sheet-mirror.js）は style を写さないので、並びは fc-row の class でも組む。
  const row = children => el("div.fc-row", { style: { display: "flex", gap: "8px", marginTop: "10px" } }, children);
  return modal({
    title: "カードを作る",
    className: "flavor-card-modal",
    body: el("div.fc-dialog", { dataset: { test: "flavor-card" } }, [
      preview,
      row(chips),
      row([save, share]),
      status,
    ]),
    options: [{ label: "閉じる", value: null, test: "flavor-card-close" }],
  });
}

/** 結果画面・章の節目に置く入口のボタン。配合の記録が無い一台では作らない。 */
export function flavorCardButton({ mix, event = "", milestone = "", test = "flavor-card-open" } = {}) {
  if (!hasFlavorCardMix(mix)) return null;
  const snapshot = { ...mix };
  const button = el("button.btn", { type: "button", text: "フレーバーカード", dataset: { test }, onclick: async () => {
    if (button.disabled) return;
    button.disabled = true;
    try { await openFlavorCard({ mix: snapshot, event, milestone }); }
    finally { button.disabled = false; }
  } });
  return button;
}
