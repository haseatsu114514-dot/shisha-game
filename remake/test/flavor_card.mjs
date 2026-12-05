// 大会の一台のフレーバーカード（craft/flavor-card.js）のデータ・配置・描画（#4793）。
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import vm from "node:vm";
import { test } from "node:test";

const source = await readFile(new URL("../js/craft/flavor-card.js", import.meta.url), "utf8");
const module = new vm.SourceTextModule(source);
await module.link(() => { throw new Error("Unexpected dependency"); });
await module.evaluate();
const { FLAVOR_CARD_TEMPLATES, buildFlavorCardData, layoutFlavorCard, renderFlavorCard, flavorCardDay,
  splitFlavorName, handJitter, flavorCardTemplate } = module.namespace;

const flavors = { double_apple: { name: "アルファーヘブン ダブルアップル" }, mint: { name: "アルファーヘブン ミント" },
  dark: { name: "アルファーヘブン ダーク アールグレイ" }, plain: { name: "レモン" } };
const measure = (text, size) => Array.from(text).length * size;

test("card keeps only the recorded positive mix, heaviest first, with maker split off", () => {
  const input = { mix: { mint: 2.5, double_apple: 9.5, dark: 3, empty: 0, bad: NaN, negative: -1 }, flavors,
    event: "SMOKE CROWN CUP", date: new Date(2026, 11, 5) };
  const before = structuredClone(input);
  const data = buildFlavorCardData(input);
  assert.deepEqual(input, before);
  assert.deepEqual(data.rows.map(row => [row.brand, row.name, row.grams]), [
    ["アルファーヘブン", "ダブルアップル", "9.5g"], ["アルファーヘブン", "ダーク アールグレイ", "3g"], ["アルファーヘブン", "ミント", "2.5g"]]);
  assert.equal(data.event, "SMOKE CROWN CUP");
  assert.equal(data.day, "12/5(土)");
  assert.equal(data.made, "はじめ");
  assert.equal(data.sign, "Hajime");
  assert.ok(data.note.includes("#水煙前線"));
  assert.equal(buildFlavorCardData().rows.length, 0);
  assert.deepEqual({ ...buildFlavorCardData({ mix: { unknown: 1 } }).rows[0] }, { brand: "", name: "unknown", grams: "1g" });
});

test("day label and flavor name split follow the paper card", () => {
  assert.equal(flavorCardDay(new Date(2026, 0, 4)), "1/4(日)");
  assert.deepEqual({ ...splitFlavorName("レモン") }, { brand: "", name: "レモン" });
  assert.deepEqual({ ...splitFlavorName(" フワリ しろくまグミ ") }, { brand: "フワリ", name: "しろくまグミ" });
});

test("three templates exist and unknown ids fall back to the first", () => {
  assert.ok(FLAVOR_CARD_TEMPLATES.length >= 2 && FLAVOR_CARD_TEMPLATES.length <= 3);
  assert.equal(new Set(FLAVOR_CARD_TEMPLATES.map(t => t.card)).size, FLAVOR_CARD_TEMPLATES.length);
  assert.equal(flavorCardTemplate("nope").id, FLAVOR_CARD_TEMPLATES[0].id);
});

test("handwriting jitter is stable for the same text", () => {
  assert.deepEqual(handJitter("ミント", 3), handJitter("ミント", 3));
  assert.notDeepEqual(handJitter("ミント", 3), handJitter("レモン", 3));
  for (const j of handJitter("ダブルアップル", 7)) assert.ok(Math.abs(j.rotate) <= 0.15 && Math.abs(j.dy) <= 0.08);
});

test("long names and many flavors fit inside the card without overlapping rows, sign or logo", () => {
  const long = "とても長いフレーバーの名前".repeat(4);
  const mix = Object.fromEntries(Array.from({ length: 9 }, (_, i) => [`f${i}`, 9 - i]));
  const many = Object.fromEntries(Array.from({ length: 9 }, (_, i) => [`f${i}`, { name: `メーカー ${long}${i}` }]));
  const data = buildFlavorCardData({ mix, flavors: many, event: long });
  const layout = layoutFlavorCard(data, measure);
  const { card, logo } = layout;
  for (const item of layout.texts) {
    const w = Math.min(measure(item.text, item.size), item.maxWidth);
    const left = item.align === "right" ? item.x - w : item.align === "center" ? item.x - w / 2 : item.x;
    assert.ok(measure(item.text, item.size) <= item.maxWidth || item.size === 12, `${item.text} fits`);
    if (item.kind === "sign") continue; // サインは傾けて書く。下の個別の検査で見る。
    assert.ok(left >= card.x && left + w <= card.x + card.w && item.y >= card.y && item.y + item.size <= card.y + card.h, `${item.text} inside`);
  }
  const names = layout.texts.filter(item => item.kind === "hand" && item.align !== "right" && item.y > card.y + 150);
  assert.equal(names.length, 6, "6 rows at most");
  assert.equal(names.at(-1).text, "ほか4種");
  for (const item of names) {
    const inRightColumn = item.x > card.x + 640;
    assert.ok(!inRightColumn || item.y + item.size <= logo.y, "right column rows stay above the logo");
  }
  const sign = layout.texts.find(item => item.kind === "sign");
  assert.ok(sign && sign.x + sign.maxWidth <= logo.x && sign.y > card.y + 550, "sign sits under the rows, left of the logo");
});

test("renderer paints table, card, logo or title fallback and every text, per template", () => {
  const calls = [];
  const ctx = { measureText: text => ({ width: Array.from(text).length * 28 }),
    fillRect: () => calls.push(["table", ctx.fillStyle]), fill: () => calls.push(["fill", ctx.fillStyle]),
    drawImage: () => calls.push(["logo"]), fillText: text => calls.push(["text", text]), strokeText: () => {},
    stroke() {}, beginPath() {}, moveTo() {}, lineTo() {}, arcTo() {}, closePath() {}, bezierCurveTo() {},
    save() {}, restore() {}, translate() {}, rotate() {}, scale() {}, transform() {} };
  const canvas = { getContext: () => ctx };
  const data = buildFlavorCardData({ mix: { mint: 2 }, flavors, event: "SMOKE CROWN CUP" });
  for (const template of FLAVOR_CARD_TEMPLATES) {
    calls.length = 0;
    assert.equal(renderFlavorCard(canvas, data, { template: template.id, logo: { naturalWidth: 800, naturalHeight: 300 } }), canvas);
    assert.equal(canvas.width, 1200);
    assert.equal(canvas.height, 760);
    assert.deepEqual(calls[0], ["table", template.table]);
    assert.ok(calls.some(call => call[0] === "fill" && call[1] === template.card));
    assert.ok(calls.some(call => call[0] === "logo"));
    const text = calls.filter(call => call[0] === "text").map(call => call[1]).join("");
    for (const part of ["ミント", "2g", "はじめ", "Hajime", "DAY:", "made:", "#水煙前線"]) assert.ok(text.includes(part), part);
  }
  calls.length = 0;
  renderFlavorCard(canvas, data);
  assert.ok(!calls.some(call => call[0] === "logo"));
  assert.ok(calls.some(call => call[0] === "text" && call[1] === "水煙前線 -EN:CODE-"));
  assert.throws(() => renderFlavorCard({ getContext: () => null }, data));
});
