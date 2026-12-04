import { spendableMoney } from "../core/travel-budget.js";
// シーシャくじ（master_spec #25）。正本データは data/kuji.json（旧版と共通）。
// ボックス制・上位集約。リセマラ防止: 箱の並びは作った時点で確定して保存し、引くたびに先頭から出す。
// 引いた直後に保存するので、結果を見てからのロードでは変わらない。
import { el, yen, shuffle } from "../core/util.js";
import { DB, displayName } from "../core/data.js";
import { layers, modal } from "../core/ui.js";
import { state, save } from "../core/state.js";
import { addMoney } from "../core/stats.js";
import { settleGrowth } from "../core/growth.js";
import { SE } from "../core/audio.js";
import { addFlavorStock, FLAVOR_BOX_GRAMS } from "./shop.js";
import { RIO_AWAY_DAY, KUJI_TICKET_MAX } from "../core/rules.js";
import { kujiTickets, grantKujiTickets, spendKujiTicket, freeKujiTickets, spendFreeKujiTicket } from "./kuji-tickets.js";
import { reveal, revealMany } from "./kuji-reveal.js";
import { prizeArt } from "./kuji-prize-art.js";
import { growthSkill, SKILL_TUNING } from "../core/growth-effects.js";
import { luckyOrder } from "./kuji-luck.js";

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

function newBox(g) {
  const order = [];
  g.prizes.forEach((p, i) => { for (let k = 0; k < p.count; k++) order.push(i); });
  // 箱は、作った時の景品と1回の値段を持つ（price）。あとで値段や中身を変えても、引き途中の箱はそのまま引き切れる
  return { order: luckyOrder(shuffle(order), g.prizes, growthSkill(state, "K26"), SKILL_TUNING.kujiLuck), drawn: 0, emptyDay: null, price: g.price,
    version: DB.kuji.meta.version, prizes: structuredClone(g.prizes), lastOne: structuredClone(g.lastOne) };
}

/** 箱の状態。引き切ってから refillDays 経ったら新しい箱に入れ替わる */
function boxOf(g) {
  let b = state.kuji[g.id];
  const refill = DB.kuji.meta?.refillDays || 3;
  // 既存セーブの20/12枚箱は順番も景品もそのまま。引き切った次の補充から50枚へ。
  if (b && b.drawn >= b.order.length && b.emptyDay != null && state.day - b.emptyDay >= refill) b = null;
  // 値段と中身を変える前（KJ17・2026-11-11 より前）に作った箱は price を持たない。まだ1枚も引いていなければ今の箱に入れ替え、
  // 引き途中なら、その箱の景品と当時の値段（priceWas）のまま引き切る（安くなった値段で前の中身を引いて、お金が増えないように）。
  // もっと古い箱（景品の控えを持たない12枚・20枚の箱）は今までどおりそのまま残し、値段だけ当時のものにする
  if (b && b.price == null && b.prizes && g.priceWas && g.priceWas !== g.price && b.drawn === 0) b = null;
  if (!b) { b = state.kuji[g.id] = newBox(g); save(); }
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

/** 景品を実体化。goods は売れる小物、flavor は手持ちに加わる、台・機材（equipId）は持ち物に入る、consumable（旧箱）は演出のみ。
 * 機材は同じ物を二つ持てないので、持っている物が当たったら中古買い取りの額をお金で渡す（非売品で買い取りの無い台は景品評価の半額）。
 * くじ限定の台（kuji_only・KJ05）は売れないので、持っていたらお金ではなくくじ券1枚に替える（上限なら0枚）。
 * 戻り値はその時に渡した額か { dupTicket: 枚数 }（持っていなかった・機材でない景品は null） */
function grant(prize) {
  if (prize.equipId) {
    if (!state.owned.includes(prize.equipId)) { state.owned.push(prize.equipId); return null; }
    const gear = DB.equipById?.[prize.equipId];
    if (gear?.kuji_only) return { dupTicket: grantKujiTickets(1, "kuji_dupe") };
    const cash = gear && !gear.unsellable && gear.sell_price > 0 ? gear.sell_price : Math.round((prize.sell || 0) * 0.5);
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
  dupText: prize.dupTicket == null ? `持っているので、中古買い取りの${yen(prize.dupCash)}を受け取った`
    : prize.dupTicket > 0 ? "持っているので、くじ券を1枚受け取った" : `持っている（くじ券は${KUJI_TICKET_MAX}枚まで）`,
  dupShort: prize.dupTicket == null ? yen(prize.dupCash) : prize.dupTicket > 0 ? `券+${prize.dupTicket}` : "券上限" };

const RANK_NAME = { S: "S賞", A: "A賞", B: "B賞", C: "C賞", LAST: "ラストワン賞" };
const RANKS = ["S", "A", "B", "C"];
/** その箱に残っている枚数（景品の番号ごと）。引き途中の箱は、その箱を作った時の景品（box.prizes）で数える */
function leftOf(box) {
  const left = box.prizes.map(() => 0);
  for (const i of box.order.slice(box.drawn)) left[i] += 1;
  return left;
}
/** 賞ごとの残りの札（S・A・B・C・ラストワン）。一覧の見出しに並べて「何がどれだけ残っているか」を一目で見せる（GCH20）。
 * 賞の色は縦画面の写しにも効くよう、data 属性ではなくクラス（rank-S など）で持つ */
function oddsChips(box, left) {
  const chips = RANKS.filter((rank) => box.prizes.some((p) => p.rank === rank)).map((rank) => {
    const total = box.prizes.reduce((n, p) => n + (p.rank === rank ? p.count : 0), 0);
    const rest = box.prizes.reduce((n, p, i) => n + (p.rank === rank ? left[i] : 0), 0);
    return el(`li.kuji-odd.rank-${rank}${rest ? "" : ".is-out"}`, [el("b", { text: rank }), el("span", { text: `${rest}/${total}` })]);
  });
  if (box.lastOne) {
    const rest = box.drawn < box.order.length ? 1 : 0;
    chips.push(el(`li.kuji-odd.rank-LAST${rest ? "" : ".is-out"}`, [el("b", { text: "ラストワン" }), el("span", { text: `${rest}/1` })]));
  }
  return el("ul.kuji-odds", { "aria-label": "賞ごとの残り枚数" }, chips);
}
/** 景品の一覧（棚の案内・GCH13 → ガチャ画面の提供内容・GCH20）。その箱の景品を賞の順に並べ、絵とのこり枚数を出す。
 * くじは店ごとに1種類なので、引くボタンの下に置く。ラストワン賞は今までどおり中身を伏せる（獲得してから） */
function lineup(g, box) {
  const left = leftOf(box);
  // count が空（もう残っていない）の景品は薄くする（data-out。縦画面の写し用に is-out のクラスも付ける）
  const item = (rank, art, name, count) => el(`li.kuji-lineup-item.rank-${rank}${count ? "" : ".is-out"}`, { dataset: count ? { rank } : { rank, out: "1" } }, [
    el("span.kuji-lineup-art", art ? [art] : []),
    el("span.kuji-lineup-main", [el("b.kuji-lineup-rank", { text: RANK_NAME[rank] || `${rank}賞` }), el("span.kuji-lineup-name", { text: name })]),
    el("span.kuji-lineup-left", { text: count }),
  ]);
  const items = box.prizes.map((p, i) => item(p.rank, prizeArt(p, 56), p.name, left[i] > 0 ? `残り ${left[i]} / ${p.count}` : ""));
  if (box.lastOne) items.push(item("LAST", el("span.kuji-lineup-secret", { text: "？" }),
    "最後の1枚に付く・中身は秘密", box.drawn < box.order.length ? "残り 1 / 1" : ""));
  return el("section.kuji-lineup", { dataset: { test: `kuji-lineup-${g.id}` }, "aria-label": "この箱の景品" }, [
    el("h4.kuji-lineup-head", [el("span", { text: "この箱の景品" }), el("small", { text: "当たった分だけ、残りが減る" })]),
    oddsChips(box, left),
    el("ul.kuji-lineup-list", items),
  ]);
}

/** くじを置いている店の呼び名（バナーの上の小さな札） */
const SHOP_LABEL = { home: "本店", widehanga: "柚ヶ谷店", tokyo: "東京店", dubai: "ドバイ店" };

/**
 * ガチャ画面のバナー（GCH18）。S賞の景品の絵を光の筋の前に大きく置き、くじの名前・店・S賞の帯・ラストワン賞の予告・箱の残りのゲージを重ねる。
 * 色は店の抽選器の見た目（data/kuji.json の machine）に合わせる（kuji-look-walnut など。縦画面の写しにも効くようクラスで持つ）。
 * help は最初のくじの「?」（見出しの横に小さく置く・#2958）。
 */
function banner(g, box, { name, price, left, size, empty, refillIn, old, shop, help }) {
  const rest = leftOf(box);
  const tops = box.prizes.map((p, i) => ({ p, i })).filter(({ p }) => p.rank === "S");
  const many = tops.length > 1;
  // S賞の絵。限定台くじ（KJ05）は3種を並べる。当たって無くなった景品は薄くする
  const art = el(`div.kuji-pickup-art${many ? ".many" : ""}`, tops.slice(0, 3).map(({ p, i }) =>
    el(`span.kuji-pickup-item${rest[i] ? "" : ".is-out"}`, [prizeArt(p, many ? 88 : 132)])));
  const sLeft = tops.reduce((n, { i }) => n + rest[i], 0), sTotal = tops.reduce((n, { p }) => n + p.count, 0);
  const topName = many ? `くじ限定の台 ${tops.length}種` : tops[0]?.p.name || "";
  const ribbon = el("div.kuji-top-prize", [
    el("span.kuji-top-rank", { text: "S賞" }),
    el("span.kuji-top-name", { text: topName }),
    el("span.kuji-top-left", { text: sLeft ? `残り ${sLeft}/${sTotal}` : "出た！" }),
  ]);
  const names = many ? el("p.kuji-top-names", { text: tops.map(({ p }) => p.name).join("・") }) : null;
  // ラストワン賞は見出しの行の小さな札（中身は伏せる）。次が最後の1枚の時だけ、ゲージの上に目立つ一行を出す
  const lastOne = box.lastOne && !empty ? el("span.kuji-lastone", [el("b", { text: "ラストワン賞" }), el("small", { text: "シークレット" })]) : null;
  const lastCall = box.lastOne && left === 1 ? el("p.kuji-lastcall", { text: "次が最後の1枚！ ラストワン賞・シークレットつき" }) : null;
  const gauge = el("div.kuji-box", [
    el("span.kuji-box-label", { text: "箱の残り" }),
    el("span.kuji-gauge", { role: "meter", "aria-label": "箱の残り", "aria-valuemin": "0", "aria-valuemax": String(size), "aria-valuenow": String(Math.max(0, left)), "aria-valuetext": `残り ${Math.max(0, left)}/${size}枚` },
      [el("i.kuji-gauge-fill", { style: { width: `${Math.round(Math.max(0, left) / (size || 1) * 1000) / 10}%` } })]),
    el("span.kuji-box-count", { text: empty ? `売り切れ（あと${refillIn}日で新しい箱）` : `残り ${left}/${size}枚` }),
  ]);
  const head = el("div.kuji-banner-head", [
    el("span.kuji-pickup", { text: "PICK UP" }),
    el("span.kuji-shop", { text: `Dr.fookah ${SHOP_LABEL[shop] || ""}`.trim() }),
    lastOne,
    help,
  ]);
  return el(`div.kuji-banner${empty ? ".is-empty" : ""}`, [
    head,
    el("div.kuji-title", [el("b.kuji-name", { text: name }), el("span.kuji-price", { text: `1回 ${yen2(price)}` })]),
    art,
    ribbon,
    names,
    lastCall,
    old ? el("small.kuji-oldbox", { text: `旧箱・次回は${g.boxSize}枚${price !== g.price ? `で1回${yen(g.price)}` : ""}` }) : null,
    gauge,
  ].filter(Boolean));
}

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
  if (emptied) return say("last_one", "最後の一枚、持っていったね。箱、空っぽ……ちょっと寂しいね",
    "最後の一枚、おめでとうございます。空の箱、記念に持っていきます？ ……冗談です");
  if (last?.rank === "S") return say("top", "……出たね。引いた時の顔、試香の時より正直だった",
    "出ました！ ……すみません、思わず鐘を鳴らしそうになりました");
  if (kujiDryStreak(box) >= KUJI_DRY_STREAK) return say("dry", "十回続けて、上の賞なし。統計的には、そろそろ……統計は、慰めにならないけど",
    "あの……今日は、もうやめておきます？ いえ、止めはしないですけど");
  if (first && !rio) return say("first", "", "くじは一回ごとに、この箱から一枚です。引く時は、だいたいみんな無言になります");
  return null;
}

/** ショップの「くじ」タブの中身。shop はその店（grades を参照） */
export function kujiRows(rerender, shop = "home", budget = () => spendableMoney(state)) {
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
  const guide = "棚の案内には、残り枚数と景品が書かれている。くじは1階で昼夜とも引ける。置いてあるくじは店ごとに1種類で、ほかの街の Dr.fookah には別のくじがある。";
  const staffed = state.slot === 1 && state.day % 7 !== RIO_AWAY_DAY && state.met.rio;
  const firstSeen = !state.flags._kuji_seen;
  state.flags._kuji_seen = true;
  // 初回にリオが居る時のひと言は台詞なのでそのまま出し、棚の案内は「?」を押して開く。
  if (firstSeen && staffed && shop === "home") rows.push(el("p.kuji-note", { text: `${displayName("rio", state)}「これ、実は在庫しょぶ……なんでもない。引きは引き。直感で行きなさい」` }));
  // 棚の前のひとこと（初めて・外れ続き・S賞やラストワン賞の直後。上の kujiClerkLine・SPC26）。凛想は地元の本店に居る時だけ
  const stock = list.map((g) => ({ g, box: boxOf(g) }));
  const clerk = kujiClerkLine(stock[0].box, { first: firstSeen, rio: staffed && shop === "home", rioName: displayName("rio", state) });
  if (clerk) rows.push(el("p.kuji-note", { text: clerk.text, dataset: { test: "kuji-clerk", kind: clerk.kind } }));
  // 「?」は専用の行を作らず、最初のくじのバナーの見出しの横に小さく置く。
  // 限定台くじ（KJ05）は、S賞の限定の台とくじ券の決まりも載せる（以前は行を押した案内に載せていた）
  const top = stock[0].g;
  const guideBody = () => !top.limited ? guide : el("div.kuji-detail", [
    el("p", { text: guide }),
    el("p", { text: `S賞（くじ限定の台。店では売っていない）: ${stock[0].box.prizes.filter((p) => p.rank === "S").map((p) => p.name).join("・")}` }),
    el("p", { text: "持っている限定の台が当たったら、お金ではなくくじ券1枚に替わる。くじ券1枚で、このくじを1回引ける。" }),
  ]);
  let help = el("button.kuji-help", {
    text: "?", "aria-label": "くじの案内", dataset: { test: "kuji-help" },
    onclick: (event) => { event.stopPropagation(); SE.select(); modal({ title: "くじの案内", className: "shop-dialog", body: guideBody(), options: [{ label: "閉じる", value: null, primary: true, test: "kuji-help-close" }] }); },
  });
  const refill = DB.kuji.meta?.refillDays || 3;
  for (const { g, box } of stock) {
    const size = box.order.length;
    const left = size - box.drawn;
    const empty = left <= 0;
    // 引き途中の旧箱は、枚数も1回の値段も作った時のまま。バナーの「1回◯円」もその箱の値段で出す
    const price = box.price ?? g.price;
    const old = size !== g.boxSize || price !== g.price;
    const name = machineOf(g).title;
    const drawn = box.drawn, order = box.order;
    // pay: "money"＝1回の値段を払う、"ticket"＝くじ券1枚で1回（限定台くじだけ。お金は使わない）、
    // "free"＝このくじの無料券1枚で1回（アワードの報酬・限定台くじ以外。お金は使わない）
    const affordable = (count, pay) => pay === "ticket" ? !!g.limited && count === 1 && kujiTickets() >= 1
      : pay === "free" ? !g.limited && count === 1 && freeKujiTickets(g.id) >= 1
      : budget() >= price * count;
    // 引くボタンは、上に「◯回引く」、下に値段（くじ券は「券1枚」）。content は文字か、ボタンの中身の要素
    const buyButton = (count, content, test, pay = "money", extra = "") => {
      const button = el(`button.btn.small.kuji-draw${extra}`, {
        ...(typeof content === "string" ? { text: content } : {}),
        disabled: empty || count > left || !affordable(count, pay) || null,
        dataset: { test },
        onclick: async () => {
          if (!live(button) || boxes[g.id] !== box || box.order !== order || box.drawn !== drawn
            || count > left || !affordable(count, pay) || layers.modal.classList.contains("show")) return;
          if (purchaseLock?.session === session
            && (purchaseLock.committing || purchaseLock.overlay?.isConnected)) return;
          const lock = purchaseLock = { session, committing: true, overlay: null };
          // Enterのrepeatも含め、演出中は背後の購入ボタンへ再入力させない。
          buttons.forEach(b => { b.disabled = true; });
          try {
            const pending = count === 1 ? draw(g, box, pay) : drawMany(g, box, count);
            lock.overlay = layers.modal.firstElementChild;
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
    // ガチャ画面の引くボタン（GCH18）: 1回・5回・10回。いちばん多く引けるボタンを金色に（kuji-draw-best）
    const counts = [1];
    for (const target of [5, 10]) {
      const count = Math.min(target, left);
      if (count < 2 || (target === 10 && count <= 5)) continue;
      counts.push(count);
    }
    const actions = empty ? [buyButton(1, "売り切れ", `kuji-${g.id}`)]
      : counts.map((count, i) => buyButton(count, face(`${count}回引く`, yen2(price * count)),
        i === 0 ? `kuji-${g.id}` : `kuji-${g.id}-${count > 5 ? 10 : 5}`, "money", counts.length > 1 && i === counts.length - 1 ? ".kuji-draw-best" : ""));
    // 券の形の札（GCH19）: 引くボタンのすぐ上に、券の名前と枚数・ひとこと・「◯◯で引く」を置く。0枚・売り切れでは押せない
    const ticketRow = (kind, count, test, note, label, pay, extra) => el(`div.kuji-ticket-row${kind}${count ? "" : ".is-empty"}`, { dataset: { test } }, [
      el("span.kuji-ticket-stub", [el("small", { text: label.replace(/で引く$/, "") }), el("b", { text: `${count}枚` })]),
      el("span.kuji-ticket-text", { text: note }),
      buyButton(1, label, `kuji-${g.id}-${pay}`, pay, `.kuji-draw-ticket${extra}`),
    ]);
    // くじ券（KJ05）: 限定台くじだけ。持っていなくても0枚の札を出す（第5章の本店で手に入る物と分かるように）
    const tickets = kujiTickets();
    const limitedRow = g.limited ? ticketRow("", tickets, `kuji-ticket-row-${g.id}`, "1枚で1回、お金を使わずに引ける", "くじ券で引く", "ticket", "") : null;
    // くじの無料券（アワードの報酬・#4619）: 限定台くじ以外。持っている時だけ、このくじの札を出す
    const free = g.limited ? 0 : freeKujiTickets(g.id);
    const freeRow = free > 0 ? ticketRow(".kuji-free-row", free, `kuji-free-row-${g.id}`, "アワードの報酬。1枚で1回、お金を使わずに引ける", "無料券で引く", "free", ".kuji-draw-free") : null;
    // くじ券は本店の限定台くじだけに使える。ほかの店でも持っている枚数と使える所を一行で出す（第5章の東京・ドバイ・柚ヶ谷）
    const ticketNote = !g.limited && tickets > 0 && state.chapter >= 5
      ? el("p.kuji-ticket-note", { text: `くじ券 ${tickets}枚は、地元の本店の限定台くじで使える` }) : null;
    // 券の行と引くボタンは一つのまとまり（縦画面では一覧の下端に一緒に貼りつく）
    rows.push(el(`div.shop-row.kuji-row.kuji-look-${machineOf(g).look}`, { dataset: { test: `kuji-row-${g.id}` } }, [
      banner(g, box, { name, price, left, size, empty, refillIn: Math.max(0, refill - (state.day - box.emptyDay)), old, shop, help }),
      el("div.kuji-actions", [limitedRow, freeRow, ticketNote, el("div.kuji-draws", actions)]),
    ]));
    help = null;
    rows.push(lineup(g, box));
  }
  return rows;
}

function takeTicket(g, box, pay = "money") {
  if (box.drawn >= box.order.length) return;
  if (pay === "ticket") {
    // くじ券は限定台くじだけに使える。1枚減らし、お金は動かさない（0枚なら引かない）
    if (!g.limited || !spendKujiTicket()) return;
  } else if (pay === "free") {
    // 無料券はそのくじ（限定台くじ以外）だけに使える。1枚減らし、お金は動かさない
    if (g.limited || !spendFreeKujiTicket(g.id)) return;
  } else {
    // 1回の値段はその箱のもの（引き途中の旧箱は当時の値段）
    const price = box.price ?? g.price;
    if (spendableMoney(state) < price) return;
    addMoney(-price);
  }
  const prize = box.prizes[box.order[box.drawn]];
  box.drawn += 1;
  const last = box.drawn >= box.order.length;
  if (last) {
    box.emptyDay = state.day;
    box.emptyCycle = state.cycle ?? 1;
  }
  const shown = withDupe(prize, grant(prize));
  const extras = (last && box.lastOne ? [box.lastOne] : []).map((ex) => withDupe(ex, grant(ex)));
  if (last) {
    const gift = settleGrowth()?.claimed.find(({ grade }) => grade === g.id);
    if (gift && extras.length) extras[0] = { ...extras[0], hidane: gift.parts };
  }
  return { prize: shown, extras };
}

/** そのくじの抽選器（見た目と、黒板に書く名前）。演出へ渡す */
export const machineOf = (g) => ({ look: g?.machine || "walnut", title: String(g?.label || "シーシャくじ").replace(/（.*$/, "") });

async function draw(g, box, pay = "money") {
  const result = takeTicket(g, box, pay);
  if (!result) return;
  save();
  await reveal(noted(result.prize), result.extras.map(noted), machineOf(g));
}

async function drawMany(g, box, count) {
  const results = [];
  for (let i = 0; i < count; i++) {
    const result = takeTicket(g, box);
    if (!result) break;
    results.push(noted(result.prize), ...result.extras.map(noted));
  }
  if (!results.length) return;
  save(); // 支払いとすべての景品を、演出の前に一括で保存する。
  await revealMany(results, count, machineOf(g));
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
export function goodsSellRows(rerender, confirmSale) {
  const session = state, goods = state.goods;
  return (goods || []).map((g) => {
    const button = el("button.btn.small", {
      text: `${yen(g.sell)}で売る`,
      onclick: async () => {
        if (state !== session || state.goods !== goods || !button.isConnected || !goods.includes(g)) return;
        if (!await confirmSale(g.name, g.sell)) return;
        if (state !== session || state.goods !== goods || !button.isConnected) return;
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
