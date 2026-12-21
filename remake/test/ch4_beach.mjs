// 第4章ドバイの水着回（SPC18・Issue #3657）: 顔ぶれ・出せる時・確定（remake/js/chapters/ch4-beach.js）と台本。
// 顔ぶれは「その場に実際にいる人」だけ（同行者・到着を読んだ別便の人・会ったことのあるヌール）。好感度や渡航予定だけでは足さない。
// node remake/test/ch4_beach.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { newState } from "../js/core/state.js";
import { CH4_PROLOGUE, CH4_PREP_SCENES, CH4_DAILY_TOURNAMENT_DAY, advanceToChapterFour, chapterFourArrivalsDue, completeChapterFourScene,
  departChapterFour, enterChapterFourEve, syncChapterFourDay } from "../js/chapters/ch4-progress.js";
import { OVERSEAS_HEROINES, OVERSEAS_GUESTS, chooseOverseasCompanion } from "../js/core/overseas-companion.js";
import { CH4_BEACH_SCENES, CH4_BEACH_SCENE_FILES, CH4_BEACH_RESIDENTS, CH4_BEACH_RIVALS, CH4_BEACH_PEOPLE, CH4_BEACH_GROUP_SCENE,
  CH4_BEACH_LOVER_SCENES, chapterFourBeachCast, chapterFourBeachCostume, chapterFourBeachGroupCostume, chapterFourBeachDue,
  chapterFourBeachInvitees, chapterFourBeachLoverScene, chapterFourBeachRecord, chapterFourBeachScript, chapterFourBeachCloseScene,
  commitChapterFourBeach } from "../js/chapters/ch4-beach.js";
import { ROMANCEABLE } from "../js/core/stats.js";
import { classifyFlag } from "../js/core/carry.js";
import { CH4_MORNING_SCENES, CH4_MORNING_FILES, CH4_MORNING_FLAG, CH4_MORNING_CHEERS_MAX, chapterFourMorningCheers,
  chapterFourMorningDue, chapterFourMorningScript, CH4_AFTER_SCENES, chapterFourResultScript, CH4_TSUMUGI_GLANCE, chapterFourFinalTsumugi,
  chapterFourTsumugiPresent } from "../js/chapters/ch4-morning.js";
import { CH4_LOVERS_CALL, CH4_LOVERS_FILES, CH4_LOVERS_FLAG, CH4_LOVERS_PETIT, CH4_LOVERS_SCENES, chapterFourLoversDue, chapterFourLoversHere,
  chapterFourLoversScript } from "../js/chapters/ch4-lovers.js";
import { PETIT_KEYS, PETIT_LAST_FLAG, petitSeenFlag } from "../js/core/petit-shuraba.js";

const readData = name => JSON.parse(readFileSync(new URL(`../../data/${name}.json`, import.meta.url), "utf8"));

// 前夜（前夜祭の日）まで進めた保存。lovers・同行者・友人の締めくくり・ヌールに会ったかを選べる。
function eveSave({ lovers = [], companion = null, finales = {}, flags = {}, met = {}, eve = true } = {}) {
  const value = newState();
  Object.assign(value, { chapter: 3, phase: "cleared", day: 45, slot: 1, lovers: [...lovers], finales: { ...finales } });
  value.flags = { _ch3_cleared: true, _ch3_aftermath: { version: 2, winDay: 42, stage: 6 }, _ch3_tournament_won: true, ...flags };
  value.met = { ...value.met, ...met };
  assert(advanceToChapterFour(value));
  assert(chooseOverseasCompanion(value, companion));
  for (const id of CH4_PREP_SCENES) assert(completeChapterFourScene(value, id));
  value.day += 3;
  assert(departChapterFour(value));
  for (const scene of CH4_PROLOGUE.slice(CH4_PREP_SCENES.length)) assert(completeChapterFourScene(value, scene.id));
  value.day = value.flags._ch4.startDay + 11; syncChapterFourDay(value);
  if (eve) { value.day = value.flags._ch4.startDay + 12; assert(enterChapterFourEve(value)); }
  return value;
}
const arriveAll = value => { for (const { scene } of chapterFourArrivalsDue(value)) assert(completeChapterFourScene(value, scene), scene); return value; };
const keep = value => structuredClone({ lovers: value.lovers, affinity: value.affinity, money: value.money, stats: value.stats,
  day: value.day, slot: value.slot, evening: value.flags._ch4_evening, ch4: value.flags._ch4, companion: value.flags._overseas_companion });

// ---- 台本: 骨格・全員分の追加セリフ・恋人の二人の時間があり、読み込み一覧と一致する
{
  const rows = readData("dialogue/ch4_beach").dialogues;
  assert.deepEqual(CH4_BEACH_PEOPLE, [...OVERSEAS_HEROINES, ...CH4_BEACH_RESIDENTS, ...CH4_BEACH_RIVALS, ...OVERSEAS_GUESTS]);
  assert.deepEqual(Object.keys(CH4_BEACH_SCENES.join), CH4_BEACH_PEOPLE);
  assert.deepEqual(Object.keys(CH4_BEACH_SCENES.waves), CH4_BEACH_PEOPLE);
  assert.deepEqual(Object.keys(CH4_BEACH_LOVER_SCENES).sort(), [...ROMANCEABLE].sort(), "every lover who can be on the beach has a moment for two");
  assert.deepEqual([...CH4_BEACH_SCENE_FILES.ch4_beach].sort(), rows.map(row => row.dialogue_id).sort(), "ch4_beach: all scenes registered");
  // 旧版の「一人ずつの個別会話」（ch4_beach_<id>）は無い
  for (const id of CH4_BEACH_PEOPLE) assert(!rows.some(row => row.dialogue_id === `ch4_beach_${id}`), `${id}: no 1:1 scene any more`);
  for (const id of CH4_BEACH_SCENE_FILES.ch4_beach) {
    const row = rows.find(item => item.dialogue_id === id);
    assert(row?.lines?.length, id);
    // 報酬・恋人の分岐を持たない。サメちゃんの泳げない秘密だけ、既読の記録で分ける。
    const lines = [...row.lines, ...Object.values(row.branches || {}).flat()];
    assert(lines.every(line => line.type !== "apply" && line.condition_type !== "lover" && line.condition_type !== "romance_open"), `${id}: no reward or lover branch`);
    assert(!lines.some(line => /上がった。?$|下がった。?$/.test(line.text || "")), `${id}: no reward cue`);
    assert(!lines.some(line => line.speaker && /。$/.test(line.text || "")), `${id}: no sentence-final 。 in speech`);
  }
  const samechan = rows.find(row => row.dialogue_id === CH4_BEACH_SCENES.join.samechan);
  const condition = samechan.lines.find(line => line.type === "condition");
  assert.deepEqual([condition.condition_type, condition.flag], ["flag", "_samechan_swimming_known"]);
  assert(samechan.branches[condition.next_true]?.length && samechan.branches[condition.next_false]?.length);
  assert(!samechan.branches[condition.next_false].some(line => /泳げ/.test(line.text || "")), "The swimming secret stays hidden until it is known");
  // 導入・骨格・締めは人数に触れない（一人でも全員でも成り立つ）。「あちこち」の一行は二人以上の時だけ足す（下の組み合わせの検査）。
  for (const id of [CH4_BEACH_SCENES.open, CH4_BEACH_SCENES.groupOpen, CH4_BEACH_SCENES.wave, CH4_BEACH_SCENES.dusk, CH4_BEACH_SCENES.close,
    CH4_BEACH_SCENES.closeDirect]) {
    const text = rows.find(row => row.dialogue_id === id).lines.map(line => line.text).join("");
    assert(!/みんな|全員|二人|三人|ふたり|一人|ひとり|それぞれ|あちこち/.test(text), `${id} does not count the people`);
  }
  // 解散してから誘う（骨格の最後は解散）
  assert.match(rows.find(row => row.dialogue_id === CH4_BEACH_SCENES.dusk).lines.at(-1).text, /解散/);
  assert.equal(classifyFlag("_ch4_beach"), "progression");
}

// ---- 一本のグループ場面: 来た人の追加セリフだけを足す（2026-12-02 オーナー t499u・t500u）。
// 15人のどの組み合わせ（2^15 通り）でも、話者はその場にいる人とはじめだけ、いない人の名前も人数の言い切りも出ない、骨格は同じ順で並ぶ。
{
  const rows = readData("dialogue/ch4_beach").dialogues;
  const dialogues = Object.fromEntries(rows.map(row => [row.dialogue_id, row]));
  const text = id => dialogues[id].lines.map(line => line.text || "");
  const names = { tsumugi: /つむぎ/, minto: /みんと|栞/, rio: /凛想/, ageha: /あげは/, mashiro: /ましろ/, samechan: /サメちゃん/, hiyori: /ひより/,
    noor: /ヌール/, naru: /なると|なるが|なるは|なるの/, adam: /アダム/, kumicho: /神崎/, kuraudo: /クラウド/, ayatori: /洞吹/, steve: /スティーブ/, volk: /ヴォルク/ };
  assert.deepEqual(Object.keys(names), CH4_BEACH_PEOPLE);
  const spine = [CH4_BEACH_SCENES.open, CH4_BEACH_SCENES.groupOpen, CH4_BEACH_SCENES.wave, CH4_BEACH_SCENES.dusk];
  // 追加セリフ（join / wave）の中に、ほかの人の名前・人数の言い切り（二人・一人で・みんな）が無い
  for (const id of CH4_BEACH_PEOPLE) {
    for (const scene of [CH4_BEACH_SCENES.join[id], CH4_BEACH_SCENES.waves[id]]) {
      const row = dialogues[scene];
      const lines = [...row.lines, ...Object.values(row.branches || {}).flat()];
      assert(lines.every(line => line.type === "condition" || ["", "hajime", id].includes(line.speaker)), `${scene}: only ${id} and Hajime speak`);
      const all = lines.map(line => line.text || "").join("\n");
      for (const [other, pattern] of Object.entries(names)) if (other !== id) assert(!pattern.test(all), `${scene}: does not name ${other}`);
      assert(!/みんな|全員|二人|ふたり|一人で|ひとりで|二人とも|一本勝負|胴体/.test(all), `${scene}: no head count, no 1:1 game`);
    }
    // 男の枠は恋愛を示さない
    if ([...CH4_BEACH_RIVALS, ...OVERSEAS_GUESTS].includes(id)) {
      const all = [CH4_BEACH_SCENES.join[id], CH4_BEACH_SCENES.waves[id]].flatMap(text).join("");
      assert(!/好き|ドキ|かわい|可愛/.test(all), `${id}: no romance`);
    }
  }
  let checked = 0;
  for (let mask = 1; mask < 1 << CH4_BEACH_PEOPLE.length; mask++) {
    const cast = CH4_BEACH_PEOPLE.filter((_, i) => mask & (1 << i));
    const script = chapterFourBeachScript(cast, dialogues);
    assert.equal(script.dialogue_id, CH4_BEACH_GROUP_SCENE);
    const expected = [...spine.slice(0, 2), ...(cast.length >= 2 ? [CH4_BEACH_SCENES.many] : []), ...cast.map(id => CH4_BEACH_SCENES.join[id]),
      CH4_BEACH_SCENES.wave, ...cast.map(id => CH4_BEACH_SCENES.waves[id]), CH4_BEACH_SCENES.dusk].flatMap(id => dialogues[id].lines);
    assert.deepEqual(script.lines, expected, `cast ${cast}`);
    const speakers = new Set(script.lines.map(line => line.speaker).filter(Boolean));
    for (const who of speakers) assert(who === "hajime" || cast.includes(who), `cast ${cast}: ${who} is not there`);
    // 分岐はサメちゃんがいる時だけ持ち込む
    assert.equal(Object.keys(script.branches).length > 0, cast.includes("samechan"), `cast ${cast}: branches`);
    checked++;
  }
  assert.equal(checked, 2 ** 15 - 1);
  // 代表の組み合わせ: 一人だけ・少なめ・全員
  const texts = cast => chapterFourBeachScript(cast, dialogues).lines.map(line => line.text);
  const alone = texts(["tsumugi"]);
  assert.equal(alone[0], dialogues[CH4_BEACH_SCENES.open].lines[0].text, "starts with the opening");
  assert.equal(alone.at(-1), dialogues[CH4_BEACH_SCENES.dusk].lines.at(-1).text, "ends with the break-up");
  assert(!alone.includes(dialogues[CH4_BEACH_SCENES.many].lines[0].text), "one person: no 'everywhere' line");
  assert(alone.includes(text(CH4_BEACH_SCENES.join.tsumugi)[0]) && alone.includes(text(CH4_BEACH_SCENES.waves.tsumugi)[0]));
  for (const id of CH4_BEACH_PEOPLE.filter(id => id !== "tsumugi")) assert(!alone.includes(text(CH4_BEACH_SCENES.join[id])[0]), `${id} is absent`);
  const some = ["minto", "rio", "noor", "naru", "steve"];
  const mid = texts(some);
  assert(mid.includes(dialogues[CH4_BEACH_SCENES.many].lines[0].text));
  for (const id of CH4_BEACH_PEOPLE) {
    assert.equal(mid.includes(text(CH4_BEACH_SCENES.join[id])[0]), some.includes(id), `mid: ${id} join`);
    assert.equal(mid.includes(text(CH4_BEACH_SCENES.waves[id])[0]), some.includes(id), `mid: ${id} wave`);
  }
  // 追加セリフの前半（join）は大波の前、後半（wave）は大波の後。顔ぶれの並びのまま
  const waveAt = mid.indexOf(dialogues[CH4_BEACH_SCENES.wave].lines[0].text);
  for (const id of some) assert(mid.indexOf(text(CH4_BEACH_SCENES.join[id])[0]) < waveAt && mid.indexOf(text(CH4_BEACH_SCENES.waves[id])[0]) > waveAt, id);
  const everyone = chapterFourBeachScript(CH4_BEACH_PEOPLE, dialogues);
  for (const id of CH4_BEACH_PEOPLE) assert(everyone.lines.some(line => line.speaker === id), `all: ${id} speaks`);
  // 全員でも、旧版の15本ぶんより短い（追加セリフは短く）
  const speech = everyone.lines.filter(line => !line.type).length;
  assert(speech <= 135, `all present: ${speech} lines`);
  for (const id of CH4_BEACH_PEOPLE) assert(dialogues[CH4_BEACH_SCENES.join[id]].lines.length + dialogues[CH4_BEACH_SCENES.waves[id]].lines.length <= 8, `${id}: a compact insert`);
  // 誰もいない（来る人の判定上は起きないが）: 骨格だけで通る
  assert.deepEqual(chapterFourBeachScript([], dialogues).lines, spine.flatMap(id => dialogues[id].lines));
}

// ---- 衣装: グループ場面はその場の全員が水着（ヌールは仕事服）。二人の時間は誘った相手だけ。それ以外の台本では変えない。
{
  assert.deepEqual(chapterFourBeachGroupCostume(["tsumugi", "noor", "naru"]), { speakers: ["tsumugi", "naru"], key: "swim" });
  assert.deepEqual(chapterFourBeachGroupCostume(CH4_BEACH_PEOPLE).speakers, CH4_BEACH_PEOPLE.filter(id => id !== "noor"));
  assert.equal(chapterFourBeachGroupCostume(["noor"]), undefined, "Noor alone: work clothes");
  assert.equal(chapterFourBeachGroupCostume(["hajime", "unknown"]), undefined, "Hajime has no swimsuit art");
  for (const [id, scene] of Object.entries(CH4_BEACH_LOVER_SCENES)) {
    assert.deepEqual(chapterFourBeachCostume(id, scene), id === "noor" ? undefined : { speaker: id, key: "swim" });
  }
  for (const scene of [CH4_BEACH_SCENES.open, CH4_BEACH_SCENES.close, CH4_BEACH_LOVER_SCENES.minto, "ch4_tsumugi_dubai_friend", undefined]) {
    assert.equal(chapterFourBeachCostume("tsumugi", scene), undefined);
  }
  assert.equal(chapterFourBeachCostume("unknown", CH4_BEACH_LOVER_SCENES.tsumugi), undefined);
  // 会話エンジンは { speakers } の衣装指定を、その人たちだけに使う
  const engine = readFileSync(new URL("../js/vn/engine.js", import.meta.url), "utf8");
  assert.match(engine, /costume\.speaker === speaker \|\| \(Array\.isArray\(costume\.speakers\) && costume\.speakers\.includes\(speaker\)\)/);
}

// ---- 解散のあと「誰か誘う？」（2026-12-02 オーナー t501u）: 来ている恋人だけ。一人だけ選べる。誘わないこともできる。恋人がいなければ出さない。
{
  const dialogues = Object.fromEntries(readData("dialogue/ch4_beach").dialogues.map(row => [row.dialogue_id, row]));
  for (const [id, scene] of Object.entries(CH4_BEACH_LOVER_SCENES)) {
    const row = dialogues[scene];
    assert(row.lines.every(line => line.type || ["", "hajime", id].includes(line.speaker)), `${scene}: only the two of them`);
    assert.equal(row.lines.find(line => line.speaker).speaker, "hajime", `${scene}: Hajime asks first`);
    assert.match(row.lines.find(line => line.speaker).text, /もう少し/, `${scene}: the invitation`);
    assert.equal(chapterFourBeachLoverScene({ lovers: [id] }, id), scene);
    assert.equal(chapterFourBeachLoverScene({ lovers: [] }, id), null, `${id}: friends get no moment for two`);
  }
  // 凛想の恋人の続きは、グループ場面のあと（さっきのデータ・さっきの波）として読む
  const rio = dialogues[CH4_BEACH_LOVER_SCENES.rio].lines.map(line => line.text || "").join("\n");
  assert(!/前回のデータ|^夕方。/m.test(rio) && /さっきのデータ/.test(rio) && /さっきの波/.test(rio));
  assert.equal(dialogues[CH4_BEACH_LOVER_SCENES.minto].metadata?.private_scene, true, "Shiori in private");
  // 採用スチル8枚（2026-12-02 オーナー t508u）: 二人の時間ごとに、その人の縦の絵を一枚だけ出して閉じる。
  // 縦の絵だけ（portrait_only）で、縦の画面で出るよう stills.js に載っていて、絵がある。
  // 凛想の濡れたタオルの絵（cg_rio_lover_wet）は同じ場面に2枚目が続くので外した（2026-12-19 オーナー・SCT01）。
  const { PORTRAIT_STILLS } = await import("../js/looks/vertical/stills.js");
  const { existsSync } = await import("node:fs");
  const { execFileSync } = await import("node:child_process");
  // quick CI は画像を sparse-checkout しないため、作業ツリーに無ければ git の索引で存在を確かめる（lover_dates.mjs と同じ）。
  const assetExists = rel => {
    if (existsSync(new URL(`../../${rel}`, import.meta.url))) return true;
    try { execFileSync("git", ["ls-files", "--error-unmatch", rel], { cwd: new URL("../../", import.meta.url), stdio: "ignore" }); return true; } catch { return false; }
  };
  const loverStills = {
    tsumugi: "cg_ch4_beach_lover_tsumugi", minto: "cg_ch4_beach_lover_minto", rio: "cg_ch4_beach_lover_rio", ageha: "cg_ch4_beach_lover_ageha",
    mashiro: "cg_ch4_beach_lover_mashiro", samechan: "cg_ch4_beach_lover_samechan", hiyori: "cg_ch4_beach_lover_hiyori", noor: "cg_ch4_beach_lover_noor",
  };
  assert.deepEqual(Object.keys(loverStills).sort(), Object.keys(CH4_BEACH_LOVER_SCENES).sort(), "one adopted still per lover");
  for (const [id, cg] of Object.entries(loverStills)) {
    const lines = dialogues[CH4_BEACH_LOVER_SCENES[id]].lines;
    const shows = lines.filter(line => line.type === "show_cg").map(line => line.cg_id);
    assert.deepEqual(shows, [cg], `${id}: the adopted still`);
    const at = lines.findIndex(line => line.cg_id === cg);
    const hide = lines.findIndex((line, index) => index > at && line.type === "hide_cg");
    assert(at > 0 && hide > at + 2, `${id}: still shown, talked over, then closed`);
    assert(lines.filter(line => line.type).every(line => line.portrait_only === true), `${id}: portrait-only stills`);
    assert(lines.filter(line => line.type === "hide_cg").length === shows.length, `${id}: every still is closed`);
    // 絵の所で明日の大会へ気持ちが向く（きゅん → 大会がんばる）
    assert(lines.slice(at, hide).some(line => line.speaker && /明日|勝っ|大会|本番/.test(line.text)), `${id}: turns to tomorrow's tournament over the still`);
    assert(PORTRAIT_STILLS.has(cg), `${cg}: shown in the vertical look`);
    assert(assetExists(`remake/img/cgs/portrait/${cg}.webp`), `${cg}: picture exists`);
  }
  assert(!PORTRAIT_STILLS.has("cg_rio_lover_wet"), "Rio's wet-towel still was removed (SCT01)");
  assert.equal(new Set(Object.values(loverStills)).size, 8, "eight different pictures");
  // ヌールは仕事服のまま（絵も台本も水着にしない）。二人の時間の衣装は誘った相手だけ水着。
  assert.equal(chapterFourBeachCostume("noor", CH4_BEACH_LOVER_SCENES.noor), undefined);
  assert(!/水着/.test(dialogues[CH4_BEACH_LOVER_SCENES.noor].lines.map(line => line.text || "").join("\n")), "Noor: no swimsuit");
  for (const id of Object.keys(loverStills).filter(id => id !== "noor")) {
    assert.deepEqual(chapterFourBeachCostume(id, CH4_BEACH_LOVER_SCENES[id]), { speaker: id, key: "swim" }, `${id}: swimsuit for two`);
  }
  const value = arriveAll(eveSave({ lovers: ["minto", "rio", "samechan"], companion: "rio", met: { noor: true } }));
  const cast = chapterFourBeachCast(value);
  assert.deepEqual(chapterFourBeachInvitees(value), ["minto", "rio", "samechan"], "lovers who are on the beach, in cast order");
  assert.deepEqual(chapterFourBeachInvitees({ ...value, lovers: ["noor", "ageha"] }, cast), ["noor"], "Ageha is not here; Noor is");
  assert.deepEqual(chapterFourBeachInvitees({ ...value, lovers: [] }, cast), [], "no lover: no invitation");
  assert.deepEqual(chapterFourBeachInvitees({ ...value, lovers: ["adam"] }, cast), [], "only lovers with a moment for two");
  // ch4.js: 恋人がいなければ「誰か誘う？」を出さずに締めへ。いれば誘うボタンと「誰も誘わずに」。ほかの人と遊ぶ札（〜と遊ぶ）は無い。
  // t503u: 4人までは全員＋「誰も誘わずに」（ページャなし）。5人以上は3人ずつ。最後は必ず「誰も誘わずに」。ページはめくるだけで finishBeach しない。
  const ch4 = readFileSync(new URL("../js/chapters/ch4.js", import.meta.url), "utf8");
  const beach = ch4.slice(ch4.indexOf("async function renderBeach("), ch4.indexOf("async function renderArrival("));
  assert.match(beach, /if \(!invitees\.length\) \{ await finishBeach\(owner, null\); return; \}/);
  assert.match(beach, /誰か誘う？/);
  const inviteFn = beach.slice(beach.indexOf("async function renderBeachInvite("), beach.indexOf("async function finishBeach("));
  assert.match(inviteFn, /renderBeachInvite\(owner, invitees, page = 0\)/);
  assert.match(inviteFn, /paged = invitees\.length >= 5/);
  assert.match(inviteFn, /const size = 3/);
  assert.match(inviteFn, /shown\.map\(id => button\(owner, `\$\{name\(id\)\}を誘う`, `beach-invite-\$\{id\}`/);
  assert.match(inviteFn, /invitees\.length === 1/);
  assert.match(inviteFn, /button\(owner, "前の人を見る", "beach-invite-prev", \(\) => renderBeachInvite\(owner, invitees, page - 1\)\)/);
  assert.match(inviteFn, /button\(owner, "ほかの人を見る", "beach-invite-more", \(\) => renderBeachInvite\(owner, invitees, page \+ 1\)\)/);
  assert.match(inviteFn, /button\(owner, "誰も誘わずに宿へ戻る", "beach-invite-none", \(\) => finishBeach\(owner, null\)\)/);
  const prevBtn = inviteFn.match(/button\(owner, "前の人を見る"[\s\S]*?\)\);/);
  const moreBtn = inviteFn.match(/button\(owner, "ほかの人を見る"[\s\S]*?\)\);/);
  assert(prevBtn && !/finishBeach/.test(prevBtn[0]), "prev does not finish the beach");
  assert(moreBtn && !/finishBeach/.test(moreBtn[0]), "more does not finish the beach");
  assert.match(inviteFn, /finishBeach\(owner, id\)/);
  const buttonCalls = [...inviteFn.matchAll(/button\(owner, "[^"]+"[^\n]*/g)].map(m => m[0]);
  assert.match(buttonCalls.at(-1), /誰も誘わずに宿へ戻る.*finishBeach\(owner, null\)/, "decline is the last button");
  // ページの並び（本編の renderBeachInvite と同じ規則）。4人以下に more/prev は出ない。
  const invitePageActions = (invitees, page = 0) => {
    const paged = invitees.length >= 5, size = 3, start = paged ? page * size : 0;
    const shown = paged ? invitees.slice(start, start + size) : invitees;
    const actions = shown.map(id => `beach-invite-${id}`);
    if (paged && page > 0) actions.push("beach-invite-prev");
    if (paged && start + size < invitees.length) actions.push("beach-invite-more");
    actions.push("beach-invite-none");
    return actions;
  };
  const four = ["minto", "rio", "samechan", "hiyori"];
  const five = [...four, "noor"];
  const eight = ["tsumugi", "minto", "rio", "ageha", "mashiro", "samechan", "hiyori", "noor"];
  assert.deepEqual(invitePageActions(four), [...four.map(id => `beach-invite-${id}`), "beach-invite-none"]);
  assert(!invitePageActions(four).includes("beach-invite-more") && !invitePageActions(four).includes("beach-invite-prev"), "<=4: no pager");
  assert.deepEqual(invitePageActions(five, 0), ["beach-invite-minto", "beach-invite-rio", "beach-invite-samechan", "beach-invite-more", "beach-invite-none"]);
  assert.deepEqual(invitePageActions(five, 1), ["beach-invite-hiyori", "beach-invite-noor", "beach-invite-prev", "beach-invite-none"]);
  assert.equal(invitePageActions(five, 0).filter(id => id.startsWith("beach-invite-") && !/none|more|prev/.test(id)).length, 3);
  assert.deepEqual(invitePageActions(eight, 0), ["beach-invite-tsumugi", "beach-invite-minto", "beach-invite-rio", "beach-invite-more", "beach-invite-none"]);
  assert.deepEqual(invitePageActions(eight, 1), ["beach-invite-ageha", "beach-invite-mashiro", "beach-invite-samechan", "beach-invite-prev", "beach-invite-more", "beach-invite-none"]);
  assert.deepEqual(invitePageActions(eight, 2), ["beach-invite-hiyori", "beach-invite-noor", "beach-invite-prev", "beach-invite-none"]);
  for (const list of [four, five, eight]) {
    for (const page of [0, 1, 2]) assert.equal(invitePageActions(list, page).at(-1), "beach-invite-none", "last button is always decline");
  }
  for (const source of [beach, readFileSync(new URL("../js/chapters/ch4-beach.js", import.meta.url), "utf8")]) {
    assert(!/と遊ぶ`|か所、遊べる|CH4_BEACH_PICKS|chapterFourBeachPickCount/.test(source), "no 'play with X' hub any more");
  }
  // 締め（2026-12-03 オーナー BCH01「恋人いないと発生しなくもしたい　そのままホテルに帰ることに」）:
  // 二人の時間を読んだら夕日の続きの締め。恋人がいない・誰も誘わなかった時は、浜に残らずそのまま宿へ戻る締め。
  assert.equal(chapterFourBeachCloseScene(null), CH4_BEACH_SCENES.closeDirect, "no lover / nobody invited: straight back to the inn");
  for (const id of Object.keys(CH4_BEACH_LOVER_SCENES)) assert.equal(chapterFourBeachCloseScene(id), CH4_BEACH_SCENES.close, `${id}: the sunset close`);
  const finish = beach.slice(beach.indexOf("async function finishBeach("));
  assert.match(finish, /readScene\(owner, chapterFourBeachCloseScene\(invited\)\)/, "finishBeach reads the close for this path");
  const trial = readFileSync(new URL("../js/chapters/ch4-beach-trial.js", import.meta.url), "utf8");
  assert.match(trial, /DB\.dialogues\[chapterFourBeachCloseScene\(picked\)\]/, "the trial reads the same close");
  const rows = readData("dialogue/ch4_beach").dialogues;
  const text = id => rows.find(row => row.dialogue_id === id).lines.map(line => line.text).join("");
  assert.match(text(CH4_BEACH_SCENES.closeDirect), /そのまま宿へ/, "the direct close goes back to the inn");
  assert(!/砂浜の色|日が傾いて/.test(text(CH4_BEACH_SCENES.closeDirect)), "the direct close does not linger on the beach");
  for (const id of [CH4_BEACH_SCENES.close, CH4_BEACH_SCENES.closeDirect]) assert.match(text(id), /前夜祭の時間だ/, `${id}: on to the eve festival`);
}

// ---- 顔ぶれ: 恋人ゼロ・同行なし → いつも来るつむぎ・ましろ（友人版）。到着を読むまでは砂浜にいない。
// なる（第二代表）は第4章の最初から同じ宿にいるので、最初から砂浜にいる（男の枠・SPC24）。
{
  const value = eveSave();
  assert.deepEqual(chapterFourBeachCast(value), ["naru"], "Only Naru, who came on the same trip, before the arrivals");
  assert.equal(chapterFourBeachDue(value), false, "The beach waits for the arrivals");
  arriveAll(value);
  assert.deepEqual(chapterFourBeachCast(value), ["tsumugi", "mashiro", "naru"]);
  assert.equal(chapterFourBeachDue(value), true);
  // 旧保存などで、なるの宿の場面を読んでいなければ、なるはいない
  delete value.flags._ch4.read.ch4_arrival_inn;
  assert.deepEqual(chapterFourBeachCast(value), ["tsumugi", "mashiro"]);
}
// ---- 男の枠だけ（ヒロインもヌールもいない旧保存）なら水着回は出さない（強制イベントなので、男だけの砂浜にしない）。
{
  const value = eveSave();
  value.flags._overseas_companion = { decided: true, companion: null, supports: [], guests: ["adam"] };
  assert(completeChapterFourScene(value, "ch4_adam_dubai"));
  assert.deepEqual(chapterFourBeachCast(value), ["naru", "adam"]);
  assert.equal(chapterFourBeachDue(value), false, "No swimsuit episode with only the men");
}
// ---- 顔ぶれ: 同行者は最初からいる。別便の恋人・♥5の友人は到着を読んだら。会ったことのあるヌールも来る。
{
  const value = eveSave({ lovers: ["minto", "rio", "samechan"], companion: "rio",
    finales: { hiyori: { day: 21, chapter: 2, route: "friend" } }, met: { noor: true } });
  assert.deepEqual(chapterFourBeachCast(value), ["rio", "noor", "naru"], "The companion, Noor and Naru are already in Dubai");
  assert.equal(chapterFourBeachDue(value), false, "Arrivals first");
  arriveAll(value);
  assert.deepEqual(chapterFourBeachCast(value), ["tsumugi", "minto", "rio", "mashiro", "samechan", "hiyori", "noor", "naru"]);
  // 好感度の数値・告白待ちの恋愛ルートだけでは来ない（出発前の顔ぶれで決まる）。
  assert(!chapterFourBeachCast(value).includes("ageha"));
}
// ---- ♥5の男の友人（SPC24）も、到着を読んだら砂浜に来る（ネタとにぎやかしの枠）。到着を読むまでは来ない。
{
  const value = eveSave({ finales: { adam: { day: 9, chapter: 1, route: "friend" }, steve: { day: 30, chapter: 3, route: "friend" },
    kuraudo: { day: 20, chapter: 2, route: "friend" } } });
  assert.deepEqual(chapterFourArrivalsDue(value).map(entry => entry.id), ["tsumugi", "mashiro", "adam", "kuraudo", "steve"]);
  for (const { scene } of chapterFourArrivalsDue(value).slice(0, 3)) assert(completeChapterFourScene(value, scene));
  assert.deepEqual(chapterFourBeachCast(value), ["tsumugi", "mashiro", "naru", "adam"], "Rei and Steve have not arrived yet");
  assert.equal(chapterFourBeachDue(value), false, "The male friends arrive before the beach");
  arriveAll(value);
  assert.deepEqual(chapterFourBeachCast(value), ["tsumugi", "mashiro", "naru", "adam", "kuraudo", "steve"]);
  assert.equal(chapterFourBeachDue(value), true);
  assert.equal(commitChapterFourBeach(value), true, "The men join the group: a lively beach, not a harem");
  assert.deepEqual(chapterFourBeachRecord(value), { cast: ["tsumugi", "mashiro", "naru", "adam", "kuraudo", "steve"], invited: null });
  // 締めくくりを済ませていない男キャラ（到着が無い）は来ない
  assert(!chapterFourBeachCast(value).includes("kumicho") && !chapterFourBeachCast(value).includes("volk"));
}
// ---- 男の枠の追加セリフ: その人とはじめ（と地の文）だけで、恋愛を示す台詞・ほかの人の名前・報酬は無い。
{
  const rows = readData("dialogue/ch4_beach").dialogues;
  const names = /つむぎ|みんと|栞|凛想|あげは|ましろ|サメちゃん|ひより|ヌール|アダム|神崎|クラウド|洞吹|スティーブ|ヴォルク/g; // 「なる」は普通の言葉に混ざるので見ない
  const self = { naru: "なる", adam: "アダム", kumicho: "神崎", kuraudo: "クラウド", ayatori: "洞吹", steve: "スティーブ", volk: "ヴォルク" };
  for (const id of [...CH4_BEACH_RIVALS, ...OVERSEAS_GUESTS]) {
    const lines = [CH4_BEACH_SCENES.join[id], CH4_BEACH_SCENES.waves[id]].flatMap(scene => rows.find(item => item.dialogue_id === scene).lines);
    assert(lines.every(line => ["", "hajime", id].includes(line.speaker)), `${id}: only they and Hajime speak`);
    const others = (lines.map(line => line.text).join("").match(names) || []).filter(name => name !== self[id]);
    assert.deepEqual(others, [], `${id}: no one else is named`);
    assert(!lines.some(line => /好き|ドキ|かわい|可愛/.test(line.text || "")), `${id}: no romance`);
  }
}
// ---- 会ったことのないヌールは来ない。
{
  const value = arriveAll(eveSave({ lovers: ["ageha"] }));
  assert.deepEqual(chapterFourBeachCast(value), ["tsumugi", "ageha", "mashiro", "naru"]);
}

// ---- 確定: その場にいた顔ぶれと、誘った恋人（一人だけ・いる恋人から・誘わなければ null）。好感度・お金・日付・前夜の記録は変えない。一度だけ。
{
  const value = arriveAll(eveSave({ lovers: ["minto", "rio", "samechan"], companion: "rio", met: { noor: true } }));
  const before = keep(value);
  for (const wrong of ["tsumugi", "noor", "ageha", ["rio", "minto"], "unknown"]) {
    assert.equal(commitChapterFourBeach(value, wrong), false, `${JSON.stringify(wrong)}: only one lover who is here`);
    assert.equal(chapterFourBeachRecord(value), null);
  }
  const declined = structuredClone(value);
  assert.equal(commitChapterFourBeach(declined, null), true, "declining is fine");
  assert.deepEqual(chapterFourBeachRecord(declined), { cast: chapterFourBeachCast(value), invited: null });
  assert.equal(commitChapterFourBeach(value, "rio"), true);
  assert.deepEqual(chapterFourBeachRecord(value), { cast: ["tsumugi", "minto", "rio", "mashiro", "samechan", "noor", "naru"], invited: "rio" });
  assert.deepEqual(keep(value), before, "The beach changes nothing else");
  assert.equal(chapterFourBeachDue(value), false, "Once");
  assert.equal(commitChapterFourBeach(value, "minto"), false, "a second lover cannot be picked");
  assert.deepEqual(chapterFourBeachRecord(JSON.parse(JSON.stringify(value))).invited, "rio", "Survives SAVE/LOAD");
  // 旧版（3か所選ぶ版）の記録も「済ませた」として読む
  const legacy = arriveAll(eveSave());
  legacy.flags._ch4_beach = { picks: ["tsumugi", "naru"] };
  assert.deepEqual(chapterFourBeachRecord(legacy), { cast: ["tsumugi", "naru"], invited: null });
  assert.equal(chapterFourBeachDue(legacy), false);
}
// ---- 出せない時: 前夜祭が始まった後・前夜の過ごし方を記録した後・大会の後・同行の選択が無い旧保存。
{
  const festival = arriveAll(eveSave());
  for (const id of ["ch4_festa", "ch4_stranger_first", "ch4_stranger_second"]) festival.flags._ch4.read[id] = true;
  assert(completeChapterFourScene(festival, "ch4_wang_reception_forced_in"));
  assert.equal(chapterFourBeachDue(festival), false, "No beach after the festival started");
  assert.equal(commitChapterFourBeach(festival), false);
  const settled = arriveAll(eveSave());
  settled.flags._ch4_evening = { kind: "rest", participants: [] };
  assert.equal(chapterFourBeachDue(settled), false);
  const after = arriveAll(eveSave());
  Object.assign(after.flags._ch4, { part: "tournament", day: CH4_DAILY_TOURNAMENT_DAY });
  assert.equal(chapterFourBeachDue(after), false);
  const free = eveSave({ eve: false });
  assert.equal(free.flags._ch4.part, "free");
  assert.equal(chapterFourBeachDue(free), false, "Not during the Dubai daily days");
}
// ---- 大会当日の朝（4-4・SPC28）: その場にいる人の一言（恋人を先に・最大4人・なるは一緒に歩くので入れない）
{
  const rows = readData("dialogue/ch4_morning").dialogues;
  assert.deepEqual([...CH4_MORNING_FILES.ch4_morning].sort(), rows.map(row => row.dialogue_id).sort(), "ch4_morning: all scenes registered");
  for (const [id, scene] of Object.entries(CH4_MORNING_SCENES.cheers)) {
    const row = rows.find(item => item.dialogue_id === scene);
    assert.deepEqual(row.lines.map(line => line.speaker), [id], `${id}: one line by themselves`);
  }
  const dialogues = Object.fromEntries(rows.map(row => [row.dialogue_id, row]));
  const value = arriveAll(eveSave({ lovers: ["minto", "rio", "samechan"], companion: "rio", met: { noor: true },
    finales: { adam: { day: 9, chapter: 1, route: "friend" } } }));
  const { cheers, more } = chapterFourMorningCheers(value);
  assert.equal(CH4_MORNING_CHEERS_MAX, 4);
  assert.deepEqual(cheers, ["minto", "rio", "samechan", "tsumugi"], "lovers first, then the others in order, up to four");
  assert.equal(more, true, "Mashiro, Noor and Adam are also there");
  assert(!cheers.includes("naru"));
  const script = chapterFourMorningScript(value, dialogues).lines.map(line => line.text);
  assert.equal(script[0], dialogues[CH4_MORNING_SCENES.open].lines[0].text);
  assert.equal(script.at(-1), dialogues[CH4_MORNING_SCENES.close].lines.at(-1).text);
  for (const id of cheers) assert(script.includes(dialogues[CH4_MORNING_SCENES.cheers[id]].lines[0].text), id);
  assert(script.includes(dialogues[CH4_MORNING_SCENES.more].lines[0].text));
  // 控室の王煙楼は、前夜祭の答え（#5225）を一言だけ返す。つないだ台本にも分岐先がある。
  const morning = chapterFourMorningScript(value, dialogues);
  const echo = morning.lines.find(line => line.type === "condition" && line.flag === "_ch4_wang_honest");
  assert(echo && morning.branches?.[echo.next_true] && morning.branches?.[echo.next_false], "The joined script carries the close scene's branches");
  assert.deepEqual(morning.branches, dialogues[CH4_MORNING_SCENES.close].branches);
  // 誰もいない（旧保存）: 一言の前置き・続きは入れない
  const alone = eveSave({ eve: false });
  const lonely = chapterFourMorningScript(alone, dialogues).lines.map(line => line.text);
  assert(!lonely.includes(dialogues[CH4_MORNING_SCENES.crowd].lines[0].text));
  assert.equal(chapterFourMorningDue(value, false), true);
  assert.equal(chapterFourMorningDue(value, true), false, "not once the tournament scene was read");
  value.flags[CH4_MORNING_FLAG] = true;
  assert.equal(chapterFourMorningDue(value, false), false, "once");
  assert.equal(classifyFlag(CH4_MORNING_FLAG), "progression");
}
// ---- 結果発表のあと（#3097 第3弾・VOL23）: 朝と同じ顔ぶれが客席から降りてくる。恋人には恋人の台本。誰もいなければ元のまま
{
  const rows = readData("dialogue/ch4_morning").dialogues;
  const dialogues = Object.fromEntries(rows.map(row => [row.dialogue_id, row]));
  const speakersOf = row => new Set([...row.lines.map(line => line.speaker)].filter(Boolean));
  for (const [id, scene] of Object.entries({ ...CH4_AFTER_SCENES.cheers })) {
    assert(dialogues[scene], `${scene}: exists`);
    assert.deepEqual([...speakersOf(dialogues[scene])].filter(who => who !== "hajime"), [id], `${scene}: only ${id} and Hajime speak`);
  }
  for (const [id, scene] of Object.entries(CH4_AFTER_SCENES.lovers)) {
    assert(dialogues[scene], `${scene}: exists`);
    assert.deepEqual([...speakersOf(dialogues[scene])].filter(who => who !== "hajime"), [id], `${scene}: only ${id} and Hajime speak`);
  }
  for (const id of ["noor", "adam", "kumicho", "kuraudo", "ayatori", "steve", "volk"]) assert(!CH4_AFTER_SCENES.lovers[id], `${id}: friend lines only`);
  const result = readData("dialogue/ch4_main").dialogues.find(row => row.dialogue_id === "ch4_result");
  const value = arriveAll(eveSave({ lovers: ["minto", "rio", "samechan"], companion: "rio", met: { noor: true },
    finales: { adam: { day: 9, chapter: 1, route: "friend" } } }));
  const script = chapterFourResultScript(result, value, dialogues);
  assert.equal(script.dialogue_id, "ch4_result");
  const texts = script.lines.map(line => line.text);
  assert.deepEqual(texts.slice(0, result.lines.length), result.lines.map(line => line.text), "the result scene itself comes first");
  const expected = [CH4_AFTER_SCENES.open, CH4_AFTER_SCENES.lovers.minto, CH4_AFTER_SCENES.lovers.rio, CH4_AFTER_SCENES.lovers.samechan,
    CH4_AFTER_SCENES.cheers.tsumugi, CH4_AFTER_SCENES.more, CH4_AFTER_SCENES.close].flatMap(id => dialogues[id].lines.map(line => line.text));
  assert.deepEqual(texts.slice(result.lines.length), expected, "same faces as the morning; lovers get their own lines");
  assert(!texts.includes(dialogues[CH4_AFTER_SCENES.cheers.minto].lines[0].text), "a lover does not also read the friend lines");
  // 誰も来ていない（旧保存）: 結果発表の台本をそのまま読む
  const alone = eveSave({ eve: false });
  assert.equal(chapterFourResultScript(result, alone, dialogues), result);
  // 結果発表を読む入口（ch4.js の readScene）が、この台本を使う
  const ch4 = readFileSync(new URL("../js/chapters/ch4.js", import.meta.url), "utf8");
  assert.match(ch4, /id === "ch4_result" \? chapterFourResultScript\(source, state, DB\.dialogues\)/);
}
// ---- 決勝中と祝福の2枚で目に光が戻る（#5697）: 決勝の一拍はつむぎがいる時だけ。結果の後は枠から外れても必ず降りてくる
{
  const dialogues = Object.fromEntries(readData("dialogue/ch4_morning").dialogues.map(row => [row.dialogue_id, row]));
  const final = readData("dialogue/ch4_main").dialogues.find(row => row.dialogue_id === "ch4_final");
  const result = readData("dialogue/ch4_main").dialogues.find(row => row.dialogue_id === "ch4_result");
  const glance = dialogues[CH4_TSUMUGI_GLANCE.id];
  assert(CH4_MORNING_FILES.ch4_morning.includes(CH4_TSUMUGI_GLANCE.id), "the glance is loaded with the morning scenes");
  assert(glance.lines.length && glance.lines.every(line => !line.speaker), "Hajime only sees it from the stage: narration");
  const { PORTRAIT_STILLS } = await import("../js/looks/vertical/stills.js");
  function checkStill(lines, id, text) {
    assert(PORTRAIT_STILLS.has(id), id);
    const start = lines.findIndex(line => line.type === "show_cg");
    assert.deepEqual(lines[start], { type: "show_cg", cg_id: id, portrait_only: true });
    assert.equal(lines[start + 1].text, text);
    const end = lines.findIndex(line => line.type === "hide_cg");
    assert(end > start + 1 && lines[end].portrait_only);
    assert.deepEqual(lines.filter(line => line.type).map(line => line.type), ["show_cg", "hide_cg"]);
  }
  checkStill(glance.lines, "cg_ch4_tsumugi_watch", "白い紙を胸に抱いて、つむぎはこっちを見ている。");
  const at = final.lines.findIndex(line => line.text === CH4_TSUMUGI_GLANCE.after);
  assert(at > 0, "the place to insert is still in ch4_final");
  // 同行者でも別便でも、つむぎは会場にいる（いつも来る）
  for (const companion of [null, "tsumugi"]) {
    const value = arriveAll(eveSave({ lovers: companion ? ["tsumugi"] : [], companion }));
    assert.equal(chapterFourTsumugiPresent(value), true, `present (${companion || "support"})`);
    const texts = chapterFourFinalTsumugi(final, value, dialogues).lines.map(line => line.text);
    assert.deepEqual(texts, [...final.lines.slice(0, at + 1), ...glance.lines, ...final.lines.slice(at + 1)].map(line => line.text));
  }
  // 到着を読んでいない旧保存・誰もいない保存では、元の決勝のまま
  const alone = eveSave({ eve: false });
  assert.equal(chapterFourTsumugiPresent(alone), false);
  assert.equal(chapterFourFinalTsumugi(final, alone, dialogues), final);
  // 実際の決勝（制作の評価で差し替えた台本）にも差し込む
  const ch4 = readFileSync(new URL("../js/chapters/ch4.js", import.meta.url), "utf8");
  assert.match(ch4, /id === "ch4_final" \? chapterFourFinalTsumugi\(craft \? chapterFourFinalDialogue\(source, state, craft\) : source, state, DB\.dialogues\)/);
  // 恋人が4人いて一言の枠から外れても、つむぎは最後に降りてくる（朝の一言は枠のまま）
  const crowded = arriveAll(eveSave({ lovers: ["minto", "rio", "samechan", "hiyori"], companion: "rio" }));
  const { cheers, present } = chapterFourMorningCheers(crowded);
  assert.deepEqual(cheers, ["minto", "rio", "samechan", "hiyori"]);
  assert(present.includes("tsumugi") && !cheers.includes("tsumugi"));
  const texts = chapterFourResultScript(result, crowded, dialogues).lines.slice(result.lines.length).map(line => line.text);
  const expected = [CH4_AFTER_SCENES.open, ...cheers.map(id => CH4_AFTER_SCENES.lovers[id]), CH4_AFTER_SCENES.cheers.tsumugi,
    ...(present.length > cheers.length + 1 ? [CH4_AFTER_SCENES.more] : []), CH4_AFTER_SCENES.close]
    .flatMap(id => dialogues[id].lines.map(line => line.text));
  assert.deepEqual(texts, expected, "Tsumugi comes down last, past the four");
  // 友人と恋人で中身を変えない（恋人は最後に袖をつまむだけ）。描いた絵は出さない
  const friend = dialogues[CH4_AFTER_SCENES.cheers.tsumugi].lines, lover = dialogues[CH4_AFTER_SCENES.lovers.tsumugi].lines;
  assert.deepEqual(lover.slice(0, friend.length), friend);
  assert.equal(lover.length, friend.length + 1);
  for (const lines of [friend, lover]) {
    const all = lines.map(line => line.text).join("\n");
    assert.match(all, /一枚も、描いてません/);
    assert.match(all, /消えたのに、なくなってない/);
    checkStill(lines, "cg_ch4_tsumugi_congrats", "……はじめさん。あの……おめでとう、ございます");
    assert.match(all, /笑ったつむぎの瞳に、光が宿っていた。/);
    assert.doesNotMatch(all, /赤い光/);
    assert.doesNotMatch(all, /描けました|描かれていた/);
  }
}
// ---- 「みんな来ちゃった」（4-2・SPC28）: 日本から来た恋人が2人以上の時、砂浜の前に一度。内心のあと、読める時はノックが重なる
{
  const rows = readData("dialogue/ch4_lovers").dialogues;
  assert.deepEqual([...CH4_LOVERS_FILES.ch4_lovers].sort(), rows.map(row => row.dialogue_id).sort(), "ch4_lovers: all scenes registered");
  const dialogues = Object.fromEntries(rows.map(row => [row.dialogue_id, row]));
  // 誘い・反応は本人だけが話し、ほかの人の名前を出さない（相手が誰でも通じる）
  for (const id of OVERSEAS_HEROINES) {
    for (const scene of [CH4_LOVERS_SCENES.invite[id], CH4_LOVERS_SCENES.look[id]]) {
      const lines = dialogues[scene].lines;
      assert.deepEqual([...new Set(lines.map(line => line.speaker))], [id], scene);
      const others = Object.entries(CH4_LOVERS_CALL).filter(([other]) => other !== id).map(([, name]) => name.replace(/さん$|ちゃん$/, ""));
      for (const name of others) assert(!lines.some(line => line.text.includes(name)), `${scene}: no ${name}`);
    }
  }
  assert(PETIT_KEYS.includes(CH4_LOVERS_PETIT), "the Dubai schedule clash is a petit shuraba");
  assert.equal(classifyFlag(petitSeenFlag(CH4_LOVERS_PETIT)), "progression");
  assert.equal(classifyFlag(CH4_LOVERS_FLAG), "progression");
  // 最後の修羅場（第5章の打ち上げ・スタッフロール後）で一行返る
  for (const [file, scene] of [["ch5_party", "ch5_party_shuraba_open"], ["relationship_conflicts", "shuraba_open"]]) {
    const row = readData(`dialogue/${file}`).dialogues.find(item => item.dialogue_id === scene);
    assert(row.lines.some(line => line.flag === "_petit_seen_dubai" && line.next_true === "petit_recall_dubai"), `${scene}: recall condition`);
    assert(row.branches.petit_recall_dubai?.length, `${scene}: recall line`);
  }

  // 同行者（凛想）と別便の恋人2人。到着を読み終えるまでは出さない（砂浜と同じ時）
  const value = eveSave({ lovers: ["minto", "rio", "samechan"], companion: "rio" });
  assert.equal(chapterFourLoversDue(value), false, "not before the arrivals");
  arriveAll(value);
  assert.deepEqual(chapterFourLoversHere(value), ["minto", "rio", "samechan"]);
  assert.equal(chapterFourLoversDue(value), true);
  const before = keep(value);
  const { script, pair } = chapterFourLoversScript(value, dialogues);
  assert.deepEqual(keep(value), before, "building the script changes nothing");
  assert.deepEqual(pair, ["minto", "rio"], "the first two of those who came both got a yes for six");
  // 私的な場面の引き継ぎ: みんとの誘い・反応（metadata.private_scene）が合成先でも私用になる（名前欄が「栞」になる）
  assert.deepEqual(script.metadata, { private_scene: true }, "minto's private scenes carry into the combined script");
  const texts = script.lines.map(line => line.text);
  assert(texts.includes("（栞さん、凛想さん、サメちゃん……みんな、来てくれた）"), "counts everyone who came");
  assert(texts.includes(dialogues[CH4_LOVERS_SCENES.many].lines[0].text));
  assert(!texts.includes(dialogues[CH4_LOVERS_SCENES.two].lines[0].text));
  for (const id of pair) assert(texts.includes(dialogues[CH4_LOVERS_SCENES.invite[id]].lines[0].text), id);
  assert(!texts.includes(dialogues[CH4_LOVERS_SCENES.invite.samechan].lines[0].text), "only two invitations clash");
  assert(!texts.some(text => /ノック/.test(text)), "no double knock (2026-11-15 owner)");
  for (const id of pair) assert.match(dialogues[CH4_LOVERS_SCENES.invite[id]].lines.map(line => line.text).join(""), /六時/, `${id}: the same six o'clock`);
  assert.equal(texts.at(-1), dialogues[CH4_LOVERS_SCENES.clashClose].lines.at(-1).text);
  // 前のプチ修羅場から日が浅ければ、内心だけ（約束の重なりは無し）
  const recent = structuredClone(value);
  recent.flags[PETIT_LAST_FLAG] = 999999;
  const quiet = chapterFourLoversScript(recent, dialogues);
  assert.equal(quiet.pair, null);
  assert.equal(quiet.script.metadata, undefined, "no clash lines: no private scene to inherit");
  assert.equal(quiet.script.lines.at(-1).text, dialogues[CH4_LOVERS_SCENES.close].lines.at(-1).text);
  // 2人なら「二人とも」の一行
  const twoLovers = arriveAll(eveSave({ lovers: ["tsumugi", "hiyori"], companion: "hiyori" }));
  assert.deepEqual(chapterFourLoversHere(twoLovers), ["tsumugi", "hiyori"]);
  assert(chapterFourLoversScript(twoLovers, dialogues).script.lines.some(line => line.text === dialogues[CH4_LOVERS_SCENES.two].lines[0].text));
  assert.equal(chapterFourLoversScript(twoLovers, dialogues).script.metadata, undefined, "no minto in the clash: no private scene");
  // 恋人が1人・ヌールは「来た」人に数えない・一度きり・砂浜の後は出さない
  const one = arriveAll(eveSave({ lovers: ["tsumugi"], companion: "tsumugi" }));
  assert.equal(chapterFourLoversDue(one), false, "one lover: nothing to juggle");
  const withNoor = arriveAll(eveSave({ lovers: ["tsumugi", "noor"], companion: "tsumugi", met: { noor: true } }));
  assert.deepEqual(chapterFourLoversHere(withNoor), ["tsumugi"], "Noor lives in Dubai; she did not come");
  assert.equal(chapterFourLoversDue(withNoor), false);
  const done = structuredClone(value);
  done.flags[CH4_LOVERS_FLAG] = true;
  assert.equal(chapterFourLoversDue(done), false, "once");
  const beached = structuredClone(value);
  assert(commitChapterFourBeach(beached));
  assert.equal(chapterFourLoversDue(beached), false, "not after the beach");
  assert.equal(chapterFourLoversDue(eveSave({ lovers: ["minto", "rio"], companion: "rio", eve: false })), false, "not during the daily days");
}
// ---- 試写（Issue #4481・?trial=beach）: 入口は main.js だけ。本編と同じ関数で台本・衣装・誘える人を決め、セーブ・確定はしない。
{
  const source = name => readFileSync(new URL(`../js/${name}`, import.meta.url), "utf8");
  const trial = source("chapters/ch4-beach-trial.js") + source("chapters/ch4-beach-trial-cast.js"), main = source("main.js");
  assert.match(main, /const trialMode = new URLSearchParams\(location\.search\)\.get\("trial"\)/, "trial mode comes from the query");
  assert.match(main, /(?:get\("trial"\)|trialMode) === "beach"[\s\S]{0,200}import\("\.\/chapters\/ch4-beach-trial\.js"\)/, "opened only by ?trial=beach");
  for (const file of ["chapters/ch4-beach.js", "chapters/ch4.js"]) assert(!source(file).includes("ch4-beach-trial"), `${file} does not use the trial`);
  assert(!/\bsave\(|saveToSlot|autoSaveResult|commitChapterFourBeach|localStorage/.test(trial), "the trial never saves or commits the beach");
  for (const fn of ["chapterFourBeachScript(present, DB.dialogues)", "chapterFourBeachGroupCostume(present)", "chapterFourBeachInvitees(state, present)",
    "chapterFourBeachLoverScene(state, picked)", "chapterFourBeachCostume(picked, scene)"]) assert(trial.includes(fn), `same as the real beach: ${fn}`);
  assert(!/と遊ぶ/.test(trial), "no 'play with X' hub in the trial either");
  assert.match(trial, /誰か誘う？/);
  assert.match(trial, /誰も誘わずに宿へ戻る/);
  // 試写の招待も本編と同じページャ（4人まで全員、5人以上は3人ずつ。ページはめくるだけで選んだことにしない）
  assert.match(trial, /paged = invitees\.length >= 5/);
  assert.match(trial, /const size = 3/);
  assert.match(trial, /ほかの人を見る/);
  assert.match(trial, /前の人を見る/);
  assert.match(trial, /test\("invite-more"\)/);
  assert.match(trial, /test\("invite-prev"\)/);
  assert(trial.includes("invite(invitees, page - 1)") && trial.includes("invite(invitees, page + 1)"), "pager re-renders, does not pick");
  const { beachTrialState, CH4_BEACH_TRIAL_CAST, CH4_BEACH_TRIAL_LOVERS, CH4_BEACH_TRIAL_PRESETS } = await import("../js/chapters/ch4-beach-trial-cast.js");
  assert.deepEqual(CH4_BEACH_TRIAL_CAST, CH4_BEACH_PEOPLE);
  assert.deepEqual([...CH4_BEACH_TRIAL_LOVERS].sort(), Object.keys(CH4_BEACH_LOVER_SCENES).sort());
  // 組み合わせ: 一人だけ・少なめ・全員・恋人0／1／2人以上
  const presets = Object.fromEntries(CH4_BEACH_TRIAL_PRESETS.map(preset => [preset.id, preset]));
  assert.deepEqual(presets.one.present, ["tsumugi"]);
  assert.deepEqual(presets.all.present, [...CH4_BEACH_PEOPLE]);
  const invitable = preset => chapterFourBeachInvitees(beachTrialState({ lovers: preset.lovers }), CH4_BEACH_PEOPLE.filter(id => preset.present.includes(id)));
  assert.equal(invitable(presets.few).length, 0);
  assert.deepEqual(invitable(presets.lover1), ["rio"]);
  assert(invitable(presets.lovers).length >= 2);
  assert.equal(invitable(presets.allLovers).length, CH4_BEACH_TRIAL_LOVERS.length);
  // 来ていない恋人は誘えない
  assert.deepEqual(chapterFourBeachInvitees(beachTrialState({ lovers: ["rio", "ageha"] }), ["tsumugi", "rio"]), ["rio"]);
  const value = beachTrialState({ lovers: ["minto"], swimKnown: true });
  assert.deepEqual(value.lovers, ["minto"]);
  assert.equal(value.flags._samechan_swimming_known, true);
  assert.equal(value.flags._ch4_beach, undefined, "no beach record in the throwaway state");
}
console.log("PASS ch4 beach: cast is who is actually there; one group scene adds only the lines of who came (all 2^15 casts); after the break-up one present lover can be invited (or none); once, without rewards, before the festival only");
