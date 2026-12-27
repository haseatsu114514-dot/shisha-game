// 「持ち物」の装備選択。通常の縦は候補と操作をそのまま受け取る。
// 従来の表示経路では pickEquipment の札を同じ形式にして使う。
import { el } from "../../core/util.js";
import { DB, img } from "../../core/data.js";
import { state } from "../../core/state.js";
import { imgFileUrl } from "../../core/img-file.js";
import { coalStock } from "../../core/coal-stock.js";
import { SE } from "../../core/audio.js";
import { calmFx, reducedMotion } from "../../daily/growth-fx.js";
import { hasCoalTraining } from "../../craft/coals.js";
import { formatForChapter } from "../../craft/tournament-format.js";
import { equipSpecOf, temperatureBands } from "../../craft/temperature-model.js";
import { equippedRigId, homeRigXp, isOwnedRig, PRO_RIG, RIG_STAGES, rigStage, rigStageName } from "../../core/home-rig-pick.js";
import { homeRigFile, homeRigImage } from "../../core/scene-art.js";
import { equippedSkin } from "../../core/tool-skins.js";
import { equipmentFamilyName, matchingEquipmentStyle } from "../../craft/equipment-style.js";

const SLOT = { bowl: "ハガル", hms: "ヒーマネ", charcoal: "炭", rig: "台" };
const LETTERING = { bowl: "BOWL", hms: "HMD", charcoal: "COAL", rig: "RIG" };
// 既定の機材絵に添える銘。仕上げの色違いは装備候補に含めない。
const MODELS = new Map([
  ["silicone_bowl", "月白"],
  ["amaburst_hms", "星火"],
  [PRO_RIG, "星冠"],
]);
const modelUrl = id => imgFileUrl(`shop/equipment-v2/${id}_seikan.webp`);

// 見出しに同じピクトを使い、交換前後でも数値の意味を追えるようにする。
const MARK = {
  bowl: "M3 7h18l-3 8H6L3 7Zm9 8v5m-4 0h8M7 4h10",
  hms: "M3 12h5l2-7 4 14 2-7h5",
  charcoal: "M12 2c0 6-7 7-7 13a7 7 0 0 0 14 0c0-4-2-7-3-8 0 3-1 4-2 4 1-4 0-7-2-9Z",
  rig: "M3 11l9-8 9 8m-16 0v10h14V11m-7 1v6m-3-3h6",
  width: "M9 14V5a3 3 0 0 1 6 0v9a5 5 0 1 1-6 0Zm3-5v9m6-12h3m-3 4h2",
  pair: "M10 8H7a5 5 0 0 0 0 10h3m4-10h3a5 5 0 0 1 0 10h-3M8 13h8",
  compare: "M4 20V10m7 10V4m7 16v-6",
};
const mark = key => el("span.vt-loadout-mark", { html:
  `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${MARK[key]}"/></svg>` });

// 比較前は現在値だけを、候補に差があれば変化した項目を同じ縮尺で表示。
function equipmentStats(type, gear, current, item) {
  const columns = [];
  const add = (key, label, before, after, scale, format = String) => {
    const max = Math.max(scale, before, after);
    columns.push({ key, label, before, after, max, format });
  };
  if (type === "rig") {
    add(type, "家の熟練度経験値", homeRigXp(current?.id), homeRigXp(item.id), 10);
  } else {
    const pieces = state.flags?._rokuro_pieces;
    const to = equipSpecOf(item.id, pieces), from = equipSpecOf(current?.id, pieces) || to;
    if (!to) return [];
    if (type === "bowl") add(type, "通常容量", from.capacity, to.capacity, 20, value => `${value}g`);
    if (type === "hms") add(type, "熱の安定", from.stabilityBonus, to.stabilityBonus, 8);
    const ratio = value => `×${value.toFixed(2)}`;
    if (type === "charcoal") add(type, "火力", from.power, to.power, 1.2, ratio);
    const width = equip => temperatureBands({ equip, rokuroPieces: pieces }).equipWidth;
    add("width", "適温幅", width(gear), width({ ...gear, [type]: item.id }), 1.5, ratio);
  }
  return columns;
}

function equipmentDeltas(columns) {
  const row = (label, key) => el("tr", [
    el("th", { scope: "row", text: label }),
    ...columns.map(col => el("td", [
      el("span.vt-meter-line", [
        el("span.vt-meter-track", { "aria-hidden": "true" }, [
          el("i.vt-meter-fill", { style: { "--from": col.before / col.max, "--to": col[key] / col.max } }),
        ]),
        el("span", { text: col.format(col[key]) }),
      ]),
    ])),
  ]);
  return [
    el("thead", [el("tr", [
      el("td"),
      ...columns.map(col => el("th", { scope: "col", dataset: { change: col.after > col.before ? "up" : "down" } }, [mark(col.key), col.label])),
    ])]),
    el("tbody", [row("装備中", "before"), row("候補", "after")]),
  ];
}

// 比較画面から戻るときも、縦のスクロール位置は動かさずに選んだ札を中央へ。
export function centerLoadoutChoice(view) {
  const card = view.querySelector('.vt-loadout-card[aria-pressed="true"]');
  if (!card) return;
  const cards = card.parentElement;
  if (cards.scrollWidth <= cards.clientWidth) return;
  const offset = card.getBoundingClientRect().left - cards.getBoundingClientRect().left;
  cards.scrollLeft += offset - (cards.clientWidth - card.offsetWidth) / 2;
}

export function createLoadout(grid, mirror) {
  if (grid.choices) return loadoutView(grid);
  const panel = grid.closest(".dm-panel");
  const choices = [...grid.querySelectorAll("button.opt")].map(source => {
    const item = DB.equipById[source.dataset.test.slice(4)];
    const art = source.querySelector(".shop-product-art");
    const icon = art && mirror(art);
    return {
      item, art: () => icon?.cloneNode(true), disabled: source.disabled,
      badge: source.querySelector(".opt-badge")?.textContent,
      desc: source.querySelector("small")?.firstChild?.textContent || "",
      select() { if (source.isConnected && !source.disabled && !grid.closest("[hidden]")) source.click(); },
    };
  });
  const button = test => () => panel.querySelector(`[data-test="${test}"]`)?.click();
  return loadoutView({ choices, back: button("menu-gear-back"), auto: button("menu-rig-auto"), compare: button("setup-compare") });
}

// 本体は性能別に並べる。未入手の型は見本だけにして、装備ボタンは所持している現物にだけ結ぶ。
function rigPath(choices, current, makeCard) {
  const path = el("div.vt-rig-path", { role: "group", "aria-label": "台の性能を選ぶ" }, [
    ...["Ⅰ型 基本", "Ⅱ型 特化", "Ⅲ型 特注"].map(text => el("span.vt-rig-step", { text })),
  ]);
  for (const step of RIG_STAGES) {
    const choice = choices.find(c => rigStage(c.item.id) === step);
    const active = choice && choice.item === current;
    const card = choice ? makeCard(choice) : el("div", { title: DB.equipById[step.id]?.name });
    const status = active ? "装備中" : choice ? "所持" : "未入手";
    if (choice) {
      card.setAttribute("aria-label", `${choice.item.name}　${step.label}　${status}`);
      choice.card = card;
    }
    card.dataset.stage = step.stage;
    card.dataset.status = active ? "equipped" : choice ? "owned" : "locked";
    card.append(
      el("img", { src: img("ui/scene_props/" + homeRigFile(step.id)), alt: "", draggable: "false" }),
      el("span", { text: step.id === PRO_RIG ? "大会公式" : step.label }),
      el("span.vt-rig-status", { text: status }),
    );
    path.append(card);
  }
  const skin = equippedSkin(state, "rig");
  path.append(el("div.vt-rig-finish", [
    "外観", el("b", { text: skin?.name || "標準" }), "シーシャ用品の「着せ替え」へ",
  ]));
  return path;
}

function loadoutView({ choices, back, auto, compare }) {
  const gear = state.equip;
  const choosingRig = choices[0]?.item.type === "homeware";
  const type = choosingRig ? "rig" : choices[0]?.item.type;
  const format = type === "bowl" && formatForChapter(state.chapter);
  const rigId = equippedRigId(state);
  const rig = !choosingRig && isOwnedRig(state, rigId) && DB.equipById[rigId];
  const current = DB.equipById[choosingRig ? rigId : gear[type]];
  let selected = choices.find(c => c.item === current && !c.disabled) ||
    choices.find(c => !c.disabled) || choices[0];

  function modelName(item) {
    const name = !choosingRig && MODELS.get(item.id);
    return name ? `〈${name}〉${item.name}` : item.name;
  }

  function picture(choice) {
    const fallback = () => choice.art() || el("span", { text: equipmentFamilyName(choice.item) || "機材" });
    if (!choosingRig && !MODELS.has(choice.item.id)) return fallback();
    return el("img.vt-loadout-model", {
      src: choosingRig ? homeRigImage(choice.item.id) : modelUrl(choice.item.id),
      alt: "", decoding: "async", draggable: "false",
      onerror: event => event.target.replaceWith(fallback()),
    });
  }

  const title = el("b.vt-loadout-name");
  const hero = el("div.vt-loadout-art");
  // 他の機材を選ぶときは使用中の台を隣に置く。台そのものを選ぶときは実物の絵だけにする。
  const stand = rig && el("img.vt-loadout-model", { alt: "", decoding: "async", draggable: "false" });
  const standName = rig && el("span", { "aria-hidden": "true" });
  const delta = el("table.vt-loadout-delta", { "aria-label": "装備を替えたときの変化" });
  const spec = el("div.vt-loadout-spec");
  const note = el("div.vt-loadout-note");
  const effect = el("span.vt-loadout-effect");
  const ok = el("button.vt-loadout-ok", {
    type: "button", text: "装備", dataset: { test: "vt-loadout-ok" },
    onclick: () => {
      if (view.isConnected && selected && !selected.disabled) selected.select();
    },
  });
  const position = el("span.vt-loadout-position");
  function makeCard(choice, content) {
    const { item, disabled } = choice;
    return el("button.vt-loadout-card", {
      type: "button", title: item.name, disabled, dataset: { test: `sheet-opt-${item.id}` },
      onclick: () => {
        if (selected === choice) return;
        SE.uiCursor?.();
        selected = choice;
        preview();
        centerLoadoutChoice(view);
      },
    }, content);
  }
  const cards = choosingRig ? rigPath(choices, current, makeCard)
    : el("div.vt-loadout-cards", { role: "group", "aria-label": "装備候補" });
  if (!choosingRig) for (const choice of choices) {
    const { item, disabled, badge } = choice;
    // 同じ形・同じ色の贈り物は、贈り主で区別する。正式名は読み上げと大見出しに残す。
    const stock = type === "charcoal" ? coalStock(item.id) : null;
    const caption = item.gift ? item.name.split(/が育てた|からの|のハガル/)[0]
      : stock === null ? "" : stock ? `残り${stock}個` : "大会支給";
    choice.card = makeCard(choice, [
      el("span.vt-loadout-icon", [picture(choice)]), el("b", { text: modelName(item) }),
      caption ? el("span.vt-loadout-tag", { text: caption, "aria-hidden": item.gift ? "true" : null }) : null,
      badge ? el("span.vt-loadout-badge", {
        text: disabled ? type === "bowl" ? "HMD非対応" : "器に非対応" : badge,
        title: badge,
      }) : null,
    ]);
    // 持ち物が多いときも初めは装備中の札から見せる。
    if (item === current) cards.prepend(choice.card);
    else cards.append(choice.card);
  }

  const currentName = el("b", { text: current?.name || "未装着" });
  const equipped = el("div.vt-loadout-current", [
    el("span", { text: choosingRig && !gear.rig ? "自動（熟練度優先）" : "装備中" }), currentName,
  ]);
  const view = el("section.vt-loadout", { dataset: { test: "vt-loadout" }, "aria-label": "機材の装備" }, [
    el("header", [
      el("button", { type: "button", text: "‹ 装備欄", dataset: { test: "sheet-menu-gear-back" },
        onclick: back }),
      el("b", choosingRig ? "台の性能" : [SLOT[type] || "機材", position]),
      choosingRig ? el("button", {
        type: "button", text: gear.rig ? "自動に戻す" : "自動選択中", disabled: !gear.rig,
        dataset: { test: "sheet-menu-rig-auto" },
        onclick: auto,
      }) : el("button", { type: "button", "aria-label": "性能比較", dataset: { test: "sheet-setup-compare" },
        onclick: compare }, [mark("compare"), "比較"]),
    ]),
    el("div.vt-loadout-stage", [
      el("span.vt-loadout-type", { "aria-hidden": "true", text: LETTERING[type] }),
      hero, effect,
      rig ? el("div.vt-loadout-stand", [stand, standName]) : null,
    ]),
    el("div.vt-loadout-caption", { role: "status" }, [
      el("div.vt-loadout-band", [title]), delta, spec, note,
    ]),
    cards,
    el("footer", [equipped, ok]),
  ]);

  function preview() {
    for (const choice of choices) choice.card.setAttribute("aria-pressed", String(choice === selected));
    if (!choosingRig) {
      // 所持順と違い、装備中の札が先頭に来る。
      const index = [...cards.children].indexOf(selected?.card) + 1;
      position.replaceChildren(el("span", { text: "候補 " }), `${index} / ${choices.length}`);
      position.hidden = choices.length < 2;
    }
    // 選んでいる機材そのものが装備中なら、札の印だけに留める。台の自動選択は残す。
    equipped.hidden = !!current && selected?.item === current && !choosingRig;
    currentName.hidden = selected?.item === current;
    ok.disabled = !selected || selected.disabled;
    if (!selected) {
      title.textContent = "候補なし";
      return;
    }
    const { item, disabled, badge, desc } = selected;
    const pair = type === "bowl" ? matchingEquipmentStyle(item, DB.equipById[gear.hms])
      : type === "hms" && matchingEquipmentStyle(DB.equipById[gear.bowl], item);
    // 切り替え途中に次を押しても、退場する絵は直前の一枚だけ。
    const previous = hero.lastElementChild;
    hero.replaceChildren(picture(selected));
    if (previous?.animate && !reducedMotion() && !calmFx()) {
      previous.setAttribute("aria-hidden", "true");
      hero.prepend(previous);
      previous.animate([
        { opacity: 1 }, { opacity: 0, translate: "-30% 10%", rotate: "-8deg", scale: .85 },
      ], { duration: 240, easing: "ease-out", fill: "forwards" }).finished.catch(() => {}).finally(() => previous.remove());
    }
    if (delta.dataset.item !== item.id) {
      delta.dataset.item = item.id;
      const stats = equipmentStats(type, gear, current, item);
      const changes = current && item !== current
        ? stats.filter(col => col.format(col.before) !== col.format(col.after)) : [];
      delta.replaceChildren(...(changes.length ? equipmentDeltas(changes) : []));
      spec.replaceChildren(...(changes.length ? [] : stats.map(col => el("span", [
        mark(col.key), col.label, el("b", { text: col.format(col.after) }),
      ]))));
    }
    title.textContent = modelName(item);
    title.style.setProperty("--letters", Math.max(9, title.textContent.length));
    if (choosingRig) effect.textContent = rigStageName(item.id);
    else effect.replaceChildren(...(pair && !disabled ? [mark("pair"), pair.name] : []));
    // 使い方は比較の詳細に集約。ゲージに出ない台の効果・数値特典と装備不可の理由は残す。
    const hint = desc || "";
    if (disabled) note.textContent = badge;
    else if (type === "charcoal" && !hasCoalTraining(state.flags) && (coalStock("cube_charcoal") || coalStock("dense_cube_charcoal"))) {
      note.textContent = "キューブ炭はtonariのシフト後に教わると選べる";
    } else if (choosingRig) note.replaceChildren(...hint.split("・").map(text => el("span", { text })));
    else if (/[%＋+]/.test(hint)) note.textContent = hint;
    else note.textContent = format ? `大会は全ハガル共通 ${format.grams}g` : "";
    ok.textContent = choosingRig && !gear.rig ? "固定" : "装備";
    ok.setAttribute("aria-label", `${item.name}を${ok.textContent}`);
  }

  if (stand) {
    const skin = equippedSkin(state, "rig");
    const official = !skin && rig.id === PRO_RIG;
    stand.src = official ? modelUrl(PRO_RIG) : homeRigImage(rig.id);
    stand.alt = skin ? `${rig.name}（${skin.name}）` : modelName(rig);
    standName.textContent = skin ? `使用中・${skin.name}` : official ? `大会公式・${MODELS.get(PRO_RIG)}` : "使用中の台";
  }
  preview();
  return view;
}
