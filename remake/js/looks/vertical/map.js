// 縦画面「煙の舞台」: 日常の地図。本編の地図（daily/map.js の .map と .spot-pin）を読み、縦の絵に街を大きく映して、
// 選んだ店が画面の真ん中へ来るように動かす（試作 VPL06・VPL10）。左右キー・札を払う＝地図の左から右の順に隣の店へ、
// 上下＝その方向にある店（横ずれが小さい店を優先）、下に店が無いときは一覧を開く。
// （本編は1回目で選び、選んでいるピンをもう一度押すと行く）。行けるかどうか・料金・体力の判定は本編のまま。
import { useHudAction } from "../../daily/hud.js";
import { mapDestinations, sourceSize } from "../../core/portrait-mode.js";
import { el } from "../../core/util.js";
import { state, timeOfDay } from "../../core/state.js";
import { FIT_DAYS } from "../../core/illness.js";
import { kilnPiece } from "../../core/rokuro.js";
import { bgUrl } from "../../core/data.js";
import { facilityIconLayout } from "../../daily/facility-icons.js";
import { tallMapUrl } from "../../daily/map-art.js";
import { storeLogo } from "../../core/store-logos.js";
import { SE } from "../../core/audio.js";
import { gaugeInfo, growthEnabled, growthView } from "../../core/growth.js";
import { icon, escapeHtml, textOf, shown, liveBackground, cssUrl } from "./frame.js";
import { readHud, menuChip } from "./hud.js";
import { regionPinPosition, squarePinPosition, regionSpots } from "./map-places.js";
import { openMapSave } from "./map-save.js";
import { createMapTutorial } from "./map-tutorial.js";
import { awardTutorial } from "./award-tutorial.js";
import { battleEntry, markBattleSeen } from "../../daily/battle-trial.js";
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
  shisha: ["shisha", "シーシャ屋"], shop: ["shop", "ショップ"], board: ["board", "育成"],
  game: ["game", "ミニゲーム"], dj: ["record", "DJ"], sandboard: ["sandboard", "サンドボード"],
  home: ["home", "自宅"], travel: ["train", "移動"], flight: ["plane", "飛行機"], truck: ["truck", "配送便"],
  rest: ["bed", "休憩場所"], cafe: ["cup", "喫茶店"], market: ["shop", "市場"],
  temple: ["pin", "寺院"], workshop: ["pottery", "工房"], park: ["pin", "散策"],
  gym: ["dumbbell", "ジム"], cinema: ["film", "映画館"], aquarium: ["fish", "水族館"], bath: ["hotBath", "銭湯"],
  venue: ["trophy", "大会会場"], meeting: ["chat", "待ち合わせ"],
  call: ["chat", "連絡"], work: ["shisha", "出張シーシャ"], locked: ["help", "未解放"], unknown: ["help", "未確認"],
  place: ["pin", "スポット"],
};

// 店番のガラス看板。縁と煙の反射は横幅に合わせ、シーシャの台は縦横比を保つ。
const WORK_PLAQUE = `<svg viewBox="0 0 160 48" preserveAspectRatio="none" aria-hidden="true">
  <defs>
    <linearGradient id="vt-work-glass" x2=".85" y2="1" gradientUnits="objectBoundingBox">
      <stop stop-color="#56445f"/><stop offset=".4" stop-color="#32273f"/><stop offset="1" stop-color="#171622"/>
    </linearGradient>
    <linearGradient id="vt-work-metal">
      <stop stop-color="#ffdf9d"/><stop offset=".34" stop-color="#bda6c6"/><stop offset=".72" stop-color="#a999bd"/><stop offset="1" stop-color="#f9cf86"/>
    </linearGradient>
  </defs>
  <path fill="url(#vt-work-glass)" stroke="url(#vt-work-metal)" stroke-width="1.8"
    d="M23 2h119q6 0 9 6l7 13q2 3 0 6l-7 13q-3 6-9 6H16Q2 46 2 32v-9Q2 9 15 6z"/>
  <path fill="#a28bab" opacity=".16" d="M6 23Q18 8 39 12c25 6 40 1 57-6-24 17-39 14-58 11Q18 14 6 31z"/>
  <path fill="none" stroke="#bfa7cf" opacity=".55" d="M9 35q5 7 15 7h100"/>
  <path fill="none" stroke="#ffd995" stroke-width="1.5" d="m138 5 5 .1q4 .2 6 4l4 8"/>
</svg>`;
// 上から炭とHMD、ハガル、受け皿、ステム、ガラス瓶。ホースは首の横から垂れて吸い口へ戻る。
const WORK_SHISHA = `<svg viewBox="0 0 42 54" aria-hidden="true" fill="none" stroke-linecap="round" stroke-linejoin="round">
  <path stroke="#e6d9ef" opacity=".68" stroke-width="1.25" d="M16 5c2-2-1-2 0-4"/>
  <path stroke="#271b36" stroke-width="5" d="M19 33c6-6 4 13 12 13 7 0 11-10 6-18l-2-4"/>
  <path stroke="#e4b9df" stroke-width="2.8" d="M19 33c6-6 4 13 12 13 7 0 11-10 6-18l-2-4"/>
  <path fill="#41344b" stroke="#efcf9d" stroke-width="1.5" d="m28.3 13.5 2-.9 6.7 11.8-3.1 1.5z"/>
  <path fill="#548f9f" stroke="#d3f5ed" stroke-width="1.7" d="M12 34h7v3c0 4 6 5 6 10 0 4-4 5-10 5S5 51 5 47c0-5 7-7 7-10z"/>
  <path fill="#81c7ca" d="M7 46q4-2 8 0t8-.5c2 6-17 7-16 .5z"/>
  <path stroke="#f4f3de" stroke-width="1.6" d="m10 44 3-4"/>
  <path fill="#f4cf86" stroke="#62462f" stroke-width="1" d="M13 18h4l-.3 6 1.4 4-1.5 2v2l3.5-.2.4 3.8H11l.4-3.6 2.5-.3v-2l-1.3-2 1.4-4z"/>
  <path fill="#e9b780" d="m18 32 4-3 2 2-4 3z"/>
  <path fill="#ac7051" stroke="#ffe09c" stroke-width="1.2" d="M10.5 9h9l-1 3-2.3 2v2h-2.5v-2l-2.3-2z"/>
  <path fill="#aa9f95" stroke="#f8ddac" stroke-width="1.3" d="M10 8h10l-.5 3h-9z"/>
  <path fill="#ff8757" stroke="#ffc578" stroke-width=".75" d="m11 7 .7-2.8 3.2.6-.3 3.1zm5.1 1 .1-3.2 3 .1.2 3.2z"/>
  <path fill="#f7d599" stroke="#5b3c2d" stroke-width="1" d="M4 16h22q-2 4-11 4T4 16z"/>
</svg>`;

const liveMap = () => document.querySelector("#screen > .map:not(.done)");
const livePin = (id, map = liveMap()) => mapDestinations(map)?.get(id) || map?.querySelector(`.map-pins > .spot-pin[data-spot="${CSS.escape(id)}"]`);

function facilitySummary(category) {
  switch (category) {
    case "gym":
      return state?.flags?._gym_member
        ? `運動で魅力が伸びる。\n${FIT_DAYS}日間、風邪をひきにくくなる。`
        : "初回は会員登録。\n運動で魅力が伸びる。";
    case "aquarium": return "水槽を見て回る。\n体力は減らない。";
    case "bath": return "体力を少し回復。\n経験値も少し獲得。刺青OK。";
    case "sandboard": return "ヌールと合流して、砂丘へ向かう。";
    case "cinema": return "サメ映画などを紙芝居仕立てで観る。";
    case "workshop": {
      const piece = kilnPiece(state);
      if (!piece) return "ろくろでシーシャの器を作る。";
      return state.day < piece.readyDay ? "焼成中。焼き上がってから器を受け取る。" : "焼き上がった器を受け取る。";
    }
    default: return "";
  }
}

// 縦地図では各地区に看板を分けて置く。カメラとピン移動も同じ表示座標を使う。
const PIN_POSITIONS = {
  tonari: [82, 41], rest: [94, 46], cafe: [67, 64], kannon: [18, 61],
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
  ch3_tokyo_shrine: [91, 87], ch5_tokyo_shrine: [91, 87],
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
function spotPosition(pin, region, square) {
  const id = pin.activate ? pin.id : pin.dataset.spot;
  const category = pin.activate ? pin.category : pin.dataset.destinationType;
  const position = square ? squarePinPosition(region, id, category) : regionPinPosition(region, id);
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
    node, kind: node.classList.contains("store-logo") ? "logo" : "facility",
    dark: node.classList.contains("on-dark"),
    ...(pin.activate ? { w: Math.round(parseFloat(node.style.width)), h: Math.round(parseFloat(node.style.height)) } : sourceSize(node)), // 選択時の拡大アニメーションを含まない原寸
  };
}

function readPins(source, square, region) {
  return source.map((pin) => {
    if (pin.activate) return {
      ...pin, art: readArt(pin), area: spotDef(pin.id)?.area || "", ...spotPosition(pin, region, square),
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
        src: person.localName === "img" ? person.currentSrc || person.src : "",
        name: shop && role === "owner" && name === "見知らぬ客" ? "？？？" : name,
        role,
      };
    });
    const speech = pin.getAttribute("aria-label") || name;
    return {
      art: readArt(pin),
      lesson: textOf(pin.querySelector(".lesson-badge")),
      id: pin.dataset.spot || "",
      name,
      status: textOf(pin.querySelector(".pin-status")),
      badge: badge ? textOf(badge) : "",
      hidane: !!badge?.classList.contains("hidane-badge"),
      off: pin.classList.contains("off") || pin.classList.contains("guided-off"),
      closed: pin.classList.contains("closed"),
      locked: pin.classList.contains("pin-locked"),
      guide: pin.classList.contains("guide"),
      people,
      area: def?.area || "",
      cost: Number(pin.dataset.cost) || 0,
      category: pin.dataset.destinationType || (pin.classList.contains("pin-station") ? "travel" : "place"),
      summary: pin.dataset.summary || "",
      storeSign: pin.dataset.storeSign === "true",
      objective: pin.dataset.objective || "",
      objectiveOrder: Number(pin.dataset.objectiveOrder ?? Infinity),
      ...spotPosition(pin, region, square),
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

export function createMapScene(frame) {
  const pan = el("div.vt-map-pan");
  const mapImg = el("img.vt-map-img", { alt: "", draggable: "false" });
  const pins = el("div.vt-map-pins");
  pan.append(mapImg, pins);
  const view = el("div.vt-map", { dataset: { test: "vt-map" } }, [pan, el("i.vt-rain", { "aria-hidden": "true" })]);
  const guide = el("div.vt-guide", { hidden: true, dataset: { test: "vt-map-guide" } });
  const unlock = el("div.vt-guide.vt-map-unlock", { hidden: true, role: "status", dataset: { test: "vt-map-unlock" } });
  const name = el("div.vt-name.place.vt-map-place", { dataset: { test: "vt-map-name" } });
  const card = el("div.vt-glass.vt-dest", { dataset: { test: "vt-dest" } });
  // VS と同じく、店を選んだ時だけ出す。決定・看板の再タップは客としての入店。
  const workButton = el("button.vt-job.vt-work", { type: "button", dataset: { test: "vt-work" },
    onclick: event => { event.stopPropagation(); void chooseWork(); } });
  function renderWork(pin) {
    const { workShift, shopAction } = pin;
    const blocked = !shopAction && workShift.blocked;
    const fresh = workShift.fresh || shopAction?.fresh;
    const description = shopAction ? `店番・${shopAction.label}` : `${pin.name}で店番`;
    workButton.disabled = !!blocked;
    workButton.setAttribute("aria-label", `仕事する・${blocked || description}`);
    const tag = blocked ? (workShift.slots > 1 && state.slot === 1 ? "昼から" : "受付終了") : fresh ? "!" : "";
    workButton.replaceChildren(el("span.vt-work-face", { "aria-hidden": "true" }, [
      el("span.vt-work-glass", { html: WORK_PLAQUE }),
      el("span.vt-work-shisha", { html: WORK_SHISHA }),
      el("span.vt-work-label", { text: "仕事する" }),
      el("i.vt-work-arrow"),
      tag ? el("span.vt-job-tag", { text: tag }) : null,
    ]));
    return workButton;
  }
  // いつもの入店はそのまま。私的な一服は、LIMEで条件を見てから約束する。
  const inviteButton = el("button.vt-rules-btn", { type: "button", text: "一服に誘う", hidden: true,
    dataset: { test: "vt-shop-invite" }, onclick: event => {
      event.stopPropagation();
      void current()?.invite?.();
    } });
  // C.STATION の札の「大会の規則」（#4871 オーナー指示 2026-12-09）: 大会の規則は MENU から外したので、C.STATION を選んだ時にここで読み返す。
  // 登録前は出さない（規則を受け取る前に読ませない）。行動・所持金・体力は使わない
  const rulesButton = el("button.vt-rules-btn", { type: "button", text: "大会の規則", hidden: true, dataset: { test: "vt-cstation-rules" }, onclick: (event) => {
    event.stopPropagation();
    void import("../../scenes/rule-sheet.js").then((m) => m.openRuleSheet());
  } });
  // ライバルの店の札の「バトルを挑む」（Issue #5161・試作。?battle=1 の時だけ。daily/battle-trial.js）。
  // 決定（行く）はふつうに店へ入るまま。バトルはこのボタンを押した時だけで、店を選ぶたびに聞かない（2026-12-12 オーナー）。
  // 見た目だけ上下させて指の当たる場所は動かさない。店の札を払う操作の範囲からも外す。
  const battleSub = el("span.vt-battle-label");
  const battleNew = el("span.vt-battle-new", { text: "NEW", hidden: true });
  const battleButton = el("button.vt-battle-btn", { type: "button", hidden: true, dataset: { test: "vt-battle" }, onclick: (event) => {
    event.stopPropagation();
    void challenge();
  } }, [
    el("span.vt-battle-ink", { "aria-hidden": "true" }, [
      el("span.vt-battle-vs", { text: "VS" }),
      el("span.vt-battle-action", [battleSub, el("span.vt-battle-arrow")]),
      battleNew,
    ]),
  ]);
  const actions = el("div.vt-choices.vt-map-actions", { hidden: true });
  const sheet = el("div.vt-sheet", { hidden: true, dataset: { test: "vt-map-list" } });
  const tutorial = createMapTutorial(frame, { name, card });

  let lastMap = null, sourcePins = [], list = [], ordered = [];
  let sel = null, overview = false, listOpen = false, cam = null, viewBox = null;
  let pinList = null, pinWidth = null, pinViews = new Map(), markedPin = null;
  let cardPin = null, cardFresh = false, sheetSig = "", actionSig = "", lastLiveSel = null;
  // 解放直後の見せ方（#5247）: 演出が終わるまで触られなければ、最後の解放スポットを自動で選んで
  // 「NEW SPOT」の札とスポット固有の一文つきのカードを出す。解放条件・フラグには一切触らない。
  let freshSpotId = null, revealSeen = [], revealTouched = false;
  const cursorGauges = new WeakMap(); // 看板ごとの、矢印の上端の高さと上の表示の下端（markCursorRoom）
  let photo = null, photoUrl = "", photoPin = null, photoCatalog = null, photoTime = null;
  let regionKey = null, getRegionSpots = null, regionDefinitions = null, band = null;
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
      { label: "店番", sub: workShift.blocked || "", value: "shift", disabled: !!workShift.blocked,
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
  function camera(animate = true, focus = revealPosition, tracking = false) {
    const w = tracking && viewBox ? viewBox.w : view.clientWidth;
    const h = tracking && viewBox ? viewBox.h : view.clientHeight;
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
      below = py + gauge.top < gauge.limit;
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
    const copy = art.node.cloneNode(true);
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
      const width = 116 * mapK, height = 76 * mapK;
      const inset = 4 * mapK;
      const artWidth = width - 2 * inset, artHeight = height - 2 * inset;
      const art = pin.art?.kind === "logo"
        ? el("span.vt-pin-art", [storeLogo(pin.art.node.dataset.storeLogo, { width: artWidth, height: artHeight, mapPin: true })])
        : pin.art ? facilityArt(pin.art, mapK, artWidth, artHeight) : el("span.vt-pin-art", { html: icon(DESTINATION_LABELS[pin.category][0]) });
      return el(`span.vt-pin-sign.logo${pin.art?.dark ? ".dark" : ""}`, {
        "aria-hidden": "true", style: { width: `${width}px`, height: `${height}px` },
      }, [art]);
    }
    if (pin.art) return el("span.vt-pin-sign.facility", { "aria-hidden": "true" }, [facilityArt(pin.art, mapK)]);
    const [symbol, label] = DESTINATION_LABELS[pin.category];
    return el("span.vt-pin-dot", { html: icon(symbol), title: label, "aria-hidden": "true" });
  }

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
        : pin.badge ? el(`em.vt-pin-badge${pin.hidane ? ".hidane" : pin.badge === "!" ? ".event" : ""}`, { text: pin.badge }) : null;
      const hit = el("button.vt-pin-hit", { type: "button", "aria-label": pin.speech, dataset: { test: `vt-pin-${pin.id}` },
        onclick: (event) => { event.stopPropagation(); if (pin.id === sel && !overview) go(); else select(pin.id); } });
      return el(`div.vt-pin${pin.off ? ".off" : ""}${pin.closed ? ".closed" : ""}${pin.guide ? ".guide" : ""}${pin.art || pin.storeSign ? ".has-art" : ""}`, {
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

  function renderCard() {
    const pin = current();
    const fresh = !!pin && pin.id === freshSpotId;
    if (cardPin === pin && cardFresh === fresh) return;
    cardPin = pin;
    cardFresh = fresh;
    renderBattle(pin);
    if (!pin) { name.replaceChildren(); card.replaceChildren(); card.classList.remove("vt-dest-fresh"); return; }
    const [primary, ...guests] = pin.people;
    const who = primary?.name || pin.area || pin.name;
    // 解放直後はカテゴリ汎用の要約でなく、その場所の一文（desc）で「行ってみたい」を作る（#5247）。
    const summary = (fresh && spotDef(pin.id)?.desc) || pin.summary || pin.shopAction?.sub || facilitySummary(pin.category);
    const [categoryIcon, categoryLabel] = DESTINATION_LABELS[pin.category];
    const type = el("span.vt-dest-type", { html: icon(categoryIcon) }, [categoryLabel]);
    name.dataset.category = pin.category;
    const buttons = [];
    if (!battleButton.hidden) buttons.push(battleButton);
    if (pin.workShift) buttons.push(renderWork(pin));
    const title = el("b", { text: pin.name });
    name.replaceChildren(
      ...(buttons.length ? [el("span.vt-map-action-row", [title, type, ...buttons])] : [title, type]),
      ...(fresh ? [el("span.vt-dest-new", { text: "NEW SPOT", dataset: { test: "vt-map-unlock-new" } })] : []),
      ...(pin.objective ? [el("small.vt-map-objective", { text: pin.objective })] : []),
    );
    card.classList.toggle("vt-dest-fresh", fresh);
    // tonari の客席では料金を取らない。入店後に有料の別行動を選ぶ場合はそちらで表示する。
    const price = pin.cost > 0 || (pin.id === "tonari" && !pin.locked)
      ? el("span.vt-perk.price", [el("b", { text: yen(pin.cost) }), el("small", { text: "円" })]) : null;
    card.replaceChildren(
      ...(photo ? [photo] : []),
      el("div.vt-who", [
        avatars(pin),
        el("span.vt-person-name", [
          !summary || primary ? el("b", { text: who, style: { "--name-length": String(Math.max(1, [...who].length)) } }) : null,
          summary ? el("span.vt-dest-summary", { text: summary }) : null,
        ]),
        guests.length ? el("span.sr-only", { text: `ほか在店：${guests.map((person) => person.name).join("、")}` }) : null,
      ]),
      ...(price ? [price] : []),
      rulesButton, inviteButton,
    );
    inviteButton.hidden = !pin.invite;
    rulesButton.hidden = !(pin.id === "c_station" && !pin.locked && rulesReadable());
  }

  /** 店名・業種の行の右端に置く VS。解禁前は出さない。押せない日は理由を一言。解禁して一度も押していなければ NEW。 */
  function renderBattle(pin) {
    const entry = pin && battleEntry(state, pin);
    battleButton.hidden = !entry;
    if (!entry) return;
    battleButton.disabled = !entry.enabled;
    battleButton.dataset.rival = entry.charId;
    battleNew.hidden = !(entry.fresh && entry.enabled);
    battleSub.textContent = entry.enabled ? "挑む" : entry.reason;
    battleButton.setAttribute("aria-label", entry.enabled ? `VS　${entry.name || "店の主"}にバトルを挑む` : `VS　バトルを挑む（${entry.reason}）`);
  }

  // 確定した店主とだけ対戦演出を出す。試作中は勝敗を付けず、日・体力・お金を変えない。
  let startingDuel = false;
  async function challenge() {
    const pin = current();
    const entry = battleEntry(state, pin);
    const map = liveMap();
    if (!map || !entry?.enabled || revealSpot || listOpen || startingDuel) return;
    SE.select?.();
    markBattleSeen(entry.charId);
    battleNew.hidden = true;
    const who = entry.name || "店の主";
    const go = await modal({
      title: `${who}にバトルを挑む`,
      body: "店での練習試合。常連3人が、もう一口吸いたい方を選ぶ。2票で勝ち。大会の出場条件や順位には影響しない。",
      options: [
        { label: "挑む", value: true, primary: true, test: "vt-battle-go" },
        { label: "やめる", value: false, test: "vt-battle-cancel" },
      ],
    });
    if (!go) return;
    startingDuel = true;
    try {
      // 読み込み中に移動・ロードした場合、元の店とのVSを次の画面に持ち越さない。
      const here = () => liveMap() === map && sel === pin.id;
      const { playDuel } = await import("../../chapters/battle-versus.js");
      await playDuel(entry.charId, here);
      if (here()) toast(`（試作）ここから${who}とのバトルが始まる予定`, { ms: 3200 });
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

  function renderSheet() {
    if (workButton.inert !== listOpen) workButton.inert = listOpen;
    if (inviteButton.inert !== listOpen) inviteButton.inert = listOpen;
    if (battleButton.inert !== listOpen) battleButton.inert = listOpen;
    sheet.hidden = !listOpen;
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

  /** 地図の案内の箱に出たボタン（駅の行き先・配達メモなど）。選んだ店へ「行く」1つだけのボタンは決定に任せる。 */
  const infoButtons = () => [...(liveMap()?.querySelectorAll(".map-info button") || [])].filter(shown);
  const goButton = (buttons = infoButtons()) => {
    return buttons.length === 1 && buttons[0].matches(".mi-go") && liveMap()?.querySelector(".map-pins > .spot-pin.sel") ? buttons[0] : null;
  };
  function renderActions(buttons) {
    const sig = buttons.map((button) => `${textOf(button)}|${button.disabled}`).join("\n");
    if (sig === actionSig) return;
    actionSig = sig;
    actions.hidden = !buttons.length;
    actSel = Math.max(0, buttons.findIndex((button) => !button.disabled)); // 新しく出たら、押せるいちばん上を選んでおく（決定を押すだけで進める）
    actions.replaceChildren(...buttons.map((button, index) => el("button.vt-choice", {
      type: "button", disabled: button.disabled, style: { "--i": String(index) }, dataset: { test: `vt-map-action-${index}` },
      onclick: (event) => { event.stopPropagation(); actSel = index; markActions(); pressAction(index); },
    }, [el("i"), el("span", [el("b", { text: textOf(button) })])])));
    markActions();
  }
  const actionButtons = () => infoButtons().filter((button) => button !== goButton());
  const actionsOpen = () => !actions.hidden && actions.childElementCount > 0;
  function markActions() {
    [...actions.children].forEach((node, index) => node.setAttribute("aria-current", String(index === actSel)));
  }
  function pressAction(index) { actionButtons()[index]?.click(); }

  function canGo(single = goButton()) {
    const pin = current();
    if (!pin || pin.off || pin.locked) return false;
    const info = liveMap()?.querySelector(".map-info");
    return info?.dataset.test === "map-go" || (single ? !single.disabled : true);
  }

  function go() {
    const pin = current();
    if (revealSpot || !pin || !canGo()) return;
    const single = goButton();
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
    if (single) single.click(); else if (live.activate) live.activate(); else live.click();
  }

  let hud = null;
  function renderChips() {
    const lime = shown(document.querySelector("#hud .hud-lime")), menu = shown(document.querySelector("#hud .hud-menu"));
    frame.setChips([
      lime ? { id: "lime", icon: "chat", label: "LIME", badge: hud?.unread || "", name: hud?.unread ? `LIME（未読${hud.unread}件）` : "LIME" } : null,
      menu ? menuChip(hud) : null,
      // 「一覧」の札はやめ、その場所にセーブ（#4716 OPF01・2026-12-04 オーナー「一覧はボツにしていいのでその代わりに」）。行き先の一覧は十字キーの下で開く
      { id: "save", icon: "save", label: "セーブ", name: "セーブ・ロード" },
      { id: "wide", icon: overview ? "near" : "wide", label: overview ? "寄る" : "全体", name: overview ? "寄る" : "全体を見る" },
    ].filter(Boolean).map(item => ({ ...item, disabled: !!revealSpot })), "wide");
  }

  function renderSelection() {
    renderCard();
    renderPhoto();
    renderSheet();
    renderChips();
    const buttons = infoButtons();
    const single = goButton(buttons);
    renderActions(buttons.filter((button) => button !== single));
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
          : pin?.workShift && canGo(single) ? { text: "入る", label: `${pin.name}に客として入る` }
          : pin && canGo(single) ? { text: rest ? "休む" : returning ? "戻る" : "行く", label: rest ? "家で休む" : returning ? pin.name : `${pin.name}へ行く` }
          : { text: "行けない", label: pin?.status || "いまは行けない", disabled: true },
      });
  }

  function sync() {
    const map = liveMap();
    if (!map) return;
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
    if (map !== lastMap) { lastMap = map; sel = lastLiveSel = null; freshSpotId = null; revealSeen = []; revealTouched = false; }
    // 地図の絵（昼夜・地域で替わる）。縦画面用の正方形の絵があり、出るピンがすべてその座標を持てば替える。
    // 絵の名前は本編の地図が出すはずの絵（data-backdrop）から読む。本編の背景の層は、遅い回線で絵が間に合わないと
    // 空のまま地図が開くので、それを待たずにこちらで読み込む（VMC03）
    const bg = liveBackground();
    const url = bg ? cssUrl(getComputedStyle(bg).backgroundImage) : "";
    const art = map.dataset.backdrop || url;
    const destinations = mapDestinations(map);
    const allPins = destinations ? [...destinations.values()] : Array.from(map.querySelector(".map-pins")?.children || []);
    // 橙須はピンの準備中も正方形。未登録のピンだけ spotPosition の既定位置に任せる。
    const tall = region === "home" || squareCovers(allPins, region) ? tallMap(art) : "";
    if ((tall ? TALL_BAND : null) !== band) {
      band = tall ? TALL_BAND : null;
      sourcePins = [];
    }
    showMapArt(tall || art);
    frame.setAmbient(url);
    const source = allPins.filter(pin => destinations ? !pin.hidden : pin.style.visibility !== "hidden");
    // 選択のクラスが変わるだけなら、看板の採寸や複製は繰り返さない。
    if (source.length !== sourcePins.length || source.some((pin, index) => pin !== sourcePins[index])) {
      sourcePins = source;
      list = readPins(source, !!band, region);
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
        freshSpotId = last;
        select(last);
      }
    }
    // 出てくるピンへ寄る位置は、そのピンを描く位置と同じ（地域ごとの配置・正方形の座標）
    revealPosition = liveReveal ? spotPosition(liveReveal, region, !!band) : null;
    view.classList.toggle("revealing", !!revealSpot);
    frame.telop.classList.toggle("map-revealing", !!revealSpot);
    const unlockText = textOf(map.querySelector(".map-unlock-notice"));
    unlock.hidden = !unlockText;
    if (unlock.textContent !== unlockText) unlock.textContent = unlockText;
    // 本編で選ばれているピン（本編側で選び直された時も追いかける）
    const liveSel = map.dataset.selectedSpot || map.querySelector(".map-pins > .spot-pin.sel")?.dataset.spot || null;
    if (liveSel && liveSel !== lastLiveSel) { sel = liveSel; cam = null; }
    lastLiveSel = liveSel;
    if (!revealSpot && !list.some((pin) => pin.id === sel)) {
      sel = liveSel || list.find((pin) => pin.guide)?.id || list.find((pin) => pin.badge && !pin.off)?.id || ordered.find((pin) => !pin.off)?.id || list[0]?.id || null;
      if (sel) selectLive(sel);
      cam = null;
    }
    view.classList.toggle("rain", map.dataset.rain === "true");
    // 案内（チュートリアルの一言）
    const guideText = textOf(map.querySelector(".map-guide span")) || textOf(map.querySelector(".map-guide"));
    guide.hidden = !guideText;
    if (guide.textContent !== guideText) guide.textContent = guideText;
    hud = readHud();
    if (!viewBox) camera(false, null);
    else if (viewBox.w !== view.clientWidth || viewBox.h !== view.clientHeight) camera(false);
    else camera(true);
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
      place: `第${state?.chapter || 1}章`, sub: hud?.day ? `DAY ${hud.day}${hud.night ? "・夜" : ""}` : "",
      level: gauge?.level || 0, xp: gauge?.now ?? 0,
      hasStamina: !!hud?.hasStamina, stamina: hud?.stamina ?? 0, track: hud?.track ?? 1, health: hud?.health || "",
      money: hud?.money ? hud.money : "",
    });
    tutorial.sync(!revealSpot && !!current());
    // はじめてアワードを取った後の案内（地図の案内の後・award-tutorial.js）
    awardTutorial(frame).syncMap(!revealSpot && !!current());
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
  card.addEventListener("pointerdown", (event) => { swipe = { x: event.clientX, y: event.clientY }; });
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
      if (id === "lime" || id === "menu") useHudAction(id);
      else if (id === "save") { listOpen = false; renderSelection(); void openMapSave(); }
      else if (id === "wide") { overview = !overview; listOpen = false; cam = null; renderSelection(); camera(true); }

    },
    tap() {},
  };
}
