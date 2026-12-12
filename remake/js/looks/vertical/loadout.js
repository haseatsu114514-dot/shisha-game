// 「持ち物」の装備選択。候補・装着可否は pickEquipment の札をそのまま使い、
// 決定だけを元のボタンへ渡す。仕上げは同じ機材の見本で、所持品やセーブの ID にはしない。
import { el } from "../../core/util.js";
import { DB } from "../../core/data.js";
import { state } from "../../core/state.js";
import { imgFileUrl } from "../../core/img-file.js";
import { PRO_RIG } from "../../core/home-rig-pick.js";
import { equipmentFamilyName, matchingEquipmentStyle } from "../../craft/equipment-style.js";

const SLOT = { bowl: "ハガル", hms: "ヒーマネ", charcoal: "炭" };
const FINISHES = { seikan: "星冠", suiha: "翠波" };
// 星冠と翠波は台の名。各シリーズのハガルとヒーマネにも、絵に合わせた銘を添える。
const MODELS = new Map([
  ["silicone_bowl", { seikan: "月白", suiha: "青磁" }],
  ["amaburst_hms", { seikan: "星火", suiha: "潮騒" }],
  [PRO_RIG, FINISHES],
]);
const modelUrl = (id, finish) => imgFileUrl(`shop/equipment-v2/${id}_${finish}.webp`);

export function createLoadout(grid, mirror) {
  const panel = grid.closest(".dm-panel");
  const gear = state.equip;
  const rig = state.owned.includes(PRO_RIG) && DB.equipById[PRO_RIG];
  const choices = [...grid.querySelectorAll("button.opt")].map(source => {
    const item = DB.equipById[source.dataset.test.slice(4)];
    const art = source.querySelector(".shop-product-art");
    return { source, item, art: art && mirror(art) };
  });
  const type = choices[0]?.item.type;
  const current = DB.equipById[gear[type]];
  let selected = choices.find(c => c.item === current && !c.source.disabled) ||
    choices.find(c => !c.source.disabled) || choices[0];
  let finish = "seikan";

  function modelName(item) {
    const name = MODELS.get(item.id)?.[finish];
    return name ? `〈${name}〉${item.name}` : item.name;
  }

  function picture(choice) {
    const fallback = () => choice.art?.cloneNode(true) || el("span", { text: equipmentFamilyName(choice.item) || "機材" });
    if (!MODELS.has(choice.item.id)) return fallback();
    return el("img.vt-loadout-model", {
      src: modelUrl(choice.item.id, finish), alt: "", decoding: "async", draggable: "false",
      onerror: event => event.target.replaceWith(fallback()),
    });
  }

  const title = el("b.vt-loadout-name");
  const hero = el("div.vt-loadout-art");
  // 自宅の台は自動選択。大会台を持っているときだけ展示し、装備候補には加えない。
  const stand = rig && el("img.vt-loadout-model", { alt: "", decoding: "async", draggable: "false" });
  const standName = rig && el("span", { "aria-hidden": "true" });
  const spec = el("div.vt-loadout-spec");
  const note = el("div.vt-loadout-note");
  const ok = el("button.vtc-ok.vt-loadout-ok", {
    type: "button", text: "装備", dataset: { test: "vt-loadout-ok" },
    onclick: () => {
      const source = selected?.source;
      if (source?.isConnected && !source.disabled && !grid.closest("[hidden]")) source.click();
    },
  });
  const cards = el("div.vt-loadout-cards", { role: "group", "aria-label": "装備候補" });
  for (const choice of choices) {
    const { item, source } = choice;
    const badge = source.querySelector(".opt-badge")?.textContent;
    choice.icon = el("span.vt-loadout-icon");
    choice.name = el("b");
    choice.card = el("button.vt-loadout-card", {
      type: "button", disabled: source.disabled, dataset: { test: `sheet-${source.dataset.test}` },
      onclick: () => {
        selected = choice;
        preview();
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
  if (rig || choices.some(c => MODELS.has(c.item.id))) {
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
      el("button", { type: "button", text: "性能比較", dataset: { test: "sheet-setup-compare" },
        onclick: () => panel.querySelector('[data-test="setup-compare"]').click() }),
    ]),
    el("div.vt-loadout-stage", [
      hero,
      rig ? el("div.vt-loadout-stand", [stand, standName]) : null,
    ]),
    el("div.vt-loadout-caption", { role: "status" }, [
      el("div.vt-loadout-band", [title]), spec, note,
    ]),
    el("div.vt-loadout-tools", [
      el("b", { text: `候補　${choices.length}` }),
      finishes.childElementCount ? [el("span", { text: "仕上げ見本" }), finishes] : null,
    ].flat()),
    cards,
    el("footer", [
      el("div", [el("span", { text: "装備中" }), el("b", { text: current?.name || "未装着" })]), ok,
    ]),
  ]);

  function preview() {
    for (const choice of choices) choice.card.setAttribute("aria-pressed", String(choice === selected));
    ok.disabled = !selected || selected.source.disabled;
    if (!selected) {
      title.textContent = "候補なし";
      return;
    }
    const { item, source } = selected;
    const pair = type === "bowl" ? matchingEquipmentStyle(item, DB.equipById[gear.hms])
      : type === "hms" && matchingEquipmentStyle(DB.equipById[gear.bowl], item);
    hero.replaceChildren(picture(selected));
    title.textContent = modelName(item);
    title.style.setProperty("--letters", Math.max(9, title.textContent.length));
    spec.textContent = [equipmentFamilyName(item), pair && !source.disabled && `組み合わせ効果　${pair.name}`].filter(Boolean).join("　／　");
    note.textContent = source.disabled ? source.querySelector(".opt-badge").textContent : source.querySelector("small")?.firstChild?.textContent;
    ok.setAttribute("aria-label", `${item.name}を装備`);
  }

  function showFinish() {
    view.dataset.finish = finish;
    for (const button of finishes.children) button.setAttribute("aria-pressed", String(button.dataset.finish === finish));
    if (stand) {
      stand.src = modelUrl(PRO_RIG, finish);
      stand.alt = modelName(rig);
      standName.textContent = `大会公式・${FINISHES[finish]}`;
    }
    for (const choice of choices) {
      choice.name.textContent = modelName(choice.item);
      if (!choice.icon.childElementCount || MODELS.has(choice.item.id)) choice.icon.replaceChildren(picture(choice));
    }
    preview();
  }
  showFinish();
  return view;
}
