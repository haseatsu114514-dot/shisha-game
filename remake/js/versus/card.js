// 博士に勝った配合、撃破順、1周のタイムを同じ一枚に残す。
import { el } from "../core/util.js";
import { buildFlavorCardData, formatFlavorCardGrams } from "../craft/flavor-card.js";
import { buildShareText, exportFilename, IMAGE_DOWNLOAD_STARTED, saveCanvasImage,
  shareCanvasImage, SHARE_GAME_URL } from "../core/share-image.js";
import { FINAL, RIVALS, FLAVORS } from "./rules.js";
import { formatPlayTime } from "./timer.js";
import { DESIGNS, prepareCard, printCard } from "./card-art.js";

export async function showCard(progress, onRestart, sound = () => {}) {
  const flavors = Object.fromEntries(Object.entries(FLAVORS).map(([id, name]) => [id, { name }]));
  const { rows } = buildFlavorCardData({ mix: progress.mix, flavors });
  const summary = rows.map(r => r.name + formatFlavorCardGrams(r.grams)).join("、");
  const time = formatPlayTime(progress.elapsedMs);
  const order = progress.defeated.map(id => id === FINAL.id ? "？？？" : RIVALS.find(r => r.id === id).name).join(" → ");
  const canvas = el("canvas", { width: 1080, height: 1080, role: "img",
    "aria-label": "全員撃破　" + order + "　クリアタイム " + time + "　勝利の一台　" + summary });
  const message = "左から撃破順。絵柄を選んで保存しよう";
  const status = el("p", { role: "status", text: message });
  const section = el("section.sv-card", [
    el("header", [el("h1", "全員撃破！"), el("div", [el("small", "CLEAR TIME"), el("b", time)])]),
  ]);
  const restart = el("button.sv-card-reset", { type: "button", text: "最初から遊ぶ", onclick: () => {
    sound("cursor");
    for (const item of section.children) item.inert = true;
    section.append(confirm);
    back.focus({ preventScroll: true });
  } });
  const back = el("button.sv-back", { type: "button", text: "戻る", onclick: () => {
    confirm.remove();
    for (const item of section.children) item.inert = false;
    restart.focus({ preventScroll: true });
  } });
  const confirm = el("div.sv-reset", { role: "dialog", "aria-label": "次の周回", "aria-modal": "true",
    onkeydown: event => { if (event.key === "Escape") back.click(); } }, [
    el("p", "今のカードを消して、最初から遊びますか？"),
    el("button.sv-go", { type: "button", text: "最初から遊ぶ", onclick: onRestart }), back,
  ]);
  const selector = el("div.sv-designs", { role: "group", "aria-label": "フレーバーカードの絵柄" });
  try {
    if (!rows.length) throw new Error("No mix");
    const art = await prepareCard(progress.defeated, rows);
    function select(index) {
      printCard(canvas, rows, progress, art, index);
      [...selector.children].forEach((item, i) => item.setAttribute("aria-pressed", String(i === index)));
      status.textContent = message;
    }
    DESIGNS.forEach(({ name, base, accent, band }, i) => {
      selector.append(el("button", {
        type: "button", style: { "--bg": base, "--fg": accent, "--stripe": band },
        onclick: () => { sound("cursor"); select(i); },
      }, [el("i"), name]));
    });
    select(0);
  } catch {
    // Canvas非対応や旧版に配合がない場合も、記録を読んで次の周回に進める。
    section.append(el("p", order), el("p", summary || "配合の記録がありません"), restart);
    return section;
  }

  const save = el("button.sv-back", { type: "button", text: "画像を保存" });
  const share = el("button.sv-go", { type: "button", text: "Xに投稿" });
  const text = buildShareText({
    lead: ["全員撃破！" + (progress.elapsedMs == null ? "" : "　クリアタイム " + time), order,
      "勝利の一台は " + summary].join("\n"),
    hashtag: "#水煙VS", url: new URL("versus.html", SHARE_GAME_URL).href,
  });
  async function exportCard(post) {
    sound("confirm");
    share.disabled = save.disabled = restart.disabled = true;
    selector.inert = true;
    try {
      const options = { filename: exportFilename("suien-vs"), text };
      const result = post ? await shareCanvasImage(canvas, options) : await saveCanvasImage(canvas, options);
      if (result.method === "download") status.textContent = IMAGE_DOWNLOAD_STARTED;
      if (result.method === "fallback") {
        status.textContent = "保存した画像を投稿に添付してください";
        if (!result.popupOpened) status.append(el("a", {
          href: result.intentUrl, target: "_blank", rel: "noopener noreferrer", text: "投稿画面を開く",
        }));
      }
    } catch {
      status.textContent = "画像を書き出せませんでした。もう一度お試しください";
    } finally {
      share.disabled = save.disabled = restart.disabled = false;
      selector.inert = false;
    }
  }
  save.onclick = () => exportCard(false);
  share.onclick = () => exportCard(true);
  section.append(el("div.sv-preview", [canvas]), selector, status, el("div.sv-export", [save, share]), restart);
  return section;
}
