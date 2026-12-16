// 「持ち物」の装備選択。候補・装着可否は pickEquipment の札をそのまま使い、
// 決定だけを元のボタンへ渡す。仕上げは同じ機材の見本で、所持品やセーブの ID にはしない。
import { el } from "../../core/util.js";
import { DB, img } from "../../core/data.js";
import { state } from "../../core/state.js";
import { imgFileUrl } from "../../core/img-file.js";
import { SE } from "../../core/audio.js";
import { calmFx, reducedMotion } from "../../daily/growth-fx.js";
import { equipSpecOf, temperatureBands } from "../../craft/temperature-model.js";
import { equippedRigId, homeRigXp, isOwnedRig, PRO_RIG } from "../../core/home-rig-pick.js";
import { homeRigFile } from "../../core/scene-art.js";
import { equipmentFamilyName, matchingEquipmentStyle } from "../../craft/equipment-style.js";

const SLOT = { bowl: "ハガル", hms: "ヒーマネ", charcoal: "炭", rig: "台" };
const LETTERING = { bowl: "BOWL", hms: "HMD", charcoal: "COAL", rig: "RIG" };
const FINISHES = { seikan: "星冠", suiha: "翠波" };
// 星冠と翠波は台の名。各シリーズのハガルとヒーマネにも、絵に合わせた銘を添える。
const MODELS = new Map([
  ["silicone_bowl", { seikan: "月白", suiha: "青磁" }],
  ["amaburst_hms", { seikan: "星火", suiha: "潮騒" }],
  [PRO_RIG, FINISHES],
]);
const modelUrl = (id, finish) => imgFileUrl(`shop/equipment-v2/${id}_${finish}.webp`);

// 「性能比較」と同じ一式の値。装着を決定するまでは候補だけを差し替えて読む。
function equipmentDeltas(type, gear, current, item) {
  if (!current || current === item) return [];
  const columns = [];
  // 同じ列は装備中も候補もゼロから同じ縮尺で描く。目盛を越す新しい品物でも差は残す。
  const add = (label, before, after, scale, format = String) => {
    if (format(before) === format(after)) return;
    const max = Math.max(scale, before, after);
    columns.push({ label, before, after, max, format });
  };
  if (type === "rig") {
    add("家の熟練度経験値", homeRigXp(current.id), homeRigXp(item.id), 10);
  } else {
    const pieces = state.flags?._rokuro_pieces;
    const from = equipSpecOf(current.id, pieces), to = equipSpecOf(item.id, pieces);
    if (!from || !to) return [];
    if (type === "bowl") add("容量", from.capacity, to.capacity, 20, value => `${value}g`);
    if (type === "hms") add("熱の安定", from.stabilityBonus, to.stabilityBonus, 8);
    const ratio = value => `×${value.toFixed(2)}`;
    if (type === "charcoal") add("火力", from.power, to.power, 1.2, ratio);
    const width = equip => temperatureBands({ equip, rokuroPieces: pieces }).equipWidth;
    add("適温幅", width(gear), width({ ...gear, [type]: item.id }), 1.5, ratio);
  }
  if (!columns.length) return [];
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
      ...columns.map(col => el("th", { scope: "col", text: col.label, dataset: { change: col.after > col.before ? "up" : "down" } })),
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
  const panel = grid.closest(".dm-panel");
  const gear = state.equip;
  const choices = [...grid.querySelectorAll("button.opt")].map(source => {
    const item = DB.equipById[source.dataset.test.slice(4)];
    const art = source.querySelector(".shop-product-art");
    return { source, item, art: art && mirror(art) };
  });
  const choosingRig = choices[0]?.item.type === "homeware";
  const type = choosingRig ? "rig" : choices[0]?.item.type;
  const rigId = equippedRigId(state);
  const rig = !choosingRig && isOwnedRig(state, rigId) && DB.equipById[rigId];
  const current = DB.equipById[choosingRig ? rigId : gear[type]];
  let selected = choices.find(c => c.item === current && !c.source.disabled) ||
    choices.find(c => !c.source.disabled) || choices[0];
  let finish = "seikan";

  function modelName(item) {
    const name = !choosingRig && MODELS.get(item.id)?.[finish];
    return name ? `〈${name}〉${item.name}` : item.name;
  }

  function picture(choice) {
    const fallback = () => choice.art?.cloneNode(true) || el("span", { text: equipmentFamilyName(choice.item) || "機材" });
    if (choosingRig || !MODELS.has(choice.item.id)) return fallback();
    return el("img.vt-loadout-model", {
      src: modelUrl(choice.item.id, finish), alt: "", decoding: "async", draggable: "false",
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
  const ok = el("button.vt-loadout-ok", {
    type: "button", text: "装備", dataset: { test: "vt-loadout-ok" },
    onclick: () => {
      const source = selected?.source;
      if (source?.isConnected && !source.disabled && !grid.closest("[hidden]")) source.click();
    },
  });
  const position = el("b.vt-loadout-position");
  const cards = el("div.vt-loadout-cards", { role: "group", "aria-label": "装備候補" });
  for (const choice of choices) {
    const { item, source } = choice;
    const badge = source.querySelector(".opt-badge")?.textContent;
    choice.icon = el("span.vt-loadout-icon");
    choice.name = el("b");
    choice.card = el("button.vt-loadout-card", {
      type: "button", disabled: source.disabled, dataset: { test: `sheet-${source.dataset.test}` },
      onclick: () => {
        if (selected === choice) return;
        SE.uiCursor?.();
        selected = choice;
        preview();
        centerLoadoutChoice(view);
      },
    }, [
      choice.icon, choice.name,
      badge ? el("span.vt-loadout-badge", { text: badge }) : null,
    ]);
    // 持ち物が多いときも初めは装備中の札から見せる。
    if (item === current) cards.prepend(choice.card);
    else cards.append(choice.card);
  }

  const finishes = el("div.vt-loadout-finishes", { role: "group", "aria-label": "仕上げ見本" });
  if (!choosingRig && (rig?.id === PRO_RIG || choices.some(c => MODELS.has(c.item.id)))) {
    for (const [id, name] of Object.entries(FINISHES)) {
      finishes.append(el("button", {
        type: "button", text: name, dataset: { finish: id, test: `vt-loadout-${id}` },
        onclick: () => { finish = id; showFinish(); },
      }));
    }
  }
  const view = el("section.vt-loadout", { dataset: { test: "vt-loadout" }, "aria-label": "機材の装備" }, [
    el("header", [
      el("button", { type: "button", text: "‹ 装備欄", dataset: { test: "sheet-menu-gear-back" },
        onclick: () => panel.querySelector('[data-test="menu-gear-back"]').click() }),
      el("b", { text: `${SLOT[type] || "機材"}を選ぶ` }),
      choosingRig ? el("button", {
        type: "button", text: gear.rig ? "自動に戻す" : "自動選択中", disabled: !gear.rig,
        dataset: { test: "sheet-menu-rig-auto" },
        onclick: () => panel.querySelector('[data-test="menu-rig-auto"]')?.click(),
      }) : el("button", { type: "button", text: "性能比較", dataset: { test: "sheet-setup-compare" },
        onclick: () => panel.querySelector('[data-test="setup-compare"]').click() }),
    ]),
    el("div.vt-loadout-stage", [
      el("span.vt-loadout-type", { "aria-hidden": "true", text: LETTERING[type] }),
      hero,
      rig ? el("div.vt-loadout-stand", [stand, standName]) : null,
    ]),
    el("div.vt-loadout-caption", { role: "status" }, [
      el("div.vt-loadout-band", [title]), delta, spec, note,
    ]),
    el("div.vt-loadout-tools", [
      position,
      choosingRig ? el("span", { text: "自動では熟練度の伸びを優先" }) : null,
      finishes.childElementCount ? [el("span", { text: "仕上げ見本" }), finishes] : null,
    ].flat()),
    cards,
    el("footer", [
      el("div", [el("span", { text: choosingRig && !gear.rig ? "自動選択中" : "装備中" }), el("b", { text: current?.name || "未装着" })]), ok,
    ]),
  ]);

  function preview() {
    for (const choice of choices) choice.card.setAttribute("aria-pressed", String(choice === selected));
    // 所持順と違い、装備中の札が先頭に来る。
    const index = [...cards.children].indexOf(selected?.card) + 1;
    position.textContent = `候補 ${index} / ${choices.length}`;
    ok.disabled = !selected || selected.source.disabled;
    if (!selected) {
      title.textContent = "候補なし";
      return;
    }
    const { item, source } = selected;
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
      delta.replaceChildren(...equipmentDeltas(type, gear, current, item));
    }
    title.textContent = modelName(item);
    title.style.setProperty("--letters", Math.max(9, title.textContent.length));
    spec.textContent = choosingRig ? source.querySelector(".equipment-family").textContent
      : [equipmentFamilyName(item), pair && !source.disabled && `組み合わせ効果　${pair.name}`].filter(Boolean).join("　／　");
    const hint = source.disabled ? source.querySelector(".opt-badge").textContent : source.querySelector("small")?.firstChild?.textContent;
    // 特注台は数字の前で折り返さず、2つの効果を1行ずつ見せる。
    if (choosingRig) note.replaceChildren(...hint.split("・").map(text => el("div", { text })));
    else note.textContent = hint;
    ok.setAttribute("aria-label", `${item.name}を装備`);
  }

  function showFinish() {
    view.dataset.finish = finish;
    for (const button of finishes.children) button.setAttribute("aria-pressed", String(button.dataset.finish === finish));
    if (stand) {
      stand.src = rig.id === PRO_RIG ? modelUrl(PRO_RIG, finish) : img(`ui/scene_props/${homeRigFile(rig.id)}`);
      stand.alt = modelName(rig);
      standName.textContent = rig.id === PRO_RIG ? `大会公式・${FINISHES[finish]}` : "使用中の台";
    }
    for (const choice of choices) {
      // 小さい画面で「ル」「台」だけが次の行に残らないよう、末尾はまとめる。
      const name = modelName(choice.item);
      choice.name.replaceChildren(name.slice(0, -3), el("span", { text: name.slice(-3) }));
      if (!choice.icon.childElementCount || MODELS.has(choice.item.id)) choice.icon.replaceChildren(picture(choice));
    }
    preview();
  }
  showFinish();
  return view;
}
