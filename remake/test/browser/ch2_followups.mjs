// Real map/paidAction/calendar/save path, plus interruption before normal VN termination.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { suite, pickMapPin } from "./support.mjs";
import { savePortrait } from "./portrait.mjs";

const root = fileURLToPath(new URL("../../../", import.meta.url));
const evidence = path.resolve(root, process.env.ARTIFACT_DIR || ".codex/artifacts/ch2-followups");
fs.mkdirSync(evidence, { recursive: true });
// 水族館など新しい場所を紹介している間は店を選び直せない。
const map = '.vt-shell[data-scene="map"] .vt-map[data-region="widehanga"]:not(.revealing)';
const t = name => `[data-test="${name}"]`;
// ピンと visitedDay は店ID（shopId）キー。クラウドの店IDは ch2_rei のまま（人物ID kuraudo とは分離）。
const spotId = id => id === "kuraudo" ? "ch2_rei" : `ch2_${id}`;
const data = JSON.parse(fs.readFileSync(path.join(root, "data/dialogue/ch2_preparation.json")));
const followups = Object.fromEntries(data.dialogues.filter(d => d.dialogue_id.endsWith("_followup")).map(d => [d.dialogue_id, d]));
const current = page => page.evaluate(() => structuredClone(window.__remake.state));
async function setup(page, id, stop = null) {
  await page.evaluate(async ({ id, stop }) => {
    const core = await import("./js/core/state.js");
    const v = core.newGame();
    Object.assign(v, { chapter: 2, phase: "daily", day: 16, slot: 0, money: 36000, stamina: 100, weatherSeed: 7 });
    v.stats = { technique: 31, sense: 31, guts: 31, charm: 31, insight: 31 };
    v.flags = { _ch1_cleared: true, _ch2_day1: { startDay: 15, stage: "complete", titleSeen: true },
      _ch2_preparation_started: true, _ch2_region: "widehanga", _morning_16: true,
      _ch2_talks: { [id]: 9 }, _lime_tut: 1, _lime_opened: true,
      _vertical_map_tutorial_done: true, _award_tutorial: 4,
      _hiyori_meeting_done: true, _hiyori_message_delivered: true };
    for (const who of ["ageha", "kumicho", "kuraudo"]) { v.met[who] = true; v.flags[`_intro_${who}`] = true; }
    v.affinity[id] = 9; // preceding chat read; followup is the heart1 scene
    v.visits[id] = 97; v.contacts = ["sumi", "ageha"]; v.flags._lime_contact_ageha = true;
    v.lovers = ["minto"]; v.loverSince = { minto: 10 }; v.relationshipMemories = ["qa_old_memory"];
    v.keepsakes = ["qa_old_keepsake"]; v.flavorStock = { mint: 21.5, double_apple: 6 };
    core.save();
    window.__remake.vnTest.turbo = true;
    (await import("./js/chapters/ch1.js")).setupHooks();
    window.__followupTrace = []; window.__followupCount = 0; window.__followupStopped = false;
    const vn = await import("./js/vn/engine.js");
    vn.hooks.onLine = (scene, line) => {
      window.__followupTrace.push({ scene, speaker: line.speaker, face: line.face, text: line.text });
      if (scene !== `remake_ch2_${id}_followup`) return;
      window.__followupCount++;
      if (window.__followupCount === stop) { window.__remake.vnTest.turbo = false; window.__followupStopped = true; }
    };
    void (await import("./js/chapters/ch2.js")).resumeChapterTwo();
  }, { id, stop });
  await page.locator(map).waitFor();
}
async function go(page, id, touch) {
  await pickMapPin(page, spotId(id));
  const action = page.locator(t("vt-a"));
  if (touch) await action.tap(); else await action.click();
}
async function reload(page) {
  await page.reload();
  await page.locator('.vt-tt-ready [data-test="vt-title-continue"]:enabled').tap({ timeout: 30000 });
  await page.locator(map).waitFor();
  await page.evaluate(() => { window.__remake.vnTest.turbo = true; });
}
function unchangedRecords(before, after) {
  for (const key of ["lovers", "loverSince", "relationshipMemories", "keepsakes", "flavorStock", "contacts", "equipment"]) {
    const expected = key === "keepsakes" && after.flags._ageha_first_purikura && !before.flags._ageha_first_purikura
      ? [...before[key], "ageha_first_purikura"] : before[key];
    assert.deepEqual(after[key], expected, key);
  }
}
await suite("ch2-followups", async check => {
  for (const id of ["ageha", "kumicho", "kuraudo"]) {
    await check(`${id}-legacy-save-completion-and-reload`, async page => {
      await setup(page, id); const before = await current(page);
      await go(page, id, id === "kuraudo");
      await page.waitForFunction(() => window.__remake.state.slot === 1); await page.locator(map).waitFor();
      const after = await current(page);
      assert.equal(after.money, before.money - 3000); assert.equal(after.flags._ch2_talks[id], 10);
      assert.equal(after.visits[id], 98); assert.equal(after.flags._ch2_followup_done[id], true);
      assert.equal(after.visitedDay[spotId(id)], 16); assert(after.stamina < before.stamina);
      // 旧しくみ（?growth=0）は通常の成長候補1つ（1P）、心得の盤（通常プレイの既定・SBD97）は経験値で、能力は書き換えない
      const board = await page.evaluate(async () => (await import("./js/core/growth-mode.js")).growthEnabled());
      if (board) { assert.deepEqual(after.stats, before.stats); assert((after.growth?.xp || 0) > (before.growth?.xp || 0), "The visit earns EXP"); }
      else assert.equal(Object.values(after.stats).reduce((a,b) => a+b,0),156, "One normal growth candidate, no dialogue bonus");
      unchangedRecords(before,after);
      const trace = await page.evaluate(() => window.__followupTrace);
      assert.deepEqual(trace.filter(l => l.scene === `remake_ch2_${id}_followup`).map(({ speaker, face, text }) => ({ speaker, face, text })), followups[`remake_ch2_${id}_followup`].lines);
      await pickMapPin(page, spotId(id));
      assert(await page.locator(t("vt-a")).isDisabled(), "No repeat visit on the same day");
      await reload(page); const saved = await current(page);
      for (const key of ["money","stats","slot","visitedDay","visits","flags","reel"]) assert.deepEqual(saved[key], after[key], key);
    }, id === "kuraudo" ? { viewport: { width: 320, height: 568 } } : {});
    for (const stop of [{ ageha: 6, kumicho: 5, kuraudo: 7 }[id], followups[`remake_ch2_${id}_followup`].lines.length]) {
      await check(`${id}-interrupt-at-line-${stop}`, async page => {
        await setup(page,id,stop); const before = await current(page);
        await go(page,id); await page.waitForFunction(() => window.__followupStopped);
        const dialogue = page.locator('.vt-shell[data-scene="vn"]');
        const line = followups[`remake_ch2_${id}_followup`].lines[stop - 1];
        await dialogue.locator(t("vt-text")).filter({ hasText: line.text.slice(0, 5) }).waitFor();
        assert.equal((await current(page)).flags._ch2_followup_done?.[id],undefined);
        assert.equal((await current(page)).money,before.money,"No charge before normal termination");
        await dialogue.locator(".vt-next:not([hidden])").waitFor();
        // 縦画面の会話欄は #stage の外。本文・送り印と話者名を実際の表示領域で検査する。
        for (const selector of [".vt-glass", ".vt-text", ".vt-next"]) {
          assert(await dialogue.locator(selector).evaluate(node => {
            const r = node.getBoundingClientRect();
            return r.width > 0 && r.height > 0 && r.left >= 0 && r.top >= 0
              && r.right <= innerWidth + 1 && r.bottom <= innerHeight + 1
              && node.scrollWidth <= node.clientWidth + 1 && node.scrollHeight <= node.clientHeight + 1;
          }), `${selector} fits the viewport`);
        }
        const name = dialogue.locator(t("vt-name"));
        assert.equal(await name.isVisible(), !!line.speaker, "Only dialogue displays a speaker");
        if (line.speaker) assert(await name.evaluate(name => {
          // 縦の名前欄は b の行ボックスと横線。フォントの上下余白を含む Range は本文枠との重なりも見る。
          const label = name.querySelector("b"), range = document.createRange();
          range.selectNodeContents(label);
          const r = name.getBoundingClientRect(), b = label.getBoundingClientRect(), text = range.getBoundingClientRect();
          return r.left >= 0 && r.right <= innerWidth + 1 && r.top >= 0 && r.bottom <= innerHeight + 1
            && b.left >= r.left - 1 && b.right <= r.right + 1 && b.top >= r.top - 1 && b.bottom <= r.bottom + 1
            && text.width > 0 && text.left >= b.left - 1 && text.right <= b.right + 1 && text.top >= 0
            && text.bottom <= name.nextElementSibling.getBoundingClientRect().top + 1;
        }), "Speaker text fits its name plate and viewport");
        await savePortrait(page, { path: path.join(evidence, `${id}-line-${stop}-current-art.png`) });
        await reload(page); const after = await current(page);
        for (const key of ["money","stamina","stats","slot","visitedDay","visits"]) assert.deepEqual(after[key],before[key],key);
        assert.equal(after.flags._ch2_followup_done?.[id],undefined); unchangedRecords(before,after);
        await go(page,id); await page.waitForFunction(() => window.__remake.state.slot === 1);
        assert.equal((await current(page)).flags._ch2_followup_done[id],true);
      });
    }
  }
});
