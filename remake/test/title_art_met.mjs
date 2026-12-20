// タイトルに出す場面と最新セーブの面識判定（#1243）。ロード漫画と共有する補助記録も確認。
import assert from "node:assert/strict";
import fs from "node:fs";
const storage = new Map();
globalThis.localStorage = { getItem: k => storage.get(k) ?? null, setItem: (k, v) => storage.set(k, String(v)), removeItem: k => storage.delete(k) };
const { TITLE_SCENES, TITLE_ART_CHARACTERS, TITLE_KEY_VISUALS, hasMetCharacter, titleArtScenes } = await import("../js/core/title-art-unlock.js");
const { peekLatestSave, SAVE_KEY } = await import("../js/core/state.js");

const manifest = JSON.parse(fs.readFileSync(new URL("../data/manifest.json", import.meta.url), "utf8"));
const characters = JSON.parse(fs.readFileSync(new URL("../../data/characters.json", import.meta.url), "utf8"));
const ROSTER = ["ageha", "hiyori", "samechan", "mashiro", "minto", "rio", "tsumugi", "sumi", "naru", "adam"];
const sv = (extra = {}) => ({ day: 3, met: {}, flags: {}, contacts: [], story: {}, ...extra });
const sorted = a => [...a].sort();
const metRoster = save => TITLE_ART_CHARACTERS.filter(id => hasMetCharacter(save, id));
const ids = save => titleArtScenes(save).map(scene => scene.id);
let count = 0;
function check(label, run) { storage.clear(); run(); count++; console.log(`[title art met] PASS ${label}`); }

check("individual art retains its original roster (10)", () => assert.deepEqual(TITLE_ART_CHARACTERS, ROSTER));
check("no save -> 13 scenes covering all 33 introduction slots exactly once", () => {
  const scenes = titleArtScenes(null);
  assert.deepEqual(scenes, TITLE_SCENES);
  assert.equal(scenes.length, 13);
  assert.equal(new Set(ids(null)).size, 13);
  const cast = scenes.flatMap(scene => scene.cast);
  assert.equal(cast.length, 33);
  assert.equal(new Set(cast).size, 33);
  assert.deepEqual(sorted(cast), sorted(characters.filter(c => c.intro_cutin).map(c => c.id)));
  assert.deepEqual(sorted(cast), sorted(Object.keys(manifest.introArt)));
  assert.deepEqual(Object.fromEntries(scenes.map(scene => [scene.id, new Set(scene.cast)])), {
    opening: new Set(["hajime", "sumi"]),
    rain: new Set(["oneesan", "salaryman"]),
    orchard: new Set(["naru", "adam", "rio"]),
    booth: new Set(["ageha", "minto", "kumicho"]),
    axe: new Set(["maki", "hiyori"]),
    dice: new Set(["sai", "kuraudo", "samechan"]),
    clay: new Set(["tsumugi", "meguru"]),
    vinyl: new Set(["yoru", "mukai_master", "mashiro"]),
    lab: new Set(["ayatori", "steve", "volk"]),
    press: new Set(["pakki", "uezono", "sensu"]),
    machine: new Set(["dr_charcoal", "emil", "shisha_9000"]),
    masters: new Set(["master_hookah", "sheikh"]),
    race: new Set(["noor", "da_silva"]),
  });
});
check("each scene requires everyone except the protagonist, via a meeting or an introduction", () => {
  for (const { id, cast } of TITLE_SCENES) {
    const met = Object.fromEntries(cast.filter(c => c !== "hajime").map(c => [c, true]));
    const flags = Object.fromEntries(Object.keys(met).map(c => ["_intro_" + c, true]));
    assert.deepEqual(ids(sv({ met })), [id], id);
    assert.deepEqual(ids(sv({ flags })), [id], id + " via introductions");
    for (const missing of Object.keys(met)) {
      if (id === "opening") continue; // 開店前だけは記録のない旧セーブにも出す。
      assert.deepEqual(ids(sv({ met: { ...met, [missing]: false } })), ["opening"], id + " without " + missing);
      assert.deepEqual(ids(sv({ flags: { ...flags, ["_intro_" + missing]: false } })), ["opening"], id + " without intro " + missing);
    }
  }
});
check("unknown ageha does not unlock booth, all three need to be known", () => {
  const s = sv({ contacts: ["sumi"], met: { minto: true } });
  assert.deepEqual(metRoster(s), ["minto", "sumi"]);
  assert.deepEqual(ids(s), ["opening"]);
  s.met.kumicho = true;
  s.flags._intro_ageha_unknown = true;
  assert.deepEqual(ids(s), ["opening"]);
  s.flags._intro_ageha = true;
  assert.deepEqual(ids(s), ["opening", "booth"]);
});
check("oneesan and minto unlock separate scenes", () => {
  const s = sv({ contacts: ["sumi"], met: { salaryman: true, ageha: true, kumicho: true } });
  assert.deepEqual(ids({ ...s, flags: { _intro_oneesan: true } }), ["opening", "rain"]);
  assert.deepEqual(ids({ ...s, flags: { _intro_minto: true } }), ["opening", "booth"]);
  s.met.oneesan = true;
  assert.deepEqual(ids(s), ["opening", "rain"]);
  s.met.minto = true;
  assert.deepEqual(ids(s), ["opening", "rain", "booth"]);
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
  const s = sv({ flags: { _hiyori_meeting_done: true }, contacts: ["samechan", "sumi"], story: { tsumugi: 1 } });
  assert.deepEqual(ids(s), ["opening"]);
  s.met = { maki: true, sai: true, kuraudo: true, meguru: true };
  assert.deepEqual(ids(s), ["opening", "axe", "dice", "clay"]);
});
check("save with nobody met -> opening", () => {
  assert.deepEqual(ids(sv()), ["opening"]);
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
