// タイトルに出す場面と最新セーブの面識判定（#1243）。ロード漫画と共有する補助記録も確認。
import assert from "node:assert/strict";
import fs from "node:fs";
const storage = new Map();
globalThis.localStorage = { getItem: k => storage.get(k) ?? null, setItem: (k, v) => storage.set(k, String(v)), removeItem: k => storage.delete(k) };
const { TITLE_ART_CHARACTERS, TITLE_KEY_VISUALS, hasMetCharacter, titleArtScenes } = await import("../js/core/title-art-unlock.js");
const { peekLatestSave, SAVE_KEY } = await import("../js/core/state.js");

const ROSTER = ["ageha", "hiyori", "samechan", "mashiro", "minto", "rio", "tsumugi", "sumi", "naru", "adam"];
const sv = (extra = {}) => ({ day: 3, met: {}, flags: {}, contacts: [], story: {}, ...extra });
const sorted = a => [...a].sort();
const metRoster = save => TITLE_ART_CHARACTERS.filter(id => hasMetCharacter(save, id));
const ids = save => titleArtScenes(save).map(scene => scene.id);
let count = 0;
function check(label, run) { storage.clear(); run(); count++; console.log(`[title art met] PASS ${label}`); }

check("roster is the affinity cast (10)", () => assert.deepEqual(TITLE_ART_CHARACTERS, ROSTER));
check("no save -> every scene, including every member of the cast", () => {
  const scenes = titleArtScenes(null);
  assert.equal(new Set(ids(null)).size, 7);
  assert.deepEqual(new Set(scenes.flatMap(scene => scene.cast)), new Set([...ROSTER, "hajime", "noor"]));
  for (const { cast } of scenes) assert(new Set(cast).size >= 2);
});
check("each scene requires everyone except the protagonist", () => {
  for (const { id, cast } of titleArtScenes(null)) {
    const met = Object.fromEntries(cast.filter(c => c !== "hajime").map(c => [c, true]));
    assert(ids(sv({ met })).includes(id), id);
    for (const missing of Object.keys(met)) {
      if (id === "opening") continue; // 開店前だけは記録のない旧セーブにも出す。
      assert(!ids(sv({ met: { ...met, [missing]: false } })).includes(id), id + " without " + missing);
    }
  }
});
check("only minto met -> phone scene still hidden", () => {
  const s = sv({ contacts: ["sumi"], met: { minto: true } });
  assert.deepEqual(metRoster(s), ["minto", "sumi"]);
  assert.deepEqual(ids(s), ["opening"]);
  s.met.ageha = true;
  assert.deepEqual(ids(s), ["opening", "phone"]);
});
check("multiple met matches the set (non-roster and false are ignored)", () =>
  assert.deepEqual(sorted(metRoster(sv({ met: { rio: true, ageha: true, kumicho: true, mashiro: false } }))), ["ageha", "rio"]));
check("auxiliary signals unlock", () => {
  assert.deepEqual(metRoster(sv({ flags: { _hiyori_meeting_done: true } })), ["hiyori"]);
  assert.deepEqual(metRoster(sv({ contacts: ["samechan"] })), ["samechan"]);
  assert.deepEqual(metRoster(sv({ flags: { _samechan_nickname_known: true } })), ["samechan"]);
  assert.deepEqual(metRoster(sv({ flags: { _lime_contact_samechan: true } })), ["samechan"]);
  assert.deepEqual(metRoster(sv({ story: { tsumugi: 1 } })), ["tsumugi"]);
  assert.deepEqual(metRoster(sv({ contacts: ["sumi"] })), ["sumi"], "上司は開始時から知っている相手");
  assert.deepEqual(metRoster(sv({ contacts: ["tsumugi", "minto"] })), [], "補助シグナルは前例のあるキャラだけ");
  assert.deepEqual(ids(sv({ flags: { _hiyori_meeting_done: true }, contacts: ["samechan", "sumi"], story: { tsumugi: 1 } })), ["opening", "sketch"]);
});
check("save with nobody met -> opening", () => {
  const s = sv({ met: { kumicho: true } });
  assert.deepEqual(metRoster(s), []);
  localStorage.setItem(SAVE_KEY, JSON.stringify(s));
  assert.deepEqual(ids(peekLatestSave()), ["opening"]);
});
check("fresh save (only sumi known) -> opening", () => {
  assert.deepEqual(ids(sv({ contacts: ["sumi"] })), ["opening"]);
});
check("key visual table matches the roster and the real manifest", () => {
  assert.deepEqual(sorted(Object.keys(TITLE_KEY_VISUALS)), sorted(ROSTER));
  const manifest = JSON.parse(fs.readFileSync(new URL("../data/manifest.json", import.meta.url), "utf8"));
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
  assert.deepEqual(peekLatestSave().met, { rio: true }, "手動枠が新しい");
  localStorage.setItem(slot, JSON.stringify(sv({ savedAt: 50, met: { rio: true } })));
  assert.deepEqual(peekLatestSave().met, { minto: true }, "オートが新しい");
  localStorage.setItem(slot, JSON.stringify(sv({ met: { rio: true } })));
  assert.deepEqual(peekLatestSave().met, { minto: true }, "欠落はオート優先");
});
check("pure: input save is not mutated", () => {
  const s = sv({ met: { minto: true }, contacts: ["samechan", "sumi"], story: { tsumugi: 2 } });
  const before = JSON.stringify(s); titleArtScenes(s);
  assert.equal(JSON.stringify(s), before);
});
console.log(`[title art met] ${count} checks passed`);
