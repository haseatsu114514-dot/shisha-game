// ゲーム状態（単一の state）とセーブ。
// 旧版と localStorage を共有しないよう、キーはリメイク専用。
// 状態の形を変えたら SCHEMA を上げ、migrate() に1段足す（互換コードはここだけに置く）。

import { hasRivalWin, migratePersonLessons, recordRivalWin } from "./growth-lessons.js";
import { parseCastSave } from "./legacy-cast-save.js";
import { setPortraitStyleSource } from "./portrait-style.js";
import { MAX_MONEY, TOURNAMENT_DAY, KUJI_TICKET_HARD_MAX, COAL_BOX_PIECES, COAL_STOCK_MAX } from "./rules.js";
import { MASTERY_THRESHOLDS, RENAMED_MASTERY_KEYS, RETIRED_FLAVOR_IDS, learnFlavorStory } from "./flavor-mastery.js";
import { emit } from "./bus.js";
import { recordGalleryProgress } from "./gallery-progress.js";
import { scanAwards } from "./awards.js";
import { LEGACY_STARTER_HIDANE, STARTER_FLAG } from "./growth-starter.js";
import { captureChapterStart, captureUnrecordedChapterStart, isChapterStart } from "./chapter-save.js";
import { SUMI_RIG, closeSumiRigLoan, isOwnedRig } from "./home-rig-pick.js";
// data.js は home-rig-pick 経由で先に読み込まれる前提で、import の並びはこの順を保つ
// （VM 検査のモジュールリンクが data.js の二重解決で失敗するため、先頭へ戻さない）。
import { DB } from "./data.js";
import { sanitizeOwnRecipes } from "./recipe-book.js";

export const SAVE_KEY = "suien_remake_save";
// 復旧用の控えは通常のセーブ枠に混ぜない。自動送信・書き出しはこれまでどおり確定した進行だけ。
const INTERRUPTED_KEY = "suien_remake_interrupted";
const PREVIOUS_KEY = "suien_remake_before_replace";
export const CONFIG_KEY = "suien_remake_config";
export const SCHEMA = 39; // 39: 店の自主練習用の記録を整理 / 38: 持続アイテムの残り回数 / 37: ガムとチャイの使用中の効果 / 36: サンプルレシピは手に入れた葉だけで決まる（RCE08）。発見・聞いた配合の記録（recipes・研究ノート・ヒントの印）を片付ける / 35: 葉っぱ耳の郵便猫をいばら姫の本へ（TSG38）。棚の本・買った本を付け替え / 34: 交流・思い出レシピの旧セーブ補完（restoreSocialRecipes は schema33 以前の保存へ一度だけ） / 33: ラムネの在庫 / 32: 炭は消耗品（COAL01）。持っていた炭を1種類につき1箱分の個数へ / 31: くじの無料券とくじ券を、どのくじにも使える1つのくじ券（1枚500円分）へ / 30: 廃止した路上イベントの保存記録を整理 / 29: TRPGの完了記録を本棚で閲覧 / 28: 初回の火種6を累計獲得へ計上 / 27: 好感度名簿と既知キャラの初期♥1 / 26: キャラID改名（IDREN01）の旧セーブ付け替え / 25: 盤のデンスパック制限から旧セーブの選択肢を保護 / 24: 凛想の味の話を第4回へ移し、旧セーブの不足分を補う / 23: 味の話を第4回へ移し、読了済みセーブの不足分を補う / 22: 周回（NG+）の周回数・周回ID・開始時能力・引き継ぎ選択 / 21: フレーバー熟練度・まかない在庫 / 20: 東京訪問の旅程と自由時間 / 19: ダブルアップルの受取を卓上台と同時に移す / 18: 第1章の大会開始資源 / 17: 第1章の敗北回数・今回限りの操作補助 / 16: 斧Barの旧保存利用許可 / 15: TRPG部活の設立・入部 / 14: TRPGの入荷・購入・卓の記録 / 13: サメちゃんのID統一 / 12: 当日休養・延期した夜の予定 / 11: チェキ等の記念品 / 10: C.STATIONでスロット導入 / 2: スロット・くじ・恋人 / 3: LIME の受信箱 / 4: グラム在庫・天気 / 5: 交流の記憶 / 6: 好感度の端数・LIME返信と予約 / 7: 恋人の端数・接客履歴 / 8: 隠し恋愛値・交友の締めくくり / 9: 通常1P・成長の端数を進捗率へ

// 実際の任意交流で好感度を育てられる人物。占い・STATUS・初対面報酬で共用する。
// ひよりは交流機会が少なくても対象に残す（Issue #2750）。
export const AFFINITY_CHARACTERS = Object.freeze([
  "sumi", "tsumugi", "naru", "adam", "minto", "rio", "hiyori", "samechan",
  "ageha", "kumicho", "kuraudo", "mashiro", "ayatori", "steve", "volk",
  "da_silva", "master_hookah", "sheikh", "noor",
]);
const affinitySet = new Set(AFFINITY_CHARACTERS);
export const hasAffinity = id => affinitySet.has(id);
// 開始時点でスミさんは上司、つむぎは顔見知り。初対面報酬を出さない。
export const KNOWN_AT_START = Object.freeze(["sumi", "tsumugi"]);
export const FIRST_HEART_POINTS = 9;

// Legacy: 旧5能力は旧セーブ互換・VS指定能力用。現行本編の成長はレベル制（docs/stat-design/README.md）。
export const STAT_KEYS = ["technique", "sense", "guts", "charm", "insight"];
export const STAT_JA = { technique: "技術", sense: "センス", guts: "根性", charm: "魅力", insight: "洞察" };
export const STAT_EN = Object.fromEntries(Object.entries(STAT_JA).map(([en, ja]) => [ja, en]));

export const STARTER_EQUIPMENT = ["silicone_bowl", "lotos_hagal", "flat_charcoal"];

/** 炭の在庫（炭のID → 個数・COAL01）を正しい形にそろえる。知らないID・0以下・小数は捨て、上限で切る。使い方は core/coal-stock.js */
export function cleanCoalStock(stock) {
  const src = stock && typeof stock === "object" && !Array.isArray(stock) ? stock : {};
  return Object.fromEntries(Object.keys(COAL_BOX_PIECES)
    .map((id) => [id, Number.isInteger(src[id]) && src[id] > 0 ? Math.min(COAL_STOCK_MAX, src[id]) : 0]).filter(([, n]) => n > 0));
}

/** 消費アイテムの在庫（アイテムID → 個数）。旧セーブと報酬の ramuneStock を共用する。 */
export function cleanRamuneStock(stock) {
  const src = stock && typeof stock === "object" && !Array.isArray(stock) ? stock : {};
  return Object.fromEntries(Object.entries(src).filter(([id, count]) => id && Number.isSafeInteger(count) && count > 0));
}

export function cleanConsumableEffects(effects, schema = SCHEMA) {
  const result = {};
  for (const kind of ["gum", "chai", "apple"]) {
    // 形式37で使用済みの効果は、当時の残り1回をそのまま引き継ぐ。
    const saved = effects?.[kind];
    const { bonus, remaining } = schema === 37 ? { bonus: saved, remaining: 1 } : saved ?? {};
    const valid = kind === "apple" ? schema >= 38 && (bonus === 20 || bonus === 50) : bonus === 10 || bonus === 20;
    if (valid && (remaining === 1 || remaining === 2)) {
      result[kind] = { bonus, remaining };
    }
  }
  return result;
}

/** 現在の状態。load()/newGame() で差し替わる。各モジュールは常にこの参照を読む */
export let state = null;

/** 周回ごとの一意なID。真エンド記録の冪等化と誤ロード防止に使う（設計書 §1.1） */
export function newCycleId() {
  return `c${Date.now().toString(36)}_${Math.floor(Math.random() * 0x100000000).toString(36)}`;
}

/** ダイジェストの記録（#5332・core/relationship-digests.js）を正す。壊れた件は捨て、同じダイジェストは後に読んだ方だけを残す。 */
export function sanitizeRelationshipDigests(value) {
  if (!Array.isArray(value)) return [];
  const kept = [];
  for (const item of value) {
    if (!item || typeof item.id !== "string" || !item.id) continue;
    const entry = { id: item.id };
    if (Number.isInteger(item.chapter) && item.chapter > 0) entry.chapter = item.chapter;
    if (typeof item.when === "string" && item.when) entry.when = item.when;
    const old = kept.findIndex(e => e.id === entry.id);
    if (old >= 0) kept.splice(old, 1);
    kept.push(entry);
  }
  return kept;
}

export function newState() {
  return {
    schema: SCHEMA,
    cycle: 1,                  // 周回数（1周目=1）。真エンド到達で次の周回が解放される
    cycleId: newCycleId(),     // この周回の識別子
    cycleStartStats: { technique: 10, sense: 10, guts: 10, charm: 10, insight: 10 }, // 周回開始時に確定する5能力（難易度の入力）
    carryOptions: null,        // 引き継ぎのグループ選択（1周目は null）
    tokyoVisits: emptyTokyoVisits(),
    chapter: 1,
    phase: "opening",          // opening | daily | tournament | aftermath | cleared
    day: 1,
    slot: 0,                   // 0=昼 1=夜 2=その日の行動は終了
    money: 30000,
    shishaShopSpend: 0,          // 実際に支払ったシーシャ店の来店料の累計
    stamina: 100,
    stats: { technique: 10, sense: 10, guts: 10, charm: 10, insight: 10 },
    statXp: {},
    statsAtChapterStart: { technique: 10, sense: 10, guts: 10, charm: 10, insight: 10 },
    flags: {},
    restDay: null,             // {chapter, day, fullDay, illnessHealth}: 発病日の状態は当日だけ維持
    deferredNightEvents: [],   // {id, chapter, originalDay, deferredOn, reason, prerequisites, doneKeys}
    met: Object.fromEntries(KNOWN_AT_START.map(id => [id, true])), // 開始時から知る相手
    // 名乗りを受けたキャラ（名前表示の解禁）
    affinityCarry: {}, // 普通の好感度の小数分。既存ポイントは減らさない
    loveCarry: {}, // 恋人の絆の半ポイントを持ち越す
    baitoRecent: [], // 直近4回の接客の客・日付
    affinity: Object.fromEntries(KNOWN_AT_START.map(id => [id, FIRST_HEART_POINTS])), // キャラ -> 好感度ポイント（段階は stats.js で換算）
    story: {},                 // キャラ -> 固有会話の消化数
    visits: {},                // スポット -> 訪問回数
    visitedDay: {},            // スポット -> 最後に訪れた日（同じ店は1日1回）
    owned: STARTER_EQUIPMENT.slice(),
    equip: { bowl: "silicone_bowl", hms: "lotos_hagal", charcoal: "flat_charcoal" },
    flavors: [], // 一度でも手に入れたフレーバー（図鑑的な記録）。使えるかどうかは flavorStock で決まる
    flavorMastery: {}, // 味の系統 -> 経験値（Lv.1〜5）
    flavorLessons: [], // 熟練度を受け取った会話
    ramuneStock: {},           // 消費アイテムのID → 個数
    consumableEffects: {},     // 系統ごとに上乗せ率（％）と残り回数
    coalStock: { flat_charcoal: COAL_BOX_PIECES.flat_charcoal }, // 炭の在庫（個数・COAL01）。はじめはフラット炭1箱。家シーシャで3個、大会の立ち上げと調整で使う
    flavorStock: {}, // フレーバーの在庫（g）。1箱50g。家の試作・店の持ち込み・大会の課題以外の葉で消費（課題は大会が支給＝減らない）
    weatherSeed: Math.floor(Math.random() * 100000), // 雨の日の抽選種（セーブごとに違う）
    baitoCount: 0,
    lastBaitoDay: 0,           // 最後にシフトに入った日（スミさんのバイト誘いの判定）
    usedBaito: [],
    contacts: ["sumi"],        // 上司のスミさんとは勤務開始時からLIME交換済み
    limeRead: [],              // 既読の LIME id
    pendingInvite: null, // day/slot/originIdつきの予約
    inbox: [],                 // LIME の受信箱 [{id, day, msg, read, done, log}]（朝に届き、好きなときに読む）
    relationshipMemories: [],   // 読んだ交流だけを残す。人数・恋愛・大会の加点には使わない
    relationshipDigests: [],    // 読み終えた好感度イベントのダイジェスト（読んだ順。{id, chapter, when}。#5332）
    trpg: { stock: [], owned: [], cleared: {}, shifts: [], club: { founded: null, members: {} } },
    ownRecipes: [],            // 自分で組んで名前をつけた一台（オリジナルレシピ。書いた順。{id, name, mix, day, soul?}。core/own-recipes.js・RCP01）
    keepsakes: [],             // 購入・入手した記念品のID（売却しない）
    best: {},                  // 練習ドリルの自己ベスト（0..2）
    rehearsal: null,           // 前日リハーサルの出来（great/good/rough）
    tournament: { attempts: 0, lastRank: null, losses: 0, lastLossAttempt: null, retryAssist: false },
    // ポワッとココタン（日常スロット）。抽選は seed＋総回転数の決定論＝ロードしても結果は変わらない
    reel: {
      seed: (Math.random() * 0x100000000) >>> 0,
      count: 0, missRun: 0, bonusGap: 0, zoneLeft: 0, bonusCount: 0, freezeCount: 0,
      recent: [],              // 直近30回転の当たり記録（1=当たり）。最近の不調の補いに使う（#1281）。旧セーブは空から数える
      pending: [],             // 演出待ちの結果（報酬は停止・揃いで一度だけ適用）
      installed: false,        // C.STATIONの初回来場・参加登録で導入
      introDone: false,
      lastChapter: 0,
      note: {},                // ココタンスロットノート（役ごとの回数・ハマり・当たり履歴・フリーズ殿堂入り）
      setting: 0,              // 設定1〜6（0=未決定。シードから決める）。観音堂で引き直す（#621）
      settingDraws: 0,         // 設定の引き直し回数
      settingSince: null,      // 今の設定になった日 {chapter, day}。7日で自動で変わる
      settingNotice: false,    // 次に筐体が出たとき「設定変更完了〜」を見せる（"kannon"／"weekly"）
      resetNext: false,        // 設定変更直後の1回転でガックン
      lock: null,              // 文字色予告を出した次ゲームの抽選結果
      settingGuideDone: false, // 設定のシステム説明を見た（新規は初回説明の中、旧セーブは一度だけの通知）
    },
    kuji: {},                  // くじの箱（grade -> {order, drawn, emptyDay}）
    kujiTickets: 0,            // くじ券の枚数（GCH25）。どのくじにも1枚500円分として使える（1,000円のくじは2枚で1回）。周回へ持ち越す
    goods: [],                 // くじ等で得た売れる小物 [{name, sell}]
    // 恋人（master_spec #24）: 好感度MAX→告白→付き合う/友達のまま。恋人の絆はデート等でだけ深まる
    lovers: [],
    loveLevel: {},             // 恋人 -> 絆Lv（1..5）
    lovePts: {},               // 恋人 -> 絆ポイント
    loverSince: {},            // 恋人 -> 付き合い始めた日（記念日LIMEの起点）
    lastDate: {},              // 恋人 -> 最後にデートした日
    loverEventsSeen: [],       // 見た恋愛イベント（lover_events.json）
    guilt: 0,                  // うしろめたさ（非表示）。2人以上と付き合うと積もる
    loverStrain: {},           // すれ違い（非表示・core/lover-strain.js）。雑に扱うと溜まり、別れ話になる。欠けた保存は空から
    // 交友の締めくくり（daily/bonds.js）。恋愛の答えは実際に選んだものだけ。好感度・訪問回数から推測しない
    romance: {},               // 隠し恋愛値（キャラ -> 恋愛寄りに答えた数）。プレイヤーには見せない
    romanceChoices: {},        // 答えた質問（選択肢 id -> {char, value, day}）。同じ id は一度だけ数える
    finales: {},               // 読んだ好感度MAXの締めくくり（キャラ -> {day, chapter, route: lover|romance|friend}）
    friendHangouts: {},        // 友人とのシーシャのお誘いに乗った回数（キャラ -> 回数）
    seed: Math.floor(Math.random() * 1e6),
    playMs: 0,                 // この周回のプレイ時間（画面が見えている間だけ数え、保存のたびに足し込む。#2902）
    playMsFull: true,          // playMs を周回の最初から数えているか（記録を始める前の保存は false）
  };
}

// スキーマ26（IDREN01・2026-11-05 オーナー決定）: キャラIDを現名に合わせて改名。
// 旧IDで保存されたセーブは、読み込み時にここで新IDへ付け替える（移行処理以外では旧IDを使わない）。
export const CHAR_ID_RENAMES = { nagumo: "sensu", rin: "rio", kuze: "ayatori", saif: "faris", rashid: "khalil" };
const CHAR_ID_TOKEN = /(?<![A-Za-z0-9])(nagumo|rin|kuze|saif|rashid)(?![A-Za-z0-9])/g;
const renameIdToken = (v) => (typeof v === "string" ? v.replace(CHAR_ID_TOKEN, (m) => CHAR_ID_RENAMES[m]) : v);
const renameExactId = (v) => (typeof v === "string" && CHAR_ID_RENAMES[v] ? CHAR_ID_RENAMES[v] : v);
// マップのキーの付け替え。付け替え先（新ID側）に既存値がある場合はそちらを優先し、旧値では上書きしない。
function renameIdKeys(obj) {
  if (!obj || typeof obj !== "object" || Array.isArray(obj)) return obj;
  const out = {};
  for (const [k, v] of Object.entries(obj)) if (renameIdToken(k) === k) out[k] = v;
  for (const [k, v] of Object.entries(obj)) {
    const nk = renameIdToken(k);
    if (nk !== k && !(nk in out)) out[nk] = v;
  }
  return out;
}
// IDの配列の付け替え。exact=true は要素そのものがキャラIDのもの、token は台詞ID等の複合ID。
function renameIdList(list, token = false) {
  return [...new Set((Array.isArray(list) ? list : [])
    .map((v) => (token ? renameIdToken(v) : renameExactId(v)))
    .filter((v) => typeof v === "string" && v))];
}

function renameCharIdsInSave(s) {
  // キャラIDをキーにするマップ（面識・好感度・固有会話・恋人の絆・締めくくり等）
  for (const k of ["met", "affinity", "affinityCarry", "loveCarry", "story",
    "loveLevel", "lovePts", "loverSince", "lastDate", "romance", "finales", "friendHangouts"]) {
    if (s[k] && typeof s[k] === "object") s[k] = renameIdKeys(s[k]);
  }
  // フラグはキーにキャラID・台詞IDを含む（例: _rio_sample）。値には触れない
  if (s.flags && typeof s.flags === "object") s.flags = renameIdKeys(s.flags);
  // キャラIDそのものの配列（LIME連絡先・恋人）
  s.contacts = renameIdList(s.contacts);
  s.lovers = renameIdList(s.lovers);
  // 複合IDの配列（LIME既読・フレーバー会話・交流の記憶・恋愛イベント・接客記録）
  s.limeRead = renameIdList(s.limeRead, true);
  s.flavorLessons = renameIdList(s.flavorLessons, true);
  s.relationshipMemories = renameIdList(s.relationshipMemories, true);
  s.loverEventsSeen = renameIdList(s.loverEventsSeen, true);
  s.usedBaito = renameIdList(s.usedBaito, true);
  // 恋愛の答えは値側にキャラIDを持つ
  if (s.romanceChoices && typeof s.romanceChoices === "object") {
    for (const ans of Object.values(s.romanceChoices)) {
      if (ans && typeof ans.char === "string") ans.char = renameExactId(ans.char);
    }
  }
  // 接客履歴の客
  if (Array.isArray(s.baitoRecent)) {
    for (const entry of s.baitoRecent) {
      if (entry && Array.isArray(entry.customers)) entry.customers = renameIdList(entry.customers);
    }
  }
  // LIME受信箱（送信者・メッセージID・約束イベント）と予約
  // 付け替えは文字列の値がある時だけ行う。無い項目へ undefined を代入するとキーが生えてしまい、
  // セーブ（JSON化で undefined キーが落ちる）の前後で受信箱の形が変わってしまう。
  if (Array.isArray(s.inbox)) {
    for (const item of s.inbox) {
      if (!item || typeof item !== "object") continue;
      if (typeof item.id === "string") item.id = renameIdToken(item.id);
      if (typeof item.originId === "string") item.originId = renameIdToken(item.originId);
      if (item.msg && typeof item.msg === "object") {
        if (typeof item.msg.sender === "string") item.msg.sender = renameExactId(item.msg.sender);
        if (typeof item.msg.accept_event === "string") item.msg.accept_event = renameIdToken(item.msg.accept_event);
        if (typeof item.msg.origin_id === "string") item.msg.origin_id = renameIdToken(item.msg.origin_id);
      }
    }
  }
  if (s.pendingInvite && typeof s.pendingInvite === "object") {
    if (typeof s.pendingInvite.sender === "string") s.pendingInvite.sender = renameExactId(s.pendingInvite.sender);
    if (typeof s.pendingInvite.event === "string") s.pendingInvite.event = renameIdToken(s.pendingInvite.event);
    if (typeof s.pendingInvite.originId === "string") s.pendingInvite.originId = renameIdToken(s.pendingInvite.originId);
  }
  // 延期した夜の予定（イベントID）
  if (Array.isArray(s.deferredNightEvents)) {
    for (const entry of s.deferredNightEvents) {
      if (entry && typeof entry === "object" && typeof entry.id === "string") entry.id = renameIdToken(entry.id);
    }
  }
  // TRPG（部員・卓のGMと参加者）
  if (s.trpg && typeof s.trpg === "object") {
    if (s.trpg.club && typeof s.trpg.club === "object") s.trpg.club.members = renameIdKeys(s.trpg.club.members);
    if (s.trpg.cleared && typeof s.trpg.cleared === "object") {
      for (const rec of Object.values(s.trpg.cleared)) {
        if (!rec || typeof rec !== "object") continue;
        if (typeof rec.gm === "string") rec.gm = renameExactId(rec.gm);
        if (Array.isArray(rec.participants)) rec.participants = renameIdList(rec.participants);
      }
    }
  }
  // 東京訪問（同行者）
  if (s.tokyoVisits && typeof s.tokyoVisits === "object") {
    if (Array.isArray(s.tokyoVisits.plans)) {
      for (const plan of s.tokyoVisits.plans) {
        if (plan && typeof plan === "object" && typeof plan.characterId === "string") plan.characterId = renameExactId(plan.characterId);
      }
    }
    if (s.tokyoVisits.offers && typeof s.tokyoVisits.offers === "object") {
      s.tokyoVisits.offers = renameIdKeys(s.tokyoVisits.offers);
      for (const offer of Object.values(s.tokyoVisits.offers)) {
        if (offer && typeof offer === "object" && typeof offer.characterId === "string") offer.characterId = renameExactId(offer.characterId);
      }
    }
  }
}

// スキーマ30までのくじ券の値打ち（スキーマ31で1枚500円分のくじ券にまとめる時に使う）。
// 限定台くじのくじ券は1枚で1回10,000円＝20枚。アワードの無料券はくじごとに1枚で1回＝その時の1回の値段÷500円
const LEGACY_KUJI_TICKET_WORTH = 20;
const LEGACY_FREE_TICKET_WORTH = Object.freeze({ g1000: 1, g3000: 2, g5000: 6, g10000: 10 });
/** GCH25 より前の無料券（くじごとの枚数 kujiFree）を、1枚500円分のくじ券の枚数に直す（保存の移行と、昔の周回パッケージで使う） */
export function legacyFreeTickets(free) {
  if (!free || typeof free !== "object" || Array.isArray(free)) return 0;
  return Object.entries(free).reduce((sum, [id, n]) => sum + (Number.isInteger(n) && n > 0 ? n * (LEGACY_FREE_TICKET_WORTH[id] || 0) : 0), 0);
}

// くじの景品とLIMEの本文は、受け取った時点の商品名をセーブに持つ。
// メーカーは箱の絵に合わせた（2026-12-24 AIU41）。
const LEAF_MAKER_TEXT = [
  [/(?:ドバジ|アフサール) (ミント|ダブルアップル)/g, "AH $1"],
  [/(?:AH|ドバジ|アフサール) (コーラ|カシス|ホワイトムスク|ドラゴンフルーツ|バジル|ラベンダー|コットンキャンディ|ポップコーン|ハニー)/g, "ドバジ $1"],
  [/(?:AH|ドバジ|アフサール) (ラズベリー|ヒノキ|シーガ)/g, "アフサール $1"],
  [/(?:AH|ドバジ|アフサール) (ピスタチオ)/g, "フワリ $1"],
  [/(?:AH|ドバジ|アフサール) (ココナッツ|マンゴー|ローズ|ピーチ|バナナ|カルダモン|チョコレート)/g, "AH $1"],
  [/(?:AH|ドバジ|アフサール) (桜)/g, "フォースフェクタ $1"],
];
const currentFlavorText = text => LEAF_MAKER_TEXT.reduce((now, [from, to]) => now.replace(from, to), text.replace(/\bAF(?= )/g, "AH"));
// 景品の葉の名前にはメーカー名を付けない（箱の絵で分かる。オーナー 2026-12-27）。同じ味の葉が2つある2品だけ残す（flavors.json の short_name と同じ）。
const prizeLeafText = text => currentFlavorText(text)
  .replace(/(^|・)(?!ナイトサイド アールグレイ|アフサール ストロベリー)(?:AH|ドバジ|アフサール|フワリ|フォースフェクタ|ナイトサイド) /g, "$1");

const currentLeaf = id => typeof id === "string" && Object.hasOwn(RETIRED_FLAVOR_IDS, id) ? RETIRED_FLAVOR_IDS[id] : id;
// 手持ちと配合のグラム数は足す。熟練度は同じ系統で共有していたので高い方だけ残す。
function mergeLeafAmounts(table, mastery = false) {
  if (!table || typeof table !== "object" || Array.isArray(table)) return;
  const amount = key => Number.isFinite(table[key]) && table[key] >= 0 ? table[key] : 0;
  for (const [from, to] of Object.entries(mastery ? RENAMED_MASTERY_KEYS : RETIRED_FLAVOR_IDS)) {
    if (!Object.hasOwn(table, from)) continue;
    table[to] = mastery ? Math.min(MASTERY_THRESHOLDS.at(-1), Math.max(amount(to), amount(from))) : amount(to) + amount(from);
    delete table[from];
  }
}

// 通常の読込と、以前の周回から引き継いだ所持品・記憶に同じ処理を使う。
// 系統で記録したレシピの材料や課題名は変えず、実際の葉を指す箇所だけ付け替える。
export function migrateFlavorIds(s) {
  if (Array.isArray(s.flavors)) s.flavors = [...new Set(s.flavors.map(currentLeaf))];
  mergeLeafAmounts(s.flavorStock);
  mergeLeafAmounts(s.flavorMastery, true);
  // 引きかけの旧箱は、景品の順とグラム数を保ったまま受け取る葉を変更する。
  for (const box of Object.values(s.kuji || {})) {
    if (!Array.isArray(box?.prizes)) continue;
    for (const prize of [...box.prizes, box.lastOne]) {
      if (prize?.type !== "flavor") continue;
      if (prize.flavorId) prize.flavorId = currentLeaf(prize.flavorId);
      if (Array.isArray(prize.flavors)) for (const leaf of prize.flavors) {
        if (leaf?.id) leaf.id = currentLeaf(leaf.id);
      }
      if (typeof prize.name === "string") prize.name = prizeLeafText(prize.name);
      if (typeof prize.desc === "string") prize.desc = prizeLeafText(prize.desc);
    }
  }
  const f = s.flags || {}, memory = s.growth?.memory, first = f._ch1_opening?.firstBrew;
  if (f._prep_flavor) f._prep_flavor = currentLeaf(f._prep_flavor);
  mergeLeafAmounts(memory?.lastMix);
  for (const records of [memory?.crafts, memory?.homeTrials, s.ownRecipes, f._craft_practice_runs, f._craft_last_preparation]) {
    for (const row of Object.values(records || {})) mergeLeafAmounts(row?.mix);
  }
  // 再挑戦・工程の巻き戻しで旧銘柄を復活させない。消費前の在庫は現在の残量と別に統合する。
  const t = s.tournament;
  for (const amounts of [t?.stockSnap, t?.entryResources?.flavorStock, t?.victory?.voteMix,
    t?.winningMix, first?.mix, f._ch5?.secondCup?.mix]) mergeLeafAmounts(amounts);
  for (const attempt of [f._ch2_tournament, f._ch3_tournament, f._ch4?.match]) {
    mergeLeafAmounts(attempt?.entry?.flavorStock);
    mergeLeafAmounts(attempt?.rollback?.flavorStock);
    mergeLeafAmounts(attempt?.craft?.mix);
    mergeLeafAmounts(attempt?.craft?.masteryAtStart, true);
  }
  mergeLeafAmounts(first?.careSession?.mix);
  mergeLeafAmounts(first?.careSession?.masteryAtStart, true);
}

/** 旧スキーマのセーブを現行の形にそろえる（互換処理はここに集約） */
function migrate(s) {
  // 配列など、状態として解釈できない形は移行せず読み込み不可にする。
  if (!s || typeof s !== "object" || Array.isArray(s)) return null;
  const oldSchema = Number(s.schema) || 0;
  // 未来版は解釈・再保存せず、保存元とプレイ中の状態を保ったまま読込失敗にする。
  if (oldSchema > SCHEMA) return null;
  // 既定値で補う前に判定する。計測開始前の保存には、プレイ時間と全期間を計った印が無い。
  s.playMsFull = s.playMsFull === true && Number.isFinite(s.playMs) && s.playMs >= 0;
  // スキーマ31: 限定台くじのくじ券（KJ05・1枚で1回10,000円）と、アワードの無料券（#4619・くじごとの枚数 { くじのID: 枚数 }）を、
  // どのくじにも使える1つのくじ券（1枚500円分・GCH25）にまとめる。その時の値打ち（1回の値段÷500円）で足し合わせる
  if (oldSchema < 31) {
    const tickets = Number.isInteger(s.kujiTickets) && s.kujiTickets > 0 ? s.kujiTickets : 0;
    s.kujiTickets = tickets * LEGACY_KUJI_TICKET_WORTH + legacyFreeTickets(s.kujiFree);
  }
  delete s.kujiFree;
  // 欠落キーの補完は「キーが無い場合」だけを見るため、null や型の違う値が残ると
  // 後段の移行処理が例外で落ちる。新規の形と突き合わせ、型の合わない値は既定値へ戻す。
  // （解釈できる部分はそのまま進め、解釈できない部分だけを無効化する）
  const fresh = newState();
  for (const k of Object.keys(fresh)) {
    if (!(k in s)) continue;
    const def = fresh[k];
    if (def === null) continue; // null が正規の値（restDay・pendingInvite 等）は個別処理で検証する
    if (Array.isArray(def)) {
      if (!Array.isArray(s[k])) s[k] = def;
    } else if (typeof def === "object") {
      if (!s[k] || typeof s[k] !== "object" || Array.isArray(s[k])) s[k] = def;
    } else if (typeof s[k] !== typeof def) {
      s[k] = def;
    }
  }
  // 能力値の中身が数値でない場合も、表示や計算で NaN が広がらないよう既定値へ戻す。
  for (const key of STAT_KEYS) {
    if (s.stats && !Number.isFinite(s.stats[key])) s.stats[key] = fresh.stats[key];
    if (s.statsAtChapterStart && !Number.isFinite(s.statsAtChapterStart[key])) s.statsAtChapterStart[key] = fresh.statsAtChapterStart[key];
  }
  // スキーマ26: キャラID改名（IDREN01）。後段の移行処理が新IDで読めるよう、最初に付け替える。
  if (oldSchema < 26) renameCharIdsInSave(s);
  if (oldSchema < 27) {
    s.met ||= {};
    s.affinity ||= {};
    for (const id of KNOWN_AT_START) {
      s.met[id] = true;
      s.affinity[id] = Math.max(Number(s.affinity[id]) || 0, FIRST_HEART_POINTS);
      delete s.flags?.[`_affinity_first_meeting_pending_${id}`];
    }
    for (const id of Object.keys(s.affinity)) if (!hasAffinity(id)) delete s.affinity[id];
    for (const id of Object.keys(s.affinityCarry || {})) if (!hasAffinity(id)) delete s.affinityCarry[id];
    if (s.flags) {
      for (const key of Object.keys(s.flags)) {
        const pending = key.match(/^_affinity_first_meeting_pending_(.+)$/);
        if (pending && !hasAffinity(pending[1])) delete s.flags[key];
      }
    }
  }
  if (oldSchema < 9) {
    // 以前の経験値は★帯のコストを割って、次の1Pまでの進捗率として引き継ぐ。
    // 能力の現在値は減らさず、ロードだけで増やさない。旧端数が通常1Pを膨らませない。
    const oldCosts = [1, 1.5, 2, 3, 4];
    s.statXp = Object.fromEntries(STAT_KEYS.map((key) => {
      const cost = oldCosts[Math.max(0, Math.min(4, Math.ceil((s.stats?.[key] || 0) / 20) - 1))];
      const xp = Number(s.statXp?.[key]) || 0;
      return [key, Math.max(0, Math.min(1 - Number.EPSILON, xp / cost))];
    }));
  }
  if (!s.flags || typeof s.flags !== "object" || Array.isArray(s.flags)) s.flags = {};
  delete s.notes; // 常連ノートは廃止。旧セーブの残存キーを捨てる
  // ヌールの友情着地でも LIME を交換する。告白で断った旧セーブと、締めくくりで友情に着地した旧セーブに連絡先を補う。
  if ((s.flags._friend_noor || s.finales?.noor?.route === "friend") && !(s.lovers || []).includes("noor")) {
    s.flags._friend_noor = true;
    s.flags._lime_contact_noor = true;
    if (!Array.isArray(s.contacts)) s.contacts = [];
    if (!s.contacts.includes("noor")) s.contacts.push("noor");
  }
  // 旧セーブから廃止したスポット・人物・噂の履歴を取り除く。
  if (oldSchema < 30) {
    delete s.fortune;
    delete s.fortuneDay;
    for (const key of Object.keys(s.flags)) {
      if (key.startsWith("_fortune_") || key.includes("uranaishi") || key.includes("_fortune_rumor")) delete s.flags[key];
    }
    for (const table of [s.met, s.affinity, s.affinityCarry, s.story]) delete table?.uranaishi;
    delete s.visits?.uranaishi;
    delete s.visits?.fortune;
    delete s.visitedDay?.fortune;
    const rumor = "lime_tsumugi_fortune_rumor";
    s.contacts = (s.contacts || []).filter(id => id !== "uranaishi");
    s.limeRead = (s.limeRead || []).filter(id => id !== rumor);
    s.inbox = (Array.isArray(s.inbox) ? s.inbox : []).filter(item => item?.id !== rumor && item?.msg?.id !== rumor && item?.msg?.sender !== "uranaishi");
  }
  // #577: 旧保存は未訪問でもBAR利用と従来の初対面を維持する。噂・目撃・面識は補わない。
  // 現行schemaで再保存してもこの許可を保持し、新規ゲームには付けない。
  if (oldSchema < 16) s.flags._axe_bar_legacy_access = true;
  if (oldSchema < 25) s.flags._dense_pack_legacy = true;
  // DAY8だけでVSの導入を補えるのは、夜の予定を延期できなかった保存だけ。本編の既読には触れない。
  if (oldSchema < 12 && s.chapter === 1 && s.day >= 8 && !s.flags._ch1_mid) s.flags._battle_intro_legacy = true;
  // スキーマ12。古いセーブの延期は空から始め、読了を推測しない。
  const nightIds = new Set();
  s.deferredNightEvents = (Array.isArray(s.deferredNightEvents) ? s.deferredNightEvents : []).filter((entry) => {
    if (!entry || typeof entry.id !== "string" || !entry.id || !Number.isInteger(entry.chapter) || entry.chapter < 1
      || !Number.isInteger(entry.originalDay) || entry.originalDay < 1 || !Number.isInteger(entry.deferredOn)) return false;
    const key = `${entry.chapter}:${entry.id}`;
    if (nightIds.has(key)) return false;
    nightIds.add(key);
    return true;
  });
  if (!s.restDay || s.restDay.chapter !== s.chapter || s.restDay.day !== s.day) s.restDay = null;
  else s.restDay = { chapter: s.chapter, day: s.day, fullDay: s.restDay.fullDay === true,
    illnessHealth: ["green", "yellow", "red"].includes(s.restDay.illnessHealth) ? s.restDay.illnessHealth : null };
  s.loveCarry = Object.fromEntries(Object.entries(s.loveCarry && typeof s.loveCarry === "object" ? s.loveCarry : {})
    .filter(([, v]) => Number.isFinite(v) && v >= 0 && v < 1));
  s.baitoRecent = (Array.isArray(s.baitoRecent) ? s.baitoRecent : [])
    .filter((entry) => entry && typeof entry.id === "string" && entry.id && Number.isInteger(entry.chapter) && entry.chapter > 0
      && Number.isInteger(entry.day) && entry.day > 0)
    .map((entry) => ({ id: entry.id, chapter: entry.chapter, day: entry.day,
      customers: [...new Set((Array.isArray(entry.customers) ? entry.customers : []).filter((id) => typeof id === "string" && id))] }))
    .slice(-4);
  s.affinityCarry = Object.fromEntries(Object.entries(s.affinityCarry && typeof s.affinityCarry === "object" ? s.affinityCarry : {})
    .filter(([, v]) => Number.isFinite(v) && v >= 0 && v < 1));
  // 旧版は私服デートを店舗訪問の6回目で再生していた。読んだ保存を重ねて再生しない。
  if (oldSchema < 6 && (s.story?.minto || 0) >= 6) {
    s.story.minto -= 1;
    s.flags._minto_fifth_done = true;
  }
  if (oldSchema < 6 && (s.story?.adam || 0) >= 5) {
    s.story.adam -= 1;
    s.flags._adam_arcade_done = true;
  }
  s.inbox = (Array.isArray(s.inbox) ? s.inbox : []).filter((i) => i && typeof i.id === "string" && i.msg && typeof i.msg === "object");
  for (const item of s.inbox) {
    // 旧版のましろの地元デートは未返信の誘いだけ失効させ、会話履歴や東京の約束は残す。
    if (item.msg.accept_event === "date_mashiro" && !item.done) {
      item.done = true;
      item.result = item.replyState = "expired";
    }
    // 再案内の一意IDを元の約束IDとして保存した旧ロードの誤記録も修復する。
    item.originId = item.msg.origin_id || item.originId || item.id;
    if (item.originId === "lime_fookah_promo_1" && Array.isArray(item.msg.messages)) {
      item.msg.messages = item.msg.messages.map(line => {
        if (typeof line === "string") return currentFlavorText(line);
        if (typeof line?.text === "string") line.text = currentFlavorText(line.text);
        return line;
      });
    }
    if (!["waiting", "replied", "expired", "none"].includes(item.replyState)) {
      const replyable = item.msg.type === "invitation" || !!item.msg.replies?.length;
      item.replyState = !replyable ? "none" : !item.done ? "waiting"
        : item.result === "expired" || item.expired ? "expired" : "replied";
    }
  }
  if (oldSchema < 6) {
    // 旧版の店舗招待で誤って付いた外出完了は、実際の外出の承諾と完了が残る場合だけ引き継ぐ。
    for (const id of ["minto", "naru", "adam", "tsumugi", "ageha"]) {
      if (s.flags[`_outing_done_${id}`] && !s.inbox.some((i) => i.result === "accepted" && i.msg.accept_event === `outing_${id}_1`)) {
        delete s.flags[`_outing_done_${id}`];
      }
    }
  }
  if (s.pendingInvite && (typeof s.pendingInvite !== "object" || Array.isArray(s.pendingInvite)
    || s.pendingInvite.event === "date_mashiro")) s.pendingInvite = null;
  if (s.pendingInvite && typeof s.pendingInvite === "object") {
    const inv = s.pendingInvite;
    const candidates = [...s.inbox].reverse().filter((i) => i.msg.sender === inv.sender && i.msg.accept_event === inv.event);
    const item = inv.originId
      ? candidates.find((i) => i.id === inv.originId || i.originId === inv.originId)
      : candidates[0];
    inv.day ??= s.day;
    inv.originId = item?.originId || inv.originId || null;
    inv.afterClose ??= !!item?.msg.after_close;
  }
  // 隠し恋愛値・締めくくり（スキーマ8）。壊れた値は捨て、無いものは空から始める（読んでいない質問を埋めない）
  const record = (v) => v && typeof v === "object" && !Array.isArray(v) ? v : {};
  s.romance = Object.fromEntries(Object.entries(record(s.romance)).filter(([, v]) => Number.isInteger(v) && v > 0));
  s.romanceChoices = Object.fromEntries(Object.entries(record(s.romanceChoices))
    .filter(([, a]) => a && typeof a.char === "string" && Number.isInteger(a.value) && a.value >= 0));
  s.finales = Object.fromEntries(Object.entries(record(s.finales))
    .filter(([, f]) => f && ["lover", "romance", "friend"].includes(f.route)));
  if (oldSchema < 8) {
    // 旧版は好感度MAXだけで告白を自動予約していた。恋愛の答えが無い予約は残さない（既存の恋人関係はそのまま）
    delete s.flags._confession_due;
    delete s.flags._confession_wait;
  }
  // 訪問・好感度から、新しい台詞を読んだと推測しない。オート・手動枠に同じ処理を使う。
  s.relationshipMemories = Array.isArray(s.relationshipMemories)
    ? [...new Set(s.relationshipMemories.filter((id) => typeof id === "string"))]
    : [];
  // ダイジェストの記録も、読んだものだけ。導入前の保存は空から始め、既読・好感度から補わない（#5332）。
  s.relationshipDigests = sanitizeRelationshipDigests(s.relationshipDigests);
  // 自分の一台（RCP01）。導入前の保存は空から始め、家の試作から補わない。
  s.ownRecipes = sanitizeOwnRecipes(s.ownRecipes);
  // グラム在庫の導入前のセーブ: 持っていたフレーバーは1箱（50g）ぶんとして引き継ぐ
  if (!s.flavorStock) {
    s.flavorStock = Object.fromEntries((s.flavors || ["double_apple"]).map((id) => [id, 50]));
    if (s.flags?._rio_sample) s.flavorStock.nightside_earlgrey = 50;
  }
  // スキーマ14。旧無料プレビューの試遊から購入・クリアを推測しない。
  const trpg = record(s.trpg);
  // スキーマ29。旧セーブの完了概要は維持し、保存されていない卓の台詞・選択・出目は補わない。
  // スキーマ35: 葉っぱ耳の郵便猫（leaf-mail）はいばら姫の本（thorn-princess）に替わった（TSG38）。棚の本と買った本だけ付け替える。
  // 遊び終えた記録は旧い本のまま残す（引退した本として部の点に数え、最終シナリオの条件にも数える）。
  const renamedBook = id => oldSchema < 35 && id === "leaf-mail" ? "thorn-princess" : id;
  const ids = value => [...new Set((Array.isArray(value) ? value : []).filter(id => typeof id === "string" && id).map(renamedBook))];
  // スキーマ15。MAXや過去の卓から設立・入部を推測せず、購入とクリアは保持する。
  const club = record(trpg.club);
  const clubDate = v => v && Number.isInteger(v.chapter) && v.chapter >= 2 && Number.isInteger(v.day) && v.day > 0;
  const founded = clubDate(club.founded) ? club.founded : null;
  s.trpg = { stock: ids(trpg.stock), owned: ids(trpg.owned),
    cleared: Object.fromEntries(Object.entries(record(trpg.cleared)).filter(([, v]) => v && typeof v.ending === "string"
      && Number.isInteger(v.chapter) && v.chapter >= 2 && Number.isInteger(v.day) && v.day > 0
      && typeof v.gm === "string" && Array.isArray(v.participants))),
    // しおり（TMX13）: 途中の卓は1つだけ。形が崩れたものは捨て、最初から遊び直せばよい。
    ...(trpg.bookmark && typeof trpg.bookmark.id === "string" && Array.isArray(trpg.bookmark.actions) && trpg.bookmark.actions.length
      && trpg.bookmark.actions.every(a => Array.isArray(a) && typeof a[0] === "string") && trpg.bookmark.assignments
      && typeof trpg.bookmark.assignments === "object" && Number.isInteger(trpg.bookmark.seed) ? { bookmark: trpg.bookmark } : {}),
    shifts: (Array.isArray(trpg.shifts) ? trpg.shifts : []).filter(v => v && typeof v.id === "string"
      && Number.isInteger(v.chapter) && Number.isInteger(v.day) && [0, 1].includes(v.slot) && typeof v.busy === "boolean"),
    club: { founded, members: founded ? Object.fromEntries(Object.entries(record(club.members))
      .filter(([id, date]) => id && !["sumi", "naru"].includes(id) && clubDate(date)
        && (date.chapter > founded.chapter || date.chapter === founded.chapter && date.day >= founded.day))) : {} },
  };
  // スキーマ32: 炭は消耗品（COAL01）。それまで持っていた炭は、1種類につき1箱分の個数にする（フラット54個・キューブ36個など）。
  // 持っていなかった炭（売った炭も）は0個（大会では足りない分が支給される）
  if (oldSchema < 32) {
    const had = new Set(Array.isArray(s.owned) ? s.owned : []);
    s.coalStock = Object.fromEntries(Object.keys(COAL_BOX_PIECES).filter((id) => had.has(id)).map((id) => [id, COAL_BOX_PIECES[id]]));
  }
  s.coalStock = cleanCoalStock(s.coalStock);
  // スキーマ33: 旧セーブは所持なしから。読了済みの配達は巻き戻さない。
  s.ramuneStock = cleanRamuneStock(s.ramuneStock);
  s.consumableEffects = oldSchema < 37 ? {} : cleanConsumableEffects(s.consumableEffects, oldSchema);
  if (!Number.isSafeInteger(s.shishaShopSpend) || s.shishaShopSpend < 0) s.shishaShopSpend = 0;
  for (const k of Object.keys(fresh)) if (!(k in s)) s[k] = fresh[k];
  // 旧/現行セーブで欠落した上司の連絡先だけを補い、交流やひよりの読了は推測しない。
  if (!Array.isArray(s.contacts)) s.contacts = [];
  if (!s.contacts.includes("sumi")) s.contacts.push("sumi");
  s.reel = { ...fresh.reel, ...s.reel };
  // reel の中身に null が残ると、<10 の導入判定や後段の演出で落ちる。形だけ先にそろえる。
  if (!Array.isArray(s.reel.pending)) s.reel.pending = [];
  // applied が無い旧セーブは、抽選時に報酬を受け取り済み。
  for (const r of s.reel.pending) {
    if (r && typeof r === "object" && !Object.hasOwn(r, "applied")) r.applied = true;
  }
  if (!s.reel.note || typeof s.reel.note !== "object" || Array.isArray(s.reel.note)) s.reel.note = {};
  s.keepsakes = [...new Set((Array.isArray(s.keepsakes) ? s.keepsakes : []).filter((id) => typeof id === "string"))];
  if (oldSchema < 10) {
    s.reel.installed = !!(s.reel.introDone || s.reel.count || s.reel.pending.length || s.spotVisits?.c_station);
  }
  if (s.reel.installed) s.flags.pakki_app_installed = true; // 導入済みの旧セーブも観音堂の会話の条件を満たす
  // 廃止パイプ（pipe_middle / pipe_high / pipe_highest）は買値で全額返金し、所持・装備から外す。
  const pipeRefunds = { pipe_middle: 30000, pipe_high: 100000, pipe_highest: 300000 };
  if (Array.isArray(s.owned) && s.owned.some((id) => id in pipeRefunds)) {
    let refund = 0;
    for (const id of new Set(s.owned)) {
      if (id in pipeRefunds) refund += pipeRefunds[id];
    }
    s.owned = s.owned.filter((id) => !(id in pipeRefunds));
    s.money = (Number(s.money) || 0) + refund;
  }
  if (s.equip && typeof s.equip === "object" && s.equip.pipe in pipeRefunds) {
    s.equip.pipe = "harry_the_moon";
  }
  s.money = Math.min(MAX_MONEY, Math.max(0, Math.round(s.money)));
  // 旧版は冒頭で50gを所持していた。消費済み・売却済みの分も渡し直さず、
  // 現在の在庫と進行を保つ。新規19の受取は home-rig.js で一度だけ確定する。
  if (oldSchema < 19) s.flags._sumi_double_apple_received = true;
  // 旧セーブで自分の台も持っていれば、卓上台を返却する。返却後は売却しても貸し直さない。
  if (Array.isArray(s.owned)) {
    closeSumiRigLoan(s);
    const midDone = s.flags._ev_midcheck || s.flags._ch1_mid?.feedbackRead || Number(s.chapter) >= 2;
    if (midDone && !s.flags._sumi_rig_returned && !s.owned.includes(SUMI_RIG)) s.owned.push(SUMI_RIG);
  }
  // DAY7でなるに勝った保存は、1対1の勝利として扱う（#5938）。経験値は後から足さない。
  if (s.flags._ch1_mid?.match?.result === "win" && !hasRivalWin(s, "naru")) recordRivalWin(s, "naru", 1);
  migratePersonLessons(s);
  // equip.rig は自分で選んだときだけ保存。未指定と、所持しなくなった台は自動選択。
  if (s.equip?.rig !== undefined && !isOwnedRig(s, s.equip.rig)) delete s.equip.rig;
  // 以前のDAY15大会セーブも、進行状況を保って正しい大会日に揃える。
  if (s.chapter === 1 && s.day > TOURNAMENT_DAY) s.day = TOURNAMENT_DAY;
  s.tournament ||= { attempts: 0, lastRank: null };
  s.tournament.losses ??= 0;
  s.tournament.lastLossAttempt ??= null;
  s.tournament.retryAssist ??= false;
  if (oldSchema < 18 && s.chapter === 1 && s.phase === "tournament"
    && !s.tournament.entryResources && s.tournament.stockSnap
    && Number.isFinite(s.stamina)) {
    // 失われた開始体力は逆算しない。移行時の現在値を一度固定し、再保存後も維持する。
    s.tournament.entryResources = {
      version: 1, flavorStock: { ...s.tournament.stockSnap },
      stamina: s.stamina, source: "legacy-load",
    };
  }
  s.tokyoVisits = restoreTokyoVisits(oldSchema < 20 ? null : s.tokyoVisits);
  s.flavorMastery = Object.fromEntries(Object.entries(record(s.flavorMastery))
    .filter(([id, xp]) => /^[a-z0-9_]+$/.test(id) && Number.isFinite(xp) && xp >= 0)
    .map(([id, xp]) => [id, Math.min(MASTERY_THRESHOLDS.at(-1), xp)]));
  if (oldSchema < 39) {
    // 店の自主練習だけを整理。試供品を含む手持ちの葉・既読・勤務日・獲得した熟練度は残す。
    delete s.staffPractice;
    delete s.visitedDay?.tonari_practice;
    delete s.visitedDay?.tonari_strawberry;
    const f = s.flags;
    delete f._ch2_strawberry_sample_given;
    delete f._ch2_strawberry_trial;
    for (const key of Object.keys(f)) {
      if (/^_mastery_practice_\d+:\d+_self$/.test(key)) delete f[key];
    }
    if (Array.isArray(f._craft_practice_runs)) {
      f._craft_practice_runs = f._craft_practice_runs.filter(run => run?.kind !== "self");
    }
    // 前回の配合のキーは [章, 店の専用在庫を使用, 注文]。第2章の大会準備は支給に切り替える。
    const previous = record(f._craft_last_preparation);
    for (const key of Object.keys(previous)) {
      if (/^\[\d+,true,"(?:self|strawberry_trial)"\]$/.test(key)) delete previous[key];
    }
    for (const order of ["early", "midcheck"]) {
      const from = JSON.stringify([2, true, order]);
      if (!Object.hasOwn(previous, from)) continue;
      previous[JSON.stringify([2, false, order])] ??= previous[from];
      delete previous[from];
    }
  }
  migrateFlavorIds(s);
  s.flavorLessons = Array.isArray(s.flavorLessons) ? [...new Set(s.flavorLessons.filter(x => typeof x === "string"))] : [];
  // アダムのダブルアップルの話は第3回から第4回へ移した（#1466）。第3回で受け取った旧セーブに第4回で二重付与しない。
  if (s.flavorLessons.includes("ch1_adam_third") && !s.flavorLessons.includes("ch1_adam_fourth")) s.flavorLessons.push("ch1_adam_fourth");
  // 第4回を読了済みの旧セーブは再生できないため、受け取り済みの旧回を除いた不足分だけ補う。
  if (oldSchema < 23) {
    const readFourth = [
      [(s.story?.naru || 0) >= 5, "ch1_naru_fourth", { vanilla: 1 }],
      [!!s.flags?._ch2_read_ch2_kumicho_fourth, "ch2_kumicho_fourth", { dragonfruit: 1 }],
      [!!s.flags?._ch2_read_ch2_kuraudo_fourth, "ch2_kuraudo_fourth", { rose: 1 }],
    ];
    for (const [read, dialogue_id, flavor_lesson] of readFourth) {
      if (read) learnFlavorStory(s, { dialogue_id, metadata: { flavor_lesson } }, {}, { growth: false });
    }
  }
  // 第4回読了済みの旧セーブは再生できない。第2回・反復回で受け取った分を除き、未取得分だけ補う。
  if (oldSchema < 24 && (s.story?.rio || 0) >= 4) {
    learnFlavorStory(s, {
      dialogue_id: "ch1_rio_fourth",
      metadata: { flavor_lesson: { rose: 1, lychee: 1, blueberry: 1 } },
    }, {}, { growth: false });
  }
  if (oldSchema < 21 && s.chapter === 1 && s.phase === "tournament") s.flags._legacy_mint_tournament = true;
  // スキーマ22。周回（NG+）の土台。既存セーブはすべて1周目で、既存の値は変えない。
  // cycleId は欠けているときだけ発行する（移行を冪等に保ち、再読込でIDが揺れないようにする）。
  if (oldSchema < 22) {
    s.cycle = 1;
    if (typeof s.cycleId !== "string" || !s.cycleId) s.cycleId = newCycleId();
    s.cycleStartStats = Object.fromEntries(STAT_KEYS.map((k) => [k, 10]));
    s.carryOptions = null;
  }
  // 壊れた周回メタは、開始時能力（難易度の入力になる）を守るため初期値側へ倒す。
  if (!Number.isInteger(s.cycle) || s.cycle < 1) s.cycle = 1;
  if (typeof s.cycleId !== "string" || !s.cycleId) s.cycleId = newCycleId();
  if (!s.cycleStartStats || typeof s.cycleStartStats !== "object" || Array.isArray(s.cycleStartStats)
    || STAT_KEYS.some((k) => !Number.isFinite(s.cycleStartStats[k]))) {
    s.cycleStartStats = Object.fromEntries(STAT_KEYS.map((k) => [k, 10]));
  }
  if (s.carryOptions !== null && (typeof s.carryOptions !== "object" || Array.isArray(s.carryOptions))) s.carryOptions = null;
  // くじ券（GCH25）。無い・壊れた・負の値は0。旧券の換算分（#4775）は新規獲得の上限では切り捨てず、保存上の上限より多い分だけ捨てる。
  s.kujiTickets = Number.isInteger(s.kujiTickets) && s.kujiTickets > 0 ? Math.min(KUJI_TICKET_HARD_MAX, s.kujiTickets) : 0;
  // プレイ時間（#2902）。数え始める前の保存は 0 から数え、最初からの時間ではないことを残す。
  if (!Number.isFinite(s.playMs) || s.playMs < 0) s.playMs = 0;
  // schema27以前は初回の火種6を所持にだけ加算した。実際に渡した印がある保存だけ、
  // 所持・支払を動かさず累計へ一度だけ足す。すでに上限まで通常獲得した保存も没収しない。
  if (oldSchema < 28 && s.flags[STARTER_FLAG] === true && s.growth && typeof s.growth === "object"
    && !Array.isArray(s.growth) && s.growth.starterAccounted !== true) {
    const earned = s.growth.earned;
    s.growth.earned = (Number.isFinite(earned) && earned > 0 ? Math.floor(earned) : 0) + LEGACY_STARTER_HIDANE;
    s.growth.starterAccounted = true;
  }
  // サンプルレシピは、手に入れた葉から毎回決まる（core/recipe-book.js）。前の版の、発見・交流で覚えた記録と印は使わない。
  if (oldSchema < 36) {
    delete s.recipes;
    for (const key of Object.keys(s.flags)) {
      if (/^_(?:home_research$|tried_mix_notes$|cafe_recall_|note_(?:recipe|idea)_|recipe_return_)/.test(key)) delete s.flags[key];
    }
  }
  s.schema = SCHEMA;
  return s;
}

// ---------------------------------------------------------------- プレイ時間（#2902）
// タイトルにいる間と、タブが隠れている間は数えない。保存の直前に、前に数えた時刻からの分を playMs へ足す。
let playClockAt = null;
// 実際のブラウザで表示中のときだけ数える（document の無い・表示状態を持たない node の検査では数えない）。
const pageVisible = () => typeof document !== "undefined" && document.visibilityState === "visible";
/** タブの表示が切り替わったら呼ぶ（main.js の起動で visibilitychange に登録する）。隠れている間の時間は数えない */
export function tickPlayTime() {
  const now = Date.now();
  if (state && playClockAt !== null && now > playClockAt) state.playMs = (Number.isFinite(state.playMs) ? state.playMs : 0) + now - playClockAt;
  playClockAt = state && pageVisible() ? now : null;
}

/** いまのプレイ時間（ms）。まだ保存していない分も含める */
export function playTimeMs(value = state) {
  const saved = Number.isFinite(value?.playMs) ? value.playMs : 0;
  return value === state && playClockAt !== null ? saved + Math.max(0, Date.now() - playClockAt) : saved;
}

// このタブの進行の基になったAUTO原文。枠の表示・確認だけでは更新しない。
let autoBaseRaw = null;
let currentAutoRaw = null;
function readRaw(key) {
  try { return localStorage.getItem(key); } catch { return null; }
}

export { readRaw as readSlotRaw };

/** 現在のプレイが読み込んだ、または書き込んだ AUTO の原文。 */
export const currentAutoSaveSource = () => currentAutoRaw;

export function setState(s, baseRaw = readRaw(SAVE_KEY), { sourceRaw = null, autoResume = false } = {}) {
  const previousAutoRaw = currentAutoRaw;
  autoBaseRaw = baseRaw;
  currentAutoRaw = sourceRaw ? baseRaw : null;
  // 読み込んだ保存は、その区切り（日・章・場面）が端末にある。はじめからは、最初の保存で書く。
  writtenCheckpoint = sourceRaw && s ? checkpointOf(s) : null;
  pendingRaw = null;
  state = s;
  playClockAt = s && pageVisible() ? Date.now() : null;
  emit("state-replaced", { sourceRaw, previousAutoRaw, autoResume });
  emit("hud"); // ロード・はじめからでも、前の残量と通知を画面に持ち越さない。
  return state;
}

export function newGame(baseRaw) {
  // 最初の長い会話の前に、ブラウザが保存を拒否していれば知らせる。
  try {
    const probe = "suien_remake_save_probe";
    localStorage.setItem(probe, "1");
    localStorage.removeItem(probe);
  } catch { noteSaveResult(false); }
  return setState(newState(), baseRaw);
}

let lastComplementedAutosaveRaw = null;

// 寝る時のオートセーブ（#4716 OPF01・2026-12-04 オーナー「オートセーブは基本的に寝た時ぐらいに寄せたい」
// 「マップのメニューUIからセーブ/ロードもできて……セーブボタンを作る＋寝てもセーブ」）。
// AUTOへ書くのは、区切り（周回・章・日・場面）が前に書いた時から変わった時（寝て日付が変わる・章や大会に入る・大会を終える）と、
// 自分で決めた時（地図のセーブ・タイトルへ戻る）・やり直しを防ぐ時（くじ・スロットの結果を演出の前に）だけ（force）。
// 日常（phase "daily"）の同じ日の途中の save() は中断時の控えだけを更新する。AUTO・クラウドには書かない。
// 冒頭・大会・後日談など日常でない場面は、勝敗や読んだ場面を失わないよう今までどおり毎回書く（知らせは区切りの時だけ）。
// 本編の起動（main.js）が有効にする。node の検査と自動操作のブラウザの検査は、今までどおり毎回書く（どの時点の保存からも再開できることを調べる）。
let bedtimeSaves = false;
export function useBedtimeSaves(on = true) { bedtimeSaves = !!on; }
export const bedtimeSavesOn = () => bedtimeSaves;
/** 保存の区切り。寝て日付が変わる・章や大会に入ると変わる。 */
export const checkpointOf = (s) => (s ? `${s.cycleId || ""}|${s.chapter}|${s.day}|${s.phase}` : "");
/** いま端末の AUTO にある区切り（書いた時・読み込んだ時に覚える）。 */
let writtenCheckpoint = null;
// 最後の安全な save() 時点の進行。強制終了用の控えとは別に、このタブが更新のため読み直す直前にも使う。
let pendingRaw = null;
// 端末に保存できない状態（容量いっぱい・保存を禁止した設定など）が続いている間は true。
// 失敗し始めた最初の1回だけ "save-failed" を知らせ、保存できたら "save-recovered" で戻す（#3726 B-7）。
let saveFailing = false;
function noteSaveResult(saved) {
  if (saved === !saveFailing) return;
  saveFailing = !saved;
  try { emit(saved ? "save-recovered" : "save-failed"); } catch { /* 通知の失敗で遊びを止めない */ }
}

function persisted(immediate, protect = false) {
  noteSaveResult(true);
  try { emit("save-persisted", { immediate, protect }); } catch { /* 端末への保存は完了している */ }
}

/** 中断時の控えは、元になったAUTO原文まで一致する場合だけ再開候補にする。 */
export function peekInterruptedSaveEntry() {
  try {
    const autoRaw = localStorage.getItem(SAVE_KEY);
    if (!autoRaw) return null;
    const pair = JSON.parse(localStorage.getItem(INTERRUPTED_KEY));
    if (pair?.base !== autoRaw || typeof pair.raw !== "string" || pair.raw === autoRaw) return null;
    const data = parseSave(pair.raw);
    const parent = parseSave(autoRaw);
    if (!data?.day || data.phase !== "daily" || checkpointOf(data) !== checkpointOf(parent)
      || !isLoadableSave(data)) return null;
    return { key: INTERRUPTED_KEY, raw: pair.raw, data, autoRaw };
  } catch { return null; }
}

/** 端末にあった直前の進行。世代の異なるゲームでも読み込み可能かを先に調べる。 */
export function peekPreviousSaveEntry() {
  const raw = readRaw(PREVIOUS_KEY);
  const autoRaw = readRaw(SAVE_KEY);
  if (!raw || raw === autoRaw) return null;
  const data = parseSave(raw);
  if (!data?.day || !isLoadableSave(data)) return null;
  return { key: PREVIOUS_KEY, raw, data, autoRaw };
}

/** はじめから・周回・引き継ぎ等でAUTOを置き換える直前に呼ぶ。退避できなければ上書きしない。 */
export function protectAutoSave(expectedRaw) {
  try {
    if (localStorage.getItem(SAVE_KEY) !== expectedRaw) return false;
    const old = parseSave(expectedRaw);
    if (old?.day && isLoadableSave(old)) localStorage.setItem(PREVIOUS_KEY, expectedRaw);
    return localStorage.getItem(SAVE_KEY) === expectedRaw;
  } catch { return false; }
}

function clearInterruption(base) {
  try {
    if (JSON.parse(localStorage.getItem(INTERRUPTED_KEY))?.base === base) localStorage.removeItem(INTERRUPTED_KEY);
  } catch { /* AUTOと一致しない控えは次の再開候補にならない */ }
}

// デバッグ試遊の使い捨て状態。save() は成功を返しつつ端末・実績・ギャラリーへ一切書かない。
const ephemeralStates = new WeakSet();
export function enterEphemeralState(tempState) {
  const prev = state;
  ephemeralStates.add(tempState);
  state = tempState;
  let restored = false;
  return () => {
    if (restored) return;
    restored = true;
    if (state === tempState) state = prev;
  };
}

// 任意の長い勤務は、体力・台詞・給料・枠を分割して保存しない。LOADされた別ownerは妨げない。
const actionSaveHolds = new WeakMap();
export function holdActionSave(owner) {
  actionSaveHolds.set(owner, (actionSaveHolds.get(owner) || 0) + 1);
  let released = false;
  return () => {
    if (released) return;
    released = true;
    const count = actionSaveHolds.get(owner) - 1;
    if (count) actionSaveHolds.set(owner, count); else actionSaveHolds.delete(owner);
  };
}

/** アワードの記録を初めて作る時に、すでに満たした条件を補う元（オートと手動の枠）。 */
const awardSeeds = () => SAVE_SLOTS.map(slot => readSlot(slot.key));

function writeSave(target = state, { manualLoad = false, expectedRaw = autoBaseRaw, force = false, replace = false } = {}) {
  if (target && ephemeralStates.has(target)) return { raw: null, saved: true };
  // 一時保留は容量エラーではない。最後の安全なAUTOを保ち、呼出側の行動末で通常保存する。
  if (target && actionSaveHolds.has(target)) return { raw: null, saved: false };
  if (!target) return { raw: null, saved: false };
  // 初回の旧slot LOADでも、上書き前のオートセーブにある実績を先に補完する。
  try {
    const oldRaw = localStorage.getItem(SAVE_KEY);
    if (oldRaw && oldRaw !== lastComplementedAutosaveRaw) {
      const oldSave = parseCastSave(oldRaw);
      if (oldSave && typeof oldSave === "object") { recordGalleryProgress(oldSave); scanAwards(oldSave, { seeds: awardSeeds }); }
      lastComplementedAutosaveRaw = oldRaw;
    }
  } catch { /* 旧記録の補完失敗で現在の保存を妨げない */ }
  // 手動枠からの復帰でも、現在のプレイに切り替える前に移行後の内容を AUTO に書く。
  emit("prepare-save", target);
  recordGalleryProgress(target);
  // アワード（#4619）。いま遊んでいる state だけ獲得を知らせる。判定の失敗で保存を止めない。
  try { scanAwards(target, { notify: target === state, seeds: awardSeeds }); } catch { /* 記録できなくても遊べる */ }
  if (target === state) tickPlayTime();
  const checkpoint = checkpointOf(target);
  const fresh = writtenCheckpoint === null; // はじめからの最初の書き込み（知らせない）
  const turned = checkpoint !== writtenCheckpoint;
  // 途中で画面を閉じても、行動の途中ではなく最後の安全な区切りに戻れるようにする。
  if (bedtimeSaves && !force && !manualLoad && target === state && !turned && target.phase === "daily") {
    try {
      target.savedAt = Date.now();
      pendingRaw = JSON.stringify(target);
    } catch { pendingRaw = null; }
    try {
      if (localStorage.getItem(SAVE_KEY) !== expectedRaw) return { raw: null, saved: false, conflict: true };
      if (pendingRaw && expectedRaw) {
        localStorage.setItem(INTERRUPTED_KEY, JSON.stringify({ base: expectedRaw, raw: pendingRaw }));
      } else noteSaveResult(false);
    } catch { noteSaveResult(false); }
    return { raw: null, saved: true, deferred: true };
  }
  target.savedAt = Date.now();
  let raw = null;
  try {
    raw = JSON.stringify(target);
    const oldRaw = localStorage.getItem(SAVE_KEY);
    if (!manualLoad && oldRaw !== expectedRaw) {
      return { raw, saved: false, conflict: true };
    }
    const replacing = !!oldRaw && (replace || (fresh && target === state));
    const previous = replacing && readRaw(PREVIOUS_KEY);
    if (replacing && !protectAutoSave(oldRaw)) {
      if (localStorage.getItem(SAVE_KEY) !== oldRaw) return { raw, saved: false, conflict: true };
      noteSaveResult(false);
      return { raw, saved: false };
    }
    try {
      localStorage.setItem(SAVE_KEY, raw);
    } catch (error) {
      // 控えから戻そうとしてAUTOに書けなかったときも、選んだ控えを失わない。
      if (previous && readRaw(PREVIOUS_KEY) === oldRaw) localStorage.setItem(PREVIOUS_KEY, previous);
      throw error;
    }
    clearInterruption(oldRaw);
    autoBaseRaw = raw;
    if (target === state) currentAutoRaw = raw;
    lastComplementedAutosaveRaw = raw;
    writtenCheckpoint = checkpoint;
    if (target === state) pendingRaw = null;
    persisted(force || turned, replacing);
    return { raw, saved: true, turned: turned && !fresh };
  } catch {
    /* プライベートウィンドウ等で失敗しても遊べるようにする（画面には一度だけ知らせる） */
    noteSaveResult(false);
    return { raw, saved: false };
  }
}

export function autoSaveResult({ force = false } = {}) {
  const result = writeSave(state, { force });
  if (result.conflict) {
    try { emit("save-conflict"); } catch { /* 通知の失敗でもAUTOの上書きは防ぐ */ }
  }
  return result;
}

/**
 * 進み具合を保存する。寝る時のオートセーブでは、日常の同じ日の途中は書かずに true を返し、区切り（日・章・場面）が変わった時に書く。
 * force は今すぐ書く（くじ・スロットの結果を演出の前に・タイトルへ戻る）。「オートセーブしました」は区切りで書いた時だけ知らせる。
 */
export function save({ quiet = false, force = false } = {}) {
  const { saved, turned } = autoSaveResult({ force });
  if (saved && turned && !quiet) {
    try { emit("autosave-saved"); } catch { /* 保存は完了している。通知の失敗でもプレイは続ける */ }
  }
  return saved;
}

/**
 * 寝る時のオートセーブで書かずにおいた同じ日の途中の区切りを、AUTO へ書く（新しい版への更新・読み込み失敗で読み直す直前）。
 * 書くものが無い・書けた時は true。別のタブが AUTO を変えていたら上書きせず false。
 */
export function flushPendingSave() {
  if (!pendingRaw) return true;
  try {
    if (localStorage.getItem(SAVE_KEY) !== autoBaseRaw) return false;
    localStorage.setItem(SAVE_KEY, pendingRaw);
    clearInterruption(autoBaseRaw);
    autoBaseRaw = currentAutoRaw = lastComplementedAutosaveRaw = pendingRaw;
    writtenCheckpoint = checkpointOf(state);
    pendingRaw = null;
    persisted(true);
    return true;
  } catch {
    return false;
  }
}

/** 地図のセーブ（#4716 OPF01）。今の状態をそのまま書く。知らせは「セーブしました」。 */
export function saveNow() {
  const { saved, conflict } = autoSaveResult({ force: true });
  if (saved) {
    try { emit("manual-saved"); } catch { /* 保存は完了している */ }
  }
  return { saved, conflict: !!conflict };
}

function parseSave(raw) {
  try {
    if (!raw) return null;
    const s = parseCastSave(raw);
    return s && typeof s === "object" ? s : null;
  } catch {
    return null;
  }
}

export function peekSave() {
  return parseSave(readRaw(SAVE_KEY));
}

export function load() {
  const raw = readRaw(SAVE_KEY);
  const s = parseSave(raw);
  if (!s) return null;
  // 移行で想定外の例外が出ても、タイトルやブートを巻き込まず読み込み失敗にする。
  let migrated = null;
  try { migrated = migrate(s); } catch { migrated = null; }
  if (!migrated) return null;
  captureUnrecordedChapterStart(migrated);
  return setState(migrated, raw, { sourceRaw: raw, autoResume: true });
}

// ---------------------------------------------------------------- オートセーブと旧手動枠の互換読み込み

export const SAVE_SLOTS = [
  { key: SAVE_KEY, label: "オートセーブ", auto: true },
  { key: "suien_remake_slot1", label: "スロット 1" },
  // 廃止済みの旧 slot2/slot3 に残るデータは、引っ越しと同じくそのまま保管する。
  { key: "suien_remake_manual2", label: "スロット 2" },
  { key: "suien_remake_manual3", label: "スロット 3" },
];
const BOOT_LOAD_KEY = "suien_remake_boot_load";

/** 枠の中身（無い・壊れている→null） */
export function readSlot(key) {
  const s = parseSave(readRaw(key));
  return s?.day ? s : null;
}
/** 枠の中身を、読み込みと同じ移行を通した写しで返す（今の状態・保存は変えない）。読めなければ null。
 *  タイトルの EXTRA（scenes/extra-progress.js）が、ミニゲームの進み具合を読むのに使う（EXT04）。 */
export function readSlotMigrated(key) {
  const s = readSlot(key);
  if (!s) return null;
  try { return migrate(s) || null; } catch { return null; }
}
/** 外から受け取ったセーブが、読み込みと同じ移行を通せるか（保存はしない。形式は変えない） */
export function isLoadableSave(s) {
  try { return !!migrate(s); } catch { return false; }
}
/** 全枠のうち savedAt が最新の枠（同点・欠落は SAVE_SLOTS 順で先のもの）。無ければ null */
export function peekLatestSaveEntry() {
  let best = null, bestAt = -Infinity;
  for (const slot of SAVE_SLOTS) {
    const raw = readRaw(slot.key);
    const data = parseSave(raw);
    if (!data?.day) continue;
    const at = Number.isFinite(data.savedAt) ? data.savedAt : -Infinity;
    if (!best || at > bestAt) { best = { key: slot.key, data, raw }; bestAt = at; }
  }
  return best;
}
export const peekLatestSave = () => peekLatestSaveEntry()?.data ?? null;
export const anySlotSaved = () => SAVE_SLOTS.some((s) => readSlot(s.key));

/** 続きは現在のAUTO。旧手動枠は移行のため、AUTOが一度も作られていない場合だけ読む。 */
export function peekResumeSaveEntry() {
  const raw = readRaw(SAVE_KEY);
  if (raw !== null) return { key: SAVE_KEY, raw, data: parseSave(raw), autoRaw: raw };
  let best = null;
  for (const { key } of SAVE_SLOTS.slice(1)) {
    const source = readRaw(key);
    const data = parseSave(source);
    if (!data?.day || !isLoadableSave(data)) continue;
    if (!best || (data.savedAt ?? -Infinity) > (best.data.savedAt ?? -Infinity)) {
      best = { key, raw: source, data, autoRaw: null };
    }
  }
  return best;
}

/** 今の状態を手動の枠に書く。別タブの保存と競合していなければAUTOも更新する。 */
export function saveToSlot(key) {
  return saveToSlotResult(key).manualSaved;
}

/** 手動枠と AUTO それぞれの実際の書き込み結果。既存の保存順序は維持する。 */
export function saveToSlotResult(key) {
  if (state && actionSaveHolds.has(state)) return { autoSaved: false, manualSaved: false };
  const { raw, saved: autoSaved, conflict } = writeSave(state, { force: true });
  if (key === SAVE_KEY) return { autoSaved, manualSaved: autoSaved };
  try {
    localStorage.setItem(key, raw === null ? JSON.stringify(state) : raw);
    return { autoSaved, manualSaved: true, conflict };
  } catch {
    return { autoSaved, manualSaved: false };
  }
}

/** 枠から読み込んで今の状態にする。以後のオートセーブもこのデータから続く */
export function loadFromSlot(key, { validate, expectedRaw, expectedAutoRaw } = {}) {
  const interrupted = key === INTERRUPTED_KEY;
  const recovery = interrupted ? peekInterruptedSaveEntry() : key === PREVIOUS_KEY ? peekPreviousSaveEntry() : null;
  if ((interrupted || key === PREVIOUS_KEY) && !recovery) return null;
  if (recovery && expectedAutoRaw === undefined) expectedAutoRaw = recovery.autoRaw;
  const sourceRaw = recovery ? recovery.raw : readRaw(key);
  if (expectedRaw !== undefined && sourceRaw !== expectedRaw) return null;
  if (expectedAutoRaw !== undefined && readRaw(SAVE_KEY) !== expectedAutoRaw) return null;
  const s = parseSave(sourceRaw);
  if (!s?.day) return null;
  // 移行で想定外の例外が出ても、進行中の状態と保存元を保ったまま読み込み失敗にする。
  let migrated = null;
  try { migrated = migrate(s); } catch { migrated = null; }
  if (!migrated) return null;
  // 外部JSONなどの候補は、移行後の形を検証してから保存・公開する。
  try { if (validate && validate(migrated) === false) return null; } catch { return null; }
  captureUnrecordedChapterStart(migrated);
  // 保存の成否が決まるまで候補を公開しない。hud購読者は旧画面を破棄しうる。
  const { raw, saved, conflict } = writeSave(migrated, {
    manualLoad: key !== SAVE_KEY && expectedAutoRaw === undefined,
    expectedRaw: key === SAVE_KEY ? sourceRaw : expectedAutoRaw,
    replace: key !== SAVE_KEY && !interrupted,
  });
  // 手動枠を書き継げないと、再起動後に古いオートセーブへ戻ってしまう。
  if (conflict || (!saved && key !== SAVE_KEY)) return null;
  return setState(migrated, saved ? raw : sourceRaw, { sourceRaw });
}

/** 章頭へ戻す操作も、同じAUTOを基にしている間だけ確定する。 */
export function restartChapterFromSave(owner, checkpoint) {
  if (state !== owner || !isChapterStart(checkpoint, owner)) return false;
  let restored;
  try { restored = migrate(structuredClone(checkpoint)); } catch { return false; }
  if (!isChapterStart(restored, owner)) return false;
  captureChapterStart(restored);
  const { raw, saved } = writeSave(restored, { replace: true });
  if (!saved) return false;
  setState(restored, raw);
  writtenCheckpoint = checkpointOf(restored);
  return true;
}

/** ゲーム中にロードしたとき: いったん読み直して、タイトルを飛ばしてそのまま再開する */
export function requestResumeOnBoot() {
  try { sessionStorage.setItem(BOOT_LOAD_KEY, "1"); } catch { /* noop */ }
}
export function peekResumeOnBoot() {
  try { return sessionStorage.getItem(BOOT_LOAD_KEY) === "1"; } catch { return false; }
}
export function consumeResumeOnBoot() {
  try {
    const requested = peekResumeOnBoot();
    sessionStorage.removeItem(BOOT_LOAD_KEY);
    return requested;
  } catch {
    return false;
  }
}

export function wipeSave() {
  recordGalleryProgress(peekSave());
  try { scanAwards(peekSave(), { seeds: awardSeeds }); } catch { /* 記録できなくても消せる */ }
  try { localStorage.removeItem(SAVE_KEY); } catch { /* noop */ }
  try { localStorage.removeItem(INTERRUPTED_KEY); localStorage.removeItem(PREVIOUS_KEY); } catch { /* noop */ }
}

// ---------------------------------------------------------------- 設定（セーブとは別）
const DOT_BACKGROUNDS_VERSION = 2;
const DEFAULT_PHOTO_BACKGROUNDS = "photo";
export const config = {
  portraitStyle: "new", // 採用済みの新版が既定。現行も設定で選べる
  portraitStyleVersion: 1, // 旧版の既定値・廃止画風を一度だけ新版へ移行
  uiTheme: "paper",    // 会話枠と共通UIはこの一種類に固定（#4821で選択を廃止。既定は紙とラベンダー・DUI08）。
  look: "classic",     // 見た目の様式（新版／旧版／縦画面・core/look.js）。ここは保存が無い時の素の値で、既定（縦画面）は起動時に main.js の migrateLook が決める（LK24）。
  mute: false,       // すべての音を一時的に消す（旧キー muted は読み込み時に mute へ統一）
  bgmVolume: 0.5,
  seVolume: 0.7,
  textSpeed: 2,      // 1=ゆっくり 2=ふつう 3=はやい（4=瞬時は #4821 で廃止。旧保存値は読み込み時に2へ寄せる）
  autoSpeed: 2,      // 1=ゆっくり 2=ふつう 3=はやい
  skipSeenOnly: false, // SKIPは未読も送る。設定から既読のみにもできる。
  skipRangeVersion: 1,
  reduceShake: false,
  voiceBlip: true,   // 文字送りの声（キャラ別の音程）。#4821 でオフ設定を廃止し常時オン（旧保存値は読み込み時に無視）
  // 一度見た演出（連絡先交換・シフト終了）を2回目以降だけ短くする。初回は必ずフルで見せる。
  // 既定オフ＝現状どおり。くじ・チェキ・MG(#1081 H05)は短縮しない。既読判定は state.flags を使う。
  shortSeen: false,
  fastDaily: false, // スロットと朝の演出を省略し、読了済みの定型帰宅を飛ばす
  statEffectColors: true, // 作り画面の能力補正を色と漢字で示す
  introArtStyle: "graphic", // 登場カットインの絵柄。"classic" で旧（立ち絵）に戻す（2026-10-31）
  introTransition: "morph", // 立ち絵からカットインへの変身のつなぎ: morph（2026-11-02 オーナー採用）/ none。card / slash は比較用に残す
  staffRollSeen: false, // スタッフロールを一度最後まで見たか。見た端末では2回目から飛ばせる（#517）
  // 左右の余白（横長のスマホでステージの外に余る所・YHK）。"full"＝煙と縁・縦書きの帯・親指ボタン／"plain"＝これまでどおり、ぼかしだけ
  sideArea: "full",
  // 第1章大会の既存の版選択（CRN16）。#3795: それ以外の制作は設定によらず桜井版。
  // 未選択（null）は従来どおりリニューアル。保存キーは互換のため維持。
  craftVersion: null,
  // 背景・立ち絵とも従来の絵が既定。ドット絵はデバッグメニューで任意に切り替えられる（#4810）。
  dotPortraits: false,
  dotBackgrounds: false,
  dotBackgroundsVersion: DOT_BACKGROUNDS_VERSION,
  // 写真風背景（第1章の試作・デバッグメニューで切替）: "off"（通常）／"photo"（実写）／"blur"（実写＋ぼかし）／"anime"（実写アニメ色調）
  photoBackgrounds: DEFAULT_PHOTO_BACKGROUNDS,
};

setPortraitStyleSource(() => config.portraitStyle);

export function loadConfig() {
  let saved;
  let savedPortraitVersion;
  try {
    saved = JSON.parse(localStorage.getItem(CONFIG_KEY) || "{}");
    Object.assign(config, saved);
    // 旧版は既定の「既読のみ」も全設定と一緒に保存していた。新しい既定へ一度だけ移す。
    config.skipSeenOnly = saved?.skipRangeVersion === 1 && saved.skipSeenOnly === true;
    config.skipRangeVersion = 1;
    savedPortraitVersion = saved?.portraitStyleVersion;
  } catch { /* noop */ }
  if ("muted" in config) { config.mute = !!(config.mute || config.muted); delete config.muted; }
  // #4821: 廃止した設定の旧保存値は無視し、固定の挙動へ寄せる（壊さないための正規化）。
  config.uiTheme = "paper";
  if (![1, 2, 3].includes(config.textSpeed)) config.textSpeed = 2;
  config.voiceBlip = true;
  if (savedPortraitVersion !== 1 || !["classic", "previous"].includes(config.portraitStyle)) config.portraitStyle = "new";
  config.portraitStyleVersion = 1;
  // 既定は従来の絵（#4810）。新しい版で明示的にドット絵を選んだ場合だけ復元する。
  config.dotBackgrounds = saved?.dotBackgroundsVersion === DOT_BACKGROUNDS_VERSION && saved.dotBackgrounds === true;
  config.dotBackgroundsVersion = DOT_BACKGROUNDS_VERSION;
  // 第1章は実写から始め、保存済みの切替はそのまま復元する。
  const savedPhotoBackgrounds = saved?.photoBackgrounds;
  config.photoBackgrounds = ["off", "photo", "blur", "anime"].includes(savedPhotoBackgrounds)
    ? savedPhotoBackgrounds : DEFAULT_PHOTO_BACKGROUNDS;
  return config;
}

export function saveConfig() {
  try { localStorage.setItem(CONFIG_KEY, JSON.stringify(config)); } catch { /* noop */ }
}

// ---------------------------------------------------------------- 小さな共通操作
export const flag = (name) => !!(state && state.flags[name]);
export const setFlag = (name, v = true) => { if (state) state.flags[name] = v; };
export const markMet = (id, { known = false } = {}) => {
  if (!state || !id) return;
  const pending = `_affinity_first_meeting_pending_${id}`;
  // 名乗りの直後に中断しても、再開した初対面で♥1の精算を失わない。
  // 既に読んだ会話・来店のある旧セーブは、面識の欠損だけで初対面へ戻さない。
  if (known) delete state.flags[pending];
  else if (hasAffinity(id) && !state.met[id] && !state.story[id] && !state.visits[id]) {
    state.flags[pending] = true;
  }
  state.met[id] = true;
};
export const timeOfDay = () => (state && state.slot >= 1 ? "night" : "day");

export const emptyTokyoVisits = () => ({ version: 1, plans: [], offers: {}, closedSlots: [], chats: {} });

/** 保存の構造だけを検査。旧セーブから訪問・読了・関係を推測しない。 */
function restoreTokyoVisits(raw) {
  if (!raw || raw.version !== 1 || !Array.isArray(raw.plans)) return emptyTokyoVisits();
  const restored = emptyTokyoVisits();
  if (typeof raw.wish?.characterId === "string" && /^d(?:[1-9]|1[0-3])-(?:noon|night)$/.test(raw.wish.dateId)) {
    restored.wish = { characterId: raw.wish.characterId, dateId: raw.wish.dateId };
  }
  const seenIds = new Set();
  restored.closedSlots = [...new Set((Array.isArray(raw.closedSlots) ? raw.closedSlots : [])
    .filter(id => /^d\d+-(noon|night)$/.test(id)))];
  const validTime = time => time && Number.isInteger(time.day) && time.day > 0 && [0, 1].includes(time.slot)
    && /^d\d+-(noon|night)$/.test(time.id);
  for (const plan of raw.plans) {
    if (!plan || typeof plan.id !== "string" || typeof plan.characterId !== "string"
      || !["booked", "arrived", "staying", "returned"].includes(plan.status)
      || !Number.isInteger(plan.arrivalDay) || !Number.isInteger(plan.returnDay) || plan.arrivalDay >= plan.returnDay
      || !validTime(plan.meetup) || !validTime(plan.date) || plan.meetup.day !== plan.arrivalDay
      || (plan.meetup.day * 2 + plan.meetup.slot) >= (plan.date.day * 2 + plan.date.slot) || plan.date.day >= plan.returnDay
      || typeof plan.met !== "boolean" || typeof plan.dateDone !== "boolean"
      || seenIds.has(plan.id)) continue;
    restored.plans.push(structuredClone(plan));
    seenIds.add(plan.id);
  }
  if (raw.chats && typeof raw.chats === "object" && !Array.isArray(raw.chats)) {
    restored.chats = Object.fromEntries(Object.entries(raw.chats).filter(([, day]) => typeof day === "string"));
  }
  if (raw.offers && typeof raw.offers === "object" && !Array.isArray(raw.offers)) {
    restored.offers = Object.fromEntries(Object.entries(raw.offers).filter(([id, offer]) => offer
      && offer.characterId === id && Number.isInteger(offer.arrivalDay) && Number.isInteger(offer.returnDay)
      && offer.arrivalDay < offer.returnDay && validTime(offer.meetup) && validTime(offer.date)
      && offer.meetup.day === offer.arrivalDay && offer.date.day < offer.returnDay
      && (offer.meetup.day * 2 + offer.meetup.slot) < (offer.date.day * 2 + offer.date.slot)));
  }
  return restored;
}

