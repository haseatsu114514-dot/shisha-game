// ポワッとココタン — 謎のマスコット「ココタン」のスロット（日常リール）。
// 仕様の正典は docs/spec/pakki_slot_spec.md。
// 旧成長の報酬は通常1Pの育成に合わせ、REG16/BIG24/フリーズ36P（2026-10-08 PF24）。
// 新成長が有効なら、能力Pの代わりに当たり役の経験値（core/growth.js）を入れる。
//
// Aタイプ＋天井。「1行動=1回転」でマップ隅のミニ筐体が回り、ココタンの顔が光ったら大当たり（完全告知）。
// ・抽選は決定論RNG（シード＋総回転数）— ロードしても結果が変わらない＝リセマラ不可
// ・旧成長では「直前の行動で伸びたステがさらに伸びる」。ハズレでも対象ステ+1（サイレント）
// ・新成長ではハズレ・リプレイに経験値なし。天井（ゾーン/本天井・持ち越し）は両モード共通
// ・抽選結果は行動時に確定し、報酬は演出の停止・揃いで一度だけ適用する
import { el, sleep } from "../core/util.js";
import { layers, gainCard, toast } from "../core/ui.js";
import { on } from "../core/bus.js";
import { state, save, STAT_KEYS, STAT_JA, config } from "../core/state.js";
import { chapterDay } from "../core/chapter-clock.js";
import { gainStat, step } from "../core/stats.js";
import { DB, faceIconUrl } from "../core/data.js";
import { SE, silenceBgm } from "../core/audio.js";
import { growthEnabled, awardSlotExp, slotExpForLevel, levelForExp, totalExpFor, expToNext, MAX_LEVEL } from "../core/growth.js";
import { bonusEmblem } from "./reel-emblem.js";
import { startCelebration } from "./reel-celebration.js";
import { startFlight, warmFlight } from "./reel-flight.js";
import { albumButton, historyDetail, lastAction, ZONE_NAME } from "./reel-journal.js";
import { premiumArt } from "./reel-premiums.js";
import { reelBigCount, reelHintText } from "../core/reel-progress.js";

// ================================================================ 抽選

function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
// 回転番号ごとに独立したストリームを切る（seed と count を混ぜる）
function rngFor(seed, count) {
  return mulberry32((seed ^ Math.imul(count + 1, 2654435761)) >>> 0);
}

// 抽選の重み。リプレイ、チェリーとプレミアは設定共通。
const TOTAL_WEIGHT = 1000;
const REPLAY_WEIGHT = 137, CHERRY_WEIGHT = 110, PREMIUM_WEIGHT = 5;
const PEKA = ["reg", "big", "freeze", "rare"];
const CHERRY_OVERLAP = { chance: 0.0625, bigShare: 0.45 };
// 出目で期待度を分ける。角チェリー全体では従来の重複率、単独の形では約半分。
const SINGLE_CHERRY_RATE = { overlap: 0.75, alone: 0.05 };
// 最初の32回転は抑え、長く未当選のときだけ救済する。確定回転はセーブのシードで分ける。
const FREEZE_CONTROL = {
  warmupSpins: 32, baseWeight: 4, pityAt: 80, pityWeight: 10,
  guaranteeFrom: 100, guaranteeTo: 120, maxPerSave: 1,
};
function freezeGuaranteeSpin(seed) {
  const { guaranteeFrom, guaranteeTo } = FREEZE_CONTROL;
  const rng = mulberry32((seed ^ 0x4cd7f529) >>> 0);
  return guaranteeFrom + Math.floor(rng() * (guaranteeTo - guaranteeFrom + 1));
}
// 設定1〜6（#621）。週替わり・章替わりの抽選回数とシードで決まる＝ロードしても変わらない。
// weight は設定の基本配分。big/reg はスロノートに数える全BB/RBの通常時の重み（#5584）。
// マイジャグラーⅤの比率を保ち、1行動1回転のペースに合わせて各当選数を0.14倍して千分率に換算。
const SETTINGS = {
  1: { weight: 30, big: 33.6,  reg: 22.4,  bell: 24 },
  2: { weight: 25, big: 33.88, reg: 23.8,  bell: 26 },
  3: { weight: 20, big: 34.44, reg: 27.3,  bell: 28 },
  4: { weight: 12, big: 36.12, reg: 31.64, bell: 30 },
  5: { weight: 8,  big: 38.22, reg: 34.16, bell: 32 },
  6: { weight: 5,  big: 40.04, reg: 40.04, bell: 36 },
};
// 大会の敗北やハマり1回につき設定4〜6へ7ptずつ移す。5回で頭打ち。
const SETTING_RELIEF_WEIGHTS = [-3, -2, -2, 3, 2, 2];
const SETTING_DRY_SPELL_SPINS = 10;
function settingDraw(seed, n, relief = 0) {
  const rng = mulberry32((seed ^ Math.imul(n + 1, 0x9E3779B1) ^ 0x5E771) >>> 0);
  const stacks = Math.min(5, relief);
  return Number(pickWeighted(rng, Object.entries(SETTINGS).map(([id, s], i) => ({
    id, weight: s.weight + SETTING_RELIEF_WEIGHTS[i] * stacks,
  }))));
}
function tournamentLosses(value) {
  const flags = value.flags;
  const history = flags?._ch4?.match?.history;
  const losses = [value.tournament, flags?._ch2_tournament, flags?._ch3_tournament]
    .map((tournament) => tournament?.losses)
    .filter((n) => Number.isInteger(n) && n > 0)
    .reduce((sum, n) => sum + n, 0);
  return losses + (Array.isArray(history) ? history.filter((result) => result?.win === false).length : 0);
}
function drawSettingForRun(reel, draw, totalLosses) {
  // 消化した敗北の累計だけを保存する。旧セーブの未消化分は既存の敗北記録を使う。
  const cleared = Number.isSafeInteger(reel.settingLossesCleared) && reel.settingLossesCleared > 0
    ? reel.settingLossesCleared : 0;
  const losses = Math.max(0, totalLosses - cleared);
  const relief = losses + (reel.settingDrySpells || 0);
  const setting = settingDraw(reel.seed, draw, relief);
  if (relief > 0 && setting >= 4) {
    reel.settingLossesCleared = totalLosses;
    delete reel.settingDrySpells;
  }
  return setting;
}
function ensureSetting(reel, totalLosses = 0) {
  if (!SETTINGS[reel.setting]) reel.setting = drawSettingForRun(reel, reel.settingDraws || 0, totalLosses);
  reel.settingDraws ||= 0;
  return reel.setting;
}
// 設定の有効期間: 7日たつか章が変わると自動で変わる。観音堂訪問では変えない（2026-10-31 オーナー指示）。
// 知っている人だけがずっと有利にならないよう、良い設定も長くは続かない。
const SETTING_DAYS = 7;
const today = () => ({ chapter: state?.chapter || 1, day: state?.day || 1, chapterDay: chapterDay(state) });

function displayDay(record) {
  if (record.chapterDay != null) return record.chapterDay;
  if (!Number.isInteger(record.day)) return record.day;
  // 旧ノートの準備期間は、出発済みでも当時の章内日を復元する。
  const prepKey = `_ch${record.chapter}_prep`;
  const flags = state?.flags;
  const prep = flags?.[prepKey];
  const prepDay = prep && record.day >= prep.startDay && record.day < prep.startDay + prep.days;
  return chapterDay({ ...record, flags: prepDay ? { ...flags, [prepKey]: { ...prep, departed: false } } : flags });
}
function settingExpired(reel) {
  const since = reel.settingSince;
  if (!since) return false;
  const now = today();
  return now.chapter !== since.chapter || now.day - since.day >= SETTING_DAYS;
}
/** 設定を引き直す。kind: "weekly"=1週間・章替わりの自動変更 */
function redrawSetting(reel, kind, totalLosses) {
  reel.settingDraws = (reel.settingDraws || 0) + 1;
  reel.setting = drawSettingForRun(reel, reel.settingDraws, totalLosses);
  // 引きが弱すぎる人は、変わった設定も4以上にする（出来レース）
  if (rescueActive({ count: reel.count || 0, bonusCount: reel.bonusCount || 0 })) reel.setting = Math.max(reel.setting, 4);
  reel.settingSince = today();
  reel.settingNotice = kind;
  reel.resetNext = true;
  const note = reel.note || (reel.note = {});
  note.settingChanges = (note.settingChanges || 0) + 1;
}
// 文字色予告（#621・#639）。次ゲームの当選を予告する。色は 青 < 緑 < 赤 の3色まで（オーナー指定）。
// 次ゲームの当選率の目安は、実機の公開データ（青10〜32%・緑26〜90%・赤95〜100%）の中央付近から
// 青15%・緑45%・赤95%。出るのは約11回転に1回（うるさくしない）。
// 抽選本体とは別のストリームで決めるので、役や出目は変わらない。
const CUE_ORDER = ["blue", "green", "red"];
const CUE_RATES = {
  peka: { blue: 0.092, green: 0.152, red: 0.146 },
  other: { blue: 0.062, green: 0.022, red: 0.0009 },
};
function cueFor(seed, count, peka) {
  const rng = mulberry32((seed ^ Math.imul(count + 1, 0x85EBCA6B) ^ 0xC0E) >>> 0);
  const rates = CUE_RATES[peka ? "peka" : "other"];
  let v = rng();
  for (const c of CUE_ORDER) { v -= rates[c]; if (v < 0) return c; }
  return "";
}
// 裏確変（引き弱救済）。実際の当たりの割合（約1/9.4）に合わせ、10回転目から期待値の7割を割ったら×2.5（#621。
// オーナー「あまりにも収束しない人には出来レースでもいい」）。1章30回転で当たり1回以下の人は約12%→約2%
const RESCUE = { minSpins: 8, ratio: 0.7, mult: 2.5, expectedRate: 0.106 };
const rescueActive = (st) => st.count >= RESCUE.minSpins && (st.bonusCount || 0) < st.count * RESCUE.expectedRate * RESCUE.ratio;
// 最近の不調の補い（#1281 オーナー決定 2026-10-30）。直近30回転の当たりが少ない人だけ REG/BIG を少しだけ上げる。
// 30回転そろうまでは何もしない。期待値（30×10.6%≒3.2回）に対し、当たり2回なら×1.25、1回以下なら×1.5。
// 生涯の裏確変（×2.5）とは掛け合わせず、大きい方だけを使う。ジャグ連（×1.5）は従来どおり別に効く。
const SLUMP = { window: 30, steps: [{ maxHits: 1, mult: 1.5 }, { maxHits: 2, mult: 1.25 }] };
/** 直近の当たり記録（1=当たり, 0=それ以外）を窓の長さにそろえる。旧セーブ・壊れた値は空から数え直す */
function recentWindow(recent) {
  return Array.isArray(recent) ? recent.filter((v) => v === 0 || v === 1).slice(-SLUMP.window) : [];
}
function slumpMult(st) {
  const recent = recentWindow(st.recent);
  if (recent.length < SLUMP.window) return 1;
  const hits = recent.reduce((s, v) => s + v, 0);
  return SLUMP.steps.find((x) => hits <= x.maxHits)?.mult || 1;
}
const CEILING = { zoneRun: 8, mainRun: 15 };
const JUG_REN = { games: 5, mult: 1.5 };
const REPLAY_CHAIN_MAX = 4;
// exp は旧成長で直前の行動で伸びたステへの上乗せP（新成長でも記録用に残す）。quiet は通知なし
const EFFECTS = {
  miss: { exp: 1, quiet: true },
  replay: { exp: 1, quiet: true },
  cherry: { exp: 2 },
  bell: { exp: 3 },
  rare: { exp: 24, zone: true },
  reg: { exp: 16 },
  big: { exp: 24, zone: true },
  freeze: { exp: 36, zone: true },
};

function pickWeighted(rng, entries) {
  const total = entries.reduce((s, e) => s + e.weight, 0);
  let v = rng() * total;
  for (const e of entries) { v -= e.weight; if (v < 0) return e.id; }
  return entries[entries.length - 1].id;
}

function effectiveTable(st, zoneRetry = false) {
  const cfg = SETTINGS[st.setting] || SETTINGS[3];
  // 生涯と直近の不調は大きい方だけを採用。ジャグ連は従来どおり別に効く。
  const help = Math.max(rescueActive(st) ? RESCUE.mult : 1, slumpMult(st));
  const mult = help * (st.zoneLeft > 0 ? JUG_REN.mult : 1);
  const f = FREEZE_CONTROL;
  const freeze = zoneRetry || st.freezeCount >= f.maxPerSave || st.count < f.warmupSpins
    ? 0 : st.count >= f.pityAt ? f.pityWeight : f.baseWeight;
  // プレミアとチェリー重複の分を単独当選から差し引く。フリーズは独立した別枠。
  const rare = zoneRetry ? 0 : PREMIUM_WEIGHT;
  const overlap = CHERRY_WEIGHT * CHERRY_OVERLAP.chance;
  const reg = cfg.reg * mult - overlap * (1 - CHERRY_OVERLAP.bigShare);
  const big = cfg.big * mult - overlap * CHERRY_OVERLAP.bigShare - rare;
  const miss = TOTAL_WEIGHT - REPLAY_WEIGHT - CHERRY_WEIGHT - cfg.bell - rare - reg - big - freeze;
  return [
    { id: "miss", weight: zoneRetry ? 0 : miss },
    { id: "replay", weight: REPLAY_WEIGHT },
    { id: "cherry", weight: CHERRY_WEIGHT },
    { id: "bell", weight: cfg.bell },
    { id: "rare", weight: rare },
    { id: "reg", weight: reg },
    { id: "big", weight: big },
    { id: "freeze", weight: freeze },
  ];
}

function rollRole(rng, st) {
  if (st.bonusGap >= CEILING.mainRun) {
    const cfg = SETTINGS[st.setting] || SETTINGS[3];
    return pickWeighted(rng, [{ id: "reg", weight: cfg.reg }, { id: "big", weight: cfg.big }]);
  }
  if (st.freezeCount < FREEZE_CONTROL.maxPerSave && st.count + 1 >= FREEZE_CONTROL.guaranteeFrom
    && st.count + 1 >= freezeGuaranteeSpin(st.seed)) return "freeze";
  const role = pickWeighted(rng, effectiveTable(st));
  return role === "miss" && st.missRun >= CEILING.zoneRun ? pickWeighted(rng, effectiveTable(st, true)) : role;
}

// 通常告知のタイミング（オーナー指定・2026-09-28: ジャグラーと同じく先告知・後告知を半々）
//   before=先告知: レバーを叩いた瞬間にランプが光り、その回転でそのまま赤7を狙って揃える
//   after =後告知: リールがハズレ目で止まってからランプが光り、もう1回転して揃える
const VARIANTS = [
  { id: "before", weight: 50 },
  { id: "after", weight: 50 },
];

const PREMIUM_LAMP_PATTERNS = ["ice", "blink", "ring", "rhythm", "rainbow"];
const PRE_ANNOUNCE_LAMP_PATTERNS = new Set(["blink", "rhythm"]);
const POST_ANNOUNCE_LAMP_PATTERNS = PREMIUM_LAMP_PATTERNS.filter((pattern) => !PRE_ANNOUNCE_LAMP_PATTERNS.has(pattern));
const PREMIUM_REEL_PATTERNS = ["reverse", "lock", "diagonal"];
const BIG_PREMIUM_CHANCE = 0.25;

function bigPremiumFor(result, seed) {
  if (result.role !== "big" && result.overlap !== "big") return "";
  if (result.effect != null) return result.effect;
  if (result.n < 0) return PREMIUM_REEL_PATTERNS.includes(result.variant) ? result.variant : "";
  // 役と停止目の乱数は使わない。同じ保留結果ならロードしても同じ演出を選ぶ。
  const pick = rngFor(seed ^ 0x2f64b9c5, result.n)();
  if (pick >= BIG_PREMIUM_CHANCE) return "";
  const patterns = result.cued || result.overlap ? POST_ANNOUNCE_LAMP_PATTERNS : [...PREMIUM_LAMP_PATTERNS, ...PREMIUM_REEL_PATTERNS];
  return patterns[Math.floor(pick / BIG_PREMIUM_CHANCE * patterns.length)];
}

function lampPatternFor(result, seed) {
  if (result.role === "rare" || result.role === "freeze") return "rainbow";
  const premium = bigPremiumFor(result, seed);
  if (premium === "reverse" || premium === "lock") return "rainbow";
  return PREMIUM_LAMP_PATTERNS.includes(premium) ? premium : "gold";
}

function announcesBeforeStop(result, seed, portrait) {
  if (result.overlap || (result.role !== "reg" && result.role !== "big")) return false;
  const premium = bigPremiumFor(result, seed);
  if (premium === "reverse" || premium === "lock") return false;
  return result.variant === "before" || (portrait && PRE_ANNOUNCE_LAMP_PATTERNS.has(premium));
}

// リール図柄: seven=赤7 / bar=BAR / bell=ベル / cherry=チェリー / replay=リプレイ(水の青) / smoke=煙（ジャグラーのぶどうの位置）/ pakki=ココタン柄（ピエロの位置）
// 配列はジャグラー準拠（オーナー指定・2026-09-28）。上から下へ並べた順＝窓に上から見える順（リールは下向きに回る）
//   左: リプレイ・煙・BAR・チェリーの順。狙うBARはハズレで下段、角チェリー時は中段に止まる。
//   右: 7 の真下に BAR（ボーナスの最後の1リールで「7か、BARか」がギリギリまで分からない）
const STRIPS = [
  ["seven", "replay", "smoke", "replay", "smoke", "bar", "cherry", "smoke", "replay", "smoke", "bell", "smoke", "cherry", "smoke", "pakki", "smoke", "cherry", "smoke", "bar", "replay", "replay"],
  ["seven", "replay", "smoke", "cherry", "smoke", "replay", "bell", "smoke", "replay", "bar", "smoke", "replay", "smoke", "pakki", "replay", "smoke", "cherry", "smoke", "replay", "smoke", "smoke"],
  ["replay", "smoke", "seven", "bar", "smoke", "replay", "cherry", "smoke", "replay", "bell", "smoke", "replay", "smoke", "seven", "smoke", "replay", "pakki", "smoke", "replay", "bar", "smoke"],
];
const PAKKI_STOPS = STRIPS.map((strip) => strip.indexOf("pakki"));
const isPakkiLine = (stops) => PAKKI_STOPS.every((stop, i) => stop === stops[i]);
const CHERRY_STOP = STRIPS[0].indexOf("bar");
const LEFT_BAR_AIM_STOP = CHERRY_STOP - 1;
const LEFT_REPLAY_STOP = CHERRY_STOP - 2;
const MIDDLE_CHERRY_STOP = CHERRY_STOP + 1;
const LINKED_CHERRY_STOPS = STRIPS[1].flatMap((sym, i, strip) =>
  sym === "smoke" && strip[(i + 1) % strip.length] === "cherry" ? [i] : []);
const REACH_LINES = [
  ["replay", "replay", "pakki"],
  ["bar", "bar", "seven"],
  ["bar", "seven", "bar"],
];
const BIG_BAR_REACH = ["bar", "bar", "bar"];
// 当選済みの後告知だけで使う表示位置。抽選用の乱数・結果には触れない。
export function reachStops(n, role) {
  const spin = Number.isInteger(n) ? n : 0;
  const count = REACH_LINES.length + (role === "big" ? 1 : 0);
  const line = REACH_LINES[((spin % count) + count) % count] || BIG_BAR_REACH;
  return line.map((symbol, i) => i === 0 ? STRIPS[i].lastIndexOf(symbol) : STRIPS[i].indexOf(symbol));
}

function stripIdx(strip, sym, rng) {
  const cands = [];
  strip.forEach((s, i) => { if (s === sym) cands.push(i); });
  return cands[Math.floor(rng() * cands.length)] || 0;
}
function isSafeSmoke(strip, i) {
  const n = strip.length;
  return strip[i] === "smoke" && strip[(i + 1) % n] !== "cherry" && strip[(i - 1 + n) % n] !== "cherry";
}
function safeSmoke(strip, rng) {
  const cands = [];
  strip.forEach((_, i) => { if (isSafeSmoke(strip, i)) cands.push(i); });
  return cands[Math.floor(rng() * cands.length)] || 0;
}
function stopsFor(role, rng, overlap = null) {
  const missStops = () => {
    const midSym = rng() < 0.5 ? "smoke" : "cherry";
    const rightSym = midSym === "smoke" ? "replay" : (rng() < 0.5 ? "smoke" : "replay");
    // 左を下段BARに固定し、中・右の乱数列は従来どおり。
    rng(); rng();
    return [LEFT_BAR_AIM_STOP, stripIdx(STRIPS[1], midSym, rng), stripIdx(STRIPS[2], rightSym, rng)];
  };
  switch (role) {
    case "replay":
      rng();
      return [LEFT_REPLAY_STOP, stripIdx(STRIPS[1], "replay", rng), stripIdx(STRIPS[2], "replay", rng)];
    case "bell": return STRIPS.map((s) => stripIdx(s, "bell", rng));
    case "cherry": {
      const single = rng() < (overlap ? SINGLE_CHERRY_RATE.overlap : SINGLE_CHERRY_RATE.alone);
      const middle = single ? safeSmoke(STRIPS[1], rng) : LINKED_CHERRY_STOPS[Math.floor(rng() * LINKED_CHERRY_STOPS.length)];
      return [CHERRY_STOP, middle, safeSmoke(STRIPS[2], rng)];
    }
    case "rare":
      if (rng() >= 0.6) return [...PAKKI_STOPS];
      rng();
      return [MIDDLE_CHERRY_STOP, stripIdx(STRIPS[1], "smoke", rng), stripIdx(STRIPS[2], "replay", rng)];
    default: return missStops();
  }
}

// 旧セーブの保留も、確定済みの役に合わせて現行の停止目で見せる。
function updatePendingStops(r, seed) {
  const leftStop = r.stops?.[0];
  if (!Number.isInteger(leftStop)) return;
  switch (r.role) {
    case "cherry": {
      const [, middle, right] = r.stops;
      // 旧版の上段連チェリーは、同じ図柄を中リールの下段に移す。
      const linked = LINKED_CHERRY_STOPS.find(i => (i + 2) % STRIPS[1].length === middle);
      const nextMiddle = linked ?? middle;
      if (!isSafeSmoke(STRIPS[2], right) ||
        (!LINKED_CHERRY_STOPS.includes(nextMiddle) && !isSafeSmoke(STRIPS[1], nextMiddle))) {
        r.stops = stopsFor("cherry", rngFor(seed, r.n), r.overlap);
      } else {
        r.stops[0] = CHERRY_STOP;
        r.stops[1] = nextMiddle;
      }
      break;
    }
    case "rare":
      if (leftStop !== PAKKI_STOPS[0]) r.stops[0] = MIDDLE_CHERRY_STOP;
      else if (!isPakkiLine(r.stops)) r.stops = [...PAKKI_STOPS];
      break;
    case "replay":
      r.stops[0] = LEFT_REPLAY_STOP;
      break;
    case "miss":
    case "reg":
    case "big":
    case "freeze":
      r.stops[0] = LEFT_BAR_AIM_STOP;
      break;
  }
}

/** その回転の役を引く（rng は出目・告知の決定に続けて使う） */
function rollAt(reel) {
  const rng = rngFor(reel.seed, reel.count);
  const st = {
    seed: reel.seed, count: reel.count, missRun: reel.missRun, bonusGap: reel.bonusGap,
    zoneLeft: reel.zoneLeft, bonusCount: reel.bonusCount || 0, freezeCount: reel.freezeCount || 0,
    recent: recentWindow(reel.recent),
    setting: ensureSetting(reel),
  };
  const role = rollRole(rng, st);
  let overlap = null;
  if (role === "cherry" && rng() < CHERRY_OVERLAP.chance) overlap = rng() < CHERRY_OVERLAP.bigShare ? "big" : "reg";
  return { rng, st, role, overlap };
}
const isPekaRoll = (role, overlap) => PEKA.includes(role) || !!overlap;

/** 1行動ぶんの抽選（リプレイ連鎖込み）。reel のカウンタを進め、結果配列を返す */
function spinSeries(reel, ctx) {
  const results = [];
  let chain = 0;
  do {
    const rolled = rollAt(reel);
    const { rng, st } = rolled;
    let { role, overlap } = rolled;
    // 前の回転で文字色予告を出した回転は、予告したときの抽選のまま（設定が変わっても予告を裏切らない）
    const lock = reel.lock && reel.lock.count === reel.count ? reel.lock : null;
    reel.lock = null;
    if (lock) { role = lock.role; overlap = lock.overlap; }
    const eff = EFFECTS[role];
    const isPeka = isPekaRoll(role, overlap);
    const premium = role === "rare" || role === "freeze";
    let variant = isPeka && role !== "freeze" ? (premium ? "premium" : pickWeighted(rng, VARIANTS)) : "none";
    // 予告の次ゲームはレバーオンで光らせない。リールを溜めてから後告知で知らせる
    if (lock && variant === "before") variant = "after";
    const result = {
      n: reel.count, role, overlap, premium,
      ren: isPeka && st.bonusCount > 0 && (st.bonusGap + 1) <= JUG_REN.games,
      stops: stopsFor(role, rng, overlap),
      variant,
      exp: (eff.exp || 0) + (overlap ? EFFECTS[overlap].exp : 0),
      quiet: !!eff.quiet && !overlap,
      zone: !!eff.zone || overlap === "big",
      // 章の最初の1回転と、設定変更の直後の1回転でリールがガクッと揺れる（リセット判別の小ネタ）
      gakkun: !!ctx && (!!ctx.chapterFirst || !!ctx.reset) && chain === 0,
      ceiling: st.bonusGap >= CEILING.mainRun ? "main" : (role !== "miss" && st.missRun >= CEILING.zoneRun ? "zone" : ""),
      afterReplay: chain > 0,
      cued: lock ? lock.cue : "", // 前の回転の文字色予告を受けた回転
      games: st.bonusGap + 1, // 前回のボーナスからこの回転までの回転数（ノートの履歴用）
    };
    reel.count += 1;
    reel.missRun = role === "miss" ? reel.missRun + 1 : 0;
    reel.bonusGap = isPeka ? 0 : reel.bonusGap + 1;
    result.ceilingRemain = isPeka ? CEILING.mainRun : Math.max(0, CEILING.mainRun - reel.bonusGap);
    reel.bonusCount = (reel.bonusCount || 0) + (isPeka ? 1 : 0);
    reel.recent = [...recentWindow(reel.recent), isPeka ? 1 : 0].slice(-SLUMP.window);
    if (role === "freeze") reel.freezeCount = (reel.freezeCount || 0) + 1;
    if (result.zone) reel.zoneLeft = JUG_REN.games;
    else if (reel.zoneLeft > 0) reel.zoneLeft -= 1;
    results.push(result);
    if (role !== "replay") break;
    chain += 1;
  } while (chain < REPLAY_CHAIN_MAX);
  // 文字色予告は「次ゲーム」の予告。この行動の最後が当たりでないときだけ、次の回転を先に引いて色を決める
  const last = results[results.length - 1];
  if (!isPekaRoll(last.role, last.overlap)) {
    const next = rollAt(reel);
    const cue = next.role === "freeze" ? "" : cueFor(reel.seed, reel.count, isPekaRoll(next.role, next.overlap));
    if (cue) {
      reel.lock = { count: reel.count, role: next.role, overlap: next.overlap, cue };
      last.nextCue = cue;
    }
  }
  return results;
}

/** 分布の確認用（コンソール: __remake.reel.simulate(100000)） */
export function simulate(n, seed = 1, setting = null) {
  const reel = { seed: seed >>> 0, count: 0, missRun: 0, bonusGap: 0, zoneLeft: 0, bonusCount: 0, freezeCount: 0, recent: [], setting };
  const dist = {};
  const cues = {};
  let spins = 0, exp = 0, pekas = 0, maxGap = 0, gap = 0;
  while (spins < n) {
    for (const r of spinSeries(reel, {})) {
      dist[r.role] = (dist[r.role] || 0) + 1;
      exp += r.exp; spins++;
      const peka = PEKA.includes(r.role) || !!r.overlap;
      if (r.cued) { const c = cues[r.cued] || (cues[r.cued] = { shown: 0, hit: 0 }); c.shown++; if (peka) c.hit++; }
      if (peka) { pekas++; gap = 0; } else { gap++; maxGap = Math.max(maxGap, gap); }
    }
  }
  return { spins, exp, pekaRate: spins / pekas, maxGap, dist, cues, setting: reel.setting };
}

export const core = { mulberry32, rngFor, ROLES: effectiveTable({ count: 0 }), CHERRY_OVERLAP, EFFECTS, PEKA, CEILING, STRIPS, SETTINGS, FREEZE_CONTROL, CUE_ORDER, RESCUE, SLUMP, spinSeries, stopsFor, effectiveTable, slumpMult, simulate, settingDraw, cueFor, bigPremiumFor, lampPatternFor, announcesBeforeStop, bonusLine };

// ================================================================ 行動時のコミット

let sessionFirst = true; // ゲームを起動してからまだ1回も回していない

// 直前の行動で伸びたステ（gainStat の「stat-raw」を拾う）。スロット自身の加算は数えない
let statBuffer = {};
let selfGain = false;
on("stat-raw", ({ key, got }) => {
  if (selfGain || !(got > 0)) return;
  statBuffer[key] = (statBuffer[key] || 0) + got;
});
function pickTarget() {
  const keys = Object.keys(statBuffer);
  let target = null;
  if (keys.length) target = STAT_KEYS.filter((k) => keys.includes(k)).sort((a, b) => statBuffer[b] - statBuffer[a])[0];
  else target = STAT_KEYS.slice().sort((a, b) => state.stats[a] - state.stats[b])[0]; // 伸びなかった行動は一番低いステへ
  statBuffer = {};
  return target || "guts";
}

/** 自分で選び、実際に体力を消費した日常行動の終了後に抽選結果を確定する。 */
export function onAction({ spent = 0 } = {}) {
  if (!(spent > 0) || !state?.reel?.installed || state.phase !== "daily") { statBuffer = {}; return; }
  commitSpinSeries();
}

// 行動後と初回体験で、同じ手順で抽選してノートに記録する。
function commitSpinSeries() {
  const reel = state.reel;
  const chapterFirst = reel.lastChapter !== state.chapter;
  reel.lastChapter = state.chapter;
  const totalLosses = tournamentLosses(state);
  if (settingExpired(reel)) redrawSetting(reel, "weekly", totalLosses);
  else {
    ensureSetting(reel, totalLosses);
    reel.settingSince ||= today();
  }
  // 設定変更の直後と、ゲームを起動（ロード）して最初の1回転はガックン
  const reset = !!reel.resetNext || sessionFirst;
  reel.resetNext = false;
  sessionFirst = false;
  const target = pickTarget();
  const expMode = growthEnabled();
  const level = state.growth?.level || 1;
  const series = spinSeries(reel, { chapterFirst, reset });
  for (const r of series) {
    // 同じハマりで一度だけ。再遊技も1回転として数え、当たった回転では加算しない。
    if (r.games === SETTING_DRY_SPELL_SPINS && !isPekaRoll(r.role, r.overlap)) {
      reel.settingDrySpells = (reel.settingDrySpells || 0) + 1;
    }
    r.applied = false;
    r.expMode = expMode;
    if (expMode) {
      r.level = level;
      r.slotXp = slotExpForLevel(r.overlap || r.role, level);
    }
    r.spin = r.n + 1;
    r.period = Number.isInteger(reel.settingDraws) ? reel.settingDraws : 0;
    r.action = series[0].n + 1;
    r.last = r === series.at(-1);
    r.date = today();
    r.effect = r.role === "freeze" ? "freeze" : r.role === "rare"
      ? (isPakkiLine(r.stops) ? "triple" : "centerCherry") : bigPremiumFor(r, reel.seed);
    r.pres = presentation(r, reel.seed);

    if (!expMode) r.target = target;
    recordNote(reel, r);
    reel.pending.push(r);
  }
}

/** 未適用の抽選結果を精算し、実増加と適用済みフラグを一緒に保存する。 */
export function applyReward(r) {
  if (r?.applied !== false || r.n < 0 || !state?.reel?.pending?.includes(r)) return;
  const xpBefore = state.growth?.xp ?? 0;
  if (r.expMode) {
    r.xp = r.quiet ? 0 : awardSlotExp(r.overlap || r.role, { committed: true, actionXp: r.actionXp, slotXp: r.slotXp });
    r.got = 0;
  } else {
    const before = { ...state.stats };
    selfGain = true;
    try {
      r.got = gainStat(r.target, r.exp, { silent: true, committedSlot: true });
    } finally {
      selfGain = false;
    }
    // 上限に届いた項目は gainStat が別の項目へ振り替えるので、実際に伸びた方を記録する
    const key = STAT_KEYS.find((k) => state.stats[k] > before[k]) || r.target;
    r.target = key;
    if (step(key) > Math.max(1, Math.ceil(before[key] / 10))) r.starTo = step(key);
  }
  r.applied = true;
  if (r.spin != null) settleNote(state.reel.note, r);
  save({ quiet: true });
  if (r.xp > 0) showExpGauge(xpBefore, state.growth?.xp ?? xpBefore);
}

// ---------------------------------------------------------------- 経験値ゲージ（#4865）
// 筐体と独立した「はじめの成長」の顔付きリングで、普段の成長への還元を見せる。
// 数値は出さない（伸びは帯の長さで伝える）。レベルをまたいだら、満タン→次の Lv で
// 残りを伸ばすところまでその場で見せる（レベルの精算自体は growth.js が済ませている）。
/** ココタンのセリフ用の経験値の言い方。数字では言わず、量の感じだけ伝える（オーナー指示 2026-12-05）。 */
function expAmountWord(xp) {
  if (xp >= 100) return "いっぱい！";
  if (xp >= 30) return "たっぷり！";
  return "すこし！";
}

function gaugeSegments(xpBefore, xpAfter) {
  const segs = [];
  let cur = xpBefore;
  while (cur < xpAfter) {
    const level = levelForExp(cur);
    const end = Math.min(xpAfter, totalExpFor(level + 1));
    segs.push({
      level,
      from: (cur - totalExpFor(level)) / expToNext(level),
      to: (end - totalExpFor(level)) / expToNext(level),
    });
    cur = end;
  }
  return segs;
}

let expGaugeRun = 0;
let expGauge = null;
let expGaugeDone = Promise.resolve();
function showExpGauge(xpBefore, xpAfter) {
  if (!alive() || config?.fastDaily || !(xpAfter > xpBefore)) return;
  const segs = gaugeSegments(xpBefore, xpAfter);
  if (!segs.length) return;
  const run = ++expGaugeRun, owner = state, host = widget;
  expGauge?.remove();
  const lv = el("strong.rw-growth-level");
  const message = el("span.rw-growth-message", { text: "ひとつ 成長！" });
  const ring = el("div.rw-growth-ring", { "aria-hidden": "true" });
  ring.innerHTML = '<svg viewBox="0 0 100 100"><circle class="rw-growth-track" cx="50" cy="50" r="44" pathLength="100"/><circle class="rw-growth-base" cx="50" cy="50" r="44" pathLength="100"/><circle class="rw-growth-gain" cx="50" cy="50" r="44" pathLength="100"/></svg>';
  const face = faceIconUrl("hajime");
  if (face) ring.append(el("img", { src: face, alt: "", draggable: "false" }));
  const base = ring.querySelector(".rw-growth-base"), gain = ring.querySelector(".rw-growth-gain");
  const node = el("div.rw-growth", {
    dataset: { test: "slot-exp-gauge" }, role: "status", "aria-live": "polite", "aria-atomic": "true",
  }, [ring, el("div.rw-growth-copy", [
    el("span.rw-growth-name", { text: "はじめの成長" }), lv, message,
  ])]);
  expGauge = node;
  // 拡大筐体やボーナス看板の変形・撤去に巻き込まれない、独立した報酬表示。
  layers.fx.append(node);
  const aliveRun = () => run === expGaugeRun && state === owner && host.isConnected && node.isConnected;
  const setSeg = (seg) => {
    lv.textContent = `Lv.${seg.level}`;
    base.style.strokeDasharray = `${seg.from * 100} 100`;
    gain.style.strokeDashoffset = `${-seg.from * 100}`;
    gain.style.strokeDasharray = "0 100";
  };
  setSeg(segs[0]);
  expGaugeDone = (async () => {
    try {
      await sleep(30);
      if (!aliveRun()) return;
      node.classList.add("show");
      const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
      for (const [i, seg] of segs.entries()) {
        if (i > 0) setSeg(seg);
        const arc = `${Math.max(0, (seg.to - seg.from) * 100)} 100`;
        if (!still) {
          const animation = gain.animate([{ strokeDasharray: "0 100" }, { strokeDasharray: arc }], {
            duration: 260 + 420 * (seg.to - seg.from), easing: "cubic-bezier(.2,.7,.3,1)", fill: "forwards",
          });
          await animation.finished.catch(() => {});
          gain.style.strokeDasharray = arc;
          animation.cancel();
        } else gain.style.strokeDasharray = arc;
        if (!aliveRun()) return;
        if (seg.to === 1) {
          // ちょうど境界で終わる獲得でも、満周になった瞬間に次のレベルを示す。
          lv.textContent = `Lv.${seg.level + 1}`;
          message.textContent = "レベルアップ！";
          node.classList.remove("level-up");
          void node.offsetWidth;
          node.classList.add("level-up");
          await sleep(still ? 60 : 170);
          if (!aliveRun()) return;
          if (i === segs.length - 1) setSeg({ level: levelForExp(xpAfter), from: levelForExp(xpAfter) === MAX_LEVEL ? 1 : 0 });
        }
      }
      await sleep(still ? 1100 : 1250);
      if (!aliveRun()) return;
      node.classList.add("out");
      await sleep(280);
    } finally {
      node.remove();
      if (expGauge === node) expGauge = null;
    }
  })();
}

const bonusKind = (r) => r.role === "freeze" ? "FREEZE" : r.role === "rare" ? "PREMIUM"
  : r.role === "big" || r.overlap === "big" ? "BIG" : r.role === "reg" || r.overlap === "reg" ? "REG" : "";
const HISTORY_MAX = 10;

// 抽選の乱数と分離し、再開・高速精算でも告知と停止目を一致させる。
function presentation(r, seed) {
  if (!isPekaRoll(r.role, r.overlap)) return "";
  if (r.role === "freeze" || ["reverse", "lock"].includes(r.effect)) return r.effect;
  if (announcesBeforeStop(r, seed, true)) return "pre";
  if (r.overlap || r.premium || r.cued) return "beat";
  const draw = rngFor(seed ^ 0x53ed08a9, r.n)();
  return draw < .08 ? "reach" : draw < .7 ? "beat" : "sync";
}
const noticeNames = { pre: "先ポワ", sync: "後ポワ・同時", beat: "後ポワ・一拍", reach: "後ポワ・リーチ目",
  freeze: "フリーズ", reverse: "逆回転後", lock: "第一停止後" };
function settleNote(note, r) {
  const { spin, period, role, overlap, effect, pres, action, date, level } = r;
  const kind = bonusKind(r);
  const line = kind ? bonusLine(kind !== "REG", effect === "diagonal") : r.stops;
  const stops = pres === "reach" ? reachStops(r.n, role)
    : pres === "reverse" ? line : ["pre", "lock", "freeze"].includes(pres) ? null : r.stops;
  const entry = { spin, period, action, ...date, kind, role, overlap, effect, stops, line,
    ...(noticeNames[pres] && { notice: noticeNames[pres] }),
    ...(r.expMode ? { level, xp: r.xp } : { got: r.got, target: r.target }) };
  for (const stats of [note, note.periods?.[period]]) {
    if (!stats) continue;
    const hit = stats.history?.find(h => h.spin === spin);
    if (hit) Object.assign(hit, entry);
    // 保存→ロードで累計と期間の参照は別になる。双方を回転番号で更新する。
    if (stats.lastAction?.[0]?.action > action) continue;
    if (stats.lastAction?.[0]?.action !== action) stats.lastAction = [];
    stats.lastAction.push(entry);
  }
  if (effect) {
    const gallery = note.gallery ||= {};
    const item = gallery[effect] ||= { ...date, firstAt: new Date().toISOString(), spin, count: 0 };
    item.count++;
  }
}

function addHistory(stats, kind, games, ren, r) {
  const previous = stats.history?.[0];
  const chain = !ren ? 1 : previous?.chain ? previous.chain + 1 : null;
  (stats.history ||= []).unshift({ kind, games, ren, chain, spin: r.spin, period: r.period, ...r.date });
  stats.history.length = Math.min(stats.history.length, HISTORY_MAX);
}

// ガックンだけのロードでは区切らない。同じ設定を引き直しても抽選番号は変わる。
function recordPeriod(reel, r, kind) {
  const periods = reel.note.periods ||= {};
  const stats = periods[r.period] ||= {
    since: reel.settingSince, spins: 0, big: 0, reg: 0, bell: 0, cherry: 0, replay: 0,
    freeze: 0, current: 0, maxGap: 0, history: [],
  };
  // 旧期間は回転・BIG・REG・ベルだけ。追加項目をゼロとみなして過去の記録を作らない。
  if (!stats.history) {
    stats.partial = true;
    stats.since = reel.settingSince;
    stats.history = [];
  }
  stats.spins += 1;
  if (kind === "BIG" || kind === "PREMIUM") stats.big += 1;
  if (kind === "REG") stats.reg += 1;
  if (["bell", "cherry", "replay", "freeze"].includes(r.role)) stats[r.role] = (stats[r.role] || 0) + 1;
  // 天井や救済の内部カウントは持ち越す。台の初当たりだけはリセット後の回転数で表示。
  const games = Math.min(stats.spins, r.games);
  stats.current = kind ? 0 : games;
  stats.maxGap = Math.max(stats.maxGap || 0, games);
  if (kind) addHistory(stats, kind, games, stats.history.length > 0 && r.ren, r);
}

/** ココタンスロットノートの記録（役ごとの回数・ハマり・当たり履歴・フリーズ殿堂入り） */
function recordNote(reel, r) {
  const note = reel.note || (reel.note = {});
  // 途中から記録を始めた累計は、初回追記後も未記録の小役や最大ハマりをゼロ扱いしない。
  if (r.n > 0 && note.maxGap == null) note.partial = true;
  note[r.role] = (note[r.role] || 0) + 1;
  if (r.overlap) {
    note.cherryOverlap = (note.cherryOverlap || 0) + 1;
    const k = r.overlap === "big" ? "overlapBig" : "overlapReg";
    note[k] = (note[k] || 0) + 1;
  }
  note.maxGap = Math.max(note.maxGap || 0, r.games); // 最大ハマり（当たった回転も含めた回転数）
  const kind = bonusKind(r);
  recordPeriod(reel, r, kind);
  if (kind) addHistory(note, kind, r.games, !!r.ren, r);
  if (r.role === "freeze") (note.freezeLog ||= []).push({ ...today(), spin: r.n + 1 });
}

// 設定示唆（ココタンの一言）。実機のように「示唆の種類」ごとに台詞を分ける。
// 偶奇は数字を口ずさんだ時も確定。高低の気分だけは出やすさの違い。
// 出るのは設定変更のときと、ボーナスのあとにときどき。ノートには設定ごと（period）に分けて残す。
// 偶奇の台詞（#634）をまとめた重み22はそのまま、実際の設定に合う側だけに振る（#5379）。
export const SETTING_HINTS = [
  { id: "neutral", w: () => 40, lines: ["今日もぷかぷかいこう♪", "ほどほどにがんばる〜", "ふつうがいちばん！", "いい煙の予感……？"] },
  { id: "odd", w: (s) => (s % 2 ? 22 : 0), lines: ["いち さん ご！ 今日はこのリズムが好き♪", "今日は奇数が気になるな〜"] },
  { id: "even", w: (s) => (s % 2 ? 0 : 22), lines: ["に よん ろく！ 今日はこのリズムが好き♪", "今日は偶数が気になるな〜"] },
  { id: "low", w: (s) => (s <= 2 ? 14 : s <= 4 ? 7 : 3), lines: ["今日はのんびりいこ〜", "ふぁ〜 ねむねむ……", "ゆっくりでいいよね〜"] },
  { id: "high", w: (s) => (s >= 5 ? 14 : s >= 3 ? 7 : 3), lines: ["ぷぷっ なんだか調子いい！", "体が軽いぞっ", "キミ ツイてるかもね♪"] },
  { id: "ge2", w: (s) => (s >= 2 ? 4 : 0), lines: ["ボク 今日はねぼすけじゃないよ！"] },             // 設定2以上確定
  { id: "ge4", w: (s) => (s >= 4 ? 4 : 0), lines: ["今日のボク ちょっと本気かも？"] },         // 設定4以上確定
  { id: "six", w: (s) => (s === 6 ? 5 : 0), lines: ["……今日は ボクにまかせて"] },             // 設定6確定
];
export function settingHint(setting) {
  if (!Number.isInteger(setting) || !SETTINGS[setting]) return SETTING_HINTS[0].lines[0];
  const kinds = SETTING_HINTS.map((h) => ({ id: h.id, weight: h.w(setting) })).filter((h) => h.weight > 0);
  const picked = pickWeighted(Math.random, kinds);
  const kind = SETTING_HINTS.find((h) => h.id === picked) || SETTING_HINTS[0];
  const pool = kind?.lines?.length ? kind.lines : SETTING_HINTS[0].lines;
  return pool[Math.floor(Math.random() * pool.length)] || SETTING_HINTS[0].lines[0];
}
const HINT_KEEP = 8;
/** 示唆を記録する。period＝今の設定が何回目の抽選か（settingDraws）。設定が変わると前の示唆は「前の設定」になる */
export function rememberHint(hint) {
  const reel = state.reel;
  ensureSetting(reel);
  const note = reel.note || (reel.note = {});
  note.lastHint = hint;
  (note.hints ||= []).unshift({ text: hint, ...today(), period: reel.settingDraws });
  note.hints.length = Math.min(note.hints.length, HINT_KEEP);
}

/** 示唆を今の設定と前の設定に分ける。period の無い旧セーブの記録は、今の設定の証拠として扱わない */
export function splitHints(reel) {
  const n = reel?.note || {};
  const period = Number.isInteger(reel?.settingDraws) ? reel.settingDraws : 0;
  const all = (n.hints || []).map(h => ({ ...h, text: reelHintText(h.text) }));
  if (!all.length && n.lastHint) all.push({ text: reelHintText(n.lastHint), chapter: "?", day: "?" });
  const isCurrent = (h) => Number.isInteger(h.period) && h.period === period;
  // 旧版は偶奇が逆のヒントも出た。今の設定と矛盾する分だけ表示から除き、保存した記録は残す。
  const current = all.filter(isCurrent).filter(h => !SETTING_HINTS.some(kind =>
    kind.lines.includes(h.text) && kind.w(reel.setting) === 0));
  return { current, past: all.filter((h) => !isCurrent(h)).slice(0, 3) };
}

// ================================================================ ミニ筐体（マップ左下）

const CELL = 26;
const LEN = STRIPS[0].length;
// 小筐体と拡大盤で同じ生成画像のアトラスを使う（配置は reel.css）。
const SYM = Object.fromEntries(["seven", "bar", "bell", "cherry", "replay", "smoke", "pakki"]
  .map((id) => [id, () => `<span class="sym sym-${id}" aria-hidden="true"></span>`]));

let widget = null;
let busy = false;
let bonusWait = null;

function pakkiFace(cls = "") {
  const f = faceIconUrl("pakki");
  return f ? el(`img.rw-face${cls}`, { src: f, alt: "" }) : el(`span.rw-face.txt${cls}`, { text: "ぷ" });
}
// 当たりのランプ。黒い炭の顔に、火が入ってオレンジになった同じ顔を重ねておき、点灯で「ポワッ」と切り替える。
const lampFaces = () => [pakkiFace(), el("span.rw-face-lit", { "aria-hidden": "true" })];

// 小筐体と拡大筐体は同じ部品を使い、CSSの倍率だけで大きさを変える。
function cabinetParts(lamp, machine) {
  return [
    el("span.rw-wings", { "aria-hidden": "true" }),
    premiumArt(),
    el("div.rw-lamp-wrap", [el("span.rw-lamp-rays"), el("span.rw-halo"), el("span.rw-powa"), lamp]),
    el("span.rw-lever-arm", { "aria-hidden": "true" }, [el("span.rw-lever-pivot")]),
    machine,
    el("div.rw-rail", { "aria-hidden": "true" }, STRIPS.map(() => el("i"))),
  ];
}

function buildWidget() {
  const lamp = el("button.rw-lamp", { title: "ポワッとココタン（タップでスロットノート）", dataset: { test: "reel-lamp" } }, lampFaces());
  const machine = el("div.rw-machine");
  machine.innerHTML = STRIPS.map((strip) =>
    `<div class="rw-reel"><div class="rw-strip" style="--loop:${-CELL * strip.length}px">${strip.concat(strip, strip).map((s) => `<div class="rw-cell">${SYM[s]()}</div>`).join("")}</div></div>`).join("");
  const w = el("div.reel-widget", [
    ...cabinetParts(lamp, machine),
    el("div.rw-bubble"),
  ]);
  // 押せる範囲はランプの外側まで広げる（スマホ横持ちで実寸44px・#2840）。ランプ本体のタップもここへ届く
  w.addEventListener("click", e => {
    if (bonusWait) settleBonus(bonusWait, false);
    else if (!busy && !w.closest(".reel-night") && e.target.closest(".rw-lamp-wrap")) openNote();
  });
  return w;
}
const strips = () => [...widget.querySelectorAll(".rw-strip")];
const tyFor = (idx) => -CELL * (idx + LEN - 1);
function setStop(strip, index) {
  strip.classList.remove("spinning");
  strip.style.transform = `translateY(${tyFor(index)}px)`;
}
function setStops(stops) {
  strips().forEach((strip, i) => setStop(strip, stops[i]));
}
const alive = () => !!widget && widget.isConnected;

function flashStoppedSymbols({ role, stops }, pakki = false) {
  if (!alive()) return;
  const reels = strips();
  const cherry = role === "cherry";
  const columns = cherry || role === "bell" || role === "replay" || pakki ? reels : reels.slice(0, 1);
  const rowOffset = cherry ? 1 : 0;
  const cells = columns.map((strip, i) => strip.children[LEN + stops[i] + rowOffset])
    .filter((cell) => cell && (!cherry || cell.firstElementChild.classList.contains("sym-cherry")));
  for (const cell of cells) cell?.classList.add("is-winning");
  setTimeout(() => {
    for (const cell of cells) cell?.classList.remove("is-winning");
  }, 600);
}

function bubble(text, ms = 1800, cls = null) {
  if (!alive()) return;
  const b = widget.querySelector(".rw-bubble");
  b.textContent = text;
  b.className = "rw-bubble";
  if (cls) b.classList.add(...String(cls).split(" "));
  b.classList.toggle("show", !!text);
  b.style.fontSize = "";
  requestAnimationFrame(() => {
    if (!b.isConnected || b.textContent !== text || b.scrollWidth <= b.clientWidth) return;
    const css = getComputedStyle(b), padding = parseFloat(css.paddingLeft) + parseFloat(css.paddingRight);
    b.style.fontSize = `${parseFloat(css.fontSize) * (b.clientWidth - padding) / (b.scrollWidth - padding)}px`;
  });
  clearTimeout(bubble.t);
  if (ms) bubble.t = setTimeout(() => b.classList.remove("show"), ms);
}
// 表示できた学習反応だけを保存。旧セーブの過去の体験は推測しない。
async function learnOnce(key, text, reel, host) {
  if (state.reel !== reel || widget !== host || !alive() || reel.learned?.[key]) return;
  bubble(text, 2400);
  (reel.learned ||= {})[key] = true;
  save({ quiet: true });
  await sleep(2400);
}
const recent = [];
function pick(pool) {
  let c, tries = 0;
  do { c = pool[Math.floor(Math.random() * pool.length)]; tries++; } while (recent.includes(c) && tries < 10 && pool.length > 3);
  recent.push(c); if (recent.length > 3) recent.shift();
  return c;
}
// 短い当選反応だけを未見優先にする。抽選用の乱数は使わない。
// 「ポワッ」は当たりの時だけ言う合言葉。ハズレや予告の台詞には使わない。
// seenLines は添字で記録するため、新しい台詞は末尾に追加する。
const WIN_LINES = [
  "ポワッ！ 当たりだよ！", "ポワッ！ 光ったよ！", "ポワッ！ ぷぷぷっ！", "ポワッ！ 来た来た！",
  "ポワッ！ この色、\nアツいでしょ？", "ポワッ！ 照れてないよ\n焼けてるの！",
];
const REN_LINES = [
  "ポワッ！ また光った！", "ポワッ！ まだ光るよ！", "ポワッ！ ついてるね！",
  "ポワッ！ まだアツい！",
];
function pickFresh(pool, key) {
  if (!pool.length) return "";
  const seenLines = state.reel.seenLines || (state.reel.seenLines = {});
  let seen = Array.isArray(seenLines[key]) ? seenLines[key] : [];
  if (pool.every((_, i) => seen.includes(i))) seen = [];
  seenLines[key] = seen;
  const weights = pool.map((_, i) => seen.includes(i) ? 1 : 3);
  let remaining = Math.random() * weights.reduce((sum, weight) => sum + weight, 0);
  let index = pool.length - 1;
  for (let i = 0; i < pool.length; i++) {
    remaining -= weights[i];
    if (remaining < 0) { index = i; break; }
  }
  if (!seen.includes(index)) seen.push(index);
  return pool[index];
}
// ポワッと膨らんで落ち着き（0.8秒。reel.css の rw-powa-*）、点滅が一度見えるまで待つ。
const POWA_MS = 1250;
function lampOn(result, fast = false) {
  if (!alive()) return;
  const pattern = lampPatternFor(result, state.reel.seed);
  widget.lampStartedAt = performance.now();
  widget.querySelector(".rw-lamp").classList.add("lit");
  widget.classList.add("lamp-lit", "win-flash");
  widget.classList.remove("warm");
  widget.classList.toggle("lamp-premium", pattern === "rainbow");
  widget.dataset.lampPattern = pattern;
  if (fast) SE.puka();
  else SE.slotPeka(pattern !== "gold");
}
function lampOff() {
  if (!alive()) return;
  widget.querySelector(".rw-lamp").classList.remove("lit");
  widget.classList.remove("lamp-lit", "lamp-premium", "win-flash");
  delete widget.dataset.lampPattern;
}

/**
 * 筐体を host に置き、溜まった結果を順に見せる。戻り値=見せ終わったら解決する Promise
 * （マップでは待たずに操作できる。夜の行動のあとは calendar が待ってから一日を終える）
 */
export function mountReel(host, { delay = 500, pendingOnly = false } = {}) {
  if (!state?.reel?.installed) return Promise.resolve();
  const owner = state;
  // 演出中は、停止処理が参照している同じリールを新しいマップへ移す。
  // 筐体だけ作り直すと、古いリールが止まり、新しい方には前回の出目が残る。
  if (busy) {
    host.append(widget);
    return current;
  }
  // 初回説明を読み終えた旧セーブには、設定の説明が増えたことを一度だけ知らせる（画面は止めない）
  if (state.reel.introDone && !state.reel.settingGuideDone) {
    state.reel.settingGuideDone = true;
    save({ quiet: true });
    toast("ココタンスロットに『設定』の説明が増えたよ メニューのスロットノートで読めるよ");
  }
  const queue = state.reel.pending;
  const notice = !!state.reel.settingNotice;
  if (pendingOnly && !queue.length && !notice) return Promise.resolve();
  widget = buildWidget();
  host.append(widget);
  setStops(state.reel.shown || [LEFT_BAR_AIM_STOP, 1, 2]); // 前回見せた出目のまま（未消化の結果は出目に出さない）。初回は左の下段にBAR
  if (!queue.length && !notice) return Promise.resolve();
  // 抽選済みの列を保存してから演出を再生する。保存できなければ結果は次の再生まで保留する（寝る時のオートセーブでもその場で書く）。
  if (!save({ quiet: true, force: true })) return Promise.resolve();
  busy = true; // 初回説明の待機中も、再マウントで別の演出を始めない。
  current = (async () => {
    try {
      if (!owner.reel.introDone && !await showIntro()) return;
      if (state !== owner) return;
      const skipAnimation = config?.fastDaily === true;
      if (notice) await presentSettingChange({ skipAnimation });
      if (state !== owner) return;
      const items = queue.slice();
      for (const r of items) if (r.spin == null) updatePendingStops(r, owner.reel.seed);
      if (skipAnimation) {
        // 高速化では回転演出を飛ばし、止まったものとしてその場で精算する（報酬の適用タイミングは通常演出と揃える）
        for (const r of items) {
          if (state !== owner || queue[0] !== r) return;
          const bonus = r.overlap || r.role;
          const diagonal = bigPremiumFor(r, owner.reel.seed) === "diagonal";
          owner.reel.shown = isPekaRoll(r.role, r.overlap) ? bonusLine(bonus !== "reg", diagonal) : r.stops;
          announce(r);
          applyReward(r);
          if (r.applied === false) return;
          queue.shift();
          save({ quiet: true });
        }
        if (items.length) setStops(owner.reel.shown);
        return;
      }
      // 今回見せる分を控え、演出が終わった結果から保留を消化する。
      if (delay) await sleep(delay);
      for (const [i, r] of items.entries()) {
        if (state !== owner || queue[0] !== r) return;
        // 積み残しの通常回だけ短縮。ボーナスと再遊技はノートに残す停止目を省かない。
        const fast = i < items.length - 1 && !isPekaRoll(r.role, r.overlap) && r.role !== "replay" && !r.afterReplay;
        await presentSpin(r, fast);
        if (state !== owner || queue[0] !== r || r.applied === false) return;
        queue.shift();
        save({ quiet: true });
      }
    } catch (e) {
      console.warn("[reel]", e); // 次の再生で保留中の結果を再開する。
    } finally {
      busy = false;
    }
  })();
  return current;
}
let current = Promise.resolve();
export const reelsIdle = () => current;

/** 行動のあと: その場でスロットを見せてから次の場面へ進む */
export async function presentNow({ label = "今夜のスロット", hideLabelInPortrait = false } = {}) {
  const owner = state;
  await current; // 昼の分の演出が途中なら、終わってから今夜の分を回す
  if (state !== owner) return;
  if (!state?.reel?.installed || !state.reel.pending?.length) return;
  const caption = el("div.rn-label", { text: label });
  caption.toggleAttribute("data-hide-in-portrait", hideLabelInPortrait);
  const host = el("div.reel-night", [caption, el("div.rw-result", { role: "status" })]);
  host.addEventListener("click", event => event.stopPropagation());
  layers.fx.append(host);
  requestAnimationFrame(() => host.classList.add("show"));
  // フェードインした時点で今夜の回転を始めておく。前回の停止出目を見せて待たない。
  await mountReel(host, { delay: 0 });
  if (config?.fastDaily) { host.remove(); return; }
  const miss = host.querySelector('.rw-result[data-role="miss"]');
  if (state === owner) await waitForReel(owner, miss ? 575 : 900, host);
  // 成長リングを見せ終えてから閉じる。先に閉じると縦画面の配置が外れ、リングが画面外へずれる。
  await expGaugeDone;
  host.classList.remove("show");
  await sleep(220);
  host.remove();
}

/** 自動変更の通知。旧セーブの観音堂由来の未表示通知も、確定済みの結果として一度だけ表示する */
async function presentSettingChange({ skipAnimation = false } = {}) {
  const owner = state, reel = owner.reel;
  reel.settingNotice = false;
  const hint = settingHint(ensureSetting(reel));
  rememberHint(hint);
  save({ quiet: true });
  if (skipAnimation) { toast(hint); return; }
  if (!alive()) return;
  widget.classList.add("setting-change");
  SE.reelWin();
  bubble("スロットの設定を引き直したよ♪", 0, "setting");
  if (!await waitForReel(owner, 1500) || !alive()) return;
  SE.puka();
  bubble(hint, 2400, "setting");
  if (!await waitForReel(owner, 1600)) return;
  widget?.classList.remove("setting-change");
  await sleep(500);
}

async function presentSpin(r, fast) {
  const owner = state;
  if (!alive()) { announce(r); return; }
  if (bonusWait) settleBonus(bonusWait, true);
  const result = widget.closest(".reel-night")?.querySelector(".rw-result");
  if (result) result.textContent = "";
  lampOff();
  if (!fast) { widget.classList.add("lever-pull"); setTimeout(() => widget?.classList.remove("lever-pull"), 380); }
  SE.slotLever();
  // 通常回転のブレがかかる前に、前回の図柄がガクッと跳ねるところを見せる。
  if (r.gakkun && !fast) {
    const host = widget;
    const sign = el("span.rw-gakkun-sign", { text: "ガクッ！" });
    host.append(sign);
    host.classList.add("gakkun");
    const ready = await waitForReel(owner, 360);
    host.classList.remove("gakkun");
    if (!ready) { sign.remove(); return; }
    setTimeout(() => sign.remove(), 460);
  }
  const ss = strips();
  ss.forEach((s) => { s.style.transform = ""; s.classList.add("spinning"); });
  const premium = bigPremiumFor(r, owner.reel.seed);
  if (!fast && r.role === "freeze") return presentFreeze(r, owner, ss);
  if (!fast && premium === "reverse") return presentReverse(r, owner, ss);
  if (!fast && premium === "lock") return presentStopLock(r, owner, ss);
  // 先告知: レバーオンで光ったら、ハズレ目を見せずにこの回転で揃えにいく
  const portrait = document.documentElement.dataset.look === "vertical";
  const pre = !r.sample && r.pres != null ? r.pres === "pre" : announcesBeforeStop(r, owner.reel.seed, portrait);
  if (!fast && pre) return presentPreAnnounce(r);

  // 前の回転で文字色予告が出た次ゲーム: 筐体の枠がその色でうっすら光り、リールを溜めてから止める
  const cued = fast ? "" : r.cued || "";
  if (cued) widget.classList.add("cued", `cued-${cued}`);
  // 普段もときどき第三停止に間を入れる。間だけでは当否を判別できない。
  const spinMs = fast ? 120 : cued ? 570 : 255;
  const gap = fast ? 40 : cued ? 205 : 130;
  const willPeka = isPekaRoll(r.role, r.overlap);
  const tension = !fast && (!!cued || rngFor(owner.reel.seed ^ 0x47b1cc23, r.n)() < .12);
  const tensionMs = tension ? 235 : 0;
  const pres = r.pres ?? presentation(r, owner.reel.seed);
  const shownStops = pres === "reach" ? reachStops(r.n, r.role) : r.stops;
  if (!await waitForReel(owner, spinMs, widget)) return;
  for (let i = 0; i < 3; i++) {
    if (i && !await waitForReel(owner, gap + (i === 2 ? tensionMs : 0), widget)) return;
    if (!alive()) break;
    const s = ss[i];
    setStop(s, shownStops[i]);
    s.classList.add("land");
    setTimeout(() => s.classList.remove("land"), 240);
    if (!fast) SE.slotStop(i);
    if (tension && i === 1) widget.classList.add("tension");
    if (i === 2) widget.classList.remove("tension");
  }
  // 小役は停止した場所を即座に点灯。後告知の間は afterStop だけで扱う。
  if (state !== owner) return;
  if (alive()) widget.classList.remove("tension", "cued", ...CUE_ORDER.map((c) => `cued-${c}`));
  if (!r.sample) state.reel.shown = shownStops;
  if (!willPeka) applyReward(r);
  if (result && !fast && !willPeka) {
    // ココタンの冗談だけでは分かりにくい、止まった役とリプレイを短く明示。
    result.dataset.role = r.role;
    result.textContent = { miss: "ハズレ", replay: "リプレイ", cherry: "チェリー", bell: "ベル" }[r.role] || "";
    if (r.xp > 0) result.append(el("b", { text: `　EXP +${r.xp}` }));
  }
  await afterStop(r, fast, pres, owner);
  // 文字色予告（次ゲーム）: 止まったあとにココタンが色付きの文字でつぶやく
  if (state === owner && r.nextCue && !fast && alive()) {
    if (r.role !== "miss") await sleep(900);
    if (state !== owner || !alive()) return;
    bubble(pick(CUE_LINES[r.nextCue]), 2600, `cue cue-${r.nextCue}`);
    CUE_SE[r.nextCue]?.();
    await sleep(1200);
  }
}

// 文字色予告の台詞。色で期待度が分かるよう、色ごとに口調の熱さをそろえる
const CUE_LINES = {
  blue: ["ん？ 次……？", "おや？", "ぷ？", "なにか来る？"],
  green: ["次 きてるかも……！", "…この感じ……", "ちょっと期待して！", "ぷぷ……次……？"],
  red: ["次 アツいかも！", "ドキドキしてきた……！", "チャンスかもっ！", "これは……！", "次、ボクよりアツいかも！"],
};
const CUE_SE = { red: () => SE.puka() };
// 緑以上の予告が外れたとき
const CUE_MISS = ["…あれ……？", "…ごめん……！", "今のはナシで！", "おかしいな〜", "期待させちゃった？", "ぐぬぬ 次こそ！", "アツいの、ボクだけだった♪"];

// 役の恩恵をココタン口調で（数値は出さず体感語で）
function benefitLine(r) {
  // 経験値の結果は保存済みの実増加を使う。
  if (typeof r.xp === "number") {
    if (r.actionXp === 0) return "今回はおまけなし！";
    if (!(r.xp > 0)) return "もう成長のてっぺんだよ！";
    return r.xp >= 200 ? "どーんと育ったね！" : r.xp >= 90 ? "ぐーんと育ったね！" : "すこし育ったね！";
  }
  const amt = r.exp >= 6 ? "ぐーんと" : r.exp >= 4 ? "かなり" : r.exp >= 2 ? "ちょっと" : "少し";
  return r.target ? `【${STAT_JA[r.target]}】が${amt}上がった！` : `${amt}上がった！`;
}
const CEILING_HINTS = {
  far: ["……近いかも？", "そろそろ？", "…来そう", "気配がする……", "んん？", "ボクの勘が……"],
  near: ["もうすぐ……！？", "近い……！", "ピクッ……！", "あと少し……？", "うずうず……！", "そろそろかなっ？"],
  soon: ["次っ……！？", "来るかもっ！", "いつ光っても……！", "ビンビンくる……！", "うおっ もう！", "ためてためて……！"],
};
// ココタンの人格＝かわいい見た目で他人事、たまに毒、基本ごきげん
const FUN_MISS = [
  "はずれ〜♪", "ぷぷっ ノーカン！", "むむ 惜しい", "今 力ためてる！たぶん", "ボクはウソつくよ♪",
  "やる気は満タン！", "次に期待してね♪", "知ってた（嘘）", "ボクのせいじゃないよ？",
  "煙 いい色〜", "まばたきした？", "今のは練習！", "宇宙を感じる……", "ぷかぷか〜", "ぐぬぬ",
  "……はっ 寝てた", "ノーコメントで！", "むむむ", "ぼちぼち〜", "外れの音も わりと好き",
  "ふー ねむい", "鼻がムズムズ", "おっと", "んっ 今の見た？", "へいきへいき", "ボクは元気〜",
  "もういっちょ！", "ぷっぷくぷー", "なんでもないよ", "むにゃ……", "しゃきーん",
  "おなかすいた", "次こそ次こそ", "ボクを信じて？", "うーん 地味", "運も仕込みのうち！",
  "ぼー……", "…来るかと思った", "ふっかーつ！", "そういう日もある", "夢は次回に持ち越し！",
  "けむに巻かれたね♪", "回すキミの顔 真剣〜", "光る予定は未定！", "ハズレも実力のうち♪",
];
const RARE_MISS = [
  "ねえ たまにはボクの話も♪", "（小声）誰が作ったんだろ これ", "スミさん さっき笑ってたよ？",
  "今 いい匂いした 気のせい？", "案外いいコンビかもね", "キミの煙 ボク好きだよ",
  "ボク 夜はどこで寝てると思う？", "光る瞬間はね ボクにも見えないんだ",
  "ボクの前世？ ヤシの実の殻だよ♪",
];
const bonusName = (r) => (r.role === "big" || r.overlap === "big" ? "ビッグボーナス" : r.role === "rare" ? "プレミア" : "レギュラーボーナス");

async function afterStop(r, fast, pres, owner) {
  switch (r.role) {
    case "miss":
      if (alive()) widget.classList.toggle("warm", r.ceilingRemain > 0 && r.ceilingRemain <= 3);
      if (!fast) {
        if (r.nextCue) { /* このあと次ゲームの予告を出す */ }
        else if (["green", "red"].includes(r.cued)) bubble(pick(CUE_MISS), 1500);
        else if (r.ceilingRemain > 0 && r.ceilingRemain <= 5) {
          const pool = r.ceilingRemain <= 1 ? CEILING_HINTS.soon : r.ceilingRemain <= 3 ? CEILING_HINTS.near : CEILING_HINTS.far;
          bubble(pick(pool), 1500, r.ceilingRemain <= 1 ? "hot" : null);
          if (r.ceilingRemain <= 2) SE.puka();
          const reel = state.reel, host = widget;
          if (alive() && !reel.learned?.ceiling) {
            await sleep(1500);
            await learnOnce("ceiling", "天井まで行けば必ず光るよ！", reel, host);
          }
        } else if (Math.random() < 0.04) bubble(pick(RARE_MISS), 2200);
        else bubble(pick(FUN_MISS), 1400);
      }
      return;
    case "replay":
      if (fast) { await sleep(60); return; }
      flashStoppedSymbols(r);
      widget?.classList.add("flash-blue"); SE.slotPrize(r.role);
      bubble("リプレイ成立！", 0);
      setTimeout(() => widget?.classList.remove("flash-blue"), 520);
      if (!await waitForReel(owner, 555, widget)) return;
      if (r.last) { bubble("ここまで！", 850); return; }
      bubble("……もう1回転！", 1000); SE.puka();
      await waitForReel(owner, 450, widget);
      return;
    case "cherry":
    case "bell": {
      if (!fast) SE.slotPrize(r.role);
      const cherry = r.role === "cherry";
      if (!fast && alive()) {
        flashStoppedSymbols(r);
        const hit = cherry ? (LINKED_CHERRY_STOPS.includes(r.stops[1]) ? "連チェリー！" : "単独チェリー！") : "ベル！";
        const cls = cherry ? "cherry-hit" : "bell-hit";
        if (r.xp > 0 && !r.overlap) {
          bubble(`${hit}　${expAmountWord(r.xp)}`, 1000, cls);
        } else {
          bubble(hit, 800, cls);
          if (!r.overlap) {
            const host = widget;
            setTimeout(() => {
              if (state === owner && widget === host && host.querySelector(`.rw-bubble.${cls}`)) {
                bubble(benefitLine(r), 1500);
              }
            }, 850);
          }
        }
      }
      if (r.overlap) {
        await sleep(fast ? 0 : 600);
        return peka(r, fast, "チェリーでポワッ！", owner);
      }
      announce(r);
      await sleep(fast ? 60 : cherry ? 700 : 800);
      return;
    }
    case "rare":
      if (!fast) {
        const pakki = isPakkiLine(r.stops);
        flashStoppedSymbols(r, pakki);
        bubble(pakki ? "ココタンが揃った！" : "中段チェリーッ！", 650);
        SE.pugo();
        await sleep(650);
      }
      return peka(r, fast, "ポワワワワッ！！", owner);
    case "reg":
    case "big":
      // 後告知: 同期点灯／リーチ目を見せる間／従来の一拍。
      if (!fast && pres !== "sync" && !await waitForReel(owner, pres === "reach" ? 660 : 310, widget)) return;
      if (state !== owner) return;
      return peka(r, fast, r.sample ? "ポワッ！" : r.ren ? pickFresh(REN_LINES, "ren") : pickFresh(WIN_LINES, "win"), owner);
    default:
      announce(r);
  }
}

// 先告知: レバーを叩いた瞬間にランプが光る → 小筐体は回したまま、大きなリールでこの回転を赤7に止める
async function presentPreAnnounce(r) {
  const owner = state;
  lampOn(r);
  const lampStartedAt = widget.lampStartedAt;
  bubble("先ポワッ！", 0, "powa");
  if (!await waitForReel(owner, POWA_MS, widget)) return;
  await new Promise((done) => settleBonus({ result: r, done, owner, lampStartedAt, mode: "pre" }, false));
}

// プレミア停止。左だけが先に止まり、固まった停止灯が虹ランプで復帰する。
async function presentStopLock(r, owner, reels) {
  const host = widget;
  const line = bonusLine(true);
  bubble("", 0);
  await sleep(580);
  if (state !== owner) return;
  setStop(reels[0], line[0]);
  SE.slotStop(0);
  SE.pugo();
  host.classList.add("stop-lights-locked");
  await sleep(1350);
  host.classList.remove("stop-lights-locked");
  if (state !== owner) return;
  lampOn(r);
  bubble("ポワッ！", 0, "powa");
  for (const i of [1, 2]) {
    await sleep(580);
    if (state !== owner) return;
    setStop(reels[i], line[i]);
    SE.slotStop(i);
  }
  if (!r.sample) owner.reel.shown = line;
  await sleep(250);
  if (state === owner) await new Promise((done) => settleBonus({ result: r, owner, done, mode: "landed" }, false));
}

// ポワッ（完全告知）。光ったら少し見せてから自動で揃える（タップは早送り）
function peka(r, fast, line, owner) {
  if (state !== owner) return;
  return new Promise((done) => {
    lampOn(r, fast);
    bubble(line, 0, "powa");
    const waiting = { result: r, done, owner };
    bonusWait = waiting;
    if (fast) return settleBonus(waiting, true);
    setTimeout(() => { if (bonusWait === waiting) settleBonus(waiting, false); }, POWA_MS);
  });
}

/** 後告知・先告知・すでに揃った出目を同じ報酬処理へつなぐ。 */
function settleBonus({ result: b, done, owner, lampStartedAt, mode = "post" }, fast) {
  bonusWait = null;
  if (state !== owner) { done(); return; }
  const reel = owner.reel, host = widget;
  lampStartedAt ??= host?.lampStartedAt;
  lampOff();
  bubble("", 1);
  if (!fast && alive()) {
    widget.classList.remove("bonus-pop");
    void widget.offsetWidth;
    widget.classList.add("bonus-pop");
    setTimeout(() => widget?.classList.remove("bonus-pop"), 700);
  }
  const isBig = b.role === "big" || b.role === "rare" || b.overlap === "big";
  const finish = async () => {
    // 演出の途中で何が落ちても done は必ず解決する（未解決だと mountReel の busy が固まる） #1359
    try {
      if (state !== owner || b.sample) return;
      applyReward(b);
      announce(b);
      if (!fast) {
        const cls = isBig ? "hot" : null;
        // 設定の一言は結果看板の直後に出し、読み終える前に台を閉じたり次の回転へ持ち越したりしない。
        // 一言を出さなかった場合も保留に記録。説明中に再開しても同じ回転で二度記帳しない。
        if (b.n >= 0 && b.hint == null && (b.period == null || b.period === reel.settingDraws)) {
          b.hint = Math.random() < 0.3 ? settingHint(ensureSetting(reel)) : "";
          if (b.hint) rememberHint(b.hint);
          save({ quiet: true });
        }
        if (b.hint) {
          bubble(b.hint, 2300, "setting");
          if (!await waitForReel(owner, 2300)) return;
        } else {
          bubble(`${bonusName(b)}ッ！`, 950, cls);
          setTimeout(() => {
            if (state === owner && widget === host && alive()) bubble(benefitLine(b), 1900, cls);
          }, 1000);
          if (b.zone && !reel.learned?.zone && !await waitForReel(owner, 3000)) return;
        }
        if (b.zone) await learnOnce("zone", `${ZONE_NAME}！ 次の${JUG_REN.games}回転は光りやすいよ！`, reel, host);
      }
    } catch (e) {
      console.warn("[reel] bonus finish", e);
    } finally {
      done();
    }
  };
  const diagonal = bigPremiumFor(b, reel.seed) === "diagonal";
  const lineUp = bonusLine(isBig, diagonal);
  if (fast || !alive()) {
    if (alive()) setStops(lineUp);
    if (!b.sample) state.reel.shown = lineUp;
    return finish();
  }
  // 揃え演出が reject しても finish を実行し、done（= 進行の再開）を保証する #1359
  alignBonus(isBig, lineUp, b, mode, lampPatternFor(b, reel.seed), lampStartedAt, diagonal).then(finish, (e) => { console.warn("[reel] alignBonus", e); finish(); });
}

// 左・中は赤7。右リールは「7の真下にBAR」の並びから BIG=7／REG=BAR。
function bonusLine(isBig, diagonal = false) {
  const r = STRIPS[2];
  const s7 = r.findIndex((x, i) => x === "seven" && r[(i + 1) % r.length] === "bar");
  const left = STRIPS[0], firstSeven = left.indexOf("seven"), middleSeven = STRIPS[1].indexOf("seven");
  if (isBig && diagonal) return [(firstSeven + 1) % left.length, middleSeven, (s7 - 1 + r.length) % r.length];
  return [firstSeven, middleSeven, isBig ? s7 : (s7 + 1) % r.length];
}

// 揃え演出: 大きなリール3本で左・中を止め、右だけ回したまま溜めてから、じわっと止める。
// 右は 7 の真下に BAR があるので、BIG は BAR が中段を通り過ぎてから 7、REG は 7 が上段に見えたまま BAR で止まる
const BCELL = 66;
const bty = (strip, idx) => -BCELL * (idx + strip.length - 1);

// 拡大盤の実際の位置をコマ単位で小筐体へ写す。CSS回転・停止バウンド・右の減速まで
// 同じフレームを描くので、独立したアニメーションの時計がずれない。再マウントにも追従する。
function mirrorBonusReels(largeStrips) {
  let frame;
  const sync = () => {
    if (alive()) {
      // 読み取りをまとめてから書き込む（リールごとの強制レイアウトを避ける）。
      const positions = largeStrips.map((st) => ({
        y: new DOMMatrixReadOnly(getComputedStyle(st).transform).m42 * CELL / BCELL,
        spinning: st.classList.contains("spinning"),
      }));
      strips().forEach((st, i) => {
        st.classList.add("mirrored");
        st.classList.toggle("spinning", positions[i].spinning);
        st.style.transition = "none";
        st.style.transform = `translateY(${positions[i].y}px)`;
      });
    }
    frame = requestAnimationFrame(sync);
  };
  sync();
  return () => {
    cancelAnimationFrame(frame);
    if (alive()) strips().forEach((st) => {
      st.classList.remove("mirrored");
      st.style.transition = "";
    });
  };
}

function bonusExpBadge(xp, isBig) {
  const stars = Array.from({ length: isBig ? 9 : 5 }, (_, index) => el("i", { style: { "--star": index } }));
  return el("div.rc-exp", [
    el("div.rc-exp-stars", { "aria-hidden": "true" }, stars),
    el("output.rc-exp-count", [
      el("span", { text: "EXP" }),
      el("strong", { text: `+${xp}` }),
    ]),
  ]);
}

// ロード・はじめからで時計を止めて、映像とBGMをすぐに片付ける。
// タップで進められるのは揃え中の今の区間だけ。ムービーと当選画面は時間で進む。
function waitForReel(owner, ms, target, onTap) {
  return new Promise(resolve => {
    const finish = () => {
      clearTimeout(timer);
      unsubscribe();
      target?.removeEventListener("click", tap);
      resolve(state === owner);
    };
    const tap = () => { onTap?.(); finish(); };
    const unsubscribe = on("state-replaced", finish);
    const timer = setTimeout(finish, ms);
    target?.addEventListener("click", tap);
  });
}

async function alignBonus(isBig, line, result, mode, lampPattern, lampStartedAt, diagonal) {
  const owner = state;
  const portrait = document.documentElement.dataset.look === "vertical";
  const alreadyStopped = mode === "landed";
  // 後告知は「もう1回転」: 小筐体のレバーをもう一度叩いて回し直す
  if (mode === "post" && alive()) {
    widget.classList.add("lever-pull");
    setTimeout(() => widget?.classList.remove("lever-pull"), 380);
    strips().forEach((st) => { st.style.transform = ""; st.classList.add("spinning"); });
  }
  if (mode === "post") SE.slotLever();
  const reels = STRIPS.map((strip) => {
    const st = el("div.rc-strip", { style: { "--loop": `${-BCELL * strip.length}px` } });
    st.innerHTML = strip.concat(strip, strip).map((x) => `<div class="rc-cellr">${SYM[x]()}</div>`).join("");
    return el("div.rc-reel", [st]);
  });
  const strips3 = reels.map((r) => r.firstChild);
  const aim = el("div.rc-aim", { text: mode === "pre" ? "先ポワッ！ このまま赤7を狙え──" : mode === "post" ? "ポワッ！ もう1回転 赤7を狙え──" : "" });
  const bonus = result.role === "freeze" ? "freeze" : isBig ? "big" : "reg";
  const labelText = el("span.rc-label-text", { text: "BONUS" });
  const label = el("div.rc-label", [labelText]);

  if (bonus === "freeze") label.classList.add("rc-freeze-label");
  const lamp = el("div.rw-lamp.rc-lamp.lit", lampFaces());
  // 小筐体で始めた点滅の続きから、揃え演出のランプを再生する。
  const lampDelay = lampStartedAt == null ? 0 : lampStartedAt - performance.now();
  if (diagonal) reels.push(el("span.rc-diagonal-line", { "aria-hidden": "true" }));
  const machine = el("div.rc-machine.lamp-lit", {
    dataset: { lampPattern }, style: { "--slot-scale": BCELL / CELL, "--pakki-lamp-delay": `${lampDelay}ms` },
  },
    cabinetParts(lamp, el("div.rw-machine.rc-reels", reels)));
  const board = el(`div.rc-board.${mode}${diagonal ? ".diagonal" : ""}`, [aim, machine, label]);
  if (portrait && !alreadyStopped) {
    board.append(el("span.rc-reach-sign", { role: "img", "aria-label": "リーチ！" }),
      el("div.rc-pakki", { "aria-hidden": "true" }, [el("span", "ぷぷぷっ！")]));
  }
  const cut = el("div.reel-cutin.bonus", [board]);
  if (bonus === "freeze") cut.classList.add("rc-freeze", "boom");
  const waitStop = (ms, onTap) => waitForReel(owner, ms, cut, onTap);
  cut.style.pointerEvents = "auto";
  cut.addEventListener("click", event => event.stopPropagation());
  layers.fx.append(cut);
  if (mode === "post") {
    machine.classList.add("lever-pull");
    setTimeout(() => machine.classList.remove("lever-pull"), 380);
  }
  strips3.forEach((strip, i) => {
    if (alreadyStopped) strip.style.transform = `translateY(${bty(STRIPS[i], line[i])}px)`;
    else strip.classList.add("spinning");
  });
  let stopMirroring, stopCelebration, restoreBgm;
  try {
    stopMirroring = mirrorBonusReels(strips3);
    const stop = (i) => {
      const st = strips3[i];
      st.classList.remove("spinning");
      st.style.transform = `translateY(${bty(STRIPS[i], line[i])}px)`;
      st.classList.add("land");
      SE.slotStop(i);
    };
    if (!alreadyStopped) {
      if (!await waitStop(650)) return;
      stop(0);
      if (!await waitStop(420)) return;
      stop(1);
      aim.textContent = diagonal ? "斜めテンパイ……" : "赤7・赤7……";
      board.classList.add("reach");
      SE.slotReach();
      const firstBeat = performance.now();
      SE.heartbeat();
      if (!await waitStop(750)) return;
      if (performance.now() - firstBeat >= 350) SE.heartbeat();
      if (!await waitStop(750)) return;
      // 右はBIG・REGで同じ位置から減速し、最後の1コマで分岐する。
      board.classList.add("braking");
      const r3 = strips3[2];
      const right = STRIPS[2];
      r3.classList.remove("spinning");
      r3.style.transition = "none";
      r3.style.transform = `translateY(${bty(right, bonusLine(true)[2] + 4)}px)`;
      void r3.offsetWidth;
      // 終端ぎりぎりまで右の答えを読ませない。軽減時は中間位置を止め絵にする。
      const still = document.body.classList.contains("reduce-shake") || matchMedia("(prefers-reduced-motion: reduce)").matches;
      if (!still) {
        r3.style.transition = "transform .83s cubic-bezier(.28,.37,.65,.8)";
        r3.style.transform = `translateY(${bty(right, bonusLine(true)[2] + 1.5)}px)`;
        if (!await waitStop(830)) return;
        r3.style.transition = "transform .42s cubic-bezier(.22,.35,.3,1)";
      } else if (!await waitStop(390)) return;
      r3.style.transform = `translateY(${bty(right, line[2])}px)`;
      const landed = await waitStop(still ? 40 : 450, () => {
        r3.style.transition = "none";
        r3.style.transform = `translateY(${bty(right, line[2])}px)`;
      });
      if (!landed) return;
      SE.slotStop(2);
    }
    board.classList.remove("reach", "braking");
    cut.dataset.bonus = bonus;
    if (portrait) {
      // 斜めなら左上・中段・右下、通常なら中段だけに着地の光を当てる。
      strips3.forEach((strip, i) => {
        strip.children[STRIPS[i].length + line[i] + (diagonal ? i - 1 : 0)].classList.add("is-winning");
      });
      stopCelebration = startCelebration(cut, bonus);
    }
    if (portrait) label.insertAdjacentHTML("beforeend", bonusEmblem(bonus));
    board.classList.add("done", bonus);
    aim.textContent = diagonal ? "斜め7揃い！！" : isBig ? "赤7・赤7・赤7！！" : "赤7・赤7・BAR";
    labelText.textContent = bonus === "freeze" ? "FREEZE BONUS" : isBig ? "BIG BONUS" : "REGULAR BONUS";
    if (bonus !== "freeze" && config.seVolume > 0) restoreBgm = silenceBgm();
    SE.slotFinale(bonus);
    if (state === owner) {
      if (alive()) setStops(line);
      if (!result.sample) owner.reel.shown = line;
      const portraitReel = portrait && cut.closest('#stage[data-portrait-scene="reel"]');
      if (bonus === "freeze") {
        board.append(el("div.rc-zone.rc-freeze-sub", { text: "ロングフリーズ！" }));
      } else if (result.zone) {
        const text = `${ZONE_NAME}！`;
        if (portraitReel) board.append(el("div.rc-zone", { text }));
        else bubble(text, 2600);
      }
      // 揃った時点の実増加を使う。精算済みの保留を再生しても applyReward は二重に加算しない。
      if (!result.sample && portraitReel && result.expMode) {
        applyReward(result);
        if (result.xp > 0) board.append(bonusExpBadge(result.xp, isBig));
      }
    }
    if (!await waitForReel(owner, { big: 2400, reg: 2150, freeze: 3100 }[bonus])) return;
    cut.classList.add("out");
    await waitForReel(owner, 250);
  } finally {
    stopMirroring?.();
    stopCelebration?.();
    SE.stopSlotMusic();
    restoreBgm?.();
    cut.remove();
  }
}
// 逆回転は同じ位置から再開する。各リールの始動と途中の停止をずらし、最後は7の位置まで巻き戻す。
const REVERSE_TIMINGS = [
  { delay: 0, duration: 2080, steps: [[0, 0], [.18, .07], [.31, .07], [.52, .43], [.68, .53], [.84, .92], [1, 1]] },
  { delay: 200, duration: 2200, steps: [[0, 0], [.2, .2], [.37, .28], [.49, .28], [.72, .72], [.88, .92], [1, 1]] },
  { delay: 380, duration: 2120, steps: [[0, 0], [.16, .04], [.35, .3], [.55, .5], [.67, .5], [.85, .87], [1, 1]] },
];

async function reverseReels(reels, positions, line) {
  const animations = [];
  try {
    if (document.body.classList.contains("reduce-shake") || matchMedia("(prefers-reduced-motion: reduce)").matches) {
      await sleep(650);
      return;
    }
    for (const [i, strip] of reels.entries()) {
      const { delay, duration, steps } = REVERSE_TIMINGS[i];
      const from = positions[i], stop = tyFor(line[i]);
      const loop = CELL * LEN;
      const turns = Math.max(0, Math.ceil((stop - from + 6 * CELL) / loop));
      const distance = stop - turns * loop - from;
      animations.push(strip.animate(steps.map(([offset, progress]) => ({
        offset, transform: `translateY(${from + distance * progress}px)`,
      })), { delay, duration, fill: "both" }));
    }
    await Promise.all(animations.map((animation) => animation.finished));
  } finally {
    reels.forEach((strip, i) => setStop(strip, line[i]));
    animations.forEach((animation) => animation.cancel());
  }
}

async function presentReverse(r, owner, reels) {
  const host = widget;
  const line = bonusLine(true);
  await sleep(460);
  if (state !== owner) return;
  const positions = reels.map((strip) => new DOMMatrixReadOnly(getComputedStyle(strip).transform).m42);
  reels.forEach((strip, i) => {
    strip.classList.remove("spinning");
    strip.style.transform = `translateY(${positions[i]}px)`;
  });
  host.classList.add("reels-locked");
  bubble("", 0);
  SE.pugo();
  try {
    await sleep(1200);
    if (state !== owner) return;
    host.classList.replace("reels-locked", "reverse-spin");
    SE.heartbeat();
    await reverseReels(reels, positions, line);
    if (state !== owner) return;
    if (!r.sample) state.reel.shown = line;
    host.classList.remove("reverse-spin");
    lampOn(r);
    bubble("ポワッ！", 0, "powa");
    await sleep(POWA_MS);
    if (state === owner) await new Promise((done) => settleBonus({ result: r, owner, done, mode: "landed" }, false));
  } finally {
    host.classList.remove("reels-locked", "reverse-spin");
    if (state === owner) lampOff();
  }
}

// ロングフリーズだけはコマ送りの途中で電源が落ちる。逆回転プレミアとは別の映像を挟む。
async function presentFreeze(r, owner, reels) {
  const host = widget;
  if (!await waitForReel(owner, 730)) return;
  const restoreBgm = silenceBgm();
  try {
    await freezeFilm(host, owner, reels);
    if (state !== owner) return;
    const line = bonusLine(true);
    setStops(line);
    if (!r.sample) owner.reel.shown = line;
    await alignBonus(true, line, r, "landed", "rainbow", null, false);
  } finally {
    restoreBgm();
    if (state === owner && !r.sample) {
      bubble("フリーズ！ すごいの引いたね！", 3000);
      announce(r);
    }
  }
}

async function freezeFilm(host, owner, reels) {
  warmFlight();
  const cut = el("div.reel-cutin.freeze");
  let stopFlight;
  try {
    // 同じ周期のCSS回転をそのまま止めると3本の境界が揃う。割り切れない位置で噛ませる。
    const jam = [0.46, 6.19, 14.72];
    reels.forEach((strip, i) => setStop(strip, jam[i]));
    bubble("", 0);
    host.classList.add("reels-locked", "power-loss");
    SE.slotPowerLoss();
    if (!await waitForReel(owner, 1750)) return;
    layers.fx.append(cut);
    if (!await waitForReel(owner, 740)) return;
    const boot = el("div.rc-freeze-text", [
      el("div.rc-boot-icon", { html: SYM.pakki() }),
      el("b", { text: "EN:CODE" }), el("span", { text: "ココタンスロット 起動中" }),
      el("div.rc-boot-bar"),
    ]);
    cut.append(boot);
    SE.slotBoot();
    if (!await waitForReel(owner, 1500)) return;
    const movie = el("canvas.rc-flight", { role: "img", "aria-label": "夜の街から星空へ飛び出すココタンと赤7揃い" });
    cut.replaceChildren(movie);
    SE.slotFlight();
    stopFlight = startFlight(movie);
    await waitForReel(owner, 3200);
  } finally {
    stopFlight?.();
    cut.remove();
    host.classList.remove("reels-locked", "power-loss");
    SE.stopSlotMusic();
  }
}

// 旧成長の報酬カード。停止を経ずに結果を表示する場合も、ここで報酬を精算する。
function announce(r) {
  applyReward(r);
  if (!(r.got > 0) || r.quiet || !r.target) return;
  const fx = r.starTo ? DB.statusTexts?.statTierFx?.[r.target]?.[r.starTo - 1] : "";
  gainCard({
    kind: "stat", source: "slot", stat: r.target, points: r.starTo ? 0 : r.got, badge: { technique: "技", sense: "感", guts: "根", charm: "魅", insight: "察" }[r.target],
    top: "SLOT BONUS", main: STAT_JA[r.target], evolution: r.starTo ? `${r.starTo}段に上がった` : "",
    fx,
  });
}

// ================================================================ ココタンスロットノート

const rateText = (spins, hits) => hits > 0 && spins > 0 ? `1/${(spins / hits).toFixed(1)}` : "—";

function counterSummary(stats) {
  const { spins = 0, big = 0, reg = 0, bell = 0, cherry = 0, replay = 0, freeze = 0, history = [] } = stats;
  const partial = !!stats.partial || (stats.period != null && !stats.history) || (spins > 0 && stats.maxGap == null);
  const current = stats.current ?? (partial ? null : 0);
  const maxGap = partial ? null : stats.maxGap || 0;
  const rows = [
    ["BIG", big], ["REG", reg],
    [partial ? "BB＋RB" : "ボーナス合算", big + reg + (partial ? 0 : freeze)],
    ["チェリー", partial ? null : cherry], ["ベル", bell], ["リプレイ", partial ? null : replay],
  ].map(([label, count]) => [label, count, rateText(spins, count)]);
  return { spins, big, reg, freeze, rows, current, maxGap, history, partial, lastAction: stats.lastAction };
}

/** ノートの数字（表示用・純粋関数）。BIGはプレミアとチェリー重複BIGを含む */
export function noteSummary(reel) {
  const n = reel?.note || {};
  const period = Number.isInteger(reel?.settingDraws) ? reel.settingDraws : 0;
  const periods = Object.entries(n.periods || {}).map(([key, stats]) => ({
    ...stats, period: Number(key),
  })).sort((a, b) => b.period - a.period);
  return {
    ...counterSummary({
      ...n, spins: reel?.count || 0, big: reelBigCount(n), reg: (n.reg || 0) + (n.overlapReg || 0),
      current: reel?.bonusGap || 0,
    }),
    gallery: n.gallery || {},
    freezeLog: n.freezeLog || [],
    period,
    periodStats: {
      current: periods.find((stats) => stats.period === period) || null,
      past: periods.filter((stats) => stats.period !== period),
    },
    settingChanges: n.settingChanges || 0,
    lastHint: reelHintText(n.lastHint) || "",
    ...(() => { const h = splitHints(reel); return { currentHints: h.current, pastHints: h.past }; })(),
    settingSince: reel?.settingSince || null,
  };
}

// 遊び方カード（#639 オーナー「店にあるスロットのラミネートくらい文字を減らして」）。
// 短い見出し＋ひとこと＋絵。確率の数字は出さない（#634）。
// art: "lamp"=光ったココタン／図柄の配列=リールの図柄／"cue"=青緑赤の色見本
const LEGACY_REWARD_GUIDE = { head: "ハズレでも", body: "能力は少し伸びる 天井で必ず当たる" };
const EXP_REWARD_GUIDE = { head: "レベルで変わる上乗せ", body: "チェリー・ベル・ボーナスで経験値を獲得 ハズレ・リプレイはなし" };
export const GUIDE = [
  { head: "ポワッと光ったら当たり", body: "黒い炭がオレンジに変わればボーナス！", art: "lamp" },
  { head: "BIG", body: "7・7・7", art: ["seven", "seven", "seven"] },
  { head: "REG", body: "7・7・BAR", art: ["seven", "seven", "bar"] },
  { head: "次ゲーム予告", body: "色文字が出たら 次のゲームの当たりに期待！", art: "cue" },
  LEGACY_REWARD_GUIDE,
  { head: "もう1回転", body: "水滴が3つ揃うと再遊技 体力はそのまま 1行動で合計4回転まで", art: ["replay", "replay", "replay"] },
  { head: "左下のチェリー", body: "左だけに止まるとチャンス 少し待って光ればボーナスも！", art: ["cherry"] },
  { head: "記録の見方", body: "1Gは1回転 ハマりは前の当たりからの回転数 棒を押すと詳細へ" },
  { head: ZONE_NAME, body: `BIGやフリーズのあとは${JUG_REN.games}回転、当たりやすくなるよ！ 残りは「記録」で確認` },
  { head: "設定1〜6", body: "大きいほど当たりやすい（必ず当たるわけではない）" },
  { head: "設定が変わる", body: "前回の抽選から7日／章が変わると選び直し 同じ設定や低い設定もある" },
  { head: "ガックン", body: "リールがガクッ＝章の始まり・設定変更後・ロード後の合図" },
  { head: "設定のヒント", body: "奇数・偶数のヒントは本当 次の当たりは確定ではない" },
];
/** 現在の成長モードに合わせたノートの遊び方。 */
export function guideTiles() {
  if (!growthEnabled()) return GUIDE;
  const level = state?.growth?.level || 1;
  const base = role => slotExpForLevel(role, level);
  return GUIDE.flatMap(g => g !== LEGACY_REWARD_GUIDE ? [g] : [
    EXP_REWARD_GUIDE,
    { head: `Lv.${level} の基本EXP`, body: `チェリー +${base("cherry")} ／ ベル +${base("bell")}` },
    { head: `Lv.${level} のボーナス`, body: `REG +${base("reg")} ／ BIG +${base("big")} ／ フリーズ +${base("freeze")}` },
    { head: "実際の上乗せ", body: "重複時はボーナス分のみ 勘や上限を反映した分は「記録」で確認" },
  ]);
}
const DETAIL_GUIDE = [
  { head: "先ポワと後ポワ", body: "レバーと同時に光る先ポワ 止まってから光る後ポワがあるよ" },
  { head: "揃え直し", body: "光ったあとのもうひと回転は精算用 新しい抽選ではないよ" },
  { head: "天井の気配", body: "長く光らなくても 必ず当たる天井があるよ 近づくとココタンがそわそわ" },
  { head: "ヒントの読み方", body: "「いち さん ご」は奇数 「に よん ろく」は偶数 元気なだけでは高設定とは限らないよ" },
];
const CUE_JA = { blue: "青", green: "緑", red: "赤" };

/** ラミネートの遊技説明のようなカード */
function guideCard(tiles = guideTiles()) {
  const art = (g) => {
    if (g.art === "lamp") return el("span.rn-art.lamp", lampFaces());
    if (g.art === "cue") return el("span.rn-art.cue", CUE_ORDER.map((c) => el(`i.cue-chip.cue-${c}`, { text: CUE_JA[c] })));
    if (Array.isArray(g.art)) return el("span.rn-art.syms", g.art.map((id) => el("span.rn-sym", { html: SYM[id]() })));
    return null;
  };
  return el("div.rn-card", { dataset: { test: "reel-guide-card" } }, tiles.map((g) => el(`div.rn-tile${g.art ? ".has-art" : ""}`, [
    el("b.rn-tile-head", { text: g.head }), art(g), el("span.rn-tile-body", { text: g.body }),
  ])));
}

// ボーナス回数は実機風の7セグ表示。記録が3桁以上でも桁を落とさない。
function noteDigits(count) {
  const digits = ["abcdef", "bc", "abdeg", "abcdg", "bcfg", "acdfg", "acdefg", "abc", "abcdefg", "abcdfg"];
  const segments = ["M5 3H23", "M25 5V23", "M25 27V45", "M5 47H23", "M3 27V45", "M3 5V23", "M5 25H23"];
  const value = String(count).padStart(2, "0");
  const art = Array.from(value, (digit, i) => segments.map((path, j) =>
    `<path transform="translate(${i * 36})" opacity="${digits[digit]?.includes("abcdefg"[j]) ? 1 : .105}" d="${path}"/>`
  ).join("")).join("");
  return el("span.rn-digits", { role: "img", "aria-label": `${count}回`,
    html: `<svg viewBox="0 0 ${value.length * 36 - 8} 50" stroke="currentColor" stroke-width="5" focusable="false">${art}</svg>` });
}

function noteDay(record) {
  const day = displayDay(record);
  return Number.isInteger(record.chapter) && Number.isInteger(day) ? `第${record.chapter}章 DAY${day}` : "—";
}
const periodDate = since => since ? `${noteDay(since)}から` : "";

function noteRecords(summary, zoneLeft, detail, play) {
  const { current, past } = summary.periodStats;
  const controls = el("div.rn-controls");
  const records = el("div.rn-records");
  const album = albumButton(summary.gallery, detail, noteDay, play);
  // 期間集計のない旧セーブでも、最初に残っている記録を見せる。
  let scope = !current && !past.length && summary.spins ? "total" : "current";
  let index = 0;
  const tabs = el("div.rn-scope", { role: "group", "aria-label": "台データの期間" },
    Object.entries({ current: "今回", past: "過去", total: "累計" }).map(([key, text]) =>
      el("button", { type: "button", text, dataset: { scope: key }, onclick: () => {
        scope = key;
        render();
      } })));
  const period = el("div.rn-period", { "aria-live": "polite" });
  const older = el("button", { type: "button", text: "‹ 古い", onclick: () => { index++; render(); } });
  const newer = el("button", { type: "button", text: "新しい ›", onclick: () => { index--; render(); } });
  const label = el("span");
  const render = () => {
    for (const tab of tabs.children) tab.setAttribute("aria-pressed", String(tab.dataset.scope === scope));
    const previous = scope === "past";
    const stats = previous ? past[index] : current;
    if (previous && !stats) {
      period.textContent = "リセットすると ここに前の台データが残るよ";
      records.replaceChildren(album);
      return;
    }
    if (previous) {
      older.disabled = index === past.length - 1;
      newer.disabled = index === 0;
      label.textContent = `${summary.period - stats.period}回前　${periodDate(stats.since)}`;
      if (!period.contains(label)) period.replaceChildren(older, label, newer);
    } else {
      period.textContent = scope === "total" ? "リセット前も含む全期間"
        : periodDate(summary.settingSince) || "最初の回転から";
    }
    const data = scope === "total" ? summary : counterSummary(stats || {});
    records.replaceChildren(noteCounter(data, previous, previous ? 0 : zoneLeft, album, detail, play));
  };
  controls.append(tabs, period);
  render();
  return el("div", [controls, records]);
}

function noteCounter(s, previous, zoneLeft, album, detail, play) {
  const peak = Math.max(4, ...s.history.map(h => h.games || 0));
  const view = (h, i) => e => {
    const host = e.currentTarget.closest(".rn-cols");
    for (const button of host.querySelectorAll("[data-hit]")) {
      button.setAttribute("aria-pressed", String(Number(button.dataset.hit) === i));
    }
    detail("当たり履歴", historyDetail(h, STRIPS, noteDay(h), play), e.currentTarget);
  };
  const chart = s.history.length ? el("div.rn-chart", s.history.map((h, i) =>
    el(`div.k-${h.kind.toLowerCase()}`, [
      el("button", {
        type: "button", dataset: { hit: i }, onclick: view(h, i),
        "aria-label": `${i + 1}件目 ${h.kind} ${h.games}Gの詳細`,
      }, [
        el("b", { text: h.games ?? "—" }),
        el("i", { style: { "--bar": `${100 * (h.games || 0) / peak}%` } }),
        el("strong", { text: h.kind[0] }),
      ]),
    ])
  )) : null;
  const history = s.history.length
    ? el("ol.rn-history", s.history.map((h, i) => el(`li.k-${h.kind.toLowerCase()}`, [
      el("button", { type: "button", dataset: { hit: i }, onclick: view(h, i) }, [
        el("b", [h.kind === "PREMIUM" ? "プレミア" : h.kind,
          h.chain > 1 ? el("span.rn-ren", { text: `×${h.chain}`, title: `${h.chain}連` }) : null]),
        el("span", h.games == null ? "—" : `${h.games}G`),
        el("small", noteDay(h)),
        el("span", { "aria-hidden": "true", text: "›" }),
      ]),
    ])))
    : el("p.rn-empty", s.partial ? "保存された履歴はありません" : previous ? "この期間は当たりなし" : "まだ当たりはないよ 光るのを待とう！");
  return el("div.rn-cols", [
    el("section.rn-counter", [
      lastAction(s, zoneLeft, previous),
      el("div.rn-scores", s.rows.slice(0, 3).map(([label, count, rate]) =>
        el("div", [el("b", label), noteDigits(count), el("span", rate)]))),
      el("div.rn-games", [["総回転", s.spins], [previous ? "最終ハマり" : "現在のハマり", s.current], ["最大ハマり", s.maxGap]].map(([label, count]) =>
        el("span", [label, el("b", count == null ? "—" : `${count}G`)]))),
      chart ? el("div.rn-chart-head", ["当たりまでのG数", el("span", "新 → 旧　タップで詳細")]) : null,
      chart,
      s.partial ? el("p.rn-caption", "旧版の未記録は「—」 履歴は記録のある分のみ") : null,
      !s.partial && s.freeze ? el("p.rn-caption", `合算にはフリーズ${s.freeze}回を含む`) : null,
    ]),
    el("div.rn-ledger", [el("b", "C.STATION"), album]),
    el("section", [el("h3", "当たり履歴　新しい順"), history]),
    el("section", [el("h3", "小役・リプレイ"),
      el("table.rn-table", s.rows.slice(3).map(([label, count, rate], i) =>
        el("tr", [el("th", [el(`i.sym.sym-${["cherry", "bell", "replay"][i]}`), label]),
          el("td", count == null ? "—" : `${count}回`), el("td", rate)])))]),
  ]);
}

// 通常時の理論値。実績と同じくプレミアはBB、チェリー重複は当選した側で数える。
function settingTable(current) {
  const row = (label, spins, { big, reg, bell }) => el("tr", [
    el("th", { text: label, scope: "row" }),
    ...[big, reg, big + reg, bell].map(weight => el("td", { text: rateText(spins, weight) })),
  ]);
  return el("table.rn-odds", { "aria-label": "通常時の理論値" }, [
    el("thead", [el("tr", ["設定", "BB", "RB", "BB＋RB", "ベル"].map(text => el("th", { text, scope: "col" })))]),
    el("tbody", Object.entries(SETTINGS).map(([setting, cfg]) => row(setting, TOTAL_WEIGHT, cfg))),
    current ? el("tfoot", [row("今回", current.spins, current)]) : null,
  ]);
}

function noteHints(s) {
  // 分類は聞いた一言の種類だけで決める。内部設定は表示に渡さない。
  const marks = {
    odd: "確定　奇数", even: "確定　偶数", ge2: "確定　2以上", ge4: "確定　4以上", six: "確定　6",
    low: "傾向　低め", high: "傾向　高め", neutral: "雑談",
  };
  const hints = list => el("ul.rn-hints", list.map(h => {
    const kind = SETTING_HINTS.find(item => item.lines.includes(h.text))?.id;
    return el("li", [
      el("div.rn-line", [
        el("b", { text: marks[kind] ?? "—", dataset: { hint: kind ?? "unknown" } }),
        el("span", noteDay(h)),
      ]), `「${h.text}」`,
    ]);
  }));
  return el("section.rn-setting-box", [
    el("h3.rn-hint-head", { text: s.settingSince ? `今の設定のヒント（${periodDate(s.settingSince)}）` : "今の設定のヒント" }),
    s.currentHints.length ? hints(s.currentHints)
      : el("p.rn-empty", { text: "まだないよ 設定が変わったときや ボーナスのあとに出ることがあるよ" }),
    el("h3", { text: "通常時の理論値" }),
    el("p.rn-setting", { text: "高設定ほどREG（RB）がBIG（BB）に近づき 設定6で同率 少ない回転では偏るよ" }),
    settingTable(s.periodStats.current),
    s.periodStats.current ? el("p.rn-setting", { text: `「今回」は今の設定で回した${s.periodStats.current.spins}Gの実績だよ` }) : null,
    el("p.rn-setting", { text: "重複当選はBBかRBに プレミアの出目はBBに含みます フリーズは記録の合算のみ 天井やBIG直後は確率が変わります" }),
    s.pastHints.length ? el("details.rn-past", [
      el("summary", "過去のヒントを見る"), hints(s.pastHints),
    ]) : null,
    el("h3", { text: "演出の見方" }), guideCard(DETAIL_GUIDE),
    el("h3", { text: "設定のしくみ" }),
    el("p.rn-setting", { text: `設定は秘密 ${s.settingChanges ? `これまでに${s.settingChanges}回選び直したよ ` : ""}前回の抽選から${SETTING_DAYS}日たつか 章が変わると選び直すよ 同じ設定でも台データはリセット 「記録」で過去と累計を見られるよ` }),
    el("p.rn-setting", { text: `基本の配分　${Object.entries(SETTINGS).map(([id, setting]) => `設定${id} ${setting.weight}%`).join(" ／ ")} 高設定ほどベルとボーナスが出やすい` }),
    el("p.rn-setting", { text: `リールが止まる特別演出「フリーズ」は1セーブにつき${FREEZE_CONTROL.maxPerSave}回まで 持ち物を引き継ぐ周回では 回数も引き継ぐ` }),
  ]);
}

export function openNote() {
  if (!state?.reel?.installed) return Promise.resolve();
  const owner = state, summary = noteSummary(owner.reel);
  SE.click?.();
  return new Promise((resolve) => {
    const stack = [];
    let closed = false;
    const close = () => {
      if (closed) return;
      closed = true;
      unsubscribe();
      window.removeEventListener("keydown", onKey);
      if (box.parentElement === layers.modal) {
        box.remove();
        if (!layers.modal.childElementCount) layers.modal.classList.remove("show");
      }
      resolve();
    };
    const onKey = e => {
      if (!box.isConnected) return;
      if (e.key === "Tab") {
        const first = panel.querySelector(".rn-close");
        if (e.target === (e.shiftKey ? first : next)) {
          e.preventDefault();
          (e.shiftKey ? next : first).focus();
        }
        return;
      }
      if (e.key !== "Escape" || e.repeat) return;
      e.preventDefault();
      if (stack.length) return back();
      SE.cancel?.();
      close();
    };
    const review = el("button.rn-review", { type: "button", text: "ココタンの説明をもう一度", dataset: { test: "reel-note-review" },
      onclick: async () => {
        SE.click?.();
        const top = panel.scrollTop;
        const read = await showIntro({ review: true });
        if (!read || state !== owner || layers.modal.childElementCount) return close();
        mount(review, top);
      } });
    // 保存データを作り直さず、元の紙面・スクロール・押した札をまとめて復帰させる。
    const play = async (id, trigger) => {
      if (!box.isConnected || !summary.gallery[id]?.count) return;
      const top = panel.scrollTop;
      box.remove();
      if (!layers.modal.childElementCount) layers.modal.classList.remove("show");
      try {
        await previewEffect(id);
      } finally {
        if (!closed && state === owner && !layers.modal.childElementCount) mount(trigger, top);
        else close();
      }
    };
    const detail = (title, body, trigger) => {
      stack.push({ node: content.firstElementChild, top: panel.scrollTop, trigger });
      const button = el("button.rn-back", { type: "button", text: "‹ 戻る", onclick: back });
      content.replaceChildren(el("div.rn-detail", [
        el("div.rn-detail-head", [button, el("b", title)]), body,
      ]));
      next.textContent = stack.length > 1 ? "図鑑に戻る" : "記録に戻る";
      panel.scrollTop = 0;
      button.focus({ preventScroll: true });
      SE.click?.();
    };
    const back = () => {
      const { node, top, trigger } = stack.pop();
      content.replaceChildren(node);
      next.textContent = stack.length ? "記録に戻る" : `${labels[page + 1]}へ　›`;
      panel.scrollTop = top;
      trigger.focus({ preventScroll: true });
      SE.cancel?.();
    };
    const pages = [noteRecords(summary, owner.reel.zoneLeft, detail, play), el("div.rn-guide", [review, guideCard()]), noteHints(summary)];
    const labels = ["記録", "遊び方", "設定・ヒント"];
    const nav = el("nav.rn-nav", { "aria-label": "スロノート" }, labels.map((text, i) =>
      el("button", { type: "button", text, onclick: () => show(i) })));
    const next = el("button.ri-next", { type: "button" });
    const content = el("div.rn-content");
    const panel = el("div.rn-panel", [
      el("header.rn-head", [
        el("div.rn-title", [el("span", { text: "COCOTAN SLOT" }), el("b", { text: "スロノート" })]),
        el("button.rn-close", { type: "button", text: "閉じる", "aria-label": "スロットノートを閉じる", dataset: { test: "reel-note-close" },
          onclick: () => { SE.cancel?.(); close(); } }),
        nav,
      ]),
      content, next,
    ]);
    const box = el("div.reel-intro.reel-note", {
      role: "dialog", "aria-modal": "true", "aria-label": "ココタンスロットノート", dataset: { test: "reel-note" },
    }, [panel]);
    const unsubscribe = on("hud", () => { if (state !== owner) close(); });
    let page = 0;
    const show = i => {
      stack.length = 0;
      page = i;
      [...nav.children].forEach((btn, index) => btn.setAttribute("aria-pressed", String(index === page)));
      content.replaceChildren(pages[page]);
      next.textContent = labels[page + 1] ? `${labels[page + 1]}へ　›` : "閉じる";
      panel.scrollTop = 0;
      if (box.isConnected) {
        SE.click?.();
        nav.children[page].focus({ preventScroll: true });
      }
    };
    const mount = (focus, top = 0) => {
      layers.modal.replaceChildren(box);
      layers.modal.classList.add("show");
      panel.scrollTop = top;
      focus.focus({ preventScroll: true });
    };
    show(0);
    mount(nav.children[0]);
    window.addEventListener("keydown", onKey);
    // 従来の本文タップでのページ送りも残す。見出しの札と説明の再生は独立。
    box.onclick = e => {
      if (e.target !== next && (stack.length || e.target.closest(".rn-head, button, details, .rn-controls, .rn-history, .rn-chart"))) return;
      if (stack.length) return back();
      if (page + 1 < pages.length) show(page + 1);
      else close();
    };
  });
}

// 受付の初回説明とノートの読み返しで、同じ絵と図柄を使う。見本は抽選・筐体の状態を持たない。
function introIllustration(bonus, expMode) {
  const symbol = id => el("span.ri-icon", { html: SYM[id]() });
  if (!bonus) {
    const step = (icon, label) => el("div.ri-step", [icon, el("b", label)]);
    return el("div.ri-flow", [
      step(el("span.ri-heart", { "aria-hidden": "true", text: "♥" }), "体力を使う"),
      step(el("div.ri-roll", ["bell", "cherry", "replay"].map(symbol)), "自動で回転"),
      step(el("strong", expMode ? "経験値" : "能力"), "当たると獲得"),
    ]);
  }
  return el("div.ri-examples", GUIDE.filter(g => g.head === "BIG" || g.head === "REG").map(g =>
    el("div.ri-example", { role: "img", "aria-label": g.head + " " + g.body }, [
      el("b", expMode ? g.head + (g.head === "BIG" ? "（大）" : "（小）") : g.head), el("div.ri-roll", g.art.map(symbol)),
    ])));
}
let installation = null;
/** 会場で導入し、説明直後に最初の一回を体験する。再訪・再開では増やさない。 */
export function installReel() {
  const owner = state;
  if (installation?.owner === owner) return installation.task;
  const run = { owner };
  installation = run;
  run.task = (async () => {
    const reel = owner.reel;
    // 導入済み旧セーブから体験を推測しない。新規導入の途中だけ再開する。
    if (!reel.installed && !reel.introDone && !reel.count && !reel.pending.length) {
      owner.flags._pakki_first_spin_pending = true;
    }
    if (!reel.installed || !owner.flags.pakki_app_installed) {
      reel.installed = true;
      owner.flags.pakki_app_installed = true;
      save();
    }
    if (!reel.introDone && !await showIntro()) return;
    if (state !== owner || !owner.flags._pakki_first_spin_pending) return;
    delete owner.flags._pakki_first_spin_pending;
    // 既に行動の回転がある場合はそれを見せ、体験分を追加抽選しない。
    if (!reel.count && !reel.pending.length) commitSpinSeries();
    await presentNow({ label: "はじめてのスロット" });
  })().finally(() => {
    if (installation === run) installation = null;
  });
  return run.task;
}

function showIntro({ review = false } = {}) {
  const owner = state;
  return new Promise((resolve) => {
    let i = 0, closed = false;
    const previousFocus = document.activeElement;
    const expMode = growthEnabled();
    const steps = el("span.ri-pages");
    const title = el("h2.ri-title");
    const text = el("div.ri-text", { "aria-live": "polite" });
    const diagram = el("div.ri-diagram");
    const tip = el("div.ri-tip");
    const next = el("button.ri-next", {
      type: "button", dataset: { test: "reel-intro-next" },
    });
    const panel = el("div.ri-panel", [
      el("div.ri-top", [el("b", "POWATTO COCOTAN"), steps]),
      el("div.ri-hero", [
        el("div.ri-logo", [el("span", "ポワッと"), el("span", "ココタン")]),
        el("div.ri-mascot", { "aria-hidden": "true" }),
        el("div.ri-lamp", { "aria-hidden": "true" }, [
          el("span.rw-wings"), el("span.rw-halo"), el("span.rw-powa"), el("div.ri-lamp-face", lampFaces()), el("b.ri-powa", "ポワッ！"),
        ]),
      ]),
      el("div.ri-paper", [title, text, diagram, tip]),
      next,
    ]);
    const box = el("div.reel-intro", {
      role: "dialog", "aria-modal": "true", "aria-label": "ポワッとココタンの説明", dataset: { test: "reel-intro" },
    }, [panel]);
    const close = (read) => {
      if (closed) return;
      closed = true;
      unsubscribe();
      if (box.parentElement === layers.modal) {
        box.remove();
        if (!layers.modal.childElementCount) layers.modal.classList.remove("show");
      }
      if (read && !review) {
        owner.reel.introDone = true;
        owner.reel.settingGuideDone = true;
        save({ quiet: true });
      }
      // LOADで捨てた画面や、閉じる直前に別の画面に移った場合はフォーカスを戻さない。
      if (state === owner && !layers.modal.childElementCount && previousFocus?.isConnected) {
        previousFocus.focus?.({ preventScroll: true });
      }
      resolve(read);
    };
    const unsubscribe = on("hud", () => { if (state !== owner) close(false); });
    const render = () => {
      const bonus = i === 1;
      panel.classList.toggle("is-bonus", bonus);
      steps.textContent = bonus ? "02 / 02" : "01 / 02";
      title.textContent = bonus ? "ポワッと光ったら当たり！" : "体力を使う自由行動のあとに自動で回転！";
      text.textContent = bonus
        ? "黒い炭がポワッとオレンジに光ったらボーナス！ 点滅しても当たりだよ"
        : review ? "ボクはココタン！ 体力を使って行動したら あとはボクにまかせてね！"
          : "ボクはココタン！ C.STATION公式アプリ『ポワッとココタン』 インストール完了〜！";
      diagram.replaceChildren(introIllustration(bonus, expMode));
      tip.replaceChildren(...(bonus
        ? [expMode ? "ベルが3つ揃うか 左にチェリーで経験値！" : "ハズレでも能力は少し伸びるよ！", "記録はメニューの「スロノート」へ！"]
        : ["追加の体力は不要 止めるのもボクにおまかせ！"]).map(line => el("div", line)));
      const trial = owner.flags._pakki_first_spin_pending && !owner.reel.count && !owner.reel.pending.length;
      next.textContent = !bonus ? "次へ" : review ? "ノートへ戻る" : trial ? "体力を使わずに1回まわす" : "説明を閉じる";
    };
    // 受付会話の最後のタップは pointerup の時点でこの説明を開く。同じタップの互換 mousedown・click が
    // 後から説明に届くと、フォーカスが外れて1ページ目が飛ばされる。この箱の上で押し始めた入力だけを受ける。
    let armed = false;
    box.addEventListener("pointerdown", () => { armed = true; });
    box.addEventListener("mousedown", (event) => { if (!armed) event.preventDefault(); });
    // クリックの入口は1つ。ボタンはブラウザのEnter/Spaceで同じ入口を通る（detail 0 なので印は要らない）。
    box.addEventListener("click", (event) => {
      // マウスのダブルクリックだけ2打目を抑制。タッチでは別々のタップも連続クリックとして数えられる。
      const isTouch = event.pointerType === "touch" || event.sourceCapabilities?.firesTouchEvents === true;
      const stale = event.detail !== 0 && !armed;
      armed = false;
      if (closed || !box.isConnected || stale || (!isTouch && event.detail > 1)) return;
      if (state !== owner) { close(false); return; }
      i += 1;
      if (i < 2) { render(); SE.puka(); return; }
      close(true);
    });
    box.addEventListener("keydown", (event) => {
      if (event.key === "Tab") {
        event.preventDefault(); // ダイアログ中の操作先は1つ。背面の選択肢に移らない。
        next.focus({ preventScroll: true });
      }
      if (!["Tab", "Enter", " "].includes(event.key)) return;
      event.stopPropagation();
      if (event.repeat) event.preventDefault();
    });
    box.addEventListener("keyup", (event) => { if (event.key === "Enter" || event.key === " ") event.stopPropagation(); });
    render();
    layers.modal.replaceChildren(box);
    layers.modal.classList.add("show");
    next.focus({ preventScroll: true });
    SE.phone();
  });
}

// 図鑑の見本は本物の描画だけを借りる。保留・抽選・示唆・既読・セーブには触れない。
export async function previewEffect(id) {
  const owner = state;
  if (!owner || busy || ![...PREMIUM_LAMP_PATTERNS, ...PREMIUM_REEL_PATTERNS, "centerCherry", "triple", "freeze"].includes(id)) return;
  const role = id === "freeze" ? "freeze" : ["centerCherry", "triple"].includes(id) ? "rare" : "big";
  const stops = id === "triple" ? [...PAKKI_STOPS] : id === "centerCherry" ? [MIDDLE_CHERRY_STOP, 4, 5] : [LEFT_BAR_AIM_STOP, 3, 12];
  const sample = { n: -1, sample: true, role, stops, variant: "after", premium: role !== "big", effect: id, pres: "beat" };
  const previous = widget;
  const host = el("div.reel-night.show", [el("div.rn-label", "演出図鑑　見本再生")]);
  host.style.pointerEvents = "auto";
  host.addEventListener("click", event => event.stopPropagation());
  widget = buildWidget();
  host.append(widget);
  layers.fx.append(host);
  busy = true;
  try {
    setStops([LEFT_BAR_AIM_STOP, 1, 2]);
    await presentSpin(sample, false);
  } finally {
    host.remove();
    widget = previous;
    busy = false;
  }
}

/** 演出確認用: 役を偽造して演出だけ再生（カウンタ・報酬は動かさない）。__remake.reel.force("big", "before") */
export function force(role, variant = "after") {
  if (!alive()) return "マップを開いてから呼んでください";
  const r = {
    n: -1, role, overlap: null, premium: role === "rare" || role === "freeze",
    stops: stopsFor(role, mulberry32(Date.now() & 0xffff)),
    variant: PEKA.includes(role) && role !== "freeze" ? (role === "rare" ? "premium" : variant) : "none",
    exp: 0, quiet: true, zone: false, gakkun: false, ceiling: "", target: null, got: 0,
  };
  presentSpin(r, false);
  return role;
}
