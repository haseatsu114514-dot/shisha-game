// 店番の顔アイコンと、見た目から分かる客の呼び名。店・絵のID・番号を既存のファイル名に合わせる。
// 出典と作り方は asset_sources/ui/portrait-stage-mobs-20261127/README.md。
import { imgFileUrl } from "../../js/core/img-file.js";
import { weightedGuest } from "../../js/daily/floor-guest-draw.js";
import { FLOOR_EXTRAS, extraPortraitUrl, isExtraVenue } from "../../js/daily/floor-extras.js";

const VARIANT_WEIGHTS = [12, 11, 10, 9];

// 出演者は普通の客の席と注文を引き継ぐが、呼び名と顔は本人の登録だけを使う。
export const isFloorExtra = (venue, guest) => !!guest?.extraId && !guest.charId
  && isExtraVenue(venue) && Object.hasOwn(FLOOR_EXTRAS, guest.extraId);
const SILHOUETTE = "data:image/svg+xml," + encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><circle cx="32" cy="32" r="32" fill="#f3e9d6"/>' +
  '<g fill="#325356"><circle cx="32" cy="23" r="12"/><path d="M9 54C11 32 53 32 55 54A32 32 0 0 1 9 54"/></g></svg>');
export const floorExtraImage = id => extraPortraitUrl(id) || SILHOUETTE;

function portraits(venue, groups) {
  return Object.fromEntries(Object.entries(groups).map(([kind, names]) => [
    kind,
    names.map((name, index) => {
      const file = `${venue}-${kind}-${index + 1}`;
      return { id: file, name, weight: VARIANT_WEIGHTS[index] ?? 9, idle: `${file}.webp` };
    }),
  ]));
}

export const MOB_ART = {
  tonari: portraits("tonari", {
    first: ["水色の髪留め", "黒髪マッシュ"],
    worker: ["定時の青シャツ", "斜め前髪の方"],
    "train-a": ["灰色帽の方", "ベージュ帽の方"],
    "train-b": ["センター分け", "青いヘッドホン"],
    reader: ["丸眼鏡の読書班", "茶髪で眼鏡の方"],
    "walkers-a": ["黄緑パーカー隊長", "紫パーカーの方"],
    "walkers-b": ["短髪の方", "黄色い上着の方"],
    nose: ["お団子ヘアの方", "あごひげの方"],
    "students-a": ["くせ毛の方", "茶髪ウェーブ"],
    "students-b": ["橙のニット帽", "黒キャップの方"],
    "talkers-a": ["長い茶髪の方", "口ひげの語り手"],
    "talkers-b": ["耳かけボブ", "ピンクの巻き髪"],
    elder: ["中折れ帽の方", "紺のバケハ"],
    "friends-a": ["茶髪ポニーの方", "高い結び髪の方"],
    "friends-b": ["黄色リボン係", "青ジャケット"],
  }),
  mukai: portraits("mukai", {
    remote: ["黒縁ノマド", "赤い眼鏡の方", "白縁メガネ", "三つ編みの方"],
    office: ["スーツの方", "赤毛のショート", "えんじネクタイ", "青タイの方"],
    "after_work-a": ["黒キャップの方", "カーキ帽の方", "赤ニット隊員"],
    "after_work-b": ["黒髪ボブの方", "白髪交じりの方", "紫ボブ"],
    coffee_lover: ["珈琲ニット帽", "赤ベレー帽の方", "珈琲探偵", "白ベレー"],
    new_tokyo: ["お団子ふたつ", "ラフな茶髪の方", "お忍びフード"],
    critic: ["香り審査員", "黒髪お団子", "銀縁の通"],
    "night_pair-a": ["長めポニテ", "金髪の方", "深夜の赤ボブ"],
    "night_pair-b": ["黒髪ロングの方", "紺ロング", "青メッシュ"],
  }),
  dubai: portraits("dubai", {
    traveler: ["寄り道の白帽子", "ベージュ帽", "砂色探検隊", "赤サングラス"],
    souq_shopper: ["市場の橙シャツ", "黄色いシャツ", "藤色スカーフ"],
    local_regular: ["白グトラ", "赤白グトラ", "白ショール", "茶グトラ"],
    vip: ["なでつけ髪", "黒ショール", "社長（仮）", "えんじ服"],
    "majlis-a": ["金の耳飾りの方", "黒い結び髪の方", "ゆる巻き髪"],
    "majlis-b": ["緑のヒジャブ", "えんじのターバン", "細ひげさん"],
    "pair_tour-a": ["金髪の地図係", "高いお団子の方", "緑ヘアバンド"],
    "pair_tour-b": ["赤毛の方", "カール髪の方", "銀髪ボブ"],
    business: ["スーツで一服の方", "横分けひげ", "金縁の眼鏡"],
  }),
};

function drawPortrait(list, seed, guest, seen) {
  let hash = 2166136261;
  for (const ch of `${seed}/${guest.id}`) hash = Math.imul(hash ^ ch.charCodeAt(0), 16777619);
  return weightedGuest(list, (hash >>> 0) / 4294967296, ({ id, weight }) => seen && !Object.hasOwn(seen, id) ? weight * 2 : weight);
}

/** 営業の種と客IDで、今までと同じ顔のパターンを選ぶ。呼び名もその顔に揃える。 */
export function mobPortrait(venue, seed, guest, seen) {
  if (!guest || guest.charId || isFloorExtra(venue, guest)) return null;
  const list = MOB_ART[venue]?.[guest.art || guest.kind];
  return list?.length ? drawPortrait(list, seed, guest, seen) : null;
}

/** 営業ごとの割り当て。退店後も会話の顔は残し、重複を避けるのは着席中の客だけ。 */
export function assignMobPortraits({ venue, seed, guests, tables }, seen, portraits) {
  const seated = new Set(tables.map(({ guestId }) => guestId));
  const taken = new Set([...seated].map((id) => portraits.get(id)?.id));
  const available = (face) => !taken.has(face.id);
  const assign = (guest, face) => {
    portraits.set(guest.id, face);
    taken.add(face.id);
  };
  // 同時に何人か来た時も、先に全員の元の抽選を尊重する。卓の並びには依存しない。
  const collisions = [];
  const arrivals = Object.values(guests).filter((g) => seated.has(g.id) && !portraits.has(g.id));
  for (const guest of arrivals.sort((a, b) => a.arrive - b.arrive)) {
    const face = mobPortrait(venue, seed, guest, seen);
    if (!face) continue; // 本編の人物、変わった客は専用の顔
    if (available(face)) assign(guest, face);
    else collisions.push(guest);
  }
  const overflow = [];
  for (const guest of collisions) {
    const own = MOB_ART[venue][guest.art || guest.kind].filter(available);
    if (own.length) assign(guest, drawPortrait(own, seed, guest, seen));
    else overflow.push(guest);
  }
  // 評判で同じ種類の客が顔の枚数を超えた時だけ、同じ店の他の一般客の絵を借りる。
  for (const guest of overflow) {
    const pool = Object.values(MOB_ART[venue]).flat().filter(available);
    assign(guest, drawPortrait(pool, seed, guest, seen));
  }
}

const MOB_DIR = new URL("../previews/portrait-stage/img/mob/", imgFileUrl(""));
export const mobUrl = (file) => new URL(file, MOB_DIR).href;

const UNUSUAL_MOB_ART = Object.freeze({
  tanned_senpai: "tanned-senpai",
  buzzcut_senpai: "buzzcut-senpai",
  handsome_junior: "handsome-junior",
  plague_mask: "plague-mask",
  convention_fan: "convention-fan",
  space_helmet: "space-helmet",
  paper_crown: "paper-crown",
});

// 店をまたいで使う、たまに来る客の顔（全員1枚。#4990 で表情差分は廃止）。
export function unusualMobUrl(id) {
  const name = UNUSUAL_MOB_ART[id];
  return name ? mobUrl(`${name}.webp`) : null;
}

/** 名前を変えても、来店図鑑では同じ客として扱う。 */
export function floorGuestVisit(venue, seed, guest, seen) {
  if (guest.charId) return { id: `named:${guest.charId}`, name: guest.name };
  if (isFloorExtra(venue, guest)) return { id: guest.extraId, name: FLOOR_EXTRAS[guest.extraId].name };
  const unusual = UNUSUAL_MOB_ART[guest.art];
  if (unusual) return { id: unusual, name: guest.name };
  return mobPortrait(venue, seed, guest, seen);
}
