// スロノートの記録画面。抽選や演出を再計算せず、回転時に残した値だけを読む。
import { el } from "../core/util.js";
import { STAT_JA } from "../core/state.js";

export const ZONE_NAME = "追い炭チャンス";

const EFFECTS = {
  ice: ["銀耳の閃光", "銀の耳の先まで青白い光が走る"],
  blink: ["びっくり金点滅", "金の光にびっくりして たれ耳がぴんと立つ"],
  ring: ["火の粉の輪", "停止灯から飛んだ火の粉が 金の輪を描いて炭に移る"],
  rhythm: ["三三七拍子", "羽と3つの停止灯が 3回・3回・7回とリズムを刻む"],
  rainbow: ["虹の煙", "ココタンを包む煙に沿って虹が広がる"],
  reverse: ["逆回転", "煙を吸い込み 3本のリールが時間差で逆に回り出す"],
  lock: ["第一停止ロック", "左の7が止まると停止灯が固まる 虹色の点灯から再始動"],
  diagonal: ["流れ星の斜め7", "流れ星が左上から右下へ 赤い7を結ぶ"],
  centerCherry: ["中段チェリー", "左の真ん中にチェリーが止まる特別な出目 続いて虹が光る"],
  triple: ["ココタン揃い", "真ん中の段にココタンが3体 虹の光がBIGを告げる"],
  freeze: ["ロングフリーズ", "台が沈黙し EN:CODEが再起動 夜の街から星のトンネルへ"],
};
const SYMBOLS = { seven: "7", bar: "BAR", cherry: "チェリー", bell: "ベル", smoke: "煙", replay: "リプレイ", pakki: "ココタン" };
const ROLES = { miss: "ハズレ", big: "BIG", reg: "REG", rare: "プレミアBIG", freeze: "FREEZE" };
const caption = h => ROLES[h.overlap || h.role] ?? SYMBOLS[h.role] ?? h.kind ?? "—";
const effectTitle = h => h.effect === "" ? "通常" : EFFECTS[h.effect]?.[0] ?? "—";
const amount = h => Number.isFinite(h?.xp) ? `EXP +${h.xp}`
  : Number.isFinite(h?.got) ? `${STAT_JA[h.target] ?? "能力"} +${h.got}P` : "—";

export function lastAction(s, zoneLeft, previous) {
  const action = s.lastAction || [], last = action.at(-1);
  const result = last ? [last.overlap ? "チェリー重複" : "", last.notice, last.effect ? effectTitle(last) : ""].filter(Boolean).join(" ／ ") : "";
  const icon = last && (SYMBOLS[last.role] ? last.role : last.role === "miss" ? "smoke" : "seven");
  return el("section.rn-latest", [
    el("div.rn-line", [
      el("span", previous ? "最後の行動" : "直近の行動"),
      zoneLeft > 0 ? el("b", `${ZONE_NAME}　残り${zoneLeft}G`) : null,
    ]),
    el("div.rn-last-result", [
      icon ? el("span.rn-token", [el(`span.sym.sym-${icon}`, { "aria-hidden": "true" })]) : null,
      el("strong", last ? caption(last) : s.spins ? "—" : "回転前"),
      last ? el("b", amount(last)) : null,
    ]),
    action.length > 1 ? el("div", action.map(caption).join(" → ")) : null,
    result ? el("div", result) : null,
  ]);
}

// 記録は中段の停止位置。0 の一つ上も実機どおり21コマ目に戻す。
function windowOf(positions, strips, diagonal) {
  const paid = diagonal != null;
  const valid = positions?.length === 3 && strips.every((s, i) =>
    Number.isInteger(positions[i]) && positions[i] >= 0 && positions[i] < s.length);
  const rows = valid ? [-1, 0, 1].map(offset => strips.map((s, i) =>
    s[(positions[i] + s.length + offset) % s.length])) : null;
  return el("div.rn-stop", [
    el("b", paid ? "精算" : "告知前"),
    rows ? el("div.rn-window", {
      role: "img", "aria-label": rows.map(row => row.map(id => SYMBOLS[id]).join("・")).join(" ／ "),
    }, rows.flatMap((row, j) => row.map((id, i) => {
      const lit = paid && (diagonal ? i === j : j === 1);
      return el(lit ? "span.is-paid" : "span", [el(`span.sym.sym-${id}`)]);
    }))) : el("div.rn-window.is-blank", "—"),
  ]);
}

function line(label, value) {
  return el("div.rn-line", [el("span", label), el("b", value)]);
}

export function historyDetail(h, strips, day, play) {
  const label = h.overlap ? "チェリー" : h.role ? "なし" : "—";
  return el("section.rn-entry", [
    el("h3", [caption(h), el("small", day)]),
    el("div.rn-stops", [
      windowOf(h.stops, strips),
      windowOf(h.line, strips, h.effect === "diagonal"),
    ]),
    h.notice === "先ポワ" ? el("p.rn-setting", "先ポワは告知前の停止なし") : null,
    el("div.rn-slip", [
      line("当たり間", h.games != null ? `${h.games}G` : "—"),
      line("連数", h.chain != null ? `${h.chain}連` : "—"),
      line("重複", label),
      line("告知", h.notice || "—"),
      line("演出", effectTitle(h)),
      line(h.level ? `Lv.${h.level} の上乗せ` : "上乗せ", amount(h)),
    ]),
    EFFECTS[h.effect] && play ? previewButton(h.effect, play) : null,
  ]);
}

// 同じ演出の札と拡大した決め絵を共用。未獲得は名称も読み上げない。
function effectArt(id) {
  const pictures = {
    diagonal: ["seven", "seven", "seven"],
    triple: ["pakki", "pakki", "pakki"],
    centerCherry: ["cherry", "smoke", "replay"],
  };
  return el(`span.rn-artwork.is-${id}`, { "aria-hidden": "true" }, [
    el("span.rn-motif", pictures[id] ? pictures[id].map(name => el(`i.sym.sym-${name}`))
      : [el("i.rn-coal"), el("i.rn-streak"), el("i.rn-spark")]),
  ]);
}

function previewButton(id, play) {
  return el("button.rn-preview", {
    type: "button", text: "見本を再生", onclick: e => play(id, e.currentTarget),
  });
}

function galleryDetail(id, item, day, play) {
  const [name, description] = EFFECTS[id];
  const date = new Date(item.firstAt);
  const time = item.firstAt && Number.isFinite(date.getTime()) ? date.toLocaleString("ja-JP",
    { year: "numeric", month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit" }) : "—";
  return el("section.rn-entry", [
    el("h3", [name, el("small", `${item.count}回`)]),
    effectArt(id),
    el("p.rn-setting", description),
    el("div.rn-slip", [
      line("初回日時", time),
      line("初回の記録", day),
      line("初回までの通算", item.spin == null ? "—" : `${item.spin}G`),
    ]),
    previewButton(id, play),
    el("p.rn-setting", "見本の再生では抽選・上乗せ・記録はありません"),
  ]);
}

export function albumButton(gallery, detail, noteDay, play) {
  const ids = Object.keys(EFFECTS);
  const count = ids.filter(id => gallery[id]?.count > 0).length;
  const album = () => {
    const cards = ids.map((id, i) => {
      const item = gallery[id], owned = item?.count > 0;
      return el("button", {
        type: "button", disabled: !owned, dataset: { effect: id },
        onclick: e => detail("演出図鑑", galleryDetail(id, item, noteDay(item), play), e.currentTarget),
      }, [
        effectArt(id),
        el("b", owned ? EFFECTS[id][0] : "未獲得"),
        el("small", String(i + 1).padStart(2, "0")),
      ]);
    });
    const section = (title, start, end) => [el("h3", title), el("div.rn-stamps", cards.slice(start, end))];
    return el("section.rn-collection", [
      ...section("BIG演出", 0, 8), ...section("プレミアの出目", 8, 10), ...section("フリーズ", 10),
    ]);
  };
  return el("button.rn-album", {
    type: "button", onclick: e => detail("演出図鑑", album(), e.currentTarget),
  }, [el("b", "演出図鑑"), el("span", `${count} / ${ids.length}　›`)]);
}
