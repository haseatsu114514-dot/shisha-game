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
// #3112 のヌール恋人Lv1〜5に、#4468 つむぎサービス試しの _b 5本を足して47本。
assert.equal(milestones.length, 47);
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
console.log("OK: all 47 lover milestones contain no ability rewards or cues");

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

// #4468 つむぎのサービス試し（lv1_b〜lv5_b）。恋人ルートで一度ずつ。横の元絵は無い。
{
  const SPEECH_END = /[。]$/;
  const cgs = {
    lover_tsumugi_lv1_b: "cg_tsumugi_lover_peek",
    lover_tsumugi_lv2_b: "cg_tsumugi_lover_lookback",
    lover_tsumugi_lv3_b: "cg_tsumugi_lover_change",
    lover_tsumugi_lv4_b: "cg_tsumugi_lover_sketchcover",
    lover_tsumugi_lv5_b: "cg_tsumugi_lover_bathpeek",
  };
  const seenCg = new Set();
  for (const [id, cg] of Object.entries(cgs)) {
    const scene = milestones.find(s => s.dialogue_id === id);
    assert.ok(scene?.lines.length, `${id}: missing scene`);
    assert.equal(scene.metadata.private_scene, true, `${id}: private_scene`);
    const rel = scene.metadata.bg.replace("res://", "");
    assert.ok(assetExists(rel), `${id}: bg exists`);
    assert.equal(scene.metadata.hometown, true, `${id}: hometown`);
    const show = scene.lines.filter(l => l.type === "show_cg");
    const hide = scene.lines.filter(l => l.type === "hide_cg");
    assert.equal(show.length, 1, `${id}: one show_cg`);
    assert.equal(hide.length, 1, `${id}: one hide_cg`);
    assert.equal(show[0].cg_id, cg, `${id}: cg id`);
    assert.equal(show[0].portrait_only, true, `${id}: portrait_only show`);
    assert.equal(hide[0].portrait_only, true, `${id}: portrait_only hide`);
    assert.ok(!seenCg.has(cg), `${id}: unique cg`);
    seenCg.add(cg);
    const portrait = `remake/img/cgs/portrait/${cg}.webp`;
    assert.ok(assetExists(portrait), `${id}: portrait still`);
    for (const line of scene.lines) {
      if (line.type === "show_cg" || line.type === "hide_cg") continue;
      assert.ok(["", "tsumugi", "hajime"].includes(line.speaker), `${id}: speaker ${line.speaker}`);
      if (line.speaker) {
        assert.doesNotMatch(line.text, SPEECH_END, `${id}: no sentence-final 句点 (${line.text})`);
      }
      if (line.speaker === "hajime") {
        assert.doesNotMatch(line.text, /(?<!俺)僕(?!)/, `${id}: Hajime uses 俺`);
        // はじめは「俺」。一人称の「僕」を使わない
        assert.doesNotMatch(line.text, /(^|[^\w])僕/, `${id}: Hajime first person is 俺`);
        if (/つむぎ/.test(line.text)) assert.match(line.text, /つむぎちゃん/, `${id}: つむぎちゃん`);
      }
      if (line.speaker === "tsumugi") {
        assert.match(JSON.stringify(scene.lines.filter(l => l.speaker === "tsumugi")), /はじめさん/, `${id}: はじめさん`);
      }
    }
    const text = scene.lines.map(l => l.text || "").join("\n");
    assert.doesNotMatch(text, /浴衣|お祭り|夏祭|花火/, `${id}: no festival`);
  }
  const hajimeText = milestones.filter(s => s.dialogue_id.startsWith("lover_tsumugi_lv") && s.dialogue_id.endsWith("_b"))
    .flatMap(s => s.lines).filter(l => l.speaker === "hajime").map(l => l.text).join("\n");
  assert.match(hajimeText, /俺/, "Hajime uses 俺 in tsumugi service scenes");
  console.log("OK: tsumugi service trial lv1_b-lv5_b have unique portrait stills and in-character speech");
}


// ---- デートの話題（#4030）: 元の台本 → 話題5本を順に → 元へ。毎回同じ会話にしない -------------------------------------
{
  const { DB } = await import("../js/core/data.js");
  const { dateTopic, advanceDateTopic, dateTopicFlag } = await import("../js/daily/date-scene.js");
  DB.lover = data;
  const width = s => [...s].reduce((n, c) => n + (c.charCodeAt(0) < 128 ? 0.5 : 1), 0);
  for (const id of ids) {
    const topics = data.dates[id].topics;
    assert.equal(topics?.length, 5, `${id}: five extra date topics`);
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
    assert.equal(seen.size, 5, `${id}: every topic is different`);
    // 読み終えるたびに一つ進み、6回で一周する。元の台本の arrive はいつも同じ
    const value = { flags: {} };
    const mids = [];
    for (let n = 0; n < 7; n++) { const sc = dateTopic(id, value); mids.push(sc.mid.text); assert.equal(sc.arrive.text, data.dates[id].arrive.text); advanceDateTopic(id, value); }
    assert.equal(new Set(mids.slice(0, 6)).size, 6, `${id}: six different conversations in a row`);
    assert.equal(mids[6], mids[0], `${id}: then the cycle starts again`);
    assert.equal(value.flags[dateTopicFlag(id)], 7);
    // 壊れた記録は最初の話題として読む
    assert.equal(dateTopic(id, { flags: { [dateTopicFlag(id)]: "x" } }).mid.text, data.dates[id].mid.text);
  }
  const mashiroTopics = JSON.stringify(data.dates.mashiro.topics);
  assert.doesNotMatch(mashiroTopics, /わたし|私|はじめさん/, "Mashiro's topics keep her voice");
  assert.match(readFileSync(new URL("../js/daily/romance.js", import.meta.url), "utf8"), /if \(state !== owner \|\| !result \|\| result\.cancelled\) return false;\s*state\.lastDate\[id\] = state\.day;\s*advanceDateTopic\(id\)/);
  assert.match(readFileSync(new URL("../js/daily/samechan-date.js", import.meta.url), "utf8"), /advanceDateTopic\("samechan"\)/);
  console.log("OK: date topics rotate through six conversations per lover (#4030)");
}
