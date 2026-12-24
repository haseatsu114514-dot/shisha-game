// 博士に勝った配合、撃破順、1周のタイムを同じ一枚に残す。
import { el } from "../core/util.js";
import { buildFlavorCardData, formatFlavorCardGrams } from "../craft/flavor-card.js";
import { buildShareText, exportFilename, IMAGE_DOWNLOAD_STARTED, saveCanvasImage,
  shareCanvasImage, SHARE_GAME_URL } from "../core/share-image.js";
import { FINAL, RIVALS, FLAVORS } from "./rules.js";
import { formatPlayTime } from "./timer.js";
import { DESIGNS, prepareCard, printCard } from "./card-art.js";

const mark = path => el("span", { "aria-hidden": "true",
  html: `<svg viewBox="0 0 24 24"><path d="${path}"/></svg>` });

export async function showCard(progress, onRestart, sound = () => {}, onTitle, onTrailer) {
  const flavors = Object.fromEntries(Object.entries(FLAVORS).map(([id, name]) => [id, { name }]));
  const { rows } = buildFlavorCardData({ mix: progress.mix, flavors });
  const summary = rows.map(r => r.name + formatFlavorCardGrams(r.grams)).join("、");
  const title = "水煙VS（シーシャバーサス）";
  const time = formatPlayTime(progress.elapsedMs);
  const order = progress.defeated.map(id => id === FINAL.id ? "？？？" : RIVALS.find(r => r.id === id).name).join("→");
  const canvas = el("canvas", { width: 1080, height: 1080, role: "img",
    "aria-label": title + "　全員撃破　" + order + "　クリアタイム " + time + "　勝利の一台　" + summary });
  const message = "左から撃破順";
  const status = el("p", { role: "status", text: message });
  const section = el("section.sv-card", [
    el("header", [el("h1", [mark("M7 4h10v6a5 5 0 0 1-10 0zM7 6H3v2a5 5 0 0 0 5 5m9-7h4v2a5 5 0 0 1-5 5M12 15v5m-4 0h8"), "全員撃破！"]),
      el("div", [el("small", "CLEAR TIME"), el("b", { text: time, style: { "--digits": time.length } })])]),
  ]);
  function openSheet(trigger, sheet) {
    for (const item of section.children) item.inert = true;
    const back = el("button.sv-back", { type: "button", text: "戻る", onclick: () => {
      sheet.remove();
      for (const item of section.children) item.inert = false;
      trigger.focus({ preventScroll: true });
    } });
    sheet.onkeydown = event => { if (event.key === "Escape") back.click(); };
    sheet.append(back);
    section.append(sheet);
    back.focus({ preventScroll: true });
  }
  const home = el("button.sv-card-title", { type: "button", onclick: () => {
    sound("confirm");
    onTitle();
  } }, [mark("M3 10 12 3l9 7v11h-6v-7H9v7H3Z"), "タイトルへ"]);
  const preview = el("button.sv-replay-promo", { type: "button", onclick: () => {
    sound("confirm");
    onTrailer();
  } }, [
    el("img", { src: "../promo/img/logo-s.webp", alt: "水煙前線 -EN:CODE-",
      onerror: e => { e.currentTarget.hidden = true; } }),
    mark("M3 5h7l2 2 2-2h7v14h-7l-2 2-2-2H3zM12 7v14"), "おまけ",
  ]);
  const restart = el("button.sv-card-reset", { type: "button", onclick: () => {
    sound("cursor");
    const confirm = el("div.sv-reset", { role: "dialog", "aria-label": "次の周回", "aria-modal": "true" }, [
      el("p", "今のカードを消して、最初から遊びますか？"),
      el("button.sv-go", { type: "button", text: "最初から遊ぶ", onclick: () => {
        confirm.inert = true; // 保存が終わるまで、周回を重ねて開始しない。
        onRestart();
      } }),
    ]);
    openSheet(restart, confirm);
  } }, [mark("M4 4v6h6M4 10a8.5 8.5 0 1 1 1 7"), "最初から遊ぶ"]);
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
    section.append(el("p", order), el("p", summary || "配合の記録がありません"), preview,
      el("div.sv-card-tools", [home, restart]));
    return section;
  }

  const save = el("button.sv-back", { type: "button" }, [mark("M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5"), "画像を保存"]);
  const share = el("button.sv-go", { type: "button" }, [mark("M12 15V3M7 8l5-5 5 5M6 12H4v9h16v-9h-2"), "Xに投稿"]);
  const text = buildShareText({
    lead: ["#" + title + "全員撃破！" + (progress.elapsedMs == null ? "" : " クリアタイム " + time),
      order, "勝利の一台 " + summary].join("\n"),
    hashtag: "#水煙VS", url: new URL("versus.html", SHARE_GAME_URL).href,
  });
  // 画像しか渡せない端末でも、共有前に本文を用意できる。操作なしにクリップボードを上書きしない。
  const copy = el("button.sv-copy", { type: "button", onclick: async () => {
    sound("cursor");
    try {
      await navigator.clipboard.writeText(text);
      status.textContent = "投稿文をコピーしました";
    } catch {
      if (!copy.isConnected || copy.disabled || copy.closest("[inert]")) return;
      const body = el("textarea", { readonly: true, "aria-label": "投稿文", text });
      function selectText() {
        body.focus({ preventScroll: true });
        body.select();
        body.scrollTop = 0;
      }
      openSheet(copy, el("div.sv-copy-panel", { role: "dialog", "aria-label": "投稿文をコピー", "aria-modal": "true" }, [
        el("p", "選択した投稿文をコピーしてください"), body,
        el("button.sv-go", { type: "button", text: "すべて選択", onclick: selectText }),
      ]));
      selectText();
    }
  } }, [mark("M8 8h12v13H8zM4 16V3h12"), "投稿文をコピー"]);
  async function exportCard(post) {
    sound("confirm");
    share.disabled = save.disabled = copy.disabled = home.disabled = restart.disabled = true;
    selector.inert = preview.disabled = true;
    try {
      const options = { filename: exportFilename("suien-vs"), text };
      const result = post ? await shareCanvasImage(canvas, options) : await saveCanvasImage(canvas, options);
      if (result.method === "download") status.textContent = IMAGE_DOWNLOAD_STARTED;
      if (result.method === "web-share") {
        status.textContent = result.withText ? message : "共有は画像のみ。投稿文は下からコピー";
      }
      if (result.method === "fallback") {
        status.textContent = "保存した画像を添付";
        if (!result.popupOpened) status.append(el("a", {
          href: result.intentUrl, target: "_blank", rel: "noopener noreferrer", text: "Xで開く",
        }));
      }
    } catch {
      status.textContent = "画像を書き出せませんでした。もう一度お試しください";
    } finally {
      share.disabled = save.disabled = copy.disabled = home.disabled = restart.disabled = false;
      selector.inert = preview.disabled = false;
    }
  }
  save.onclick = () => exportCard(false);
  share.onclick = () => exportCard(true);
  section.append(el("div.sv-preview", [canvas]), status, selector, el("div.sv-export", [save, share]), preview,
    el("div.sv-card-tools", [home, copy, restart]));
  return section;
}
