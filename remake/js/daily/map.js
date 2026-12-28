// マップ画面。ピンを選んで「行く」を押すと、その行き先で解決する Promise を返す。
// 見た目は旧版を踏襲: 橙須の街マップ／看板型のピン（面識のある相手は顔ドット絵）／右下の墨×金パネル。
import { bindDestinations, portraitOnly } from "../core/portrait-mode.js";
import { el, yen } from "../core/util.js";
import { bgUrl, sceneBg, faceIconUrl } from "../core/data.js";
import { imgFileUrl } from "../core/img-file.js";
import { showScreen, setBg, retire, uiArtReady, storeLogosReady, imageReady, toast, withSceneLoading } from "../core/ui.js";
import { lineFree } from "../core/loading-prefetch.js";
import { cueTransition } from "../core/transitions.js";
import { trainRide } from "../core/scene-motions.js";
import { TRAIN_ICON_SVG } from "../core/train-icon.js";
import { renderSceneArt, sceneArtUrls } from "../core/scene-art.js";
import { state, save, timeOfDay } from "../core/state.js";
import { growthEnabled, hidaneTotal, readyLessons, nextFreshness, firstVisitExp } from "../core/growth.js";
import { levelGrowth } from "../core/growth-mode.js";
import { SE } from "../core/audio.js";
import { allSpots, SPOT_PREVIEW, isUnlocked, hasNewEvent, spotDetailLabel, hasChapterTwoVisitContinuation } from "./spots.js";
import { updateHud } from "./hud.js";
import { mountReel } from "./reel.js";
import { isRainy, tomorrowForecast, weatherOf } from "./weather.js";
// 行き先の人物の立ち絵を、地図を見ている間に読んでおく（入店直後の「場面を準備しています…」を減らす・LD05）
import { portraitInfo } from "../core/data.js";
import { spotVisible, spotAvailability, freeGuide as isFreeGuide } from "./spot-access.js";
import { spotPeople } from "./spot-people.js";
import { hasStoreLogo, storeLogo, storeLogoPinUrl, storeLogoUrl } from "../core/store-logos.js";
import { newlyRevealedSpots, startSpotReveal, spotRevealNotice } from "./map-reveals.js";
import { createMapFacilityIcon, facilityIconUrl, hasFacilityIcon } from "./facility-icons.js";
import { STATION_FARE, WALK_HOME_STAMINA, stationDestinations, prepareStationTrip, stationArrival } from "./station-travel.js";
import { tallMapUrl, otherTimeMapUrl, osuStationMapFile } from "./map-art.js";
import { mapArtFor } from "./next-map.js";

const DESTINATION_TYPES = {
  rest: "home", kannon: "temple", c_station: "shisha", ch2_c_station: "shisha", shishark: "shisha",
  rojiura_cinema: "cinema", ch2_aquarium: "aquarium", ch2_sento: "bath",
  ch3_tokyo_club: "dj", ch5_tokyo_club: "dj", ch5_call: "call",
  ch5_to_tokyo: "truck", ch5_tokyo_home: "truck", ch5_to_dubai: "flight", ch5_dubai_home: "flight",
  ch4_dubai_naru: "meeting", ch5_dubai_sheikh: "meeting", ch5_dubai_taiyo: "meeting",
  ch5_dubai_noor_desk: "cafe",
  ch4_dubai_souq: "market", ch5_dubai_souq: "market",
};
const DESTINATION_THEMES = {
  baito: "shisha", rival: "shisha", store: "shisha", shop: "shop", cafe: "cafe", gym: "gym",
  park: "park", rest: "rest", stadium: "venue", station: "travel",
};
const ACTIVITY_SIGNS = new Set(["game", "gym", "cinema", "dj", "workshop"]);
// 地図で遊びを見せるのは、店名や遊びを知った後だけ。同じ場所でも初対面の待ち合わせは通常の案内。
function playPreviewId(id, category) {
  if (category === "dj" || category === "sandboard") return category;
  if (category !== "game") return "";
  return { axe_bar: "axe", trpg_bar: "dice", ch4_dubai_camel: "camel" }[id] || "";
}

function destinationType(spot, locked, known) {
  if (locked) return "locked";
  if (!known && spot.unknownLabel) return "unknown";
  if (spot.boardOnly || spot.reflect || spot.place === "shrine" || spot.place === "mosque") {
    if (!levelGrowth()) return "board";
    return spot.place === "mosque" || spot.reflect === "dubai_mosque" ? "mosque" : "temple";
  }
  if (spot.catering) return "work";
  if (spot.destinationType) return spot.destinationType;
  if (spot.kind === "axe" || spot.kind === "trpg") return "game";
  if (spot.place === "tour_desk") return "cafe";
  if (spot.place === "kumogama" || spot.id === "ch5_tokyo_kumogama") return "workshop";
  return DESTINATION_TYPES[spot.id] || DESTINATION_THEMES[spot.theme] || "place";
}

/** 未面識の相手は共通の人影。画像URL・名前・DOM属性にも正体を出さない。 */
function peopleRow(people, label) {
  if (!people.length) return null;
  return el("span.pin-people", { "aria-label": label }, people.map(person => {
    const face = person.known && faceIconUrl(person.id);
    return face ? el("img.pin-person", { src: face, alt: person.name, title: person.name, dataset: { personRole: person.role, personId: person.known ? person.id : "" } })
      : el("span.pin-person.pin-unknown", { role: "img", "aria-label": person.name, title: person.name, dataset: { personRole: person.role, personId: person.known ? person.id : "" }, html:
        '<svg viewBox="0 0 32 32" aria-hidden="true"><circle cx="16" cy="10" r="6"/><path d="M5 30v-4a11 11 0 0 1 22 0v4Z"/></svg><b>?</b>' });
  }));
}
const knowsOwner = (s) => !s.charId || !!state.met[s.charId];
/** その場所で会う人物の立ち絵（通常の表情。会話で出す画風と同じ）。人物のいない場所は null */
const spotPortrait = (s) => (s.charId ? portraitInfo(s.charId, "normal")?.src || null : null);

// 施設は大きな記号、その下に名前。顔のある店は同じ場所に店主の顔を置く。
const PIN_SYMBOLS = {
  axe_bar: '<path d="m7 22 7-18M12 5l7-2 3 8-8-1M11 8l4 2"/>',
  trpg_bar: '<rect x="3" y="3" width="18" height="18" rx="4"/><path d="M7 7h.01M17 7h.01M12 12h.01M7 17h.01M17 17h.01"/>',
  store: '<path d="M3 10v11h18V10M2 10l3-7h14l3 7M2 10h20M9 21v-7h6v7"/>',
  cafe: '<path d="M4 9h12v7a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4V9ZM16 10h2a3 3 0 0 1 0 6h-2M3 22h16M7 5V2M12 5V2"/>',
  kannon: '<path d="M3 4h18M4 8h16M7 4v17M17 4v17M5 21h4M15 21h4"/>',
  choizap: '<path d="M7 12h10M3 8H1v8h2M21 8h2v8h-2"/><rect x="3" y="5" width="4" height="14" rx="1"/><rect x="17" y="5" width="4" height="14" rx="1"/>',
  c_station: '<path d="M3 20v-9c4-4 14-4 18 0v9H3ZM3 15c4-3 14-3 18 0M12 3v5M12 3h6l-2 3h-4M8 16v4M16 16v4"/>',
  rest: '<path d="m2 11 10-8 10 8M5 9v12h14V9M9 21v-7h6v7"/>',
};
function pinSymbol(s) {
  return el("span.pin-symbol", { html: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${PIN_SYMBOLS[s.id] || PIN_SYMBOLS.store}</svg>` });
}
// 看板の下の札は名前だけ（「〜へ行く」は出さない。ロゴと札を含むピン全体が押せる・#2853）。読み上げには行き先として伝える。
function pinCaption(s, locked) {
  if (locked) return "？？？";
  if (!knowsOwner(s) && s.unknownLabel) return s.unknownLabel;
  return s.label;
}
const pinSpeech = (s, locked, caption) => !locked && caption === s.label && ["tonari", "rival", "shop", "samechan"].includes(s.kind) ? `${caption}へ行く` : caption;
/** 地図の利用料は「¥3,000」の短い印（読み上げは「利用料 3,000円」のまま・#2853） */
/** 定休日・臨時休業は文字の札ではなく、看板をグレーにして「休」の印を付ける（#2853） */
const CLOSED_TAGS = new Set(["本日定休日", "本日臨時休業", "今夜は早じまい"]);
/** 「今日はどうする？」の操作の説明を出すのは、第1章の最初の自由行動の日（1日目は案内つきの用事だけ）まで。日付を読むだけ（#2853） */
const firstFreeDay = () => state.chapter === 1 && state.day <= 2;

let interrupt = null;
let warmImage = null;

function timeTag(s) {
  if (s.boardOnly) return "時間消費なし";
  if (s.id === "shop" && s.kind === "shop") return "1階は時間消費なし";
  return s.noTime || s.reflect || s.kind === "shop" ? "時間消費なし" : "";
}
// 地図で行動を特定できる来店だけを予告。配達・下見や、入店後に遊び方を選ぶ店は別。
function visitTarget(s) {
  if (s.boardOnly || s.noTime || s.reflect || s.preparing || s.id === "ch5_tokyo_club") return null;
  if (s.visitTarget !== undefined) return s.visitTarget;
  if (s.gym) {
    const key = s.freshnessKey || s.id;
    return { key, place: key };
  }
  const person = s.talkWith || s.freshnessKey ||
    (["rival", "samechan", "ch5_tokyo", "ch5_dubai"].includes(s.kind) && s.charId) ||
    (s.kind === "samechan" && "samechan");
  if (person) return { key: person, person };
  if (s.kind === "spot" || s.kind === "outing" || s.walk) return { key: s.id, place: s.id };
  return null;
}

function actionPreview(s) {
  if (!growthEnabled()) return null;
  const target = visitTarget(s);
  if (!target) return null;
  const visit = nextFreshness(target.key);
  const first = firstVisitExp(target);
  const label = target.person ? (state.met[target.person] ? "初回" : "初交流") :
    s.id === "ch2_c_station" ? "初利用" : ["c_station", "cafe"].includes(s.id) ? "初来店" : "初訪問";
  return { ...visit, first: first ? `${label}ボーナス` : "" }; // 経験値の数字は出さない（STN04）
}

function freshnessTag(s) {
  const preview = actionPreview(s);
  if (!preview) return null;
  return preview.first ? ["mi-freshness", preview.first, "map-freshness"] : null;
}
/** ピン地図・街歩きに共通する、未決定の行き先選択状態。 */
/**
 * その行き先で心得の盤の授業を相談できる相手（SBD141）。相談が始まる処理（calendar.js・ch2-preparation.js・ch5-shops.js・ch5-dubai.js）と同じ人を返す:
 * 第5章の通い店は talkWith、ドバイの屋敷などは teacher、ライバルの店は charId、SHISHARK はサメちゃん、tonari はスミさん（バイト上がり）とつむぎ（客席）、
 * 第1・2章の Dr.fookah は2階の凛想。ひよりは店に居合わせた時だけなので、ピンには出さない
 */
export function spotTeachers(s, chapter = state?.chapter) {
  if (!s) return [];
  if (s.talkWith || s.teacher) return [s.talkWith || s.teacher];
  if (s.kind === "rival" && s.charId) return [s.charId];
  if (s.kind === "samechan") return ["samechan"];
  if (s.kind === "tonari") return ["sumi", "tsumugi"];
  if (s.id === "shop" && s.kind === "shop" && chapter <= 2) return ["rio"];
  return [];
}
/** その行き先で今相談できる授業（灯してあって、♥も届いていて、まだ習っていない） */
export const spotLessons = (s) => growthEnabled() ? spotTeachers(s).flatMap((who) => readyLessons(who)) : [];

export const isChoosingDestination = () => !!document.querySelector("#screen [data-destination-selection]:not(.done)");
/** 表示中のマップを外から閉じる（LIME で誘いに乗ったときなど）。マップが無ければ何もしない */
export function interruptMap(value) {
  if (!interrupt) return false;
  interrupt(value);
  return true;
}

const regionOf = (opts) => opts.regions?.find(region => region.id === opts.regionId) || opts.regions?.[0];

// 地図を開く時も、駅から橙須に戻る時も、同じ天気・時間帯の高架駅を出す。
function backgroundOf(region, time) {
  const background = typeof region?.background === "function" ? region.background() : region?.background;
  const url = background || bgUrl(`bg_osu_map_${time}`);
  if (portraitOnly() && (!region || region.id === "home")) {
    const file = osuStationMapFile(url, time, weatherOf());
    if (file) return imgFileUrl(file);
  }
  return url;
}

// 背景の層と外枠のぼかしに使う地図の絵。縦の地図は正方形の絵で描くので、同じ街の横長の絵（約0.7MB）は読まない（#6012）。
const shownMap = (url) => (portraitOnly() && tallMapUrl(url)) || url;

const spotsOf = (region) => !region ? allSpots() : typeof region.spots === "function" ? region.spots() : region.spots;

/** 看板の絵は、店のロゴか施設の絵のどちらか。行けない所・名前を伏せた所には出さない。 */
function signArt(s, category) {
  if (category === "locked" || category === "unknown") return {};
  const facility = hasFacilityIcon(s.id, s.facilityIcon), logoId = s.storeLogo || s.id;
  const preferLogo = s.id === "trpg_bar" || ACTIVITY_SIGNS.has(category) && document.documentElement?.dataset.vt === "on";
  return (preferLogo || !facility) && hasStoreLogo(logoId) ? { logoId } : { facility };
}

/** この地図に出る看板と、店にいる人の顔の絵。 */
function signArtUrls({ guide, visitBlock, ...opts }) {
  return spotsOf(regionOf(opts)).filter(spotVisible).flatMap(s => {
    const locked = spotAvailability(s, { guide, visitBlock }).why === "locked";
    const { logoId, facility } = signArt(s, destinationType(s, locked, knowsOwner(s)));
    return [logoId ? storeLogoPinUrl(logoId) : facility && facilityIconUrl(s.id, s.facilityIcon),
      ...(locked ? [] : spotPeople(s, { visitBlock })).map(p => p.known && faceIconUrl(p.id))];
  });
}

// 縦の地図に筐体は出さない。中断分を再生するときと、導入・抽選のある行き先に
// 出発したときだけ、縦の筐体・図柄とランプ、経験値の顔を本編の読み込みの合間に用意する。
async function warmPortraitReel(owner) {
  const urls = ["symbols.webp", "symbols-premium.webp", "symbol-cocotan.webp", "bezel-orbit.svg",
    "lever-orbit.svg", "powa-wings.svg", "lamp-cocotan-lit.webp"].map(name => `img/ui/pakki-slot/${name}`);
  if (!owner.reel?.introDone) urls.unshift("img/sprites/characters/pakki/chr_pakki_excited.webp");
  urls.push(faceIconUrl("pakki"), faceIconUrl("hajime"));
  for (const url of urls) {
    if (!url || imageReady.isReady(url)) continue;
    await lineFree();
    if (state !== owner) return;
    await imageReady(url, null, { keep: true });
  }
}

/**
 * @param opts.notice   上部に出す一言（「今夜は約束がある」など）
 * @param opts.reminder 右下の「今日はどうする？」に添える一言（心得の盤の組み直しの期限など。ピンに重ならない所に出す）
 * @param opts.eventPin 今夜イベントがある場所のピン id（! バッジ）
 * @param opts.eventPinLabel 今夜の予定を文字で示す場合の札（任意の新着印と区別する）
 * @param opts.guide    { pin, title, text, free } 1日目の案内・配達用。その1か所だけ選べるようにして光らせる。
 *                      free（表示する一言）があれば、その行き先は代金がかからない
 * @param opts.onShown  マップと解禁の余韻を出し終えたとき（LIME の初回案内など）
 * @param opts.onStationDeparture 運賃の確定後、出発時に読む章固有の場面
 * @param opts.onBeforeGo (spot, shift, visitKey) => boolean | Promise<boolean>。false ならマップを開いたまま移動を中止する。
 * @param opts.workShift 店番できる店の勤務条件を返す。
 * @param opts.objectives { [spotId]: { label, order } } 章の目的地。スポット自身の mapObjective と同じ見せ方で、ほかの行き先も選べる。
 * 戻り値: スポットID（仕事札のある店は :work / :customer、行動を使わない寄り道は :side 付き）。interruptMap(v) で外から閉じたときは v
 */
export async function chooseSpot(opts = {}) {
  // LIME など地図を下敷きにするだけの画面では、入店・行き先の音を取らない。
  SE.prepareSe?.("door", "doorbell", "birds", "money", "axeImpact", "diceRoll", "desertWind");
  const url = backgroundOf(regionOf(opts), timeOfDay());
  // 縦ではこの地図と看板・人物だけを用意する。横の地図は筐体も出すため従来通り一式を待つ（GUI20・21、#6012）。
  const art = portraitOnly() ? [...new Set([tallMapUrl(url), ...signArtUrls(opts)])].filter(Boolean) : null;
  const artReady = art?.map(u => imageReady(u, 1800, { now: true }));
  const wakingAtHome = state.slot === 0 && !!document.getElementById?.("bg")?.lastElementChild?.dataset.homeScene;
  const backdrop = setBg(shownMap(url), { instant: wakingAtHome, fast: true, brief: true, mapBackdrop: true });
  const assets = Promise.all([...(artReady || [uiArtReady(), storeLogosReady()]), backdrop.assetsReady]);
  if (art && state.reel?.installed && (state.reel.pending?.length || state.reel.settingNotice)) {
    void warmPortraitReel(state);
  }
  // 縦画面の覆いは、この印のある待ちの間は前の背景（前の時間帯の地図など）を出さない（VMC03）
  await Promise.all([backdrop, withSceneLoading(assets, "マップを準備しています…", { test: "map-loading" })]);
  lastBackdrop = url;
  const chosen = await openMap(opts, url, backdrop);
  warmNextMaps(lastBackdrop);
  return chosen;
}

// 最後に開いた地図の絵（駅で地域を移った時は、移った先の絵）
let lastBackdrop = "";
let nextMapsRun = 0;

/**
 * 次に地図を開く時の絵を、行き先の場面の裏で先に読む（VMC04）。地図の絵は昼と夜（ドバイは夕景）で替わり、
 * 替わった最初の1回は絵を読む間「マップを準備しています…」が出ていた。同じ地域のもう一方の時間帯の絵を
 * （縦画面では、縦の地図が出す正方形の絵も）1枚ずつ読んでおく。読み終えた絵は imageReady が覚えていて、次はすぐ出る。
 */
function warmNextMaps(url) {
  const other = otherTimeMapUrl(url);
  if (!other) return;
  // 縦の地図は天気でも替わる。夜の次は、明日の空模様の昼の絵。隣町にいた夜は地元へ帰って寝る（#6012）
  const { day, slot, flags } = state;
  const next = mapArtFor(state, slot < 1 ? { slot: 1 }
    : { day: day + 1, slot: 0, ...(flags?._ch2_region === "widehanga" ? { region: "home" } : {}) });
  const urls = (next.length ? next : [other]).filter((u) => !imageReady.isReady(u));
  if (!urls.length) return;
  const run = ++nextMapsRun;
  const warm = async () => {
    for (const u of urls) {
      await lineFree();
      if (run !== nextMapsRun) return;
      await imageReady(u, null);
    }
  };
  // 行き先の場面（背景・立ち絵）の読み込みと回線を取り合わないよう、少し待ってから手の空いた時に読む
  setTimeout(() => {
    if (typeof requestIdleCallback === "function") requestIdleCallback(() => void warm(), { timeout: 4000 });
    else void warm();
  }, 2500);
}

/** 行き先の場面を「移動」の幕で開く。押したピンの位置と、看板に出ている行き先の名前を渡す（core/transition-moves.js） */
export function cueMove(shield, spot) {
  if (!spot) return;
  const stage = document.getElementById("stage");
  const s = stage?.getBoundingClientRect();
  const p = shield?.getBoundingClientRect();
  const x = s?.width && p?.width ? (p.left + p.width / 2 - s.left) * (1280 / s.width) : 640;
  const y = s?.height && p?.height ? (p.top + p.height / 2 - s.top) * (720 / s.height) : 360;
  const known = knowsOwner(spot);
  cueTransition("place", {
    spotId: spot.id,
    logoId: spot.storeLogo || spot.id,
    x,
    y,
    label: known ? spot.label : spot.unknownLabel || spot.label,
    area: spot.area || "",
    glyph: known ? spot.glyph || "" : "？",
    // 名前を伏せた行き先（会う前のクラブSEAM＝「地下の店」）では、到着時に店のロゴを見せない。
    anonymous: !known && !!spot.unknownLabel,
  });
}

/** ワイドステージ（#2861）: 街の絵と施設のピンを同じ倍率（ステージ幅 / 1280）で横いっぱいに拡大する（base.css）。
 *  拡大した絵は上下に1割ほどはみ出すので、上から切る量 --map-crop を「どのピンも頭（看板・顔）から先まで画面に入る」範囲で、
 *  できるだけ上下均等に決める（地図ごとにピンの高さの範囲が違う。第4章の砂漠の「砂丘」は y=92%）。
 *  ノッチ（safe-area）にかかる端のピンは、その分だけ内側へ寄せる（--pin-nudge-x）。PC の 16:9 では何もしない。 */
const MAP_TOP_SAFE = 40, MAP_BOTTOM_SAFE = 8, MAP_SIDE_SAFE = 8;
function fitMapCrop(pins) {
  if (portraitOnly()) return;
  const stage = document.getElementById?.("stage");
  if (!stage?.style?.setProperty || !pins?.isConnected || typeof pins.getBoundingClientRect !== "function") return;
  const width = parseFloat(stage.style.getPropertyValue("--stage-w")) || 1280;
  const height = width * 9 / 16, overflow = height - 720;
  const all = [...pins.querySelectorAll(".spot-pin")];
  for (const pin of all) pin.style.removeProperty?.("--pin-nudge-x");
  if (overflow <= 0) { stage.style.removeProperty?.("--map-crop"); return; }
  const box = pins.getBoundingClientRect();
  if (!box.height) return;
  const unit = box.height / height; // 画面 px ÷ ステージ px
  const probe = el("div", { style: { position: "absolute", left: "0", top: "0", height: "0", width: "var(--stage-safe-l, 0px)", visibility: "hidden" } });
  stage.append(probe);
  const safeL = probe.getBoundingClientRect().width / unit;
  probe.style.width = "var(--stage-safe-r, 0px)";
  const safeR = probe.getBoundingClientRect().width / unit;
  probe.remove();
  let lo = 0, hi = overflow;
  for (const pin of all) {
    const r = pin.getBoundingClientRect();
    if (!r.height) continue;
    const y = parseFloat(pin.style.top) / 100;
    const anchor = box.top + y * box.height;
    hi = Math.min(hi, y * height - (anchor - r.top) / unit - MAP_TOP_SAFE);
    lo = Math.max(lo, y * height + (r.bottom - anchor) / unit - (720 - MAP_BOTTOM_SAFE));
    const left = (r.left - box.left) / unit, right = (r.right - box.left) / unit;
    const nudge = Math.max(0, safeL + MAP_SIDE_SAFE - left) || Math.min(0, width - safeR - MAP_SIDE_SAFE - right);
    if (nudge) pin.style.setProperty("--pin-nudge-x", `${Math.round(nudge)}px`);
  }
  const crop = lo > hi ? Math.min(overflow, Math.max(0, (lo + hi) / 2)) : Math.min(Math.max(overflow / 2, lo), hi);
  stage.style.setProperty("--map-crop", `${Math.round(crop)}px`);
}

function openMap({ dailyTip = "", allowBattle = false, notice = "", reminder = "", visitReminder = "", eventPin = null, eventPinLabel = "", guide = null, onShown = null, onBeforeGo = null, visitBlock = null, regions = null, regionId = null, onRegionChange = null, onStationDeparture = null, inviteAtShop = null, workShift = null, objectives = null }, initialUrl, initialBackdrop) {
  return new Promise((resolve) => {
    const night = timeOfDay() === "night";
    const tod = night ? "night" : "day";
    let region = regionOf({ regions, regionId });
    const mapSpots = () => spotsOf(region);
    updateHud();
    // 行き先の判定・移動は共通。縦では看板と案内の値・操作だけを渡す。
    const destinations = portraitOnly() ? new Map() : null;
    const panel = destinations ? { actions: [], guide: (guide?.text || visitReminder || dailyTip).replace(/\s+/g, " ").trim(), unlock: "" } : null;
    const info = destinations ? null : el("div.map-info");
    const pins = destinations ? null : el("div.map-pins");
    let selected = null;
    const owner = state;
    // Own the pending image by the mounted map and region, not by the shared background layer.
    // A late image after entering a shop, changing region, or loading another save has no authority to draw.
    let backdropRevision = 0;
    const message = destinations ? null : el("span", { role: "status" });
    const retry = destinations ? null : el("button", { type: "button", text: "地図を再読み込み", dataset: { test: "map-backdrop-retry" } });
    const mapStatus = destinations ? null : el("div.map-backdrop-note", { hidden: true, dataset: { test: "map-backdrop-status" } }, [message, retry]);
    const recoverBackdrop = (url, task) => {
      const revision = ++backdropRevision;
      if (mapStatus) mapStatus.hidden = true;
      // 外枠のぼかしには、読み込みを終えた絵だけを使う。地図本体は data-backdrop で先に読み始められる。
      const loaded = task.isShown?.() !== false;
      if (panel) panel.ambient = loaded ? url : "";
      if (loaded) return;
      const active = () => revision === backdropRevision && state === owner && root.isConnected && !root.classList.contains("done");
      const failed = () => {
        if (!mapStatus) return;
        message.textContent = "地図の背景を表示できません。";
        retry.hidden = !url;
      };
      const watch = async (transfer) => {
        if (mapStatus) {
          message.textContent = "地図を読み込み中…";
          retry.hidden = true;
        }
        if (!transfer || !await transfer) { if (active()) failed(); return; }
        if (!active()) return;
        const draw = setBg(url, { instant: true, mapBackdrop: true });
        await draw;
        if (!active()) return;
        if (!draw.isShown()) failed();
        else if (panel) panel.ambient = url;
        else mapStatus.hidden = true;
      };
      if (mapStatus) {
        mapStatus.hidden = false;
        retry.onclick = () => { if (active() && !retry.hidden) void watch(imageReady(url, null)); };
      }
      const pending = imageReady.pending(url);
      if (pending) void watch(pending);
      else failed();
    };
    const setMapBackground = async () => {
      ++backdropRevision;
      if (mapStatus) mapStatus.hidden = true;
      const url = backgroundOf(region, tod);
      lastBackdrop = root.dataset.backdrop = url;
      const task = setBg(shownMap(url), { fast: true, mapBackdrop: true });
      await task;
      if (state === owner && root.isConnected && !root.classList.contains("done")) recoverBackdrop(shownMap(url), task);
    };
    let stationTrip = null;
    let revealing = false;
    let stopReveal = () => {};
    const revealNotice = destinations ? null : el("div.map-notice.map-unlock-notice", { role: "status" });
    const mapNotice = destinations ? null : el("div.map-notice", { role: "status" });
    const announceReveal = (text) => {
      if (!panel) { revealNotice.textContent = text; return; }
      panel.unlock = text;
      panel.refresh?.();
    };
    let mapShown = false, promptsShown = false;
    const showPrompts = () => {
      if (!mapShown || promptsShown || revealing || state !== owner || root.classList.contains("done")) return;
      promptsShown = true;
      // 縦の地図には筐体を置かない。中断・旧保存に残った演出は従来通り解禁後に精算する。
      mountReel(root, { pendingOnly: !!destinations });
      onShown?.();
    };

    const freeGuide = (s) => isFreeGuide(s, guide);
    const availability = (s) => spotAvailability(s, { guide, visitBlock });
    const spotPreview = (s) => {
      const previewId = s.preview || SPOT_PREVIEW[s.id];
      return s.previewUrl ? { url: s.previewUrl, tint: null } : previewId ? sceneBg(previewId, tod) : null;
    };
    // 行き先へ入る時に出る絵。縦の地図の看板は小さい別の絵なので、大きく出る店のロゴも店内の絵と一緒に読んでおく（#6012）。
    const arrivalArt = (s) => [...sceneArtUrls(spotPreview(s)?.url),
      destinations && (knowsOwner(s) || !s.unknownLabel) ? storeLogoUrl(s.storeLogo || s.id) : null].filter(Boolean);
    let foregroundLoads = 0;
    let warmGeneration = 0;
    const foregroundWaiters = [];
    const wakeWarm = () => {
      while (foregroundWaiters.length) foregroundWaiters.shift()();
    };
    const waitForegroundIdle = () => foregroundLoads <= 0
      ? Promise.resolve()
      : new Promise((resolve) => foregroundWaiters.push(resolve));
    const beginForegroundLoad = () => { foregroundLoads++; };
    const endForegroundLoad = () => {
      foregroundLoads = Math.max(0, foregroundLoads - 1);
      if (foregroundLoads === 0) wakeWarm();
    };
    const startWarm = () => {
      const gen = ++warmGeneration;
      const warmRegion = region;
      const active = () => gen === warmGeneration && region === warmRegion && state === owner
        && root.isConnected && !root.classList.contains("done");
      const warm = async () => {
        if (!active()) return;
        // 選んでいる行き先・行ける場所の写真から1枚ずつ準備し、閉店中の場所と立ち絵は後に回す（LD05・#3823）。
        const visible = mapSpots().filter((s) => spotVisible(s) && availability(s).why !== "locked");
        const available = [], unavailable = [];
        for (const s of visible) (availability(s).ok ? available : unavailable).push(s);
        available.sort((a, b) => (b.id === selected?.id) - (a.id === selected?.id));
        // 縦は選択のたびにここへ来る。札の写真は renderPhoto が読み、入店用の絵は選択中の行き先だけを読む。
        const ordered = destinations ? available.filter(s => s.id === selected?.id) : [...available, ...unavailable];
        const queue = [...new Set([
          ...ordered.flatMap(arrivalArt),
          ...ordered.map(spotPortrait).filter(Boolean),
        ])];
        for (const url of queue) {
          // 地域の切り替えやマップの開き直しでも、読み込み中の1枚を待つ。
          while (active() && (foregroundLoads > 0 || warmImage)) {
            await (foregroundLoads > 0 ? waitForegroundIdle() : warmImage);
          }
          const busy = lineFree();
          if (busy) await busy;
          if (!active()) break;
          if (imageReady.isReady?.(url)) continue;
          // タイムアウト後も通信は続くため、実際に読み込みが終わるまで次の画像は開始しない。
          warmImage = imageReady(url, null);
          await warmImage;
          warmImage = null;
        }
      };
      // 初回の表示・操作と同時に裏の読み込みを始めない。
      if (typeof requestIdleCallback === "function") requestIdleCallback(warm);
      else setTimeout(warm, 750);
    };

    // 残りの行動回数は HUD の札（☀残り2）へ移した。ここには明日の天気だけを添える（#2853）。
    const forecastFoot = () => tomorrowForecast() ? el("div.mi-foot", { text: `明日は${tomorrowForecast()}` }) : null;
    const clearSpotInfo = () => {
      if (panel) { panel.actions = []; return; }
      info.classList.remove("spot-selected");
      info.removeAttribute("role");
      info.removeAttribute("tabindex");
      info.removeAttribute("aria-label");
      delete info.dataset.test;
      info.onclick = null;
      info.onkeydown = null;
    };
    const idleInfo = () => {
      clearSpotInfo();
      if (panel) return;
      if (guide) {
        // GUIDE 中は右下の案内箱を出さない。天気予報は GUIDE 側に表示する。
        info.replaceChildren();
        return;
      }
      // 操作の説明は最初の日だけ。以後は期限の一言や明日の天気がある時だけ出す。
      info.replaceChildren(...[
        firstFreeDay() ? el("div.mi-banner", { text: "今日はどうする？" }) : null,
        firstFreeDay() ? el("p.mi-desc", [el("span", { text: "気になる場所をタップしよう。" }), el("br"), el("span", { text: "行動・所持金・体力に気をつけて。" })]) : null,
        reminder ? el("p.mi-reminder", { text: reminder, dataset: { test: "map-reminder" } }) : null,
        forecastFoot(),
      ].filter(Boolean));
    };

    const portraitMap = () => document.documentElement?.dataset.vt === "on";
    let detailsWerePortrait = false;
    const renderInfo = (s) => {
      if (panel) { panel.actions = []; return; }
      detailsWerePortrait = portraitMap();
      const av = availability(s);
      const known = knowsOwner(s);
      const portrait = av.ok && !detailsWerePortrait ? spotPortrait(s) : null;
      const label = av.why === "locked" ? "？？？" : known ? spotDetailLabel(s) : s.unknownLabel || s.label;
      const tsumugiHere = state.chapter === 1 && s.kind === "tonari" && state.visitedDay.tonari_customer !== state.day
        && spotPeople(s, { visitBlock }).some(person => person.id === "tsumugi" && person.known);
      const visitHint = av.ok && known && (tsumugiHere ? "客席でつむぎに会える"
        : hasChapterTwoVisitContinuation(s) ? "会話の続き" : s.visitHint);
      info.classList.add("spot-selected");
      info.setAttribute("role", "button");
      info.setAttribute("tabindex", "0");
      info.setAttribute("aria-label", `${label}${av.ok ? "へ行く" : `・${av.why}`}${visitHint ? `・${visitHint}` : ""}`);
      if (av.ok) info.dataset.test = "map-go";
      else delete info.dataset.test;
      info.onclick = () => go(s);
      info.onkeydown = (event) => {
        if (event.key !== "Enter" && event.key !== " ") return;
        event.preventDefault();
        go(s);
      };
      const lessons = av.why === "locked" ? [] : spotLessons(s);
      const pv = av.why === "locked" || detailsWerePortrait ? null : spotPreview(s);
      const preview = pv?.url ? el("div.mi-preview", { dataset: { tint: pv.tint || "" } }) : null;
      if (preview) {
        const previewUrls = sceneArtUrls(pv.url);
        const allReady = previewUrls.length > 0 && previewUrls.every((url) => imageReady.isReady?.(url));
        if (allReady) {
          for (const url of previewUrls) void imageReady(url, 15000);
          renderSceneArt(preview, pv.url);
          if (portrait) void imageReady(portrait, 15000);
        } else {
          preview.classList.add("loading");
          preview.setAttribute("role", "status");
          preview.setAttribute("aria-label", `${label}の写真を読み込んでいます`);
          // 選択した場所の写真を最優先で届けるため、待機中は裏の先読みを一時停止し、人物の立ち絵も写真の後で読み始める。
          beginForegroundLoad();
          let settled = false;
          const finishForeground = () => {
            if (settled) return;
            settled = true;
            endForegroundLoad();
          };
          Promise.all(previewUrls.map((url) => imageReady(url, 15000))).then((loaded) => {
            finishForeground();
            if (portrait && info.contains(preview)) void imageReady(portrait, 15000);
            if (!info.contains(preview)) return;
            preview.classList.remove("loading");
            if (!loaded.every(Boolean)) {
              preview.replaceChildren();
              preview.setAttribute("aria-label", `${label}の写真を表示できませんでした`);
              return;
            }
            preview.replaceChildren();
            preview.removeAttribute("role");
            preview.removeAttribute("aria-label");
            renderSceneArt(preview, pv.url);
          }, finishForeground);
        }
      } else if (portrait) {
        void imageReady(portrait, 15000);
      }
      // 今は入れない行き先は、理由（本日定休日・夜から営業・今日はもう行った 等）を見える文字で添える（#3555。読み上げだけだった）。
      // 説明文は増やさず（#2853 の「店名と写真だけ」）、小さな札で見せる。入れる行き先は料金、入れない時はその理由。
      // 体力は数字で見せない（ゲージでなんとなく把握するゲーム性・MAP04）。料金はピンから外し、ここで見せる（MAP05）。
      // 授業を相談できる店は、その授業の名前を札で添える（SBD141）。入れない日も出す（明日以降に来ればよいと分かる）
      const lessonTag = lessons.length ? ["mi-lesson", `授業の相談「${lessons.map((l) => l.name).join("」「")}」`, "map-lesson"] : null;
      const visitTag = visitHint ? ["mi-visit-hint", visitHint, "map-visit-hint"] : null;
      const timing = timeTag(s);
      // 斧投げBarの料金の札は長いので、狭い時は「・」の後でだけ折る（スマホで右下の案内の幅を超えていた）。文の区切りごとに分けて渡す
      const useCost = s.playCost ? ["mi-cost", [`プレイ ${yen(s.playCost)}・`, "記録閲覧無料"], "map-cost"]
        : s.cost && !freeGuide(s) ? ["mi-cost", `料金 ${yen(s.cost)}`, "map-cost"] : null;
      const tags = av.why === "locked" ? [] : [
        av.ok ? visitTag : ["mi-why", av.why, "map-why"],
        av.ok || s.playCost ? useCost : null,
        timing ? ["mi-time", timing, "map-time-use"] : null,
        av.ok && !freeGuide(s) ? freshnessTag(s) : null,
        lessonTag,
      ].filter(Boolean);
      const tagRow = tags.length ? el("div.mi-tags", tags.map(([cls, text, test]) => Array.isArray(text)
        ? el(`span.mi-tag.${cls}.mi-tag-split`, { dataset: { test } }, text.map((part) => el("span.mi-tag-part", { text: part })))
        : el(`span.mi-tag.${cls}`, { text, dataset: { test } }))) : null;
      info.replaceChildren(...[
        el("div.mi-banner", { text: label }),
        tagRow,
        preview,
      ].filter(child => child != null));
    };

    const select = (s, btn) => {
      if (moving || revealing || root.classList.contains("done")) return;
      stationTrip?.cancel(); stationTrip = null;
      if (selected?.id !== s.id) {
        if (destinations) root.dataset.selectedSpot = s.id;
        else {
          pins.querySelector(".spot-pin.sel")?.classList.remove("sel");
          btn.classList.add("sel");
        }
        SE.uiCursor?.();
      }
      selected = s;
      if (destinations) startWarm(); // 前の行き先の残りを打ち切り、選び直した先を準備する
      renderInfo(s);
    };

    let moving = false;
    const stationActive = () => state === owner && root.isConnected && !root.classList.contains("done") && !document.hidden;
    const openStation = () => {
      if (moving || revealing || !stationActive()) return;
      const cities = stationDestinations(state, regions || [], region?.id);
      if (!cities.length) return;
      SE.uiCursor?.();
      clearSpotInfo();
      stationTrip?.cancel(); stationTrip = null; selected = null;
      delete root.dataset.selectedSpot;
      pins?.querySelectorAll(".spot-pin").forEach(p => p.classList.remove("sel"));
      const cancel = () => { stationTrip?.cancel(); stationTrip = null; idleInfo(); };
      const stationAction = (label, test, run, disabled = false) => panel
        ? { label, run, disabled }
        : el(test === "station-cancel" ? "button.mi-go.mi-go-alt" : "button.mi-go",
          { type: "button", text: label, dataset: { test }, disabled, onclick: run });
      const back = () => stationAction("キャンセル", "station-cancel", cancel);
      const choose = (item) => {
        if (moving || !stationActive()) return;
        stationTrip?.cancel();
        const trip = stationTrip = prepareStationTrip(state, regions, item.id);
        if (!trip) return;
        const depart = (walk) => async () => {
            if (moving || stationTrip !== trip || !stationActive()) return;
            moving = true;
            ticket.disabled = true;
            try {
              if (!trip.commit(state, { active: stationActive(), persist: save, walk })) {
                openStationAfterFailure(); return;
              }
              region = item; selected = null; root.dataset.region = item.id;
              onRegionChange?.(item.id);
              SE.uiDecide?.(); updateHud();
              if (onStationDeparture && !walk) {
                await onStationDeparture(trip);
                if (!stationActive()) return;
              }
              const arrive = () => stationArrival(trip, async () => {
                if (!stationActive()) return;
                await setMapBackground();
                if (!stationActive()) return;
                renderPins(); idleInfo(); startWarm();
                root.dataset.stationArrived = item.id;
              });
              // 徒歩は電車の演出を使わない。体力の減りはHUDと一言で伝える。
              if (walk) { await arrive(); toast(`歩いて${item.label}へ帰った。かなり疲れた`); }
              else await trainRide(arrive, { from: trip.from, to: trip.to });
              if (!stationActive()) return;
            } finally { moving = false; }
          };
        const shortOnFare = state.money < trip.required;
        const walkHome = trip.walkable();
        const ticket = walkHome
          ? stationAction("歩いて帰る（かなり疲れる）", "station-walk", depart(true))
          : stationAction(`${yen(trip.fare)}で移動する`, "station-confirm", depart(false), shortOnFare);
        if (panel) { panel.actions = [ticket, back()]; return; }
        const fareNote = trip.required > trip.fare
          ? ` ／ 帰りも${yen(trip.required - trip.fare)}必要${shortOnFare ? "（往復分が不足）" : ""}`
          : "";
        info.replaceChildren(...[el("div.mi-banner", { text: walkHome ? "帰り道" : "乗車の確認" }),
          el("p.mi-desc", { text: `${region.label} → ${item.label} ／ 片道 ${yen(trip.fare)}` }),
          el("p", { text: `所持金 ${yen(state.money)}${fareNote}` }),
          walkHome ? el("p.mi-desc", { text: "電車に乗れないので、歩いて帰れる。お金は使わず、かなり疲れる。時間は進まない。" }) : null,
          ticket, back()].filter(Boolean));
      };
      const openStationAfterFailure = () => {
        if (panel) { panel.actions = [{ label: "戻る", run: cancel }]; return; }
        info.replaceChildren(el("p.mi-desc", { text: "移動できませんでした。運賃は使っていません。駅から選び直してください。" }),
          el("button.mi-go", { text: "戻る", onclick: cancel }));
      };
      const choices = cities.map(item => stationAction(`${item.label} ／ ${yen(STATION_FARE)}`, `station-destination-${item.id}`, () => choose(item)));
      choices.push(back());
      if (panel) { panel.actions = choices; return; }
      info.replaceChildren(el("div.mi-banner", { text: "駅・行き先を選ぶ" }),
        el("p.mi-desc", { text: `現在地 ${region?.label || ""} ／ どこへでも一律 片道${yen(STATION_FARE)} ／ 時間・行動消費なし` }),
        ...choices);
    };
    const go = async (s, shift = null, side = false) => {
      if (moving || revealing || state !== owner || shift?.blocked || root.classList.contains("done")) return;
      if (!availability(s).ok) { renderInfo(s); return; }
      moving = true;
      try {
        // 移動演出・行動消費より前に、当該スポット固有の確認を行う。
        const visitKey = guide || shift || freeGuide(s) ? null : visitTarget(s)?.key;
        if (!side && onBeforeGo && !(await onBeforeGo(s, shift, visitKey))) return;
        if (state !== owner || root.classList.contains("done")) return;
        if (!availability(s).ok) { renderInfo(s); return; }
        SE.uiDecide?.();
        stationTrip?.cancel(); stationTrip = null;
        cueMove(pins?.querySelector(`[data-spot="${s.id}"] .shield`), s);
        warmGeneration++;
        wakeWarm();
        stopReveal();
        retire(root);
        info?.classList.add("leaving");
        interrupt = null;
        const mode = side ? "side" : shift ? "work" : destinations?.get(s.id)?.workShift ? "customer" : null;
        resolve(mode ? `${s.id}:${mode}` : s.id);
        if (destinations && (owner.reel?.installed || s.id === "c_station")) {
          // 行き先で使う背景・立ち絵の読み込みを先に開始させる。
          setTimeout(() => { if (state === owner) void warmPortraitReel(owner); }, 0);
        }
      } finally {
        moving = false;
      }
    };

    function renderPins() {
      stopReveal();
      pins?.replaceChildren();
      destinations?.clear();
      const freshPins = [];
      const spots = mapSpots().filter(spotVisible);
      if (mapNotice) mapNotice.textContent = notice || "";
      const reveals = newlyRevealedSpots(state, region?.id || "osu", spots.map(s => ({
        id: s.id, revealed: !s.silentReveal && isUnlocked(s) && !(!knowsOwner(s) && s.unknownLabel),
      })));
      for (const s of spots) {
      const av = availability(s);
      const locked = av.why === "locked";
      const known = knowsOwner(s);
      const category = destinationType(s, locked, known);
      const activitySign = ACTIVITY_SIGNS.has(category);
      const art = signArt(s, category);
      const people = locked ? [] : spotPeople(s, { visitBlock });
      const logo = art.logoId ? storeLogo(art.logoId, { width: 82, height: 46, mapPin: !!destinations }) : null;
      const facility = art.facility ? createMapFacilityIcon(s.id, s.facilityIcon) : null;
      const hidane = s.boardOnly && growthEnabled() ? hidaneTotal() : 0;
      // 灯した授業を相談できる店（SBD141）: 看板の左に「相談」の吹き出し。右上の「!」・火種の数、上の顔とは別の場所に置く
      const lessons = locked ? [] : spotLessons(s);
      const eventLabel = !locked && eventPin === s.id ? eventPinLabel : "";
      const timing = locked ? "" : timeTag(s);
      const status = [eventLabel, av.tag || timing].filter(Boolean).join("・");
      const objective = !locked ? s.mapObjective || objectives?.[s.id] : null;
      // 寄り道だけの解放は入力を止めず、看板を光らせる。案内・物語の目的地は従来通り。
      const activity = portraitMap() && !objective && guide?.pin !== s.id && eventPin !== s.id
        ? playPreviewId(s.id, category) : "";
      const fresh = reveals.includes(s.id);
      const badge = locked ? null
        : objective && av.ok ? { text: "!", label: objective.label }
        : eventLabel ? null
        : hidane > 0 ? { text: String(Math.min(99, hidane)), label: `火種 ${hidane}・内省で灯せる`, hidane: true }
        : eventPin === s.id || guide?.pin === s.id ? { text: "!" }
        : known && av.ok && hasNewEvent(s) ? { text: "!", label: "新しいイベント", story: true }
        : null;
      const caption = pinCaption(s, locked);
      const closed = CLOSED_TAGS.has(av.tag);
      const guideCls = guide ? (guide.pin === s.id ? ".guide" : ".guided-off") : "";
      // 縦画面の店カードも、配達・店持ちを反映した同じ料金を読む。
      const cost = s.cost && !freeGuide(s) ? s.cost : 0;
      const effects = locked || freeGuide(s) ? {} : { growth: actionPreview(s) };
      const peopleLabel = (list) => `${s.peopleLabel || "在店"}：${list.map(p => p.name).join("、")}`;
      const pinLabel = (present) => `${pinSpeech(s, locked, caption)}${s.playCost ? `・プレイ ${yen(s.playCost)}・記録閲覧無料` : cost ? `・利用料 ${yen(cost)}` : ""}${status ? `（${status}）` : ""}${objective ? `・${objective.label}` : ""}${hidane > 0 ? `・火種 ${hidane}・内省で灯せる` : badge ? "・新しいイベント" : ""}${present.length ? `・${peopleLabel(present)}` : ""}${lessons.length ? `・授業「${lessons.map((l) => l.name).join("」「")}」を相談できる` : ""}`;
      const challenge = allowBattle && !guide && !locked ? charId => {
        if (moving || revealing || state !== owner || root.classList.contains("done")) return;
        interruptMap({ battle: charId, background: s.preview || s.bg });
      } : null;
      // 一台勝負に客席の料金は要らない。店の休みや、今日もう行ったことだけを見る。
      const duelOff = challenge && cost ? !availability({ ...s, cost: 0 }).ok : undefined;
      if (destinations) {
        const shop = ["rival", "store", "baito", "shop"].includes(s.theme) && s.id !== "ch4_dubai_naru";
        const residents = people.map(p => ({
          name: shop && p.role === "owner" && p.name === "見知らぬ客" ? "？？？" : p.name,
          id: p.known ? p.id : null, src: p.known && faceIconUrl(p.id) || "", role: p.role,
        }));
        const pin = {
          id: s.id, name: caption, category, status, cost: locked ? 0 : cost,
          objective: objective?.label || "", objectiveOrder: objective?.order ?? Infinity,
          off: !av.ok && !av.guided || !!guide && guide.pin !== s.id,
          guide: guide?.pin === s.id, closed, locked, storeSign: !!logo || activitySign,
          badge: badge?.text || "", hidane: !!badge?.hidane,
          lesson: lessons.length ? "相談" : "", people: residents, summary: locked ? "" : av.mapSummary || s.mapSummary || "",
          ...effects,
          speech: pinLabel(residents),
          x: s.x, y: s.y, artwork: facility || logo,
          activity, newActivity: !!activity && fresh, hidden: !activity && fresh, challenge, duelOff, finale: s.mapFinale,
          activate: () => selected === s && av.ok ? go(s) : select(s),
        };
        // 店番には客席の料金が要らない。営業時間・訪問済み・今夜の予定は入店と同じ条件で見る。
        const shift = !locked && !guide && workShift?.(s);
        if (shift) {
          const workplace = { ...s, cost: 0 };
          const access = availability(workplace);
          pin.workShift = { ...shift, blocked: shift.blocked || (!access.ok && access.why),
            run: () => go(workplace, shift) };
        }
        // 店の受付は通常の入店と独立。段取りが変わったらLIMEと同じく、行動を使わず地図を更新する。
        if (!locked && !guide && s.shopAction) pin.shopAction = { ...s.shopAction, run: async () => {
          if (moving || revealing || state !== owner || root.classList.contains("done")) return;
          moving = true;
          try {
            const changed = await s.shopAction.run();
            if (changed && state === owner && !root.classList.contains("done")) interruptMap("__lime__");
          } finally { moving = false; }
        } };
        const invite = !locked && !guide && inviteAtShop?.(s);
        if (invite) pin.invite = async () => {
          if (moving || revealing || root.classList.contains("done")) return;
          moving = true;
          try {
            await invite();
            if (state === owner && owner.pendingInvite && !root.classList.contains("done")) interruptMap("__lime__");
          } finally { moving = false; }
        };
        // 行動も時間も使わない寄り道（mukai の裏口のてつこ）。入店とは別のボタンから、確認を挟まずに会いに行く。
        if (!locked && !guide && av.ok && s.sideVisit) pin.side = { text: s.sideVisit.mapLabel, label: s.sideVisit.label, run: () => go(s, null, true) };
        destinations.set(s.id, pin);
        if (pin.hidden) freshPins.push({ btn: pin, spot: s });
        continue;
      }
      const btn = el(`button.spot-pin.pin-${locked ? "locked" : s.theme}${av.ok || av.guided ? "" : ".off"}${guideCls}${logo ? ".branded" : ""}${!logo && hasFacilityIcon(s.id, s.facilityIcon) ? ".facility-location" : ""}${facility ? ".facility-pin" : ""}${closed ? ".closed" : ""}`, {
        style: { left: `${s.x}%`, top: `${s.y}%` },
        ...(objective ? { "data-objective": objective.label, "data-objective-order": objective.order } : {}),
        dataset: { test: `pin-${s.id}`, spot: s.id, cost: locked ? 0 : cost, destinationType: category,
          summary: locked ? "" : av.mapSummary || s.mapSummary || "", storeSign: !!logo || activitySign },
        ...(activity ? { "data-activity": activity, "data-new-activity": String(fresh) } : {}),
        "aria-label": pinLabel(people),
        onclick: () => (selected === s && av.ok ? go(s) : select(s, btn)),
      }, [
        el("div.pin-visual", [
          el("div.shield", [
            badge ? el(`i.evt-badge${badge.hidane ? ".hidane-badge" : badge.story ? ".story" : ""}`, {
              text: badge.text, "aria-label": badge.label, dataset: badge.hidane ? { test: "kannon-hidane" } : null,
            }) : null,
            lessons.length ? el("i.lesson-badge", { text: "相談", dataset: { test: `map-lesson-${s.id}` } }) : null,
            el("div.ico", [facility || logo || (locked || !known && s.unknownLabel
              ? el("span", { text: "？" }) : pinSymbol(s))]),
          ]),
          peopleRow(people, peopleLabel(people)),
        ]),
        el("div.sub-label", { text: caption }),
        // 料金はピンに出さない（右下のプレビューの「料金」で確かめる・MAP05。読み上げの aria-label には残す）。
        // 休みの札は文字を残したまま、PC・スマホとも CSS で看板の角の「休」の印に置き換える（2画面表示は文字のまま）。
        status ? el(`small.pin-status${closed && !eventLabel ? ".pin-closed" : ""}`, { text: status, title: status }) : null,
      ]);
      if (facility) {
        const crop = facility.querySelector('.facility-icon-crop');
        btn.style.setProperty('--facility-art-width', crop.style.width);
        btn.style.setProperty('--facility-art-height', crop.style.height);
        for (const axis of ['x', 'y']) btn.style.setProperty(`--facility-badge-${axis}`, facility.style.getPropertyValue(`--facility-badge-${axis}`));
      }
      btn.challenge = challenge;
      btn.duelOff = duelOff;
      btn.effects = effects;
      if (!activity && fresh) {
        btn.style.visibility = "hidden";
        freshPins.push({ btn, spot: s });
      }
      pins.append(btn);
      }
      if (!guide && stationDestinations(state, regions || [], region?.id).length) {
        const station = region?.id === "widehanga" ? { x: 15, y: 37 } : { x: 15, y: 36 };
        if (destinations) destinations.set("station", {
          id: "station", category: "travel", name: `駅・一律${yen(STATION_FARE)}`, status: "時間消費なし",
          x: station.x, y: station.y, people: [], objectiveOrder: Infinity,
          speech: `駅から電車で街を移動する・どこへでも一律 片道${yen(STATION_FARE)}・時間消費なし`,
          activate: openStation,
        });
        else pins.append(el("button.spot-pin.pin-station", {
          type: "button", style: { left: `${station.x}%`, top: `${station.y}%` },
          dataset: { test: "station-open", spot: "station" },
          "aria-label": `駅から電車で街を移動する・どこへでも一律 片道${yen(STATION_FARE)}・時間消費なし`,
          onclick: openStation,
        }, [el("div.pin-visual", [el("div.shield", [el("div.ico", [el("span.pin-symbol", { html: TRAIN_ICON_SVG })])])]),
          el("div.sub-label", { text: `駅・一律${yen(STATION_FARE)}` }), el("small.pin-status", { text: "時間消費なし" })]));
      }
      if (pins && typeof requestAnimationFrame === "function") requestAnimationFrame(() => fitMapCrop(pins));
      if (freshPins.length) {
        revealing = true;
        root.dataset.revealing = "true";
        const groups = portraitMap() ? freshPins.map(pin => [pin]) : [freshPins];
        const clearReveal = (group) => {
          for (const { btn } of group) {
            if (destinations) { btn.hidden = false; continue; }
            btn.style.visibility = "";
            btn.classList.remove("newly-revealed");
            btn.querySelectorAll(".pin-reveal-ring, .pin-reveal-label").forEach(node => node.remove());
          }
          announceReveal("");
        };
        const reveal = (at) => {
          const group = groups[at];
          const last = at === groups.length - 1;
          root.dataset.revealSpot = group[0].spot.id;
          stopReveal = startSpotReveal({
            duration: groups.length > 1 ? 1200 : undefined,
            pause: last ? undefined : 0,
            pop: () => {
              SE.pon?.();
              for (const [index, { btn }] of group.entries()) {
                if (destinations) { btn.hidden = false; continue; }
                btn.style.visibility = "";
                btn.classList.add("newly-revealed");
                btn.style.setProperty("--reveal-delay", `${Math.min(index * 90, 360)}ms`);
                btn.querySelector(".shield").append(el("span.pin-reveal-ring", { "aria-hidden": "true" }),
                  el("span.pin-reveal-label", { text: "NEW", "aria-hidden": "true" }));
              }
              announceReveal(group.map(({ spot }) => spotRevealNotice(spot)).join("。 "));
            },
            settle: () => {
              clearReveal(group);
              if (last) root.dataset.revealPhase = "pause";
            },
            done: ({ cancelled }) => {
              if (!cancelled && !last) { reveal(at + 1); return; }
              revealing = false;
              delete root.dataset.revealing;
              delete root.dataset.revealPhase;
              delete root.dataset.revealSpot;
              clearReveal(freshPins);
              if (!cancelled) showPrompts();
            },
          });
        };
        reveal(0);
      }

    }

    idleInfo();
    const rainy = isRainy();
    const root = el("div.map", { dataset: { night: String(night), rain: String(rainy), destinationSelection: "true" } }, destinations ? [] : [
      rainy ? el("div.map-weather") : null, // 雨の日のオーバーレイ（ピンより下・操作を邪魔しない）
      pins,
      mapNotice,
      revealNotice, mapStatus,
      guide ? el("div.map-guide", { dataset: { test: "map-guide" } }, [
        el("b", { text: "次にやること" }), el("span", { text: guide.text }),
        tomorrowForecast() ? el("span.map-guide-forecast", { text: `明日は${tomorrowForecast()}` }) : null,
      ]) : visitReminder ? el("div.map-guide", { role: "status", dataset: { test: "tokyo-visit-reminder" } }, [
        el("b", { text: "LIME" }), el("span", { text: visitReminder }),
      ]) : null,
      info,
    ]);
    // 出すはずの地図の絵。背景の層が読み込みの時間切れで空のままでも、縦画面の地図はこれを読んで自分で出す（VMC03）
    if (initialUrl) root.dataset.backdrop = initialUrl;
    if (region) root.dataset.region = region.id;
    if (destinations) bindDestinations(root, destinations, panel);
    renderPins();
    showScreen("map", root);
    recoverBackdrop(shownMap(initialUrl), initialBackdrop);
    // ワイドステージでは絵とピンを横いっぱいに拡大し、上下の切り方をピンの位置から決める（画面の向き・大きさが変わったら決め直す）
    const refit = () => {
      if (!root.isConnected) { globalThis.removeEventListener?.("resize", refit); return; }
      fitMapCrop(pins);
      // 横持ちへ戻ったとき、その時点で選ばれている店の写真を出す。
      if (selected && !revealing && !root.classList.contains("done") && detailsWerePortrait !== portraitMap()) renderInfo(selected);
    };
    if (!destinations) globalThis.addEventListener?.("resize", refit);
    interrupt = (v) => { stationTrip?.cancel(); stationTrip = null; interrupt = null; warmGeneration++; wakeWarm(); stopReveal(); retire(root); resolve(v); };
    mapShown = true;
    showPrompts();
    startWarm();
  });
}
