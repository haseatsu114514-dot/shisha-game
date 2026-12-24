import { withMinigameStyles } from "../minigames/minigame-styles.js";
import { CH2_CITY_NAME, CH2_CITY_EN } from "../core/city-locations.js";
// 第2章「才能の壁」初日。第1章の状態を引き継ぎ、読んだ場面の区切りだけを保存する。
import { DB, bgUrl } from "../core/data.js";
import { el, yen } from "../core/util.js";
import { createChapterActions } from "../core/chapter-actions.js";
import { chapterRetryAction } from "../core/chapter-recovery.js";
import { bindDestinations, portraitOnly } from "../core/portrait-mode.js";
import { storeLogo } from "../core/store-logos.js";
import { state, config, save, requestResumeOnBoot, flushPendingSave } from "../core/state.js";
import { chapterDay } from "../core/chapter-clock.js";
import { layers, showScreen, setBg, enterScene, imageReady, chapterTitle, toast, withScenePreparation, withSceneLoading } from "../core/ui.js";
import { chapterTitleEntry } from "../core/chapter-title-art.js";
import { showHud } from "../daily/hud.js";
import { cueMove } from "../daily/map.js";
import { openMenu } from "../daily/menu.js";
import { openLime, unreadCount } from "../daily/phone.js";
import { play } from "../vn/engine.js";
import { playChapterPoem } from "../scenes/chapter-poem.js";
import { MAP, STATION, STOPS, ROOMS, loadChapterTwoDialogues, loadPreparationDialogues } from "./ch2-city-data.js";
import { trainRide } from "../core/scene-motions.js";
import { currentBgm, playBgm, preloadBgm } from "../core/audio.js";
import { TRAIN_ICON_SVG } from "../core/train-icon.js";
import { advanceToChapterTwo, dayOneProgress, cityVisits, recordCityVisit } from "./ch2-progress.js";

import { acceptChapterTwoDeliveries, deliveryPending, finishChapterTwoDelivery, chapterTwoDeliveriesDone, DELIVERY_STOPS, snapshotDeliveryIdentity, confirmDeliveryIdentity, reconcileDeliveryIdentity } from "./ch2-deliveries.js";
import { openShop } from "../daily/shop.js";
import { openTrpgBar } from "../daily/trpg.js";
import { createFacilityIcon } from "../daily/facility-icons.js";
import { CITY_HALL, CITY_SHOP, knownCityOutings } from "./ch2-outings.js";

import { offerAgehaPurikura } from "./ch2-purikura.js";

let session = null;
let watchingHistory = false;
const current = owner => !!owner && session === owner && owner.active && state === owner.state;
const test = name => `ch2-main-${name}`;
const progress = () => dayOneProgress(state);
// 柚ヶ谷の街の曲（J04。今は CC0 の仮曲。core/story-audio.js の STORY_BGM.yuzugaya と同じキー）。
const CITY_BGM = "bgm_yuzugaya";

function focus(name) { requestAnimationFrame(() => layers.screen.querySelector(`[data-test="${test(name)}"]`)?.focus()); }
function setBusy(owner, value) {
  owner.busy = value;
  layers.screen.setAttribute("aria-busy", String(value));
  for (const node of layers.screen.querySelectorAll("button")) node.disabled = value || node.dataset.locked === "true";
}
const actions = createChapterActions({ current, test, logName: "[ch2]",
  renderError: (_owner, error) => renderError(error, () => openChapter(state.chapter === 1)),
  buttonOwner: () => session, buttonDisabled: (_owner, disabled) => session?.busy || disabled,
  setBusy, clearBusyIfCurrent: true });
const button = (label, name, action, primary = false, disabled = false) =>
  actions.button(session, label, name, action, primary, disabled);
const perform = action => actions.perform(session, action);

export function beginChapterTwo() {
  if (state.chapter !== 1 || state.phase !== "cleared") return false;
  return openChapter(true);
}
export function resumeChapterTwo() { return openChapter(false); }

async function openChapter(advance) {
  if (session) { session.active = false; session.controller?.abort(); }
  session = { state, active: true, busy: false, controller: null, scene: "loading", mapAvailable: false };
  document.body.classList.remove("ch2-tournament");
  document.body.classList.add("ch2-city", "ch2-main");
  showHud(false);
  if (!watchingHistory) {
    watchingHistory = true;
    window.addEventListener("pagehide", () => {
      if (!session) return;
      session.active = false;
      session.controller?.abort();
    });
    window.addEventListener("pageshow", event => {
      // 寝る時のオートセーブで書かずにおいた、最後に保存した場面から（#4716 OPF01）
      if (event.persisted && state?.chapter === 2) { flushPendingSave(); requestResumeOnBoot(); location.reload(); }
    });
    window.__ch2Main = { get scene() { return session?.scene; } };
  }
  showScreen("ch2-loading", null);
  await perform(async () => {
    const owner = session;
    if (!advance && state.chapter === 2 && (chapterDay(state) >= 14 || state.flags._ch2_tournament)) {
      await tournament(); return;
    }
    if (advance) void preloadBgm("tonari"); // 台本ロード中に出発前の店の曲を読む。
    const loaded = await withSceneLoading(loadChapterTwoDialogues(), "街の台本を準備しています…");
    if (!current(owner)) return;
    // 必要台本を読み込めた後で初めて保存を次章へ進める。通信失敗でクリア記録を失わない。
    if (advance) {
      if (!advanceToChapterTwo(state)) return;
      save();
    }
    if (state.chapter !== 2) return;
    // 既存SAVE（配達済みで面識が付いていない）を読んだときに「？」を自然へ直す。
    if (reconcileDeliveryIdentity(state)) save();
    const preparing = chapterDay(state) > 1 || state.flags._ch2_preparation_started;
    playBgm(!preparing && ["departure", "tonari", "complete"].includes(progress().stage) ? "tonari" : CITY_BGM);
    if (preparing) await continuePreparation(loaded);
    else await continueDayOne();
  });
}

async function checkpoint(stage) {
  progress().stage = stage;
  state.phase = ["departure", "arrival"].includes(stage) ? "opening" : "daily";
  save();
}

// 背景と並行して次の曲を読み、まだ再生できなければ前の曲を流したまま会話や地図を出す。
function prepareSceneBgm(owner, key) {
  const request = owner.bgmRequest = Symbol();
  const enabled = () => !config.mute && !config.muted && Number(config.bgmVolume) > 0;
  const ready = enabled() ? preloadBgm(key) : null;
  const start = () => {
    if (current(owner) && owner.bgmRequest === request) playBgm(key);
  };
  return () => {
    const previous = currentBgm();
    if (!previous || previous === key || !enabled()) {
      start();
    } else {
      void (ready || preloadBgm(key)).then(loaded => {
        if (currentBgm() === previous && (loaded || !enabled())) start();
      });
    }
  };
}

// place を渡すと、背景の切り替えを入店の幕（行き先の名前つき）で開く（第1章の店に入るときと同じ型）。
async function scene(id, background, dialogue = id, place = null) {
  const owner = session;
  showHud(false);
  if (!DB.dialogues[id]) throw new Error(`台本がありません: ${id}`);
  owner.scene = id;
  const bgm = background?.includes("bg_tonari_inside") ? "tonari" : CITY_BGM;
  const startBgm = prepareSceneBgm(owner, bgm);
  if (background) {
    if (place) {
      const shield = layers.screen.querySelector(`[data-test="${test(`pin-${place.id}`)}"] .shield`);
      cueMove(shield, { id: place.id, label: place.name, area: CH2_CITY_NAME, storeLogo: place.shopId || `ch2_${place.id}` });
    }
    await withScenePreparation(enterScene(background));
  }
  if (!current(owner)) return false;
  startBgm();
  showScreen("none", null);
  layers.hud.replaceChildren();
  const controller = new AbortController();
  owner.controller = controller;
  const affinityKnown = id === "ch2_city_arrival" && state.flags._ch1_cleared ? ["dr_charcoal"] : [];
  const result = await play(dialogue, { signal: controller.signal, affinityKnown });
  if (owner.controller === controller) owner.controller = null;
  if (!current(owner)) return false;
  layers.hud.replaceChildren();
  return !!result && !result.cancelled;
}

async function mapBackground() {
  const owner = session;
  const startBgm = prepareSceneBgm(owner, CITY_BGM);
  const ready = await withScenePreparation(imageReady(MAP.day, 15000));
  if (!current(owner)) return false;
  owner.mapAvailable = ready;
  await withScenePreparation(setBg(ready ? MAP.day : null, { brief: true }));
  if (!current(owner)) return false;
  startBgm();
  return true;
}

async function continueDayOne() {
  const owner = session;
  for (;;) {
    if (!current(owner)) return;
    const stage = progress().stage;
    if (stage === "departure") {
      // 高速送りでは乗車演出を省くため、出発の会話より先に到着先の曲を準備する。
      void preloadBgm(CITY_BGM);
      if (!progress().titleSeen) {
        await setBg(bgUrl("bg_tonari_inside", "day"), { instant: true });
        if (!await playChapterPoem(2, { owner, current })) return; // 章タイトルの前の巻頭ポエム
        await chapterTitle(chapterTitleEntry(2)); // 登録済みの章題（#2688 F6）
        if (!current(owner)) return;
        progress().titleSeen = true;
        save();
      }
      void imageReady(STATION, 15000);
      if (!await scene("remake_ch2_departure", bgUrl("bg_tonari_inside", "day"))) return;
      if (!state.flags._ch2_deliveries) {
        if (!await scene("remake_ch2_delivery_offer", bgUrl("bg_tonari_inside", "day"))) return;
        acceptChapterTwoDeliveries(state); save();
      }
      // 電車で隣町へ。車窓で覆っている間に駅前へ替える（駅前の絵が読めないときは昼の地図）。
      await trainRide(async () => {
        const ready = await imageReady(STATION, 15000);
        if (current(owner)) await setBg(ready ? STATION : MAP.day, { instant: true });
      }, { to: "widehanga", tone: "day" });
      if (!current(owner)) return;
      await checkpoint("arrival");
    } else if (stage === "arrival") {
      const ready = await withScenePreparation(imageReady(STATION, 15000));
      if (!current(owner)) return;
      void imageReady(MAP.day, 15000);
      if (!await scene("ch2_city_arrival", ready ? STATION : MAP.day)) return;
      await checkpoint("map");
    } else if (stage === "map") {
      if (!await mapBackground()) return;
      renderMap();
      return;
    } else if (stage === "return") {
      if (!await scene("ch2_city_return", MAP.night)) return;
      void preloadBgm("tonari");
      await trainRide(() => setBg(bgUrl("bg_tonari_inside", "night"), { instant: true }), { to: "home", tone: "night" });
      if (!current(owner)) return;
      state.slot = 1;
      await checkpoint("tonari");
    } else if (stage === "tonari") {
      // 配達の報告は夜の会話の中で読む（#1706）。締めの後に「それと」で報告を継ぎ足さない。
      if (!await scene("remake_ch2_day1_night", bgUrl("bg_tonari_inside", "night"))) return;
      if (state.flags._ch2_deliveries?.accepted && !state.flags._ch2_deliveries.reported) {
        state.flags._ch2_deliveries.reported = true; save();
      }
      state.slot = 2;
      await checkpoint("complete");
    } else if (stage === "complete") {
      // 配達報告後は第1章と同じ帰宅・就寝へ。旧版の初日完了SAVEもここから再開する。
      await continuePreparation();
      return;
    } else throw new Error(`初日の保存地点を確認してください: ${stage}`);
  }
}

// 配達で来た初対面は、挨拶の別れ際（ch2_city_<id>_farewell）を読まずに受け渡しへ続ける（#1706）。
// 店内の場面が締めを持つので、別れてから「それと」で呼び止める順にしない。
function greetingWithoutFarewell(id) {
  const dialogue = DB.dialogues[id];
  const first = dialogue?.branches?.first;
  if (!first) return id;
  const farewell = `${id}_farewell`;
  return { ...dialogue, branches: { ...dialogue.branches, first: first.filter(line => !(line.type === "jump" && line.next_id === farewell)) } };
}

async function visit(stop) {
  const owner = session;
  const delivering = deliveryPending(state, stop.id);
  const deliveryRoom = delivering ? ROOMS[stop.id] : undefined;
  const greeting = `ch2_city_${stop.id}`;
  // 侠煙堂は雑居ビルの踊り場で挨拶を交わし、鉄扉を開けてから応接室に入る。
  const entrance = bgUrl(DB.dialogues[greeting]?.metadata?.bg);
  if (delivering) {
    const images = entrance ? [entrance, deliveryRoom] : [deliveryRoom];
    const ready = await withScenePreparation(Promise.all(images.map(url => imageReady(url, 15000))));
    if (!current(owner)) return;
    if (!ready.every(Boolean)) { renderStop(stop, true); return; }
  }
  const tracked = DELIVERY_STOPS.includes(stop.id);
  // 顔合わせ挨拶。初対面なら台詞中で名乗り（set_flag _met_）、面識済みなら短い再会。
  // 完読まで面識を確定しない（SKIP/LOAD/中断で面識だけ先に付くのを防ぐ）。
  const restore = tracked ? snapshotDeliveryIdentity(state, stop.id) : null;
  // 配達では、地図から店の入口へ移ってから最初の挨拶を読む（第1章の配達と同じ流れ）。
  if (!await scene(greeting, entrance || deliveryRoom, delivering ? greetingWithoutFarewell(greeting) : greeting, delivering ? stop : null)) { restore?.(); return; }
  // 完読したので面識と名前表示を確定する（台詞の set_flag が失われても整合させる保険・idempotent）。
  if (tracked) confirmDeliveryIdentity(state, stop.id);
  recordCityVisit(state, stop.id); save();
  if (stop.id === "c_station" && !state.flags._ch2_rules_read) {
    await (await import("../scenes/rule-sheet.js")).openRuleSheet();
    if (!current(owner)) return;
    state.flags._ch2_rules_read = true; save();
  }
  // 受け渡しから店内の会話までは同じ室内の背景で続ける。
  // 街の遊び場の紹介（ボドゲカフェ・水族館・銭湯）は初日に続けて読まず、DAY2以降にその店へ初めて通った時に読む（VOL13・ch2-preparation.js）。
  if (delivering) {
    if (!await scene(`remake_ch2_delivery_${stop.id}`, deliveryRoom)) return;
    finishChapterTwoDelivery(state, stop.id); save();
    if (!await scene(`ch2_city_${stop.id}_inside`, deliveryRoom)) return;
    state.flags[`_ch2_city_inside_${stop.id}`] = true; save();
    if (stop.id === "ageha" && !await offerAgehaPurikura(deliveryRoom)) return;
    if (await mapBackground()) renderMap();
    return;
  }
  if (stop.id === "ageha" && !await offerAgehaPurikura(ROOMS.ageha)) return;
  if (ROOMS[stop.id]) renderStop(stop);
  else { await mapBackground(); renderMap(); }
}

function renderStop(stop, failed = false) {
  const delivering = deliveryPending(state, stop.id);
  session.scene = "stop";
  showHud(false);
  const title = stop.sceneLabel || stop.name;
  const lead = failed ? "店の背景を読み込めませんでした。再読み込みするか、地図へ戻れます。" : "少し中を見せてもらうか、次の場所へ向かおう。";
  const inside = async () => {
    if (delivering) return visit(stop);
    const owner = session;
    const ready = await withScenePreparation(imageReady(ROOMS[stop.id], 15000));
    if (!current(owner)) return;
    if (!ready) { renderStop(stop, true); return; }
    if (!await scene(`ch2_city_${stop.id}_inside`, ROOMS[stop.id], undefined, stop)) return;
    state.flags[`_ch2_city_inside_${stop.id}`] = true;
    save();
    if (await mapBackground()) renderMap();
  };
  const back = async () => { if (await mapBackground()) renderMap(); };
  const label = failed ? "背景を再読み込み" : "店内をのぞく";
  const dataset = { test: test("stop"), stop: stop.id };
  if (portraitOnly()) {
    const owner = session;
    const root = el("main", { dataset: { ...dataset, verticalActions: "stop" } });
    const choice = (text, id, action, primary = false) => ({
      label: text, test: test(id), primary, run: () => actions.perform(owner, action),
      get disabled() { return owner.busy; },
    });
    root.verticalActions = { title, lead, choices: [choice(label, "inside", inside, true), choice("地図へ戻る", "back-map", back)] };
    showScreen("ch2-stop", root);
    return;
  }
  showScreen("ch2-stop", el("main.ch2-shell.ch2-stop", { dataset }, [el("div.ch2-stop-card.panel", [
    el("p.ch2-kicker", { text: "第2章・DAY1 / 配達" }),
    storeLogo((stop.shopId || `ch2_${stop.id}`), { width: 240, height: 140 }),
    el("h1", { text: title }),
    failed ? el("p.ch2-room-warning", { role: "status", text: lead }) : el("p", { text: lead }),
    el("div.ch2-actions", [button(label, "inside", inside, true), button("地図へ戻る", "back-map", back)]),
  ])]));
  focus("inside");
}

async function returnHome() {
  if (!cityVisits(state).has("c_station") || !chapterTwoDeliveriesDone(state)) return;
  await checkpoint("return");
  await continueDayOne();
}

function renderMap() {
  session.scene = "map";
  const visited = cityVisits(state);
  const deliveries = state.flags._ch2_deliveries;
  const delivered = DELIVERY_STOPS.filter(id => deliveries?.done?.[id]).length;
  const hallUnavailable = visited.has("c_station") && state.flags._ch2_rules_read;
  const canReturn = visited.has("c_station") && chapterTwoDeliveriesDone(state);
  const nextStop = DELIVERY_STOPS.find(id => deliveryPending(state, id)) || (canReturn ? "station" : "c_station");
  const remaining = [
    !chapterTwoDeliveriesDone(state) ? `配達あと${DELIVERY_STOPS.length - delivered}件` : "",
    !visited.has("c_station") ? "会場未確認" : "",
  ].filter(Boolean).join("・");
  const owner = session;
  const destinations = portraitOnly() ? new Map() : null;
  const panel = destinations ? { actions: [], guide: "", unlock: "", ambient: session.mapAvailable ? MAP.day : "", hud: {
    day: chapterDay(state), money: yen(state.money).replace(/円$/, ""),
    lime: () => actions.perform(owner, openLimeFromMap),
    menu: () => actions.perform(owner, openMapMenu),
  } } : null;
  const info = destinations ? null : el("aside.map-info", { "aria-live": "polite" });
  let selected = null;
  const pins = [];
  const outingStops = knownCityOutings(state).map(spot => ({ ...spot, name: spot.label, outing: true }));
  const stops = [...STOPS.map(stop => ({ ...stop, ...(stop.id === "c_station" ? { y: CITY_HALL.y } : stop.id === "ageha" ? { y: 50 } : {}) })), CITY_SHOP, ...outingStops, { id: "station", name: "駅へ戻る", x: 15, y: 34 }];
  const progressText = () => deliveries?.accepted
    ? `配達 ${delivered} / 3 ・ 会場 ${visited.has("c_station") ? "確認済み" : "未確認"}`
    : `挨拶 ${visited.size} / ${STOPS.length}`;
  const returnNote = !visited.has("c_station") ? "県大会ホールの入口と搬入場所も確認しよう。"
    : !chapterTwoDeliveriesDone(state) ? "残りの包みを届けてから、スミさんへ報告しよう。" : deliveries?.accepted ? "三軒への配達と会場の確認を終えた。駅からtonariへ戻ろう。" : "会場までの道を覚えた。駅からtonariへ戻ろう。";
  const go = stop => perform(async () => {
    if (stop.id === "station") return returnHome();
    if (stop.id === "c_station" && hallUnavailable) return;
    if (stop.shop) {
      showHud(false);
      await openShop({ branch: "widehanga" });
      if (await mapBackground()) renderMap();
      return;
    }
    if (stop.id === "trpg_bar") {
      // 初日の夜は帰店の物語がある。昼の見学・部活設立は通常と同じ。
      await openTrpgBar({ nightBusy: () => true });
      if (await mapBackground()) renderMap();
      return;
    }
    if (stop.outing) {
      if (!await scene(stop.look, stop.previewUrl || MAP.day)) return;
      state.flags[`_ch2_looked_${stop.id}`] = true; save();
      if (await mapBackground()) renderMap();
      return;
    }
    return visit(stop);
  });
  const select = (stop, pin) => {
    selected = stop;
    if (ROOMS[stop.id]) void imageReady(ROOMS[stop.id], 15000);
    if (stop.id === "station" && canReturn) void imageReady(MAP.night, 15000);
    if (panel) {
      root.dataset.selectedSpot = pin.id;
      panel.actions = [];
      return;
    }
    for (const other of pins) { other.classList.toggle("sel", other === pin); other.setAttribute("aria-pressed", String(other === pin)); }
    const pending = deliveryPending(state, stop.id);
    const isStation = stop.id === "station";
    const details = [
      el("h2.mi-banner", { text: stop.name }),
      el("p.mi-desc", { text: isStation ? returnNote : stop.outing || stop.shop ? stop.dayOneDesc || stop.desc
        : stop.id === "c_station" ? (hallUnavailable ? CITY_HALL.unavailable : "C.STATIONと同じビルの県大会ホール。入口と搬入場所を確認する。")
        : pending ? "tonariから預かった包みを渡して、ご挨拶しよう。" : "顔を見て挨拶した店。中をのぞくこともできます。" }),
    ];
    if ((!isStation || canReturn) && !(stop.id === "c_station" && hallUnavailable)) details.push(el("button.mi-go", { type: "button", dataset: { test: test("go") }, disabled: session.busy,
      text: isStation ? "tonariへ戻る" : pending ? "配達して挨拶する" : stop.shop ? "仕入れに行く" : stop.outing ? "立ち寄る" : "ここへ行く", onclick: () => go(stop) }));
    info.replaceChildren(...details);
  };
  for (const stop of stops) {
    const done = deliveries?.done?.[stop.id];
    const isStation = stop.id === "station";
    const isHall = stop.id === "c_station";
    const blocked = isStation && !canReturn || isHall && hallUnavailable;
    const isDeliveryShop = !!ROOMS[stop.id];
    const spotId = isDeliveryShop ? (stop.shopId || `ch2_${stop.id}`) : isHall ? CITY_HALL.id : stop.id;
    const logo = isStation || isHall ? null : storeLogo(spotId, { width: 82, height: 46, mapPin: !!destinations });
    const hallIcon = isHall ? createFacilityIcon(CITY_HALL.facilityIcon, { decorative: true }) : null;
    const category = {
      station: "travel", c_station: "venue", ch2_shop: "shop", ch2_c_station: "shisha",
      ch2_aquarium: "aquarium", ch2_sento: "bath", trpg_bar: "game",
    }[stop.id] || "shisha";
    const pending = deliveryPending(state, stop.id);
    const objective = pending ? "配達先" : isHall && !visited.has(stop.id) ? "会場未確認" : "";
    const status = blocked ? (isHall ? CITY_HALL.unavailable : remaining)
      : pending ? "配達先" : done ? "お届け済み" : visited.has(stop.id) ? "確認済み" : stop.outing ? "教えてもらった場所" : "";
    const note = blocked ? status : objective;
    const speech = note ? `${stop.name}・${note}` : stop.name;
    if (destinations) {
      const pin = {
        id: spotId, name: stop.name, category, status, speech, summary: stop.dayOneDesc || "",
        objective, objectiveOrder: objective ? (pending ? 1 : 2) : Infinity,
        x: stop.x, y: stop.y, guide: stop.id === nextStop, off: blocked, people: [],
        storeSign: !!logo, artwork: hallIcon || logo, badge: objective ? "!" : "",
        activate: () => {
          if (!current(owner) || owner.busy || !root.isConnected || root.classList.contains("done")) return;
          if (selected === stop && !blocked) go(stop);
          else select(stop, pin);
        },
      };
      destinations.set(spotId, pin);
      continue;
    }
    const pin = el(`button.spot-pin.${isStation ? "pin-station" : "pin-store"}${logo ? ".branded" : ""}`, { type: "button", style: { left: `${stop.x}%`, top: `${stop.y}%` },
      dataset: {
        test: test(isStation ? "station" : `pin-${stop.id}`),
        read: String(visited.has(stop.id)), spot: spotId, storeSign: !!logo, destinationType: category,
        ...(stop.dayOneDesc ? { summary: stop.dayOneDesc } : {}),
        ...(objective ? { objective, objectiveOrder: pending ? 1 : 2 } : {}),
      },
      "aria-pressed": "false", "aria-label": speech,
      onclick: () => selected === stop && !blocked ? go(stop) : select(stop, pin) }, [
      el("div.pin-visual", [el("div.shield", [
        objective ? el("i.evt-badge", { text: "!", "aria-label": objective }) : null,
        el("div.ico", [isStation
          ? el("span.pin-symbol", { html: TRAIN_ICON_SVG })
          : hallIcon || logo || el("span", { text: stop.glyph || "", "aria-hidden": "true" })]),
      ])]),
      el("span.sub-label", { text: stop.name }),
      el("small.pin-status", { text: status }),
    ]);
    if (stop.id === nextStop) pin.classList.add("guide");
    if (blocked) pin.classList.add("off");
    pins.push(pin);
  }
  const deliveryOffer = async () => {
    if (!await scene("remake_ch2_delivery_offer", MAP.day)) return;
    acceptChapterTwoDeliveries(state); save();
    if (await mapBackground()) renderMap();
  };
  const root = el("main.map.ch2-shell.ch2-map.ch2-map-main", { class: session.mapAvailable ? "" : "is-map-missing", dataset: { test: test("map"), region: "widehanga", phase: session.mapAvailable ? "ready" : "unavailable" } });
  if (panel) {
    if (!deliveries) panel.actions.push({ label: "スミさんの配達メモ", run: () => actions.perform(owner, deliveryOffer) });
    bindDestinations(root, destinations, panel);
    layers.hud.replaceChildren();
    showScreen("map", root);
    showHud(true);
    return;
  }
  info.append(el("h2.mi-banner", { text: "配達しながら、街を知ろう" }),
    el("p.mi-desc", { text: deliveries?.accepted ? "三つの包みを届けて、会場を下見しよう。順番は自由で、代金も行動も使いません。行き先を選ぼう。" : "会場の確認と、新しい店へのご挨拶。行き先を選ぼう。" }));
  if (!deliveries) info.append(button("スミさんの配達メモ", "delivery-offer", deliveryOffer));
  root.append(
    el("div.map-pins", { "aria-label": `${CH2_CITY_NAME}の行き先` }, pins), info,
    el("aside.map-notice.ch2-route-note", [el("strong", { text: "進み具合" }), el("span", { text: progressText(), dataset: { test: test("route-progress") } })]),
  );
  if (!session.mapAvailable) root.append(el("div.map-notice.ch2-map-warning", { role: "status" }, [el("span", { text: "地図の絵を読み込めませんでした。行き先は選べます。" }), button("再読み込み", "retry-map", async () => { if (await mapBackground()) renderMap(); })]));
  showScreen("map", root);
  focus(nextStop === "station" ? "station" : `pin-${nextStop}`);
  layers.hud.replaceChildren(el("div.hud", [
    el("div.hud-card", [el("div.dc-main", [el("div.dc-area", { text: CH2_CITY_EN }), el("div.dc-day", [el("b", { text: chapterDay(state) }), el("small", { text: "/14" })]), el("div.dc-slot", { text: "配達" })]),
      el("div.dc-meta", [el("div.dc-row.money", [el("span", { text: "所持金" }), el("b", { text: yen(state.money) })])])]),
    el("div.hud-right", [
      el("button.hud-lime", { type: "button", title: "LIME", dataset: { test: test("lime") }, onclick: () => perform(openLimeFromMap) }, [el("span", { text: "LIME" }), el(`em.badge${unreadCount() ? ".single" : ""}`, unreadCount() ? [el("b.badge-number", { text: String(Math.min(unreadCount(), 99)) })] : [])]),
      el("button.hud-menu", { type: "button", dataset: { test: test("menu") }, onclick: () => perform(openMapMenu) }, [el("i"), el("span", { text: "MENU" })])]),
  ]));
  showHud(true);
}

// 第1章の日常と同じ全画面MENU。タイトルへ戻る前の保存は地図で行き先を選んでいるときだけ。
function openMapMenu() {
  const owner = session;
  return openMenu({ canSave: () => current(owner) && owner.scene === "map", current: () => current(owner), leave: () => {} });
}

// 日常と同じLIME。初日の地図で行き先を選んでいる時だけ開ける（誘いの予約は受けない）。
async function openLimeFromMap() {
  const owner = session;
  if (owner.scene !== "map" || layers.modal.classList.contains("show")) { toast("LIME は行き先を選んでいるときに開ける"); return; }
  state.flags._lime_opened = true;
  await openLime({});
  if (current(owner)) { save(); renderMap(); }
}

async function continuePreparation(loaded) {
  const owner = session;
  // 追加台本に失敗しても、初日の完了保存や翌日の日付を進めない。
  let runChapterTwoPreparation;
  try {
    owner.scene = "preparation-loading";
    const [mod] = await withSceneLoading(Promise.all([
      import("./ch2-preparation.js"), loadPreparationDialogues(loaded),
    ]), "街の台本を準備しています…");
    runChapterTwoPreparation = mod.runChapterTwoPreparation;
  } catch (error) {
    if (current(owner)) { console.error("[ch2 preparation]", error); renderError(error, continuePreparation); }
    return;
  }
  if (!current(owner)) return;
  document.body.classList.remove("ch2-city", "ch2-main");
  owner.scene = "preparation";
  showScreen("none", null);
  layers.screen.removeAttribute("aria-busy"); // 日常の地図は入力待ち。章のロード中として読み上げを止めない。
  await runChapterTwoPreparation();
  if (!current(owner)) return;
  await tournament();
}

async function tournament() {
  const owner = session;
  owner.scene = "tournament";
  showHud(false);
  const [mod] = await withSceneLoading(Promise.all([
    import("./ch2-tournament.js"), withMinigameStyles("tournament"),
  ]), "第2章の大会を準備しています…");
  if (current(owner)) await mod.runChapterTwoTournament();
}

function renderError(error, retry) {
  session.scene = "error";
  layers.hud.replaceChildren();
  showScreen("ch2-error", el("main.ch2-shell.ch2-error", { dataset: { test: test("error") } }, [el("div.ch2-error-card.panel", [
    el("h1", { text: "第2章を読み込めませんでした" }), el("p", { text: "通信を確認してください。最後に保存したところから再開できます。" }),
    el("div.ch2-actions", [button("もう一度試す", "retry", chapterRetryAction(error, retry), true), button("メニュー", "menu", openMenu)]),
  ])]));
  focus("retry");
}
