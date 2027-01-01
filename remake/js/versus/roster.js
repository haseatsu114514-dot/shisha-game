// 水煙VSの選手と、くじで開く隠しキャラ・ステージ。周回ごとの顔ぶれは持たない。
// 初期選手ははじめ＋四店の店主。クラウドはくじ解放（2027-01-01 オーナー決定）。
export const STARTER_FIGHTERS = ["hajime", "naru", "ageha", "adam", "minto"];

// はじめとスミさんは得意・苦手のないバランス型。残り12人で4系統の全組み合わせを担当する。
export const SPECIALTIES = {
  kuraudo: ["fruit", "deep"], ayatori: ["deep", "fruit"],
  rio: ["deep", "fresh"], samechan: ["fresh", "fruit"],
  naru: ["sweet", "deep"], mashiro: ["deep", "sweet"],
  kumicho: ["sweet", "fresh"], adam: ["fresh", "sweet"],
  ageha: ["fruit", "fresh"], minto: ["fresh", "deep"],
  dr_charcoal: ["sweet", "fruit"], hiyori: ["fruit", "sweet"],
};

export const GACHA_CAST = [
  { id: "kuraudo", name: "†黒羅雨℃†", shop: "貴方ノ為ノ此ノ煙。", bg: "assets/backgrounds/bg_ch2_rei_entry.webp", title: "V系シーシャ屋の店長" },
  { id: "rio", name: "凛想", shop: "Dr.fookah", bg: "bg_fookah_showroom", title: "商店街の魔女" },
  { id: "samechan", name: "サメちゃん", shop: "SHISHARK", bg: "bg_shishark", title: "シーシャークの店主" },
  { id: "hiyori", name: "ひより", shop: "tonari", bg: "bg_tonari_inside_day", title: "はじめのバイト先" },
  { id: "mashiro", name: "ましろ", shop: "mukai", bg: "bg_mukai_shop_day", title: "姉妹店の店員" },
  { id: "kumicho", name: "神崎竜二", shop: "侠煙堂", bg: "bg_ryuji_shop", title: "シーシャ組長" },
  { id: "ayatori", name: "洞吹陣", shop: "煙幕", bg: "bg_hideaway", title: "ほらふき" },
  { id: "sumi", name: "スミさん", title: "tonariの店長" },
  { id: "dr_charcoal", name: "チャコール博士", shop: "SMOKE LAB", bg: "bg_smoke_lab_duel_day", title: "シーシャ機材発明家", afterClear: true },
];

// 博士とSMOKE LABは、ダークメカに勝つまで出ない。
const appears = (row, progress) => !row.afterClear || progress.clears > 0;
export const gachaPool = progress => GACHA_CAST.filter(row => appears(row, progress) && !progress.unlocks.includes(row.id));

// ステージは選手とは別の景品（2027-01-01 オーナー決定）。IDはその店を本拠地にする選手と同じ。
// スミさんは選手のみ。tonariを重ねて登録したり、別の会場の権利を付与したりしない。
export const STAGE_CAST = GACHA_CAST.filter(row => row.shop);
export const stagePool = progress => STAGE_CAST.filter(row => appears(row, progress) && !progress.stages.includes(row.id));

export const unlockedStages = (progress, judges) => STAGE_CAST
  .filter(row => progress.stages.includes(row.id))
  .map(row => ({
    id: row.id, name: row.name, title: row.title, shop: row.shop, bg: row.bg, reward: null,
    judges: judges.map((guest, i) => ({ ...guest, color: guest.color })),
  }));

