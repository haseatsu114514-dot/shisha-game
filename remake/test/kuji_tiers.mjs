// KJ02: 章が進むと高いくじが並び、景品は主に台と機材。データの約束・章の出し分け・持っている機材の扱いを確かめる。
// KJ11（2026-11-11）: くじは店ごとに1種類。章が進むと新しい街の店に上位のくじがあり、第5章の本店は限定台くじに入れ替わる。
// node remake/test/kuji_tiers.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import { equipmentFinish, mountedEquipmentArt } from "../js/craft/equipment-style.js";
import { TOOL_SKINS, MOUTHPIECES, BOND_MOUTHPIECES, HANDLE_SKINS, BOND_MOUTHPIECE_BY_ID, ownsSkin, nextToolSkin, claimSkin, equipSkin, equippedSkin, ownsHandleSkin, claimHandleSkin, equipHandleSkin, equippedHandleSkin, ownsAnySkin, claimAnySkin } from "../js/core/tool-skins.js";
import { COAL_BOX_PIECES, addCoalBoxes, addCoalPieces, isCoal } from "../js/core/coal-stock.js";

const read = file => JSON.parse(readFileSync(new URL(file, import.meta.url), "utf8"));
const kuji = read("../../data/kuji.json");
const flavors = Object.fromEntries(read("../../data/flavors.json").flavors.map(f => [f.id, f]));
const equipment = Object.fromEntries(read("../../data/equipment.json").equipment.map(e => [e.id, e]));
const GEAR_TYPES = ["bowl", "hms", "charcoal"];

// 1. 値段・並ぶ章・置いてある店（本店500円は第1章から、柚ヶ谷1,000円は第2章／東京3,000円は第3章／ドバイ5,000円は第4章／第5章の本店は20,000円の限定台くじ KJ05・KJ11）。
// 値段は 2026-11-11 に1ランクずつ下げた（KJ15）。くじのIDは箱を作った時の値段の名残で、セーブの箱の名前なので変えない。
const TIERS = { g1000: [500, 1, "home"], g3000: [1000, 2, "widehanga"], g5000: [3000, 3, "tokyo"], g10000: [5000, 4, "dubai"], g20000: [20000, 5, "home"] };
assert.deepEqual(Object.keys(kuji.grades), Object.keys(TIERS), "くじは5種類（旧500円の箱は廃止）");
for (const [id, [price, chapter, shop]] of Object.entries(TIERS)) {
  const g = kuji.grades[id];
  assert(g, `${id} がある`);
  assert.equal(g.price, price, `${id} の値段`);
  assert.equal(g.chapterMin, chapter, `${id} が並ぶ章`);
  assert.equal(g.shop, shop, `${id} を置く店`);
  assert(g.label.includes(`1回${price.toLocaleString("ja-JP")}円`), `${id} の名前に1回の値段: ${g.label}`);
}

// 1b. 抽選器の見た目（GCH16・2026-11-11 オーナー「くじのランクによってガラガラの見た目を変えたり豪華に」）: 上の店のくじほど豪華。
// 見た目の名前は演出（motions/kuji-art.js の KUJI_LOOKS）にある。色替えした絵が実際に出ることは、画像のある
// ブラウザの検査（test/browser/kuji_gacha.mjs の machine-look-per-kuji）が見る（この検査は画像を取得しない環境でも動く）
{
  const { KUJI_LOOKS } = await import("../js/motions/kuji-art.js");
  const MACHINES = { g1000: "walnut", g3000: "steel", g5000: "brass", g10000: "marble", g20000: "lacquer" };
  Object.entries(MACHINES).forEach(([id, look], rung) => {
    assert.equal(kuji.grades[id].machine, look, `${id} の抽選器の見た目`);
    assert.equal(KUJI_LOOKS[look]?.lux, rung, `${look} の豪華さは ${rung}（上の店ほど豪華）`);
  });
  for (const g of Object.values(kuji.legacyGrades)) assert.equal(g.machine, undefined, "旧箱には見た目を持たせない（引き途中の旧箱は本店の抽選器で引く）");
}

// 1c. v12以前の箱のA賞特典はくじごとに2色。従来の色を先に解放し、どちらの道具にも使える。
{
  const previous = { g1000: "lilac", g3000: "mint", g5000: "azure", g10000: "gold", g20000: "ruby" };
  for (const [id, first] of Object.entries(previous)) {
    const g = kuji.grades[id];
    assert.equal(g.firstASkin, undefined);
    assert.equal(g.aSkins.length, 2, `${id}: A賞で2色を解放`);
    assert.equal(g.aSkins[0], first, `${id}: 最初の1色を維持`);
    const old = { flags: { _kuji_tool_skins: { unlocked: { [first]: true }, hose: first, tongs: null } } };
    assert.deepEqual(nextToolSkin(old, g), TOOL_SKINS[g.aSkins[1]], "旧セーブは2色目から");
    assert.equal(ownsSkin(old, g.aSkins[1]), false, "次の色を見ても入手はしない");
  }
  const legacy = Object.values(kuji.grades).flatMap(g => g.aSkins);
  assert.equal(new Set(legacy).size, 10, "旧箱のくじ5種で異なる10色");
  const colors = Object.values(kuji.grades).flatMap(g => g.prizes.filter(p => p.rank === "A" && p.type === "skin").map(p => p.skinId));
  assert(legacy.every(id => colors.includes(id)), "旧箱の10色は今もセットで手に入る");
  assert.deepEqual([...colors].sort(), Object.keys(TOOL_SKINS).filter(id => !TOOL_SKINS[id].tool).sort(), "共通色は全色がA賞で手に入る");
  assert.equal(new Set(colors.map(id => TOOL_SKINS[id].base)).size, 20, "20種の地色が異なる");
  const save = { flags: {} };
  for (const id of colors) {
    const skin = TOOL_SKINS[id];
    assert.equal(skin.id, id);
    assert(skin.name.trim());
    const palette = [skin.light, skin.base, skin.dark];
    assert(palette.every(value => typeof value === "string" && value.trim()));
    assert.equal(new Set(palette).size, 3, `${id}: 明部・地色・影の3色`);
    assert.equal(ownsSkin(save, id), false);
    for (const tool of ["hose", "tongs"]) {
      assert.equal(equipSkin(save, tool, id), false, "未入手の色は選べない");
      assert.equal(equippedSkin(save, tool), null);
    }
    assert.deepEqual(claimSkin(save, id), skin);
    assert.equal(claimSkin(save, id), null, "再入手しない");
    assert.equal(ownsSkin(save, id), true);
    for (const tool of ["hose", "tongs"]) {
      assert.equal(equippedSkin(save, tool), null, "入手時は標準色のまま");
      assert.equal(equipSkin(save, tool, id), true);
      assert.deepEqual(equippedSkin(save, tool), skin);
    }
    assert.equal(equipSkin(save, "hose", null), true);
    assert.equal(equippedSkin(save, "hose"), null);
    assert.deepEqual(equippedSkin(save, "tongs"), skin, "ホースを戻してもトングは変わらない");
    assert.equal(equipSkin(save, "tongs", null), true);
  }
  assert.equal(claimSkin(save, "missing"), null);
  assert.equal(equipSkin(save, "hose", "missing"), false);
  assert.equal(equipSkin(save, "bowl", colors[0]), false);
}

// A賞セットとC賞単品を合わせてマウスピース全20種。旧セーブの所持色と混同しない。
{
  const tips = Object.values(kuji.grades).flatMap(g => {
    assert.equal(g.bMouthpieces, undefined, "B賞の付属マウスピースは廃止");
    return g.prizes.filter(p => p.type === "skin").map(p => p.mouthpieceId ?? p.skinId).filter(id => Object.hasOwn(MOUTHPIECES, id));
  });
  assert.equal(new Set(tips).size, 20);
  // 玄晶（gensho）はラストワン限定なので、通常の20種には入らない。
  assert.deepEqual([...tips].sort(), Object.keys(MOUTHPIECES).filter(id => id !== "gensho").sort());
  const old = { flags: { _kuji_tool_skins: { unlocked: { mint: true }, hose: "mint", tongs: null } } };
  assert.equal(equippedSkin(old, "mouthpiece"), null);
  assert.equal(equipSkin(old, "mouthpiece", "mint"), false);
  for (const id of tips) {
    assert.equal(equipSkin(old, "mouthpiece", id), false);
    assert.equal(claimSkin(old, id), MOUTHPIECES[id]);
    assert.equal(claimSkin(old, id), null, "同じマウスピースは再入手しない");
    assert.equal(equipSkin(old, "hose", id), false);
    assert.equal(equipSkin(old, "tongs", id), false);
    assert.equal(equipSkin(old, "mouthpiece", id), true);
    assert.equal(equippedSkin(old, "mouthpiece"), MOUTHPIECES[id]);
    assert.equal(equipSkin(old, "mouthpiece", null), true);
    assert.equal(equippedSkin(old, "mouthpiece"), null);
    assert.equal(equippedSkin(old, "hose").id, "mint");
  }
}

// 1d. 黒宵シリーズはラストワン賞。第5章の限定台くじは紅玉ストレートを残す。
{
  const LAST_SKINS = { g1000: "kokugen", g3000: "koei", g5000: "yoikan", g10000: "gensho" };
  for (const [id, skinId] of Object.entries(LAST_SKINS)) {
    const lo = kuji.grades[id].lastOne;
    assert.equal(lo.type, "skin", `${id}: ラストワンはスキン`);
    assert.equal(lo.count, 1, `${id}: ラストワンのスキンは1つ`);
    assert.equal(lo.skinId, skinId, `${id}: ラストワンのスキン`);
    assert.equal(lo.sell, { g1000: 3000, g3000: 3000, g5000: 5200, g10000: 7000 }[id], `${id}: 代替金は旧ラストワンの売値と同額`);
  }
  assert.equal(kuji.grades.g20000.lastOne.equipId, "ruby_straight", "限定台くじの紅玉ストレート");
  // 黒宵の道具専用色は、その道具にしか着けられない。通常のA賞・C賞からは出ない。
  const save = { flags: {} };
  assert.equal(claimAnySkin(save, "kokugen"), TOOL_SKINS.kokugen);
  assert.equal(equipSkin(save, "tongs", "kokugen"), true);
  assert.equal(equipSkin(save, "hose", "kokugen"), false, "黒弦はホースに着けられない");
  assert.equal(claimAnySkin(save, "koei"), TOOL_SKINS.koei);
  assert.equal(equipSkin(save, "hose", "koei"), true);
  assert.equal(equipSkin(save, "tongs", "koei"), false, "鋼影はトングに着けられない");
  assert(!Object.values(kuji.grades).some(g => g.aSkins.includes("kokugen") || g.aSkins.includes("koei")), "専用色はA賞に出ない");
  assert.equal(claimAnySkin(save, "gensho"), MOUTHPIECES.gensho);
  assert.equal(equipSkin(save, "mouthpiece", "gensho"), true);
  // ハンドルは独立した保存領域。標準（null）にはいつでも戻せる。
  const hand = { flags: {} };
  assert.equal(ownsHandleSkin(hand, "yoikan"), false);
  assert.equal(equipHandleSkin(hand, "yoikan"), false, "未入手のハンドルは選べない");
  assert.equal(claimAnySkin(hand, "yoikan"), HANDLE_SKINS.yoikan);
  assert.equal(claimAnySkin(hand, "yoikan"), null, "再入手しない");
  assert.equal(ownsAnySkin(hand, "yoikan"), true);
  assert.equal(hand.flags._kuji_tool_skins, undefined, "ハンドルは道具スキンの領域に触らない");
  assert.equal(equipHandleSkin(hand, "yoikan"), true);
  assert.deepEqual(equippedHandleSkin(hand), HANDLE_SKINS.yoikan);
  assert.equal(equipHandleSkin(hand, null), true);
  assert.equal(equippedHandleSkin(hand), null);
}

// A賞のセットとC賞の単品で入手できるスキンは、店や賞をまたいでも各1玉。
// A賞は各店4組。マウスピースの指定がないセットはホースとトングの2点。
const sets = {
  g1000: { lilac: "mirage", peach: "soda", cream_soda: undefined, roasted_tea: undefined },
  g3000: { mint: "lagoon", orange: "citron", gentian: undefined, sencha: undefined },
  g5000: { azure: "seigaiha", lime: "torque", neon: undefined, asagi: undefined },
  g10000: { cyan: "peacock", gold: "maple", celadon: "bamboo", lapis: undefined },
  g20000: { ruby: "regalia", aurora: "spectrum", amber: "eclipse", petal: "papillon" },
};
const singleTips = {
  g1000: ["taffy"], g3000: ["knurl", "turbine"], g5000: ["cryo"],
  g10000: ["kintsugi", "raden", "snowbloom"], g20000: [],
};
const singleTools = {
  g1000: ["rosewood", "brass", "iceblue"], g3000: ["moss", "copper"], g5000: ["indigo", "titanium", "orchid"],
  g10000: ["terracotta", "moonstone"], g20000: [],
};
const reservedSkins = new Set([
  ...Object.values(kuji.grades).map(g => g.lastOne.skinId).filter(Boolean), "shitsuya",
  ...Object.values(BOND_MOUTHPIECES).flat().map(tip => tip.id),
]);
const skinSources = new Map();
for (const [id, g] of Object.entries(kuji.grades)) {
  assert.equal(g.aSkinSets, undefined, `${id}: セットは独立した景品`);
  const skins = g.prizes.filter(p => p.type === "skin");
  const pairs = skins.filter(p => p.rank === "A").map(p => [p.skinId, p.mouthpieceId]);
  assert.deepEqual(pairs, Object.entries(sets[id]), `${id}: セットの色とマウスピース`);
  const singles = skins.filter(p => p.rank === "C").map(p => p.skinId);
  assert.deepEqual(singles.filter(key => Object.hasOwn(MOUTHPIECES, key)).sort(), [...singleTips[id]].sort(), `${id}: マウスピース単品`);
  assert.deepEqual(singles.filter(key => TOOL_SKINS[key]?.tool).sort(), [...singleTools[id]].sort(), `${id}: 道具専用の単品`);
  for (const p of skins) {
    const where = `${id}「${p.name}」`;
    assert.equal(p.count, 1, `${where}: スキンは各1口`);
    for (const key of p.mouthpieceId ? [p.skinId, p.mouthpieceId] : [p.skinId]) {
      assert(!reservedSkins.has(key), `${where}: ラストワン・交流の贈り物は対象外`);
      assert.equal((TOOL_SKINS[key] || MOUTHPIECES[key])?.id, key, `${where}: 保存するスキンID`);
      assert(!skinSources.has(key), `${where}: ${key} が ${skinSources.get(key)} と重複`);
      skinSources.set(key, where);
    }
    if (p.rank === "A") {
      const tip = p.mouthpieceId;
      assert(Object.hasOwn(TOOL_SKINS, p.skinId) && !TOOL_SKINS[p.skinId].tool, `${where}: A賞は共通色`);
      const variant = { soda: "ソーダ", torque: "と黄蜂", maple: "紅葉" }[tip] || "";
      assert.equal(p.name, TOOL_SKINS[p.skinId].name + variant + "セット");
      if (tip !== undefined) {
        assert(Object.hasOwn(MOUTHPIECES, tip), `${where}: マウスピースがある`);
        assert(p.desc.includes(MOUTHPIECES[tip].name), `${where}: 付属するマウスピース名`);
      } else {
        assert(p.desc.includes("ホース") && p.desc.includes("トング") && !p.desc.includes("マウスピース"), `${where}: 2点セット`);
      }
    } else {
      assert.equal(p.rank, "C", `${where}: 単品はC賞`);
      assert.equal(p.mouthpieceId, undefined, `${where}: 単品にマウスピースを付けない`);
      const skin = TOOL_SKINS[p.skinId];
      if (!skin) {
        assert.equal(p.name, MOUTHPIECES[p.skinId].name);
        continue;
      }
      assert(["hose", "tongs"].includes(skin.tool), `${where}: 道具専用色`);
      assert.equal(p.name, (skin.tool === "hose" ? "ホース" : "トング") + "・" + skin.name);
      const player = { flags: {} };
      assert.equal(claimSkin(player, p.skinId), skin);
      assert.equal(claimSkin(player, p.skinId), null, `${where}: 専用色を再入手しない`);
      for (const tool of ["hose", "tongs"]) assert.equal(equipSkin(player, tool, p.skinId), skin.tool === tool, where);
    }
  }
}
assert.equal(skinSources.size, 20 + 13 + 7 + 10, "A賞20組とC賞17点は全て異なる");
const toolColors = [...skinSources.keys()].filter(key => TOOL_SKINS[key]).map(key => TOOL_SKINS[key].base);
assert.equal(new Set(toolColors).size, 30, "A賞の共通色とC賞の専用色で地色を重複させない");

// 2. 景品の参照先が実在し、種類が合い、その章より先の品を出さない。
for (const section of ["grades", "legacyGrades"]) {
  for (const [id, g] of Object.entries(kuji[section])) {
    const chapter = g.chapterMin || 1;
    const all = [...g.prizes, ...(g.extraB || []), ...(g.lastOne ? [g.lastOne] : [])];
    const gearIds = [];
    for (const p of all) {
      const where = `${section}.${id}「${p.name}」`;
      assert.equal(p.firstASkin, undefined, `${where}: 旧特典の指定がない`);
      assert.equal(p.aSkin, undefined, `${where}: A賞の特典色は景品に固定しない`);
      assert.equal(p.aSkinSet, undefined, `${where}: A賞に追加セットを付けない`);
      assert.equal(p.bMouthpiece, undefined, `${where}: B賞にマウスピースを付けない`);
      // consumable（演出だけの品）は旧箱の引き切りにだけ残る。
      assert(["goods", "flavor", "stand", "equip", "skin", "coal", ...(section === "legacyGrades" ? ["consumable"] : [])].includes(p.type), `${where}: 種類 ${p.type}`);
      if (p.type === "coal") {
        const e = equipment[p.coalId];
        assert(section === "grades" && p.rank === "C" && g.prizes.includes(p), `${where}: 小分けの炭は通常箱のC賞のみ`);
        assert(e?.type === "charcoal" && e.unsellable && e.chapter_min <= chapter, where);
        assert(Number.isInteger(p.pieces) && p.pieces > 0 && p.pieces < COAL_BOX_PIECES[p.coalId], where);
        assert.equal(p.sell, 0, where);
        assert.equal(p.name, `${e.name}（${p.pieces}個）`, where);
        for (const key of ["flavorId", "flavors", "grams", "equipId", "boxes"]) assert.equal(p[key], undefined, where);
      } else {
        assert.equal(p.coalId, undefined, where);
        assert.equal(p.pieces, undefined, where);
      }
      if (p.type === "skin" && ["A", "C"].includes(p.rank)) {
        assert(section === "grades" && g.prizes.includes(p), `${where}: 通常箱のA賞・C賞のみ`);
        assert.equal(p.sell, 0, `${where}: スキンは換金しない`);
        assert(Number.isInteger(p.dupeCoal) && p.dupeCoal > 0, `${where}: 重複時のフラット炭の個数`);
        for (const key of ["flavorId", "flavors", "grams", "equipId", "boxes"]) assert.equal(p[key], undefined, where);
      } else {
        assert.equal(p.dupeCoal, undefined, where);
        assert.equal(p.mouthpieceId, undefined, where);
        if (p.type === "skin") {
          assert.equal(p, g.lastOne, `${where}: 代替金があるスキンはラストワンのみ`);
          assert(TOOL_SKINS[p.skinId] || MOUTHPIECES[p.skinId] || HANDLE_SKINS[p.skinId], `${where}: スキン ${p.skinId} がカタログにある`);
          assert(p.sell > 0, `${where}: スキンの代替金（sell）がある`);
        } else assert.equal(p.skinId, undefined, where);
      }
      assert(Number.isInteger(p.count) && p.count > 0, `${where}: 枚数`);
      if (p.equipId) {
        const e = equipment[p.equipId];
        assert(e, `${where}: ${p.equipId} が equipment.json にある`);
        assert(!e.deprecated, `${where}: 廃止品を出さない`);
        assert((e.chapter_min || 1) <= chapter, `${where}: 第${e.chapter_min}章の品を第${chapter}章のくじに入れない`);
        assert.equal(p.type, e.type === "homeware" ? "stand" : "equip", `${where}: 台は stand、ハガル・HMD・炭は equip`);
        assert(e.type === "homeware" || GEAR_TYPES.includes(e.type), `${where}: 台か制作の機材`);
        if (e.type === "charcoal") {
          // 炭は消耗品（COAL01・COAL06）: 何度当たっても箱が在庫に加わるので、1箱に何本入れてもよい。お金にはならない
          assert(e.unsellable, `${where}: 炭は売れない消耗品`);
          assert(Number.isInteger(p.boxes) && p.boxes > 0, `${where}: 炭は箱の数（boxes）`);
          assert.equal(p.name, `${e.name}（${p.boxes}箱）`, `${where}: 景品名は品の名前と箱の数`);
          assert.equal(p.sell, 0, `${where}: 炭はお金にならない`);
          assert(!p.name.startsWith("ラストワン賞"), `${where}: ラストワン賞にしない`);
          continue;
        }
        assert.equal(p.name.replace(/^ラストワン賞・/, ""), e.name, `${where}: 景品名は品の名前と同じ`);
        assert.equal(p.count, 1, `${where}: 機材は1箱に1つ`);
        // 中古評価: 売れる品は店の買い取り額と同じ。売れない台は景品評価（重複時に半額を渡す）を持つ。
        if (!e.unsellable) assert.equal(p.sell, e.sell_price, `${where}: 中古評価＝買い取り額`);
        else assert(p.sell > 0, `${where}: 売れない台にも景品評価`);
        gearIds.push(p.equipId);
      }
      if (p.type === "flavor") {
        const leaves = p.flavorId ? [{ id: p.flavorId, grams: p.grams ?? 50 }] : p.flavors || [];
        if (section === "grades") assert(leaves.length, `${where}: 葉の景品は実在庫に入る`);
        for (const leaf of leaves) {
          const f = flavors[leaf.id];
          assert(f, `${where}: ${leaf.id} が flavors.json にある`);
          assert((f.chapter_min || 1) <= chapter, `${where}: ${leaf.id} は第${f.chapter_min}章の葉`);
          assert.equal(f.leaf || "blond", "blond", `${where}: 家シーシャ・ミックスで使えるブロンドリーフ`);
          assert(f.price > 0, `${where}: 店で値段のある葉（試作品を配らない）`);
          assert(leaf.grams > 0, `${where}: g`);
        }
      }
    }
    if (section === "grades") assert.equal(new Set(gearIds).size, gearIds.length, `${id}: 同じ機材を1箱に2つ入れない（必ず重複する）`);
  }
}

// 3. 上位くじは台と機材が主役。S賞は台で、上の段ほど家シーシャで伸びる台。A賞は台・機材またはスキンセット。
// 第5章の限定台くじ（KJ05）のS賞はくじ限定の台3種で、伸びは店で一番伸びる台と同じ（くじだけ強い台を作らない）。
const upper = Object.entries(kuji.grades).filter(([, g]) => g.price >= 1000).sort((a, b) => a[1].price - b[1].price);
assert.deepEqual(upper.map(([id]) => id), ["g3000", "g5000", "g10000", "g20000"]);
const topShopXp = Math.max(...Object.values(equipment).filter(e => e.type === "homeware" && !e.not_for_sale).map(e => e.home_xp || 0));
let lastXp = 0;
for (const [id, g] of upper) {
  const tops = g.prizes.filter(p => p.rank === "S");
  for (const s of tops) assert.equal(equipment[s.equipId]?.type, "homeware", `${id}: S賞は台`);
  if (g.limited) {
    assert.equal(tops.length, 3, `${id}: 限定台くじのS賞は3種`);
    for (const s of tops) assert.equal(equipment[s.equipId].home_xp, topShopXp, `${id}「${s.name}」: 店で一番伸びる台と同じ伸び`);
  } else {
    assert.equal(tops.length, 1, `${id}: S賞は1種`);
    const xp = equipment[tops[0].equipId].home_xp;
    assert(xp > lastXp, `${id}: S賞の台は下の段より伸びる（${xp}）`);
    lastXp = xp;
  }
  for (const p of g.prizes.filter(p => p.rank === "A")) {
    assert(p.equipId || (p.type === "skin" && Object.hasOwn(sets[id], p.skinId)), `${id}「${p.name}」: A賞は台・機材かセット`);
  }
  // ラストワンは黒宵スキン化（g20000 の台だけ従来の機材のまま）。
  if (g.lastOne.type === "skin") assert(g.lastOne.skinId, `${id}: ラストワン賞はスキン`);
  else assert(g.lastOne.equipId, `${id}: ラストワン賞も台か機材`);
  assert(g.prizes.filter(p => p.equipId).length >= 4, `${id}: 台・機材が4種以上`);
}
assert.equal(lastXp, topShopXp, "店の台を出すくじのいちばん上のS賞は、店で一番伸びる台");
assert.equal(Math.max(...Object.values(equipment).filter(e => e.type === "homeware").map(e => e.home_xp || 0)), topShopXp, "くじ・非売品の台も店の一番の台より伸びない");

// 4. 実際の kuji.js の出し分け: くじは店ごとに1種類で、その街へ行ける章から並ぶ（KJ11）。
const source = readFileSync(new URL("../js/daily/kuji.js", import.meta.url), "utf8");
const gradesSource = source.match(/^const grades = \(shop = "home"\) => [\s\S]*?;\n/m)?.[0];
assert(gradesSource, "kuji.js の grades() が見つかる");
const visible = (chapter, shop) => {
  const ctx = { DB: { kuji }, state: { chapter }, shop };
  vm.runInNewContext(`${gradesSource}; result = (shop === undefined ? grades() : grades(shop)).map(g => g.id);`, ctx);
  return [...ctx.result];
};
for (const chapter of [1, 2, 3, 4]) assert.deepEqual(visible(chapter, "home"), ["g1000"], `本店は第${chapter}章もシーシャくじ`);
assert.deepEqual(visible(5, "home"), ["g20000"], "第5章の本店は限定台くじに入れ替わる");
assert.deepEqual(visible(1), ["g1000"], "店を指定しなければ本店");
assert.deepEqual(visible(1, "widehanga"), [], "柚ヶ谷店は第2章から");
for (const chapter of [2, 3, 4, 5]) assert.deepEqual(visible(chapter, "widehanga"), ["g3000"], "柚ヶ谷店は機材くじ");
assert.deepEqual(visible(2, "tokyo"), [], "東京店は第3章から");
for (const chapter of [3, 4, 5]) assert.deepEqual(visible(chapter, "tokyo"), ["g5000"], "東京店は上級機材くじ");
assert.deepEqual(visible(3, "dubai"), [], "ドバイ店は第4章から");
for (const chapter of [4, 5]) assert.deepEqual(visible(chapter, "dubai"), ["g10000"], "ドバイ店は特注台くじ");
// どの店・どの章でも、並ぶくじは1種類まで。新しい街ほど値段が上がる。
for (const shop of ["home", "widehanga", "tokyo", "dubai"]) for (const chapter of [1, 2, 3, 4, 5]) assert(visible(chapter, shop).length <= 1, `${shop} 第${chapter}章`);
assert.deepEqual(["home", "widehanga", "tokyo", "dubai"].map(shop => kuji.grades[visible(4, shop)[0]].price), [500, 1000, 3000, 5000], "新しい街ほど上位のくじ");

// 5. 実際の grant(): 持っていない台・機材は持ち物へ。持っている物は中古買い取りの額をお金で（売れない台は景品評価の半額）。
const grantSource = source.match(/^const duplicateCash = [\s\S]*?^function grant\(prize, price = 0\) \{[\s\S]*?^\}\n/m)?.[0];
const dupeSource = source.match(/^const withDupe = [^\n]*\n/m)?.[0];
assert(grantSource && dupeSource, "kuji.js の duplicateCash・grant()・withDupe が見つかる");
function setup(owned = [], chapter = 4) {
  const ctx = {
    DB: { equipById: equipment, kuji },
    state: { chapter, flags: {}, owned: [...owned], goods: [], flavorStock: {}, coalStock: {}, money: 0 },
    FLAVOR_BOX_GRAMS: 50,
    TOOL_SKINS, MOUTHPIECES, BOND_MOUTHPIECE_BY_ID, ownsSkin, claimSkin, isCoal,
    displayName: id => id,
    addCoalBoxes: (id, boxes) => addCoalBoxes(id, boxes, ctx.state),
    addCoalPieces: (id, pieces) => addCoalPieces(id, pieces, ctx.state),
    addMoney(n) { ctx.state.money += n; },
    addFlavorStock(id, grams) { ctx.state.flavorStock[id] = (ctx.state.flavorStock[id] || 0) + grams; },
  };
  vm.runInNewContext(`${grantSource}${dupeSource}this.withDupe = withDupe;`, ctx);
  return ctx;
}
// 各店のA賞のハガルとHMDは、制作に使える機材として受け取れる。重複時は店の買い取り額だけ戻る。
const tools = {
  g1000: ["hagal_80beat", "amber_amaburst", "tanukish_lid", "amaburst_hms", "suyaki_hagal"],
  // g3000 は旧ラストワンのプレミアハガルが紅炎アマバーストと入れ替えで降格。g10000 は砂金ファンネルが黒曜ストレートと入れ替えで降格。
  g3000: ["nightside_premier_hagal", "frost_silicone", "kumogama_phunnel", "winkwink_hagal", "amber_amaburst", "tanukish_lid"],
  g5000: ["moon_phunnel", "crown_lid", "lotos_plus", "flare_amaburst", "frost_silicone", "amber_amaburst", "hagal_80beat"],
  g10000: ["desert_phunnel", "aurora_lotos", "moon_phunnel", "frost_silicone"],
  g20000: ["celestial_phunnel", "aurora_lotos", "obsidian_straight", "moon_phunnel", "crown_lid", "lotos_plus", "flare_amaburst"],
};
for (const [grade, ids] of Object.entries(tools)) {
  const prizes = kuji.grades[grade].prizes.filter(p => p.rank === "A" && ["bowl", "hms"].includes(equipment[p.equipId]?.type));
  assert.deepEqual(prizes.map(p => p.equipId), ids, `${grade}: A賞のハガルとHMD`);
  for (const p of prizes) {
    const e = equipment[p.equipId], ctx = setup();
    assert.equal(ctx.grant(p), null);
    assert.deepEqual(ctx.state.owned, [e.id]);
    assert.equal(ctx.state.money, 0);
    assert.equal(ctx.grant(p), e.sell_price, `${e.id}: 重複時は店の買い取り額`);
    assert.deepEqual(ctx.state.owned, [e.id]);
    assert.equal(ctx.state.money, e.sell_price);
    if (e.id === "celestial_phunnel") assert.equal(ctx.state.money, 7000, "天空ファンネルの重複補償は従来どおり");
    // 非売品（旧ラストワンの降格品など）は店で買えないので、売買の逆転検査は店頭価格のある品だけ。
    if (e.buy_price > 0) assert(e.sell_price < e.buy_price, `${e.id}: 売買でお金を増やせない`);
  }
}
const custom = kuji.grades.g10000.prizes.find(p => p.rank === "S");
let t = setup();
assert.equal(t.grant(custom), null, "初めての台は替えない");
assert.deepEqual(t.state.owned, ["stand_custom"]);
assert.equal(t.state.money, 0);
assert.equal(t.grant(custom), 150000, "持っている台は中古買い取り額");
assert.deepEqual(t.state.owned, ["stand_custom"], "同じ台を二つ持たない");
assert.equal(t.state.money, 150000);
assert.deepEqual(t.withDupe(custom, 150000).dupCash, 150000, "結果のカードに額を渡す");
assert.equal(t.withDupe(custom, null), custom, "替えていない景品はそのまま");
const pro = kuji.grades.g1000.prizes.find(p => p.rank === "S");
assert.equal(pro.equipId, "home_rig_pro");
t = setup(["home_rig_pro", "nightside_premier_hagal"]);
assert.equal(t.grant(pro), 1500, "売れない大会公式モデルの台は景品評価の半額（従来の補償）");
assert.equal(t.grant(kuji.grades.g1000.lastOne), null, "スキンのラストワンは grant の対象外（grantLastOne が渡す）");
assert.equal(t.state.money, 1500);
// ラストワンが装備のままなのは g20000（台）だけ。重複時は買い取り額を渡す。
// 他の箱の旧ラストワン装備は、通常賞への降格（プレミアハガル・砂金ファンネル）か新規入手終了（柚葉・宵藍）。
const lastPrizes = {
  g20000: ["ruby_straight", 15000, "obsidian_straight"],
};
for (const [grade, [id, cash, base]] of Object.entries(lastPrizes)) {
  const prize = kuji.grades[grade].lastOne, e = equipment[id];
  assert.deepEqual([prize.rank, prize.type, prize.equipId, prize.secret, prize.sell], ["LAST", "equip", id, true, cash], grade);
  assert(e.not_for_sale && !e.unsellable, `${id}: 非売品だが買い取り可`);
  assert(!Object.values(kuji.grades).some(g => g.prizes.some(p => p.equipId === id)), `${id}: ラストワン賞限定`);
  if (base) {
    assert.equal(e.base, base);
    for (const k of ["type", "family", "capacity"]) assert.equal(e[k], equipment[base][k], `${id}: 元の機材と同じ${k}`);
    assert(equipmentFinish(e) && equipmentFinish(e) !== equipmentFinish(equipment[base]), `${id}: 元の機材と違う色`);
    assert.deepEqual(mountedEquipmentArt(e), { art: base, filter: equipmentFinish(e) }, `${id}: 提供時にも色を反映`);
  }
  const owned = base ? [base] : [], ctx = setup(owned);
  assert.equal(ctx.grant(prize), null);
  assert.deepEqual(ctx.state.owned, [...owned, id]);
  assert.equal(ctx.grant(prize), cash);
  assert.equal(ctx.state.money, cash);
  assert.deepEqual(ctx.state.owned, [...owned, id]);
}
// B賞は初回分も補充候補もすべて異なる。単品とセットのどちらも表示どおりの量を渡す。
const bPrizes = {
  // 初回の口数・補充候補数・1口の種類数・1種類あたりの量
  g1000: [5, 3, 1, 20], g3000: [3, 2, 3, 15], g5000: [3, 2, 3, 40],
  g10000: [6, 3, 4, 40], g20000: [3, 2, 5, 60],
};
for (const [id, [initial, extra, kinds, grams]] of Object.entries(bPrizes)) {
  const g = kuji.grades[id], first = g.prizes.filter(p => p.rank === "B");
  assert.deepEqual([first.length, g.extraB.length], [initial, extra], `${id}: B賞の種類数`);
  const seen = new Set();
  for (const p of [...first, ...g.extraB]) {
    assert.deepEqual([p.rank, p.type, p.count], ["B", "flavor", 1], p.name);
    const ids = kinds === 1 ? [p.flavorId] : p.flavors.map(f => f.id).sort();
    const key = ids.join("+");
    assert.equal(new Set(ids).size, kinds, p.name);
    assert.equal(ids.length, kinds, p.name);
    assert(!seen.has(key), `${id}: B賞の組み合わせが重複 ${key}`);
    seen.add(key);
    const ctx = setup();
    assert.equal(ctx.grant(p), null);
    const expected = Object.fromEntries(ids.map(leaf => [leaf, grams]));
    assert.deepEqual(ctx.state.flavorStock, expected, p.name);
    assert.deepEqual(ctx.state.goods, [], "葉を小物にしない");
  }
}
t = setup();
assert.equal(t.grant(kuji.grades.g10000.prizes.find(p => p.flavors)), null);
assert.deepEqual(t.state.flavorStock, { lychee: 40, cardamom: 40, honey: 40, rose: 40 }, "ドバイのバザールセットは4種各40g");

// ラムネは対象のくじごとに初めてS賞を引いたときの特典。補充される景品自体には付けない。
const firstSRamune = { g5000: "sugoi_ramune", g10000: "sugoi_ramune", g20000: "totemo_sugoi_ramune" };
for (const [id, g] of Object.entries(kuji.grades)) {
  assert.equal(g.firstSRamune, firstSRamune[id], `${id}: 初回S賞のラムネ`);
  for (const p of [...g.prizes, ...g.extraB, g.lastOne]) {
    assert.equal(p.ramuneId, undefined, `${id}: ${p.name} にラムネを固定しない`);
    assert.equal(p.firstSRamune, undefined, `${id}: ${p.name} の定義に初回特典を入れない`);
    if (p.rank !== "C" && !(p.rank === "A" && p.type === "skin")) continue;
    const ctx = setup();
    if (p.type === "skin") {
      const ids = p.mouthpieceId ? [p.skinId, p.mouthpieceId] : [p.skinId];
      const bonusId = p.characterMouthpieceBonus?.primary;
      const granted = ctx.grant(p);
      // 特典は別の札で見せるので、セットの説明（desc）や炭との交換（dupText）には混ぜない。
      if (bonusId) assert.deepEqual([granted.charBonus.id, granted.charBonus.pattern, granted.desc, granted.dupText],
        [bonusId, BOND_MOUTHPIECE_BY_ID[bonusId].name, undefined, undefined], `${p.name}: 特典の柄も渡す`);
      else assert.equal(granted, null);
      assert.deepEqual(Object.keys(ctx.state.flags._kuji_tool_skins.unlocked).sort(),
        [...ids, ...(bonusId ? [bonusId] : [])].sort());
      assert.deepEqual(ctx.state.coalStock, {});
      if (p.mouthpieceId) for (const have of ids) {
        const partial = setup();
        claimSkin(partial.state, have);
        partial.grant(p);
        assert(ids.every(key => ownsSkin(partial.state, key)), `${p.name}: 片方だけ所持していれば揃う`);
        assert.deepEqual(partial.state.coalStock, {}, `${p.name}: 一部所持では炭に替えない`);
      }
      const owned = structuredClone(ctx.state.flags._kuji_tool_skins);
      ctx.grant(p);
      assert.deepEqual(ctx.state.flags._kuji_tool_skins, owned, `${p.name}: 再当選しても所持スキンは増えない`);
      assert.deepEqual(ctx.state.coalStock, { flat_charcoal: p.dupeCoal }, `${p.name}: 全て所持なら炭に替える`);
      assert.deepEqual(ctx.state.flavorStock, {});
    } else if (p.type === "coal") {
      for (const n of [1, 2]) {
        ctx.grant(p);
        assert.deepEqual(ctx.state.coalStock, { [p.coalId]: n * p.pieces }, `${p.name}: 個数分だけ炭の在庫が増える`);
      }
      assert.deepEqual(ctx.state.flavorStock, {});
      assert.equal(ctx.state.flags._kuji_tool_skins, undefined);
    } else {
      assert.equal(p.type, "flavor");
      for (let n = 1; n <= p.count; n++) {
        assert.equal(ctx.grant(p), null);
        assert.deepEqual(ctx.state.flavorStock, { [p.flavorId]: p.grams * n });
      }
    }
    assert.deepEqual(ctx.state.ramuneStock || {}, {});
    assert.deepEqual(ctx.state.goods, []);
    assert.equal(ctx.state.money, 0);
  }
}
// キャラマウスピース特典（v17）: 既得者は再取得不要で、セット本体の炭交換は特典の所持に左右されない。
// 柚ヶ谷は第5章から未所持柄を復刻で順に渡し、未登場キャラの柄は獲得予約になる。
{
  const set = kuji.grades.g1000.prizes.find(p => p.characterMouthpieceBonus?.primary === "bond_minto_a");
  const owned = setup();
  claimSkin(owned.state, "bond_minto_a"); // 旧贈り物で入手済み
  owned.grant(set);
  assert(ownsSkin(owned.state, set.skinId), "既得者でもセット本体は手に入る");
  const again = owned.grant(set);
  assert.equal(owned.state.coalStock.flat_charcoal, set.dupeCoal, "全被りは従来どおり炭交換のみ");
  assert.equal(again.charBonus, undefined, "特典の被りに追加補償や札は出ない");
  assert(again.dupText.includes("フラット炭"), "被りの文は炭交換だけ");

  const rerunSet = kuji.grades.g3000.prizes.find(p => p.characterMouthpieceBonus?.primary === "bond_naru_b");
  const ch4 = setup([], 4);
  ch4.grant(rerunSet);
  assert(ownsSkin(ch4.state, "bond_naru_b") && !ownsSkin(ch4.state, "bond_adam_a"), "第4章では復刻しない");
  const ch5 = setup([], 5);
  for (const id of ["bond_naru_b", "bond_adam_a", "bond_kumicho_a", "bond_ayatori_a", "bond_master_hookah_b"]) {
    const got = ch5.grant(rerunSet);
    assert.equal(got.charBonus?.id, id, `復刻は未所持を順に渡す: ${id}`);
    assert(ownsSkin(ch5.state, id));
  }
  const done = ch5.grant(rerunSet);
  assert.equal(done.charBonus, undefined, "列を集め切ったら特典は出ない");

  const future = setup([], 1);
  const tokyoSet = kuji.grades.g5000.prizes.find(p => p.characterMouthpieceBonus?.primary === "bond_kumicho_a");
  const reserved = future.grant(tokyoSet);
  assert.deepEqual([reserved.charBonus.title, reserved.charBonus.pattern, reserved.charBonus.image],
    ["謎のマウスピース", undefined, undefined], "未登場キャラは名前も絵も出さない");
  assert(!ownsSkin(future.state, "bond_kumicho_a"), "獲得予約中はまだ使えない");
  assert.equal(future.state.flags._kuji_tool_skins.pendingCharacterMouthpieces.bond_kumicho_a, true);
}
// 炭の箱（COAL06）: 持っていても何度でも在庫に加わり、お金にはならない
const coalBoxes = {
  g1000: { flat_charcoal: 1 }, g3000: { cube_charcoal: 2 }, g5000: { dense_flat_charcoal: 2 },
  g10000: { dense_flat_charcoal: 3, dense_cube_charcoal: 3 }, g20000: { dense_flat_charcoal: 3, dense_cube_charcoal: 3 },
};
for (const [id, boxes] of Object.entries(coalBoxes)) {
  const coal = kuji.grades[id].prizes.filter(p => equipment[p.equipId]?.type === "charcoal");
  assert.equal(coal.length, Object.keys(boxes).length, `${id}: 炭の口数`);
  assert(coal.every(p => p.rank === "A" && p.count === 1), `${id}: 炭は各種A賞1口`);
  assert.deepEqual(Object.fromEntries(coal.map(p => [p.equipId, p.boxes])), boxes, `${id}: 炭の箱数`);
}
t = setup(["dense_flat_charcoal"]);
const proCoal = kuji.grades.g10000.prizes.find(p => p.equipId === "dense_flat_charcoal");
assert.equal(t.grant(proCoal), null);
assert.equal(t.grant(proCoal), null);
assert.deepEqual({ ...t.state.coalStock }, { dense_flat_charcoal: 2 * proCoal.boxes * 54 }, "当たるたびに箱の分の個数が加わる");
assert.equal(t.state.money, 0, "炭はお金に替えない");
// 古い箱の非売品の台（equipId なし）は今までどおり売れる小物。
t = setup();
assert.equal(t.grant({ type: "stand", name: "旧景品の台", sell: 3000 }), null);
assert.deepEqual(JSON.parse(JSON.stringify(t.state.goods)), [{ name: "旧景品の台", sell: 3000 }]);

// ドバイの葉（アフサール／ドバジのダブルアップル・ミント）は取りやめた（DBS03）ので、くじにも入れない。
for (const [gradeId, g] of Object.entries(kuji.grades)) for (const prize of [...g.prizes, ...(g.extraB || []), g.lastOne].filter(Boolean)) {
  for (const id of [prize.flavorId, ...(prize.flavors || []).map(f => f.id)].filter(Boolean))
    assert(!['absal_double_apple', 'absal_mint', 'dobaj_double_apple', 'dobaj_mint'].includes(id), `${gradeId} の ${prize.name} にドバイの葉を入れない`);
}
// 6. 棚の前のひとこと（ミニゲームのドラマ・SPC26）: 箱の中身だけから決める。初めて・外れ続き（10回）・S賞・ラストワン賞。
{
  const start = source.indexOf("export const KUJI_DRY_STREAK"), end = source.indexOf("/** ショップの「くじ」タブの中身");
  assert(start > 0 && end > start, "kuji.js の kujiClerkLine が見つかる");
  const ctx = {};
  vm.runInNewContext(`${source.slice(start, end).replace(/\bexport /g, "")}; result = { kujiClerkLine, kujiDryStreak, KUJI_DRY_STREAK };`, ctx);
  const { kujiClerkLine, kujiDryStreak, KUJI_DRY_STREAK } = ctx.result;
  const prizes = [{ rank: "S" }, { rank: "A" }, { rank: "B" }, { rank: "C" }];
  const box = (ranks, size = 50, lastOne = { rank: "LAST" }) => {
    const order = ranks.map(rank => prizes.findIndex(p => p.rank === rank));
    while (order.length < size) order.push(3);
    return { order, drawn: ranks.length, prizes, lastOne };
  };
  assert.equal(KUJI_DRY_STREAK, 10);
  assert.equal(kujiClerkLine(undefined), null, "no box yet");
  assert.equal(kujiClerkLine(undefined, { first: true }).kind, "first", "the first look: the clerk explains");
  assert.equal(kujiClerkLine(undefined, { first: true, rio: true }), null, "Rio's existing first line covers the first look");
  assert.equal(kujiClerkLine(box(["C", "B"])), null);
  assert.equal(kujiDryStreak(box(["A", ...Array(9).fill("C")])), 9);
  assert.equal(kujiClerkLine(box(["A", ...Array(9).fill("C")])), null, "nine misses: nothing yet");
  const dry = kujiClerkLine(box(["A", ...Array(10).fill("B")]));
  assert.deepEqual([dry.kind, dry.who], ["dry", "clerk"]);
  assert.match(kujiClerkLine(box(Array(12).fill("C")), { rio: true, rioName: "凛想さん" }).text, /^凛想さん「/);
  assert.equal(kujiClerkLine(box([...Array(12).fill("C"), "S"])).kind, "top", "an S right after a dry run is the top line");
  assert.equal(kujiClerkLine(box(["S", "C"])), null, "only right after the S");
  assert.equal(kujiClerkLine(box(Array(50).fill("C"), 50)).kind, "last_one", "the box emptied: the last-one prize");
  assert.equal(kujiClerkLine(box(Array(50).fill("C"), 50, null)).kind, "dry", "no last-one prize in old boxes");
  for (const bad of [null, {}, { order: "x", drawn: 1, prizes }]) assert.equal(kujiClerkLine(bad), null);
}
console.log(`[kuji tiers] PASS: ${Object.keys(kuji.grades).length} grades, chapter gates 1-5, gear prizes, duplicate cash, ch5 limited tier`);
