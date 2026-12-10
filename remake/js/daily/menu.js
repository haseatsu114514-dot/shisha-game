// 全画面MENU（DUI03・#2097。設計 docs/design/daily-ui-menu-design.md §4）。
// 持ち物の装備欄で次の一台に使うハガル・HMD・炭を変更できる。
// 日常パート（calendar.js の runDaily）の HUD の MENU から開く。章別のMENUもここへ寄せていく。
import { el, yen } from "../core/util.js";
import { layers, modal, heartRow, statBadge, ghostOut } from "../core/ui.js";
import { SE } from "../core/audio.js";
import { DB, displayName, faceIconUrl, cgUrl } from "../core/data.js";
import { state, save, STAT_KEYS, STAT_JA } from "../core/state.js";
import { step, RANK_LABELS, affinityLevel, currentCondition } from "../core/stats.js";
import { nextStepProgress } from "../core/stat-progress.js";
import { chapterDay, chapterFinalDay, chapterDaysLeft, chapterGoalLabel } from "../core/chapter-clock.js";
import { cycleBadgeText } from "../core/cycle-display.js";
import { masteryLevel } from "../core/flavor-mastery.js";
import { KEEPSAKES } from "../core/keepsakes.js";
import { HOBBY_GEAR } from "../core/hobby-gear.js";
import { growthEnabled, gaugeAt, hidaneTotal } from "../core/growth.js";
import { BOARD_KEYS, BOARD_JA, BOARD_HEAD, BOARD_WHERE, statTotal, statCount, perkTotals } from "../core/growth-board.js";
import { returnToTitle } from "../scenes/saves.js";
import { isRainy } from "./weather.js";
import { equipmentProductArt, flavorStock, ownedFlavorIds } from "./shop.js";
import { relationshipStatus, recentMemoryEcho, prepareRelationshipStatus } from "./relationship-status.js";
import { triedLater, comboName } from "./cafe-ideas.js";
import { tierFx, STATUS_PEOPLE, giftNote, recipeDetails } from "./status.js";
import { unclaimedAwardCount } from "../core/awards.js";
import { coalChipText } from "../core/coal-stock.js";
import { ownedRamune } from "../core/ramune.js";
import { ramuneRow } from "./stamina-guide.js";

// アワード（#4619）はタブの並びの下の札（.dm-awards）。押すとアワードの一覧（scenes/gallery.js の openAwards）を開き、閉じると MENU に戻る。
// 札にはまだ受け取っていないご褒美の数を LIME の未読と同じ赤丸で出す（2026-12-04 オーナー「アワードはメニューから見れるようにしたい
// そしてメニューに達成した数がlimeとかみたいに1とか2とか出したい」）。タブの数字キー（1〜4）・Q/E の巡回には入れない。
export const MENU_AWARDS = Object.freeze({ id: "awards", icon: "🏆", label: "アワード" });

export const MENU_TABS = Object.freeze([
  { id: "status", icon: "👤", label: "ステータス" },
  { id: "people", icon: "💬", label: "人間関係" },
  { id: "items", icon: "🎒", label: "持ち物" },
  { id: "system", icon: "⚙", label: "システム" },
]);

const knowsCatVisitor = value => {
  const count = value.flags?._tetsuko_time?.visitors?.visits?.calico;
  return Number.isSafeInteger(count) && count > 0;
};

let busy = false;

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
const pct = (v) => `${Math.round(Math.max(0, Math.min(1, v)) * 1000) / 10}%`;
const pips = (n, total, label) => el("span.dm-pips", { role: "img", "aria-label": label },
  Array.from({ length: total }, (_, i) => el(`i${i < n ? ".on" : ""}`, { "aria-hidden": "true" })));

/**
 * 全画面MENUを開き、閉じるか選んだ操作が終わるまで待つ。戻り値は選んだ操作（閉じただけなら null）。
 * @param o.tab 最初に開くタブ（status / people / items / system）
 * @param o.canSave () => boolean。タイトルへ戻る前の保存ができる時か（日常では地図で行き先を選んでいる時）
 * @param o.current () => boolean。開いた場面がまだ続いているか（違えば操作を走らせない）
 * @param o.leave () => void。タイトルへ戻るときに再読み込みする直前の後片付け
 * @param o.saveRule セーブできる場面と再開地点の説明
 */
export async function openMenu({ tab = "status", canSave = () => true, current = () => true, leave = () => {}, saveRule = "" } = {}) {
  if (busy || !state || !layers.modal) return null;
  busy = true;
  const owner = state;
  const stillCurrent = () => state === owner && current();
  try {
    SE.uiDecide?.();
    // 紙の絵（img/ui/paper/menu-bg.webp）は起動時に他のUIの絵と一緒に読んである（core/ui.js）。読めなくても同じ色の紙と帯で開く。
    const seen = { tab: MENU_TABS.some((t) => t.id === tab) ? tab : "status" };
    for (;;) {
      const action = await showMenu(seen.tab, { saveOk: !!canSave(), saveRule, seen });
      if (!action || !stillCurrent()) return null;
      // アワードの一覧は MENU の中の一画面: 閉じたら、開く前に見ていたタブの MENU へ戻る
      if (action === "awards") {
        await (await import("../scenes/gallery.js")).openAwards();
        if (!stillCurrent()) return action;
        continue;
      }
      if (action === "floor-guest-book") {
        await (await import("../scenes/floor-guest-book.js")).openFloorGuestBook();
        if (!stillCurrent()) return action;
        continue;
      }
      if (action === "cat-visitor-book") {
        await (await import("../scenes/cat-visitor-book.js")).openCatVisitorBook(owner, stillCurrent);
        if (!stillCurrent()) return action;
        continue;
      }
      await runAction(action, { canSave, current: stillCurrent, leave });
      return action;
    }
  } finally { busy = false; }
}

async function runAction(action, { canSave, current, leave }) {
  if (action === "config") await (await import("../scenes/title.js")).openConfig();
  if (action === "day2-guide") await (await import("../scenes/day2-guide.js")).openDay2Guide();
  if (action === "reel") await (await import("./reel.js")).openNote();
  if (action === "rules") await (await import("../scenes/rule-sheet.js")).openRuleSheet();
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

function showMenu(initial, { saveOk, saveRule, seen = {} }) {
  return new Promise((resolve) => {
    const owner = state;
    const previousFocus = document.activeElement;
    const tabs = new Map();
    let active = initial;
    const panel = el("div.dm-panel", { id: "dm-panel", role: "tabpanel", tabindex: "-1", dataset: { test: "menu-panel" } });
    const root = el("div.dmenu", { role: "dialog", "aria-modal": "true", "aria-label": "MENU", dataset: { test: "menu", tab: initial } });

    const finish = (value) => {
      window.removeEventListener("keydown", onKey, true);
      // 閉じるときは、紙の面がMENUボタンへ縮みながら消える（開いたときの逆）。ボタンが無い画面ではふつうに消える
      const origin = menuOrigin();
      ghostOut([...layers.modal.childNodes], origin ? [{ opacity: 1, transform: "none" }, { opacity: 0, transform: "scale(.82)" }] : [{ opacity: 1 }, { opacity: 0 }], origin ? 200 : 160, { origin, box: ".dm-sheet" });
      layers.modal.classList.remove("show");
      layers.modal.replaceChildren();
      if (previousFocus?.isConnected) previousFocus.focus({ preventScroll: true });
      resolve(value);
    };
    const choose = (value) => { SE.uiDecide?.(); finish(value); };
    const close = () => { SE.cancel(); finish(null); };

    const show = (id, { focus = false } = {}) => {
      active = id;
      seen.tab = id;
      root.dataset.tab = id;
      for (const [key, button] of tabs) {
        const on = key === id;
        button.classList.toggle("on", on);
        button.setAttribute("aria-selected", String(on));
        button.tabIndex = on ? 0 : -1;
      }
      panel.setAttribute("aria-labelledby", `dm-tab-${id}`);
      panel.replaceChildren(...render(id).filter(Boolean));
      const pending = id === "people" && prepareRelationshipStatus();
      if (pending) {
        void pending.then(changed => {
          if (changed && state === owner && root.isConnected && active === id) panel.replaceChildren(...render(id).filter(Boolean));
        });
      }
      panel.scrollTop = 0;
      if (focus) tabs.get(id)?.focus({ preventScroll: true });
    };

    // レシピ帳の詳細は持ち物タブの中で開き、戻ると元の位置へ。
    const openRecipe = (id) => {
      const recipe = DB.recipes.find((r) => r.id === id && state.recipes?.[r.id]);
      if (!recipe) return;
      const scrollTop = panel.scrollTop;
      const back = el("button.dm-btn", { type: "button", text: "レシピ帳へ戻る", dataset: { test: "recipe-back" }, onclick: () => {
        SE.cancel();
        show("items");
        panel.querySelector(`[data-recipe="${CSS.escape(id)}"]`)?.focus({ preventScroll: true });
        panel.scrollTop = scrollTop;
      } });
      panel.replaceChildren(el("div.dm-recipe", [recipeDetails(recipe), back]));
      panel.scrollTop = 0;
      back.focus({ preventScroll: true });
    };

    const openGear = async type => {
      const host = el("section.dm-card.dm-loadout-picker");
      const back = () => {
        show("items");
        panel.querySelector(`[data-test="menu-slot-${type}"]`)?.focus({ preventScroll: true });
      };
      const backButton = (label, action, test) => el("button.dm-btn", {
        type: "button", text: label, dataset: { test }, onclick: action,
      });
      const detail = el("section.dm-card", { hidden: true });
      panel.replaceChildren(backButton("装備欄に戻る", back, "menu-gear-back"), host, detail);
      panel.scrollTop = 0;
      const [{ pickEquipment }, { equipmentComparisonRows }] = await Promise.all([
        import("../craft/steps.js"), import("../looks/vertical/craft/equipment.js"),
      ]);
      if (!host.isConnected || state !== owner) return;
      const cs = { mode: "practice", equip: { ...owner.equip }, rokuroPieces: owner.flags?._rokuro_pieces };
      const picked = pickEquipment(host, cs, type, ({ title, body }) => {
        host.hidden = true;
        detail.hidden = false;
        const candidates = [...host.querySelectorAll(".opt-grid > button")].map(b => DB.equipById[b.dataset.test.slice(4)]);
        detail.replaceChildren(el("b", { text: title }), el("ul", equipmentComparisonRows(cs, candidates)), body, backButton("選択に戻る", () => {
          detail.hidden = true; host.hidden = false; panel.scrollTop = 0;
        }, "setup-compare-close"));
        panel.scrollTop = 0;
      });
      const chosen = await picked;
      if (!host.isConnected || state !== owner) return;
      owner.equip[type] = chosen;
      save();
      back();
    };

    const render = (id) => id === "people" ? peopleTab()
      : id === "items" ? itemsTab(openRecipe, openGear)
      : id === "system" ? systemTab(choose, saveOk, saveRule)
      : statusTab();

    const tablist = el("div.dm-tabs", { role: "tablist", "aria-label": "メニューのタブ", "aria-orientation": "vertical" },
      MENU_TABS.map((t, i) => {
        const button = el("button.dm-tab", {
          type: "button", role: "tab", id: `dm-tab-${t.id}`, "aria-controls": "dm-panel",
          title: `${t.label}（${i + 1}）`, dataset: { tab: t.id, test: `menu-tab-${t.id}` },
          onclick: () => { if (active !== t.id) { SE.uiDecide?.(); show(t.id); } },
        }, [el("span.dm-icon", { text: t.icon, "aria-hidden": "true" }), el("span.dm-label", { text: t.label })]);
        tabs.set(t.id, button);
        return button;
      }));
    // アワードの札（タブではなく、一覧を開くボタン）。見た目はタブにそろえ、受け取れるご褒美の数を赤丸で添える
    const awardCount = unclaimedAwardCount();
    const awardsButton = el("button.dm-tab.dm-awards", {
      type: "button", title: awardCount ? `${MENU_AWARDS.label}（受け取れるご褒美 ${awardCount}）` : MENU_AWARDS.label,
      "aria-label": awardCount ? `${MENU_AWARDS.label}（受け取れるご褒美 ${awardCount}）` : MENU_AWARDS.label,
      dataset: { tab: MENU_AWARDS.id, test: "menu-awards" }, onclick: () => choose(MENU_AWARDS.id),
    }, [
      el("span.dm-icon", { text: MENU_AWARDS.icon, "aria-hidden": "true" }), el("span.dm-label", { text: MENU_AWARDS.label }),
      awardCount ? el("em.dm-badge", { text: awardCount > 99 ? "99" : String(awardCount), "aria-hidden": "true", dataset: { test: "menu-awards-badge" } }) : null,
    ]);

    const onKey = (e) => {
      if (!root.isConnected) return;
      if (e.target?.closest?.("input, select, textarea, [contenteditable]")) return;
      const viewer = layers.modal.querySelector(".keepsake-viewer");
      if (e.key === "Escape" || e.key === "m" || e.key === "M") {
        e.preventDefault(); e.stopPropagation();
        if (e.repeat) return;
        if (viewer) { viewer.click(); return; }
        const help = root.querySelector('.dm-help[aria-expanded="true"]');
        if (help && e.key === "Escape") { help.click(); return; }
        const back = panel.querySelector('[data-test="recipe-back"], [data-test="menu-gear-back"]');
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
      else if (/^[1-4]$/.test(e.key)) next = Number(e.key) - 1;
      else if (arrow) next = index + (e.key === "ArrowUp" || e.key === "ArrowLeft" ? -1 : 1);
      if (next === null || (e.repeat && !arrow)) return;
      e.preventDefault(); e.stopPropagation();
      const target = MENU_TABS[(next + MENU_TABS.length) % MENU_TABS.length].id;
      if (target !== active) SE.uiCursor?.();
      show(target, { focus: true });
    };

    const cycle = cycleBadgeText(state);
    root.append(
      el("div.dm-backdrop", { "aria-hidden": "true" }),
      el("section.dm-sheet", [
        el("nav.dm-side", [
          el("h2.dm-title", [el("span", { text: "MENU" }), cycle ? el("small.dm-cycle", { text: cycle, dataset: { test: "menu-cycle" } }) : null]),
          tablist,
          awardsButton,
          el("button.dm-tab.dm-awards", { type: "button", dataset: { tab: "floor-guest-book", test: "menu-floor-guest-book" }, onclick: () => choose("floor-guest-book") }, [
            el("span.dm-icon", { text: "📖", "aria-hidden": "true" }), el("span.dm-label", { text: "常連図鑑" }),
          ]),
          // 裏口の猫に会ってから表示する。図鑑を開いても、てつこの来訪には数えない。
          knowsCatVisitor(state) ? el("button.dm-tab.dm-awards", { type: "button", dataset: { tab: "cat-visitor-book", test: "menu-cat-visitor-book" }, onclick: () => choose("cat-visitor-book") }, [
            el("span.dm-icon", { text: "📖", "aria-hidden": "true" }), el("span.dm-label", { text: "猫図鑑" }),
          ]) : null,
        ]),
        el("header.dm-head", [
          summary(),
          el("button.dm-close", { type: "button", text: "閉じる", dataset: { test: "menu-close" }, onclick: close }),
        ]),
        panel,
      ]),
    );
    layers.modal.replaceChildren(root);
    layers.modal.classList.add("show");
    // MENUボタンの位置から広がって開く（#2688 A13）。押し判定と見た目がずれないよう、切り抜きではなく拡大で見せる。
    // 動きを減らす設定・2画面表示では、紙のシートの短いフェード（css/daily-menu.css）だけ
    const origin = menuOrigin();
    const sheet = root.querySelector(".dm-sheet");
    if (origin && sheet && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
      // 起点はシートの座標に直す（#modal 全体の座標 − シートの位置）
      const host = layers.modal.getBoundingClientRect(), box = sheet.getBoundingClientRect(), k = host.width / layers.modal.offsetWidth || 1;
      sheet.style.transformOrigin = `${origin.x - (box.left - host.left) / k}px ${origin.y - (box.top - host.top) / k}px`;
      sheet.animate([{ opacity: 0, transform: "scale(.82)" }, { opacity: 1, transform: "none" }], { duration: 240, easing: "cubic-bezier(.16,1,.3,1)" });
    }
    window.addEventListener("keydown", onKey, true);
    show(initial, { focus: true });
  });
}

// ---------------------------------------------------------------- 上の帯（HUDと同じ値の要約）
// MENU を開いている間は HUD を隠し、この帯だけで日付・残り日数・体力・所持金を見せる（#2859。css/daily-menu.css）。
// 体力の説明は常に出さず、横の「?」を押した時だけ帯の下に開く。

function summary() {
  const finalDay = chapterFinalDay(state);
  const left = chapterDaysLeft(state);
  const night = state.slot >= 1;
  const slot = state.phase === "tournament" ? "大会当日" : state.slot >= 2 ? "帰宅" : `${night ? "夜" : "昼"}${isRainy() ? "・雨" : ""}`;
  const now = currentCondition();
  const item = (label, value, cls = "", extra = null) => el(`span.dm-sum${cls}`, [el("small", { text: label }), value, extra]);
  const tip = el("p.dm-health-tip", { id: "dm-health-tip", hidden: true, dataset: { test: "menu-condition" } }, [
    el("b", { text: `体力 ${now.label}` }),
    ` ── ${now.hint}。眠ると回復し、外出すると行き先に応じて疲れる。バーは最大体力に対する残量、色は基礎体力に対する残量を示す。`,
  ]);
  const help = el("button.dm-help", { type: "button", text: "?", "aria-label": "体力の説明", "aria-expanded": "false", "aria-controls": "dm-health-tip",
    dataset: { test: "menu-condition-help" }, onclick: () => {
      const open = tip.hidden;
      SE.click();
      tip.hidden = !open;
      help.setAttribute("aria-expanded", String(open));
    } });
  return el("div.dm-summary", { dataset: { test: "menu-summary" } }, [
    item("DAY", el("b", [String(chapterDay(state)), finalDay === null ? null : el("small", { text: `/${finalDay}` })])),
    el("span.dm-sum.dm-slot", { text: slot }),
    item(chapterGoalLabel(state), el("b.dm-amber", { text: left === null ? "未定" : `あと${left}日` })),
    item("体力", el("b", { text: now.label }), `.dm-health.h-${now.health}`, help),
    item("所持金", el("b", { text: yen(state.money) })),
    tip,
  ]);
}

// ---------------------------------------------------------------- ステータス

function statusTab() {
  // 行をタップした時だけ、何に効くかをここに出す（タップの案内は「?」へ）
  const note = el("p.dm-note", { hidden: true });
  const select = (row, text) => {
    SE.click();
    row.parentNode.querySelectorAll(".dm-row").forEach((r) => r.classList.toggle("sel", r === row));
    note.textContent = text;
    note.hidden = false;
  };
  return [
    ...tabHeading("ステータス", growthEnabled()
      ? ["経験値がたまると、その場でレベルアップする。", "レベルが上がると火種が届く。灯すと才能・感覚・理論の盤が広がる。", "項目をタップすると、何に効くかが分かる。"]
      : ["↑はこの章のはじめから伸びた能力。", "項目をタップすると、何に効くかが分かる。"], "status"),
    ...(growthEnabled() ? growthCards(select) : [statRows(select)]),
    note,
  ];
}

/** 心得の盤を使う時（SPEC 6.1）: Lv と EXP、火種、才能・感覚・理論の横ゲージ。三角・五角形のグラフは出さない（DUI03・04） */
function growthCards(select) {
  const g = state.growth && typeof state.growth === "object" ? state.growth : null; // 見るだけ。無ければ作らない
  const gauge = g ? gaugeAt(g.level, g.settledXp, g.xp) : gaugeAt(1, 0, 0);
  const hidane = hidaneTotal(g);
  const lit = new Set(Array.isArray(g?.nodes) ? g.nodes : []);
  const left = gauge.max ? "MAX" : `次のレベルまで EXP ${gauge.left}`;
  return [
    el("div.dm-grid.dm-grid-2", [
      el("section.dm-card.dm-level", { dataset: { test: "menu-level" } }, [
        el("div.dm-level-line", [el("span.dm-lv", [el("small", { text: "Lv." }), el("b", { text: String(gauge.level) })]), el("span.dm-level-left", { text: left })]),
        el("i.dm-gauge.dm-exp", { "aria-hidden": "true" }, [el("b.today", { style: { width: pct(gauge.now) } }), el("b.settled", { style: { width: pct(gauge.settled) } })]),
      ]),
      el("section.dm-card.dm-hidane", { dataset: { test: "menu-hidane" } }, [
        el("div.dm-hidane-line", [el("b.dm-big.dm-amber", { text: String(hidane) }), el("span.dm-strong", { text: "火種" }),
          hidane > 0 ? el("span.dm-chip.new", { text: "心得の盤に灯せる" }) : null]),
      ]),
    ]),
    el("section.dm-card.dm-board", [
      ...BOARD_KEYS.map((k) => {
        const count = statCount(k, lit), total = statTotal(k) || 1;
        const sums = perkTotals(k, lit).filter((p) => p.sum);
        const row = el(`button.dm-row.dm-board-row.b-${k}`, { type: "button", dataset: { test: `menu-board-${k}` },
          onclick: () => select(row, `【${BOARD_JA[k]}】${BOARD_WHERE[k]}`) }, [
          el("span.dm-board-head", { text: BOARD_HEAD[k], "aria-hidden": "true" }),
          el("span.dm-strong.dm-board-name", { text: BOARD_JA[k] }),
          el("span.dm-board-bar", [
            el("i.dm-gauge", { "aria-hidden": "true" }, [el("b.settled", { style: { width: pct(count / total) } })]),
            el("small.dm-sub", { text: sums.length ? sums.map((p) => p.text).join("・") : "まだ灯していない" }),
          ]),
          el("span.dm-count", { text: `${count} / ${total}` }),
        ]);
        return row;
      }),
    ]),
  ];
}

/** 盤の公開前（GROWTH_BOARD=false）: 旧5能力の段と呼称を同じ紙の行で出す（設計 §4）。レーダーは出さない */
function statRows(select) {
  return el("section.dm-card.dm-stats", STAT_KEYS.map((k) => {
    const progress = nextStepProgress(k);
    const grown = state.stats[k] > (state.statsAtChapterStart?.[k] || 0);
    const row = el(`button.dm-row.dm-stat.s-${k}`, { type: "button", dataset: { test: `menu-stat-${k}` },
      onclick: () => select(row, `【${STAT_JA[k]}】${DB.statusTexts?.statPurpose?.[k] || ""}`) }, [
      // 行はボタンなので、札も span で置く（文字は報酬カードと同じ漢字1字）。
      el("span.dm-badge", { text: statBadge(k).textContent, "aria-hidden": "true" }),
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

function peopleTab() {
  const ids = STATUS_PEOPLE.filter((id) => state.met[id] || id === "sumi");
  const owned = (state.owned || []).map((id) => DB.equipById[id]).filter(Boolean);
  const rows = ids.map((id) => {
    const lv = affinityLevel(id);
    const lover = (state.lovers || []).includes(id);
    const relation = relationshipStatus(id);
    const face = faceIconUrl(id);
    const name = displayName(id, state);
    const memory = recentMemoryEcho(id);
    const hint = !lover && relation.label !== "友達" && relation.hint ? relation.hint : null;
    const gifts = owned.filter((e) => e.gift?.from === id).map((e) => e.name);
    const detail = el("div.dm-person-detail", { hidden: true, dataset: { test: `menu-person-detail-${id}` } }, [
      memory ? el("p.dm-memory", { text: memory }) : null,
      hint ? el("p.dm-hint", { text: hint }) : null,
      gifts.length ? el("p.dm-gift", { text: `贈り物：${gifts.join("・")}` }) : null,
      !memory && !hint && !gifts.length ? el("p.dm-hint", { text: "まだ思い出は少ない。" }) : null,
    ]);
    const row = el(`button.dm-person${lover ? ".lover" : ""}`, {
      type: "button", "aria-expanded": "false", dataset: { test: `menu-person-${id}`, person: id, relation: relation.kind },
      onclick: () => {
        const open = row.getAttribute("aria-expanded") !== "true";
        row.closest(".dm-people").querySelectorAll(".dm-person").forEach((r) => {
          const on = r === row && open;
          r.setAttribute("aria-expanded", String(on));
          r.nextElementSibling.hidden = !on;
        });
      },
    }, [
      face ? el("img.dm-face", { src: face, alt: "" }) : el("span.dm-face.ph", { text: [...name][0] || "?", "aria-hidden": "true" }),
      el("span.dm-strong.dm-name", { text: name }),
      el("span.dm-person-status", [
        heartRow(Array.from({ length: 5 }, (_, i) => i < lv ? 100 : 0), { className: "heart-row", bond: lover, label: lover ? "恋人（♥5）" : `好感度 ♥${lv}` }),
        el(`span.dm-chip.rel-${relation.kind}`, { text: relation.label }),
      ]),
      state.contacts?.includes(id) ? el("span.dm-chip.lime", { text: "LIME" }) : el("span.dm-chip.blank", { "aria-hidden": "true" }),
    ]);
    return el("div.dm-person-item", { role: "listitem" }, [row, detail]);
  });
  return [
    ...tabHeading("人間関係", [
      "行をタップすると、直近の思い出と贈り物が分かる。",
      "♥は親しさ。交流の進み方は相手によって異なる。恋愛・友情の分岐がある相手は♥3で方向を選ぶ。特別なイベントと贈り物がある相手は♥5でその節目へ（恋愛・友情のどちらでも受け取れる）。",
      "恋愛ルートはまだ交際前で、付き合うと「恋人」に変わる。LIMEの連絡先があれば、友達・恋人になった後も交流は続く。",
    ], "people"),
    el("section.dm-card.dm-people", { role: "list", dataset: { test: "menu-people" } },
      rows.length ? rows : [el("p.dm-empty", { text: "まだ誰とも親しくなっていない。" })]),
  ];
}

// ---------------------------------------------------------------- 持ち物

function itemsTab(openRecipe, openGear) {
  const flavors = [...new Set([...ownedFlavorIds(), ...Object.keys(state.flavorMastery || {})])].map((id) => DB.flavorById[id]).filter(Boolean);
  const equipment = (state.owned || []).map((id) => DB.equipById[id]).filter(Boolean);
  const slots = { bowl: "ハガル", hms: "HMD", charcoal: "炭" };
  const inUse = new Set(Object.values(state.equip || {}));
  const gifts = equipment.filter((e) => e.gift);
  const gear = [...new Set(state.owned || [])].map((id) => HOBBY_GEAR[id]).filter(Boolean);
  const recipes = DB.recipes.filter((r) => state.recipes?.[r.id]);
  const later = triedLater(state, DB.recipes);
  const keepsakes = (state.keepsakes || []).filter((id) => KEEPSAKES[id]);
  const ramune = ownedRamune(state);
  const card = (title, children, test) => el("section.dm-card", { dataset: test ? { test } : {} }, [
    el("div.dm-card-head", [el("span.dm-strong", { text: title })]), ...children]);
  return [
    ...tabHeading("持ち物", [
      "フレーバーは1箱50g。自宅の試作・店への持ち込み・大会の課題以外の葉で消費。大会の課題フレーバーは支給され、本番中は好きなだけ使える（在庫は減らない）。熟練度はLv.5まで。",
      "炭は1箱（フラット54個・キューブ36個）で、残りの個数が札に出る。家シーシャで3個、大会は炭の配置と調整で使い、足りない分は大会が同じ形の通常炭を支給する。",
      "装備欄で選んだ機材と炭を、次の一台から使う。",
      recipes.length ? "レシピ帳は名前をタップすると、材料・黄金比・発見日を確認できる。" : null,
    ], "items"),
    card("装備", [
      ...Object.entries(slots).map(([type, label]) => {
        const item = DB.equipById[state.equip?.[type]];
        return el("button.dm-btn.dm-loadout-slot", { type: "button", dataset: { test: "menu-slot-" + type },
          onclick: () => openGear(type) }, [item ? equipmentProductArt(item.id, 40) : null, el("small", { text: label }), el("b", { text: coalChipText(item) || "未装備" })]);
      }),
      equipment.length ? el("details", [
        el("summary", { text: "所持機材と在庫" }),
        el("div.dm-chips", equipment.map(item => el(`span.dm-chip${inUse.has(item.id) ? ".on" : ""}${item.gift ? ".gift" : ""}`, { text: coalChipText(item) }))),
        gifts.length ? el("div.dm-gifts", gifts.map(giftNote)) : null,
      ]) : null,
    ], "menu-equipment"),
    el("div.dm-grid.dm-items", [
      card("フレーバー", [
        el("div.dm-flavors", flavors.length ? flavors.map((f) => {
          const level = masteryLevel(state, f.id, DB.flavorById);
          return el("div.dm-flavor", { dataset: { test: `menu-flavor-${f.id}` } }, [
            el("span.dm-strong.dm-flavor-name", { text: f.short_name || f.name }),
            el("span.dm-grams", { text: `${flavorStock(f.id)}g` }),
            pips(level, 5, `熟練度 Lv.${level}`),
            el("span.dm-mastery", { text: level >= 5 ? "MAX" : `Lv.${level}` }),
          ]);
        }) : [el("p.dm-empty", { text: "まだ持っていない" })]),
      ], "menu-flavors"),
      el("div.dm-col", [
        ramune.length ? card("回復アイテム", [
          el("div.ramune-list", ramune.map(item => ramuneRow(item, state.ramuneStock[item.id]))),
        ], "menu-ramune") : null,
        gear.length ? card("遊びの道具", [
          el("div.dm-chips", { dataset: { test: "menu-hobby-gear" } }, gear.map((g) => el("span.dm-chip", [g.short, el("small", { text: g.effect })]))),
        ]) : null,
        recipes.length ? card("レシピ帳", [
          el("div.dm-chips", recipes.map((r) => el("button.dm-chip.recipe", {
            type: "button", text: r.name, dataset: { recipe: r.id, test: `recipe-${r.id}` }, onclick: () => { SE.click(); openRecipe(r.id); },
          }))),
        ], "menu-recipes") : null,
        later.length ? card("試したい配合", [
          el("div.dm-chips", later.map(r => el("span.dm-chip", { text: comboName(r, DB.flavors) }))),
        ]) : null,
        card("記念品", [
          el("div.dm-keepsakes", keepsakes.length ? keepsakes.map((id) => {
            const item = KEEPSAKES[id];
            const opener = el("button.dm-keepsake", { type: "button", dataset: { test: `keepsake-${id}` }, onclick: () => {
              SE.click();
              const viewer = el("button.keepsake-viewer", { type: "button", "aria-label": "チェキを閉じる",
                onclick: () => { viewer.remove(); opener.focus({ preventScroll: true }); } },
                [el("img", { src: cgUrl(item.cg), alt: item.name }), el("span", { text: "タップで閉じる" })]);
              layers.modal.append(viewer);
              viewer.focus({ preventScroll: true });
            } }, [el("img", { src: cgUrl(item.cg), alt: "" }), el("span", [el("b", { text: item.name }), el("small", { text: item.description })])]);
            return opener;
          }) : [el("span.dm-empty", { text: "まだ持っていない" })]),
        ], "menu-keepsakes"),
      ]),
    ]),
  ];
}

// ---------------------------------------------------------------- システム

// 場面を離れる「タイトルへ戻る」はいつも最後。全画面は設定の「画面」に1本化した（#4871）
const SYSTEM = [
  { id: "config", label: "設定" },
  { id: "reel", label: "スロットノート", visible: () => state.reel?.installed },
  { id: "rules", label: "大会の規則" },
  { id: "day2-guide", label: "DAY2の案内", visible: () => state.chapter === 1 && state.phase === "daily" && state.day >= 2 },
  { id: "title", label: "タイトルへ戻る" },
];

function systemTab(choose, saveOk, saveRule) {
  return [
    // オートセーブは寝て日付が変わる時（#4716 OPF01）。縦画面は地図の「セーブ」でも保存できる
    ...tabHeading("システム", ["寝て一日を終えると、自動で保存します。", saveRule], "system"),
    el("div.dm-system", SYSTEM.filter((s) => !s.visible || s.visible()).map((s) => el(`button.dm-btn.dm-sys${s.primary ? ".primary" : ""}`, {
      type: "button", text: s.label, dataset: { test: `menu-${s.id}` },
      onclick: () => choose(s.id),
    }))),
    // セーブできない時だけ理由を出す（いつも自動で保存されている説明は「?」へ）
    saveOk ? null : el("p.dm-note", { dataset: { test: "menu-save-note" }, text: saveRule || "タイトルへ戻ると、最後のオートセーブから再開します。" }),
  ];
}

