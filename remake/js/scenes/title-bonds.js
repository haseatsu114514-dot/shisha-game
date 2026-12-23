// タイトルの「交流の記録」（#5332）。CONTINUE で再開するセーブだけを読み、前回の好感度イベントを3項目で、
// 会った相手の好感度を♥で見せる。本編（章）は読み込まない。一覧の全件は MENU と同じ「交流の記録」を開く。
import { el } from "../core/util.js";
import { layers } from "../core/ui.js";
import { SE } from "../core/audio.js";
import { displayName, faceIconUrl } from "../core/data.js";
import { AFFINITY_CHARACTERS, sanitizeRelationshipDigests } from "../core/state.js";
import { affinityLevelIn } from "../core/stats.js";
import { relationshipDigestLog } from "../core/relationship-digests.js";
import { DIGEST_PARTS, openRelationshipDigests } from "./relationship-digests.js";

/** セーブの記録を検査してから読む。壊れた行や原稿の無い行は数えない。 */
function ownerOf(save) {
  return save ? { ...save, relationshipDigests: sanitizeRelationshipDigests(save.relationshipDigests) } : null;
}

/** タイトルの行に添える「前回」の1件の注記。記録が無ければ空（行を出さない）。 */
export function titleBondsNote(save) {
  const owner = ownerOf(save);
  const latest = owner && relationshipDigestLog(owner)[0];
  return latest ? `前回 ${displayName(latest.digest.char_id, owner)}「${latest.digest.title}」` : "";
}

const whenLabel = item => [item.chapter ? `第${item.chapter}章` : "", item.when || ""].filter(Boolean).join(" ");

function face(id, name) {
  const url = faceIconUrl(id);
  return url ? el("img.gal-digest-face", { src: url, alt: "", loading: "lazy" })
    : el("span.gal-digest-face.ph", { text: [...name][0] || "?", "aria-hidden": "true" });
}

function hearts(level, lover) {
  const label = lover ? "恋人（♥5）" : `好感度 ♥${level}`;
  return el(`span.gal-bonds-hearts${lover ? ".is-lover" : ""}`, { role: "img", "aria-label": label },
    Array.from({ length: 5 }, (_, i) => el(`i${i < level ? ".on" : ""}`, { text: i < level ? "♥" : "♡", "aria-hidden": "true" })));
}

function lastCard(item, owner) {
  const id = item.digest.char_id;
  const name = displayName(id, owner);
  return el("section.gal-bonds-last", { dataset: { test: "title-bonds-last" } }, [
    el("h3.gal-bonds-label", { text: "前回の交流" }),
    el("div.gal-digest-row.is-head", [
      face(id, name),
      el("span.gal-digest-meta", [el("b.gal-digest-title", { text: item.digest.title }), el("small", { text: `${name}・${whenLabel(item)}` })]),
    ]),
    el("dl.gal-bonds-parts", DIGEST_PARTS.flatMap(([key, label]) => [
      el("dt", { text: label }), el("dd", { text: item.digest[key] || "", dataset: { part: key } }),
    ])),
  ]);
}

function heartList(owner) {
  const lovers = owner.lovers || [];
  const ids = AFFINITY_CHARACTERS.filter(id => owner.met?.[id] || id === "sumi");
  return el("section.gal-bonds-people", { dataset: { test: "title-bonds-people" } }, [
    el("h3.gal-bonds-label", { text: "好感度" }),
    el("ul.gal-bonds-list", ids.map(id => {
      const name = displayName(id, owner);
      const lover = lovers.includes(id);
      return el("li.gal-bonds-person", { dataset: { test: `title-bonds-person-${id}` } }, [
        face(id, name),
        el("span.gal-bonds-name", { text: name }),
        hearts(affinityLevelIn(owner, id), lover),
      ]);
    })),
  ]);
}

function showBonds(owner, headline) {
  const log = relationshipDigestLog(owner);
  return new Promise(resolve => {
    const closeButton = el("button.gal-close", { text: "閉じる", type: "button", onclick: () => close(), dataset: { test: "title-bonds-close" } });
    const all = log.length ? el("button.gal-digest-back.gal-bonds-all", {
      type: "button", text: `記録をすべて見る（${log.length}件）`, dataset: { test: "title-bonds-all" },
      onclick: () => { SE.select?.(); close("all", { quiet: true }); },
    }) : null;
    const body = el("div.gal-digest-body", { dataset: { test: "title-bonds-body" } }, [
      log.length ? lastCard(log[0], owner)
        : el("p.gal-empty", { text: "好感度のイベントを読み終えると、ここに振り返りが残ります。", dataset: { test: "title-bonds-empty" } }),
      all,
      heartList(owner),
    ].filter(Boolean));
    const dialog = el("div.gal.gal-awards-menu.gal-digest-book.gal-bonds", { role: "dialog", "aria-modal": "true", "aria-label": "交流の記録" }, [
      el("div.gal-head", [
        el("h2", [el("b", { text: "BONDS" }), el("span", [
          el("small", { text: "交流の記録" }),
          headline ? el("span.gal-guest-count", { text: headline, dataset: { test: "title-bonds-save" } }) : null,
        ])]),
        closeButton,
      ]),
      body,
    ]);
    const overlay = el("div.gal-overlay", { dataset: { test: "title-bonds" } }, [dialog]);

    function close(result, { quiet = false } = {}) {
      document.removeEventListener("keydown", onKey, true);
      if (overlay.parentNode === layers.modal) { layers.modal.classList.remove("show"); layers.modal.replaceChildren(); }
      if (!quiet) SE.cancel();
      resolve(result);
    }
    function onKey(event) {
      if (event.key !== "Escape") return;
      event.preventDefault(); event.stopPropagation();
      close();
    }
    layers.modal.replaceChildren(overlay);
    layers.modal.classList.add("show");
    document.addEventListener("keydown", onKey, true);
    closeButton.focus({ preventScroll: true });
  });
}

/** タイトルから開く。save は CONTINUE が読み込むセーブの中身（読み込み前のまま）。閉じたら解決する。 */
export async function openTitleBonds(save, { headline = "" } = {}) {
  const owner = ownerOf(save);
  if (!owner) return;
  // 全件を閉じたら、タイトルへ直接戻らず前回の画面へ戻す。
  while (await showBonds(owner, headline) === "all") await openRelationshipDigests(owner);
}
