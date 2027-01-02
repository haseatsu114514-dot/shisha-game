// 旧5能力（技術・センス・根性・魅力・洞察）の廃止（2027-01-02）: 現行台詞・データ・表示・現行仕様書に
// 旧能力の上昇・配分・報酬が戻らないことを確かめる。互換実装（旧セーブ・VS・旧モード検査）は対象外。
// node remake/test/old_status_removed.mjs
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";

const root = new URL("../../", import.meta.url);
const read = path => readFileSync(new URL(path, root), "utf8");
const OLD_JA = ["技術", "センス", "根性", "魅力", "洞察"];
const OLD_KEYS = ["technique", "sense", "guts", "charm", "insight"];

// 台詞: 旧能力の上昇文と報酬メタデータが無い
for (const name of readdirSync(new URL("data/dialogue/", root))) {
  if (!name.endsWith(".json")) continue;
  const data = JSON.parse(read(`data/dialogue/${name}`));
  const walk = o => {
    if (Array.isArray(o)) return o.forEach(walk);
    if (!o || typeof o !== "object") return;
    for (const [k, v] of Object.entries(o)) {
      if (k === "text" && typeof v === "string" && v.startsWith("……")) {
        for (const ja of OLD_JA) assert(!v.includes(`【${ja}】`), `${name}: ${v}`);
      }
      if (["stats", "add_stat", "growth_stats"].includes(k) && v && typeof v === "object") {
        for (const key of OLD_KEYS) assert(!(key in v), `${name}: ${k}.${key}`);
      }
      walk(v);
    }
  };
  walk(data);
}

// characters.json: 旧配分が無く、成長の弧（growth_arc）は残る
const chars = JSON.parse(read("data/characters.json"));
for (const c of chars) assert(!("growth_stats" in c), c.id);
assert(chars.some(c => c.growth_arc), "growth_arc kept");

// 表示文言: 既知の誤表示が無い
for (const path of ["remake/js/daily/tonari.js", "remake/js/daily/floor-shift.js",
  "remake/js/core/rokuro.js", "remake/js/craft/temperature-model.js", "remake/js/craft/steam.js"]) {
  const src = read(path);
  assert(!src.includes("指名ボーナス（魅力）"), path);
  assert(!src.includes("洞察★"), path);
}

// 現行仕様書: 旧配分表・旧成長定義が無い
for (const path of ["docs/master_spec.md", "docs/gameplay_agent_reference.md"]) {
  const src = read(path);
  assert(!src.includes("キャラ別 主要ステータス"), path);
  assert(!src.includes("ステータス（5種類のみ）"), path);
}

console.log("old_status_removed: OK");
