import { ownsSkin, rememberRigFinish, rigBackdropName } from "../core/tool-skins.js";
import { coalShape } from "../craft/coals.js";
import { equipmentBaseArt, equipmentFamilyName, equipmentFinish, equipmentStyle } from "../craft/equipment-style.js";
import { storeLogo, STORE_LOGOS, storeLogoUrl } from "../core/store-logos.js";
import { portraitOnly } from "../core/portrait-mode.js";
import { shopEl as el, shopCrop, shopDialog } from "./shop-elements.js";
import { shopGuideEl } from "./shop-guide.js";
import { rokuroArt, rokuroFamily, rokuroShape } from "../core/rokuro.js";
import { closeSumiRigLoan, equippedRigId, isOwnedRig, SUMI_RIG_RETURN_NOTICE } from "../core/home-rig-pick.js";
import { spendableMoney } from "../core/travel-budget.js";
// Dr.fookah（問屋街の卸直営店）。フレーバー・機材の売り買いは時間を使わない。
// 2階のショールーム（凛想）へ上がると1行動使う。
import { CITY_BACKGROUNDS } from "../core/city-locations.js";
import { WIDEHANGA_FLAVORS, WIDEHANGA_SHOP_NAME, TOKYO_FLAVORS, TOKYO_SHOP_NAME, DUBAI_LOCAL_FLAVORS, DUBAI_SHOP_NAME, tokyoShopFlavors } from "./shop-catalogs.js";
import { el as dom, yen, sleep } from "../core/util.js";
import { leafTastes } from "../craft/leaf-tastes.js";
import { shopText, shopProductName, shopListName, groupShopFlavors, flavorAttribute } from "./shop-display.js";
import { DB, bgUrl, img } from "../core/data.js";
import { makingArtwork } from "../core/making-art.js";
import { TABLETOP_STAND, TOURNAMENT_STAND } from "../core/scene-art.js";
import { showScreen, setBg, toast, modal, retire } from "../core/ui.js";
import { state, save } from "../core/state.js";
import { growthSkill, SKILL_TUNING } from "../core/growth-effects.js";
import { cueTransition, refreshPlaceCue, cancelPlaceCue } from "../core/transitions.js";
import { addMoney, addStamina } from "../core/stats.js";
import { SE, playBgm, warmKujiAudio } from "../core/audio.js";
import { visitChar } from "./spots.js";
import { RIO_AWAY_DAY, SHOP_TICKET_YEN } from "../core/rules.js";
import { rioUnavailable as rioVisitReason } from "./spot-hours.js";
import { kujiRows, hasKuji, kujiLooks, goodsSellRows } from "./kuji.js";
import { grantKujiTickets } from "./kuji-tickets.js";
import { SHOP_ART } from "./shop-art.js";
import { CHARACTER_FLAVOR_ART } from "./shop-art-character-flavors.js";
import { generatedFlavorArt, windowArt } from "./shop-product-art.js";
import { SHOP_EQUIPMENT_ART } from "./shop-equipment-art.js";
import { COAL_BOX_ART } from "./coal-box-art.js";
import { isCoal, coalStock, coalBoxPieces, addCoalBoxes } from "../core/coal-stock.js";
import { flavorThermalGuide } from "../craft/temperature-model.js";
import { formatForChapter } from "../craft/tournament-format.js";
import { flavorFeatureCard, flavorTags, equipmentUse, equipmentGuide } from "../craft/flavor-guide.js";
import { masteryLabel } from "../core/flavor-mastery.js";
import { greetHomeShop } from "./shop-greeting.js";

export { flavorPackageArt } from "./shop-product-art.js";

// 店頭に並ぶフレーバー（ch1）。定番＋レシピ帳のヒントで出てくる組み合わせの材料
export const SHOP_FLAVORS = [
  "mint", "double_apple", "blueberry", "strawberry", "vanilla", "coconut", "mango",
  "lemon", "peach", "orange", "grape", "banana", "cinnamon", "rose", "lychee",
  "cardamom", "lavender", "cola", "gum_cinnamon", "bombshell", "cotton_candy",
  // みんとの新作「ミント×グレープフルーツ、仕上げに蜂蜜」を自分でも組める
  "grapefruit", "honey",
  // エキストラ募集の推しフレーバー（AIU34）。店ごとの内訳は shop-catalogs.js も
  "lemongrass",
  // リラックスの葉を各章に置く（AIU38）
  "chamomile",
  // 初回の買い出し後、day_min に従って2・4・7日目に入荷。
  "oolong", "yogurt", "yuzu", "butter", "midsummer",
];
// 最終章の地元店。遠征先の果物も地元で買い直せる。新作12種はドバイ店の併売に含めない。
const HOME_FINAL = [
  "pineapple", "raspberry", "melon", "watermelon",
  "kiwi", "blue_haven", "dulce", "pancake", "lemon_cake", "tiramisu",
  "popcorn", "basil", "chili_sauce", "matcha", "cucumber", "cactus",
];
/** 第4章ドバイ店: 現地で初めて買える葉と、地元・柚ヶ谷・東京の各店で扱ってきた葉を全部（発売章の絞り込みは店頭で行う） */
export const DUBAI_FLAVORS = [...new Set([...DUBAI_LOCAL_FLAVORS, ...SHOP_FLAVORS, ...WIDEHANGA_FLAVORS, ...TOKYO_FLAVORS])];
/** 店頭には発売済みの販売品だけを並べる。持ち越しの在庫や支給品はそのまま使える。 */
export function releasedFlavor(id, chapter = state?.chapter) {
  const flavor = DB.flavorById[id];
  return !!flavor && !flavor.not_for_sale && (flavor.chapter_min || 1) <= (chapter || 1);
}
// 最初の買い出しは初日の棚。章を進めた旧保存には初日の制限を掛けない。
function inStockToday(id, s) {
  return releasedFlavor(id, s.chapter)
    && (s.chapter !== 1 || (DB.flavorById[id].day_min || 1) <= (s.day || 1));
}
export function homeShopFlavors(s, firstErrand = false) {
  const date = firstErrand ? { chapter: 1, day: 1 } : s;
  const shelf = date.chapter >= 5 ? [...SHOP_FLAVORS, ...HOME_FINAL] : SHOP_FLAVORS;
  return shelf.filter(id => inStockToday(id, date));
}
const CAT_LABEL = { fruit: "フルーティ", sweet: "スイート", fresh: "刺激", deep: "リラックス" };
const flavorFamily = flavorAttribute;
const TYPE_LABEL = { bowl: "ボウル", hms: "HMD", charcoal: "炭", homeware: "シーシャ台" };
const newShopBackdrop = item => item.type === "homeware" && !ownsSkin(state, item.id) && rigBackdropName(item.id);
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
  return [...new Set(catalog)].filter(id => inStockToday(id, s))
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

/** 店頭はハガル・HMD・炭と、店の品揃えに応じた通常のシーシャ台を扱う。 */
export function forSale(item, chapter = 1, current = chapter) {
  if (!item || item.not_for_sale) return false;
  if (item.type === "homeware") return item.buy_price > 0 && item.chapter_min <= chapter;
  const isCharcoal = item.type === "charcoal";
  const stocked = isCharcoal ? isCoal(item.id) : !!equipmentStyle(item)?.[item.type];
  // PROの炭は第3章から、どの店でも買える。
  return stocked && (item.chapter_min || 1) <= (isCharcoal ? Math.max(chapter, current) : chapter);
}
/** 第3章のPROの炭のように、出たばかりの章だけ「新発売」と出す */
export const newRelease = (e, chapter = state?.chapter) => !!e?.new_release && (e.chapter_min || 1) === chapter;
/** 売れる機材か（贈り物は売れない・装備中も売れない） */
export const sellable = (e) => !!e && !e.unsellable && !isCoal(e.id) && !Object.values(state.equip || {}).includes(e.id);

/** 機材を売る。贈り物（unsellable）・装備中・未所持は、ボタンの出し分けに関係なくここで断る */
export function sellEquipment(id) {
  const e = DB.equipById[id];
  if (!e || !state.owned.includes(id) || !sellable(e)) return false;
  // 最後の台を手放しても卓上台を借り直さない。
  if (e.type === "homeware") closeSumiRigLoan(state);
  state.owned = state.owned.filter((x) => x !== id);
  rememberRigFinish(state.flags, id);
  addMoney(e.sell_price);
  return true;
}

const priceText = (n) => `¥${Math.round(n).toLocaleString("ja-JP")}`;
const FLAVOR_ART = new URL("../../img/shop/flavors.webp", import.meta.url).href;
// 原画1774×887の切り出し範囲。品揃えが変わっても代替画像がずれないように商品IDで引く。
const FLAVOR_BOXES = {
  mint: [24, 76, 270, 241], double_apple: [322, 78, 277, 242], blueberry: [609, 89, 280, 229],
  strawberry: [891, 75, 286, 244], vanilla: [1180, 83, 304, 246], pineapple: [1487, 28, 270, 296],
  coconut: [10, 335, 285, 265], mango: [311, 335, 296, 271], lemon: [607, 334, 283, 272],
  peach: [893, 336, 291, 266], orange: [1185, 337, 301, 268], grape: [1490, 329, 275, 276],
  melon: [19, 608, 280, 252], watermelon: [310, 607, 288, 251], banana: [607, 600, 281, 259],
  cinnamon: [889, 609, 288, 247], rose: [1183, 606, 309, 255], lychee: [1485, 602, 281, 260],
};
const BOWL_ART = {
  silicone_bowl: "bowl_empty_silicone.png", hagal_80beat: "bowl_empty_phunnel.png", suyaki_hagal: "bowl_empty_clay.png",
};
// 金七宝や金縁まで描いた機種は、ショップ・装備・くじでもそのままの色を使う。
const renderedHmd = item => item?.type === "hms" && SHOP_EQUIPMENT_ART[item.base || item.art || item.id];
export function equipmentArtFilter(item) {
  // 宵藍リッドなどの限定色は元の機種の刻印を残して着色する。
  if (rokuroShape(item?.id) || (renderedHmd(item) && !item.base)) return;
  return equipmentFinish(item);
}
export function equipmentArtwork(item) {
  if (!item) return null;
  const hmd = renderedHmd(item);
  if (hmd) return hmd;
  if (item.type === "charcoal") return SHOP_EQUIPMENT_ART[coalShape(item.id) + "_charcoal"];
  if (item.id === "home_rig_pro" || item.id === "home_rig_set") {
    const { file, crop, size } = item.id === "home_rig_pro" ? TOURNAMENT_STAND : TABLETOP_STAND;
    return { url: img(`ui/scene_props/${file}`), box: crop, size };
  }
  const base = DB.equipById[equipmentBaseArt(item)] || item;
  const key = base.art || base.id;
  if (SHOP_EQUIPMENT_ART[key]) return SHOP_EQUIPMENT_ART[key];
  const file = rokuroArt(rokuroShape(item.id), rokuroFamily(item.id))?.cool ?? BOWL_ART[key];
  return makingArtwork(file);
}
function productArt(item, flavor, size = 66, generated = flavor ? generatedFlavorArt(item.id) : equipmentArtwork(item), vertical = false, lazy = false) {
  const box = flavor ? FLAVOR_BOXES[item.id] : null;
  const finish = flavor ? null : equipmentArtFilter(item);
  if (vertical) {
    const missing = () => document.createDocumentFragment();
    const botanical = () => {
      return box ? shopCrop("span.shop-product-art.botanical", { url: FLAVOR_ART, box, size: [1774, 887] }, size,
        { fallback: missing, lazy }) : missing();
    };
    const fallback = flavor ? botanical : missing;
    return generated ? shopCrop("span.shop-product-art.generated", generated, size, { margin: .88, filter: finish, fallback, lazy }) : fallback();
  }
  const textArt = () => dom("span.shop-product-art", { "aria-hidden": "true", dataset: { productArt: item.id } }, [
    dom("span.shop-type-mark", { style: flavor ? { fontSize: "11px", letterSpacing: "0", whiteSpace: "nowrap" } : {}, text: flavor ? "フレーバー" : item.type === "hms" ? "HMD" : item.type === "homeware" ? "台" : TYPE_LABEL[item.type] || "機材" }),
  ]);
  const botanical = () => box ? windowArt(item, FLAVOR_ART, box,
    [1774, 887], size, "botanical", textArt) : textArt();
  const node = generated ? windowArt(item, generated.url, generated.box, generated.size, size, "generated", flavor ? botanical : textArt)
    : flavor ? botanical() : textArt();
  if (finish) node.style.filter = finish;
  return node;
}
/** 制作の機材選びにもショップと同じ基本形・仕上げを使う。 */
export function equipmentProductArt(id, size = 96, { vertical = false } = {}) {
  const item = DB.equipById?.[id];
  const artwork = equipmentArtwork(item);
  return artwork ? productArt(item, false, size, artwork, vertical) : null;
}
function shopLogo() {
  if (!portraitOnly()) return storeLogo("shop", { width: 100, height: 44 });
  const { name, sheet, frame } = STORE_LOGOS.shop;
  const logo = shopCrop("span.store-logo", { url: storeLogoUrl("shop"), size: sheet, box: frame }, [100, 44],
    { fallback: () => el("span.store-logo.missing", { text: name }) });
  logo.setAttribute("role", "img");
  logo.setAttribute("aria-label", name + "のロゴ");
  return logo;
}
function shopHeader(sub, money, name = "Dr.fookah", branded = false) {
  return el("header.shop-head", [
    branded ? el("h2.shop-brand", [shopLogo(), el("span", { text: name })]) : el("h2", { text: name }),
    el("span.shop-sub", { text: sub }), money,
  ]);
}

// 縦ではこの部品をそのままシートに載せる。#screen には画面遷移を管理する空の枠だけを置く。
export function shopParts(status, head, body, foot, identity = "entry", keys = []) {
  const region = nodes => [{ built: nodes.filter(node => node && !node.hidden) }];
  return { tall: true, status, head: region(head), body: region(body), foot: region(foot), identity, keys };
}
const rioUnavailable = () => rioVisitReason(state);
/** 段落ごとに少し空けた、短い案内の本文（縦の小窓は続けた段落を1つの文にまとめるため、行を自分で組む）。 */
const guideLines = (lines) => {
  const body = () => el("div.shop-sample-guide", lines.map((text) => el("p", { text, style: { margin: "0 0 .55em", whiteSpace: "pre-line" } })));
  return { body, verticalLead: body };
};
const homeShopInFlight = new WeakSet();

// 検査用: 店へ入るほかの検査の流れを変えないよう、browser の support.mjs が既定で "off" にする。
// 案内そのものの検査（browser/mix_ideas.mjs）だけが外す。遊ぶ時は使わない。
const sampleGuideOff = () => { try { return globalThis.localStorage?.getItem("suien_recipe_guide") === "off"; } catch { return false; } };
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
      subtitle: "現地の葉と、日本で出た葉", background: bgUrl("bg_fookah_dubai"), branded: true, kujiShop: "dubai" });
  }
  if (opts.branch === "widehanga") {
    if (state.chapter < 2) return null;
    // 品揃えは第2章の棚（stockChapter: 2）のまま。店内見出しの「県大会の仕入れ」は現章が第2章の時だけ（#5590）。
    return openCounter({ flavorIds: WIDEHANGA_FLAVORS, stockChapter: 2, shopName: WIDEHANGA_SHOP_NAME, background: CITY_BACKGROUNDS.shop, kujiShop: "widehanga",
      subtitle: state.chapter === 2 ? "柚ヶ谷店・県大会の仕入れ" : "1F ショップ", branded: state.chapter === 2 });
  }
  const owner = state;
  if (homeShopInFlight.has(owner)) return null;
  homeShopInFlight.add(owner);
  try {
    const greeted = await greetHomeShop(opts);
    // LOAD・タイトルで捨てた買い出しの呼出し元を再開しない。旧counter/入口と同じ境界。
    if (state !== owner) return new Promise(() => {});
    if (!greeted) return null;
    // 初めて自分の買い物で店に来たら、葉とレシピ帳の関係を一度だけ案内する（#5265・RCE08）。
    if (!opts.errand && !opts.direct && !state.flags._recipe_sample_guide && !sampleGuideOff()) {
      state.flags._recipe_sample_guide = true;
      save();
      await modal({ title: "レシピ帳", className: "shop-dialog", ...guideLines([
        "新しい系統の葉を手に入れると、サンプルレシピが5つ載る。",
        "使っても使わなくても、評価には関係ない。",
        "家で組んだ一台は、持ち物のレシピ帳→「家の試作」からオリジナルレシピに残せる。",
      ]), options: [{ label: "買い物へ", value: true, primary: true, test: "recipe-sample-guide-go" }] });
      if (state !== owner) return new Promise(() => {});
    }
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
    const vertical = portraitOnly();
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
        el("span.shop-floor-caption", [
          el("b", { text: title }),
          el("small.shop-badge", { text: vertical ? desc.replace("⏱", "時間").replace("🌙", "") : desc }),
          !vertical && el("span.shop-floor-arrow", { text: "↗", "aria-hidden": "true" }),
        ]),
      ]);
    };
    // 入口では HUD の札を隠すので、所持金はヘッダーに出す（#2958）。
    const header = shopHeader("卸直営店", el("div.shop-money", [el("small", { text: "所持金" }), el("span", { text: priceText(state.money) })]));
    const floors = [
      el("h3", { text: "今日は、どちらへ？" }),
      el("div.shop-floors", [
        card("1F", "買い物", "⏱ 0", "bg_shop", "shop", false, "時間消費なし"),
        card("2F", "夜のショールーム", unavailable === "2階の相談は夜から" ? "🌙 夜" : unavailable || (state.story.rio ? "凛想と話す・1行動消費" : "試作品の相談・1行動消費"), "bg_fookah_showroom", "rio", !!unavailable, unavailable === "2階の相談は夜から" ? unavailable : ""),
      ]),
    ];
    const back = el("button.shop-back", { text: "← 街に戻る", dataset: { test: "shop-entry-back" }, onclick: () => finish(null) });
    const root = dom("section.shop-paper.shop-entry", { "aria-label": "Dr.fookahの行き先" });
    if (vertical) root.verticalShop = shopParts(["Dr.fookah", "卸直営店"], [header], floors, [back]);
    else root.append(header, ...floors, el("footer.shop-entry-foot", [back]));
    // 待っている間に別のセーブ・タイトルへ移ったら、古い入口は出さない（finish と同じく解決もしない）。
    Promise.race([Promise.all(photos), sleep(FLOOR_PHOTO_WAIT_MS)]).then(() => {
      if (state === session) showScreen("shop-entry", root);
    });
  });
}

/** 1階物販。数量選択だけでは支払わず、確定時に価格・在庫・経費を再確認する。 */
function openCounter({ errand = null, expense = false, minStock = 1, expenseFlag = "_errand_mint_expensed", flavorIds = null, stockChapter = 1, shopName = "Dr.fookah", background = null,
  subtitle = stockChapter === 2 ? "柚ヶ谷店・県大会の仕入れ" : "1F ショップ", branded = stockChapter === 2, kuji = true, kujiShop = "home" } = {}) {
  return new Promise((resolve) => {
    const session = state;
    const vertical = portraitOnly();
    const art = (item, flavor, size, image) => productArt(item, flavor, size, image, vertical);
    let finished = false, confirming = false, tab = "flavor", category = "all";
    let products = [];
    const cart = new Map();
    // 買い出しはフレーバーID（文字列）の時だけ。真偽値などの誤用は「指定なし」として扱い、
    // 在庫の無いIDへの退出条件で店を出られなくなる事故を防ぐ。
    if (typeof errand !== "string") errand = null;
    const firstErrand = ["mint", "lemon"].includes(errand) && expense && ["_errand_mint_expensed", "_errand_lemon_expensed"].includes(expenseFlag) && !session.flags._errand_shop_done;
    // 縦は棚の img が近い商品から読む。背景待ちで遠くの棚の画像まで要求しない。
    const ready = vertical ? [] : [FLAVOR_ART, ...Object.values(SHOP_ART).map(art => art.url),
      ...new Set(Object.values(CHARACTER_FLAVOR_ART).map(art => art.url))];
    setBg(background || bgUrl("bg_shop"), { fast: true, ready });
    playBgm(stockChapter === 2 ? "bgm_yuzugaya" : stockChapter === 4 ? "bgm_dubai" : "kansetsu_shomei_to_black_coffee");
    const body = vertical ? null : el("div.shop-body", { tabindex: "0", "aria-label": "商品一覧" });
    const tabs = el("div.shop-tabs", { "aria-label": "売り場" });
    const filters = el("div.shop-filters", { "aria-label": "フレーバーの種類" });
    const money = el("div.shop-money");
    const summary = el("button.shop-summary", { dataset: { test: "shop-summary" }, onclick: () => showOrder() });
    const checkout = el("button.shop-checkout", { dataset: { test: "shop-checkout" }, onclick: () => purchase() });
    const errandName = errand ? shopListName(DB.flavorById[errand] || {}) : "";
    const errandBox = errand ? el("div.shop-errand", { role: "status" }) : null;
    const live = () => !finished && state === session && root.isConnected;
    flavorIds ??= homeShopFlavors(session, firstErrand);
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
      toast(ready ? "スミさんのところへ戻ろう"
        : `先に頼まれた${errandName}を購入しよう。ほかの買い物は買い出しの後で`, { kind: "warn" });
    };
    const pointTo = (button, active) => {
      if (firstErrand) {
        button.dataset.errandTarget = String(active);
        if (vertical) return button;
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
    // 初回のおつかいでは指定品は1箱だけ（#5875）。経費は先頭の1箱だけで、2箱目からは自費になるのに
    // 案内文が「所持金は減らない」のまま追従せず、気づかず支払う事故があったため、数量側で1箱に止める。
    const cartCap = (item, flavor) => firstErrand && flavor && item.id === errand ? 1 : maxOf(item, flavor);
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
      const n = Math.max(0, Math.min(cartCap(item, flavor), (cart.get(id) || 0) + delta));
      if (n) cart.set(id, n); else cart.delete(id);
      SE.click(); render(`${delta < 0 && n ? "minus" : "buy"}-${id}`);
    };
    const quantityPicker = (item, flavor) => {
      const n = cart.get(item.id) || 0, name = shopListName(item);
      return el("div.shop-quantity", [
        el("button.shop-step", { text: "−", disabled: !n, "aria-label": `${name}を1つ減らす`, dataset: { test: `minus-${item.id}` }, onclick: () => change(item.id, -1) }),
        el("output", { text: n, "aria-label": `${name}の購入数`, dataset: { test: `quantity-${item.id}` } }),
        pointTo(el("button.shop-step.plus", { text: "＋", disabled: n >= cartCap(item, flavor), "aria-label": `${name}を1つ追加`, dataset: { test: `buy-${item.id}` }, onclick: () => change(item.id, 1) }),
          item.id === errand && !n && flavorStock(errand) < minStock),
      ]);
    };
    const detail = (item, flavor) => {
      if (!live()) return;
      const rig = item.type === "homeware";
      const backdrop = rig && rigBackdropName(item.id);
      const format = item.type === "bowl" && formatForChapter(state.chapter);
      const currentId = rig ? equippedRigId(state) : state.equip[item.type];
      const current = !flavor && (!rig || isOwnedRig(state, currentId)) && DB.equipById[currentId];
      const currentRig = rig && current && current.id !== item.id && equipmentUse(current);
      const fGuide = flavor ? flavorThermalGuide(item) : null;
      const guide = vertical ? shopGuideEl : dom;
      shopDialog({ title: shopProductName(item), body: el("div.shop-detail", [
        art(item, flavor, 112, boxed(item) ? COAL_BOX_ART[item.id] : undefined),
        el("span.shop-detail-category", { text: flavor ? leafTastes(item.id).map(key => CAT_LABEL[key]).join("・") : equipmentFamilyName(item) || TYPE_LABEL[item.type] }),
        el("p.shop-detail-price", { text: flavor ? `所持 ${flavorStock(item.id)}g ／ 1箱 ${FLAVOR_BOX_GRAMS}g・${onExpense(item.id) ? "1箱は店の経費" : yen(priceOf(item))}${priceOf(item)<item.price ? "（掘り出し物）" : ""}`
          : boxed(item) ? `所持 ${coalStock(item.id)}個 ／ 1箱 ${coalBoxPieces(item.id)}個・${yen(item.buy_price)}${newRelease(item) ? "（新発売）" : ""}`
          : `${yen(item.buy_price)}${item.capacity ? ` ／ 通常容量 ${item.capacity}g` : ""}${!item.unsellable && item.sell_price ? ` ／ 買取 ${yen(item.sell_price)}` : ""}` }),
        format ? el("p", { text: `大会規定　全ハガル共通 ${format.grams}g`, dataset: { test: "shop-bowl-regulation" } }) : null,
        boxed(item) ? el("p", { text: "家シーシャで3個、大会は炭の配置と調整で使う。足りない時は大会が同じ形の通常炭を支給する", dataset: { test: "shop-coal-use" } }) : null,
        // 葉の特徴は熟練度で分かっていく（FMI01〜03）。札の上に今の熟練度
        flavor ? el("p.flavor-info-mastery", { text: masteryLabel(state, item.id, DB.flavorById), dataset: { test: "shop-flavor-mastery" } }) : null,
        current ? el("p.shop-current", { text: `${rig && !state.equip.rig ? "自動選択" : "装備中"}：${current.name}${current.capacity ? `（通常${current.capacity}g）` : ""}` }) : null,
        currentRig ? el("p.shop-current", { text: `${currentRig.use}。${currentRig.caution}` }) : null,
        backdrop ? el("p", { text: `台のスキンと「マイシーシャ」の撮影背景「${backdrop}」${ownsSkin(state, item.id) ? "は解放済み" : "付き"}` }) : null,
        flavor ? flavorFeatureCard(item, { description: shopText(item.description), makerLabel: shopText(fGuide?.makerLabel || ""), el: guide })
          : equipmentGuide(item, current?.id, undefined, guide),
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
      const name = shopListName(item);
      // 量（1箱の中身）は名前の後ろの span。横画面は今までどおり名前に続けて読み、縦画面の商品の札（#4801）では値段の段の右端に小さく出す
      const held = flavor ? flavorStock(item.id) : boxed(item) ? coalStock(item.id) : null;
      return el(`div.shop-row.product${selected ? ".selected" : ""}${needed ? ".errand" : ""}${short ? ".short" : ""}`, [
        el("button.shop-product", { dataset: { test: `detail-${item.id}` }, "aria-label": `${name}${unit}の詳細`, onclick: () => detail(item, flavor) }, [
          // 縦の長い棚だけ、スクロールで近づく商品から読む。詳細・装備・ロゴはその場で読む。
          productArt(item, flavor, 66, undefined, vertical, true), el("span.shop-main", [el("b", [name, unit ? el("span.shop-unit", { text: unit }) : null]),
            el("small.shop-feature-tags", { text: flavor ? `${priceOf(item)<item.price ? "掘り出し物 · " : ""}${flavorTags(item)}` : `${newRelease(item) ? "新発売 · " : ""}${equipmentUse(item).use}` }),
          ]),
        ]),
        // 持っていない葉・炭（0）は is-zero。縦画面の札では、持っている時だけ絵の隅に所持の札を出す
        el(`span.shop-stock${held === 0 ? ".is-zero" : ""}`, flavor ? [el("small", { text: "所持" }), el("span", { text: `${flavorStock(item.id)}g` })]
          : boxed(item) ? [el("small", { text: "所持" }), el("span", { text: `${coalStock(item.id)}個`, dataset: { test: `coal-stock-${item.id}` } })]
          : [el("small", { text: newShopBackdrop(item) ? "台＋撮影背景" : equipmentFamilyName(item) || TYPE_LABEL[item.type] })]),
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
        el("div.shop-row", [art(e, false),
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
      // 確認中は売り場の札が縦のシートから外れる。戻る先の同じ一覧がまだ有効か確かめる。
      const active = button => live() && products.some(row => row.contains(button));
      rows.push(...goodsSellRows(() => { if (live()) { save(); render(); } }, confirmSale, vertical ? active : undefined));
      return rows.length ? [el("p", { text: "装備中の品は売れません。店頭の機材は「機材」で写真を押して性能を比較できます。" }), ...rows] : [el("p.shop-empty", { text: "売れる物がありません（装備中の機材は売れません）" })];
    };
    function render(focusTest = null) {
      if (finished || state !== session) return;
      const scroll = body?.scrollTop, rows = order(), count = rows.reduce((n, r) => n + r.quantity, 0), total = rows.reduce((n, r) => n + r.cost, 0);
      money.replaceChildren(el("small", { text: stockChapter === 2 ? "所持金（帰りの200円を確保）" : "所持金" }), el("span", { text: priceText(state.money) }));
      if (errandBox) {
        const done = errandReady();
        const subsidized = onExpense(errand);
        errandBox.classList.toggle(vertical ? "s-done" : "done", done);
        errandBox.textContent = done ? `✓ ${errandName}を仕入れた。店を出て戻ろう` : `${errandName}を1箱選んで、下のボタンで購入${onExpense(errand) ? "（1箱は店の経費）" : ""}`;
        if (!done && purchaseBudget() < spendableMoney(state)) errandBox.textContent += `（指定品の代金 ${priceText(errandPrice)} を確保）`;
        if (firstErrand) {
          const step = done ? "leave" : count ? "purchase" : tab !== "flavor" ? "return-tab"
            : category !== "all" && category !== flavorFamily(DB.flavorById[errand]) ? "return-filter" : "select";
          errandBox.dataset.guideStep = step;
          errandBox.textContent = {
            select: `① ${errandName}の「＋」を押そう。${subsidized ? "1箱は店の経費で、所持金は減らない" : "下のボタンで仕入れを確定"}`,
            purchase: subsidized ? "②「店の経費で受け取る」を押そう。所持金は減らない" : `② 下の購入ボタンで${errandName}を仕入れよう`,
            leave: "③ 受け取り済み。スミさんのところへ戻ろう",
            "return-tab": `①「フレーバー」に戻り、${errandName}を選ぼう。今日は頼まれた葉だけ仕入れる`,
            "return-filter": `①「すべて」に戻り、${errandName}の「＋」を押そう`,
          }[step];
          if (tab === "kuji") errandBox.textContent = "買い出し中はくじを引けない。 " + errandBox.textContent;
        }
      }
      tabs.querySelectorAll("button").forEach((b) => { b.classList.toggle(vertical ? "s-on" : "on", b.dataset.tab === tab); b.setAttribute("aria-pressed", String(b.dataset.tab === tab));
        pointTo(b, errandBox?.dataset.guideStep === "return-tab" && b.dataset.tab === "flavor"); });
      filters.hidden = tab !== "flavor";
      filters.querySelectorAll("button").forEach((b) => { b.classList.toggle(vertical ? "s-on" : "on", b.dataset.category === category); b.setAttribute("aria-pressed", String(b.dataset.category === category));
        pointTo(b, errandBox?.dataset.guideStep === "return-filter" && b.dataset.category === "all"); });
      const items = groupShopFlavors(flavorIds.filter(listed).map((id) => DB.flavorById[id]).filter((f) => f && (category === "all" || category === flavorFamily(f))));
      if (firstErrand) items.sort((a, b) => Number(b.id === errand) - Number(a.id === errand));
      products = tab === "flavor" ? items.map(f => productRow(f, true, total))
        : tab === "equip" ? DB.equipment.filter(onSale).map(e => productRow(e, false, total))
        : tab === "kuji" ? kujiRows(() => { if (live()) render(); }, kujiShop, purchaseBudget) : sellRows();
      const budget = purchaseBudget(cart.get(errand) || 0);
      summary.replaceChildren(el("small", { text: vertical && count ? "内訳›" : "合計" }), el("strong", { text: priceText(total) }));
      if (total > budget) summary.append(el("span.short", { text: `あと ${priceText(total - budget)}` }));
      summary.disabled = !count;
      summary.setAttribute("aria-label", `選択した${count}点の内容を確認。合計${yen(total)}`);
      checkout.disabled = !count || total > budget;
      summary.hidden = checkout.hidden = !count && (tab === "kuji" || tab === "sell");
      checkout.textContent = firstErrand && errandReady() ? "受け取り済み"
        : firstErrand && onExpense(errand) ? "店の経費で受け取る" : count ? `${count}${rows.every((r) => r.flavor || boxed(r.item)) ? "箱" : "点"}を購入する →` : "商品を選んでください";
      pointTo(checkout, errandBox?.dataset.guideStep === "purchase" && !checkout.disabled);
      pointTo(leaveButton, errandBox?.dataset.guideStep === "leave");
      if (vertical) {
        // 入口と同様、見せる札と操作先は一組だけ。売り場・絞り込みを変えた時だけスクロールを戻す。
        for (const row of products) row.addEventListener("click", guard, true);
        root.verticalShop = shopParts([shopName, subtitle], [header, tabs, errandBox, filters], products, foot,
          `counter|${tab}|${category}`, tabActions.map(({ id, label, run }) => ({ id: "shop-" + id, label, pressed: id === tab, run })));
        // 同じ売り場のまま数量を変えた時も、枠の属性更新でシートに知らせる。
        root.dataset.tab = tab;
        return;
      }
      body.replaceChildren(...products);
      body.scrollTop = scroll;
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
      const backgrounds = rows.map(({ item }) => newShopBackdrop(item)).filter(Boolean);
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
      const returned = closeSumiRigLoan(state);
      cart.clear(); save(); SE.money();
      const { item, flavor, quantity } = rows[0];
      const extra = rows.length > 1 ? `　ほか${rows.length - 1}種` : "";
      toast(service ? `仕入れが完了しました。サービスで、くじ券を${service}枚もらった` : "仕入れが完了しました", {
        kind: "good", receipt: {
          name: `${shopListName(item)} ×${quantity}${extra}`,
          art: () => productArt(item, flavor, 48, boxed(item) ? COAL_BOX_ART[item.id] : undefined),
          stamp: firstErrand && errandReady(),
        },
      });
      if (backgrounds.length) toast(`マイシーシャの撮影背景「${backgrounds.join("」「")}」を解放`, { kind: "good", ms: 3600 });
      if (returned) toast(SUMI_RIG_RETURN_NOTICE, { ms: 3200 });
      render();
    }
    async function showOrder() {
      if (!live() || confirming) return;
      const rows = order(); if (!rows.length) return;
      confirming = true;
      // 選択した商品は縦では文と二択の画面。従来の本文と同じ順に名前・個数・金額を連ねる。
      const lines = rows.map(r => [`${shopListName(r.item)} × ${r.quantity}`, priceText(r.cost)]);
      if (vertical && session.chapter === 1) {
        const total = rows.reduce((sum, row) => sum + row.cost, 0);
        const budget = purchaseBudget(cart.get(errand) || 0);
        lines.push(total > budget ? ["不足", priceText(total - budget)] : ["購入後の残金", priceText(session.money - total)]);
      }
      const orderBody = vertical ? lines.map(pair => pair.join(" ")).join(" ／ ").replaceAll("&", "&amp;").replaceAll("<", "&lt;")
        : el("div.shop-order", lines.map(([name, price]) => el("p", [el("span", { text: name }), el("b", { text: price })])));
      const title = vertical && !firstErrand ? "内訳（購入は一覧から）" : "選択した商品";
      const clear = await modal({ title, className: "shop-dialog", body: orderBody, options: [{ label: "選択をクリア", value: true, test: "shop-clear" }, { label: "一覧に戻る", value: false, primary: true }] });
      confirming = false;
      if (!live()) return;
      if (clear) cart.clear(); render();
    }
    const leave = async () => {
      if (!live() || confirming) return;
      if (errand && !errandReady()) {
        SE.error(); tab = "flavor"; category = "all"; render();
        body?.querySelector(".errand")?.scrollIntoView({ block: "nearest" });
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
    const tabActions = [];
    for (const [id, label] of [["flavor", "フレーバー"], ["equip", "機材"], ...(kuji && hasKuji(kujiShop) ? [["kuji", "シーシャくじ"]] : []), ["sell", "売却"]]) {
      const run = () => {
        if (!live()) return;
        if (tab !== "kuji" && id === "kuji") {
          warmKujiAudio();
          // 引く前に、演出の絵（その店のくじの抽選器・玉・札）を読み込んでおく（初めて回すときに部品が欠けないように）
          import("../motions/kuji-art.js").then((art) => kujiLooks(kujiShop).forEach((look) => art.warmKujiArt(look))).catch(() => {});
          import("../motions/garagara.js").catch(() => {}); // 演出のコードと、後ろの光の下ごしらえも先に済ませる
        }
        tab = id; if (body) body.scrollTop = 0; SE.click(); render();
      };
      tabActions.push({ id, label, run });
      tabs.append(el("button.shop-tab", { text: label, dataset: { tab: id, test: `shop-tab-${id}` }, onclick: run }));
    }
    for (const [id, label] of [["all", "すべて"], ["fruit", "フルーティ"], ["sweet", "スイート"], ["fresh", "刺激"], ["deep", "リラックス"]]) {
      filters.append(el("button.shop-filter", { text: label, dataset: { category: id }, onclick: () => { if (!live()) return; category = id; if (body) body.scrollTop = 0; SE.click(); render(); } }));
    }
    filters.append(el("span", { text: `1箱 ${FLAVOR_BOX_GRAMS}g` }));
    const leaveButton = el("button.shop-back", { text: "← 店を出る", dataset: { test: "shop-leave" }, onclick: leave });
    const header = shopHeader(subtitle, money, shopName, branded);
    const foot = [leaveButton, summary, checkout];
    const root = showScreen("shop", dom("section.shop.shop-paper", { "aria-label": "Dr.fookah ショップ" },
      vertical ? [] : [header, errandBox, tabs, filters, body, el("footer.shop-foot", foot)]));
    // 過去の画面のイベントが、新しくロードしたセーブや閉店後の状態へ届かないようにする。
    function guard(event) {
      // 縦では次の描画まで前の札も接続されたままなので、現売り場の札かも確かめる。
      if (!live() || !event.currentTarget.isConnected || (vertical && !products.includes(event.currentTarget))) {
        event.preventDefault(); event.stopImmediatePropagation(); return;
      }
      // くじの表示・既存担当のdraw処理はそのまま、初回だけ購入入力を手前で断る。
      // 「?」（案内）は買い物ではないので断らない。
      if (firstErrand && event.target.closest?.(vertical ? ".s-kuji-row button:not(.s-kuji-help)" : ".kuji-row button:not(.kuji-help)")) {
        event.preventDefault(); event.stopImmediatePropagation(); refuseOtherPurchase();
      }
    }
    if (!vertical) root.addEventListener("click", guard, true);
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
  receiveRioSample();
  return true;
}

/** 3回目の来店の後に、限定フレーバー（NIGHTSIDE アールグレイ試作）を分けてもらえる（第5章の2階の来店からも・RMC02）。 */
export function receiveRioSample() {
  if ((state.story.rio || 0) < 3 || !state.flags._rio_sample || state.flags._rio_sample_received) return;
  // 旧セーブも、0gのキー／所持履歴があれば受領済み。使い切った葉を補充しない。
  const received = Object.hasOwn(state.flavorStock || {}, "nightside_earlgrey")
    || state.flavors.includes("nightside_earlgrey");
  state.flags._rio_sample_received = true;
  if (!received) {
    addFlavorStock("nightside_earlgrey", FLAVOR_BOX_GRAMS);
    const receipt = { art: () => productArt(DB.flavorById.nightside_earlgrey, true, 48) };
    toast("限定フレーバー「NS アールグレイ（試作）」を手に入れた", { kind: "good", se: "get", receipt });
  }
}
