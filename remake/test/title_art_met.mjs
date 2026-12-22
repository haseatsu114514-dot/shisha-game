// タイトルに出す個人絵と最新セーブの面識判定（#1243）。ロード漫画と共有する補助記録も確認。
import assert from "node:assert/strict";
import fs from "node:fs";
const storage = new Map();
globalThis.localStorage = { getItem: k => storage.get(k) ?? null, setItem: (k, v) => storage.set(k, String(v)), removeItem: k => storage.delete(k) };
const { TITLE_ART_CHARACTERS, TITLE_KEY_VISUALS, hasMetCharacter, titleArtDisplayCharacters, titleArtFile } = await import("../js/core/title-art-unlock.js");
const { newState, peekLatestSave, SAVE_KEY } = await import("../js/core/state.js");

const manifest = JSON.parse(fs.readFileSync(new URL("../data/manifest.json", import.meta.url), "utf8"));
const ROSTER = ["ageha", "hiyori", "samechan", "mashiro", "minto", "rio", "tsumugi", "sumi", "naru", "adam"];
const sv = (extra = {}) => ({ day: 3, met: {}, flags: {}, contacts: [], story: {}, ...extra });
const sorted = a => [...a].sort();
const ids = titleArtDisplayCharacters;
let count = 0;
function check(label, run) { storage.clear(); run(); count++; console.log(`[title art met] PASS ${label}`); }

check("no save -> one distinct portrait per character", () => {
  assert.deepEqual(TITLE_ART_CHARACTERS, ROSTER);
  assert.deepEqual(ids(null), ROSTER);
  const files = ROSTER.map(titleArtFile);
  assert.equal(new Set(files).size, ROSTER.length);
  assert(files.every(file => /^title_art_(?!scene_).+\.webp$/.test(file)));
  assert.equal(titleArtFile("tsumugi"), "title_art_tsumugi_06_window_drawing.webp");
  assert.equal(titleArtFile("ageha"), "title_art_solo_ageha_purikura.webp");
  assert.equal(titleArtFile("minto"), "title_art_solo_minto_cheki.webp");
  assert.equal(titleArtFile("rio"), "title_art_rio_06_rainy_neon.webp");
  assert.equal(titleArtFile("adam"), "title_art_adam_01_sunset_proclamation.webp");
});
check("each character unlocks independently through meeting or named introduction", () => {
  for (const id of ROSTER) {
    assert.deepEqual(ids(sv({ met: { [id]: true } })), [id]);
    assert.deepEqual(ids(sv({ flags: { ["_intro_" + id]: true } })), [id]);
    assert.deepEqual(ids(sv({ met: { [id]: false }, flags: { ["_intro_" + id + "_unknown"]: true } })), []);
  }
});
check("unknown ageha and oneesan do not unlock ageha or minto", () => {
  const s = sv({ contacts: ["sumi"], met: { kumicho: true, oneesan: true }, flags: { _intro_ageha_unknown: true, _intro_oneesan: true } });
  assert.deepEqual(ids(s), ["sumi"]);
  s.met.minto = true;
  assert.deepEqual(ids(s), ["minto", "sumi"]);
  s.flags._intro_ageha = true;
  assert.deepEqual(ids(s), ["ageha", "minto", "sumi"]);
});
check("intro-only records do not change the shared meeting check for other features", () => {
  const save = sv({ flags: { _intro_minto: true } });
  assert.deepEqual(ids(save), ["minto"]);
  assert.equal(hasMetCharacter(save, "minto"), false);
});
check("multiple met matches the set (non-roster and false are ignored)", () =>
  assert.deepEqual(sorted(ids(sv({ met: { rio: true, ageha: true, kumicho: true, mashiro: false } }))), ["ageha", "rio"]));
check("auxiliary signals unlock", () => {
  assert.deepEqual(ids(sv({ flags: { _hiyori_meeting_done: true } })), ["hiyori"]);
  assert.deepEqual(ids(sv({ contacts: ["samechan"] })), ["samechan"]);
  assert.deepEqual(ids(sv({ flags: { _samechan_nickname_known: true } })), ["samechan"]);
  assert.deepEqual(ids(sv({ flags: { _lime_contact_samechan: true } })), ["samechan"]);
  assert.deepEqual(ids(sv({ story: { tsumugi: 1 } })), ["tsumugi"]);
  assert.deepEqual(ids(sv({ contacts: ["sumi"] })), ["sumi"], "上司は開始時から知っている相手");
  assert.deepEqual(ids(sv({ contacts: ["tsumugi", "minto"] })), [], "補助シグナルは前例のあるキャラだけ");
  const s = sv({ flags: { _hiyori_meeting_done: true }, contacts: ["samechan", "sumi"], story: { tsumugi: 1 } });
  assert.deepEqual(ids(s), ["hiyori", "samechan", "tsumugi", "sumi"]);
  s.met = { maki: true, sai: true, kuraudo: true, meguru: true };
  assert.deepEqual(ids(s), ["hiyori", "samechan", "tsumugi", "sumi"]);
});
check("no eligible portraits -> fallback", () => {
  assert.deepEqual(ids(sv()), []);
  const s = sv({ met: { kumicho: true } });
  assert.deepEqual(ids(s), []);
  localStorage.setItem(SAVE_KEY, JSON.stringify(s));
  assert.deepEqual(ids(peekLatestSave()), []);
});
check("fresh save -> both characters known at the start", () => {
  assert.deepEqual(ids(newState()), ["tsumugi", "sumi"]);
});
check("key visual table matches the roster and the real manifest", () => {
  assert.deepEqual(sorted(Object.keys(TITLE_KEY_VISUALS)), sorted(ROSTER));
  const byFile = new Map(manifest.titleArts.map(a => [a.file, a.character]));
  for (const [id, file] of Object.entries(TITLE_KEY_VISUALS)) {
    if (file === null) continue;
    assert.equal(byFile.get(file), id, `${id} の採用ファイルが manifest の同キャラ素材を指している`);
  }
  assert.deepEqual(sorted(Object.entries(TITLE_KEY_VISUALS).filter(([, f]) => f === null).map(([id]) => id)), [], "全員に専用キービジュアルが割り当て済み");
});
check("latest save selection", () => {
  const slot = "suien_remake_slot1";
  localStorage.setItem(SAVE_KEY, JSON.stringify(sv({ savedAt: 100, met: { minto: true } })));
  localStorage.setItem(slot, JSON.stringify(sv({ savedAt: 200, met: { rio: true } })));
  localStorage.setItem("suien_remake_slot2", JSON.stringify(sv({ savedAt: 300, met: { ageha: true } })));
  assert.deepEqual(ids(peekLatestSave()), ["rio"], "手動枠が新しい");
  localStorage.setItem(slot, JSON.stringify(sv({ savedAt: 50, met: { rio: true } })));
  assert.deepEqual(peekLatestSave().met, { minto: true }, "オートが新しい");
  localStorage.setItem(slot, JSON.stringify(sv({ met: { rio: true } })));
  assert.deepEqual(peekLatestSave().met, { minto: true }, "欠落はオート優先");
});
check("pure: input save is not mutated", () => {
  const s = sv({ met: { minto: true }, contacts: ["samechan", "sumi"], story: { tsumugi: 2 } });
  const before = JSON.stringify(s); ids(s);
  assert.equal(JSON.stringify(s), before);
});
console.log(`[title art met] ${count} checks passed`);
