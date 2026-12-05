// 店番の顔アイコンと、見た目から分かる客の呼び名。店・絵のID・番号を既存のファイル名に合わせる。
// 出典と作り方は asset_sources/ui/portrait-stage-mobs-20261127/README.md。
import { imgFileUrl } from "../../js/core/img-file.js";
import { weightedGuest } from "../../js/daily/floor-guest-draw.js";

const VARIANT_WEIGHTS = [12, 11, 10, 9];

function portraits(venue, groups) {
  return Object.fromEntries(Object.entries(groups).map(([kind, names]) => [
    kind,
    names.map((name, index) => {
      const file = `${venue}-${kind}-${index + 1}`;
      return { id: file, name, weight: VARIANT_WEIGHTS[index] ?? 9, idle: `${file}.webp`, happy: `${file}-happy.webp` };
    }),
  ]));
}

export const MOB_ART = {
  tonari: portraits("tonari", {
    first: ["茶髪ボブの方", "黒髪マッシュ"],
    worker: ["定時の青シャツ", "斜め前髪の方"],
    "train-a": ["灰色帽の方", "ベージュ帽の方"],
    "train-b": ["センター分け", "黒髪ロングの方"],
    reader: ["丸眼鏡の読書班", "茶髪で眼鏡の方"],
    "walkers-a": ["黄緑パーカー隊長", "紫パーカーの方"],
    "walkers-b": ["短髪の方", "黄色い上着の方"],
    nose: ["お団子ヘアの方", "あごひげの方"],
    "students-a": ["くせ毛の方", "茶髪ウェーブ"],
    "students-b": ["薄グレー帽", "黒キャップの方"],
    "talkers-a": ["長い茶髪の方", "口ひげの語り手"],
    "talkers-b": ["耳かけボブ", "赤い上着の方"],
    elder: ["中折れ帽の方", "紺のバケハ"],
    "friends-a": ["茶髪ポニーの方", "高い結び髪の方"],
    "friends-b": ["黄色リボン係", "青ジャケット"],
  }),
  mukai: portraits("mukai", {
    remote: ["黒縁ノマド", "結び髪に眼鏡", "白縁メガネ", "編み込みノマド"],
    office: ["スーツの方", "茶髪ショート", "えんじネクタイ", "青タイの方"],
    "after_work-a": ["黒キャップの方", "カーキ帽の方", "赤ニット隊員"],
    "after_work-b": ["黒髪ボブの方", "ウェーブ髪の方", "紫ボブ"],
    coffee_lover: ["珈琲ニット帽", "赤ベレー帽の方", "珈琲探偵", "白ベレー"],
    new_tokyo: ["前髪ボブの方", "ラフな茶髪の方", "お忍びフード"],
    critic: ["香り審査員", "黒髪お団子", "銀縁の通"],
    "night_pair-a": ["長めポニテ", "高い結び髪の方", "深夜の赤ボブ"],
    "night_pair-b": ["黒髪ロングの方", "紺ロング", "青メッシュ"],
  }),
  dubai: portraits("dubai", {
    traveler: ["寄り道の白帽子", "ベージュ帽", "砂色探検隊", "赤サングラス"],
    souq_shopper: ["市場の橙シャツ", "黄色いシャツ", "藤色スカーフ"],
    local_regular: ["白グトラ", "赤白グトラ", "白ショール", "茶グトラ"],
    vip: ["なでつけ髪", "黒ショール", "社長（仮）", "えんじ服"],
    "majlis-a": ["金の耳飾りの方", "黒い結び髪の方", "ゆる巻き髪"],
    "majlis-b": ["茶髪ロングの方", "黒髪ウェーブ", "細ひげさん"],
    "pair_tour-a": ["金髪の地図係", "高いお団子の方", "緑ヘアバンド"],
    "pair_tour-b": ["赤毛の方", "カール髪の方", "銀髪ボブ"],
    business: ["スーツで一服の方", "横分けひげ", "砂色外回り"],
  }),
};

/** 営業の種と客IDで、今までと同じ顔のパターンを選ぶ。呼び名もその顔に揃える。 */
export function mobPortrait(venue, seed, guest, seen) {
  if (!guest || guest.charId) return null;
  const list = MOB_ART[venue]?.[guest.art || guest.kind];
  if (!list?.length) return null;
  let hash = 2166136261;
  for (const ch of `${seed}/${guest.id}`) hash = Math.imul(hash ^ ch.charCodeAt(0), 16777619);
  return weightedGuest(list, (hash >>> 0) / 4294967296, ({ id, weight }) => seen && !Object.hasOwn(seen, id) ? weight * 2 : weight);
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

// 店をまたいで使う、たまに来る客の表情差分。
export function unusualMobUrl(id, happy = false) {
  const name = UNUSUAL_MOB_ART[id];
  return name ? mobUrl(`${name}${happy ? "-happy" : ""}.webp`) : null;
}

/** 名前を変えても、来店図鑑では同じ客として扱う。 */
export function floorGuestVisit(venue, seed, guest, seen) {
  if (guest.charId) return { id: `named:${guest.charId}`, name: guest.name };
  const unusual = UNUSUAL_MOB_ART[guest.art];
  if (unusual) return { id: unusual, name: guest.name };
  return mobPortrait(venue, seed, guest, seen);
}
