// 本編の在庫と計量ボタンを、縦試作のジャンル別の棚に並べる。
import { el } from "../../../core/util.js";
import { setAttr, setFlag, setText } from "../../../core/dom-write.js";
import { DB } from "../../../core/data.js";
import { mixBowlPreview } from "../../../craft/art.js";
import { FLAVORS } from "../../../daily/tonari-floor-data.js";
import { GENRES } from "./art.js";
import { heatPreference, makerOfFlavor, MAKER_SPECS, usesCraftEquipment } from "../../../craft/temperature-model.js";
import { sessionAtBench } from "../../../craft/session.js";
import { state } from "../../../core/state.js";
import { masteryLevel } from "../../../core/flavor-mastery.js";
import { mixHeatPlan } from "./equipment.js";

const shelfState = new WeakMap();
const redLeaves = new Set(["double_apple", "blueberry", "strawberry", "grape", "watermelon"]);
const categoryFamily = { fruit: "fruit", sweet: "sweet", cooling: "fresh", spice: "fresh", floral: "deep" };
const art = new URL("previews/portrait-stage/img/", document.baseURI);
const image = (cls, name) => el("img." + cls, { src: new URL(name + ".webp", art).href, alt: "" });
function genre(id, named) {
  const { name, icon, color } = GENRES[id];
  return el(named ? "button.vtc-genre" : "i.vtc-genre", { type: named ? "button" : null,
    "aria-label": name, title: name, style: { "--g": color },
    html: '<svg aria-hidden="true" viewBox="0 0 24 24">' + icon + "</svg>" + (named ? "<b>" + name + "</b>" : "") });
}

// 商品画像の元の切り出し範囲を保ち、棚の高さに合わせて拡縮する。
function packageCrop(row) {
  const source = row.querySelector(".fr-package img");
  if (!source) return row.querySelector(".fr-package").cloneNode(true);
  const w = parseFloat(source.parentElement.style.width), h = parseFloat(source.parentElement.style.height);
  const pct = (prop, size) => (parseFloat(source.style[prop]) / size * 100) + "%";
  const picture = el("img", { src: source.src, alt: "", style: { width: pct("width", w), height: pct("height", h),
    left: pct("left", w), top: pct("top", h) } });
  return el("span.fr-package", [el("span.vtc-packet", { style: { aspectRatio: w + " / " + h } }, [picture])]);
}
export const mixView = {
  id: "mix", step: "mix", intro: true,
  match: panel => !!panel.querySelector(".mix"),
  tutorial: ({ lines, extras }) => [
    ...lines.map(say => ({ target: "ctrl", say })),
    { target: "shelf", say: "葉をタップすると1g入る。下の＋／−でも調整できる" },
    ...extras.map(line => ({ target: "ctrl", ...line })),
  ],
  create({ relay, hold }) {
    const layers = ["empty", "partial-brown", "partial", "normal-brown", "normal"].map(s => image("vtc-scale-bowl", "ui-bowl-" + s));
    const grams = el("b.vtc-scale-digits", { text: "0.0g" });
    const vessel = el("div.vtc-scale-vessel", { hidden: true });
    const pic = el("div.vtc-scale", [image("vtc-scale-base", "ui-scale"), ...layers, vessel, grams]);
    const shelf = el("div.vtc-leaves", { "aria-label": "フレーバーの棚", role: "group" }), genres = el("div.vtc-genres");
    // 横送りはブラウザーのスクロールに任せる。指をずらした操作のクリックは計量に渡さない。
    let pointer = null, moved = false;
    shelf.addEventListener("pointerdown", event => {
      if (!event.isPrimary) return;
      pointer = { id: event.pointerId, x: event.clientX, y: event.clientY };
      moved = false;
    });
    shelf.addEventListener("pointermove", event => {
      if (event.pointerId !== pointer?.id) return;
      if (Math.hypot(event.clientX - pointer.x, event.clientY - pointer.y) >= 8) moved = true;
    });
    shelf.addEventListener("pointercancel", event => {
      if (event.pointerId !== pointer?.id) return;
      moved = true;
      pointer = null;
    });
    shelf.addEventListener("pointerup", event => {
      if (event.pointerId === pointer?.id) pointer = null;
    });
    const shelfHead = el("div", [genres]);
    const selected = el("div.vtc-mix-selected");
    const ok = el("button.vtc-mix-ok", { type: "button", text: "決定", disabled: true, dataset: { test: "vt-mix-ok" } });
    const tools = el("div.vtc-mix-tools", { hidden: true });
    const ctrl = el("div.vtc-mix-controls", [shelfHead, shelf, el("div.vtc-mix-footer", [tools, selected, ok])]);
    let panel, selection, rows = [], chosen, sort, shownVessel;
    const extras = [], holds = [];
    const layerOpacity = [];
    const available = source => source?.isConnected && !source.disabled && !source.closest("[inert]");
    function proxy(source, repeat = false) {
      const button = el("button.vtc-bench-button", { type: "button", text: source.textContent,
        "aria-label": source.getAttribute("aria-label"), dataset: { test: "vt-" + source.dataset.test },
        onclick: event => {
          if (!available(source)) return;
          if (repeat) source.dispatchEvent(new MouseEvent("click", { bubbles: true, detail: event.detail }));
          else relay(source);
        } });
      if (repeat) holds.push(hold(button, () => available(source) ? source : null, () => {
        if (available(source)) source.dispatchEvent(new MouseEvent("click", { bubbles: true, detail: 1 }));
      }));
      return button;
    }
    function select(item) {
      if (chosen === item) return;
      chosen?.tile.setAttribute("aria-pressed", "false");
      chosen = item;
      selection.flavor = item.id;
      item.tile.setAttribute("aria-pressed", "true");
      selected.replaceChildren(item.info, item.minus, item.amount, item.plus);
    }
    function resetShelf() {
      const visible = rows.filter(item => !item.tile.hidden).length;
      shelf.style.setProperty("--shelf-columns", Math.max(1, Math.min(visible, 3)));
      shelf.toggleAttribute("data-overflow", visible > 3);
      shelf.scrollLeft = 0;
    }
    function sortBy(id) {
      sort = id;
      if (selection) selection.genre = id;
      for (const chip of genres.children) chip.setAttribute("aria-pressed", String(chip.dataset.genre === id));
      for (const item of rows) {
        const dim = !!id && !item.families.includes(id);
        item.tile.style.order = dim ? 1 : 0;
        item.tile.classList.toggle("dim", dim);
      }
      resetShelf();
    }
    function filterMaker(value) {
      selection.maker = value;
      for (const item of rows) item.tile.hidden = !!value && item.maker !== value;
      if (chosen?.tile.hidden) {
        const visible = rows.find(item => !item.tile.hidden);
        if (visible) select(visible);
      }
      resetShelf();
    }
    for (const id of Object.keys(GENRES)) {
      const chip = genre(id, true);
      chip.dataset.genre = id;
      chip.setAttribute("aria-pressed", "false");
      chip.onclick = () => sortBy(sort === id ? null : id);
      genres.append(chip);
    }
    ok.onclick = () => { const source = panel?.querySelector('[data-test="mix-ok"]'); if (available(source)) relay(source); };
    return { pic, ctrl, spots: { shelf, selected, ok },
      leave() { holds.forEach(h => h.end()); },
      coach(bench) {
        const progress = panel?.querySelector(".reg-line")?.dataset.progress;
        if (progress) return progress;
        const plan = mixHeatPlan(sessionAtBench(bench));
        const regulation = panel?.querySelector(".reg-line:not(.ok)")?.textContent;
        return plan ? [regulation, plan].filter(Boolean).join("。") : bench.querySelector(".bench-hint")?.textContent || "";
      },
      thermo: () => ({ node: panel?.querySelector(".mix-temperature-preview .thermo"), mode: "bands" }),
      sync(next, bench) {
        panel = next;
        const live = panel.querySelector(".mix");
        if (!live) return;
        if (!rows.length) {
          const craft = usesCraftEquipment(sessionAtBench(bench));
          const option = source => {
            const button = proxy(source);
            extras.push({ source, button });
            return button;
          };
          for (const source of live.querySelectorAll(".mix-list-head > button")) tools.append(option(source));
          const recall = live.querySelector(".mix-recall");
          if (recall) {
            const items = Array.from(recall.querySelectorAll("button"), option);
            tools.append(el("details.vtc-mix-recall", [
              el("summary", { text: recall.querySelector("summary").textContent }),
              el("div", items),
            ]));
          }
          tools.hidden = !tools.childElementCount;
          rows = [...live.querySelectorAll(".flavor-row")].map(row => {
            const id = row.dataset.flavor, f = FLAVORS[id];
            const family = categoryFamily[DB.flavorById[id]?.category];
            const families = [...new Set([...(f ? [f.family, ...f.also] : family ? [family] : []), ...(id === "double_apple" ? ["fruit"] : [])])];
            const name = f?.full || row.querySelector(".fr-feature b").textContent;
            const pack = packageCrop(row);
            const badge = el("b.vtc-leaf-grams");
            const tile = el("button.vtc-leaf", { type: "button", "aria-label": [`${name}を1g足す`, ...families.map(key => GENRES[key].name)].join("、"), "aria-pressed": "false",
              dataset: { test: "vt-mix-select-" + id } }, [pack, el("span.vtc-leaf-name", { text: name }), el("span.vtc-leaf-tags", families.map(key => genre(key, false))), badge]);
            const sourceInfo = row.querySelector(".fr-feature");
            const info = proxy(sourceInfo);
            info.replaceChildren(el("strong", { text: sourceInfo.textContent.trim() }));
            // 「酸味」などの札の特徴は棚のアイコンへ。残量・支給・熱の向きは残す。
            const note = row.querySelector(".fr-stock-staff") || row.querySelector(".fr-reg, .fr-stock");
            const stockText = note?.textContent.split(" · ")[0];
            const leaf = DB.flavorById[id], maker = makerOfFlavor(id);
            // 熱の向きは熟練度★2から分かる（FMI01・craft/flavor-knowledge.js）
            const level = masteryLevel(state, id, DB.flavorById);
            if (level === 5) tile.append(el("span.vt-master-mark", { text: "MASTER" }));
            const heatKnown = level >= 2;
            const help = [stockText, craft && heatKnown && heatPreference(leaf?.heat_tolerance) + "向き"].filter(Boolean).join(" · ");
            if (help) info.append(el("small", { text: help }));
            const [minusSource, plusSource] = row.querySelectorAll(".fr-btn");
            const minus = proxy(minusSource, true), plus = proxy(plusSource, true);
            const item = { id, maker, families, tile, info, minus, plus, badge, amount: el("b"), liveAmount: row.querySelector(".fr-g") };
            tile.onclick = event => {
              if (event.detail && moved) return;
              select(item);
              // 下の＋の長押し状態には触れず、本編の計量を1回だけ呼ぶ。
              if (available(plusSource)) plusSource.click();
            };
            return item;
          });
          shelf.replaceChildren(...rows.map(r => r.tile));
          selection = shelfState.get(live) || {};
          shelfState.set(live, selection);
          if (rows.length) select(rows.find(item => item.id === selection.flavor) || rows[0]);
          sortBy(selection.genre || null);
          const makers = [...new Set(rows.map(item => item.maker))];
          if (craft && makers.length > 1) {
            const picker = el("select", { "aria-label": "フレーバーメーカー", dataset: { test: "vt-mix-maker" } }, [
              el("option", { value: "", text: "すべてのメーカー" }),
              ...makers.map(id => {
                const heat = rows.filter(item => item.maker === id).map(item => DB.flavorById[item.id].heat_tolerance);
                const low = heatPreference(Math.min(...heat)), high = heatPreference(Math.max(...heat));
                return el("option", { value: id, text: `${MAKER_SPECS[id].label} · ${low === high ? low + "向き" : low + "〜" + high}` });
              }),
            ]);
            picker.value = makers.includes(selection.maker) ? selection.maker : "";
            picker.onchange = () => filterMaker(picker.value);
            shelfHead.prepend(el("label.vtc-maker-picker", [el("b", { text: "メーカー" }), picker]));
            filterMaker(picker.value);
          }
        }
        let red = 0;
        for (const item of rows) {
          const amount = item.liveAmount.textContent;
          if (item.shownAmount !== amount) {
            item.shownAmount = amount;
            item.weight = parseFloat(amount);
            setText(item.amount, amount);
            setText(item.badge, item.weight ? String(item.weight) : "");
          }
          if (redLeaves.has(item.id)) red += item.weight;
        }
        for (const { source, button } of extras) {
          setFlag(button, "disabled", source.disabled);
          if (source.hasAttribute("aria-pressed")) setAttr(button, "aria-pressed", source.getAttribute("aria-pressed"));
        }
        const lcd = live.querySelector(".lcd").textContent;
        const [total, cap] = lcd.split("/").map(parseFloat);
        const cs = sessionAtBench(bench);
        const id = cs?.equip?.bowl;
        const family = DB.equipById[id]?.family;
        const sharedProfile = Boolean(family);
        vessel.hidden = !sharedProfile;
        const vesselKey = sharedProfile ? `${id}:${family === "silicone" || total > 0}` : "";
        if (vesselKey !== shownVessel) {
          shownVessel = vesselKey;
          for (const layer of layers) layer.hidden = sharedProfile;
          if (family === "silicone") {
            vessel.replaceChildren(mixBowlPreview(cs, 0, 145), mixBowlPreview(cs, 1, 145));
          } else if (sharedProfile) vessel.replaceChildren(mixBowlPreview(cs, total, 145));
        }
        const fill = total / cap, redRatio = total ? red / total : 0;
        const alpha = v => Math.max(0, Math.min(1, v));
        if (family === "silicone") vessel.lastElementChild.style.opacity = alpha(fill / .65);
        const partial = alpha(fill / .26), full = alpha((fill - .5) / .5);
        [1, partial, partial * redRatio, full, full * redRatio].forEach((a, i) => {
          const opacity = a.toFixed(2);
          if (layerOpacity[i] === opacity) return;
          layerOpacity[i] = opacity;
          layers[i].style.opacity = opacity;
        });
        setText(grams, `${total.toFixed(1)}g`);
        const source = live.querySelector('[data-test="mix-ok"]');
        setFlag(ok, "disabled", source.disabled);
        setAttr(ok, "title", source.textContent);
      },
    };
  },
};
