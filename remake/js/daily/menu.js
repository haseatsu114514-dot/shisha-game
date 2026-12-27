import { CH2_NIGHTS } from "../chapters/ch2-story-data.js";
import { deliveryPending, chapterTwoDeliveriesDone } from "../chapters/ch2-deliveries.js";
import { giftCase } from "../looks/vertical/keepsakes.js";
import { renderObject } from "../core/atelier.js";
// 全画面MENU（DUI03・#2097。設計 docs/design/daily-ui-menu-design.md §4）。
// 手帳／人間関係／持ち物／育成。盤を灯すときは既存の盤の確定・保存を使う。
// 「システム」タブは撤去した（#4871 オーナー決定 2026-12-06）: 設定はタブ列の下の固定の札、タイトルへ戻るは
// 離れた位置の独立したボタン（保存の確かめ方は従来どおり）。大会の規則・DAY2の案内は MENU から外した（スロットノートは人間関係タブの図鑑の並びへ移した・2026-12-09）
// （規則は C.STATION で読める。スロット本体と記録は残す）。常連図鑑・猫図鑑は人間関係タブの中から開く。
// 日常パート（calendar.js の runDaily）の HUD の MENU から開く。章別のMENUもここへ寄せていく。
import { portraitOnly, syncMeasurePark } from "../core/portrait-mode.js";
import { imgFileUrl } from "../core/img-file.js";
import { el as dom, yen } from "../core/util.js";
import { menuPart, menuPips } from "../looks/vertical/menu-sheet.js";
import { toolColors } from "../looks/vertical/tool-colors.js";
import { BOND_MOUTHPIECES, equipSkin, equipHandleSkin, equipSeries, ownsBondPair } from "../core/tool-skins.js";
import { shopGuideEl } from "./shop-guide.js";
import { layers, modal, heartRow, statBadge, ghostOut, toast } from "../core/ui.js";
import { SE } from "../core/audio.js";
import { emit } from "../core/bus.js";
import { DB, displayName, faceIconUrl } from "../core/data.js";
import { state, save, STAT_KEYS, STAT_JA } from "../core/state.js";
import { step, RANK_LABELS, affinityLevel, currentCondition, maxStamina } from "../core/stats.js";
import { nextStepProgress } from "../core/stat-progress.js";
import { chapterDay, chapterFinalDay, chapterDaysLeft, chapterGoalLabel } from "../core/chapter-clock.js";
import { cycleBadgeText } from "../core/cycle-display.js";
import { masteryLevel } from "../core/flavor-mastery.js";
import { HOBBY_GEAR } from "../core/hobby-gear.js";
import { homeTrials, trialDayLabel } from "../core/growth-memory.js";
import { levelGrowth } from "../core/growth-mode.js";
import { personalSkill, levelRewards, nextLevelSkill, levelSkillCount, knownLevelSkills, REVIEW_EXP } from "../core/level-skills.js";
import { MAX_LEVEL, growthEnabled, growthView, gaugeAt, hidaneTotal, openGrowthBoard } from "../core/growth.js";
import { BOARD_KEYS, BOARD_JA, BOARD_WHERE, statTotal, statCount, perkTotals, perkIcon } from "../core/growth-board.js";
import { returnToTitle } from "../scenes/saves.js";
import { isRainy } from "./weather.js";
import { shopClimate } from "./story-date.js";
import { bowlCapacity, formatForChapter } from "../craft/tournament-format.js";
import { EQUIPMENT_STYLES, equipmentStyle, matchingEquipmentStyle } from "../craft/equipment-style.js";
import { equipmentProductArt as productArt, flavorStock, ownedFlavorIds } from "./shop.js";
import { hasCoalTraining } from "../craft/coals.js";
import { coalChipText, coalChoices, coalsInStock, homeCoalsReady, HOME_SHISHA_COALS } from "../core/coal-stock.js";
import { equippedRigId, homeRigXp, isOwnedRig, ownedRigIds, rigChoices, rigStageName, SUMI_RIG } from "../core/home-rig-pick.js";
import { rigPerformance } from "../craft/rig-performance.js";
import { relationshipStatus, recentMemoryEcho, prepareRelationshipStatus } from "./relationship-status.js";
import { tierFx, STATUS_PEOPLE, giftNote, recipeDetails, recipeRatioText, recipeLeafName, ownRecipeDetails, ownRatioText, craftMemoRows, recipeTag } from "./status.js";
import { knownSamples, sampleBook } from "../core/recipe-book.js";
import { ownRecipes, sameMix, setSoulRecipe } from "../core/own-recipes.js";
import { keepOwnRecipe, renameOwn, removeOwn } from "./own-recipe.js";
import { unclaimedAwardCount } from "../core/awards.js";
import { chapterPlanner } from "./planner.js";
import { CONSUMABLES, activeConsumables, cannotUse, useConsumable } from "../core/consumables.js";
import { visitorBookEntry } from "../minigames/tetsuko-visitors.js";

// アワード（#4619）はタブの並びの下の札（.dm-awards）。押すとアワードの一覧（scenes/gallery.js の openAwards）を開き、閉じると MENU に戻る。
// 札にはまだ受け取っていないご褒美の数を LIME の未読と同じ赤丸で出す（2026-12-04 オーナー「アワードはメニューから見れるようにしたい
// そしてメニューに達成した数がlimeとかみたいに1とか2とか出したい」）。タブの数字キー（1〜4）・Q/E の巡回には入れない。
export const MENU_AWARDS = Object.freeze({ id: "awards", icon: "🏆", label: "アワード" });

export const MENU_TABS = Object.freeze([
  { id: "agenda", icon: "🗓︎", label: "手帳" },
  { id: "people", icon: "♥", label: "人間関係" },
  { id: "items", icon: "🎒", label: "持ち物" },
  { id: "status", art: "board", label: "育成" },
]);
// 設定はタブではなく、アワードの札の下に固定で置く札（#4871）。押すと設定を開き、閉じると MENU の元のタブへ戻る
export const MENU_CONFIG = Object.freeze({ id: "config", icon: "⚙", label: "設定" });

let busy = false;

// 各タブのデータ・操作は一つ。縦の時はシートにそのまま載せる部品だけを作る。
const el = (...args) => portraitOnly() ? menuPart(...args) : dom(...args);
const equipmentProductArt = (id, size) => productArt(id, size, { vertical: portraitOnly() });

/** タブの見出し。常に出していた説明・注意書きは見出し横の「?」に寄せ、押した時だけ見出しの下に開く（#2717〜#2719 の方針・2026-11-08 オーナー指示「説明の分量を減らす」）。
 *  lines が空なら「?」は出さない。開閉は体力の「?」と同じ（Esc でも閉じる）。 */
function tabHeading(title, lines, id) {
  const shown = lines.filter(Boolean);
  if (!shown.length) return [el("div.dm-heading", [el("h3", { text: title })])];
  const tip = el("div.dm-tab-help", { id: `dm-help-${id}`, hidden: true, dataset: { test: `menu-help-text-${id}` } }, shown.map((text) => el("p", { text })));
  const help = el("button.dm-help", { type: "button", text: "?", "aria-label": `${title}の説明`, "aria-expanded": "false", "aria-controls": `dm-help-${id}`,
    dataset: { test: `menu-help-${id}` }, onclick: () => {
      const open = tip.hidden;
      SE.click();
      tip.hidden = !open;
      help.setAttribute("aria-expanded", String(open));
    } });
  return [el("div.dm-heading", [el("h3", { text: title }), help]), tip];
}
// 初めて開くときだけ一覧と画像を作る。設定やレシピから戻るときは、スクロール位置を戻す前に開いていた分を作る。
function menuDetails(selector, summary, seen, key, contents, initiallyOpen = false) {
  const vertical = portraitOnly();
  const section = el(selector, [summary]);
  section.open = seen[key] ?? initiallyOpen;
  if (vertical && selector === "details.dm-reading-key") summary.classList.replace("rs-row", "rs-col");
  const sync = () => {
    seen[key] = section.open;
    summary.setAttribute("aria-expanded", String(section.open));
    if (section.open && !summary.nextElementSibling) section.append(...contents().filter(Boolean));
    if (vertical && !section.open && summary.nextElementSibling) section.replaceChildren(summary);
  };
  // toggle は次のタスクまで届かない。タップと同じ描画で中身と開閉表示を更新する。
  summary.addEventListener("click", event => {
    event.preventDefault();
    section.open = !section.open;
    if (vertical) SE.uiCursor?.();
    sync();
  });
  if (!vertical) section.addEventListener("toggle", () => {
    if (summary.getAttribute("aria-expanded") !== String(section.open)) sync();
  });
  sync();
  return section;
}

const pct = (v) => `${Math.round(Math.max(0, Math.min(1, v)) * 1000) / 10}%`;
const pips = (n, total, label) => portraitOnly() ? menuPips(n, total, label) : el("span.dm-pips", { role: "img", "aria-label": label },
  Array.from({ length: total }, (_, i) => el(`i${i < n ? ".on" : ""}`, { "aria-hidden": "true" })));

/**
 * 全画面MENUを開き、閉じるか選んだ操作が終わるまで待つ。戻り値は選んだ操作（閉じただけなら null）。
 * @param o.tab 最初に開くタブ（agenda / people / items / status）。指定がなければ手帳を開く
 * @param o.recipes 持ち物タブでレシピ帳を開いておく
 * @param o.canSave () => boolean。タイトルへ戻る前の保存ができる時か（日常では地図で行き先を選んでいる時）
 * @param o.current () => boolean。開いた場面がまだ続いているか（違えば操作を走らせない）
 * @param o.leave () => void。タイトルへ戻るときに再読み込みする直前の後片付け
 * @param o.saveRule セーブできる場面と再開地点の説明
 */
export async function openMenu({ tab = "agenda", recipes = false, canSave = () => true, current = () => true, leave = () => {}, saveRule = "" } = {}) {
  if (busy || !state || !layers.modal) return null;
  busy = true;
  const owner = state;
  const stillCurrent = () => state === owner && current();
  try {
    SE.uiDecide?.();
    const seen = { tab: MENU_TABS.some((t) => t.id === tab) ? tab : "agenda", recipes };
    for (;;) {
      const action = await showMenu(seen.tab, { saveOk: !!canSave(), saveRule, seen, stillCurrent });
      if (!action || !stillCurrent()) return null;
      // 手帳の「心得の盤」と育成の各能力は同じ盤を開く。閉じたら元のタブに戻る。
      if (action === "growth-board" || BOARD_KEYS.includes(action)) {
        if (canSave() && menuBoardAvailable()) await openGrowthBoard({ place: "menu", board: BOARD_KEYS.includes(action) ? action : null });
        if (!stillCurrent()) return action;
        continue;
      }
      if (action === "awards") {
        await (await import("../scenes/gallery.js")).openAwards(() => stillCurrent() && canSave());
        if (!stillCurrent()) return action;
        continue;
      }
      if (action === "floor-guest-book") {
        await (await import("../scenes/floor-guest-book.js")).openFloorGuestBook();
        if (!stillCurrent()) return action;
        continue;
      }
      // 交流の記録（#5332）。読み終えた好感度イベントの振り返り。閉じたら人間関係へ戻る
      if (action === "relationship-digests") {
        await (await import("../scenes/relationship-digests.js")).openRelationshipDigests(owner);
        if (!stillCurrent()) return action;
        continue;
      }
      if (action === "cat-visitor-book") {
        await (await import("../scenes/cat-visitor-book.js")).openCatVisitorBook(owner, stillCurrent);
        if (!stillCurrent()) return action;
        continue;
      }
      // スロノートは下段の札または図鑑の並びから。閉じたら元のタブに戻る
      if (action === "reel") {
        await (await import("./reel.js")).openNote();
        if (!stillCurrent()) return action;
        continue;
      }
      // 自分の一台（RCP01）: 名前をつける・変える・外す。閉じたらレシピ帳へ戻る
      if (action.own) {
        const done = action.own === "keep" ? await keepOwnRecipe(action.mix, { day: action.day })
          : action.own === "rename" ? await renameOwn(action.id) : await removeOwn(action.id);
        if (!stillCurrent()) return action;
        if (done && action.own === "remove") delete seen.recipe;
        // 保存できない場面では、反映だけして次の保存を待つ（装備の付け替えと同じ）
        if (done && canSave()) save();
        continue;
      }
      // 設定も MENU の中の一画面: 閉じたら元のタブへ戻る
      if (action === "config") {
        await (await import("../scenes/title.js")).openConfig({ closeLabel: "戻る" });
        if (!stillCurrent()) return action;
        continue;
      }
      await runAction(action, { canSave, current: stillCurrent, leave });
      return action;
    }
  } finally { busy = false; }
}

async function runAction(action, { canSave, current, leave }) {
  // タイトルへ戻る前の保存は安全な場面だけに限る（#638）。
  if (action === "title") await returnToTitle({ canSave, current, leave });
}

/** MENUボタンの中心（#modal の座標）。開閉の小さな開口の起点（#2688 A13）。ボタンが見えない画面では null */
function menuOrigin() {
  const button = layers.hud?.querySelector(".hud-menu"), host = layers.modal;
  if (!button || !host?.offsetWidth) return null;
  const b = button.getBoundingClientRect(), h = host.getBoundingClientRect();
  if (!b.width || !h.width) return null;
  const k = h.width / host.offsetWidth;
  return { x: Math.round((b.left + b.width / 2 - h.left) / k), y: Math.round((b.top + b.height / 2 - h.top) / k) };
}

function showMenu(initial, { saveOk, saveRule, seen = {}, stillCurrent }) {
  return new Promise((resolve) => {
    const owner = state;
    const previousFocus = document.activeElement;
    const tabs = new Map();
    let active = initial;
    const vertical = portraitOnly();
    const panel = vertical ? null : dom("div.dm-panel", { id: "dm-panel", role: "tabpanel", tabindex: "-1", dataset: { test: "menu-panel" } });
    const root = dom("div.dmenu", { role: "dialog", "aria-modal": "true", "aria-label": "メニュー", dataset: { test: "menu", tab: initial } });

    // 縦専用のときは #modal に空の目印だけを置く。タブ・戻る操作もキーから直接呼ぶ。
    const sheet = vertical ? { tall: false, head: [], body: [], foot: [], status: [], keys: [] } : null;
    const present = (rows, { page, loadout = null, full = false } = {}) => {
      if (!sheet) { panel.replaceChildren(...rows); return; }
      const [cover, vitals] = active === "agenda" ? summary() : [];
      const leave = !page && !loadout && leaveRow(choose, saveOk, saveRule, cover ? writingDesk(seen) : null);
      sheet.head = cover ? [{ built: [cover] }] : [];
      sheet.body = [{ built: [vitals, ...rows, leave].filter(Boolean) }];
      sheet.loadout = loadout;
      sheet.full = full;
      sheet.identity = loadout || page || active;
      sheet.restoreFocus = null;
      sheet.status[1] = MENU_TABS.find(t => t.id === active).label;
      for (const key of sheet.keys) if (key.pressed != null) key.pressed = key.id === `tab-${active}`;
      root.dataset.tab = active;
    };
    // 縦の手帳の部品は sheet- 付き。専用画面のボタンはそのまま載せている。
    const control = (container, name) => {
      const id = CSS.escape(name);
      return container?.querySelector(`:is([data-test="sheet-${id}"], [data-test="${id}"]):not([hidden] *)`);
    };
    const focusItem = (name, confirmed = false) => {
      const focus = container => {
        const target = control(container, name);
        if (confirmed) target?.classList.add(vertical ? "s-dm-confirmed" : "dm-confirmed");
        target?.focus({ preventScroll: true });
      };
      if (sheet) sheet.restoreFocus = focus;
      else focus(panel);
    };

    const finish = (value) => {
      // 切り替え途中の連打で、次に開いた設定などの小窓を消さない。
      if (!root.isConnected) return;
      window.removeEventListener("keydown", onKey, true);
      // 閉じるときは、紙の面がMENUボタンへ縮みながら消える（開いたときの逆）。ボタンが無い画面ではふつうに消える
      const origin = !vertical && menuOrigin();
      if (!vertical) ghostOut([...layers.modal.childNodes], origin ? [{ opacity: 1, transform: "none" }, { opacity: 0, transform: "scale(.82)" }] : [{ opacity: 1 }, { opacity: 0 }], origin ? 200 : 160, { origin, box: ".dm-sheet" });
      layers.modal.classList.remove("show");
      layers.modal.replaceChildren();
      syncMeasurePark();
      if (previousFocus?.isConnected) previousFocus.focus({ preventScroll: true });
      resolve(value);
    };
    const rememberPosition = () => ({
      panel: panel?.scrollTop || 0,
      portrait: document.querySelector('.vt-sheet-pane[data-kind="menu"] .rs-body')?.scrollTop || 0,
    });
    const restorePosition = (position) => {
      if (sheet) { sheet.scroll = position?.portrait || 0; return; }
      panel.scrollTop = position?.panel || 0;
      panel.dataset.portraitScroll = String(position?.portrait || 0);
    };
    const choose = (value) => {
      seen.position = rememberPosition();
      SE.uiDecide?.();
      finish(value);
    };
    const close = () => { SE.cancel(); finish(null); };

    const show = (id, { focus = false } = {}) => {
      if (active !== id) {
        delete seen.recipe;
        delete seen.consumableIds;
      }
      active = id;
      seen.tab = id;
      if (!vertical) root.dataset.tab = id;
      for (const [key, button] of tabs) {
        const on = key === id;
        button.classList.toggle("on", on);
        button.setAttribute("aria-selected", String(on));
        button.tabIndex = on ? 0 : -1;
      }
      panel?.setAttribute("aria-labelledby", `dm-tab-${id}`);
      const draw = () => present(render(id).filter(Boolean), { page: seen.recipe ? "recipe" : null });
      draw();
      const pending = id === "people" && prepareRelationshipStatus();
      if (pending) {
        void pending.then(changed => {
          if (changed && state === owner && root.isConnected && active === id) draw();
        });
      }
      restorePosition();
      if (focus) tabs.get(id)?.focus({ preventScroll: true });
    };

    // レシピの詳細から設定などへ寄っても、同じページに戻す。
    const recipePage = (recipe) => {
      const back = el("button.dm-btn.dm-back", { type: "button", text: "‹ レシピ帳に戻る", dataset: { test: "recipe-back" }, onclick: () => {
        SE.cancel();
        delete seen.recipe;
        show("items");
        focusItem(`recipe-${recipe.id}`);
        restorePosition(seen.recipeListPosition);
      } });
      if (!recipe.mix) return el("div.dm-recipe", [back, recipeDetails(recipe, el)]);
      const act = (own, text) => el("button.dm-btn", { type: "button", text, dataset: { test: `own-recipe-${own}` },
        onclick: () => choose({ own, id: recipe.id }) });
      // 詳細を開いたまま選び直せる。保存できない場面では、ほかのレシピ編集と同じく次の保存を待つ。
      const soul = el("button.dm-btn.dm-soul", { type: "button", dataset: { test: "own-recipe-soul" }, onclick: () => {
        if (state !== owner || !root.isConnected || !setSoulRecipe(owner, recipe.soul ? null : recipe.id)) return;
        SE.select();
        recipe.soul = !recipe.soul;
        showSoul();
        if (saveOk) save();
      } });
      const showSoul = () => {
        soul.textContent = recipe.soul ? "魂の一台を解除" : "魂の一台にする";
        soul.setAttribute("aria-pressed", String(!!recipe.soul));
      };
      showSoul();
      return el("div.dm-recipe", [back, ownRecipeDetails(recipe, el),
        el("div.dm-soul-choice", [soul, el("p.dm-note", { text: "同じ配合で仕上げると総合評価が少し上がる。選べるのは一台だけ。" })]),
        el("div.dm-own-actions", [act("rename", "名前を変える"), act("remove", "レシピ帳から外す")])]);
    };
    const openRecipe = (id) => {
      seen.recipeListPosition = rememberPosition();
      seen.recipe = id;
      show("items");
      focusItem("recipe-back");
    };

    const openConsumable = (item, quickButton = null) => {
      if (!stillCurrent() || !root.isConnected || active !== "items") return;
      if (!quickButton) SE.click();
      const position = rememberPosition();
      const finishItem = use => {
        // 前の確認ボタンの連打や、ロード・タブ移動の後に届いた操作は無効。
        if (!stillCurrent() || !root.isConnected || !view.isConnected) return;
        if (sheet && sheet.identity !== (quickButton ? "items" : "consumable")) return;
        const used = use && useConsumable(item);
        if (used) {
          if (saveOk) save();
          SE.select();
          // 連続で使っても、通知を積み上げて次のボタンを隠さない。
          layers.toasts.querySelector(".toast.consumable")?.remove();
          toast(`${item.name}　${item.effect}`, { kind: "consumable", detail: `「${item.message}」`, ms: 3400 });
        } else {
          SE.cancel();
          if (use) toast(cannotUse(item));
        }
        show("items");
        restorePosition(position);
        const target = quickButton && !cannotUse(item) ? "quick-use" : "consumable";
        focusItem(`${target}-${item.id}`, used);
      };
      const view = quickButton || consumableDetail(item, finishItem);
      if (quickButton) return finishItem(true);
      present([view], { page: "consumable" });
      restorePosition();
      focusItem("consumable-cancel");
    };

    const openMyShisha = async ({ currentTarget: button }) => {
      const list = sheet.body;
      const current = () => state === owner && root.isConnected && button.isConnected && sheet.body === list;
      if (button.disabled || !current()) return;
      const position = rememberPosition();
      button.disabled = true;
      SE.uiDecide?.();
      try {
        const { myShisha } = await import("../looks/vertical/my-shisha.js");
        if (!current()) return;
        const view = myShisha(owner, () => {
          if (state !== owner || !root.isConnected || !view.isConnected || sheet.identity !== "my-shisha") return;
          SE.cancel();
          show("items");
          restorePosition(position);
          focusItem("my-shisha-open");
        });
        present([view], { page: "my-shisha", full: true });
        restorePosition();
        focusItem("my-shisha-close");
      } catch (error) {
        if (!current()) return;
        console.error(error);
        button.disabled = false;
        toast("マイシーシャを開けませんでした。もう一度お試しください。", { kind: "warn" });
      }
    };

    const openGear = async type => {
      if (vertical) SE.uiDecide?.();
      const listPosition = rememberPosition();
      const list = sheet?.body;
      const host = vertical ? null : el("section.dm-card.dm-loadout-picker");
      let loadout;
      const back = (confirmed = false) => {
        show("items");
        restorePosition(listPosition);
        focusItem(`menu-slot-${type}`, confirmed);
      };
      const backButton = (label, action, test) => el("button.dm-btn", {
        type: "button", text: label, dataset: { test }, onclick: action,
      });
      const equip = chosen => {
        if (state !== owner || (sheet ? !root.isConnected || sheet.loadout !== loadout : !host.isConnected)) return;
        if (type === "rig" && !chosen) delete owner.equip.rig;
        else {
          if (type === "rig" && !isOwnedRig(owner, chosen)) return;
          owner.equip[type] = chosen;
        }
        // 営業中など保存できない場面では、装備を反映して次の保存を待つ。
        if (saveOk) save();
        if (type === "rig") emit("hud"); // 自室で台を替えたら背景も更新する。
        back(true);
      };
      const goBack = () => backButton("‹ 装備欄に戻る", () => back(), "menu-gear-back");
      const detail = vertical ? null : el("section.dm-compare", { hidden: true });
      if (!vertical) panel.replaceChildren(goBack(), host, detail);
      restorePosition();

      // 装備の候補は実物の選択肢と同じ所持品・適合判定。縦は札に直接渡し、決定まで装備を変えない。
      const select = id => { SE.select(); equip(id); };
      const showChoices = () => {
        if (sheet) present([], { loadout });
        else { detail.hidden = true; host.hidden = false; }
        restorePosition();
      };
      if (type === "rig") {
        const current = equippedRigId(owner);
        const choices = rigChoices(owner).map(id => {
          const item = DB.equipById[id];
          const info = rigPerformance(id);
          return {
            item, art: () => equipmentProductArt(id), desc: info.hint, select: () => select(id),
            badge: id === current ? owner.equip.rig ? "装備中" : "自動" : null,
          };
        });
        if (sheet) {
          loadout = { choices, back: () => back(), auto: () => equip(null) };
          showChoices();
          return;
        }
        const options = choices.map(({ item, art, badge, desc, select }) =>
          el("button.opt", { type: "button", dataset: { test: `opt-${item.id}` }, onclick: select }, [
            art(), badge ? el("span.opt-badge", { text: badge }) : null,
            el("b", { text: item.name }),
            el("span.equipment-family", { text: `${rigStageName(item.id)}　／　家での熟練度 ＋${homeRigXp(item.id)}` }),
            el("small", { text: desc }),
          ]));
        host.append(el("div.opt-grid", options));
        if (owner.equip.rig) host.append(backButton("自動に戻す", () => equip(null), "menu-rig-auto"));
        return;
      }
      const [{ pickEquipment, equipmentChoices }, { equipmentComparisons }] = await Promise.all([
        import("../craft/steps.js"), import("../looks/vertical/craft/equipment.js"),
      ]);
      if (state !== owner || (sheet ? !root.isConnected || sheet.body !== list : !host.isConnected)) return;
      // 持ち物だけの試算。今の大会と同量の葉で機材を比べる。
      const cs = { mode: "practice", tournamentFormat: formatForChapter(owner.chapter),
        equip: { ...owner.equip }, rokuroPieces: owner.flags?._rokuro_pieces };
      const compare = (title, candidates, details) => {
        const estimates = equipmentComparisons(cs, candidates);
        const rows = estimates.map(estimate => comparisonRow(estimate, cs.equip[type]));
        const guides = () => {
          const body = details();
          // 各機材の使いどころも、対応サイズ等と一緒に必要な時だけ開く。
          [...body.firstElementChild.children].forEach((section, i) => {
            const { item, note } = estimates[i];
            if (sheet && (item.id === "silicone_bowl" || item.id === "amaburst_hms")) {
              section.firstElementChild.after(el("p", { text: item.id === "silicone_bowl" ? "〈月白〉はシリコンボウルと同じ器" : "〈星火〉はアマバーストと同じ機材" }));
            }
            if (item.family) section.append(el("p", { text: note }));
          });
          return [body];
        };
        const parts = [
          el("div.dm-compare-heading", [
            el("b", { text: title }),
            backButton("選択に戻る", showChoices, "setup-compare-close"),
          ]),
          el("p.dm-compare-key", { text: `晴れ・葉${bowlCapacity(cs, 12)}g・炭3個・8分　▲▼ 装備中比` }),
          el("p.dm-compare-key", { text: "交換は「選択に戻る」→「装備」" }),
          el("ul.dm-compare-rows", rows),
          menuDetails("details.dm-compare-details",
            el("summary.dm-btn", { text: "機材ごとの詳細", dataset: { test: "menu-compare-details" } }),
            {}, "guides", guides),
        ];
        if (sheet) {
          present([goBack(), el("section.dm-compare", parts)], { page: "compare" });
          focusItem("setup-compare-close");
        } else {
          host.hidden = true;
          detail.hidden = false;
          detail.replaceChildren(...parts);
          detail.querySelector("button")?.focus({ preventScroll: true });
        }
        restorePosition();
      };
      if (sheet) {
        const { owned, options, title, details } = equipmentChoices(cs, type);
        loadout = {
          choices: options.map(({ value, desc, badge, disabled }) => ({
            item: DB.equipById[value], desc, badge, disabled, art: () => equipmentProductArt(value), select: () => select(value),
          })),
          back: () => back(),
          compare: () => compare(title, owned, () => details({ create: menuPart, guide: shopGuideEl, showArt: false })),
        };
        showChoices();
        return;
      }
      equip(await pickEquipment(host, cs, type, ({ title, body }) => {
        const candidates = [...host.querySelectorAll(".opt-grid > button")].map(b => DB.equipById[b.dataset.test.slice(4)]);
        compare(title, candidates, () => body);
      }));
    };

    // セットも個別の変更と同じく、一回の操作につき保存と決定音は一度だけ。
    const changeColor = (tool, id) => {
      if (state !== owner || !root.isConnected) return false;
      const applied = typeof tool === "function" ? tool()
        : tool === "series" ? equipSeries(owner, id)
        : tool === "handle" ? equipHandleSkin(owner, id) : equipSkin(owner, tool, id);
      if (!applied) return false;
      if (tool === "rig" || tool === "series") emit("hud");
      SE.select();
      if (saveOk) save();
      return true;
    };
    const openBoard = saveOk && menuBoardAvailable() ? choose : null;
    const render = (id) => {
      if (id === "people") return peopleTab(choose, seen);
      if (id === "status") return statusTab(openBoard, seen);
      if (id === "items") {
        const recipe = seen.recipe && (ownRecipes(state, DB.flavorById).find(r => r.id === seen.recipe)
          || knownSamples(state, DB.recipes, DB.flavorById).find(r => r.id === seen.recipe));
        return recipe ? [recipePage(recipe)] : itemsTab(openRecipe, openGear, openMyShisha, openConsumable, seen, changeColor,
          (mix, day) => choose({ own: "keep", mix, day }));
      }
      return [openBoard ? boardShortcut(openBoard) : null, agenda(seen), loadout(seen, () => {
        SE.uiDecide?.();
        seen.shisha = true;
        show("items", { focus: true });
      })];
    };

    const onKey = (e) => {
      if (!root.isConnected) return;
      if (e.target?.closest?.("input, select, textarea, [contenteditable]")) return;
      const viewer = layers.modal.querySelector(".keepsake-viewer");
      if (e.key === "Escape" || e.key === "m" || e.key === "M") {
        e.preventDefault(); e.stopPropagation();
        if (e.repeat) return;
        if (viewer) { viewer.click(); return; }
        const body = sheet ? document.querySelector('.vt-sheet-pane[data-kind="menu"] .rs-body') : root;
        const help = body?.querySelector(sheet ? '.s-dm-help[aria-expanded="true"]' : '.dm-help[aria-expanded="true"]');
        if (help && e.key === "Escape") { help.click(); return; }
        const back = control(body, "my-shisha-close") || control(body, "setup-compare-close")
          || control(body, "consumable-cancel") || control(body, "recipe-back") || control(body, "menu-gear-back");
        if (back && e.key === "Escape") { back.click(); return; }
        close();
        return;
      }
      if (viewer) return;
      const index = MENU_TABS.findIndex((t) => t.id === active);
      const arrow = ["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(e.key) && e.target?.closest?.(".dm-tab");
      let next = null;
      if (e.key === "q" || e.key === "Q") next = index - 1;
      else if (e.key === "e" || e.key === "E") next = index + 1;
      else if (/^[1-9]$/.test(e.key) && Number(e.key) <= MENU_TABS.length) next = Number(e.key) - 1;
      else if (arrow) next = index + (e.key === "ArrowUp" || e.key === "ArrowLeft" ? -1 : 1);
      if (next === null || (e.repeat && !arrow)) return;
      e.preventDefault(); e.stopPropagation();
      const target = MENU_TABS[(next + MENU_TABS.length) % MENU_TABS.length].id;
      if (target !== active) SE.uiCursor?.();
      show(target, { focus: true });
    };

    const awardCount = unclaimedAwardCount();
    const awards = () => choose("awards");
    const cycle = cycleBadgeText(state);
    if (sheet) {
      sheet.status = [["メニュー", cycle].filter(Boolean).join("\n"), ""];
      sheet.keys = [
        ...MENU_TABS.map(({ id, label }) => ({
          id: `tab-${id}`, label, pressed: false,
          run() { if (active !== id) { SE.uiCursor?.(); show(id); } },
        })),
        { id: "tab-awards", label: MENU_AWARDS.label, badge: awardCount ? String(Math.min(awardCount, 99)) : "",
          name: awardCount ? `${MENU_AWARDS.label}（受け取れるご褒美 ${awardCount}）` : MENU_AWARDS.label,
          run: awards },
        ...(owner.reel?.installed ? [{ id: "tab-reel", label: "スロノート", run: () => choose("reel") }] : []),
        { id: "tab-config", label: MENU_CONFIG.label, run: () => choose("config") },
        { id: "close", label: "閉じる", run: close },
      ];
      root.verticalMenu = sheet;
      layers.modal.replaceChildren(root);
      layers.modal.classList.add("show");
      syncMeasurePark();
      window.addEventListener("keydown", onKey, true);
      show(initial);
      restorePosition(seen.position);
      return;
    }
    const tablist = el("div.dm-tabs", { role: "tablist", "aria-label": "メニューのタブ", "aria-orientation": "vertical" },
      MENU_TABS.map((t, i) => {
        const button = el("button.dm-tab", {
          type: "button", role: "tab", id: `dm-tab-${t.id}`, "aria-controls": "dm-panel",
          title: `${t.label}（${i + 1}）`, dataset: { tab: t.id, test: `menu-tab-${t.id}` },
          onclick: () => { if (active !== t.id) { SE.uiCursor?.(); show(t.id); } },
        }, [el("span.dm-icon", { "aria-hidden": "true" }, [t.art
          ? el("img", { src: imgFileUrl(`ui/menu-notebook/${t.art}.webp`), alt: "" }) : t.icon]), el("span.dm-label", { text: t.label })]);
        tabs.set(t.id, button);
        return button;
      }));
    // アワードの札（タブではなく、一覧を開くボタン）。見た目はタブにそろえ、受け取れるご褒美の数を赤丸で添える
    const awardsButton = el("button.dm-tab.dm-awards", {
      type: "button", title: awardCount ? `${MENU_AWARDS.label}（受け取れるご褒美 ${awardCount}）` : MENU_AWARDS.label,
      "aria-label": awardCount ? `${MENU_AWARDS.label}（受け取れるご褒美 ${awardCount}）` : MENU_AWARDS.label,
      dataset: { tab: MENU_AWARDS.id, test: "menu-awards" }, onclick: awards,
    }, [
      el("span.dm-icon", { text: MENU_AWARDS.icon, "aria-hidden": "true" }), el("span.dm-label", { text: MENU_AWARDS.label }),
      awardCount ? el("em.dm-badge", { text: awardCount > 99 ? "99" : String(awardCount), "aria-hidden": "true", dataset: { test: "menu-awards-badge" } }) : null,
    ]);

    root.append(
      el("div.dm-backdrop", { "aria-hidden": "true" }),
      el("section.dm-sheet", [
        el("nav.dm-side", [
          el("h2.dm-title", [el("span", { text: "メニュー" }), cycle ? el("small.dm-cycle", { text: cycle, dataset: { test: "menu-cycle" } }) : null]),
          tablist,
          awardsButton,
          owner.reel?.installed ? el("button.dm-tab.dm-reel", {
            type: "button", dataset: { tab: "reel", test: "menu-slot-note" }, onclick: () => choose("reel"),
          }, [el("span.dm-label", { text: "スロノート" })]) : null,
          // 設定（#4871）。見た目はアワードの札にそろえる
          el("button.dm-tab.dm-awards.dm-config", { type: "button", title: MENU_CONFIG.label, dataset: { tab: MENU_CONFIG.id, test: "menu-config" }, onclick: () => choose(MENU_CONFIG.id) }, [
            el("span.dm-icon", { text: MENU_CONFIG.icon, "aria-hidden": "true" }), el("span.dm-label", { text: MENU_CONFIG.label }),
          ]),
          leaveRow(choose, saveOk, saveRule),
        ]),
        el("header.dm-head", [
          summary(),
          el("button.dm-close", { type: "button", text: "ゲームへ戻る", dataset: { test: "menu-close" }, onclick: close }),
        ]),
        panel,
      ]),
    );
    layers.modal.replaceChildren(root);
    layers.modal.classList.add("show");
    syncMeasurePark();
    // MENUボタンの位置から広がって開く（#2688 A13）。押し判定と見た目がずれないよう、切り抜きではなく拡大で見せる。
    // 動きを減らす設定・2画面表示では、紙のシートの短いフェード（css/daily-menu.css）だけ
    const origin = menuOrigin();
    const paper = root.querySelector(".dm-sheet");
    if (origin && paper && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
      // 起点はシートの座標に直す（#modal 全体の座標 − シートの位置）
      const host = layers.modal.getBoundingClientRect(), box = paper.getBoundingClientRect(), k = host.width / layers.modal.offsetWidth || 1;
      paper.style.transformOrigin = `${origin.x - (box.left - host.left) / k}px ${origin.y - (box.top - host.top) / k}px`;
      paper.animate([{ opacity: 0, transform: "scale(.82)" }, { opacity: 1, transform: "none" }], { duration: 240, easing: "cubic-bezier(.16,1,.3,1)" });
    }
    window.addEventListener("keydown", onKey, true);
    show(initial, { focus: true });
    restorePosition(seen.position);
  });
}

// ---------------------------------------------------------------- 上の帯（HUDと同じ値の要約）
// MENU を開いている間は HUD を隠し、この帯だけで日付・残り日数・体力・所持金を見せる（#2859。css/daily-menu.css）。
// 体力の説明は常に出さず、横の「?」を押した時だけ帯の下に開く。

function summary() {
  const finalDay = chapterFinalDay(state);
  const left = chapterDaysLeft(state);
  const night = state.slot >= 1;
  const rain = state.phase !== "tournament" && state.slot < 2 && isRainy();
  const slot = state.phase === "tournament" ? "大会当日" : state.slot >= 2 ? "帰宅" : `${night ? "夜" : "昼"}${rain ? "・雨" : ""}`;
  const now = currentCondition();
  const capacity = maxStamina();
  const item = (label, value, cls, ...extra) => el(`span.dm-sum${cls}`, [el("small.dm-caption", { text: label }), value, ...extra]);
  const tip = el("p.dm-health-tip", { id: "dm-health-tip", hidden: true, dataset: { test: "menu-condition" } }, [
    el("b", { text: `体力 ${state.stamina} / ${capacity}（${now.label}）` }),
    ` ── ${now.hint}。眠ると回復し、外出すると行き先に応じて疲れる。バーは最大体力に対する残量、色は基礎体力に対する残量を示す。`,
  ]);
  const help = el("button.dm-help", { type: "button", text: "?", "aria-label": "体力の説明", "aria-expanded": "false", "aria-controls": "dm-health-tip",
    dataset: { test: "menu-condition-help" }, onclick: () => {
      const open = tip.hidden;
      SE.click();
      tip.hidden = !open;
      help.setAttribute("aria-expanded", String(open));
    } });
  const day = chapterDay(state);
  const parts = [
    el(`div.dm-cover.h-${now.health}`, { dataset: { test: "menu-cover" } }, [
      el("span.dm-chapter", { text: `第${state.chapter}章` }),
      item("DAY", el("b.dm-date", [String(day), finalDay === null ? null : el("small.dm-limit", { text: `/${finalDay}` })]), day >= 10 ? ".dm-day.dm-double" : ".dm-day"),
      el(rain ? "span.dm-sum.dm-slot.dm-rain" : "span.dm-sum.dm-slot", { text: slot }),
      item(chapterGoalLabel(state), el("b.dm-amber", left === null ? ["未定"] : ["あと", el("span.dm-days-left", { text: String(left) }), "日"]), ".dm-goal"),
    ]),
    el("div.dm-vitals", { dataset: { test: "menu-vitals" } }, [
      item("体力", el("b.dm-condition", { text: now.label }), `.dm-health.h-${now.health}`, help,
        el("span.dm-energy", { role: "meter", "aria-label": "体力", "aria-valuemin": 0, "aria-valuemax": capacity, "aria-valuenow": state.stamina })),
      item("所持金", el("b.dm-balance", { text: yen(state.money) }), ".dm-money"),
      tip,
    ]),
  ];
  return portraitOnly() ? parts : el("div.dm-summary", { dataset: { test: "menu-summary" } }, parts);
}

// ---------------------------------------------------------------- 手帳

function boardShortcut(openBoard) {
  return el("button.dm-board-link", { type: "button", dataset: { test: "menu-board" }, onclick: () => openBoard("growth-board") }, [
    el("img.dm-agenda-art", { src: imgFileUrl("ui/menu-notebook/board.webp"), alt: "" }),
    el("span", { text: "心得の盤" }),
    el("span.dm-board-stock", [el("small", { text: "火種合計" }), el("b", { text: String(hidaneTotal()) })]),
  ]);
}

function agenda(seen) {
  const plan = chapterPlanner(state, { nameOf: id => displayName(id, state) });
  const rows = [];
  const booked = new Set();
  const row = (date, label, time = "") => el("li.dm-appointment", [
    el("span.dm-when", [date, time ? el("span.dm-time", { text: `・${time}` }) : null]),
    el("strong", { text: label }),
  ]);
  for (const day of plan.days) {
    const date = day.today ? "今日" : day.date === state.day + 1 ? "明日" : day.calendar.label;
    const prior = rows.length;
    const bookings = new Map();
    for (const [slot, entries] of day.slots.entries()) {
      if (day.today && slot < state.slot) continue;
      for (const entry of entries) {
        if (entry.kind !== "booked") continue;
        const time = slot ? "夜" : "昼";
        bookings.set(entry.label, bookings.has(entry.label) ? "昼〜夜" : time);
      }
    }
    for (const [label, time] of bookings) rows.push(row(date, label, time));
    if (day.prep && state.chapter === 3 && day.number === chapterFinalDay(state)) {
      if (!state.flags._ch3_prep_clinic) rows.push(row(date, "耳鼻科の再診（自動で向かう）", "昼"));
      else if (!state.flags._ch3_prep_farewell) rows.push(row(date, "tonariへ（行動後に自動）", "夜"));
    }
    if (day.today && state.chapter === 2 && state.flags?._ch2_preparation_started) {
      if ([6, 7].includes(chapterDay(state)) && state.flags._ch2_read_ch2_ent_clinic && !state.flags._ch2_read_ch2_lingering_smell) {
        rows.push(row("DAY7まで", "スミさんに検査の報告（自動）", "夜"));
      }
      // 当日の固定予定だけ。話の題名は来店前に明かさない。
      const night = CH2_NIGHTS.find(n => n.day === chapterDay(state) && !n.schedule);
      const venue = { tonari: "tonari", naru: "KEMURIYA", ch2_c_station: "C.STATION 柚ヶ谷店" }[night?.pin];
      if (venue && !state.flags[night.doneFlag || `_ch2_night_${night.day}_done`]) rows.push(row(date, `${venue}へ（行動後に自動）`, "夜"));
    }
    if (day.goal && state.chapter === 1 && state.flags?._c_station_registered) rows.push(row(date, `大会「${plan.goal}」`));
    if (rows.length > prior) booked.add(day.date);
  }
  if (state.chapter === 2 && state.flags?._ch2_day1?.stage === "map") {
    const stops = { ageha: "MELTY PUFF", kumicho: "侠煙堂", kuraudo: "貴方ノ為ノ此ノ煙。" };
    for (const [id, name] of Object.entries(stops)) {
      if (deliveryPending(state, id)) rows.push(row("今日", `配達・${name}`));
    }
    if (!state.flags._ch2_city_visit_c_station) rows.push(row("今日", "下見・県大会ホール（トロフィーの印）"));
    else if (chapterTwoDeliveriesDone(state)) rows.push(row("今日", "駅からtonariへ戻る"));
  }
  const heading = el("summary.dm-btn.dm-agenda-heading", { dataset: { test: "menu-schedule" } }, [
    el("img.dm-agenda-art", { src: imgFileUrl("ui/menu-notebook/agenda.webp"), alt: "" }),
    el("span", { text: portraitOnly() ? "予定" : "これからの予定" }),
    el("small.dm-group-count", { text: `${rows.length}件` }),
  ]);
  const section = menuDetails("details.dm-card.dm-agenda", heading, seen, "schedule", () => [
    rows.length ? el("ul.dm-appointments", rows) : el("p.dm-empty", { text: "手帳に載る予定はまだありません。" }),
  ], true);
  section.dataset.test = portraitOnly() ? "sheet-menu-agenda" : "menu-agenda";
  if (!portraitOnly() || !plan.days.length) return section;
  const today = shopClimate(state);
  const date = el("summary.dm-btn.dm-agenda-heading", { dataset: { test: "menu-calendar" },
    "aria-label": `カレンダー　${today.label}・${today.name}　外気温${today.temperature}℃` }, [
    el("span", { text: today.label }),
    el("small.dm-temp", { text: `${today.name} ${today.temperature}℃` }),
  ]);
  const calendar = menuDetails("details.dm-calendar", date, seen, "calendar", () => [calendarPage(plan.days, booked)]);
  return el("div.dm-schedule", [calendar, section]);
}

// 手帳で見られるのは今日から章末まで。約束の印は予定欄と同じものだけ。先の天気や未読の出来事は出さない。
function calendarPage(days, booked) {
  const months = [...new Set(days.map(d => d.calendar.month))];
  let index = 0;
  const prev = dom("button", { type: "button", text: "前月", onclick: () => show(index - 1) });
  const next = dom("button", { type: "button", text: "翌月", onclick: () => show(index + 1) });
  const title = dom("b", { "aria-live": "polite" });
  const dates = dom("div.vt-dates");
  function show(i) {
    index = i;
    const rows = days.filter(d => d.calendar.month === months[i]);
    const first = rows[0].calendar;
    title.replaceChildren(`${first.month}月・${first.name}`, dom("span", { text: `${first.popular}が人気` }));
    prev.disabled = !index;
    next.disabled = index === months.length - 1;
    dates.replaceChildren(...Array.from("日月火水木金土", text => dom("small", { text })),
      ...rows.map(({ calendar, date, today, number, prep }) => dom("span", {
        text: String(calendar.day), style: { gridColumn: String(calendar.weekday + 1) },
        "aria-current": today ? "date" : null,
        "aria-label": [calendar.label, prep ? `出発前${number}日目` : `DAY ${number}`, booked.has(date) ? "予定あり" : ""].join(" "),
        class: booked.has(date) ? "booked" : "",
      })));
  }
  show(0);
  return dom("div.vt-month", [
    dom("div.vt-month-title", [prev, title, next]), dates,
    dom("div.vt-date-key", { text: "今日から章末まで　◆ 予定あり" }),
  ]);
}

// 主人公の机に大会のパスと旅先の記念品が増える。既存の章番号だけを参照する。
// 手帳が1画面に収まるよう、たたんでいる間は「タイトルへ戻る」と同じ段に並べる（縦だけ）。
function writingDesk(seen) {
  const phase = state.chapter >= 5 ? 3 : state.chapter >= 2 ? 2 : 1;
  const heading = el("summary.dm-btn.dm-agenda-heading", { dataset: { test: "menu-desk" } }, [
    el("img.dm-agenda-art", { src: imgFileUrl("atelier/journal.webp"), alt: "" }),
    el("span", { text: "自室の机" }),
  ]);
  return menuDetails("details.dm-card.dm-desk", heading, seen, "desk", () => [
    renderObject("desk-" + phase, "はじめの机"),
  ]);
}

/** 手帳では使用中の機材と自分の台を表示。変更は持ち物と同じ装備欄で行う。 */
function loadout(seen, goToItems) {
  const slots = Object.entries({ ...EQUIPMENT_SLOTS, charcoal: "炭" });
  if (ownedRigIds(state.owned).length) slots.push(["rig", "台"]);
  const heading = el("summary.dm-btn.dm-agenda-heading", { dataset: { test: "menu-loadout" } }, [
    el("img.dm-agenda-art", { src: imgFileUrl("ui/menu-notebook/shisha.webp"), alt: "" }),
    el("span", { text: "使用中の装備" }),
    el("small.dm-group-count", { text: "詳細" }),
  ]);
  return menuDetails("details.dm-card.dm-loadout", heading, seen, "loadout", () => [
    ...slots.map(([type, label]) => {
      const item = DB.equipById[type === "rig" ? equippedRigId(state) : state.equip?.[type]];
      return el("div.dm-gear-line", [
        item ? equipmentProductArt(item.id, 36) : el("span"),
        el("small", { text: label }),
        el("b", { text: item ? coalChipText(item) : "未装着" }),
      ]);
    }),
    el("button.dm-btn.dm-change", { type: "button", text: "装備を変更", dataset: { test: "menu-change" }, onclick: goToItems }),
  ]);
}

// ---------------------------------------------------------------- 育成

function menuBoardAvailable() {
  return !levelGrowth() && growthEnabled() && state.phase === "daily" &&
    (state.chapter > 1 || state.flags?._kannon_growth_intro_done);
}

function statusTab(openBoard, seen) {
  if (levelGrowth()) return levelStatus(seen);
  // 行をタップした時だけ、何に効くかをここに出す（タップの案内は「?」へ）
  const note = el("p.dm-note", { hidden: true, id: "dm-ability-effect" });
  const select = (row, text) => {
    SE.click();
    const open = row.getAttribute("aria-expanded") !== "true";
    for (const item of row.parentNode.querySelectorAll(".dm-row, .s-dm-row")) {
      item.classList.toggle(portraitOnly() ? "s-sel" : "sel", open && item === row);
      item.setAttribute("aria-expanded", String(open && item === row));
    }
    if (open) {
      note.textContent = text;
      row.after(note);
    }
    note.hidden = !open;
  };
  return [
    ...tabHeading(openBoard ? "育てる能力を選ぶ" : "能力の効果を見る", growthEnabled()
      ? ["レベルが上がると火種が増えます。", openBoard ? "火種でマスを灯すと、その能力が伸びます。" : "能力を選ぶと、どんな効果があるか読めます。"]
      : ["↑はこの章のはじめから伸びた能力。"], "status"),
    ...(growthEnabled() ? growthCards(select, openBoard, seen) : [statRows(select)]),
    note,
  ];
}

function levelMeter(gauge, left) {
  return el("section.dm-card.dm-level", { dataset: { test: "menu-level" } }, [
    el("div.dm-level-line", [el("span.dm-lv", [el("small", { text: "レベル" }), el("b", { text: String(gauge.level) })]), el("span.dm-level-left", { text: left })]),
    el("i.dm-gauge.dm-exp", { "aria-hidden": "true" }, [el("b.today", { style: { width: pct(gauge.now) } }), el("b.settled", { style: { width: pct(gauge.settled) } })]),
  ]);
}

// 次のレベルと次に狙える技を一緒に見せる。
function growthForecast(level, g, learned = false) {
  const { skills, stats, extras, reviews } = levelRewards(level - 1, level, g);
  const review = reviews?.[0];
  const skill = skills[0] || review;
  if (!skill && !stats.length) return null;
  const info = review ? `経験値＋${REVIEW_EXP}` : skill?.short ||
    [...stats.map(s => s.hint), ...extras.map(extra => extra.short)].join("。");
  const icon = !skill ? null : level === MAX_LEVEL ? "peak" : skill.id === "M-S1" ? "perk_dodge" : `skill_${skill.id}`;
  return el(icon ? "div.dm-forecast.dm-milestone" : "div.dm-forecast", [
    el("b.dm-at-level", { text: `Lv.${level}` }),
    el("div.dm-reward-info", [
      skill ? el("b", { text: learned ? `${skill.name}　習得済み` : `${skill.name}を${review ? "復習" : "習得"}` }) :
        el("div.dm-gains", stats.map(s => el("b", { text: s.label }))),
      info ? el("span", { text: info }) : null,
    ]),
    icon ? el("img", { src: imgFileUrl(`ui/growth_board/icons/${icon}.webp`), alt: "" }) : null,
  ]);
}

function levelOutlook({ level, max }, g) {
  if (max) return el("div.dm-perk.dm-forecasts", [growthForecast(level, g, true)]);
  const next = nextLevelSkill(level);
  const second = next && next.level > level + 1 ? next.level : level + 2;
  return el("div.dm-perk.dm-forecasts", [growthForecast(level + 1, g), growthForecast(second, g)]);
}

function levelStatus(seen) {
  const g = growthView();
  const gauge = gaugeAt(g.level, g.settledXp, g.xp);
  const { stats, extras } = levelRewards(1, g.level);
  const skills = knownLevelSkills(g);
  const friends = STATUS_PEOPLE.filter(id => {
    const skill = personalSkill(id);
    return state.met[id] && skill && (!skill.revealFlag || state.flags[skill.revealFlag] || g.nodes.includes(skill.id));
  }).sort((a, b) => affinityLevel(b) - affinityLevel(a));
  const detail = (subject, text) => el("div.dm-perk", [el("b", { text: subject }), el("span", { text })]);
  const group = (title, key, items, open = false) => menuDetails("details.dm-reading-key",
    el("summary.dm-btn", { text: title, dataset: { test: `menu-${key}` } }), seen, key, items, open);
  return [
    ...tabHeading("ステータスとスキル", ["レベルが上がると、能力が2つ伸びるか、スキルを1つ覚えます。",
      "覚えた技は条件がそろうと自動で効きます。装備や発動の操作は要りません。",
      "Lv.50で25の技が揃います。その後は10レベルごとに新しい技を、最高のLv.99で奥義を覚えます。",
      "ミニゲームでも初めて条件を達成すると経験値が入ります。斧投げなら10投でAランク以上を狙ってみましょう。",
      "交流の★は人間関係の♥と同じです。ライバルの技は交流が★5になると覚えます。対戦の勝敗は問いません。"], "status"),
    levelMeter(gauge, gauge.max ? "最高レベル" : `次のレベルまで 経験値 ${gauge.left}`),
    levelOutlook(gauge, g),
    stats.length ? group(`成長した能力　${stats.length}`, "perks", () => [
      el("section.dm-card.dm-attributes", stats.map(({ key, name, bonus, hint }) =>
        el("div.dm-attribute", [
          el("img", { src: imgFileUrl(`ui/growth_board/icons/${perkIcon(key)}.webp`), alt: "" }),
          el("div.dm-reward-info", [el("b", { text: name }), el("span", { text: hint })]),
          el("b.dm-stat-bonus", { text: bonus }),
        ]))),
      ...extras.map(extra => detail(extra.name, extra.short)),
    ], stats.length <= 4) : null,
    skills.length ? group(`レベルで覚えた技　${skills.length} / ${levelSkillCount}`, "known", () => skills.slice().reverse().map(skill =>
      detail(`${skill.level > g.level ? "引き継ぎ" : "Lv." + skill.level}　${skill.name}`, skill.short))) : null,
    friends.length ? group("交流★5で覚える技", "friends", () => [
      el("section.dm-card.dm-people", { role: "list" }, friends.map(id => lessonRow(id, g))),
    ], true) : null,
  ];
}

// 人間関係タブと同じ顔つきの行。効果だけその場で開く。
function lessonRow(id, g) {
  const skill = personalSkill(id);
  const rank = g.nodes.includes(skill.id) ? "習得済み" : `★${affinityLevel(id)} / 5`;
  const detail = el("div.dm-person-detail", { id: `dm-lesson-${id}`, hidden: true }, [
    el("p.dm-hint", { text: skill.text || skill.short }),
  ]);
  const row = el("button.dm-person", {
    type: "button", "aria-expanded": "false", "aria-controls": detail.id,
    onclick: () => {
      detail.hidden = !detail.hidden;
      row.setAttribute("aria-expanded", String(!detail.hidden));
    },
  }, [
    el("img.dm-face", { src: faceIconUrl(id), alt: "" }),
    el("span.dm-strong.dm-name", { text: displayName(id, state) }),
    el("span.dm-person-status", { text: skill.name }),
    el("span.dm-chip.lime", { text: rank }),
  ]);
  return el("div.dm-person-item", { role: "listitem" }, [row, detail]);
}

/** 心得の盤を使う時（SPEC 6.1）: Lv と EXP、火種、才能・感覚・理論の横ゲージ。三角・五角形のグラフは出さない（DUI03・04） */
function growthCards(select, openBoard, seen) {
  const g = state.growth && typeof state.growth === "object" ? state.growth : null; // 見るだけ。無ければ作らない
  const gauge = g ? gaugeAt(g.level, g.settledXp, g.xp) : gaugeAt(1, 0, 0);
  const hidane = hidaneTotal(g);
  const lit = new Set(Array.isArray(g?.nodes) ? g.nodes : []);
  const left = gauge.max ? "最高レベル" : `次のレベルまで 経験値 ${gauge.left}`;
  const focus = { body: "体力と交流", sense: "火加減と呼吸", wisdom: "葉の扱い" };
  return [
    el("div.dm-grid.dm-grid-2", [
      levelMeter(gauge, left),
      el("section.dm-card.dm-hidane", { dataset: { test: "menu-hidane" } }, [
        el("div.dm-hidane-line", [el("span.dm-strong", { text: openBoard ? "使える火種" : "火種" }), el("b.dm-big.dm-amber", { text: String(hidane) })]),
      ]),
    ]),
    !openBoard && hidane > 0 ? el("p.dm-fire-help", { text: state.chapter === 1 && !state.flags?._kannon_growth_intro_done
      ? "物語が進むと、火種で能力を育てられます。" : "火種は地図で行き先を選ぶときに使えます。" }) : null,
    el(openBoard ? "section.dm-card.dm-board.dm-board-choices" : "section.dm-card.dm-board", [
      ...BOARD_KEYS.map((k) => {
        const count = statCount(k, lit), total = statTotal(k) || 1;
        const row = el(`button.dm-row.dm-board-row.b-${k}`, { type: "button", dataset: { test: `menu-board-${k}` },
          "aria-expanded": openBoard ? null : "false", "aria-controls": openBoard ? null : "dm-ability-effect",
          onclick: () => openBoard ? openBoard(k) : select(row, `【${BOARD_JA[k]}】${BOARD_WHERE[k]}`) }, [
          el("img.dm-board-art", { src: imgFileUrl(`ui/menu-notebook/${k}.webp`), alt: "" }),
          el("span.dm-strong.dm-board-name", { text: BOARD_JA[k] }),
          el("small.dm-board-focus", { text: focus[k] }),
          el("span.dm-board-bar", [
            el("i.dm-gauge", { "aria-hidden": "true" }, [el("b.settled", { style: { width: pct(count / total) } })]),
          ]),
          el("span.dm-count", { text: `${count} / ${total} マス` }),
        ]);
        return row;
      }),
    ]),
    menuDetails("details.dm-reading-key", el("summary.dm-btn", { text: "能力の詳細", dataset: { test: "menu-perks" } }),
      seen, "perks", () => BOARD_KEYS.map(k => {
        const effects = perkTotals(k, lit).filter(p => p.sum).map(p => p.text);
        return el("div.dm-perk", [
          el("b", { text: BOARD_JA[k] }),
          el("span", { text: effects.length ? effects.join("・") : BOARD_WHERE[k] }),
        ]);
      })),
  ];
}

/** 盤の公開前（GROWTH_BOARD=false）: 旧5能力の段と呼称を同じ紙の行で出す（設計 §4）。レーダーは出さない */
function statRows(select) {
  return el("section.dm-card.dm-stats", STAT_KEYS.map((k) => {
    const progress = nextStepProgress(k);
    const grown = state.stats[k] > (state.statsAtChapterStart?.[k] || 0);
    const row = el(`button.dm-row.dm-stat.s-${k}`, { type: "button", "aria-expanded": "false", "aria-controls": "dm-ability-effect", dataset: { test: `menu-stat-${k}` },
      onclick: () => select(row, `【${STAT_JA[k]}】${DB.statusTexts?.statPurpose?.[k] || ""}`) }, [
      // 行はボタンなので、札も span で置く（文字は報酬カードと同じ漢字1字）。
      portraitOnly() ? null : el("span.dm-badge", { text: statBadge(k).textContent, "aria-hidden": "true" }),
      el("span.dm-stat-main", [
        el("span.dm-stat-line", [
          // 読む順は 能力名 → 段位 → 丸（段の進み）。次の段までは右（狭い画面では下）の帯で続ける。
          el("span.dm-strong", { text: STAT_JA[k] }),
          el("span.dm-rank", { text: `${step(k)}段・${RANK_LABELS[k][Math.floor((step(k) - 1) / 2)]}` }),
          grown ? el("span.dm-up", { text: "↑", title: "この章で伸びた" }) : null,
          pips(step(k), 10, `${step(k)}段`),
        ]),
        el("span.dm-fx", { text: tierFx(k) }),
      ]),
      el(`span.dm-next${progress.capped ? ".capped" : ""}`, [
        el("small", { text: progress.label }),
        el("i.dm-gauge", { "aria-hidden": "true" }, [el("b.settled", { style: { width: `${progress.fill}%` } })]),
      ]),
    ]);
    return row;
  }));
}

// ---------------------------------------------------------------- 人間関係

function peopleTab(choose, seen) {
  const ids = STATUS_PEOPLE.filter((id) => state.met[id] || id === "sumi");
  const owned = (state.owned || []).map((id) => DB.equipById[id]).filter(Boolean);
  const rows = ids.map((id) => {
    const lv = affinityLevel(id);
    const lover = (state.lovers || []).includes(id);
    const relation = relationshipStatus(id);
    const face = faceIconUrl(id);
    const name = displayName(id, state);
    const detail = el("div.dm-person-detail", { id: `dm-person-detail-${id}`, hidden: seen.person !== id, dataset: { test: `menu-person-detail-${id}` } });
    const fillDetail = () => {
      if (detail.childElementCount) return;
      const memory = recentMemoryEcho(id);
      const hint = relation.hint;
      const gifts = owned.filter(e => e.gift?.from === id).map(e => e.name);
      if (ownsBondPair(state, id)) gifts.push(...BOND_MOUTHPIECES[id].map(tip => tip.name));
      if (memory) detail.append(el("p.dm-memory", { text: memory }));
      if (hint) detail.append(el("p.dm-hint", { text: hint }));
      if (state.chapter === 3 && state.flags._ch3_delivery_return && chapterDay(state) === 2 && ["ayatori", "steve", "volk"].includes(id)) {
        detail.append(el("p.dm-hint", { text: "配達は顔合わせ。お客として訪ねられるようになると、地図に店が出ます。" }));
      }
      if (state.chapter === 3 && id === "ayatori" && !lv && state.flags._ch3_read_ch3_ayatori_bakery) {
        detail.append(el("p.dm-hint", { text: "煙幕では♥が変わらない話もあります。パン屋の話は「交流の記録」の「置いてきた組」で振り返れます。" }));
      }
      if (gifts.length) detail.append(el("p.dm-gift", { text: `贈り物：${gifts.join("・")}` }));
      if (!detail.childElementCount) detail.append(el("p.dm-hint", { text: "まだ思い出は少ない。" }));
    };
    if (!detail.hidden) fillDetail();
    const row = el(`button.dm-person${lover ? ".lover" : ""}`, {
      type: "button", "aria-expanded": String(seen.person === id), "aria-controls": detail.id, dataset: { test: `menu-person-${id}`, person: id, relation: relation.kind },
      onclick: () => {
        const open = row.getAttribute("aria-expanded") !== "true";
        seen.person = open ? id : null;
        if (open) fillDetail();
        row.closest(".dm-people, .s-dm-people").querySelectorAll(".dm-person, .s-dm-person").forEach((r) => {
          const on = r === row && open;
          r.setAttribute("aria-expanded", String(on));
          r.nextElementSibling.hidden = !on;
        });
      },
    }, [
      face ? el("img.dm-face", { src: face, alt: "" }) : el("span.dm-face.ph", { text: [...name][0] || "?", "aria-hidden": "true" }),
      el("span.dm-strong.dm-name", { text: name }),
      el("span.dm-person-status", [
        portraitOnly() ? menuPips(lv, 5, lover ? "恋人（♥5）" : `好感度 ♥${lv}`, { heart: true, bond: lover })
          : heartRow(Array.from({ length: 5 }, (_, i) => i < lv ? 100 : 0), { className: "heart-row", bond: lover, label: lover ? "恋人（♥5）" : `好感度 ♥${lv}` }),
        el(`span.dm-chip.rel-${relation.kind}`, { text: relation.label }),
      ]),
      state.contacts?.includes(id) || state.flags?.[`_lime_contact_${id}`]
        ? el("span.dm-chip.lime", { text: "LIME交換済" }) : el("span.dm-chip.blank", { "aria-hidden": "true" }),
    ]);
    return el("div.dm-person-item", { role: "listitem" }, [row, detail]);
  });
  return [
    el("section.dm-card.dm-people", { role: "list", dataset: { test: "menu-people" } },
      rows.length ? rows : [el("p.dm-empty", { text: "出会った人がここに並びます。" })]),
    // 図鑑（#4871 オーナー決定: 常連図鑑は人間関係の中へ。図鑑と収集記録はそのまま）。開いて閉じると、このタブへ戻る
    el("section.dm-card.dm-books", { dataset: { test: "menu-books" } }, [
      el("div.dm-card-head", [el("span.dm-strong", { text: "図鑑・記録" })]),
      el("div.dm-system", [
        el("button.dm-btn.dm-sys", { type: "button", text: "交流の記録", dataset: { test: "menu-relationship-digests" }, onclick: () => choose("relationship-digests") }),
        el("button.dm-btn.dm-sys", { type: "button", text: "常連図鑑", dataset: { test: "menu-floor-guest-book" }, onclick: () => choose("floor-guest-book") }),
        visitorBookEntry(state) ? el("button.dm-btn.dm-sys", { type: "button", text: "猫図鑑", dataset: { test: "menu-cat-visitor-book" }, onclick: () => choose("cat-visitor-book") }) : null,
        // スロットを導入してから表示する（前はシステムタブにあった）
        state.reel?.installed ? el("button.dm-btn.dm-sys", { type: "button", text: "スロットノート", dataset: { test: "menu-reel" }, onclick: () => choose("reel") }) : null,
      ]),
    ]),
    menuDetails("details.dm-reading-key", el("summary.dm-btn", { text: "親しさの見方" }), seen, "peopleHelp", () => [
      state.chapter === 5 ? el("p", { text: "第5章で迎える節目でも、恋愛か友情かを選べる。前の章から持ち越した告白は、帰郷後の夜に。LIMEの「こちらから誘う」で、今日会える友達や恋人を確かめよう。" }) : null,
      el("p", { text: "♥は親しさ（好感度）。まずは街で相手を訪ねて、話を重ねよう。進み方は相手によって違う。恋愛・友情の分岐がある相手は♥3で方向を選ぶ。恋愛ルートでも、♥5で友達のままを選べる相手がいる。特別なイベントと贈り物がある相手は、どちらの道でも♥5で受け取れる。" }),
      el("p", { text: "恋愛ルートはまだ交際前で、付き合うと「恋人」に変わる。交際後はデートやLIMEで絆がLv5まで深まる。" }),
    ]),
  ];
}

// ---------------------------------------------------------------- 持ち物

function flavorRow(f) {
  const level = masteryLevel(state, f.id, DB.flavorById);
  return el("div.dm-flavor", { dataset: { test: `menu-flavor-${f.id}` } }, [
    el("span.dm-strong.dm-flavor-name", { text: f.short_name || f.name }),
    el("span.dm-grams", { text: `${flavorStock(f.id)}g` }),
    pips(level, 5, `熟練度 Lv.${level}`),
    el(level >= 5 ? "span.dm-mastery.mastered" : "span.dm-mastery", { text: level >= 5 ? "MAX" : `Lv.${level}` }),
  ]);
}

const EQUIPMENT_SLOTS = { bowl: "ハガル", hms: "ヒーマネ" };

function comparisonRow({ item, before, values }, currentId) {
  const stat = (label, i, unit) => {
    const change = values[i] - before[i];
    const arrow = change === 0 ? "" : change > 0 ? "▲" : "▼";
    return el("div.dm-compare-stat", [
      el("small", { text: label }),
      el("b", { text: `${i === 1 ? "+" : ""}${values[i]}${unit}` }),
      arrow ? el(`span.dm-compare-arrow${change > 0 ? ".up" : ".down"}`, { text: arrow }) : null,
    ]);
  };
  return el("li", [
    el("div.dm-compare-item", [
      equipmentProductArt(item.id, 48), el("b", { text: item.name }),
      item.id === currentId ? el("small.dm-current", { text: "装備中" }) : null,
    ]),
    el("div.dm-compare-stats", [
      stat("蒸らし後", 0, "%"), stat("一口で", 1, "%"),
      stat("適温幅", 2, "倍"), stat("冷却速度", 3, "%"),
    ]),
  ]);
}

function equipmentContents(openGear, seen) {
  const owned = (state.owned || []).map(id => DB.equipById[id]).filter(Boolean);
  const equip = state.equip || {};
  const bowl = DB.equipById[equip.bowl], hms = DB.equipById[equip.hms];
  const charcoal = DB.equipById[equip.charcoal];
  const rig = DB.equipById[equippedRigId(state)];
  const hasRig = isOwnedRig(state, rig?.id);
  const pair = matchingEquipmentStyle(bowl, hms);
  const other = owned.filter(item => !isOwnedRig(state, item.id) && (!EQUIPMENT_SLOTS[item.type] || !equipmentStyle(item)));
  const gifts = owned.filter(item => item.gift);
  const slot = (type, item) => el(`button.dm-btn.dm-equip-slot${type === "charcoal" ? ".dm-equip-coal" : ""}`, {
    type: "button", dataset: { test: `menu-slot-${type}` }, onclick: () => openGear(type),
  }, [
    el("small.dm-equip-kind", { text: type === "hms" ? "ヒーマネ（熱管理器）" : EQUIPMENT_SLOTS[type] || "炭" }),
    item ? equipmentProductArt(item.id, 48) : null,
    item && type !== "charcoal" ? el("b.dm-equip-model", [
      item.name.slice(0, -3), el("span.dm-model-end", { text: item.name.slice(-3) }),
    ]) : el("b", { text: coalChipText(item) || "未装着" }),
  ]);
  const types = menuDetails("details.dm-equip-types",
    el("summary.dm-btn", { text: "機材の種類・所持状況", dataset: { test: "menu-equipment-types" } }),
    seen, "equipmentTypes", () => [
      ...Object.entries(EQUIPMENT_SLOTS).map(([type, label]) => el("div.dm-equip-family", [
        el("b", { text: label }),
        el("div.dm-equip-catalog", EQUIPMENT_STYLES.map(style => {
          const items = owned.filter(item => item.type === type && equipmentStyle(item) === style);
          return el("div.dm-equip-type", [
            equipmentProductArt(style[type], 32),
            el("b", { text: style[type + "Name"] }),
            el("div.dm-equip-models", items.length ? items.map(item => el("small.dm-equip-model", {
              dataset: { test: `menu-equip-${item.id}` },
              text: equip[type] === item.id ? `${item.name}（使用中）` : item.name,
            })) : [el("small.dm-equip-model", { text: "未所持" })]),
          ]);
        })),
      ])),
      gifts.length ? el("div.dm-gifts", gifts.map(item => giftNote(item, el))) : null,
      hasCoalTraining(state.flags) && coalsInStock().some(id => !coalChoices().includes(id))
        ? el("p.dm-note", { text: "同じ形の炭は、PROがあれば候補はPROのみ。" }) : null,
    ]);
  return [
    el("div.dm-equip-pair", [slot("bowl", bowl), el("span.dm-equip-plus", { text: "＋" }), slot("hms", hms)]),
    pair ? el("p.dm-equip-match", { text: `組み合わせ効果　${pair.name}　${pair.hint}` }) : null,
    slot("charcoal", charcoal),
    hasRig && !homeCoalsReady(state) ? el("p.dm-note", { text: `家では同じ炭が${HOME_SHISHA_COALS}個必要。炭を替えるか、Dr.fookahで買い足そう。` }) : null,
    rig ? el("button.dm-btn.dm-equip-slot.dm-equip-rig", {
      type: "button", disabled: !hasRig, dataset: { test: "menu-slot-rig" }, onclick: () => openGear("rig"),
    }, [
      el("small.dm-equip-kind", { text: "台" }), equipmentProductArt(rig.id, 48),
      el("b", { text: rig.name }),
      el("small.dm-equip-model", { text: !hasRig ? "大会支給" : equip.rig ? "装備中" : "自動" }),
    ]) : null,
    types,
    other.length ? el("div.dm-chips", other.map(item => {
      const active = Object.values(equip).includes(item.id);
      return el(`span.dm-chip${active ? ".on" : ""}${item.gift ? ".gift" : ""}`, { dataset: { test: `menu-equip-${item.id}` } },
        [coalChipText(item), item.id === SUMI_RIG ? el("small", { text: "家専用" }) : active ? el("small.dm-in-use", { text: "使用中" }) : null]);
    })) : null,
  ];
}

// レシピ帳は、自分で名前をつけた「オリジナルレシピ」（新しい順）と、葉ごとに5件の「サンプルレシピ」（RCE08）。
// サンプルは、葉を手に入れると静かに載る。後から手に入れた葉を上に、葉ごとに折りたたむ。件数・達成率・新着の印は出さない。
// 言葉で探すと、両方からひとつの一覧で出す。検索語と開いた葉は、このメニューを閉じるまで。
function recipeBook(seen, openRecipe, card) {
  const row = r => el("button.dm-recipe-row", {
    type: "button", dataset: { recipe: r.id, test: `recipe-${r.id}` },
    onclick: () => { SE.click(); openRecipe(r.id); },
  }, [
    el("b", [r.name, r.mix && r.soul ? el("small.recipe-kind-tag.soul", { text: "★ 魂の一台" }) : null]),
    el("small.dm-recipe-ratio", [recipeTag(r, el), r.mix ? ownRatioText(r) : recipeRatioText(r)]),
  ]);
  const own = ownRecipes(state, DB.flavorById).reverse();
  const groups = sampleBook(state, DB.recipes, DB.flavorById).reverse();
  const cards = () => [
    card("オリジナルレシピ", [own.length ? el("div.dm-recipe-list", own.map(row))
      : el("p.dm-empty", { text: "家で組んだ一台に名前をつけると、ここに載る。" })], "menu-own-recipes"),
    card("サンプルレシピ", [
      el("p.dm-note", { text: "新しい系統の葉を手に入れると、サンプルレシピが5つ載る。数字は葉を混ぜる割合の目安。使わなくても、評価は変わらない。" }),
      ...groups.map(({ leaf, recipes }) => menuDetails("details.dm-leaf-samples",
        el("summary.dm-btn", { text: recipeLeafName(leaf), dataset: { test: `sample-leaf-${leaf}` } }),
        seen, `samples-${leaf}`, () => [el("div.dm-recipe-list", recipes.map(row))])),
    ], "menu-samples"),
  ];
  const all = [...own, ...groups.flatMap(group => group.recipes)];
  const list = el("div.dm-recipe-book", cards());
  if (all.length < 2 || !portraitOnly()) return [list];

  const search = dom("input.dm-recipe-search", {
    type: "search", placeholder: "名前や葉で探す", "aria-label": "レシピ名や葉の名前で検索",
    autocomplete: "off", value: seen.recipeQuery || "",
  });
  // ひらがなと半角カナも、葉の表記に合わせて全角カタカナで照合する。
  const normalize = str => str.normalize("NFKC").toLowerCase().replace(/[ぁ-ゖ]/g, c => String.fromCharCode(c.charCodeAt(0) + 0x60));
  let keys = null;
  const filter = () => {
    seen.recipeQuery = search.value;
    const words = normalize(search.value).trim().split(/\s+/).filter(Boolean);
    if (!words.length) return list.replaceChildren(...cards());
    keys ||= all.map(r => { const node = row(r); return { node, text: normalize(node.textContent) }; });
    const hits = keys.filter(({ text }) => words.every(word => text.includes(word))).map(({ node }) => node);
    list.replaceChildren(card("見つかったレシピ", [hits.length ? el("div.dm-recipe-list", hits)
      : el("p.dm-empty", { text: "この言葉に合う配合は見つからなかった。" })], "menu-recipe-hits"));
  };
  search.addEventListener("input", filter);
  if (search.value) filter();
  return [search, list];
}

function consumableHealth() {
  return el(`div.dm-health.h-${currentCondition().health}`, [
    el("span", { text: "今の体力" }),
    el("span.dm-energy", { role: "meter", "aria-label": "今の体力",
      "aria-valuemin": 0, "aria-valuemax": maxStamina(), "aria-valuenow": state.stamina }),
  ]);
}

function consumableDuration(item, current) {
  if (!item.duration) return null;
  return el("small.dm-item-duration", { text: current ? `${item.target} あと${current.remaining}回` : item.duration });
}

function consumableList(stock, active, open, seen) {
  // 最後の1個を使っても、連打中の指の下に別の品が移動しないよう行を残す。
  const ids = seen.consumableIds ||= new Set();
  for (const item of stock) ids.add(item.id);
  const items = CONSUMABLES.filter(item => ids.has(item.id));
  if (!items.length) return [el("p.dm-empty", { text: "消費アイテムは持っていません。" })];
  const row = item => {
    const count = state.ramuneStock[item.id] || 0;
    const current = active.find(a => a.id === item.id);
    const reason = cannotUse(item);
    const label = current ? "効果中" : !count ? "なし" : !reason ? "使う"
      : item.kind ? "併用不可" : state.phase === "tournament" ? "大会中" : "満タン";
    return el("div.dm-stock-row", [
      el("button.dm-consumable", {
        type: "button", dataset: { test: `consumable-${item.id}` }, onclick: () => open(item),
      }, [
        el("img.dm-item-art", { src: item.image, alt: "" }),
        el("span.dm-item-info", [
          el("b", { text: item.name }),
          el("small", { text: item.effect }),
          consumableDuration(item, current),
        ]),
        el("span.dm-item-qty", { text: `×${count}` }),
      ]),
      el("button.dm-quick-use", { type: "button", text: label, disabled: !!reason,
        "aria-label": `${item.name}　${current ? label : reason || label}`, dataset: { test: `quick-use-${item.id}` },
        onclick: event => open(item, event.currentTarget) }),
    ]);
  };
  return [
    // 案内も、行と同じく在庫が尽きるまでではなくタブを移るまで残す（連打中に行の位置を動かさない）。
    el("p.dm-note", { text: "使いたい品を押すと、効果を確認してから使えるよ。" }),
    el("div.dm-stock", [items.some(item => item.recovery) ? consumableHealth() : null, ...items.map(row)]),
  ];
}

function consumableDetail(item, finish) {
  const reason = cannotUse(item);
  const current = activeConsumables(state).find(a => a.id === item.id);
  return el("section.dm-item-detail", [
    el("img.dm-item-art", { src: item.image, alt: "" }),
    el("b.dm-item-title", { text: `${item.name} ×${state.ramuneStock[item.id] || 0}` }),
    el("p.dm-item-description", { text: item.description }),
    el("b", { text: item.effect }),
    consumableDuration(item, current),
    item.recovery ? consumableHealth() : null,
    reason ? el("p.dm-item-reason", { role: "status", text: reason }) : null,
    el("div.dm-item-actions", [
      el("button.dm-btn", { type: "button", text: "やめる", dataset: { test: "consumable-cancel" }, onclick: () => finish(false) }),
      el("button.dm-btn.dm-item-use", { type: "button", text: "1個使う", disabled: !!reason,
        dataset: { test: "consumable-use" }, onclick: () => finish(true) }),
    ]),
  ]);
}

// チェキ・プリは持ち物に出さず、ギャラリーで見る（#4871 オーナー決定 2026-12-06）。取得記録（state.keepsakes）はそのまま
function itemsTab(openRecipe, openGear, openMyShisha, openConsumable, seen, changeColor, keepTrial) {
  // 在庫のあるフレーバーを先に。0g（使い切った・熟練度だけ残っている）は下の「在庫なし」にまとめる（#4871）
  const known = [...new Set([...ownedFlavorIds(), ...Object.keys(state.flavorMastery || {})])].map((id) => DB.flavorById[id]).filter(Boolean);
  const flavors = known.filter((f) => flavorStock(f.id) > 0);
  const emptyFlavors = known.filter((f) => !(flavorStock(f.id) > 0));
  const gear = [...new Set(state.owned || [])].map((id) => HOBBY_GEAR[id]).filter(Boolean);
  const active = activeConsumables(state);
  const stock = CONSUMABLES.filter(item => state.ramuneStock?.[item.id] > 0 || active.some(a => a.id === item.id));
  // 名前をつけた一台は「オリジナルレシピ」に並ぶので、試作の方には出さない
  const own = ownRecipes(state, DB.flavorById);
  const trials = homeTrials(state, DB.flavorById).filter(({ mix }) => !own.some(entry => sameMix(entry.mix, mix)));
  const format = formatForChapter(state.chapter);
  const card = (title, children, test) => el("section.dm-card", { dataset: test ? { test } : {} }, [
    el("div.dm-card-head", [el("span.dm-strong", { text: title })]), ...children]);
  function cases() {
    const art = renderObject("equipment", "装備中の機材");
    const ids = [state.equip?.bowl, state.equip?.hms, state.equip?.charcoal, equippedRigId(state)];
    art.append(dom("span.atelier-slots.gear", ids.map(id => dom("span", [equipmentProductArt(id, 70)]))));
    return [card("装備中の機材", [art]), card("交流の贈り物", [giftCase(state)])];
  }
  const group = (id, title, count, cards, image = imgFileUrl(`ui/menu-notebook/${id}.webp`)) => menuDetails("details.dm-item-group",
    el("summary.dm-btn", { dataset: { test: `menu-group-${id}` } }, [
      el("img.dm-group-art", { src: image, alt: "" }),
      el("span", { text: title }),
      count ? el("span.dm-group-count", { text: count }) : null,
      // 分類を開く前にも、装備を替える場所が絵で分かるようにする。
      id === "shisha" && portraitOnly() ? el("span.dm-equip-strip",
        [state.equip?.bowl, state.equip?.hms, state.equip?.charcoal, equippedRigId(state)]
          .map(itemId => equipmentProductArt(itemId, 52))) : null,
    ]), seen, id, cards);
  return [
    el("div.dm-col.dm-items", [
      group("shisha", "シーシャ用品", `葉 ${flavors.length}種`, () => [
        portraitOnly() ? dom("button.vt-my-shisha-open", {
          type: "button", dataset: { test: "my-shisha-open" }, onclick: openMyShisha,
          html: '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round">'
            + '<path d="M4 6.5h3l2-3h6l2 3h3a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2v-10a2 2 0 0 1 2-2Z"/><circle cx="12" cy="13" r="4"/></svg>',
        }, [
          dom("span", [dom("b", "マイシーシャ"), dom("small", "今の装備を撮影・シェア")]),
          dom("i", { "aria-hidden": "true", text: "›" }),
        ]) : null,
        card(format ? `装備　大会規定 ${format.grams}g` : "装備", equipmentContents(openGear, seen), "menu-equipment"),
        portraitOnly() ? toolColors(state, changeColor) : null,
        card("フレーバー", [
          el("div.dm-flavors", flavors.length ? flavors.map(flavorRow) : [el("p.dm-empty", { text: emptyFlavors.length ? "在庫がない" : "まだ持っていない" })]),
          emptyFlavors.length ? menuDetails("details", el("summary.dm-btn", { text: "在庫なしの熟練度" }),
            seen, "emptyFlavors", () => [el("div.dm-flavors.dm-flavors-empty", { dataset: { test: "menu-flavors-empty" } }, emptyFlavors.map(flavorRow))]) : null,
        ], "menu-flavors"),
      ]),
      group("consumables", "消費アイテム", `${stock.length}種`, () => consumableList(stock, active, openConsumable, seen),
        imgFileUrl("ui/items/on_jelly.webp")),
      gear.length ? group("tools", "遊びの道具", `${gear.length}種`, () => [
        el("div.dm-chips", { dataset: { test: "menu-hobby-gear" } }, gear.map((g) => el("span.dm-chip", [g.short, el("small", { text: g.effect })]))),
      ]) : null,
      group("recipes", "レシピ帳", null, () => [
        trials.length ? card("家の試作", trials.map(({ day, mix }, index) => {
          const leaves = Object.entries(mix).map(([id, g]) => `${DB.flavorById[id].short_name || DB.flavorById[id].name} ${g}g`);
          return el("div.dm-trial", [el("p", { text: `${trialDayLabel(state, day)}　${leaves.join(" ／ ")}` }),
            el("button.dm-btn", { type: "button", text: "オリジナルレシピに残す", dataset: { test: `trial-keep-${index}` }, onclick: () => keepTrial(mix, day) })]);
        }), "menu-home-trials") : null,
        ...recipeBook(seen, openRecipe, card),
        (memo => memo.length ? card("名前のない一台のメモ", memo, "menu-craft-memo") : null)(craftMemoRows("_free", el)),
      ]),
      portraitOnly() ? menuDetails("details.dm-item-group", el("summary.dm-btn", {
        dataset: { test: "menu-cases" } }, [
        el("img.dm-group-art", { src: imgFileUrl("atelier/equipment.webp"), alt: "" }),
        el("span", { text: "機材と贈り物のケース" }),
      ]), seen, "cases", cases) : null,
    ]),
    menuDetails("details.dm-reading-key", el("summary.dm-btn", { text: "在庫・熟練度の見方" }), seen, "itemHelp", () => [
      el("p", { text: "在庫はグラム数、丸い目盛りは熟練度（Lv.5まで）。" }),
      el("p", { text: "0gになった葉の熟練度は「在庫なしの熟練度」で確認できます。" }),
      el("p", { text: "チェキ・プリはギャラリーで見られます。" }),
    ]),
  ];
}

// ---------------------------------------------------------------- タイトルへ戻る

/** タブ・設定から離した「タイトルへ戻る」（#4871）。オートセーブは寝て日付が変わる時（#4716 OPF01）。
 *  セーブできない場面だけ、戻るとどこから再開するかを添える。手帳では左に「自室の机」が並ぶ。 */
function leaveRow(choose, saveOk, saveRule, desk = null) {
  return el("div.dm-leave", { dataset: { test: "menu-leave" } }, [
    saveOk ? null : el("p.dm-note", { dataset: { test: "menu-save-note" }, text: saveRule || "タイトルへ戻ると、最後のオートセーブから再開します。" }),
    desk,
    el("button.dm-btn.dm-sys", { type: "button", text: saveOk ? "セーブしてタイトルへ" : "タイトルへ戻る", dataset: { test: "menu-title" }, onclick: () => choose("title") }),
  ]);
}
