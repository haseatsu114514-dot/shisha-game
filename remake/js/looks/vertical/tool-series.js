import { el } from "../../core/util.js";
import { TOOL_SERIES, TOOL_SKINS, seriesParts } from "../../core/tool-skins.js";
import { hosePreview } from "./hose-preview.js";
import { tongPreview } from "./craft/heat-tongs.js";

const labels = { rig: "台の外観", hose: "ホース", tongs: "トング", mouthpiece: "マウスピース", handle: "ハンドル" };

function partRow({ tool, skin, owned, equipped }) {
  const art = el("div.vt-series-art");
  if (tool === "hose") art.innerHTML = hosePreview(skin);
  else if (tool === "tongs") art.innerHTML = tongPreview(skin);
  else art.append(el("img", { src: skin.image, alt: "", draggable: "false" }));
  const status = equipped ? "equipped" : owned ? "owned" : "missing";
  return el("li", { dataset: { tool, status } }, [
    art, el("small", { text: labels[tool] }), el("b", { text: skin.name }),
    el("span", { text: equipped ? "装備中" : owned ? "所持" : "未入手" }),
  ]);
}

// 色のボタンでは見本を切り替えるだけ。まとめて装備するまでは各道具の選択を変えない。
export function toolSeries(owner, equip) {
  // 別シリーズのハンドルなどが残っていても、今の装備と最も多く一致する組を最初に開く。
  const visible = [];
  let selected, best = -1;
  for (const set of TOOL_SERIES) {
    const parts = seriesParts(owner, set);
    if (!parts.some(part => part.owned)) continue;
    visible.push(set);
    const matches = parts.filter(part => part.equipped).length;
    if (matches > best) { selected = set; best = matches; }
  }
  if (!selected) return null;
  const title = el("b");
  const count = el("span");
  const list = el("ul.vt-series-parts");
  const apply = el("button.vt-series-apply", {
    type: "button", dataset: { test: "skin-series-apply" }, onclick: () => equip(selected.id),
  });
  const buttons = visible.map(set => {
    const paint = TOOL_SKINS[set.tongs];
    return el("button", {
      type: "button", dataset: { test: `skin-series-${set.id}` },
      style: { "--light": paint.light, "--base": paint.base, "--dark": paint.dark },
      onclick: () => { selected = set; refresh(); },
    }, [el("i"), set.name]);
  });
  function refresh() {
    const parts = seriesParts(owner, selected);
    const owned = parts.filter(part => part.owned);
    const wearing = owned.every(part => part.equipped);
    buttons.forEach((button, i) => button.setAttribute("aria-pressed", String(visible[i] === selected)));
    title.textContent = selected.name + "シリーズ";
    count.textContent = `所持 ${owned.length} / ${parts.length}`;
    list.replaceChildren(...parts.map(partRow));
    apply.disabled = owned.length < 2 || wearing;
    apply.textContent = owned.length < 2 ? "2点からまとめて装備できます"
      : wearing ? `手持ちの${owned.length}点を装備中` : `手持ちの${owned.length}点をまとめて装備`;
  }
  refresh();
  const root = el("section.vt-tool-series", { "aria-label": "シリーズ" }, [
    el("div.vt-series-choices", buttons),
    el("div.vt-series-sample", [
      el("div.vt-skins-head", { "aria-live": "polite" }, [title, count]), list, apply,
    ]),
  ]);
  return { root, refresh };
}
