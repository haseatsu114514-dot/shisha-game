// tonari フロア営業のルール（ワンオペ・ミックスを一覧から選ぶ形）。時間は刻み（tick）で進み、操作は刻みを使わない。
// 本編の状態・在庫から独立した純粋な関数だけを置く（同じ種と同じ操作なら同じ一晩になる）。
// 画面（tonari-floor-view.js）が実時間で floorTick を呼び、ミックスやケアを選んでいる間は呼ばない（時間停止）。
//
// 卓の流れ: empty →（来店・自動で着席）→ order（注文待ち。約10.5秒で怒って帰る）→ prep（仕込み。同時に2台まで）
//   →（自動で提供）→ enjoy（滞在。炭の調整・客からの頼み・追加ドリンク）→ bill（お会計待ち）→ cool（片付け）→ empty
//   客は気分（フルーティ／スイート／刺激系／リラックス）を言うだけ。並んでいるミックス（手札）から、合う一台を選んで出す。
//   炭は、頼まれなくても自分から調整に行く（炭の残りが少なくなったら）。放っておくと、汎用の客から頼まれる。
//   滞在が終わる時、居心地の良い客は自分からおかわり（トップ替え）を頼むことがある。おかわりも、客が吸いたい気分を言い、並んだミックスから選んで出す。
import {
  FLAVORS, AROMATIC_SPICES, MIXES, WISHES, STAY, GUESTS, UNUSUAL_GUESTS, CALLS, MOODS, mixIdsFor,
  CALL_MISS, byTime, VISITOR_FAVORITES,
} from "./tonari-floor-data.js";
import { floorVenue, floorVenueRules, floorVenueShiftPay, resolveVenueVisitor, TONARI_RULES } from "./floor-venues.js";
import { withApplePay } from "../core/shift-pay.js";
import { CHAT_STAFF, STAFF_CHAT_PERCENT } from "./floor-chats.js";
import { weightedGuest } from "./floor-guest-draw.js";
import { FLOOR_EXTRAS, isExtraVenue } from "./floor-extras.js";

export const FLOOR_TABLE_COUNT = TONARI_RULES.tableCount;
/** 1刻みの実時間（ミリ秒）。画面の時計と検査で同じ値を使う。 */
export const FLOOR_TICK_MS = 500;
export const FLOOR_ENCORE_SECONDS = 5;
const ENCORE_TICKS = FLOOR_ENCORE_SECONDS * 1000 / FLOOR_TICK_MS;

// 既定（tonari）の長さ・係数。実際の営業中は state の店舗定義と章（floorVenueRules。序盤の tonari はゆるめる・#5048）を読む。
const T = TONARI_RULES;
const RATE_GRADE = Object.freeze({ best: "best", good: "good", fair: "fair", none: "off" });
const FEVER = Object.freeze({ cost: 100, max: 300, care: 10, tend: 8, best: 14, good: 7, fair: 4, send: 4,
  // 流れ（◎を続けて出した数）: 2連続めから、◎で溜まるゲージが＋3ずつ増える（＋9まで）。◎以外を出すか、客が帰ると切れる
  streakStep: 3, streakCap: 3 });
const FANS = Object.freeze({ max: 3, good: 2, ok: 1, low: 0, mad: -2, left: -3 });
const DRINK_CHANCE = Object.freeze({ max: 0.7, good: 0.4, ok: 0.1, low: 0, mad: 0 });
const EXTEND_CHANCE = Object.freeze({ max: 0.35, good: 0.1, ok: 0, low: 0, mad: 0 });
// 雨の営業（2026-12-11 オーナー・RNY01・RNY02）: 客は少ないが、雨宿りで長居する客は追加ドリンク（drink 倍・drinkCap まで）とおかわり
// （extend を足す）を頼みやすく、追加ドリンクの上限も drinks 杯多い（客単価が上がる）。湿気で炭が早く弱るので、調整までの間隔が coal 倍に縮む。
// 営業の種類が雨の営業（id "rain"）の時だけ効く（はじめの二回の店番は、雨の日でも雨の営業にしない・pickNight）。
export const FLOOR_RAIN = Object.freeze({ drink: 1.4, drinkCap: 0.9, drinks: 1, extend: 0.25, coal: 0.85 });
/** 雨の営業か（客足・単価・炭の持ちが変わる営業）。 */
export const floorRainNight = (s) => s?.night === "rain";
/** 雨の日の営業か（雨の雑談を出す）。雨の営業のほか、はじめの二回の店番が雨の日に当たった時も。 */
const floorRainy = (s) => !!s?.rainy || floorRainNight(s);
const clamp = (v, lo = 0, hi = 100) => Math.max(lo, Math.min(hi, v));
const venueOf = (s) => (s?.venueOverride ? floorVenue(s.venueOverride) : floorVenue(s?.venue));
const rulesOf = (s) => floorVenueRules(s?.venueOverride || s?.venue, s?.chapter);

function rng(seed) {
  let a = (Number(seed) >>> 0) || 0x9e3779b9;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
/** 営業中の抽選（追加ドリンク・おかわり・シャッフル）。state の rolls を進めて、同じ操作なら同じ結果にする。 */
function roll(s) {
  s.rolls += 1;
  return rng((s.seed ^ Math.imul(s.rolls, 0x9e3779b1)) >>> 0)();
}

// ---- ミックス ----
/** ミックスの名前を、折ってよい切れ目で分けたもの（決まった名前は「｜」で分ける。無ければ材料ごと）。 */
export const mixNameParts = (id) => {
  const mix = MIXES[id];
  if (!mix) return [];
  if (mix.name) return mix.name.split("｜");
  // 1種の物はミックスではない。名前は「本編のフレーバー名＋単」（ダブルアップル単・コットンキャンディ単。TFL47）
  if (mix.flavors.length === 1) { const parts = [...FLAVORS[mix.flavors[0]].fullParts]; parts[parts.length - 1] += "単"; return parts; }
  return mix.flavors.map((f) => FLAVORS[f].label);
};
/** フレーバー1種の物か（ミックスではない。名前がそのまま中身なので、（）は付けない）。 */
export const mixIsSingle = (id) => (MIXES[id]?.flavors.length || 0) === 1;
/** ミックスの名前（材料の名前をつなげる。決まった名前があればそれ）。 */
export const mixName = (id) => mixNameParts(id).join("");
/** ミックスに使ったフレーバーの名前（本編の名前。グラム数は出さない）。 */
export const mixFlavorNames = (id) => (MIXES[id]?.flavors || []).map((f) => FLAVORS[f].full);
/** 同じ名前を、狭い札で折ってよい切れ目ごとに分けた形（フレーバーごとに、語の配列）。 */
export const mixFlavorParts = (id) => (MIXES[id]?.flavors || []).map((f) => [...FLAVORS[f].fullParts]);
/** 名前のあとに、使ったフレーバーを（）で添えた書き方。例: カフェモカ（コーヒー・チョコレート）。1種の物は名前だけ（ダブルアップル単）。 */
export const mixFullName = (id) => (mixIsSingle(id) ? mixName(id) : `${mixName(id)}（${mixFlavorNames(id).join("・")}）`);

// 夏の一般客の「刺激系」には、ミントやアイスが脇役の一台も◎。同じ刺激系でもスパイスだけなら通常どおり。
const COOLING = new Set(["mint", "cool_mint", "blueberry_mint", "peppermint_shake", "nightside_blast_mint", "ice_grape", "ice_lemon", "frozen_citrus"]);
const bestMatch = (mix, wish, cooling) => mix.main === wish || (cooling && wish === "fresh" && mix.flavors.some(f => COOLING.has(f)));
/**
 * その注文との合い方（best ◎ / good ○ / fair △ / none ×）。基本はメインの属性＝◎・サブの属性＝○。夏の例外は bestMatch。
 * 本編の人物もフレーバーを名指ししない（#5048）。推しの一台かどうかは合い方と別に floorFavorite で見る。
 */
export function rateMix(id, order) {
  if (!MIXES[id] || !order) return null;
  return mixRatings(id, order)[order.wish];
}
/** 洞吹の「おいしい嘘」は、普通には合わない一台だけ。推しの材料の判定は変えない。 */
export const canIntroduceMix = (s, rating) => !!s.floorPerks?.deliciousLie && !s.deliciousLieUsed
  && (rating === "fair" || rating === "none");
/**
 * その一台に、本編の人物かエキストラの推しフレーバーが入っているか。本編の人物は一台そのものを推すこともある。
 * 客は名指ししないので、たまたま出せた時だけ当たる（#5048）。推しの無い人は false。
 * order を渡すと、その注文の気分に合わない一台（×）と、代替どまりの一台（△）は、推しが入っていても数えない（喜ぶ一言と評判のボーナスを、×や△の言葉と並べない）。
 */
export function floorFavorite(guestId, mixId, order = null) {
  const mix = MIXES[mixId];
  const extra = FLOOR_EXTRAS[guestId];
  const list = extra?.favFlavors ?? VISITOR_FAVORITES[guestId];
  const rating = order ? rateMix(mixId, order) : null;
  return !!(mix && list?.some((fav) => mix.flavors.includes(fav) || (!extra && fav === mixId)))
    && (!order || rating === "best" || rating === "good");
}
/** ミックスと、4つの気分との合い方。メインの属性＝◎（best）、サブの属性＝○（good）。
 * 代替の効く組み合わせ＝△（fair）: フルーティの注文には刺激、スイートの注文にはリラックスが、メインかサブにあれば「代わりにはなる」。
 * 本命（◎・○）が付く組み合わせでは、そちらが優先する。ほかは×（none）。 */
export function mixRatings(id, order = null) {
  const mix = MIXES[id];
  if (!mix) return null;
  const fairFor = (wish) => (wish === "fruit" && (mix.main === "fresh" || mix.sub === "fresh"))
    || (wish === "sweet" && (mix.main === "deep" || mix.sub === "deep"));
  return Object.fromEntries(WISHES.map((w) => [w.id,
    bestMatch(mix, w.id, order?.cooling) ? "best" : w.id === mix.sub ? "good" : fairFor(w.id) ? "fair" : "none"]));
}
// 持続性（1〜3。炭の調整の間隔と、くつろいでいる間の下がり方に効く）: 清涼系は軽く、茶葉・スパイス・花は長い
const LAST = Object.freeze({ fresh: 1, fruit: 2, sweet: 2, deep: 3 });
const mixLast = (id) => {
  const list = MIXES[id].flavors.map((f) => FLAVORS[f]);
  return list.reduce((sum, f) => sum + (AROMATIC_SPICES.includes(f.id) ? LAST.deep : LAST[f.family]), 0) / list.length;
};
/** 外気温を反映した仕込みの刻み。ミックスの札と注文確定で同じ値を使う。 */
export function floorMixTicks(s, id, r = rulesOf(s)) {
  const base = r.make[MIXES[id].flavors.length];
  return Math.max(1, base + (s.climate?.prepSeconds ?? 0) * 1000 / FLOOR_TICK_MS);
}

/** 冬に仕込みが長くなる日だけ、初回の◎・○でシーシャ代に上乗せする額。 */
export const floorWinterBonus = (s) => s.climate?.season === "winter" && s.climate.prepSeconds > 0 ? 100 : 0;

/** 店とお客さんで決まる好み。変わった客は、入れ替わる前の客の種類を引き継がない。 */
export function floorMixPreference(rules, guest) {
  const pref = rules.mixPreference;
  if (!pref || guest?.wantRich) return null;
  if (!pref.guests) return pref;
  return !guestProfile(guest) && pref.guests.includes(guest?.charId ?? guest?.kind ?? guest?.id) ? pref : null;
}

/**
 * 一台を、客の気分に当てた時の評価。mood＝提供した時の満足（0〜100）、rating＝合い方（best ◎ / good ○ / fair △ / none ×）、
 * grade＝手応え（best / good / fair / off）。第3引数は "plain"/"keen" または客オブジェクト（wantRich 対応）。
 */
export function evaluateMix(id, order, rankOrGuest = "plain", rules = null, introduced = false) {
  const rating = introduced ? "good" : rateMix(id, order);
  if (!rating) return null;
  const r = rules || TONARI_RULES;
  const rank = typeof rankOrGuest === "string" ? rankOrGuest : rankOrGuest?.rank || "plain";
  const wantRich = typeof rankOrGuest === "object" && !!rankOrGuest?.wantRich;
  const flavorCount = MIXES[id].flavors.length;
  // ◎・○なら好みの種類数で加点。地域の好みがある時は通常の3種加点に代わる。
  const pref = floorMixPreference(r, rankOrGuest);
  const fits = rating === "best" || rating === "good";
  const rich = flavorCount >= 3 ? r.richMood + (wantRich ? r.richWantBonus : 0) : 0;
  const mixMood = pref ? (pref.sizes.includes(flavorCount) ? pref.mood : 0) : rich;
  const thinCut = wantRich && flavorCount === 1 ? r.richSingleCut : 0;
  return { mood: clamp(r.rateMood[rating] + (fits ? mixMood : 0) - thinCut - (rank === "keen" ? r.keenCut[rating] : 0)), rating, grade: RATE_GRADE[rating] };
}

/** 満足（居心地）の段。 */
export const floorStage = (mood) => MOODS.find((m) => mood >= m.min) || MOODS[MOODS.length - 1];
/** 顔の印（tonari-floor-art.js の記号の名前）。 */
export const floorFace = (mood) => floorStage(mood).face;

/** これまでフロアを回した回数と天気から、今日の営業の種類を決める（勤務札の予報と本番で同じ答え）。 */
export function pickNight(level = 0, seed = 0, { rainy = false, daytime = false, venue = "tonari" } = {}) {
  const v = floorVenue(venue);
  const nights = v.nights;
  const np = v.nightPool;
  let def;
  if (level <= 0) def = nights[np.first];
  else if (level === 1) def = nights[np.second];
  else if (rainy && np.rain && nights[np.rain]) def = nights[np.rain];
  else {
    const pool = level >= np.lateAt ? np.late : np.early;
    const draw = (Number(seed) ^ (level * 7)) >>> 0;
    def = nights[pool[draw % pool.length]];
  }
  return { ...def, title: byTime(def.title, daytime), forecast: byTime(def.forecast, daytime) };
}

// 注文は、客が気分を一つ言うだけ（「フルーツ系が吸いたいな」）。こだわりの常連も、フレーバーや系統は名指ししない（#5048）。
const guestProfile = (guest) => FLOOR_EXTRAS[guest?.extraId] ?? UNUSUAL_GUESTS[guest?.art];
const coolingOrder = (wish, climate) => climate?.season === "summer" && wish === "fresh";
function makeOrder(random, guest, climate) {
  // 季節の人気を3、他を各1（人気が半数）。抽選の回数は変えず、同じ種の客順・手札を保つ。
  const wish = weightedGuest(WISHES, random(), w => w.id === climate?.wish ? 3 : 1);
  const cooling = coolingOrder(wish.id, climate);
  const lines = cooling ? [2, 3, 5, 7].map(i => wish.say[i]) : wish.say; // 夏は清涼感を求める一言
  const quote = lines[Math.floor(random() * lines.length)];
  return { wish: wish.id, quote: guestProfile(guest)?.wants[wish.id] ?? quote, ...(cooling ? { cooling } : {}) };
}

// ソロの普通客を置き換える。先頭客と、本編の人物が座る三人目は抽選から外す。
const soloGuest = (guest) => guest.id !== "g1" && guest.id !== "g3" && !guest.pair;
function inviteUnusualGuest(guests, seed, level, length, seen, welcoming) {
  if (level < 2) return;
  const random = rng((Number(seed) ^ 0x5dca52cb) >>> 0); // 店の客順やミックスの抽選には使わない。
  const cast = Object.entries(UNUSUAL_GUESTS);
  const unseen = (who) => seen && !Object.hasOwn(seen, who.catalogId);
  const newcomers = cast.filter(([, who]) => unseen(who));
  const ticket = random();
  const chance = newcomers.length ? 0.35 : 0.25;
  // 千翠会長の上乗せ分だけは未遭遇の「変わった客」から。通常の当選分・図鑑完成後は従来どおり。
  const extra = welcoming && newcomers.length && ticket >= chance && ticket < chance + 0.08;
  if (ticket >= chance && !extra) return;
  const candidates = Object.values(guests).filter((guest) => soloGuest(guest) && guest.arrive < length * 0.6);
  if (!candidates.length) return;
  const [art, unusual] = weightedGuest(extra ? newcomers : cast, random(), ([, who]) => who.weight * (unseen(who) ? 3 : 1));
  const guest = candidates[Math.floor(random() * candidates.length)];
  guest.art = art;
  guest.name = unusual.name;
  guest.order.quote = unusual.wants[guest.order.wish];
}

// 国内の承認済みエキストラ。変わった客を先に確定し、残った一人客の名前と台詞だけを差し替える。
const extraIds = Object.keys(FLOOR_EXTRAS);
function inviteExtra(guests, seed, seen, extraGuestLimit) {
  if (!extraIds.length) return;
  const random = rng((Number(seed) ^ 0x3b16a9d7) >>> 0);
  if (random() >= 0.35) return;
  const candidates = Object.values(guests).slice(0, extraGuestLimit).filter((guest) => soloGuest(guest) && !UNUSUAL_GUESTS[guest.art]);
  if (!candidates.length) return;
  const unseen = seen ? extraIds.filter((id) => !Object.hasOwn(seen, id)) : [];
  const pool = unseen.length ? unseen : extraIds;
  const guest = candidates[Math.floor(random() * candidates.length)];
  guest.extraId = pool[Math.floor(random() * pool.length)];
  const extra = FLOOR_EXTRAS[guest.extraId];
  guest.name = extra.name;
  guest.order.quote = extra.wants[guest.order.wish];
}

function shuffled(list, random) {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [out[i], out[j]] = [out[j], out[i]]; }
  return out;
}

/** 本編の人物の注文（その人の口調で気分を言う。TFL66。名指しはしない・#5048）。保存できる形（関数を持たない）。 */
const personalOrder = (o) => ({ wish: o.wish, quote: o.quote });

/**
 * 一晩の営業を作る。
 * @param opts.venue 店舗ID（"tonari" / "mukai" / "dubai"）またはカスタム店舗オブジェクト
 * @param opts.seed 同じ種なら同じ客・同じ注文・同じミックスの並び
 * @param opts.level これまでフロアを回した回数（夜の種類・ケアの見せ方）
 * @param opts.climate 本編の暦から渡す季節・人気の気分・仕込み秒数の増減。単体版と練習には渡さない
 * @param opts.visitor たまに遊びに来る本編の人物（店舗の visitors / companionVisitors の id。来る条件は呼び出し側が決める）
 * @param opts.extraGuestLimit 縦画面で来店が確定している先頭からの人数。評判次第で来る保留客はエキストラの抽選から外す
 * @param opts.dusk 昼から夜まで通しの店番（2026-11-25 オーナー「昼から始めて2コマ使う」・TFL62）。営業の半ばで日が暮れ、
 *   そこから来る客は夜の呼び名になる（画面は店内の絵を夜へ替える）。daytime と一緒に使う
 */
// staff＝一緒に店に立つ人（"tsumugi"＝第5章の tonari でつむぎが働く日。雑談の一部がつむぎの話になる・TFL69）
export function createFloorNight({ venue = "tonari", seed = 0, level = 0, chapter = 1, rainy = false, climate = null, daytime = false, night = null, visitor = null, visitorName = null, dusk = false, floorPerks = null, staff = null, visitedDunes = false, seenGuests, extraGuestLimit } = {}) {
  const v = floorVenue(venue);
  const r = floorVenueRules(venue, chapter);
  const def = night ? v.nights[night] || v.nights.usual : pickNight(level, seed, { rainy, daytime, venue: v });
  const random = rng((Number(seed) >>> 0) ^ 0x51ed27);
  const duskAt = dusk && daytime ? Math.round(def.length / 2) : null; // 日が暮れる刻み
  // 客は一人ずつ（一卓に一人。TFL51）。二人連れは同じ刻みに来る二人の客になり、空いている卓へ一人ずつ座る。
  // art＝その人の絵のID（一人で来る客は種類ID、二人連れは「種類ID-a」「種類ID-b」）、pair＝連れの客のID
  const guests = {};
  let n = 0;
  function addGuests(kindId, arrive) {
    const kind = v.guests[kindId];
    const ids = Array.from({ length: kind.party }, () => `g${++n}`);
    ids.forEach((id, j) => {
      guests[id] = {
        id, kind: kindId, art: kind.party > 1 ? `${kindId}-${"ab"[j]}` : kindId, pair: kind.party > 1 ? ids[1 - j] : null,
        name: byTime(kind.name, daytime && !(duskAt !== null && arrive >= duskAt)), party: 1, stay: kind.stay, rank: kind.rank, trait: kind.trait,
        drinksMax: kind.drinks + (def.id === "rain" ? FLOOR_RAIN.drinks : 0), look: [kind.look[j] || kind.look[0]], arrive, order: makeOrder(random, kind, climate),
        ...(kind.wantRich ? { wantRich: true } : {}),
        ...(kind.callsPerStay ? { callsPerStay: kind.callsPerStay } : {}),
        ...(kind.fastThirsty ? { fastThirsty: true } : {}),
      };
    });
  }
  def.cast.forEach((kindId, i) => addGuests(kindId, def.arrive[i]));
  inviteUnusualGuest(guests, seed, level, def.length, seenGuests, floorPerks?.welcoming);
  // 未知の店舗を tonari とみなす floorVenue の代替処理は、出演先の判定には使わない。
  const venueId = typeof venue === "string" ? venue : venue?.id;
  if (level >= 2 && def.id !== v.nightPool.first && Number(chapter) !== 4 && isExtraVenue(venueId)) {
    inviteExtra(guests, seed, seenGuests, extraGuestLimit);
  }
  // たまに遊びに来る本編の人物。三人目の客と入れ替わる（二人連れの一人なら、連れは一人で来る）
  const who = resolveVenueVisitor(v, visitor);
  const visitorAllowed = !!who && (v.visitors?.[visitor] ? who.chapters.includes(chapter) : !!v.companionVisitors?.[visitor]);
  if (visitorAllowed && guests.g3) {
    if (guests.g3.pair) guests[guests.g3.pair].pair = null;
    guests.g3 = { ...guests.g3, kind: `visitor-${who.id}`, art: null, pair: null, charId: who.id, name: visitorName || who.name, party: 1, stay: who.stay, rank: who.rank, trait: null,
      drinksMax: who.drinks, look: ["bob"], order: personalOrder(who.order) };
    delete guests.g3.wantRich;
    delete guests.g3.callsPerStay;
    delete guests.g3.fastThirsty;
  }
  const deck = shuffled(mixIdsFor(chapter), random); // その章の店で出せるミックス
  // 千翠会長「入りやすい店」。通常客・手札の抽選を変えず、混み合う後半の前に短時間の一人客を招く。
  if (floorPerks?.welcoming) {
    const solo = Object.values(v.guests).find(kind => kind.party === 1 && kind.stay === "short");
    if (solo) addGuests(solo.id, Math.round(def.length * 0.4));
  }
  const handSize = r.handSize || 5;
  return {
    venue: v.id,
    ...(typeof venue === "object" && venue ? { venueOverride: structuredClone(venue) } : {}),
    seed: Number(seed) >>> 0, level, chapter, night: def.id, title: byTime(def.title, daytime), daytime: !!daytime, dusk: duskAt,
    rainy: !!rainy || def.id === "rain",
    ...(climate ? { climate: { ...climate } } : {}),
    floorPerks: floorPerksOf(floorPerks),
    visitor: visitorAllowed && guests.g3?.charId ? who.id : null,
    staff: staff && CHAT_STAFF[staff] ? staff : null,
    visitedDunes,
    hint: level >= r.sightAt ? "sight" : "said",
    t: 0, length: def.length, done: false, closing: null, rolls: 0,
    guests, upcoming: Object.keys(guests).sort((a, b) => guests[a].arrive - guests[b].arrive), came: 0,
    tables: Array.from({ length: r.tableCount }, (_, i) => emptyTable(i + 1)),
    hand: deck.slice(0, handSize), deck: deck.slice(handSize), shuffleAt: 0, shuffles: 0,
    fever: 0, feverLeft: 0, feverResume: 0, feverSpan: 0, feverSpanResume: 0, fevers: 0, streak: 0, bestStreak: 0,
    sales: 0, fans: 0, results: [], mixes: {},
    counts: { best: 0, good: 0, fair: 0, off: 0, care: 0, careMiss: 0, late: 0, left: 0, drink: 0, extend: 0, tend: 0, tendLate: 0, fav: 0 },
    log: [],
  };
}

/**
 * 営業に持ち込む習得スキルと能力の効果（保存できる値だけ）。floorMatch／floorTop＝レベルによる能力補正（#4255）。
 * shuffleScale／commission／feverTables・feverEncore／floorRead＝仕事が早い・売り上手・アンコール・フロアを読む。
 */
function floorPerksOf(perks) {
  const scale = Number(perks?.shuffleScale);
  return {
    floorMatch: perks?.floorMatch || 0, floorTop: perks?.floorTop || 0,
    shuffleScale: scale > 0 && scale <= 1 ? scale : 1,
    commission: Math.max(0, Number(perks?.commission) || 0),
    ...(perks?.apple ? { apple: perks.apple } : {}),
    feverTables: Math.max(0, Math.floor(Number(perks?.feverTables) || 0)),
    ...(perks?.feverEncore === true ? { feverEncore: true } : {}),
    floorRead: perks?.floorRead === true,
    deliciousLie: perks?.deliciousLie === true,
    ...(perks?.autoDeliciousLie === true ? { autoDeliciousLie: true } : {}),
  };
}
/** シャッフルにかかる刻み（店舗の長さ × 仕事が早い。最低1刻み）。 */
const shuffleTicksOf = (s) => Math.max(1, Math.round(rulesOf(s).shuffle * (s.floorPerks?.shuffleScale ?? 1)));
/** フィーバーが広がる卓の数（店舗の数 ＋ 波に乗る）。 */
const feverTargetsOf = (s) => rulesOf(s).feverTargets + (s.floorPerks?.feverTables || 0);

function emptyTable(id) {
  return { id, phase: "empty", guestId: null, mood: 0, since: 0, mix: null, grade: null, rating: null, make: null,
    stayEnd: 0, call: null, wants: [], coalAt: 0, coalSpan: 1, nextCall: 0, drinkAt: 0, drinks: 0, extra: 0, extended: false, refill: false,
    fever: false, feverBase: 0, feverTicks: 0, wear: 1,
    bill: null, line: "" };
}

const tableOf = (s, id) => s.tables[id - 1] || null;
const guestAt = (s, table) => (table?.guestId ? s.guests[table.guestId] : null);
const note = (s, event) => { s.log.push(event); };
const lineFor = (s, list, salt) => (Array.isArray(list) ? list[(s.seed + salt) % list.length] : list);
/** 営業中は出した順にずらして、同じ種類の言葉が続けて重ならないようにする。 */
function nextCallLineIndex(s, key, length) {
  const turns = (s.callLineTurns ??= {});
  const turn = turns[key] ?? 0;
  turns[key] = turn + 1;
  return (s.seed + turn) % length;
}
// ---- 雑談（TFL68〜72）: 客の話しかけ → はじめ（つむぎ）の返しの二回のキャッチボール。台本は floor-chats.js ----
/** 種と回数から決まる 32bit の値（rolls を進めないので、雑談の選び方は他の抽選の並びを変えない）。 */
function hash32(a, b) {
  let h = Math.imul((a >>> 0) ^ 0x2c1b3c6d, 0x297a2d39) ^ Math.imul((b >>> 0) + 1, 0x85ebca6b);
  h ^= h >>> 15; h = Math.imul(h, 0x2c1b3c6d); h ^= h >>> 13;
  return h >>> 0;
}
/** 雑談の一覧。key＝"venue"（その店）／"staff:つむぎ"（一緒に働く人の話）／"visitor:人物ID"（来店した本編の人物だけの話）。 */
function chatList(s, key) {
  const v = venueOf(s);
  const [kind, id] = key.split(":");
  if (kind === "visitor") return v.visitorChats?.[id] || [];
  if (kind === "staff") return CHAT_STAFF[id] || [];
  return v.chats?.length ? v.chats : CALLS.chatty.lines;
}
/** 本編の人物に、その店でその人だけの雑談があるか。 */
const visitorChats = (s, guest) => (guest?.charId ? venueOf(s).visitorChats?.[guest.charId] || [] : []);
/** 一つの営業で、雑談をこのくらい出す見込み。次の営業は、一覧のこの数だけ先から出す（TFL75）。 */
const CHAT_STRIDE = 8;
const chatOrders = new Map();
/** 一覧ごとに決まった並び（どの保存でも同じ）。営業ごとに、この並びの続きから出す。 */
function chatOrder(key, length) {
  const name = `${key}:${length}`;
  if (!chatOrders.has(name)) {
    let h = 0x811c9dc5;
    for (const ch of name) h = Math.imul(h ^ ch.codePointAt(0), 0x01000193) >>> 0;
    chatOrders.set(name, shuffled(Array.from({ length }, (_, i) => i), rng(h)));
  }
  return chatOrders.get(name);
}
/**
 * 次に出す雑談を選ぶ。同じ一覧の話は、出しきるまで繰り返さない（出しきったら、直前の一つを除いて最初から）。
 * やりこむ人が同じ話を何度も見ないよう、回した回数（level）ごとに、決まった並びの続きから出す（TFL75。保存は増やさない）。
 * 昼だけ・夜だけの話（at）は、その時間帯にだけ出す。雨の日だけ・雨でない日だけの話（weather "rain" / "dry"）は、その天気の日にだけ出す（RNY03）。
 * つむぎが働く日は、ふつうの客の雑談の一部がつむぎの話になる。
 */
function pickChat(s, guest) {
  const turn = (s.chatTurns = (s.chatTurns || 0) + 1);
  let key = "venue";
  if (visitorChats(s, guest).length) key = `visitor:${guest.charId}`;
  else if (s.staff && CHAT_STAFF[s.staff]?.length && hash32(s.seed ^ 0x5bd1e995, turn) % 100 < STAFF_CHAT_PERCENT) key = `staff:${s.staff}`;
  const list = chatList(s, key);
  const when = !s.daytime || floorDusk(s) ? "night" : "day";
  const weather = floorRainy(s) ? "rain" : "dry";
  const fits = list.map((c, i) => ((!c.at || c.at === when) && (!c.weather || c.weather === weather) ? i : -1)).filter((i) => i >= 0);
  if (!fits.length) return null;
  const seen = (s.chatSeen ??= {});
  let used = seen[key] || [];
  let open = fits.filter((i) => !used.includes(i));
  if (!open.length) {
    used = used.slice(-1); // 出しきった。直前の一つだけ避けて、最初から
    open = fits.filter((i) => !used.includes(i));
    if (!open.length) open = fits;
  }
  const order = chatOrder(key, list.length);
  // 本編の人物は一度の来店で一話。8本の台本を8つずつ進めると、毎回同じ話から始まってしまう。
  const stride = key.startsWith("visitor:") ? 1 : CHAT_STRIDE;
  const start = (Math.max(0, s.level || 0) * stride) % order.length;
  let index = open[0];
  for (let k = 0; k < order.length; k++) {
    const i = order[(start + k) % order.length];
    if (open.includes(i)) { index = i; break; }
  }
  seen[key] = [...used, index];
  return { key, index };
}
/** 頼みに付いている雑談（ref＝{ key, index }）。無ければ null。 */
const chatAt = (s, ref) => (ref ? chatList(s, ref.key)[ref.index] || null : null);

/** 本編の人物と、個性のあるモブの言葉。専用の一言がなければ店の共通の言葉を使う。 */
const ownLine = (s, guest, key) =>
  resolveVenueVisitor(venueOf(s), guest?.charId)?.lines[key] ?? guestProfile(guest)?.lines[key];
/** 右の一覧から提供する卓。選択した注文待ちの卓を優先し、それ以外は最も長く待つ卓。 */
export function floorOrderTarget(s, selectedId) {
  const waiting = s.tables.filter((t) => t.phase === "order");
  return waiting.find((t) => t.id === selectedId) || waiting.sort((a, b) => a.since - b.since)[0] || null;
}

function shuffleHand(s, selectedId) {
  const r = rulesOf(s);
  const handSize = r.handSize || 5;
  // 提供済みの一台も再抽選の対象。チュートリアルだけは手順に合わせた山を使う。
  const deck = s.tutorial ? [...s.deck, ...s.hand] : shuffled(mixIdsFor(s.chapter), () => roll(s));
  const fresh = deck.filter((id) => !s.hand.includes(id));
  const targetTable = floorOrderTarget(s, selectedId);
  const target = guestAt(s, targetTable)?.order;
  const matchPercent = r.shuffleMatchPercent + s.floorPerks.floorMatch;
  let hand = fresh.slice(0, handSize);
  if (target && !s.tutorial) {
    const reserved = [];
    let candidates = fresh;
    const best = (id) => bestMatch(MIXES[id], target.wish, target.cooling);
    if (roll(s) * 100 < matchPercent) {
      const pick = fresh.find(best);
      if (pick) reserved.push(pick);
    } else {
      candidates = fresh.filter((id) => !best(id));
    }
    // フロアを読む（K30。SBD157）: 注文を待つほかの卓（おかわりも）にも、待たせている順に、同じ確率で◎の一台を引き寄せる。
    // すでに並べる一台で応えられる卓は抽選しない。
    if (s.floorPerks.floorRead) {
      const others = s.tables.filter((t) => t.phase === "order" && t !== targetTable && guestAt(s, t)?.order)
        .sort((a, b) => a.since - b.since || a.id - b.id);
      for (const table of others) {
        if (reserved.length >= handSize) break;
        const order = guestAt(s, table).order;
        const fits = (id) => bestMatch(MIXES[id], order.wish, order.cooling);
        if (reserved.some(fits) || roll(s) * 100 >= matchPercent) continue;
        const pick = fresh.find((id) => fits(id) && !reserved.includes(id));
        if (pick) reserved.push(pick);
      }
    }
    hand = [...new Set([...reserved, ...candidates])].slice(0, handSize);
    hand = shuffled(hand, () => roll(s));
  }
  s.hand = hand;
  s.deck = deck.filter((id) => !hand.includes(id));
}

const orderWait = (s) => { const r = rulesOf(s); return s.level <= 0 ? r.orderFirst : r.order; }; // チュートリアルでは、待ち時間そのものが進まない（tickOnce）
const billTotal = (bill) => (bill ? bill.charge + bill.shisha + bill.drink + bill.top : 0);

function gain(s, amount) {
  const wasReady = floorFeverReady(s);
  s.fever = Math.min(FEVER.max, s.fever + amount);
  if (!s.feverLeft && !wasReady && floorFeverReady(s)) note(s, { type: "feverReady" });
}
function earn(s, table, key, amount) {
  table.bill[key] += amount;
  s.sales += amount;
}
/** 炭を整えた（調整・炭に関わる頼み・おかわり）。次の調整までの間隔を数え直す。 */
function resetCoal(s, table, scale = 1) {
  const r = rulesOf(s);
  const damp = floorRainNight(s) ? FLOOR_RAIN.coal : 1; // 雨の営業は、湿気で炭が早く弱る（RNY02）
  table.coalSpan = Math.max(8, Math.round((r.coal + r.coalPerLast * mixLast(table.mix)) * scale * damp));
  table.coalAt = s.t + table.coalSpan;
}
const coalLeft = (s, table) => clamp((table.coalAt - s.t) / table.coalSpan, 0, 1);
/** 調整どき（炭の残りが少ない。頼まれる前に自分から行ける）。フィーバーの掛かった卓・頼まれている卓は除く。 */
const tendDue = (s, table) => table.phase === "enjoy" && !table.call && !(table.fever && s.feverLeft > 0) && coalLeft(s, table) <= rulesOf(s).tendFrom;

/** 卓の客を送り出して、結果に残す。 */
function settle(s, table, { by = "hajime", left = false } = {}) {
  const guest = guestAt(s, table);
  const mood = Math.round(clamp(table.mood));
  const stage = floorStage(mood);
  const fans = left ? FANS.left : FANS[stage.id];
  s.fans += fans;
  const bill = table.bill || { charge: 0, shisha: 0, drink: 0, top: 0 };
  // 仕込み中の卓は、まだ出していない注文ではなく、最後に提供を終えた一台を記録する（#6274）。
  // 初回が未提供なら servedMix は無く、明細の mix は null にして集計からも省く。
  const servedMix = table.phase === "prep" ? (table.make?.servedMix ?? null) : table.mix;
  s.results.push({ guestId: guest.id, tableId: table.id, name: guest.name, party: guest.party, mood: left ? 0 : mood, stage: left ? "mad" : stage.id,
    ...bill, total: billTotal(bill), mix: servedMix, grade: table.grade, fans, left, by, charId: guest.charId || null });
  if (servedMix && table.grade && !left) {
    const entry = s.mixes[servedMix] || (s.mixes[servedMix] = { id: servedMix, n: 0, sum: 0 });
    entry.n += 1;
    entry.sum += mood;
  }
  Object.assign(table, emptyTable(table.id), { phase: "cool", since: s.t });
  return { mood, stage: stage.id, fans, total: billTotal(bill) };
}

// ◎3連続で一営業に一度。通常時は次の発動を待ち、発動中ならその回の末尾に無料の5秒を足す。
function extendFever(s) {
  s.feverEncore = "active";
  s.feverSpan += ENCORE_TICKS;
  s.feverLeft += ENCORE_TICKS;
  // 再開時の残りも同じだけ伸ばし、すでに使った長さを変えない。
  if (s.feverResume) s.feverResume += ENCORE_TICKS;
}

// 使った刻みの分だけ、終わった後の居心地に上乗せする。途中で切り上げたら、止めていた頼みも再開する。
// 居心地の上乗せは、その回の長さ（feverSpan）に対する使用割合で効く（満タンの長い回でも、最後まで使えば満額）。
function endFever(s, { resume = false } = {}) {
  const r = rulesOf(s);
  const span = s.feverSpan > 0 ? s.feverSpan : r.fever; // 古い状態（feverSpan 無し）は1回分として扱う
  // 再開した回は、再開時点の残り（feverResume）から数える。中断前の使用分を二重に数えない
  const used = (s.feverResume || span) - s.feverLeft;
  for (const table of s.tables) {
    if (!table.fever) continue;
    table.mood = clamp(table.feverBase + r.mood.feverAfter * used / span);
    if (used === span) table.call = null;
    table.fever = false;
  }
  s.feverResume = resume ? s.feverLeft : 0;
  s.feverSpanResume = resume ? span : 0; // 再開した時に、その回の長さと消費総量を引き継ぐ
  if (!resume && s.feverEncore === "active") s.feverEncore = "used";
  s.feverSpan = 0;
  s.feverLeft = 0;
  if (!used) s.fevers -= 1;
  note(s, { type: "feverEnd" });
}

function close(s, why) {
  if (s.done) return;
  if (s.feverLeft) endFever(s);
  s.feverResume = 0;
  s.upcoming = [];
  for (const table of s.tables) {
    if (!table.guestId) continue;
    if (table.phase === "order" && !table.refill) { Object.assign(table, emptyTable(table.id)); continue; } // 注文前の客は、閉店で帰る（数えない）
    settle(s, table, { by: "close" });
  }
  s.done = true;
  s.closing = why;
  note(s, { type: "close", why });
}

function openCall(s, table, type, { coal = false } = {}) {
  const r = rulesOf(s);
  const variant = nextCallLineIndex(s, type, CALLS[type].lines.length);
  const chat = type === "chatty" ? pickChat(s, guestAt(s, table)) : null; // 雑談は、その店・その人・一緒に働く人の話から選ぶ
  table.call = { type, since: s.t, until: s.t + r.call, coal, variant, ...(chat ? { chat } : {}) };
  note(s, { type: "call", tableId: table.id, guestId: table.guestId, call: type, coal, dialogue: floorCallLine(s, table.id) });
}

function noteBillReady(s, table) {
  note(s, { type: "billReady", tableId: table.id, guestId: table.guestId, line: table.line });
}

/** 仕込みが終わった一台を出す（自動）。ここで評価が決まる。 */
function serve(s, table) {
  const v = venueOf(s);
  const r = rulesOf(s);
  const guest = guestAt(s, table);
  const refill = table.refill;
  // 同時に仕込んだ場合も、実際に出した順で最初の△・×を一度だけ助ける。おかわりは対象外。
  const originalRating = s.floorPerks?.autoDeliciousLie && !refill ? rateMix(table.mix, guest.order) : null;
  const introduced = canIntroduceMix(s, originalRating);
  if (introduced) s.deliciousLieUsed = true;
  const result = evaluateMix(table.mix, guest.order, guest, r, introduced || table.make.deliciousLie);
  const stay = refill ? r.top : STAY[guest.stay];
  // 注文を待たせた分だけ、最初の満足が下がる
  const grace = orderWait(s) / 3;
  const late = Math.round(r.mood.wait * clamp((table.waited - grace) / (orderWait(s) - grace), 0, 1));
  result.mood -= late;
  Object.assign(table, { phase: "enjoy", refill: false, since: s.t, make: null, mood: result.mood, grade: result.grade, rating: result.rating, stayEnd: s.t + stay,
    nextCall: s.t + 10, drinkAt: s.t + r.drink, wear: Math.max(0.3, 1 - r.mood.decayPerLast * mixLast(table.mix)) });
  resetCoal(s, table);
  // 客ごとの頼み: 初めての客はむせやすい、話し好きは声をかけてほしい、ほかは喉。はじめての営業は吸い方の案内だけ。
  // 本編の人物は、その人だけの雑談があれば、話し好きと同じ頃に話しかけてくる（TFL70）
  const wants = [];
  if (guest.trait === "beginner") wants.push({ type: "cough", at: s.t + Math.round(stay * 0.2) });
  if (s.level > 0) {
    if (guest.trait === "talker" || visitorChats(s, guest).length) wants.push({ type: "chatty", at: s.t + Math.round(stay * 0.45) });
    if (guest.fastThirsty) wants.push({ type: "thirsty", at: s.t + Math.round(stay * 0.35) });
    else if (guest.stay === "long" || guest.trait === null) wants.push({ type: "thirsty", at: s.t + Math.round(stay * 0.7) });
    if ((guest.callsPerStay || 1) >= 2 && wants.length < 2) {
      const extraType = guest.trait === "talker" ? "thirsty" : "chatty";
      const extraAt = s.t + Math.round(stay * (extraType === "chatty" ? 0.4 : 0.72));
      if (!wants.some((w) => w.type === extraType)) wants.push({ type: extraType, at: extraAt });
    }
  }
  if (wants.length > 1) wants.sort((a, b) => a.at - b.at);
  table.wants = refill ? [] : wants; // おかわりの一台は短いので、雑談・吸い方・水の頼みは初回だけ
  // 注文を取った時点ではなく、実際に提供した一台の評価で決める。おかわりはトップ替えの料金のみ。
  const winterBonus = !refill && (result.rating === "best" || result.rating === "good") ? floorWinterBonus(s) : 0;
  if (!refill) {
    earn(s, table, "shisha", v.price.shisha + winterBonus);
    if (winterBonus) table.bill.winterBonus = winterBonus; // 精算用の内訳。合計には二重に足さない
  } else if (table.extra < guest.drinksMax && roll(s) < 0.5) addDrink(s, table, "extend");
  s.counts[result.grade] += 1;
  // 推しの一台を出されると、合い方が◎か○なら、その人の喜ぶ一言（lines.fav）になる（#5048）
  const fav = floorFavorite(guest.charId ?? guest.extraId, table.mix, guest.order);
  const refillLine = refill ? ownLine(s, guest, "refill")?.[result.grade] : null;
  table.line = (fav ? ownLine(s, guest, "fav") : null) ?? refillLine
    ?? ownLine(s, guest, result.grade) ?? lineFor(s, v.serveLines[result.grade], table.id + s.t);
  // 流れ: ◎を続けて出すほど、ゲージが早く溜まる。○や×を出すと切れる（合う一台を待ってシャッフルするか、いまある一台で繋ぐか）
  s.streak = result.rating === "best" ? s.streak + 1 : 0;
  s.bestStreak = Math.max(s.bestStreak, s.streak);
  if (result.grade === "best") gain(s, FEVER.best + FEVER.streakStep * Math.min(FEVER.streakCap, s.streak - 1));
  else if (result.grade === "good") gain(s, FEVER.good);
  else if (result.grade === "fair") gain(s, FEVER.fair);
  note(s, { type: "serve", tableId: table.id, guestId: guest.id, grade: result.grade, rating: result.rating, line: table.line, mood: result.mood, late, streak: s.streak, refill,
    ...(winterBonus ? { winterBonus } : {}),
    ...(introduced ? { deliciousLie: true, originalRating } : {}), ...(fav ? { fav: true } : {}) });
  if (s.floorPerks?.feverEncore && !s.feverEncore && s.streak === 3) {
    if (s.feverLeft > 0) extendFever(s);
    else s.feverEncore = "ready";
    note(s, { type: "feverEncore", active: s.feverEncore === "active" });
  }
}

function addDrink(s, table, why) {
  table.extra += 1;
  table.drinks += 1;
  s.counts.drink += 1;
  earn(s, table, "drink", venueOf(s).price.drink);
  note(s, { type: "drink", tableId: table.id, why });
}

function tickOnce(s) {
  if (s.done) return;
  const v = venueOf(s);
  const r = rulesOf(s);
  s.t += 1;
  if (s.shuffleAt && s.t === s.shuffleAt) note(s, { type: "shuffleDone" }); // 入れ替えが済んで、新しいミックスが並んだ
  const feverOn = s.feverLeft > 0;
  if (feverOn) {
    // 通常分を従来の速さで使い、アンコールの延長中はゲージを使わない。
    const span = s.feverSpan > 0 ? s.feverSpan : r.fever; // 古い状態（feverSpan 無し）は1回分として扱う
    const paidSpan = s.feverEncore === "active" ? span - ENCORE_TICKS : span;
    const totalCost = FEVER.cost * paidSpan / r.fever;
    const costAt = (ticks) => Math.ceil(totalCost * Math.min(ticks, paidSpan) / paidSpan);
    const used = span - s.feverLeft;
    s.fever -= costAt(used + 1) - costAt(used);
  }
  // 来店: 卓が空いていれば、そのまま座る（ワンオペなので案内はしない）。閉店が近づいたら新しい客は来ない
  if (s.length - s.t < r.lastCall) s.upcoming = [];
  // 座る席: 店の規則の seatPick が "random" なら、空いている席から抽選（縦画面の試作。2026-11-27 オーナー「1から座らせてくってよりはランダムに埋まってく感じで」・VPM40）。
  // 無ければ、いちばん番号の小さい空き席（本編。検査は卓1から座る前提）
  while (s.upcoming.length && s.guests[s.upcoming[0]].arrive <= s.t) {
    const free = s.tables.filter((x) => x.phase === "empty");
    if (!free.length) break;
    const table = r.seatPick === "random" ? free[Math.floor(roll(s) * free.length)] : free[0];
    const id = s.upcoming.shift();
    Object.assign(table, emptyTable(table.id), { phase: "order", guestId: id, since: s.t, mood: r.mood.start, line: s.guests[id].order.quote });
    s.came += 1;
    note(s, { type: "arrive", guestId: id, tableId: table.id, rare: !!s.guests[id].charId, wish: s.guests[id].order.wish, line: s.guests[id].order.quote });
  }
  // 仕込み・立ち上げ: 先に受けた注文から、同時に slots 台まで進む
  const making = s.tables.filter((x) => x.phase === "prep").sort((a, b) => a.since - b.since || a.id - b.id);
  making.forEach((table, i) => {
    table.make.active = i < r.slots;
    if (!table.make.active) return;
    table.make.left -= 1;
    if (table.make.left <= 0) serve(s, table);
  });
  let calling = s.tables.filter((x) => x.call).length;
  for (const table of s.tables) {
    const guest = guestAt(s, table);
    if (s.tutorial && ["order", "bill"].includes(table.phase)) { if (table.since < s.t) table.since += 1; continue; } // チュートリアル: 待たせても減らない
    if (table.phase === "order") {
      if (table.refill && s.t - table.since >= orderWait(s)) {
        // おかわりを聞いてもらえなかった客は、あきらめて会計にする（怒って帰りはしないが、居心地は下がる）
        Object.assign(table, { phase: "bill", refill: false, since: s.t, mood: clamp(table.mood + r.mood.careLate), line: ownLine(s, guest, "skip") || "……やっぱり、お会計で" });
        note(s, { type: "refillMissed", tableId: table.id, guestId: guest.id });
        noteBillReady(s, table);
        continue;
      }
      if (s.t - table.since >= orderWait(s)) {
        // 注文を聞いてもらえなかった客は、怒って帰る
        table.bill = { charge: 0, shisha: 0, drink: 0, top: 0 };
        s.counts.left += 1;
        s.streak = 0; // 帰らせてしまうと、流れも切れる
        note(s, { type: "left", tableId: table.id, guestId: guest.id, line: ownLine(s, guest, "mad") || v.sendLines.mad });
        settle(s, table, { left: true });
      }
      continue;
    }
    if (table.phase === "bill") {
      if (s.t - table.since > r.billGrace) table.mood = clamp(table.mood - r.mood.billDecay);
      continue;
    }
    if (table.phase === "cool") {
      if (s.t - table.since >= r.cool) Object.assign(table, emptyTable(table.id));
      continue;
    }
    if (table.phase !== "enjoy") continue;
    if (table.fever && feverOn) {
      // フィーバー中の卓: 炭も滞在も止まり、居心地は最高のまま。追加ドリンクが続けて入る
      table.mood = 100;
      table.stayEnd += 1; table.coalAt += 1; table.drinkAt += 1; table.nextCall += 1;
      for (const want of table.wants) want.at += 1;
      if (table.call) { table.call.since += 1; table.call.until += 1; }
      table.feverTicks += 1;
      if (table.feverTicks % r.feverDrink === r.feverFirstDrink && table.extra < guest.drinksMax + 2) addDrink(s, table, "fever");
      continue;
    }
    if (s.tutorial) {
      // チュートリアル: 炭・滞在・頼みは、スミさんの段取り（floorTutorialCue）でだけ動く
      table.coalAt += 1; table.stayEnd += 1; table.drinkAt += 1; table.nextCall += 1;
      if (table.call) { table.call.since += 1; table.call.until += 1; }
      continue;
    }
    table.mood = clamp(table.mood - r.mood.decay * table.wear);
    if (table.call) {
      if (s.t >= table.call.until) {
        const { coal } = table.call;
        table.call = null;
        calling -= 1;
        table.mood = clamp(table.mood + r.mood.careLate);
        table.nextCall = s.t + r.callGap;
        if (coal) resetCoal(s, table, 0.6); // 放っておくと、味が落ちるのも早い
        s.counts.late += 1;
        note(s, { type: "callLate", tableId: table.id });
      }
    } else if (calling < r.callCap && s.t >= table.nextCall && s.t < table.stayEnd - 6) {
      // 同時に頼まれるのは店全体で callCap 卓まで（ワンオペで全部の卓が同時にあふれないようにする）
      if (!guest.charId && s.t >= table.coalAt) {
        // 炭の調整に行かなかった: 汎用の客のほうから頼まれる（煙が薄い／熱を下げてほしい）
        table.mood = clamp(table.mood + r.mood.tendMiss);
        s.counts.tendLate += 1;
        openCall(s, table, (s.seed + table.id + s.t) % 2 ? "harsh" : "thin", { coal: true });
        calling += 1;
      } else if (table.wants.length && s.t >= table.wants[0].at) {
        openCall(s, table, table.wants.shift().type);
        calling += 1;
      }
    }
    // 追加ドリンク: 居心地が良いほど頼みやすい（客ごとの上限まで）
    if (s.t >= table.drinkAt) {
      table.drinkAt = s.t + r.drink;
      const drinkChance = DRINK_CHANCE[floorStage(table.mood).id];
      const chance = floorRainNight(s) ? Math.min(FLOOR_RAIN.drinkCap, drinkChance * FLOOR_RAIN.drink) : drinkChance; // 雨宿りの長居は、追加を頼みやすい
      if (table.extra < guest.drinksMax && roll(s) < chance) addDrink(s, table, "time");
    }
    if (!table.call && s.t >= table.stayEnd) {
      // 居心地の良い客は、自分からおかわり（トップ替え）を頼むことがある。一卓に一度まで
      // おかわりも、客が吸いたい気分を言い、並んだミックスから選んで出す（2026-11-25 オーナー指示）。閉店で聞きそびれた分は、それまでの会計で帰る
      const baseChance = EXTEND_CHANCE[floorStage(table.mood).id];
      const chance = baseChance > 0 ? baseChance + s.floorPerks.floorTop / 100 + (floorRainNight(s) ? FLOOR_RAIN.extend : 0) : 0;
      if (!table.extended && s.length - s.t >= r.top + 10 && roll(s) < chance) {
        const who = resolveVenueVisitor(v, guest.charId);
        guest.order = who ? personalOrder(who.refill) : makeOrder(() => roll(s), guest, s.climate); // 本編の人物は、その人のおかわり（TFL66）
        Object.assign(table, { phase: "order", refill: true, extended: true, since: s.t, call: null, wants: [] });
        s.counts.extend += 1;
        // おかわりの前置きと気分の一言は、文として区切る（「〜いきたいな。フルーツ系が吸いたいな」。「？」で終わる前置きはそのまま続ける。VPM35）
        const lead = lineFor(s, v.sendLines.extend, table.id);
        table.line = who ? guest.order.quote : `${lead}${/[？！…]$/.test(lead) ? "" : "。"}${guest.order.quote}`;
        note(s, { type: "extend", tableId: table.id, guestId: guest.id, line: table.line, wish: guest.order.wish });
      } else {
        Object.assign(table, { phase: "bill", since: s.t, line: ownLine(s, guest, "check") || "お会計、お願いします" });
        noteBillReady(s, table);
      }
    }
  }
  if (feverOn) {
    s.feverLeft -= 1;
    if (!s.feverLeft) endFever(s);
  }
  if (s.t >= s.length) close(s, "time");
  else if (!s.upcoming.length && s.came > 0 && s.tables.every((x) => x.phase === "empty" || x.phase === "cool")) close(s, "clear");
}

/** 時間を n 刻み進める（操作はしない）。 */
export function floorTick(state, n = 1) {
  if (state.done || n <= 0) return state;
  const s = structuredClone(state);
  s.log = [];
  for (let i = 0; i < n && !s.done; i++) tickOnce(s);
  return s;
}

/** 卓を押した時に起きること。画面とボットで同じ判断を使う。 */
export function floorTap(s, tableId) {
  const table = tableOf(s, tableId);
  if (!table || s.done) return "none";
  switch (table.phase) {
    case "order": return "order";
    case "enjoy": return table.call && !(table.fever && s.feverLeft > 0) ? "care" : tendDue(s, table) ? "tend" : "info";
    case "bill": return "bill";
    case "prep": return "info";
    default: return "none";
  }
}

/**
 * 操作を一つ確定する。できない操作は同じ state を返す（画面は何も進めない）。
 * action: { type: "order", tableId, mix: ミックスID（並んでいる中から） } / { type: "shuffle", tableId?: 選択中の卓 } / { type: "tend", tableId }
 *   / { type: "care", tableId, verb } / { type: "bill", tableId } / { type: "fever" } / { type: "feverStop" } / { type: "finish" }
 */
export function floorAct(state, action) {
  if (!action || state.done) return state;
  const s = structuredClone(state);
  const v = venueOf(s);
  const r = rulesOf(s);
  s.log = [];
  const table = action.tableId ? tableOf(s, action.tableId) : null;
  const guest = guestAt(s, table);
  const can = (kind) => table && floorTap(s, table.id) === kind;
  switch (action.type) {
    case "order": {
      const slot = s.hand.indexOf(action.mix);
      if (!can("order") || slot < 0 || s.t < s.shuffleAt) return state; // 入れ替えの最中は、出せない
      const time = floorMixTicks(s, action.mix, r);
      const active = s.tables.filter((x) => x.phase === "prep").length < r.slots; // 仕込みの枠が空いていれば、すぐ作りはじめる
      const refill = table.refill;
      Object.assign(table, { phase: "prep", waited: s.t - table.since, since: s.t, mix: action.mix, make: { left: time, total: time, active, servedMix: refill ? table.mix : null }, line: "" },
        refill ? {} : { bill: { charge: 0, shisha: 0, drink: 0, top: 0 }, drinks: guest.party });
      const rating = rateMix(action.mix, guest.order);
      const introduced = !s.floorPerks?.autoDeliciousLie && action.deliciousLie === true && canIntroduceMix(s, rating);
      if (introduced) {
        s.deliciousLieUsed = true;
        table.make.deliciousLie = true; // 仕込み中の一台だけに効かせる。おかわりには持ち越さない。
      }
      // 出したミックスの枠は消える。並べ直すのはリロード（shuffle）だけ（枠は handSize まで復活する）
      s.hand.splice(slot, 1);
      if (refill) earn(s, table, "top", v.price.top); // おかわりはトップ替えの料金だけ（チャージと初回のドリンクは済んでいる）
      else {
        // チャージと、初回のドリンク（ひとり1杯。必ず注文する）
        earn(s, table, "charge", v.price.charge * guest.party);
        earn(s, table, "drink", v.price.drink * guest.party);
      }
      // 推しフレーバー入りの◎か○は fav を付ける。縦画面は店の評判にボーナスを足す（#5048）
      const fav = floorFavorite(guest.charId ?? guest.extraId, action.mix, guest.order);
      if (fav) s.counts.fav = (s.counts.fav || 0) + 1; // 営業の途中の保存（fav の数が無い）からでも数える
      note(s, { type: "order", tableId: table.id, mix: action.mix, rating: introduced ? "good" : rating, refill,
        ...(introduced ? { deliciousLie: true } : {}), ...(fav ? { fav: true } : {}) });
      break;
    }
    case "shuffle": {
      // 並んでいるミックスを全部引き直す（画面表示は「リロード」。出した枠も handSize まで復活する）。リロードには時間がかかり（r.shuffle）、その間はミックスを出せない（ほかの卓は見られる）。
      // 合う一台が出るまで何度でも回せるが、そのぶん客を待たせる
      if (s.t < s.shuffleAt) return state;
      shuffleHand(s, action.tableId);
      const ticks = shuffleTicksOf(s);
      s.shuffleAt = s.t + ticks;
      s.shuffles += 1;
      note(s, { type: "shuffle", ticks });
      return s; // 開店前でも出来る（閉店の判定はしない）
    }
    case "tend": {
      // 頼まれる前に、自分から炭を整える
      if (!can("tend")) return state;
      table.mood = clamp(table.mood + r.mood.tend);
      resetCoal(s, table);
      s.counts.tend += 1;
      gain(s, FEVER.tend);
      note(s, { type: "tend", tableId: table.id });
      break;
    }
    case "care": {
      if (!can("care")) return state;
      const call = CALLS[table.call.type];
      const { type, coal } = table.call;
      const ok = action.verb === call.verb;
      const chat = chatAt(s, table.call.chat);
      // しぐさから察する店でも、答えた後は会話帳から客の言葉を読める。
      const said = floorCallLine(s, table.id).said;
      table.call = null;
      table.nextCall = s.t + r.callGap;
      if (coal) resetCoal(s, table, ok ? 1 : 0.6);
      if (ok) {
        table.mood = clamp(table.mood + r.mood.care);
        const reply = s.visitedDunes && chat?.afterDunes ? chat.afterDunes : chat?.reply;
        table.line = reply || ownLine(s, guest, "calls")?.[type]?.good
          || call.lines[nextCallLineIndex(s, `good:${type}`, call.lines.length)].good;
        s.counts.care += 1;
        gain(s, FEVER.care);
      } else {
        table.mood = clamp(table.mood + r.mood.careMiss);
        table.line = ownLine(s, guest, "miss") || CALL_MISS[nextCallLineIndex(s, "miss", CALL_MISS.length)];
        s.counts.careMiss += 1;
      }
      // 雑談に応えた時は、会話（客の話しかけと、はじめかつむぎの返し）を画面に渡す。line は返し
      note(s, { type: "care", tableId: table.id, guestId: guest.id, call: type, ok, said, line: table.line,
        ...(ok && chat ? { reply: table.line, by: chat.by || "hajime" } : {}) });
      // 雑談がはずむと、もう一杯頼みたくなる
      if (ok && type === "chatty" && table.extra < guest.drinksMax && roll(s) < 0.6) addDrink(s, table, "chat");
      break;
    }
    case "bill": {
      if (!can("bill")) return state;
      const low = table.mood < 40;
      const line = low ? ownLine(s, guest, "byeLow") || v.sendLines.byeLow : ownLine(s, guest, "bye") || lineFor(s, v.sendLines.bye, table.id);
      const paid = settle(s, table);
      if (paid.mood >= 65) gain(s, FEVER.send);
      note(s, { type: "bill", tableId: table.id, guestId: guest.id, ...paid, line });
      break;
    }
    case "fever": {
      if (!floorFeverReady(s) || s.feverLeft > 0) return state;
      // まだフィーバーがあまり届いていない卓から。あとは滞在の残りが長い順。
      const targets = s.tables.filter((x) => x.phase === "enjoy")
        .sort((a, b) => a.feverTicks - b.feverTicks || b.stayEnd - a.stayEnd || a.id - b.id).slice(0, feverTargetsOf(s));
      if (!targets.length) return state;
      for (const target of targets) {
        target.fever = true;
        target.feverBase = target.mood;
        target.mood = 100;
      }
      // 満タン（3ストック分そろった状態）で発動したら、ゲージが0になるまで続ける（長さも消費も3回分）。
      // 途中で止めた分の再開は、その回の長さ（feverSpanResume）を引き継ぐ。
      const span = s.feverResume ? (s.feverSpanResume || r.fever)
        : s.fever >= FEVER.max ? r.fever * (FEVER.max / FEVER.cost) : r.fever;
      s.feverSpan = span;
      s.feverLeft = s.feverResume || span;
      if (s.feverEncore === "ready") extendFever(s);
      s.fevers += 1;
      note(s, { type: "feverStart", tables: targets.map((x) => x.id) });
      break;
    }
    case "feverStop":
      if (!s.feverLeft) return state;
      endFever(s, { resume: true });
      break;
    case "finish":
      close(s, "early");
      break;
    default:
      return state;
  }
  if (!s.done && !s.upcoming.length && s.came > 0 && s.tables.every((x) => x.phase === "empty" || x.phase === "cool")) close(s, "clear");
  return s;
}

/** 卓の待ち具合（0〜1。1に近いほど急ぎ）。 */
export function floorUrgency(s, tableId) {
  const table = tableOf(s, tableId);
  if (!table || table.fever) return 0;
  const r = rulesOf(s);
  const ratio = (elapsed, span) => clamp(elapsed / span, 0, 1);
  if (table.call) return ratio(s.t - table.call.since, table.call.until - table.call.since);
  if (table.phase === "order") return ratio(s.t - table.since, orderWait(s));
  if (table.phase === "bill") return ratio(s.t - table.since, r.billGrace);
  return 0;
}

/**
 * 待たせている卓の、残りの猶予（刻み）。注文は怒って帰るまで、頼みは消えるまで、会計は満足が下がり始めるまで。
 * 待たせていない卓は null。
 */
export function floorWaitLeft(s, tableId) {
  const table = tableOf(s, tableId);
  if (!table || table.fever || s.done) return null;
  const r = rulesOf(s);
  if (table.call) return Math.max(0, table.call.until - s.t);
  if (table.phase === "order") return Math.max(0, orderWait(s) - (s.t - table.since));
  if (table.phase === "bill") return Math.max(0, r.billGrace - (s.t - table.since));
  return null;
}

/** くつろいでいる卓の、滞在の残り（1→0）。 */
export function floorStayLeft(s, tableId) {
  const table = tableOf(s, tableId);
  if (!table || table.phase !== "enjoy") return 0;
  const span = table.extended ? rulesOf(s).top : STAY[guestAt(s, table).stay]; // おかわりの一台は、出した時から top
  return clamp((table.stayEnd - s.t) / span, 0, 1);
}

/** くつろいでいる卓の、炭の残り（1→0）。tendFrom を切ったら調整どき。 */
export function floorCoalLeft(s, tableId) {
  const table = tableOf(s, tableId);
  return table && table.phase === "enjoy" ? coalLeft(s, table) : 0;
}
/** 調整どきの卓か（頼まれる前に、自分から炭を整えに行ける）。 */
export const floorTendDue = (s, tableId) => { const table = tableOf(s, tableId); return !!table && tendDue(s, table); };

/** 仕込み中の一台（先に受けた順）。active＝いま手が動いている（同時に slots 台まで）。 */
export function floorMaking(s) {
  const slots = rulesOf(s).slots;
  return s.tables.filter((x) => x.phase === "prep").sort((a, b) => a.since - b.since || a.id - b.id)
    .map((x, i) => ({ tableId: x.id, mix: x.mix, label: mixName(x.mix), left: x.make.left, total: x.make.total, active: i < slots }));
}

/** いまの営業の種類（題と予報）。 */
export function floorPlan(s) {
  const nights = venueOf(s).nights;
  const def = nights[s.night] || nights.usual;
  return { id: def.id, title: byTime(def.title, s.daytime), forecast: byTime(def.forecast, s.daytime) };
}
/** 並んでいるミックス（一覧）。注文（客の order。気分の id だけでもよい）を渡すと、その注文との合い方 rating も付く。 */
export function floorHand(s, order = null) {
  const o = typeof order === "string" ? { wish: order, cooling: coolingOrder(order, s.climate) } : order;
  return s.hand.map((id) => { const ratings = mixRatings(id, o); return { id, name: mixName(id), full: mixFullName(id), single: mixIsSingle(id), flavors: [...MIXES[id].flavors], recipe: mixFlavorNames(id), main: MIXES[id].main, sub: MIXES[id].sub, ratings, rating: o ? ratings[o.wish] : null }; });
}
/** リロードが済むまでの刻み（0 なら並んでいる。0 より大きい間は、ミックスを出せず、リロードも重ねられない）。 */
export const floorShuffleLeft = (s) => Math.max(0, s.shuffleAt - s.t);
/** シャッフルにかかる長さ（刻み）。 */
export const floorShuffleTime = T.shuffle;

/** その卓の、いままでのお代（チャージ・シーシャ・ドリンク・トップ替え）。客がいない卓は null。 */
export function floorBill(s, tableId) {
  const table = tableOf(s, tableId);
  if (!table?.guestId) return null;
  const bill = table.bill || { charge: 0, shisha: 0, drink: 0, top: 0 };
  return { ...bill, total: billTotal(bill) };
}

/** 営業の残り時間（"2:31"。1刻み＝0.5秒）。 */
export function floorTimeLeft(s) {
  const seconds = Math.max(0, Math.ceil((s.length - s.t) * FLOOR_TICK_MS / 1000));
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}

/** 残っている分を再開できるか、1回分のゲージがあるか。 */
export const floorFeverReady = (s) => s.feverResume > 0 || s.fever >= FEVER.cost;

/** はじめの心の声（今いちばん先に見るところ）。 */
export function floorHint(s) {
  if (s.done) return { kind: "done", tableId: null, text: "（終わった……）" };
  if (s.feverLeft > 0) return { kind: "fever", tableId: null, text: "（店じゅうが、いい空気だ。今のうちに回ろう）" };
  const urgent = (list) => list.sort((a, b) => floorUrgency(s, b.id) - floorUrgency(s, a.id))[0];
  const ordering = urgent(s.tables.filter((x) => x.phase === "order"));
  // 手札が空では、注文に応えられない。ほかの用件より先に、リロードを促す
  if (ordering && !s.hand.length && s.t >= s.shuffleAt) return { kind: "reload", tableId: ordering.id, text: "（並べるミックスが無い。リロードしよう）" };
  // 入れ替えの最中は、ミックスを出せない。その間に、ほかの用件へ回る
  if (ordering && s.t >= s.shuffleAt) return { kind: "order", tableId: ordering.id, text: `（${ordering.id}卓、注文を聞かないと）` };
  const calling = urgent(s.tables.filter((x) => x.call));
  if (calling) return { kind: "call", tableId: calling.id, text: `（${calling.id}卓の様子を見にいこう）` };
  const billing = urgent(s.tables.filter((x) => x.phase === "bill"));
  if (billing) return { kind: "bill", tableId: billing.id, text: `（${billing.id}卓のお会計だ）` };
  const tending = s.tables.filter((x) => tendDue(s, x)).sort((a, b) => coalLeft(s, a) - coalLeft(s, b))[0];
  if (tending) return { kind: "tend", tableId: tending.id, text: `（${tending.id}卓、そろそろ炭を見にいこう）` };
  if (ordering) return { kind: "shuffle", tableId: null, text: "（リロード中だ。ほかの卓を見よう）" };
  if (floorFeverReady(s) && s.tables.filter((x) => x.phase === "enjoy").length >= 2) return { kind: "feverReady", tableId: null, text: "（いい空気だ。フィーバー、いける）" };
  if (s.tables.some((x) => x.phase === "prep")) return { kind: "idle", tableId: null, text: "（いま仕込んでる。その間に卓を見ておこう）" };
  return { kind: "idle", tableId: null, text: s.tables.some((x) => x.phase === "enjoy") ? "（いい調子だ。卓の様子を見ておこう）" : "（次のお客さんまで、少し間がある）" };
}

/** 店内の時計（夜は18:00〜22:00、昼は12:00〜16:00）。 */
export function floorClock(s) {
  const minutes = Math.min(240, Math.floor((s.t / s.length) * 240 / 5) * 5);
  return `${(s.daytime ? 12 : 18) + Math.floor(minutes / 60)}:${String(minutes % 60).padStart(2, "0")}`;
}

/**
 * 営業の結果。score＝迎えた組の満足の平均（怒って帰った組は0）。
 * 原価・利益は扱わない（満足と売上だけ）。mixes＝好評だったミックス（平均の満足が高い順）。visitor＝遊びに来た本編の人物（いなければ null）。
 */
const rankOf = (ranks, score, left, groups) => ranks.find((r) => score >= r.min && !(r.id === "S" && (left || !groups))) || ranks[ranks.length - 1];
/**
 * いまの調子（いま締めたら、どの評価か）。見送った組の満足と、いま一台が出ている卓の満足の平均で見る。
 * まだ一台も出していない間は null。next＝一つ上の評価と、そこまでに足りない満足。
 */
export function floorOutlook(s) {
  const moods = [...s.results.map((row) => row.mood), ...s.tables.filter((t) => t.phase === "enjoy" || t.phase === "bill").map((t) => t.mood)];
  if (!moods.length) return null;
  const ranks = venueOf(s).ranks;
  const score = Math.round(moods.reduce((sum, mood) => sum + mood, 0) / moods.length);
  const left = s.results.filter((row) => row.left).length;
  const rank = rankOf(ranks, score, left, moods.length);
  const upper = ranks[ranks.findIndex((r) => r.id === rank.id) - 1] || null;
  return { score, rank: rank.id, stamp: rank.stamp, left, next: upper ? { rank: upper.id, stamp: upper.stamp, need: Math.max(0, upper.min - score), blocked: upper.id === "S" && left > 0 } : null };
}

export function floorResult(s, allowances = 0) {
  const v = venueOf(s);
  const groups = s.results.map((row) => ({ ...row }));
  const score = groups.length ? Math.round(groups.reduce((sum, row) => sum + row.mood, 0) / groups.length) : 0;
  const left = groups.filter((row) => row.left).length;
  // 「大入り」は、怒って帰った組がいない夜だけ。
  const rank = rankOf(v.ranks, score, left, groups.length);
  const sum = (key) => groups.reduce((total, row) => total + (row[key] || 0), 0);
  const mixes = Object.values(s.mixes).map((m) => ({ id: m.id, label: mixName(m.id), n: m.n, avg: Math.round(m.sum / m.n) }))
    .sort((a, b) => b.avg - a.avg || b.n - a.n).slice(0, 3);
  return {
    venue: v.id, night: s.night, title: s.title, sales: s.sales, visitor: s.visitor,
    items: { charge: sum("charge"), shisha: sum("shisha"), drink: sum("drink"), top: sum("top") },
    winterBonus: sum("winterBonus"),
    fans: s.fans, score, rank: rank.id, stamp: rank.stamp, comment: s.staff && rank.staffLine ? rank.staffLine : rank.line,
    // 歩合の上乗せ（売り上手。SBD157）は営業を開いた時の盤で決める。本編の入金も同じ値を使う
    commissionBonus: s.floorPerks?.commission || 0,
    pay: withApplePay(floorVenueShiftPay(v, s.chapter, s.sales, allowances, s.floorPerks?.commission || 0), s.floorPerks?.apple),
    groups, served: groups.filter((row) => !row.left).length, came: groups.length, left,
    stages: Object.fromEntries(MOODS.map((m) => [m.id, groups.filter((row) => row.stage === m.id).length])),
    counts: { ...s.counts }, fevers: s.fevers, shuffles: s.shuffles, streak: s.bestStreak, closing: s.closing, mixes,
  };
}

/** 頼みの言葉（卓の札の短い言葉・言葉で伝わる夜の一言・様子を読む夜の一文）。本編の人物は、その人の口調で頼む（TFL65）。頼みが無い卓は null。 */
export function floorCallLine(s, tableId) {
  const table = tableOf(s, tableId);
  if (!table?.call) return null;
  const call = CALLS[table.call.type];
  const chat = chatAt(s, table.call.chat);
  if (chat) return { label: call.label, said: chat.said, sight: chat.sight };
  const { said, sight } = call.lines[table.call.variant ?? 0];
  const own = ownLine(s, guestAt(s, table), "calls")?.[table.call.type];
  return { label: call.label, said: own?.said || said, sight };
}

/** 日が暮れたか（昼から夜まで通しの店番の後半。TFL62）。 */
export const floorDusk = (s) => s.dusk !== null && s.dusk !== undefined && s.t >= s.dusk;

// ---- チュートリアル（TFL64）: はじめての店番の前に、スミさんが一通りやらせる。客・並ぶミックス・山の順は決めてある ----
// 1卓のフルーティの客には◎が一つ（○も一つ）。2卓のリラックスの客には合う一台が無く、シャッフルすると◎と○が並ぶ。
const TUTORIAL_HAND = Object.freeze(["peachmango", "chocovanilla", "vanillapeach", "caramelnuts", "colamint"]);
const TUTORIAL_DECK = Object.freeze(["grapemint", "watermelonmint", "rosejasmine", "peachtea", "chocobanana", "honeylemon"]);
/** チュートリアルの営業（時間切れ・帰ってしまう客・勝手に出る頼みが無い）。 */
export function createFloorTutorial({ venue = "tonari", chapter = 1, daytime = true } = {}) {
  const s = createFloorNight({ venue, seed: 1, level: 0, chapter, daytime, night: "first" });
  const guest = (id, kindId, wish, say, arrive) => {
    const kind = GUESTS[kindId];
    return { id, kind: kindId, art: kindId, pair: null, name: byTime(kind.name, daytime), party: 1, stay: kind.stay, rank: "plain", trait: kind.trait,
      drinksMax: kind.drinks, look: [kind.look[0]], arrive, order: { wish, quote: WISHES.find((w) => w.id === wish).say[say] } };
  };
  const rest = mixIdsFor(chapter).filter((id) => !TUTORIAL_HAND.includes(id) && !TUTORIAL_DECK.includes(id));
  return Object.assign(s, {
    tutorial: true, title: "段取りのおさらい", length: 9999, visitor: null,
    guests: { g1: guest("g1", "first", "fruit", 0, 2), g2: guest("g2", "reader", "deep", 1, 6) }, upcoming: ["g1", "g2"],
    hand: [...TUTORIAL_HAND], deck: [...TUTORIAL_DECK, ...rest],
  });
}
/**
 * チュートリアルの段取り（スミさんが、その段で起きることを起こす）。cough＝むせる（頼み）／coal＝炭が減る（調整どき）／
 * bill＝会計を頼まれる／fever＝フィーバーの灯りが溜まる。チュートリアルでなければ何もしない。
 */
export function floorTutorialCue(state, cue, tableId = null) {
  if (!state.tutorial || state.done) return state;
  const s = structuredClone(state);
  s.log = [];
  const table = tableId ? tableOf(s, tableId) : null;
  if (cue === "cough" && table?.phase === "enjoy" && !table.call) openCall(s, table, "cough");
  else if (cue === "coal" && table?.phase === "enjoy") table.coalAt = s.t + Math.floor(table.coalSpan * 0.3);
  else if (cue === "bill" && table?.phase === "enjoy") {
    Object.assign(table, { phase: "bill", since: s.t, call: null, line: "お会計、お願いします" });
    noteBillReady(s, table);
  } else if (cue === "fever" && !floorFeverReady(s)) {
    s.fever = FEVER.cost;
    note(s, { type: "feverReady" });
  }
  return s;
}

export const floorOrderWait = orderWait;
export const floorFeverLength = T.fever;
export const floorFeverMax = FEVER.max;
export const floorFeverCost = FEVER.cost;
/** 閉店までこの刻みを切ったら、新しい客は来ない（ラストオーダー）。 */
export const floorLastCall = T.lastCall;
export const floorSlots = T.slots;
export const floorVenueTableCount = (s) => rulesOf(s).tableCount;
export const floorVenueSlots = (s) => rulesOf(s).slots;
/** その営業のシャッフルにかかる刻み（店舗の長さに、スキル「仕事が早い」を掛けたもの）。 */
export const floorVenueShuffleTime = (s) => shuffleTicksOf(s);
/** その営業でフィーバーが広がる卓の数（店舗の数に、スキル「波に乗る」を足したもの）。 */
export const floorFeverTargets = (s) => feverTargetsOf(s);
export const floorVenueFeverLength = (s) => rulesOf(s).fever;
export const floorVenueLastCall = (s) => rulesOf(s).lastCall;
export const floorVenuePrice = (s) => venueOf(s).price;
