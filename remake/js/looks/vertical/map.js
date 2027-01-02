// 縦画面「煙の舞台」: 日常の地図。本編のピンと案内を受け取り、縦の絵に街を大きく映して、
// 選んだ店が画面の真ん中へ来るように動かす（試作 VPL06・VPL10）。左右キー・札を払う＝地図の左から右の順に隣の店へ、
// 上下＝その方向にある店（横ずれが小さい店を優先）、下に店が無いときは一覧を開く。
// （本編は1回目で選び、選んでいるピンをもう一度押すと行く）。行けるかどうか・料金・体力の判定は本編のまま。
import { rainScene, renderWeatherLayer, weatherSkyTone } from "../../daily/weather.js";
import { useHudAction } from "../../daily/hud.js";
import { mapDestinations, mapPanel, sourceSize } from "../../core/portrait-mode.js";
import { el } from "../../core/util.js";
import { setFlag } from "../../core/dom-write.js";
import { state, timeOfDay } from "../../core/state.js";
import { gymStaminaBonus, GYM_STAMINA_MAX } from "../../core/stats.js";
import { activeConsumables } from "../../core/consumables.js";
import { kilnPiece, ROKURO_FEE } from "../../core/rokuro.js";
import { bgUrl } from "../../core/data.js";
import { facilityIconLayout } from "../../daily/facility-icons.js";
import { tallMapUrl, isOsuStationMapUrl } from "../../daily/map-art.js";
import { storeLogo } from "../../core/store-logos.js";
import { CITY_BACKGROUNDS } from "../../core/city-locations.js";
import { BATH_GIFT } from "../../core/gift-code.js";
import { chapterDayTitle } from "../../core/chapter-clock.js";
import { SE } from "../../core/audio.js";
import { gaugeInfo, growthEnabled, growthView } from "../../core/growth.js";
import { icon, escapeHtml, textOf, shown, liveBackground, cssUrl } from "./frame.js";
import { readHud, menuChip } from "./hud.js";
import { regionPinPosition, squarePinPosition, osuStationPinPosition, regionSpots } from "./map-places.js";
import { createOsuMapMotion } from "./map-osu-motion.js";
import { ALLEY_LOCATION, openBackAlley } from "./back-alley.js";
import { openMapSave } from "./map-save.js";
import { createMapTutorial } from "./map-tutorial.js";
import { playPreview } from "./map-play-preview.js";
import { awardTutorial } from "./award-tutorial.js";
import { stationRumorLabel } from "../../daily/station-rumors.js";
import { BATTLE_SHOPS, battleEntry, markBattleSeen } from "../../daily/battle-trial.js";
import { modal, toast } from "../../core/ui.js";

const ACC = "#c3b0ff";
let spotsModule = null;
import("../../daily/spots.js").then((module) => { spotsModule = module; }).catch(() => {});
const spotDef = (id) => { try { return spotsModule?.spotById(id) || null; } catch { return null; } };
const MAP_ASPECT = 16 / 9;
const CROSS_AXIS_WEIGHT = 2.5;
// 寄った表示で、16:9 の地図の高さを地図の箱の何割に収めるか（camera）
const FOCUSED_HEIGHT = 0.68;
// 縦画面の地図は、章ごとに 1:1 で描き直した正方形の絵（#4888）を使い、全体表示で上下を空けない（MSV07）。
// 橙須は共通背景から正方形。他の街はここで16:9から切り替える。ピンは正方形の絵の百分率（map-places.js の SQUARE_PINS）で、昼と夜は同じ構図・同じ座標。
// その地域に正方形の座標が無い行き先が一つでもある時（第5章だけの行き先など）は、16:9 の絵と従来の座標のまま出す。
// 正方形の縦横比（16:9 × 56.25% ＝ 1）。全体表示の広げ方の計算に使う
const TALL_BAND = { top: 21.875, span: 56.25 };
// 正方形の全体表示は画面の箱いっぱいに広げ、はみ出す左右は片側この割合まで切る（ピンの看板は横10〜90%に収まる）
const TALL_CROP = 0.065;
// 正方形の絵の名前の対応表は daily/map-art.js（本編の地図の先読みと共通）
const tallMap = tallMapUrl;
/** 地図に出るピンがすべて正方形の座標を持つか（隠れているピンも含める。出てくる演出の途中で絵を替えない）。 */
const squareCovers = (pins, region) => pins.length > 0
  && pins.every(pin => squarePinPosition(region, pin.activate ? pin.id : pin.dataset.spot, pin.category || pin.dataset.destinationType));
const DESTINATION_LABELS = {
  shisha: ["shisha", "シーシャ屋"], shop: ["shop", "ショップ"],
  game: ["game", "ミニゲーム"], dj: ["record", "DJ"], sandboard: ["sandboard", "サンドボード"],
  home: ["home", "自宅"], travel: ["train", "移動"], flight: ["plane", "飛行機"], truck: ["truck", "配送便"],
  rest: ["bed", "休憩場所"], cafe: ["cup", "喫茶店"], market: ["shop", "市場"],
  workshop: ["pottery", "工房"], park: ["pin", "散策"],
  gym: ["dumbbell", "ジム"], cinema: ["film", "映画館"], aquarium: ["fish", "水族館"], bath: ["hotBath", "銭湯"],
  venue: ["trophy", "大会会場"], meeting: ["chat", "待ち合わせ"],
  lab: ["flask", "研究所"],
  call: ["chat", "連絡"], work: ["shisha", "出張シーシャ"], locked: ["help", "未解放"], unknown: ["help", "未確認"],
  place: ["pin", "スポット"],
};

const liveMap = () => document.querySelector("#screen > .map:not(.done)");
function livePin(id, map = liveMap()) {
  const pins = mapDestinations(map);
  return pins ? pins.get(id) : map?.querySelector(`.map-pins > .spot-pin[data-spot="${CSS.escape(id)}"]`);
}

// 体力の増減も、もらえる経験値も、数字で出さない（STN01・STN03・STN04）。
function facilitySummary(pin) {
  if (pin.locked || pin.guide) return "";
  if (pin.off && pin.status === "今日はもう行った") return pin.status;
  if (pin.id === "rest") return "自宅で休んで体力回復（1行動）";
  if (pin.id === "ch3_tokyo_room") return "休んで体力を大きく回復（1行動）";
  if (pin.id === "ch3_tokyo_shop") return "葉・機材・くじ・売却 くじ券も使える 時間消費なし";
  if (pin.id === "ch3_tokyo_gym") return gymStaminaBonus(state) < GYM_STAMINA_MAX
    ? "体力を使って上限を伸ばす（無料・1行動）" : "最大体力は上限到達（無料・1行動）";
  if (pin.id === "ch3_tokyo_park") return "体力回復（無料・1行動）";
  if (pin.id === "ch3_tokyo_club") return state.met?.yoru
    ? "1行動で何度でも 回さず帰ると時間消費なし"
    : "見学は無料・時間消費なし";
  if (pin.id === "ch2_rei" && !pin.off && !pin.closed && state.chapter === 2
    && state.flags?._ch2_preparation_started && !state.flags?._kuraudo_trpg_introduced) return "TRPGの紹介";
  if (pin.id === "trpg_bar") return state.slot === 0 ? "昼は無料で試遊\n夜はTRPG" : "TRPGは本編の予定や約束のない夜に";
  if (pin.id === "axe_bar" && state.slot === 0) return "夜から営業 記録の閲覧は無料";
  const rumor = stationRumorLabel(state, pin.id);
  if (rumor) return rumor;
  switch (pin.category) {
    case "gym":
      return !state?.flags?._gym_member ? "入会後すぐ運動 会費の引落なし\n体力を使って上限を伸ばす" :
        gymStaminaBonus(state) < GYM_STAMINA_MAX ? "運動で体力がつく 体力を使って上限を伸ばす" : "最大体力は上限到達";
    case "bath": return pin.id === "ch2_sento" ? "先に貼り紙をタップ\n体力回復・刺青OK" : "体力を回復 刺青OK";
    case "aquarium": return "水槽を見て回る";
    case "cinema": return "サメ映画などを紙芝居仕立てで観る";
    case "sandboard": return "ヌールと合流して 砂丘へ向かう";
    case "workshop": {
      const piece = kilnPiece(state);
      if (!piece) return pin.id === "ch3_tokyo_kumogama"
        ? `ろくろで器作り 窯入れで${ROKURO_FEE.toLocaleString("ja-JP")}円・昼1行動`
        : "ろくろでシーシャの器を作る";
      return state.day < piece.readyDay ? "焼成中 焼き上がってから器を受け取る" : "焼き上がった器を受け取る";
    }
    default: return "";
  }
}

// 縦地図では各地区に看板を分けて置く。カメラとピン移動も同じ表示座標を使う。
const PIN_POSITIONS = {
  tonari: [82, 41], rest: [94, 46], cafe: [67, 64],
  shop: [34, 30], rojiura_cinema: [49, 19], shishark: [61, 40], axe_bar: [38, 76],
  ch5_to_tokyo: [8, 81], ch5_to_dubai: [79, 87],
  ch3_tokyo_shop: [13, 29], ch5_tokyo_shop: [13, 29],
  ch3_tokyo_steve: [32, 33], ch5_tokyo_steve: [32, 33],
  ch3_tokyo_volk: [63, 31], ch5_tokyo_volk: [63, 31],
  ch3_tokyo_enmaku: [46, 49], ch5_tokyo_saku: [46, 49],
  ch3_tokyo_room: [46, 71], ch5_tokyo_attic: [46, 71],
  ch3_tokyo_gym: [32, 85], ch5_tokyo_gym: [32, 85], ch5_tokyo_home: [46, 20],
  ch3_tokyo_club: [81, 38], ch5_tokyo_club: [81, 38],
  ch3_tokyo_kumogama: [73, 65], ch5_tokyo_kumogama: [73, 65],
  ch3_tokyo_park: [87, 59], ch5_tokyo_park: [87, 59],
  ch4_dubai_shop: [73, 55], ch5_dubai_shop: [73, 55],
  ch4_dubai_alley: [23, 86], ch5_dubai_alley: [23, 86],
  ch4_dubai_creek: [42, 86], ch5_dubai_creek: [42, 86],
  ch4_dubai_practice: [74, 18], ch4_dubai_cafe: [90, 64], ch4_dubai_dunes: [9, 81], ch4_dubai_inn: [18, 28],
  ch5_dubai_sheikh: [18, 32], ch5_dubai_taiyo: [33, 37], ch5_dubai_guest: [7, 61],
};
function pinPosition(pin, region, id, category) {
  let position = PIN_POSITIONS[id];
  if (id === "station" && region === "home") position = [12, 35];
  if (id === "ch4_dubai_camel") position = category === "game" ? [89, 82] : [73, 38];
  if (id === "ch5_dubai_noor_desk" || (id === "ch4_dubai_tour_desk" && state?.chapter === 5)) position = [31, 69];
  const [x, y] = position || [pin.x ?? (parseFloat(pin.style?.left) || 0), pin.y ?? (parseFloat(pin.style?.top) || 0)];
  return { x, y };
}

/** ピンを置く位置（表示する絵の割合）。正方形の絵ならその座標、16:9 なら地域ごとの配置（map-places.js）か従来の位置。 */
function spotPosition(pin, region, square, stationLayout) {
  const id = pin.activate ? pin.id : pin.dataset.spot;
  const category = pin.activate ? pin.category : pin.dataset.destinationType;
  const position = (stationLayout && osuStationPinPosition(id, category))
    || (square ? squarePinPosition(region, id, category) : regionPinPosition(region, id));
  return position ? { x: position[0], y: position[1] } : pinPosition(pin, region, id, category);
}

/**
 * ピンの看板の絵（VPN10: 元の横画面の地図と同じく、店のロゴ・施設の絵を地図の中に小さく出す）。
 * 本編のピンの絵（core/store-logos.js の店のロゴ・daily/facility-icons.js の施設の絵）を、ステージ上の見た目の大きさと一緒に読む。
 */
function readArt(pin) {
  const node = pin.activate ? pin.artwork : pin.querySelector(".ico > .store-logo, .ico > .facility-icon");
  if (!node) return null;
  return {
    node, direct: !!pin.activate, kind: node.classList.contains("store-logo") ? "logo" : "facility",
    dark: node.classList.contains("on-dark"),
    ...(pin.activate ? { w: Math.round(parseFloat(node.style.width)), h: Math.round(parseFloat(node.style.height)) } : sourceSize(node)), // 選択時の拡大アニメーションを含まない原寸
  };
}

function readPins(source, square, region, stationLayout) {
  return source.map((pin) => {
    if (pin.activate) return {
      ...pin, art: readArt(pin), area: spotDef(pin.id)?.area || "", ...spotPosition(pin, region, square, stationLayout),
    };
    const name = textOf(pin.querySelector(".sub-label"));
    const def = spotDef(pin.dataset.spot);
    const badge = pin.querySelector(".evt-badge");
    // 在店データの owner はその場所の常駐人物。店のピンに限って未対面の店側の呼称を使う。
    const shop = pin.matches(".pin-rival, .pin-store, .pin-baito, .pin-shop") && pin.dataset.spot !== "ch4_dubai_naru";
    const peopleRow = pin.querySelector(".pin-people");
    const people = Array.from(peopleRow?.querySelectorAll(".pin-person") || [], (person) => {
      const name = person.getAttribute("alt") || person.getAttribute("aria-label") || "";
      const role = person.dataset.personRole;
      return {
        id: person.dataset.personId || null,
        src: person.localName === "img" ? person.currentSrc || person.src : "",
        name: shop && role === "owner" && name === "見知らぬ客" ? "？？？" : name,
        role,
      };
    });
    const speech = pin.getAttribute("aria-label") || name;
    return {
      art: readArt(pin),
      lesson: textOf(pin.querySelector(".lesson-badge")),
      id: pin.dataset.spot || "", challenge: pin.challenge, duelOff: pin.duelOff,
      name,
      status: textOf(pin.querySelector(".pin-status")),
      badge: badge ? textOf(badge) : "",
      off: pin.classList.contains("off") || pin.classList.contains("guided-off"),
      closed: pin.classList.contains("closed"),
      locked: pin.classList.contains("pin-locked"),
      activity: pin.dataset.activity, newActivity: pin.dataset.newActivity === "true",
      guide: pin.classList.contains("guide"),
      people,
      area: def?.area || "", ...pin.effects,
      cost: Number(pin.dataset.cost) || 0,
      category: pin.dataset.destinationType || (pin.classList.contains("pin-station") ? "travel" : "place"),
      summary: pin.dataset.summary || "",
      storeSign: pin.dataset.storeSign === "true",
      objective: pin.dataset.objective || "",
      objectiveOrder: Number(pin.dataset.objectiveOrder ?? Infinity),
      ...spotPosition(pin, region, square, stationLayout),
      speech: peopleRow ? speech.replace(peopleRow.getAttribute("aria-label"), `在店：${people.map(person => person.name).join("、")}`) : speech,
    };
  });
}

const yen = (n) => `${Number(n).toLocaleString("ja-JP")}`;

/** 大会の規則を受け取ったあと（C.STATION で登録して規則を読んだあと）か */
function rulesReadable() {
  const flags = state?.flags || {};
  return !!(flags._ch1_rules_read || flags._c_station_registered || flags._ch2_rules_read || flags._ch3_rules_read || state?.reel?.installed);
}

// 店名の行の仕事・対戦は同じ二分割の札。状態が変わるたびに本文とバッジだけを更新する。
function mapActionButton(testId, symbol, text, activate) {
  const label = el("span.vt-map-cta-label", { text });
  const tag = el("span.vt-map-cta-tag", { hidden: true });
  const button = el(`button.vt-map-cta.${testId}`, {
    type: "button", dataset: { test: testId },
    onclick: event => { event.stopPropagation(); void activate(); },
  }, [
    el("span.vt-map-cta-face", { "aria-hidden": "true" }, [
      el("span.vt-map-cta-mark", { text: symbol }),
      el("span.vt-map-cta-action", [label, el("span.vt-map-cta-arrow")]),
      tag,
    ]),
  ]);
  return { button, label, tag };
}

export function createMapScene(frame) {
  const pan = el("div.vt-map-pan");
  const mapImg = el("img.vt-map-img", { alt: "", draggable: "false" });
  const osuMotion = createOsuMapMotion(mapImg);
  const pins = el("div.vt-map-pins");
  const rain = el("div.vt-weather", { "aria-hidden": "true", hidden: true });
  pan.append(mapImg, rain, pins);
  const view = el("div.vt-map", { dataset: { test: "vt-map" } }, [pan]);
  const guide = el("div.vt-guide", { hidden: true, dataset: { test: "vt-map-guide" } });
  const unlock = el("div.vt-guide.vt-map-unlock", { hidden: true, role: "status", dataset: { test: "vt-map-unlock" } });
  const name = el("div.vt-name.place.vt-map-place", { dataset: { test: "vt-map-name" } });
  const card = el("div.vt-glass.vt-dest", { dataset: { test: "vt-dest" } });
  // VS と同じく、店を選んだ時だけ出す。決定・看板の再タップは客としての入店。
  const { button: workButton, tag: workTag } = mapActionButton("vt-work", "￥", "仕事", chooseWork);
  function renderWork(pin) {
    const { workShift, shopAction } = pin;
    const blocked = !shopAction && workShift.blocked;
    const fresh = workShift.fresh || shopAction?.fresh;
    const description = shopAction ? `店に立つ・${shopAction.label}` : `${pin.name}で店番`;
    workButton.disabled = !!blocked;
    workButton.setAttribute("aria-label", `仕事・${blocked || description}`);
    const tag = blocked ? (workShift.slots > 1 && state.slot === 1 ? "昼から" : "受付終了") : fresh ? "!" : "";
    workTag.textContent = tag;
    workTag.hidden = !tag;
    return workButton;
  }
  // いつもの入店はそのまま。私的な一服は、LIMEで条件を見てから約束する。
  const inviteButton = el("button.vt-rules-btn", { type: "button", text: "一服に誘う", hidden: true,
    dataset: { test: "vt-shop-invite" }, onclick: event => {
      event.stopPropagation();
      void current()?.invite?.();
    } });
  // 行動も時間も使わない寄り道（mukai の「てつこに会う」）。「入る」は客としての入店のまま。
  const sideButton = el("button.vt-rules-btn.vt-side-btn", { type: "button", hidden: true, dataset: { test: "vt-shop-side" }, onclick: event => {
    event.stopPropagation();
    void current()?.side?.run();
  } });
  // C.STATION の札の「大会の規則」（#4871 オーナー指示 2026-12-09）: 大会の規則は MENU から外したので、C.STATION を選んだ時にここで読み返す。
  // 登録前は出さない（規則を受け取る前に読ませない）。行動・所持金・体力は使わない
  const rulesButton = el("button.vt-rules-btn", { type: "button", text: "大会の規則", hidden: true, dataset: { test: "vt-cstation-rules" }, onclick: (event) => {
    event.stopPropagation();
    void import("../../scenes/rule-sheet.js").then((m) => m.openRuleSheet());
  } });
  // ライバルの店の札の「VS 勝負」（Issue #5161・#5239。daily/battle-trial.js）。
  // 決定（行く）はふつうに店へ入るまま。バトルはこのボタンを押した時だけで、店を選ぶたびに聞かない（2026-12-12 オーナー）。
  // 見た目だけ上下させて指の当たる場所は動かさない。店の札を払う操作の範囲からも外す。
  const { button: battleButton, label: battleSub, tag: battleNew } = mapActionButton("vt-battle", "VS", "勝負", challenge);
  battleButton.hidden = true;
  battleNew.textContent = "NEW";
  // 裏路地は入店と別。料金や定休日の影響を受けず、訪問や行動の消費も起こさない。
  const { button: alleyButton } = mapActionButton("vt-alley", "", "店の裏へ", () => {
    const map = liveMap();
    openBackAlley(() => map && map === liveMap() && current()?.id === "ch2_kumicho"
      && !listOpen && !revealSpot && !document.querySelector("#modal.show"));
  });
  alleyButton.setAttribute("aria-label", "店の裏へ（合言葉）");
  // 湯処の表で読むだけ。入浴の料金や行動、訪問回数には触れない。
  const { button: bathButton } = mapActionButton("vt-bath-notice", "", "貼り紙", () => {
    const pin = current();
    if (!liveMap() || pin?.id !== "ch2_sento" || pin.locked || listOpen || revealSpot || document.querySelector("#modal.show")) return;
    const note = `${ALLEY_LOCATION}にいる\nフードの男に耳打ちしろ`;
    const phrase = `「${BATH_GIFT.phrase}」`;
    const verticalCard = el("article.vt-bath-note", { dataset: { card: "bath-note", test: "vt-bath-note" } }, [
      el("div.vt-work-room", { "aria-hidden": "true", style: { "--room": `url("${new URL(CITY_BACKGROUNDS.sento, document.baseURI).href}")` } }),
      el("div.vt-work-slip", [note, el("strong", phrase)]),
    ]);
    SE.card();
    return modal({ title: `${pin.name}の貼り紙`, body: `${note} ${phrase}`, verticalCard,
      options: [{ label: "地図へ戻る", value: null, verticalIcon: "back", test: "bath-note-close" }] });
  });
  bathButton.setAttribute("aria-label", "貼り紙を読む");
  const actions = el("div.vt-choices.vt-map-actions", { hidden: true });
  const sheet = el("div.vt-sheet", { hidden: true, dataset: { test: "vt-map-list" } });
  const tutorial = createMapTutorial(frame, { name, card, battle: battleButton, select: (id) => select(id),
    visitable: (id, vs) => { const pin = list.find((item) => item.id === id); return !!pin && (!vs || !!pin.challenge && !!battleEntry(state, pin)?.enabled); } });

  let lastMap = null, sourcePins = [], list = [], ordered = [];
  let sel = null, overview = false, listOpen = false, cam = null, viewBox = null;
  let pinList = null, pinWidth = null, pinViews = new Map(), markedPin = null;
  let cardPin = null, cardFresh = false, sheetSig = "", actionSig = "", lastLiveSel = null;
  // 解放直後の見せ方（#5247）: 演出が終わるまで触られなければ、最後の解放スポットを自動で選んで
  // 「NEW SPOT」の札とスポット固有の一文つきのカードを出す。解放条件・フラグには一切触らない。
  let freshSpotId = null, revealSeen = [], revealTouched = false;
  const cursorGauges = new WeakMap(); // 看板ごとの、矢印の上端の高さと上の表示の下端（markCursorRoom）
  let photo = null, photoUrl = "", photoPin = null, photoCatalog = null, photoTime = null;
  let regionKey = null, getRegionSpots = null, regionDefinitions = null, band = null, stationLayout = false;
  let revealSpot = null, revealPosition = null, poppingPin = null;
  let actSel = 0; // 案内の箱のボタンのうち、十字キーの上下で選んでいるもの（決定で押す）

  // 左から右の順（右を押すと画面も右へ動く）
  const current = () => list.find((pin) => pin.id === sel) || null;

  async function chooseWork() {
    const pin = current();
    const map = liveMap();
    if (!pin?.workShift || !map || listOpen || revealSpot || document.querySelector("#modal.show")) return;
    const { workShift, shopAction } = pin;
    if (!shopAction) {
      if (!workShift.blocked) await workShift.run();
      return;
    }
    const choice = await modal({ title: `${pin.name}の仕事`, options: [
      { label: "店に立つ", sub: workShift.blocked || "", value: "shift", disabled: !!workShift.blocked,
        primary: !workShift.blocked, test: "work-shift" },
      { label: shopAction.label, sub: shopAction.sub, value: "dispatch", primary: !!workShift.blocked, test: "work-dispatch" },
      { label: "戻る", value: null, test: "work-back" },
    ] });
    if (liveMap() !== map || map.dataset.selectedSpot !== pin.id) return;
    if (choice === "shift" && !workShift.blocked) await workShift.run();
    if (choice === "dispatch") await shopAction.run();
  }

  /** 本編のピンを「選んだ」状態にする（本編の行き先の札・押した音も本編のまま）。 */
  function selectLive(id) {
    const pin = livePin(id);
    if (pin?.activate) {
      if (!pin.hidden && liveMap().dataset.selectedSpot !== id) pin.activate();
      return;
    }
    if (pin && pin.style.visibility !== "hidden" && !pin.classList.contains("sel")) pin.click();
  }

  function select(id, { keepView = false } = {}) {
    if (!id || revealSpot) return;
    if (freshSpotId && id !== freshSpotId) freshSpotId = null; // 別の場所を選んだら解放直後の見せ方は終える
    const changed = id !== sel;
    const wasOverview = overview;
    sel = id;
    if (overview && !keepView) overview = false;
    const recenter = changed || cam || wasOverview !== overview;
    cam = null;
    if (changed) {
      renderPins();
      selectLive(id);
    }
    renderSelection();
    if (recenter) camera(true, revealPosition, wasOverview === overview);
  }

  function step(by) {
    if (!ordered.length) return;
    const at = ordered.findIndex((pin) => pin.id === sel);
    const next = ordered[(at + by + ordered.length) % ordered.length];
    select(next.id, { keepView: overview });
  }

  function nearestVertical(direction) {
    const from = current();
    if (!from) return null;
    // ピンの位置は割合。地図上の距離に換算して、横ずれに追加の重みを付ける（正方形の絵でも選ぶ店は同じ）。
    const distance = pin => Math.hypot((pin.x - from.x) * mapAspect() * CROSS_AXIS_WEIGHT, pin.y - from.y);
    return list.filter(pin => (pin.y - from.y) * direction > 0).reduce((nearest, pin) =>
      !nearest || distance(pin) < distance(nearest) ? pin : nearest, null);
  }

  /** 表示する絵の縦横比（正方形の地図は読み込む前から分かる）。 */
  const mapAspect = () => band ? MAP_ASPECT * band.span / 100 : mapImg.naturalWidth / mapImg.naturalHeight || MAP_ASPECT;

  /** 全体表示は画像とピンを同じ寸法の面に置き、縦横比を保って収める（正方形の地図は箱いっぱいに広げる）。 */
  function camera(animate = true, focus = revealPosition, tracking = false, size = tracking && viewBox || { w: view.clientWidth, h: view.clientHeight }) {
    const { w, h } = size;
    if (!w || !h) return;
    // 寄った表示の建物の大きさは、16:9 の地図を縦68%に収めた時の大きさ（正方形の絵はその上下に続く）。
    // 2026-12-11 オーナー「デフォルトのマップの寄りを若干引いて」で 78% → 68%（看板も地図と同じ割合で小さくなる・VMC02）
    const focusedHeight = Math.max(w / MAP_ASPECT, h * FOCUSED_HEIGHT);
    const mw = focusedHeight * MAP_ASPECT;
    const mh = overview || band ? mw / mapAspect() : focusedHeight;
    const spot = focus || current();
    let x, y, scale = 1;
    if (overview) {
      const availableHeight = h * 0.61;
      scale = band ? Math.min(Math.max(w / mw, availableHeight / mh), w / (mw * (1 - 2 * TALL_CROP)))
        : Math.min(w / mw, availableHeight / mh);
      x = (w - mw * scale) / 2;
      y = Math.min(w * 0.19, h - availableHeight) + (availableHeight - mh * scale) / 2;
    } else if (cam && !focus) ({ x, y } = cam);
    else {
      x = w / 2 - mw * (spot?.x ?? 50) / 100;
      y = h * 0.37 - mh * (spot?.y ?? 45) / 100;
    }
    if (!overview) { x = Math.min(0, Math.max(w - mw, x)); y = Math.min(0, Math.max(h * 0.72 - mh, y)); }
    const resized = !viewBox || viewBox.mw !== mw;
    if (viewBox?.mw !== mw) pan.style.width = `${mw}px`;
    if (viewBox?.mh !== mh) pan.style.height = `${mh}px`;
    if (viewBox && viewBox.overview === overview && viewBox.x === x && viewBox.y === y && viewBox.scale === scale && viewBox.mw === mw && viewBox.mh === mh && viewBox.w === w && viewBox.h === h) return;
    viewBox = { x, y, scale, w, h, mw, mh, overview };
    if (resized) renderPins();
    pan.classList.toggle("no-anim", !animate);
    pan.classList.toggle("tracking", tracking);
    // CSS の遷移中に目標だけを書き替えると、描画中の位置から次の目標へ続く。
    pan.style.transform = `translate(${x}px, ${y}px) scale(${scale})`;
    pan.style.setProperty("--inv", String(1 / scale));
    view.classList.toggle("overview", overview);
    markUnder();
  }
  // 箱の寸法は変わった時だけ測り直す。定期の写し直し（sync）のたびに clientWidth を読むと、雨粒や目印の動き全部の計算をその場で待つことになる
  new ResizeObserver(() => {
    if (viewBox && view.clientWidth && (viewBox.w !== view.clientWidth || viewBox.h !== view.clientHeight)) camera(false);
  }).observe(view);
  mapImg.addEventListener("load", () => {
    view.classList.remove("map-loading");
    if (overview && view.isConnected) camera(false);
  });
  mapImg.addEventListener("error", () => view.classList.remove("map-loading"));

  /**
   * 地図の絵を替える（昼⇔夜・別の街）。新しい絵が読めるまで前の絵は出さずに待ち、読めたら薄く出す（VMC03）。
   * 前は新しい絵が届くまで前の時間帯・前の街の地図が残り、今の地図のピンが古い地図の上に並んでいた。
   */
  function showMapArt(src) {
    if (!src || mapImg.getAttribute("src") === src) return;
    mapImg.src = src;
    view.classList.toggle("map-loading", !(mapImg.complete && mapImg.naturalWidth));
  }

  /** 上の表示の下に入ったピンは薄くする（重なって読みにくくならないように）。 */
  function markUnder() {
    if (!viewBox) return;
    for (const pin of list) {
      markPinUnder(pinViews.get(pin.id));
    }
  }

  function markPinUnder(node) {
    if (!viewBox || !node) return;
    const { y, mh, scale, w } = viewBox;
    const py = y + mh * scale * parseFloat(node.style.top) / 100;
    node.classList.toggle("under", node.dataset.spot !== (revealSpot || sel) && py < w * 0.2);
    markCursorRoom(node, py);
  }

  /**
   * 選んでいる看板の上で弾む矢印（VMC01）が、上の表示（章・日付・お金の帯）に隠れる時は、看板の下から上向きに指す（地図の上端の店）。
   * 動いている途中の見た目ではなく、行き着く先の位置（viewBox）と、変形を含まない寸法から測る。
   */
  function markCursorRoom(node, py) {
    const arrow = node.querySelector(".vt-pin-arrow");
    if (!arrow) return;
    let below = false;
    if (node.getAttribute("aria-current") === "true") {
      // 寸法は看板と表示の大きさが同じ間は変わらないので、測るのは選んだ時と寄る・全体を替えた時だけ（指で地図をずらす間は測らない）
      const key = `${viewBox.overview}|${viewBox.w}x${viewBox.h}`;
      let gauge = cursorGauges.get(node);
      if (gauge?.key !== key) {
        node.classList.remove("cursor-below"); // 上に出した時の位置を測る
        const body = arrow.closest(".vt-pin-body"), height = body.offsetHeight;
        // look-vertical.css の倍率: 選んでいる施設の絵の拡大（寄り 1.22・全体 1.1）と、全体表示の看板の縮小（0.62）
        const grow = body.querySelector(":scope > .vt-pin-sign.facility") ? (viewBox.overview ? 1.1 : 1.22) : 1;
        const shrink = viewBox.overview ? 0.62 : 1;
        // 矢印の上端（弾んで上がった分 0.2 も含む）を、看板の根もと（ピンの点）からの高さにする
        const lift = arrow.parentElement.offsetTop + arrow.offsetTop - arrow.offsetHeight * 0.2;
        const top = node.classList.contains("has-art") ? 0.08 * height + (lift - height) * grow : lift - height / 2;
        const hud = frame.hud.getBoundingClientRect(), box = view.getBoundingClientRect();
        gauge = { key, top: top * shrink, limit: hud.height > 0 ? hud.bottom - box.top : -Infinity };
        if (hud.height > 0 && height > 0) cursorGauges.set(node, gauge); // 上の表示がまだ出ていない時は、次に動いた時に測り直す
      }
      // 橙須の Dr.fookah のすぐ上には観覧車の乗り場がある。選択矢印は店の下に出す。
      below = py + gauge.top < gauge.limit || (node.dataset.spot === "shop" && osuMotion.hasWheel());
    }
    if (node.classList.contains("cursor-below") !== below) node.classList.toggle("cursor-below", below);
  }

  function face(person, className = "span.vt-ava") {
    return el(className, [person.src
      ? el("img", { src: person.src, alt: "" }) : el("i", { text: "？" })]);
  }

  function placeThumbnail(pin) {
    if (pin.art?.kind !== "facility") return el("span.vt-ava", { html: icon(DESTINATION_LABELS[pin.category][0]) });
    const size = 48;
    const art = facilityIconLayout(pin.art.node.dataset.facility, size);
    const em = pixels => `${pixels / size}em`;
    return el("span.vt-facility-thumb", [el("span", { style: {
      width: em(art.width), height: em(art.height), backgroundImage: `url("${art.src}")`,
      backgroundSize: `${em(art.sheetWidth)} ${em(art.sheetHeight)}`, backgroundPosition: `${em(art.left)} ${em(art.top)}`,
    } })]);
  }

  // 行き先カードと一覧では、先頭の顔にもう1人の顔と人数を重ねる。
  function avatars(pin) {
    const [primary, guest] = pin.people;
    return el("span.vt-avatars", { "aria-hidden": "true" }, [
      primary ? face(primary) : placeThumbnail(pin),
      guest ? face(guest, "span.vt-ava.guest") : null,
      guest ? el("span.vt-guest-count", { text: `+${pin.people.length - 1}` }) : null,
    ]);
  }

  function facilityArt(art, scale, frameWidth, frameHeight) {
    const copy = art.direct ? art.node : art.node.cloneNode(true);
    let { w, h } = art;
    if (frameWidth) {
      const { width, height } = copy.querySelector(".facility-icon-crop").style;
      w = parseFloat(width);
      h = parseFloat(height);
      Object.assign(copy.style, { width, height });
      copy.classList.remove("sticker");
      scale = Math.min(frameWidth / w, frameHeight / h);
    }
    Object.assign(copy.style, { position: "absolute", left: "0", top: "0", transformOrigin: "0 0", transform: `scale(${scale})` });
    return el("span.vt-pin-art", { style: { width: `${(w * scale).toFixed(1)}px`, height: `${(h * scale).toFixed(1)}px` } }, [copy]);
  }

  // 店とゲームの会場は同じ看板に、採用済みのロゴや施設の絵を収める。
  function signOf(pin, mapK) {
    if (pin.storeSign) {
      const size = pin.finale ? 1.28 : 1; // 章の最後の勝負の場所は、ひと回り大きい看板で立てる
      const width = 116 * mapK * size, height = 76 * mapK * size;
      const inset = 4 * mapK;
      const artWidth = width - 2 * inset, artHeight = height - 2 * inset;
      let art;
      if (pin.art?.kind === "logo") {
        const { node, direct } = pin.art;
        if (direct) node.fitMapLogo(artWidth, artHeight);
        art = el("span.vt-pin-art", [direct ? node : storeLogo(node.dataset.storeLogo, { width: artWidth, height: artHeight, mapPin: true })]);
      } else {
        art = pin.art ? facilityArt(pin.art, mapK, artWidth, artHeight) : el("span.vt-pin-art", { html: icon(DESTINATION_LABELS[pin.category][0]) });
      }
      return el(`span.vt-pin-sign.logo${pin.art?.dark ? ".dark" : ""}`, {
        "aria-hidden": "true", style: { width: `${width}px`, height: `${height}px` },
      }, [art]);
    }
    if (pin.art) return el("span.vt-pin-sign.facility", { "aria-hidden": "true" }, [facilityArt(pin.art, mapK)]);
    const [symbol, label] = DESTINATION_LABELS[pin.category];
    return el("span.vt-pin-dot", { html: icon(symbol), title: label, "aria-hidden": "true" });
  }

  // 全体表示では選択中の札が手前に出る。ボタンの端では elementsFromPoint の候補も
  // 直前の拡大で変わるので、重なった部分は画面上の寸法と CSS の角丸で判定する。
  function overlappingPinAt(x, y) {
    const hits = [];
    for (const hit of pins.querySelectorAll(".vt-pin-hit")) {
      const rect = hit.getBoundingClientRect();
      if (x >= rect.left && x < rect.right && y >= rect.top && y < rect.bottom) hits.push({ hit, rect });
    }
    if (hits.length < 2) return null;
    const stack = document.elementsFromPoint(x, y);
    let nearest = null, best = Infinity;
    for (const { hit, rect } of hits) {
      const style = getComputedStyle(hit);
      if (style.pointerEvents === "none") continue;
      const dx = Math.abs(x - rect.left - rect.width / 2);
      const dy = Math.abs(y - rect.top - rect.height / 2);
      // ブラウザが拾い損ねた端だけ補う。円形の点と角丸の隅はブラウザの判定を保つ。
      if (!stack.includes(hit)) {
        const radius = style.borderTopLeftRadius;
        if (radius.endsWith("%")) continue;
        const r = parseFloat(radius) * rect.width / parseFloat(style.width);
        if (dx > rect.width / 2 - r && dy > rect.height / 2 - r) continue;
      }
      // 中心までの距離が同じ時も、前後順に依存しないよう ID で決める。
      const id = hit.closest(".vt-pin").dataset.spot;
      const distance = Math.hypot(dx, dy);
      if (distance < best || (distance === best && id < nearest)) {
        nearest = id;
        best = distance;
      }
    }
    return nearest;
  }

  // click では座標が丸められるため、押した時の小数座標で判定し、選択は click で確定する。
  let press = null;
  pins.addEventListener("pointerdown", event => {
    press = null;
    if (!overview || !event.isPrimary || !event.target.closest(".vt-pin-hit")) return;
    const { clientX: x, clientY: y } = event;
    const id = overlappingPinAt(x, y);
    if (id) press = { id, x, y };
  });
  pins.addEventListener("pointercancel", () => { press = null; });
  pins.addEventListener("click", event => {
    const hit = event.target.closest(".vt-pin-hit");
    // 押し込みで指の下の札が入れ替わると、同じ点でも click は共通の親に届く。
    // 親へのクリックは丸め誤差の範囲だけ拾い、ドラッグやキー操作には引き継がない。
    const tapped = overview && press && event.detail > 0 && (hit ||
      (Math.abs(event.clientX - press.x) <= 1 && Math.abs(event.clientY - press.y) <= 1));
    const id = tapped ? press.id : hit?.closest(".vt-pin").dataset.spot;
    press = null;
    if (!id) return;
    event.stopPropagation();
    if (!overview && id === sel) go();
    else select(id);
  });

  function renderPins() {
    const mapK = (viewBox?.mw || 0) / 1280 || 0.7;
    const highlight = revealSpot ? null : sel;
    if (pinList === list && pinWidth === mapK) {
      if (markedPin !== highlight) {
        const previous = pinViews.get(markedPin), next = pinViews.get(highlight);
        previous?.setAttribute("aria-current", "false");
        next?.setAttribute("aria-current", "true");
        markPinUnder(previous);
        markPinUnder(next);
        markedPin = highlight;
      }
      return;
    }
    pinList = list;
    pinWidth = mapK;
    markedPin = highlight;
    pins.replaceChildren(...list.map((pin) => {
      const owner = pin.people.find(person => person.role === "owner");
      const guestCount = pin.people.filter(person => person.role === "guest").length;
      const people = owner || guestCount ? el("span.vt-avatars.vt-pin-faces", [
        owner ? face(owner) : null,
        guestCount ? el("span.vt-guest-count", { text: `+${guestCount}` }) : null,
      ]) : null;
      const badge = pin.closed ? el("em.vt-pin-badge.off", { text: "休" })
        : pin.badge ? el(`em.vt-pin-badge${pin.badge === "!" ? ".event" : ""}`, { text: pin.badge }) : null;
      const hit = el("button.vt-pin-hit", { type: "button", "aria-label": pin.speech, dataset: { test: `vt-pin-${pin.id}` } });
      return el(`div.vt-pin${pin.off ? ".off" : ""}${pin.closed ? ".closed" : ""}${pin.guide ? ".guide" : ""}${pin.art || pin.storeSign ? ".has-art" : ""}${pin.newActivity ? ".new-activity" : ""}${pin.finale ? ".finale" : ""}`, {
        style: { left: `${pin.x}%`, top: `${pin.y}%` }, dataset: { spot: pin.id }, "aria-current": String(pin.id === highlight),
      }, [
        el("i.vt-pin-ring"),
        el("span.vt-pin-body", [
          // 選んでいる行き先の目印（VMC01）: 看板の四隅の角と、上で弾む下向きの矢印。選んでいる時だけ CSS で出す
          el("i.vt-pin-cursor", { "aria-hidden": "true" }, [el("i.vt-pin-arrow")]),
          signOf(pin, mapK),
          people || badge ? el("span.vt-pin-status", { "aria-hidden": "true" }, [people, badge]) : null,
          pin.lesson ? el("em.vt-pin-lesson", { text: pin.lesson }) : null,
          pin.storeSign ? hit : null,
        ]),
        pin.storeSign ? null : hit,
      ]);
    }));
    pinViews = new Map([...pins.children].map(node => [node.dataset.spot, node]));
    markUnder();
  }

  // 初回加算の有無は周回単位。直近の回数がゼロに戻っても再表示しない。
  // 通いすぎで経験値が減ることは、4回目からの訪問前の確認（VXP01・calendar.js）だけで知らせる。
  function firstVisitTag(pin) {
    const visit = pin.growth;
    if (!visit || pin.guide || pin.activity) return null;
    return !visit.count && visit.first && !pin.off && !pin.closed
      ? el("span.vt-visit-first", { text: visit.first === "初回ボーナス" ? "今回は成長↑" : visit.first.replace("ボーナス", "で成長↑"), dataset: { test: "vt-visit-first" } }) : null;
  }

  /** 名前のおおよその横幅（全角の字数。英数字は狭く数える） */
  const nameWidth = (text) => [...text].reduce((width, ch) => width + (ch.codePointAt(0) > 0xff ? 1.025 : .68), 0);

  function renderCard() {
    const pin = current();
    const fresh = !!pin && pin.id === freshSpotId;
    if (cardPin === pin && cardFresh === fresh) return;
    cardPin = pin;
    cardFresh = fresh;
    renderBattle(pin);
    if (!pin) { name.replaceChildren(); card.replaceChildren(); card.classList.remove("vt-dest-fresh"); return; }
    const [primary, ...guests] = pin.people;
    const who = pin.finale?.rival || primary?.name || pin.area || pin.name;
    // 解放直後の紹介（#5247）を読み終えたら、普段は施設の効果を短く見せる。
    const summary = (fresh && spotDef(pin.id)?.desc) || facilitySummary(pin) || pin.summary || pin.shopAction?.sub;
    const [categoryIcon, categoryLabel] = DESTINATION_LABELS[pin.category];
    const type = el("span.vt-dest-type", { html: icon(categoryIcon) }, [categoryLabel]);
    name.dataset.category = pin.category;
    for (const node of [name, card]) node.toggleAttribute("data-finale", !!pin.finale);
    const buttons = [];
    if (!battleButton.hidden) buttons.push(battleButton);
    if (pin.workShift) buttons.push(renderWork(pin));
    if (pin.id === "ch2_kumicho" && !pin.locked) buttons.push(alleyButton);
    if (pin.id === "ch2_sento" && !pin.locked) buttons.push(bathButton);
    // 長い店名だけ詰める。追加ボタンの幅や右側の文字を縮めない。
    const title = el("b", { text: pin.name, style: { "--map-name-em": String(Math.max(1, nameWidth(pin.name))) } });
    name.replaceChildren(
      ...(buttons.length ? [el("span.vt-map-action-row", [title, type, ...buttons])] : [title, type]),
      ...(fresh ? [el("span.vt-dest-new", { text: "NEW SPOT", dataset: { test: "vt-map-unlock-new" } })] : []),
      ...(pin.finale || pin.objective ? [el("small.vt-map-objective", { text: pin.finale?.label || pin.objective })] : []),
    );
    card.classList.toggle("vt-dest-fresh", fresh);
    // tonari の客席では料金を取らない。入店後に有料の別行動を選ぶ場合はそちらで表示する。
    const price = pin.cost > 0 || (pin.id === "tonari" && !pin.locked)
      ? el("span.vt-perk.price", [pin.cost > 0 ? el("small", "料金") : null, el("b", { text: yen(pin.cost) }), el("small", { text: "円" })]) : null;
    // 章の最後の勝負の場所（博士の研究所）: 左に紋章、真ん中に相手の名前、右に期限まであと何日か
    const limit = pin.finale?.left > 0
      ? el("span.vt-finale-limit", { dataset: { test: "vt-finale-limit" } }, [el("small", { text: "期限まで" }), el("b", { text: pin.finale.left }), el("small", { text: "日" })]) : null;
    card.replaceChildren(
      ...(photo ? [photo] : []),
      el(`div.vt-who${pin.activity ? ".with-preview" : ""}`, [
        pin.finale ? el("span.vt-finale-crest", [storeLogo(pin.id, { width: 70, height: 44, mapPin: true })])
          : primary || !pin.activity ? avatars(pin) : null,
        el("span.vt-person-name", [
          !summary || primary || pin.finale ? el("b", { text: who, style: { "--name-length": String(Math.max(1, pin.finale ? nameWidth(who) : [...who].length)) } }) : null,
          summary ? el("span.vt-dest-summary", { text: summary }) : null,
          firstVisitTag(pin),
        ]),
        guests.length ? el("span.sr-only", { text: `ほか在店：${guests.map((person) => person.name).join("、")}` }) : null,
        pin.activity ? playPreview(pin.activity) : null,
      ]),
      ...(price ? [price] : []), ...(limit ? [limit] : []),
      rulesButton, sideButton, inviteButton,
    );
    inviteButton.hidden = !pin.invite;
    sideButton.hidden = !pin.side;
    sideButton.textContent = pin.side?.text || "";
    sideButton.setAttribute("aria-label", pin.side?.label || "");
    rulesButton.hidden = !(pin.id === "c_station" && !pin.locked && rulesReadable());
  }

  /** 店名・業種の行の右端に置く VS。解禁前は出さない。押せない日は理由を一言。解禁して一度も押していなければ NEW。 */
  function renderBattle(pin) {
    const entry = pin?.challenge && battleEntry(state, pin);
    battleButton.hidden = !entry;
    if (!entry) return;
    battleButton.disabled = !entry.enabled;
    battleButton.dataset.rival = entry.charId;
    battleNew.hidden = !(entry.fresh && entry.enabled);
    const guest = BATTLE_SHOPS[pin.id] && entry.charId !== BATTLE_SHOPS[pin.id];
    battleSub.textContent = entry.enabled ? (guest ? "来客" : "勝負") : entry.reason;
    battleButton.setAttribute("aria-label", entry.enabled ? `VS　${entry.name || "店の主"}と勝負` : `VS　勝負（${entry.reason}）`);
  }

  // 確定した相手とだけ対戦する。本体は daily/rival-battle.js（VS演出→実制作→勝敗）。
  // 日・体力・お金は変えない。勝敗と記録は本体側が扱う。
  let startingDuel = false;
  async function challenge() {
    const pin = current();
    const entry = battleEntry(state, pin);
    const map = liveMap();
    if (!map || !pin?.challenge || !entry?.enabled || revealSpot || listOpen || startingDuel) return;
    SE.select?.();
    markBattleSeen(entry.charId);
    battleNew.hidden = true;
    startingDuel = true;
    try {
      const { duelCard } = await import("./duel-card.js");
      if (liveMap() !== map || current()?.id !== pin.id || listOpen || document.querySelector("#modal.show")) return;
      const go = await modal({
        ...duelCard(entry, state.chapter),
        options: [
          { label: "勝負する", value: true, primary: true, test: "battle-go" },
          { label: "戻る", value: false, test: "battle-cancel" },
        ],
      });
      if (go && liveMap() === map && current()?.id === pin.id) pin.challenge(entry.charId);
    } finally {
      startingDuel = false;
    }
  }

  function renderPhoto() {
    const time = timeOfDay();
    const catalog = regionDefinitions || spotsModule;
    if (photoPin === cardPin && photoCatalog === catalog && photoTime === time) return;
    photoPin = cardPin;
    photoCatalog = catalog;
    photoTime = time;
    const def = cardPin && (regionDefinitions?.find((entry) => entry.id === sel) || spotDef(sel));
    const ref = def?.preview || spotsModule?.SPOT_PREVIEW[sel] || def?.bg || spotsModule?.VISIT_BG[def?.charId];
    const url = cardPin && !cardPin.locked ? def?.previewUrl || bgUrl(ref, time) || "" : "";
    if (photoUrl === url) return;
    photoUrl = url;
    photo?.remove();
    photo = null;
    if (!url) return;
    const image = el("img.vt-dest-photo", { alt: "", decoding: "async", fetchpriority: "low", draggable: "false" });
    image.addEventListener("load", () => image.classList.add("ready"), { once: true });
    image.src = url;
    card.prepend(image);
    photo = image;
  }

  const priority = pin => pin.off || pin.closed ? Infinity : pin.objectiveOrder;
  const byObjective = (a, b) => Math.sign(priority(a) - priority(b)) || 0;
  const guidedDestination = () => list.find(pin => pin.guide)
    || list.filter(pin => pin.objective && !pin.off && !pin.closed).sort(byObjective)[0];

  function renderSheet() {
    if (workButton.inert !== listOpen) workButton.inert = listOpen;
    if (card.inert !== listOpen) card.inert = listOpen;
    if (alleyButton.inert !== listOpen) alleyButton.inert = listOpen;
    if (bathButton.inert !== listOpen) bathButton.inert = listOpen;
    if (battleButton.inert !== listOpen) battleButton.inert = listOpen;
    setFlag(sheet, "hidden", !listOpen);
    if (!listOpen) return;
    const rows = [...ordered].sort(byObjective);
    const sig = JSON.stringify([rows.map((pin) => [pin.id, pin.name, pin.badge, pin.cost, pin.status, pin.off, pin.people, pin.objective]), sel]);
    if (sig === sheetSig) return;
    sheetSig = sig;
    sheet.replaceChildren(
      el("header", { html: `${icon("list")}<span>行き先</span>` }, [el("button", { type: "button", text: "閉じる", onclick: (event) => { event.stopPropagation(); listOpen = false; renderSelection(); } })]),
      el("div.vt-rows", rows.map((pin) => el(`button.vt-row${pin.off || pin.closed ? ".closed" : ""}`, {
        type: "button", "aria-current": String(pin.id === sel), dataset: { test: `vt-row-${pin.id}` },
        onclick: (event) => { event.stopPropagation(); listOpen = false; select(pin.id); },
      }, [
        avatars(pin),
        el("span.vt-row-main", [el("b", { text: pin.name }), el("small", { text: pin.objective || pin.people.map((p) => p.name).join("・") || pin.area })]),
        el("span.vt-row-side", { html: `${pin.badge ? `<em>${escapeHtml(pin.badge)}</em>` : ""}${pin.off || pin.closed ? `<small class="stop">${escapeHtml(pin.status || "×")}</small>` : pin.cost ? `<small>${yen(pin.cost)}</small>` : ""}` }),
      ]))),
    );
    if (!rows[0]?.objective || rows[0].off || rows[0].closed)
      sheet.querySelector('.vt-row[aria-current="true"]')?.scrollIntoView?.({ block: "nearest" });
  }

  /** 駅の行き先・運賃の確認・配達メモ。検査用の元の地図だけは、案内のボタンから読む。 */
  function mapActions() {
    const map = liveMap(), panel = mapPanel(map);
    if (panel) return { choices: panel.actions };
    const buttons = [...(map?.querySelectorAll(".map-info button") || [])].filter(shown);
    const single = buttons.length === 1 && buttons[0].matches(".mi-go") && map?.querySelector(".map-pins > .spot-pin.sel");
    return single ? { choices: [], go: buttons[0] } : {
      choices: buttons.map(button => ({ label: textOf(button), disabled: button.disabled, run: () => button.click() })),
    };
  }
  function renderActions(choices) {
    const sig = choices.map((choice) => `${choice.label}|${!!choice.disabled}`).join("\n");
    if (sig === actionSig) return;
    actionSig = sig;
    actions.hidden = !choices.length;
    actSel = Math.max(0, choices.findIndex((choice) => !choice.disabled)); // 新しく出たら、押せるいちばん上を選んでおく（決定を押すだけで進める）
    actions.replaceChildren(...choices.map((choice, index) => el("button.vt-choice", {
      type: "button", disabled: choice.disabled, style: { "--i": String(index) }, dataset: { test: `vt-map-action-${index}` },
      onclick: (event) => {
        event.stopPropagation();
        if (!event.currentTarget.isConnected) return;
        actSel = index; markActions(); pressAction(index);
      },
    }, [el("i"), el("span", [el("b", { text: choice.label })])])));
    markActions();
  }
  const actionsOpen = () => !actions.hidden && actions.childElementCount > 0;
  function markActions() {
    [...actions.children].forEach((node, index) => node.setAttribute("aria-current", String(index === actSel)));
  }
  function pressAction(index) {
    const choice = mapActions().choices[index];
    if (!choice || choice.disabled) return;
    choice.run();
    if (mapPanel(liveMap())) renderSelection();
  }

  function canGo(single) {
    const pin = current();
    return !!pin && !pin.off && !pin.locked && !single?.disabled;
  }

  function go() {
    const pin = current();
    const single = mapActions().go;
    if (revealSpot || !pin || !canGo(single)) return;
    const live = livePin(pin.id);
    if (!live) return;
    selectLive(pin.id);
    // 店へ寄る動き（試作の enterShop）。本編の場面転換が始まると、外枠は覆いの写しへ移る
    if (viewBox) {
      const s = 1.7, { w, h, mw, mh } = viewBox;
      pan.style.transform = `translate(${w / 2 - mw * s * pin.x / 100}px, ${h * 0.4 - mh * s * pin.y / 100}px) scale(${s})`;
    }
    frame.root.classList.add("vt-leaving");
    setTimeout(() => frame.root.classList.remove("vt-leaving"), 900);
    if (single) single.click();
    else if (live.activate) {
      live.activate();
      if (pin.id === "station") renderSelection();
    } else live.click();
  }

  let hud = null;
  function renderChips() {
    const lime = hud?.lime || shown(document.querySelector("#hud .hud-lime"));
    const menu = hud?.menu || shown(document.querySelector("#hud .hud-menu"));
    frame.setChips([
      lime ? { id: "lime", icon: "chat", label: "LIME", badge: hud?.unread || "", name: hud?.unread ? `LIME（未読${hud.unread}件）` : "LIME" } : null,
      menu ? menuChip(hud) : null,
      // 「一覧」の札はやめ、その場所にセーブ（#4716 OPF01・2026-12-04 オーナー「一覧はボツにしていいのでその代わりに」）。行き先の一覧は十字キーの下で開く
      { id: "save", icon: "save", label: "セーブ", name: "セーブ・ロード" },
      { id: "wide", icon: overview ? "near" : "wide", label: overview ? "寄る" : "全体", name: overview ? "寄る" : "全体を見る" },
    ].filter(Boolean).map(item => ({ ...item, disabled: !!revealSpot })), "wide");
  }

  function renderSelection() {
    // 全体表示では下端の看板に日常のヒントが重なる。指定の行き先への誘導は残す。
    setFlag(guide, "hidden", !guide.textContent || (overview && !list.some(pin => pin.guide)));
    renderCard();
    renderPhoto();
    renderSheet();
    renderChips();
    const { choices, go: single } = mapActions();
    renderActions(choices);
    if (revealSpot) { frame.setPad(); return; }
    const choosing = actionsOpen() && !overview;
    const pin = current();
    const down = nearestVertical(1);
    const rest = pin?.id === "rest";
    const returning = pin?.id === "station" && pin.name === "駅へ戻る";
    frame.setPad(listOpen
      ? { dirs: ["up", "down"], a: { text: "選ぶ", label: "選ぶ" } }
      : choosing
      ? { dirs: ["up", "down", "left", "right"], a: { text: "決定", label: "決定" } } // 駅の行き先などを上下で選ぶ（左右は隣の店へ）
      : {
        dirs: nearestVertical(-1) ? ["up", "down", "left", "right"] : ["down", "left", "right"],
        marks: down ? {} : { down: ["list", "一覧"] },
        a: overview ? { text: "拡大", label: "地図を拡大" }
          : (pin?.workShift || (pin?.challenge && pin.id.startsWith("ch3_tokyo_"))) && canGo(single)
            ? { text: "入る", label: `${pin.name}に客として入る` }
          : pin && canGo(single) ? { text: rest ? "休む" : returning ? "戻る" : "行く", label: rest ? "家で休む" : returning ? pin.name : `${pin.name}へ行く` }
          : { text: "行けない", label: pin?.status || "いまは行けない", disabled: true },
      });
  }

  function sync() {
    const map = liveMap();
    if (!map) { osuMotion.stop(); return; }
    // 通知は本物のボタンごと縦の舞台へ移す。開く相手・表示期限は受信側が管理する。
    for (const notice of document.querySelectorAll("#toasts > .lime-push")) frame.root.append(notice);
    const region = map.dataset.region || "home";
    const key = `${state?.chapter}:${region}`;
    if (regionKey !== key) {
      regionKey = key;
      view.dataset.region = region;
      getRegionSpots = regionDefinitions = null;
      regionSpots(state?.chapter, region).then((resolve) => {
        if (regionKey !== key || !view.isConnected) return;
        getRegionSpots = resolve;
        regionDefinitions = resolve?.() || null;
        renderPhoto();
      }).catch(() => {});
    }
    const panel = mapPanel(map);
    if (map !== lastMap) {
      const previous = mapPanel(lastMap);
      if (previous) previous.refresh = null;
      if (panel) panel.refresh = sync;
      lastMap = map; sel = lastLiveSel = null; freshSpotId = null; revealSeen = []; revealTouched = false;
    }
    // 地図の絵（昼夜・地域で替わる）。縦画面用の正方形の絵があり、出るピンがすべてその座標を持てば替える。
    // 絵の名前は本編の地図が出すはずの絵（data-backdrop）から読む。本編の背景の層は、遅い回線で絵が間に合わないと
    // 空のまま地図が開くので、それを待たずにこちらで読み込む（VMC03）
    const bg = panel ? null : liveBackground();
    const url = panel ? panel.ambient : bg ? cssUrl(getComputedStyle(bg).backgroundImage) : "";
    const art = map.dataset.backdrop || url;
    const destinations = mapDestinations(map);
    const allPins = destinations ? [...destinations.values()] : Array.from(map.querySelector(".map-pins")?.children || []);
    // 橙須はピンの準備中も正方形。未登録のピンだけ spotPosition の既定位置に任せる。
    const tall = region === "home" || squareCovers(allPins, region) ? tallMap(art) : "";
    const station = isOsuStationMapUrl(tall);
    if ((tall ? TALL_BAND : null) !== band || station !== stationLayout) {
      stationLayout = station;
      band = tall ? TALL_BAND : null;
      sourcePins = [];
    }
    showMapArt(tall || art);
    osuMotion.sync(tall || art);
    frame.setAmbient(url);
    const source = allPins.filter(pin => destinations ? !pin.hidden : pin.style.visibility !== "hidden");
    // 選択のクラスが変わるだけなら、看板の採寸や複製は繰り返さない。
    if (source.length !== sourcePins.length || source.some((pin, index) => pin !== sourcePins[index])) {
      sourcePins = source;
      list = readPins(source, !!band, region, stationLayout);
      ordered = [...list].sort((a, b) => a.x - b.x || a.y - b.y);
      if (getRegionSpots) regionDefinitions = getRegionSpots();
    }
    const nextReveal = map.dataset.revealSpot || null;
    const liveReveal = nextReveal && livePin(nextReveal, map);
    if (revealSpot !== nextReveal) {
      revealSpot = nextReveal;
      cam = null;
      if (revealSpot) { listOpen = false; overview = false; }
    }
    // 解放演出の見届け（#5247）: 出てきた順に控え、全部終わった時にプレイヤーが触っていなければ
    // 最後の解放スポットを自動で選ぶ（写真と一文のカード＋「行く」の導線がそのまま出る）。
    if (revealSpot) { if (!revealSeen.includes(revealSpot)) revealSeen.push(revealSpot); }
    else if (revealSeen.length) {
      const last = revealSeen[revealSeen.length - 1];
      revealSeen = [];
      const touched = revealTouched;
      revealTouched = false;
      if (!touched && view.isConnected && list.some((pin) => pin.id === last)) {
        // 強制目的地（配達・案内のピン）がある時は、演出が終わったら案内先へ戻す（#5645）。
        // 案内先そのものが最後の解放スポットの時だけ、従来どおり NEW SPOT の見せ方にする。
        const guided = guidedDestination();
        if (guided && guided.id !== last) select(guided.id);
        else {
          freshSpotId = last;
          select(last);
        }
      }
    }
    // 出てくるピンへ寄る位置は、そのピンを描く位置と同じ（地域ごとの配置・正方形の座標）
    revealPosition = liveReveal ? spotPosition(liveReveal, region, !!band, stationLayout) : null;
    view.classList.toggle("revealing", !!revealSpot);
    frame.telop.classList.toggle("map-revealing", !!revealSpot);
    const unlockText = panel ? panel.unlock : textOf(map.querySelector(".map-unlock-notice"));
    setFlag(unlock, "hidden", !unlockText);
    if (unlock.textContent !== unlockText) unlock.textContent = unlockText;
    // 本編で選ばれているピン（本編側で選び直された時も追いかける）
    const liveSel = (destinations ? map.dataset.selectedSpot : map.querySelector(".map-pins > .spot-pin.sel")?.dataset.spot) || null;
    if (liveSel && liveSel !== lastLiveSel) { sel = liveSel; cam = null; }
    lastLiveSel = liveSel;
    if (!revealSpot && !list.some((pin) => pin.id === sel)) {
      // 寄り道の看板は選びに行った時だけ寄る。案内先・本筋・話せる人の順に地図を開く。
      const open = list.filter(pin => !pin.off && !pin.activity);
      sel = liveSel || guidedDestination()?.id
        || open.find(pin => pin.badge)?.id || open.find(pin => pin.people.length)?.id
        || open.find(pin => pin.badge)?.id || ordered.find(pin => !pin.off && !pin.activity)?.id || list[0]?.id || null;
      if (sel) selectLive(sel);
      cam = null;
    }
    // 天気は地図側で確定済み。看板と操作の下に置き、行き先を選び直しても雨を再始動しない。
    const scene = map.dataset.rain === "true" && region !== "dubai" ? rainScene(tall || art, "map") : null;
    const rainy = scene?.mode === "outdoor";
    const sky = rainy ? weatherSkyTone(art, map.dataset.night === "true" ? "night" : "") : "none";
    if (rain.dataset.sky !== sky) {
      view.classList.toggle("rain", rainy);
      renderWeatherLayer(rain, rainy ? scene : null, { sky, view: "map", night: map.dataset.night === "true", el });
    }
    // 案内（チュートリアルの一言）
    const guideText = panel ? panel.guide : textOf(map.querySelector(".map-guide span")) || textOf(map.querySelector(".map-guide"));
    if (guide.textContent !== guideText) guide.textContent = guideText;
    hud = panel?.hud ?? readHud();
    if (!viewBox) camera(false, null);
    else camera(true, revealPosition, false, viewBox);
    renderPins();
    renderSelection();
    const popping = destinations ? liveReveal && !liveReveal.hidden && !!unlockText : liveReveal?.classList?.contains("newly-revealed");
    const nextPop = popping ? pinViews.get(revealSpot) : null;
    if (poppingPin !== nextPop) {
      poppingPin?.classList.remove("reveal-pop");
      nextPop?.classList.add("reveal-pop");
      poppingPin = nextPop;
    }
    // 上の表示: 章・日付・レベル・体力・お金（VPL16）
    const gauge = growthEnabled() && state ? gaugeInfo(growthView()) : null;
    frame.setHud("map", {
      place: `第${state?.chapter || 1}章`, sub: hud?.day ? `${chapterDayTitle(state)}${hud.night ? "・夜" : ""}` : "",
      level: gauge?.level || 0, xp: gauge?.now ?? 0,
      hasStamina: !!hud?.hasStamina, stamina: hud?.stamina ?? 0, track: hud?.track ?? 1, health: hud?.health || "",
      money: hud?.money ? hud.money : "",
      effects: activeConsumables(state).map(({ id, name, image, remaining, effect }) => {
        const detail = `${effect}（あと${remaining}回）`;
        return { id, image, remaining, label: `${name} ${detail}`, show: () => toast(name, { detail }) };
      }),
    });
    const guiding = tutorial.sync(!revealSpot && !!current());
    // はじめてアワードを取った後の案内（地図の案内の後・award-tutorial.js）
    awardTutorial(frame).syncMap(!guiding && !revealSpot && !!current());
  }

  // 解放演出中にプレイヤーが触ったら、演出後の自動選択はしない（#5247。本人の操作を上書きしない）。
  view.addEventListener("pointerdown", () => { if (revealSpot) revealTouched = true; });

  // 指で地図をずらす（選び直すと選んだ店へ戻る）
  let drag = null;
  view.addEventListener("pointerdown", (event) => {
    if (overview || revealSpot || event.target.closest(".vt-pin-hit") || !viewBox) return;
    drag = { x: event.clientX, y: event.clientY, sx: viewBox.x, sy: viewBox.y, moved: false };
  });
  view.addEventListener("pointermove", (event) => {
    if (!drag || !viewBox) return;
    const dx = event.clientX - drag.x, dy = event.clientY - drag.y;
    if (!drag.moved && Math.hypot(dx, dy) < 6) return;
    drag.moved = true;
    cam = { x: drag.sx + dx, y: drag.sy + dy };
    camera(false);
  });
  const endDrag = () => { drag = null; };
  view.addEventListener("pointerup", endDrag);
  view.addEventListener("pointercancel", endDrag);
  // 札を左右に払って前後の店へ
  let swipe = null;
  card.addEventListener("pointerdown", (event) => { swipe = event.target.closest("button") ? null : { x: event.clientX, y: event.clientY }; });
  card.addEventListener("pointerup", (event) => {
    if (!swipe) return;
    const dx = event.clientX - swipe.x, dy = event.clientY - swipe.y;
    swipe = null;
    if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy) * 1.4) step(dx < 0 ? 1 : -1);
  });

  return {
    name: "map",
    enter() {
      frame.picture.dataset.kind = "map";
      frame.picture.append(view);
      battleButton.hidden = true;
      frame.telop.append(unlock, guide, actions, name, card);
      frame.over.append(sheet);
      frame.over.hidden = false;
      frame.setAccent(ACC);
      sheetSig = actionSig = "";
      lastMap = pinList = cardPin = revealSpot = revealPosition = poppingPin = null;
      cardFresh = false; freshSpotId = null; revealSeen = []; revealTouched = false;
      photo = photoPin = photoCatalog = photoTime = regionKey = getRegionSpots = regionDefinitions = null;
      photoUrl = "";
      sourcePins = []; list = []; ordered = [];
      actions.hidden = true; actions.replaceChildren(); // 前の地図の案内の箱の札（駅の確認など）を残さない
      viewBox = null; cam = null; overview = false; listOpen = false; lastLiveSel = null; sel = null;
    },
    leave() {
      osuMotion.stop();
      const panel = mapPanel(lastMap);
      if (panel) panel.refresh = null;
      for (const notice of frame.root.querySelectorAll(":scope > .lime-push")) document.getElementById("toasts").append(notice);
      tutorial.hide();
      awardTutorial(frame).hide("map");
      sheet.hidden = true; listOpen = false;
      frame.telop.classList.remove("map-revealing");
      frame.root.classList.remove("vt-leaving");
    },
    sync,
    relayout() { camera(false); tutorial.relayout(); awardTutorial(frame).relayout(); },
    dir(dir) {
      if (revealSpot) return;
      if (listOpen) {
        const at = ordered.findIndex((pin) => pin.id === sel);
        const next = ordered[(at + (dir === "up" ? -1 : dir === "down" ? 1 : 0) + ordered.length) % ordered.length];
        if (next) select(next.id, { keepView: true });
        return;
      }
      if (actionsOpen() && !overview && (dir === "up" || dir === "down")) {
        // 案内の箱のボタン（駅の行き先など）を上下で選ぶ。押せない札は飛ばす
        const nodes = [...actions.children];
        const before = actSel;
        for (let i = 0; i < nodes.length; i++) {
          actSel = (actSel + (dir === "down" ? 1 : nodes.length - 1)) % nodes.length;
          if (!nodes[actSel].disabled) break;
        }
        if (actSel !== before) SE.uiCursor();
        markActions();
        return;
      }
      if (dir === "left") step(-1);
      else if (dir === "right") step(1);
      else if (dir === "up" || dir === "down") {
        const next = nearestVertical(dir === "up" ? -1 : 1);
        if (next) select(next.id, { keepView: overview });
        else if (dir === "down") { listOpen = true; renderSelection(); }
      }
    },
    a() {
      if (revealSpot) return;
      if (listOpen) { listOpen = false; renderSelection(); return; }
      if (overview) { overview = false; cam = null; renderSelection(); camera(true); return; }
      if (actionsOpen()) { pressAction(actSel); return; }
      go();
    },
    chip(id) {
      if (revealSpot) return;
      if (id === "lime" || id === "menu") {
        if (hud?.[id]) hud[id]();
        else useHudAction(id);
      }
      else if (id === "save") { listOpen = false; renderSelection(); void openMapSave(); }
      else if (id === "wide") { overview = !overview; listOpen = false; cam = null; renderSelection(); camera(true); }

    },
    tap() {},
  };
}
