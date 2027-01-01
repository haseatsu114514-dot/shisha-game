// 最後の一台の配合、撃破順、1周のタイムを同じ一枚に残す。
import { el } from "../core/util.js";
import { flavorPackageArt } from "../daily/shop-product-art.js";
import { buildFlavorCardData, formatFlavorCardGrams } from "../craft/flavor-card.js";
import { buildShareText, exportFilename, IMAGE_DOWNLOAD_STARTED, saveCanvasImage,
  shareCanvasImage, SHARE_GAME_URL } from "../core/share-image.js";
import { RIVALS, FLAVORS, shortFlavor } from "./rules.js";
import { formatPlayTime } from "./timer.js";
import { DESIGNS, prepareCard, printCard } from "./card-art.js";
import { titleRecord } from "./epithet.js";
import { coinIcon } from "./coins.js";
import { chooseDifficulty } from "./difficulty-menu.js";
import { storyDifficulty } from "./story-difficulty.js";

const mark = path => el("span", { "aria-hidden": "true",
  html: `<svg viewBox="0 0 24 24"><path d="${path}"/></svg>` });
const loupe = () => mark("M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0M15 15l6 6M7 10h6M10 7v6");

export async function showCard(progress, {
  sound, current, onTitle, onDuel, onGacha, onRestart, onExtra, onEnding, hasCredits,
}) {
  const flavors = Object.fromEntries(Object.entries(FLAVORS).map(([id, name]) => [id, { name }]));
  const { rows } = buildFlavorCardData({ mix: progress.mix, flavors });
  const mix = rows.map(r => r.name + formatFlavorCardGrams(r.grams));
  const summary = mix.join("・");
  const course = progress.difficulty ? storyDifficulty(progress.difficulty).label : "旧記録";
  const title = "水煙VS（シーシャバーサス）　" + course;
  const time = formatPlayTime(progress.elapsedMs);
  const { name: earned, reason, ranked, grams, favorites } = titleRecord(progress);
  const order = progress.defeated.map(id => RIVALS.find(r => r.id === id)?.name ?? "？？？").join("→");
  // 初回は画面に載せる前に描く。言語を固定し、絵柄を切り替えても同じ字形・字幅にする。
  const canvas = el("canvas", { width: 1080, height: 1080, lang: "ja", role: "img",
    "aria-label": title + "　全員撃破　称号「" + earned + "」　左から撃破順 " + order + "　クリアタイム " + time + "　勝利の一台　" + mix.join("、") });
  const message = "称号「" + earned + "」";
  // 拡大中も称号と集計はそのまま置き、閉じたら見ていた商品に戻す。
  function inspectFlavor(id, trigger) {
    sound("cursor");
    openSheet(trigger, el("div.sv-tally-pack-view", { role: "dialog", "aria-label": FLAVORS[id], "aria-modal": "true" }, [
      flavorPackageArt(id, 49, { unit: "cqw", fallback: () => el("i") }),
      el("div.sv-tally-pack-caption", [FLAVORS[id], el("b", grams[id] + "g")]),
    ]), trigger.closest(".sv-record"));
  }
  const badge = el("button.sv-earned", { type: "button", "aria-label": message + "　由来を見る", onclick: () => {
    sound("cursor");
    const split = earned.indexOf("の") + 1;
    openSheet(badge, el("div.sv-record", { role: "dialog", "aria-label": "称号の由来", "aria-modal": "true" }, [
      el("div.sv-title-award", [
        el("small", "獲得称号"),
        el("strong", { style: { "--letters": earned.length } }, [el("span", earned.slice(0, split)), earned.slice(split)]),
      ]),
      el("div.sv-ledger", [
        el("div.sv-pace", [
          el("small", [mark("M10 2h4M12 6V3M18 7l2-2M20 14a8 8 0 1 1-16 0 8 8 0 1 1 16 0M12 10v4l3 2"), "クリアタイム"]),
          el("b", time),
        ]),
        el("div.sv-taste", [
          el("small", [mark("M4 18C3 8 10 5 21 4c-1 11-4 17-15 15M3 22l12-12"), reason]),
          favorites.length === 1 && el("b", shortFlavor(favorites[0])),
        ]),
        ranked.length > 0 && el("ol", { "aria-label": "この周回で使ったフレーバー" }, ranked.map(id => el("li", {
          class: favorites.includes(id) ? "favorite" : "",
          style: { "--amount": (100 * grams[id] / grams[ranked[0]]) + "%" },
        }, [
          el("button", { type: "button", "aria-haspopup": "dialog", onclick: e => inspectFlavor(id, e.currentTarget) }, [
            el("span.sv-tally-pack", [
              flavorPackageArt(id, 1, { unit: "em", fallback: () => el("i") }),
              loupe(),
            ]),
            el("span.sv-leaf-name", shortFlavor(id)), el("i.sv-amount"), el("b", grams[id] + "g"),
          ]),
        ]))),
      ]),
      ranked.length > 0 && el("small", "タイムと使った葉の量で称号が変わる！"),
    ]));
  } }, [mark("M5 4h14v4a7 7 0 0 1-14 0ZM5 6H2v2a5 5 0 0 0 5 5M19 6h3v2a5 5 0 0 1-5 5M12 15v5M7 21h10"), "称号の由来", mark("M9 5l7 7-7 7")]);
  const status = el("p", { role: "status" });
  let restore;
  function notify(text) {
    clearTimeout(restore);
    status.textContent = text;
    restore = setTimeout(() => status.replaceChildren(), 3500);
  }
  const section = el("section.sv-card", [
    el("header", [el("h1", [el("img", { src: "img/ui/face_icons/new/face_hajime.webp", alt: "" }), "全員撃破！"]),
      badge]),
  ]);
  function openSheet(trigger, sheet, host = section, onClose) {
    for (const item of host.children) item.inert = true;
    const back = el("button.sv-back", { type: "button", text: "戻る", onclick: () => {
      onClose?.();
      sheet.remove();
      for (const item of host.children) item.inert = false;
      trigger.focus({ preventScroll: true });
    } });
    sheet.onkeydown = event => {
      if (event.key !== "Escape") return;
      if (host !== section) event.stopPropagation();
      back.click();
    };
    sheet.append(back);
    host.append(sheet);
    back.focus({ preventScroll: true });
  }
  const home = el("button.sv-card-title", { type: "button", onclick: () => {
    sound("confirm");
    onTitle();
  } }, [mark("M3 10 12 3l9 7v11h-6v-7H9v7H3Z"), "タイトルへ"]);
  const gift = el("button.sv-card-gift", { type: "button", onclick: () => {
    sound("confirm");
    onExtra(gift, true);
  } }, [mark("M3 9h18v4H3zM5 13v8h14v-8M12 9v12M12 9C2 9 5 0 9 4l3 5 3-5c4-4 7 5-3 5"), "クリア特典"]);
  const more = el("button.sv-card-more", {
    type: "button", "aria-haspopup": "dialog", onclick: openMenu,
  }, ["もっと遊ぶ", mark("M9 5l7 7-7 7")]);
  const tools = el("div.sv-card-tools", [home, gift, more]);

  function openMenu() {
    sound("confirm");
    const coins = el("b");
    const gachaTitle = el("b");
    const gachaHint = el("small");
    function update() {
      const { pendingGacha, coins: total } = current();
      coins.textContent = total + "枚";
      gachaTitle.textContent = pendingGacha ? "ガチャ結果" : "カードガチャ";
      gachaHint.textContent = pendingGacha ? "引いたカードを見る" : "選手と舞台を解放";
    }
    const art = file => el("img", { src: "img/ui/versus/" + file + ".webp", alt: "" });
    const option = (cls, content, action) => el("button." + cls, {
      type: "button", async onclick({ currentTarget }) {
        if (action !== onDuel) sound("cursor");
        await action(currentTarget);
        if (menu.isConnected) update();
      },
    }, content);
    const duel = option("sv-card-duel", [
      el("span", [el("b", "対戦モード"), el("small", "好きな選手で勝負")]),
      el("i", [art("faces/hajime"), art("faces/naru")]),
    ], onDuel);
    const draw = option("sv-card-draw", [
      el("span", [gachaTitle, gachaHint]),
      el("i", [art("gacha/card/vanilla"), art("gacha/card/cola")]),
    ], onGacha);
    const restart = option("sv-card-reset", [
      el("span", [el("b", "もう一周"), el("small", "難易度を選び直す")]),
      el("i", [art("faces/dr_charcoal")]),
    ], chooseNextRound);
    const replay = option("sv-card-ending", [mark("M4 6h16v14H4zM8 2l4 4 4-4M10 10l5 3-5 3z"), "エンディング"], button => onEnding(button, true));
    const roll = hasCredits && option("sv-card-credits", [mark("M4 4h16v16H4zM8 4v16M16 4v16M4 9h4M4 15h4M16 9h4M16 15h4"), "スタッフロール"], button => onEnding(button, false));
    const preview = option("sv-replay-promo", [mark("M4 3l16 9-16 9z"), "『水煙前線』の予告を見る"], button => onExtra(button, false));
    const menu = el("div.sv-postgame", { role: "dialog", "aria-modal": "true", "aria-label": "もっと遊ぶ" }, [
      el("div.sv-postgame-head", [el("h2", "もっと遊ぶ"), el("span", [coinIcon(), coins])]),
      el("div.sv-postgame-play", [duel, draw, restart]),
      el("div.sv-postgame-watch", [replay, roll, preview]),
    ]);
    update();
    openSheet(more, menu);
    menu.querySelector(".sv-back").textContent = "記念カードに戻る";
    duel.focus({ preventScroll: true });

    async function chooseNextRound() {
      const difficulty = await chooseDifficulty(restart.closest("#versus"), sound);
      if (!difficulty) return;
      let allowUnsaved = false;
      const confirm = el("div.sv-reset", { role: "dialog", "aria-label": "次の周回", "aria-modal": "true" }, [
        el("p", ["今の記念カードを消して", el("br"), "「" + storyDifficulty(difficulty).label + "」で次の周へ進みますか？"]),
        el("small", "コインとガチャの景品は引き継ぎます"),
        el("button.sv-go", { type: "button", text: "次の周へ進む", async onclick() {
          confirm.inert = true;
          if (await onRestart(allowUnsaved, difficulty) !== false) return;
          allowUnsaved = true;
          confirm.inert = false;
          confirm.querySelector("p").textContent = "この端末では新しい周回を保存できません";
          confirm.querySelector("small").textContent = "今の記念カードは端末に残ります";
          this.textContent = "保存せずに遊ぶ";
          confirm.querySelector(".sv-back").focus({ preventScroll: true });
        } }),
      ]);
      openSheet(restart, confirm, menu);
    }
  }
  let active, flip, art;
  function newSelector(afterSelect) {
    const options = el("div.sv-designs", { role: "group", "aria-label": "フレーバーカードの絵柄" });
    DESIGNS.forEach(({ name, base, accent, band }, i) => {
      options.append(el("button", {
        type: "button", style: { "--bg": base, "--fg": accent, "--stripe": band },
        "aria-pressed": String(i === active),
        onclick: () => {
          sound("cursor");
          select(i);
          afterSelect?.();
        },
      }, [el("i"), name]));
    });
    return options;
  }
  const selector = newSelector();
  function select(index) {
    clearTimeout(restore);
    if (active !== undefined && active !== index && !section.querySelector(".sv-card-zoom") &&
        !matchMedia("(prefers-reduced-motion: reduce)").matches) {
      flip?.cancel();
      flip = canvas.animate?.([
        { transform: "translateY(3%) rotate(-2deg)", opacity: .6 },
        { transform: "translateY(0) rotate(0)", opacity: 1 },
      ], { duration: 210, easing: "ease-out" });
    }
    active = index;
    section.dataset.design = String(index);
    printCard(canvas, rows, progress, art, index);
    for (const group of [selector, ...section.querySelectorAll(".sv-card-zoom .sv-designs")]) {
      [...group.children].forEach((item, i) => item.setAttribute("aria-pressed", String(i === index)));
    }
    status.replaceChildren();
  }
  try {
    if (!rows.length) throw new Error("No mix");
    art = await prepareCard(progress.defeated, rows, earned);
    select(0);
  } catch {
    // Canvas非対応や旧版に配合がない場合も、記録を読んで次の周回に進める。
    section.append(el("div.sv-plain-card", [
      el("strong", earned), el("p", course + "　クリアタイム　" + time), el("p", order),
      el("p", summary || "配合の記録がありません"),
    ]), tools);
    return section;
  }

  const save = el("button.sv-back", { type: "button" }, [mark("M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5"), "画像を保存"]);
  const share = el("button.sv-go", { type: "button" }, [mark("M12 15V3M7 8l5-5 5 5M6 12H4v9h16v-9h-2"), "Xに投稿"]);
  const hashtag = "#水煙VS";
  const text = buildShareText({
    lead: [title + " 全員撃破！" + (progress.elapsedMs == null ? "" : " クリアタイム " + time),
      message, order, "勝利の一台 " + summary].join("\n"),
    hashtag, url: new URL("versus.html", SHARE_GAME_URL).href,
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
    status.replaceChildren();
    share.disabled = save.disabled = copy.disabled = badge.disabled = inspect.disabled = photo.disabled = true;
    selector.inert = tools.inert = true;
    try {
      const options = { filename: exportFilename("suien-vs"), text, hashtag };
      const result = post ? await shareCanvasImage(canvas, options) : await saveCanvasImage(canvas, options);
      if (result.method === "download") notify(IMAGE_DOWNLOAD_STARTED);
      if (result.method === "web-share" && !result.withText) {
        notify("共有は画像のみ 投稿文は下からコピー");
      }
      if (result.method === "fallback") {
        notify("保存した画像を添付");
        if (!result.popupOpened) clearTimeout(restore); // 手動で開くリンクは残す。
        if (!result.popupOpened) status.append(el("a", {
          href: result.intentUrl, target: "_blank", rel: "noopener noreferrer", text: "Xで開く",
        }));
      }
    } catch {
      notify("画像を書き出せませんでした もう一度お試しください");
    } finally {
      share.disabled = save.disabled = copy.disabled = badge.disabled = inspect.disabled = photo.disabled = false;
      selector.inert = tools.inert = false;
    }
  }
  save.onclick = () => exportCard(false);
  share.onclick = () => exportCard(true);
  // 全体表示では絵柄を比較。拡大中は縮図から見たい位置へ移動できる。
  function enlarge(event) {
    const print = canvas.cloneNode();
    const context = print.getContext("2d");
    if (!context) return;
    const thumb = el("canvas", { width: 144, height: 144, "aria-hidden": "true" });
    const area = el("i");
    const overview = el("button.sv-locator", { type: "button", "aria-label": "記念カードの縮図。押した位置へ移動" }, [thumb, area]);
    function refreshPrint() {
      context.drawImage(canvas, 0, 0);
      thumb.getContext("2d")?.drawImage(canvas, 0, 0, thumb.width, thumb.height);
    }
    refreshPrint();
    sound("cursor");
    const frame = el("div.sv-print-frame", { role: "group", "aria-label": "記念カード" }, [print]);
    const toggle = el("button.sv-go", { type: "button", onclick() {
      sound("cursor");
      zoom(!frame.hasAttribute("data-detail"));
    } });
    const options = newSelector(refreshPrint);
    function track() {
      if (overview.hidden) return;
      const { scrollLeft, scrollTop, scrollWidth, scrollHeight, clientWidth, clientHeight } = frame;
      area.style.inset = [scrollTop / scrollHeight, 1 - (scrollLeft + clientWidth) / scrollWidth,
        1 - (scrollTop + clientHeight) / scrollHeight, scrollLeft / scrollWidth]
        .map(n => Math.max(0, n * 100) + "%").join(" ");
    }
    frame.onscroll = track;
    const observer = typeof ResizeObserver !== "undefined" ? new ResizeObserver(track) : null;
    // 拡大ボタンからはタイムと撃破印が並ぶ位置を開く。絵を押した時はその場所を中心にする。
    function zoom(detail, x = .67, y = .49) {
      overview.hidden = !detail;
      options.hidden = detail;
      frame.toggleAttribute("data-detail", detail);
      frame.tabIndex = detail ? 0 : -1;
      toggle.replaceChildren(...(detail ? [mark("M9 4H4v5m11-5h5v5M4 15v5h5m6 0h5v-5"), "全体"] : [loupe(), "拡大"]));
      if (!detail) return;
      frame.scrollLeft = frame.scrollWidth * x - frame.clientWidth / 2;
      frame.scrollTop = frame.scrollHeight * y - frame.clientHeight / 2;
      track();
    }
    const focusPoint = event => {
      const box = event.currentTarget.getBoundingClientRect();
      if (event.detail) zoom(true, (event.clientX - box.left) / box.width, (event.clientY - box.top) / box.height);
      else zoom(true);
      frame.focus({ preventScroll: true });
    };
    overview.onclick = focusPoint;
    print.onclick = event => {
      if (!frame.hasAttribute("data-detail")) focusPoint(event);
    };
    openSheet(event.currentTarget, el("div.sv-card-zoom", {
      role: "dialog", "aria-label": "記念カードの拡大", "aria-modal": "true",
    }, [frame, toggle, overview, options]), section, () => observer?.disconnect());
    observer?.observe(frame);
    // 小窓はまず全体を見せる。十分な幅で表示していた時は触れた場所を拡大。
    const rect = canvas.getBoundingClientRect();
    const detail = rect.width > print.clientWidth * .85;
    if (event.currentTarget.contains(canvas) && event.detail) {
      zoom(detail, (event.clientX - rect.left) / rect.width, (event.clientY - rect.top) / rect.height);
    } else zoom(detail);
  }
  const inspect = el("button.sv-enlarge", { type: "button", onclick: enlarge,
    "aria-label": "記念カードを拡大", "aria-haspopup": "dialog" }, [loupe()]);
  const photo = el("button.sv-photo", { type: "button", onclick: enlarge, "aria-haspopup": "dialog",
    "aria-label": "拡大　" + canvas.getAttribute("aria-label") }, [canvas]);
  section.append(el("div.sv-album", [
    el("div.sv-preview", [photo]), status,
    el("div.sv-editions", [selector, inspect]),
  ]), el("div.sv-export", [save, share, copy]), tools);
  return section;
}
