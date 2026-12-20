// 縦タイトル。絵の中のやり取りを見せ、下端にロゴとメニューを置く。
import { getVerticalTitle } from "../../scenes/title.js";
import { imgFileUrl } from "../../core/img-file.js";
import { el } from "../../core/util.js";
import { svg } from "../../core/transition-kit.js";
import { textOf, cssUrl } from "./frame.js";

// 表示文や並びが変わっても、各操作に同じ印を添える。
const ICONS = {
  "title-new": "M12 2c1 6-6 7-3 12 2-1 3-3 3-5 2 2 6 4 4 9 3-1 4-5 3-8 7 9 1 16-6 16C5 26 2 17 6 12c0 2 .4 3 1 3C5 9 12 7 12 2Z M12 25c-3-2-2-6 1-8 0 3 5 4 2 8",
  "title-continue": "M4 10a10.5 10.5 0 1 1 .3 9M3 4v7h7 M12 9.5l7 4.5-7 4.5Z",
  "title-extra": "M8 7h12c3 0 4 4 5 12s-5 2-7-1h-8c-2 3-8 9-7 1S5 7 8 7Z M7 13h6 M10 10v6 M17 14h1 M20 11h1",
  "title-gallery": "M4 5h20v18H4Z M4 18l6-6 6 6 3-3 5 5 M20 10a2 2 0 1 1-4 0 2 2 0 1 1 4 0Z",
  "title-save-transfer": "M3 11h22v13H3Z M3 11l4-7h14l4 7 M10 15h8 M9 8h10",
  "title-config": "M11.5 3h5l.8 3 2 .9 2.9-1.4 3 4-2 2.5.2 2.4 2 2-2.4 4.4-3.3-.5-1.8 1.3-.9 3.4h-6l-.9-3.4-1.8-1.3-3.3.5-2.4-4.4 2-2 .2-2.4-2-2.5 3-4 2.9 1.4 2-.9Z M18.5 14a4.5 4.5 0 1 1-9 0 4.5 4.5 0 1 1 9 0Z",
};

export function createTitleScene(frame) {
  const bg = el("img.vt-tt-bg", { alt: "", draggable: "false", src: imgFileUrl("backgrounds/bg_title.webp") });
  const art = el("img.vt-tt-art", { alt: "", draggable: "false" });
  const pic = el("button.vt-tt-pic", {
    type: "button", disabled: true, "aria-label": "次のタイトルアートを表示",
    onclick: () => direct?.nextArt(),
  }, [bg, art]);
  const veil = el("i.vt-tt-veil", { "aria-hidden": "true" });
  const ver = el("div.vt-tt-ver");
  const logo = el("img.vt-tt-logo", { alt: "水煙前線 -EN:CODE-", draggable: "false" });
  const embers = el("div.vt-tt-embers", { "aria-hidden": "true" }, [el("i"), el("i"), el("i")]);
  const brand = el("div.vt-tt-brand", [embers, logo]);
  const items = el("nav.vt-tt-menu", { "aria-label": "メニュー", dataset: { test: "vt-title-menu" } });
  const body = el("div.vt-tt-body", [brand, items]);
  const root = el("div.vt-tt", { dataset: { test: "vt-title" } }, [pic, veil, ver, body]);
  let pick = -1, artUrl = "";
  let rows = [], entryTimer = null, skipClick = false;
  let direct = null, renderedRevision = -1;
  const liveItems = () => direct?.items ?? [...document.querySelectorAll("#screen > .title .title-menu > .title-item")];
  const usable = (node) => !!node && !node.disabled;

  function renderPick() {
    rows.forEach(({ item }, index) => {
      const current = String(index === pick);
      if (item.getAttribute("aria-current") !== current) item.setAttribute("aria-current", current);
    });
  }
  const entryReady = () => root.classList.contains("vt-tt-ready");
  const skipEntry = () => {
    if (entryReady()) return false;
    root.classList.add("vt-tt-ready");
    return true;
  };
  root.addEventListener("pointerdown", () => {
    if (!skipEntry()) return;
    skipClick = true;
    setTimeout(() => { skipClick = false; }, 500);
  });
  root.addEventListener("click", (event) => {
    if (event.target.closest(".vt-tt-ver")) return;
    if (!skipClick) return;
    skipClick = false;
    event.preventDefault(); event.stopPropagation();
  }, true);
  // 版表示は入場スキップの対象にせず、本編の5回タップ判定へそのまま渡す。
  ver.addEventListener("pointerdown", (event) => event.stopPropagation());
  ver.addEventListener("click", (event) => {
    event.stopPropagation();
    if (!entryReady()) return;
    if (direct) direct.tapVersion();
    else document.querySelector("#screen > .title .title-ver")?.click();
  });
  function choose() {
    const row = liveItems()[pick];
    if (!usable(row)) return;
    if (direct) direct.choose(row);
    else row.click();
  }
  // マウス・Tab・矢印キーのどれで移動しても、選択行と決定先を揃える。
  function pointToRow(event) {
    const node = event.target.closest(".vt-tt-item");
    if (!entryReady() || !usable(node)) return;
    if (event.type === "pointermove" && root.contains(document.activeElement) && document.activeElement !== node) {
      node.focus({ preventScroll: true });
    }
    if (Number(node.dataset.index) === pick) return;
    pick = Number(node.dataset.index);
    renderPick();
  }
  items.addEventListener("focusin", pointToRow);
  items.addEventListener("pointermove", event => {
    if (event.pointerType === "mouse") pointToRow(event);
  });
  items.addEventListener("click", (event) => {
    const node = event.target.closest(".vt-tt-item");
    if (!node || node.disabled) return;
    event.stopPropagation();
    pick = Number(node.dataset.index);
    renderPick();
    choose();
  });

  function createRow(row, index) {
    const en = el("span.vt-tt-en");
    const note = el("small.vt-tt-note", { hidden: true });
    const ja = el("span.vt-tt-ja");
    const icon = svg("svg", { viewBox: "0 0 28 28", "aria-hidden": "true", class: "vt-tt-icon" }, [
      svg("path", { d: ICONS[row.test] || "M14 3l9 11-9 11-9-11Z" }),
    ]);
    const item = el("button.vt-tt-item", {
      type: "button",
      dataset: { index: String(index), test: `vt-${row.test}` },
    }, [icon, en, ja, note]);
    return { item, en, ja, note };
  }

  function setText(node, text) {
    if (node.textContent !== text) node.textContent = text;
  }

  function syncMenu(list) {
    const structureChanged = rows.length !== list.length || list.some((row, index) =>
      rows[index].item.dataset.test !== `vt-${row.test}`);
    if (structureChanged) {
      rows = list.map(createRow);
      items.replaceChildren(...rows.map(row => row.item));
      root.style.setProperty("--tt-rows", rows.length);
    }
    list.forEach((row, index) => {
      const { item, en, ja, note } = rows[index];
      if (item.disabled !== row.disabled) item.disabled = row.disabled;
      if (en.textContent !== row.en) {
        // GALLERY の達成率だけを小さく添える。ボタンの読み上げ名は変えない。
        const rate = row.en.match(/ \d+%$/);
        en.textContent = rate ? row.en.slice(0, rate.index) : row.en;
        if (rate) en.append(el("small.vt-tt-rate", { text: rate[0] }));
      }
      setText(ja, row.ja);
      // 旧経路の textOf 同様、章と DAY の間の全角空白も半角1つにする。
      setText(note, row.note.replace(/\s+/g, " ").trim());
      note.toggleAttribute("hidden", !row.note);
    });
    // 決定を押すだけで本編へ入れるよう、いちばん使う行を選んでおく（セーブがあれば CONTINUE）
    if (!usable(list[pick])) {
      const resume = list.findIndex(row => row.test === "title-continue" && usable(row));
      pick = resume >= 0 ? resume : Math.max(0, list.findIndex(usable));
    }
    renderPick();
  }

  function readLegacyTitle() {
    const live = document.querySelector("#screen > .title");
    if (!live) return null;
    const artNode = live.querySelector(".title-art");
    const img = live.querySelector("img.title-logo");
    return {
      items: liveItems().map(node => ({
        test: node.dataset.test, disabled: node.disabled,
        en: textOf(node.querySelector(".ti-en")) || textOf(node),
        ja: textOf(node.querySelector(".ti-ja")), note: textOf(node.querySelector(".ti-note")),
      })),
      artUrl: artNode ? cssUrl(getComputedStyle(artNode).backgroundImage) : "",
      logo: img && img.complete && img.naturalWidth ? img.currentSrc || img.src : "",
      version: textOf(live.querySelector(".title-ver")),
    };
  }

  logo.addEventListener("error", () => { logo.hidden = true; });
  function sync() {
    // 外枠の定期確認では、データが変わった時だけ縦タイトルを更新する。
    const next = getVerticalTitle();
    if (next && next === direct && next.revision === renderedRevision) return;
    direct = next;
    renderedRevision = next?.revision;
    const title = direct ?? readLegacyTitle();
    if (!title) return;
    syncMenu(title.items);
    pic.disabled = !title.canChangeArt;
    const url = title.artUrl;
    if (url && url !== artUrl) { artUrl = url; art.src = url; }
    frame.setAmbient(url || bg.src);
    if (title.logo && logo.getAttribute("src") !== title.logo) {
      logo.src = title.logo;
      logo.hidden = false;
    } else if (!title.logo) logo.hidden = true;
    setText(ver, title.version);
    frame.setChips([]);
    frame.setPad({});
    frame.setHud("none");
  }

  return {
    name: "title",
    layout: "full", // 下画面（十字キーと丸ボタン）を出さない（VPM07）
    enter() {
      frame.over.append(root);
      frame.over.hidden = false;
      clearTimeout(entryTimer);
      root.classList.remove("vt-tt-enter", "vt-tt-ready"); void root.offsetWidth;
      if (!matchMedia("(prefers-reduced-motion: reduce)").matches && !document.body?.classList.contains("reduce-shake")) {
        root.classList.add("vt-tt-enter");
        entryTimer = setTimeout(skipEntry, 1150);
      } else root.classList.add("vt-tt-ready");
    },
    leave() {
      direct = null;
      clearTimeout(entryTimer);
    },
    sync,
    dir(dir) {
      if (skipEntry()) return;
      const list = liveItems();
      if (!list.length || pick < 0) return;
      // 短い端末の2列メニューも、表示中の段と列に沿って移動する。
      const columns = rows[1] && rows[0].item.offsetTop === rows[1].item.offsetTop ? 2 : 1;
      if (dir === "left" || dir === "right") {
        const next = pick + (dir === "right" ? 1 : -1);
        if (Math.floor(next / columns) !== Math.floor(pick / columns) || !usable(list[next])) return;
        pick = next;
      } else if (dir === "up" || dir === "down") {
        const count = Math.ceil(list.length / columns);
        let row = Math.floor(pick / columns);
        for (let i = 0; i < count; i++) {
          row = (row + (dir === "down" ? 1 : count - 1)) % count;
          // 5項目のときだけ最後の「設定」が2列にまたがる。
          const next = Math.min(row * columns + pick % columns, list.length - 1);
          if (usable(list[next])) { pick = next; break; }
        }
      }
      renderPick();
      if (root.contains(document.activeElement)) rows[pick].item.focus({ preventScroll: true });
    },
    a() { if (!skipEntry()) choose(); },
    chip() {},
    tap() {},
  };
}
