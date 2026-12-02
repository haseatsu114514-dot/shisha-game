// 登場演出用の短い表示名。出典は characters.json の favorite_flavor
// 未設定や正体を伏せる場面は表示しない。
// はじめに決まった推しはなく、お姉さんは本名の表示後にみんとの好みを出す。
// 2026-10-31 オーナー指示: カットインではメーカー名（アフサール等）を付けず、味の名前だけを出す。
const flavors = {
  hajime: "その日の気分", mukai_master: "コーヒー", salaryman: "ダブルアップル＋少しのミント",
  yoru: "フルーツティー", noor: "ダブルアップル",
  sumi: "カルダモン", naru: "バニラ", adam: "ダブルアップル", minto: "ミント",
  kuraudo: "カシス", tsumugi: "ラベンダー",
  rio: "ブルーベリー", ageha: "しろくまグミ／あかくまグミ",
  kumicho: "ドラゴンフルーツ", dr_charcoal: "コーラ", pakki: "ガムシナモン",
  emil: "ピスタチオ", da_silva: "パッションフルーツ", // 2026-11-11 オーナー決定でアサイーから差し替え（RVE05）
  mashiro: "ブラックティー",
  samechan: "スプリングウォーター",
  // 2026-10-31 オーナー指示: 正本で決まっている好みを全員分そろえる
  ayatori: "アールグレイ", steve: "マウンテンミスト", volk: "ブラストミント",
  sensu: "シガー", uezono: "レモン",
  master_hookah: "ライチ", sheikh: "グレープ", shisha_9000: "ランダム",
};

// 2026-10-28 のオーナー指定: 二品のミックスではなく、後半を小さく組む単品名。
export function introFlavor(id, variant = "", knownName = false) {
  if (variant) return null;
  if (id === "oneesan" && knownName) return { main: flavors.minto };
  if (id === "hiyori") return { main: "マンゴー", small: "ハバネロ" };
  const main = Object.hasOwn(flavors, id) ? flavors[id] : null;
  return main ? { main } : null;
}
