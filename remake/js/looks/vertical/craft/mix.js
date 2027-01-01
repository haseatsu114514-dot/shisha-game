import { imagePath } from "../../../core/img-file.js";
// 本編の在庫と計量ボタンを、縦試作のジャンル別の棚に並べる。
import { generatedFlavorArt, flavorPackageArt } from "../../../daily/shop-product-art.js";
import { mixBandLabel } from "../../../craft/thermometer.js";
import { repeatGrams } from "../../../craft/mix-base.js";
import { mixPercents } from "../../../craft/mix-ratio.js";
import { el } from "../../../core/util.js";
import { setAttr, setFlag, setText } from "../../../core/dom-write.js";
import { DB } from "../../../core/data.js";
import { flavorColor, showMixAmount } from "../../../craft/art.js";
import { fxMode } from "../../../craft/fx.js";
import { FLAVORS } from "../../../daily/floor-flavors.js";
import { GENRES } from "./art.js";
import { heatPreference, MAKER_SPECS, usesCraftEquipment } from "../../../craft/temperature-model.js";
import { sessionAtBench } from "../../../craft/session.js";
import { state } from "../../../core/state.js";
import { JUDGE_AXES, panelWeights } from "../../../core/judge-preferences.js";
import { craftJudges } from "./draw-wants.js";
import { masteryLevel } from "../../../core/flavor-mastery.js";
import { step } from "../../../core/stats.js";
import { canSeeLeafHeat } from "../../../core/stat-step-tables.js";
import { growthFeature } from "../../../core/growth-effects.js";
import { mixHeatPlan } from "./equipment.js";
import { leafTastes } from "../../../craft/leaf-tastes.js";

const shelfState = new WeakMap();
// VSは12箱まで従来の2段。これを超える棚だけ、4列2段ずつめくる。
const VS_PAGE_SIZE = 8;
const image = (cls, name) => el("img." + cls, { src: new URL(imagePath("previews/portrait-stage/img/" + name + ".webp"), document.baseURI).href, alt: "" });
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
  return el("span.fr-package", [el("span.vtc-packet", { style: { aspectRatio: w + " / " + h, "--packet-h": h / w } }, [picture])]);
}

// 判定は本編のまま。決定できないときは、量を足すか、入れ替えるかをスミさんの一言で示す。
function mixAdvice(rule, onboarding) {
  const { flavor, required, exact, singleConflict } = rule;
  const total = Number(rule.total), missing = rule.required ? rule.required - rule.grams : 0;
  if (!total) {
    if (exact) return `${flavor}だけを${exact}g量る`;
    const weight = `合計${rule.minimum}g${rule.fixed || (onboarding && rule.minimum === rule.cap) ? "" : "以上"}`;
    return flavor ? `${flavor}${required}g以上 ${weight}` : weight + "で配合を決める";
  }
  if (singleConflict) return "葉を1種類にするか「単体で勝負」を解除";
  if (exact && (total > Number(exact) || total !== Number(rule.grams))) return `${flavor}だけで${exact}gに調整`;
  if (missing > rule.cap - total) return `ほかの葉を減らして${flavor}をあと${missing}g`;
  if (missing > 0) return `${flavor}をあと${missing}g`;
  if (total < Number(rule.minimum)) return `あと${rule.minimum - total}gで決定できる`;
  return "課題に合う葉を選んでください";
}

const mixInks = {
  chocolate: "#be7a59", white_gummy_bear: "#f5f1e4", lavender: "#bc91f2", mountain_mist: "#91c9bd",
};
// 内訳の幅が狭いときも、棚と読み上げには元の銘柄名を残す。
const compactNames = { mountain_mist: "ミスト", white_gummy_bear: "しろくま", double_apple: "アップル" };

function mixWeights(cs) {
  const weights = panelWeights(craftJudges(cs));
  if (!weights) return null;
  // 1.075 も 1.0750000000000002 も 1.08 とし、表示上の同率首位をそろえる。
  const format = new Intl.NumberFormat("ja-JP", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const values = Object.entries(JUDGE_AXES).map(([key, label]) => [label, format.format(weights[key])]);
  const highest = format.format(Math.max(weights.tech, weights.draw, weights.taste));
  const equal = values.every(([, value]) => value === highest);
  return el("div.vtc-mix-weights", { role: "group", "aria-label": "審査員の平均倍率" }, [
    el("span", weights.special ? "通常平均" : "審査全体"),
    ...values.map(([label, value]) => el(!equal && value === highest ? "strong" : "b", label + "×" + value)),
    weights.special ? el("span", "別枠" + weights.special + "人") : null,
  ]);
}

// 棚の箱から、今足した1gの目盛りに色を運ぶ。伸び途中のバーの幅は参照しない。
function flyGram(ctrl, bar, grams, item, at, full) {
  if (!ctrl.animate || fxMode() !== "full") return;
  const { pack, color } = item.summary;
  const area = ctrl.getBoundingClientRect(), track = bar.getBoundingClientRect();
  // 絞り込みで棚の外にある葉も、内訳から選ぶと＋で量を増やせる。
  const start = (item.tile.hidden ? item.plus : pack).getBoundingClientRect();
  if (!area.width || !area.height || !start.width) return;
  const sx = ctrl.clientWidth / area.width, sy = ctrl.clientHeight / area.height;
  const x = (start.left + start.width / 2 - area.left) * sx;
  const y = (start.top + start.height * .36 - area.top) * sy;
  const dx = (track.left + track.width * at - area.left) * sx - x;
  const dy = (track.top + track.height / 2 - area.top) * sy - y;
  const curve = x < ctrl.clientWidth / 2 ? 27 : -27;
  if (!item.tile.hidden) pack.animate({ scale: ["1", "1.12 .76", ".93 1.13", "1"] }, { duration: 215, easing: "ease-out" });
  grams.animate({ scale: [1, 1.38, 1], color: ["#ffe07c", "#fff", "#ffe07c"] }, { duration: 215 });
  const flight = el("span.sv-mix-flight", {
    "aria-hidden": "true", style: { left: x + "px", top: y + "px", color },
  });
  ctrl.append(flight);
  // 一度広がった粒が弧を描いて収束する。連打や長押しの間も操作を止めない。
  for (const [i, spread] of [0, -16, 14, -8, 7].entries()) {
    const dot = el("i");
    flight.append(dot);
    const frames = Array.from({ length: 9 }, (_, k) => {
      const t = k / 8, arc = 4 * t * (1 - t);
      const px = dx * t + (curve + spread) * arc;
      const py = dy * t - (Math.abs(dy) * .17 + spread * .6) * arc;
      return { transform: `translate(${px}px, ${py}px) scale(${.38 + arc * .68})`, opacity: t === 0 || t === 1 ? 0 : 1 };
    });
    dot.animate(frames, { delay: i * 21, duration: 280, fill: "both" });
  }
  const flash = el("b", { style: { left: dx + "px", top: dy + "px" } });
  flight.append(flash);
  const hit = flash.animate({ opacity: [0, 1, 0], scale: [.25, 1, .45] },
    { delay: 236, duration: 182, fill: "backwards" });
  hit.onfinish = hit.oncancel = () => flight.remove();
  if (full) bar.classList.add("sv-mix-full");
}

// 水煙VSは棚の上に6枠の内訳。絞り込み中もここから全ての葉を選び直せる。
function versusSummary(ctrl, spots, ok, { mixLimit, onMixSelection }, reuse) {
  const kinds = el("strong"), grams = el("strong"), capacity = el("b");
  const target = el("div.vtc-mix-target", { role: "group" }, [
    el("span", [kinds, " / " + mixLimit + "種"]),
    el("span", [grams, " / ", capacity]),
  ]);
  const bar = el("div.vtc-mix-bar", { "aria-hidden": "true" });
  const empty = el("span", "葉をタップして1gずつ");
  let full = false;
  const list = el("div.vtc-mix-list", { role: "group", "aria-label": "配合の内訳" }, [empty, reuse]);
  spots.summary = el("div.vtc-mix-summary", { dataset: { test: "vt-mix-summary" } }, [
    target, bar, list,
  ]);
  ctrl.prepend(spots.summary);
  // 長押しで0gになると「−」が次の葉のボタンに差し替わる。
  // 離した指の click が同じ位置の別のボタンに来ても、そちらを1g減らさない。
  let pressed;
  ctrl.addEventListener("pointerdown", event => { pressed = event.target.closest("button"); }, true);
  ctrl.addEventListener("click", event => {
    if (event.detail && pressed && !pressed.isConnected && event.target.closest("button") !== pressed) {
      event.preventDefault();
      event.stopPropagation();
    }
    pressed = null;
  }, true);
  ok.classList.remove("vtc-ok");
  return {
    select(item, selected) {
      setAttr(item.summary.entry, "aria-pressed", String(selected));
      item.summary.segment.classList.toggle("is-current", selected);
      if (selected) onMixSelection?.(item.id, item.tile.hidden);
    },
    add(item, name, pack, onclick) {
      // バーと内訳の色を対応させる。同じ系統で同色になる葉は箱の色で分ける。
      const color = mixInks[item.id] ?? flavorColor(item.id);
      const segment = el("i", { style: { background: color } });
      const count = el("b");
      const caption = compactNames[item.id] ?? FLAVORS[item.id]?.label ?? name;
      const title = el("span.vtc-mix-name", caption);
      const entry = el("button", { type: "button", hidden: true, "aria-pressed": "false",
        dataset: { test: "vt-mix-entry-" + item.id }, style: { "--leaf-ink": color }, onclick,
      }, [pack.cloneNode(true), title, count]);
      bar.append(segment);
      list.append(entry);
      const addLabel = item.tile.getAttribute("aria-label");
      const selectLabel = [name + "を選ぶ", ...item.families.map(key => GENRES[key].name)].join("、");
      return { name, caption, title, segment, count, entry, addLabel, selectLabel, pack, color };
    },
    sync(rows, total, cap, disabled) {
      const atCapacity = total >= cap;
      let used = 0, subtotal = 0, added;
      for (const item of rows) {
        const { entry, segment, count, selectLabel, addLabel } = item.summary;
        if (full !== atCapacity) setAttr(item.tile, "aria-label", atCapacity ? selectLabel : addLabel);
        const weight = Number(item.row.grams);
        subtotal += weight;
        if (weight) used++;
        if (count.textContent !== weight + "g") {
          if (count.textContent === (weight - 1) + "g") added = { item, at: (subtotal - .5) / cap };
          setText(count, weight + "g");
          setAttr(entry, "aria-label", item.summary.name + "、" + weight + "gを選択");
          segment.style.width = (weight * 100 / cap) + "%";
          entry.hidden = !weight;
        }
      }
      if (full && !atCapacity) bar.classList.remove("sv-mix-full");
      full = atCapacity;
      setFlag(empty, "hidden", total > 0 || !!reuse);
      if (reuse) setFlag(reuse, "hidden", total > 0);
      // 内訳が広い間は棚と同じ銘柄名で探せる。3種からは従来の略称に戻す。
      if (kinds.textContent !== String(used)) {
        for (const { summary } of rows) setText(summary.title, used < 3 ? summary.name : summary.caption);
        setText(kinds, String(used));
      }
      setText(grams, String(total));
      if (capacity.textContent !== cap + "g") {
        setText(capacity, cap + "g");
        bar.style.setProperty("--mix-cap", cap);
      }
      setAttr(target, "aria-label", `最大${mixLimit}種類のうち${used}種類、${cap}g中${total}g`);
      const action = disabled ? "あと" + (cap - total) + "gで決定できる" : "この配合で決定";
      setText(ok, disabled ? "あと" + (cap - total) + "g" : "決定");
      setAttr(ok, "aria-label", action);
      if (added) flyGram(ctrl, bar, grams, added.item, added.at, full);
    },
  };
}

export const mixView = {
  id: "mix", step: "mix", intro: true,
  match: panel => panel.craftStep?.id === "mix",
  tutorial: ({ lines, extras }) => [
    ...lines.map(say => ({ target: "ctrl", say })),
    { target: "shelf", say: "棚から葉を選ぶ 押すたびに1gずつ入るぞ" },
    { target: "selected", say: "＋と−で1gずつ調整だ 長押しでも変えられる" },
    ...extras.map(line => ({ target: "ctrl", ...line })),
  ],
  create({ sync, hold }) {
    const grams = el("b.vtc-scale-digits", { text: "0.0g" });
    const vessel = el("div.vtc-scale-vessel");
    const pic = el("div.vtc-scale", [image("vtc-scale-base", "ui-scale"), vessel, grams]);
    const shelf = el("div.vtc-leaves", { "aria-label": "フレーバーの棚", role: "group" });
    const genres = el("div.vtc-genres", { role: "group", "aria-label": "味で絞り込む" });
    // 本編はブラウザーの横スクロール。VSのページ送りも指を離したときに計量しない。
    let pager, pageCount = 1;
    let pointer = null, moved = false;
    shelf.addEventListener("pointerdown", event => {
      if (!event.isPrimary) return;
      pointer = { id: event.pointerId, x: event.clientX, y: event.clientY };
      if (pageCount > 1) event.target.setPointerCapture(event.pointerId);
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
      if (event.pointerId !== pointer?.id) return;
      const dx = event.clientX - pointer.x, dy = event.clientY - pointer.y;
      pointer = null;
      if (pageCount > 1 && Math.abs(dx) >= 32 && Math.abs(dx) > Math.abs(dy)) {
        moved = true;
        turnPage(dx < 0 ? 1 : -1);
      }
    });
    const arrow = (direction, label) => el("button.vtc-mix-arrow", {
      type: "button", "aria-label": label, text: direction < 0 ? "‹" : "›",
      onclick: () => shelf.scrollBy({ left: direction * shelf.clientWidth * .8, behavior: "smooth" }),
    });
    const prev = arrow(-1, "前の葉"), next = arrow(1, "次の葉");
    const shelfRow = el("div.vtc-mix-shelf", [prev, shelf, next]);
    function edges() {
      // VSのページ送りはスクロール位置に依存しない。
      if (summary) return;
      setFlag(prev, "disabled", shelf.scrollLeft < 1);
      setFlag(next, "disabled", shelf.scrollLeft + shelf.clientWidth >= shelf.scrollWidth - 1);
    }
    shelf.addEventListener("scroll", edges);
    const resize = new ResizeObserver(edges);
    resize.observe(shelf);
    const selected = el("div.vtc-mix-selected");
    const ok = el("button.vtc-ok.vtc-mix-ok", { type: "button", disabled: true, dataset: { test: "vt-mix-ok" } }, [el("span.vtc-ok-t", { text: "決定" })]);
    const tools = el("div.vtc-mix-tools", { hidden: true });
    const ctrl = el("div.vtc-mix-controls", [genres, shelfRow, el("div.vtc-mix-footer", [tools, selected, ok])]);
    let panel, selection, rows = [], chosen, baseSource, baseButton;
    let swapping = false;
    const extras = [], holds = new Map();
    // 決定後も相手を待つ間は棚が残る。長押しの続きで確定済みの量を変えない。
    const available = () => panel?.isConnected && panel.craftStep?.id === "mix" && !panel.craftStep.done && !panel.closest("[inert]");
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
    function previousMixButton(live) {
      const source = live.reuse;
      if (!source) return null;
      const button = el("button.vtc-mix-use-previous", {
        type: "button", hidden: true, text: "前回の配合を使う", dataset: { test: "vt-" + source.test },
        onclick(event) {
          if (!available() || panel.craftStep !== live || Number(live.rule.total) !== 0 || source.disabled) return;
          source.run();
          const restored = rows.find(item => item.row.grams > 0);
          if (restored && !chosen?.row.grams) {
            if (restored.tile.hidden) filter("", restored);
            else select(restored);
          }
          sync();
          if (event.detail === 0 && chosen?.row.grams) chosen.minus.focus({ preventScroll: true });
        },
      });
      extras.push({ source, button });
      return button;
    }
    function select(item) {
      if (chosen !== item) {
        if (chosen) {
          holds.get(chosen.minus).end();
          holds.get(chosen.plus).end();
          setAttr(chosen.tile, "aria-pressed", "false");
          summary?.select(chosen, false);
        }
        chosen = item;
        selection.flavor = item.id;
        setAttr(item.tile, "aria-pressed", "true");
        selected.replaceChildren(item.info, item.minus, item.amount, item.plus);
        // VSの小画面では親が display: contents。説明は実際の増減キーを照らす。
        if (summary) spots.selected = [item.minus, item.plus];
      }
      summary?.select(item, true);
      if (!summary && !item.tile.hidden) item.tile.scrollIntoView({ block: "nearest", inline: "nearest" });
    }
    function turnPage(direction) {
      if (!available() || pageCount < 2) return;
      const page = selection.page + direction;
      if (page < 0 || page >= pageCount) return;
      filter(selection.genre, chosen, page);
      sync();
    }
    function filter(genre, focus = chosen, page) {
      selection.genre = genre;
      for (const chip of genres.children) {
        chip.setAttribute("aria-pressed", String(chip.dataset.genre === genre));
      }
      const matches = rows.filter(item => !genre || item.families.includes(genre));
      let visible = matches;
      if (summary) {
        shelf.toggleAttribute("data-filtered", !!genre);
        pageCount = matches.length > 12 ? Math.ceil(matches.length / VS_PAGE_SIZE) : 1;
        setFlag(pager, "hidden", pageCount === 1);
        if (pageCount > 1) {
          const index = page ?? Math.floor(Math.max(0, matches.indexOf(focus)) / VS_PAGE_SIZE);
          const start = index * VS_PAGE_SIZE;
          visible = matches.slice(start, start + VS_PAGE_SIZE);
          selection.page = index;
          const last = index === pageCount - 1;
          setText(pager.firstElementChild, (index + 1) + " / " + pageCount);
          setText(pager.lastElementChild, last ? "戻る" : "次へ");
          pager.toggleAttribute("data-back", last);
          setAttr(pager, "aria-label", `銘柄の棚 ${index + 1} / ${pageCount}、${last ? "最初のページに戻る" : "次のページへ"}`);
        } else selection.page = 0;
      }
      const shown = new Set(visible);
      for (const item of rows) setFlag(item.tile, "hidden", !shown.has(item));
      shelf.style.setProperty("--shelf-columns", Math.max(1, Math.min(visible.length, 3)));
      shelf.toggleAttribute("data-overflow", visible.length > 3);
      prev.hidden = next.hidden = visible.length <= 3;
      if (!summary) shelf.scrollLeft = 0;
      // 6種を使い切って棚が全部グレーでも、内訳にある葉の「−」は操作できるようにする。
      const choices = summary ? visible.filter(item => !item.tile.disabled) : visible;
      if (choices.length) select(choices.includes(focus) ? focus : choices[0]);
      else if (summary && visible.length && focus) select(focus);
      edges();
    }
    // 未選択なら全件。選んだ印をもう一度押すと元の棚に戻す。
    for (const id of Object.keys(GENRES)) {
      const chip = genre(id, true);
      chip.dataset.genre = id;
      chip.onclick = () => {
        filter(selection.genre === id ? "" : id);
        if (summary) sync();
      };
      genres.append(chip);
    }
    ok.onclick = () => { if (available()) panel.craftStep.confirm?.(); };
    const spots = { shelf, selected, ok };
    let summary;
    return { pic, ctrl, spots,
      leave() { resize.disconnect(); holds.forEach(h => h.end()); },
      coach(bench) {
        if (panel?.craftStep?.soul) return "魂の一台で決定できるぞ";
        if (swapping) {
          if (rows.length === 1 || sessionAtBench(bench).singleStyle) return "このまま決められるぞ";
          return chosen?.id === baseSource.id ? "ほかの葉と1gずつ交換できるぞ" : "＋で1g交換　−で戻す";
        }
        const live = panel?.craftStep;
        if (!live?.rule) return bench.craftHint || "";
        const session = sessionAtBench(bench);
        if (live.disabled) return mixAdvice(live.rule, session?.onboarding);
        const full = rows.length > 1 && live.rule.total >= live.rule.cap;
        return mixHeatPlan(sessionAtBench(bench)) || (full ? "入れ替えは先に−で減らす" : "このまま決められるぞ");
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
          if (versus) {
            summary = versusSummary(ctrl, spots, ok, cs, previousMixButton(live));
            pager = el("button.vtc-mix-page", {
              type: "button", hidden: true, dataset: { test: "vt-mix-page" },
              onclick: () => turnPage(selection.page === pageCount - 1 ? -selection.page : 1),
            }, [el("span", { "aria-live": "polite" }), el("b")]);
            shelfRow.append(pager);
            // 横払いの慣性で次のタップが消えないようにする。1gの加算は従来のclickだけ。
            shelf.addEventListener("touchmove", event => {
              if (pageCount > 1 && moved && event.touches.length === 1 && event.cancelable) event.preventDefault();
            }, { passive: false });
            spots.genres = genres;
            genres.prepend(el("button.vtc-all", {
              type: "button", text: "すべて", dataset: { genre: "" },
              onclick: () => { filter(""); sync(); },
            }));
            cs.setupGenreTabs(genres);
          }
          const weights = mixWeights(cs);
          if (weights) ctrl.prepend(weights);
          baseSource = live.base;
          if (baseSource) {
            baseButton = control(baseSource);
            baseButton.classList.add("vtc-base");
            tools.append(baseButton);
          }
          const option = source => {
            const button = control(source);
            extras.push({ source, button });
            return button;
          };
          for (const source of [!versus && live.reuse, live.single]) if (source) tools.append(option(source));
          // VSの同店再戦では直前の一台を内訳から呼び出せる。レシピ帳に同じ項目を重ねない。
          const recall = versus && live.reuse ? live.recall.filter(item => item.test !== "mix-recall-last") : live.recall;
          if (recall.length) {
            tools.append(el("details.vtc-mix-recall", [
              el("summary", { text: "レシピ帳" }), el("div", recall.map(option)),
            ]));
          }
          tools.hidden = !tools.childElementCount;
          const heatInsight = canSeeLeafHeat(step("insight")) || growthFeature(state, "pairing");
          rows = live.rows.map(row => {
            const { id } = row, f = FLAVORS[id];
            const families = leafTastes(id);
            const name = f?.full || row.info.label;
            const label = el("span.vtc-leaf-name", { text: name });
            if (versus || DB.flavorById[id]?.maker === "onepan") {
              const parts = id === "blueberry" ? ["ブルー", "ベリー"] : id === "chocolate" ? ["チョコ", "レート"] : f?.fullParts;
              if (parts?.length > 1) label.replaceChildren(...parts.map(text => el("span", { text })));
            }
            const pack = packageCrop(id);
            const badge = el("b.vtc-leaf-grams");
            const tile = el("button.vtc-leaf", { type: "button", "aria-label": [`${name}を選んで1g入れる`, ...families.map(key => GENRES[key].name)].join("、"), "aria-pressed": "false",
              dataset: { test: "vt-mix-select-" + id } }, [pack, label, el("span.vtc-leaf-tags", families.map(key => genre(key, false))), badge]);
            const info = versus ? el("span.vtc-vs-flavor") : control(row.info);
            const caption = el("span.vtc-mix-caption", [el("strong", { text: row.info.label.trim() })]);
            const leaf = DB.flavorById[id];
            if (versus) {
              cs.glintNewFlavor?.(id, tile);
              // メーカー名は選択欄だけ。棚を探すときは商品と系統が目印になる。
              const maker = MAKER_SPECS[leaf?.maker]?.label;
              if (maker) info.append(el("small.vtc-vs-maker", maker));
              info.append(caption, el("small.vtc-vs-tastes", families.map(key => {
                const fans = cs.mixTasteFans?.(key);
                return el("span", { style: { color: GENRES[key].color } }, [
                  families.length === 1 ? GENRES[key].label : el("span", {
                    role: "img", "aria-label": GENRES[key].label, html: '<svg aria-hidden="true" viewBox="0 0 24 24">' + GENRES[key].icon + "</svg>",
                  }),
                  fans != null && el("b.vtc-vs-fans", {
                    role: "img", "aria-label": "好きな審査員" + fans + "人", text: "♥" + fans + "人",
                  }),
                ]);
              })));
            } else info.replaceChildren(caption, el("span.vtc-mix-feature", { text: "特徴を見る" }));
            const stockText = row.stock.replace(/^残り/, "手持ち ");
            // 熱の向きは熟練度★2から分かる（FMI01・craft/flavor-knowledge.js）。洞察3段か、盤の「葉の熱の向き」があれば★1から
            const level = masteryLevel(state, id, DB.flavorById);
            if (level === 5) tile.append(el("span.vt-master-mark", { text: "MASTER" }));
            const heatKnown = level >= 2 || heatInsight;
            const help = [stockText, craft && heatKnown && heatPreference(leaf?.heat_tolerance) + "向き"].filter(Boolean).join(" · ");
            if (help && !versus) caption.append(el("small", { text: help }));
            const minus = control(row.minus, true), plus = control(row.plus, true);
            const grams = el("span"), ratio = el("small");
            const item = { id, families, tile, info, minus, plus, row, badge, amount: el("b", [grams, ratio]), grams, ratio, limit: row.limit };
            if (summary) item.summary = summary.add(item, name, pack, () => {
              // 上限で別の系統と入れ替えるときは、次に足す葉の棚を閉じない。
              if (item.tile.hidden && (!selection.genre || item.families.includes(selection.genre))) filter(selection.genre, item);
              else if (item.tile.hidden && !live.rule.atLimit && live.rule.total < live.rule.cap) filter("", item);
              else select(item);
              sync();
            });
            tile.onclick = event => {
              if (event.detail && moved) return;
              select(item);
              // 棚のタップでも＋ボタンと同じく1g入れる（#5956・オーナー決定 2026-12-22 で縦画面にも展開）。
              // ＋ボタンの click そのものを経由するので、容量・在庫・課題・交換の制限と無効時の扱いは＋と完全に同じ。
              // 長押しリピートは付かない（1タップ=1g、二重加算なし）。
              if (summary && item.plus.disabled) sync(); // 満量では選択だけが変わる。
              else item.plus.click();
            };
            return item;
          });
          shelf.replaceChildren(...rows.map(r => r.tile));
          selection = shelfState.get(live) || {};
          shelfState.set(live, selection);
          for (const chip of genres.children) {
            chip.disabled = !!chip.dataset.genre && !rows.some(item => item.families.includes(chip.dataset.genre));
          }
          filter(selection.genre || "", rows.find(item => item.id === selection.flavor));
        }
        const { rule } = live;
        const total = Number(rule.total), cap = Number(rule.cap);
        const cs = sessionAtBench(bench);
        swapping = !!baseSource?.pressed;
        if (baseButton) {
          // 棚の高さが動くと押し間違えるので、出番が無い時も場所は残す。
          baseButton.classList.toggle("away", baseSource.hidden);
          setText(baseButton, baseSource.label);
          setAttr(baseButton, "aria-pressed", String(swapping));
        }
        const returnToShelf = summary && chosen?.tile.hidden && !chosen.row.grams;
        const moveFocus = returnToShelf && document.activeElement === chosen.minus;
        const ratios = rule.fixed && total === cap ? mixPercents(cs.mix) : null;
        for (const item of rows) {
          const amount = `${item.row.grams}g`;
          const ratio = ratios?.[item.id];
          setText(item.ratio, ratio ? `${ratio}%` : "");
          if (item.shownAmount !== amount) {
            item.shownAmount = amount;
            const weight = parseFloat(amount);
            setText(item.grams, amount);
            setText(item.badge, weight ? String(weight) : "");
            item.minus.disabled = !weight;
            if (!weight) holds.get(item.minus).end();
          }
          const exchange = swapping && item.id !== baseSource.id;
          if (summary) setFlag(item.tile, "disabled", rule.atLimit && !item.row.grams);
          const full = item.row.plus.disabled || (!exchange && (total + 1 > cap || parseFloat(amount) + 1 > item.limit));
          setFlag(item.plus, "disabled", full);
          if (full) holds.get(item.plus).end();
        }
        // 棚外の葉が0gになったら、解禁された棚へ戻す。長押しは上で停止済み。
        if (returnToShelf) {
          filter(selection.genre, chosen, selection.page);
          if (moveFocus) chosen.tile.focus({ preventScroll: true });
        }
        if (summary) ctrl.classList.toggle("at-limit", !!rule.atLimit && !!chosen?.tile.hidden);
        for (const { source, button } of extras) {
          setFlag(button, "disabled", !!source.disabled);
          if ("pressed" in source) setAttr(button, "aria-pressed", String(source.pressed));
        }
        summary?.sync(rows, total, cap, live.disabled);
        showMixAmount(vessel, cs, total, cap, 145);
        setText(grams, `${rule.fixed ? total : total.toFixed(1)}g`);
        setFlag(ok, "disabled", live.disabled);
        if (!summary) setAttr(ok, "aria-label", live.soul ? "魂の一台で決定" : "決定");
        setAttr(ok, "title", live.confirmLabel);
      },
    };
  },
};
