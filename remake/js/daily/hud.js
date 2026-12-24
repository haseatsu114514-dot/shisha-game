import { portraitOnly, mapPanel } from "../core/portrait-mode.js";
import { HOME_CITY_EN, currentCity } from "../core/city-locations.js";
// 日常パートの常時表示（日付・時間帯・所持金・体力・スマホ・MENU）。
// 「次の大会まで あと◯日」は左上カードに出さない（#3033・オーナー指示 2026-11-09。ラベルが印に
// 置き換わって何の日数か分からない、とのプレイテスト指摘）。出発前の「出発まで」・第5章の
// 「勝負の日まで」は大会の日程とは別の情報なので従来どおり出す（オーナー指示 2026-11-08）。
// 残り日数の計算自体は chapter-clock.js に残り、MENU や台詞の {daysLeft} でも従来どおり使う。
// 左上に DAY カード、右上に LIME と MENU。ステータスは全画面MENU（daily/menu.js）のタブへ移し、
// 五角形のステータスボタンは廃止した（DUI05）。未使用の火種の印は MENU の右上に出す。
import { el, yen, sleep } from "../core/util.js";
import { layers, gainCard } from "../core/ui.js";
import { on, emit } from "../core/bus.js";
import { mountMotion } from "../core/motion-frame.js";
import { SE } from "../core/audio.js";
import { state } from "../core/state.js";
import { staminaRatio, currentCondition, maxStamina } from "../core/stats.js";
import { conditionForRatio } from "../core/condition.js";
import { isRainy } from "./weather.js";
import { chapterDay, chapterDaysLeft, chapterFinalDay, chapterGoalLabel, departurePrep } from "../core/chapter-clock.js";
import { MAX_LEVEL, growthEnabled, growthView, gaugeInfo, hidaneTotal } from "../core/growth.js";
import { levelGrowth } from "../core/growth-mode.js";
import { levelPerks } from "../core/level-skills.js";
import { unclaimedAwardCount } from "../core/awards.js";
import { boardControl } from "./growth-board-session.js";
import { NODE_BY_ID } from "../core/growth-board.js";
import { boardPerks } from "../core/growth-effects.js";

// 体力バーは従来幅の半分から、成長による上限の増加に合わせて伸ばす。
const HUD_GAUGE_WIDTH = 120;
const MAX_BOARD_STAMINA = boardPerks(Object.keys(NODE_BY_ID)).stamina;

function staminaTrackWidth() {
  if (!growthEnabled()) return HUD_GAUGE_WIDTH; // 旧能力モードでは従来表示を保持。
  const bonus = maxStamina() - maxStamina({ forCondition: true });
  const limit = levelGrowth() ? levelPerks(MAX_LEVEL).stamina : MAX_BOARD_STAMINA;
  const progress = Math.min(1, Math.max(0, bonus / limit));
  return HUD_GAUGE_WIDTH * (1 + progress) / 2;
}

/** 章の最終日（大会・勝負の日）まであと何日か。決まっていなければ null。台詞の {daysLeft} もこれに一本化する */
export const daysLeft = () => chapterDaysLeft(state);

let dom = null;
let portrait = null;
const badgeNumber = n => n > 99 ? "99" : String(n || "");

// 地図・行動選びが必要とする値と操作だけを渡す。配達初日の地図は専用の HUD を持つ。
export function portraitHud() {
  return portrait && layers.hud.classList.contains("show") ? portrait : null;
}
let handlers = { phone: null, menu: null };
let recoveryTimer = null;
let pendingRecovery = null;
let recoveryFrame = 0;
function showRecovery({ before, after }) {
  if (!dom || after <= before) return;
  pendingRecovery = { before: Math.min(pendingRecovery?.owner === state ? pendingRecovery.before : before, before), owner: state };
  scheduleRecovery();
}
on("stamina-change", showRecovery);

// 就寝・会話の裏で増えた分は、街へ戻って本来のゲージが見えてから伸ばす。
function scheduleRecovery() {
  if (recoveryFrame || !pendingRecovery) return;
  recoveryFrame = requestAnimationFrame(() => {
    recoveryFrame = 0;
    if (pendingRecovery && pendingRecovery.owner !== state) pendingRecovery = null;
    if (!dom || !pendingRecovery || !layers.hud.classList.contains("show") ||
      document.body.dataset.screen !== "map" || document.body.classList.contains("vn-open") ||
      document.body.classList.contains("in-vn") || layers.modal.classList.contains("show") ||
      layers.wipe.classList.contains("black") || layers.wipe.classList.contains("cover") ||
      layers.fx.querySelector(".day-card")) return;
    const recovery = pendingRecovery;
    pendingRecovery = null;
    const fill = dom.stamina.querySelector("b");
    const target = `${Math.round(staminaRatio() * 100)}%`;
    if (state.stamina <= recovery.before) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) { fill.style.width = target; return; }
    fill.style.transition = "none";
    fill.style.width = `${Math.round(Math.min(recovery.before, state.stamina) / maxStamina() * 100)}%`;
    void fill.offsetWidth;
    fill.style.transition = "";
    fill.style.width = target;
    clearTimeout(recoveryTimer);
    dom.stamina.classList.remove("recovering");
    void dom.stamina.offsetWidth;
    dom.stamina.classList.add("recovering");
    const holder = dom.stamina;
    recoveryTimer = setTimeout(() => holder.classList.remove("recovering"), 1600);
  });
}

// 地図で行き先を選んでいる間だけ、M キーで MENU を開く（MENU の中では M・Esc で閉じる）。
// 地図と行動選びの縦ボタンには現在の章の操作を直接渡す。
export function useHudAction(id) {
  if (!layers.hud.classList.contains("show")) return;
  if (id === "menu") handlers.menu?.();
  else if (id === "lime") handlers.phone?.();
}

let menuKey = false;
function installMenuKey() {
  if (menuKey) return;
  menuKey = true;
  window.addEventListener("keydown", (e) => {
    if (e.repeat || e.ctrlKey || e.metaKey || e.altKey || (e.key !== "m" && e.key !== "M")) return;
    if (e.target?.closest?.("input, select, textarea, [contenteditable]")) return;
    const body = document.body;
    const map = document.querySelector("#screen .map:not(.done)");
    if (!layers.hud.classList.contains("show") || body.dataset.screen !== "map" || !map) return;
    if (layers.modal.classList.contains("show") || body.classList.contains("vn-open") || body.classList.contains("in-vn")
      || document.querySelector(".phone-overlay") || boardControl()) return;
    const menu = mapPanel(map)?.hud?.menu ?? portraitHud()?.menu;
    const button = layers.hud.querySelector(".hud-menu");
    if (!menu && !button) return;
    e.preventDefault();
    if (menu) menu(); else button.click();
  });
}

// initHud は章の開始や日常画面のたびに呼ばれる。前回の購読を外してから結び直し、ハンドラーを積み増さない
let busOffs = [];

export function initHud(h) {
  for (const off of busOffs) off();
  busOffs = [];
  clearTimeout(recoveryTimer);
  pendingRecovery = null;
  handlers = { ...handlers, ...h };
  const direct = portraitOnly();
  dom = null;
  portrait = null;
  recoveryObserver?.disconnect();
  if (direct) {
    layers.hud.replaceChildren();
    portrait = { menu: () => useHudAction("menu"), lime: () => useHudAction("lime"), unread: "" };
  } else mountHud();
  busOffs.push(on("hud", updateHud));
  busOffs.push(on("money", ({ delta }) => {
    if (!delta) return;
    // 所持金が動いたらコインの音（バイト代・手当・賞金・買い物・運賃など全部ここを通る）。
    // 続けて動く時や、店の売り買いが自分でも SE.money を呼ぶ時は、音の側（audio.js の minGap）が1回にまとめる。
    SE.money();
    if (!dom) return;
    const pop = el(`div.money-pop${delta < 0 ? ".minus" : ""}`, { text: `${delta > 0 ? "+" : "−"}${yen(Math.abs(delta))}` });
    dom.moneyRow.append(pop);
    setTimeout(() => pop.remove(), 1400);
  }));
  busOffs.push(on("level-up", (info) => announceGrowth("level", info)));
  busOffs.push(on("hidane-gift", (gift) => announceGrowth("gift", gift)));
  busOffs.push(on("awards-changed", () => { if (portrait || dom) updateAwardBadge(); }));
  installMenuKey();
}

function mountHud() {
  dom = {
    area: el("div.dc-area", { text: HOME_CITY_EN }),
    dayLabel: el("span.dc-day-label", { text: "日付" }),
    day: el("div.dc-day"),
    slot: el("div.dc-slot"),
    money: el("b"),
    left: el("b"),
    // 所持金・大会まで・体力のラベルは文字を残し（読み上げ・説明用）、画面では ¥・🏆・♥ の印に置き換える（CSS・#2853）
    leftLabel: el("span.dc-label", { text: "次の大会まで" }),
    stamina: el("div.hud-stamina", [el("span.dc-label", { text: "体力" }), el("div.hud-stamina-meter", { style: { flex: `0 0 ${HUD_GAUGE_WIDTH}px` } }, [el("i.hud-bar", [el("span.gauge-track", [el("b")])])])]),
    phone: el("button.hud-lime", { title: "LIME", "aria-label": "LIME", dataset: { test: "hud-phone" }, onclick: () => handlers.phone?.() }, [el("span", { text: "LIME" }), el("em.badge")]),
    // 経験値と次のレベルまで（SPEC 6.1a）。置き場所は情報カードの体力の下（REPORT P4・R5）
    exp: el("div.hud-exp", { hidden: true, dataset: { test: "hud-exp" } }, [
      el("span.hx-lv"), el("i.hud-bar.hx-bar", [el("b.hx-settled"), el("b.hx-today")]), el("small.hx-left"),
    ]),
    // 未使用の火種の印。火の色・個数入りで、LIME の未読の赤丸と区別する（REPORT P5・R6）
    hidane: el("em.hidane-badge", { hidden: true, dataset: { test: "hud-hidane" } }),
    // まだ受け取っていないアワードのご褒美の数。LIME の未読と同じ赤丸に数字（2026-12-04 オーナー「メニューに達成した数がlimeとかみたいに1とか2とか」）
    award: el("em.award-badge", { hidden: true, dataset: { test: "hud-award" } }),
    menu: el("button.hud-menu", { title: "MENU（M）", "aria-label": "MENU", dataset: { test: "hud-menu" }, onclick: () => handlers.menu?.() }, [el("i"), el("span", { text: "MENU" })]),
  };
  dom.menu.append(dom.hidane, dom.award);
  const moneyRow = el("div.dc-row.money", { title: "所持金" }, [el("span.dc-label", { text: "所持金" }), dom.money]);
  const root = el("div.hud", [
    el("div.hud-card", [
      el("div.dc-main", [dom.area, dom.dayLabel, dom.day, dom.slot]),
      el("div.dc-meta", [moneyRow, dom.goalRow = el("div.dc-row.goal", { dataset: { test: "hud-goal" } }, [dom.leftLabel, dom.left]), dom.stamina, dom.exp]),
    ]),
    el("div.hud-right", [dom.phone, dom.menu]),
  ]);
  dom.moneyRow = moneyRow;
  layers.hud.replaceChildren(root);
  recoveryObserver = new MutationObserver(scheduleRecovery);
  recoveryObserver.observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ["class", "data-screen"] });
}

/**
 * レベルが上がった・ご褒美の火種が届いた、その場の演出（SBD122。daily/levelup.js の短い札。操作は止めない）。
 * はじめて火種が入った時だけ、灯せる場所を一度カードで伝える。
 */
function announceGrowth(type, info = {}) {
  if (!growthEnabled() || (levelGrowth() && type !== "level")) return;
  const owner = state;
  void import("./levelup.js").then((m) => { if (state === owner) (type === "level" ? m.showLevelUp : m.showHidaneGift)(info); });
  if (!levelGrowth() && state?.flags && !state.flags._hidane_stock_notice && info.parts?.some((part) => part?.n > 0)) {
    const explain = () => {
      if (state !== owner || owner.flags._hidane_stock_notice) return;
      owner.flags._hidane_stock_notice = true;
      gainCard({ kind: "info", badge: "火", top: "HIDANE", main: "火種を手に入れた", sub: "観音堂で振り返ると、心得の盤に灯せる（時間は使わない）" });
    };
    // 縦スロットの当選看板が上にある間は、最初の案内カードを待たせる。
    if (layers.fx.closest('#stage[data-portrait-scene="reel"]') && layers.fx.querySelector(".reel-cutin.bonus")) {
      void import("./reel.js").then((m) => m.reelsIdle()).then(explain);
    } else explain();
  }
}

function updateGrowth() {
  const on = growthEnabled();
  dom.exp.hidden = !on;
  const view = on ? growthView() : null; // HUD は見るだけ。成長データが無くても作らない
  const total = view ? hidaneTotal(view) : 0;
  dom.hidane.hidden = !(total > 0);
  dom.hidane.textContent = badgeNumber(total);
  dom.hidaneCount = total;
  updateAwardBadge();
  if (!on) return;
  const g = gaugeInfo(view);
  dom.exp.querySelector(".hx-lv").textContent = `Lv.${g.level}`;
  dom.exp.querySelector(".hx-settled").style.width = `${Math.round(g.settled * 100)}%`;
  dom.exp.querySelector(".hx-today").style.width = `${Math.round(g.now * 100)}%`;
  const left = dom.exp.querySelector(".hx-left");
  // 「あと○」の数字は出さない（オーナー指示 2026-11-08「ゲージでわかる」）。数字は title / aria-label に残す。
  // 上限の「MAX」だけ文字で出す（レベルはその場で上がるので「Lv UP」の待ちは無い。SBD122）
  left.textContent = g.max ? "MAX" : "";
  left.hidden = !left.textContent;
  dom.exp.dataset.milestone = g.nextMilestone && !g.max ? "true" : "false";
  const leftText = g.max ? `Lv.${g.level} MAX` : `次のレベルまで EXP ${g.left}${g.nextMilestone ? "（次は節目。火種のご褒美がある）" : ""}`;
  dom.exp.title = leftText;
  dom.exp.setAttribute("aria-label", dom.exp.title);
}

export function showHud(v = true) {
  layers.hud.classList.toggle("show", v);
  if (v) updateHud();
}

/**
 * 章の側の読み方やミニゲーム（クラブSEAM の DJ など）は HUD を差し替えるので、終わったら日常ループの HUD を戻す。
 * 第3章・第4章の日常ループにある同じ形の関数と同じ動き（第5章の東京で使う）。
 */
export async function keepDailyHud(task) {
  const root = layers.hud.firstElementChild;
  try { return await task(); }
  finally {
    if (root && !root.isConnected) layers.hud.replaceChildren(root);
    showHud(true);
  }
}

export function updateHud() {
  if (!state) return;
  if (portrait) {
    const view = growthEnabled() ? growthView() : null;
    Object.assign(portrait, {
      day: String(chapterDay(state)), night: state.slot >= 1,
      money: Math.round(state.money).toLocaleString("ja-JP"),
      hasStamina: true, stamina: Math.round(staminaRatio() * 100),
      track: Math.round(staminaTrackWidth() / HUD_GAUGE_WIDTH * 1000) / 1000,
      health: conditionForRatio(staminaRatio({ forCondition: true })).health,
      hidane: badgeNumber(view ? hidaneTotal(view) : 0),
    });
    updateAwardBadge();
    return;
  }
  if (!dom) return;
  // 今いる街（第2章・第5章は flags._ch2_region。第5章は東京にも泊まれる・#2033。第3章の東京も同じ印・VOL03）
  const { id: areaId, en: areaEn, name: areaName } = currentCity(state);
  dom.area.dataset.region = areaId;
  dom.area.setAttribute("aria-label", areaEn);
  dom.area.replaceChildren(
    el("span.dc-area-full", { text: areaEn }),
    el("span.dc-area-short", { text: areaName }),
  );
  const finalDay = chapterFinalDay(state);
  const day = chapterDay(state);
  dom.dayLabel.title = finalDay === null ? `${day}日目` : `${finalDay}日間のうち ${day}日目`;
  dom.day.replaceChildren(...[el("b", { text: String(day) }), finalDay === null ? null : el("small", { text: `/${finalDay}` })].filter(Boolean));
  const night = state.slot >= 1;
  const rain = isRainy() ? "・雨" : "";
  // 昼・夜の札に、今日あと何回動けるかを入れる（「☀残り2」。地図の案内箱にあった一言をここへ統合・#2853）
  const tournament = state.phase === "tournament";
  const moves = night ? 1 : 2;
  dom.slot.textContent = tournament ? "大会当日" : state.slot >= 2 ? "帰宅"
    : `${isRainy() ? "☂" : night ? "☾" : "☀"}残り${moves}`; // 雨の夜は ☂（夜は札の色で分かる）
  const slotName = tournament ? "大会当日" : state.slot >= 2 ? "帰宅" : `${night ? "夜" : "昼"}${rain} ── 今日はあと${moves}回動ける`;
  dom.slot.title = slotName;
  dom.slot.setAttribute("aria-label", slotName);
  dom.slot.dataset.slot = night ? "night" : "day";
  // 画面では ¥ の印（CSS の ::before）が付くので、数字の後ろの「円」は読み上げ用にだけ残す（「¥ 34,000円」の二重を避ける・#3555）。
  dom.money.replaceChildren(Math.round(state.money).toLocaleString("ja-JP"), el("span.sr-only", { text: "円" }));
  // 残り日数の行: 大会まで（tournament）は出さない（#3033）。出発まで・勝負の日までは出す。
  const goal = departurePrep(state) ? "departure" : state.chapter === 5 ? "final" : "tournament";
  if (goal === "tournament") {
    dom.goalRow?.remove();
  } else {
    if (dom.goalRow && !dom.goalRow.isConnected) dom.stamina.before(dom.goalRow);
    dom.goalRow.dataset.goal = goal;
    dom.leftLabel.textContent = chapterGoalLabel(state);
    dom.goalRow.title = chapterGoalLabel(state);
    const left = daysLeft();
    dom.left.textContent = left === null ? "未定" : `あと${left}日`;
  }
  const r = staminaRatio();
  const condition = currentCondition();
  // ゲージは実残量。発病日の制作コンディションは従来どおり別に保持する。
  const health = conditionForRatio(staminaRatio({ forCondition: true })).health;
  dom.stamina.dataset.health = health;
  dom.stamina.title = `体力：${condition.label}。${condition.hint}。バーの長さは最大体力に対する残量、色は基礎体力に対する残量で決まる。`;
  dom.stamina.querySelector(".hud-bar").setAttribute("aria-label", dom.stamina.title);
  dom.stamina.querySelector("b").style.width = `${Math.round(r * 100)}%`;
  scheduleRecovery();
  dom.stamina.classList.toggle("low", health === "red");
  // 枠の長さと現在体力の割合は別。枠が伸びても回復させず、カード全体の幅も動かさない。
  const track = staminaTrackWidth();
  dom.stamina.querySelector(".hud-bar").style.width = `${track}px`;
  // 枠の長さの割合（盤の割り振り前 0.5 〜 1）。新版の縦持ちの上画面の帯（looks/vertical/map.js）が同じ割合で枠を伸ばす。
  dom.stamina.dataset.track = String(Math.round(track / HUD_GAUGE_WIDTH * 1000) / 1000);
  updateGrowth();
}

/** MENU の赤丸（受け取っていないアワードのご褒美の数）と、MENU の名前（火種の数と合わせて読み上げる）。 */
function updateAwardBadge() {
  const awards = unclaimedAwardCount();
  if (portrait) {
    portrait.awards = badgeNumber(awards);
    emit("vertical-hud");
    return;
  }
  dom.award.hidden = !(awards > 0);
  dom.award.textContent = badgeNumber(awards);
  const extras = [awards > 0 ? `受け取れるアワード ${awards}` : "", dom.hidaneCount > 0 ? `未使用の火種 ${dom.hidaneCount}` : ""].filter(Boolean);
  dom.menu.title = ["MENU（M）", ...extras].join("・");
  dom.menu.setAttribute("aria-label", extras.length ? `MENU（${extras.join("・")}）` : "MENU");
}

let recoveryObserver = null;

/** 未読件数を表示。従来の真偽値呼び出しにも互換対応する。 */
export function setPhoneBadge(unread) {
  const count = typeof unread === "number" ? unread : unread ? 1 : 0;
  if (portrait) {
    portrait.unread = badgeNumber(count);
    emit("vertical-hud");
    return;
  }
  if (!dom) return;
  const name = count ? `LIME（未読${count}件）` : "LIME";
  dom.phone.classList.toggle("has", count > 0);
  const badge = dom.phone.querySelector(".badge");
  badge.classList.toggle("single", count > 0 && count < 10);
  badge.replaceChildren(el("b.badge-number", { text: badgeNumber(count) }));
  if (count > 99) badge.append(el("small.badge-plus", { text: "+" }));
  dom.phone.title = name;
  dom.phone.setAttribute("aria-label", name);
}

/** 朝の家の画面で、就寝前の残量から回復後までゲージを伸ばす。 */
/** 朝の回復の一言。数字は出さず、眠った結果だけを言う（体力の量はゲージの伸びと色で見せる）。 */
function sleepRecoveryNote(after, maximum) {
  if (state.restDay?.illnessHealth) return "眠って、体力が少し戻った";
  return after >= maximum ? "ぐっすり眠って、体力が全快した" : "ぐっすり眠って、体力が回復した";
}

export async function presentSleepRecovery({ before, after }) {
  if (after <= before) return;
  pendingRecovery = null;
  const maximum = maxStamina();
  const note = sleepRecoveryNote(after, maximum);
  const fill = el("b", { style: `width:${Math.min(100, before / maximum * 100)}%` });
  // 月の印と一言で「眠って回復した」こと、左の「体力」でHUDの同じゲージだと分かるようにする。
  const panel = el("div.sleep-recovery", { dataset: { test: "sleep-recovery", health: conditionForRatio(after / maxStamina({ forCondition: true })).health }, role: "status" }, [
    el("p.sleep-note", [el("i.sleep-moon", { "aria-hidden": "true" }), el("span", { text: note })]),
    el("div.sleep-meter", [
      el("span.sleep-label", { text: "体力", "aria-hidden": "true" }),
      el("div.sleep-gauge", { role: "img", "aria-label": "睡眠で体力が回復している" }, [fill]),
    ]),
  ]);
  const mounted = mountMotion(panel, { portrait: true, host: layers.fx });
  await sleep(30);
  panel.classList.add("show");
  await sleep(160);
  fill.style.width = `${Math.min(100, after / maximum * 100)}%`;
  panel.querySelector(".sleep-gauge").setAttribute("aria-label", "睡眠で体力が回復した");
  // 伸び切ったあと、一言を読み終えるまで残す。
  await sleep(1150);
  panel.classList.remove("show");
  await sleep(180);
  mounted.remove();
}
