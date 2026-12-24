// 進行とHUDで共有するルール。大会前の日常はDAY1〜13、大会はDAY14。
export const TOURNAMENT_DAY = 14;
export const MAX_LEVEL = 99; // 2周目の終わりにやり込んで届く上限（SBD51）
export const MAX_MONEY = 999_999;
export const RIO_AWAY_DAY = 2; // day % 7 === 2 は凛想が出張で不在
// 第5章の限定台くじ（KJ05・data/kuji.json の limited の箱）と、その箱だけで当たる台。
// 周回（NG+）へ持ち越さず、箱を引き切っても心得の盤の火種を付けない（#2455: くじを本編・全盤コンプの条件にしない）。
// 分類テスト（remake/test/kuji_limited.mjs）が data 側と一致するか照合する。
export const KUJI_LIMITED_GRADES = ["g20000"];
export const KUJI_ONLY_EQUIPMENT = ["stand_custom_melty", "stand_custom_tosu", "stand_custom_engraved"];
// 特注台は仕上げが違っても同じ基本形。セーブ読込時にも判定できるよう、機材目録には依存しない。
export const CUSTOM_STANDS = Object.freeze(["stand_custom", ...KUJI_ONLY_EQUIPMENT]);
// くじ券（2026-12-04 オーナー「無料券とくじ券は同じです　くじ券で3連(6枚消費)とかにしたい」GCH25）。
// どのくじにも使え、1枚＝500円分: 1回500円のくじは1枚・1,000円なら2枚・20,000円の限定台くじなら40枚で1回引ける
// （「無料券はどのくじでも引けると使わなくなるので一枚500円相当にする 1000円なら2枚とか」）。保存は state.kujiTickets（枚数）。
// 限定台くじの券付き景品は、通常の景品に加えてくじ券を受け取る。
// もらえる所: アワードの報酬・Dr.fookah での買い物（5,000円ごとに1枚のサービス）・持っている限定の台が当たった時・第5章の寄り道。周回へ持ち越す（core/carry.js）
// 炭は消耗品（2026-12-04 オーナー「家シーシャや大会では炭を消費する」COAL01）。在庫は state.coalStock（炭のID → 個数）。
// 1箱の個数は実物の1kg箱の半分（COAL03「炭の数はゲームだからってのはあるけど実際の数の半分にする」）:
// フラット 25×25×17mm は1kgで約108個 → 54個、キューブ 25mm は約72個 → 36個。PRO も同じ大きさ。
export const COAL_BOX_PIECES = Object.freeze({ flat_charcoal: 54, cube_charcoal: 36, dense_flat_charcoal: 54, dense_cube_charcoal: 36 });
export const COAL_STOCK_MAX = 9999; // 1種類あたりに持てる個数の上限
export const HOME_SHISHA_COALS = 3; // 家シーシャ1回で使う炭（「家シーシャは３個使用」）
// 大会で手持ちが足りない時に支給される炭（「大会でもし足りない場合はランクが低いフラットが支給」）
export const SUPPLIED_COAL = "flat_charcoal";
export const KUJI_TICKET_YEN = 500;
export const KUJI_TICKET_MAX = 999; // くじ券の上限（新規に渡す時にだけ効く）
// 保存上の上限（#4775）。旧券から換算した残高は新規獲得ではないので切り捨てず、この範囲までそのまま保つ。
// 旧限定券は最大99枚×20＝1,980枚分。壊れた値・改変値の歯止めとしてだけ使う
export const KUJI_TICKET_HARD_MAX = 9_999;
/** Dr.fookah で買い物をすると、1回の会計の SHOP_TICKET_YEN 円ごとにくじ券を1枚（2026-12-04 オーナー「5000円買い物ごとにくじ券あげてもいいかもサービスで」） */
export const SHOP_TICKET_YEN = 5000;
/** 1回の値段が price 円のくじを1回引くのに使うくじ券の枚数（500円で1枚。端数は切り上げ） */
export const kujiTicketsPerDraw = (price) => Math.max(1, Math.ceil((Number(price) || 0) / KUJI_TICKET_YEN));
