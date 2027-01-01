// 縦画面「煙の舞台」: シート（全画面 MENU・LIME・小窓（設定・セーブ／ロード・規則の紙・フレーバーカード・確認の問い）・会話の LOG・店・
// LIME の初回の案内・章のクリアの画面）。シートの写し（vertical/sheet-mirror.js: 本編の DOM を読み、押す・入力するは本編へ中継）を、
// 縦の外枠の上半分〜テロップの所に重ねて出す。見た目は css/look-vertical.css が、写しの部品（rs-*）を縦C案の色と字に置き直す。
// 本体のボタン（MENU のタブ・閉じる・もどる・店の売り場）は補助ボタンの段へ並べる。
import { el } from "../../core/util.js";
import { createSheetMirror } from "./sheet-mirror.js";
import { notebookAction, syncNotebook } from "./notebook-motion.js";
import { awardTutorial } from "./award-tutorial.js";

const ICON_OF = { close: "close", back: "back", lime: "chat", "tab-agenda": "calendar", "tab-people": "bonds", "tab-items": "bag", "tab-status": "growth", "tab-system": "gear", "tab-config": "gear", "tab-awards": "trophy", "tab-reel": "book", "tab-floor-guest-book": "book", "tab-cat-visitor-book": "book" };

export function createSheetScene(frame) {
  const host = el("div.vt-sheet-host", { dataset: { paint: "hd", scene: "sheet", test: "vt-sheet-host" } });
  const top = el("div.vt-sheet-top");
  const bottom = el("div.vt-sheet-bottom");
  host.append(top, bottom);
  let keys = [], title = "";
  const adapter = {
    top, bottom,
    setStatus(left) { title = left || ""; },
    setKeys(items) { keys = items; },
  };
  const inner = createSheetMirror(adapter);
  bottom.append(inner.pane);

  function sync(state) {
    inner.sync(state);
    host.dataset.kind = inner.kind || "";
    frame.root.dataset.sheet = inner.kind || "";
    // LIME は試作どおり（VPM07・VPM10・VPN15）スマホのアプリの画面いっぱいに出し、十字キーと丸ボタンは置かない（戻る・閉じるは画面の中）
    const fullModal = inner.kind === "modal" && !!document.querySelector("#modal.show .modal-box:is(.cfg-modal, .saveload-modal, .xfer-box, .rule-sheet-modal, .flavor-card-modal)");
    // 店の1階の売り場と、そこから開く商品の説明（.shop-dialog のシート）も画面いっぱいに出す（#4801「窮屈」）。
    // 十字キーと丸ボタンの段を置かず、その分の高さで商品の札を2列に並べる。売り場の札は写しの見出しの下に出る（sheet-mirror.js）
    const fullShop = inner.kind === "shop" ? !!document.querySelector("#screen > section.shop-paper:not(.shop-entry):not(.done)")
      : inner.kind === "modal" && !!document.querySelector("#modal.show .modal-box.shop-dialog");
    const fullMenu = inner.pane.hasAttribute("data-menu-full");
    frame.root.dataset.layout = inner.kind === "lime" || fullModal || fullShop || fullMenu ? "full" : "";
    // 商品の説明の小窓も、売り場と同じ生成りの紙と紫の色で出す（look-vertical-sheet.css の data-tone="shop"）
    host.dataset.tone = fullShop && inner.kind === "modal" ? "shop" : "";
    // 設定・引き継ぎ・次の周回は、手帳と同じ頭の帯と紙で出す（look-vertical.css の data-page）。中身は縦のシートにだけある（#5702）
    const page = !fullModal ? "" : inner.pane.querySelector(".s-cycle-options") ? "loop" : inner.pane.querySelector(".s-cfg") ? "config" : inner.pane.querySelector(".s-credits") ? "credits"
      : document.querySelector("#modal.show .xfer-box") ? "data"
      : document.querySelector("#modal.show .rule-sheet-modal") ? "rules"
      : document.querySelector("#modal.show .flavor-card-modal") ? "card" : "";
    if (page) frame.root.dataset.page = page; else delete frame.root.dataset.page;
    // 「閉じる」は丸ボタンに任せる（補助ボタンの段には並べない）
    frame.setChips(keys.filter((key) => key.id !== "close").map((key) => ({
      id: key.id, icon: ICON_OF[key.id] || (key.id.startsWith("tab-") ? "dots" : key.id.startsWith("shop-") ? "list" : "dots"),
      label: key.label, on: key.pressed == null ? undefined : !!key.pressed, badge: key.badge || "", name: key.name || key.label, disabled: !!key.disabled,
    })));
    const close = keys.find((key) => key.id === "close");
    frame.setPad({ dirs: ["up", "down"], marks: {}, a: close ? { face: "close", label: inner.kind === "menu" ? "ゲームへ戻る" : "閉じる", text: inner.kind === "menu" ? "ゲームへ戻る" : undefined } : null });
    frame.setHud(fullModal || fullShop || fullMenu ? "none" : "place", { place: title });
    const tab = inner.kind === "menu" && !fullMenu ? keys.find(key => key.pressed)?.id : "";
    syncNotebook(frame, inner.pane, tab?.slice(4) || "");
    // はじめてアワードを取った後の案内の②: MENU のアワードの札（award-tutorial.js）
    awardTutorial(frame).syncMenu(inner.kind === "menu");
  }

  return {
    name: "sheet",
    enter() {
      frame.picture.dataset.kind = "stage";
      frame.over.append(host);
      frame.over.hidden = false;
      inner.pane.hidden = false;
      inner.enter();
    },
    leave() { syncNotebook(frame, inner.pane, ""); awardTutorial(frame).hide("menu"); inner.leave(); inner.pane.hidden = true; delete frame.root.dataset.sheet; delete frame.root.dataset.page; delete host.dataset.tone; frame.root.dataset.layout = ""; keys = []; },
    sync,
    syncAffinity: inner.syncAffinity,
    clearAffinity: inner.clearAffinity,
    dir(dir) {
      const body = host.querySelector(".rs-body");
      if (body) body.scrollBy({ top: (dir === "up" ? -1 : 1) * body.clientHeight * 0.6, behavior: "smooth" });
    },
    a() {
      const action = host.querySelector('.vt-loadout-ok, [data-test="my-shisha-close"]');
      if (action) action.click();
      else keys.find((key) => key.id === "close")?.run?.();
    },
    chip(id) {
      if (id === "tab-awards" || id === "tab-config" || id === "tab-reel") notebookAction(frame, id);
      keys.find((key) => key.id === id)?.run?.();
    },
    tap() {},
    get kind() { return inner.kind; },
  };
}
