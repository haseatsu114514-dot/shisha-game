// 第4章の通しプレイ検証（#1176 GAP 4-T1）。
// 第3章クリア済みセーブから、aftermath完了カード→「第4章へ進む」→プロローグ→自由行動（スーク・FESTA・路地裏）→
// 前夜→大会→勝ち側の本線→完了カードまでを、1本のセーブで実UI・実saveだけで通す。
// 自由行動の途中で実セーブ→リロード→再開し、進行が壊れないことも確認する。
import { savePortrait } from "./portrait.mjs";
import assert from "node:assert/strict";
import path from "node:path";
import { sourceStageSuite, baseURL, pickMapPin } from "./support.mjs";

const dt = name => `[data-test="${name}"]`;
// 調整前の問い（3回）を送る。最終評価だけの試合（FVO03）は途中順位の板を出さないので、板が出たら失敗にする。
// （途中の票を持つ旧保存の板は ch4_tournament_sequence.mjs と look_vertical.mjs が見る）
async function craftThroughStandings(page) {
  for (let asked = 0; asked < 3; asked++) {
    const next = page.locator(`${dt("ch4-standings-continue")}, ${dt("ch4-customer-ask")}`).first();
    await next.waitFor({ timeout: 180000 });
    assert.equal(await next.getAttribute("data-test"), "ch4-customer-ask", "No mid-round standings in a final-only world final");
    await next.click();
    await page.locator(dt("ch4-customer-ask")).waitFor({ state: "detached", timeout: 60000 });
  }
}
const scene = id => `[data-test="ch4-scene"][data-scene="${id}"]`;
const get = page => page.evaluate(() => structuredClone(window.__remake.state));
const arm = page => page.evaluate(async () => {
  const vn = await import("./js/vn/engine.js");
  vn.vnTest.turbo = true; vn.vnTest.choose = () => 0;
});
const committed = (page, id) => page.waitForFunction(sceneId => window.__remake.state.flags._ch4.read[sceneId] === true, id);
// 日が進んだ直後は古い自由行動カードが残りうる。見出しの DAY で新しいカードの描画を待つ。
const freeDay = (page, day) => page.locator(dt("ch4-free")).getByRole("heading", { name: new RegExp(`^DAY ${day}・`) }).waitFor();
const observeTournament = page => page.evaluate(() => {
  window.__ch4Observed = { text: new Set(), comments: new Set() };
  window.__ch4Observer = new MutationObserver(() => {
    const text = [...document.querySelectorAll(".vn-text, .audience-note")].map(node => node.dataset.raw || node.textContent).join("\n");
    for (const phrase of ["出発前の方針：桜", "出発前の方針：茶", "出発前に選んだ桜の方針", "出発前に選んだ茶の方針", "桜の香りが まっすぐ立つ", "葉が焦げた",
      // #2031: 制作中の掛け合い（開幕・提供後・調整1の後）
      "誰のための一台か", "客の呼吸は まだ続いている", "直した跡が 煙に出ている",
      "炭を動かしたあとの煙も 四台とも見せてください"])
      if (text.includes(phrase)) window.__ch4Observed.text.add(phrase);
    document.querySelectorAll(".nico").forEach(node => window.__ch4Observed.comments.add(node.textContent));
    // 結果発表の10カウント（TSH10）。その場で結果が決まった時だけ出る。
    if (document.querySelector('[data-test="result-count"]')) window.__ch4Observed.count = true;
  });
  window.__ch4Observer.observe(document.body, { subtree: true, childList: true, characterData: true });
});

async function seed(page) {
  page.setDefaultTimeout(30000);
  await page.evaluate(async () => {
    const core = await import("./js/core/state.js");
    const value = core.newGame();
    // 第3章の後日談まで終えた保存（ch3-aftermath の完了状態）を直接組む。
    Object.assign(value, { chapter: 3, day: 45, slot: 1, phase: "cleared", money: 50000, stamina: 100,
      weatherSeed: 5, lovers: [], contacts: ["sumi"] });
    // 予告2の自動再生は chapter_preview.mjs が専任で検証する。ここでは既読にして第4章本体に集中する。
    value.flags = { _elapsed_calendar: true, _ch1_cleared: true, _ch2_cleared: true, _ch3_cleared: true,
      _ch3_preview_seen: true, _friend_ageha: true, // あげはの告白（#1930）は友達のままで着地済み
      _lime_tut: 1, _lime_opened: true, // 第3章クリア済みなら初回LIME案内は済んでいる（ch5_full_flow と同じ）
      _ch3_tournament_won: true, _ch3_japan_first_representative: true,
      _ch3_intro: { startDay: 29, stage: 18, titleSeen: true, routeVersion: 2 },
      _ch3_tournament: { stage: "complete", attempts: 1, voted: 4, history: [{ rank: 1, total: 88 }],
        result: { rank: 1, win: true, votes: {} } },
      _ch3_aftermath: { version: 2, winDay: 42, stage: 6 } };
    value.stats = { technique: 60, sense: 60, guts: 60, charm: 60, insight: 60 };
    value.tournament.lastRank = 1; value.tournament.lastTotal = 88;
    for (const who of ["ageha", "kumicho", "kuraudo", "pakki", "uezono", "dr_charcoal", "sensu", "hajime", "sumi", "naru"])
      value.flags[`_intro_${who}`] = true;
    Object.assign(core.config, { textSpeed: 4, bgmVolume: 0, seVolume: 0, voiceBlip: false });
    core.saveConfig(); core.save();
  });
}

// 出発前の準備期間（日常ループ）の地図が開いて、指定の日・時間帯で行き先を選べる状態か。
const prepMap = (page, { day, slot } = {}) => page.waitForFunction(([day, slot]) => {
  const s = window.__remake?.state;
  return s && (day === undefined || s.day === day) && (slot === undefined || s.slot === slot)
    && document.querySelector(".map:not(.done) [data-test=pin-rest]") && !document.querySelector("#modal.show");
}, [day, slot], { timeout: 60000 });
async function goMap(page, pin) {
  await page.locator(dt(`pin-${pin}`)).click();
  await page.locator(dt("map-go")).click();
}

async function loadSlot(page) {
  await page.reload();
  await arm(page);
  await page.locator(dt("title-continue")).click();

}

const samechanArrival = `${dt("ch4-arrival")}[data-scene="ch4_samechan_dubai_friend"]`;
const samechanArt = (face, style = "new") =>
  `img/sprites/${style === "new" ? "character_variants/new/handdrawn" : "characters"}/samechan/chr_samechan_${face}.webp`;

async function seedBeach(page, withSwim) {
  await seed(page);
  await page.evaluate(async withSwim => {
    const core = await import("./js/core/state.js");
    const progress = await import("./js/chapters/ch4-progress.js");
    const { chooseOverseasCompanion } = await import("./js/core/overseas-companion.js");
    const { DB, useManifest } = await import("./js/core/data.js");
    window.__beachVN = await import("./js/vn/engine.js");
    const value = core.state;
    value.finales.samechan = { day: 21, chapter: 2, route: "friend" };
    value.met.samechan = true;
    value.flags._intro_samechan = true;
    value.flags._samechan_swimming_known = true; // 泳げない秘密を知っている枝（浮き輪の場面）を読む。水着の笑顔はこの枝にある
    if (!progress.advanceToChapterFour(value) || !chooseOverseasCompanion(value, null)) throw new Error("Chapter 4 setup failed");
    value.flags._ch4.titleSeen = true;
    for (const id of progress.CH4_PREP_SCENES) {
      if (!progress.completeChapterFourScene(value, id)) throw new Error(`Preparation setup: ${id}`);
    }
    value.day += 3;
    if (!progress.departChapterFour(value)) throw new Error("Dubai departure setup failed");
    for (const { id } of progress.CH4_PROLOGUE.slice(progress.CH4_PREP_SCENES.length)) {
      if (!progress.completeChapterFourScene(value, id)) throw new Error(`Prologue setup: ${id}`);
    }
    value.day = value.flags._ch4.startDay + progress.CH4_DAILY_EVE_DAY - 1;
    if (!progress.enterChapterFourEve(value)) throw new Error("Festival eve setup failed");
    for (const { id, scene } of progress.chapterFourArrivalsDue(value)) {
      if (id !== "samechan" && !progress.completeChapterFourScene(value, scene)) throw new Error(`Arrival setup: ${scene}`);
    }
    core.config.portraitStyle = "new";
    core.saveConfig();
    if (!core.saveToSlot(core.SAVE_SLOTS[1].key)) throw new Error("Could not save before the beach");
    if (!withSwim) {
      const manifest = structuredClone(DB.manifest);
      const samechan = manifest.portraitVariants.new.samechan;
      samechan.faces = samechan.faces.filter(face => !face.startsWith("swim_"));
      useManifest(manifest);
    }
    await (await import("./js/chapters/ch4.js")).resumeChapterFour();
  }, withSwim);
}

async function readToPortrait(page, face, src) {
  await page.waitForFunction(face => {
    const image = document.querySelector('.vn-portraits img.active[data-speaker="samechan"]');
    if (image?.dataset.face === face) return image.complete && image.naturalWidth > 0;
    window.__beachVN.tapAdvance();
    return false;
  }, face, { polling: 80 });
  const image = page.locator(`.vn-portraits img.active[data-speaker="samechan"][data-face="${face}"]`);
  assert.equal(await image.getAttribute("src"), src);
}

// 本文に text が出るまで送る（水着回の一本の場面の中で止める）。
async function readToText(page, text) {
  await page.waitForFunction(text => {
    const shown = [...document.querySelectorAll(".vn-text")].map(node => node.dataset.raw || node.textContent).join("\n");
    if (shown.includes(text)) return true;
    window.__beachVN.tapAdvance();
    return false;
  }, text, { polling: 80 });
}

async function finishReading(page) {
  await arm(page);
  await page.waitForFunction(() => {
    const vn = window.__beachVN;
    if (!vn.isPlaying()) return true;
    vn.tapAdvance();
    return false;
  }, undefined, { polling: 80 });
}

const holdReading = page => page.evaluate(() => {
  window.__beachVN.vnTest.turbo = false;
});

await sourceStageSuite("ch4-full-flow", async check => {
  for (const [label, withSwim, cancel] of [
    ["beach-regular-portraits", false, false],
    ["beach-swim-portraits", true, false],
    ["beach-swim-abort", true, true],
  ]) {
    await check(label, async page => {
      const swimRequests = new Set();
      page.on("request", request => {
        const url = new URL(request.url());
        if (/\/chr_samechan_swim_[^/]+\.(?:webp|png)$/.test(url.pathname)) swimRequests.add(url.pathname);
      });
      await seedBeach(page, withSwim);
      await page.locator(samechanArrival).waitFor();
      await page.locator(dt("ch4-continue")).click();
      await readToPortrait(page, "serious", samechanArt("serious"));
      const before = await get(page);
      // 到着を読み終えると、そのまま砂浜の一本の場面へ（「〜と遊ぶ」の札は無い）。導入の間は通常の立ち絵のまま。
      await readToText(page, "裸足では熱いくらいだ");
      assert.equal(await page.locator('[data-test^="ch4-beach-"]').count(), 0, "No 'play with X' buttons");
      assert.equal(swimRequests.size, 0, "Arrival and the beach opening use regular artwork");
      // サメちゃんの追加セリフ（来ている人みんなが水着の場面）
      await readToText(page, "砂浜の一番見晴らしのいい場所に");
      await readToPortrait(page, "serious", samechanArt(withSwim ? "swim_serious" : "serious"));
      if (cancel) {
        assert.equal(before.flags._ch4_beach, undefined);
        assert.equal((await get(page)).flags._ch4_beach, undefined);
        // 同じページで別の保存をLOADし、章の再開処理で進行中の個別会話を中断する。
        assert.equal(await page.evaluate(async () => {
          const core = await import("./js/core/state.js");
          if (!core.loadFromSlot(core.SAVE_SLOTS[1].key)) return false;
          await (await import("./js/chapters/ch4.js")).resumeChapterFour();
          return true;
        }), true);
        await page.locator(samechanArrival).waitFor();
        assert.equal(await page.locator(".vn-portraits img").count(), 0);
        assert.equal((await get(page)).flags._ch4_beach, undefined);
        await page.locator(dt("ch4-continue")).click();
        await readToPortrait(page, "serious", samechanArt("serious"));
        return;
      }
      await readToPortrait(page, "smile", samechanArt(withSwim ? "swim_smile" : "smile"));
      if (withSwim) {
        for (const [style, face] of [["classic", "smile"], ["new", "swim_smile"]]) {
          await page.evaluate(async style => {
            (await import("./js/core/state.js")).config.portraitStyle = style;
            (await import("./js/vn/engine.js")).refreshPortraits();
          }, style);
          await readToPortrait(page, "smile", samechanArt(face, style));
        }
      }
      await finishReading(page);
      // 恋人は来ていないので「誰か誘う？」は出ず、締めのあと前夜へ。前夜カードの場面は自由行動の既読次第。サメちゃんと夕方を過ごせるまで待つ。
      const samechanEvening = page.locator(dt("ch4-eve")).locator(dt("ch4-arrival-evening-samechan"));
      await samechanEvening.waitFor();
      assert.equal(await page.locator(dt("ch4-beach-invite")).count(), 0, "No lover here: no invitation");
      const after = await get(page);
      assert.equal(after.flags._ch4_beach.invited, null);
      for (const id of ["samechan", "tsumugi", "mashiro"]) assert(after.flags._ch4_beach.cast.includes(id), `${id} was on the beach`);
      for (const key of ["affinity", "money", "stats", "day", "slot"]) assert.deepEqual(after[key], before[key], key);
      await holdReading(page);
      await samechanEvening.click();
      await readToPortrait(page, "serious", samechanArt("serious"));
      assert.deepEqual([...swimRequests].sort(), withSwim
        // 一本の場面では、泳げない秘密の枝（驚き→笑顔）と大波のオチ（驚き）で水着の驚き顔も出る
        ? ["swim_normal", "swim_serious", "swim_smile", "swim_surprise"].map(face => new URL(samechanArt(face), page.url()).pathname)
        : []);
    }, { reducedMotion: "reduce" });
  }

  // #3938: 出発カードの表示名だけ。恋人・応援の判定や保存のIDは元のまま。
  for (const [label, known, selected, partnered = true] of [
    ["companion-picker-private-name-unknown", false, "mashiro"],
    ["companion-picker-private-name-known", true, null],
    ["companion-picker-no-lover", false, null, false],
  ]) {
    await check(label, async page => {
      await seed(page);
      if (partnered) await page.evaluate(async known => {
        const core = await import("./js/core/state.js");
        Object.assign(core.state, { lovers: ["mashiro", "minto"], loverSince: { mashiro: 35, minto: 8 } });
        Object.assign(core.state.met, { mashiro: true, minto: true });
        Object.assign(core.state.affinity, { mashiro: 400, minto: 380 });
        // 正体を知ることと、本人から私的な呼び名を聞いたことは別。
        core.state.flags._minto_identity_revealed = true;
        if (known) core.state.flags._minto_name_known = true;
        core.save();
      }, known);
      await loadSlot(page);
      await page.locator(dt("ch3-aftermath-complete")).waitFor({ timeout: 60000 });
      await page.locator(dt("ch3-aftermath-chapter-four")).tap();
      await page.locator(dt("ch4-companion")).waitFor({ timeout: 60000 });
      const before = await get(page);
      const mashiro = page.locator(dt("ch4-companion-mashiro"));
      const minto = page.locator(dt("ch4-companion-minto"));
      const none = page.locator(dt("ch4-companion-none"));
      const artifacts = path.resolve(process.env.ARTIFACT_DIR || ".codex/artifacts/remake-browser");
      await savePortrait(page, { path: path.join(artifacts, `${label}-landscape.png`) });
      if (partnered) {
        assert.equal(await mashiro.innerText(), "ましろ");
        assert.equal(await minto.innerText(), known ? "栞" : "みんと");
      } else {
        assert.equal(await mashiro.count(), 0);
        assert.equal(await minto.count(), 0);
      }
      assert.equal(await none.innerText(), "同行なし");
      assert.equal(before.flags._overseas_companion, undefined, "表示だけでは選択・保存しない");
      await (selected ? mashiro : none).tap();
      await page.waitForFunction(id => window.__remake.state.flags._overseas_companion?.companion === id, selected);
      const after = await get(page);
      assert.deepEqual(after.flags._overseas_companion,
        { decided: true, companion: selected, supports: !partnered ? ["tsumugi", "mashiro"] : selected ? ["tsumugi", "minto"] : ["tsumugi", "minto", "mashiro"], guests: [] });
      assert.deepEqual(after.lovers, before.lovers);
      assert.deepEqual(after.affinity, before.affinity);
      assert.deepEqual(await page.evaluate(() => JSON.parse(localStorage.getItem("suien_remake_save")).flags._overseas_companion),
        after.flags._overseas_companion);
    }, { viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true, reducedMotion: "reduce" });
  }

  await check("hiyori-interrupted-finale-before-dubai-without-title-warmup", async page => {
    await seed(page);
    await page.evaluate(async () => {
      const core = await import("./js/core/state.js");
      const progress = await import("./js/chapters/ch4-progress.js");
      const s = core.state;
      if (!progress.advanceToChapterFour(s)) throw new Error("Chapter boundary failed");
      // 前章の「約束」の読了直後に中断し、絆の締めくくりをまだ読んでいない。ドバイ出発前の2日目の夜。
      Object.assign(s, { phase: "daily", day: 47, slot: 1, contacts: ["sumi", "hiyori"] });
      Object.assign(s.met, { hiyori: true, rio: true, sumi: true });
      s.flags._ch4.titleSeen = true;
      Object.assign(s.flags._ch4.read, { ch4_sumi_training: true, ch4_strategy: true });
      Object.assign(s.flags, { _ch4_strategy: "sakura", _morning_47: true, _vertical_map_tutorial_done: true,
        _overseas_companion: { decided: true, companion: null, supports: ["tsumugi", "mashiro"], guests: [] },
        _intro_hiyori: true, _hiyori_meeting_done: true, _hiyori_sumi_message_done: true, _hiyori_message_delivered: true,
        _hiyori_cracks_done: true, _hiyori_clockout_done: true, _hiyori_tonari_return_done: true,
        _hiyori_tonari_followup_done: true, _hiyori_tonari_afterwork_done: true, _hiyori_real_self_known: true,
        _hiyori_work_talk_done: true, _hiyori_bond_question_done: true, _hiyori_peach_talk_done: true, _hiyori_promise_done: true });
      s.affinity.hiyori = 83;
      s.romanceChoices.bond_q1_hiyori = { char: "hiyori", value: 1 };
      core.save();
    });
    await page.addInitScript(() => Object.defineProperty(navigator.connection, "saveData", { value: true }));
    await page.reload();
    await page.locator(dt("vt-title-continue")).tap();
    await arm(page);
    await pickMapPin(page, "tonari");
    await page.locator(dt("vt-a")).tap();
    await page.locator(dt("vt-tonari-customer")).tap();
    await page.waitForFunction(() => window.__remake.state.slot !== 1 || window.__remake.state.day !== 47);
    const s = await get(page);
    assert.equal(s.flags._hiyori_bond_finale_done, true, "約束の続きが送り出しの会話だけに化けない");
    assert(!s.owned.includes("suyaki_hiyori"));
    assert.equal(s.flags._kuji_tool_skins?.unlocked?.bond_hiyori_a, undefined, "finale grants no mouthpiece");
    assert.equal(s.flags._kuji_tool_skins?.unlocked?.bond_hiyori_b, undefined);
    assert.equal(s.affinity.hiyori, 83, "約束の好感度を二重加算しない");
  }, { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, reducedMotion: "reduce",
    pageEntry: `${baseURL}?look=vertical`, pageReadySelector: dt("vt-title-continue") });

  await check("chapter-four-prologue-dubai-eve-tournament-and-resolution-on-one-save", async page => {
    await seed(page);
    // 1. タイトルからロード → 第3章の完了カード → 第4章へ
    await loadSlot(page);
    await page.locator(dt("ch3-aftermath-complete")).waitFor({ timeout: 60000 });
    let state = await get(page);
    assert.equal(state.chapter, 3);
    assert.equal(state.flags._ch4, undefined);
    await page.locator(dt("ch3-aftermath-chapter-four")).click();

    // 1b. 出発前の同行選択（恋人がいないので「同行なし」だけ。つむぎは tonari の常連としていつも、ましろは第3章クリアで別便応援・SPC17）
    await page.locator(dt("ch4-companion")).waitFor({ timeout: 60000 });
    await page.locator(dt("ch4-companion-none")).click();
    assert.deepEqual((await get(page)).flags._overseas_companion,
      { decided: true, companion: null, supports: ["tsumugi", "mashiro"], guests: [] });

    // 2. 出発前の準備3日（VOL02）: 1日目の昼にスミさんとの特訓、夜に持っていく配合 → 2・3日目は自由 → 出発の朝にドバイ。
    await prepMap(page, { day: 46, slot: 1 });
    // このスイートは旧行程（ドバイ5日・場面カード）を確かめる。ドバイの日常（版2）は ch4_dubai_daily。
    await page.evaluate(() => { delete window.__remake.state.flags._ch4.routeVersion; });
    state = await get(page);
    assert.equal(state.chapter, 4);
    assert.equal(state.flags._ch4.day, 1);
    assert.equal(state.flags._ch4.titleSeen, true);
    assert.equal(state.flags._ch4_sheikh_revealed, false);
    assert.equal(state.flags._ch3_cleared, true, "The Chapter 3 clear record must stay");
    assert.equal(state.flags._ch4.read.ch4_sumi_training, true, "The training uses the first prep day's noon");
    assert.deepEqual([state.flags._ch4_prep.step, state.flags._ch4_prep.departed, state.phase], [0, false, "daily"]);
    assert.match(await page.locator(".hud").innerText(), /出発まで/);
    await goMap(page, "rest");
    await prepMap(page, { day: 47, slot: 0 });
    state = await get(page);
    assert.equal(state.flags._ch4.read.ch4_strategy, true, "The blend is decided on the first prep night");
    assert.equal(state.flags._ch4_strategy, "sakura", "The chosen strategy must be saved from ch4_strategy");
    for (const [day, slot] of [[47, 1], [48, 0], [48, 1]]) {
      await goMap(page, "rest");
      await prepMap(page, { day, slot });
    }
    await goMap(page, "rest");

    // 3. ドバイ到着と宿（プロローグの残り2場面）。ドバイDAY1は出発の朝。
    const prologue = ["ch4_opening", "ch4_arrival_inn"];
    await page.locator(scene(prologue[0])).waitFor({ timeout: 60000 });
    state = await get(page);
    assert.equal(state.flags._ch4_prep.departed, true);
    const startDay = state.flags._ch4.startDay;
    assert.equal(startDay, 49);
    assert.equal(state.day, 49);
    for (const [index, id] of prologue.entries()) {
      await page.locator(scene(id)).waitFor();
      assert.equal((await get(page)).flags._ch4.stage, index + 2);
      await page.locator(dt("ch4-continue")).click();
    }
    await page.locator(dt("ch4-free")).waitFor();
    state = await get(page);
    assert.equal(state.flags._ch4.part, "free");
    assert.equal(state.flags._ch4.day, 1);
    assert.equal(state.day, startDay, "The prologue must not advance the calendar");
    assert.equal(state.flags._ch4_strategy, "sakura", "The chosen strategy must be saved from ch4_strategy");
    assert.equal(await page.locator(dt("ch4-go-alley_cafe")).count(), 0, "The alley hides before the second unlocks");

    // 3. 自由行動: スーク（初回は stranger_first まで続く）→ FESTA。訪問では日が進まない。
    await page.locator(dt("ch4-go-souq")).click();
    await committed(page, "ch4_stranger_first");
    await page.locator(dt("ch4-free")).waitFor();
    await page.locator(dt("ch4-go-festa")).click();
    await committed(page, "ch4_festa");
    await page.locator(dt("ch4-free")).waitFor();
    state = await get(page);
    assert(state.flags._ch4.read.ch4_dubai_souq);
    assert.equal(state.flags._ch4.firstDay, 1);
    assert.equal(state.flags._ch4.day, 1, "Visiting places must not advance the day");
    assert.equal(state.day, startDay);
    assert.equal(state.met.da_silva, true);
    assert.equal(state.met.sheikh, undefined, "変装中はシェイクの正体を明かさない");

    // リロード跨ぎ: 自由行動の途中に実セーブ→ロード。読了済みの場面は再演されず、日付も保たれる。
    await loadSlot(page);
    await page.locator(dt("ch4-free")).waitFor({ timeout: 60000 });
    const resumed = await get(page);
    assert.equal(resumed.flags._ch4.part, "free");
    assert.equal(resumed.flags._ch4.day, 1);
    assert.equal(resumed.flags._ch4.firstDay, 1);
    assert.equal(resumed.flags._ch4.read.ch4_stranger_first, true);
    assert.equal(resumed.day, startDay);
    assert.equal(resumed.flags._ch4.stage, 4, "Reload must not replay the prologue (two prep scenes + arrival + inn)");
    assert.equal(resumed.flags._ch4_strategy, "sakura", "The chosen strategy survives SAVE/LOAD");

    // 4. 宿で日を進める。DAY2の宿は道具の手入れを先に読む。stranger_second は first の2日後（DAY3）に解放。
    await page.locator(dt("ch4-go-inn")).click();
    await freeDay(page, 2);
    assert.equal(await page.locator(dt("ch4-go-alley_cafe")).count(), 0, "DAY 2 is too early for the second meeting");
    assert.equal((await get(page)).day, startDay + 1);
    await page.locator(dt("ch4-go-inn")).click();
    await freeDay(page, 3);
    state = await get(page);
    assert.equal(state.flags._ch4.read.ch4_inn_tool_care, true);
    assert.equal(state.day, startDay + 2);
    await page.locator(dt("ch4-go-alley_cafe")).click();
    await committed(page, "ch4_stranger_second");
    await freeDay(page, 3);
    assert.equal((await get(page)).flags._ch4.day, 3);
    await page.getByText("路地裏のカフェに再訪できるようになった", { exact: true }).waitFor();
    assert.match(await page.locator(dt("ch4-free")).innerText(), /再訪できるようになった/);
    const beforeRevisit = await get(page);
    await page.locator(dt("ch4-go-alley_cafe")).click();
    await committed(page, "ch4_alley_cafe_quiet");
    await freeDay(page, 3);
    assert.deepEqual((await get(page)).stats, beforeRevisit.stats, "Revisit must not add stat growth");
    assert.equal((await get(page)).money, beforeRevisit.money);

    // 5. DAY4 の宿で前夜へ。別便で来たつむぎ・ましろちゃん（友人版）の到着を1人ずつ → 砂浜（水着回・強制）→ 前夜祭（繋ぎ→本編）→ stranger_third を強制消化して大会日へ。
    await page.locator(dt("ch4-go-inn")).click();
    await freeDay(page, 4);
    await page.locator(dt("ch4-go-inn")).click();
    const tsumugiArrival = `${dt("ch4-arrival")}[data-scene="ch4_tsumugi_dubai_friend"]`;
    await page.locator(tsumugiArrival).waitFor();
    assert.match(await page.locator(tsumugiArrival).innerText(), /DAY 4・前夜祭の日/);
    assert.equal((await get(page)).flags._ch4.read.ch4_tsumugi_dubai_friend, undefined, "The arrival commits only after it is read");
    await page.locator(dt("ch4-continue")).click();
    const arrival = `${dt("ch4-arrival")}[data-scene="ch4_mashiro_dubai_friend"]`;
    await page.locator(arrival).waitFor();
    assert.match(await page.locator(arrival).innerText(), /DAY 4・前夜祭の日/);
    state = await get(page);
    assert.equal(state.flags._ch4.part, "eve");
    assert.equal(state.flags._ch4.read.ch4_mashiro_dubai_friend, undefined, "The arrival commits only after it is read");
    await page.locator(dt("ch4-continue")).click();
    // 到着の後は、必ず砂浜へ（水着回は強制イベント・SPC25）。つむぎ・ましろちゃん・なる（同じ宿の第二代表）みんなで一本の場面。
    // 恋人はいないので「誰か誘う？」は出ない。
    await page.locator(`${dt("ch4-eve")}[data-scene="ch4_wang_reception"]`).waitFor({ timeout: 60000 });
    assert.deepEqual((await get(page)).flags._ch4_beach, { cast: ["tsumugi", "mashiro", "naru"], invited: null });
    state = await get(page);
    assert.equal(state.flags._ch4.read.ch4_tsumugi_dubai_friend, true);
    assert.equal(state.flags._ch4.read.ch4_mashiro_dubai_friend, true);
    // 友人として来たつむぎ・ましろは、前夜の「その場にいる」人にも、恋人の数にも入らない。
    assert.deepEqual(await page.evaluate(async () => {
      const routes = await (await import("./js/core/chapter-data.js")).loadStoryRoutes();
      return (await import("./js/chapters/ch4-story-wiring.js")).chapterFourEveningContext(routes, window.__remake.state).present;
    }), []);
    assert.equal(state.flags._ch4.part, "eve");
    assert.equal(state.flags._ch4.day, 4);
    assert.equal(state.flags._ch4.read.ch4_wang_reception, undefined, "The reception is forced, not yet read");
    assert.equal(state.flags._ch4_sheikh_revealed, false);
    await page.locator(dt("ch4-continue")).click();
    await page.locator(`${dt("ch4-eve")}[data-scene="ch4_stranger_third"]`).waitFor();
    state = await get(page);
    assert.equal(state.flags._ch4.read.ch4_wang_reception_forced_in, true);
    assert.equal(state.flags._ch4.read.ch4_wang_reception, true);
    assert.equal(state.met.master_hookah, true);
    assert.equal(state.met.sheikh, undefined);
    await page.locator(dt("ch4-continue")).click();
    await page.locator(dt("ch4-tournament")).waitFor();
    state = await get(page);
    assert.equal(state.flags._ch4.part, "tournament");
    assert.equal(state.flags._ch4.day, 5);
    assert.equal(state.day, startDay + 4);
    assert.equal(state.flags._ch4_sheikh_revealed, false, "The sheikh stays hidden until the tournament starts");

    // 6. 大会: 正体公開 → 共通の実制作・提供・三度調整 → 実審査 → final → 後日談
    await observeTournament(page);
    await page.evaluate(async () => { (await import("./js/craft/session.js")).craftTest.auto = "good"; });
    await page.locator(dt("ch4-start")).click();
    await craftThroughStandings(page);
    await page.locator(dt("ch4-verdict-continue")).waitFor({ timeout: 180000 });
    state = await get(page);
    assert.equal(state.flags._ch4.match.step, 12);
    assert.equal(state.flags._ch4.match.result.win, true);
    assert.deepEqual(state.flags._ch4.match.craft.careHistory.map(care => care.elapsedMinutes), [20, 40, 60]);
    assert.equal(state.flags._ch4.match.craft.mix.sakura, 20, "The saved plan supplies the Sakura leaf");
    assert.deepEqual(state.flags._ch4.match.craft.customerChecks, [true, true, true]);
    assert.equal(state.flags._ch4.read.ch4_final, undefined, "No victory scene before the verdict is acknowledged");
    const result = state.flags._ch4.match.result;
    assert.equal(result.rulesVersion, 5);
    assert.deepEqual(Object.keys(result.votes), ["sensu", "da_silva", "emil", "dr_charcoal"]);
    assert.equal(result.rows.reduce((sum, row) => sum + row.points, 0), 44);
    for (const row of Object.values(result.votes))
      assert.equal(Object.values(row).reduce((a, b) => a + b, 0), 10);
    // #2031: 最終結果は文字だけでなく持ち点の盤（4人の順位）で出る。
    assert.equal(await page.locator(`${dt("ch4-result")} li[data-contestant]`).count(), 4);
    assert.equal(await page.evaluate(() => window.__ch4Observed.count === true), true, "The world final opens with the result countdown");
    assert.equal(await page.locator(`${dt("ch4-result")} li[data-contestant="hajime"]`).getAttribute("data-rank"), "1");
    await page.locator(dt("ch4-verdict-continue")).click();
    await page.locator(scene("ch4_result")).waitFor();
    state = await get(page);
    assert.equal(state.flags._ch4_sheikh_revealed, true);
    assert.equal(state.met.sheikh, true);
    assert.equal(state.flags._ch4.read.ch4_tournament_start, true);
    assert.equal(state.flags._ch4.read.ch4_final, true);
    const observed = await page.evaluate(async () => ({ text: [...window.__ch4Observed.text], comments: [...window.__ch4Observed.comments],
      chapter4: structuredClone((await import("./js/core/data.js")).DB.broadcast.chapter4) }));
    assert(observed.text.includes("出発前の方針：桜"), "ch4_craft_advice_1 must reflect the strategy");
    assert(observed.text.includes("出発前に選んだ桜の方針"), "The live broadcast must reflect the strategy");
    assert(observed.text.includes("桜の香りが まっすぐ立つ"), "ch4_final must state the actual blend's taste");
    assert(observed.text.includes("炭を動かしたあとの煙も 四台とも見せてください"), "The doctor appears in the world tournament's panel");
    // #2031: 第1〜3章と同じく、制作の合間に審査員とライバルの掛け合いが入る。
    for (const phrase of ["誰のための一台か", "客の呼吸は まだ続いている", "直した跡が 煙に出ている"])
      assert(observed.text.includes(phrase), `The world tournament craft must play its banter: ${phrase}`);
    const localComments = Object.values(observed.chapter4.completion).flatMap(step => Object.values(step).flat());
    assert(observed.comments.some(comment => localComments.includes(comment)), "The broadcast must use chapter4 audience comments");
    await page.evaluate(() => window.__ch4Observer.disconnect());
    assert.equal(state.flags._ch4.part, "resolution");
    assert.equal(state.flags._ch4_cleared, undefined);
    const resolution = ["ch4_result", "ch4_sensu_old_rival", "ch4_ending", "ch4_sumi_return", "ch4_two_tables"];
    for (const id of resolution) {
      await page.locator(scene(id)).waitFor();
      await page.locator(dt("ch4-continue")).click();
    }
    await page.locator(dt("ch4-complete")).waitFor();
    assert.match(await page.locator(dt("ch4-complete")).innerText(), /出発前に選んだ桜は20g 配合の100%/,
      "chapterFourRecap must show the chosen plan and actual blend");

    // 第4章開始時との比較。レベル制はレベル・通常技・交流技、旧方式は5能力を表示する。
    if (await page.evaluate(async () => (await import("./js/core/growth-mode.js")).levelGrowth())) {
      const chart = page.locator(`${dt("ch4-growth")} [data-test="level-chart"]`);
      assert.equal(await chart.count(), 1);
      const { chapterStart, level } = (await get(page)).growth;
      const counts = [...(await chart.getAttribute("aria-label")).matchAll(/(\d+) → (\d+)/g)].map(([, before, now]) => [Number(before), Number(now)]);
      assert.equal(counts.length, 3);
      assert.deepEqual(counts[0], [chapterStart.level, level]);
      assert(counts.every(([before, now]) => before <= now), "level and skill totals cannot decrease");
    } else {
      assert.equal(await page.locator(`${dt("ch4-growth")} .radar-base`).count(), 1);
      assert.equal(await page.locator(`${dt("ch4-growth")} .radar-now`).count(), 1);
      assert.notEqual(await page.locator(`${dt("ch4-growth")} .radar-base`).getAttribute("points"),
        await page.locator(`${dt("ch4-growth")} .radar-now`).getAttribute("points"));
    }
    assert.match(await page.locator(dt("ch4-growth")).innerText(), /章のはじめ/);

    // 7. 最終state
    state = await get(page);
    assert.equal(state.chapter, 4);
    assert.equal(state.flags._ch4_cleared, true);
    assert.equal(state.phase, "cleared");
    assert.equal(state.flags._ch3_cleared, true);
    assert(["sakura", "peach", "tea"].includes(state.flags._ch4_strategy));
    assert.equal(state.flags._ch4_sheikh_revealed, true);
    assert.equal(state.day, startDay + 4);
    for (const id of ["ch4_stranger_first", "ch4_stranger_second", "ch4_tsumugi_dubai_friend", "ch4_mashiro_dubai_friend", "ch4_wang_reception",
      "ch4_stranger_third", ...prologue, ...resolution]) assert.equal(state.flags._ch4.read[id], true, `${id} must be read`);
    assert.equal(state.flags._ch4_morning_done, true, "The tournament morning (4-4) was read before the tournament");
    assert.deepEqual(state.flags._ch4_evening, { kind: "rest", participants: [] }, "No lover is present on the eve");
    // 完了後に保存データを読み直しても、完了カードに戻り場面は再演されない。
    assert.equal(await page.evaluate(async () => {
      const core = await import("./js/core/state.js");
      if (!core.loadFromSlot(core.SAVE_KEY)) return false;
      await (await import("./js/chapters/ch4.js")).resumeChapterFour();
      return true;
    }), true);
    await page.locator(dt("ch4-complete")).waitFor({ timeout: 60000 });
    assert.equal((await get(page)).flags._ch4.resolution, resolution.length);
  }, { reducedMotion: "reduce" });

  // 世界大会の持ち点（TSH05・TSH06）: モーダルは夜紫の板（紙の小窓では白い点数が読めず、票の帯が潰れていた）。
  // 票は入れる前の値から始まり、板を押すと早送り。出そろうまで「続きを作る」は押せない。
  await check("standings-modal-is-a-readable-board-and-votes-arrive", async page => {
    const expected = await page.evaluate(async () => {
      const core = await import("./js/core/state.js"); core.newGame();
      Object.assign(core.config, { bgmVolume: 0, seVolume: 0 });
      const model = await import("./js/chapters/ch4-tournament-state.js");
      const view = await import("./js/chapters/ch4-standings.js");
      const p = {
        rulesVersion: model.CH4_RULES_VERSION, voted: 2,
        baseVotes: Object.fromEntries(model.CH4_CONTESTANTS.map(id => [id, 1])),
        quality: { hajime: 90, naru: 80, master_hookah: 78, sheikh: 88 },
      };
      const judges = model.chapterFourJudges(p);
      const empty = () => Object.fromEntries(judges.map(judge => [judge, Object.fromEntries(model.CH4_CONTESTANTS.map(id => [id, 0]))]));
      const before = empty(), votes = empty(), [a, b, c, d] = judges;
      Object.assign(before[a], { hajime: 1, sheikh: 1 });
      Object.assign(before[b], { sheikh: 1, naru: 1 });
      Object.assign(before[c], { master_hookah: 1, hajime: 1 });
      Object.assign(before[d], { sheikh: 1, master_hookah: 1 });
      for (const judge of judges) Object.assign(votes[judge], before[judge]);
      votes[a].hajime += 2; votes[a].naru += 1;
      votes[b].hajime += 2; votes[b].sheikh += 1;
      votes[c].sheikh += 2; votes[c].hajime += 1;
      votes[d].master_hookah += 2; votes[d].naru += 1;
      p.votes = votes;
      const sum = table => Object.fromEntries(model.CH4_CONTESTANTS.map(id => [id, 1 + judges.reduce((n, judge) => n + table[judge][id], 0)]));
      window.boardClosed = false;
      view.showChapterFourStandings(p, { before }).then(() => { window.boardClosed = true; });
      return { before: sum(before), after: sum(votes) };
    });
    const board = page.locator(dt("ch4-standings")), next = page.locator(dt("ch4-standings-continue"));
    await board.waitFor();
    assert.deepEqual(await board.locator(".judge-name").allTextContents(), ["千翠", "ダ・シルヴァ太陽", "エミル", "チャコール博士"]);
    assert.equal(await board.locator(".judge-chip").count(), 4);
    assert.equal(await board.locator('.judge-chip[data-judge="dr_charcoal"]').count(), 1);
    assert.match(await board.locator('li[data-contestant="naru"]').innerText(), /なる/);
    const points = () => board.locator("li[data-contestant]").evaluateAll(rows => Object.fromEntries(rows.map(row => [row.dataset.contestant, parseInt(row.querySelector("strong").textContent, 10)])));
    assert.equal(await board.getAttribute("data-ceremony"), "running");
    assert.deepEqual(await points(), expected.before);
    assert.equal(await next.isDisabled(), true);
    const look = await board.evaluate(node => {
      const box = node.closest(".modal-box"), rgb = value => (value.match(/\d+/g) || []).slice(0, 3).reduce((n, v) => n + Number(v), 0);
      const strong = node.querySelector('li[data-contestant]:not([data-rank="1"]) strong');
      return { width: box.getBoundingClientRect().width / (document.getElementById("stage").getBoundingClientRect().width / 1280),
        ground: rgb(getComputedStyle(box).backgroundColor), ink: rgb(getComputedStyle(strong).color),
        bar: node.querySelector(".vote-stack").getBoundingClientRect().width, columns: getComputedStyle(node).gridTemplateColumns.split(" ").length };
    });
    assert(look.width > 900, `The board uses the stage width: ${look.width}`);
    assert(look.ground < 120 && look.ink > 600, `Light points on a dark board: ${JSON.stringify(look)}`);
    assert(look.bar > 150 && look.columns === 2, `The vote bars and the judges column have room: ${JSON.stringify(look)}`);
    await page.locator(".judge-chip.ts-casting").first().waitFor();
    await board.locator(".judge-legend").click();
    await board.and(page.locator('[data-ceremony="done"]')).waitFor({ timeout: 1000 });
    assert.deepEqual(await points(), expected.after);
    assert.equal(await page.evaluate(() => window.boardClosed), false, "Skipping the ceremony does not close the board");
    await next.and(page.locator(":enabled")).waitFor();
    await savePortrait(page, { path: `${process.env.ARTIFACT_DIR || ".codex/artifacts/remake-browser"}/ch4-standings-board.png` });
    await next.click();
    await page.waitForFunction(() => window.boardClosed === true);
  });

  await check("real-craft-burnt-defeat-restores-resources-and-retry-wins", async page => {
    await seed(page);
    await arm(page);
    await page.evaluate(async () => {
      const core = await import("./js/core/state.js");
      const value = core.state;
      value.chapter = 4; value.phase = "tournament";
      value.flags._ch4_strategy = "tea";
      value.flags._overseas_companion = { decided: true, companion: null, supports: ["mashiro"] };
      value.flags._ch4 = { startDay: 41, day: 5, stage: 4, part: "tournament", titleSeen: true,
        read: { ch4_stranger_second: true, ch4_stranger_third: true }, firstDay: null, resolution: 0, attempts: 0 };
      (await import("./js/craft/session.js")).craftTest.auto = "burn";
      await (await import("./js/chapters/ch4.js")).resumeChapterFour();
    });
    const before = await get(page);
    await observeTournament(page);
    await page.locator(dt("ch4-start")).click();
    // 焦げる工程より前に票が動いた場合だけ、途中順位を送る（#2031）。
    // 蒸らしの揺らぎ（steamVariation）が冷たい側だと、吸う工程の5回では焦げきらず、調整の工程で焦げる。
    // そのときは調整前の問い（吸い心地を聞くか）に、温度を見る方で答えて進める。
    const ask = dt("ch4-customer-temperature");
    const verdictOrStandings = page.locator(`${dt("ch4-verdict-continue")}, ${dt("ch4-standings-continue")}, ${ask}`);
    for (let i = 0; i < 6; i++) {
      await verdictOrStandings.first().waitFor({ timeout: 180000 });
      if (await page.locator(ask).count()) { await page.locator(ask).click(); continue; }
      if (!await page.locator(dt("ch4-standings-continue")).count()) break;
      await page.locator(dt("ch4-standings-continue")).click();
    }
    await page.locator(dt("ch4-verdict-continue")).waitFor({ timeout: 180000 });
    let value = await get(page);
    assert.equal(value.flags._ch4.match.result.win, false);
    assert.equal(value.flags._ch4.match.result.failure, "burnt");
    assert.equal(value.flags._ch4.read.ch4_final, undefined);
    assert((await page.evaluate(() => [...window.__ch4Observed.text])).includes("出発前に選んだ茶の方針"),
      "The retry route must keep the Tea broadcast plan");
    assert.equal(value.money, before.money);
    await page.locator(dt("ch4-verdict-continue")).click();
    // 敗北の場面の後は第1〜3章と同じCONTINUE画面（2026-11-02 オーナー決定）。選ぶまで結果は残る。
    await page.locator(dt("ch4-defeat")).waitFor({ timeout: 60000 });
    value = await get(page);
    assert.equal(value.flags._ch4.attempts, 0);
    assert.equal(value.flags._ch4.read.ch4_defeat, true);
    assert.equal(value.flags._ch4.match.result.win, false);
    // 再挑戦を選ぶ前の保存から再開しても、同じCONTINUE画面に戻る（敗北の場面は読み直さない）。
    await page.evaluate(async () => { await (await import("./js/chapters/ch4.js")).resumeChapterFour(); });
    await page.locator(dt("ch4-defeat")).waitFor({ timeout: 60000 });
    assert.equal((await get(page)).flags._ch4.attempts, 0);
    await page.locator(dt("ch4-continue-retry")).click();
    await page.locator(dt("retry-assist-no")).click();
    await page.waitForFunction(() => window.__remake.state.flags._ch4.attempts === 1);
    await page.locator(dt("ch4-tournament")).waitFor();
    value = await get(page);
    assert.equal(value.flags._ch4.match.result, null);
    assert.equal(value.flags._ch4.match.history.length, 1);
    assert((await page.evaluate(() => [...window.__ch4Observed.text])).includes("葉が焦げた"),
      "ch4_defeat must describe the failed craft before retry");
    assert.deepEqual(value.flavorStock, before.flavorStock);
    assert.equal(value.stamina, before.stamina);
    assert.equal(value.money, before.money);
    await page.evaluate(async () => { (await import("./js/craft/session.js")).craftTest.auto = "good"; });
    await page.locator(dt("ch4-start")).click();
    await craftThroughStandings(page);
    await page.locator(dt("ch4-verdict-continue")).waitFor({ timeout: 180000 });
    value = await get(page);
    assert.equal(value.flags._ch4.match.result.win, true);
    assert.equal(value.flags._ch4.match.history.length, 2);
    assert.equal(value.flags._ch4.match.craft.mix.black_tea, 20);
    await page.locator(dt("ch4-verdict-continue")).click();
    await page.locator(scene("ch4_result")).waitFor();
    assert.equal((await get(page)).money, before.money + 300000, "First place pays the Chapter 4 prize once");
    await loadSlot(page);
    await page.locator(scene("ch4_result")).waitFor({ timeout: 60000 });
    const loaded = await get(page);
    assert.equal(loaded.money, before.money + 300000, "LOAD must not pay the prize twice");
    assert.equal(loaded.flags._ch4.prizeReceived, 300000, "LOAD keeps the credited amount");
  }, { reducedMotion: "reduce" });
});

// ドバイ14日ルートの必須の仕事も同じCI入口から確認する。単独再実行時はこのファイルのケースだけを選ぶ。
if (!process.env.CASE_FILTER) await import("./ch4_staff_work.mjs");
