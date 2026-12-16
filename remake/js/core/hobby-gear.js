// ミニゲームの自分の道具（VOL07・#2273・#1904）。斧投げBar・クラブSEAM・ボドゲカフェの各店で一度だけ買い、
// 所持品（state.owned）に残す。機材（data/equipment.json）ではないので、制作・Dr.fookahの売却・機材一覧には出ない。
// 効き目は小さく、持っていなくても普通に遊べて勝てる。何が変わるかは各店のメニューとミニゲームの画面に出す。
// 周回（NG+）では購入品として owned ごと引き継ぐ（carry.js）。効果は「持っているか」だけで決まるので、SAVE/LOADで重ならない。
import { el, yen } from "./util.js";
import { spendableMoney } from "./travel-budget.js";
import { MAX_MONEY } from "./rules.js";

/** 斧: 照準の針の速さに掛ける倍率。 */
export const AXE_STEADY = 0.9;
/** DJ: ▶を押す瞬間の判定の幅（previews/dj/model.mjs の ENTRY_BANDS・PHONES_ALLOWANCE）を前後に広げる拍。
 *  2026-11-20 DJK07: 判定を拍にした（#2456）ので、10ms から ¼拍（PERFECT ±½→±¾拍＝1.5倍）へ。 */
export const DJ_ALLOWANCE_BEATS = 0.25;

export const HOBBY_GEAR = Object.freeze({
  gear_hatchet: Object.freeze({
    id: "gear_hatchet", name: "マイ斧（投擲用ハチェット）", short: "マイ斧", price: 5000, venue: "axe_bar", chapterMin: 1,
    effect: "照準の針が1割ゆっくり",
    description: "マキの店で扱う投擲用のハチェット。刃と柄の重さが手になじみ、照準の針が少しゆっくりになる。店の10投・3投で使う。",
  }),
  gear_hatchet_balanced: Object.freeze({
    id: "gear_hatchet_balanced", name: "バランス・ハチェット", short: "バランス斧", price: 9000, venue: "axe_bar", chapterMin: 1,
    effect: "照準の針が2割ゆっくり",
    description: "重心を整えたマイ斧。店の10投・3投で選んで使う。照準の針がゆっくりになり、狙いを合わせやすい。",
  }),
  gear_hatchet_precision: Object.freeze({
    id: "gear_hatchet_precision", name: "プレシジョン・ハチェット", short: "プレシジョン斧", price: 15000, venue: "axe_bar", chapterMin: 1,
    effect: "照準の針が3割ゆっくり",
    description: "握りと重心を丁寧に調整したマイ斧。店の10投・3投で選んで使う。狙いやすさは増すが、得点や的の大きさは変わらない。",
  }),
  gear_dice: Object.freeze({
    id: "gear_dice", name: "マイダイス（20面2個とトレイ）", short: "マイダイス", diceTier: 1, material: "基本セット", price: 1000, venue: "trpg_bar", chapterMin: 2,
    effect: "卓の盛り上がりが1から始まる",
    description: "六角サイの店で選んだ、20面ダイス2個と折りたたみのダイストレイ。自分のダイスを並べると、卓が少しあたたまった状態で始まる。出る目は変わらない。",
  }),
  gear_dice_2: Object.freeze({
    id: "gear_dice_2", name: "マイダイス・真鍮", short: "マイダイス・真鍮", diceTier: 2, material: "真鍮", price: 3000, venue: "trpg_bar", chapterMin: 2,
    effect: "卓の盛り上がりが2から始まる",
    description: "真鍮の縁取りが光る20面ダイス。卓の盛り上がりが2から始まる。出る目は変わらない。",
  }),
  gear_dice_3: Object.freeze({
    id: "gear_dice_3", name: "マイダイス・水晶", short: "マイダイス・水晶", diceTier: 3, material: "水晶", price: 10000, venue: "trpg_bar", chapterMin: 2,
    effect: "卓の盛り上がりが3から始まる",
    description: "水晶を削り出した20面ダイス。卓の盛り上がりが3から始まり、勢いが1つ付く。出る目は変わらない。",
  }),
  gear_headphones: Object.freeze({
    id: "gear_headphones", name: "モニターヘッドホン", short: "ヘッドホン", price: 20000, venue: "club", chapterMin: 3,
    effect: "▶の判定が前後¼拍広い（PERFECT の幅が1.5倍）※倍率は入門時",
    description: "ヨルが勧めるDJ用の密閉型ヘッドホン。次の曲を耳で先に聴けるので、▶を押す瞬間を合わせやすい。",
  }),
});

// 旧セーブの gear_dice が第1段階。持ち物は1枠で、店の会話では上位品もマイダイスとして扱う。
export const DICE_SETS = Object.freeze([HOBBY_GEAR.gear_dice, HOBBY_GEAR.gear_dice_2, HOBBY_GEAR.gear_dice_3]);
export const diceTier = s => Array.isArray(s?.owned) ? DICE_SETS.findLast(g => s.owned.includes(g.id))?.diceTier ?? 0 : 0;
export const ownsGear = (s, id) => HOBBY_GEAR[id]?.diceTier
  ? diceTier(s) >= HOBBY_GEAR[id].diceTier
  : !!HOBBY_GEAR[id] && Array.isArray(s?.owned) && s.owned.includes(id);

/** 買えるかどうかと、買えない理由（所持済み・章が早い・お金が足りない）。 */
export function gearStatus(s, id) {
  const gear = HOBBY_GEAR[id];
  if (!gear || !s) return { ok: false, reason: "unknown" };
  if (ownsGear(s, id)) return { ok: false, reason: "owned" };
  if ((Number(s.chapter) || 1) < gear.chapterMin) return { ok: false, reason: "chapter" };
  if (gear.diceTier && gear.diceTier !== diceTier(s) + 1) return { ok: false, reason: "tier" };
  if (spendableMoney(s) < gear.price) return { ok: false, reason: "money" };
  return { ok: true, reason: null };
}

/** 一度だけ買う。支払いと所持をまとめて反映し、保存は呼び出し側が行う。二度目・残高不足は何も変えない。 */
export function buyGear(s, id) {
  if (!gearStatus(s, id).ok) return false;
  s.money = Math.min(MAX_MONEY, Math.max(0, Math.round((Number(s.money) || 0) - HOBBY_GEAR[id].price)));
  if (HOBBY_GEAR[id].diceTier > 1) {
    const previous = DICE_SETS[HOBBY_GEAR[id].diceTier - 2];
    s.owned[s.owned.indexOf(previous.id)] = id;
  } else s.owned.push(id);
  return true;
}

/**
 * 店のメニューに置く1行。未所持なら「買う」ボタン、所持済みなら効果の一文。章が早い道具は出さない（null）。
 * onBought(gear) は購入の直後に呼ぶ（保存・通知・残高に応じた再描画は呼び出し側）。
 */
export function gearOffer(s, id, { onBought = () => {}, isCurrent = () => true } = {}) {
  const gear = HOBBY_GEAR[id];
  if (!gear || !s || (Number(s.chapter) || 1) < gear.chapterMin) return null;
  if (ownsGear(s, id)) {
    return el("p.gear-offer.owned", { dataset: { test: `gear-owned-${id}` }, title: gear.description },
      [el("b", { text: `${gear.short}を使う` }), `：${gear.effect}`]);
  }
  const status = gearStatus(s, id);
  const button = el("button.btn.ghost.small.gear-offer", {
    type: "button", disabled: !status.ok, title: gear.description, dataset: { test: `gear-buy-${id}` },
    "aria-label": `${gear.name}を${yen(gear.price)}で買う。${gear.effect}`,
    onclick: () => {
      if (!isCurrent() || !buyGear(s, id)) return;
      button.replaceWith(gearOffer(s, id, { onBought, isCurrent }));
      onBought(gear);
    },
  }, [
    // 文面は前と同じ（「◯◯を買う 金額（効き目）」の一続き）。名前・値段・効き目を分けておき、置く場所ごとに見せ方を変えられるようにする。
    // ひとまとめの span に入れるので、ほかの店（斧投げBar・クラブ）では前と同じ一行の字のまま
    el("span.gear-offer-label", [
      el("span.gear-offer-name", [gear.short, el("span.gear-offer-verb", { text: "を買う" })]), " ", el("span.gear-offer-price", { text: yen(gear.price) }), el("span.gear-offer-effect", { text: `（${gear.effect}）` }),
    ]),
  ]);
  return button;
}
