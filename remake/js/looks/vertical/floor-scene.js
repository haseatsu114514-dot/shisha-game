// 縦画面C案「煙の舞台」: 店番（tonari フロア営業）を縦へ移した試作（要望台帳 VPM02）。
// ルール・数値・客・ミックス・台詞は本編のもの（remake/js/daily/tonari-floor-model.js・tonari-floor-data.js）をそのまま呼ぶ。
// ここで作るのは縦の画面だけ: 上の画面＝店内と、その中の5つの卓のボックス／下の画面＝選んでいる卓の専用の画面（VPM17・VPM18）。
// 十字キーと丸ボタンは置かない（2026-11-27 オーナー「縦レイアウトは必ず十字ボタンや決定ボタンはいらない　その分を専用UIに」・VPM07）。
// 卓のボックスを押すと、下の画面がその卓のものに替わる（オーナー「卓をタップすると下画面がそれに応じたUIになる感じがいいかも」）:
//   上から、その卓の客と一言／店内の声かミックス案（2列。頼みを聞いている間は、4つの手に替わる）／シャッフル・フィーバー・休止。
//   注文と頼みを聞いている間は、店の時間が止まる（本編の「接客の画面」と同じ）。炭の調整・会計は、押したらその場で済む（本編と同じ）。
// 上の画面（画面の上半分ほど）は、tonari のフロアの絵（カウンターの中から見た店内。この画面に合わせて作った正方形の絵。VPM25・VPM26）。
//   席は、奥の壁に沿って3つ、手前の左右に内向きで2つ。客は、席ごとの横長のカード（顔・気分や用件の札・残り秒か満足の顔）で出す。
//   用件があるカードには「押す」の印（指の印と、聞く・整える・会計）が出て、上の画面を押せば進むと分かる（VPM26）。空いた席は、番号の小さな札だけ。
//   ほかに置くのは、残り時間・店の評判・店の売上。選んでいる席は、カードの白い枠で分かる（VPM23 のはじめの印は VPM38 で外した）。
// ── 試作だけの決まり（規則 tonari-floor-model.js は変えず、この画面が「店の差し替え」で渡す。2026-12-02 から本編の縦画面の店番の決まりでもある・#4639） ──
//   評判（VPM20・VPM27）: ◎を出すと＋2、○を出すと＋1。**店の評判として、営業をまたいで積み上がる**（ゲージは無い。数字だけ）。
//     積み上がった評判が多いほど、客が増える（25ごとに一人。3人まで）。10からは、本編の人物（レア客）が遊びに来る。
//   フィーバーは、切れるまで終了できない（VPM27）。
//   アダムのダブルアップル（VPM28。試作専用）: アダムの注文を選んでシャッフルすると、ミックス案がすべてダブルアップルになる。出した後は、もとの並びへ戻る。
//   ミックス案（VPM21）: はじめは4つ。店番スキルで6つまで開く（未解放枠は鍵の札）。本編の規則の handSize を、店の差し替えで渡す。
//   ケアの手（VPM24）: 「炭を替える」「炭を下ろす」を「温度調整」ひとつにした。「あとで」は無い。
// 開店・閉店のチャイムと、会計を待つ客の卓上ベル（VPM13）。
// 本編の進行・所持金・保存には触れない（試作として開いた時）。
// 本編の縦画面の店番（2026-12-02 #4639）も、この画面を使う: remake/js/looks/vertical/floor.js が `main`（店・seed・回数・章・遊びに来る人・心得の盤・昼夜・
//   一緒に立つ人・チュートリアル）を渡して開き、店の評判はセーブに、結果は本編の精算（floorResult）に返す。試作だけの決まりも、そのまま本編の決まりになる。
import {
  createFloorNight, createFloorTutorial, floorTick, floorAct, floorTap, floorTutorialCue, floorHint, floorResult,
  floorUrgency, floorWaitLeft, floorTendDue, floorHand, canIntroduceMix, floorShuffleLeft, floorTimeLeft, floorStage,
  floorFeverReady, floorOutlook, floorPlan, floorCallLine, floorDusk, floorBill, mixName, mixFlavorNames, mixIsSingle,
  floorFeverMax, floorFeverCost, floorRainNight, FLOOR_TICK_MS, FLOOR_ENCORE_SECONDS,
} from "../../daily/tonari-floor-model.js";
import { MIXES, WISHES, VERBS, CALLS, MOODS, TUTORIAL, PRICE, UNUSUAL_GUESTS } from "../../daily/tonari-floor-data.js";
import { floorVenue } from "../../daily/floor-venues.js";
import { careIllustration, feverTitle, venueMark } from "./floor-illustrations.js";
import { floorSmallTalk } from "../../daily/floor-small-talk.js";
import { CHAT_SPEAKERS } from "../../daily/floor-chats.js";
// 店番で発揮するスキルと能力は本編・プレビューともに growthFloorPerks の値を使う。
import { floorMixTicks, floorMixPreference, floorWinterBonus, floorVenueShuffleTime, floorFeverTargets, pickNight } from "../../daily/tonari-floor-model.js";
import { floorVenueCommissionPercent } from "../../daily/floor-venues.js";
import { NODES, NODE_BY_ID } from "../../core/growth-board-layout.js";
import { SQUARE_PERKS, perkIcon } from "../../core/growth-board-data.js";
import { MAX_LEVEL } from "../../core/rules.js";
import { growthFloorPerks } from "../../core/growth-effects.js";
import { MOB_ART, assignMobPortraits, floorGuestVisit, isFloorExtra, floorExtraImage, mobUrl, unusualMobUrl } from "../../../previews/portrait-stage/mob-art.mjs";


const WISH = Object.fromEntries(WISHES.map((w) => [w.id, w]));
const seconds = (ticks) => Math.ceil(ticks * FLOOR_TICK_MS / 1000);
const yen = (n) => `${Math.round(n).toLocaleString("ja-JP")}円`;
const quoted = (text) => (text.startsWith("（") ? text : `「${text}」`);
/** 会話の返しを言った人（はじめ・つむぎ）の名前。 */
const talker = (by) => CHAT_SPEAKERS[by] || CHAT_SPEAKERS.hajime;
// 店内の金片と看板の星。同じ営業の各フレームで作り直さない。
const sparks = (n) => Array.from({ length: n }, (_, i) => `<i style="--i:${i}"></i>`).join("");
const BAND_MS = 1850; // 一斉に看板が開いて閉じるまで。営業の残り時間には含めない。
const ARRIVAL_LABEL_TICKS = 6;
const SALES_STEP = 10000;
/** 店番専用に切り直した顔がある人物（img/ui/tonari-floor/visitors/<charId>.webp。#4989） */
const FLOOR_VISITOR_FACES = new Set(["tsumugi", "naru", "adam", "minto", "ageha", "kuraudo", "samechan", "ayatori", "yoru", "mashiro", "noor", "sheikh", "hiyori", "rio"]);

// 店ごとの見せ方（VPM26・VPM29）: 規則・客・営業の種類は本編の店（remake/js/daily/floor-venues.js の tonari / mukai / dubai）をそのまま使い、
//   ここでは縦の画面の見せ方だけを決める。art＝フロアの絵（img/floor-<art>-day.webp・-night.webp。正方形。この画面に合わせて作った絵）、
//   seats＝絵の中の5つの席（x・y＝席のカードの「下の辺のまん中」を置く所。絵の幅・高さに対する %。カードは席のソファに重ね、下の辺は座面の手前。
//     奥の壁に沿って3つ＝row 0、手前の左右に内向きで2つ＝row 1）、
//   chapter＝その店に来る章（並ぶミックスとレア客が変わる）、night＝夜だけの店（はじめから夜の絵）、visitors＝遊びに来る本編の人物（顔のアイコンがある人だけ）、boss＝精算で一言いう人の顔。
//   奥の3つは 20%・50%・80%（カードの間をあけた。VPM32）、手前の左右の2つは 24%・76%（少し内側。VPM34）。
//   絵は、この席に家具がそろうように作り直した（VPM39。奥のソファのまん中・手前の脇の卓のまん中が、席の x。空いた席の番号の丸がそこに乗る）。
//   絵を替える時は、席の表も合わせる
const VENUE_VIEW = {
  tonari: { art: "tonari", chapter: 1, night: false, boss: "sumi",
    seats: [{ x: 20, y: 41.5, row: 0 }, { x: 50, y: 41.5, row: 0 }, { x: 80, y: 41.5, row: 0 }, { x: 20, y: 74, row: 1 }, { x: 76, y: 74, row: 1 }],
    visitors: ["tsumugi", "naru", "adam"] },
  mukai: { art: "mukai", chapter: 3, night: true, boss: "mukai_master",
    seats: [{ x: 20, y: 42.5, row: 0 }, { x: 50, y: 42.5, row: 0 }, { x: 80, y: 42.5, row: 0 }, { x: 24, y: 74, row: 1 }, { x: 76, y: 74, row: 1 }],
    visitors: ["steve", "volk", "yoru"] },
  dubai: { art: "dubai", chapter: 4, night: false, boss: null,
    seats: [{ x: 20, y: 41.5, row: 0 }, { x: 50, y: 41.5, row: 0 }, { x: 80, y: 41.5, row: 0 }, { x: 24, y: 74, row: 1 }, { x: 76, y: 74, row: 1 }],
    visitors: ["naru", "da_silva", "master_hookah"] },
};
// 試作だけの客の呼び名（VPM31）: オーナー「シーシャ屋のモブでおばあちゃんいるのは変　20〜30代メインに　いてもたまに40.50」。
//   本編の tonari の「年配の方」（elder。長居する、こだわりの客）は、試作では「常連の方」と呼び、絵も30代の常連にした（mob-art.mjs）。規則はそのまま
const GUEST_NAME = { tonari: { elder: "常連の方" } };
// 店内の絵: tonari はドット背景（#4484）と同じ描き手の、この画面用の正方形の絵（remake/img/ui/tonari-floor/vertical-room-tonari-*.webp・#4639）。
//   mukai・ドバイは、試作で作った絵（previews/portrait-stage/img/floor-*.webp）。ドット背景の描き直しの時に替える（#4639 U3）
// 営業の種類（1台表示のつまみ・?shift= で選ぶ）
export const FLOOR_SHIFTS = {
  usual: { name: "いつもの昼", opts: { level: 1, kind: "usual", visitor: true } },
  first: { name: "はじめて", opts: { level: 0, kind: "first" } },
  full: { name: "満席の日", opts: { level: 6, kind: "full" } },
  skilled: { name: "店番スキルあり", opts: { level: 6, kind: "full", skills: true } },
  rain: { name: "雨の日", opts: { level: 3, kind: "rain", visitor: true } },
  mukai: { name: "東京・mukai", opts: { venue: "mukai", level: 2, kind: "usual", visitor: true } },
  dubai: { name: "ドバイ・カフェ", opts: { venue: "dubai", level: 2, kind: "usual", visitor: true } },
  tutorial: { name: "遊び方", opts: { tutorial: true } },
};
// 店番に効く盤のマスとスキル（能力のマスの恩恵 レア客・トップ替え・注文の読み と、店番のスキル4つ）。「店番スキルあり」で全部灯す
const FLOOR_PERK_KEYS = ["floorRare", "floorTop", "floorMatch"];
const FLOOR_SKILL_IDS = ["K27", "K28", "K29", "K30"];
const FLOOR_NODES = [...NODES.filter((n) => FLOOR_PERK_KEYS.includes(n.perk) && n.kind === "stat").map((n) => n.id), ...FLOOR_SKILL_IDS];
// ── 試作だけの決まり（本編の規則は変えていない） ──
const HAND_BASE = 4, HAND_MAX = 6;                // ミックス案: はじめ4つ、店番スキルで6つまで（VPM21）
const REP_GAIN = { best: 2, good: 1, fair: 1 };             // 評判: ◎＝＋2、○＝＋1、△＝＋1（△でも代わりとして満足は得られる。VPM20）
const REP_FAV = 3;                               // 本編の人物の推しフレーバーの一台を、たまたま出せた時の上乗せ（2026-12-08 オーナー「評判にボーナスが付く」・#5048）
const REP_RAIN = 1;                              // 雨の営業の◎の上乗せ（◎＝＋3。2026-12-11 オーナー・RNY01）: 雨でも来てくれた常連を満足させると、評判が上がりやすい
const REP_STEP = 25, REP_RARE = 10;             // 店の評判（積み上げ。VPM27）: 25ごとに客がもう一人（取ってある人数まで）。10から、本編の人物（レア客）が来る
const REP_KEY = "portrait-stage/floor-rep";     // 試作だけの保存先（この端末のブラウザ。本編のセーブには触れない）
const REP_SAMPLE = 48;                          // 見本一覧に並べる時の、はじめの評判
const ADAM_MIX = "apple";                        // アダムのダブルアップル（VPM28）: ダブルアップル単
// 温度は「炭を替える」「炭を下ろす」をひとつにする。読上げでは操作の全文を伝える。
const CARE = Object.entries({ heat: "温度", water: "お水", teach: "吸い方", chat: "会話" })
  .map(([id, short]) => ({ id, short, label: id === "heat" ? "温度調整" : VERBS.find((v) => v.id === id).label }));

// 記号（24×24。本編 remake/js/daily/tonari-floor-art.js の GLYPHS と同じ形）
const FL_ICONS = {
  tap: '<path d="M9.500 12.500V6a1.600 1.600 0 0 1 3.200 0v5"/><path d="M12.700 10.500a1.500 1.500 0 0 1 3 0v1"/><path d="M15.700 11.500a1.400 1.400 0 0 1 2.800 0V15a6 6 0 0 1-6 6h-.800a5 5 0 0 1-4.200-2.300L4.800 14.400a1.500 1.500 0 0 1 2.500-1.700l2.200 2.800"/><path d="M6.200 5.200a5 5 0 0 1 9.800 0"/>',
  guest: '<circle cx="12" cy="8" r="3.400"/><path d="M5 20c.600-4 3.400-6 7-6s6.400 2 7 6"/>',
  order: '<path d="M6 3h9l3 3v15H6z"/><path d="M9 9h6M9 13h6M9 17h3"/>',
  cook: '<path d="M5 11h14a7 7 0 0 1-14 0z"/><path d="M9 21h6M12 18v3"/><path d="M15 3l-3 8"/>',
  thin: '<path d="M9 21c-2-3 2-4 0-7s2-4 0-7"/><path d="M16 8v9m-3-3 3 3 3-3"/>',
  harsh: '<path d="M12 3c1 4 5 5.500 5 10a5 5 0 0 1-10 0c0-2 1-3.500 2-4.500 0 2 1 3 2 3 1.500-1.500 1.500-5 1-8.500z"/>',
  glass: '<path d="M7 4h10l-1.200 15a1.500 1.500 0 0 1-1.500 1.400H9.700a1.500 1.500 0 0 1-1.500-1.400z"/><path d="M7.600 9h8.800"/>',
  ask: '<path d="M4 5h16v11H10l-4 4v-4H4z"/><path d="M10 9.200a2 2 0 1 1 3 1.700c-.700.400-1 .800-1 1.500"/><path d="M12 14.400v.100"/>',
  talk: '<path d="M4 5h16v11H10l-4 4v-4H4z"/><path d="M8 9h8M8 12h5"/>',
  top: '<path d="M5 12a7 7 0 0 1 12-5l2 2"/><path d="M19 5v4h-4"/><path d="M19 12a7 7 0 0 1-12 5l-2-2"/><path d="M5 19v-4h4"/>',
  bill: '<path d="M6 3h12v18l-2-1.500-2 1.500-2-1.500-2 1.500-2-1.500-2 1.500z"/><path d="M9 8h6M9 12h6"/>',
  clean: '<path d="M9 4l1.500 4.500L15 10l-4.500 1.500L9 16l-1.500-4.500L3 10l4.500-1.500z"/><path d="M17 14l.800 2.200L20 17l-2.200.800L17 20l-.800-2.200L14 17l2.200-.800z"/>',
  alert: '<path d="M12 5v9"/><path d="M12 18v.100"/>',
  add: '<path d="M4 11l5-3 5 3v6l-5 3-5-3z"/><path d="M4 11l5 3 5-3M9 14v6"/><path d="M19 3v6m-3-3h6"/>',
  ease: '<path d="M4 11l5-3 5 3v6l-5 3-5-3z"/><path d="M4 11l5 3 5-3M9 14v6"/><path d="M16 6h6"/>',
  lamp: '<path d="M12 2v3"/><path d="M8.500 5h7l2.500 8a6 6 0 0 1-12 0z"/><path d="M10 21h4M12 19v2"/>',
  coins: '<ellipse cx="12" cy="7" rx="6" ry="2.500"/><path d="M6 7v5c0 1.400 2.700 2.500 6 2.500s6-1.100 6-2.500V7"/><path d="M6 12v5c0 1.400 2.700 2.500 6 2.500s6-1.100 6-2.500v-5"/>',
  clock: '<circle cx="12" cy="12" r="8"/><path d="M12 7v5l3 2"/>',
  queue: '<path d="M7 3h10M7 21h10"/><path d="M8 3c0 4.500 4 5.500 4 9s-4 4.500-4 9M16 3c0 4.500-4 5.500-4 9s4 4.500 4 9"/><path d="M9.500 20 12 17.300 14.500 20z" class="f"/>', // 順番待ち（砂時計。#4646 A2）
  pause: '<path d="M9 6v12m6-12v12"/>',
  shuffle: '<path d="M16 3h5v5"/><path d="M4 20 21 3"/><path d="M21 16v5h-5"/><path d="M15 15l6 6"/><path d="M4 4l5 5"/>',
  anger: '<path d="M9.400 2.600c.400 3.900-2.200 6.500-6.800 6.800M14.600 2.600c-.400 3.900 2.200 6.500 6.800 6.800M9.400 21.400c.400-3.900-2.200-6.500-6.800-6.800M14.600 21.400c-.400-3.900 2.200-6.500 6.800-6.800"/>',
  star: '<path d="M12 3l2.700 5.600 6.100.800-4.500 4.200 1.100 6.100L12 16.800 6.600 19.700l1.100-6.100L3.200 9.400l6.100-.800z" class="f"/>',
  rain: '<path d="M3 12a9 9 0 0 1 18 0z"/><path d="M12 12v6.200a2 2 0 0 1-4 0M12 3V2"/>',
  back: '<path d="M10 6l-6 6 6 6M4 12h16"/>',
  fans: '<path d="M12 20s-7.500-4.600-7.500-10A4.300 4.300 0 0 1 12 7.600 4.300 4.300 0 0 1 19.500 10c0 5.400-7.500 10-7.500 10z"/>',
  wishFruit: '<path d="M12 8.200c-1.700-1.300-4.700-1.100-6.100 1.100-1.600 2.500-.600 6.800 1.700 9.300 1.300 1.500 2.900 1.600 4.400.700 1.500.900 3.100.800 4.400-.700 2.300-2.500 3.300-6.800 1.700-9.300-1.400-2.200-4.400-2.400-6.100-1.100z" class="f"/><path d="M12 8.200c0-2.200 1-3.900 3.200-4.800"/>',
  wishSweet: '<circle cx="12" cy="12" r="4.600" class="f"/><path d="M7.600 12 3 8.200v7.600zM16.400 12 21 8.200v7.600z" class="f"/>',
  wishFresh: '<path d="M10.500 3H19l-5.600 7.100H18L4.700 21l4.400-8H4.600z" class="f"/>',
  wishDeep: '<path d="M19.600 14.900A8.200 8.200 0 1 1 9.100 4.400a6.600 6.600 0 0 0 10.500 10.500z" class="f"/>',
};
const WISH_ICON = { fruit: "wishFruit", sweet: "wishSweet", fresh: "wishFresh", deep: "wishDeep" };
// 卓の札で、言葉を出さず印だけにする様子の色（仕込み中＝水色・順番待ち＝薄紫・くつろぎ中＝緑。#4646 A2）。押すと進む用件と「おかわり中」「フィーバー」は言葉つきのまま
const ICON_ONLY_TONES = new Set(["wait", "queue", "fine"]);
const CALL_ICON = { thin: "thin", harsh: "harsh", thirsty: "glass", cough: "ask", chatty: "talk" };
const MOOD_ART = { max: "mood-max", good: "mood-good", ok: "mood-ok", low: "mood-low", mad: "mood-mad" };
const RATE_MARK = { best: "◎", good: "○", fair: "△", none: "×" };
const FLOOR_COACH = {
  tonari: { id: "sumi", name: "スミ", lines: {
    open: "時計は待てる残り秒数だ。1卓を押して注文を聞いてこい",
    pick: "聞く間は時計が止まる。左の大きな印が合う◎を出せ",
    quick: "選んだ卓の注文が開いたな。押し直さず下の◎の札を押せ",
    bill: "売上は注文や提供の時点で入る。1卓を押して会計だ",
    feverWait: "くつろぐ卓は満足度が最大で、追加ドリンクも狙えるぞ。灯りが減っていくのを見てろ",
  } },
  mukai: { id: "mukai_master", name: "ムカイ", lines: {
    hello: "うちでの段取りを見ておこう。客が来たら、空いた卓に座る",
    wish: "札の色と印が注文の目印だ。こだわりの常連は◎を待っている",
    tend: "2卓の炭が減ってる。呼ばれる前に卓を押して整えよう",
    done: "これで一通りだ。急ぐ時ほど、卓の様子をよく見よう",
  } },
  dubai: { id: "cafe_staff", name: "店員", lines: {
    hello: "まず段取りをご案内します。お客様は空席に座られます",
    arrive: "お客様がお見えです。お席の札をご覧ください",
    wish: "札の色と印がお好みです。りんごの印はフルーティです",
    open: "1卓を押して、ご注文をお聞きください",
    pick: "大きい印が合えば◎です。◎の一台をお出しください",
    prep: "仕込みが済むと、自動でお席に届きます",
    shuffle: "2卓に合う一台がありません。リロードで引き直してください",
    shuffling: "リロード中は提供できません。待つほど満足度が下がります",
    quick: "下の一覧から◎の札をお選びください",
    prep2: "お出しした一台は、リロードまで一覧から消えます",
    care: "1卓のご様子が変わりました。まずお席を押してください",
    careAnswer: "むせていらっしゃいます。吸い方をご案内しましょう",
    tend: "2卓の炭が減っています。呼ばれる前にお席を押して整えましょう",
    bill: "1卓がお会計です。お席を押してください",
    fever: "良い接客で灯りがたまります。「フィーバー」を押してください",
    feverWait: "フィーバーで居心地がよくなります。残り時間はボタンでご確認ください",
    done: "ご案内は以上です。お客様のしぐさにもご注目ください",
    nudge: "光っている所をお試しください",
  } },
};
// ミックス案の右上の丸い印（VPM36）: 文字（◎○×）は、字の形のせいで丸の中心から少しずれるので、24×24 の図形で描いて、まん中にそろえる
const RATE_SVG = {
  best: '<circle cx="12" cy="12" r="8.9"/><circle cx="12" cy="12" r="5.2"/>',
  good: '<circle cx="12" cy="12" r="8.2"/>',
  fair: '<path d="M12 5.4l7.6 13.2H4.4z"/>',
  none: '<path d="M5.6 5.6l12.8 12.8M18.4 5.6L5.6 18.4"/>',
};
/** 頼みへの応対の判定印（◎・×）。古いラスター絵（verdict-*.webp）は滲むので、RATE_SVG と同じ作法の図形で描く。 */
const VERDICT_SVG = {
  best: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8.9"/><circle cx="12" cy="12" r="5.2"/></svg>',
  bad: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5.6 5.6l12.8 12.8M18.4 5.6L5.6 18.4"/></svg>',
};
const MEDAL = { S: "medal-s", A: "medal-a", B: "medal-b", C: "medal-c" };

/** 属性の印（メイン＝大きい角丸、サブ＝右下に重なる小さい丸）。絵は本編の印（remake/img/ui/tonari-floor/attr-*.webp）。 */
const attrHtml = (art, id) => {
  const { main, sub } = MIXES[id];
  const showSub = sub !== main;
  return `<span class="fl-attr" role="img" aria-label="${WISH[main].label}がメイン${showSub ? `、${WISH[sub].label}がサブ` : ""}"><img src="${art(`attr-${main}`)}" alt="">${showSub ? `<img class="sub" src="${art(`attr-${sub}-sub`)}" alt="">` : ""}</span>`;
};

export class FloorScene {
  /** 場面の名札（app.mjs が読む）: 名前・光の色・1台表示のつまみの選び方・一覧（PC）に並べる場面。 */
  static META = {
    id: "floor", label: "店番", acc: "#ffc978",
    options: { name: "shift", default: "usual", values: Object.fromEntries(Object.entries(FLOOR_SHIFTS).map(([id, shift]) => [id, shift.name])) },
    gallery: {
      title: "店番（tonari のフロア営業）",
      note: "本編の店番（バイト）を縦へ。ルール・数値・客・ミックス・台詞は本編のものを使い、画面を縦に組んだ。上半分は tonari のフロアの絵（この画面に合わせて作った絵）で、席ごとに横長のカードを置く。下は選んだ席の専用の画面（ミックス案は2列×3段）。試作だけの決まり: 店の評判（◎＋2・○＋1、本編の人物の推しの一台は＋3で積み上がり、客が増える）・ミックス案は4つから（盤で6つまで）・ケアは温度調整を入れた4つの手・フィーバーは切れるまで・アダムのダブルアップル。",
      shots: [
        { caption: "開店前", shot: "intro" },
        { caption: "営業中（下は、選んでいる卓の客と、ミックス案）", shot: "live" },
        { caption: "注文を聞く（ミックス案から、押して出す）", shot: "order" },
        { caption: "頼みを聞く（4つの手から。選ぶと判定）", shot: "care" },
        { caption: "フィーバー", shot: "fever" },
        { caption: "雨の日（開店前。客は少なめ・湿気で炭が早く弱る・おかわりが出やすい・◎で評判＋3）", shot: "intro", shift: "rain" },
        { caption: "東京・mukai（夜の営業）", shot: "live", shift: "mukai" },
        { caption: "ドバイ・カフェ・ランタン", shot: "live", shift: "dubai" },
        { caption: "店番スキルあり（開店前に、効いている心得）", shot: "intro", shift: "skilled" },
        { caption: "店番スキルあり（ミックス案が6つ・フィーバーが3卓に）", shot: "fever", shift: "skilled" },
        { caption: "精算（1枚め・評価と売上）", shot: "result" },
        { caption: "精算（2枚め・内訳と日当）", shot: "result2" },
        { caption: "遊び方（スミさんと一通り）", shot: "coach", shift: "tutorial" },
      ],
    },
  };

  /**
   * @param phone 1台ぶんの画面（app.mjs の Phone）
   * @param kit app.mjs の部品（icon・esc・dpadHtml・aHtml・BTN・TOOL_SVG・ICONS・REMAKE_IMG）
   * @param opts shift＝営業の種類、shot＝一覧（PC）に並べる時の場面（intro / live / order / care / fever / result / result2 / coach）
   */
  constructor(phone, kit, { shift = "usual", shot = null, main = null } = {}) {
    Object.assign(this, { phone, kit, el: phone.el, shot, main });
    Object.assign(kit.ICONS, FL_ICONS);
    this.shiftId = main ? (main.tutorial ? "tutorial" : "main") : FLOOR_SHIFTS[shift] ? shift : "usual";
    this.useVenue(main ? main.venue : FLOOR_SHIFTS[this.shiftId].opts.venue);
    this.art = (name) => `${kit.REMAKE_IMG}ui/tonari-floor/${name}.webp`;
    // 顔アイコンのファイル名が charId と違う3人（#4974）: クラウドは旧名 rei、洞吹（ayatori）は旧名 saku のアイコンを使う。ヌールは new 版が無いので現行版を使う。
    const FACE_FILE = { kuraudo: "new/face_rei", ayatori: "new/face_saku", noor: "face_noor" };
    this.face = (id) => `${kit.REMAKE_IMG}ui/face_icons/${FACE_FILE[id] || `new/face_${id}`}.webp`;
    // 客として来る本編の人物は、店番の丸窓の標準（顔高=幅の74%・目線=上端から53%）に切り直した専用の1枚を使う（#4989）。
    // 会話などで使う顔アイコンは変えない。ここに無い人（標準に収まっている人）は顔アイコンのまま。
    this.guestFace = (id) => FLOOR_VISITOR_FACES.has(id) ? this.art(`visitors/${id}`) : this.face(id === "minto" ? "minto_private" : id);
    this.timers = new Set();
    this.reduce = matchMedia("(prefers-reduced-motion: reduce)").matches ||
      (typeof document !== "undefined" && !!document.body?.classList.contains("reduce-shake"));
    if (!phone.fixed) phone.extOpts.shot = null; // 途中の場面から開くのは一度だけ（入り直したら開店前から）
    this.open();
  }

  /** 店を決める（VPM29）: 本編の店の規則と、縦の画面の見せ方（絵・席・章・レア客・店主）。店内の絵は、この画面に合わせて作ったフロアの絵（昼と夜。同じ構図） */
  useVenue(id = "tonari") {
    this.venue = floorVenue(VENUE_VIEW[id] ? id : "tonari");
    this.rules = this.venue.rules;
    this.view = VENUE_VIEW[this.venue.id];
    this.instructor = FLOOR_COACH[this.venue.id];
    this.seats = this.view.seats;
    const roomUrl = (time) => new URL(this.venue.id === "tonari"
      ? `ui/tonari-floor/vertical-room-tonari-${time}.webp`
      : `../previews/portrait-stage/img/floor-${this.view.art}-${time}.webp`, this.kit.REMAKE_IMG).href;
    this.roomDay = roomUrl("day");
    this.roomNight = roomUrl("night");
  }

  /** 営業を一つ作る（客の並びは開くたびに変わる。一覧では同じ並び）。 */
  open() {
    const { main } = this;
    // 本編（main）: 営業の種類は本編の回数・天気・昼夜から決まる。はじめての営業（チュートリアルの後）は "first"
    const opts = main && this.shiftId !== "tutorial" ? { level: main.level, kind: this.shiftId === "first" ? "first" : main.kind || null, visitor: !!main.visitor }
      : FLOOR_SHIFTS[this.shiftId === "main" ? "usual" : this.shiftId].opts;
    const seed = main ? main.seed >>> 0 : this.phone.fixed ? 20261127 : (Date.now() >>> 0);
    this.tutorial = this.shiftId === "tutorial";
    // 本編はセーブの習得状況を使用。「店番スキルあり」のプレビューでは上限レベルの効果を見せる。
    const lit = main ? main.boardNodes || [] : opts.skills ? FLOOR_NODES : !this.phone.fixed ? this.phone.boardPlay?.g.nodes : null;
    this.perks = this.tutorial ? null : main ? main.floorPerks || null : lit?.length ? growthFloorPerks({ growth: { nodes: lit, level: opts.skills ? MAX_LEVEL : this.phone.boardPlay?.g.level } }) : null;
    // ミックス案の数（VPM21）: はじめは4つ。店番スキル（K27〜K30）を1つ習得すると5枠目、2つで6枠目が開く（2026-12-06 オーナー決定で正式化）
    const litSkills = lit ? FLOOR_SKILL_IDS.filter((id) => lit.includes(id)).length : 0;
    this.handSize = this.tutorial ? HAND_BASE : Math.min(HAND_MAX, HAND_BASE + litSkills);
    this.held = { rare: null, guests: [] };
    this.repStart = this.tutorial ? 0 : this.loadRep(); // 店の評判（これまでに積んだ分）
    this.s = this.tutorial ? this.makeTutorial() : this.makeNight(seed, opts);
    this.portraits = new Map();
    // ?fast=8 で店の時間を速める（動きの確認用。遊ぶ時は使わない）
    const fast = main ? 1 : Number(new URLSearchParams(location.search).get("fast")) || 1;
    Object.assign(this, { mode: "intro", sel: 1, panel: null, pausePick: 0, speed: 1, fast, carry: 0, lastAt: 0, coach: null, band: false,
      salesShown: 0, salesMark: 0, lastOutlook: null, outlookAt: -99, lastCalled: false, duskShown: false, feverSalesAt: 0, resultPage: 0,
      back: {}, logs: [], lineLog: "", said: {}, voices: [], voiceNo: 0, departure: {}, farewell: null, showHand: false, reopen: 0, rep: this.repStart, repGain: 0, adam: null, recentArrival: null });
    this.plan = floorPlan(this.s);
    this.preload();
  }

  /** チュートリアル: 本編のものを、ミックス案4つで始める（本編は5つ並ぶ。5つめは山のいちばん後ろへ回すので、出てくる順は変わらない）。 */
  makeTutorial() {
    const venue = { id: this.venue.id, rules: { handSize: this.handSize } };
    const s = createFloorTutorial({ venue, chapter: this.main?.chapter ?? this.view.chapter, daytime: !this.nightOnly() });
    s.deck.push(...s.hand.splice(this.handSize));
    return s;
  }

  /** 店の評判を読む・残す（VPM27。試作だけ: 1台表示の間は phone に、ブラウザにも残す。見本一覧は決まった数。?rep=30 で、はじめの評判を指定できる）。 */
  loadRep() {
    if (this.phone.loadRep) return this.phone.loadRep(this.venue.id); // 本編: セーブの店の評判
    if (this.phone.fixed) return REP_SAMPLE;
    const asked = new URLSearchParams(location.search).get("rep");
    if (asked !== null && Number.isFinite(Number(asked))) return Math.max(0, Math.floor(Number(asked)));
    if (Number.isInteger(this.phone.floorRep?.[this.venue.id])) return this.phone.floorRep[this.venue.id];
    try { const saved = JSON.parse(localStorage.getItem(REP_KEY) || "{}")[this.venue.id]; return Number.isInteger(saved) && saved > 0 ? saved : 0; } catch { return 0; }
  }

  saveRep() {
    if (this.phone.fixed || this.tutorial) return;
    if (this.phone.saveRep) { this.phone.saveRep(this.venue.id, this.rep); return; } // 本編: 営業を終えた時にセーブへ
    this.phone.floorRep = { ...this.phone.floorRep, [this.venue.id]: this.rep };
    try { localStorage.setItem(REP_KEY, JSON.stringify({ ...JSON.parse(localStorage.getItem(REP_KEY) || "{}"), [this.venue.id]: this.rep })); } catch { /* 残せない時は、この回だけ */ }
  }

  /** 営業を作る。本編の規則をそのまま呼び、試作だけの決まり（ミックス案の数・評判で来る客・客の呼び名・好きな席に座る）は「店の差し替え」で渡す。
   *  評判で来る客（VPM20・VPM27）: 客の並びのうしろに3人足しておく。店の評判（積み上げ）が 25・50・75 に届いている分は、はじめから来る。
   *  届いていない分は来店の列から外して取っておき、営業の途中で届いたら列へ戻す。本編の人物（レア客）は、シフト開始時点の評判10以上で解放される
   *  （開始時点で届いていなければ、その営業には来ない。営業中に届いても解放しない。2026-12-06 オーナー決定）。
   *  その人が入れ替わった3人めの客の刻みには、足した1人めが来る（もとの客足は減らさない）。?visitor=adam で、来る人物を指定できる。 */
  makeNight(seed, opts) {
    const { main } = this;
    const def = this.venue.nights[opts.kind]
      || (main ? pickNight(opts.level, seed, { rainy: main.rainy, daytime: !main.night, venue: this.venue }) : this.venue.nights.usual);
    const asked = this.phone.fixed || main ? null : new URLSearchParams(location.search).get("visitor");
    const pool = this.view.visitors;
    // 本編: 遊びに来る人は本編の抽選（面識・好感度・章・心得の盤）で決まった人。解放の判定はシフト開始時点の評判で行う
    const visitor = main ? main.visitor || null : opts.visitor ? (pool.includes(asked) ? asked : pool[seed % pool.length]) : null;
    const singles = def.cast.filter((kind) => this.venue.guests[kind].party === 1);
    let n = 0, thirdAt = null; // 本編の人物は、3人めの客と入れ替わる（本編の決まり）
    def.cast.forEach((kind, i) => { for (let j = 0; j < this.venue.guests[kind].party; j++) if (++n === 3) thirdAt = def.arrive[i]; });
    const late = Math.round(def.length * 0.6);
    const extra = [0, 1, 2].map((i) => singles[i % singles.length]);
    const plan = { ...def, cast: [...def.cast, ...extra], arrive: [...def.arrive, visitor && thirdAt !== null ? thirdAt : late, late, late] };
    const rename = GUEST_NAME[this.venue.id] || {};
    const guests = Object.fromEntries(Object.entries(this.venue.guests).map(([id, g]) => [id, rename[id] ? { ...g, name: rename[id] } : g]));
    // seatPick: "random"＝客は空いている席に、ばらばらに座る（VPM40。本編は1番から）
    const venue = { id: this.venue.id, rules: { handSize: this.handSize, seatPick: "random" }, nights: { ...this.venue.nights, [def.id]: plan }, guests };
    // 昼から夜まで通しの店（tonari・ドバイ）は、営業の半ばで日が暮れる。夜だけの店（mukai）は、はじめから夜
    const night = this.nightOnly();
    // rainy＝雨の日（雨の会話を出す。雨の営業は、それだけで雨の日）
    // 出演者の席は通常の n 人から選び、評判が届かず保留になる追加枠には入れない。
    const s = createFloorNight({ venue, seed, level: opts.level, extraGuestLimit: n, chapter: main ? main.chapter : this.view.chapter, daytime: !night, dusk: main ? !!main.dusk : !night,
      rainy: !!main?.rainy, climate: main?.climate, night: def.id, visitor, visitorName: main?.visitorName || null, floorPerks: this.perks, staff: main?.staff || null, seenGuests: this.phone.seenGuests });
    // 通常の n 人の次が評判の枠。千翠会長の追加客は別枠なので、評判が低くても来る。
    const ids = Object.keys(s.guests), extras = ids.slice(n, n + extra.length);
    const rare = ids.find((id) => s.guests[id].charId) || null;
    this.held = { rare, guests: rare ? extras.slice(1) : extras };
    this.held.guests.splice(0, Math.floor(this.repStart / REP_STEP)); // もう届いている分は、はじめから来る
    if (this.repStart >= REP_RARE) this.held.rare = null; // 開始時点で評判10以上なら解放（この営業の抽選対象に入る）
    const hold = new Set([this.held.rare, ...this.held.guests].filter(Boolean));
    s.upcoming = s.upcoming.filter((id) => !hold.has(id)).sort((a, b) => s.guests[a].arrive - s.guests[b].arrive);
    // 開始時点で未解放のレア客は、この営業には来ない（営業中の評判到達では解放しない）ので、保留にも残さない
    if (this.repStart < REP_RARE) this.held.rare = null;
    return s;
  }

  /** はじめから夜の営業か（夜だけの店 mukai・本編の夜のシフト） */
  nightOnly() { return this.main ? !!this.main.night && !this.main.dusk : this.view.night; }

  /** 客の顔・満足の顔・判定の印・メダルを先に読んでおく（替わる瞬間に、窓が空にならないように）。 */
  preload() {
    const urls = new Set([...Object.values(MOOD_ART), ...Object.values(MEDAL)].map((name) => this.art(name)));
    for (const guest of Object.values(this.s.guests)) {
      if (guest.charId) continue;
      const src = this.guestImg(guest).match(/src="([^"]+)"/)?.[1];
      if (!src) continue;
      // 同じ絵を引いた客がいる時だけ、その客種の別の顔も先に読んでおく。
      if (urls.has(src)) {
        for (const face of MOB_ART[this.venue.id]?.[guest.art || guest.kind] || []) urls.add(mobUrl(face.idle));
      }
      urls.add(src);
    }
    this.preloaded = [...urls].map((src) => Object.assign(new Image(), { src }));
  }

  later(fn, ms) {
    const id = setTimeout(() => { this.timers.delete(id); if (!this.dead) fn(); }, ms);
    this.timers.add(id);
    return id;
  }

  destroy() {
    this.dead = true;
    this.actx?.close().catch(() => {});
    this.actx = null;
    this.coachLayout?.disconnect();
    for (const id of this.timers) clearTimeout(id);
    this.timers.clear();
    cancelAnimationFrame(this.salesRaf);
  }

  /* ── 骨組み（一度だけ作り、あとは sync で書き換える。作り直すと動きが途切れる） ── */

  html() {
    const { kit, instructor } = this, { icon, esc } = kit;
    const instructorFace = instructor.id === "cafe_staff" ? icon("guest") : `<img src="${this.face(instructor.id)}" alt="">`;
    const tables = this.seats.map(({ x, y, row }, i) => `<button class="fl-table" data-act="fl-table" data-id="${i + 1}" data-phase="empty" data-row="${row}" style="--x:${x}%;--y:${y}%">
        <span class="fl-head"><span class="fl-want"></span><span class="fl-fx"></span></span>
        <span class="fl-box"><i class="fl-burst"></i>
          <i class="fl-no"><span>${i + 1}</span><i class="fl-anger">${icon("anger")}</i></i>
          <span class="fl-who"></span>
          <span class="fl-side"><span class="fl-cell"></span><span class="fl-count"></span></span>
          <i class="fl-patience"></i>
        </span>
        <span class="fl-cue"></span>
      </button>`).join("");
    return `
      <img class="amb" src="${this.roomDay}" alt="">
      <div class="pic fl-room"><div class="fl-floor"><img class="bg" src="${this.roomDay}" alt=""><img class="bg fl-night" src="${this.roomNight}" alt=""></div>
        <div class="fl-fever-fx" aria-hidden="true">
          <i class="fl-spotlights"></i><div class="fl-gold-rain">${sparks(28)}</div>
        </div>
      </div>
      <i class="veil"></i>
      <div class="fl-hud">
        <span class="pill fl-status fl-status-clock">
          <span class="fl-clock">${icon("clock")}<b>0:00</b><i class="fl-timebar"><i></i></i></span></span>
        <span class="pill fl-status fl-rep" role="img" aria-label="店の評判 0">${icon("star")}<small>評判</small><b>0</b></span>
        <span class="pill fl-status">
          <span class="fl-rank"></span><span class="fl-sales">${icon("coins")}<b>0</b><small>円</small>
            <i class="fl-outlook" role="img" aria-label="いまの調子: まだ分からない">${this.venue.ranks.filter((r) => r.min > 0).map((r) => `<u style="left:${r.min}%"></u>`).join("")}<i></i></i></span>
        </span>
      </div>
      <div class="fl-tables" role="group" aria-label="全${this.rules.tableCount}卓">${tables}
        <div class="fl-countdown" hidden role="timer" aria-label="閉店まで"><span class="fl-countdown-text"><small>閉店まで</small><span class="fl-countdown-num"><b></b><span>秒</span></span></span>
          <svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="46" pathLength="10"/></svg>
        </div>
      </div>
      <button class="fl-back-fab" type="button" data-act="fl-back">← 店内に戻る</button>
      <div class="fl-band" data-on="false" role="status"></div>
      <div class="fl-notice" data-on="false"></div>
      <i class="fl-flash"></i>
      <div class="body fl-body">
        <div class="telop fl-telop" data-slot="telop">
          <p class="fl-line" role="status" aria-live="polite"></p>
          <button class="coach fl-coach" data-act="fl-coach" data-speaker="${instructor.id}" hidden>
            <span class="fl-coach-id">${instructorFace}<b>${esc(instructor.name)}</b></span>
            <span class="say"><span class="say-text" aria-live="polite"></span><i class="fl-coach-next" aria-hidden="true"></i></span>
          </button>
        </div>
        <div class="fl-deck" data-slot="deck" data-busy="false" data-kind="info">
          <div class="fl-guest"></div>
          <div class="fl-main">
            <div class="fl-mixhead"><b>ミックス</b><small></small><button data-act="fl-view" hidden></button>
              <button data-act="fl-lie" hidden>おいしい嘘</button></div>
            <div class="fl-rows"></div>
            <div class="fl-busy">${icon("shuffle")}<b>リロード中</b><span class="fl-busy-bar"><i></i></span><small></small></div>
          </div>
          <div class="fl-acts" data-slot="acts"></div>
        </div>
      </div>
      <svg class="fl-spotlight" aria-hidden="true" preserveAspectRatio="none" hidden>
        <path fill-rule="evenodd"></path><rect></rect>
      </svg>
      <div class="fl-layer" data-slot="layer"></div>`;
  }

  mount() {
    const { el } = this, q = (sel) => el.querySelector(sel);
    el.dataset.venue = this.venue.id;
    this.refs = {
      room: q(".fl-room"), tables: [...el.querySelectorAll(".fl-table")].map((root) => ({ root, want: root.querySelector(".fl-want"), fx: root.querySelector(".fl-fx"),
        who: root.querySelector(".fl-who"), cell: root.querySelector(".fl-cell"), cue: root.querySelector(".fl-cue"), count: root.querySelector(".fl-count"), keys: {} })),
      clock: q(".fl-clock b"), timebar: q(".fl-timebar i"), sales: q(".fl-sales b"), outlook: q(".fl-outlook"),
      band: q(".fl-band"), notice: q(".fl-notice"), flash: q(".fl-flash"), line: q(".fl-line"),
      coach: q(".fl-coach"), coachText: q(".fl-coach .say-text"), deck: q(".fl-deck"), who: q(".fl-guest"), rows: q(".fl-rows"), head: q(".fl-mixhead"), busy: q(".fl-busy"),
      rank: q(".fl-rank"), countdown: q(".fl-countdown"),
      spotlight: q(".fl-spotlight"),
      rep: { root: q(".fl-rep"), num: q(".fl-rep b") },
      acts: q('[data-slot="acts"]'), layer: q('[data-slot="layer"]'),
    };
    if (this.nightOnly()) { this.duskShown = true; this.refs.room.dataset.dusk = "true"; } // 夜だけの店（mukai）・夜のシフトは、はじめから夜の絵
    if (this.shot) this.pose(this.shot);
    this.renderActs();
    this.renderLayer();
    this.sync();
    if (this.mode === "live" && !this.phone.fixed) this.lastAt = performance.now();
  }

  /* ── 一覧（PC）に並べる時の場面を作る ── */

  /** 手本の一手: 合う一台を出し、炭・頼み・会計に応える（検査用のボットと同じ考え方）。 */
  botStep(s, { skip = [] } = {}) {
    for (let id = 1; id <= this.rules.tableCount; id++) {
      const table = s.tables[id - 1], tap = floorTap(s, id);
      if (skip.includes(tap)) continue;
      if (tap === "order" && floorShuffleLeft(s) === 0) {
        const hand = floorHand(s, s.guests[table.guestId].order);
        const pick = hand.find((m) => m.rating === "best") || hand.find((m) => m.rating === "good") || hand[0];
        // 手札を使い切っていたら、出せる一台が無いのでリロードして並べ直す
        s = pick ? floorAct(s, { type: "order", tableId: id, mix: pick.id }) : floorAct(s, { type: "shuffle" });
      } else if (tap === "tend") s = floorAct(s, { type: "tend", tableId: id });
      else if (tap === "care") s = floorAct(s, { type: "care", tableId: id, verb: CALLS[table.call.type].verb });
      else if (tap === "bill") s = floorAct(s, { type: "bill", tableId: id });
    }
    return s;
  }

  pose(shot) {
    if (shot === "intro") return;
    if (shot === "coach") { this.mode = "live"; this.startTutorial(); return; }
    let s = this.s;
    this.mode = "live";
    const run = (until, opts) => { while (!s.done && !until(s)) { s = floorTick(s, 1); s = this.botStep(s, opts); } };
    if (shot === "result" || shot === "result2") {
      run(() => false);
      this.s = s; this.salesShown = s.sales; this.mode = "result"; this.resultPage = shot === "result2" ? 1 : 0;
      this.repGain = this.repTotal(s);
      this.rep = this.repStart + this.repGain;
      return;
    }
    // 営業の中ほど: 卓がだいたい埋まり、いろいろな用件が並んでいる所まで進める
    run((x) => x.t >= 96);
    const wants = (x, kind) => x.tables.some((t) => floorTap(x, t.id) === kind);
    if (shot === "order" || shot === "live") {
      // 手を止めて、注文待ち・炭の調整・会計がたまった所
      for (let i = 0; i < 160 && !s.done; i++) {
        s = floorTick(s, 1);
        const order = s.tables.find((t) => t.phase === "order");
        if (order && (shot === "order" || (wants(s, "tend") || wants(s, "bill")))) break;
        if (!order) s = this.botStep(s);
      }
    } else if (shot === "care") {
      for (let i = 0; i < 200 && !s.done && !wants(s, "care"); i++) { s = floorTick(s, 1); s = this.botStep(s, { skip: ["care", "tend"] }); }
    } else if (shot === "fever") {
      s.fever = Math.max(s.fever, 180);
      this.feverSalesAt = s.sales;
      const next = floorAct(s, { type: "fever" });
      if (next !== s) s = floorTick(next, 6);
    }
    this.s = s; this.salesShown = s.sales;
    assignMobPortraits(s, this.phone.seenGuests, this.portraits);
    this.repGain = this.repTotal(s);
    this.rep = this.repStart + this.repGain;
    const first = (kind) => s.tables.find((t) => floorTap(s, t.id) === kind)?.id;
    if (shot === "order") { this.sel = first("order") || 1; this.openPanel("order", this.sel, { quiet: true }); }
    else if (shot === "care") { this.sel = first("care") || 1; if (first("care")) this.openPanel("care", this.sel, { quiet: true }); }
    else this.sel = s.tables.find((t) => t.phase === "enjoy" && floorTap(s, t.id) === "info")?.id || first("tend") || 1; // 営業中の見本は、くつろいでいる卓を選んでいる所
  }

  /* ── 時計（営業の時間。接客の画面・休止・帯の間は止まる） ── */

  tick(now) {
    if (this.dead) return;
    const dt = Math.min(1000, now - (this.lastAt || now));
    this.lastAt = now;
    if (this.phone.fixed || this.mode !== "live" || this.band || document.hidden) return;
    if (this.coach && !this.coach.step.wait) return; // チュートリアルは、待つ段だけ時間が流れる（少し速く）
    this.carry += dt * (this.coach ? 2 : this.speed) * this.fast;
    let steps = 0;
    while (this.carry >= FLOOR_TICK_MS) { this.carry -= FLOOR_TICK_MS; steps += 1; }
    if (steps) this.advance(steps);
  }

  advance(steps) {
    if (this.s.done) return;
    this.s = floorTick(this.s, steps);
    this.play(this.s.log);
    this.sync();
    if (this.s.done) this.closeNight();
    if (this.coach) this.coachCheck();
    // 注文待ちの卓を選んでシャッフルした時は、入れ替えが済んだら、その卓の注文を聞く画面が開く（卓を押し直さなくていい）
    if (this.reopen && floorShuffleLeft(this.s) === 0) {
      const id = this.reopen;
      this.reopen = 0;
      if (this.mode === "live" && !this.band && this.sel === id && floorTap(this.s, id) === "order" && (!this.coach || this.coachOpens("order", id))) this.openPanel("order", id);
    }
  }

  perform(action) {
    if (this.coach && !this.coachExpects(action)) { this.coachNudge(); return false; } // チュートリアル: 今の段でやること以外は受けない
    const next = floorAct(this.s, action);
    if (next === this.s) return false;
    this.s = next;
    this.play(this.s.log);
    this.sync();
    if (this.s.done) this.closeNight();
    if (this.coach) this.coachDid(action);
    return true;
  }

  /* ── 出来事の手応え（卓の札の見出しの所に言葉、札は弾む・光る・揺れる） ── */

  pop(id, text, kind = "") {
    const spot = this.refs.tables[id - 1];
    if (!spot || this.phone.fixed) return;
    // 同じ卓に続けて出た時は、新しい言葉に替える（言葉の上に言葉を重ねない）
    spot.fx.innerHTML = `<span class="fl-pop" data-kind="${kind}">${this.kit.esc(text)}</span>`;
    const node = spot.fx.firstElementChild;
    this.later(() => node.remove(), 1700);
  }

  hit(id, kind) {
    const spot = this.refs.tables[id - 1];
    if (!spot) return;
    spot.root.dataset.hit = "";
    void spot.root.offsetWidth;
    spot.root.dataset.hit = kind;
    clearTimeout(spot.hitTimer);
    spot.hitTimer = this.later(() => { spot.root.dataset.hit = ""; }, 700);
  }

  flashNow(kind) {
    const { flash } = this.refs;
    flash.dataset.on = "";
    void flash.offsetWidth;
    flash.dataset.on = kind;
  }

  log(text) {
    if (!text) return;
    this.logs.push(text);
    this.lineLog = text;
    this.syncLine();
  }

  /** 出来事の一行は、画面には出さない（卓の札の言葉・光り方・下の画面で伝わる）。読み上げ（スクリーンリーダー）のために、見えない所へ書いておく。 */
  syncLine() {
    const line = this.refs?.line;
    if (line && line.textContent !== this.lineLog) line.textContent = this.lineLog;
  }

  /* ── 音（開店・閉店の合図と会計ベル）。この試作に本編の音の仕組みは無いので、ここで鳴らす ── */

  /** 最初に画面を押した時に、音を鳴らせるようにする（ブラウザは、押す前の音を止める）。 */
  unlockAudio() {
    if (this.phone.fixed) return;
    try {
      this.actx ||= new (window.AudioContext || window.webkitAudioContext)();
      if (this.actx.state === "suspended") this.actx.resume().catch(() => {});
    } catch { this.actx = null; }
  }

  /** 効果音: 本編では phone.se（本編の効果音レジストリ）を使い、試作環境では簡易シンセの cue で代替する。 */
  se(id, cue) {
    if (this.phone.se) { this.phone.se(id); return; }
    if (cue) this.chime(cue);
  }

  /** 卓上ベルの「チリーン」: 短く打つ音のあとに、高い澄んだ音が伸びる。 */
  chime(cue = "bill") {
    const ctx = this.actx;
    // iOS などではタップしたフレームに resume が完了しないことがある。
    if (!ctx || this.phone.fixed || ctx.state === "closed") return;
    const t = ctx.currentTime, out = ctx.createGain();
    out.gain.value = 0.2 * (this.phone.seVolume?.() ?? 1);
    out.connect(ctx.destination);
    const ring = (freq, at, dur, vol) => {
      const osc = ctx.createOscillator(), gain = ctx.createGain();
      osc.type = "sine"; osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.0001, t + at);
      gain.gain.exponentialRampToValueAtTime(vol, t + at + 0.006);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + at + dur);
      osc.connect(gain).connect(out);
      osc.start(t + at); osc.stop(t + at + dur + 0.05);
    };
    if (cue === "fever") {
      // ランプの点灯を追う上昇音と、ロゴが着地する和音。
      [392, 494, 587, 784, 988, 1175].forEach((note, i) => ring(note, .06 + i * .064, .44, .38));
      [392, 587, 784, 988, 1568].forEach((note, i) => ring(note, .49 + i * .009, 1.55, .27));
      [1568, 1976, 2349].forEach((note, i) => ring(note, .83 + i * .085, .74, .15));
      return;
    }
    if (cue !== "bill") {
      // 開店は上り、閉店は下りのチャイム。看板の文字に合わせて鳴らす。
      // それ以外の cue は出来事ごとの短いフレーズ（本編の効果音が無い試作環境用）。
      const phrases = {
        open: [659, 988, 1319], close: [1047, 784, 523],
        arrive: [1319, 1760],            // 入店の二音
        order: [988],                    // 注文を受けた短い音
        serveBest: [784, 988, 1319],     // ◎: 明るい上り
        serveGood: [784, 988],           // ○: 二音
        serveFair: [880],                // △: 中ほどの一音
        serveOff: [523, 392],            // ×: 低い下り
        reload: [659, 587, 523],         // リロード開始: さらっと下る
        done: [784, 1175],               // リロード完了: 軽い上り
      };
      const phrase = phrases[cue] || phrases.close; // 名の無い合図は、従来どおり下りのフレーズ
      phrase.forEach((note, i) => ring(note, .14 + i * .14, 1, .45));
      return;
    }
    ring(2093, 0, 0.1, 0.5);          // チ
    ring(2637, 0.08, 1.4, 0.9);       // リーン
    ring(2637 * 2.005, 0.08, 1.0, 0.28); // わずかにずらした倍音（鈴のうなり）
    ring(2637 * 2.76, 0.08, 0.5, 0.12);
  }

  say(id, text) {
    if (!text) return;
    this.log(`${id}卓${quoted(text)}`);
    this.remember(id, text);
  }

  /** その卓の客が最後に言った一言（下の画面のいちばん上に出す）。 */
  remember(id, text) {
    const guestId = this.s.tables[id - 1]?.guestId;
    if (guestId && text) this.said[id] = { guestId, text };
  }

  /** 選択中の客と重なる分を含め、直近の三言だけ残す。卓が空いた後の一言は次の来客まで。 */
  addVoice(guestId, table, label, text, staff = null) {
    if (this.tutorial || !guestId || !text) return;
    const row = { guestId, table, label, text, staff };
    this.voices.push(row);
    if (this.voices.length > 3) this.voices.shift();
    this.voiceNo++;
    if (label === "退店" || label === "お見送り") this.departure[table] = row;
    if (label === "お見送り") this.farewell = row;
  }

  voiceHtml(row) {
    const { esc } = this.kit;
    const guest = this.s.guests[row.guestId];
    const name = row.staff ? talker(row.staff) : this.guestName(guest);
    const image = row.staff ? `<img src="${this.face(row.staff)}" alt="">` : this.guestImg(guest);
    return `<li class="fl-voice" data-staff="${!!row.staff}">
      ${image}<div><b>${row.table}卓　${esc(name)}</b><small>${row.label}</small><p>${esc(row.text)}</p></div></li>`;
  }

  /** まん中の札（ラストオーダー・トップ替え）。 */
  notice(title, sub = "") {
    const { notice } = this.refs;
    notice.innerHTML = `<b>${this.kit.esc(title)}</b>${sub ? `<small>${this.kit.esc(sub)}</small>` : ""}`;
    notice.dataset.on = "false"; void notice.offsetWidth; notice.dataset.on = "true";
    clearTimeout(this.noticeTimer);
    this.noticeTimer = this.later(() => { notice.dataset.on = "false"; }, 1400);
  }

  /** 三灯が降りてくるフィーバー専用の看板。 */
  feverBanner(sub) {
    const lamp = `<span class="fl-hanging-lamp"><img src="${this.art("lamp-on")}" alt=""></span>`;
    return `<div class="fl-sunburst"></div>
      <div class="fl-festival">
        <div class="fl-canopy" aria-hidden="true">${lamp.repeat(3)}</div>
        ${feverTitle}
        <strong>${this.kit.esc(sub)}</strong>
      </div>`;
  }

  /** 営業開始・フィーバー・営業終了の看板。出ている間は、卓の札と手応えの言葉を出さず、時間も止める。 */
  cutin(title, sub, kind = "", then = null) {
    const { band } = this.refs;
    const { esc } = this.kit;
    const fever = kind === "fever";
    const duration = this.reduce ? 1150 : fever ? 2100 : BAND_MS;
    band.style.setProperty("--band-time", `${duration}ms`);
    const banner = fever ? this.feverBanner(sub) : `<div class="fl-banner">
      <div class="fl-crest">${venueMark(this.venue.id)}<span>${esc(this.venue.name)}</span></div>
      <b>${[...title].map((letter, i) => `<span style="--i:${i}">${esc(letter)}</span>`).join("")}</b>
      <small>${esc(sub)}</small>
      </div>`;
    band.innerHTML = `${banner}<div class="fl-sparks" aria-hidden="true">${sparks(fever ? 32 : 18)}</div>`;
    this.chime(kind);
    band.dataset.kind = kind;
    band.dataset.on = "false"; void band.offsetWidth; band.dataset.on = "true";
    this.band = true;
    this.el.dataset.band = "true";
    clearTimeout(this.bandTimer);
    this.bandTimer = this.later(() => {
      band.dataset.on = "false"; this.band = false; this.el.dataset.band = "false"; this.lastAt = performance.now();
      then?.();
    }, this.phone.fixed ? 0 : duration);
  }

  play(events) {
    const s = this.s;
    const firstArrival = events.find((e) => e.type === "arrive");
    if (firstArrival) assignMobPortraits(s, this.phone.seenGuests, this.portraits);
    for (const e of events) {
      const guest = e.guestId ? s.guests[e.guestId] : null;
      const name = this.guestName(guest);
      const welcome = e.type === "arrive" && !this.tutorial ? floorSmallTalk(s, guest, "welcome") : "";
      const voice = (label, text, staff) => this.addVoice(e.guestId, e.tableId, label, text, staff);
      switch (e.type) {
        case "arrive":
          delete this.departure[e.tableId];
          voice("来店", welcome);
          voice("注文", e.line);
          // 同じ更新で複数の卓に案内しても、同時に鳴らす入店ベルは一度。
          if (e === firstArrival) this.se("doorbell", "arrive");
          if (!this.tutorial && !this.phone.fixed) this.recentArrival = { name, until: s.t + ARRIVAL_LABEL_TICKS };
          if (!this.tutorial && this.phone.onArrival && guest) {
            const record = this.guestRecord(guest);
            if (record) this.phone.onArrival(record);
          }
          // 客は好きな席に座る（VPM40）ので、選んでいる席が空いている間に客が来たら、その客の席を選ぶ（下の画面が空席のままにならないように）
          if (this.mode === "live" && !this.phone.fixed && this.sel !== e.tableId && ["empty", "cool"].includes(this.s.tables[this.sel - 1]?.phase)) this.select(e.tableId);
          // 気分の札は隠さず、入店時の言葉を客欄に、注文を聞いたら希望を吹き出しに出す。
          this.remember(e.tableId, welcome || e.line);
          this.log(e.rare ? `${name}が遊びに来た！ ${e.tableId}卓へ` : `${e.tableId}卓　${name}「${e.line}」`);
          break;
        case "left":
          voice("退店", e.line);
          if (this.adam?.table === e.tableId) this.adamRestore();
          this.hit(e.tableId, "off"); this.flashNow("bad"); this.pop(e.tableId, "帰った…", "off");
          this.log(guest.charId ? `${e.tableId}卓　${name}「${e.line}」` : `${e.tableId}卓の${name}が、待ちきれずに帰ってしまいました`);
          break;
        case "order":
          this.se("blip", "order");
          this.log(`${e.tableId}卓　${e.refill ? "おかわりに" : ""}${mixName(e.mix)}を仕込みはじめた`);
          this.addRep(e.tableId, this.repFor(e.rating) + (e.fav ? REP_FAV : 0)); // 評判（VPM20）: ◎＋2・○＋1（雨の営業の◎は＋3）。推しの一台は＋3（#5048）
          if (e.fav) { // 客は名指ししないので、推しが入っていたのは、たまたま。気づけるように知らせる
            const who = this.guestName(s.guests[s.tables[e.tableId - 1].guestId]);
            this.log(`${e.tableId}卓　${who}の推しの一台！ 評判にボーナス`);
            if (!this.tutorial && !this.phone.fixed) this.notice("推しの一台！", `${who}の好きな香り。評判 ＋${REP_FAV}`);
          }
          if (this.adam?.table === e.tableId) this.adamRestore(); // アダムに出したら、ミックス案はもとへ戻る
          if (e.deliciousLie) this.notice("おいしい嘘", `${e.tableId}卓　味の紹介で気分に合う一台に！`);
          else if (e.refill && !e.fav) this.notice("トップ替え、いただきました！", `おかわり ＋${yen(PRICE.top)}`); // 推しの一台と重なったら、推しの知らせを出す
          break;
        case "shuffle": this.se("card", "reload"); this.log(`ミックスをリロードする（${seconds(e.ticks)}秒かかる）`); break;
        case "shuffleDone": this.se("select", "done"); this.log("新しいミックスが並んだ"); this.adamApply(); break;
        case "serve": {
          if (e.deliciousLie) {
            // 注文時に△はすでに評判＋1。○になった差だけを足す。
            this.addRep(e.tableId, this.repFor(e.rating) - this.repFor(e.originalRating));
            this.notice("おいしい嘘", `${e.tableId}卓　${RATE_MARK[e.originalRating]} → ○　味の紹介で気分に合う一台に！`);
          }
          voice("ひと口目", e.line);
          if (e.winterBonus) this.log(`${e.tableId}卓　冬の上乗せ ＋${yen(e.winterBonus)}`);
          this.se(e.grade === "best" ? "perfect" : e.grade === "good" ? "good" : e.grade === "fair" ? "click" : "miss",
            e.grade === "best" ? "serveBest" : e.grade === "good" ? "serveGood" : e.grade === "fair" ? "serveFair" : "serveOff");
          // 流れ: ◎を続けて出すと、言葉が「2連続！」「3連続！」に変わる
          const chained = e.grade === "best" && e.streak >= 2;
          this.hit(e.tableId, chained ? "chain" : e.grade === "best" ? "best" : e.grade === "off" ? "off" : "good");
          this.pop(e.tableId, chained ? `${e.streak}連続！` : e.grade === "best" ? "ぴったり！" : e.grade === "off" ? "ちがうかも" : e.grade === "fair" ? "まあまあ" : "いい感じ", e.grade === "off" ? "off" : e.late >= 3 && e.grade === "best" ? "near" : "best");
          this.say(e.tableId, e.line);
          break;
        }
        case "tend": this.se("coalPlace", "order"); this.hit(e.tableId, "tend"); this.pop(e.tableId, "いい調整", "best"); this.log(`${e.tableId}卓　炭を整えた`); break;
        case "call":
          // 身振りで察する店では、答えるまで店内の声にも正解を出さない。
          if (s.hint === "said") voice("お願い", e.dialogue.said);
          this.log(e.coal ? `${e.tableId}卓　炭を見てほしそうです` : `${e.tableId}卓で、お客さんの様子が変わりました`); break;
        case "care":
          if (s.hint !== "said") voice("お願い", e.said);
          voice("お返事", e.line, e.by && e.reply ? e.by : null);
          this.se(e.ok ? "good" : "miss", e.ok ? "serveGood" : "serveOff");
          if (e.ok) { this.hit(e.tableId, "good"); this.pop(e.tableId, "いいケア", "best"); } else { this.hit(e.tableId, "off"); this.pop(e.tableId, "ちがった…", "off"); }
          // 会話（客の話しかけ → はじめかつむぎの返しの二回。TFL72）: 返しは店の側の言葉なので名前を添え、客の最後の一言は話しかけのまま
          if (e.reply) { this.log(`${e.tableId}卓　${talker(e.by)}${quoted(e.reply)}`); this.remember(e.tableId, e.said); }
          else this.say(e.tableId, e.line);
          break;
        case "callLate": this.pop(e.tableId, "見逃した", "off"); this.log(`${e.tableId}卓の頼みを見逃しました`); break;
        case "drink": this.se("pour", "serveGood"); this.hit(e.tableId, "coin"); this.pop(e.tableId, `＋${yen(PRICE.drink)}`, "coin"); this.log(`${e.tableId}卓　追加ドリンク注文！`); break;
        case "extend": // おかわりも注文と同じく、吸いたい気分を聞いて、並んだミックスから選ぶ
          voice("おかわり", e.line);
          this.hit(e.tableId, "best"); this.pop(e.tableId, "おかわり！", "best");
          this.log(`${e.tableId}卓　おかわりの注文！「${e.line}」`);
          break;
        case "refillMissed": this.pop(e.tableId, "おかわり逃した", "off"); this.log(`${e.tableId}卓　おかわりを聞きそびれて、お会計に`); break;
        case "billReady": voice("お会計", e.line); this.chime(); this.log(`${e.tableId}卓がお会計です`); break; // 会計の客が出たら、チリーン
        case "bill": {
          this.se("money", "serveGood");
          this.hit(e.tableId, "coin");
          this.pop(e.tableId, `＋${yen(e.total)}`, "coin");
          // 会計を確定した時点で卓は空く。片付け中も顔と見送りの言葉を出す。
          const bye = (["good", "max"].includes(e.stage) && floorSmallTalk(s, guest, "bye")) || e.line;
          voice("お見送り", bye);
          if (bye) this.log(`${e.tableId}卓　${name}${quoted(bye)}`);
          break;
        }
        case "close":
          // 閉店時の自動会計では個別の bill が来ない。楽しんでいた客の話は最後まで残す。
          for (const row of s.results) {
            if (row.by !== "close" || !row.grade || !["good", "max"].includes(row.stage)) continue;
            const text = floorSmallTalk(s, s.guests[row.guestId], "bye");
            this.addVoice(row.guestId, row.tableId, "お見送り", text);
          }
          break;
        case "feverReady": this.se("twinkle", "serveGood"); this.log("フィーバーが使えます"); break;
        case "feverEncore": {
          const text = `${e.active ? "" : "次の"}フィーバー＋${FLOOR_ENCORE_SECONDS}秒`;
          this.notice("◎3連続！ アンコール", text);
          this.log(`アンコール！ ${text}`);
          break;
        }
        case "feverStart": this.feverSalesAt = s.sales; this.phone.feverBgm?.(true); break;
        case "feverEnd":
          this.phone.feverBgm?.(false);
          this.se("twinkle", "serveGood");
          this.flashNow("soft");
          this.log(`フィーバーが明けました（＋${yen(Math.max(0, s.sales - this.feverSalesAt))}）`);
          break;
        default: break;
      }
    }
    // 店の売上が区切りをまたいだら知らせる
    const mark = Math.floor(s.sales / SALES_STEP);
    if (mark > this.salesMark && !s.done) this.log(`店の売上が${yen(mark * SALES_STEP)}を超えました`);
    this.salesMark = mark;
  }

  /* ── 画面の書き換え ── */

  /** 気分（＝属性）の札: 色と印と名前。本編の人物も気分（フレーバーは名指ししない・#5048）。 */
  wishChip(order, { refill = false } = {}) {
    const w = WISH[order.wish], label = w.label;
    // 長い名前は、札の幅に収まるよう2行に折る
    return `<span class="fl-wish${[...label].length > 6 ? " long" : ""}" style="--c:${w.color}">${refill ? `<i class="fl-again" aria-label="おかわり">${this.kit.icon("top")}</i>` : ""}${this.kit.icon(WISH_ICON[w.id])}<b>${this.kit.esc(label)}</b></span>`;
  }

  /** 開店前と休止中に並べる、気分の見本: 色の丸の中の大きな印が主で、名前は下に小さく（#4646 A4）。 */
  wishKey(w) {
    return `<span class="fl-wishkey${this.s.climate?.wish === w.id ? " fl-trend" : ""}" style="--c:${w.color}"><i>${this.kit.icon(WISH_ICON[w.id])}</i><small>${this.kit.esc(w.label)}</small></span>`;
  }

  wishesHtml() {
    return `<p class="fl-wishes" aria-label="客の気分は、${WISHES.map((w) => w.label).join("・")}の4つ">${WISHES.map((w) => this.wishKey(w)).join("")}</p>`;
  }

  /** 卓、店内の声、来店図鑑に同じ顔と呼び名を使う。開店前の読み込みは元の抽選で行う。 */
  guestRecord(guest) {
    return this.portraits.get(guest.id) ?? floorGuestVisit(this.venue.id, this.s.seed, guest, this.phone.seenGuests);
  }

  guestName(guest) {
    return guest ? this.guestRecord(guest)?.name ?? guest.name ?? "" : "";
  }

  /** 客の顔の枠（#4985）。気分や卓の状態とは分け、上の卓と下の客欄で同じ色を使う。 */
  guestFrame(guest) {
    if (!guest) return "";
    if (Object.hasOwn(UNUSUAL_GUESTS, guest.art || guest.kind)) return "rare";
    if (guest.charId && this.phone.isKnownCutInGuest?.(guest.charId)) return "cutin";
    return "normal";
  }

  /** 客の顔。本編の人物は顔のアイコン。モブの客は、作り直した絵（VPM29。店・客の種類ごとに数パターン）から、客ごとに決まった1枚
   *  （営業の種・客の ID で選ぶので、同じ客はずっと同じ顔）。作り直した絵が無い種類は、本編の絵。 */
  guestImg(guest) {
    if (guest.charId) return `<img src="${this.guestFace(guest.charId)}" alt="">`;
    if (isFloorExtra(this.venue.id, guest)) return `<img src="${this.kit.esc(floorExtraImage(guest.extraId))}" alt="">`;
    const key = guest.art || guest.kind;
    const unusual = unusualMobUrl(key);
    if (unusual) return `<img src="${unusual}" alt="">`;
    const portrait = this.guestRecord(guest);
    if (portrait) return `<img src="${mobUrl(portrait.idle)}" alt="">`;
    return `<img src="${this.art(`guest-${key}`)}" alt="">`;
  }

  /** 卓の札の上に出る用件: [記号, 言葉, 札の色, 目立たせるか]。押すと進む用件と「おかわり中」を強調する。
   *  用件の無い様子（仕込み中・順番待ち・くつろぎ中）は、卓の札では印だけ（ICON_ONLY_TONES。#4646 A2）。 */
  wantFor(table) {
    const s = this.s, feverOn = table.fever && s.feverLeft > 0;
    switch (table.phase) {
      case "order": return ["order", table.refill ? "おかわり" : "注文", "act", true];
      case "prep": return table.make.active ? ["cook", "仕込み中", "wait", false] : ["queue", "順番待ち", "queue", false];
      case "enjoy":
        if (feverOn) return ["lamp", "フィーバー", "fever", false];
        if (table.call) return s.hint === "said" ? [CALL_ICON[table.call.type], CALLS[table.call.type].label, "act", true] : ["alert", "様子が変だ", "act", true];
        if (floorTendDue(s, table.id)) return ["add", "炭の調整", "tend", true];
        return table.extended ? ["top", "おかわり中", "fine", true] : ["lamp", "くつろぎ中", "fine", false];
      case "bill": return ["bill", "会計", "act", true];
      case "cool": return ["clean", "片付け中", "idle", false];
      default: return ["", "空席", "idle", false];
    }
  }

  /** 席のカード（VPM26・VPM30）: 横長の札。左＝客の顔と席の番号、右＝残り秒か満足の顔（言葉は出さない）。用件がある時は、下の辺に「押す」の札がぶら下がる。
   *  上に少し離して、気分か用件の札（出来事の言葉は、その札の所に少しの間だけ出る）。頼み・会計を待たせている残り秒は、右上の角の赤い札。 */
  syncTable(spot, table) {
    const s = this.s, { icon } = this.kit, k = spot.keys;
    // 来店した時は、カードが弾んで入ってくる
    if (k.phase !== undefined && k.phase !== "order" && table.phase === "order" && !table.refill && !this.phone.fixed) {
      spot.root.dataset.enter = "true";
      this.later(() => { spot.root.dataset.enter = ""; }, 520);
    }
    k.phase = table.phase;
    const guest = table.guestId ? s.guests[table.guestId] : null;
    const want = this.wantFor(table), urgency = floorUrgency(s, table.id);
    const served = table.phase === "enjoy" || table.phase === "bill";
    const stage = guest && served ? floorStage(table.mood) : null;
    const tap = floorTap(s, table.id), need = ["order", "care", "tend", "bill"].includes(tap) ? tap : "";
    Object.assign(spot.root.dataset, {
      phase: table.phase, tone: want[2], need, sel: String(this.sel === table.id), guestFrame: this.guestFrame(guest),
      urgent: urgency > 0.66 ? "high" : urgency > 0.33 ? "mid" : "", mood: stage?.id || "",
    });
    spot.root.style.setProperty("--c", guest ? WISH[guest.order.wish].color : "transparent");
    // 客の顔（全員1枚。#4990）
    const whoKey = guest ? guest.id : "";
    if (k.who !== whoKey) { k.who = whoKey; spot.who.innerHTML = guest ? this.guestImg(guest) : ""; }
    // 上の辺の札: 注文待ちの間は客の気分（色と印と名前）、それ以外は今の様子か用件
    const wantKey = !guest ? "" : table.phase === "order" ? `w/${guest.order.wish}/${table.refill}` : `h/${want[0]}/${want[1]}/${want[2]}`;
    if (k.want !== wantKey) {
      k.want = wantKey;
      // 用件の無い様子は、言葉を出さず色と印だけ（言葉は読み上げに残す。#4646 A2）
      const iconOnly = !want[3] && ICON_ONLY_TONES.has(want[2]);
      spot.want.innerHTML = !wantKey ? "" : table.phase === "order" ? this.wishChip(guest.order, { refill: table.refill })
        : iconOnly ? `<span class="fl-need" data-tone="${want[2]}" data-quiet="true" data-only="icon" role="img" aria-label="${want[1]}">${icon(want[0])}</span>`
        : `<span class="fl-need" data-tone="${want[2]}" data-quiet="${!want[3]}">${icon(want[0])}<b>${want[1]}</b></span>`;
    }
    // 右の上の行: 注文待ちは残り秒、仕込み中は器の印と残り秒（順番待ちは時計の印だけ）、提供後は満足の顔（言葉は出さない。顔の印で分かる）。
    // 頼みと会計の残り秒は、機嫌の下の赤い札に表示する。
    const left = floorWaitLeft(s, table.id);
    const making = table.phase === "prep" && table.make.active;
    const fraction = table.phase !== "prep" ? 1 - urgency : making ? 1 - table.make.left / table.make.total : 0;
    spot.root.style.setProperty("--remaining", `${100 * fraction}%`);
    const count = (table.call || table.phase === "bill") && left != null ? (left > 0 ? String(seconds(left)) : "！") : "";
    const cellKey = table.phase === "order" ? `n${seconds(left)}` : table.phase === "prep" ? (making ? `p${seconds(table.make.left)}` : "queue")
      : stage ? `m${stage.id}` : table.phase === "cool" ? "cool" : "";
    if (k.cell !== cellKey) {
      k.cell = cellKey;
      const mood = stage ? `<img src="${this.art(MOOD_ART[stage.id])}" alt="${stage.label}">` : "";
      spot.cell.innerHTML = table.phase === "order" ? `${icon("clock")}<b>${seconds(left)}</b>`
        : table.phase === "prep" ? (making ? `${icon("cook")}<b>${seconds(table.make.left)}</b>` : icon("clock"))
        : stage ? mood : table.phase === "cool" ? icon("clean") : "";
    }
    if (k.count !== count) { k.count = count; spot.count.innerHTML = count ? `${icon("clock")}<b>${count}</b>` : ""; }
    // 下の辺の「押す」の札（上の画面のカードを押せば進む、と分かるように。VPM26）
    if (k.cue !== need) {
      k.cue = need;
      const CUE = { order: "聞く", care: "聞く", tend: "整える", bill: "会計" };
      spot.cue.innerHTML = need ? `${icon("tap")}<b>${CUE[need]}</b>` : "";
    }
    spot.root.setAttribute("aria-label", `${table.id}卓、${guest ? `${this.guestName(guest)}、` : ""}${want[1]}${need ? "。押すと進む" : ""}`);
  }

  /** 注文中はミックス、頼みには4つの手。手が空いたらほかの卓の声が届く。 */
  syncDeck() {
    const s = this.s, { deck, rows, busy, head } = this.refs, { esc, icon } = this.kit;
    const panel = this.mode === "panel" ? this.panel : null;
    const table = s.tables[(panel?.id ?? this.sel) - 1];
    const order = table.phase === "order" && table.guestId ? s.guests[table.guestId].order : null;
    const spoken = this.syncWho(table);
    const otherLine = (v) => v.table !== table.id || v.text !== spoken;
    const browse = !panel && !order && !this.coach && this.voices.some(otherLine);
    const kind = panel ? (panel.kind === "care" ? "care" : "mix") : browse && !this.showHand ? "voices" : "info";
    const list = kind === "info" || kind === "mix" ? floorHand(s, order) : [];
    const offerLie = kind === "mix" && !s.floorPerks?.autoDeliciousLie && list.some(mix => canIntroduceMix(s, mix.rating));
    this.noMatch = !!order && list.every((mix) => mix.rating === "none");
    let key, html, sub = "";
    if (kind === "voices") {
      key = `voices/${this.voiceNo}/${table.id}/${table.phase}/${spoken}`;
      html = () => {
        // 選択中の客の吹き出しと同じ一言は繰り返さない。
        const lines = this.voices.filter(otherLine);
        return `<ol class="fl-recent">${lines.slice(-2).map((v) => this.voiceHtml(v)).join("")}</ol>`;
      };
    } else if (kind === "care") {
      sub = s.hint === "said" ? "吹き出しとひと言を見て選ぼう" : "しぐさを見て、どうする？";
      key = `care/${panel.id}/${table.call?.type || ""}/${this.coach?.index ?? ""}`;
      html = () => this.panelOptions().map(({ care, action }, i) => {
        const ok = !this.coach || this.coachExpects(action); // チュートリアル: 今の段でやる一つだけを押せる
        return `<button class="fl-opt" data-act="fl-pick" data-i="${i}" aria-label="${care.label}"${ok ? "" : " disabled"}${this.coach && ok ? ` data-coach="true"` : ""}>
          <span class="fl-opt-icon">${careIllustration(care.id)}</span><span class="fl-opt-text"><b>${care.short}</b></span></button>`;
      }).join("");
    } else {
      const live = kind === "mix"; // 注文を聞いている間だけ、押して出せる
      const adam = !!this.adam?.saved;
      const guest = live && !this.tutorial && !adam ? s.guests[table.guestId] : null;
      const sizes = guest?.wantRich ? [3] : guest && floorMixPreference(this.rules, guest)?.sizes;
      sub = adam ? "アダムの前では、ダブルアップル一択" : live
        ? this.noMatch ? "合うものがない時はリロード" : `${table.id}卓に出す　◎ ぴったり　○ 合う　△ 代替`
        : ""; // 「聞く」で注文を確認・卓をタップして注文を聞こう、は卓の「聞く」で分かるので出さない（TRIM15）
      if (sizes && !this.noMatch) sub = `${table.id}卓　◎・○の${sizes.join("〜")}種で満足度アップ`;
      if (offerLie) sub = panel.deliciousLie ? "△・×を選ぶと発動" : "△・×を○に（1回）";
      key = `${kind}/${adam}/${s.hand.join(",")}/${order?.wish || ""}/${table.id}/${this.coach?.index ?? ""}/${browse}/${offerLie}/${!!panel?.deliciousLie}/${sizes}`;
      html = () => list.map((mix, i) => {
        const ok = !live || !this.coach || this.coachExpects({ type: "order", tableId: table.id, mix: mix.id }); // チュートリアル: 今の段でやる一つだけを押せる
        const len = [...mix.name].length;
        const preferred = sizes?.includes(mix.flavors.length) && (mix.rating === "best" || mix.rating === "good");
        return `<button class="fl-opt" style="--flavor:${WISH[mix.main].color}" data-act="fl-pick" data-i="${i}" data-rating="${mix.rating || ""}" data-len="${len >= 11 ? "xxl" : len >= 10 ? "xl" : len >= 9 ? "l" : len >= 8 ? "m" : len >= 7 ? "s" : ""}"
          aria-label="${mix.full}、${WISH[mix.main].label}${mix.sub !== mix.main ? `・${WISH[mix.sub].label}` : ""}${mix.rating ? `、${table.id}卓に${RATE_MARK[mix.rating]}` : ""}${preferred ? `、好みの${mix.flavors.length}種で満足度アップ` : ""}"${live && !ok ? " disabled" : ""}${live && this.coach && ok ? ` data-coach="true"` : ""}>
          <span class="fl-opt-note">${WISH[mix.main].label}${preferred ? `<strong>${mix.flavors.length}種↑</strong>` : ""}<small>${seconds(floorMixTicks(s, mix.id))}秒</small></span>
          ${attrHtml(this.art, mix.id)}<span class="fl-opt-text"><b>${esc(mix.name)}</b></span>${mix.single ? "" : `<small class="fl-opt-recipe" style="--n:${[...mix.recipe.join("・")].length}">${mix.recipe.map(esc).join("・")}</small>`}
          ${mix.rating ? `<i class="fl-opt-rate" data-rating="${mix.rating}"><svg viewBox="0 0 24 24" aria-hidden="true">${RATE_SVG[mix.rating]}</svg></i>` : ""}</button>`;
      }).join("") + Array.from({ length: Math.max(0, this.handSize - list.length) }, () =>
        `<span class="fl-opt fl-opt-used" role="img" aria-label="出した枠。リロードで復活">${icon("shuffle")}</span>`).join("")
        + Array.from({ length: HAND_MAX - this.handSize }, (_, i) =>
        `<span class="fl-opt fl-opt-locked" role="img" aria-label="ミックス${this.handSize + i + 1}枠目は未解放">${icon("lock")}</span>`).join("");
    }
    if (deck.dataset.key !== key) {
      deck.dataset.key = key;
      deck.dataset.kind = kind;
      deck.dataset.adam = String(kind !== "care" && !!this.adam?.saved);
      rows.innerHTML = html();
      deck.dataset.slots = String(this.handSize);
      head.firstElementChild.textContent = kind === "voices" ? "店内の声" : kind === "care" ? "どう応える？" : "ミックス";
      head.querySelector("small").textContent = sub;
      const lie = head.querySelector('[data-act="fl-lie"]');
      lie.hidden = !offerLie;
      lie.setAttribute("aria-pressed", String(!!panel?.deliciousLie));
      const view = head.querySelector('[data-act="fl-view"]');
      view.hidden = !browse;
      view.innerHTML = kind === "voices" ? `${icon("order")}ミックスを見る` : `${icon("talk")}店内の声`;
    }
    deck.style.setProperty("--c", table.guestId ? WISH[s.guests[table.guestId].order.wish].color : "transparent");
    if (panel) this.syncCursor();
    // 入れ替えの最中は、ミックスを出せない（一覧を隠して、進みを出す）
    const wait = floorShuffleLeft(s);
    deck.dataset.busy = String(wait > 0 && kind !== "care");
    busy.querySelector(".fl-busy-bar i").style.transform = `scaleX(${(1 - wait / floorVenueShuffleTime(s)).toFixed(2)})`; // 仕事が早い（盤）で1秒
    busy.querySelector("small").textContent = wait > 0 ? `あと${seconds(wait)}秒` : "";
    const chip = this.el.querySelector(".fl-chip-shuffle");
    if (chip) {
      chip.disabled = wait > 0 || kind === "care";
      chip.dataset.wait = String(wait > 0);
      chip.querySelector("span").textContent = wait > 0 ? `あと${seconds(wait)}秒` : "リロード";
      // 選んでいる卓の注文に合う一台が並んでいない時は、シャッフルを光らせる
      chip.dataset.call = String(wait === 0 && !!this.noMatch);
    }
  }

  /** 客の一言が無い時に出す、その卓の様子（短い一行）。 */
  stateLine(table) {
    const s = this.s;
    switch (table.phase) {
      case "order": return table.refill ? "おかわりの注文を待っています" : "注文を待っています";
      case "prep": return table.make.active ? `${mixName(table.mix)}を仕込んでいます` : "仕込みの順番を待っています";
      case "enjoy": return table.call ? "様子が変わりました" : table.fever && s.feverLeft > 0 ? "最高の居心地で、くつろいでいます" : floorTendDue(s, table.id) ? "炭が減ってきました" : "くつろいでいます";
      case "bill": return "お会計を待っています";
      case "cool": return "片付けています";
      default: return "お客さんを待っています";
    }
  }

  /** 下の画面のいちばん上: 選んでいる卓の客（顔・卓番号・呼び名・気分か用件か吸っている一台・満足）と、客の一言。
   *  用件がある卓（聞いていない時）は、右に押す所（聞く・整える・会計）。上の卓のボックスを押すのと同じ。 */
  syncWho(table) {
    const s = this.s, { who } = this.refs, { icon, esc } = this.kit;
    if (this.panel?.locked) return; // 頼みの判定（◎ ×）を見せている間は、そのまま
    const guest = table.guestId ? s.guests[table.guestId] : null;
    const asking = this.mode === "panel" && this.panel?.id === table.id ? this.panel.kind : "";
    const tap = floorTap(s, table.id), want = this.wantFor(table);
    const need = !asking && ["order", "care", "tend", "bill"].includes(tap) ? tap : "";
    const served = !!guest && (table.phase === "enjoy" || table.phase === "bill");
    const stage = served ? floorStage(table.mood) : null;
    const shuffling = need === "order" && floorShuffleLeft(s) > 0;
    const total = table.phase === "bill" ? floorBill(s, table.id)?.total || 0 : 0;
    const glow = !!need && !!this.coach && !this.coach.step.talk && this.coachTable() === table.id;
    const said = this.said[table.id];
    const call = tap === "care" ? floorCallLine(s, table.id) : null;
    const sight = call && s.hint !== "said";
    // 会計を選ぶと卓はすぐ空くので、送り出した人の声を片付け中も残す。
    const goodbye = table.phase === "cool" && this.departure[table.id];
    const speaker = guest || (goodbye && s.guests[goodbye.guestId]);
    const text = call ? (sight ? call.sight : call.said)
      : table.phase === "order" && asking ? table.line || guest.order.quote
      : table.refill && table.phase === "order" ? guest.order.quote
      : table.phase === "bill" ? table.line
      : goodbye ? goodbye.text
      : guest && said?.guestId === guest.id ? said.text : table.line;
    const lead = text ? (sight ? text : quoted(text)) : this.stateLine(table);
    const key = [table.id, table.phase, speaker?.id || "", tap, need, asking, want[1], want[2], total, lead, stage?.id || "", table.mix || "", shuffling, glow,
      guest?.order.wish || "", table.refill, table.make?.active ?? ""].join("/");
    who.dataset.guestFrame = this.guestFrame(speaker);
    if (who.dataset.key === key) return text;
    who.dataset.key = key;
    who.dataset.verdict = "";
    who.dataset.guest = String(!!speaker);
    // 札: 注文の気分／押すと進む用件（頼み・炭の調整・会計）／仕込み中／吸っている一台
    const chip = !guest ? "" : table.phase === "order" ? this.wishChip(guest.order, { refill: table.refill })
      : ["care", "tend", "bill"].includes(tap) ? `<span class="fl-need" data-tone="${want[2]}">${icon(want[0])}<b>${want[1]}</b></span>`
      : table.phase === "prep" ? `<span class="fl-need" data-tone="wait">${icon("cook")}<b>${table.make.active ? "仕込み中" : "順番待ち"}</b></span>`
      : served && table.mix ? `<span class="fl-mixchip">${attrHtml(this.art, table.mix)}<b>${esc(mixName(table.mix))}</b></span>` : "";
    const side = total ? `<em>${icon("coins")}${yen(total)}</em>` : "";
    const mood = stage ? `<img class="fl-guest-mood" src="${this.art(MOOD_ART[stage.id])}" alt="${stage.label}">` : "";
    const GO = { order: ["order", "聞く"], care: ["ask", "聞く"], tend: ["add", "整える"], bill: ["bill", "会計"] };
    const go = need ? `<button class="fl-go" data-act="fl-table" data-id="${table.id}" data-need="${need}"${shuffling ? " disabled" : ""}${glow ? ` data-coach="true"` : ""}>${icon(GO[need][0])}<b>${shuffling ? "リロード中" : GO[need][1]}</b></button>` : "";
    const name = speaker ? esc(this.guestName(speaker)) : table.phase === "cool" ? "片付け中" : "空席";
    who.innerHTML = `<span class="fl-guest-seat">
        <b class="fl-guest-no" aria-label="${table.id}卓"><span>${table.id}</span></b>
        ${mood}<i class="fl-guest-mark" aria-hidden="true"></i>
      </span>
      ${speaker ? `<span class="fl-guest-face">${this.guestImg(speaker)}</span>` : ""}
      <div class="fl-guest-side">
        <div class="fl-guest-top"><b class="fl-guest-name">${name}</b>${chip}${side}</div>
        <p class="fl-quote" data-sight="${!!sight || !text}">${esc(lead)}</p>
      </div>${go}`;
    return text;
  }

  /* ── 評判（VPM20・VPM27。試作だけの決まり）: ◎○を出すと上がる。店の評判として、営業をまたいで積み上がる（ゲージは無い）。
     積み上がった評判で、客が増える（25ごとに一人）・本編の人物が来る（10から）。営業の途中で届いた時は、取っておいた客がその場で来る ── */

  /** 一台を出した時の評判（推しの上乗せは別）。雨の営業の◎は、REP_RAIN だけ多い（RNY01） */
  repFor(rating, s = this.s) {
    return (REP_GAIN[rating] || 0) + (rating === "best" && floorRainNight(s) ? REP_RAIN : 0);
  }

  /** 営業の途中から開いた見本の評判（出した数から数え直す）。 */
  repTotal(s) {
    return s.counts.best * this.repFor("best", s) + s.counts.good * this.repFor("good", s) + (s.counts.fair || 0) * this.repFor("fair", s) + (s.counts.fav || 0) * REP_FAV;
  }

  addRep(tableId, gain) {
    if (!gain || this.tutorial) return;
    const before = this.rep;
    this.rep += gain;
    this.repGain += gain;
    this.saveRep();
    this.pop(tableId, `評判 ＋${gain}`, "rep");
    this.fly(tableId);
    // レア客の解放はシフト開始時点の評判だけで判定する（営業中の到達では解放しない）ため、ここでは戻さない
    if (Math.floor(this.rep / REP_STEP) > Math.floor(before / REP_STEP) && this.held.guests.length) this.repCome(this.held.guests.shift(), false);
    this.syncRep(true);
  }

  /** 評判が届いた: 取っておいた客足分の客を、来店の列へ戻す。ラストオーダーの後は来ない（次の営業から）。レア客は開始時点の判定のみで、ここでは戻さない。 */
  repCome(id, rare) {
    const s = this.s;
    if (s.done || s.length - s.t < this.rules.lastCall + 4) { this.log("店の評判が上がりました"); return; }
    s.guests[id].arrive = s.t + 3; // 少しして、店に来る
    const at = s.upcoming.findIndex((x) => s.guests[x].arrive > s.guests[id].arrive);
    if (at < 0) s.upcoming.push(id); else s.upcoming.splice(at, 0, id);
    const name = s.guests[id].name;
    this.log(rare ? `評判を聞いて、${name}が遊びに来ます` : "評判が広まって、お客さんが増えます");
    if (!this.phone.fixed) this.later(() => this.notice("評判が広まった！", rare ? `${name}が、遊びに来る` : "客足アップ。お客さんが、もう一人"), 500);
  }

  syncRep(bump = false) {
    const r = this.refs?.rep;
    if (!r) return;
    r.num.textContent = String(this.rep);
    r.root.setAttribute("aria-label", `店の評判 ${this.rep}`);
    if (bump && !this.phone.fixed) { r.root.dataset.bump = "false"; void r.root.offsetWidth; r.root.dataset.bump = "true"; }
  }

  /* ── アダムのダブルアップル（VPM28。試作専用）: アダムの注文を選んでシャッフルすると、入れ替えが済んだ時に、ミックス案がすべてダブルアップルになる。
     アダムに出したら（または帰ったら）、もとの並び（その時のシャッフルで並んだもの）へ戻る。本編の規則は変えていない（並んでいる案を、試作の側で差し替えるだけ） ── */

  adamApply() {
    const a = this.adam, s = this.s;
    if (!a || a.saved) return;
    const table = s.tables[a.table - 1];
    if (table.phase !== "order" || s.guests[table.guestId]?.charId !== "adam") { this.adam = null; return; }
    a.saved = [...s.hand];
    s.hand = s.hand.map(() => ADAM_MIX);
    this.log("ミックス案が、ぜんぶダブルアップルになった");
    if (!this.phone.fixed) this.later(() => this.notice("ダブルアップル一択", "アダムの前では、ほかの案が消えた"), 200);
  }

  adamRestore() {
    const a = this.adam;
    this.adam = null;
    if (!a?.saved) return;
    this.s.hand = [...a.saved];
    this.log("ミックス案が、もとに戻った");
  }

  /** 評判の星が、卓から評判の所へ飛ぶ。 */
  fly(tableId) {
    if (this.phone.fixed || this.reduce || !this.refs) return;
    const base = this.el.getBoundingClientRect(), from = this.refs.tables[tableId - 1].root.getBoundingClientRect(), to = this.refs.rep.num.getBoundingClientRect();
    const x0 = from.left + from.width / 2 - base.left, y0 = from.top + from.height / 2 - base.top, x1 = to.left + to.width / 2 - base.left, y1 = to.top + to.height / 2 - base.top;
    const node = Object.assign(document.createElement("i"), { className: "fl-fly", innerHTML: this.kit.icon("star") });
    this.el.append(node);
    node.animate([{ transform: `translate(${x0}px, ${y0}px) scale(1.5)`, opacity: 1 }, { transform: `translate(${(x0 + x1) / 2}px, ${Math.min(y0, y1) - 26}px) scale(1.2)`, opacity: 1, offset: 0.55 },
      { transform: `translate(${x1}px, ${y1}px) scale(0.7)`, opacity: 0.9 }], { duration: 560, easing: "ease-in-out" }).onfinish = () => node.remove();
  }

  // はじめの印（VPM23。選んでいる席のカードの左下にいた、はじめの小さな顔）は、VPM38 で外した（オーナー「はじめの○アイコンはいらない」）。選んでいる席は、カードの白い枠で分かる

  sync() {
    const s = this.s, r = this.refs;
    if (!r) return;
    s.tables.forEach((table, i) => this.syncTable(r.tables[i], table));
    this.syncDeck();
    this.syncRep();
    r.clock.textContent = floorTimeLeft(s);
    r.timebar.style.transform = `translateX(${(-100 * Math.min(1, s.t / s.length)).toFixed(1)}%)`;
    const leftTicks = s.length - s.t, leftSec = seconds(leftTicks);
    // 空いている中央にだけ出す。注文や休止中は実時間を数えず、営業の時計と一緒に止める。
    const dial = r.countdown;
    dial.hidden = !!this.coach || s.done || leftSec <= 0 || leftSec > 10;
    if (!dial.hidden && dial.dataset.second !== String(leftSec)) {
      dial.dataset.second = String(leftSec);
      dial.dataset.last = String(leftSec <= 3);
      dial.style.setProperty("--seconds", leftSec);
      dial.querySelector("b").replaceWith(Object.assign(document.createElement("b"), { textContent: String(leftSec) }));
    }
    Object.assign(this.el.dataset, { late: String(leftTicks <= 60), final: String(leftSec <= 10 && !s.done), flMode: this.mode, coach: String(!!this.coach) });
    if (r.sales.dataset.value !== String(s.sales)) {
      if (r.sales.dataset.value !== undefined) { r.sales.dataset.bump = "false"; void r.sales.offsetWidth; r.sales.dataset.bump = "true"; }
      r.sales.dataset.value = String(s.sales);
      this.rollSales(s.sales);
    }
    // いまの調子: いま締めたらどの評価か。段が変わったら、ゲージが光って、出来事の行で知らせる
    const outlook = s.done ? null : floorOutlook(s);
    r.rank.textContent = outlook?.rank || "";
    if (outlook) {
      r.outlook.lastElementChild.style.width = `${outlook.score}%`;
      r.outlook.dataset.rank = outlook.rank;
      r.outlook.setAttribute("aria-label", `いまの調子: ${outlook.stamp}`);
      if (!this.lastOutlook) this.lastOutlook = outlook.rank;
      else if (this.lastOutlook !== outlook.rank && s.t - this.outlookAt >= 8) {
        this.lastOutlook = outlook.rank; this.outlookAt = s.t;
        this.log(`いまの調子：${outlook.stamp}`);
      }
    }
    // ラストオーダー（新しい客が来なくなる時）は、まん中の札で知らせる
    if (!this.lastCalled && leftTicks <= this.rules.lastCall && !s.done && this.mode === "live" && !this.tutorial) {
      this.lastCalled = true;
      if (leftTicks > this.rules.lastCall - 4 && !this.phone.fixed) { this.notice("ラストオーダー", "新しい来店は、ここまで"); this.log("ラストオーダーです"); }
    }
    this.syncFever();
    // 日が暮れたら、店内の絵を夜へ（昼から夜まで通しの店番）
    if (!this.duskShown && floorDusk(s)) {
      this.duskShown = true;
      r.room.dataset.dusk = "true";
      if (!s.done) this.log(this.venue.duskLog || "外が暗くなってきた。夜の客が入りはじめる");
    }
    const hint = floorHint(s);
    this.hint = hint;
    for (const spot of r.tables) spot.root.dataset.guide = String(s.level === 0 && !this.coach && String(hint.tableId) === spot.root.dataset.id);
    this.placeCoachSpot();
  }

  /** 発動中はチップに残り時間とバーを出し、その間の売上を数える。 */
  syncFever() {
    const s = this.s, chip = this.el.querySelector(".fl-chip-fever");
    const on = s.feverLeft > 0, ready = floorFeverReady(s), usable = !on && ready && s.tables.some((t) => t.phase === "enjoy");
    this.el.dataset.fever = on ? "on" : ready ? "ready" : "";
    if (!chip) return;
    chip.disabled = on || !usable || !!this.coach?.step.talk; // フィーバーの間は押せない（切れるまで終了できない。VPM27）
    chip.dataset.usable = String(on || usable);
    chip.dataset.streak = String(Math.min(3, Math.max(0, s.streak - 1)));
    // 発動中だけ残り時間のバーに切り替える。満タン発動の長い回は、その回の総刻み数（feverSpan）で割る。
    const progress = on ? s.feverLeft / (s.feverSpan || this.rules.fever) : s.fever / floorFeverMax;
    chip.querySelector(".fl-fever-fill").style.transform = `scaleX(${progress})`;
    const gain = Math.max(0, s.sales - this.feverSalesAt);
    const encore = on && s.feverEncore === "active" && seconds(s.feverLeft) <= FLOOR_ENCORE_SECONDS;
    chip.querySelector("b").textContent = encore ? "アンコール" : "フィーバー";
    const stocks = Math.floor(s.fever / floorFeverCost);
    chip.querySelector("small").textContent = on ? `あと${seconds(s.feverLeft)}秒` : !usable && ready ? "待機" : ready ? `×${stocks}` : `${Math.floor(s.fever)}/${floorFeverCost}`;
    chip.setAttribute("aria-label", on ? `${encore ? "アンコール" : "フィーバー"}中、あと${seconds(s.feverLeft)}秒、発動中の売上は${yen(gain)}`
      : `${ready ? "フィーバーを使う" : "フィーバー"}、ゲージ残り${Math.round(progress * 100)}％${s.feverEncore === "ready" ? `、次は${FLOOR_ENCORE_SECONDS}秒延長` : ""}`);
  }

  /** 売上の数字は、増えた分だけ回って上がる。 */
  rollSales(to) {
    cancelAnimationFrame(this.salesRaf);
    const from = this.salesShown, start = performance.now(), ms = this.reduce || this.phone.fixed ? 0 : 420;
    const step = (now) => {
      const k = ms ? Math.min(1, (now - start) / ms) : 1;
      this.salesShown = Math.round(from + (to - from) * (1 - (1 - k) ** 3));
      this.refs.sales.textContent = this.salesShown.toLocaleString("ja-JP");
      if (k < 1 && !this.dead) this.salesRaf = requestAnimationFrame(step);
    };
    step(start);
  }

  /* ── いちばん下の段（押す所）: 店でも、注文・頼みを聞いている間も、シャッフル・フィーバー・休止（「あとで」は無い。VPM24）／開店前＝遊び方・開店する／精算＝次へ ── */

  renderActs() {
    const { icon } = this.kit, mode = this.mode;
    const act = (id, name, label, cls = "") => `<button class="fl-act ${cls}" data-act="${id}" aria-label="${label}">${name ? icon(name) : ""}<span>${label}</span></button>`;
    const shuffle = act("fl-shuffle", "shuffle", "リロード", "fl-chip-shuffle fl-gold");
    const fever = `<button class="fl-act fl-chip-fever" data-act="fl-fever" aria-label="フィーバー"><img class="fl-lamp" src="${this.art("lamp-on")}" alt=""><span class="fl-fever-main"><span class="fl-fever-name"><b>フィーバー</b><small></small></span>
      <span class="fl-fever-gauge"><i class="fl-fever-fill"></i>${[1, 2].map((n) => `<u style="left:${n * floorFeverCost / floorFeverMax * 100}%"></u>`).join("")}</span></span></button>`;
    const pause = act("fl-pause", "pause", "休止", "sub small");
    let html;
    if (mode === "intro") html = `${this.tutorial || (this.main && !this.main.offerTutorial) ? "" : act("fl-howto", "practice", "店番の練習", "sub")}${act("fl-start", "", this.tutorial ? "はじめる" : "開店する", "primary")}`;
    else if (mode === "result") html = act("fl-result-next", "", this.resultPage === 0 ? "営業記録と日当を見る" : "シフトを終える", "primary");
    else if (mode === "pause") html = "";
    else if (this.coach?.step.talk) {
      const step = this.coach.step;
      html = `${step.focus?.[0] === "fever" ? fever : ""}${act("fl-coach", "", step.id === "done" ? "本番へ" : "次へ", "primary")}${pause}`;
    }
    else html = `${shuffle}${fever}${pause}`;
    const key = `${mode === "panel" ? "live" : mode}/${this.coach?.step.talk ? this.coach.step.id : ""}/${this.tutorial}/${this.resultPage}`;
    if (this.refs.acts.dataset.key !== key) { this.refs.acts.dataset.key = key; this.refs.acts.innerHTML = html; }
    this.refs.acts.dataset.mode = mode;
    this.coachFocus();
  }

  setMode(mode) {
    this.mode = mode;
    this.el.dataset.flMode = mode;
    this.renderActs();
    this.renderLayer();
    this.sync();
    this.lastAt = performance.now();
  }

  /* ── 操作 ── */

  select(id) {
    if (id !== this.reopen) this.reopen = 0;
    this.sel = id;
    for (const spot of this.refs.tables) spot.root.dataset.sel = String(spot.root.dataset.id === String(id));
    this.syncDeck(); // 下の画面を、その卓のものに替える
  }

  /** 卓を押した（上の卓のボックス・下の画面の大きな札で同じ）: 下の画面がその卓のものに替わり、用件があれば進む。
   *  注文・頼みは、客の一言を読んで選ぶ（その間、店の時間は止まる）。炭の調整・会計は、押したらその場で済む。 */
  tapTable(id) {
    if (this.band) return;
    if (this.mode === "panel") {
      // 聞いている途中で別の卓を押したら、そちらへ移る（判定を見せている間と、チュートリアルの間は移らない）
      if (id === this.panel.id || this.panel.locked) return;
      if (this.coach) { this.coachNudge(); return; }
      this.closePanel();
    }
    if (this.mode !== "live") return;
    const s = this.s, tap = floorTap(s, id);
    // チュートリアル: 今の段で指している卓の、その用件だけを受ける
    if (this.coach) {
      const want = this.coach.step.expect;
      const ok = !!want && want.tableId === id && (tap === "order" || tap === "care" ? this.coachOpens(tap, id) : tap === want.type);
      if (!ok) { this.coachNudge(); return; }
    }
    this.select(id);
    // 入れ替えの最中は、ミックスを出せない（その間に、ほかの卓を見る）
    if (tap === "order" && floorShuffleLeft(s) > 0) { this.pop(id, "リロード中…"); return; }
    if (tap === "order" || tap === "care") { this.openPanel(tap, id); return; } // 読んで選ぶもの（その間、時間は止まる）
    if (tap === "bill") { this.perform({ type: "bill", tableId: id }); return; }
    if (tap === "tend") { this.perform({ type: "tend", tableId: id }); return; }
  }

  followHint() {
    if (this.mode !== "live" || !this.hint) return;
    if (this.hint.kind === "feverReady") return this.useFever();
    if (this.hint.tableId) this.select(this.hint.tableId);
  }

  doShuffle() {
    const id = this.panel?.id ?? this.sel, target = this.s.tables[id - 1];
    const forAdam = !this.main && target.phase === "order" && this.s.guests[target.guestId]?.charId === "adam";
    if (this.band || this.panel?.kind === "care") return;
    if (!this.perform({ type: "shuffle", tableId: this.sel })) { this.nudge(this.el.querySelector(".fl-chip-shuffle")); return; }
    this.adam = forAdam ? { table: id, saved: null } : null; // アダムの注文を選んでシャッフルしたら、入れ替えが済んだ時にダブルアップルだけになる（VPM28）
    // 入れ替えには時間がかかるので、聞いている画面はいったん閉じて、店の時間を流す（その間に、ほかの卓を見られる）。済んだら、同じ卓の注文へ戻る
    if (this.mode === "panel" && this.panel?.kind === "order") { const at = this.panel.id; this.closePanel(); this.reopen = at; }
    else { if (floorTap(this.s, this.sel) === "order") this.reopen = this.sel; this.syncDeck(); }
  }

  useFever() {
    if (this.mode !== "live" || this.band) return;
    if (this.s.feverLeft > 0) { this.nudge(this.el.querySelector(".fl-chip-fever")); return; } // 切れるまで終了できない
    if (!this.perform({ type: "fever" })) { this.nudge(this.el.querySelector(".fl-chip-fever")); return; }
    if (this.s.done) return;
    // 突入の演出: 時間を止めて、帯を出す
    const targets = this.s.tables.filter((t) => t.fever).map((t) => `${t.id}卓`);
    const sub = this.s.feverEncore === "active" ? `${targets.join("・")}　アンコール＋${FLOOR_ENCORE_SECONDS}秒` : `${targets.join("・")}が最高の居心地！`;
    this.cutin("FEVER TIME!", sub, "fever");
    this.log("フィーバー！");
  }

  nudge(node) {
    if (!node) return;
    node.classList.remove("fl-nudge"); void node.offsetWidth; node.classList.add("fl-nudge");
  }

  onClick(event) {
    const hit = event.target.closest("[data-act]");
    if (!hit || !this.el.contains(hit)) return false;
    const act = hit.dataset.act;
    this.keyNav = false;
    this.unlockAudio();
    if (this.band) return true;
    if (act === "fl-back") this.leavePanel();
    else if (act === "fl-view") { this.showHand = !this.showHand; this.syncDeck(); }
    else if (act === "fl-lie" && !hit.hidden && this.mode === "panel" && this.panel.kind === "order") {
      this.panel.deliciousLie = !this.panel.deliciousLie;
      this.se("select");
      this.syncDeck();
    }
    else if (act === "fl-table") this.tapTable(Number(hit.dataset.id));
    else if (act === "fl-pick") this.pickRow(Number(hit.dataset.i));
    else if (act === "fl-shuffle") this.doShuffle();
    else if (act === "fl-fever") { if (this.leavePanel()) this.useFever(); }
    else if (act === "fl-pause") { if (this.leavePanel() && !this.band) this.setModePause("pause"); }
    else if (act === "fl-howto") { if (this.phone.onHowto) this.phone.onHowto(); else this.startTutorial(); } // 本編はチュートリアルを開いてから、同じ一日をやり直す
    else if (act === "fl-start") this.start();
    else if (act === "fl-result-next") this.resultNext();
    else if (act === "fl-coach") this.coachTalkDone();
    else if (act === "fl-pause-pick") { this.pausePick = Number(hit.dataset.i); this.pauseChoose(); }
    else return false;
    return true;
  }

  /** 聞いている途中でフィーバー・休止を押した時は、いったん店へ戻る（判定を見せている間と、チュートリアルの間は戻らない）。 */
  leavePanel() {
    if (this.mode === "panel") {
      if (this.panel?.locked) return false;
      if (this.coach) { this.coachNudge(); return false; }
      this.closePanel();
    }
    return this.mode === "live";
  }

  /** 下の画面の札（ミックス案・頼みの手）を押した: 聞いている間は、その札で決める。聞いていない時のミックス案は、見るだけ（卓を押して注文を聞く）。 */
  pickRow(index) {
    if (this.mode === "live" && !this.band) {
      if (floorTap(this.s, this.sel) === "order" && !floorShuffleLeft(this.s)) this.tapTable(this.sel);
      else this.nudge(this.refs.rows.children[index]);
      return;
    }
    if (this.mode !== "panel" || !this.panel) return;
    if (!this.panel.locked) this.panel.cursor = index;
    this.choose();
  }

  move(dir) {
    this.keyNav = true; // 矢印キーで選んでいる間だけ、選んでいる札に枠を出す
    if (this.mode === "panel") {
      if (this.panel.locked) return;
      const n = this.panelOptions().length;
      if (!n) return; // 手札0枚など、選べる札が無い時は動かさない（% 0 で NaN になるのを防ぐ）
      this.panel.cursor = (this.panel.cursor + (dir === "down" || dir === "right" ? 1 : n - 1)) % n;
      this.syncCursor();
      return;
    }
    if (this.mode === "pause") {
      if (dir !== "up" && dir !== "down") return;
      const n = this.pauseOptions().length;
      this.pausePick = (this.pausePick + (dir === "down" ? 1 : n - 1)) % n;
      this.renderLayer();
      return;
    }
    if (this.mode !== "live") return;
    // 左右で隣の卓へ順に（5卓の次は1卓）。上下で上の段と下の段を移る
    if (dir === "left" || dir === "right") { this.select((this.sel - 1 + (dir === "right" ? 1 : this.rules.tableCount - 1)) % this.rules.tableCount + 1); return; }
    const upper = UPPER.includes(this.sel);
    if ((dir === "down") === upper) {
      const to = this.back[this.sel] && UPPER.includes(this.back[this.sel]) !== upper ? this.back[this.sel] : ROW_MATE[this.sel];
      this.back[to] = this.sel;
      this.select(to);
    }
  }

  /** PC のキー（矢印＝卓を選ぶ／一覧の札を選ぶ、Enter＝進める）のほか: F＝フィーバー、S＝シャッフル、Esc＝休止／接客の画面を閉じる（本編の PC 操作と同じ）。 */
  onKey(key) {
    if (this.band) return false;
    const k = key.toLowerCase();
    if (k === "f") { this.useFever(); return true; }
    if (k === "s" && (this.mode === "live" || this.panel?.kind === "order")) { this.doShuffle(); return true; }
    if (key === "Escape") {
      if (this.mode === "panel") this.closePanel();
      else if (this.mode === "pause" && this.pauseKind === "help") this.setModePause("pause");
      else if (this.mode === "pause") this.resume();
      else if (this.mode === "live") this.setModePause("pause");
      return true;
    }
    return false;
  }

  /** Enter（PC）: 選んでいる卓の用件を進める。用件が無ければ、はじめの心の声が指す卓へ移る。 */
  pressA() {
    if (this.band) return;
    if (this.mode === "intro") { this.unlockAudio(); return this.start(); }
    if (this.mode === "panel") return this.choose();
    if (this.mode === "pause") return this.pauseChoose();
    if (this.mode === "result") return this.resultNext();
    if (this.mode !== "live") return;
    if (this.coach?.step.talk) return this.coachTalkDone();
    const busy = ["order", "care", "tend", "bill"].includes(floorTap(this.s, this.sel));
    if (busy || !this.hint?.tableId || this.hint.tableId === this.sel) this.tapTable(this.sel); else this.followHint();
  }

  /* ── 注文・頼みを聞いている間（本編の「接客の画面」）: 下の画面が、その卓の客の一言と、選ぶ札（ミックス案／4つの手）に替わる。
     上の店内はそのまま見えている（選んでいる卓だけ明るい）。聞いている間、店の時間は止まる（本編と同じ） ── */

  panelOptions() {
    const s = this.s, table = s.tables[this.panel.id - 1], guest = s.guests[table.guestId];
    if (this.panel.kind === "order") return floorHand(s, guest?.order).map((mix) => ({
      mix, action: { type: "order", tableId: table.id, mix: mix.id, deliciousLie: !!this.panel.deliciousLie },
    }));
    // 温度調整（VPM24）: 煙が薄い時は炭を足し、熱い時は下ろす。本編の2つの手のうち、その頼みに合う方を出す（ほかの頼みなら、外れ）
    const heat = table.call?.type === "harsh" ? "ease" : "add";
    return CARE.map((care) => ({ care, action: { type: "care", tableId: table.id, verb: care.id === "heat" ? heat : care.id } }));
  }

  openPanel(kind, id, { quiet = false } = {}) {
    if (this.coach?.step.expect?.panel === kind && this.coach.step.expect.tableId === id) this.coachNext(); // 卓を開く段は、開いたら次へ
    this.showHand = false;
    this.panel = { kind, id, cursor: 0, locked: false };
    // 矢印キーの印は、はじめ、いちばん合う一台に置く（頼みは上から）
    if (kind === "order") {
      const opts = this.panelOptions();
      const best = opts.findIndex((o) => o.mix.rating === "best"), good = opts.findIndex((o) => o.mix.rating === "good");
      this.panel.cursor = best >= 0 ? best : good >= 0 ? good : 0;
    }
    this.sel = id;
    if (quiet) { this.mode = "panel"; return; }
    this.refs.band.dataset.on = "false"; this.refs.notice.dataset.on = "false";
    this.setMode("panel");
  }

  closePanel() {
    clearTimeout(this.verdictTimer);
    const id = this.panel?.id;
    this.panel = null;
    this.refs.who.dataset.key = ""; // 判定の印を出していたら、消して書き直す
    this.setMode("live");
    // チュートリアルで次に指す卓があれば、そこを選んでおく
    const next = this.coachTable() || id;
    if (next) this.select(next);
  }

  /** 矢印キーで選んでいる札（PC）。指で押す時は使わない。 */
  syncCursor() {
    const keys = this.keyNav;
    [...this.refs.rows.children].forEach((node, i) => node.setAttribute("aria-current", String(!!keys && !!this.panel && i === this.panel.cursor)));
  }

  choose() {
    const { panel } = this;
    if (!panel || this.mode !== "panel") return;
    if (panel.locked) { this.closePanel(); return; } // 印が出ている間にもう一度押したら、先へ進む
    const option = this.panelOptions()[panel.cursor], node = this.refs.rows.children[panel.cursor];
    if (!option || node?.disabled || !this.perform(option.action)) { this.nudge(node); return; }
    if (this.mode !== "panel" || !this.panel) return; // 営業が締まった
    const care = this.s.log.find((e) => e.type === "care");
    if (!care || this.phone.fixed) { this.closePanel(); return; }
    // 頼み: 判定の印（◎ ×）が卓番号の下に出て、吹き出しが客の返事に替わる。1秒で店へ戻る
    panel.locked = true;
    const { who } = this.refs;
    who.dataset.verdict = care.ok ? "best" : "bad";
    this.refs.rows.children[panel.cursor]?.setAttribute("data-picked", "true");
    who.querySelector(".fl-guest-mark").innerHTML = VERDICT_SVG[care.ok ? "best" : "bad"];
    const quote = who.querySelector(".fl-quote");
    // 会話に応えた時は、吹き出しを店の側の返し（名前つき）に替え、読む間を少し長く取る（TFL72）
    const text = care.reply ? `${talker(care.by)}${quoted(care.reply)}` : care.line ? quoted(care.line) : "";
    if (text) { quote.dataset.sight = "false"; quote.textContent = text; }
    this.verdictTimer = this.later(() => { if (this.panel?.locked && this.mode === "panel") this.closePanel(); }, care.reply ? 2000 : 1000);
  }

  /* ── 開店前・休止・精算 ── */

  introHtml() {
    const { esc, icon } = this.kit;
    const title = this.tutorial ? "店番の練習" : this.plan.title;
    return `<section class="fl-intro${this.tutorial ? " fl-practice" : ""}" role="dialog" aria-label="${esc(title)}">
      <div class="fl-orn">${venueMark(this.venue.id)}</div>
      <p class="fl-eyebrow">${this.venue.subtitle}</p>
      <h2 class="fl-title"><span>${esc(title)}</span></h2>
      ${this.tutorial ? `<p class="fl-forecast">${esc(this.instructor.name)}と、一通りやってみる</p>`
        // 予報は「今日の予報：」の見出しを客の印に替えて1行に（#4646 A4。見出しは読み上げに残す）
        : `<p class="fl-forecast fl-forecast-today" aria-label="今日の予報：${esc(this.plan.forecast)}" data-len="${[...this.plan.forecast].length >= 16 ? "l" : ""}">${icon("guest")}<span>${esc(this.plan.forecast)}</span></p>`}
      ${this.wishesHtml()}
      ${this.climateHtml()}
      ${this.tutorial ? "" : `<div class="fl-brief"><b>${icon("clock")} ${seconds(this.s.length)}秒の店番</b>
        <p>卓を押して、気分に合うミックスを選ぼう。</p></div>`}
      ${this.tutorial ? "" : this.rainNoteHtml()}
      ${this.tutorial ? "" : this.repNoteHtml()}
      ${this.perksHtml()}
    </section>`;
  }

  climateHtml() {
    const c = this.s.climate;
    if (!c) return "";
    const { esc } = this.kit;
    const prep = c.prepSeconds > 0 ? "仕込み＋1秒" : c.prepSeconds < 0 ? "仕込み−1秒" : "仕込みは通常通り";
    const bonus = floorWinterBonus(this.s);
    const pref = this.rules.mixPreference;
    return `<div class="fl-climate" style="--c:${WISH[c.wish].color}">
      <b>${esc(c.label)}・${esc(c.name)}　外気温 ${c.temperature}℃</b><span>${prep}</span>
      <strong>${esc(c.popular)}が人気${bonus ? `<span>初回◎・○で＋${yen(bonus)}</span>` : ""}</strong>
      ${pref ? `<span>${esc(pref.hint)}</span>` : ""}</div>`;
  }

  /** 開店前の札: 店の評判（これまでに積んだ分）と、その効き目。 */
  repNoteHtml() {
    const guests = Math.min(3, Math.floor(this.repStart / REP_STEP)), rare = this.repStart >= REP_RARE;
    const effect = [guests ? `客足 ＋${guests}` : "", rare ? "レア客が来るかも" : ""].filter(Boolean).join("・");
    // 増え方は文で書かず、満足の顔の印と数で見せる（◎の顔 ＋2・○の顔 ＋1 → 客足が増える。2026-12-02 オーナー「文字が多すぎになるのは避けたい　アイコンとかでわかりやすく」）
    const best = this.repFor("best"), good = this.repFor("good");
    const key = `<span class="fl-repkey" aria-label="◎で＋${best}、○で＋${good}。積み上がるほど、お客さんが増える">`
      + `<img src="${this.art(MOOD_ART.max)}" alt="">＋${best}<img src="${this.art(MOOD_ART.good)}" alt="">＋${good}<i>→</i>${this.kit.icon("guest")}客足↑</span>`;
    return `<p class="fl-repnote">${this.kit.icon("star")}<span><b>店の評判 ${this.repStart}</b>${effect ? `<em>${effect}</em>` : ""}${key}</span></p>`;
  }

  /**
   * 開店前の札: 雨の営業の決まり（2026-12-11 オーナー・RNY01・RNY02）。客が少ないのは予報の行で伝え、ここは効き目だけを短い札で並べる
   * （湿気で炭が早く弱る・長居でおかわりとドリンクが出やすい・◎の評判が＋1）。雨の営業でなければ出さない。
   */
  rainNoteHtml() {
    if (!floorRainNight(this.s)) return "";
    const chips = ["湿気で炭が早く弱る", "おかわりが出やすい", `◎で評判＋${this.repFor("best")}`];
    return `<p class="fl-rainnote" aria-label="雨の日。${chips.join("。")}">${this.kit.icon("rain")}<b>雨の日</b>`
      + `${chips.map((text) => `<span>${this.kit.esc(text)}</span>`).join("")}</p>`;
  }

  /** 開店前の札に並べる、効いているスキルと能力。習得前は出さない。 */
  perksHtml() {
    const p = this.perks;
    if (!p || this.tutorial) return "";
    const { esc, REMAKE_IMG } = this.kit;
    const rows = [
      p.calling && [perkIcon("charm"), NODE_BY_ID["M-B1"].name, this.repStart >= REP_RARE ? "手当・常連客↑" : "手当アップ"],
      p.deliciousLie && [perkIcon("floorMatch"), NODE_BY_ID["M-B3"].name, p.autoDeliciousLie ? "△×→○ 1回" : "△・×を○に1回"],
      p.welcoming && [perkIcon("floorRare"), NODE_BY_ID["M-B7"].name, "客足＋1"],
      p.shuffleScale < 1 && [`skill_K27`, NODE_BY_ID.K27.name, `リロード${seconds(floorVenueShuffleTime(this.s))}秒`],
      p.commission && [`skill_K28`, NODE_BY_ID.K28.name, `歩合${floorVenueCommissionPercent(this.venue, p.commission)}%`],
      p.feverTables && (p.feverEncore
        ? ["skill_K29", "アンコール", `${floorFeverTargets(this.s)}卓・◎3連＋${FLOOR_ENCORE_SECONDS}秒`]
        : ["skill_K29", NODE_BY_ID.K29.name, `フィーバー${floorFeverTargets(this.s)}卓`]),
      p.floorRead && [`skill_K30`, NODE_BY_ID.K30.name, "ほかの卓の注文も"],
      p.floorRare && [perkIcon("floorRare"), SQUARE_PERKS.body.perks.floorRare.name, `レア客＋${p.floorRare}pt`],
      p.floorMatch && [perkIcon("floorMatch"), SQUARE_PERKS.wisdom.perks.floorMatch.name, `注文一致＋${p.floorMatch}pt`],
      p.floorTop && [perkIcon("floorTop"), SQUARE_PERKS.sense.perks.floorTop.name, `おかわり＋${p.floorTop}pt`],
    ].filter(Boolean);
    if (!rows.length) return "";
    const label = p.floorRare || p.floorMatch || p.floorTop ? "習得スキル（＋1ptは確率が1ポイント上昇）" : "習得スキル";
    return `<div class="fl-perks" aria-label="効いている${label}"><small>${label}</small>
      <ul>${rows.map(([icon, name, text]) => `<li><img src="${REMAKE_IMG}ui/growth_board/icons/${icon}.webp" alt=""><span>${esc(name)}</span><b>${esc(text)}</b></li>`).join("")}</ul></div>`;
  }

  start() {
    if (this.phone.fixed) return;
    if (this.tutorial) { this.startTutorial(); return; }
    this.setMode("live");
    this.cutin("営業開始！", this.plan.title, "open");
    this.select(1);
  }

  pauseOptions() {
    if (this.pauseKind === "help") return [["休止に戻る", () => this.setModePause("pause")]];
    if (this.pauseKind === "close") return [["営業に戻る", () => this.resume()], ["店を閉める", () => { this.pauseKind = null; this.setMode("live"); this.perform({ type: "finish" }); }]];
    if (this.coach) return [["つづける", () => this.resume()], ["説明を飛ばす", () => this.finishTutorial(true)]];
    return [["つづける", () => this.resume()],
      [this.speed === 1 ? "ゆっくりにする" : "ふつうの速さに戻す", () => { this.speed = this.speed === 1 ? 0.6 : 1; this.renderLayer(); }],
      ["早じまいにする", () => this.setModePause("close")],
      ["遊び方", () => this.setModePause("help")]];
  }

  setModePause(kind) {
    this.pauseKind = kind; this.pausePick = 0;
    this.setMode("pause");
  }

  resume() {
    this.pauseKind = null;
    this.setMode("live");
  }

  pauseChoose() { this.pauseOptions()[this.pausePick]?.[1](); }

  /** 開店前の練習と違い、営業を休止したまま操作を読み返す。 */
  pauseHelpHtml() {
    return `${this.wishesHtml()}
      ${this.climateHtml()}
      <dl class="fl-help-steps">
        <div><dt>注文</dt><dd>卓を押してミックスを選ぶ。<br>${this.s.climate?.season === "summer" ? "夏の「刺激」はミントやアイスも◎。" : "大きな印と気分が合えば◎。"}</dd></div>
        <div><dt>リロード</dt><dd>合う札がなければ引き直す。<br>${seconds(floorVenueShuffleTime(this.s))}秒間は提供できない。</dd></div>
        <div><dt>頼み</dt><dd>呼ばれた卓を押し、ひと言や<br>しぐさに合う接客を選ぶ。</dd></div>
        <div><dt>炭・会計</dt><dd>「整える」「会計」が出たら、<br>その卓を押すだけ。</dd></div>
        <div><dt>フィーバー</dt><dd>灯りがたまったら、客が<br>くつろいでいる時に押す。</dd></div>
        <div><dt>評価</dt><dd>右上のランクは満足度と<br>待ちきれず帰った客で決まる。</dd></div>
      </dl>
      ${this.rainNoteHtml()}`;
  }

  pauseHtml() {
    const closing = this.pauseKind === "close";
    const help = this.pauseKind === "help";
    const title = help ? "店番の遊び方" : closing ? "早じまいにする？" : "ひと休み";
    return `<section class="fl-intro fl-pause${help ? " fl-help" : ""}" role="dialog" aria-label="${title}">
      <p class="fl-eyebrow">${this.venue.name}</p>
      <h2 class="fl-title plain"><span>${title}</span></h2>
      ${help ? this.pauseHelpHtml() : `<p class="fl-forecast">${closing ? (this.venue.id === "tonari" ? "いまいる客を送り出して日当を精算します。シフトの時間は戻りません" : "いまいる客を送り出して、店を閉めます") : "休止中は、店の時間が止まっています"}</p>`}
      <div class="choices">${this.pauseOptions().map(([label], i) => `<button class="choice" data-act="fl-pause-pick" data-i="${i}" aria-current="${i === this.pausePick}" style="--i:${i}"><i></i>${label}</button>`).join("")}</div>
    </section>`;
  }

  closeNight() {
    if (this.mode === "closing" || this.mode === "result") return;
    clearTimeout(this.verdictTimer);
    this.panel = null; this.pauseKind = null;
    this.setMode("closing");
    this.cutin("営業終了！", this.s.closing === "early" ? "早じまい" : "おつかれさまでした", "close", () => {
      this.resultPage = 0;
      this.setMode("result");
      this.countUp();
    });
  }

  /** 精算の店の売上は、0から数え上がる。 */
  countUp() {
    const total = this.refs.layer.querySelector(".fl-total b");
    if (!total || this.reduce) return;
    const to = this.s.sales, start = performance.now();
    const step = (now) => {
      if (this.dead || !total.isConnected) return;
      const k = Math.min(1, (now - start) / 900);
      total.textContent = Math.round(to * (1 - (1 - k) ** 3)).toLocaleString("ja-JP");
      if (k < 1) requestAnimationFrame(step); else total.parentElement.dataset.done = "true";
    };
    requestAnimationFrame(step);
  }

  resultNext() {
    if (this.resultPage === 0) { this.resultPage = 1; this.renderActs(); this.renderLayer(); return; }
    if (this.phone.fixed) { this.resultPage = 0; this.renderActs(); this.renderLayer(); return; }
    this.phone.setScene("map");
  }

  /** 精算。1枚め＝評価と店の売上、2枚め＝好評だったミックス・数の内訳・スミさんの一言・日当（丸ボタンで送る）。 */
  resultHtml() {
    const s = this.s, { icon, esc } = this.kit, result = floorResult(s, this.phone.getAllowances?.() ?? 0), pay = result.pay;
    const drinks = result.groups.reduce((sum, row) => sum + Math.round((row.drink || 0) / PRICE.drink), 0);
    const head = `<header class="fl-receipt-head">${venueMark(this.venue.id)}<b>${esc(this.venue.name)}</b>
      <span>${this.resultPage === 0 ? "本日の精算" : "営業記録"}</span><small>${this.resultPage + 1} / 2</small></header>`;
    if (this.resultPage === 0) {
      const { farewell } = this;
      const items = [["席料", result.items.charge], ["シーシャ", result.items.shisha], [`ドリンク ${drinks}杯`, result.items.drink], ["おかわり", result.items.top]];
      const highlights = [["接客", `${result.served} / ${result.came}`, "人"], ["最高連続 ◎", result.streak, "回"], ["店の評判", `＋${this.repGain}`, `（計${this.rep}）`]];
      return `<section class="fl-result" data-rank="${result.rank}" role="dialog" aria-label="本日の精算">${head}
        <div class="fl-award">
          <div class="fl-medal"><img src="${this.art(MEDAL[result.rank])}" alt=""><b>${result.rank}</b></div>
          <div class="fl-award-text"><small>${esc(result.title)}</small><h2>${esc(result.stamp)}</h2>
            <label>満足度 <b>${result.score}</b> / 100</label>
            <div class="fl-score"><i style="width:${result.score}%"></i></div>
          </div>
        </div>
        <div class="fl-total"><small>店の売上</small><b>${result.sales.toLocaleString("ja-JP")}</b><small>円</small></div>
        <dl class="fl-items">${items.map(([name, value], i) => `<div style="--reward-order:${i}"><dt>${name}</dt><dd>${yen(value)}</dd></div>`).join("")}
          ${result.winterBonus ? `<div class="fl-winter" style="--reward-order:4"><dt>シーシャ代のうち冬の上乗せ</dt><dd>＋${yen(result.winterBonus)}</dd></div>` : ""}
        </dl>
        <dl class="fl-highlights">${highlights.map(([name, value, unit]) => `<div><dt>${name}</dt><dd>${value}<small>${unit}</small></dd></div>`).join("")}</dl>
        ${result.came ? `<p class="fl-stages">${MOODS.filter((m) => result.stages[m.id]).map((m) => `<span aria-label="${m.label} ${result.stages[m.id]}人"><img src="${this.art(MOOD_ART[m.id])}" alt=""><b>${result.stages[m.id]}</b></span>`).join("")}</p>` : ""}
        ${farewell ? `<ol class="fl-farewell">${this.voiceHtml(farewell)}</ol>` : ""}
        ${result.visitor ? `<p class="fl-visitor">今日は、${esc(s.guests.g3.name)}が遊びに来た</p>` : ""}
        ${["S", "A"].includes(result.rank) ? `<div class="fl-confetti" aria-hidden="true">${Array.from({ length: result.rank === "S" ? 22 : 12 }, (_, i) => `<i style="--i:${i}"></i>`).join("")}</div>` : ""}
      </section>`;
    }
    const counts = [
      ["add", "炭を整える", result.counts.tend, "回"],
      ["talk", "ケア成功", result.counts.care, "回"],
      ["glass", "追加ドリンク", result.counts.drink, "杯"],
      ["top", "おかわり", result.counts.extend, "人"],
      ["lamp", "フィーバー", result.fevers, "回"],
      ["star", "ぴったり", result.counts.best, "回"],
    ];
    return `<section class="fl-result page2" data-rank="${result.rank}" role="dialog" aria-label="本日の精算">${head}
      <h3 class="fl-sub">好評だったミックス</h3>
      <ul class="fl-tops">${result.mixes.length ? result.mixes.map((m, i) => `<li><i>${i + 1}</i>${attrHtml(this.art, m.id)}<span class="fl-opt-text"><b style="--n:${[...mixName(m.id)].length}">${esc(mixName(m.id))}</b>${mixIsSingle(m.id) ? "" : `<small>（${mixFlavorNames(m.id).join("・")}）</small>`}</span>
        <em aria-label="${floorStage(m.avg).label}・${m.n}台"><img src="${this.art(MOOD_ART[floorStage(m.avg).id])}" alt="">${m.n}台</em></li>`).join("") : `<li class="none">提供できた一台がありませんでした</li>`}</ul>
      <dl class="fl-counts" aria-label="営業の記録">${counts.map(([name, label, value, unit]) => `<div><dt>${label}</dt><dd>${icon(name)}<b>${value}<small>${unit}</small></b></dd></div>`).join("")}</dl>
      <div class="coach fl-boss">${this.view.boss ? `<img src="${this.face(this.view.boss)}" alt="${esc(this.venue.boss.name)}">` : ""}<span class="say"><span class="say-text">${esc(result.comment)}</span></span></div>
      <p class="fl-pay">
        <strong style="--reward-order:0">日当合計 <b>${yen(pay.total)}</b></strong>
        <span style="--reward-order:0">基本給 <b>${yen(pay.base)}</b></span>
        <span style="--reward-order:0">歩合${result.commissionBonus ? `（${floorVenueCommissionPercent(this.venue, result.commissionBonus)}%）` : ""} <b>${yen(pay.commission)}</b></span>
        ${pay.allowances ? `<span style="--reward-order:0">${pay.apple ? (pay.allowances === pay.apple ? "アップル" : "手当＋アップル") : "手当"} <b>${yen(pay.allowances)}</b></span>` : ""}
      </p>
    </section>`;
  }

  renderLayer() {
    const { layer } = this.refs;
    layer.innerHTML = this.mode === "intro" ? this.introHtml() : this.mode === "pause" ? this.pauseHtml() : this.mode === "result" ? this.resultHtml() : "";
    layer.dataset.mode = this.mode;
    this.el.dataset.flMode = this.mode;
    if (this.mode === "result") this.fitBoss();
  }

  /** 精算のスミさんの一言も、本編の組版で折る（2行まで）。 */
  fitBoss() {
    const say = this.refs.layer.querySelector(".fl-boss .say-text");
    if (say) this.fitText(say, say.textContent);
  }

  /** 文を、箱の幅と書体で測って折る（本編の組版）。2行に収まらない時は、字を小さくして収める。 */
  fitText(node, text) {
    const { paginateForBox, plain } = this.kit;
    node.classList.remove("small", "tiny");
    node.textContent = text;
    if (!node.clientWidth) return;
    let pages = paginateForBox(text, node);
    if (pages.length > 1) { node.classList.add("small"); pages = paginateForBox(text, node); }
    if (pages.length > 1) { node.classList.add("tiny"); pages = paginateForBox(text, node); }
    if (pages.length === 1) node.innerHTML = plain(pages[0]);
    else { node.textContent = text; console.warn("2行に収まらない:", text); }
  }

  relayout() {
    if (this.coach) this.coachSay();
    if (this.mode === "result") this.fitBoss();
  }

  /* ── チュートリアル（TFL64）: 店の担当者が一段ずつ「やること」を出し、それ以外は受けない。
     talk＝読んで丸ボタンで次へ／wait＝時間を流して待つ／expect＝この操作をしたら次へ（panel＝その卓の接客の画面を開く）。
     cue＝段に入った時に起こすこと。focus＝光らせる所。台詞は店の担当者のものを優先する。
     縦のテロップは2行までなので、二言の長い言葉（シャッフル・フィーバー）は句点で分けて、読む段とやる段にした（言葉は変えていない）。
     フィーバーは切れるまで終了できないので（VPM27）、本編の「終了」の段（feverStop）は使わない ── */

  static FLOW = [
    { id: "hello", talk: true },
    { id: "arrive", wait: (s) => s.tables[0].phase === "order", focus: ["table", 1] },
    { id: "wish", talk: true, focus: ["table", 1] },
    { id: "open", expect: { panel: "order", tableId: 1 }, focus: ["table", 1] },
    { id: "pick", expect: { type: "order", tableId: 1, rating: "best" } },
    { id: "prep", wait: (s) => s.tables[0].phase === "enjoy" && s.tables[1].phase === "order", focus: ["table", 1] },
    { id: "shuffle", part: 0, talk: true, focus: ["table", 2] },
    { id: "shuffle", part: 1, expect: { type: "shuffle" }, focus: ["shuffle"] },
    { id: "shuffling", wait: (s) => floorShuffleLeft(s) === 0, focus: ["busy"] },
    { id: "quick", expect: { type: "order", tableId: 2, rating: "best" }, focus: ["table", 2] },
    { id: "prep2", wait: (s) => s.tables[1].phase === "enjoy", focus: ["table", 2] },
    { id: "care", cue: ["cough", 1], expect: { panel: "care", tableId: 1 }, focus: ["table", 1] },
    { id: "careAnswer", expect: { type: "care", tableId: 1, verb: "teach" } },
    { id: "tend", cue: ["coal", 2], expect: { type: "tend", tableId: 2 }, focus: ["table", 2] },
    { id: "bill", cue: ["bill", 1], expect: { type: "bill", tableId: 1 }, focus: ["table", 1] },
    { id: "fever", part: 0, cue: ["fever"], talk: true, focus: ["fever"] },
    { id: "fever", part: 1, expect: { type: "fever" }, focus: ["fever"] },
    { id: "feverWait", part: 0, talk: true, focus: ["fever"] },
    { id: "feverWait", part: 1, wait: (s) => s.feverLeft <= 0, focus: ["fever"] }, // 切れるまで見る（途中で終了はできない。VPM27）
    { id: "done", talk: true },
  ];

  coachLine(step = this.coach?.step) {
    if (!step) return "";
    const text = (this.instructor.lines?.[step.id] || TUTORIAL[step.id] || "").replace("右の一覧", "下の一覧");
    return step.part === undefined ? text : text.split("。")[step.part] || text;
  }

  coachExpects(action) {
    const want = this.coach?.step.expect;
    if (!this.coach) return true;
    if (!want?.type || want.type !== action.type) return false;
    if (want.tableId && want.tableId !== action.tableId) return false;
    if (want.verb && want.verb !== action.verb) return false;
    if (want.rating) {
      const guest = this.s.guests[this.s.tables[action.tableId - 1]?.guestId];
      if (!guest || floorHand(this.s, guest.order).find((mix) => mix.id === action.mix)?.rating !== want.rating) return false;
    }
    return true;
  }

  coachOpens(kind, id) {
    const want = this.coach?.step.expect;
    return !!want && want.tableId === id && (want.panel === kind || want.type === kind); // 選ぶ段の途中で「あとで」と閉じても、同じ卓を開き直せる
  }

  coachNudge() {
    if (!this.coach) return;
    this.nudge(this.refs.coach);
    if (this.coach.step.talk) return;
    this.coachSay(this.instructor.lines?.nudge || TUTORIAL.nudge);
    clearTimeout(this.nudgeTimer);
    this.nudgeTimer = this.later(() => { if (this.coach) this.coachSay(); }, 1600);
  }

  /** 担当者の言葉を、店内と客の段のあいだに出す。 */
  coachSay(text = this.coachLine()) {
    const { coach, coachText } = this.refs;
    coach.hidden = !this.coach;
    if (!this.coach) return;
    coach.dataset.talk = String(!!this.coach.step.talk);
    coach.setAttribute("aria-disabled", String(!this.coach.step.talk));
    this.fitText(coachText, text);
    this.placeCoachSpot();
  }

  /** チュートリアルがいま指している卓（光らせる所が決まっていない段は、やることの卓）。 */
  coachTable() {
    const step = this.coach?.step;
    return step?.focus?.[0] === "table" ? step.focus[1] : step?.focus ? 0 : step?.expect?.tableId || 0;
  }

  coachFocus() {
    if (!this.refs) return;
    const step = this.coach?.step, table = this.coachTable();
    const [kind, id] = table ? ["table", table] : step?.focus || [];
    for (const spot of this.refs.tables) spot.root.dataset.coach = String(kind === "table" && spot.root.dataset.id === String(id));
    this.el.querySelector(".fl-chip-shuffle")?.setAttribute("data-coach", String(kind === "shuffle"));
    this.el.querySelector(".fl-chip-fever")?.setAttribute("data-coach", String(kind === "fever"));
  }

  /** 注文札や押すボタンを抜く。台詞と送り・休止は暗くしない。 */
  placeCoachSpot() {
    const { spotlight, coach, acts, tables, rows, busy } = this.refs;
    const step = this.coach?.step;
    if (!step || this.mode === "pause" || coach.hidden) {
      spotlight.setAttribute("hidden", "");
      return;
    }
    const { left, top, width, height } = this.el.getBoundingClientRect();
    if (!width || !height) return;
    const choice = this.mode === "panel" && !this.panel?.locked ? rows.querySelector('[data-coach="true"]') : null;
    const table = tables[this.coachTable() - 1];
    const act = (name) => acts.querySelector(`[data-act="${name}"]`);
    const kind = step.focus?.[0];
    const next = act("fl-coach");
    const target = choice ? [choice] : table ? [table.root, table.want.firstElementChild]
      : [kind === "busy" ? busy : kind ? act(`fl-${kind}`) : next];
    const bounds = (nodes, padding) => {
      const rects = nodes.filter(Boolean).map((node) => node.getBoundingClientRect()).filter((r) => r.width && r.height);
      if (!rects.length) return null;
      const x = Math.max(1, Math.min(...rects.map((r) => r.left)) - left - padding);
      const y = Math.max(1, Math.min(...rects.map((r) => r.top)) - top - padding);
      const right = Math.min(width - 1, Math.max(...rects.map((r) => r.right)) - left + padding);
      const bottom = Math.min(height - 1, Math.max(...rects.map((r) => r.bottom)) - top + padding);
      return right > x && bottom > y ? { x, y, width: right - x, height: bottom - y } : null;
    };
    const ring = bounds(target, width / 100);
    const holes = [ring, bounds([coach], 0), bounds([act("fl-pause")], 0)];
    if (!target.includes(next)) holes.push(bounds([next], 0));
    const path = ({ x, y, width, height }, radius) => {
      const r = Math.min(radius, width / 2, height / 2), right = x + width, bottom = y + height;
      return `M${x + r},${y} H${right - r} Q${right},${y} ${right},${y + r} V${bottom - r}
        Q${right},${bottom} ${right - r},${bottom} H${x + r} Q${x},${bottom} ${x},${bottom - r} V${y + r} Q${x},${y} ${x + r},${y} Z`;
    };
    const radius = width / 44;
    spotlight.setAttribute("viewBox", `0 0 ${width} ${height}`);
    spotlight.firstElementChild.setAttribute("d", `M0,0 H${width} V${height} H0 Z ${holes.filter(Boolean).map((r) => path(r, radius)).join(" ")}`);
    const frame = spotlight.lastElementChild;
    frame.style.display = ring ? "" : "none";
    if (ring) {
      for (const [key, value] of Object.entries(ring)) frame.setAttribute(key, value);
      frame.setAttribute("rx", radius);
    }
    spotlight.removeAttribute("hidden");
  }

  /** 段に入る: 用件を起こし、言葉と光らせる所を替える。待つ段がもう済んでいれば、すぐ次へ。 */
  coachEnter(index) {
    const step = FloorScene.FLOW[index];
    if (!step) return this.finishTutorial();
    this.coach = { index, step };
    if (step.cue) {
      this.s = floorTutorialCue(this.s, step.cue[0], step.cue[1] || null);
      this.play(this.s.log);
    }
    clearTimeout(this.nudgeTimer);
    if (step.focus?.[0] === "table") this.sel = step.focus[1];
    this.renderActs(); // 読む段は「次へ」、やる段はシャッフル・フィーバー・休止
    this.sync();
    this.coachSay();
    if (step.wait && step.wait(this.s)) this.coachNext();
  }

  coachNext() { if (this.coach) this.coachEnter(this.coach.index + 1); }
  coachCheck() { if (this.coach?.step.wait?.(this.s)) this.coachNext(); }
  coachDid(action) { if (this.coach && this.coach.step.expect?.type === action.type) this.coachNext(); }
  coachTalkDone() { if (this.coach?.step.talk && this.mode === "live") this.coachNext(); }

  startTutorial() {
    if (!this.tutorial) { this.shiftId = "tutorial"; this.open(); }
    this.mode = "live";
    this.coach = { index: -1, step: FloorScene.FLOW[0] };
    if (this.refs) { this.el.dataset.flMode = "live"; this.renderLayer(); }
    this.coachLayout = new ResizeObserver(() => this.placeCoachSpot());
    for (const node of [this.el, this.refs.coach, this.refs.rows, this.refs.acts]) this.coachLayout.observe(node);
    this.coachEnter(0);
  }

  /** 一通り済んだ（または飛ばした）: そのまま、はじめてのワンオペの開店前へ。 */
  finishTutorial(skipped = false) {
    if (!this.coach) return;
    clearTimeout(this.nudgeTimer);
    this.coachLayout?.disconnect();
    if (this.phone.onTutorialDone) { this.coach = null; this.phone.onTutorialDone({ skipped }); return; } // 本編: チュートリアルだけを開いた時は、ここで閉じる
    this.coach = null; this.pauseKind = null;
    this.shiftId = "first";
    this.open();
    this.refs.coach.hidden = true;
    this.refs.room.dataset.dusk = "false";
    this.lineLog = "";
    this.refs.deck.dataset.key = "";
    for (const spot of this.refs.tables) { spot.keys = {}; spot.fx.innerHTML = ""; }
    this.said = {}; this.reopen = 0;
    this.refs.who.dataset.key = "";
    this.setMode("intro");
    this.phone.onExtOption?.("shift", this.shiftId);
  }
}
