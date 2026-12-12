// 帰国後の tonari の打ち上げ（オーナー指定 2026-11-02）: 誰の隣に座るかと、恋人の人数での振り分け。
// node remake/test/ch5_party.mjs
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import { partyBeforeSeat, partyGuests, partyScenes, partySeat, partyTrigger, SEAT_LABELS } from "../js/chapters/ch5-party-plan.js";
import { PORTRAIT_STILLS, PENDING_PORTRAIT_STILLS, portraitStillUrl } from "../js/looks/vertical/stills.js";

const root = new URL("../../", import.meta.url);
const routes = JSON.parse(fs.readFileSync(new URL("data/story_routes.json", root), "utf8"));
const dialogues = Object.fromEntries(["ch5_party", "relationship_conflicts"].flatMap(file =>
  JSON.parse(fs.readFileSync(new URL(`data/dialogue/${file}.json`, root), "utf8")).dialogues.map(d => [d.dialogue_id, d])));
const save = (met, lovers = []) => ({ met: Object.fromEntries(met.map(id => [id, true])), lovers, flags: {} });

// 席の選択肢: 会ったことのあるヒロインだけ。呼び方は八人ぶんそろっている（ヌールは名前の表だけで、席には座らない）。
for (const id of routes.heroine_ids) assert(SEAT_LABELS[id], `${id}: seat label`);
assert.deepEqual(partyGuests(routes, save(["tsumugi", "naru"])).present, ["tsumugi"], "Only met heroines sit at the party");

// 恋人がいない: 選んだ席の場面と、締め。
assert.deepEqual(partyScenes(routes, save(["tsumugi"]), "tsumugi").scenes, ["ch5_party_seat_friend", "ch5_party_close"]);
assert.deepEqual(partyScenes(routes, save(["tsumugi"]), "sumi").scenes, ["ch5_party_seat_sumi", "ch5_party_close"]);

// 恋人が1人: その人の隣なら穏やかに。別の人の隣なら視線だけ（修羅場にしない）。
assert.deepEqual(partyScenes(routes, save(["tsumugi", "rio"], ["rio"]), "rio"),
  { kind: "lover", participants: [], scenes: ["ch5_party_seat_lover", "ch5_party_close"] });
assert.deepEqual(partyScenes(routes, save(["tsumugi", "rio"], ["rio"]), "tsumugi").scenes,
  ["ch5_party_seat_friend", "ch5_party_seat_away", "ch5_party_close"]);

// 恋人が2人以上その場にいる: どの席でも修羅場。恋人ごとの反応と謝罪（未解決の印）へ。会っていない恋人は数えない。
const two = partyScenes(routes, save(["tsumugi", "minto", "rio"], ["tsumugi", "minto"]), "minto");
assert.equal(two.kind, "conflict");
assert.deepEqual(two.participants, ["tsumugi", "minto"]);
// 2026-11-11 演出: 席ごとの引き金 → 打ち明け → 反応 → 謝罪 → お開き。
// 反応は弱い怒りから強い怒りへの固定順（2026-12-03 オーナー決定・Issue #4690。隣に座った恋人を最後にする規則はやめた）。記録する並びは変えない。
assert.deepEqual(two.scenes, ["ch5_party_trigger_minto", "ch5_party_shuraba_open", "shuraba_minto", "shuraba_tsumugi", "shuraba_accountability", "ch5_party_shuraba_close", "shuraba_sumi_cover"]);
assert.deepEqual(two.reactions, ["shuraba_minto", "shuraba_tsumugi"]);
assert.deepEqual(two.remote, []);
const three = save(["tsumugi", "minto", "rio", "ageha"], ["tsumugi", "minto", "rio"]);
const seated = partyScenes(routes, three, "tsumugi");
assert.deepEqual(seated.participants, ["tsumugi", "minto", "rio"], "The recorded order does not depend on the seat");
assert.deepEqual(seated.scenes, ["ch5_party_trigger_tsumugi", "ch5_party_shuraba_open", "shuraba_rio", "shuraba_minto", "shuraba_tsumugi",
  "shuraba_accountability", "ch5_party_shuraba_close", "shuraba_sumi_cover"], "Reactions in the fixed order, then Sumi alone after the party breaks up");
assert.deepEqual(partyScenes(routes, three, "rio").reactions, ["shuraba_rio", "shuraba_minto", "shuraba_tsumugi"],
  "The lover next to Hajime is not moved to the end");
assert.equal(partyScenes(routes, three, "sumi").scenes[0], "ch5_party_trigger_sumi");
assert.equal(partyScenes(routes, three, "ageha").scenes[0], "ch5_party_trigger_friend", "A friend's seat has its own trigger");
assert.deepEqual(partyScenes(routes, three, "ageha").reactions, ["shuraba_rio", "shuraba_minto", "shuraba_tsumugi"]);
// 恋人が2〜8人のどの組み合わせでも、その場にいる恋人（テレビ電話のヌールを含む）だけを固定順で一度ずつ。席にも恋人になった順にも左右されない。
const reactionOrder = ["rio", "mashiro", "noor", "samechan", "minto", "ageha", "hiyori", "tsumugi"];
assert.deepEqual([...reactionOrder].sort(), [...routes.heroine_ids].sort(), "every heroine has a place in the order");
for (let mask = 0; mask < 1 << routes.heroine_ids.length; mask++) {
  const chosen = routes.heroine_ids.filter((_, i) => mask & (1 << i));
  if (chosen.length < 2) continue;
  const expected = reactionOrder.filter(id => chosen.includes(id)).map(id => routes.romance[id].conflict);
  for (const lovers of [chosen, [...chosen].reverse()]) {
    const value = save(routes.heroine_ids, lovers);
    for (const seat of ["sumi", ...chosen.filter(id => id !== "noor")]) {
      const plan = partyScenes(routes, value, seat);
      assert.equal(plan.kind, "conflict", `${lovers.join()} @${seat}`);
      assert.deepEqual(plan.reactions, expected, `${lovers.join()} @${seat}: fixed order`);
      assert.deepEqual(plan.scenes.slice(2, 2 + expected.length), expected);
      assert.deepEqual(plan.participants, lovers, "the recorded order stays the lovers order");
    }
  }
}
assert.equal(partyTrigger(["rio"], "rio"), "ch5_party_trigger_rio");
assert.equal(partyScenes(routes, save(["tsumugi"], ["tsumugi", "minto"]), "tsumugi").kind, "lover", "An unmet lover is not at the party");

// DSR20: ドバイに住むヌールは席に座らない（打ち上げにはテレビ電話で加わる）。恋人がヌールだけなら、お祝いのテレビ電話。
// ヌールと席にいる恋人が合わせて2人以上なら修羅場で、ヌールはテレビ電話の画面から反応する（shuraba_noor）。
assert.deepEqual(partyGuests(routes, save(["tsumugi", "noor"])).present, ["tsumugi"], "Noor has no seat");
assert.deepEqual(partyGuests(routes, save(["tsumugi", "noor"], ["noor"])).remote, ["noor"]);
assert.deepEqual(partyGuests(routes, save(["tsumugi", "noor"])).remote, [], "only a lover calls in");
assert.deepEqual(partyScenes(routes, save(["tsumugi", "noor"], ["noor"]), "tsumugi"),
  { kind: "lover", participants: [], scenes: ["ch5_party_seat_friend", "ch5_party_noor_call", "ch5_party_close"] });
const call = partyScenes(routes, save(["tsumugi", "noor"], ["noor", "tsumugi"]), "sumi");
assert.equal(call.kind, "conflict");
assert.deepEqual(call.participants, ["noor", "tsumugi"]);
assert.deepEqual(call.scenes, ["ch5_party_trigger_sumi", "ch5_party_shuraba_open", "shuraba_noor", "shuraba_tsumugi", "shuraba_accountability", "ch5_party_shuraba_close", "shuraba_sumi_cover"]);
assert.deepEqual(call.remote, ["noor"], "Noor looks on through the video call (gaze cut-in)");
assert.match(dialogues.shuraba_noor.lines.filter(line => typeof line.text === "string").slice(0, 2).map(line => line.text).join(""),
  /テレビ電話/, "Noor joins by video call");
assert.match(dialogues.ch5_party_noor_call.lines[0].text, /スマホ/);
// #2815: 修羅場になる打ち上げでは、ヌールの着信を席を選ぶ前（打ち明けより前）に読む。反応の「つながったまま」「聞こえてた」と合わせる。
// 修羅場にならない打ち上げ（ヌールだけが恋人）は、従来どおり席の後の途中で着信する。地元の恋人だけの修羅場には着信を挟まない。
assert.deepEqual(partyBeforeSeat(routes, save(["tsumugi", "noor"], ["noor", "tsumugi"])), ["ch5_party_noor_call"]);
assert.deepEqual(partyBeforeSeat(routes, save(["tsumugi", "noor"], ["noor"])), [], "a calm call stays after the seat");
assert.deepEqual(partyBeforeSeat(routes, save(["tsumugi", "minto"], ["tsumugi", "minto"])), [], "no call among local lovers");
assert.deepEqual(partyBeforeSeat(routes, save(["tsumugi", "minto", "noor"], ["tsumugi", "minto"])), [], "Noor calls in only as a lover");
assert(!call.scenes.includes("ch5_party_noor_call"), "the call is not read twice");
assert.match(dialogues.shuraba_noor.lines.map(line => line.text).join(""), /つながったまま[\s\S]*聞こえてた/);

// 台本: 振り分けに出るすべての場面があり、謝罪は未解決の印を立てる。報酬行は置かない。
const all = new Set([...Object.keys(dialogues).filter(id => id.startsWith("ch5_party_")),
  ...routes.heroine_ids.map(id => routes.romance[id].conflict), routes.conflict.close]);
for (const id of all) assert(dialogues[id]?.lines?.length, `${id}: scene exists`);
assert(dialogues.shuraba_accountability.lines.some(line => line.type === "set_flag" && line.flag === "_story_shuraba_unresolved"));
for (const id of Object.keys(dialogues).filter(id => id.startsWith("ch5_party_")))
  assert(!dialogues[id].lines.some(line => line.type === "apply" || line.affinity), `${id}: no reward lines`);

// 2026-11-11 演出: 引き金の場面は、席に座るヒロイン全員ぶんと、スミさんの隣・友人の隣がある（ヌールは席に座らない）。
const seats = routes.heroine_ids.filter(id => !routes.romance[id].resident);
for (const id of ["sumi", "friend", ...seats]) assert(dialogues[`ch5_party_trigger_${id}`]?.lines?.length, `${id}: trigger scene`);
assert(!dialogues.ch5_party_trigger_noor, "Noor has no seat, so no trigger of her own");
for (const id of seats) {
  const speakers = new Set(dialogues[`ch5_party_trigger_${id}`].lines.map(line => line.speaker).filter(Boolean));
  assert(speakers.has(id) && [...speakers].every(speaker => speaker === id || speaker === "hajime"), `${id}: only she and Hajime speak in her trigger`);
}
// 視線のカットイン → そのまま打ち明けるか、一度黙るか → 打ち明けの2行。
const open = dialogues.ch5_party_shuraba_open;
const kinds = open.lines.map(line => line.type === "motion" ? `motion:${line.id}` : line.type || "line");
assert(kinds.indexOf("motion:gaze") >= 0 && kinds.indexOf("motion:gaze") < kinds.indexOf("choice"), "The stares land before the question");
const answer = open.lines.find(line => line.type === "choice");
assert.deepEqual(answer.choices.map(choice => choice.next), [undefined, "silent"]);
assert(open.branches.silent?.length, "Silence delays the confession");
for (const branch of Object.values(open.branches)) assert(!branch.some(line => line.type === "choice" || line.type === "jump"), "No branch leaves the scene");
const after = open.lines.slice(open.lines.indexOf(answer) + 1).map(line => line.text);
assert.deepEqual(after.slice(0, 2), ["……付き合ってます。一人だけじゃ、ありません", "黙ってたのは、俺です"], "Every answer reaches the same confession");
// スタッフロールの後の開始にも視線のカットイン。こちらは自分から向き合う場面なので、選択肢は置かない。
assert(dialogues.shuraba_open.lines.some(line => line.type === "motion" && line.id === "gaze"));
assert(!dialogues.shuraba_open.lines.some(line => line.type === "choice"));
// 反応は、いつもの顔（normal）だけで読ませない。山場の一行で曲が沈む（duck）。台詞の文面は 2026-11-11 の演出で変えていない。
for (const id of routes.heroine_ids) {
  const lines = dialogues[routes.romance[id].conflict].lines.filter(line => line.speaker === id);
  assert(lines.some(line => line.duck), `${id}: a line ducks the music`);
  if (id !== "noor") assert(lines.some(line => !/normal$/.test(line.face)), `${id}: not only the everyday face`); // ヌールは表情が3種だけ
}
const cannotSmile = dialogues.shuraba_ageha.lines.find(line => line.text === "今、いつもみたいに笑うのは、無理");
assert(cannotSmile && cannotSmile.face !== "normal", "Ageha does not smile while saying she cannot");

// #4690: 怒りの山場（duck）の直前に、既存の hit SE を1回（ビンタの代用。専用録音は未収録）。ヌールはテレビ電話なので鳴らさない。
for (const id of routes.heroine_ids) {
  const reaction = dialogues[routes.romance[id].conflict];
  const slaps = reaction.lines.filter(line => line.type === "sfx" && line.id === "hit");
  const duckAt = reaction.lines.findIndex(line => line.duck && line.speaker === id);
  if (id === "noor") assert.equal(slaps.length, 0, "Noor is on a video call, no slap");
  else {
    assert.equal(slaps.length, 1, `${id}: one slap SE on her anger beat`);
    assert.equal(reaction.lines[duckAt - 1].type, "sfx", `${id}: the slap lands with the anger beat`);
  }
}

// プチ修羅場（SRB10〜）が最後の修羅場に返る。読んだ場面ごとに一行ずつ（打ち上げ版とスタッフロール後版は同じ並び・同じ文）。
const recall = dialogue => ({
  lines: dialogue.lines.filter(line => line.type === "condition" && String(line.next_true).startsWith("petit_recall_")),
  branches: Object.fromEntries(Object.entries(dialogue.branches).filter(([id]) => id.startsWith("petit_recall_"))),
});
assert.deepEqual(recall(dialogues.ch5_party_shuraba_open), recall(dialogues.shuraba_open), "Both openings recall the same petit scenes");
const recalled = recall(open);
assert.equal(recalled.lines.length, 10); // 開き・7場面・ドバイの約束の重なり（SPC28 4-2）・締め
for (const line of recalled.lines) assert(recalled.branches[line.next_true]?.length, `${line.next_true}: recall branch exists`);
for (const key of ["date_call", "lime_misfire", "notice", "cross", "sumi", "cinema", "naru", "dubai"])
  assert(recalled.lines.some(line => line.flag === `_petit_seen_${key}`), `${key}: recalled at the final shuraba`);
// 「気づきかけ」を読んだ恋人は、反応の中で一行返す（8人ぶん。読んでいない保存には出ない）。
for (const id of routes.heroine_ids) {
  const reaction = dialogues[routes.romance[id].conflict];
  const gate = reaction.lines.find(line => line.type === "condition" && line.flag === `_petit_seen_notice_${id}`);
  assert(gate && gate.next_true === "petit_noticed" && !gate.next_false, `${id}: notice callback is conditional`);
  assert.deepEqual(reaction.branches.petit_noticed.map(line => line.speaker), [id], `${id}: she says the callback herself`);
}

// #4690: 反応の頭で、その人だけの縦の絵（はじめの視点）を一枚出し、反応の最後に閉じる（次の人の絵に切り替わる）。
// 縦画面だけの絵（portrait_only。横画面では出さない・水着の絵と同じ）。分岐には絵を置かない。
for (const id of routes.heroine_ids) {
  const reaction = dialogues[routes.romance[id].conflict];
  const shows = reaction.lines.filter(line => line.type === "show_cg");
  const stillLines = reaction.lines.filter(line => line.type === "show_cg" || line.type === "hide_cg");
  assert(!Object.values(reaction.branches || {}).flat().some(line => line.type === "show_cg" || line.type === "hide_cg"), `${id}: no still in a branch`);
  const cg = `cg_ch5_shuraba_${id}`;
  assert.deepEqual(shows.map(line => line.cg_id), [cg], `${id}: exactly one still, her own`);
  assert.equal(reaction.lines[0].type, "show_cg", `${id}: the still comes with her first line`);
  assert.equal(reaction.lines.at(-1).type, "hide_cg", `${id}: closed at the end of her reaction`);
  assert.equal(stillLines.length, 2, `${id}: one show, one hide`);
  assert(stillLines.every(line => line.portrait_only === true), `${id}: portrait-only still`);
  assert(PORTRAIT_STILLS.has(cg), `${cg}: registered for the vertical look`);
}
// 誰の隣に座るか（2026-12-05 オーナー指示・Issue #4690）: 恋人が2人以上（席の恋人とテレビ電話の恋人）の時だけ選ばせる。
// 0人: 選ばせずスミさんの隣。1人: 選ばせず、その人の隣（穏やかに）。遠くの恋人（ヌール）だけなら、席はスミさんの隣でテレビ電話が入る。
assert.deepEqual(partySeat(routes, save(["tsumugi", "minto"])), { ask: false, seat: "sumi", options: [] }, "no lover: no seat prompt");
assert.deepEqual(partySeat(routes, save([])), { ask: false, seat: "sumi", options: [] }, "nobody met: Sumi's side");
assert.deepEqual(partySeat(routes, save(["tsumugi", "minto"], ["minto"])), { ask: false, seat: "minto", options: [] }, "one lover: beside her, no prompt");
assert.deepEqual(partySeat(routes, save(["tsumugi", "noor"], ["noor"])), { ask: false, seat: "sumi", options: [] }, "only a remote lover: no prompt");
assert.deepEqual(partySeat(routes, save(["tsumugi", "minto"], ["tsumugi", "minto"])), { ask: true, seat: null, options: ["tsumugi", "minto"] }, "two lovers: choose");
assert.deepEqual(partySeat(routes, save(["tsumugi", "minto", "noor"], ["tsumugi", "noor"])), { ask: true, seat: null, options: ["tsumugi", "minto"] },
  "a seated lover and the remote lover make two: choose among the heroines at the party");
assert.deepEqual(partySeat(routes, save(["tsumugi", "minto"], ["tsumugi", "noor"])).ask, false, "an unmet lover is not counted");
for (let mask = 0; mask < 1 << routes.heroine_ids.length; mask++) {
  const chosen = routes.heroine_ids.filter((id, index) => mask >> index & 1);
  const choice = partySeat(routes, save(routes.heroine_ids, chosen));
  const plan = partyScenes(routes, save(routes.heroine_ids, chosen), choice.seat || "sumi");
  assert.equal(choice.ask, chosen.length >= 2, `${chosen.join()}: the prompt appears only with two or more lovers`);
  assert.equal(choice.ask, plan.kind === "conflict", `${chosen.join()}: a prompt always ends in a shuraba, and no shuraba without a prompt`);
  if (!choice.ask) assert(!plan.scenes.includes("ch5_party_seat_away"), `${chosen.join()}: with at most one lover, nobody watches from afar`);
}
// 席の二行は、選ばせる時だけ読む場面（ch5_party_seat_ask）にある。選ばせない打ち上げでは、乾杯の場面の後にそのまま席の場面へ進む。
const lineTexts = id => (dialogues[id]?.lines || []).map(line => line.text).filter(Boolean);
assert(lineTexts("ch5_party_seat_ask").some(text => text.includes("誰の隣に座ろう")), "the question lives in the prompt-only scene");
assert(!lineTexts("ch5_party_open").some(text => text.includes("誰の隣に座ろう") || text.includes("空いている席")), "the opening does not ask who to sit by");
// 修羅場の打ち上げは、お開きの後にスミさんと二人（shuraba_sumi_cover）で終わる。一度だけ（スタッフロールの後は ch5_progress.mjs）。
for (const seat of ["sumi", "minto", "tsumugi"]) {
  const scenes = partyScenes(routes, save(["tsumugi", "minto"], ["tsumugi", "minto"]), seat).scenes;
  assert.deepEqual(scenes.slice(-2), ["ch5_party_shuraba_close", routes.conflict.aftercare], `@${seat}: Sumi's talk follows the break-up`);
  assert.equal(scenes.filter(id => id === routes.conflict.aftercare).length, 1);
}
assert(!partyScenes(routes, save(["tsumugi", "rio"], ["rio"]), "rio").scenes.includes(routes.conflict.aftercare), "a calm party has no Sumi cover");
// 台本の導入は、打ち上げの後（印あり）とスタッフロールの後（印なし）で出し分ける。以降の行は同じ。
const cover = dialogues[routes.conflict.aftercare];
assert.deepEqual(cover.lines[0], { type: "condition", condition_type: "flag", flag: "_ch5_party_sumi_cover", next_true: "intro_party", next_false: "intro_ending" });
assert.match(cover.branches.intro_party[0].text, /^みんなが帰ったあとのtonariで/);
assert.match(cover.branches.intro_ending[0].text, /^最後の一人と話した夜/);
assert.doesNotMatch(cover.branches.said_mashiro[0].text, /ムカイ|mukai|東京/, "Mashiro has just left tonari in person");
assert(lineTexts("shuraba_rio").some(text => text.includes("説明して")), "Rio actually asks before quoting herself later");
// 締めの場面にもスミさんの縦の絵を一枚（#4690。Codex 生成の候補3案からオーナーが B を採用）。
// 導入の分岐には置かず、条件行の直後（スミさんの第一声と同時）に出して、場面の最後で閉じる。
const sumiCg = "cg_ch5_shuraba_sumi";
const coverShows = cover.lines.filter(line => line.type === "show_cg");
const coverStillLines = cover.lines.filter(line => line.type === "show_cg" || line.type === "hide_cg");
assert(!Object.values(cover.branches || {}).flat().some(line => line.type === "show_cg" || line.type === "hide_cg"), "sumi cover: no still in a branch");
assert.deepEqual(coverShows.map(line => line.cg_id), [sumiCg], "sumi cover: exactly one still, his own");
assert.equal(cover.lines[1].type, "show_cg", "sumi cover: the still comes with his first line");
assert.equal(cover.lines.at(-1).type, "hide_cg", "sumi cover: closed at the end of the scene");
assert.equal(coverStillLines.length, 2, "sumi cover: one show, one hide");
assert(coverStillLines.every(line => line.portrait_only === true), "sumi cover: portrait-only still");
assert(PORTRAIT_STILLS.has(sumiCg), `${sumiCg}: registered for the vertical look`);
// 絵が届くまで（PENDING_PORTRAIT_STILLS）は URL を返さず、立ち絵のまま読む（404 と空の絵の枠を出さない）。ほかの縦の絵には効かない。
// 絵を remake/img/cgs/portrait/ に置いたら、PENDING_PORTRAIT_STILLS から外す（外し忘れると、置いた絵が出ないままになるので、ここで止める）。
const assetExists = rel => {
  if (fs.existsSync(new URL(rel, root))) return true;
  // quick CI は画像を sparse-checkout しないので、作業ツリーに無ければ git の索引で確かめる（ch4_beach.mjs と同じ）
  try { execFileSync("git", ["ls-files", "--error-unmatch", rel], { cwd: root, stdio: "ignore" }); return true; } catch { return false; }
};
// 修羅場の絵8枚は着地済み（Issue #4690）。外れていても、ファイルが無ければここで止める。
for (const id of routes.heroine_ids) {
  const cg = `cg_ch5_shuraba_${id}`;
  assert(assetExists(`remake/img/cgs/portrait/${cg}.webp`), `${cg}: the art is in the repo`);
  assert(!PENDING_PORTRAIT_STILLS.has(cg), `${cg}: not pending`);
  assert.match(portraitStillUrl(cg), new RegExp(`/cgs/portrait/${cg}\\.webp$`), `${cg}: shown in the vertical look`);
}
// 締めのスミさんの絵も着地済み（Issue #4690）。
assert(assetExists(`remake/img/cgs/portrait/${sumiCg}.webp`), `${sumiCg}: the art is in the repo`);
assert(!PENDING_PORTRAIT_STILLS.has(sumiCg), `${sumiCg}: not pending`);
assert.match(portraitStillUrl(sumiCg), new RegExp(`/cgs/portrait/${sumiCg}\\.webp$`), `${sumiCg}: shown in the vertical look`);
for (const cg of PENDING_PORTRAIT_STILLS) {
  assert(PORTRAIT_STILLS.has(cg), `${cg}: pending only for a registered still`);
  assert.equal(portraitStillUrl(cg), null, `${cg}: no URL until the art arrives`);
  assert(!assetExists(`remake/img/cgs/portrait/${cg}.webp`), `${cg}: the art has arrived; remove it from PENDING_PORTRAIT_STILLS`);
}
assert.match(portraitStillUrl("cg_ch4_beach_lover_hiyori"), /\/cgs\/portrait\/cg_ch4_beach_lover_hiyori\.webp$/, "other stills keep their URL");
console.log("ch5 party: ok");
