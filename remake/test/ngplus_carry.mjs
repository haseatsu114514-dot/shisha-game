// node remake/test/ngplus_carry.mjs
// NG+（Issue #1228）: 旧セーブの移行、state/flag の引き継ぎ分類の網羅、引き継ぎパッケージの抽出。
import assert from "node:assert/strict";
import fs from "node:fs";

const store = new Map();
globalThis.localStorage = {
  getItem: (k) => (store.has(k) ? store.get(k) : null),
  setItem: (k, v) => { store.set(k, String(v)); },
  removeItem: (k) => { store.delete(k); },
  clear: () => store.clear(),
};
globalThis.sessionStorage ??= globalThis.localStorage;

const core = await import("../js/core/state.js");
const carry = await import("../js/core/carry.js");
const { MAX_MONEY } = await import("../js/core/rules.js");
const { SCHEMA, SAVE_KEY, SAVE_SLOTS, newState, load, save, loadFromSlot } = core;
const { STATE_KEY_RULES, FLAG_EXACT_RULES, FLAG_FAMILY_RULES, GIFT_EQUIPMENT_IDS, KEEPSAKE_ORIGINS,
  buildCarryPackage } = carry;

assert.equal(carry.classifyFlag("_shift_mix_citrus"), "progression");
assert.equal(carry.flagVerdict("_shift_mix_citrus"), "reset");
assert.equal(carry.flagVerdict("seenDemo"), "carry");
{
  const s = core.newState();
  s.flags._shift_mix_citrus = 0;
  s.flags._shift_mix_double_apple = 1;
  const pkg = buildCarryPackage(s);
  assert.equal("_shift_mix_citrus" in pkg.flags, false);
  assert.equal("_shift_mix_double_apple" in pkg.flags, false);
}

const root = new URL("../../", import.meta.url);
const copy = (v) => JSON.parse(JSON.stringify(v));

// 友情を選んだ記録と自主来店の印は、今の周回にだけ残る。
{
  const s = newState();
  const records = { _friend_mashiro: "person", _spot_guide_minto: "progression" };
  for (const [key, category] of Object.entries(records)) {
    s.flags[key] = true;
    assert.equal(carry.classifyFlag(key), category);
  }
  const pkg = buildCarryPackage(s);
  for (const key of Object.keys(records)) {
    assert.equal(s.flags[key], true);
    assert.equal(key in pkg.flags, false);
  }
}

// ---------------------------------------------------------------- A. SCHEMA 39 と後方互換
{
  assert.equal(SCHEMA, 39);
  // 第2章の準備も同じ在庫を使っていた。配合を支給用のキーへ移し、旧試作だけを片付ける。
  for (const { key } of SAVE_SLOTS) {
    const mix = { mint: 6, lemon: 6 };
    const effects = { chai: { bonus: 20, remaining: 1 }, gum: { bonus: 10, remaining: 2 }, apple: { bonus: 50, remaining: 1 } };
    const old = {
      ...newState(), schema: 38, chapter: 2, day: 20, consumableEffects: effects,
      staffPractice: { day: "2:20", used: { mint: 4 } }, flavorStock: { mint: 17 }, flavorMastery: { mint: 9 },
      visitedDay: { tonari_practice: 20, tonari_strawberry: 19, tonari_baito: 20 },
      flags: {
        _ch2_read_ch2_strawberry_sample: true, _ch2_strawberry_sample_given: true, _ch2_strawberry_trial: "hot",
        "_mastery_practice_2:20_self": true, "_mastery_practice_2:20_early": true,
        _craft_practice_runs: [{ kind: "early", mix }, { kind: "self", mix }],
        _craft_last_preparation: {
          '[1,true,"self"]': { mix }, '[2,true,"strawberry_trial"]': { mix },
          '[2,true,"early"]': { mix }, '[2,true,"midcheck"]': { mix }, '[2,false,"rehearsal"]': { mix },
        },
      },
    };
    localStorage.setItem(key, JSON.stringify(old));
    const upgraded = loadFromSlot(key);
    assert.equal(upgraded.schema, SCHEMA);
    assert(core.saveToSlot(key));
    const restored = loadFromSlot(key);
    assert.deepEqual(restored.consumableEffects, effects);
    assert.deepEqual(restored.visitedDay, { tonari_baito: 20 });
    assert(!("staffPractice" in restored));
    assert.equal(restored.flavorStock.mint, 17);
    assert.equal(restored.flavorMastery.mint, 9);
    assert.equal(restored.flags._ch2_read_ch2_strawberry_sample, true);
    assert.equal(restored.flags["_mastery_practice_2:20_early"], true);
    for (const flag of ["_ch2_strawberry_sample_given", "_ch2_strawberry_trial", "_mastery_practice_2:20_self"])
      assert(!(flag in restored.flags));
    assert.deepEqual(restored.flags._craft_practice_runs, [{ kind: "early", mix }]);
    assert.deepEqual(restored.flags._craft_last_preparation, {
      '[2,false,"early"]': { mix }, '[2,false,"midcheck"]': { mix }, '[2,false,"rehearsal"]': { mix },
    });
  }
  const oldBag = { ...newState(), schema: 36, ramuneStock: { sugoi_ramune: 2 } };
  delete oldBag.consumableEffects;
  localStorage.setItem(SAVE_KEY, JSON.stringify(oldBag));
  const upgradedBag = load();
  assert.deepEqual(upgradedBag.ramuneStock, { sugoi_ramune: 2 });
  assert.deepEqual(upgradedBag.consumableEffects, {});
  upgradedBag.schema = 37;
  upgradedBag.consumableEffects = { gum: 999, chai: 20, other: 10 };
  localStorage.setItem(SAVE_KEY, JSON.stringify(upgradedBag));
  const migratedBag = load();
  assert.deepEqual(migratedBag.consumableEffects, { chai: { bonus: 20, remaining: 1 } });
  migratedBag.consumableEffects = {
    gum: { bonus: 10, remaining: 3 }, chai: { bonus: 20, remaining: 0 }, apple: { bonus: 50, remaining: 2 },
  };
  localStorage.setItem(SAVE_KEY, JSON.stringify(migratedBag));
  assert.deepEqual(load().consumableEffects, { apple: { bonus: 50, remaining: 2 } });
  const newlyMigratedSource = newState();
  newlyMigratedSource.schema = 28;
  newlyMigratedSource.trpg.cleared = { "ordinary-cup": { ending: "test", plays: 1, chapter: 2, day: 4, gm: "sai", participants: ["hajime"] } };
  localStorage.setItem(SAVE_KEY, JSON.stringify(newlyMigratedSource));
  const migrated = load();
  assert.equal(migrated.schema, SCHEMA);
  assert.deepEqual(migrated.trpg.cleared, newlyMigratedSource.trpg.cleared, "28からリプレイを作り足さない");
  delete newlyMigratedSource.ramuneStock;
  delete newlyMigratedSource.shishaShopSpend;
  newlyMigratedSource.schema = 32;
  localStorage.setItem(SAVE_KEY, JSON.stringify(newlyMigratedSource));
  const previous = load();
  assert.deepEqual(previous.ramuneStock, {});
  assert.equal(previous.shishaShopSpend, 0);
  // 31: 限定台くじのくじ券（KJ05・1枚で1回10,000円）とアワードの無料券（#4619・くじごとの枚数）を、どのくじにも使える1つのくじ券
  // （1枚500円分・GCH25）にまとめる。昔の1枚の値打ち＝その時の1回の値段÷500円（くじ券20・シーシャくじ1・機材くじ2・特注台くじ10）。
  // 無料券の限定台くじと知らないIDは数えない
  const tickets = newState();
  tickets.schema = 30;
  tickets.kujiTickets = 2;
  tickets.kujiFree = { g1000: 3, g3000: 3, g10000: 1, g20000: 4, nope: 2 };
  localStorage.setItem(SAVE_KEY, JSON.stringify(tickets));
  let ticketSave = load();
  assert.equal(ticketSave.kujiTickets, 59, "2×20＋3×1＋3×2＋1×10");
  assert(!("kujiFree" in ticketSave), "無料券は別に残さない");
  tickets.kujiTickets = 60;
  tickets.kujiFree = {};
  localStorage.setItem(SAVE_KEY, JSON.stringify(tickets));
  const converted = load();
  assert.equal(converted.kujiTickets, 1200, "旧券60枚→1,200枚。換算分は新規獲得の上限（999）で切り捨てない（#4775）");
  localStorage.setItem(SAVE_KEY, JSON.stringify(converted));
  assert.equal(load().kujiTickets, 1200, "換算・再保存した後も再読込で1,200枚のまま（#4775）");
  tickets.schema = 30;
  tickets.kujiTickets = 0;
  tickets.kujiFree = { g10000: 12 };
  localStorage.setItem(SAVE_KEY, JSON.stringify(tickets));
  assert.equal(load().kujiTickets, 120, "旧無料券（ドバイ）12枚→120枚（#4775）");
  tickets.schema = 31;
  tickets.kujiTickets = 7;
  localStorage.setItem(SAVE_KEY, JSON.stringify(tickets));
  assert.equal(load().kujiTickets, 7, "31からは枚数のまま");
  // 32: 炭は消耗品（COAL01）。持っていた炭は1種類につき1箱分の個数（細かい確認は coal_stock.mjs）
  assert.deepEqual({ ...load().coalStock }, Object.fromEntries(["flat_charcoal"].filter((id) => tickets.owned.includes(id)).map((id) => [id, 54])));
  const fresh = newState();
  assert.equal(fresh.cycle, 1);
  assert.equal(typeof fresh.cycleId, "string");
  assert.ok(fresh.cycleId.length > 0);
  assert.deepEqual(fresh.cycleStartStats, { technique: 10, sense: 10, guts: 10, charm: 10, insight: 10 });
  assert.equal(fresh.carryOptions, null);

  const legacy = () => {
    const s = copy(newState());
    s.schema = 21;
    for (const k of ["cycle", "cycleId", "cycleStartStats", "carryOptions"]) delete s[k];
    s.money = 12345;
    s.stats.technique = 42;
    s.flags = { _ch1_mid: true };
    s.affinity = { minto: 7 };
    s.lovers = ["minto"];
    s.chapter = 2;
    s.day = 5;
    s.tokyoVisits = {
      version: 1,
      plans: [{
        id: "minto-33", characterId: "minto", status: "staying",
        arrivalDay: 33, returnDay: 35,
        meetup: { id: "d33-noon", day: 33, slot: 0 },
        date: { id: "d34-night", day: 34, slot: 1 },
        met: true, dateDone: false,
      }],
      offers: {}, closedSlots: ["d33-noon"], chats: { minto: "3-33" },
    };
    s.flavorMastery = { fruit: 3 };
    s.flavorLessons = ["minto_fruit"];
    s.flavorStock = { double_apple: 37 };
    s.staffPractice = { day: "2-5", used: { double_apple: 4 } };
    return s;
  };
  const checkMigrated = (s) => {
    assert.equal(s.schema, SCHEMA);
    assert.equal(s.cycle, 1);
    assert.ok(typeof s.cycleId === "string" && s.cycleId.length > 0);
    assert.deepEqual(s.cycleStartStats, { technique: 10, sense: 10, guts: 10, charm: 10, insight: 10 });
    assert.equal(s.carryOptions, null);
    assert.equal(s.money, 12345);
    assert.equal(s.stats.technique, 42);
    assert.equal(s.flags._ch1_mid, true);
    assert.deepEqual(s.affinity, { minto: 7, sumi: 9, tsumugi: 9 });
    assert.deepEqual(s.lovers, ["minto"]);
    assert.equal(s.chapter, 2);
    assert.equal(s.day, 5);
    const original = legacy();
    assert(!("staffPractice" in s));
    for (const k of ["tokyoVisits", "flavorMastery", "flavorLessons", "flavorStock"]) {
      assert.deepEqual(s[k], original[k], `schema 21 の ${k} を保持する`);
    }
  };

  localStorage.setItem(SAVE_KEY, JSON.stringify(legacy()));
  const loaded = load();
  checkMigrated(loaded);

  // 冪等性: 保存して読み直しても周回IDは変わらない
  const id = loaded.cycleId;
  save();
  assert.equal(load().cycleId, id);

  // 手動枠
  const slotKey = SAVE_SLOTS[1].key;
  localStorage.setItem(slotKey, JSON.stringify(legacy()));
  checkMigrated(loadFromSlot(slotKey));

  // スキーマ22の周回データは維持し、第4回既読なら味の話の未取得分だけ補う。
  const prior = copy(newState());
  prior.schema = 22;
  prior.cycle = 2;
  prior.cycleId = "kept-cycle-2";
  prior.cycleStartStats.technique = 19;
  prior.story = { naru: 5 };
  prior.flavorLessons = ["ch1_naru_first"];
  prior.flavorMastery = { vanilla: 12 };
  localStorage.setItem(SAVE_KEY, JSON.stringify(prior));
  const upgraded = load();
  assert.equal(upgraded.schema, SCHEMA);
  assert.equal(upgraded.cycle, 2);
  assert.equal(upgraded.cycleId, "kept-cycle-2");
  assert.equal(upgraded.cycleStartStats.technique, 19);
  assert.equal(upgraded.flavorMastery.vanilla, 24);
  assert(upgraded.flavorLessons.includes("ch1_naru_fourth"));
  save();
  const repeated = load();
  assert.equal(repeated.flavorMastery.vanilla, 24);
  assert.equal(repeated.cycleId, "kept-cycle-2");
}

// ---------------------------------------------------------------- B. state キー分類の網羅
{
  // growthは初めて経験値が入る時に作る任意キー。savedAtと同じく初期stateには無い。
  const keys = new Set([...Object.keys(newState()), "savedAt", "growth"]);
  const ruleKeys = new Set(Object.keys(STATE_KEY_RULES));
  for (const k of keys) assert.ok(ruleKeys.has(k), `STATE_KEY_RULES に無いキー: ${k}`);
  for (const k of ruleKeys) assert.ok(keys.has(k), `STATE_KEY_RULES の余分なキー: ${k}`);
  for (const [k, r] of Object.entries(STATE_KEY_RULES)) {
    assert.ok(["carry", "reset", "conditional"].includes(r.verdict), `verdict が不正: ${k}`);
  }
}

// ---------------------------------------------------------------- C. flags 分類の網羅（ソース走査）
{
  const walk = (dir, ext, out = []) => {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      const p = new URL(e.name + (e.isDirectory() ? "/" : ""), dir);
      if (e.isDirectory()) walk(p, ext, out);
      else if (e.name.endsWith(ext)) out.push(p);
    }
    return out;
  };
  const jsFiles = walk(new URL("remake/js/", root), ".js");
  const jsonFiles = walk(new URL("data/", root), ".json");
  const exact = new Set();
  const families = new Set();
  const addExact = (name) => { const n = name.replace(/^!/, ""); if (n) exact.add(n); };
  const addStrings = (text) => { for (const m of text.matchAll(/"([^"]+)"/g)) addExact(m[1]); };
  const SET_METHODS = new Set(["add", "has", "delete", "clear", "get", "set", "keys", "values", "entries",
    "forEach", "size", "length"]);

  // テンプレートリテラル走査: `${}` の入れ子・内側のバッククォート・文字列・コメントに耐える
  const scanTemplates = (src, found) => {
    const skipString = (i, q) => { for (i++; i < src.length && src[i] !== q; i++) if (src[i] === "\\") i++; return i; };
    const template = (i) => { // src[i] === "`"。閉じバッククォートの位置を返す
      let text = "";
      for (i++; i < src.length && src[i] !== "`"; i++) {
        if (src[i] === "\\") { text += src[i + 1] ?? ""; i++; continue; }
        if (src[i] === "$" && src[i + 1] === "{") { i = expr(i + 2); text += "*"; continue; }
        text += src[i];
      }
      found.push(text);
      return i;
    };
    const expr = (i) => { // `${` の直後から、対応する `}` の位置を返す
      for (let depth = 1; i < src.length; i++) {
        const c = src[i];
        if (c === "{") depth++;
        else if (c === "}" && --depth === 0) return i;
        else if (c === "`") i = template(i);
        else if (c === '"' || c === "'") i = skipString(i, c);
      }
      return i;
    };
    for (let i = 0; i < src.length; i++) {
      const c = src[i];
      if (c === "`") i = template(i);
      else if (c === '"' || c === "'") i = skipString(i, c);
      else if (c === "/" && src[i + 1] === "/") { while (i < src.length && src[i] !== "\n") i++; }
      else if (c === "/" && src[i + 1] === "*") { i = src.indexOf("*/", i + 2); if (i < 0) break; i++; }
    }
  };

  for (const f of jsFiles) {
    const src = fs.readFileSync(f, "utf8");
    for (const m of src.matchAll(/(?:setFlag|flag)\(\s*"([^"]+)"/g)) addExact(m[1]);
    for (const m of src.matchAll(/flags\[\s*"([^"]+)"\s*\]/g)) addExact(m[1]);
    for (const m of src.matchAll(/\bflags\.([A-Za-z_$][\w$]*)/g)) if (!SET_METHODS.has(m[1])) addExact(m[1]);
    for (const m of src.matchAll(/[A-Za-z_$]*[Ff]lag\s*:\s*"([^"]+)"/g)) addExact(m[1]);
    for (const m of src.matchAll(/(?:prerequisites|doneKeys)\s*:\s*\[([^\]]*)\]/g)) addStrings(m[1]);
    const templates = [];
    scanTemplates(src, templates);
    for (const t of templates) {
      const first = t.indexOf("*");
      if (t.startsWith("_") && first >= 4 && !t.startsWith("_tokyo_*_*")) families.add(t);
    }
  }
  for (const f of jsonFiles) {
    const src = fs.readFileSync(f, "utf8");
    for (const m of src.matchAll(/"[A-Za-z_]*[Ff]lag[A-Za-z_]*"\s*:\s*"([^"]+)"/g)) addExact(m[1]);
    for (const m of src.matchAll(/"set_flags"\s*:\s*\[([^\]]*)\]/g)) addStrings(m[1]);
    for (const m of src.matchAll(/"(?:prerequisites|doneKeys)"\s*:\s*\[([^\]]*)\]/g)) addStrings(m[1]);
  }

  const exactNames = FLAG_EXACT_RULES.map(([n]) => n);
  assert.equal(new Set(exactNames).size, exactNames.length, "FLAG_EXACT_RULES に重複名がある");
  const exactSet = new Set(exactNames);
  const missing = [...exact].filter((n) => !exactSet.has(n)).sort();
  assert.deepEqual(missing, [], `FLAG_EXACT_RULES に無い flag 参照: ${missing.join(", ")}`);

  const patterns = FLAG_FAMILY_RULES.map(([p]) => new RegExp(`^${p.replace(/[.+?^${}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*")}$`));
  const unmatched = [...families].filter((t) => !patterns.some((re) => re.test(t))).sort();
  assert.deepEqual(unmatched, [], `FLAG_FAMILY_RULES に一致しない動的 flag: ${unmatched.join(", ")}`);
  assert.ok(exact.size > 100, "flag 走査が働いていない");
}

// ---------------------------------------------------------------- D. 引き継ぎパッケージの抽出
{
  const s = newState();
  s.stats.technique = 55;
  s.money = 2_000_000;
  s.ramuneStock = { sugoi_ramune: 1 };
  s.shishaShopSpend = 136_000;
  // 装備枠は残った所持にあるものだけ残るので、hms の lotos_hagal も所持に含める
  s.owned = ["hagal_80beat", "lotos_hagal", "suyaki_minto"];
  s.equip = { bowl: "suyaki_minto", hms: "lotos_hagal" };
  s.keepsakes = ["ryuji_purikura", "minto_first_cheki"];
  s.trpg = { ...(s.trpg ?? {}), stock: ["x"], club: { founded: { chapter: 2, day: 3 }, members: { rio: { chapter: 2, day: 4 } } } };
  s.trpg.cleared = { x: { ending: "rain", plays: 4, firstEndingPlays: { bad: 1, normal: 3, true: 4 } } };
  s.flags = { _gym_member: true, _gym_stamina: 5, _motion_seen_intro: true, _flavor_grape: true, _ch1_cleared: true,
    _craft_last_preparation: { '[1,true,"self"]': { mix: { mint: 12 } } },
    _brand_new_unclassified: true, _kuji_seen: false };
  s.affinity = { minto: 9 };
  s.lovers = ["minto"];
  s.loveLevel = { minto: 3 };
  s._brand_new_unclassified = { value: 123 };
  const before = copy(s);

  const pkg = buildCarryPackage(s);
  const allowed = ["stats", "statXp", "money", "flavors", "flavorStock", "flavorMastery", "flavorLessons",
    "ownRecipes", "goods", "kuji", "kujiTickets", "coalStock", "reel", "best", "owned", "equip", "keepsakes", "trpg", "flags", "ramuneStock", "consumableEffects", "shishaShopSpend"];
  assert.deepEqual(Object.keys(pkg).sort(), [...allowed].sort());
  assert.ok(!("_brand_new_unclassified" in pkg), "未知のトップレベルキーは引き継がない");

  const forbidden = new Set(["affinity", "affinityCarry", "story", "lovers", "loveLevel", "lovePts", "loveCarry",
    "loverSince", "lastDate", "loverEventsSeen", "guilt", "romance", "romanceChoices", "finales", "friendHangouts",
    "met", "contacts", "inbox", "limeRead", "pendingInvite", "notes", "relationshipMemories", "visits", "visitedDay"]);
  const seen = new Set();
  const collect = (v) => {
    if (Array.isArray(v)) v.forEach(collect);
    else if (v && typeof v === "object") for (const [k, x] of Object.entries(v)) { seen.add(k); collect(x); }
  };
  collect(pkg);
  const leaked = [...seen].filter((k) => forbidden.has(k));
  assert.deepEqual(leaked, [], `禁止キーの混入: ${leaked.join(", ")}`);

  assert.equal(pkg.money, MAX_MONEY);
  assert.deepEqual(pkg.ramuneStock, { sugoi_ramune: 1 });
  assert.equal(pkg.shishaShopSpend, 136_000);
  assert.equal(pkg.stats.technique, 55);
  // 好感度の締めくくりでもらった専用ハガルは引き継ぐ（台帳 NGC01）。装備中の枠もそのまま
  assert.ok(pkg.owned.includes("suyaki_minto"));
  assert.ok(pkg.owned.includes("hagal_80beat"));
  assert.equal(pkg.equip.bowl, "suyaki_minto");
  assert.equal(pkg.equip.hms, "lotos_hagal");
  assert.deepEqual(pkg.keepsakes, []);
  assert.ok(!("club" in pkg.trpg));
  assert.deepEqual(pkg.trpg.stock, ["x"]);
  assert.deepEqual(pkg.trpg.cleared, s.trpg.cleared);
  // サクッとジムの会員とジムで上がった体力の上限は周回に持ち越さない（#5577・2026-12-17 オーナー決定）
  assert.deepEqual(Object.keys(pkg.flags).sort(), ["_flavor_grape", "_motion_seen_intro"]);

  // 深いコピー
  pkg.stats.technique = 1;
  pkg.flags._flavor_grape = false;
  assert.equal(s.stats.technique, 55);
  assert.deepEqual(s, before);
}

// ---------------------------------------------------------------- D2. くじ限定の台・限定台くじ（KJ05）は持ち越さない。くじ券は持ち越す（GCH25）
{
  const { KUJI_ONLY_EQUIPMENT, KUJI_LIMITED_GRADES } = await import("../js/core/rules.js");
  const s = newState();
  s.owned = [...s.owned, "home_rig_set", "stand_custom", ...KUJI_ONLY_EQUIPMENT];
  s.kuji = { g10000: { order: [0, 1], drawn: 1, emptyDay: null }, g20000: { order: [0, 1, 2], drawn: 2, emptyDay: null } };
  s.kujiTickets = 4;
  const before = copy(s);
  const pkg = buildCarryPackage(s);
  for (const id of KUJI_ONLY_EQUIPMENT) assert.ok(!pkg.owned.includes(id), `${id} は持ち越さない`);
  assert(!pkg.owned.includes("home_rig_set"), "スミさんの貸出用の台は持ち越さない");
  assert.ok(pkg.owned.includes("stand_custom"), "店で買える台は従来どおり持ち越す");
  assert.deepEqual(Object.keys(pkg.kuji), ["g10000"]);
  for (const grade of KUJI_LIMITED_GRADES) assert.ok(!(grade in pkg.kuji), `${grade} の箱は持ち越さない`);
  assert.equal(pkg.kujiTickets, 4, "くじ券は持ち越す（アワードの報酬は全セーブで1回しか受け取れない）");
  assert.equal(buildCarryPackage({ ...s, kujiTickets: 1200 }).kujiTickets, 1200, "旧券の換算分（#4775）も次周へ切り捨てず持ち越す");
  assert.equal(STATE_KEY_RULES.kujiTickets.verdict, "carry");
  assert.equal(STATE_KEY_RULES.kuji.verdict, "conditional");
  assert.deepEqual(s, before, "抽出で元の state を変えない");
}

// ---------------------------------------------------------------- E. データとの照合
{
  const equipment = JSON.parse(fs.readFileSync(new URL("data/equipment.json", root), "utf8")).equipment;
  const giftIds = equipment.filter((e) => e.gift).map((e) => e.id).sort();
  assert.deepEqual([...GIFT_EQUIPMENT_IDS].sort(), giftIds);
  const { KUJI_ONLY_EQUIPMENT } = await import("../js/core/rules.js");
  assert.deepEqual([...KUJI_ONLY_EQUIPMENT].sort(), equipment.filter((e) => e.kuji_only).map((e) => e.id).sort(), "くじ限定の台の一覧が data と一致");

  const src = fs.readFileSync(new URL("remake/js/core/keepsakes.js", root), "utf8");
  // 直書きの記念品に、PEPPERMINTで頼むチェキ（core/minto-cheki-data.js から展開）を足す
  const { ALL_MINTO_CHEKIS } = await import("../js/core/minto-cheki-data.js");
  assert.ok(src.includes("...Object.fromEntries(ALL_MINTO_CHEKIS.map("), "チェキは記念品へ展開する");
  const ids = [...[...src.matchAll(/([a-z0-9_]+): \{ name:/g)].map((m) => m[1]), ...ALL_MINTO_CHEKIS.map((c) => c.id)].sort();
  assert.ok(ids.length > 0);
  assert.deepEqual(Object.keys(KEEPSAKE_ORIGINS).sort(), ids);
}

// ---------------------------------------------------------------- F. 未来スキーマの拒否（#1254）
{
  const future = copy(newState());
  future.schema = SCHEMA + 1;
  future.money = 12345;
  const futureRaw = JSON.stringify(future);
  const slotRaw = JSON.stringify({ ...future, money: 23456 });
  const slotKey = SAVE_SLOTS[1].key;
  localStorage.setItem(SAVE_KEY, futureRaw);
  localStorage.setItem(slotKey, slotRaw);
  const stateBefore = core.state;
  const before = copy(core.state);
  // オートセーブ: 拒否後も両方の原本と現在の state を保持する
  assert.equal(load(), null, "未来スキーマのオートセーブは拒否する");
  assert.equal(localStorage.getItem(SAVE_KEY), futureRaw, "拒否した原本は書き換えない");
  assert.equal(localStorage.getItem(slotKey), slotRaw, "オートセーブの拒否で手動枠を書き換えない");
  assert.equal(core.state, stateBefore, "拒否で state を差し替えない");
  assert.deepEqual(core.state, before, "拒否で state の内容を変えない");
  // 手動枠: 拒否し、オートセーブへ進ませない
  assert.equal(loadFromSlot(slotKey), null, "未来スキーマの手動枠は拒否する");
  assert.equal(localStorage.getItem(SAVE_KEY), futureRaw, "手動枠の拒否でオートセーブを上書きしない");
  assert.equal(localStorage.getItem(slotKey), slotRaw, "手動枠の原本も書き換えない");
  assert.equal(core.state, stateBefore, "手動枠の拒否で state を差し替えない");
  assert.deepEqual(core.state, before, "手動枠の拒否で state の内容を変えない");
}

console.log("ngplus carry: PASS (schema 25 migration, state/flag classification coverage, package extraction, data cross-check, future schema refusal)");
