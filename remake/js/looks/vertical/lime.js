// 縦専用の LIME（#5702）。daily/phone.js の一覧・トーク・返信から、そのままシートに置く行を作る。
// 行が増えた時も、既に読んだ吹き出し・読み込み中の画像・好感度の通知は付け替えない。
import { el } from "../../core/util.js";
import { uiIcon } from "../../core/ui-icons.js";

const testId = test => test ? { test: `sheet-${test}` } : {};
const block = (cls, text, children, test) => el("div", {
  class: `rs-blk rs-col${cls ? " " + cls : ""}`, dataset: { kind: "blk", ...testId(test) }, text,
}, children);
const row = (cls, children) => el("div", { class: `rs-blk rs-row ${cls}`, dataset: { kind: "blk" } }, children);
const button = (cls, test, run, children, flow = "col") => el("button", {
  type: "button", class: `rs-btn rs-${flow} ${cls}`, dataset: { kind: "btn", ...testId(test) },
  onclick: event => { event.stopPropagation(); if (event.currentTarget.isConnected) run(); },
}, children);

/** 共通の印（core/ui-icons.js）。字の代わりに置く */
const mark = (name, cls) => el("span", { class: cls, "aria-hidden": "true", html: uiIcon(name) });

function face(info, small = false, onBlank = null) {
  if (!info) return null;
  const cls = small ? "s-lime-face s-sm" : "s-lime-face";
  const blank = () => block(`${cls} s-blank`, info.initial);
  if (!info.custom && !info.url) return blank();
  const img = el("img", {
    alt: "", draggable: "false", decoding: "async", dataset: { kind: "img" },
    class: `rs-img ${cls}${info.custom ? " s-custom" : ""}`, src: info.custom || info.url,
  });
  // 専用アイコン → 顔の絵 → 頭文字の順。読み直しを繰り返さない（#5701）。
  if (info.custom) img.onerror = () => {
    if (info.url && img.classList.contains("s-custom")) {
      img.classList.remove("s-custom");
      img.src = info.url;
    } else {
      img.onerror = null;
      const fallback = blank();
      img.replaceWith(fallback);
      onBlank?.(fallback);
    }
  };
  return img;
}

export function createLimeSheet(clean, affinitySlots) {
  const cache = new WeakMap();
  function header(h) {
    if (!h) return [];
    if (h.listTitle != null) return [block("s-lime-logo", "LIME"), block("s-lime-title", clean(h.listTitle))];
    // アカウント名・プレビュー・本文では絵文字もメッセージの一部。装飾用の clean を通さない（#5662）。
    const name = block("s-lime-name", h.name);
    if (h.back) {
      const back = button(h.contact ? "s-lime-back s-lime-contact-back" : "s-lime-back", "lime-back", h.back, "‹");
      // 顔が見出しの直下にあるので、画像が読めない時は次の同期にも同じ頭文字を使う。
      const parts = [back, face(h.face, false, fallback => { parts[1] = fallback; }), name];
      return parts;
    }
    const head = [block("s-lime-logo", "LIME"), row("s-lime-peer", [face(h.face), name])];
    if (h.left) head.push(block("s-lime-unread", `未読 ${h.left}`));
    return head;
  }

  function contact(item) {
    return button(`s-lime-chat-row${item.shortcut ? " s-lime-shortcut" : item.unread ? " s-unread" : ""}`, item.test, item.run, [
      block("s-lcr-face", null, [item.shortcut ? mark(item.icon || "call", "s-lime-face s-lime-mark") : face(item.face), item.dot ? block("s-lcr-dot") : null]),
      block("s-lcr-main", null, [block("s-lcr-name", item.name), block("s-lcr-preview", item.preview)]),
      item.day || item.shortcut ? block("s-lcr-side", null, [
        item.day ? block("", clean(item.day)) : null,
        item.tag ? block("s-lcr-tag", clean(item.tag), [], item.xp ? "lime-chat-exp" : null) : null,
      ]) : null,
    ], "row");
  }

  function message(item) {
    switch (item.type) {
      case "contact": return contact(item);
      case "tip": case "empty": return block(`s-lime-${item.type}`, clean(item.text), [], item.test);
      case "note": return block(`s-lime-note${item.day ? " s-day" : ""}`, clean(item.text));
      case "affinity": {
        const slot = el("div.rs-affinity.s-lime-affinity-reply", { dataset: { kind: "affinity" } });
        affinitySlots.set(slot, item);
        return slot;
      }
      case "typing": return row("s-lime-row s-peer s-typing", [face(item.face, true), row("s-lime-bubble", [block(), block(), block()])]);
    }
    let content;
    if (item.type === "media") {
      const cls = `s-lime-media s-lime-${item.content.kind}`;
      if (item.image) {
        item.image.className = "rs-img";
        item.image.dataset.kind = "img";
        // 履歴の写真が読み込まれる前に高さを取って、最新の吹き出しを画面内に保つ。
        if (item.content.kind === "image") {
          const { width, height } = item.content.asset;
          item.image.style.aspectRatio = `${width} / ${height}`;
        }
        content = block(cls, null, [item.image]);
      } else {
        content = row(`${cls} s-lime-media-fallback`, [block("", clean(item.content.fallback))]);
      }
    } else {
      content = block("s-lime-bubble");
      // formatHtml がエスケープした本文にある文節の区切り・改行・強調を残す。
      content.innerHTML = item.html;
      for (const node of content.querySelectorAll("span, wbr, br")) {
        const kind = node.localName === "span" ? "inl" : node.localName;
        node.dataset.kind = kind;
        node.className = `rs-${kind}${node.className ? " s-" + node.className : ""}`;
      }
    }
    return row(`s-lime-row s-${item.side || "peer"}${item.animate ? "" : " s-past"}`, [face(item.face, true), content]);
  }

  function reply(item) {
    if (item.options) return el("select.rs-dropdown.rs-btn.s-lime-reply", {
      dataset: { kind: "dropdown", ...testId(item.test) }, "aria-label": item.label,
      onchange: event => item.run(event.target.value),
    }, [
      el("option", { text: item.label, value: "", disabled: true, selected: true }),
      ...item.options.map(option => el("option", { text: option.label, value: option.id })),
    ]);
    const cls = `s-lime-reply${item.ghost ? " s-ghost" : ""}${item.disabled ? " s-disabled" : ""}${item.wrap ? " s-multiline" : ""}`;
    // 「‹ トーク一覧へ」の ‹ は、上の戻ると同じ印で出す
    const back = item.label.startsWith("‹ ");
    const node = button(cls, item.test, item.run, back ? [mark("prev", "s-lime-back-mark"), clean(item.label.slice(2))] : clean(item.label), back ? "row" : "col");
    node.disabled = !!item.disabled;
    return node;
  }

  return model => {
    let view = cache.get(model);
    if (!view) {
      view = { nodes: new WeakMap() };
      cache.set(model, view);
    }
    if (view.revision === model.revision) return view.parts;
    view.revision = model.revision;
    if (view.page !== model.header || !view.head) {
      view.head = header(model.header);
      view.page = model.header;
      view.identity = clean(view.head.map(node => node.textContent).join("")).replace(/\s+/g, " ").trim();
    }
    const body = model.rows.map(item => {
      if (!view.nodes.has(item)) view.nodes.set(item, message(item));
      return view.nodes.get(item);
    });
    if (view.replies !== model.replies) {
      view.replies = model.replies;
      view.foot = model.replies.map(reply);
      if (model.hint) view.foot.unshift(block("s-lime-hint", clean(model.hint)));
    }
    const close = model.replies.find(r => r.test === "phone-close");
    view.parts = {
      tall: true, status: ["LIME", [model.time, model.title].map(clean).filter(Boolean).join(" ・ ")],
      head: [{ built: view.head }], body: [{ built: body }], foot: [{ built: view.foot }],
      identity: view.identity, stick: model.header?.listTitle == null,
      keys: [
        ...(model.header?.back ? [{ id: "back", label: "もどる", run: model.header.back }] : []),
        ...(close ? [{ id: "close", label: "閉じる", run: close.run }] : []),
      ],
    };
    return view.parts;
  };
}
