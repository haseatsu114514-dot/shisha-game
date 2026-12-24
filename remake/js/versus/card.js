// 博士に勝った配合、撃破順、1周のタイムを同じ一枚に残す。
import { el } from "../core/util.js";
import { buildFlavorCardData, formatFlavorCardGrams } from "../craft/flavor-card.js";
import { buildShareText, exportFilename, IMAGE_DOWNLOAD_STARTED, saveCanvasImage,
  shareCanvasImage, SHARE_GAME_URL } from "../core/share-image.js";
import { FINAL, RIVALS, FLAVORS, shortFlavor } from "./rules.js";
import { formatPlayTime } from "./timer.js";
import { DESIGNS, prepareCard, printCard } from "./card-art.js";
import { titleRecord } from "./epithet.js";
import { VS_HOSE, VS_PHRASE } from "../core/versus-gift.js";
import { hosePreview } from "../looks/vertical/hose-preview.js";

const mark = path => el("span", { "aria-hidden": "true",
  html: `<svg viewBox="0 0 24 24"><path d="${path}"/></svg>` });

export async function showCard(progress, onRestart, sound = () => {}, onTitle, onTrailer) {
  const flavors = Object.fromEntries(Object.entries(FLAVORS).map(([id, name]) => [id, { name }]));
  const { rows } = buildFlavorCardData({ mix: progress.mix, flavors });
  const summary = rows.map(r => r.name + formatFlavorCardGrams(r.grams)).join("、");
  const title = "水煙VS（シーシャバーサス）";
  const time = formatPlayTime(progress.elapsedMs);
  const { name: earned, reason, ranked, grams, favorites } = titleRecord(progress);
  const order = progress.defeated.map(id => id === FINAL.id ? "？？？" : RIVALS.find(r => r.id === id).name).join("→");
  const canvas = el("canvas", { width: 1080, height: 1080, role: "img",
    "aria-label": title + "　全員撃破　称号「" + earned + "」　左から撃破順 " + order + "　クリアタイム " + time + "　勝利の一台　" + summary });
  const message = "称号「" + earned + "」";
  const badge = el("button.sv-earned", { type: "button", "aria-label": message + "　由来を見る", onclick: () => {
    sound("cursor");
    openSheet(badge, el("div.sv-gift.sv-record", { role: "dialog", "aria-label": "称号の由来", "aria-modal": "true" }, [
      el("small", "クリアタイム　" + time), el("strong", earned),
      el("div.sv-ticket", [el("small", reason),
        ranked.length > 0 && el("ol", ranked.map(id => el("li", {
          class: favorites.includes(id) ? "favorite" : "",
          style: { "--amount": (100 * grams[id] / grams[ranked[0]]) + "%" },
        }, [shortFlavor(id), el("b", grams[id] + "g")])))]),
      ranked.length > 0 && el("small", "タイムと使った葉の量で称号が変わる！"),
    ]));
  } }, [message, mark("M12 11v6M12 7v.5M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0")]);
  const status = el("p", { role: "status" }, [badge]);
  let restore;
  function notify(text) {
    clearTimeout(restore);
    status.textContent = text;
    restore = setTimeout(() => status.replaceChildren(badge), 3500);
  }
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
    "おまけ",
  ]);
  // 合言葉を開く操作は共有と独立。記念画像・投稿文には含めない。
  const bonus = el("button.sv-gift-open", { type: "button", onclick: () => {
    sound("confirm");
    const word = el("b.sv-phrase", VS_PHRASE);
    const copyWord = el("button.sv-go", { type: "button", text: "あいことばをコピー", onclick: async () => {
      try {
        await navigator.clipboard.writeText(VS_PHRASE);
        copyWord.textContent = "コピーしました";
      } catch {
        if (!word.isConnected) return;
        const range = document.createRange();
        range.selectNodeContents(word);
        window.getSelection()?.removeAllRanges();
        window.getSelection()?.addRange(range);
        copyWord.textContent = "長押しでコピー";
      }
    } });
    openSheet(bonus, el("div.sv-gift", { role: "dialog", "aria-label": "クリア特典", "aria-modal": "true" }, [
      el("strong", "水煙VS　クリア特典"),
      el("div.sv-gift-prize", [
        el("span", { html: hosePreview(VS_HOSE) }),
        el("b", "ホース限定色「" + VS_HOSE.name + "」"),
      ]),
      el("div.sv-ticket", [el("small", "本編で使えるあいことば"), word]),
      el("div.sv-gift-help", ["『水煙前線』リリース後に", el("br"), "メニュー → アワードで入力！"]),
      copyWord,
    ]));
  } }, [mark("M2 8h20v4H2zM4 12v9h16v-9M12 8v13M12 8C2 8 5 0 9 3Q11 4 12 8C22 8 19 0 15 3Q13 4 12 8"), "クリア特典"]);
  const extras = el("div.sv-extras", [preview, bonus]);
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
      status.replaceChildren(badge);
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
    section.append(badge, el("p", order), el("p", summary || "配合の記録がありません"), extras,
      el("div.sv-card-tools", [home, restart]));
    return section;
  }

  const save = el("button.sv-back", { type: "button" }, [mark("M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5"), "画像を保存"]);
  const share = el("button.sv-go", { type: "button" }, [mark("M12 15V3M7 8l5-5 5 5M6 12H4v9h16v-9h-2"), "Xに投稿"]);
  const text = buildShareText({
    lead: ["#" + title + "全員撃破！" + (progress.elapsedMs == null ? "" : " クリアタイム " + time),
      message, order, "勝利の一台 " + summary].join("\n"),
    hashtag: "#水煙VS", url: new URL("versus.html", SHARE_GAME_URL).href,
  });
  // 画像しか渡せない端末でも、共有前に本文を用意できる。操作なしにクリップボードを上書きしない。
  const copy = el("button.sv-copy", { type: "button", onclick: async () => {
    sound("cursor");
    try {
      await navigator.clipboard.writeText(text);
      notify("投稿文をコピーしました");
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
    clearTimeout(restore);
    status.replaceChildren(badge);
    share.disabled = save.disabled = copy.disabled = home.disabled = restart.disabled = true;
    selector.inert = extras.inert = badge.disabled = true;
    try {
      const options = { filename: exportFilename("suien-vs"), text };
      const result = post ? await shareCanvasImage(canvas, options) : await saveCanvasImage(canvas, options);
      if (result.method === "download") notify(IMAGE_DOWNLOAD_STARTED);
      if (result.method === "web-share" && !result.withText) {
        notify("共有は画像のみ。投稿文は下からコピー");
      }
      if (result.method === "fallback") {
        notify("保存した画像を添付");
        if (!result.popupOpened) clearTimeout(restore); // 手動で開くリンクは残す。
        if (!result.popupOpened) status.append(el("a", {
          href: result.intentUrl, target: "_blank", rel: "noopener noreferrer", text: "Xで開く",
        }));
      }
    } catch {
      notify("画像を書き出せませんでした。もう一度お試しください");
    } finally {
      share.disabled = save.disabled = copy.disabled = home.disabled = restart.disabled = false;
      selector.inert = extras.inert = badge.disabled = false;
    }
  }
  save.onclick = () => exportCard(false);
  share.onclick = () => exportCard(true);
  section.append(el("div.sv-preview", [canvas]), status, selector, el("div.sv-export", [save, share]), extras,
    el("div.sv-card-tools", [home, copy, restart]));
  return section;
}
