import { masteryLabel } from "../core/flavor-mastery.js";
// ステータス画面（master_spec #19 / #19-a）。数値は見せず、★・呼称・レーダーの形で伸びを見せる。
import { el, yen } from "../core/util.js";
import { DB, displayName, faceIconUrl, cgUrl } from "../core/data.js";
import { modal, heartRow, statBadge, layers } from "../core/ui.js";
import { state, STAT_KEYS, STAT_JA, AFFINITY_CHARACTERS } from "../core/state.js";
import { cycleBadgeText } from "../core/cycle-display.js";
import { step, RANK_LABELS, affinityLevel, currentCondition } from "../core/stats.js";
import { nextStepProgress, stepOfValue } from "../core/stat-progress.js";
import { flavorStock, ownedFlavorIds } from "./shop.js";
import { coalChipText } from "../core/coal-stock.js";
import { relationshipStatus, recentMemoryEcho, prepareRelationshipStatus } from "./relationship-status.js";
import { KEEPSAKES } from "../core/keepsakes.js";
import { HOBBY_GEAR } from "../core/hobby-gear.js";
import { triedLater, comboName } from "./cafe-ideas.js";
import { recipeMemoKnown } from "./home-research.js";
import { recipeKindTag, recipeMemoAfter, recipeMetOrigin, rememberedRatio, isSampleRecipe } from "../core/recipe-book.js";
import { growthEnabled, growthView } from "../core/growth.js";
import { growthCraftMemo } from "../core/growth-memory.js";
import { BOARD_KEYS, BOARD_JA, BOARD_HEAD, BOARD_WHERE, statTotal, statCount, statRatio, perkTotals } from "../core/growth-board.js";
import { ownRatio } from "../core/own-recipes.js";

const SVG = "http://www.w3.org/2000/svg";
const svgEl = (tag, attrs = {}) => {
  const n = document.createElementNS(SVG, tag);
  for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
  return n;
};

/** 五角形レーダー。今の面と章開始時の面を重ね、伸びた差分を明るく見せる */
export function radar(stats, baseline, size = 340) {
  const c = size / 2;
  const R = size * 0.36;
  const pt = (i, r) => {
    const a = -Math.PI / 2 + (i * 2 * Math.PI) / 5;
    return [c + Math.cos(a) * r, c + Math.sin(a) * r];
  };
  const poly = (vals) => vals.map((v, i) => pt(i, R * Math.max(0.06, v / 100)).join(",")).join(" ");
  const svg = svgEl("svg", { viewBox: `0 0 ${size} ${size}`, class: "radar" });
  for (let k = 1; k <= 5; k++) {
    svg.append(svgEl("polygon", { points: [0, 1, 2, 3, 4].map((i) => pt(i, (R * k) / 5).join(",")).join(" "), class: "radar-grid" }));
  }
  for (let i = 0; i < 5; i++) {
    const [x, y] = pt(i, R);
    svg.append(svgEl("line", { x1: c, y1: c, x2: x, y2: y, class: "radar-axis" }));
  }
  svg.append(svgEl("polygon", { points: poly(STAT_KEYS.map((k) => baseline[k])), class: "radar-base" }));
  const now = svgEl("polygon", { points: poly(STAT_KEYS.map((k) => stats[k])), class: "radar-now" });
  svg.append(now);
  STAT_KEYS.forEach((k, i) => {
    // 頂点の外側に名前、その真下に★（横に並べると隣の文字と重なる）
    const [x, y] = pt(i, R + 30);
    const t = svgEl("text", { x, y: y - 8, class: "radar-label", "text-anchor": "middle", "dominant-baseline": "middle" });
    t.textContent = STAT_JA[k];
    svg.append(t);
    const s = svgEl("text", { x, y: y + 11, class: `radar-star rs-${k}`, "text-anchor": "middle", "dominant-baseline": "middle" });
    s.textContent = `${stepOfValue(stats[k])}段`;
    svg.append(s);
  });
  return svg;
}

/**
 * 心得の盤の三角のグラフ（2026-10-30 オーナー「9段とか10段みたいな概念は無くす。盤の伸びをステータスグラフに」SBD63）。
 * 才能・感覚・理論の3つの角。灯した能力のマスの割合だけ伸びる。段の文字は出さない。
 */
export function boardTriangle(ratios, size = 340, baseline = null) {
  const c = size / 2, R = size * 0.38;
  const pt = (i, r) => { const a = -Math.PI / 2 + (i * 2 * Math.PI) / 3; return [c + Math.cos(a) * r, c + 12 + Math.sin(a) * r]; };
  const svg = svgEl("svg", { viewBox: `0 0 ${size} ${size}`, class: "radar board-radar", "data-test": "board-radar" });
  for (let k = 1; k <= 4; k++) svg.append(svgEl("polygon", { points: [0, 1, 2].map((i) => pt(i, (R * k) / 4).join(",")).join(" "), class: "radar-grid" }));
  for (let i = 0; i < 3; i++) { const [x, y] = pt(i, R); svg.append(svgEl("line", { x1: c, y1: c + 12, x2: x, y2: y, class: "radar-axis" })); }
  // 淡い面＝基準（章のはじめ）、明るい面＝いま。基準が無ければ明るい面だけ
  if (baseline) svg.append(svgEl("polygon", { points: BOARD_KEYS.map((k, i) => pt(i, R * Math.max(0.05, baseline[k])).join(",")).join(" "), class: "radar-base" }));
  svg.append(svgEl("polygon", { points: BOARD_KEYS.map((k, i) => pt(i, R * Math.max(0.05, ratios[k])).join(",")).join(" "), class: "radar-now" }));
  BOARD_KEYS.forEach((k, i) => {
    const [x, y] = pt(i, R + 26);
    const t = svgEl("text", { x, y, class: `radar-label rb-${k}`, "text-anchor": "middle", "dominant-baseline": "middle" });
    t.textContent = BOARD_JA[k];
    svg.append(t);
  });
  return svg;
}

/**
 * 章末の「この章で伸びたもの」。淡い面が章のはじめ、明るい面がいま。
 * 心得の盤（通常プレイの既定・SBD97）は才能・感覚・理論の三角（章のはじめの盤は growth.chapterStart）、旧しくみは5能力のレーダー。
 */
export function chapterGrowthChart(s = state, size = 300) {
  if (!growthEnabled()) return radar(s.stats, s.statsAtChapterStart || s.stats, size);
  const g = growthView(s), ratios = (ids) => Object.fromEntries(BOARD_KEYS.map((k) => [k, statRatio(k, new Set(ids))]));
  return boardTriangle(ratios(g.nodes), size, ratios(g.chapterStart?.nodes || g.nodes));
}

/** 盤を使う時のステータス（段なし）: 三角のグラフと、盤ごとの灯した数・恩恵の合計 */
function boardMeTab() {
  const lit = new Set(growthView().nodes); // 見るだけ。成長データが無くても作らない
  const note = el("p.st-note", { text: "心得の盤で灯した分だけ三角が広がる。" });
  const rows = BOARD_KEYS.map((k) => {
    const count = statCount(k, lit), sums = perkTotals(k, lit).filter((p) => p.sum);
    return el(`div.st-row.st-b-${k}`, {
      dataset: { test: `st-board-${k}` },
      onclick: (e) => {
        e.currentTarget.parentNode.querySelectorAll(".st-row").forEach((r) => r.classList.toggle("sel", r === e.currentTarget));
        note.textContent = `【${BOARD_JA[k]}】${BOARD_WHERE[k]}`;
      },
    }, [
      el("span.st-board-head", { text: BOARD_HEAD[k], "aria-hidden": "true" }),
      el("div.st-info", [
        el("div.st-line", [el("span.st-name", { text: BOARD_JA[k] }), el("span.st-count", { text: `${count}/${statTotal(k)}` })]),
        el("span.st-fx", { text: sums.length ? sums.map((p) => p.text).join("・") : "まだ灯していない" }),
        el("i.st-next-track", { "aria-hidden": "true" }, [el("b", { style: { width: `${Math.round((count / statTotal(k)) * 100)}%` } })]),
      ]),
    ]);
  });
  const condition = currentCondition();
  return el("div.st-me", [
    el("div.st-radar", [boardTriangle(Object.fromEntries(BOARD_KEYS.map((k) => [k, statRatio(k, lit)])))]),
    el("div.st-side", [
      ...rows,
      el("div.st-misc", [
        el("div", { text: `所持金 ${yen(state.money)}` }),
        el("div", { text: `体力 ${condition.label} ── ${condition.hint}。眠ると回復し、外出すると行き先に応じて疲れる。` }),
      ]),
      note,
    ]),
  ]);
}

export function openStatus() {
  const owner = state;
  const tabs = el("div.st-tabs");
  const body = el("div.st-body");
  let active;
  const show = (id) => {
    active = id;
    tabs.querySelectorAll("button").forEach((b) => b.classList.toggle("on", b.dataset.tab === id));
    body.replaceChildren(id === "me" ? meTab() : id === "people" ? peopleTab() : itemsTab(showRecipe));
    const pending = id === "people" && prepareRelationshipStatus();
    if (pending) {
      void pending.then(changed => {
        if (changed && state === owner && body.isConnected && active === id) body.replaceChildren(peopleTab());
      });
    }
  };
  const showRecipe = (id) => {
    // ヒントだけの配合や、旧セーブに残った未知のIDから詳細を開かない。入門用の3件は記帳前でも開ける。
    const recipe = DB.recipes.find((r) => r.id === id && (state.recipes?.[r.id] || isSampleRecipe(r)));
    if (!recipe) return;
    const scroller = body.closest(".modal-body");
    const scrollTop = scroller.scrollTop;
    const back = el("button.btn", { text: "レシピ帳へ戻る", dataset: { test: "recipe-back" }, onclick: () => {
      show("items");
      body.querySelectorAll("[data-recipe]").forEach((button) => {
        if (button.dataset.recipe === id) button.focus({ preventScroll: true });
      });
      scroller.scrollTop = scrollTop;
    } });
    body.replaceChildren(recipeDetails(recipe), back);
    scroller.scrollTop = 0;
    back.focus({ preventScroll: true });
  };
  for (const [id, label] of [["me", "ステータス"], ["people", "人間関係"], ["items", "持ち物"]]) {
    tabs.append(el("button.st-tab", { text: label, dataset: { tab: id }, onclick: () => show(id) }));
  }
  show("me");
  // 周回数の表示はステータス見出しとセーブ枠だけ（HUDには出さない）。2周目以降のみ・小さく（設計 §3.6）
  const badge = cycleBadgeText(state);
  return modal({ title: "STATUS", body: el("div.status", [badge ? el("div.st-cycle", { text: badge, dataset: { test: "status-cycle" } }) : null, tabs, body]), className: "status-modal", options: [{ label: "閉じる", value: true, primary: true, test: "status-close" }] });
}


/** 今の段で効いていること。文は W2 の10段表を読む。 */
export function tierFx(k) {
  return DB.statusTexts?.statTierFx?.[k]?.[step(k) - 1] || "";
}

function meTab() {
  if (growthEnabled()) return boardMeTab();
  const note = el("p.st-note", { text: "淡い面は章のはじめ、明るい面が今の自分。" });
  const rows = STAT_KEYS.map((k) => {
    const progress = nextStepProgress(k);
    return el(`div.st-row.st-${k}`, {
    dataset: { test: `st-${k}` },
    onclick: (e) => {
      e.currentTarget.parentNode.querySelectorAll(".st-row").forEach((r) => r.classList.toggle("sel", r === e.currentTarget));
      note.textContent = `【${STAT_JA[k]}】${DB.statusTexts?.statPurpose?.[k] || ""}`;
    },
  }, [
    statBadge(k, "st-badge"),
    el("div.st-info", [
      el("div.st-line", [
        el("span.st-name", { text: STAT_JA[k] }),
        el("span.st-pips", { role: "img", "aria-label": `${step(k)}段` }, Array.from({ length: 10 }, (_, i) => el(`i${i < step(k) ? ".on" : ""}`, { "aria-hidden": "true" }))),
        el("span.st-rank", { text: `${step(k)}段・${RANK_LABELS[k][Math.floor((step(k) - 1) / 2)]}` }),
        state.stats[k] > (state.statsAtChapterStart[k] || 0) ? el("span.st-up", { text: "↑" }) : null,
      ]),
      el("span.st-fx", { text: tierFx(k) }),
      el(`div.st-next${progress.capped ? ".capped" : ""}`, { text: progress.label }),
      el(`i.st-next-track${progress.capped ? ".capped" : ""}`, { "aria-hidden": "true" }, [el("b", { style: { width: `${progress.fill}%` } })]),
    ]),
  ]); });
  const condition = currentCondition();
  return el("div.st-me", [
    el("div.st-radar", [radar(state.stats, state.statsAtChapterStart)]),
    el("div.st-side", [
      ...rows,
      el("div.st-misc", [
        el("div", { text: `所持金 ${yen(state.money)}` }),
        el("div", { text: `体力 ${condition.label} ── ${condition.hint}。眠ると回復し、外出すると行き先に応じて疲れる。` }),
      ]),
      note,
    ]),
  ]);
}

const PEOPLE = AFFINITY_CHARACTERS;
function peopleTab() {
  const rows = PEOPLE.filter((id) => state.met[id] || id === "sumi").map((id) => {
    const lv = affinityLevel(id);
    const face = faceIconUrl(id);
    const lover = (state.lovers || []).includes(id);
    const relation = relationshipStatus(id);
    // 友達・恋人の絆や次に会う方法は、メニューで個人の詳細を開いたときに見せる。
    const settled = lover || relation.label.startsWith("友達");
    // 直近の交流の思い出を前面に。無い人は中立のまま（反復する♥説明は全体ガイドへ集約）
    const memory = recentMemoryEcho(id);
    const hearts = heartRow(Array.from({ length: 5 }, (_, i) => i < lv ? 100 : 0), {
      className: "heart-row", bond: lover, label: lover ? "恋人（♥5）" : "好感度",
    });
    return el(`div.pp-row${lover ? ".lover" : ""}`, { dataset: { person: id, relation: relation.kind } }, [
      face ? el("img.pp-face", { src: face, alt: "" }) : el("span.pp-face.ph", { text: displayName(id, state)[0] }),
      el("div.pp-detail", [
        el("div.pp-heading", [
          el("span.pp-name", { text: displayName(id, state) }),
          el("span.pp-hearts", [hearts, el("span.pp-relation", { text: relation.label })]),
          state.contacts.includes(id) ? el("span.pp-lime", { text: "LIME" }) : null,
        ]),
        memory ? el("p.pp-memory", { text: memory }) : null,
        !settled && relation.hint ? el("p.pp-next", { text: relation.hint }) : null,
      ]),
    ]);
  });
  return el("div.st-people", [
    el("p.pp-guide", { text: "♥は親しさ。交流の進み方は相手によって異なる。♥3で恋愛か友情を選び、どちらでも♥5で贈り物をもらえる相手がいる。「恋愛ルート」は交際前。付き合うと「恋人」に変わる。絆と次の会い方はメニューの「人間関係」で名前を開いて確認しよう。" }),
    ...(rows.length ? rows : [el("p", { text: "まだ誰とも親しくなっていない。" })]),
  ]);
}

/** 贈られた機材の札（贈り主・染み付いた香り・効き・売却不可）。1行に収める */
function giftNote(e, create = el) {
  const from = `${displayName(e.gift.from, state)}から（${e.gift.reason}）`;
  // 香りの無い素焼き（サメちゃんの素焼きなど）は、まだ何も染みていないことを伝える
  let scent = "まだ香りの染みていない素焼き";
  if (e.gift.flavor) {
    const flavor = DB.flavorById[e.gift.flavor];
    const leaf = flavor?.short_name || flavor?.name || e.gift.flavor;
    scent = `染み付いた香り：${leaf}（${e.gift.min_grams}g以上で香りが開く）`;
  }
  return create("div.gift-note", { dataset: { test: `gift-${e.id}` } }, [
    create("b", { text: e.name }),
    create("small", { text: `${from}・${scent}・売却不可` }),
  ]);
}

function craftMemoRows(id, create = el) {
  const memo = growthCraftMemo(state, id);
  if (!memo) return [];
  const mix = Object.entries(memo.mix).map(([id,g]) => `${DB.flavorById[id]?.short_name || DB.flavorById[id]?.name || id} ${g}g`).join(" ／ ");
  const diff = Number.isFinite(memo.previousTotal) ? memo.total - memo.previousTotal : null;
  return [create("p", { text: `作った配合：${mix}` }),
    create("p", { text: `直近の一台：${memo.total.toFixed(1)}点${diff == null ? "" : `（前回比 ${diff >= 0 ? "+" : ""}${diff.toFixed(1)}）`}` })];
}

function recipeLeafName(id) {
  const flavor = DB.flavorById[id] || DB.flavors.find(f => f.family === id);
  return String(flavor?.short_name || flavor?.name || id).split(" ").pop();
}

// 一覧と詳細には、最初に見つけた比率を同じ材料順で書く。
export function recipeRatioText(recipe, ratio = rememberedRatio(recipe, state.recipes?.[recipe.id])) {
  return recipe.flavors.map(id => `${recipeLeafName(id)} ${ratio[id]}`).join("：");
}

/** 名前の横の小さな札。「サンプル」か「オリジナル」（RCE07）。 */
export const recipeTag = (recipe, create = el) => create(`small.recipe-kind-tag${recipe.mix ? ".own" : ""}`, { text: recipeKindTag(!!recipe.mix), dataset: { test: "recipe-kind" } });

/** 自分で組んで名前をつけた一杯の詳しい所（RCP01）。銘柄と量をそのまま書く。 */
export function ownRecipeDetails(entry, create = el) {
  const leaves = Object.entries(entry.mix).map(([id, g]) => `${DB.flavorById[id]?.short_name || DB.flavorById[id]?.name || id} ${g}g`);
  return create("div.recipe-detail", { dataset: { test: "recipe-detail" } }, [
    create("h4", [entry.name, recipeTag(entry, create)]),
    create("div.recipe-detail-text", [
      create("p", { text: `材料：${leaves.join(" ／ ")}` }),
      create("p", { text: `割合の目安：${ownRatioText(entry)}`, dataset: { test: "recipe-ratio" } }),
      create("p.st-note", { text: "自分で組んで名前をつけたオリジナルレシピ。家で同じ葉から作り直せる。" }),
      entry.day ? create("p", { text: `記帳日：DAY ${entry.day}` }) : null,
    ]),
  ]);
}
export const ownRatioText = (entry) => {
  const ratio = ownRatio(entry.mix);
  return recipeRatioText({ flavors: Object.keys(ratio) }, ratio);
};

function recipeDetails(recipe, create = el) {
  const entry = state.recipes[recipe.id], day = entry?.day;
  const ratio = rememberedRatio(recipe, entry);
  const others = recipe.variations ? [recipe.ratio, ...recipe.variations].filter(v => v !== ratio) : [];
  const known = recipeMemoKnown(state, recipe);
  const origin = known && (recipe.inspiration || recipe.occasion);
  const firstPlace = entry?.home ? "家シーシャ" : entry?.tournament ? "大会" : "";
  const after = recipeMemoAfter(state, recipe);
  const sample = isSampleRecipe(recipe);
  return create("div.recipe-detail", { dataset: { test: "recipe-detail" } }, [
    create("h4", [recipe.name, recipeTag(recipe, create)]),
    create("div.recipe-detail-text", [
      create("p", { text: `材料：${recipe.flavors.map(recipeLeafName).join(" ／ ")}` }),
      // 割合の目安（HSN05）。黄金比（#627）はオーナーが確定したレシピだけにあり、無いレシピでは行を出さない（HSN07）
      ratio ? create("p", { text: `割合の目安：${recipeRatioText(recipe, ratio)}`, dataset: { test: "recipe-ratio" } }) : null,
      ...others.map(v => create("p", { text: `別の比率：${recipe.flavors.map(id => v[id]).join("：")}` })),
      recipe.golden ? create("p", { text: `黄金比：${recipeRatioText(recipe, recipe.golden)}（割合）` }) : null,
      sample && recipe.sample_note ? create("p", { text: recipe.sample_note }) : null,
      sample && recipe.sample_arrange ? create("p", { text: `アレンジ：${recipe.sample_arrange}` }) : null,
      create("p.st-note", { text: growthCraftMemo(state,recipe.id) ? "同じ系統の銘柄でも作れる。作った配合と点をメモしている。"
        : entry?.social ? "交流で覚えた一台。同じ系統の銘柄でも作れる。"
          : entry?.memory ? "あの場面を思い出しながら書いた配合。同じ系統の銘柄でも作れる。"
            : sample && !entry ? "最初から載っているサンプルレシピ。同じ系統の銘柄でも作れる。レシピどおりに作らなくても、評価は変わらない。"
              : "同じ系統の銘柄でも作れる。発見時のグラム数は記録していない。" }),
      recipe.impression ? create("p", { text: `こんな香りかも。${recipe.impression}。` }) : null,
      ...craftMemoRows(recipe.id, create),
      sample && !entry ? null
        : create("p", { text: `${entry?.social || entry?.memory ? "記帳日" : "発見日"}：${Number.isInteger(day) && day > 0 ? `DAY ${day}` : "記録なし"}` }),
      // 自分で見つけた一台（家シーシャ HSN05・大会 HSN10）は、まだ話を聞いていない人のメモ（「○○直伝」など）は出さない
      origin && firstPlace ? create("p", { text: `${firstPlace}で発見` }) : null,
      origin ? create("p", { text: recipe.inspiration && entry?.memory ? `${origin}でひらめいた配合` : `${origin}の思い出` }) : null,
      // 日常でひらめいた・人づてに聞いた・他の店で訊いた一台（RCE01）
      recipeMetOrigin(state, recipe) ? create("p", { text: recipeMetOrigin(state, recipe), dataset: { test: "recipe-met" } }) : null,
      recipe.memo && known ? create("p", { text: recipe.memo })
        : entry?.home ? create("p", { text: "寝る前の家シーシャで、組み合わせを試していて見つけた一台。" })
          : entry?.tournament ? create("p", { text: "大会で作った配合が、そのまま一台になった。" }) : null,
      after ? create("p", { text: after }) : null,
    ]),
  ]);
}

function itemsTab(showRecipe) {
  const eq = state.owned.map((id) => DB.equipById[id]).filter(Boolean);
  const fl = [...new Set([...ownedFlavorIds(), ...Object.keys(state.flavorMastery || {})])].map(id => DB.flavorById[id]).filter(Boolean);
  const grams = (id) => `${flavorStock(id)}g · ${masteryLabel(state, id, DB.flavorById)}`;
  const inUse = new Set(Object.values(state.equip));
  const gifts = eq.filter((e) => e.gift);
  // 入門用の3件は記帳前でも帳面に載せる（#5265）。記帳済みなら通常の記帳分として並ぶ。
  const recipes = [...DB.recipes.filter(recipe => isSampleRecipe(recipe) && !state.recipes?.[recipe.id]),
    ...DB.recipes.filter(recipe => state.recipes?.[recipe.id])];
  return el("div.st-items", [
    el("h4", { text: "記念品" }),
    el("div.keepsake-list", state.keepsakes?.length ? state.keepsakes.map((id) => {
      const item = KEEPSAKES[id];
      if (!item) return null;
      return el("button.keepsake-card", { dataset: { test: `keepsake-${id}` }, onclick: () => {
        const viewer = el("button.keepsake-viewer", { "aria-label": "チェキを閉じる", onclick: () => viewer.remove() }, [el("img", { src: cgUrl(item.cg), alt: item.name }), el("span", { text: "タップで閉じる" })]);
        layers.modal.append(viewer);
      } }, [el("img", { src: cgUrl(item.cg), alt: "" }), el("span", [el("b", { text: item.name }), el("small", { text: item.description })])]);
    }) : [el("span.chip.dim", { text: "まだ持っていない" })]),
    el("h4", { text: "機材" }),
    el("div.chips", eq.map((e) => el(`span.chip${inUse.has(e.id) ? ".on" : ""}${e.gift ? ".gift" : ""}`, { text: coalChipText(e) }))),
    gifts.length ? el("div.gift-notes", gifts.map(item => giftNote(item))) : null,
    ...(() => {
      // 遊びの道具（VOL07）。持っていれば各ミニゲームで自動的に使う。
      const gear = [...new Set(state.owned)].map((id) => HOBBY_GEAR[id]).filter(Boolean);
      return gear.length ? [el("h4", { text: "遊びの道具" }), el("div.chips", { dataset: { test: "status-hobby-gear" } },
        gear.map((g) => el("span.chip", [g.short, el("small.chip-g", { text: g.effect })])))] : [];
    })(),
    el("h4", { text: "フレーバー" }),
    el("div.chips", fl.length ? fl.map((f) => el("span.chip", [f.short_name || f.name, el("small.chip-g", { text: grams(f.id) })])) : [el("span.chip.dim", { text: "所持0" })]),
    el("p.st-note", { text: "1箱50g。自宅の試作・店への持ち込み・大会の課題以外の葉で消費。大会の課題フレーバーは支給され、本番中は好きなだけ使える（在庫は減らない）。熟練度はLv.5まで。" }),
    growthCraftMemo(state,"_free") ? el("div.recipe-detail", { dataset: { test: "craft-memo-free" } }, [
      el("h4", { text: "レシピ名のない一台のメモ" }), ...craftMemoRows("_free"),
    ]) : null,
    ...(recipes.length ? [el("h4", { text: "レシピ帳" }),
      el("div.chips", recipes.map(r => el("button.chip.gold.recipe-chip", {
        dataset: { recipe: r.id, test: `recipe-${r.id}` }, onclick: () => showRecipe(r.id),
      }, [r.name, recipeTag(r)]))),
    ] : []),
    // 喫茶こはくで思いついた・ライバルから聞いた、まだ作っていない配合
    ...(() => {
      const later = triedLater(state, DB.recipes);
      return later.length ? [el("h4", { text: "試したい配合" }),
        el("div.chips", later.map((r) => el("span.chip", { text: comboName(r, DB.flavors) })))] : [];
    })(),
  ]);
}

// 全画面MENU（daily/menu.js・DUI03）の人間関係・持ち物タブも、同じ並び順・贈り物の札・レシピの詳細を使う。
export { PEOPLE as STATUS_PEOPLE, giftNote, recipeDetails };
