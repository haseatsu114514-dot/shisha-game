// Data-level regression test for all seven romance dates.
// Run: node remake/test/lover_dates.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const data = JSON.parse(readFileSync(new URL("../data/lover.json", import.meta.url), "utf8"));
const ids = ["tsumugi", "minto", "rio", "ageha", "hiyori", "mashiro", "samechan"];
const allowedStats = new Set(["sense", "charm", "insight", "technique", "guts"]);
for (const id of ids) {
  const scene = data.dates?.[id];
  assert.ok(scene, `Missing date for ${id}`);
  for (const field of ["arrive", "mid", "close"]) {
    assert.ok(scene[field]?.face && scene[field]?.text, `${id}: missing ${field}`);
  }
  assert.ok(scene.choiceQ, `${id}: missing choice prompt`);
  for (const field of ["optA", "optB"]) {
    const choice = scene[field];
    assert.ok(choice?.text && choice?.line, `${id}: incomplete ${field}`);
    assert.ok(allowedStats.has(choice.stat), `${id}: invalid stat ${choice.stat}`);
    assert.ok([...choice.text].length <= 26, `${id}: choice exceeds 26 characters`);
  }
  assert.ok(data.inviteLines?.[id], `${id}: no invitation messages`);
}
const mashiro = data.dates.mashiro;
const dialogue = [mashiro.arrive.text, mashiro.mid.text, mashiro.optA.line, mashiro.optB.line, mashiro.close.text].join("\n");
assert.ok(dialogue.includes("はじめくん"));
assert.ok(dialogue.includes("僕"));
assert.doesNotMatch(dialogue, /わたし|私|はじめさん|逢縁くん/);
for (const field of ["optA", "optB"]) {
  assert.match(mashiro[field].text, /ましろちゃん/, `Mashiro date ${field}: Hajime uses her established name`);
  assert.doesNotMatch(mashiro[field].text, /ましろ(?!ちゃん)/, `Mashiro date ${field}: no bare name in Hajime's speech`);
}
console.log("OK: all seven romance dates have complete data and Mashiro's voice is consistent");

// 恋人の節目は台詞中のキューも能力の加算元になる。入れ子の分岐を含めて残さない。
const milestones = JSON.parse(readFileSync(new URL("../../data/dialogue/lover_events.json", import.meta.url), "utf8")).dialogues;
// これまでの64本に、つむぎの閉店後のLv2追加場面（#4689）を加えて65本。
// さらに、つむぎの空いていた Lv1・Lv5 の追加場面（#4592「タブレット越し」「ユニットバスのドア」）で67本。
// 凛想は駅の豆屋（Lv4）と二人の香りの命名（Lv5）でさらに2本。
assert.equal(milestones.length, 69);
for (const id of ["tsumugi", "minto", "rio", "ageha", "mashiro", "samechan", "hiyori", "noor"]) {
  for (let level = 1; level <= 5; level++) {
    const scene = milestones.find(scene => scene.dialogue_id === `lover_${id}_lv${level}`);
    assert.ok(scene?.lines.length, `${id} Lv${level}: missing milestone`);
  }
}
function checkMilestone(value, id) {
  if (!value || typeof value !== "object") return;
  for (const [key, child] of Object.entries(value)) {
    assert.ok(!["stats", "add_stat", "growth_stats"].includes(key), `${id}: legacy ability reward ${key}`);
    if (key === "text") assert.doesNotMatch(child, /【(?:技術|センス|根性|魅力|洞察)】.*上が/, `${id}: ability cue`);
    checkMilestone(child, id);
  }
}
for (const scene of milestones) checkMilestone(scene, scene.dialogue_id);
console.log(`OK: all ${milestones.length} lover milestones contain no ability rewards or cues`);

// ひよりの恋人Lv1〜5（#1498 オーナー決定: 斧投げ・ラーメン・総務の区切り・儚い女の演技 → epilogue_hiyori）。
const { existsSync } = await import("node:fs");
const { execFileSync } = await import("node:child_process");
// quick CI は画像を sparse-checkout しないため、作業ツリーに無ければ git の索引で存在を確かめる。
const assetExists = rel => {
  if (existsSync(new URL(`../../${rel}`, import.meta.url))) return true;
  try { execFileSync("git", ["ls-files", "--error-unmatch", rel], { cwd: new URL("../../", import.meta.url), stdio: "ignore" }); return true; } catch { return false; }
};
const hiyori = [1, 2, 3, 4, 5].map(level => milestones.find(scene => scene.dialogue_id === `lover_hiyori_lv${level}`));
const sceneText = scene => scene.lines.map(line => `${line.text || ""}${line.inner || ""}`).join("\n");
for (const scene of hiyori) {
  assert.equal(scene.metadata.private_scene, true, `${scene.dialogue_id}: private scene`);
  {
    const rel = scene.metadata.bg.replace("res://", "");
    assert.ok(assetExists(rel), `${scene.dialogue_id}: bg exists`);
  }
  assert.ok(!scene.metadata.preview_only && !scene.metadata.min_chapter, `${scene.dialogue_id}: playable in chapters 1-3`);
  assert.ok(!scene.branches, `${scene.dialogue_id}: no timeline branch needed`);
  for (const line of scene.lines) {
    // 場面の途中の背景の切り替え（lv2 の暖簾の前 → ラーメン屋の店内・#3285 C5）は台詞ではない。絵が実在することだけ確かめる。
    if (line.type === "show_cg" || line.type === "hide_cg") continue; // 縦画面のスチル（cg_hiyori_lover_shoulder・portrait_only）
    if (line.type === "bg") {
      assert.ok(assetExists(String(line.bg).replace("res://", "")), `${scene.dialogue_id}: bg line ${line.bg}`);
      continue;
    }
    assert.ok(["", "hiyori", "hajime"].includes(line.speaker), `${scene.dialogue_id}: speaker ${line.speaker}`);
    if (line.speaker === "hiyori") {
      assert.ok(assetExists(`assets/sprites/characters/hiyori/chr_hiyori_${line.face}.png`), `${scene.dialogue_id}: face ${line.face}`);
      assert.doesNotMatch(line.text, /はじめさん|ハジメ/, `${scene.dialogue_id}: Hiyori calls him はじめくん`);
    } else assert.ok(!line.inner, `${scene.dialogue_id}: only Hiyori has inner lines`);
    if (line.speaker === "hajime") assert.doesNotMatch(line.text, /ひより(?!さん)/, `${scene.dialogue_id}: Hajime says ひよりさん`);
  }
  const text = sceneText(scene);
  // 大会前後どちらで読んでも成立させる（交流の時系列ルール）。
  assert.doesNotMatch(text, /大会|予選|本番|決勝|ドバイ|東京/, `${scene.dialogue_id}: timeline-neutral`);
  const inner = scene.lines.filter(line => line.inner).length;
  assert.ok(inner >= 1 && inner < scene.lines.filter(line => line.speaker === "hiyori").length / 2, `${scene.dialogue_id}: inner is sparse`);
}
assert.match(hiyori[0].metadata.bg, /bg_axe_lounge_night/);
assert.match(sceneText(hiyori[0]), /斧/);
assert.match(sceneText(hiyori[1]), /ラーメン|味噌|替え玉/);
assert.match(sceneText(hiyori[2]), /総務、これにて閉店/);
assert.match(sceneText(hiyori[2]), /延長申請/);
assert.match(sceneText(hiyori[3]), /儚い/);
assert.match(sceneText(hiyori[3]), /見つけ/);
// Lv5は休む場所の確立。後日談では同じ「半透明・肩五分」を繰り返さず、
// 仕事を区切ったひよりも相手を気遣い、必要な日は迎えを頼める関係へ。
for (const motif of ["総務、閉店", "半透明", "肩、五分", "捕まえて"]) {
  assert.ok(sceneText(hiyori[4]).includes(motif), `Lv5 keeps its rest motif ${motif}`);
}
const epilogue = JSON.parse(readFileSync(new URL("../../data/dialogue/ending.json", import.meta.url), "utf8"))
  .dialogues.find(scene => scene.dialogue_id === "epilogue_hiyori");
assert.equal(epilogue.metadata.private_scene, true);
const epilogueText = sceneText(epilogue);
assert.match(epilogueText, /明日の私に任せる/, "Hiyori sets her own work boundary");
assert.match(epilogueText, /相談したい？.*ご飯にする？/, "Hiyori asks instead of deciding for Hajime");
assert.match(epilogueText, /今日は俺が、見つけてもらう番/, "Hajime can receive care too");
assert.match(epilogueText, /食べたあとの片づけは、二人で/, "They share the meal cleanup");
assert.match(epilogueText, /来週は締め日.*迎えはお願い/, "Hiyori still asks for support on busy days");
assert.match(epilogueText, /ラーメン屋/);
assert.match(epilogueText, /味玉.*二つ/);
for (const line of epilogue.lines) {
  if (line.type === "show_cg" || line.type === "hide_cg") { assert.equal(line.portrait_only, true, "epilogue_hiyori: portrait still"); continue; }
  assert.ok(["", "hiyori", "hajime"].includes(line.speaker), `epilogue_hiyori: speaker ${line.speaker}`);
  if (line.speaker === "hiyori") {
    assert.ok(assetExists(`assets/sprites/characters/hiyori/chr_hiyori_${line.face}.png`), `epilogue_hiyori: face ${line.face}`);
    assert.doesNotMatch(line.text, /はじめさん|ハジメ/);
  } else assert.ok(!line.inner, "Only Hiyori has inner lines");
  if (line.speaker === "hajime") assert.doesNotMatch(line.text, /ひより(?!さん)/);
}
console.log("OK: Hiyori lover Lv1-5 keep the owner themes and the epilogue makes care reciprocal");

// ましろは触れ合いのために好みを曲げず、重さの噂ではなく本人の感想を話せる。
const mashiroLv2 = milestones.find(scene => scene.dialogue_id === "lover_mashiro_lv2");
const mashiroLv3 = milestones.find(scene => scene.dialogue_id === "lover_mashiro_lv3");
assert.match(sceneText(mashiroLv2), /好きな濃さ/);
assert.match(sceneText(mashiroLv2), /タイマーが鳴った.*手をほどき.*お茶を仕上げた/);
assert.match(sceneText(mashiroLv2), /飲み終わったら、また貸す/);
assert.match(sceneText(mashiroLv2), /タイマーなしで借りる/);
assert.match(sceneText(mashiroLv3), /どんな重さが好き.*教えてくれる/);
assert.match(sceneText(mashiroLv3), /重ければ、何でもいいわけじゃない/);
assert.match(sceneText(mashiroLv3), /紅茶も残るのが好き/);
assert.match(sceneText(mashiroLv3), /一緒に来てくれる.*僕が重いのを頼むお店/);
console.log("OK: Mashiro keeps her tea preferences and speaks about her own taste");

// ---- デートの話題（#4030）: 元の台本 → 話題5本を順に → 元へ。毎回同じ会話にしない -------------------------------------
{
  const { DB } = await import("../js/core/data.js");
  const { dateTopic, advanceDateTopic, dateTopicFlag } = await import("../js/daily/date-scene.js");
  DB.lover = data;
  const width = s => [...s].reduce((n, c) => n + (c.charCodeAt(0) < 128 ? 0.5 : 1), 0);
  for (const id of ids) {
    const topics = data.dates[id].topics;
    assert.equal(topics?.length, 6, `${id}: six extra date topics (6th = ドキドキ話題, 恋愛の甘さ強化)`);
    const seen = new Set();
    for (const topic of topics) {
      for (const field of ["mid", "close"]) assert.ok(topic[field]?.face && topic[field]?.text, `${id}: topic ${field}`);
      assert.ok(topic.choiceQ, `${id}: topic choice prompt`);
      for (const field of ["optA", "optB"]) {
        const choice = topic[field];
        assert.ok(choice?.text && choice?.line && allowedStats.has(choice.stat), `${id}: topic ${field}`);
        assert.ok([...choice.text].length <= 26, `${id}: topic choice exceeds 26 characters (${choice.text})`);
        assert.ok(width(choice.line) <= 48, `${id}: topic line exceeds 48 (${choice.line})`);
      }
      for (const text of [topic.mid.text, topic.close.text]) assert.ok(width(text) <= 48, `${id}: topic line exceeds 48 (${text})`);
      assert.ok(!("arrive" in topic), `${id}: the arrival line stays the same`);
      seen.add(topic.mid.text);
    }
    assert.equal(seen.size, 6, `${id}: every topic is different`);
    // 読み終えるたびに一つ進み、7回で一周する。元の台本の arrive はいつも同じ
    const value = { flags: {} };
    const mids = [];
    for (let n = 0; n < 7; n++) { const sc = dateTopic(id, value); mids.push(sc.mid.text); assert.equal(sc.arrive.text, data.dates[id].arrive.text); advanceDateTopic(id, value); }
    assert.equal(new Set(mids).size, 7, `${id}: seven different conversations in a row`);
    // 一周の後: いつものデート（LDS01）を書いた恋人は短い版の回（話題の台本は無い）、まだの恋人は元の台本へ戻る
    if (Object.keys(data.shortDates?.[id] || {}).length) assert.equal(dateTopic(id, value), null, `${id}: an everyday date comes after the full cycle`);
    else assert.equal(dateTopic(id, value).mid.text, mids[0], `${id}: then the cycle starts again`);
    advanceDateTopic(id, value);
    assert.equal(value.flags[dateTopicFlag(id)], 8);
    // 壊れた記録は最初の話題として読む
    assert.equal(dateTopic(id, { flags: { [dateTopicFlag(id)]: "x" } }).mid.text, data.dates[id].mid.text);
  }
  const mashiroTopics = JSON.stringify(data.dates.mashiro.topics);
  assert.doesNotMatch(mashiroTopics, /わたし|私|はじめさん/, "Mashiro's topics keep her voice");
  assert.match(readFileSync(new URL("../js/daily/romance.js", import.meta.url), "utf8"), /if \(state !== owner \|\| !result \|\| result\.cancelled\) return false;\s*state\.lastDate\[id\] = state\.day;\s*advanceDateTopic\(id, state, venue\)/);
  assert.match(readFileSync(new URL("../js/daily/samechan-date.js", import.meta.url), "utf8"), /advanceDateTopic\("samechan", state, venue\)/);
  console.log("OK: date topics rotate through seven conversations per lover (#4030)");
}

// ---- いつものデート（LDS01・2026-12-02 オーナー「そうしよう　友人キャラも結局そうだしね」） ----------------------------
// 話題を一周した後は、短い版2回に話題のデート1回。長い場面をまるごと続けて繰り返さない（友人の♥5後の短い汎用と同じ考え方）
{
  const { DB } = await import("../js/core/data.js");
  const { setState, newState, state: before } = await import("../js/core/state.js");
  const { datePlan, dateStat, dateScene, dateVenue, shortDates, advanceDateTopic, dateTopicFlag, SHORT_DATE_CYCLE } = await import("../js/daily/date-scene.js");
  const { existsSync } = await import("node:fs");
  DB.lover = data;
  const width = s => [...s].reduce((n, c) => n + (c.charCodeAt(0) < 128 ? 0.5 : 1), 0);
  const own = { minto: "pepermint", rio: "drfookah", samechan: "shishark" };
  const written = Object.keys(data.shortDates || {});
  // ましろは第3章から東京に住み、地元のデートの誘いが来ない（daily/romance.js の hometownDateOpen）ので書かない（LDS02）
  assert.deepEqual(written.sort(), ids.filter(id => id !== "mashiro").sort(), "every hometown lover has everyday dates");
  assert.equal(SHORT_DATE_CYCLE, 3);
  for (const id of written) {
    assert.ok(ids.includes(id), `${id}: everyday dates only for lovers with dates`);
    const entries = data.shortDates[id];
    // 店ごとに1本。デートで行く店（自分の店を除く）を全部そろえる
    assert.deepEqual(Object.keys(entries).sort(), data.venues.map(v => v.id).filter(v => v !== own[id]).sort(), `${id}: one everyday date per venue`);
    for (const [venue, short] of Object.entries(entries)) {
      assert.ok(allowedStats.has(short.stat), `${id}/${venue}: stat`);
      assert.ok(short.lines.length >= 2 && short.lines.length <= 3, `${id}/${venue}: two or three lines`);
      for (const line of short.lines) {
        assert.ok(!("speaker" in line) || line.speaker === "", `${id}/${venue}: the lover (speaker omitted) or narration ("")`);
        assert.ok(width(line.text) <= 48, `${id}/${venue}: line exceeds 48 (${line.text})`);
        if (line.speaker === "") assert.match(line.text, /。$/, `${id}/${venue}: narration ends with 。`);
        else {
          assert.doesNotMatch(line.text, /。$/, `${id}/${venue}: speech has no trailing 。 (${line.text})`);
          assert.ok(assetExists(`assets/sprites/characters/${id}/chr_${id}_${line.face}.png`), `${id}/${venue}: face ${line.face}`);
        }
        // 声を変えるのは、サメちゃんのコロちゃん（腹話術の表情）だけ
        if ("voice" in line) assert.ok(id === "samechan" && line.voice === "korochan" && line.face === "ventriloquism", `${id}/${venue}: voice`);
      }
      assert.doesNotMatch(JSON.stringify(short), /上がった|【/, `${id}/${venue}: no reward cue in the text`);
    }
    assert.equal(shortDates(id).length, Object.keys(entries).length);
    const value = { flags: {} };
    const plans = [];
    for (let n = 0; n < 7 + SHORT_DATE_CYCLE * 14; n++) { plans.push(datePlan(id, value)); advanceDateTopic(id, value); }
    const first = plans.slice(0, 7), after = plans.slice(7);
    assert.ok(first.every(plan => plan.kind === "topic"), `${id}: the first cycle is all topic dates`);
    after.forEach((plan, i) => assert.equal(plan.kind, i % 3 === 2 ? "topic" : "short", `${id}: short, short, topic after the cycle (${7 + i})`));
    const key = plan => plan.kind === "short" ? `short:${plan.venue.id}` : `topic:${plan.script.mid.text}`;
    for (let i = 1; i < plans.length; i++) assert.notEqual(key(plans[i]), key(plans[i - 1]), `${id}: no conversation twice in a row (${i})`);
    // 話題のデートは同じ順で戻り、短い版はどの店も出る
    assert.deepEqual(after.filter(plan => plan.kind === "topic").slice(0, 7).map(key), first.map(key), `${id}: topics come back in order`);
    assert.deepEqual(new Set(after.filter(plan => plan.kind === "short").map(plan => plan.venue.id)), new Set(Object.keys(entries)));
    // 能力: いつものデートは店ごとの能力、話題のデートは選んだ方（選ぶ前は無し）
    const shortTurn = { flags: { [dateTopicFlag(id)]: 7 } }, topicTurn = { flags: { [dateTopicFlag(id)]: 9 } };
    assert.equal(dateStat(id, null, shortTurn), datePlan(id, shortTurn).short.stat);
    assert.equal(dateStat(id, null, topicTurn), null);
    assert.equal(dateStat(id, "optB", topicTurn), data.dates[id].optB.stat);
  }
  // まだ書いていない恋人は、今までどおり話題のデートだけを巡回する
  for (const id of ids.filter(id => !written.includes(id))) {
    for (let n = 7; n < 20; n++) assert.equal(datePlan(id, { flags: { [dateTopicFlag(id)]: n } }).kind, "topic", `${id}: topics only`);
  }
  // 画面: 店に着いた一行と短い版の2〜3行。選択肢は無く、能力の加算は1行だけ。店は短い版の店
  setState(newState());
  const { state } = await import("../js/core/state.js");
  state.lovers = ["tsumugi"];
  state.loveLevel.tsumugi = 5;
  state.flags[dateTopicFlag("tsumugi")] = 8;
  const plan = datePlan("tsumugi");
  assert.equal(plan.kind, "short");
  const venue = dateVenue("tsumugi");
  assert.equal(venue.id, plan.venue.id, "the date goes to the everyday date's venue");
  for (const slot of [0, 1]) {
    state.slot = slot;
    const scene = dateScene("tsumugi", venue);
    assert.equal(scene.dialogue_id, "remake_date_tsumugi");
    assert.equal(scene.metadata.bg, `res://assets/backgrounds/${venue.bg}`);
    assert.match(scene.lines[0].text, new RegExp(`^${slot === 0 ? "定休日の午後。" : "仕事を終えてから。"}『${venue.name}』で、.+といつもの一台を分け合う。$`));
    assert.ok(width(scene.lines[0].text) <= 48, scene.lines[0].text);
    assert.deepEqual(scene.lines.slice(1, -1).map(line => line.text), plan.short.lines.map(line => line.text));
    assert.deepEqual(scene.lines.slice(1, -1).map(line => line.speaker), plan.short.lines.map(line => line.speaker ?? "tsumugi"));
    assert.ok(!scene.lines.some(line => line.type === "choice"), "no choice in an everyday date");
    assert.deepEqual(scene.lines.at(-1), { type: "apply", stats: { [plan.short.stat]: 2 } });
    assert.ok(!dateScene("tsumugi", venue, { growth: false }).lines.some(line => line.type === "apply"), "Samechan's flow adds the stat itself");
  }
  // コロちゃんの行は、腹話術の声のまま画面へ渡す
  state.lovers = ["samechan"]; state.chapter = 2; state.loveLevel.samechan = 5;
  state.flags[dateTopicFlag("samechan")] = 7;
  const korochan = dateScene("samechan", dateVenue("samechan")).lines.filter(line => line.voice);
  assert.deepEqual(korochan.map(line => [line.speaker, line.face, line.voice]), [["samechan", "ventriloquism", "korochan"]]);
  // 話題のデートの回は、今までどおり選択肢つきの台本
  state.flags[dateTopicFlag("tsumugi")] = 9;
  assert.ok(dateScene("tsumugi", dateVenue("tsumugi")).lines.some(line => line.type === "choice"));
  if (before) setState(before);
  // サメちゃんの流れ: 選択肢の無い回は、店ごとの能力で確定する（選ばないと確定しないのは話題のデートだけ）
  const samechanFlow = readFileSync(new URL("../js/daily/samechan-date.js", import.meta.url), "utf8");
  assert.match(samechanFlow, /const stat = dateStat\("samechan", selected, state, venue\);\s*if \(!stat\) return false;/);
  assert.match(samechanFlow, /earnStat\(stat, 2\)/);
  console.log("OK: everyday dates follow the full topic cycle (short, short, topic) without repeating back to back (LDS01)");
}

// 通常・短い場面とも、休業中の店と直前の店を外す。中断からの再開だけは元の店を維持する。
{
  const { newGame } = await import("../js/core/state.js");
  const { dateVenue, datePlan, advanceDateTopic, dateStat } = await import("../js/daily/date-scene.js");
  for (const id of Object.keys(data.shortDates)) {
    const save = newGame();
    save.loveLevel[id] = 5;
    let previous;
    for (let n = 0; n < 42; n++) {
      save.day = 80 + n * 5;
      const venue = dateVenue(id);
      assert.notEqual(venue.id, previous);
      assert.notEqual(({ kemurikusa: 3, eden: 5, pepermint: 6 })[venue.id], save.day % 7);
      assert.notEqual(dateVenue(id, null, () => false).id, "kemurikusa");
      assert.equal(dateVenue(id, null, () => false).id, "hideaway");
      assert.equal(dateVenue(id, venue.id, () => false).id, venue.id);
      if (datePlan(id).kind === "short") assert.equal(dateStat(id, null, save, venue), data.shortDates[id][venue.id].stat);
      advanceDateTopic(id, save, venue);
      previous = venue.id;
    }
  }
  console.log("OK: date venues respect closed days and the last visit, including short dates");
}

// ---- 恋人Lv5の節目（ドキドキ強化）: 初キスは各ヒロイン一度きり／サメちゃんの「はじめ」は一度だけ／ひよりの髪ほどき ----
{
  const text = id => sceneText(milestones.find(scene => scene.dialogue_id === `lover_${id}_lv5`));
  const kissWord = /キス|唇が触れ/;
  for (const id of ["tsumugi", "minto", "rio", "ageha", "hiyori", "mashiro", "samechan", "noor"]) {
    assert.match(text(id), kissWord, `${id} Lv5: first kiss`);
    // 初キスはLv5が最初。Lv1〜4に前倒ししない（ヌールLv1の「唇の動き」は数える仕草なので除く）
    for (let level = 1; level <= 4; level++) {
      const early = sceneText(milestones.find(scene => scene.dialogue_id === `lover_${id}_lv${level}`));
      assert.doesNotMatch(early, /キス|唇が触れ/, `${id} Lv${level}: no kiss before Lv5`);
    }
    // 直接的な描写はしない
    assert.doesNotMatch(text(id), /舌|吐息|服を|脱/, `${id} Lv5: kiss stays quiet`);
  }
  const lvTexts = id => [1, 2, 3, 4, 5].map(level => milestones.find(scene => scene.dialogue_id === `lover_${id}_lv${level}`)).flatMap(scene => scene.lines.filter(line => line.speaker === id).map(line => line.text));
  const bare = lvTexts("samechan").filter(line => /はじめ(?![くさ])/.test(line));
  assert.equal(bare.length, 1, "samechan says 「はじめ」 exactly once across Lv1-5");
  assert.ok(/はじめ(?![くさ])/.test(milestones.find(scene => scene.dialogue_id === "lover_samechan_lv5").lines.filter(line => line.speaker === "samechan").map(line => line.text).join("\n")), "samechan 「はじめ」 is in Lv5");
  // Lv5 の告白だけ、一度口調が崩れて「……はじめさんが、好きです」（意図した演出。#4550 A・2026-12-01 オーナー決定で main の文面を維持）
  assert.deepEqual(text("samechan").match(/はじめさん/g), ["はじめさん"], "samechan says はじめさん only in the Lv5 confession");
  assert.match(text("samechan"), /……はじめさんが、好きです。面白い話ができない日も、隣にいてほしい/);
  assert.match(text("hiyori"), /ポニーテールのゴムを外す/);
  assert.match(text("hiyori"), /ほどけて落ち/);
  {
    // 髪ほどきは本文のみ。肩のスチル（X3）は髪ほどきの前に閉じる
    const lines = milestones.find(scene => scene.dialogue_id === "lover_hiyori_lv5").lines;
    const hairAt = lines.findIndex(line => /ポニーテールのゴムを外す/.test(line.text || "")), hideAt = lines.findIndex(line => line.type === "hide_cg");
    assert.ok(hideAt > 0 && hideAt < hairAt, "hiyori hair-down is text only (the shoulder still is closed before it)");
  }
  console.log("OK: Lv5 milestones: one quiet first kiss each, samechan's single はじめ, hiyori's hair-down (text only)");
}

// ---- 恋人だけのドキドキ場面（#4468）: 既存の追加b台本（lover_<id>_lv<N>_b・romance.js の loverMilestoneDue）に乗せる。水着回だけ ch4-beach の恋人の続き ----
{
  const dialogues = JSON.parse(readFileSync(new URL("../../data/dialogue/lover_events.json", import.meta.url), "utf8")).dialogues;
  const extra = {
    lover_tsumugi_lv2_b: "tsumugi", lover_tsumugi_lv3_b: "tsumugi", lover_tsumugi_lv4_b: "tsumugi",
    lover_minto_lv3_b: "minto", lover_minto_lv4_b: "minto",
    lover_rio_lv3_b: "rio", lover_ageha_lv3_b: "ageha", lover_ageha_lv5_b: "ageha", lover_mashiro_lv2_b: "mashiro",
    lover_mashiro_lv4_b: "mashiro", lover_samechan_lv2_b: "samechan", lover_samechan_lv3_b: "samechan",
    lover_hiyori_lv2_b: "hiyori", lover_hiyori_lv3_b: "hiyori", lover_noor_lv3_b: "noor", lover_noor_lv5_b: "noor",
    // 第3弾: 露出のある場面（栞・ましろ・サメちゃん・ひより・ヌール）と、素直にかわいい場面（凛想・あげは）
    lover_minto_lv5_b: "minto", lover_mashiro_lv3_b: "mashiro", lover_samechan_lv4_b: "samechan",
    lover_hiyori_lv4_b: "hiyori", lover_noor_lv4_b: "noor", lover_rio_lv2_b: "rio", lover_ageha_lv4_b: "ageha",
    lover_rio_lv4_b: "rio", lover_rio_lv5_b: "rio",
  };
  for (const [id, who] of Object.entries(extra)) {
    const scene = dialogues.find(entry => entry.dialogue_id === id);
    assert.ok(scene?.lines.length >= 10, `${id}: scene exists`);
    assert.equal(scene.metadata.private_scene, true, `${id}: private`);
    assert.ok(!scene.metadata.preview_only, `${id}: playable`);
    const text = scene.lines.map(line => line.text || "").join("\n");
    assert.doesNotMatch(text, /舌|吐息|全裸|裸|下着|(?<!牛)乳|股|脱がせ/, `${id}: non-explicit (着衣・タオルまで)`);
    for (const line of scene.lines) {
      if (line.type === "show_cg" || line.type === "hide_cg") { assert.equal(line.portrait_only, true, `${id}: stills are portrait_only`); continue; }
      if (id === "lover_rio_lv5_b" && line.type === "note" && line.note_id === "recipe_scene_before_the_gate") continue;
      assert.ok(["", who, "hajime"].includes(line.speaker), `${id}: speaker ${line.speaker}`);
    }
    // 台詞の文末に句点を付けない
    assert.ok(!scene.lines.some(line => /。$/.test(line.speaker ? line.text : "")), `${id}: no sentence-final 。 in speech`);
  }
  const milestone = id => dialogues.find(entry => entry.dialogue_id === id);
  assert.doesNotMatch(sceneText(milestone("lover_minto_lv3_b")), /既読スルー|言い訳/);
  for (const [lv, bg] of [[2, "fookah_showroom"], [3, "home_night"], [4, "cafe_day"], [5, "home_shisha_night"]]) {
    const scene = milestone(`lover_rio_lv${lv}_b`);
    assert.equal(scene.metadata.hometown, true);
    assert.equal(scene.metadata.bg, `res://assets/backgrounds/bg_${bg}.png`);
    assert.ok(assetExists(scene.metadata.bg.replace("res://", "")));
    assert.doesNotMatch(sceneText(scene), /大会|優勝|予選|決勝/);
  }
  assert.match(sceneText(milestone("lover_rio_lv3_b")), /出張帰り[\s\S]*おかえりなさい/);
  assert.doesNotMatch(sceneText(milestone("lover_rio_lv3_b")), /ポーチ|試着|眼鏡を取って|かける前/);
  assert.match(sceneText(milestone("lover_rio_lv3_b")), /カーテン[\s\S]*バスローブ[\s\S]*紙袋[\s\S]*眼鏡を少しずらして/);
  assert.match(sceneText(milestone("lover_rio_lv5_b")), /ブルーベリーとカルダモン[\s\S]*「改札の前」/);
  const tsumugiClose = dialogues.find(entry => entry.dialogue_id === "lover_tsumugi_lv2_b");
  // 暗い顔（evil）と、目が笑っていない笑顔（hollow_smile・TSG04）は同じ二行に置く。
  assert.deepEqual(tsumugiClose.lines.filter(line => line.speaker === "tsumugi" && ["evil", "hollow_smile"].includes(line.face)).map(line => [line.face, line.text]), [
    ["evil", "……あと、三十秒だけ"],
    ["hollow_smile", "……店に、嫉妬しそうでした。……いえ、嘘です。半分です"],
  ]);
  // 絵のある3場面: 既存の絵への接続（X3）と、試作の3枚（凛想・ヌール・ひより）の採用
  const cgOf = id => (dialogues.find(entry => entry.dialogue_id === id)?.lines || []).filter(line => line.type === "show_cg").map(line => line.cg_id);
  assert.deepEqual(cgOf("lover_hiyori_lv5"), ["cg_hiyori_lover_shoulder"]);
  assert.deepEqual(cgOf("lover_noor_lv3_b"), ["cg_noor_lover_tumble"]);
  assert.deepEqual(cgOf("lover_hiyori_lv3_b"), ["cg_hiyori_lover_stool"]);
  // 構図が被らないよう、場面ごとに別の絵（手つなぎを山場にしない・#4468 オーナー指示）
  const wired = { lover_tsumugi_lv3_b: "cg_tsumugi_lover_rain", lover_minto_lv3_b: "cg_minto_lover_wall", lover_ageha_lv5_b: "cg_ageha_lover_backhug",
    lover_mashiro_lv2_b: "cg_mashiro_lover_lap", lover_samechan_lv2_b: "cg_samechan_lover_cinema",
    lover_minto_lv5_b: "cg_minto_lover_balcony", lover_noor_lv4_b: "cg_noor_lover_hose", lover_ageha_lv4_b: "cg_ageha_lover_aan",
    lover_rio_lv2_b: "cg_rio_lover_desk", lover_samechan_lv4_b: "cg_samechan_lover_pool", lover_hiyori_lv4_b: "cg_hiyori_lover_sento",
    lover_tsumugi_lv1_b: "cg_tsumugi_lover_peek", lover_tsumugi_lv5_b: "cg_tsumugi_lover_bathpeek",
    // #4468: 2026-12-08 オーナー採用のサービスシーン新スチル9枚（Grok 生成・縦だけの絵）
    lover_tsumugi_lv4_b: "cg_tsumugi_lover_lv4b", lover_minto_lv4_b: "cg_minto_lover_lv4b", lover_rio_lv3_b: "cg_rio_lover_lv3b",
    lover_ageha_lv3_b: "cg_ageha_lover_lv3b", lover_hiyori_lv2_b: "cg_hiyori_lover_lv2b", lover_samechan_lv3_b: "cg_samechan_lover_lv3b",
    lover_mashiro_lv3_b: "cg_mashiro_lover_lv3b", lover_mashiro_lv4_b: "cg_mashiro_lover_lv4b", lover_noor_lv5_b: "cg_noor_lover_lv5b" };
  for (const [scene, cg] of Object.entries(wired)) assert.deepEqual(cgOf(scene), [cg], scene);
  // #4601: ましろの夏（cg_mashiro_lover_summer）はストーリーに合わないため対象外のまま、本編では出さない。
  // lover_mashiro_lv3_b には、屋根裏でほうじ茶を焙じる場面そのままの新スチル（cg_mashiro_lover_lv3b）が
  // 2026-12-08 にオーナー採用され（#4468）、上の wired で配線した。summer とは別の絵。
  assert.ok(![...dialogues].some(entry => (entry.lines || []).some(line => line.cg_id === "cg_mashiro_lover_summer")), "cg_mashiro_lover_summer: 本編では出さない");
  const { PORTRAIT_STILLS } = await import("../js/looks/vertical/stills.js");
  for (const cg of ["cg_rio_lover_desk", "cg_samechan_lover_pool", "cg_hiyori_lover_sento", "cg_tsumugi_lover_peek", "cg_tsumugi_lover_bathpeek"])
    assert.ok(PORTRAIT_STILLS.has(cg), `${cg}: shown in the vertical look`);
  // #4782: lover_events で show_cg される縦スチルは全て PORTRAIT_STILLS に登録されていること（登録漏れで縦画面に出なかった再発防止）
  for (const cg of [...Object.values(wired), "cg_hiyori_lover_stool", "cg_noor_lover_tumble", "cg_hiyori_lover_shoulder"])
    assert.ok(PORTRAIT_STILLS.has(cg), `${cg}: shown in the vertical look`);
  const allCgs = Object.keys(wired).map(k => wired[k]).concat(["cg_mashiro_lover_summer", "cg_hiyori_lover_stool", "cg_noor_lover_tumble", "cg_hiyori_lover_shoulder", "cg_ageha_shaky_hand"]);
  assert.equal(new Set(allCgs).size, allCgs.length, "each still is its own picture");
  const dates = JSON.parse(readFileSync(new URL("../../data/dialogue/tournament_dates.json", import.meta.url), "utf8")).dialogues;
  const ageha = dates.find(entry => entry.dialogue_id === "tournament_date_ageha");
  const showAt = ageha.lines.findIndex(line => line.type === "show_cg"), hideAt = ageha.lines.findIndex(line => line.type === "hide_cg");
  assert.ok(showAt > 0 && hideAt > showAt && ageha.lines[showAt].cg_id === "cg_ageha_shaky_hand" && ageha.lines[showAt].portrait_only);
  // X5: 短かった5人の前夜デートに「ドキッ」を足した（各ブランチ1〜2行）。東京版・ドバイ版とも
  for (const who of ["tsumugi", "minto", "rio", "samechan", "hiyori"]) {
    const scene = dates.find(entry => entry.dialogue_id === `tournament_date_${who}`);
    for (const branch of ["eve_tokyo", "eve_dubai"]) assert.ok(scene.branches[branch].length >= 7, `${who} ${branch}: longer eve date`);
  }
  // 凛想の水着回の恋人の続き: 元の台本は変えず、恋人にだけ読ませる
  const beach = await import("../js/chapters/ch4-beach.js");
  assert.equal(beach.chapterFourBeachLoverScene({ lovers: ["rio"] }, "rio"), "ch4_beach_rio_lover");
  assert.equal(beach.chapterFourBeachLoverScene({ lovers: ["minto"] }, "rio"), null, "friend: no lover continuation");
  assert.equal(beach.chapterFourBeachLoverScene({ lovers: [] }, "rio"), null);
  assert.deepEqual(beach.chapterFourBeachCostume("rio", "ch4_beach_rio_lover"), { speaker: "rio", key: "swim" });
  const beachFile = JSON.parse(readFileSync(new URL("../../data/dialogue/ch4_beach.json", import.meta.url), "utf8")).dialogues;
  const rio = beachFile.find(entry => entry.dialogue_id === "ch4_beach_rio_lover");
  assert.ok(rio.lines.every(line => !line.type || ["show_cg", "hide_cg"].includes(line.type)) && rio.lines.some(line => line.cg_id === "cg_ch4_beach_lover_rio"));
  // 濡れたタオルの絵（cg_rio_lover_wet）は同じ場面に2枚目が続くので外した（2026-12-19 オーナー・SCT01）。
  assert.ok(!rio.lines.some(line => line.cg_id === "cg_rio_lover_wet"), "Rio: one still in the beach scene");
  assert.ok(rio.lines.every(line => ["", "rio", "hajime"].includes(line.speaker || "")) || rio.lines.every(line => line.type || ["", "rio", "hajime"].includes(line.speaker)));
  for (const id of [...allCgs]) {
    assert.ok(assetExists(`remake/img/cgs/portrait/${id}.webp`), `${id}: portrait still exists`);
  }
  console.log(`OK: lover-only doki scenes (${Object.keys(extra).length} lover_*_b + beach continuation), ${allCgs.length} portrait stills wired, 5 eve dates lengthened (#4468)`);
}
