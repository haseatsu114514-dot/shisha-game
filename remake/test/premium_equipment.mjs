// 店頭に並ぶ分類済みの機材と、家シーシャの台を含む所持機材の性能・SAVE/LOADを確かめる。
// node remake/test/premium_equipment.mjs
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";

globalThis.document ||= { addEventListener() {}, querySelector() { return null; } };
globalThis.window ||= {};
const store = new Map();
globalThis.localStorage ||= { getItem: k => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)), removeItem: k => store.delete(k) };

const { DB, img, makingUrl } = await import("../js/core/data.js");
const { makingArtUrl, makingArtwork, glazeImage } = await import("../js/core/making-art.js");
const core = await import("../js/core/state.js");
const read = name => JSON.parse(fs.readFileSync(new URL(`../../data/${name}.json`, import.meta.url), "utf8"));
DB.flavors = read("flavors").flavors;
DB.flavorById = Object.fromEntries(DB.flavors.map(f => [f.id, f]));
DB.equipment = read("equipment").equipment;
DB.equipById = Object.fromEntries(DB.equipment.map(e => [e.id, e]));
DB.recipes = read("recipes").recipes;
DB.dialogues = {};

const { forSale, equipmentArtwork, equipmentProductArt, sellEquipment } = await import("../js/daily/shop.js");
const { prizeArt } = await import("../js/daily/kuji-prize-art.js");
const { SHOP_EQUIPMENT_ART } = await import("../js/daily/shop-equipment-art.js");
const rig = await import("../js/daily/home-rig.js");
const home = await import("../js/daily/home-shisha.js");
const { EQUIP_WIDTH_FACTORS, EQUIP_THERMAL_SPECS, compareEquipment, equipSpecOf, handlingFactor, temperatureBands, temperatureFitness } = await import("../js/craft/temperature-model.js");
const { usesFoil } = await import("../js/craft/holes_logic.js");
const { coalWarmth, coalTypes } = await import("../js/craft/coals.js");
const { computeShisha, finalize, giftBowlEffect } = await import("../js/craft/score.js");
const { bowlAromaBonus } = await import("../js/craft/temperature-records.js");
const { careStartTemp } = await import("../js/craft/pull.js");
const { outcomeOf } = await import("../js/craft/result.js");
const { evaluateMix, isSuyakiBowl, equipmentChoices } = await import("../js/craft/steps.js");
const { pullResult, heatDelta, temperatureAfterSteam, careCoolingRate } = await import("../js/craft/conditions.js");
const { HEAT_GRADES } = await import("../js/craft/heat_logic.js");
const { equipmentUse, equipmentGuide } = await import("../js/craft/flavor-guide.js");
const { applyTournamentFormat } = await import("../js/craft/tournament-format.js");
const { equipmentBaseArt, equipmentStyle, equipmentFinish, equipmentFamilyName, matchingEquipmentStyle, mountedEquipmentArt } = await import("../js/craft/equipment-style.js");
const { bowlArtFiles, mountedBowlArtFile, packingBowlPreview, showMixAmount } = await import("../js/craft/art.js");

const craftGear = DB.equipment.filter(item => ["bowl", "hms"].includes(item.type));
for (const bowl of craftGear.filter(item => item.type === "bowl")) {
  assert(equipmentUse(bowl).use.startsWith(`通常最大${bowl.capacity}g。`), bowl.id);
  for (const [chapter, grams] of [[1, 10], [2, 15], [3, 20], [4, 20]]) {
    const cs = applyTournamentFormat({ chapter, mode: "tournament" });
    assert(equipmentUse(bowl, cs).use.startsWith(`大会規定${grams}g。`), bowl.id);
  }
}
const basicArt = new Set();
for (const item of craftGear) {
  const base = DB.equipById[equipmentBaseArt(item)];
  assert(equipmentFamilyName(item), `${item.id} has a family`);
  assert.equal(base.type, item.type, item.id);
  assert.equal(base.family, item.family, item.id);
  basicArt.add(base.id);
}
assert.equal(basicArt.size, 6, "one bowl and one HMD shape for each of the three families");
assert.deepEqual(["tanukish_lid", "amaburst_hms", "lotos_hagal"].map(id => equipmentFamilyName(DB.equipById[id])),
  ["保温系", "直熱系", "安定系"]);
assert.equal(DB.equipById.suyaki_hagal.name, "ストレートハガル");
assert(forSale(DB.equipById.suyaki_hagal, 1));
for (const type of ["bowl", "hms", "homeware"]) assert(!forSale({ id: "unclassified", type }, 5));
assert.deepEqual(DB.equipment.filter(e => e.type === "homeware" && forSale(e, 5)).map(e => e.id),
  ["stand_stainless", "stand_walnut", "stand_custom"], "通常台だけを販売し、非売品や限定品は並べない");
const gearSample = (bowl, hms, mode = "tournament") => ({
  mode, equip: { bowl, hms, charcoal: "flat_charcoal" }, place: "triangle", steamSeconds: 480, mixInfo: { total: 12 },
});
const warm = gearSample("hagal_80beat", "tanukish_lid");
const strong = gearSample("suyaki_hagal", "amaburst_hms");
const steady = gearSample("silicone_bowl", "lotos_hagal");
// ラストワン賞の限定色。機材本体がなくても単独で使え、仕上げだけが異なる。
const colors = [
  ["yuzuba_amaburst", "flare_amaburst", 3000],
  ["indigo_lid", "crown_lid", 5200],
  ["desert_phunnel", "celestial_phunnel", 7000],
  ["ruby_straight", "obsidian_straight", 15000],
];
for (const [id, model, sell] of colors) {
  const item = DB.equipById[id], base = DB.equipById[model];
  assert(item.not_for_sale && !forSale(item, 5) && !item.kuji_only && !item.unsellable);
  assert.equal(item.sell_price, sell);
  assert.equal(item.base, model);
  assert(item.chapter_min >= base.chapter_min);
  assert.deepEqual([item.type, item.family, item.capacity], [base.type, base.family, base.capacity]);
  assert.deepEqual(equipSpecOf(id), { ...equipSpecOf(model), id });
  assert.deepEqual(equipmentUse(item), equipmentUse(base));
  assert(equipmentFinish(item) && equipmentFinish(item) !== equipmentFinish(base));
  const sample = value => item.type === "bowl" ? gearSample(value, "indigo_lid") : gearSample("desert_phunnel", value);
  assert.deepEqual(temperatureBands(sample(id)), temperatureBands(sample(model)));
  for (const key of ["steamRate", "pullRate", "coolingRate", "wobbleRate", "exchangeTime"])
    assert.equal(handlingFactor(sample(id), key), handlingFactor(sample(model), key), id);
  for (const hms of [DB.equipById.indigo_lid, DB.equipById.yuzuba_amaburst]) {
    const { art } = mountedEquipmentArt(base, hms);
    assert.deepEqual(mountedEquipmentArt(item, hms), { art, filter: equipmentFinish(item) });
  }
}
assert.deepEqual([warm, strong, steady].map(mountedBowlArtFile),
  ["tanukish_lid_set.png", "amaburst_hms_set.png", "lotos_hagal_set.png"], "each fitted basic assembly has its own render/preload path");
assert.equal(mountedBowlArtFile({ ...steady, foilOptIn: true }), null, "the foil-free assembly is not used when foil is fitted");
assert.equal(mountedBowlArtFile(gearSample("hagal_80beat", "lotos_hagal")), null, "mixed equipment keeps its individual bowl render");
assert.equal(mountedBowlArtFile(gearSample("suyaki_hiyori", "amaburst_hms")), null, "gift finishes are not replaced by a basic assembly");
assert.equal(mountedBowlArtFile(null), null);
// 提供と家シーシャの完成品。深いリッドでは器の首元までアルミを巻き、シリコンはどちらの銘も直置き。
for (const [bowl, lid, art, gift] of [
  ["silicone_bowl", "tanukish_lid", "silicone_bowl"],
  ["frost_silicone", "crown_lid", "frost_silicone"],
  ["hagal_80beat", "tanukish_lid", "hagal_80beat-deep"],
  ["moon_phunnel", "crown_lid", "moon_phunnel-deep"],
  ["suyaki_hagal", "winkwink_hagal", "suyaki_hagal-deep"],
  ["moon_phunnel", "lotos_hagal", "moon_phunnel"],
  ["suyaki_hagal", "amaburst_hms", "suyaki_hagal"],
  ["suyaki_hiyori", "amaburst_hms", "suyaki_hagal", true],
  ["suyaki_hiyori", "crown_lid", "suyaki_hagal-deep", true],
]) {
  const item = DB.equipById[bowl], hms = DB.equipById[lid];
  assert.deepEqual(mountedEquipmentArt(item, hms), { art, filter: gift ? equipmentFinish(item) : "" }, `${bowl} × ${lid}`);
  assert.deepEqual(mountedEquipmentArt(hms, hms), { art: lid, filter: "" }, lid);
}
assert(temperatureAfterSteam(strong, 480) > temperatureAfterSteam(warm, 480));
assert(temperatureAfterSteam(warm, 480) > temperatureAfterSteam(steady, 480));
assert(heatDelta(strong, .15) > heatDelta(warm, .15));
assert(careCoolingRate(warm) < careCoolingRate(strong));
assert.equal(matchingEquipmentStyle(DB.equipById.suyaki_hiyori, DB.equipById.lotos_hagal), undefined);
assert.equal(matchingEquipmentStyle(DB.equipById.kumogama_phunnel, DB.equipById.winkwink_hagal), equipmentStyle(DB.equipById.hagal_80beat));
assert.equal(matchingEquipmentStyle(DB.equipById.silicone_bowl, DB.equipById.dr_kemuri_proto_hmd), equipmentStyle(DB.equipById.lotos_hagal));

// 同じ形を別系統で挽ける。HMDだけを固定して対照と比べ、相性が熱の計算まで届くことを確かめる。
const workshopBowls = craftGear.filter(item => item.id.startsWith("rokuro_"));
assert.equal(workshopBowls.length, 6);
assert(workshopBowls.every(item => item.type === "bowl" && ["straight", "phunnel"].includes(item.family)));
for (const shape of ["tsutsu", "wan", "hira"]) {
  const straight = `rokuro_${shape}`, phunnel = `${straight}_phunnel`;
  const pieces = { [shape]: { grade: "A", tier: "normal" }, [shape + "_phunnel"]: { grade: "S", tier: "hard" } };
  for (const [id, family, grade, base, lid] of [
    [straight, "straight", "A", "suyaki_hagal", "amaburst_hms"],
    [phunnel, "phunnel", "S", "hagal_80beat", "tanukish_lid"],
  ]) {
    const item = DB.equipById[id], spec = equipSpecOf(id, pieces);
    assert.equal(item.family, family);
    assert.deepEqual([spec.id, spec.grade, spec.bowlType], [id, grade, family]);
    assert.equal(spec.capacity, item.capacity);
    assert.equal(spec.name, item.name);
    assert.equal(spec.widthFactor, EQUIP_WIDTH_FACTORS.bowl[id]);
    assert(equipmentUse(item).use.includes(`${item.capacity}g`));
    assert(item.not_for_sale && item.unsellable && !forSale(item, 5));
    assert.equal(matchingEquipmentStyle(item, DB.equipById[lid]), equipmentStyle(DB.equipById[base]));
    assert.equal(matchingEquipmentStyle(item, DB.equipById.lotos_hagal), undefined);
    assert.equal(mountedBowlArtFile(gearSample(id, lid)), null, "HMDの装着後も自分の器が残る");
  }
  const direct = id => gearSample(id, "amaburst_hms");
  const insulated = id => gearSample(id, "tanukish_lid");
  assert(temperatureAfterSteam(direct(straight), 480) > temperatureAfterSteam(direct(phunnel), 480));
  assert(heatDelta(direct(straight), .15) > heatDelta(direct(phunnel), .15));
  assert(careCoolingRate(insulated(phunnel)) < careCoolingRate(insulated(straight)));
  assert(handlingFactor(insulated(phunnel), "wobbleRate") < handlingFactor(insulated(straight), "wobbleRate"));
}

// 実際の商品描画を使い、基本形と自分で作った6器の固有ID・仕上げを守る。DOMだけを置き換える。
{
  const { standHeight } = await import("../js/craft/art.js");
  const previousDocument = globalThis.document, previousNode = globalThis.Node, previousManifest = DB.manifest;
  class ArtNode {
    constructor(tag) { this.tag = tag; this.children = []; this.dataset = {}; this.style = {}; this.classList = { add() {} }; }
    append(...children) { this.children.push(...children); }
    replaceChildren(...children) { this.children = children; }
    setAttribute(name, value) { this[name] = value; }
    addEventListener() {}
  }
  try {
    globalThis.Node = ArtNode;
    globalThis.document = { ...previousDocument, createElement: tag => new ArtNode(tag), createTextNode: text => Object.assign(new ArtNode("#text"), { textContent: text }) };
    DB.manifest = JSON.parse(fs.readFileSync(new URL("../data/manifest.json", import.meta.url), "utf8"));
    // 限定色でも葉には器のフィルターをかけず、ろくろでは釉薬と中央穴を残す。
    const scale = new ArtNode("div");
    const atlasUrl = id => new URL(`../img/ui/rokuro/still/blender-hagal-${id.slice("rokuro_".length)}.webp`, import.meta.url).href;
    for (const item of craftGear.filter(e => e.type === "bowl")) {
      const cs = gearSample(item.id), files = bowlArtFiles(cs);
      const handmade = workshopBowls.includes(item);
      const top = item.family === "straight" ? "_straight_top" : "_top";
      const leafSuffix = handmade ? top : "_leaves";
      const mixFiles = bowlArtFiles(cs, "mix");
      showMixAmount(scale, cs, 0, item.capacity, 145);
      const [empty, low, mid, full] = scale.children;
      const source = handmade ? atlasUrl(item.id) : makingUrl(files[0]);
      assert.equal(makingArtUrl(files[0]), source, item.id);
      assert(empty.children[0].style.backgroundImage.includes(source), item.id);
      const checkView = body => {
        assert(body.style.backgroundImage.includes(source), item.id);
        const [x, y] = body.style.backgroundPosition.split(" ").map(parseFloat);
        const [width, height] = body.style.backgroundSize.split(" ").map(parseFloat);
        assert(Math.abs((-x + parseFloat(body.style.width) / 2) / width - .5) < 1e-6, item.id);
        assert(Math.abs((-y + parseFloat(body.style.height) / 2) / height - .5 / 2) < 1e-6, item.id);
        const leaf = body.children[0];
        const size = key => parseFloat(leaf.style[key]) / 100 * parseFloat(body.style[key]);
        assert(Math.abs(size("height") / size("width") - 107 / 221) < .005, `${item.id} はミントと同じ俯角`);
      };
      if (handmade) {
        const cool = files[0], hot = cool.replace(".png", "_hot.png");
        const coldBox = makingArtwork(cool).box;
        assert.deepEqual(makingArtwork(cool).size, [320, 640]);
        assert.deepEqual(makingArtwork(hot).box, [coldBox[0], coldBox[1] + 320, ...coldBox.slice(2)]);
        for (const [file, top] of [[cool, "0%"], [hot, "-100%"]]) {
          const { src, style } = glazeImage(file);
          assert.equal(src, source, item.id);
          assert.deepEqual([style.width, style.height, style.left, style.top], ["100%", "200%", "0%", top]);
        }
        for (const view of [low, mid, full]) checkView(view.children[0]);
      }
      // 左右に分けるマスクは使わず、底から全周を重ねる。減量時は同じ層を逆にたどる。
      for (const [grams, visible] of [[0, 0], [1, 1], [item.capacity / 2, 2], [item.capacity, 3], [1, 1], [0, 0]]) {
        showMixAmount(scale, cs, grams, item.capacity, 145);
        [low, mid, full].forEach((layer, i) => {
          assert.equal(layer, scale.children[i + 1]);
          assert.equal(!layer.hidden && Number(layer.style.opacity) > 0, i < visible, item.id);
          assert(!layer.style.maskImage, item.id);
        });
      }
      for (const [layer, stage] of [[low, "low"], [mid, "mid"]]) {
        const leaf = handmade ? layer.children[0].children[0] : layer.children[1];
        const file = mixFiles.find(name => name.endsWith(`_${stage}${leafSuffix}.png`));
        assert(file && (leaf.style.backgroundImage || leaf.style.background).includes(makingUrl(file)), item.id);
        if (handmade) assert.equal(Boolean(leaf.style.maskImage), item.family === "phunnel");
      }
      assert.match(files[0], /^bowl_empty_/);
      const blondFiles = mixFiles.filter(file => file.startsWith("blond/"));
      assert.equal(blondFiles.length, 3, item.id);
      for (const file of [...files, ...mixFiles]) {
        if (blondFiles.includes(file)) {
          assert.equal(makingArtUrl(file), new URL(`../img/ui/making/${file}`, import.meta.url).href, item.id);
          assert(mixFiles.includes(file.slice("blond/".length).replace(".webp", ".png")), item.id);
        } else {
          assert(makingUrl(file) && DB.manifest.webp.includes(`ui/making/${file}`), item.id);
        }
      }
      for (const [pack, density] of [["fluffy", "airy"], ["normal", "normal"], ["firm", "firm"]]) {
        const [body, leaves] = packingBowlPreview(cs, pack).children;
        const layer = handmade ? body.children[0] : leaves || body;
        const suffix = handmade || equipmentFinish(item) ? leafSuffix : "";
        const file = files.find(name => name.endsWith(`_${density}${suffix}.png`));
        assert(file && (layer.style.backgroundImage || layer.style.background).includes(makingUrl(file)), item.id);
        assert(!layer.style.filter, item.id);
        assert.equal(mixFiles.includes(file), pack === "normal");
        if (handmade) {
          assert.equal(Boolean(layer.style.maskImage), item.family === "phunnel");
          checkView(body);
        }
      }
      // 同じ器・同じ重さで銘柄を交換しても、計量と詰め方で同じ葉色を使う。
      const leafOf = view => handmade ? view.children[0].children[0] : view.children[1];
      // 赤とブロンドは画像で、黒はフィルターで区別する。
      const appearance = leaf => {
        const { backgroundImage = "", filter = "" } = leaf?.style || {};
        if (!backgroundImage.includes("/making/blond/")) return filter || "red";
        assert.equal(filter, "", item.id);
        return "blond";
      };
      const tones = {};
      for (const [tone, mix] of [
        ["red", { double_apple: 12 }],
        ["red", { peach: 12 }],
        ["red", { double_apple: 6, peach: 6 }],
        ["red", { double_apple: 5, peach: 4, mango: 3 }],
        ["red", { rose: 12 }],
        ["blond", { white_gummy_bear: 6, mountain_mist: 6 }],
        ["dark", { nightside_blast_mint: 12 }],
        ["dark", { dark_earlgrey: 12 }],
        ["red", { peach: 6, double_apple: 6 }],
      ]) {
        const sample = { ...cs, mix };
        showMixAmount(scale, sample, 12, item.capacity, 145);
        assert.equal(scale.dataset.leafTone, tone, item.id);
        const look = appearance(leafOf(scale.children[1]));
        if (tone in tones) assert.equal(look, tones[tone], item.id);
        tones[tone] = look;
        if (tone === "dark") assert.match(look, /grayscale/, item.id);
        else assert.equal(look, tone, item.id);
        for (const view of scale.children.slice(1)) {
          const leaf = leafOf(view);
          assert.equal(appearance(leaf), look, item.id);
          if (tone === "blond") assert(blondFiles.some(file => leaf.style.backgroundImage.includes(makingArtUrl(file))), item.id);
        }
        const sources = bowlArtFiles(sample);
        assert.equal(sources.filter(file => file.startsWith("blond/")).length, tone === "blond" ? 3 : 0, item.id);
        for (const pack of ["fluffy", "normal", "firm"]) {
          const view = packingBowlPreview(sample, pack);
          assert.equal(appearance(leafOf(view)), look, item.id);
          assert.equal(view.children[0].style.filter, empty.children[0].style.filter, item.id);
          if (tone === "red") continue;
          assert(view.children[0].style.backgroundImage.includes(source), item.id);
          const leaf = leafOf(view);
          assert(sources.some(file => leaf.style.backgroundImage.includes(makingArtUrl(file))), item.id);
          if (handmade) assert.equal(Boolean(leaf.style.maskImage), item.family === "phunnel");
        }
      }
      assert.equal(new Set(Object.values(tones)).size, 3, item.id);

      // 量が変わらない入替も反映し、同じ配合なら投入順・工程で葉の模様が変わらない。
      const patches = (view, sources) => leafOf(view).children.map(node => {
        assert(sources.some(file => node.style.backgroundImage.includes(makingArtUrl(file))), item.id);
        return [appearance(node), node.style.maskImage];
      });
      function mixLeaves(mix) {
        const sample = { ...cs, mix };
        showMixAmount(scale, sample, 12, item.capacity, 145);
        const pattern = patches(scale.children[1], mixFiles);
        for (const view of scale.children.slice(2)) assert.deepEqual(patches(view, mixFiles), pattern, item.id);
        const sources = bowlArtFiles(sample);
        for (const pack of ["fluffy", "normal", "firm"]) {
          const view = packingBowlPreview(sample, pack);
          assert.deepEqual(patches(view, sources), pattern, item.id);
          assert.equal(view.children[0].style.filter, empty.children[0].style.filter, item.id);
          if (handmade) assert.equal(Boolean(leafOf(view).style.maskImage), item.family === "phunnel");
        }
        return pattern;
      }
      const half = mixLeaves({ peach: 6, white_gummy_bear: 6 });
      assert.deepEqual(half.map(([look]) => look), [tones.red, tones.blond]);
      assert.equal(half[0][1], "none");
      assert.match(half[1][1], /^url\(/);
      assert.deepEqual(mixLeaves({ white_gummy_bear: 6, rose: 4, double_apple: 2 }), half);
      assert.notDeepEqual(mixLeaves({ peach: 5, white_gummy_bear: 7 }), half);
      const withoutRed = mixLeaves({ white_gummy_bear: 6, nightside_blast_mint: 6 });
      assert.deepEqual(withoutRed.map(([look]) => look), [tones.blond, tones.dark]);
      const three = mixLeaves({ double_apple: 4, mountain_mist: 4, nightside_blast_mint: 4 });
      assert.deepEqual(three.slice(0, 2), half);
      assert.equal(three[2][0], tones.dark);
      assert.match(three[2][1], /^url\(/);
      assert.notEqual(three[1][1], three[2][1]);
      assert.deepEqual(mixLeaves({ nightside_blast_mint: 4, mountain_mist: 4, double_apple: 4 }), three);
    }
    const expected = {
      silicone_bowl: makingUrl("bowl_empty_silicone.png"), hagal_80beat: makingUrl("bowl_empty_phunnel.png"), suyaki_hagal: makingUrl("bowl_empty_clay.png"),
      ...Object.fromEntries(["lotos_hagal", "tanukish_lid", "amaburst_hms", "flat_charcoal", "cube_charcoal"].map(id => [id, SHOP_EQUIPMENT_ART[id].url])),
      dense_flat_charcoal: SHOP_EQUIPMENT_ART.flat_charcoal.url, dense_cube_charcoal: SHOP_EQUIPMENT_ART.cube_charcoal.url,
      ...Object.fromEntries(workshopBowls.map(({ id }) => [id, atlasUrl(id)])),
    };
    const imageOf = node => node?.tag === "img" ? node : node?.children.map(imageOf).find(Boolean);
    for (const [id, url] of Object.entries(expected)) {
      assert(url, `${id} has a registered image`);
      const art = equipmentProductArt(id), image = imageOf(art);
      assert.equal(art?.dataset.productArt, id);
      assert.equal(image?.src, url, `${id} must show its own product image`);
      assert(Number.parseFloat(image.style.width) > 0 && Number.parseFloat(image.style.height) > 0, `${id} has a positive image size`);
    }
    // 卓上台・大会台は背景用の透過画像を兼用。ほかの台はそれぞれの仕上げの物撮りを使う。
    const rigs = {
      home_rig_set: { url: img("ui/scene_props/shisha_home_tabletop.png"), size: [710, 1120], box: [128, 32, 454, 1019] },
      home_rig_pro: { url: img("ui/scene_props/shisha_home_pro.png"), size: [449, 1120], box: [53, 19, 343, 1055] },
      ...Object.fromEntries(["stand_walnut", "stand_stainless", "stand_custom", "stand_custom_melty", "stand_custom_tosu", "stand_custom_engraved"]
        .map(id => [id, SHOP_EQUIPMENT_ART[id]])),
    };
    // 作業台の makingBox は α≧24 が対象。大会台は左右と上端のごく薄い1pxが除かれる。
    const [left, top, right, bottom] = DB.manifest.makingBox["tournament_stand.png"];
    const [proW, proH] = rigs.home_rig_pro.size;
    assert.deepEqual([left * proW, top * proH, right * proW, bottom * proH].map(Math.round), [54, 20, 395, 1074]);
    assert(Math.abs(standHeight(341) - 1054) < 1, "制作画面の大会台の縦横比");
    for (const [id, art] of Object.entries(rigs)) {
      assert.deepEqual(equipmentArtwork(DB.equipById[id]), art, id);
      const [x, y, w, h] = art.box;
      // 100px の枠のうち、商品は余白を除く88px、景品は100pxを使う。
      for (const [frame, extent] of [[equipmentProductArt(id, 100)?.children[0], 88], [prizeArt({ equipId: id }, 100), 100]]) {
        const image = imageOf(frame);
        assert.equal(image?.src, art.url, id);
        const scale = extent / Math.max(w, h);
        for (const [element, prop, value] of [[image, "width", art.size[0]], [image, "height", art.size[1]],
          [image, "left", -x], [image, "top", -y], [frame, "width", w], [frame, "height", h]]) {
          assert(Math.abs(Number.parseFloat(element.style[prop]) - value * scale) < 1e-6, `${id} ${prop}`);
        }
      }
    }
    for (const { id } of workshopBowls) {
      assert.equal(equipmentProductArt(id).style.filter, undefined, "workshop glazes retain their own rendered colors");
    }
    for (const [id] of colors) {
      const item = DB.equipById[id], prize = prizeArt({ equipId: id }, 100);
      assert.equal(imageOf(prize).src, imageOf(equipmentProductArt(item.base)).src);
      assert.equal(prize.style.filter, equipmentFinish(item));
    }
    for (const [id, finish, previous] of [["amber_amaburst", "amber", "flare_amaburst"], ["celestial_phunnel", "celadon", "moon_phunnel"]]) {
      const item = DB.equipById[id], art = equipmentProductArt(id);
      assert.equal(item.finish, finish);
      assert.equal(imageOf(art).src, imageOf(equipmentProductArt(equipmentBaseArt(item))).src);
      assert(art.style.filter && art.style.filter !== equipmentFinish(DB.equipById[previous]));
      assert.equal(art.style.filter, equipmentFinish(item));
    }
    assert.equal(equipmentProductArt("missing-equipment"), null);
    const readText = node => node.textContent ?? node.children.map(readText).join("");
    const comparison = (id, base) => readText(equipmentGuide(DB.equipById[id], base));
    assert(comparison("amber_amaburst", "amaburst_hms").includes("仕上がり補正 +0 → +2"));
    assert(comparison("celestial_phunnel", "moon_phunnel").includes("満量時の補正味+28・持続+21（12g比）"));
    assert(comparison("celestial_phunnel", "moon_phunnel").includes("提供後の冷え方×0.86 → ×0.82"));
    assert(comparison("flare_amaburst", "amaburst_hms").includes("炭の交換時間×1.00 → ×0.75"));
    assert(comparison("moon_phunnel", "kumogama_phunnel").includes("満量時の補正味+24・持続+18（12g比）"));
    assert(comparison("moon_phunnel", "kumogama_phunnel").includes("提供後の冷え方×0.92 → ×0.86"));
    assert(comparison("aurora_lotos", "lotos_plus").includes("調整中のぶれ×0.65 → ×0.45"));
  } finally {
    globalThis.document = previousDocument;
    if (previousNode === undefined) delete globalThis.Node; else globalThis.Node = previousNode;
    DB.manifest = previousManifest;
  }
}
console.log("PASS equipment artwork: 10 basic/pro items, 6 workshop IDs/finishes, 8 stands in shop and lottery, unknown-item fallback");


// 1. 品目: 価格・最初に並ぶ店の章・種類。旧パイプは廃止品のまま（旧セーブの返金処理が毎回のロードで使う）。
const UPGRADES = {
  amber_amaburst: { type: "hms", price: 5000, chapter: 1, base: "amaburst_hms", stability: 2, width: 1.00 },
  frost_silicone: { type: "bowl", price: 12000, chapter: 2, base: "silicone_bowl", capacity: 14, width: 1.08 },
  flare_amaburst: { type: "hms", price: 15000, chapter: 2, base: "amaburst_hms", stability: 3, width: 1.02 },
  moon_phunnel: { type: "bowl", price: 22000, chapter: 3, base: "kumogama_phunnel", capacity: 18, width: 1.15 },
  crown_lid: { type: "hms", price: 26000, chapter: 3, base: "winkwink_hagal", stability: 6, width: 1.12 },
  obsidian_straight: { type: "bowl", price: 34000, chapter: 4, base: "suyaki_hagal", capacity: 20, width: 1.06 },
  celestial_phunnel: { type: "bowl", price: 35000, chapter: 4, base: "moon_phunnel", capacity: 19, width: 1.18 },
  aurora_lotos: { type: "hms", price: 40000, chapter: 4, base: "lotos_plus", stability: 8, width: 1.10 },
};
const ITEMS = {
  ...UPGRADES,
  kumogama_phunnel: { type: "bowl", price: 9800, chapter: 2 },
  stand_stainless: { type: "homeware", price: 30000, chapter: 2, xp: 7 },
  lotos_plus: { type: "hms", price: 14000, chapter: 3 },
  stand_walnut: { type: "homeware", price: 100000, chapter: 3, xp: 8 },
  stand_custom: { type: "homeware", price: 300000, chapter: 3, xp: 9 },
};
for (const [id, want] of Object.entries(ITEMS)) {
  const e = DB.equipById[id];
  assert(e, `${id} がある`);
  assert.equal(e.type, want.type, `${id} の種類`);
  assert.equal(e.buy_price, want.price, `${id} の価格`);
  assert.equal(e.price, want.price);
  assert.equal(e.sell_price, want.price / (UPGRADES[id] ? 5 : 2), `${id} の買い取り価格`);
  assert.equal(e.chapter_min, want.chapter);
  assert(!e.unsellable && !e.deprecated, `${id} は所持・売却できる`);
  for (const stock of [1, 2, 3, 4]) {
    assert.equal(forSale(e, stock), stock >= want.chapter, `${id} @ 品揃え${stock}`);
  }
  if (want.xp) assert.equal(e.home_xp, want.xp);
}
// 炭は消耗品（COAL01〜05）: 1箱ずつ買い、売れない。PRO は第3章から全部の店に並び、第3章の間は新発売。
const COALS = {
  flat_charcoal: { price: 1000, chapter: 1, pro: false },
  cube_charcoal: { price: 1000, chapter: 1, pro: false },
  dense_flat_charcoal: { price: 2000, chapter: 3, pro: true, name: "〈残照〉フラット炭PRO" },
  dense_cube_charcoal: { price: 2000, chapter: 3, pro: true, name: "〈熾火〉キューブ炭PRO" },
};
for (const [id, want] of Object.entries(COALS)) {
  const e = DB.equipById[id];
  assert(e, `${id} がある`);
  assert.equal(e.type, "charcoal");
  assert.equal(e.buy_price, want.price, `${id} は1箱${want.price}円`);
  assert.equal(e.chapter_min, want.chapter, `${id} の章`);
  assert(e.unsellable && !e.sell_price, `${id} は売れない`);
  assert.equal(!!e.new_release, want.pro, `${id} の新発売`);
  if (want.name) assert.equal(e.name, want.name);
  // 地元の1階（品揃え1）でも、いまの章が来ていれば並ぶ（炭は全部の店で買える）
  for (const current of [1, 2, 3, 4, 5]) assert.equal(forSale(e, 1, current), current >= want.chapter, `${id} @ 第${current}章の本店`);
}
for (const id of ["pipe_middle", "pipe_high", "pipe_highest"]) {
  assert(DB.equipById[id].deprecated && DB.equipById[id].not_for_sale && !forSale(DB.equipById[id], 99), `${id} は廃止品のまま`);
}
for (const id of [rig.SUMI_RIG, rig.PRO_RIG]) assert(!forSale(DB.equipById[id], 99), `${id} は非売品のまま`);
// 後半に上位のハガル・HMD・炭とシーシャ台が追加される。
const newAt = stock => DB.equipment.filter(e => forSale(e, stock) && !forSale(e, stock - 1)).map(e => e.id);
// フラット炭PRO（旧・高密度フラット炭）は第2章から第3章へ移した（COAL05「PROのやつは3章以降から扱う」）
assert.deepEqual(newAt(2).sort(), ["flare_amaburst", "frost_silicone", "kumogama_phunnel", "stand_stainless", "winkwink_hagal"]);
assert.deepEqual(newAt(3).sort(), ["crown_lid", "dense_cube_charcoal", "dense_flat_charcoal", "lotos_plus", "moon_phunnel", "stand_custom", "stand_walnut"]);
assert.deepEqual(newAt(4).sort(), ["aurora_lotos", "celestial_phunnel", "obsidian_straight"]);

// 2. 制作の性能は表示と計算が一致し、幅は既存の機材の範囲に収まる。
assert.equal(EQUIP_WIDTH_FACTORS.bowl.kumogama_phunnel, EQUIP_THERMAL_SPECS.kumogama_phunnel.widthFactor);
assert.equal(EQUIP_THERMAL_SPECS.kumogama_phunnel.capacity, DB.equipById.kumogama_phunnel.capacity);
assert.equal(EQUIP_WIDTH_FACTORS.hms.lotos_plus, EQUIP_THERMAL_SPECS.lotos_plus.widthFactor);
assert.equal(EQUIP_WIDTH_FACTORS.charcoal.dense_flat_charcoal, EQUIP_THERMAL_SPECS.dense_flat_charcoal.widthFactor);
assert(EQUIP_WIDTH_FACTORS.bowl.kumogama_phunnel < EQUIP_WIDTH_FACTORS.bowl.nightside_premier_hagal, "くじのラストワン賞より控えめ");
assert(EQUIP_WIDTH_FACTORS.hms.lotos_plus < EQUIP_WIDTH_FACTORS.hms.tanukish_lid, "適温幅はタヌキッシュリッドに及ばない");
assert.equal(usesFoil({ equip: { hms: "lotos_plus" } }), false, "ロートスプラスはアルミを張らない");
assert.equal(usesFoil({ equip: { hms: "tanukish_lid" } }), true);
// PRO は立ち上げの火力・反応・焦げが元の炭と同じ。適温が少し広く、以後の冷却が遅く、蒸らしで温まりやすい（COAL02）。
const flat = coalWarmth({ equip: { charcoal: "flat_charcoal" }, place: "triangle" });
const dense = coalWarmth({ equip: { charcoal: "dense_flat_charcoal" }, place: "triangle" });
const cube = coalWarmth({ equip: { charcoal: "cube_charcoal" }, place: "triangle" });
assert.deepEqual(coalTypes({ equip: { charcoal: "dense_flat_charcoal" }, place: "triangle" }), Array(3).fill("dense_flat_charcoal"));
assert.deepEqual({ ...dense, widthFactor: flat.widthFactor, coolFactor: flat.coolFactor, steamFactor: flat.steamFactor }, flat);
assert(Math.abs(dense.coolFactor - .8) < 1e-12);
assert(Math.abs(dense.steamFactor - 1.08) < 1e-12 && flat.steamFactor === 1 && cube.steamFactor === 1);
const denseCube = coalWarmth({ equip: { charcoal: "dense_cube_charcoal" }, place: "triangle" });
assert.deepEqual({ ...denseCube, widthFactor: cube.widthFactor, coolFactor: cube.coolFactor, steamFactor: cube.steamFactor }, cube);
assert(denseCube.coolFactor < cube.coolFactor && denseCube.widthFactor > cube.widthFactor && denseCube.widthFactor < flat.widthFactor);
assert.equal(EQUIP_WIDTH_FACTORS.charcoal.dense_cube_charcoal, EQUIP_THERMAL_SPECS.dense_cube_charcoal.widthFactor);
// 短い蒸らしでも温まる: 同じ秒数なら PRO の方が蒸らし後の温度が高い
{
  const base = { equip: { charcoal: "flat_charcoal" }, place: "triangle", holes: { score: 90 }, heat: { heatPower: 50 }, pack: "normal", mix: { lemon: 12 }, steam: { seconds: 360 } };
  const pro = { ...base, equip: { charcoal: "dense_flat_charcoal" } };
  assert(temperatureAfterSteam(pro, 180) > temperatureAfterSteam(base, 180), "PRO は短い蒸らしでも温まりやすい");
}
assert(Math.abs(dense.widthFactor - 1.06) < 1e-12 && Math.abs(flat.widthFactor - 1.04) < 1e-12);
// 炭の火力・反応・焦げやすさ・煙量は配置分を合算する。
assert.deepEqual([flat.power, flat.pullResponse, flat.burnRisk, flat.smokeBonus], [.9, .94, 0, 0]);
assert(Math.abs(cube.power - 1.13) < 1e-12 && cube.burnRisk === 7.5 && cube.smokeBonus === 6 && cube.pullResponse === 1);
const mixed = coalWarmth({ equip: { charcoal: "flat_charcoal" }, place: "triangle", coalTypes: ["cube_charcoal", "flat_charcoal", "flat_charcoal"] });
assert(Math.abs(mixed.power - 3.13 / 3) < 1e-12 && mixed.burnRisk === 2.5);
assert.equal(coalTypes({ equip: { charcoal: "unknown_coal" } })[0], "flat_charcoal", "知らない炭はフラット扱い");

// 3. 一台の点: 同じ操作なら、高級機材の差は小さい。
function heatResult(picks) {
  const grades = picks.map(pick => HEAT_GRADES[pick]);
  const average = key => grades.reduce((sum, grade) => sum + grade[key], 0) / grades.length;
  return { picks, score: Math.round(average("score")), heatPower: 50 + average("hp"), heatStability: 50 + average("hs"),
    burnRisk: 30 + average("br"), aromaRetention: 55 + average("ar") };
}
function temperatureFor(score, bands) {
  if (score === 100) return bands.center;
  let low = bands.center, high = .999;
  for (let i = 0; i < 50; i++) {
    const mid = (low + high) / 2;
    if (temperatureFitness(mid, bands) > score) low = mid; else high = mid;
  }
  return (low + high) / 2;
}
const STARTER = { bowl: "silicone_bowl", hms: "lotos_hagal", charcoal: "flat_charcoal" };
const PREMIUM = { bowl: "kumogama_phunnel", hms: "lotos_plus", charcoal: "dense_flat_charcoal" };
function craft({ holes, picks, serving, care, steamHits = 1 }, equip, mix) {
  const cs = {
    mode: "tournament", chapter: 1, water: .5, equip: { ...equip }, mix: { ...mix }, pack: "normal", place: "triangle",
    holes: { score: holes, outerEven: holes / 100, innerExcess: 0, total: 22, minimumComplete: true },
    heat: heatResult(picks), steam: { score: 100 - steamHits * 14, hits: steamHits, seconds: 360 },
    environment: { rainy: false, ambientC: 23, humidityPercent: 50 },
    steamPrediction: { precision: .2, offset: 0, transfer: 1 }, careHistory: [],
  };
  cs.mixInfo = evaluateMix(cs);
  const bands = temperatureBands(cs), temp = temperatureFor(serving, bands);
  cs.pull = { temp, pulls: 3, ...pullResult(temp, 3, 0, bands, 3) };
  cs.careHistory = care.map((score, index) => {
    const t = temperatureFor(score, bands);
    return { round: index + 1, temp: t, pulls: 1, ...pullResult(t, 1, 0, bands, 2) };
  });
  return cs;
}
const scenarios = {
  precise: { holes: 98, picks: ["just", "just", "just"], serving: 100, care: [100, 100], steamHits: 0 },
  careful: { holes: 88, picks: ["just", "just", "pre"], serving: 90, care: [85, 86] },
  rough: { holes: 64, picks: ["pre", "pre", "early"], serving: 68, care: [62, 58], steamHits: 3 },
  unattended: { holes: 98, picks: ["just", "just", "just"], serving: 100, care: [25, 25], steamHits: 0 },
};
const LEMON12 = { lemon: 9, mint: 3 }, LEMON16 = { lemon: 12, mint: 4 };
function score(name, equip, mix, { mastered = false, prepared = false } = {}) {
  const s = core.newGame();
  s.owned.push(...Object.values(equip));
  s.flavorMastery = mastered ? { lemon: 60, mint: 60 } : {};
  if (prepared) { s.rehearsal = "great"; s.flags._last_night = "practice"; }
  const cs = finalize(craft(scenarios[name], equip, mix));
  return { total: cs.total, rank: outcomeOf(cs.total).rank, quality: cs.stats.craftQuality };
}
const report = {};
for (const name of Object.keys(scenarios)) {
  const starter = score(name, STARTER, LEMON12), premium = score(name, PREMIUM, LEMON16);
  report[name] = { starter: starter.total, premium: premium.total, gain: Math.round((premium.total - starter.total) * 10) / 10 };
  assert(premium.total >= starter.total, `${name}: 高級機材で下がらない`);
  assert(premium.total - starter.total <= 2, `${name}: 同じ操作なら機材の差は総合2点以内（${report[name].gain}）`);
}
assert.equal(score("precise", STARTER, LEMON12).rank, 1, "初期装備・Lv.1でも丁寧な操作で勝てる");
assert.notEqual(score("careful", PREMIUM, LEMON16).rank, 1, "高級機材だけで、準備なしの惜しい一台を勝ちに変えない");
for (const name of ["rough", "unattended"]) {
  assert.notEqual(score(name, PREMIUM, LEMON16, { mastered: true, prepared: true }).rank, 1,
    `${name}: 最大装備・最大熟練・準備でも粗い操作／調整放棄は埋め切らない`);
}
// ロートスプラスの仕上がり補正は表示どおり +2（ロートス2 → 4）。
const stability = hms => computeShisha({ ...craft(scenarios.careful, { ...STARTER, hms }, LEMON12) }).heatStability;
assert.equal(stability("lotos_plus") - stability("lotos_hagal"), 2, "熱安定の差は表示の +2");

// くじにも並ぶ上位機材。比較表示と同じ適温幅を実際の一台で試す。
core.newGame(); // 直前の最大熟練・前日準備を持ち越すと、第1章の比較が両方とも100点になる。
for (const [id, want] of Object.entries(UPGRADES)) {
  const item = DB.equipById[id], spec = equipSpecOf(id);
  assert.equal(item.family, DB.equipById[want.base].family);
  assert.equal(EQUIP_WIDTH_FACTORS[want.type][id], want.width);
  assert.equal(spec.widthFactor, want.width);
  const { rows } = compareEquipment(id, want.base);
  assert.equal(rows.find(r => r.label === "適温帯の広さ").tone, "easy");
  const makeCup = piece => craft(scenarios.careful, { ...STARTER, [want.type]: piece }, LEMON12);
  const base = makeCup(want.base), upgraded = makeCup(id);
  const before = temperatureBands(base), after = temperatureBands(upgraded);
  // 月白→天空の小さな幅の差でも整数点に表れるよう、広がった部分の高温側2/3を試す。
  const edge = (before.ideal[1] + 2 * after.ideal[1]) / 3;
  const oldPull = pullResult(edge, 3, 0, before), newPull = pullResult(edge, 3, 0, after);
  assert(!oldPull.inZone && newPull.inZone && newPull.score > oldPull.score, `${id} で同じ温度が適温に入る`);
  if (want.type === "bowl") {
    assert.equal(item.capacity, want.capacity);
    assert.equal(spec.capacity, want.capacity);
    assert(equipmentUse(item).use.includes(`${want.capacity}g`));
    const small = computeShisha(upgraded);
    assert.deepEqual(small, computeShisha(base), `${id} は同じ葉量・同じ操作精度なら一律加点しない`);
    const full = computeShisha(craft(scenarios.careful, upgraded.equip, { lemon: want.capacity }));
    const twelve = computeShisha(craft(scenarios.careful, upgraded.equip, { lemon: 12 }));
    assert.equal(full.taste - twelve.taste, (want.capacity - 12) * 4);
    assert.equal(full.duration - twelve.duration, (want.capacity - 12) * 3);
  } else {
    assert(equipmentUse(item).use.includes(`熱安定+${want.stability}`));
    assert.equal(spec.stabilityBonus, want.stability);
    assert.equal(stability(id) - stability("amaburst_hms"), want.stability);
  }
  // どちらにも同じ温度で提供・調整を行い、適温の差が大会の最終点にも届くことを確認。
  function finishAtEdge(cup, bands, pull) {
    cup.chapter = want.chapter;
    cup.pull = { ...cup.pull, temp: edge, ...pull };
    cup.careHistory = cup.careHistory.map(care => ({ ...care, temp: edge, ...pullResult(edge, 1, 0, bands, 2) }));
    return finalize(cup).total;
  }
  assert(finishAtEdge(upgraded, after, newPull) > finishAtEdge(base, before, oldPull), `${id} の提供・調整・総合点`);
  if (["frost_silicone", "obsidian_straight", "aurora_lotos"].includes(id)) {
    assert(handlingFactor(upgraded, "wobbleRate") < handlingFactor(base, "wobbleRate"), item.name);
  }
  if (["moon_phunnel", "celestial_phunnel", "crown_lid", "obsidian_straight"].includes(id)) {
    assert(careCoolingRate(upgraded) < careCoolingRate(base), item.name);
  }
}
assert.equal(isSuyakiBowl("celestial_phunnel"), false, "19gの天空はタヌキッシュリッドを装備できる");
assert.equal(isSuyakiBowl("obsidian_straight"), true, "20gの制限はそのまま");
for (const [id, exchangeTime] of [["amber_amaburst", 1], ["flare_amaburst", .75]]) {
  const direct = gearSample("suyaki_hagal", id);
  assert.equal(temperatureAfterSteam(direct, 480), temperatureAfterSteam(strong, 480));
  assert.equal(heatDelta(direct, .15), heatDelta(strong, .15));
  assert.equal(handlingFactor(direct, "exchangeTime"), exchangeTime);
}
assert.equal(handlingFactor(gearSample("obsidian_straight", "crown_lid"), "exchangeTime"), 1);

// 同じ12g・同じ天候・同じ上げ吸いを通す。配合はg比で連続して効き、メーカー名だけでは発動しない。
const make = (bowl, mix = { white_gummy_bear: 12 }) => ({ mode: "tournament", equip: { ...STARTER, bowl }, mix, steamSeconds: 480 });
const silicone = make("silicone_bowl"), standard = make("hagal_80beat");
assert(temperatureAfterSteam(silicone) < temperatureAfterSteam(standard));
assert(heatDelta(silicone, .15) < heatDelta(standard, .15) * .8);
assert(Math.abs(heatDelta(silicone, -.15)) < Math.abs(heatDelta(standard, -.15)));
const width = cs => temperatureBands(cs).ideal[1] - temperatureBands(cs).ideal[0];
assert(width(silicone) > width(standard), "得意な低温の葉ではシリコンが80beatより広い");
assert(width(make("silicone_bowl", { vanilla: 12 })) < width(make("hagal_80beat", { vanilla: 12 })));
for (const id of ["silicone_bowl", "frost_silicone"]) {
  for (const leaf of ["white_gummy_bear", "red_gummy_bear", "mountain_mist", "peppermint_shake", "death_by_ice"]) {
    assert.equal(temperatureBands(make(id, { [leaf]: 12 })).delicateShare, 1, leaf);
  }
  for (const grams of [0, 1, 3, 6, 12]) {
    const cup = make(id, { red_gummy_bear: grams, vanilla: 12 - grams });
    const bands = temperatureBands(cup);
    assert(Math.abs(bands.delicateShare - grams / 12) < 1e-9);
    assert.equal(bowlAromaBonus(cup), 0, "選ぶだけでは加点しない");
    cup.pull = { temp: bands.optimal[0], score: 90, inZone: true };
    assert(Math.abs(bowlAromaBonus(cup) - 4 * grams / 12) < 1e-8);
    cup.pull.temp = bands.center;
    assert.equal(bowlAromaBonus(cup), 0);
    cup.pull = { temp: bands.ideal[0] - .001, score: 65, inZone: false };
    assert.equal(bowlAromaBonus(cup), 0);
  }
}
for (const id of ["kumogama_phunnel", "moon_phunnel", "celestial_phunnel"]) {
  const cloud = make(id);
  cloud.pull = { temp: temperatureBands(cloud).center, score: 100, inZone: true };
  assert.equal(bowlAromaBonus(cloud), 0, "最初の調整が必要");
  cloud.careHistory = [{ ...cloud.pull }];
  assert.equal(bowlAromaBonus(cloud), 4);
  cloud.careHistory[0].inZone = false;
  assert.equal(bowlAromaBonus(cloud), 0);
}
for (const bowl of DB.equipment.filter(e => e.id.startsWith("suyaki_"))) {
  const cup = make(bowl.id);
  assert.equal(width(cup), width(make("suyaki_hagal")), bowl.name);
  assert(careStartTemp({ ...cup, careRound: 1, pull: { temp: .6 } }) > careStartTemp({ ...standard, careRound: 1, pull: { temp: .6 } }));
}
const careCoal = { ...standard, coalTypes: ["flat_charcoal", "flat_charcoal", "flat_charcoal"] };
const oldBands = temperatureBands(careCoal);
careCoal.coalTypes[0] = "dense_flat_charcoal";
assert(temperatureBands(careCoal).equipWidth > oldBands.equipWidth && careCoolingRate(careCoal) < 1, "置いた炭を変えると予測と温度帯も変わる");
const player = core.newGame();
player.owned.push("suyaki_rei", "suyaki_samechan");
assert.equal(giftBowlEffect(make("suyaki_rei", { cassis: 3 }))?.bonus, 1);
assert.equal(giftBowlEffect(make("suyaki_rei", { cassis: 2, rose: 10 })), null);
assert.equal(giftBowlEffect(make("suyaki_samechan", { cassis: 12 })), null);

// 4. 所持と装備を区別。作り始めた一台にだけ、その時の装備と効果を引き継ぐ。
{
  const { newSession } = await import("../js/craft/session.js");
  const { rigPerformance } = await import("../js/craft/rig-performance.js");
  const player = core.newGame();
  player.owned.push(rig.SUMI_RIG);
  assert.equal(newSession("home").equip.rig, rig.SUMI_RIG);
  assert.equal(newSession("tournament").equip.rig, rig.PRO_RIG);
  assert(!player.owned.includes(rig.PRO_RIG), "支給の公式台は持ち帰らない");
  player.owned.push("stand_walnut", "stand_custom");
  player.equip.rig = "stand_walnut";
  const cup = newSession("tournament");
  assert.equal(newSession("home").equip.rig, "stand_walnut");
  player.equip.rig = "stand_custom";
  assert.equal(cup.equip.rig, "stand_walnut", "開始時の台を途中で変えない");
  assert.equal(newSession("tutorial").equip.rig, undefined, "店の台で行うレッスンには自前の台の効果を持ち込まない");
  assert.equal(newSession("rehearsal").equip.rig, "stand_custom");
  for (const item of DB.equipment.filter(e => e.base === "stand_custom")) {
    assert.equal(rigPerformance(item.id), rigPerformance("stand_custom"), item.name);
  }
}

// 装備を指定しない家シーシャは一番伸びる台を使い、経験値は台ごとの値。
let s = core.newGame();
assert.equal(rig.homeRig(), null);
s.owned.push(rig.SUMI_RIG);
assert.deepEqual([rig.homeRig().id, rig.homeRig().xp, rig.homeRig().growth], [rig.SUMI_RIG, 6, .5]);
s.owned.push("stand_stainless");
assert.deepEqual([rig.homeRig().id, rig.homeRig().xp], ["stand_stainless", 7]);
s.owned.push(rig.PRO_RIG);
assert.deepEqual([rig.homeRig().id, rig.homeRig().xp, rig.homeRig().growth], [rig.PRO_RIG, 7.5, .75], "くじの大会公式モデルはステンレスより上");
s.owned.push("stand_custom", "stand_walnut");
assert.deepEqual([rig.homeRig().id, rig.homeRig().xp], ["stand_custom", 9]);
assert.equal(rig.homeRigXp("kumogama_phunnel"), 0, "台でない機材は経験値0");
assert.match(equipmentUse(DB.equipById.stand_custom).use, /経験値9/);
assert.match(equipmentUse(DB.equipById.stand_custom).caution, /針の往復時間＋10%.*減点−40%/);
s.stamina = 80; s.slot = 2;
s.flavorStock = { lemon: 24 };
const offered = home.homeShishaOffer();
assert.equal(offered?.id, "stand_custom");
const before = s.flavorMastery.lemon || 0;
const result = home.applyHomeShisha({ lemon: 12 }, offered);
assert(result, "家シーシャができる");
assert.equal((s.flavorMastery.lemon || 0) - before, 9, "特注台は1回で経験値9");
assert.match(home.homeShishaDialogue(result, offered, () => 0).lines[0].text, /特注の台/);
// 二重付与しない・SAVE/LOADで台と経験値を保つ。
assert.equal(home.applyHomeShisha({ lemon: 12 }, offered), null, "同じ夜に二度は付与しない");
core.save();
s = core.load();
core.setState(s);
assert.equal(s.flavorMastery.lemon, before + 9);
assert.equal(s.owned.filter(id => id === "stand_custom").length, 1, "台はSAVE/LOADで1台のまま");
assert.equal(rig.homeRig().id, "stand_custom");
// 卓上台・大会公式モデルの経験値は従来どおり（6 / 7.5）。
for (const [id, xp] of [[rig.SUMI_RIG, 6], [rig.PRO_RIG, 7.5]]) {
  const value = core.newGame();
  value.owned.push(id); value.stamina = 80; value.slot = 2; value.flavorStock = { mint: 12 };
  const gained = home.applyHomeShisha({ mint: 12 }, rig.homeRig());
  assert(gained);
  assert.equal(value.flavorMastery.mint, xp, `${id} は経験値${xp}`);
}

// 自分の台を持つまでは大会の支給台。ミャアは家でだけ使えて、手動では選べない。
{
  const { equippedRigId, ownedRigIds } = await import("../js/core/home-rig-pick.js");
  let player = core.newGame();
  assert.equal(equippedRigId(player), rig.PRO_RIG);
  assert(!player.owned.includes(rig.PRO_RIG));
  player.owned.push(rig.SUMI_RIG);
  assert.equal(equippedRigId(player), rig.PRO_RIG);
  assert.deepEqual(ownedRigIds(player.owned), []);
  const models = DB.equipment.filter(e => e.type === "homeware" && e.id !== rig.SUMI_RIG).map(e => e.id);
  player.owned.push(...models);
  assert.deepEqual(ownedRigIds([...player.owned, ...models]), models, "購入・くじの台を重複なく選べる");
  assert.equal(equippedRigId(player), "stand_custom", "未指定なら熟練度の伸びが最大の台");
  for (const id of models) {
    player.equip.rig = id;
    core.save({ force: true, quiet: true });
    player = core.load();
    assert.equal(player.equip.rig, id);
    assert.equal(equippedRigId(player), id);
    assert.equal(rig.homeRig().id, id, "家でも同じ台を使う");
    assert.equal(rig.homeRig().xp, DB.equipById[id].home_xp);
  }
  player.owned = player.owned.filter(id => id !== "stand_stainless");
  for (const id of [rig.SUMI_RIG, "stand_stainless", "missing", player.equip.bowl]) {
    player.equip.rig = id;
    core.save({ force: true, quiet: true });
    player = core.load();
    assert(!Object.hasOwn(player.equip, "rig"), `不正な装備 ${id} は残さない`);
    assert.equal(equippedRigId(player), "stand_custom");
  }
}

// 限定色も通常の機材同様に装備・保存・次周引き継ぎ・売却ができる。
{
  const { buildCarryPackage } = await import("../js/core/carry.js");
  let player = core.newGame();
  player.owned.push(...colors.map(([id]) => id));
  for (const [id] of colors) {
    const type = DB.equipById[id].type;
    const choice = equipmentChoices(player, type).options.find(o => o.value === id);
    assert(choice && !choice.disabled, id);
    player.equip[type] = id;
    assert.equal(sellEquipment(id), false);
  }
  core.save({ force: true, quiet: true });
  player = core.load();
  const carried = buildCarryPackage(player);
  assert.equal(carried.equip.bowl, "ruby_straight");
  assert.equal(carried.equip.hms, "indigo_lid");
  for (const [id, , sell] of colors) {
    assert(carried.owned.includes(id));
    delete player.equip[DB.equipById[id].type];
    const money = player.money;
    assert.equal(sellEquipment(id), true);
    assert.equal(player.money, money + sell);
  }
}
// 調整の炭替えは蓋を外した台を重ねて見せる。どのハガル・ヒーマネ・台・炭の組み合わせでも絵が欠けない。
{
  const { swapArt } = await import("../js/craft/served-art.js");
  // 画像を取り出さない checkout（CI の quick）でも確かめられるよう、Git に登録された名前で見る
  const dir = "remake/img/ui/served/";
  const tracked = new Set(execFileSync("git", ["ls-files", "--", dir], { cwd: new URL("../../", import.meta.url), encoding: "utf8" }).split("\n"));
  const ids = type => DB.equipment.filter(item => item.type === type).map(item => item.id);
  const seen = new Set();
  for (const bowl of ids("bowl")) for (const hms of ids("hms")) for (const charcoal of ids("charcoal")) for (const coalCount of [3, 4]) {
    const { base, open, closed } = swapArt("c_station", { equip: { bowl, hms, charcoal }, coalCount });
    for (const key of [base, open, closed]) if (!seen.has(key)) {
      seen.add(key);
      assert(tracked.has(`${dir}${key}.webp`), `調整の絵が無い: ${key}（${bowl}＋${hms}＋${charcoal}）`);
    }
  }
  assert(seen.size > 20);
}
console.log(JSON.stringify({ sameOperationTotals: report }, null, 2));
console.log("PASS premium equipment: shop tiers, honest specs, small craft differences, home stands' mastery XP, save/load");
