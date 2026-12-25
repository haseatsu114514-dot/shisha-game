import "./legacy-board.mjs";
// 心得の盤のデータと規則（SPEC 第2版 2.2〜2.6・2.9・1.9・3.1）。
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
globalThis.document ||= { addEventListener() {} };
globalThis.window ||= {};
const storage = new Map();
globalThis.localStorage = { setItem: (k, v) => storage.set(k, String(v)), getItem: (k) => storage.get(k) ?? null, removeItem: (k) => storage.delete(k) };
const core = await import("../js/core/state.js");
const growth = await import("../js/core/growth.js");
const board = await import("../js/core/growth-board.js");
const { NODE_BY_ID: N } = board;

// ---------------------------------------------------------------- データ検査（2.9・v3）
const SHAPE_SIZE = { body: [25, 4], sense: [25, 4], wisdom: [25, 4] }; // 3つの盤は同じ大きさ（SBD60） // [能力のマス（SBD162 で極みを外して25）, 関門]
for (const k of board.BOARD_KEYS) {
  const layout = board.LAYOUTS[k];
  const [hx, hy] = board.HUB_AT[k].split(",").map(Number);
  for (const c of layout.cells) assert(Math.abs(c.x + hx) <= board.GRID.w && c.y + hy <= 0 && -(c.y + hy) <= board.GRID.h, `${k}: 横13×縦9 に収まる`);
  for (const [a, b] of layout.edges) {
    const [ax, ay] = a.split(",").map(Number), [bx, by] = b.split(",").map(Number);
    assert.equal(Math.abs(ax - bx) + Math.abs(ay - by), 1, "線は上下左右の隣だけ（斜めなし）");
  }
}
// 縦の盤の札に出す一行（SBD166）: スキル・人のマス・✦は short を持ち、全角21字まで（札の幅で1行に収まる）
for (const n of Object.values(N).filter((n) => n.kind === "skill" || n.kind === "lesson")) {
  assert(n.short && n.short.length <= 21, `${n.id} の一行（short）が21字まで: ${n.short}`);
}
for (const [k, f] of Object.entries(board.FEATURES)) assert(f.short && f.short.length <= 21, `✦ ${k} の一行`);
for (const n of Object.values(N).filter((n) => n.kind === "stat" || n.kind === "gate")) {
  const p = board.perkOf(n);
  if (p) assert(p.short && p.short.length <= 24, `${n.id} の恩恵の一行: ${p.short}`);
}
assert.notDeepEqual(board.LAYOUTS.body.edges, board.LAYOUTS.sense.edges, "盤によって形が違う");
assert.notDeepEqual(board.LAYOUTS.sense.edges, board.LAYOUTS.wisdom.edges);
// 3枚の形はそれぞれ違う（SBD64）: どの2枚を比べても、置き場所の違うマスが多い
for (const [a, b] of [["body", "sense"], ["sense", "wisdom"], ["body", "wisdom"]]) {
  const keys = (k) => new Set(board.LAYOUTS[k].cells.map((c) => c.key));
  const A = keys(a), B = keys(b), diff = [...A].filter((k) => !B.has(k)).length + [...B].filter((k) => !A.has(k)).length;
  assert(diff >= 12, `${a} と ${b} の形が違う（違うマス ${diff}）`);
}
const expect = { body: [9, 7], sense: [10, 7], wisdom: [10, 7] };
const people = {
  body: ["minto", "kuraudo", "ayatori", "hiyori", "mashiro", "da_silva", "sensu"],
  sense: ["sumi", "adam", "tsumugi", "ageha", "steve", "rio", "master_hookah"],
  wisdom: ["naru", "kumicho", "volk", "samechan", "sheikh", "dr_charcoal", "noor"],
};
assert.equal(new Set(board.LESSONS.map(l => l.who)).size, 21);
for (const id of ["M-W1", "M-W2", "M-W6"]) assert(!N[id], "旧スミさんのIDは再利用しない");
for (const k of board.BOARD_KEYS) {
  const nodes = board.boardNodes(k);
  assert.equal(nodes.filter((n) => n.kind === "stat").length, SHAPE_SIZE[k][0]+(k==="body"?1:0), `${k}: 能力のマス`);
  assert.equal(board.STAT_SQUARES[k], SHAPE_SIZE[k][0]);
  assert.equal(nodes.filter((n) => n.kind === "gate").length, SHAPE_SIZE[k][1], `${k}: 関門`);
  assert.equal(nodes.filter((n) => n.kind === "skill").length, expect[k][0], `${k}: スキル`);
  assert.equal(nodes.filter((n) => n.kind === "lesson").length, expect[k][1], `${k}: 授業`);
  assert.deepEqual(nodes.filter(n => n.kind === "lesson").map(n => n.who).sort(), people[k].sort());
  assert.equal(nodes.reduce((sum, n) => sum + n.cost, 0), 74);
  assert.equal(new Set(nodes.map((n) => n.cell)).size, nodes.length, "1マスに1つ");
  assert.equal(nodes.filter((n) => n.peak).length, 0, "極みは無い（SBD162）");
  const kindAt = (cell) => board.LAYOUTS[k].cells.find((c) => c.key === cell).kind;
  for (const n of nodes.filter((x) => x.kind !== "stat")) assert.equal(kindAt(n.cell), n.kind === "gate" ? "gate" : "spot", `${n.id} の置き場所`);
  // どの章のマスも、その章までに開くマスだけで紋から届く（2.3）
  for (let ring = 1; ring <= 5; ring++) {
    const reach = new Set();
    for (let more = true; more;) {
      more = false;
      for (const n of nodes) if (n.ring <= ring && !n.peak && !reach.has(n.id) && n.links.some((l) => l === board.HUB || reach.has(l))) { reach.add(n.id); more = true; }
    }
    assert.deepEqual(nodes.filter((n) => n.ring <= ring && !n.peak && !reach.has(n.id)).map((n) => n.id), [], `${k} 第${ring}章`);
  }
  // 第1章のスキルと、第1章の物語のスミさんの授業（蒸らしアタック）は、関門を越えずに届く（色の火種は第1章の終わりまで来ない）
  for (const n of nodes.filter((x) => (x.kind === "skill" && x.ring === 1) || x.id === "M-S1")) {
    const reach = new Set();
    for (let more = true; more;) {
      more = false;
      for (const m of nodes) if (m.kind !== "gate" && !reach.has(m.id) && m.links.some((l) => l === board.HUB || reach.has(l))) { reach.add(m.id); more = true; }
    }
    assert(reach.has(n.id), `${n.id} は関門なしで届く`);
  }
}
// v9（SBD62）: 紋は下の端。第1章の人の授業は関門なし、第2章からの人の授業は関門の先。
// どの関門の先にも強いスキルがある。誰の授業へ先に進んでも、ほかの授業が遠くならない。
for (const k of board.BOARD_KEYS) {
  const hubSides = board.boardNodes(k).filter((n) => n.links.includes(board.HUB)).map((n) => n.cell).sort();
  assert.deepEqual(hubSides, ["-1,0", "0,-1", "1,0"], `${k}: 紋から出る道は左・右・上の3本`);
}
// v14（SBD149「すぐ授業まで行けるのに、行った時点ではまだ好感度が足りない、が起こりやすい」）: ♥が要る授業は奥へ。
// 第1章の人は六角のスキルの先（紋から火種6〜7）、第2章からの人は色の台座の先のいちばん奥（台座から能力のマス2つ先）。
// ♥を問わない授業（スミさんなど）は今までどおり近く。
for (const l of board.LESSONS) {
  const locked = !!(l.need || l.rival); // 錠のある授業（♥か、ライバルは1対1の勝利）は奥に置く
  // 王煙楼・博士は章の終わりの人（SBD91）。もともと♥を問わず台座のすぐ先にいるので、「台座から2つ先」の置き方の対象外
  const deepPlaced = locked && !["M-S7", "M-W9"].includes(l.id);
  const route = board.pathTo(l.id, new Set()).path.filter((id) => id !== l.id);
  const cost = board.pathTo(l.id, new Set()).cost - N[l.id].cost; // 道のり（人のマス自身の火種1は除く。SBD163）
  const gates = route.filter((id) => N[id].kind === "gate").length;
  if ((l.ring ?? 1) === 1) {
    assert.equal(gates, 0, `${l.id}: 第1章の人の授業は関門なし`);
    assert.equal(N[l.id].band, 1, `${l.id}: 近くの帯`);
    if (locked) {
      assert.deepEqual(N[l.id].links.map((id) => N[id].kind), ["skill"], `${l.id}: 錠のある授業は、六角のスキルの先だけにつながる`);
      assert.equal(N[N[l.id].links[0]].ring, 1, `${l.id}: 第1章のスキル`);
      assert(cost >= 6 && cost <= 7, `${l.id}: 紋から火種6〜7（${cost}）`);
    } else {
      assert(route.length <= 3 && cost <= 3, `${l.id}: ♥を問わない授業は紋のそば（${route.length}マス）`);
    }
  } else {
    assert.equal(gates, 1, `${l.id}: 第2章からの人の授業は関門の先`);
    assert.equal(N[l.id].band, 3, `${l.id}: 関門の先の帯`);
    if (deepPlaced) {
      const beyond = route.slice(route.findIndex((id) => N[id].kind === "gate") + 1);
      assert.deepEqual(beyond.map((id) => N[id].kind), ["stat", "stat"], `${l.id}: ♥が要る授業は、台座から能力のマス2つ先（いちばん奥）`);
      assert.deepEqual(N[l.id].links, [beyond[1]], `${l.id}: 道の端（その先は無い）`);
    }
    assert(cost <= 10, `${l.id}: 紋から遠すぎない（火種${cost}）`);
  }
  // 錠のある授業は、どれも紋から火種5以上（最初にもらう火種だけで、通りすがりに届かない）
  if (locked) assert(cost >= 5, `${l.id}: 紋から火種5以上（${cost}）`);
  assert.equal(N[l.id].ring, l.ring ?? 1, `${l.id}: 授業の章はデータどおり`);
  const others = new Set(board.LESSONS.filter((x) => x.id !== l.id && x.board === l.board).flatMap((x) => board.pathTo(x.id, new Set()).path));
  assert(board.pathTo(l.id, others).cost <= board.pathTo(l.id, new Set()).cost, `${l.id}: 先に進んだ道で遠くならない`);
}
// 帯と強さ: 火種4のスキルは近く、6と8は関門の先。どの関門の先にもスキルがある
for (const s of board.SKILLS) assert.equal(N[s.id].band, s.cost === 4 ? 1 : s.cost === 2 ? 2 : 3, `${s.id}（火種${s.cost}）の帯: 4＝近く・2＝中ほど・5と6＝関門の先（v16 で7→6）`);
for (const k of board.BOARD_KEYS) assert.deepEqual([...board.SKILLS,...board.STAT_UPGRADES].filter((s) => s.board === k).map((s) => s.cost).sort(), [2, 2, 2, 2, 4, 4, 5, 5, 6, 6], `${k}: スキルの火種（v16 で店番のスキル2を足し、7→6）`);
for (const k of board.BOARD_KEYS) {
  const nodes = board.boardNodes(k);
  for (const gate of nodes.filter((n) => n.kind === "gate")) {
    const beyond = new Set([gate.id]);
    for (let more = true; more;) {
      more = false;
      for (const n of nodes) if (!beyond.has(n.id) && n.kind !== "gate" && n.band === 3 && n.links.some((l) => beyond.has(l))) { beyond.add(n.id); more = true; }
    }
    assert(nodes.some((n) => beyond.has(n.id) && n.kind === "skill"), `${gate.id}: 関門の先に強いスキル`);
  }
  const bands = [1, 2, 3].map((b) => nodes.filter((n) => n.kind === "stat" && !n.peak && n.band === b).length);
  assert.deepEqual(bands, [9, k==="body"?9:8, 8], `${k}: 能力のマスは 近く9・中ほど8・関門の先8`);
  // v13「輪つきの木」（SBD73）
  {
    const V = nodes.length + 1; // 紋を含む
    const E = new Set(nodes.flatMap((n) => n.links.filter((l) => l !== board.HUB).map((l) => [n.id, l].sort().join("|")))).size + nodes.filter((n) => n.links.includes(board.HUB)).length;
    assert(E >= V, `${k}: 輪が1つ以上ある（辺${E} ≥ 頂点${V}）`);
    const hubPerks = nodes.filter((n) => n.links.includes(board.HUB)).map((n) => n.perk);
    assert.equal(new Set(hubPerks).size, 3, `${k}: 紋の隣3つの恩恵は全部違う（${hubPerks}）`);
    const byId = Object.fromEntries(nodes.map((n) => [n.id, n]));
    for (const n of nodes) if (n.kind === "stat") for (const a of n.links) for (const c of n.links) {
      if (a === c || a === board.HUB || c === board.HUB) continue;
      if (byId[a]?.kind === "stat" && byId[c]?.kind === "stat" && byId[a].perk === n.perk && byId[c].perk === n.perk) assert.fail(`${k}: 同じ恩恵が3つ並ぶ ${a}-${n.id}-${c}`);
    }
    const notables = nodes.filter((n) => n.notable);
    assert.equal(notables.length, 3, `${k}: 要のマスは3つ`);
    assert.deepEqual(notables.map((n) => n.band).sort(), [1, 2, 3], `${k}: 要のマスは 近く・中ほど・関門の先 に1つずつ`);
    for (const n of notables) { assert.equal(n.kind, "stat"); assert.equal(n.cost, 1); assert.equal(board.NOTABLES[n.notable].board, k); }
    // 普通のマスの袋小路（線が1本だけ）は無い（授業・スキル・極みの手前は除く）
    for (const n of nodes) if (n.kind === "stat" && !n.peak) {
      // K20はオーナー指定の置き換え。旧セーブの道を変えず、元の脇道の接続を厳密に保持する。
      if(n.id==="K20"){assert.deepEqual(n.links,["B9"]);continue;}
      const deg = n.links.length;
      const onlyToSpot = deg === 2 && n.links.some((l) => byId[l] && byId[l].kind !== "stat" && byId[l].kind !== "gate");
      assert(deg >= 2, `${k} ${n.id}: 能力のマスの袋小路`);
      void onlyToSpot;
    }
    // 通行料のスキル（線が2本＝通り抜けられる）: 才能は K03/K04（火種4）が弧の上、感覚・理論は火種2のスキルが輪の上
    // v15（SBD154）のユニークなスキル（K25〜K27）と v16（SBD157）の店番のスキル（K28〜K30）は道の脇の行き止まりで、通行料ではない
    const sideSkills = ["K25", "K26", "K27", "K28", "K29", "K30"];
    const tolls = k === "body" ? ["K03", "K04"] : nodes.filter((n) => n.kind === "skill" && n.cost === 2 && !sideSkills.includes(n.id)).map((n) => n.id);
    for (const id of ["K25", "K26", "K27"].filter((x) => byId[x])) {
      assert.deepEqual(byId[id].links.map((l) => N[l].cell), ["0,-2"], `${id}: 紋の上の道の脇（行き止まり）`);
      assert.equal(byId[id].ring, 2, `${id}: 第2章から`);
    }
    // 店番のスキル（SBD157）: 才能はユニークなスキルの向かい、感覚は渦の内側、理論は「注文の読み」のマスの隣。どれも関門なしで第2章から
    const floorSide = { body: ["K28", "0,-2"], sense: ["K29", "3,-3"], wisdom: ["K30", "0,-3"] }[k];
    const floorSkill = byId[floorSide[0]];
    assert.deepEqual(floorSkill.links.map((l) => N[l].cell), [floorSide[1]], `${floorSkill.id}: 道の脇（行き止まり）`);
    assert.equal(floorSkill.ring, 2, `${floorSkill.id}: 第2章から`);
    assert.equal(floorSkill.band, 2, `${floorSkill.id}: 関門なしの中ほど`);
    assert.equal(floorSkill.cost, 2, `${floorSkill.id}: 火種2`);
    assert.equal(floorSkill.scene, "店番");
    if (k === "wisdom") assert.equal(N[floorSkill.links[0]].perk, "floorMatch", "フロアを読むは注文の読みのマスの隣");
    for (const id of tolls) assert(byId[id].links.length >= 2, `${id}: 通行料のスキルは通り抜けられる`);
  }
  // 授業は会う章の順に紋から遠い（SBD65）: どの章の授業も、前の章の授業より近くない。
  // v14（SBD149）から、これは♥を問わない授業どうしの決まり。♥が要る授業の距離は「♥5になる頃に届く」で決め（上の検査）、
  // 章の順は色の台座と章の結界が守る（第2章からの人の授業は、その章にならないと届かない）
  const costOf = (ring) => board.LESSONS.filter((l) => l.board === k && !l.need && !l.rival && (l.ring ?? 1) === ring).map((l) => board.pathTo(l.id, new Set()).cost);
  for (let r = 1; r < 4; r++) for (let r2 = r + 1; r2 <= 4; r2++) {
    const a = costOf(r), b = costOf(r2);
    if (a.length && b.length) assert(Math.max(...a) <= Math.min(...b), `${k}: 第${r}章の授業（${a}）は第${r2}章の授業（${b}）より近い`);
  }
  // 第2章の関門は紋のそば
  for (const gate of nodes.filter((n) => n.kind === "gate" && n.ring === 2)) assert(board.pathTo(gate.id, new Set()).cost <= 4, `${gate.id}: 紋のそば`);
  // 紋の場所は盤ごとに違う（SBD65）
  assert.equal(new Set(Object.values(board.HUB_AT)).size, 3, "紋の場所は3枚とも違う");
}
// 恩恵は帯の倍率（近く×2・中ほど×2.5・関門の先×3。近くは 2026-11-11 に ×1 → ×2。SBD111）
{
  assert.deepEqual(board.PERK_TIERS.slice(1).map((t) => t.mult), [2, 2.5, 3], "近く×2・中ほど×2.5・色のマスの先×3");
  // 帯の倍率: 同じ恩恵（要のマスでない）が 近く・中ほど・関門の先 にあれば、1マスの単位にその帯の倍率が掛かる
  const plain = board.boardNodes("body").filter((n) => n.kind === "stat" && !n.peak && !n.notable && !n.worth);
  const sample = plain.find((n) => [1, 2, 3].every((b) => plain.some((m) => m.perk === n.perk && m.band === b)));
  assert(sample, "3つの帯にまたがる恩恵がある");
  const unit = board.SQUARE_PERKS.body.perks[sample.perk].value; // 効果の値は文章でなくデータの value（2026-12-13 の改修で文章から数字を外した）
  for (const b of [1, 2, 3]) {
    const node = plain.find((m) => m.perk === sample.perk && m.band === b);
    assert.equal(board.perkTotals("body", new Set([node.id])).find((p) => p.key === sample.perk).sum, unit * board.PERK_TIERS[b].mult, `帯${b}は×${board.PERK_TIERS[b].mult}`);
  }
  assert.equal(board.perkOf(plain.find((m) => m.band === 3)).tierName, "色のマスの先");
  const { perkMultiplier } = await import("../js/core/growth-effects.js");
  // 色の台座（SBD89）: 色の火をはめると先へ進めて、台座の能力も手に入る。各盤の4つの台座に、その盤の4つの能力を1つずつ。台座1つ＝台座の先のマス×4/3
  for (const k of board.BOARD_KEYS) {
    const gates = board.boardNodes(k).filter((n) => n.kind === "gate");
    assert.deepEqual(gates.map((g) => g.perk).sort(), { body: ["charm", "sleep", "stage", "stamina"],
      sense: ["breath", "dodge", "heat", "pull"], wisdom: ["coal", "gauge", "leaf", "tongue"] }[k], `${k}: 台座の能力は盤の4つの能力を1つずつ`);
    for (const g of gates) {
      const p = board.perkOf(g), u = board.SQUARE_PERKS[k].perks[g.perk].value;
      assert.equal(p.tierName, "色のマス");
      assert.equal(perkMultiplier(g), board.GATE_TIER.mult, `${g.id}: 台座は×${board.GATE_TIER.mult}`);
      const expected = g.perk === "stage" ? 1.1 : u * board.GATE_TIER.mult;
      assert.equal(board.perkTotals(k, new Set([g.id])).find((x) => x.key === g.perk).sum, expected, `${g.id}: 華は1点を超えた分だけ減衰`);
    }
    const g0 = gates[0], unit = board.SQUARE_PERKS[k].perks[g0.perk].value;
    const before = board.perkTotals(k, new Set()).find((p) => p.key === g0.perk).sum;
    const after = board.perkTotals(k, new Set([g0.id])).find((p) => p.key === g0.perk).sum;
    assert.equal(after - before, unit * board.GATE_TIER.mult, `${k}: はめた台座の能力が合計に入る`);
  }
  const notable = board.boardNodes("body").find((n) => n.notable === "ironsleep");
  assert.equal(board.perkOf(notable).notable.name, "不眠の体");
  assert.equal(board.perkTotals("body", new Set([notable.id])).find((p) => p.key === "sleep").sum, 18, "金のマス（要）は帯の倍率×2（SBD73 で×1.5、SBD162 で×2）。眠りの単位は3（2026-11-02 に2・SBD160 で3）。文章には数字を出さない（2026-12-13 の改修）ので、効き目は合計で確かめる");
  for (const n of board.NODES.filter((x) => x.kind === "stat" && !x.peak)) assert(board.SQUARE_PERKS[n.board].perks[n.perk], `${n.id}: 恩恵が決まっている`);
}
// 店番の能力は近くと色のマスの先に分け、両方灯した分をそのまま足す。
for (const [key, boardKey, ids, amounts] of [
  ["floorRare", "body", ["B8", "B22"], [2, 3]],
  ["floorTop", "sense", ["S9", "S16"], [4, 6]],
  ["floorMatch", "wisdom", ["W7", "W16"], [4, 6]],
]) {
  const total = (ids) => board.perkTotals(boardKey, new Set(ids)).find((p) => p.key === key).sum;
  assert.deepEqual(ids.map((id) => total([id])), amounts);
  assert.equal(total(ids), amounts[0] + amounts[1]);
  assert.deepEqual(ids.map((id) => N[id].band), [1, 3]);
}
for (const [id, value] of Object.entries({ B2: 12, B17: 1.2, S3: 16, S14: 24, W1: 8, W13: 12 })) { // B17 の華は1点を超えた分の15%を加える
  const n = N[id];
  assert.equal(Math.round(board.perkTotals(n.board, new Set([id])).find((p) => p.key === n.perk).sum * 10) / 10, value);
}
assert.deepEqual(board.HIDANE_NAME, { any: "火種", body: "紅火", sense: "蒼火", wisdom: "翠火" }, "火種の名前（SBD62）");

// 各スキル・授業は、データの章（届けたい章）までに開く
for (const item of [...board.SKILLS, ...board.STAT_UPGRADES, ...board.LESSONS]) assert(N[item.id].ring <= (item.ring ?? 1), `${item.id} の章`);
assert.equal(board.SKILLS.length, 29, "K20は通常マスへ変更（2026-11-01 オーナー指示）。v15（SBD154）でユニークなスキル3つ、v16（SBD157）で店番のスキル3つを足して29");
// v16（SBD157）: 店番のスキルを足しても盤の大きさを保つため、火種7の強いスキル（各盤2つ）を6にした
assert.deepEqual(["K12", "K13", "K11", "K14", "K17", "K09"].map((id) => N[id].cost), [6, 6, 6, 6, 6, 6]);
assert.equal(board.SKILLS.filter((s) => s.cost === 7).length, 0, "火種7のスキルは無い（v16）");
const bodyCore = new Set(board.boardNodes("body").filter(n => n.kind === "stat" && !n.peak && n.id !== "K20").map(n => n.id));
assert.equal(board.statCount("body", new Set([...bodyCore, "K20"])), 25);
assert.equal(board.statsFilled("body", bodyCore), true, "K20は全部灯した判定に含めない");
assert.deepEqual(board.BOARD_KEYS.map(board.statTotal), [25, 25, 25]);
assert.equal(N.K20.kind,"stat");assert.equal(N.K20.perk,"charm");assert.equal(N.K20.cost,2);
assert.equal(board.perkTotals("body", new Set(["K20"])).find((p) => p.key === "charm").sum, 10, "火種2のマスは恩恵も2マス分（SBD112。人柄の基準は SBD160 で1→2）。文章には数字を出さない（2026-12-13 の改修）ので、効き目は合計で確かめる");
for (const k of board.BOARD_KEYS) {
  const sk = [...board.SKILLS,...board.STAT_UPGRADES].filter((x) => x.board === k);
  assert.equal(sk.reduce((n, x) => n + x.cost, 0), 38, `${k}: スキルの火種は各38（v15 でユニークなスキルの火種2を足した。v16 は店番のスキルの2を、火種7→6の2つで相殺）`);
  assert.equal(sk.filter((x) => x.ring === 1).length, 2, `${k}: 第1章のスキルは各2つ`);
  const squares = board.boardNodes(k).filter((x) => x.kind !== "lesson");
  assert.equal(squares.reduce((n, x) => n + x.cost, 0), 67, `${k}: 人のマスを除く盤は各67（v15 で68。SBD162 で極み1を外した）`);
  assert.equal(board.boardNodes(k).filter((x) => x.ring === 1 && x.kind !== "lesson").reduce((n, x) => n + x.cost, 0), 17, `${k}: 第1章で開く範囲は各17（能力のマス9・スキル2つ。SBD62。人のマスは除く）`);
}
assert.equal(board.BOARD_TOTAL_COST, 201 + board.LESSONS.length, "盤の全部は 人のマスを除いて201（v15・v16 は204。SBD162 で極み3を外した）＋人のマス21（SBD163 で各火種1）");
// 中央の1周目: 設計の約140（レベル112＋節目10＋大会10＋♥5数人。SPEC 1.6a）に、大会の優勝2回ぶんの火種6（SBD110。勝率の目安は 7・6・5・3割＝WIN09）を足した約146。
// v15（SBD154）で盤が198→204になったので、設計の140だけでは 68.6%。優勝の火種（SBD110 以降の上乗せ）を数えて約7割（71.6%）
// SBD163: 人のマス（火種1）は、その人の♥5のお礼（色の火1＋火種1）でまかなえるので、7割は人のマスを除いた201で測る
assert(146 >= 0.7 * (board.BOARD_TOTAL_COST - board.LESSONS.length), "中央の1周目の火種（約146）で、3つの盤をどれも7割まで開ける");
assert.equal(board.BOARD_TOTAL_COST, growth.BOARD_TOTAL, "盤の全部と火種の上限が同じ");
// 章ごとに開く範囲（51／104／157／201／204）は SBD159（2026-12-04 オーナー「好きに育成できるように章でのロックは外したり」）で無くした。
// 盤は第1章から全部開いていて、受け取った火種より灯せる所が少なくなる章は無い（下の「規則」で第1章から全部灯せることを確かめる）
assert(board.LESSONS.every((l) => N[l.id].cost === 1), "人のマスは火種1（SBD163。前は火種いらず）");
// 段はなくした（SBD63）。段の「できること」は ✦のマスに移した
for (const name of ["STEP_TEXT", "QUALITY_STEPS", "RANKS", "LESSON_MIN_STEP", "stepOf", "stepForCount", "squaresToNextStep", "rankOfStep"]) assert.equal(board[name], undefined, `${name} は無い`);
assert.deepEqual(board.NODES.filter((n) => n.feature).map((n) => n.feature).sort(), Object.keys(board.FEATURES).sort(), "✦の機能はそれぞれ一つのマスで開く");
assert(board.NODES.filter((n) => n.feature).every((n) => n.kind === "stat" && n.band <= 2), "✦は関門なしで届くマス");

// ---------------------------------------------------------------- 規則
growth.setGrowthPreview(true);
core.newGame();
core.state.phase = "daily";
const g = growth.ensureGrowth();
assert.deepEqual(g.nodes, []);
const status = (id, pending = []) => board.nodeStatus(N[id], g, board.replay(g, pending));
const firstOf = (k) => board.boardNodes(k).find((n) => n.kind === "stat" && n.links.includes(board.HUB)).id;
const B = firstOf("body"), S = firstOf("sense"), W = firstOf("wisdom");
const nextOf = (id, exclude = []) => N[id].links.find((l) => l !== board.HUB && N[l].kind === "stat" && !exclude.includes(l));

// 火種が無い・つながっていない。章では閉じない（SBD159）
assert.equal(status(B), "short");
assert.equal(status(nextOf(B)), "far", "隣が灯っていないマスはつながっていない");
const ring2 = board.boardNodes("body").find((n) => n.ring === 2 && n.kind === "stat");
assert.equal(status(ring2.id), "far", "第2章向けのマスも第1章で鍵にならない（道がまだなだけ）");
assert(board.NODES.every((n) => status(n.id) !== "locked"), "第1章でも「章で閉じた」マスは無い");
{
  // 第1章のまま、火種と色の火が十分あれば、授業のほかは盤の全部（色の台座・関門の先の強いスキル・極み）を灯せる
  const keep = JSON.parse(JSON.stringify(g));
  Object.assign(g.hidane, { any: 400, body: 4, sense: 4, wisdom: 4 });
  const all = board.NODES.filter((n) => n.kind !== "lesson").map((n) => n.id);
  // スミさんの授業（第1章から分かる・♥いらず）は道の途中にあるので一緒に灯す
  const lit = board.replay(g, [...all, ...board.LESSONS.filter((l) => l.who === "sumi").map((l) => l.id)]).pending;
  assert.deepEqual(all.filter((id) => !lit.includes(id)), [], "第1章で盤の全部に届く");
  Object.assign(g, keep);
}
g.hidane.any = 3;
assert.equal(status(B), "available");

// 仮置き: つながった順に積む。払えない分・つながらなくなった分は外れる
const B2 = nextOf(B);
let v = board.replay(g, [B2, B]);
assert.deepEqual(v.pending.sort(), [B, B2].sort(), "仮置きの順に関係なく、つながった順に積む");
assert.equal(v.hidane.any, 1);
v = board.replay(g, [B2]);
assert.deepEqual(v.pending, [], "つながっていない仮置きは外れる");
v = board.replay(g, [B, B2, S, W]);
assert.equal(v.pending.length, 3, "火種3で3マスまで");

// 盤の伸び（SBD63）: 灯した割合と、恩恵ごとの合計
const five = new Set(["B1", "B2", "B3"]);
assert.equal(board.statCount("body", five), 3);
assert.equal(board.statRatio("body", five), 3 / board.statTotal("body"));
{
  const totals = Object.fromEntries(board.perkTotals("body", five).map((p) => [p.key, p]));
  const expect = {};
  for (const id of five) { const key = N[id].perk; expect[key] = (expect[key] || 0) + board.perkTotals("body", new Set([id])).find((p) => p.key === key).sum; }
  for (const [key, sum] of Object.entries(expect)) assert.equal(totals[key].sum, sum, `${key} の合計`);
  const all = new Set(board.boardNodes("body").map((n) => n.id));
  for (const p of board.perkTotals("body", all)) assert.equal(p.sum, p.max, `${p.key}: 全部灯すと最大`);
}

// 払い方（SBD169）: 白い火種はふつうのマスだけ、色の火は色のマスだけ
assert.deepEqual(board.paymentFor(N.K03, { any: 4, body: 1 }), { any: 4 }, "スキルは白い火種で払う");
assert.equal(board.paymentFor(N.K03, { any: 3, body: 9 }), null, "色の火はふつうのマスに使えない");
assert.equal(board.paymentFor(N.K03, { any: 3, body: 9 }, { capped: true }), null, "上限の後も、色の火はふつうのマスに使えない");
assert.equal(board.paymentFor(N.K03, { any: 1, sense: 9 }), null, "ほかの色も使えない");
assert.equal(board.paymentFor(N["M-S1"], {}), null, "人のマスも火種1が要る（SBD163）");
assert.deepEqual(board.paymentFor(N["M-S1"], { any: 1 }), { any: 1 });
assert.equal(board.spendableHidane(N.B3, { any: 0, body: 2, sense: 0, wisdom: 0 }), 0, "不足表示も白い火種だけを数える");
assert.equal(board.spendableHidane(N.B3, { any: 3, body: 2 }), 3);
assert.equal(board.spendableHidane(N.BG1, { any: 3, body: 0, sense: 2 }), 2, "色のマスは色の火を数える");
assert.equal(board.spendableHidane(N.BG1, { any: 3 }, { capped: true }), 3, "上限の後だけ白い火種も数える");
// 関門: 色つきの火種でだけ越える。その盤の色が先、無ければほかの色（SBD53）
assert.deepEqual(board.paymentFor(N.BG1, { any: 9, body: 1, sense: 1 }), { body: 1 });
assert.deepEqual(board.paymentFor(N.BG1, { any: 9, sense: 1 }), { sense: 1 }, "ほかの色でも越えられる");
assert.deepEqual(board.paymentFor(N.BG1, { any: 9 }, { capped: true }), { any: 1 }, "もう色が来ない（受け取りの上限）なら万能でも越えられる");
assert.equal(board.paymentFor(N.BG1, { any: 9 }), null, "万能の火種では越えられない");
assert.equal(N.BG1.kind, "gate");
assert.equal(board.nodeLabel(N.BG1), "才能の色のマス");

// 確定: 払った種類を記録し、火種を減らす。節目の色のために灯した数を数える
g.hidane = { any: 2, body: 1, sense: 0, wisdom: 0 };
const committed = board.lightNodes([B, B2]);
assert.deepEqual(committed.map((n) => n.id), [B, B2]);
assert.deepEqual(g.paid, { [B]: { any: 1 }, [B2]: { any: 1 } }, "白い火種で払う");
assert.equal(growth.hidaneTotal(g), 1);
assert.equal(g.litSince.body, 2);
assert.equal(status(B), "unlocked");

// 道（旧 目標 2.4 は 2026-12-13 の改修で廃止）: 一番安い道。灯した所は0。選んだマスまでの道の表示に使う
const route = board.pathTo("K03", new Set(g.nodes));
assert(route.path.length > 0 && route.path.at(-1) === "K03");
assert(!route.path.includes(B), "灯したマスは道に入れない");
assert.equal(route.cost, route.path.reduce((n, id) => n + N[id].cost, 0));
assert.equal(g.target, null, "目標は持たない（旧セーブの目標も読み込みで消える）");

// 授業の錠（2.6）: スミさんは条件なし／ほかは♥5（段の条件は SBD63 でなくした）。まだ会っていない相手は伏せる
g.hidane.any = 50;
const senseStats = board.boardNodes("sense").filter((n) => n.kind === "stat" && n.ring === 1).map((n) => n.id);
const lessonPath = board.pathTo("M-S1", new Set()).path.filter((id) => id !== "M-S1");
assert.equal(status("M-S1"), "far", "道が届いていない");
assert.equal(board.lessonLock(N["M-S1"], new Set()), null, "スミさんの授業は錠なし（好感度・段の条件なし）");
const lessonStats = lessonPath;
assert.equal(board.lessonLock(N["M-S2"], new Set(lessonStats))?.battle, true, "アダムのマスはライバル: 1対1の勝利が要る（2026-12-13 の改修。好感度は見ない）");
assert.equal(board.hasMet("adam"), false);
assert.equal(board.hasMet("sumi"), true, "スミさんは最初から知っている");
core.state.affinity.adam = 999;
assert.equal(board.lessonLock(N["M-S2"], new Set(lessonStats))?.battle, true, "好感度だけでは開かない");
core.state.flags._battle_wins = { adam: true };
assert.equal(board.lessonLock(N["M-S2"], new Set(lessonStats)), null, "1対1で勝てば開く");
assert.equal(board.hasMet("adam"), true);
{
  // 「フェスタの煙」は以前の♥5条件に戻す。旧版で解放した分は勝利記録ごと引き継ぐ。
  const festa = N["M-B6"];
  assert.equal(board.isRivalLesson(festa), false);
  assert.equal(festa.need, 5);
  core.state.affinity.da_silva = 65;
  const lock = () => board.lessonLock(festa, new Set());
  assert.equal(lock()?.heartNow, 4);
  core.state.affinity.da_silva = 66;
  assert.equal(lock(), null, "♥5なら勝負不要");
  core.state.affinity.da_silva = 33;
  core.state.flags._battle_wins.da_silva = true;
  assert.equal(lock(), null, "旧版で既に勝った人の錠は閉じない");
  assert.equal(core.state.flags._battle_wins.da_silva, true);
  delete core.state.flags._battle_wins.da_silva;
  delete core.state.affinity.da_silva;
}
// 灯すと今のゲームのフラグが立つ（アタックを習得）
g.nodes = []; g.paid = {};
const lessonRun = board.pathTo("M-S1", new Set()).path;
assert(lessonRun.includes("M-S1"), "♥の条件が無ければ道の先で灯せる");
board.commitPending(lessonRun);
// 灯したその場で身につく（SBD163。相談の手順は無い）
assert.equal(core.state.flags._sumi_attack_learned, true, "灯したらすぐ身につき、フラグが立つ");
assert.deepEqual(growth.readyLessons("sumi"), [], "相談待ちは無い");
assert.equal(growth.lessonLearned("M-S1"), true);
assert.equal(growth.learnLesson("M-W10"), false, "灯していない授業は習得できない");
core.state.affinity.adam = 0;

// 人のマスも火種1で灯す（SBD163）。火種0では灯せず、火種1あれば「できることがある」
{
  const keep = { nodes: [...g.nodes], learned: [...g.learned], hidane: { ...g.hidane } };
  g.nodes = lessonStats.filter((id) => id !== "M-S1"); g.learned = []; g.hidane = { any: 0, body: 0, sense: 0, wisdom: 0 };
  assert.equal(status("M-S1"), "short", "火種0では人のマスも灯せない");
  assert.equal(board.hasUsableHidane(g), false);
  g.hidane.any = 1;
  assert.equal(status("M-S1"), "available");
  assert.equal(board.hasUsableHidane(g), true, "火種1で人のマスが灯せる");
  g.hidane.any = 0;
  g.nodes = [];
  assert.equal(board.hasUsableHidane(g), false, "道が届かず火種も無ければ、できることは無い");
  Object.assign(g, keep);
}

// 色の火種で詰まらない: 合計272（関門22ぶんの色＋万能）を、どんな順で灯しても全部灯せる（#1801 引継ぎ B）
{
  const keep = { nodes: [...g.nodes], learned: [...g.learned], hidane: { ...g.hidane }, earned: g.earned };
  core.state.chapter = 5;
  const metBefore = { ...core.state.met }, flagsBefore = { ...core.state.flags };
  core.state.met = { ...(core.state.met || {}) };
  for (const l of board.LESSONS) core.state.met[l.who] = true; // 小道は会った人の分だけ出るので、全員に会った状態で
  core.state.flags._ch4_sheikh_revealed = true;
  core.state.flags._ch5_cleared = true;
  core.state.flags._battle_wins = Object.fromEntries(board.LESSONS.filter((l) => l.rival).map((l) => [l.who, true])); // ライバルは全員に勝った状態で試す
  const gates = board.NODES.filter((n) => n.kind === "gate").length;
  const paid = board.NODES.filter((n) => n.cost > 0 && !(n.kind === "lesson" && n.need)); // ♥5が要る人のマスは、この試行では仲良くなっていないので除く
  let seed = 7;
  const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
  for (let trial = 0; trial < 30; trial++) {
    const colors = [0, 0, 0]; for (let i = 0; i < gates + 6; i++) colors[Math.floor(rnd() * 3)]++; // 色は偏って届く（関門より少し多い）
    g.nodes = []; g.learned = []; g.earned = board.BOARD_TOTAL_COST;
    g.hidane = { any: board.BOARD_TOTAL_COST - gates - 6, body: colors[0], sense: colors[1], wisdom: colors[2] };
    for (let guard = 0; guard < 400; guard++) {
      const view = board.replay(g, []);
      const open = paid.filter((n) => board.nodeStatus(n, g, view) === "available");
      if (!open.length) break;
      board.commitPending([open[Math.floor(rnd() * open.length)].id]);
    }
    assert.equal(paid.filter((n) => !g.nodes.includes(n.id)).length, 0, `試行${trial}: 全部灯せる`);
  }
  core.state.chapter = 1;
  core.state.met = metBefore; core.state.flags = flagsBefore;
  Object.assign(g, keep);
}

// 授業はいつも盤に出るが、その人に会っていて、その章まで来るまでは中身を伏せる（SBD67。シェイクは正体が明かされてから）
{
  const gg = growth.ensureGrowth();
  const known = (id) => board.lessonKnown(N[id], gg);
  assert.equal(board.lessonShown(N["M-B2"], gg), true, "授業のマスはいつも盤に出る");
  assert.equal(known("M-B2"), false, "まだ会っていないクラウドの授業は伏せる");
  assert.equal(board.nodeStatus(N["M-B2"], gg, board.replay(gg, [])), "sealed", "第1章では第2章の人の授業は伏せた錠（盤の章のロックは無い。SBD159）");
  assert.equal(board.NODES.filter((n) => n.trail).length, 0, "授業だけにつながる小道のマスは無い");
  assert.equal(known("M-S1"), true, "スミさんは最初から");
  core.state.affinity.kuraudo = 1;
  assert.equal(known("M-B2"), false, "会っていても、その章まで来るまでは伏せる");
  core.state.chapter = 2;
  assert.equal(known("M-B2"), true, "会っていて、その章まで来たら分かる");
  core.state.affinity.kuraudo = 0;
  assert.equal(known("M-B2"), false, "その章でも、会うまでは伏せる");
  assert.equal(board.nodeStatus(N["M-B2"], gg, board.replay(gg, [])), "sealed", "伏せている授業は灯せない");
  core.state.chapter = 5;
  core.state.affinity.sheikh = 1;
  assert.equal(known("M-W8"), false, "シェイクは正体が明かされるまで伏せる");
  core.state.flags._ch4_sheikh_revealed = true;
  assert.equal(known("M-W8"), true);
  core.state.affinity.sheikh = 0; delete core.state.flags._ch4_sheikh_revealed;
  core.state.affinity.hiyori = 1;
  assert.equal(known("M-B4"), false, "ひよりの授業は斧投げを明かすまで伏せる（SBD71）");
  core.state.flags._hiyori_real_self_known = true;
  assert.equal(known("M-B4"), true);
  core.state.affinity.hiyori = 0; delete core.state.flags._hiyori_real_self_known;
  core.state.chapter = 1;
}

// 旧セーブで既読の場面IDは残す。追加の2人は現行の即時習得のみ。
{
  const files = ["growth_lessons", "ch1_sumi"].map((f) => JSON.parse(readFileSync(new URL(`../../data/dialogue/${f}.json`, import.meta.url), "utf8")).dialogues);
  const ids = new Set(files.flat().map((d) => d.dialogue_id));
  for (const l of board.LESSONS) {
    if (["M-W10", "M-B7"].includes(l.id)) { assert(!l.scene); continue; }
    assert(l.scene, `${l.id}: 相談の場面がある`);
    assert(ids.has(l.scene), `${l.id}: 場面 ${l.scene} の台詞がある`);
  }
}

// 大会後に相談する授業は、その時の関係と時系列に合わせて分かれる（交流の時系列ルール・SPEC 2.6）。
// なる（第3章の後はさん付けなし）・あげは（第4章からはため口。恋人ルートの呼び捨てとも食い違わないよう名前を呼ばない）・スティーブ（大会後の東京ではその夜がピザの夜）。
{
  const vm = await import("node:vm");
  const { tournamentFinished } = await import("../js/core/story-context.js");
  const engine = readFileSync(new URL("../js/vn/engine.js", import.meta.url), "utf8");
  const start = engine.indexOf("function handleCondition("), end = engine.indexOf("\n}\n", start);
  assert(start >= 0 && end > start, "engine handleCondition");
  const scenes = Object.fromEntries(JSON.parse(readFileSync(new URL("../../data/dialogue/growth_lessons.json", import.meta.url), "utf8")).dialogues.map((d) => [d.dialogue_id, d]));
  const ctx = vm.createContext({ tournamentFinished, DB: { dialogues: {} }, STAT_EN: {}, hooks: {}, jumpTo: () => { throw new Error("lesson scenes branch in place"); } });
  vm.runInContext(engine.slice(start, end + 2), ctx);
  const rows = (id, chapter, phase = "daily") => {
    const d = scenes[id];
    const running = { queue: [...d.lines], branches: d.branches || {} }, out = [];
    Object.assign(ctx, { state: { chapter, phase, flags: {}, stats: {} }, running });
    while (running.queue.length) { const line = running.queue.shift(); if (line.type === "condition") ctx.handleCondition(line); else out.push(line); }
    return out;
  };
  const said = (id, chapter, phase, who = "hajime") => rows(id, chapter, phase).filter((l) => l.speaker === who).map((l) => l.text);
  for (const id of ["lesson_naru_watch", "lesson_steve_pizza", "lesson_ageha_zuboo"]) {
    const conditions = scenes[id].lines.filter((l) => l.type === "condition");
    assert(conditions.length >= 1, `${id}: 大会後で分かれる`);
    for (const c of conditions) {
      assert.equal(c.condition_type, "tournament_finished"); assert.equal(c.tournament_chapter, 3);
      assert(scenes[id].branches?.[c.next_true]?.length && scenes[id].branches?.[c.next_false]?.length, `${id}: 両方の分岐がある`);
    }
  }
  for (const [chapter, phase] of [[1, "daily"], [2, "daily"], [3, "daily"], [3, "tournament"]]) {
    const naru = said("lesson_naru_watch", chapter, phase).join("\n");
    assert.match(naru, /なるさん/, `第${chapter}章 ${phase}: 大会前はなるさん`);
    assert.doesNotMatch(naru, /なるって/);
    assert.match(said("lesson_ageha_zuboo", chapter, phase).join("\n"), /ですか/, "大会前のあげはさんには丁寧語");
    assert(rows("lesson_steve_pizza", chapter, phase).some((l) => l.text === "グッド。大会が終わって、東京にいる最後の夜にしよう"));
  }
  for (const [chapter, phase] of [[3, "aftermath"], [4, "daily"], [5, "daily"]]) {
    const naru = said("lesson_naru_watch", chapter, phase).join("\n");
    assert.match(naru, /なるって/, `第${chapter}章 ${phase}: 大会後はなる`);
    assert.doesNotMatch(naru, /なるさん/);
    for (const line of said("lesson_ageha_zuboo", chapter, phase)) assert.doesNotMatch(line, /です|ます/, `第${chapter}章のはじめはあげはさんにため口: ${line}`);
    // 恋人ルートでは「あげは」と呼び捨てになる（lover_ageha_lv1）ので、大会後の相談では名前を呼ばない。
    for (const line of said("lesson_ageha_zuboo", chapter, phase)) assert.doesNotMatch(line, /あげはさん/, `第${chapter}章: 恋人でも読める呼び方: ${line}`);
    assert(said("lesson_ageha_zuboo", chapter, phase).some((t) => t === "ちょっと相談いい？ 吸い出しのことで"));
    const agehaNarration = rows("lesson_ageha_zuboo", chapter, phase).filter((l) => !l.speaker).map((l) => l.text).join("\n");
    assert.doesNotMatch(agehaNarration, /あげはさん/, "大会後の地の文は第4・5章と同じ「あげは」");
    const steve = rows("lesson_steve_pizza", chapter, phase).map((l) => l.text || "");
    assert(steve.some((t) => t.includes("今夜")), "大会後の東京では、その夜がピザの夜");
    assert(!steve.some((t) => t.includes("大会が終わって")));
  }
  // 大会前の分岐は元の台詞のまま（行数・話者・表情）
  assert.equal(rows("lesson_naru_watch", 1).length, 13);
  assert.equal(rows("lesson_ageha_zuboo", 1).length, 16);
  assert.equal(rows("lesson_steve_pizza", 1).length, 17);
  assert.equal(rows("lesson_steve_pizza", 5).length, 17);
}

// 授業は会って相談した時だけ習う（SBD61: LIME では習えない）
{
  assert.equal(growth.canAskByLime, undefined, "LIME で聞く入口は無い");
  assert.equal(growth.consultByLime, undefined);
  const lime = JSON.parse(readFileSync(new URL("../../data/lime_messages.json", import.meta.url), "utf8")).messages;
  assert.equal(lime.filter((m) => m.id.startsWith("lime_lesson_") || m.trigger_condition === "lesson_consult").length, 0, "授業の LIME は無い");
  const gg = growth.ensureGrowth();
  const keep = { nodes: [...gg.nodes], learned: [...gg.learned] };
  gg.nodes.push("M-B2", "M-S2");
  // 灯したらその場で身につくので、会って相談する手順は無い（SBD163）
  assert.deepEqual(growth.readyLessons("kuraudo"), [], "灯した人のマスは相談を待たない");
  assert.deepEqual(growth.readyLessons("adam"), []);
  assert(growth.lessonLearned("M-B2") && growth.lessonLearned("M-S2"), "灯した人のマスは身についている");
  Object.assign(gg, keep);
}

// 授業はマスとして数えない（2026-10-30 の選定で「能力が伸びるだけ」の授業は無くなった。仕組みは reward: "stat" で残す）
assert.equal(board.LESSONS.filter((l) => l.reward === "stat").length, 0);
assert.equal(board.statCount("sense", new Set(["M-S3"])), 0);
assert.equal(board.LESSONS.find((l) => l.id === "M-S3").name, "安心できる色");

// 物語の進み（授業の中身が分かる章）は第2章で2
core.state.chapter = 2;
assert.equal(board.ringsOpen(), 2);
assert.equal(status(ring2.id), status(ring2.id, []), "第2章でも盤のマスの状態は章で変わらない");
core.state.chapter = 1;

// v2 の盤の灯し方は、払った火種を同じ種類で返して最初から（習得した授業は残す。SBD53）
{
  const old = growth.ensureGrowth();
  const keepLesson = old.nodes.find((id) => id.startsWith("M-"));
  core.state.growth = { ...JSON.parse(JSON.stringify(old)), boardVersion: undefined, nodes: ["B1", "K03", keepLesson], paid: { B1: { body: 1 }, K03: { any: 4 } }, hidane: { any: 0, body: 0, sense: 0, wisdom: 0 } };
  const after = growth.ensureGrowth();
  assert.deepEqual(after.nodes, [keepLesson]);
  assert.deepEqual([after.hidane.any, after.hidane.body], [4, 1]);
  assert.equal(after.boardVersion, growth.BOARD_VERSION);
  after.nodes.push("B1"); growth.ensureGrowth();
  assert(after.nodes.includes("B1"), "版が同じなら返さない");
  after.nodes = [keepLesson];
}

// 保存・読込と壊れた値
core.save(); core.load();
assert(core.state.growth.nodes.includes("M-S1"));
core.state.growth.nodes = "x"; core.state.growth.paid = [1]; core.state.growth.target = "nope";
const fixed = growth.ensureGrowth();
assert.deepEqual(fixed.nodes.filter((id) => !id.startsWith("M-")), []);
assert.deepEqual(Object.keys(fixed.paid).filter((id) => !id.startsWith("M-")), []);
assert.equal(fixed.target, null);

// #1774/#1801: 既存2授業（スミさんの人のマス）と、実際の機能フラグの整合。SBD163: 灯したその場で身につく（相談は無い）
const { hasAttackTraining } = await import("../js/craft/attack-training.js");
for (const [id, enabled] of [["M-S1", hasAttackTraining]]) {
  core.newGame();
  const node = N[id], flag = node.unlocks[0], gr = growth.ensureGrowth();
  core.state.affinity.sumi = 0;
  assert.equal(enabled(core.state.flags), false);
  assert.deepEqual(growth.readyLessons("sumi"), []);
  const path = board.pathTo(id, new Set()).path.filter((x) => x !== id);
  const stats = board.boardNodes(node.board).filter((n) => n.kind === "stat" && n.ring === 1).map((n) => n.id);
  const enough = [...new Set([...path, ...stats])];
  gr.hidane.any = 1;
  gr.nodes = board.boardNodes(node.board).filter((n) => n.kind === "stat" && !node.links.includes(n.id)).slice(0, 8).map((n) => n.id);
  assert.deepEqual(board.commitPending([id]), [], "道が無ければ灯せない");
  gr.nodes = enough; gr.hidane.any = 0;
  assert.deepEqual(board.commitPending([id]), [], "火種0では灯せない");
  gr.hidane.any = 1;
  const before = { day: core.state.day, slot: core.state.slot, stamina: core.state.stamina };
  assert.deepEqual(board.commitPending([id]).map((n) => n.id), [id], "好感度0・火種1で灯せる");
  assert.equal(gr.hidane.any, 0, "火種1を払う");
  assert.equal(enabled(core.state.flags), true, "灯したその場で機能が開く");
  assert.equal(growth.lessonLearned(id), true);
  assert.deepEqual(growth.readyLessons("sumi"), [], "相談待ちは無い");
  assert.deepEqual(board.commitPending([id]), [], "二重灯しなし");
  core.save(); core.load();
  assert.equal(enabled(core.state.flags), true, "保存・読込でも身についたまま");
  assert.equal(growth.lessonLearned(id), true);
  assert.deepEqual([core.state.day, core.state.slot, core.state.stamina], [before.day, before.slot, before.stamina], "時間・体力を使わない");
  // 前の版で灯して相談を待っていたセーブ（灯してあるが未習得）は、読み込むと身につく
  core.newGame();
  const legacyWait = growth.ensureGrowth();
  legacyWait.nodes.push(id); legacyWait.paid[id] = {};
  delete core.state.flags[flag];
  core.save(); core.load(); growth.ensureGrowth();
  assert.equal(growth.lessonLearned(id), true, "相談待ちだった旧セーブは身についた扱い");
  assert.equal(enabled(core.state.flags), true);
  core.newGame(); core.state.flags[flag] = true;
  core.save(); core.load();
  const legacy = growth.ensureGrowth();
  assert(legacy.nodes.includes(id) && legacy.learned.includes(id), "旧習得済みは道なしでも保持");
  assert.equal(enabled(core.state.flags), true);
  assert.deepEqual(growth.readyLessons("sumi"), []);
  growth.ensureGrowth();
  assert.equal(legacy.nodes.filter((x) => x === id).length, 1);
  assert.equal(legacy.learned.filter((x) => x === id).length, 1);
}

// 盤は旧しくみの能力を書き換えない（試作の間）
core.newGame();
const before = { ...core.state.stats };
growth.ensureGrowth().hidane.any = 5;
board.commitPending([B, B2]);
assert.deepEqual(core.state.stats, before);

// 盤の蒸らしアタックと、仕事後に教わるキューブ炭は別々に開く。
const attack = await import("../js/daily/attack-lesson.js");
const coal = await import("../js/daily/coal-lesson.js");
core.state.affinity.sumi = 999;
assert.equal(attack.canStudyAttack(), false);
assert.equal(coal.canStudyCubeCoals(), true);
growth.setGrowthPreview(false);
assert.equal(attack.canStudyAttack(), true, "盤が無効なら今のまま");
assert.equal(coal.canStudyCubeCoals(), true);

console.log("[growth board] PASS: v13 ring-tree boards (loops, forked perks, 3 notables, toll skills on loops), heart lessons deep (ch1 behind a skill at 6-7, later at the far end beyond a gate; v14), heart-free lessons near and farther by chapter, no steps (perk totals + ✦ squares), bands near×1/mid×2/beyond-gate×3, gates by colored hidane, 21 person squares (1 hidane, learned on lighting; SBD163), chapter reach + gate-free ch1 skills, 3 equal boards of 67 + person squares (222 total, about 70% of the 201 non-person squares in run 1), 3 unique side skills (K25-K27; v15), 3 floor-shift side skills (K28-K30; v16), connect rules, replay, white-for-plain and color-for-gate payment, target path, lesson locks + flags, v2 refund, save/load, stats untouched, tonari lessons gated");

// 組み直し: 実際の経路と支払を使う保存fixture。獲得ペースの通し証明とは分ける。
const respec = await import("../js/core/growth-respec.js");
const statCore = await import("../js/core/stats.js");
const clone = value => JSON.parse(JSON.stringify(value));
const funds = g => Object.values(g.hidane).reduce((a,b)=>a+b,0)
  + Object.values(g.paid).flatMap(pay=>Object.values(pay)).reduce((a,b)=>a+b,0);
core.newGame(); growth.setGrowthPreview(true);
let respecG = growth.ensureGrowth();
respecG.hidane={any:100,body:5,sense:5,wisdom:5}; respecG.earned=115;
core.state.affinity.naru=66;
for (const id of ["B1","M-W3","M-S1"]) {
  board.commitPending(board.pathTo(id,new Set(respecG.nodes)).path);
  assert(respecG.nodes.includes(id));
}
assert.equal(growth.lessonLearned("M-W3"),true,"人のマスは灯したら身につく（SBD163）");
const rawBeforeRespec=clone(core.state.stats), maximumBeforeRespec=statCore.maxStamina();
assert.equal(respec.canRespec(respecG,core.state),false,"初周の最初は組み直し無し");
core.state.chapter=2;core.state.phase="opening";growth.ensureGrowth();
assert.equal(respec.canRespec(respecG,core.state),false);
core.state.day+=2;core.state.phase="daily";growth.ensureGrowth();
assert.equal(respec.canRespec(respecG,core.state),true,"冒頭イベント後の最初の日常で開く");
const paidGate=board.NODES.find(n=>n.kind==="gate"&&n.board==="body");
board.commitPending(board.pathTo(paidGate.id,new Set(respecG.nodes)).path);
assert.deepEqual(respecG.paid[paidGate.id],{body:1});
const fullBefore=clone(respecG), originalFunds=funds(respecG), resourcesBefore=clone({day:core.state.day,slot:core.state.slot,stamina:core.state.stamina,money:core.state.money,reel:core.state.reel});
let transaction=respec.prepareRespec(respecG,core.state);
assert(transaction);assert.deepEqual(respecG,fullBefore,"仮状態を作っても実保存は変えない");
assert.deepEqual(transaction.growth.nodes,["M-W3","M-S1"]);
assert.deepEqual(transaction.growth.learned,["M-W3","M-S1"]);
assert.equal(funds(transaction.growth),originalFunds);
for (const color of growth.HIDANE_KEYS) {
  const refund=Object.entries(fullBefore.paid).filter(([id])=>N[id].kind!=="lesson").reduce((sum,[,pay])=>sum+(pay[color]||0),0);
  assert.equal(transaction.growth.hidane[color],fullBefore.hidane[color]+refund,"支払った種類を変えずに返す");
}
for (const id of transaction.growth.nodes) {
  for (const neighbor of N[id].links.filter(id=>id!==board.HUB)) {
    const node=N[neighbor];if(node.links.includes(board.HUB))continue;
    assert.equal(board.connected(node,new Set(transaction.growth.nodes)),false,"保持授業から有料の道を無料で飛ばさない");
  }
}
const forged=clone(transaction);forged.growth.hidane.any++;
assert.equal(respec.commitRespec(respecG,forged,core.state),false,"返金額の改変を拒否");
assert(respec.commitRespec(respecG,transaction,core.state));
assert.equal(respec.commitRespec(respecG,transaction,core.state),false,"同じ返金を二度確定しない");
assert.equal(funds(respecG),originalFunds);assert.deepEqual(respecG.paid,{"M-W3":{any:1},"M-S1":{any:1}},"人のマスの火種1は組み直しで返さない（覚えたスキルは忘れない）");
assert.equal(growth.lessonLearned("M-W3"),true);assert.equal(core.state.flags._sumi_attack_learned,true);
assert.equal(growth.lessonLearned("M-S1"),true,"組み直しても人のマスで覚えたスキルは残る");
assert.deepEqual(core.state.stats,rawBeforeRespec);
assert(statCore.maxStamina()<=maximumBeforeRespec);
assert.deepEqual({day:core.state.day,slot:core.state.slot,stamina:core.state.stamina,money:core.state.money,reel:core.state.reel},resourcesBefore);
assert.equal(board.commitPending(["B1"]).length,1);assert.equal(funds(respecG),originalFunds);
core.save();core.load();respecG=growth.ensureGrowth();
assert.equal(funds(respecG),originalFunds);assert.equal(growth.lessonLearned("M-W3"),true);
transaction=respec.prepareRespec(respecG,core.state);assert(transaction);
const other=core.newState();other.growth=clone(respecG);
assert.equal(respec.commitRespec(respecG,transaction,other),false,"旧ownerは他の保存へ書かない");
await statCore.paidAction(()=>false,{consumed:()=>false});
assert.equal(respec.canRespec(respecG,core.state),true,"行動取消では閉じない");
await statCore.paidAction(()=>true,{consumed:()=>true});
assert.equal(respec.canRespec(respecG,core.state),false,"鍵無しの実行動でも閉じる");
assert.equal(respec.commitRespec(respecG,transaction,core.state),false);
const c3 = await import("../js/chapters/ch3-progress.js");
core.state.phase="cleared";
Object.assign(core.state.flags,{_ch2_cleared:true,_ch2_read_ch2_tournament_ageha_heart:true,_ch2_tournament:{stage:"complete"}});
const ch3Start=clone(core.state);
assert(c3.advanceToChapterThree(core.state));growth.ensureGrowth();
// 版3（出発前の地元と東京も日常ループ）: 章頭の場面のあいだは開かず、最初の日常で開き、日付が変わると閉じる
assert.equal(core.state.flags._ch3_intro.routeVersion,3);
assert.equal(respecG.respec.status,"pending");assert.equal(respec.canRespec(respecG,core.state),false,"章頭の場面では開かない");
core.state.phase="daily";growth.ensureGrowth();assert(respec.canRespec(respecG,core.state),"版3は最初の日常で開く");
core.state.day++;growth.ensureGrowth();assert.equal(respec.canRespec(respecG,core.state),false,"日付が変わると閉じる");
// 版2の旧セーブ（東京の行程の自由時間の枠）: 強制場面の日付変更では失効せず、最初の自由時間で開く
core.setState(ch3Start);respecG=growth.ensureGrowth();
assert(c3.advanceToChapterThree(core.state));delete core.state.flags._ch3_prep;
core.state.flags._ch3_intro={startDay:core.state.day,stage:0,titleSeen:false,routeVersion:2};respecG=growth.ensureGrowth();
while(!c3.chapterThreeFreeTime(core.state)) {
  const scene=c3.chapterThreeScenes(core.state)[core.state.flags._ch3_intro.stage];
  assert(scene);assert(c3.completeChapterThreeScene(core.state,scene.id));growth.ensureGrowth();
  if(!c3.chapterThreeFreeTime(core.state)) {
    assert.equal(respecG.respec.status,"pending","強制場面の日付変更では失効しない");
    assert.equal(respec.canRespec(respecG,core.state),false);
  }
}
assert.equal(c3.chapterThreeFreeTime(core.state).id,"d5-noon");
assert(respec.canRespec(respecG,core.state),"実進行の最初の自由時間で開く");
core.state.day++;growth.ensureGrowth();assert.equal(respec.canRespec(respecG,core.state),false);
core.state.chapter=4;growth.ensureGrowth();delete respecG.paid.B1;
assert.equal(respec.prepareRespec(respecG,core.state),null,"支払が無ければ無料返金を推測しない");
growth.setGrowthPreview(false);
await statCore.paidAction(()=>true,{consumed:()=>true});
growth.setGrowthPreview(true);
assert.equal(respec.canRespec(respecG,core.state),false,"無効中に済ませた行動の後から機会を復活させない");
const {buildCarryPackage}=await import("../js/core/carry.js"),{startNextCycle}=await import("../js/core/cycle-start.js");
startNextCycle(buildCarryPackage(core.state));core.state.phase="daily";respecG=growth.ensureGrowth();
assert(respec.canRespec(respecG,core.state),"周回はじめの最初の日常にも開く");
respecG.respec=null;core.state.chapter=3;growth.ensureGrowth();
assert.equal(respec.canRespec(respecG,core.state),false,"既存セーブの表示だけで旧移行特典を作らない");
growth.setGrowthPreview(false);
console.log("[respec] PASS: exact payments, lessons retained, no shortcut/duplicate refund, draft/commit, SAVE/LOAD, old owner, action/day/NG+ windows and legacy no-grant");

// 探索を共有しても、同額時の選択順・経路・費用を変えない。
function referencePathTo(id, unlocked) {
  const goal = board.NODE_BY_ID[id];
  if (!goal) return { cost: 0, path: [] };
  // 極みは道でなく「その盤の能力のマスを全部」: 残りの能力のマスへの道を近い順につないで、最後に極み
  if (goal.peak) {
    const have = new Set(unlocked), path = [];
    for (;;) {
      const rest = board.boardNodes(goal.board).filter((n) => n.kind === "stat" && !n.peak && !have.has(n.id));
      if (!rest.length) break;
      const next = rest.map((n) => referencePathTo(n.id, have)).sort((a, b) => a.cost - b.cost)[0];
      for (const step of next.path) { have.add(step); path.push(step); }
    }
    if (!unlocked.has(id)) path.push(id);
    return { cost: path.reduce((n, step) => n + board.NODE_BY_ID[step].cost, 0), path };
  }
  const nodes = board.boardNodes(goal.board);
  const dist = { [board.HUB]: 0 }, prev = {}, done = new Set(), queue = [board.HUB];
  const linksOf = (u) => u === board.HUB ? nodes.filter((n) => n.links.includes(board.HUB)).map((n) => n.id) : board.NODE_BY_ID[u].links;
  while (queue.length) {
    queue.sort((a, b) => dist[a] - dist[b]);
    const u = queue.shift();
    if (done.has(u)) continue;
    done.add(u);
    for (const v of linksOf(u)) {
      if (v === board.HUB) continue;
      const w = unlocked.has(v) ? 0 : board.NODE_BY_ID[v].cost;
      if (dist[u] + w < (dist[v] ?? Infinity)) { dist[v] = dist[u] + w; prev[v] = u; queue.push(v); }
    }
  }
  const path = [];
  for (let c = id; c && c !== board.HUB; c = prev[c]) if (!unlocked.has(c)) path.unshift(c);
  return { cost: dist[id] ?? 0, path };
}

let routeSeed = 0x31415926;
const routeRandom = () => { routeSeed = (Math.imul(routeSeed, 1664525) + 1013904223) >>> 0; return routeSeed / 2 ** 32; };
let routeCases = 0;
for (const key of board.BOARD_KEYS) {
  const nodes = board.boardNodes(key);
  const sets = [new Set(), new Set(nodes.map(n => n.id))];
  for (let i = 0; i < 20; i++) sets.push(new Set(nodes.filter(() => routeRandom() < i / 20).map(n => n.id)));
  for (const unlocked of sets) for (const node of nodes) {
    const before = [...unlocked];
    assert.deepEqual(board.pathTo(node.id, unlocked), referencePathTo(node.id, unlocked), `${node.id}: cost and exact tie-broken path`);
    assert.deepEqual([...unlocked], before, "path lookup does not mutate unlocked nodes");
    routeCases++;
  }
}
assert.deepEqual(board.pathTo("missing", new Set()), { cost: 0, path: [] });
console.log(`[growth routes] PASS: ${routeCases} reference-equivalent routes, including empty/full/partial boards and peaks`);

// 任意の比較計測。時間で合否を決めず、Node内の経路計算だけを測る（描画FPSではない）。
if (process.env.GROWTH_ROUTE_BENCH === "1") {
  const median = (values) => values.sort((a, b) => a - b)[Math.floor(values.length / 2)];
  for (const key of board.BOARD_KEYS) {
    const id = board.boardNodes(key).filter((n) => n.kind === "skill").at(-1).id;
    const unlocked = new Set();
    const ms = {};
    for (const [name, lookup] of [["before", referencePathTo], ["after", board.pathTo]]) {
      for (let i = 0; i < 8; i++) lookup(id, unlocked);
      const times = [];
      for (let i = 0; i < 41; i++) {
        const start = performance.now();
        lookup(id, unlocked);
        times.push(performance.now() - start);
      }
      ms[name] = median(times);
    }
    console.log(`[growth route benchmark] ${key}: ${JSON.stringify(ms)} ms (median of 41)`);
  }
}

