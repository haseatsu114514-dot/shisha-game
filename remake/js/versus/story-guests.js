// ゲストの既読だけを記録する。勝敗・周回の記録とは独立し、本文や画像は現在の台本から引く。
import { el } from "../core/util.js";
import { buildShareText, buildXIntentUrl, SHARE_GAME_URL } from "../core/share-image.js";
import { RIVALS } from "./rules.js";
import { visitors } from "./guests.js";

const key = "suien_versus_guest_lines_v1";
const read = new Set();
function loadRead() {
  try {
    const ids = JSON.parse(localStorage.getItem(key));
    if (Array.isArray(ids)) for (const id of ids) if (typeof id === "string") read.add(id);
  } catch { /* 保存できない環境でも、このページで読んだ分は残す。 */ }
}
const lineId = (shop, guest, part, index) => [shop.id, guest.id, part, index].join("/");

export function rememberGuestLine(shop, entry) {
  const guests = shop.visitors ?? (shop.visitor ? [shop.visitor] : []);
  for (const guest of guests) {
    for (const part of ["talk", "cheer"]) {
      const index = guest[part].indexOf(entry);
      if (index < 0) continue;
      const id = lineId(shop, guest, part, index);
      if (read.has(id)) return;
      loadRead();
      read.add(id);
      try { localStorage.setItem(key, JSON.stringify([...read])); } catch { /* このページだけで使う。 */ }
    }
  }
}

export function guestBookButton(root, current, makeLine) {
  loadRead();
  if (!read.size) return null;
  const groups = [];
  for (const shop of RIVALS) {
    for (const visitor of visitors[shop.id]) {
      const seen = part => visitor[part].filter((_, i) => read.has(lineId(shop, visitor, part, i)));
      const talk = seen("talk"), cheer = seen("cheer");
      if (talk.length || cheer.length) groups.push({ shop: { ...shop, visitor }, talk, cheer });
    }
  }
  if (!groups.length) return null;
  return el("button.vs-book-open", { type: "button", text: "ゲストの会話を読み返す", onclick() {
    const picker = el("select", { "aria-label": "店とゲスト" },
      groups.map(({ shop, talk, cheer }) => {
        const known = [...talk, ...cheer].some(([id]) => id === shop.visitor.id);
        return el("option", shop.shop + "　" + (known ? shop.visitor.name : "ゲスト"));
      }));
    const same = groups.findIndex(({ shop }) => shop.id === current.id && shop.visitor.id === current.visitor?.id);
    picker.selectedIndex = same >= 0 ? same : Math.max(0, groups.findIndex(({ shop }) => shop.id === current.id));
    const rows = el("div.vt-rows");
    const book = el("dialog.vt-sheet.vs-book", { "aria-label": "ゲストの会話" }, [
      el("header", [el("span", "ゲストの会話"), el("button", { text: "戻る", onclick: () => book.close() })]),
      picker, rows,
    ]);
    function show() {
      const { shop, talk, cheer } = groups[picker.selectedIndex];
      rows.replaceChildren();
      if (talk.length) rows.append(el("small", "台詞を選んで共有"),
        ...talk.map(line => makeLine(shop, line, (name, text) => preview(root, name, text))));
      if (cheer.length) rows.append(el("small", "応援のひとこと"),
        ...cheer.map(line => makeLine(shop, line)));
      rows.scrollTop = 0;
    }
    picker.onchange = show;
    show();
    book.onclose = () => book.remove();
    root.append(book);
    book.showModal();
  } });
}

function preview(root, name, line) {
  const hashtag = "#水煙VS";
  const text = buildShareText({ lead: name + "「" + line + "」", hashtag, url: new URL("versus.html", SHARE_GAME_URL).href });
  const body = el("textarea", { readonly: true, "aria-label": "投稿文", rows: 9, text });
  const status = el("small", { role: "status" });
  const copy = el("button", { text: "コピー", async onclick() {
    try {
      await navigator.clipboard.writeText(text);
      status.textContent = "投稿文をコピーしました";
    } catch {
      if (!sheet.open) return;
      body.focus();
      body.select();
      status.textContent = "選択した投稿文をコピーしてください";
    }
  } });
  const sheet = el("dialog.vt-sheet.vs-quote", { "aria-label": "ひとことを共有" }, [
    el("header", [el("span", "ひとことを共有"), el("button", { text: "戻る", onclick: () => sheet.close() })]),
    body, status, el("div", [copy, el("a", {
      href: buildXIntentUrl(text, hashtag), target: "_blank", rel: "noopener noreferrer", text: "Xで開く",
    })]),
  ]);
  sheet.onclose = () => sheet.remove();
  root.append(sheet);
  sheet.showModal();
}
