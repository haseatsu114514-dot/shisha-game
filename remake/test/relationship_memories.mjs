// リメイクの実際の会話エンジンで、交流の記憶・振り返り・セーブ互換を確認する。
// リポジトリルートで http.server 8123 を起動してから実行（BASE_URL で変更可）。
import assert from "node:assert/strict";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const { chromium } = (() => {
  try { return require("playwright"); }
  catch { return require("/opt/node22/lib/node_modules/playwright"); }
})();

const browser = await chromium.launch({
  headless: true,
  ...(process.env.CHROME_EXECUTABLE_PATH ? { executablePath: process.env.CHROME_EXECUTABLE_PATH } : {}),
});
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(process.env.BASE_URL || "http://127.0.0.1:8123/remake/", { waitUntil: "load" });
  await page.waitForSelector('[data-test="title-new"]', { timeout: 20000 });
  await page.evaluate(async () => {
    const core = await import("./js/core/state.js");
    const relationships = await import("./js/core/relationships.js");
    const vn = await import("./js/vn/engine.js");
    const chapter = await import("./js/chapters/ch1.js");
    core.newGame();
    chapter.setupHooks();
    vn.vnTest.turbo = true;
    const read = async (dialogue, choices = []) => {
      vn.backlog().length = 0;
      let index = 0;
      vn.vnTest.choose = () => choices[index++] || 0;
      await vn.play(dialogue);
      return vn.backlog().map((l) => l.text);
    };
    // 自動送りだけを速め、会話・状態・報酬・保存は本番の処理を使う。
    window.relationshipProbe = { core, relationships, vn, read };
  });

  // 訪問回数・好感度のある旧セーブも、読んでいない新しい台詞は記憶しない。
  const old = await page.evaluate(() => {
    const { core, relationships } = window.relationshipProbe;
    const saved = core.newState();
    saved.schema = 4;
    delete saved.relationshipMemories;
    saved.visits.tsumugi = 5;
    saved.affinity.tsumugi = 80;
    saved.story.tsumugi = 5;
    localStorage.setItem(core.SAVE_KEY, JSON.stringify(saved));
    const auto = core.load();
    const reflection = relationships.relationshipReflectionLines();
    localStorage.setItem("suien_remake_slot1", JSON.stringify(saved));
    const manual = core.loadFromSlot("suien_remake_slot1");
    const corrupt = { ...saved, relationshipMemories: { tsumugi: 5 } };
    localStorage.setItem(core.SAVE_KEY, JSON.stringify(corrupt));
    const repaired = core.load();
    return { auto: auto.relationshipMemories, manual: manual.relationshipMemories,
      repaired: repaired.relationshipMemories, schema: auto.schema, expected: core.SCHEMA, reflection };
  });
  assert.deepEqual(old.auto, []);
  assert.deepEqual(old.manual, []);
  assert.deepEqual(old.repaired, []);
  assert.equal(old.schema, old.expected);
  assert.equal(old.reflection.length, 1);
  assert(!JSON.stringify(old.reflection).includes("つむぎ"));

  // 現在遊べる第1章の6人。誰か一人だけを選んでも、その相手の記憶が戻る。
  const firstScenes = {
    sumi: "ch1_sumi_basics", naru: "ch1_naru_first", adam: "ch1_adam_first",
    minto: "ch1_minto_first", tsumugi: "ch1_tsumugi_first", rio: "ch1_rio_first",
  };
  for (const [character, scene] of Object.entries(firstScenes)) {
    const result = await page.evaluate(async ({ scene }) => {
      const { core, read } = window.relationshipProbe;
      core.newGame();
      core.state.phase = "daily";
      const first = await read(scene);
      const memories = core.state.relationshipMemories.slice();
      const before = JSON.stringify(core.state);
      const reflection = await read({ dialogue_id: "reflection_test", lines: [{ type: "reflection" }] });
      return { memories, characters: memories.map((id) => window.__remake.DB.relationshipMemories[id].char_id),
        first, reflection, noBonus: before === JSON.stringify(core.state), lovers: core.state.lovers };
    }, { scene });
    assert.equal(result.memories.length, 1, scene);
    assert.deepEqual(result.characters, [character], scene);
    assert.equal(result.reflection.length, 3, scene);
    assert(result.noBonus, `Reflection changed state: ${scene}`);
    assert.deepEqual(result.lovers, [], scene);
    if (character === "tsumugi") assert(!result.first.some((t) => /約[5５]万/.test(t)), "SNS revealed too early");
  }

  // EDENの初注文をロード後の4回目に思い出す。注文の記録がない旧セーブは従来の「甘い」。
  const orders = ["甘いのが吸いたい", "さっぱりしたい", "変わり種", "銘柄を任せた"];
  for (const choice of [0, 1, 2, 3, null]) {
    const fourth = await page.evaluate(async (choice) => {
      const { core, read } = window.relationshipProbe;
      core.newGame();
      core.state.phase = "daily";
      if (choice !== null) await read("ch1_adam_first", [choice]);
      core.state.story.adam = 3;
      core.saveToSlot("suien_remake_slot1");
      core.newGame();
      core.loadFromSlot("suien_remake_slot1");
      return read("ch1_adam_fourth");
    }, choice);
    assert.deepEqual(orders.filter((order) => fourth.some((t) => t.includes(order))), [orders[choice ?? 0]], `EDEN: ${choice ?? "legacy"}`);
  }

  // 選ばなかった分岐・存在しないIDは残らず、同じ会話を再読しても増えない。
  const branch = await page.evaluate(async () => {
    const { core, read } = window.relationshipProbe;
    core.newGame();
    const probe = {
      dialogue_id: "branch_memory_test",
      lines: [{ type: "choice", id: "pick", choices: [
        { text: "なる", next: "naru" }, { text: "みんと", next: "minto" },
      ] }],
      branches: {
        naru: [{ type: "remember", memory_id: "naru_hands" }],
        minto: [{ type: "remember", memory_id: "minto_welcome" }],
      },
    };
    const before = JSON.stringify({ ...core.state, relationshipMemories: [] });
    await read(probe, [1]);
    await read(probe, [1]);
    await read({ dialogue_id: "invalid_memory_test", lines: [
      { type: "remember", memory_id: "unknown_id" },
      { type: "remember", memory_id: "__proto__" },
      { type: "remember", memory_id: null },
    ] });
    return { memories: core.state.relationshipMemories,
      noBonus: before === JSON.stringify({ ...core.state, relationshipMemories: [] }) };
  });
  assert.deepEqual(branch.memories, ["minto_welcome"]);
  assert(branch.noBonus, "Remember added a reward");

  // 同じ相手は最新の言葉。四人以上と会っても直近の三人分だけを返す。
  const mixed = await page.evaluate(async () => {
    const { core, relationships, read } = window.relationshipProbe;
    core.newGame();
    core.state.phase = "daily";
    await read("ch1_tsumugi_first");
    const third = await read("ch1_tsumugi_third");
    await read("ch1_tsumugi_fourth", [1, 1]);
    const earlier = relationships.relationshipReflectionLines().map(l => l.text);
    await read("ch1_tsumugi_fifth");
    await read("ch1_minto_first");
    await read("ch1_naru_first");
    const before = JSON.stringify(core.state);
    const three = await read({ dialogue_id: "three_people", lines: [{ type: "reflection" }] });
    const noBonus = before === JSON.stringify(core.state);
    await read("ch1_adam_first");
    const four = relationships.relationshipReflectionLines();
    const night = await read("ch1_day7_last_night", [1, 0]);
    core.saveToSlot("suien_remake_slot2");
    return { third, earlier, three, four, night, noBonus, saved: core.state.relationshipMemories.slice() };
  });
  assert(mixed.third.some((t) => /約[5５]万/.test(t)), "SNS count not interpolated");
  assert(!mixed.third.some((t) => t.includes("{tsumugiFollowers}")));
  assert.equal(mixed.three.length, 5);
  assert(mixed.three.some((t) => t.includes("俺のいるtonariの窓辺で")));
  assert(mixed.earlier.some(t => t.includes("俺の手が何度も出てきた")));
  assert(!mixed.three.some(t => t.includes("俺の手が何度も出てきた")), "Older memory repeated");
  assert(mixed.noBonus, "Mixed reflection changed state");
  assert.equal(mixed.four.length, 5);
  assert(!mixed.four.some((l) => l.text.includes("つむぎ")), "Fourth person retained over the newest three");
  assert(mixed.night.some((t) => t.includes("みんとの店")), "Night-before reflection missing");

  await page.reload({ waitUntil: "load" });
  await page.waitForSelector('[data-test="title-new"]', { timeout: 20000 });
  const persisted = await page.evaluate(async () => {
    const core = await import("./js/core/state.js");
    const auto = core.load().relationshipMemories.slice();
    core.newGame();
    const manual = core.loadFromSlot("suien_remake_slot2").relationshipMemories.slice();
    return { auto, manual };
  });
  assert.deepEqual(persisted.auto, mixed.saved);
  assert.deepEqual(persisted.manual, mixed.saved);

  // 第3・4章の大会前夜にも振り返りが入る。第4章は前夜までの必須場面で残った記憶だけが浮かぶ。
  const eves = await page.evaluate(async () => {
    const core = await import("./js/core/state.js");
    const relationships = await import("./js/core/relationships.js");
    const vn = await import("./js/vn/engine.js");
    const { DB } = window.__remake;
    for (const file of ["ch3_main", "ch4_main", "ch5_main"]) {
      const data = await (await fetch(`../data/dialogue/${file}.json`, { cache: "no-cache" })).json();
      for (const d of data.dialogues) DB.dialogues[d.dialogue_id] = d;
    }
    vn.vnTest.turbo = true;
    vn.vnTest.choose = () => 0;
    const read = async (dialogue) => {
      vn.backlog().length = 0;
      await vn.play(dialogue);
      return vn.backlog().map((l) => l.text);
    };
    core.newGame();
    Object.assign(core.state, { chapter: 3, phase: "daily" });
    for (const id of ["mashiro_pace", "ayatori_decide", "steve_wait", "volk_measure"]) relationships.rememberRelationship(id);
    const ch3 = await read("ch3_tournament_eve");
    core.newGame();
    Object.assign(core.state, { chapter: 4, phase: "daily" });
    relationships.rememberRelationship("volk_measure"); // 前の章の記憶は、第4章の三人より古い
    relationships.rememberRelationship("mashiro_pace"); // 人物タブの相手（第5章の回想で使う）
    for (const id of ["ch4_festa", "ch4_stranger_first", "ch4_stranger_second", "ch4_wang_reception"]) await read(id);
    const memories = core.state.relationshipMemories.slice();
    await read("ch4_festa");
    const reread = core.state.relationshipMemories.slice();
    const before = JSON.stringify(core.state);
    const ch4 = await read("ch4_stranger_third");
    const unchanged = before === JSON.stringify(core.state);
    // 第5章の二台目の前は、第4章の前夜の三人を繰り返さず、交流した相手（ここでは前の章のましろ）を思い出す。
    Object.assign(core.state, { chapter: 5 });
    const ch5 = await read("ch5_relationship_before_second_cup");
    // 導入の差し替えがない reflection 行は、これまでどおりトングの導入から始まる。
    const plain = relationships.relationshipReflectionLines().map((l) => l.text);
    return { ch3, ch4, ch5, memories, reread, unchanged, plain };
  });
  const after = (lines, text) => lines.slice(lines.indexOf(text) + 1);
  const ch3Eve = after(eves.ch3, "店に並べてきた道具を思い出す。炭の置き方も、待つ間も、誰かの手から来たものだ。");
  assert.deepEqual(ch3Eve.slice(0, 6), [
    "（洞吹さんは「決めるのは君」と言った。炭を外すかは、俺が決める）",
    "（スティーブのタイマーと、二口目の前の客の顔。待ち方を借りている）",
    "（ヴォルクさんに言われて、昨日のままの炭を疑うようになった）",
    "……俺の作り方、誰かに教わったことばっかりです。どこからが俺のなのか、ずっと分からなかった",
    "僕もだよぉ。教わったことと、失敗したことばっかり",
    "……明日は、それ全部で作ります",
  ], "ch3 eve reflection: latest three rivals, then Hajime's doubt and his own answer (no closing thought first)");
  assert(!eves.ch3.includes("（誰かにもらったものまで、消さなくていい）"), "ch3 eve answered the doubt before Hajime said it");
  assert(!eves.ch3.some((t) => t.startsWith("トングを持つ")), "ch3 eve is outdoors; no tongs lead");
  assert.deepEqual(eves.memories, ["volk_measure", "mashiro_pace", "da_silva_shop", "sheikh_asked", "master_hookah_wait"]);
  assert.deepEqual(eves.reread, eves.memories, "Re-reading FESTA duplicated a memory");
  const ch4Eve = after(eves.ch4, "男は店員に礼を言って去った。カップは、洗いやすいように重ねてあった。");
  assert.deepEqual(ch4Eve, [
    "重ねられたカップを見ていると、誰かと過ごした時間がふとよみがえった。",
    "（太陽さんに「誰に来てほしい？」と聞かれて、俺の店の形が少し見えた）",
    "（吸いづらくないかと聞いたら、路地裏のあの人は、久しぶりだと笑った）",
    "（王煙楼は、こちらの都合で待たせるのと、相手を待つのは違うと言った）",
    "（誰かにもらったものまで、消さなくていい）",
  ], "ch4 eve reflection closes the last required eve scene");
  assert(!eves.ch4.some((t) => /シェイク|ヴォルク|ましろ/.test(t)), "ch4 eve revealed the traveler or reached past the newest three");
  assert(eves.unchanged, "ch4 eve reflection changed state");
  const ch5Eve = after(eves.ch5, "……はい");
  assert.deepEqual(ch5Eve.slice(0, 4), [
    "トングを持つ。誰かと過ごした時間が、ふとよみがえった。",
    "（ましろちゃんの隣では、答えを急がずに座っていられた）",
    "（誰かにもらったものまで、消さなくていい）",
    "一台目を吸った客が、ホースを膝に置いて待っている。",
  ], "ch5 reflection recalls the People tab cast, not the ch4 eve trio");
  assert(ch4Eve.slice(1, 4).every((t) => !eves.ch5.includes(t)), "ch5 reflection repeated the ch4 eve");
  assert.equal(eves.plain[0], "トングを持つ。誰かと過ごした時間が、ふとよみがえった。");
  assert.deepEqual(errors, []);
  console.log("[remake relationships] 6 solo routes, branches, re-read, invalid IDs, latest 3 people, SNS, save/old slots, ch3/ch4/ch5 reflections: PASS");
} finally {
  await browser.close();
}
