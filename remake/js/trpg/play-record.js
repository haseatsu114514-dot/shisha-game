import { rerollChange } from "./feedback.js";
import { chapterDay } from "../core/chapter-clock.js";
import { displayName, GMPC_TITLE, isTrpgReading, trpgLineKind, trpgRoleName } from "./presentation.js";
import { PLAYER_SEAT, sheetsOf } from "./session.js";

// Keep existing records when the shelf is full. These limits count JSON code units,
// so the same saves can be kept in the auto slot, manual slot, and NG+ carry package.
export const TRPG_RECORDS_PER_STORY = 6;
export const TRPG_RECORD_ARCHIVE_LIMIT = 180_000;
const RECORD_LIMIT = 12_000;

const strings = value => Array.isArray(value) && value.every(item => typeof item === "string");
export function savedTrpgRecords(memory) {
  if (!Array.isArray(memory?.records)) return [];
  return memory.records.filter(record => Number.isSafeInteger(record?.play) && record.play > 0
    && Number.isInteger(record.chapter) && Number.isInteger(record.day)
    && typeof record.title === "string" && typeof record.ending === "string" && typeof record.endingLine === "string"
    && strings(record.participants) && strings(record.choices) && strings(record.rolls)
    && Array.isArray(record.lines) && record.lines.every(line => strings(line) && line.length === 2));
}

/** Snapshot the result and the authored blocks that the ending callback has just finished. */
export function buildTrpgPlayRecord(table, result, memory, state, play, characters = [], outcome = null) {
  const name = id => displayName(characters, id);
  const sheets = { ...sheetsOf(table) };
  const companions = [];
  for (const [seat, optionId] of Object.entries(result.companions || {})) {
    const player = table.cast.find(c => (c.seat || c.id) === seat && c.part !== "GM")?.id;
    const option = table.companionBuilds?.[seat]?.[player]?.find(o => o.id === optionId);
    if (option) {
      sheets[seat] = option;
      companions.push(option);
    }
  }
  if (result.pc) sheets[table.builder?.seat || PLAYER_SEAT] = result.pc;
  const text = value => String(value ?? "")
    .replace(/\{pc:([a-z]+)\}/g, (_, seat) => sheets[seat]?.name || "")
    .replace(/\{pc\}/g, sheets[PLAYER_SEAT]?.name || "")
    .replace(/\{pcTitle\}/g, sheets[PLAYER_SEAT]?.title || "")
    .replace(/\{gm\}/g, name(memory.gm));

  const ending = table.endings[result.ending];
  const scripts = new Map(table.dialogues.map(block => [block.dialogue_id, block.lines]));
  const dialogueLines = (...blocks) => blocks
    .flatMap(block => typeof block === "string" ? scripts.get(block) || [] : block || [])
    .map(frame => {
      const speaker = frame.speaker === "samechan" && frame.voice === "korochan" ? "コロちゃん" : name(frame.speaker);
      const role = text(frame.role).replace(/^(?:GM|PL|コロちゃん)／卓の会話$/, "");
      const who = trpgLineKind(frame, memory.gm) === "npc" ? trpgRoleName(role) : "";
      if (who && !isTrpgReading(who)) return [who + " · " + GMPC_TITLE + " " + name(frame.speaker), text(frame.text)];
      return [[speaker, role].filter(Boolean).join(" · "), text(frame.text)];
    });
  const lines = dialogueLines(...companions.map(option => option.aside), ending.dialogue,
    table.debrief?.[result.variant], table.epilogue, ...companions.map(option => option.after));
  const choices = [], stages = [];
  function addChoice(label, choice) {
    if (choice) choices.push(label + "：" + text(choice));
  }

  const grade = { success: "うまくいった", mixed: "ひと手間かかる", trouble: "思わぬ出来事" };
  function rollNote(roll, title, approach) {
    return [title, text(approach), roll.dice.join(" ＋ ") + " ＋ 補正" + roll.bonus + " ＝ " + roll.total,
      grade[roll.grade], roll.rerolled && ("振り直し " + rerollChange(roll)).trim(), roll.helper && name(roll.helper) + "の助力"].filter(Boolean).join(" · ");
  }
  const checks = [...(result.checks || [])];
  if (result.search) checks.splice(1, 0, { ...result.search, kind: "search" });
  const rolls = checks.map(check => {
    const rule = table.checks[check.kind];
    const approach = rule?.approaches?.find(option => option.id === check.approach)?.label;
    const action = check.setupBonus ? approach + "（段取り＋" + check.setupBonus + "）" : approach;
    return rollNote(check, check.kind === "search" ? "じっくり調べる" : rule?.title, action);
  });

  // A scene stores an index range into choices and, when present, one settled roll.
  // Within investigation the record does not say when a closer look happened.
  function addStage(title, kind, addChoices = () => {}) {
    const first = choices.length;
    addChoices();
    const roll = checks.findIndex(check => check.kind === kind);
    if (choices.length > first || roll !== -1) stages.push([title, first, choices.length, roll]);
  }
  addStage("聞き込み", "listen");
  addStage("質問", null, () => {
    for (const id of result.asked || []) addChoice("質問", table.interview?.topics?.find(topic => topic.id === id)?.label);
  });
  addStage("調査", "search", () => {
    for (const id of result.clues || []) addChoice("調べた場所", table.spots.find(spot => spot.id === id)?.label);
  });
  // 幕間は結末と分け、その夜の配役で実際に通った枝だけを文章で残す。
  const interlude = result.interlude && table.interludes?.find(scene => scene.id === result.interlude.id);
  if (interlude) addStage("幕間・" + text(interlude.title), null, () => {
    const addDialogue = id => {
      for (const [speaker, line] of dialogueLines(id)) choices.push(speaker + "：" + line);
    };
    addDialogue(interlude.intro);
    const choice = interlude.options.find(option => option.id === result.interlude.choice);
    if (choice) {
      addChoice("選択", choice.label);
      addDialogue(choice.dialogue);
    }
  });
  addStage("見立て", null, () => {
    addChoice("見立て", table.hypotheses.find(hypothesis => hypothesis.id === result.hypothesis)?.label);
  });
  const flow = table.flow || { prepare: ["aroma", "seat"], serve: ["approach"] };
  for (const kind of ["twist", "prepare", "serve"]) {
    addStage(table.presentation.phases?.[kind]?.title || table.checks[kind]?.title, kind, () => {
      for (const field of flow[kind] || []) {
        const id = result.plan?.[field];
        addChoice(table.presentation.fields?.[field] || field, table.options[field]?.find(option => option.id === id)?.label);
      }
    });
  }

  return {
    play, chapter: memory.chapter, day: chapterDay(state), title: table.title, ending: outcome ? outcome.label + " · " + memory.endingTitle : memory.endingTitle,
    endingLine: outcome?.line || ending.line || "", participants: memory.participants.map(name), choices, rolls, lines, stages,
  };
}

function stagedScenes(record) {
  if (!Array.isArray(record.stages)) return null;
  const scenes = [];
  let nextChoice = 0, nextRoll = 0;
  for (const stage of record.stages) {
    if (!Array.isArray(stage) || stage.length !== 4) return null;
    const [title, first, last, roll] = stage;
    if (typeof title !== "string" || !title || first !== nextChoice || !Number.isInteger(last)
      || last < first || last > record.choices.length || (first === last && roll === -1)
      || (roll !== -1 && (roll !== nextRoll || roll >= record.rolls.length))) return null;
    scenes.push({ title, choices: record.choices.slice(first, last), rolls: roll === -1 ? [] : [record.rolls[roll]] });
    nextChoice = last;
    if (roll !== -1) nextRoll++;
  }
  return nextChoice === record.choices.length && nextRoll === record.rolls.length ? scenes : null;
}

/** Older records have the saved text but not its scene grouping. Never infer order from today's script. */
export function trpgReplayScenes(record) {
  const ordered = stagedScenes(record);
  const scenes = ordered || [
    { title: "選んだこと", choices: record.choices, rolls: [] },
    { title: "判定結果", choices: [], rolls: record.rolls },
  ].filter(scene => scene.choices.length || scene.rolls.length);
  return { grouped: !ordered, scenes: [...scenes, { title: "結末・後日談", ending: true }] };
}

/**
 * 「保存する」を選んだ時だけ、今終えた卓を本棚に追加する。進行セーブは別に確定済み。
 * 同じ回・古い画面からの押し直しでは何もしない。書き込めなければ本棚だけ戻す。
 */
export function saveTrpgReplay(state, scenarioId, record, save) {
  const cleared = state?.trpg?.cleared;
  const entry = cleared?.[scenarioId];
  if (!entry || !record || entry.plays !== record.play
    || entry.records?.some?.(r => r?.play === record.play)) return "stale";
  const prior = entry.records;
  const next = appendTrpgPlayRecord(cleared, scenarioId, record);
  if (next === prior) return "full";
  entry.records = next;
  try { if (save() !== false) return "saved"; } catch { /* 進行セーブを巻き戻さない */ }
  if (prior === undefined) delete entry.records; else entry.records = prior;
  return "failed";
}

export function appendTrpgPlayRecord(cleared, scenarioId, record) {
  const prior = cleared[scenarioId]?.records;
  if (prior !== undefined && !Array.isArray(prior)) return prior;
  const records = prior || [];
  const size = JSON.stringify(record).length;
  if (records.length >= TRPG_RECORDS_PER_STORY || size > RECORD_LIMIT
    || records.some(previous => previous?.play === record.play)) return prior;

  const archiveSize = Object.values(cleared).reduce((total, memory) =>
    total + (Array.isArray(memory?.records) ? JSON.stringify(memory.records).length : 0), 0);
  if (archiveSize + size + 2 > TRPG_RECORD_ARCHIVE_LIMIT) return prior;
  return [...records, record];
}
