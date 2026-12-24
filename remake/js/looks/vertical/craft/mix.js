// 本編の在庫と計量ボタンを、縦試作のジャンル別の棚に並べる。
import { generatedFlavorArt, flavorPackageArt } from "../../../daily/shop-product-art.js";
import { mixBandLabel } from "../../../craft/thermometer.js";
import { repeatGrams } from "../../../craft/mix-base.js";
import { mixPercents } from "../../../craft/mix-ratio.js";
import { el } from "../../../core/util.js";
import { setAttr, setFlag, setText } from "../../../core/dom-write.js";
import { DB } from "../../../core/data.js";
import { flavorColor, showMixAmount } from "../../../craft/art.js";
import { FLAVORS } from "../../../daily/tonari-floor-data.js";
import { GENRES } from "./art.js";
import { heatPreference, usesCraftEquipment } from "../../../craft/temperature-model.js";
import { sessionAtBench } from "../../../craft/session.js";
import { state } from "../../../core/state.js";
import { masteryLevel } from "../../../core/flavor-mastery.js";
import { step } from "../../../core/stats.js";
import { canSeeLeafHeat } from "../../../core/stat-step-tables.js";
import { growthFeature } from "../../../core/growth-effects.js";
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
function packageCrop(id) {
  const item = generatedFlavorArt(id);
  if (!item) return el("span.fr-package", [flavorPackageArt(id)]);
  const [x, y, w, h] = item.box;
  const pct = (value, size) => (value / size * 100) + "%";
  const picture = el("img", { src: item.url, alt: "", style: { width: pct(item.size[0], w), height: pct(item.size[1], h),
    left: pct(-x, w), top: pct(-y, h) } });
  return el("span.fr-package", [el("span.vtc-packet", { style: { aspectRatio: w + " / " + h } }, [picture])]);
}

// 判定は本編のまま。決定できないときは、量を足すか、入れ替えるかを示す。
function mixAction(rule, ready) {
  if (ready) return "この配合で決定";
  const { flavor, exact, singleConflict } = rule;
  const total = Number(rule.total), missing = rule.required ? rule.required - rule.grams : 0;
  if (singleConflict) return "葉を1種類にするか「単体で勝負」を解除";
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
  match: panel => panel.craftStep?.id === "mix",
  tutorial: ({ lines, extras }) => [
    ...lines.map(say => ({ target: "ctrl", say })),
    { target: "shelf", say: "棚から葉を選ぶ。押すたびに1gずつ入るぞ" },
    { target: "selected", say: "＋と−で1gずつ調整だ。長押しでも変えられる" },
    { target: "summary", say: "入れた葉は、内訳を押して選び直せるぞ" },
    ...extras.map(line => ({ target: "ctrl", ...line })),
  ],
  create({ sync, hold }) {
    const grams = el("b.vtc-scale-digits", { text: "0.0g" });
    const vessel = el("div.vtc-scale-vessel");
    const pic = el("div.vtc-scale", [image("vtc-scale-base", "ui-scale"), vessel, grams]);
    const goal = el("b"), weightGoal = el("b");
    const bar = el("div.vtc-mix-bar", { "aria-hidden": "true" });
    const list = el("div.vtc-mix-list", { role: "group", "aria-label": "配合の内訳" });
    const empty = el("span", { text: "まだ葉が入っていません" });
    const summary = el("div.vtc-mix-summary", { dataset: { test: "vt-mix-summary" } }, [
      el("div.vtc-mix-target", [goal, weightGoal]), bar, list,
    ]);
    const shelf = el("div.vtc-leaves", { "aria-label": "フレーバーの棚", role: "group" });
    const genres = el("div.vtc-genres", { role: "group", "aria-label": "味で絞り込む" });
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
    const ctrl = el("div.vtc-mix-controls", [summary, genres, shelfRow, el("div.vtc-mix-footer", [tools, selected, ok])]);
    let panel, selection, rows = [], chosen, baseSource, baseButton;
    let swapping = false;
    const extras = [], holds = new Map();
    const available = () => panel?.isConnected && panel.craftStep?.id === "mix" && !panel.closest("[inert]");
    function control(source, repeat = false) {
      const act = () => {
        if (!available() || button.disabled || source.disabled) return;
        source.run();
        sync();
      };
      const button = el("button.vtc-bench-button", { type: "button", text: source.label,
        "aria-label": source.aria, dataset: { test: "vt-" + source.test }, onclick: act });
      if (repeat) {
        const grams = repeatGrams(button, act);
        holds.set(button, hold(button, () => available() ? grams.begin() : null, () => {
          button.dispatchEvent(new MouseEvent("click", { bubbles: true, detail: 1 }));
        }));
      }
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
      selection.genre = genre;
      for (const chip of genres.children) {
        chip.setAttribute("aria-pressed", String(chip.dataset.genre === genre));
      }
      for (const item of rows) item.tile.hidden = !!genre && !item.families.includes(genre);
      const visible = rows.filter(item => !item.tile.hidden);
      shelf.style.setProperty("--shelf-columns", Math.max(1, Math.min(visible.length, 3)));
      shelf.toggleAttribute("data-overflow", visible.length > 3);
      prev.hidden = next.hidden = visible.length <= 3;
      shelf.scrollLeft = 0;
      if (visible.length) select(visible.includes(focus) ? focus : visible[0]);
      edges();
    }
    // 未選択なら全件。選んだ印をもう一度押すと元の棚に戻す。
    for (const id of Object.keys(GENRES)) {
      const chip = genre(id, true);
      chip.dataset.genre = id;
      chip.onclick = () => filter(selection.genre === id ? "" : id);
      genres.append(chip);
    }
    ok.onclick = () => { if (available()) panel.craftStep.confirm?.(); };
    return { pic, ctrl, spots: { shelf, selected, ok, summary },
      leave() { resize.disconnect(); holds.forEach(h => h.end()); },
      coach(bench) {
        if (swapping) {
          if (rows.length === 1 || sessionAtBench(bench).singleStyle) return "このまま決められるぞ";
          return chosen?.id === baseSource.id ? "ほかの葉と1gずつ交換できるぞ" : "＋で1g交換　−で戻す";
        }
        const plan = mixHeatPlan(sessionAtBench(bench));
        return plan || bench.craftHint || "";
      },
      thermo() {
        const bands = panel?.craftStep?.bands;
        return bands ? { bands, mode: "bands", label: mixBandLabel(bands) } : null;
      },
      sync(next, bench) {
        panel = next;
        const live = panel.craftStep;
        if (!live) return;
        if (!rows.length) {
          const cs = sessionAtBench(bench);
          const craft = usesCraftEquipment(cs);
          const versus = cs?.practiceKind === "versus";
          baseSource = live.base;
          if (baseSource) {
            baseButton = control(baseSource);
            baseButton.classList.add("vtc-base");
          }
          const option = source => {
            const button = control(source);
            extras.push({ source, button });
            return button;
          };
          for (const source of [live.reuse, live.single]) if (source) tools.append(option(source));
          if (live.recall.length) {
            tools.append(el("details.vtc-mix-recall", [
              el("summary", { text: "香りの記憶" }), el("div", live.recall.map(option)),
            ]));
          }
          tools.hidden = !tools.childElementCount;
          const heatInsight = canSeeLeafHeat(step("insight")) || growthFeature(state, "pairing");
          rows = live.rows.map(row => {
            const { id } = row, f = FLAVORS[id];
            const family = categoryFamily[DB.flavorById[id]?.category];
            const families = [...new Set([...(f ? [f.family, ...f.also] : family ? [family] : []), ...(id === "double_apple" ? ["fruit"] : [])])];
            const name = f?.full || row.info.label;
            const label = el("span.vtc-leaf-name", { text: name });
            if (versus && f?.fullParts.length > 1) {
              label.replaceChildren(...f.fullParts.map(text => el("span", { text })));
            }
            const pack = packageCrop(id);
            const badge = el("b.vtc-leaf-grams");
            const tile = el("button.vtc-leaf", { type: "button", "aria-label": [`${name}を選んで1g入れる`, ...families.map(key => GENRES[key].name)].join("、"), "aria-pressed": "false",
              dataset: { test: "vt-mix-select-" + id } }, [pack, label, el("span.vtc-leaf-tags", families.map(key => genre(key, false))), badge]);
            const info = versus ? el("span.vtc-vs-flavor") : control(row.info);
            const caption = el("span.vtc-mix-caption", [el("strong", { text: row.info.label.trim() })]);
            if (versus) {
              info.append(caption);
              if (cs.effectiveIds.includes(id)) {
                tile.dataset.effective = "true";
                tile.setAttribute("aria-label", `${name}を選んで1g入れる。2g以上で有利`);
              }
            } else info.replaceChildren(caption, el("span.vtc-mix-feature", { text: "特徴を見る" }));
            const stockText = row.stock.replace(/^残り/, "手持ち ");
            const leaf = DB.flavorById[id];
            // 熱の向きは熟練度★2から分かる（FMI01・craft/flavor-knowledge.js）。洞察3段か、盤の「葉の熱の向き」があれば★1から
            const level = masteryLevel(state, id, DB.flavorById);
            if (level === 5) tile.append(el("span.vt-master-mark", { text: "MASTER" }));
            const heatKnown = level >= 2 || heatInsight;
            const help = [stockText, craft && heatKnown && heatPreference(leaf?.heat_tolerance) + "向き"].filter(Boolean).join(" · ");
            if (help && !versus) caption.append(el("small", { text: help }));
            const minus = control(row.minus, true), plus = control(row.plus, true);
            const color = flavorColor(id);
            const segment = el("i", { style: { background: color } });
            const count = el("b");
            const entry = el("button", { type: "button", hidden: true, "aria-pressed": "false",
              dataset: { test: "vt-mix-entry-" + id }, style: { "--leaf": color } }, [el("span", { text: name }), count]);
            const item = { id, families, tile, info, minus, plus, row, badge, amount: el("b"),
              entry, count, segment, limit: row.limit };
            entry.onclick = () => {
              if (!tile.hidden) return select(item);
              filter("", item);
            };
            tile.onclick = event => {
              if (event.detail && moved) return;
              select(item);
              // 棚のタップでも＋ボタンと同じく1g入れる（#5956・オーナー決定 2026-12-22 で縦画面にも展開）。
              // ＋ボタンの click そのものを経由するので、容量・在庫・課題・交換の制限と無効時の扱いは＋と完全に同じ。
              // 長押しリピートは付かない（1タップ=1g、二重加算なし）。
              item.plus.click();
            };
            return item;
          });
          shelf.replaceChildren(...rows.map(r => r.tile));
          bar.replaceChildren(...rows.map(r => r.segment));
          list.classList.toggle("with-ratios", !!live.rule.fixed);
          list.replaceChildren(baseButton || empty, ...rows.map(r => r.entry));
          selection = shelfState.get(live) || {};
          shelfState.set(live, selection);
          for (const chip of genres.children) {
            chip.disabled = !rows.some(item => item.families.includes(chip.dataset.genre));
          }
          filter(selection.genre || "", rows.find(item => item.id === selection.flavor));
        }
        const { rule } = live;
        const total = Number(rule.total), cap = Number(rule.cap);
        const cs = sessionAtBench(bench);
        swapping = !!baseSource?.pressed;
        if (baseButton) {
          setFlag(baseButton, "hidden", baseSource.hidden);
          setText(baseButton, baseSource.label);
          setAttr(baseButton, "aria-pressed", String(swapping));
        }
        const ratios = rule.fixed && total === cap ? mixPercents(cs.mix) : null;
        for (const item of rows) {
          const amount = `${item.row.grams}g`;
          const ratio = ratios?.[item.id];
          setText(item.count, ratio ? `${amount} ${ratio}%` : amount);
          if (item.shownAmount !== amount) {
            item.shownAmount = amount;
            const weight = parseFloat(amount);
            if (item.tile.dataset.effective) item.tile.toggleAttribute("data-active", weight >= 2);
            setText(item.amount, amount);
            setText(item.badge, weight ? String(weight) : "");
            item.segment.style.width = (weight * 100 / cap) + "%";
            item.entry.hidden = !weight;
            if (chosen === item && weight) reveal(item.entry);
            item.minus.disabled = !weight;
            if (!weight) holds.get(item.minus).end();
          }
          const exchange = swapping && item.id !== baseSource.id;
          const full = exchange ? item.row.plus.disabled : total + 1 > cap || parseFloat(amount) + 1 > item.limit;
          setFlag(item.plus, "disabled", full);
          if (full) holds.get(item.plus).end();
        }
        for (const { source, button } of extras) {
          setFlag(button, "disabled", !!source.disabled);
          if ("pressed" in source) setAttr(button, "aria-pressed", String(source.pressed));
        }
        setFlag(empty, "hidden", total > 0);
        setText(goal, total >= cap && !swapping && !rule.flavor && rows.length > 1
          ? "入れ替えは先に－で減らす" : mixTarget(rule));
        // 現在量は秤に、規定量は帯の横に。単体指定では左の課題名に量を含む。
        setText(weightGoal, rule.exact ? "" : rule.minimum === rule.cap ? `規定 ${cap}g` : `${rule.minimum}〜${cap}g`);
        showMixAmount(vessel, cs, total, cap, 145);
        setText(grams, `${rule.fixed ? total : total.toFixed(1)}g`);
        setFlag(ok, "disabled", live.disabled);
        setText(ok, mixAction(rule, !live.disabled));
        setAttr(ok, "title", live.confirmLabel);
      },
    };
  },
};
