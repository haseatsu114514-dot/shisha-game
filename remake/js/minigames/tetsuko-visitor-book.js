// 裏口の猫の手帳。ふれあい中と MENU で同じ記録の読み方・絵・ヒントを使う。
import { imgFileUrl } from "../core/img-file.js";
import { poseUrl, tkIconUrl } from "./tetsuko-art.js";
import { VISITORS, visitorById, visitorComment, regularVisitor, isRareVisitor } from "./tetsuko-visitors.js";

export const guestImage = id => imgFileUrl(`ui/tetsuko/guest_${id}.webp`);

export function renderVisitorBook(book, { el, yard, selected, page = 0, select, dayLabel, sceneBg, close, switchTab = null }) {
  const visitors = yard.record;
  const photo = visitors.photo;
  const known = cat => !!visitors.visits[cat.id];
  const rare = VISITORS.filter(isRareVisitor);
  const listed = VISITORS.filter(cat => known(cat) || !isRareVisitor(cat));
  // 会うまではレア猫の名前・姿・ヒントを伏せる。未発見の猫が選択された場合も同じ。
  if (!(selected === "gathering" && photo) && !listed.some(cat => cat.id === selected)) {
    selected = (listed.find(known) || listed[0]).id;
  }
  const selectedCat = visitorById(selected);
  const star = () => el("span.tt-visitor-star", { "aria-hidden": "true", text: "★" });
  const progress = el("p.tt-visitor-progress", { dataset: { test: "tetsuko-visitor-progress" } }, [
    el("span", `出会った猫 ${VISITORS.filter(known).length}/${VISITORS.length}`),
    el("span.tt-visitor-rare", [star(), `レア ${rare.filter(known).length}/${rare.length} 会うと追加`]),
  ]);
  const picture = id => el("img.tt-guest-portrait", { src: guestImage(id), alt: visitorById(id).name, draggable: "false" });
  const card = (id, label, image, found, special = false) => el("button.tt-card", { type: "button",
    "aria-label": special ? "レア　" + label : label, "aria-pressed": String(selected === id),
    dataset: { found: String(found), rare: String(special), test: "tetsuko-card-" + id }, onclick: () => select(id) },
    [el(found ? "span.tt-thumb" : "span.tt-thumb.unknown", image), el("b", { text: found ? label : "？？？" }), special && star()]);
  const selectedIndex = listed.findIndex(cat => cat.id === selected);
  if (selectedIndex >= 0) page = Math.floor(selectedIndex / 6);
  const pages = Math.ceil(listed.length / 6);
  const pager = pages > 1 && el("button.btn.small.tt-visitor-tab", { type: "button", "aria-label": "次のページ",
    text: (page + 1) + "/" + pages + " ›", dataset: { test: "tetsuko-visitor-page" },
    onclick: () => select(listed[((page + 1) % pages) * 6].id) });
  const cards = listed.slice(page * 6, page * 6 + 6).map(cat => known(cat) ? card(cat.id, cat.name, picture(cat.id), true, isRareVisitor(cat))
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
    el("h4", [
      isRareVisitor(selectedCat) && el("span.tt-visitor-rare", [star(), "レア"]),
      visits ? selectedCat.name + (regularVisitor(visits) ? "　常連" : "") : "まだ会っていない猫",
    ]),
    el("p.tt-detail-memo", { text: visits ? `${selectedCat.coat}・遊びに来た日　${visits}日。 ${selectedCat.memo}` : selectedCat.hint }),
    visits > 0 && el("p.tt-guest-comment", [el("b", { text: "はじめ" }), "「" + visitorComment(selectedCat, yard) + "」"]),
  ]) : photo ? photoDetail() : null;
  book.replaceChildren(el("div.tt-book-spread.tt-visitor-book", [
    el("div.tt-page.left", [el("div.tt-book-head", [el("h3", { text: "猫図鑑" }), pager, switchTab]), progress,
      el("div.tt-cards.tt-visitor-cards", { dataset: { withPhoto: String(!!photo) } }, cards)]),
    el("div.tt-page.right", [detail]),
  ]), ...(close ? [close] : []));

  // 画面内の手帳は紙の下半分だけをスクロールする。MENU 版は図鑑全体を送る。
  if (detail && book.classList.contains("tt-book")) {
    const showMore = () => detail.toggleAttribute("data-continues", detail.scrollHeight - detail.clientHeight > detail.scrollTop + 1);
    detail.addEventListener("scroll", showMore);
    requestAnimationFrame(showMore);
  }
  return page;
}
