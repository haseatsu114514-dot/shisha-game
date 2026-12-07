// 裏口の猫の手帳。ふれあい中と MENU で同じ記録の読み方・絵・ヒントを使う。
import { imgFileUrl } from "../core/img-file.js";
import { poseUrl, tkIconUrl } from "./tetsuko-art.js";
import { VISITORS, visitorById, visitorComment, regularVisitor } from "./tetsuko-visitors.js";

export const guestImage = id => imgFileUrl(`ui/tetsuko/guest_${id}.webp`);

export function renderVisitorBook(book, { el, yard, selected, page = 0, select, dayLabel, sceneBg, close, switchTab = null }) {
  const selectedCat = visitorById(selected);
  const visitors = yard.record;
  const photo = visitors.photo;
  const picture = id => el("img.tt-guest-portrait", { src: guestImage(id), alt: visitorById(id).name, draggable: "false" });
  const card = (id, label, image, known) => el("button.tt-card", { type: "button", "aria-label": label,
    "aria-pressed": String(selected === id), dataset: { found: String(known), test: "tetsuko-card-" + id }, onclick: () => select(id) },
    [el("span.tt-thumb", image), el("b", { text: known ? label : "？？？" })]);
  const listed = VISITORS.filter(cat => visitors.visits[cat.id] || !cat.friend && !cat.afterGathering);
  const selectedIndex = listed.findIndex(cat => cat.id === selected);
  if (selectedIndex >= 0) page = Math.floor(selectedIndex / 6);
  const pages = Math.ceil(listed.length / 6);
  const pager = pages > 1 && el("button.btn.small.tt-visitor-tab", { type: "button", "aria-label": "次のページ",
    text: (page + 1) + "/" + pages + " ›", dataset: { test: "tetsuko-visitor-page" },
    onclick: () => select(listed[((page + 1) % pages) * 6].id) });
  const cards = listed.slice(page * 6, page * 6 + 6).map(cat => visitors.visits[cat.id] ? card(cat.id, cat.name, picture(cat.id), true)
    : card(cat.id, "まだ会っていない猫", "？", false));
  if (photo) cards.push(card("gathering", "猫集会の写真", el("img", { src: tkIconUrl("photo"), alt: "" }), true));
  const visits = visitors.visits[selected] || 0;
  const background = photo && sceneBg?.("bg_mukai_backdoor", photo.night ? "night" : "day")?.url;
  const photoDetail = () => el("div.tt-detail.tt-visitor-detail", [
    el("div.tt-group-photo", { role: "img", "aria-label": "てつこと" + photo.cats.map(id => visitorById(id).name).join("、"),
      style: background ? { backgroundImage: `url("${background}")` } : {} }, [
      el("i.tt-group-leader", { style: { backgroundImage: `url("${poseUrl("loaf")}")` } }), ...photo.cats.map(picture)]),
    el("h4", { text: "裏口の猫集会" }), el("p.tt-detail-memo", { text: dayLabel(photo.day) || `${photo.day}日目` }),
  ]);
  const detail = selectedCat ? el("div.tt-detail.tt-visitor-detail", [
    el("div.tt-polaroid", [visits ? picture(selected) : el("span.tt-thumb.unknown", { text: "？" })]),
    el("h4", { text: visits ? selectedCat.name + (regularVisitor(visits) ? "　常連" : "") : "まだ会っていない猫" }),
    el("p.tt-detail-memo", { text: visits ? `${selectedCat.coat}・遊びに来た日　${visits}日。 ${selectedCat.memo}` : selectedCat.hint }),
    visits > 0 && el("p.tt-guest-comment", [el("b", { text: "はじめ" }), "「" + visitorComment(selectedCat, yard) + "」"]),
  ]) : photo ? photoDetail() : null;
  book.replaceChildren(el("div.tt-book-spread", [
    el("div.tt-page.left", [el("div.tt-book-head", [el("h3", { text: "裏口の猫" }), pager, switchTab]),
      el("div.tt-cards.tt-visitor-cards", { dataset: { withPhoto: String(!!photo) } }, cards)]),
    el("div.tt-page.right", [detail]),
  ]), ...(close ? [close] : []));

  return page;
}
