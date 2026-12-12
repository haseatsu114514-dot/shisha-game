// 持ち物から開く試着画面。保存前の装備と色をここだけで持つ。
import { el } from "../core/util.js";
import { DB } from "../core/data.js";
import { SE } from "../core/audio.js";
import { coalChipText } from "../core/coal-stock.js";
import { compatiblePair, currentEquipment, equipmentChoices, equipmentSkins } from "../core/equipment.js";
import { equipmentStats } from "../craft/equipment-preview.js";
import { hasCoalTraining } from "../craft/coals.js";
import { equipmentFamilyName } from "../craft/equipment-style.js";
import { equipSpecOf } from "../craft/temperature-model.js";
import { equipmentFigure, equipmentIcon } from "../craft/equipment-figure.js";
import { equipmentProductArt } from "./shop.js";

const SLOTS = { bowl: "ハガル", hms: "HMD", charcoal: "炭" };
const COLORS = {
  silicone_bowl: [["", "墨", "#38373c"], ["blue", "群青", "#214b84"], ["red", "柘榴", "#a1324c"]],
  lotos_plus: [["", "群青", "#214b84"], ["red", "柘榴", "#a1324c"]],
  winkwink_hagal: [["", "紺金", "#21365d"], ["amber", "琥珀", "#cb692e"]],
};
const PRIORITY = ["silicone_bowl", "hagal_80beat", "suyaki_hagal", "kumogama_phunnel", "nightside_premier_hagal"];
const rank = item => PRIORITY.includes(item.id) ? PRIORITY.indexOf(item.id) : PRIORITY.length;
const itemName = id => DB.equipById[id]?.name || "未装着";
const SHORT_NAME = {
  winkwink_hagal: "ビッグタヌキ", nightside_premier_hagal: "ナイトサイド", kumogama_phunnel: "雲窯ファンネル",
  lotos_plus: "ロートスプラス", dr_kemuri_proto_hmd: "博士の試作",
};
const multiplier = n => `×${n.toFixed(2)}`;
const metrics = [
  ["容量", "capacity", n => n + " g"],
  ["適温幅", "width", multiplier],
  ["安定補正", "stability", n => "+" + n],
  ["蒸らし", "warmup", multiplier],
  ["上げ吸い", "response", multiplier],
];

function performance(now, before) {
  const rows = metrics.flatMap(([label, key, format]) => {
    const value = format(now[key]), old = before && format(before[key]);
    return [el("dt", { text: label }), el("dd", [
      old && old !== value ? el("small", { text: old + " → " }) : null,
      el("strong", { text: value }),
    ])];
  });
  return el("div.eq-performance", [
    el("h3", [el("span", { text: "性能" }), el("small", { text: "炭3個の目安" })]),
    el("dl", rows),
  ]);
}

function detail(item, pieces) {
  const spec = equipSpecOf(item.id, pieces);
  if (item.type === "bowl") return `${equipmentFamilyName(item)}　${spec?.capacity ?? item.capacity} g`;
  if (item.type === "hms") return `${equipmentFamilyName(item)}　安定補正 +${spec?.stabilityBonus || 0}`;
  return `火力 ${multiplier(spec.power)}　適温幅 ${multiplier(spec.widthFactor)}`;
}

export function openEquipmentRoom(owner, type, commit, { saveOk = true } = {}) {
  const saved = currentEquipment(owner), draft = { ...saved };
  const original = equipmentSkins(owner), skins = { ...original };
  const pieces = owner.flags?._rokuro_pieces;
  const stats = equip => compatiblePair(equip.bowl, equip.hms) && equip.charcoal
    ? equipmentStats({ mode: "practice", equip, rokuroPieces: pieces }) : null;
  const before = stats(saved);
  const options = Object.fromEntries(Object.keys(SLOTS).map(slot => [slot, equipmentChoices(owner, slot).sort((a, b) => rank(a) - rank(b))]));
  const defaultHead = id => options.hms.find(item => compatiblePair(id, item.id))?.id;
  const cancel = () => { SE.cancel(); dialog.close(); };
  const back = el("button.eq-back", { type: "button", text: "‹ 戻る", dataset: { test: "menu-gear-back" }, onclick: cancel });
  const preview = el("section.eq-preview", { "aria-label": "装着イメージと性能", dataset: { test: "gear-preview" } });
  const tabs = el("div.eq-tabs", { role: "group", "aria-label": "変更する装備" });
  const choices = el("div.eq-choices");
  const finishes = el("div.eq-finishes");
  const notice = el("p.eq-notice", { role: "status" });
  const submit = el("button.eq-apply", {
    type: "button", text: "この一式を装備", dataset: { test: "gear-apply" }, onclick: () => {
      if (!commit(draft, skins)) { notice.textContent = "手持ちにない機材があります。装備を選び直してください。"; return; }
      SE.uiDecide?.();
      dialog.close();
    },
  });
  const dialog = el("dialog.eq-room", { "aria-labelledby": "eq-title", dataset: { test: "gear-room" } }, [
    el("header", [back, el("h2#eq-title", { text: "装備" }), el("span.eq-state")]),
    preview, tabs, finishes, choices, notice, el("footer", [saveOk ? null : el("p.eq-save-note", { text: "装備の変更は、次にセーブできる場面で保存されます。" }), submit]),
  ]);
  const readout = dialog.querySelector(".eq-state");
  const inspect = () => {
    const close = el("button.eq-apply", { type: "button", text: "試着に戻る", dataset: { test: "gear-detail-back" },
      onclick: () => view.close() });
    const view = el("dialog.eq-room.eq-inspect", { "aria-label": "外観と機材の特徴", dataset: { test: "gear-detail" } }, [
      el("div.eq-closeup", [equipmentFigure(draft, skins)]),
      el("div.eq-notes", Object.keys(SLOTS).map(slot => {
        const id = draft[slot];
        const color = COLORS[id]?.find(([key]) => key === (skins[id] || ""))?.[1];
        return el("section", [
          el("b", { text: itemName(id) + (color ? "　" + color : "") }),
          el("p", { text: equipSpecOf(id, pieces)?.summary || DB.equipById[id]?.description || "" }),
        ]);
      })),
      el("footer", [close]),
    ]);
    view.addEventListener("close", () => view.remove(), { once: true });
    dialog.append(view);
    view.showModal();
  };
  const repaint = (focus, resetScroll = false) => {
    const statsNow = stats(draft), effect = statsNow?.style;
    const active = draft[type], variants = COLORS[active];
    const changed = Object.keys(SLOTS).some(k => saved[k] !== draft[k])
      || Object.keys(COLORS).some(id => original[id] !== skins[id]);
    readout.textContent = changed ? "試着中" : "装備中";
    submit.disabled = !statsNow;
    const high = ["tanukish_lid", "winkwink_hagal"].includes(draft.hms);
    const figure = equipmentFigure(draft, skins);
    preview.replaceChildren(
      el("div.eq-display", [
        el(`button.eq-stage${high ? ".eq-tall" : ""}${draft.bowl === "silicone_bowl" ? ".eq-silicone" : ""}`, {
          type: "button", disabled: !statsNow, "aria-label": "装着イメージを拡大して機材の特徴を見る",
          dataset: { test: "gear-inspect" }, onclick: inspect,
        }, [
          figure || el("span", { text: "未装着" }), statsNow ? el("i.eq-lens", { "aria-hidden": "true" }) : null,
        ]),
        statsNow ? performance(statsNow, before) : el("p", { text: "手持ちの機材では一式が揃いません。ショップで補充できます。" }),
      ]),
      el("div.eq-effect", { dataset: { test: "gear-effect" } }, [
        el("b", { text: effect ? "◆ " + effect.name : "自由な組み合わせ" }),
        el("span", { text: effect?.hint || (statsNow ? "組み合わせ効果なし" : "機材が不足しています") }),
      ]),
    );
    tabs.replaceChildren(...Object.entries(SLOTS).map(([slot, label]) => el("button", {
      type: "button", "aria-pressed": String(slot === type), dataset: { test: "gear-tab-" + slot },
      onclick: () => { type = slot; SE.uiCursor?.(); repaint("gear-tab-" + slot, true); },
    }, [el("b", { text: label }), el("span", { text: SHORT_NAME[draft[slot]] || itemName(draft[slot]), title: itemName(draft[slot]) })])));
    finishes.hidden = !variants;
    finishes.replaceChildren(el("span", { text: "装飾" }), ...(variants || []).map(([key, title, color]) => {
      const test = "gear-skin-" + (key || "base");
      return el("button", {
        type: "button", "aria-pressed": String((skins[active] || "") === key), dataset: { test },
        onclick: () => { if (key) skins[active] = key; else delete skins[active]; SE.uiCursor?.(); repaint(test); },
      }, [el("i", { style: { backgroundColor: color } }), title]);
    }));
    const scrollTop = choices.scrollTop;
    const isSilicone = draft.bowl === "silicone_bowl";
    const list = type === "hms" && isSilicone ? [...options.hms].sort((a, b) =>
      Number(compatiblePair(draft.bowl, b.id)) - Number(compatiblePair(draft.bowl, a.id))) : options[type];
    notice.textContent = !statsNow ? "装着できるハガル・HMD・炭が必要です。"
      : type === "charcoal" ? "炭の形と個数は制作時の配置で変わります。"
      : isSilicone ? "シリコンにはロートス系のみ装着できます。"
      : draft.bowl?.startsWith("rokuro_") ? "自作の器はストレートの形で表示しています。"
      : "陶器にはすべてのHMDを装着できます。";
    choices.setAttribute("aria-label", SLOTS[type] + "の候補");
    choices.replaceChildren(...list.map(item => {
      const id = item.id, test = "gear-pick-" + id;
      const changeHead = type === "bowl" && !compatiblePair(id, draft.hms);
      const disabled = changeHead ? !defaultHead(id) : type === "hms" && !compatiblePair(draft.bowl, id);
      const hint = disabled ? type === "bowl" ? "対応するHMDが必要" : "陶器専用"
        : changeHead ? itemName(defaultHead(id)) + "に切替" : detail(item, pieces);
      const selected = active === id;
      const art = type === "charcoal" ? equipmentProductArt(id, 52) : equipmentIcon(item, skins);
      return el("button.eq-choice", {
        type: "button", disabled, "aria-pressed": String(selected), dataset: { test },
        onclick: () => {
          draft[type] = id;
          if (changeHead) draft.hms = defaultHead(id);
          SE.uiCursor?.();
          repaint(test);
          if (changeHead) notice.textContent = itemName(draft.hms) + "に合わせました。";
        },
      }, [
        el("span.eq-thumb", [art]),
        el("span.eq-item", [
          el("b", { text: type === "charcoal" ? coalChipText(item, owner) : item.name }),
          el("small", { text: hint }),
        ]),
        el("span.eq-tick", { "aria-hidden": "true", text: selected ? "✓" : "" }),
      ]);
    }));
    if (!list.length) choices.append(el("p", { text: "選べる機材がありません。" }));
    if (type === "charcoal") {
      choices.append(el("p.eq-tip", { text: hasCoalTraining(owner.flags)
        ? "炭は形ごとに選べます。同じ形のPROを持っている場合は、PROが候補になります。"
        : "炭の扱いを教わると、キューブ炭やPROも選べるようになります。" }));
    } else if (list.length === 1) {
      choices.append(el("p.eq-tip", { text: "ショップで機材を手に入れると、ここで組み替えられます。" }));
    }
    choices.scrollTop = resetScroll ? 0 : scrollTop;
    if (focus) dialog.querySelector(`[data-test="${focus}"]`)?.focus({ preventScroll: true });
    if (resetScroll || focus?.startsWith("gear-pick-")) {
      choices.querySelector('[aria-pressed="true"]')?.scrollIntoView({ block: "nearest" });
    }
  };
  // 手帳と地図のショートカットを同時に発火させない。
  dialog.addEventListener("keydown", event => event.stopPropagation());
  dialog.addEventListener("cancel", event => { event.preventDefault(); cancel(); });
  document.body.append(dialog);
  dialog.showModal();
  repaint(null, true);
  return dialog;
}
