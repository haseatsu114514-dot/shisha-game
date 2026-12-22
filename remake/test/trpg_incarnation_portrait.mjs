import { test } from "node:test";
import { readFile } from "node:fs/promises";
import { incarnationStyle } from "../js/trpg/incarnation-portrait.js";
import { assertOneHead } from "./lib/trpg_heads.mjs";

const frames = JSON.parse(await readFile(new URL("../img/ui/trpg/costumes/frames.json", import.meta.url), "utf8"));

// 札は 138×160 前後。4枚が並ぶので、外套・小道具・帽子・結んだ髪があっても、頭の大きさと位置は動かない。
test("cloaks, props, hats and ponytails never move or resize the heads on the incarnation cards", () => {
  assertOneHead(frames, incarnationStyle, 1.16);
});
