// ココタンスロットの設定示唆・説明・示唆履歴（#634）。
// node --experimental-vm-modules remake/test/reel_hints.mjs
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";

const root = new URL("../js/", import.meta.url);
const storage = new Map();
const context = vm.createContext({ Math, Map, Set, JSON, console, setTimeout: () => 0, clearTimeout() {},
  localStorage: { setItem: (k, v) => storage.set(k, v), getItem: (k) => storage.get(k) || null } });
const noop = () => {};
const mocks = {
  "core/util.js": { clamp: (v, a, b) => Math.max(a, Math.min(b, v)), el: noop, sleep: noop },
  "core/ui.js": { layers: {}, gainCard: noop, toast: noop },
  "core/data.js": { DB: {}, faceIconUrl: noop, loadLoverEvents: noop },
  "core/audio.js": { SE: {}, silenceBgm: () => noop },
};
const modules = new Map();
async function load(url) {
  if (modules.has(url.href)) return modules.get(url.href);
  const path = url.href.slice(root.href.length), values = mocks[path];
  const mod = values ? new vm.SyntheticModule(Object.keys(values), function () {
    for (const [k, v] of Object.entries(values)) this.setExport(k, v);
  }, { context, identifier: url.href }) : new vm.SourceTextModule(fs.readFileSync(url, "utf8"), { context, identifier: url.href });
  modules.set(url.href, mod); return mod;
}
const reelModule = await load(new URL("daily/reel.js", root));
await reelModule.link((specifier, parent) => load(new URL(specifier, parent.identifier)));
await reelModule.evaluate();
const reel = reelModule.namespace;
const core = modules.get(new URL("core/state.js", root).href).namespace;
// vm の別領域で作られた配列・オブジェクトを、比べる前に普通の値へ
const plain = (x) => JSON.parse(JSON.stringify(x));
const eq = (a, b, msg) => assert.deepEqual(plain(a), plain(b), msg);

// schema9以前の導入記録は初回LOADから会話条件も揃う。現行の欠落補完も維持。
for (const schema of [8, 9, core.SCHEMA]) for (const evidence of ["none", "installed", "introDone", "count", "pending", "visit"]) {
  const source = core.newState(); source.schema = schema;
  if (evidence === "visit") source.spotVisits = { c_station: 1 };
  else if (evidence !== "none") source.reel[evidence] = evidence === "pending" ? [{ id: "legacy" }] : evidence === "count" ? 1 : true;
  for (const key of [core.SAVE_KEY, "suien_remake_slot1"]) {
    storage.set(key, JSON.stringify(source));
    const loaded = key === core.SAVE_KEY ? core.load() : core.loadFromSlot(key);
    const expected = schema < 10 ? !["none", "installed"].includes(evidence) : evidence === "installed";
    assert.equal(loaded.reel.installed, expected, `${schema}/${evidence}/${key}`);
    assert.equal(loaded.flags.pakki_app_installed === true, expected, "first LOAD must agree with installed");
    core.save(); core.load();
    assert.equal(core.state.flags.pakki_app_installed === true, expected, "second LOAD must stay consistent");
  }
}
storage.clear();

// BIGのおよそ1/4にプレミアを選ぶ。抽選済みの出目や役は変えない。
{
  const { bigPremiumFor, lampPatternFor, announcesBeforeStop, bonusLine, STRIPS } = reel.core;
  const big = { n: 0, role: "big", overlap: null, variant: "after" };
  const counts = { "": 0, ice: 0, ring: 0, rainbow: 0, blink: 0, rhythm: 0, reverse: 0, lock: 0, diagonal: 0 };
  for (let seed = 1; seed <= 4096; seed++) {
    const pattern = bigPremiumFor(big, seed);
    assert(Object.hasOwn(counts, pattern));
    counts[pattern] += 1;
    assert.equal(bigPremiumFor({ ...big }, seed), pattern);
    assert.equal(announcesBeforeStop(big, seed, true), pattern === "blink" || pattern === "rhythm");
    assert.equal(announcesBeforeStop(big, seed, false), false);
    const reelAction = pattern === "reverse" || pattern === "lock";
    assert.equal(announcesBeforeStop({ ...big, variant: "before" }, seed, true), !reelAction);
    if (reelAction) assert.equal(lampPatternFor(big, seed), "rainbow");
    for (const result of [{ ...big, role: "cherry", overlap: "big" }, { ...big, cued: "red" }]) {
      const postPattern = bigPremiumFor(result, seed);
      assert(["", "ice", "ring", "rainbow"].includes(postPattern));
      assert.equal(!!postPattern, !!pattern, "重複や文字色予告付きでもプレミア率は同じ");
      assert.equal(announcesBeforeStop(result, seed, true), false);
    }
    assert.equal(bigPremiumFor({ ...big, role: "reg" }, seed), "");
    assert.equal(lampPatternFor({ ...big, role: "reg" }, seed), "gold");
  }
  assert(counts[""] > 0.72 * 4096 && counts[""] < 0.78 * 4096);
  for (const [pattern, count] of Object.entries(counts)) assert(count > 0, `${pattern} が抽選される`);
  for (const role of ["rare", "freeze"]) assert.equal(lampPatternFor({ ...big, role }, 1), "rainbow");
  const symbols = (stops, rows) => stops.map((stop, i) => STRIPS[i][(stop + rows[i] + STRIPS[i].length) % STRIPS[i].length]);
  eq(symbols(bonusLine(true, true), [-1, 0, 1]), ["seven", "seven", "seven"], "右下がりの斜め7揃い");
  assert.notEqual(symbols(bonusLine(true, true), [0, 0, 0])[0], "cherry", "斜め7を中段チェリーに見せない");
  eq(symbols(bonusLine(true), [0, 0, 0]), ["seven", "seven", "seven"], "通常BIGの中段7揃い");
  eq(symbols(bonusLine(false, true), [0, 0, 0]), ["seven", "seven", "bar"], "REGは7・7・BAR");
}

// 専用リーチ目は実配列の中段位置。見本の n=-1 も有効で、決定的に選べる。
const stripsBefore = JSON.stringify(reel.core.STRIPS);
const reachLines = [["replay", "replay", "pakki"], ["bar", "bar", "seven"], ["bar", "seven", "bar"]];
for (const n of [-1, 0, 1, 5, 20, 21, 127, 10000]) {
  const stops = reel.reachStops(n, "reg");
  assert.equal(stops.length, 3);
  stops.forEach((index, i) => {
    assert(Number.isInteger(index) && index >= 0 && index < reel.core.STRIPS[i].length, `reach index: n=${n}, reel=${i}`);
  });
  eq(stops.map((index, i) => reel.core.STRIPS[i][index]), reachLines[(n % 3 + 3) % 3]);
  eq(reel.reachStops(n, "reg"), stops, `reach is deterministic: n=${n}`);
}
eq(reel.reachStops(3, "big").map((stop, i) => reel.core.STRIPS[i][stop]), ["bar", "bar", "bar"], "BAR揃いはBIG専用のリーチ目");
assert.equal(JSON.stringify(reel.core.STRIPS), stripsBefore, "リーチ目生成は配列を変更しない");
{
  const { STRIPS, stopsFor } = reel.core;
  const symbols = (stops) => stops.map((index, i) => STRIPS[i][index]);
  const middleCherry = stopsFor("rare", () => 0.59);
  eq(symbols(middleCherry), ["cherry", "smoke", "replay"], "中段チェリーのプレミア");
  eq(STRIPS[0].slice(middleCherry[0] - 1, middleCherry[0] + 2), ["bar", "cherry", "smoke"]);
  eq(symbols(stopsFor("rare", () => 0.6)), ["pakki", "pakki", "pakki"], "ココタンのプレミアは中段3つ揃い");
  eq(symbols(stopsFor("replay", () => 0.6)), ["replay", "replay", "replay"], "リプレイは中段3つ揃い");
}

// 左は下段BARが基本。角チェリーでBARを中段に止める。固定シードの10万回転で役分布も守る。
{
  const { STRIPS, stopsFor, mulberry32, spinSeries, PEKA } = reel.core;
  const left = STRIPS[0], n = left.length;
  const leftWindow = (index) => [left[(index - 1 + n) % n], left[index], left[(index + 1) % n]];
  eq(Object.fromEntries([...new Set(left)].map((sym) => [sym, left.filter((s) => s === sym).length])),
    { seven: 1, cherry: 3, smoke: 8, bar: 2, replay: 5, bell: 1, pakki: 1 });
  for (let seed = 1; seed <= 2000; seed++) {
    eq(leftWindow(stopsFor("cherry", mulberry32(seed))[0]),
      ["smoke", "bar", "cherry"], `左中段BARと左下段チェリー: seed=${seed}`);
    for (const role of ["miss", "reg", "big", "freeze"]) {
      eq(leftWindow(stopsFor(role, mulberry32(seed))[0]),
        ["replay", "smoke", "bar"], `${role} の通常停止目は下段BAR: seed=${seed}`);
    }
  }
  const machine = { seed: 12345, count: 0, missRun: 0, bonusGap: 0, zoneLeft: 0,
    bonusCount: 0, freezeCount: 0, recent: [], setting: null };
  const roles = {}, overlaps = {};
  const single = { count: 0, bonus: 0 }, linked = { count: 0, bonus: 0 };
  let spins = 0, missBar = 0, nonBonusLower777 = 0;
  while (spins < 100000) for (const r of spinSeries(machine, {})) {
    if (spins >= 100000) break;
    spins++;
    roles[r.role] = (roles[r.role] || 0) + 1;
    if (r.overlap) overlaps[r.overlap] = (overlaps[r.overlap] || 0) + 1;
    const lower = r.stops.map((stop, i) => STRIPS[i][(stop + 1) % STRIPS[i].length]);
    if (!PEKA.includes(r.role) && !r.overlap && lower.every((sym) => sym === "seven")) nonBonusLower777++;
    if (r.role === "cherry") {
      const window = STRIPS.map((strip, i) => [-1, 0, 1].map(row => strip[(r.stops[i] + strip.length + row) % strip.length]));
      eq(window[0], ["smoke", "bar", "cherry"]);
      assert(!window[2].includes("cherry"), "右の窓にはチェリーが出ない");
      const pattern = window[1][2] === "cherry" ? linked : single;
      if (pattern === single) assert(!window[1].includes("cherry"), "単独チェリーは左だけ");
      pattern.count++;
      if (r.overlap) pattern.bonus++;
    }
    if (r.role === "miss" && lower[0] === "bar") missBar++;
  }
  eq(roles, { miss: 63745, cherry: 10869, replay: 13420, big: 5397, bell: 2338, reg: 3751, freeze: 1, rare: 479 });
  eq(overlaps, { big: 307, reg: 373 });
  assert.equal(nonBonusLower777, 0);
  assert(Math.abs(single.bonus / single.count - 0.50) < 0.05, "単独チェリーは約半分が重複");
  assert(Math.abs(linked.bonus / linked.count - 0.0172) < 0.005, "連チェリーは重複が少ない");
  assert.equal(missBar, roles.miss, "全ハズレの左下段がBAR");
}

// フリーズは序盤に出さず、長く来ていないときはシードごとの期限で出す。
{
  const { FREEZE_CONTROL: f, CEILING, effectiveTable, spinSeries } = reel.core;
  const fresh = { seed: 7, count: 0, missRun: 0, bonusGap: 0, zoneLeft: 0,
    bonusCount: 0, freezeCount: 0, recent: [], setting: 3 };
  const weight = (count, freezeCount = 0) => effectiveTable({ ...fresh, count, freezeCount }).find(r => r.id === "freeze").weight;
  assert.equal(weight(f.warmupSpins - 1), 0);
  assert.equal(weight(f.warmupSpins), f.baseWeight);
  assert.equal(weight(f.pityAt - 1), f.baseWeight);
  assert.equal(weight(f.pityAt), f.pityWeight);
  assert.equal(weight(f.guaranteeTo, 1), 0);
  const hitSpins = new Set();
  for (let seed = 1; seed <= 64; seed++) {
    const machine = { ...fresh, seed };
    const freezes = [];
    while (machine.count < f.guaranteeTo + 20) {
      for (const result of spinSeries(machine, {})) if (result.role === "freeze") freezes.push(result.n + 1);
    }
    assert.equal(freezes.length, 1, `seed ${seed}`);
    assert(freezes[0] > f.warmupSpins && freezes[0] <= f.guaranteeTo + 1, `seed ${seed}: ${freezes[0]}`);
    hitSpins.add(freezes[0]);
  }
  assert(hitSpins.size > 10, "フリーズが同じ回転に集中しない");
  const ceiling = { ...fresh, count: f.guaranteeTo - 1, bonusGap: CEILING.mainRun };
  assert.equal(spinSeries(ceiling, {})[0].ceiling, "main", "本天井を優先する");
  assert.equal(spinSeries(ceiling, {})[0].role, "freeze");
  const locked = { ...fresh, count: f.guaranteeTo, lock: { count: f.guaranteeTo, role: "bell", overlap: null, cue: "blue" } };
  assert.equal(spinSeries(locked, {})[0].role, "bell", "旧セーブに確定済みの予告も優先する");
  assert.equal(spinSeries(locked, {})[0].role, "freeze");
}

// スロノートの数え方で、単独＋プレミア＋チェリー重複を抽選表から復元する。
function bonusWeights(w) {
  const { chance, bigShare } = reel.core.CHERRY_OVERLAP;
  return {
    big: w.big + w.rare + w.cherry * chance * bigShare,
    reg: w.reg + w.cherry * chance * (1 - bigShare),
  };
}
function close(actual, expected, label) {
  assert(Math.abs(actual - expected) < 1e-10, `${label}: ${actual} != ${expected}`);
}

// 最近の不調の補い（#1281 オーナー決定）: 直近30回転の当たりが2回なら×1.25、1回以下なら×1.5。
// 30回転そろうまでは無効。生涯の裏確変（×2.5）とは掛け合わせず大きい方だけ。
{
  const { slumpMult, effectiveTable, SLUMP, RESCUE } = reel.core;
  eq(SLUMP, { window: 30, steps: [{ maxHits: 1, mult: 1.5 }, { maxHits: 2, mult: 1.25 }] });
  const recentWith = (hits, length = 30) => Array.from({ length }, (_, i) => (i < hits ? 1 : 0));
  assert.equal(slumpMult({ recent: undefined }), 1, "旧セーブ（記録なし）は補わない");
  assert.equal(slumpMult({ recent: recentWith(0, 29) }), 1, "30回転そろうまでは補わない");
  assert.equal(slumpMult({ recent: recentWith(0) }), 1.5);
  assert.equal(slumpMult({ recent: recentWith(1) }), 1.5);
  assert.equal(slumpMult({ recent: recentWith(2) }), 1.25);
  assert.equal(slumpMult({ recent: recentWith(3) }), 1, "期待値どおりなら補わない");
  assert.equal(slumpMult({ recent: [...recentWith(3), ...recentWith(0)] }), 1.5, "古い当たりは窓から外れる");
  assert.equal(slumpMult({ recent: ["1", null, 2, ...recentWith(1)] }), 1.5, "壊れた値は数えない");
  const weights = (st) => Object.fromEntries(effectiveTable(st).map((r) => [r.id, r.weight]));
  const base = { count: 100, missRun: 0, bonusGap: 3, zoneLeft: 0, bonusCount: 12, freezeCount: 1, setting: 3 };
  const plainW = weights(base);
  const slumpW = weights({ ...base, recent: recentWith(1) });
  for (const role of ["big", "reg"]) {
    close(bonusWeights(slumpW)[role], bonusWeights(plainW)[role] * 1.5, role);
  }
  close(slumpW.miss, plainW.miss - (slumpW.reg - plainW.reg) - (slumpW.big - plainW.big), "増えた分はハズレから移す");
  close(Object.values(slumpW).reduce((a, b) => a + b, 0), Object.values(plainW).reduce((a, b) => a + b, 0), "合計は変えない");
  // 生涯の裏確変中は ×2.5 のまま（×1.5 を掛け重ねない）
  const rescueBase = { ...base, bonusCount: 2 };
  eq(weights({ ...rescueBase, recent: recentWith(0) }), weights(rescueBase));
  close(bonusWeights(weights(rescueBase)).reg, bonusWeights(plainW).reg * RESCUE.mult, "生涯の裏確変");
  // 最初の30回転は旧仕様と同じ抽選（窓がそろわない）。回転ごとに記録が伸び、30で止まる。
  const machine = { seed: 7, count: 0, missRun: 0, bonusGap: 0, zoneLeft: 0, bonusCount: 0, freezeCount: 0, setting: 3 };
  for (let action = 0; action < 60; action++) {
    const before = machine.recent?.length || 0;
    const rs = reel.core.spinSeries(machine, {});
    assert.equal(machine.recent.length, Math.min(30, before + rs.length));
    assert.equal(machine.recent.at(-1), reel.core.PEKA.includes(rs.at(-1).role) || rs.at(-1).overlap ? 1 : 0);
  }
}


// 偶奇の台詞はオーナー承認の文言だけ。偶奇の合計を変えず、実際と逆のヒントを出さない。
const kind = (id) => reel.SETTING_HINTS.find((h) => h.id === id);
eq(kind("odd").lines, ["いち、さん、ご！ 今日はこのリズムが好き♪", "今日は奇数が気になるな〜"]);
eq(kind("even").lines, ["に、よん、ろく！ 今日はこのリズムが好き♪", "今日は偶数が気になるな〜"]);
const weights = Object.fromEntries(reel.SETTING_HINTS.map((h) => [h.id, [1, 2, 3, 4, 5, 6].map((s) => h.w(s))]));
eq(weights, {
  neutral: [40, 40, 40, 40, 40, 40], odd: [22, 0, 22, 0, 22, 0], even: [0, 22, 0, 22, 0, 22],
  low: [14, 14, 7, 7, 3, 3], high: [3, 3, 7, 7, 14, 14], ge2: [0, 4, 4, 4, 4, 4], ge4: [0, 0, 0, 4, 4, 4], six: [0, 0, 0, 0, 0, 5],
});
const allHintText = reel.SETTING_HINTS.flatMap((h) => h.lines).join("\n");
assert(!/きれいにそろ|ふたつに分け/.test(allHintText), "使わない比喩");
// 実際のヒント抽選を各目盛りの中央で試し、台詞選択の先頭と末尾まで検証する。
context.Math = Object.create(Math);
for (const setting of [1, 2, 3, 4, 5, 6]) {
  const total = reel.SETTING_HINTS.reduce((sum, h) => sum + h.w(setting), 0);
  let tick = 0;
  for (const h of reel.SETTING_HINTS) {
    for (let i = 0; i < h.w(setting); i++, tick++) for (const edge of [0, 1 - Number.EPSILON]) {
      const draws = [(tick + .5) / total, edge];
      context.Math.random = () => draws.shift();
      assert.equal(reel.settingHint(setting), h.lines[edge ? h.lines.length - 1 : 0], `設定${setting} の ${h.id}`);
    }
  }
}
context.Math = Math;

// マイジャグラーⅤの設定差を短い周回向けに換算。通常時の表示値が実際の抽選と一致する。
{
  const { SETTINGS, effectiveTable, CEILING, spinSeries, rngFor } = reel.core;
  const reference = [[273.1, 409.6], [270.8, 385.5], [266.4, 336.1], [254, 290], [240.1, 268.6], [229.1, 229.1]];
  eq(Object.values(SETTINGS).map(s => s.weight), [30, 25, 20, 12, 8, 5]);
  eq(Object.values(SETTINGS).map(s => s.bell), [24, 26, 28, 30, 32, 36]);
  let gap = Infinity;
  for (let setting = 1; setting <= 6; setting++) {
    const cfg = SETTINGS[setting];
    assert(cfg.big >= cfg.reg && cfg.big - cfg.reg < gap);
    gap = cfg.big - cfg.reg;
    if (setting > 1) for (const role of ["big", "reg"]) assert(cfg[role] > SETTINGS[setting - 1][role]);
    eq([cfg.big, cfg.reg].map(weight => +(65536 * 0.14 / weight).toFixed(1)), reference[setting - 1]);
    for (const count of [0, 40, 85]) for (const zoneLeft of [0, 1]) for (const retry of [false, true]) {
      const w = Object.fromEntries(effectiveTable({ setting, count, bonusCount: 12, zoneLeft }, retry).map(r => [r.id, r.weight]));
      assert(Object.values(w).every(weight => weight >= 0));
      if (retry) eq([w.miss, w.rare, w.freeze], [0, 0, 0]);
      else close(Object.values(w).reduce((sum, weight) => sum + weight, 0), 1000, "通常抽選の合計");
      for (const role of ["big", "reg"]) close(bonusWeights(w)[role], cfg[role] * (zoneLeft ? 1.5 : 1), role);
    }
    for (let seed = 1; seed <= 128; seed++) {
      const machine = { seed, setting, count: 15, missRun: 0, bonusGap: CEILING.mainRun, zoneLeft: 0, freezeCount: 0 };
      const roll = rngFor(seed, machine.count)();
      assert.equal(spinSeries(machine, {})[0].role, roll < cfg.reg / (cfg.big + cfg.reg) ? "reg" : "big", "天井でも設定別の比率");
    }
  }
  assert.equal(gap, 0);
}

// 大会敗北は同じ周回に記録された分だけ、次の設定抽選に使う。
{
  const { settingDraw } = reel.core;
  const totals = Array(6).fill(0);
  for (let seed = 0; seed < 4000; seed += 1) {
    for (let losses = 0; losses < totals.length; losses += 1) {
      totals[losses] += Number(settingDraw(seed, 1, losses) >= 4);
    }
    assert.equal(settingDraw(seed, 1, 30), settingDraw(seed, 1, 5), "5敗で頭打ち");
  }
  totals.forEach((count, losses) => assert(Math.abs(count / 4000 - (.25 + .07 * losses)) < .025));

  for (let seed = 0; seed < 64; seed += 1) {
    const run = core.newGame();
    Object.assign(run, { phase: "daily", chapter: 5, day: 67 });
    Object.assign(run.reel, { installed: true, seed });
    Object.assign(run.tournament, { losses: 1, attempts: 8 });
    run.flags._ch2_tournament = { losses: 1 };
    run.flags._ch3_tournament = { losses: 1 };
    run.flags._ch4 = { match: { history: [{ win: false }, { win: true }] } };
    reel.onAction({ spent: 10 });
    const first = settingDraw(seed, 0, 4);
    assert.equal(run.reel.setting, first, "初回設定に4章分の敗北を反映");
    const cleared = first >= 4 ? 4 : 0;
    assert.equal(run.reel.settingLossesCleared ?? 0, cleared);
    run.day += 6;
    reel.onAction({ spent: 10 });
    assert.equal(run.reel.settingDraws, 0, "期間中は引き直さない");
    run.day += 1;
    reel.onAction({ spent: 10 });
    assert.equal(run.reel.settingDraws, 1);
    const second = settingDraw(seed, 1, 4 - cleared);
    assert.equal(run.reel.setting, second, "次の設定抽選には未消化の敗北だけが効く");
    assert.equal(run.reel.settingLossesCleared ?? 0, second >= 4 ? 4 : cleared);
  }

  const seed = Array.from({ length: 1000 }, (_, i) => i).find(i =>
    settingDraw(i, 0, 7) < 4 && settingDraw(i, 1, 7) >= 4 && settingDraw(i, 1, 0) < 4 &&
    settingDraw(i, 2, 1) !== settingDraw(i, 2, 7));
  assert.notEqual(seed, undefined);
  let run = core.newGame();
  const spin = () => {
    // 設定配分を単独で検証するため、リプレイ連鎖による別の不調救済を避ける。
    run.reel.lock = { count: run.reel.count, role: "bell", overlap: null, cue: "" };
    reel.onAction({ spent: 10 });
  };
  Object.assign(run, { phase: "tournament", day: 14 });
  Object.assign(run.reel, { installed: true, seed });
  run.tournament.losses = 7;
  reel.onAction({ spent: 10 });
  assert.equal(run.reel.count, 0, "大会の最中に回転や設定抽選は起きない");
  Object.assign(run, { phase: "daily", chapter: 2, day: 15 });
  spin();
  assert.equal(run.reel.setting, settingDraw(seed, 0, 7));
  core.save(); core.load(); run = core.state;
  assert.equal(run.reel.settingLossesCleared ?? 0, 0, "低設定を引いたときはLOAD後も持ち越す");
  run.day += 7;
  spin();
  assert.equal(run.reel.setting, settingDraw(seed, 1, 7));
  assert.equal(run.reel.settingLossesCleared, 7, "配分の上限にかかわらず、高設定で全敗北分を消化");
  core.save(); core.load(); run = core.state;
  assert.equal(run.reel.settingLossesCleared, 7, "消化済みの敗北はLOADで復活しない");
  run.tournament.losses += 1;
  Object.assign(run, { chapter: 3, day: run.day + 1 });
  spin();
  assert.equal(run.reel.setting, settingDraw(seed, 2, 1), "消化後は新しい敗北から積み直す");

  const staleSeed = Array.from({ length: 100 }, (_, i) => i).find(i =>
    settingDraw(i, 0, 4) >= 4 && settingDraw(i, 1, 4) < 4);
  assert.notEqual(staleSeed, undefined);
  run = core.newGame();
  Object.assign(run, { phase: "daily", chapter: 2, day: 15 });
  Object.assign(run.reel, { installed: true, seed: staleSeed, settingSince: { chapter: 1, day: 8 } });
  run.tournament.losses = 4;
  spin();
  assert.equal(run.reel.setting, settingDraw(staleSeed, 1, 4));
  assert.equal(run.reel.settingLossesCleared ?? 0, 0, "実際に採用される設定の抽選だけで消化する");
}

// ハマりは10回転に達したときだけ足し、大会の敗北分と同じ設定抽選で使い切る。
{
  const { settingDraw } = reel.core;
  const seed = Array.from({ length: 1000 }, (_, i) => i).find(i =>
    settingDraw(i, 1, 2) < 4 && settingDraw(i, 1, 3) >= 4);
  assert.notEqual(seed, undefined);
  let run = core.newGame();
  Object.assign(run, { phase: "daily", day: 2 });
  Object.assign(run.reel, { installed: true, seed, setting: 3, count: 12, bonusCount: 4, bonusGap: 8,
    settingSince: { chapter: 1, day: 2 } });
  const spin = (role = "bell", overlap = null) => {
    run.reel.lock = { count: run.reel.count, role, overlap, cue: "" };
    reel.onAction({ spent: 10 });
  };
  spin();
  assert.equal(run.reel.settingDrySpells ?? 0, 0, "プカ間9回では蓄積しない");
  spin("cherry", "reg");
  assert.equal(run.reel.settingDrySpells ?? 0, 0, "10回転目でチェリー重複したら蓄積しない");
  for (let i = 0; i < 10; i += 1) spin();
  assert.equal(run.reel.settingDrySpells, 1);
  core.save(); core.load(); run = core.state;
  spin();
  assert.equal(run.reel.settingDrySpells, 1, "11回続いても同じハマりを二重に数えない");
  spin("reg");
  for (let i = 0; i < 10; i += 1) spin();
  assert.equal(run.reel.settingDrySpells, 2, "次のハマりは別に蓄積する");
  run.tournament.losses = 1;
  run.day += 7;
  spin();
  assert.equal(run.reel.setting, settingDraw(seed, 1, 3), "敗北とハマりの合計で設定を引く");
  assert.equal(run.reel.settingLossesCleared, 1);
  assert.equal(run.reel.settingDrySpells ?? 0, 0, "高設定で両方消化する");
}

// 説明（遊び方カード・#639）: 場所を明かさない・固定曜日と書かない・確定ではないことを伝える・文字は短く
const help = reel.GUIDE.map((g) => `${g.head} ${g.body}`).join("\n");
assert(!/観音|お参り|曜日|毎週|週替わり|金|虹/.test(help), "場所・固定曜日・金/虹の予告を書かない");
assert(!/特定のスポット|街を歩いて見つけ/.test(help), "廃止したスポット設定変更を案内しない");
assert(!/敗北|穢れ/.test(help), "大会の敗北による設定優遇は案内しない");
for (const must of ["1〜6", "必ず当たるわけではない", "7日", "章が変わる", "同じ設定", "低い設定", "確定ではない", "次のゲーム", "奇数", "偶数", "ガックン"]) {
  assert(help.includes(must), must);
}
for (const g of reel.GUIDE) assert([...g.body].length <= 40, `ラミネートのように短く: ${g.body}`);
eq(reel.core.CUE_ORDER, ["blue", "green", "red"]);

// 観音堂の設定変更口は廃止。示唆の履歴は週替わり・章替わりの変更ごとに分ける。
assert.equal(reel.changeSetting, undefined);
// 過去の観音堂訪問で確定した抽選・通知・予告・報酬・既読はそのままロードする。
{
  const old = core.newGame();
  old.reel.installed = true;
  Object.assign(old.reel, { setting: 6, settingDraws: 4, settingSince: { chapter: 1, day: 2 },
    settingNotice: "kannon", resetNext: true, lock: { role: "big", cue: "red" },
    pending: [{ id: "old-result", role: "bell", got: 1 }],
    note: { hints: [{ text: "旧示唆", period: 4 }], settingChanges: 4 } });
  old.flags._spot_seen_kannon_adam_pakki = true;
  const snapshot = plain(old.reel);
  snapshot.pending[0].applied = true; // 旧形式の報酬は抽選時に受取済み
  core.save(); core.load();
  eq(core.state.reel, snapshot, "既存の設定と確定結果を変更・再抽選しない");
  assert.equal(core.state.flags._spot_seen_kannon_adam_pakki, true);
}
// ココタンの旧台詞は現在の口調で表示し、同じ示唆をもう一度聞いても種類を増やさない。
{
  const machine = core.newGame().reel;
  const old = ["オレ、今日は目が冴えてるぜ！", "今日のオレ、ちょっと本気かもよ？", "……今日は、オレにまかせな。"];
  const updated = ["ge2", "ge4", "six"].map(id => kind(id).lines[0]);
  Object.assign(machine, { setting: 6, settingDraws: 2, note: {
    hints: old.map((text, i) => ({ text, period: i ? 1 : 2 })), lastHint: old[0], heard: [...old],
  } });
  const snapshot = plain(machine);
  const summary = reel.noteSummary(machine);
  eq(summary.currentHints.map(h => h.text), updated.slice(0, 1));
  eq(summary.pastHints.map(h => h.text), updated.slice(1));
  assert.equal(summary.lastHint, updated[0]);
  eq(machine, snapshot, "旧台詞を表示しても保存データは変えない");
  for (const hint of updated) reel.rememberHint(hint);
  eq(machine.note.heard, old, "言い換えた台詞を二重登録しない");
}
const s = core.newGame();
Object.assign(s, { phase: "daily", chapter: 1, day: 3 });
s.reel.installed = true;
reel.rememberHint("前の示唆");
eq(reel.splitHints(s.reel).current.map((h) => h.text), ["前の示唆"]);
s.reel.settingSince = { chapter: 1, day: 3 };
s.day = 10;
reel.onAction({ spent: 10 }); // 7日経過による自動変更
reel.rememberHint("今の示唆");
let split = reel.splitHints(s.reel);
eq(split.current.map((h) => h.text), ["今の示唆"]);
eq(split.past.map((h) => h.text), ["前の示唆"]);
// SAVE/LOAD しても同じ分け方
split = reel.splitHints(JSON.parse(JSON.stringify(s.reel)));
eq([split.current.map((h) => h.text), split.past.map((h) => h.text)], [["今の示唆"], ["前の示唆"]]);
// 章が変わって次にスロットが回る行動で選び直すと、その前の示唆は前の設定になる
s.reel.settingSince = { chapter: 1, day: 3 };
Object.assign(s, { chapter: 2, day: 15 });
s.flags._ch2_day1 = { startDay: 15 };
const before = s.reel.settingDraws;
const weeklyResults = plain(s.reel.pending);
assert(weeklyResults[0].gakkun && weeklyResults.slice(1).every(r => !r.gakkun), "週替わりの最初の1回だけガックン");
reel.onAction({ spent: 10 });
assert(s.reel.pending[weeklyResults.length].gakkun, "章替わりもガックン");
assert.equal(s.reel.settingDraws, before + 1);
assert.equal(reel.splitHints(s.reel).current.length, 0);
assert(reel.splitHints(s.reel).past.some((h) => h.text === "今の示唆"));
// 旧セーブ（period の無い記録・lastHint だけ）は、今の設定の証拠として扱わない
eq(reel.splitHints({ settingDraws: 0, note: { hints: [{ text: "旧", chapter: 1, day: 2 }] } }).current, []);
eq(reel.splitHints({ note: { lastHint: "もっと旧" } }).past.map((h) => h.text), ["もっと旧"]);
// 以前の逆の奇偶ヒントは今の設定の証拠として出さず、記録自体は消さない。
for (const setting of [1, 2, 3, 4, 5, 6]) {
  const previous = kind("odd").lines.concat(kind("even").lines).map(text => ({ text, period: 2 }));
  const old = { setting, settingDraws: 2, note: { hints: previous } };
  const snapshot = plain(old);
  eq(reel.splitHints(old).current.map(h => h.text), kind(setting % 2 ? "odd" : "even").lines);
  eq(old, snapshot);
}
{
  const machine = { ...plain(s.reel), lock: { count: s.reel.count, role: "replay", overlap: null, cue: "blue" } };
  const spins = reel.core.spinSeries(machine, { reset: true });
  assert(spins.length >= 2 && spins[0].gakkun && spins.slice(1).every(r => !r.gakkun), "再回転でガックンを繰り返さない");
  assert(reel.core.spinSeries(machine, {}).every(r => !r.gakkun), "通常の回転はガックンしない");
}
// ノートの表示用まとめも同じ分け方
const summary = reel.noteSummary(s.reel);
assert.equal(summary.currentHints.length, 0);
eq(summary.settingSince, { chapter: 2, day: 15, chapterDay: 1 }, "設定の間隔は通算日、表示は章内日で記録する");
reel.rememberHint("第2章の示唆");
assert.equal(reel.splitHints(s.reel).current[0].chapterDay, 1);
// 設定期間別の観測: 数値順で全期間。現在の記録が無ければ過去から補わない。
const observed = {
  settingDraws: 12,
  note: { periods: {
    1: { spins: 10, big: 1, reg: 0, bell: 1 },
    2: { spins: 20, big: 0, reg: 2, bell: 2 },
    9: { spins: 25, big: 1, reg: 1, bell: 3 },
    10: { spins: 30, big: 1, reg: 2, bell: 4 },
    12: { spins: 42, big: 2, reg: 3, bell: 5 },
  } },
};
const observedBefore = JSON.stringify(observed);
eq(reel.noteSummary(observed).periodStats, {
  current: { period: 12, spins: 42, big: 2, reg: 3, bell: 5 },
  past: [
    { period: 10, spins: 30, big: 1, reg: 2, bell: 4 },
    { period: 9, spins: 25, big: 1, reg: 1, bell: 3 },
    { period: 2, spins: 20, big: 0, reg: 2, bell: 2 },
    { period: 1, spins: 10, big: 1, reg: 0, bell: 1 },
  ],
});
assert.equal(JSON.stringify(observed), observedBefore, "集計表示は記録を書き換えない");
eq(reel.noteSummary(JSON.parse(observedBefore)).periodStats, reel.noteSummary(observed).periodStats);
assert.equal(reel.noteSummary({ ...observed, settingDraws: 13 }).periodStats.current, null);
for (const legacy of [undefined, {}, { count: 100, note: { big: 5, reg: 6, bell: 7 } }]) {
  eq(reel.noteSummary(legacy).periodStats, { current: null, past: [] });
}
for (const settingDraws of [undefined, null, "12", 1.5, NaN]) {
  eq(reel.noteSummary({ settingDraws, note: { periods: {
    0: { spins: 1, big: 0, reg: 0, bell: 0 },
  } } }).periodStats, {
    current: { period: 0, spins: 1, big: 0, reg: 0, bell: 0 }, past: [],
  });
}
// 週替わりと章替わりの結果が、それぞれの期間にだけ記録される。
const recorded = s.reel.pending.slice(weeklyResults.length);
const basic = ({ period, spins, big, reg, bell }) => ({ period, spins, big, reg, bell });
eq({ current: basic(summary.periodStats.current), past: summary.periodStats.past.map(basic) }, {
  current: {
    period: s.reel.settingDraws, spins: recorded.length,
    big: recorded.filter((r) => r.role === "big" || r.role === "rare" || r.overlap === "big").length,
    reg: recorded.filter((r) => r.role === "reg" || r.overlap === "reg").length,
    bell: recorded.filter((r) => r.role === "bell").length,
  },
  past: [{
    period: before, spins: weeklyResults.length,
    big: weeklyResults.filter((r) => r.role === "big" || r.role === "rare" || r.overlap === "big").length,
    reg: weeklyResults.filter((r) => r.role === "reg" || r.overlap === "reg").length,
    bell: weeklyResults.filter((r) => r.role === "bell").length,
  }],
});
eq(summary.history.map((h) => h.ren), s.reel.pending.filter((r) => reel.core.PEKA.includes(r.role) || !!r.overlap).reverse().map((r) => r.ren));

// 同じ設定の再抽選でも全項目を区切る。天井用の間隔・予告・累計は切らない。
{
  let run = core.newGame();
  Object.assign(run, { phase: "daily", day: 2 });
  const seed = 7;
  Object.assign(run.reel, { installed: true, seed, setting: reel.core.settingDraw(seed, 1) });
  const spin = (role, overlap = null) => {
    run.reel.lock = { count: run.reel.count, role, overlap, cue: "blue" };
    reel.onAction({ spent: 10 });
  };
  spin("rare"); spin("bell"); spin("miss");
  const first = plain(run.reel.note.periods[0]);
  const setting = run.reel.setting;
  run.day += 7;
  spin("cherry", "reg");
  assert.equal(run.reel.setting, setting);
  assert.equal(run.reel.pending.at(-1).games, 3, "天井のカウントは持ち越す");
  const now = run.reel.note.periods[1];
  eq(now, { since: run.reel.settingSince, spins: 1, big: 0, reg: 1, bell: 0, cherry: 1, replay: 0,
    freeze: 0, current: 0, maxGap: 1, history: [{ ...run.reel.settingSince, kind: "REG", games: 1, ren: false, spin: 4, period: 1, chain: 1 }] });
  spin("cherry", "big"); spin("miss");
  const beforeLoad = plain(reel.noteSummary(run.reel));
  core.save(); core.load(); run = core.state;
  eq(reel.noteSummary(run.reel), beforeLoad);
  spin("freeze");
  const totals = reel.noteSummary(run.reel);
  eq(totals.rows, [["BIG", 2, "1/3.5"], ["REG", 1, "1/7.0"], ["ボーナス合算", 4, "1/1.8"],
    ["チェリー", 2, "1/3.5"], ["ベル", 1, "1/7.0"], ["リプレイ", 0, "—"]]);
  eq(totals.periodStats.past, [{ period: 0, ...first }]);
  const period = totals.periodStats.current;
  eq([period.spins, period.big, period.reg, period.freeze, period.cherry, period.maxGap], [4, 1, 1, 1, 2, 2]);
  eq(period.history.map(h => [h.kind, h.games, h.ren]), [["FREEZE", 2, true], ["BIG", 1, true], ["REG", 1, false]]);
  assert.equal(totals.history.at(-2).games, 3);
  run.chapter++;
  spin("replay");
  const next = reel.noteSummary(run.reel);
  eq(next.periodStats.past, [period, ...totals.periodStats.past]);
  assert.equal(next.periodStats.current.spins, next.spins - totals.spins);
  assert(next.periodStats.current.replay >= 1);
  assert.equal(run.reel.freezeCount, 1);
  assert.equal(next.freezeLog.length, 1);
}

// 4項目だけの旧セーブに追記しても、過去の期間や期間不明の履歴を今回に混ぜない。
{
  const run = core.newGame();
  Object.assign(run, { phase: "daily", day: 3 });
  const legacy = { spins: 6, big: 1, reg: 0, bell: 2 };
  Object.assign(run.reel, { installed: true, setting: 2, settingSince: { chapter: 1, day: 2 }, count: 6,
    note: { periods: { 0: { ...legacy } }, big: 1, bell: 2, history: [{ kind: "BIG", games: 5 }] } });
  const spin = role => {
    run.reel.lock = { count: run.reel.count, role, overlap: null, cue: "" };
    reel.onAction({ spent: 10 });
  };
  spin("reg");
  const current = reel.noteSummary(run.reel).periodStats.current;
  assert.equal(current.partial, true);
  eq(basic(current), { period: 0, ...legacy, spins: 7, reg: 1 });
  eq(current.history.map(h => h.kind), ["REG"]);
  run.day += 7;
  for (let i = 0; i < 12; i++) spin("big");
  const summary = reel.noteSummary(run.reel);
  assert.equal(summary.partial, true, "累計へ追記した後も旧版の未記録項目は不明のまま");
  assert.equal(summary.big, 13);
  assert.equal(summary.history.length, 10);
  assert.equal(summary.periodStats.current.big, 12);
  assert.equal(summary.periodStats.current.history.length, 10);
  eq(summary.periodStats.past, [current]);
}

// 固定シード群から連チャンの実例を探す。リプレイも1回転として前回当選との差を数える。
let renSeed = null, sawLongGap = false, sawFive = false, sawSix = false, sawEarlyFirst = false;
for (let seed = 1; seed <= 32; seed++) {
  const machine = { seed, count: 0, missRun: 0, bonusGap: 0, zoneLeft: 0, bonusCount: 0, freezeCount: 0, setting: 3 };
  let previousBonus = null;
  for (let action = 0; action < 300; action++) {
    for (const r of reel.core.spinSeries(machine, {})) {
      const win = reel.core.PEKA.includes(r.role) || !!r.overlap;
      const gap = previousBonus === null ? r.n + 1 : r.n - previousBonus;
      assert.equal(r.games, gap, `games: seed=${seed}, spin=${r.n}`);
      assert.equal(r.ren, win && previousBonus !== null && gap <= 5, `ren: seed=${seed}, spin=${r.n}`);
      if (r.ren) renSeed ??= seed;
      if (win && previousBonus !== null && gap >= 6) sawLongGap = true;
      if (win && previousBonus !== null && gap === 5) sawFive = true;
      if (win && previousBonus !== null && gap === 6) sawSix = true;
      if (win && previousBonus === null && gap <= 5) sawEarlyFirst = true;
      if (win) previousBonus = r.n;
    }
  }
}
assert.notEqual(renSeed, null, "固定シード群に連チャン当選が実在する");
assert(sawLongGap, "6回転以上あいた当選も検証した");
assert(sawFive && sawSix, "5回転と6回転の境界を両方検証した");
assert(sawEarlyFirst, "開始5回転以内の初当選には連を付けない");

// 設定示唆の取得（フォールバックと安全確認）
for (const setting of [1, 2, 3, 4, 5, 6, 0, -1, 1.5, 7, undefined, null, NaN]) {
  const line = reel.settingHint(setting);
  assert(typeof line === "string" && line.length > 0, `settingHint must return non-empty string for setting=${setting}`);
  assert(allHintText.includes(line), `settingHint line must belong to known hint lines: ${line}`);
  if (!reel.core.SETTINGS[setting]) assert(kind("neutral").lines.includes(line), "不明な設定で確定のヒントを出さない");
}
console.log("[reel hints] PASS: cherry patterns, reach lines and 100k-spin regression, guaranteed odd/even lines, setting-specific BB/RB odds, reset and cumulative data, spoiler-free guide, period-separated history across same-day change, SAVE/LOAD, chapter redraw and legacy saves, guarded settingHint, gakkun, period observations and ren boundaries");

