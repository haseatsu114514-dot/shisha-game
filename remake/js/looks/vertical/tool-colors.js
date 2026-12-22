// 持ち物のシーシャ用品。所持した見た目を道具ごとに選び、標準にも戻せる。
import { el } from "../../core/util.js";
import { displayName } from "../../core/data.js";
import { BOND_MOUTHPIECES, TOOL_SKINS, MOUTHPIECES, ownsSkin, equippedSkin } from "../../core/tool-skins.js";
import { hosePreview } from "./hose-preview.js";
import { tongPreview } from "./craft/heat-tongs.js";

export function toolColors(owner, apply) {
  const palette = Object.values(TOOL_SKINS);
  const colors = palette.filter(skin => ownsSkin(owner, skin.id));
  const pieces = Object.values(MOUTHPIECES);
  const prizes = pieces.filter(skin => ownsSkin(owner, skin.id));
  const gifts = Object.values(BOND_MOUTHPIECES).flat().filter(skin => ownsSkin(owner, skin.id));
  const tips = [...prizes, ...gifts];
  if (!colors.length && !tips.length) return null;

  function row(tool, label, preview) {
    const mouthpiece = tool === "mouthpiece";
    const art = el("div.vt-skin-art");
    const name = el("span", { "aria-live": "polite" });
    const options = [null, ...(mouthpiece ? tips : colors)];
    const buttons = options.map(skin => {
      const id = skin?.id ?? null;
      const title = skin?.name ?? "標準";
      return el("button.vt-skin-option", {
        type: "button", "aria-label": label + "・" + title,
        dataset: { test: `skin-${tool}-${id ?? "default"}` },
        onclick: () => {
          if (skin !== equippedSkin(owner, tool) && apply(tool, id)) refresh();
        },
      }, [swatch(tool, skin), title]);
    });
    function refresh() {
      const current = equippedSkin(owner, tool);
      name.textContent = current?.name ?? (mouthpiece ? "見た目だけ変更" : "標準");
      if (mouthpiece) {
        art.replaceChildren();
        if (current) art.append(swatch(tool, current));
      } else {
        art.innerHTML = preview(current);
      }
      buttons.forEach((button, i) => button.setAttribute("aria-pressed", String(options[i] === current)));
    }
    refresh();
    const group = { role: "group", "aria-label": label };
    if (mouthpiece) {
      return el("div.vt-skin-row.vt-mouthpieces", group, [
        el("div.vt-skins-head", [label, prizes.length ? el("span", { text: `B賞　${prizes.length} / ${pieces.length}` }) : null]),
        el("div.vt-skin-sample", [buttons[0], art, name]),
        prizes.length ? el("div.vt-mouthpiece-options", buttons.slice(1, 1 + prizes.length)) : null,
        gifts.length ? el("div.vt-skins-head.vt-gift-heading", ["交流の贈り物", el("span", { text: `${gifts.length}本` })]) : null,
        ...Object.keys(BOND_MOUTHPIECES).flatMap(id => {
          const pair = options.flatMap((skin, i) => skin?.from === id ? [buttons[i]] : []);
          return pair.length ? [el("div.vt-gift-pair", [
            el("span", { text: displayName(id, owner) }), ...pair,
          ])] : [];
        }),
      ]);
    }
    return el("div.vt-skin-row", group, [
      el("div.vt-skin-sample", [el("b", { text: label }), name, art]),
      el("div.vt-skin-options", buttons),
    ]);
  }

  return el("section.vt-skins", { dataset: { test: "menu-skins" } }, [
    el("div.vt-skins-head", [
      el("b", { text: "着せ替え" }),
      colors.length ? el("span", { text: `A賞限定色　${colors.length} / ${palette.length}` }) : null,
    ]),
    colors.length ? row("hose", "ホース", hosePreview) : null,
    colors.length ? row("tongs", "トング", tongPreview) : null,
    tips.length ? row("mouthpiece", "マウスピース") : null,
  ]);
}

function swatch(tool, skin) {
  if (tool === "mouthpiece") {
    return skin ? el("img", { src: skin.image, alt: "", draggable: "false" }) : null;
  }
  const paint = skin || (tool === "hose"
    ? { light: "#888093", base: "#443c50", dark: "#181425" }
    : { light: "#ffffff", base: "#cfc5d8", dark: "#655e77" });
  return el("i", { style: { "--light": paint.light, "--base": paint.base, "--dark": paint.dark } });
}
