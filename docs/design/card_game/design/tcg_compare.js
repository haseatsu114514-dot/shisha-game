// 「一台勝負」第0.8版。比較用の札の描画だけを当時の ichidai.js から切り出したもの。
import { el } from "../../../../remake/js/core/util.js";
import { KINDS, FLAVOR, CARD, BOWL, HMD, TYPE_LABEL, WHEN_LABEL, RARITIES, SERIES_SIZE, numberOf, rarityOf } from "../../../../remake/js/minigames/ichidai-data.js";
import { rawZone } from "../../../../remake/js/minigames/ichidai-rules.js";
import { flavorArt, cardArt, bowlArt, hmdArt } from "../../../../remake/js/minigames/ichidai-art.js";

function strip(flavorId) {
  return el("span.ichi-strip", { "aria-hidden": "true" }, Array.from({ length: 11 }, (_, h) => {
    const zone = rawZone(FLAVOR[flavorId], h);
    return el(`i.z-${zone === "offLo" || zone === "offHi" ? "off" : zone}`);
  }));
}

/** 絵を置く。箱絵（mode:"box"）は元画像の中の箱の範囲だけを出す */
function artNode(art) {
  if (!art) return null;
  if (art.mode === "box") {
    const [iw, ih] = art.size, [x, y, w, h] = art.box;
    return el("span.ichi-boxart", { "aria-hidden": "true", style: { aspectRatio: `${w} / ${h}`, backgroundImage: `url("${art.url}")`,
      backgroundSize: `${(iw / w) * 100}% ${(ih / h) * 100}%`, backgroundPosition: `${iw === w ? 0 : (x / (iw - w)) * 100}% ${ih === h ? 0 : (y / (ih - h)) * 100}%` } });
  }
  return el(`img.ichi-artimg.m-${art.mode}`, { src: art.url, alt: "", draggable: "false", onerror: (e) => { e.currentTarget.style.visibility = "hidden"; } });
}

function cardView(kind, id) {
  if (kind === "flavor") {
    const f = FLAVOR[id];
    return { cls: `t-flavor.k-${f.kind}`, name: f.name, gem: { text: String(f.t), label: "味値", cls: "is-taste" }, art: flavorArt(id), glyph: KINDS[f.kind].k,
      line: [KINDS[f.kind].name, ""], text: [`適温${f.lo}〜${f.hi}／ジャスト${f.j.join("・") || "なし"}／焦げ${f.s > 10 ? "なし" : `${f.s}以上`}`, f.ab].filter(Boolean).join("\n"), strip: id };
  }
  if (kind === "bowl") {
    const b = BOWL[id];
    return { cls: "t-bowl", name: b.name, gem: { text: String(b.cap), label: "容量（g）", cls: "is-cap" }, art: { url: bowlArt(id, false), mode: "sprite" }, glyph: "器", line: ["ボウル", "ハガル"], text: b.ab };
  }
  if (kind === "hmd") {
    const h = HMD[id];
    return { cls: "t-hmd", name: h.name, gem: null, art: { url: hmdArt(id), mode: "sprite" }, glyph: "蓋", line: ["HMD", ""], text: h.ab };
  }
  const c = CARD[id], coal = c.type === "coal";
  return { cls: `t-${c.type}${c.when ? `.w-${c.when}` : ""}`, name: c.name,
    gem: coal ? { text: String(c.heat), label: "熱", cls: "is-heat" } : { text: String(c.need ?? 0), label: "必要な熱", cls: "is-cost", title: `熱${c.need ?? 0}以上で使える` },
    art: cardArt(id), glyph: TYPE_LABEL[c.type].slice(0, 1), line: coal ? ["炭", `着火${c.ig}`] : [TYPE_LABEL[c.type], WHEN_LABEL[c.when]], text: c.tx };
}

export function tcg(kind, id, { size = "hand", rarity } = {}) {
  const v = cardView(kind, id), rar = rarity || rarityOf(kind, id), big = size === "big", small = size === "mini";
  return el(`div.ichi-card.s-${size}.${v.cls}.r-${rar}`, { dataset: { card: id, kind } }, [
    el("div.ichi-card-head", [
      v.gem ? el(`span.ichi-gem.${v.gem.cls}`, { title: v.gem.title || `${v.gem.label} ${v.gem.text}` }, el("b", { text: v.gem.text })) : null,
      small ? null : el(`b.ichi-card-name${tightName(v.name) ? ".is-tight" : ""}`, { text: breakable(v.name), "aria-label": v.name })]),
    el(`div.ichi-card-art.m-${v.art?.mode || "none"}`, [artNode(v.art) || el("span.ichi-glyph", { text: v.glyph }), small ? null : el("i.ichi-rar", { title: RARITIES[rar].name, text: RARITIES[rar].mark })]),
    small ? null : el("div.ichi-card-line", [el("span.ichi-line-type", { text: v.line[0] }), v.line[1] ? el("span.ichi-line-sub", { text: v.line[1] }) : null]),
    v.strip && !small ? strip(v.strip) : null,
    big ? el("p.ichi-card-text", { text: v.text || "効果なし。" }) : null,
    big ? el("div.ichi-card-foot", [el("span", { text: `No.${String(numberOf(kind, id)).padStart(3, "0")}/${String(SERIES_SIZE).padStart(3, "0")}` }), el("span", { text: `${RARITIES[rar].name}・一台勝負` })]) : null,
  ]);
}

// 札の名前の折り目: カタカナの長い名前は、語の切れ目（クール｜ミント）で折れるよう、見えない折り目（ゼロ幅スペース）を入れる。
// 折り目が無いと、枠に入りきらないときに最後の1文字だけ次の行へ落ちる（クールミン／ト）
const NAME_HEADS = /(クール|チョコ|80beat|素焼き|トング|アイス|デスバイ|ダブル|アマ|ホワイト|ビッグ|タヌキッシュ|雲窯|ファンネル|スプリング|シリコン|ブラック|キッチン|ブルー|ロートス|フラット|キューブ)(?=.)/g;
// 折り目のうしろに1文字しか残らないところ（フラット｜炭・キューブ｜炭）には入れない（「炭」だけが次の行へ落ちる）
const breakable = (name) => name.replace(NAME_HEADS, (head, _h, at) => (name.length - (at + head.length) <= 1 ? head : `${head}\u200b`));
/** 「フラット炭」「キューブ炭」で終わる名前は、手札の札で1行に収まるよう、字を少し詰める */
const tightName = (name) => /(フラット|キューブ)炭$/.test(name);
