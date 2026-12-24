// 持ち物のシーシャ用品。所持した見た目を道具ごとに選び、標準にも戻せる。
import { el } from "../../core/util.js";
import { displayName, img } from "../../core/data.js";
import { equippedRigId, rigStageName } from "../../core/home-rig-pick.js";
import { homeRigFile } from "../../core/scene-art.js";
import {
  BOND_MOUTHPIECES, TOOL_SKINS, MOUTHPIECES, HANDLE_SKINS, ownsSkin, equippedSkin, paletteSkinsFor,
  ownsHandleSkin, equippedHandleSkin,
} from "../../core/tool-skins.js";
import { hosePreview } from "./hose-preview.js";
import { tongPreview } from "./craft/heat-tongs.js";
import { toolSeries } from "./tool-series.js";

export function toolColors(owner, apply) {
  const palette = Object.values(TOOL_SKINS);
  const colors = palette.filter(skin => ownsSkin(owner, skin.id));
  const owned = tool => paletteSkinsFor(tool).filter(skin => ownsSkin(owner, skin.id));
  const rigs = owned("rig"), hoseColors = owned("hose"), tongColors = owned("tongs");
  const pieces = Object.values(MOUTHPIECES);
  const prizes = pieces.filter(skin => ownsSkin(owner, skin.id));
  const gifts = Object.values(BOND_MOUTHPIECES).flat().filter(skin => ownsSkin(owner, skin.id));
  const tips = [...prizes, ...gifts];
  const handles = Object.values(HANDLE_SKINS).filter(skin => ownsHandleSkin(owner, skin.id));
  if (!colors.length && !rigs.length && !tips.length && !handles.length) return null;

  const refreshRows = [];
  const series = toolSeries(owner, id => {
    if (!apply("series", id)) return;
    refreshRows.forEach(refresh => refresh());
    series.refresh();
  });

  function row(tool, label, list, preview) {
    const mouthpiece = tool === "mouthpiece";
    const handle = tool === "handle";
    const tongs = tool === "tongs";
    const rig = tool === "rig";
    const art = el("div.vt-skin-art");
    const name = el("span", { "aria-live": "polite" });
    const options = [null, ...list];
    const currentOf = () => handle ? equippedHandleSkin(owner) : equippedSkin(owner, tool);
    const buttons = options.map(skin => {
      const id = skin?.id ?? null;
      const title = skin?.name ?? "標準";
      return el(rig ? "button.vt-rig-option" : "button.vt-skin-option", {
        type: "button", "aria-label": label + "・" + title,
        dataset: { test: `skin-${tool}-${id ?? "default"}` },
        onclick: () => {
          if (skin !== currentOf() && apply(tool, id)) {
            refresh();
            series?.refresh();
          }
        },
      }, [swatch(tool, skin), skin?.shortName ?? title]);
    });
    function refresh() {
      const current = currentOf();
      name.textContent = current?.name ?? (mouthpiece ? "見た目だけ変更" : "標準");
      if (rig) {
        const src = current?.image ?? img("ui/scene_props/" + homeRigFile(equippedRigId(owner)));
        art.replaceChildren(el("img", { src, alt: "", draggable: "false" }));
      } else if (mouthpiece || handle) {
        art.replaceChildren();
        if (current) art.append(swatch(tool, current));
      } else {
        art.innerHTML = preview(current);
        art.style.setProperty("--glow", current?.light ?? "#e6efff");
      }
      buttons.forEach((button, i) => button.setAttribute("aria-pressed", String(options[i] === current)));
    }
    refreshRows.push(refresh);
    refresh();
    const group = { role: "group", "aria-label": label };
    if (mouthpiece) {
      return el("div.vt-skin-row.vt-mouthpieces", group, [
        el("div.vt-skins-head", [label, prizes.length ? el("span", { text: `くじ　${prizes.length} / ${pieces.length}` }) : null]),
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
    if (rig) {
      const finishes = [], sets = [];
      options.forEach((skin, i) => (!skin || skin.finish ? finishes : sets).push(buttons[i]));
      return el("div.vt-skin-row.vt-rigs", group, [
        el("div.vt-skin-sample", [
          el("div.vt-skins-head", [el("b", { text: label }), name]),
          art,
          el("div.vt-rig-options", [
            el("strong", { text: "台の仕上げ" }), ...finishes,
            sets.length ? el("strong", { text: "シリーズ" }) : null, ...sets,
          ]),
          el("small.vt-rig-body", { text: "本体　" + rigStageName(equippedRigId(owner)) }),
          el("small.vt-rig-note", ["性能はそのまま。標準を選ぶと本体の外観に戻ります。", el("br"), "借りた卓上台は対象外"]),
        ]),
      ]);
    }
    return el(tongs ? "div.vt-skin-row.vt-tongs" : "div.vt-skin-row.vt-hoses", group, [
      el("div.vt-skin-sample", [
        el("b", { text: label }), name, el("span.vt-skin-equipped", { text: "装備中" }), art,
      ]),
      el(tongs ? "div.vt-tong-options" : "div.vt-skin-options", buttons),
    ]);
  }

  return el("section.vt-skins", { dataset: { test: "menu-skins" } }, [
    el("div.vt-skins-head", [
      el("b", { text: "着せ替え" }),
      colors.length ? el("span", { text: `限定色　${colors.length} / ${palette.length}` }) : null,
    ]),
    series?.root,
    rigs.length ? row("rig", "台の外観", rigs) : null,
    hoseColors.length ? row("hose", "ホース", hoseColors, hosePreview) : null,
    tongColors.length ? row("tongs", "トング", tongColors, tongPreview) : null,
    tips.length ? row("mouthpiece", "マウスピース", tips) : null,
    handles.length ? row("handle", "ハンドル", handles) : null,
  ]);
}

function swatch(tool, skin) {
  if (tool === "mouthpiece" || tool === "handle" || tool === "rig") {
    return skin ? el("img", { src: skin.image, alt: "", draggable: "false" }) : null;
  }
  if (tool === "tongs") return el("span.vt-tong-thumb", { html: tongPreview(skin) });
  const paint = skin || { light: "#888093", base: "#443c50", dark: "#181425" };
  return el("i", { style: { "--light": paint.light, "--base": paint.base, "--dark": paint.dark } });
}
