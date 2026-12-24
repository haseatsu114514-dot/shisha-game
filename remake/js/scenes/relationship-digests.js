// 交流の記録（#5332）。MENU の人間関係 →「交流の記録」。読み終えた好感度イベントを新しい順に並べ、
// 1件を開くと「こんな話をしていた／どう解散したか／はじめの感想」を読める。原稿は data/relationship_digests.json。
import { el } from "../core/util.js";
import { layers } from "../core/ui.js";
import { SE } from "../core/audio.js";
import { displayName, faceIconUrl } from "../core/data.js";
import { state } from "../core/state.js";
import { relationshipDigestLog } from "../core/relationship-digests.js";

export const DIGEST_PARTS = Object.freeze([
  ["talk", "こんな話をしていた"],
  ["parting", "どう解散したか"],
  ["impression", "はじめの感想"],
]);
const whenLabel = item => [item.chapter ? `第${item.chapter}章` : "", item.when || ""].filter(Boolean).join(" ");

function face(id, name) {
  const url = faceIconUrl(id);
  return url ? el("img.gal-digest-face", { src: url, alt: "", loading: "lazy" })
    : el("span.gal-digest-face.ph", { text: [...name][0] || "?", "aria-hidden": "true" });
}

export function openRelationshipDigests(owner = state) {
  const log = relationshipDigestLog(owner);
  const people = [...new Set(log.map(item => item.digest.char_id))];
  let filter = null, opened = null;

  return new Promise(resolve => {
    const body = el("div.gal-digest-body", { dataset: { test: "digest-body" } });
    const count = el("span.gal-guest-count", { text: `${log.length}件`, dataset: { test: "digest-count" } });
    const closeButton = el("button.gal-close", { text: "閉じる", type: "button", onclick: close, dataset: { test: "digest-close" } });
    const tabs = people.length > 1 ? [null, ...people].map(id => el("button.gal-tab", {
      type: "button", text: id ? displayName(id, owner) : "すべて", "aria-pressed": String(id === filter),
      dataset: { test: `digest-filter-${id || "all"}` }, onclick: () => { SE.select?.(); filter = id; drawList(); },
    })) : [];
    const nav = tabs.length ? el("nav.gal-tabs.gal-digest-tabs", { "aria-label": "相手で絞る" }, tabs) : null;
    const dialog = el("div.gal.gal-awards-menu.gal-digest-book", { role: "dialog", "aria-modal": "true", "aria-label": "交流の記録" }, [
      el("div.gal-head", [el("h2", [el("b", { text: "BONDS" }), el("span", [el("small", { text: "交流の記録" }), count])]), closeButton]), nav, body,
    ].filter(Boolean));
    const overlay = el("div.gal-overlay", { dataset: { test: "relationship-digests" } }, [dialog]);

    function drawList() {
      opened = null;
      if (nav) nav.hidden = false;
      tabs.forEach((tab, i) => tab.setAttribute("aria-pressed", String((i ? people[i - 1] : null) === filter)));
      const shown = filter ? log.filter(item => item.digest.char_id === filter) : log;
      body.replaceChildren(shown.length ? el("ul.gal-digest-list", shown.map((item, i) => {
        const name = displayName(item.digest.char_id, owner);
        return el("li", [el("button.gal-digest-row", {
          type: "button", dataset: { test: `digest-row-${item.id}` }, onclick: () => { SE.select?.(); drawDetail(item); },
        }, [
          face(item.digest.char_id, name),
          el("span.gal-digest-meta", [
            el("b.gal-digest-title", { text: item.digest.title }),
            el("small", { text: `${name}・${whenLabel(item)}` }),
          ]),
          // 「前回」は全体で最後に読んだ1件（相手で絞っても、その人の最新とは呼ばない）
          !filter && i === 0 ? el("span.gal-digest-latest", { text: "前回" }) : null,
        ].filter(Boolean))]);
      })) : el("p.gal-empty", { text: "好感度のイベントを読み終えると、ここに振り返りが残ります。", dataset: { test: "digest-empty" } }));
      body.scrollTop = 0;
    }

    function drawDetail(item) {
      opened = item;
      if (nav) nav.hidden = true;
      const name = displayName(item.digest.char_id, owner);
      const back = el("button.gal-digest-back", { type: "button", text: "一覧へ", dataset: { test: "digest-back" }, onclick: () => { SE.cancel(); drawList(); } });
      body.replaceChildren(el("article.gal-digest-detail", { dataset: { test: `digest-detail-${item.id}` } }, [
        el("header.gal-digest-row.is-head", [
          face(item.digest.char_id, name),
          el("span.gal-digest-meta", [el("b.gal-digest-title", { text: item.digest.title }), el("small", { text: `${name}・${whenLabel(item)}` })]),
        ]),
        ...DIGEST_PARTS.map(([key, label]) => el("section.gal-digest-part", { dataset: { part: key } }, [
          el("h3", { text: label }), el("p", { text: item.digest[key] || "" }),
        ])),
        back,
      ]));
      body.scrollTop = 0;
      back.focus({ preventScroll: true });
    }

    function close() {
      document.removeEventListener("keydown", onKey, true);
      if (overlay.parentNode === layers.modal) { layers.modal.classList.remove("show"); layers.modal.replaceChildren(); }
      SE.cancel(); resolve();
    }
    function onKey(event) {
      if (event.key !== "Escape") return;
      event.preventDefault(); event.stopPropagation();
      if (opened) { SE.cancel(); drawList(); } else close();
    }
    drawList();
    layers.modal.replaceChildren(overlay);
    layers.modal.classList.add("show");
    document.addEventListener("keydown", onKey, true);
    closeButton.focus({ preventScroll: true });
  });
}
