import { storeLogo } from "../core/store-logos.js";
import { spendableMoney } from "../core/travel-budget.js";
// Dr.fookah（問屋街の卸直営店）。フレーバー・機材の売り買いは時間を使わない。
// 2階のショールーム（凛想）へ上がると1行動使う。
import { CITY_BACKGROUNDS } from "../core/city-locations.js";
import { WIDEHANGA_FLAVORS, WIDEHANGA_SHOP_NAME, TOKYO_FLAVORS, TOKYO_SHOP_NAME, DUBAI_SHOP_NAME, tokyoShopFlavors } from "./shop-catalogs.js";
import { el, yen, sleep } from "../core/util.js";
import { shopText, shopProductName, groupShopFlavors } from "./shop-display.js";
import { DB, bgUrl } from "../core/data.js";
import { showScreen, setBg, toast, modal, retire } from "../core/ui.js";
import { state, save } from "../core/state.js";
import { growthSkill, SKILL_TUNING } from "../core/growth-effects.js";
import { cueTransition, refreshPlaceCue, cancelPlaceCue } from "../core/transitions.js";
import { artImg } from "../craft/art.js";
import { addMoney, addStamina } from "../core/stats.js";
import { SE, playBgm } from "../core/audio.js";
import { visitChar } from "./spots.js";
import { RIO_AWAY_DAY, SHOP_TICKET_YEN } from "../core/rules.js";
import { rioUnavailable as rioVisitReason } from "./spot-hours.js";
import { kujiRows, hasKuji, kujiLooks, goodsSellRows } from "./kuji.js";
import { grantKujiTickets } from "./kuji-tickets.js";
import { SHOP_ART } from "./shop-art.js";
import { AF_VANILLA_ART } from "./shop-art-af-vanilla.js";
import { REMAINING_SHOP_ART } from "./shop-art-remaining.js";
import { LIMITED_FLAVOR_ART } from "./shop-art-limited.js";
import { NEW_FLAVOR_ART } from "./shop-art-new-flavors.js";
import { FLAVOR_CARTONS_3287_ART } from "./shop-art-flavor-cartons-3287.js";
import { CHARACTER_FLAVOR_ART } from "./shop-art-character-flavors.js";
import { SHOP_EQUIPMENT_ART } from "./shop-equipment-art.js";
import { COAL_BOX_ART } from "./coal-box-art.js";
import { isCoal, coalStock, coalBoxPieces, addCoalBoxes } from "../core/coal-stock.js";
import { flavorThermalGuide } from "../craft/temperature-model.js";
import { flavorFeatureCard, flavorTags, equipmentUse, equipmentGuide } from "../craft/flavor-guide.js";
import { masteryLabel } from "../core/flavor-mastery.js";
import { homeRig } from "./home-rig.js";
import { greetHomeShop } from "./shop-greeting.js";

// 店頭に並ぶフレーバー（ch1）。定番＋レシピ帳のヒントで出てくる組み合わせの材料
export const SHOP_FLAVORS = [
  "mint", "double_apple", "blueberry", "strawberry", "vanilla", "pineapple", "coconut", "mango",
  "lemon", "peach", "orange", "grape", "melon", "watermelon", "banana", "cinnamon", "rose", "lychee",
  "cardamom", "lavender", "cola", "raspberry", "gum_cinnamon", "bombshell", "white_musk",
  // みんとの新作「ミント×グレープフルーツ、仕上げに蜂蜜」を自分でも組める
  "grapefruit", "honey",
];
/** 第4章ドバイ店: 地元・柚ヶ谷・東京の各店で扱ってきた葉を全部（発売章の絞り込みは店頭で行う） */
export const DUBAI_FLAVORS = [...new Set([...SHOP_FLAVORS, ...WIDEHANGA_FLAVORS, ...TOKYO_FLAVORS])];
/** 発売章（chapter_min）を過ぎた葉だけ店頭に並べる。持ち越しの在庫・もらった葉はそのまま使える */
export const releasedFlavor = (id, chapter = state?.chapter) => !!DB.flavorById[id] && (DB.flavorById[id].chapter_min || 1) <= (chapter || 1);
const SHOP_EQUIP_TYPES = ["bowl", "hms", "charcoal"];
const CAT_LABEL = { cooling: "清涼", sweet: "スイート", fruit: "フルーツ", spice: "スパイス", floral: "フローラル" };
const TYPE_LABEL = { bowl: "ボウル", hms: "HMD", charcoal: "炭", homeware: "シーシャ台" };
export { RIO_AWAY_DAY };

// フレーバーは1箱50g（旧版 N3）。買う＝在庫+50g。自宅の試作・店への持ち込み・大会の課題以外の葉で減る（課題フレーバーは大会が支給＝減らない）
export const FLAVOR_BOX_GRAMS = 50;
export const flavorStock = (id) => Math.max(0, state.flavorStock?.[id] || 0);
export function addFlavorStock(id, grams) {
  state.flavorStock = state.flavorStock || {};
  state.flavorStock[id] = Math.max(0, (state.flavorStock[id] || 0) + grams);
  if (grams > 0 && !state.flavors.includes(id)) state.flavors.push(id);
}
export const ownsFlavor = (id) => flavorStock(id) > 0;
/** 目利きの掘り出し物。同じ日・同じ店では再表示やLOADで品と値段を引き直さない。 */
function bargainFlavors(catalog, s) {
  if (!growthSkill(s, "K23")) return [];
  const hash = id => {
    let value = ((s.weatherSeed || 0) + (s.chapter || 1) * 7919 + (s.day || 1) * 3571) | 0;
    for (const char of id) value = Math.imul(value ^ char.charCodeAt(0),16777619);
    return value >>> 0;
  };
  return [...new Set(catalog)].filter(id => releasedFlavor(id, s.chapter))
    .sort((a, b) => hash(a) - hash(b) || a.localeCompare(b)).slice(0, 2);
}
function priceWithBargain(item, deals) {
  return item && deals.includes(item.id) ? Math.round(item.price * (1 - SKILL_TUNING.bargain)) : item?.price;
}
export function shopFlavorPrice(item, catalog, s = state) {
  return priceWithBargain(item, bargainFlavors(catalog, s));
}
/** 持っているフレーバー（店の品＋限定サンプル・もらった葉）。はじめはブロンドリーフのみ */
export function ownedFlavorIds() {
  return [...new Set([...SHOP_FLAVORS, "nightside_earlgrey", ...Object.keys(state.flavorStock || {})])]
    .filter((id) => ownsFlavor(id) && DB.flavorById[id] && (DB.flavorById[id].leaf || "blond") === "blond");
}

/** 店に並べる機材か（chapter はその店の品揃えの章。贈り物などの非売品は並べない）。家シーシャの台は第2章の店から（VOL08） */
// 炭は消耗品なので、どの店でも今の章までに出た炭を並べる（PRO は第3章から新発売・COAL04）。ほかの品は店の品揃え（chapter）まで
export const forSale = (e, chapter = 1, current = chapter) => !!e && (SHOP_EQUIP_TYPES.includes(e.type) || e.type === "homeware")
  && (e.chapter_min || 1) <= (e.type === "charcoal" ? Math.max(chapter, current) : chapter) && !e.not_for_sale;
/** 第3章のPROの炭のように、出たばかりの章だけ「新発売」と出す */
export const newRelease = (e, chapter = state?.chapter) => !!e?.new_release && (e.chapter_min || 1) === chapter;
/** 売れる機材か（贈り物は売れない・装備中も売れない） */
export const sellable = (e) => !!e && !e.unsellable && !isCoal(e.id) && !Object.values(state.equip || {}).includes(e.id);

/** 機材を売る。贈り物（unsellable）・装備中・未所持は、ボタンの出し分けに関係なくここで断る */
export function sellEquipment(id) {
  const e = DB.equipById[id];
  if (!e || !state.owned.includes(id) || !sellable(e)) return false;
  state.owned = state.owned.filter((x) => x !== id);
  addMoney(e.sell_price);
  return true;
}

const priceText = (n) => `¥${Math.round(n).toLocaleString("ja-JP")}`;
const FLAVOR_ART = new URL("../../img/shop/flavors.webp", import.meta.url).href;
// 生成原画1774×887の各イラストの窓。隣の葉を出さず、縦長の果実も切らない。
const FLAVOR_BOXES = [
  [24, 76, 270, 241], [322, 78, 277, 242], [609, 89, 280, 229], [891, 75, 286, 244], [1180, 83, 304, 246], [1487, 28, 270, 296],
  [10, 335, 285, 265], [311, 335, 296, 271], [607, 334, 283, 272], [893, 336, 291, 266], [1185, 337, 301, 268], [1490, 329, 275, 276],
  [19, 608, 280, 252], [310, 607, 288, 251], [607, 600, 281, 259], [889, 609, 288, 247], [1183, 606, 309, 255], [1485, 602, 281, 260],
];
const EQUIP_ART = {
  rokuro_tsutsu: "bowl_empty_rokuro_tsutsu.png",
  rokuro_wan: "bowl_empty_rokuro_wan.png",
  rokuro_hira: "bowl_empty_rokuro_hira.png",
  silicone_bowl: "bowl_empty_silicone.png", hagal_80beat: "bowl_empty_phunnel.png",
  suyaki_hagal: "bowl_empty_clay.png", suyaki_hiyori: "bowl_empty_hiyori.png", suyaki_rei: "bowl_empty_rei.png",
};
// A real <img> error handler also covers failed/aborted delivery requests.
// Cropping retains the approved main sheet windows and the measured carton margin.
function windowArt(item, url, box, dimensions, size, kind, fallback) {
  const [x, y, w, h] = box;
  const k = Math.min(size * (kind === "generated" ? .88 : 1) / w,
                     size * (kind === "generated" ? .88 : 1) / h);
  const root = el(`span.shop-product-art.${kind}`, { "aria-hidden": "true", dataset: { productArt: item.id } });
  const image = el("img", { alt: "", decoding: "async", style: {
    position: "absolute", maxWidth: "none", width: `${dimensions[0] * k}px`, height: `${dimensions[1] * k}px`,
    left: `${-x * k}px`, top: `${-y * k}px`,
  }, onerror: () => root.replaceWith(fallback()) });
  root.append(el("span", { style: { position: "relative", display: "block", overflow: "hidden",
    width: `${w * k}px`, height: `${h * k}px`, flex: "none" } }, [image]));
  image.src = url; // Attach the error listener before starting the request.
  return root;
}
const generatedFlavorArt = (id) => AF_VANILLA_ART[id] || SHOP_ART[id] || REMAINING_SHOP_ART[id] || LIMITED_FLAVOR_ART[id]
  || NEW_FLAVOR_ART[id] || CHARACTER_FLAVOR_ART[id] || FLAVOR_CARTONS_3287_ART[id];
/** 制作の葉選びも、ショップで採用済みの商品パッケージを使う。未収録・配信失敗は文字へ。 */
export function flavorPackageArt(id, size = 54) {
  const item = { id };
  const fallback = () => el("span.shop-product-art", { "aria-hidden": "true", dataset: { productArt: id } }, [
    el("span.shop-type-mark", { style: { fontSize: "10px", letterSpacing: "0", whiteSpace: "nowrap" }, text: "フレーバー" }),
  ]);
  const art = generatedFlavorArt(id);
  return art ? windowArt(item, art.url, art.box, art.size, size, "generated", fallback) : fallback();
}
function productArt(item, flavor, size = 66) {
  const textArt = () => el("span.shop-product-art", { "aria-hidden": "true", dataset: { productArt: item.id } }, [
    el("span.shop-type-mark", { style: flavor ? { fontSize: "11px", letterSpacing: "0", whiteSpace: "nowrap" } : {}, text: flavor ? "フレーバー" : item.type === "hms" ? "HMD" : item.type === "homeware" ? "台" : TYPE_LABEL[item.type] || "機材" }),
  ]);
  const botanical = () => FLAVOR_BOXES[SHOP_FLAVORS.indexOf(item.id)] ? windowArt(item, FLAVOR_ART, FLAVOR_BOXES[SHOP_FLAVORS.indexOf(item.id)],
    [1774, 887], size, "botanical", textArt) : textArt();
  const generated = flavor ? generatedFlavorArt(item.id) : COAL_BOX_ART[item.id] || SHOP_EQUIPMENT_ART[item.art || item.id];
  if (generated) return windowArt(item, generated.url, generated.box, generated.size, size, "generated", flavor ? botanical : textArt);
  if (flavor) return botanical();
  const art = EQUIP_ART[item.art || item.id];
  return art ? el("span.shop-product-art", { "aria-hidden": "true", dataset: { productArt: item.id } }, [artImg(art, 60)]) : textArt();
}
/** 制作の機材選びも、ショップで採用済みの商品の絵を使う（PHN）。絵の無い機材は null（札は文字だけになる）。 */
export function equipmentProductArt(id, size = 96) {
  const item = DB.equipById?.[id];
  if (!item || !(COAL_BOX_ART[item.id] || SHOP_EQUIPMENT_ART[item.art || item.id] || EQUIP_ART[item.art || item.id])) return null;
  return productArt(item, false, size);
}
function shopHeader(sub, money, name = "Dr.fookah", branded = false) {
  return el("header.shop-head", [branded ? el("h2.shop-brand", [storeLogo("shop", { width: 100, height: 44 }), el("span", { text: name })]) : el("h2", { text: name }), el("span.shop-sub", { text: sub }), money]);
}
const rioUnavailable = () => rioVisitReason(state);
const homeShopInFlight = new WeakSet();

/** 入店前に行き先を選ぶ。買い出し・大会準備の案内では、そのまま1Fへ進む。戻り値は従来どおり。 */
export async function openShop(opts = {}) {
  if (opts.branch === "tokyo") {
    // 第3章の東京と、第5章に東京へ来た時（#2033）。品ぞろえは第3章の東京店と同じ（ナイトサイドはヴォルクへの配達の後から。#1657）。
    if (![3, 5].includes(state.chapter)) return null;
    return openCounter({ flavorIds: tokyoShopFlavors(state), stockChapter: 3, shopName: TOKYO_SHOP_NAME, background: bgUrl("bg_fookah_tokyo"), kujiShop: "tokyo" });
  }
  if (opts.branch === "dubai") {
    // 第4章のドバイと、第5章にドバイへ来た時（#2033 E）。シーシャくじもほかの店と同じく引ける（2026-11-02 オーナー
    // 「お金の使い道としてドクターフーカーくじを各地で」）。くじは店ごとに1種類で、ドバイ店は特注台くじ（KJ11）。
    if (![4, 5].includes(state.chapter)) return null;
    return openCounter({ flavorIds: DUBAI_FLAVORS, stockChapter: 4, shopName: DUBAI_SHOP_NAME,
      subtitle: "日本で出た葉がそろう", background: bgUrl("bg_fookah_dubai"), branded: true, kujiShop: "dubai" });
  }
  if (opts.branch === "widehanga") {
    if (state.chapter < 2) return null;
    return openCounter({ flavorIds: WIDEHANGA_FLAVORS, stockChapter: 2, shopName: WIDEHANGA_SHOP_NAME, background: CITY_BACKGROUNDS.shop, kujiShop: "widehanga" });
  }
  const owner = state;
  if (homeShopInFlight.has(owner)) return null;
  homeShopInFlight.add(owner);
  try {
    const greeted = await greetHomeShop(opts);
    // LOAD・タイトルで捨てた買い出しの呼出し元を再開しない。旧counter/入口と同じ境界。
    if (state !== owner) return new Promise(() => {});
    if (!greeted) return null;
    if (!opts.errand && !opts.direct) {
      const destination = await chooseShopFloor();
      if (destination !== "shop") return destination;
    }
    refreshPlaceCue("shop");
    return await openCounter(opts);
  } finally { homeShopInFlight.delete(owner); }
}
// 入口の写真は、入口を出す前に読み込みとデコードを待つ（#3203: 地図から入った直後のフレームで写真の枠が空白だった）。
// 通信が遅くても入口は上限で出し、写真が届くまでは枠に下地を見せる（届いたら外す）。
const FLOOR_PHOTO_WAIT_MS = 1500;
function chooseShopFloor() {
  return new Promise((resolve) => {
    const session = state;
    let finished = false;
    const photos = [];
    const finish = (destination) => {
      if (finished || state !== session || !root.isConnected) return;
      if (destination === "rio" && rioUnavailable()) return;
      finished = true;
      // 2Fは呼び出し側の体力確認後にvisitRioで予約する。見送り時に演出を残さない。
      if (destination === "shop") refreshPlaceCue("shop"); else cancelPlaceCue("shop");
      destination ? SE.select() : SE.cancel();
      retire(root); resolve(destination);
    };
    const unavailable = rioUnavailable();
    const card = (floor, title, desc, bg, destination, disabled = false, label = "") => {
      const photo = el("img", { src: bgUrl(bg), alt: "", decoding: "async" });
      const picture = el("span.shop-floor-picture", { dataset: { loading: "true" } }, [photo, el("span.shop-floor-number", { text: floor })]);
      const shown = () => { delete picture.dataset.loading; };
      // 読めなかった写真は下地のまま残す（空白の枠にしない）。
      photos.push(photo.decode().then(shown, () => { if (photo.complete && photo.naturalWidth) shown(); }));
      return el(`button.shop-floor${floor === "2F" ? ".showroom" : ""}`, {
        disabled, ...(label ? { "aria-label": `${title}・${label}` } : {}), dataset: { test: destination === "rio" ? "shop-upstairs" : "shop-enter" }, onclick: () => finish(destination),
      }, [
        picture,
        el("span.shop-floor-caption", [el("b", { text: title }), el("small.shop-badge", { text: desc }), el("span.shop-floor-arrow", { text: "↗", "aria-hidden": "true" })]),
      ]);
    };
    const root = el("section.shop-paper.shop-entry", { "aria-label": "Dr.fookahの行き先" }, [
      // 入口では HUD の札を隠すので、所持金はヘッダーに出す（#2958）。
      shopHeader("卸直営店", el("div.shop-money", [el("small", { text: "所持金" }), el("span", { text: priceText(state.money) })])),
      el("h3", { text: "今日は、どちらへ？" }),
      el("div.shop-floors", [
        card("1F", "買い物", "⏱ 0", "bg_shop", "shop", false, "時間消費なし"),
        card("2F", "夜のショールーム", unavailable === "2階の相談は夜から" ? "🌙 夜" : unavailable || "相談受付中・1行動消費", "bg_fookah_showroom", "rio", !!unavailable, unavailable === "2階の相談は夜から" ? unavailable : ""),
      ]),
      el("footer.shop-entry-foot", [el("button.shop-back", { text: "← 街に戻る", dataset: { test: "shop-entry-back" }, onclick: () => finish(null) })]),
    ]);
    // 待っている間に別のセーブ・タイトルへ移ったら、古い入口は出さない（finish と同じく解決もしない）。
    Promise.race([Promise.all(photos), sleep(FLOOR_PHOTO_WAIT_MS)]).then(() => {
      if (state === session) showScreen("shop-entry", root);
    });
  });
}

/** 1階物販。数量選択だけでは支払わず、確定時に価格・在庫・経費を再確認する。 */
function openCounter({ errand = null, expense = false, minStock = 1, expenseFlag = "_errand_mint_expensed", flavorIds = SHOP_FLAVORS, stockChapter = 1, shopName = "Dr.fookah", background = null,
  subtitle = stockChapter === 2 ? "柚ヶ谷店・県大会の仕入れ" : "1F ショップ", branded = stockChapter === 2, kuji = true, kujiShop = "home" } = {}) {
  return new Promise((resolve) => {
    const session = state;
    let finished = false, confirming = false, tab = "flavor", category = "all";
    const cart = new Map();
    // 買い出しはフレーバーID（文字列）の時だけ。真偽値などの誤用は「指定なし」として扱い、
    // 在庫の無いIDへの退出条件で店を出られなくなる事故を防ぐ。
    if (typeof errand !== "string") errand = null;
    const firstErrand = ["mint", "lemon"].includes(errand) && expense && ["_errand_mint_expensed", "_errand_lemon_expensed"].includes(expenseFlag) && !session.flags._errand_shop_done;
    setBg(background || bgUrl("bg_shop"), { fast: true, ready: [FLAVOR_ART, ...Object.values(SHOP_ART).map(art => art.url), ...new Set(Object.values(CHARACTER_FLAVOR_ART).map(art => art.url))] });
    playBgm(stockChapter === 2 ? "bgm_yuzugaya" : stockChapter === 4 ? "bgm_dubai" : "kansetsu_shomei_to_black_coffee");
    const body = el("div.shop-body", { tabindex: "0", "aria-label": "商品一覧" });
    const tabs = el("div.shop-tabs", { "aria-label": "売り場" });
    const filters = el("div.shop-filters", { "aria-label": "フレーバーの種類" });
    const money = el("div.shop-money");
    const summary = el("button.shop-summary", { dataset: { test: "shop-summary" }, onclick: () => showOrder() });
    const checkout = el("button.shop-checkout", { dataset: { test: "shop-checkout" }, onclick: () => purchase() });
    const errandName = errand ? shopProductName(DB.flavorById[errand] || {}) : "";
    const errandBox = errand ? el("div.shop-errand", { role: "status" }) : null;
    const live = () => !finished && state === session && root.isConnected;
    const deals = bargainFlavors(flavorIds, session);
    const priceOf = item => priceWithBargain(item, deals);
    const errandPrice = priceOf(DB.flavorById[errand]) || 0;
    const onExpense = id => errand === id && flavorStock(id) < minStock && (expense === "shortfall"
      ? spendableMoney(state) < errandPrice
      : expense && !state.flags[expenseFlag]);
    // 指定品をカートに入れていない支払いでは、その箱の代金を残す。くじにも同じ予算を使う。
    const purchaseBudget = (errandBoxes = 0) => {
      const money = spendableMoney(state);
      if (!errand || onExpense(errand)) return money;
      const boxes = Math.ceil((minStock - flavorStock(errand)) / FLAVOR_BOX_GRAMS);
      return Math.max(0, money - Math.max(0, boxes - errandBoxes) * errandPrice);
    };
    const errandReady = () => flavorStock(errand) >= minStock;
    let refusedAt = -Infinity, refusedReady;
    const refuseOtherPurchase = () => {
      const now = performance.now(), ready = errandReady();
      if (ready === refusedReady && now - refusedAt < 2600) return; // 同じ段の注意だけ連打を抑える。
      refusedAt = now;
      refusedReady = ready;
      SE.error();
      toast(ready ? "「店を出る」を押して、スミさんのところへ戻ろう"
        : `先に頼まれた${errandName}を購入しよう。ほかの買い物は買い出しの後で`, { kind: "warn" });
    };
    const pointTo = (button, active) => {
      if (firstErrand) {
        button.dataset.errandTarget = String(active);
        button.style.outline = active ? "3px solid #84569d" : "";
        button.style.outlineOffset = active ? "2px" : "";
      }
      return button;
    };
    const listed = (id) => flavorIds.includes(id) && releasedFlavor(id);
    // 炭は箱で何箱でも買える消耗品（COAL01）。ほかの機材は1つだけで、持っていれば「所持済み」
    const boxed = (item) => isCoal(item?.id);
    const onSale = (item) => forSale(item, stockChapter, state.chapter);
    const maxOf = (item, flavor) => flavor || boxed(item) ? 99 : 1;
    const lookup = (id) => listed(id) ? { item: DB.flavorById[id], flavor: true } : { item: DB.equipById[id], flavor: false };
    const order = () => {
      const rows = [];
      for (const [id, quantity] of cart) {
        const { item, flavor } = lookup(id);
        if (!item || !Number.isInteger(quantity) || quantity < 1 || quantity > maxOf(item, flavor)
          || !flavor && (!onSale(item) || !boxed(item) && state.owned.includes(id))) { cart.delete(id); continue; }
        const free = flavor && onExpense(id);
        rows.push({ item, flavor, quantity, free, cost: (flavor ? priceOf(item) : item.buy_price) * (quantity - (free ? 1 : 0)) });
      }
      return rows;
    };
    const change = (id, delta) => {
      if (!live()) return;
      if (firstErrand && delta > 0 && id !== errand) { refuseOtherPurchase(); return; }
      const { item, flavor } = lookup(id);
      if (!item || !flavor && (!onSale(item) || !boxed(item) && state.owned.includes(id))) return;
      const n = Math.max(0, Math.min(maxOf(item, flavor), (cart.get(id) || 0) + delta));
      if (n) cart.set(id, n); else cart.delete(id);
      SE.click(); render(`${delta < 0 && n ? "minus" : "buy"}-${id}`);
    };
    const quantityPicker = (item, flavor) => {
      const n = cart.get(item.id) || 0, name = shopProductName(item);
      return el("div.shop-quantity", [
        el("button.shop-step", { text: "−", disabled: !n, "aria-label": `${name}を1つ減らす`, dataset: { test: `minus-${item.id}` }, onclick: () => change(item.id, -1) }),
        el("output", { text: n, "aria-label": `${name}の購入数`, dataset: { test: `quantity-${item.id}` } }),
        pointTo(el("button.shop-step.plus", { text: "＋", disabled: n >= maxOf(item, flavor), "aria-label": `${name}を1つ追加`, dataset: { test: `buy-${item.id}` }, onclick: () => change(item.id, 1) }),
          item.id === errand && !n && flavorStock(errand) < minStock),
      ]);
    };
    const detail = (item, flavor) => {
      if (!live()) return;
      // 台は装備欄ではなく、家シーシャで実際に使う台と比べる。
      const current = !flavor && DB.equipById[item.type === "homeware" ? homeRig()?.id : state.equip[item.type]];
      const fGuide = flavor ? flavorThermalGuide(item) : null;
      modal({ title: shopProductName(item), className: "shop-dialog", body: el("div.shop-detail", [
        productArt(item, flavor, 112), el("span.shop-detail-category", { text: flavor ? CAT_LABEL[item.category] : TYPE_LABEL[item.type] }),
        el("p.shop-detail-price", { text: flavor ? `所持 ${flavorStock(item.id)}g ／ 1箱 ${FLAVOR_BOX_GRAMS}g・${yen(priceOf(item))}${priceOf(item)<item.price ? "（掘り出し物）" : ""}`
          : boxed(item) ? `所持 ${coalStock(item.id)}個 ／ 1箱 ${coalBoxPieces(item.id)}個・${yen(item.buy_price)}${newRelease(item) ? "（新発売）" : ""}`
          : `${yen(item.buy_price)}${item.capacity ? ` ／ 容量 ${item.capacity}g` : ""}` }),
        boxed(item) ? el("p", { text: "家シーシャで3個、大会は炭の配置と調整で使う。足りない時は大会がフラット炭を支給する", dataset: { test: "shop-coal-use" } }) : null,
        // 葉の特徴は熟練度で分かっていく（FMI01〜03）。札の上に今の熟練度
        flavor ? el("p.flavor-info-mastery", { text: masteryLabel(state, item.id, DB.flavorById), dataset: { test: "shop-flavor-mastery" } }) : null,
        current ? el("p.shop-current", { text: `${item.type === "homeware" ? "家で使用中" : "装備中"}：${current.name}${current.capacity ? `（${current.capacity}g）` : ""}` }) : null,
        flavor ? flavorFeatureCard(item, { description: shopText(item.description), makerLabel: shopText(fGuide?.makerLabel || "") })
          : equipmentGuide(item, current?.id),
      ]), options: [{ label: "一覧に戻る", value: null, primary: true, test: "shop-detail-close" }] });
    };
    const productRow = (item, flavor, total) => {
      const owned = !flavor && !boxed(item) && state.owned.includes(item.id), selected = cart.has(item.id);
      const needed = flavor && errand === item.id && flavorStock(item.id) < minStock;
      const price = flavor ? priceOf(item) : item.buy_price;
      const expenseBox = flavor && onExpense(item.id);
      // 表示用。次の1箱が指定品なら、その箱の取り置き分も使える。経費が出るのは先頭の1箱だけ。
      const nextBudget = purchaseBudget((cart.get(errand) || 0) + Number(item.id === errand));
      const nextCost = expenseBox && !selected ? 0 : price;
      const short = !owned && (cart.get(item.id) || 0) < maxOf(item, flavor) && nextCost > nextBudget - total;
      const unit = flavor ? ` 1箱（${FLAVOR_BOX_GRAMS}g）` : boxed(item) ? ` 1箱（${coalBoxPieces(item.id)}個）` : "";
      const name = `${shopProductName(item)}${unit}`;
      // 量（1箱の中身）は名前の後ろの span。横画面は今までどおり名前に続けて読み、縦画面の商品の札（#4801）では値段の段の右端に小さく出す
      const held = flavor ? flavorStock(item.id) : boxed(item) ? coalStock(item.id) : null;
      return el(`div.shop-row.product${selected ? ".selected" : ""}${needed ? ".errand" : ""}${short ? ".short" : ""}`, [
        el("button.shop-product", { dataset: { test: `detail-${item.id}` }, "aria-label": `${name}の詳細`, onclick: () => detail(item, flavor) }, [
          productArt(item, flavor), el("span.shop-main", [el("b", [shopProductName(item), unit ? el("span.shop-unit", { text: unit }) : null]),
            el("small.shop-feature-tags", { text: flavor ? `${priceOf(item)<item.price ? "掘り出し物 · " : ""}${flavorTags(item)}` : `${newRelease(item) ? "新発売 · " : ""}${equipmentUse(item).use}` }),
          ]),
        ]),
        // 持っていない葉・炭（0）は is-zero。縦画面の札では、持っている時だけ絵の隅に所持の札を出す
        el(`span.shop-stock${held === 0 ? ".is-zero" : ""}`, flavor ? [el("small", { text: "所持" }), el("span", { text: `${flavorStock(item.id)}g` })]
          : boxed(item) ? [el("small", { text: "所持" }), el("span", { text: `${coalStock(item.id)}個`, dataset: { test: `coal-stock-${item.id}` } })]
          : [el("small", { text: item.type === "hms" ? "HMD" : TYPE_LABEL[item.type] })]),
        el(`span.shop-price${expenseBox ? ".expense" : ""}`, { text: expenseBox ? "経費・1箱無料" : priceText(price) }),
        owned ? el("span.shop-owned", { text: Object.values(state.equip).includes(item.id) ? "装備中" : "所持済み" }) : quantityPicker(item, flavor),
      ]);
    };
    const confirmSale = async (name, price) => {
      if (!live() || confirming) return false;
      confirming = true;
      try {
        const ok = await modal({ title: "売却", className: "shop-dialog", body: `${name}を${yen(price)}で売りますか？`, options: [
          { label: "やめる", value: false }, { label: "売る", value: true, primary: true, test: "shop-sell-confirm" },
        ] });
        return live() && ok;
      } finally {
        confirming = false;
      }
    };
    const sellRows = () => {
      // 炭は消耗品なので売らない（COAL01）
      const rows = state.owned.map((id) => DB.equipById[id]).filter((e) => e && !isCoal(e.id) && !Object.values(state.equip).includes(e.id)).map((e) =>
        el("div.shop-row", [productArt(e, false),
          el("div.shop-main", [el("b", { text: e.name }), el("small", { text: e.kuji_only ? "くじ限定の台なので売れない" : e.unsellable ? "贈り物なので売れない" : "中古買い取り" })]),
          e.unsellable ? el("span.shop-owned", { text: "売却不可", dataset: { test: `sell-locked-${e.id}` } }) : el("button.btn.small", {
            text: `${yen(e.sell_price)}で売る`, dataset: { test: `sell-${e.id}` }, onclick: async () => {
              if (!await confirmSale(e.name, e.sell_price)) return;
              if (sellEquipment(e.id)) { save(); SE.money(); }
              else { SE.error(); toast("これは売れない", { kind: "warn" }); }
              render();
            },
          }),
        ]));
      rows.push(...goodsSellRows(() => { if (live()) { save(); render(); } }, confirmSale));
      return rows.length ? rows : [el("p.shop-empty", { text: "売れる物がありません（装備中の機材は売れません）" })];
    };
    function render(focusTest = null) {
      if (finished || state !== session) return;
      const scroll = body.scrollTop, rows = order(), count = rows.reduce((n, r) => n + r.quantity, 0), total = rows.reduce((n, r) => n + r.cost, 0);
      money.replaceChildren(el("small", { text: stockChapter === 2 ? "所持金（帰りの200円を確保）" : "所持金" }), el("span", { text: priceText(state.money) }));
      if (errandBox) {
        const done = errandReady();
        const subsidized = onExpense(errand);
        errandBox.classList.toggle("done", done);
        errandBox.textContent = done ? `✓ ${errandName}を仕入れた。店を出て戻ろう` : `${errandName}を1箱選んで、下のボタンで購入${onExpense(errand) ? "（1箱は店の経費）" : ""}`;
        if (!done && purchaseBudget() < spendableMoney(state)) errandBox.textContent += `（指定品の代金 ${priceText(errandPrice)} を確保）`;
        if (firstErrand) {
          const step = done ? "leave" : count ? "purchase" : tab !== "flavor" ? "return-tab"
            : category !== "all" && category !== DB.flavorById[errand].category ? "return-filter" : "select";
          errandBox.dataset.guideStep = step;
          errandBox.textContent = {
            select: `① ${errandName}の「＋」を押そう。${subsidized ? "1箱は店の経費で、所持金は減らない" : "下のボタンで仕入れを確定"}`,
            purchase: `② ↓ 下のボタンで${errandName}を${subsidized ? "受け取ろう。所持金は減らない" : "仕入れよう"}`,
            leave: "③ 受け取り済み。「店を出る」を押して、スミさんのところへ戻ろう",
            "return-tab": `①「フレーバー」に戻り、${errandName}を選ぼう。今日は頼まれた葉だけ仕入れる`,
            "return-filter": `①「すべて」に戻り、${errandName}の「＋」を押そう`,
          }[step];
        }
      }
      tabs.querySelectorAll("button").forEach((b) => { b.classList.toggle("on", b.dataset.tab === tab); b.setAttribute("aria-pressed", String(b.dataset.tab === tab));
        pointTo(b, errandBox?.dataset.guideStep === "return-tab" && b.dataset.tab === "flavor"); });
      filters.hidden = tab !== "flavor";
      filters.querySelectorAll("button").forEach((b) => { b.classList.toggle("on", b.dataset.category === category); b.setAttribute("aria-pressed", String(b.dataset.category === category));
        pointTo(b, errandBox?.dataset.guideStep === "return-filter" && b.dataset.category === "all"); });
      const items = groupShopFlavors(flavorIds.filter(listed).map((id) => DB.flavorById[id]).filter((f) => f && (category === "all" || category === f.category)));
      if (firstErrand) items.sort((a, b) => Number(b.id === errand) - Number(a.id === errand));
      body.replaceChildren(...(tab === "flavor" ? items.map((f) => productRow(f, true, total))
        : tab === "equip" ? DB.equipment.filter(onSale).map((e) => productRow(e, false, total)) : tab === "kuji" ? kujiRows(() => { if (live()) render(); }, kujiShop, purchaseBudget) : sellRows()));
      body.scrollTop = scroll;
      const budget = purchaseBudget(cart.get(errand) || 0);
      summary.replaceChildren(el("small", { text: "合計" }), el("strong", { text: priceText(total) }),
        budget >= total ? el("span", { text: `購入後 ${priceText(state.money - total)}` })
          : el("span.short", { text: `あと ${priceText(total - budget)}` }));
      summary.disabled = !count;
      summary.setAttribute("aria-label", `選択した${count}点の内容を確認。合計${yen(total)}`);
      checkout.disabled = !count || total > budget;
      summary.hidden = checkout.hidden = !count && (tab === "kuji" || tab === "sell");
      checkout.textContent = firstErrand && errandReady() ? "受け取り済み"
        : firstErrand && onExpense(errand) ? "店の経費で受け取る" : count ? `${count}${rows.every((r) => r.flavor || boxed(r.item)) ? "箱" : "点"}を購入する →` : "商品を選んでください";
      pointTo(checkout, errandBox?.dataset.guideStep === "purchase" && !checkout.disabled);
      pointTo(leaveButton, errandBox?.dataset.guideStep === "leave");
      if (focusTest) {
        const button = body.querySelector(`[data-test="${focusTest}"]`);
        if (button && !button.disabled) button.focus({ preventScroll: true });
      }
    }
    function purchase() {
      if (!live() || confirming) return;
      const rows = order(), total = rows.reduce((n, r) => n + r.cost, 0);
      if (!rows.length) return;
      if (firstErrand && rows.some(r => !r.flavor || r.item.id !== errand)) { refuseOtherPurchase(); return; }
      if (purchaseBudget(cart.get(errand) || 0) < total) { SE.error(); toast("お金が足りない", { kind: "warn" }); render(); return; }
      // 非同期処理を挟まず、支払いと全商品の反映を終えてから一度保存する。
      addMoney(-total);
      for (const { item, flavor, quantity, free } of rows) {
        if (flavor) { addFlavorStock(item.id, quantity * FLAVOR_BOX_GRAMS); if (free) state.flags[expenseFlag] = true; }
        else if (boxed(item)) addCoalBoxes(item.id, quantity);
        else state.owned.push(item.id);
      }
      // Dr.fookah のサービス: 1回の会計の5,000円ごとに、くじ券を1枚（GCH27・2026-12-04 オーナー「5000円買い物ごとにくじ券あげてもいいかもサービスで」）。
      // 払った額（店の経費の分は除く）で数える。くじを引いたお金は数えない（くじのタブには会計が無い）
      const service = grantKujiTickets(Math.floor(total / SHOP_TICKET_YEN), "shop_service");
      cart.clear(); save(); SE.money();
      toast(service ? `仕入れが完了しました。サービスで、くじ券を${service}枚もらった` : "仕入れが完了しました", { kind: "good" }); render();
    }
    async function showOrder() {
      if (!live() || confirming) return;
      const rows = order(); if (!rows.length) return;
      confirming = true;
      const clear = await modal({ title: "選択した商品", className: "shop-dialog", body: el("div.shop-order", rows.map((r) => el("p", [
        el("span", { text: `${shopProductName(r.item)} × ${r.quantity}` }), el("b", { text: priceText(r.cost) }),
      ]))), options: [{ label: "選択をクリア", value: true, test: "shop-clear" }, { label: "一覧に戻る", value: false, primary: true }] });
      confirming = false;
      if (!live()) return;
      if (clear) cart.clear(); render();
    }
    const leave = async () => {
      if (!live() || confirming) return;
      if (errand && !errandReady()) {
        SE.error(); tab = "flavor"; category = "all"; render();
        body.querySelector(".errand")?.scrollIntoView({ block: "nearest" });
        toast(`${errandName}を購入してから戻ろう`, { kind: "warn" }); return;
      }
      if (order().length) {
        confirming = true;
        const ok = await modal({ title: "買い物を終える", className: "shop-dialog", body: "選択した商品は、まだ購入していません。選択を取り消して店を出ますか？", options: [
          { label: "買い物に戻る", value: false }, { label: "店を出る", value: true, primary: true, test: "shop-discard-leave" },
        ] });
        confirming = false;
        if (!ok || !live()) return;
      }
      finished = true; SE.cancel(); retire(root); resolve(null);
    };
    for (const [id, label] of [["flavor", "フレーバー"], ["equip", "機材"], ...(kuji && hasKuji(kujiShop) ? [["kuji", "シーシャくじ"]] : []), ["sell", "売却"]]) {
      tabs.append(el("button.shop-tab", { text: label, dataset: { tab: id, test: `shop-tab-${id}` }, onclick: () => {
        if (!live()) return;
        if (tab !== "kuji" && id === "kuji") {
          // 引く前に、演出の絵（その店のくじの抽選器・玉・札）を読み込んでおく（初めて回すときに部品が欠けないように）
          import("../motions/kuji-art.js").then((art) => kujiLooks(kujiShop).forEach((look) => art.warmKujiArt(look))).catch(() => {});
          import("../motions/garagara.js").catch(() => {}); // 演出のコードと、後ろの光の下ごしらえも先に済ませる
        }
        tab = id; body.scrollTop = 0; SE.click(); render();
      } }));
    }
    for (const [id, label] of [["all", "すべて"], ["cooling", "清涼"], ["fruit", "フルーツ"], ["sweet", "スイート"], ["spice", "スパイス"], ["floral", "フローラル"]]) {
      filters.append(el("button.shop-filter", { text: label, dataset: { category: id }, onclick: () => { if (!live()) return; category = id; body.scrollTop = 0; SE.click(); render(); } }));
    }
    filters.append(el("span", { text: `1箱 ${FLAVOR_BOX_GRAMS}g` }));
    const leaveButton = el("button.shop-back", { text: "← 店を出る", dataset: { test: "shop-leave" }, onclick: leave });
    const root = showScreen("shop", el("section.shop.shop-paper", { "aria-label": "Dr.fookah ショップ" }, [
      shopHeader(subtitle, money, shopName, branded), errandBox, tabs, filters, body,
      el("footer.shop-foot", [leaveButton, summary, checkout]),
    ]));
    // 過去の画面のイベントが、新しくロードしたセーブや閉店後の状態へ届かないようにする。
    root.addEventListener("click", (event) => {
      if (!live()) { event.preventDefault(); event.stopImmediatePropagation(); return; }
      // くじの表示・既存担当のdraw処理はそのまま、初回だけ購入入力を手前で断る。
      // 「?」（案内）は買い物ではないので断らない。
      if (firstErrand && event.target.closest?.(".kuji-row button:not(.kuji-help)")) {
        event.preventDefault(); event.stopImmediatePropagation(); refuseOtherPurchase();
      }
    }, true);
    render();
  });
}

export async function visitRio() {
  if (state.phase !== "daily" || rioUnavailable()) return false;
  cueTransition("place", { spotId: "shop", label: "Dr.fookah", area: "ショップ" });
  addStamina(-14);
  state.visitedDay.rio = state.day;
  const owner = state;
  const completed = await visitChar("rio");
  if (!completed || state !== owner) return false;
  // 3回目で限定フレーバー（NIGHTSIDE アールグレイ試作）を分けてもらえる
  if ((state.story.rio || 0) >= 3 && state.flags._rio_sample && !state.flags._rio_sample_received) {
    // 旧セーブも、0gのキー／所持履歴があれば受領済み。使い切った葉を補充しない。
    const received = Object.hasOwn(state.flavorStock || {}, "nightside_earlgrey")
      || state.flavors.includes("nightside_earlgrey");
    state.flags._rio_sample_received = true;
    if (!received) {
      addFlavorStock("nightside_earlgrey", FLAVOR_BOX_GRAMS);
      toast("限定フレーバー「NS アールグレイ（試作）」を手に入れた", { kind: "good", se: "get" });
    }
  }
  return true;
}
