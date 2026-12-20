// 持ち物のシーシャ用品。所持色だけを並べ、片方の道具を替えてももう片方はそのままにする。
import { el } from "../../core/util.js";
import { TOOL_SKINS, ownsSkin, equippedSkin } from "../../core/tool-skins.js";
import { hosePreview } from "./hose-preview.js";
import { tongPreview } from "./craft/heat-tongs.js";

export function toolColors(owner, apply) {
  const palette = Object.values(TOOL_SKINS);
  const colors = palette.filter(skin => ownsSkin(owner, skin.id));
  if (!colors.length) return null;

  function row(tool, label, preview) {
    const art = el("div.vt-skin-art");
    const name = el("span", { "aria-live": "polite" });
    const options = [null, ...colors];
    const buttons = options.map(skin => {
      const id = skin?.id ?? null;
      const title = skin?.name ?? "標準";
      const paint = skin || (tool === "hose"
        ? { light: "#888093", base: "#443c50", dark: "#181425" }
        : { light: "#ffffff", base: "#cfc5d8", dark: "#655e77" });
      return el("button.vt-skin-option", {
        type: "button", "aria-label": label + "・" + title,
        dataset: { test: `skin-${tool}-${id ?? "default"}` },
        onclick: () => {
          if (skin !== equippedSkin(owner, tool) && apply(tool, id)) refresh();
        },
      }, [
        el("i", { style: { "--light": paint.light, "--base": paint.base, "--dark": paint.dark } }),
        title,
      ]);
    });
    function refresh() {
      const current = equippedSkin(owner, tool);
      name.textContent = current?.name ?? "標準";
      art.innerHTML = preview(current);
      buttons.forEach((button, i) => button.setAttribute("aria-pressed", String(options[i] === current)));
    }
    refresh();
    return el("div.vt-skin-row", { role: "group", "aria-label": label }, [
      el("div.vt-skin-sample", [el("b", { text: label }), name, art]),
      el("div.vt-skin-options", buttons),
    ]);
  }

  return el("section.vt-skins", { dataset: { test: "menu-skins" } }, [
    el("div.vt-skins-head", [
      el("b", { text: "着せ替え" }),
      el("span", { text: `A賞限定色　${colors.length} / ${palette.length}` }),
    ]),
    row("hose", "ホース", hosePreview),
    row("tongs", "トング", tongPreview),
  ]);
}
