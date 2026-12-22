// X投稿用「着せ替え」。画像はすべてゲーム内の素材と縦画面のスクリーンショット。
// 切り抜きの座標は、390×844 の画面のCSSピクセルで書く。
const G = "../../remake/img/";
const shotSize = name => name.startsWith("pull-") ? [60, 55, 270, 400] : name === "home-samechan" ? [20, 120, 350, 330] : [0, 0, 390, 844]; // [左, 上, 幅, 高さ] 撮った範囲

/** 画面写真の (x, y, w, h) を、枠 (left, top, 幅W) に合わせて切り抜く */
const shot = (name, [x, y, w, h], [left, top, W], { cls = "", css = "" } = {}) => {
  const [ox, oy, iw] = shotSize(name), s = W / w;
  return `<div class="shot abs ${cls}" style="left:${left}px;top:${top}px;width:${W}px;height:${h * s}px;${css}"><img src="shots/${name}.webp" style="width:${iw * s}px;left:${-(x - ox) * s}px;top:${-(y - oy) * s}px"></div>`;
};
/** マウスピースの絵（288×760）。ゴムは少しだけ残して切る。keep=縦に残す割合 */
const tip = (id, [left, top, W], { keep = .6, css = "" } = {}) =>
  `<div class="art abs" style="left:${left}px;top:${top}px;width:${W}px;height:${W * 760 / 288 * keep}px;${css}"><img src="${G}mouthpieces/rest/${id}.webp" style="width:${W}px"></div>`;
const at = (left, top, html, cls = "", css = "") => `<div class="abs ${cls}" style="left:${left}px;top:${top}px;${css}">${html}</div>`;
const tag = (left, top, text, cls = "", css = "") => at(left, top, `<span>${text}</span>`, "tag " + cls, css);
const logo = (left, top, W, css = "") => `<img class="abs logo" src="../../promo/img/logo.webp" style="left:${left}px;top:${top}px;width:${W}px;${css}">`;
const slide = (id, cls, ...html) => document.body.insertAdjacentHTML("beforeend", `<section class="slide ${cls}" id="${id}">${html.flat().join("")}</section>`);

// ---------------------------------------------------------------- 1 表紙A: 同じ一服を3通りに
const strips = [["pull-ageha", "polygon(0 0,80% 0,100% 100%,0 100%)", 0, 30], ["pull-samechan", "polygon(0 0,80% 0,100% 100%,20% 100%)", 324, 440], ["pull-citron", "polygon(0 0,100% 0,100% 100%,20% 100%)", 648, 764]];
slide("s1", "night",
  strips.map(([name, clip, left]) => shot(name, [90, 58, 225, 386], [left, 0, 432], { css: `clip-path:${clip}` })),
  strips.map(([name, , , left]) => shot(name, [186, 226, 43, 43], [left, 476, 196], { cls: "loupe" })),
  at(-40, 716, "", "", "width:1160px;height:350px;background:var(--yellow);transform:rotate(-2.4deg);box-shadow:0 -8px 0 #fff"),
  at(54, 728, `<h1 style="font-size:142px;line-height:1.1;color:var(--ink);transform:rotate(-2.4deg)">シーシャを、<br>着せ替える。</h1>`),
  ["マウスピース", "ホース", "トング", "ハンドル"].map((t, i) => tag(852 - i * 6 - (i ? 0 : 42), 738 + i * 70, t, "v", "transform:rotate(-2.4deg) skewX(-10deg)")),
  ["cryo", "bond_minto_a", "taffy", "turbine", "bamboo"].map((id, i) => tip(id, [22 + i * 146, 1084, 176], { keep: .58 })),
  logo(766, 1130, 290));

// ---------------------------------------------------------------- 2 表紙B: 全40種の一覧
const all = ["bond_ageha_a", "taffy", "regalia", "maple", "turbine", "citron", "torque", "bond_naru_b",
  "bamboo", "bond_adam_a", "bond_minto_a", "kintsugi", "bond_sumi_b", "peacock", "lagoon", "spectrum",
  "snowbloom", "bond_samechan_a", "cryo", "seigaiha", "mirage", "papillon", "raden", "bond_rio_a",
  "soda", "bond_hiyori_a", "bond_kumicho_a", "bond_kuraudo_a", "bond_tsumugi_a", "knurl", "eclipse"];
const hidden = [6, 11, 13, 18, 24, 29, 31, 34, 37]; // ？にする枠。シークレットと第3章以降の人物の贈り物
const cells = Array.from({ length: 40 }, (_, i) => hidden.includes(i) ? null : all.shift());
slide("s2", "paper",
  at(-30, -20, "", "", "width:1140px;height:262px;background:var(--deep);transform:rotate(-1.4deg);box-shadow:0 8px 0 var(--yellow)"),
  at(44, 26, `<h1 style="font-size:92px;color:#fff">吸い口だけで、<em style="color:var(--yellow)">40種。</em></h1>`),
  at(50, 152, "マウスピースを集めて、着せ替える。", "lead", "color:#fff;font-size:36px"),
  Array.from({ length: 40 }, (_, i) => {
    const id = cells[i];
    const left = 28 + i % 8 * 128, top = 268 + (i / 8 | 0) * 192;
    return at(left, top, "", "", `width:122px;height:184px;border-radius:14px;background:${id ? "#ece2ff" : "var(--deep)"}`)
      + (id ? tip(id, [left + 1, top + 6, 120], { keep: .56 }) : at(left, top + 48, "？", "", "width:122px;text-align:center;font:400 62px/1.2 Dela;color:#8d6bd6"));
  }),
  at(0, 1240, "", "", "width:1080px;height:110px;background:var(--deep)"),
  at(44, 1268, "？の中身は、ゲームの中で。", "lead", "color:#fff;font-size:36px"),
  logo(816, 1250, 226));

// ---------------------------------------------------------------- 3 対応パーツ
const partCard = (n, i, name, main, sub) => at(28 + i % 2 * 516, 966 + (i / 2 | 0) * 186, `
  <div class="num abs" style="left:20px;top:22px">${n}</div>
  <div class="abs" style="left:104px;top:20px;font:400 46px/1.3 Dela;white-space:nowrap">${name}</div>
  <div class="abs" style="left:104px;top:92px;font-size:36px;line-height:1.4;color:var(--violet);white-space:nowrap">${main}<small style="font-size:30px;color:#6d5a86;margin-left:12px">${sub}</small></div>`,
  "", "width:508px;height:172px;background:var(--paper);color:var(--ink);border-radius:18px");
slide("s3", "night",
  at(44, 30, `<h1 style="font-size:84px">着せ替えは、<em>この4か所。</em></h1>`),
  shot("home-samechan", [20, 191, 350, 259], [0, 160, 1080]),
  at(0, 160, "", "", "width:1080px;height:799px;box-shadow:inset 0 0 80px 20px #1b0a30cc"),
  shot("heat-azure", [84, 398, 124, 100], [40, 200, 330], { cls: "frame", css: "transform:rotate(-3deg)" }),
  shot("home-samechan", [240, 404, 32, 32], [800, 184, 236], { cls: "loupe" }),
  [[1, 768, 366], [1, 724, 896], [2, 926, 560], [3, 330, 420], [4, 452, 896]].map(([n, x, y]) => at(x, y, n, "num")),
  partCard(1, 0, "マウスピース", "かたちが変わる", "全40種"),
  partCard(2, 1, "ホース", "色が変わる", "10色＋？"),
  partCard(3, 2, "トング", "色が変わる", "10色＋？"),
  partCard(4, 3, "ハンドル", "限定の1本", "？？？"));

// ---------------------------------------------------------------- 4 入手経路
const mark = (x, y, w, h) => at(x, y, "", "", `width:${w}px;height:${h}px;border:6px solid var(--yellow);border-radius:14px;box-shadow:0 0 22px #ffe066aa`);
const route = (i, label, title, inner) => at(28 + i % 2 * 520, 206 + (i / 2 | 0) * 530,
  `${inner}<div class="abs" style="left:0;top:366px;width:504px;height:144px;background:var(--paper)"></div>
  <div class="abs" style="left:24px;bottom:16px;color:var(--ink);font-size:32px;line-height:1.4;white-space:nowrap">${title}</div>`
  + tag(16, 382, label, "v"), "", "width:504px;height:510px;overflow:hidden;background:#1b0a30;border-radius:18px;box-shadow:0 0 0 5px #fff");
slide("s4", "night",
  at(44, 26, `<h1 style="font-size:88px">手に入れ方は、<em>いろいろ。</em></h1>`),
  at(50, 134, "店番で稼いでくじを引く。街の人と仲良くなる。", "lead", "font-size:36px"),
  route(0, "くじのA賞", "ホースとトングの限定色", shot("kuji-a", [14, 62, 362, 263], [0, 0, 504]) + mark(6, 74, 492, 152)),
  route(1, "くじのB賞", "マウスピースが1本ずつ増える", shot("kuji-b", [14, 172, 362, 263], [0, 0, 504])),
  route(2, "仲良くなる", "その人から、とっておきの1本", shot("gift-minto", [0, 90, 390, 284], [0, 0, 504])),
  route(3, "最後の1玉", "箱を引き切ると、シークレット", shot("kuji-shop", [14, 459, 362, 263], [0, 0, 504]) + mark(6, 226, 492, 70)),
  at(50, 1274, "くじは、ゲーム内のお金で引けます。", "lead", "font-size:34px;color:#e3d6ff"),
  logo(858, 1264, 180));

// ---------------------------------------------------------------- 5 交流の贈り物
const N = G + "sprites/character_variants/new/handdrawn/";
// [名前, 立ち絵, 立ち絵の幅・左・上（枠の中のpx）, マウスピース, 贈り物の名前, 背景色]
const givers = [
  ["サメちゃん", "samechan/chr_samechan_smile", [560, -150, 8], "bond_samechan_a", "コロンブレ", "#298bdb"],
  ["みんと", "minto/chr_minto_smile", [753, -187, -4], "bond_minto_a", "小悪魔の翼", "#1f9f79"],
  ["あげは", "ageha/chr_ageha_smile", [744, -229, -164], "bond_ageha_a", "くまグミペア", "#e956a5"],
  ["つむぎ", "tsumugi/chr_tsumugi_smile", [1093, -353, -355], "bond_tsumugi_a", "棘の薔薇", "#8a3c68"],
  ["なる", "naru/chr_naru_smile", [896, -267, -46], "bond_naru_b", "銀の泡立て器", "#b79a10"],
  ["アダム", "adam/chr_adam_smile", [896, -246, -42], "bond_adam_a", "双子の林檎", "#ce3d40"],
];
slide("s5", "paper",
  at(44, 24, `<h1 style="font-size:84px">仲良くなると、<br><em>その人らしい一本</em>が届く。</h1>`, "", "transform-origin:0 0"),
  givers.map(([who, art, [w, l, t], id, name, color], i) => at(28 + i % 2 * 516, 236 + (i / 2 | 0) * 312, `
    <img class="abs" src="${N}${art}.webp" style="width:${w}px;left:${l}px;top:${t}px;max-width:none">
    <div class="abs" style="right:0;top:0;width:220px;height:302px;background:#fffdf6;clip-path:polygon(22% 0,100% 0,100% 100%,0 100%)"></div>
    ${tip(id, [330, 8, 160], { keep: .56 })}
    <div class="abs" style="left:0;bottom:0;width:508px;height:62px;background:var(--ink);color:#fff;font-size:30px;line-height:60px;padding-left:20px;white-space:nowrap">${who}<span style="position:absolute;right:20px;color:var(--yellow)">${name}</span></div>`,
    "", `width:508px;height:302px;overflow:hidden;background:${color};border-radius:16px`)),
  at(0, 1190, "", "", "width:1080px;height:160px;background:var(--deep)"),
  at(44, 1236, "贈り物は、全部で19人ぶん。", "lead", "color:#fff;font-size:42px"),
  logo(790, 1210, 250));

// ---------------------------------------------------------------- 6 選んだら、すぐ反映
slide("s6", "night",
  at(44, 26, `<h1 style="font-size:88px">組み合わせは、<br><em>1万通り以上。</em></h1>`),
  shot("menu", [10, 136, 372, 634], [34, 256, 548], { cls: "frame", css: "transform:rotate(-1.5deg)" }),
  shot("pull-samechan", [104, 62, 220, 252], [622, 60, 424], { cls: "frame", css: "transform:rotate(2deg)" }),
  shot("home-samechan", [66, 270, 270, 176], [600, 590, 450], { cls: "frame", css: "transform:rotate(-1.5deg)" }),
  shot("heat-azure", [62, 338, 250, 164], [622, 918, 424], { cls: "frame", css: "transform:rotate(1.5deg)" }),
  at(44, 1256, "変わるのは見た目だけ。性能はそのまま。", "lead", "font-size:36px"),
  logo(826, 1238, 220));
