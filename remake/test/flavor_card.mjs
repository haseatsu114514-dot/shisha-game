// 大会の一台のフレーバーカード（craft/flavor-card.js）のデータ・配置・描画（#4793）。
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import vm from "node:vm";
import { test } from "node:test";

const source = await readFile(new URL("../js/craft/flavor-card.js", import.meta.url), "utf8");
const module = new vm.SourceTextModule(source);
await module.link(() => { throw new Error("Unexpected dependency"); });
await module.evaluate();
const { FLAVOR_CARD_TEMPLATES, FLAVOR_CARD_MAKER_ABBR, buildFlavorCardData, layoutFlavorCard, renderFlavorCard,
  flavorCardDay, flavorCardGameDay, splitFlavorName, abbreviateFlavorMaker, formatFlavorCardGrams, formatFlavorRowLabel,
  handJitter, flavorCardTemplate } = module.namespace;

const flavors = {
  double_apple: { name: "アルファーヘブン ダブルアップル" },
  mint: { name: "アルファーヘブン ミント" },
  mint_fuwari: { name: "フワリ ミント" },
  dark: { name: "アルファーヘブン ダーク アールグレイ" },
  earlgrey: { name: "ナイトサイド アールグレイ" },
  plain: { name: "レモン" },
};
const measure = (text, size) => Array.from(text).length * size;

test("card keeps positive mix sorted descending by grams with abbreviated makers", () => {
  const input = { mix: { mint: 2.5, double_apple: 9.5, dark: 3, empty: 0, bad: NaN, negative: -1 }, flavors,
    event: "SMOKE CROWN CUP", date: new Date(2026, 11, 5) };
  const before = structuredClone(input);
  const data = buildFlavorCardData(input);
  assert.deepEqual(input, before);
  assert.deepEqual(data.rows.map(row => ({ ...row })), [
    { brand: "AH", name: "ダブルアップル", grams: 9.5 },
    { brand: "AH", name: "ダーク アールグレイ", grams: 3 },
    { brand: "AH", name: "ミント", grams: 2.5 },
  ]);
  const reweighted = buildFlavorCardData({ mix: { mint: 10, double_apple: 1, dark: 5 }, flavors,
    event: "SMOKE CROWN CUP", date: new Date(2026, 11, 5) });
  assert.deepEqual(reweighted.rows.map(row => [row.name, row.grams]), [
    ["ミント", 10], ["ダーク アールグレイ", 5], ["ダブルアップル", 1],
  ]);
  const tied = buildFlavorCardData({ mix: { mint_fuwari: 6, mint: 6 }, flavors });
  assert.deepEqual(tied.rows.map(row => [row.brand, row.name, row.grams]), [
    ["AH", "ミント", 6], ["FW", "ミント", 6],
  ]);
  assert.equal(data.event, "SMOKE CROWN CUP");
  assert.equal(data.day, "12/5(土)");
  assert.equal(data.made, "はじめ");
  assert.equal(data.sign, undefined, "no signature on the card");
  assert.deepEqual(data.note, [], "no note or hashtag lines on the card");
  assert.equal(buildFlavorCardData().rows.length, 0);
  const unknown = buildFlavorCardData({ mix: { unknown: 1 } }).rows[0];
  assert.deepEqual({ ...unknown }, { brand: "", name: "unknown", grams: 1 });
});

test("day label, flavor split, card-only maker abbreviations, and gram formatting follow card rules", () => {
  assert.equal(flavorCardDay(new Date(2026, 0, 4)), "1/4(日)");
  assert.deepEqual({ ...splitFlavorName("レモン") }, { brand: "", name: "レモン" });
  assert.deepEqual({ ...splitFlavorName(" フワリ しろくまグミ ") }, { brand: "フワリ", name: "しろくまグミ" });
  for (const [full, abbr] of [
    ["アルファーヘブン", "AH"],
    ["ナイトサイド", "NS"],
    ["フォースフェクタ", "FF"],
    ["アフサール", "AS"],
    ["ドバジ", "DB"],
    ["フワリ", "FW"],
  ]) {
    assert.equal(FLAVOR_CARD_MAKER_ABBR[full], abbr);
    assert.equal(abbreviateFlavorMaker(full), abbr);
  }
  assert.equal(abbreviateFlavorMaker("未登録メーカー"), "未登録メーカー");
  assert.equal(formatFlavorRowLabel({ brand: "AH", name: "ダブルアップル" }), "AH ダブルアップル");
  assert.equal(formatFlavorRowLabel({ brand: "", name: "レモン" }), "レモン");
  assert.equal(formatFlavorCardGrams(6), "6g");
  assert.equal(formatFlavorCardGrams(9.5), "10g", "grams are rounded to whole numbers");
  assert.equal(formatFlavorCardGrams(2.5), "3g");
  assert.equal(flavorCardGameDay(1, 1), "DAY1(月)");
  assert.equal(flavorCardGameDay(6, 6), "DAY6(土)");
  assert.equal(flavorCardGameDay(7, 7), "DAY7(日)");
  assert.equal(buildFlavorCardData({ mix: {}, dayText: "DAY14(土)" }).day, "DAY14(土)");
  assert.equal(formatFlavorCardGrams(0), "");
  assert.equal(formatFlavorCardGrams(null), "");
});

test("only the white paper template exists and unknown ids fall back to it", () => {
  assert.equal(FLAVOR_CARD_TEMPLATES.length, 1);
  assert.equal(FLAVOR_CARD_TEMPLATES[0].id, "paper");
  assert.equal(new Set(FLAVOR_CARD_TEMPLATES.map(t => t.card)).size, FLAVOR_CARD_TEMPLATES.length);
  assert.equal(flavorCardTemplate("nope").id, FLAVOR_CARD_TEMPLATES[0].id);
});

test("handwriting jitter is stable and does not slant characters", () => {
  assert.deepEqual(handJitter("ミント", 3), handJitter("ミント", 3));
  assert.notDeepEqual(handJitter("ミント", 3), handJitter("レモン", 3));
  const strokes = handJitter("ダブルアップル", 7);
  assert.ok(new Set(strokes.map(j => j.pressure)).size > 1, "letters have a slight change in ink weight");
  for (const j of strokes) {
    assert.equal(j.rotate, 0, "no rotation slant");
    assert.ok(Math.abs(j.dy) <= 0.055);
    assert.ok(Math.abs(j.scale - 1) <= 0.02);
    assert.ok(Math.abs(j.dx) <= 0.02);
    assert.ok(j.pressure >= 0.78 && j.pressure <= 1.22);
  }
});

test("long names, grams, Tonari logo, and faint game logo fit inside the card without overlaps", () => {
  const long = "とても長いフレーバーの名前".repeat(4);
  const mix = Object.fromEntries(Array.from({ length: 9 }, (_, i) => [`f${i}`, 9 - i]));
  const many = Object.fromEntries(Array.from({ length: 9 }, (_, i) => [`f${i}`, { name: `アルファーヘブン ${long}${i}` }]));
  const data = buildFlavorCardData({ mix, flavors: many, event: long });
  const layout = layoutFlavorCard(data, measure);
  const { card, tonariLogo, gameLogo } = layout;
  for (const item of layout.texts) {
    const w = Math.min(measure(item.text, item.size), item.maxWidth);
    const left = item.align === "right" ? item.x - w : item.align === "center" ? item.x - w / 2 : item.x;
    assert.ok(measure(item.text, item.size) <= item.maxWidth || item.size === 12, `${item.text} fits`);
    assert.ok(left >= card.x && left + w <= card.x + card.w && item.y >= card.y && item.y + item.size <= card.y + card.h, `${item.text} inside`);
  }
  const rowLabels = layout.texts.filter(item => item.kind === "hand" && item.row);
  const gramItems = layout.texts.filter(item => item.kind === "grams");
  assert.equal(rowLabels.length, 6, "6 rows at most");
  assert.equal(rowLabels.at(-1).text, "ほか4種");
  assert.equal(gramItems.length, 5, "grams shown on each flavor row, not overflow summary");
  assert.equal(gramItems[0].text, "9g");
  assert.ok(gramItems.every(item => item.align === "right" && /^\d+(?:\.\d+)?g$/.test(item.text) && !item.text.includes("%")));
  for (let i = 0; i < gramItems.length; i++) {
    const label = rowLabels[i], grams = gramItems[i];
    const labelRight = label.x + Math.min(measure(label.text, label.size), label.maxWidth);
    const gramsLeft = grams.x - Math.min(measure(grams.text, grams.size), grams.maxWidth);
    assert.ok(labelRight < gramsLeft, `row ${i} label stays left of grams`);
  }
  for (const item of [...rowLabels, ...gramItems]) {
    const inRightColumn = item.x > card.x + 620;
    assert.ok(!inRightColumn || item.y + item.size <= tonariLogo.y, "right column rows stay above Tonari logo");
  }
  assert.ok(!layout.texts.some(item => item.kind === "sign"), "no signature text");
  const header = layout.texts.find(item => item.kind === "print");
  assert.equal(header.text, "MIXED FLAVOR", "printed header instead of the event name");
  assert.ok(gameLogo.x >= card.x && gameLogo.y + gameLogo.h <= card.y + card.h, "game logo watermark inside card");
  assert.ok(gameLogo.w * gameLogo.h < tonariLogo.w * tonariLogo.h * 0.25, "game logo is much smaller than Tonari logo");
  const ruleWidths = new Set(layout.rules.map(rule => rule.x2 - rule.x1));
  assert.equal(ruleWidths.size, 1, "left and right rules share one length");
  assert.equal(layout.fieldRules.length, 2, "date and maker have writing lines");
  assert.ok(layout.fieldRules.every(rule => rule.y1 < layout.rules[0].y1));
});

test("renderer paints table, card, cropped Tonari logo, faint game logo, grams, and level pen text per template", () => {
  const calls = [];
  const stack = [];
  const ctx = {
    fillStyle: "", strokeStyle: "", font: "", globalAlpha: 1, filter: "none",
    textAlign: "left", textBaseline: "top", lineWidth: 1, lineCap: "butt",
    measureText: text => ({ width: Array.from(text).length * 28 }),
    createLinearGradient() {
      const stops = [];
      return { stops, addColorStop: (offset, color) => stops.push([offset, color]) };
    },
    fillRect: () => calls.push(["fillRect", ctx.fillStyle]),
    fill: () => calls.push(["fill", ctx.fillStyle]),
    drawImage: (img, sx, sy, sw, sh, dx, dy, dw, dh) =>
      calls.push(["image", { img, sx, sy, sw, sh, dx, dy, dw, dh, alpha: ctx.globalAlpha, filter: ctx.filter }]),
    fillText: text => calls.push(["text", text, ctx.font, ctx.globalAlpha]),
    strokeText: () => calls.push(["strokeText", ctx.lineWidth]),
    stroke() {}, beginPath() {}, moveTo() {}, lineTo() {}, arcTo() {}, closePath() {}, bezierCurveTo() {},
    clip: () => calls.push(["clip"]),
    save() { stack.push({ fillStyle: ctx.fillStyle, strokeStyle: ctx.strokeStyle, font: ctx.font, globalAlpha: ctx.globalAlpha, filter: ctx.filter }); },
    restore() { Object.assign(ctx, stack.pop() || {}); },
    translate() {},
    rotate: angle => calls.push(["rotate", angle]),
    scale() {},
    transform: (...args) => calls.push(["transform", ...args]),
  };
  const canvas = { getContext: () => ctx };
  const data = buildFlavorCardData({ mix: { mint: 2.5, double_apple: 9.5 }, flavors, event: "SMOKE CROWN CUP", dayText: "DAY14(土)" });
  const tonariImg = { naturalWidth: 2172, naturalHeight: 724 };
  const gameImg = { naturalWidth: 800, naturalHeight: 300 };
  for (const template of FLAVOR_CARD_TEMPLATES) {
    calls.length = 0;
    stack.length = 0;
    ctx.globalAlpha = 1;
    ctx.filter = "none";
    assert.equal(renderFlavorCard(canvas, data, {
      template: template.id,
      tonariLogo: { image: tonariImg, frame: [812, 15, 551, 684] },
      gameLogo: gameImg,
    }), canvas);
    assert.equal(canvas.width, 1200);
    assert.equal(canvas.height, 760);
    assert.deepEqual(calls[0][1].stops, [[0, template.tableLight], [1, template.table]]);
    assert.ok(calls.some(call => call[0] === "fill" && call[1] === template.edge));
    const clip = calls.findIndex(call => call[0] === "clip");
    assert.ok(clip > 0);
    assert.deepEqual(calls[clip + 1][1].stops, [[0, template.paperLight], [0.56, template.card], [1, template.paperShade]]);
    assert.equal(calls.some(call => call[0] === "transform"), false, "no synthetic italic skew");
    assert.equal(calls.some(call => call[0] === "rotate" && call[1] !== 0), false, "no non-zero rotation");
    const inkWidths = calls.filter(call => call[0] === "strokeText").map(call => call[1]);
    assert.ok(new Set(inkWidths).size > 1 && inkWidths.every(width => width > 0 && width < 2));
    const images = calls.filter(call => call[0] === "image").map(call => call[1]);
    assert.equal(images.length, 2);
    const [tonariDraw, gameDraw] = images;
    assert.equal(tonariDraw.img, tonariImg);
    assert.deepEqual([tonariDraw.sx, tonariDraw.sy, tonariDraw.sw, tonariDraw.sh], [812, 15, 551, 684]);
    assert.equal(tonariDraw.alpha, 1);
    assert.equal(gameDraw.img, gameImg);
    assert.ok(gameDraw.alpha > 0 && gameDraw.alpha <= 0.35, "game logo drawn faintly");
    assert.ok(gameDraw.dw * gameDraw.dh < tonariDraw.dw * tonariDraw.dh * 0.3, "game logo drawn smaller than Tonari logo");
    assert.equal(calls.some(call => call[0] === "fill" && call[1] === "#f4ecdc"), false, "no plate under the Tonari logo");
    const textCalls = calls.filter(call => call[0] === "text");
    const joined = textCalls.map(call => call[1]).join("");
    for (const part of ["AH ダブルアップル", "10g", "AH ミント", "3g", "はじめ", "DAY:14(土)", "made:", "MIXED FLAVOR"]) {
      assert.ok(joined.includes(part), part);
    }
    assert.ok(!joined.includes("Hajime"), "no signature");
    assert.ok(!joined.includes("#水煙前線"), "no hashtag printed on the card");
    assert.ok(joined.indexOf("AH ダブルアップル") < joined.indexOf("AH ミント"), "heavier flavor appears above lighter flavor");
    assert.ok(!joined.includes("アルファーヘブン"), "full maker name is abbreviated on card");
    assert.ok(!joined.includes("%"), "no percentage display");
  }
  calls.length = 0;
  stack.length = 0;
  ctx.globalAlpha = 1;
  renderFlavorCard(canvas, data);
  assert.ok(!calls.some(call => call[0] === "image"));
  assert.ok(calls.some(call => call[0] === "text" && call[1] === "tonari"));
  assert.ok(calls.some(call => call[0] === "text" && call[1] === "水煙前線 -EN:CODE-" && call[3] <= 0.35));
  assert.throws(() => renderFlavorCard({ getContext: () => null }, data));
});
