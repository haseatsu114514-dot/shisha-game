// 進行とHUDで共有するルール。大会前の日常はDAY1〜13、大会はDAY14。
export const TOURNAMENT_DAY = 14;
export const MAX_MONEY = 999_999;
export const RIO_AWAY_DAY = 2; // day % 7 === 2 は凛想が出張で不在
// 第5章の限定台くじ（KJ05・data/kuji.json の limited の箱）と、その箱だけで当たる台。
// 周回（NG+）へ持ち越さず、箱を引き切っても心得の盤の火種を付けない（#2455: くじを本編・全盤コンプの条件にしない）。
// 分類テスト（remake/test/kuji_limited.mjs）が data 側と一致するか照合する。
export const KUJI_LIMITED_GRADES = ["g20000"];
export const KUJI_ONLY_EQUIPMENT = ["stand_custom_melty", "stand_custom_tosu", "stand_custom_engraved"];
export const KUJI_TICKET_MAX = 99; // くじ券（限定台くじを1回ずつ引ける券）を持てる上限
// くじの無料券（アワードの報酬・#4619）。くじごとには分けず、限定台くじ以外のどのくじにも使える。1枚＝500円分で、
// 1回500円のくじは1枚・1,000円なら2枚・5,000円なら10枚で1回引ける（2026-12-04 オーナー「無料券はどのくじでも引けると使わなくなるので
// 一枚500円相当にする 1000円なら2枚とか」GCH25）。保存は state.kujiFree（枚数）。周回へ持ち越す（core/carry.js）。
export const FREE_TICKET_YEN = 500;
export const FREE_TICKET_MAX = 99;
// 昔の無料券（くじごとに { くじのID: 枚数 } で持っていた）の1枚の値打ち＝その時の1回の値段÷500円。
// 読み込む時に、どのくじにも使える枚数へ直す（core/state.js の freeTicketCount）
export const LEGACY_FREE_TICKET_WORTH = Object.freeze({ g1000: 1, g3000: 2, g5000: 6, g10000: 10 });
/** 1回の値段が price 円のくじを1回引くのに使う無料券の枚数（500円で1枚。端数は切り上げ） */
export const freeTicketsPerDraw = (price) => Math.max(1, Math.ceil((Number(price) || 0) / FREE_TICKET_YEN));
