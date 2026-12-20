// #2020 H: 穴あけの「外周24穴」を、スミさんの授業「炭の四つ置き」（M-W2）で解放する。
// 教わる前は選べず、相談の場面を読んで習得すると次の一台から選べる。習得済みの旧セーブ・周回でも開いたまま。
// node remake/test/outer24_lesson.mjs
import assert from "node:assert/strict";
import fs from "node:fs";

globalThis.document ||= { addEventListener() {}, querySelector() { return null; } };
globalThis.window ||= {};
const store = new Map();
globalThis.localStorage ||= { getItem: k => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)), removeItem: k => store.delete(k) };

const core = await import("../js/core/state.js");
const growth = await import("../js/core/growth.js");
const { SUMI_TRAINING } = await import("../js/core/growth-lessons.js");
const { availableSumiTraining, completeCoalLesson } = await import("../js/daily/coal-lesson.js");
const { HOLE_TEMPLATES, availableHoleTemplates, DEFAULT_HOLE_TEMPLATE } = await import("../js/craft/holes_templates.js");
const { classifyFlag, flagVerdict } = await import("../js/core/carry.js");

const FLAG = "_hole_outer24_unlocked";
const ids = flags => availableHoleTemplates(flags).map(template => template.id);

// 1. 誰から何を学ぶか: 外周24穴を開くのは第2章以降、キューブ炭の習得後だけ
const outer = HOLE_TEMPLATES.find(template => template.id === "outer24");
assert.equal(outer?.unlockFlag, FLAG, "外周24穴は解放フラグ付きのテンプレート");
const teachers = SUMI_TRAINING.filter(lesson => (lesson.unlocks || []).includes(FLAG));
assert.deepEqual(teachers.map(lesson => lesson.oldId), ["M-W2"], "外周24穴を開く授業は一つだけ");
const lesson = teachers[0];
assert.deepEqual([lesson.chapter, lesson.requiresCube, lesson.scene], [2, true, "lesson_sumi_four"]);
assert.deepEqual(lesson.unlocks, ["_coal_four_unlocked", FLAG], "同じ炭の四つ置きと外周24穴を解放");
assert.match(lesson.text, /「外周24穴」/, "仕事後の案内で、次の制作で選べるものが分かる");

// 2. 教わる場面: 最後に外周の配置を短く教わる（台詞の規範: 48字以内・改行なし・話者付きの末尾に「。」なし）
const scenes = JSON.parse(fs.readFileSync(new URL("../../data/dialogue/growth_lessons.json", import.meta.url), "utf8")).dialogues;
const scene = scenes.find(row => row.dialogue_id === "lesson_sumi_four");
// 効果音は演出なので、台詞の行数・文字数の検査から外す。
const dialogue = scene.lines.filter(line => line.type !== "sfx");
const at = dialogue.findIndex(line => line.text === "炭を縁に回すなら、穴も外周に寄せる手がある");
assert(at > 0, "四つ置きの後に、穴の配置の話が続く");
const added = dialogue.slice(at);
assert(added.length >= 3 && added.length <= 6, "教わる場面は数行");
assert(added.some(line => /二十四/.test(line.text)), "外周に二十四の穴");
for (const line of added) {
  assert(!line.text.includes("\n"), "手動改行なし");
  assert([...line.text].length <= 48, `48字以内: ${line.text}`);
  if (line.speaker) assert(!line.text.endsWith("。"), `台詞の末尾に「。」なし: ${line.text}`);
}

// 3. 第1章を逃しても、炭の習得と独立してカルダモンを教われる。
core.newGame();
growth.setGrowthPreview(true);
assert.deepEqual(ids(core.state.flags), ["outer12-middle16-inner8", DEFAULT_HOLE_TEMPLATE, "outer12"]);
const choices = () => availableSumiTraining().map(l => l.scene);
const read = (id, result = {}) => completeCoalLesson(core.state, { id, visited: [id], ...result }, id);
const cube = "ch1_sumi_cube_coals", spice = "lesson_sumi_cardamom";
assert.deepEqual(choices(), [cube]);
assert(!read(spice) && !read(lesson.scene));
core.state.chapter = 2;
assert.deepEqual(choices(), [cube, spice]);
assert(!read(lesson.scene));
assert(!read(spice, { cancelled: true }) && !read(spice, { visited: [] }));
assert(read(spice) && !read(spice));
assert.equal(core.state.flags._sumi_cardamom_learned, true);
assert.deepEqual(choices(), [cube]);
core.state.chapter = 5;
assert(read(cube));
assert.deepEqual(choices(), [lesson.scene]);
assert(read(lesson.scene) && !read(lesson.scene));
assert.deepEqual(choices(), []);
assert.deepEqual(growth.ensureGrowth().nodes, []);
assert.equal(core.state.flags[FLAG], true);
assert.equal(core.state.flags._coal_four_unlocked, true);
// 並びは吸いの軽い順（軽くする→普通→普通・外周→重くする。2026-12-09 オーナー指示）
assert.deepEqual(ids(core.state.flags), ["outer12-middle16-inner8", "outer12-middle12", "outer24", "outer12"], "習得後は外周24穴を選べる");
assert.equal(growth.learnLesson("M-W2"), false, "二重に習得しない");
// 一台の開始時に、その時点の解放でテンプレートを確定する（craft/session.js の newSession）
const session = fs.readFileSync(new URL("../js/craft/session.js", import.meta.url), "utf8");
assert.match(session, /availableHoleTemplateIds:\s*availableHoleTemplates\(state\.flags\)/);

// 4. SAVE/LOAD で開いたまま
core.save();
core.setState(core.load());
growth.ensureGrowth();
assert.equal(core.state.flags[FLAG], true, "LOAD後も外周24穴を選べる");

// 5. この変更より前に M-W2 を習得していた旧セーブは、読み込み時にフラグが立つ（もう一度相談しなくてよい）
{
  core.newGame();
  const g = growth.ensureGrowth();
  g.nodes.push("M-W2");
  g.learned.push("M-W2");
  core.state.flags._coal_four_unlocked = true;
  core.state.flags._coal_mix_unlocked = true;
  delete core.state.flags[FLAG];
  growth.ensureGrowth();
  assert.equal(core.state.flags[FLAG], true, "習得済みの旧セーブ");
}
// 灯しただけで相談がまだだった旧セーブも、読み込みで身についた扱いになる（SBD163）。灯していなければ立てない
{
  core.newGame();
  const g = growth.ensureGrowth();
  growth.ensureGrowth();
  assert.deepEqual(ids(core.state.flags), ["outer12-middle16-inner8", DEFAULT_HOLE_TEMPLATE, "outer12"], "灯していないセーブ");
  g.nodes.push("M-W2");
  growth.ensureGrowth();
  assert.equal(core.state.flags[FLAG], true, "灯しただけの旧セーブ");
}

// 6. 周回: 恒久解放として持ち越す（盤の習得も持ち越すので食い違わない）
assert.equal(classifyFlag(FLAG), "unlock");
assert.equal(flagVerdict(FLAG), "carry");

console.log("outer24 lesson: tonari after-work training, independent spice, cube prerequisite, save/load, legacy saves PASS");
