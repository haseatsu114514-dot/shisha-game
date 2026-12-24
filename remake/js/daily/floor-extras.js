// 国内の店番に出演する人の公開用データ（#5133）。登録例は docs/spec/tonari_floor.md。
// 許可を得る前の下書き、連絡先、写真、回答原文はこのファイルにも置かない。
// 常連図鑑のキーは extra_001 のような固定ID。掲載名が変わっても変更・再利用しない。
import { imgFileUrl } from "../core/img-file.js";

const entries = {
  // 出演と表記の確認が済んだ人だけ、ここに1人ずつ追記する。
};

// 来店・常連図鑑・スタッフロールは同じ名簿を参照する。明示的に許可された分だけを使う。
export const FLOOR_EXTRAS = Object.freeze(Object.fromEntries(
  Object.entries(entries).filter(([, guest]) => guest.approved === true),
));

// 新しい店が増えても、出演先はこの2店に限る。
export const isExtraVenue = id => id === "tonari" || id === "mukai";

// 掲載許可を得た画像だけを、IDと同じ名前で配置する。画像がなければ共通の絵を使う。
export function extraPortraitUrl(id) {
  return FLOOR_EXTRAS[id]?.portrait === true ? imgFileUrl(`floor-extras/${id}.webp`) : null;
}
