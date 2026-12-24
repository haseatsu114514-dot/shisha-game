// 持ち物のシーシャ用品。所持した見た目を道具ごとに選び、標準にも戻せる。
import { el } from "../../core/util.js";
import { displayName } from "../../core/data.js";
import {
  BOND_MOUTHPIECES, TOOL_SKINS, MOUTHPIECES, HANDLE_SKINS, ownsSkin, equippedSkin, paletteSkinsFor,
  ownsHandleSkin, equippedHandleSkin, equipSkin, equipHandleSkin,
} from "../../core/tool-skins.js";
import { VS_SET_NAME, VS_SKINS, VS_HOSE } from "../../core/versus-gift.js";
import { rigPreview } from "./rig-preview.js";
import { hosePreview } from "./hose-preview.js";
import { tongPreview } from "./tong-preview.js";

export function toolColors(owner, commit) {
  const palette = Object.values(TOOL_SKINS);
  const colors = palette.filter(skin => ownsSkin(owner, skin.id));
  const rigColors = paletteSkinsFor("rig").filter(skin => ownsSkin(owner, skin.id));
  const hoseColors = paletteSkinsFor("hose").filter(skin => ownsSkin(owner, skin.id));
  const tongColors = paletteSkinsFor("tongs").filter(skin => ownsSkin(owner, skin.id));
  const pieces = Object.values(MOUTHPIECES);
  const prizes = pieces.filter(skin => ownsSkin(owner, skin.id));
  const gifts = Object.values(BOND_MOUTHPIECES).flat().filter(skin => ownsSkin(owner, skin.id));
  const tips = [...prizes, ...gifts];
  const handles = Object.values(HANDLE_SKINS).filter(skin => ownsHandleSkin(owner, skin.id));
  if (!rigColors.length && !hoseColors.length && !tongColors.length && !tips.length && !handles.length) return null;

  const refreshers = new Map();
  const hasSet = () => VS_SKINS.every(skin => ownsSkin(owner, skin.id));
  const set = hasSet() ? el("button.vt-skin-set", {
    type: "button", dataset: { test: "skin-set-vs" },
    onclick() {
      if (!commit(() => hasSet() && VS_SKINS.every(skin => equipSkin(owner, skin.tool, skin.id)))) return;
      for (const skin of VS_SKINS) refreshers.get(skin.tool)();
      refreshSet();
    },
  }) : null;
  function refreshSet() {
    if (!set) return;
    set.disabled = VS_SKINS.every(skin => equippedSkin(owner, skin.tool) === skin);
    set.textContent = VS_SET_NAME + (set.disabled ? "　3点装備中" : "　3点をまとめて装備");
  }
  refreshSet();

  function row(tool, label, list, preview) {
    const mouthpiece = tool === "mouthpiece";
    const handle = tool === "handle";
    const art = el("div.vt-skin-art");
    const name = el("span", { "aria-live": "polite" });
    const options = [null, ...list];
    const currentOf = () => handle ? equippedHandleSkin(owner) : equippedSkin(owner, tool);
    const buttons = options.map(skin => {
      const id = skin?.id ?? null;
      const title = skin?.name ?? "標準";
      return el("button.vt-skin-option", {
        type: "button", "aria-label": label + "・" + title,
        dataset: { test: `skin-${tool}-${id ?? "default"}` },
        onclick: () => {
          if (skin === currentOf()) return;
          if (!commit(() => handle ? equipHandleSkin(owner, id) : equipSkin(owner, tool, id))) return;
          refresh();
          // 台の見本にも、実際に選んだホースを取り付ける。
          if (tool === "hose") refreshers.get("rig")?.();
          refreshSet();
        },
      }, [swatch(tool, skin), title]);
    });
    function refresh() {
      const current = currentOf();
      name.textContent = current?.name ?? (mouthpiece ? "見た目だけ変更" : "標準");
      if (mouthpiece || handle) {
        art.replaceChildren();
        if (current) art.append(swatch(tool, current));
      } else {
        // 台を標準に戻しても白いホースを着けている間は、見本の地色を残す。
        art.classList.toggle("vt-vs-skin", VS_SKINS.includes(current) || (tool === "rig" && equippedSkin(owner, "hose") === VS_HOSE));
        art.innerHTML = preview(current);
      }
      buttons.forEach((button, i) => button.setAttribute("aria-pressed", String(options[i] === current)));
    }
    refreshers.set(tool, refresh);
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
    if (handle) {
      return el("div.vt-skin-row.vt-mouthpieces", group, [
        el("div.vt-skins-head", [label, el("span", { text: `ラストワン　${handles.length} / ${Object.keys(HANDLE_SKINS).length}` })]),
        el("div.vt-skin-sample", [buttons[0], art, name]),
        el("div.vt-mouthpiece-options", buttons.slice(1)),
      ]);
    }
    const optionsGrid = el("div.vt-skin-options", buttons);
    if (tool === "rig") {
      // 背の高い台は、選択肢を横に並べて全身を見せる。
      return el("div.vt-skin-row.vt-rig-skins", group, [
        el("div.vt-skin-sample", [el("b", label), name, optionsGrid, art]),
      ]);
    }
    return el("div.vt-skin-row", group, [
      el("div.vt-skin-sample", [el("b", label), name, art]),
      optionsGrid,
    ]);
  }

  return el("section.vt-skins", { dataset: { test: "menu-skins" } }, [
    el("div.vt-skins-head", [
      el("b", { text: "着せ替え" }),
      colors.length ? el("span", { text: `A賞限定色　${colors.length} / ${palette.length}` }) : null,
    ]),
    set,
    rigColors.length ? row("rig", "台", rigColors, skin => rigPreview(skin, equippedSkin(owner, "hose"))) : null,
    hoseColors.length ? row("hose", "ホース", hoseColors, hosePreview) : null,
    tongColors.length ? row("tongs", "トング", tongColors, tongPreview) : null,
    tips.length ? row("mouthpiece", "マウスピース", tips) : null,
    handles.length ? row("handle", "ハンドル", handles) : null,
  ]);
}

function swatch(tool, skin) {
  if (tool === "mouthpiece" || tool === "handle") {
    return skin ? el("img", { src: skin.image, alt: "", draggable: "false" }) : null;
  }
  const paint = skin || (tool === "hose"
    ? { light: "#888093", base: "#443c50", dark: "#181425" }
    : { light: "#ffffff", base: "#cfc5d8", dark: "#655e77" });
  return el("i", { style: { "--light": paint.light, "--base": paint.base, "--dark": paint.dark } });
}
