import { spendableMoney } from "../core/travel-budget.js";
// シーシャくじ（master_spec #25）。正本データは data/kuji.json（旧版と共通）。
// ボックス制・上位集約。リセマラ防止: 箱の並びは作った時点で確定して保存し、引くたびに先頭から出す。
// 引いた直後に保存するので、結果を見てからのロードでは変わらない。
import { yen, shuffle } from "../core/util.js";
import { DB, displayName } from "../core/data.js";
import { closeSumiRigLoan, rigStageName, SUMI_RIG_RETURN_NOTICE } from "../core/home-rig-pick.js";
import { layers, modal, toast } from "../core/ui.js";
import { shopEl as el, shopDialog } from "./shop-elements.js";
import { portraitOnly } from "../core/portrait-mode.js";
import { treeDom } from "../core/sheet-tree.js";
import { state, save } from "../core/state.js";
import { addMoney } from "../core/stats.js";
import { RAMUNE, giveRamune } from "../core/ramune.js";
import { TOOL_SKINS, RIG_SKINS, MOUTHPIECES, BOND_MOUTHPIECE_BY_ID, rigBackdropName, claimSkin, nextToolSkin, ownsSkin, claimAnySkin, ownsAnySkin } from "../core/tool-skins.js";
import { hosePreview } from "../looks/vertical/hose-preview.js";
import { settleGrowth, firstBOffer, claimFirstB } from "../core/growth.js";
import { SE } from "../core/audio.js";
import { portraitMotion } from "../core/motion-frame.js";
import { addFlavorStock, FLAVOR_BOX_GRAMS, forSale } from "./shop.js";
import { equipmentUse } from "../craft/flavor-guide.js";
import { isCoal, addCoalBoxes, addCoalPieces } from "../core/coal-stock.js";
import { RIO_AWAY_DAY, KUJI_TICKET_MAX, SHOP_TICKET_YEN, kujiTicketsPerDraw } from "../core/rules.js";
import { kujiTickets, grantKujiTickets, spendKujiTickets } from "./kuji-tickets.js";
import { nameParts, reveal, revealMany } from "./kuji-reveal.js";
import { prizeArt, skinSetDescription } from "./kuji-prize-art.js";
import { imgFileUrl } from "../core/img-file.js";
import { kujiMarkUrl } from "../motions/kuji-art.js";
import { growthSkill, SKILL_TUNING } from "../core/growth-effects.js";
import { luckyOrder, rotateB } from "./kuji-luck.js";

// 全等級で購入を共有ロック。表示・セーブには保存しない。
let purchaseLock = null, currentRows = null;

/** その店で今引けるくじ。くじは店ごとに1種類で、章が進むと新しい街の店に上位のくじがある（KJ11）。
 * shop は置いてある店: "home"（地元の本店）・"widehanga"（柚ヶ谷店）・"tokyo"（東京店）・"dubai"（ドバイ店）。
 * 本店は第5章になると、シーシャくじが限定台くじに入れ替わる（data/kuji.json の chapterMin〜chapterMax） */
const grades = (shop = "home") => Object.entries(DB.kuji?.grades || {})
  .filter(([, g]) => (g.shop || "home") === shop && (g.chapterMin || 1) <= (state.chapter || 1) && (state.chapter || 1) <= (g.chapterMax || Infinity))
  .map(([id, g]) => ({ id, ...g }));
/** その店に今くじが置いてあるか（ショップの「シーシャくじ」タブを出すか） */
export const hasKuji = (shop = "home") => grades(shop).length > 0;
/** その店のくじの抽選器の見た目（演出の絵を先に読み込むのに使う） */
export const kujiLooks = (shop = "home") => grades(shop).map((g) => g.machine || "walnut");

function newBox(grade, rotation) {
  const g = rotateB(grade, rotation);
  const order = [];
  g.prizes.forEach((p, i) => { for (let k = 0; k < p.count; k++) order.push(i); });
  // 箱は、作った時の景品と1回の値段を持つ（price）。あとで値段や中身を変えても、引き途中の箱はそのまま引き切れる
  return { order: luckyOrder(shuffle(order), g.prizes, growthSkill(state, "K26"), SKILL_TUNING.kujiLuck), drawn: 0, emptyDay: null, price: g.price,
    version: DB.kuji.meta.version, rotation, prizes: structuredClone(g.prizes), lastOne: structuredClone(g.lastOne) };
}

// v13〜15の箱は共通の景品を同じ位置に残す。セットは旧配色・旧ランクでも柄で照合し、B賞は補充時の顔ぶれを使う。
// 旧C賞の余ったマウスピースはC賞の単品と炭へ、葉の重複分は新しいA賞へ振り替える。
function migrateSkinPrizes(box, grade) {
  const prizes = rotateB(grade, box.rotation).prizes;
  if (box.order.length !== grade.boxSize) return false;
  const key = p => p.mouthpieceId ? "set:" + p.mouthpieceId
    : [p.rank, p.type, p.equipId || p.skinId || p.coalId || p.flavorId || p.name].join(":");
  const indices = new Map(prizes.map((p, i) => [key(p), i]));
  const left = prizes.map(p => p.count);
  const order = box.order.slice();
  const newAwards = [];
  const replacements = [];
  for (const [pos, index] of box.order.entries()) {
    const old = box.prizes[index];
    const i = indices.get(key(old));
    if (left[i]) {
      order[pos] = i;
      left[i]--;
    } else if (old.flavorId) newAwards.push(pos);
    else replacements.push(pos);
  }
  // 先に旧機材と旧単品の枠を同じ賞で埋め、追加のA賞だけを葉の枠に回す。
  for (const pos of [...replacements, ...newAwards]) {
    const rank = box.prizes[box.order[pos]].type === "skin" ? "C" : "A";
    const i = prizes.findIndex((p, n) => left[n] && p.rank === rank);
    if (i < 0) return false;
    order[pos] = i;
    left[i]--;
  }
  box.order = order;
  box.prizes = structuredClone(prizes);
  box.version = DB.kuji.meta.version;
  return true;
}

/** 箱の状態。引き切ってから refillDays 経ったら新しい箱に入れ替わる */
function boxOf(g) {
  let b = state.kuji[g.id];
  const refill = DB.kuji.meta?.refillDays || 3;
  // 既存セーブの20/12枚箱は順番も景品もそのまま。引き切った次の補充から現行の枚数へ。
  let rotation = 0;
  if (b && b.drawn >= b.order.length && b.emptyDay != null && state.day - b.emptyDay >= refill) {
    // v10の本店は最初の5種と同じなので、次の顔ぶれから。単品がミントだけの旧箱は初回分から。
    if (Number.isSafeInteger(b.rotation) && b.rotation >= 0) rotation = b.rotation + 1;
    else if (b.version === 10 && g.id === "g1000") rotation = 1;
    b = null;
  }
  // 値段と中身を変える前（KJ17・2026-11-11 より前）に作った箱は price を持たない。まだ1枚も引いていなければ今の箱に入れ替え、
  // 引き途中なら、その箱の景品と当時の値段（priceWas）のまま引き切る（安くなった値段で前の中身を引いて、お金が増えないように）。
  // もっと古い箱（景品の控えを持たない12枚・20枚の箱）は今までどおりそのまま残し、値段だけ当時のものにする
  if (b && b.price == null && b.prizes && g.priceWas && b.drawn === 0) b = null;
  if (b?.version >= 13 && b.version < 16 && b.prizes && migrateSkinPrizes(b, g)) save();
  // 未開封の旧版を入れ替える。v9で値段が戻った限定台くじは1万円の旧箱も対象。
  // （引き途中なら、その箱の景品のまま引き切る）。景品の控えを後から付けた古い箱（version 1）はそのまま
  if (b && (b.price === g.price || g.limited) && b.prizes && b.drawn === 0 && b.version >= 2 && b.version < (DB.kuji.meta?.version || 0)) {
    // 補充済みならB賞はその回の顔ぶれを保つ。
    if (Number.isSafeInteger(b.rotation) && b.rotation >= 0) rotation = b.rotation;
    b = null;
  }
  if (!b) { b = state.kuji[g.id] = newBox(g, rotation); save(); }
  if (b.price == null) { b.price = g.priceWas || g.price; save(); }
  if (!b.prizes) {
    const original = DB.kuji.legacyGrades?.[g.id] || g;
    b.prizes = structuredClone(original.prizes);
    b.lastOne = structuredClone(original.lastOne);
    b.version = 1;
    save();
  }
  return b;
}

const duplicateCash = (gear, prize) => gear && !gear.unsellable && gear.sell_price > 0 ? gear.sell_price : Math.round((prize.sell || 0) * 0.5);

// セットの玉がなかった旧箱だけ、引き切るまで機材に従来の限定色が付く。
const usesLegacyABonus = box => box.version < 13;

// 旧版のB賞や別の店で手に入れたスキンも同じ所持記録で判定する。
const isSkinSet = p => p.type === "skin" && p.rank === "A";
const skinPrizeIds = p => p.mouthpieceId ? [p.skinId, p.mouthpieceId] : [p.skinId];
const missingSkins = p => skinPrizeIds(p).filter(id => !ownsSkin(state, id));

function skinPrizeStatus(p, remaining) {
  const missing = missingSkins(p);
  if (!missing.length) return remaining ? `所持済み・フラット炭${p.dupeCoal}個に交換` : "所持済み";
  if (!remaining || !p.mouthpieceId || missing.length !== 1) return "";
  const skin = TOOL_SKINS[missing[0]] || MOUTHPIECES[missing[0]];
  return `未所持の「${skin.name}」を獲得`;
}

function grantSkinPrize(prize) {
  const missing = missingSkins(prize);
  if (!missing.length) {
    const n = addCoalPieces("flat_charcoal", prize.dupeCoal);
    return {
      dupText: n ? `所持済みのため フラット炭を${n}個受け取った` : "所持済み フラット炭の在庫は上限です",
      dupShort: n ? `炭+${n}` : "炭上限",
    };
  }
  for (const id of missing) claimSkin(state, id);
  if (prize.mouthpieceId && missing.length === 1) {
    const id = missing[0];
    const name = TOOL_SKINS[id] ? `限定色「${TOOL_SKINS[id].name}」` : `マウスピース「${MOUTHPIECES[id].name}」`;
    return { desc: `${name}を手に入れ セットが揃った` };
  }
  return null;
}

// キャラマウスピース特典（v17・2027-01-02）。A賞セット本体の被り判定とは分け、
// 特典だけが被っても追加補償は出さない（1柄5,000円相当のコレクション参考価値、売却不可）。
// 柚ヶ谷のくじは第5章から、未所持の柄を順に復刻取得できる（rerunIds）。
const charBonusOf = p => p.characterMouthpieceBonus || null;
const charTipItem = id => DB.kuji?.characterMouthpieces?.items?.[id];
const pendingCharTips = () => state.flags._kuji_tool_skins?.pendingCharacterMouthpieces || {};
const hasCharTip = id => ownsSkin(state, id) || pendingCharTips()[id] === true;

function resolveCharBonus(p) {
  const bonus = charBonusOf(p);
  if (!bonus) return null;
  const rerun = (state.chapter || 1) >= (bonus.rerunFromChapter ?? Infinity);
  const candidates = [bonus.primary, ...(rerun ? bonus.rerunIds || [] : [])];
  return candidates.find(id => id && charTipItem(id) && !hasCharTip(id)) ?? null;
}

// 明細と当選札に出す絵と名前。まだ登場しない章の人の柄は、誰の何かを伏せる。
function charTipView(id) {
  const item = charTipItem(id), tip = BOND_MOUTHPIECE_BY_ID[id];
  if (!item || !tip || (state.chapter || 1) < item.debutChapter) return { title: "謎のマウスピース" };
  return { title: `${displayName(item.characterId, state)}のマウスピース`, pattern: tip.name, image: tip.image };
}

// 未登場キャラの柄は獲得予約として保存し、登場章に着いた時点で解放する。
function releasePendingCharTips() {
  const pending = state.flags._kuji_tool_skins?.pendingCharacterMouthpieces;
  if (!pending) return;
  for (const id of Object.keys(pending)) {
    const item = charTipItem(id);
    if (!item || (state.chapter || 1) >= item.debutChapter) {
      if (item) claimSkin(state, id);
      delete pending[id];
    }
  }
}

function grantCharBonus(prize) {
  const id = resolveCharBonus(prize);
  if (!id) return null;
  const item = charTipItem(id);
  if ((state.chapter || 1) < item.debutChapter) {
    const record = state.flags._kuji_tool_skins ??= { unlocked: {} };
    (record.pendingCharacterMouthpieces ??= {})[id] = true;
    return { id, ...charTipView(id), note: `第${item.debutChapter}章で使えるようになる` };
  }
  claimSkin(state, id);
  return { id, ...charTipView(id) };
}

/** 景品を実体化。goods は売れる小物、flavor は手持ちに加わる、台・機材（equipId）は持ち物に入る、consumable（旧箱）は演出のみ。
 * 機材は同じ物を二つ持てないので、持っている物が当たったら中古買い取りの額をお金で渡す（非売品で買い取りの無い台は景品評価の半額）。
 * くじ限定の台（kuji_only・KJ05）は売れないので、持っていたらお金ではなく、そのくじ1回分のくじ券（限定台くじの新箱は40枚・GCH25）に替える（上限を超える分は渡さない）。
 * 戻り値は渡した額か、券の枚数やスキンの受取内容など札への追記。追記がなければ null。 */
function grant(prize, price = 0) {
  if ((prize.rank === "A" || prize.rank === "C") && prize.type === "skin") {
    // 特典はセットの説明や炭との交換の文に混ぜず、札に絵つきで別に出す。
    const base = grantSkinPrize(prize), charBonus = grantCharBonus(prize);
    return charBonus ? { ...base, charBonus } : base;
  }
  if (prize.type === "coal") {
    const n = addCoalPieces(prize.coalId, prize.pieces);
    if (n === prize.pieces) return null;
    return { desc: n ? `在庫の上限まで${n}個受け取った` : "炭の在庫は上限です" };
  }
  // 炭は消耗品（COAL01）。何度当たっても箱（boxes・無ければ1箱）が在庫に加わる
  if (prize.equipId && isCoal(prize.equipId)) {
    addCoalBoxes(prize.equipId, Number.isInteger(prize.boxes) && prize.boxes > 0 ? prize.boxes : 1);
    return null;
  }
  if (prize.equipId) {
    if (!state.owned.includes(prize.equipId)) { state.owned.push(prize.equipId); return null; }
    const gear = DB.equipById?.[prize.equipId];
    if (gear?.kuji_only) return { dupTicket: grantKujiTickets(kujiTicketsPerDraw(price), "kuji_dupe") };
    const cash = duplicateCash(gear, prize);
    if (cash) addMoney(cash);
    return cash;
  }
  if (prize.type === "flavor" && prize.flavorId) {
    addFlavorStock(prize.flavorId, prize.grams ?? FLAVOR_BOX_GRAMS);
    return null;
  }
  if (prize.type === "flavor" && prize.flavors) {
    for (const leaf of prize.flavors) addFlavorStock(leaf.id, leaf.grams);
    return null;
  }
  if ((prize.type === "goods" || prize.type === "stand") && prize.sell) state.goods.push({ name: prize.name, sell: prize.sell });
  return null;
}
/** 持っていた機材をお金に替えた時は、結果の札にその額を出す */
const yen2 = (n) => `¥${Math.round(n).toLocaleString("ja-JP")}`;
const withDupe = (prize, cash) => cash == null ? prize : typeof cash === "object" ? { ...prize, ...cash } : { ...prize, dupCash: cash };
/** 結果の札に出す重複の文を賞に添える（dupText＝1回引きの札の文、dupShort＝連続の小さい札の短い表記。見せ方は kuji-reveal.js） */
const noted = (prize) => prize.dupCash == null && prize.dupTicket == null ? prize : { ...prize,
  dupText: prize.dupTicket == null ? `持っているので 中古買い取りの${yen(prize.dupCash)}を受け取った`
    : prize.dupTicket > 0 ? `持っているので くじ券を${prize.dupTicket}枚受け取った` : `持っている（くじ券は${KUJI_TICKET_MAX}枚まで）`,
  dupShort: prize.dupTicket == null ? yen(prize.dupCash) : prize.dupTicket > 0 ? `券+${prize.dupTicket}` : "券上限" };

/** ラストワン賞の付与。新箱はスキン（NIGHTSIDE「黒宵」）、引き途中の旧箱は従来の装備＋経過措置で新スキンも併せて渡す。
 * スキンは二つ持てないので、取得済みなら代替金（旧ラストワンの売値と同額）を渡す。経過措置分に代替金は出さない。
 * 限定台くじは、従来の紅玉ストレートに台の外観「漆夜」を添える。 */
function grantLastOne(g, box, price) {
  const lo = box.lastOne;
  if (!lo || box.lastOneGranted) return [];
  box.lastOneGranted = true;
  if (lo.type === "skin") {
    if (ownsAnySkin(state, lo.skinId)) {
      const cash = lo.sell || 0;
      if (cash) addMoney(cash);
      return [{ ...lo, dupText: `もう持っているので 代替金の${yen2(cash)}を受け取った` }];
    }
    // IDが不正な時も札だけは出す（代替金は出さない）。
    claimAnySkin(state, lo.skinId);
    return [{ ...lo }];
  }
  // 旧所持者の判定があるため、機材を所持品へ追加する前に外観を記録する。
  const skin = lo.equipId === "ruby_straight" && claimAnySkin(state, "shitsuya");
  const award = skin ? { ...lo, rigSkin: skin.id } : lo;
  const extras = [withDupe(award, grant(lo, price))];
  const current = DB.kuji.grades[g.id]?.lastOne;
  if (current?.type === "skin" && claimAnySkin(state, current.skinId)) extras.push({ ...current });
  return extras;
}

/** 旧ラストワン装備 → 対応する黒宵スキン。旧装備はそのまま残す（没収なし） */
const RETRO_LAST_ONE_SKINS = Object.freeze({
  nightside_premier_hagal: "kokugen",
  yuzuba_amaburst: "koei",
  indigo_lid: "yoikan",
  desert_phunnel: "gensho",
});

/** 遡及付与は一度だけ。降格で通常賞に戻った旧装備（プレミアハガル・砂金ファンネル）を
 * 更新後に引いた分まで対象にすると、ラストワン限定の別入手経路になってしまうため。 */
function migrateRetroLastOneSkins() {
  if (state.flags._kuji_last_one_retro_v1) return;
  state.flags._kuji_last_one_retro_v1 = true;
  for (const [equipId, skinId] of Object.entries(RETRO_LAST_ONE_SKINS)) {
    if (state.owned.includes(equipId)) claimAnySkin(state, skinId);
  }
}

const RANKS = ["S", "A", "B", "C"];
/** その箱に残っている玉の数（景品の番号ごと）。引き途中の箱は、その箱を作った時の景品（box.prizes）で数える */
function leftOf(box) {
  const left = box.prizes.map(() => 0);
  for (const i of box.order.slice(box.drawn)) left[i] += 1;
  return left;
}
/** 一度に引ける玉の数の上限（連続の演出は10個まで並べる） */
export const KUJI_BATCH_MAX = 10;

/** 賞の印（演出の玉と同じ色に、等級の文字。ラストワンは黒地に星） */
const ballImg = (rank) => el(`img.kuji-ball.rank-${rank}`, { src: kujiMarkUrl(rank), alt: "", draggable: "false", decoding: "async" });

/** 名前を「・」でつなぐ。どれも同じ書き添え（「（お試し10g）」など）で終わる時は、外して最後に「各お試し10g」と1回だけ書く。
 * out[i] が true の景品（もう出た物）は薄くする */
function nameList(names, out) {
  const tail = names.length > 1 && /（[^（）]+）$/.exec(names[0])?.[0];
  const same = tail && names.every((n) => n.endsWith(tail));
  const parts = [];
  names.forEach((name, i) => {
    if (i) parts.push("・");
    parts.push(el(`span.kuji-prize-name${out[i] ? ".is-out" : ""}`, { text: same ? name.slice(0, -tail.length) : name }));
  });
  if (same) parts.push(el("span.kuji-prize-each", { text: ` 各${tail.slice(1, -1)}` }));
  return parts;
}

/** 当たる物の一覧に書く、短い名前のまとまり（GCH26・2026-12-04 オーナー「賞のやつは各種お試しフレーバーとか簡略化する　全部書くと長いから」）。
 * 同じ賞にお試しの葉（10g以下の1種）が2つ以上あれば「お試しの葉 5g」、台以外の機材（ハガル・HMD・炭）が2つ以上あれば「各種機材」に
 * まとめる。セットが複数あれば種類数と量にまとめ、台・小物は名前のまま。全部の名前は「?」の案内に載せる。戻り値は [{ name, out }]（out＝まとめた物が全部もう出た） */
function shortPrizes(list, rest) {
  if (list.length > 1 && list.every(({ p }) => p.flavors?.length)) {
    const set = list[0].p.flavors;
    return [{ key: "sets", name: `${set.length}種セット 各${set[0].grams}g`, out: list.every(({ i }) => !rest[i]) }];
  }
  // 同じ量の葉（1種ずつ）は「お試しの葉 5g」（10g以下）か「各種フレーバー 50g」のように量で1つにまとめる（GCH28: 高いくじほど量が多い）
  const kind = ({ p }) => p.type === "skin" ? (isSkinSet(p) ? "set" : "single")
    : p.type === "coal" ? "coal"
    : p.type === "flavor" && p.flavorId ? `leaf:${p.grams ?? 50}` : p.type === "equip" ? "equip" : "";
  const labels = { equip: "各種機材", set: "スキンセット", single: "単品スキン", coal: "炭" };
  const label = (k) => labels[k] || (Number(k.slice(5)) <= 10 ? `お試しの葉 ${k.slice(5)}g` : `各種フレーバー ${k.slice(5)}g`);
  const groups = [];
  for (const item of list) {
    const k = kind(item), many = k && list.filter((x) => kind(x) === k).length > 1;
    const key = many ? k : `#${item.i}`;
    const group = groups.find((x) => x.key === key) || groups[groups.push({ key, name: many ? label(k) : item.p.name, out: true }) - 1];
    group.out &&= !rest[item.i];
  }
  return groups;
}

// 表紙と明細はボウル・HMDを優先。箱の並びと残数の参照先（i）は変えない。
const rankItems = (box, rank) => box.prizes.flatMap((p, i) => {
  if (p.rank !== rank) return [];
  const gear = DB.equipById?.[p.equipId];
  const kind = gear?.type === "bowl" ? "ボウル" : gear?.type === "hms" ? "HMD" : "";
  return [{ p, i, gear, kind }];
});

// 葉は箱の控えにある実際のg数を店の通常価格で換算する。引き途中の旧箱も当時の量のまま。
function flavorValueText(prize) {
  const leaves = prize.flavors || (prize.flavorId ? [{ id: prize.flavorId, grams: prize.grams ?? FLAVOR_BOX_GRAMS }] : []);
  if (!leaves.length) return "";
  let weight = 0, value = 0;
  for (const { id, grams } of leaves) {
    const price = DB.flavorById[id]?.price;
    if (!price || !grams) return "";
    weight += grams;
    value += price * grams / FLAVOR_BOX_GRAMS;
  }
  return (leaves.length > 1 ? `合計${weight}g・` : "") + yen2(value) + "相当";
}

/** 賞ごとの明細。陳列中の箱だけを読み、引き途中の旧箱でも景品と残りの数を一致させる。 */
function showLineup(g, box, initial) {
  const sheet = portraitOnly();
  const rest = leftOf(box);
  const ranks = RANKS.filter(rank => box.prizes.some(p => p.rank === rank));
  const catalog = el("div.kuji-catalog");
  const tabs = ranks.map(rank => el("button.kuji-catalog-tab", {
    dataset: { test: `kuji-catalog-${rank}` }, onclick: () => select(rank),
  }, [ballImg(rank), `${rank}賞`]));
  function select(rank) {
    SE.select();
    tabs.forEach((tab, i) => tab.setAttribute("aria-pressed", String(ranks[i] === rank)));
    catalog.className = sheet ? `rs-blk rs-col s-kuji-catalog s-rank-${rank}` : `kuji-catalog rank-${rank}`;
    // A賞は4組のセットのすぐ下で、ハガルの容量や特性を見比べられるようにまとめる。
    const priority = ({ p, gear, kind }) => isSkinSet(p) ? 3 : gear?.type === "bowl" ? 2
      : Number(!!kind || p.type === "skin" || p.type === "coal");
    const list = rankItems(box, rank).sort((a, b) => priority(b) - priority(a));
    const items = list.map(({ p, i, gear, kind }) => {
      const skinInfo = p.type === "skin" && skinPrizeStatus(p, rest[i]);
      // 引き終わったセットには、次に付くはずの復刻の柄を出さない。
      const charBonusId = rest[i] ? resolveCharBonus(p) : null, charTip = charBonusId && charTipView(charBonusId);
      const coal = isCoal(p.equipId);
      const price = gear && forSale(gear, state.chapter) && gear.buy_price > 0
        ? `${coal ? "1箱" : "定価"} ${yen2(gear.buy_price)}` : flavorValueText(p);
      const each = p.flavors?.length && p.flavors.every(f => f.grams === p.flavors[0].grams) && p.name.includes(`各${p.flavors[0].grams}g`);
      const finish = RIG_SKINS[gear?.id];
      const backdrop = finish?.finish && rigBackdropName(gear.id);
      const contents = finish?.finish ? `${rigStageName(gear.id)} ＋ ${gear.kuji_only ? "限定" : ""}スキン「${finish.name}」`
        : gear ? equipmentUse(gear).use
        : p.flavors?.map(({ id, grams }) => {
          const name = DB.flavorById[id]?.short_name || id;
          return each ? name : `${name} ${grams}g`;
        }).join("・");
      const owned = gear && !coal && state.owned.includes(gear.id);
      const cash = rest[i] && owned && !gear.kuji_only && duplicateCash(gear, p);
      return el(`div.kuji-catalog-item${list.length === 1 ? ".is-single" : ""}${rest[i] ? "" : ".is-out"}`, [
        el("span.kuji-lineup-art", [prizeArt(p, 96, sheet)]),
        el("div.kuji-catalog-copy", [
          el(sheet ? "span.kuji-catalog-name" : "b.kuji-catalog-name", { text: p.name }),
          p.type === "skin" ? el("small.kuji-catalog-contents", { text: isSkinSet(p) ? skinSetDescription(p) : p.desc }) : null,
          p.type === "coal" ? el("small.kuji-catalog-contents", { text: p.desc }) : null,
          contents ? el("small.kuji-catalog-contents", { text: contents }) : null,
          backdrop ? el("small.kuji-catalog-contents", { text: `撮影背景「${backdrop}」${ownsSkin(state, gear.id) ? "解放済み" : ""}` }) : null,
          el("div.kuji-catalog-meta", [
            kind ? el("span.kuji-catalog-kind", { text: kind }) : null,
            price ? el("span.kuji-catalog-price", { text: price }) : null,
            el("span.kuji-catalog-left", { text: `残り ${rest[i]}/${p.count}` }),
          ]),
          p.bonusTickets ? el("span.kuji-catalog-owned", { text: `くじ券${p.bonusTickets}枚付き` }) : null,
          skinInfo ? el("span.kuji-catalog-owned", { text: skinInfo }) : null,
          charBonusOf(p) ? el(`div.kuji-char-bonus${charTip ? "" : ".is-claimed"}`, [
            charTip?.image ? el("img.kuji-mouthpiece-art", { src: charTip.image, alt: "" }) : null,
            el("div.kuji-char-copy", [
              el("b", { text: charTip ? "キャラクター特典" : "キャラクター特典 所持済み" }),
              charTip ? el("div.kuji-char-name", [charTip.title, charTip.pattern ? el("span.kj-nowrap", { text: `「${charTip.pattern}」` }) : null]) : null,
              charTip ? el("small", { text: `${yen2(DB.kuji.characterMouthpieces.referenceValue)}相当・売却不可` }) : null,
            ]),
          ]) : null,
          owned ? el("span.kuji-catalog-owned", { text: cash ? `所持済み・当選で${yen2(cash)}` : "所持済み" }) : null,
        ]),
      ]);
    });
    const ramune = rank === "S" && RAMUNE[g.firstSRamune];
    if (ramune) {
      const received = state.flags._kuji_s_ramune?.[g.id];
      items.unshift(el(`div.kuji-first-s${received ? ".is-claimed" : ""}`, [
        el("img.kuji-ramune-art", { src: ramune.image, alt: "" }),
        el("div.kuji-ramune-copy", [
          el("b", { text: `S賞初回　${ramune.name} ×1` }),
          el("small", { text: received ? "受け取り済み" : `体力が減ったら持ち物から使える 大会中は使用不可 ${ramune.effect}` }),
        ]),
      ]));
    }
    const skins = rank === "A" && usesLegacyABonus(box) && g.aSkins;
    if (skins?.length) {
      const tools = skins.every(id => RIG_SKINS[id]) ? "ホースとトング 台" : "ホースとトング";
      const next = nextToolSkin(state, g);
      items.unshift(el("div.kuji-skins", [
        el("b", { text: `A賞特典　${tools}のスキン` }),
        ...skins.map(id => {
          const skin = TOOL_SKINS[id];
          const received = ownsSkin(state, id);
          const backdrop = rigBackdropName(id);
          return el(`div.kuji-skin${received ? ".is-claimed" : skin === next ? ".is-next" : ""}`, [
            el("span.kuji-skin-art", { html: hosePreview(skin) }),
            el("div.kuji-skin-copy", [
              el("b", { text: skin.name }),
              el("small", { text: received ? "受取済み" : skin === next ? `次の${rank}賞` : "未所持" }),
            ]),
            backdrop ? el("small.kuji-skin-backdrop", { text: `撮影背景「${backdrop}」` }) : null,
          ]);
        }),
      ]));
    }
    const bonus = rank === "B" && firstBOffer(g);
    if (bonus) {
      const status = bonus.received ? "受け取り済み" : bonus.xp ? `基本経験値 ${bonus.xp}` : "レベル上限に到達";
      items.unshift(el(`div.kuji-first-b${bonus.received ? ".is-claimed" : ""}`, [
        el("small", { text: "EXP" }),
        el("b", { text: "初回特典" }), el("span", { text: status }),
      ]));
    }
    catalog.replaceChildren(...items);
  }
  select(initial);
  shopDialog({ title: "景品ラインナップ",
    body: el("div.kuji-catalog-page", [el("div.kuji-catalog-tabs", tabs), catalog]),
    options: [{ label: "閉じる", value: null, primary: true, test: "kuji-lineup-close" }] });
}

/** 縦画面の景品カード。ボウル・HMDは2種を大きく見せ、売り切れた賞も明細を開ける。 */
function lineupCard(g, box, rank, list, rest, names, header) {
  const available = list.filter(({ i }) => rest[i]);
  const pool = available.length ? available : list;
  const gear = pool.filter(item => item.kind);
  const set = pool[0].p.flavors;
  const skins = pool.filter(({ p }) => p.type === "skin");
  const leaves = pool.filter(({ p }) => p.flavorId);
  const coal = pool.filter(({ p }) => p.type === "coal");
  const equipment = pool.filter(({ p }) => p.equipId);
  const bowl = equipment.find(item => item.gear?.type === "bowl");
  const samples = skins.length ? [skins[0], bowl || equipment[0] || leaves[0] || coal[0] || skins[1]].filter(Boolean)
    : gear.length ? gear.slice(0, 2) : pool.slice(0, set ? 1 : 3);
  const groups = available.length ? names.filter(n => !n.out) : names;
  const first = groups[0].name;
  // 表紙は2行。詰め合わせの内訳、機材の正式名などは明細で読む。
  const grams = groups.length === 1 && groups[0].key.startsWith("leaf:") ? pool[0].p.grams ?? 50 : 0;
  const countBalls = items => items.reduce((n, { i, p }) => n + (available.length ? rest[i] : p.count), 0);
  const skinCount = countBalls(skins);
  const label = rank === "A" && skins.length ? (equipment.length
    ? `機材${countBalls(equipment)}玉\nスキン${skinCount}組` : `スキンセット\n残り${skinCount}組`)
    : coal.length ? [skins.length && `スキン${skinCount}玉`, [leaves.length && `葉${leaves[0].p.grams}g`, `炭${countBalls(coal)}玉`].filter(Boolean).join("・")].filter(Boolean).join("\n")
    : skins.length && leaves.length ? `スキン${skinCount}玉\n葉${leaves.length}種・${leaves[0].p.grams}g`
    : skins.length ? `単品スキン\n残り${skinCount}玉`
    : groups[0].key === "sets" ? `${set.length}種セット\n各${set[0].grams}g・${pool.length}通り`
    : grams ? `${pool.length > 1 ? pool.length + "種から1つ" : "残り1種"}\n${grams <= 10 ? "お試し" : ""}${grams}g`
    : gear.length && pool.length > 1 ? [...new Set(gear.map(item => item.kind))].join("・") + (gear.length < pool.length ? "\nほか" : "")
    : groups.length === 1 ? first
    .replace(/セット（(各.+)）$/, "\n$1")
    .replace(/（(\d+g)）$/, "\n$1")
    : samples[0].p.type === "stand" ? "シーシャ台・機材"
    : `${first.replace(/（.*$/, "")} ほか`;
  const skin = rank === "A" && usesLegacyABonus(box) && available.length && nextToolSkin(state, g);
  const art = p => prizeArt(p, 72, portraitMotion() && portraitOnly());
  return el("button.kuji-lineup", {
    dataset: { test: `kuji-${g.id}-lineup-${rank}` },
    onclick: () => showLineup(g, box, rank),
  }, [
    ...header,
    el("span.kuji-lineup-art", samples.map(({ p }) => art(p))),
    skin ? el("span.kuji-prize-names", [
      "機材ほか",
      el("span.kuji-skin-offer", { text: "スキン付き", style: { "--tone": skin.base } }),
    ]) : el("span.kuji-prize-names", { text: label }),
  ]);
}

/** S賞は上の舞台に、A〜C賞は賞ごとに並べる。ラストワン賞は条件のみ。 */
function prizeRows(g, box, rest) {
  const rows = RANKS.slice(1).filter((rank) => box.prizes.some((p) => p.rank === rank)).map((rank) => {
    const list = rankItems(box, rank);
    const left = list.reduce((n, { i }) => n + rest[i], 0), total = list.reduce((n, { p }) => n + p.count, 0);
    const names = shortPrizes(list, rest);
    const header = [ballImg(rank), el("b.kuji-prize-rank", { text: `${rank}賞` }), el("span.kuji-prize-left", { text: `${left}/${total}` })];
    const content = portraitMotion() ? [lineupCard(g, box, rank, list, rest, names, header)]
      : [...header, el("span.kuji-prize-names", nameList(names.map((x) => x.name), names.map((x) => x.out)))];
    return el(`li.kuji-prize.rank-${rank}${left ? "" : ".is-out"}`, { dataset: { rank } }, content);
  });
  // ラストワン賞は中身を伏せたまま、もらえる条件だけ短く（2026-12-03 オーナー「()での説明周りくどい」）
  if (box.lastOne) {
    const sheet = portraitMotion() && portraitOnly();
    const left = box.drawn < box.order.length ? 1 : 0;
    rows.push(el(`li.kuji-prize.rank-LAST${left ? "" : ".is-out"}`, { dataset: { rank: "LAST" } }, [
      ballImg("LAST"), el(sheet ? "div.kuji-prize-rank" : "b.kuji-prize-rank", { text: "ラストワン賞" }),
      el(sheet ? "div.kuji-prize-left" : "span.kuji-prize-left", { text: `${left}/1` }),
      el(sheet ? "div.kuji-prize-names" : "span.kuji-prize-names", { text: "最後の1玉を引いた人にもう1つ" }),
    ]));
  }
  return el("ul.kuji-prizes", { dataset: { test: `kuji-prizes-${g.id}` }, "aria-label": "当たる物" }, rows);
}

/** くじを置いている店の呼び名（バナーの上の小さな札） */
const SHOP_LABEL = { home: "本店", widehanga: "柚ヶ谷店", tokyo: "東京店", dubai: "ドバイ店" };

// 売り場ではポスターの横に箱のS賞を展示する。絵も帯も押すと明細を開く。
function banner(g, box, { name, price, left, size, empty, refillIn, old, shop, help }) {
  const rest = leftOf(box);
  const tops = box.prizes.map((p, i) => ({ p, i })).filter(({ p }) => p.rank === "S");
  const many = tops.length > 1;
  const poster = portraitMotion();
  const art = poster ? el("div.kuji-poster", [
    el("img.kuji-logo", { src: imgFileUrl("ui/kuji/lottery-logo.svg"), alt: "シーシャくじ" }),
    el("img.kuji-drum", { src: imgFileUrl("ui/kuji/lottery-drum.svg"), alt: "" }),
  ]) : null;
  const displayClass = poster ? "kuji-showpiece" : "kuji-pickup-art";
  const prizes = tops.length ? el(`div.${displayClass}${many ? ".many" : ""}`, tops.slice(0, 3).map(({ p, i }) =>
    el(`span.kuji-pickup-item${rest[i] ? "" : ".is-out"}`, [
      prizeArt(p, many ? 88 : 132, poster && portraitOnly()),
      !poster && many ? el("small.kuji-pickup-name", nameParts(p.name, el)) : null,
    ]))) : null;
  const sLeft = tops.reduce((n, { i }) => n + rest[i], 0), sTotal = tops.reduce((n, { p }) => n + p.count, 0);
  const ribbon = el(`div.kuji-top-prize${sLeft ? "" : ".is-out"}`, [
    el("span.kuji-top-tag", { text: "大当たり" }),
    el("b.kuji-top-rank", { text: "S賞" }),
    el("span.kuji-top-name", { text: many ? `くじ限定の台 ${tops.length}種` : tops[0]?.p.name || "" }),
    el("span.kuji-top-left", { text: sLeft ? `残り ${sLeft}/${sTotal}` : "出た！" }),
  ]);
  // ラストワン賞は絵の右上の小さな札（中身は伏せる）。次が最後の1玉の時だけ、ゲージの上に目立つ一行を出す
  const lastOne = box.lastOne && !empty ? el("span.kuji-lastone", [el("b", { text: "ラストワン賞" }), el("small", { text: "シークレット" })]) : null;
  const note = empty ? el("p.kuji-refill", { text: `あと${refillIn}日で玉を入れ替える` })
    : box.lastOne && left === 1 ? el("p.kuji-lastcall", { text: "次が最後の1玉！" }) : null;
  const gauge = el("div.kuji-box", [
    el("span.kuji-box-label", { text: "玉の残り" }),
    el("span.kuji-gauge", { role: "meter", "aria-label": "玉の残り", "aria-valuemin": "0", "aria-valuemax": String(size), "aria-valuenow": String(Math.max(0, left)), "aria-valuetext": `残り ${Math.max(0, left)}/${size}` },
      [el("i.kuji-gauge-fill", { style: { width: `${Math.round(Math.max(0, left) / (size || 1) * 1000) / 10}%` } })]),
    el("span.kuji-box-count", { text: empty ? "売り切れ" : `${left}/${size}` }),
  ]);
  const head = el("div.kuji-banner-head", [
    !poster ? el("span.kuji-pickup", { text: "PICK UP" }) : null,
    el("b.kuji-name", { text: poster && name === "シーシャくじ" ? SHOP_LABEL[shop] || name : name }),
    el("span.kuji-price", { text: `1回 ${yen2(price)}` }),
    help,
  ].filter(Boolean));
  // ガラガラと同じ色の玉を、まだ箱に残っている賞だけ舞台に浮かべる。
  const orbit = poster && !empty ? el("div.kuji-orbit",
    RANKS.filter(rank => box.prizes.some((p, i) => p.rank === rank && rest[i])).map(rank => el(`i.kuji-ball.rank-${rank}`))) : null;
  const hero = el("div.kuji-hero", [
    el("span.kuji-shop", { text: `Dr.fookah ${SHOP_LABEL[shop] || ""}`.trim() }), lastOne, art, orbit, prizes,
  ].filter(Boolean));
  const display = poster && tops.length ? [el("button.kuji-display", {
    dataset: { test: `kuji-${g.id}-lineup-S` }, onclick: () => showLineup(g, box, "S"),
  }, [hero, ribbon])] : [hero, ribbon];
  return el(`div.kuji-banner${empty ? ".is-empty" : ""}`, [
    head,
    ...display,
    note,
    old ? el("small.kuji-oldbox", { text: `次の入れ替えから${g.boxSize}玉${price !== g.price ? `・1回${yen(g.price)}` : ""}` }) : null,
    gauge,
  ].filter(Boolean));
}

/** 選んでいる回数（くじごと・画面の中だけ。保存しない）。引いた後も同じ回数のまま（券で引いた時は選び直す） */
const picked = new Map();

// シーシャくじの棚の前のひとこと（ミニゲームのドラマ・2026-11-15 オーナー「始めるきっかけや途中や一区切り」・SPC26）。
// きっかけ＝初めて棚を見た時の説明、途中＝上の賞（A・S）なしが10回続いた時の同情、一区切り＝S賞かラストワン賞を引いた直後。
// 箱の中身（今の箱で引いた順）だけから決めるので、新しい保存の値は持たない。お金・景品・好感度は変えない。
// 地元の本店で凛想が居る時は凛想が、ほかは店員が言う（凛想は地元の Dr.fookah の2階の人）。
export const KUJI_DRY_STREAK = 10;
const HIGH = new Set(["S", "A"]);

/** 今の箱で引いた景品（古い順）。形の合わない箱は空。 */
function drawnPrizes(box) {
  if (!box || !Array.isArray(box.order) || !Array.isArray(box.prizes) || !Number.isInteger(box.drawn)) return [];
  return box.order.slice(0, Math.max(0, box.drawn)).map(index => box.prizes[index]).filter(Boolean);
}

/** 末尾から数えた、A・S賞なしの連続回数。 */
export function kujiDryStreak(box) {
  const drawn = drawnPrizes(box);
  let streak = 0;
  for (let i = drawn.length - 1; i >= 0 && !HIGH.has(drawn[i].rank); i--) streak++;
  return streak;
}

/**
 * 棚の前のひとこと。{ who: "rio" | "clerk", kind, text } か null。
 * first: 初めて棚を見た（凛想が居れば既存の凛想の一言に任せるので null）。rio: 凛想が居るか。rioName: 凛想の呼び名。
 */
export function kujiClerkLine(box, { first = false, rio = false, rioName = "凛想" } = {}) {
  const say = (kind, rioText, clerkText) => rio
    ? { who: "rio", kind, text: `${rioName}「${rioText}」` }
    : { who: "clerk", kind, text: `店員「${clerkText}」` };
  const drawn = drawnPrizes(box);
  const last = drawn.at(-1);
  const emptied = drawn.length > 0 && drawn.length >= box.order.length && !!box.lastOne;
  if (emptied) return say("last_one", "最後の一枚 持っていったね 箱 空っぽ……ちょっと寂しいね",
    "最後の一枚 おめでとうございます 空の箱 記念に持っていきます？ ……冗談です");
  if (last?.rank === "S") return say("top", "……出たね 引いた時の顔 試香の時より正直だった",
    "出ました！ ……すみません 思わず鐘を鳴らしそうになりました");
  if (kujiDryStreak(box) >= KUJI_DRY_STREAK) return say("dry", "十回続けて 上の賞なし 統計的には そろそろ……統計は 慰めにならないけど",
    "あの……今日は もうやめておきます？ いえ 止めはしないですけど");
  if (first && !rio) return say("first", "", "ガラガラを一回まわすと 玉が一つ出ます まわす時は だいたいみんな無言になります");
  return null;
}

/** 「?」を押した時だけ案内を組む。引き途中の旧箱でも、景品と値段はその箱の記録を使う。 */
function openKujiGuide({ g, box }) {
  const tickets = kujiTicketsPerDraw(box.price ?? g.price);
  const paragraph = (text, cls) => ({ tag: "p", text, cls });
  const lines = [
    paragraph("「引く」を押すと自動で回る タップですぐに回せる ガラガラを1回まわすと玉が1つ出て 色で賞が決まる 同じ賞の中でも どの景品かは抽選で決まる 残りの玉の数と賞品は上に出ている くじは1階で 昼も夜も引ける 店ごとに1種類で ほかの街の Dr.fookah には別のくじがある"),
  ];
  if (g.limited) {
    const stands = box.prizes.filter(p => p.rank === "S").map(p => p.name);
    lines.push(paragraph(`S賞はⅢ型の特注台と限定スキンのセット 仕上げは${stands.join("・")}の3種類`));
  }
  if (box.prizes.some(p => p.type === "stand")) {
    lines.push(paragraph("第1章の大会公式台がⅠ型 Ⅱ型は吸い出しと水入れのどちらかに特化し Ⅲ型は両方を助ける 手に入れた型から自由に選べる"));
    lines.push(paragraph("台が当たると その外観も手に入る 「持ち物」→「シーシャ用品」→「着せ替え」で好きな台にスキンを付けよう 性能は本体で決まる"));
  }
  if (g.extraB?.length) lines.push(paragraph(`最後の1玉を引くと ${DB.kuji.meta.refillDays}日後に新しい箱が届く B賞の一部はそのたびに入れ替わる`));
  const ramune = RAMUNE[g.firstSRamune];
  if (ramune) {
    const target = g.limited ? "限定台3種のうち 最初の1台" : "この店で初めて引いたS賞";
    lines.push(paragraph(`${target}に「${ramune.name}」が1個付く 箱が補充されても 周回しても一度だけ`));
  }
  const sets = box.prizes.filter(isSkinSet);
  if (sets.length) {
    lines.push(paragraph(`A賞はハガルなどの機材かスキンセットのどちらか1点 セットは${sets.map(p => p.name).join("・")} 一部を持っていれば残りが手に入り すべて所持済みならフラット炭${sets[0].dupeCoal}個に替わる`));
    const withTip = sets.filter(charBonusOf);
    if (withTip.length) {
      const { items, referenceValue } = DB.kuji.characterMouthpieces;
      const target = withTip.length === sets.length ? "スキンセット" : withTip.map(p => p.name).join("・");
      lines.push(paragraph(`${target}には キャラクターのマウスピースが1つ付く 1つ${yen2(referenceValue)}相当の着せ替えで 売ることはできない 絵柄は店ごとに違い 全部で${Object.keys(items).length}種`));
      if (withTip.some(p => charBonusOf(p).rerunIds?.length)) {
        lines.push(paragraph("第5章からは まだ持っていない ほかの店の絵柄も このくじで順番に手に入る"));
      }
    }
  } else if (usesLegacyABonus(box) && g.aSkins?.length) {
    const names = g.aSkins.map(id => `「${TOOL_SKINS[id].name}」`).join(" ");
    const tools = g.aSkins.every(id => RIG_SKINS[id]) ? "ホースとトング 台の外観" : "ホースとトング";
    lines.push(paragraph(`このくじでA賞を引くと ${names}の順に限定色が1色ずつもらえる 各色一度だけ 持ち物の「シーシャ用品」で${tools}を別々に着せ替えられる 性能は変わらない`));
  }
  if (box.prizes.some(p => rigBackdropName(p.equipId)) || g.aSkins?.some(rigBackdropName)) {
    lines.push(paragraph("台のスキンを手に入れると 専用の撮影背景も使える 持ち物の「シーシャ用品」から「マイシーシャ」を開いて 好きな台と組み合わせよう"));
  }
  const skinPrize = box.prizes.find(p => p.rank === "C" && p.type === "skin");
  if (skinPrize) {
    lines.push(paragraph(`C賞はフレーバー 炭の小分け マウスピース・ホース・トングの単品スキン 持っているスキンが当たったら 代わりにフラット炭が${skinPrize.dupeCoal}個もらえる`));
  }
  if (box.lastOne?.type === "skin") lines.push(paragraph(`最後の1玉を引くと ラストワン賞の限定スキンがもらえる どのスキンかは引くまで秘密 もう持っている時は 代替金${yen2(box.lastOne.sell || 0)}に替わる`));
  const firstB = firstBOffer(g);
  if (firstB?.xp) lines.push(paragraph(`この店で初めてB賞を引くと 基本経験値${firstB.xp}がもらえる 補充や周回をまたいでも 各店で一度だけ`));
  // 売り場では短くまとめた景品名も、ここではすべて載せる。
  for (const rank of RANKS.slice(1)) {
    const names = box.prizes.filter(p => p.rank === rank)
      .map(p => p.bonusTickets ? `${p.name}（くじ券${p.bonusTickets}枚付き）` : p.name);
    if (names.length) lines.push(paragraph(`${rank}賞: ${names.join("・")}`, "kuji-detail-prizes"));
  }
  if (g.limited) lines.push(paragraph(`持っている限定の台が当たったら お金ではなく このくじ1回分のくじ券（${tickets}枚）に替わる`));
  lines.push(paragraph(`くじ券は どのくじにも1枚500円分として使える（このくじは1回${tickets}枚） 何枚かあれば まとめて引ける `
    + `Dr.fookahで買い物をすると ${SHOP_TICKET_YEN.toLocaleString("ja-JP")}円ごとにサービスで1枚もらえる アワードの報酬にも付く`));
  const tree = { tag: "div", cls: "kuji-detail", children: lines };
  return modal({
    title: "くじの案内", className: "shop-dialog",
    body: () => treeDom(tree), verticalSheet: { tree },
    options: [{ label: "閉じる", value: null, primary: true, test: "kuji-help-close" }],
  });
}

/** ショップの「くじ」タブの中身。shop はその店（grades を参照） */
export function kujiRows(rerender, shop = "home", budget = () => spendableMoney(state)) {
  releasePendingCharTips();
  migrateRetroLastOneSkins();
  const view = currentRows = {};
  const session = state, boxes = state.kuji;
  const { chapter, day, slot, phase } = state;
  const buttons = [];
  const live = button => currentRows === view && state === session && state.kuji === boxes
    && state.chapter === chapter && state.day === day && state.slot === slot && state.phase === phase
    && button.isConnected && !button.closest(".done");
  const list = grades(shop);
  if (!list.length) return [el("p.shop-empty", { text: "くじはまだ入荷していない" })];
  const rows = [];
  const staffed = state.slot === 1 && state.day % 7 !== RIO_AWAY_DAY && state.met.rio;
  const firstSeen = !state.flags._kuji_seen;
  state.flags._kuji_seen = true;
  // 初回にリオが居る時のひと言は台詞なのでそのまま出し、棚の案内は「?」を押して開く。
  if (firstSeen && staffed && shop === "home") rows.push(el("p.kuji-note", { text: `${displayName("rio", state)}「これ 実は在庫しょぶ……なんでもない 引きは引き 直感で行きなさい」` }));
  // 棚の前のひとこと（初めて・外れ続き・S賞やラストワン賞の直後。上の kujiClerkLine・SPC26）。凛想は地元の本店に居る時だけ
  const stock = list.map((g) => ({ g, box: boxOf(g) }));
  const clerk = kujiClerkLine(stock[0].box, { first: firstSeen, rio: staffed && shop === "home", rioName: displayName("rio", state) });
  if (clerk) rows.push(el("p.kuji-note", { text: clerk.text, dataset: { test: "kuji-clerk", kind: clerk.kind } }));
  // 「?」は専用の行を作らず、最初のくじのバナーの見出しの横に小さく置く。
  let help = el("button.kuji-help", {
    text: "?", "aria-label": "くじの案内", dataset: { test: "kuji-help" },
    onclick: (event) => { event.stopPropagation(); SE.select(); openKujiGuide(stock[0]); },
  });
  const refill = DB.kuji.meta?.refillDays || 3;
  for (const { g, box } of stock) {
    const size = box.order.length;
    const left = size - box.drawn;
    const empty = left <= 0;
    // 引き途中の旧箱は、玉の数も1回の値段も作った時のまま。バナーの「1回◯円」もその箱の値段で出す
    const price = box.price ?? g.price;
    const old = size !== g.boxSize || price !== g.price;
    const name = machineOf(g).title;
    const drawn = box.drawn, order = box.order;
    // くじ券（GCH19・GCH23・GCH25）: どのくじにも1枚500円分（1回500円のくじは1枚・1,000円なら2枚・限定台くじの新箱は40枚。per＝1回に使う枚数）
    const pass = { pay: "ticket", name: "くじ券", have: kujiTickets(), per: kujiTicketsPerDraw(price) };
    // pay: "money"＝1回の値段を払う、"ticket"＝くじ券（回数×per 枚を使い、お金は使わない）
    const affordable = (count, pay) => pay === "ticket" ? kujiTickets() >= count * pass.per : budget() >= price * count;
    // 引くボタン。content は文字か、ボタンの中身の要素
    const buyButton = (count, content, test, pay = "money", extra = "") => {
      const button = el(`button.btn.small.kuji-draw${extra}`, {
        ...(typeof content === "string" ? { text: content } : {}),
        disabled: empty || count > left || !affordable(count, pay) || null,
        dataset: { test },
        onclick: async () => {
          if (!live(button) || boxes[g.id] !== box || box.order !== order || box.drawn !== drawn
            || count > left || !affordable(count, pay)
            || layers.modal.classList.contains("show")
            || !!document.querySelector("#vt-motion .kuji-overlay")) return;
          if (purchaseLock?.session === session
            && (purchaseLock.committing || purchaseLock.overlay?.isConnected)) return;
          const lock = purchaseLock = { session, committing: true, overlay: null };
          // Enterのrepeatも含め、演出中は背後の購入ボタンへ再入力させない。
          buttons.forEach(b => { b.disabled = true; });
          // 券で引いたら、次は残りの券に合わせて回数を選び直す
          if (pay !== "money") picked.delete(g.id);
          try {
            const pending = draw(g, box, pay, count);
            lock.overlay = document.querySelector("#vt-motion .kuji-overlay") || layers.modal.firstElementChild;
            lock.committing = false;
            await pending;
          } finally {
            if (purchaseLock === lock) purchaseLock = null;
            if (live(button)) rerender();
          }
        },
      }, typeof content === "string" ? [] : content);
      buttons.push(button);
      return button;
    };
    const face = (label, cost) => [el("span.kuji-draw-label", { text: label }), el("span.kuji-draw-cost", { text: cost })];
    // 何回引くか（GCH22・2026-12-03 オーナー「1.5.10連でわけるのはボタン多いので何連にするか選べるUIに」）。
    // − ＋ で1つずつ、「最大」で引ける一番多い回数（券で引ける数かお金で引ける数・10回まで）。券で引ける時は、最初はその回数
    const cap = Math.max(1, Math.min(KUJI_BATCH_MAX, left));
    const byPass = Math.floor(pass.have / pass.per);
    const most = Math.max(1, Math.min(cap, Math.max(byPass, Math.floor(budget() / price))));
    const count = Math.min(cap, Math.max(1, picked.get(g.id) ?? (byPass > 0 ? byPass : 1)));
    const times = count === 1 ? "1回" : `${count}連`;
    const stepButton = (cls, text, label, test, to, off) => {
      const button = el(`button.shop-step.kuji-step${cls}`, {
        text, "aria-label": label, dataset: { test }, disabled: off || null,
        onclick: () => {
          if (!live(button) || purchaseLock?.session === session) return;
          picked.set(g.id, to); SE.select(); rerender();
        },
      });
      return button;
    };
    // 持っている券は、回数の段の右に券の形の札で枚数だけ出す（2026-12-04 オーナー「報酬とかわざわざ書かなくていい」）
    const countRow = empty ? null : el("div.kuji-count", [
      el("span.kuji-count-label", { text: "回数" }),
      stepButton("", "−", "1回減らす", `kuji-${g.id}-less`, count - 1, count <= 1),
      el("output.kuji-count-value", { dataset: { test: `kuji-${g.id}-count` }, text: times }),
      stepButton(".plus", "＋", "1回増やす", `kuji-${g.id}-more`, count + 1, count >= cap),
      stepButton(".kuji-step-max", "最大", "引ける一番多い回数にする", `kuji-${g.id}-max`, most, count === most),
      g.limited || pass.have > 0 ? el(`span.kuji-pass.kuji-pass-${pass.pay}${pass.have ? "" : ".is-empty"}`, { dataset: { test: `kuji-pass-${g.id}` } },
        [el("small", { text: pass.name }), el("b", { text: `${pass.have}枚` })]) : null,
    ].filter(Boolean));
    // 券で引くボタン（限定台くじは0枚でも出す・第5章の本店で手に入ると分かるように）と、お金で引くボタン（金色）
    const passButton = !empty && (g.limited || pass.have > 0)
      ? buyButton(count, face(`${pass.name}で${times}`, `${count * pass.per}枚使う`), `kuji-${g.id}-${pass.pay}`, pass.pay, ".kuji-draw-ticket") : null;
    const moneyButton = empty ? buyButton(1, pass.have ? `売り切れ（くじ券${pass.have}枚所持）` : "売り切れ", `kuji-${g.id}`)
      : buyButton(count, face(`${times}引く`, yen2(price * count)), `kuji-${g.id}`, "money", ".kuji-draw-money");
    // バナー → 当たる物 → 回数と引くボタン（縦画面で入りきらない時は、回数と引くボタンが下端に貼りつく）
    rows.push(el(`div.shop-row.kuji-row.kuji-look-${machineOf(g).look}${empty ? ".is-empty" : ""}`, { dataset: { test: `kuji-row-${g.id}` } }, [
      banner(g, box, { name, price, left, size, empty, refillIn: Math.max(1, refill - (state.day - box.emptyDay)), old, shop, help }),
      portraitMotion() ? el("div.kuji-heading", { text: "景品ラインナップ" }) : null,
      prizeRows(g, box, leftOf(box)),
      el("div.kuji-actions", [countRow, el(`div.kuji-draws${passButton ? ".two" : ""}`, [passButton, moneyButton].filter(Boolean))].filter(Boolean)),
    ]));
    help = null;
  }
  return rows;
}

function takeTicket(g, box, pay = "money") {
  if (box.drawn >= box.order.length) return;
  // 1回の値段はその箱のもの（引き途中の旧箱は当時の値段）
  const price = box.price ?? g.price;
  if (pay === "ticket") {
    // くじ券はどのくじにも使える。1回の値段の500円ごとに1枚減らし、お金は動かさない（足りなければ引かない・GCH25）
    if (!spendKujiTickets(kujiTicketsPerDraw(price))) return;
  } else {
    if (spendableMoney(state) < price) return;
    addMoney(-price);
  }
  const ticket = box.prizes[box.order[box.drawn]];
  const prize = isSkinSet(ticket) ? { ...ticket, desc: skinSetDescription(ticket) } : ticket;
  box.drawn += 1;
  const last = box.drawn >= box.order.length;
  if (last) {
    box.emptyDay = state.day;
    box.emptyCycle = state.cycle ?? 1;
  }
  // 箱の控えには触らず、実際に受け取れた券の枚数だけ結果の札にも渡す。
  // 台の外観は売却・周回後も残る。現物が所持品に入る前に初回かどうかを確かめる。
  const newFinish = prize.type === "stand" && prize.equipId && !ownsSkin(state, prize.equipId);
  const item = withDupe(prize, grant(prize, price));
  let shown = prize.bonusTickets
    ? { ...item, bonusReceived: grantKujiTickets(prize.bonusTickets, "kuji_bonus") }
    : item;
  if (newFinish) shown = { ...shown, rigSkin: prize.equipId };
  // 初回特典は台の所持とは別に記録する。限定台は3種類のうち最初の1台だけ。
  const ramune = prize.rank === "S" && RAMUNE[g.firstSRamune];
  if (ramune && !state.flags._kuji_s_ramune?.[g.id]) {
    giveRamune(state, ramune.id);
    (state.flags._kuji_s_ramune ??= {})[g.id] = true;
    shown = { ...shown, firstSRamune: ramune.id };
  }
  const skin = prize.rank === "A" && usesLegacyABonus(box) && nextToolSkin(state, g);
  if (skin && claimSkin(state, skin.id)) shown = { ...shown, aSkin: skin.id };
  const extras = last && box.lastOne ? grantLastOne(g, box, price) : [];
  if (last) {
    const gift = settleGrowth()?.claimed.find(({ grade }) => grade === g.id);
    if (gift?.xp && extras.length) extras[0] = { ...extras[0], lastOneXp: gift.xp };
  }
  // 経験値の精算でもラストワン賞を拾うため、最後の玉なら先にそちらを確定する。
  const firstB = prize.rank === "B" && !g.limited && claimFirstB(g);
  return { prize: firstB ? { ...shown, firstB } : shown, extras };
}

/** そのくじの抽選器（見た目と、黒板に書く名前）。演出へ渡す */
export const machineOf = (g) => ({ look: g?.machine || "walnut", title: String(g?.label || "シーシャくじ").replace(/（.*$/, "") });

async function draw(g, box, pay = "money", count = 1) {
  const owner = state, results = [];
  for (let i = 0; i < count; i++) {
    const result = takeTicket(g, box, pay);
    if (!result) break;
    results.push(noted(result.prize), ...result.extras.map(noted));
  }
  if (!results.length) return;
  // ラストワン賞やまとめ引きも含め、台の返却まで確定してから一度だけ保存する。
  const returned = closeSumiRigLoan(owner);
  save({ force: true });
  if (count === 1) await reveal(results[0], results.slice(1), machineOf(g));
  else await revealMany(results, count, machineOf(g));
  if (returned && state === owner) toast(SUMI_RIG_RETURN_NOTICE, { ms: 3200 });
}

/** 開発用: 景品を渡さずに、指定の賞で引く演出だけ見る（__remake.dev.motion("garagara-S") など）。
 * "LAST" はラストワン賞の場面だけ、"C+LAST" のように書くと C賞の札を閉じたあとにラストワン賞へ続く。
 * 数字で始めると連続の演出: "10"（B・C賞だけ）・"10A"・"10S"（その賞が1つ入る）・"10LAST"（最後にラストワン賞が付く）・"5S" など。
 * 後ろに "@g5000" のようにくじの id（data/kuji.json）を付けると、そのくじの抽選器と景品で見る（"S@g5000"・"10S@g10000"） */
export function previewReveal(spec = "S") {
  const [rank, gradeId] = String(spec).split("@");
  const g = DB.kuji?.grades?.[gradeId] || Object.values(DB.kuji?.grades || {})[0];
  const machine = machineOf(g);
  const find = (r) => (r === "LAST" ? g?.lastOne : g?.prizes.find((p) => p.rank === r)) || { rank: r, name: r === "LAST" ? "ラストワン賞" : `${r}賞`, desc: "" };
  const many = /^(\d+)(.*)$/.exec(String(rank));
  if (many) {
    const count = Math.max(2, Math.min(10, Number(many[1]))), best = many[2] || "";
    const pool = (r) => g?.prizes.filter((p) => p.rank === r) || [];
    const some = (r, i) => pool(r)[i % (pool(r).length || 1)] || find(r);
    const results = [...Array(count)].map((_, i) => (i % 3 === 1 ? some("C", i) : some("B", i)));
    if (best === "A" || best === "S") results[Math.floor(count * 0.6)] = some("A", 0);
    if (best === "S") results[count - 2] = find("S");
    if (best === "LAST") results.push(find("LAST"));
    return revealMany(results, count, machine);
  }
  const [main, extra] = String(rank).split("+");
  return reveal(find(main), extra ? [find(extra)] : [], machine);
}

/** 売れる小物（くじの景品など）の買い取り行 */
export function goodsSellRows(rerender, confirmSale, active = button => button.isConnected) {
  const session = state, goods = state.goods;
  return (goods || []).map((g) => {
    const button = el("button.btn.small", {
      text: `${yen(g.sell)}で売る`,
      onclick: async () => {
        if (state !== session || state.goods !== goods || !button.isConnected || !goods.includes(g)) return;
        if (!await confirmSale(g.name, g.sell)) return;
        if (state !== session || state.goods !== goods || !active(button)) return;
        const idx = goods.indexOf(g);
        if (idx < 0) return;
        goods.splice(idx, 1); addMoney(g.sell); SE.money(); rerender();
      },
    });
    return el("div.shop-row", [
      el("span.shop-cat", { text: "小物" }),
      el("div.shop-main", [el("b", { text: g.name }), el("small", { text: "くじの景品・中古買い取り" })]),
      button,
    ]);
  });
}
