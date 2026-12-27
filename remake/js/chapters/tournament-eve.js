// 恋人と過ごす時間や前夜の回想には触れず、最後に自分で決めた過ごし方だけを記録する。
import { readDialogues } from "../core/chapter-data.js";
import { DB } from "../core/data.js";
import { state, save } from "../core/state.js";
import { maxStamina, addStamina } from "../core/stats.js";
import { play } from "../vn/engine.js";

const choices = ["review", "talk", "sleep"];

async function readNight(id, required) {
  const owner = state;
  if (!DB.dialogues[id]) {
    const dialogues = await readDialogues("tournament_eve", required);
    if (state !== owner) return null;
    Object.assign(DB.dialogues, dialogues);
  }
  const result = await play(id);
  return state === owner && !result?.cancelled ? result : null;
}

export async function runTournamentEve() {
  const { chapter, flags, day } = state;
  if (flags._tournament_eve?.chapter === chapter) return true;
  const prefix = `ch${chapter}_night_`;
  const id = prefix + "plan";
  const result = await readNight(id, [id, ...choices.map(choice => prefix + choice)]);
  const choice = choices.find(key => result?.visited.includes(prefix + key));
  if (!choice) return false;
  flags._tournament_eve = { chapter, choice };
  if (choice === "sleep") {
    addStamina(maxStamina());
    flags._eve_slept = day;
  }
  save();
  return true;
}

export async function recallTournamentEve() {
  const record = state.flags._tournament_eve;
  if (record?.chapter !== state.chapter || record.choice !== "talk" || record.recalled) return true;
  const id = `ch${state.chapter}_night_echo`;
  if (!await readNight(id, [id])) return false;
  record.recalled = true;
  save();
  return true;
}
