// 設定から開く「使用素材」（#6372）。画面の部品・書体・処理の出典をまとめる。
// 素材を足したら、ここと THIRD_PARTY_NOTICES.md とスタッフロール（staff-roll.js の STAFF_LICENSES）へ同じ物を足す。
import { modal } from "../core/ui.js";
import { treeDom } from "../core/sheet-tree.js";

const OFL = "SIL Open Font License 1.1";
const CREDITS = [
  ["アイコン", [
    ["Phosphor Icons 2.1.1", "Phosphor Icons", "MIT License", "github.com/phosphor-icons/core", "必要な形だけを使い 色・太さ・大きさを調整"],
    ["Pixel Icon Library 1.1.0", "HackerNoon", "CC BY 4.0（creativecommons.org/licenses/by/4.0）", "github.com/hackernoon/pixel-icon-library", "水煙VSの印に使用 色を変え 一部の形を調整"],
  ]],
  ["書体", [
    ["Noto Sans JP", "Adobe・Google", OFL, "github.com/notofonts/noto-cjk"],
    ["Zen Old Mincho", "The Zen Old Mincho Project Authors", OFL, "github.com/googlefonts/zen-oldmincho"],
    ["Zen Kaku Gothic New", "The Zen Kaku Gothic Project Authors", OFL, "github.com/googlefonts/zen-kakugothic"],
    ["DotGothic16", "The DotGothic16 Project Authors", OFL, "github.com/fontworks-fonts/DotGothic16"],
    ["Yomogi", "The Yomogi Project Authors", OFL, "github.com/satsuyako/YomogiFont"],
    ["Mochiy Pop One", "The MochiyPop Project Authors", OFL, "github.com/fontdasu/Mochiypop"],
    ["Barlow Condensed", "The Barlow Project Authors", OFL, "github.com/jpt/barlow"],
    ["Jersey", "The Soft Type Project Authors", OFL, "github.com/scfried/soft-type-jersey"],
    ["PixelMplus12", "itouhiro・M+ FONTS PROJECT", "M+ FONTS License", "github.com/itouhiro/PixelMplus"],
  ]],
  ["演出", [
    ["Free VFX asset pack", "CodeManu", "CC0 1.0", "opengameart.org/content/free-vfx-asset-pack", "水煙VSの票と勝利の演出に使用 色と並べ方を調整"],
  ]],
  ["文章の改行・QRコード", [
    ["BudouX", "Google LLC", "Apache License 2.0", "github.com/google/budoux"],
    ["uqr", "Project Nayuki・Anthony Fu", "MIT License", "github.com/unjs/uqr"],
    ["jsQR", "Cosmo Wolfe", "Apache License 2.0", "github.com/cozmo/jsQR"],
  ]],
  ["画像", [["街の地図など一部の画像", "Created with Grok"]]],
];

const creditsTree = () => ({ tag: "div", cls: "credits", test: "credits", children: [
  ...CREDITS.flatMap(([heading, items]) => [
    { tag: "h4", cls: "cfg-heading", children: [{ tag: "span", text: heading }] },
    ...items.map(([name, by, license, url, note]) => ({ tag: "div", cls: "credits-item", children: [
      { tag: "p", cls: "credits-name", text: name },
      { tag: "p", text: by },
      license && { tag: "p", text: license },
      url && { tag: "p", cls: "credits-url", text: url },
      note && { tag: "p", text: note },
    ] })),
  ]),
  { tag: "p", cls: "credits-note", text: "音楽・効果音・音声の出典はスタッフロールに載せています ライセンスの全文はゲームのデータに同梱しています" },
] });

export const openCredits = () => {
  const tree = creditsTree();
  return modal({
    title: "使用素材",
    className: "cfg-modal",
    body: () => treeDom(tree),
    verticalSheet: { tree },
    options: [{ label: "戻る", value: true, primary: true, test: "credits-close" }],
  });
};
