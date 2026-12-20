// 本編の在庫と計量ボタンを、縦試作のジャンル別の棚に並べる。
import { el } from "../../../core/util.js";
import { setAttr, setFlag, setText } from "../../../core/dom-write.js";
import { DB } from "../../../core/data.js";
import { flavorColor, mixColor, showMixAmount } from "../../../craft/art.js";
import { mixAccents } from "../../../craft/mix-base.js";
import { mixTaste } from "../../../craft/mix-taste.js";
import { mixLeafCount } from "../../../craft/flavor-life.js";
import { FLAVORS } from "../../../daily/tonari-floor-data.js";
import { GENRES } from "./art.js";
import { heatPreference, makerOfFlavor, MAKER_SPECS, usesCraftEquipment } from "../../../craft/temperature-model.js";
import { sessionAtBench } from "../../../craft/session.js";
import { state } from "../../../core/state.js";
import { masteryLevel } from "../../../core/flavor-mastery.js";
import { mixHeatPlan } from "./equipment.js";

const shelfState = new WeakMap();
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

// 判定は本編のまま。決定できないときは、量を足すか、入れ替えるかを示す。
function mixAction(rule, ready) {
  if (ready) return "この配合で決定";
  const { flavor, exact, singleConflict } = rule;
  const total = Number(rule.total), missing = rule.required ? rule.required - rule.grams : 0;
  if (singleConflict === "true") return "葉を1種類にするか「単体で勝負」を解除";
  if (exact && (total > Number(exact) || total !== Number(rule.grams))) return `${flavor}だけで${exact}gに調整`;
  if (missing > rule.cap - total) return `ほかの葉を減らして${flavor}をあと${missing}g`;
  if (missing > 0) return `${flavor}をあと${missing}g`;
  if (total < Number(rule.minimum)) return `あと${rule.minimum - total}gで決定できる`;
  return "課題に合う葉を選んでください";
}

function mixTarget({ flavor, required, grams, exact }) {
  if (!flavor) return "配合の内訳";
  if (exact) return `${flavor}単体 ${exact}g`;
  return Number(grams) >= Number(required) ? `${flavor} ${required}g以上 ✓` : `${flavor} ${grams}/${required}g`;
}

export const mixView = {
  id: "mix", step: "mix", intro: true,
  match: panel => !!panel.querySelector(".mix"),
  tutorial: ({ lines, extras }) => [
    ...lines.map(say => ({ target: "ctrl", say })),
    { target: "shelf", say: "棚から葉を選ぶ。選ぶだけなら量は変わらないぞ" },
    { target: "selected", say: "＋と−で1gずつ調整だ。長押しでも変えられる" },
    { target: "summary", say: "入れた葉は、内訳を押して選び直せるぞ" },
    ...extras.map(line => ({ target: "ctrl", ...line })),
  ],
  create({ relay, hold }) {
    const grams = el("b.vtc-scale-digits", { text: "0.0g" });
    const vessel = el("div.vtc-scale-vessel");
    const pic = el("div.vtc-scale", [image("vtc-scale-base", "ui-scale"), vessel, grams]);
    const goal = el("b"), totalLabel = el("b");
    const bar = el("div.vtc-mix-bar", { "aria-hidden": "true" });
    const list = el("div.vtc-mix-list", { role: "group", "aria-label": "配合の内訳" });
    const empty = el("span", { text: "まだ葉が入っていません" });
    const summary = el("div.vtc-mix-summary", { dataset: { test: "vt-mix-summary" } }, [
      el("div.vtc-mix-target", [goal, totalLabel]), bar, list,
    ]);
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
    const arrow = (direction, label) => el("button.vtc-mix-arrow", {
      type: "button", "aria-label": label, text: direction < 0 ? "‹" : "›",
      onclick: () => shelf.scrollBy({ left: direction * shelf.clientWidth * .8, behavior: "smooth" }),
    });
    const prev = arrow(-1, "前の葉"), next = arrow(1, "次の葉");
    const shelfRow = el("div.vtc-mix-shelf", [prev, shelf, next]);
    function edges() {
      setFlag(prev, "disabled", shelf.scrollLeft < 1);
      setFlag(next, "disabled", shelf.scrollLeft + shelf.clientWidth >= shelf.scrollWidth - 1);
    }
    shelf.addEventListener("scroll", edges);
    const resize = new ResizeObserver(edges);
    resize.observe(shelf);
    const selected = el("div.vtc-mix-selected");
    const ok = el("button.vtc-mix-ok", { type: "button", text: "決定", disabled: true, dataset: { test: "vt-mix-ok" } });
    const tools = el("div.vtc-mix-tools", { hidden: true });
    const ctrl = el("div.vtc-mix-controls", [summary, shelfHead, shelfRow, el("div.vtc-mix-footer", [tools, selected, ok])]);
    let panel, selection, rows = [], chosen, picker, baseSource, baseButton;
    let swapping = false, flavorNote = "";
    const extras = [], holds = new Map();
    const available = source => source?.isConnected && !source.disabled && !source.closest("[inert]");
    function proxy(source, repeat = false) {
      const button = el("button.vtc-bench-button", { type: "button", text: source.textContent,
        "aria-label": source.getAttribute("aria-label"), dataset: { test: "vt-" + source.dataset.test },
        onclick: event => {
          if (!available(source) || button.disabled) return;
          if (repeat) source.dispatchEvent(new MouseEvent("click", { bubbles: true, detail: event.detail }));
          else relay(source);
        } });
      if (repeat) holds.set(button, hold(button, () => available(source) ? source : null, () => {
        if (available(source)) source.dispatchEvent(new MouseEvent("click", { bubbles: true, detail: 1 }));
      }));
      return button;
    }
    function reveal(node) {
      if (!node.hidden) node.scrollIntoView({ block: "nearest", inline: "nearest" });
    }
    function select(item) {
      if (chosen !== item) {
        if (chosen) { holds.get(chosen.minus).end(); holds.get(chosen.plus).end(); }
        for (const button of [chosen?.tile, chosen?.entry]) setAttr(button, "aria-pressed", "false");
        chosen = item;
        selection.flavor = item.id;
        for (const button of [item.tile, item.entry]) setAttr(button, "aria-pressed", "true");
        selected.replaceChildren(item.info, item.minus, item.amount, item.plus);
      }
      reveal(item.tile);
      reveal(item.entry);
    }
    function filter(genre, focus = chosen) {
      const maker = picker?.value || "";
      const available = rows.filter(item => !maker || item.maker === maker);
      for (const chip of genres.children) {
        const key = chip.dataset.genre;
        chip.disabled = !!key && !available.some(item => item.families.includes(key));
        if (chip.disabled && genre === key) genre = "";
      }
      Object.assign(selection, { genre, maker });
      for (const chip of genres.children) chip.setAttribute("aria-pressed", String(chip.dataset.genre === genre));
      for (const item of rows) item.tile.hidden = (!!maker && item.maker !== maker) || (!!genre && !item.families.includes(genre));
      const visible = rows.filter(item => !item.tile.hidden);
      shelf.style.setProperty("--shelf-columns", Math.max(1, Math.min(visible.length, 3)));
      shelf.toggleAttribute("data-overflow", visible.length > 3);
      prev.hidden = next.hidden = visible.length <= 3;
      shelf.scrollLeft = 0;
      if (visible.length) select(visible.includes(focus) ? focus : visible[0]);
      edges();
    }
    for (const id of ["", ...Object.keys(GENRES)]) {
      const chip = id ? genre(id, true) : el("button.vtc-genre", { type: "button", text: "すべて", style: { "--g": "var(--acc)" } });
      chip.dataset.genre = id;
      chip.setAttribute("aria-pressed", "false");
      chip.onclick = () => filter(selection.genre === id ? "" : id);
      genres.append(chip);
    }
    ok.onclick = () => { const source = panel?.querySelector('[data-test="mix-ok"]'); if (available(source)) relay(source); };
    return { pic, ctrl, spots: { shelf, selected, ok, summary },
      leave() { resize.disconnect(); holds.forEach(h => h.end()); },
      coach(bench) {
        if (swapping) {
          const help = sessionAtBench(bench).singleStyle ? "単体で勝負" : rows.length === 1 ? "このまま決定できる"
            : chosen?.id === baseSource.dataset.base ? "量を変えると自由配合" : "＋で1g交換　−で戻す";
          return `${help}\n${flavorNote}`;
        }
        const plan = mixHeatPlan(sessionAtBench(bench));
        return plan || bench.querySelector(".bench-hint")?.textContent || "";
      },
      thermo: () => ({ node: panel?.querySelector(".mix-temperature-preview .thermo"), mode: "bands" }),
      sync(next, bench) {
        panel = next;
        const live = panel.querySelector(".mix");
        if (!live) return;
        if (!rows.length) {
          const craft = usesCraftEquipment(sessionAtBench(bench));
          const sources = [...live.querySelectorAll(".flavor-row")];
          baseSource = live.querySelector(".mix-base");
          const base = baseSource?.dataset.base;
          const accents = base ? mixAccents(sources.filter(r => Number(r.dataset.limit) >= 1)
            .map(r => r.dataset.flavor), base, DB.flavorById) : new Map();
          if (base) {
            baseButton = proxy(baseSource);
            baseButton.classList.add("vtc-base");
            const order = [...accents.keys(), base];
            const rank = row => order.includes(row.dataset.flavor) ? order.indexOf(row.dataset.flavor) : order.length;
            sources.sort((a, b) => rank(a) - rank(b));
          }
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
          rows = sources.map(row => {
            const id = row.dataset.flavor, f = FLAVORS[id];
            const family = categoryFamily[DB.flavorById[id]?.category];
            const families = [...new Set([...(f ? [f.family, ...f.also] : family ? [family] : []), ...(id === "double_apple" ? ["fruit"] : [])])];
            const name = f?.full || row.querySelector(".fr-feature b").textContent;
            const pack = packageCrop(row);
            const badge = el("b.vtc-leaf-grams");
            const tile = el("button.vtc-leaf", { type: "button", "aria-label": [`${name}を選ぶ`, ...families.map(key => GENRES[key].name)].join("、"), "aria-pressed": "false",
              dataset: { test: "vt-mix-select-" + id } }, [pack, el("span.vtc-leaf-name", { text: name }), el("span.vtc-leaf-tags", families.map(key => genre(key, false))), badge]);
            const sourceInfo = row.querySelector(".fr-feature");
            if (accents.has(id)) tile.append(el("span.vtc-accent", { text: accents.get(id) }));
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
            const color = flavorColor(id);
            const segment = el("i", { style: { background: color } });
            const count = el("b");
            const entry = el("button", { type: "button", hidden: true, "aria-pressed": "false",
              dataset: { test: "vt-mix-entry-" + id }, style: { "--leaf": color } }, [el("span", { text: name }), count]);
            const item = { id, maker, families, tile, info, minus, plus, plusSource, badge, amount: el("b"), liveAmount: row.querySelector(".fr-g"),
              entry, count, segment, limit: Number(row.dataset.limit) };
            entry.onclick = () => {
              if (!tile.hidden) return select(item);
              if (picker && picker.value !== maker) picker.value = "";
              filter(item.families.includes(selection.genre) ? selection.genre : "", item);
            };
            tile.onclick = event => {
              if (event.detail && moved) return;
              select(item);
            };
            return item;
          });
          shelf.replaceChildren(...rows.map(r => r.tile));
          bar.replaceChildren(...rows.map(r => r.segment));
          list.replaceChildren(baseButton || empty, ...rows.map(r => r.entry));
          selection = shelfState.get(live) || {};
          shelfState.set(live, selection);
          const makers = [...new Set(rows.map(item => item.maker))];
          if (craft && makers.length > 1) {
            picker = el("select", { "aria-label": "フレーバーメーカー", dataset: { test: "vt-mix-maker" } }, [
              el("option", { value: "", text: "すべてのメーカー" }),
              ...makers.map(id => {
                const heat = rows.filter(item => item.maker === id).map(item => DB.flavorById[item.id].heat_tolerance);
                const low = heatPreference(Math.min(...heat)), high = heatPreference(Math.max(...heat));
                return el("option", { value: id, text: `${MAKER_SPECS[id].label} · ${low === high ? low + "向き" : low + "〜" + high}` });
              }),
            ]);
            picker.value = makers.includes(selection.maker) ? selection.maker : "";
            picker.onchange = () => filter(selection.genre);
            shelfHead.prepend(el("label.vtc-maker-picker", [el("b", { text: "メーカー" }), picker]));
          }
          filter(selection.genre || "", rows.find(item => item.id === selection.flavor));
        }
        const rule = live.querySelector(".reg-line").dataset;
        const total = Number(rule.total), cap = Number(rule.cap);
        const cs = sessionAtBench(bench);
        swapping = baseSource?.getAttribute("aria-pressed") === "true";
        if (baseButton) {
          setFlag(baseButton, "hidden", baseSource.hidden);
          setText(baseButton, baseSource.textContent);
          setAttr(baseButton, "aria-pressed", String(swapping));
        }
        let changed = false;
        for (const item of rows) {
          const amount = item.liveAmount.textContent;
          if (item.shownAmount !== amount) {
            changed = true;
            item.shownAmount = amount;
            const weight = parseFloat(amount);
            setText(item.amount, amount);
            setText(item.badge, weight ? String(weight) : "");
            item.entry.hidden = !weight;
            setText(item.count, amount);
            if (chosen === item && weight) reveal(item.entry);
            item.minus.disabled = !weight;
            if (!weight) holds.get(item.minus).end();
          }
          const exchange = swapping && item.id !== baseSource.dataset.base;
          const full = exchange ? item.plusSource.disabled : total + 1 > cap || parseFloat(amount) + 1 > item.limit;
          setFlag(item.plus, "disabled", full);
          if (full) holds.get(item.plus).end();
        }
        if (changed) {
          for (const item of rows) item.segment.style.width = (parseFloat(item.shownAmount) * 100 / (swapping ? total : cap)) + "%";
          if (swapping) {
            const taste = cs.mode === "tournament" && cs.chapter === 2 ? "" : mixTaste(cs.mix).tags.at(-1);
            flavorNote = [taste, `葉の持ち ${mixLeafCount(cs)}`].filter(Boolean).join("　");
          }
          vessel.style.setProperty("--mix-color", mixColor(cs.mix));
        }
        for (const { source, button } of extras) {
          setFlag(button, "disabled", source.disabled);
          if (source.hasAttribute("aria-pressed")) setAttr(button, "aria-pressed", source.getAttribute("aria-pressed"));
        }
        setFlag(empty, "hidden", total > 0);
        setText(goal, mixTarget(rule));
        setText(totalLabel, swapping ? `1g交換　${total}g` : rule.minimum === rule.cap ? `合計 ${total} / ${cap}g` : `合計 ${total}g　上限${cap}g`);
        showMixAmount(vessel, cs, total, cap, 145);
        setText(grams, `${total.toFixed(1)}g`);
        const source = live.querySelector('[data-test="mix-ok"]');
        setFlag(ok, "disabled", source.disabled);
        setText(ok, mixAction(rule, !source.disabled));
        setAttr(ok, "title", source.textContent);
      },
    };
  },
};
