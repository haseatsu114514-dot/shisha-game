// 店番の顔アイコンと、見た目から分かる客の呼び名。店・絵のID・番号を既存のファイル名に合わせる。
// 出典と作り方は asset_sources/ui/portrait-stage-mobs-20261127/README.md。
import { imgFileUrl } from "../../js/core/img-file.js";

function portraits(venue, groups) {
  return Object.fromEntries(Object.entries(groups).map(([kind, names]) => [
    kind,
    names.map((name, index) => {
      const file = `${venue}-${kind}-${index + 1}`;
      return { name, idle: `${file}.webp`, happy: `${file}-happy.webp` };
    }),
  ]));
}

export const MOB_ART = {
  tonari: portraits("tonari", {
    first: ["茶髪ボブの方", "黒髪マッシュの方"],
    worker: ["青シャツの方", "斜め前髪の方"],
    "train-a": ["グレーの帽子の方", "ベージュ帽の方"],
    "train-b": ["センター分けの方", "黒髪ロングの方"],
    reader: ["丸眼鏡の方", "茶髪で眼鏡の方"],
    "walkers-a": ["黄緑パーカーの方", "紫パーカーの方"],
    "walkers-b": ["短髪の方", "黄色い上着の方"],
    nose: ["お団子ヘアの方", "あごひげの方"],
    "students-a": ["くせ毛の方", "茶髪ウェーブの方"],
    "students-b": ["ライトグレー帽の方", "黒キャップの方"],
    "talkers-a": ["長い茶髪の方", "口ひげの方"],
    "talkers-b": ["片耳かけボブの方", "赤い上着の方"],
    elder: ["中折れ帽の方", "紺のバケット帽の方"],
    "friends-a": ["茶髪ポニーの方", "高い結び髪の方"],
    "friends-b": ["黄色いリボンの方", "青いジャケットの方"],
  }),
  mukai: portraits("mukai", {
    remote: ["黒縁眼鏡の方", "結び髪に眼鏡の方"],
    office: ["スーツの方", "茶髪ショートの方"],
    "after_work-a": ["黒キャップの方", "カーキ帽の方"],
    "after_work-b": ["黒髪ボブの方", "ウェーブ髪の方"],
    coffee_lover: ["茶色のニット帽の方", "赤ベレー帽の方"],
    new_tokyo: ["前髪ボブの方", "ラフな茶髪の方"],
    critic: ["丸眼鏡にひげの方", "黒髪お団子の方"],
    "night_pair-a": ["長いポニーテールの方", "高い結び髪の方"],
    "night_pair-b": ["黒髪ロングの方", "紺のロングヘアの方"],
  }),
  dubai: portraits("dubai", {
    traveler: ["白キャップの方", "ベージュキャップの方"],
    souq_shopper: ["橙のシャツの方", "黄色いシャツの方"],
    local_regular: ["白いグトラの方", "赤白グトラの方"],
    vip: ["なでつけ髪の方", "黒いショールの方"],
    "majlis-a": ["金の耳飾りの方", "黒い結び髪の方"],
    "majlis-b": ["茶髪ロングの方", "黒いウェーブの方"],
    "pair_tour-a": ["金髪ポニーの方", "高いお団子の方"],
    "pair_tour-b": ["赤毛の方", "カール髪の方"],
    business: ["黒いスーツの方", "横分けにひげの方"],
  }),
};

/** 営業の種と客IDで、今までと同じ顔のパターンを選ぶ。呼び名もその顔に揃える。 */
export function mobPortrait(venue, seed, guest) {
  if (!guest || guest.charId) return null;
  const list = MOB_ART[venue]?.[guest.art || guest.kind];
  if (!list?.length) return null;
  let hash = 2166136261;
  for (const ch of `${seed}/${guest.id}`) hash = Math.imul(hash ^ ch.charCodeAt(0), 16777619);
  return list[(hash >>> 0) % list.length];
}

const MOB_DIR = new URL("../previews/portrait-stage/img/mob/", imgFileUrl(""));
export const mobUrl = (file) => new URL(file, MOB_DIR).href;

const UNUSUAL_MOB_ART = Object.freeze({
  tanned_senpai: "tanned-senpai",
  buzzcut_senpai: "buzzcut-senpai",
  handsome_junior: "handsome-junior",
  plague_mask: "plague-mask",
  convention_fan: "convention-fan",
});

// 店をまたいで使う、たまに来る客の表情差分。
export function unusualMobUrl(id, happy = false) {
  const name = UNUSUAL_MOB_ART[id];
  return name ? mobUrl(`${name}${happy ? "-happy" : ""}.webp`) : null;
}
