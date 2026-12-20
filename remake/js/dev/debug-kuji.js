// デバッグ用のシーシャくじ試遊（remake/js/daily/kuji.js ＋ kuji-reveal.js の受け皿）。
// 本編と同じ kujiRows / 抽選 / reveal 系を、使い捨ての state 上で動かす。
// セーブ・実績・ギャラリー進捗には一切触れず、閉じると状態を破棄して元の state へ戻す。
import { el as dom, yen } from "../core/util.js";
import { layers, showScreen, clearScreen } from "../core/ui.js";
import { newState, enterEphemeralState } from "../core/state.js";
import { addMoney } from "../core/stats.js";
import { SE, warmKujiAudio } from "../core/audio.js";
import { DB } from "../core/data.js";
import { portraitOnly } from "../core/portrait-mode.js";
import { shopEl as el } from "../daily/shop-elements.js";
import { shopParts } from "../daily/shop.js";
import { kujiRows, kujiLooks } from "../daily/kuji.js";
import { kujiTickets, grantKujiTickets } from "../daily/kuji-tickets.js";

const SHOPS = [
  { id: "home-ch1", label: "本店（500円）", shop: "home", chapter: 1 },
  { id: "widehanga", label: "柚ヶ谷（1,000円）", shop: "widehanga", chapter: 2 },
  { id: "tokyo", label: "東京（3,000円）", shop: "tokyo", chapter: 3 },
  { id: "dubai", label: "ドバイ（5,000円）", shop: "dubai", chapter: 4 },
  { id: "home-ch5", label: "本店・限定台（20,000円）", shop: "home", chapter: 5 },
];

const STYLE = `
.dbg-kuji-paper{position:absolute;left:50%;top:24px;transform:translateX(-50%);width:1232px;height:672px;padding:0;
  display:flex;flex-direction:column;overflow:hidden}
.dbg-kuji-paper .shop-head{display:flex;align-items:center}
.dbg-kuji-paper .shop-money{margin-left:auto}
.dbg-kuji-paper .shop-tabs{display:flex;overflow-x:auto}
.dbg-kuji-paper .shop-tab{min-width:0;font-size:18px;padding:0 16px}
.dbg-kuji-paper .shop-body{flex:1 1 auto;display:flex;flex-direction:column;overflow-y:auto}
.dbg-kuji-paper .shop-foot{display:flex;align-items:center;gap:12px}
.dbg-kuji-paper .dbg-kuji-note{margin-left:auto;color:var(--shop-muted);font-size:14px}
`;

function createKujiState() {
  const s = newState();
  s.chapter = 1;
  s.phase = "daily";
  s.day = 5;
  s.slot = 0;
  s.money = 500_000;
  s.kujiTickets = 80;
  return s;
}

function prewarmShop(shop) {
  warmKujiAudio();
  import("../motions/kuji-art.js")
    .then(art => kujiLooks(shop).forEach(look => art.warmKujiArt(look)))
    .catch(() => {});
  import("../motions/garagara.js").catch(() => {});
}

export function openDebugKuji(host, signal) {
  if (signal?.aborted) return Promise.resolve();
  const temp = createKujiState();
  const restoreState = enterEphemeralState(temp);
  let closed = false;
  let current = SHOPS[0];

  const overlayActive = () => layers.modal?.classList.contains("show")
    || !!document.querySelector("#vt-motion .kuji-overlay");

  const dismissOverlays = () => {
    for (const root of [layers.modal, document.getElementById("vt-motion")]) {
      if (!root) continue;
      root.querySelector(".kuji-overlay .kj-done")?.click();
      root.querySelectorAll(".kuji-overlay, .vt-kj").forEach(node => node.remove());
    }
    const shopDialog = layers.modal?.querySelector(".modal-box.shop-dialog");
    // 試遊の中断でも modal の終了処理を通し、キー操作の購読を外す。
    if (shopDialog?.verticalSheet) shopDialog.verticalSheet.actions[0]?.run();
    else shopDialog?.querySelector(".modal-actions button")?.click();
    if (layers.modal?.querySelector(".kuji-overlay, .modal-box.shop-dialog")
      || (layers.modal?.classList.contains("show") && !layers.modal.querySelector(":scope > :not(.modal-backdrop)"))) {
      layers.modal.classList.remove("show");
      layers.modal.replaceChildren();
    }
  };

  let resolveDone;
  let screen = null;
  const done = new Promise(resolve => { resolveDone = resolve; });
  const cleanup = () => {
    if (closed) return;
    closed = true;
    signal?.removeEventListener("abort", cleanup);
    dismissOverlays();
    restoreState();
    if (screen) {
      if (layers.screen?.firstElementChild === screen) clearScreen();
      else screen.remove();
    }
    host?.replaceChildren();
    resolveDone();
  };
  signal?.addEventListener("abort", cleanup, { once: true });

  const vertical = portraitOnly();
  const moneyEl = el("div.shop-money.dbg-kuji-wallet", { dataset: { test: "debug-kuji-wallet" } });
  const tabsEl = el("div.shop-tabs.dbg-kuji-tabs", { "aria-label": "くじの種類" });
  const bodyEl = vertical ? null : el("div.shop-body", { tabindex: "0", "aria-label": "シーシャくじ" });

  const selectTab = entry => {
    if (closed || overlayActive() || current === entry) return;
    current = entry;
    temp.chapter = entry.chapter;
    prewarmShop(entry.shop);
    SE.click?.();
    if (bodyEl) bodyEl.scrollTop = 0;
    render();
  };
  const tabButtons = SHOPS.map(entry => el("button.shop-tab", {
    type: "button", text: entry.label, dataset: { tab: entry.id, shopTab: entry.id, test: `debug-kuji-tab-${entry.id}` },
    onclick: () => selectTab(entry),
  }));
  tabsEl.append(...tabButtons);

  const render = () => {
    if (closed) return;
    moneyEl.replaceChildren(
      el("small", { text: "所持金" }),
      el("span", { text: yen(temp.money) }),
      el("small", { text: "くじ券" }),
      el("span", { text: `${kujiTickets(temp)}枚` }),
    );
    tabButtons.forEach((btn, i) => {
      const on = SHOPS[i] === current;
      btn.classList.toggle(vertical ? "s-on" : "on", on);
      btn.setAttribute("aria-pressed", String(on));
    });
    const rows = kujiRows(render, current.shop);
    if (vertical) {
      // kujiRows は縦専用の時はシート用のボタンを返す。本編の売り場と同じくそのまま載せる。
      const keys = SHOPS.map(entry => ({
        id: "shop-" + entry.id, label: entry.label, pressed: entry === current, run: () => selectTab(entry),
      }));
      screen.verticalShop = shopParts([title, subtitle], [header, tabsEl], rows, foot, `counter|${current.id}|`, keys);
      screen.dataset.tab = current.id;
      return;
    }
    const scroll = bodyEl.scrollTop;
    bodyEl.replaceChildren(...rows);
    bodyEl.scrollTop = scroll;
  };

  const addMoneyBtn = el("button.btn.small", {
    type: "button", text: "所持金＋10万円", dataset: { test: "debug-kuji-add-money" },
    onclick: () => {
      if (closed || overlayActive()) return;
      addMoney(100_000);
      SE.select?.();
      render();
    },
  });
  const addTicketsBtn = el("button.btn.small", {
    type: "button", text: "くじ券＋20枚", dataset: { test: "debug-kuji-add-tickets" },
    onclick: () => {
      if (closed || overlayActive()) return;
      grantKujiTickets(20, "debug");
      SE.select?.();
      render();
    },
  });
  const resetBoxBtn = el("button.btn.small", {
    type: "button", text: "この箱を新品に戻す", dataset: { test: "debug-kuji-reset-box" },
    onclick: () => {
      if (closed || overlayActive()) return;
      for (const [id, g] of Object.entries(DB.kuji?.grades || {})) {
        if ((g.shop || "home") === current.shop
          && (g.chapterMin || 1) <= temp.chapter && temp.chapter <= (g.chapterMax || Infinity)) {
          delete temp.kuji[id];
        }
      }
      SE.click?.();
      render();
    },
  });

  const title = "シーシャくじ", subtitle = "デバッグ試遊（使い捨て状態・結果は保存しません）";
  const header = el("header.shop-head", [
    el("h2", { text: title }), el("span.shop-sub", { text: subtitle }), moneyEl,
  ]);
  const foot = [addMoneyBtn, addTicketsBtn, resetBoxBtn, el("span.dbg-kuji-note", { text: "閉じると結果は破棄されます" })];
  screen = dom("section.shop.shop-paper.dbg-kuji-paper", {
    dataset: { test: "debug-kuji-screen" }, "aria-label": "シーシャくじ（デバッグ試遊）",
  }, vertical ? [] : [el("style", { text: STYLE }), header, tabsEl, bodyEl, el("footer.shop-foot", foot)]);

  if (layers.screen) {
    // 会話中・小窓の上から開いた場合も、縦の店シート（looks/vertical/detect.js）として写させる。
    if (layers.modal?.classList.contains("show")) {
      layers.modal.classList.remove("show");
      layers.modal.replaceChildren();
    }
    document.body.classList.remove("in-vn", "vn-open");
    layers.vn?.classList.remove("active");
    showScreen("shop", screen);
  } else {
    host?.replaceChildren(screen);
  }
  prewarmShop(current.shop);
  render();
  return done;
}
