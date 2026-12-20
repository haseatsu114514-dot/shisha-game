// 心得の盤のデータ（SPEC 第2版 2章・3章、ADDENDUM-BOARD-LAYOUT）。規則は core/growth-board.js、画面は daily/growth-board-screen.js。
// ここはデータだけ（import なし）。盤の形・マス・スキル・授業・言葉を差し替えるときはこのファイルだけを直す。

/** 能力は3つ（才能・感覚・理論）。盤も3枚 */
export const BOARD_KEYS = ["body", "sense", "wisdom"];
export const BOARD_JA = { body: "才能", sense: "感覚", wisdom: "理論" };
export const BOARD_HEAD = { body: "才", sense: "感", wisdom: "理" };
export const BOARD_PREFIX = { body: "B", sense: "S", wisdom: "W" };
/**
 * 火種の名前（2026-10-30 オーナー「火種の名前が今センスない」→ 推奨の「色の火」を採用。SBD62）。
 * 火種＝レベルアップでもらう、ふつうのマス（丸・六角・顔）に使う火（白は全部の色を混ぜた光）。紅火・蒼火・翠火＝ひし形の色のマスだけに使う色の火（SBD169）。
 * 色と形でも見分ける: 火種＝白金の丸い熾き、紅火＝赤橙の炎、蒼火＝水色のしずく、翠火＝青緑の角（キューブ炭）。
 */
export const HIDANE_NAME = { any: "火種", body: "紅火", sense: "蒼火", wisdom: "翠火" };

/**
 * 盤の型 v10（2026-10-30 オーナーが提案の推奨を全部採用。SBD62・SBD63）。
 * - 紋は盤の下の端（座標 0,0）。道は紋の左・右・上の3本で、上へ育つ。座標は紋からのずれ（x は −6〜6、y は −8〜0。上が負）。
 * - v13「輪つきの木」（2026-10-31 オーナー「配置は設計にある輪つきの木で作りたい」SBD73）: 各盤に輪を入れた。
 *   才能＝扇（紋は下の真ん中。左右の羽の先が K04/K03 を通って上の骨とつながる弧2本）、感覚＝渦（紋は左下。中ほどの道が
 *   右回りに1周して K21 を通って戻る）、理論＝木（紋は下から1段上。幹の上で K23/K24 を通る冠の輪）。
 *   輪の上の火種2のスキル（K03/K04・K21・K23/K24）は「通行料」: 近道を使うには払う。紋の隣3つの恩恵は全部違い、同じ恩恵は3つ並ばない。
 * - 要のマス（notable。各盤3つ: 近く・中ほど・関門の先）: 能力のマス・火種1のまま、名前つきの強化版（NOTABLES）。目的地になる。
 * - 授業は会う章の順に紋から遠い（SBD65）: 第1章＜第2章＜第3章＜第4章。
 * - 帯は3つ: 近く（第1章で開く・関門なし）、中ほど（第2章から・関門なし）、関門の先。
 *   普通のマスの恩恵は 近く×2・中ほど×2.5・台座の先×3（近くは 2026-11-11 に ×1 → ×2。SBD111）。
 * - 関門は4つ。**授業は関門のすぐ隣**（2人目は1マス先）。第2章の関門は紋のそば、あとの章の関門は中ほどの道の先。
 *   関門の先は 授業 → ×3のマス2つ → 強いスキル（火種6か8）。
 * - 紋のそばの授業は第1章で会う人だけ。授業はその人に会うまで盤に出さない。関門は色の火でどこからでも越えられる。
 * - **極みは道から外す**（SBD63「極みがあるルートが強くなりすぎそう」）: 上の真ん中に浮かび、その盤の能力のマスを全部灯すと灯せる。
 * - ✦のマス: 灯すと「できること」が1つ増える（段の廃止で、段に付いていたものを移した。FEATURES）。
 * cells: [座標, 種類, 章, 恩恵, ✦, 要]。stat＝能力のマス（火種1。恩恵は SQUARE_PERKS のキー、✦は FEATURES のキー、要は NOTABLES のキー）、gate＝関門（色の火1）、spot＝要所（スキル・授業・極み）。
 * doublePerks は、同じ帯の能力2マス分をまとめたマスの座標。空いたマスは店番の能力に使う（#4255）。
 * 3つの盤は同じ大きさ（火種で各68: 感覚・理論は 能力のマス26・関門4・スキル38、才能は 28・4・36。第1章で開く範囲は各17）。合計204。1周目で3つの盤どれも約7割まで開ける。
 * v15（2026-11-20 SBD154）: 紋の上の道の脇に、暮らしに効くユニークなスキルを各盤1つ（火種2・第2章から。聞き上手・くじ運・仕事が早い）。
 * v16（2026-11-27 SBD157）: 中ほどの道の脇に、店番のスキルを各盤1つ（火種2・第2章から。売り上手・波に乗る・フロアを読む）。才能はユニークな
 *   スキルの向かい、感覚は渦の内側、理論は「注文の読み」のマスの隣。各盤68・合計204を保つため、火種7の強いスキル（各盤2つ）を6にした。
 */
export const BOARD_SHAPES = {
  body: {
    doublePerks: ["1,0", "-6,0"],
    cells: [["-1,0", "stat", 1, "charm", null, "friendly"], ["-2,0", "stat", 1, "sleep"], ["-3,0", "stat", 1, "charm"], ["1,0", "stat", 1, "sleep"], ["2,0", "stat", 1, "stamina"], ["3,0", "stat", 1, "floorRare"], ["0,-1", "stat", 1, "stamina"], ["0,-2", "stat", 1, "charm"], ["0,-3", "stat", 1, "stamina"], ["-2,-2", "stat", 2, "charm"], ["-2,-3", "stat", 2, "stage"], ["-1,-3", "stat", 2, "sleep"], ["2,-2", "stat", 2, "sleep"], ["2,-3", "stat", 2, "stage"], ["1,-3", "stat", 2, "charm"], ["0,-4", "stat", 3, "stage"], ["0,-5", "stat", 3, "charm", "stage", "spotlight"], ["-5,0", "stat", 2, "charm"], ["-6,0", "stat", 2, "stage"], ["5,0", "stat", 3, "sleep"], ["6,0", "stat", 3, "sleep", null, "ironsleep"], ["-4,-3", "stat", 3, "floorRare"], ["-5,-3", "stat", 3, "stamina"], ["1,-6", "stat", 4, "stamina"], ["2,-6", "stat", 4, "charm"], ["-4,0", "gate", 2, "charm"], ["4,0", "gate", 3, "sleep"], ["-3,-3", "gate", 3, "stamina"], ["0,-6", "gate", 4, "stage"], ["-2,-1", "spot", 1], ["2,-1", "spot", 1], ["-1,-1", "spot", 1], ["-1,-2", "spot", 2], ["1,-1", "spot", 1], ["-3,-1", "spot", 2], ["3,-1", "spot", 3], ["-6,-1", "spot", 2], ["-4,-1", "spot", 2], ["6,-1", "spot", 3], ["4,-1", "spot", 3], ["-5,-4", "spot", 3], ["-3,-4", "spot", 4], ["3,-6", "spot", 4], ["0,-7", "spot", 4], ["0,-8", "spot", 5], ["1,-2", "spot", 2]],
    edges: [["-1,0", "-2,0"], ["-2,0", "-3,0"], ["1,0", "2,0"], ["2,0", "3,0"], ["0,-1", "0,-2"], ["0,-2", "0,-3"], ["-2,-1", "-1,-1"], ["0,-2", "-1,-2"], ["2,-1", "1,-1"], ["-2,0", "-2,-1"], ["-2,-1", "-2,-2"], ["-2,-2", "-2,-3"], ["-2,-3", "-1,-3"], ["-1,-3", "0,-3"], ["2,0", "2,-1"], ["2,-1", "2,-2"], ["2,-2", "2,-3"], ["2,-3", "1,-3"], ["1,-3", "0,-3"], ["-3,0", "-3,-1"], ["3,0", "3,-1"], ["-2,-3", "-3,-3"], ["0,-3", "0,-4"], ["0,-4", "0,-5"], ["0,-5", "0,-6"], ["-3,0", "-4,0"], ["-4,0", "-5,0"], ["-5,0", "-6,0"], ["-6,0", "-6,-1"], ["-4,0", "-4,-1"], ["3,0", "4,0"], ["4,0", "5,0"], ["5,0", "6,0"], ["6,0", "6,-1"], ["4,0", "4,-1"], ["-3,-3", "-4,-3"], ["-4,-3", "-5,-3"], ["-5,-3", "-5,-4"], ["-3,-3", "-3,-4"], ["0,-6", "1,-6"], ["1,-6", "2,-6"], ["2,-6", "3,-6"], ["0,-6", "0,-7"], ["0,-2", "1,-2"]],
  },
  sense: {
    doublePerks: ["-1,0", "5,0"],
    cells: [["-1,0", "stat", 1, "pull"], ["-2,0", "stat", 1, "heat"], ["-3,0", "stat", 1, "floorTop"], ["1,0", "stat", 1, "breath"], ["2,0", "stat", 1, "dodge", null, "fire_eye"], ["3,0", "stat", 1, "luck"], ["0,-1", "stat", 1, "dodge"], ["0,-2", "stat", 1, "heat", "omen"], ["0,-3", "stat", 1, "dodge", "steamRecovery"], ["1,-3", "stat", 2, "heat"], ["2,-3", "stat", 2, "breath"], ["3,-3", "stat", 2, "heat"], ["3,-4", "stat", 3, "dodge", "mental"], ["3,-5", "stat", 3, "breath", null, "smoke_breath"], ["2,-5", "stat", 3, "heat", "insurance"], ["1,-5", "stat", 3, "luck"], ["0,-5", "stat", 3, "dodge"], ["5,0", "stat", 2, "pull"], ["6,0", "stat", 2, "floorTop"], ["-2,-2", "stat", 2, "dodge"], ["-2,-3", "stat", 2, "luck"], ["5,-4", "stat", 3, "heat"], ["6,-4", "stat", 3, "heat"], ["4,-6", "stat", 4, "breath"], ["5,-6", "stat", 4, "breath", null, "hairbreadth"], ["4,0", "gate", 2, "pull"], ["-1,-2", "gate", 2, "dodge"], ["4,-4", "gate", 3, "heat"], ["3,-6", "gate", 4, "breath"], ["-3,-1", "spot", 1], ["2,-1", "spot", 1], ["-1,-1", "spot", 1], ["2,-2", "spot", 1], ["1,-2", "spot", 2], ["-2,-1", "spot", 1], ["3,-1", "spot", 1], ["0,-4", "spot", 2], ["2,-4", "spot", 3], ["6,-1", "spot", 2], ["5,-1", "spot", 3], ["-2,-4", "spot", 3], ["-3,-2", "spot", 2], ["6,-3", "spot", 3], ["4,-3", "spot", 4], ["5,-7", "spot", 4], ["2,-7", "spot", 5], ["3,-7", "spot", 4], ["3,-2", "spot", 2]],
    edges: [["-1,0", "-2,0"], ["-2,0", "-3,0"], ["1,0", "2,0"], ["2,0", "3,0"], ["0,-1", "0,-2"], ["0,-2", "0,-3"], ["-3,0", "-3,-1"], ["2,0", "2,-1"], ["-1,-1", "-1,0"], ["2,-1", "2,-2"], ["0,-2", "1,-2"], ["-3,-1", "-2,-1"], ["2,-1", "3,-1"], ["0,-3", "1,-3"], ["1,-3", "2,-3"], ["2,-3", "3,-3"], ["3,-3", "3,-4"], ["3,-4", "3,-5"], ["3,-5", "2,-5"], ["2,-5", "1,-5"], ["1,-5", "0,-5"], ["0,-5", "0,-4"], ["0,-4", "0,-3"], ["2,-3", "2,-4"], ["2,-4", "2,-5"], ["3,0", "4,0"], ["4,0", "5,0"], ["5,0", "6,0"], ["6,0", "6,-1"], ["5,0", "5,-1"], ["-1,-1", "-1,-2"], ["-1,-2", "-2,-2"], ["-2,-2", "-2,-3"], ["-2,-3", "-2,-4"], ["-2,-2", "-3,-2"], ["3,-4", "4,-4"], ["4,-4", "5,-4"], ["5,-4", "6,-4"], ["6,-4", "6,-3"], ["4,-4", "4,-3"], ["3,-5", "3,-6"], ["3,-6", "4,-6"], ["4,-6", "5,-6"], ["5,-6", "5,-7"], ["3,-6", "3,-7"], ["3,-3", "3,-2"]],
  },
  wisdom: {
    doublePerks: ["0,-1", "-4,0"],
    cells: [["-1,0", "stat", 1, "leaf"], ["-2,0", "stat", 1, "exp"], ["-2,1", "stat", 1, "leaf", null, "leaf_eye"], ["1,0", "stat", 1, "gauge"], ["2,0", "stat", 1, "tongue"], ["2,1", "stat", 1, "gauge"], ["0,-1", "stat", 1, "tongue"], ["0,-2", "stat", 1, "gauge", "pairing"], ["0,-3", "stat", 1, "floorMatch"], ["0,-4", "stat", 2, "coal"], ["0,-5", "stat", 2, "tongue", "golden", "golden_tongue"], ["-1,-5", "stat", 2, "exp"], ["1,-5", "stat", 2, "leaf"], ["-2,-5", "stat", 3, "coal"], ["2,-5", "stat", 3, "leaf"], ["-1,-3", "stat", 2, "tongue"], ["1,-6", "stat", 3, "tongue"], ["-4,0", "stat", 2, "coal"], ["-5,0", "stat", 2, "floorMatch"], ["4,0", "stat", 2, "gauge"], ["5,0", "stat", 2, "gauge"], ["-4,-5", "stat", 3, "exp"], ["-4,-6", "stat", 3, "leaf"], ["3,-6", "stat", 4, "coal", null, "long_coal"], ["4,-6", "stat", 4, "tongue"], ["-3,0", "gate", 2, "coal"], ["3,0", "gate", 2, "gauge"], ["-3,-5", "gate", 3, "leaf"], ["2,-6", "gate", 4, "tongue"], ["-3,1", "spot", 1], ["3,1", "spot", 1], ["-1,-2", "spot", 1], ["4,1", "spot", 1], ["1,-2", "spot", 2], ["-1,-4", "spot", 2], ["1,-4", "spot", 2], ["-5,-1", "spot", 2], ["-3,-1", "spot", 2], ["-4,1", "spot", 2], ["5,-1", "spot", 2], ["3,-1", "spot", 3], ["-5,-6", "spot", 3], ["-3,-4", "spot", 3], ["4,-7", "spot", 4], ["2,-7", "spot", 4], ["0,-7", "spot", 5], ["3,-7", "spot", 5], ["1,-3", "spot", 2]],
    edges: [["-1,0", "-2,0"], ["-2,0", "-2,1"], ["1,0", "2,0"], ["2,0", "2,1"], ["0,-1", "0,-2"], ["0,-2", "0,-3"], ["-2,1", "-3,1"], ["2,1", "3,1"], ["0,-2", "-1,-2"], ["3,1", "4,1"], ["0,-2", "1,-2"], ["0,-3", "0,-4"], ["0,-4", "0,-5"], ["0,-5", "-1,-5"], ["0,-5", "1,-5"], ["-1,-5", "-2,-5"], ["1,-5", "2,-5"], ["0,-3", "-1,-3"], ["-1,-3", "-1,-4"], ["2,-5", "2,-6"], ["1,-5", "1,-6"], ["0,-4", "-1,-4"], ["-1,-4", "-1,-5"], ["0,-4", "1,-4"], ["1,-4", "1,-5"], ["-2,0", "-3,0"], ["-3,0", "-4,0"], ["-4,0", "-5,0"], ["-5,0", "-5,-1"], ["-3,0", "-3,-1"], ["-4,0", "-4,1"], ["2,0", "3,0"], ["3,0", "4,0"], ["4,0", "5,0"], ["5,0", "5,-1"], ["3,0", "3,-1"], ["-2,-5", "-3,-5"], ["-3,-5", "-4,-5"], ["-4,-5", "-4,-6"], ["-4,-6", "-5,-6"], ["-3,-5", "-3,-4"], ["1,-6", "2,-6"], ["2,-6", "3,-6"], ["3,-6", "4,-6"], ["4,-6", "4,-7"], ["2,-6", "2,-7"], ["3,-6", "3,-7"], ["0,-3", "1,-3"]],
  },
};

/** 紋の場所（方眼の座標。SBD65「スタート位置とかも盤によって少し変えたい」）: 才能＝下の真ん中、感覚＝左下、理論＝下から1段上（根が下へ） */
export const HUB_AT = { body: "0,0", sense: "-3,0", wisdom: "0,-1" };
/** 盤ごとの能力のマスの数。極み（盤を全部灯すと灯せたマス）は 2026-12-04 に無くした（SBD162）。
 * その分は要のマスの倍率（×1.5→×2）に回した */
export const STAT_SQUARES = Object.fromEntries(Object.entries(BOARD_SHAPES)
  .map(([b, shape]) => [b, shape.cells.filter(([, kind]) => kind === "stat").length]));
/** 盤の方眼の広さ（描画用） */
export const GRID = { w: 6, h: 8 }; // x は −w〜w、y は −h〜0（紋は下の端）

// ---------------------------------------------------------------- 言葉（3.2〜3.5）

/**
 * ✦のマス（2026-10-30 オーナー「9段とか10段みたいな概念は無くす」SBD63）: 段に付いていた「できること」を、決まったマスに移した。
 * そのマスを灯すと開く。どのマスかは BOARD_SHAPES の5つ目。効き目は growth-effects.js と各制作工程へ接続。通常公開前は GROWTH_BOARD の裏。
 */
export const FEATURES = {
  stage: { board: "body", name: "審査員の第一印象", short: "大会の第一印象が良くなる", bonus: 0.3, text: "大会で審査員の第一印象が良くなる（人柄の伸びとは別に効く）" },
  omen: { board: "sense", name: "事故の予兆", short: "事故の予兆が見える", text: "事故の予兆（焦げ・熱すぎ・吸いすぎ）が見える" },
  steamRecovery: { board: "sense", name: "立て直し", short: "被弾した後、立て直しやすくなる", bonus: 0.3, text: "蒸らしで被弾した後、立て直すまでの猶予が延びる" },
  mental: { board: "sense", name: "弾消しで回復", short: "弾を消すとメンタルも回復", text: "蒸らしで弾を消すと、メンタルも少し回復する" },
  insurance: { board: "sense", name: "一度だけの保険", short: "大会で一度だけ大失敗を防ぐ", text: "大会の一台で一度だけ、大失敗を防ぐ" },
  pairing: { board: "wisdom", name: "配合の相性", short: "配合の相性ヒントが出る", text: "配合の相性ヒントが出る" },
  golden: { board: "wisdom", name: "黄金比のヒント", short: "黄金比のヒントが出る", text: "黄金比まで何を足せばいいか分かる" },
};
/**
 * 重ねても増えない効き目（#1801 U2）。効く側が「どれか1つあれば効く」で判定するので、by を持っていると node を足しても上積みが無い。
 * 右のパネルで灯す前に知らせるだけで、数字・火種は変えない。node・by はマスの id か ✦の名前（FEATURES のキー）。
 * only は重なる場面（無ければ全部重なる）。効く側の判定を変えたら、ここも直す。
 * - 蒸らしのメンタル回復（craft/steam.js の refreshEffect）: ✦「弾消しで回復」はすべての蒸らし、K13「声援」は大会の蒸らしだけ。
 *   ✦があれば K13 は全部重なる。K13 だけの時に✦を足すと、大会以外の蒸らしでは新しく効く（大会の分だけ重なる）。
 */
export const OVERLAPS = [
  { node: "K13", by: "mental" },
  { node: "mental", by: "K13", only: "大会の蒸らし" },
];
/**
 * 普通のマス（火種で灯す能力のマス）の恩恵（2026-10-30 オーナー「少しでも恩恵はつけたい。毎回違うのでなくてもいい」SBD59）。
 * どの恩恵かはマスごと（BOARD_SHAPES の4つ目）。強さは帯で決まる（SBD62「遠くをとりに行くやつはリターンを合わせたい」）:
 * 近く×2・中ほど×2・関門の先×3（SBD111）。text の {n} に帯の倍率が掛かる。表示と実効値は同じ集計を使う（growth-effects.js）。
 */
/**
 * 要のマス（2026-10-31 SBD73）: 能力のマスの中の目的地。その道の恩恵の名前つきの強化版。火種1・総量は変えない。
 * 数字は仮（効き目は C5 で決める）。bonus は帯の倍率にさらに掛ける倍率。
 */
export const NOTABLES = {
  friendly: { board: "body", name: "人懐こい", text: "交流した時の好感度が少し上がりやすい（初対面の固定分は除く）", bonus: 2 },
  spotlight: { board: "body", name: "舞台映え", text: "人柄の恩恵（好感度の伸び）が同じ帯の通常マスの2倍になる", bonus: 2 },
  ironsleep: { board: "body", name: "不眠の体", text: "寝た時の体力の回復が増える", bonus: 2 },
  fire_eye: { board: "sense", name: "火の目", text: "蒸らしで雑念に当たりにくくなる", bonus: 2 },
  smoke_breath: { board: "sense", name: "煙の呼吸", text: "リフレッシュの範囲が一回り広い", bonus: 2 },
  hairbreadth: { board: "sense", name: "紙一重", text: "リフレッシュで広い範囲の雑念を消せる", bonus: 2 },
  leaf_eye: { board: "wisdom", name: "葉の目利き", text: "吸いすぎた時の葉の傷みが小さくなる", bonus: 2 },
  golden_tongue: { board: "wisdom", name: "黄金の舌", text: "舌の恩恵（フレーバー熟練度の伸び）が同じ帯の通常マスの2倍になる", bonus: 2 },
  long_coal: { board: "wisdom", name: "長持ちの炭", text: "炭の熱が長く持つ", bonus: 2 },
};
/**
 * 帯の倍率。近くの帯は 2026-11-11 に ×1 → ×2（オーナーが推奨を採用。SBD111）: 第1章で灯せる9マスの1つ1つ（人柄＋1%・眠り＋2% など）が
 * 遊んでいて分からず、第1章の火種を使い切っても大会の優勝率が ±0〜＋1.6ポイントだった。×2 で最大＋3.2ポイント（上限の＋8以内）。
 */
export const PERK_TIERS = [null, { mult: 2, name: "近く" }, { mult: 2.5, name: "中ほど" }, { mult: 3, name: "色のマスの先" }];
/**
 * 色の台座（もとの関門。2026-10-31 オーナー「章のロックに加えて、色の火種しか使えない所も作って欲しい。色火種をはめると進めて、その能力もゲットできる」SBD89）。
 * 色の火（紅火・蒼火・翠火）を1つはめると先へ進めて、その台座の能力が手に入る。台座1つ＝台座の先のマスの約1.3倍。
 * どの台座の能力かは BOARD_SHAPES の台座のマスの4つ目（各盤の4つの能力を1つずつ）
 */
export const GATE_TIER = { mult: 4, name: "色のマス" };
/**
 * 2026-12-04 オーナー「恩恵が小さすぎて分かりずらい…少し大きくしたり　バラエティ豊かにしてもいい」（SBD160）:
 * - 1マスで体感しにくかった恩恵の基準を上げた（体力4→5・眠り2→3・人柄1→2・華0.3→0.4・火加減2→3・吸い3→4・かわし1→2・呼吸6→8・
 *   段取り2→3・葉1→2・舌1→2・炭の持ち1→2）。店番の3つは店番の釣り合いで決めた数なので据え置き。
 * - 暮らしに効く分かりやすい恩恵を2つ足した: 理論盤の「学び」（もらう経験値が増える）、感覚盤の「勘」（スロットで揃った時の経験値が増える）。
 *   どちらも各盤3マス（近く・中ほど・台座の先に1つずつ）。重なっていた炭の持ち・葉・呼吸・かわしのマスから付け替えた。
 * - 極み（その盤を全部灯した最後の1マス）は「基礎」を、その盤の恩恵をまとめて伸ばす大きなご褒美にした。
 * - 言い回しは、ゲームの言葉（当たり判定・ダメージ）を、何が起きるかの言葉に寄せた。
 */
// 能力の説明文は「何がどう良くなるか」を、実際の効き目と食い違わない言い方で書く（2026-12-13 オーナー:
// 数字を出すこと自体はよいが、「体力が上がる」「活動時間が長くなる」のような実際の効果と合わない表現は直す）。
// 効果量は value が正で、boardPerks（core/growth-effects.js）が合計する。
export const SQUARE_PERKS = {
  body: {
    base: { glyph: "基", name: "基礎", value: 5, text: "体力の上限が増え、眠りで体力が戻りやすくなり、好感度が上がりやすくなる" },
    perks: {
      stamina: { glyph: "体", name: "体力", value: 6, text: "体力の上限が増える", short: "体力の上限が増える" },
      sleep: { glyph: "眠", name: "眠り", value: 3, text: "眠ったときの体力の戻りが増える", short: "眠ると体力の戻りが増える" },
      charm: { glyph: "人", name: "人柄", value: 2, text: "好感度が上がりやすくなる", short: "好感度が上がりやすい" },
      stage: { glyph: "華", name: "華", value: 0.4, text: "大会で、審査員の第一印象が良くなる。華を重ねると伸びは緩やかになる", short: "大会の第一印象が良くなる" },
      floorRare: { glyph: "客", name: "常連の顔つなぎ", value: 1, text: "店番で、レアな客が来やすくなる", short: "店番でレアな客が来やすい" },
    },
  },
  sense: {
    base: { glyph: "基", name: "基礎", value: 2, text: "蒸らしで雑念に当たりにくくなり、熱の当て方がうまくなり、スロットの経験値が増える" },
    perks: {
      heat: { glyph: "火", name: "火加減", value: 3, text: "炭焼き・熱管理で、ちょうどいい熱に当てやすくなる", short: "ちょうどいい熱に当てやすい" },
      pull: { glyph: "吸", name: "吸い", value: 4, text: "吸い出しで、ちょうどいい強さに当てやすくなる", short: "ちょうどいい強さに当てやすい" },
      dodge: { glyph: "避", name: "かわし", value: 2, text: "蒸らしで、雑念に当たりにくくなる", short: "蒸らしで雑念に当たりにくい" },
      breath: { glyph: "息", name: "呼吸", value: 8, text: "リフレッシュで消せる範囲が広がる", short: "リフレッシュの範囲が広がる" },
      luck: { glyph: "勘", name: "勘", value: 14, text: "パッキースロットで揃った時の経験値が増える。近くのマスの効果を超えた分は半分だけ加算", short: "スロットの経験値が増える" },
      floorTop: { glyph: "替", name: "替えどき", value: 2, text: "店番で、トップ替えを頼まれやすくなる", short: "店番でトップ替えを頼まれやすい" },
    },
  },
  wisdom: {
    base: { glyph: "基", name: "基礎", value: 2, text: "作りのゲージがゆっくりになり、葉が傷みにくくなり、もらえる経験値が増える" },
    perks: {
      gauge: { glyph: "段", name: "段取り", value: 3, text: "作りのゲージがゆっくりになる", short: "作りのゲージがゆっくり" },
      leaf: { glyph: "葉", name: "葉", value: 2, text: "吸いすぎても、葉が傷みにくくなる", short: "吸いすぎても葉が傷みにくい" },
      tongue: { glyph: "舌", name: "舌", value: 2, text: "フレーバーの熟練度が伸びやすくなる", short: "熟練度が伸びやすい" },
      coal: { glyph: "炭", name: "炭の持ち", value: 2, text: "炭の熱が長く持つ", short: "炭の熱が長持ちする" },
      exp: { glyph: "学", name: "学び", value: 4, text: "もらえる経験値が増える。近くのマスの効果を超えた分は半分だけ加算", short: "もらえる経験値が増える" },
      floorMatch: { glyph: "注", name: "注文の読み", value: 2, text: "店番で、注文に合う一台を引き寄せやすくなる", short: "店番で注文に合う一台を引き寄せやすい" },
    },
  },
};

/** 店番の恩恵と、絵の無い恩恵（学び・勘。SBD160）には同じ場面を表す既存のスキル絵を使う。 */
const FLOOR_PERK_ICONS = { floorRare: "skill_K19", floorTop: "skill_K11", floorMatch: "skill_K02", exp: "skill_K24", luck: "skill_K26" };
export const perkIcon = (key) => FLOOR_PERK_ICONS[key] ?? `perk_${key}`;

/** 効く場面（盤の札・右のパネル） */
export const BOARD_WHERE = {
  body: "普段の体力・好感度の上がりやすさ・大会の加点（第一印象）・店番のレア客と歩合",
  sense: "ジャスト帯・事故の予兆と保険・蒸らし（雑念・リフレッシュ・メンタル回復）・スロットの経験値・店番のトップ替えとフィーバー",
  wisdom: "作りのゲージ・葉の体力・熟練度の伸び・もらえる経験値・事前に見えるもの（配合・黄金比・炭の気配）・店番の注文読みとリロード",
};

// ---------------------------------------------------------------- スキル29（2.5。v16 で店番のスキル K28〜K30 を足した）。才能8つ・感覚と理論9つ（近く 4・中ほど 2・関門の先 5と7。v15 で火種2のユニークなスキルを各盤1つ足した。SBD154）・火種の合計は 才能36・感覚38・理論38・第1章は各2つ（2026-10-30 オーナー「バランスをとって」SBD60）。
// cell は要所の座標、ring はその章までに届けたい章。要所の章（BOARD_SHAPES）がこれ以下であることを読み込み時に確かめる。

// short は縦の盤の札に出す一行（全角21字まで。2026-12-11 オーナー「ますの説明をもっと簡潔に」SBD166）。全文の text は札の「詳しく」で読む。
export const SKILLS = [
  // 才能（体力・人付き合い・大会の粘り）
  { id: "K03", cell: "2,-1", board: "body", ring: 1, cost: 4, glyph: "寝", name: "早寝早起き", scene: "日常", short: "眠った時の体力の戻りが増える", text: "ふつうに眠ったときの体力の戻りが増える" },
  { id: "K04", cell: "-2,-1", board: "body", ring: 1, cost: 4, glyph: "交", name: "人見知りしない", scene: "日常", short: "はじめての相手・場所で経験値が増える", text: "はじめての相手・場所・場面の経験値が増える" },
  { id: "K07", cell: "-4,-1", board: "body", ring: 2, cost: 5, glyph: "読", name: "空気を読む", scene: "会話", short: "仲が深まる返事に煙の印が出る", text: "仲が深まる選択肢に小さな煙の印が出る（告白や大事な場面では出ない）" },
  { id: "K08", cell: "4,-1", board: "body", ring: 3, cost: 5, glyph: "結", name: "疲れ知らず", scene: "熱管理・吸い出し", short: "吸いすぎ・熱すぎで疲れにくい", text: "吸いすぎ・熱すぎの疲れがたまりにくい" },
  { id: "K12", cell: "-3,-4", board: "body", ring: 4, cost: 6, glyph: "胆", name: "大一番の胆力", scene: "大会", short: "大会の一台だけ、体調を1段良く扱う", text: "大会本番の一台だけ、体調を1段良く扱う" },
  { id: "K13", cell: "0,-7", board: "body", ring: 4, cost: 6, glyph: "援", name: "声援", scene: "大会の蒸らし", short: "大会でリフレッシュするとメンタル回復", text: "大会の蒸らしでリフレッシュを使うと、メンタルが1段回復する" },
  // 感覚（守り・直感・技。上振れ）
  { id: "K15", cell: "-3,-1", board: "sense", ring: 1, cost: 4, glyph: "会", name: "会心の一服", scene: "炭焼き・吸い出し", short: "ジャストの真ん中で「会心」、点が上振れ", text: "ジャスト帯のど真ん中で取ると「会心」。その工程の点が少し上振れする" },
  { id: "K06", cell: "2,-1", board: "sense", ring: 1, cost: 4, glyph: "波", name: "二枚目のリフレッシュ", scene: "蒸らし", short: "蒸らしのリフレッシュが1回増える", text: "蒸らしのリフレッシュが1回増える（最後の1回は範囲が半分）" },
  { id: "K10", cell: "5,-1", board: "sense", ring: 3, cost: 5, glyph: "目", name: "審査員の目", scene: "大会", short: "大会で審査員の受け止めが分かる", text: "大会の工程ごとに、審査員の受け止めが肌で分かる" },
  { id: "K16", cell: "-2,-4", board: "sense", ring: 3, cost: 5, glyph: "勢", name: "勝負勘", scene: "大会", short: "大会で会心・ジャストの次の工程が上振れ", text: "大会で前の工程が会心・ジャストだと、次の工程の点が少し上振れする" },
  { id: "K11", cell: "4,-3", board: "sense", ring: 4, cost: 6, glyph: "火", name: "火の番", scene: "熱管理", short: "熱管理で替える炭が1段よく焼けている", text: "熱管理で炭を替えるとき、トングで持ってくる焼き炭が1段よく焼けている" },
  { id: "K14", cell: "5,-7", board: "sense", ring: 4, cost: 6, glyph: "炭", name: "炭の声", scene: "蒸らし", short: "蒸らし予測で読める揺らぎが増える", text: "蒸らし予測で読める揺らぎが増える" },
  // 理論（知識・熟練度・作りの選択肢）
  { id: "K01", cell: "3,1", board: "wisdom", ring: 1, cost: 4, glyph: "段", name: "段取り八分", scene: "穴あけ", short: "穴あけの制限時間が少し延びる", text: "穴あけの制限時間が少し延びる" },
  { id: "K02", cell: "-4,1", board: "wisdom", ring: 2, cost: 5, glyph: "香", name: "香りの記憶", scene: "配合", short: "前回やレシピ帳の配合を呼び出せる", text: "前回の配合やレシピ帳の配合を1回で呼び出せる（黄金比の答えは出ない）" },
  { id: "K05", cell: "3,-1", board: "wisdom", ring: 3, cost: 5, glyph: "空", name: "空模様", scene: "日常", short: "明日の天気が分かる", text: "地図と朝の画面で明日の天気が分かる" },
  { id: "K17", cell: "-3,-4", board: "wisdom", ring: 3, cost: 6, glyph: "葉", name: "葉の持ち", scene: "吸い出し・調整", short: "吸いすぎで葉が傷みにくい", text: "吸いすぎでの葉の傷みが減る（葉の体力が伸びる）" },
  { id: "K09", cell: "2,-7", board: "wisdom", ring: 4, cost: 6, glyph: "舌", name: "熟練の舌", scene: "制作全般", short: "フレーバーの熟練度が早く育つ", text: "フレーバーの熟練度が早く育つ" },
  { id: "K18", cell: "-3,1", board: "wisdom", ring: 1, cost: 4, glyph: "密", name: "デンスパック", scene: "パッキング", short: "デンスパックの蒸らし方を確かめられる", text: "詰め方の「？」でデンスパックの蒸らし方を確認できる" },
  // 中ほどの「たまに面白い」スキル（2026-10-30 オーナー「授業以外でも中間でたまに面白い取りたいってなるスキルを入れたい」SBD66）。火種2・関門なし
  { id: "K19", cell: "3,-1", board: "body", ring: 3, cost: 2, glyph: "顔", name: "顔が広い", scene: "日常", short: "街で知り合いにばったり会いやすい", text: "街を歩くと、知り合いにばったり会いやすくなる（偶然の会話が増える）" },
  { id: "K21", cell: "0,-4", board: "sense", ring: 2, cost: 2, glyph: "輪", name: "スモークリング", scene: "吸い出し", short: "ジャストで煙の輪が出て、受けが良くなる", text: "吸い出しをジャストで取ると煙の輪が出て、審査員の受けが少し良くなる" },
  { id: "K22", cell: "2,-4", board: "sense", ring: 3, cost: 2, glyph: "残", name: "残り香", scene: "蒸らし", short: "雑念を3つ続けて消すと周りが遅くなる", text: "蒸らしで雑念を3つ続けて消すと、少しのあいだ周りの雑念がゆっくりになる" },
  { id: "K23", cell: "-1,-4", board: "wisdom", ring: 2, cost: 2, glyph: "利", name: "目利き", scene: "買い物", short: "葉の掘り出し物が並び、少し安く買える", text: "葉を買う時に掘り出し物が並び、少し安く買える" },
  { id: "K24", cell: "1,-4", board: "wisdom", ring: 2, cost: 2, glyph: "記", name: "メモ魔", scene: "制作全般", short: "配合と点がレシピ帳に残る", text: "作った一台の配合と点がレシピ帳に残り、前回との差が分かる" },
  // ユニークなスキル（2026-11-20 オーナー「シーシャくじの運が上がるとかユニークなの入れてもいいかも」「バイト…それ関連のマスとかも」
  // 「マスを足していい　推奨で進めて」SBD154）。盤ごとに1つ、紋の上の道の脇（v14 で授業が動いて空いた所）。第2章から。火種2。
  { id: "K25", cell: "-1,-2", board: "body", ring: 2, cost: 2, glyph: "聞", name: "聞き上手", scene: "日常", short: "いつもの会話でも好感度が少し多く入る", text: "店に通った時のいつもの会話でも、好感度が少し多く入る" },
  { id: "K26", cell: "1,-2", board: "sense", ring: 2, cost: 2, glyph: "運", name: "くじ運", scene: "シーシャくじ", short: "新しい箱でS賞・A賞が前半に出やすい", text: "新しい箱を作るとき、後半のS賞・A賞は1玉ごとに20%の確率で前半に移る" },
  { id: "K27", cell: "1,-2", board: "wisdom", ring: 2, cost: 2, glyph: "働", name: "仕事が早い", scene: "店番", short: "店番のリロードが速くなる", text: "店番のリロードが速くなる（2秒→1秒）" },
  // 店番のスキル（v16・2026-11-27 オーナー「盤に店番で活きるスキルを追加…シャッフルスピードとかレア客とかフィーバー周り…
  // シャッフルした時のフロアにあったアイデアが出るかの質」・#4252「歩合率は盤で上がる」SBD157）。各盤1つ、中ほどの道の脇（第2章から・関門なし・火種2）。
  // K27 は SBD150 の予定どおり店番の数字（待ち時間＝シャッフル）へつなぎ直した。総量を保つため、火種7の強いスキルを6にした。
  { id: "K28", cell: "1,-2", board: "body", ring: 2, cost: 2, glyph: "売", name: "売り上手", scene: "店番", short: "店番の歩合が上がる（10%→13%）", text: "店番の歩合が上がる（売上の10%→13%）" },
  { id: "K29", cell: "3,-2", board: "sense", ring: 2, cost: 2, glyph: "乗", name: "波に乗る", scene: "店番", short: "店番のフィーバーが3卓まで広がる", text: "店番のフィーバーが、くつろいでいる卓の3つまで広がる（ふだんは2つ）" },
  { id: "K30", cell: "1,-3", board: "wisdom", ring: 2, cost: 2, glyph: "卓", name: "フロアを読む", scene: "店番", short: "店番で、ほかの卓にも合う一台が出やすい", text: "店番のリロードが、注文を待つほかの卓（おかわりも）の気分にも合う一台を引き寄せる" },
];

// ---------------------------------------------------------------- 授業22（2.6。第4章以降の2人を SBD91 で追加）。火種いらず。会っていて♥の条件を満たし、道が届けば開く（段の条件は SBD63 でなくした）
// 2026-10-30 オーナー: 授業はその人のタイプ（属性）の盤に入る。灯すと「相談できる」になり、次にその人に会った時に
// はじめが相談して話を聞く場面（scene）を見て習得する。章（ring）はその人に会える章。

/** reward: skill（新しい操作）／special（その人らしい強い効き目） */
// 2026-11-01 オーナー指示: 差し入れスキルは廃止。保存済みのID・位置・支払を保って通常マスへ。
// worth は恩恵の倍率。火種2のマスなので恩恵も2マス分（2026-11-11 SBD112。火種1の通常マスと同じ＋2%で、半分の効率だった）
export const STAT_UPGRADES = [
  { id:"K20", cell:"-3,-1", board:"body", ring:2, cost:2, perk:"charm", worth:2 },
];

/** 盤ごとの、火種で灯すマスのID（能力のマス・関門・スキル・能力の強化。授業は含まない）。core/growth.js の盤が埋まったかの判定と、
 *  アワード「心得を灯しきる」（core/awards.js）が読む。 */
export const BOARD_NODE_IDS = Object.freeze(Object.fromEntries(BOARD_KEYS.map((b) => [b, Object.freeze([
  ...Array.from({ length: STAT_SQUARES[b] }, (_, i) => `${BOARD_PREFIX[b]}${i + 1}`),
  ...Array.from({ length: BOARD_SHAPES[b].cells.filter(([, kind]) => kind === "gate").length }, (_, i) => `${BOARD_PREFIX[b]}G${i + 1}`),
  ...[...SKILLS, ...STAT_UPGRADES].filter((x) => x.board === b).map((x) => x.id),
])])));

/** 人のマス（旧「授業」）は火種1で灯し、灯したその場で身につく。相談の会話は無い（2026-12-04 オーナー
 * 「授業って言葉も使わずその人とあって好感度マックスになればそこを灯して獲得できる感じで（白で）」SBD163） */
export const LESSON_COST = 1;
export const LESSONS = [
  { id: "M-B1", cell: "-1,-1", board: "body", who: "minto", need: 5, sig: true, reward: "skill", name: "呼び込み上手",
    hint: "みんとと仲良くなると、お客さんの呼び方を教えてもらえそう",
    short: "バイトの売上ボーナスが増える", text: "バイトで、店からの売上ボーナスが増える", scene: "lesson_minto_calling" },
  { id: "M-S1", cell: "-1,-1", board: "sense", who: "sumi", need: 0, reward: "skill", name: "蒸らしアタック",
    hint: "盤の道が届いたら、スミさんが蒸らしの技を教えてくれる",
    short: "蒸らしで雑念の結晶を斬れる", text: "蒸らしで雑念の結晶を斬れる", scene: "ch1_sumi_attack", unlocks: ["_sumi_attack_learned"] },
  { id: "M-S2", cell: "2,-2", board: "sense", who: "adam", need: 0, rival: true, sig: true, reward: "skill", name: "単体の美学",
    hint: "アダムと1対1で勝つと、一つの葉で勝負するやり方を教えてもらえそう",
    short: "葉1種だけの「単体で勝負」を選べる", text: "葉1種だけで作る「単体で勝負」を選べる。その葉の熟練度の高さが深みとして評価される", scene: "lesson_adam_single" },
  { id: "M-S3", cell: "-2,-1", board: "sense", who: "tsumugi", need: 5, sig: true, reward: "special", name: "安心できる色",
    hint: "つむぎと仲良くなると、落ち着ける色を教えてもらえそう",
    short: "夜の花の葉で翌朝の体力回復UP", text: "夜の家シーシャで花の葉（ローズなど）を混ぜると、翌朝の体力回復が少し増える。", scene: "lesson_tsumugi_lavender" }, // 場面IDは旧セーブのため維持（TSG40）
  { id: "M-W1", cell: "-1,-2", board: "wisdom", who: "sumi", need: 0, reward: "skill", name: "キューブ炭",
    hint: "盤の道が届いたら、スミさんが炭の技を教えてくれる",
    short: "キューブ炭を選べる", text: "キューブ炭を選べる", scene: "ch1_sumi_cube_coals", unlocks: ["_coal_cube_learned"] },
  // 穴あけの「外周24穴」（craft/holes_templates.js）もこの授業で開く（#2020 H。炭を縁に回す置き方と、外周に穴を回す配置を一緒に教わる）。
  // 習得済みの旧セーブは syncLessonFlags が読み込み時にフラグを立てる。
  { id: "M-W2", cell: "-3,-1", board: "wisdom", who: "sumi", need: 0, ring: 2, reward: "skill", name: "炭の四つ置き",
    hint: "盤の道が届いたら、スミさんが炭と穴の置き方の奥を教えてくれる",
    short: "炭の四つ置き・外周24穴を選べる", text: "同じ炭を四つ使える。穴あけで「外周24穴」も選べる",
    unlocks: ["_coal_four_unlocked", "_hole_outer24_unlocked"], scene: "lesson_sumi_four" },
  { id: "M-W3", cell: "4,1", board: "wisdom", who: "naru", need: 5, sig: true, reward: "skill", name: "焼き際の見極め",
    hint: "なると仲良くなると、提供する頃合いを話してくれそう",
    short: "琥珀の印で提供すると総合評価が上がる", text: "温度計の琥珀の印に合わせて提供すると、焼き際を見極めた一台として総合評価が少し上がる。味の種類は問わない", scene: "lesson_naru_watch" },
  { id: "M-W6", cell: "-3,-2", board: "sense", who: "sumi", need: 0, ring: 2, reward: "special", name: "カルダモンの一つまみ",
    hint: "盤の道が届いたら、スミさんが隠し味の使い方を教えてくれる",
    short: "カルダモンを2割以内で足すと配合に加点", text: "カルダモンを全体の2割以内で加えると、配合の点が上がる", scene: "lesson_sumi_cardamom" },
  { id: "M-B2", cell: "-6,-1", board: "body", who: "kuraudo", need: 0, rival: true, ring: 2, sig: true, reward: "special", name: "花を重ねる",
    hint: "クラウドと1対1で勝つと、香りの重ね方を教えてもらえそう",
    short: "花の葉を重ねると香りの層が立つ", text: "花の葉を2種以上重ねると香りの層ができ、調整のたびに次の層が立つ", scene: "lesson_kuraudo_layers" },
  { id: "M-S4", cell: "6,-1", board: "sense", who: "ageha", need: 0, rival: true, ring: 2, sig: true, reward: "skill", name: "ズボーって",
    hint: "あげはと1対1で勝つと、感覚の吸い方を教えてもらえそう",
    short: "吸い出しに「ズボー」が加わる", text: "吸い出しに「ズボー（同じ長さで吸う一回）」が加わる。一回ずつ刻んで温度を立て直せる", scene: "lesson_ageha_zuboo" },
  { id: "M-W4", cell: "-5,-1", board: "wisdom", who: "kumicho", need: 0, rival: true, ring: 2, sig: true, reward: "skill", name: "0分立ち上げ",
    hint: "組長と1対1で勝つと、蒸らさない立ち上げ方を教えてもらえそう",
    short: "蒸らしを00:00で始められる", text: "蒸らしを 00:00 で始められる。低温から吸いながら熱を立ち上げる", scene: "lesson_kumicho_zero" },
  { id: "M-B3", cell: "6,-1", board: "body", who: "ayatori", need: 0, rival: true, ring: 3, sig: true, reward: "special", name: "煙幕",
    hint: "洞吹と1対1で勝つと、店の名前の由来を教えてもらえそう",
    // 2026-12-18 オーナー「ホラ吹きはBで入れよう」（AYS01）。前の「白紙の味カード」（味の名前を伏せるボタン）から替えた。
    // 授業の台本の id は保存・既読の互換のため lesson_ayatori_blank のまま。
    short: "大会でいちばん低い工程が目立たなくなる", text: "大会の一台で、いちばん点の低かった工程が目立たなくなる。その工程の点を、ほかの工程の平均へ半分だけ近づけて総合を出す（最大+4）", scene: "lesson_ayatori_blank" },
  { id: "M-S5", cell: "6,-3", board: "sense", who: "steve", need: 0, rival: true, ring: 3, sig: true, reward: "special", name: "ピザとシーシャの夜",
    hint: "スティーブと1対1で勝つと、みんなで集まる夜に誘ってもらえそう",
    short: "仲間を誘う夜で好感度がまとめて上がる", text: "仲間を誘って「ピザとシーシャの夜」を開ける。誘った人の好感度がまとめて上がる（同じ人は続けて呼べない）", scene: "lesson_steve_pizza" },
  { id: "M-W5", cell: "-5,-6", board: "wisdom", who: "volk", need: 0, rival: true, ring: 3, sig: true, reward: "special", name: "Точность",
    hint: "ヴォルクと1対1で勝つと、どんな日も同じ熱にするやり方を教えてもらえそう",
    short: "天気で熱が狂いにくくなる", text: "雨・湿気・気温による温まり方の違いを読み切り、天気で熱が狂いにくくなる", scene: "lesson_volk_precision" },
  // 追加の6人（2026-10-30 オーナーが推しの案を全部採用。SBD57）。会って相談する場面は growth_lessons.json（SBD70）
  // ひよりの授業は斧投げを明かした後（_hiyori_real_self_known）だけ分かる（2026-10-31 オーナー「斧投げ明かした後で」SBD71）
  { id: "M-S6", cell: "3,-1", board: "sense", who: "rio", need: 5, ring: 1, sig: true, reward: "special", name: "ブルーベリーに帰る",
    hint: "凛想と仲良くなると、迷った時に帰る葉を教えてもらえそう",
    short: "ブルーベリー2割以上で配合に加点", text: "配合にブルーベリーを2割以上入れると、配合の点が上がる", scene: "lesson_rio_blueberry" },
  { id: "M-B4", cell: "1,-1", board: "body", who: "hiyori", need: 5, ring: 1, sig: true, revealFlag: "_hiyori_real_self_known", reward: "special", name: "ラーメンと斧で元気",
    hint: "ひよりと仲良くなると、元気でいるコツを教えてもらえそう",
    short: "最大体力が大きく増える", text: "最大体力が大きく増える", scene: "lesson_hiyori_genki" },
  { id: "M-W7", cell: "5,-1", board: "wisdom", who: "samechan", need: 5, ring: 2, sig: true, reward: "skill", name: "シャークアタック",
    hint: "サメちゃんと仲良くなると、アタックの強い使い方を教えてもらえそう",
    short: "アタックがサメの噛みつきになる", text: "蒸らしのアタックがサメの噛みつきになる。左右にも広がり、コンボ3ごとに大きく噛みついて周りの雑念をまとめて消す（蒸らしアタックが要る）", scene: "lesson_samechan_shark" },
  { id: "M-B5", cell: "-5,-4", board: "body", who: "mashiro", need: 5, ring: 3, sig: true, reward: "special", name: "ブラックティーを一割",
    hint: "ましろと仲良くなると、紅茶の香りの添え方を教えてもらえそう",
    short: "ブラックティー1〜2割で配合に加点", text: "配合にブラックティーを1〜2割入れると、配合の点が上がる", scene: "lesson_mashiro_blacktea" },
  { id: "M-W8", cell: "4,-7", board: "wisdom", who: "sheikh", need: 0, rival: true, ring: 4, sig: true, reward: "special", name: "グレープの王道", revealFlag: "_ch4_sheikh_revealed",
    hint: "あの人と1対1で勝つと、王道の一台の作り方を教えてもらえそう",
    short: "グレープ主体の一台の評価が一段良くなる", text: "グレープ系統が単独で最多の一台は、最後の総合評価の受け止めが一段良くなる", scene: "lesson_sheikh_grape" },
  { id: "M-B6", cell: "3,-6", board: "body", who: "da_silva", need: 5, ring: 4, sig: true, reward: "skill", name: "フェスタの煙",
    hint: "太陽と仲良くなると、場をひっくり返す煙の出し方を教えてもらえそう",
    short: "リフレッシュが画面全体の雑念を消す", text: "1台に1回、蒸らしのリフレッシュが画面全体に広がり、すべての雑念を消す", scene: "lesson_da_silva_festa" },
  // 第4章以降の人（2026-11-02 オーナーが推奨案を採用。SBD91）。♥の条件はなく、会っていて章が来れば分かる。
  // 王煙楼は前夜祭（またはドバイの日常の龍々水煙館の店。DBS05）で会い、大会の結果発表の後に会場で相談する（授業の台詞が
  // 大会後の会場の場面なので、店では相談しない）。博士は第5章で分かり、勝負のあとの会場で相談する。SHISHA-9000 は授業なし（ボスのまま）
  { id: "M-S7", cell: "3,-7", board: "sense", who: "master_hookah", need: 0, rival: true, ring: 4, reward: "skill", name: "龍の煙",
    hint: "王煙楼と1対1で勝つと、龍の煙の出し方を教えてもらえそう",
    short: "吸い出し2回以内で提供すると煙が龍になる", text: "吸い出しを2回以内に収めて提供すると、煙が龍になり、総合評価が少し上がる。スモークリングも習得していると、蒸らしで雑念に当たっても心が乱れない", scene: "lesson_master_hookah_dragon" },
  { id: "M-W9", cell: "3,-7", board: "wisdom", who: "dr_charcoal", need: 0, rival: true, ring: 5, reward: "skill", name: "博士の試作HMD",
    hint: "博士と1対1で勝つと、自慢の機材を見せてもらえそう",
    short: "「博士の試作HMD」を選べる", text: "HMDに「博士の試作HMD」を選べる。熱が均一に回り、熱管理のジャスト帯が広がって、炭を替えても熱がぶれにくい", scene: "lesson_dr_charcoal_hmd", grants: ["dr_kemuri_proto_hmd"] },
];
export const REWARD_JA = { skill: "スキル", special: "特殊な技" };

/** キャラのタイプ（2.7）: ♥5でくれる色つきの火種の色だけを決める */
export const CHAR_TYPE = {
  minto: "body", adam: "sense", naru: "wisdom",
  tsumugi: "sense", sumi: "wisdom", noor: "wisdom",
  rio: "sense", hiyori: "body", samechan: "wisdom", mashiro: "body", sheikh: "wisdom", da_silva: "body",
  master_hookah: "sense", // 龍々水煙館のドバイの店で♥5（DBS05）。授業 M-S7 と同じ感覚盤
  kuraudo: "body", ageha: "sense", kumicho: "wisdom",
  ayatori: "body", steve: "sense", volk: "wisdom",
};

// ---------------------------------------------------------------- 遊びのご褒美（2026-10-30 オーナー指示 SBD39・SBD40）
// 斧投げ・TRPG・DJ をやり込んで一定の水準に届いたら、色つきの火種を1つ。寝る前の精算で渡す。
// 量は小さく（オーナー: 「あげすぎ。♥5まで上げてやっと色の火種がもらえるぐらい」「ミニゲームをやりたくない人もいる」）。
// 遊ばなくても盤の進みはほとんど変わらない。色は遊びの性格で: 斧投げ＝才能、DJ＝感覚、TRPG＝理論。
export const PLAY_REWARDS = [

  { id: "axe-a", game: "axe", rank: "A", label: "斧投げで Aランク", gift: { body: 1 } },
  { id: "trpg-star3", game: "trpg", stars: 3, label: "TRPGで★3の卓", gift: { wisdom: 1 } },
  // DJ は本編のクラブSEAMから接続済み。
  { id: "dj-a", game: "dj", rank: "A", label: "DJで Aランク", gift: { sense: 1 } },
  // ラクダレース（第4章ドバイ・chapters/ch4-camel-race.js）: 初めて練習レースを走り切ったら1つ（順位は問わない。再プレイでは増えない）
  { id: "camel-finish", game: "camel", clears: 1, label: "ラクダレースを完走", gift: { sense: 1 } },
  { id: "camel-master", game: "camel", master: true, label: "ラクダレース中級認定", gift: { any: 1 } },
  // 第4章ドバイのサンドボード（chapters/ch4-desert.js が state.desert.bestRank を残す）
  { id: "desert-a", game: "desert", rank: "A", label: "サンドボードで Aランク", gift: { body: 1 } },
  { id: "axe-master", game: "axe", master: true, label: "斧投げの達人", gift: { any: 1 } },
  { id: "dj-master", game: "dj", master: true, label: "フロアのつなぎ手", gift: { any: 1 } },
  { id: "desert-master", game: "desert", master: true, label: "砂丘の乗り手", gift: { any: 1 } },
  { id: "trpg-master", game: "trpg", master: true, label: "物語の読み手", gift: { wisdom: 1 } },
  { id: "tetsuko-master", game: "tetsuko", master: true, label: "てつこの友だち", gift: { any: 1 } },
  // ミニゲームの三段階（#3779・core/play-tiers.js）: 上級を初めてクリアしたら火種1つ。各ゲーム一度だけ
  { id: "axe-hard", game: "axe", tier: "hard", label: "斧投げ 上級クリア", gift: { any: 1 } },
  { id: "camel-hard", game: "camel", tier: "hard", label: "ラクダレース 上級クリア", gift: { any: 1 } },
  { id: "desert-hard", game: "desert", tier: "hard", label: "サンドボード 上級クリア", gift: { any: 1 } },
  { id: "dj-hard", game: "dj", tier: "hard", label: "DJ 上級クリア", gift: { any: 1 } },
  // 雲窯のろくろ（第3章東京・daily/rokuro-workshop.js）: 上級で評価B以上の器を初めて窯に入れたら火種1つ（2026-12-02 オーナー「上級まであってクリアで火種」）
  { id: "rokuro-hard", game: "rokuro", tier: "hard", label: "ろくろ 上級クリア", gift: { any: 1 } },
  // てつこは段を持たない。来訪をまたいで溜まる、なかよし（flags._tetsuko_time.affection。肉球5つ＝100）が
  // 肉球3つ（60）で色つきの火種1つ（2026-11-27 追加。機嫌を読む遊びなので感覚）、肉球5つ（満タン）で火種1つ（#3779）
  { id: "tetsuko-bond", game: "tetsuko", affection: 60, label: "てつこと なかよし 肉球3つ", gift: { sense: 1 } },
  { id: "tetsuko-heart", game: "tetsuko", affection: true, label: "てつこと なかよし 肉球5つ", gift: { any: 1 } },
  // TRPG は三段階にしない。サイが立ちはだかる最後の本（data/trpg_catalog.json の finale）を初めてクリアしたら火種1つ（#3779）
  { id: "trpg-finale", game: "trpg", scenario: "mist-kingdom", label: "TRPG 最後の本をクリア", gift: { any: 1 } },
];
/** くじのラストワン賞（中身はシークレット）。全周回で最初に通常の箱を引き切ったときだけ色つきの火種1つ。
 * 第5章の限定台くじ（core/rules.js の KUJI_LIMITED_GRADES・KJ05）は付けない（#2455） */
export const KUJI_LAST_ONE_GIFT = 1;



